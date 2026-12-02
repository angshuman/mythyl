import { readFile } from "node:fs/promises";
import path from "node:path";
import { CROPS, DISTRICTS, colorForMetric, rowForDistrict, valueExtent, metricValue } from "@/lib/crops";
import { LANDING_VIEW, projectLanding } from "@/lib/geo";

export async function CropsMark() {
  const svg = await readFile(
    path.join(process.cwd(), "public/geo/india-silhouette.svg"),
    "utf8",
  );
  const crop = CROPS[0];
  const year = 2023;
  const { min, max } = valueExtent(crop.id, year, "production");

  return (
    <div className="crops-mark" aria-hidden="true">
      <div className="crops-mark-svg" dangerouslySetInnerHTML={{ __html: svg }} />
      <svg className="crops-mark-dots" viewBox={`0 0 ${LANDING_VIEW.width} ${LANDING_VIEW.height}`}>
        {DISTRICTS.map((district, index) => {
          const row = rowForDistrict(district.lgd_code, crop.id, year);
          if (!row) return null;
          const value = metricValue(row, "production");
          const { x, y } = projectLanding(district.center.longitude, district.center.latitude);
          return (
            <circle
              key={district.lgd_code}
              cx={x}
              cy={y}
              r={value > 400000 ? 4.4 : value > 200000 ? 3.4 : 2.6}
              fill={colorForMetric(value, min, max)}
              style={{ animationDelay: `${1.45 + index * 0.05}s` }}
            />
          );
        })}
      </svg>
    </div>
  );
}
