import metaRow from "@/data/mines/meta.json";
import mineRows from "@/data/mines/mines.json";
import safetyNationalRow from "@/data/mines/safety-national.json";
import safetyStateRow from "@/data/mines/safety-state.json";
import type {
  MineAccident,
  MineMineralCategory,
  MineRecord,
  MineSeriesPoint,
  MinesMeta,
  MinesSafetyNationalFile,
  MinesSafetyStateFile,
  SafetySector,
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

export function safetySectorFor(mine: MineRecord | null): SafetySector | "all" {
  if (!mine) return "all";
  return mine.mineral === "coal" ? "coal" : "non_coal";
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
  const rows = SAFETY_STATE.rows.filter((row) => {
    if (row.stateId !== stateId) return false;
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

function nationalFatalities(mine: MineRecord | null): ChartPoint[] {
  const scope = mine?.mineral === "coal" ? "coal_mines" : "all_mines";
  const rows =
    mine?.mineral === "coal"
      ? SAFETY_NATIONAL.rows.filter((row) => row.scope === "coal_mines")
      : SAFETY_NATIONAL.rows.filter((row) => row.scope === "all_mines");
  void scope;
  return rows.map((row) => ({ year: row.year, value: row.fatalities })).sort((a, b) => a.year - b.year);
}

export function productionPoints(mine: MineRecord | null, _stateId: string | null): ChartPoint[] {
  if (mine) {
    const points = seriesOutput(mine);
    if (points.length) return points;
  }
  return [];
}

export function employmentPoints(mine: MineRecord | null, _stateId: string | null): ChartPoint[] {
  if (mine) {
    const points = seriesEmployment(mine);
    if (points.length) return points;
  }
  return [];
}

export function deathTimelinePoints(mine: MineRecord | null, stateId: string | null): ChartPoint[] {
  if (mine?.accidents?.length) return fatalitiesFromMineAccidents(mine);
  const sector = safetySectorFor(mine);
  if (stateId) {
    const statePoints = stateFatalities(stateId, sector);
    if (statePoints.length) return statePoints;
  }
  return nationalFatalities(mine);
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