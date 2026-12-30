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


## Street survey of December 2026 (added 2026-12-17)

The survey is merged and in use for the present street. These are the points where it could not be used as delivered, or where the app had to choose.

| Record | What was seen | What would help |
| --- | --- | --- |
| Dataset location | The brief names `research/datasets/architecture/` for the survey files. They are in `research/datasets/streetscape/`. The app reads them from there. | Nothing, unless the path in the brief is the intended one. |
| adj-6211 (bld-0024 / bld-0026, 215 and 219) | The owner's note lists this pair as touching. The survey marks it unclear and says to keep the City gap of about 1.2 m. The app leaves it open and marks it “not settled”. A December 2025 street view (pano bqm5643n5oC3E-0PfZeung, looked at for shape only) shows a white return wall at the north end of 219 and no daylight between the two, but it does not settle it. | A site photo of the gap from the pavement, or a decision from the owner. |
| adj-6207 (bld-0029 / bld-0005, 234 and 238) | The survey says to close the gap at the street face. In the City outlines the two are 2.6 m apart only at the rear; at the street the fronts are about 7 m apart with a patio between. The app closes the rear and leaves the patio open. | Whether the 234 storefront really runs to 238 at the pavement. |
| sgn-6222 and sgn-6223 (bld-0026) | sgn-6223 is “[...]S”, white on orange-red, over 221 in December 2025, offered as possibly Lupe's. Its colours and place match the Farrell's panel of sgn-6222, and the catalog has Farrell's here today (occ-0038). The app draws one Farrell's panel and does not draw a second. | A clear view of the panel over 219–221. |
| sgn-6204 (bld-0025, 218) | “OGGI / WOOD FIRED” on the awning valance in April 2022. Oggi's sign is on 234 in December 2025 (sgn-6211) and no occupancy covers 218 after 2022. The awning is drawn with a plain valance. | Who is at 218 now. |
| sgn-6216, sgn-6219, sgn-6220, sgn-6206 | Words read only in April 2022, with no occupancy on record: the 201 law office fascia, PROforma at 211, the salon panel at 215 C and the lawyer's post sign at 230. Drawn as plain panels (the 211 window lettering is left off). | An occupancy row or a later view for each. |
| sgn-6213 (bld-0005) | “Island B[...]” is noted as likely Island Bistro but not matched. The app does not complete the name. | A view in which the awning script can be read. |
| sgn-6238 and occ-0022 (bld-0031) | The catalog has “The Anchor Bar”; both signs read “Anchor Tavern” (cfl-6207). The app letters what the signs say. | The business name on record. |
| sgn-6205 (bld-0025) | The position says “right end of 218-220”, which is the north end seen from the street, but the row is for 220, the south unit. The app keeps the sign over the 220 patio. | Which end the raised parapet is at. |
| sgn-6210 (bld-0028) | “South end wall of 232.” 232 and 234 share that wall, so the panel is drawn at the south end of the street front. | Whether the panel faces the street or the side. |
| clr-6211 (bld-0028) | The survey has light blue-grey siding in December 2025. The app's earlier reading of the 2015 and 2025 views was cream. The survey is used for 2026. | Nothing, unless the survey colour is of a different surface. |
| village-streetlights-2026.csv | Nine of thirteen rows are lidar candidates with no view. They are drawn as plain poles marked interpreted. Only four lamps are confirmed, so the street reads darker than it is. | Views for lgt-6201, 6203 and 6206 to 6212. |
| village-trees-2026.csv | The five City inventory rows (tre-6283 to 6287) have a height range and no crown size. They are drawn at 3.6 m, marked estimated. One lidar crown peak (tre-6212) lies in a travel lane and its trunk is moved 0.5 m to the lane edge. | Measured sizes for the inventory trees. |
| village-street-furniture-2026.csv | In the 300 block the `side` column reads opposite to the addresses (7-Eleven at 311 is listed W; items at 304 are listed E). Rows other than parking carry a nominal position on a line 9 m from the centreline, so only their station is used. Crosswalks, the median, kerb ramps, hydrants and signals are not recorded. | Corrected sides, and real positions where they matter. |
| Units without a sign row | 233 A (unt-3224), 337 (unt-3237), 330 to 340 (unt-3238 to 3240) have no sign row. 340 keeps the front from the owner's own reference. The others are drawn without a sign. | Sign rows where a sign exists. |

## Scene data for 2026 (added 2026-12-17)

Found while building `data/scene/buildings-2026.json` and `data/scene/street-2026.json` from the City outlines and the 2025 USGS lidar. Nothing under `research/` was changed.

| Record | What was seen | What would help |
|---|---|---|
| village-footprints-city-2026.geojson, bld-0023 (212) | The roof edge in the 2025 lidar lies 1.46 m from the outline: 0.85 m south and 1.19 m west, in the street's frame. | A check of the outline against the 2026 aerial, or a corrected outline. |
| village-footprints-city-2026.geojson, bld-0005 (238) | The roof edge lies 1.28 m from the outline (0.82 m north, 0.98 m west), and the lidar shows about 70 square metres of roof beyond it on the west side. The federal aerial shows the same. | The same, and whether the extra roof is part of the building record. |
| village-lidar-heights.csv, src-3205 | The 2025 lidar tiles sit 0.66 m from the City outlines as a whole (0.34 m west, 0.57 m north): NAD83(2011) against the WGS84 of the City layer. The app removes this before joining its own heights to outlines. The Village heights are taken from the research file as they stand; whether they were joined with or without such a shift is not known to the app. | A line in the dataset notes naming the datum of each layer, and whether the heights were joined after a datum shift. |
| City outlines with no building | Eight outlines in the surrounding blocks have no roof in the 2025 lidar (`removed` in the scene data: city-117567, city-263502, city-742456, city-8615 and four OpenStreetMap ways). None is a Village building. | Nothing for the Village. Noted in case the lot build-out work meets the same lots. |
| village-street-furniture-2026.csv, parking rows | The note gives stall angles of "45 to 60 degrees". The 2025 lidar's intensity shows the stall stripes directly: 64 stripes with a median of 45.7 degrees to the kerb. The app draws the measured lines. | The measured angle could replace the range. |
| village-street-furniture-2026.csv, fur-6225 to fur-6228 | As noted above, `side` reads opposite to the addresses in the 300 block. The app places the picnic tables and lattice fence at 304 on the west side and the bike rack and bollards at 311 (7-Eleven) on the east side. | Corrected `side` values. |
| village-street-furniture-2026.csv, all rows | Rows give a station along the street and no distance from the centreline. The app sets each item against the frontage its note names and marks the position as estimated. Curved kerb ends, arrows and symbols, the other utility poles and the lights over the 220 patio are not drawn. | An offset from the centreline or a point for each item. |
| village-colours-2026.csv, facade wording | The app reads brick and stucco from the words beside each colour ("buff brick (#C8A97E)"). Siding, ribbed panels and stone veneer are left plain. 205 to 209 names two finishes; only the chimney's brick could be matched to a drawn surface. | A material column for each surface, if the survey can give one. |
| City parking spaces (not in research) | The app reads the City's public parking-space points directly for the disabled-space markers and to check the stall count: 86 points lie on the boulevard between Barbados and Chippewa. | Whether research wants this layer in the catalog as a source. |

## Shared walls by date (added 2026-12-17)

The app now draws each touching pair from the year of its earliest dated evidence instead of 2026 only. Nothing under `research/` was changed.

| Record | What was seen | What would help |
|---|---|---|
| village-adjacency.csv, adj-6201 to adj-6205 | `image_date` is 2022-04 and `period` is "P5 present day" (October 2024 on). The app draws these five pairs touching from 2022, on the April 2022 view. For 2022 to September 2024 that is earlier than the row's stated period. | Confirmation that the April 2022 view dates the pair as touching, or an `observed_first` (and a `valid_from` where known) on each row. |
| village-adjacency.csv, adj-6206 and adj-6207 | `image_date` is 2025-12, and the lidar columns show roof across the gap (1.00 and 0.94). The app dates these from the lidar, flown January 2025 (src-3205), so they are drawn touching in 2025 and 2026. | Whether an earlier dated view shows 232/234 and 234/238, which would let them close before 2025. |
| village-adjacency.csv, adj-6209 and adj-6210 | No `image_date`. The rows rest on the lidar and the parcel lines. The app draws 205/211 and 211/215 touching from 2025. | A dated view of each joint. |
| village-adjacency.csv, lidar columns | The rows do not say which lidar survey the roof shares come from. The app takes it to be the newest in `village-lidar-heights.csv` (`valid_as_of` 2025-01), because the rows cite src-3205. | A `lidar_epoch` column on the rows. |


## Occupancy timeline (added 2026-12-17)

From showing every row of `archive/village-occupancy-timeline.csv` in its building. Nothing under `research/` was changed.

| Record | What was seen | What would help |
|---|---|---|
| Rows with `end_type` "open" | For occ-0077 (Rogut's), occ-0086 (Miyako South) and the pickleball courts at 337, the only 2026 record is a resident's recollection. The app reads these "recalled in 2026" and does not call them open. | `end_type` "last_observed" with the last dated sighting. |
| occ-0056 and occ-0091 | These belong to bld-0035 (124 Danube) and bld-0015 (115 E Davis), which are not among the 18 Village buildings. The app does not show them. | Whether the Village should include them. |
| occ-0001 and occ-0002 | Both are in the catalog for Bay Isle and missing from the timeline file. The app adds them. | Two rows in the file. |
| occ-0020, occ-0025, occ-0034, occ-0042 and occ-0045 | A dated record falls before the reported opening or after the reported closing (for example Islands Pizza, reported 2012 and listed in December 2010; Pink Flamingo, reported closed in May 2012 and recorded in June 2013). The app shows both. | Which to prefer, or a conflict record. |
| Titles in `catalog/sources.json` | src-0163, src-0185 and src-0189 name people, and 46 titles are X handles, most of them personal. The app rewords them. | A public title beside the working one. |
| bld-0005 | The National Register form gives August 1925 to April 1926, and the county gives 1925. The app shows the first and mentions the second. | Nothing needed. |
| ast-0053, 0055, 0058, 0060, 0062, 0063 | Each `url` opens an unrelated USF record: it holds the number of the picture's file. The titles match pages 1940, 1973, 1983, 1979, 1981 and 1980 (checked 2026-12-17). The app links to those. | The corrected `url` values. |

## Photographs by business (added 2026-12-17)

From placing every photograph on the card of its business. Nothing under `research/` was changed.

| Record | What was seen | What would help |
|---|---|---|
| ast-0054, ast-0059, ast-0061 (Chevron station, about 1970) and ast-0056 (Wee-Wash-It Launderette, about 1960) | All are CC BY 3.0 and could be shown, but neither business is placed at a building, so the Village cannot show them. | A building for biz-0024 and biz-0021, with evidence. |
| occ-0006 and ast-0094 to ast-0100 | Seven pharmacy pictures are in `village-photo-coverage.csv` and not in the timeline's `photo_assets`. The app links to them. | The same list in both files. |
| occ-0028 and ast-0092 | The Thai Island picture is only in the coverage file and has no date. The app links to it as undated. | A date. |
| ast-0087 (Duckweed, November 2022) | The picture is earlier than the reported opening in February 2023. The app shows both. | Nothing needed. |

## Island scene data for 2026 (added 2026-12-17)

Found while measuring the buildings outside the Village blocks for `data/scene/island-2026.json`. Nothing under `research/` was changed.

| Record | What was seen | What would help |
|---|---|---|
| src-3216, County parcel layer (`HC_Parcels`), field `tSTORIES` | The field is a total for the parcel, not a building's storey count. A parcel listed with 2 buildings and 7 storeys measures 6.4 m and 16.7 m in the 2025 lidar (`city-27588`, `city-112817`); one with 2 buildings and 9 storeys measures 26.1 m and 4.5 m (`city-755139`, `city-368629`); the hospital parcel lists 14 buildings and 75 storeys. The per-building file `hcpa-building-characteristics-2026-12-16.csv` comes from the building records and is not affected. | A line in the source notes that the parcel layer's `tSTORIES` and `tBLDGS` are parcel totals. |
| src-3216, storey counts against the lidar | On the 1,457 measured buildings that stand alone on their parcel, storeys at 3.2 m come within 3.2 m of the lidar median for 95 % and within 2 m for 67 %, and run 0.7 m low at the median. | Nothing needed. Noted for anyone estimating a height from the roll. |
| src-3201, City building footprints, island-wide | Of 1,881 measured buildings, 250 show roof beyond their outline in the 2025 lidar (the largest are rebuilt houses) and 135 outlines lie more than 1 m from their roof edges. 27 City outlines have no roof at all, 22 of them with no building on the County roll. Each is flagged or listed by id in `data/scene/island-2026.json` (`flags`, `removed`). | Nothing for the Village. Useful if the lot build-out work dates rebuilt houses: an outline older than its roof marks a rebuild. |
| Cleared and rebuilt lots (src-3201, src-3205, src-3216 together) | 35 mapped OpenStreetMap buildings have no City outline and no roof in the January 2025 lidar: cleared lots. On 7 of them the County roll lists a building dated 2024 to 2026, and on 3 City outlines with no roof it lists one dated 2025 or 2026. The ids are under `removed` and `flags` in the island file. | Nothing needed now. A ready list if research takes up teardowns and rebuilds. |
| OpenStreetMap heights on Davis Islands (not a research source) | Of 1,782 mapped buildings compared with a lidar height, 1,632 were more than 2 m off, 1,593 of them too tall: the median was mapped at 12.3 m and measures 4.65 m. The list is `docs/island-tagged-heights.md`. | A caution wherever a height or level count is taken from OpenStreetMap. |

## Resident Stories links (added 2026-12-19)

Found while connecting resident stories to every record they can be linked to. `research/` and `data/` were only read to resolve ids. Nothing was changed there.

| Record | What was seen | What would help |
|---|---|---|
| Proposed Yacht Club Section of Davis Islands | `research/datasets/old-tampa-photos/index.json` lists it under `extra_places` as `otp-place-yacht-club-section`, while `research/old-tampa-photos/catalog/places.json` gives the same place the stable id `plc-11002`. The app links stories only by stable research or gazetteer ids, so this place page offers no "Share your story" link and collects no memories. | Carry `plc-11002` as the place's id in the index (or as its `research_id`), so it links like every other place. |
| Village buildings and businesses | Before this pass only 1 of 18 Village buildings and 30 of 89 Village businesses could be chosen in the story editor, because the rest have no directory entry. The app now offers the others from the Village record by their `bld-` and `biz-` ids. | Nothing needed. Noted in case research adds directory entries for them later: links made now keep working, since they use the same ids. |

## The island-wide historical atlas (added 2026-12-19)

Found while building the dated land (G07) and the lot readings (G08) on `claude/historical-atlas-overnight`. Nothing under `research/` was changed; `research/manifest.sha256` is unchanged. Each item says what the atlas does today and what would let it do better. Ordered by what would change the most on the map.

| Record | What was seen | What would help |
|---|---|---|
| src-3206, the 1938-39 USDA mosaic | The atlas has no observed outline between the 1921 quad and the 1942 photographs, so 1928 to 1941 is inferred from the 1942 map less the airport-era pieces, and labelled inferred. The mosaic is already georeferenced by the County and registered by research to about 2 m (georeference-control.csv). | A traced 1938-39 shoreline with its control residual. It would replace thirteen inferred years with an observed outline and date the airport fill. |
| The making of the island, October 1924 to 1927 | No outline of any fill stage is known, so the atlas hatches the 1928 land as "being made" for the whole period and quotes clm-0044, clm-9915, clm-0107 and clm-0108. | Dated outlines of the fill in progress from plats recorded 1925 to 1927 (plat book and page), dated Burgert obliques that show a shore against a known building, or Stone & Webster progress reports. Even one dated stage per island would do. |
| zone-airport (24 acres) | The pieces of the 1942 outline outside the 1927 plan, mostly at the south end, are hatched from June 1934 to 1942 on the strength of clm-0049 and clm-0088. When each piece was made is not known. | Dates for the airport and seaplane basin fill: WPA or city project records, 1935 to 1937 dedication accounts, or a dated aerial. |
| bridge-1924 | The temporary wooden bridge (clm-0050, clm-9922, clm-9514) is drawn from the foot of De Leon Street to the north tip at ±60 m because no source maps its alignment. | A map, plat or dated photograph that shows where it landed on each shore. |
| clm-9512, the golf course | The nine-hole course opened 31 December 1928 with its Grand Canal crossing; it is not placed on the map. | Its extent from the 1938-39 mosaic or a plat, and its closing date as a dated claim. |
| USGS Tampa 1:25,000, 1947 (two scans) | Both scans were downloaded and checked, and not traced: the collar's source note was not read, so it is not known whether the sheet depicts anything later than the 1942 photographs of the 1944 edition. | The collar note read. If it depicts a 1946 or 1947 survey, it would give an observed outline for the post-war years. |
| The 1969 and 1981 photorevisions | The atlas dates each by its revision year. USGS photorevisions print the changes in purple from photographs whose date is usually not on the collar. | The date of the photographs used for each revision, from USGS records or the sheet's revision note. |
| 1927 plan registration | The plan's channel entrance at the south-east does not meet the canal end on the georeferenced preview; the fit is 11.5 m RMS on the closest 70% of the modern coast and 165.6 m across all points. | Georeference the full-resolution scan of the plan (research's fit used a preview), and state which points carry the large residuals. |
| cfl-5201 and clm-5201 | The conflict quotes the 1938-39 reading as 276 built and 567 unclear. The claim and the totals of lot-buildout-summary.csv give 286 built, 1,172 vacant and 528 unclear. The atlas publishes the claim's figures and the conflict's title and status, not its numbers. | Correct the figures in cfl-5201. |
| cfl-7201 | 74 lots read built in 1976 read unclear (71) or vacant (3) in the January 1982 frame. The atlas shows each reading as a range and names the conflict. | The by-eye reading of the 74 lots on the 1982 frame, as the conflict proposes. |
| Lots not classified | 23 lots in 1938-39 and 28 in 1957 are large parcels the model did not read (the hospital and airport among them). They are drawn as not read. | A hand reading of those parcels for each frame, or a note that they are deliberately left out. |
| snap-1981-82 | The snapshot id says 1981-82 and the frame is dated 12 January 1982. The atlas shows it in 1982 only. | Confirm the frame date; if it is 1982, an id that says so. |
| src-0025, Sanborn 1931 | The record says the Davis Islands sheets enter the US public domain on 1 January 2027. They are the first source that could give building footprints for any year before the lidar. | After that date, a traced footprint layer for 1931 with sheet numbers, and the 1931 to 1951 updated volumes (src-0035) checked for later pastes. Until then the atlas draws no building before the present except the Village records, the landmarks and the lot readings. |
| NOAA historical charts | No Coast Survey chart after T-177 (1874 to 1879) is used. Charts of Tampa Bay from the 1920s to 1950s may show the island's shore at dates the quads miss. | A list of NOAA Office of Coast Survey chart editions that cover Hillsborough Bay between 1925 and 1960, with their survey dates. |
| research/manifest.sha256 | `sha256sum -c` reports 11 files whose checksums no longer match: CHANGELOG.md, both village-media files, six reports (acquisition-queue, conflicts, coverage-report, gaps, next-assignment, research-log), stories/catalog/claims.json and tools/validate.py. main at 10cd398 reports the same 11; this branch changes nothing under `research/`. `validate.py` itself passes with no errors or warnings. | Regenerate the manifest after the last research commit, or say which files it is meant to pin. |
| roads-2026-wgs84.geojson | The 1966 bridge ramps are drawn from it. The geometry README says the download query and fetch date of the 410-segment file were not recorded, so its origin and date are to confirm. | The download query and date, so the bridge's source can be cited fully. |

## The conflict register as readers see it (added 2026-12-28)

Found while giving the chapter drawers of the creation series and After the Boom the public wording the timeline already used (`src/content/conflict-wording.json`). Nothing under `research/` was changed. The site shows the entries below in its own words, and keeps the register's words for each beside them in that file, so the build stops when the register changes them. Where the register is corrected, the site can print it as written again.

| Record | What was seen | What would help |
|---|---|---|
| cfl-0001 | The sides end "The City web page, and the current site story that cites it, say Big Grassy Key and Little Grassy Key." This site's story stopped saying so on 2026-12-15 (commit 5778ca0). | Drop "and the current site story that cites it", or date it ("this site's story until December 2026"). |
| cfl-0014 | The only coquina side is "The current site describes the terminal as coquina", which is no longer true: this site's coquina text was removed on 2026-12-15 (commit 5778ca0), and After the Boom has said Florida Keys limestone, after Kite-Powell, since 2026-12-20. The status "Material: the site should not say coquina without a source" is addressed to the editors. Meanwhile src-10025 (Kite-Powell, "Davis Islands, Then and Now: Tampa General Hospital and Peter O. Knight Airport", dicivic.org) records a "coquina terminal of the 1930s" in its examined scope. After the Boom says "Some later descriptions call the stone coquina" and cites cfl-0014. | Say whether src-10025 calls the terminal coquina. If it does, it is the coquina side, and the material dispute rests on two of Kite-Powell's accounts rather than on this site. |
| cfl-0005, cfl-0007, cfl-0015, cfl-1211, cfl-1215, cfl-9903 | Each status ends in an instruction to the editors: "Keep both.", "Do not publish a single area as measured.", "Use 'grew up in Tampa'.", "Prefer the 1927 contemporary figure for the opening announcement, and keep the others.", "Do not publish 832 as a measured survey.", "present all documented accounts with their sources". | A status that states the finding, with any instruction in a field of its own (for example "Editor note:"), so a page can print the status. |
| cfl-0012 | The status carries the working history: "Batch 3: ...", "found in batch 2", asset ids, and "The site's record 'D. P. Davis develops Bay Isle' should be reviewed." | The finding on its own: the date leans to the NRHP, the architect is open, and Elliott's proposal may have been an unbuilt scheme. |
| cfl-9404 | The status ends with an acquisition-queue item, "(A9401)". | The item in a field of its own. |
| cfl-9501 | The sides use markdown bold. | Plain text. |
| clm-9916 | The citation ends "cross-referenced with batch 22xx". The drawer of Three Hours on Franklin Street quotes it. | The records it was checked against, by id, or nothing. |
| clm-9906, clm-9914, clm-9930 | The values or citations name repository files: research/geography/predevelopment/natural-islands.geojson, research/geography/plans/young-1927-plan-outline.geojson, public/atlas.json and research/reports/storms-summary.md. The drawers of Two Muddy Islands, Raising an Island From the Bay and One-Third Built, and Gone at Sea quote them. | A source id for each dataset, so a drawer can cite it by name. |

## The walking tour (added 2026-12-28)

Found while every stop of `/tour` was rewritten and checked. Nothing under `research/` was changed. Where a photograph's date or credit is wrong in the archive and the tour prints it, the tour's own correction, with its reason, is in `data/tour/photo-corrections.json`. The archive page still shows the record as it stands, but for a photographer or a license, which it takes from the same file. Since December 30, 2026 the archive, the landmark panels, the branding page and the Village take the dates from there too. The archive and the panels print the library's date beside ours where the two differ.

| Record | What was seen | What would help |
|---|---|---|
| ast-9517 | Credited to "Wikimedia Commons contributor" under CC BY-SA 3.0. The Commons page (File:Spanish_apartments_davis_island.jpg) names Ebyabe and gives CC BY 2.5. | The photographer's name and the right license. Research has both for the same file as ast-9905. The archive prints them since December 29, 2026, and the landmark pages since December 30. The register also has 2007. ast-9905 has October 29, 2006, as has `data/scene/looks-by-hand-2026.json`, read from the Commons page on December 23, 2026. The site shows that day since December 30. |
| ast-9308, ast-9310, ast-9316 | Listed twice in the archive, once without the photographer. waterfront-media.csv has the names (FightingRaven531, DanTD and Eric Statzer). A Creative Commons license asks for the name. | Joined in the archive on December 29, 2026, with ast-9309, by `scripts/compile-photo-archive.mjs`. Research still holds both rows. |
| ast-9522 | Dated 1925. The library's record for item 4286 says April 1, 1926, and the finished Palace of Florence stands behind the crew. | The library's date. |
| ast-9523 | Labeled as Davis's Administration Building in 1925. It shows the 1938 terminal at Peter O. Knight Airport (library item 18827, January 9, 1938). | A new title, date and landmark. |
| ast-9524 | Dated 1925. The library's record for item 4356 says negative 21867, taken November 27, 1926. | The library's date. The tour had "About 1927" until December 30, 2026. |
| ast-13111 | Dated 1970. It shows the bridge finished in 1966 under construction. | A date of about 1965 or 1966. |
| ast-13117, clm-13109 | Dated 1973. Other accounts have the country club for sale in 1964 and gone by 1966, and houses stand on the lots from 1970. Old Tampa Photos also has "Davis Islands Country Club for sale-circa 1960- Skip Gandy" (`otp-index-inventory.json`), probably the same picture. | The two pictures compared, and the date reviewed against cfl-1311. The site has "1960s" since December 30, 2026. |
| ast-9515 | The archive page printed only 1926 until December 30, 2026, because it took the year column of landmarks-media.csv. The catalog (`research/landmarks/catalog/assets.json`) already has November 16, 1926, and the date is written on the negative. | The full date in landmarks-media.csv too. |
| ast-0013 | Dated February 4, 1925 on the archive page. The record's own date_assessment says that is the date of the copy negative. The view is from before October 1924. | The date of the view, marked as inferred. The archive page has printed it since December 30, 2026, with the library's date of the copy beside it. |
| ast-13650 to ast-13654 | Dated January 1, 1970. The bowling lanes closed in May 1965 and the Coliseum burned on January 26, 1967. | "Before June 1965", marked as inferred. The site has that for ast-13652 alone. |
| ast-13693, ast-13773, ast-13675, ast-13679, ast-13742, ast-13649 | January 1 of a year stands for "year only". Pages that print the full date show a false one. | The year alone. |
| ast-13644 | Titled as buildings on East Davis Boulevard and tagged to the Village. It shows the Palmerin and the Mirasol. | The landmark changed. |
| ast-0060, ast-0062, ast-0063 | Titled Davis Islands Pharmacy. The building is reported to carry a Florida Electric Supply sign. | A second look at full size. |
| ast-9504 | Members of the Merry Makers Club, May 23, 1931. Several of the men are reported to be in blackface. The tour does not use it. | The owner's decision on how the archive should present it. |
| ast-9528, ast-9508 | Marked `credited_link`, while other items of the same collection and years are marked public domain. The library's records for items 4612 and 7769 say public domain, no copyright in the United States. The tour does not use them. | A rights review, so that they match. |
| ast-0057, ast-0058 and the other Gandy photographs | Recorded as CC BY 3.0. The library's page for ast-0057 is reported to show a noncommercial badge beside that text. | The library's own answer on which applies. |
| The Merry Makers Club | The old tour put the clubhouse at Danube and Barbados avenues. City footprint city-317493 and the parcel put it at Danube and Chippewa, a block north. | Any record that repeats Barbados corrected. |
| cfl-9502, clm-8251 and the Coliseum's landmark story | Two notes on the same article by Kite-Powell read its $100,000 differently. cfl-9502 has it as the price of a sale in 1963. clm-8251 has it as what Harry Warner later asked the City for the empty hall, which the City declined. Both may be right. The article could not be opened for this work, so the tour gives only the offer to the City. | The article read again, and the notes and the landmark story made to agree. |
| 32 Aegean Avenue and 116 West Davis Boulevard | November 21, 2024 and August 15, 2025 are given as the days the houses came down. They are the dates of the permits (BDE-25-0443915 and BDE-25-0444493). A property record has the first signed off on January 6, 2025. | "Permit issued" and "demolished" kept apart. |
| Tampa General from the bridges | The old tour had it to the northwest. It is to the northeast (city footprint city-392785). | Nothing in the records to change. |
| lm-9508, gaz-040, gaz-048 | The country club's pin (27.92095, -82.45515) is about 140 m from where the clubhouse stood. The aerial of June 12, 1927 and lots 1960380000 and 1960385550 put it at the Luzon Avenue end of the block. | The point moved. |
| lm-9303, gaz-012, gaz-043 | The yacht club's pin (27.9085, -82.4501) is about 110 m from the clubhouse (city-272510, bld-9306). | The point moved. |
| The Mirasol's yacht basin | Described as east of the hotel, toward Seddon Channel. The 1926 and 1927 photographs and the plan put it behind the hotel, on the west. | The side corrected. |
| The seaplane basin | Described as dredged in the 1930s. Aerials of February 1938, March 1939 and July 1939 (ast-4231, ast-4232, ast-4236) show open water there. The arm of sand is new in ast-4276, and the ground beside it is being filled in ast-4238 (July 2, 1941). | A date of about 1941 for the arm. |
| Streets under the airfield | An aerial of about 1938 shows streets and a canal where the runways are, and one of 1957 does not. clm-12024 puts the filling of canals in the 1930s. | The filling dated from the frames between them. |
