import { createEmptyProgress, type ProgressState } from "../learning/progress";
import type { ProgressStore } from "./types";

/** Reference implementation used in tests and as a safe fallback (e.g. private browsing without storage access). */
export function createInMemoryProgressStore(initial?: ProgressState): ProgressStore {
  let state: ProgressState = initial ?? createEmptyProgress();
  return {
    load: () => state,
    save: (next) => {
      state = next;
    },
  };
}
