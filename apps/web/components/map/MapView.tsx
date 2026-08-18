"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import maplibregl, { type Map as MapLibreMap, type MapMouseEvent } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { FeatureCollection, MultiLineString, MultiPolygon, Point, Polygon } from "geojson";
import type { GeoPoint } from "@nycng/domain";
import type { BoroughFeatureProperties, NeighborhoodFeatureProperties } from "@/lib/geojson";
import type { SubwayLineProperties, SubwayStationProperties } from "@/lib/subway";

// ADR 0002: MapLibre GL JS + OpenFreeMap tiles (no API key, no vendor lock-in).
const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

const NEIGHBORHOODS_SOURCE_ID = "neighborhoods";
const BOROUGHS_SOURCE_ID = "boroughs";
const SUBWAY_LINES_SOURCE_ID = "subway-lines";
const SUBWAY_STATIONS_SOURCE_ID = "subway-stations";
const FILL_LAYER = "neighborhoods-fill";
const LINE_LAYER = "neighborhoods-line";
const LABELS_LAYER = "neighborhoods-labels";
const SUBWAY_LINES_LAYER = "subway-lines-layer";
const SUBWAY_STATIONS_LAYER = "subway-stations-layer";
const SUBWAY_STATIONS_LABELS_LAYER = "subway-stations-labels";
const NONE_FILTER = ["==", ["get", "id"], "__none__"] as const;

/** Official MTA service-line colors, so lines read the way New Yorkers actually remember them. */
const SUBWAY_ROUTE_COLOR = [
  "match",
  ["get", "route"],
  ["1", "2", "3"],
  "#EE352E",
  ["4", "5", "6"],
  "#00933C",
  ["7"],
  "#B933AD",
  ["A", "C", "E"],
  "#0039A6",
  ["B", "D", "F", "M"],
  "#FF6319",
  ["G"],
  "#6CBE45",
  ["J", "Z"],
  "#996633",
  ["L"],
  "#A7A9AC",
  ["N", "Q", "R", "W"],
  "#FCCC0A",
  ["S", "SIR"],
  "#808183",
  "#9ca3af",
];

/**
 * One highlighted entity on the map. "correct"/"incorrect" style an
 * answer; "reference" is neutral context — e.g. the neighborhood a
 * "which neighborhood borders X?" question is asking about, which is
 * neither the correct nor the incorrect answer.
 */
export interface MapHighlight {
  kind: "neighborhood" | "borough";
  id: string;
  style: "correct" | "incorrect" | "reference";
}

const HIGHLIGHT_LAYERS: { id: string; source: string; kind: MapHighlight["kind"]; style: MapHighlight["style"]; color: string }[] = [
  { id: "neighborhoods-correct-fill", source: NEIGHBORHOODS_SOURCE_ID, kind: "neighborhood", style: "correct", color: "#f59e0b" },
  { id: "neighborhoods-incorrect-fill", source: NEIGHBORHOODS_SOURCE_ID, kind: "neighborhood", style: "incorrect", color: "#ef4444" },
  { id: "neighborhoods-reference-fill", source: NEIGHBORHOODS_SOURCE_ID, kind: "neighborhood", style: "reference", color: "#0ea5e9" },
  { id: "boroughs-correct-fill", source: BOROUGHS_SOURCE_ID, kind: "borough", style: "correct", color: "#f59e0b" },
  { id: "boroughs-incorrect-fill", source: BOROUGHS_SOURCE_ID, kind: "borough", style: "incorrect", color: "#ef4444" },
];

/** Toggles the *basemap's* place/road labels — excludes our own LABELS_LAYER, which has its own toggle. */
function setLabelLayersVisible(map: MapLibreMap, visible: boolean) {
  const style = map.getStyle();
  if (!style) return;
  for (const layer of style.layers) {
    if (layer.type === "symbol" && layer.id !== LABELS_LAYER) {
      map.setLayoutProperty(layer.id, "visibility", visible ? "visible" : "none");
    }
  }
}

function applyHighlights(map: MapLibreMap, highlights: readonly MapHighlight[]) {
  for (const { id, kind, style } of HIGHLIGHT_LAYERS) {
    const ids = highlights.filter((h) => h.kind === kind && h.style === style).map((h) => h.id);
    const filter = ids.length > 0 ? (["in", ["get", "id"], ["literal", ids]] as const) : NONE_FILTER;
    const fillLayerId = id;
    const lineLayerId = id.replace("-fill", "-line");
    if (map.getLayer(fillLayerId)) map.setFilter(fillLayerId, filter as unknown as maplibregl.FilterSpecification);
    if (map.getLayer(lineLayerId)) map.setFilter(lineLayerId, filter as unknown as maplibregl.FilterSpecification);
  }
}

export interface MapViewProps {
  neighborhoods: FeatureCollection<Polygon | MultiPolygon, NeighborhoodFeatureProperties>;
  /** Only needed if a borough-kind highlight is used; omit otherwise. */
  boroughs?: FeatureCollection<Polygon | MultiPolygon, BoroughFeatureProperties>;
  center: GeoPoint;
  zoom: number;
  labelsVisible: boolean;
  /** Labels every neighborhood by name (our own data, not the basemap's) — used by Learn mode's overview. */
  showNeighborhoodLabels?: boolean;
  /** Optional subway line/station overlay — a spatial landmark layer for Learn mode (see docs/roadmap.md). */
  subwayLines?: FeatureCollection<MultiLineString, SubwayLineProperties>;
  subwayStations?: FeatureCollection<Point, SubwayStationProperties>;
  showSubway?: boolean;
  pin?: GeoPoint | undefined;
  highlights?: readonly MapHighlight[];
  interactive?: boolean;
  onMapClick?: (point: GeoPoint) => void;
  className?: string;
  "aria-label"?: string;
}

const EMPTY_FEATURE_COLLECTION: FeatureCollection<Polygon | MultiPolygon, BoroughFeatureProperties> = {
  type: "FeatureCollection",
  features: [],
};
const EMPTY_LINES_COLLECTION: FeatureCollection<MultiLineString, SubwayLineProperties> = {
  type: "FeatureCollection",
  features: [],
};
const EMPTY_STATIONS_COLLECTION: FeatureCollection<Point, SubwayStationProperties> = {
  type: "FeatureCollection",
  features: [],
};
const EMPTY_HIGHLIGHTS: readonly MapHighlight[] = [];

export function MapView({
  neighborhoods,
  boroughs = EMPTY_FEATURE_COLLECTION,
  center,
  zoom,
  labelsVisible,
  showNeighborhoodLabels = false,
  subwayLines = EMPTY_LINES_COLLECTION,
  subwayStations = EMPTY_STATIONS_COLLECTION,
  showSubway = false,
  pin,
  highlights = EMPTY_HIGHLIGHTS,
  interactive = false,
  onMapClick,
  className,
  "aria-label": ariaLabel,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const readyRef = useRef(false);
  const onClickRef = useRef(onMapClick);
  const interactiveRef = useRef(interactive);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapFocused, setMapFocused] = useState(false);
  useEffect(() => {
    onClickRef.current = onMapClick;
  });
  useEffect(() => {
    interactiveRef.current = interactive;
  }, [interactive]);

  // Stable key so the highlight effect only re-runs when the actual set of
  // highlighted entities changes, not on every render (callers construct a
  // new array literal each time).
  const highlightsKey = useMemo(() => JSON.stringify(highlights), [highlights]);

  // Create the map exactly once (neighborhoods/boroughs are stable references for the whole session).
  useEffect(() => {
    if (!containerRef.current) return;

    // MapLibre GL JS requires WebGL. Some environments (remote desktops,
    // certain VMs/containers, browsers with hardware acceleration off)
    // can't provide a WebGL context — fail into a readable message
    // instead of an uncaught exception that takes down the whole screen.
    let map: MapLibreMap;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: STYLE_URL,
        center: [center.lon, center.lat],
        zoom,
        attributionControl: { compact: true },
      });
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- map construction can only be attempted (and can only fail) once the container DOM node exists, which requires an effect.
      setMapError("Couldn't start the map — your browser or graphics drivers may not support WebGL.");
      return;
    }
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    // MapLibre's canvas is keyboard-focusable and already pans/zooms on
    // arrow keys by default — that's a genuine (not trivialized) way for a
    // keyboard user to aim at a point on the map, unlike a name-based
    // fallback where the answer's own name is one of the options. We only
    // need to add the "submit" action (Enter/Space -> current center) and
    // a visual aim point, not reimplement panning.
    const canvas = map.getCanvas();
    function handleKeyDown(e: KeyboardEvent) {
      if (!interactiveRef.current) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const c = map.getCenter();
        onClickRef.current?.({ lon: c.lng, lat: c.lat });
      }
    }
    function handleFocus() {
      setMapFocused(true);
    }
    function handleBlur() {
      setMapFocused(false);
    }
    canvas.addEventListener("keydown", handleKeyDown);
    canvas.addEventListener("focus", handleFocus);
    canvas.addEventListener("blur", handleBlur);

    map.on("error", (e) => {
      console.error("MapLibre error:", e.error);
      setMapError("The map failed to load. Check your connection and reload the page.");
    });

    map.on("load", () => {
      map.addSource(NEIGHBORHOODS_SOURCE_ID, { type: "geojson", data: neighborhoods });
      map.addSource(BOROUGHS_SOURCE_ID, { type: "geojson", data: boroughs });
      // Non-quizzable areas (parks/cemeteries/airports/etc. — included so
      // the map has no unlabeled gaps, see Neighborhood.quizzable) render
      // muted gray instead of the accent blue, so it's visually obvious
      // they're context, not quiz material.
      map.addLayer({
        id: FILL_LAYER,
        type: "fill",
        source: NEIGHBORHOODS_SOURCE_ID,
        paint: {
          "fill-color": ["case", ["get", "quizzable"], "#38bdf8", "#71717a"],
          "fill-opacity": ["case", ["get", "quizzable"], 0.04, 0.02],
        } as unknown as maplibregl.FillLayerSpecification["paint"],
      });
      map.addLayer({
        id: LINE_LAYER,
        type: "line",
        source: NEIGHBORHOODS_SOURCE_ID,
        paint: {
          "line-color": ["case", ["get", "quizzable"], "#38bdf8", "#71717a"],
          "line-opacity": ["case", ["get", "quizzable"], 0.35, 0.15],
          "line-width": 1,
        } as unknown as maplibregl.LineLayerSpecification["paint"],
      });

      for (const { id, source, color } of HIGHLIGHT_LAYERS) {
        map.addLayer({
          id,
          type: "fill",
          source,
          paint: { "fill-color": color, "fill-opacity": 0.35 },
          filter: NONE_FILTER as unknown as maplibregl.FilterSpecification,
        });
        map.addLayer({
          id: id.replace("-fill", "-line"),
          type: "line",
          source,
          paint: { "line-color": color, "line-width": 2.5 },
          filter: NONE_FILTER as unknown as maplibregl.FilterSpecification,
        });
      }

      map.addSource(SUBWAY_LINES_SOURCE_ID, { type: "geojson", data: subwayLines });
      map.addSource(SUBWAY_STATIONS_SOURCE_ID, { type: "geojson", data: subwayStations });
      map.addLayer({
        id: SUBWAY_LINES_LAYER,
        type: "line",
        source: SUBWAY_LINES_SOURCE_ID,
        layout: { visibility: showSubway ? "visible" : "none" },
        paint: {
          "line-color": SUBWAY_ROUTE_COLOR,
          "line-width": 2,
          "line-opacity": 0.85,
        } as unknown as maplibregl.LineLayerSpecification["paint"],
      });
      map.addLayer({
        id: SUBWAY_STATIONS_LAYER,
        type: "circle",
        source: SUBWAY_STATIONS_SOURCE_ID,
        layout: { visibility: showSubway ? "visible" : "none" },
        paint: {
          "circle-radius": 3,
          "circle-color": "#ffffff",
          "circle-stroke-color": "#09090b",
          "circle-stroke-width": 1.5,
        },
      });
      map.addLayer({
        id: SUBWAY_STATIONS_LABELS_LAYER,
        type: "symbol",
        source: SUBWAY_STATIONS_SOURCE_ID,
        layout: {
          "text-field": ["get", "name"],
          "text-font": ["Noto Sans Regular"],
          "text-size": 10,
          "text-offset": [0, 1],
          "text-anchor": "top",
          "text-padding": 2,
          visibility: showSubway ? "visible" : "none",
        } as unknown as maplibregl.SymbolLayerSpecification["layout"],
        paint: {
          "text-color": "#d4d4d8",
          "text-halo-color": "#09090b",
          "text-halo-width": 1,
        },
      });

      map.addLayer({
        id: LABELS_LAYER,
        type: "symbol",
        source: NEIGHBORHOODS_SOURCE_ID,
        layout: {
          "text-field": ["get", "name"],
          // OpenFreeMap's positron style only serves glyphs for "Noto Sans
          // *" (see ADR 0002) — MapLibre's built-in default font list
          // ("Open Sans Regular" etc.) 404s against its glyph endpoint and
          // silently renders no text.
          "text-font": ["Noto Sans Regular"],
          "text-size": ["case", ["get", "quizzable"], 11, 9.5],
          "text-padding": 2,
          visibility: showNeighborhoodLabels ? "visible" : "none",
        } as unknown as maplibregl.SymbolLayerSpecification["layout"],
        paint: {
          // Non-quizzable areas (parks/cemeteries/etc.) get a dimmer label
          // — visually secondary context, not quiz material (see FILL_LAYER above).
          "text-color": ["case", ["get", "quizzable"], "#e5e7eb", "#9ca3af"],
          "text-halo-color": "#09090b",
          "text-halo-width": 1,
        } as unknown as maplibregl.SymbolLayerSpecification["paint"],
      });

      setLabelLayersVisible(map, labelsVisible);
      applyHighlights(map, highlights);
      readyRef.current = true;
    });

    return () => {
      readyRef.current = false;
      canvas.removeEventListener("keydown", handleKeyDown);
      canvas.removeEventListener("focus", handleFocus);
      canvas.removeEventListener("blur", handleBlur);
      map.remove();
      mapRef.current = null;
    };
    // Intentionally only re-runs if the dataset-derived FeatureCollections change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [neighborhoods, boroughs, subwayLines, subwayStations]);

  // Click handling — kept fresh via ref so we don't tear down/rebuild the listener every render.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    function handleClick(e: MapMouseEvent) {
      onClickRef.current?.({ lon: e.lngLat.lng, lat: e.lngLat.lat });
    }
    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [neighborhoods]);

  useEffect(() => {
    const map = mapRef.current;
    if (map) map.getCanvas().style.cursor = interactive ? "crosshair" : "";
  }, [interactive]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    // essential: false (the default) lets MapLibre's built-in
    // prefers-reduced-motion handling skip the animation entirely for
    // users who have that OS setting on — camera movement here is a
    // convenience, not essential to answering the question.
    map.flyTo({ center: [center.lon, center.lat], zoom, duration: 600 });
  }, [center.lon, center.lat, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    setLabelLayersVisible(map, labelsVisible);
  }, [labelsVisible]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current || !map.getLayer(LABELS_LAYER)) return;
    map.setLayoutProperty(LABELS_LAYER, "visibility", showNeighborhoodLabels ? "visible" : "none");
  }, [showNeighborhoodLabels]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const visibility = showSubway ? "visible" : "none";
    for (const id of [SUBWAY_LINES_LAYER, SUBWAY_STATIONS_LAYER, SUBWAY_STATIONS_LABELS_LAYER]) {
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visibility);
    }
  }, [showSubway]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    applyHighlights(map, highlights);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightsKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!pin) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    if (!markerRef.current) {
      markerRef.current = new maplibregl.Marker({ color: "#f59e0b" });
    }
    markerRef.current.setLngLat([pin.lon, pin.lat]).addTo(map);
  }, [pin]);

  const baseAriaLabel = ariaLabel ?? "Map of New York City";
  const effectiveAriaLabel = interactive
    ? `${baseAriaLabel}. Tap the map to answer, or press Tab to focus it, arrow keys to aim, and Enter to select.`
    : baseAriaLabel;

  return (
    // MapLibre appends its own "maplibregl-map" class (with a `position:
    // relative` rule) to whatever container we give it, which can win the
    // CSS cascade over a positioning utility class like `absolute` applied
    // to the same element. Keeping the caller's `className` (layout) on an
    // outer div, and handing MapLibre a plain inner div sized via inline
    // style, avoids that class collision entirely.
    <div className={className} role="application" aria-label={effectiveAriaLabel} data-testid="map-view">
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />
      {interactive && mapFocused && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-400"
          style={{ boxShadow: "0 0 0 2px rgba(0,0,0,0.5)" }}
        />
      )}
      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-950 p-6">
          <p className="max-w-xs text-center text-sm text-zinc-400" role="alert">
            {mapError}
          </p>
        </div>
      )}
    </div>
  );
}
