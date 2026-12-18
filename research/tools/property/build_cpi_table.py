#!/usr/bin/env python3
"""Build official BLS CPI-U annual average table (1924-2026) from FRED CPIAUCNS.

Source: U.S. Bureau of Labor Statistics, Consumer Price Index for All Urban Consumers:
All Items in U.S. City Average (CPIAUCNS), via Federal Reserve Bank of St. Louis (FRED),
1982-1984 = 100, Not Seasonally Adjusted.
"""
import csv
import os
from collections import defaultdict

RAW_PATH = "/workspace/davis-islands/work/fred_cpiaucns.csv"
OUT_PATH = "/workspace/davis-islands/repo-96xx/research/datasets/property/cpi-u-annual-1924-2026.csv"


def main():
    by_year = defaultdict(list)
    with open(RAW_PATH, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            dt = row["observation_date"]
            val = row["CPIAUCNS"].strip()
            if not dt or not val:
                continue
            yr = int(dt[:4])
            if 1924 <= yr <= 2026:
                by_year[yr].append(float(val))

    annual = {}
    for yr in sorted(by_year):
        vals = by_year[yr]
        annual[yr] = (sum(vals) / len(vals), len(vals))

    base_2026 = annual[2026][0]
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["year", "cpi_u_annual_avg", "months_included", "multiplier_to_2026", "notes"])
        for yr in range(1924, 2027):
            avg, n = annual[yr]
            mult = base_2026 / avg
            note = ""
            if yr == 2025 and n < 12:
                note = "Average of %d available BLS monthly observations (Oct 2025 missing in FRED extract)" % n
            elif yr == 2026:
                note = "2026 YTD average (Jan-Nov 2026, %d months); base = 1.0000" % n
            w.writerow([yr, "%.3f" % avg, n, "%.6f" % mult, note])

    print("Wrote %s: 1924-2026, 1924 mult=%.4fx, 2026 YTD avg=%.3f (%d mos)" % (OUT_PATH, base_2026 / annual[1924][0], base_2026, annual[2026][1]))


if __name__ == "__main__":
    main()
