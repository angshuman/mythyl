import essayRows from "@/data/crops/essays.json";
import { AG_YEARS, CROP_DEFS, FINAL_YEARS, yearStatus } from "@/lib/crops";

type Essay = {
  id: string;
  title: string;
  kicker: string;
  color: string;
  paragraphs: [string, string];
};

const ESSAYS = essayRows as Essay[];

export function CropsEssays() {
  return (
    <div id="essays">
      {ESSAYS.map((essay) => {
        const rows =
          essay.id === "crops"
            ? CROP_DEFS
            : essay.id === "years"
              ? AG_YEARS.map((year) => ({
                  id: year,
                  name: year,
                  detail: yearStatus(year) === "provisional" ? "provisional" : "Final",
                }))
              : CROP_DEFS.slice(0, 6).map((crop) => ({
                  id: crop.id,
                  name: crop.label,
                  detail: "major crop",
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
                {essay.id === "years" ? (
                  <p>
                    Map default year: {FINAL_YEARS[FINAL_YEARS.length - 1]} (latest Final). Provisional years stay on
                    the scrubber with a clear label.
                  </p>
                ) : null}
              </div>
              <ol className="essay-list">
                {rows.map((row) => (
                  <li key={row.id}>
                    <b>{"label" in row ? row.label : row.name}</b>
                    <span>{"color" in row ? "crop" : "detail" in row ? row.detail : ""}</span>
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
