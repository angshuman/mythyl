#!/usr/bin/env python3
"""Ingest district × crop APY for mythyl from India Data Portal UPAg CSV.

Primary source: MoA&FW / UPAg district APY republished on India Data Portal
(CKAN package area-production-yield-apy), ODC-BY.

Downloads the UPAg resource (UUID may rotate — resolve via package_show),
filters to major crops + recent agricultural years, normalises LGD codes to
match public/geo/india-districts.geojson `dist_lgd`, and writes year-split
JSON under src/data/crops/.

Usage:
  python3 scripts/ingest-crop-apy.py
  python3 scripts/ingest-crop-apy.py --csv /path/to/cropwise-area-production-yield-upag.csv
"""

from __future__ import annotations

import argparse
import csv
import json
import ssl
import urllib.request
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "src" / "data" / "crops"
CROSSWALK_PATH = Path(__file__).resolve().parent / "state-id-by-lgd.json"

PACKAGE_API = (
    "https://ckandev.indiadataportal.com/api/3/action/package_show"
    "?id=area-production-yield-apy"
)
UPAG_RESOURCE_NAME = "Crop-wise Area, Production & Yield (UPAg)"

CROP_MAP = {
    "Rice": "rice",
    "Wheat": "wheat",
    "Maize": "maize",
    "Sugarcane": "sugarcane",
    "Cotton": "cotton",
    "Soybean": "soybean",
    "Rapeseed & Mustard": "rapeseed_mustard",
    "Tur": "tur",
    "Gram": "gram",
}

# Agricultural years to ship (~10 Final + newest provisional).
# UPAg IDP dump starts 2013-14; we take 2014-15…2023-24 Final + 2024-25 provisional.
YEAR_MAP = {
    "2014-2015": "2014-15",
    "2015-2016": "2015-16",
    "2016-2017": "2016-17",
    "2017-2018": "2017-18",
    "2018-2019": "2018-19",
    "2019-2020": "2019-20",
    "2020-2021": "2020-21",
    "2021-2022": "2021-22",
    "2022-2023": "2022-23",
    "2023-2024": "2023-24",
    "2024-2025": "2024-25",
}

FINAL_YEARS = {
    "2014-15",
    "2015-16",
    "2016-17",
    "2017-18",
    "2018-19",
    "2019-20",
    "2020-21",
    "2021-22",
    "2022-23",
    "2023-24",
}
PROVISIONAL_YEARS = {"2024-25"}

SEASON_MAP = {
    "Kharif": "kharif",
    "Rabi": "rabi",
    "Summer": "summer",
    "Autumn": "autumn",
    "Winter": "winter",
    "Whole Year": "whole_year",
}


def resolve_upag_csv_url() -> str:
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(PACKAGE_API, context=ctx, timeout=60) as resp:
        payload = json.load(resp)
    if not payload.get("success"):
        raise RuntimeError(f"package_show failed: {payload}")
    for resource in payload["result"].get("resources") or []:
        if resource.get("name") == UPAG_RESOURCE_NAME:
            url = resource.get("url")
            if not url:
                break
            return url
    raise RuntimeError(f"UPAg resource {UPAG_RESOURCE_NAME!r} not found in package")


def download(url: str, dest: Path) -> None:
    print(f"Downloading {url}")
    req = urllib.request.Request(url, headers={"User-Agent": "mythyl-crop-apy-ingest/1.0"})
    with urllib.request.urlopen(req, timeout=300) as resp, dest.open("wb") as out:
        while True:
            chunk = resp.read(1024 * 1024)
            if not chunk:
                break
            out.write(chunk)
    print(f"Saved {dest} ({dest.stat().st_size} bytes)")


def norm_lgd(value: str | None) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    if not text or text in {"0", "0.0", "nan", "None"}:
        return None
    try:
        return str(int(float(text)))
    except ValueError:
        return None


def to_float(value: str | None) -> float | None:
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    try:
        number = float(text)
    except ValueError:
        return None
    if number != number:  # NaN
        return None
    return number


def load_crosswalk() -> dict[str, str]:
    if not CROSSWALK_PATH.exists():
        return {}
    data = json.loads(CROSSWALK_PATH.read_text())
    return {str(k): v for k, v in (data.get("by_dist_lgd") or {}).items() if v}


def ingest(csv_path: Path) -> dict[str, list[dict]]:
    by_dist_state = load_crosswalk()
    by_year: dict[str, list[dict]] = {short: [] for short in YEAR_MAP.values()}
    skipped = Counter()

    with csv_path.open(newline="", encoding="utf-8-sig", errors="replace") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            raw_year = (row.get("year") or "").strip()
            year = YEAR_MAP.get(raw_year)
            if not year:
                continue
            crop = CROP_MAP.get((row.get("crop_name") or "").strip())
            if not crop:
                continue
            season = SEASON_MAP.get((row.get("season") or "").strip())
            if not season:
                skipped["bad_season"] += 1
                continue
            # India Analyzed notes DES "Total" is a subtotal — UPAg lacks it, but guard anyway.
            if season == "total":
                skipped["season_total"] += 1
                continue

            dist_lgd = norm_lgd(row.get("district_code"))
            if not dist_lgd or dist_lgd == "0":
                skipped["no_dist_lgd"] += 1
                continue

            area_ha = to_float(row.get("area"))
            production_tonnes = to_float(row.get("production"))
            yield_kg_ha = to_float(row.get("yield"))
            if area_ha is None and production_tonnes is None and yield_kg_ha is None:
                skipped["empty_metrics"] += 1
                continue

            state_lgd = norm_lgd(row.get("state_code"))
            record = {
                "dist_lgd": dist_lgd,
                "state_lgd": state_lgd,
                "crop": crop,
                "season": season,
                "year": year,
                "area_ha": area_ha,
                "production_tonnes": production_tonnes,
                "yield": yield_kg_ha,
            }
            state_id = by_dist_state.get(dist_lgd)
            if state_id:
                record["state_id"] = state_id
            by_year[year].append(record)

    print("skip reasons", dict(skipped))
    for year, rows in by_year.items():
        rows.sort(key=lambda r: (r["crop"], r["season"], int(r["dist_lgd"])))
        print(year, len(rows))
    return by_year


def write_outputs(by_year: dict[str, list[dict]], source_url: str) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    year_files = []
    for year, rows in by_year.items():
        status = "provisional" if year in PROVISIONAL_YEARS else "final"
        payload = {
            "year": year,
            "status": status,
            "crop_count": len({r["crop"] for r in rows}),
            "row_count": len(rows),
            "rows": rows,
        }
        path = OUT_DIR / f"apy-{year}.json"
        path.write_text(json.dumps(payload, separators=(",", ":")) + "\n")
        year_files.append(
            {
                "year": year,
                "status": status,
                "file": path.name,
                "row_count": len(rows),
            }
        )
        print("wrote", path, f"({path.stat().st_size} bytes)")

    meta = {
        "title": "India district crop APY (major crops)",
        "grain": "district × crop × season × agricultural year",
        "join": {
            "district": "dist_lgd",
            "matches": "public/geo/india-districts.geojson properties.dist_lgd",
            "exclude": 'dist_lgd "0"',
        },
        "fields": {
            "dist_lgd": "LGD district code (string, no leading zeros)",
            "state_lgd": "LGD state / UT code (string)",
            "state_id": "Optional mythyl states.json id when crosswalk matches",
            "crop": "Canonical crop slug",
            "season": "kharif | rabi | summer (| autumn | winter | whole_year if present)",
            "year": "Agricultural year short label (July–June), e.g. 2022-23",
            "area_ha": "Area in hectares",
            "production_tonnes": "Production in tonnes (cotton as published by UPAg; treat as tonnes lint-equivalent as released)",
            "yield": "Yield in kg per hectare (as published)",
        },
        "crops": sorted(CROP_MAP.values()),
        "years": year_files,
        "units": {
            "area_ha": "hectare",
            "production_tonnes": "tonne",
            "yield": "kg/ha",
        },
        "status_notes": {
            "final": "Treated as Final district releases for map defaults (2014-15 through 2023-24; ten agricultural years).",
            "provisional": "2024-25 is labelled provisional until Final Estimates settle; keep available but do not present as Final.",
        },
        "attribution": (
            "Ministry of Agriculture & Farmers Welfare / UPAg district APY, "
            "obtained via India Data Portal (CKAN package area-production-yield-apy), "
            "Open Data Commons Attribution License (ODC-BY). Underlying statistics: "
            "Directorate of Economics & Statistics (DES), MoA&FW."
        ),
        "sources": [
            {
                "title": "India Data Portal — Area, Production, Yield (APY)",
                "url": "https://ckandev.indiadataportal.com/dataset/area-production-yield-apy",
                "license": "ODC-BY",
            },
            {
                "title": "UPAg — Unified Portal for Agricultural Statistics",
                "url": "https://upag.gov.in/",
            },
            {
                "title": "DES APY reports",
                "url": "https://data.desagri.gov.in/website/crops-apy-report-web",
            },
            {
                "title": "CKAN package_show (resource URL resolver)",
                "url": PACKAGE_API,
            },
            {
                "title": "Ingest resolved UPAg CSV URL at build time",
                "url": source_url,
            },
        ],
        "comparability": (
            "Rows are seasonal (Kharif / Rabi / Summer). Do not invent an annual total "
            "by summing seasons without care for Whole Year crops; sugarcane is typically "
            "one seasonal row. District splits/merges across LGD snapshots can leave "
            "orphans vs 2024 district polygons — join on dist_lgd and drop unmatched. "
            "Cotton units follow UPAg publication (area ha, production tonnes, yield kg/ha)."
        ),
    }
    meta_path = OUT_DIR / "meta.json"
    meta_path.write_text(json.dumps(meta, indent=2) + "\n")
    print("wrote", meta_path)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", type=Path, help="Local UPAg CSV (skip download)")
    parser.add_argument(
        "--cache-dir",
        type=Path,
        default=ROOT / "scripts" / ".cache",
        help="Where to store downloaded CSV",
    )
    args = parser.parse_args()

    if args.csv:
        csv_path = args.csv
        source_url = str(csv_path)
    else:
        args.cache_dir.mkdir(parents=True, exist_ok=True)
        source_url = resolve_upag_csv_url()
        csv_path = args.cache_dir / "cropwise-area-production-yield-upag.csv"
        download(source_url, csv_path)

    by_year = ingest(csv_path)
    write_outputs(by_year, source_url=source_url)


if __name__ == "__main__":
    main()
