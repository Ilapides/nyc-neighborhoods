# Geographic data strategy

Full sourcing rationale: ADR 0003. Boundary-fairness methodology: ADR 0004.
This doc covers the pipeline mechanics.

## Data model

- **Neighborhood** — id (stable, derived from NTA code, e.g. `nta:BK0101`),
  name, borough id, `category` (`residential` | `park` | `cemetery` |
  `airport` | `other`, derived from the source `ntatype`), `quizzable:
  boolean`, raw polygon (simplified for web), safe interior polygon,
  representative point, centroid, bounding box, neighbor ids,
  `lowConfidenceArea: boolean`, source provenance.
- **Borough** — id, name, polygon (dissolved union of *all* its NTAs,
  quizzable or not), centroid, bounding box.
- Distinctions the model makes explicit (per the product brief):
  - *official administrative area* — not modeled directly in MVP (NTAs are
    statistical, not administrative; community districts would be the
    administrative layer, deferred — see roadmap).
  - *statistical area* — the NTA polygon itself (`Neighborhood.polygon`).
  - *commonly recognized neighborhood* — the NTA name, used as-is; DCP
    designed 2020 NTAs specifically to align with recognizable neighborhood
    names.
  - *approximate/safe boundary* — `Neighborhood.safeInteriorPolygon`, used
    for ordinary question generation (ADR 0004).
  - *ambiguous/border area* — flagged via `lowConfidenceArea` and via the
    inherent exclusion of near-edge locations from safe-zone sampling.
  - *quiz-eligible vs. map-only* — `quizzable` (product feedback: the map
    must have no unlabeled gaps, so **every** NTA is included — parks,
    cemeteries, airports, railyards, islands, etc. — but only the curated,
    well-known, residential set is ever a question target or answer
    choice; see ADR 0003 and `packages/geo-data/src/curatedList.ts`. The
    rest are shown for full geographic context and reserved for a future
    "harder level," per docs/roadmap.md).

## Pipeline stages (`packages/geo-data`)

1. `fetch` — download the NTA GeoJSON from the documented Socrata endpoint;
   write to `raw/` with a `provenance.json` (source URL, retrieval
   timestamp, attribution, license note). Network access is isolated to
   this one step — nothing else in the app calls a live API.
2. `normalize` — reproject if needed (source is already WGS84/CRS84),
   rename fields to our schema, assign stable internal ids, and process
   **every** row in the source (full city, no gaps) — tagging each with a
   `category` (from `ntatype`) and `quizzable` (true only for the curated,
   residential set in `curatedList.ts`). Throws if a curated name is
   missing or non-residential — a typo or miscategorization there is a
   build failure, not a silently-wrong neighborhood.
3. `validate` (pre-derivation) — reject invalid/self-intersecting
   geometries, duplicate ids, missing borough assignment, out-of-range
   coordinates.
4. `derive` — compute per neighborhood: simplified polygon (for rendering),
   safe interior polygon (negative buffer), centroid, representative
   (guaranteed-interior) point, bounding box; compute per borough: dissolved
   polygon from member neighborhoods; compute neighbor adjacency (shared
   boundary test via small positive buffer intersection).
5. `safeZones` — sample N candidate quiz points per neighborhood from its
   safe interior polygon (rejection sampling within the bounding box,
   verified with point-in-polygon); flag neighborhoods whose safe interior
   area falls below a minimum threshold as `lowConfidenceArea`.
6. `validate` (post-derivation) — every quiz point must fall inside its
   claimed safe interior polygon; every neighborhood must have a borough;
   no duplicate ids; report generated as `packages/geo-data/dist/validation-report.json`.
7. `build` — emit versioned output (`quiz-data.<version>.json` plus a
   stable `quiz-data.json`) into `packages/geo-data/dist/` and copy into
   `apps/web/public/data/`. The version string embeds the pipeline version
   and source dataset revision, and is surfaced in-app for bug reports (see
   observability doc / decision log).

Re-running `npm run data:build` is the only way generated data changes —
nothing is hand-edited. `npm run data:validate` runs steps 3+6's checks
against whatever is currently in `dist/` and fails CI on violation.
