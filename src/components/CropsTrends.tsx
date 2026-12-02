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
  const width = 280;
  const height = 108;
  const pad = { l: 8, r: 8, t: 14, b: 22 };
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
  const last = facet.points[facet.points.length - 1];
  const readout = hot ?? last;

  return (
    <figure className="crop-trend-card">
      <figcaption>
        <strong>{facet.label}</strong>
        <span>{readout ? formatMetric(readout.value, "production") : "—"}</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${facet.label} production over years`}
        onMouseLeave={() => setHot(null)}
      >
        <line
          x1={pad.l}
          x2={width - pad.r}
          y1={yOf(0)}
          y2={yOf(0)}
          stroke="rgba(231,220,200,0.18)"
          strokeWidth="1"
        />
        <path d={path} fill="none" stroke={color} strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" />
        {facet.points.map((point) => {
          const active = hot?.agYear === point.agYear || (!hot && highlightYear === point.year);
          return (
            <g key={point.agYear}>
              <circle
                cx={xOf(point.year)}
                cy={yOf(point.value)}
                r={active ? 3.2 : 2.1}
                fill={color}
                opacity={active ? 1 : 0.72}
              />
              <rect
                x={xOf(point.year) - innerW / (facet.points.length * 2)}
                y={pad.t}
                width={innerW / facet.points.length}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHot(point)}
              />
            </g>
          );
        })}
        {facet.points.map((point, index) =>
          index === 0 || index === facet.points.length - 1 ? (
            <text
              key={`tick-${point.agYear}`}
              x={xOf(point.year)}
              y={height - 6}
              textAnchor={index === 0 ? "start" : "end"}
              className="crop-trend-tick"
            >
              {point.agYear}
            </text>
          ) : null,
        )}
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
        each panel keeps its own line so rise and fall stay readable. Not a stacked area of every state.
      </p>
      {india ? (
        <div className="crop-trend-india">
          <MiniLine facet={india} sharedMax={indiaMax} color="#8fb573" highlightYear={highlightYear} />
        </div>
      ) : null}
      <div className="crop-trend-grid">
        {facets.map((facet) => (
          <MiniLine
            key={facet.key}
            facet={facet}
            sharedMax={sharedMax}
            color={facet.key === "rest" ? "#9a937e" : "#d4b56a"}
            highlightYear={highlightYear}
          />
        ))}
      </div>
    </section>
  );
}
