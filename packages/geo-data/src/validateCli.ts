import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { QuizDataset } from "@nycng/domain";
import { validateDataset } from "./validate";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, "..", "dist");

async function main() {
  const dataset = JSON.parse(await readFile(path.join(DIST_DIR, "quiz-data.json"), "utf-8")) as QuizDataset;
  const report = validateDataset(dataset);

  for (const issue of report.issues) {
    console[issue.level === "error" ? "error" : "warn"](`[${issue.level}] ${issue.message}`);
  }
  console.log(
    `\nneighborhoods=${report.neighborhoodCount} quizzable=${report.quizzableCount} boroughs=${report.boroughCount} lowConfidence=${report.lowConfidenceCount}`,
  );

  if (!report.ok) {
    console.error("Validation FAILED");
    process.exitCode = 1;
  } else {
    console.log("Validation OK");
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
