import type { FeatureCollection, Polygon, MultiPolygon } from "geojson";
import type { QuizDataset } from "@nycng/domain";

export interface NeighborhoodFeatureProperties {
  id: string;
  name: string;
  boroughId: string;
  /** False for parks/cemeteries/airports/etc. — included for full map coverage but not quiz material (see Neighborhood.quizzable). */
  quizzable: boolean;
}

/** Converts the dataset's neighborhood polygons (the full city — see Neighborhood.quizzable) into a MapLibre-ready GeoJSON source, once per dataset load. */
export function buildNeighborhoodsFeatureCollection(
  dataset: QuizDataset,
): FeatureCollection<Polygon | MultiPolygon, NeighborhoodFeatureProperties> {
  return {
    type: "FeatureCollection",
    features: dataset.neighborhoods.map((n) => ({
      type: "Feature",
      geometry: n.polygon,
      properties: { id: n.id, name: n.name, boroughId: n.boroughId, quizzable: n.quizzable },
    })),
  };
}

/** Only the areas eligible to be a question target/answer choice (excludes parks, cemeteries, airports, etc.). */
export function quizzableNeighborhoods(dataset: QuizDataset) {
  return dataset.neighborhoods.filter((n) => n.quizzable);
}

export interface BoroughFeatureProperties {
  id: string;
  name: string;
}

export function buildBoroughsFeatureCollection(
  dataset: QuizDataset,
): FeatureCollection<Polygon | MultiPolygon, BoroughFeatureProperties> {
  return {
    type: "FeatureCollection",
    features: dataset.boroughs.map((b) => ({
      type: "Feature",
      geometry: b.polygon,
      properties: { id: b.id, name: b.name },
    })),
  };
}
