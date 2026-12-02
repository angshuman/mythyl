export function CropsNotes() {
  return (
    <section className="section crop-notes" id="notes" data-atlas="crops">
      <p className="map-kicker">Reading the map</p>
      <h2>Seasons, yield, and what is missing</h2>
      <div className="crop-notes-grid">
        <article>
          <h3>Seasons</h3>
          <p>
            APY is seasonal, not one yearly cell. An agricultural year runs roughly July–June. Pick a season on the
            map — do not add Kharif to Rabi unless you mean a multi-season total.
          </p>
          <ul>
            <li>
              <b>Kharif</b> — monsoon crop (sow ~Jun–Sep): rice, maize, cotton, soybean, tur
            </li>
            <li>
              <b>Rabi</b> — cool-season crop (sow ~Oct–Jan): wheat, gram, mustard
            </li>
            <li>
              <b>Summer</b> — hot-weather / Zaid (~Mar–Jun); thinner coverage
            </li>
            <li>
              <b>Whole year</b> — one annual row (e.g. long-duration crops); not included in All seasons
            </li>
            <li>
              <b>All seasons</b> — map-derived sum of Kharif + Rabi + Summer for one crop; not a DES annual cell
            </li>
          </ul>
        </article>
        <article>
          <h3>Yield</h3>
          <p>
            Yield is production ÷ area for that crop × district × season × year, published here as{" "}
            <b>kg per hectare</b>. It is a seasonal productivity figure — not a farm-plot reading and not an all-year
            average unless the row itself is whole year.
          </p>
        </article>
        <article>
          <h3>Why not vegetables?</h3>
          <p>
            This map’s nine crops are the principal <b>field crops</b> with the densest district × season series in DES
            / UPAg APY. Tomatoes, onions, potatoes and the like live mainly in a{" "}
            <b>separate horticulture stream</b> (NHB / HAPIS) — patchier district coverage and a different ingest, not a
            slug flip on this panel.
          </p>
        </article>
      </div>
    </section>
  );
}
