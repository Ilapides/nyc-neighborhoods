# NYC Neighborhoods

An interactive geography-learning game for New York City's boroughs and
neighborhoods. The goal isn't trivia — it's building a real spatial mental
map of the city through short, repeated, map-first questions.

Read `docs/` before making non-trivial changes — in particular
[`docs/architecture.md`](docs/architecture.md),
[`docs/mvp-definition.md`](docs/mvp-definition.md), and the ADRs in
[`docs/adr/`](docs/adr/), which record *why* things are built this way.

## Quick start

```bash
npm install
npm run data:build     # regenerate packages/geo-data output → apps/web/public/data
npm run dev             # http://localhost:3000
```

`npm run data:build` reads the committed raw dataset snapshot in
`packages/geo-data/raw/` — no network access needed. To refresh that
snapshot from NYC Open Data, run `npm run fetch -w packages/geo-data`
(requires network).

## Repository layout

```
apps/web/            Next.js app (UI, map, game screens, PWA shell)
packages/domain/      Framework-agnostic game engine (question generation,
                       scoring, learning/progression, seeded RNG)
packages/geo-data/    Reproducible ETL pipeline: NYC Open Data → versioned
                       quiz-ready JSON (see docs/geographic-data-strategy.md)
docs/                 Product/architecture docs and ADRs
```

See [ADR 0005](docs/adr/0005-repository-structure.md) for the reasoning.

## Commands

| Command | What |
|---|---|
| `npm run dev` | Start the web app |
| `npm run build` | Production build of the web app |
| `npm run test` | Unit tests (domain, geo-data, web) |
| `npm run test:e2e` | Playwright end-to-end tests (desktop + mobile) |
| `npm run lint` | ESLint across all workspaces |
| `npm run typecheck` | `tsc --noEmit` across all workspaces |
| `npm run data:build` | Run the geo-data pipeline, write versioned output |
| `npm run data:validate` | Validate the currently-built geo-data output |
| `npm run verify` | lint + typecheck + test + data:validate + build — run this before considering anything done |

## Key decisions (see ADRs for full reasoning)

- **Platform**: responsive Next.js PWA now; Capacitor wrapper for iOS/Android later, not a rewrite. [ADR 0001](docs/adr/0001-platform-strategy.md)
- **Map**: MapLibre GL JS + OpenFreeMap tiles — no API keys, no vendor lock-in. [ADR 0002](docs/adr/0002-mapping-technology.md)
- **Geo data**: NYC DCP's 2020 Neighborhood Tabulation Areas, borough polygons derived by dissolving neighborhoods (never a second, disagreeing dataset). [ADR 0003](docs/adr/0003-geographic-data-source.md)
- **Boundary fairness**: quiz points are sampled only from a safe interior polygon (inset from the true edge), so no one is penalized for a fuzzy neighborhood boundary. [ADR 0004](docs/adr/0004-boundary-methodology.md)
- **Persistence**: local-first (`localStorage`) behind a `ProgressStore` interface; no accounts in the MVP. [ADR 0006](docs/adr/0006-persistence-strategy.md)

## Status

MVP vertical slice: Learn / Practice / Challenge modes, borough-ID,
neighborhood-ID, and find-the-neighborhood question types, adaptive
practice selection, local progress persistence. The map covers the full
city (262 mapped areas across all five boroughs — every neighborhood plus
parks/cemeteries/airports/etc. for full context, no gaps), of which 144
curated, well-known residential neighborhoods are quiz-eligible today. See
[`docs/roadmap.md`](docs/roadmap.md) for what's next and
[`docs/decision-log.md`](docs/decision-log.md) for autonomous decisions
made along the way.
