# Architecture

See ADRs in `docs/adr/` for the reasoning behind each major decision. This
doc is the map of how the pieces fit together.

```
packages/geo-data  --(build)-->  apps/web/public/data/*.json (versioned)
        |
        v
   raw/ (source snapshot + provenance)

packages/domain  (pure TS, no DOM/React)
  geo/          neighborhood/borough types, loaded quiz-data shape
  questions/    question schema + generators + distractor selection
  rng/          seeded PRNG (mulberry32) for deterministic sessions
  learning/     mastery model + adaptive selection weighting
  persistence/  ProgressStore interface + in-memory reference impl
  scoring/      answer evaluation (exact match / distance-based)

apps/web  (Next.js, App Router, TypeScript, Tailwind)
  app/                routes: /, /learn, /practice, /challenge
  components/map/     MapLibre wrapper, polygon layer, pin layer
  components/game/    question card, answer choices, feedback panel
  lib/persistence/    localStorage ProgressStore implementation
  lib/analytics/      analytics-sink interface (no-op by default)
  public/data/        generated geo-data output consumed at runtime
```

## Data flow (gameplay)

1. On load, the web app fetches `public/data/quiz-data.json` (static,
   versioned, cached — no live backend call).
2. `packages/domain` question generators take: quiz data + a seed +
   mode/difficulty config + learner mastery state → produce a `Question`.
3. UI renders the question (map + choices), captures the answer, and calls
   `scoreAnswer(question, answer)` from `packages/domain`.
4. The result updates the `ProgressStore` (mastery per neighborhood/skill)
   and feeds the next question-selection call.

## Why domain logic is framework-agnostic

Question generation, scoring, and progression are the parts most likely to
have subtle bugs (geography is unforgiving of mistakes) and the parts we
most want to unit-test deterministically and reuse if the UI shell ever
changes (e.g. a future Capacitor/React Native wrapper). Keeping them free of
React/DOM dependencies means they run under plain Node + vitest in
milliseconds, no browser required.

## Extensibility

New question types are added by (a) extending the `Question` discriminated
union in `packages/domain/src/questions/types.ts`, (b) adding a generator
module, (c) adding a UI renderer component keyed by question type. The core
game loop (session state machine, scoring pipeline, progression update)
does not need to change. The same pattern extends to future content modules
(subway stations, parks, etc. — see roadmap) without touching the engine.
