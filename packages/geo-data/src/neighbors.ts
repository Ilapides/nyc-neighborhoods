import * as turf from "@turf/turf";
import { bboxesIntersect } from "@nycng/domain";
import type { DerivedNeighborhood } from "./derive";

/** Small buffer so neighborhoods separated by a street/thin gap still count as adjacent. */
const ADJACENCY_BUFFER_METERS = 15;

/**
 * Stage 4 (adjacency): two neighborhoods are "neighbors" if their
 * (slightly buffered, to tolerate thin gaps like a street centerline)
 * geometries intersect. O(n^2) but n is small (curated set), with a bbox
 * pre-filter to skip obviously-distant pairs cheaply.
 */
export function computeNeighborIds(neighborhoods: DerivedNeighborhood[]): Map<string, string[]> {
  const buffered = neighborhoods.map((n) => ({
    id: n.id,
    bbox: n.bbox,
    geometry: turf.buffer(n._feature, ADJACENCY_BUFFER_METERS, { units: "meters" }),
  }));

  const result = new Map<string, string[]>();
  for (let i = 0; i < buffered.length; i++) {
    const a = buffered[i]!;
    const ids: string[] = [];
    for (let j = 0; j < buffered.length; j++) {
      if (i === j) continue;
      const b = buffered[j]!;
      if (!bboxesIntersect(a.bbox, b.bbox)) continue;
      if (!a.geometry || !b.geometry) continue;
      if (turf.booleanIntersects(a.geometry, b.geometry)) {
        ids.push(b.id);
      }
    }
    result.set(a.id, ids);
  }
  return result;
}
