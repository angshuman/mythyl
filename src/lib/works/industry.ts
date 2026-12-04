import industryRow from "@/data/works/industry.json";
import type { IndianState } from "@/lib/states";
import type { IndustryStateSeries, InfraPoint, WorksIndustry } from "./schema";

export const INDUSTRY = industryRow as WorksIndustry;

export const ALL_INDIA_MANUFACTURING = INDUSTRY.allIndia.manufacturingGvaCrore;
export const ALL_INDIA_STEEL = INDUSTRY.allIndia.steelMt;
export const ALL_INDIA_POWER = INDUSTRY.allIndia.powerMw;
export const ALL_INDIA_CEMENT = INDUSTRY.allIndia.cementMt;
export const ALL_INDIA_AUTO = INDUSTRY.allIndia.autoUnits;

const STATE_INDUSTRY = INDUSTRY.states;

export function industryOf(state: IndianState | null | undefined): IndustryStateSeries {
  if (!state) return {};
  return STATE_INDUSTRY[state.geoName] ?? STATE_INDUSTRY[state.name] ?? {};
}

export function manufacturingOf(state: IndianState | null | undefined): InfraPoint[] {
  return industryOf(state).manufacturingGvaCrore ?? [];
}

export function powerOf(state: IndianState | null | undefined): InfraPoint[] {
  return industryOf(state).powerMw ?? [];
}

export function formatCrore(value: number): string {
  if (value >= 100_000) {
    return `₹${(value / 100_000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} lakh crore`;
  }
  if (value >= 1000) {
    return `₹${(value / 1000).toLocaleString("en-IN", { maximumFractionDigits: 1 })} thousand crore`;
  }
  return `₹${Math.round(value).toLocaleString("en-IN")} crore`;
}

export function formatAxisCrore(value: number): string {
  if (value <= 0) return "0";
  if (value >= 100_000) return `${(value / 100_000).toFixed(value >= 10_000_000 ? 0 : 1)} L cr`;
  if (value >= 1000) return `${Math.round(value / 1000)}k cr`;
  return `${Math.round(value)}`;
}

export function formatMt(value: number): string {
  return `${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })} Mt`;
}

export function formatAxisMt(value: number): string {
  if (value <= 0) return "0";
  return `${value >= 100 ? Math.round(value) : value.toFixed(value >= 10 ? 0 : 1)}`;
}

export function formatMw(value: number): string {
  if (value >= 1000) {
    return `${(value / 1000).toLocaleString("en-IN", { maximumFractionDigits: 1 })} GW`;
  }
  return `${Math.round(value).toLocaleString("en-IN")} MW`;
}

export function formatAxisMw(value: number): string {
  if (value <= 0) return "0";
  if (value >= 1000) return `${Math.round(value / 1000)} GW`;
  return `${Math.round(value)}`;
}

export function formatVehicles(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} million`;
  }
  if (value >= 100_000) {
    return `${(value / 100_000).toLocaleString("en-IN", { maximumFractionDigits: 1 })} lakh`;
  }
  return Math.round(value).toLocaleString("en-IN");
}

export function formatAxisVehicles(value: number): string {
  if (value <= 0) return "0";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)} mn`;
  if (value >= 100_000) return `${Math.round(value / 100_000)} L`;
  if (value >= 1000) return `${Math.round(value / 1000)}k`;
  return `${Math.round(value)}`;
}
