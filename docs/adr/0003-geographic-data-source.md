# ADR 0003: Geographic data source — NYC DCP 2020 Neighborhood Tabulation Areas

Status: Accepted
Date: 2026-08-17

## Context

NYC neighborhoods have no single official boundary. We need a source that is
authoritative enough to be defensible, open-licensed, machine-readable, and
kept up to date by an institution (not a crowdsourced blog map), while still
corresponding reasonably well to names people actually use ("Astoria",
"Williamsburg", "Ridgewood").

Options considered:

- **NYC DCP 2020 Neighborhood Tabulation Areas (NTAs)**
  (`data.cityofnewyork.us` dataset `9nt8-h7nd`) — statistical geographies
  built from 2020 Census tracts, maintained by the Department of City
  Planning, each with a human-recognizable neighborhood name
  (`ntaname`), borough (`boroname`/`borocode`), and a type code
  distinguishing residential areas from parks/airports/cemeteries
  (`ntatype`). Free, versioned, reproducible, official.
- **Community Districts** — real administrative units, but far coarser than
  "neighborhoods" (a community district spans several neighborhoods), not a
  good match for this game's granularity.
- **ZIP Code Tabulation Areas (ZCTAs)** — postal artifacts, frequently cross
  neighborhood boundaries in ways locals would find surprising; rejected as
  a primary neighborhood proxy.
- **Crowdsourced neighborhood-boundary datasets** (e.g. Zillow neighborhood
  boundaries, various GitHub community maps) — often closer to colloquial
  usage, but unversioned, of unclear provenance/licensing, and not
  reproducible from an authoritative pipeline.

## Decision

Use **NYC DCP's 2020 Neighborhood Tabulation Areas** as the primary source
of neighborhood geometry and naming, and **derive borough polygons by
dissolving NTAs per `boroname`** rather than pulling a second, independently
maintained Borough Boundaries dataset — this guarantees neighborhood and
borough geometry never disagree at their shared edges. Data is fetched from
the Socrata GeoJSON endpoint
(`https://data.cityofnewyork.us/resource/9nt8-h7nd.geojson`), snapshotted
into the repo (`packages/geo-data/raw/`) with retrieval date, source URL,
and attribution recorded alongside it, and only non-residential `ntatype`
codes (parks, cemeteries, airports, and other non-neighborhood areas) are
excluded from the curated neighborhood set used for questions.

License: NYC Open Data is published under the city's open data terms,
which permit free use, reproduction, and redistribution with attribution;
attribution ("NYC Department of City Planning") is recorded in the data
provenance file and shown in the app's About/data-source screen.

## Consequences

- Every neighborhood in the game has a stable, well-documented, defensible
  provenance — good for pedagogical trust and for handling "your map is
  wrong" disputes (ADR 0004, and the in-app feedback mechanism).
- NTA granularity is coarser than some colloquially-named micro-neighborhoods
  (e.g. it may merge sub-areas some New Yorkers name separately). This is an
  acceptable MVP tradeoff: NTAs are still recognizable, named, and cover the
  whole city consistently. A future "community-curated overlay" layer is
  possible without changing the underlying pipeline (see roadmap), but the
  NTA source is treated as ground truth for MVP scope.
- Because the pipeline is reproducible from a documented source URL, when
  DCP publishes a newer NTA revision we can re-run `data:build` and get a
  diffable regeneration (see data regression testing in the testing
  strategy doc) rather than hand-editing geometry.
