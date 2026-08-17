import * as turf from "@turf/turf";
import type { Neighborhood, QuizDataset } from "@nycng/domain";

/**
 * Compares two pipeline builds and reports what changed — the "diff
 * report when geography data changes" called for in
 * docs/geographic-data-strategy.md, so a dataset update (a curatedList.ts
 * edit, an upstream NTA revision, a derivation-logic change) doesn't
 * silently reclassify hundreds of neighborhoods unnoticed.
 *
 * Deliberately informational only (no pass/fail verdict) — legitimate
 * curatedList.ts edits change the quizzable set on purpose. Hard
 * invariants belong in validate.ts; this is for a human to read.
 */

export interface FieldChange {
  field: string;
  from: unknown;
  to: unknown;
}

export interface NeighborhoodChange {
  id: string;
  name: string;
  changes: FieldChange[];
}

export interface DataDiffSummary {
  totalBefore: number | null;
  totalAfter: number;
  quizzableBefore: number | null;
  quizzableAfter: number;
  boroughsBefore: number | null;
  boroughsAfter: number;
}

export interface DataDiffReport {
  baselineVersion: string | null;
  newVersion: string;
  summary: DataDiffSummary;
  added: { id: string; name: string; quizzable: boolean }[];
  removed: { id: string; name: string; quizzable: boolean }[];
  modified: NeighborhoodChange[];
  notableChanges: string[];
}

/** Fraction change in polygon area beyond which we bother reporting it (simplification jitter is expected below this). */
const AREA_CHANGE_THRESHOLD = 0.05;
/** Fraction of the quizzable set changing size in one build that's worth flagging for a second look. */
const QUIZZABLE_COUNT_CHANGE_THRESHOLD = 0.1;

function polygonAreaSqm(n: Neighborhood): number {
  return turf.area({ type: "Feature", properties: {}, geometry: n.polygon });
}

function diffNeighborIds(before: string[], after: string[]): FieldChange | null {
  const beforeSet = new Set(before);
  const afterSet = new Set(after);
  const added = after.filter((id) => !beforeSet.has(id));
  const removed = before.filter((id) => !afterSet.has(id));
  if (added.length === 0 && removed.length === 0) return null;
  return { field: "neighborIds", from: `-${removed.length}`, to: `+${added.length}` };
}

function diffNeighborhood(before: Neighborhood, after: Neighborhood): NeighborhoodChange | null {
  const changes: FieldChange[] = [];

  for (const field of ["name", "boroughId", "category", "quizzable", "lowConfidenceArea"] as const) {
    if (before[field] !== after[field]) {
      changes.push({ field, from: before[field], to: after[field] });
    }
  }

  const neighborChange = diffNeighborIds(before.neighborIds, after.neighborIds);
  if (neighborChange) changes.push(neighborChange);

  const areaBefore = polygonAreaSqm(before);
  const areaAfter = polygonAreaSqm(after);
  const areaFraction = areaBefore > 0 ? Math.abs(areaAfter - areaBefore) / areaBefore : 0;
  if (areaFraction > AREA_CHANGE_THRESHOLD) {
    changes.push({
      field: "polygon area",
      from: `${Math.round(areaBefore).toLocaleString()} m²`,
      to: `${Math.round(areaAfter).toLocaleString()} m² (${areaFraction >= 0 ? "+" : ""}${Math.round(areaFraction * 100)}%)`,
    });
  }

  if ((before.safeInteriorPolygon === null) !== (after.safeInteriorPolygon === null)) {
    changes.push({
      field: "safeInteriorPolygon",
      from: before.safeInteriorPolygon === null ? "none" : "present",
      to: after.safeInteriorPolygon === null ? "none" : "present",
    });
  }

  if (changes.length === 0) return null;
  return { id: after.id, name: after.name, changes };
}

export function diffDatasets(oldDataset: QuizDataset | null, newDataset: QuizDataset): DataDiffReport {
  const oldById = new Map((oldDataset?.neighborhoods ?? []).map((n) => [n.id, n]));
  const newById = new Map(newDataset.neighborhoods.map((n) => [n.id, n]));

  const added = newDataset.neighborhoods
    .filter((n) => !oldById.has(n.id))
    .map((n) => ({ id: n.id, name: n.name, quizzable: n.quizzable }));

  const removed = (oldDataset?.neighborhoods ?? [])
    .filter((n) => !newById.has(n.id))
    .map((n) => ({ id: n.id, name: n.name, quizzable: n.quizzable }));

  const modified: NeighborhoodChange[] = [];
  for (const [id, after] of newById) {
    const before = oldById.get(id);
    if (!before) continue;
    const change = diffNeighborhood(before, after);
    if (change) modified.push(change);
  }

  const quizzableBefore = oldDataset ? oldDataset.neighborhoods.filter((n) => n.quizzable).length : null;
  const quizzableAfter = newDataset.neighborhoods.filter((n) => n.quizzable).length;

  const notableChanges: string[] = [];
  if (quizzableBefore !== null && quizzableBefore > 0) {
    const fraction = Math.abs(quizzableAfter - quizzableBefore) / quizzableBefore;
    if (fraction > QUIZZABLE_COUNT_CHANGE_THRESHOLD) {
      notableChanges.push(
        `Quizzable neighborhood count changed by ${Math.round(fraction * 100)}% (${quizzableBefore} → ${quizzableAfter}) — confirm this was an intentional curatedList.ts edit.`,
      );
    }
  }
  if (removed.some((n) => n.quizzable)) {
    notableChanges.push(
      `${removed.filter((n) => n.quizzable).length} previously-quizzable neighborhood(s) no longer exist in the new build — any saved player progress referencing them is now orphaned.`,
    );
  }

  return {
    baselineVersion: oldDataset?.version ?? null,
    newVersion: newDataset.version,
    summary: {
      totalBefore: oldDataset?.neighborhoods.length ?? null,
      totalAfter: newDataset.neighborhoods.length,
      quizzableBefore,
      quizzableAfter,
      boroughsBefore: oldDataset?.boroughs.length ?? null,
      boroughsAfter: newDataset.boroughs.length,
    },
    added,
    removed,
    modified,
    notableChanges,
  };
}

export function formatDiffReport(report: DataDiffReport): string {
  const lines: string[] = [];
  lines.push(`Data diff: ${report.baselineVersion ?? "(no baseline)"} → ${report.newVersion}`);
  lines.push(
    `  total: ${report.summary.totalBefore ?? "—"} → ${report.summary.totalAfter}  |  quizzable: ${report.summary.quizzableBefore ?? "—"} → ${report.summary.quizzableAfter}  |  boroughs: ${report.summary.boroughsBefore ?? "—"} → ${report.summary.boroughsAfter}`,
  );

  if (report.notableChanges.length > 0) {
    lines.push("");
    lines.push("  Notable:");
    for (const n of report.notableChanges) lines.push(`   ⚠ ${n}`);
  }

  if (report.added.length > 0) {
    lines.push("");
    lines.push(`  Added (${report.added.length}):`);
    for (const n of report.added) lines.push(`   + ${n.name} (${n.id})${n.quizzable ? "" : " [not quizzable]"}`);
  }

  if (report.removed.length > 0) {
    lines.push("");
    lines.push(`  Removed (${report.removed.length}):`);
    for (const n of report.removed) lines.push(`   - ${n.name} (${n.id})${n.quizzable ? " [was quizzable]" : ""}`);
  }

  if (report.modified.length > 0) {
    lines.push("");
    lines.push(`  Modified (${report.modified.length}):`);
    for (const n of report.modified) {
      lines.push(`   ~ ${n.name} (${n.id})`);
      for (const c of n.changes) lines.push(`       ${c.field}: ${String(c.from)} → ${String(c.to)}`);
    }
  }

  if (report.added.length === 0 && report.removed.length === 0 && report.modified.length === 0) {
    lines.push("");
    lines.push("  No neighborhood-level changes.");
  }

  return lines.join("\n");
}
