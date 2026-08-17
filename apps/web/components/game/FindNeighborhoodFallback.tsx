import { boroughLabel, type BoroughId, type Neighborhood } from "@nycng/domain";

export interface FindNeighborhoodFallbackProps {
  neighborhoods: Neighborhood[];
  selectedId: string;
  onSelect: (id: string) => void;
  onSubmit: (id: string) => void;
}

/**
 * Keyboard/screen-reader alternative to tapping the map for
 * find-neighborhood questions, which otherwise have no non-pointer way to
 * answer at all.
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
        Prefer not to tap the map? Choose by name:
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
