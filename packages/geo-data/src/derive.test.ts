import { describe, expect, it } from "vitest";
import * as turf from "@turf/turf";
import { pointInPolygon } from "@nycng/domain";
import { deriveNeighborhoodGeometry } from "./derive";
import type { NtaFeature } from "./normalize";

function makeFeature(id: string, cx: number, cy: number, halfDegrees: number): NtaFeature {
  return {
    type: "Feature",
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [cx - halfDegrees, cy - halfDegrees],
          [cx + halfDegrees, cy - halfDegrees],
          [cx + halfDegrees, cy + halfDegrees],
          [cx - halfDegrees, cy + halfDegrees],
          [cx - halfDegrees, cy - halfDegrees],
        ],
      ],
    },
    properties: { id, code: id, name: id, boroughId: "brooklyn", category: "residential", quizzable: true },
  };
}

describe("deriveNeighborhoodGeometry", () => {
  it("computes a representative point inside the polygon", () => {
    const feature = makeFeature("a", -73.95, 40.71, 0.01);
    const derived = deriveNeighborhoodGeometry(feature);
    expect(pointInPolygon(derived.representativePoint, derived.polygon)).toBe(true);
  });

  it("produces a safe interior polygon strictly smaller than the original, for a reasonably large neighborhood", () => {
    // ~0.02 degrees ~ 2.2km square at NYC's latitude, comfortably larger than the 120m inset.
    const feature = makeFeature("a", -73.95, 40.71, 0.02);
    const derived = deriveNeighborhoodGeometry(feature);
    expect(derived.lowConfidenceArea).toBe(false);
    expect(derived.safeInteriorPolygon).not.toBeNull();
    const originalArea = turf.area(feature);
    const safeArea = turf.area({ type: "Feature", properties: {}, geometry: derived.safeInteriorPolygon! });
    expect(safeArea).toBeLessThan(originalArea);
  });

  it("flags a thin sliver polygon as lowConfidenceArea", () => {
    // A very narrow rectangle (roughly 20m wide) should collapse under a 120m inset.
    const thin: NtaFeature = {
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-73.95, 40.71],
            [-73.94, 40.71],
            [-73.94, 40.7102],
            [-73.95, 40.7102],
            [-73.95, 40.71],
          ],
        ],
      },
      properties: { id: "sliver", code: "sliver", name: "Sliver", boroughId: "brooklyn", category: "residential", quizzable: true },
    };
    const derived = deriveNeighborhoodGeometry(thin);
    expect(derived.lowConfidenceArea).toBe(true);
    expect(derived.safeInteriorPolygon).toBeNull();
  });
});
