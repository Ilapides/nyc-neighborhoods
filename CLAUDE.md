# CLAUDE.md

Guidance for AI assistants (and future-you) working in this repo. Keep this
short — it's read every session. Deeper context lives in `docs/` (product,
architecture, ADRs) and `docs/decision-log.md` (smaller autonomous calls);
read those before non-trivial changes, don't duplicate them here.

## What this is

NYC Neighborhoods: a geography-learning game, not a trivia app. The single
guiding principle for every product decision: *does this help someone
build a real spatial mental map of NYC?* See `docs/product-requirements.md`.

## Structure

`packages/domain` (pure TS game engine, zero DOM deps) → `packages/geo-data`
(ETL pipeline, NYC Open Data → `dist/quiz-data.json` + `dist/subway.json`)
→ `apps/web` (Next.js 16 + MapLibre GL JS, consumes `public/data/*.json`).

**Geo data model**: the map covers the *full* city (262 areas — every
neighborhood plus parks/cemeteries/airports/etc., no unlabeled gaps), but
only the curated, well-known residential set is `quizzable`
(`packages/geo-data/src/curatedList.ts`). Question generation, distractors,
and adaptive selection only ever touch `quizzable` areas — never assume
`dataset.neighborhoods` is quiz-safe; filter or use `quizzableNeighborhoods()`.

## Commands

```
npm run dev            # web app dev server
npm run verify          # lint + typecheck + test + data:build + data:validate + build — run before calling anything done
npm run data:build      # regenerate packages/geo-data/dist + apps/web/public/data from committed raw/ snapshots (no network)
npm run test:e2e -w apps/web   # Playwright, desktop + mobile
```

**Before trusting a green `verify`**: it's only proof if run from a clean
state. `npm run verify` has been silently green locally while actually
broken on a fresh checkout before (see `docs/decision-log.md`, 2026-08-17)
— `.next`/`dist` accumulated across a long session masked missing build
steps. Periodically (and always before pushing something you haven't
tested clean): `rm -rf node_modules apps/web/.next packages/geo-data/dist
&& npm ci && npm run verify`.

## Known gotchas

- **Internal imports use no `.js` extension** (`from "./foo"`, not
  `"./foo.js"`) — `tsc`/`vitest`/`tsx` tolerate either, but Next's
  Turbopack/webpack fail on the latter through `transpilePackages`.
- **MapLibre's constructor mutates its container's class list** (adds
  `maplibregl-map` with its own `position` rule, which can fight a
  Tailwind `absolute` on the same element). Never hand MapLibre a
  positioned/utility-classed element directly — wrap it (see
  `apps/web/components/map/MapView.tsx`).
- **OpenFreeMap's positron style only has `Noto Sans *` glyphs** — any
  custom symbol layer needs `"text-font": ["Noto Sans Regular"]` explicitly,
  or MapLibre's default font list 404s and renders no text.
- **Dev server port confusion (WSL)**: killing `next dev` by its shell
  command line can leave an orphaned `next-server` child still holding the
  port, silently serving a stale build. If a change "isn't showing up,"
  check `lsof -i:<port> -sTCP:LISTEN` for the real PID before assuming
  HMR is broken.

## Workflow

PR-based, not direct pushes to `main`: branch → push → `gh pr create` → CI
(`.github/workflows/ci.yml`) runs automatically → merge (squash) once
green. Auto-merge routine changes on green CI; stop and ask first for
anything risky, ambiguous, or that changes product direction. No
server-enforced branch protection (would need GitHub Pro or a public
repo — a private free-tier repo can't have it; didn't flip either without
asking) — this is discipline, not something GitHub blocks you from
skipping, so don't skip it.
