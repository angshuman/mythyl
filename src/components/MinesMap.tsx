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
  ACCIDENT_RED,
  ACCIDENT_YEAR_MAX,
  CHART_MAX,
  CHART_MIN,
  META,
  MINERAL_DEFS,
  MINERAL_GROUPS,
  MINES,
  SAFETY_STATE,
  STATUS_LABEL,
  accidentEvents,
  atlasStats,
  atYear,
  compareFatalitySeries,
  deathTimelinePoints,
  employmentPoints,
  fatalitySources,
  formatDeaths,
  formatOutput,
  formatThousands,
  hasAccidents,
  latest,
  latestEmployment,
  latestOutput,
  mineralColor,
  mineralGroup,
  mineralLabel,
  mineAccidents,
  outputUnit,
  primaryFatalitySeries,
  productionPoints,
  sectorFromMinerals,
  type MineAccidentEvent,
  type MineMineralCategory,
  type MineRecord,
  type MineralGroup,
} from "@/lib/mines";
import { INDIA_BOUNDS, INDIA_CENTER, INDIA_FIT_PADDING } from "@/lib/geo";
import { stateByGeo, stateById, type IndianState } from "@/lib/states";
import { SeriesChart, type ChartMark } from "./SeriesChart";
import { MinesTimeline } from "./MinesTimeline";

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
      ? { top: 16, bottom: 28, left: 16, right: 16 }
      : { top: 28, bottom: 28, left: 28, right: 28 },
  });
}

function stateForMine(mine: MineRecord): IndianState | undefined {
  const id = mine.states[0];
  return id ? stateById(id) : undefined;
}

function mineInState(mine: MineRecord, state: IndianState | null): boolean {
  if (!state) return true;
  return mine.states.includes(state.id);
}

function accidentMarks(mine: MineRecord | null): ChartMark[] {
  const rows = mine ? mineAccidents(mine) : [];
  return rows.map((row) => ({
    year: row.year,
    label: row.deaths != null ? String(row.deaths) : "·",
    summary: row.summary,
    color: ACCIDENT_RED,
  }));
}

function flyToMine(map: MapLibreMap, mine: MineRecord) {
  const quiet = prefersQuietMotion();
  map.easeTo({
    center: [mine.place.longitude, mine.place.latitude],
    zoom: Math.max(map.getZoom(), 5.8),
    duration: quiet ? 0 : 700,
    padding: quiet
      ? { top: 16, bottom: 88, left: 16, right: 16 }
      : { top: 28, bottom: 140, left: 28, right: 28 },
  });
}

export function MinesMap() {
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const [enabledGroups, setEnabledGroups] = useState<Record<MineralGroup, boolean>>(
    Object.fromEntries(MINERAL_GROUPS.map((row) => [row.id, true])) as Record<MineralGroup, boolean>,
  );
  const [enabledMinerals, setEnabledMinerals] = useState<Record<MineMineralCategory, boolean>>(
    Object.fromEntries(MINERAL_DEFS.map((row) => [row.id, true])) as Record<MineMineralCategory, boolean>,
  );
  const [selectedMine, setSelectedMine] = useState<MineRecord | null>(null);
  const selectedRef = useRef<MineRecord | null>(null);
  selectedRef.current = selectedMine;
  const [selectedState, setSelectedState] = useState<IndianState | null>(null);
  const selectedStateRef = useRef<IndianState | null>(null);
  selectedStateRef.current = selectedState;
  const [hovered, setHovered] = useState<MineRecord | null>(null);
  const [hoveredState, setHoveredState] = useState<IndianState | null>(null);
  const [selectedAccident, setSelectedAccident] = useState<MineAccidentEvent | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [compactUi, setCompactUi] = useState(false);
  const hoveredRef = useRef<MineRecord | null>(null);
  hoveredRef.current = hovered;

  const groupsAllOn = MINERAL_GROUPS.every((row) => enabledGroups[row.id]);
  const mineralsAllOn = MINERAL_DEFS.every((row) => enabledMinerals[row.id]);

  const visible = useMemo(() => {
    return MINES.filter((mine) => {
      if (!mineInState(mine, selectedState)) return false;
      if (!enabledMinerals[mine.mineral]) return false;
      return enabledGroups[mineralGroup(mine.mineral)];
    });
  }, [enabledGroups, enabledMinerals, selectedState]);

  const activeMinerals = MINERAL_DEFS.filter(
    (row) => enabledMinerals[row.id] && enabledGroups[row.group],
  ).map((row) => row.id);
  const fatalitySector = selectedMine
    ? selectedMine.mineral === "coal"
      ? "coal"
      : "non_coal"
    : sectorFromMinerals(activeMinerals);

  const year =
    latest(productionPoints(selectedMine))?.year ??
    latest(deathTimelinePoints(selectedMine, selectedState?.id ?? null, visible, fatalitySector))?.year ??
    CHART_MAX;

  const visibleAccidents = useMemo(() => accidentEvents(visible), [visible]);
  const stats = useMemo(() => atlasStats(visible), [visible]);
  const roster = useMemo(
    () =>
      MINERAL_DEFS.map((row) => ({
        ...row,
        mines: visible.filter((mine) => mine.mineral === row.id),
      })).filter((row) => row.mines.length > 0),
    [visible],
  );

  useEffect(() => {
    if (selectedAccident && !visibleAccidents.some((row) => row.id === selectedAccident.id)) {
      setSelectedAccident(null);
    }
  }, [selectedAccident, visibleAccidents]);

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
            {
              id: "state-labels",
              type: "symbol",
              source: "india",
              minzoom: 5.6,
              layout: {
                "text-field": ["get", "NAME_1"],
                "text-font": ["Noto Sans Regular"],
                "text-size": 11,
                "text-padding": 12,
                "text-max-width": 8,
                "text-optional": true,
              },
              paint: {
                "text-color": "#c9d4e4",
                "text-halo-color": "#0c0e12",
                "text-halo-width": 1.1,
                "text-opacity": 0.7,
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
        setSelectedMine(null);
        setSelectedAccident(null);
        fitCountry(map);
        return;
      }
      setSelectedState(state);
      setSelectedMine(null);
      setSelectedAccident(null);
      flyToState(map, state);
    });
    map.on("click", (event) => {
      const hits = map.queryRenderedFeatures(event.point, { layers: ["india-fill"] });
      if (hits.length) return;
      if (!selectedRef.current && !selectedStateRef.current) return;
      setSelectedMine(null);
      setSelectedState(null);
      setSelectedAccident(null);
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

  const paintMarks = useCallback(() => {
    const hotId = selectedRef.current?.id ?? hoveredRef.current?.id ?? null;
    for (const marker of markersRef.current) {
      const el = marker.getElement();
      const id = el.dataset.id ?? "";
      const hot = id === hotId;
      el.classList.toggle("mine-mark-hot", hot);
      el.style.zIndex = hot ? "24" : el.classList.contains("mine-mark-accident") ? "16" : "12";
    }
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const marker of markersRef.current) marker.remove();
    markersRef.current = [];
    visible.forEach((mine, index) => {
      const el = document.createElement("button");
      el.type = "button";
      const tragic = hasAccidents(mine);
      el.className = tragic ? "mine-mark mine-mark-accident" : "mine-mark";
      el.dataset.id = mine.id;
      if (tragic && mineAccidents(mine).some((row) => row.year === ACCIDENT_YEAR_MAX)) {
        el.dataset.pulse = "true";
      }
      el.style.setProperty("--dot", tragic ? ACCIDENT_RED : mineralColor(mine.mineral));
      el.style.setProperty("--pop-delay", `${Math.min(index * 0.02, 1.2)}s`);
      el.title = tragic ? `${mine.name} · named accident` : mine.name;
      el.addEventListener("mouseenter", () => {
        hoveredRef.current = mine;
        setHovered(mine);
        paintMarks();
      });
      el.addEventListener("mouseleave", () => {
        if (hoveredRef.current?.id === mine.id) hoveredRef.current = null;
        setHovered((current) => (current?.id === mine.id ? null : current));
        paintMarks();
      });
      el.addEventListener("click", (click) => {
        click.stopPropagation();
        if (selectedRef.current?.id === mine.id) {
          setSelectedMine(null);
          setSelectedAccident(null);
          return;
        }
        setSelectedMine(mine);
        setSelectedAccident(null);
        const host = stateForMine(mine);
        if (host) setSelectedState(host);
        flyToMine(map, mine);
      });
      const marker = new Marker({ element: el, anchor: "center" })
        .setLngLat([mine.place.longitude, mine.place.latitude])
        .addTo(map);
      markersRef.current.push(marker);
    });
    paintMarks();
  }, [visible, paintMarks]);

  useEffect(() => {
    paintMarks();
  }, [selectedMine, hovered, paintMarks]);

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
    setSelectedMine(null);
    setSelectedAccident(null);
    const map = mapRef.current;
    if (map) fitCountry(map);
  }

  function isolateMineral(id: MineMineralCategory) {
    setEnabledMinerals(
      Object.fromEntries(MINERAL_DEFS.map((row) => [row.id, row.id === id])) as Record<
        MineMineralCategory,
        boolean
      >,
    );
    setEnabledGroups(
      Object.fromEntries(MINERAL_GROUPS.map((row) => [row.id, true])) as Record<MineralGroup, boolean>,
    );
  }

  const mineFocus = selectedMine ?? hovered;
  const mineralId = mineFocus?.mineral ?? null;
  const stateId = selectedState?.id ?? null;
  const prodPoints = productionPoints(selectedMine);
  const empPoints = employmentPoints(selectedMine);
  const deathPoints = selectedMine
    ? deathTimelinePoints(selectedMine, stateId, visible, fatalitySector)
    : primaryFatalitySeries(null, stateId, fatalitySector);
  const compareDeaths = selectedMine ? [] : compareFatalitySeries(null, stateId, fatalitySector);
  const mineOutput = selectedMine ? latestOutput(selectedMine) : null;
  const mineJobs = selectedMine ? latestEmployment(selectedMine) : null;
  const deathNow = atYear(deathPoints, year) ?? latest(deathPoints);
  const compareNow = atYear(compareDeaths, year) ?? latest(compareDeaths);
  const dgmsState = Boolean(
    stateId && SAFETY_STATE.rows.some((row) => row.stateId === stateId || (stateId === "andhra-pradesh" && row.stateId === "telangana")),
  );
  const sectorLabel =
    fatalitySector === "coal" ? "coal" : fatalitySector === "non_coal" ? "non-coal" : "coal";
  const deathScope = selectedMine?.accidents?.length
    ? "named pit accidents"
    : dgmsState
      ? `${sectorLabel} fatalities (DGMS)`
      : stateId
        ? "named pit accidents"
        : `${sectorLabel} fatalities (DGMS)`;
  const compareLabel = fatalitySector === "all" && !selectedMine ? "non-coal fatalities (DGMS)" : undefined;
  const safetySources = fatalitySources(selectedMine, stateId, fatalitySector);
  const prodUnit = outputUnit(selectedMine);
  const chartHeight = compactUi ? 72 : 96;
  const deathFrom = deathPoints.length ? deathPoints[0].year : CHART_MIN;
  const deathTo = deathPoints.length ? deathPoints[deathPoints.length - 1].year : CHART_MAX;
  const panelSources = selectedMine?.sources ?? [...META.sources, ...safetySources.filter((source) => !META.sources.some((row) => row.url === source.url))];

  function openMine(mine: MineRecord) {
    setSelectedMine(mine);
    setSelectedAccident(null);
    const host = stateForMine(mine);
    if (host) setSelectedState(host);
    const map = mapRef.current;
    if (map) flyToMine(map, mine);
  }

  return (
    <>
      <div className="map-stage">
        <header className="map-head">
          <div className="map-head-top">
            <p className="map-kicker">Mining · {META.span}</p>
            <h1>Mines in India</h1>
            <em className="map-tools-count">{visible.length} sites</em>
          </div>
        </header>
        <div className="map-tools">
          <div className="map-tools-row">
            <div className="map-filters">
              <button type="button" className={!selectedState && !selectedMine ? "on" : ""} onClick={showCountry}>
                All India
              </button>
              <button
                type="button"
                className={groupsAllOn ? "on" : ""}
                onClick={() =>
                  setEnabledGroups(
                    Object.fromEntries(MINERAL_GROUPS.map((row) => [row.id, true])) as Record<MineralGroup, boolean>,
                  )
                }
              >
                All sectors
              </button>
              {MINERAL_GROUPS.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={!groupsAllOn && enabledGroups[row.id] ? "on" : ""}
                  onClick={() => {
                    setEnabledGroups({
                      ...Object.fromEntries(MINERAL_GROUPS.map((item) => [item.id, false])),
                      [row.id]: true,
                    } as Record<MineralGroup, boolean>);
                    setEnabledMinerals(
                      Object.fromEntries(MINERAL_DEFS.map((item) => [item.id, true])) as Record<
                        MineMineralCategory,
                        boolean
                      >,
                    );
                  }}
                >
                  <i className="swatch" style={{ background: row.color }} />
                  {row.label}
                </button>
              ))}
            </div>
          </div>
          <div className="map-tools-row">
            <div className={mineralsAllOn ? "map-filters map-legend mine-legend-all" : "map-filters map-legend"}>
              <button
                type="button"
                className={mineralsAllOn ? "on" : ""}
                onClick={() =>
                  setEnabledMinerals(
                    Object.fromEntries(MINERAL_DEFS.map((row) => [row.id, true])) as Record<
                      MineMineralCategory,
                      boolean
                    >,
                  )
                }
              >
                All minerals
              </button>
              {MINERAL_DEFS.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={!mineralsAllOn && enabledMinerals[row.id] ? "on" : ""}
                  onClick={() => isolateMineral(row.id)}
                >
                  <i className="swatch" style={{ background: row.color }} />
                  {row.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="map-shell state-shell-open" id="map" data-atlas="mines">
          <div className="map-canvas">
            <div
              ref={rootRef}
              className="mines-map"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            />
            {mapError ? <p className="map-error">{mapError}</p> : null}
            {mineFocus && !selectedMine ? (
              <p className="map-tip">
                {mineFocus.name} · {mineralId ? mineralLabel(mineralId) : ""}
              </p>
            ) : hoveredState && hoveredState.id !== selectedState?.id ? (
              <p className="map-tip">{hoveredState.name}</p>
            ) : null}
            {selectedMine ? (
              <article className="map-card" data-locked="true">
                <div className="map-strip-head">
                  <div>
                    <p className="map-kicker">
                      {mineralLabel(selectedMine.mineral)}
                    </p>
                    <h2>{selectedMine.name}</h2>
                  </div>
                  <button
                    type="button"
                    className="card-close"
                    onClick={() => {
                      setSelectedMine(null);
                      setSelectedAccident(null);
                    }}
                  >
                    Close
                  </button>
                </div>
                <div className="card-meta">
                  <span>{STATUS_LABEL[selectedMine.status]}</span>
                  {selectedMine.operator ? <span>{selectedMine.operator}</span> : null}
                </div>
              </article>
            ) : null}
          </div>
          <article className="state-panel">
            <div className="state-panel-head">
              <div>
                <p className="map-kicker">
                  {selectedMine
                    ? mineralLabel(selectedMine.mineral)
                    : selectedState
                      ? selectedState.region.replace("-", " ")
                      : "Republic"}
                </p>
                <h2>{selectedMine?.name ?? (selectedState ? selectedState.name : "India")}</h2>
              </div>
              {selectedMine ? (
                <button
                  type="button"
                  className="card-close"
                  onClick={() => {
                    setSelectedMine(null);
                    setSelectedAccident(null);
                  }}
                >
                  Close
                </button>
              ) : selectedState ? (
                <button type="button" className="card-close" onClick={showCountry}>
                  All India
                </button>
              ) : null}
            </div>
            <div className="state-panel-body">
              {selectedMine ? (
                <>
                  <div className="card-meta">
                    <span>{STATUS_LABEL[selectedMine.status]}</span>
                    {selectedMine.operator ? <span>{selectedMine.operator}</span> : null}
                    <span>{selectedMine.place.label}</span>
                    {selectedState ? <span>{selectedState.name}</span> : null}
                  </div>
                  <p className="spark-figure">
                    {mineOutput
                      ? `${formatOutput(mineOutput.value, mineOutput.unit)} · ${mineOutput.year}`
                      : mineJobs
                        ? `${formatThousands(mineJobs.value)} employed · ${mineJobs.year}`
                        : deathNow
                          ? `${formatDeaths(deathNow.value)} · ${deathNow.year}`
                          : `${mineralLabel(selectedMine.mineral)} · ${STATUS_LABEL[selectedMine.status].toLowerCase()}`}
                  </p>
                  <p className="map-card-summary mine-panel-copy">{selectedMine.summary}</p>
                  {mineOutput ? (
                    <p className="mine-series-note">
                      Output {formatOutput(mineOutput.value, mineOutput.unit)}
                      {mineOutput.periodLabel ? ` · ${mineOutput.periodLabel}` : ` · ${mineOutput.year}`}
                    </p>
                  ) : null}
                  {mineJobs ? (
                    <p className="mine-series-note">
                      Employment {formatThousands(mineJobs.value)}
                      {mineJobs.note ? ` · ${mineJobs.note}` : ` · ${mineJobs.year}`}
                    </p>
                  ) : null}
                  {prodPoints.length > 1 ? (
                    <SeriesChart
                      points={prodPoints}
                      highlightYear={year}
                      fromYear={CHART_MIN}
                      toYear={CHART_MAX}
                      color={mineralColor(selectedMine.mineral)}
                      yFormat={(v) => formatOutput(v, prodUnit)}
                      readoutFormat={(v) => formatOutput(v, prodUnit)}
                      yLabel="Production"
                      height={chartHeight}
                      listEvents={false}
                    />
                  ) : null}
                  {empPoints.length > 1 ? (
                    <SeriesChart
                      points={empPoints}
                      highlightYear={year}
                      fromYear={CHART_MIN}
                      toYear={CHART_MAX}
                      color="#7eb8a0"
                      yFormat={formatThousands}
                      readoutFormat={formatThousands}
                      yLabel="Employment"
                      height={chartHeight}
                      listEvents={false}
                    />
                  ) : null}
                  {mineAccidents(selectedMine).length > 0 ? (
                    <ol className="mine-accidents">
                      {mineAccidents(selectedMine).map((row) => (
                        <li key={`${row.year}-${row.summary.slice(0, 24)}`}>
                          <span>
                            {row.year}
                            {row.month ? `-${String(row.month).padStart(2, "0")}` : ""}
                          </span>
                          <span>
                            {row.deaths != null ? `${row.deaths} dead` : "—"}
                            {row.injured != null ? ` · ${row.injured} injured` : ""}
                          </span>
                          <p>{row.summary}</p>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                  {deathPoints.length > 0 ? (
                    <SeriesChart
                      points={deathPoints}
                      marks={accidentMarks(selectedMine)}
                      highlightYear={year}
                      fromYear={deathFrom}
                      toYear={deathTo}
                      color={ACCIDENT_RED}
                      yFormat={(v) => String(v)}
                      readoutFormat={formatDeaths}
                      yLabel={`Fatalities · ${deathScope}`}
                      height={chartHeight}
                      listEvents={false}
                    />
                  ) : null}
                  <p className="mine-series-note">
                    {stats.sites} named {stats.sites === 1 ? "site" : "sites"}
                    {selectedState ? ` in ${selectedState.name}` : ""} · atlas register, not the DGMS universe
                  </p>
                </>
              ) : (
                <>
                  <div className="card-meta">
                    <span>
                      {stats.sites} {stats.sites === 1 ? "site" : "sites"}
                    </span>
                    {selectedState ? null : (
                      <span>
                        {stats.states} {stats.states === 1 ? "state" : "states"}
                      </span>
                    )}
                    {stats.byMineral.map((row) => (
                      <span key={row.id}>
                        {row.label} {row.count}
                      </span>
                    ))}
                    {stats.byStatus.map((row) => (
                      <span key={row.id}>
                        {row.label} {row.count}
                      </span>
                    ))}
                    {stats.accidents > 0 ? (
                      <span>
                        {stats.accidents} named {stats.accidents === 1 ? "accident" : "accidents"}
                        {stats.accidentDeaths ? ` · ${formatDeaths(stats.accidentDeaths)}` : ""}
                      </span>
                    ) : (
                      <span>no named pit accidents</span>
                    )}
                    {deathNow ? (
                      <span>
                        {formatDeaths(deathNow.value)} · {deathNow.year} ({deathScope})
                      </span>
                    ) : null}
                    {compareNow && compareLabel ? (
                      <span>
                        {formatDeaths(compareNow.value)} · {compareNow.year} ({compareLabel})
                      </span>
                    ) : null}
                  </div>
                  <p className="spark-figure">
                    {stats.sites} named {stats.sites === 1 ? "site" : "sites"}
                    {selectedState ? ` in ${selectedState.name}` : ""}
                  </p>
                  <ul className="mine-mix">
                    {stats.byMineral.map((row) => (
                      <li key={row.id}>
                        <i className="swatch" style={{ background: row.color }} />
                        <span>{row.label}</span>
                        <b>{row.count}</b>
                      </li>
                    ))}
                  </ul>
                  {stats.outputs.length > 0 ? (
                    <ul className="mine-output-list">
                      {stats.outputs.map((row) => (
                        <li key={row.mine.id}>
                          <button type="button" onClick={() => openMine(row.mine)}>
                            {row.mine.name}
                          </button>
                          <span>
                            {formatOutput(row.value, row.unit)}
                            {row.periodLabel ? ` · ${row.periodLabel}` : ` · ${row.year}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mine-series-note">
                      No sourced production series on these named sites.
                    </p>
                  )}
                  {stats.employment.length > 0 ? (
                    <ul className="mine-output-list">
                      {stats.employment.map((row) => (
                        <li key={row.mine.id}>
                          <button type="button" onClick={() => openMine(row.mine)}>
                            {row.mine.name}
                          </button>
                          <span>
                            {formatThousands(row.value)} employed
                            {row.note ? ` · ${row.note}` : ` · ${row.year}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mine-series-note">No sourced employment series on these named sites.</p>
                  )}
                  {deathPoints.length > 0 ? (
                    <SeriesChart
                      points={deathPoints}
                      compare={compareDeaths.length ? compareDeaths : undefined}
                      compareLabel={compareLabel}
                      marks={selectedMine ? accidentMarks(selectedMine) : []}
                      highlightYear={year}
                      fromYear={Math.min(deathFrom, compareDeaths[0]?.year ?? deathFrom)}
                      toYear={Math.max(deathTo, compareDeaths[compareDeaths.length - 1]?.year ?? deathTo)}
                      color={ACCIDENT_RED}
                      compareColor="#c9a227"
                      yFormat={(v) => String(v)}
                      readoutFormat={formatDeaths}
                      yLabel={
                        compareLabel
                          ? "Fatalities · DGMS coal, with non-coal for comparison"
                          : `Fatalities · ${deathScope}`
                      }
                      height={chartHeight}
                      listEvents={false}
                    />
                  ) : null}
                  {selectedState?.id === "andhra-pradesh" ? (
                    <p className="mine-series-note">
                      DGMS tables keep Telangana separate. This atlas draws one Andhra Pradesh polygon, so the
                      fatality chart adds the Telangana rows to residual Andhra Pradesh.
                    </p>
                  ) : null}
                  <p className="mine-series-note">
                    DGMS calendar-year fatalities. Coal and non-coal stay separate. Named pit accidents are not
                    added to these returns.
                  </p>
                  {visible.length === 0 ? (
                    <p className="mine-series-note">No named sites match these filters.</p>
                  ) : null}
                  <div className="mine-roster">
                    {roster.map((group) => (
                      <div className="mine-roster-group" key={group.id}>
                        <p>
                          <i className="swatch" style={{ background: group.color }} />
                          {group.label} · {group.mines.length}
                        </p>
                        <ul>
                          {group.mines.map((mine) => (
                            <li key={mine.id}>
                              <button type="button" onClick={() => openMine(mine)}>
                                {mine.name}
                                <span>
                                  {STATUS_LABEL[mine.status]}
                                  {hasAccidents(mine) ? " · accident" : ""}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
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
      <MinesTimeline
        events={visibleAccidents}
        selected={selectedAccident}
        mineId={selectedMine?.id ?? null}
        onSelect={(event) => {
          const mine = event.mine;
          setSelectedAccident(event);
          setSelectedMine(mine);
          const host = stateForMine(mine);
          if (host) setSelectedState(host);
          const map = mapRef.current;
          if (map) flyToMine(map, mine);
        }}
        onClose={() => setSelectedAccident(null)}
      />
    </>
  );
}