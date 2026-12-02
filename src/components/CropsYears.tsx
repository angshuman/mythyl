"use client";

import { META, YEARS, formatAgYear } from "@/lib/crops";

export function CropsYears({
  year,
  onSelectYear,
}: {
  year: number;
  onSelectYear: (year: number) => void;
}) {
  return (
    <section className="years" id="years" data-atlas="crops">
      <div className="years-head crop-years-head">
        <div>
          <p className="years-kicker">Agricultural years</p>
          <h2>Final estimates, then the map</h2>
          <p className="years-note">{META.comparability}</p>
        </div>
      </div>
      <div className="crop-year-rail" role="list">
        {YEARS.map((item) => (
          <button
            key={item}
            type="button"
            role="listitem"
            className={item === year ? "on" : ""}
            onClick={() => onSelectYear(item)}
          >
            <strong>{formatAgYear(item)}</strong>
            <span>{item === YEARS[YEARS.length - 1] && META.fixture ? "fixture · treat as provisional" : "fixture Final"}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
