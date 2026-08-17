import { createEmptyProgress, type ProgressState, type ProgressStore } from "@nycng/domain";

const STORAGE_KEY = "nycng:progress:v1";

/** ADR 0006: local-first persistence. Fails silently to in-memory-only behavior if storage is unavailable (e.g. private browsing). */
export function createLocalStorageProgressStore(): ProgressStore {
  return {
    load(): ProgressState {
      if (typeof window === "undefined") return createEmptyProgress();
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return createEmptyProgress();
        const parsed = JSON.parse(raw) as ProgressState;
        if (parsed.version !== 1 || typeof parsed.skills !== "object") return createEmptyProgress();
        return parsed;
      } catch {
        return createEmptyProgress();
      }
    },
    save(state: ProgressState) {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Storage unavailable/full — progress just won't persist across reloads this session.
      }
    },
  };
}
