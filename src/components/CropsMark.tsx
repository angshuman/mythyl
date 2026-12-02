import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  DEFAULT_YEAR,
  colorForMetric,
  defaultSeason,
  filterApy,
  metricValue,
  valueExtent,
} from "@/lib/crops";
import { DISTRICT_LGD_PROP, LANDING_VIEW, isJoinableDistrictLgd, projectLanding } from "@/lib/geo";

type CentroidFeature = {
  properties?: { dist_lgd?: string; dtname?: string };
  geometry?: { type: string; coordinates: [number, number] };
};

export async function CropsMark() {
  const svg = await readFile(
    path.join(process.cwd(), "public/geo/india-silhouette.svg"),
    "utf8",
  );
  const centroidsRaw = await readFile(
    path.join(process.cwd(), "public/geo/india-district-centroids.geojson"),
    "utf8",
  );
  const centroids = JSON.parse(centroidsRaw) as { features: CentroidFeature[] };
  const crop = "rice" as const;
  const year = DEFAULT_YEAR;
  const season = defaultSeason(crop, year);
  const { min, max } = valueExtent(crop, year, "production", season);
  const byLgd = new Map(
    filterApy(year, { crop, season })
      .filter((row) => isJoinableDistrictLgd(row.dist_lgd))
      .map((row) => [row.dist_lgd, row]),
  );

  const points = centroids.features
    .map((feature, index) => {
      const code = feature.properties?.[DISTRICT_LGD_PROP];
      if (code == null || !isJoinableDistrictLgd(String(code))) return null;
      const row = byLgd.get(String(code));
      if (!row || feature.geometry?.type !== "Point") return null;
      const value = metricValue(row, "production");
      if (value == null || value <= 0) return null;
      const [lon, lat] = feature.geometry.coordinates;
      const { x, y } = projectLanding(lon, lat);
      return { key: String(code), x, y, value, index };
    })
    .filter((point): point is NonNullable<typeof point> => point != null)
    .sort((a, b) => b.value - a.value)
    .slice(0, 48);

  return (
    <div className="crops-mark" aria-hidden="true">
      <div className="crops-mark-svg" dangerouslySetInnerHTML={{ __html: svg }} />
      <svg className="crops-mark-dots" viewBox={`0 0 ${LANDING_VIEW.width} ${LANDING_VIEW.height}`}>
        {points.map((point) => (
          <circle
            key={point.key}
            cx={point.x}
            cy={point.y}
            r={point.value > 400000 ? 4.4 : point.value > 150000 ? 3.4 : 2.5}
            fill={colorForMetric(point.value, min, max)}
            style={{ animationDelay: `${1.45 + point.index * 0.03}s` }}
          />
        ))}
      </svg>
    </div>
  );
}
