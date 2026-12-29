export type WaterCategory = "safe" | "semi-critical" | "critical" | "over-exploited";

export type WaterMetric = "stage" | "extraction" | "extractable";

export type WaterSource = {
  title: string;
  url: string;
};

export type WaterUnit = {
  id: string;
  name: string;
  geoNames: string[];
  rechargeBcm: number;
  extractableBcm: number;
  extractionBcm: number;
  irrigationBcm: number;
  industrialBcm: number;
  domesticBcm: number;
  stagePct: number;
  category: WaterCategory;
  center: { longitude: number; latitude: number };
};

export type WaterNationalPoint = {
  year: number;
  rechargeBcm: number;
  extractableBcm: number;
  extractionBcm: number;
  stagePct: number;
};

export type WaterMeta = {
  span: string;
  year: number;
  title: string;
  national: {
    rechargeBcm: number;
    extractableBcm: number;
    extractionBcm: number;
    irrigationBcm: number;
    industrialBcm: number;
    domesticBcm: number;
    stagePct: number;
    units: number;
    overExploited: number;
    critical: number;
    semiCritical: number;
    safe: number;
    saline: number;
  };
  sources: WaterSource[];
};
