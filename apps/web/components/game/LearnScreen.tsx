"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { boroughLabel } from "@nycng/domain";
import { useQuizDataset } from "@/lib/dataset";
import { buildNeighborhoodsFeatureCollection, quizzableNeighborhoods } from "@/lib/geojson";
import { useSubwayData } from "@/lib/subway";
import { MapView } from "@/components/map/MapView";
import { ErrorState, LoadingState } from "@/components/ui/StatusMessage";

/** Roughly centers all five boroughs at a zoom where most neighborhood labels are legible without much panning. */
const OVERVIEW_CENTER = { lon: -73.95, lat: 40.7 };
const OVERVIEW_ZOOM = 10.3;

type LearnMode = "overview" | "tour";

/**
 * Learn mode has two lanes (product feedback: "explicit learning first with
 * all neighborhoods labeled at once, rather than one by one"):
 * - Overview: the whole curated set, labeled, free pan/zoom — a map to
 *   survey before drilling in.
 * - Tour: the original guided, self-paced one-at-a-time flashcard flow.
 * Neither is a quiz — no scoring in Learn mode.
 */
export function LearnScreen() {
  const { dataset, error } = useQuizDataset();
  const neighborhoodsGeoJson = useMemo(
    () => (dataset ? buildNeighborhoodsFeatureCollection(dataset) : null),
    [dataset],
  );
  // Tour walks the curated, well-known set only — parks/cemeteries/etc.
  // are shown on the Overview map for context but aren't tour stops (see
  // Neighborhood.quizzable).
  const tourNeighborhoods = useMemo(() => (dataset ? quizzableNeighborhoods(dataset) : null), [dataset]);
  const [mode, setMode] = useState<LearnMode>("overview");
  const [index, setIndex] = useState(0);
  const [showSubway, setShowSubway] = useState(false);
  // Fetched lazily — only once the player actually turns the layer on, so
  // Practice/Challenge (which never render this) and a first Learn visit
  // that never touches the toggle both skip the extra request entirely.
  const { subway } = useSubwayData(showSubway);

  if (error) return <ErrorState message="Couldn't load the map data. Check your connection and try again." />;
  if (!dataset || !neighborhoodsGeoJson || !tourNeighborhoods) return <LoadingState />;

  const neighborhood = tourNeighborhoods[index]!;
  const atStart = index === 0;
  const atEnd = index === tourNeighborhoods.length - 1;

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between gap-2 border-b border-zinc-800 px-4 py-3">
        <Link href="/" className="text-sm text-zinc-400 hover:text-zinc-200">
          ← Home
        </Link>
        <div className="flex rounded-full border border-zinc-700 p-0.5 text-xs font-medium" role="tablist" aria-label="Learn mode">
          {(["overview", "tour"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-full px-3 py-1.5 capitalize transition-colors ${
                mode === m ? "bg-amber-500 text-amber-950" : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        {mode === "tour" ? (
          <p className="text-sm font-medium text-zinc-400">
            {index + 1} / {tourNeighborhoods.length}
          </p>
        ) : (
          <span className="w-[52px]" aria-hidden="true" />
        )}
      </header>

      <div className="relative flex-1">
        <MapView
          className="absolute inset-0"
          neighborhoods={neighborhoodsGeoJson}
          center={mode === "overview" ? OVERVIEW_CENTER : neighborhood.representativePoint}
          zoom={mode === "overview" ? OVERVIEW_ZOOM : 13}
          // Learn mode is never a quiz — always show the basemap's street
          // names and points of interest, not just our own neighborhood
          // labels (product feedback: a bare polygon shape alone isn't
          // very memorable; real streets/landmarks are).
          labelsVisible
          showNeighborhoodLabels={mode === "overview"}
          subwayLines={subway?.lines}
          subwayStations={subway?.stations}
          showSubway={showSubway}
          highlights={mode === "tour" ? [{ kind: "neighborhood", id: neighborhood.id, style: "correct" }] : []}
          aria-label={mode === "overview" ? "Overview map of all NYC neighborhoods, labeled" : `Map showing ${neighborhood.name}`}
        />
        <button
          type="button"
          onClick={() => setShowSubway((v) => !v)}
          aria-pressed={showSubway}
          className={`absolute left-3 top-3 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-sm transition-colors ${
            showSubway
              ? "border-amber-400 bg-amber-500 text-amber-950"
              : "border-zinc-700 bg-zinc-900/90 text-zinc-200 hover:border-zinc-500"
          }`}
        >
          Subway {showSubway ? "on" : "off"}
        </button>
      </div>

      {mode === "overview" ? (
        <div className="flex flex-col gap-3 border-t border-zinc-800 bg-zinc-950 p-4">
          <p className="text-sm text-zinc-400">
            Pan and zoom to see the whole city at once — every neighborhood, plus parks, cemeteries,
            airports, and other landmarks for context (dimmer labels; not quiz material yet). When
            you&rsquo;re ready, switch to a guided one-at-a-time tour of the neighborhoods you&rsquo;ll be quizzed on.
          </p>
          <button
            type="button"
            onClick={() => setMode("tour")}
            className="self-start rounded-full bg-amber-500 px-5 py-2.5 text-sm font-semibold text-amber-950 transition-colors hover:bg-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            Start tour
          </button>
        </div>
      ) : (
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
      )}
    </div>
  );
}
