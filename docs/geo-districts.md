# India district geography (LGD)

District polygons for MapLibre choropleths (crop APY and similar). Join production
tables on **LGD district code**, not English names.

## Assets

| File | Role | Approx. size |
| --- | --- | --- |
| [`public/geo/india-districts.geojson`](../public/geo/india-districts.geojson) | Fill / line choropleth | ~2.0 MB (785 features) |
| [`public/geo/india-district-centroids.geojson`](../public/geo/india-district-centroids.geojson) | Optional bubble / label anchors | ~162 KB |

Source layer: Bharatlas **`lgd_districts`** (LGD snapshot 2024, 785 districts).  
Upstream attribution: [Local Government Directory](https://lgdirectory.gov.in/) via [yashveeeeeeer/india-geodata](https://github.com/yashveeeeeeer/india-geodata), curated download from [bharatlas.com/view/lgd_districts](https://bharatlas.com/view/lgd_districts).

**Licence:** CC0-1.0 / CC-BY-4.0 (credit LGD + publisher as above).  
Processed for mythyl: WGS84, Douglas–Peucker ~3% keep-shapes, coordinate precision `0.0001`, properties trimmed to join/display fields.

## Feature properties

| Property | Type | Use |
| --- | --- | --- |
| **`dist_lgd`** | string | **Primary join key** — LGD district code (e.g. `"525"`) |
| `state_lgd` | string | LGD state / UT code |
| `dtname` | string | District name (display only; do not join on this) |
| `stname` | string | State / UT name (display) |
| `dtcode11` | string \| null | Census 2011 district code (crosswalk to older tables) |
| `stcode11` | string \| null | Census 2011 state code |
| `state_id` | string \| omitted | Mythyl `states.json` `id` when a 1:1 LGD→mythyl map exists |

Constants and the LGD→`state_id` map live in `src/lib/geo.ts` (`DISTRICT_LGD_PROP`, `INDIA_DISTRICTS_URL`, `STATE_LGD_TO_ID`).

### Caveats

- Two polygons (`Muzaffarabad`, `Mirpur`) ship with `dist_lgd: "0"` (no LGD id). Keep for outline context; **exclude from APY joins**.
- LGD state `36` (Telangana) has no `state_id` yet — mythyl `states.json` still folds that geography into historical Andhra series naming.
- LGD state `38` is the merged Dadra & Nagar Haveli and Daman & Diu UT; mythyl still has separate `dadra-and-nagar-haveli` / `daman-and-diu` ids, so `state_id` is omitted there.
- Boundaries follow the 2024 LGD snapshot; DES/UPAg district rows from earlier years may need split/merge handling before join.

## MapLibre consumption

Same pattern as `/states` (`india-states.geojson` + `NAME_1` match), but join on `dist_lgd`:

```ts
import {
  DISTRICT_LGD_PROP,
  INDIA_BOUNDS,
  INDIA_CENTER,
  INDIA_DISTRICTS_URL,
  INDIA_FIT_PADDING,
} from "@/lib/geo";

// style.sources
districts: { type: "geojson", data: INDIA_DISTRICTS_URL },

// fill layer paint — values keyed by LGD code strings
"fill-color": [
  "match",
  ["get", DISTRICT_LGD_PROP],
  ...pairsOfDistLgdToColor,
  "#1c2018", // no data
],
```

Optional centroids source: `INDIA_DISTRICT_CENTROIDS_URL` for marker/bubble encodings like `/works` points.

Fit the map with existing `INDIA_BOUNDS` / `INDIA_FIT_PADDING` / `INDIA_CENTER`.
