import { describe, expect, it } from "vitest";
import type { Borough, Neighborhood, QuizDataset } from "@nycng/domain";
import { diffDatasets, formatDiffReport } from "./diff";

function square(cx: number, cy: number, half: number) {
  return {
    type: "Polygon" as const,
    coordinates: [
      [
        [cx - half, cy - half],
        [cx + half, cy - half],
        [cx + half, cy + half],
        [cx - half, cy + half],
        [cx - half, cy - half],
      ] as [number, number][],
    ],
  };
}

function neighborhood(overrides: Partial<Neighborhood> & Pick<Neighborhood, "id" | "name">): Neighborhood {
  const half = overrides.polygon ? undefined : 0.01;
  const polygon = overrides.polygon ?? square(-73.9, 40.7, half!);
  return {
    boroughId: "brooklyn",
    category: "residential",
    quizzable: true,
    polygon,
    safeInteriorPolygon: square(-73.9, 40.7, 0.006),
    centroid: { lon: -73.9, lat: 40.7 },
    representativePoint: { lon: -73.9, lat: 40.7 },
    bbox: { minLon: -73.91, minLat: 40.69, maxLon: -73.89, maxLat: 40.71 },
    neighborIds: [],
    lowConfidenceArea: false,
    sourceCode: overrides.id,
    ...overrides,
  };
}

const borough: Borough = {
  id: "brooklyn",
  name: "Brooklyn",
  polygon: square(-73.9, 40.7, 0.05),
  centroid: { lon: -73.9, lat: 40.7 },
  bbox: { minLon: -73.95, minLat: 40.65, maxLon: -73.85, maxLat: 40.75 },
};

function dataset(neighborhoods: Neighborhood[], version = "v1"): QuizDataset {
  return {
    version,
    generatedAt: "2026-01-01T00:00:00.000Z",
    pipelineVersion: "test",
    sourceProvenance: { datasetName: "test", datasetUrl: "n/a", attribution: "n/a", retrievedAt: "2026-01-01T00:00:00.000Z" },
    boroughs: [borough],
    neighborhoods,
  };
}

describe("diffDatasets", () => {
  it("reports a null baseline when there's nothing to compare against", () => {
    const report = diffDatasets(null, dataset([neighborhood({ id: "a", name: "A" })]));
    expect(report.baselineVersion).toBeNull();
    expect(report.summary.totalBefore).toBeNull();
    expect(report.summary.totalAfter).toBe(1);
  });

  it("detects added and removed neighborhoods", () => {
    const before = dataset([neighborhood({ id: "a", name: "A" }), neighborhood({ id: "b", name: "B" })]);
    const after = dataset([neighborhood({ id: "a", name: "A" }), neighborhood({ id: "c", name: "C" })]);
    const report = diffDatasets(before, after);
    expect(report.added.map((n) => n.id)).toEqual(["c"]);
    expect(report.removed.map((n) => n.id)).toEqual(["b"]);
  });

  it("detects field-level changes (name, category, quizzable, borough)", () => {
    const before = dataset([neighborhood({ id: "a", name: "Old Name", category: "residential", quizzable: true, boroughId: "brooklyn" })]);
    const after = dataset([neighborhood({ id: "a", name: "New Name", category: "park", quizzable: false, boroughId: "queens" })]);
    const report = diffDatasets(before, after);
    expect(report.modified).toHaveLength(1);
    const fields = report.modified[0]!.changes.map((c) => c.field);
    expect(fields).toEqual(expect.arrayContaining(["name", "boroughId", "category", "quizzable"]));
  });

  it("detects neighbor-list changes without false-positiving on unrelated fields", () => {
    const before = dataset([neighborhood({ id: "a", name: "A", neighborIds: ["b"] })]);
    const after = dataset([neighborhood({ id: "a", name: "A", neighborIds: ["c"] })]);
    const report = diffDatasets(before, after);
    expect(report.modified).toHaveLength(1);
    expect(report.modified[0]!.changes.map((c) => c.field)).toEqual(["neighborIds"]);
  });

  it("ignores small polygon-area changes (simplification jitter) but flags large ones", () => {
    const before = dataset([neighborhood({ id: "a", name: "A", polygon: square(-73.9, 40.7, 0.01) })]);
    const tinyChange = dataset([neighborhood({ id: "a", name: "A", polygon: square(-73.9, 40.7, 0.0101) })]);
    const bigChange = dataset([neighborhood({ id: "a", name: "A", polygon: square(-73.9, 40.7, 0.02) })]);

    expect(diffDatasets(before, tinyChange).modified).toHaveLength(0);
    const bigReport = diffDatasets(before, bigChange);
    expect(bigReport.modified).toHaveLength(1);
    expect(bigReport.modified[0]!.changes.some((c) => c.field === "polygon area")).toBe(true);
  });

  it("produces no changes at all for an identical rebuild", () => {
    const a = dataset([neighborhood({ id: "a", name: "A" })]);
    const b = dataset([neighborhood({ id: "a", name: "A" })], "v2");
    const report = diffDatasets(a, b);
    expect(report.added).toHaveLength(0);
    expect(report.removed).toHaveLength(0);
    expect(report.modified).toHaveLength(0);
    expect(report.notableChanges).toHaveLength(0);
  });

  it("flags a large swing in the quizzable count as notable", () => {
    const before = dataset(
      Array.from({ length: 10 }, (_, i) => neighborhood({ id: `n${i}`, name: `N${i}`, quizzable: true })),
    );
    const after = dataset(
      Array.from({ length: 10 }, (_, i) => neighborhood({ id: `n${i}`, name: `N${i}`, quizzable: i < 5 })),
    );
    const report = diffDatasets(before, after);
    expect(report.notableChanges.some((n) => n.includes("Quizzable"))).toBe(true);
  });

  it("flags removal of a previously-quizzable neighborhood (orphaned progress risk)", () => {
    const before = dataset([neighborhood({ id: "a", name: "A", quizzable: true })]);
    const after = dataset([]);
    const report = diffDatasets(before, after);
    expect(report.notableChanges.some((n) => n.includes("orphaned"))).toBe(true);
  });
});

describe("formatDiffReport", () => {
  it("produces readable output without throwing for an empty diff", () => {
    const a = dataset([neighborhood({ id: "a", name: "A" })]);
    const text = formatDiffReport(diffDatasets(a, a));
    expect(text).toContain("No neighborhood-level changes");
  });

  it("includes added/removed/modified sections when present", () => {
    const before = dataset([neighborhood({ id: "a", name: "A" })]);
    const after = dataset([neighborhood({ id: "a", name: "A Renamed" })]);
    const text = formatDiffReport(diffDatasets(before, after));
    expect(text).toContain("Modified");
    expect(text).toContain("name: A → A Renamed");
  });
});
