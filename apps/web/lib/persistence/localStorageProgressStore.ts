import { createEmptyProgress, PROGRESS_VERSION, type ProgressState, type ProgressStore } from "@nycng/domain";

const STORAGE_KEY = "nycng:progress:v1";

/** ADR 0006: local-first persistence. Fails silently to in-memory-only behavior if storage is unavailable (e.g. private browsing). */
export function createLocalStorageProgressStore(): ProgressStore {
  return {
    load(): ProgressState {
      if (typeof window === "undefined") return createEmptyProgress();
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return createEmptyProgress();
        const parsed = JSON.parse(raw) as Omit<ProgressState, "version"> & { version: number };
        if (typeof parsed.skills !== "object" || parsed.skills === null) return createEmptyProgress();
        // v1 progress predates SM-2 scheduling (see learning/progress.ts) —
        // its skills lack repetition/easiness/interval/dueAt, which
        // recordAnswer already treats as "start fresh from here" via
        // default fallbacks, so upgrading in place (rather than wiping
        // accumulated correct/incorrect history) is safe.
        if (parsed.version === 1 || parsed.version === PROGRESS_VERSION) {
          return { ...parsed, version: PROGRESS_VERSION };
        }
        return createEmptyProgress();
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
