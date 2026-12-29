import essayRows from "@/data/mines/essays.json";
import { MINES, SAFETY_NATIONAL } from "@/lib/mines";

type Essay = {
  id: string;
  title: string;
  kicker: string;
  color: string;
  paragraphs: [string, string];
};

const ESSAYS = essayRows as Essay[];

function national(year: number, scope: "coal_mines" | "non_coal" | "all_mines") {
  return SAFETY_NATIONAL.rows.find((row) => row.year === year && row.scope === scope);
}

export function MinesEssays() {
  const coal2000 = national(2000, "coal_mines");
  const coal2014 = national(2014, "coal_mines");
  const coal2025 = national(2025, "coal_mines");
  const nonCoal2025 = national(2025, "non_coal");
  const all2025 = national(2025, "all_mines");

  return (
    <div id="essays">
      {ESSAYS.map((essay) => {
        const rows =
          essay.id === "register"
            ? [
                { id: "sites", name: `${MINES.length} named sites`, detail: "atlas register" },
                {
                  id: "operating",
                  name: `${MINES.filter((mine) => mine.status === "operating").length} operating`,
                  detail: "status on the record",
                },
              ]
            : essay.id === "fatalities"
              ? [
                  {
                    id: "coal-2000",
                    name: coal2000 ? `${coal2000.fatalities} coal deaths` : "coal deaths",
                    detail: "2000 · Statement 5.1",
                  },
                  {
                    id: "coal-2014",
                    name: coal2014 ? `${coal2014.fatalities} coal deaths` : "coal deaths",
                    detail: "2014 · Statement 5.1",
                  },
                  {
                    id: "coal-2025",
                    name: coal2025 ? `${coal2025.fatalities} coal deaths` : "coal deaths",
                    detail: "2025 · LS 4081 sum",
                  },
                  {
                    id: "noncoal-2025",
                    name: nonCoal2025 ? `${nonCoal2025.fatalities} non-coal deaths` : "non-coal deaths",
                    detail: "2025 · LS 4081 sum",
                  },
                ]
              : [
                  { id: "ls2836", name: "LS 2836", detail: "state annexures 2015–2022" },
                  { id: "ls4081", name: "LS 4081", detail: "state annexures 2023–2025" },
                  {
                    id: "all-2025",
                    name: all2025 ? `${all2025.fatalities} all-mines deaths` : "all-mines deaths",
                    detail: "2025 · coal + non-coal",
                  },
                ];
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
