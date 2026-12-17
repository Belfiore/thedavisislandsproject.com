# Research feedback

Notes for the research director from the platform pass of 2026-12-16. `research/` was read and never edited. Each item gives the record and what was seen. Nothing here has been changed in the app to work around the research: where a record is unclear the app shows it as unknown.

## Needed to draw or label a building

| Record | What was seen | What would help |
| --- | --- | --- |
| bld-0020 (205–209) | Little Palm Café at 205 is not a business in the catalog. The app draws its front from three undated photographs supplied to the project and labels them undated. It is the only lettered name that does not come from a research business. | A business and occupancy record with a dated sighting, and a dated, rights-cleared photograph. |
| bld-0034 (340) | Kiki's Treats (biz-0060, unt-3239) has no catalog photograph. The app draws the 2026 front from the business's own published photograph and marks it undated. | A dated photograph or a dated street view. |
| bld-0034 units | The unit list puts 330 and 340 at the north end of the building. The patio canopy that carries the Kiki's front is at the south end of the City outline (stations 320 to 327 in the app, about 578 to 585 in research stations). | Confirm which end unt-3239 occupies. |
| bld-0026 (219–241) | The present state is recorded as one state from 2008. Dated views show three looks since 2015: a red-brown roof band with round columns in September 2015, an orange band in April 2022, and a navy band with square columns in December 2025. | Split the state where the roof and columns changed, with the date each was first seen. |
| bld-0024 (215–217) | Three units are listed (A, B, C) with frontages 4.5, 4.9 and 5.6 m. The April 2022 view shows three shopfronts, but which unit is which could not be confirmed, and the red awning's extent is uncertain. | Unit order north to south, read from a dated view. |
| bld-0030 (302) | The lidar "edge" height of 6.17 m falls on a pitched roof with its ridge at 8.86 m. The app infers an eave of about 3.6 m and marks the height approximate. | An eave height, or a note that edge readings on pitched roofs are mid-slope. |
| bld-0030 signage | The July 2024 view reads "Duckweed Urban Grocery" on the gable. A listing in the record names Habibi at the same address. The app letters only Duckweed, and only for 2024. | Which business the sign served, and from when. |
| bld-0033 (337) | OSM way 769482746 is the drive-through canopy, not enclosed floor area. The City outline includes it. | A note on the building record, so area and frontage are not read as enclosed. |
| bld-0005 (Bay Isle) | The 1926, 1935 and 1952 photographs (ast-0038, ast-0039, ast-0041) are cited for the early look, but arch counts, window counts and the court plan are not recorded as attributes. The app draws them as approximate. | Counts per face read from the photographs. |
| bld-0006 (Coliseum) | No outline or position is recorded, so the 1967 fire and demolition appear on the timeline but not in place. | A dated position for the building, even approximate. |
| bld-0030, bld-0032 | Both records note an earlier building on the lot (the app shows the site only for those years). Neither earlier building has a record of its own, so their tenants attach to buildings built decades later. | Separate building records for the earlier structures. |
| All 18 | Facade materials, door positions, awnings and sign positions are unread for every state before the first dated street view (2014 to 2022, depending on the building). | Any dated photograph, aerial or plan for 1953 to 2013. The app shows these years as plain blocks and offers "photo wanted". |

## Dates and identifiers

| Record | What was seen |
| --- | --- |
| occ-0077, occ-0086, occ-0094, occ-0095 | A recollection's date is stored as an observation date. The app does not count recollections as sightings, so these never read as "seen". |
| Businesses vs. occupancies | For some businesses the opening year on the business record differs from the first sighting on its occupancy. The app uses occupancy observations only. |
| archive/village-by-building.csv and related | `signage` and `validity_basis` cells quote permit descriptions, some with personal names. The app reduces them to a class and a date (ADR-1202) and asserts that no permit wording is published. |
| Gandy photograph URLs | Ten of eleven links open unrelated items: the item number is off by 999. |
| USF photographs dataset | Some stored links are expired signed URLs. The app publishes only stable catalog links. |
| research/auction/images | Five library images (public-domain Burgert photographs, 714 px) are committed here, against the stated rule that image files stay out of Git. Either move them or record the exception. |
| clm-0055 and cfl-2201 | The public About page says 300 lots sold in three hours. cfl-2201 holds an open conflict between 300 and 306. The page should say the count is disputed until the conflict is settled. |
| City outlines vs. OpenStreetMap | In the middle block the City outlines sit about 2 m south of the OSM footprints, and they include canopies at 210, 211, 212–216 and 232 that OSM leaves out. The app uses the City outline and sets the wall back where the outline traces a canopy. |

## Street views used but not in the catalog

The research lists dated panoramas per building, and every look in the app cites those ids. These panoramas were also looked at for geometry and colour and are not in the catalog: zOTwmV2zCsMCNPuqQj0-Gw, r3I7RLYKQizI1JCovjwP9A, iLzG7R9RMR01-EMpf1QzLg, JKNChkv_LuhT9L83m6NSnA, Ipd1FQfCoiiRaLxT0geSsw, 5IWIsUgijcFy84lGPUL26w, SbKlX4TG_SG0LXp-d2MYYQ, UbLgaio1XzdY4Sel3-8m2g, DbAJ96isb_5LjmmF8aUZGg. None is cited by the app. A January 2020 view of 340 (white walls, blue roof) could not be tied to an id and is not used.

## Street layout

The lane paint, parking, crossings, lamps and trees are matched to the April 2022, July 2024 and December 2025 views and are drawn from April 2022 on. The September 2015 and April 2014 panoramas were not checked for the layout. If research confirms the same layout in those views, the app can draw it from the earlier date by changing one value (`streetscape.from`).

## Shared walls and the street survey (added 2026-12-16)

| Record | What was seen | What would help |
| --- | --- | --- |
| village-footprints-city-2026.geojson | Ten pairs of neighbours are 0.4 to 2.6 m apart in the City outlines: bld-0019/0021, 0021/0023, 0023/0025, 0025/0027, 0027/0028, 0028/0029, 0029/0005, 0020/0022, 0022/0024, 0024/0026. The owner reports that they touch. The app keeps the outline and, for 2026 only, draws both walls on the parcel line, marked as an interpretation. | `village-adjacency.csv`, with one row per pair, the date observed and whether the walls meet along their full depth. |
| bld-0029 and bld-0005 | The outlines are 2.6 m apart only at the rear (about 31 to 39 m from the centreline). At the street the fronts are 7 m apart, with a patio between them in the December 2025 view. The app closes the rear and leaves the patio open. | Confirm where these two buildings touch. |
| village-parcels-hcpa-2026.geojson | Adjacent parcel sides are up to 0.4 m apart or overlapping. The app takes the wall line midway. The file says it is an assessor parcel layer, not a survey. | A surveyed party-wall line, if one exists. |
| bld-0020 | The City outline has a notch 1.2 m wide and 0.5 m deep between the 205 front and the 207–209 front. The app draws the fronts as continuous. | Whether the notch is a real recess. |
| Street survey | Tree positions, lamp positions, table positions, awning colours and sign positions are read by eye from the dated views. | `village-signage-2026.csv`, `village-trees-2026.csv`, `village-streetlights-2026.csv`: the app will replace its estimates with them. |

