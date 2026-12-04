import { conflictYears, yearOf, type Conflict, type Incident } from "./schema";

export type EraId = "all" | "company" | "after" | "swadeshi" | "movement" | "endgame";

export type Era = {
  id: EraId;
  label: string;
  hint: string;
  start: number;
  end: number;
};

export const ERAS: Era[] = [
  { id: "all", label: "All years", hint: "1757 to 1947", start: 1757, end: 1947 },
  { id: "company", label: "Company", hint: "Plassey to 1857", start: 1757, end: 1857 },
  { id: "after", label: "After 1857", hint: "Crown rule after the rebellion", start: 1858, end: 1904 },
  { id: "swadeshi", label: "Swadeshi years", hint: "Partition of Bengal to the First World War", start: 1905, end: 1918 },
  { id: "movement", label: "Mass movement", hint: "Rowlatt to the 1930s", start: 1919, end: 1941 },
  { id: "endgame", label: "Endgame", hint: "Quit India to Partition", start: 1942, end: 1947 },
];

export function conflictInEra(conflict: Conflict, era: Era): boolean {
  const { start, end } = conflictYears(conflict);
  return start <= era.end && end >= era.start;
}

export function incidentInEra(incident: Incident, era: Era): boolean {
  const year = yearOf(incident.time);
  if (year == null) return era.id === "all";
  return year >= era.start && year <= era.end;
}

/** Infamous days keep a ring. There is no “recent” on a closed empire. */
export function isWeightyConflict(conflict: Conflict): boolean {
  return conflict.family === "massacre" || conflict.family === "famine" || conflict.family === "revolt";
}

export function isWeightyIncident(incident: Incident): boolean {
  return incident.kind === "massacre" || incident.kind === "execution";
}

/** Named on the country view so a massacre is not an anonymous red dot. */
export function isNamedConflict(conflict: Conflict): boolean {
  return conflict.family === "massacre" || conflict.family === "revolt" || conflict.id === "plassey-1757";
}

export function labelSide(conflict: Conflict, named: Conflict[]): "left" | "right" {
  if (conflict.primaryPoint.longitude > 88) return "left";
  const crowdedEast = named.some(
    (other) =>
      other.id !== conflict.id &&
      other.primaryPoint.longitude > conflict.primaryPoint.longitude &&
      other.primaryPoint.longitude - conflict.primaryPoint.longitude < 1.6 &&
      Math.abs(other.primaryPoint.latitude - conflict.primaryPoint.latitude) < 0.45,
  );
  return crowdedEast ? "left" : "right";
}

/** Higher draws on top. A building-scale massacre sits above a theater blob on the same town. */
export function markStack(conflict: Conflict): number {
  const pin =
    conflict.primaryPoint.precision === "building"
      ? 4
      : conflict.primaryPoint.precision === "village"
        ? 3
        : conflict.primaryPoint.precision === "city"
          ? 1
          : 0;
  if (conflict.family === "massacre") return 18 + pin;
  if (conflict.family === "revolt") return 14;
  if (conflict.scale === "large") return 10;
  if (conflict.scale === "medium") return 6;
  return 3;
}

const SPREAD_CELL = 0.32;

/** Fan overlapping campaigns apart at country zoom. Named events keep their true point. */
export function spreadConflicts(rows: Conflict[], spread: boolean): Map<string, [number, number]> {
  const out = new Map<string, [number, number]>();
  if (!spread) {
    for (const conflict of rows) {
      out.set(conflict.id, [conflict.primaryPoint.longitude, conflict.primaryPoint.latitude]);
    }
    return out;
  }
  const groups = new Map<string, Conflict[]>();
  for (const conflict of rows) {
    const key = `${Math.round(conflict.primaryPoint.longitude / SPREAD_CELL)}:${Math.round(conflict.primaryPoint.latitude / SPREAD_CELL)}`;
    const list = groups.get(key);
    if (list) list.push(conflict);
    else groups.set(key, [conflict]);
  }
  for (const group of groups.values()) {
    const ranked = [...group].sort((a, b) => markStack(b) - markStack(a));
    const named = ranked.filter(isNamedConflict);
    const rest = ranked.filter((conflict) => !isNamedConflict(conflict));
    named.forEach((conflict, index) => {
      if (index === 0) {
        out.set(conflict.id, [conflict.primaryPoint.longitude, conflict.primaryPoint.latitude]);
        return;
      }
      const angle = (index / named.length) * Math.PI * 2 - Math.PI / 2;
      out.set(conflict.id, [
        conflict.primaryPoint.longitude + Math.cos(angle) * 0.24,
        conflict.primaryPoint.latitude + Math.sin(angle) * 0.2,
      ]);
    });
    if (rest.length === 0) continue;
    const origin = named[0]?.primaryPoint ?? {
      longitude: rest.reduce((sum, conflict) => sum + conflict.primaryPoint.longitude, 0) / rest.length,
      latitude: rest.reduce((sum, conflict) => sum + conflict.primaryPoint.latitude, 0) / rest.length,
    };
    if (named.length === 0 && rest.length === 1) {
      out.set(rest[0].id, [rest[0].primaryPoint.longitude, rest[0].primaryPoint.latitude]);
      continue;
    }
    rest.forEach((conflict, index) => {
      const angle = (index / rest.length) * Math.PI * 2 + 0.55;
      const radius = 0.2 + Math.floor(index / 6) * 0.12;
      out.set(conflict.id, [
        origin.longitude + Math.cos(angle) * radius,
        origin.latitude + Math.sin(angle) * radius,
      ]);
    });
  }
  return out;
}
