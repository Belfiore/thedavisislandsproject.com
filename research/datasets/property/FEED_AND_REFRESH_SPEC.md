# HCPA Live Property Feed & Automated Refresh Specification

Last verified: 2026-12-17 (America/New_York)

## 1. Official Public Endpoints (Free, No API Key Required)

Hillsborough County Property Appraiser (HCPA) and Hillsborough County GIS expose public, unauthenticated REST endpoints and bulk downloads that power The Davis Islands Project property database:

| Feed | Endpoint | What It Provides | Update Cadence |
|---|---|---|---|
| **HC_Parcels ArcGIS FeatureServer (Layer 0)** | `https://maps.hillsboroughcounty.org/arcgis/rest/services/InfoLayers/HC_Parcels/FeatureServer/0/query` | Live parcel attributes (`FOLIO`, `PIN`/`STRAP`, `SITE_ADDR`, `DOR_CODE`, `JUST`, `MARKET_VAL`, `LAND`, `BLDG`, `EXF`, `ASD_VAL`, `TAX_VAL`, `S_DATE`, `S_AMT`, `ACT`, `HEAT_AR`, `tBEDS`, `tBATHS`, `ACREAGE`). Max 1,000 records per query (paginate via `resultOffset`). | Weekly / rolling sync for `S_DATE`/`S_AMT`; annual valuation roll (as of Jan 1, certified in fall). |
| **HCPA ParcelData CommonServices API** | `https://gis.hcpafl.org/CommonServices/property/search/ParcelData?pin={STRAP}` | Full recorded `salesHistory` (date, price, `qualified` flag, `vacOrImp`, `deedType`, `docnum`, `book`/`page`), `valueSummary` (county/municipal/school/other districts), `buildings`, `permitInfo`, `landUse`. | Live against HCPA database (typically 2-4 weeks behind Clerk of Court deed recording). |
| **HCPA SalesPoints MapServer** | `https://gis.hcpafl.org/arcgis/rest/services/Webmaps/HillsboroughFL_SalesPoints/MapServer` | Rolling 4-year house sales map layers (secondary cross-check). | Rolling annual layers. |
| **HCPA Public Downloads Portal** | `https://downloads.hcpafl.org/` | Bulk countywide sales, parcel, and NAL/SDF tax roll extracts (used for initial 90-year historical backfill). | Periodic bulk extracts. |
| **FRED / BLS CPI-U Series (`CPIAUCNS`)** | `https://fred.stlouisfed.org/graph/fredgraph.csv?id=CPIAUCNS` | Official U.S. Bureau of Labor Statistics Consumer Price Index for All Urban Consumers, All Items, Not Seasonally Adjusted (1913-present). | Monthly (~mid-month release). |

## 2. Recommended Website Architecture (Static Compile + Scheduled Refresh)

**Do NOT query HCPA live on visitor page loads.** HCPA endpoints are government servers that can be slow or rate-limit burst traffic, and client-side calls would expose raw responses containing living owner names.

Instead, follow the repo's publication-boundary pattern:
1. **Static compiled artifacts at build time:** Compile `research/datasets/property/property-parcels-enriched.json`, `property-sales-enriched.csv`, and `property-market-insights.json` into lean static JSON under `public/` (or Next.js static imports) so `/values` loads in milliseconds with zero runtime API dependency.
2. **Incremental automated refresh (weekly or monthly GitHub Action):**
   - Run `research/tools/property/refresh_hcpa_sales.py --since <last_sale_date> --out <delta.json>`.
   - Because `HC_Parcels` returns only parcels whose `S_DATE` advanced (typically 5-15 Davis Islands parcels per month), the script makes **1 ArcGIS query + ~5-15 `ParcelData` calls** instead of hammering HCPA with 2,126 requests.
   - Re-run `research/tools/property/build_cpi_table.py` (monthly) and `research/tools/property/analyze_property_market.py`.
   - Open an automated PR (never push directly to `main`) and run `validate.py` + site tests before merging.
3. **Annual tax roll refresh (every November/December):** Pull all 2,126 Davis Islands parcels from `HC_Parcels/FeatureServer/0` (3 paginated queries of 1,000 rows filtered by the 2,126-folio Davis Islands polygon) to refresh `JUST`, `MARKET_VAL`, `LAND`, `BLDG`, `ASD_VAL`, and `TAX_VAL` for the newly certified tax roll.

## 3. Rate-Limit Etiquette & Privacy Hard Limits

- **Rate limiting:** Cap concurrent requests to HCPA at `<= 4-6` workers with exponential backoff (`2s`, `4s`, `6s`) and an honest `User-Agent` identifying The Davis Islands Project.
- **Privacy stripping (MANDATORY):** Never store or commit `owner`, `mailingAddress`, `grantor`, `grantee`, `trimNotice`, or `isConfidential` personal data. Every script must discard those keys in memory before writing any JSON or CSV.
- **Honest scope:** HCPA publishes official closed deed recordings and county tax-roll valuations only. It does **not** include active MLS listings, pending contracts, private off-market appraisals, or commercial AVM estimates (e.g., Zestimates). Always state the exact deed recording lag (~2-4 weeks) and tax-roll valuation date (Jan 1 of roll year).
