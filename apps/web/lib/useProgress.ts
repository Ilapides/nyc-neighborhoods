"use client";

import { useCallback, useEffect, useState } from "react";
import { completeSession, createEmptyProgress, recordAnswer, type ProgressState } from "@nycng/domain";
import { createLocalStorageProgressStore } from "./persistence/localStorageProgressStore";

const store = createLocalStorageProgressStore();

/**
 * Progress starts empty on every render (server and first client paint) to
 * avoid a hydration mismatch, then hydrates from localStorage in an
 * effect. Practice mode's adaptive selection only reads `progress` after
 * this hydration completes (see GameScreen), so this doesn't affect
 * gameplay correctness — only when the very first question can be
 * generated.
 */
export function useProgress() {
  const [progress, setProgress] = useState<ProgressState>(createEmptyProgress);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads localStorage, which isn't available during SSR/first paint; must happen post-mount.
    setProgress(store.load());
    setHydrated(true);
  }, []);

  const record = useCallback((skillId: string, correct: boolean) => {
    setProgress((prev) => {
      const next = recordAnswer(prev, skillId, correct);
      store.save(next);
      return next;
    });
  }, []);

  const finishSession = useCallback(() => {
    setProgress((prev) => {
      const next = completeSession(prev);
      store.save(next);
      return next;
    });
  }, []);

  return { progress, hydrated, record, finishSession };
}
