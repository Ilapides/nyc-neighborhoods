# Decision log

Running log of non-obvious decisions made autonomously per the project's
"autonomous working rules." Formal architectural decisions have their own
ADRs in `docs/adr/`; this log covers smaller calls made along the way.

- **2026-08-17** — Chose npm workspaces over pnpm/turborepo despite pnpm
  being available on the machine, to minimize tooling surface for a solo
  maintainer (ADR 0005).
- **2026-08-17** — Derive borough polygons by dissolving neighborhood
  (NTA) polygons per borough rather than importing NYC's separate Borough
  Boundaries dataset, to guarantee neighborhood/borough edges never
  disagree (ADR 0003).
- **2026-08-17** — Safe-interior inset distance defaults: 120m for
  neighborhoods, 300m for boroughs. Chosen as a reasonable starting point
  (roughly one NYC city block for neighborhoods); not derived from user
  testing yet — flagged as a tunable constant to revisit once real
  question-dispute data exists (ADR 0004).
- **2026-08-17** — MVP curated neighborhood set is a deliberately smaller
  subset of all NTAs (see `packages/geo-data/src/curatedList.ts`),
  prioritizing well-known, unambiguous, reasonably-sized neighborhoods
  across all five boroughs, so the vertical slice is high quality rather
  than wide-but-thin. Full coverage is a data-pipeline re-run away, not a
  code change.
- **2026-08-17** — Revised the above after user feedback that unlabeled
  gaps (parks, cemeteries, airports, railyards, islands) looked broken on
  the map. The pipeline now includes the full source dataset (262 areas)
  and adds a `quizzable` flag + `category` field per neighborhood, rather
  than filtering non-residential areas out entirely — the map has no gaps,
  but question generation, distractor selection, and adaptive selection
  all still only ever touch `quizzable` areas. `ntatype` → `category`
  mapping (`0`→residential, `9`→park, `7`→cemetery, `8`→airport,
  `5`/`6`→other) is a judgment call from inspecting the raw data, not from
  an official DCP legend — worth double-checking if DCP publishes one.
- **2026-08-17** — Added a subway line/station overlay (MTA data via
  data.ny.gov, `s692-irgq` lines / `39hk-dx4f` stations) in response to
  feedback that learning neighborhoods by polygon shape alone isn't very
  useful — real landmarks like subway lines are how people actually build
  a mental map. Scoped to Learn mode only for now: station names often
  contain or strongly imply a neighborhood name, so showing them during a
  quiz would give the answer away. Extending this (or a "streets visible")
  toggle into Practice/Challenge as an explicit easier difficulty tier is
  on the roadmap but deliberately not done yet — needs a real fairness
  pass first, not a quick bolt-on. Also switched Learn mode to always show
  the basemap's own street-name/POI labels (previously only in Tour, off
  in Overview) — no reason to withhold them outside a quiz.
- **2026-08-17** — Deferred two other pieces of the same feedback (a ZIP
  code game mode, and representative photos per neighborhood) rather than
  building them silently — both are larger, genuinely new scope (a new
  mental model for ZIP codes; real content curation + licensing for
  photos) flagged in docs/roadmap.md for a product-priority check-in
  instead of an autonomous call.
- **2026-08-17** — Repo pushed to GitHub (`Ilapides/nyc-neighborhoods`,
  private) and switched to a PR-based workflow as the project grows:
  feature branch → push → PR (CI runs automatically, `.github/workflows/ci.yml`
  already triggers on `pull_request`) → merge once green. Tried to enforce
  this server-side via branch protection requiring the `verify` check, but
  GitHub requires Pro (or a public repo) for branch protection on a free
  personal account's private repo — declined to silently flip either
  (cost money / changes visibility) without asking, so enforcement is
  procedural for now: PRs get merged (squash, auto on green CI for
  routine changes) rather than pushed straight to `main`, but nothing
  stops a direct push if that discipline lapses. Revisit if it does.
- **2026-08-18** — First accessible alternative for find-neighborhood
  questions (a dropdown listing every neighborhood by name) shipped, then
  turned out to defeat the question's purpose once tried live: the prompt
  states the target's name outright, so picking the same name from a list
  needed no spatial knowledge at all — caught by user feedback, not by
  automated tests, since nothing in the test suite evaluates whether an
  answer path is a genuine test of the underlying skill. Replaced with
  real keyboard control of the map itself (arrow keys aim, Enter selects,
  scored identically to a tap); the name-based list stays only as an
  explicit last resort, labeled as such, for players who can't perceive
  the map at all.
- **2026-08-18** — Implementing SM-2 spaced-repetition scheduling
  (replacing the MVP's simpler recency/correctness heuristic, per
  roadmap), deviated from textbook SM-2 in one place: a lapsed (wrong)
  answer reschedules after a short 10-minute step rather than a full day.
  Canonical SM-2 is tuned for a standalone flashcard deck reviewed once a
  day; this app's practice sessions are single sittings, and deferring a
  missed neighborhood a full day would mean it never comes back up in the
  session where the player got it wrong — directly contradicting existing
  product feedback ("it would be cool to have the quizzing adapt to a
  user's strengths"). Correct answers still graduate to real day-scale
  SM-2 intervals. Local progress data upgrades in place (v1 → v2):
  correct/incorrect history is preserved, SM-2 fields are simply absent
  until a skill's next answer rather than requiring a reset — the stored
  shape change is additive/optional, not a breaking migration.
