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

function axisProduction(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value % 1_000 === 0 ? 0 : 1)}k`;
  return String(Math.round(value));
}

type HotPoint = {
  agYear: string;
  year: number;
  crop: CropSlug;
  value: number;
  total: number;
};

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
  const [hot, setHot] = useState<HotPoint | null>(null);
  const width = 340;
  const height = 188;
  const pad = { l: 38, r: 10, t: 14, b: 34 };
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;

  const presentCrops = useMemo(() => {
    const seen = new Set<CropSlug>();
    for (const row of series) {
      for (const crop of CROPS) {
        if ((row.byCrop[crop] ?? 0) > 0) seen.add(crop);
      }
    }
    return CROP_DEFS.filter((crop) => seen.has(crop.id));
  }, [series]);

  const stackOrder = useMemo(() => presentCrops.map((crop) => crop.id), [presentCrops]);

  const maxTotal = useMemo(
    () => niceMax(Math.max(1, ...series.map((row) => row.total)) * 1.04),
    [series],
  );

  const xOf = (index: number) =>
    pad.l + (series.length <= 1 ? innerW / 2 : (index / (series.length - 1)) * innerW);
  const yOf = (value: number) => pad.t + (1 - value / maxTotal) * innerH;

  const layers = useMemo(() => {
    return stackOrder.map((crop) => {
      const tops: { x: number; y: number; value: number; totalBelow: number; row: StackedYear }[] = [];
      const bottoms: { x: number; y: number }[] = [];
      series.forEach((row, index) => {
        let below = 0;
        for (const other of stackOrder) {
          if (other === crop) break;
          below += row.byCrop[other] ?? 0;
        }
        const value = row.byCrop[crop] ?? 0;
        const top = below + value;
        tops.push({ x: xOf(index), y: yOf(top), value, totalBelow: below, row });
        bottoms.push({ x: xOf(index), y: yOf(below) });
      });
      const area =
        tops.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ") +
        " " +
        [...bottoms]
          .reverse()
          .map((p, i) => `${i === 0 ? "L" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(" ") +
        " Z";
      const line = tops
        .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(" ");
      return { crop, tops, area, line };
    });
  }, [series, stackOrder, maxTotal]);

  const yTicks = useMemo(() => {
    const steps = [0, 0.5, 1].map((f) => f * maxTotal);
    return steps.map((value) => ({ value, y: yOf(value), label: axisProduction(value) }));
  }, [maxTotal]);

  const defaultHot = useMemo((): HotPoint | null => {
    if (!series.length || !stackOrder.length) return null;
    const row =
      series.find((item) => item.agYear === highlightAgYear) ?? series[series.length - 1];
    const crop =
      [...stackOrder].reverse().find((id) => (row.byCrop[id] ?? 0) > 0) ?? stackOrder[stackOrder.length - 1];
    return {
      agYear: row.agYear,
      year: row.year,
      crop,
      value: row.byCrop[crop] ?? 0,
      total: row.total,
    };
  }, [series, stackOrder, highlightAgYear]);

  const active = hot ?? defaultHot;
  const cropLabel = (id: CropSlug) => CROP_DEFS.find((crop) => crop.id === id)?.label ?? id;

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
        <span className="crop-stack-readout" aria-live="polite">
          {active ? (
            <>
              {active.agYear} · {cropLabel(active.crop)}{" "}
              {formatMetric(active.value, "production")}
              {active.total !== active.value
                ? ` · stack ${formatMetric(active.total, "production")}`
                : ""}
            </>
          ) : null}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${title} stacked production by crop over years`}
        onMouseLeave={() => setHot(null)}
      >
        <text
          x={12}
          y={pad.t + innerH / 2}
          className="crop-axis-label"
          textAnchor="middle"
          transform={`rotate(-90 12 ${pad.t + innerH / 2})`}
        >
          Production (t)
        </text>
        {yTicks.map((tick) => (
          <g key={`y-${tick.value}`}>
            <line
              x1={pad.l}
              x2={width - pad.r}
              y1={tick.y}
              y2={tick.y}
              className="crop-axis-grid"
            />
            <text x={pad.l - 5} y={tick.y + 3} textAnchor="end" className="crop-axis-tick">
              {tick.label}
            </text>
          </g>
        ))}
        <line
          x1={pad.l}
          x2={pad.l}
          y1={pad.t}
          y2={pad.t + innerH}
          className="crop-axis-line"
        />
        <line
          x1={pad.l}
          x2={width - pad.r}
          y1={pad.t + innerH}
          y2={pad.t + innerH}
          className="crop-axis-line"
        />

        {[...layers].reverse().map((layer) => {
          const color = CROP_DEFS.find((crop) => crop.id === layer.crop)?.color ?? "#9a937e";
          return (
            <g key={`area-${layer.crop}`}>
              <path d={layer.area} fill={color} fillOpacity={0.28} stroke="none" />
              <path
                d={layer.line}
                fill="none"
                stroke={color}
                strokeWidth={1.4}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </g>
          );
        })}

        {layers.map((layer) => {
          const color = CROP_DEFS.find((crop) => crop.id === layer.crop)?.color ?? "#9a937e";
          return layer.tops.map((point) => {
            if (point.value <= 0) return null;
            const isHot =
              hot?.agYear === point.row.agYear && hot.crop === layer.crop
                ? true
                : !hot &&
                  defaultHot?.agYear === point.row.agYear &&
                  defaultHot.crop === layer.crop;
            return (
              <g key={`${layer.crop}-${point.row.agYear}`}>
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={isHot ? 3.4 : 2.2}
                  fill={color}
                  opacity={isHot ? 1 : 0.75}
                  pointerEvents="none"
                />
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={9}
                  fill="transparent"
                  onMouseEnter={() =>
                    setHot({
                      agYear: point.row.agYear,
                      year: point.row.year,
                      crop: layer.crop,
                      value: point.value,
                      total: point.row.total,
                    })
                  }
                />
              </g>
            );
          });
        })}

        {series.map((row, index) => {
          const show =
            index === 0 || index === series.length - 1 || index % 2 === 0 || series.length <= 6;
          if (!show) return null;
          return (
            <text
              key={`x-${row.agYear}`}
              x={xOf(index)}
              y={height - 10}
              textAnchor="middle"
              className="crop-axis-tick"
            >
              {String(row.year).slice(2)}
            </text>
          );
        })}
        <text x={pad.l + innerW / 2} y={height - 1} textAnchor="middle" className="crop-axis-label">
          Agricultural year
        </text>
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
