export type CropSlug =
  | "rice"
  | "wheat"
  | "maize"
  | "sugarcane"
  | "cotton"
  | "soybean"
  | "rapeseed_mustard"
  | "tur"
  | "gram";

export type CropSeason =
  | "kharif"
  | "rabi"
  | "summer"
  | "autumn"
  | "winter"
  | "whole_year";

/** Agricultural year short label, e.g. "2022-23" (July–June). */
export type AgYear = string;

export type ApyStatus = "final" | "provisional";

/**
 * District × crop × season APY row.
 * Join geography on `dist_lgd` ↔ india-districts.geojson `dist_lgd`.
 */
export type CropApyRow = {
  dist_lgd: string;
  state_lgd?: string | null;
  /** Mythyl `states.json` id when the LGD→state crosswalk matches. */
  state_id?: string;
  crop: CropSlug;
  season: CropSeason;
  year: AgYear;
  area_ha?: number | null;
  production_tonnes?: number | null;
  /** Yield as published, kg/ha. */
  yield?: number | null;
};

export type CropApyYearFile = {
  year: AgYear;
  status: ApyStatus;
  crop_count: number;
  row_count: number;
  rows: CropApyRow[];
};

export type CropApySource = {
  title: string;
  url: string;
  license?: string;
  year?: number;
};

export type CropApyMeta = {
  title: string;
  grain: string;
  join: {
    district: "dist_lgd";
    matches: string;
    exclude: string;
  };
  fields: Record<string, string>;
  crops: CropSlug[];
  years: {
    year: AgYear;
    status: ApyStatus;
    file: string;
    row_count: number;
  }[];
  units: {
    area_ha: string;
    production_tonnes: string;
    yield: string;
  };
  status_notes: {
    final: string;
    provisional: string;
  };
  attribution: string;
  sources: CropApySource[];
  comparability: string;
};
