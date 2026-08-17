import * as turf from "@turf/turf";
import type { Feature, MultiPolygon, Polygon } from "geojson";
import type { BBox, Neighborhood, PolygonalGeometry } from "@nycng/domain";
import { createRng, hashSeed, pointInPolygon, sampleInteriorPoint } from "@nycng/domain";
import type { NtaFeature } from "./normalize";
import { toGeoPoint, toPolygonalGeometry } from "./geojsonUtil";

/** Simplification tolerance for web rendering (degrees; ~30m at NYC's latitude). */
const SIMPLIFY_TOLERANCE = 0.0003;
/** ADR 0004: negative-buffer inset used to compute the "safe" interior sampling zone. */
export const NEIGHBORHOOD_SAFE_INSET_METERS = 120;
/** Below this area, a safe interior polygon is considered too small to sample fairly. */
const MIN_SAFE_AREA_SQM = 15_000;

function bboxOfFeature(feature: Feature<Polygon | MultiPolygon>): BBox {
  const [minLon, minLat, maxLon, maxLat] = turf.bbox(feature);
  return { minLon, minLat, maxLon, maxLat };
}

export interface DerivedNeighborhood extends Omit<Neighborhood, "neighborIds"> {
  /** kept as a turf Feature internally for adjacency detection in neighbors.ts */
  _feature: NtaFeature;
}

export function deriveNeighborhoodGeometry(feature: NtaFeature): DerivedNeighborhood {
  const simplified = turf.simplify(feature, { tolerance: SIMPLIFY_TOLERANCE, highQuality: true });
  const polygon = toPolygonalGeometry(simplified.geometry as Polygon | MultiPolygon);
  const centroid = toGeoPoint(turf.centroid(feature).geometry.coordinates);
  const bbox = bboxOfFeature(feature);

  // turf's pointOnFeature is usually inside the polygon, but is not
  // guaranteed to be for complex/concave/multi-part shapes (and
  // simplification can nudge a borderline point just outside). Fall back
  // to deterministic rejection sampling within the polygon's own bbox —
  // this is the same technique used for safe-interior quiz points
  // (ADR 0004), just applied here to guarantee a display point that is
  // always genuinely on-map for the shape we actually ship.
  let representativePoint = toGeoPoint(turf.pointOnFeature(simplified).geometry.coordinates);
  if (!pointInPolygon(representativePoint, polygon)) {
    representativePoint = sampleInteriorPoint(
      createRng(hashSeed(feature.properties.id)),
      polygon,
      centroid,
      500,
    );
  }

  let safeInteriorPolygon: PolygonalGeometry | null = null;
  let lowConfidenceArea = false;
  try {
    const buffered = turf.buffer(feature, -NEIGHBORHOOD_SAFE_INSET_METERS, { units: "meters" });
    if (!buffered || !buffered.geometry) {
      lowConfidenceArea = true;
    } else {
      const area = turf.area(buffered);
      if (area < MIN_SAFE_AREA_SQM) {
        lowConfidenceArea = true;
      } else {
        safeInteriorPolygon = toPolygonalGeometry(
          buffered.geometry as Polygon | MultiPolygon,
        );
      }
    }
  } catch {
    lowConfidenceArea = true;
  }

  return {
    id: feature.properties.id,
    name: feature.properties.name,
    boroughId: feature.properties.boroughId,
    category: feature.properties.category,
    quizzable: feature.properties.quizzable,
    polygon,
    safeInteriorPolygon,
    centroid,
    representativePoint,
    bbox,
    lowConfidenceArea,
    sourceCode: feature.properties.code,
    _feature: feature,
  };
}
