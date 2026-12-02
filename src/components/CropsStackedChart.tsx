"use client";

import { useMemo, useState } from "react";
import {
  CROP_DEFS,
  CROPS,
  formatMetric,
  type CropSlug,
  type StackedYear,
} from "@/lib/crops";

function niceMax(value: number): number {
  if (value <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(value));
  const f = value / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nice * exp;
}

export function CropsStackedChart({
  title,
  kicker,
  series,
  highlightAgYear,
}: {
  title: string;
  kicker: string;
  series: StackedYear[];
  highlightAgYear?: string;
}) {
  const [hotYear, setHotYear] = useState<string | null>(null);
  const active = series.find((row) => row.agYear === (hotYear ?? highlightAgYear)) ?? series[series.length - 1];
  const width = 320;
  const height = 148;
  const pad = { l: 6, r: 6, t: 10, b: 28 };
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const maxTotal = useMemo(() => niceMax(Math.max(1, ...series.map((row) => row.total)) * 1.04), [series]);
  const gap = 2;
  const barW = Math.max(4, innerW / Math.max(1, series.length) - gap);
  const presentCrops = useMemo(() => {
    const seen = new Set<CropSlug>();
    for (const row of series) {
      for (const crop of CROPS) {
        if ((row.byCrop[crop] ?? 0) > 0) seen.add(crop);
      }
    }
    return CROP_DEFS.filter((crop) => seen.has(crop.id));
  }, [series]);

  if (!series.some((row) => row.total > 0)) {
    return (
      <div className="crop-stack">
        <p className="map-kicker">{kicker}</p>
        <h3>{title}</h3>
        <p className="crop-stack-empty">No production in this season filter.</p>
      </div>
    );
  }

  return (
    <div className="crop-stack">
      <div className="crop-stack-head">
        <div>
          <p className="map-kicker">{kicker}</p>
          <h3>{title}</h3>
        </div>
        <span className="crop-stack-readout">
          {active ? (
            <>
              {active.agYear} · {formatMetric(active.total, "production")}
            </>
          ) : null}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${title} stacked production by crop`}
        onMouseLeave={() => setHotYear(null)}
      >
        <line
          x1={pad.l}
          x2={width - pad.r}
          y1={pad.t + innerH}
          y2={pad.t + innerH}
          stroke="rgba(231,220,200,0.18)"
          strokeWidth="1"
        />
        {series.map((row, index) => {
          const x = pad.l + index * (barW + gap) + gap / 2;
          let y = pad.t + innerH;
          const segments: { crop: CropSlug; color: string; y: number; h: number }[] = [];
          for (const crop of [...CROPS].reverse()) {
            const value = row.byCrop[crop] ?? 0;
            if (value <= 0) continue;
            const h = (value / maxTotal) * innerH;
            y -= h;
            segments.push({
              crop,
              color: CROP_DEFS.find((item) => item.id === crop)?.color ?? "#9a937e",
              y,
              h,
            });
          }
          const hot = hotYear === row.agYear || (!hotYear && highlightAgYear === row.agYear);
          return (
            <g key={row.agYear} onMouseEnter={() => setHotYear(row.agYear)}>
              {segments.map((segment) => (
                <rect
                  key={segment.crop}
                  x={x}
                  y={segment.y}
                  width={barW}
                  height={Math.max(0.6, segment.h)}
                  fill={segment.color}
                  opacity={hot ? 1 : 0.78}
                />
              ))}
              {(index === 0 || index === series.length - 1 || index % 2 === 0) && (
                <text
                  x={x + barW / 2}
                  y={height - 8}
                  textAnchor="middle"
                  className="crop-stack-tick"
                >
                  {String(row.year).slice(2)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <ul className="crop-stack-legend">
        {presentCrops.map((crop) => (
          <li key={crop.id}>
            <i style={{ background: crop.color }} />
            {crop.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
