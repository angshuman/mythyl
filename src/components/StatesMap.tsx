"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AttributionControl,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type ExpressionSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

if (typeof window !== "undefined") {
  setWorkerUrl(`${window.location.origin}/maplibre/maplibre-gl-worker.mjs`);
}

import {
  ALL_INDIA_CPI_COMBINED,
  ALL_INDIA_CPI_FOOD,
  ALL_INDIA_EXTREME,
  ALL_INDIA_EXTREME_PCT,
  ALL_INDIA_IMR,
  ALL_INDIA_NNI,
  ALL_INDIA_TENDULKAR,
  ALL_INDIA_TENDULKAR_PCT,
  CHART_YEAR_MAX,
  CHART_YEAR_MIN,
  CPI,
  CPI_ERAS,
  CPI_YEARS,
  ERAS,
  EVENTS,
  META,
  PARTY_COLOR,
  POVERTY_NEWER,
  POVERTY_OLDER,
  SERIES_YEARS,
  STATES,
  UNION,
  YEAR_MAX,
  YEAR_MIN,
  allEvents,
  cmAt,
  colorForCpi,
  colorForImr,
  colorForIncome,
  colorForPoorCount,
  cpiCombinedOf,
  cpiExtent,
  cpiFoodOf,
  cpiValueOf,
  erasFor,
  eventInEra,
  eventsForState,
  formatAxisCpi,
  formatAxisPeople,
  formatAxisRupees,
  formatCpiIndex,
  formatImr,
  formatPeople,
  formatPct,
  formatRupees,
  imrExtent,
  imrOf,
  indiaCpiCombinedOf,
  indiaCpiFoodOf,
  indiaImrOf,
  incomeExtent,
  incomeOf,
  incomePrice,
  isCpiMetric,
  isPovertyMetric,
  nniOf,
  partyYears,
  poorCountExtent,
  poorCountOf,
  poorPctOf,
  snapEra,
  sparkCpiCombined,
  sparkCpiFood,
  sparkImr,
  sparkIncome,
  sparkPoor,
  sparkPoorPct,
  stateByGeo,
  tendulkarIndiaOf,
  unionYears,
  wbAt,
  type IndianState,
  type Metric,
  type StateEra,
  type StateEvent,
} from "@/lib/states";
import { INDIA_BOUNDS, INDIA_CENTER, INDIA_FIT_PADDING } from "@/lib/geo";
import { PartyLine } from "./PartyLine";
import { SeriesChart } from "./SeriesChart";
import { Sparkline } from "./Sparkline";
import { StatesTimeline } from "./StatesTimeline";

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

function fitCountry(map: MapLibreMap) {
  if (!map.loaded()) return;
  const width = map.getCanvas().clientWidth;
  const height = map.getCanvas().clientHeight;
  if (width < 80 || height < 80) return;
  const mobile = isMobileViewport();
  const wanted = indiaFitPadding(mobile);
  const padding = {
    top: Math.min(wanted.top, Math.floor(height * 0.2)),
    bottom: Math.min(wanted.bottom, Math.floor(height * 0.24)),
    left: Math.min(wanted.left, Math.floor(width * 0.14)),
    right: Math.min(wanted.right, Math.floor(width * 0.14)),
  };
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

function indiaMinZoom(mobile = isMobileViewport()) {
  return mobile ? 2.75 : 3.4;
}

function flyToState(map: MapLibreMap, state: IndianState) {
  const quiet = prefersQuietMotion();
  map.easeTo({
    center: [state.center.longitude, state.center.latitude],
    zoom: Math.max(map.getZoom(), quiet ? 4.7 : 5.4),
    duration: quiet ? 0 : 700,
    padding: quiet
      ? { top: 16, bottom: 220, left: 16, right: 16 }
      : { top: 28, bottom: 28, left: 28, right: 28 },
  });
}

function seriesYear(era: StateEra, metric: Metric): number {
  if (era.year != null) return era.year;
  if (isPovertyMetric(metric)) return 2011;
  if (isCpiMetric(metric)) return CPI_YEARS[CPI_YEARS.length - 1];
  return SERIES_YEARS[SERIES_YEARS.length - 1];
}

function fillExpression(metric: Metric, era: StateEra): ExpressionSpecification {
  const pairs: string[] = [];
  const year = seriesYear(era, metric);
  if (metric === "income") {
    const { min, max } = incomeExtent(year);
    for (const state of STATES) {
      const value = incomeOf(state, year);
      if (value == null) continue;
      pairs.push(state.geoName, colorForIncome(value, min, max));
    }
  } else if (metric === "survival") {
    const { min, max } = imrExtent(year);
    for (const state of STATES) {
      const value = imrOf(state, year);
      if (value == null) continue;
      pairs.push(state.geoName, colorForImr(value, min, max));
    }
  } else if (isCpiMetric(metric)) {
    const { min, max } = cpiExtent(year, metric);
    for (const state of STATES) {
      const value = cpiValueOf(state, year, metric);
      pairs.push(state.geoName, value == null ? "#1c2018" : colorForCpi(value, min, max));
    }
  } else if (year <= 2012) {
    const { min, max } = poorCountExtent(year);
    for (const state of STATES) {
      const value = poorCountOf(state, year);
      pairs.push(state.geoName, value == null ? "#1c2018" : colorForPoorCount(value, min, max));
    }
  } else {
    for (const state of STATES) {
      pairs.push(state.geoName, "#1c2018");
    }
  }
  return ["match", ["get", "NAME_1"], ...pairs, "#1c2018"] as unknown as ExpressionSpecification;
}

function partyExpression(year: number): ExpressionSpecification {
  const pairs: string[] = [];
  for (const state of STATES) {
    const spell = cmAt(state, year);
    if (!spell) continue;
    pairs.push(state.geoName, PARTY_COLOR[spell.partyFamily]);
  }
  return ["match", ["get", "NAME_1"], ...pairs, "#4a453c"] as unknown as ExpressionSpecification;
}

function povertyLineLabel(metric: Metric): string {
  return metric === "lmi" ? "$4.20 a day (2021 PPP)" : "$3.00 a day (2021 PPP)";
}

function povertyNote(metric: Metric, year: number): string {
  const line = povertyLineLabel(metric);
  const wb = isPovertyMetric(metric) ? wbAt(year, metric) : null;
  if (year > 2012) {
    return `No published state table after 2011–12. All-India ${line}${wb ? `: ${formatPct(wb.pct)}, ${formatPeople(wb.mn)}` : ""}. Outline is the chief minister’s party.`;
  }
  return `Fill is Tendulkar people below the official Indian line, ${year}. The dashed chart is all-India ${line}. Outline is the chief minister’s party — political time, not a cause.`;
}

function eventPoint(event: StateEvent): { longitude: number; latitude: number } | null {
  if (event.states.includes("*")) {
    return { longitude: 77.21, latitude: 28.61 };
  }
  const state = STATES.find((row) => event.states.includes(row.name) || event.states.includes(row.geoName));
  return state ? state.center : null;
}

export function StatesMap() {
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const [metric, setMetric] = useState<Metric>("income");
  const [era, setEra] = useState<StateEra>(ERAS[ERAS.length - 1]);
  const [selected, setSelected] = useState<IndianState | null>(null);
  const selectedRef = useRef<IndianState | null>(null);
  selectedRef.current = selected;
  const [hovered, setHovered] = useState<IndianState | null>(null);
  const [yearsSelected, setYearsSelected] = useState<StateEvent | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [compactUi, setCompactUi] = useState(false);
  const [chartYear, setChartYear] = useState<number | null>(null);

  const visibleEvents = useMemo(() => {
    return allEvents().filter((event) => eventInEra(event, era));
  }, [era]);

  const paintFill = useCallback(() => {
    const map = mapRef.current;
    if (!map?.getLayer("india-fill")) return;
    map.setPaintProperty("india-fill", "fill-color", fillExpression(metric, era));
  }, [metric, era]);

  const paintParty = useCallback(() => {
    const map = mapRef.current;
    if (!map?.getLayer("india-party")) return;
    const year = seriesYear(era, metric);
    map.setPaintProperty("india-party", "line-color", partyExpression(year));
    map.setPaintProperty("india-party", "line-opacity", isPovertyMetric(metric) ? 0.92 : 0);
  }, [metric, era]);

  const chooseMetric = (next: Metric) => {
    setMetric(next);
    setEra((current) => {
      const snapped = snapEra(next, current);
      setChartYear(snapped.year);
      return snapped;
    });
  };

  const chooseEra = (item: StateEra) => {
    setEra(item);
    setChartYear(item.year);
  };

  const pickPartyYear = (nextYear: number) => {
    if (isCpiMetric(metric)) {
      let best = CPI_YEARS[0];
      let dist = Infinity;
      for (const item of CPI_YEARS) {
        const gap = Math.abs(item - nextYear);
        if (gap < dist) {
          best = item;
          dist = gap;
        }
      }
      const match = CPI_ERAS.find((item) => item.year === best);
      if (match) setEra(match);
      setChartYear(best);
      return;
    }
    setChartYear(nextYear);
  };

  const showCountry = useCallback(() => {
    setSelected(null);
    const map = mapRef.current;
    if (map) fitCountry(map);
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
          centers: {
            type: "geojson",
            data: {
              type: "FeatureCollection",
              features: STATES.map((state) => ({
                type: "Feature",
                properties: { NAME_1: state.name },
                geometry: {
                  type: "Point",
                  coordinates: [state.center.longitude, state.center.latitude],
                },
              })),
            },
          },
        },
        layers: [
          { id: "background", type: "background", paint: { "background-color": "#0b100f" } },
          {
            id: "india-fill",
            type: "fill",
            source: "india",
            paint: { "fill-color": fillExpression(metric, era), "fill-opacity": 0.94 },
          },
          {
            id: "india-line",
            type: "line",
            source: "india",
            paint: {
              "line-color": "#d8c9a8",
              "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.45, 6, 1.05],
              "line-opacity": 0.55,
            },
          },
          {
            id: "india-party",
            type: "line",
            source: "india",
            paint: {
              "line-color": partyExpression(seriesYear(era, metric)),
              "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1.15, 6, 2.35],
              "line-opacity": isPovertyMetric(metric) ? 0.92 : 0,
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
            source: "centers",
            minzoom: 4.6,
            layout: {
              "text-field": ["get", "NAME_1"],
              "text-font": ["Noto Sans Regular"],
              "text-size": ["interpolate", ["linear"], ["zoom"], 4.6, 10, 7, 13],
              "text-padding": 8,
              "text-letter-spacing": 0.03,
              "text-max-width": 8,
              "text-optional": true,
            },
            paint: {
              "text-color": "#efe4cc",
              "text-halo-color": "#0b100f",
              "text-halo-width": 1.2,
              "text-opacity": 0.88,
            },
          },
        ],
      },
      center: INDIA_CENTER,
      zoom: 4.15,
      minZoom: indiaMinZoom(),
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
    const hideLogo = () => {
      map.getContainer()
        .querySelectorAll(".maplibregl-ctrl-logo, .maplibregl-ctrl-bottom-left")
        .forEach((node) => node.remove());
    };
    map.on("load", () => {
      setMapError(null);
      hideLogo();
      map.resize();
      fitCountry(map);
    });
    map.once("idle", hideLogo);

    map.on("mousemove", "india-fill", (event) => {
      const name = event.features?.[0]?.properties?.NAME_1 as string | undefined;
      if (!name) return;
      map.getCanvas().style.cursor = "pointer";
      const state = stateByGeo(name);
      if (state) setHovered(state);
      if (map.getLayer("state-hot")) {
        map.setFilter("state-hot", ["==", ["get", "NAME_1"], name]);
      }
    });
    map.on("mouseleave", "india-fill", () => {
      map.getCanvas().style.cursor = "";
      setHovered(null);
      if (map.getLayer("state-hot") && !selectedRef.current) {
        map.setFilter("state-hot", ["==", ["get", "NAME_1"], ""]);
      }
    });
    map.on("click", "india-fill", (event) => {
      const name = event.features?.[0]?.properties?.NAME_1 as string | undefined;
      if (!name) return;
      const state = stateByGeo(name);
      if (!state) return;
      if (selectedRef.current?.geoName === state.geoName) {
        setSelected(null);
        fitCountry(map);
        return;
      }
      setSelected(state);
      flyToState(map, state);
    });
    map.on("click", (event) => {
      const hits = map.queryRenderedFeatures(event.point, { layers: ["india-fill"] });
      if (hits.length) return;
      if (!selectedRef.current) return;
      setSelected(null);
      fitCountry(map);
    });
    let refitTimer: ReturnType<typeof setTimeout> | undefined;
    const resize = () => {
      map.resize();
      if (selectedRef.current) return;
      if (refitTimer) clearTimeout(refitTimer);
      refitTimer = setTimeout(() => {
        if (!selectedRef.current) fitCountry(map);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    let cancelled = false;
    const apply = () => {
      if (cancelled) return;
      if (!map.getLayer("india-fill")) return;
      paintFill();
      paintParty();
    };
    apply();
    map.once("idle", apply);
    return () => {
      cancelled = true;
      map.off("idle", apply);
    };
  }, [paintFill, paintParty]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("state-hot")) return;
    const name = selected?.geoName ?? hovered?.geoName ?? "";
    map.setFilter("state-hot", ["==", ["get", "NAME_1"], name]);
  }, [selected, hovered]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    requestAnimationFrame(() => map.resize());
  }, [selected]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const marker of markersRef.current) marker.remove();
    markersRef.current = [];
    for (const event of visibleEvents) {
      const point = eventPoint(event);
      if (!point) continue;
      const el = document.createElement("button");
      el.type = "button";
      el.className = "state-event";
      el.dataset.kind = event.kind;
      el.title = `${event.name} · ${event.year}`;
      el.addEventListener("click", (click) => {
        click.stopPropagation();
        const host = event.states.includes("*")
          ? null
          : STATES.find((row) => event.states.includes(row.name) || event.states.includes(row.geoName));
        if (host) setSelected(host);
      });
      const marker = new Marker({
        element: el,
        anchor: "center",
      })
        .setLngLat([point.longitude, point.latitude])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [visibleEvents]);

  const focus = selected;
  const indiaMode = focus == null;
  const seriesAnchor = seriesYear(era, metric);
  const year =
    chartYear != null && (!isCpiMetric(metric) || CPI_YEARS.includes(chartYear))
      ? chartYear
      : seriesAnchor;
  const povertyOn = isPovertyMetric(metric);
  const cpiOn = isCpiMetric(metric);
  const eras = erasFor(metric);
  const hoverImr = hovered ? imrOf(hovered, year) : null;
  const hoverIncome = hovered ? incomeOf(hovered, year) : null;
  const hoverCpi = hovered && cpiOn ? cpiValueOf(hovered, year, metric) : null;
  const hoverPoorCount = hovered ? poorCountOf(hovered, year) : null;
  const hoverPoorPct = hovered ? poorPctOf(hovered, year) : null;
  const hoverCm = hovered ? cmAt(hovered, year) : undefined;
  const hoverSpark = hovered
    ? povertyOn
      ? sparkPoor(hovered).length
        ? sparkPoor(hovered)
        : sparkPoorPct(hovered)
      : cpiOn
        ? metric === "prices"
          ? sparkCpiCombined(hovered)
          : sparkCpiFood(hovered)
        : metric === "income"
          ? sparkIncome(hovered)
          : sparkImr(hovered)
    : [];
  const indiaTendulkar = tendulkarIndiaOf(year);
  const imr = focus ? imrOf(focus, year) : indiaImrOf(year);
  const income = focus ? incomeOf(focus, year) : nniOf(year);
  const poorCount = focus
    ? poorCountOf(focus, year)
    : year > 2012
      ? wbAt(year, "extreme")?.mn ?? null
      : indiaTendulkar?.mn ?? null;
  const spark = focus ? sparkImr(focus) : ALL_INDIA_IMR;
  const incomeSpark = focus ? sparkIncome(focus) : ALL_INDIA_NNI;
  const poorSpark = focus ? sparkPoor(focus) : ALL_INDIA_TENDULKAR;
  const poorPctSpark = focus ? sparkPoorPct(focus) : ALL_INDIA_TENDULKAR_PCT;
  const price = focus ? incomePrice(focus, year) : "2011-12";
  const focusEvents = focus
    ? eventsForState(focus)
    : EVENTS.filter((event) => event.states.includes("*"));
  const splitSpark = focus?.split?.[0]
    ? focus.split[0].series
        .filter((row) => row.perCapitaRs != null && row.price === "2011-12")
        .map((row) => ({ year: row.year, value: row.perCapitaRs as number }))
    : [];
  const wbNational = wbAt(year, "extreme");
  const chartEvents = focusEvents.filter(
    (event) => event.year >= CHART_YEAR_MIN && event.year <= CHART_YEAR_MAX,
  );
  const earlierEvents = focusEvents.filter(
    (event) => event.year < CHART_YEAR_MIN || event.year > CHART_YEAR_MAX,
  );
  const chartMarks = chartEvents.map((event) => ({
    year: event.year,
    label: event.name,
    summary: event.summary,
    color: "#c9a227",
  }));
  const hoverColor = povertyOn ? "#c47a3a" : cpiOn ? "#d4a574" : metric === "income" ? "#e6d3a4" : "#e6c3b0";
  const hoverLabel = povertyOn
    ? metric === "lmi"
      ? "Lower-middle-income poverty"
      : "Extreme poverty"
    : cpiOn
      ? metric === "prices"
        ? "Consumer prices"
        : "Food prices"
      : metric === "income"
        ? "Per-capita NSDP"
        : "Infant mortality";
  const stateCpiAllSpark = focus ? sparkCpiCombined(focus) : ALL_INDIA_CPI_COMBINED;
  const stateCpiFoodSpark = focus ? sparkCpiFood(focus) : ALL_INDIA_CPI_FOOD;
  const cpiHighlightYear = CPI_YEARS.includes(year)
    ? year
    : CPI_YEARS.reduce((best, item) =>
        Math.abs(item - year) < Math.abs(best - year) ? item : best,
      );
  const stackedCpiCombined = focus ? cpiCombinedOf(focus, cpiHighlightYear) : indiaCpiCombinedOf(cpiHighlightYear);
  const stackedCpiFood = focus ? cpiFoodOf(focus, cpiHighlightYear) : indiaCpiFoodOf(cpiHighlightYear);
  const cpiValue = focus
    ? cpiOn
      ? cpiValueOf(focus, year, metric)
      : null
    : cpiOn
      ? metric === "foodPrices"
        ? indiaCpiFoodOf(year)
        : indiaCpiCombinedOf(year)
      : null;
  const partyCells = focus ? partyYears(focus) : unionYears();

  return (
    <>
      <div className="map-stage">
        <header className="map-head">
          <div className="map-head-top">
            <p className="map-kicker">
              States · {YEAR_MIN}–{YEAR_MAX}
              {" · "}
              <a href="#fifty">50 years of prices and prosperity</a>
            </p>
            <h1>Income, survival, poverty, and power</h1>
            <em className="map-tools-count">
              {STATES.length} units · {visibleEvents.length} events
            </em>
          </div>
        </header>
        <div className="map-tools">
          <div className="map-tools-row">
            <div className="map-filters">
              <button type="button" className={!selected ? "on" : ""} onClick={showCountry}>
                India
              </button>
              <button
                type="button"
                className={metric === "income" ? "on" : ""}
                data-metric="income"
                title="Per-capita NSDP"
                onClick={() => chooseMetric("income")}
              >
                Income
              </button>
              <button
                type="button"
                className={metric === "survival" ? "on" : ""}
                data-metric="survival"
                title="Infant mortality"
                onClick={() => chooseMetric("survival")}
              >
                Survival
              </button>
              <button
                type="button"
                className={metric === "prices" ? "on" : ""}
                data-metric="prices"
                title="Combined consumer price index (2012=100)"
                onClick={() => chooseMetric("prices")}
              >
                Prices
              </button>
              <button
                type="button"
                className={metric === "foodPrices" ? "on" : ""}
                data-metric="foodPrices"
                title="Food and beverages CPI (2012=100)"
                onClick={() => chooseMetric("foodPrices")}
              >
                Food prices
              </button>
              <button
                type="button"
                className={metric === "extreme" ? "on" : ""}
                data-metric="extreme"
                title="People below the Tendulkar line, and the World Bank $3.00 extreme line"
                onClick={() => chooseMetric("extreme")}
              >
                Extreme
              </button>
              <button
                type="button"
                className={metric === "lmi" ? "on" : ""}
                data-metric="lmi"
                title="People below the Tendulkar line, and the World Bank $4.20 lower-middle-income line"
                onClick={() => chooseMetric("lmi")}
              >
                LMI
              </button>
            </div>
          </div>
          <div className="map-tools-row">
            <p className="map-tools-label">Year</p>
            <div className="map-filters">
              {eras.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={era.id === item.id ? "on" : ""}
                  title={item.hint}
                  onClick={() => chooseEra(item)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="map-shell state-shell-open" id="map" data-atlas="states">
          <div className="map-canvas">
            <div
              ref={rootRef}
              className="states-map"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            />
            {mapError ? <p className="map-error">{mapError}</p> : null}
            {cpiOn ? (
              <>
                <p className="state-poverty-note">
                  Fill is MOSPI combined CPI ({CPI.base}), calendar-year average, {year}. Higher index = higher
                  nominal cost of the state basket; not the same as inflation in that year. Outline hidden — political
                  time is not prices.
                </p>
                <div className="state-legend" aria-hidden="true">
                  <span>lower index</span>
                  <i className="state-legend-bar state-legend-cpi" />
                  <span>higher index</span>
                </div>
              </>
            ) : null}
            {povertyOn ? (
              <>
                <p className="state-poverty-note">{povertyNote(metric, year)}</p>
                {year <= 2012 ? (
                  <div className="state-legend" aria-hidden="true">
                    <span>few poor</span>
                    <i className="state-legend-bar" />
                    <span>many poor</span>
                  </div>
                ) : null}
              </>
            ) : null}
            {hovered && hovered.id !== selected?.id ? (
              <div className="map-tip state-hover">
                <strong>{hovered.name}</strong>
                <span>
                  {year}
                  {povertyOn
                    ? [
                        hoverPoorCount != null ? formatPeople(hoverPoorCount) : year > 2012 ? "no state table" : null,
                        hoverPoorPct != null ? formatPct(hoverPoorPct) : null,
                        hoverCm ? hoverCm.party : null,
                      ]
                        .filter(Boolean)
                        .map((part) => ` · ${part}`)
                        .join("")
                    : cpiOn
                      ? `${hoverCpi != null ? ` · CPI ${formatCpiIndex(hoverCpi)}` : " · no CPI"}`
                      : `${hoverIncome != null ? ` · ${formatRupees(hoverIncome)}` : ""}${hoverImr != null ? ` · IMR ${hoverImr}` : ""}`}
                </span>
                {hoverSpark.length > 0 ? (
                  <Sparkline
                    points={hoverSpark}
                    color={hoverColor}
                    width={148}
                    height={46}
                    label={hoverLabel}
                  />
                ) : null}
              </div>
            ) : null}
          </div>
          <article className="state-panel">
              <div className="state-panel-head">
                <div>
                  <p className="map-kicker">{focus ? focus.region.replace("-", " ") : "Republic"}</p>
                  <h2>{focus ? focus.name : "India"}</h2>
                </div>
                {focus ? (
                  <button type="button" className="card-close" onClick={showCountry}>
                    India
                  </button>
                ) : null}
              </div>
              <div className="state-panel-body">
              <div className="card-meta">
                {focus?.formed ? <span>formed {focus.formed}</span> : null}
                {cpiOn ? (
                  cpiValue != null ? (
                    <span>
                      {metric === "foodPrices" ? "Food CPI" : "All-items CPI"} {formatCpiIndex(cpiValue)} · {year} ·{" "}
                      {CPI.base}
                    </span>
                  ) : (
                    <span>
                      No {metric === "foodPrices" ? "food" : "combined"} CPI for this unit · {year}
                    </span>
                  )
                ) : null}
                {!cpiOn && income != null ? (
                  <span>
                    {formatRupees(income)} / head · {year}
                    {price === "2011-12" ? " · 2011–12 prices" : ""}
                  </span>
                ) : null}
                {imr != null && !cpiOn ? <span>IMR {formatImr(imr)} · {year}</span> : null}
                {!cpiOn && stackedCpiCombined != null ? (
                  <span>
                    All-items CPI {formatCpiIndex(stackedCpiCombined)} · {cpiHighlightYear} · {CPI.base}
                  </span>
                ) : null}
                {!cpiOn && stackedCpiFood != null ? (
                  <span>Food CPI {formatCpiIndex(stackedCpiFood)} · {cpiHighlightYear}</span>
                ) : null}
                {!cpiOn && poorCount != null ? (
                  <span>
                    {formatPeople(poorCount)} {year > 2012 ? "below $3.00" : "below Tendulkar"} · {year}
                  </span>
                ) : !cpiOn && focus && year > 2012 ? (
                  <span>no state poverty table · {year}</span>
                ) : null}
              </div>
              {cpiOn && stateCpiAllSpark.length === 0 && stateCpiFoodSpark.length === 0 ? (
                <p className="spark-figure">
                  {cpiValue != null
                    ? `${metric === "foodPrices" ? "Food CPI" : "CPI"} ${formatCpiIndex(cpiValue)} (${year})`
                    : "No CPI series for this unit on the map timeline"}
                </p>
              ) : null}
              {!cpiOn && incomeSpark.length > 0 ? (
                <SeriesChart
                  points={incomeSpark}
                  compare={indiaMode ? undefined : splitSpark.length > 1 ? splitSpark : ALL_INDIA_NNI}
                  compareLabel={
                    indiaMode
                      ? undefined
                      : splitSpark.length > 1
                        ? focus?.split?.[0]?.label ?? "Telangana"
                        : "all-India NNI"
                  }
                  marks={chartMarks}
                  listEvents={false}
                  highlightYear={year}
                  fromYear={CHART_YEAR_MIN}
                  toYear={CHART_YEAR_MAX}
                  color="#e6d3a4"
                  yFormat={formatAxisRupees}
                  readoutFormat={formatRupees}
                  yLabel={indiaMode ? "NNI / head · 2011–12 prices" : "NSDP / head · 2011–12 prices"}
                  height={compactUi ? 80 : 118}
                />
              ) : !cpiOn ? (
                <p className="spark-figure">{income != null ? formatRupees(income) : "No constant-price series"}</p>
              ) : null}
              {stateCpiAllSpark.length > 0 ? (
                <SeriesChart
                  points={stateCpiAllSpark}
                  compare={indiaMode ? undefined : ALL_INDIA_CPI_COMBINED}
                  compareLabel={indiaMode ? undefined : "All-India CPI"}
                  highlightYear={cpiHighlightYear}
                  fromYear={CHART_YEAR_MIN}
                  toYear={CHART_YEAR_MAX}
                  fromZero={false}
                  color="#d4a574"
                  yFormat={formatAxisCpi}
                  readoutFormat={formatCpiIndex}
                  yLabel={`All-items CPI · ${CPI.base} · combined sector`}
                  height={compactUi ? 80 : 118}
                />
              ) : null}
              {stateCpiFoodSpark.length > 0 ? (
                <SeriesChart
                  points={stateCpiFoodSpark}
                  compare={indiaMode ? undefined : ALL_INDIA_CPI_FOOD}
                  compareLabel={indiaMode ? undefined : "All-India food CPI"}
                  highlightYear={cpiHighlightYear}
                  fromYear={CHART_YEAR_MIN}
                  toYear={CHART_YEAR_MAX}
                  fromZero={false}
                  color="#c9a227"
                  yFormat={formatAxisCpi}
                  readoutFormat={formatCpiIndex}
                  yLabel={`Food CPI · ${CPI.base} · combined sector`}
                  height={compactUi ? 80 : 118}
                />
              ) : null}
              {!cpiOn && spark.length > 0 ? (
                <SeriesChart
                  points={spark}
                  highlightYear={year}
                  fromYear={CHART_YEAR_MIN}
                  toYear={CHART_YEAR_MAX}
                  color="#e6c3b0"
                  yFormat={(value) => `${Math.round(value)}`}
                  readoutFormat={(value) => `${Math.round(value)} / 1,000`}
                  yLabel="Infant deaths / 1,000 live births"
                  height={compactUi ? 68 : 86}
                />
              ) : null}
              {!cpiOn && poorSpark.length > 0 ? (
                <SeriesChart
                  points={poorSpark}
                  compare={indiaMode ? ALL_INDIA_EXTREME : undefined}
                  compareLabel={indiaMode ? "World Bank $3.00" : undefined}
                  highlightYear={year}
                  fromYear={CHART_YEAR_MIN}
                  toYear={CHART_YEAR_MAX}
                  color="#c47a3a"
                  yFormat={formatAxisPeople}
                  readoutFormat={formatPeople}
                  yLabel={indiaMode ? "People below the line · Tendulkar vs $3.00" : "People below the Tendulkar line"}
                  height={compactUi ? 68 : 86}
                />
              ) : !cpiOn ? (
                <p className="spark-figure">
                  {focus?.id === "ladakh"
                    ? "No consumption-poverty series"
                    : "No Tendulkar headcount for this unit"}
                </p>
              ) : null}
              {!cpiOn && poorPctSpark.length > 0 ? (
                <SeriesChart
                  points={poorPctSpark}
                  compare={ALL_INDIA_EXTREME_PCT}
                  compareLabel="World Bank $3.00"
                  highlightYear={year}
                  fromYear={CHART_YEAR_MIN}
                  toYear={CHART_YEAR_MAX}
                  color="#e6d3a4"
                  yFormat={(value) => formatPct(value)}
                  readoutFormat={(value) => formatPct(value)}
                  yLabel="Extreme poverty rate · Tendulkar vs World Bank $3.00"
                  height={compactUi ? 68 : 86}
                />
              ) : null}
              {indiaMode ? (
                <p className="state-longrun-link">
                  Separate national chart, 1975–2025: World Bank / IMF IFS, not spliced to MOSPI CPI or RBI NSDP.{" "}
                  <a href="#fifty">50 years of prices and prosperity</a>
                </p>
              ) : null}
              {cpiOn ? (
                <>
                  <p className="map-card-summary">{CPI.comparability}</p>
                  <p className="state-source-kicker">Consumer prices · MOSPI</p>
                  <ul className="map-card-sources">
                    {CPI.sources.map((source) => (
                      <li key={source.url} className="map-card-source">
                        <a href={source.url} className="map-card-source-link" target="_blank" rel="noreferrer">
                          {source.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </>
              ) : wbNational ? (
                <p className="map-card-summary">
                  All-India extreme poverty at $3.00 a day (2021 PPP) in {wbNational.year}: {formatPct(wbNational.pct)},{" "}
                  {formatPeople(wbNational.mn)}. Two series, not spliced — Tendulkar is the last official Indian
                  {indiaMode ? " national table" : " state table"} (2011–12); the dashed line is the World Bank $3.00
                  series.
                </p>
              ) : (
                <p className="map-card-summary">
                  Two series, not spliced. Solid counts are the Planning Commission Tendulkar line. The dashed line is
                  the World Bank $3.00 national series.
                </p>
              )}
              {!cpiOn ? <p className="state-source-kicker">Older · Tendulkar</p> : null}
              {!cpiOn ? (
                <ul className="map-card-sources">
                  {POVERTY_OLDER.map((source) => (
                    <li key={source.url} className="map-card-source">
                      <a href={source.url} className="map-card-source-link" target="_blank" rel="noreferrer">
                        {source.title}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
              {!cpiOn ? <p className="state-source-kicker">Newer · World Bank</p> : null}
              {!cpiOn ? (
                <ul className="map-card-sources">
                  {POVERTY_NEWER.map((source) => (
                    <li key={source.url} className="map-card-source">
                      <a href={source.url} className="map-card-source-link" target="_blank" rel="noreferrer">
                        {source.title}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
              {focus?.note ? <p className="map-card-summary">{focus.note}</p> : null}
              {earlierEvents.length > 0 ? (
                <ul className="map-card-sources">
                  {earlierEvents.map((event) => (
                    <li key={event.id} className="map-card-source">
                      {event.year} · {event.name}
                    </li>
                  ))}
                </ul>
              ) : null}
              </div>
              <PartyLine
                cells={partyCells}
                highlightYear={year}
                label={indiaMode ? "Prime minister · one cell a year" : "Chief minister · one cell a year"}
                onPickYear={pickPartyYear}
              />
            </article>
        </div>
      </div>
      <StatesTimeline
        events={EVENTS}
        union={UNION}
        era={era}
        selected={yearsSelected}
        state={selected}
        onSelect={(event) => {
          setYearsSelected(event);
        }}
        onClose={() => setYearsSelected(null)}
      />
    </>
  );
}
