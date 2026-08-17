/**
 * Core geographic domain types. Deliberately independent of any specific
 * GeoJSON library so this package has zero runtime dependencies.
 */

export interface GeoPoint {
  lon: number;
  lat: number;
}

export interface BBox {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
}

/** A minimal subset of GeoJSON geometry we care about. */
export type Ring = [number, number][];

export interface PolygonGeometry {
  type: "Polygon";
  coordinates: Ring[];
}

export interface MultiPolygonGeometry {
  type: "MultiPolygon";
  coordinates: Ring[][];
}

export type PolygonalGeometry = PolygonGeometry | MultiPolygonGeometry;

export type BoroughId =
  | "manhattan"
  | "brooklyn"
  | "queens"
  | "bronx"
  | "staten-island";

export interface SourceProvenance {
  datasetName: string;
  datasetUrl: string;
  attribution: string;
  retrievedAt: string;
}

export interface Borough {
  id: BoroughId;
  name: string;
  polygon: PolygonalGeometry;
  centroid: GeoPoint;
  bbox: BBox;
}

export interface Neighborhood {
  id: string;
  name: string;
  boroughId: BoroughId;
  /** Simplified polygon suitable for web rendering. */
  polygon: PolygonalGeometry;
  /** Inset polygon used for generating fair quiz points (ADR 0004). Null if it collapsed. */
  safeInteriorPolygon: PolygonalGeometry | null;
  centroid: GeoPoint;
  /** A point guaranteed to be inside the polygon (unlike centroid, which can fall outside for concave shapes). */
  representativePoint: GeoPoint;
  bbox: BBox;
  neighborIds: string[];
  /** True when the safe interior area is too small to fairly sample quiz points from. */
  lowConfidenceArea: boolean;
  sourceCode: string;
}

export interface QuizDataset {
  version: string;
  generatedAt: string;
  pipelineVersion: string;
  sourceProvenance: SourceProvenance;
  boroughs: Borough[];
  neighborhoods: Neighborhood[];
}

export function getNeighborhood(
  dataset: QuizDataset,
  id: string,
): Neighborhood {
  const n = dataset.neighborhoods.find((x) => x.id === id);
  if (!n) throw new Error(`Unknown neighborhood id: ${id}`);
  return n;
}

export function getBorough(dataset: QuizDataset, id: BoroughId): Borough {
  const b = dataset.boroughs.find((x) => x.id === id);
  if (!b) throw new Error(`Unknown borough id: ${id}`);
  return b;
}
