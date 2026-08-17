# Roadmap (post-MVP, not commitments)

Ordered roughly by expected value; not all of this will happen.

## Near-term

- Expand curated neighborhood set toward full NYC NTA coverage.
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

- Landmark/park anchors ("which neighborhood contains Prospect Park") as a
  bounded extension, not a pivot to general trivia.
- Community-curated boundary overlay layered on top of (not replacing) the
  NTA ground truth, for neighborhoods where colloquial usage diverges
  notably.
- Cloud sync / optional accounts, built behind the existing `ProgressStore`
  interface (ADR 0006).
- Capacitor-wrapped iOS/Android builds (ADR 0001) once native distribution
  is a concrete goal.
- Real analytics backend behind the existing analytics-sink interface.

## Later / exploratory

- Additional NYC geography content modules (subway stations, parks,
  bridges/tunnels, community districts) as separate content modules per
  the extensibility design in the architecture doc — each is new data +
  new question generator, not a core-engine change.
- Visual/screenshot regression testing of map states.
- Self-hosted map tiles (PMTiles) if OpenFreeMap's public instance ever
  becomes a constraint.
