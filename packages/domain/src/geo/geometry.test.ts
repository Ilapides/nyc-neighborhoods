import { describe, expect, it } from "vitest";
import {
  bboxOf,
  bboxesIntersect,
  haversineMeters,
  pointInPolygon,
} from "./geometry";
import type { PolygonGeometry } from "./types";

const unitSquare: PolygonGeometry = {
  type: "Polygon",
  coordinates: [
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 0],
    ],
  ],
};

const squareWithHole: PolygonGeometry = {
  type: "Polygon",
  coordinates: [
    [
      [0, 0],
      [4, 0],
      [4, 4],
      [0, 4],
      [0, 0],
    ],
    [
      [1, 1],
      [3, 1],
      [3, 3],
      [1, 3],
      [1, 1],
    ],
  ],
};

describe("pointInPolygon", () => {
  it("detects points inside a simple polygon", () => {
    expect(pointInPolygon({ lon: 0.5, lat: 0.5 }, unitSquare)).toBe(true);
  });

  it("detects points outside a simple polygon", () => {
    expect(pointInPolygon({ lon: 2, lat: 2 }, unitSquare)).toBe(false);
  });

  it("excludes points inside a hole", () => {
    expect(pointInPolygon({ lon: 2, lat: 2 }, squareWithHole)).toBe(false);
  });

  it("includes points inside the ring but outside the hole", () => {
    expect(pointInPolygon({ lon: 0.5, lat: 0.5 }, squareWithHole)).toBe(true);
  });

  it("handles MultiPolygon by checking each part", () => {
    const multi = {
      type: "MultiPolygon" as const,
      coordinates: [unitSquare.coordinates, squareWithHole.coordinates.map((r) => r)],
    };
    expect(pointInPolygon({ lon: 0.5, lat: 0.5 }, multi)).toBe(true);
  });
});

describe("haversineMeters", () => {
  it("returns 0 for identical points", () => {
    expect(haversineMeters({ lon: -73.9, lat: 40.7 }, { lon: -73.9, lat: 40.7 })).toBe(0);
  });

  it("returns roughly correct distance for a known pair", () => {
    // Times Square to Union Square, ~3.2km apart.
    const timesSquare = { lon: -73.9855, lat: 40.758 };
    const unionSquare = { lon: -73.9904, lat: 40.7359 };
    const d = haversineMeters(timesSquare, unionSquare);
    expect(d).toBeGreaterThan(2000);
    expect(d).toBeLessThan(4000);
  });
});

describe("bboxOf / bboxesIntersect", () => {
  it("computes a bounding box for a polygon", () => {
    expect(bboxOf(unitSquare)).toEqual({ minLon: 0, minLat: 0, maxLon: 1, maxLat: 1 });
  });

  it("detects intersecting and non-intersecting bboxes", () => {
    const a = bboxOf(unitSquare);
    const b = { minLon: 0.5, minLat: 0.5, maxLon: 2, maxLat: 2 };
    const c = { minLon: 5, minLat: 5, maxLon: 6, maxLat: 6 };
    expect(bboxesIntersect(a, b)).toBe(true);
    expect(bboxesIntersect(a, c)).toBe(false);
  });
});
