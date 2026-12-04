export type WorkKind =
  | "dam"
  | "irrigation"
  | "steel"
  | "plant"
  | "port"
  | "road"
  | "rail"
  | "metro"
  | "power"
  | "nuclear"
  | "space"
  | "campus"
  | "bridge"
  | "airport"
  | "city"
  | "water"
  | "manufacturing"
  | "cement"
  | "auto";

export type WorkScale = "landmark" | "trunk" | "civic";

export type WorkStatus = "open" | "ongoing" | "stalled" | "closed";

export type SourceRef = {
  title: string;
  url: string;
  year?: number;
};

export type KindDef = {
  id: WorkKind;
  label: string;
  color: string;
};

export type WorkCommission = {
  year: number;
  name: string;
  sources: SourceRef[];
};

export type WorkProject = {
  id: string;
  name: string;
  kind: WorkKind;
  scale: WorkScale;
  started?: number;
  opened?: number;
  status: WorkStatus;
  place: {
    longitude: number;
    latitude: number;
    label: string;
    precision: "site" | "city" | "district" | "corridor";
  };
  states: string[];
  path?: { longitude: number; latitude: number }[] | null;
  summary: string;
  commissions?: WorkCommission[];
  displacement?: { note: string; sources: string[] };
  sources: SourceRef[];
};

export type WorkEssay = {
  id: string;
  title: string;
  kicker: string;
  color: string;
  paragraphs: [string, string];
};

export type WorksMeta = {
  span: string;
  attribution: string;
  comparability: string;
  sources: SourceRef[];
};

export type InfraPoint = {
  year: number;
  value: number;
};

export type InfraStateSeries = {
  roadKm?: InfraPoint[];
  railKm?: InfraPoint[];
  aircraftMovements?: InfraPoint[];
};

export type WorksInfrastructure = {
  comparability: string;
  notes?: string;
  sources: SourceRef[];
  allIndia: {
    roadKm: InfraPoint[];
    railKm: InfraPoint[];
    aircraftMovements: InfraPoint[];
  };
  states: Record<string, InfraStateSeries>;
};

export type IndustryStateSeries = {
  manufacturingGvaCrore?: InfraPoint[];
  powerMw?: InfraPoint[];
};

export type WorksIndustry = {
  comparability: string;
  notes?: string;
  sources: SourceRef[];
  allIndia: {
    manufacturingGvaCrore: InfraPoint[];
    steelMt: InfraPoint[];
    powerMw: InfraPoint[];
    cementMt: InfraPoint[];
    autoUnits: InfraPoint[];
  };
  states: Record<string, IndustryStateSeries>;
};
