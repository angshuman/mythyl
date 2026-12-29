import metaRow from "@/data/power/meta.json";
import plantRows from "@/data/power/plants.json";
import stateSummaryRows from "@/data/power/state-summary.json";
import transmissionRow from "@/data/power/transmission.json";
import type { PowerFuel, PowerMeta, PowerPlant, PowerStateSummary, PowerStatus, PowerTransmissionFile } from "./schema";

export * from "./schema";

export const META = metaRow as PowerMeta & { operatingGw?: number };
export const PLANTS = plantRows as PowerPlant[];
export const STATE_SUMMARY = stateSummaryRows as PowerStateSummary[];
export const TRANSMISSION = transmissionRow as PowerTransmissionFile;

export const FUEL_COLOR: Record<PowerFuel, string> = {
  coal: "#6a6a6a",
  gas: "#5a9fd4",
  hydro: "#2d7dd2",
  nuclear: "#d4a72c",
  solar: "#e8b923",
  wind: "#7eb8a0",
  biomass: "#8a9a6a",
  other: "#b8a88a",
};

export const FUEL_DEFS = META.fuels.map((row) => ({
  ...row,
  color: FUEL_COLOR[row.id],
}));

export const STATUS_LABEL: Record<PowerStatus, string> = {
  operating: "Operating",
  construction: "Under construction",
  announced: "Announced",
  retired: "Retired",
};

const SUMMARY_BY_STATE = new Map(STATE_SUMMARY.map((row) => [row.stateId, row]));

export function fuelLabel(id: PowerFuel): string {
  return META.fuels.find((row) => row.id === id)?.label ?? id;
}

export function fuelColor(id: PowerFuel): string {
  return FUEL_COLOR[id] ?? "#b8a88a";
}

export function plantById(id: string): PowerPlant | undefined {
  return PLANTS.find((row) => row.id === id);
}

export function statePowerSummary(stateId: string): PowerStateSummary | undefined {
  return SUMMARY_BY_STATE.get(stateId);
}

export function markerRadiusMw(mw: number): number {
  if (mw >= 4000) return 16;
  if (mw >= 2000) return 13;
  if (mw >= 1000) return 11;
  if (mw >= 500) return 9;
  if (mw >= 200) return 7.5;
  return 6;
}

export function atlasStats(plants: readonly PowerPlant[]): {
  count: number;
  operatingMw: number;
  constructionMw: number;
  operatingGw: string;
} {
  let operatingMw = 0;
  let constructionMw = 0;
  for (const p of plants) {
    if (p.status === "operating") operatingMw += p.capacityMw;
    else if (p.status === "construction" || p.status === "announced") constructionMw += p.capacityMw;
  }
  return {
    count: plants.length,
    operatingMw,
    constructionMw,
    operatingGw: (operatingMw / 1000).toFixed(1),
  };
}

export function operatingPlantCount(): number {
  return PLANTS.filter((p) => p.status === "operating").length;
}

export function operatingGwTotal(): number {
  const mw = PLANTS.filter((p) => p.status === "operating").reduce((s, p) => s + p.capacityMw, 0);
  return Math.round((mw / 1000) * 10) / 10;
}