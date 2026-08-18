import { describe, expect, it } from "vitest";
import { accuracy, completeSession, createEmptyProgress, masteryLevel, recordAnswer, MS_PER_DAY } from "./progress";

describe("recordAnswer", () => {
  it("creates a new skill entry on first answer, starting SM-2 scheduling", () => {
    const state = recordAnswer(createEmptyProgress(), "neighborhood:test:astoria", true, 1000);
    expect(state.skills["neighborhood:test:astoria"]).toEqual({
      correct: 1,
      incorrect: 0,
      lastSeenAt: 1000,
      lastCorrect: true,
      repetition: 1,
      easiness: 2.6,
      intervalDays: 1,
      dueAt: 1000 + MS_PER_DAY,
    });
  });

  it("accumulates correct/incorrect counts over multiple answers", () => {
    let state = createEmptyProgress();
    state = recordAnswer(state, "s", true, 1);
    state = recordAnswer(state, "s", false, 2);
    state = recordAnswer(state, "s", true, 3);
    expect(state.skills.s!.correct).toBe(2);
    expect(state.skills.s!.incorrect).toBe(1);
    expect(state.skills.s!.lastSeenAt).toBe(3);
    expect(state.skills.s!.lastCorrect).toBe(true);
  });

  it("does not mutate the input state", () => {
    const state = createEmptyProgress();
    recordAnswer(state, "s", true);
    expect(state.skills.s).toBeUndefined();
  });

  it("grows the interval on consecutive correct answers (1 day, then 6, then interval * easiness)", () => {
    let state = createEmptyProgress();
    state = recordAnswer(state, "s", true, 0);
    expect(state.skills.s!.intervalDays).toBe(1);
    state = recordAnswer(state, "s", true, 0);
    expect(state.skills.s!.intervalDays).toBe(6);
    state = recordAnswer(state, "s", true, 0);
    expect(state.skills.s!.intervalDays).toBeGreaterThan(6);
  });

  it("resets the repetition streak and interval to 1 day on an incorrect answer", () => {
    let state = createEmptyProgress();
    state = recordAnswer(state, "s", true, 0);
    state = recordAnswer(state, "s", true, 0);
    expect(state.skills.s!.repetition).toBe(2);
    state = recordAnswer(state, "s", false, 0);
    expect(state.skills.s!.repetition).toBe(0);
    expect(state.skills.s!.intervalDays).toBe(1);
  });

  it("never drops easiness below the SM-2 floor of 1.3, even after many wrong answers", () => {
    let state = createEmptyProgress();
    for (let i = 0; i < 50; i++) state = recordAnswer(state, "s", false, 0);
    expect(state.skills.s!.easiness).toBeGreaterThanOrEqual(1.3);
  });

  it("schedules the next due date in the future, proportional to the interval", () => {
    const state = recordAnswer(createEmptyProgress(), "s", true, 1000);
    expect(state.skills.s!.dueAt).toBe(1000 + state.skills.s!.intervalDays! * MS_PER_DAY);
  });
});

describe("accuracy", () => {
  it("is null for an unattempted skill", () => {
    expect(accuracy(undefined)).toBeNull();
  });

  it("computes correct / total", () => {
    expect(
      accuracy({
        correct: 3,
        incorrect: 1,
        lastSeenAt: 0,
        lastCorrect: true,
        repetition: 1,
        easiness: 2.5,
        intervalDays: 1,
        dueAt: 0,
      }),
    ).toBe(0.75);
  });
});

describe("masteryLevel", () => {
  it("is unstudied with no attempts", () => {
    expect(masteryLevel(undefined)).toBe("unstudied");
  });

  it("is weak with poor accuracy", () => {
    expect(
      masteryLevel({
        correct: 1,
        incorrect: 4,
        lastSeenAt: 0,
        lastCorrect: false,
        repetition: 0,
        easiness: 2.5,
        intervalDays: 1,
        dueAt: 0,
      }),
    ).toBe("weak");
  });

  it("requires several attempts before calling something strong", () => {
    expect(
      masteryLevel({
        correct: 1,
        incorrect: 0,
        lastSeenAt: 0,
        lastCorrect: true,
        repetition: 1,
        easiness: 2.5,
        intervalDays: 1,
        dueAt: 0,
      }),
    ).not.toBe("strong");
    expect(
      masteryLevel({
        correct: 4,
        incorrect: 1,
        lastSeenAt: 0,
        lastCorrect: true,
        repetition: 4,
        easiness: 2.5,
        intervalDays: 6,
        dueAt: 0,
      }),
    ).toBe("strong");
  });
});

describe("completeSession", () => {
  it("increments the session counter", () => {
    const state = completeSession(completeSession(createEmptyProgress()));
    expect(state.sessionsCompleted).toBe(2);
  });
});
