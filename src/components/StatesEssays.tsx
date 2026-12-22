import {
  ESSAYS,
  EVENTS,
  STATES,
  formatMultiple,
  formatPeople,
  longRunAt,
  longRunEnd,
  poorCountOf,
} from "@/lib/states";

export function StatesEssays() {
  const longRunEndPoint = longRunEnd();
  const covid = longRunAt(2020);
  return (
    <div id="essays">
      {ESSAYS.map((essay) => {
        const rows =
          essay.id === "income"
            ? [...STATES].filter((s) => s.series.some((p) => p.perCapitaRs != null)).sort((a, b) => (b.series.find((p) => p.perCapitaRs)?.perCapitaRs ?? 0) - (a.series.find((p) => p.perCapitaRs)?.perCapitaRs ?? 0)).slice(0, 8)
            : essay.id === "survival"
              ? [...STATES].filter((s) => s.series.some((p) => p.imr != null)).sort((a, b) => (b.series.find((p) => p.year === 2020 && p.imr != null)?.imr ?? 0) - (a.series.find((p) => p.year === 2020 && p.imr != null)?.imr ?? 0)).slice(0, 8)
              : essay.id === "poverty"
                ? [...STATES]
                    .filter((s) => poorCountOf(s, 2011) != null)
                    .sort((a, b) => (poorCountOf(b, 2011) ?? 0) - (poorCountOf(a, 2011) ?? 0))
                    .slice(0, 8)
              : essay.id === "longrun"
                ? [
                    { id: "lr-1975", name: "Each series set to 1×", year: 1975 },
                    { id: "lr-1991", name: "1991 reforms", year: 1991 },
                    {
                      id: "lr-2020",
                      name: covid ? `Covid-19 · real GDP ${formatMultiple(covid.real.value)}` : "Covid-19",
                      year: 2020,
                    },
                    {
                      id: "lr-2025",
                      name: longRunEndPoint
                        ? `Cost of living ${formatMultiple(longRunEndPoint.cpi.value)} · nominal ${formatMultiple(longRunEndPoint.nominal.value)} · real ${formatMultiple(longRunEndPoint.real.value)}`
                        : "2025",
                      year: 2025,
                    },
                  ]
              : EVENTS.filter((event) =>
                  essay.id === "reorganisation"
                    ? event.kind === "demographic" || event.id.includes("reorgan") || event.id.includes("telangana") || event.id.includes("jk")
                    : essay.id === "politics"
                      ? event.scale === "union"
                      : true,
                ).slice(0, 10);
        return (
          <section key={essay.id} className="section" id={essay.id}>
            <div className="essay-grid">
              <div>
                <p className="map-kicker">
                  <i
                    style={{
                      display: "inline-block",
                      width: "0.48rem",
                      height: "0.48rem",
                      borderRadius: "99px",
                      background: essay.color,
                      marginRight: "0.45rem",
                      verticalAlign: "middle",
                    }}
                  />
                  {essay.kicker}
                </p>
                <h2>{essay.title}</h2>
                {essay.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 48)}>{paragraph}</p>
                ))}
              </div>
              <ol className="essay-list">
                {rows.map((row) =>
                  "geoName" in row ? (
                    <li key={row.id}>
                      <b>{row.name}</b>
                      <span>
                        {essay.id === "poverty" && poorCountOf(row, 2011) != null
                          ? formatPeople(poorCountOf(row, 2011) as number)
                          : (row.formed ?? "")}
                      </span>
                    </li>
                  ) : (
                    <li key={row.id}>
                      <b>{row.name}</b>
                      <span>{row.year}</span>
                    </li>
                  ),
                )}
              </ol>
            </div>
          </section>
        );
      })}
    </div>
  );
}
