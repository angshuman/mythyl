import metaRow from "@/data/crops/meta.json";
import apy2014 from "@/data/crops/apy-2014-15.json";
import apy2015 from "@/data/crops/apy-2015-16.json";
import apy2016 from "@/data/crops/apy-2016-17.json";
import apy2017 from "@/data/crops/apy-2017-18.json";
import apy2018 from "@/data/crops/apy-2018-19.json";
import apy2019 from "@/data/crops/apy-2019-20.json";
import apy2020 from "@/data/crops/apy-2020-21.json";
import apy2021 from "@/data/crops/apy-2021-22.json";
import apy2022 from "@/data/crops/apy-2022-23.json";
import apy2023 from "@/data/crops/apy-2023-24.json";
import apy2024 from "@/data/crops/apy-2024-25.json";
import type {
  AgYear,
  ApyStatus,
  CropApyMeta,
  CropApyRow,
  CropApyYearFile,
  CropSeason,
  CropSlug,
} from "./schema";

export * from "./schema";

export const META = metaRow as CropApyMeta;

export const APY_BY_YEAR: Record<AgYear, CropApyYearFile> = {
  "2014-15": apy2014 as CropApyYearFile,
  "2015-16": apy2015 as CropApyYearFile,
  "2016-17": apy2016 as CropApyYearFile,
  "2017-18": apy2017 as CropApyYearFile,
  "2018-19": apy2018 as CropApyYearFile,
  "2019-20": apy2019 as CropApyYearFile,
  "2020-21": apy2020 as CropApyYearFile,
  "2021-22": apy2021 as CropApyYearFile,
  "2022-23": apy2022 as CropApyYearFile,
  "2023-24": apy2023 as CropApyYearFile,
  "2024-25": apy2024 as CropApyYearFile,
};

export const AG_YEARS = META.years.map((y) => y.year);
export const FINAL_YEARS = META.years.filter((y) => y.status === "final").map((y) => y.year);
export const CROPS = META.crops as CropSlug[];

/** Default map year: latest Final (provisional 2024-25 stays available on the scrubber). */
export const DEFAULT_YEAR: AgYear = FINAL_YEARS[FINAL_YEARS.length - 1] ?? AG_YEARS[AG_YEARS.length - 1];

export type CropMetric = "production" | "area" | "yield";

export type CropDef = {
  id: CropSlug;
  label: string;
  color: string;
};

/**
 * Documented season default when `whole_year` is absent.
 * Prefer `whole_year` via `defaultSeason()` when the year file has that season for the crop.
 */
export const PRIMARY_SEASON: Record<CropSlug, CropSeason> = {
  rice: "kharif",
  wheat: "rabi",
  maize: "kharif",
  sugarcane: "kharif",
  cotton: "kharif",
  soybean: "kharif",
  rapeseed_mustard: "rabi",
  tur: "kharif",
  gram: "rabi",
};

/** Categorical colors on the dark atlas ground — spaced in hue, readable in legends/stacks. */
export const CROP_DEFS: CropDef[] = [
  { id: "rice", label: "Rice", color: "#6fcf70" },
  { id: "wheat", label: "Wheat", color: "#e2b84a" },
  { id: "maize", label: "Maize", color: "#ef8f2e" },
  { id: "sugarcane", label: "Sugarcane", color: "#2db5a0" },
  { id: "cotton", label: "Cotton", color: "#e5d9c8" },
  { id: "soybean", label: "Soybean", color: "#5b8def" },
  { id: "rapeseed_mustard", label: "Mustard", color: "#f4d35e" },
  { id: "tur", label: "Tur", color: "#e06c75" },
  { id: "gram", label: "Gram", color: "#c4956a" },
];

export const METRIC_LABEL: Record<CropMetric, string> = {
  production: "Production",
  area: "Area",
  yield: "Yield",
};

export const SEASON_LABEL: Record<CropSeason, string> = {
  kharif: "Kharif",
  rabi: "Rabi",
  summer: "Summer",
  autumn: "Autumn",
  winter: "Winter",
  whole_year: "Whole year",
};

/** Map/chart season control: a single APY season, or a derived sum of monsoon seasons. */
export type SeasonFilter = CropSeason | "all";

/** Seasons included in the derived “All seasons (sum)” total — never `whole_year`. */
export const SUM_SEASONS: CropSeason[] = ["kharif", "rabi", "summer"];

export const DEFAULT_SEASON_FILTER: SeasonFilter = "all";

export const SEASON_FILTER_LABEL: Record<string, string> = {
  all: "All seasons",
  ...SEASON_LABEL,
};

export const ALL_SEASONS_DISCLAIMER =
  "All seasons sums Kharif + Rabi + Summer for this crop — a derived total, not a DES annual row.";

export function resolveSeasons(filter: SeasonFilter): CropSeason[] {
  return filter === "all" ? SUM_SEASONS : [filter];
}

export function seasonFilterLabel(filter: SeasonFilter): string {
  return filter === "all" ? "All seasons (sum)" : SEASON_LABEL[filter];
}

export function yearStatus(year: AgYear): ApyStatus | undefined {
  return META.years.find((y) => y.year === year)?.status;
}

export function apyForYear(year: AgYear): CropApyYearFile | undefined {
  return APY_BY_YEAR[year];
}

export function filterApy(
  year: AgYear,
  opts: { crop?: CropSlug; season?: CropSeason; dist_lgd?: string } = {},
): CropApyRow[] {
  const file = APY_BY_YEAR[year];
  if (!file) return [];
  return file.rows.filter((row) => {
    if (opts.crop && row.crop !== opts.crop) return false;
    if (opts.season && row.season !== opts.season) return false;
    if (opts.dist_lgd && row.dist_lgd !== opts.dist_lgd) return false;
    return true;
  });
}

export function cropOf(id: string): CropDef | undefined {
  return CROP_DEFS.find((crop) => crop.id === id);
}

/** Prefer whole_year when present for that crop×year; else the documented primary season. */
export function defaultSeason(crop: CropSlug, year: AgYear): CropSeason {
  const rows = filterApy(year, { crop });
  if (rows.some((row) => row.season === "whole_year")) return "whole_year";
  const primary = PRIMARY_SEASON[crop];
  if (rows.some((row) => row.season === primary)) return primary;
  return rows[0]?.season ?? primary;
}

export function seasonsFor(crop: CropSlug, year: AgYear): CropSeason[] {
  return Array.from(new Set(filterApy(year, { crop }).map((row) => row.season))).sort();
}

export type ApySnapshot = {
  area_ha: number;
  production_tonnes: number;
  yield: number | null;
  season: SeasonFilter;
  derived: boolean;
};

function emptySnapshot(season: SeasonFilter): ApySnapshot {
  return {
    area_ha: 0,
    production_tonnes: 0,
    yield: null,
    season,
    derived: season === "all",
  };
}

/** District × crop × year snapshot for a season filter (single season or K+R+S sum). */
export function snapshotForDistrict(
  distLgd: string,
  crop: CropSlug,
  year: AgYear,
  season: SeasonFilter,
): ApySnapshot | null {
  const code = String(distLgd);
  if (!code || code === "0") return null;
  const seasons = resolveSeasons(season);
  let area = 0;
  let production = 0;
  let hit = false;
  for (const part of seasons) {
    const row = filterApy(year, { crop, season: part, dist_lgd: code })[0];
    if (!row) continue;
    hit = true;
    if (row.area_ha != null) area += row.area_ha;
    if (row.production_tonnes != null) production += row.production_tonnes;
  }
  if (!hit) return null;
  const snap = emptySnapshot(season);
  snap.area_ha = area;
  snap.production_tonnes = production;
  snap.yield = area > 0 ? (production * 1000) / area : null;
  return snap;
}

export function rowForDistrict(
  distLgd: string,
  crop: CropSlug,
  year: AgYear,
  season?: CropSeason | SeasonFilter,
): CropApyRow | undefined {
  const code = String(distLgd);
  if (!code || code === "0") return undefined;
  const filter = (season ?? defaultSeason(crop, year)) as SeasonFilter;
  if (filter === "all") {
    const snap = snapshotForDistrict(code, crop, year, "all");
    if (!snap) return undefined;
    return {
      dist_lgd: code,
      crop,
      season: "kharif",
      year,
      area_ha: snap.area_ha,
      production_tonnes: snap.production_tonnes,
      yield: snap.yield ?? undefined,
    };
  }
  return filterApy(year, { crop, season: filter, dist_lgd: code })[0];
}

export function metricValue(row: CropApyRow, metric: CropMetric): number | null {
  if (metric === "area") return row.area_ha ?? null;
  if (metric === "yield") return row.yield ?? null;
  return row.production_tonnes ?? null;
}

export function metricFromSnapshot(snap: ApySnapshot, metric: CropMetric): number | null {
  if (metric === "area") return snap.area_ha > 0 ? snap.area_ha : null;
  if (metric === "production") return snap.production_tonnes > 0 ? snap.production_tonnes : null;
  return snap.yield != null && snap.yield > 0 ? snap.yield : null;
}

export function formatMetric(value: number, metric: CropMetric): string {
  if (metric === "area") return `${Math.round(value).toLocaleString("en-IN")} ha`;
  if (metric === "yield") return `${Math.round(value).toLocaleString("en-IN")} kg/ha`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)} Mt`;
  return `${Math.round(value).toLocaleString("en-IN")} t`;
}

/** Per-district metric values for choropleth paint (supports All-seasons sum). */
export function districtMetricMap(
  crop: CropSlug,
  year: AgYear,
  metric: CropMetric,
  season: SeasonFilter,
): Map<string, number> {
  const out = new Map<string, number>();
  if (season === "all") {
    const codes = new Set<string>();
    for (const part of SUM_SEASONS) {
      for (const row of filterApy(year, { crop, season: part })) {
        if (row.dist_lgd && row.dist_lgd !== "0") codes.add(row.dist_lgd);
      }
    }
    for (const code of codes) {
      const snap = snapshotForDistrict(code, crop, year, "all");
      if (!snap) continue;
      const value = metricFromSnapshot(snap, metric);
      if (value != null && value > 0) out.set(code, value);
    }
    return out;
  }
  for (const row of filterApy(year, { crop, season })) {
    if (!row.dist_lgd || row.dist_lgd === "0") continue;
    const value = metricValue(row, metric);
    if (value != null && value > 0) out.set(row.dist_lgd, value);
  }
  return out;
}

export function valueExtent(
  crop: CropSlug,
  year: AgYear,
  metric: CropMetric,
  season?: CropSeason | SeasonFilter,
): { min: number; max: number } {
  const filter = (season ?? DEFAULT_SEASON_FILTER) as SeasonFilter;
  const values = Array.from(districtMetricMap(crop, year, metric, filter).values());
  if (!values.length) return { min: 0, max: 1 };
  return { min: Math.min(...values), max: Math.max(...values) };
}

function lerpColor(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const mix = (shift: number) => {
    const ca = (pa >> shift) & 255;
    const cb = (pb >> shift) & 255;
    return Math.round(ca + (cb - ca) * t);
  };
  const hex = (n: number) => n.toString(16).padStart(2, "0");
  return `#${hex(mix(16))}${hex(mix(8))}${hex(mix(0))}`;
}

/** Low values are deep umber; high values are leaf-gold. */
export function colorForMetric(value: number, min: number, max: number): string {
  const t =
    max === min
      ? 0.5
      : Math.max(
          0,
          Math.min(1, (Math.log(value + 1) - Math.log(min + 1)) / (Math.log(max + 1) - Math.log(min + 1))),
        );
  if (t < 0.5) return lerpColor("#1c2418", "#5f7a42", t * 2);
  return lerpColor("#5f7a42", "#d8e0a8", (t - 0.5) * 2);
}

export function districtCount(year: AgYear = DEFAULT_YEAR): number {
  return new Set(filterApy(year).map((row) => row.dist_lgd)).size;
}

/** Calendar start of an ag-year label (`2014-15` → 2014). */
export function yearStart(year: AgYear): number {
  const match = /^(\d{4})/.exec(year);
  return match ? Number(match[1]) : Number.NaN;
}

const EXTRA_STATE_LABELS: Record<string, string> = {
  "36": "Telangana",
  "38": "Dadra & Nagar Haveli and Daman & Diu",
};

function titleFromStateId(id: string): string {
  return id
    .split("-")
    .map((part) => (part === "and" ? "and" : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(" ");
}

/** Stable state key for district→state rollups (`state_id`, else `state_lgd`). */
export function stateKeyOf(row: CropApyRow): string {
  if (row.state_id) return row.state_id;
  if (row.state_lgd) return `lgd:${row.state_lgd}`;
  return "unknown";
}

export function stateLabelOf(row: CropApyRow): string {
  if (row.state_id) return titleFromStateId(row.state_id);
  if (row.state_lgd && EXTRA_STATE_LABELS[row.state_lgd]) return EXTRA_STATE_LABELS[row.state_lgd];
  if (row.state_lgd) return `State LGD ${row.state_lgd}`;
  return "Unknown";
}

export type StateYearValue = {
  key: string;
  label: string;
  /** Ag-year → production tonnes (sum of districts). */
  byYear: Record<AgYear, number>;
};

/**
 * District APY → state production series for one crop×season filter across all shipped years.
 * Skips non-joinable `dist_lgd` and null production. `all` sums Kharif+Rabi+Summer only.
 */
export function stateProductionSeries(crop: CropSlug, season: SeasonFilter): StateYearValue[] {
  const byState = new Map<string, StateYearValue>();
  for (const year of AG_YEARS) {
    for (const part of resolveSeasons(season)) {
      for (const row of filterApy(year, { crop, season: part })) {
        if (!row.dist_lgd || row.dist_lgd === "0") continue;
        const value = row.production_tonnes;
        if (value == null || !(value > 0)) continue;
        const key = stateKeyOf(row);
        const current = byState.get(key) ?? { key, label: stateLabelOf(row), byYear: {} };
        current.byYear[year] = (current.byYear[year] ?? 0) + value;
        if (!current.label || current.label === "Unknown") current.label = stateLabelOf(row);
        byState.set(key, current);
      }
    }
  }
  return Array.from(byState.values());
}

export type TrendFacet = {
  key: string;
  label: string;
  points: { year: number; agYear: AgYear; value: number }[];
};

/**
 * Top N states by production in `rankYear` (default latest Final), plus Rest and optional India total.
 */
export function productionTrendFacets(
  crop: CropSlug,
  season: SeasonFilter,
  opts: { topN?: number; rankYear?: AgYear; includeIndia?: boolean } = {},
): { facets: TrendFacet[]; india: TrendFacet | null; rankYear: AgYear } {
  const topN = opts.topN ?? 8;
  const rankYear = opts.rankYear ?? DEFAULT_YEAR;
  const series = stateProductionSeries(crop, season);
  const ranked = [...series].sort((a, b) => (b.byYear[rankYear] ?? 0) - (a.byYear[rankYear] ?? 0));
  const top = ranked.filter((row) => (row.byYear[rankYear] ?? 0) > 0).slice(0, topN);
  const topKeys = new Set(top.map((row) => row.key));
  const restByYear: Record<AgYear, number> = {};
  const indiaByYear: Record<AgYear, number> = {};
  for (const row of series) {
    for (const year of AG_YEARS) {
      const value = row.byYear[year] ?? 0;
      if (!value) continue;
      indiaByYear[year] = (indiaByYear[year] ?? 0) + value;
      if (!topKeys.has(row.key)) restByYear[year] = (restByYear[year] ?? 0) + value;
    }
  }

  const toPoints = (byYear: Record<AgYear, number>) =>
    AG_YEARS.map((agYear) => ({
      year: yearStart(agYear),
      agYear,
      value: byYear[agYear] ?? 0,
    })).filter((point) => Number.isFinite(point.year));

  const facets: TrendFacet[] = top.map((row) => ({
    key: row.key,
    label: row.label,
    points: toPoints(row.byYear),
  }));
  if (Object.values(restByYear).some((value) => value > 0)) {
    facets.push({ key: "rest", label: "Rest of India", points: toPoints(restByYear) });
  }
  const india =
    opts.includeIndia === false
      ? null
      : { key: "india", label: "All India", points: toPoints(indiaByYear) };
  return { facets, india, rankYear };
}

export type StackedYear = {
  agYear: AgYear;
  year: number;
  /** Production tonnes by crop slug. */
  byCrop: Partial<Record<CropSlug, number>>;
  total: number;
};

function productionForScope(
  year: AgYear,
  crop: CropSlug,
  season: SeasonFilter,
  scope: { dist_lgd?: string; stateKey?: string },
): number {
  let total = 0;
  for (const part of resolveSeasons(season)) {
    for (const row of filterApy(year, { crop, season: part, dist_lgd: scope.dist_lgd })) {
      if (!row.dist_lgd || row.dist_lgd === "0") continue;
      if (scope.stateKey && stateKeyOf(row) !== scope.stateKey) continue;
      if (row.production_tonnes != null && row.production_tonnes > 0) total += row.production_tonnes;
    }
  }
  return total;
}

/** Stacked production by crop over years for one district (season filter applied). */
export function districtCropStack(distLgd: string, season: SeasonFilter): StackedYear[] {
  const code = String(distLgd);
  return AG_YEARS.map((agYear) => {
    const byCrop: Partial<Record<CropSlug, number>> = {};
    let total = 0;
    for (const crop of CROPS) {
      const value = productionForScope(agYear, crop, season, { dist_lgd: code });
      if (value > 0) {
        byCrop[crop] = value;
        total += value;
      }
    }
    return { agYear, year: yearStart(agYear), byCrop, total };
  }).filter((row) => Number.isFinite(row.year));
}

/** Stacked production by crop over years for one state key (`state_id` or `lgd:…`). */
export function stateCropStack(stateKey: string, season: SeasonFilter): StackedYear[] {
  return AG_YEARS.map((agYear) => {
    const byCrop: Partial<Record<CropSlug, number>> = {};
    let total = 0;
    for (const crop of CROPS) {
      const value = productionForScope(agYear, crop, season, { stateKey });
      if (value > 0) {
        byCrop[crop] = value;
        total += value;
      }
    }
    return { agYear, year: yearStart(agYear), byCrop, total };
  }).filter((row) => Number.isFinite(row.year));
}

export function focusStateKey(focus: {
  state_id?: string;
  state_lgd?: string;
}): string | null {
  if (focus.state_id) return focus.state_id;
  if (focus.state_lgd) return `lgd:${focus.state_lgd}`;
  return null;
}

export function focusStateLabel(focus: {
  state_id?: string;
  state_lgd?: string;
  stname?: string;
}): string {
  if (focus.state_id) return titleFromStateId(focus.state_id);
  if (focus.state_lgd && EXTRA_STATE_LABELS[focus.state_lgd]) return EXTRA_STATE_LABELS[focus.state_lgd];
  if (focus.stname) return focus.stname;
  if (focus.state_lgd) return `State LGD ${focus.state_lgd}`;
  return "Parent state";
}
