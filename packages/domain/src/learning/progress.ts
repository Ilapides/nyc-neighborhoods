/**
 * Progress tracking with SM-2 spaced-repetition scheduling (see
 * docs/roadmap.md — this replaces the MVP's simpler recency/correctness
 * heuristic). Each skill carries both the raw correct/incorrect history
 * (used for the Progress page's accuracy display, unaffected by this) and
 * SM-2 state (repetition count, easiness factor, interval, due date) used
 * to decide *when* a skill should come up again in Practice mode.
 */

export const MS_PER_DAY = 86_400_000;

const DEFAULT_EASINESS = 2.5;
const MIN_EASINESS = 1.3;
// Textbook SM-2 reschedules a lapse for "tomorrow," which is right for a
// long-term flashcard deck but wrong here: getting something wrong is a
// learning moment that should resurface again *this session*, not be
// deferred a full day (product feedback explicitly wants weak areas to
// keep coming back up, not disappear once missed). A short relearning
// step, then normal day-scale SM-2 once it's answered correctly again.
const LAPSE_STEP_MS = 10 * 60 * 1000;

export interface SkillStats {
  correct: number;
  incorrect: number;
  lastSeenAt: number;
  lastCorrect: boolean;
  /**
   * SM-2 scheduling state. Optional because a skill answered before this
   * scheduler existed (a v1 progress blob) won't have it yet — every field
   * that reads it treats a missing value as "due now" / "fresh start"
   * rather than requiring an explicit migration pass. `recordAnswer`
   * always writes all four together going forward.
   */
  repetition?: number;
  /** SM-2 "E-Factor" — how much the interval grows on each successful repetition. */
  easiness?: number;
  /** Current inter-repetition interval, in days. */
  intervalDays?: number;
  /** Timestamp this skill is next due for review. */
  dueAt?: number;
}

export const PROGRESS_VERSION = 2;

export interface ProgressState {
  version: typeof PROGRESS_VERSION;
  skills: Record<string, SkillStats>;
  sessionsCompleted: number;
}

export function createEmptyProgress(): ProgressState {
  return { version: PROGRESS_VERSION, skills: {}, sessionsCompleted: 0 };
}

/**
 * SM-2 (Wozniak, SuperMemo), adapted for a binary correct/incorrect signal
 * rather than the original 0-5 quality scale: correct maps to quality 5
 * ("good"), incorrect to quality 2 — below the quality-3 threshold that
 * resets the repetition streak and drops the interval back to 1 day.
 * Missing prior state (a legacy v1 progress blob, or a never-seen skill)
 * defaults to a fresh SM-2 start rather than requiring an explicit
 * migration step — existing correct/incorrect history is preserved as-is,
 * SM-2 scheduling just begins from this answer.
 */
function nextSm2State(
  prev: Pick<SkillStats, "repetition" | "easiness" | "intervalDays"> | undefined,
  correct: boolean,
  now: number,
): Pick<SkillStats, "repetition" | "easiness" | "intervalDays" | "dueAt"> {
  const repetition = prev?.repetition ?? 0;
  const easiness = prev?.easiness ?? DEFAULT_EASINESS;
  const quality = correct ? 5 : 2;
  const nextEasiness = Math.max(MIN_EASINESS, easiness + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));

  if (quality < 3) {
    return { repetition: 0, easiness: nextEasiness, intervalDays: 1, dueAt: now + LAPSE_STEP_MS };
  }

  const nextRepetition = repetition + 1;
  let nextInterval: number;
  if (nextRepetition === 1) nextInterval = 1;
  else if (nextRepetition === 2) nextInterval = 6;
  else nextInterval = Math.round((prev?.intervalDays ?? 1) * easiness);

  return {
    repetition: nextRepetition,
    easiness: nextEasiness,
    intervalDays: nextInterval,
    dueAt: now + nextInterval * MS_PER_DAY,
  };
}

export function recordAnswer(
  state: ProgressState,
  skillId: string,
  correct: boolean,
  now: number = Date.now(),
): ProgressState {
  const prev = state.skills[skillId];
  const next: SkillStats = {
    correct: (prev?.correct ?? 0) + (correct ? 1 : 0),
    incorrect: (prev?.incorrect ?? 0) + (correct ? 0 : 1),
    lastSeenAt: now,
    lastCorrect: correct,
    ...nextSm2State(prev, correct, now),
  };
  return { ...state, skills: { ...state.skills, [skillId]: next } };
}

export function completeSession(state: ProgressState): ProgressState {
  return { ...state, sessionsCompleted: state.sessionsCompleted + 1 };
}

/** Accuracy in [0, 1], or null if the skill has never been attempted. */
export function accuracy(stats: SkillStats | undefined): number | null {
  if (!stats) return null;
  const total = stats.correct + stats.incorrect;
  if (total === 0) return null;
  return stats.correct / total;
}

export type MasteryLevel = "unstudied" | "weak" | "developing" | "strong";

export function masteryLevel(stats: SkillStats | undefined): MasteryLevel {
  const acc = accuracy(stats);
  if (acc === null) return "unstudied";
  const total = (stats?.correct ?? 0) + (stats?.incorrect ?? 0);
  // Require a few attempts before calling something "strong" — a single
  // lucky guess shouldn't read as mastery.
  if (acc >= 0.8 && total >= 3) return "strong";
  if (acc >= 0.5) return "developing";
  return "weak";
}
