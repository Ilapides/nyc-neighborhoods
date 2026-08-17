import { describe, expect, it } from "vitest";
import { testDataset } from "../fixtures/testDataset";
import { generateBoroughIdQuestion, generateFindNeighborhoodQuestion, generateNeighborhoodIdQuestion } from "../questions/generators";
import { scoreAnswer, skillIdForQuestion } from "./scoring";

describe("scoreAnswer - choice questions", () => {
  it("marks the correct choice as correct", () => {
    const q = generateNeighborhoodIdQuestion({ dataset: testDataset, seed: 1, index: 0 });
    const result = scoreAnswer(testDataset, q, { type: "choice", choiceId: q.correctChoiceId });
    expect(result.correct).toBe(true);
  });

  it("marks a wrong choice as incorrect", () => {
    const q = generateBoroughIdQuestion({ dataset: testDataset, seed: 1, index: 0 });
    const wrong = q.choices.find((c) => c.id !== q.correctChoiceId)!;
    const result = scoreAnswer(testDataset, q, { type: "choice", choiceId: wrong.id });
    expect(result.correct).toBe(false);
  });

  it("throws when given a point answer for a choice question", () => {
    const q = generateBoroughIdQuestion({ dataset: testDataset, seed: 1, index: 0 });
    expect(() => scoreAnswer(testDataset, q, { type: "point", point: { lon: 0, lat: 0 } })).toThrow();
  });
});

describe("scoreAnswer - find questions", () => {
  it("scores a tap inside the target polygon as correct", () => {
    const q = generateFindNeighborhoodQuestion({ dataset: testDataset, seed: 1, index: 0 });
    const target = testDataset.neighborhoods.find((n) => n.id === q.targetNeighborhoodId)!;
    const result = scoreAnswer(testDataset, q, { type: "point", point: target.representativePoint });
    expect(result.correct).toBe(true);
    if (result.type === "find") expect(result.distanceMeters).toBe(0);
  });

  it("scores a tap far away as incorrect", () => {
    const q = generateFindNeighborhoodQuestion({ dataset: testDataset, seed: 1, index: 0 });
    const result = scoreAnswer(testDataset, q, {
      type: "point",
      point: { lon: q.mapState.center.lon + 5, lat: q.mapState.center.lat + 5 },
    });
    expect(result.correct).toBe(false);
  });
});

describe("skillIdForQuestion", () => {
  it("produces a namespaced skill id per question type", () => {
    const b = generateBoroughIdQuestion({ dataset: testDataset, seed: 1, index: 0 });
    const n = generateNeighborhoodIdQuestion({ dataset: testDataset, seed: 1, index: 0 });
    expect(skillIdForQuestion(b)).toMatch(/^borough:/);
    expect(skillIdForQuestion(n)).toMatch(/^neighborhood:/);
  });
});
