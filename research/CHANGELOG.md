## 2026-12-23 - Archival photo sweep (Batch 132xx)

- Added research/archival-photo-sweep-132xx/ with src-13201..src-13209, ast-13201..ast-13773 (link only) and clm-13201..clm-13203.
- Cataloged all 22 gallery images of the Old Tampa Photos 1924 sales brochure page (ast-13718..ast-13739) and inventoried 192 images on the 31 Davis Islands index pages.
- Logged cfl-1321 (brochure date 1924 vs printed 1925).
- Updated research log, gaps, acquisition queue and next assignment.

## 2026-12-22 - Fix catalog schema errors that failed CI

- Batch 131xx records now match the research schemas: empty `date_published` is null, `src-13112` uses an allowed `access_status`, claims carry `precision`, and photograph assets cite item-page sources `src-13113`..`src-13139`.
- `tests/test_auction_package.py` reads the JSON report from `validate.py` even when ERROR lines follow it.

## 2026-12-22 - Timeline gap research, second pass (Batch 131xx)

- Added research/timeline-gaps-131xx/ with src-13101..13112, clm-13101..13113 and ast-13101..13128 (link only).
- Logged cfl-1311 (country club demolition year).
- Updated research log, gaps, acquisition queue and next assignment.

## 2026-12-21 (Stories: TampaPix disappearance details for S008)

- Added claims `clm-8290`–`clm-8305` from TampaPix `src-8217` (https://www.tampapix.com/dpdavis3.htm), attributing Kite-Powell material as that page presents it from *In Search of David Paul Davis*.
- Added conflicts `cfl-8213` (steward accounts), `cfl-8214` (cash), `cfl-8215` (divorce purpose of the voyage) and `cfl-8216` (bathing-beauty billing). `cfl-8212` now includes Milton’s fuller TampaPix retelling (`clm-8291`).
- Family genealogy on the TampaPix page was not catalogued.


## 2026-12-22 - Timeline gap research (Part B, B1-B19) and post-1960 photographs (Batch 130xx)

- Added `research/timeline-gaps-130xx/` (`part-b-answers.md`, `part-b-answers.json`, `README.md`, and `catalog/` with `src-13001..13016`, `clm-13001..13013`, `evt-13001..13004`, `ast-13001..13019`).
- Verified primary records for DICA incorporation (15 May 1974, Sunbiz #729677) and 1956 *amicus curiae* existence (*Burnham v. Davis Islands, Inc.*, 87 So. 2d 97), NRHP MPS `64500118` and `89000968-89000970`, FHWA NBI bridges (`105605`, `105606`, `105625`, `105626`), golf course closure (31 Dec 1954) and Byars-Thompson plat (29 Apr 1955), October 1926 primary D. P. Davis newspapers (*Evening Star*, *Washington Times*), 1967 USF Gandy Coliseum demolition photo, FEMA/DVIDS 2024 post-Milton Davis Islands photos, and live USGS STN API check (0 Hurricane Helene HWMs on Davis Islands).
- Logged conflicts `cfl-1301` through `cfl-1305` in `research/reports/conflicts.md` and updated `research-log.md`, `gaps.md`, `acquisition-queue.md`, `coverage-report.json`, and `next-assignment.md`.

## 2026-12-20 (Batch 120xx: Interwar Island story pack, 1927-1945)

- New topic package `research/stories/interwar-1927-1945/` with a footnoted narrative, timeline, and catalog JSON: `src-12001`..`src-12020`, `ast-12001`..`ast-12011`, `clm-12001`..`clm-12038`, `evt-12001`..`evt-12014`.
- Examined *Life on Davis Islands*, 2 November 1927, for the completion announcement and the hospital dedication notice. Reused existing hospital, pool, bridge, and airport photographs; added new HCPLC, USF, Florida Memory, and USGS links. No binaries committed.
- Registered conflicts `cfl-1211`..`cfl-1216` and updated `cfl-0014` and `cfl-4202`.
- Updated gaps, acquisition queue (`A12001`..`A12007`, `A12018`, `A12019`), research log, coverage report, index, and next assignment.

## 2026-12-19 (Batch 110xx: Old Tampa Photos Davis Islands index)

- New topic package `research/old-tampa-photos/` with link-only sources, assets and claims for the 31 index entries, plus events for the 1966 F-4C crash, the 1971 police helicopter crash, the 2012 C-17 landing and the 1967 Coliseum fire.
- Public mapping in `research/datasets/old-tampa-photos/index.json`. No Old Tampa Photos image is copied. USF Gandy crash photographs are linked from Digital Commons under CC BY-NC 3.0.
- Conflict `cfl-1101` keeps the newspaper injury report and the co-pilot's daughter's later account.

## 2026-12-18 (Batch 99xx: Creation and Land Boom Story Pack, 1924-1926)

- New topic package `research/stories/creation-1924-1926/` with six-chapter footnoted narrative draft, 1860-1934 master timeline, suggested `/stories` chapter outline (`README.md`), and catalog JSON: `sources.json` (10, `src-9901`..`9910`), `assets.json` (8, `ast-9901`..`9908`, all verified HTTP 200 and open-licensed), `claims.json` (30, `clm-9901`..`9930`), and `events.json` (10, `evt-9901`..`9910`).
- Updated `research/tools/validate.py` to discover nested topic catalogs via `ROOT.rglob("catalog")`.
- Added ready-to-paste Claude Code prompt at `research/reports/prompts/claude-creation-stories.md`.
- Updated `research/reports/conflicts.md` (`cfl-9901`..`9903` plus updates to `cfl-0005` and `cfl-0007`), `research-log.md`, `coverage-report.json`, `gaps.md`, `acquisition-queue.md` (`A9901`..`A9905`), and `next-assignment.md`.
- No binaries committed. Only `research/` changed.

## 2026-12-17 (Batch 97xx: Davis Islands marketing, advertising, postcards and branding ephemera)

- New section `research/branding/` with `catalog/sources.json` (7), `catalog/assets.json` (61, `ast-9701`..`ast-9761`), `catalog/claims.json` (16) and a README.
- New dataset `research/datasets/branding/`: `branding-ephemera.json` and `.csv` (73 rows, 18 featured), `design-language-notes.md`, README.
- Research log and acquisition queue (A9701..A9705) updated.
- No binaries committed. Only `research/` changed.

## 2026-12-17 (Property Values, 90-Year Sales Database & Market Insights, research/property-values-96xx)

- Added `research/property/catalog/`: `src-9601`..`src-9605`, `clm-9601`..`clm-9612`, plus `research/property/README.md`.
- Added `research/datasets/property/`: `cpi-u-annual-1924-2026.csv`, `property-parcels-enriched.json`/`.csv` (2,126 parcels, zero living owner names), `property-sales-enriched.csv` (10,053 sales through 2026-11-23, +43 Q4 2026 deeds), `property-market-insights.json`, `FEED_AND_REFRESH_SPEC.md`, and `README.md`.
- Added reproducible scripts under `research/tools/property/`: `build_cpi_table.py`, `refresh_hcpa_sales.py`, and `analyze_property_market.py`.
- Added Opus implementation prompt at `research/reports/prompts/claude-property-values.md` for `/values`.

## 2026-12-17 (PR #27 addition: fire station, neighborhood park and civic headquarters, research/iconic-landmarks-95xx)

- Added to `research/landmarks/catalog/`: `src-9517`..`src-9524`, `plc-9511`, `plc-9512`, `bld-9506`, `bld-9507`, `org-9507`, `org-9508`, `evt-9519`..`evt-9522`, `clm-9520`..`clm-9524`, `ast-9532`, `ast-9533`.
- Added to `research/datasets/landmarks/`: `lm-9517` Tampa Fire Rescue Station No. 17, `lm-9518` Davis Islands Park (Davis Islands Playground), `lm-9519` Junior League of Tampa Headquarters. Totals now 24 landmarks (17 standing, 4 transformed, 3 demolished; 10 hero-featured) and 45 HTTP-200 credited photos.
- Fixed unquoted commas in 42 URL fields of `landmarks-media.csv`.
- Updated `research/reports/prompts/claude-interactive-landmarks.md` to replace the hardcoded 5-item `/explore` list with the full catalog.

## 2026-12-17 (Iconic Davis Islands landmarks, lost treasures & unified map-pin dataset batch 95xx, research/iconic-landmarks-95xx)

- New topic package `research/landmarks/` (`src-9501`..`src-9516`, `plc-9501`..`plc-9510`, `bld-9501`..`bld-9505`, `org-9501`..`org-9506`, `per-9501`..`per-9506`, `evt-9501`..`evt-9518`, `clm-9501`..`clm-9519`, `ast-9501`..`ast-9531`).
- New unified dataset `research/datasets/landmarks/`: `landmarks.json` (21 iconic landmarks: 14 standing, 4 transformed, 3 demolished; 10 `hero_featured`), `landmarks.geojson`, `landmarks-media.csv` (43 HTTP-200 verified credited photos), and `README.md`.
- New Principal-Designer Opus prompt: `research/reports/prompts/claude-interactive-landmarks.md`.
- Reports updated: `research-log.md`, `gaps.md`, `conflicts.md` (`cfl-9501`, `cfl-9502`), `acquisition-queue.md` (`A9501`..`A9503`), `next-assignment.md`.

## 2026-12-17 (Waterfront landmarks, marinas, airport & TGH batch 93xx, research/waterfront-landmarks-93xx)

- New topic package research/waterfront/ (src-9301 to src-9316, org-9301 to org-9303, plc-9301 to plc-9307, bld-9301 to bld-9310, evt-9301 to evt-9314, clm-9301 to clm-9334, ast-9301 to ast-9327).
- New datasets/waterfront-landmarks/: waterfront-landmarks.json, tgh-campus-massing.csv, marinas-and-basins.csv, waterfront-media.csv (27 HTTP-200 verified photos, 1925-2023), and README.md.
- New Fable prompt: research/reports/prompts/fable-waterfront-landmarks.md.
- Reports updated: conflicts (cfl-9301 to cfl-9303), gaps (30-33), acquisition-queue (A9301 to A9304), research-log, next-assignment, coverage-report.json, index.json, manifest.sha256.


## 2026-12-17 (Village photo batch 92xx, research/village-photos-92xx)

- New topic package research/media/ (src-9201 to src-9205, ast-9201 to ast-9228, clm-9201 to clm-9206). ADR-9201.
- New datasets/village-media/: media index, flat items CSV, display titles, Street View main-photo table, README.
- New tools/media/build_village_media_index.py.
- Reports: research log, gaps 26-29, conflicts cfl-9201 and cfl-9202, acquisition A9201 to A9204, next assignment, coverage report, Claude prompt for the UI.

## 2026-12-17 (Build-out batch 72xx, research/timeline-72xx)

- lot-buildout.csv: new column groups for 1976, 1984 and 1995 (status, confidence, model_score, method, source_asset) appended after notes; 39 parcels in the 1938-39 north half changed from unclear (10 built, 29 vacant, method visual); notes extended for the new years.
- lot-buildout-summary.csv: rows for snap-1976, snap-1984, snap-1995; 1938-39 rows recomputed. Other years unchanged (checked in code).
- lot-buildout-validation.csv: 671 new visual readings. georeference-control.csv: three FDOT frames; homographies in timeline/georef/h1976, h1984, h1995. lot-buildout-hcpa-mismatches.csv: 2 rows. snapshots.csv and imagery-by-period.csv updated.
- buildout/catalog/claims.json: clm-7201 to clm-7203 (counts); clm-5201 updated for 1938-39.
- catalog: ast-0058 URL fixed; evt-7201 and evt-7202 added; evt-0024, clm-0083 and per-0001 cross-reference the story sources (src-8211 to src-8216, src-8263) and cfl-8211.
- reports: conflict cfl-7201; handoff-timeline.md section for 72xx; gaps, next-assignment and research log.
- tools/buildout/: 72xx scripts (warp72, sample72, fit72c, apply72b, n38, w72, w72b).

## 2026-12-17 (Island parcel and road geometry, research/buildout-geometry)

- New research/datasets/timeline/geometry/: parcels-2026-wgs84.geojson (2,126 HCPA parcels, src-0095, public record) and roads-2026-wgs84.geojson (410 street centerline segments, likely City of Tampa RoadsCenterlineInfo, origin to confirm), reprojected from EPSG:32617 to EPSG:4326 and rounded to 7 decimals. README states the rule: 2026 boundaries only, a container for per-year status, never historical footprints.
- Join check: all 2,126 parcel_id values in lot-buildout.csv have exactly one polygon; none missing, duplicated or extra.
- Row for geometry/ added to datasets/timeline/README.md.

## 2026-12-16 (East Davis streetscape as built today, research/village-frontage-signage)

- New datasets in research/datasets/streetscape/: village-adjacency.csv (14), village-units-frontage-survey-2026.csv (45), village-signage-2026.csv (42), village-trees-2026.csv (87), village-streetlights-2026.csv (13), village-colours-materials-2026.csv (18), village-street-furniture-2026.csv (31). All present day only.
- New topic package research/streetscape/ with sources src-6201, src-6202, src-6204 to src-6206. ADR-6201 (id block and row ids adj-, sgn-, tre-, lgt-, clr-, fur-).
- Conflicts cfl-6201 to cfl-6208. Handoff reports/handoff-village-frontage.md and prompt reports/prompts/claude-village-frontage.md.

## 2026-12-16 (Lot-by-lot build-out, research/lot-buildout)

- New package research/buildout/catalog/ (ADR-5201): 1 source, 98 assets (FDOT frames), 15 claims, 9 events, all in the 52xx block.
- New datasets: lot-buildout.csv, lot-buildout-summary.csv, lot-buildout-validation.csv, lot-buildout-hcpa-mismatches.csv, georeference-control.csv, fdot-aplus-frames.csv; previews lot-buildout-1938/1957/1965/1982.jpg; homographies in timeline/georef/.
- snapshots.csv: nine dated FDOT snapshots (snap-1965 to snap-1995) added; 1938-39, 1957 and 1981-82 rows gain build-out counts. snapshot-features.csv: four lot_buildout rows. imagery-by-period.csv: nine FDOT rows.
- tools/buildout/: registration, reading and catalog scripts.
- Three georeferenced images in R2 under timeline/buildout/ (storage/r2-manifest.json).
- Conflicts cfl-5201 to cfl-5203; acquisition A5201, A5202; A4209 marked sent by Seb.

## 2026-12-16 (Timeline imagery, research/timeline-imagery)

- New topic package research/timeline/catalog/ (ADR-4201): 22 sources, 77 assets, 52 claims, 8 events, 3 buildings, all in the 42xx block.
- New datasets in research/datasets/timeline/: snapshots, snapshot-features, imagery-by-period, directory-structure-counts, area-buildout-hcpa-yearbuilt, sanborn-1931-davis-islands-sheets, ufdc-hillsborough-volumes, five previews.
- New handoff reports/handoff-timeline.md with site uses and 14 methods for the 1940s-1990s gap.
- 13 derived crops stored in R2 under timeline/derived/ and recorded in storage/r2-manifest.json.
- Conflicts cfl-4201 to cfl-4206 added.

## 2026-12-16 (Village architecture, research/village-architecture)

- New topic package research/architecture/ with a new record type building-state (bst-), schema schemas/building-state.schema.json. ADR-3201 (id block), ADR-3202 (building states by period, proposed), ADR-3203 (method).
- New datasets in research/datasets/architecture/: City footprints, HCPA parcels and characteristics, 85 HCPA permits, address points, 2007 and 2025 lidar heights, Street View metadata, aerial index, units and frontage, unit-occupancy crosswalk, change timeline, 1938-39 aerial crop.
- New archive files: village-reconstruction-readiness.csv and village-architecture-photo-gaps.csv. village-photo-coverage.csv gains building_refs and streetview_in_occupancy_span. 40 occupancies gain unit_ref.
- validate.py: building-state type, asset_refs and building_refs checked, date order uses valid_from and valid_to.
- Conflicts cfl-3201 to cfl-3203 added.


## 2026-12-16 (D. P. Davis sales and the "auction", research/dp-davis-auction)

- New topic package research/auction/ (ADR-0010): 15 sources, 75 claims, 11 events, 24 people, 8 organizations, 4 places, 26 assets and 38 parcels, all in the 2201 id block. Five public-domain Burgert photographs of the sales office (714 px) in research/auction/images/.
- Finding: Davis's 1924-25 sales were fixed-price, not auctions. The only documented auction of Davis Islands land is the City of Tampa's sale of 10-11 Aug 1954.
- New record type parcel (par-) with schemas/parcel.schema.json. New tools: tools/auction_lot_match.py (HCPA lot candidates, no owner field) and tools/build_auction_package.py (ingestion manifest, records and timeline). New test tests/test_auction_package.py.
- validate.py and export_deliveries.py now also read research/<topic>/catalog/ folders, and check parcel_refs and section_ref.
- Conflicts cfl-2201 to cfl-2210 added; cfl-0009 updated (the NRHP $2,711,000 is probably the two-sale total).

## 2026-12-16 (Seb's decisions and community submissions spec, research/pre2016-village)

- cfl-0040 resolved: the recalled bowling alley fire is the Coliseum, which burned on 26 January 1967 and was demolished afterwards. New sources src-0193 to src-0196; new claims clm-0267 to clm-0269; clm-0265 and clm-0266 notes updated; bld-0006 notes and end date updated.
- ast-0057 USF link corrected to gandy_street/1054.
- Community submissions: ADR-0009 (proposed), schema research/schemas/community-submission.schema.json, research/community/ (README, oral history template, three fake examples), research/reports/codex-handoff-community-submissions.md.
- Gaps: oral history intake recorded as a feature Seb requested.
- Research log: Seb approved merging PR #5 and PR #6 and is handling the merges himself.

## 2026-12-16 (batch 5, research/pre2016-village, browser pass results)

- Sunbiz detail pages, read in a normal browser, recorded as primary sources src-0172 to src-0182, src-0183 and src-0185 (trademark src-0184). Entity filing observations upgraded from unverified_assertion (mirror) to verified_primary_fact.
- Yeoman's Road Pub: Yeoman's Road, Inc. filed 1987-12-22 at 236. Timeline start moved from the 2004 estimate to 1987-12-22 (incorporation, start class interpretation). cfl-0034 leaning to about 1987.
- Thai Island: opening 2003-10-30 from the trademark first-use statement, corroborated by the UT Journal and incorporation on 2003-06-30.
- Pharmacy: Davis Islands Pharmacy, Inc. filed 1950-12-26 at 232, dissolved 1987-01-02. cfl-0022 updated, still open. Seven pharmacy photos on Old Tampa Photos catalogued link-only (ast-0094 to ast-0100).
- Grecian Island Restaurant, Inc. filed 1994-01-20 at 223; Anchor Bar Inc. 2009-08-11 at 304 Unit A; Zigi Cafe LLC 2015-01-26 at 241; Davis Islands Pizza Inc. 2012-09-25 at 235; Tate Brothers confirmed.
- Facebook recollections: Phillips 66 (Al Crandon) placed at the 302 site; Zudar's and Tino's placed at 214 (recalled sequence); six new unplaced businesses; new conflicts cfl-0039 (Pete's move) and cfl-0040 (bowling fire vs demolition).
- Counts: sources 171 to 192, claims 246 to 266, assets 93 to 100, businesses 105 to 113, occupancies 92 to 95, conflicts 38 to 40. No ids renumbered.

## 2026-12-16 (batch 4, research/pre2016-village)

- Building-by-building use histories for the Village, before 2016 first. New archive/village-building-use-gaps.csv marks every Village building whose use sequence has decade gaps.
- 337 E Davis Blvd bank sequence from FDIC BankFind: Ellis National Bank of Davis Islands (1975) to Bank of America (1999), closed 2021-06-29; sold 2022; private pickleball and gym use since (name and opening not found).
- 202 E Davis Blvd: The Palm Bank (2005), C1 Bank (2012), Bank of the Ozarks (2016), now Bank OZK.
- HCPA ParcelData permits and sales used for the first time (no owner names recorded). Permits settle Soobak at 218 (cfl-0026, interpretation) and date fit-outs at 212, 219-241, 304, 311 and 340.
- Hardware sequence 1954-2004 at 221 and 241; Yeoman's Road Pub at 236 by 2001-02; Iron Mike's Pub at 236 about 2015-2016; Miyako South at 230 (1970s); Islands Club at 115 E Davis (1964-1989).
- Raised on Davis Island Facebook group recollections recorded as community_recollection, citing post URLs as 'group member comment'. No poster or commenter names.
- Kebab stand (biz-0064): Seb's 2026-12-16 account recorded; Buchette window kept in the Bay Isle Building after re-examination (cfl-0033). Habibi Kebabs delivery listing at 302 recorded separately, not linked.
- 34 sources, 65 claims, 1 asset, 37 businesses and 30 occupancies added; 11 occupancies amended. Conflicts cfl-0033 to cfl-0038 added; cfl-0026, cfl-0030, cfl-0032 updated. No ids renumbered.

## 2026-12-16 (storms, research/storms)

- New research path: major storms on Davis Islands, 1921-2024, with a Helene and Milton deep dive.
- Datasets in datasets/storms/: storm history (23 storms), gauge stations, peaks, hourly series and monthly extremes; HURDAT2 tracks with wind radii; Tampa Electric Hillsborough outages (PSC); connected bathtub flood model from 2025 lidar (modeled); demolition permits 2005-2026 and 185 post-Helene parcels; NFIP claims and policies for tract 54.01.
- 47 sources (src-1201 to src-1247), 86 claims (clm-1201 to clm-1286), 33 events, 30 assets (18 datasets in repo, 12 link-only media), 3 places, 10 organizations.
- Conflicts cfl-1201 to cfl-1205.
- ADR-1201 (separate id block for parallel branches), ADR-1202 (storm method).
- reports/storms-summary.md; datasets/storms/ANIMATION_SPEC.md; tools/storms/.

## 2026-12-16 (batch 3 completion, research/village-index)

- Fix: row evidence_class in the Village exports is now the weaker of the evidence behind the start and end dates. New columns start_evidence_class and end_evidence_class. Pharmacy row now corroborated_fact; Thai Island now unverified_assertion.
- Street View signage review of 32 panoramas (2007-2025); signage_noted filled; 11 new Street View assets (metadata and link only).
- Wayback first and last captures for Village business sites; X posts for Yeoman's Road Pub.
- New businesses: Yeoman's Road Pub (236), post office counter in the pharmacy (232), nail salon at 304. Rick's Italian Cafe placed at 214; Wag placed at 304. Buchette window moved to the Bay Isle Building (unt-0007, bld-0005).
- 21 sources, 4 claims, 19 assets, 3 businesses and 6 occupancies added. Occupancy ids after occ-0018 were reassigned in this unmerged PR; restored to their b3a0b64 ids in the next commit, with the two new split and Wag rows given occ-0057 and occ-0058.
- Conflicts cfl-0031 (220 East opening) and cfl-0032 (Davis Island Cleaners building) added; cfl-0023, cfl-0026, cfl-0030 updated.

## 2026-12-15 (batch 3, research/village-index)

- HCPA parcel baseline for Davis Islands: datasets/parcels/hcpa-parcels-davis-islands-2026-12-15.csv (2,126 parcels, no owner names).
- Village storefront index: 17 Village buildings plus the Merry Makers Club (bld-0018 to bld-0035), 5 units, 60 businesses, 51 occupancies. Exports archive/village-occupancy-timeline.csv, archive/village-by-building.csv, archive/village-photo-coverage.csv.
- Street View panorama index (metadata only): datasets/streetview/streetview-pano-index-2026-12-15.csv.
- 77 sources, 67 claims, 21 assets added. Conflicts cfl-0022 to cfl-0030 added; cfl-0012 updated.
- ADR-0006 (R2 storage), ADR-0007 (Village index method). storage/r2-manifest.json (empty).

## 2026-12-15 (batch 2, research/phase-d-atlas-commercial)

- Index georeference of the 1927 G. F. Young map (preview only) and a planned-outline layer.
- 111 Burgert dredging and fill views in date order, with a negative-number sequence check.
- New catalogs and schemas: commercial units, businesses, occupancies. Validator extended.
- bld-0007 renamed Mirasol Hotel (id kept); new bld-0014 Davis Arms Hotel (begun 1925, abandoned). New bld-0015 to bld-0017.
- 6 sources, 23 assets, 13 claims, 4 buildings, 4 events, 2 units, 5 businesses, 5 occupancies, 3 conflicts added. Conflicts cfl-0007, 0011, 0012, 0017 updated.

## 2026-12-15

- Initial research foundation: charter copy, schemas, catalogs, predevelopment geography, 1924 contract description, reports, validator and delivery exporter. Counts in reports/coverage-report.json.

## 2026-12-16 (batch 3 review, research/village-index)

- Restored occupancy ids occ-0019 to occ-0056 to the ids they had at b3a0b64. Ids are never renumbered. The new Davis Island Cleaners row at bld-0023 is occ-0057 and the new Wag row is occ-0058. CSV exports and cfl-0032 updated to match.

## 2026-12-17 (Batch 94xx — D. P. Davis Houses)
- Added topic package `research/dp-davis-houses/catalog/` (`94xx` ID block): 24 sources, 52 buildings (6 Tier 1 documented Davis/company/executive houses, 14 Tier 2 NRHP-documented Davis-era houses, 32 Tier 3 standing 1924-1926 HCPA houses), 20 people, 9 organizations, 15 events, 48 claims, and 28 verified photo assets (9 HCPLC Burgert Brothers + 19 Wikimedia Commons).
- Added map-ready dataset `research/datasets/dp-davis-houses/` (`dp-davis-houses.csv`, `dp-davis-houses.geojson`, `dp-davis-houses-media.csv`, `dp-davis-program-timeline.csv`, `README.md`).
- Added narrative research note `research/stories/dp-davis-house-building-program.md` and ready-to-paste Claude Code prompt `research/reports/prompts/claude-dp-davis-houses.md`.
- Logged open conflicts `cfl-9401` through `cfl-9404` and acquisitions `A9401` through `A9405`.

## 2026-12-17 (Batch 94xx CI fix and Tier 3 labeling)
- Fixed 28 JSON-schema errors in `research/dp-davis-houses/catalog/assets.json` (`local_copy` was `null`; the field is now omitted, matching existing assets). Caught by CI `tests/test_auction_package.py::test_catalog_validates`, which local validate.py missed earlier only because jsonschema was not installed.
- Tier 3 (32 houses known only from HCPA 1924-1926 year built) relabeled "Davis-era house (builder not yet verified)" in names, summaries, CSV and GeoJSON; added `tier_label` and `dp_davis_documented` columns. README and Claude prompt now require Tier 3 to be shown visually distinct and labeled unverified.

## 2026-12-18: Batch 98xx: free modern Village photos search and shot list

- Searched for free modern photos of the 14 Village buildings without an archival photo. None found (clm-9801).
- Added six CC BY 2.5 photos of the Bay Isle Building, 2006-2007, by Ebyabe (ast-9801 to ast-9806) and three NC-licensed Flickr near misses (ast-9807 to ast-9809) to the Village media index.
- Added research/datasets/village-media/PHOTO_SHOT_LIST.md for Seb's own photos, with a proposed CC BY 4.0 licence credited to Sebastian Belfiore.
- New package research/village-modern-photos/ (src-9801 to src-9806, ast-9801 to ast-9809, clm-9801 to clm-9804). Reports updated. No binaries committed.
- The six Bay Isle photos are listed as credited links, not open items: scripts/compile-village-media.mjs accepts only public_domain and CC BY 3.0 as open. Recommended: add CC BY 2.5 and CC BY 4.0 there.

## 2026-12-18 (Batch 100xx: Davis Islands Gazetteer, places and missing businesses)

- New topic package `research/gazetteer/catalog/`: 50 sources, 64 claims, 11 places, 6 buildings, 29 businesses, 18 occupancies (100xx ids).
- New dataset `research/datasets/gazetteer/`: `places.json` (114 rows, 11 categories), `places.geojson`, `coordinates-lookup.json`, README with field mapping to /places and the Explore pins.
- New builder `research/tools/gazetteer/`.
- New prompt `research/reports/prompts/claude-gazetteer-wiring.md`.
- Conflicts cfl-1001..cfl-1006 added. Research log, coverage, gaps, acquisition queue and next assignment updated.
- No binaries. Only `research/` changed.
