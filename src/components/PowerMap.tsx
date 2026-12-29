"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AttributionControl,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

if (typeof window !== "undefined") {
  setWorkerUrl(`${window.location.origin}/maplibre/maplibre-gl-worker.mjs`);
}

import {
  FUEL_DEFS,
  META,
  PLANTS,
  TRANSMISSION,
  STATUS_LABEL,
  atlasStats,
  fuelColor,
  fuelLabel,
  markerRadiusMw,
  statePowerSummary,
  type PowerFuel,
  type PowerPlant,
  type PowerStatus,
} from "@/lib/power";
import { INDIA_BOUNDS, INDIA_CENTER, INDIA_FIT_PADDING } from "@/lib/geo";
import { stateByGeo, stateById, type IndianState } from "@/lib/states";

const STATUSES: PowerStatus[] = ["operating", "construction", "announced"];

function prefersQuietMotion(): boolean {
  return window.matchMedia("(max-width: 800px), (prefers-reduced-motion: reduce)").matches;
}

function isMobileViewport(): boolean {
  return window.matchMedia("(max-width: 800px)").matches;
}

function indiaFitPadding(mobile = isMobileViewport()) {
  if (mobile) {
    return { top: 58, bottom: 88, left: 20, right: 20 };
  }
  return INDIA_FIT_PADDING;
}

function indiaMinZoom(mobile = isMobileViewport()) {
  return mobile ? 2.75 : 3.4;
}

function fitCountry(map: MapLibreMap) {
  if (!map.loaded()) return;
  const width = map.getCanvas().clientWidth;
  const height = map.getCanvas().clientHeight;
  if (width < 80 || height < 80) return;
  const wanted = indiaFitPadding();
  const padding = {
    top: Math.min(wanted.top, Math.floor(height * 0.2)),
    bottom: Math.min(wanted.bottom, Math.floor(height * 0.24)),
    left: Math.min(wanted.left, Math.floor(width * 0.14)),
    right: Math.min(wanted.right, Math.floor(width * 0.14)),
  };
  const mobile = isMobileViewport();
  try {
    map.fitBounds(INDIA_BOUNDS, {
      padding,
      maxZoom: mobile ? 4.4 : undefined,
      duration: mobile || prefersQuietMotion() ? 0 : 650,
    });
  } catch {
    // MapLibre throws if the padded box cannot hold the bounds.
  }
}

function flyToState(map: MapLibreMap, state: IndianState) {
  const quiet = prefersQuietMotion();
  map.easeTo({
    center: [state.center.longitude, state.center.latitude],
    zoom: Math.max(map.getZoom(), quiet ? 4.7 : 5.4),
    duration: quiet ? 0 : 700,
    padding: quiet
      ? { top: 16, bottom: 88, left: 16, right: 16 }
      : { top: 28, bottom: 28, left: 28, right: 28 },
  });
}

function flyToPlant(map: MapLibreMap, plant: PowerPlant) {
  const quiet = prefersQuietMotion();
  map.easeTo({
    center: [plant.lon, plant.lat],
    zoom: Math.max(map.getZoom(), plant.capacityMw >= 2000 ? 5.4 : 5.9),
    duration: quiet ? 0 : 700,
    padding: quiet
      ? { top: 16, bottom: 88, left: 16, right: 16 }
      : { top: 28, bottom: 140, left: 28, right: 28 },
  });
}

function plantInState(plant: PowerPlant, state: IndianState | null): boolean {
  if (!state) return true;
  return plant.states.includes(state.id);
}

function stateForPlant(plant: PowerPlant): IndianState | undefined {
  const id = plant.states[0];
  return id ? stateById(id) : undefined;
}

function transmissionGeoJson() {
  return {
    type: "FeatureCollection" as const,
    features: TRANSMISSION.lines.map((line) => ({
      type: "Feature" as const,
      properties: {
        id: line.id,
        name: line.name,
        voltageKv: line.voltageKv,
        kind: line.kind,
      },
      geometry: {
        type: "LineString" as const,
        coordinates: line.path.map((p) => [p.lon, p.lat]),
      },
    })),
  };
}

export function PowerMap() {
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const [enabledFuels, setEnabledFuels] = useState<Record<PowerFuel, boolean>>(
    Object.fromEntries(FUEL_DEFS.map((row) => [row.id, true])) as Record<PowerFuel, boolean>,
  );
  const [enabledStatus, setEnabledStatus] = useState<Record<PowerStatus, boolean>>({
    operating: true,
    construction: true,
    announced: false,
    retired: false,
  });
  const [showGrid, setShowGrid] = useState(true);
  const [selectedPlant, setSelectedPlant] = useState<PowerPlant | null>(null);
  const selectedRef = useRef<PowerPlant | null>(null);
  selectedRef.current = selectedPlant;
  const [selectedState, setSelectedState] = useState<IndianState | null>(null);
  const selectedStateRef = useRef<IndianState | null>(null);
  selectedStateRef.current = selectedState;
  const [hovered, setHovered] = useState<PowerPlant | null>(null);
  const [hoveredState, setHoveredState] = useState<IndianState | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [compactUi, setCompactUi] = useState(false);
  const hoveredRef = useRef<PowerPlant | null>(null);
  hoveredRef.current = hovered;

  const fuelsAllOn = FUEL_DEFS.every((row) => enabledFuels[row.id]);

  const visible = useMemo(() => {
    return PLANTS.filter((plant) => {
      if (!plantInState(plant, selectedState)) return false;
      if (!enabledFuels[plant.fuel]) return false;
      return enabledStatus[plant.status];
    });
  }, [enabledFuels, enabledStatus, selectedState]);

  const stats = useMemo(() => atlasStats(visible), [visible]);

  const stateSummary = selectedState ? statePowerSummary(selectedState.id) : null;

  useEffect(() => {
    if (!rootRef.current || mapRef.current) return;
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: rootRef.current,
        cooperativeGestures: true,
        locale: {
          "CooperativeGesturesHandler.WindowsHelpText": "Ctrl + scroll to zoom · otherwise the page moves",
          "CooperativeGesturesHandler.MacHelpText": "⌘ + scroll to zoom · otherwise the page moves",
          "CooperativeGesturesHandler.MobileHelpText": "Two fingers to move the map",
        },
        style: {
          version: 8,
          glyphs: "https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf",
          sources: {
            india: { type: "geojson", data: "/geo/india-states.geojson" },
            grid: { type: "geojson", data: transmissionGeoJson() },
          },
          layers: [
            { id: "background", type: "background", paint: { "background-color": "#0c0e12" } },
            {
              id: "india-fill",
              type: "fill",
              source: "india",
              paint: { "fill-color": "#1a2230", "fill-opacity": 1 },
            },
            {
              id: "grid-lines",
              type: "line",
              source: "grid",
              paint: {
                "line-color": "#c9a227",
                "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1, 7, 2.4],
                "line-opacity": 0.55,
                "line-dasharray": [2, 1.5],
              },
            },
            {
              id: "india-line",
              type: "line",
              source: "india",
              paint: {
                "line-color": "#8fa0b8",
                "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.35, 7, 0.9],
                "line-opacity": 0.28,
              },
            },
            {
              id: "state-hot",
              type: "line",
              source: "india",
              filter: ["==", ["get", "NAME_1"], ""],
              paint: {
                "line-color": "#f2e6cc",
                "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1.4, 7, 2.6],
                "line-opacity": 1,
              },
            },
          ],
        },
        center: INDIA_CENTER,
        zoom: 4.15,
        minZoom: indiaMinZoom(),
        maxZoom: 10,
        attributionControl: false,
      });
    } catch (error) {
      setMapError(error instanceof Error ? error.message : "Map failed to load");
      return;
    }

    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(
      new AttributionControl({
        compact: true,
        customAttribution: "Boundaries: GADM-derived community GeoJSON · mythyl.art",
      }),
    );
    map.on("error", (event) => setMapError(event.error?.message ?? "Map failed to load"));
    map.on("load", () => {
      setMapError(null);
      map.getContainer().querySelector(".maplibregl-ctrl-bottom-left")?.remove();
      map.resize();
      fitCountry(map);
    });
    map.on("mousemove", "india-fill", (event) => {
      const name = event.features?.[0]?.properties?.NAME_1 as string | undefined;
      if (!name) return;
      map.getCanvas().style.cursor = "pointer";
      const state = stateByGeo(name);
      if (state) setHoveredState(state);
      if (map.getLayer("state-hot")) {
        map.setFilter("state-hot", ["==", ["get", "NAME_1"], name]);
      }
    });
    map.on("mouseleave", "india-fill", () => {
      map.getCanvas().style.cursor = "";
      setHoveredState(null);
      const keep = selectedStateRef.current?.geoName ?? "";
      if (map.getLayer("state-hot")) {
        map.setFilter("state-hot", ["==", ["get", "NAME_1"], keep]);
      }
    });
    map.on("click", "india-fill", (event) => {
      const name = event.features?.[0]?.properties?.NAME_1 as string | undefined;
      if (!name) return;
      const state = stateByGeo(name);
      if (!state) return;
      if (selectedStateRef.current?.id === state.id) {
        setSelectedState(null);
        setSelectedPlant(null);
        fitCountry(map);
        return;
      }
      setSelectedState(state);
      setSelectedPlant(null);
      flyToState(map, state);
    });
    map.on("click", (event) => {
      const hits = map.queryRenderedFeatures(event.point, { layers: ["india-fill"] });
      if (hits.length) return;
      if (!selectedRef.current && !selectedStateRef.current) return;
      setSelectedPlant(null);
      setSelectedState(null);
      fitCountry(map);
    });

    let refitTimer: ReturnType<typeof setTimeout> | undefined;
    const resize = () => {
      map.resize();
      if (selectedStateRef.current) return;
      if (refitTimer) clearTimeout(refitTimer);
      refitTimer = setTimeout(() => {
        if (!selectedStateRef.current) fitCountry(map);
      }, 140);
    };
    window.addEventListener("resize", resize);
    const observer = new ResizeObserver(resize);
    observer.observe(rootRef.current);
    requestAnimationFrame(resize);
    mapRef.current = map;
    return () => {
      if (refitTimer) clearTimeout(refitTimer);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("grid-lines")) return;
    map.setLayoutProperty("grid-lines", "visibility", showGrid ? "visible" : "none");
  }, [showGrid]);

  const paintMarks = useCallback(() => {
    const hotId = selectedRef.current?.id ?? hoveredRef.current?.id ?? null;
    for (const marker of markersRef.current) {
      const el = marker.getElement();
      const id = el.dataset.id ?? "";
      const hot = id === hotId;
      el.classList.toggle("power-mark-hot", hot);
      el.style.zIndex = hot ? "24" : "12";
    }
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const marker of markersRef.current) marker.remove();
    markersRef.current = [];
    visible.forEach((plant, index) => {
      const el = document.createElement("button");
      el.type = "button";
      const size = markerRadiusMw(plant.capacityMw);
      const constructing = plant.status !== "operating";
      el.className = constructing ? "power-mark power-mark-build" : "power-mark";
      el.dataset.id = plant.id;
      el.style.setProperty("--dot", fuelColor(plant.fuel));
      el.style.setProperty("--size", `${size}px`);
      el.style.setProperty("--pop-delay", `${Math.min(index * 0.015, 1)}s`);
      el.title = `${plant.name} · ${plant.capacityMw} MW`;
      el.addEventListener("mouseenter", () => {
        hoveredRef.current = plant;
        setHovered(plant);
        paintMarks();
      });
      el.addEventListener("mouseleave", () => {
        if (hoveredRef.current?.id === plant.id) hoveredRef.current = null;
        setHovered((current) => (current?.id === plant.id ? null : current));
        paintMarks();
      });
      el.addEventListener("click", (click) => {
        click.stopPropagation();
        if (selectedRef.current?.id === plant.id) {
          setSelectedPlant(null);
          return;
        }
        setSelectedPlant(plant);
        const host = stateForPlant(plant);
        if (host) setSelectedState(host);
        flyToPlant(map, plant);
      });
      const marker = new Marker({ element: el, anchor: "center" }).setLngLat([plant.lon, plant.lat]).addTo(map);
      markersRef.current.push(marker);
    });
    paintMarks();
  }, [visible, paintMarks]);

  useEffect(() => {
    paintMarks();
  }, [selectedPlant, hovered, paintMarks]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("state-hot")) return;
    map.setFilter("state-hot", ["==", ["get", "NAME_1"], selectedState?.geoName ?? ""]);
  }, [selectedState]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 800px)");
    const apply = (refit: boolean) => {
      const mobile = mq.matches;
      setCompactUi(mobile);
      const map = mapRef.current;
      if (!map) return;
      map.setMinZoom(indiaMinZoom(mobile));
      if (refit && !selectedStateRef.current) fitCountry(map);
    };
    apply(false);
    const onChange = () => apply(true);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  function showCountry() {
    setSelectedState(null);
    setSelectedPlant(null);
    const map = mapRef.current;
    if (map) fitCountry(map);
  }

  function isolateFuel(id: PowerFuel) {
    setEnabledFuels(
      Object.fromEntries(FUEL_DEFS.map((row) => [row.id, row.id === id])) as Record<PowerFuel, boolean>,
    );
  }

  const plantFocus = selectedPlant ?? hovered;
  const panelSources = selectedPlant?.sources ?? META.sources;

  return (
    <>
      <div className="map-stage">
        <header className="map-head">
          <div className="map-head-top">
            <p className="map-kicker">Power & grid · {META.span}</p>
            <h1>India power plant atlas</h1>
            <em className="map-tools-count">
              {visible.length} plants · {stats.operatingGw} GW operating (visible)
            </em>
          </div>
        </header>
        <div className="map-tools">
          <div className="map-tools-row">
            <div className="map-filters">
              <button type="button" className={!selectedState && !selectedPlant ? "on" : ""} onClick={showCountry}>
                All India
              </button>
              <button
                type="button"
                className={fuelsAllOn ? "on" : ""}
                onClick={() =>
                  setEnabledFuels(
                    Object.fromEntries(FUEL_DEFS.map((row) => [row.id, true])) as Record<PowerFuel, boolean>,
                  )
                }
              >
                All fuels
              </button>
              {FUEL_DEFS.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={!fuelsAllOn && enabledFuels[row.id] ? "on" : ""}
                  onClick={() => isolateFuel(row.id)}
                >
                  <i className="swatch" style={{ background: row.color }} />
                  {row.label}
                </button>
              ))}
            </div>
          </div>
          <div className="map-tools-row">
            <div className="map-filters">
              {STATUSES.map((status) => (
                <button
                  key={status}
                  type="button"
                  className={enabledStatus[status] ? "on" : ""}
                  onClick={() => setEnabledStatus((c) => ({ ...c, [status]: !c[status] }))}
                >
                  {STATUS_LABEL[status]}
                </button>
              ))}
              <button type="button" className={showGrid ? "on" : ""} onClick={() => setShowGrid((v) => !v)}>
                Grid lines
              </button>
            </div>
          </div>
        </div>
        <div className="map-shell state-shell-open" id="map" data-atlas="power">
          <div className="map-canvas">
            <div
              ref={rootRef}
              className="power-map"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            />
            {mapError ? <p className="map-error">{mapError}</p> : null}
            {plantFocus && !selectedPlant ? (
              <p className="map-tip">
                {plantFocus.name} · {plantFocus.capacityMw} MW · {fuelLabel(plantFocus.fuel)}
              </p>
            ) : hoveredState && hoveredState.id !== selectedState?.id ? (
              <p className="map-tip">{hoveredState.name}</p>
            ) : null}
            {selectedPlant && !compactUi ? (
              <article className="map-card" data-locked="true">
                <div className="map-strip-head">
                  <div>
                    <p className="map-kicker">
                      {fuelLabel(selectedPlant.fuel)} · {STATUS_LABEL[selectedPlant.status]}
                    </p>
                    <h2>{selectedPlant.name}</h2>
                  </div>
                  <button type="button" className="card-close" onClick={() => setSelectedPlant(null)}>
                    Close
                  </button>
                </div>
                <div className="card-meta">
                  <span>{selectedPlant.capacityMw} MW</span>
                  {selectedPlant.operator ? <span>{selectedPlant.operator}</span> : null}
                </div>
              </article>
            ) : null}
          </div>
          <article className="state-panel">
            <div className="state-panel-head">
              <div>
                <p className="map-kicker">
                  {selectedPlant
                    ? fuelLabel(selectedPlant.fuel)
                    : selectedState
                      ? selectedState.region.replace("-", " ")
                      : "Republic"}
                </p>
                <h2>{selectedPlant?.name ?? (selectedState ? selectedState.name : "India")}</h2>
              </div>
              {selectedPlant ? (
                <button type="button" className="card-close" onClick={() => setSelectedPlant(null)}>
                  Close
                </button>
              ) : selectedState ? (
                <button type="button" className="card-close" onClick={showCountry}>
                  All India
                </button>
              ) : null}
            </div>
            <div className="state-panel-body">
              {selectedPlant ? (
                <>
                  <p className="map-card-summary power-panel-copy">
                    {selectedPlant.summary ??
                      `${selectedPlant.name} — ${selectedPlant.capacityMw} MW ${fuelLabel(selectedPlant.fuel)} station.`}
                  </p>
                  <dl className="power-facts">
                    <div>
                      <dt>Capacity</dt>
                      <dd>{selectedPlant.capacityMw} MW</dd>
                    </div>
                    <div>
                      <dt>Status</dt>
                      <dd>{STATUS_LABEL[selectedPlant.status]}</dd>
                    </div>
                    {selectedPlant.commissionedYear ? (
                      <div>
                        <dt>Commissioned</dt>
                        <dd>{selectedPlant.commissionedYear}</dd>
                      </div>
                    ) : null}
                    {selectedPlant.states.length ? (
                      <div>
                        <dt>State</dt>
                        <dd>
                          {selectedPlant.states
                            .map((id) => stateById(id)?.name ?? id)
                            .filter(Boolean)
                            .join(", ")}
                        </dd>
                      </div>
                    ) : null}
                    {selectedPlant.operator ? (
                      <div>
                        <dt>Operator</dt>
                        <dd>{selectedPlant.operator}</dd>
                      </div>
                    ) : null}
                  </dl>
                </>
              ) : selectedState && stateSummary ? (
                <>
                  <p className="spark-figure">{stateSummary.operatingMw.toLocaleString()} MW operating</p>
                  <p className="map-card-summary power-panel-copy">
                    {stateSummary.constructionMw > 0
                      ? `${stateSummary.constructionMw.toLocaleString()} MW under construction or announced in this registry. `
                      : ""}
                    {stateSummary.coalShareOperating != null
                      ? `Coal share of operating capacity: ${(stateSummary.coalShareOperating * 100).toFixed(0)}%.`
                      : ""}
                  </p>
                  <ul className="power-mix">
                    {Object.entries(stateSummary.byFuelOperating)
                      .sort((a, b) => b[1] - a[1])
                      .map(([fuel, mw]) => (
                        <li key={fuel}>
                          <i className="swatch" style={{ background: fuelColor(fuel as PowerFuel) }} />
                          <b>{mw.toLocaleString()}</b> MW {fuelLabel(fuel as PowerFuel)}
                        </li>
                      ))}
                  </ul>
                </>
              ) : (
                <>
                  <p className="spark-figure">{META.operatingGw ?? stats.operatingGw} GW operating (registry)</p>
                  <p className="map-card-summary power-panel-copy">{META.attribution}</p>
                  <p className="power-grid-note">{META.transmissionNote}</p>
                </>
              )}
              <ul className="map-card-sources">
                {panelSources.map((source) => (
                  <li key={source.url} className="map-card-source">
                    <a className="map-card-source-link" href={source.url} target="_blank" rel="noreferrer">
                      {source.title} →
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        </div>
      </div>
      {!compactUi ? (
        <section className="years power-years" id="years">
          <header>
            <p className="map-kicker">Registry</p>
            <h2>What this atlas is</h2>
          </header>
          <p>{META.comparability}</p>
          <p>{META.transmissionNote}</p>
        </section>
      ) : null}
    </>
  );
}