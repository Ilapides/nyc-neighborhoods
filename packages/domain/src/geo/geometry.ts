import type { BBox, GeoPoint, PolygonalGeometry, Ring } from "./types";
import type { Rng } from "../rng/rng";

/** Ray-casting point-in-ring test. Ring is [lon, lat] pairs. */
export function pointInRing(point: GeoPoint, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ri = ring[i]!;
    const rj = ring[j]!;
    const xi = ri[0];
    const yi = ri[1];
    const xj = rj[0];
    const yj = rj[1];
    const intersects =
      yi > point.lat !== yj > point.lat &&
      point.lon < ((xj - xi) * (point.lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** Point-in-polygon test supporting holes and MultiPolygon. */
export function pointInPolygon(
  point: GeoPoint,
  geometry: PolygonalGeometry,
): boolean {
  const polygons =
    geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  for (const rings of polygons) {
    const [outer, ...holes] = rings;
    if (!outer) continue;
    if (!pointInRing(point, outer)) continue;
    const inHole = holes.some((hole) => pointInRing(point, hole));
    if (!inHole) return true;
  }
  return false;
}

/** Great-circle distance in meters (haversine). */
export function haversineMeters(a: GeoPoint, b: GeoPoint): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function bboxOf(geometry: PolygonalGeometry): BBox {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  const rings: Ring[] =
    geometry.type === "Polygon"
      ? geometry.coordinates
      : geometry.coordinates.flat();
  for (const ring of rings) {
    for (const [lon, lat] of ring) {
      if (lon < minLon) minLon = lon;
      if (lat < minLat) minLat = lat;
      if (lon > maxLon) maxLon = lon;
      if (lat > maxLat) maxLat = lat;
    }
  }
  return { minLon, minLat, maxLon, maxLat };
}

export function bboxCenter(bbox: BBox): GeoPoint {
  return {
    lon: (bbox.minLon + bbox.maxLon) / 2,
    lat: (bbox.minLat + bbox.maxLat) / 2,
  };
}

export function bboxesIntersect(a: BBox, b: BBox): boolean {
  return (
    a.minLon <= b.maxLon &&
    a.maxLon >= b.minLon &&
    a.minLat <= b.maxLat &&
    a.maxLat >= b.minLat
  );
}

/**
 * Rejection-sample a random point inside `geometry` (a safe interior
 * polygon, per ADR 0004), using a seeded RNG for reproducibility. Falls
 * back to `fallbackPoint` if no interior point is found within
 * `maxAttempts` (e.g. a very thin sliver polygon).
 */
export function sampleInteriorPoint(
  rng: Rng,
  geometry: PolygonalGeometry,
  fallbackPoint: GeoPoint,
  maxAttempts = 50,
): GeoPoint {
  const bbox = bboxOf(geometry);
  for (let i = 0; i < maxAttempts; i++) {
    const candidate: GeoPoint = {
      lon: bbox.minLon + rng() * (bbox.maxLon - bbox.minLon),
      lat: bbox.minLat + rng() * (bbox.maxLat - bbox.minLat),
    };
    if (pointInPolygon(candidate, geometry)) return candidate;
  }
  return fallbackPoint;
}
