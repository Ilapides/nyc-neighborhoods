import { describe, expect, it } from "vitest";
import { testDataset } from "../fixtures/testDataset";
import {
  generateBoroughIdQuestion,
  generateFindNeighborhoodQuestion,
  generateNeighborhoodIdQuestion,
  generateNeighborQuestion,
  generateQuestionSequence,
} from "./generators";

describe("generateNeighborhoodIdQuestion", () => {
  it("is deterministic for a given seed and index", () => {
    const a = generateNeighborhoodIdQuestion({ dataset: testDataset, seed: 123, index: 0 });
    const b = generateNeighborhoodIdQuestion({ dataset: testDataset, seed: 123, index: 0 });
    expect(a).toEqual(b);
  });

  it("produces different questions for different indices", () => {
    const questions = Array.from({ length: 8 }, (_, i) =>
      generateNeighborhoodIdQuestion({ dataset: testDataset, seed: 123, index: i }),
    );
    const ids = new Set(questions.map((q) => q.id));
    expect(ids.size).toBe(8);
  });

  it("includes the correct answer among the choices exactly once", () => {
    const q = generateNeighborhoodIdQuestion({ dataset: testDataset, seed: 5, index: 0 });
    const matches = q.choices.filter((c) => c.id === q.correctChoiceId);
    expect(matches).toHaveLength(1);
  });

  it("never targets or offers a non-quizzable area (e.g. a park) as target or choice", () => {
    for (let seed = 0; seed < 100; seed++) {
      const q = generateNeighborhoodIdQuestion({ dataset: testDataset, seed, index: 0 });
      expect(q.targetEntityId).not.toBe("test:mccarren-park");
      expect(q.choices.map((c) => c.id)).not.toContain("test:mccarren-park");
    }
  });

  it("never targets a lowConfidenceArea neighborhood", () => {
    for (let i = 0; i < 50; i++) {
      const q = generateNeighborhoodIdQuestion({ dataset: testDataset, seed: i, index: 0 });
      const target = testDataset.neighborhoods.find((n) => n.id === q.targetEntityId)!;
      expect(target.lowConfidenceArea).toBe(false);
    }
  });

  it("prefers geographic neighbors as distractors over random ones", () => {
    // Williamsburg's documented neighbors are Greenpoint and Bushwick;
    // with only 3 choices, the distractor set should be a subset of those
    // (no cross-borough noise like Staten Island's St. George).
    let found = false;
    for (let seed = 0; seed < 30 && !found; seed++) {
      const q = generateNeighborhoodIdQuestion({
        dataset: testDataset,
        seed,
        index: 0,
        difficulty: "easy",
      });
      if (q.targetEntityId !== "test:williamsburg") continue;
      found = true;
      const distractorIds = q.choices.map((c) => c.id).filter((id) => id !== q.correctChoiceId);
      for (const id of distractorIds) {
        expect(["test:greenpoint", "test:bushwick"]).toContain(id);
      }
    }
    expect(found).toBe(true);
  });

  it("samples the pin from within the target's safe interior polygon", () => {
    const q = generateNeighborhoodIdQuestion({ dataset: testDataset, seed: 7, index: 0 });
    const target = testDataset.neighborhoods.find((n) => n.id === q.targetEntityId)!;
    expect(target.safeInteriorPolygon).not.toBeNull();
    // Interior polygon is a smaller square centered the same as polygon.
    const half = 0.006;
    expect(Math.abs(q.targetPoint.lon - target.centroid.lon)).toBeLessThanOrEqual(half);
    expect(Math.abs(q.targetPoint.lat - target.centroid.lat)).toBeLessThanOrEqual(half);
  });
});

describe("generateBoroughIdQuestion", () => {
  it("choices always include the correct borough plus distinct distractors", () => {
    const q = generateBoroughIdQuestion({ dataset: testDataset, seed: 42, index: 0 });
    expect(q.choices.map((c) => c.id)).toContain(q.correctChoiceId);
    const uniqueIds = new Set(q.choices.map((c) => c.id));
    expect(uniqueIds.size).toBe(q.choices.length);
  });
});

describe("generateFindNeighborhoodQuestion", () => {
  it("prompts for a specific neighborhood by name", () => {
    const q = generateFindNeighborhoodQuestion({ dataset: testDataset, seed: 1, index: 0 });
    const target = testDataset.neighborhoods.find((n) => n.id === q.targetNeighborhoodId)!;
    expect(q.prompt).toContain(target.name);
  });

  it("does not center the map on the answer itself (that would give it away)", () => {
    for (let seed = 0; seed < 20; seed++) {
      const q = generateFindNeighborhoodQuestion({ dataset: testDataset, seed, index: 0 });
      const target = testDataset.neighborhoods.find((n) => n.id === q.targetNeighborhoodId)!;
      const distance = Math.hypot(
        q.mapState.center.lon - target.representativePoint.lon,
        q.mapState.center.lat - target.representativePoint.lat,
      );
      expect(distance).toBeGreaterThan(0.001);
    }
  });
});

describe("generateNeighborQuestion", () => {
  it("is deterministic for a given seed and index", () => {
    const a = generateNeighborQuestion({ dataset: testDataset, seed: 123, index: 0 });
    const b = generateNeighborQuestion({ dataset: testDataset, seed: 123, index: 0 });
    expect(a).toEqual(b);
  });

  it("the correct answer is always an actual documented neighbor of the target", () => {
    for (let seed = 0; seed < 50; seed++) {
      const q = generateNeighborQuestion({ dataset: testDataset, seed, index: 0 });
      const target = testDataset.neighborhoods.find((n) => n.id === q.targetEntityId)!;
      expect(target.neighborIds).toContain(q.correctChoiceId);
    }
  });

  it("never offers an actual neighbor as a distractor (would make >1 choice correct)", () => {
    for (let seed = 0; seed < 50; seed++) {
      const q = generateNeighborQuestion({ dataset: testDataset, seed, index: 0 });
      const target = testDataset.neighborhoods.find((n) => n.id === q.targetEntityId)!;
      const distractorIds = q.choices.map((c) => c.id).filter((id) => id !== q.correctChoiceId);
      for (const id of distractorIds) {
        expect(target.neighborIds).not.toContain(id);
      }
    }
  });

  it("includes the correct answer among the choices exactly once, all choices unique", () => {
    const q = generateNeighborQuestion({ dataset: testDataset, seed: 5, index: 0 });
    expect(q.choices.filter((c) => c.id === q.correctChoiceId)).toHaveLength(1);
    expect(new Set(q.choices.map((c) => c.id)).size).toBe(q.choices.length);
  });

  it("never uses a non-quizzable area (e.g. a park) as target, correct answer, or distractor", () => {
    for (let seed = 0; seed < 50; seed++) {
      const q = generateNeighborQuestion({ dataset: testDataset, seed, index: 0 });
      expect(q.targetEntityId).not.toBe("test:mccarren-park");
      expect(q.choices.map((c) => c.id)).not.toContain("test:mccarren-park");
    }
  });

  it("highlights the reference (target) neighborhood on the map — not the answer", () => {
    const q = generateNeighborQuestion({ dataset: testDataset, seed: 1, index: 0 });
    expect(q.mapState.highlightNeighborhoodId).toBe(q.targetEntityId);
    expect(q.mapState.highlightNeighborhoodId).not.toBe(q.correctChoiceId);
  });

  it("prompt names the target neighborhood", () => {
    const q = generateNeighborQuestion({ dataset: testDataset, seed: 1, index: 0 });
    const target = testDataset.neighborhoods.find((n) => n.id === q.targetEntityId)!;
    expect(q.prompt).toContain(target.name);
  });

  it("throws a clear error rather than crash when no neighborhood has a quizzable neighbor", () => {
    const isolatedDataset = {
      ...testDataset,
      neighborhoods: testDataset.neighborhoods.filter((n) => n.id === "test:st-george"),
    };
    expect(() => generateNeighborQuestion({ dataset: isolatedDataset, seed: 1, index: 0 })).toThrow(
      /no quizzable neighborhood has a quizzable neighbor/i,
    );
  });
});

describe("generateQuestionSequence", () => {
  it("produces a reproducible sequence for the same seed", () => {
    const typeSeq = (i: number) =>
      (["borough-id", "neighborhood-id", "find-neighborhood"] as const)[i % 3]!;
    const a = generateQuestionSequence(testDataset, "session-42", 6, typeSeq);
    const b = generateQuestionSequence(testDataset, "session-42", 6, typeSeq);
    expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id));
  });
});
