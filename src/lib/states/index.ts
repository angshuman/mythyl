import essayRows from "@/data/states/essays.json";
import eventRows from "@/data/states/events.json";
import metaRow from "@/data/states/meta.json";
import cpiRow from "@/data/states/cpi.json";
import longRunRow from "@/data/states/longrun.json";
import povertyRow from "@/data/states/poverty.json";
import stateRows from "@/data/states/states.json";
import unionRows from "@/data/states/union.json";
import type {
  IndianState,
  PartyFamily,
  CpiBundle,
  CpiPoint,
  LongRunBundle,
  LongRunPoint,
  PovertyBundle,
  PovertyPoint,
  SeriesPoint,
  StateEssay,
  StateEvent,
  StatesMeta,
  UnionTerm,
  WbPovertyPoint,
} from "./schema";

export * from "./schema";

export const STATES = stateRows as IndianState[];
export const EVENTS = eventRows as StateEvent[];
export const UNION = unionRows as UnionTerm[];
export const ESSAYS = essayRows as StateEssay[];
export const META = metaRow as StatesMeta;
export const POVERTY = povertyRow as PovertyBundle;
export const CPI = cpiRow as CpiBundle;
export const LONGRUN = longRunRow as LongRunBundle;

export const YEAR_MIN = 1947;
export const YEAR_MAX = 2025;
export const SERIES_YEARS = (META.years?.length ? META.years : [1971, 1981, 1991, 2001, 2011, 2016, 2019, 2021, 2023]) as number[];
export const ALL_INDIA_NNI = (META.allIndiaNni ?? [])
  .filter((row) => row.perCapitaRs != null)
  .map((row) => ({ year: row.year, value: row.perCapitaRs as number }));
export const ALL_INDIA_IMR = (META.allIndiaImr ?? [])
  .filter((row) => row.imr != null)
  .map((row) => ({ year: row.year, value: row.imr as number }));
/** Shared x-axis for the stacked state/India charts. Gaps stay as gaps. */
export const CHART_YEAR_MIN = Math.min(SERIES_YEARS[0] ?? 1971, ...ALL_INDIA_IMR.map((row) => row.year));
export const CHART_YEAR_MAX = Math.max(
  SERIES_YEARS[SERIES_YEARS.length - 1] ?? 2023,
  ...ALL_INDIA_NNI.map((row) => row.year),
  ...(CPI.years ?? []),
);

export const STATE_BY_ID = new Map(STATES.map((state) => [state.id, state]));
export const STATE_BY_GEO = new Map(STATES.map((state) => [state.geoName, state]));

export type Metric = "income" | "survival" | "prices" | "foodPrices" | "extreme" | "lmi";
export type PovertyKind = "extreme" | "lmi";
export type CpiKind = "prices" | "foodPrices";

export type StateEra = {
  id: string;
  label: string;
  year: number | null;
  hint: string;
};

export const ERAS: StateEra[] = [
  { id: "all", label: "All years", year: null, hint: "Every political event on the map" },
  ...SERIES_YEARS.map((year) => ({
    id: String(year),
    label: String(year),
    year,
    hint:
      year >= 2011
        ? `SRS infant mortality and per-capita NSDP at 2011–12 prices, ${year}`
        : `SRS infant mortality and current-price per-capita income, ${year}`,
  })),
];

export const POVERTY_YEARS = [2004, 2009, 2011, 2022, 2023] as const;

export const POVERTY_ERAS: StateEra[] = [
  { id: "all", label: "All years", year: null, hint: "Every political event on the map" },
  ...POVERTY_YEARS.map((year) => ({
    id: `poverty-${year}`,
    label: String(year),
    year,
    hint:
      year <= 2011
        ? `Planning Commission Tendulkar headcount, ${year}–${year === 2004 ? "05" : year === 2009 ? "10" : "12"}`
        : `World Bank international lines from HCES ${year}–${year + 1}, national; no published state table`,
  })),
];

export const CPI_YEARS = (CPI.years?.length ? CPI.years : [2016, 2019, 2021, 2023, 2024]) as number[];

export const CPI_ERAS: StateEra[] = [
  { id: "all", label: "All years", year: null, hint: "Every political event on the map" },
  ...CPI_YEARS.map((year) => ({
    id: `cpi-${year}`,
    label: String(year),
    year,
    hint: `Combined CPI (2012=100), calendar-year average, ${year}`,
  })),
];

export function erasFor(metric: Metric): StateEra[] {
  if (metric === "extreme" || metric === "lmi") return POVERTY_ERAS;
  if (metric === "prices" || metric === "foodPrices") return CPI_ERAS;
  return ERAS;
}

export function isPovertyMetric(metric: Metric): metric is PovertyKind {
  return metric === "extreme" || metric === "lmi";
}

export function isCpiMetric(metric: Metric): metric is CpiKind {
  return metric === "prices" || metric === "foodPrices";
}

export function snapEra(metric: Metric, current: StateEra): StateEra {
  const eras = erasFor(metric);
  if (current.year == null) return eras[0];
  const exact = eras.find((item) => item.year === current.year);
  if (exact) return exact;
  const dated = eras.filter((item) => item.year != null);
  let best = dated[dated.length - 1] ?? eras[0];
  let dist = Infinity;
  for (const item of dated) {
    const gap = Math.abs((item.year as number) - current.year);
    if (gap < dist) {
      best = item;
      dist = gap;
    }
  }
  return best;
}

export const PARTY_COLOR: Record<PartyFamily, string> = {
  congress: "#6b8cce",
  janata: "#c9a227",
  nda: "#c47a3a",
  upa: "#7eb8a0",
  left: "#b54a3a",
  regional: "#8fd0b2",
  other: "#9a937e",
};

export function stateById(id: string): IndianState | undefined {
  return STATE_BY_ID.get(id);
}

export function stateByGeo(name: string): IndianState | undefined {
  return STATE_BY_GEO.get(name);
}

export function allStates(): IndianState[] {
  return STATES;
}

export function allEvents(): StateEvent[] {
  return EVENTS;
}

function nearest(points: SeriesPoint[], year: number, key: "imr" | "perCapitaRs"): SeriesPoint | null {
  let best: SeriesPoint | null = null;
  let dist = Infinity;
  for (const point of points) {
    if (point[key] == null) continue;
    const gap = Math.abs(point.year - year);
    if (gap < dist) {
      best = point;
      dist = gap;
    }
  }
  return best;
}

export function imrOf(state: IndianState, year: number): number | null {
  const point = nearest(state.series, year, "imr");
  return point?.imr ?? null;
}

export function incomeOf(state: IndianState, year?: number): number | null {
  if (year == null) {
    const point = [...state.series].reverse().find((row) => row.perCapitaRs != null);
    return point?.perCapitaRs ?? null;
  }
  const point = nearest(state.series, year, "perCapitaRs");
  return point?.perCapitaRs ?? null;
}

export function incomePrice(state: IndianState, year?: number): "current" | "2011-12" | null {
  const target = year ?? SERIES_YEARS[SERIES_YEARS.length - 1];
  const point = nearest(state.series, target, "perCapitaRs");
  return point?.price ?? null;
}

export function nniOf(year: number): number | null {
  const point = nearest(META.allIndiaNni ?? [], year, "perCapitaRs");
  return point?.perCapitaRs ?? null;
}

export function indiaImrOf(year: number): number | null {
  const point = nearest(META.allIndiaImr ?? [], year, "imr");
  return point?.imr ?? null;
}

export function tendulkarIndiaOf(year: number): { year: number; pct: number; mn: number } | null {
  if (year > 2012) return null;
  let best: { year: number; pct: number; mn: number } | null = null;
  let dist = Infinity;
  for (const row of POVERTY.allIndia.tendulkar) {
    const gap = Math.abs(row.year - year);
    if (gap < dist) {
      best = row;
      dist = gap;
    }
  }
  if (!best || dist > 2) return null;
  return best;
}

export function sparkImr(state: IndianState): { year: number; value: number }[] {
  return state.series
    .filter((row) => row.imr != null)
    .map((row) => ({ year: row.year, value: row.imr as number }));
}

export function sparkIncome(state: IndianState): { year: number; value: number }[] {
  return state.series
    .filter((row) => row.perCapitaRs != null && row.price === "2011-12")
    .map((row) => ({ year: row.year, value: row.perCapitaRs as number }));
}

export function eventsForState(state: IndianState): StateEvent[] {
  return EVENTS.filter(
    (event) => event.states.includes("*") || event.states.includes(state.name) || event.states.includes(state.geoName),
  ).sort((a, b) => a.year - b.year);
}

export function unionAt(year: number): UnionTerm | undefined {
  return UNION.find((term) => term.start <= year && (term.end == null || term.end >= year));
}

export function cmAt(state: IndianState, year: number) {
  return state.politics.find((spell) => spell.start <= year && (spell.end == null || spell.end >= year));
}

export function incomeExtent(year?: number): { min: number; max: number } {
  const values = STATES.map((state) => incomeOf(state, year)).filter((value): value is number => value != null);
  return { min: Math.min(...values), max: Math.max(...values) };
}

export function imrExtent(year: number): { min: number; max: number } {
  const values = STATES.map((state) => imrOf(state, year)).filter((value): value is number => value != null);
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

/** Low income is dark umber; high income is paper-gold. */
export function colorForIncome(value: number, min: number, max: number): string {
  const t = max === min ? 0.5 : Math.max(0, Math.min(1, (Math.log(value) - Math.log(min)) / (Math.log(max) - Math.log(min))));
  if (t < 0.5) return lerpColor("#241c16", "#7a5a38", t * 2);
  return lerpColor("#7a5a38", "#e6d3a4", (t - 0.5) * 2);
}

/** Low IMR (better survival) is deep teal; high IMR is lac. */
export function colorForImr(value: number, min: number, max: number): string {
  const t = max === min ? 0.5 : Math.max(0, Math.min(1, (value - min) / (max - min)));
  if (t < 0.5) return lerpColor("#2a4a44", "#8a9a62", t * 2);
  return lerpColor("#8a9a62", "#7f4540", (t - 0.5) * 2);
}

export function formatRupees(value: number): string {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

export function formatAxisRupees(value: number): string {
  if (value >= 100000) {
    const lakh = value / 100000;
    return Number.isInteger(lakh) ? `₹${lakh}L` : `₹${lakh.toFixed(1)}L`;
  }
  if (value >= 1000) return `₹${Math.round(value / 1000)}k`;
  return `₹${Math.round(value)}`;
}

export function formatImr(value: number): string {
  return `${value} / 1,000`;
}

export function povertyOf(state: IndianState, year: number): PovertyPoint | null {
  const rows = POVERTY.states[state.id] ?? [];
  let best: PovertyPoint | null = null;
  let dist = Infinity;
  for (const row of rows) {
    if (row.tendulkarMn == null && row.tendulkarPct == null) continue;
    const gap = Math.abs(row.year - year);
    if (gap < dist) {
      best = row;
      dist = gap;
    }
  }
  if (!best || dist > 2) return null;
  return best;
}

export function poorCountOf(state: IndianState, year: number): number | null {
  if (year > 2012) return null;
  return povertyOf(state, year)?.tendulkarMn ?? null;
}

export function poorPctOf(state: IndianState, year: number): number | null {
  if (year > 2012) return null;
  return povertyOf(state, year)?.tendulkarPct ?? null;
}

export function sparkPoor(state: IndianState): { year: number; value: number }[] {
  return (POVERTY.states[state.id] ?? [])
    .filter((row) => row.tendulkarMn != null)
    .map((row) => ({ year: row.year, value: row.tendulkarMn as number }));
}

export function sparkPoorPct(state: IndianState): { year: number; value: number }[] {
  return (POVERTY.states[state.id] ?? [])
    .filter((row) => row.tendulkarPct != null)
    .map((row) => ({ year: row.year, value: row.tendulkarPct as number }));
}

export const ALL_INDIA_TENDULKAR = POVERTY.allIndia.tendulkar.map((row) => ({
  year: row.year,
  value: row.mn,
}));

export const ALL_INDIA_TENDULKAR_PCT = POVERTY.allIndia.tendulkar.map((row) => ({
  year: row.year,
  value: row.pct,
}));

export const ALL_INDIA_EXTREME = POVERTY.allIndia.wbExtreme.map((row) => ({
  year: row.year,
  value: row.mn,
}));

export const ALL_INDIA_EXTREME_PCT = POVERTY.allIndia.wbExtreme.map((row) => ({
  year: row.year,
  value: row.pct,
}));

export const ALL_INDIA_LMI = POVERTY.allIndia.wbLmi.map((row) => ({
  year: row.year,
  value: row.mn,
}));

export const ALL_INDIA_LMI_PCT = POVERTY.allIndia.wbLmi.map((row) => ({
  year: row.year,
  value: row.pct,
}));

export const POVERTY_OLDER = POVERTY.sources.filter((source) => source.series === "older");
export const POVERTY_NEWER = POVERTY.sources.filter((source) => source.series === "newer");

export function wbAt(year: number, kind: PovertyKind): WbPovertyPoint | null {
  const rows = kind === "extreme" ? POVERTY.allIndia.wbExtreme : POVERTY.allIndia.wbLmi;
  let best: WbPovertyPoint | null = null;
  let dist = Infinity;
  for (const row of rows) {
    const gap = Math.abs(row.year - year);
    if (gap < dist) {
      best = row;
      dist = gap;
    }
  }
  return best;
}

export function poorCountExtent(year: number): { min: number; max: number } {
  const values = STATES.map((state) => poorCountOf(state, year)).filter((value): value is number => value != null);
  if (!values.length) return { min: 0, max: 1 };
  return { min: Math.min(...values), max: Math.max(...values) };
}

/** Few poor is paper-gold; many poor is lac. Log scale so UP does not wash out Goa. */
export function colorForPoorCount(value: number, min: number, max: number): string {
  const lo = Math.max(min, 0.01);
  const t = max === lo ? 0.5 : Math.max(0, Math.min(1, (Math.log(value) - Math.log(lo)) / (Math.log(max) - Math.log(lo))));
  if (t < 0.5) return lerpColor("#e6d3a4", "#c47a3a", t * 2);
  return lerpColor("#c47a3a", "#7f4540", (t - 0.5) * 2);
}

export function formatPeople(mn: number): string {
  if (mn >= 10) {
    const crore = mn / 10;
    return `${crore.toLocaleString("en-IN", { maximumFractionDigits: crore >= 10 ? 1 : 2 })} crore`;
  }
  if (mn >= 0.1) return `${(mn * 10).toLocaleString("en-IN", { maximumFractionDigits: 1 })} lakh`;
  return `${Math.round(mn * 100000).toLocaleString("en-IN")} people`;
}

export function formatAxisPeople(mn: number): string {
  if (mn <= 0) return "0";
  if (mn >= 10) return `${Math.round(mn / 10)} cr`;
  if (mn >= 1) return `${mn.toFixed(0)} mn`;
  if (mn >= 0.1) return `${Math.round(mn * 10)} L`;
  return `${Math.round(mn * 100)}k`;
}

export function formatPct(value: number): string {
  return `${value.toLocaleString("en-IN", { maximumFractionDigits: 1 })}%`;
}

function cpiPointAt(state: IndianState, year: number): CpiPoint | null {
  const rows = CPI.states[state.id] ?? [];
  let best: CpiPoint | null = null;
  let dist = Infinity;
  for (const row of rows) {
    const gap = Math.abs(row.year - year);
    if (gap < dist) {
      best = row;
      dist = gap;
    }
  }
  if (!best || dist > 2) return null;
  return best;
}

export function cpiCombinedOf(state: IndianState, year: number): number | null {
  return cpiPointAt(state, year)?.cpiCombined ?? null;
}

export function cpiFoodOf(state: IndianState, year: number): number | null {
  return cpiPointAt(state, year)?.cpiFood ?? null;
}

export function cpiValueOf(state: IndianState, year: number, metric: CpiKind): number | null {
  return metric === "prices" ? cpiCombinedOf(state, year) : cpiFoodOf(state, year);
}

export function indiaCpiCombinedOf(year: number): number | null {
  const rows = CPI.allIndia ?? [];
  let best: CpiPoint | null = null;
  let dist = Infinity;
  for (const row of rows) {
    if (row.cpiCombined == null) continue;
    const gap = Math.abs(row.year - year);
    if (gap < dist) {
      best = row;
      dist = gap;
    }
  }
  if (!best || dist > 2) return null;
  return best.cpiCombined ?? null;
}

export function indiaCpiFoodOf(year: number): number | null {
  const rows = CPI.allIndia ?? [];
  let best: CpiPoint | null = null;
  let dist = Infinity;
  for (const row of rows) {
    if (row.cpiFood == null) continue;
    const gap = Math.abs(row.year - year);
    if (gap < dist) {
      best = row;
      dist = gap;
    }
  }
  if (!best || dist > 2) return null;
  return best.cpiFood ?? null;
}

export function sparkCpiCombined(state: IndianState): { year: number; value: number }[] {
  return (CPI.states[state.id] ?? [])
    .filter((row) => row.cpiCombined != null)
    .map((row) => ({ year: row.year, value: row.cpiCombined as number }));
}

export function sparkCpiFood(state: IndianState): { year: number; value: number }[] {
  return (CPI.states[state.id] ?? [])
    .filter((row) => row.cpiFood != null)
    .map((row) => ({ year: row.year, value: row.cpiFood as number }));
}

export const ALL_INDIA_CPI_COMBINED = (CPI.allIndia ?? [])
  .filter((row) => row.cpiCombined != null)
  .map((row) => ({ year: row.year, value: row.cpiCombined as number }));

export const ALL_INDIA_CPI_FOOD = (CPI.allIndia ?? [])
  .filter((row) => row.cpiFood != null)
  .map((row) => ({ year: row.year, value: row.cpiFood as number }));

export function cpiExtent(year: number, metric: CpiKind): { min: number; max: number } {
  const values = STATES.map((state) => cpiValueOf(state, year, metric)).filter((value): value is number => value != null);
  if (!values.length) return { min: 100, max: 100 };
  return { min: Math.min(...values), max: Math.max(...values) };
}

/** Higher index = higher nominal cost of basket. */
export function colorForCpi(value: number, min: number, max: number): string {
  const t = max === min ? 0.5 : Math.max(0, Math.min(1, (value - min) / (max - min)));
  if (t < 0.5) return lerpColor("#243028", "#6a8a72", t * 2);
  return lerpColor("#6a8a72", "#d4a574", (t - 0.5) * 2);
}

export function formatCpiIndex(value: number): string {
  return value.toLocaleString("en-IN", { maximumFractionDigits: 1 });
}

export function formatMultiple(value: number): string {
  if (value >= 100) return `${Math.round(value)}×`;
  return `${value.toLocaleString("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`;
}

export function formatLongRunCpi(value: number): string {
  return value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function indexedSeries(points: LongRunPoint[], indexYear: number): { year: number; value: number; raw: number }[] {
  const base = points.find((point) => point.year === indexYear)?.value;
  if (base == null || base === 0) return [];
  return points.map((point) => ({ year: point.year, value: point.value / base, raw: point.value }));
}

export const LONGRUN_CPI = indexedSeries(LONGRUN.cpi.points, LONGRUN.indexYear);
export const LONGRUN_NOMINAL = indexedSeries(LONGRUN.nominalGdpPerCapita.points, LONGRUN.indexYear);
export const LONGRUN_REAL = indexedSeries(LONGRUN.realGdpPerCapita.points, LONGRUN.indexYear);

export function longRunAt(year: number) {
  const cpi = LONGRUN_CPI.find((point) => point.year === year);
  const nominal = LONGRUN_NOMINAL.find((point) => point.year === year);
  const real = LONGRUN_REAL.find((point) => point.year === year);
  if (!cpi || !nominal || !real) return null;
  return { year, cpi, nominal, real };
}

export function longRunEnd() {
  const last = LONGRUN.cpi.points[LONGRUN.cpi.points.length - 1]?.year ?? LONGRUN.indexYear;
  return longRunAt(last);
}

export function formatAxisCpi(value: number): string {
  return Math.round(value).toLocaleString("en-IN");
}

export function partyBands(state: IndianState, fromYear: number, toYear: number) {
  return state.politics
    .map((spell) => {
      const start = Math.max(spell.start, fromYear);
      const end = Math.min(spell.end ?? YEAR_MAX, toYear);
      if (end <= start) return null;
      return {
        start,
        end,
        color: PARTY_COLOR[spell.partyFamily],
        label: `${spell.cm} · ${spell.party}`,
        party: spell.party,
        partyFamily: spell.partyFamily,
      };
    })
    .filter((band): band is NonNullable<typeof band> => band != null);
}

export type PartyYear = {
  year: number;
  cm: string | null;
  party: string | null;
  partyFamily: PartyFamily | null;
  color: string | null;
};

export function partyYears(state: IndianState, fromYear = YEAR_MIN, toYear = YEAR_MAX): PartyYear[] {
  if (!state.politics.length) return [];
  const firstSpell = state.politics[0]?.start;
  const start = Math.max(fromYear, Math.min(state.formed ?? fromYear, firstSpell ?? fromYear));
  const rows: PartyYear[] = [];
  for (let year = start; year <= toYear; year += 1) {
    const spell = cmAt(state, year);
    rows.push({
      year,
      cm: spell?.cm ?? null,
      party: spell?.party ?? null,
      partyFamily: spell?.partyFamily ?? null,
      color: spell ? PARTY_COLOR[spell.partyFamily] : null,
    });
  }
  return rows;
}

export function unionYears(fromYear = YEAR_MIN, toYear = YEAR_MAX): PartyYear[] {
  const rows: PartyYear[] = [];
  for (let year = fromYear; year <= toYear; year += 1) {
    const term = unionAt(year);
    rows.push({
      year,
      cm: term?.name ?? null,
      party: term?.party ?? null,
      partyFamily: term?.partyFamily ?? null,
      color: term ? PARTY_COLOR[term.partyFamily] : null,
    });
  }
  return rows;
}

export function eventInEra(event: StateEvent, era: StateEra): boolean {
  if (era.year == null) return true;
  return event.year <= era.year;
}
