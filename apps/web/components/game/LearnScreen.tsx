"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { boroughLabel } from "@nycng/domain";
import { useQuizDataset } from "@/lib/dataset";
import { buildNeighborhoodsFeatureCollection } from "@/lib/geojson";
import { MapView } from "@/components/map/MapView";
import { ErrorState, LoadingState } from "@/components/ui/StatusMessage";

/**
 * Learn mode: a guided, self-paced tour (not a quiz — no scoring). Walks
 * through the curated neighborhood set in the order defined by
 * packages/geo-data/src/curatedList.ts (grouped by borough).
 */
export function LearnScreen() {
  const { dataset, error } = useQuizDataset();
  const neighborhoodsGeoJson = useMemo(
    () => (dataset ? buildNeighborhoodsFeatureCollection(dataset) : null),
    [dataset],
  );
  const [index, setIndex] = useState(0);

  if (error) return <ErrorState message="Couldn't load the map data. Check your connection and try again." />;
  if (!dataset || !neighborhoodsGeoJson) return <LoadingState />;

  const neighborhood = dataset.neighborhoods[index]!;
  const atStart = index === 0;
  const atEnd = index === dataset.neighborhoods.length - 1;

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <Link href="/" className="text-sm text-zinc-400 hover:text-zinc-200">
          ← Home
        </Link>
        <p className="text-sm font-medium text-zinc-400">
          {index + 1} / {dataset.neighborhoods.length}
        </p>
      </header>

      <div className="relative flex-1">
        <MapView
          className="absolute inset-0"
          neighborhoods={neighborhoodsGeoJson}
          center={neighborhood.representativePoint}
          zoom={13}
          labelsVisible
          highlightNeighborhoodId={neighborhood.id}
          aria-label={`Map showing ${neighborhood.name}`}
        />
      </div>

      <div className="flex flex-col gap-4 border-t border-zinc-800 bg-zinc-950 p-4">
        <div>
          <p className="text-2xl font-bold">{neighborhood.name}</p>
          <p className="text-zinc-400">{boroughLabel(neighborhood.boroughId)}</p>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            disabled={atStart}
            onClick={() => setIndex((i) => i - 1)}
            className="flex-1 rounded-full border border-zinc-700 px-5 py-3 text-sm font-semibold text-zinc-200 transition-colors hover:border-zinc-500 disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={() => setIndex((i) => (atEnd ? 0 : i + 1))}
            className="flex-1 rounded-full bg-amber-500 px-5 py-3 text-sm font-semibold text-amber-950 transition-colors hover:bg-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            {atEnd ? "Start over" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
