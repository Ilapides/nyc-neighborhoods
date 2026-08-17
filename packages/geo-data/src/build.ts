import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";
import type { BoroughId, QuizDataset } from "@nycng/domain";
import { normalize } from "./normalize";
import { deriveNeighborhoodGeometry } from "./derive";
import { computeNeighborIds } from "./neighbors";
import { dissolveBorough } from "./boroughs";
import { validateDataset } from "./validate";

// v2: full-city coverage (every NTA, not just the curated quizzable set —
// see normalize.ts / Neighborhood.quizzable) so the map has no gaps.
const PIPELINE_VERSION = "2";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAW_DIR = path.join(__dirname, "..", "raw");
const DIST_DIR = path.join(__dirname, "..", "dist");
const WEB_PUBLIC_DATA_DIR = path.join(__dirname, "..", "..", "..", "apps", "web", "public", "data");

interface RawFeatureProperties {
  nta2020: string;
  ntaname: string;
  boroname: string;
  ntatype: string;
}

interface Provenance {
  datasetName: string;
  datasetPageUrl: string;
  attribution: string;
  retrievedAt: string;
}

async function main() {
  const rawGeojson = JSON.parse(
    await readFile(path.join(RAW_DIR, "nta-2020.geojson"), "utf-8"),
  ) as FeatureCollection<Polygon | MultiPolygon, RawFeatureProperties>;
  const provenance = JSON.parse(await readFile(path.join(RAW_DIR, "provenance.json"), "utf-8")) as Provenance;

  console.log(`Normalizing ${rawGeojson.features.length} raw features (full city, curated set marked quizzable)...`);
  const ntaFeatures = normalize(rawGeojson);
  const quizzableCount = ntaFeatures.filter((f) => f.properties.quizzable).length;

  console.log(`Deriving geometry for ${ntaFeatures.length} areas (${quizzableCount} quizzable)...`);
  const derived = ntaFeatures.map(deriveNeighborhoodGeometry);

  console.log("Computing neighbor adjacency...");
  const neighborMap = computeNeighborIds(derived);

  const neighborhoods = derived.map((d) => {
    const { _feature, ...rest } = d;
    return { ...rest, neighborIds: neighborMap.get(d.id) ?? [] };
  });

  const boroughIds = [...new Set(derived.map((d) => d.boroughId))] as BoroughId[];
  console.log(`Dissolving borough polygons for: ${boroughIds.join(", ")}...`);
  const boroughs = boroughIds.map((id) => dissolveBorough(id, derived.filter((d) => d.boroughId === id)));

  const version = `pipeline-v${PIPELINE_VERSION}-${provenance.retrievedAt.slice(0, 10)}`;

  const dataset: QuizDataset = {
    version,
    generatedAt: new Date().toISOString(),
    pipelineVersion: PIPELINE_VERSION,
    sourceProvenance: {
      datasetName: provenance.datasetName,
      datasetUrl: provenance.datasetPageUrl,
      attribution: provenance.attribution,
      retrievedAt: provenance.retrievedAt,
    },
    boroughs,
    neighborhoods,
  };

  const report = validateDataset(dataset);
  await mkdir(DIST_DIR, { recursive: true });
  await writeFile(path.join(DIST_DIR, "validation-report.json"), JSON.stringify(report, null, 2));

  for (const issue of report.issues) {
    console[issue.level === "error" ? "error" : "warn"](`[${issue.level}] ${issue.message}`);
  }

  if (!report.ok) {
    console.error(
      `\nValidation failed with ${report.issues.filter((i) => i.level === "error").length} error(s). See packages/geo-data/dist/validation-report.json`,
    );
    process.exitCode = 1;
    return;
  }

  await writeFile(path.join(DIST_DIR, `quiz-data.${version}.json`), JSON.stringify(dataset));
  await writeFile(path.join(DIST_DIR, "quiz-data.json"), JSON.stringify(dataset));

  await mkdir(WEB_PUBLIC_DATA_DIR, { recursive: true });
  await copyFile(path.join(DIST_DIR, "quiz-data.json"), path.join(WEB_PUBLIC_DATA_DIR, "quiz-data.json"));

  console.log(
    `\nBuilt quiz-data: ${dataset.neighborhoods.length} neighborhoods, ${dataset.boroughs.length} boroughs, version ${version}.`,
  );
  console.log(`${report.lowConfidenceCount} neighborhood(s) flagged lowConfidenceArea.`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
