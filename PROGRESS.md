# Airport story • December 17, 2026

Expanded [Peter O. Knight Airport](http://127.0.0.1:3182/stories/an-airport-on-the-bay) with three USF previews, coverage of the 2012 C-17 diversion and the earlier commercial terminal. [Source notes](stories-sources.md) preserve three opening dates and the missing newspaper original. Typecheck, 24 application tests, 10 Python tests, research validation and checksums, build and 17 browser journeys passed. All three images loaded at 1440 and 390 pixels. Local airport revision only.

# Land bust • December 17, 2026

[The year Davis Islands ran out of buyers](http://127.0.0.1:3182/stories/1926-real-estate-bust) adds three property histories and two aerials. [Source review](stories-sources.md) records the competing interpretations of the $4 million figure and missing original classified. Corrected the two related essays. Catalog validation, checksums, typecheck, build, 24 application tests, 10 Python tests and 17 browser tests passed. Checked live image loading at 1440 and 390 pixels. Local only.

Merged the timeline, build-out and streetscape research. Story records moved from the overlapping 42xx range to 82xx. Public story IDs and paths are unchanged.

# City auction • December 17, 2026

[The park Tampa sold by the lot](http://127.0.0.1:3182/stories/1954-city-auction) is the eleventh local story. [Source review](stories-sources.md) distinguishes the reported figures from verified arithmetic and records the missing Tribune pages and sale map. Typecheck, 24 application tests, 10 Python tests, catalog and checksum checks, build and 17 Chrome journeys passed. Inspected at 1440 and 390 pixels. No deployment.

# Story source review · December 17, 2026

[Hattie’s review file](stories-sources.md) maps the three essays to records and rights, with two scans. Removed the outbound date, distinguished the Tampa report from the loss and added George’s Paris stop. Swim details from indexed text are marked unconfirmed. The city auction is the next research choice. Typecheck, build, 24 application tests, 10 Python tests, catalog validation, manifest and 17 browser journeys passed locally. No deployment.

# Island stories · December 17, 2026

[Island stories](http://127.0.0.1:3182/stories) now has ten essays. The newest three lead the collection and homepage on the local `codex/island-stories` branch. No public deployment or production connection.

- [The disappearance of D. P. Davis](http://127.0.0.1:3182/stories/disappearance-of-d-p-davis) follows the October crossing from the New York sailing notice to George’s trip home. The ship and harbor views are period illustrations. The pier remains unconfirmed. The later deck plan is dated in the notes. Keep the disputed date, witness accounts and theories distinct pending the ship log and inquiry.
- [The last crowd at the Davis Islands Coliseum](http://127.0.0.1:3182/stories/davis-islands-coliseum) pairs the towers on Chesapeake with Gandy’s demolition photograph. The fire and subsequent demolition fit the existing resolution of cfl-0040. The date of conversion to bowling remains open in cfl-8241. Look for contemporary advertisements and deeds.
- [The Olympian who swam around Davis Islands](http://127.0.0.1:3182/stories/helen-wainwright) links back to the Davis story at the signing photograph. The Manchester Evening Herald of April 26, 1926, p. 10 supplies the reported distance, time, conditions and local teaching. Indexed newspaper text was available. The direct PDF returned 403, so the public citation points to the archive search with issue and page. The exact route and swim date remain unverified.

The [story catalog](research/stories/catalog) adds 44 claims, 23 sources and 12 credited web previews in this batch. Ten are public domain in the US. The two Gandy photographs carry creator, original title, source and CC BY 3.0 links. The catalog compiler checks approved filenames, credits, licensing, source links and file hashes. The site also uses the library’s dated copy of the contract signing.

TypeScript, 24 application tests, 10 Python tests, schema validation, research checksums, the production build and all 17 browser journeys passed with CHROME_CHANNEL=chrome. Checked all essays with scripts disabled at 1440, 390 and 320 pixels. Reviewed the index and new articles in Chrome at 1440 and 390 pixels with images enabled, including the related links and demolition caption. Local captures and working sources stay outside Git.

# Island stories · December 16, 2026

The local branch `codex/island-stories` starts from GitHub main at `e30146c`. [Island stories](http://127.0.0.1:3182/stories) now leads with [Roy Jenkins Pool](http://127.0.0.1:3182/stories/upstairs-for-a-swim). The five original URLs and saved IDs remain intact. New stories cover the [first land sale](http://127.0.0.1:3182/stories/first-land-sale) and [Tampa General during three hurricanes](http://127.0.0.1:3182/stories/tampa-general-in-a-hurricane). Each passage has expandable sources. The reader can continue to the next essay without a map or JavaScript.

The [story catalog](research/stories/catalog) adds ten claims and three sources. City records support construction in 1929. The first public swim is still undated. The pool plans and deck entry details come from Kite-Powell’s account. The land sale retains the 300 and 306 counts and name variants. The connection between the market at Bay Isle and Pete’s remains open. The [essays](src/content/essays.ts) are editorial retellings. Automated checks verify references, labels, rights and links, while wording requires editorial review. The site now selects 72 claims and 13 public domain photographs, including the January 1925 Franklin Street view. The three chapter illustrations are decorative.

Type checking, 24 application tests, 10 Python tests, schema validation, research checksums, the production build and 17 Chrome journeys passed. Used CHROME_CHANNEL=chrome because Playwright’s default Chromium build was absent. Checked every essay and expanded notes with scripts disabled at 1440, 390 and 320 pixels. Reviewed live library images and local screenshots at 1440 and 390 pixels. No deployment or production connection.

# Shared website integration · December 16, 2026

Combined the research site with the About redesign already merged on GitHub at `38e2079`. Kept its illustrated sections and six timeline scenes. The timeline now cites the catalog for the island names, first sale, garage, airport fill and market. The pool opening remains a question. The sale entry uses the supported lot count and duration from `clm-0055`. Its citation mentions a different sale total, so the amount is omitted.

The combined edition passed type checking, 23 application tests including nine build-time evidence tests, five Python tests, a production build and 14 Chrome journeys. The catalog validator reported no errors or warnings. Reviewed the About timeline at 1440 and 390 pixels. No files in `research/` changed. The repository’s main workflow validates changes without a deployment step.

# Milestone 3 · Research and The Village · December 15, 2026

Local branch `codex/research-site` starts at `c3a793d`, after the owner merged both research submissions. The About page corrections are separate in `9306cd0`. The website integration is in `5778ca0`. No merge, deployment or change to `research/` is included here. The following milestone supersedes the earlier walkthroughs.

## Review locally

- [Business and unit records](http://127.0.0.1:3030/village/records) show five businesses, five occupancy records and two unit groups. [The Village in 1952](http://127.0.0.1:3030/village?year=1952) demonstrates a dated observation. Search also links to businesses without a map position.
- [Bay Isle](http://127.0.0.1:3030/places/bay-isle-building), [the two hotel sites](http://127.0.0.1:3030/stories/two-hotel-sites) and [the early names](http://127.0.0.1:3030/stories/making-the-islands) preserve conflicting evidence. The [source register](http://127.0.0.1:3030/sources) includes an offline court citation. The [archive](http://127.0.0.1:3030/archive) links to 12 public domain photographs on the library’s host.
- [Chart traces](http://127.0.0.1:3030/explore?year=1879) and the [approximate plan](http://127.0.0.1:3030/explore?year=1927) use separate periods. The modern pool model stays illustrative. All historical narratives use catalog claims and source links. The local editor stores private proposals, and approved community memories remain labeled as personal recollections.
- See [the intake review](INTAKE_REVIEW.md) for all 27 potential conflict pairs, 33 flagged claims, four sequence flags, the comparison of the original twelve photographs, withheld facts and specific questions for the researchers.

## Verification

All 19 deliveries and 110 candidates staged successfully. Research schema validation reported zero errors or warnings. Type checking, 22 application tests, five Python tests, the production build and 14 Chrome journeys passed. Eight of the application tests also run as a required prebuild check. The build generated 38 static pages. The browser suite uses a disposable store. The separate PostGIS migration smoke test was not run this time because the local PostgreSQL installation lacks PostGIS. No database migration changed.

All twelve real previews loaded in Chrome. Additional checks covered 18 pages at nine widths from 320 to 1440 pixels, with no horizontal overflow, broken links among 35 internal destinations or browser exceptions. Screenshots are kept in the ignored `.local/screenshots/` folder.

## Remaining work

The research team can review the [flagged records](INTAKE_REVIEW.md#findings-for-the-research-maintainers), identify individual commercial suites and supply catalog support for the pool chronology and omitted photographs. Story questions, ordering, controls, modern location anchors and the illustration are editorial. Keep new historical prose in catalog claims. The build checks structured statements and linked records. Free-form editorial text still needs human review.

# Milestone 2 · Local landmark walkthrough · December 15, 2026

The [shared baseline](https://github.com/Belfiore/thedavisislandsproject.com/commit/75e2fafe74142fba5b0a091aa7e6cdfa74ba8d57) passed [GitHub checks](https://github.com/Belfiore/thedavisislandsproject.com/actions/runs/49627805041), including the PostGIS migration. All 65 baseline files matched the local Git objects. Keep using the latest `main` in [Belfiore/thedavisislandsproject.com](https://github.com/Belfiore/thedavisislandsproject.com) for research branches.

## Available in the local edition

- The [pool](http://127.0.0.1:3030/explore?place=roy-jenkins-pool&year=2026) has a selectable [close-up model](POOL_MODEL.md) based on two modern basin polygons and three nearby structures. It falls back to the simple footprint geometry at a distance. A modern shoreline and dated markers remain the only spatial reference for earlier years.
- The [archive](http://127.0.0.1:3030/archive) contains 12 credited photographs from 1926 through 1956. Filter, sort, enlarge or search by caption, year, print or negative. A [1930 competition](http://127.0.0.1:3030/archive/4604) links to its dated place and map view. The atlas accepts photos for that place through the selected year. Bookmarks for places, stories and photographs stay in the browser.
- The [local review walkthrough](README.md#try-local-editorial-review) covers optional anonymity, consent, editing, withdrawal, publication, taking a memory down, private corrections and sourced key-date revisions. Each correction requires a separate editorial decision. The original entry remains visible in the revision history. The local store is separate from both the shared catalog and the PostGIS research archive.

## Verification

Type checking, 15 application tests, five Python intake tests, the production build and ten Chrome journeys passed locally. Three repetitions of the archive and mobile bookmark journeys passed after adding a wait for navigation before reloading. Browser checks use a disposable database and separate reader, editor and contributor contexts. Verified that pending, edited and withdrawn memories, private corrections and private revision reasons stay out of reader responses.

Reviewed the pool at 1440 × 930 and 390 × 844, the 1930 view, photo detail, archive filters, contribution form, editor sign-in and tablet navigation. Captures are in `.local/screenshots/`. Node 23.7 reports experimental SQLite support and the test runner reports a Three.js CommonJS deprecation. The browser renderer uses ES modules. Fresh installs target Node 24.

## Remaining work

The pool architecture is illustrative. Source plans, opening documentation and measured detail are still needed. No historical geometry has been inferred from current outlines. The local editor is a single-machine preview. Public accounts, multi-editor permissions, uploads, cloud backups and public submissions remain disabled. Next, prioritize the [Village storefront and occupancy evidence](DATA_SOURCES.md#open-research-gaps) for 230, 232 and 238 East Davis Boulevard while pool research continues independently.

# Milestone 1 · December 15, 2026

## Ready for local review

- The Next.js application runs on loopback. The homepage, search, five place records, four photo essays, About and directory work without a map connection. Six credited Burgert Brothers photographs link to library records. The illustrated cover is separate from the geographic reconstruction.
- The island and Village share 2,077 modern OSM building footprints, two land polygons, 648 lines and 35 areas. Buildings and named landmarks are selectable. The pool water and entrance resolve to the same place record. Selection, historical date and Village mode use URL history.
- The atlas offers 1930, 1939, 1952, 1965, 2014 and a 2026 snapshot. The Village offers 1952, the present and a future view with an explicit evidence gap. Search covers curated addresses, tenants, names and story titles.
- The private schema, migration, SQL smoke checks, review-only intake, [source register](DATA_SOURCES.md) and [external handoff](RESEARCH.md) are ready. No live database is connected.

## Verification

Local Node 23.7 and npm 10.9 on macOS. The repository targets Node 24 for fresh installs. TypeScript and the production build passed. Six application tests, five Python intake tests and five Chrome journeys passed. The final browser suite passed twice consecutively. It covers date-link persistence, live rotation and selection, history navigation, a missing geographic layer and reduced-motion mobile navigation. The schema and rollback assertions passed on disposable embedded PostgreSQL/PostGIS. Native PostGIS was unavailable locally. The [first CI run](https://github.com/Belfiore/davis-islands-project/actions/runs/49480450436) passed from a clean install on Node 24, including a separate PostgreSQL 16 / PostGIS 3.5 service and Chromium browser tests.

Desktop and phone screenshots were inspected, including the homepage, Village, island, pool, directory and editorial views. The 820 px tablet layout was also inspected. Local captures live under `.local/screenshots/` and are excluded from Git. Adjustments included title contrast, mobile framing, neighborhood detail and marker collisions. Geographic re-extraction matched the checked-in file byte for byte.

## Limits and next work

The current model is a proof of concept. Heights are unverified, windows and trees are illustrative, storefront matches are approximate and the pool lacks a surveyed architectural model. Earlier views show dated evidence on a clearly labeled modern coastline. No historical land changes or historic building geometries have been verified. The directory does not cover every address. The prototype makes no claims about unverified vacancies, tenants or upcoming developments.

Physical mobile GPU performance, accessibility with assistive technology, label density under arbitrary rotations and precise geographic registration need further testing. No production hosting, authentication, public submissions, editor UI, alerts or live business feeds are enabled. Next, complete the [Roy Jenkins Pool milestone and independent assignments](ROADMAP.md).

## Research baseline

The shared repository is now [Belfiore/thedavisislandsproject.com](https://github.com/Belfiore/thedavisislandsproject.com). The previous repository is preserved. Research agents can branch from main using the [handoff format](RESEARCH.md) and [gap register](DATA_SOURCES.md). Website feature development continues on separate branches.
