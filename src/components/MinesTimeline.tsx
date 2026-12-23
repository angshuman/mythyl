"use client";

import {
  ACCIDENT_RED,
  ACCIDENT_YEAR_MAX,
  ACCIDENT_YEAR_MIN,
  type MineAccidentEvent,
} from "@/lib/mines";

function pct(year: number): number {
  const span = ACCIDENT_YEAR_MAX - ACCIDENT_YEAR_MIN;
  if (span <= 0) return 50;
  const raw = ((year - ACCIDENT_YEAR_MIN) / span) * 100;
  return 2.4 + (Math.min(100, Math.max(0, raw)) / 100) * 95.2;
}

function accidentTicks(): number[] {
  const ticks = [ACCIDENT_YEAR_MIN];
  const firstDecade = Math.ceil((ACCIDENT_YEAR_MIN + 1) / 10) * 10;
  for (let year = firstDecade; year < ACCIDENT_YEAR_MAX; year += 10) {
    if (year - ticks[ticks.length - 1] >= 8) ticks.push(year);
  }
  if (ACCIDENT_YEAR_MAX - ticks[ticks.length - 1] >= 4) ticks.push(ACCIDENT_YEAR_MAX);
  else ticks[ticks.length - 1] = ACCIDENT_YEAR_MAX;
  return ticks;
}

function dateLabel(event: MineAccidentEvent): string {
  const { year, month } = event.accident;
  return month ? `${year}–${String(month).padStart(2, "0")}` : String(year);
}

function deathLabel(event: MineAccidentEvent): string {
  const { deaths, injured } = event.accident;
  const dead = deaths != null ? `${deaths} dead` : null;
  const hurt = injured != null ? `${injured} injured` : null;
  return [dead, hurt].filter(Boolean).join(" · ") || "named accident";
}

export function MinesTimeline({
  events,
  selected,
  mineId,
  onSelect,
  onClose,
}: {
  events: MineAccidentEvent[];
  selected: MineAccidentEvent | null;
  mineId: string | null;
  onSelect: (event: MineAccidentEvent) => void;
  onClose: () => void;
}) {
  const ticks = accidentTicks();
  const seen = new Map<number, number>();

  return (
    <section className="years" id="years">
      <div className="years-head">
        <p className="years-kicker">Years</p>
        <p className="years-lede">
          Named pit-level accidents. Red dots on the map. Click a diamond to fly to the mine
          {events.length ? ` · ${events.length} on this view` : ""}.
        </p>
      </div>
      <div className="years-body mine-years">
        <div className="years-lane">
          <button type="button" className="years-family on" disabled>
            Accidents
          </button>
          <div className="years-plot">
            {ticks.map((year) => (
              <span key={year} className="years-tick" style={{ left: `${pct(year)}%` }}>
                {year}
              </span>
            ))}
            {events.map((event) => {
              const offset = seen.get(event.accident.year) ?? 0;
              seen.set(event.accident.year, offset + 1);
              const on = selected?.id === event.id;
              const mineHot = mineId === event.mine.id;
              const dim = Boolean(selected || mineId) && !on && !mineHot;
              return (
                <button
                  key={event.id}
                  type="button"
                  className="years-day"
                  data-id={event.id}
                  data-mine={event.mine.id}
                  data-hot={on || (mineHot && !selected) ? "true" : "false"}
                  title={`${event.mine.name} · ${dateLabel(event)} · ${deathLabel(event)}`}
                  style={{
                    left: `calc(${pct(event.accident.year + offset * 0.16)}% - 3px)`,
                    background: ACCIDENT_RED,
                    opacity: dim ? 0.35 : 1,
                    zIndex: on || mineHot ? 6 : 5,
                  }}
                  onClick={() => (on ? onClose() : onSelect(event))}
                />
              );
            })}
          </div>
        </div>
      </div>
      {selected ? (
        <div className="years-drawer" data-open="true">
          <div className="years-drawer-inner">
            <p className="map-kicker">
              {dateLabel(selected)} · {deathLabel(selected)}
            </p>
            <h3>{selected.mine.name}</h3>
            <p>{selected.accident.summary}</p>
            <ul className="map-card-sources">
              {(selected.accident.sources.length ? selected.accident.sources : selected.mine.sources).map(
                (source) => (
                  <li key={source.url} className="map-card-source">
                    <a className="map-card-source-link" href={source.url} target="_blank" rel="noreferrer">
                      {source.title} →
                    </a>
                  </li>
                ),
              )}
            </ul>
            <button type="button" className="card-close" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
