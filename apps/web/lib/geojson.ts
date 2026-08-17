import type { FeatureCollection, Polygon, MultiPolygon } from "geojson";
import type { QuizDataset } from "@nycng/domain";

export interface NeighborhoodFeatureProperties {
  id: string;
  name: string;
  boroughId: string;
}

/** Converts the dataset's neighborhood polygons into a MapLibre-ready GeoJSON source, once per dataset load. */
export function buildNeighborhoodsFeatureCollection(
  dataset: QuizDataset,
): FeatureCollection<Polygon | MultiPolygon, NeighborhoodFeatureProperties> {
  return {
    type: "FeatureCollection",
    features: dataset.neighborhoods.map((n) => ({
      type: "Feature",
      geometry: n.polygon,
      properties: { id: n.id, name: n.name, boroughId: n.boroughId },
    })),
  };
}

export function buildBoroughsFeatureCollection(
  dataset: QuizDataset,
): FeatureCollection<Polygon | MultiPolygon, { id: string; name: string }> {
  return {
    type: "FeatureCollection",
    features: dataset.boroughs.map((b) => ({
      type: "Feature",
      geometry: b.polygon,
      properties: { id: b.id, name: b.name },
    })),
  };
}
