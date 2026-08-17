# ADR 0002: Mapping technology — MapLibre GL JS + OpenFreeMap tiles

Status: Accepted
Date: 2026-08-17

## Context

We need a map renderer that: pans/zooms smoothly, supports polygon
highlighting and custom markers, handles tap/click hit-testing, works well
on mobile, is cheap to operate, and avoids vendor lock-in / secret API keys
in the client bundle (frontend keys are visible to anyone regardless of
"secrecy," so any metered vendor key is a cost/abuse risk).

Options considered:

- **Mapbox GL JS** — excellent, but requires an API token embedded in the
  client and a paid pricing tier past free-tier volume; the library's newer
  major versions are proprietary-licensed.
- **Google Maps JS API** — polygon/marker support fine, but heavier
  licensing/cost model and less control over styling (we want to suppress
  labels for parts of gameplay, discussed below).
- **MapLibre GL JS** — open-source (BSD-3) fork of pre-proprietary Mapbox GL
  JS. Same performance characteristics and API shape, vector-tile based
  (smooth pan/zoom, GPU-rendered), full control over style/layers, no
  required API key.
- **Leaflet** — mature and simple, but raster/simple-vector focused;
  polygon-heavy interactive styling and smooth zooming are comparatively
  weaker than a vector-tile GL renderer, and dynamic label-hiding is harder.

For basemap tiles (MapLibre needs a vector tile source + style):

- **OpenFreeMap** — free, no API key, no usage limits, self-hostable later,
  OSM-derived data, MIT-licensed tooling. Provides ready style JSON
  (`liberty`, `positron`, etc.) usable directly as a MapLibre `style` URL.
- **MapTiler / Stadia / Maptiler Cloud** — good options with free tiers, but
  metered and require an API key, which reintroduces the cost/abuse-surface
  problem for a scrappy MVP.
- **Self-hosted tile server (tileserver-gl + PMTiles)** — the natural
  future step if OpenFreeMap's public instance ever becomes unsuitable;
  OpenFreeMap itself is designed to be self-hostable via the same PMTiles
  approach, so this is a low-friction future migration, not a dead end.

## Decision

Use **MapLibre GL JS** for map rendering, with **OpenFreeMap's `positron`
style** as the base map (a muted, low-label basemap — good default for a
quiz game where we often don't want street/neighborhood labels spoiling the
answer) and the `liberty` style available for modes where more context is
appropriate. Neighborhood/borough polygons are our own GeoJSON, rendered as
MapLibre `fill`/`line` layers on top of the basemap, independent of the
tile provider's own labels. Attribution required by OpenFreeMap ("OpenFreeMap
© OpenMapTiles Data from OpenStreetMap") is shown in the map UI.

## Consequences

- No API keys in the frontend bundle; no metered vendor bill risk.
- We fully control which labels are visible by toggling our own style
  layers (e.g., hide OSM neighborhood-name labels during "guess the
  neighborhood" questions), rather than fighting a vendor's default style.
- If OpenFreeMap's public instance has availability problems, self-hosting
  tiles (PMTiles + a static file host) is a documented escape hatch, not a
  rewrite.
- MapLibre's API is close enough to Mapbox GL JS that switching later (if a
  compelling reason emerges) is a low-cost migration.
