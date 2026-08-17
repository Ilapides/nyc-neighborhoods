import { haversineMeters } from "../geo/geometry";
import type { BoroughId, Neighborhood, QuizDataset } from "../geo/types";
import { getNeighborhood } from "../geo/types";
import type { Rng } from "../rng/rng";
import { sample, shuffle } from "../rng/rng";

/**
 * Choose plausible wrong-answer neighborhoods for a "which neighborhood?"
 * question. Prefers, in order: documented neighbors, then nearby
 * same-borough neighborhoods by centroid distance, then any same-borough
 * neighborhood. Cross-borough distractors only appear when explicitly
 * allowed (hard difficulty) — see docs/question-generation.md.
 */
export function pickNeighborhoodDistractors(
  dataset: QuizDataset,
  target: Neighborhood,
  count: number,
  rng: Rng,
  options: { allowCrossBorough?: boolean } = {},
): Neighborhood[] {
  // Parks/cemeteries/airports/etc. exist for full map coverage but must
  // never appear as an answer choice — see Neighborhood.quizzable.
  const quizzableNeighborhoods = dataset.neighborhoods.filter((n) => n.quizzable);
  const exclude = new Set([target.id]);
  const result: Neighborhood[] = [];

  const neighbors = target.neighborIds
    .map((id) => quizzableNeighborhoods.find((n) => n.id === id))
    .filter((n): n is Neighborhood => Boolean(n));
  for (const n of shuffle(rng, neighbors)) {
    if (result.length >= count) break;
    if (exclude.has(n.id)) continue;
    result.push(n);
    exclude.add(n.id);
  }

  if (result.length < count) {
    const sameBorough = quizzableNeighborhoods
      .filter((n) => n.boroughId === target.boroughId && !exclude.has(n.id))
      .sort(
        (a, b) =>
          haversineMeters(target.centroid, a.centroid) -
          haversineMeters(target.centroid, b.centroid),
      );
    for (const n of sameBorough) {
      if (result.length >= count) break;
      result.push(n);
      exclude.add(n.id);
    }
  }

  if (result.length < count && options.allowCrossBorough) {
    const others = quizzableNeighborhoods.filter((n) => !exclude.has(n.id));
    for (const n of sample(rng, others, count - result.length)) {
      result.push(n);
      exclude.add(n.id);
    }
  }

  return shuffle(rng, result).slice(0, count);
}

/**
 * Choose plausible wrong answers for a "which neighborhood borders X?"
 * question — the opposite selection bias from pickNeighborhoodDistractors:
 * excludes *all* of target's actual neighbors (not just the one chosen as
 * the correct answer), since any of them would also genuinely border X
 * and make the question have more than one correct choice. Prefers
 * same-borough non-neighbors by distance for plausibility, same as the
 * "which neighborhood is this?" distractor logic.
 */
export function pickNonNeighborDistractors(
  dataset: QuizDataset,
  target: Neighborhood,
  count: number,
  rng: Rng,
  options: { allowCrossBorough?: boolean } = {},
): Neighborhood[] {
  const quizzableNeighborhoods = dataset.neighborhoods.filter((n) => n.quizzable);
  const exclude = new Set([target.id, ...target.neighborIds]);
  const result: Neighborhood[] = [];

  const sameBorough = quizzableNeighborhoods
    .filter((n) => n.boroughId === target.boroughId && !exclude.has(n.id))
    .sort(
      (a, b) =>
        haversineMeters(target.centroid, a.centroid) -
        haversineMeters(target.centroid, b.centroid),
    );
  for (const n of sameBorough) {
    if (result.length >= count) break;
    result.push(n);
    exclude.add(n.id);
  }

  if (result.length < count && options.allowCrossBorough) {
    const others = quizzableNeighborhoods.filter((n) => !exclude.has(n.id));
    for (const n of sample(rng, others, count - result.length)) {
      result.push(n);
      exclude.add(n.id);
    }
  }

  return shuffle(rng, result).slice(0, count);
}

/** All boroughs other than the target, shuffled. */
export function pickBoroughDistractors(
  dataset: QuizDataset,
  targetBoroughId: BoroughId,
  count: number,
  rng: Rng,
) {
  const others = dataset.boroughs.filter((b) => b.id !== targetBoroughId);
  return sample(rng, others, count);
}

export function resolveTargetNeighborhood(
  dataset: QuizDataset,
  id: string,
): Neighborhood {
  return getNeighborhood(dataset, id);
}
