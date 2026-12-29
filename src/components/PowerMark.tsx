import { readFile } from "node:fs/promises";
import path from "node:path";
import { FUEL_COLOR, PLANTS, markerRadiusMw } from "@/lib/power";
import { LANDING_VIEW, projectLanding } from "@/lib/geo";

export async function PowerMark() {
  const svg = await readFile(path.join(process.cwd(), "public/geo/india-silhouette.svg"), "utf8");

  return (
    <div className="power-mark" aria-hidden="true">
      <div className="power-mark-svg" dangerouslySetInnerHTML={{ __html: svg }} />
      <svg className="power-mark-dots" viewBox={`0 0 ${LANDING_VIEW.width} ${LANDING_VIEW.height}`}>
        {PLANTS.filter((p) => p.status === "operating").map((plant, index) => {
          const { x, y } = projectLanding(plant.lon, plant.lat);
          const r = Math.min(markerRadiusMw(plant.capacityMw) * 0.35, 5.5);
          return (
            <circle
              key={plant.id}
              cx={x}
              cy={y}
              r={r}
              fill={FUEL_COLOR[plant.fuel]}
              opacity={0.9}
              style={{ animationDelay: `${index * 0.04}s` }}
            />
          );
        })}
      </svg>
    </div>
  );
}