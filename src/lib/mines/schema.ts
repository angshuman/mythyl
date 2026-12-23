export type SourceRef = {
  title: string;
  url: string;
  year?: number;
};

/** Broad sector — coal, metallic, fuel, minor, industrial minerals, etc. */
export type MineCategoryId = string;

export type MineCategoryDef = {
  id: MineCategoryId;
  label: string;
  color: string;
};

export type MineMineralId = string;

export type MineMineralDef = {
  id: MineMineralId;
  label: string;
  category: MineCategoryId;
  color: string;
};

export type MineStatus = "operating" | "closed" | "developing" | "unknown";

export type MinePlace = {
  longitude: number;
  latitude: number;
  label: string;
  precision: "site" | "district" | "block";
};

export type MineAccident = {
  year: number;
  month?: number;
  deaths?: number;
  injured?: number;
  summary: string;
  sources: SourceRef[];
};

export type MineTimePoint = {
  year: number;
  value: number;
};

export type MineRecord = {
  id: string;
  name: string;
  mineral: MineMineralId;
  operator?: string;
  /** mythyl `states.json` ids */
  states: string[];
  place: MinePlace;
  status: MineStatus;
  opened?: number;
  closed?: number;
  summary: string;
  production?: MineTimePoint[];
  employment?: MineTimePoint[];
  accidents?: MineAccident[];
  sources: SourceRef[];
};

export type MinesMeta = {
  span: string;
  attribution: string;
  comparability: string;
  sources: SourceRef[];
};

export type MinesNationalSeries = {
  coalProductionMt?: MineTimePoint[];
  metalOreMt?: MineTimePoint[];
  miningEmployment?: MineTimePoint[];
  accidentDeaths?: MineTimePoint[];
};

export type MinesStateSeries = {
  coalProductionMt?: MineTimePoint[];
  miningEmployment?: MineTimePoint[];
  accidentDeaths?: MineTimePoint[];
};

export type MinesStatistics = {
  comparability: string;
  notes?: string;
  sources: SourceRef[];
  chartMin: number;
  chartMax: number;
  allIndia: MinesNationalSeries;
  states: Record<string, MinesStateSeries>;
};