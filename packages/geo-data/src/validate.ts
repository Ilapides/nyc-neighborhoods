import { createRng, pointInPolygon, sampleInteriorPoint, type QuizDataset } from "@nycng/domain";

export interface ValidationIssue {
  level: "error" | "warning";
  message: string;
  entityId?: string;
}

export interface ValidationReport {
  ok: boolean;
  checkedAt: string;
  neighborhoodCount: number;
  quizzableCount: number;
  boroughCount: number;
  lowConfidenceCount: number;
  issues: ValidationIssue[];
}

/** Generous bounding box around all five boroughs, used to catch gross coordinate errors. */
const NYC_BBOX = { minLon: -74.3, maxLon: -73.65, minLat: 40.45, maxLat: 40.95 };
const REQUIRED_BOROUGHS = ["manhattan", "brooklyn", "queens", "bronx", "staten-island"] as const;

function inNycBbox(lon: number, lat: number): boolean {
  return lon >= NYC_BBOX.minLon && lon <= NYC_BBOX.maxLon && lat >= NYC_BBOX.minLat && lat <= NYC_BBOX.maxLat;
}

/**
 * Stages 3 + 6 of the pipeline (docs/geographic-data-strategy.md):
 * geometric/data-integrity checks that fail the build loudly rather than
 * shipping a broken or misleading dataset.
 */
export function validateDataset(dataset: QuizDataset): ValidationReport {
  const issues: ValidationIssue[] = [];

  const seenIds = new Set<string>();
  for (const n of dataset.neighborhoods) {
    if (seenIds.has(n.id)) {
      issues.push({ level: "error", message: `Duplicate neighborhood id: ${n.id}`, entityId: n.id });
    }
    seenIds.add(n.id);

    if (!dataset.boroughs.some((b) => b.id === n.boroughId)) {
      issues.push({ level: "error", message: `Neighborhood ${n.id} references unknown borough ${n.boroughId}`, entityId: n.id });
    }

    for (const [label, point] of [
      ["centroid", n.centroid],
      ["representativePoint", n.representativePoint],
    ] as const) {
      if (!inNycBbox(point.lon, point.lat)) {
        issues.push({ level: "error", message: `Neighborhood ${n.id} ${label} (${point.lon}, ${point.lat}) is outside the expected NYC bounding box`, entityId: n.id });
      }
    }

    if (!pointInPolygon(n.representativePoint, n.polygon)) {
      issues.push({ level: "error", message: `Neighborhood ${n.id} representativePoint is not inside its own polygon`, entityId: n.id });
    }

    if (n.lowConfidenceArea && n.safeInteriorPolygon !== null) {
      issues.push({ level: "error", message: `Neighborhood ${n.id} is flagged lowConfidenceArea but still has a safeInteriorPolygon`, entityId: n.id });
    }
    if (!n.lowConfidenceArea && n.safeInteriorPolygon === null) {
      issues.push({ level: "error", message: `Neighborhood ${n.id} is not flagged lowConfidenceArea but has no safeInteriorPolygon`, entityId: n.id });
    }

    if (n.safeInteriorPolygon) {
      // Regression check: our own sampling function must only ever
      // produce points that are genuinely inside the safe interior
      // polygon (ADR 0004's core promise to players).
      const rng = createRng(1);
      for (let i = 0; i < 5; i++) {
        const point = sampleInteriorPoint(rng, n.safeInteriorPolygon, n.representativePoint);
        if (!pointInPolygon(point, n.safeInteriorPolygon) && !pointInPolygon(point, n.polygon)) {
          issues.push({ level: "error", message: `Sampled quiz point for ${n.id} fell outside both its safe interior and its full polygon`, entityId: n.id });
        }
      }
    }

    if (n.quizzable && n.category !== "residential") {
      issues.push({ level: "error", message: `Neighborhood ${n.id} (${n.name}) is quizzable but categorized "${n.category}", not "residential"`, entityId: n.id });
    }

    // Non-quizzable areas (parks, cemeteries, islands, ...) being
    // geographically isolated is expected and not worth a warning; only
    // flag it for areas a player will actually be quizzed on.
    if (n.quizzable && n.neighborIds.length === 0) {
      issues.push({ level: "warning", message: `Neighborhood ${n.id} (${n.name}) has no detected neighbors (may be geographically isolated, e.g. an island)`, entityId: n.id });
    }
  }

  for (const required of REQUIRED_BOROUGHS) {
    if (!dataset.boroughs.some((b) => b.id === required)) {
      issues.push({ level: "error", message: `Missing borough: ${required}` });
    }
  }

  // Scoped to quizzable areas: a low-confidence park or cemetery is
  // expected and irrelevant to quiz fairness, and would otherwise drown
  // out a real signal now that the dataset covers the whole city.
  const quizzable = dataset.neighborhoods.filter((n) => n.quizzable);
  const lowConfidenceCount = quizzable.filter((n) => n.lowConfidenceArea).length;
  const lowConfidenceFraction = lowConfidenceCount / Math.max(1, quizzable.length);
  if (lowConfidenceFraction > 0.2) {
    issues.push({
      level: "warning",
      message: `${lowConfidenceCount}/${quizzable.length} quizzable neighborhoods (${Math.round(lowConfidenceFraction * 100)}%) are lowConfidenceArea — consider reducing the safe-inset distance or reviewing curatedList.ts`,
    });
  }

  const errorCount = issues.filter((i) => i.level === "error").length;

  return {
    ok: errorCount === 0,
    checkedAt: new Date().toISOString(),
    neighborhoodCount: dataset.neighborhoods.length,
    quizzableCount: quizzable.length,
    boroughCount: dataset.boroughs.length,
    lowConfidenceCount,
    issues,
  };
}
