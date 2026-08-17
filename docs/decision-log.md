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
