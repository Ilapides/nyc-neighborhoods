import { describe, expect, it } from "vitest";
import { testDataset } from "../fixtures/testDataset";
import { createRng } from "../rng/rng";
import { createEmptyProgress, recordAnswer, MS_PER_DAY } from "./progress";
import {
  boroughMasteryScore,
  chooseAdaptiveNeighborhood,
  chooseAdaptiveQuestionType,
  selectionWeight,
  skillIdForBorough,
  skillIdForNeighborhood,
} from "./selection";

describe("selectionWeight", () => {
  it("gives new (never-seen) skills a solid default weight", () => {
    expect(selectionWeight(undefined)).toBeGreaterThan(0);
  });

  it("prioritizes a due/overdue skill over one not yet due", () => {
    const now = Date.now();
    const due = selectionWeight({ correct: 5, incorrect: 0, lastSeenAt: now, lastCorrect: true, dueAt: now - 1 }, now);
    const notDue = selectionWeight(
      { correct: 5, incorrect: 0, lastSeenAt: now, lastCorrect: true, dueAt: now + 10 * MS_PER_DAY },
      now,
    );
    expect(due).toBeGreaterThan(notDue);
  });

  it("gives a recently-wrong answer a bump over an equally-overdue but last-correct one", () => {
    const now = Date.now();
    const recentWrong = selectionWeight(
      { correct: 5, incorrect: 5, lastSeenAt: now, lastCorrect: false, dueAt: now },
      now,
    );
    const recentRight = selectionWeight(
      { correct: 5, incorrect: 5, lastSeenAt: now, lastCorrect: true, dueAt: now },
      now,
    );
    expect(recentWrong).toBeGreaterThan(recentRight);
  });

  it("never drops to zero for a skill that isn't due yet, so it can still occasionally come up", () => {
    const now = Date.now();
    const notDue = selectionWeight(
      { correct: 100, incorrect: 0, lastSeenAt: now, lastCorrect: true, dueAt: now + 30 * MS_PER_DAY },
      now,
    );
    expect(notDue).toBeGreaterThan(0);
  });

  it("increases weight the more overdue a skill is, up to a cap", () => {
    const now = Date.now();
    const slightlyOverdue = selectionWeight(
      { correct: 10, incorrect: 0, lastSeenAt: now, lastCorrect: true, dueAt: now - 1 * MS_PER_DAY },
      now,
    );
    const veryOverdue = selectionWeight(
      { correct: 10, incorrect: 0, lastSeenAt: now, lastCorrect: true, dueAt: now - 20 * MS_PER_DAY },
      now,
    );
    expect(veryOverdue).toBeGreaterThan(slightlyOverdue);
  });

  it("treats a legacy skill with no dueAt (pre-SM2 progress data) as due now, not stuck forever", () => {
    const now = Date.now();
    const legacy = selectionWeight({ correct: 3, incorrect: 1, lastSeenAt: now, lastCorrect: true }, now);
    const notDue = selectionWeight(
      { correct: 3, incorrect: 1, lastSeenAt: now, lastCorrect: true, dueAt: now + 10 * MS_PER_DAY },
      now,
    );
    expect(legacy).toBeGreaterThan(notDue);
  });
});

describe("chooseAdaptiveNeighborhood", () => {
  it("excludes non-quizzable areas (e.g. a park)", () => {
    const rng = createRng(1);
    const progress = createEmptyProgress();
    for (let i = 0; i < 200; i++) {
      const n = chooseAdaptiveNeighborhood(testDataset, progress, rng);
      expect(n.quizzable).toBe(true);
    }
  });

  it("excludes lowConfidenceArea neighborhoods", () => {
    const rng = createRng(1);
    let progress = createEmptyProgress();
    for (let i = 0; i < 200; i++) {
      const n = chooseAdaptiveNeighborhood(testDataset, progress, rng);
      expect(n.lowConfidenceArea).toBe(false);
    }
  });

  it("strongly favors a weak (recently-lapsed) skill over correctly-answered ones, once its short relearning step is due", () => {
    let progress = createEmptyProgress();
    const now = Date.now();
    for (const n of testDataset.neighborhoods) {
      const strong = n.id !== "test:ridgewood";
      progress = recordAnswer(progress, skillIdForNeighborhood(n.id), strong, now);
      progress = recordAnswer(progress, skillIdForNeighborhood(n.id), strong, now);
      progress = recordAnswer(progress, skillIdForNeighborhood(n.id), strong, now);
    }
    // Correct answers graduate to a day-scale interval (not due again this
    // session); an incorrect answer's short relearning step (10 minutes)
    // elapses well before that, so it alone is due here.
    const laterInSameSession = now + 15 * 60 * 1000;
    const rng = createRng(2);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 300; i++) {
      const n = chooseAdaptiveNeighborhood(testDataset, progress, rng, laterInSameSession);
      counts[n.id] = (counts[n.id] ?? 0) + 1;
    }
    const ridgewoodCount = counts["test:ridgewood"] ?? 0;
    const avgOtherCount =
      (300 - ridgewoodCount) / (testDataset.neighborhoods.filter((n) => !n.lowConfidenceArea).length - 1);
    expect(ridgewoodCount).toBeGreaterThan(avgOtherCount);
  });
});

describe("boroughMasteryScore", () => {
  it("is 0 for a brand-new player", () => {
    expect(boroughMasteryScore(testDataset, createEmptyProgress())).toBe(0);
  });

  it("increases as boroughs are answered correctly, and requires a few attempts to fully count", () => {
    const now = Date.now();
    let progress = createEmptyProgress();
    // Only one correct attempt so far — confidence should be partial (1/3).
    progress = recordAnswer(progress, skillIdForBorough("brooklyn"), true, now);
    const partial = boroughMasteryScore(testDataset, progress);
    expect(partial).toBeGreaterThan(0);
    expect(partial).toBeLessThan(1 / testDataset.boroughs.length);

    for (const b of testDataset.boroughs) {
      progress = recordAnswer(progress, skillIdForBorough(b.id), true, now);
      progress = recordAnswer(progress, skillIdForBorough(b.id), true, now);
      progress = recordAnswer(progress, skillIdForBorough(b.id), true, now);
    }
    expect(boroughMasteryScore(testDataset, progress)).toBe(1);
  });
});

describe("chooseAdaptiveQuestionType", () => {
  it("gives borough-id meaningful presence for a brand-new player", () => {
    const rng = createRng(5);
    const progress = createEmptyProgress();
    const counts: Record<string, number> = {};
    for (let i = 0; i < 600; i++) {
      const type = chooseAdaptiveQuestionType(testDataset, progress, rng);
      counts[type] = (counts[type] ?? 0) + 1;
    }
    expect(counts["borough-id"]).toBeGreaterThan(50);
  });

  it("fades borough-id out once the player has demonstrated borough mastery", () => {
    const now = Date.now();
    let progress = createEmptyProgress();
    for (const b of testDataset.boroughs) {
      for (let i = 0; i < 4; i++) progress = recordAnswer(progress, skillIdForBorough(b.id), true, now);
    }
    const rng = createRng(5);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 600; i++) {
      const type = chooseAdaptiveQuestionType(testDataset, progress, rng);
      counts[type] = (counts[type] ?? 0) + 1;
    }
    // Still occasionally reviewed (never fully zero), but clearly rarer
    // than neighborhood-id, and rarer than it was for a new player.
    expect(counts["borough-id"]).toBeGreaterThan(0);
    expect(counts["borough-id"]).toBeLessThan(counts["neighborhood-id"]!);
  });
});
