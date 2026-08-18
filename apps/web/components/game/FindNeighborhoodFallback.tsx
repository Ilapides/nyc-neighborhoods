import { boroughLabel, type BoroughId, type Neighborhood } from "@nycng/domain";

export interface FindNeighborhoodFallbackProps {
  neighborhoods: Neighborhood[];
  selectedId: string;
  onSelect: (id: string) => void;
  onSubmit: (id: string) => void;
}

/**
 * Last-resort alternative for find-neighborhood questions, for players who
 * can't perceive the map at all (e.g. a blind screen-reader user, for whom
 * even a keyboard-navigable map gives no feedback on where the aim point
 * currently is). Deliberately not presented as an equally-rigorous way to
 * answer — the target's name is right there in the list — see MapView's
 * keyboard-aim-and-select handling for the real accessible equivalent of
 * tapping, which keyboard-only sighted/motor-impaired users should use
 * instead.
 */
export function FindNeighborhoodFallback({
  neighborhoods,
  selectedId,
  onSelect,
  onSubmit,
}: FindNeighborhoodFallbackProps) {
  const byBorough = new Map<BoroughId, Neighborhood[]>();
  for (const n of neighborhoods) {
    const list = byBorough.get(n.boroughId) ?? [];
    list.push(n);
    byBorough.set(n.boroughId, list);
  }
  for (const list of byBorough.values()) list.sort((a, b) => a.name.localeCompare(b.name));

  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (selectedId) onSubmit(selectedId);
      }}
    >
      <label htmlFor="find-neighborhood-select" className="text-sm text-zinc-400">
        Can&rsquo;t use the map at all? Answer by name instead (simpler — skips the map-reading practice):
      </label>
      <select
        id="find-neighborhood-select"
        value={selectedId}
        onChange={(e) => onSelect(e.target.value)}
        className="min-h-11 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
      >
        <option value="">Select a neighborhood…</option>
        {[...byBorough.entries()].map(([boroughId, list]) => (
          <optgroup key={boroughId} label={boroughLabel(boroughId)}>
            {list.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <button
        type="submit"
        disabled={!selectedId}
        className="min-h-11 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-200 hover:border-zinc-500 hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Submit
      </button>
    </form>
  );
}
