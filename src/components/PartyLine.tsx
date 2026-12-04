"use client";

import { useMemo } from "react";
import type { PartyYear } from "@/lib/states";

export function PartyLine({
  cells,
  highlightYear,
  label,
  emptyLabel = "not on this list",
  onPickYear,
}: {
  cells: PartyYear[];
  highlightYear?: number | null;
  label: string;
  emptyLabel?: string;
  onPickYear?: (year: number) => void;
}) {
  const ticks = useMemo(() => {
    if (cells.length === 0) return [];
    const from = cells[0].year;
    const to = cells[cells.length - 1].year;
    const marks: number[] = [];
    const firstDecade = Math.ceil(from / 10) * 10;
    for (let year = firstDecade; year <= to; year += 10) marks.push(year);
    if (marks[0] !== from && (marks[0] ?? 0) - from >= 4) marks.unshift(from);
    if (marks[marks.length - 1] !== to && to - (marks[marks.length - 1] ?? 0) >= 4) marks.push(to);
    return marks;
  }, [cells]);

  if (cells.length === 0) return null;

  const from = cells[0].year;
  const to = cells[cells.length - 1].year;
  const span = Math.max(1, to - from);
  const shownYear =
    highlightYear != null && highlightYear >= from && highlightYear <= to ? highlightYear : to;
  const shown = cells.find((cell) => cell.year === shownYear) ?? cells[cells.length - 1];

  const pickYear = (clientX: number, target: HTMLElement) => {
    const box = target.getBoundingClientRect();
    const t = box.width <= 0 ? 0 : Math.max(0, Math.min(1, (clientX - box.left) / box.width));
    return from + Math.round(t * span);
  };

  return (
    <div className="party-line">
      <p className="state-chart-label">{label}</p>
      <div
        className="party-line-track"
        role="img"
        aria-label={label}
        onClick={(event) => onPickYear?.(pickYear(event.clientX, event.currentTarget))}
      >
        <div className="party-line-cells">
          {cells.map((cell, index) => {
            const prev = cells[index - 1];
            const shifted = Boolean(prev && (prev.cm !== cell.cm || prev.party !== cell.party));
            return (
              <i
                key={cell.year}
                style={cell.color ? { background: cell.color } : undefined}
                data-shift={shifted ? "true" : undefined}
                data-empty={cell.cm ? undefined : "true"}
                data-on={cell.year === shownYear ? "true" : undefined}
              />
            );
          })}
        </div>
        {highlightYear != null && highlightYear >= from && highlightYear <= to ? (
          <b
            className="party-line-pip"
            style={{ left: `${((highlightYear - from) / span) * 100}%` }}
          />
        ) : null}
      </div>
      <div className="party-line-ticks" aria-hidden="true">
        {ticks.map((year) => (
          <span key={year} style={{ left: `${((year - from) / span) * 100}%` }}>
            {year}
          </span>
        ))}
      </div>
      <p className="party-line-readout">
        {shown.cm ? (
          <>
            <b>{shown.year}</b> {shown.cm} · {shown.party}
          </>
        ) : (
          <>
            <b>{shown.year}</b> {emptyLabel}
          </>
        )}
      </p>
    </div>
  );
}
