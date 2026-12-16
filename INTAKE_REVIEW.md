# Research intake and publication review

Reviewed against main commit `c3a793d` on December 15, 2026. The [research catalog](research/index.json) and [conflict register](research/reports/conflicts.md) are unchanged.

## Handoff

Ran `python3 research/tools/export_deliveries.py --stage`. All 19 deliveries staged. All 110 candidates have unique IDs and match the catalog values, subjects, evidence classes, date bounds after partial-date expansion, precision and conflict references. Zero rows failed. All remain pending in an ignored review database. The research validator with JSON Schema support returned zero errors and zero warnings.

The candidates comprise 21 verified primary facts, 7 corroborated facts, 5 estimates, 7 interpretations, 1 recollection and 69 unverified assertions. The first selection of 35 claims grew to 36 after the About timeline incorporated the first sale (clm-0055). The court opinion (`src-0013`) lacks an online link, so the site links to its full citation.

## All 27 possible conflicts

The intake compares overlapping or undated entries sharing a subject and field. Neither staging nor the website treats a match as grounds for discarding a claim.

| Subject | Field | First claim | Second claim |
|---|---|---|---|
| bld-0001 | construction | clm-0051 | clm-0052 |
| bld-0005 | design | clm-0069 | clm-0071 |
| bld-0007 | existence | clm-0074 | clm-0075 |
| plc-0001 | area | clm-0013 | clm-0015 |
| plc-0001 | area | clm-0014 | clm-0015 |
| plc-0001 | name | clm-0001 | clm-0005 |
| plc-0001 | name | clm-0001 | clm-0006 |
| plc-0001 | name | clm-0001 | clm-0007 |
| plc-0001 | name | clm-0002 | clm-0004 |
| plc-0001 | name | clm-0002 | clm-0005 |
| plc-0001 | name | clm-0002 | clm-0006 |
| plc-0001 | name | clm-0002 | clm-0007 |
| plc-0001 | name | clm-0003 | clm-0004 |
| plc-0001 | name | clm-0003 | clm-0005 |
| plc-0001 | name | clm-0003 | clm-0006 |
| plc-0001 | name | clm-0003 | clm-0007 |
| plc-0001 | name | clm-0004 | clm-0005 |
| plc-0001 | name | clm-0004 | clm-0006 |
| plc-0001 | name | clm-0004 | clm-0007 |
| plc-0001 | name | clm-0005 | clm-0006 |
| plc-0001 | name | clm-0005 | clm-0007 |
| plc-0001 | name | clm-0006 | clm-0007 |
| plc-0001 | ownership | clm-0029 | clm-0030 |
| plc-0002 | name | clm-0008 | clm-0012 |
| plc-0002 | name | clm-0009 | clm-0012 |
| plc-0002 | name | clm-0010 | clm-0012 |
| plc-0004 | planned_area | clm-0047 | clm-0110 |

Name variants account for 19 pairs. The area pairs compare parcel acreage with shoreline traces. The ownership entries describe different parcels. The planned areas use different definitions. The bridge, Bay Isle design and hotel identity require their competing accounts.

## All register flags

These 33 flagged candidates come from claim conflict references. A claim can have two flags. A dash means no linked claim in this batch. The planned area claim `clm-0110` references `cfl-0007` but the register’s Claims line omits it.

| Conflict | Subject | Flagged candidate IDs |
|---|---|---|
| cfl-0001 | Names of the two islands | clm-0004, clm-0005, clm-0006, clm-0009 |
| cfl-0002 | First name of the Brown owner of Little Grassy | clm-0028 |
| cfl-0003 | Name of the Stone & Webster financing company | clm-0082 |
| cfl-0004 | Size of the note secured by Davis's 49% stock | clm-0080 |
| cfl-0005 | Contract fill volume | clm-0043 |
| cfl-0006 | Temporary bridge builder, cost and size | clm-0051, clm-0052 |
| cfl-0007 | Planned and built area | clm-0046, clm-0047, clm-0048, clm-0110 |
| cfl-0008 | Date dredging began | clm-0044, clm-0045 |
| cfl-0009 | Bay Circle Section sale date and total | clm-0056, clm-0057 |
| cfl-0010 | Plat book and page references | clm-0061, clm-0062, clm-0063 |
| cfl-0011 | Was the Davis Arms Hotel built? | clm-0074, clm-0075, clm-0098, clm-0099, clm-0106 |
| cfl-0012 | Bay Isle Commercial Building: architect and date | clm-0069, clm-0070, clm-0071, clm-0100 |
| cfl-0013 | When the first buildings started | clm-0065, clm-0066 |
| cfl-0014 | Airport opening and terminal material | clm-0088 |
| cfl-0015 | Was D. P. Davis a Tampa native? | — |
| cfl-0016 | Date of Burgert photo HCPLC 1580 | — |
| cfl-0017 | Date of the 'before dredging' aerial (negative 13107) | — |
| cfl-0018 | Covington article citation | — |
| cfl-0019 | Catalog date of Burgert photo HCPLC 8560 (negative 20165) | — |
| cfl-0020 | Address of the 'Mirasol Plaza Hotel' | — |
| cfl-0021 | Date of Burgert negative 27069 (Davis Arms site) | clm-0099 |

## Photo sequence

The [fill sequence](research/archive/burgert-fill-sequence.csv) contains 111 entries. Four carry the explicit `OUT_OF_SEQUENCE` flag. These are catalog dates. The site uses none of the four.

| Library ID | Negative | Date | Reason to review |
|---|---|---|---|
| [8560](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/8560) | 20165 | 1923-07-07 | Neighboring negatives suggest July 1926. See cfl-0019. |
| [1997](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/1997) | 13107 | 1925-02-04 | Copy negative and a neighboring date anomaly. The original exposure is earlier. See cfl-0017. |
| [1584](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/1584) | R170, 13074 | 1925-02-11 | About a week later than its neighbors suggest. |
| [4227](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4227) | 14279 | 1925-06-08 | The adjacent negative is dated May 23 and a higher negative is dated June 3. |

## Twelve original archive entries

| Library IDs | Comparison | Action |
|---|---|---|
| 2390, 4262, 7768, 7769 | ast-0019, ast-0030, ast-0040, ast-0041 respectively | Dates and item links match. Replaced the four editorial titles with catalog titles. Verified public domain status and credit. |
| 1980, 4205, 4604, 4605, 4606, 4617, 5396, 5414 | Missing from assets.json | Withheld. The catalog cannot confirm titles, dates, rights, credits or links. |

New library IDs are 1983, 3758, 4233, 4242, 4245, 4325, 4374 and 6428. All twelve photographs link to the library and carry “Courtesy, Tampa-Hillsborough County Public Library System”. The original JPEGs were moved out of the public directory and preserved locally and in Git history. The old attribution for 4262 said Harrison Maxfield. The catalog note says Hamilton Maxwell and questions authorship. The site retains the institutional credit.

## Findings for the research maintainers

- `occ-0002` lists 1926 while the basis says undated and both bounds are null. `clm-0102` also has unknown precision. The site excludes the placeholder from year results. `clm-0073` has separate 1928–1930 bounds and corroborates the offices. It does not establish a suite or precise tenancy dates.
- `clm-0075` still uses the Mirasol’s `bld-0007` for an assertion about the Davis Arms. The register preserves this earlier classification deliberately. Review the subject before using it for a building lookup. The site uses `bld-0014` for the Davis Arms site.
- `clm-0011` and the register can suggest both names appear on maps. `clm-0010` says the smaller island was unlabeled on both maps. The court opinion supplies the name Grassy Island. Check that distinction in the synthesis.
- `cfl-0014` gives Covington’s 1936 opening date. `clm-0088` mentions it only in its citation and lists only Kite-Powell as a source. The site cites Covington separately using `src-0001` and marks that alternate reading unverified.
- `cfl-0020` has no standalone claim. The 1939 Mirasol Plaza caption (`ast-0046`) appears as unverified catalog metadata beside `clm-0104`. It does not create an occupancy. Likewise `cfl-0021` preserves both the July 7 inscription and July 10 catalog date for `ast-0036`. Separate claims for alternate accounts would improve automated checks.
- These assets cite a negative-sequence check in the fill CSV but have no matching library pointer there. Verify the reference or identify a different sequence file. ast-0037, ast-0038, ast-0039, ast-0040, ast-0041, ast-0042, ast-0043, ast-0044, ast-0045, ast-0046, ast-0047, ast-0048, ast-0049, ast-0051, ast-0052.

## Publication decisions

- Depot Key and Grassy Island lead the comparison. Other names stay attributed. Separate hotel entries sit alongside the 1989 account. Bay Isle's January and June 1926 identifications remain an interpretation. Both architectural attributions are unverified.
- The airport opening dates remain disputed. Removed unsupported coquina and seaplane descriptions. Withheld the pool cost, opening, construction, competition, naming, renovation and repair chronology. The pool architecture is illustrative.
- Removed the 1950–51 construction dates for 230 and 232 East Davis and the current pharmacy assertion. The addresses remain modern anchors. Observation dates are individual sightings. Individual shop boundaries, intervening occupants and present use are unknown.
- The 1927 Young outline comes from a 400 × 258 preview. Its 11.5 m RMS uses the closest 70% of points against the modern coast. All-point RMS is 165.6 m. This approximate fit is unsuitable for locating lots.
- Story questions, order, navigation, controls, modern pins, research gap prompts and illustration remain editorial. Moderated personal memories are labeled separately. Proposed date revisions stay private.

## Changed files

The website work is in local commits `9306cd0` and `5778ca0` on `codex/research-site`. Documentation follows separately.

- **Build and selection** · `.gitignore`, `package.json`, `scripts/compile-catalog.mjs`
- **Web pages and styling** · `src/app/about/page.tsx`, `src/app/api/community/route.ts`, `src/app/archive/[id]/page.tsx`, `src/app/archive/[id]/zoom.tsx`, `src/app/archive/page.tsx`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/places/[slug]/page.tsx`, `src/app/sitemap.ts`, `src/app/sources/page.tsx`, `src/app/stories/[slug]/page.tsx`, `src/app/village/records/page.tsx`
- **Atlas** · `src/atlas/atlas.css`, `src/atlas/atlas.tsx`, `src/atlas/history.ts`, `src/atlas/period.tsx`, `src/atlas/scene.ts`
- **Community review** · `src/community/contribute.tsx`, `src/community/place.tsx`, `src/community/review.tsx`
- **Shared components** · `src/components/archive-image.tsx`, `src/components/archive.tsx`, `src/components/commercial.tsx`, `src/components/evidence.tsx`, `src/components/header.tsx`, `src/components/panel.tsx`
- **Content** · `src/content/evidence.ts`, `src/content/photographs.ts`, `src/content/records.ts`, `src/content/stories.ts`
- **Tests** · `tests/atlas.test.ts`, `tests/browser/archive.spec.ts`, `tests/browser/community.spec.ts`, `tests/browser/journeys.spec.ts`, `tests/evidence.test.ts`
- **Retired local image copies** · `public/archive/1980.jpg`, `public/archive/2390.jpg`, `public/archive/4205.jpg`, `public/archive/4262.jpg`, `public/archive/4604.jpg`, `public/archive/4605.jpg`, `public/archive/4606.jpg`, `public/archive/4617.jpg`, `public/archive/5396.jpg`, `public/archive/5414.jpg`, `public/archive/7768.jpg`, `public/archive/7769.jpg`
- **Documentation** · `ARCHITECTURE.md`, `DATA_SOURCES.md`, `INTAKE_REVIEW.md`, `PROGRESS.md`, `README.md`
