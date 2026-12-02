"use client";

import { useMemo, useState } from "react";
import {
  cropOf,
  formatMetric,
  productionTrendFacets,
  seasonFilterLabel,
  type AgYear,
  type CropSlug,
  type SeasonFilter,
  type TrendFacet,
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

function MiniLine({
  facet,
  sharedMax,
  color,
  highlightYear,
}: {
  facet: TrendFacet;
  sharedMax: number;
  color: string;
  highlightYear: number | null;
}) {
  const [hot, setHot] = useState<(typeof facet.points)[number] | null>(null);
  const width = 300;
  const height = 132;
  const pad = { l: 36, r: 10, t: 12, b: 30 };
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const years = facet.points.map((p) => p.year);
  const minYear = Math.min(...years);
  const maxYear = Math.max(...years);
  const span = Math.max(1, maxYear - minYear);
  const hi = niceMax(sharedMax * 1.02);
  const xOf = (year: number) => pad.l + ((year - minYear) / span) * innerW;
  const yOf = (value: number) => pad.t + (1 - value / (hi || 1)) * innerH;
  const path = facet.points
    .map((point, index) => `${index === 0 ? "M" : "L"}${xOf(point.year).toFixed(1)} ${yOf(point.value).toFixed(1)}`)
    .join(" ");
  const area =
    path +
    ` L${xOf(facet.points[facet.points.length - 1].year).toFixed(1)} ${yOf(0).toFixed(1)}` +
    ` L${xOf(facet.points[0].year).toFixed(1)} ${yOf(0).toFixed(1)} Z`;
  const last = facet.points[facet.points.length - 1];
  const highlighted =
    hot ??
    facet.points.find((point) => point.year === highlightYear) ??
    last;
  const yTicks = [0, 0.5, 1].map((f) => {
    const value = f * hi;
    return { value, y: yOf(value), label: axisProduction(value) };
  });
  const xTicks = facet.points.filter(
    (_, index) => index === 0 || index === facet.points.length - 1 || index % 2 === 0,
  );

  return (
    <figure className="crop-trend-card">
      <figcaption>
        <strong>{facet.label}</strong>
        <span aria-live="polite">
          {highlighted
            ? `${highlighted.agYear} · ${formatMetric(highlighted.value, "production")}`
            : "—"}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${facet.label} production over years`}
        onMouseLeave={() => setHot(null)}
      >
        <text
          x={11}
          y={pad.t + innerH / 2}
          className="crop-axis-label"
          textAnchor="middle"
          transform={`rotate(-90 11 ${pad.t + innerH / 2})`}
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
            <text x={pad.l - 4} y={tick.y + 3} textAnchor="end" className="crop-axis-tick">
              {tick.label}
            </text>
          </g>
        ))}
        <line x1={pad.l} x2={pad.l} y1={pad.t} y2={pad.t + innerH} className="crop-axis-line" />
        <line
          x1={pad.l}
          x2={width - pad.r}
          y1={pad.t + innerH}
          y2={pad.t + innerH}
          className="crop-axis-line"
        />
        <path d={area} fill={color} fillOpacity={0.14} stroke="none" />
        <path
          d={path}
          fill="none"
          stroke={color}
          strokeWidth="1.7"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {facet.points.map((point) => {
          const active = hot?.agYear === point.agYear || (!hot && highlighted?.agYear === point.agYear);
          return (
            <g key={point.agYear}>
              <circle
                cx={xOf(point.year)}
                cy={yOf(point.value)}
                r={active ? 3.3 : 2.1}
                fill={color}
                opacity={active ? 1 : 0.72}
                pointerEvents="none"
              />
              <circle
                cx={xOf(point.year)}
                cy={yOf(point.value)}
                r={10}
                fill="transparent"
                onMouseEnter={() => setHot(point)}
              />
            </g>
          );
        })}
        {xTicks.map((point) => (
          <text
            key={`tick-${point.agYear}`}
            x={xOf(point.year)}
            y={height - 12}
            textAnchor="middle"
            className="crop-axis-tick"
          >
            {String(point.year).slice(2)}
          </text>
        ))}
        <text x={pad.l + innerW / 2} y={height - 1} textAnchor="middle" className="crop-axis-label">
          Agricultural year
        </text>
      </svg>
    </figure>
  );
}

export function CropsTrends({
  crop,
  season,
  year,
}: {
  crop: CropSlug;
  season: SeasonFilter;
  year: AgYear;
}) {
  const cropDef = cropOf(crop);
  const { facets, india, rankYear } = useMemo(
    () => productionTrendFacets(crop, season, { topN: 8, includeIndia: true }),
    [crop, season],
  );
  const sharedMax = useMemo(() => {
    const values = facets.flatMap((facet) => facet.points.map((point) => point.value));
    return Math.max(1, ...values);
  }, [facets]);
  const indiaMax = useMemo(() => Math.max(1, ...(india?.points.map((point) => point.value) ?? [1])), [india]);
  const highlightYear = Number(/^(\d{4})/.exec(year)?.[1] ?? NaN);

  if (!facets.length) {
    return (
      <section className="section crop-trends" id="trends" data-atlas="crops">
        <p className="map-kicker">Trends</p>
        <h2>Production by state</h2>
        <p>
          No state series for {cropDef?.label ?? crop} · {seasonFilterLabel(season)} in the shipped years.
        </p>
      </section>
    );
  }

  return (
    <section className="section crop-trends" id="trends" data-atlas="crops">
      <p className="map-kicker">Trends · district roll-up</p>
      <h2>
        Production by state · {cropDef?.label ?? crop} · {seasonFilterLabel(season)}
      </h2>
      <p className="crop-trends-lede">
        Small multiples of total production (tonnes) across agricultural years. Top states ranked on {rankYear} Final;
        each panel keeps its own line so rise and fall stay readable. Hover a point for year and production.
      </p>
      {india ? (
        <div className="crop-trend-india">
          <MiniLine
            facet={india}
            sharedMax={indiaMax}
            color={cropDef?.color ?? "#6fcf70"}
            highlightYear={highlightYear}
          />
        </div>
      ) : null}
      <div className="crop-trend-grid">
        {facets.map((facet) => (
          <MiniLine
            key={facet.key}
            facet={facet}
            sharedMax={sharedMax}
            color={facet.key === "rest" ? "#9aa3b5" : (cropDef?.color ?? "#e2b84a")}
            highlightYear={highlightYear}
          />
        ))}
      </div>
    </section>
  );
}
