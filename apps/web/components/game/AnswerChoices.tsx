import type { AnswerResult, ChoiceQuestion } from "@nycng/domain";

export interface AnswerChoicesProps {
  question: ChoiceQuestion;
  selectedChoiceId: string | null;
  result: AnswerResult | null;
  onChoose: (choiceId: string) => void;
}

export function AnswerChoices({ question, selectedChoiceId, result, onChoose }: AnswerChoicesProps) {
  const answered = result !== null;

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2" role="group" aria-label="Answer choices">
      {question.choices.map((choice) => {
        const isCorrect = choice.id === question.correctChoiceId;
        const isSelected = choice.id === selectedChoiceId;

        let stateClasses = "border-zinc-700 bg-zinc-900 hover:border-zinc-500 hover:bg-zinc-800";
        if (answered) {
          if (isCorrect) {
            stateClasses = "border-emerald-500 bg-emerald-500/15 text-emerald-300";
          } else if (isSelected) {
            stateClasses = "border-red-500 bg-red-500/15 text-red-300";
          } else {
            stateClasses = "border-zinc-800 bg-zinc-900 text-zinc-500";
          }
        }

        return (
          <button
            key={choice.id}
            type="button"
            disabled={answered}
            onClick={() => onChoose(choice.id)}
            aria-pressed={isSelected}
            className={`min-h-14 rounded-xl border px-4 py-3 text-left text-base font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:cursor-default ${stateClasses}`}
          >
            {choice.label}
          </button>
        );
      })}
    </div>
  );
}
