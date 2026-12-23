import { readFile } from "node:fs/promises";
import path from "node:path";
import { ACCIDENT_RED, MINES, hasAccidents, mineralColor } from "@/lib/mines";
import { LANDING_VIEW, projectLanding } from "@/lib/geo";

export async function MinesMark() {
  const svg = await readFile(
    path.join(process.cwd(), "public/geo/india-silhouette.svg"),
    "utf8",
  );

  return (
    <div className="mines-mark" aria-hidden="true">
      <div className="mines-mark-svg" dangerouslySetInnerHTML={{ __html: svg }} />
      <svg className="mines-mark-dots" viewBox={`0 0 ${LANDING_VIEW.width} ${LANDING_VIEW.height}`}>
        {MINES.map((mine, index) => {
          const { x, y } = projectLanding(mine.place.longitude, mine.place.latitude);
          const tragic = hasAccidents(mine);
          const r = tragic ? 4.6 : mine.mineral === "coal" ? 4.2 : mine.status === "closed" ? 2.8 : 3.4;
          return (
            <circle
              key={mine.id}
              cx={x}
              cy={y}
              r={r}
              fill={tragic ? ACCIDENT_RED : mineralColor(mine.mineral)}
              opacity={0.92}
              style={{ animationDelay: `${index * 0.06}s` }}
            />
          );
        })}
      </svg>
    </div>
  );
}