#!/usr/bin/env python3
"""Regenerate DGMS-derived safety JSON from parliamentary annexures (LS 2836, LS 2309) and coal Statement 5.1."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_NATIONAL = ROOT / "src/data/mines/safety-national.json"
OUT_STATE = ROOT / "src/data/mines/safety-state.json"

LS2836 = {
    "title": "Lok Sabha Unstarred Question No. 2836 — Safety of Miners (Annexures I & II), 6 August 2025",
    "url": "https://sansad.in/getFile/lsapps/loksabhaquestions/annex/185/AU2836_JmNkuZ.pdf?source=lsapps",
    "year": 2025,
}
LS4081 = {
    "title": "Lok Sabha Unstarred Question No. 4081 — Mine accidents and loss of lives (Annexure-I), 12 August 2026",
    "url": "https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU4081_cehUGv.pdf",
    "year": 2026,
}
LS744 = {
    "title": "Lok Sabha Unstarred Question No. 744 — Coal Mine Safety Technology, 4 February 2026",
    "url": "https://sansad.in/getFile/lsapps/loksabhaquestions/annex/187/AU744_7dDEiQ.pdf",
    "year": 2026,
}
DGMS_COAL_2014 = {
    "title": "DGMS — Statistics of Mines in India, Vol. I (Coal), 2014, Statement 5.1 (coal mines national trend)",
    "url": "https://mangalamcoal.com/regulations/circulars/statistics-of-mines-in-india-volume-i-coal-2014/",
    "year": 2014,
}

# Join keys match mythyl STATES ids. The atlas draws one Andhra Pradesh polygon;
# Telangana stays a separate parliamentary name and is folded at read time.
STATE_ID = {
    "Andhra Pradesh": "andhra-pradesh",
    "Assam": "assam",
    "Bihar": "bihar",
    "Chhattisgarh": "chhattisgarh",
    "Goa": "goa",
    "Gujarat": "gujarat",
    "Haryana": "haryana",
    "Himachal Pradesh": "himachal-pradesh",
    "Jharkhand": "jharkhand",
    "Karnataka": "karnataka",
    "Kerala": "kerala",
    "Madhya Pradesh": "madhya-pradesh",
    "Maharashtra": "maharashtra",
    "Odisha": "orissa",
    "Rajasthan": "rajasthan",
    "Tamil Nadu": "tamil-nadu",
    "Telangana": "telangana",
    "Tripura": "tripura",
    "Uttar Pradesh": "uttar-pradesh",
    "Uttaranchal": "uttaranchal",
    "West Bengal": "west-bengal",
}

# (year, state, fatal_acc, fat, serious_acc, seriously_inj) — coal, 2015–2024 (2024 provisional)
COAL_STATE: list[tuple] = [
    (2015, "Chhattisgarh", 8, 8, 23, 25),
    (2015, "Gujarat", 3, 3, 0, 1),
    (2015, "Jharkhand", 11, 11, 25, 28),
    (2015, "Madhya Pradesh", 7, 8, 27, 31),
    (2015, "Maharashtra", 5, 5, 13, 16),
    (2015, "Odisha", 3, 3, 4, 4),
    (2015, "Rajasthan", 1, 1, 0, 0),
    (2015, "Tamil Nadu", 1, 1, 3, 3),
    (2015, "Telangana", 7, 7, 187, 187),
    (2015, "West Bengal", 8, 8, 20, 21),
    (2016, "Chhattisgarh", 5, 5, 13, 13),
    (2016, "Gujarat", 0, 0, 1, 3),
    (2016, "Jharkhand", 22, 45, 15, 17),
    (2016, "Madhya Pradesh", 11, 12, 24, 25),
    (2016, "Maharashtra", 4, 4, 14, 14),
    (2016, "Odisha", 2, 2, 4, 4),
    (2016, "Tamil Nadu", 2, 2, 1, 1),
    (2016, "Telangana", 10, 12, 177, 179),
    (2016, "Uttar Pradesh", 1, 1, 0, 2),
    (2016, "West Bengal", 10, 11, 20, 21),
    (2017, "Chhattisgarh", 7, 7, 7, 7),
    (2017, "Jharkhand", 11, 12, 14, 14),
    (2017, "Madhya Pradesh", 6, 8, 11, 11),
    (2017, "Maharashtra", 3, 4, 7, 7),
    (2017, "Odisha", 5, 5, 2, 2),
    (2017, "Rajasthan", 1, 1, 0, 0),
    (2017, "Tamil Nadu", 1, 1, 0, 0),
    (2017, "Telangana", 12, 13, 219, 225),
    (2017, "Uttar Pradesh", 1, 1, 1, 1),
    (2017, "West Bengal", 9, 9, 5, 5),
    (2018, "Chhattisgarh", 12, 15, 6, 8),
    (2018, "Gujarat", 1, 2, 1, 1),
    (2018, "Jharkhand", 9, 14, 13, 21),
    (2018, "Madhya Pradesh", 6, 9, 17, 17),
    (2018, "Maharashtra", 2, 2, 11, 11),
    (2018, "Odisha", 8, 8, 2, 4),
    (2018, "Tamil Nadu", 1, 1, 0, 0),
    (2018, "Telangana", 8, 8, 207, 208),
    (2018, "Uttar Pradesh", 1, 1, 0, 0),
    (2018, "West Bengal", 1, 2, 8, 9),
    (2019, "Chhattisgarh", 7, 8, 10, 10),
    (2019, "Jharkhand", 11, 11, 7, 12),
    (2019, "Madhya Pradesh", 3, 3, 8, 8),
    (2019, "Maharashtra", 3, 4, 12, 13),
    (2019, "Odisha", 7, 10, 2, 2),
    (2019, "Rajasthan", 1, 1, 0, 0),
    (2019, "Tamil Nadu", 1, 1, 0, 0),
    (2019, "Telangana", 8, 8, 143, 143),
    (2019, "Uttar Pradesh", 2, 2, 0, 1),
    (2019, "West Bengal", 8, 8, 11, 15),
    (2020, "Chhattisgarh", 12, 12, 5, 5),
    (2020, "Gujarat", 0, 0, 1, 1),
    (2020, "Jharkhand", 8, 9, 11, 16),
    (2020, "Madhya Pradesh", 4, 5, 5, 7),
    (2020, "Maharashtra", 4, 4, 4, 4),
    (2020, "Odisha", 5, 5, 2, 2),
    (2020, "Telangana", 9, 12, 79, 86),
    (2020, "Uttar Pradesh", 0, 0, 2, 3),
    (2020, "West Bengal", 6, 6, 8, 14),
    (2021, "Chhattisgarh", 5, 5, 10, 10),
    (2021, "Jharkhand", 7, 8, 15, 17),
    (2021, "Madhya Pradesh", 7, 7, 15, 15),
    (2021, "Maharashtra", 4, 4, 5, 6),
    (2021, "Odisha", 2, 2, 3, 3),
    (2021, "Tamil Nadu", 0, 0, 1, 1),
    (2021, "Telangana", 7, 13, 126, 128),
    (2021, "Uttar Pradesh", 1, 1, 1, 1),
    (2021, "West Bengal", 10, 11, 10, 12),
    (2022, "Chhattisgarh", 4, 4, 19, 20),
    (2022, "Gujarat", 0, 0, 1, 1),
    (2022, "Jharkhand", 7, 8, 16, 17),
    (2022, "Madhya Pradesh", 6, 7, 18, 18),
    (2022, "Maharashtra", 0, 0, 9, 11),
    (2022, "Odisha", 0, 0, 4, 4),
    (2022, "Rajasthan", 0, 0, 1, 1),
    (2022, "Tamil Nadu", 0, 0, 1, 1),
    (2022, "Telangana", 5, 7, 102, 107),
    (2022, "Uttar Pradesh", 0, 0, 1, 1),
    (2022, "West Bengal", 2, 2, 9, 9),
    # 2023–2025: later parliamentary return (LS 4081, 12 August 2026).
    # National coal totals match LS 744 for 2023–24; 2025 in LS 744 was provisional (44/54).
    (2023, "Chhattisgarh", 2, 2, 12, 13),
    (2023, "Gujarat", 0, 0, 2, 2),
    (2023, "Jharkhand", 11, 12, 16, 18),
    (2023, "Madhya Pradesh", 2, 2, 5, 5),
    (2023, "Maharashtra", 3, 3, 2, 2),
    (2023, "Odisha", 6, 8, 1, 4),
    (2023, "Tamil Nadu", 1, 1, 0, 0),
    (2023, "Telangana", 6, 6, 67, 67),
    (2023, "Uttar Pradesh", 2, 2, 8, 12),
    (2023, "West Bengal", 5, 5, 4, 7),
    (2024, "Chhattisgarh", 6, 6, 10, 10),
    (2024, "Gujarat", 1, 1, 1, 1),
    (2024, "Jharkhand", 3, 3, 6, 7),
    (2024, "Madhya Pradesh", 7, 8, 6, 11),
    (2024, "Maharashtra", 2, 2, 4, 4),
    (2024, "Odisha", 3, 3, 2, 2),
    (2024, "Tamil Nadu", 2, 2, 2, 2),
    (2024, "Telangana", 7, 8, 86, 86),
    (2024, "Uttar Pradesh", 3, 4, 0, 0),
    (2024, "West Bengal", 4, 12, 2, 3),
    (2025, "Chhattisgarh", 6, 7, 6, 8),
    (2025, "Gujarat", 0, 0, 1, 1),
    (2025, "Jharkhand", 15, 22, 12, 16),
    (2025, "Madhya Pradesh", 4, 6, 9, 10),
    (2025, "Maharashtra", 2, 2, 7, 7),
    (2025, "Odisha", 4, 4, 3, 3),
    (2025, "Telangana", 3, 3, 80, 82),
    (2025, "Uttar Pradesh", 2, 2, 1, 1),
    (2025, "West Bengal", 5, 5, 0, 0),
]

NONCOAL_STATE: list[tuple] = [
    (2015, "Andhra Pradesh", 4, 5, 1, 1),
    (2015, "Assam", 1, 1, 6, 6),
    (2015, "Chhattisgarh", 1, 1, 4, 5),
    (2015, "Gujarat", 1, 2, 6, 18),
    (2015, "Himachal Pradesh", 0, 0, 1, 1),
    (2015, "Jharkhand", 1, 1, 2, 2),
    (2015, "Karnataka", 3, 3, 5, 6),
    (2015, "Kerala", 0, 0, 1, 1),
    (2015, "Madhya Pradesh", 1, 1, 1, 1),
    (2015, "Maharashtra", 1, 1, 0, 0),
    (2015, "Odisha", 2, 2, 1, 1),
    (2015, "Rajasthan", 19, 20, 7, 7),
    (2015, "Tamil Nadu", 4, 4, 0, 1),
    (2015, "Telangana", 1, 1, 0, 0),
    (2015, "Tripura", 1, 1, 0, 0),
    (2015, "Uttar Pradesh", 5, 5, 0, 1),
    (2016, "Andhra Pradesh", 6, 8, 0, 0),
    (2016, "Assam", 5, 5, 3, 3),
    (2016, "Chhattisgarh", 2, 2, 8, 8),
    (2016, "Goa", 0, 0, 1, 1),
    (2016, "Gujarat", 1, 1, 3, 4),
    (2016, "Haryana", 1, 1, 0, 0),
    (2016, "Jharkhand", 3, 6, 2, 4),
    (2016, "Karnataka", 3, 4, 1, 1),
    (2016, "Kerala", 0, 0, 5, 5),
    (2016, "Madhya Pradesh", 2, 2, 3, 3),
    (2016, "Maharashtra", 1, 2, 2, 3),
    (2016, "Odisha", 1, 1, 1, 1),
    (2016, "Rajasthan", 5, 5, 4, 4),
    (2016, "Tamil Nadu", 4, 6, 3, 6),
    (2016, "Telangana", 0, 0, 1, 1),
    (2016, "Uttar Pradesh", 1, 3, 0, 4),
    (2016, "Uttaranchal", 1, 1, 0, 0),
    (2016, "West Bengal", 3, 3, 0, 0),
    (2017, "Andhra Pradesh", 7, 16, 0, 0),
    (2017, "Assam", 0, 0, 5, 9),
    (2017, "Chhattisgarh", 0, 0, 3, 5),
    (2017, "Goa", 1, 1, 0, 0),
    (2017, "Gujarat", 1, 1, 4, 4),
    (2017, "Haryana", 1, 1, 0, 0),
    (2017, "Jharkhand", 2, 2, 1, 1),
    (2017, "Karnataka", 2, 3, 1, 1),
    (2017, "Kerala", 0, 0, 2, 2),
    (2017, "Madhya Pradesh", 1, 1, 1, 1),
    (2017, "Maharashtra", 2, 2, 0, 2),
    (2017, "Odisha", 3, 4, 2, 3),
    (2017, "Rajasthan", 16, 23, 3, 5),
    (2017, "Tamil Nadu", 5, 7, 0, 4),
    (2017, "West Bengal", 1, 2, 0, 2),
    (2018, "Andhra Pradesh", 8, 10, 0, 3),
    (2018, "Assam", 2, 2, 1, 3),
    (2018, "Chhattisgarh", 1, 1, 5, 5),
    (2018, "Gujarat", 0, 0, 1, 1),
    (2018, "Jharkhand", 7, 9, 0, 1),
    (2018, "Karnataka", 2, 3, 3, 4),
    (2018, "Kerala", 1, 1, 1, 1),
    (2018, "Madhya Pradesh", 2, 2, 2, 3),
    (2018, "Maharashtra", 1, 1, 1, 1),
    (2018, "Odisha", 1, 1, 4, 4),
    (2018, "Rajasthan", 17, 18, 7, 10),
    (2018, "Telangana", 2, 2, 1, 1),
    (2018, "Uttar Pradesh", 1, 1, 0, 1),
    (2019, "Andhra Pradesh", 7, 7, 2, 2),
    (2019, "Assam", 0, 0, 6, 6),
    (2019, "Chhattisgarh", 1, 1, 6, 6),
    (2019, "Gujarat", 4, 9, 1, 2),
    (2019, "Haryana", 1, 1, 0, 0),
    (2019, "Himachal Pradesh", 1, 1, 0, 0),
    (2019, "Jharkhand", 4, 6, 3, 4),
    (2019, "Karnataka", 4, 4, 5, 7),
    (2019, "Madhya Pradesh", 6, 6, 0, 2),
    (2019, "Maharashtra", 1, 1, 0, 0),
    (2019, "Odisha", 2, 2, 6, 6),
    (2019, "Rajasthan", 8, 8, 29, 30),
    (2019, "Tamil Nadu", 2, 3, 0, 1),
    (2019, "Telangana", 2, 3, 0, 1),
    (2019, "Uttar Pradesh", 2, 2, 0, 3),
    (2020, "Andhra Pradesh", 5, 5, 3, 3),
    (2020, "Assam", 3, 4, 2, 2),
    (2020, "Bihar", 1, 1, 0, 1),
    (2020, "Chhattisgarh", 1, 1, 2, 2),
    (2020, "Gujarat", 2, 2, 1, 2),
    (2020, "Haryana", 1, 1, 0, 0),
    (2020, "Jharkhand", 6, 7, 2, 3),
    (2020, "Karnataka", 2, 2, 2, 2),
    (2020, "Kerala", 2, 3, 0, 0),
    (2020, "Madhya Pradesh", 2, 2, 0, 1),
    (2020, "Maharashtra", 1, 2, 0, 0),
    (2020, "Odisha", 4, 4, 3, 3),
    (2020, "Rajasthan", 6, 7, 9, 10),
    (2020, "Tamil Nadu", 3, 4, 0, 2),
    (2020, "Uttar Pradesh", 1, 5, 0, 2),
    (2021, "Andhra Pradesh", 6, 16, 3, 3),
    (2021, "Assam", 2, 2, 0, 0),
    (2021, "Chhattisgarh", 2, 2, 1, 1),
    (2021, "Gujarat", 2, 3, 2, 2),
    (2021, "Jharkhand", 2, 3, 3, 3),
    (2021, "Karnataka", 2, 3, 7, 7),
    (2021, "Madhya Pradesh", 2, 2, 4, 4),
    (2021, "Odisha", 3, 3, 10, 11),
    (2021, "Rajasthan", 7, 10, 15, 18),
    (2021, "Tamil Nadu", 3, 4, 0, 1),
    (2021, "Uttar Pradesh", 2, 2, 0, 2),
    (2022, "Andhra Pradesh", 5, 5, 1, 1),
    (2022, "Assam", 1, 1, 2, 2),
    (2022, "Chhattisgarh", 0, 0, 6, 6),
    (2022, "Gujarat", 1, 3, 4, 4),
    (2022, "Haryana", 1, 5, 0, 3),
    (2022, "Jharkhand", 4, 4, 5, 5),
    (2022, "Karnataka", 6, 10, 7, 12),
    (2022, "Kerala", 1, 1, 0, 0),
    (2022, "Madhya Pradesh", 2, 2, 3, 4),
    (2022, "Maharashtra", 0, 0, 3, 3),
    (2022, "Odisha", 3, 3, 3, 3),
    (2022, "Rajasthan", 12, 14, 12, 19),
    (2022, "Tamil Nadu", 1, 1, 1, 2),
    (2022, "Telangana", 0, 0, 1, 1),
    (2022, "Uttar Pradesh", 2, 4, 0, 0),
    (2022, "West Bengal", 1, 1, 0, 0),
    (2023, "Andhra Pradesh", 3, 4, 0, 1),
    (2023, "Assam", 0, 0, 3, 3),
    (2023, "Chhattisgarh", 2, 2, 0, 0),
    (2023, "Gujarat", 0, 0, 2, 2),
    (2023, "Jharkhand", 1, 1, 3, 3),
    (2023, "Karnataka", 3, 3, 5, 6),
    (2023, "Madhya Pradesh", 5, 5, 2, 5),
    (2023, "Maharashtra", 2, 4, 4, 6),
    (2023, "Odisha", 1, 1, 7, 7),
    (2023, "Rajasthan", 4, 6, 9, 9),
    (2023, "Tamil Nadu", 2, 2, 0, 0),
    (2023, "Telangana", 2, 2, 0, 0),
    (2023, "Uttar Pradesh", 3, 3, 0, 1),
    (2024, "Andhra Pradesh", 0, 0, 4, 4),
    (2024, "Assam", 1, 1, 2, 2),
    (2024, "Chhattisgarh", 1, 1, 3, 3),
    (2024, "Jharkhand", 3, 4, 4, 8),
    (2024, "Karnataka", 5, 6, 4, 9),
    (2024, "Madhya Pradesh", 4, 5, 4, 6),
    (2024, "Maharashtra", 2, 2, 1, 3),
    (2024, "Odisha", 4, 4, 7, 8),
    (2024, "Rajasthan", 7, 8, 2, 15),
    (2024, "Tamil Nadu", 2, 2, 0, 1),
    (2024, "Telangana", 1, 1, 0, 0),
    (2024, "Uttar Pradesh", 3, 6, 0, 0),
    (2025, "Andhra Pradesh", 4, 12, 3, 9),
    (2025, "Assam", 2, 2, 3, 4),
    (2025, "Chhattisgarh", 1, 1, 4, 4),
    (2025, "Gujarat", 1, 1, 1, 1),
    (2025, "Jharkhand", 2, 3, 3, 3),
    (2025, "Karnataka", 7, 7, 3, 9),
    (2025, "Kerala", 2, 3, 0, 0),
    (2025, "Madhya Pradesh", 4, 5, 4, 17),
    (2025, "Maharashtra", 1, 2, 2, 3),
    (2025, "Odisha", 4, 4, 2, 2),
    (2025, "Rajasthan", 4, 4, 3, 3),
    (2025, "Tamil Nadu", 2, 2, 0, 0),
    (2025, "Tripura", 1, 1, 1, 1),
    (2025, "Uttar Pradesh", 6, 13, 1, 3),
    (2025, "West Bengal", 2, 3, 0, 0),
]

# DGMS Statistics of Mines India Vol I Coal 2014 — Statement 5.1 (calendar year, coal mines only)
COAL_NATIONAL_2000_2014 = [
    (2000, 117, 144, 661, 679),
    (2001, 105, 141, 667, 706),
    (2002, 81, 97, 629, 650),
    (2003, 83, 113, 563, 578),
    (2004, 87, 96, 962, 977),
    (2005, 96, 117, 1106, 1119),
    (2006, 78, 137, 861, 876),
    (2007, 76, 78, 923, 940),
    (2008, 80, 93, 686, 693),
    (2009, 83, 93, 636, 646),
    (2010, 97, 118, 480, 488),
    (2011, 65, 67, 533, 546),
    (2012, 79, 83, 536, 542),
    (2013, 77, 82, 456, 457),
    (2014, 59, 62, 379, 391),
]

def source_for_year(year: int) -> list[dict]:
    return [LS4081] if year >= 2023 else [LS2836]


def sum_state(rows: list[tuple], year: int) -> tuple[int, int, int, int]:
    fa = ft = sa = si = 0
    for y, _st, a, b, c, d in rows:
        if y == year:
            fa += a
            ft += b
            sa += c
            si += d
    return fa, ft, sa, si


def main() -> None:
    state_rows: list[dict] = []
    for sector, table in (("coal", COAL_STATE), ("non_coal", NONCOAL_STATE)):
        for year, state, fa, ft, sa, si in table:
            row = {
                "year": year,
                "state": state,
                "stateId": STATE_ID.get(state),
                "sector": sector,
                "fatalAccidents": fa,
                "fatalities": ft,
                "seriousAccidents": sa,
                "seriouslyInjured": si,
                "sources": source_for_year(year),
            }
            state_rows.append(row)

    years = sorted({r["year"] for r in state_rows})
    state_file = {
        "comparability": "Calendar-year DGMS returns for mines under the Mines Act, 1952. State coal and non-coal rows for 2015–2022 follow Lok Sabha Unstarred Question 2836 (6 August 2025), where 2024 was still marked provisional. Rows for 2023–2025 follow the later Lok Sabha Unstarred Question 4081 (12 August 2026), which revised some 2023–24 state splits while keeping the national coal fatality totals. Coal and non-coal are separate annexures. Odisha is stored as orissa and Uttaranchal as uttaranchal to join the atlas polygons. Telangana stays a parliamentary state name; the map folds it into Andhra Pradesh. Serious-accident counts follow the Coal Mines Regulations / Metalliferous Mines Regulations and are not media disaster tallies. Named pit accidents on the atlas are a separate register and are not added to these returns.",
        "years": years,
        "rows": state_rows,
    }

    national_rows: list[dict] = []
    for year, fa, ft, sa, si in COAL_NATIONAL_2000_2014:
        national_rows.append(
            {
                "year": year,
                "scope": "coal_mines",
                "fatalAccidents": fa,
                "fatalities": ft,
                "seriousAccidents": sa,
                "seriouslyInjured": si,
                "sources": [DGMS_COAL_2014],
            }
        )

    for year in years:
        coal = sum_state(COAL_STATE, year)
        non = sum_state(NONCOAL_STATE, year)
        src = source_for_year(year)
        national_rows.append(
            {
                "year": year,
                "scope": "coal_mines",
                "fatalAccidents": coal[0],
                "fatalities": coal[1],
                "seriousAccidents": coal[2],
                "seriouslyInjured": coal[3],
                "sources": src,
            }
        )
        national_rows.append(
            {
                "year": year,
                "scope": "non_coal",
                "fatalAccidents": non[0],
                "fatalities": non[1],
                "seriousAccidents": non[2],
                "seriouslyInjured": non[3],
                "sources": src,
            }
        )
        national_rows.append(
            {
                "year": year,
                "scope": "all_mines",
                "fatalAccidents": coal[0] + non[0],
                "fatalities": coal[1] + non[1],
                "seriousAccidents": coal[2] + non[2],
                "seriouslyInjured": coal[3] + non[3],
                "sources": src,
            }
        )

    national_rows.sort(key=lambda r: (r["year"], r["scope"]))

    national_file = {
        "comparability": "Coal-mine national trend for 2000–2014 is Statement 5.1 in DGMS Statistics of Mines in India, Vol. I (Coal), 2014. From 2015, coal, non-coal, and all-mines national rows are sums of the parliamentary state annexures for that year (LS 2836 through 2022; LS 4081 for 2023–2025). Lok Sabha answers titled 'accidents in mines' (for example LS 2309 and LS 3000) print national totals that match the coal series, not coal plus non-coal; those tables are not used as an all-mines series. Do not splice Statement 5.1 coal killed counts onto a later all-mines sum. Serious-injury definitions differ across coal and non-coal regulations.",
        "rows": national_rows,
    }

    OUT_STATE.parent.mkdir(parents=True, exist_ok=True)
    OUT_STATE.write_text(json.dumps(state_file, indent=2) + "\n", encoding="utf-8")
    OUT_NATIONAL.write_text(json.dumps(national_file, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_STATE} ({len(state_rows)} rows)")
    print(f"Wrote {OUT_NATIONAL} ({len(national_rows)} rows)")


if __name__ == "__main__":
    main()