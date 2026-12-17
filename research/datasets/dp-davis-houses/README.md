# D. P. Davis and Davis-Era Houses Dataset (Batch 94xx)

Evidence-backed inventory of residences built, commissioned, occupied, or guided by D. P. Davis, D. P. Davis Properties, Inc., and its direct successor Davis Islands, Inc. (Stone & Webster) on Davis Islands, Tampa, Florida (1924-1931).

## Files

| File | Contents |
| --- | --- |
| `dp-davis-houses.csv` | 52 houses: 6 Tier 1 documented D. P. Davis / company houses, 14 Tier 2 Davis-era houses documented in the 1989 National Register forms (built by others), and 32 Tier 3 Davis-era houses (builder not yet verified). Columns `tier_label` and `dp_davis_documented` (`yes` only for Tier 1) with IDs, current and historic addresses, HCPA folio, parcel-centroid coordinates, year built and basis, architect, builder, style, original cost and source, historical first owner/occupant, present status (Dec 2026), demolition permit/date if demolished, NRHP/local landmark status, and photo count. |
| `dp-davis-houses.geojson` | WGS84 Point FeatureCollection of the same 52 houses for map display (public fields only; no living-owner private data). |
| `dp-davis-houses-media.csv` | 28 HTTP-verified (200 OK) chronological photographs: 9 archival Burgert Brothers views from HCPLC (`credited_link`) and 19 open-licensed 2007 exterior views from Wikimedia Commons (`open`, CC BY 2.5 / CC BY-SA 3.0). No binaries committed to Git. |
| `dp-davis-program-timeline.csv` | 15 dated milestones of the D.P. Davis house-building program and subsequent preservation/demolition history (1924-2025). |

## Inclusion Criteria and Evidence Tiers

Not every 1920s house on Davis Islands was built by D. P. Davis Properties. Davis sold ~3,500 lots to private buyers and speculative builders while enforcing Mediterranean Revival design guidelines and building company, model, and executive residences. This dataset separates the evidence into three explicit tiers:

1. **`tier1_documented_davis`, label "Documented D. P. Davis / company house" (6 houses):** Houses directly permitted by, built for, occupied by, promoted as model homes by, or completed/combined by D. P. Davis, D. P. Davis Properties, Inc., its officers under Davis's executive-residency policy, or its direct successor Davis Islands, Inc. (Stone & Webster):
   - `32 Aegean Ave` (D. P. Davis's first Islands residence, 1925; demolished Nov 2024 after Hurricane Helene).
   - `116 W Davis Blvd` (D. P. Davis's own $40,000 villa, 1925-1926; later occupied by Davis Islands, Inc. president Howard G. Philbrook; demolished Aug 2025).
   - `36 Aegean Ave` (Promoted model home and residence of company officer Lauriston G. Moore, designed by Martin L. Hampton, 1925, $15,000; standing).
   - `301 Caspian St` (Residence of VP Arthur Y. Milam, designed by Franklin O. Adams Jr., 1925-1926, $40,000; standing).
   - `100 W Davis Blvd` (Twin $8,000 houses permitted Sept 1925 and merged in 1927 for $3,000 by Davis Islands, Inc.; standing).
   - `131 W Davis Blvd` (Twin $8,000 houses permitted Sept 1925, held unsold by Stone & Webster, bought and merged in 1928-1929 by Stone & Webster executive Thomas J. Hanlon; standing, altered).
2. **`tier2_davis_era_nrhp`, label "Davis-era house documented in the 1989 National Register forms (built by others)" (14 houses):** National Register-listed Mediterranean Revival houses built 1925-1931 by private buyers or speculative builders (such as Schumacher & Winkler / Fred Mayes, Ballinger Engineering, Tampa Investment Co., and Goble-LeFevre Realty) under D. P. Davis's architectural guidelines, each documented from City of Tampa Building Permit Ledgers in the 1989 NRHP Multiple Property Submission (`NRIS 64500118`). Includes `36 Columbia Dr` ("La Torreta"), designed by Davis's supervising architect Martin L. Hampton and later surrendered to Davis Islands, Inc.
3. **`tier3_davis_era_hcpa_unverified_builder`, label "Davis-era house (builder not yet verified)" (32 houses):** All remaining standing single-family homes (`dor_code 0100`) recorded by HCPA 2026 as built in 1924, 1925, or 1926. These are **not** D. P. Davis houses. They are included only on HCPA year-built evidence, and none of them is attributed to D. P. Davis or his company. The site must label them "Davis-era house (builder not yet verified)" and show them visually distinct from Tiers 1 and 2. Many sit in the early Aegean, Adalia, Adriatic, Albemarle, and Columbia corridor where Davis promoted model homes, but their original builders, architects, and permit costs have not yet been verified in the 1925-1926 City of Tampa Building Permit Ledgers (queued as `A9401`).

## Coordinates and Status Verification

- Coordinates are **HCPA 2026 parcel centroids** (or City of Tampa GIS `AddressPointsInfo` points for `97 Adriatic Ave` and `53 Aegean Ave`), with ~15 m positional uncertainty. They are not surveyed building points.
- Present status (as of Dec 2026) combines HCPA 2026 parcel records (`src-0095`), City of Tampa 2005-2026 demolition permits (`src-1213`), and City of Tampa GIS `BuildingFootprint` (`src-9421`). Checking `BuildingFootprint` resolved two HCPA multi-building year-built overrides (`125 Baltic Cir` and `131 W Davis Blvd`) and one confidential-owner address redaction (`97 Adriatic Ave`).
- Open conflicts (`cfl-9401` through `cfl-9404`) are documented in `research/reports/conflicts.md`.

## Site labeling rule

- Only Tier 1 rows (`dp_davis_documented = yes`) may be presented as D. P. Davis houses.
- Tier 2 rows are Davis-era houses built by private owners or speculative builders.
- Tier 3 rows are Davis-era houses (builder not yet verified). Never call them D. P. Davis houses, and show them with a distinct symbol and an explicit "unverified" label.
