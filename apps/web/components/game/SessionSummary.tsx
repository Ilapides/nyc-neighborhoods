import Link from "next/link";
import type { SessionState } from "@nycng/domain";
import { sessionScore } from "@nycng/domain";

export interface SessionSummaryProps {
  session: SessionState;
  onRestart: () => void;
}

export function SessionSummary({ session, onRestart }: SessionSummaryProps) {
  const { correct, total } = sessionScore(session);
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <div>
        <p className="text-sm uppercase tracking-wide text-zinc-500">Challenge complete</p>
        <p className="mt-2 text-5xl font-bold">
          {correct}/{total}
        </p>
        <p className="mt-1 text-zinc-400">{pct}% correct</p>
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onRestart}
          className="rounded-full bg-amber-500 px-6 py-3 text-sm font-semibold text-amber-950 transition-colors hover:bg-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
        >
          Play again
        </button>
        <Link
          href="/"
          className="rounded-full border border-zinc-700 px-6 py-3 text-sm font-semibold text-zinc-200 transition-colors hover:border-zinc-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
        >
          Home
        </Link>
      </div>
    </div>
  );
}
