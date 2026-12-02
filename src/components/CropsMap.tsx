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
  AG_YEARS,
  CROP_DEFS,
  DEFAULT_YEAR,
  META,
  METRIC_LABEL,
  SEASON_LABEL,
  colorForMetric,
  cropOf,
  defaultSeason,
  filterApy,
  formatMetric,
  metricValue,
  rowForDistrict,
  seasonsFor,
  valueExtent,
  yearStatus,
  type AgYear,
  type CropMetric,
  type CropSeason,
  type CropSlug,
} from "@/lib/crops";
import {
  DISTRICT_LGD_PROP,
  INDIA_BOUNDS,
  INDIA_CENTER,
  INDIA_DISTRICT_CENTROIDS_URL,
  INDIA_DISTRICTS_URL,
  INDIA_FIT_PADDING,
  INDIA_STATES_URL,
  isJoinableDistrictLgd,
} from "@/lib/geo";
import { CropsNotes } from "./CropsNotes";
import { CropsTrends } from "./CropsTrends";
import { CropsYears } from "./CropsYears";

/** Keep non-joinable polygons (e.g. dist_lgd "0") out of APY fill/hit layers. */
const JOINABLE_DISTRICT_FILTER: ExpressionSpecification = [
  "all",
  ["has", DISTRICT_LGD_PROP],
  ["!=", ["to-string", ["get", DISTRICT_LGD_PROP]], "0"],
];

type FocusDistrict = {
  dist_lgd: string;
  dtname: string;
  stname?: string;
  state_id?: string;
};

function prefersQuietMotion(): boolean {
  return window.matchMedia("(max-width: 800px), (prefers-reduced-motion: reduce)").matches;
}

function fitCountry(map: MapLibreMap) {
  map.fitBounds(INDIA_BOUNDS, {
    padding: INDIA_FIT_PADDING,
    duration: prefersQuietMotion() ? 0 : 650,
  });
}

function fillExpression(
  crop: CropSlug,
  year: AgYear,
  metric: CropMetric,
  season: CropSeason,
): ExpressionSpecification {
  const { min, max } = valueExtent(crop, year, metric, season);
  const pairs: (string | string)[] = [];
  for (const row of filterApy(year, { crop, season })) {
    if (!isJoinableDistrictLgd(row.dist_lgd)) continue;
    const value = metricValue(row, metric);
    if (value == null || value <= 0) continue;
    pairs.push(row.dist_lgd, colorForMetric(value, min, max));
  }
  if (!pairs.length) {
    return "#1c2418" as unknown as ExpressionSpecification;
  }
  return ["match", ["to-string", ["get", DISTRICT_LGD_PROP]], ...pairs, "#1c2418"] as unknown as ExpressionSpecification;
}

function featureFocus(feature: GeoJSON.Feature | undefined): FocusDistrict | null {
  const props = feature?.properties;
  if (!props) return null;
  const code = props[DISTRICT_LGD_PROP] == null ? "" : String(props[DISTRICT_LGD_PROP]);
  if (!isJoinableDistrictLgd(code)) return null;
  return {
    dist_lgd: code,
    dtname: String(props.dtname ?? props.name ?? `LGD ${code}`),
    stname: props.stname != null ? String(props.stname) : undefined,
    state_id: props.state_id != null ? String(props.state_id) : undefined,
  };
}

export function CropsMap() {
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const centersRef = useRef<Map<string, [number, number]>>(new Map());
  const [crop, setCrop] = useState<CropSlug>("rice");
  const [year, setYear] = useState<AgYear>(DEFAULT_YEAR);
  const [season, setSeason] = useState<CropSeason>(() => defaultSeason("rice", DEFAULT_YEAR));
  const [metric, setMetric] = useState<CropMetric>("production");
  const [hovered, setHovered] = useState<FocusDistrict | null>(null);
  const [selected, setSelected] = useState<FocusDistrict | null>(null);
  const selectedRef = useRef<FocusDistrict | null>(null);
  selectedRef.current = selected;
  const [mapError, setMapError] = useState<string | null>(null);

  const availableSeasons = useMemo(() => seasonsFor(crop, year), [crop, year]);

  useEffect(() => {
    const next = defaultSeason(crop, year);
    setSeason((current) => (availableSeasons.includes(current) ? current : next));
  }, [crop, year, availableSeasons]);

  const paintFill = useCallback(() => {
    const map = mapRef.current;
    if (!map?.getLayer("district-fill")) return;
    map.setPaintProperty("district-fill", "fill-color", fillExpression(crop, year, metric, season));
  }, [crop, year, metric, season]);

  const showCountry = useCallback(() => {
    setSelected(null);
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
    let cancelled = false;
    fetch(INDIA_DISTRICT_CENTROIDS_URL)
      .then((response) => response.json())
      .then((fc: GeoJSON.FeatureCollection) => {
        if (cancelled) return;
        const centers = new Map<string, [number, number]>();
        for (const feature of fc.features) {
          const code = feature.properties?.[DISTRICT_LGD_PROP];
          if (!isJoinableDistrictLgd(code == null ? "" : String(code))) continue;
          if (feature.geometry?.type !== "Point") continue;
          const coords = feature.geometry.coordinates as [number, number];
          centers.set(String(code), coords);
        }
        centersRef.current = centers;
      })
      .catch(() => {
        /* centroids optional for fly-to */
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
              "fill-color": fillExpression(crop, year, metric, season),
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
              "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.45, 7, 1.05],
              "line-opacity": 0.55,
            },
          },
          {
            id: "district-hot",
            type: "line",
            source: "districts",
            filter: ["==", ["to-string", ["get", DISTRICT_LGD_PROP]], ""],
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
      const focus = featureFocus(event.features?.[0] as GeoJSON.Feature | undefined);
      if (!focus) return;
      map.getCanvas().style.cursor = "pointer";
      setHovered(focus);
      if (map.getLayer("district-hot")) {
        map.setFilter("district-hot", ["==", ["to-string", ["get", DISTRICT_LGD_PROP]], focus.dist_lgd]);
      }
    });
    map.on("mouseleave", "district-fill", () => {
      map.getCanvas().style.cursor = "";
      setHovered(null);
      if (map.getLayer("district-hot") && !selectedRef.current) {
        map.setFilter("district-hot", ["==", ["to-string", ["get", DISTRICT_LGD_PROP]], ""]);
      }
    });
    map.on("click", "district-fill", (event) => {
      const focus = featureFocus(event.features?.[0] as GeoJSON.Feature | undefined);
      if (!focus) return;
      if (selectedRef.current?.dist_lgd === focus.dist_lgd) {
        setSelected(null);
        fitCountry(map);
        return;
      }
      setSelected(focus);
      const center = centersRef.current.get(focus.dist_lgd) ?? (event.lngLat ? [event.lngLat.lng, event.lngLat.lat] : null);
      if (center) {
        map.easeTo({
          center,
          zoom: Math.max(map.getZoom(), prefersQuietMotion() ? 5 : 5.6),
          duration: prefersQuietMotion() ? 0 : 700,
        });
      }
    });
    map.on("click", (event) => {
      const hits = map.queryRenderedFeatures(event.point, { layers: ["district-fill"] });
      if (hits.length) return;
      if (!selectedRef.current) return;
      setSelected(null);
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
    const code = selected?.dist_lgd ?? hovered?.dist_lgd ?? "";
    map.setFilter("district-hot", ["==", ["to-string", ["get", DISTRICT_LGD_PROP]], code]);
  }, [selected, hovered]);

  const focus = selected ?? hovered;
  const focusRow = focus ? rowForDistrict(focus.dist_lgd, crop, year, season) : undefined;
  const cropDef = cropOf(crop);
  const yearIndex = Math.max(0, AG_YEARS.indexOf(year));
  const status = yearStatus(year);
  const covered = useMemo(
    () => filterApy(year, { crop, season }).filter((row) => isJoinableDistrictLgd(row.dist_lgd)).length,
    [crop, year, season],
  );

  return (
    <>
      <div className="map-stage">
        <header className="map-head">
          <div className="map-head-top">
            <p className="map-kicker">
              Crops · {AG_YEARS[0]}–{AG_YEARS[AG_YEARS.length - 1]}
              {status === "provisional" ? " · provisional year" : ""}
            </p>
            <h1>Crop production in India</h1>
            <em className="map-tools-count">
              {covered} districts · {cropDef?.label ?? crop} · {SEASON_LABEL[season]} ·{" "}
              {METRIC_LABEL[metric].toLowerCase()}
            </em>
          </div>
        </header>
        <div className="map-tools">
          <div className="map-tools-row">
            <div className="map-filters">
              <button type="button" className={!selected ? "on" : ""} onClick={showCountry}>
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
              {availableSeasons.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={season === item ? "on" : ""}
                  title={item === defaultSeason(crop, year) ? "Default season for this crop" : undefined}
                  onClick={() => setSeason(item)}
                >
                  {SEASON_LABEL[item]}
                </button>
              ))}
            </div>
            <div className="map-slider" aria-label="Agricultural year">
              <button
                type="button"
                disabled={yearIndex <= 0}
                onClick={() => setYear(AG_YEARS[Math.max(0, yearIndex - 1)])}
              >
                −
              </button>
              <label>
                <span>{year}</span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, AG_YEARS.length - 1)}
                  step={1}
                  value={yearIndex}
                  onChange={(event) => setYear(AG_YEARS[Number(event.target.value)] ?? DEFAULT_YEAR)}
                />
              </label>
              <button
                type="button"
                disabled={yearIndex >= AG_YEARS.length - 1}
                onClick={() => setYear(AG_YEARS[Math.min(AG_YEARS.length - 1, yearIndex + 1)])}
              >
                +
              </button>
              <em>{status ?? "year"}</em>
            </div>
          </div>
          <div className="map-tools-row">
            <p className="map-tools-label">Crop</p>
            <div className="map-filters map-legend">
              {CROP_DEFS.map((item) => (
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
        <div className={selected ? "map-shell crop-shell-open" : "map-shell"} id="map" data-atlas="crops">
          <div className="map-canvas">
            <div
              ref={rootRef}
              className="crops-map"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            />
            {mapError ? <p className="map-error">{mapError}</p> : null}
            {focus && focusRow && !selected ? (
              <div className="map-tip state-hover">
                <strong>{focus.dtname}</strong>
                <span>
                  {year} · {cropDef?.label} · {SEASON_LABEL[season]}
                  {metricValue(focusRow, "production") != null
                    ? ` · ${formatMetric(metricValue(focusRow, "production") as number, "production")}`
                    : ""}
                  {metricValue(focusRow, "area") != null
                    ? ` · ${formatMetric(metricValue(focusRow, "area") as number, "area")}`
                    : ""}
                </span>
              </div>
            ) : null}
          </div>
          {selected ? (
            <article className="state-panel crop-panel">
              <div className="state-panel-head">
                <div>
                  <p className="map-kicker">
                    {(selected.stname ?? selected.state_id ?? "India").toString()} · LGD {selected.dist_lgd}
                  </p>
                  <h2>{selected.dtname}</h2>
                </div>
                <button type="button" className="card-close" onClick={showCountry}>
                  India
                </button>
              </div>
              {focusRow ? (
                <>
                  <div className="card-meta">
                    <span data-scale="union">{cropDef?.label}</span>
                    <span data-scale="state">{SEASON_LABEL[season]}</span>
                    <span>
                      {year}
                      {status === "provisional" ? " · provisional" : ""}
                    </span>
                  </div>
                  <p className="spark-figure">
                    {metricValue(focusRow, metric) != null
                      ? formatMetric(metricValue(focusRow, metric) as number, metric)
                      : "No value"}
                  </p>
                  <ul className="map-card-sources">
                    {metricValue(focusRow, "production") != null ? (
                      <li className="map-card-source">
                        Production · {formatMetric(metricValue(focusRow, "production") as number, "production")}
                      </li>
                    ) : null}
                    {metricValue(focusRow, "area") != null ? (
                      <li className="map-card-source">
                        Area · {formatMetric(metricValue(focusRow, "area") as number, "area")}
                      </li>
                    ) : null}
                    {metricValue(focusRow, "yield") != null ? (
                      <li className="map-card-source">
                        Yield · {formatMetric(metricValue(focusRow, "yield") as number, "yield")}
                      </li>
                    ) : null}
                  </ul>
                </>
              ) : (
                <p className="map-card-summary">
                  No {cropDef?.label.toLowerCase()} · {SEASON_LABEL[season].toLowerCase()} row for {year}.
                </p>
              )}
              <p className="map-card-summary">{META.comparability}</p>
            </article>
          ) : null}
        </div>
      </div>
      <CropsNotes />
      <CropsTrends crop={crop} season={season} year={year} />
      <CropsYears year={year} onSelectYear={setYear} />
    </>
  );
}
