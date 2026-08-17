import { describe, expect, it } from "vitest";
import { testDataset } from "@nycng/domain";
import { buildBoroughsFeatureCollection, buildNeighborhoodsFeatureCollection } from "./geojson";

describe("buildNeighborhoodsFeatureCollection", () => {
  it("produces one feature per neighborhood with id/name/boroughId properties", () => {
    const fc = buildNeighborhoodsFeatureCollection(testDataset);
    expect(fc.type).toBe("FeatureCollection");
    expect(fc.features).toHaveLength(testDataset.neighborhoods.length);
    const first = fc.features[0]!;
    expect(first.properties).toEqual({
      id: testDataset.neighborhoods[0]!.id,
      name: testDataset.neighborhoods[0]!.name,
      boroughId: testDataset.neighborhoods[0]!.boroughId,
    });
    expect(first.geometry).toEqual(testDataset.neighborhoods[0]!.polygon);
  });
});

describe("buildBoroughsFeatureCollection", () => {
  it("produces one feature per borough", () => {
    const fc = buildBoroughsFeatureCollection(testDataset);
    expect(fc.features).toHaveLength(testDataset.boroughs.length);
  });
});
