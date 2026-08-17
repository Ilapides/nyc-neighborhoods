import { sampleInteriorPoint } from "../geo/geometry";
import type { Neighborhood, QuizDataset } from "../geo/types";
import { createRng, hashSeed, shuffle } from "../rng/rng";
import type { Rng } from "../rng/rng";
import { pickBoroughDistractors, pickNeighborhoodDistractors, pickNonNeighborDistractors } from "./distractors";
import {
  DIFFICULTY_CONFIG,
  GENERATOR_VERSION,
  boroughLabel,
  type ChoiceQuestion,
  type Difficulty,
  type FindQuestion,
  type Question,
  type QuestionChoice,
} from "./types";

export interface GenerateOptions {
  dataset: QuizDataset;
  seed: number | string;
  index: number;
  difficulty?: Difficulty;
  /** Restrict candidate neighborhoods (e.g. to unlock coverage progressively in Learn mode). */
  eligibleNeighborhoodIds?: string[] | undefined;
  /** Force the target neighborhood (used by the adaptive learning selector, see learning/selection.ts). */
  forceTargetNeighborhoodId?: string | undefined;
}

function resolveSeed(seed: number | string): number {
  return typeof seed === "number" ? seed >>> 0 : hashSeed(seed);
}

function rngFor(opts: GenerateOptions): Rng {
  // Mix the base seed with the question index so each question in a
  // session is deterministic but distinct, while the whole sequence is
  // reproducible from (seed) alone.
  return createRng((resolveSeed(opts.seed) ^ (opts.index * 0x9e3779b1)) >>> 0);
}

function eligibleNeighborhoods(dataset: QuizDataset, opts: GenerateOptions): Neighborhood[] {
  // Parks/cemeteries/airports/etc. exist in the dataset for full map
  // coverage (no unlabeled gaps) but are never quiz material — see
  // Neighborhood.quizzable and docs/geographic-data-strategy.md.
  const quizzable = dataset.neighborhoods.filter((n) => n.quizzable);
  const pool = opts.eligibleNeighborhoodIds
    ? quizzable.filter((n) => opts.eligibleNeighborhoodIds!.includes(n.id))
    : quizzable;
  return pool.length > 0 ? pool : quizzable;
}

function questionId(opts: GenerateOptions, type: string): string {
  return `${type}:${resolveSeed(opts.seed)}:${opts.index}`;
}

export function generateNeighborhoodIdQuestion(opts: GenerateOptions): ChoiceQuestion {
  const { dataset } = opts;
  const difficulty = opts.difficulty ?? "standard";
  const config = DIFFICULTY_CONFIG[difficulty];
  const rng = rngFor(opts);

  const pool = eligibleNeighborhoods(dataset, opts).filter((n) => !n.lowConfidenceArea);
  const candidates = pool.length > 0 ? pool : eligibleNeighborhoods(dataset, opts);
  const forced = opts.forceTargetNeighborhoodId
    ? candidates.find((n) => n.id === opts.forceTargetNeighborhoodId)
    : undefined;
  const target = forced ?? candidates[Math.floor(rng() * candidates.length)]!;

  const distractors = pickNeighborhoodDistractors(
    dataset,
    target,
    config.choiceCount - 1,
    rng,
    { allowCrossBorough: config.allowCrossBoroughDistractors },
  );

  const choices: QuestionChoice[] = shuffle(
    rng,
    [target, ...distractors].map((n) => ({ id: n.id, label: n.name })),
  );

  const targetPoint = target.safeInteriorPolygon
    ? sampleInteriorPoint(rng, target.safeInteriorPolygon, target.representativePoint)
    : target.representativePoint;

  return {
    id: questionId(opts, "neighborhood-id"),
    type: "neighborhood-id",
    prompt: "Which neighborhood is this?",
    mapState: {
      center: targetPoint,
      zoom: 13,
      labelsVisible: config.labelsVisible,
      pin: targetPoint,
    },
    difficulty,
    explanation: `This location is in ${target.name}, ${boroughLabel(target.boroughId)}.`,
    provenance: {
      dataVersion: dataset.version,
      generatorVersion: GENERATOR_VERSION,
      seed: resolveSeed(opts.seed),
      index: opts.index,
    },
    targetEntityId: target.id,
    targetPoint,
    choices,
    correctChoiceId: target.id,
  };
}

export function generateBoroughIdQuestion(opts: GenerateOptions): ChoiceQuestion {
  const { dataset } = opts;
  const difficulty = opts.difficulty ?? "standard";
  const config = DIFFICULTY_CONFIG[difficulty];
  const rng = rngFor(opts);

  const pool = eligibleNeighborhoods(dataset, opts);
  const forced = opts.forceTargetNeighborhoodId
    ? pool.find((n) => n.id === opts.forceTargetNeighborhoodId)
    : undefined;
  const targetNeighborhood = forced ?? pool[Math.floor(rng() * pool.length)]!;
  const targetBorough = dataset.boroughs.find((b) => b.id === targetNeighborhood.boroughId)!;

  const distractorBoroughs = pickBoroughDistractors(
    dataset,
    targetBorough.id,
    Math.min(config.choiceCount - 1, dataset.boroughs.length - 1),
    rng,
  );

  const choices: QuestionChoice[] = shuffle(
    rng,
    [targetBorough, ...distractorBoroughs].map((b) => ({ id: b.id, label: b.name })),
  );

  // Borough questions use a wider inset (ADR 0004): fall back to the
  // neighborhood's safe interior, which is already inset from the true
  // border, avoiding borough-adjacent ambiguity for standard difficulty.
  const targetPoint = targetNeighborhood.safeInteriorPolygon
    ? sampleInteriorPoint(
        rng,
        targetNeighborhood.safeInteriorPolygon,
        targetNeighborhood.representativePoint,
      )
    : targetNeighborhood.representativePoint;

  return {
    id: questionId(opts, "borough-id"),
    type: "borough-id",
    prompt: "Which borough is this in?",
    mapState: {
      center: targetPoint,
      zoom: 11,
      labelsVisible: config.labelsVisible,
      pin: targetPoint,
    },
    difficulty,
    explanation: `This location is in ${targetBorough.name} (${targetNeighborhood.name}).`,
    provenance: {
      dataVersion: dataset.version,
      generatorVersion: GENERATOR_VERSION,
      seed: resolveSeed(opts.seed),
      index: opts.index,
    },
    targetEntityId: targetBorough.id,
    targetPoint,
    choices,
    correctChoiceId: targetBorough.id,
  };
}

/** "Which neighborhood borders X?" — reuses adjacency already computed by the geo-data pipeline (Neighborhood.neighborIds). */
export function generateNeighborQuestion(opts: GenerateOptions): ChoiceQuestion {
  const { dataset } = opts;
  const difficulty = opts.difficulty ?? "standard";
  const config = DIFFICULTY_CONFIG[difficulty];
  const rng = rngFor(opts);

  const hasQuizzableNeighbor = (n: Neighborhood) =>
    n.neighborIds.some((id) => dataset.neighborhoods.find((m) => m.id === id)?.quizzable);

  const pool = eligibleNeighborhoods(dataset, opts).filter((n) => !n.lowConfidenceArea && hasQuizzableNeighbor(n));
  const candidates = pool.length > 0 ? pool : eligibleNeighborhoods(dataset, opts).filter(hasQuizzableNeighbor);
  if (candidates.length === 0) {
    throw new Error("No quizzable neighborhood has a quizzable neighbor — cannot generate a neighbor question.");
  }
  const forced = opts.forceTargetNeighborhoodId
    ? candidates.find((n) => n.id === opts.forceTargetNeighborhoodId)
    : undefined;
  const target = forced ?? candidates[Math.floor(rng() * candidates.length)]!;

  // Guaranteed non-empty: `candidates` is filtered to hasQuizzableNeighbor above.
  const quizzableNeighborIds = target.neighborIds.filter(
    (id) => dataset.neighborhoods.find((n) => n.id === id)?.quizzable,
  );
  const correctNeighborId = quizzableNeighborIds[Math.floor(rng() * quizzableNeighborIds.length)]!;
  const correctNeighbor = dataset.neighborhoods.find((n) => n.id === correctNeighborId)!;

  const distractors = pickNonNeighborDistractors(dataset, target, config.choiceCount - 1, rng, {
    allowCrossBorough: config.allowCrossBoroughDistractors,
  });

  const choices: QuestionChoice[] = shuffle(
    rng,
    [correctNeighbor, ...distractors].map((n) => ({ id: n.id, label: n.name })),
  );

  return {
    id: questionId(opts, "neighbor"),
    type: "neighbor",
    prompt: `Which neighborhood borders ${target.name}?`,
    mapState: {
      center: target.representativePoint,
      zoom: 12.5,
      labelsVisible: config.labelsVisible,
      highlightNeighborhoodId: target.id,
    },
    difficulty,
    explanation: `${correctNeighbor.name} borders ${target.name}.`,
    provenance: {
      dataVersion: dataset.version,
      generatorVersion: GENERATOR_VERSION,
      seed: resolveSeed(opts.seed),
      index: opts.index,
    },
    targetEntityId: target.id,
    targetPoint: target.representativePoint,
    choices,
    correctChoiceId: correctNeighbor.id,
  };
}

export function generateFindNeighborhoodQuestion(opts: GenerateOptions): FindQuestion {
  const { dataset } = opts;
  const difficulty = opts.difficulty ?? "standard";
  const config = DIFFICULTY_CONFIG[difficulty];
  const rng = rngFor(opts);

  const pool = eligibleNeighborhoods(dataset, opts);
  const forced = opts.forceTargetNeighborhoodId
    ? pool.find((n) => n.id === opts.forceTargetNeighborhoodId)
    : undefined;
  const target = forced ?? pool[Math.floor(rng() * pool.length)]!;
  // Deliberately center on the *borough*, not the target itself — centering
  // on the answer would let a player win by tapping the middle of the
  // screen without knowing anything (see docs/question-generation.md).
  const targetBorough = dataset.boroughs.find((b) => b.id === target.boroughId)!;

  return {
    id: questionId(opts, "find-neighborhood"),
    type: "find-neighborhood",
    prompt: `Where is ${target.name}?`,
    mapState: {
      center: targetBorough.centroid,
      zoom: 10.4,
      labelsVisible: config.labelsVisible,
    },
    difficulty,
    explanation: `${target.name} is in ${boroughLabel(target.boroughId)}.`,
    provenance: {
      dataVersion: dataset.version,
      generatorVersion: GENERATOR_VERSION,
      seed: resolveSeed(opts.seed),
      index: opts.index,
    },
    targetNeighborhoodId: target.id,
  };
}

export const QUESTION_TYPES = ["borough-id", "neighborhood-id", "neighbor", "find-neighborhood"] as const;
export type GeneratableQuestionType = (typeof QUESTION_TYPES)[number];

export function generateQuestion(
  type: GeneratableQuestionType,
  opts: GenerateOptions,
): Question {
  switch (type) {
    case "borough-id":
      return generateBoroughIdQuestion(opts);
    case "neighborhood-id":
      return generateNeighborhoodIdQuestion(opts);
    case "neighbor":
      return generateNeighborQuestion(opts);
    case "find-neighborhood":
      return generateFindNeighborhoodQuestion(opts);
  }
}

/** Deterministically generate a sequence of questions for a session. */
export function generateQuestionSequence(
  dataset: QuizDataset,
  seed: number | string,
  length: number,
  typeSequence: (index: number) => GeneratableQuestionType,
  difficulty?: Difficulty,
): Question[] {
  const questions: Question[] = [];
  for (let index = 0; index < length; index++) {
    const type = typeSequence(index);
    questions.push(generateQuestion(type, { dataset, seed, index, difficulty }));
  }
  return questions;
}
