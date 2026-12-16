# Architecture datasets (Village, East Davis Blvd)

Built 2026-12-16 by research/tools/architecture/build_architecture.py (with _part2 and _part3) from the work files in /workspace/davis-islands/work/architecture. Source records are src-3201 to src-3216. Method: ADR-3203.

Do not regenerate ids. The builder assigns ids in the 3201 block in a fixed order. Now that the records are committed, a rerun must keep the existing ids; extend the block from the next free number instead (next free: src-3217, clm-3349, ast-3261, evt-3232, unt-3241, bst-3266, cfl-3204).

| File | Rows | What it holds |
| --- | --- | --- |
| village-footprints-city-2026.geojson | 18 buildings | City of Tampa BuildingFootprint outlines with building_ref |
| village-parcels-hcpa-2026.geojson | Village parcels | HCPA parcel outlines and folios. No owner fields |
| village-building-metrics.csv | 18 | Area, perimeter, oriented box, street span, depth, setback, comparison with HCPA gross area |
| village-lidar-heights.csv | 36 | 2007 and 2025 lidar statistics per building. Published only where the outline is well filled |
| hcpa-building-characteristics-2026-12-16.csv | per building | Year built, effective year, storeys, areas, construction codes, sketch sub-areas, extra features |
| hcpa-permits-village-2026-12-16.csv | 85 | HCPA permit list 2005-2026 with a category. No applicant names |
| city-address-points-village-2026-12-16.csv | per point | City address points, status and position |
| streetview-architecture-metadata-2026-12-16.csv | 90 | Pano id, capture month, angle. Metadata only, no images |
| aerial-index.csv | 22 | Historic and recent aerials with rights and status |
| aerials/1938-39-village-usda-mosaic-crop.png | 1 | Public domain crop (ast in the 3201 block holds its sha256) |
| village-units-frontage.csv | 45 | Storefront units with estimated frontage. Door location unknown |
| unit-occupancy-crosswalk.csv | 90 | Occupancy to unit links and why each did or did not link |
| village-building-change-timeline.csv | 176 | Dated changes per building with evidence class |

Privacy: owner names, mailing addresses, sales and permit applicants were dropped on download.
