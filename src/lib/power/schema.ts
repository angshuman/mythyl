export type PowerFuel =
  | "coal"
  | "gas"
  | "hydro"
  | "nuclear"
  | "solar"
  | "wind"
  | "biomass"
  | "other";

export type PowerStatus = "operating" | "construction" | "announced" | "retired";

export type SourceRef = {
  title: string;
  url: string;
  year?: number;
};

export type PowerPlant = {
  id: string;
  name: string;
  fuel: PowerFuel;
  capacityMw: number;
  status: PowerStatus;
  operator?: string;
  states: string[];
  lon: number;
  lat: number;
  commissionedYear?: number;
  summary?: string;
  sources: SourceRef[];
};

export type TransmissionLine = {
  id: string;
  name: string;
  voltageKv: number;
  kind: "hvdc" | "ac";
  status: "operating" | "construction" | "proposed";
  path: { lon: number; lat: number }[];
  sources: SourceRef[];
};

export type PowerStateSummary = {
  stateId: string;
  operatingMw: number;
  constructionMw: number;
  operatingCoalMw: number;
  byFuelOperating: Partial<Record<PowerFuel, number>>;
  coalShareOperating?: number;
};

export type PowerMeta = {
  span: string;
  attribution: string;
  comparability: string;
  transmissionNote: string;
  fuels: { id: PowerFuel; label: string }[];
  sources: SourceRef[];
};

export type PowerTransmissionFile = {
  comparability: string;
  lines: TransmissionLine[];
  sources: SourceRef[];
};