# Question generation

## Schema (`packages/domain/src/questions/types.ts`)

Every question carries: `id`, `type`, `prompt`, `target` (geographic
entity reference), `mapState` (center/zoom/visible layers/labels-visible
flag), `choices` (for multiple choice — correct + distractors, pre-shuffled
deterministically), `correctAnswer`, `difficulty`, `explanation`, and
`provenance` (data version, generator version, seed, question-index-in-seed)
— this is what makes a question reproducible from a bug report (see
observability doc).

## Determinism

Given `(seed, dataVersion, mode, generatorVersion)`, question generation is
a pure function producing the same sequence of questions. Seeds are a
`mulberry32` PRNG (small, fast, dependency-free, good enough statistical
quality for game distractor shuffling — cryptographic randomness is not a
requirement here). Practice mode still uses a seed (freshly randomized at
session start) so any specific session can be replayed from its seed for
debugging, even though it isn't "replayed" by the player.

## Distractor selection

For Neighborhood ID: candidate distractors are the target's precomputed
`neighborIds` first (geographically adjacent — genuinely plausible
confusions), then same-borough neighborhoods ranked by centroid distance if
more choices are needed, and same-borough random fill only as a last
resort. Cross-borough distractors are avoided at low/medium difficulty
(a Staten Island option next to a Williamsburg question is not a useful
test of knowledge) but can appear at higher difficulty tiers deliberately.

For Borough ID: distractors are the other four boroughs; difficulty is
controlled by how close the target point is to a border (closer = harder,
using distance-to-safe-interior-boundary as the difficulty signal) rather
than by choice count (only 5 boroughs exist).

## Difficulty factors (MVP subset)

- Number of choices (3 for easy, 4 for standard).
- Geographic proximity of distractors to the target.
- Whether the map shows OSM place labels (hidden at standard/hard
  difficulty via a MapLibre style-layer toggle — see ADR 0002).
- Distance of the quiz point from the neighborhood's representative point
  (safe-interior sampling already keeps this reasonable, but points nearer
  the safe-interior edge are treated as harder than points near the
  representative point).

Zoom-level and "familiarity/prominence" weighting are designed for in the
schema but not tuned in MVP — flat defaults until real usage data exists.
