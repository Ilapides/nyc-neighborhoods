"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  answerCurrentQuestion,
  createSession,
  generateNextQuestion,
  isSessionComplete,
  sessionScore,
  skillIdForQuestion,
  type Answer,
  type AnswerResult,
  type GeoPoint,
  type Question,
  type SessionState,
} from "@nycng/domain";
import { useQuizDataset } from "@/lib/dataset";
import { useProgress } from "@/lib/useProgress";
import {
  buildBoroughsFeatureCollection,
  buildNeighborhoodsFeatureCollection,
  quizzableNeighborhoods,
} from "@/lib/geojson";
import { MapView, type MapHighlight } from "@/components/map/MapView";
import { AnswerChoices } from "./AnswerChoices";
import { FeedbackPanel } from "./FeedbackPanel";
import { FindNeighborhoodFallback } from "./FindNeighborhoodFallback";
import { SessionSummary } from "./SessionSummary";
import { ErrorState, LoadingState } from "@/components/ui/StatusMessage";

export interface GameScreenProps {
  mode: "practice" | "challenge";
}

const CHALLENGE_LENGTH = 10;

export function GameScreen({ mode }: GameScreenProps) {
  const { dataset, error } = useQuizDataset();
  const { progress, hydrated, record, finishSession } = useProgress();
  const neighborhoodsGeoJson = useMemo(
    () => (dataset ? buildNeighborhoodsFeatureCollection(dataset) : null),
    [dataset],
  );
  const boroughsGeoJson = useMemo(
    () => (dataset ? buildBoroughsFeatureCollection(dataset) : null),
    [dataset],
  );
  const findFallbackNeighborhoods = useMemo(
    () => (dataset ? quizzableNeighborhoods(dataset) : []),
    [dataset],
  );

  const [session, setSession] = useState<SessionState | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [selectedFallbackId, setSelectedFallbackId] = useState("");
  const [tapPoint, setTapPoint] = useState<GeoPoint | null>(null);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [finished, setFinished] = useState(false);

  // Session creation genuinely depends on data that arrives asynchronously
  // (the fetched dataset, and — for practice — localStorage hydration), so
  // it can't be computed during render; an effect is the correct tool here,
  // not a workaround. Practice mode's adaptive selection depends on
  // progress, so wait for localStorage hydration before generating the
  // very first question (this is the one place adaptive selection isn't
  // reproducible from seed alone — see docs/question-generation.md).
  useEffect(() => {
    if (!dataset || session) return;
    if (mode === "practice" && !hydrated) return;
    const seed = `${mode}-${Date.now()}-${Math.random()}`;
    const newSession = createSession({
      mode,
      seed,
      length: mode === "challenge" ? CHALLENGE_LENGTH : undefined,
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- session creation depends on async-loaded dataset/progress; cannot be computed during render.
    setSession(newSession);
    setQuestion(generateNextQuestion(dataset, newSession, progress));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset, hydrated, mode, session]);

  if (error) return <ErrorState message="Couldn't load the map data. Check your connection and try again." />;
  if (finished && session) {
    return <SessionSummary session={session} onRestart={() => resetSession()} />;
  }
  if (!dataset || !neighborhoodsGeoJson || !boroughsGeoJson || !session || !question) return <LoadingState />;

  function resetSession() {
    setSession(null);
    setQuestion(null);
    setSelectedChoiceId(null);
    setSelectedFallbackId("");
    setTapPoint(null);
    setResult(null);
    setFinished(false);
  }

  function submitAnswer(answer: Answer) {
    if (!dataset || !session || !question || result) return;
    if (answer.type === "choice") setSelectedChoiceId(answer.choiceId);
    if (answer.type === "point") setTapPoint(answer.point);
    const outcome = answerCurrentQuestion(dataset, session, question, answer);
    setResult(outcome.result);
    setSession(outcome.state);
    record(skillIdForQuestion(question), outcome.result.correct);
  }

  function goToNext() {
    if (!dataset || !session) return;
    const wasComplete = isSessionComplete(session);
    setSelectedChoiceId(null);
    setSelectedFallbackId("");
    setTapPoint(null);
    setResult(null);
    if (wasComplete) {
      finishSession();
      setFinished(true);
      return;
    }
    setQuestion(generateNextQuestion(dataset, session, progress));
  }

  const progressLabel =
    mode === "challenge" ? `Question ${session.nextIndex + (result ? 0 : 1)} of ${CHALLENGE_LENGTH}` : "Practice";
  const { correct, total } = sessionScore(session);

  // Show both the correct answer and (if they got it wrong) the choice
  // they actually picked, so a wrong guess is visible on the map, not just
  // named in the feedback text (product feedback: "wrong selections
  // should be shown on the map too").
  const highlights: MapHighlight[] = [];
  // Neutral context (e.g. the reference neighborhood in "which
  // neighborhood borders X?") — shown both before and after answering,
  // unlike correct/incorrect which only appear once the question is
  // answered.
  if (question.mapState.highlightNeighborhoodId) {
    highlights.push({ kind: "neighborhood", id: question.mapState.highlightNeighborhoodId, style: "reference" });
  }
  let mapCenter = question.mapState.center;
  let mapZoom = question.mapState.zoom;
  if (result) {
    if (question.type === "find-neighborhood") {
      highlights.push({ kind: "neighborhood", id: question.targetNeighborhoodId, style: "correct" });
    } else {
      const kind = question.type === "borough-id" ? "borough" : "neighborhood";
      highlights.push({ kind, id: question.correctChoiceId, style: "correct" });
      if (selectedChoiceId && selectedChoiceId !== question.correctChoiceId) {
        highlights.push({ kind, id: selectedChoiceId, style: "incorrect" });
        // Boroughs are large and a wrong guess can be a whole borough
        // away — zoom out to a city-wide view centered between the two so
        // the incorrect one is actually visible, not just named in text.
        if (question.type === "borough-id") {
          const wrongBorough = dataset.boroughs.find((b) => b.id === selectedChoiceId);
          const correctBorough = dataset.boroughs.find((b) => b.id === question.correctChoiceId);
          if (wrongBorough && correctBorough) {
            mapCenter = {
              lon: (wrongBorough.centroid.lon + correctBorough.centroid.lon) / 2,
              lat: (wrongBorough.centroid.lat + correctBorough.centroid.lat) / 2,
            };
            mapZoom = 9.6;
          }
        }
      }
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <Link href="/" className="text-sm text-zinc-400 hover:text-zinc-200">
          ← Home
        </Link>
        <p className="text-sm font-medium text-zinc-400">{progressLabel}</p>
        <p className="text-sm font-medium text-zinc-400">
          {correct}/{total}
        </p>
      </header>

      <div className="relative flex-1">
        <MapView
          className="absolute inset-0"
          neighborhoods={neighborhoodsGeoJson}
          boroughs={boroughsGeoJson}
          center={mapCenter}
          zoom={mapZoom}
          labelsVisible={question.mapState.labelsVisible}
          pin={question.type === "find-neighborhood" ? (result ? (tapPoint ?? undefined) : undefined) : question.mapState.pin}
          highlights={highlights}
          interactive={question.type === "find-neighborhood" && !result}
          aria-label={question.prompt}
          onMapClick={
            question.type === "find-neighborhood" && !result
              ? (point) => submitAnswer({ type: "point", point })
              : undefined
          }
        />
      </div>

      <div className="flex flex-col gap-4 border-t border-zinc-800 bg-zinc-950 p-4">
        <p className="text-lg font-semibold">{question.prompt}</p>

        {question.type === "find-neighborhood" ? (
          !result && (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-zinc-400">
                Tap the map where you think it is — or focus the map and use the arrow keys to aim, then Enter to
                select.
              </p>
              <FindNeighborhoodFallback
                neighborhoods={findFallbackNeighborhoods}
                selectedId={selectedFallbackId}
                onSelect={setSelectedFallbackId}
                onSubmit={(neighborhoodId) => {
                  const target = dataset.neighborhoods.find((n) => n.id === neighborhoodId);
                  if (target) submitAnswer({ type: "point", point: target.representativePoint });
                }}
              />
            </div>
          )
        ) : (
          <AnswerChoices
            question={question}
            selectedChoiceId={selectedChoiceId}
            result={result}
            onChoose={(choiceId) => submitAnswer({ type: "choice", choiceId })}
          />
        )}

        {result && (
          <FeedbackPanel
            question={question}
            result={result}
            onNext={goToNext}
            nextLabel={mode === "challenge" && isSessionComplete(session) ? "See results" : "Next"}
          />
        )}
      </div>
    </div>
  );
}
