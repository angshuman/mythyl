import apyRows from "@/data/crops/apy.json";
import districtRows from "@/data/crops/districts.json";
import essayRows from "@/data/crops/essays.json";
import metaRow from "@/data/crops/meta.json";
import type {
  ApyRow,
  CropDef,
  CropDistrict,
  CropEssay,
  CropId,
  CropMetric,
  CropsMeta,
} from "./schema";

export * from "./schema";

export const APY = apyRows as ApyRow[];
export const DISTRICTS = districtRows as CropDistrict[];
export const ESSAYS = essayRows as CropEssay[];
export const META = metaRow as CropsMeta;

export const CROPS: CropDef[] = [
  { id: "rice", label: "Rice", color: "#8fb573" },
  { id: "wheat", label: "Wheat", color: "#d4b56a" },
  { id: "maize", label: "Maize", color: "#c9a227" },
  { id: "sugarcane", label: "Sugarcane", color: "#7eb8a0" },
  { id: "cotton", label: "Cotton", color: "#c4a06a" },
  { id: "soybean", label: "Soybean", color: "#9a937e" },
  { id: "mustard", label: "Mustard", color: "#e3b23c" },
  { id: "tur", label: "Tur", color: "#a67c52" },
];

export const YEARS = Array.from(new Set(APY.map((row) => row.year))).sort((a, b) => a - b);
export const YEAR_MIN = YEARS[0] ?? 2019;
export const YEAR_MAX = YEARS[YEARS.length - 1] ?? 2023;

export const DISTRICT_BY_LGD = new Map(DISTRICTS.map((district) => [district.lgd_code, district]));

export const METRIC_LABEL: Record<CropMetric, string> = {
  production: "Production",
  area: "Area",
  yield: "Yield",
};

export function cropOf(id: string): CropDef | undefined {
  return CROPS.find((crop) => crop.id === id);
}

export function districtOf(lgdCode: string): CropDistrict | undefined {
  const code = String(lgdCode);
  if (code === "0") return undefined;
  return DISTRICT_BY_LGD.get(code);
}

export function formatAgYear(year: number): string {
  const end = String(year + 1).slice(-2);
  return `${year}–${end}`;
}

export function metricValue(row: ApyRow, metric: CropMetric): number {
  if (metric === "area") return row.area_ha;
  if (metric === "yield") return row.yield;
  return row.production_tonnes;
}

export function formatMetric(value: number, metric: CropMetric): string {
  if (metric === "area") return `${Math.round(value).toLocaleString("en-IN")} ha`;
  if (metric === "yield") return `${Math.round(value).toLocaleString("en-IN")} kg/ha`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)} Mt`;
  if (value >= 1_000) return `${Math.round(value).toLocaleString("en-IN")} t`;
  return `${Math.round(value).toLocaleString("en-IN")} t`;
}

export function rowsFor(crop: CropId | string, year: number, season?: string | null): ApyRow[] {
  return APY.filter((row) => {
    if (row.crop !== crop || row.year !== year) return false;
    if (season && season !== "all" && row.season !== season) return false;
    return true;
  });
}

export function rowForDistrict(
  lgdCode: string,
  crop: CropId | string,
  year: number,
  season?: string | null,
): ApyRow | undefined {
  const code = String(lgdCode);
  const matches = rowsFor(crop, year, season).filter((row) => String(row.lgd_code) === code);
  if (!matches.length) return undefined;
  if (matches.length === 1) return matches[0];
  // Aggregate seasons when filter is "all".
  return matches.reduce(
    (acc, row) => ({
      ...acc,
      area_ha: acc.area_ha + row.area_ha,
      production_tonnes: acc.production_tonnes + row.production_tonnes,
      yield:
        acc.area_ha + row.area_ha > 0
          ? Math.round(
              ((acc.production_tonnes + row.production_tonnes) * 1000) / (acc.area_ha + row.area_ha),
            )
          : 0,
      season: "Whole Year",
    }),
    { ...matches[0], area_ha: 0, production_tonnes: 0, yield: 0 },
  );
}

export function valueExtent(
  crop: CropId | string,
  year: number,
  metric: CropMetric,
  season?: string | null,
): { min: number; max: number } {
  const values = rowsFor(crop, year, season)
    .map((row) => metricValue(row, metric))
    .filter((value) => value > 0);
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
    max === min ? 0.5 : Math.max(0, Math.min(1, (Math.log(value + 1) - Math.log(min + 1)) / (Math.log(max + 1) - Math.log(min + 1))));
  if (t < 0.5) return lerpColor("#1c2418", "#5f7a42", t * 2);
  return lerpColor("#5f7a42", "#d8e0a8", (t - 0.5) * 2);
}

export function seasonsFor(crop: CropId | string, year: number): string[] {
  return Array.from(new Set(rowsFor(crop, year).map((row) => row.season))).sort();
}
