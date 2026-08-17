# Roadmap (post-MVP, not commitments)

Ordered roughly by expected value; not all of this will happen.

## Done (since the initial MVP)

- Full-city map coverage (all 262 NTAs, not just the 144 curated
  quizzable ones) — parks/cemeteries/airports/etc. are shown for context,
  dimmed, and reserved for a future harder level (`Neighborhood.quizzable`
  / `category`).
- Learn mode: Overview (whole city, labeled, free pan/zoom) + Tour
  (guided one-at-a-time) lanes; basemap street names and points of
  interest are always shown in Learn mode (never during a quiz, where
  showing them would give the answer away).
- Subway line/station overlay (MTA data via data.ny.gov), toggleable, in
  Learn mode only — a real spatial landmark layer, not just abstract
  shapes (product feedback: "learning these areas by their shapes is
  probably not the most useful thing").
- Adaptive question-type mix in Practice (borough-ID fades out as
  mastered) and a visible Progress page.
- Wrong-answer map feedback (shows the incorrect choice, not just the
  correct one).

## Near-term

- Extend the subway overlay (and/or a "streets visible" toggle) into
  Practice/Challenge as an explicit **easier difficulty tier**, distinct
  from today's "hide all labels" standard/hard tiers — gated carefully,
  since station names often contain or strongly imply the neighborhood
  name and would give the answer away if shown during a quiz.
- Outline-highlight, neighbor ("what borders X"), and relative-geography
  ("what's north of X") question types (schema already supports adding
  these — see architecture doc).
- Spaced-repetition scheduling (SM-2-style) replacing the MVP's simpler
  recency/correctness weighting.
- Offline support: service worker caching the app shell + versioned geo
  data, so a session started with connectivity keeps working without it.
- In-app "report a problem" flow wired to a lightweight backend (even a
  simple hosted form/queue) instead of local-only logging.
- Borough-specific practice, "boundary challenge" mode (deliberately
  samples near safe-zone edges once distractor/answer-acceptance logic
  supports multi-answer near boundaries), daily challenge.

## Medium-term

- **ZIP code mode** (explicitly suggested in product feedback): a new
  game mode/content module quizzing ZCTA (ZIP Code Tabulation Area)
  boundaries instead of neighborhoods. Architecturally this is the same
  shape as the subway addition — a new geo-data source (Census ZCTAs,
  clipped to NYC) plus new question-generator functions in
  `packages/domain` — but it's a genuinely different mental model from
  neighborhood identity (postal geography, not lived-in place names), so
  it's flagged here for a product-priority check-in rather than built
  silently.
- **Landmark/famous-view images per neighborhood** (explicitly suggested,
  called out as a stretch goal): showing a representative photo alongside
  a neighborhood in Learn mode. Not pipeline-automatable the way geometry
  is — needs real content curation (one good, correctly-attributed,
  appropriately-licensed image per neighborhood) and image hosting.
  Wikimedia Commons (CC-licensed, often has a neighborhood/landmark
  category) is the most promising low-cost source to investigate first;
  a fully-automated "search and hope it's right" approach is a quality
  and licensing risk and should be avoided.
- Landmark/park anchors as quiz questions ("which neighborhood contains
  Prospect Park") — a bounded extension using the `category: "park"` data
  already in the pipeline, not a pivot to general trivia.
- Community-curated boundary overlay layered on top of (not replacing) the
  NTA ground truth, for neighborhoods where colloquial usage diverges
  notably.
- Cloud sync / optional accounts, built behind the existing `ProgressStore`
  interface (ADR 0006).
- Capacitor-wrapped iOS/Android builds (ADR 0001) once native distribution
  is a concrete goal.
- Real analytics backend behind the existing analytics-sink interface.

## Later / exploratory

- Additional NYC geography content modules (parks, bridges/tunnels,
  community districts) as separate content modules per the extensibility
  design in the architecture doc — each is new data + new question
  generator, not a core-engine change.
- Visual/screenshot regression testing of map states.
- Self-hosted map tiles (PMTiles) if OpenFreeMap's public instance ever
  becomes a constraint.
