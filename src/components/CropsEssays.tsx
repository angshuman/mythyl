import { CROPS, ESSAYS, YEARS, formatAgYear } from "@/lib/crops";

export function CropsEssays() {
  return (
    <div id="essays">
      {ESSAYS.map((essay) => {
        const rows =
          essay.id === "crops"
            ? CROPS
            : essay.id === "years"
              ? YEARS.map((year) => ({ id: String(year), name: formatAgYear(year), detail: "ag year" }))
              : CROPS.slice(0, 6).map((crop) => ({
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
