export type PartyFamily =
  | "congress"
  | "janata"
  | "nda"
  | "upa"
  | "left"
  | "regional"
  | "other";

export type StateRegion =
  | "north"
  | "hindi-belt"
  | "west"
  | "south"
  | "east"
  | "northeast"
  | "islands";

export type EventScale = "union" | "state" | "local";

export type EventKind =
  | "policy"
  | "reform"
  | "famine"
  | "epidemic"
  | "disaster"
  | "movement"
  | "fiscal"
  | "demographic";

export type SourceRef = {
  title: string;
  url: string;
  year?: number;
};

export type SeriesPoint = {
  year: number;
  perCapitaRs?: number;
  gsdpCr?: number;
  price?: "current" | "2011-12";
  imr?: number;
  u5mr?: number;
  incomeSource?: string;
  mortalitySource?: string;
};

export type PovertyPoint = {
  year: number;
  tendulkarPct?: number;
  tendulkarMn?: number;
};

export type WbPovertyPoint = {
  year: number;
  pct: number;
  mn: number;
  line: number;
  ppp: number;
};

export type PovertyBundle = {
  comparability: string;
  sources: (SourceRef & { series?: "older" | "newer" })[];
  allIndia: {
    tendulkar: { year: number; pct: number; mn: number }[];
    wbExtreme: WbPovertyPoint[];
    wbLmi: WbPovertyPoint[];
  };
  states: Record<string, PovertyPoint[]>;
};

export type CmSpell = {
  start: number;
  end?: number | null;
  cm: string;
  party: string;
  partyFamily: PartyFamily;
};

export type IndianState = {
  id: string;
  name: string;
  geoName: string;
  region: StateRegion;
  formed?: number;
  note?: string;
  center: { longitude: number; latitude: number };
  series: SeriesPoint[];
  politics: CmSpell[];
  split?: { id: string; from: number; label: string; series: SeriesPoint[] }[];
};

export type UnionTerm = {
  start: number;
  end?: number | null;
  name: string;
  party: string;
  partyFamily: PartyFamily;
};

export type StateEvent = {
  id: string;
  name: string;
  year: number;
  scale: EventScale;
  kind: EventKind;
  states: string[];
  summary: string;
  sources: SourceRef[];
};

export type StateEssay = {
  id: string;
  title: string;
  kicker: string;
  color: string;
  paragraphs: [string, string];
};

export type CpiPoint = {
  year: number;
  cpiCombined?: number;
  cpiFood?: number;
  cpiSource?: string;
};

export type CpiBundle = {
  base: string;
  sector: string;
  comparability: string;
  sources: SourceRef[];
  years: number[];
  states: Record<string, CpiPoint[]>;
  allIndia?: CpiPoint[];
};

export type LongRunPoint = {
  year: number;
  value: number;
};

export type LongRunSeries = {
  id: string;
  name: string;
  unit: string;
  points: LongRunPoint[];
};

export type LongRunBundle = {
  span: string;
  indexYear: number;
  lastUpdated: string;
  comparability: string;
  sources: SourceRef[];
  cpi: LongRunSeries;
  nominalGdpPerCapita: LongRunSeries;
  realGdpPerCapita: LongRunSeries;
};

export type StatesMeta = {
  span: string;
  attribution: string;
  comparability: string;
  years: number[];
  sources: SourceRef[];
  allIndiaNni?: SeriesPoint[];
  allIndiaImr?: SeriesPoint[];
};
