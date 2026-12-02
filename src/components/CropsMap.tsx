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
  CROPS,
  DISTRICTS,
  META,
  METRIC_LABEL,
  YEAR_MAX,
  YEAR_MIN,
  YEARS,
  colorForMetric,
  cropOf,
  districtOf,
  formatAgYear,
  formatMetric,
  metricValue,
  rowForDistrict,
  valueExtent,
  type CropId,
  type CropMetric,
} from "@/lib/crops";
import {
  DISTRICT_LGD_PROP,
  INDIA_BOUNDS,
  INDIA_CENTER,
  INDIA_DISTRICTS_URL,
  INDIA_FIT_PADDING,
  INDIA_STATES_URL,
  isJoinableDistrictLgd,
} from "@/lib/geo";
import { CropsYears } from "./CropsYears";

/** Keep non-joinable polygons (e.g. dist_lgd "0") out of APY fill/hit layers. */
const JOINABLE_DISTRICT_FILTER: ExpressionSpecification = [
  "all",
  ["has", DISTRICT_LGD_PROP],
  ["!=", ["to-string", ["get", DISTRICT_LGD_PROP]], "0"],
];

function prefersQuietMotion(): boolean {
  return window.matchMedia("(max-width: 800px), (prefers-reduced-motion: reduce)").matches;
}

function fitCountry(map: MapLibreMap) {
  map.fitBounds(INDIA_BOUNDS, {
    padding: INDIA_FIT_PADDING,
    duration: prefersQuietMotion() ? 0 : 650,
  });
}

function fillExpression(crop: CropId, year: number, metric: CropMetric): ExpressionSpecification {
  const { min, max } = valueExtent(crop, year, metric);
  const pairs: (string | string)[] = [];
  for (const district of DISTRICTS) {
    if (!isJoinableDistrictLgd(district.lgd_code)) continue;
    const row = rowForDistrict(district.lgd_code, crop, year);
    if (!row) continue;
    const value = metricValue(row, metric);
    if (value <= 0) continue;
    pairs.push(district.lgd_code, colorForMetric(value, min, max));
  }
  return ["match", ["to-string", ["get", DISTRICT_LGD_PROP]], ...pairs, "#1c2418"] as unknown as ExpressionSpecification;
}

export function CropsMap() {
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [crop, setCrop] = useState<CropId>("rice");
  const [year, setYear] = useState<number>(YEAR_MAX);
  const [metric, setMetric] = useState<CropMetric>("production");
  const [hoveredLgd, setHoveredLgd] = useState<string | null>(null);
  const [selectedLgd, setSelectedLgd] = useState<string | null>(null);
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selectedLgd;
  const [mapError, setMapError] = useState<string | null>(null);

  const paintFill = useCallback(() => {
    const map = mapRef.current;
    if (!map?.getLayer("district-fill")) return;
    map.setPaintProperty("district-fill", "fill-color", fillExpression(crop, year, metric));
  }, [crop, year, metric]);

  const showCountry = useCallback(() => {
    setSelectedLgd(null);
    const map = mapRef.current;
    if (map) fitCountry(map);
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
      locale: {
        "CooperativeGesturesHandler.WindowsHelpText": "Ctrl + scroll to zoom · otherwise the page moves",
        "CooperativeGesturesHandler.MacHelpText": "⌘ + scroll to zoom · otherwise the page moves",
        "CooperativeGesturesHandler.MobileHelpText": "Two fingers to move the map",
      },
      style: {
        version: 8,
        glyphs: "https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf",
        sources: {
          districts: { type: "geojson", data: INDIA_DISTRICTS_URL },
          india: { type: "geojson", data: INDIA_STATES_URL },
        },
        layers: [
          { id: "background", type: "background", paint: { "background-color": "#0c110d" } },
          {
            id: "india-ghost",
            type: "fill",
            source: "india",
            paint: { "fill-color": "#141a14", "fill-opacity": 0.9 },
          },
          {
            id: "india-ghost-line",
            type: "line",
            source: "india",
            paint: {
              "line-color": "#3a4638",
              "line-width": 0.6,
              "line-opacity": 0.55,
            },
          },
          {
            id: "district-fill",
            type: "fill",
            source: "districts",
            filter: JOINABLE_DISTRICT_FILTER,
            paint: {
              "fill-color": fillExpression(crop, year, metric),
              "fill-opacity": 0.92,
            },
          },
          {
            id: "district-line",
            type: "line",
            source: "districts",
            filter: JOINABLE_DISTRICT_FILTER,
            paint: {
              "line-color": "#d8c9a8",
              "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.5, 7, 1.2],
              "line-opacity": 0.7,
            },
          },
          {
            id: "district-hot",
            type: "line",
            source: "districts",
            filter: ["==", ["to-string", ["get", DISTRICT_LGD_PROP]], ""],
            paint: {
              "line-color": "#f2e6cc",
              "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1.5, 7, 2.8],
              "line-opacity": 1,
            },
          },
        ],
      },
      center: INDIA_CENTER,
      zoom: 4.15,
      minZoom: 3.4,
      maxZoom: 9.5,
      attributionControl: false,
    });

    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(
      new AttributionControl({
        compact: true,
        customAttribution: `${META.attribution.split(".")[0]} · mythyl.art`,
      }),
    );

    map.on("error", (event) => setMapError(event.error?.message ?? "Map failed to load"));
    map.on("load", () => {
      setMapError(null);
      map.getContainer().querySelector(".maplibregl-ctrl-bottom-left")?.remove();
      map.resize();
      map.fitBounds(INDIA_BOUNDS, { padding: INDIA_FIT_PADDING, duration: 0 });
    });

    map.on("mousemove", "district-fill", (event) => {
      const raw = event.features?.[0]?.properties?.[DISTRICT_LGD_PROP];
      const code = raw == null ? "" : String(raw);
      if (!isJoinableDistrictLgd(code)) return;
      map.getCanvas().style.cursor = "pointer";
      setHoveredLgd(code);
      if (map.getLayer("district-hot")) {
        map.setFilter("district-hot", ["==", ["to-string", ["get", DISTRICT_LGD_PROP]], code]);
      }
    });
    map.on("mouseleave", "district-fill", () => {
      map.getCanvas().style.cursor = "";
      setHoveredLgd(null);
      if (map.getLayer("district-hot") && !selectedRef.current) {
        map.setFilter("district-hot", ["==", ["to-string", ["get", DISTRICT_LGD_PROP]], ""]);
      }
    });
    map.on("click", "district-fill", (event) => {
      const raw = event.features?.[0]?.properties?.[DISTRICT_LGD_PROP];
      const code = raw == null ? "" : String(raw);
      if (!isJoinableDistrictLgd(code)) return;
      if (selectedRef.current === code) {
        setSelectedLgd(null);
        fitCountry(map);
        return;
      }
      setSelectedLgd(code);
      const district = districtOf(code);
      if (district) {
        map.easeTo({
          center: [district.center.longitude, district.center.latitude],
          zoom: Math.max(map.getZoom(), prefersQuietMotion() ? 5 : 5.6),
          duration: prefersQuietMotion() ? 0 : 700,
        });
      }
    });
    map.on("click", (event) => {
      const hits = map.queryRenderedFeatures(event.point, { layers: ["district-fill"] });
      if (hits.length) return;
      if (!selectedRef.current) return;
      setSelectedLgd(null);
      fitCountry(map);
    });

    const resize = () => map.resize();
    window.addEventListener("resize", resize);
    const observer = new ResizeObserver(resize);
    observer.observe(rootRef.current);
    requestAnimationFrame(resize);
    mapRef.current = map;
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", resize);
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => paintFill();
    if (map.loaded()) apply();
    else map.once("load", apply);
  }, [paintFill]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("district-hot")) return;
    const code = selectedLgd ?? hoveredLgd ?? "";
    map.setFilter("district-hot", ["==", ["to-string", ["get", DISTRICT_LGD_PROP]], code]);
  }, [selectedLgd, hoveredLgd]);

  const focusLgd = selectedLgd ?? hoveredLgd;
  const focusDistrict = focusLgd ? districtOf(focusLgd) : undefined;
  const focusRow = focusLgd ? rowForDistrict(focusLgd, crop, year) : undefined;
  const cropDef = cropOf(crop);
  const yearIndex = Math.max(0, YEARS.indexOf(year));
  const covered = useMemo(
    () => DISTRICTS.filter((district) => rowForDistrict(district.lgd_code, crop, year)).length,
    [crop, year],
  );

  return (
    <>
      <div className="map-stage">
        <header className="map-head">
          <div className="map-head-top">
            <p className="map-kicker">
              Crops · {formatAgYear(YEAR_MIN)}–{formatAgYear(YEAR_MAX)}
              {META.fixture ? " · fixture" : ""}
            </p>
            <h1>Crop production in India</h1>
            <em className="map-tools-count">
              {covered} districts · {cropDef?.label ?? crop} · {METRIC_LABEL[metric].toLowerCase()}
            </em>
          </div>
        </header>
        <div className="map-tools">
          <div className="map-tools-row">
            <div className="map-filters">
              <button type="button" className={!selectedLgd ? "on" : ""} onClick={showCountry}>
                India
              </button>
              {(Object.keys(METRIC_LABEL) as CropMetric[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  className={metric === item ? "on" : ""}
                  onClick={() => setMetric(item)}
                >
                  {METRIC_LABEL[item]}
                </button>
              ))}
            </div>
            <div className="map-slider" aria-label="Agricultural year">
              <button
                type="button"
                disabled={yearIndex <= 0}
                onClick={() => setYear(YEARS[Math.max(0, yearIndex - 1)])}
              >
                −
              </button>
              <label>
                <span>{formatAgYear(year)}</span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, YEARS.length - 1)}
                  step={1}
                  value={yearIndex}
                  onChange={(event) => setYear(YEARS[Number(event.target.value)] ?? YEAR_MAX)}
                />
              </label>
              <button
                type="button"
                disabled={yearIndex >= YEARS.length - 1}
                onClick={() => setYear(YEARS[Math.min(YEARS.length - 1, yearIndex + 1)])}
              >
                +
              </button>
              <em>{YEARS.length} years</em>
            </div>
          </div>
          <div className="map-tools-row">
            <p className="map-tools-label">Crop</p>
            <div className="map-filters map-legend">
              {CROPS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={crop === item.id ? "on" : ""}
                  onClick={() => setCrop(item.id)}
                >
                  <i className="swatch" style={{ background: item.color }} />
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className={selectedLgd ? "map-shell crop-shell-open" : "map-shell"} id="map" data-atlas="crops">
          <div className="map-canvas">
            <div
              ref={rootRef}
              className="crops-map"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            />
            {mapError ? <p className="map-error">{mapError}</p> : null}
            {focusDistrict && focusRow && !selectedLgd ? (
              <div className="map-tip state-hover">
                <strong>{focusDistrict.name}</strong>
                <span>
                  {formatAgYear(year)} · {cropDef?.label}
                  {" · "}
                  {formatMetric(metricValue(focusRow, "production"), "production")}
                  {" · "}
                  {formatMetric(metricValue(focusRow, "area"), "area")}
                </span>
              </div>
            ) : null}
          </div>
          {selectedLgd && focusDistrict ? (
            <article className="state-panel crop-panel">
              <div className="state-panel-head">
                <div>
                  <p className="map-kicker">{focusDistrict.state_id.toUpperCase()} · LGD {focusDistrict.lgd_code}</p>
                  <h2>{focusDistrict.name}</h2>
                </div>
                <button type="button" className="card-close" onClick={showCountry}>
                  India
                </button>
              </div>
              {focusRow ? (
                <>
                  <div className="card-meta">
                    <span data-scale="union">{cropDef?.label}</span>
                    <span data-scale="state">{focusRow.season}</span>
                    <span>{formatAgYear(year)}</span>
                  </div>
                  <p className="spark-figure">{formatMetric(metricValue(focusRow, metric), metric)}</p>
                  <ul className="map-card-sources">
                    <li className="map-card-source">
                      Production · {formatMetric(focusRow.production_tonnes, "production")}
                    </li>
                    <li className="map-card-source">Area · {formatMetric(focusRow.area_ha, "area")}</li>
                    <li className="map-card-source">Yield · {formatMetric(focusRow.yield, "yield")}</li>
                  </ul>
                </>
              ) : (
                <p className="map-card-summary">No {cropDef?.label.toLowerCase()} row for {formatAgYear(year)}.</p>
              )}
              {META.fixture ? (
                <p className="map-card-summary">
                  Fixture values until the APY data PR lands. Geometry will swap to full LGD districts from the geo PR.
                </p>
              ) : null}
            </article>
          ) : null}
        </div>
      </div>
      <CropsYears year={year} onSelectYear={setYear} />
    </>
  );
}
