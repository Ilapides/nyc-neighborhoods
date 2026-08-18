import type { BoroughId, Neighborhood, QuizDataset } from "../geo/types";
import type { Rng } from "../rng/rng";
import { weightedPick } from "../rng/rng";
import type { GeneratableQuestionType } from "../questions/generators";
import { accuracy, MS_PER_DAY, type ProgressState, type SkillStats } from "./progress";

const NEW_ITEM_WEIGHT = 3;
const MIN_WEIGHT = 0.15;
const RECENTLY_INCORRECT_BONUS = 2;
const DUE_BASE_WEIGHT = 1;
const OVERDUE_SCALE = 0.5;
const OVERDUE_CAP_DAYS = 14;

/**
 * SM-2-driven priority for picking what to ask next: a skill's `dueAt`
 * (see learning/progress.ts) decides *whether* it's eligible for review,
 * not just how weak it is — an item mastered a week ago and due today
 * outranks one seen five minutes ago, and a not-yet-due item mostly stays
 * out of rotation. New (never-seen) material gets a solid default weight
 * so it keeps surfacing alongside due reviews. Never fully zeroes out a
 * not-yet-due skill (MIN_WEIGHT floor) — once due reviews and new items
 * run out in a session, practice can still continue.
 */
export function selectionWeight(stats: SkillStats | undefined, now: number = Date.now()): number {
  if (!stats) return NEW_ITEM_WEIGHT;

  // A skill answered before SM-2 scheduling existed (migrated from v1
  // progress data) has no dueAt yet — treat it as due now rather than
  // requiring a special migration step.
  const overdueDays = (now - (stats.dueAt ?? now)) / MS_PER_DAY;
  if (overdueDays >= 0) {
    const recentIncorrectBonus = stats.lastCorrect ? 0 : RECENTLY_INCORRECT_BONUS;
    return DUE_BASE_WEIGHT + Math.min(overdueDays, OVERDUE_CAP_DAYS) * OVERDUE_SCALE + recentIncorrectBonus;
  }
  return MIN_WEIGHT;
}

export function skillIdForNeighborhood(neighborhoodId: string): string {
  return `neighborhood:${neighborhoodId}`;
}

export function skillIdForBorough(boroughId: BoroughId): string {
  return `borough:${boroughId}`;
}

/**
 * Aggregate borough-identification mastery in [0, 1]. An unattempted
 * borough counts as 0 ("not yet demonstrated") rather than being excluded,
 * so a brand-new player starts at 0 overall. Accuracy on a borough only
 * counts once a few attempts have been made, so one lucky guess doesn't
 * read as mastery (mirrors learning/progress.ts's masteryLevel threshold).
 */
export function boroughMasteryScore(dataset: QuizDataset, progress: ProgressState): number {
  if (dataset.boroughs.length === 0) return 1;
  const scores = dataset.boroughs.map((b) => {
    const stats = progress.skills[skillIdForBorough(b.id)];
    const acc = accuracy(stats);
    if (acc === null || !stats) return 0;
    const confidence = Math.min((stats.correct + stats.incorrect) / 3, 1);
    return acc * confidence;
  });
  return scores.reduce((sum, s) => sum + s, 0) / scores.length;
}

const QUESTION_TYPE_BASE_WEIGHTS: Record<GeneratableQuestionType, number> = {
  "neighborhood-id": 3,
  "find-neighborhood": 2,
  neighbor: 2,
  "borough-id": 1, // placeholder; actual weight is scaled by borough mastery below
};
const BOROUGH_ID_MAX_WEIGHT = 2;
const BOROUGH_ID_MIN_WEIGHT = 0.3;

/**
 * Choose which question type to ask next in Practice mode. Borough
 * identification is a genuine "intro level" skill (see product feedback:
 * it was showing up too often and staying too easy for experienced
 * players) — its weight starts comparable to the other types for a new
 * player and fades toward a low residual (never zero — occasional review)
 * as the player demonstrates borough mastery. Neighborhood ID stays the
 * dominant question type throughout, since that's the core skill;
 * find-neighborhood and neighbor (adjacency) share equal secondary billing.
 */
export function chooseAdaptiveQuestionType(
  dataset: QuizDataset,
  progress: ProgressState,
  rng: Rng,
): GeneratableQuestionType {
  const mastery = boroughMasteryScore(dataset, progress);
  const boroughWeight = BOROUGH_ID_MAX_WEIGHT - (BOROUGH_ID_MAX_WEIGHT - BOROUGH_ID_MIN_WEIGHT) * mastery;
  const types: GeneratableQuestionType[] = ["neighborhood-id", "find-neighborhood", "neighbor", "borough-id"];
  const weights = types.map((t) => (t === "borough-id" ? boroughWeight : QUESTION_TYPE_BASE_WEIGHTS[t]));
  return weightedPick(rng, types, weights);
}

/**
 * Choose which neighborhood the next question should target, weighted by
 * the learner's current progress. Used by Practice mode (adaptive) — Learn
 * and Challenge modes use plain/uniform selection instead (see
 * docs/question-generation.md).
 */
export function chooseAdaptiveNeighborhood(
  dataset: QuizDataset,
  progress: ProgressState,
  rng: Rng,
  now: number = Date.now(),
): Neighborhood {
  const quizzable = dataset.neighborhoods.filter((n) => n.quizzable);
  const candidates = quizzable.filter((n) => !n.lowConfidenceArea);
  const pool = candidates.length > 0 ? candidates : quizzable;
  const weights = pool.map((n) =>
    selectionWeight(progress.skills[skillIdForNeighborhood(n.id)], now),
  );
  return weightedPick(rng, pool, weights);
}
