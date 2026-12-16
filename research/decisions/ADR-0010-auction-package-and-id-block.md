# ADR-0010 Topic package for the auction research, and the 2201 id block

Date: 2026-12-16. Branch: research/dp-davis-auction.

## Original approach

ADR-0003 keeps one JSON array per record type in research/catalog/. New ids continue from the highest id in each file. Conflicts are numbered cfl-NNNN in reports/conflicts.md. Acquisition items are A1, A2 and so on.

## New approach

- This batch lives in research/auction/catalog/ with the same file names and schemas as research/catalog/. validate.py and export_deliveries.py now read every research/<topic>/catalog/ folder together with the main catalog, so references across them are checked.
- All new ids use the 2201 block: src-2201, clm-2201, evt-2201, per-2201, org-2201, plc-2201, ast-2201, par-2201, cfl-2201. Acquisition items are A2201 onward. That is the main catalog's highest id plus about 2000, rounded.
- New record type: parcel (par-), with schemas/parcel.schema.json, for lots named in historical sources. Each carries modern HCPA parcel candidates, never owner names.
- The package carries its own ingestion delivery (manifest.json and records.json), built by tools/build_auction_package.py and checked in CI by tests/test_auction_package.py.

## Reason

Three research branches were open at once (Village, storms, this one). If all three appended to the same catalog arrays and continued the same id sequences, they would collide on ids and conflict on every file. A separate folder and id block let Seb merge them in any order.

## Evidence

When this branch started on 2026-12-16, main ids peaked below 0200 for every prefix. The Village branch (PR #6) and research/storms (1201 block, its ADR-1201) were adding records at the same time. After PRs #5 and #6 merged, the highest main id is clm-0269, still far below 2201.

## Trade-offs

Readers have to look in two places. Shared files still change: conflicts.md, the reports, CHANGELOG, index.json and manifest.sha256. Those may need hand merging. Ids are no longer dense.

## Reversibility

Easy. The package's records can be appended to the main arrays without changing any id. Never renumber.
