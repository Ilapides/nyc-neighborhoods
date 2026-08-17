# ADR 0004: Neighborhood-boundary ambiguity — safe interior zones

Status: Accepted
Date: 2026-08-17

## Context

NTA polygons (ADR 0003) are official statistical boundaries, but real-world
neighborhood identity near an edge is genuinely fuzzy — a point 20 meters
from the Bushwick/Ridgewood line is not confidently "in" either place, even
though the polygon says one thing. Generating quiz points uniformly at
random inside a polygon means a meaningful fraction of questions would be
generated right on top of this fuzziness, penalizing correct human intuition
("that block? locals call it Ridgewood") against an arbitrary statistical
line.

Options considered:

- **Accept multiple answers near boundaries** — requires knowing at
  question-generation time which other neighborhoods are "close enough" to
  also accept, and still risks generating confusing questions.
- **Manually curate safe zones per neighborhood** — accurate but doesn't
  scale and isn't reproducible when source data changes.
- **Geometric inset (negative buffer) to compute a safe interior polygon,
  and sample quiz points only from that interior** — turns "how close to an
  edge is too close" into one tunable parameter, computable for every
  neighborhood automatically, and is fully reproducible.

## Decision

For every neighborhood polygon, compute a **safe interior polygon** by
applying a negative buffer (inset) of a fixed distance (default **120
meters**, tunable per pipeline run) to the neighborhood's geometry using
turf.js. Ordinary "which neighborhood is this?" and "tap the neighborhood"
questions draw their target point **only from the safe interior polygon**,
never from the raw polygon. This is the
`neighborhood polygon → safe interior polygon → valid quiz points` pipeline
called for in the product spec.

Additional rules:

- If a neighborhood's safe interior polygon becomes too small after inset
  (area below a minimum threshold, or it disappears entirely — this happens
  for narrow/sliver NTAs), the neighborhood is flagged `lowConfidenceArea:
  true` in the generated data and excluded from ordinary point-based
  questions in the MVP question generator (it can still appear as an answer
  choice/distractor, and as a highlighted-outline question, which doesn't
  need an interior point).
- Borough-identification questions use a larger inset (default **300
  meters**) since being confidently "in Queens" vs "in Brooklyn" should be
  unambiguous — border-adjacent points are exactly the case the product
  brief calls out as a *deliberately interesting* question type, but for
  the standard/easy difficulty tier we still draw from the safe interior;
  a future "boundary challenge" mode (see roadmap) can deliberately sample
  *near* borders instead.
- Every generated quiz point stores which neighborhood/borough it was
  generated from and the pipeline version, so a disputed question is always
  traceable back to the exact geometry and parameters that produced it (see
  observability doc and the in-app report-a-problem flow).

## Consequences

- Ordinary gameplay never penalizes a reasonable human answer for a
  polygon's arbitrary edge — this directly protects the "I am building a
  real mental map" trust the product depends on.
- The inset distance is one documented, tunable constant, not per-neighborhood
  manual judgment — reproducible and reviewable.
- A small number of slender/oddly-shaped NTAs will be excluded from
  point-based questions; this is visible in the pipeline's validation report
  (`data:validate`) rather than silently degrading question quality.
- This does not solve "is this NTA polygon itself correct" — that is a
  provenance question answered by ADR 0003 and the feedback mechanism, not
  by geometry.
