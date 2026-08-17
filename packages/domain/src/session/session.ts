import type { QuizDataset } from "../geo/types";
import { chooseAdaptiveNeighborhood, chooseAdaptiveQuestionType } from "../learning/selection";
import type { ProgressState } from "../learning/progress";
import { createRng, hashSeed } from "../rng/rng";
import type { Rng } from "../rng/rng";
import {
  generateQuestion,
  type GeneratableQuestionType,
} from "../questions/generators";
import type { Answer, AnswerResult, Difficulty, Question } from "../questions/types";
import { scoreAnswer } from "../scoring/scoring";

export type SessionMode = "practice" | "challenge";

export interface SessionConfig {
  mode: SessionMode;
  seed: number | string;
  /** Challenge mode only; ignored (endless) in practice mode. Default 10. */
  length?: number;
  difficulty?: Difficulty;
}

export interface SessionRecord {
  question: Question;
  answer: Answer;
  result: AnswerResult;
}

export interface SessionState {
  config: SessionConfig;
  nextIndex: number;
  history: SessionRecord[];
}

const DEFAULT_CHALLENGE_LENGTH = 10;

// Challenge mode must stay a pure function of (seed, index) — see
// generateNextQuestion's docstring — so its type mix is a fixed ratio
// rather than progress-adaptive. Borough ID is a genuine "intro level"
// skill and was showing up too often (product feedback), so it's
// deliberately the rarest here (1/8) rather than 1/4. neighborhood-id
// stays the dominant core skill; find-neighborhood and neighbor (added
// after adjacency-based questions shipped) share roughly equal billing
// as the two "secondary" spatial-reasoning types.
const TYPE_SEQUENCE: readonly GeneratableQuestionType[] = [
  "neighborhood-id",
  "find-neighborhood",
  "neighborhood-id",
  "neighbor",
  "neighborhood-id",
  "borough-id",
  "find-neighborhood",
  "neighbor",
];

export function createSession(config: SessionConfig): SessionState {
  return { config, nextIndex: 0, history: [] };
}

export function isSessionComplete(state: SessionState): boolean {
  if (state.config.mode === "challenge") {
    return state.nextIndex >= (state.config.length ?? DEFAULT_CHALLENGE_LENGTH);
  }
  return false;
}

function seedNumber(seed: number | string): number {
  return typeof seed === "number" ? seed >>> 0 : hashSeed(seed);
}

function typeForIndex(index: number): GeneratableQuestionType {
  return TYPE_SEQUENCE[index % TYPE_SEQUENCE.length]!;
}

/**
 * Produce the next question for a session.
 *
 * Challenge mode is a pure function of (seed, index) — fully reproducible
 * from a bug report's seed alone, by design (docs/testing-strategy.md).
 * Practice mode additionally depends on `progress`, so it is adaptive but
 * only reproducible given a progress snapshot, not seed alone — an
 * accepted tradeoff of being adaptive (see docs/question-generation.md).
 */
export function generateNextQuestion(
  dataset: QuizDataset,
  state: SessionState,
  progress: ProgressState,
): Question {
  const base = { dataset, seed: state.config.seed, index: state.nextIndex, difficulty: state.config.difficulty };

  if (state.config.mode === "challenge") {
    return generateQuestion(typeForIndex(state.nextIndex), base);
  }

  // Practice: bias both the question type and which neighborhood is
  // targeted using the learning model (e.g. "which borough?" fades out as
  // the player demonstrates borough mastery — see
  // learning/selection.ts:chooseAdaptiveQuestionType), while still
  // deriving choice-shuffle/point-sampling randomness deterministically
  // from (seed, index) for internal consistency.
  const selectorRng: Rng = createRng((seedNumber(state.config.seed) ^ (state.nextIndex * 0x2545f4)) >>> 0);
  const type = chooseAdaptiveQuestionType(dataset, progress, selectorRng);
  const target = chooseAdaptiveNeighborhood(dataset, progress, selectorRng);
  return generateQuestion(type, { ...base, forceTargetNeighborhoodId: target.id });
}

export function answerCurrentQuestion(
  dataset: QuizDataset,
  state: SessionState,
  question: Question,
  answer: Answer,
): { state: SessionState; result: AnswerResult } {
  const result = scoreAnswer(dataset, question, answer);
  const nextState: SessionState = {
    ...state,
    nextIndex: state.nextIndex + 1,
    history: [...state.history, { question, answer, result }],
  };
  return { state: nextState, result };
}

export function sessionScore(state: SessionState): { correct: number; total: number } {
  const correct = state.history.filter((h) => h.result.correct).length;
  return { correct, total: state.history.length };
}
