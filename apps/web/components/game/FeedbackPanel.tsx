import type { AnswerResult, Question } from "@nycng/domain";

export interface FeedbackPanelProps {
  question: Question;
  result: AnswerResult;
  onNext: () => void;
  nextLabel: string;
}

export function FeedbackPanel({ question, result, onNext, nextLabel }: FeedbackPanelProps) {
  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border p-4 ${
        result.correct ? "border-emerald-500/40 bg-emerald-500/10" : "border-red-500/40 bg-red-500/10"
      }`}
      role="status"
      aria-live="assertive"
    >
      <div className="flex items-center gap-2">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
            result.correct ? "bg-emerald-500 text-emerald-950" : "bg-red-500 text-red-950"
          }`}
          aria-hidden="true"
        >
          {result.correct ? "✓" : "✕"}
        </span>
        <p className="font-semibold">{result.correct ? "Correct" : "Not quite"}</p>
      </div>
      <p className="text-sm text-zinc-300">{question.explanation}</p>
      {result.type === "find" && !result.correct && (
        <p className="text-xs text-zinc-500">Your tap was about {Math.round(result.distanceMeters)}m away.</p>
      )}
      <button
        type="button"
        onClick={onNext}
        autoFocus
        className="mt-1 self-start rounded-full bg-amber-500 px-5 py-2.5 text-sm font-semibold text-amber-950 transition-colors hover:bg-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
      >
        {nextLabel}
      </button>
    </div>
  );
}
