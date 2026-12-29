import metaRow from "@/data/mines/meta.json";
import mineRows from "@/data/mines/mines.json";
import safetyNationalRow from "@/data/mines/safety-national.json";
import safetyStateRow from "@/data/mines/safety-state.json";
import type {
  MineAccident,
  MineMineralCategory,
  MineRecord,
  MineSeriesPoint,
  MineStatus,
  MinesMeta,
  MinesSafetyNationalFile,
  MinesSafetyStateFile,
  SafetyScope,
  SafetySector,
  SourceRef,
} from "./schema";

export * from "./schema";

export const META = metaRow as MinesMeta;
export const MINES = mineRows as MineRecord[];
export const SAFETY_NATIONAL = safetyNationalRow as MinesSafetyNationalFile;
export const SAFETY_STATE = safetyStateRow as MinesSafetyStateFile;

export const CHART_MIN = SAFETY_STATE.years[0] ?? 1990;
export const CHART_MAX = SAFETY_STATE.years[SAFETY_STATE.years.length - 1] ?? 2024;

export type MineralGroup = "coal" | "metal" | "industrial" | "other";

export const MINERAL_COLOR: Record<MineMineralCategory, string> = {
  coal: "#6a6a6a",
  iron_ore: "#c47a3a",
  bauxite: "#c9a227",
  manganese: "#9a6a4a",
  copper: "#b87333",
  chromite: "#5a6a5a",
  lead_zinc: "#8a9aaa",
  limestone: "#a8b0b8",
  gold: "#d4b84a",
  other_metallic: "#b8a88a",
};

export const GROUP_COLOR: Record<MineralGroup, string> = {
  coal: "#6a6a6a",
  metal: "#c47a3a",
  industrial: "#a8b0b8",
  other: "#b8a88a",
};

const GROUP_LABEL: Record<MineralGroup, string> = {
  coal: "Coal",
  metal: "Metallic",
  industrial: "Industrial",
  other: "Other",
};

export const MINERAL_DEFS = META.minerals.map((row) => ({
  ...row,
  color: MINERAL_COLOR[row.id],
  group: mineralGroup(row.id),
}));

export const MINERAL_GROUPS: { id: MineralGroup; label: string; color: string }[] = (
  ["coal", "metal", "industrial", "other"] as MineralGroup[]
).map((id) => ({ id, label: GROUP_LABEL[id], color: GROUP_COLOR[id] }));

export function mineralGroup(mineral: MineMineralCategory): MineralGroup {
  if (mineral === "coal") return "coal";
  if (mineral === "limestone") return "industrial";
  if (mineral === "other_metallic") return "other";
  return "metal";
}

export function mineralLabel(id: MineMineralCategory): string {
  return META.minerals.find((row) => row.id === id)?.label ?? id;
}

export function mineralColor(id: MineMineralCategory): string {
  return MINERAL_COLOR[id] ?? "#b8a88a";
}

export function mineById(id: string): MineRecord | undefined {
  return MINES.find((mine) => mine.id === id);
}

export function mineAccidents(mine: MineRecord): MineAccident[] {
  return mine.accidents ?? [];
}

export const ACCIDENT_RED = "#e85d4c";

export type MineAccidentEvent = {
  id: string;
  mine: MineRecord;
  accident: MineAccident;
};

export function accidentEventId(mineId: string, accident: MineAccident): string {
  return `${mineId}-${accident.year}-${accident.month ?? 0}`;
}

export function hasAccidents(mine: MineRecord): boolean {
  return mineAccidents(mine).length > 0;
}

export function accidentEvents(mines: readonly MineRecord[] = MINES): MineAccidentEvent[] {
  const rows: MineAccidentEvent[] = [];
  for (const mine of mines) {
    for (const accident of mineAccidents(mine)) {
      rows.push({
        id: accidentEventId(mine.id, accident),
        mine,
        accident,
      });
    }
  }
  return rows.sort((a, b) => {
    if (a.accident.year !== b.accident.year) return a.accident.year - b.accident.year;
    const months = (a.accident.month ?? 0) - (b.accident.month ?? 0);
    if (months) return months;
    return a.mine.name.localeCompare(b.mine.name);
  });
}

const ALL_ACCIDENT_YEARS = accidentEvents().map((row) => row.accident.year);
export const ACCIDENT_YEAR_MIN = ALL_ACCIDENT_YEARS.length ? Math.min(...ALL_ACCIDENT_YEARS) : 1936;
export const ACCIDENT_YEAR_MAX = ALL_ACCIDENT_YEARS.length ? Math.max(...ALL_ACCIDENT_YEARS) : 2026;

export function safetySectorFor(mine: MineRecord | null): SafetySector | "all" {
  if (!mine) return "all";
  return mine.mineral === "coal" ? "coal" : "non_coal";
}

/** Parliamentary DGMS tables keep Telangana separate; the atlas polygon is Andhra Pradesh. */
export function dgmsStateIds(stateId: string): string[] {
  if (stateId === "andhra-pradesh") return ["andhra-pradesh", "telangana"];
  return [stateId];
}

export function sectorFromMinerals(minerals: readonly MineMineralCategory[]): SafetySector | "all" {
  const coalOn = minerals.includes("coal");
  const nonCoalOn = minerals.some((id) => id !== "coal");
  if (coalOn && !nonCoalOn) return "coal";
  if (!coalOn && nonCoalOn) return "non_coal";
  return "all";
}

export function atYear<T extends { year: number }>(points: T[] | undefined, year: number): T | undefined {
  if (!points?.length) return undefined;
  let best: T | undefined;
  for (const point of points) {
    if (point.year <= year && (!best || point.year > best.year)) best = point;
  }
  return best ?? points[0];
}

export function latest<T extends { year: number }>(points: T[] | undefined): T | undefined {
  if (!points?.length) return undefined;
  return points.reduce((a, b) => (b.year > a.year ? b : a));
}

type ChartPoint = { year: number; value: number };

function seriesOutput(mine: MineRecord): ChartPoint[] {
  return (mine.series ?? [])
    .filter((row) => row.output != null)
    .map((row) => ({ year: row.year, value: row.output! }))
    .sort((a, b) => a.year - b.year);
}

function seriesEmployment(mine: MineRecord): ChartPoint[] {
  return (mine.series ?? [])
    .filter((row) => row.employment != null)
    .map((row) => ({ year: row.year, value: row.employment! }))
    .sort((a, b) => a.year - b.year);
}

function fatalitiesFromMineAccidents(mine: MineRecord): ChartPoint[] {
  const byYear = new Map<number, number>();
  for (const row of mineAccidents(mine)) {
    const deaths = row.deaths ?? 0;
    if (deaths <= 0) continue;
    byYear.set(row.year, (byYear.get(row.year) ?? 0) + deaths);
  }
  return [...byYear.entries()]
    .map(([year, value]) => ({ year, value }))
    .sort((a, b) => a.year - b.year);
}

function stateFatalities(stateId: string, sector: SafetySector | "all"): ChartPoint[] {
  const ids = new Set(dgmsStateIds(stateId));
  const rows = SAFETY_STATE.rows.filter((row) => {
    if (!row.stateId || !ids.has(row.stateId)) return false;
    if (sector === "all") return true;
    return row.sector === sector;
  });
  const byYear = new Map<number, number>();
  for (const row of rows) {
    byYear.set(row.year, (byYear.get(row.year) ?? 0) + row.fatalities);
  }
  return [...byYear.entries()]
    .map(([year, value]) => ({ year, value }))
    .sort((a, b) => a.year - b.year);
}

function scopeFor(sector: SafetySector | "all"): SafetyScope {
  if (sector === "coal") return "coal_mines";
  if (sector === "non_coal") return "non_coal";
  return "all_mines";
}

function nationalFatalities(sector: SafetySector | "all"): ChartPoint[] {
  const scope = scopeFor(sector);
  return SAFETY_NATIONAL.rows
    .filter((row) => row.scope === scope)
    .map((row) => ({ year: row.year, value: row.fatalities }))
    .sort((a, b) => a.year - b.year);
}

export function fatalitySeries(
  mine: MineRecord | null,
  stateId: string | null,
  sector: SafetySector | "all",
): ChartPoint[] {
  if (mine) return fatalitiesFromMineAccidents(mine);
  if (stateId) return stateFatalities(stateId, sector);
  return nationalFatalities(sector);
}

export function compareFatalitySeries(
  mine: MineRecord | null,
  stateId: string | null,
  sector: SafetySector | "all",
): ChartPoint[] {
  if (mine || sector !== "all") return [];
  if (stateId) return stateFatalities(stateId, "non_coal");
  return nationalFatalities("non_coal");
}

export function primaryFatalitySeries(
  mine: MineRecord | null,
  stateId: string | null,
  sector: SafetySector | "all",
): ChartPoint[] {
  if (mine) return fatalitiesFromMineAccidents(mine);
  if (sector === "all") {
    if (stateId) return stateFatalities(stateId, "coal");
    return nationalFatalities("coal");
  }
  return fatalitySeries(mine, stateId, sector);
}

export function productionPoints(mine: MineRecord | null): ChartPoint[] {
  return mine ? seriesOutput(mine) : [];
}

export function employmentPoints(mine: MineRecord | null): ChartPoint[] {
  return mine ? seriesEmployment(mine) : [];
}

export function namedAccidentPoints(mines: readonly MineRecord[]): ChartPoint[] {
  const byYear = new Map<number, number>();
  for (const mine of mines) {
    for (const row of mineAccidents(mine)) {
      if (row.deaths == null || row.deaths <= 0) continue;
      byYear.set(row.year, (byYear.get(row.year) ?? 0) + row.deaths);
    }
  }
  return [...byYear.entries()]
    .map(([year, value]) => ({ year, value }))
    .sort((a, b) => a.year - b.year);
}

export function deathTimelinePoints(
  mine: MineRecord | null,
  stateId: string | null,
  mines: readonly MineRecord[] = MINES,
  sector: SafetySector | "all" = "all",
): ChartPoint[] {
  if (mine) return fatalitiesFromMineAccidents(mine);
  const points = fatalitySeries(mine, stateId, sector);
  if (points.length) return points;
  if (stateId) return namedAccidentPoints(mines.filter((row) => row.states.includes(stateId)));
  return [];
}

export function fatalitySources(
  mine: MineRecord | null,
  stateId: string | null,
  sector: SafetySector | "all",
): SourceRef[] {
  if (mine) {
    const seen = new Set<string>();
    const rows: SourceRef[] = [];
    for (const accident of mineAccidents(mine)) {
      for (const source of accident.sources) {
        if (seen.has(source.url)) continue;
        seen.add(source.url);
        rows.push(source);
      }
    }
    return rows;
  }
  const seen = new Set<string>();
  const rows: SourceRef[] = [];
  if (stateId) {
    const ids = new Set(dgmsStateIds(stateId));
    for (const row of SAFETY_STATE.rows) {
      if (!row.stateId || !ids.has(row.stateId)) continue;
      if (sector !== "all" && row.sector !== sector) continue;
      for (const source of row.sources) {
        if (seen.has(source.url)) continue;
        seen.add(source.url);
        rows.push(source);
      }
    }
    return rows;
  }
  for (const row of SAFETY_NATIONAL.rows) {
    if (sector === "coal" && row.scope !== "coal_mines") continue;
    if (sector === "non_coal" && row.scope !== "non_coal") continue;
    if (sector === "all" && row.scope === "all_mines" && row.year < 2015) continue;
    for (const source of row.sources) {
      if (seen.has(source.url)) continue;
      seen.add(source.url);
      rows.push(source);
    }
  }
  return rows;
}

export const STATUS_LABEL: Record<MineStatus, string> = {
  operating: "Operating",
  closed: "Closed",
  care_and_maintenance: "Care and maintenance",
  unknown: "Unknown",
};

const STATUS_ORDER: MineStatus[] = ["operating", "closed", "care_and_maintenance", "unknown"];

export type MineOutputPoint = {
  mine: MineRecord;
  year: number;
  value: number;
  unit: string;
  periodLabel?: string;
};

export type MineEmploymentPoint = {
  mine: MineRecord;
  year: number;
  value: number;
  note?: string;
};

export function latestOutput(mine: MineRecord): MineOutputPoint | null {
  const rows = (mine.series ?? []).filter((row) => row.output != null);
  const row = latest(rows);
  if (!row || row.output == null) return null;
  return {
    mine,
    year: row.year,
    value: row.output,
    unit: row.outputUnit ?? "Mt",
    periodLabel: row.periodLabel,
  };
}

export function latestEmployment(mine: MineRecord): MineEmploymentPoint | null {
  const rows = (mine.series ?? []).filter((row) => row.employment != null);
  const row = latest(rows);
  if (!row || row.employment == null) return null;
  return { mine, year: row.year, value: row.employment, note: row.employmentNote };
}

export type AtlasStats = {
  sites: number;
  states: number;
  byMineral: { id: MineMineralCategory; label: string; color: string; count: number }[];
  byGroup: { id: MineralGroup; label: string; color: string; count: number }[];
  byStatus: { id: MineStatus; label: string; count: number }[];
  accidents: number;
  accidentDeaths: number;
  outputs: MineOutputPoint[];
  employment: MineEmploymentPoint[];
};

export function atlasStats(mines: readonly MineRecord[]): AtlasStats {
  const byMineralMap = new Map<MineMineralCategory, number>();
  const byGroupMap = new Map<MineralGroup, number>();
  const byStatusMap = new Map<MineStatus, number>();
  const stateIds = new Set<string>();
  let accidents = 0;
  let accidentDeaths = 0;
  const outputs: MineOutputPoint[] = [];
  const employment: MineEmploymentPoint[] = [];
  for (const mine of mines) {
    for (const id of mine.states) stateIds.add(id);
    byMineralMap.set(mine.mineral, (byMineralMap.get(mine.mineral) ?? 0) + 1);
    const group = mineralGroup(mine.mineral);
    byGroupMap.set(group, (byGroupMap.get(group) ?? 0) + 1);
    byStatusMap.set(mine.status, (byStatusMap.get(mine.status) ?? 0) + 1);
    const rows = mineAccidents(mine);
    accidents += rows.length;
    for (const row of rows) {
      if (row.deaths) accidentDeaths += row.deaths;
    }
    const output = latestOutput(mine);
    if (output) outputs.push(output);
    const jobs = latestEmployment(mine);
    if (jobs) employment.push(jobs);
  }
  return {
    sites: mines.length,
    states: stateIds.size,
    byMineral: MINERAL_DEFS.map((row) => ({
      id: row.id,
      label: row.label,
      color: row.color,
      count: byMineralMap.get(row.id) ?? 0,
    })).filter((row) => row.count > 0),
    byGroup: MINERAL_GROUPS.map((row) => ({
      ...row,
      count: byGroupMap.get(row.id) ?? 0,
    })).filter((row) => row.count > 0),
    byStatus: STATUS_ORDER.filter((id) => byStatusMap.get(id)).map((id) => ({
      id,
      label: STATUS_LABEL[id],
      count: byStatusMap.get(id) ?? 0,
    })),
    accidents,
    accidentDeaths,
    outputs,
    employment,
  };
}

export function outputUnit(mine: MineRecord | null): string {
  const row = mine?.series?.find((point) => point.outputUnit);
  return row?.outputUnit ?? "Mt";
}

export function formatOutput(value: number, unit: string): string {
  if (unit === "Mt") {
    if (value >= 100) return `${value.toFixed(0)} Mt`;
    if (value >= 10) return `${value.toFixed(1)} Mt`;
    return `${value.toFixed(2)} Mt`;
  }
  return `${value.toLocaleString("en-IN")} ${unit}`;
}

export function formatMt(value: number): string {
  return formatOutput(value, "Mt");
}

export function formatThousands(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(0)}k`;
  return value.toLocaleString("en-IN");
}

export function formatDeaths(value: number): string {
  return value >= 1000 ? `${(value / 1000).toFixed(1)}k dead` : `${value} dead`;
}

export function latestSeriesPoint(mine: MineRecord): MineSeriesPoint | undefined {
  return latest(mine.series);
}