import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as turf from "@turf/turf";
import type { Feature, FeatureCollection, MultiLineString, Point, Position } from "geojson";

/**
 * Normalizes the raw MTA subway snapshot (see fetchSubway.ts) into a
 * small, versioned static asset consumed by MapView as an optional Learn
 * mode layer — not part of the quiz domain model (packages/domain never
 * imports this).
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAW_DIR = path.join(__dirname, "..", "raw");
const DIST_DIR = path.join(__dirname, "..", "dist");
const WEB_PUBLIC_DATA_DIR = path.join(__dirname, "..", "..", "..", "apps", "web", "public", "data");

const COORDINATE_DECIMALS = 6;
function round(n: number): number {
  return Math.round(n * 10 ** COORDINATE_DECIMALS) / 10 ** COORDINATE_DECIMALS;
}
function roundPosition(pos: Position): Position {
  return [round(pos[0]!), round(pos[1]!)];
}

export interface SubwayLineProperties {
  route: string;
  name: string;
}

export interface SubwayStationProperties {
  name: string;
  routes: string[];
  borough: string;
}

export interface SubwayData {
  version: string;
  generatedAt: string;
  attribution: string;
  lines: FeatureCollection<MultiLineString, SubwayLineProperties>;
  stations: FeatureCollection<Point, SubwayStationProperties>;
}

interface RawLineProperties {
  service: string;
  service_name: string;
}
interface RawStationProperties {
  stop_name: string;
  daytime_routes: string;
  borough: string;
  gtfs_longitude: string;
  gtfs_latitude: string;
}
interface Provenance {
  attribution: string;
  retrievedAt: string;
}

// The MTA's raw track geometry is survey-grade (tens of thousands of
// points per line) — far denser than any map zoom a player would use.
// Simplify to the same tolerance used for neighborhood polygons (~30m at
// NYC's latitude) before rounding, cutting output size ~10x with no
// visible difference.
const SIMPLIFY_TOLERANCE = 0.0003;

export function normalizeSubwayData(
  rawLines: FeatureCollection<MultiLineString, RawLineProperties>,
  rawStations: FeatureCollection<Point, RawStationProperties>,
  provenance: Provenance,
): SubwayData {
  const lines: Feature<MultiLineString, SubwayLineProperties>[] = rawLines.features.map((f) => {
    const simplified = turf.simplify(f, { tolerance: SIMPLIFY_TOLERANCE, highQuality: true });
    return {
      type: "Feature",
      geometry: {
        type: "MultiLineString",
        coordinates: simplified.geometry.coordinates.map((line) => line.map(roundPosition)),
      },
      properties: { route: f.properties.service, name: f.properties.service_name },
    };
  });

  const stations: Feature<Point, SubwayStationProperties>[] = rawStations.features.map((f) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: roundPosition(f.geometry.coordinates) },
    properties: {
      name: f.properties.stop_name,
      routes: f.properties.daytime_routes.split(/\s+/).filter(Boolean),
      borough: f.properties.borough,
    },
  }));

  return {
    version: `subway-v1-${provenance.retrievedAt.slice(0, 10)}`,
    generatedAt: new Date().toISOString(),
    attribution: provenance.attribution,
    lines: { type: "FeatureCollection", features: lines },
    stations: { type: "FeatureCollection", features: stations },
  };
}

export async function buildSubwayData(): Promise<SubwayData> {
  const rawLines = JSON.parse(
    await readFile(path.join(RAW_DIR, "subway-lines.geojson"), "utf-8"),
  ) as FeatureCollection<MultiLineString, RawLineProperties>;
  const rawStations = JSON.parse(
    await readFile(path.join(RAW_DIR, "subway-stations.geojson"), "utf-8"),
  ) as FeatureCollection<Point, RawStationProperties>;
  const provenance = JSON.parse(await readFile(path.join(RAW_DIR, "subway-provenance.json"), "utf-8")) as Provenance;

  return normalizeSubwayData(rawLines, rawStations, provenance);
}

async function main() {
  const data = await buildSubwayData();

  await mkdir(DIST_DIR, { recursive: true });
  await writeFile(path.join(DIST_DIR, "subway.json"), JSON.stringify(data));

  await mkdir(WEB_PUBLIC_DATA_DIR, { recursive: true });
  await copyFile(path.join(DIST_DIR, "subway.json"), path.join(WEB_PUBLIC_DATA_DIR, "subway.json"));

  console.log(`Built subway.json: ${data.lines.features.length} lines, ${data.stations.features.length} stations.`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
