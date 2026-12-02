export type ApySeason = "Kharif" | "Rabi" | "Summer" | "Autumn" | "Winter" | "Whole Year";

export type CropId =
  | "rice"
  | "wheat"
  | "maize"
  | "sugarcane"
  | "cotton"
  | "soybean"
  | "mustard"
  | "tur";

export type CropMetric = "production" | "area" | "yield";

/** One district × crop × season × agricultural-year row (DES / UPAg APY). */
export type ApyRow = {
  /** LGD district code, stringified (join key to district polygons). */
  lgd_code: string;
  crop: CropId | string;
  season: ApySeason | string;
  /** Agricultural year start (e.g. 2022 for 2022–23). */
  year: number;
  area_ha: number;
  production_tonnes: number;
  /** Yield as published; fixture uses kg/ha. */
  yield: number;
};

export type CropDistrict = {
  lgd_code: string;
  name: string;
  state_id: string;
  center: { longitude: number; latitude: number };
};

export type CropDef = {
  id: CropId;
  label: string;
  color: string;
};

export type CropEssay = {
  id: string;
  title: string;
  kicker: string;
  color: string;
  paragraphs: [string, string];
};

export type CropsMeta = {
  span: string;
  attribution: string;
  comparability: string;
  /**
   * Path under /public for LGD district polygons.
   * Prefer `INDIA_DISTRICTS_URL` from `@/lib/geo` at runtime; this mirrors the geo PR contract.
   */
  districtsGeoPath: string;
  /**
   * GeoJSON feature property for the LGD district code.
   * Must be `dist_lgd` (see `DISTRICT_LGD_PROP`); exclude `"0"` from joins.
   */
  lgdProperty: "dist_lgd" | string;
  fixture: boolean;
  sources: { title: string; url: string; year?: number }[];
};
