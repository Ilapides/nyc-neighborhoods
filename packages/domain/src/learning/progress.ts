/**
 * Lightweight, explainable progress tracking. Deliberately simple (no ML,
 * no full SM-2 spaced-repetition scheduler yet — see docs/roadmap.md) but
 * shaped so a richer scheduler can replace `selectionWeight` later without
 * changing the stored data shape.
 */

export interface SkillStats {
  correct: number;
  incorrect: number;
  lastSeenAt: number;
  lastCorrect: boolean;
}

export interface ProgressState {
  version: 1;
  skills: Record<string, SkillStats>;
  sessionsCompleted: number;
}

export function createEmptyProgress(): ProgressState {
  return { version: 1, skills: {}, sessionsCompleted: 0 };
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
