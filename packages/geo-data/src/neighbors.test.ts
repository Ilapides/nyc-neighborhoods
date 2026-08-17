import { describe, expect, it } from "vitest";
import { deriveNeighborhoodGeometry } from "./derive";
import { computeNeighborIds } from "./neighbors";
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

describe("computeNeighborIds", () => {
  it("detects two adjacent (touching) squares as neighbors", () => {
    // Two 0.02deg-wide squares sharing an edge at x=-73.94.
    const a = deriveNeighborhoodGeometry(makeFeature("a", -73.95, 40.71, 0.01));
    const b = deriveNeighborhoodGeometry(makeFeature("b", -73.93, 40.71, 0.01));
    const result = computeNeighborIds([a, b]);
    expect(result.get("a")).toContain("b");
    expect(result.get("b")).toContain("a");
  });

  it("does not mark distant squares as neighbors", () => {
    const a = deriveNeighborhoodGeometry(makeFeature("a", -73.95, 40.71, 0.01));
    const c = deriveNeighborhoodGeometry(makeFeature("c", -73.5, 40.9, 0.01));
    const result = computeNeighborIds([a, c]);
    expect(result.get("a")).not.toContain("c");
  });
});
