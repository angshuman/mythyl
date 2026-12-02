# mythyl

Infographics at [mythyl.art](https://mythyl.art). A subject, made visible.

```
npm install
npm run dev
```

- `/` — landing
- `/conflicts` — map, scored years, Northeast essay

Live records are JSON in `src/data/conflicts/`. Loaders and types live in `src/lib/conflicts/`. Fatality figures are ranges with sources, or omitted.

Research notes (from parallel passes) land in `docs/`.

District choropleth geography (LGD-coded polygons for crop APY and similar) lives in
`public/geo/india-districts.geojson`; join on `dist_lgd`. See `docs/geo-districts.md`.
