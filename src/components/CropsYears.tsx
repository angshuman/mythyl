"use client";

import { AG_YEARS, META, yearStatus, type AgYear } from "@/lib/crops";

export function CropsYears({
  year,
  onSelectYear,
}: {
  year: AgYear;
  onSelectYear: (year: AgYear) => void;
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
        {AG_YEARS.map((item) => {
          const status = yearStatus(item);
          return (
            <button
              key={item}
              type="button"
              role="listitem"
              className={item === year ? "on" : ""}
              onClick={() => onSelectYear(item)}
            >
              <strong>{item}</strong>
              <span>{status === "provisional" ? "provisional" : "Final"}</span>
            </button>
          );
        })}
      </div>
      <p className="crop-year-attribution">{META.attribution}</p>
    </section>
  );
}
