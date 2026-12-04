#!/usr/bin/env python3
"""Fetch state CPI (General + Food & Beverages) annual averages from MOSPI API → cpi.json."""

from __future__ import annotations

import argparse
import json
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src/data/states/cpi.json"
API = "https://api.mospi.gov.in/api/cpi/getCPIIndex"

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


def fetch_year(state_code: int, year: int, field: str) -> float | None:
    params = {
        "base_year": "2012",
        "series": "Current",
        "year": str(year),
        "month_code": MONTHS,
        "state_code": str(state_code),
        "sector_code": "3",
        "group_code": str(GROUP_CODE[field]),
        "limit": "100",
        "page": "1",
        "Format": "JSON",
    }
    url = f"{API}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"User-Agent": "mythyl-states-cpi-ingest/1.0"})
    with urllib.request.urlopen(req, timeout=90) as resp:
        payload = json.load(resp)
    want = SUBGROUP[field]
    values: list[float] = []
    for row in payload.get("data") or []:
        if row.get("subgroup") != want:
            continue
        try:
            values.append(float(row["index"]))
        except (KeyError, TypeError, ValueError):
            continue
    if len(values) < 6:
        return None
    return round(sum(values) / len(values), 1)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--years",
        type=str,
        default="2014,2015,2016,2017,2018,2019,2020,2021,2022,2023,2024",
    )
    parser.add_argument("--states", type=str, default="", help="comma-separated MOSPI state codes")
    args = parser.parse_args()

    years = [int(y.strip()) for y in args.years.split(",") if y.strip()]
    state_codes = [int(x) for x in args.states.split(",") if x.strip()] or list(MOSPI_TO_MYTHYL)

    by_state: dict[str, list[dict]] = defaultdict(list)
    for state_code in state_codes:
        mythyl_id = MOSPI_TO_MYTHYL.get(state_code)
        if not mythyl_id:
            continue
        for year in years:
            point: dict = {
                "year": year,
                "cpiSource": "https://api.mospi.gov.in/api/cpi/getCPIIndex",
            }
            for field in SUBGROUP:
                try:
                    avg = fetch_year(state_code, year, field)
                except Exception as exc:  # noqa: BLE001
                    print(f"warn {mythyl_id} {year} {field}: {exc}")
                    avg = None
                if avg is not None:
                    point[field] = avg
                time.sleep(0.12)
            if any(k in point for k in SUBGROUP):
                by_state[mythyl_id].append(point)
                print(f"ok {mythyl_id} {year}")
            else:
                print(f"skip {mythyl_id} {year}")

    all_india: list[dict] = []
    for year in years:
        point: dict = {
            "year": year,
            "cpiSource": "https://api.mospi.gov.in/api/cpi/getCPIIndex",
        }
        for field in SUBGROUP:
            try:
                avg = fetch_year(99, year, field)
            except Exception as exc:  # noqa: BLE001
                print(f"warn all-india {year} {field}: {exc}")
                avg = None
            if avg is not None:
                point[field] = avg
            time.sleep(0.12)
        if any(k in point for k in SUBGROUP):
            all_india.append(point)
            print(f"ok all-india {year}")

    bundle = {
        "base": "2012=100",
        "sector": "combined",
        "comparability": (
            "State CPI from MOSPI’s 2012-base monthly series (Combined sector). "
            "cpiCombined is the General (all-items) index; cpiFood is the Food and Beverages group. "
            "Each point is the calendar-year average of published monthly indices where at least six months exist. "
            "Do not splice to the discontinued 2010=100 state tables. "
            "State indices use state-specific weights — cross-state levels are indicative, not one national basket. "
            "Jammu and Kashmir from October 2019 follows the combined UT series; Ladakh has no separate CPI. "
            "Telangana is separate from Andhra Pradesh from 2014. "
            "Arunachal Pradesh is often missing when MOSPI price-reporting coverage is thin."
        ),
        "sources": [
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
        ],
        "years": years,
        "allIndia": all_india,
        "states": dict(sorted(by_state.items())),
    }
    OUT.write_text(json.dumps(bundle, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()