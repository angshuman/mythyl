/** Static GeoJSON served from `public/geo/` (MapLibre `geojson` sources). */
export const INDIA_STATES_URL = "/geo/india-states.geojson";
export const INDIA_DISTRICTS_URL = "/geo/india-districts.geojson";
export const INDIA_DISTRICT_CENTROIDS_URL = "/geo/india-district-centroids.geojson";
export const SOUTH_ASIA_URL = "/geo/south-asia.geojson";

/**
 * Primary join field on `india-districts.geojson` / centroids.
 * Match DES / UPAg / data.gov.in rows on LGD district code (string), not `dtname`.
 */
export const DISTRICT_LGD_PROP = "dist_lgd" as const;
export const STATE_LGD_PROP = "state_lgd" as const;

/**
 * LGD state/UT code → mythyl `states.json` `id`.
 * Telangana (`36`) and merged DNHDD (`38`) have no 1:1 mythyl id yet.
 */
export const STATE_LGD_TO_ID: Record<string, string> = {
  "1": "jammu-and-kashmir",
  "2": "himachal-pradesh",
  "3": "punjab",
  "4": "chandigarh",
  "5": "uttaranchal",
  "6": "haryana",
  "7": "delhi",
  "8": "rajasthan",
  "9": "uttar-pradesh",
  "10": "bihar",
  "11": "sikkim",
  "12": "arunachal-pradesh",
  "13": "nagaland",
  "14": "manipur",
  "15": "mizoram",
  "16": "tripura",
  "17": "meghalaya",
  "18": "assam",
  "19": "west-bengal",
  "20": "jharkhand",
  "21": "orissa",
  "22": "chhattisgarh",
  "23": "madhya-pradesh",
  "24": "gujarat",
  "27": "maharashtra",
  "28": "andhra-pradesh",
  "29": "karnataka",
  "30": "goa",
  "31": "lakshadweep",
  "32": "kerala",
  "33": "tamil-nadu",
  "34": "puducherry",
  "35": "andaman",
  "37": "ladakh",
};

export type DistrictGeoProps = {
  dist_lgd: string;
  state_lgd: string;
  dtname: string;
  stname: string;
  dtcode11?: string | null;
  stcode11?: string | null;
  state_id?: string;
};

/** True when a district polygon can join APY / LGD-keyed tables. */
export function isJoinableDistrictLgd(distLgd: string | null | undefined): boolean {
  return Boolean(distLgd && distLgd !== "0");
}

/** Match the landing SVG projection so dots sit on the silhouette. */
export const LANDING_VIEW = {
  minLon: 68,
  minLat: 6.7,
  maxLon: 97.5,
  maxLat: 37.2,
  width: 520,
  height: 620,
  pad: 16,
};

export function projectLanding(lon: number, lat: number): { x: number; y: number } {
  const { minLon, minLat, maxLon, maxLat, width, height, pad } = LANDING_VIEW;
  const x = ((lon - minLon) / (maxLon - minLon)) * (width - 2 * pad) + pad;
  const y = ((maxLat - lat) / (maxLat - minLat)) * (height - 2 * pad) + pad;
  return { x, y };
}

export const NORTHEAST_BOUNDS: [[number, number], [number, number]] = [
  [89.6, 21.7],
  [97.6, 29.6],
];

export const INDIA_CENTER: [number, number] = [82.8, 22.2];

export const INDIA_BOUNDS: [[number, number], [number, number]] = [
  [68.0, 6.5],
  [97.6, 37.3],
];

export const INDIA_FIT_PADDING = { top: 36, bottom: 48, left: 32, right: 36 };

/** Company-to-Crown theater: Karachi to Rangoon, Colombo to the Khyber. */
export const RAJ_CENTER: [number, number] = [81.2, 22.4];

export const RAJ_BOUNDS: [[number, number], [number, number]] = [
  [64.0, 5.8],
  [98.5, 37.4],
];

export const RAJ_FIT_PADDING = { top: 32, bottom: 56, left: 28, right: 36 };

export const RAJ_LANDING_VIEW = {
  minLon: 64.0,
  minLat: 5.9,
  maxLon: 98.5,
  maxLat: 37.5,
  width: 560,
  height: 620,
  pad: 18,
};

export function projectRajLanding(lon: number, lat: number): { x: number; y: number } {
  const { minLon, minLat, maxLon, maxLat, width, height, pad } = RAJ_LANDING_VIEW;
  const x = ((lon - minLon) / (maxLon - minLon)) * (width - 2 * pad) + pad;
  const y = ((maxLat - lat) / (maxLat - minLat)) * (height - 2 * pad) + pad;
  return { x, y };
}
