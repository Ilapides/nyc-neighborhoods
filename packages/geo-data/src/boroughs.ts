import * as turf from "@turf/turf";
import type { Feature, MultiPolygon, Polygon } from "geojson";
import type { BBox, Borough, BoroughId } from "@nycng/domain";
import { boroughLabel } from "@nycng/domain";
import type { DerivedNeighborhood } from "./derive";
import { toGeoPoint, toPolygonalGeometry } from "./geojsonUtil";

/**
 * Stage 3 (borough derivation, ADR 0003): rather than importing a second,
 * independently-maintained Borough Boundaries dataset, dissolve this
 * borough's member neighborhoods into one polygon so neighborhood/borough
 * edges never disagree.
 */
export function dissolveBorough(boroughId: BoroughId, members: DerivedNeighborhood[]): Borough {
  if (members.length === 0) {
    throw new Error(`No curated neighborhoods found for borough ${boroughId}`);
  }

  let unioned: Feature<Polygon | MultiPolygon> = members[0]!._feature;
  for (let i = 1; i < members.length; i++) {
    const next = turf.union(turf.featureCollection([unioned, members[i]!._feature]));
    if (next) unioned = next as Feature<Polygon | MultiPolygon>;
  }

  const [minLon, minLat, maxLon, maxLat] = turf.bbox(unioned);
  const bbox: BBox = { minLon, minLat, maxLon, maxLat };
  const centroid = toGeoPoint(turf.centroid(unioned).geometry.coordinates);

  return {
    id: boroughId,
    name: boroughLabel(boroughId),
    polygon: toPolygonalGeometry(unioned.geometry),
    centroid,
    bbox,
  };
}
