"use client";

import { useEffect, useState } from "react";
import type { FeatureCollection, MultiLineString, Point } from "geojson";

export interface SubwayLineProperties {
  route: string;
  name: string;
}

export interface SubwayStationProperties {
  name: string;
  routes: string[];
  borough: string;
}

export interface SubwayData {
  version: string;
  generatedAt: string;
  attribution: string;
  lines: FeatureCollection<MultiLineString, SubwayLineProperties>;
  stations: FeatureCollection<Point, SubwayStationProperties>;
}

let cached: SubwayData | null = null;
let inflight: Promise<SubwayData> | null = null;

async function loadSubwayData(): Promise<SubwayData> {
  if (cached) return cached;
  if (!inflight) {
    inflight = fetch("/data/subway.json")
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load subway data: ${res.status}`);
        const data = (await res.json()) as SubwayData;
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

/**
 * Loads the subway line/station overlay lazily — only Learn mode uses it,
 * so Practice/Challenge never pay for the fetch (product feedback: shapes
 * alone aren't enough spatial context; subway lines are a real landmark
 * NYC players already navigate by).
 */
export function useSubwayData(enabled: boolean): { subway: SubwayData | null; error: Error | null } {
  const [subway, setSubway] = useState<SubwayData | null>(cached);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || subway) return;
    let cancelled = false;
    loadSubwayData()
      .then((d) => {
        if (!cancelled) setSubway(d);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err : new Error(String(err)));
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, subway]);

  return { subway, error };
}
