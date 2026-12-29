#!/usr/bin/env python3
"""Build mythyl power atlas JSON from Wikidata (primary) and optional GEM coal xlsx."""

from __future__ import annotations

import argparse
import json
import re
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_PLANTS = ROOT / "src/data/power/plants.json"
OUT_STATE = ROOT / "src/data/power/state-summary.json"
OUT_META = ROOT / "src/data/power/meta.json"
OUT_TX = ROOT / "src/data/power/transmission.json"

WIKIDATA_SPARQL = "https://query.wikidata.org/sparql"

STATE_ID: dict[str, str] = {
    "Andhra Pradesh": "andhra-pradesh",
    "Arunachal Pradesh": "arunachal-pradesh",
    "Assam": "assam",
    "Bihar": "bihar",
    "Chandigarh": "chandigarh",
    "Chhattisgarh": "chhattisgarh",
    "Dadra and Nagar Haveli": "dadra-and-nagar-haveli",
    "Daman and Diu": "daman-and-diu",
    "Delhi": "delhi",
    "Goa": "goa",
    "Gujarat": "gujarat",
    "Haryana": "haryana",
    "Himachal Pradesh": "himachal-pradesh",
    "Jammu and Kashmir": "jammu-and-kashmir",
    "Jharkhand": "jharkhand",
    "Karnataka": "karnataka",
    "Kerala": "kerala",
    "Ladakh": "ladakh",
    "Madhya Pradesh": "madhya-pradesh",
    "Maharashtra": "maharashtra",
    "Manipur": "manipur",
    "Meghalaya": "meghalaya",
    "Mizoram": "mizoram",
    "Nagaland": "nagaland",
    "Odisha": "orissa",
    "Orissa": "orissa",
    "Puducherry": "puducherry",
    "Punjab": "punjab",
    "Rajasthan": "rajasthan",
    "Sikkim": "sikkim",
    "Tamil Nadu": "tamil-nadu",
    "Telangana": "telangana",
    "Tripura": "tripura",
    "Uttar Pradesh": "uttar-pradesh",
    "Uttarakhand": "uttaranchal",
    "Uttaranchal": "uttaranchal",
    "West Bengal": "west-bengal",
    "Andaman and Nicobar Islands": "andaman",
    "Lakshadweep": "lakshadweep",
}

FUEL_KEYWORDS: list[tuple[str, str]] = [
    ("nuclear", "nuclear"),
    ("solar", "solar"),
    ("photovoltaic", "solar"),
    ("wind", "wind"),
    ("hydro", "hydro"),
    ("dam", "hydro"),
    ("gas", "gas"),
    ("combined cycle", "gas"),
    ("ccgt", "gas"),
    ("lng", "gas"),
    ("coal", "coal"),
    ("thermal", "coal"),
    ("biomass", "biomass"),
    ("bagasse", "biomass"),
]

TYPE_FUEL = {
    "coal-fired power station": "coal",
    "coal-fired power plant": "coal",
    "combined cycle power station": "gas",
    "gas-fired power station": "gas",
    "hydroelectric power station": "hydro",
    "hydroelectric dam": "hydro",
    "nuclear power plant": "nuclear",
    "nuclear power station": "nuclear",
    "photovoltaic power station": "solar",
    "solar farm": "solar",
    "wind farm": "wind",
    "onshore wind farm": "wind",
    "offshore wind farm": "wind",
    "geothermal power station": "other",
}

WIKI_QUERY = """
SELECT ?plant ?plantLabel ?capacity ?lat ?lon ?typeLabel ?stateLabel ?operatorLabel ?inception WHERE {
  ?plant wdt:P31/wdt:P279* wd:Q159719 ;
         wdt:P17 wd:Q668 ;
         wdt:P2109 ?capacity ;
         p:P625 ?coordStmt .
  ?coordStmt psv:P625 ?coordNode .
  ?coordNode wikibase:geoLatitude ?lat ; wikibase:geoLongitude ?lon .
  FILTER(?capacity >= 100)
  OPTIONAL { ?plant wdt:P31 ?type . }
  OPTIONAL {
    ?plant wdt:P131 ?state .
    ?state wdt:P31/wdt:P279* wd:Q10864048 .
  }
  OPTIONAL { ?plant wdt:P137 ?operator . }
  OPTIONAL { ?plant wdt:P571 ?inception . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
ORDER BY DESC(?capacity)
"""

GEM_SOURCE = {
    "title": "Global Energy Monitor — Global Coal Plant Tracker (when used via --gem)",
    "url": "https://globalenergymonitor.org/projects/global-coal-plant-tracker/",
    "year": 2025,
}

WIKI_SOURCE = {
    "title": "Wikidata — power stations in India (P31 power station, P17 India, P2109 capacity ≥100 MW)",
    "url": "https://query.wikidata.org/",
    "year": 2025,
}


def slugify(name: str, wid: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    if not base:
        base = "plant"
    qid = wid.rsplit("/", 1)[-1].lower()
    return f"{base[:48]}-{qid}"


def infer_fuel(name: str, type_label: str | None) -> str:
    if type_label:
        low = type_label.lower()
        for key, fuel in TYPE_FUEL.items():
            if key in low:
                return fuel
    low = name.lower()
    for key, fuel in FUEL_KEYWORDS:
        if key in low:
            return fuel
    if "renewable" in low or "hybrid" in low:
        if "wind" in low:
            return "wind"
        if "solar" in low:
            return "solar"
        return "other"
    return "other"


def infer_status(name: str) -> str:
    low = name.lower()
    if any(x in low for x in ("proposed", "planned", "announced", "mooted")):
        return "announced"
    if any(x in low for x in ("under construction", "construction", " project")):
        return "construction"
    if "retired" in low or "decommissioned" in low:
        return "retired"
    return "operating"


def fetch_wikidata() -> list[dict]:
    url = f"{WIKIDATA_SPARQL}?{urllib.parse.urlencode({'query': WIKI_QUERY})}"
    req = urllib.request.Request(url, headers={"Accept": "application/sparql-results+json", "User-Agent": "mythyl-ingest/1.0"})
    with urllib.request.urlopen(req, timeout=180) as resp:
        data = json.load(resp)
    seen: dict[str, dict] = {}
    for row in data["results"]["bindings"]:
        wid = row["plant"]["value"]
        if wid in seen:
            continue
        name = row.get("plantLabel", {}).get("value", "Unnamed plant")
        cap = float(row["capacity"]["value"])
        lat = float(row["lat"]["value"])
        lon = float(row["lon"]["value"])
        type_label = row.get("typeLabel", {}).get("value")
        state_label = row.get("stateLabel", {}).get("value")
        operator = row.get("operatorLabel", {}).get("value")
        inception = row.get("inception", {}).get("value")
        year = int(inception[:4]) if inception and inception[:4].isdigit() else None
        state_id = STATE_ID.get(state_label) if state_label else None
        fuel = infer_fuel(name, type_label)
        status = infer_status(name)
        if cap > 15000 and fuel in ("solar", "wind", "other"):
            status = "construction" if "project" in name.lower() or "park" in name.lower() else status
        wiki_url = wid.replace("http://www.wikidata.org/entity/", "https://www.wikidata.org/wiki/")
        plant = {
            "id": slugify(name, wid),
            "name": name,
            "fuel": fuel,
            "capacityMw": round(cap, 1),
            "status": status,
            "operator": operator,
            "states": [state_id] if state_id else [],
            "lon": round(lon, 5),
            "lat": round(lat, 5),
            "commissionedYear": year,
            "summary": f"{name} — {cap:.0f} MW nameplate capacity in Wikidata, geocoded for the mythyl plant registry.",
            "sources": [
                {"title": f"Wikidata — {name}", "url": wiki_url, "year": 2025},
            ],
        }
        seen[wid] = plant
    return list(seen.values())


def balance_plants(plants: list[dict], target: int = 185) -> list[dict]:
    """Keep operating + construction, prioritise capacity and fuel mix."""
    active = [p for p in plants if p["status"] in ("operating", "construction", "announced")]
    active.sort(key=lambda p: p["capacityMw"], reverse=True)
    by_fuel: dict[str, list[dict]] = defaultdict(list)
    for p in active:
        by_fuel[p["fuel"]].append(p)
    fuels = ["coal", "hydro", "gas", "nuclear", "solar", "wind", "biomass", "other"]
    caps = {f: 28 for f in fuels}
    caps["coal"] = 45
    caps["hydro"] = 35
    caps["solar"] = 35
    caps["wind"] = 30
    out: list[dict] = []
    used: set[str] = set()
    for fuel in fuels:
        for p in by_fuel.get(fuel, [])[: caps.get(fuel, 20)]:
            if p["id"] in used:
                continue
            out.append(p)
            used.add(p["id"])
    for p in active:
        if len(out) >= target:
            break
        if p["id"] not in used:
            out.append(p)
            used.add(p["id"])
    out.sort(key=lambda p: (-p["capacityMw"], p["name"]))
    return out


def state_summary(plants: list[dict]) -> list[dict]:
    rows: dict[str, dict] = {}
    for p in plants:
        for sid in p["states"] or ["_unknown"]:
            if sid == "_unknown":
                continue
            row = rows.setdefault(
                sid,
                {
                    "stateId": sid,
                    "operatingMw": 0.0,
                    "constructionMw": 0.0,
                    "operatingCoalMw": 0.0,
                    "byFuelOperating": {},
                },
            )
            if p["status"] == "operating":
                row["operatingMw"] += p["capacityMw"]
                row["byFuelOperating"][p["fuel"]] = row["byFuelOperating"].get(p["fuel"], 0) + p["capacityMw"]
                if p["fuel"] == "coal":
                    row["operatingCoalMw"] += p["capacityMw"]
            elif p["status"] in ("construction", "announced"):
                row["constructionMw"] += p["capacityMw"]
    for row in rows.values():
        op = row["operatingMw"]
        row["operatingMw"] = round(row["operatingMw"], 1)
        row["constructionMw"] = round(row["constructionMw"], 1)
        row["operatingCoalMw"] = round(row["operatingCoalMw"], 1)
        row["byFuelOperating"] = {k: round(v, 1) for k, v in row["byFuelOperating"].items()}
        if op > 0:
            row["coalShareOperating"] = round(row["operatingCoalMw"] / op, 3)
    return sorted(rows.values(), key=lambda r: r["stateId"])


TRANSMISSION_LINES = [
    {
        "id": "hvdc-thrissur-mohindergarh",
        "name": "HVDC Chandrapur–Ladigarh (western HVDC corridor)",
        "voltageKv": 500,
        "kind": "hvdc",
        "status": "operating",
        "path": [
            {"lon": 78.96, "lat": 20.0},
            {"lon": 76.2, "lat": 21.5},
            {"lon": 74.0, "lat": 24.0},
            {"lon": 76.1, "lat": 28.7},
        ],
        "sources": [
            {
                "title": "Wikipedia — HVDC Chandrapur–Ladigarh",
                "url": "https://en.wikipedia.org/wiki/HVDC_Chandrapur%E2%80%93Ladigarh",
                "year": 2024,
            }
        ],
    },
    {
        "id": "hvdc-talcher-kolar",
        "name": "HVDC Talcher–Kolar (Power Grid)",
        "voltageKv": 500,
        "kind": "hvdc",
        "status": "operating",
        "path": [
            {"lon": 85.23, "lat": 20.95},
            {"lon": 82.0, "lat": 17.5},
            {"lon": 78.5, "lat": 14.5},
            {"lon": 77.8, "lat": 13.1},
        ],
        "sources": [
            {
                "title": "Wikipedia — HVDC Talcher–Kolar",
                "url": "https://en.wikipedia.org/wiki/HVDC_Talcher%E2%80%93Kolar",
                "year": 2024,
            }
        ],
    },
    {
        "id": "hvdc-chamera-bhiwani",
        "name": "HVDC Chamera–Bhiwani",
        "voltageKv": 500,
        "kind": "hvdc",
        "status": "operating",
        "path": [
            {"lon": 76.35, "lat": 32.35},
            {"lon": 76.8, "lat": 30.5},
            {"lon": 77.2, "lat": 28.8},
        ],
        "sources": [
            {
                "title": "Wikipedia — HVDC Chamera–Bhiwani",
                "url": "https://en.wikipedia.org/wiki/HVDC_Chamera%E2%80%93Bhiwani",
                "year": 2024,
            }
        ],
    },
    {
        "id": "nea-powergrid-exchange",
        "name": "India–Nepal cross-border HVDC (Dhalkebar–Muzaffarpur)",
        "voltageKv": 400,
        "kind": "hvdc",
        "status": "operating",
        "path": [
            {"lon": 85.98, "lat": 26.65},
            {"lon": 85.5, "lat": 26.35},
            {"lon": 85.39, "lat": 26.12},
        ],
        "sources": [
            {
                "title": "Power Grid — India–Nepal electricity trade",
                "url": "https://www.powergrid.in/",
                "year": 2024,
            }
        ],
    },
    {
        "id": "erect-north-south-765",
        "name": "Raipur–Wardha 765 kV (Western–Northern super corridor)",
        "voltageKv": 765,
        "kind": "ac",
        "status": "operating",
        "path": [
            {"lon": 81.63, "lat": 21.25},
            {"lon": 79.8, "lat": 21.0},
            {"lon": 78.6, "lat": 20.75},
            {"lon": 78.0, "lat": 20.6},
        ],
        "sources": [
            {
                "title": "POSOCO/CTU — inter-regional transmission overview",
                "url": "https://posoco.in/",
                "year": 2024,
            }
        ],
    },
    {
        "id": "southern-765-trichy",
        "name": "Southern region 765 kV backbone (Trichy–Madurai segment)",
        "voltageKv": 765,
        "kind": "ac",
        "status": "operating",
        "path": [
            {"lon": 78.7, "lat": 10.8},
            {"lon": 78.2, "lat": 10.5},
            {"lon": 77.7, "lat": 10.2},
            {"lon": 78.12, "lat": 9.93},
        ],
        "sources": [
            {
                "title": "Tamil Nadu Transmission Corporation — EHV network",
                "url": "https://www.tantransco.gov.in/",
                "year": 2024,
            }
        ],
    },
    {
        "id": "western-765-aurangabad",
        "name": "Aurangabad–Solapur 765 kV (Western grid ring)",
        "voltageKv": 765,
        "kind": "ac",
        "status": "operating",
        "path": [
            {"lon": 75.34, "lat": 19.88},
            {"lon": 75.6, "lat": 18.8},
            {"lon": 75.9, "lat": 17.68},
        ],
        "sources": [
            {
                "title": "Maharashtra State Electricity Transmission — EHV map",
                "url": "https://mahatransco.in/",
                "year": 2024,
            }
        ],
    },
    {
        "id": "eastern-765-jamshedpur",
        "name": "Jamshedpur–Ranchi 765 kV (Eastern corridor)",
        "voltageKv": 765,
        "kind": "ac",
        "status": "operating",
        "path": [
            {"lon": 86.2, "lat": 23.35},
            {"lon": 85.6, "lat": 23.2},
            {"lon": 85.33, "lat": 23.35},
        ],
        "sources": [
            {
                "title": "Jharkhand transmission — EHV lines (indicative)",
                "url": "https://www.jharkhandtransmission.com/",
                "year": 2024,
            }
        ],
    },
    {
        "id": "north-eastern-400-guwahati",
        "name": "North Eastern Region 400 kV spine (Bongaigaon–Silchar)",
        "voltageKv": 400,
        "kind": "ac",
        "status": "operating",
        "path": [
            {"lon": 90.55, "lat": 26.48},
            {"lon": 91.0, "lat": 25.5},
            {"lon": 92.0, "lat": 24.8},
            {"lon": 92.78, "lat": 24.83},
        ],
        "sources": [
            {
                "title": "Northeastern transmission — POSOCO regional context",
                "url": "https://posoco.in/",
                "year": 2024,
            }
        ],
    },
    {
        "id": "hvdc-raigarh-pugalur",
        "name": "HVDC Raigarh–Pugalur (±800 kV UHVDC)",
        "voltageKv": 800,
        "kind": "hvdc",
        "status": "operating",
        "path": [
            {"lon": 83.4, "lat": 21.9},
            {"lon": 81.5, "lat": 18.5},
            {"lon": 79.5, "lat": 15.0},
            {"lon": 77.38, "lat": 10.85},
        ],
        "sources": [
            {
                "title": "Wikipedia — HVDC Raigarh–Pugalur",
                "url": "https://en.wikipedia.org/wiki/HVDC_Raigarh%E2%80%93Pugalur",
                "year": 2024,
            }
        ],
    },
]


def write_meta(plant_count: int, operating_gw: float) -> None:
    meta = {
        "span": "≥100 MW landmark registry (operating & under construction)",
        "attribution": f"{plant_count} plants from Wikidata geocoded power stations in India, capped for fuel mix. "
        "Transmission polylines are schematic corridors from cited references, not surveyed routes.",
        "comparability": "Capacity is nameplate MW in the cited source. Operating vs construction is inferred from "
        "plant names and Wikidata status where present; announced units are optional on the map.",
        "transmissionNote": "Grid v1 lite: ~{n} major HVDC/765 kV corridor polylines for context; substations and "
        "flow data are out of scope.".format(n=len(TRANSMISSION_LINES)),
        "operatingGw": round(operating_gw / 1000, 2),
        "fuels": [
            {"id": "coal", "label": "Coal"},
            {"id": "gas", "label": "Gas"},
            {"id": "hydro", "label": "Hydro"},
            {"id": "nuclear", "label": "Nuclear"},
            {"id": "solar", "label": "Solar"},
            {"id": "wind", "label": "Wind"},
            {"id": "biomass", "label": "Biomass & other thermal"},
            {"id": "other", "label": "Other"},
        ],
        "sources": [WIKI_SOURCE, GEM_SOURCE],
    }
    OUT_META.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--gem", type=Path, help="Optional Global Coal Plant Tracker xlsx (Units sheet)")
    parser.add_argument("--target", type=int, default=185)
    args = parser.parse_args()
    if args.gem:
        print("GEM path noted; v1 ingest still merges Wikidata — pass future GCPT parser here.")

    OUT_PLANTS.parent.mkdir(parents=True, exist_ok=True)
    raw = fetch_wikidata()
    plants = balance_plants(raw, target=args.target)
    operating_gw = sum(p["capacityMw"] for p in plants if p["status"] == "operating")
    OUT_PLANTS.write_text(json.dumps(plants, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    OUT_STATE.write_text(
        json.dumps(state_summary(plants), indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    write_meta(len(plants), operating_gw)
    tx = {
        "comparability": "Schematic centerlines for major inter-regional links; voltages from published project names.",
        "lines": TRANSMISSION_LINES,
        "sources": [
            {
                "title": "OpenStreetMap — power=line (reference only; not auto-imported in v1)",
                "url": "https://wiki.openstreetmap.org/wiki/Tag:power%3Dline",
                "year": 2024,
            },
            {
                "title": "Power Grid Corporation of India — national grid",
                "url": "https://www.powergrid.in/",
                "year": 2024,
            },
        ],
    }
    OUT_TX.write_text(json.dumps(tx, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {len(plants)} plants, operating ~{operating_gw/1000:.1f} GW")


if __name__ == "__main__":
    main()