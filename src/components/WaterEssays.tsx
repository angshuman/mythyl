import essayRows from "@/data/water/essays.json";
import {
  CATEGORY_LABEL,
  META,
  UNITS,
  formatStage,
  ranked,
} from "@/lib/water";

type Essay = {
  id: string;
  title: string;
  kicker: string;
  color: string;
  paragraphs: [string, string];
};

const ESSAYS = essayRows as Essay[];

export function WaterEssays() {
  const over = ranked("stage").filter((unit) => unit.stagePct > 100);
  const dry = ranked("stage").slice(0, 5);
  const wet = [...UNITS].sort((a, b) => a.stagePct - b.stagePct).slice(0, 5);

  return (
    <div id="essays">
      {ESSAYS.map((essay) => {
        const rows =
          essay.id === "stage"
            ? [
                { id: "units", name: "Assessment units", detail: String(META.national.units) },
                { id: "oe", name: "Over-exploited", detail: `${META.national.overExploited}` },
                { id: "cr", name: "Critical", detail: `${META.national.critical}` },
                { id: "sc", name: "Semi-critical", detail: `${META.national.semiCritical}` },
                { id: "safe", name: "Safe", detail: `${META.national.safe}` },
              ]
            : essay.id === "northwest"
              ? over.map((unit) => ({
                  id: unit.id,
                  name: unit.name,
                  detail: formatStage(unit.stagePct),
                }))
              : essay.id === "irrigation"
                ? dry.map((unit) => ({
                    id: unit.id,
                    name: unit.name,
                    detail: formatStage(unit.stagePct),
                  }))
                : wet.map((unit) => ({
                    id: unit.id,
                    name: unit.name,
                    detail: `${formatStage(unit.stagePct)} · ${CATEGORY_LABEL[unit.category]}`,
                  }));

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
                {rows.map((row) => (
                  <li key={row.id}>
                    <b>{row.name}</b>
                    <span>{row.detail}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        );
      })}
    </div>
  );
}
