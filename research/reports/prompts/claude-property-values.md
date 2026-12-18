# Claude Code Prompt: `/values` — The $4.5 Billion Island & Interactive Market Explorer

Use this prompt in **Claude Code (Opus 5.5, High)** on `Belfiore/thedavisislandsproject.com` once `research/property-values-96xx` is merged to `main`.

```text
Start by fetching `origin` and creating a clean branch `claude/property-values` from `origin/main` (verify `git status` is clean first). Do NOT modify anything under `research/`, `src/app/page.tsx`, `src/atlas/atlas.tsx`, `src/app/storms/`, or `src/components/storms/` so this stays 100% conflict-free with parallel branches.

Read `AGENTS.md`, `DATA_SOURCES.md`, `PROGRESS.md`, and these verified research files before designing:
- `research/datasets/property/README.md`
- `research/datasets/property/FEED_AND_REFRESH_SPEC.md`
- `research/datasets/property/property-market-insights.json`
- `research/datasets/property/property-parcels-enriched.json` (2,126 parcels, zero living owner names)
- `research/datasets/property/property-sales-enriched.csv` (10,053 sales, 1936-2026)
- `research/datasets/timeline/geometry/parcels-2026-wgs84.geojson`
- Existing publication-boundary compiler pattern in `scripts/compile-village.mjs` and site styling conventions.

## Design Goal: `/values` — Half Financial History Story, Half Real Market Explorer
Build `/values` (and add a clean nav link) as a museum-grade yet genuinely useful financial explorer of Davis Islands real estate. Visitors should immediately grasp the astonishing 100-year financial arc of two dredged mudflats becoming a $4.53 billion island, AND be able to search any address, inspect its full verified sales ladder, compare streets, spot teardown lots, and explore post-Helene shifts.

### 1. Build-Time Publication Compiler (`scripts/compile-property-values.mjs`)
- Compile lean, fast static JSON artifacts under `public/data/property/` (e.g. `insights.json`, `parcels.json`, `sales-by-folio.json`, and simplified parcel polygons keyed by `folio`) directly from `research/datasets/property/`.
- Enforce privacy at compile time: assert that zero owner/grantor/grantee/mailing fields exist in any emitted file.
- Wire into `package.json` build/compile scripts following the repo's existing pattern. Do NOT call HCPA live from the browser.

### 2. Editorial Opening: "The $4.53 Billion Island"
- Crisp KPI strip: **$4.53B** total market value (2,126 parcels), **53.0% land share** ($2.40B dredged dirt vs. $2.06B buildings), **$1.20M** median single-family home ($469/sq ft), **3.95x waterfront premium** ($4.19M vs. $1.06M), and **5,431 qualified sales** spanning 1936-2026.
- Historical anchor callout: D.P. Davis's Oct 4, 1924 opening-day sale ($1.68M nominal = **$32.74M in 2026 CPI-U dollars**) is roughly the value of a single modern bayfront mansion (`58 Bahama Cir`, $30.04M).
- **Interactive 1936-2026 Price & $/sq ft Timeline Chart:**
  * Toggle between **Nominal Dollars** and **Constant 2026 Dollars (BLS CPI-U)**.
  * Toggle between **Median SF Sale Price**, **Median $/sq ft**, and **Annual Sales Volume**.
  * Subtle historical event markers (1924 opening sale, 1970s-80s inflation, 2006-2008 housing crash, 2020-2024 Tampa boom, Sep 2024 Hurricane Helene).

### 3. Interactive Parcel Value Map & Market Filter Tool (The Real Utility)
- Render all 2,126 Davis Islands parcels on a fast, crisp interactive 2D map (Canvas/SVG or MapLibre/deck-style lightweight choropleth using `parcels-2026-wgs84.geojson`) with selectable color lenses:
  1. **Market Value** (log/quantile scale)
  2. **Value per Sq Ft ($/sq ft)**
  3. **Land Share % (Teardown Lens)** — instantly highlights the 475 teardown-signal lots where land >= 70% of value and built < 1995
  4. **Era Built** (1924-1929 Davis Era -> 2020-2026 New Build)
  5. **Post-Helene Demolition Permits** (185 parcels)
- Filter controls: **Waterfront vs. Interior**, **Land Use** (Single Family, Multi-Family, Vacant, Commercial), **Era Cohort**, **Teardown Candidates Only**, and an instant **Address Search bar** (autocomplete over all 2,126 parcels).

### 4. Click or Search Any Address -> Property Financial Dossier Drawer
- Clicking any parcel or searching an address opens a clean dossier showing:
  * 2026 HCPA Market Value, Land vs. Building split bar (with land share % and Teardown Signal badge if triggered), Assessed vs. Taxable Value (with brief Save Our Homes note), Year Built, Heated Sq Ft, $/sq ft vs. Island & Street Median, Waterfront vs. Interior badge, and Helene modeled flood depth / demolition permit status if applicable.
  * **Complete Verified Sales Ladder:** Chronological table + mini sparkline of every recorded sale for that folio (defaulting to **Qualified Arm's-Length Only**, with a toggle to show unqualified `$100` family/trust deeds clearly badged as `Unqualified`), displaying both Nominal and Constant 2026 CPI-U dollars.
  * **Nearby Comps:** 4-6 closest qualified single-family sales on the same street or waterfront class within the last 24 months.

### 5. Deep Market Insights Sections
- **Same-House Appreciation vs. Teardown/Rebuild:** Visual comparison of 1,627 same-house repeat-sale pairs (**6.19% nominal / 3.18% real CAGR**, broken down by exit decade) vs. 288 teardown/rebuild pairs (**6.15x median jump**).
- **Street-by-Street Leaderboard:** Sortable table of all streets with >= 5 SF parcels (Median Value, $/sq ft, Waterfront %, Land Share %, Median Year Built, Top Qualified Sale). Clicking a street filters/highlights it on the map.
- **Post-Helene Market Lens (Oct 2024 - Nov 2026 vs. Oct 2022 - Sep 2024):** Honest side-by-side comparison showing rising monthly volume (6.67 -> 8.09/mo), -21.1% SF median price drop ($1.80M -> $1.42M), flooded-zone vs. dry-zone divergence (with small-sample caveat on dry-zone n=12), and builder demand for demolition-permitted lots ($1.57M median).
- **Longest-Tracked Price Ladders & Record Sales:** Curated clickable cards (e.g., `532 Severn Ave` 1955->$16.8k to 2023->$2.75M, `36 Columbia Dr` 1925-built 7-sale ladder, `78 Adalia Ave` $15M, `90 Martinique Ave` $14M) that jump straight into that parcel's dossier.

### 6. Honest Methodology Footer & Automated Refresh Readiness
- Clearly badge every metric (`Measured / HCPA Official Record`, `Modeled Estimate` for waterfront distance & Helene depth, `BLS CPI-U Adjusted`) and state the ~2-4 week deed recording lag, Florida §193.011 just-value definition, and privacy policy (no living owner names, no MLS/Zestimates).
- Update `DATA_SOURCES.md` and `PROGRESS.md`.
- Run `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`, and visually inspect `/values` at desktop (`1440x900`) and mobile (`390x844`).
- Commit cleanly on `claude/property-values`, push, and open a PR. Do NOT merge without my go-ahead.
```
