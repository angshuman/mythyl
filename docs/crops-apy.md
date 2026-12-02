# India district crop APY

District × crop × season Area / Production / Yield for the crop-production map.

## Join

Primary key: **`dist_lgd`** (string LGD district code, no leading zeros).

Matches [`public/geo/india-districts.geojson`](../public/geo/india-districts.geojson) `properties.dist_lgd` from the district-geo layer. Exclude `dist_lgd: "0"`.

Sibling schema coordination (PR field names): `dist_lgd`, `crop`, `season`, `year`, `area_ha`, `production_tonnes`, `yield`.

## Coverage shipped

| Agricultural year | Status | Source |
| --- | --- | --- |
| 2014-15 … 2023-24 | **Final** (ten years; map defaults) | UPAg district APY via India Data Portal |
| 2024-25 | **Provisional** | Same feed; label until Final Estimates settle |

UPAg IDP dump begins 2013–14; this window is the ~10-year Final cut ending at the latest Final, plus provisional newest year. Older DES/APS (from 1997–98) needs a separate genealogy pass — see project `docs/crop-apy-historical-coverage.md`.

**Crops:** rice, wheat, maize, sugarcane, cotton, soybean, rapeseed_mustard, tur, gram.

**Seasons:** kharif, rabi, summer (as published).

**Units:** `area_ha` hectare · `production_tonnes` tonne · `yield` kg/ha.

Files: `src/data/crops/apy-<year>.json` + `meta.json`. Types: `src/lib/crops/schema.ts`.

## Provenance

- **UPAg / MoA&FW** district APY, obtained via [India Data Portal CKAN package `area-production-yield-apy`](https://ckandev.indiadataportal.com/dataset/area-production-yield-apy) (resource *Crop-wise Area, Production & Yield (UPAg)*).
- Licence: **ODC-BY** (attribution). Underlying compilation: DES / MoA&FW.
- Related portals: [UPAg](https://upag.gov.in/), [DES APY reports](https://data.desagri.gov.in/website/crops-apy-report-web).

Re-ingest:

```bash
python3 scripts/ingest-crop-apy.py
```

Uses `scripts/state-id-by-lgd.json` (optional `state_id` enrichment from the LGD district layer). Raw CSV is cached under `scripts/.cache/` (gitignored via normal hygiene — do not commit).

## Notes

- Prefer seasonal rows; do not double-count DES-style `Total` subtotals (UPAg feed used here has none).
- District splits/merges vs the 2024 LGD polygon snapshot can leave unmatched codes — drop orphans on join.
- Cotton follows UPAg publication units (ha / tonnes / kg/ha), not bales.
