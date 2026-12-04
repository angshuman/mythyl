import Link from "next/link";
import { SITE } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="site-footer" id="colophon">
      <div className="site-footer-grid">
        <div className="site-footer-col">
          <p className="site-footer-kicker">Contact</p>
          <p>
            <a className="site-footer-mail" href={`mailto:${SITE.contact}`}>
              {SITE.contact}
            </a>
          </p>
        </div>
        <div className="site-footer-col">
          <p className="site-footer-kicker">Data</p>
          {SITE.data.map((paragraph) => (
            <p key={paragraph.slice(0, 48)}>{paragraph}</p>
          ))}
        </div>
        <div className="site-footer-col">
          <p className="site-footer-kicker">Use of AI</p>
          {SITE.ai.map((paragraph) => (
            <p key={paragraph.slice(0, 48)}>{paragraph}</p>
          ))}
        </div>
      </div>
      <div className="site-footer-sources">
        <p className="site-footer-kicker">Sources</p>
        <p className="site-footer-note">{SITE.sourceNote}</p>
        <div className="site-footer-source-grid">
          {SITE.groups.map((group) => (
            <section key={group.id} className="site-footer-source-group">
              <h2>
                {group.href ? (
                  <Link href={group.href}>{group.title}</Link>
                ) : (
                  group.title
                )}
              </h2>
              <ul>
                {group.items.map((item) => (
                  <li key={item.url}>
                    <a href={item.url} target="_blank" rel="noreferrer">
                      {item.title}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <p className="site-footer-license">
          Crop area, production, and yield via India Data Portal / UPAg, Open Data Commons Attribution License
          (ODC-BY). Copyright in other underlying data remains with the original publishers.
        </p>
      </div>
    </footer>
  );
}
