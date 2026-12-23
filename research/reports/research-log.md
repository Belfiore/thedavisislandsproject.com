## 2026-12-22 - Catalog schema fix for batch 131xx

- CI `test_catalog_validates` failed because GitHub's Python has `jsonschema` installed, so schema checks ran. Local runs without that package had skipped those checks.
- Corrected `research/timeline-gaps-131xx/catalog/`: `src-13108` and `src-13109` `date_published` null; `src-13112` `access_status` `partial` with the later HTTP 404 kept in `reliability_notes`; `clm-13101`..`clm-13113` `precision` `unknown` (no start/end bounds); photograph assets now cite item-page sources `src-13113`..`src-13139`.

## 2026-12-22 - Timeline gap research, second pass (Batch 131xx)

- **Branch:** research/timeline-gaps-131xx, from the head of research/timeline-gaps-130xx (1d79957, PR #66, unmerged).
- **Added:** research/timeline-gaps-131xx/ (README, part-b-followup.md, photos-1960-2007.md, maps-plats.md, and catalog/ with src-13101..13112, clm-13101..13113, ast-13101..13128). Conflict cfl-1311.
- **Findings:** Contemporary 1925 reports of the sellout in The Evening Star (21 Oct and 1 Nov 1925) and The Washington Times (10 Dec 1925), none giving 24 Oct 1925. Suniland, February 1925, on the first unit sale and the early bridge, without dates. City of Tampa gives 8 feet NAVD88 for Davis Islands in Helene, attributed to the East Bay tide gauge. A USF photograph catalogued 1973 shows a country club building with a sale sign, which may conflict with the secondary 1966 demolition date (cfl-1311). 28 link-only photographs dated 1960-2007, 17 USF Gandy items whose pages state CC BY 3.0, and 11 Wikimedia Commons items (CC0 or CC BY 2.5).
- **Limits:** No new open Tampa Tribune primary for B4, B8, B9, B10 or B12. No new Davis-era plat image. 1990s openly licensed photos still missing. USGS STN later returned HTTP 404 on recheck.

# Research log


## 2026-12-22 - Timeline gap research batch (Part B, B1-B19) and post-1960 rights-cleared photographs (Batch 130xx)

- **Branch:** `research/timeline-gaps-130xx` (off `origin/main` at `45e28bb`).
- **Scope:** Executed Part B (all 19 questions B1 through B19) of `docs/prompts/island-timeline.md` (from `origin/claude/funny-pasteur-4h9g0y`) and harvested post-1960 openly licensed photographs of Davis Islands.
- **Added:** `research/timeline-gaps-130xx/` (`part-b-answers.md`, `part-b-answers.json`, `README.md`, plus `catalog/` with 16 sources `src-13001..13016`, 13 claims `clm-13001..13013`, 4 events `evt-13001..13004`, 19 link-only photo assets `ast-13001..13019`), and 5 conflicts (`cfl-1301..1305`) in `reports/conflicts.md`.
- **Key verified primary findings:**
  - B1: Confirmed DICA Florida nonprofit incorporation **15 May 1974** (Sunbiz #729677, `src-13001`), and discovered an earlier Davis Islands Civic Association appearing as *amicus curiae* before the Florida Supreme Court on **16 March 1956** (`src-13002`, `cfl-1301`).
  - B2: Mechanically verified NPS NPGallery records and PDFs for MPS `64500118` and `89000968` (Spanish Apartments), `89000969` (Palace of Florence), and `89000970` (Palmerin Hotel), certified 16 June 1989 and received 23 June 1989 (listed 3 August 1989 per `src-9501..9503`).
  - B3: Verified FHWA NBI Structures `105605`, `105625`, `105626` (Built 1966) and flagged conflict `cfl-1302` on outbound Plant Avenue Bridge `105606` (listed Built 1927 with blank reconstruction year).
  - B6: Resolved golf course closure (**31 December 1954**) and Byars-Thompson subdivision plat recording (**29 April 1955**) from Florida Supreme Court opinion *Burnham v. Davis Islands, Inc.*, 87 So. 2d 97 (Fla. 1956), correcting the secondary '1950' date in `evt-9510` (`cfl-1303`).
  - B11: Verified two primary October 1926 newspapers (*The Evening Star*, 13 Oct 1926, p. 7; *The Washington Times*, 14 Oct 1926, p. 5) both dating D. P. Davis's loss to Wednesday, 13 October 1926 while directly disagreeing on fall vs. jump (`cfl-9903`).
  - B13: Verified 1967 George Skip Gandy IV demolition photo at USF Digital Commons showing the Coliseum roof in mid-collapse during demolition after the January 1967 fire (`ast-13009`).
  - B15: Verified 3 FEMA Media Library / DVIDS federal public-domain photographs (`57496`, `57498`, `57499` / DVIDS `8740472`) of FEMA teams canvassing Davis Islands on 28-29 October 2024 after Hurricane Milton.
  - B16: Mechanically queried live USGS Short-Term Network REST API for Event `346` (`2024 Helene`): 321 HWMs nationwide, 16 in Florida, **0** in Hillsborough County or on Davis Islands.
  - B14/B18/B19 + Post-1960 photos: Added 1 cleared 1945 Burgert photo (`NoC-US`), 8 link-only 1960s-1970s USF Gandy photos (rights unsettled per `cfl-4204`), 7 new 2008-2022 Wikimedia Commons photos (CC BY / CC BY-SA / CC0), and 3 FEMA/DVIDS Public Domain 2024 photos.
- **Limits and blockers:** Primary 1924-1925, 1945, and 1965-1967 Tampa Tribune issues remain behind Newspapers.com paywall or on library microfilm (B3, B4, B5, B8, B9, B10, B12, B13). Florida Memory returned HTTP 403 to automated fetches. No US government or CC BY photo of the 20 July 2012 C-17 at Peter O. Knight Airport was found (B17). Openly licensed 1980s-1990s Davis Islands photos remain a gap.

## 2026-12-20 (America/New_York): Interwar Island story pack 1927-1945, batch 120xx

Sebastian approved research on Davis Islands from 1927 through 1945, including photos and videos. The earlier next-assignment note called this batch 100xx; that id block was later used by the gazetteer, so this pack uses 120xx.

Done:
- Reused existing waterfront, landmarks, catalog, and creation-pack records rather than recataloguing the same photographs.
- Examined *Life on Davis Islands*, 2 November 1927 (`src-12001`): completion announcement, 832 acres, 12 million cubic yards, causeway dimensions, hospital construction start 30 March 1926, dedication announced for the following Sunday, 180 beds, cost $1,571,930 plus $113,000 equipment, architects Stevens and Lee with M. Leo Elliott, builder Fleisher Engineering.
- Examined TGH timeline, Kite-Powell essays, HCAA master plan history, CAP *Flying Minute Men*, USGS 1944 quad catalog, and new Burgert/USF photograph records.
- Catalogued 11 new assets as links only, including two video leads. No film of Davis Islands from 1927-1945 was located.
- Recorded conflicts on hospital beds, cost, bond, 1927 fill volume, 1927 acreage, and the year airlines left the island airport.

## 2026-12-18 (America/New_York): Creation and Land Boom Story Pack 1924-1926, research/creation-story-pack-99xx

Batch 99xx: evidence-backed narrative and primary source pack for `/stories` covering predevelopment Grassy Island and Depot Key, the 1924 legal path, D. P. Davis and his team, dredging and acreage, the Oct. 4, 1924 opening sale, 1925-1926 build-out, and the 1926-1928 bust.

Done:
- Examined full texts of two Tier A primary court opinions: *State ex rel. Buford v. City of Tampa* (88 Fla. 196, Sept. 9, 1924, `src-9901`) and *Hurst v. D. P. Davis Properties, Inc.* (69 F.2d 333, 5th Cir., Feb. 16, 1934, `src-9902`).
- Located and visually verified two previously uncataloged U.S. Army Air Service / NARA public-domain aerials (NAID 23936827 and 23936839, received Dec. 1924, exposed pre-Oct. 1924, `ast-9901`, `ast-9902`), five CC BY / CC BY-SA Commons photos of surviving 1925-1926 landmarks (`ast-9903`..`ast-9907`), and a 1925 public-domain BnF photo of RMS *Majestic* (`ast-9908`). All URLs verified HTTP 200. Zero binaries committed.
- Added `research/stories/creation-1924-1926/` with footnoted six-chapter narrative draft, 1860-1934 timeline, suggested `/stories` chapter outline, and catalog JSON (`src-9901`..`9910`, `clm-9901`..`9930`, `ast-9901`..`9908`, `evt-9901`..`9910`).
- Updated `research/tools/validate.py` to discover nested topic catalogs via `rglob("catalog")`.
- Added Claude Code build prompt at `research/reports/prompts/claude-creation-stories.md`.
- Registered conflicts `cfl-9901`..`9903`, updated `cfl-0005` and `cfl-0007`, and queued blocked archival sources `A9901`..`A9905`.

## 2026-12-17 (America/New_York): Property Values, 90-Year Sales Database & Market Insights (Batch 96xx)

Seb's ask (t160u-t161u): build a deep, verified database of Davis Islands property values and sales over time, investigate live HCPA feeds/APIs, and uncover decision-grade insights for a `/values` explorer (half financial history story, half interactive market tool).

### Done
- **Q4 2026 Live HCPA Sales Refresh:** Queried `gis.hcpafl.org/CommonServices/property/search/ParcelData` for all 39 Davis Islands parcels showing post-2026-09-02 activity in `hcpa-values-davis-islands-2026-12-16.csv` (0 errors) and verified `HC_Parcels/FeatureServer/0` had 0 recordings newer than `2026-11-23` as of `2026-12-17`. Added **43 newly recorded deeds** (27 qualified arm's-length), bringing the deduplicated 1936-2026 ledger to **10,053 sales** (**5,431 qualified**).
- **Official BLS CPI-U (1924-2026):** Pulled `CPIAUCNS` via FRED and generated `research/datasets/property/cpi-u-annual-1924-2026.csv` (1924 multiplier = `19.4492x`, 2026 YTD 11-month average = `333.067`). D.P. Davis's Oct 4, 1924 opening-day sale (`$1,683,582`) equals **`$32,744,324`** in constant 2026 dollars.
- **Enriched 2,126-Parcel & 10,053-Sale Datasets:** Built reproducible Python pipeline (`research/tools/property/`) producing `property-parcels-enriched.json`/`.csv`, `property-sales-enriched.csv`, and `property-market-insights.json` with zero living owner/grantor/grantee names.
- **Key Verified Findings:**
  - Total island 2026 market value: **$4,527,119,972** (`$2.400B` land = **53.0%** vs. `$2.060B` buildings = 45.5%). Single-family (1,629 parcels): **$3,284,123,511**, median **$1,196,949** (`$469/sq ft`).
  - **Waterfront premium (geometric `<= 12.0 m` shoreline threshold, estimate):** 302 bayfront/canal-front SF homes median **$4,189,087** (`$936/sq ft`) vs. 1,327 interior SF homes median **$1,060,303** (`$443/sq ft`) — a **3.95x** value multiple (**2.11x** $/sq ft).
  - **Repeat-sale appreciation:** 1,627 same-house SF pairs show **6.19% median nominal CAGR** (**3.18% real CAGR**), peaking in the 2000s (10.19% / 7.60%) and 2020s (7.32% / 4.74%); 288 teardown/rebuild pairs jump **6.15x** (**12.16% nominal CAGR**).
  - **Teardown economics:** 475 SF parcels trigger the teardown signal (`land >= 70%`, built `< 1995`), concentrated in 1950-1969 mid-century homes (593 parcels, 72.0% median land share, 362 teardown-signal lots, 42 remaining SF parcels with post-Helene demolition permits; 121 of 185 total demo-permitted parcels already transitioned to `VACANT RESIDENT` on the 2026 roll).
  - **Post-Helene shift (Oct 2024 - Nov 2026 vs. Oct 2022 - Sep 2024):** Qualified sales pace rose from **6.67 to 8.09/month** (159 -> 210), while median SF sale price fell **-21.1%** (`$1,800,000` -> `$1,420,000`), vacant/land share rose (`11.3%` -> `13.8%`), flooded-zone SF median dropped (`$1.80M` -> `$1.325M`), and 31 demolition-permitted parcels traded post-storm at `$1,565,000` median.
  - **Top streets:** Bahama Cir (`$3.51M`), Ladoga Ave (`$3.31M`), Martinique Ave (`$3.25M`), Riviera Dr (`$3.14M`), Blanca Ave (`$3.09M`); non-waterfront leaders: Caspian St (`$2.59M`), Cyprus Ave (`$2.07M`).
- **Feed Architecture, Catalog & Prompt:** Documented live HCPA endpoints + automated refresh script (`refresh_hcpa_sales.py`, `FEED_AND_REFRESH_SPEC.md`), added `research/property/catalog/` (`src-9601`..`src-9605`, `clm-9601`..`clm-9612`), and wrote `research/reports/prompts/claude-property-values.md` for `/values`.

## 2026-12-17 (America/New_York): PR #27 addition, fire station, parks and civic spots

Seb's ask (t146u): the `/explore` map only shows a few places (Peter O. Knight, Bay Isle, Roy Jenkins). He wants all of them, including TGH, Merry Makers, the fire station, parks and tennis courts. Seb chose: add Fire Station #17 and remaining parks to PR #27 first.

### Done
- Tampa Fire Rescue Station No. 17: 601 E Davis Blvd (not 601 S Davis Blvd; that address is airport right-of-way). HCPA folio 1959260000, built 1958, opened April 1959, parcel centroid -82.450059, 27.921617. Flooded by Helene Sept 2024; crews in trailers; elevated rebuild sought.
- Davis Islands Park / Playground: City directory address 155 Columbia Dr. OSM way 28924569 centroid -82.4533912, 27.9289844 falls inside the City-owned Marjorie Park parcel. Opening date not found. No credited open photo found.
- Junior League of Tampa Headquarters: 87 Columbia Dr, HCPA 1962, dedicated 8 March 1964, on former Marjorie Park land. No credited open photo found.
- Checked and not added: Dog Park (already in lm-9304), post office (contract unit inside 232 E Davis pharmacy), Park at Road Apex (unnamed), St. Andrew's rectory at 159 W Davis, library (none on the island), trail (no distinct named City facility verified).
- Found and fixed a CSV quoting defect in `landmarks-media.csv` from the first 95xx commit.

## 2026-12-17 (America/New_York): Iconic Davis Islands landmarks & unified map-pin dataset batch 95xx, research/iconic-landmarks-95xx

Seb's ask (17 Dec 2026, t144u): rich clickable markers over Davis Islands' iconic places (standing and lost)—such as the Coliseum, Merry Makers Club, Mirasol, Palace of Florence, Country Club & Golf Course, Yacht Club, and The Village—on both the homepage hero map and `/explore`.

### Done
- Created topic catalog `research/landmarks/catalog/` (16 sources, 10 places, 5 new buildings, 6 organizations, 6 new people, 18 events, 19 claims, 31 newly cataloged HTTP-200 IIIF/Wikimedia photo assets; reused existing `bld-0001..bld-0035`, `per-0001..per-2203`, and `plc-9301..plc-9307` IDs with zero duplication).
- Built unified map-ready dataset `research/datasets/landmarks/`: `landmarks.json` and `landmarks.geojson` covering 21 iconic Davis Islands landmarks (14 standing, 4 transformed, 3 demolished lost landmarks; 10 `hero_featured` pins distributed north-to-south for the homepage hero map) and `landmarks-media.csv` with 43 HTTP-200 verified credited photos (HCPLC Burgert Brothers IIIF + Wikimedia Commons).
- Key verified findings: confirmed Merry Makers Club stands at 124 Danube Ave (1925–1926, land donated by D.P. Davis, still operating); confirmed original D.P. Davis Properties Administration Building (1924–1925, hist. 32 Davis Blvd) still stands at 30 Davis Blvd as Seaborn Day School; consolidated Davis Islands Coliseum (opened Dec 15, 1925, 40,000 sq ft, $450,000 stock issue, 1932 Beecroft studio, 1936 roller rink, 36-lane bowling alley, burned Jan 26, 1967); documented Davis Islands Country Club (Dec 1926, Martin L. Hampton, retractable dance-floor roof, demolished 1966) and A.W. Tillinghast's 9-hole, 3,060-yard golf course (opened Dec 31, 1928, closed mid-1950s); documented NRHP listings for Palace of Florence (`#89000969`, Athos Menaboni / M. Leo Elliott), Palmerin Hotel (`#89000970`, local landmark 1990), and Spanish Apartments (`#89000968`), plus Hotel Mirasol ($750,000, 1926, never listed) and demolished Venetian Apartments (1925–1965); updated Roy Jenkins Pool through its July 9, 2025 post-Hurricane Helene reopening.
- Authored principal-designer Opus prompt at `research/reports/prompts/claude-interactive-landmarks.md`.

## 2026-12-17 (America/New_York): Village photo batch 92xx, research/village-photos-92xx

Seb's ask (17 Dec 2026, t111u): real photos through time for every Village building and business, in date order, a main photo on every building, photos inside each business card, address-plus-name titles. Update t112u: don't be too strict on reuse rights; credit everyone.

### Done
- Built research/datasets/village-media/: a media index for all 18 buildings (278 gallery entries: 31 open photos, 27 credited links, 94 Street View panoramas, 126 aerial-lot readings; a photo seen from more than one building counts once per building), display titles, and a Street View main-photo table. Builder: tools/media/build_village_media_index.py. All 27 open image URLs returned HTTP 200 (--check-urls).
- New topic catalog research/media/catalog/: src-9201 to src-9205, ast-9201 to ast-9228, clm-9201 to clm-9206.
- Found a 24 June 1941 Burgert photo of the Bay Isle Building (HCPLC 20395, catalogued only as "Office building on Davis Islands"). Identified by facade match with the 1952 views and corroborated by an Old Tampa Photos caption (clm-9201). Public domain.
- Found 13 USF Gandy photos (about 1973, CC BY 3.0) of a canopy collapse and a car collision at the 219-241 row, which USF calls the "Boulevard Shopping Center" (clm-9202). They show the pre-2008 canopy, a "Bicycle Shop" sign before Rogut's 1976 record (clm-9203) and a new name, Sea Swank Women's Apparel (clm-9204).
- Found two USF Gandy photos of a 1970s street flood at E Davis Blvd and Biscayne Ave (gandy/52 and gandy/241, CC BY 3.0, rights checked by OAI). They show the Bay Isle corner, 234-236 and the 232 row: the earliest photo found of 234-236 (clm-9206).
- Added four more Bobby Smith interiors of Miyako South, 1974 (link only; diners not named), the Pharmacy after the 19 Jan 1977 snow and a 1970s street flood (Gandy via Old Tampa Photos), the late-1960s hardware interior, Chip Weiner's 2020 Fountain Square and 2023 304 views (link only), and three dated web photos: Oggi patio (2022), Estela's dining room (2010), Yeoman's bar room (2010).
- Checked HCPA ParcelData for all 18 parcels: no county building photos; HCPA's street picture is Google Street View (clm-9205).
- Queried the Street View metadata API at every building centroid and address (36 calls, metadata only, no images).

### Searched without new Village photos
- HCPLC CONTENTdm: 761 records across 7 photo collections for Davis Boulevard, Davis Blvd, Davis Island(s), Bay Isle, East Davis. Only HCPLC 20395 was new for the Village.
- Wikimedia Commons: category Davis Islands (Tampa) and a 400 m geosearch around the Village. Nothing in the Village.
- Library of Congress: 4 hits, none in the Village. Florida Memory: search pages returned 403/404 to fetches; web search found no Village items.
- USF OAI: Bobby Smith and Hampton Dunn postcards sets read; the Gandy commercial set was read to about 11,000 records (15 Davis hits, not yet reviewed) and stopped; the gandy set was searched by web search only.

### Method notes
- Photos tied to a business only where research links them. Street views get era_occupancy_ids (on record on that date), kept apart from occupancy_ids (shown).
- Street View headings are computed to footprint centroids, not checked by eye.

## 2026-12-17 (America/New_York): Build-out batch 72xx, research/timeline-72xx

Seb's ask (17 Dec 2026): go ahead with the next research batch: 1976, 1984 and 1995 snapshots, the 1938-39 north half by eye, the ast-0058 link and the story sources. Ids in the 72xx block.

### Done
- Decoded FDOT HIL1774-07-20, HIL3112-06-18 and HIL4316-06-21 at half resolution, set a first transform by SIFT against the warped 1982 frame, then registered each to City centerlines (44, 35 and 46 control points; leave-one-out RMS 1.74, 2.03 and 1.68 m).
- Read all 2,126 parcels for each year. 526 parcel-year readings by eye: random and low-score samples to train one model per year, then every model vacant call, every built-to-vacant change between snapshots, and a 28-parcel random held-out check per year.
- 1976: 132 parcels read by eye to train (76 built). Leave-one-out agreement 88%; 94% on the 87% of parcels with a confident score.
- 1984: 114 read (90 built). Leave-one-out 86%; 96% on the 82% with a confident score.
- 1995: 108 read (90 built). Leave-one-out 93%; 95% on the 94% with a confident score.
- Held-out check: the model and the eye agreed on all 28 parcels in each year, but all 28 were built, so this tests built calls only.
- 1938-39: reviewed all 145 unclear parcels in bands A and B. 10 built, 29 vacant, 106 still unclear.
- ast-0058: URL corrected to gandy_street/1983 (title checked on the page).
- Story sources src-8211 to src-8216 and src-8263 were already catalogued in stories/catalog with claims. I did not copy them as new 72xx sources, which would duplicate records. Instead the main record now points to them: evt-0024 gains their claims and sources, new evt-7201 (Majestic sails, 9 Oct 1926) and evt-7202 (Berengaria arrives, 29 Oct 1926), and per-0001 and clm-0083 cross-reference cfl-8211.

### Findings
1. By January 1976 the island was close to full: 1,870 to 1,928 of 1,986 parcels built. Between 1965 and 1976 about 215 parcels changed from vacant or unclear to built.
2. The built count dips on the 1982 frame (cfl-7201); this is mostly a softer image, not demolition.
3. Seven parcels read built in 1965 are vacant in 1976 by eye: demolitions or 1965 misreads.

### Not done
- FDOT 1973, 1975, 1980, 1987 and 1991 frames are not counted.
- No FDOT image was committed or uploaded (A5201 open).

## 2026-12-16 and 17 (America/New_York): Lot-by-lot build-out, research/lot-buildout

Seb's ask: count the island lot by lot from the aerials, and use the FDOT downloads for the 1960s-1990s gap. Ids in the 52xx block (ADR-5201). Stacks on PR #10 (timeline imagery).

### Done
- Georeferenced seven images to the City centerlines by automatic intersection matching:

| Image | Control points | RMS (m) | Leave-one-out RMS (m) | Note |
| --- | --- | --- | --- | --- |
| BQF-4T-64 (1957-03-23) | 33 | 1.79 | 2.11 | Second-order polynomial gave LOO 2.12 m, no better, so the homography is kept. |
| BQF-4T-63 (1957-03-23) | 29 | 1.59 | 1.89 | Second-order polynomial gave LOO 1.74 m, no better, so the homography is kept. |
| BQF-4T-65 (1957-03-23) | 15 | 1.19 | 1.78 | Second-order polynomial gave LOO 1.70 m, no better, so the homography is kept. |
| County 1938-39 mosaic (ImageServer export, 0.75 m) | 29 | 1.77 | 2.08 | Second-order polynomial gave LOO 2.15 m, no better, so the homography is kept. |
| BQF-1-20 (1938-11-21) | 199 | 0.53 | n/a | Error relative to the mosaic; add the mosaic error (LOO 2.1 m). North end only. |
| Flight 182 frame 52 (1982-01-12) | 53 | 1.93 | 2.11 | Second-order polynomial gave LOO 2.03 m, no better, so the homography is kept. |
| FDOT PD-277-6-18 (1965-10-27) | 38 | 1.73 | 1.9 | Second-order polynomial gave LOO 1.98 m, no better, so the homography is kept. |

- Read every parcel as built, vacant or unclear in 1938-39, 1957, 1965 and 1982. 327 parcel-year readings were made by eye from chip sheets and used to train and check one small model per year.
- 1938: 88 parcels read by eye (35 built). Leave-one-out agreement 69%; 87% on the 59% of parcels with a confident score.
- 1957: 77 parcels read by eye (60 built). Leave-one-out agreement 82%; 90% on the 81% of parcels with a confident score.
- 1965: 45 parcels read by eye (39 built). Leave-one-out agreement 87%; 93% on the 91% of parcels with a confident score.
- 1982: 46 parcels read by eye (42 built). Leave-one-out agreement 93%; 95% on the 96% of parcels with a confident score.
- Decoded the 98 pre-2000 FDOT frames with the free MrSID Decode SDK, read the flight dates from the frame margins, tested island coverage automatically, and catalogued all 98 (ast-5201 to ast-5298). Counted 1965 from frame PD-277-6-18.
- Read the 1982 frame margin: 12 January 1982 (clm-5205).
- Computed sun geometry for the 1938 frame (clm-5215). Shadow heights not measured (see gaps).
- Uploaded three georeferenced public-domain images to R2 (timeline/buildout/), verified by size and sha256.

### Results
| Snapshot | Band | Parcels | Built | Vacant | Unclear | Built share (min to max) |
| --- | --- | --- | --- | --- | --- | --- |
| snap-1938-39 | A North end | 176 | 46 | 68 | 62 | 26.1% to 61.4% |
| snap-1938-39 | B North-central | 396 | 58 | 255 | 83 | 14.6% to 35.6% |
| snap-1938-39 | C Central incl. Village | 655 | 82 | 408 | 165 | 12.5% to 37.7% |
| snap-1938-39 | D South-central | 494 | 54 | 292 | 148 | 10.9% to 40.9% |
| snap-1938-39 | E South | 264 | 36 | 120 | 108 | 13.6% to 54.5% |
| snap-1938-39 | all Whole island | 1986 | 276 | 1143 | 567 | 13.9% to 42.4% |
| snap-1957 | A North end | 176 | 139 | 5 | 32 | 79.0% to 97.2% |
| snap-1957 | B North-central | 396 | 261 | 54 | 81 | 65.9% to 86.4% |
| snap-1957 | C Central incl. Village | 655 | 362 | 133 | 160 | 55.3% to 79.7% |
| snap-1957 | D South-central | 494 | 360 | 65 | 69 | 72.9% to 86.8% |
| snap-1957 | E South | 264 | 189 | 25 | 50 | 71.6% to 90.5% |
| snap-1957 | all Whole island | 1986 | 1311 | 282 | 393 | 66.0% to 85.8% |
| snap-1965 | A North end | 176 | 145 | 5 | 26 | 82.4% to 97.2% |
| snap-1965 | B North-central | 396 | 306 | 39 | 51 | 77.3% to 90.2% |
| snap-1965 | C Central incl. Village | 655 | 528 | 53 | 74 | 80.6% to 91.9% |
| snap-1965 | D South-central | 494 | 460 | 13 | 21 | 93.1% to 97.4% |
| snap-1965 | E South | 264 | 239 | 13 | 12 | 90.5% to 95.1% |
| snap-1965 | all Whole island | 1986 | 1678 | 123 | 185 | 84.5% to 93.8% |
| snap-1981-82 | A North end | 176 | 146 | 3 | 27 | 83.0% to 98.3% |
| snap-1981-82 | B North-central | 396 | 331 | 20 | 45 | 83.6% to 94.9% |
| snap-1981-82 | C Central incl. Village | 655 | 616 | 4 | 35 | 94.0% to 99.4% |
| snap-1981-82 | D South-central | 494 | 482 | 1 | 11 | 97.6% to 99.8% |
| snap-1981-82 | E South | 264 | 255 | 1 | 8 | 96.6% to 99.6% |
| snap-1981-82 | all Whole island | 1986 | 1830 | 29 | 127 | 92.1% to 98.5% |

### Not done
- Shadow heights; FDOT 1973-1995 counts; footprint shapes. See gaps and next-assignment.

## 2026-12-16 (America/New_York): Timeline imagery, research/timeline-imagery

Seb's question: are there enough images for an AI builder to show the island year by year, building by building, from the Grassy Islands to today? Then: be creative about the 1940s-1990s gap. Ids in the 42xx block (ADR-4201).

### Examined

- UF Digital Collections: METS for all 30 Hillsborough aerial volumes (2,066 frames). JP2 masters viewed for 1938 BQF-1-20, 1948 index sheet 3, 1957 BQF-4T-63/64/65, 1968 index sheets 1-5, 1982 flight 182 frame 52, 1990 frames.
- USGS Historical Topographic Map Collection: Tampa quads 1944, 1947 (two), 1956, 1956 PR 1969, 1956 PR 1981 (two), 1995. Imprints read.
- HCPLC Burgert: 67 hits for aerial searches, 52 new records catalogued with rights.
- USF Graber and Gandy aerials; Sanborn 1931 Vol. 4 key map and sheets 805, 808-810 (UF METS route); NOAA FL1952A and FL1945B records and 12 T-sheet report covers; FDOT county aerial list; NETR prices; USGS EROS collection pages.
- Rodney Kite-Powell II, "The Continued Evolution of Davis Islands, 1931-1961" (Sunland Tribune vol. 27), read in full.
- Web searches for postcards, newsreels, FAA, Corps permits, directories, Florida Memory.

### Main findings

1. Kite-Powell counted structures in the Tampa city directories: 115 in 1931, 203 in 1941, housing inventory 861 in 1956, 1,375 homes and 61 apartment buildings in 1961. Only 789 buildings standing today were built by 1961 (HCPA), so many early buildings are gone or misdated.
2. The 1931 Sanborn covers only the north third of the island. The Village blocks were nearly empty; a fireproof arcade on the SE corner of Davis Blvd and Biscayne was drawn "From Plans" and was probably never built.
3. The best mid-century vertical is USDA BQF-4T, 23 March 1957 (three overlapping frames, whole island, public domain).
4. The 1968 USDA county flight skipped South Tampa. UF digitized almost no urban Tampa frames. The 1960s-1990s gap can only be closed with FDOT APLUS or USGS EarthExplorer frames, both needing a sign-in.
5. The 1938 airport terminal was replaced in the 1960s (two secondary sources).

### Blocked or not done

- R2 upload: first recorded as blocked because the bot did not know the endpoint. The endpoint was already set up; on 2026-12-16 all 13 crops were confirmed in R2 under timeline/derived/ and verified by HEAD, size and sha256 (storage/r2-manifest.json).
- EarthExplorer, FDOT APLUS: sign-ins not approved.
- No lot counts, shadow heights or directory pages yet.

## 2026-12-16 late evening (America/New_York): East Davis streetscape as built today, research/village-frontage-signage

Why: Seb found the 3D Village model too far from the real street (buildings standing apart, no signs, no real trees, lights or colours).

Done:
- Wall pairs: 14 neighbouring pairs checked against 2025 lidar roof returns, HCPA lot lines and Street View. 9 touch, 4 have real gaps, 1 unclear (215/219). The City footprint gaps of 0.4 to 2.6 m are drawing artefacts for the touching pairs.
- Street View Static API: 158 image requests (budget 500). Images viewed, none committed.
- Signs: 42 read, 18 fully legible, 21 partial.
- Frontage: 43 of 45 units with an image-based description.
- Trees: 87 (lidar crowns within 20 m of the centreline plus City inventory points). City inventory has only 6 points in the corridor.
- Lights: 13 poles (4 seen in imagery). City light layers empty here.
- Colours and materials for 18 buildings; 31 street furniture rows; City parking, sidewalk, tree and light layers queried.
- New: ADR-6201, sources src-6201, src-6202, src-6204 to src-6206, conflicts cfl-6201 to cfl-6208, handoff-village-frontage.md and prompts/claude-village-frontage.md.

Findings that change the record: the bld-0026 arcade (219-245) was reroofed from red clay tile to dark metal tile and refaced between 2022-04 and 2025-12 (cfl-6204). The streetlight in front of 230 changed from a grey davit pole to a black decorative pole in the same window. New present-day tenants not in the records: Grecian Island Restaurant, DI Pilates, L'Atelier, T&L Nails, Duckweed Urban Grocery, Davis Islands Pharmacy (sign).

## 2026-12-16 (America/New_York): Village architecture, research/village-architecture

Seb's redirect (16 Dec 2026): reconstruction evidence for every Village building, and today's look never carried back. Ids in the 3201 block (ADR-3201).

### Examined

- City of Tampa GIS: BuildingFootprint, AddressPointsInfo, RoadsCenterlineInfo, PermitsAll, one- and two-foot contours (src-3201 to src-3203, src-3214, src-3215).
- USGS lidar: 2007 Hillsborough County (Entwine copy on AWS, src-3204) and 2025 Hillsborough-Pinellas B24 tiles 471502 and 471503 (src-3205, about 1.7 GB downloaded to the work dir, not committed).
- Hillsborough County 1938-39 USDA mosaic (src-3206) and county orthos 2013-2023 (src-3207, metadata only).
- HCPA ParcelData for 18 Village folios: characteristics, sketch sub-areas, extra features, 85 permits (src-3216). Owner, mailing and sales fields dropped.
- Google Street View metadata endpoint, 90 queries (src-0098). No images saved.
- Index pages for UF aerials, FDOT APLUS, EarthExplorer, City Archives, USF blueprints and the Florida Master Site File (src-3208 to src-3213).

### Tried and failed (not worked around)

- Overpass (OSM) footprints: broken pipe. Used the City layer.
- USF ArchivesSpace objects 177070, 218462, 192953: HTTP 403 to the fetcher.
- No 2025 lidar copy in Entwine format on AWS; downloaded the LAZ tiles from rockyweb with ranged requests.
- 2007 lidar GPS time is week seconds, so the flight date cannot be recovered.

### Result

16 sources, 148 claims, 60 assets, 31 events, 40 units, 65 building states, 3 conflicts. See reports/architecture-summary.md.


## 2026-12-16 (America/New_York): D. P. Davis sales and the "auction", research/dp-davis-auction

Built in parallel with research/storms (1201 block) and the Village branch, using the 2201 block (ADR-0010). Rebased onto main after PRs #5 and #6 merged.

### Examined

- Covington (src-0001), Meyer (src-0002), Kite-Powell 2001 and 2003-04 (src-0003, src-0004) for every sale passage, with their Tribune citations.
- Kite-Powell's 2003 thesis (src-2201), chapters 1-6. The fetched text stopped before chapters 7-8.
- NRHP MPDF (src-0011); Hurst v. D. P. Davis Properties, 69 F.2d 333 (src-2209); 16 U.S.C. 430y (src-2210).
- Suniland, Oct 1924 to Feb 1925, on Internet Archive (src-2203 to src-2206).
- HCPLC Burgert collection through CONTENTdm (12 sales items cataloged, 5 viewed and copied) and USF Burgert pages (src-2207, src-2208).
- dicivic.org, oldtampaphotos, TampaPix, St. Augustine Record (src-0009, src-0040, src-2202, src-2211, src-2212, src-2214, src-2215).
- HCPA parcels layer: 1,664 Davis Islands parcels queried for lot and block matches (no owner field).

### Tried and failed (not worked around)

- Chronicling America and loc.gov: 403 or timeouts. Newspapers.com: timeouts (paid anyway).
- USF Digital Commons PDF downloads: 403 bot check to scripted fetches.
- Florida Memory item pages: item URLs not obtainable; search URL cataloged.

### Main findings

1. No auction by Davis. Fixed prices, first come first served, two lots a buyer (clm-2201).
2. First sale Sat 4 Oct 1924: 300 lots (or 306, cfl-2201) in about three hours for $1,683,582 (clm-2230 to clm-2232).
3. Bay Circle, 13 Oct 1924: $1,028,200, 41 lots left. With Hyde Park, $2,711,782, which explains the NRHP's $2,711,000 (cfl-0009).
4. The sales office was a remodel of the Drawdy grocery building, proved by a Burgert photograph of 6 Aug 1924 (cfl-2210).
5. No sale-day photograph found (clm-2275).
6. The one real auction: City of Tampa, 10-11 Aug 1954, 56 of 73 lots for $173,440 (clm-2273).

## 2026-12-16 (America/New_York): Seb's decisions and community submissions spec, PR #6

- Seb approved merging PR #5 and PR #6 on 2026-12-16 and is handling both merges himself at github.com/Belfiore/thedavisislandsproject.com. The research bot does not merge.
- cfl-0040 resolved on Seb's confirmation that the recalled bowling alley is the same event as the 1967 Coliseum Bowling demolition. Checked the documented record: the Coliseum burned on 26 January 1967 (Kite-Powell via dicivic.org; Old Tampa Photos), and the remains were demolished afterwards. So the recollection's 'burned' detail is supported, not unsupported. Seb's confirmation is recorded as an owner judgment (interpretation).
- ast-0057 link corrected from USF gandy_street/2053 (a different item) to gandy_street/1054, checked by page title. PR #5 reported the same link error.
- Wrote the community submissions spec: ADR-0009, schema research/schemas/community-submission.schema.json, three fake examples, oral history template, and the Codex handoff. No website code written.

## 2026-12-16 (America/New_York): batch 5, browser pass results added to PR #6

Researcher: Hattie the Historian (research bot). Branch research/pre2016-village.

### Examined

- Sunbiz detail pages for 12 entities and one trademark, read by the parent's browser pass and passed on as transcriptions. This bot did not open Sunbiz itself. Treated as primary filing records.
- Seven Raised on Davis Island posts, read by the parent's browser pass and summarized.
- Old Tampa Photos pharmacy page, re-read by this bot for its photo list (7 photos catalogued link-only).
- Old Tampa Photos supermarket page, re-read for the Pete's move question: no mention of a move.
- HCPA parcel baseline: 421 E Davis Blvd is a single-family house, built 1945.
- Searched the web for the obituary quoted in a group comment ('owner of the Davis Island Pharmacy from 1949 until his retirement in 1986'): not found on free sources.

### Blocked

- Reddit: still 403 (network security); old.reddit asks for a login. Recorded as blocked.
- Sunbiz: reachable in a normal browser with no check. Only automated fetches were blocked.

### Findings

See CHANGELOG and the PR description.

## 2026-12-16 (America/New_York): batch 4, research/pre2016-village

Researcher: Hattie the Historian (research bot). Branch research/pre2016-village from main at 3f2a0aa.

### Examined (actually read or queried)

- FDIC BankFind API: institution, location and branch-history endpoints for ZIP 33606 and 'Davis' names. Read in full for UNINUM 15268 (337) and 453348 (202).
- HCPA ParcelData service for 19 Village parcels: sales history and permit lists. Owner and grantor names were read but not recorded.
- City of Tampa Business Tax Receipt web app: 60 current receipts on E Davis Blvd (current fiscal year only). Names of people not recorded.
- Accela Citizen Access global search for 337 E Davis Blvd (code cases 2022-2026, list only).
- City council agenda backup AB2-25-0000011 and AB2-25-0000012 (public comment on 2025 alcohol petitions; used only for facts about premises).
- Wayback: 945 dicivic.org URLs listed; DICA minutes 2010-2015 read for business names; M.J.'s Ventures 2001 Yeoman's site; floridahistory.org tour captures 2010, 2015, 2016 and 2019 compared with the live page.
- Old Tampa Photos pages for the hardware store, the pharmacy, the Bay Isle building and the supermarket.
- Creative Loafing listings 2001, 2003, 2008-2011; UT Journal 2023; That's So Tampa 2024.
- OpenCorporates restatements of Sunbiz filings found through web search (28 entity pages with E Davis Blvd registered addresses).
- USF Digital Collections record for the Bobby Smith photo of Miyako South (1974).
- Facebook group 'Raised on Davis Island' (public): three posts read by the parent's browser session and passed to me.
- Google Maps listing for Buchette (via the parent's browser) and Street View 2025-12 panorama JKNChkv_LuhT9L83m6NSnA (viewed, not saved).

### Tried and failed

- Sunbiz: HTTP 403 Cloudflare check. Used the OpenCorporates restatement instead, classed unverified_assertion.
- AddressHistory: bot check for every address except 236.
- Reddit: HTTP 403. Instagram and Facebook beyond the one public group: login needed.
- Wayback CDX for floridahistory.org after 2019: request failed once; not retried.

### Findings

See the PR description and CHANGELOG. Main ones: the 337 bank chain 1975-2021 and its conversion; the 202 bank chain from 2005; Yeoman's at 236 by 2001; the hardware chain 1954-2004; permits that place Soobak at 218; the Buchette window stays in the Bay Isle facade with Oggi as operator.

## 2026-12-16 (America/New_York): storms path, research/storms

Researcher: Hattie the Historian (research bot). Branch research/storms, cut from main at 3f2a0aa, built in parallel with research/pre2016-village (separate id block, ADR-1201).

### Examined (actually read or queried)

- NOAA CO-OPS verified 6-minute water levels and predictions for Helene, Milton, Debby, Idalia and Ian at East Bay, Old Port Tampa, St. Petersburg, Port Manatee and Clearwater Beach; monthly highest and lowest for full records incl. McKay Bay Entrance; datums and NWS flood levels.
- NHC TCRs for Helene, Milton, Debby, Idalia, Ian (full text). HURDAT2 through 2025 (22 storms parsed).
- NWS Tampa Bay PSH water level tables for Helene and Milton; NWS 1921 page; NWS 1950 Easy summary.
- USGS STN high-water marks for five events (none near the island).
- USGS 3DEP 1 m DEM, two tiles (January 2025 lidar), processed to a 2 m flood-threshold raster.
- HCPA ParcelData for all 2,126 parcels (6,311 permit rows). Owner and sales fields dropped on download.
- City of Tampa active permit layers (168 records in the island box).
- OpenFEMA NFIP claims (zip 33606, 2017 on) and policies in force 2024-09-26 (tract 54.01). TIGERweb tracts and block groups.
- Florida PSC outage PDFs (77) for Helene and Milton.
- City Vulnerability Assessment (2025); City recovery look-back (2025-10); Tampa Electric releases (2024-09-27, 2024-10-16); HCAA releases (2024-10-01, 2024-12-06); AIN; Bay News 9 (three stories); WTSP (four); FOX 13 (two); WUSF; Axios; FEMA TGH case study; Florida Politics; LA Times 1985; weather.com 2017.

### Findings

- Helene: storm surge, not rain. East Bay peaked at 8.05 ft NAVD88 (7.20 ft above MHHW) at 00:42 EDT 27 Sep. Modeled: 97% of island land under water at the peak, median depth about 1.9 ft above ground (estimate).
- 185 parcels got full-demolition permits from Helene to 16 Dec 2026, against about 60 expected; about 125 storm-attributable (estimate, range 103-152).
- NFIP paid 130.7 million USD on 889 Davis Islands claims for Helene; Milton 152,011 USD.
- Milton drained the bay (East Bay -4.78 ft NAVD88 at 22:12 EDT 9 Oct) and hit with wind and rain; Hillsborough TECO outages peaked at 75.6%.
- The brief's gauge ids were off: 8726607 is Old Port Tampa and 8726667 is McKay Bay Entrance (closed 2020). East Bay 8726674 is the nearest working gauge.

### Blocked

- WFLA (403), AOML (403), Washington Post (paywall), Sunland Tribune PDFs via curl (bot check; earlier copies used).
- OpenFEMA FimaNfipClaims v2 retired; v3 used.

## 2026-12-16 (America/New_York): batch 3 completion, same branch

Researcher: Hattie the Historian (research bot). Branch research/village-index, PR #4.

### Examined (actually read or queried)

- Street View: 32 Village panoramas from 2007-11 to 2025-12 reviewed storefront by storefront at headings 76 and 256, with zooms on signs. Signage written to signage_noted in the pano index. Imagery viewed only, never saved to the repo.
- Wayback CDX API with curl (it works now): about 40 business domains. First and last captures read for content where it mattered.
- X full-archive search (read only) for Yeoman's, kebab, shawarma, gyro, Buchette and Oggi.
- Article and business-site lead images: 12 viewed at thumbnail size to check subject; 8 catalogued as link-only assets.
- dicivic.org Wayback captures listed (792 URLs). The 2014-2015 pages carry injected spam text; the Village & Main Street Project page (2015) and board minutes 2010-2014 are leads, not yet read for business names.
- HCPLC CONTENTdm and Wikimedia Commons searched again for Village storefront photos: nothing new beyond what was catalogued.

### Findings

- Yeoman's Road Pub was at 236 E Davis Blvd from about 2004 (estimate, 'ten years' at the final open mic of 2014-12-24) until early 2015 (site captured 2015-02-15: 'has shut it's doors on Davis Islands'). It moved downtown as Yeoman's Cask & Lion. Street View 2010-10 shows its chalkboard with the address. This is the main pre-Oggi tenant of 234-236.
- Rick's Italian Cafe was at 214 E Davis Blvd (site 2004-01 to 2014-01). 214 is where DI Coffee Bar is now.
- Estela's Mexican Restaurant was at 209 E Davis Blvd by 1996-12-19 (its own site).
- 220 East: its 2010 site says 'ten years' (about 2000). The 2018 Times says 'more than two decades'. New conflict cfl-0031.
- Davis Island Cleaners shows on a storefront about 216 in 2018-05. Old Tampa Photos puts it in the Bay Isle Building. New conflict cfl-0032; kept as two occupancies.
- The Buchette window sits in the Bay Isle Building's north arch (Street View 2025-12 and That's So Tampa, interpretation), not in 234-236. Unit unt-0007 now points to bld-0005.
- Oggi's roundel sign on the two-story building between Bay Isle and the pharmacy supports 234-236 for the restaurant (cfl-0023).
- Kebab stand: still no source. See cfl-0030.
- A USPS 'Post Office' counter at the pharmacy shows in 2015-09 and 2022-04.

### Method change

- Timeline and by-building rows now carry start_evidence_class and end_evidence_class. Row evidence_class is the weaker of the two. Before, it was the strongest presence observation, which overstated rows such as the pharmacy (now corroborated_fact, from the 1949 opening claim) and Thai Island (now unverified_assertion, from its own site's 2003 date). ADR-0007 amended.
- Photo coverage now separates dated archival or Street View photos from link-only article images.

### Counts after this run

- Catalog: 137 sources, 181 claims, 92 assets, 68 businesses, 62 occupancies, 7 units, 35 buildings. 32 conflicts.
- Timeline rows: 57; 35 start before 2016.
- Photo coverage of 63 business records: 25 with a dated archival or Street View photo, 4 with a link-only article image, 34 with none (was 8 with, 52 without, of 60).

## 2026-12-15 (America/New_York): batch 3, Village storefront index, parcel baseline, Merry Makers

Researcher: Hattie the Historian (research bot). Branch research/village-index.

### Examined (actually read or queried)

- HCPA parcels layer (ArcGIS REST, HC_Parcels FeatureServer 0): 3,540 features in a bounding box, 2,126 inside the City of Tampa Davis Islands neighborhood polygon. Owner names dropped.
- Florida DBPR Division of Hotels and Restaurants public files: District 3 food inspection files FY2016-17 to FY2020-21 (CSV) and statewide FY2021-22 to FY2025-26 (XLSX), current-year file, new license and change of ownership files. Every Hillsborough row on East Davis Blvd 33606.
- USF Digital Commons OAI-PMH, gandy_street set: 38 records naming Davis Islands. 11 Village items catalogued.
- HCPLC CONTENTdm: 5 Burgert Merry Makers Club photos (1926-1939).
- Google Street View metadata: per-address and grid queries; 65 unique panoramas listed (2007-11 to 2025-12). Images viewed for signage only, not saved to the repo.
- X full-archive search (read only) for about 30 business names. Post URL, handle and date kept as sources.
- Web pages: Old Tampa Photos (pharmacy, Bay Isle, supermarket), dicivic.org 1950s article, floridahistory.org tour, pharmacy site and ABC Action News, Thai Island site, Islands Pizza site, Oggi site, Neighborhood News 2017, South Tampa Patch (2012, 2013), Creative Loafing (2022, 2023), That's So Tampa (2023, 2024), TBAYtoday 2024, Hoodline 2019, Carlos Eats 2012, Dive In Tampa Bay 2010, Reddit r/tampa (Rick's), Anne Bromberg blog 2026, commerceflorida.com (Tate Brothers corporation).

### Blocked (not worked around)

- search.sunbiz.org and opengovus.com: HTTP 403 bot checks. Needs a browser pass.
- Wayback CDX through the fetch tool failed. Not retried by other means.
- Yelp, Google, TripAdvisor review pages, Instagram and Facebook: not reachable without a browser or login. No review-date bounds were taken.

### Findings

- Merry Makers Club: 124 Danube Ave, standing, HCPA DBA "MERRY MAKERS CLUB", DOR 7700 (clubs and lodges). Burgert photographed it as newly constructed on 10 Jun 1926. Still a venue in 2013-2017 posts. Now on the map as bld-0035 with a parcel centroid.
- The Village has 17 commercial parcels from 201 to 340 E Davis Blvd. HCPA year built runs from 1925 (Bay Isle) to 1996 (7-Eleven). Most are 1950s.
- 51 occupancy rows in the timeline export across 16 buildings.
- Tate Brothers Pizza was at 233-235 E Davis Blvd (corporation 1993, check-ins 2010), got a notice to vacate in Jan 2011 (St. Petersburg Times headline). Islands Pizza has been at 235 since 2012. The "300" address in listings is unconfirmed.
- 218 E Davis Blvd turned over five times from 2016 to 2021 under one license (Tasty Roots, Amuni, Giuseppe's, Oggi Pizzeria & Market).
- 241 E Davis Blvd: Zigi Cafe, Pascal's, Bayou Bodega, Spartaco's Kitchen, 2016-2026, one license.
- No source names the kebab stand Seb remembers.

### Counts after this batch

{"sources": 116, "claims": 177, "assets": 73, "places": 16, "buildings": 35, "events": 32, "people": 21, "organizations": 16, "commercial-units": 7, "businesses": 65, "occupancies": 56}; conflicts 30.

## 2026-12-15 (America/New_York): initial foundation, charter section 40 phases A to C

Researcher: Hattie the Historian (research bot). Branch research/initial-foundation.

Read the full charter (2,425 lines, 47 sections). Read the repo docs (README, RESEARCH.md, DATA_MODEL.md, DATA_SOURCES.md, DECISIONS.md, PROGRESS.md, ROADMAP.md, db/migrations/001_archive.sql, src/content/records.ts and stories.ts, public/atlas.json). Existing pool research (DATA_SOURCES.md R01) was left alone.

### Examined (text or image actually read)

- Covington, Sunland Tribune vol. 4: https://digitalcommons.usf.edu/sunlandtribune/vol4/iss1/5
- Meyer, Sunland Tribune vol. 18: https://digitalcommons.usf.edu/sunlandtribune/vol18/iss1/8
- Kite-Powell, Sunland Tribune vol. 25: https://digitalcommons.usf.edu/sunlandtribune/vol25/iss1/11
- Kite-Powell, Sunland Tribune vol. 27: https://digitalcommons.usf.edu/sunlandtribune/vol27/iss1/9
- Kite-Powell, five dicivic.org articles (URLs in catalog/sources.json src-0005 to src-0009)
- Tampa Bay History Center blog, 4 Feb 2024 (src-0010)
- NRHP MPDF 64500118 (full PDF, via curl; webFetch timed out)
- NRHP registration 89000971, Bay Isle Commercial Building: https://npgallery.nps.gov/GetAsset/5deebfe3-7d6f-4883-b5cc-d78e8fe000f7/
- State ex rel. Buford v. City of Tampa, 88 Fla. 196 (1924)
- Hurst v. D. P. Davis Properties, 69 F.2d 333 (5th Cir. 1934)
- City of Tampa v. Hickey, 502 So. 2d 1254 (Fla. 2d DCA 1986) (CourtListener timed out; read a mirror copy)
- USGS DS 727 T177 GeoTIFF and metadata; USGS 1921 Tampa quad GeoTIFF and metadata
- BLM CadNSDI section layer (queried by bounding box)
- HCPLC Burgert metadata and previews for 19 items (CONTENTdm singleitem API); USF burgert/23, 52, 138; USF gandy_aerials/313, 314
- Knetsch 2008 (partial); City of Tampa neighborhood page

### Identified, not examined

G. F. Young 1927 map (765 MB scans); N. M. Black 1887 chart; Life on Davis Islands 1927; USF thesis etd/1409; Celi 1757 journal; permit ledgers; plat books; Tribune issues; 1931 Sanborn (UFDC viewer needs JavaScript, fetch got no sheet list).

### Produced

33 sources, 97 claims, 29 assets, 16 places, 13 buildings and structures, 28 events, 21 people, 16 organizations, 4 traced island outlines, 9 PLSS reference sections, 1 structured legal description, 18 conflicts.

### Problems

webFetch timeouts on NPGallery and CourtListener; the sandbox session restarted twice (saved files survived). Repo-local git identity set to "Hattie the Historian (research bot)" with a .invalid address so commits are not attributed to Seb's email.

## 2026-12-15 evening (America/New_York): batch 2, Phase D atlas and first commercial records

Researcher: Hattie the Historian (research bot). Branch research/phase-d-atlas-commercial, stacked on research/initial-foundation (PR #1 not merged).

Read the full charter again (47 sections) and every file in reports/ and decisions/ first.

### Examined

- HCPLC Burgert collection (src-0020) through the CONTENTdm query API: "davis islands" (659 records), "bay isle", "davis boulevard" (133), "east davis boulevard", "mirasol" (54), "palace of florence", "palmerin" (15), "davis arms" (1). Item records for about 25 items. 700 px scans viewed for 17 items (Bay Isle, Mirasol, Palmerin, Davis Arms site, six aerials).
- NRHP 89000971 text (already on the box) for Bay Isle units and offices.
- USF fl_maps_local/21 landing page and its 400 x 258 px preview. Georeferenced (see geography/georeferencing/young-1927/).
- Repo public/atlas.json OSM land polygons (modern reference).
- Library of Congress Sanborn catalog API for Tampa (1931 and 1951 volumes not online).

### Tried and failed (not worked around)

- USF master scans for the 1927 Young map (765.6 MB) and the 1887 chart (1.2 MB): HTTP 403 with a Cloudflare JavaScript check, twice each.
- UFDC AA00041226 (1931 Sanborn): JavaScript app shell only; manifest and citation paths give the same shell; the old ufdc host gives HTTP 500.
- NOAA Historical Map & Chart Collection: catalog runs in JavaScript; guessed file ids returned empty pages. No chart id found.
- HathiTrust full-text search: Cloudflare check.
- Overpass API: busy or 406; used the repo's own OSM snapshot instead.
- Chronicling America search for "Davis Islands": 404 on the old API path and a timeout on the new one.

### Main findings

1. The Davis Arms Hotel and the Mirasol Hotel are different projects. Burgert negative 27069 is inscribed "Site on which Const. was Started in 1925 on Davis Arms Hotel ... Biscayne Ave. and Blanca St. ... July 7, 1928" and shows empty land. The Mirasol was under construction at 86 Davis Boulevard in August 1925. This contradicts the 1989 NRHP MPDF and corrects bld-0007.
2. Bay Isle Building: Burgert views show it in scaffolding on 13 Jan 1926 and complete on 16 Jun 1926 (matched by massing). This fits the NRHP dates and not a 1925 completion. The architect question is still open.
3. The 1927 Young plan outline fits today's island within about 25 m along most of the shore (index-grade fit, RMS 11.5 m). The final island outline was set by the 1925-27 plan, including the south end later used for the airport.
4. Aerials show the fill sequence: north section filled with only a perimeter line to the south on 13 Feb 1926; dredging still under way at the south end on 12 Jun 1927.
5. First occupants recorded: Davis Island Super Market (sign, 1952), Palmerin Hotel (1926-1936 sightings), Mirasol Hotel (1926-1948), Davis Islands Garage (1927), Stone & Webster offices in Bay Isle (NRHP, undated).

## 2026-12-17 evening (America/New_York): batch 93xx, Waterfront Landmarks, Marinas, Airport & TGH

Researcher: Hattie the Historian (research bot). Branch research/waterfront-landmarks-93xx from origin/main (5f26027).

### Examined

- Repo compiled 2025 USGS lidar / City footprint dataset data/scene/island-2026.json (src-9313) and OpenStreetMap snapshot public/atlas.json (src-9314), joined against HCPA parcels-2026-wgs84.geojson and hcpa-values-davis-islands-2026-12-16.csv.
- Tampa General Hospital official history (src-9301), Taneja Tower official page & Dec 7, 2023 rezoning release (src-9302), Groundbreak Oct 14, 2026 topping-out report (src-9303), and AquaFence case study (src-9304).
- City of Tampa Parks & Recreation official pages for Marjorie Park Marina (src-9305), Davis Island Seaplane Basin Boat Ramp, Dog Park & Dog Beach, Beaches, and Sandra W. Freedman Tennis Complex (src-9310).
- Davis Island Yacht Club official Club History & Visiting pages (src-9306) and Old Tampa Photos (src-9307).
- AirNav / FAA NASR record for KTPF (src-9308), USF Florida Photograph 79 (1938 WPA photo, src-9309), Wikipedia KTPF summary (src-9312), and Davis Islands Garden Club history (src-9311).
- 22 HCPLC Burgert Brothers waterfront items (1925-1962, src-9315), 1 USF WPA photo (1938, src-9309), and 4 Wikimedia Commons CC-licensed modern photos (2009-2023, src-9316) — all 27 URLs verified HTTP 200.

### Main findings

1. **TGH massing discrepancy explained (cfl-9301):** City footprint city-392785 (30,668.7 m2) merges 6 distinct OSM hospital wings (948831487..948831496), pulling its single lidar median down to 20.88 m even though lidar reaches 42.31 m (3,836,262 points, eave 5.28 m) and flags 2,485 m2 of additional roof beyond the City outline. Adjacent towers (city-322748 at 31.92 m / top 35.99 m) and three ~20.3 m parking garages are separate footprints. The 13-story Taneja Tower broke ground April 15, 2024 and topped out April 2026 (opening 2028).
2. **Marjorie Park Marina (plc-9301):** 32 monthly permanent slips + transient slips, fuel dock, pumpout, 2005 Dock Master building (city-33666, 5.16 m / top 7.03 m), and 2 OSM pier spines (281708591, 281708601). Dredging documented Oct-Nov 1926; boats moored by Oct 12, 1927.
3. **Davis Island Yacht Club (plc-9302):** Founded 1933 as Tampa Sailing Squadron (renamed 1941), 1315 Severn Ave, 2004 clubhouse (city-272510, 9.24 m / top 12.54 m), 4 OSM pier polygons (989 m2 deck), 1-/2-/5-ton hoists, sailboat-dominant fleet (~150 wet / ~50 dry secondary estimate, cfl-9303).
4. **Peter O. Knight Airport (KTPF) & Seaplane Basin (plc-1201, plc-9303):** FAA/AirNav Runways 4/22 (3,583 x 100 ft) and 18/36 (2,687 x 75 ft), surveyed elevation 7.4 ft MSL, 11 lidar-measured hangars/FBO buildings (4.21-8.41 m), 1938 WPA terminal demolished in 1965 (7 WPA murals saved to TPA), 2-lane 24/7 public boat ramp at 846 Severn Ave, Dog Beach at 1002 Severn St.
5. **Framing landmarks:** Sandra W. Freedman Tennis Complex (59 Columbia Dr, 8 clay courts, clubhouse city-134427 6.44 m), Roy Jenkins Pool (OSM basins 775139318/775139319), Davis Islands Garden Club (81 Columbia Dr, 1957, city-43088 4.49 m), and 1925-1928 Davis Islands Seawall.

### Produced

Topic package research/waterfront/ (16 sources, 3 orgs, 7 places, 10 buildings, 14 events, 34 claims, 27 verified photo assets), Fable-ready dataset research/datasets/waterfront-landmarks/ (waterfront-landmarks.json, tgh-campus-massing.csv, marinas-and-basins.csv, waterfront-media.csv, README.md), Fable prompt research/reports/prompts/fable-waterfront-landmarks.md, 3 conflicts (cfl-9301..cfl-9303), 4 gaps (30-33), and 4 acquisition items (A9301..A9304).

## 2026-12-17 — Batch 94xx: D. P. Davis Houses (`research/dp-davis-houses-94xx`)
- **Scope:** Evidence-backed inventory and map dataset of D. P. Davis / D. P. Davis Properties / Davis Islands, Inc. (Stone & Webster) houses and Davis-era Mediterranean Revival residences (1924-1931), plus narrative on Davis's house-building program and Claude Code prompt for the `/explore` map layer and per-house profiles.
- **Primary & official sources examined:** Full 29-page 1989 NRHP MPS (`NRIS 64500118`, `src-0011`), all 19 individual NRHP House Registration Forms (`src-9401` to `src-9419`), City of Tampa 2005-2026 demolition permits (`src-1213`), HCPA 2026 parcel records (`src-0095`), City of Tampa GIS `BuildingFootprint` & `AddressPointsInfo` (`src-9421`), July 15, 2025 City of Tampa HPC hardship vote on 116 W Davis Blvd (`src-9420`), 2024 City of Tampa Designations Book (`src-9424`), 9 HTTP-verified HCPLC Burgert Brothers archival photos (`src-9422`), and 19 API-verified Wikimedia Commons 2007 photos (`src-9423`).
- **Records created (`research/dp-davis-houses/catalog/`):** 24 sources (`src-9401`-`src-9424`), 52 buildings (`bld-9401`-`bld-9452`: 6 Tier 1, 14 Tier 2, 32 Tier 3), 20 people (`per-9401`-`per-9420`), 9 organizations (`org-9401`-`org-9409`), 15 events (`evt-9401`-`evt-9415`), 48 claims (`clm-9401`-`clm-9448`), 28 assets (`ast-9401`-`ast-9428`), and 4 open conflicts (`cfl-9401`-`cfl-9404`).
- **Major finding:** Both of D. P. Davis's own documented Davis Islands residences (`32 Aegean Ave` and `116 W Davis Blvd`) were demolished in 2024-2025 (`BDE-25-0443915` on Nov 21, 2024 post-Helene; `BDE-25-0444493` on Aug 15, 2025 following the July 15, 2025 HPC economic-hardship vote). Across the 20 core documented houses, 12 stand intact, 1 stands altered (`131 W Davis Blvd`), 6 are confirmed demolished, and 1 (`53 Aegean Ave`) appears demolished/merged in 1997 (`cfl-9401`).

## 2026-12-17 Batch 94xx CI fix and Tier 3 labeling
- Fixed 28 JSON-schema errors in `research/dp-davis-houses/catalog/assets.json` (`local_copy` was `null`; the field is now omitted, matching existing assets). Caught by CI `tests/test_auction_package.py::test_catalog_validates`, which local validate.py missed earlier only because jsonschema was not installed.
- Tier 3 (32 houses known only from HCPA 1924-1926 year built) relabeled "Davis-era house (builder not yet verified)" in names, summaries, CSV and GeoJSON; added `tier_label` and `dp_davis_documented` columns. README and Claude prompt now require Tier 3 to be shown visually distinct and labeled unverified.

## 2026-12-17 — Batch 97xx: Davis Islands marketing, advertising, postcards and branding ephemera (`research/branding-marketing-ephemera-97xx`)
- **Scope:** New dedicated section `research/branding/` for marketing and branding material, requested by Seb (t162u).
- **Sources examined:** USF Hampton Dunn Collection of Florida Postcards (OAI harvest of 5,247 records; 45 Davis Islands items kept, 7 keyword matches excluded as St. Petersburg or Palm Beach); Suniland vol. 1 nos. 1-6 on Internet Archive (page images of the front matter viewed; five D. P. Davis Properties full-page ads viewed); HCPLC Burgert Brothers (promotion, billboard, fountain and signage photographs); Boston Public Library Tichnor cards via Digital Commonwealth (2); Internet Archive Curteich airport postcards (2, thumbnails only); Old Tampa Photos brochure page; Florida Memory search lists (read by web fetch only).
- **Records created:** `src-9701`-`src-9707`, `ast-9701`-`ast-9761`, `clm-9701`-`clm-9716`. Dataset `research/datasets/branding/` has 73 rows: 61 new assets plus 12 existing assets cross-referenced (ast-0027, ast-0049, ast-0050, ast-2201-ast-2204, ast-2206-ast-2208, ast-9522, ast-2220).
- **Findings:** The D. P. Davis Properties ads use a set wordmark "DAVIS ISLANDS" with "TAMPA IN THE BAY" beneath, a circular wading-bird emblem (November 1924) and a round monogram seal (February 1925). The slogans "Dream Islands Come True" and "Tampa's Own Venice" were not seen on any item examined.
- **Limits:** Florida Memory and Library of Congress returned HTTP 403 to curl, so their items are listed by identifier only and not included. No image binaries committed. Scan stopped early on instruction; further discovery is listed in the acquisition queue.
- **Validation:** see PR.

## 2026-12-18: Batch 98xx: free modern photos of the Village buildings (research/village-modern-photos-98xx)

- **Scope:** Find modern photographs free to reuse (public domain, CC0, CC BY, CC BY-SA) of the 14 East Davis Blvd Village buildings that show only a name plate on the site, plus extras for the other four and the streetscape. Seb will also photograph the buildings himself.
- **Sources examined:** Wikimedia Commons (geosearch within 1 km and four 300 m searches along E Davis Blvd; Category:Davis Islands (Tampa) and subcategories; Category:Bay Isle Commercial Building; prefix listings; Wikipedia article images); Flickr (26 licence-filtered text, tag, geo-radius and bounding-box searches, 876 photos screened, photo pages read for geotag, date and licence); Openverse API (5 searches); KartaView API metadata (5 sequences); Panoramax API; Mapillary API (needs a token, not checked).
- **Records created:** src-9801 to src-9806, ast-9801 to ast-9809, clm-9801 to clm-9804 in research/village-modern-photos/catalog/. New files: datasets/village-media/village-modern-photos-98xx.csv and datasets/village-media/PHOTO_SHOT_LIST.md.
- **Findings:** No free modern photo was found for any of the 14 target buildings (clm-9801). Six CC BY 2.5 photos of the Bay Isle Building (bld-0005) by Ebyabe, 2006-2007, were added as extras, listed as credited links because the site compiler accepts only public_domain and CC BY 3.0 as open (ast-9801 to ast-9806). Three Flickr near misses under NC licences were catalogued as credited links: Island Laundry Center 2007 (216/218, probable bld-0023 and bld-0025), Estela's sign 2007 (probable bld-0020), and an alley 2019 (uncertain, bld-0029/bld-0005).
- **Limits:** Commons full-text search returned a busy error on every try; geosearch, categories and prefix listings were used instead. KartaView image hosts closed the connection from the research machine, so its frames were not viewed. Flickr served only 320 px thumbnails.
- **Index change:** village-media-index.json and village-media-items.csv gained the new items; existing items are unchanged apart from order numbers. The builder's OPEN list does not include CC BY 2.5 (noted in the package README).
- **Validation:** see PR.

## 2026-12-18: Batch 100xx: Davis Islands Gazetteer, places and missing businesses (research/gazetteer-100xx)

- **Scope:** Seb (Dec 18) said businesses are missing from the island ("the old dance studio, the dentist place, seaborn school") and that /places is far too short. Built a gazetteer of places and businesses, past and present.
- **Records created:** research/gazetteer/catalog/: sources src-10001..src-10050 (50), claims clm-10001..clm-10069 (64), places plc-10001..plc-10012 (11), buildings bld-10001..bld-10006 (6), businesses biz-10001..biz-10030 (29), occupancies occ-10001..occ-10018 (18). Conflicts cfl-1001..cfl-1006 (conflict ids are limited to four digits by validate.py).
- **Export:** research/datasets/gazetteer/places.json and places.geojson: 114 rows in 11 categories, 40 new in this batch, 97 with sourced coordinates, 17 without. Builder: research/tools/gazetteer/.
- **Prompt:** research/reports/prompts/claude-gazetteer-wiring.md.
- **Findings:** The old dance studio is Librero's School & Dance Club, 150 E Davis Blvd (founded 1979, at 150 from 1985, closed about 2025). The dentist is the practice at 33 Davis Blvd, founded 1965, now Obeck Comprehensive Dental; a second practice, Florida Special Care Dentistry, is at 1 Davis Blvd Suite 103. Seaborn is "Seaborn Day School Davis Island", 30 Davis Blvd, in the former Administration Building, where a Seaborn school is recorded from 1930; the present organization dates from 1981, and continuity is open (cfl-1005).
- **Limits:** Sunbiz returned HTTP 403; BisProfiles mirrors used. HathiTrust Polk directories for the later years are search-only, and Internet Archive has only 1916-1921. Several sites returned captchas or bot checks (stfchurch.com, digclub.org). No images added.
- **Validation:** see PR.

## 2026-12-19: Village photo fill (research/village-photo-fill)

- **Scope:** Seb asked for the empty Village building cards to be filled, with a real building photo if possible and a Google street photo at worst.
- **Finding (clm-10102):** cards show only open photographs. Credited-link photos and Street View main photos never appear on cards. 6 of 18 cards show a photo on the live site.
- **Records added:** src-10101 to src-10105, ast-10101 to ast-10103, clm-10101 to clm-10103 in research/village-photo-fill/catalog/.
- **Index:** new credited-link exteriors for bld-0019 (Bank OZK, ast-10101), bld-0034 (Kiki's, ast-10102), bld-0021 (Thai Island 2010, ast-10103). Image addresses added to ast-9807 (bld-0023, bld-0025) and ast-9808 (bld-0020). No main photo changed.
- **Limits:** no open photo found for the 12 name-plate buildings. gandy_commercial harvested only in part. KartaView images unreachable. Florida Memory 403.

## 2026-12-23: Archival photo sweep (batch 132xx)

- **Scope:** Overnight sweep for archival photographs of under-illustrated landmarks, with the Coliseum, the Country Club and the Village as priorities, plus the two Old Tampa Photos pages Seb named (1924 sales brochure, Davis Islands index).
- **Records added:** research/archival-photo-sweep-132xx/: src-13201..src-13209, ast-13201..ast-13773 (573 link-only assets: 535 rights-cleared, 22 brochure page images link-only with underlying public domain, 16 unsettled), clm-13201..clm-13203. Brochure page catalog, OTP index image inventory, photo gap audit.
- **Findings:** Cleared photographs for the Coliseum building bld-0006 went from 0 to 16, the Country Club plc-9502 from 2 to 60, the Village plc-9504 from 0 to 23. The brochure copyright page prints 1925, not 1924 (cfl-1321). The OTP Davis Islands index still has the same 31 entries already cataloged as ast-11001..ast-11031.
- **Limits:** Florida Memory and LOC returned HTTP 403. USF search returned 403; OAI-PMH used. USF gandy_commercial and later sets not yet screened. Mapping is by title unless noted.
