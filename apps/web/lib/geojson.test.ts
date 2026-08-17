import { describe, expect, it } from "vitest";
import { testDataset } from "@nycng/domain";
import { buildBoroughsFeatureCollection, buildNeighborhoodsFeatureCollection, quizzableNeighborhoods } from "./geojson";

describe("buildNeighborhoodsFeatureCollection", () => {
  it("includes every area (full map coverage), not just quizzable ones", () => {
    const fc = buildNeighborhoodsFeatureCollection(testDataset);
    expect(fc.type).toBe("FeatureCollection");
    expect(fc.features).toHaveLength(testDataset.neighborhoods.length);
    const first = fc.features[0]!;
    expect(first.properties).toEqual({
      id: testDataset.neighborhoods[0]!.id,
      name: testDataset.neighborhoods[0]!.name,
      boroughId: testDataset.neighborhoods[0]!.boroughId,
      quizzable: testDataset.neighborhoods[0]!.quizzable,
    });
    expect(first.geometry).toEqual(testDataset.neighborhoods[0]!.polygon);
  });

  it("marks the non-quizzable fixture area (a park) as such", () => {
    const fc = buildNeighborhoodsFeatureCollection(testDataset);
    const park = fc.features.find((f) => f.properties.id === "test:mccarren-park");
    expect(park?.properties.quizzable).toBe(false);
  });
});

describe("quizzableNeighborhoods", () => {
  it("excludes non-quizzable areas like parks", () => {
    const result = quizzableNeighborhoods(testDataset);
    expect(result.every((n) => n.quizzable)).toBe(true);
    expect(result.some((n) => n.id === "test:mccarren-park")).toBe(false);
  });
});

describe("buildBoroughsFeatureCollection", () => {
  it("produces one feature per borough", () => {
    const fc = buildBoroughsFeatureCollection(testDataset);
    expect(fc.features).toHaveLength(testDataset.boroughs.length);
  });
});
