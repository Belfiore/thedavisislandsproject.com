# D. P. Davis lot sales research package

Topic package for a future website page about "the Davis Islands land auction". Built 2026-12-16 on branch research/dp-davis-auction. Layout and id block: decisions/ADR-0010.

Short answer: D. P. Davis did not auction Davis Islands lots. He sold them at fixed prices, first come first served, two lots a buyer, section by section, from his office at Franklin and Madison streets. The first sale was Saturday 4 Oct 1924. The only documented auction of Davis Islands land is the City of Tampa's sale of the former Spanish War Memorial Park lots on 10-11 Aug 1954. See ../reports/auction-summary.md.

## Files

| path | what |
| --- | --- |
| catalog/*.json | Records in the main catalog schemas (schemas/), ids in the 2201 block: 15 sources, 75 claims, 11 events, 24 people, 8 organizations, 4 places, 26 assets, 38 parcels |
| images/ | 5 public-domain Burgert Brothers photographs of the sales office, 714 px copies from HCPLC (rights in catalog/assets.json) |
| lots-referenced.csv | Every lot and block named in a sales or resale source (par-2201 to par-2238) |
| lot-parcel-matches.csv | Modern HCPA parcels whose legal description names those lots. Candidates only (see the note below) |
| records.json, manifest.json | Ingestion delivery in RESEARCH.md v1 format. Stage with `python3 scripts/stage.py research/auction/manifest.json` |
| timeline.csv | Dated sale events for the page, main-catalog events included by reference |
| page-outline.md | Page sections mapped to claim ids and evidence classes |

## Rebuild

- `python3 research/tools/build_auction_package.py` rewrites records.json, manifest.json and timeline.csv from the catalog. `--check` fails if they are stale.
- `python3 research/tools/auction_lot_match.py` re-queries HCPA (no owner field) and rewrites lot-parcel-matches.csv.
- `python3 research/tools/validate.py` validates the main catalog and every research/<topic>/catalog package together.
- tests/test_auction_package.py runs these checks in CI.

## Parcel caution

The 1924-25 sources name lots by block within a sales section ("Lots 22 and 23, Block 1"), usually without naming the section. Modern legal descriptions use one block series for the whole island. A modern parcel that names the same lot and block is a candidate, not a proven match. Proving it needs the 1924-25 plat sheets (Plat Book 10, pages 52-57) and the deed index.
