# Davis Islands Property Values & 90-Year Sales Dataset (Batch 96xx)

Last updated: 2026-12-17 (America/New_York)

This directory holds the evidence-backed property valuation, 90-year recorded sales, inflation adjustment, and market-insight datasets for all **2,126 parcels** on Davis Islands, Tampa, Florida.

## Files in This Directory

| File | Description | Records |
|---|---|---|
| `hcpa-values-davis-islands-2026-12-16.csv` | Raw HCPA `HC_Parcels` tax roll valuation snapshot (2026 roll, retrieved 2026-12-16, owner names stripped). | 2,126 parcels |
| `hcpa-sales-history-davis-islands-2026-09-18.csv` | Historical HCPA bulk sales extract (1936-01-01 to 2026-09-02, grantor/grantee names stripped). | 10,030 sales |
| `cpi-u-annual-1924-2026.csv` | Official BLS CPI-U annual average index (`CPIAUCNS` via FRED, 1924-2026 YTD) and constant-2026-dollar multipliers. | 103 years |
| `property-parcels-enriched.csv` & `.json` | All 2,126 parcels enriched with waterfront classification, land share %, teardown signal, era cohort, $/sq ft, Helene modeled flood depth, post-Helene demolition permit flags, D.P. Davis house tier, and qualified sale summaries. | 2,126 parcels |
| `property-sales-enriched.csv` | Complete deduplicated sales ledger (1936-01-01 to 2026-11-23, incorporating 43 newly recorded Q4 2026 deeds from live HCPA `ParcelData`), with constant-2026-dollar CPI adjustments, arm's-length flags, and $/sq ft at sale. | 10,053 sales |
| `property-market-insights.json` | Precomputed analytical tables: island KPIs, land-use breakdown, waterfront vs. interior comparison, 1936-2026 annual time series, repeat-sale appreciation (same-house vs. teardown/rebuild), street-by-street leaderboard, era cohorts, post-Helene market impact, record sales, and longest-tracked price ladders. | 1 JSON bundle |
| `FEED_AND_REFRESH_SPEC.md` | Official HCPA public API endpoints, rate-limit etiquette, privacy rules, and automated refresh architecture. | Spec doc |

## Methodology & Data Hygiene

1. **Qualified Arm's-Length Sales (`is_arms_length`):**
   - HCPA flags each recorded deed as `Q` (Qualified arm's-length market sale) or `U` (Unqualified transfer, such as `$100` quit-claim deeds, family transfers, trust conveyances, estates, or multi-parcel swaps).
   - All price medians, CAGRs, and market trends filter strictly to `qualified == 'Q'` and `sale_amount >= $1,000` (**5,431 qualified sales** out of 10,053 total recordings).
2. **HCPA Market/Just Value vs. Retail Sale Price:**
   - Under Florida Statutes section 193.011, HCPA Just/Market Value reflects estimated market value as of **January 1** of the tax roll year, net of typical closing costs (~15% statutory adjustment in practice). County just values are consistent across all 2,126 parcels for island-wide totals and relative comparisons, but typically sit slightly below peak retail closing prices.
   - `Assessed Value` reflects Florida Save Our Homes (SOH) 3% annual homestead caps and 10% non-homestead caps; `Taxable Value` reflects homestead and institutional exemptions.
3. **Waterfront vs. Interior Classification (Evidence Class: `estimate`):**
   - Derived reproducibly by projecting all 2,126 parcel polygons (`research/datasets/timeline/geometry/parcels-2026-wgs84.geojson`) and the island shoreline boundary (`public/atlas.json`) to local meters and computing minimum polygon-to-shoreline distance.
   - A clean natural gap separates bayfront/canal-front parcels (`0.0 m` to `11.3 m`, accommodating seawall/riprap strips) from interior parcels (`>= 15 m`). Using `<= 12.0 m` classifies **302 single-family homes** as `bayfront_or_canal` (median `$4,189,087`) and **1,327** as `interior` (median `$1,060,303`).
4. **Inflation Adjustment (Constant 2026 Dollars):**
   - Uses official BLS CPI-U (`CPIAUCNS`, 1982-1984 = 100) via FRED. Annual averages are computed across all available monthly observations per year (Oct 2025 is missing in the FRED extract, so 2025 averages 11 months; 2026 averages Jan-Nov 2026 YTD = `333.067`).
5. **Repeat-Sale Appreciation (Same-House vs. Teardown/Rebuild):**
   - Pairs consecutive qualified arm's-length single-family sales on the same folio at least 1.0 year apart (both >= `$5,000`).
   - **Same-House pairs (1,627 pairs):** `year_built_act <= first_sale_year` and both sales coded Improved (`I`), isolating pure market appreciation (**6.19% median nominal CAGR**, **3.18% real CAGR**). Major renovations that do not reset HCPA `year_built_act` cannot be separated from pure market appreciation.
   - **Teardown/Rebuild pairs (288 pairs):** `first_sale_year < year_built_act <= second_sale_year`, capturing the value jump from buying an older home/lot and reselling a newly built house (**6.15x median nominal multiple**, **12.16% median nominal CAGR**).
6. **Teardown Signal & Post-Helene Demolitions:**
   - `teardown_signal = true` flags single-family parcels where `land_share_pct >= 70%` and `year_built_act < 1995` (**475 parcels**).
   - Cross-linking `post-helene-demolitions-by-parcel.csv` (185 parcels) shows that by the 2026 tax roll, **121** of those 185 parcels had already transitioned to `VACANT RESIDENT`, while **61** remained coded `SINGLE FAMILY` (42 of them 1950-1969 mid-century homes). Permit issue dates are not demolition dates and ~60 of 185 permits would be expected at baseline teardown rates.
7. **Privacy Hard Limit:**
   - Zero living owner names, grantor/grantee names, mailing addresses, phone numbers, or confidential homestead fields are stored in any file in this directory.

## Reproducing the Datasets

```bash
python3 research/tools/property/build_cpi_table.py
python3 research/tools/property/analyze_property_market.py
```
