# Changelog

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
