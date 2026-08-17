import type { BoroughId, Neighborhood, QuizDataset } from "../geo/types";
import type { Rng } from "../rng/rng";
import { weightedPick } from "../rng/rng";
import type { GeneratableQuestionType } from "../questions/generators";
import type { ProgressState, SkillStats } from "./progress";
import { accuracy } from "./progress";

const NEW_ITEM_WEIGHT = 3;
const MIN_WEIGHT = 0.15;
const RECENTLY_INCORRECT_BONUS = 2;
const MS_PER_DAY = 86_400_000;
const REVIEW_STALENESS_CAP_DAYS = 14;

/**
 * Simple, explainable priority score for picking what to ask next: favor
 * new material, favor weak areas, give a bonus to things gotten wrong
 * recently, and give a small "spaced review" nudge to things not seen in a
 * while — even once mastered, so knowledge doesn't silently decay
 * unchecked. Never fully zeroes out a mastered skill (MIN_WEIGHT floor),
 * so occasional review keeps happening.
 */
export function selectionWeight(stats: SkillStats | undefined, now: number = Date.now()): number {
  if (!stats) return NEW_ITEM_WEIGHT;

  const acc = accuracy(stats) ?? 0;
  const weaknessWeight = (1 - acc) ** 2 * 4;
  const recentIncorrectBonus = stats.lastCorrect ? 0 : RECENTLY_INCORRECT_BONUS;
  const daysSinceSeen = Math.max(0, (now - stats.lastSeenAt) / MS_PER_DAY);
  const stalenessBonus = Math.min(daysSinceSeen / REVIEW_STALENESS_CAP_DAYS, 1);

  return Math.max(MIN_WEIGHT, weaknessWeight + recentIncorrectBonus + stalenessBonus);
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
