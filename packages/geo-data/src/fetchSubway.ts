import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Fetches MTA subway line and station geometry — a supplementary map
 * layer (not a quiz entity) used in Learn mode to give players real
 * spatial landmarks beyond an abstract polygon shape (product feedback:
 * "learning these areas by their shapes is probably not the most useful
 * thing"). Same pattern as fetch.ts: the only network call, everything
 * downstream reads the committed raw snapshot.
 */

const LINES_ID = "s692-irgq";
const STATIONS_ID = "39hk-dx4f";
const LINES_URL = `https://data.ny.gov/resource/${LINES_ID}.geojson?$limit=1000`;
const STATIONS_URL = `https://data.ny.gov/resource/${STATIONS_ID}.geojson?$limit=1000`;
const ATTRIBUTION = "Metropolitan Transportation Authority (MTA), via data.ny.gov";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAW_DIR = path.join(__dirname, "..", "raw");

async function fetchGeojson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch failed for ${url}: ${res.status} ${res.statusText}`);
  return res.json();
}

async function main() {
  console.log(`Fetching subway lines from ${LINES_URL} ...`);
  const lines = (await fetchGeojson(LINES_URL)) as { features?: unknown[] };
  console.log(`Fetching subway stations from ${STATIONS_URL} ...`);
  const stations = (await fetchGeojson(STATIONS_URL)) as { features?: unknown[] };

  await mkdir(RAW_DIR, { recursive: true });
  await writeFile(path.join(RAW_DIR, "subway-lines.geojson"), JSON.stringify(lines, null, 2));
  await writeFile(path.join(RAW_DIR, "subway-stations.geojson"), JSON.stringify(stations, null, 2));

  const provenance = {
    lines: { datasetName: "MTA Subway Service Lines", datasetId: LINES_ID, sourceUrl: LINES_URL },
    stations: { datasetName: "MTA Subway Stations", datasetId: STATIONS_ID, sourceUrl: STATIONS_URL },
    attribution: ATTRIBUTION,
    license:
      "Published under New York State's open data terms (data.ny.gov) — free to use, reproduce, and redistribute with attribution. See https://www.mta.info/open-data",
    retrievedAt: new Date().toISOString(),
    lineCount: lines.features?.length ?? 0,
    stationCount: stations.features?.length ?? 0,
  };
  await writeFile(path.join(RAW_DIR, "subway-provenance.json"), JSON.stringify(provenance, null, 2));

  console.log(`Saved ${provenance.lineCount} lines and ${provenance.stationCount} stations to packages/geo-data/raw/`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
