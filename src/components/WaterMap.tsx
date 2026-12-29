"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AttributionControl,
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
  type ExpressionSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

if (typeof window !== "undefined") {
  setWorkerUrl(`${window.location.origin}/maplibre/maplibre-gl-worker.mjs`);
}

import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  META,
  NATIONAL,
  UNITS,
  colorForMetric,
  companionFor,
  formatBcm,
  formatStage,
  metricValue,
  ranked,
  unitByGeo,
  unitById,
  type WaterMetric,
  type WaterUnit,
} from "@/lib/water";
import { INDIA_BOUNDS, INDIA_CENTER, INDIA_FIT_PADDING } from "@/lib/geo";
import { SeriesChart } from "./SeriesChart";

const METRICS: { id: WaterMetric; label: string }[] = [
  { id: "stage", label: "Stage" },
  { id: "extraction", label: "Extraction" },
  { id: "extractable", label: "Extractable" },
];

function prefersQuietMotion(): boolean {
  return window.matchMedia("(max-width: 800px), (prefers-reduced-motion: reduce)").matches;
}

function isMobileViewport(): boolean {
  return window.matchMedia("(max-width: 800px)").matches;
}

function indiaFitPadding(mobile = isMobileViewport()) {
  if (mobile) return { top: 58, bottom: 88, left: 20, right: 20 };
  return INDIA_FIT_PADDING;
}

function indiaMinZoom(mobile = isMobileViewport()) {
  return mobile ? 2.75 : 3.4;
}

function fitCountry(map: MapLibreMap) {
  if (!map.loaded()) return;
  map.fitBounds(INDIA_BOUNDS, {
    padding: indiaFitPadding(),
    duration: 0,
    maxZoom: 5.2,
  });
}

function fillExpression(metric: WaterMetric): ExpressionSpecification {
  const pairs: string[] = [];
  for (const unit of UNITS) {
    const color = colorForMetric(unit, metric);
    for (const geo of unit.geoNames) pairs.push(geo, color);
  }
  return ["match", ["get", "NAME_1"], ...pairs, "#1a2428"] as unknown as ExpressionSpecification;
}

function flyToUnit(map: MapLibreMap, unit: WaterUnit) {
  const quiet = prefersQuietMotion();
  map.easeTo({
    center: [unit.center.longitude, unit.center.latitude],
    zoom: Math.max(map.getZoom(), quiet ? 4.7 : 5.4),
    duration: quiet ? 0 : 700,
    padding: quiet
      ? { top: 16, bottom: 220, left: 16, right: 16 }
      : { top: 28, bottom: 28, left: 28, right: 28 },
  });
}

function metricLabel(metric: WaterMetric, unit: WaterUnit): string {
  if (metric === "stage") return formatStage(unit.stagePct);
  return formatBcm(metricValue(unit, metric));
}

export function WaterMap() {
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const selectedRef = useRef<WaterUnit | null>(null);
  const [metric, setMetric] = useState<WaterMetric>("stage");
  const [selected, setSelected] = useState<WaterUnit | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [compactUi, setCompactUi] = useState(false);

  selectedRef.current = selected;

  const showCountry = useCallback(() => {
    setSelected(null);
    const map = mapRef.current;
    if (map) fitCountry(map);
  }, []);

  const openUnit = useCallback((unit: WaterUnit) => {
    const painted = unit.geoNames.length > 0 ? unit : unitById("andhra-pradesh") ?? unit;
    setSelected(unit);
    const map = mapRef.current;
    if (map) flyToUnit(map, painted);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 800px)");
    const apply = (refit: boolean) => {
      const mobile = mq.matches;
      setCompactUi(mobile);
      const map = mapRef.current;
      if (!map) return;
      map.setMinZoom(indiaMinZoom(mobile));
      if (refit && !selectedRef.current) fitCountry(map);
    };
    apply(false);
    const onChange = () => apply(true);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") showCountry();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showCountry]);

  useEffect(() => {
    if (!rootRef.current || mapRef.current) return;
    const map = new MapLibreMap({
      container: rootRef.current,
      cooperativeGestures: true,
      maplibreLogo: false,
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
          { id: "background", type: "background", paint: { "background-color": "#0b1214" } },
          {
            id: "india-fill",
            type: "fill",
            source: "india",
            paint: { "fill-color": fillExpression("stage"), "fill-opacity": 0.94 },
          },
          {
            id: "india-line",
            type: "line",
            source: "india",
            paint: {
              "line-color": "#d5c7a6",
              "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.45, 6, 1.05],
              "line-opacity": 0.55,
            },
          },
          {
            id: "state-hot",
            type: "line",
            source: "india",
            paint: {
              "line-color": "#f2e6cc",
              "line-width": 1.6,
              "line-opacity": 0,
            },
          },
        ],
      },
      center: INDIA_CENTER,
      zoom: 3.6,
      minZoom: indiaMinZoom(),
      maxZoom: 8,
      attributionControl: false,
    });
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new AttributionControl({ compact: true }), "bottom-right");
    mapRef.current = map;

    map.on("load", () => {
      fitCountry(map);
    });
    map.on("mousemove", "india-fill", (event) => {
      const name = event.features?.[0]?.properties?.NAME_1;
      map.getCanvas().style.cursor = "pointer";
      setHover(typeof name === "string" ? name : null);
    });
    map.on("mouseleave", "india-fill", () => {
      map.getCanvas().style.cursor = "";
      setHover(null);
    });
    map.on("click", "india-fill", (event) => {
      const name = event.features?.[0]?.properties?.NAME_1;
      if (typeof name !== "string") return;
      const unit = unitByGeo(name);
      if (unit) openUnit(unit);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [openUnit]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("india-fill")) return;
    map.setPaintProperty("india-fill", "fill-color", fillExpression(metric));
  }, [metric]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("state-hot")) return;
    const names =
      selected?.geoNames.length
        ? selected.geoNames
        : selected?.id === "telangana"
          ? ["Andhra Pradesh"]
          : [];
    map.setFilter("state-hot", names.length ? ["in", ["get", "NAME_1"], ["literal", names]] : ["==", ["get", "NAME_1"], ""]);
    map.setPaintProperty("state-hot", "line-opacity", names.length ? 0.95 : 0);
  }, [selected]);

  const hoverUnit = hover ? unitByGeo(hover) : undefined;
  const panel = selected;
  const companion = panel ? companionFor(panel) : undefined;
  const roster = useMemo(() => ranked(metric), [metric]);
  const stageSeries = NATIONAL.series.map((row) => ({ year: row.year, value: row.stagePct }));

  return (
    <>
      <div className="map-stage">
        <header className="map-head">
          <div className="map-head-top">
            <p className="map-kicker">Groundwater · {META.span}</p>
            <h1>Groundwater in India</h1>
            <em className="map-tools-count">{formatStage(META.national.stagePct)} · India</em>
          </div>
        </header>
        <div className="map-tools">
          <div className="map-tools-row">
            <div className="map-filters">
              <button type="button" className={!selected ? "on" : ""} onClick={showCountry}>
                All India
              </button>
              {METRICS.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={metric === row.id ? "on" : ""}
                  onClick={() => setMetric(row.id)}
                >
                  {row.label}
                </button>
              ))}
            </div>
            {metric === "stage" ? (
              <div className="water-legend" aria-label="Stage of extraction">
                <span>
                  <i style={{ background: "#3d6d78" }} />
                  ≤70% safe
                </span>
                <span>
                  <i style={{ background: "#c4a15a" }} />
                  70–90%
                </span>
                <span>
                  <i style={{ background: "#c47a3a" }} />
                  90–100%
                </span>
                <span>
                  <i style={{ background: "#c45c4a" }} />
                  &gt;100%
                </span>
              </div>
            ) : (
              <div className="water-legend" aria-label="Volume scale">
                <span>
                  <i style={{ background: "#1d3c46" }} />
                  lower
                </span>
                <span>
                  <i style={{ background: "#d7c39a" }} />
                  higher bcm
                </span>
              </div>
            )}
          </div>
        </div>
        <div className="map-shell state-shell-open" id="map" data-atlas="water">
          <div className="map-canvas">
            <div
              ref={rootRef}
              className="water-map"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            />
            {hoverUnit && !compactUi ? (
              <div className="map-card water-hover">
                <p className="map-kicker">{hoverUnit.name}</p>
                <p className="spark-figure">{metricLabel(metric, hoverUnit)}</p>
                <p className="map-card-summary">
                  {CATEGORY_LABEL[hoverUnit.category]} · extraction {formatBcm(hoverUnit.extractionBcm)}
                </p>
              </div>
            ) : null}
          </div>
          <article className="state-panel">
            <div className="state-panel-head">
              <p className="map-kicker">
                {panel ? panel.name : "India"} · CGWB {META.year}
              </p>
              <h2>{panel ? metricLabel(metric, panel) : formatStage(META.national.stagePct)}</h2>
              {panel ? (
                <button type="button" className="card-close" onClick={showCountry}>
                  India
                </button>
              ) : null}
            </div>
            <div className="state-panel-body">
              {panel ? (
                <>
                  <div className="card-meta">
                    <span style={{ color: CATEGORY_COLOR[panel.category] }}>
                      {CATEGORY_LABEL[panel.category]}
                    </span>
                    <span>recharge {formatBcm(panel.rechargeBcm)}</span>
                    <span>extractable {formatBcm(panel.extractableBcm)}</span>
                    <span>extraction {formatBcm(panel.extractionBcm)}</span>
                  </div>
                  <ul className="water-draft">
                    <li>
                      <span>Irrigation</span>
                      <b>{formatBcm(panel.irrigationBcm)}</b>
                    </li>
                    <li>
                      <span>Domestic</span>
                      <b>{formatBcm(panel.domesticBcm)}</b>
                    </li>
                    <li>
                      <span>Industry</span>
                      <b>{formatBcm(panel.industrialBcm)}</b>
                    </li>
                  </ul>
                  {panel.id === "andhra-pradesh" && companion ? (
                    <p className="water-note">
                      The outline is undivided Andhra Pradesh, so the fill uses Andhra Pradesh at{" "}
                      {formatStage(panel.stagePct)}. CGWB reports Telangana separately: stage{" "}
                      {formatStage(companion.stagePct)}, extraction {formatBcm(companion.extractionBcm)},
                      extractable {formatBcm(companion.extractableBcm)}.
                    </p>
                  ) : null}
                  {panel.id === "telangana" ? (
                    <p className="water-note">
                      Telangana has no separate polygon on this outline. The highlighted fill is the undivided
                      Andhra Pradesh shape; the figures on this card are the Telangana return.
                    </p>
                  ) : null}
                  {panel.id === "dnhdd" ? (
                    <p className="water-note">
                      CGWB publishes one return for Dadra and Nagar Haveli and Daman and Diu. Both atlas
                      polygons carry that combined stage of {formatStage(panel.stagePct)}.
                    </p>
                  ) : null}
                  <p className="water-note">
                    Stage is extraction divided by the annual extractable resource. A state average is not
                    the category of every block inside it.
                  </p>
                </>
              ) : (
                <>
                  <div className="card-meta">
                    <span>recharge {formatBcm(META.national.rechargeBcm)}</span>
                    <span>extractable {formatBcm(META.national.extractableBcm)}</span>
                    <span>extraction {formatBcm(META.national.extractionBcm)}</span>
                    <span>irrigation {formatBcm(META.national.irrigationBcm)}</span>
                  </div>
                  <p className="spark-figure">
                    {META.national.overExploited} of {META.national.units} units over-exploited
                  </p>
                  <p className="water-note">
                    Punjab, Rajasthan, and Haryana extract more than their annual extractable resource.
                    Select a state, or a row below.
                  </p>
                  <ol className="water-rank">
                    {roster.map((unit) => (
                      <li key={unit.id}>
                        <button type="button" onClick={() => openUnit(unit)}>
                          <i style={{ background: colorForMetric(unit, metric) }} />
                          <span>{unit.name}</span>
                          <b>{metricLabel(metric, unit)}</b>
                        </button>
                      </li>
                    ))}
                  </ol>
                </>
              )}
              <ul className="map-card-sources">
                {META.sources.map((source) => (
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
      <section className="years" id="years">
        <div className="years-head">
          <p className="years-kicker">Years</p>
          <p className="years-lede">
            National stage of groundwater extraction, as CGWB published it. The state map is the 2025 return
            only.
          </p>
        </div>
        <div className="years-body">
          <SeriesChart
            points={stageSeries}
            highlightYear={2025}
            fromYear={2004}
            toYear={2025}
            color="#6aa8c4"
            yFormat={(value) => `${value}`}
            readoutFormat={(value) => `${value}%`}
            yLabel="Stage of extraction · India"
            height={compactUi ? 180 : 220}
            listEvents={false}
          />
          <p className="water-note">{NATIONAL.note}</p>
          <ol className="water-series">
            {NATIONAL.series.map((row) => (
              <li key={row.year}>
                <span>{row.year}</span>
                <b>{row.stagePct}%</b>
                <span>
                  extraction {row.extractionBcm} bcm · extractable {row.extractableBcm} bcm
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
