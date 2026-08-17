# MVP definition

## In scope

- All five boroughs represented; a **curated initial neighborhood set**
  (high-confidence NTAs — see `packages/geo-data`) rather than every NTA in
  the city on day one. Coverage grows by re-running the data pipeline with
  a larger curated list, not by code changes.
- Interactive MapLibre map (pan/zoom/tap), boroughs and neighborhoods as
  data-driven polygon layers.
- Borough ID and Neighborhood ID (pin, multiple choice) question types,
  fully working end-to-end.
- "Find the neighborhood" (tap-to-answer) and "which neighborhood borders
  X?" (adjacency) question types.
- Geographically-intelligent distractor selection (nearby real
  neighborhoods, not random ones).
- Learn, Practice, and Challenge modes.
- Simple, explainable adaptive question selection (recency + correctness
  weighting — see `docs/question-generation.md`).
- Local persistence behind a `ProgressStore` interface (ADR 0006).
- Responsive layout: desktop and mobile web from one codebase.
- Deterministic, seeded question generation.
- Automated geographic data validation (`data:validate`).
- Unit tests for domain logic + data pipeline; at least one Playwright
  smoke test of the core loop.
- Reproducible data pipeline (`data:build`) from a documented open source.

## Explicitly deferred (see roadmap)

- Outline-highlight and relative-geography question types.
- Full spaced-repetition scheduling (MVP uses a simpler weighted-recency
  heuristic, designed to evolve into SM-2-style spaced repetition later).
- Offline service worker / installable PWA polish beyond a basic manifest.
- Accounts / cloud sync.
- In-app "report a problem" backend (the data model and UI affordance are
  designed for it; MVP can log reports client-side / to console+localStorage
  rather than a moderation backend).
- Analytics collection (the abstraction is designed in; no events are wired
  to a real analytics backend in MVP).
- Native app-store distribution (Capacitor wrapper — ADR 0001).
- CI beyond lint/typecheck/test/data-validate/build (no deploy automation
  required for MVP; manual deploy to Vercel is fine initially).

## Definition of done for the vertical slice

- `npm run verify` passes (lint, typecheck, unit tests, data validation,
  production build).
- A player can open the app, land on Practice mode, answer a
  Neighborhood-ID and a Borough-ID question, see correct/incorrect feedback
  with an explanation, and get a new question — on both a desktop-sized and
  a mobile-sized viewport.
- Every generated question is reproducible from its seed + question ID +
  data version.
