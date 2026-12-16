# Village architecture: evidence summary

Date: 2026-12-16 (America/New_York). Branch research/village-architecture. Ids in the 3201 block (ADR-3201).

Scope: the 18 commercial buildings of the Davis Islands Village on East Davis Blvd, both sides and corners, from 201 to 340 E Davis Blvd, plus the Coliseum (bld-0006) for its 1967 fire and demolition. Asked for by Seb on 16 Dec 2026: dated photos from several angles, outlines, heights and roof shapes, plans and permits, storefronts and entrances, renovation and demolition dates, rights-cleared aerials and elevation data, with today's look kept apart from earlier periods.

## What we found

1. The 1938-39 USDA aerial (Hillsborough County mosaic, public domain) shows only the Bay Isle Building (238) in the Village blocks. The other 17 parcels are open ground. The present Village is a postwar build.
2. Present-day heights are now measured for all 18 buildings from the 2025 USGS lidar (30 to 66 returns per square metre). Median roofs run from 3.25 m (205) to 7.30 m (238, Bay Isle). HCPA storeys and lidar agree for 17 of 18. The exception is 302, where the gas canopy lifts the median; it is one storey.
3. The 2007 lidar is too sparse for most roofs. Where it does resolve them it disagrees with 2025 by 0.7 to 2.9 m in both directions (cfl-3203). 2007 heights stay published as low-confidence estimates for 2007 only.
4. The HCPA permit record (85 permits, 8 Nov 2005 to 29 Oct 2026) dates real exterior changes: canopy partial demolition (8 May 2008) and canopy and storefront replacement (19 Jun 2008, $250,000) on the 219-245 strip; storage room addition (2007) and new roof structure (1 Feb 2008) at 212; restaurant to office (2014) and office back to kitchen (2024) at 212; storm repairs after Helene at 202, 218 and 232 (2025).
5. The City address point for 236 sits inside the Bay Isle footprint, while the catalog puts the 236 businesses in 234 (cfl-3201). The City footprint layer's YEAR_BUILT disagrees with the assessor for 211 and 215 (cfl-3202).
6. Condo address points 334 E Davis Units 101 to 209 already sit on the 340 folio. This points to a planned redevelopment of the 340 lot (interpretation, not verified).
7. HCPA lists a large fountain at Bay Isle with a 1935 year (extra feature record, unverified_assertion).

## Records added

| Type | Count | Ids |
| --- | --- | --- |
| sources | 16 | src-3201 to src-3216 |
| claims | 148 | clm-3201 to clm-3348 |
| assets | 60 | ast-3201 to ast-3260 |
| events | 31 | evt-3201 to evt-3231 |
| commercial units | 40 | unt-3201 to unt-3240 |
| building states (new type) | 65 | bst-3201 to bst-3265 |
| conflicts | 3 | cfl-3201 to cfl-3203 |

Changed: 40 occupancies gained unit_ref (research/catalog/occupancies.json). village-photo-coverage.csv gained building_refs and streetview_in_occupancy_span.

## Datasets

research/datasets/architecture/ (see its README): footprints, parcels, per-building metrics, lidar heights for 2007 and 2025, HCPA building characteristics and permits, City address points, Street View metadata (90 queries), aerial index (22 rows), units and frontage, unit-to-occupancy crosswalk, change timeline (176 rows) and a 1938-39 aerial crop.

research/archive/: village-reconstruction-readiness.csv (90 rows, one per building and period) and village-architecture-photo-gaps.csv (432 rows, 264 open gaps).

## Readiness by period

| Period | Rows | Readiness |
| --- | --- | --- |
| P1 1926-1941 | 18 | Bay Isle R1 (position, storeys, Burgert photos). 17 lots open ground in 1938-39 |
| P2 1946-1969 | 18 | 13 R0, 2 R1 (photos only), 2 R0 earlier building of unknown form, 1 not yet built |
| P3 1970-1999 | 18 | 15 R0, 3 R1 (photos only) |
| P4 2000 to Sep 2024 | 18 | 7 R2 (2007 height, low confidence), 11 R1 |
| P5 Oct 2024 to 2026 | 18 | 18 R2 (footprint and 2025 height; facades not yet read) |

No building is at R3 for any period. Facades, signage and door positions are unknown everywhere because no image has been read for them yet.

## Photos

Street View metadata: 90 queries, all returned panoramas, dated 2007-11 to 2025-12. Front views are well covered. Rear and side views are mostly 2022-04 and 2007-11, so post-Helene rears are gaps. Street View imagery is reference only under Google's terms and must not be used as textures.

Of 108 businesses in the photo coverage file, 78 still have no photo. 13 of those now have a Street View panorama dated inside their occupancy span. The signage in those panoramas has not been checked.

## Limits

- Heights are estimates (evidence class estimate) with about 0.3 to 0.5 m expected error, measured above the ground next to each building. Ground is about 1.5 to 2.0 m NAVD88.
- Outlines are the City footprint layer. Their areas match HCPA gross area for most buildings, so they likely follow the assessor sketch and include canopies. They are not surveyed.
- Unit frontages are estimates from address point positions along the street. Door positions are unknown.
- Permits from HCPA start in 2005. Older permits, plans and inspection records are offline (A3202, A3203).
- No 1926-1999 outline, height, roof or facade is measured. Those periods stay unknown, never filled from today.
