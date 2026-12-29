import { readFile } from "node:fs/promises";
import path from "node:path";
import { UNITS, colorForStage } from "@/lib/water";
import { LANDING_VIEW, projectLanding } from "@/lib/geo";

export async function WaterMark() {
  const svg = await readFile(
    path.join(process.cwd(), "public/geo/india-silhouette.svg"),
    "utf8",
  );

  return (
    <div className="water-mark" aria-hidden="true">
      <div className="water-mark-svg" dangerouslySetInnerHTML={{ __html: svg }} />
      <svg className="water-mark-dots" viewBox={`0 0 ${LANDING_VIEW.width} ${LANDING_VIEW.height}`}>
        {UNITS.filter((unit) => unit.geoNames.length > 0).map((unit, index) => {
          const { x, y } = projectLanding(unit.center.longitude, unit.center.latitude);
          return (
            <circle
              key={unit.id}
              cx={x}
              cy={y}
              r={unit.stagePct > 100 ? 5.2 : unit.stagePct > 70 ? 3.8 : 2.8}
              fill={colorForStage(unit.stagePct)}
              style={{ animationDelay: `${1.45 + index * 0.035}s` }}
            />
          );
        })}
      </svg>
    </div>
  );
}
