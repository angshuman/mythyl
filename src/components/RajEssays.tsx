import { essayConflicts, essayYears, ESSAYS, formatTakeShort } from "@/lib/raj";

export function RajEssays() {
  return (
    <div id="essays">
      {ESSAYS.map((essay) => {
        const rows = essayConflicts(essay);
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
                {rows.map((conflict) => (
                  <li key={conflict.id}>
                    <b>{conflict.name}</b>
                    <span className={conflict.take ? "essay-list-money" : undefined}>
                      {essayYears(conflict)}
                      {conflict.take ? ` · ${formatTakeShort(conflict.take)}` : ""}
                    </span>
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
