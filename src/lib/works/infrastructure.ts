import infraRow from "@/data/works/infrastructure.json";
import { STATE_BY_GEO, STATES, type IndianState } from "@/lib/states";
import type { InfraPoint, InfraStateSeries, WorksInfrastructure } from "./schema";

export const INFRA = infraRow as WorksInfrastructure;

export const INFRA_CHART_MIN = 1951;
export const INFRA_CHART_MAX = 2026;

export const ALL_INDIA_ROAD = INFRA.allIndia.roadKm;
export const ALL_INDIA_RAIL = INFRA.allIndia.railKm;
export const ALL_INDIA_AIRCRAFT = INFRA.allIndia.aircraftMovements;

const STATE_INFRA = INFRA.states;

export function infraOf(state: IndianState | null | undefined): InfraStateSeries {
  if (!state) return {};
  return STATE_INFRA[state.geoName] ?? STATE_INFRA[state.name] ?? {};
}

export function roadOf(state: IndianState | null | undefined): InfraPoint[] {
  return infraOf(state).roadKm ?? [];
}

export function railOf(state: IndianState | null | undefined): InfraPoint[] {
  return infraOf(state).railKm ?? [];
}

export function aircraftOf(state: IndianState | null | undefined): InfraPoint[] {
  return infraOf(state).aircraftMovements ?? [];
}

export function latest(points: InfraPoint[]): InfraPoint | null {
  if (points.length === 0) return null;
  return points[points.length - 1] ?? null;
}

export function atYear(points: InfraPoint[], year: number): InfraPoint | null {
  let best: InfraPoint | null = null;
  let dist = Infinity;
  for (const point of points) {
    const gap = Math.abs(point.year - year);
    if (gap < dist) {
      best = point;
      dist = gap;
    }
  }
  return best;
}

export function formatKm(value: number): string {
  if (value >= 10_000_000) {
    return `${(value / 10_000_000).toLocaleString("en-IN", { maximumFractionDigits: 1 })} crore km`;
  }
  if (value >= 100_000) {
    return `${(value / 100_000).toLocaleString("en-IN", { maximumFractionDigits: 1 })} lakh km`;
  }
  return `${Math.round(value).toLocaleString("en-IN")} km`;
}

export function formatAxisKm(value: number): string {
  if (value <= 0) return "0";
  if (value >= 10_000_000) return `${Math.round(value / 10_000_000)} cr`;
  if (value >= 100_000) return `${Math.round(value / 100_000)} L`;
  if (value >= 1000) return `${Math.round(value / 1000)}k`;
  return `${Math.round(value)}`;
}

export function formatMovements(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} million`;
  }
  if (value >= 100_000) {
    return `${(value / 100_000).toLocaleString("en-IN", { maximumFractionDigits: 1 })} lakh`;
  }
  return Math.round(value).toLocaleString("en-IN");
}

export function formatAxisMovements(value: number): string {
  if (value <= 0) return "0";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)} mn`;
  if (value >= 100_000) return `${Math.round(value / 100_000)} L`;
  if (value >= 1000) return `${Math.round(value / 1000)}k`;
  return `${Math.round(value)}`;
}

export function stateFromGeo(name: string | undefined): IndianState | undefined {
  if (!name) return undefined;
  return STATE_BY_GEO.get(name) ?? STATES.find((state) => state.name === name);
}
