import type { BoroughId, GeoPoint } from "../geo/types";

export type Difficulty = "easy" | "standard" | "hard";

export interface MapState {
  center: GeoPoint;
  zoom: number;
  /** Whether basemap place/neighborhood labels are shown (hidden = harder). */
  labelsVisible: boolean;
  /** Neighborhood id to visually highlight, if any (used by outline-style prompts). */
  highlightNeighborhoodId?: string;
  /** Pin location shown to the player, if any (pin-based prompts). */
  pin?: GeoPoint;
}

export interface QuestionProvenance {
  dataVersion: string;
  generatorVersion: string;
  seed: number;
  index: number;
}

export interface QuestionChoice {
  id: string;
  label: string;
}

interface QuestionBase {
  id: string;
  prompt: string;
  mapState: MapState;
  difficulty: Difficulty;
  explanation: string;
  provenance: QuestionProvenance;
}

/**
 * "Which borough is this?" / "Which neighborhood is this?" / "Which
 * neighborhood borders X?" — pin + multiple choice. "neighbor" reuses this
 * shape exactly: targetEntityId/targetPoint identify the *reference*
 * neighborhood (highlighted, not the answer), and correctChoiceId is one
 * of its actual `neighborIds`.
 */
export interface ChoiceQuestion extends QuestionBase {
  type: "borough-id" | "neighborhood-id" | "neighbor";
  targetEntityId: string;
  targetPoint: GeoPoint;
  choices: QuestionChoice[];
  correctChoiceId: string;
}

/** "Where is Sunnyside?" — the player taps the map. */
export interface FindQuestion extends QuestionBase {
  type: "find-neighborhood";
  targetNeighborhoodId: string;
}

export type Question = ChoiceQuestion | FindQuestion;

export const GENERATOR_VERSION = "1";

export interface ChoiceAnswerResult {
  type: "choice";
  correct: boolean;
  correctChoiceId: string;
  selectedChoiceId: string;
}

export interface FindAnswerResult {
  type: "find";
  correct: boolean;
  distanceMeters: number;
  targetNeighborhoodId: string;
  nearestGuessNeighborhoodId: string | null;
}

export type AnswerResult = ChoiceAnswerResult | FindAnswerResult;

export type Answer =
  | { type: "choice"; choiceId: string }
  | { type: "point"; point: GeoPoint };

export interface DifficultyConfig {
  choiceCount: number;
  labelsVisible: boolean;
  allowCrossBoroughDistractors: boolean;
}

export const DIFFICULTY_CONFIG: Record<Difficulty, DifficultyConfig> = {
  easy: { choiceCount: 3, labelsVisible: true, allowCrossBoroughDistractors: false },
  standard: { choiceCount: 4, labelsVisible: false, allowCrossBoroughDistractors: false },
  hard: { choiceCount: 4, labelsVisible: false, allowCrossBoroughDistractors: true },
};

export function boroughLabel(id: BoroughId): string {
  switch (id) {
    case "manhattan":
      return "Manhattan";
    case "brooklyn":
      return "Brooklyn";
    case "queens":
      return "Queens";
    case "bronx":
      return "The Bronx";
    case "staten-island":
      return "Staten Island";
  }
}
