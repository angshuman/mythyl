import metaRow from "@/data/water/meta.json";
import nationalRow from "@/data/water/national.json";
import unitRows from "@/data/water/units.json";
import type {
  WaterCategory,
  WaterMeta,
  WaterMetric,
  WaterNationalPoint,
  WaterUnit,
} from "./schema";

export * from "./schema";

export const META = metaRow as WaterMeta;
export const UNITS = unitRows as WaterUnit[];
export const NATIONAL = nationalRow as { note: string; series: WaterNationalPoint[] };

export const CATEGORY_LABEL: Record<WaterCategory, string> = {
  safe: "Safe",
  "semi-critical": "Semi-critical",
  critical: "Critical",
  "over-exploited": "Over-exploited",
};

export const CATEGORY_COLOR: Record<WaterCategory, string> = {
  safe: "#3d6d78",
  "semi-critical": "#c4a15a",
  critical: "#c47a3a",
  "over-exploited": "#c45c4a",
};

const BY_ID = new Map(UNITS.map((unit) => [unit.id, unit]));
const BY_GEO = new Map<string, WaterUnit>();
for (const unit of UNITS) {
  for (const geo of unit.geoNames) BY_GEO.set(geo, unit);
}

export function unitById(id: string): WaterUnit | undefined {
  return BY_ID.get(id);
}

export function unitByGeo(name: string): WaterUnit | undefined {
  return BY_GEO.get(name);
}

export function metricValue(unit: WaterUnit, metric: WaterMetric): number {
  if (metric === "extraction") return unit.extractionBcm;
  if (metric === "extractable") return unit.extractableBcm;
  return unit.stagePct;
}

export function metricExtent(metric: WaterMetric): { min: number; max: number } {
  const values = UNITS.map((unit) => metricValue(unit, metric));
  return { min: Math.min(...values), max: Math.max(...values) };
}

function mix(a: string, b: string, t: number): string {
  const parse = (hex: string) => [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  const channel = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `#${[channel(ar, br), channel(ag, bg), channel(ab, bb)]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("")}`;
}

export function colorForStage(stage: number): string {
  if (stage > 100) {
    const t = Math.min(1, (stage - 100) / 60);
    return mix("#c47a3a", "#c45c4a", t);
  }
  if (stage > 90) return mix("#c4a15a", "#c47a3a", (stage - 90) / 10);
  if (stage > 70) return mix("#6a8f7a", "#c4a15a", (stage - 70) / 20);
  const t = Math.min(1, stage / 70);
  return mix("#1d3c46", "#3d6d78", t);
}

export function colorForVolume(value: number, min: number, max: number): string {
  const span = max - min || 1;
  const t = Math.min(1, Math.max(0, (value - min) / span));
  return mix("#1d3c46", "#d7c39a", t);
}

export function colorForMetric(unit: WaterUnit, metric: WaterMetric): string {
  if (metric === "stage") return colorForStage(unit.stagePct);
  const { min, max } = metricExtent(metric);
  return colorForVolume(metricValue(unit, metric), min, max);
}

export function formatStage(value: number): string {
  return `${value.toFixed(2)}%`;
}

export function formatBcm(value: number): string {
  if (value === 0) return "0 bcm";
  if (value < 0.01) return `${value.toFixed(4)} bcm`;
  if (value < 1) return `${value.toFixed(2)} bcm`;
  return `${value.toFixed(2)} bcm`;
}

export function ranked(metric: WaterMetric): WaterUnit[] {
  return [...UNITS].sort((a, b) => metricValue(b, metric) - metricValue(a, metric));
}

export function companionFor(unit: WaterUnit): WaterUnit | undefined {
  if (unit.id === "andhra-pradesh") return unitById("telangana");
  return undefined;
}
