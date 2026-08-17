import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Stage 1 of the pipeline (docs/geographic-data-strategy.md): download the
 * source dataset and snapshot it into the repo with provenance metadata.
 * This is the only script in the pipeline (and in the whole app) that
 * makes a network call — everything downstream operates on the committed
 * snapshot, so `npm run data:build` never depends on network access.
 */

const DATASET_ID = "9nt8-h7nd";
const SOURCE_URL = `https://data.cityofnewyork.us/resource/${DATASET_ID}.geojson?$limit=1000`;
const DATASET_NAME = "2020 Neighborhood Tabulation Areas (NTAs)";
const DATASET_PAGE = "https://data.cityofnewyork.us/City-Government/2020-Neighborhood-Tabulation-Areas-NTAs-/9nt8-h7nd";
const ATTRIBUTION = "NYC Department of City Planning (DCP), via NYC Open Data";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAW_DIR = path.join(__dirname, "..", "raw");

async function main() {
  console.log(`Fetching ${SOURCE_URL} ...`);
  const res = await fetch(SOURCE_URL);
  if (!res.ok) {
    throw new Error(`Fetch failed: ${res.status} ${res.statusText}`);
  }
  const geojson = (await res.json()) as { features?: unknown[] };

  await mkdir(RAW_DIR, { recursive: true });
  await writeFile(path.join(RAW_DIR, "nta-2020.geojson"), JSON.stringify(geojson, null, 2));

  const provenance = {
    datasetName: DATASET_NAME,
    datasetId: DATASET_ID,
    sourceUrl: SOURCE_URL,
    datasetPageUrl: DATASET_PAGE,
    attribution: ATTRIBUTION,
    license:
      "NYC Open Data — free to use, reproduce, and redistribute with attribution. See https://opendata.cityofnewyork.us/overview/#termsofuse",
    retrievedAt: new Date().toISOString(),
    featureCount: geojson.features?.length ?? 0,
  };
  await writeFile(path.join(RAW_DIR, "provenance.json"), JSON.stringify(provenance, null, 2));

  console.log(`Saved ${provenance.featureCount} features to packages/geo-data/raw/nta-2020.geojson`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
