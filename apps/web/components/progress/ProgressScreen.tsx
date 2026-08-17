"use client";

import { useMemo } from "react";
import Link from "next/link";
import { boroughLabel, masteryLevel, skillIdForNeighborhood, type BoroughId, type MasteryLevel } from "@nycng/domain";
import { useQuizDataset } from "@/lib/dataset";
import { useProgress } from "@/lib/useProgress";
import { quizzableNeighborhoods } from "@/lib/geojson";
import { ErrorState, LoadingState } from "@/components/ui/StatusMessage";

const LEVEL_ORDER: MasteryLevel[] = ["strong", "developing", "weak", "unstudied"];
const LEVEL_COLOR: Record<MasteryLevel, string> = {
  strong: "bg-emerald-500",
  developing: "bg-sky-500",
  weak: "bg-red-500",
  unstudied: "bg-zinc-700",
};
const LEVEL_LABEL: Record<MasteryLevel, string> = {
  strong: "Strong",
  developing: "Developing",
  weak: "Weak",
  unstudied: "Not studied",
};

/**
 * Makes Practice mode's adaptive selection visible (product feedback: "it
 * would be cool to have the quizing adapt to a user's strengths" — it
 * already does, per-neighborhood, but with 144 neighborhoods and no
 * progress view, that adaptivity was invisible). Deliberately its own
 * screen, not part of the gameplay loop — avoid dashboards during normal
 * play (docs/product-requirements.md).
 */
export function ProgressScreen() {
  const { dataset, error } = useQuizDataset();
  const { progress, hydrated } = useProgress();

  const byBorough = useMemo(() => {
    if (!dataset) return null;
    const result = new Map<BoroughId, Record<MasteryLevel, number>>();
    for (const borough of dataset.boroughs) {
      result.set(borough.id, { strong: 0, developing: 0, weak: 0, unstudied: 0 });
    }
    for (const n of quizzableNeighborhoods(dataset)) {
      const stats = progress.skills[skillIdForNeighborhood(n.id)];
      const level = masteryLevel(stats);
      const counts = result.get(n.boroughId);
      if (counts) counts[level] += 1;
    }
    return result;
  }, [dataset, progress]);

  if (error) return <ErrorState message="Couldn't load the map data. Check your connection and try again." />;
  if (!dataset || !byBorough || !hydrated) return <LoadingState label="Loading your progress…" />;

  const totalAttempted = Object.values(progress.skills).length;

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <Link href="/" className="text-sm text-zinc-400 hover:text-zinc-200">
          ← Home
        </Link>
        <p className="text-sm font-medium text-zinc-400">Your progress</p>
        <span className="w-10" aria-hidden="true" />
      </header>

      <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
        {totalAttempted === 0 ? (
          <p className="text-sm text-zinc-400">
            No questions answered yet — play a round of Practice or Challenge and this page fills in as you go.
          </p>
        ) : (
          <p className="text-sm text-zinc-400">
            {totalAttempted} neighborhood{totalAttempted === 1 ? "" : "s"} studied across {progress.sessionsCompleted}{" "}
            completed session{progress.sessionsCompleted === 1 ? "" : "s"}. Practice mode leans toward whatever&rsquo;s
            still weak or new below.
          </p>
        )}

        <ul className="flex flex-col gap-4">
          {dataset.boroughs.map((borough) => {
            const counts = byBorough.get(borough.id)!;
            const total = LEVEL_ORDER.reduce((sum, l) => sum + counts[l], 0);
            return (
              <li key={borough.id} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between">
                  <span className="font-semibold">{boroughLabel(borough.id)}</span>
                  <span className="text-xs text-zinc-500">
                    {counts.strong}/{total} strong
                  </span>
                </div>
                <div
                  className="flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-800"
                  role="img"
                  aria-label={`${boroughLabel(borough.id)} mastery breakdown: ${LEVEL_ORDER.filter((l) => counts[l] > 0)
                    .map((l) => `${LEVEL_LABEL[l]} ${counts[l]}`)
                    .join(", ")}`}
                >
                  {LEVEL_ORDER.map((level) =>
                    counts[level] > 0 ? (
                      <div
                        key={level}
                        className={LEVEL_COLOR[level]}
                        style={{ width: `${(counts[level] / total) * 100}%` }}
                        title={`${LEVEL_LABEL[level]}: ${counts[level]}`}
                      />
                    ) : null,
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
          {LEVEL_ORDER.map((level) => (
            <span key={level} className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${LEVEL_COLOR[level]}`} aria-hidden="true" />
              {LEVEL_LABEL[level]}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
