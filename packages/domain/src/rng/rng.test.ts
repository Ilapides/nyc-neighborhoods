import { describe, expect, it } from "vitest";
import { createRng, hashSeed, pick, randomInt, sample, shuffle, weightedPick } from "./rng";

describe("createRng", () => {
  it("is deterministic for a given seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());
    expect(seqA).toEqual(seqB);
  });

  it("produces values in [0, 1)", () => {
    const rng = createRng(1);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("different seeds produce different sequences", () => {
    const a = createRng(1)();
    const b = createRng(2)();
    expect(a).not.toBe(b);
  });
});

describe("hashSeed", () => {
  it("is deterministic for the same string", () => {
    expect(hashSeed("session-abc")).toBe(hashSeed("session-abc"));
  });

  it("differs for different strings", () => {
    expect(hashSeed("session-abc")).not.toBe(hashSeed("session-xyz"));
  });
});

describe("shuffle / sample / pick / weightedPick", () => {
  it("shuffle does not mutate input and preserves elements", () => {
    const input = [1, 2, 3, 4, 5];
    const rng = createRng(7);
    const out = shuffle(rng, input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
    expect(out.slice().sort()).toEqual(input.slice().sort());
  });

  it("shuffle is deterministic for a given seed", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(shuffle(createRng(99), input)).toEqual(shuffle(createRng(99), input));
  });

  it("sample returns the requested count without duplicates", () => {
    const input = ["a", "b", "c", "d", "e"];
    const out = sample(createRng(3), input, 3);
    expect(out).toHaveLength(3);
    expect(new Set(out).size).toBe(3);
  });

  it("sample clamps count to input length", () => {
    const out = sample(createRng(3), [1, 2], 5);
    expect(out).toHaveLength(2);
  });

  it("pick throws on empty array", () => {
    expect(() => pick(createRng(1), [])).toThrow();
  });

  it("randomInt stays within bounds", () => {
    const rng = createRng(5);
    for (let i = 0; i < 500; i++) {
      const v = randomInt(rng, 10);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(10);
    }
  });

  it("weightedPick heavily favors a dominant weight", () => {
    const rng = createRng(11);
    const counts = { a: 0, b: 0 };
    for (let i = 0; i < 500; i++) {
      const choice = weightedPick(rng, ["a", "b"] as const, [99, 1]);
      counts[choice]++;
    }
    expect(counts.a).toBeGreaterThan(counts.b);
  });
});
