#!/usr/bin/env python3
"""Fetch state CPI (General + Food & Beverages) annual averages from MOSPI API → cpi.json.

MOSPI’s household CPI (combined, 2012=100) begins January 2011. Years before 2013
are the official Back series on that same base; 2013 onward is Current. Do not
splice the discontinued 2010=100 tables or Labour Bureau CPI-AL/IW onto these
index levels.
"""

from __future__ import annotations

import argparse
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src/data/states/cpi.json"
API = "https://api.mospi.gov.in/api/cpi/getCPIIndex"

YEAR_MIN = 2011
YEAR_MAX = 2025

MOSPI_TO_MYTHYL: dict[int, str] = {
    1: "jammu-and-kashmir",
    2: "himachal-pradesh",
    3: "punjab",
    4: "chandigarh",
    5: "uttaranchal",
    6: "haryana",
    7: "delhi",
    8: "rajasthan",
    9: "uttar-pradesh",
    10: "bihar",
    11: "sikkim",
    12: "arunachal-pradesh",
    13: "nagaland",
    14: "manipur",
    15: "mizoram",
    16: "tripura",
    17: "meghalaya",
    18: "assam",
    19: "west-bengal",
    20: "jharkhand",
    21: "orissa",
    22: "chhattisgarh",
    23: "madhya-pradesh",
    24: "gujarat",
    25: "daman-and-diu",
    26: "dadra-and-nagar-haveli",
    27: "maharashtra",
    28: "andhra-pradesh",
    29: "karnataka",
    30: "goa",
    31: "lakshadweep",
    32: "kerala",
    33: "tamil-nadu",
    34: "puducherry",
    35: "andaman",
    36: "telangana",
}

MONTHS = ",".join(str(m) for m in range(1, 13))
SUBGROUP = {
    "cpiCombined": "General-Overall",
    "cpiFood": "Food and Beverages-Overall",
}
GROUP_CODE = {"cpiCombined": 0, "cpiFood": 1}

COMPARABILITY = (
    "State CPI from MOSPI’s 2012-base monthly series (Combined sector). "
    "cpiCombined is the General (all-items) index; cpiFood is the Food and Beverages group. "
    "Each point is the calendar-year average of published monthly indices where at least six months exist. "
    "2011–2012 are MOSPI’s official 2012=100 back series; from 2013 the current series. "
    "Household CPI on this base begins January 2011. "
    "Do not splice to the discontinued 2010=100 household tables, Labour Bureau CPI-AL/IW, or 2011–12 NSDP. "
    "State indices use state-specific weights — cross-state levels are indicative, not one national basket. "
    "Jammu and Kashmir from October 2019 follows the combined UT series; Ladakh has no separate CPI. "
    "MOSPI publishes a Telangana series on this 2012=100 scale from 2011, including the back series. "
    "Arunachal Pradesh is often missing when MOSPI price-reporting coverage is thin."
)

SOURCES = [
    {
        "title": "MOSPI: State/UT wise Group CPI (monthly, base 2012=100)",
        "url": "https://mospi.gov.in/web/mospi/consumer-price-index",
        "year": 2025,
    },
    {
        "title": "MOSPI CPI open API (getCPIIndex)",
        "url": "https://api.mospi.gov.in/",
        "year": 2025,
    },
    {
        "title": "RBI Handbook Table 108–109: state average CPI inflation (cross-check)",
        "url": "https://www.rbi.org.in/Scripts/PublicationsView.aspx?id=23557",
        "year": 2025,
    },
]


def series_for(year: int) -> str:
    return "Back" if year < 2013 else "Current"


def fetch_page(state_code: int, year: int, field: str, page: int) -> dict:
    params = {
        "base_year": "2012",
        "series": series_for(year),
        "year": str(year),
        "month_code": MONTHS,
        "state_code": str(state_code),
        "sector_code": "3",
        "group_code": str(GROUP_CODE[field]),
        "limit": "100",
        "page": str(page),
        "Format": "JSON",
    }
    url = f"{API}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"User-Agent": "mythyl-states-cpi-ingest/1.0"})
    last_exc: Exception | None = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                payload = json.load(resp)
            if not payload.get("statusCode"):
                raise RuntimeError(payload.get("msg") or "MOSPI statusCode false")
            return payload
        except (urllib.error.URLError, TimeoutError, RuntimeError, json.JSONDecodeError) as exc:
            last_exc = exc
            time.sleep(0.6 * (attempt + 1))
    raise last_exc or RuntimeError("MOSPI fetch failed")


def fetch_year(state_code: int, year: int, field: str) -> float | None:
    want = SUBGROUP[field]
    by_month: dict[str, float] = {}
    page = 1
    total_pages = 1
    while page <= total_pages:
        payload = fetch_page(state_code, year, field, page)
        meta = payload.get("meta_data") or {}
        try:
            total_pages = int(meta.get("totalPages") or 1)
        except (TypeError, ValueError):
            total_pages = 1
        for row in payload.get("data") or []:
            if row.get("subgroup") != want:
                continue
            try:
                by_month[str(row.get("month"))] = float(row["index"])
            except (KeyError, TypeError, ValueError):
                continue
        page += 1
    if len(by_month) < 6:
        return None
    return round(sum(by_month.values()) / len(by_month), 1)


def fetch_point(state_code: int, year: int, label: str) -> dict | None:
    point: dict = {
        "year": year,
        "cpiSource": "https://api.mospi.gov.in/api/cpi/getCPIIndex",
    }
    for field in SUBGROUP:
        try:
            avg = fetch_year(state_code, year, field)
        except Exception as exc:  # noqa: BLE001
            print(f"warn {label} {year} {field}: {exc}")
            avg = None
        if avg is not None:
            point[field] = avg
        time.sleep(0.12)
    if any(k in point for k in SUBGROUP):
        print(f"ok {label} {year} {series_for(year)}")
        return point
    print(f"skip {label} {year} {series_for(year)}")
    return None


def merge_points(existing: list[dict], incoming: list[dict]) -> list[dict]:
    by_year = {int(row["year"]): row for row in existing if "year" in row}
    for row in incoming:
        by_year[int(row["year"])] = row
    return [by_year[year] for year in sorted(by_year)]


def load_existing() -> dict:
    if not OUT.exists():
        return {"states": {}, "allIndia": []}
    return json.loads(OUT.read_text(encoding="utf-8"))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--years",
        type=str,
        default=",".join(str(y) for y in range(YEAR_MIN, YEAR_MAX + 1)),
        help="comma-separated calendar years (default 2011–2025)",
    )
    parser.add_argument("--states", type=str, default="", help="comma-separated MOSPI state codes")
    parser.add_argument(
        "--replace",
        action="store_true",
        help="overwrite cpi.json instead of merging fetched years into the existing file",
    )
    args = parser.parse_args()

    years = [int(y.strip()) for y in args.years.split(",") if y.strip()]
    state_codes = [int(x) for x in args.states.split(",") if x.strip()] or list(MOSPI_TO_MYTHYL)

    by_state: dict[str, list[dict]] = defaultdict(list)
    for state_code in state_codes:
        mythyl_id = MOSPI_TO_MYTHYL.get(state_code)
        if not mythyl_id:
            continue
        for year in years:
            point = fetch_point(state_code, year, mythyl_id)
            if point is not None:
                by_state[mythyl_id].append(point)

    all_india: list[dict] = []
    for year in years:
        point = fetch_point(99, year, "all-india")
        if point is not None:
            all_india.append(point)

    existing = {} if args.replace else load_existing()
    existing_states = existing.get("states") or {}
    merged_states: dict[str, list[dict]] = {}
    state_ids = set(existing_states) | set(by_state)
    for state_id in sorted(state_ids):
        merged_states[state_id] = merge_points(
            existing_states.get(state_id) or [],
            by_state.get(state_id) or [],
        )

    merged_all_india = merge_points(existing.get("allIndia") or [], all_india)
    year_set = {int(row["year"]) for row in merged_all_india}
    for rows in merged_states.values():
        year_set.update(int(row["year"]) for row in rows)

    bundle = {
        "base": "2012=100",
        "sector": "combined",
        "comparability": COMPARABILITY,
        "sources": SOURCES,
        "years": sorted(year_set),
        "allIndia": merged_all_india,
        "states": merged_states,
    }
    OUT.write_text(json.dumps(bundle, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {OUT} years={bundle['years']}")


if __name__ == "__main__":
    main()
