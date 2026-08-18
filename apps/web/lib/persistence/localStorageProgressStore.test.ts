import { beforeEach, describe, expect, it } from "vitest";
import { recordAnswer } from "@nycng/domain";
import { createLocalStorageProgressStore } from "./localStorageProgressStore";

describe("createLocalStorageProgressStore", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns an empty progress state when nothing is stored", () => {
    const store = createLocalStorageProgressStore();
    expect(store.load()).toEqual({ version: 2, skills: {}, sessionsCompleted: 0 });
  });

  it("round-trips a saved state through save/load", () => {
    const store = createLocalStorageProgressStore();
    const state = recordAnswer(store.load(), "neighborhood:test:astoria", true, 1000);
    store.save(state);

    const reloaded = createLocalStorageProgressStore().load();
    expect(reloaded).toEqual(state);
  });

  it("falls back to empty progress on corrupted JSON", () => {
    window.localStorage.setItem("nycng:progress:v1", "{not json");
    const store = createLocalStorageProgressStore();
    expect(store.load()).toEqual({ version: 2, skills: {}, sessionsCompleted: 0 });
  });

  it("falls back to empty progress on an unrecognized schema version", () => {
    window.localStorage.setItem("nycng:progress:v1", JSON.stringify({ version: 99, skills: {} }));
    const store = createLocalStorageProgressStore();
    expect(store.load()).toEqual({ version: 2, skills: {}, sessionsCompleted: 0 });
  });

  it("upgrades pre-SM2 (v1) progress in place, preserving accumulated history instead of wiping it", () => {
    const v1Skill = { correct: 7, incorrect: 2, lastSeenAt: 1000, lastCorrect: true };
    window.localStorage.setItem(
      "nycng:progress:v1",
      JSON.stringify({ version: 1, skills: { "neighborhood:test:astoria": v1Skill }, sessionsCompleted: 3 }),
    );
    const store = createLocalStorageProgressStore();
    const loaded = store.load();
    expect(loaded.version).toBe(2);
    expect(loaded.sessionsCompleted).toBe(3);
    // Old fields preserved as-is; SM-2 fields simply absent until the next answer.
    expect(loaded.skills["neighborhood:test:astoria"]).toEqual(v1Skill);
  });
});
