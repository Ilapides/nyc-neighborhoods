import { haversineMeters, pointInPolygon } from "../geo/geometry";
import type { QuizDataset } from "../geo/types";
import { getNeighborhood } from "../geo/types";
import type { Answer, AnswerResult, ChoiceQuestion, FindQuestion, Question } from "../questions/types";

/** A tap within this many meters of the target's polygon still counts as correct
 * ("near enough" — protects against pixel-precision taps on mobile). */
const FIND_TOLERANCE_METERS = 60;

function scoreChoice(question: ChoiceQuestion, answer: Extract<Answer, { type: "choice" }>): AnswerResult {
  return {
    type: "choice",
    correct: answer.choiceId === question.correctChoiceId,
    correctChoiceId: question.correctChoiceId,
    selectedChoiceId: answer.choiceId,
  };
}

function scoreFind(
  dataset: QuizDataset,
  question: FindQuestion,
  answer: Extract<Answer, { type: "point" }>,
): AnswerResult {
  const target = getNeighborhood(dataset, question.targetNeighborhoodId);
  const inside = pointInPolygon(answer.point, target.polygon);
  const distanceToRepresentative = haversineMeters(answer.point, target.representativePoint);

  let nearestGuessNeighborhoodId: string | null = null;
  let nearestDistance = Infinity;
  for (const n of dataset.neighborhoods) {
    if (pointInPolygon(answer.point, n.polygon)) {
      nearestGuessNeighborhoodId = n.id;
      nearestDistance = 0;
      break;
    }
    const d = haversineMeters(answer.point, n.representativePoint);
    if (d < nearestDistance) {
      nearestDistance = d;
      nearestGuessNeighborhoodId = n.id;
    }
  }

  const correct = inside || distanceToRepresentative <= FIND_TOLERANCE_METERS;

  return {
    type: "find",
    correct,
    distanceMeters: Math.round(distanceToRepresentative),
    targetNeighborhoodId: question.targetNeighborhoodId,
    nearestGuessNeighborhoodId,
  };
}

export function scoreAnswer(dataset: QuizDataset, question: Question, answer: Answer): AnswerResult {
  if (question.type === "find-neighborhood") {
    if (answer.type !== "point") {
      throw new Error(`Question ${question.id} expects a point answer`);
    }
    return scoreFind(dataset, question, answer);
  }
  if (answer.type !== "choice") {
    throw new Error(`Question ${question.id} expects a choice answer`);
  }
  return scoreChoice(question, answer);
}

/** The stable "skill id" an answer result should update progress for. */
export function skillIdForQuestion(question: Question): string {
  switch (question.type) {
    case "borough-id":
      return `borough:${question.targetEntityId}`;
    case "neighborhood-id":
    case "neighbor":
      return `neighborhood:${question.targetEntityId}`;
    case "find-neighborhood":
      return `neighborhood:${question.targetNeighborhoodId}`;
  }
}
