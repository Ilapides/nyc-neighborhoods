import { describe, expect, it } from "vitest";
import { testDataset } from "../fixtures/testDataset";
import { createRng } from "../rng/rng";
import { createEmptyProgress, recordAnswer } from "./progress";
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

  it("weighs a weak skill higher than a strong one", () => {
    const weak = selectionWeight({ correct: 1, incorrect: 4, lastSeenAt: Date.now(), lastCorrect: false });
    const strong = selectionWeight({ correct: 9, incorrect: 1, lastSeenAt: Date.now(), lastCorrect: true });
    expect(weak).toBeGreaterThan(strong);
  });

  it("gives a recently-wrong answer a bump over an equally-accurate but last-correct one", () => {
    const now = Date.now();
    const recentWrong = selectionWeight({ correct: 5, incorrect: 5, lastSeenAt: now, lastCorrect: false }, now);
    const recentRight = selectionWeight({ correct: 5, incorrect: 5, lastSeenAt: now, lastCorrect: true }, now);
    expect(recentWrong).toBeGreaterThan(recentRight);
  });

  it("never drops to zero, so mastered skills can still be reviewed", () => {
    const now = Date.now();
    const mastered = selectionWeight({ correct: 100, incorrect: 0, lastSeenAt: now, lastCorrect: true }, now);
    expect(mastered).toBeGreaterThan(0);
  });

  it("increases stale (long-unseen) mastered skills over freshly-seen ones", () => {
    const now = Date.now();
    const stale = selectionWeight(
      { correct: 10, incorrect: 0, lastSeenAt: now - 30 * 86_400_000, lastCorrect: true },
      now,
    );
    const fresh = selectionWeight({ correct: 10, incorrect: 0, lastSeenAt: now, lastCorrect: true }, now);
    expect(stale).toBeGreaterThan(fresh);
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

  it("strongly favors a weak skill over strong ones across many draws", () => {
    let progress = createEmptyProgress();
    const now = Date.now();
    for (const n of testDataset.neighborhoods) {
      const strong = n.id !== "test:ridgewood";
      progress = recordAnswer(progress, skillIdForNeighborhood(n.id), strong, now);
      progress = recordAnswer(progress, skillIdForNeighborhood(n.id), strong, now);
      progress = recordAnswer(progress, skillIdForNeighborhood(n.id), strong, now);
    }
    const rng = createRng(2);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 300; i++) {
      const n = chooseAdaptiveNeighborhood(testDataset, progress, rng, now);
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
