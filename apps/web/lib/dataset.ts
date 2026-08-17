"use client";

import { useEffect, useState } from "react";
import type { QuizDataset } from "@nycng/domain";

let cached: QuizDataset | null = null;
let inflight: Promise<QuizDataset> | null = null;

async function loadDataset(): Promise<QuizDataset> {
  if (cached) return cached;
  if (!inflight) {
    inflight = fetch("/data/quiz-data.json")
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load quiz data: ${res.status}`);
        const data = (await res.json()) as QuizDataset;
        cached = data;
        return data;
      })
      .catch((err) => {
        inflight = null;
        throw err;
      });
  }
  return inflight;
}

export interface UseQuizDatasetResult {
  dataset: QuizDataset | null;
  error: Error | null;
}

/** Loads the versioned, statically-generated geo-data pipeline output once and caches it in memory. */
export function useQuizDataset(): UseQuizDatasetResult {
  const [dataset, setDataset] = useState<QuizDataset | null>(cached);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (dataset) return;
    let cancelled = false;
    loadDataset()
      .then((d) => {
        if (!cancelled) setDataset(d);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err : new Error(String(err)));
      });
    return () => {
      cancelled = true;
    };
  }, [dataset]);

  return { dataset, error };
}
