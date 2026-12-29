export type MineMineralCategory =
  | "coal"
  | "iron_ore"
  | "bauxite"
  | "manganese"
  | "copper"
  | "chromite"
  | "lead_zinc"
  | "limestone"
  | "gold"
  | "other_metallic";

export type MineStatus = "operating" | "closed" | "care_and_maintenance" | "unknown";

export type MinePlacePrecision = "site" | "district" | "coalfield";

export type SourceRef = {
  title: string;
  url: string;
  year?: number;
};

export type MinePlace = {
  longitude: number;
  latitude: number;
  label: string;
  precision: MinePlacePrecision;
  geocodeNote?: string;
};

export type MineSeriesPoint = {
  year: number;
  periodLabel?: string;
  output?: number;
  outputUnit?: string;
  employment?: number;
  employmentNote?: string;
  sources: SourceRef[];
};

/** Optional mine-level accidents when DGMS or press name a site. */
export type MineAccident = {
  year: number;
  month?: number;
  deaths?: number;
  injured?: number;
  summary: string;
  sources: SourceRef[];
};

export type MineRecord = {
  id: string;
  name: string;
  mineral: MineMineralCategory;
  states: string[];
  operator?: string;
  status: MineStatus;
  place: MinePlace;
  summary: string;
  series?: MineSeriesPoint[];
  accidents?: MineAccident[];
  sources: SourceRef[];
};

export type MinesMeta = {
  span: string;
  attribution: string;
  comparability: string;
  minerals: { id: MineMineralCategory; label: string }[];
  sources: SourceRef[];
};

export type SafetySector = "coal" | "non_coal";
export type SafetyScope = "all_mines" | "coal_mines" | "non_coal";

export type SafetyStateRow = {
  year: number;
  state: string;
  stateId?: string;
  sector: SafetySector;
  fatalAccidents: number;
  fatalities: number;
  seriousAccidents: number;
  seriouslyInjured: number;
  provisional?: boolean;
  sources: SourceRef[];
};

export type SafetyNationalRow = {
  year: number;
  scope: SafetyScope;
  fatalAccidents: number;
  fatalities: number;
  seriousAccidents: number;
  seriouslyInjured: number;
  provisional?: boolean;
  sources: SourceRef[];
};

export type MinesSafetyStateFile = {
  comparability: string;
  years: number[];
  rows: SafetyStateRow[];
};

export type MinesSafetyNationalFile = {
  comparability: string;
  rows: SafetyNationalRow[];
};