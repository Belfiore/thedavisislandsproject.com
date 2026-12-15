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
