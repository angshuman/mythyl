import categoryRows from "@/data/mines/categories.json";
import mineralRows from "@/data/mines/minerals.json";
import metaRow from "@/data/mines/meta.json";
import mineRows from "@/data/mines/mines.json";
import statsRow from "@/data/mines/statistics.json";
import type {
  MineAccident,
  MineCategoryDef,
  MineCategoryId,
  MineMineralDef,
  MineMineralId,
  MineRecord,
  MineTimePoint,
  MinesMeta,
  MinesStatistics,
} from "./schema";

export * from "./schema";

export const MINES = mineRows as MineRecord[];
export const CATEGORIES = categoryRows as MineCategoryDef[];
export const MINERALS = mineralRows as MineMineralDef[];
export const META = metaRow as MinesMeta;
export const STATS = statsRow as MinesStatistics;

export const CHART_MIN = STATS.chartMin;
export const CHART_MAX = STATS.chartMax;

export const CATEGORY_BY_ID = new Map(CATEGORIES.map((row) => [row.id, row]));
export const MINERAL_BY_ID = new Map(MINERALS.map((row) => [row.id, row]));

export function mineById(id: string): MineRecord | undefined {
  return MINES.find((mine) => mine.id === id);
}

export function mineralOf(mine: MineRecord): MineMineralDef {
  return (
    MINERAL_BY_ID.get(mine.mineral) ?? {
      id: mine.mineral,
      label: mine.mineral,
      category: "other",
      color: "#b8a88a",
    }
  );
}

export function categoryOfMineral(mineral: MineMineralDef): MineCategoryDef {
  return (
    CATEGORY_BY_ID.get(mineral.category) ?? {
      id: mineral.category,
      label: mineral.category,
      color: "#b8a88a",
    }
  );
}

export function mineralColor(id: MineMineralId): string {
  return MINERAL_BY_ID.get(id)?.color ?? "#b8a88a";
}

export function categoryColor(id: MineCategoryId): string {
  return CATEGORY_BY_ID.get(id)?.color ?? "#b8a88a";
}

export function mineAccidents(mine: MineRecord): MineAccident[] {
  return mine.accidents ?? [];
}

export function accidentsForScope(
  mine: MineRecord | null,
  stateId: string | null,
): MineAccident[] {
  if (mine?.accidents?.length) return mine.accidents;
  return [];
}

export function atYear(points: MineTimePoint[] | undefined, year: number): MineTimePoint | undefined {
  if (!points?.length) return undefined;
  let best: MineTimePoint | undefined;
  for (const point of points) {
    if (point.year <= year && (!best || point.year > best.year)) best = point;
  }
  return best ?? points[0];
}

export function latest(points: MineTimePoint[] | undefined): MineTimePoint | undefined {
  if (!points?.length) return undefined;
  return points.reduce((a, b) => (b.year > a.year ? b : a));
}

export function stateSeries(stateId: string | null): MinesStatistics["states"][string] | undefined {
  if (!stateId) return undefined;
  return STATS.states[stateId];
}

export function deathTimelinePoints(mine: MineRecord | null, stateId: string | null): MineTimePoint[] {
  if (mine?.accidents?.length) {
    const byYear = new Map<number, number>();
    for (const row of mine.accidents) {
      const deaths = row.deaths ?? 0;
      if (deaths <= 0) continue;
      byYear.set(row.year, (byYear.get(row.year) ?? 0) + deaths);
    }
    return [...byYear.entries()]
      .map(([year, value]) => ({ year, value }))
      .sort((a, b) => a.year - b.year);
  }
  const state = stateId ? STATS.states[stateId]?.accidentDeaths : undefined;
  if (state?.length) return state;
  return STATS.allIndia.accidentDeaths ?? [];
}

export function productionPoints(mine: MineRecord | null, stateId: string | null): MineTimePoint[] {
  if (mine?.production?.length) return mine.production;
  if (stateId) {
    const state = STATS.states[stateId];
    if (state?.coalProductionMt?.length) return state.coalProductionMt;
  }
  return STATS.allIndia.coalProductionMt ?? STATS.allIndia.metalOreMt ?? [];
}

export function employmentPoints(mine: MineRecord | null, stateId: string | null): MineTimePoint[] {
  if (mine?.employment?.length) return mine.employment;
  if (stateId) {
    const state = STATS.states[stateId];
    if (state?.miningEmployment?.length) return state.miningEmployment;
  }
  return STATS.allIndia.miningEmployment ?? [];
}

export function formatMt(value: number): string {
  if (value >= 100) return `${value.toFixed(0)} Mt`;
  if (value >= 10) return `${value.toFixed(1)} Mt`;
  return `${value.toFixed(2)} Mt`;
}

export function formatThousands(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(0)}k`;
  return value.toLocaleString("en-IN");
}

export function formatDeaths(value: number): string {
  return value >= 1000 ? `${(value / 1000).toFixed(1)}k dead` : `${value} dead`;
}