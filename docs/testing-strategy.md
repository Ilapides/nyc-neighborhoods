# Testing strategy

| Layer | Tool | Covers |
|---|---|---|
| Unit — domain | vitest | question generation determinism, distractor logic, scoring, seeded RNG, mastery/progression updates |
| Unit — geo-data | vitest | geometry utilities (buffer, point-in-polygon, dissolve, neighbor detection), pipeline stage functions |
| Data validation | custom script (`data:validate`) | invalid/self-intersecting geometry, duplicate ids, missing borough, out-of-range coordinates, undersized safe zones, quiz points falling outside their claimed polygon |
| Integration | vitest + React Testing Library | session start, answer submission updates progress, save/restore of persisted state, mode switching |
| E2E | Playwright | core loop on a desktop viewport and a mobile viewport: load app → answer a question → see feedback → next question; one run per supported viewport class |
| Data regression | `npm run data:diff` (`packages/geo-data/src/diff.ts`) | compares a freshly-built `quiz-data.json` against the committed one (via `git show HEAD:...`) — added/removed/reclassified neighborhoods, category/quizzable/borough changes, meaningful polygon-area shifts. Informational, not a pass/fail gate (a curatedList.ts edit is *meant* to change the quizzable set) — runs in CI so every PR touching geo data prints a human-readable diff for review, and flags outsized swings (e.g. >10% quizzable-count change) as notable |

## Principles

- Domain logic tests never require a browser or a map to render — this is
  enforced structurally by `packages/domain` having no DOM/React
  dependency (ADR 0005 / architecture doc).
- Geographic correctness bugs are treated as correctness bugs, not
  cosmetic ones — every pipeline derivation (safe zone, neighbor list,
  centroid) has a corresponding unit test with known fixture geometry, not
  just "it doesn't throw."
- Never disable or weaken a failing test to unblock CI; fix the root cause
  or explicitly narrow the claimed behavior in code + doc together.

## What's deferred

Visual/screenshot testing of map states and a broader Playwright viewport
matrix are valuable but deferred past the vertical slice (see roadmap) —
one desktop + one mobile smoke test is the MVP bar.
