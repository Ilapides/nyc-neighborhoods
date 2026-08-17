import type { MultiPolygon, Polygon, Position } from "geojson";
import type { GeoPoint, PolygonalGeometry, Ring } from "@nycng/domain";

/** ~11cm precision at NYC's latitude — far finer than anything gameplay needs, but keeps JSON output small. */
const COORDINATE_DECIMALS = 6;

function round(n: number): number {
  return Math.round(n * 10 ** COORDINATE_DECIMALS) / 10 ** COORDINATE_DECIMALS;
}

function toRing(ring: Position[]): Ring {
  return ring.map((pos) => [round(pos[0]!), round(pos[1]!)] as [number, number]);
}

export function toPolygonalGeometry(geom: Polygon | MultiPolygon): PolygonalGeometry {
  if (geom.type === "Polygon") {
    return { type: "Polygon", coordinates: geom.coordinates.map(toRing) };
  }
  return { type: "MultiPolygon", coordinates: geom.coordinates.map((poly) => poly.map(toRing)) };
}

export function toGeoPoint(pos: Position): GeoPoint {
  return { lon: pos[0]!, lat: pos[1]! };
}
