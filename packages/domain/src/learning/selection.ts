import type { Neighborhood, QuizDataset } from "../geo/types";
import type { Rng } from "../rng/rng";
import { weightedPick } from "../rng/rng";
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
  const candidates = dataset.neighborhoods.filter((n) => !n.lowConfidenceArea);
  const pool = candidates.length > 0 ? candidates : dataset.neighborhoods;
  const weights = pool.map((n) =>
    selectionWeight(progress.skills[skillIdForNeighborhood(n.id)], now),
  );
  return weightedPick(rng, pool, weights);
}
