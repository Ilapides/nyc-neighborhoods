"use client";

import { useEffect, useRef } from "react";
import maplibregl, { type Map as MapLibreMap, type MapMouseEvent } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";
import type { GeoPoint } from "@nycng/domain";
import type { NeighborhoodFeatureProperties } from "@/lib/geojson";

// ADR 0002: MapLibre GL JS + OpenFreeMap tiles (no API key, no vendor lock-in).
const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

const SOURCE_ID = "neighborhoods";
const FILL_LAYER = "neighborhoods-fill";
const LINE_LAYER = "neighborhoods-line";
const HIGHLIGHT_FILL_LAYER = "neighborhoods-highlight-fill";
const HIGHLIGHT_LINE_LAYER = "neighborhoods-highlight-line";
const NONE_FILTER = ["==", ["get", "id"], "__none__"] as const;

function setLabelLayersVisible(map: MapLibreMap, visible: boolean) {
  const style = map.getStyle();
  if (!style) return;
  for (const layer of style.layers) {
    if (layer.type === "symbol") {
      map.setLayoutProperty(layer.id, "visibility", visible ? "visible" : "none");
    }
  }
}

function setHighlight(map: MapLibreMap, id: string | undefined) {
  const filter = id ? (["==", ["get", "id"], id] as const) : NONE_FILTER;
  if (map.getLayer(HIGHLIGHT_FILL_LAYER)) map.setFilter(HIGHLIGHT_FILL_LAYER, filter as unknown as maplibregl.FilterSpecification);
  if (map.getLayer(HIGHLIGHT_LINE_LAYER)) map.setFilter(HIGHLIGHT_LINE_LAYER, filter as unknown as maplibregl.FilterSpecification);
}

export interface MapViewProps {
  neighborhoods: FeatureCollection<Polygon | MultiPolygon, NeighborhoodFeatureProperties>;
  center: GeoPoint;
  zoom: number;
  labelsVisible: boolean;
  pin?: GeoPoint | undefined;
  highlightNeighborhoodId?: string | undefined;
  interactive?: boolean;
  onMapClick?: (point: GeoPoint) => void;
  className?: string;
  "aria-label"?: string;
}

export function MapView({
  neighborhoods,
  center,
  zoom,
  labelsVisible,
  pin,
  highlightNeighborhoodId,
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
  useEffect(() => {
    onClickRef.current = onMapClick;
  });

  // Create the map exactly once (neighborhoods is a stable reference for the whole session).
  useEffect(() => {
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE_URL,
      center: [center.lon, center.lat],
      zoom,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    map.on("load", () => {
      map.addSource(SOURCE_ID, { type: "geojson", data: neighborhoods });
      map.addLayer({ id: FILL_LAYER, type: "fill", source: SOURCE_ID, paint: { "fill-color": "#38bdf8", "fill-opacity": 0.04 } });
      map.addLayer({ id: LINE_LAYER, type: "line", source: SOURCE_ID, paint: { "line-color": "#38bdf8", "line-opacity": 0.35, "line-width": 1 } });
      map.addLayer({
        id: HIGHLIGHT_FILL_LAYER,
        type: "fill",
        source: SOURCE_ID,
        paint: { "fill-color": "#f59e0b", "fill-opacity": 0.35 },
        filter: NONE_FILTER as unknown as maplibregl.FilterSpecification,
      });
      map.addLayer({
        id: HIGHLIGHT_LINE_LAYER,
        type: "line",
        source: SOURCE_ID,
        paint: { "line-color": "#f59e0b", "line-width": 2.5 },
        filter: NONE_FILTER as unknown as maplibregl.FilterSpecification,
      });
      setLabelLayersVisible(map, labelsVisible);
      setHighlight(map, highlightNeighborhoodId);
      readyRef.current = true;
    });

    return () => {
      readyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // Intentionally only re-runs if the dataset-derived FeatureCollection changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [neighborhoods]);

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
    map.flyTo({ center: [center.lon, center.lat], zoom, duration: 600, essential: true });
  }, [center.lon, center.lat, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    setLabelLayersVisible(map, labelsVisible);
  }, [labelsVisible]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    setHighlight(map, highlightNeighborhoodId);
  }, [highlightNeighborhoodId]);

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

  return (
    // MapLibre appends its own "maplibregl-map" class (with a `position:
    // relative` rule) to whatever container we give it, which can win the
    // CSS cascade over a positioning utility class like `absolute` applied
    // to the same element. Keeping the caller's `className` (layout) on an
    // outer div, and handing MapLibre a plain inner div sized via inline
    // style, avoids that class collision entirely.
    <div className={className} role="application" aria-label={ariaLabel ?? "Map of New York City"} data-testid="map-view">
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />
    </div>
  );
}
