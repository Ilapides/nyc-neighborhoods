import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { QuizDataset } from "@nycng/domain";
import { diffDatasets, formatDiffReport } from "./diff.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, "..", "dist");
const REPO_ROOT = path.join(__dirname, "..", "..", "..");
const BASELINE_GIT_PATH = "apps/web/public/data/quiz-data.json";

/** The last-committed shipped dataset, via git — works regardless of local working-tree state. Null if unavailable (first-ever build, not a git repo, etc). */
function readBaselineFromGit(): QuizDataset | null {
  try {
    // execFileSync's default maxBuffer (1MB) silently truncates output
    // larger than that instead of throwing — the dataset is several MB,
    // so this must be raised explicitly or every "baseline" read
    // produces bogus truncated-JSON diffs.
    const raw = execFileSync("git", ["show", `HEAD:${BASELINE_GIT_PATH}`], {
      cwd: REPO_ROOT,
      encoding: "utf-8",
      maxBuffer: 64 * 1024 * 1024,
    });
    return JSON.parse(raw) as QuizDataset;
  } catch {
    return null;
  }
}

async function main() {
  const newDataset = JSON.parse(await readFile(path.join(DIST_DIR, "quiz-data.json"), "utf-8")) as QuizDataset;
  const baseline = readBaselineFromGit();

  const report = diffDatasets(baseline, newDataset);
  await writeFile(path.join(DIST_DIR, "data-diff-report.json"), JSON.stringify(report, null, 2));

  console.log(formatDiffReport(report));
  console.log(`\nFull report: packages/geo-data/dist/data-diff-report.json`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
