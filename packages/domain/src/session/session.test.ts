import { describe, expect, it } from "vitest";
import { testDataset } from "../fixtures/testDataset";
import { createEmptyProgress, recordAnswer } from "../learning/progress";
import { skillIdForQuestion } from "../scoring/scoring";
import {
  answerCurrentQuestion,
  createSession,
  generateNextQuestion,
  isSessionComplete,
  sessionScore,
} from "./session";

describe("challenge session", () => {
  it("completes after the configured length", () => {
    let state = createSession({ mode: "challenge", seed: 1, length: 3 });
    let progress = createEmptyProgress();
    expect(isSessionComplete(state)).toBe(false);
    for (let i = 0; i < 3; i++) {
      const q = generateNextQuestion(testDataset, state, progress);
      const answer =
        q.type === "find-neighborhood"
          ? ({ type: "point" as const, point: testDataset.neighborhoods[0]!.representativePoint })
          : ({ type: "choice" as const, choiceId: q.correctChoiceId });
      const outcome = answerCurrentQuestion(testDataset, state, q, answer);
      state = outcome.state;
    }
    expect(isSessionComplete(state)).toBe(true);
    expect(state.history).toHaveLength(3);
  });

  it("is reproducible from its seed alone (no progress dependency)", () => {
    const stateA = createSession({ mode: "challenge", seed: "bug-report-42", length: 4 });
    const stateB = createSession({ mode: "challenge", seed: "bug-report-42", length: 4 });
    const progress = createEmptyProgress();
    const qsA = [0, 1, 2, 3].map((i) => generateNextQuestion(testDataset, { ...stateA, nextIndex: i }, progress));
    const qsB = [0, 1, 2, 3].map((i) => generateNextQuestion(testDataset, { ...stateB, nextIndex: i }, progress));
    expect(qsA.map((q) => q.id)).toEqual(qsB.map((q) => q.id));
  });

  it("tracks score across answered questions", () => {
    let state = createSession({ mode: "challenge", seed: 7, length: 2 });
    const progress = createEmptyProgress();
    const q1 = generateNextQuestion(testDataset, state, progress);
    const a1 =
      q1.type === "find-neighborhood"
        ? { type: "point" as const, point: { lon: 0, lat: 0 } }
        : { type: "choice" as const, choiceId: q1.correctChoiceId };
    state = answerCurrentQuestion(testDataset, state, q1, a1).state;
    expect(sessionScore(state).total).toBe(1);
  });
});

describe("practice session", () => {
  it("never completes (endless)", () => {
    const state = createSession({ mode: "practice", seed: 1 });
    expect(isSessionComplete(state)).toBe(false);
  });

  it("updating progress mid-session influences subsequent adaptive target selection", () => {
    let progress = createEmptyProgress();
    // Make every neighborhood except Ridgewood "mastered" so adaptive
    // selection should favor Ridgewood questions going forward.
    const now = Date.now();
    for (const n of testDataset.neighborhoods) {
      if (n.id === "test:ridgewood") continue;
      for (let i = 0; i < 5; i++) {
        progress = recordAnswer(progress, `neighborhood:${n.id}`, true, now);
      }
    }
    let state = createSession({ mode: "practice", seed: 3 });
    let ridgewoodSeen = 0;
    for (let i = 0; i < 40; i++) {
      const q = generateNextQuestion(testDataset, state, progress);
      const skillId = skillIdForQuestion(q);
      if (skillId.includes("ridgewood")) ridgewoodSeen++;
      const answer =
        q.type === "find-neighborhood"
          ? { type: "point" as const, point: testDataset.neighborhoods[0]!.representativePoint }
          : { type: "choice" as const, choiceId: q.correctChoiceId };
      state = answerCurrentQuestion(testDataset, state, q, answer).state;
    }
    expect(ridgewoodSeen).toBeGreaterThan(0);
  });
});
