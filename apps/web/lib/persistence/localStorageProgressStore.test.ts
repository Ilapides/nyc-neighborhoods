import { beforeEach, describe, expect, it } from "vitest";
import { recordAnswer } from "@nycng/domain";
import { createLocalStorageProgressStore } from "./localStorageProgressStore";

describe("createLocalStorageProgressStore", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns an empty progress state when nothing is stored", () => {
    const store = createLocalStorageProgressStore();
    expect(store.load()).toEqual({ version: 1, skills: {}, sessionsCompleted: 0 });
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
    expect(store.load()).toEqual({ version: 1, skills: {}, sessionsCompleted: 0 });
  });

  it("falls back to empty progress on an unrecognized schema version", () => {
    window.localStorage.setItem("nycng:progress:v1", JSON.stringify({ version: 99, skills: {} }));
    const store = createLocalStorageProgressStore();
    expect(store.load()).toEqual({ version: 1, skills: {}, sessionsCompleted: 0 });
  });
});
