"use client";

import { useEffect, useMemo, useState } from "react";
import {
  LONGRUN,
  LONGRUN_CPI,
  LONGRUN_NOMINAL,
  LONGRUN_REAL,
  formatLongRunCpi,
  formatMultiple,
  formatRupees,
  longRunAt,
  longRunEnd,
} from "@/lib/states";

type IndexedPoint = { year: number; value: number; raw: number };

const CPI_COLOR = "#e85d4c";
const NOMINAL_COLOR = "#e7dcc8";
const REAL_COLOR = "#e3b23c";
const Y_TICKS = [1, 2, 5, 10, 20, 50, 100, 200];
const X_TICKS = [1975, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025];

function pathOf(
  points: IndexedPoint[],
  xOf: (year: number) => number,
  yOf: (value: number) => number,
): string {
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"}${xOf(point.year).toFixed(1)} ${yOf(point.value).toFixed(1)}`)
    .join(" ");
}

export function StatesLongRun() {
  const start = longRunAt(LONGRUN.indexYear);
  const end = longRunEnd();
  const covid = longRunAt(2020);
  const [hotYear, setHotYear] = useState<number | null>(null);
  const [compact, setCompact] = useState(false);
  const shown = longRunAt(hotYear ?? end?.year ?? LONGRUN.indexYear);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 800px)");
    const sync = () => setCompact(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const width = compact ? 420 : 980;
  const height = compact ? 340 : 448;
  const padLeft = compact ? 42 : 54;
  const padRight = compact ? 16 : 168;
  const padTop = 28;
  const padBottom = 42;
  const yMin = 0.82;
  const yMax = 230;
  const xTicks = compact ? [1975, 1985, 1995, 2005, 2015, 2025] : X_TICKS;

  const geometry = useMemo(() => {
    const innerW = width - padLeft - padRight;
    const innerH = height - padTop - padBottom;
    const minYear = LONGRUN.indexYear;
    const maxYear = end?.year ?? 2025;
    const span = Math.max(1, maxYear - minYear);
    const logMin = Math.log(yMin);
    const logMax = Math.log(yMax);
    const xOf = (year: number) => padLeft + ((year - minYear) / span) * innerW;
    const yOf = (value: number) => {
      const clamped = Math.max(yMin, Math.min(yMax, value));
      return padTop + (1 - (Math.log(clamped) - logMin) / (logMax - logMin)) * innerH;
    };
    return { innerW, innerH, xOf, yOf, minYear, maxYear };
  }, [end?.year, height, padLeft, padRight, width]);

  if (!start || !end || !covid || !shown) return null;

  const { xOf, yOf, innerH } = geometry;
  const cpiPath = pathOf(LONGRUN_CPI, xOf, yOf);
  const nominalPath = pathOf(LONGRUN_NOMINAL, xOf, yOf);
  const realPath = pathOf(LONGRUN_REAL, xOf, yOf);

  const nearestYear = (clientX: number, target: SVGSVGElement) => {
    const box = target.getBoundingClientRect();
    const x = ((clientX - box.left) / box.width) * width;
    let best = LONGRUN_CPI[0]?.year ?? LONGRUN.indexYear;
    let dist = Infinity;
    for (const point of LONGRUN_CPI) {
      const gap = Math.abs(xOf(point.year) - x);
      if (gap < dist) {
        best = point.year;
        dist = gap;
      }
    }
    setHotYear(best);
  };

  return (
    <section className="section longrun" id="fifty">
      <p className="map-kicker">Mythyl · India data</p>
      <h2>50 years of prices and prosperity in India</h2>
      <p className="longrun-lede">
        Cost of living, rupee income per person and real output per person, 1975–2025 · each set to 1× in 1975
      </p>

      <div className="longrun-kpis">
        <article className="longrun-kpi" data-series="cpi">
          <p className="longrun-kpi-value">{formatMultiple(end.cpi.value)}</p>
          <div>
            <h3>Cost of living</h3>
            <p>
              Consumer prices, 1975 → 2025
              <span>
                {formatLongRunCpi(start.cpi.raw)} → {formatLongRunCpi(end.cpi.raw)} · 2010=100
              </span>
            </p>
          </div>
        </article>
        <article className="longrun-kpi" data-series="nominal">
          <p className="longrun-kpi-value">{formatMultiple(end.nominal.value)}</p>
          <div>
            <h3>Nominal GDP per person</h3>
            <p>
              In current rupees
              <span>
                {formatRupees(start.nominal.raw)} → {formatRupees(end.nominal.raw)}
              </span>
            </p>
          </div>
        </article>
        <article className="longrun-kpi" data-series="real">
          <p className="longrun-kpi-value">{formatMultiple(end.real.value)}</p>
          <div>
            <h3>Real GDP per person</h3>
            <p>
              Inflation removed
              <span>
                {formatRupees(start.real.raw)} → {formatRupees(end.real.raw)}
              </span>
            </p>
          </div>
        </article>
      </div>

      <figure className="longrun-chart">
        <figcaption className="longrun-legend">
          <span data-series="nominal">
            <i /> Nominal GDP per person (current ₹)
          </span>
          <span data-series="cpi">
            <i /> Cost of living (consumer price index)
          </span>
          <span data-series="real">
            <i /> Real GDP per person (constant ₹, inflation removed)
          </span>
        </figcaption>
        <svg
          className="longrun-svg"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Fifty-year log chart of cost of living, nominal GDP per person, and real GDP per person, each indexed to 1× in 1975"
          onMouseMove={(event) => nearestYear(event.clientX, event.currentTarget)}
          onMouseLeave={() => setHotYear(null)}
          onClick={(event) => nearestYear(event.clientX, event.currentTarget)}
          onTouchStart={(event) => {
            const touch = event.touches[0];
            if (touch) nearestYear(touch.clientX, event.currentTarget);
          }}
          onTouchMove={(event) => {
            const touch = event.touches[0];
            if (touch) nearestYear(touch.clientX, event.currentTarget);
          }}
        >
          {Y_TICKS.map((tick) => (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={yOf(tick)}
                y2={yOf(tick)}
                stroke="rgba(231,220,200,0.12)"
                strokeWidth="1"
              />
              <text x={padLeft - 8} y={yOf(tick) + 3.5} textAnchor="end" className="longrun-tick">
                {tick}×
              </text>
            </g>
          ))}
          {xTicks.map((year) => (
            <text
              key={year}
              x={xOf(year)}
              y={height - 16}
              textAnchor="middle"
              className="longrun-tick"
              fill={shown.year === year ? "#f2e6cc" : undefined}
            >
              {year}
            </text>
          ))}
          <text x={padLeft} y={height - 2} className="longrun-scale">
            log scale
          </text>
          <line
            x1={xOf(1991)}
            x2={xOf(1991)}
            y1={padTop}
            y2={padTop + innerH}
            stroke="rgba(242,230,204,0.22)"
            strokeDasharray="3 5"
          />
          <text x={xOf(1991) + 6} y={padTop + 12} className="longrun-anno">
            1991 reforms
          </text>
          <line
            x1={xOf(2020)}
            x2={xOf(2020)}
            y1={padTop}
            y2={padTop + innerH}
            stroke="rgba(242,230,204,0.22)"
            strokeDasharray="3 5"
          />
          <text x={xOf(2020) - 6} y={padTop + 12} textAnchor="end" className="longrun-anno">
            Covid-19
          </text>
          <line
            x1={xOf(shown.year)}
            x2={xOf(shown.year)}
            y1={padTop}
            y2={padTop + innerH}
            stroke="rgba(242,230,204,0.5)"
            strokeDasharray="3 4"
            strokeWidth="1.2"
          />
          <path d={nominalPath} fill="none" stroke={NOMINAL_COLOR} strokeWidth={compact ? 2.4 : 2} strokeDasharray="5 5" strokeLinejoin="round" />
          <path d={cpiPath} fill="none" stroke={CPI_COLOR} strokeWidth={compact ? 2.8 : 2.4} strokeLinejoin="round" strokeLinecap="round" />
          <path d={realPath} fill="none" stroke={REAL_COLOR} strokeWidth={compact ? 2.8 : 2.4} strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={xOf(shown.year)} cy={yOf(shown.nominal.value)} r={compact ? 4.2 : 3.6} fill={NOMINAL_COLOR} />
          <circle cx={xOf(shown.year)} cy={yOf(shown.cpi.value)} r={compact ? 4.2 : 3.6} fill={CPI_COLOR} />
          <circle cx={xOf(shown.year)} cy={yOf(shown.real.value)} r={compact ? 4.2 : 3.6} fill={REAL_COLOR} />
          <circle cx={xOf(start.year)} cy={yOf(1)} r="4.2" fill="#f2e6cc" />
          <text x={xOf(start.year) + 8} y={yOf(1) + 16} className="longrun-anno">
            1× in 1975
          </text>
          <circle cx={xOf(end.year)} cy={yOf(end.nominal.value)} r="4" fill={NOMINAL_COLOR} />
          <circle cx={xOf(end.year)} cy={yOf(end.cpi.value)} r="4" fill={CPI_COLOR} />
          <circle cx={xOf(end.year)} cy={yOf(end.real.value)} r="4" fill={REAL_COLOR} />
          <circle cx={xOf(2020)} cy={yOf(covid.real.value)} r="3.4" fill={REAL_COLOR} />
          <text x={xOf(2020) - 8} y={yOf(covid.real.value) - 8} textAnchor="end" className="longrun-end" fill={REAL_COLOR}>
            {formatMultiple(covid.real.value)}
          </text>
          {compact ? null : (
            <>
              <text x={width - padRight + 10} y={yOf(end.nominal.value) - 8} className="longrun-end" fill={NOMINAL_COLOR}>
                {formatMultiple(end.nominal.value)}
              </text>
              <text x={width - padRight + 10} y={yOf(end.nominal.value) + 8} className="longrun-end-sub">
                Nominal GDP per person
              </text>
              <text x={width - padRight + 10} y={yOf(end.cpi.value) - 8} className="longrun-end" fill={CPI_COLOR}>
                {formatMultiple(end.cpi.value)}
              </text>
              <text x={width - padRight + 10} y={yOf(end.cpi.value) + 8} className="longrun-end-sub">
                Cost of living
              </text>
              <text x={width - padRight + 10} y={yOf(end.real.value) - 8} className="longrun-end" fill={REAL_COLOR}>
                {formatMultiple(end.real.value)}
              </text>
              <text x={width - padRight + 10} y={yOf(end.real.value) + 8} className="longrun-end-sub">
                Real GDP per person
              </text>
            </>
          )}
        </svg>
        <p className="longrun-readout">
          <b>{shown.year}</b>
          <span>
            Cost of living {formatMultiple(shown.cpi.value)} · {formatLongRunCpi(shown.cpi.raw)}
          </span>
          <span>
            Nominal GDP / person {formatMultiple(shown.nominal.value)} · {formatRupees(shown.nominal.raw)}
          </span>
          <span>
            Real GDP / person {formatMultiple(shown.real.value)} · {formatRupees(shown.real.raw)}
          </span>
        </p>
      </figure>

      <p className="longrun-note">{LONGRUN.comparability}</p>
      <p className="longrun-note">
        Sources: World Bank, World Development Indicators. Cost of living: FP.CPI.TOTL, consumer price index (2010=100),
        from IMF International Financial Statistics, a long-run linked series of India’s consumer price indices across
        base changes. GDP per person: NY.GDP.PCAP.CN (current ₹) and NY.GDP.PCAP.KN (constant ₹), from national
        statistics and World Bank. Not from mythyl.art/states (whose national series begin in 2011). Log scale keeps
        early decades readable. Real GDP per person is inflation-adjusted output per head, not household income.
      </p>
      <ul className="longrun-sources">
        {LONGRUN.sources.map((source) => (
          <li key={source.url}>
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
