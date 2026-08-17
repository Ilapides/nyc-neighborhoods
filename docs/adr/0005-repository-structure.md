# ADR 0005: Repository structure — npm workspaces monorepo

Status: Accepted
Date: 2026-08-17

## Context

We need clear boundaries between UI, game/domain logic, and the geographic
ETL pipeline, without adopting heavyweight monorepo tooling (Nx, Turborepo,
Bazel) that a solo developer would have to learn and maintain for little
payoff at this scale.

## Decision

Use a single repository with **npm workspaces** (no extra build-orchestration
tool):

```
apps/
  web/            Next.js application (UI, map, game screens, PWA shell)
packages/
  domain/         Framework-agnostic game engine: geo types, question
                   generation, scoring, seeded RNG, learning/progression,
                   persistence interfaces
  geo-data/       Reproducible ETL pipeline (fetch -> normalize -> validate
                   -> derive -> build) + raw source snapshot + generated
                   versioned output consumed by apps/web
docs/
  adr/            Architecture decision records (this file and siblings)
  *.md            Product/architecture/testing/roadmap docs
```

`packages/domain` has zero dependency on React/Next or the DOM, so question
generation, scoring, and progression logic are unit-testable with plain
Node/vitest — "testable without launching a browser or rendering a map" per
the product brief. `packages/geo-data` is also framework-agnostic (Node
scripts); its build output is copied into `apps/web/public/data` as
versioned static JSON, so gameplay never depends on a live backend or a live
geocoding API.

## Consequences

- One `npm install`, one lockfile, simple CI matrix.
- Clear ownership: geometry/ETL bugs live in `geo-data`, gameplay-logic bugs
  live in `domain`, UI/rendering bugs live in `web`.
- If the project later needs independent deploy cadences or a heavier build
  graph, Turborepo can be layered on top of the same workspace layout
  without restructuring — deferred until there's an actual need.
