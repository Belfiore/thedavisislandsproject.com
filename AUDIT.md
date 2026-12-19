# Audit: The Davis Islands Project

Written 16 Dec 2026 on branch `claude/platform-pass`, before any Phase 2 change. Nothing here has been pushed.

## 1. Summary

The research is far ahead of the site. Research holds 18 East Davis buildings, 95 occupancies, 113 businesses, 65 dated building states, lidar heights, city footprints, 24 storms and a full land-sales package. The site publishes one East Davis building, five occupancies (none after 1952), no storms and no sales.

The 3D street is a careful present-day study, but it is hand-coded. Signs, heights, setbacks and bays are literals in TypeScript with no research id, no date and no confidence. It only exists in 2026. Every earlier year shows an empty island with at most one marker.

The three largest problems, in order:

1. **Time.** No building, storefront or business is tied to a date range. The modern coastline stands in for 1926 to 1952, and the street cannot be shown for any past year.
2. **Accuracy.** Most one-storey buildings are drawn about 1 m too tall against the 2025 lidar. Four facades are buried inside their own walls. Several signs and details have no dated evidence. One storefront (Little Palm Café) is not in research at all.
3. **Connection.** Clicking a storefront shows nothing about who was there. The street, the place panel, the records page, the sources and the search do not link to each other, and two of them contradict the street ("occupancy unknown" beside a pharmacy sign).

Nothing blocks Phase 2. Five decisions for you are listed in section 12; I have chosen a default for each and will proceed on it.

## 2. Repository state

- The folder is a Codex worktree whose parent repository sits under `~/Documents`, which macOS would not let me read. I rebuilt a standalone Git repository in place from GitHub. The original pointer file is kept as `.git-codex-worktree-pointer`; removing `.git` and renaming it back undoes this. Codex's branch `codex/east-davis` at `0916514` is untouched in the original repository.
- History here: base `3c0d4ad`, Codex's street study re-applied (`6e893fd`), Safari slider crash fix (`530ca53`), merge of main with storms, lot sales and community research (`74ea627`), merge of main with the Village architecture research (`be48eb7`). Both merges were clean.
- No `.env` exists, so there is no Street View key. I viewed Street View in the browser for reference only and stored nothing.

### Baseline (after the first merge)

| Check | Result |
| --- | --- |
| `npm run typecheck` | pass |
| `npm test` | pass, 25 tests |
| Python unit tests | pass, 10 tests |
| `npm run build` | pass |
| `npm run test:e2e` (Chrome) | pass, 17 tests |
| `research/tools/validate.py` | 0 errors; schema checks skipped because `jsonschema` is not installed (0 errors with it installed, in a scratch environment) |

Not rerun yet after the second merge; that merge touched only `research/`.

## 3. What exists and works

- **Site shell.** Home, About, Explore (island atlas), Village, Village records, Archive (12 public-domain photographs with a zoom viewer), Stories, Places, Sources, a local-only community review store. Server-rendered pages are solid and the evidence labelling on them is consistent.
- **Evidence gate.** `scripts/compile-catalog.mjs` publishes an explicit allowlist and asserts rights, sources and dispute membership. Everything it publishes is cleared. Tests re-check rights at build.
- **Atlas.** On-demand WebGL rendering, low draw-call count, a working no-WebGL fallback, reduced-motion support, clean teardown.
- **Street walk.** 346 m of East Davis with 11 stops, a slider and a first-person camera. Station ranges match the mapped footprints within 0.3 m and odd and even sides are right.
- **Blender export.** `scripts/prepare-street.ts` and `scripts/east_davis.py` rebuild an editable scene from the same model.
- **Research tooling.** Validator, staging and export all pass; 133 of 133 manifest checksums match.

## 4. Broken, fragile or duplicated

| Area | Problem |
| --- | --- |
| Street model | A 450-line `switch` on OSM way ids (`src/atlas/street/fronts.ts`) holds every sign, colour and bay as literals. Heights and setbacks are a second literal table (`elevations.ts`). The Blender script holds a third copy of the names. |
| STOP signs | The four STOP letterings are emitted in street coordinates, not world coordinates, so the text renders about 600 m from the signs (`promenade.ts:109-114`). |
| Level of detail | The same East Davis building changes height by up to 13.7 m when zooming in, because the overview uses raw OSM height tags (304 is 17 m in the overview, 6.2 m close up). |
| Island massing | 1,967 of 2,077 buildings use an OSM height tag with a median of 12.2 m. Houses are very likely drawn too tall island-wide. |
| Year handling | Year-specific behaviour is literal years in five files. Explore and Village accept different year sets and silently swap an unsupported year for 2026, so a shared link can show the present under a past year. |
| Walk bar | The stop selector and Previous/Next follow the entry stop, not where you are standing. |
| Camera | Any resize (phone toolbar, rotation) snaps the camera back to the default view. |
| WebGL loss | A lost context is treated as a permanent failure with no restore. |
| Compiler | The occupancy contract (exactly one claim per occupancy) excludes 74 of 95 research occupancies by construction, so widening the allowlist cannot work. Conflicts are parsed from Markdown by regular expression. |
| Place records | Places are built by string surgery on building names. The airport place points at a building record. |
| Duplication | Two mesh pipelines, three spellings of "is the present year", identical Explore and Village page wrappers, the `ast-0036` special case five times. |
| Dead code | Unused CSS blocks and one unused export. |

## 5. Where the app drifts from research

| App says | Research says |
| --- | --- |
| 232 and 230 East Davis: "no cataloged occupancy or construction date" | bld-0028 with the pharmacy from 1949 (occ-0006) and 13 photo assets; bld-0027 with occ-0007 and occ-0086 |
| Village panel: "Current occupancy is unknown" | 15 tenants with dated 2025-26 observations |
| Bay Isle: current occupants not established | occ-0014, occ-0051, occ-0088 |
| Sign "LITTLE PALM CAFÉ", "205" | No record anywhere in `research/`. The newest dated view of 205 (Apr 2022) shows a plain tan shop |
| Sign "KIKI" | Business is "Kiki's Treats" (biz-0060); every dated view of 340 predates its 2026 opening |
| Signs for DI Coffee Bar, Plum Tree, Islands Pizza, Spartaco's, Anchor | Names are in licence records; research had no photo evidence of the signs (my survey saw Islands Pizza and Spartaco's in Dec 2025) |
| Plum Tree in the south bay of 215-217 | Recorded at 215; my survey puts the red awning on the south storefront, so the model may be right and the address order may not follow north to south. Unresolved |
| 11 equal bays at the Village Shops | 14 city address points from 221 to 245; frontage estimates between 3.4 and 9.3 m |
| Three bays at 304 | Five suites, A to E, with frontage estimates |
| Bay Isle address shown for every year | The address record is dated 1952 |
| 1879 heading "Grassy Island" | The name is from a 1924 source; the island was unnamed on the maps from 1874 to 1922 |
| About: "300 lots sold in three hours" | Open conflict: 300 or 306 (cfl-2201) |
| Archive link from the Garage photograph to the East Davis story | The story does not mention the garage |
| Root docs | Do not mention storms, lot sales, community submissions or the architecture package; counts in PROGRESS.md and INTAKE_REVIEW.md are stale |

Two research outputs would mislead a naive reader, and I will not read them naively: the "open as of 2026-12" flag includes Rogut's (dissolved 1978) and Miyako South (1970s) because a 2026 recollection date was stored as an observation date; and business-level dates disagree with occupancy rows for 29 businesses.

## 6. East Davis in 3D, building by building

Model height is the wall height in `elevations.ts`. Lidar is the 2025 estimate from research (parapet or eave, then the tallest element), error about 0.3 to 0.5 m. Survey notes are in Appendix A.

| Address | Record | Model | Lidar 2025 | Problems |
| --- | --- | --- | --- | --- |
| 201 | bld-0018 | 4.6 m | 3.5 / 3.6 | 1.1 m too tall. Facade set at 19 m while the north part of the outline is at 17.2 m, so 47% of the front is buried. Drawn as generic shops; it is a low office with piers and a flat fascia. |
| 202 Bank OZK | bld-0019 | 4.85 m | 4.7 / 6.5 | Wall height fine; entry block should reach about 6.5 m. Arcade and tower rest on Apr 2022 only, before the 2025 storm repair. Model setback 31.2 m against 27.7 m for the city outline. |
| 205-209 | bld-0020 | 4.3 m | 3.3 / 4.5 | 1 m too tall. Little Palm front has no research record and no date. Margaritas patio and brick tower are missing. |
| 210 | bld-0021 | 4.4 m | 3.3 / 3.7 | 1.1 m too tall. Green pent roof and patio are right in kind. |
| 211 | bld-0022 | 4.6 m | 4.0 / 5.1 | 0.6 m too tall. Drawn as generic shops; it is buff brick with large windows and a flat metal canopy. |
| 212-216 | bld-0023 | 4.45 m | 3.8 / 4.5 | 0.6 m too tall. Which half holds the coffee bar is disputed in research (cfl-0026). |
| 215-217 | bld-0024 | 4.6 m | 3.3 / 3.4 | 1.3 m too tall. Three address points (A, B, C); model has two shops. |
| 218-220 | bld-0025 | 5.2 m | 4.0 / 4.1 | 1.2 m too tall. Three bays drawn; two addresses. Patio in front of 220 missing. |
| 219-245 Village Shops | bld-0026 | 4.75 m | 3.8 / 4.8 | Wall 1 m too tall (the roof band top matches the 4.8 m). Eleven invented equal bays and a sloped canopy; the real front is a colonnade of about 22 column bays. Its look changed three times since 2015 (Appendix A). The south bay steps back 1.1 m. |
| 230 | bld-0027 | 7.65 m | 6.3 / 7.1 | 1.4 m too tall. |
| 232 Pharmacy | bld-0028 | 4.45 m | 3.4 / 3.5 | 1 m too tall. Mansard and gable are right in kind. |
| 234-236 | bld-0029 | 7.15 m | 6.4 / 6.6 | 0.8 m too tall. Whether 236 is here or in Bay Isle is disputed (cfl-3201). |
| 238 Bay Isle | bld-0005 | 8.45 m | 7.2 / 9.0 | Wall 1.2 m too tall; towers should reach about 9 m. Arcade built about 2.6 m in front of the mapped wall. Arch counts, quoins and balcony go beyond anything dated in research. |
| 302 | bld-0030 | 5.1 m | 6.2 / 8.9 | Drawn as generic shops; it is a gabled building with arched openings behind a forecourt, ridge near 8.9 m. Present building dates from 1995; an earlier station stood there. |
| 304 | bld-0031 | 6.2 m | 4.5 / 7.0 | Wall 1.7 m too tall; the hip roofs reach 7 m. Porches placed wrongly; annex is at stations 255 to 262. Five suites, not three. |
| 311 | bld-0032 | 5.2 m | 5.4 / 5.6 | Height fine. 66% of the store front is buried (setback 26.8 m against 26.2 m). Brand stripes rest on a 2007 view. Present building dates from 1996. |
| 337 | bld-0033 | 5.2 m | 3.7 / 6.5 | Eave 1.5 m too tall. 91% of the front is buried (setback 24.2 m against 21.0 and 23.6 m). Drawn as generic shops; it is a tile-roofed former bank. The north structure is a drive-through canopy, drawn as a solid block and 95% buried. |
| 340 | bld-0034 | 4.4 m | 4.5 / 4.6 | Height fine. The outline is overridden by a hard-coded rectangle that moves the wall 0.65 m. The Kiki's front rests on one undated image. |

Also: one mapped building on the even side (way 522962345, stations 191.5 to 198.5) is not modelled close up and stands 10.9 m tall in the overview.

### The street itself

- Right: two lanes, double yellow centre line, no median, angled parking both sides, brick crossings at Biscayne and the south end, gooseneck lamps.
- Wrong or unsupported: lamp, tree, table and rack positions are hand-placed with no source; the STOP lettering bug above; kerb bulb-outs with oaks are not modelled; none of it is dated, and all of it is present-day.
- Scale: the road slab is 21.2 m kerb to kerb. Research now gives each building's setback from the city centre line, which lets me check the slab width and the sidewalk depth instead of assuming them.

## 7. Time

- The modern town, including the street, is visible only for 2026. That avoids backdating the street, but it means no past year shows anything on East Davis.
- The 2026 coastline is drawn as solid land for 1926 to 1952, against a claim shown in the same view (the south was open water in February 1926).
- A place is shown in a past year only if a hand-picked claim starts in that exact year. Bay Isle appears in 1926 and 1952 and vanishes in between; the pool and airport never appear before 2026.
- Research now answers this properly. ADR-3202 records 65 dated building states across five periods, each attribute with its own confidence, and says plainly that nothing may be copied back from a later state. In the 1938-39 aerial, 17 of the 18 present buildings do not exist. Before 2000 almost every facade is unknown.
- My survey adds dated present-era looks that research has not read yet: the Village Shops in 2015, 2022 and 2025; 302 in 2014 and 2024; 340 in 2020 and 2024; 205 in 2022.

## 8. How the parts fail to connect

| From | Missing link |
| --- | --- |
| Storefront in 3D | No business, no dates, no sources. Selecting a front building does not even highlight it. |
| Place panel | Shows the OSM way number, not the building record. No occupancy history. |
| Village records | Five businesses, two of them not in the Village (Mirasol Hotel, Davis Islands Garage). |
| Timeline | No storms, no land sales, no construction or demolition events. Nothing in `src/` mentions a storm or a sale. |
| Sources page | 16 of 243 sources; citations skip it and go straight off-site. |
| Search | Finds none of the businesses signed on the street, no claims, sources, buildings or events. |
| Photographs | 12 of 47 cleared photographs shown. Eight of the 12 have no place or map link. No link-only references to Street View or other dated photos. |
| Community | "Share a memory" leads to "Submissions are closed" in a public build. ADR-0009 is still a proposal. |

## 9. Quality

- **Performance.** The 183k-triangle street mesh is built in one go inside a paint, mid-flight (108 ms in Node, more on a phone). Window details are rebuilt every 100 m of pan and are larger than the base mesh. The shadow map re-renders on every paint.
- **Accessibility.** Text contrast passes AA everywhere. The focus ring fails 3:1 on ink and on the map. `/explore` and `/village` render only "Loading the atlas…" on the server, with no heading. Focus is dropped when the panel closes. No keyboard pan. Heading levels skip on six pages. Photo credit links are not recognisable as links.
- **Mobile.** Header targets are 21 to 27 px, some text is 8 to 10 px, the walk has no pinch zoom, and the map can trap page scroll on short screens. None of this is verified on a device.
- **Loading and errors.** Good states for the atlas, images and community store. No route-level error boundary, no `robots`.
- **Design.** 53 hex literals against 6 colour tokens, 16 breakpoints, About has a private palette. Archival photographs are tinted, cropped and scaled in cards against DESIGN.md, and the viewer zooms a 703 px scan to 300%.

## 10. Tests

- 25 unit, 10 Python and 17 browser tests pass, but none ties the street to research. A blank street would pass.
- Three tests assert the gaps as correct (no pharmacy in search, no observations in 2026, Bay Isle absent in 1927).
- The year logic has one test, for one place.
- No accessibility scan, no keyboard journey, no failure-path tests for the compiler.
- This branch has never run in CI.

## 11. Research issues found

These go to `RESEARCH_FEEDBACK.md`; I will not edit `research/`.

- Ten of eleven Gandy photograph links open unrelated items (item number is off by 999).
- Recollection dates stored as observation dates (occ-0077, occ-0086, occ-0094, occ-0095), which makes long-gone businesses read as open.
- Little Palm Café at 205 has no record.
- The Village Shops' present state is recorded as one state from 2008; it changed look at least twice since 2015.
- Facades, doors, signs and colours are unread for every building; the panoramas listed in Appendix A would fill many of them.
- A committed dataset contains expired signed download links.
- Five library images are committed under `research/auction/images/` against the stated storage rule.
- Earlier structures at 302 and 311 have no building records, so their tenants attach to buildings built decades later.
- The Coliseum (bld-0006) has no location or event records in the catalog.

## 12. Decisions for you

I will proceed on the default in each case. Say so if you want it otherwise.

| Decision | Default |
| --- | --- |
| Publish all Village buildings, occupancies and observations, labelled by evidence class, instead of the five on the old allowlist | Yes. The brief asks for it. Recollections and unverified items are shown labelled, never as fact. Permit wording and owner names stay out. |
| Little Palm Café | Keep the storefront for the present only, labelled as outside the research catalog, and show the dated Apr 2022 front before it. |
| Parcel-level storm figures (modelled flood depth per building) | Show for the commercial buildings on East Davis only, labelled "modelled". Nothing for homes. |
| Community submissions (ADR-0009, still proposed) | "Photo wanted" badges and a static list only. No form, no upload, no backend. |
| Canonical domain | Leave as it is in code (davisislandsproject.com). |

## 13. Plan, highest impact on accuracy first

1. **One Village record, compiled from research.** Buildings, dated states, lidar heights, city outlines, units, occupancies with every dated observation, businesses, sources, events, storms, land sales and the photo-wanted list. Rule-based, with rights and privacy assertions, replacing the hand allowlist for the Village.
2. **Time rules as pure, tested functions.** Does the building stand; which state covers the year; which appearance was observed at or before it; who was observed there. Unknown stays unknown. Nothing is carried back.
3. **A data-driven street.** A typed record per building: research id, mapped outlines, facade line from the measured outline, lidar height, and dated appearances each with its source, the photo date matched and a confidence per aspect. The facade builder reads that record. Fix the buried facades, the heights, the bays and the unsupported signs. Fix the STOP lettering and overview heights.
4. **Time in the scene.** Any year from 1925 to 2026 on the Village timeline. Before a building's start it is absent; with dated evidence it is drawn as observed and labelled with the date; otherwise it is a plain outlined mass labelled unknown. The Coliseum fire and demolition, the 2008 strip rebuild and the 1995 and 1996 rebuilds are events on the timeline. The modern coast becomes an outline in past years.
5. **Connections.** Clicking a storefront opens the building record: states, tenants over time with dates, evidence class and sources, storms that reached it, photographs or links, and "photo wanted" badges. Storm and land-sale events on the timeline. Search covers all of it.
6. **Storm layer** following ANIMATION_SPEC.md, measured and modelled layers labelled apart, if there is room.
7. **Quality.** Off-thread street build, shadow updates on demand, resize and context-loss fixes, server-rendered legend, focus handling, touch targets, tokens.
8. **Blender.** Drive the export from the same record and regenerate the scene.

## 14. What this audit did not check

- No phone or tablet was used; mobile findings come from CSS and code.
- Frame times were measured in Node, not in a browser.
- Fourteen background readers covered docs, research and code. Their findings on occupancy were independently re-checked (15 of 16 confirmed, one corrected). Checks of the other areas, and three reader reports (street code, visual design, user journeys), had not finished when this was written; I read the street code myself. Anything material from them will be added here.
- Street View was viewed at 800 px. Counts of arches and columns are approximate and are recorded as such.

## Appendix A. Street survey notes (16 Dec 2026)

Status: notes only. Reference viewing of Google Street View in the browser; nothing downloaded or stored, no imagery used. Capture months are Google's. Stations are metres south along the boulevard, as in `src/atlas/street/route.ts`.

#### Which footprint is which (resolves an open question in the first pass)

- 218–220 (way 522963686, stations 62.5–92.4) is the low building set back behind a parking court. "220 East" has a patio with umbrellas in front of its south part.
- 230 (way 522963684, 92.5–100.6) is the narrow two-storey front with a brown wood-slat upper panel, white base and a blue barrel awning over the door.

#### West (even) side, north to south

- 202 Bank OZK, Apr 2022: one storey, pale stucco, far back behind a forecourt. Arcade wing of four visible arches, then a taller entry block with two arches, a terracotta tile hip roof and the sign above the arch. Pylon sign at the street.
- 210, Apr 2022: green metal pent roof over an open front with a planted patio, at the sidewalk.
- 212–216, Apr 2022: dark front under a deep black canopy on white posts; DI Coffee Bar sign at the south end, white-painted side wall.
- 232 Pharmacy, Sep 2015 and Dec 2025: pale siding, grey-blue shingled mansard with a central gable carrying the sign, small-paned bay windows, a Post Office sign on the north bay. Unchanged between the two dates.
- 234–236, Dec 2025: two-storey white front, round sign on the upper floor, shingled pent continuing over the ground floor, red door, patio with red umbrellas to the south. In Sep 2015 the ground floor was painted yellow.
- 238 Bay Isle, Dec 2025: two-storey warm yellow stucco, ground-floor arches, black barrel awning with a palm logo at the entry, wrought-iron balcony above, northmost arch in red and green, garden and fountain to the south, arches continuing along Biscayne.
- 302, Apr 2014: front-facing gable signed "Handy", five arched openings, pale walls. Jul 2024: same form, blue metal roof, signed "Duckweed Urban Grocery". Mural on the north wall of 304.
- 304, Jul 2024: tall one-storey yellow stucco with three blue standing-seam hip roofs over the storefronts (the model's three hips are right; the research's five tenant spaces sit under them). Green pub front at the south end.
- 340, Jan 2020: white building with a blue roof and feather flags. Jul 2024: white, dark shingled mansard band, two glass roll-up doors, golf-cart rental sign. Three dated looks before Kiki's.

#### East (odd) side, north to south

- 201, Apr 2022: low flat-roofed office, tan with vertical piers and a projecting flat fascia, recessed glass entry near the sidewalk, parking to the south.
- 205, Apr 2022: small tan stucco shop, two square dark-framed windows and a door at the right. Not the white Little Palm front in the model.
- 207–209, May 2018 and Apr 2022: open patio with umbrellas, dark front, pale-green sign panel, buff brick tower behind. Unchanged between the two dates.
- 211, May 2018 and Apr 2022: buff brick, large shop windows, flat dark metal canopy on thin posts.
- 215–217, Apr 2022: red-brown brick, two storefronts; the red awning is on the south one (about stations 83–89).
- 219–241 Village Shops: three dated looks.
  - Sep 2015: terracotta-red metal roof band, round white columns.
  - Apr 2022: orange roof band, round white columns.
  - Dec 2025: dark navy standing-seam roof band, square white columns.
  - Column spacing is about 3.05 m, so about 22 column bays over 67.3 m (approximate, counted view by view). Sign positions in Dec 2025: Farrell's near station 101, Grecian Island near 106, Islands Pizza near 135, Spartaco's near 148.
- 311, Jul 2024: fuel canopy to the north (white with an orange, green and red stripe), tan store with a dark band at the south of the lot.
- 337, Jul 2024: tan stucco, terracotta barrel-tile roof; the north structure is an arcaded drive-through canopy with its own tile roof.

#### Not yet looked at

- The Nov 2007 view at 311 did not load a usable image.
- 201's south wing, the Biscayne side of Bay Isle and the south crossing still need a straight-on look.

## Follow-up · after Phase 2

Addressed on `claude/platform-pass`: the modern front is no longer shown for past years; every building is drawn on its measured outline at its surveyed height; the street model covers and labels all 18 research buildings; a storefront opens its business history with dates, evidence classes and sources; storms and land sales are on the Village timeline; the Safari slider crash is fixed and the year slider uses the same safeguard. The research issues in section 11 are in [RESEARCH_FEEDBACK.md](RESEARCH_FEEDBACK.md).

Still open from this audit: the island atlas outside the Village keeps its dated stops and its 2026 map; the directory and search still read the older catalog file as well as the new Village record; no accessibility scan or CI run exists; the public statements listed in section 5 are unchanged unless noted below. The street, interface and journeys reader reports of the audit workflow did not return, so those sections rest on direct inspection alone.


## Follow-up · historical atlas, 19 Dec 2026

Checked again on `claude/historical-atlas-overnight`. Each row says what was verified, and how.

| Audit item | Now |
| --- | --- |
| Time: "The modern coastline stands in for 1926 to 1952" | Resolved. Every year draws the land of its own dated record (1879, 1921, the 1924 to 1927 dredging, inferred 1928 to 1941, USGS 1942, 1954, 1969, 1981, 1995, and today's coast), carried forward and labelled where a year has no map, never carried back. Before this branch, main drew 1952 on today's coast with today's shallows. Unit tests check the rule for every year from 1879 to the present; browser tests check each record year draws its own outline. |
| STOP signs (`promenade.ts:109-114`) | Already fixed on main by 7d9d51f (the lettering's corners go through the street frame's `point`). A unit test now checks that each STOP lettering sits within 0.6 m of a red sign face. |
| Island massing: 1,967 buildings at OSM tags, median 12.2 m | No longer drawn. `replaced()` hides every mapped block but the pool's. Today's island stands on 1,885 measured buildings: 1,881 at their January 2025 lidar median and 4 at the roll's storeys, median 5.2 m, 90th percentile 9.5 m, on City outlines (1,801) or OpenStreetMap outlines (84). They are drawn for the present only. |
| Follow-up after Phase 2: "the island atlas outside the Village keeps its dated stops and its 2026 map" | Resolved. The timeline has 21 record years (every dated map, the dredging, the airport fill, the bridges and the seven lot readings); any year in between can be chosen, and the panel says which record it is drawn from. |
| Follow-up: no accessibility scan | axe-core 4 (WCAG 2.0 and 2.1, A and AA) was run on `/explore` for 1879, 1926, 1938, 1957 with Compare, 1969 and today, `/sources` and `/places`, at 1440 x 900 and 390 x 844, with the canvas excluded. It found two problems, both fixed: unbuilt landmark rows faded to 2.3 to 2.7:1 contrast, and five pins whose visible label was not in their accessible name. It now reports none. The scan is not in CI. |
| Mobile | At 390 x 844 no page scanned scrolls sideways. The record strip scrolls and brings the chosen year into view; the year panel and its key sit under the map. |
| Console errors | None from the app on the pages scanned. Two kinds of failed request remain: archive images whose hosts this sandbox blocks (403), and `GET /api/community?scope=status` (404) from the header's account UI, which has no backend in a local build. Neither is changed here. |
| Camera | Changing the year no longer flies the camera back to its framing. It moves only when the selection or a camera link changes. |

New, and not fixed:

- **Headless capture of a scrolling record strip.** In headless Chromium with SwiftShader, a full-page screenshot taken while the record strip overflowed showed a band of the map's teal background across the canvas. It was not seen in clipped captures or in a browser window. The strip now fits at 1440 px, which removed it there; at widths where the strip scrolls it may still appear in that kind of capture.
- **Flaky test.** `identity.spec.ts` "the story panel resizes..." failed once in five runs on this machine (a resize handle's `aria-valuenow` after a key press) and passed on each rerun. It does not touch the atlas code changed here.

## Follow-up · explore sidebar, 19 Dec 2026

Checked on `claude/practical-ramanujan-3nvlp5`.

| Item | Now |
| --- | --- |
| Owner: the map jumps from an empty 1952 to a full island today | Explained and changed. Lots were drawn only in the 8 photographed years and buildings only today. Between two readings the earlier is now drawn and the next one's new lots are marked; today's buildings are still not drawn in the past. See DECISIONS.md. |
| Owner: hovering an event's red diamond does nothing | Fixed. The pin had no hover state and the hover style turned the diamond into a square. It now names itself and stays a diamond. An event opens in any year from its own, and stands beside a landmark pin at the same spot so both can be clicked. |
| Owner: sidebar disorganised | Replaced by one list of switches ("On the map"), then Places and About the year as tabs. See DECISIONS.md. |
| Accessibility | axe-core (WCAG 2.1 A and AA) on `/explore` in six states at both sizes: the new chip counts were 4.2:1 and are now 5.5:1. |

New, and not fixed:

- **Archive photograph link name.** In the year record (`src/components/archive.tsx`, used by `period.tsx`), a photograph's link is named "View photograph · <title>". When the picture cannot load, its fallback text is visible inside the link but not in that name (axe `label-content-name-mismatch`, seen for `/archive/7769` in 1952 and `/archive/4262` in 1926). It shows only when the image host is unreachable, as in this sandbox. Older than this branch.

