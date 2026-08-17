import { describe, expect, it } from "vitest";
import { accuracy, completeSession, createEmptyProgress, masteryLevel, recordAnswer } from "./progress";

describe("recordAnswer", () => {
  it("creates a new skill entry on first answer", () => {
    const state = recordAnswer(createEmptyProgress(), "neighborhood:test:astoria", true, 1000);
    expect(state.skills["neighborhood:test:astoria"]).toEqual({
      correct: 1,
      incorrect: 0,
      lastSeenAt: 1000,
      lastCorrect: true,
    });
  });

  it("accumulates correct/incorrect counts over multiple answers", () => {
    let state = createEmptyProgress();
    state = recordAnswer(state, "s", true, 1);
    state = recordAnswer(state, "s", false, 2);
    state = recordAnswer(state, "s", true, 3);
    expect(state.skills.s).toEqual({ correct: 2, incorrect: 1, lastSeenAt: 3, lastCorrect: true });
  });

  it("does not mutate the input state", () => {
    const state = createEmptyProgress();
    recordAnswer(state, "s", true);
    expect(state.skills.s).toBeUndefined();
  });
});

describe("accuracy", () => {
  it("is null for an unattempted skill", () => {
    expect(accuracy(undefined)).toBeNull();
  });

  it("computes correct / total", () => {
    expect(accuracy({ correct: 3, incorrect: 1, lastSeenAt: 0, lastCorrect: true })).toBe(0.75);
  });
});

describe("masteryLevel", () => {
  it("is unstudied with no attempts", () => {
    expect(masteryLevel(undefined)).toBe("unstudied");
  });

  it("is weak with poor accuracy", () => {
    expect(masteryLevel({ correct: 1, incorrect: 4, lastSeenAt: 0, lastCorrect: false })).toBe("weak");
  });

  it("requires several attempts before calling something strong", () => {
    expect(masteryLevel({ correct: 1, incorrect: 0, lastSeenAt: 0, lastCorrect: true })).not.toBe("strong");
    expect(masteryLevel({ correct: 4, incorrect: 1, lastSeenAt: 0, lastCorrect: true })).toBe("strong");
  });
});

describe("completeSession", () => {
  it("increments the session counter", () => {
    const state = completeSession(completeSession(createEmptyProgress()));
    expect(state.sessionsCompleted).toBe(2);
  });
});
