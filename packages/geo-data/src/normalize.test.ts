import { describe, expect, it } from "vitest";
import type { FeatureCollection, Polygon } from "geojson";
import { normalize } from "./normalize";

function square(cx: number, cy: number, half: number): Polygon {
  return {
    type: "Polygon",
    coordinates: [
      [
        [cx - half, cy - half],
        [cx + half, cy - half],
        [cx + half, cy + half],
        [cx - half, cy + half],
        [cx - half, cy - half],
      ],
    ],
  };
}

function fixtureCollection(): FeatureCollection<Polygon, { nta2020: string; ntaname: string; boroname: string; ntatype: string }> {
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: square(-73.95, 40.71, 0.01),
        properties: { nta2020: "BK0102", ntaname: "Williamsburg", boroname: "Brooklyn", ntatype: "0" },
      },
      {
        type: "Feature",
        geometry: square(-73.96, 40.72, 0.01),
        properties: { nta2020: "BK5591", ntaname: "Prospect Park", boroname: "Brooklyn", ntatype: "9" },
      },
    ],
  };
}

describe("normalize", () => {
  it("maps curated names to normalized features with stable ids", () => {
    const result = normalize(fixtureCollection(), ["Williamsburg"]);
    expect(result).toHaveLength(1);
    expect(result[0]!.properties).toEqual({
      id: "nta:BK0102",
      code: "BK0102",
      name: "Williamsburg",
      boroughId: "brooklyn",
    });
  });

  it("throws if a curated name is missing from the source data", () => {
    expect(() => normalize(fixtureCollection(), ["Nonexistent Neighborhood"])).toThrow(/not found/);
  });

  it("throws if a curated name points to a non-residential row", () => {
    expect(() => normalize(fixtureCollection(), ["Prospect Park"])).toThrow(/non-residential/);
  });
});
