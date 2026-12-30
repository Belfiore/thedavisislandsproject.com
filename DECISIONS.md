# Decisions · 2026-12-15

## Start with one metric scene

The initial experiment joined two OSM coastlines, projected 2,077 outlines from the real extract and tested triangulation with Three.js. It produced 10,582 cap triangles across the tested buildings, land and other areas. Two orthographic views confirmed that one view can frame the island with the airport and Village in the same frame. The experiment exposed the need for camera-specific framing on narrow displays. Reproduce the underlying geographic extract with [G01](DATA_SOURCES.md). The application now exercises the same projection with picking, extrusions and zoom-dependent details.

| Option | Fit and trade-off |
|---|---|
| Three.js with WebGL and OrbitControls | Chosen. One camera and coordinate system, direct control over changing ground meshes, materials, GLB upgrades and feature picking. We own projection, labels and future spatial streaming. MIT. |
| React Three Fiber and Drei | Useful for a large catalog of composable interactive models. For the current few batches they add a renderer lifecycle and dependencies without simplifying the data conversion. |
| MapLibre GL JS and deck.gl | Strong for tiled basemaps, street labels, large thematic layers and conventional pan/zoom. A changing coastline, tilted miniature and detailed storefronts would still need custom meshes and camera integration. Keep as options for future 2D layers. |
| CesiumJS | Planet-scale georeferencing, terrain and streamed 3D Tiles are valuable for regional coverage. Extra precision machinery and asset pipeline are hard to justify for a neighborhood. Evaluate asset licenses separately from any rendering library. |
| WebGPU | Revisit when profiling identifies a bottleneck and the device matrix supports it. A directory remains available when WebGL fails. |

No paid basemap, hosted tile service or remote geocoder is needed. Procedural geometry keeps delivery small. Use Blender only for well-sourced landmarks or reusable facade parts. Require a model manifest, local transform, scale, revision, attribution, low-detail alternative and reference photos before acceptance.

## Separate publication from research

Next.js App Router, strict TypeScript and plain CSS provide server-generated HTML, controlled typography and a small interactive surface. Three.js is an on-demand import. CSS variables cover the current design vocabulary. No second styling runtime or CMS is needed for five place records.

Use standard-library Python for small deterministic imports. Move complex reprojection, geometry repair and raster alignment to pinned GDAL, PyProj and Shapely tooling when those inputs arrive. Inspect control points and topology in QGIS. GeoPackage is a useful handoff container. GeoJSON is the normalized spatial interchange. Keep large originals and generated models in controlled object storage with hashes and rights metadata when provisioned. Git holds reviewed web derivatives and recipes.

PostgreSQL/PostGIS supports spatial joins, range queries and durable constraints. Supabase is a candidate for a hosted database, email accounts, private assets and policy enforcement. First build and test limited roles, moderation, retention and a one-way approved export locally. Authentication, notification delivery and administration need explicit application design. The initial site has no database credentials or public mutation path. Vercel is a candidate for future Next.js hosting. No cloud project, production domain or deployment has been configured.

# Decisions · 2026-12-16

## One compiled Village record

`scripts/compile-village.mjs` projects the research files for the 18 East Davis buildings into one generated file that the app reads: buildings, dated states, changes, units, businesses, occupancies, storms, land sales, photographs and sources. The compiler fails if a cited source is missing, and it publishes no permit wording, owner names or storage links. The app never reads `research/` at run time and never edits it.

## A building's look belongs to its dates

Each building has a list of looks. A look is drawn only for years inside the range of the dated views it was matched to. After the newest look's last view it is still drawn, labelled "Last seen" with the month. A year before the first look, or between two different looks, shows a plain see-through block of nominal height with no facade. A year before the building is recorded shows nothing, and a lot that held an earlier building shows only the site. The rule lives in `src/atlas/street/looks.ts` and is tested for every year from 1925.

Considered and rejected: fading the modern front back in time, or drawing a "typical" mid-century storefront. Both would invent appearance.

## Measured where there is a measurement

Footprints come from the City of Tampa outlines (2026) and wall heights from the 2025 lidar survey. Both are marked measured only for the years they describe. Used for an earlier year they are marked approximate: the outline then only marks where the building stood. Storefronts, colours and signs come from dated street views and photographs and carry their own confidence level. The levels are data on each look, and the interface shows them beside the building.

## Lettering needs a sighting

A sign is lettered only when research has a dated sighting of that business in that building in the year shown. The wording comes from the research business name. Street views inform position and colour only. No street-view imagery is used as a texture.

## Street furniture from its first dated view

Lane paint, parking, crossings, lamps and trees are drawn from April 2022, the first dated view the layout was matched to. Earlier years show the carriageway and pavements alone. Surrounding blocks come from the 2026 map and are hidden in earlier years.

## Storms: measured and modelled stay apart

Hurricane Helene shows the hourly water level at the East Bay tide gauge as measured, and the depth at each building as modelled (gauge level minus lidar ground height), with the research wording on screen. Water is drawn at buildings only, to each building's own depth. Street depth is not modelled, so it is not drawn. Hurricane Milton, the track, outages and demolitions from the research animation notes are not built yet.

## Community hooks without a backend

A business with no dated photograph, and a building in a year with no dated view, show a "Photo wanted" marker that links to the existing community page. No submission is stored or sent. ADR-0009 stays proposed.

## Repository state on this machine

The Codex worktree's Git pointer could not be reached from this session's sandbox. The pointer file was renamed to `.git-codex-worktree-pointer` (ignored locally) and a standalone repository was created in the same folder on branch `claude/platform-pass`, with the GitHub repository as `origin`. Nothing was pushed. To return to the Codex worktree, delete `.git` and rename the pointer back to `.git`.

## Shared walls stand on the parcel line, for the present street only

*Changed in part on 2026-12-17: the walls now follow their own dates. See "Each shared wall closes from the year of its own evidence" below. The rest of this section stands.*

The City outlines leave slots of 0.4 to 2.6 m between ten pairs of neighbours that the owner reports as touching (16 December 2026). For the present year the model sets both facing walls on the assessor's parcel line between them, moving no corner more than 1.6 m. The City outline stays in the compiled record unchanged. Each moved wall is recorded on the building as an interpretation, with the parcel dataset and its source, and is shown that way in the panel and in the Blender scene. Earlier years keep the City outline as it is: a 2026 parcel line and a 2026 field note say nothing about 1960.

Considered and rejected: closing the slots by stretching one building over the other, which would need a guess at whose wall it is; and editing the outline in the data, which would hide the difference between what was measured and what was inferred.

The pair list lives in `src/content/village-adjacency.json` until research delivers `village-adjacency.csv`. At 234 and 238 the walls meet at the rear only. The patio between their street fronts is open in the December 2025 view and stays open.

## One street model, with the first study's detail

`codex/east-davis` is merged. Its 19 files were already on this branch unchanged, so the merge keeps this branch's tree. Four buildings are Codex's hand-built models, refitted to the measured widths and heights: Bank OZK, Little Palm, Bay Isle and Kiki's. For the other fourteen Codex drew a generic shop row, and this branch's building-specific fronts are kept. Detail that the quality pass had removed is restored from Codex: full oak canopies, parapets with copings, café tables, the awnings and sign at 234, and the number at 340. Heights stay at the lidar survey values, which are 0.5 to 1.4 m lower than Codex's estimates.

## The street survey is the present street, and only that

Research delivered a street survey on 17 December 2026 (`research/datasets/streetscape/`, branch `research/village-frontage-signage`, merged at `780932d`). `npm run catalog` compiles it to `src/content/streetscape.generated.json` and the scene reads it from there. It is used for the year 2026 and for no other year: `surveyed(year)` is true only for the present. The years 2022 to 2025 keep the looks, planting and lamps read by eye from the dated views.

Shared walls now come from the survey's `village-adjacency.csv`: nine pairs touch, four gaps are real. One pair is not settled. The owner's note lists 215 and 219 as touching. The survey found open ground in part of the gap and says not to close it. The scene leaves it open and both the panel and `openWalls` mark it as disputed, so closing it later is a one-line change to the pair list.

Trees and street lights are placed from the survey rows, each as a copy of a shared prototype with its `tre-` or `lgt-` id, date and confidence. A light that the survey has only as a lidar candidate is a plain pale pole marked interpreted, never a lamp.

## Signs letter what was read, and say when it was read

For 2026 every row of `village-signage-2026.csv` is either drawn or listed in `undrawn` with the reason (`src/atlas/street/today.ts`). The rules:

- A line is lettered only if the survey read it in full, or it is the name of the catalog business the survey matched the sign to. A partly read name is never completed: the 238 awning keeps its street number and not “Island B…”.
- No logo is copied. A brand panel is a plain panel in its colours with the name in plain type.
- The survey's views run from April 2022 to December 2025. Words read in a view from the last two years are lettered, the same allowance (`grace`) the occupancy record uses. Words seen only in the April 2022 view are lettered when the catalog still has that business in the building today (Bank OZK, Thai Island, 220 East, Plum Tree, Farrell's). Otherwise the panel is drawn in its colours without words: the 201 fascia, the 218 awning valance, the 215 C panel, the 230 post sign, and the 211 window lettering is left off.
- Each sign is its own part with source, date and confidence, in the web scene and in the Blender file.

Considered and rejected: lettering every legible row whatever its date. The 218 awning read “OGGI / WOOD FIRED” in April 2022, and by December 2025 Oggi's sign is on 234. Lettering both would show a business in two places on the strength of a four-year-old view.

Survey colours are estimates from street views, so they are drawn slightly muted (`soft()`), and the confidence for colour stays “approximate”. Where the survey and the earlier reading of the same view disagree (232 is blue-grey siding in the survey, cream in the first reading; 210's sign is on the parapet band, not the roof edge) the survey wins for 2026.

## The present-day scene is built from one data file, and the mapped blocks give way to it

`data/scene/buildings-2026.json` holds every building drawn for 2026 in the Village and one block around it: outline, height, storeys, roof form, source and confidence. `scripts/scene/` builds it; `scripts/compile-scene.mjs` checks it and the app reads it through `src/content/scene.ts`. Inside the covered area the OpenStreetMap blocks are no longer drawn for the present day: their heights were tags or defaults, and 173 of 185 stood more than 2 m too tall (`docs/scene-removed-blocks.md`). The rules:

- **Outlines** come from the research file for the 18 Village buildings, then the City's public layer, then OpenStreetMap where the City has none (flagged). Ten roofs the lidar shows clearly, over 60 square metres and in neither source, are traced from the lidar and marked interpreted. This goes one step beyond the three sources the brief lists; the alternative was to leave standing buildings out.
- **Heights** are the median lidar return on the roof minus the ground beside it; the Village buildings take theirs from the research lidar file. One outline (city-3299) has no roof returns and falls back to the County roll's storey count times 3.2 m, marked estimated and flagged as possibly cleared. Only the storey count and year built are read from the County parcel layer, never an owner field. Elsewhere storeys are the wall height at 3.2 m a storey, marked estimated.
- **The lidar is shifted 0.66 m** (0.335 m west, 0.572 m north) before any join: the tiles are in NAD83(2011) and the City layers in WGS84. The figure is read from the City server's own reprojection of three outlines, which agree to the millimetre. Without it the outlines fit the lidar roofs best when slid 0.5 to 0.75 m along the street.
- **Roof form** is read from the slope of the returns, with a confidence. A pitched roof is drawn whole only on a near-rectangular plan; otherwise as schematic slopes or a level top at the median height, and the data says which.
- **Shared walls** are closed on the parcel line only where the research adjacency file says "touching". The City geometry stays in the data and each closed wall is marked interpreted. 215/219 is "not settled" in research and stays open.
- **The pool** keeps its own illustrative model. Its buildings are in the data with their lidar heights, marked `landmark`, and are not drawn twice.
- **Earlier years** see none of this: `surveyed(year)` is true for the present year alone, and the tests assert it for buildings, paint, furniture, finishes and the exchange file. The one exception is the shared walls, which follow their own dates (next section).

## Each shared wall closes from the year of its own evidence (2026-12-17)

The walls were first closed for 2026 only. That left 2022 to 2025 drawing slots of 0.4 to 2.6 m that come from the City's outline file, between buildings that a street view of April 2022 shows touching. The owner left the choice to the engineer on 2026-12-17.

The rule now: a shared wall stands on the parcel line from the year of the earliest dated evidence that the pair touches, and in no earlier year. The date is compiled, not typed in. It is the survey row's street view month where there is one, or the month the lidar was flown (January 2025, from the research lidar file) where the row reads roof across the gap, whichever is earlier. A pair with neither would be dated by the owner's note of December 2026.

| Pairs | Earliest evidence | Closed from |
|---|---|---|
| 202/210, 210/212, 212/218, 218/230, 230/232 | Street view, April 2022 | 2022 |
| 232/234, 234/238 | Lidar, January 2025 (street view December 2025) | 2025 |
| 205/211, 211/215 | Lidar, January 2025 (no dated view) | 2025 |

Why this does not break the rule against carrying today's look back: no year uses evidence dated after it, and the tests assert that for every pair and year. From 2022 to 2024 the five pairs rest on the April 2022 view, with the 2025 lidar agreeing at the far end. A wall is closed only while both buildings stand, and a building drawn as a plain block for lack of a dated view still meets its neighbour, so no pair is left half closed.

What is still inferred: where the wall stands. The line is the assessor's 2026 parcel line, as before, and every closed wall stays marked as an interpretation. The outlines in those years were already the City's 2026 outlines, shown as approximate before 2026.

Considered and rejected: closing all nine walls for all of 2022 to 2025, which would put four walls in years with no evidence for them; and keeping 2026 only, which leaves 2022 contradicting its own dated view. Research labels every adjacency row "P5 present day" (October 2024 on), so the use of the April 2022 view for 2022 to September 2024 is put to the research director in `RESEARCH_FEEDBACK.md`. If research disagrees, the dates change in the data and the code follows.

Considered and rejected: correcting the OpenStreetMap heights in place. The scene would then mix two outline sources for the same building, and the island outside the covered area would still carry the old tags. Outside the covered area the island map still uses those tags; that is out of this pass's scope and is listed in PROGRESS.md.

## Today's paint, kerbs and furniture are measured or placed against measurements

The 2025 lidar records how bright each ground return is, and road paint is far brighter than asphalt. `scripts/scene/lidar.py street` reads straight paint lines from that (a line must be at least 1.5 m long, three quarters painted, and brighter than the ground on both sides) and the gutter and kerb every 2 m from the heights. The present street is drawn from these. Curved lines, arrows and symbols are not read and not drawn. The centre line is yellow because the dated views show it so; the lidar gives position, not colour.

Street furniture comes from the survey's rows. A row gives a station and no distance from the centreline, so each item is set against the frontage its note names and marked estimated, or interpreted where the last view is older than 2024. A row that cannot be placed is listed with the reason (`furniture()` returns every row).

Finishes follow the same rule as signs: brick and stucco only where the survey's own words name them beside a colour that is drawn. The courses on a brick wall are a texture of the finish, not a count of bricks.

Considered and rejected: drawing stalls from the City's parking points at an assumed angle. The points give a count and a place but no angle or line, and the lidar gives the lines themselves.

## Screen effects are not records

Soft shadows, ambient occlusion, the warmer sun on the street, and the two levels of detail for distant blocks change how the scene looks, not what it claims. They carry no provenance and apply to every year alike. The scale figures (`?scale=1`) and the ground plane and mapped streets in the Blender file are labelled as not surveyed and are left out of the public record.

## A slow machine is sent one frame at a time (2026-12-17)

The first run of the checks on GitHub failed on two browser tests: the long drag of the walk slider and sixty-six year steps in a row. GitHub's machine has no graphics card. Each frame took it seconds, every slider move waited for a frame, and both tests ran out of time. With the same software rendering on this computer the 241 moves of the drag took 142 seconds.

The scene now times its frames (`src/atlas/pace.ts`). The graphics card is asked to signal when it has finished a frame, and the time that takes is the frame's cost.

- **Pacing.** When two frames in a row cost more than a tenth of a second, the next frame waits until the last one is done, and then for a rest of twice the time the frame ran over, up to a second and a half. The page and its controls get the card in between, so a slider follows the pointer while the view catches up behind it. One slow frame changes nothing: the first frame of any view is slow on every machine.
- **Shading.** The ambient occlusion on the street is tried only after a plain frame has been timed and found quick, and it is dropped for the rest of the visit after two shaded frames in a row that each took over a quarter of a second. A machine with no graphics card never draws a shaded frame.

A machine that draws quickly is never held and looks as it did. With software rendering the same drag now takes about 6 seconds here. The two long-drag tests are also allowed three times the usual time, and `SOFTWARE_GL=1` runs the browser tests with software rendering to reproduce GitHub's timing.

Considered and rejected: turning the effects off by the name of the renderer, which guesses at speed instead of measuring it; and shortening the two tests, which would have hidden the same wait from anyone on a weak machine.

## The memory-sharing preview does not exist on a hosted site (2026-12-17)

The site is about to be published from `main` for the first time since the memory-sharing preview and its review desk were added. That preview was built for one trusted computer: it has no accounts, no abuse controls and a single local key (see ARCHITECTURE.md). Its endpoint already refused anything but this computer, but `/community` and `/admin` still drew their forms on any build, and the footer, the home page, the place pages, the map panel and the Village panel all linked to them.

One switch now decides whether the preview exists: `localEdition()` in `src/community/edition.ts`.

- **On** in the development server, and in a build started on this computer with `DIP_LOCAL_REVIEW=1`. The browser tests use the second.
- **Off** everywhere else, and always off where a host's own settings are present (`VERCEL` and its kin), even if the local switch is set there by mistake.

When it is off:

- `/community` and `/admin` answer 404 with the ordinary "Page not found", without their titles or forms. Both are decided when the page is asked for, not when the site is built, so one build serves a host and this computer.
- `/api/community` answers 404 to every request before it reads anything. The store module is loaded only after that check, and `storagePath()` refuses to create a folder, so nothing can be written.
- No page links to the preview. The links are drawn in the browser, only on this computer, after the endpoint has said it is on. A page at a public address never asks. The home page's invitation and the footer link are not in the page a host sends, and `/community` is out of the sitemap.
- The Village still says "Photo wanted" where a dated photograph is missing, as plain words.

Considered and rejected: putting the two pages behind a password, which would publish a sign-in for a store that cannot run on a host; and deciding at build time, which would need two builds to test the preview and the closed site.

Before real contributions are taken in public, the identity and storage design in ARCHITECTURE.md has to be replaced. That is a separate piece of work and needs the owner's go-ahead.

## A building's story says only what its dates support (2026-12-17)

The Village is now browsed by building. The rules for what a panel may say are in `src/content/village.ts` and are tested in `tests/buildings.test.ts`.

- **Wording of dates.** A first sighting reads "first observed", a paper record "first recorded", a last sighting "seen until". The card leads with the years alone ("1999 – 2021", "By 2022 – 2025"), where "by" marks a start that is only a first record. Only the research types `reported_opening` and `reported_closing` read "reported opening" and "reported closing". Where a dated record disagrees with a reported date, the entry says so.
- **"Now".** A business is named as current only when it was seen in the present year. Otherwise the line reads "Last recorded December 2025:", with that date. So Bay Isle, on the home page too, does not say "Now".
- **Memories.** A memory is not a sighting, and the day it was posted is not the date of a shop. The timeline marks three businesses as open whose only 2026 record is a memory. They read "recalled in 2026".
- **Photographs.** Only public domain and CC BY 3.0 photographs are shown, from the library's own host, each with its date, credit and licence. The list and the header never use one later than the year on the timeline. An entry in the timeline may show the photograph of that business, with its own date.
- **Gaps.** A gap is a run of years outside the first and last record of every business. The panel also says that the years between two records of one business are not verified.
- **Notes.** Research notes stay in `research/`, as before. `src/content/village-notes.json` holds 25 short remarks written for readers from them.
- **Names.** Titles of sources that name a private person, or carry a personal account's handle, are reworded ("Public post on X"). The link to the source is kept.

Considered and rejected: "Now" for anything the timeline calls open, which would present a December 2025 sighting as today; and leaving out businesses with no dates, which would hide what residents remember.

## Summaries and pictures on a building's timeline (2026-12-17)

- **Summaries.** `src/content/village-summaries.json` holds two to four sentences for each of the 18 buildings. Every sentence names the research records it rests on (a claim, a building state, a dated change, a business, or the building's own catalog entry). `scripts/compile-village.mjs` stops if a record is not about that building, or if a sentence holds a year that its records do not. The panel lists those sources apart. The machine checks years and records only: the wording is a reading of them and is reviewed by a person.
- **What is not known is said.** Only Bay Isle has a documented architect and builder. Every other summary gives the county assessor's year as an estimate and says what is missing.
- **Pictures on cards.** A card carries every picture that research ties to that business, from the timeline and the coverage file. Public domain and CC BY 3.0 pictures are shown. All others are links, street views included, with the repository and the date. A picture must fall within the dates of the business, or be a dated sighting of it.
- **"Archival".** A link says "archival photo" only for pictures taken before 2000. A street view or a news picture says "photo".
- **The home page strip** runs in street order, as the owner asked. It is a plain scrolling list with arrows added, so it works by touch, trackpad and keyboard. It opens at the Bay Isle building, because the first three buildings have no photograph that can be shown (owner's choice, 2026-12-17).

Considered and rejected: generating the summaries from the data at build time, which reads like a log; and showing street views or news pictures on the cards, which their rights do not allow.

## The rest of the island has its own data file, measured by the Village's rule (2026-12-17)

`data/scene/island-2026.json` holds every building on Davis Islands outside the Village blocks, and `data/scene/buildings-2026.json` keeps the Village and the block around it. Two files because they are built and reviewed apart, the Village file joins research records and the island file joins none, and the island's is fetched by the browser only after the first view. A building is in one file or the other, never both; the compiler and the tests check it. The rules are the Village's, with these differences:

- **Outlines** are the City of Tampa's. An OpenStreetMap outline is taken only where less than a quarter of it lies on a City or Village outline and it covers 12 square metres or more, and it is flagged. Nothing is traced from the lidar here: a roof of 30 square metres or more with no outline is listed under `gaps` and not drawn. The Village pass traced ten such roofs and asked the owner whether to keep them; the island does not add to that open question.
- **A roof that runs past its outline** is a flag on the building ("about N square metres of roof beyond this outline"), not a second building. Most are houses rebuilt or extended since the City drew them.
- **Heights** are the lidar median above the ground beside the building, as in the Village. Where the lidar shows no roof inside a City outline and the County roll lists one building on the parcel, the roll's storeys at 3.2 m stand in, marked estimated. With no building on the roll, or several (the roll cannot say which of them still stands), the outline is left out and listed. Most of these are lots cleared before the lidar was flown in January 2025. Where the roll dates its building to 2024 or later the caution says so: the house was built on a cleared lot after the survey.
- **An OpenStreetMap outline with no roof in the lidar is left out**, whatever the roll says. With no City outline and no roof, nothing but an old map says a building stands there; where the roll lists a new one, the mapped outline is of the house that stood before it. These are listed under `removed` with that reason.
- **The County roll's storey count is a total for the parcel.** A lot listed with two buildings and seven storeys measures 6.4 m and 16.7 m in the lidar. So the storeys are divided by the roll's count of buildings and given to that many of the largest outlines on the parcel; a smaller outline (a garage, a shed) gets none. Only parcel shape, storeys, year built and the count of buildings are read from the County layer, never an owner field, and the shapes are used in memory and not kept.
- **A building whose lidar tile has not been fetched** is drawn all the same, because its outline is evidence that it stands: at the roll's storeys where the roll supports them (marked estimated), otherwise as one plain storey (marked interpreted). Each says "Not yet measured", is listed under `waiting`, and becomes a measurement when the tile is read. The alternative was to leave half the island bare, or to keep the tagged blocks there, which run about twice too tall. All seven tiles are now read and `waiting` is empty; the rule stays for a machine that has only some of them.
- **Tagged heights are judged only against measurements.** `docs/island-tagged-heights.md` compares a mapped block with the building in its place only where that building's height is a lidar median.

On the map:

- **No mapped block is drawn at a tag anywhere.** `replaced()` is true for every OpenStreetMap way except the pool's three, which keep their own model. `blocks` in the island file accounts for each way that gave way: what it was drawn at, why, and the building that now stands there or the reason none does.
- **Levels of detail.** The island is a fourth level (`lod` 3) under the Village's three. It is cut into 400 m squares, one mesh a square with one shared matt material. Each square is built once as plain masses: level tops on outlines loosened by up to 2 m, which brings the whole island to about the triangle count of the blocks it replaces. In a close view the squares in sight are built again with their roofs, and the sixteen most recently used are kept. A square out of view is culled as one object.
- **Picking.** A triangle carries the id of the mapped way its building replaced, so links such as `?building=522963180` keep working and the panel opens the measured building for that way. A building with no mapped way under it is drawn but cannot be clicked yet.
- **The present day alone.** `island()` returns nothing and the meshes are hidden and unclickable for any year but the survey's. The panel shows measurements only when the year is the present.

## The map is dressed, and the dressing is not the record (2026-12-17)

The 3D map was an accurate set of plain boxes on flat teal water. It now carries colour, roofs, windows, trees, docks, boats and moving water. None of that is evidence, so the model keeps two things apart.

- **The record** is what a source supports: outlines, measured heights, the roof form the lidar summary supports, the surveyed street. It is what the Blender exchange receives, and it is unchanged apart from the two rules below.
- **The dressing** is drawn only on the web map (`island(..., dressed = true)`, `surroundings(..., dressed = true)`). Wall and roof tones, parapet rims, rooftop equipment, window bands on the larger blocks, lawns and asphalt, trees and hedges outside the surveyed street, the water's colour, finger docks, pilings and boats. Every dressed part is named "Scene dressing" and marked interpreted with no source. A tone or a tree is picked by a fixed hash of the building's id or the plant's position, so the same island is drawn on every visit, and no choice is made from anything known about a particular house.

**Replaced on 2026-12-23 for the present day,** see “The owner lifts five rules for today’s map (2026-12-23)” at the end of this file. Where something is known about a house, it is now drawn from that.

Tests hold the dressing to that: no dressed part stands above its building's measured top, every dressed part says what it is, and a year before the survey draws none of it. `/about` and the map's help say the same in one line each, and a measured building's panel now says its tones and windows are dressing where it used to say its walls are left plain.

Considered and rejected: colouring buildings from the County roll's land use or year built. A tone would then look like a statement about that house, and the roll does not describe finishes. **Replaced on 2026-12-23:** the County's building records, which are not the roll, do name each building's exterior wall and roof cover, and they are now used for the whole island.

## A tall roof steps up where the lidar summary says it does (2026-12-17)

Tampa General Hospital was one slab at its median roof height, 20.9 m, under a measured top of 42.3 m. The lidar summary for each building already holds three numbers: the largest level of the roof, the median return and the 98th percentile. `levels()` in `src/atlas/street/surround.ts` turns them into steps: half the outline at the median where that stands 1.5 m clear of the largest level, and 3% of the outline at the top where that stands 2.5 m clear. Where the last step is 9 m or more, one step is assumed halfway up it on an eighth of the outline.

The summary says how much of a roof is high, not where. `tiers()` puts each step on the part of the outline deepest inside it. So the massing is called "stepped, schematic" in the building's record, and the heights are measured while the positions are not. Seventy-two buildings step this way, the hospital in three tiers to 42.3 m. The rule applies to the record as well as the dressed map, because it is drawn from measurements. Hip and gable roofs are never stepped.

Considered and rejected: reading the tiers from the lidar tiles themselves. That is the right answer and it needs the point cloud, which this session could not reach (the USGS host is outside its network). It is listed in PROGRESS.md as the next step for the hospital.

## Road paint is fitted to the lidar lines, and says it is fitted (2026-12-17)

The street drew each of the 338 paint lines read from the lidar as its own bar. Up close that was a scatter of short bars that overlapped and crossed the kerb, because one stripe is often read as three or four fragments and a fragment's ends are only as good as the half-metre grid.

`markings()` in `src/atlas/street/ground.ts` now sorts the fragments into what they are and draws one clean stroke for each: the double yellow centre line, lane lines (fragments at one offset joined across gaps of 2.5 m or less), stop bars, parking bays (stripes that share an angle, set at the bay's least-squares pitch between its common inner and outer ends, and cut at the kerb), and single long lines. A stroke is trimmed where it would cross another. About 100 strokes replace the 338 bars. A fragment that fits nothing is left out and counted (`left`).

A fitted stroke is no longer the measurement itself, so the paint's confidence went from measured to estimated and its basis says how it was fitted. Tests require every stroke to lie on measured paint and none to cross another or the kerb.

Paint, crossing lines and paving joints are drawn as a film 5 mm over the surface they lie on (`paved()` gives that surface, and `stroke()` drapes a line over the gutter and the apron). On the web they go to their own material with a depth offset, so they never flicker against the road. That is the `lay: 'paint'` hint on a part. `lay: 'pavers'` gives the brick crossings a running-bond texture laid along the street. The exchange ignores both.

Two things asked for are not drawn. The street survey lists no bench on East Davis, so none was invented: the survey's picnic tables, café seating, bins, lamps, racks and stop signs were rebuilt instead. And no street-name blades were lettered, because a sign here carries words only where they were read from a dated view.

## Water depth is a distance, not a sounding (2026-12-17)

The water shades from turquoise in the canals and basins to deep blue offshore. No bathymetry is in the project, so the shade follows the distance to the nearest land (`shoreField()` in `src/atlas/water.ts`, a 6 m grid reaching 520 m). Narrow water is therefore light and open water dark, which is how the bay looks, and it is not a chart. The ripples are a repeating tile of 34 waves built from a fixed seed. The glint follows the scene's one sun.

The water moves while the map is in view and has water in it, on a machine that draws a frame in under 50 ms, and not at all with reduced motion. Shadows are not redrawn for it.

## The sun stands in the east-north-east (2026-12-17)

One sun lights the map and the street: 48 degrees up, a mid-morning direction that lights the east and north walls and leaves the others in shade, so each block reads as a solid. It is a drawing choice, not a time of day the record claims. The haze that fades the far bay is the same kind of choice. Both come under "Screen effects are not records".

## The map's camera is a pose and a goal (2026-12-17)

OrbitControls is gone from the map. `src/atlas/controls.ts` keeps a pose (the ground point looked at, zoom, bearing, tilt) and a goal, and eases the pose toward the goal each frame, so every input glides and none jumps. The rules are plain functions, tested without a browser.

- Drag or middle-drag moves the map. Right-drag, Shift-drag or Ctrl-drag turns and tilts. The wheel zooms toward the pointer. Two fingers pinch, twist and tilt.
- W A S D and the arrows glide. Q and E turn, R and F tilt, plus and minus zoom, N faces north, 0 or Home resets.
- A double click flies to the point under it. The compass button turns with the map and faces north when pressed.
- Tilt is held between about 6 and 78 degrees from straight down and the looked-at point stays inside the island's bounds, so the camera cannot pass under the ground or turn over.

The buttons and their names are as before, so the place list, the keyboard path and the browser tests did not change, with one exception: the test that clicks a transect across the Village waited no time for a record to open before clicking the next point. It passed by luck of where the second click landed, and the compass button now stands there. It waits for the record now.

## Trees come in two forms, and a slow machine keeps the plain one (2026-12-17)

About 2,300 oaks, 1,700 palms, 5,700 shrubs and 170 hedges are planted by rule on lawns, parks and medians (`planting()` in `src/atlas/flora.ts`), clear of buildings, roads and water. Each kind is one instanced mesh in a far form (30 to 72 triangles) and a near form (270 to 660). The near forms and the shrubs are drawn only within the span of a close view (zoom 7 and over, where a crown is more than twenty pixels wide). The whole island in far forms is about 240,000 triangles in three draw calls; a close view is 300,000 to 600,000. A machine that takes more than 70 ms for each of two close frames keeps the far forms for the rest of the visit.

The trees of the surveyed street are still the survey's own, at the survey's positions and crown sizes, with a fuller crown drawn on each.

## Tampa General stands on its mapped wings, at measured figures in assumed places (2026-12-18)

**Replaced on 2026-12-24** by "The hospital is drawn by hand from its lidar" (at the end), for the map near to. From afar the wings stand as described here.

The stepped roof of the main complex was schematic: inset steps on one City outline. OpenStreetMap maps six wings inside that outline, so the complex now stands wing by wing (`campus()` in `src/atlas/street/surround.ts`). Two things are still not known, and the model says both.

- **Which wing is how tall.** The 2025 lidar summary gives one set of figures for the whole outline: 5.28 m at the lowest eave, 17.06 m for the largest roof level, 20.88 m at the median and 42.31 m at the peak. Each wing is drawn at one of those figures, chosen by the research table's own labels (the Central Core as the tower, with a crown of 3% of the outline at the peak). Its card and its part say the level is assumed. Research task A9301 is the per-wing extraction that replaces it.
- **Where the edge is.** The mapped wings and the City outline disagree, by up to about 22 m at the Northeast Wing. The wings keep their mapped outlines, the City outline keeps the base, and the curved bay front that no wing covers stands at the largest roof level. Neither outline is moved to fit the other.

The Taneja Tower topped out in April 2026, after the survey flew. It has no measured height, so it is described on the card and not drawn. The two helipads are recorded on the Bayshore Pavilion roof with no position, so they are a separate part marked illustrative.

Considered and rejected: reading wing heights off photographs or storey counts. That would put an unmeasured number beside measured ones with nothing to tell them apart.

## A landmark is a view and a card, and neither is the place record (2026-12-18)

`/explore?landmark=tgh` flies the map to one chosen view and opens a card. The view is an editorial choice (`src/atlas/landmarks.ts`): a ground point, a span in metres, a bearing and a tilt, fitted to the shorter side of the screen. The card's facts, dates and photographs are compiled from research batch 93xx and arrive with the card, so the map's first load does not carry them.

- A landmark belongs to the present day. An earlier year shows no card and no strip, and the year buttons close an open card.
- The airport already has a place record with its own history by year. Its label keeps opening that record, and the record and the card link to each other.
- A click on a wing, hangar, clubhouse, runway or court opens the landmark it belongs to. The pool keeps its own record.
- Photographs load from their repositories. A card never holds a copy, and a preview that fails leaves the linked record and credit in place.

## One oak (2026-12-18)

The surveyed street trees of East Davis and the trees planted by rule beside them were two drawings: dark crowns of leaf sprays against smooth bright lobes. The rule-planted oak, which the lidar crowns also use, now has the street tree's tones (`oakLeaves` in `src/atlas/flora.ts`, shared by both) and its build: a dark heart in each cluster under a shell of small sprays, lighter toward the sky. Its instance tint swings half as far. The cost is in the close form only: 1,048 triangles an oak where it was about 660, still under the tested limit of 1,200, and 72 from afar as before. The survey's own trees are unchanged.

# Decisions · 2026-12-19

Branch `claude/historical-atlas-overnight`: the island-wide historical atlas.

## The island of a year is drawn from a dated map, and never from a later one

Before this branch, every year from 1928 to 2025 stood on today's coast with today's shallows, and the 3D island had no land but the present. `src/content/island-state.ts` now decides the land of any year from the dated outlines in `data/geography/land-states.geojson` (G07), and the map, the year panel and the tests all read that one answer.

- **A year is drawn as it stood on 31 December.** 1924 therefore shows the dredging that began on 6 October and the temporary bridge that opened on 8 November. The alternative, 1 January, would have shown 1924 as untouched mangrove islands and made the bridge appear a year late. Intervals are inclusive at the start and exclusive at the end, so a map that depicts 1954 to 1956 stops covering on 1 January 1957.
- **A map is dated by what it depicts.** The collar's survey or photograph date is used, not the print date: the 1944 edition depicts 1942 air photographs and is shown from 1942. A photorevision is dated by its revision year, because only the changes it shows are of that year, and the year panel says so.
- **An outline is carried forward, labelled, and never back.** A year with no map of its own shows the last map's outline as "Last mapped 1954". Land a later map shows changed is hatched while carried, as "Made by the next map" or "Water by the next map", and the panel says the date of the change is not known. A year before a map never sees that map's land. Tests check this for every year.
- **Thin differences within map accuracy are not change.** Successive quads differ by up to 15 to 20 m along most of the shore, which is within the National Map Accuracy Standards for their scale. A difference is hatched only where some of it lies more than the larger of the two maps' stated accuracies beyond the other outline over 1,500 m² or more. Three pass: land lost between the 1942 and 1954 maps (6.2 acres), land made between 1954 and 1969 (12.6 acres) and between 1981 and 1995 (1.1 acres).
- **The making of the island is not drawn as a sequence.** From October 1924 to 1927 the natural islands are drawn muted, the 1927 plan dashed and the land reached by 1928 hatched as "being made", with research's dated statements quoted in the panel. Interpolating fill stages from north to south (clm-9915 says dredging went that way) would invent shapes no source draws. R17 asks for the evidence that would replace this.
- **1928 to 1941 is inferred, and called inferred.** No map or photograph of those years is traced. The land shown is the 1942 outline less the pieces outside the 1927 plan, which research's claims tie to airport work from June 1934. Those pieces are hatched from 1934 to 1942. The plan itself was rejected as the land of 1928: a plan is not proof of construction, and its canals and the south end differ from every survey. The 1942 outline alone was rejected because it includes the airport fill.
- **No land before the first chart.** Nothing is drawn before 1874, the start of the 1879 chart's survey. The timeline starts at 1879.
- **Bridge decks are water.** Where a quad draws a bridge deck with lettering wide enough to survive the tracing cut, the deck is painted as water before tracing and listed with its reason (`water_lines` in `sources.json`). Bridges are drawn from their own records.

Considered and rejected: warping or nudging the quads to agree with the modern coast. Each outline keeps its own registration, and its stated accuracy is shown beside it.

## Lots are shown only in the year they were photographed

Superseded the same day by "Between two lot readings, the earlier one is drawn and the next one's new lots are marked", below. Kept as it was decided.

Research read seven dated aerial photographs lot by lot (G08). The atlas shows a reading only in its calendar years: 1938 and 1939 for the mosaic flown November 1938 to January 1939, and 1957, 1965, 1976, 1982, 1984 and 1995. A built lot is filled, an empty one outlined and an unclear one hatched, each by its confidence. The year panel gives the count as a range (built to built plus unclear) and names the conflicts research keeps open about it.

- **No carrying, no interpolation.** A lot read as built in 1957 might have been cleared by 1960, and a lot read as empty in 1957 might have been built in 1958. A year between readings shows none and names the nearest readings either side.
- **Today's lot lines.** They are the only lines the readings were made against. A lot that was later subdivided is read on today's line, and the panel says so.
- **No buildings are drawn from a reading.** A reading says whether a building stood on a lot, not its size, shape or height. Considered and rejected: a standard house block on each built lot. It would look like a footprint and is not one.
- **Pictures.** No aerial photograph is shown. The FDOT frames have no known reuse terms, and a reading is not the photograph.

## Today's buildings are the measured ones

The audit of 16 December said 1,967 of 2,077 buildings stood at OpenStreetMap tags with a median of 12.2 m. That was true of the extract and is no longer true of the map: `replaced()` hides every mapped block but the pool's, and the island stands on 1,885 measured buildings (1,881 at their 2025 lidar median, 4 at the roll's storeys), median 5.2 m and 90th percentile 9.5 m. They are drawn for the present only. Before the present, the island has no buildings but the Village's dated records, the landmarks and the lot readings.

## A landmark is checked against the land of its year

Every catalogued landmark is tested against the land of each year it stands. One on land being made is marked as such; one whose point is in the water today (a basin, a bridge, a club over its moorings) is water-sited and not tested; any other standing on water would be a conflict to report, and the tests find none. A lost landmark's "See it" button and the directory's map link now open the last year it stood whose land is a dated map (`standingYear()`): 1954 for the Coliseum, the Venetian Apartments and the Country Club. The fixed 1926 they used to open showed an island still being filled. Events open in their own year.

## The camera stays where the reader left it when the year changes

The map used to fly back to its framing on every year change outside the Village and Houses views, which made comparing two years in a close view impossible. It now moves only when the selection, a camera link or the existence of the selected place in that year changes. Compare with today, landmark pins and lots are switches in the address (`compare=1`, `pins=0`, `lots=0`) and are kept across year changes and links.

## The record strip fits on a desktop

*Replaced on 2026-12-22 by "The years are one long ruler under a fixed marker".*

The strip of record years grew to 21. It scrolls on a phone and scrolls the chosen year into view; at 1440 px its buttons were narrowed to fit without scrolling. A scrolling strip at desktop width also showed, in headless full-page captures only, a band of the map's teal background across the canvas. It is not seen in a browser window or in a clipped capture, and is noted in AUDIT.md.

## Between two lot readings, the earlier one is drawn and the next one's new lots are marked

Supersedes "Lots are shown only in the year they were photographed". The owner asked why the map jumps from an empty island in 1952 to a full one today. It did because lots were drawn only in the 8 calendar years photographed, and buildings only for today. In every other year after 1938 the island was bare land, which says "nothing stood here" when the evidence says the opposite: the city directories counted over 445 homes in 1951 (secondary, src-4219), and the 1957 photograph shows 1,311 lots built.

- **In a reading's own year**, unchanged: that reading, by confidence, with its count as a range.
- **Between two readings**, the earlier one is drawn as it was read and labelled with its date ("as November 1938 to January 1939 saw them"). Lots the next reading is the first to show built are hatched gold on a warm ground, "built by 1957, year not known", the convention the land already uses for "water by the next map". The year panel gives both counts (1938-39 to 1957: 286 kept, 1,090 gained) and says none of the 1,090 is counted for the year shown.
- **After the last reading (1995)**, it is carried to 2025 and says so. Today has measured buildings instead.
- **Before the first photograph (November 1938)**, no lot is drawn, and the Built lots switch says why in place of the switch.

Why carrying the earlier reading forward is safe enough to show: built lots rarely go back. Of the 286 lots built in 1938-39, 221 are still read built in 1957, 37 unclear, 26 empty and 2 not read; from 1957 to 1965, 31 of 1,311 go to empty. The earlier reading is a floor, not an estimate, and is labelled as the reading it is.

Why today's buildings are still never drawn in a past year (AGENTS.md, and research's timeline handoff): of the 1,311 lots read built in 1957, 625 (48%) now hold a building the County dates after 1957; for 1938-39 it is 179 of 286 (63%), and for 1995 still 585 of 1,910 (31%). Today's footprint would be the wrong building on about half the lots of 1957. Run the other way, the same survivorship hides the past: only 306 lots carry a building dated 1952 or earlier, against over 445 homes in the 1951 directory.

Considered and rejected: spreading the 1,090 gained lots over 1939 to 1956 by any curve (no evidence says when each was built); using the County's year built for each lot (survivorship, and research's handoff forbids it); a standard house block on each built lot (still rejected: it would look like a footprint and is not one). The owner confirmed on 19 December 2026: lots only, no house symbols.

## The atlas sidebar is one list of what is on the map, then places or the year

The sidebar had grown by accretion: a landmark directory with its own count, a "D.P. Davis houses" switch that replaced the whole view and brought a second year bar, and the land, landmark and lot switches in the note over the map, apart from their key. The reader could not see in one place what the map was showing or turn it off.

- **On the map** comes first: Landmarks, Events, Built lots (or Buildings, today), D.P. Davis and Davis-era houses, and Today's coastline. Each row is one switch (`role="switch"`) with its mark, what it shows in the year chosen ("19 standing · 5 not yet built in 1952", "None by 1952. The first is in 1966") and, while on, its key. A layer that cannot be used in the year shown says why in place of its switch. All stay in the address (`pins=0`, `events=0`, `lots=0`, `layer=houses`, `compare=1`).
- **Places** and **About {year}** are two tabs under it: the searchable directory, with Events as a category, and the year's record (land, accuracy, lots, directory counts, sources). On a phone the tabs are not shown: the switches are followed by the year's record, and the places open from the pill over the map as before. (Since 2026-12-22 a phone has Places, Time and Layers in sheets of their own.)
- **The houses layer is an overlay.** It no longer hides the landmarks, events or lots, has no year bar of its own (the timeline drives it), and turning it on or off does not move the camera.

Considered and rejected: an accordion of sections (it hides what is on); a floating legend over the map (two places to look); keeping the houses as a separate mode (two timelines, and the landmarks vanished when it was on).

## Events are their own layer, category and record

The four island events (two crashes, a fire, a landing) are pinned as diamonds from their own year. They have their own switch, an Events chip in the directory, and the directory search covers them. Pointing at a diamond names it ("F-4C Phantom II crash on Davis Islands · 1966"); before, the pin had no hover state, so no name appeared, and the shared hover style replaced the diamond's 45° turn with a plain scale, so it turned into a square. An event's record now opens in any year from the one it happened (`Place.since`); before, `recordAt` gave an event a record only in the present, so clicking a pin in 1971 did nothing. Where an event is recorded at a landmark's spot (the Coliseum fire at the Coliseum, the airport events at the airport), the scene stands it 26 px beside that pin on the screen, so both can be pointed at; the recorded point is unchanged. Event pins are checked against the land of each year, as landmarks are.

## City-directory counts are shown beside the lots, as secondary

Research's island-wide counts from the Tampa city directories (1931 to 1961, as Kite-Powell tabulated them, src-4219) are shown in the year panel from 1931 until the 1965 reading, labelled Unverified, with their claims and sources. They count listed addresses, not standing buildings, and are never added to or compared as equal with the lot readings. The compiler fails if a count loses its claim or its class changes.

## Every record opens in one drawer, and the record decides only its modules

The map had four drawers (places and events, landmarks, houses, Village buildings), each with its own bar, header, photographs and way of listing sources. They are now one component, `src/components/record/drawer.tsx`, with the same order everywhere: bar, kind and title, date · place, photographs, a cited overview, View full record, the record's own modules, related records, Sources & references. A record chooses modules (`parts.tsx`, `media.tsx`, `citations.tsx`); it does not choose how the drawer behaves.

- **Full view is in the address** (`view=full`) and in the history on `/explore` and `/village`, so Back closes it and a shared link opens it. Closing never moves the camera or changes the year, the selection or the filters, and the compact record returns where it was read to.
- **Sources are numbered per record**, once each, in the order the reader meets them, and listed folded at the foot. Uncited sources the record lists follow the cited ones. Ids with no source are dropped rather than shown as empty notes. A landmark story's paragraphs are cited to the story's sources as a whole until research maps them paragraph by paragraph.
- **Photographs**: reviewed and rights-cleared ones lead, historical before modern, then Street View. Link-only photographs are cards naming the holder and linking to the original. No placeholder is drawn for a record without pictures.
- **An event's photographs** come from the research catalog through `compile-old-tampa-photos.mjs`, only with an open licence listed in the script, and the build fails on any other rights status that is not in copyright or link only.

Considered and rejected: a modal for the full record (it would hide the map state behind a second layer and break Back); one shared list of sources across the whole site (numbers would change between records); showing the Village's pending aerials as "held elsewhere" cards (their terms are pending, not refused).

# Decisions · 2026-12-20

Branch `fable/atlas-fidelity`: how the island map and the walk are drawn. The measurements behind each entry are in `docs/pull-requests/atlas-fidelity/README.md`, and the plan they follow is `docs/atlas-fidelity-plan.md`.

## The light is worked out from a sun, and the fixed sun gives the picture the atlas had

The scene set its sun, sky light, haze and water colours as constants in a dozen places. They now come from one pure function, `rig(sun, stage)` in `src/atlas/light.ts`: a sun's azimuth and elevation go in, and the direction of the light, its colour and strength, the sky's light, the haze, the backdrop, the water's colours and the softness of a shadow come out. The colours of the sky are the storm replay's, moved to `src/atlas/sky.ts` with the replay's `sunAt()`, so the two scenes share one sky and one sun.

Given no time of day, the atlas is drawn under `fixedSun`, the east-north-east sun 48 degrees up it always had. For any sun 24 degrees up or higher the rig returns the old constants exactly and only the direction changes; a test holds the numbers equal on the map and on the walk, and another compares the Village close-up with a picture kept from before the change (`tests/browser/atlas-light.spec.ts`). Measured on the six bookmarks with the water stilled: the Village differs from the old build by at most 4 of 255 on 0.007% of pixels, the overview by at most 8 on 0.001%, the 1952 view not at all. The pixels that moved are the brightest whites in full sun, which the next entry explains.

The shadows follow the light. The shadow map's own axes are worked out again when the sun has moved a fifth of a degree, and not before, so a clock that ticks does not redraw the shadow map each time. A sun below the horizon casts none and the pass is not drawn. A shadow's edge widens as the sun gets low. The light that casts shadows is never aimed from lower than 5 degrees: from the horizon one house would shadow the island.

## Highlights are eased by the atlas's own curve, because the standard ones move the survey's colours

A wall colour read from a photograph has to reach the screen as that colour. The scene drew with no tone mapping, so it did, but anything brighter than white was cut off, and a sun that changes with the hour needs room above white.

Both standard curves were measured against the untouched picture over the 164 surveyed and dressed colours of the present scene, each in sun, in shade and facing away, as CIEDE2000 colour difference (`tests/tone.test.ts`):

| Curve | Mean difference | Worst |
|---|---|---|
| three.js Neutral (Khronos PBR Neutral) | 3.6 to 4.5 | 9.5 |
| ACES Filmic | 4.4 to 4.5 | 7.3 |
| The atlas's shoulder (`src/atlas/tone.ts`) | 0.00 | 0.03 |

A difference of 1 is about the least the eye can see; over 2 is plain side by side. Neutral darkens everything a little by design (its toe), and ACES desaturates. Neither is kept. The atlas uses Neutral's highlight shoulder without its toe: every value up to 0.9 passes through unchanged, and above it the brightest channel is compressed toward white with the colour's hue kept. The brightest surveyed colour in full sun reaches 0.911, so the survey's colours are untouched by day, and white road paint in full sun, which used to clip, now keeps a trace of the sun's warmth.

## One ladder of quality in place of three fallbacks

The scene had three separate ways of drawing less on a slow machine: plain trees after two slow close frames, no shading of the street's corners until a plain frame was quick, and still water on a machine that laboured. Each watched the frame time by its own rule and none could step back up. They are replaced by one ladder of four levels (`src/atlas/quality.ts`): how many device pixels are drawn, the size of the shadow map, leaf crowns or plain masses, the surface grain, the street's corner shading and the moving water.

The level starts from the kind of graphics card the browser names (the storm replay's test: software, integrated, a phone's, discrete) and is then moved by a governor that reads what the frames cost, timed with the fences `pace.ts` already used. Two frames in a row slower than the level allows, and it steps down; a dozen quick ones, and it tries the level above; a step up that proves too slow is undone and that level is left alone for twice as long each time. The first frames after any change are not counted. `?atlaslevel=0` to `3` holds one level for measuring it, and nothing links to it. Sending a slow machine one frame at a time (the entry of 2026-12-17) is unchanged; its shading rule is gone, because the ladder decides that now.

Considered and rejected: choosing the level from the card's name alone. The name says what kind of card it is, not how fast it is with this scene on this screen, and the measurement is free.

## What a new part of the map costs is paid outside the frame

Dragging toward the Village stood still for a tenth of a second when the surveyed street was first needed, and again each time a new square of the island's roofs came into view. Profiled on the base build during a scripted pan, the longest single piece of script was 107 ms at the Village, 103 ms at the marina and 74 ms on a residential street. Three causes, and what was done:

- **The street was made inside the frame that first needed it.** It is now made ready ahead of that, a step at a time while the page has nothing else to do: the buildings' parts, their mesh, the roadway, then its lettering sent to the card and its shaders compiled (`warm()` in `scene.ts`, `prepare()` in `street/mesh.ts`). A view that gets there first still makes what is missing on the spot.
- **Every frame of a close view copied the surveyed fronts again** to ask whether the street had changed (`today()` copied each look through JSON). The answer for a look never changes, so it is kept, as is the street's key for a year, and `show()` does nothing when the year and the town are as they were.
- **Geometry was gathered in growing lists and then copied into the buffers.** `triangles()` now counts the model and writes each corner once, with the face's normal beside it.

The island's roofs are built one square a frame, the nearest first, and the others keep their plain form for a frame more. After the change the same pans measure 45 to 55 ms at the Village, 35 to 55 ms at the marina and 28 to 34 ms on the residential street. The whole-island view pays for it once: a garbage collection of about 20 ms after the street is made ready, where the base build's longest piece there was 3 ms. That is under the 50 ms a browser counts as a long task, and it is said here because it is worse than it was.

## A moving map keeps its shadows, and draws them again when it stops

Every frame of a drag drew every building and tree twice: once from the sun, for the shadow map, and once for the screen. While the map moves, the shadow map is now drawn 1.6 times wider than the view needs and kept for as long as the view stays inside it (`src/atlas/shadow-frame.ts`); it is let go when the view leaves it, when anything that casts a shadow changes, or when zooming in has made it more than 3.3 times too wide. When the map comes to rest it is drawn once more, as tight as it always was, so a still picture is unchanged: the six bookmarks compare with the base build exactly as before this change.

Measured during the scripted pan at the full level of the picture, on a processor: the median frame fell from 397 to 288 ms at the Village, 249 to 181 ms on the residential street, 165 to 149 ms at the marina and 190 to 163 ms over the whole island, and the shadow pass is drawn in about a third of the frames it was. A shadow's edge is a little softer while the map is moving.

Considered and not kept: drawing fewer pixels while the map moves. The ladder already draws fewer pixels on a machine that cannot keep up, and on one that can it would soften every moving frame for nothing.

## Surfaces are a screen effect, and no roof is drawn as tile

Walls, roofs and paving were one flat colour a face. One shader patch, shared by every surface of the present-day scene (`src/atlas/surface.ts`), now adds a fine grain, broad faint patches on level ground and roofs, faint streaks and a little shade at the foot of a wall, and courses down the fall of a pitched roof. Glass mirrors the sky where the eye glances off it, over a dim interior.

None of it is a record, and it is the same for a surveyed front and a dressed block. It is a screen effect in the sense of "Screen effects are not records": it says nothing of what a wall is made of. What kind of surface a face is, the shader reads from the face's own slope, so no building carries a label that could be mistaken for one.

- **No tile.** *Replaced on 2026-12-23: the County's records name the covering and the aerial shows it.* No source in the repository says what any roof on the island is covered with: the lidar gives a roof's shape and the City gives its outline. A barrel-tile pattern on the terracotta roofs would be an invented material, however likely. Pitched roofs take the same plain courses whatever their colour.
- **A colour stays its own.** The grain is centred, so a wall's colour averaged over the wall is the colour that was read. At its strongest it moves a wall by less than the eye tells apart side by side (`tests/surface.test.ts` checks this on every colour of the survey and of today's fronts).
- **Past years are untouched.** The land of an earlier year and its lots are drawn by the plain material they always had. The 1952 view compares with the base build with no pixel changed.
- **Brick, metal and small props go without.** Brick has a pattern of its own. Each surface a material takes is one more shader to compile before the first picture, so they are given only where they show.

## The grain is read the cheap way, because the fine way cost a fifth of the frame

The grain is a repeating tile read twice a pixel. Read smoothly between two sizes of the tile and along a slope (trilinear, anisotropy 4), it was the most expensive thing added: measured on a processor at the full level of the picture, the whole island went from 227 to 274 ms a frame, the Village from 483 to 491 and the residential street from 299 to 318, where the same build without the grain measured 233, 384 and 242. Read from the nearest size of the tile with no smoothing along a slope, it measured 238, 428 and 270. That is what is drawn. On the map every flat surface is one distance from the eye, so the two readings look the same there; on the walk the grain is a little softer down the length of the road.

Considered and not kept: one reading in place of two (it saved 5 to 20 ms more and lost the broad patches, which are what shows from the map's height), and the finer reading on machines with a graphics card (it could not be measured here, and the atlas ships what was measured).

## A crown is a solid heart under a shell of leaf cards

This replaces the close form in "Trees come in two forms" and "One oak". Near the eye an oak is a trunk, limbs and seven rounded hearts, and over each heart nine flat cards cut to the shape of a bough of leaves (`oak()` and `leafBytes()` in `src/atlas/flora.ts`). A card's corners are lit as part of the whole crown, so the crown shades as one soft volume and its outline breaks into leaves. The leaf sheet is worked out in the page from a fixed scramble: no picture of a tree is stored. Each bough is sprays filled with small leaves, so a card shows leaves the length of a hand from the street and runs together into sprays from the map's height, with no speckle.

- **The surveyed street trees and the rule-planted and lidar trees are now one drawing.** A surveyed broadleaf keeps its surveyed place, crown width and height, and is drawn as this oak.
- **362 triangles an oak near the eye, where it was 1,048,** and 72 from afar as before. The Village close up draws 1.3 million triangles where it drew 2.2 million.
- **Each oak leans its own way,** two to seven degrees, worked into its matrix so it costs nothing to draw. Its crown stays as wide and as tall as measured (`tests/leaves.test.ts`). Near the eye the outline also swells and narrows in two and three lobes about the measured radius, which stays the mean, so neighbours drawn from one model differ.
- **The wind** moves the near crowns by a few centimetres on the same clock as the water, so it asks for no frame of its own, and stands still with reduced motion or on a level of the picture where the water is still.
- **The shadow is cast by the hearts, trunk and limbs alone.** The cards would only fray its edge, and they are a third of the triangles.

Not kept, each for its cost:

- **A shape and wind for the far form.** Worked out in the vertex shader for every tree on the island it cost 16 ms of a 233 ms frame of the whole island, for an outline too small to tell. The far form is drawn by the plain shader.
- **Several modelled crown shapes, and a middle form between near and far.** Each is one more draw call for each kind of tree in each of three sets of greenery. The lean, the lobes, the turn and the measured sizes carry the variety.
- **A second, inner shell of cards.** It hid the heart between the outer leaves, and with it the leaves cost 116 ms of the Village's frame. A fuller heart does the same for nothing.
- **Other kinds of tree, and Spanish moss.** The only species on record are in the Village street survey (`village-trees-2026.csv`): 59 broadleaf crowns read as probably live oak, 19 palms of no identified species, 3 unclear, and six City inventory points with a name, five pink trumpet trees (Tabebuia heptaphylla) and one Canary Island date palm. The date palm has a lidar height and crown and now has a form of its own (see "The one named palm is drawn as what it is"). The five trumpet trees have no measured size and stay as they were, a small tree at an estimated size, each carrying its species on its part: a form of their own would be a draw call, in the picture and again in the shadow, for five young trees, and a trumpet tree is known by a bloom the atlas has no season for. Everywhere else a crown's kind is still chosen from its measured shape. Moss is not drawn.
- **Lidar crowns beyond the Village.** The lidar summary in the repository covers the Village only. Reading the survey again for the whole island is a new import, staged and reviewed outside the public site, and was not run here. The gap in `PROGRESS.md` stands.

## The first picture is drawn plain, and the next adds the leaves and the corner shading

Every shader a view needs is compiled in front of its first picture. The leaf crowns and the walk's corner shading each bring shaders of their own, and with them the first picture of the Village and of the walk came 160 to 400 ms later than the base build's. So the first frame is drawn with plain crowns and no corner shading, as the base build's was, and the frame after it adds both. The leaf sheet is drawn then too, or while the page is idle if no close view has asked for it. Making the street ready ahead of need (see "What a new part of the map costs is paid outside the frame") now waits for the first picture to be finished, where it used to start beside it and slow it.

The surfaces follow the same rule. A patched material needs a program of its own, and at the full level of the picture the whole island's first picture came 200 to 240 ms later than the base build's with it (13 and 18 per cent, over three alternations of base and branch). For the first picture every patched material is drawn by the renderer's own shader, exactly as an unpatched one is (`bared()` in `src/atlas/surface.ts`), and the frame after it gives the surfaces back. Measured after that over four alternations, the first picture is within the spread of the base build's own readings at both sizes. A reader on a fast machine may see the grain arrive.

## A scene that asks once is given everything at once

Two of the changes above suit a map that is drawn again every frame while it moves, and broke the storm replay, which asks for a view's detail once and counts what it holds on the card. The island's roofs built one square a call, so the replay's roofs arrived a square at a time across a tour; and a form of tree with no tree to draw was not sent to the card until it had one, so the count crept up on a second tour. The replay's own test caught both (`storm-theatre.spec.ts`, "do not grow": 101 geometries against 93). The base build passes that test and this branch failed it until `detail(..., all)` in `src/atlas/street/mesh.ts` and `steady()` in `src/atlas/flora.ts` were added, which the replay now calls. The atlas keeps both savings.

## Sign lettering is a distance from the letter's edge, not a picture of it

A sign's words were drawn once into a picture 1,024 texels wide and 64 high, in colour, and the picture was stretched over the sign. Close to, the letters went soft and stood in a grey smudge of their own blur. Forty signs took sixteen megabytes of the card's memory before the smaller copies the card keeps of every picture.

The words are now kept as a field (`src/atlas/street/letters.ts`): for every texel, how far it lies from the edge of a letter, in one byte. The shader finds the edge again at whatever size the sign is seen and eases it over one pixel, so a letter is as sharp from the kerb as from across the street. Seen small, where one pixel covers a whole letter stroke and more, the value is used as it stands, which keeps the weight of the words and does not break them into the strokes that happen to pass the middle. Each sign has a cell as wide for its height as the sign, so no memory is spent on blank picture, and the colour is the sign's own, carried on its corners.

The brief asked for a field of several channels, which holds sharp corners at a letter's joints. That needs the outlines of the typeface, and the atlas draws its signs with whatever face the reader's machine gives for Arial, through the canvas. A field of one channel is made from that same drawing on the reader's machine in about the time the picture took. Its corners round off below about a texel, which at 48 texels to a line of letters is finer than a pixel at any distance the walk reaches. No font file was added to the repository.

What is on a sign is unchanged: the words, their colour, their size on the sign and the rule that a sign appears only where its business was seen that year. Measured on the software renderer at 1440 by 900: the card's textures at the Village close up take 36.1 MB where the base build's took 63.6, and on the walk 73.2 MB where it took 99.5. The lettering is one draw call and one shader, as it was.

Worse in one way: in the base build the blur gave small lettering a dark surround that read as heavier type. Without it the smallest signs across the street are a little lighter, and truer to the sign.

## A kept picture of the still scene was not built, because nothing here could measure it

The plan was to try keeping the still scene as a picture with its depths, and to draw only the water and what moves over it each frame. It was not built. The atlas draws a frame only when something changes, and it moves the water only on a machine whose last two frames each took under 50 ms. A kept picture saves nothing on a slower machine, which is already holding still, and on this machine, which has no graphics card and takes 200 ms and more a frame, the water never moves, so there is no frame it would have made cheaper to measure. On a machine with a card it would save work, at a cost to the picture that is known in advance: the kept depths are one a pixel, not one a sample, so everything that moves would meet the still scene along a stepped edge, the shoreline included, unless the water were drawn first and the kept picture laid over it by its coverage. That is a real piece of work with a visible risk and no figure behind it. The budget's rule is to ship what was measured.

It stays open in `PROGRESS.md`, to be tried on a machine with a graphics card.

## Shade in a corner comes from three cheap things, and none of it is baked into the corners of the model

The plan was to work out for every corner of every building how much of the sky it sees, once, and to carry that figure on the model. A building here is a few flat faces: a wall is two triangles from end to end, a flat roof a handful, and every corner of a flat roof lies on its edge. A figure carried only at those corners is blended evenly across the face between them, which shades a whole wall a little and puts nothing at its foot. To show at all, the faces would have to be cut much finer, and the whole island is already 870,000 triangles a frame.

What gives the map view its contact shade instead:

- **The band on the ground at a building's foot** (`skirts`, `src/atlas/street/mesh.ts`), which the close view always had and which now falls fast in the first half metre and slowly from there. Same draw call.
- **Shade toward the foot of a wall**, in the surface shader, by the height of the pixel above the ground.
- **The sun's own shadow**, which draws the line under a roof's rim, an awning and a tree.

All three are a screen effect and record nothing. The walk keeps its measured corner shading (GTAO) where the machine has room for it. In the map view that pass is one more picture of the whole scene and is not drawn: on this machine it could not be shown to fit.

## Roofs keep the tone they had, and the boxes on them stay where the rule put them

No source in the repository says what a roof on the island is covered with or what colour it is. The lidar summary gives a roof's shape, its deck and its highest return. The tones a roof is drawn in come from `dress` (`src/atlas/street/surround.ts`), chosen from the building's id, and that file says of them that no tone is a claim about the building. That stays as it is.

- **No colour from the air.** *Replaced on 2026-12-23.* The plan allowed colour from a public-domain photograph from the air. None is in the repository, and bringing one in is a new import for the owner to review.
- **No named covering.** *Replaced on 2026-12-23.* Membrane seams, ballast, tile ridges, shingle tabs and metal seams each say what a roof is made of. The shader draws plain courses down a pitched roof and broad faint patches on a flat one, the same on every building.
- **The boxes on flat roofs are placed by rule, and say so.** `adorn` puts one to four housings on a flat roof of 120 square metres or more where the lidar found something at least 0.6 m above the deck, no taller than what it found, at places chosen from the building's id. That the roof carries something is from the survey. How many, where and how big is not, and the part is labelled "Illustrative. Windows and rooftop plant are placed by rule and record nothing about the building." Finding each unit as a bump in the survey needs the survey's points, and the repository holds only a summary of each building. The boxes stay, labelled as they were.
- **A flat roof already has its rim.** The dressing gives it a low parapet no higher than the roof's highest return, and the sun's shadow draws the line inside it.

## The street's paving is left as surveyed, and nothing is drawn worn

The street already draws what the plan asked to keep: paint fitted to the lidar's lines, gutter and kerb lines from the lidar's ground heights, an apron from gutter to kerb, and the walk scored every 1.5 m, with the part saying that the joints are not surveyed. Paint is drawn as shapes, not as a picture, so its edge is as sharp as the screen at every zoom, and drawing it again as a field in the shader would change nothing a reader could see.

Not drawn:

- **Wheel paths, an oil line in each parking bay, and patches in the asphalt.** Each is a claim about wear at a place, and no survey gives it. Drawn by rule they would also need every piece of road to know where its lanes run, which the model does not carry.
- **Worn paint.** The lidar read each line where it is bright enough to find. How worn it is was not read.
- **Corners rounded to the City's kerb lines.** The repository has no kerb line from the City. The kerb is the lidar's, every 2 m along East Davis Boulevard, and a corner is as round as those readings make it.
- **Manholes, drains and utilities.** No dataset in the repository maps them.

The asphalt takes the surface shader's grain and broad patches like every other level surface.

## What was already cheap was left alone

The plan listed four ways of making the existing scene cheaper. Measured at the start (`docs/atlas-fidelity-plan.md`), a frame's time on this machine went on trees, on the shadow pass and on water shaded where it could not be seen, not on the number of things drawn.

- **Merging by material, a tile at a time.** The island is already one mesh a 400 m square, and the Village one mesh drawn once a finish. A view draws between 55 and 140 things.
- **`BatchedMesh` for buildings that must stay selectable.** Selection already survives merging: every triangle carries the id of its building.
- **Compressed textures.** The scene's own textures are small and made on the reader's machine: a grain of 128 by 128, a leaf sheet of 512 by 512, and the lettering, which went from pictures to a field at about a tenth of the size. There is no large picture to compress, and a decoder would be more to download than all of them.
- **Geometry built ahead in the catalog step.** What a new part of the map costs was moved out of the frame instead, into idle time (see "What a new part of the map costs is paid outside the frame"). Shipping it built would add to the download what is now worked out while the page is idle.

## 220 East's patio cover is the plainest awning the record allows

*Replaced on 2026-12-23: the owner asks for the real one, on the left-hand side too. It is read from the references in `docs/pull-requests/atlas-fidelity-2/references.md` and drawn in a later phase.*

It was drawn as a flat dark roof on thin posts. No source records posts or a solid roof. The April 2022 view gives a dark canopy over a front patio and its colour (unt-3215, clr-6208, fur-6220), and the City's permit of 24 May 2011 an awning for the restaurant (evt-3215). So it is one sloped plane off the wall in the recorded colour, with no posts, no valance and no seams, ending short of the umbrellas the same view saw standing in the open. Its pitch and its reach are ours, and the building's note says so. Whether it is cloth or a solid roof, what carries it, and whether it stood through the 2024 storms and the 2025 repair permit are not recorded. A photograph settles it, and the shots are listed in `docs/pull-requests/atlas-fidelity/fronts-audit.md`.

Every other front of the Village was read against its survey rows in the same pass, and the table is in that file.

- **A valance is drawn only where the survey records one.** That is 218, where the sign is on it. Only today's overlay can set one, so no earlier year is given a valance it was not seen with.
- **304's frames follow the survey:** white on the yellow units and green at 304 E, where they were drawn dark throughout.
- **Two fronts where the record disagrees with itself are left as they were.** At 211 to 213 the look reads a flat canopy and the survey none, from the same April 2022 view. At 215 the survey runs the red awning across three units and the look across two. Both conflicts stand in the record and both are on the shot list.
- **Glass is not set back in a reveal.** The glazing stands a little proud of the wall. Setting it back means cutting the wall around every opening and moving every sign lettered on glass, for a gain barely seen from the walk.
- **No scalloped valance, striped cloth beyond the one recorded, pergola or louvred canopy was added to the kit,** because no front is recorded with one that is not already drawn.
- **No prop was added.** Every row of the furniture survey is already drawn or left out with its reason, and no source in the repository maps a bench or a planter.

## The one named palm is drawn as what it is

`tre-6240` is the only tree in the Village the City's inventory names as a Canary Island date palm (Phoenix canariensis, inventory 37224), and the lidar gives it a height of 12.7 m and a crown 13.3 m across. Every surveyed palm was drawn as one cabbage palm scaled to its crown, so this one came out as a head of fan leaves each several metres wide: the largest shapeless thing in the Village. It now has its own form (`datePalm`, `src/atlas/street/props.ts`): a straight trunk as thick as the inventory's 18 to 23 inches, and a head of 64 long feather leaves, the longest ending at the edge of the measured crown and the highest at the measured height.

The species, the height, the crown and the girth are the record's. How many leaves, how they arch and their greens are the drawing's. The other 19 palms have no species on record and stay the cabbage palm. It is one more draw call in the Village views, in the picture and in the shadow, and those views still draw fewer than the base build did.

## Boats are lofted, and still record nothing

Every boat is scene dressing, as before: its kind, its place, its length and its paint are the harbour's rule, unchanged. What changed is the drawing. A hull is faired through the stations it already had and shaded as a curve, darker toward the water, and stands in a faint ring at the waterline. Cabins taper and masts are round. The fleet holds each boat in a fine form and a plain one in the same mesh and draws one run of it by the boat's size on screen, so it is still one draw call with the decks' material, and the shadow always takes the plain form. From across the island a boat is now fewer triangles than it was.

- **No rocking.** A slow bob and roll needs a shader of its own, compiled before the first picture. Cut for that cost.
- **Berths can empty and lamps can be lit, and neither is used here.** `away` and `lights` on the harbour are for the clock (see the time of day work). With neither called, the picture is the one above. Which cabins would be lit, three in ten, is the drawing's and not a count.
- **Trailers stand on the ground.** They were drawn 0.42 of a hull's length above it.

## The atlas has one clock, and today's map is drawn at the time in Tampa

Today's island and today's Village are drawn at a time of day: the real time in Tampa unless the
reader chooses one. The time is held by one clock (`src/atlas/clock.ts`) and read once a frame by
the one drawing loop (`src/atlas/loop.ts`), which `src/atlas/scene.ts` now uses in place of its own
frame handle. Tampa's wall time and the instant are converted through `Intl` for America/New_York,
never by a fixed offset.

- **One timer.** A live map with nothing moving draws no frames, so the clock sets one timeout for
  the next minute. Only a paint re-arms it, and it is stopped while the page is hidden. There is no
  second animation frame, no interval and no clock for a layer.
- **Everything is worked out from the time, never added up frame by frame.** The same time always
  gives the same picture, so a scrub backward, a link and a screenshot all agree.
- **A change of time rebuilds nothing.** It sets light values, three numbers on the shared surface
  shader, one on the lamp mesh, one tint for all the sign lettering and, when the minute changes,
  the corners of the boats that have left or come back.
- **A past year has no time of day.** It keeps the fixed sun and its still look. The year control
  decides, and the clock is not shown.
- **The time is never eased,** so reduced motion needs no case of its own: a change of time is one
  new picture.

## The page opens live, and the fixed sun has an address of its own

The owner's brief asks for a live default. The pictures and measurements of the fidelity work were
all made under one fixed sun, and a page that opens at the real time would make every one of them a
different picture. So there are three states, not two: live (no `at` in the address), a chosen time
(`?at=2026-12-19T21:00`, Tampa time) and the fixed sun (`?at=fixed`).

- **The scene given no time draws the fixed sun.** That is what a past year gets and what
  `?at=fixed` asks for. Checked against a build of the commit this branch started from: the same
  view is the same in every pixel.
- **The page's choice is one constant,** `opensLive` in `src/atlas/day-clock.ts`.
- **The harness asks for the fixed sun by default.** `address()` in `scripts/atlas-bookmarks.mjs`
  adds `at=fixed` unless a time is asked for, and the kept-picture test asks for it too.
- **A chosen time is kept within twelve months of today,** because the buildings are today's on
  every date and the label says so. A time in the hour the spring skips moves forward to the first
  real time; a time in the repeated autumn hour means its first occurrence.

Considered and not kept: opening under the fixed sun with "Now" one press away. It keeps every old
link's picture, and it is not what was asked for.

## The time control is a chip that opens, apart from the years

*Replaced on 2026-12-22 by "The time of day is one bar, and nothing opens".*

The years run along the bottom of the map. The time of day is a chip at the map's top left, under
the note about the land (on a phone at the lower left, above the years with a record), so the two
cannot be taken for one another. Closed it shows the time, the part of the day and whether the map
is live. Open it has the slider, sunrise and sunset for the date, six quick times, the day stepper
and "Now".

- **Every control is at least 44 px each way,** a button or a range input, with the time as text.
- **On a phone the open panel is cut down,** because it lies over the map it changes: no heading,
  no scale under the track, the note as far as its colon. It still covers the middle of the map
  while it is open. Closed, it gives up its icon when "Now" stands beside it, so the pair ends
  short of the pins at the island's south end.
- **The time is announced when it settles, and live mode once,** not every minute.
- **Without WebGL** the time, the part of the day and any event are a line of text.

## Night is brighter than night, so the map can still be read

Under the horizon the light rig falls to a night of its own (`nightlight` in `src/atlas/light.ts`).
At its first strengths the whole island at 9 PM was a dark shape on black water. The night sky
light was raised from 0.74 to 1.2 on the map and from 0.98 to 1.55 on the walk, and the water's
night tone from `#22304d` to `#2b3a5a`. That is under a fifth of the day's sky light. The whole
island at night is still the weakest picture of the set.

- **Midday is untouched.** For a sun 24 degrees up or more the rig returns the fixed-sun day's
  values, with only the direction moving, so survey colours hold through the middle of the day.
- **Shadows are drawn again when the sun has moved 0.2 degrees,** and not at all once it casts
  nothing.

Not built: moonlight, and lights reflected in the water.

## Only the lamps the survey shows are lit, and nothing else on the island

**Replaced on 2026-12-24 for the present day:** the City keeps a list of the island's street lamps, and the map lights
those heads after dark. Where each stands is mapped. That it is lit, its color and the width of its pool are
illustrative, as below.

After dark the Village's street lamps glow: a halo at the head and a warm pool on the ground, one
mesh and one draw call, with no real light added to the scene (`src/atlas/lamps.ts`). It is in the
scene only at night, in the Village close-up, on today's map.

- **Three of the survey's thirteen lights are lit:** the two lanterns and the cobra head, the
  forms a dated street view shows carrying a lamp. The nine poles that only the lidar found may be
  utility poles, signals or sign posts, and the plain shaft carries no lamp in the record, so they
  stay dark.
- **No lamp is lit anywhere else,** because no lamp is mapped anywhere else. A dark street on the
  rest of the island is a gap in the record, not a finding that it is unlit.
- **That the lamps are on, their colour, their brightness and the width of the pool are
  illustrative.** No lighting survey stands behind them.

## Lit windows are dressing, the same pane every night, and never a count

A share of the windows is lit after dark. Each has a fixed place in the order windows come on and
go off, so the same windows are lit at the same time on any visit, and one lit at a small share
stays lit as the share grows. The share follows the hour: none by day, most in the evening, few
after midnight (`nightOf()` in `src/atlas/day-clock.ts`, from the habits in
`src/atlas/day-rhythm.ts`).

- **Modelled panes** (the Village's shopfronts, the rows of windows on the larger blocks, the
  hospital's ribbons) are lit whole or not at all, by the mean of the shop and home habits. Around
  the island they are drawn with the walls, so the walls' shader lights them.
- **Houses have no modelled windows, so the wall's shader draws lit ones after dark**
  (`baysOf()` in `src/atlas/surface.ts`, `lamplit()` in `src/atlas/street/surround.ts`). A plain
  wall standing on the ground is cut into bays of about 3.4 m and storeys of about 3 m, clear of
  its corners, with one pane to a bay and a storey; the share lit follows the homes' habit. Three
  bytes a corner carry the wall's bays, storeys and its own number. By day nothing of it is read:
  a house by day is the plain mass it was, in every pixel. From far off, where a pane is less than
  a pixel, the wall takes the light of its lit share and nothing glitters.
- **These windows record nothing.** No house's windows are surveyed: their number, their place and
  which are lit are scene dressing, and the note beside the control and the About page say night
  lights are illustrative (since 2026-12-22 Map help and the About page). Buildings under 45 square metres, garages, hangars and the hospital's
  main complex are not given them.
- **It is not a count of anything,** and no window is a real light: nothing is added to the
  scene's lights.
- **One share for every modelled pane.** Tampa General has a habit of its own in the data, but its
  panes share a mesh and a shader value with the rest, so it is not yet drawn apart.

## The day's rhythm and the events are data, and no traffic is drawn

Map life has not landed, so nothing moves by the hour. The day's twelve patterns
(`src/atlas/day-rhythm.ts`) and the dated events (`src/atlas/calendar.ts`) are data and pure
functions with tests. Building cars and people here would have put uncounted activity on the map
with nothing reviewed behind it.

- **Each pattern carries the basis the brief gives it:** described by the owner, from research, or
  a plausible assumption. The three the brief gives no basis (Afternoon, Cruise departures, Tampa
  General) and "Ordinary daytime" stay marked illustrative.
- **Every event is a label only.** When the chosen time falls inside a listed event its name and
  date appear by the clock; nothing is animated for it. The Holiday Lighted Boat Parade is marked
  as listed, not as held, and its two sources' disagreement about the end is kept.
- **The events' sources were not read again** in the sessions that wrote this. Their pages cannot
  be reached from the machine it was written on, and each record says so.
- **Yacht club racing is not listed.** Its dates are to come from the club's published calendar,
  which was not available, and are not to be worked out from the moon.
- **The one thing that follows the rhythm is what was already there: the boats at their docks.**
  On any day a modest share of them is out (a tenth on a weekday, about a fifth at a weekend, as
  illustrative shares and not a count from any marina), some in the morning and some in the
  afternoon, and every boat is home by half an hour after that date's sunset. A boat that is out
  leaves an empty berth; none is drawn under way. After dark the cabins of a few of the boats
  afloat and the masthead lamps of the moored ones are lit; which boats is the marina's own fixed
  choice (`lampShare` in `src/atlas/marina.ts`), and docked boats are mostly dark.

## A moving sun is allowed a few more draws in the shadow pass, and night pays more back

Under the fixed sun the shadow pass always took in the same squares of roofs and trees. With a
sun that moves, which squares fall inside the light's box depends on where it stands, and at some
hours that is more than `main` ever drew: 13 more draw calls at the marina at 12:30 PM in
December, 7 more on a residential street at 5 PM, 2 or 3 more in the Village and on the walk
(software rendering, full level, `docs/pull-requests/atlas-time-of-day/README.md`).

- **It is allowed, because it could not be measured as time.** In every map view the daytime
  frame is within 5% of the fixed sun's and under `main`'s. The budget's rule on draw calls asks
  for a documented, measured allowance; this is it.
- **A low sun costs real time on the walk, and it is inside what the fidelity work saved.** At
  8 AM in December the walk's frame is 11% longer than under the fixed sun on a desktop and 17%
  on a phone, level with `main` and under it. The night frame, with no shadow pass, says the
  extra is in the shadow pass.
- **The light's box was not shortened.** Ending the box where the tallest thing's shadow could
  begin, in place of the length of the island, was built and measured: the same draw calls, the
  same time, and a few pixels moved on the walk. It was taken out.
- **Night is cheaper than day everywhere,** by 15 to 37% of the frame and 23 to 45 draw calls,
  because once the sun casts nothing the shadow pass is not drawn. The lit windows and the lamp
  glow are paid for out of that.

## On a phone the open clock lies over the map, and that is not what was asked

*No longer so from 2026-12-22: the clock does not open.*

Closed, the clock is a chip low on the left that stands clear of the years, the layer switch, the
pins and the names. Open, on a 390 px screen, its panel covers about half the map's height, pins
and names with it, until it is closed. The brief says the control must not cover them. The panel
was kept as short as its contents allow, and that is not enough: the fix is to dock the open
panel under the map on a phone, which moves where the panel is rendered and was left for a change
of its own. It is recorded here and in the pull request so that it is not read as done.

## Things move on today's map, as an illustration, and this replaces "no traffic is drawn"

The time-of-day work recorded the island's day as data and drew none of it. The owner's brief of
2026-12-20 for map life asks for the island to be seen living: cars, golf carts, people, boats,
light aircraft and the hospital's helicopters, changing with the hour, the day of the week and
the season. That brief is the authority for this entry, and where it differs from the entries
above ("no traffic is drawn", "yacht club racing is not listed") it replaces them.

- **Nothing that moves is real.** No car, boat, aircraft or person is a record of one, none is
  labelled, none can be selected, and no trip begins or ends at an address: homes are junctions
  of the street graph. The notice beside the time control and the About page say so in words
  (since 2026-12-22 Map help and the About page: the control has no room for a notice).
- **Today only.** The movers are made for today's island at a time of day. They are not drawn
  for any earlier year, under the fixed sun (`?at=fixed`), or on the walk, whose close view
  needs better models than a miniature does.
- **The patterns are described or assumed, never counted.** Each keeps its basis label in
  `src/atlas/day-rhythm.ts`, and the research note says which is which.

## The movers have a clock of their own, and a held hour is played for thirty minutes

Where anything is, is a pure function of one number, the movers' time `sim`, and of fixed seeds.
Nothing is stepped from one frame to the next, so the same `sim` gives the same island whether
the clock ran there, was dragged there or was opened from a link.

| Mode | The movers' time |
| --- | --- |
| Live | `sim` is the atlas's time. Two browsers show the same island. |
| Held at a chosen time | `sim` is the held time plus `run`, the display time since the clock was last set, at most a quarter of a second a frame. After thirty minutes `run` starts again from nothing. |
| The slider, "Now" (until 2026-12-22 also a quick time and a day step) | The clock is set, so `run` is nothing and the island is that of the new time. A move of more than two seconds is a jump: everything is drawn faint and comes back over 0.6 s, so nothing is seen to leap. |
| Reduced motion, the lowest level, a machine that cannot keep up | `run` stays at nothing. The movers stand where the time puts them and no frame is asked for. |
| Map life left out (`?life=0`), the fixed sun, an earlier year, the walk | No movers are stood and nothing is worked out. |

- **Why a held hour moves at all.** The brief recommends that light and activity stay at the
  chosen time while things carry on moving. A frozen street reads as a fault.
- **Why it starts again.** Left to run, a held five o'clock would become six with the light still
  at five. Thirty minutes is long enough that the restart is rarely seen and short enough that the
  hour's traffic is still the hour's. The restart is a jump, so it fades.
- **How a picture is reproduced.** With reduced motion a held time `T` draws exactly the state
  of `T`: this is what the screenshots and the determinism tests use. Without it, the canvas
  carries the second being drawn and `run` (`data-life`), so a test can read which instant it has.
- **What it costs.** A boat's leaving is on the movers' clock, so in a held scene a berth can
  empty up to thirty minutes "after" the held time. Light, lit windows and lamps stay at the held
  time exactly.

## What moves is drawn by the atlas's one loop, under the water's rules

No loop, timer or animation frame was added. `atlasLoop` calls the scene's `paint`, which works
out `sim` once and stands the movers; the frame-end rule that keeps the water moving now reads
"the water may move, or something on the map may". It is the same timer, the same pause that
doubles to a minute on a machine that cannot keep up, and the same things stop it: reduced
motion, a hidden page, a canvas out of sight, the lowest level, two slow frames in a row. With
nothing astir and no water in sight the atlas draws on demand, as before.

- **A slow machine shows a still island, not an empty one.** At the lowest level, and wherever
  the water is stilled, the movers stand where the time puts them.
- **`?atlasflow=1` exists for the tests.** The test machine has no graphics card and would still
  everything after two frames, so the rules of motion could not be seen at work. The flag keeps
  things moving there, as `?atlaslevel` holds a level; nothing in the atlas links to either.

## Three draws for everything that moves, and none of it lights or shadows the scene

- **Solids.** One mesh holds a fixed number of copies of each of twenty models. A small float
  texture holds each copy's place, turn, size, colour and how much of it is there, and the
  scene's Lambert shader is patched to read it. An `InstancedMesh` for each model would be
  twenty draws; this is one. A copy not in use has no size.
- **Shadows.** One mesh of flattened boxes laid along the sun's direction on the ground or the
  water. Movers take the scene's shadows and cast none into its shadow map, so the map is not
  drawn again in every frame that something moves. On the water the shadow is faint.
- **Lights.** One additive instanced mesh of soft quads: headlights and tail lights, boats'
  white lights, wakes, an aircraft's lights, the runway's edge lights and the airport's beacon.
  There are no light sources.
- **Room.** 36 saloons, 32 taller cars, 18 pickups, 16 carts, 110 people, 28 dogs, 16 bicycles,
  5 aeroplanes, 2 helicopters and 57 boats of eight kinds. A mover with no room is not drawn.
  Lower levels draw a share: all, 85%, 65%, half.
- **Far off, things are drawn larger.** At the whole-island view a car is a pixel. Vehicles,
  boats and aircraft are enlarged up to three times, people up to 2.2 times, and never beyond a
  few pixels; from the middle zooms in everything is its true size. People are left out where
  even an enlarged person would be under a pixel and a half.

## One-way streets are read from the map's shape, and carts have a map without bridges

The atlas's extract of OpenStreetMap kept each way's points and kind and dropped its tags. A way
with a point off the land is a bridge span, one-way in the order of its points; that direction
carries on until the first real junction; a closed way is a roundabout; two short ways sharing
both ends are the sides of a median. Everything else is two-way with traffic on the right. These
are inferences, not a survey of signs (`DATA_SOURCES.md`, M01, R24).

- **Golf carts are routed on the same graph with the bridge spans taken out,** so no cart route
  can cross one, and a test holds every cart more than 8 m from a span at every hour of a week.
- **The map ends a short way out on each span.** Cars come into being at the end of the inbound
  span and go at the end of the outbound one, fading over a few seconds.
- **There is no give-way.** Cars of one timetable keep their distance by leaving at different
  times; where streets cross, two can pass through each other. It is rare enough at this size
  to be left, and it is listed as a weakness.

## Weekday traffic has the described shape as cars setting out, not as cars present

The brief describes the Davis Boulevard count pattern: quiet from about 2 to 5 AM, a morning
peak about 7:15, midday at 60 to 70% of the evening peak, the evening peak from about 4 to 6 PM,
activity until about 8 PM and quiet after about 9. The count itself is not in this repository
and was not read (R23), so the levels are the atlas's own drawing of that description, and the
pattern is marked "described by Seb" with the levels as an assumption.

- **The shape is held in trips.** The number of cars setting out in an hour at midday is 60 to
  70% of the evening peak's, and a test holds it. The number of cars on the island at once is a
  different thing: in December about 45% at midday, because trips to the beach for the sunset are
  long and overlap the evening peak.
- **The weekend is an assumption** and is labelled one: a later, flatter day.
- **Changed together:** the levels, the basis labels, `tests/day-rhythm.test.ts` and
  `docs/3d-atlas-animation-research.md`.

## A boat under way is the boat that lay at the dock

`boatTrip(seed, ms)` gives, for each docked boat, when she leaves and when she is home, and
`boatAway` is the same numbers: her berth empties in the frame she sets out and fills in the frame
she ties up. A test steps a day at quarter-second intervals round every departure and return and
never finds a boat in both places.

- **Where boats may go is worked out from the atlas's own shore and docks.** There is a lane
  round the island well off the shore, and for every berth a way out to it that keeps off the
  land and the decks. It is not a charted channel, and no chart was used (M04, R25). Harbour
  Island is not drawn, so on the Seddon Channel side the lane is held near Davis Islands.
- **Small motor boats pass slowly under the bridges** where their height clears the measured underside. Sailing boats and
  cruisers never do. How many pass is the atlas's choice, and no tide is modelled. (Until 2026-12-24 none passed, because the
  map had no water beyond the bridges.)
- **Racing is drawn in the windows the brief gives and no others:** Thursday evenings from April
  16 to October 8, 2026; the Full Moon series on December 17, 2026 and January 21, February 18
  and March 18, 2027, about a 7 PM first warning; and an occasional Sunday afternoon. Which
  Sundays, the hours a fleet is out and where the course lies are the atlas's choices. No race
  day is computed from the moon, and the club's calendar is still to be cited (R21).
- **The water taxi** passes the northern tip in the hours the brief gives. The Cross Bay Ferry,
  which stopped on April 30, 2025, is not drawn. The public ramp was not moved.
- **Sails go up when a boat reaches open water,** not gradually: the sailing model replaces the
  bare one.

## Aircraft fly small circuits on the brief's sides, and helicopters use the scene's two roof pads

- **The runways and taxiways are the atlas's own** (OpenStreetMap). Each runway's centreline is
  the long axis of its mapped outline. Circuits are flown on the side the brief gives: 04 right,
  36 right, 22 left, 18 left. All four fall over the water east and south-east of the field.
- **The circuits are smaller and quicker than real ones:** about 700 m wide and 240 m high, so
  that a whole circuit can be seen on the map. One runway is in use for three hours at a time.
- **Mostly daylight.** Most movements fall between 7 AM and 7 PM, the hours the brief gives for
  staffing, with an occasional one in the evening and almost none overnight. After dark the
  runway's edge lights and a white and green beacon are drawn, as lights only.
- **The helicopters are generic and follow no schedule.** They stand for the air ambulances that
  use Tampa General, in no operator's colours, about a dozen visits a day and a few at night.
  They land on the two rooftop pads the scene's dressing already draws on the Bayshore Pavilion
  (`src/atlas/street/surround.ts`). Where those pads stand on the roof is illustrative, not
  surveyed (M10, R27). OpenStreetMap's ground helipad points and the airport's helipads are not
  used.
- **Shadows from the air fall on ground level,** straight through any building under them.

## Left out of map life: construction, school traffic, commercial shipping, earlier years

- **Construction.** The brief allows crews only at a lot the scene already identifies as cleared
  or rebuilding. The scene identifies none, and no building may be added, removed or changed to
  make one.
- **School buses and drop-off.** Excluded by the brief.
- **Commercial shipping (stretch milestone 5).** It needs Harbour Island, the mainland and port
  shorelines and the charted channels, none of which the atlas has. Drawing a ship past an island
  with no far bank would put it in the wrong water. The Gasparilla invasion stays a named event
  with no route.
- **Life in earlier years (stretch milestone 6).** Nothing modern is drawn in an earlier year, and
  nothing of the period was built: there is no dated record here of what moved, where.

## The map life switch stands in the clock, on the sunrise line

*Replaced on 2026-12-22 by "What moves has no switch".*

One switch, on by default, kept in the address as `life=0` when off. It is in the open time
panel because the panel is the one control present wherever the movers are drawn, on the island
and in the Village, and because the notice that they are illustrative is there.

- **It adds no height.** It first had a row of its own, 50 px tall. On a phone that pushed the
  panel's slider under the landmarks' bar, and in the Village it put the switch under the
  timeline where it could not be reached. It now shares the line of the sunrise and sunset.
- **What takes the finger is 44 px high,** as every part of the clock is on a phone. It reaches
  up over the foot of the slider's row, below the thumb, and stops short of the quick times.
- **The open panel still covers half a phone's map.** That is the weakness recorded above for the
  time-of-day work; this change does not make it larger and does not fix it.

## With nothing that moves in sight, the view is looked at five times a second

Map life first kept the loop drawing thirty times a second whenever anything was in being
anywhere on the island, which is nearly always. A view of dry streets with no car in it was
drawn as often as one full of them.

- **What counts is what is in or near the view.** Each frame counts the movers within the view's
  reach and a little more. With none, and no water in sight, the water's one timer waits 200 ms
  in place of 30 (`paceFor` in `src/atlas/quality.ts`).
- **It is a compromise, not a return to rest.** The view is still drawn five times a second so
  that a car coming into it is met at the edge. Coming fully to rest needs the movers to say when
  the next of them will arrive, which they do not yet do.
- **A held hour keeps its pace.** While anything that moves is in sight, the movers' clock
  advances by at most 250 ms a frame, so a hitch does not throw everything forward. With nothing
  in or near the view, a look follows the time it took: a slow frame would otherwise leave the
  hour behind, and what comes into the view would be met late. Nothing was on screen to jump.
- **A thing that stands where it is does not count** once it has come: a parked car asks for no
  frame.

## The Village has its own people and its own parked cars, laid on the street model's ground

Looked at closely at a weekday lunch, the Village read as deserted: about one moving car in the
block, nobody on foot and every painted stall empty. The brief asks for more in the Village at
lunch, and says to improve what looks wrong.

- **People walk the two pavements,** not the street graph. The graph has no pavements: it sent
  people down the alley and through the car parks behind the shops. The lines they keep are laid
  on the street model's own ground (`src/atlas/life/village.ts`): 12.1 to 14.7 m from the
  centreline, behind the kerb line where it stands farthest out and clear of the nearest shop
  front, at the walk's height, and down to the carriageway where a line crosses Biscayne Avenue.
- **Cars stand in the marked spaces the lidar shows:** one between each two stripes of a bay that
  a car drives into nose first from its own side of the street, with stripes a car's width apart
  that stop short of the travel lanes. That is 41 spaces in five bays. Three bays are left empty
  because what they mark is not known: their stripes are closer than a car is wide, or slant the
  other way, or reach into the lanes. The City's 85 parking points are not used: they say a space
  exists, not where its stripes are, and a car must stand between stripes that are drawn.
- **Both are numbered by the Village's own pattern** (`activity('village')`), which the day's
  rhythm already described as "cars and people in the Village". About nineteen people at lunch
  and fifteen in the evening, five or six between, and nobody at the level the Village keeps
  overnight, when its doors are shut. About half the spaces at lunch and in the evening, a fifth
  between, one or two cars overnight. Every number is illustrative.
- **A parked car is not traffic.** It has its own kind, so the weekday shape, which is a rule
  about cars on the move, does not count it. It carries no lights, is its true size at any
  distance, and comes and goes by fading over three seconds: it is not seen to drive in.
- **What was tried and dropped:** a stream of extra car trips to the Village. It made midday 85%
  of the evening peak, outside the 60 to 70% the brief gives, so it was removed and the test was
  left as it was.
- **Much of the east pavement is under the Village Shops' canopy,** and people under it cannot
  be seen from above. That is the street as it is built.

## People are drawn up to half as large again, until they stand twelve pixels tall

At true size a person over the Village is seven pixels tall and the pavements read as empty
however many are on them. People are drawn up to 1.5 times their size until they stand twelve
pixels tall, which is close in over a single block; a dog is enlarged as its walker is. Nobody is
ever drawn taller than a car is long. Cars and boats are unchanged: their true size from the
middle zooms in.

## There is room for the most of every model there ever is at once

A mover with no slot is not drawn, and one that lost its slot for a moment would blink. At the
weekday evening peak there were, for a few seconds at a time, more saloons than slots. Room for
cars and carts now covers the most there are at once through a weekday, a Saturday and a summer
Thursday with a tenth to spare, and a test counts them. Room for people and dogs, which was far
above the most ever seen, was trimmed to pay for it. Net, about 1,900 more triangles.

## The owner saw the preview and asked for more, so being seen now outranks restraint

On 2026-12-21 the owner looked at the preview of map life and wrote: "I don't see cruise ships,
planes or helicopters. It should be busier, with more cars and more going on around the island.
Make the planes at Peter O. Knight easy to see. There should always be Cessnas taking off and
flying loops. Helicopters should land on the Tampa General building and take off again, and they
should also do sunset tours from the airport."

The brief asked for restraint: fewer believable movements over many, nothing disproportionately
large from above, occasional helicopters, aircraft mostly by day. The first version kept to that
and the owner could not find what it drew. Where the two disagree, the later request wins. What
stays from the brief: geography (roads, bridges, runways, pads and water are the atlas's own),
the weekday shape of traffic, golf carts off the bridges, the circuit sides, no schedule, no
operator, no real vehicle, and the one loop with its rules. What gives way: numbers and size.

Each entry below records what was chosen and what it costs.

## From far off, what moves is drawn larger than life

At the whole-island view a metre is about a fifth of a pixel. A car at its true size is under a
pixel long and an aircraft under two, which is why nothing could be found. Each kind is now
drawn at least so many pixels long, up to a ceiling, and at its true size once the view is close
enough that its true size is larger:

| Kind | Least length on screen | Ceiling | True size from about (at 1440 by 900) |
|---|---|---|---|
| Cars, carts, cyclists | 8.5 px | 11 times | zoom 10 |
| Boats | 13 px | 7 times | zoom 7 for a 10 m boat |
| Aircraft and helicopters in the air | 27 px | 16 times | zoom 16 |
| Aircraft on the ground | half the enlargement of one in the air | | |
| People | 12 px tall, 1.5 times, as before | | |

The cost is plain: at the whole-island view a car is drawn about 45 m long on a road 7 m wide,
and an aircraft in the air about 140 m long. Positions are still true: only the size is not.
Aircraft on the ground take half the enlargement so that two on neighbouring taxiways do not
cover each other. A rotor is carried up with the helicopter it belongs to (`Seen.above`).
The brief's "without appearing disproportionately large from above" is not met at far zooms.
It is met from the middle zooms in.

## An aircraft is always in the circuit, on one runway a day

- **A circuit is flown every 160 seconds at every hour, night included.** The timetable has a
  place every 80 seconds. Every other place is a circuit. The places between hold an arrival, a
  departure or another circuit: three in four of them from 7 AM to 7 PM, about a third at dawn
  and in the evening, none at night. So one aircraft or two are always in the air and one is
  usually rolling or taxiing. A test looks once a minute through four days and finds one in the
  air every time, but for the pause below.
- **This is far more than the real field flies, and circuits are not flown there all night.**
  No count of movements was read. "Always" is the owner's word and is taken literally.
- **One runway for a whole day,** as if by the wind, changing at about 4 AM Eastern, with no new
  flight in the seven minutes before the change. Before, the runway changed every three hours
  and a circuit could be flown two ways at once. Which runway a day gets is the atlas's choice,
  the longer pair more often.
- **A landing follows a take-off by 24 seconds and never meets one.** Each circuit is trimmed in
  speed so that it is in the air for 184 seconds on every runway, which puts every touchdown 24
  seconds after a lift-off at the far end of the timetable. A landing aircraft turns off at the
  first taxiway at least 200 m past its touchdown.
- **Aircraft on the ground keep clear of one another.** Each keeps 5.5 m to the right of the
  taxiway's line, and each runway has one stand that aircraft leave from and another that they
  come back to, so the way out and the way home are not the same line. A test finds no two
  within 9 m through the busy hours of four days. Before, taxiing aircraft could pass through
  each other, and the README said so.
- **Cessnas.** The model is a generic high-wing single, the kind the owner names. It is not a
  model of a Cessna and carries no type, registration or operator.

## A helicopter lands at Tampa General every few minutes

A place every six minutes. By day (about 7:30 AM to 8:30 PM) 85 in 100 hold a visit, at night
35 in 100. A visit comes in over 80 seconds, stands 110 to 200 seconds with its rotor run down,
lifts and leaves. Alternate places use alternate pads, so a pad is clear before the next arrives.
By day a helicopter is on the roof or in sight of it most of the time.

The brief asked for occasional flights, and the first version drew about a dozen a day. The
owner asked to see them land and take off again. This is far more often than air ambulances
fly, and no figure for the hospital was read. The About page says so. The pads are still the
two the scene's dressing draws (M10, R27), the helicopter is still generic and red, and nothing
is a schedule.

## Helicopter tours circle the island toward sunset, from the middle of an apron

- **New pattern in the day's rhythm:** "Sunset helicopter tours", described by Seb (that there
  are tours from the airport at sunset), with a second basis of plausible assumption for
  everything else. The research note and its test carry the row.
- **When:** from 100 minutes before the computed sunset to 30 minutes after it, rising and
  falling over 40 minutes at each end. A place every four minutes, nine in ten filled at the
  full level. On 2026-12-21, when the sun sets at 5:39 PM, the first lifts at 4:16 PM and the
  last at 5:52 PM, and from 4:48 to 5:36 PM one lifts nearly every four minutes.
- **Where:** up from the middle of the mapped apron with the most room, out over the airfield,
  once round the island 320 m off its outline at 150 m, the island on the left, and down where
  it lifted. A round takes a little over seven minutes. It is over water from the airport's
  shore out and back.
- **Why an apron:** the atlas holds no helipad at the airport. If OpenStreetMap or the FAA
  record one, the tours should lift from it (R28).
- **What it is not:** no operator, route, timetable or price was read, and the yellow
  helicopter is generic. Two tours can be in the air at once on the same line, four minutes
  apart.

## Four times the cars, about twice the people, and boats passing all day

| Timetable | Before | Now |
|---|---|---|
| Cars over the bridges | a place every 7 s, 62% full at the peak | every 2.2 s, 70% |
| Cars about the island | every 30 s, 50% | every 6 s, 55% |
| Golf carts | every 20 s | every 9 s |
| People on foot | every 4 s, 55% | every 2.5 s, 60% |
| Cyclists | every 16 s, 70% | every 7 s, 75% |
| Boats passing | every 45 s; 11% by day on a weekday, 20% at a weekend | every 20 s; 28% and 42% |

On Monday 2026-12-21 that gives, as the mean over ten minutes, about 90 cars on the move at
12:30 PM and about 260 at 5:30 PM, against 23 and 57 before, and 16 at 3 AM against 2. At 9 PM
there are about nine: the night stays quiet, because the owner's own description of the day
says it is. The weekday shape is unchanged, since every hour was raised alike, and its test
passes as it was.

Is it believable? At the evening peak a place every 2.2 seconds, 70% full at a level of 0.92,
each way, is about 2,100 cars an hour over the bridges, both ways together. That is the order
of a busy two-lane approach and no more.
The count on Davis Boulevard that the brief describes is not in the repository (R23), so this is
a judgement and not a comparison.

Room for every model was raised to match, with a tenth to spare, and the test that counts the
most at once still passes. Cars' wheels became one quad each instead of a box, which pays for
part of it.

## A walker's pace is part of the route's name

With twice the people a test failed: the same time gave a slightly different island depending
on what had been asked before. A route is kept once made, under a name. A walker's speed shaped
the route but was not in the name, so two walkers with the same way shared whichever speed was
asked for first. The pace is now one of four steps and is in the name. The fault was there
before and was rare enough not to show. No other kept route had the same gap: each was checked.

## Cruise ships are still not drawn

The owner looked for cruise ships. They were left out with the rest of commercial shipping, and
still are. A cruise ship leaving Tampa goes down Sparkman Channel and the main ship channel,
east of Davis Islands, past Harbour Island and the port. The atlas draws only Davis Islands: no
Harbour Island, no port shore, no mainland, and no charted channel. A ship drawn without them
would cross open water where there is land, or sit in Seddon Channel where the day's rhythm
says no big ship is ever drawn. Adding them needs new derived geography (the far shores and the
channel line, from OpenStreetMap and NOAA charts, neither reachable from this machine), a ship
model, and a view that reaches far enough east to show them. It is the owner's to decide and is
asked in the pull request.

## Cruise ships are drawn, with the harbour beyond the island

This replaces the entry above that left them out. The owner asked for cruise ships, and later
said where they go: "only in Sparkman Channel and the main ship channel east of Harbour Island.
Never put a big ship in Seddon Channel." The atlas now draws the land beyond the island and the
dredged channel, and sails ships in it. Each choice below is the atlas's own unless it says
otherwise.

- **The far shores are the chart's land, not OpenStreetMap's.** The plan was OpenStreetMap's
  coastline. Every connection to the Overpass service was reset during the handshake, about eight
  times, including after the host was allowed, so the land is taken from two NOAA charts
  (US5TPAHI and US5TPAGI) instead. NOAA says their shoreline may be more than twenty years old.
  Nothing was drawn by hand. The derivation is `scripts/port/build.py`, documented in
  `data/port/README.md` and `DATA_SOURCES.md` (G09).
- **The channel is the chart's, and the line in it is mine.** A ship keeps to a line between the
  inner quarters of each dredged area, from the bay up Cut D and Sparkman Channel to the head of
  Ybor Channel. Seddon Channel, its turning basin and Garrison Channel are carried as barred, and
  the tests fail if any hull, drawn at any size, is over one of them or over land.
- **The six berths are placed by me against the charted wall.** The chart gives no berths. Three
  are for cruise ships (two in Ybor Channel, one on the turning channel) and three are working
  berths at Hookers Point. They name places, not terminals or operators.
- **Every ship is turned in the basin at the head of Sparkman Channel and nowhere else.** She comes
  up bow first and leaves bow first. For the Ybor terminals she goes stern first up the channel
  after the turn; for the turning-channel berth she is eased across square; for Hookers Point she
  comes back down bow first. At the Ybor terminals and at Hookers Point the last few metres to
  and from the quay are square to it, as tugs and thrusters put a ship alongside.
- **The hours follow the brief's words, not a sailing list.** Cruise ships alongside at 6:15,
  6:40 and 7:05 AM and away at 3:10, 3:30 and 3:50 PM; one calls every day and three at the
  weekend. A freighter, a tanker and a barge with her tug keep their own hours. The day is laid
  out so that no two ships are under way in the cut at once going opposite ways. No port or line
  schedule was read.
- **Out in the cut a ship is drawn up to 1.5 times her size,** until a cruise ship is 44 pixels
  long, and never in the harbour. The narrowest bend has room for no more.
- **The island's boats and aircraft give way to the port.** Where the far shores or the ships'
  line come near, the boats' lane is brought in toward the island. Boats bound north leave by
  Seddon and Garrison Channels, and the water taxi goes up Garrison Channel. Landings on runway
  22 touch down 520 m further along, as a displaced threshold would put them, so that they cross
  the ship channel at about 70 m, above the tallest funnel. The airport's real thresholds were not
  read.

## A modest pass on the cruise ship, and an escort

The owner looked at the first ship close up and asked for a proper cruise ship's shape, separate
windows, balconies, lifeboats on davits, a shaped funnel, a bridge, a wake, and an escort of a tug
and a police boat. They asked for a modest pass in the atlas's low-poly manner, not a rebuild,
and no line's name or livery.

- **The ship.** A rounded, raked bow, sides that swell a little toward her middle, a rounded
  stern and a dark band at the waterline. Separate windows on five cabin decks, each with a
  balcony rail. Deck fronts that step back from the bow and are rounded. Eight lifeboats a side
  on davits along the boat deck. A bridge with wings and a dark band of glass across its front, a
  mast, and an oval funnel raked aft with a dark top. The pool stays on the top deck. A white
  streak astern and a V from her quarters while she moves, drawn with the glows the scene already
  has. The ship's mesh went from 963 corners to 7,092, and the one mesh every mover is drawn from
  from 146,952 corners to 173,475 (18%), still one draw.
- **The tug was already there.** The small dark boat the owner saw by the stern was the harbour
  tug the first version gave a cruise ship. It was reshaped, not doubled: a short, stubby hull in
  brick red, a black fender band round the sheer, a raised wheelhouse with glass all round, a
  funnel and a mast. Brick red because a dark hull did not show on dark water.
- **The police boat is new.** White, with a blue band, a cabin with dark glass, a light bar blue to
  port and red to starboard, and two outboards. Police colours and no force's name or crest. After
  dark the light bar flashes blue and red as a function of the time.
- **Alongside in the harbour, in line in the cut.** At first both kept alongside the whole way. In
  the whole-island view they could not be seen: the default wide view looks across the harbour
  from low in the east-southeast, and a cruise ship's upper decks hide anything within about 85 m
  of her far side. She comes in northbound and leaves southbound, so for half of every call the
  escort was on that side. Drawn larger, they also ran out of room beside her in the bends. Now,
  in the harbour, both keep alongside on the side away from her berth's wall, the tug forward of
  her middle and the police boat aft. Out in the cut the tug leads 150 m ahead of her bow and the
  police boat follows 150 m astern of her stern, on her own track, where they show from any side
  and a bend takes them as it takes her. The brief's words allow both: "ahead of or alongside" for
  the tug, "alongside or behind" for the police boat.
- **The move between the two takes five minutes.** Leaving, the tug runs up her side and round her
  bow and the police boat drops back round her stern; arriving, the reverse. It is finished before
  the far view starts drawing them larger and begins only after it has stopped. Beside her each
  keeps its place by her hull, so it cannot come closer to her side in a bend, and it moves onto
  her track only once it is past her bow or stern. The fastest either goes is 7.1 m a second,
  about 14 knots, the police boat catching up on the way in.
- **Drawn larger out in the cut by their own length,** until each is 12 pixels long, as the
  island's own boats nearly are, or the tug four times and the police boat nine times its size.
  Neither is then wider than the ship is drawn. At their largest they keep at least 23.8 m from
  her. They come onto the map and go off it at its edge as she does, leave her five minutes after
  she is alongside, and come back four minutes before she sails.
- **The routes, the harbour data and the timetable were not changed.**

## The escort's far-off sizes stay as they are, for now

The owner looked at the cruise ship and her escort and decided, on 2026-12-21: "Keep the escort's
far-off sizes as they are, so the tug and police boat stay easy to spot from the overview. We can
revisit the sizes in the later graphics pass."

- **Kept:** out in the cut, the tug and the police boat are drawn until each is 12 pixels long, at
  most four times (the tug) and nine times (the police boat) their size, and the cruise ship up to
  1.5 times hers (`enlarge` in `src/atlas/life/index.ts`). In the harbour none is enlarged.
- **Known to be out of proportion,** and against the brief's "without appearing
  disproportionately large from above". Being easy to spot from the overview was put first.
- **Left for the later graphics pass,** with the rest of how large things are drawn from far off.
  Whether the cars', aircraft's and people's sizes should come down was not part of this decision
  and is still open.

# Decisions · 2026-12-21

## Explore's list is the directory of /places, and its other places are dots when the map is close

The owner found Explore and Places overlapping: the map listed 24 landmarks and 4 events while `/places` listed over a hundred places. Explore's list now gives every place of the directory, with the categories and search of `/places`, and `/places` stays as the list that works without the map. The landmarks and events keep their pins, labels and drawers.

The other places are small dots, shown only once the map is close, at the zoom from which every landmark is labelled (`camera.zoom >= 3.4`). A place that is open, pointed at or found by a search shows at any distance. The owner chose this on 21 December 2026. Places that research puts at one parcel's centre share one dot, which carries their number; choosing it lists them. A place is drawn only in the years research gives it as plain years (an interval including its first year and excluding its last). A place standing today with no first year is drawn today only, and a lost place with no years is listed but never drawn. Nothing is carried back in time.

Considered and rejected: a dot for every place at every zoom (35 dots for 51 places on today's island-wide view, most of them in the Village, which buries the landmarks); labels for the dots (the landmark labels already fill the close view, so a dot's name shows when it is pointed at or focused); drawing a lost place with no end year until today (that would put a building on today's map that research says is gone); the landmark groups "Lost Landmarks", "Hotels & Apts" and the rest (two sets of categories for one directory).

## An Island Story is pinned beside the one place it is set at, or not at all

Island Stories were a page of their own, and the map knew of only three of them through fields on the story (`place`, `eventPlace`). Now one table, `src/content/story-places.ts`, says for each story either the landmark or event it is set at, and the other records it tells of, or why it is not pinned. The map, a landmark's drawer, the panel of a place or event and the place pages all read that table.

A story is pinned only where its own telling sets it at one place the map already draws, and only in the years that place's pin is drawn. Its pin is a small book beside the place's pin, not on it, so both can be pointed at; on a phone, where pins crowd, the place's pin carries a mark and its record names the story. A story about a time, a question or the whole island is not pinned, because a pin would say it happened at one point. It is listed under the year it is set in, by the year its own record gives.

The owner decided on 21 December 2026: pin the Coliseum story and the Tampa General hurricane story; do not pin the 1926 real estate bust yet; do not pin two hotel sites at the Mirasol (the hotel story asks whether the Davis Arms became the Mirasol, and one pin or two would answer it). Helen Wainwright appears only in the 1926 view, as a swimmer, once the map's moving life (#55) is in.

She is drawn in that view as a swimmer on an illustrative circuit in the water round the land the 1926 map draws (the natural islands, and the fill hatched as being made). The circuit is not shown as a line, because a story drawn as a route was already rejected. The caption says the figure is an illustration, that the report gives no surveyed course, and that the paper's date is not the day of the swim. The approved Explore plan left no recorded caption wording, so this wording was written from her Island Story.

The caption stands at the foot of the map, clear of the pins, the buttons and the way into the Village (since 2026-12-22, when the row of year buttons went). A phone has room for it on the whole island only: with a record open, or close over the Village, it is left out, because it would lie over the place the reader has opened. A tap on her opens her story, which says the same. She passes under the map's buttons, not over them.

Considered and rejected: a pin on the place's own pin (it hides the place, and the label collides); a story drawn as a route (the newspaper report of Wainwright's swim gives no surveyed course, clm-8264); pinning a story at each place it names (the East Davis story would stand at the Bay Isle building too, and a reader would count two stories).

## The Village is a view of the one map, and keeps its own dock for now

The owner found Explore and The Village overlapping: two pages drew the same map of East Davis, each with its own camera, timeline and list. The Village is now a view of Explore (`/explore?view=village`). The map, camera and scene are shared, and only the sidebar and the dock change. `/village` redirects to the view with its query, temporarily, and `/village/records` stays a page.

*The ruler has been shared since 2026-12-22: see "The years are one long ruler under a fixed marker". Since the same day `/village` is an address of its own again and shows the same view, so that search results describe the Village; `/explore?view=village` still opens it (#71).*

The view keeps the Village's dock (Past and Present, 1925 to today, the Village's dated marks) rather than the island's. One dock for both would be better, and is the next step: it would change what about a dozen browser tests expect of the dock, and this change is already the larger part of the move. The Future period is dropped: it showed today's buildings and a note that no planned development is on record. The owner chose this on 21 December 2026.

The chip that offers the view is shown only close over East Davis (zoom 3 or closer, with the centre of the map within 420 m of the Village), so the island-wide view stays clear. A Village storefront clicked on the island opens the view on that building, so the reader never meets a building with no record.

Considered and rejected: a permanent redirect (it would be cached by browsers and search engines before the owner has seen the view in use); keeping `/village` as its own page with a link to Explore (the overlap the owner asked to end); drawing the place dots in the view (the Village's businesses would be counted twice, once as dots and once as buildings).

## Explore gathers the map, the Village and the list in the header

The header had Explore, The Village and Places as three separate items, and the owner found that they read as overlapping pages. Explore is now a group like Stories, with three links: The 3D map, The Village, and Every place, as a list. Each link has one line saying what it is, so a reader can tell the list (which works without WebGL) from the map. The owner chose this wording and the list form on 21 December 2026. `/village` and `/places` keep their addresses.

Considered and rejected: a single Explore link with the Village and the list reached only from inside the map (the list must stay reachable without the 3D map); an ARIA menu (the disclosure pattern the Stories group already uses keeps Tab working as it does everywhere else).

# Decisions · 2026-12-22

The owner's list for the second fidelity pass begins with the controls over the map (`docs/atlas-fidelity-2-prompt.md`, section 4). These are the rules it changes.

## The time of day is one bar, and nothing opens

The owner wrote: "maybe it's just the timer slider in the top left-hand side that's just exposed and you can drag it. Or you can press now", and "maybe it's just kind of like a long, small, short rectangle". So the chip and the panel behind it are gone. One bar, 52 px high, stands at the map's top left on today's island and in today's Village, with the time, a slider and "Now". On a phone the same bar is in the Time sheet, under the years: see "On a phone the bar and the ruler are in the Time sheet".

- **The slider changes the light as it is dragged.** Its track is the day of that date: night, low sun and daylight where they fall in Tampa, so the shape of the day is seen without the six words that were there. Sunrise and sunset are in the slider's tooltip.
- **Gone:** the six quick times, the date row, the Map life switch, and the note that began "The buildings are today's on every date". The functions that served them are gone too (`quickPicks` in `src/atlas/sun-times.ts`).
- **A date can still be asked for in the address,** as `at=2026-12-19T19:00`. The date is then written beside the time, and the slider moves through that date. Nothing on the page picks another date.
- **Nothing in the bar changes width.** The time and the words under it have one width for every hour, and "Now" has one width on and off. When they did not, the slider moved under the hand that was dragging it.
- **What was in the panel and is still said:** that what moves and the lights at night are illustrations is in Map help and on the About page.
- **It is not read out every minute.** The time is written in an `output`, which a screen reader reads each time it changes unless told not to. The slider says its own value, and a line made for it is read when the time settles.
- **The time chosen goes along** into the Village and back, and so does `life=0`.
- **The event listed for the hour** stands under the bar.
- **Without WebGL** it is a line of text, as before.

Considered and rejected: an X on the open panel (the owner's first thought, dropped by the owner in the same message for the bar); the bar beside the years at the bottom (a time and a year on one line are easily taken for one another).

## Today's map has no note over it

The box "Today · ±5 m" and the Village's "Modern map" note are removed, as the owner asked. The figure stays in the sidebar's year panel. Earlier years keep their note, because it holds the key to the hatching and the dashed lines. The Village keeps "The Village in 1960 · surroundings not drawn", because without it an empty lawn reads as a fact.

## What moves has no switch

The owner asked for the Map life switch to go. What moves on today's map is always on. It stands still for a reader whose device asks for less motion, and `life=0` in the address leaves it out. The About page says both, and still says that the movement is an illustration and not a count. With `life=0` the swimmer of 1926 is drawn and stands still.

The weak point, on the record: a reader who is bothered by movement and has not set the device to say so has no control on the page to stop it. WCAG 2.2, success criterion 2.2.2 (Pause, Stop, Hide), asks for one where movement starts by itself, lasts over five seconds and stands beside other content. The About page has a link that opens the map without it, which is a way round and not a control on the map.

## The years are one long ruler under a fixed marker

The owner found that scrubbing "scrubbed too much information": 147 years on a track 840 px wide was 5.7 px a year in a window of 1440, 3.8 px in one of 1100, and 2.5 px on a phone. The timeline is now a ruler that is longer than the screen and slides under a marker that stays in the middle (`src/components/year-ruler.tsx`, its motion in `src/components/ruler-motion.ts`).

- **24 px a year at every size.** The brief asks for at least 14 on a desktop and 18 on a phone. 24 is also the least a target may measure (WCAG 2.2, 2.5.8), and 1926, 1927 and 1928 are all years with a record, each with its own mark to press.
- **One timeline.** The row of year buttons above it is gone. The 21 years with a dated record are marked on the ruler: a square for a map or survey, a dot for a record. Every fifth year is written.
- **Dragged, thrown, wheeled, tapped or typed.** It goes with the hand pixel for pixel, carries on when it is thrown, and always rests on a whole year. A trackpad moves it sideways; a notch of a mouse wheel is one year. A tap brings a year to the marker. The keys are those of a slider: arrows for a year, Page Up back to the last record and Page Down on to the next, Home and End. With reduced motion the year is there at once.
- **The keyboard and screen readers use a real range input** that lies over it, unseen. The marks are not stops of the Tab key, which could land on one far out of sight. They are buttons to a screen reader and to a pointer.
- **A mark is 24 px wide where the year before or after has one too,** and 44 where neither has. 24 is under the 44 px used elsewhere on the site. The two step buttons, 44 px each, reach every one of the same years.
- **What is chosen last counts.** A step, a key, a record opened, a link or the browser's Back while the ruler still runs from a throw stops it. The year and the time are written in the address a fifth of a second after they are chosen; on a slow machine Next brings an older address back after a newer one is written, and the page now waits for its own newest.
- **Page Up goes back in time on both rulers.** A plain slider goes up with Page Up. The island's timeline has gone back with it since it had the key, its step button says so, and the Village's ruler now does the same.
- **The Village has the same ruler,** from 1925, with its storms, sales and buildings marked, and keeps Past and Present. "One dock for both would be better, and is the next step" was written on 2026-12-21; this is most of that step. The two docks still differ in their ends.

Considered and rejected: a track that zooms (two gestures to learn, and a reader does not know which years are hidden); the browser's own sideways scrolling (it cannot rest on a year in every browser, and the year would be read back from a scroll position); a wider step only between the records (years would no longer be evenly spaced, and the gap from 1879 to 1921 is part of what the timeline tells).

## On a phone the bar and the ruler are in the Time sheet

The phone layout merged on this day (#72) fills the screen with the map and puts Places, Time and Layers in sheets behind a bar at the foot. This pass had been built with the time bar and the ruler over the phone's map. The merged layout stays, and its Time sheet holds this pass's bar and ruler in place of the clock and the slider it had. They are the same parts as on a wide map, with the same steps and the same keys, and they go by the sheet's width.

The weak point, on the record: the owner asked for a time bar that is "just exposed", and on a phone it is one press away. The sheet also covers the lower half of the map that the year or the hour is changing. Putting the bar over the phone's map as well is a small change if the owner wants it.

- **What is opened stands over its record.** The map is as high as the screen under an open record, and its middle was behind the record: a landmark's pin and name could not be seen. What is opened is now shown in the part of the map that stays in sight, with its name clear of the buttons: from the first record of a visit on, in an earlier year, and on a phone held sideways. The map reckons with a record of half the atlas and does not measure the sheet, which is lower while a record is still loading.
- **The bar marks the sheet that is on the screen.** With a story, a house or a Village building open it still marked the sheet behind, and a press on that name closed everything. Now one press leaves the record for the sheet.
- **A Village building's record scrolls in its own sheet.** An older rule let it run on under the bar, which hid part of it, and the whole page scrolled.
- **A record drawn up leaves 48 px of the map.** On a screen under 756 px high it reached over the site's header.
- **"The Village in 1960 · surroundings not drawn" is in the Time sheet,** under the ruler, because a phone has no note over its map.
- **A place's dot is drawn over its recorded point.** Its button grew to 44 px and the dot stood 10 px up and to the left of it.
- **The bar at the foot is as wide as the screen.** The site centres every `nav`, which drew it 186 px wide on a screen of 390, with the page to be seen on both sides of it.
- **Every control is 44 px,** in the sheet too, but for the marks on the ruler where two years with a record stand side by side.
- **In 1926** the swimmer's caption stands over the words about dragging and pinching.

## What lies over a wide map goes by the map's own size

The buttons were 40 px on a tablet and are 44. Seven of them in one column are over 308 px, more than there is where the map is short.

- **The buttons are one column at the right edge.** The map beside the panel is never lower than 510 px, so they fit. On a phone held sideways that is higher than the screen, and the page scrolls to the years.
- **The Village's timeline takes two rows where the map or the sheet is up to 740 px wide,** which is every phone and also a tablet beside the panel. On one row there it showed two or three years.
- **On the street walk** what is looked at stands 40 px above the middle of a low, narrow picture, because the walk's bar has its lower part.
- **The whole island is framed between the bar and the year's flag** on a narrow map, and a name that the flag, a button or a note would half hide is not written. The name of the landmark opened is always written, on the side of its pin where no button covers it.
- **Beside a panel drawn wide on a tablet** the map can be 281 px wide. The time bar then has its whole width and the buttons begin under it.
- **On the walk the bay is a sheet 2.5 km wide round the walker,** not 75 km. At some shapes of the screen, 390 by 844 among them, the wide one was drawn over the road.
- The button that closes Map help was 19 px and is 44.
- **Windows' high contrast** paints every background in one colour, which hid the marker, the marks and the slider's track. They have colours of their own there.

## The island timeline has two tiers of events and one column

Superseded in part on 2026-12-29 by "The timeline is six parts with their events inside", at the end of this file: there are 35 main events, and a main card is a date, a title, 40 to 140 words of text, then its photographs, films or chart, then its links. Kept as it was decided.

`/timeline` tells the island's story in 25 main events, chosen and written by hand in `src/content/timeline/milestones.json`. Every other dated record the site already publishes is a compact row the reader can add. Main events are always on: they are the page. A main card is a photograph, a large title, a date line with its evidence word, one or two sentences and up to three links. A compact row is a date, a plain title, its evidence word and a link to the page that shows it.

One column, with the spine on the left. Alternating cards left and right halves every photograph and makes the eye zigzag, and on a phone it collapses to one column anyway.

Considered and rejected: a horizontal timeline (it fights the page's scroll and is poor on a phone), a timeline library (a dependency and a second interaction model for 25 cards), and every dated record at once (111 rows, plus any dated Resident Stories, would bury the 25 that tell the story).

## The legend only filters (Seb, 21 December 2026)

The legend lets readers choose which kinds of events the timeline shows. It adds no way for readers to submit, suggest, edit, vote on or report events: no form, button, API route, table or queue. Dated Resident Stories appear read-only as the Neighbors' memories category. The page keeps its plain links to the existing `/stories/write` from the photo-wanted cards and the closing block (Seb, 21 December 2026); that page has its own accounts and moderation, and a story reaches the timeline only once it is published. The links show only while Resident Stories are available, as the homepage's own link does: otherwise they would lead to a page that says sharing is switched off, and the photo-wanted panel says only "We don't have a photograph of this yet."

## The legend writes the address and works without JavaScript

The categories that are on live in the address as `?show=storms,village`, in the legend's order. No `show` means main events only. The page is static, so the server never reads the address. Before first paint a short inline script ticks the boxes the address names, and CSS shows the rows of each ticked box, so a checkbox works with JavaScript off. With JavaScript, a change rewrites the address with `history.replaceState` (keeping a `#card` hash), keeps the card, row or era heading the reader is at where it was (or, when the change hides that row, puts the next item still shown in its place, so the row that ends an era gives way to the next era's heading, not its first card), and says what is shown in a polite live region ("Showing 25 main events and 22 storms."). The live region sits in the legend itself, so it is heard wherever a box can be ticked, the phone sheet included. The address is written by hand so the commas stay readable.

## Neighbors' memories are placed at their own start date

Published Resident Stories whose date is known appear under Neighbors' memories. They are read when the page renders, through `publishedStories`, page by page, under the cache tag and ten-minute refresh the homepage's stories use, so a newly published story appears without a rebuild. A story sits at its `dateStart` and shows its own `dateLabel` unchanged ("The 1960s", "1958 to 1964"), its title and byline exactly as published, the word Recollection, and its cover thumbnail with attribution. A story with no date is left out, not guessed. A recollection never supplies a fact or a label to a main card. When stories cannot be read, the category stays in the legend with the reason in place of its checkbox, and an outage is never cached as "no stories".

## A main card shows a photograph, a figure, a link out, or says a photograph is wanted

Superseded in part on 2026-12-29 by "The timeline is six parts with their events inside", at the end of this file: a card holds a list of any of the four kinds of media, films included, and one with nothing to show says nothing about it. Kept as it was decided.

- **Photograph:** only rights-cleared ones (public domain, no known copyright restrictions, or CC BY and CC BY-SA with attribution), shown whole on a mat, never cropped, filtered or enlarged past about one and a half times, with the full credit under it.
- **Figure:** drawn from the record, for the two cards whose evidence is a reading: the 1957 lot count and Helene's tide gauge.
- **Link out:** a photograph we may not show is linked at its holder (the 1966 Phantom crash, at the University of South Florida).
- **Wanted:** an honest empty panel that says no photograph is in hand yet, with a plain link to `/stories/write` while Resident Stories are available.

Never a photograph from another date presented as the event.

## A card's evidence word is the most cautious claim it cites

The word under a card's date is the most cautious class among the claims the card cites, in this order from most certain: Primary record, Corroborated, Estimate, Interpretation, Recollection, Unverified, Speculation, Unknown. A conflict member the card does not cite does not lower it. "Accounts differ" appears when a conflict the card shows is still open in `research/reports/conflicts.md` (open unless its status starts with "Resolved"); resolved conflicts appear only under How we know. A card may leave out a conflict that is attached through one of its claims but is about a fact its text does not state; the compiler requires the reason beside it. How we know still gives such a conflict, with every side and that reason, because the card quotes one of its claims as the record; only a conflict the card shows marks it Accounts differ.

## A card's date comes from the record

The compiler fails when a card's date disagrees with its first research event: it must have the same start and precision, or a coarser precision whose start begins the event's start. An end must be the end of one of the card's events or cited claims, or the unit after its latest event (a card from November 2024 whose last event is in August 2025 ends with August 2025). Seven of the spec's drafted dates changed to meet this. Two islands in the bay reads 1874 to 1879, the years of the charts that measured them (evt-0001), not "Before 1924". The boom ends reads June to August 1926 (evt-9907), not "Summer 1926". Stone & Webster finishes the island reads August 1926 to December 1927 (evt-9408 to evt-9909). D. P. Davis lost at sea reads October 12 or 13, 1926 (below). An airport on the south end reads June 1934, when work began (evt-0027); its text carries 1937 and 1938. The teardowns reads November 2024 to August 2025, and Davis Islands today reads July 2025 to April 2026, the dates of their events.

A day the accounts dispute reads as one of two days: "October 6 or 10, 1924" for the start of dredging (cfl-0008) and "October 12 or 13, 1926" for Davis lost at sea (cfl-8211). The research stores each as a range, which would otherwise read "October 6 to 10", a five-day event that never happened. The compiler allows the form only on a range between two days, on a card that shows an open conflict. The creation series still shows these two events as ranges, as it did before.

## The writing rules are checks

Superseded in part on 2026-12-29 by "The timeline is six parts with their events inside", at the end of this file: a title is 4 to 14 words, and a text is one to three paragraphs of 40 to 140 words. The other checks stand. Kept as it was decided.

Seb's rule of no machine-made writing is enforced by the compiler and the tests, not by review alone. A title is 2 to 6 words, with no colon, question mark or exclamation mark. A card's text is one or two sentences and 45 words at most. Every number in a card (10 or more, or with a decimal point) must appear in a claim the card cites, in the title of an event it cites or in its date, or carry a written note. The phrases in `src/content/timeline/copy-rules.json` and the em and en dashes fail the build in cards, eras, captions, alt text and link text, and a test reads every string the timeline's components can show for the same words.

## Nothing from the owner or an internal project message is published

The timeline never shows a source whose rights call it an internal project message, or one recorded as an owner decision, personal communication or personal recollection, and never shows a claim that cites one, because such a claim's value repeats the message. A card that cites one stops the compile; a conflict leaves such a claim out of its sides; and a last check reads the whole compiled file for the words of any of them. The Village rewords the owner's recollections instead ("Recollection of the site owner"); the timeline has no need of them. The first case is the Coliseum fire (cfl-0040): How we know shows the four accounts and the register's resolution, not the owner's decision that closed it.

## One date helper for the site

`src/content/dates.ts` holds the creation series' date helpers, generalized: the exclusive end applies at every precision ("June to August 1926" for months 1926-06 to 1926-09), decades read "The 1950s", and a sort key pads any date to a day. `creation.ts` re-exports them. Three dates on the creation series' master timeline now read as their stored intervals say: evt-9907 "June to August 1926", evt-1202 "September 18 to 19, 1926" and evt-9909 "November to December 1927".

## Compact rows come from the pages that already show them

A row is published only where a page of the site already shows the event, and links there. A row shows a small photograph only where the photograph is of the event itself and its catalogue date agrees with the record: three rows have one (the February 1926 aerial, the Bay Isle building in June 1926 and the Country Club in 1926). Two candidates were left out because their dates disagree: the newsreel crew at the Administration Building (1925 in research, April 1, 1926 in the library's record) and the Davis Arms site (catalogued July 10, 1928, inscribed July 7). The rows come from: the creation series, After the Boom (the 1927 to 1945 series), the storms page, the D. P. Davis houses page, the Village, Old Tampa Photos places, Explore's lot readings and the landmark milestones. Where two pages show one event, the order is storms, creation, After the Boom, houses, Village sales, Old Tampa Photos. After 1945 keeps its timeline in TypeScript rather than compiled content, so the compiler cannot read it yet; its research events are held or listed for intake review like any other. A row's evidence word is the most cautious class of the research behind it, which for Village sales is stricter than the Village page, which shows the firmest. Events that no page shows, and landmark years with no research event, are listed for intake review in the compiled file and the pull request, not shown.

## $1,683,582

The first sale's total is $1,683,582 on the timeline, as on the rest of the site (clm-2232, clm-9916). The rounded $1,683,000 (clm-0055) is shown under How we know with its source.

## The page ends with today

Cards, rows and memories run in date order within each era, a card first on a shared day. The one exception is "Davis Islands today": it describes the present, so it closes the page whatever is switched on, and rows or memories dated inside its span (July 2025 to April 2026) come before it. The closing links follow it.

## The timeline in the rest of the site

Superseded in part on 2026-12-29 by "The timeline is six parts with their events inside", at the end of this file: the index holds 35 cards in 11.7 kB (3.7 kB compressed), and all six tiles on the homepage have a photograph. Kept as it was decided.

The header lists Timeline right after the Explore group. Its search has a Timeline group that matches a card's title, its sentences, its printed date or any year it covers, always the whole query, so "Phantom" finds the 1966 crash and "No such place" finds nothing. The header loads a small index of the 25 cards on every page, 8.2 kB (3.0 kB compressed); 3.6 kB of that (1.7 kB compressed) is each card's text, so the search can match its sentences. The homepage shows the six eras, five of them as photographs (no cleared photograph of the storms era exists yet, so its tile is typographic), Explore's year panel lists that year's cards, and Island Stories, the chapters of all three series (creation, After the Boom and After 1945), the storms page, the sources page and the saved shelf link to the cards they share, and a card's story link can name a chapter of any of the three.

No link to the page prefetches it: not the header's Timeline link, the homepage section, the "On the island timeline" links on stories and chapters, the storms page's Helene link, Explore's year panel or the saved shelf. It is the site's largest page to prefetch (about 53 kB, and its first photograph with it), and the homepage section sits close enough to the top that every homepage visit would have fetched it. The homepage's era photographs wait until their section nears the screen, so they do not compete with the homepage's own picture.

## A photograph's credit sits under it, on rows too

A row's small photograph is a figure with its credit directly under it, as on the cards. It keeps its space, from its width and height, while it loads, and one that fails to load leaves that space with "Photograph unavailable" in it, so nothing below it moves.

## The phone sheets are modal

Superseded in part on 2026-12-29 by "The timeline is six parts with their events inside", at the end of this file: the list of eras is now the list of parts and their events. Kept as it was decided.

Below 1100 px the legend and the list of eras open as bottom sheets. While one is open, everything beside it is inert, as its `aria-modal` says, so focus and a screen reader stay in the sheet; Escape, Done or a tap on the scrim closes it and focus goes back to the button that opened it. A window that crosses 1100 px closes an open sheet and keeps focus on a control the reader can see. Until the page's scripts arrive, a small inline script lets Show open the legend and the era button reach the list of eras, so an early tap is not lost. The sheet it opens is modal in the same way, with the page behind it inert. It stands down once the scripts run: the legend keeps a sheet it opened, or, on a window that has grown past 1100 px in the meantime, closes it, since a wide window shows the legend as its panel.

The legend is not a `<dialog>` element: a closed dialog is hidden by default, and the same element is the wide layout's panel and the legend that works without scripts.

## Back, Forward and the header's link on the timeline

The page keeps the browser's history usable as Next's router expects it. A new hash on the page (a header search result, an era link, Skip to content) makes an entry without the router's state, and the router ignores Back to such an entry from another page: the address changes and the old page stays on screen. So the page replaces each such entry with its own address through the router, which then stamps it. Back or Forward between two entries of the page leaves the reader where the browser puts them rather than jumping to the card the hash names, and the address is read again for the legend. Choosing Timeline in the header or the phone menu while on the page is a push the router makes without remounting the page, and the legend reads the address again then too, so it starts from the main events. A page mounted by Back or Forward lets the browser restore the place; one reached by a link a moment after a Back elsewhere is a new visit, and the card's title takes focus.

The last two need the browser's Navigation API, which tells a traversal from a push. Without it, Back or Forward between two hashes of the page goes to the card, and the header's link keeps what the legend showed, as before.

Chrome can record a scroll in the history entry up to a second late, so Back taken within a second of scrolling, then Forward, can return the reader to where they were a second earlier. A page with no script at all did this 6 times in 20 (none in 10 when the reader paused 1.5 seconds first). The page leaves it to the browser: fixing it would mean the page restoring the place itself for every entry of its history, which costs more than the rare quick Back and Forward it would correct. The browser test pauses before Back for this reason.

## How we know quotes the register in public words

Superseded in part on 2026-12-28 by "The chapter drawers share the timeline's public wording", below: the wording moved to `src/content/conflict-wording.json`, and the chapter drawers print it too. Kept as it was decided.

How we know quotes the conflict register's sides, possible reason and status as recorded, without the research ids that point researchers to their records (claims, sources, assets, buildings, aerial readings and acquisition items such as A9401): a parenthetical drops the pieces that name one, and a photograph's date note drops a sentence that names one. Where the register's words are a note to the editors, or say something about this site that is no longer true, the timeline shows public wording from `src/content/timeline/conflicts.json` instead, field by field, each entry with the reason it differs. Eight entries have it: cfl-0001 and cfl-0014 speak of this site's earlier text, removed on December 15, 2026, as "the current site"; cfl-0005, cfl-0012, cfl-1211 and cfl-9903 have statuses written as instructions or working notes; and cfl-0040 and cfl-9501 name ids the general rule cannot take out cleanly. Whether a dispute is open still comes from the register's own status, so wording can never open or close one, or add or drop a card's Accounts differ. The compile stops when wording names a dispute no card shows or waives, and when an id would still reach the page, so a new register entry with ids in its sentences needs wording before a card can show it. The register itself is unchanged, and the chapter drawers of the creation series and After the Boom still print it as written.

## The 1957 card reports the reading, not bounds

The research gives the 1957 aerial reading as 1,311 to 1,704 built parcels of 1,986 (clm-5202), counting the 393 it could not call as either. The open register entry for the same reading (cfl-5202) says the model over-counts and puts the true figure at about 1,100 to 1,300, below that lower bound. So the card says what the computer reading found, a building on 1,311 parcels and 393 it could not tell, and keeps the Interpretation word and the Accounts differ mark. Explore's lot panel, which is main's, still gives the bounds.

## A card leaves out a detail the accounts dispute

The hospital card said Tampa Municipal Hospital opened with 186 beds. The register now records three figures for the opening (cfl-1211): 180 in the island company's paper of November 2, 1927, 186 in the hospital's own timeline and 250 in later histories, with the 1927 figure preferred for the opening announcement. A card is one or two sentences about the main event, so it now gives no bed count and waives the conflict with that reason, as earlier cards waive a disputed street prefix or house count their text does not state. How we know still quotes the hospital's timeline as its source words it, 186 beds included.

## Phone layout below 740 px

The timeline uses the site's own phone breakpoint, 740 px, not the 700 px the brief suggested, so the header and the page change together. Its narrow layout is written as the exact complement of the wide one (`not all and (min-width: 1100px)`), and the phone rules add to it at 740 px and below, so a window whose width falls between two whole CSS pixels, as at 125 percent scaling, still gets exactly one layout. The scripts test the same `(min-width: 1100px)`.

# Decisions · 2026-12-23

## Pages say what is known, and sources open on request

The owner reviewed `/houses`, `/values` and `/storms` and asked for plain wording across the site, except the stories. The pages had been written as a research report: evidence labels beside sentences, "unconfirmed" and "not yet verified" in running text, rows of counts, and method notes in the open. Outside the stories, a page now follows these rules.

- **Say what is known.** If something is not known, leave it out. Do not announce the gap, and do not grade a sentence in the text ("unconfirmed", "probably", "corroborated").
- **Never state more than the record supports.** Where accounts disagree, the page gives the part they share, or names who says it ("Library date: July 10, 1928"). The disagreement itself is kept, in full, under "View sources".
- **Sources, methods and conflict notes open on a click.** `Reveal` and `ViewSources` in `src/components/reveal.tsx` are plain `<details>`, so they work without scripts, from the keyboard and from a link to something inside them.
- **One strong number, in a sentence.** `BoldFacts` holds one or two whole sentences. No rows of statistics, and no count of zero.
- **A heading says what the section is.** "Value by street", not a line of mood.
- **No em dashes** in text a reader sees.

The research files are unchanged. Plain wording lives beside the pages (`house-copy.ts`, `landmark-copy.ts`, `place-copy.ts`, `storm-copy.ts` and the timeline's own content files), so a correction in research still reaches the page through the compile scripts, and the evidence classes, claims and conflicts stay available to the "View sources" panels. The stories keep their own evidence labels and notes until the owner reviews them. (The disputes in their Sources & Evidence drawers took the timeline's plain words on 2026-12-28: see "The chapter drawers share the timeline's public wording".)

# Decisions · 2026-12-22

## A prefetch fetches a page's data and code, not its pictures

Next prefetches the route behind each link in view, and React writes a preload hint into a route's payload for every `<img>` its Server Components draw without `loading="lazy"`. The prefetch applies those hints to the page that is open. Every page with the header's logo in view was downloading the homepage illustration (590,322 bytes, at high priority) and two story pictures, and a footer in view added the story covers, the identity page's icons and the footer pages' data and code.

- **Pictures.** A picture its own page loads at once, such as the homepage illustration or a story's lead picture, is drawn by `LeadImage` (`src/components/lead-image.tsx`), a Client Component. Its page's HTML still preloads it, and the payload carries only its props. A picture further down a page is `loading="lazy"`, which keeps it out of both. A prerendered payload carries image hints only for the two site logos, which every page already shows. `tests/browser/prefetch.spec.ts` holds `/about` to this.
- **The footer's fourteen links are not prefetched.** The footer comes into view at the end of any page read through. On a phone, where the header's links sit in the closed menu, its links made `/about` fetch 26 payloads and 14 scripts (255,279 bytes, Explore's and Storms' page chunks among them). A footer link now loads its page when followed. The footer's logo still links home, a route the header's logo has already prefetched, and the header still prefetches the links it shows, so going home stays immediate.

Considered and rejected: `prefetch={false}` on the home links alone (the homepage's payload would still carry its pictures for any other link to `/`, such as the 404 page's, and Home would lose its immediate navigation to save about 15 KB a page once the pictures are out); switching off only the footer's 3D Map link (The Village link redirects to the map and fetches the same chunk, and Storms' page chunk is about as large); making the story covers in lists lazy (it would also change how `/stories` and `/stories/island` load their first covers, a separate decision).

# Decisions · 2026-12-22

## Where two layouts meet, both test one bound

In `src/app/globals.css` the narrower layout at a breakpoint keeps `(max-width: 740px)` or `(max-width: 900px)`, and the wider one is its negation, `not all and (max-width: 740px)`. A wider layout with an upper bound of its own nests that bound inside the negation (`@media not all and (max-width: 900px) { @media (max-width: 1320px) { … } }`), because a Media Queries 3 `not` negates the whole query it starts. A window can be a fraction of a CSS pixel wide, 740.5 px at 200 percent zoom or 740.8 px at 125 percent display scaling, and the file's old pairs, `(max-width: 740px)` with `(min-width: 741px)` and `(max-width: 900px)` with `(min-width: 901px)`, gave such a window neither layout. It now gets the wider one. At every whole width nothing changes.

Max-width is the bound kept because the site is written desktop-first: the other stylesheets test 740 and 900 px with max-width 40 times and with min-width 7 times, so a fractional window gets the wider layout from globals.css and from nearly all of them. The island timeline negates min-width for its own 1100 px bound, `not all and (min-width: 1100px)`, where its wide layout is the one written first. The rule is the same: keep the bound the rules already use, and negate it for the other side. `tests/browser/breakpoints.spec.ts` checks every query in globals.css half a pixel inside each bound.

Considered and rejected: keeping min-width and writing the narrower layout as `not all and (min-width: 741px)`, which needs no nesting but puts a fractional window in two layouts at once wherever a page's own stylesheet has max-width rules (measured on eight pages by display, position, flex direction and wrap, grid columns, visibility, order and float: at 740.5 px, of the homepage's ten elements whose layout changes between 740 and 741 px, five took the 740 px layout and five the 741 px one; at 900.5 px the footer took the 900 px layout on every page while elements of the homepage, `/about` and `/values` took the 901 px one. With max-width kept, all of them take the wider layout except the category chips on `/places`, which follow `places.css`'s own `(min-width: 741px)`); range syntax, `(width <= 740px)` and `(width > 740px)`, which Next's build rewrites, through postcss-preset-env for Next's default browsers, as `(max-width: 740px)` and `(min-width: 741px)`, the pair this replaces; `(max-width: 740.98px)`, which narrows the gap to a fiftieth of a pixel without closing it.

## The owner lifts five rules for today's map (2026-12-23)

The rules above that kept colour and material off the roofs were written when no source for either was in the repository. The owner replaced them in December 2026, for the present-day scene only (`docs/atlas-fidelity-2-prompt.md`, section 2):

- **Coverings are named and drawn.** "No tile" and "No named covering" no longer hold. A roof is barrel tile, flat tile, shingle, metal, slate or membrane where the County's building record says so or the aerial photograph shows it.
- **Colour is taken from the air.** A roof's tone is read off the aerial inside its own outline, corrected for the light it was photographed in.
- **The County's building records are used for the whole island:** exterior wall, roof cover, storeys and year built, as the Village already had them.
- **What is known of a house decides how it is drawn.** The random tone is now only what is left where nothing is known.
- **220 East's awning** is to be the real one.

Bringing in the aerial, a new OpenStreetMap extract and new lidar readings was approved with them.

What does not change:

- **A detail carries its source, its date and how sure it is,** in the files under `data/scene/`. A field nobody has read holds an ordinary default marked `estimated`. The map's own interface says nothing of either.
- **What the owner says is a source,** recorded as "owner, December 2026". Places and sizes still come from the aerial and the lidar.
- **Earlier years draw none of it.** They keep the forms and tones they had.
- **`research/` is not edited.** New readings go in `data/scene/`.
- **No owner's name, folio or street address is published,** and no aerial, point cloud or downloaded photograph is kept in Git.

The tests that held the old rules now hold the new ones: `tests/dressing.test.ts` asks that a building with a recorded look is drawn in it, that only a building without one falls back to the default tones, and that no year before the survey shows either.

## The aerial's colours are corrected before they are recorded (2026-12-23)

The County's aerial of winter 2022 to 2023 is the sharpest picture of the island from the air, 7.5 cm a pixel, and it is overexposed: a gray street reads almost white. A colour copied straight off it would make every roof pale. So a reading is turned back into what the surface reflects, along a curve fitted to two things whose reflectance is known, asphalt and concrete, and written down as that. A roof is then lit by the map's own sun like everything else.

- **Shade is left out.** Only the part of a roof the sun fell on is read, and a cluster of dark blue pixels beside a lighter one of the same covering is a tree's shadow and not a second colour.
- **The photograph is looked at and not kept.** The County states no terms of reuse for it, so Git holds the readings alone. The pictures in pull requests use the public-domain aerial of the National Map.
- **The lidar is newer than the photograph,** January 2025 against winter 2022 to 2023. Where a building was replaced between them its form is the lidar's and its colour is marked `estimated`.

- **What is recorded and what is drawn differ by one curve.** The files hold what a covering reflects. The map's streets and lawns are drawn as bright as a photograph in the sun, so beside them a roof drawn as recorded came out a third too dark and tile turned brown: the first audit named it 279 times. `sunlit` in `src/atlas/street/surround.ts` passes a roof through the curve measured on the photograph, at three quarters of its exposure, where old asphalt lands on the map's own asphalt. Rejected: recording the brighter tone, which would make the file say something untrue about the roof.
- **A bright, barely tinted roof is white.** Red and green reach the top of the photograph's range before blue does, so plain white was read as yellow.

## A roof is a set of planes (2026-12-23)

The lidar summary held three heights a building, and a tower was put where a formula guessed. The returns themselves are now read (`scripts/scene/cloud.py`, `roofs.py`): planes are grown through them, the lines where two meet or one steps down to another are straightened, and the pieces are written to `data/scene/roofs-2026.json` as polygons in the roof's own height. `src/atlas/street/roof.ts` draws them, with the walls between levels, for the map, the walk and the storm replay alike.

- **What stands on a roof is a box where the lidar found one.** The rule that put one to four housings on a flat roof is used only where the roof has not been read.
- **Under a tree** a plane is carried on from what can be seen beside it to the building's outline, and says `estimated`.
- **An earlier year keeps the old massing.** A roof measured in 2025 is not shown on a building's form in 1952.

- **Walls follow the roof where outline and roof disagree.** The City's outlines take in courts, terraces and wings that have gone. A wall stands on the outline where a measured roof comes within 0.6 m of it, and otherwise under the roof's own edge.
- **A plane the lidar passes through is a screen.** Such planes over pools are marked in the data and not drawn as roof.

## Trees stand where the lidar found them (2026-12-23)

The planting rule is off wherever the lidar covers the ground, which is the whole island. Every crown is cut out of the returns with its height, its width, the height of its lowest leaves and, where it can be seen, its trunk (`scripts/scene/trees.py`). Its kind is read from the City's inventory where the tree is in it, and otherwise judged from its form and colour by a classifier taught on trees that were recognised by eye, with the share of its votes kept beside it. A crown over a court, a pool or a street is cut or moved only where the lidar shows no leaves there.

## The ground is drawn from the record, and only today's (2026-12-23)

Lawns, drives, walks, patios, pools, screens, docks, curbs, sidewalks, painted lines, fences, walls, hedges, street lamps, power poles and
their lines are read from the aerial and the lidar and drawn where they are (`scripts/compile-grounds.mjs`, `src/atlas/yards.ts`,
`src/atlas/poles.ts`). An earlier year draws none of it.

- **One mesh a kind and patch, not one a thing.** The ground is cut into squares and only those in view are drawn (`src/atlas/patches.ts`).
- **Two measures of detail, both by size on the screen.** From high up one simplified sheet stands for the whole ground, and a leaf, a post
  or a shrub that would be finer than a pixel or so is not drawn. Nothing is chosen by distance alone, so a phone and a desktop each get what they can show.
- **Two places are traced by hand** and replace the script's reading there (`data/scene/grounds-by-hand-2026.json`): Villa de Leon with its
  corner, and the lots along Lucerne and Formosa Avenues. They set the standard the rest of the island is judged by.
- **Dressing is not a record.** Parked cars, single shrubs in a bed and the beds along house fronts outside those two places are set by a
  fixed rule from the thing's own place. The scripts say so and no data file holds them.

## Villa de Leon has its own model (2026-12-23)

`src/atlas/street/villa-de-leon.ts` draws the building by hand from the owner's description, one licensed photograph of the court, the
lidar and the aerial. The rest of the island follows the rules for a building of its kind. A second building gets a model of its own only
where its form cannot be said in those rules.

- **Where the sources differ the measured one gives the size and the photograph the form.** The tower's height is the lidar's, its three arches the photograph's.
- **Earlier years keep the plain mass**, as nothing here says how the building looked then.

## Today has its own light (2026-12-23)

The map's light was even, with shade at seven tenths of the sun. Drawn in it, true colors looked like paper. Today's island now has a
stronger sun and less sky (`daylight.today`, `src/atlas/light.ts`), so shade is a little over half of what is lit; the aerial has it at 0.45.
The tones of 213 shingle roofs, 23 streets, 88 drives, 310 trees and 88 palms were then measured on the picture and on the photograph and
the sun's color set between them. Earlier years and the storm replay keep the old light.

- **Walls take light from the paving.** The sun on pale concrete and lawn throws light back up at a wall, and without it a wall in shade was
  a third too dark (`daylight.today.bounce`). The rose of Villa de Leon was set against the photograph of the court with it, in sun and in shade.
- **At dusk the bay mirrors the sky overhead.** It mirrored the horizon alone and turned maroon.
- **As the sun gets low the sky's share comes back**, or the land goes gray an hour before sunset.

## A park, a field and a court take the surveyed ground (2026-12-24)

A park was one mint sheet and a clay court an orange one, laid over whatever the survey had read there. Today the paths, lawns, parking and
gray clay of the survey show instead. The old sheet stays where it was, unseen, so a click on a court still opens the place it belongs to.
Earlier years draw it as before.

## A wall stands under its roof, and each slope has its own light (2026-12-24)

The City's outlines and the lidar's roofs differ by a meter or so, and walls came out through the eaves on 957 buildings, 7.3 km of them in all.
The lidar has the better place, so today an outline that lies to one side of its roof is drawn under it (`scripts/leaning.mjs`: 578 buildings,
0.9 m at the median) and a wall ends behind the eave. The City's outline stays in the record as it was published. 0.7 km is left, mostly
wings and courts whose roof no source shows.

- **Slopes differ by the way they face.** Seen from above, the map's sun alone left the four sides of a hip roof nearly one tone. A slope
  that faces north is now up to 18% darker, as the photograph has it by a wider margin (0.56 of a roof's mean, here 0.73). It is light, not
  the roof's color, and the color on record is the mean of the slopes.
- **Eighteen roofs near the two finished places are set right by hand** (`data/scene/roofs-by-hand-2026.json`), each with the reason (one of the eighteen has been drawn again whole since, in `data/scene/places/left-houses.json`).

## Weather and leaves are drawn at the size a photograph shows them (2026-12-24)

Two reviewers who had not seen the work before put the same two things first: leaves the size of a door, and surfaces with nothing on them.

- **A stain is by chance, how strong it is was measured.** On the aerial one roof, road, drive or lawn goes 2 to 12 levels of 255 from one
  place to the next. Today's surfaces now do the same (`worn`, `src/atlas/surface.ts`): streaks down a roof, a trowel's mottle on a wall, soft
  blotches on paving. Where each one lies is scene dressing, like the grain under it, and no record says so. The mean stays the color on record.
- **A crown's grain is a hand or two wide.** The leaf sheet has 150 small tufts to a bough where it had 30 large ones, and the masses inside a
  crown carry the same pattern, so none shows as a bare ball.
- **A pool can be dark.** The sky mirrored in the water was strong enough that no pool could be darker than a medium blue. It is a third of that now.
  The water's own tone is set so that with the sky in it the pool has the color read from the photograph, fitted to 13 pools drawn and measured.
- **Mowing stripes were left out.** The photograph shows them on a few lawns and not on others, and nothing says which have them today.

## The first view is of the same island as a close one (2026-12-24)

From the height of the whole island the Village's shops had orange roofs, picked by rule from a list of tile colors, and changed to their
real gray as the view came down. They now have their own roofs and walls at every distance. The brick of the crossings was a clean red; it
takes the worn gray-brown of the 2023 aerial. And the offset that keeps a roof out of its own shadow now follows the size of a shadow's
pixel, so flat roofs no longer show stripes from afar. All three are today's only.

## The mean of a roof is the photograph's, and a wall that looks away lies behind its roof (2026-12-24)

- **Pitched roofs are painted in more light than flat ones.** The map's sun stands in the east and left a shingle roof at 0.73 of the
  photograph's light, all its slopes together. Each slope is now lit by the way it faces (`slopes`, `src/atlas/street/surround.ts`), and the
  same 49 roofs measured from above come to 0.97 for shingle, 0.99 for flat tile and 1.03 for metal. The color on record is unchanged.
- **The dotted lines along the eaves had one cause**: on the far side of a house, seen low, the board and the wall under an eave lie closer
  behind the roof than its depth changes over a pixel. An outside wall that looks away from the eye is now set 0.6 m back (`Walls`, `mesh.ts`).
- **Nothing is made up that the lidar would have seen**: no canopy over a door where all the roofs of a house were measured, and no windows in
  a wall of less than 2.1 m between two levels of a roof. A taller wall between two levels has a row of windows to each storey.
- **Thin teeth on the edge of a roof are filed off** (`filed`, `scripts/straighten.mjs`: 89 buildings, 98 corners).
- **Where the lidar and the photograph differ on what stands, the lidar is followed**, as it is two years newer: a clerestory step of 1.7 m
  along a ranch house and a west wing rebuilt where a patio was are drawn.

## What the audit named was looked at again, and sometimes it was the map that was right (2026-12-24)

- **A finding is a lead, not a fact.** One said the map drew a street under the oaks near Davis Boulevard that does not exist. The lidar's
  ground returns show it, curbed island and all, so it stays. Five missing buildings are missing: their lots were bare by January 2025.
- **The edges of the 90 largest lots are smoothed** (`scripts/scene/settle.py`). Read between parked cars and boats they had teeth meters wide.
  An outline that is wrong under trees is not cured by that, and is left for tracing by hand.
- **A test follows a measurement, not the other way round.** One asked the Villa's side street to be ten levels paler than the boulevard, from a
  first coarse reading. Measured again it is eight or nine, and the test now asks for that.

## The eye is right about what it sees and not always about why (2026-12-24)

The fourth round's reviewers called dark roofs too pale and streets too close to the sidewalks. Measured on 93 roofs and five stretches of
street, most were within a few levels of the aerial. What was off was something else, and that is what changed:

- **Shingle had no texture.** It had 0.3 levels of fine detail where the aerial has 2.3. Each tab now has its own tone (`speckle`,
  `src/atlas/surface.ts`). Soft stains of the same strength were tried first, matched the numbers, and looked like camouflage.
- **Only the darkest roofs were too light**, by up to a fifth, because the film's curve lifts them (`exposed`, `surround.ts`).
- **Sidewalks were eight levels too dark.** The streets were right.
- **Bare soil on a cleared lot was invented.** The lidar shows the lot bare of trees and house and nothing more, so it is grass.
- **A gable is one wall.** It came as two halves, and half a gable could stand empty, two storeys high.
- **A deep eave two storeys up has no post** unless there is a row of them: about 120 buildings had a lone one.
- **A live oak forks well under its leaves**, on a trunk a sixth thicker than before.

## The ground is made when a view reaches it (2026-12-24)

With the real curbs, drives, fences and pools of the whole island, the first picture took about twice as long to come as after phase 2:
all of it was made before anything was shown, though a close view takes in a few lots.

- **A square of ground is made the first time a view takes it in** (`detail`, `src/atlas/yards.ts`), the nearest first, as the roofs already
  were. From afar one plain sheet stands for all of it, and nothing else is made. Squares are 250 m and not 400.
- **The first picture of the island is the one for a view from afar.** Roofs and fine ground come in the pictures after it, as the leaves of the
  trees already did. A reader may see them arrive.
- **The view decides which houses get their roofs**, and not a circle round its middle, which could miss a house in a corner of the frame.
- **A machine that draws slowly builds more for each picture**, because a picture costs it more than a square does.
- **A sheet seen through is drawn once.** Fences, screens, lettering and contact shadows were drawn as backs and then as fronts, with a shader for each.
- **Rejected:** giving the first picture no ground at all, which is quicker still and shows an island without streets; and a coarser record of
  the ground for phones, which would be another file to keep true.

What this does not cure is the size of the record: `grounds.generated.json` is most of what the map now loads beyond phase 2.

## Sports grounds, today's water and Australian pine (2026-12-24)

The tennis pads had been read as gray asphalt, and the ball-field clay as one jagged parking outline. Today the eight courts are clay, with run-off, nets, benches and lights from `data/scene/fields-2026.json`, and each diamond is a clean clay arc with a grass infield. A crown over a court is left off the drawing; the lidar record is unchanged. A tall narrow crown the classifier called broadleaf is drawn as Australian pine. Today's bay is darker (`seen` in `src/atlas/water.ts`); earlier years keep the colours they had.

- **Rejected:** inventing the ~90 County-counted pools the photograph and lidar do not show, without the County extra-feature cache in this session.
- **Present day only.** Earlier years draw none of the fields, furniture or today's water.

## A view is measured at night, in a storm and at the lowest level too (2026-12-24)

The speed of phase 3 was first measured in the brief's six views, by day and at the best picture level. All six were within the 15%. Views
outside them were not: a street at night, a landmark, the middle zooms and the lowest level took 78 to 119% longer on a phone, and the storm
replay twice as long, so that two of its browser tests ran out of time.

- **A shadow is looked up once and not five times where a machine draws slowly, and not at all at night** (`atlasShade`, `src/atlas/surface.ts`).
  The soft edge took more than any other single thing. At night the lamps give the light and nothing casts by the moon.
- **A mesh of fewer than 800 triangles is one patch** (`few`, `src/atlas/patches.ts`): sending it in nine takes the page longer than drawing what is
  out of view.
- **A tree under 14 pixels wide is one mass where no plant is drawn in detail** (`boulder`, `src/atlas/flora.ts`): a wider view, night, a slow
  machine. On the lower levels plants are drawn as if from a little farther off.
- **In the replay each plant takes the form that its width on the screen is worth to that eye** (`aloft`, `src/atlas/flora.ts`). They used to go by
  their distance from the middle of the view, which drew leaves on trees far behind it. They are chosen five times a second at most while the eye moves.
- **Rejected:** trimming the leaf cards to the shape of the leaves. It was built and measured, gained nothing, and was taken out again.

Night on a residential street is still 58 to 76% slower than after phase 2, because that street now has its real lamps, drives, fences and
crowns. It costs about two thirds of the same street by day. The replay's page also holds more memory: 394 MB of script heap, from 253.

## Both places pass, and phase 5 may start (2026-12-24)

The owner approved Villa de Leon and the residential block as the standard for the rest of the island.

## The bridges are the measured ones, and they land (2026-12-24)

Both bridges to Bayshore, their three ramps and the two bridges over the canals are drawn from the 2025 lidar: the height of
the deck every 2.5 m, its edges and curbs, the parapets, the piers that show from above. What stands under a deck can not be
seen from the air, and says so: the depth of the beams comes from the few places where the lidar sees them, and where the
piers are hidden they follow the spacing of the ones that show.

- **The tilt is the real one.** Measured, the clear height over mean high water is 10.2 to 12.0 ft at the channel of the north
  bridge and 12.8 to 13.8 ft under the middle span of the south one. The City's code has 9.8 and 13.1 ft. Nothing was changed
  to meet the code: high water is taken as 0.25 m NAVD88, and the lowest beam is not seen everywhere.
- **The mainland behind Bayshore is drawn as ground, not as a plate:** its own height, lawns, streets, walks, trees and plain
  blocks for the buildings. It ends a few blocks inland, where the far land goes on flat and pale.
- **A walk only where there is one.** The north bridge has a sidewalk on each side of its road. The south bridge and its ramps
  have none, so nobody walks or rides there. Golf carts stay on the island.
- **Traffic goes on.** Cars come from Hyde Park and from Bayshore and go back there, up and down the measured slope, and other
  cars pass along Bayshore without visiting the island. No count of Bayshore's traffic is in this repository: its numbers are
  the atlas's own.
- **Where the photograph and the lidar differ, the lidar decides.** The photograph is of December 2022, the lidar of January
  2025, after the storms of 2024. Lines a few meters long that the lidar can not follow, like the mouth of a ramp, were read by
  eye from the photograph and are marked with it.
- **The City's lamp list is a list, not a survey.** Some of its lamps stand in the middle of a road. Each was looked for in
  the lidar and then in the photograph. Nine that neither shows are left out.
- **A bridge has two forms.** From afar it is one light mesh. The rails, joints, lamps and paint are built piece by piece in
  the browser's idle moments when a view comes near, and one bridge is never drawn in both forms at once.

## Tier 1 landmarks are drawn from their lidar masses (2026-12-24)

The formula that stacked upper floors on the innermost share of an outline (`tiers()`) is no longer used for the Mirasol or the other Tier 1 landmarks of phase 5. Each is drawn from the masses in `data/scene/looks-by-hand-2026.json`, whose rings and heights are the 2025 lidar, with openings, towers, arcades and trim from the photographs listed in `docs/pull-requests/atlas-fidelity-2/references.md`. Villa de Leon keeps the model phase 3 gave it.

- **Present day only.** An earlier year draws none of these models.
- **From afar** the ordinary mass still stands, so a landmark does not cost a close view's triangles across the island.
- **220 East's canopy** is the dark cover the survey and the aerial give, on the left-hand patio, with the string lights. The plainest awning is no longer the rule.
- **A window sits back in its opening.** Frames, sills and the shade of the reveal are dressing; where a window stands is still estimated unless a photograph placed it.

## Walls stay under a concave eave, attached rows meet, and recorded solar is drawn (2026-12-24)

The 0.7 km of wall still outside a roof after phase 3 was mostly a straight piece whose ends sat under the roof and whose middle cut a jagged or concave eave. Each such piece is now brought in under the edge and split until the chord stays under the roof. A wall's height is the plane over it, so it no longer climbs through the eave. Straight eaves stay straight: pieces that share a line and stay under the roof are joined again.

Attached townhouse and condo rows of one year, other than the eight of 1997, close their party walls on the middle of the gap, as the Village already does, moving no corner more than 1.6 m. The City outline stays as published. Detached houses on their own lots stay apart. A row of one year shares one roof colour.

Solar panels recorded on the aerial are drawn on the roof. Where the oblongs could be told apart they stand there; otherwise one array stands on the largest slope, marked as the same reading. North-facing slopes take a deeper share of shade, nearer the photograph. Earlier years are unchanged.

## Street View wall colors fill a default, and never a higher reading (2026-12-24)

Phase 2 left wall color as the largest gap: an aerial does not show a wall, and no street-level source was in the repository. 1,404 buildings now have a color sampled from Google Street View in December 2026, calibrated to daylight, in `data/scene/wall-colors-street-2026.json`. Four first-pass readings from user-contributed photospheres are left out.

- **The sample is a source, with its grade.** Each reading keeps source "Google Street View, December 2026", the date, and high, medium or low confidence. In `looks-2026.json` high and medium are `interpreted`, low is `estimated`. No picture is kept, and none is used as a texture.
- **A higher reading stays.** A wall already read from a licensed photograph, the Village survey, or an aerial lean is not overwritten. Villa de Leon stays rose from its photograph. `scripts/scene/walls.py` and `scripts/scene/looks.py` apply that rule.
- **The eight townhomes are one row.** Street View shows them touching, with one stucco color, white trim, a continuous barrel-tile roof, raised stoops and alley garage doors. The City outlines stay as published. For the present day the drawn walls stand on the party line between each pair, marked as an interpretation of that row. Earlier years are unchanged.
- **Rejected:** writing the samples over hand-authored or Village colors; keeping Street View frames in Git; and closing the townhome gaps by editing the City outlines.

## The south end, the airport and the life of today (2026-12-24)

- **The terminal is not a hangar.** `city-318208` was on the airport landmark's building list and so took hangar doors and hangar paint. It is drawn by hand from the lidar, the aerial and Google Street View, December 2026 (`src/atlas/street/terminal.ts`). The linked west wing `city-350201` is drawn with it, close to. No Street View image is kept.
- **Runways are the pale grey of the aerial**, and they have no solid edge lines. Threshold stripes are painted. Earlier years do not show today's town, so they are unchanged.
- **Trailers stand in the ramp lot's stalls**, hitched to a pickup or standing in a stall. None is left on the grass.
- **Busy hours hold more people.** `rates.foot` is twice as often, `rates.cycle` three times, and `room` is raised so the extra people are drawn. The day's rhythm is unchanged.
- **Bridges, Bayshore, tennis and ball-field geometry, and the bay water shader were not touched**, so this work can merge beside those phases.

## The close ground is loaded a square at a time (2026-12-24)

The overview a view from afar draws stays one file: streets, walks, lawns, the broad paving, the pools, the hedges and the shrubs.
Everything a nearer view adds — curbs, paint, drives, fences, cars, beds — is cut into the same 250 m squares the yards are drawn in
(`scripts/compile-grounds.mjs`) and fetched when the view first reaches that square, with a neighbour's margin so a fence seated next door
still stands in the picture. The sheet drawn from afar stays up until those squares arrive. The whole record remains for the tests. A nearer
view no longer parses or parcels the rest of the island.

## The storm replay on a processor leaves out the house dressing (2026-12-24)

On GitHub's software renderer two storm tests ran out of time: a close chapter built every window and door of the houses in view, one
400 m square a frame, and each of those frames took seconds. The replay now draws the island in 100 m patches, as the map does. On a
processor it keeps the measured roofs and leaves out that dressing, and it builds every square the view wants in one turn, because a
frame already costs more than a square. A machine with a graphics card still draws the dressed houses.

## The hospital is drawn by hand from its lidar (2026-12-24)

Tampa General is the first thing a visitor sees from the bridges. It used to stand as plain masses on its mapped wings, at figures that were
partly assumed. Now every wing, garage and small building of the campus has the height, the setbacks, the roofs and the machinery that the lidar
of January 2025 measured. Its windows are read from the lidar's side views and three licensed photographs.

- **What is estimated says so.** Two of its buildings have a color read from a photograph, and one from the aerial. The others take the campus's
  own brick, tan and cream.
- **The tower now being built is drawn.** The Taneja Tower stands at the north tip. The rule was to draw nothing that has not been measured, and
  the test held to it. But the tower was topped out in April 2026, it is the tallest thing on the island, and an empty tip is wrong for today.
  Its columns, their spacing and the masts of its two cranes are measured. The number of floors is on record: a plaza and twelve more. **Its
  height, about 60.6 m, is an estimate from its floors.** No published figure was found, and the site says so wherever the height is shown.
  How far its glass has gone up is a guess. No window of it is lit at night, because it opens in 2028.
- **The test changed with it.** A building newer than the lidar may stand at an estimate, if its number of floors is on record and it is marked
  as estimated. There is one such building.
- **Helicopters no longer come in from the northeast.** Two of their five ways in ran through the new tower. They now come from the north, the
  south, the west and the northwest.

## Rows of houses are one building (2026-12-24)

The eight townhomes of 1997 east of the Village were eight boxes with slots of light between them. They are one building with two larger ends
now. In all, 27 rows on the island with 124 homes are built as one each. In 41 more groups the homes keep their own shapes, and the walls
between them are closed.

- **A row has one color.** Its homes were given neighboring tones by rule, and that made a row look like strangers. The test that wanted different
  tones next door now lets the homes of one row share theirs.
- **Homes in 13 groups keep their old walls**, 29 in all, because their roofs could not be matched to one another. A slot may still show there.
- **No wall color of a row is measured.** An aerial does not show walls. A front view of each row would settle it.

## The cover before 220 East hangs where the aerial and the lidar have it (2026-12-24)

The site said "dark canopy over front patio with string lights" and drew none. The aerial and the lidar show it: a charcoal cloth over the south
side of the patio, on the left hand of one who stands in the street, lowest along its open side and rising toward the wall of 230. The City's
outline takes this cover for a wing of the building, and that is why a blank wall stood here. No source shows what carries it, so its posts are
ordinary steel ones, where the seams of the cloth fall.

## Walls meet, and an eave is not a wall (2026-12-24)

The walls of today's buildings are drawn under the edges of their measured roofs. Three faults of that are put right by one rule each, for every
building on the island (`src/atlas/street/roof.ts`):

- **Every upright corner is closed.** Where two roofs of different height met, the wall under the higher one ended at a slit through which the lawn
  behind could be seen: 969 slits wider than 10 cm on 646 houses. A loose end now runs to the wall it was meant to meet (116 buildings).
- **A step of the roof that hangs outside the outline is an eave.** Up to 1.1 m out it carries no wall. It had one, with windows in it.
- **Glass, frames and blinds are set back alike.** Walls are pushed back a little in depth so that they do not shine through roofs. Glass was not,
  so it swallowed its own frame from a short way off.

## The plain picture levels keep the colors (2026-12-24)

The two lower picture levels leave out grain and leaves so that a slow machine can draw them. They also left out the sheen of glass and metal and
the rows of the tiles, and so the same house had another color on another machine. Both are worked out once a corner now, and not at every point of the picture. A crown at the lowest
level has a trunk of six triangles, because it floated over its shadow. The view of the whole island leaves the trunks out.

## A hedge does not stand in the bay, nor a car in a tree (2026-12-24)

The lidar takes the edge of a dock or a boat for a low hedge in places. Where the middle of a hedge lies over water it is not drawn (71 of 5,473
lengths): the photograph shows no hedge at any of them. Cars placed by rule keep clear of trunks, shrubs, fences and the cars seen in the
photograph. Eighty-five stood in a trunk. Two still do.

## A trunk stands at its foot, and what a hand put right names a tree that is there (2026-12-25)

A leaning tree is on record by the middle of its crown and by its foot, which may lie meters apart. Fences, garden walls, beds and parked cars had
kept clear of the middle, and 165 trunks came up through a rail or a wall. They keep clear of the foot now, as the map draws it (`scripts/trunks.mjs`).

A tree read again may get another name, and a correction made under the old one was lost without a word: six had come undone, a palm of the
Mirasol among them. Each names the tree that stands there now, those whose tree is gone are dropped, and `scripts/compile-scene.mjs` stops at a row
that names no tree or puts one right twice. `scripts/scene/trees.py` says what stands there now. Seven clipped domes and two palms that two files
had both planted are drawn once.

A roof drawn by hand gives the middle of its planes as its height and says so. Only what the survey measured is called its median.

## The last hour of the day is warm, and rooms are lit before the street is dark (2026-12-24)

Under the sun of 17:00 in December the land was gray against bright water. Today's light grows stronger and warmer as the sun comes down, the water
dims with it, and windows begin to show while the sun is still up. Earlier years keep their light, and so does the fixed sun the map opens with.
Which windows are lit is a rule, not a record, as before. The shops of the Village are lit first and a third of them stay lit after closing.

## Houses that were photographed are models of their own (2026-12-24)

Thirteen houses have a free photograph of their street front, most of 2007. They were ordinary houses by rule with a list of openings laid on the
front. They are now drawn from the photograph on their measured outline and roof. Where the lidar of 2025 or the aerial of 2023 differ from the
photograph, the newer one decides: house 9's old side balcony is gone, for instance. The sides no photograph shows are ordinary and say `estimated`.

## The planes of a roof meet where they do meet (2026-12-24)

The survey fits a plane to each patch of lidar returns, and draws the line between two planes from where the returns change over. The planes are good
to a hand's breadth, the lines only to a meter. So a ridge ended in a horn above one slope, and a wedge of bare wall opened under it. Before a roof
is drawn, a scrap smaller than 1.3 m² now goes into the slope it nearly lies in, one slope read as two becomes one, and each line is laid where its
two planes cross. A step on which both ends agree stays a step. The outer edge stays where it was seen, and no corner rises over the highest that was
measured. The record in `data/scene/roofs-2026.json` is not touched: this is how it is drawn (`settled` in `src/atlas/street/roof.ts`). It changes
1,011 of 2,348 roofs, from 26,113 planes to 24,801. One house had a corner recorded 84 cm over its ridge, which was such a horn.

- **A flat among slopes has an edge.** On 841 roofs a deck let into tiles or shingles looked like a patch in another paint. It has its metal rim
  now, and where nobody has read its color it takes that of the roof round it.
- **A dark board where wall and roof have one tone.** On 262 houses a pale wall in the shade came to the tone of the roof in the sun, and the house
  was one lump. Where no photograph shows the trim, the board along the eaves is dark. Wall and roof keep their tones.

## The night has more than one color (2026-12-24)

Under the night of the map a roof was the lightest thing on the island and the bay was a black hole. Today's night takes less light from the sky and a
little from the lit streets below, and the bay keeps some of the city's glow. No two lamps are alike, so rooms are amber, warm or white, and one in
twenty has only a screen on. The lamps on the hospital's garages burn, and so do red lights on the two cranes. All of it is the atlas's own choice
and no survey. The last hour of sun is a pale gold now: under the first one the oaks turned to a northern autumn. Earlier years keep their night.

## The newest look at a roof decides its color (2026-12-24)

Four photographed houses and one garage house had their tile turned from the tone measured in the County's aerial of 2022/23 to the red of
photographs from 2007. They came out orange-red among roofs that are salmon and tan. The measured tones are back. Straight from above, the sunlit
tile of `city-410653` is now (211, 170, 130) on the map and (207, 172, 133) in the aerial.

## Each plane of a roof is read for its own color and covering (2026-12-24, done again 2026-12-25)

A building had one covering for its slopes and one for its flats, and a plane took the one that goes with its steepness. So a porch, a carport or a patio cover of white ribbed sheet was drawn as brown as the house it leans on. `scripts/scene/coverings.py` now reads every plane the map draws from the pixels well inside it that lie in the sun, corrected for light and for haze, and compares it with the rest of its roof. A plane that differs by more than the sun on its slope explains takes the tone it was read in and the covering its pattern shows: ribs are sheet. In the shade the strength of the laser's return decides, for white sheet and membrane send back twice what shingle does.
1,794 roofs were read: 399 planes on 276 of them, 12,349 square meters, are laid in something else than their roof (`data/scene/roof-coverings-2026.json`). Before it was 76 planes on 44 roofs, and 48 of them showed. What the script proposed was looked over by eye, and 44 planes were taken out again: stains, crowns and shadows. A row names a place on its plane and the size of the plane, and the map passes it over where another plane lies there now.

## Two drawings of the same landmarks became one (2026-12-24)

Two branches drew the Mirasol, the Palace of Florence, the Palmerin, the Administration Building, the Garden Club, the Junior League, the tennis clubhouse, the fire station, the hospital, the townhomes and the cover before 220 East at the same time. One of each is kept.

- **The buildings are those of phase 5's own branch.** They were compared with the aerial, the lidar and the photographs in three rounds, each by a reader who had not drawn them. `tier1.ts` and `landmark.ts`, and the townhome front in `house.ts`, are gone. What their tests asked is still asked, of the models that stand now.
- **The colors, solar panels, airport and south end are those of the other branches.** 1,404 walls sampled from Google Street View in December 2026 take the place of a default. A photograph read by hand still goes before a sample.
- **The cover before 220 East stands 90 to 93 m along the boulevard**, where the lidar has it. The other branch had it from 80 to 90 m, which is the right-hand side as one faces the building.
- **Rows keep the shared walls of `scripts/rows.mjs`.** The rule that moved the corners of neighbors toward each other did the same for fewer rows.

## The shore of today is measured, and earlier years keep the old outline (2026-12-24)

The island ended at OpenStreetMap's coastline, a line that cut corners by up to several meters and ran through docks and yards. Today's edge now comes
from the lidar of January 2025, read every meter, and what meets the water there from the aerial: 13,025 m of seawall, 3,678 m of rock, 1,103 m of
mangroves, 541 m of beach, 152 m of bank and 32 m of ramp (`data/scene/shore-2026.json`). The edge itself was seen on 79% of its 18,487 m. The
rest lies under docks, boats and leaves, and is `interpreted`.

- **Earlier years are not touched.** They keep the outline they had, to the pixel. No measured shore is ever shown for a year before today.
- **What shows through the water is what one winter photograph shows** (January 6, 2023): sand off the beaches, weed off the spit. It is no depth.
- **Single stones and the joints of the wall are an ordinary make.** Where the rock lies, how wide it is and what color it has are read.

## The parking lines that nobody saw are gone (2026-12-24)

Another branch had filled lots without read lines with a pattern of bays: 754 of them, 22 drives to garages, and a pool. They are taken out again.
The brief says that unknown things are to be ordinary and marked, but a painted line is a claim about one lot, and next to a photograph those were
wrong. The bays drawn now were seen: 465 in lots, read off the aerial, beside those along the streets. A drive that no source shows is missing, and
the list of what is unknown says so.

## A parked car stands where one stood (2026-12-24)

Today's parked cars were set out by rule. 1,576 of them now stand where the aerial shows a car, turned the way it was, in its own tone. They are the
cars of one winter morning and no record of anybody: no plate, no make and no owner is read or kept. After dark and through the day the same ones stand.

## Where the scripts misread the ground, a hand traced it (2026-12-24)

901 pieces of ground were traced on the photograph (`data/scene/places/ground.json`). One that takes the place of a reading names it under `instead`. A
reading that turned out to be something else is listed once under `misread` with the reason, and is not deleted from the file it came from. Four of the 40
are three terraces and strips of grass behind the seawall that had been read as docks, and the concrete of one yard that had been read as a pool.

## The ball fields and the courts are drawn from their own record (2026-12-24)

`data/scene/fields-2026.json` holds what lies on the ground and what stands there, each with its source. It takes the place of a drawing by rule.
The lamps of the fields burn from dusk to 22:00. No source gives the closing hour, so 22:00 is `estimated`.

## A tree has the kind its shape says, and the record says how sure that is (2026-12-24)

37,113 plants are on record, 38 more by hand. The City's inventory names 442. For the rest the kind is told from height, crown and color. Of 15,406
trees named that way 4,951 are less than 40% sure, and 4,844 are drawn as an ordinary broad-leaved tree because nothing told more. Height, width and place are
measured for all of them. Kinds that the brief named are forms of their own now: laurel oak, areca, Bismarck palm, elm, pine, magnolia, cypress.

## Detail goes by the size a thing is seen at (2026-12-24)

Phase 6 put 10,000 more plants, every fence, dock and car, and 18 km of shore into the picture, and at first that was 20 to 44% slower. It is under 15% in all
six views at both sizes, by leaving out only what cannot be seen:

- **A phone packs its pixels closer than the eye tells apart.** So how many leaves a crown has, whether a tree is drawn in full, whether a car is drawn and
  how small a stone may be all go by the size on the glass, and not by the number of pixels.
- **From the street, a car has its whole model within 45 m.** Farther off it has the plain one.
- **The leaf sheet carries its own small copies.** What a frond loses when it is drawn small is given back there once, and not at every pixel.
- **Today's bay and the old bay are two programs.** Asking at every pixel which one it is cost more than the answer.
- **The wake lines of today's bay are gone.** They were regular stripes, which no photograph shows.
- **Limits in tests that counted sheets and triangles follow.** The fields are one sheet a place, so that a view of one draws no other; a clump of arecas is
  four triangles from afar and throws no shadow there.

## The airport is drawn from its own record (2026-12-24)

Runway paint had come from a rule: thin numerals and a threshold that no picture shows. Every line of paint, every slab, lamp, sign and tie-down is now traced once from the County's aerial and the lidar into `data/scene/airport-2026.json`, and `src/atlas/airport-ground.ts` draws it, today only. The machine's own reading of the airfield (`airfield-2026.json`) stays on file and is left out of the picture where the traced one lies. The runways have no white edge lines, because the real ones have none.

- **Aircraft on the ground are those of one day.** The aerial shows 25. Each stands where it stood, by kind, bearing and stripes. No registration is drawn. Aircraft that come and go use the tie-downs that were free that day and keep to the painted yellow lines.
- **What no picture shows is said to be a guess:** the make of the hangar doors, the faces of the signs whose words cannot be read, and the lamps' height.

## Boats ashore and at the ramp are those of one day (2026-12-24)

Rows of boats at the yacht club had been set out by a rule. Each boat, trailer, rack and hoist is now read off the aerial of December 2022, and 26 of the 31 trailers at the ramp stand where they stood. The other five move: they are the rigs. All boats of the island close to are 113,000 triangles instead of 67,000, and the test's limit went up with them, because these are the boats that are there. They are drawn only for the stretch of shore in view.

## A trailer follows its truck (2026-12-24)

The first rigs jumped from place to place and swung by a sine. A rig now comes over the bridge, drives the real streets, backs a boat down one of the two lanes, parks in a long stall and leaves later. The trailer's axle rolls toward the hitch and cannot slide sideways, forward or back, so it swings the way a real one does; the sharpest angle at the hitch is 48 degrees. Rigs run from first light to mid-afternoon.

## Street life is planned before it is shown (2026-12-24)

The owner asked for at least twice the walkers and three times the cyclists. Dropped on the map at random, that many people walked through each other, through parked cars and through trees. One round of a little over 19 minutes is now worked out when the site is built (`scripts/compile-ways.ts`, `scripts/compile-traffic.ts`): who goes where, along which walk, so that nobody meets anybody. Each hour of each day shows its share of it. The browser loads one file of about 135 KB, with the street life and not before.

- **The busy hours have three to four times the walkers and more than four times the cyclists** of commit 87bbe7f, counted the same way.
- **People in places** sit, play, swim, fish, garden and walk dogs at some 640 spots read off the aerial and the models (`data/scene/people-places.json`). Who they are, how many and when is the atlas's own choice, and the file says so. After dark they are only where there are lights.

## The south end's fences are where they were seen, not where one would expect them (2026-12-24)

Two sources disagree there. Some fences of the dog runs stand in the aerial of 2022 and give no echo in the lidar of 2025. They are drawn, because a wire fence often gives none, and marked `interpreted`. The gate of the yacht club was open in the one and closed in the other; it is drawn open. No sign carries words that no source shows.

## The bay has the colors of two winters (2026-12-25)

The shallows had been read from one flight, and one winter day's sun glare and mud were drawn as sandbanks. Today's bay is now read from the County's photographs of two winters: a bank is drawn where both show it. Open water is gray blue, the basins and canals between the houses are olive, the dredged channels nearly black, the banks amber. How green the water is comes cell by cell from the same photographs (`green` in `data/scene/water-2026.json`): one look at one flight had made the whole bay slate blue, and one repair had made all of it olive. The pale rim along the walls is gone, because no photograph shows one; a thin, broken line of foam is left where the water laps. Earlier years keep their water to the pixel.

## Lamplight falls on the color of the ground (2026-12-25)

The pool of light under a street lamp had been added on top of the picture, the same everywhere. Dark grass turned yellow and pale concrete hardly changed, so that the light seemed to be cut off where a lawn met a walk. The pool now brightens what lies in it by a share of its own color. It is laid down twice, because on a screen of eight bits a color can be no more than doubled at a time. Lamps that hang close together share the light of one, so that no ground under a row of lanterns burns out. The lamps, their number and their reach are as before.

## A white fence of a meter is what its shadow says (2026-12-25)

The lidar gives a low white fence its line and height, not its make, and all of them had been drawn as closed vinyl panels. The 35 below 1.35 m were looked at one by one on the aerial. Three rails with grass between them show in the shadow of two, pickets in that of one, and one is a wall with piers. Six more show their posts as dots on a hair-thin line, which a closed panel does not: they are drawn as pickets and marked `estimated`. The other 25 stay as they were, because their shadow falls in shade or under a tree.

## What is only seen close to is made when it is first seen close to (2026-12-25)

The map had modelled everything before its first picture: the detailed form of every kind of tree, the ornament of the blocks beside the shops' street, the swimmer of 1926. A visitor sees the island from far off first. These are now made the first time a view comes near enough to show them. Shrubs planted by rule are no longer worked out where the surveyed ones replace them all. The storm replay counts what it holds on the graphics card and still makes everything at the start.

## The far shores are drawn as real ground, and quieter than the island (2026-12-25)

Across the channel lay one bare plate of land, and it was the emptiest thing in every wide view. Harbour Island, downtown, Hyde Park and the port are now drawn from the same aerials and the same lidar as the island (`data/scene/far-2026.json`, `src/atlas/far-city.ts`), today only.

- **It is a setting.** Colors are muted, walls have an ordinary pattern of windows, and nothing there can be clicked. The island stays the brightest thing in the picture.
- **It costs the visitor little.** The file is 195 KB, comes after the island, and is made in short pieces while the page is idle. Over the whole island the ground there is one small picture painted in the browser. In the middle distances a view with the city in it takes longer than one with bare land did, and no longer than a residential street close to.
- **OpenStreetMap's heights were checked before they were used.** On the island its imported heights stand 6.3 m above the lidar (median of 1,887 buildings), so the same amount is taken off across the water, where no lidar was read.

## Pools and the terraces round them are traced by eye (2026-12-25)

A script had read the pools off the photograph. Where a plain rectangle did not fit well enough, because of a step, a tub or the shade of a tree, it smoothed the outline, and most back yards ended up with a soft blob in a ragged patch of pavement. The second audit named this more often than anything else. All of them were traced again by eye, the edge of the water, the tub and the outer edge of the terrace, on the photograph beside the lidar. Water sends no lidar pulse back, so a pool is a clean hole in it, under a tree or a cage too.

- The same holes were searched for over the whole island, and those with no pool drawn on them were looked at one by one. Pools dug since the photograph are drawn from the hole alone. Their color is an ordinary one, and so is a terrace nobody has seen. The records say so.
- A terrace runs on under its pool. The holes the script had cut for the water no longer fitted the water, and a crescent of lawn showed beside it.
- Where a drawn terrace takes the place of what the script had read, it names those pieces (`instead`), so nothing lies there twice.

## Walls follow the roof where the City's outline is far off (2026-12-25)

An outline was moved under its roof by a meter at most, because a longer move could follow a neighbor's roof. On 34 houses the City's outline stands two to five meters off, and their walls, steps and shade stood beside the roof. An outline may now move twice as far where the lidar's roof fits the new place well and clearly better than the old one. Each of the 24 that could be judged on the photograph is right.

## Steps give way to a pool (2026-12-25)

Back doors get ordinary steps, and the air conditioner an ordinary place at the wall. On 198 houses these stood in the water or on the edge of a pool. The steps now end before it, or the door keeps a sill, and the machine stands somewhere else.

## Stone read in the shade gets the color it has in the sun (2026-12-25)

The color of a terrace is the middle tone of what the photograph shows inside its outline. Where a house, a crown or the water beside it covers most of that, the tone was the shadow's. It is now read again from the part that lies in the sun. Where no part does, the stone has the tone that most have, marked `estimated`.

## A raised terrace, a planter, a chimney or a hedge is not a roof (2026-12-25)

The roof planes come from the lidar by height, and what stands beside a house at that height had become a piece of roof in the air. Six such places were taken out by hand (`data/scene/places/audit-yards.json`, `audit-buildings.json`), each with its reason. No rule finds the rest: a low roof and a high terrace look the same to the lidar.

## The hospital's seawall stands on today's shore (2026-12-25)

It had been drawn on the outline that all years of the map share, two to four meters outside the wall the lidar of 2025 shows, with a strip of water behind it. It follows today's shore, and its test now compares it with the shore the map draws instead of a list of points of its own. Earlier years have no such wall and are as before.

## The map keeps the reader's view (2026-12-25)

A window that changed size, a phone that was turned and a step to a plainer level of the picture all set the camera back to the view the map had opened with. A slow laptop met this on its first gesture. The view now stays where the reader has put it, held within what the new window allows. Only a map nobody has moved yet is framed again.

## What fails to load is asked for again, and the rest is shown (2026-12-25)

One square of ground that did not come was asked for on every frame, up to a hundred times a second, and the squares beside it waited for it. Now each square is laid when its own file has come. One that failed is asked for again after 2, 8 and 30 seconds, and the plainer sheet stays in its place until then. The late files of the map (trees, ground, port, bridges, far shores) are asked for again up to three times, and one that never comes is left out: the map no longer calls itself broken for it.

## A slope is laid in its own covering (2026-12-25)

What a face of a building is made of is found by its color. On 65 roofs the shaded tone of one slope came to the very tone of the flat part beside it, and half of a metal or shingle roof was drawn as a flat sheet. Such a tone is now moved by one step of blue, which no eye can see, so the two stay apart.

## Level ground is cut into stout triangles (2026-12-25)

The renderer's own cutter left triangles hundreds of meters long and as wide as a finger. A graphics card cannot place those well in depth, and the land came through the airport's grass in long straight lines. The cut is now turned until its triangles are as stout as the outline allows (`src/atlas/triangles.ts`).

## What a script read is given the edges a mason lays (2026-12-25)

The drives, walks, terraces and pool decks round the houses were read cell by cell off a photograph that crowns, cars and shade half cover, so their outlines had teeth, tongues and thin points that nobody ever laid. `scripts/scene/plain.py` now runs after `mend.py` and `gaps.py`. For each piece it makes a few plainer outlines and takes the plainest one that still agrees with the photograph and with the strength of the lidar. Where none agrees, or where a drive would break in two, the read outline stays. A row it remade says `edges` `plain`, one it left says `read`. Nothing that a hand has traced is touched. Under dense crowns the result is the plainest shape that fits the reading and not one that was seen, so the confidence of a row is as it was. Nor does it take an outline that paves over a trunk, a hedge or a patch of sunlit lawn beside the piece, or that parts a walk from its door: the first version did, and 314 pieces were made again.

## Worn ground beside a house was a missing walk (2026-12-25)

A script had marked 277 patches as ground worn bare. Looked at one by one, 202 were the ends of walks, drives and terraces that the map lacked, or a car, a shadow, or the soil of a building site where a finished house stands since. They are set aside with that reason and the walks are laid whole. What is left lies on the ball fields, at the dog beach and under the trees of the airport road. A test holds that no small patch lies against paving.

## Solar panels are moved as one block (2026-12-25)

The panels are traced on the photograph, where a roof leans away from its place on the map, and each array was moved onto its slope alone. Rows of one block slid against each other and lost panels at the edge. Arrays that touch on one slope now move together, and a panel that lies down is cut as one that lies down.

## People in the Village walk both ways (2026-12-25)

Everyone on the Village's sidewalks walked south, because each line was drawn from north to south and the planner took it as it came. A party now has a direction of its own, about half of them each way, and keeps to the right. The lines go round the tables and the trunks, so they run 12.1 to 14.7 m from the middle of the street and not on one straight line. How many people there are, and where they go, stays an estimate.

## A finger on a pin has the map too (2026-12-25)

The pins lie over the map and took every finger that came down on them, so on a phone a drag or a pinch that began on a pin did nothing. A finger on a pin now moves the map as soon as it has moved by more than 5 pixels, or when a second finger joins it. A tap still opens the pin.

## In the storm replay a house goes as the building it was drawn for (2026-12-25)

Which corners of the mesh belong to a permitted house was worked out from where they lie. Eaves and steps that reach past the outline stayed in the air, and corners of a neighbor's house went down with it. Every corner now says which building it was drawn for.

## Whether an outline is a court is decided by most of its corners (2026-12-25)

A building may have several outlines, and one inside the first is a court whose walls look inward. One corner on the line decided it, and three wings were built inside out, without their windows.

## A second sample was cured by its causes (2026-12-25)

Sixty houses drawn by lot had shown four faults of the ground that no single repair ends, so each was looked for on the whole island. Every home without paving to a street and every sidewalk that ended in the open was looked at in the photograph and in the strength of the lidar, and what one can see was laid. Every drive drawn as plain concrete was read again in the sun, and the brick, the pavers and the drives of two strips are drawn as such. Crowns that the lidar shows as a small head over an empty stem, and the photograph as a star of fronds, are palms now. The beds that a rule dresses along the houses are left out where the lidar found nothing growing: the rule may guess what grows there, not that something does.

## A tile roof is ribs and not a patchwork (2026-12-25)

A second reader found the tile roofs too orange and full of pale spots. The tone of 245 of them, taken together, agrees with the photograph within one part in a hundred of lightness and of both colors, so no color was changed. The spots came from the pattern: one tile lay up to 42 parts in a hundred from the next, and one was fired much warmer than the next, where the photograph shows even ribs of light and dark down the slope and one color of clay. Today's tile is laid that way (`laidToday` in `src/atlas/surface.ts`). Earlier years keep the pattern they had, for nothing shows theirs. 21 roofs whose rolls can be counted on the photograph had been laid in flat tile and are laid in barrel tile.

## What stands on a roof is looked at before it is drawn (2026-12-25)

Whatever the lidar had a hand's breadth over a roof was written down as a machine with a box round it. All 107 boxes that were longer than 3 m or stood on a slope without being a chimney or a pipe were looked at on the photograph. Nearly all were the top of a wall, a step between two roofs, a dormer or a parked car, so `scripts/standing.mjs` leaves out what is long and narrow, what has no name on a slope, and the cars on the deck of a garage.
Chimneys were missing for the opposite reason: a chimney under 3 m that stood alone on its slope had often been taken for a crown. The returns over every roof up to 1,500 square meters were gone through again for boxes of half a meter to 2.6 m that stand 0.7 to 3.1 m over their slope. 462 were looked at one by one. The 157 that the photograph shows as chimneys are drawn, and seven more: three that had stood there as boxes without a name, two that a reader had missed, and two of which the lidar had caught one side only (`data/scene/places/left-coverings.json`). Of the 64 chimneys of the first reading that the rules above would have taken out, looked at one by one, the slivers as tall as a chimney are chimneys and are drawn 60 cm wide; the low and the long ones are the tops of walls.

## An open pergola is not a roof (2026-12-25)

A pergola sends back as many returns from its beams as a roof does, so ten of them had been closed. The 2,471 low planes of the map were asked how much of the laser falls through them to the ground, evenly over the plane. Of the 98 that let most through, eight are pergolas or bare frames by the photograph, and are open now, as are two that a reader had named. The others are canvas, glass, ribbed plastic or stand under a crown. A pergola that was read as one plane with the roof beside it is not found this way.

## A roof the lidar gave is built the way a carpenter builds it (2026-12-25)

The planes of the roofs were cut out of the returns piece by piece. Where a branch hung over an eave, at a porch, an entry or a dormer, that left scraps, spikes, torn ends and corners that nobody ever built. `scripts/scene/carpentry.py` now runs after `roofs.py`. It takes the planes of a roof first and makes one of those that are one, square to the house and of one pitch where they nearly are. It then draws the lines on which they can meet, along the house or halfway between its two directions, and gives every field between them to one plane or to the open air at the least price: for returns missed, for edges, for steps, for faces. The plainest result that agrees with the returns about as well as the old shape is kept. Where none does the old one stays, and so it does where every new one would take in the trunk of a tree or spread a tone that a hand read for one plane over a far larger one. A row says `edges` `plain` or `read`, and roofs that hands have drawn or that have a model are not touched. A step under 0.35 m can be lost where only few returns show it.

From straight above, a lower roof under the eave of a higher one in the same covering could not be told from it. A line of shade now lies at the foot of every step longer than 2 m, fainter at a low one, as it does in the photograph. Two homes of a row, each rounded to its own centimeter, left a hair between their roofs that showed as black dashes: each roof of a row now laps a finger over that line. Earlier years are drawn without either.

## Front walks, terraces and lawns were asked for home by home (2026-12-25)

The last sample of sixty houses found the ground wrong more often than anything else, so every lot east of x = 100 was asked four things. Does a home show a walk or a drive before its front? 168 homes of the island had nothing but lawn there, 97 of them in the east. Each of those was looked at in the photograph and in the strength of the lidar, and whatever one of the two shows was laid. Most of the rest stand under crowns that hide the ground from both, and no walk was invented for them. Does the ground that is as gray as concrete in the lidar and in the photograph lie as lawn, or the reverse? A search by brightness named some 170 places of the first kind and 445 of the second, but only every seventh or eighth of the large ones was a fault: old concrete is nearly as pale as dry lawn, and shade as dark as asphalt. So nothing was changed by the measure alone. The largest were looked at one by one, and what was wrong was traced by eye.

Half round lawns, courts and pools are drawn as curves now where they had come out with corners. A sidewalk stops where a drive of pavers runs out to the street in one piece, as it does there. Where a screen cage over a pool sends back a flat, thin plane, the pool gets its cage. A strip of loose stones beside a street is drawn as sand, without the dust that a gravel yard spreads over its edge, because that dust lay on the asphalt.

## Hard ground is told from soft by the lidar, and concrete is never green (2026-12-25)

The last sixty houses that were judged had the same faults of the ground again and again: no walk to the door, a terrace drawn as lawn, a hedge drawn as paving, pools that lay bare in the grass. West of x = 100 m the strength of the lidar and the photograph were therefore compared with the map over every lot. What differed was looked at and drawn in `places/end-ground-west.json`, or in the row of the older file that was wrong. Under crowns the photograph shows leaves and the lidar still shows the ground, so there the lidar decides.

Paving under a tree or a screen had been read in the green light that comes through, and stood on the map in the color of olives. Most of the 60 larger pieces in the west were lawn or shrubs in the shade, and were left out. The rest is concrete, so `compile-grounds.mjs` gives any paving that is greener than it is red the gray of plain concrete at the lightness it was read in. Turf and playing courts keep their green.

An outline that a hand traced keeps its corners, because a corner cut off at a slant is one that somebody saw. Four or more corners in a row that turn the same way, with sides of much the same length, are a curve that was traced with too few points. Drives, walks and beds now get the points of the arc there. Terraces round pools do not, for theirs are cut at a slant on purpose.

## A plain roof is refused where it loses a plane (2026-12-25)

The last audit found roofs that `carpentry.py` had made worse: a skirt round a porch gone, two houses run together, wedges and black slits in an eave. There was one cause. A cell of the grid with no return in it, or with a crumb of a plane, cut the side between two planes into pieces shorter than the least length for which a line is offered. So the line was never offered, and real planes of up to 15 square meters vanished into their neighbors. Such cells now take the plane round them before the sides are looked for. The price of a shape says too little about what it leaves out, so there is a second rule: a shape that loses a patch of four square meters which the first reading had right is refused, and among the rest fewer fins count for more than fewer corners. `carpentry.py again` holds the roofs already remade against that rule and does those over that break it.

Two more faults came from the way to the map and not from the record. No flat roof is level, so a flat read as several planes had edges a few centimeters high that ran over it like scratches: flats that touch and lie within 15 cm of each other are one plane on the map (`evened` in `scripts/parapets.mjs`), unless a fold with a slope would open by more than 5 cm. And a window roof stands over its slope as a chimney does. Where the roof is drawn with it, a chimney no higher than 30 cm above that roof is left out (`scripts/standing.mjs`).

## A flat roof lies in the light of the photograph (2026-12-25)

Every plane of roof that lies in the sun of the County's photograph was measured on the map seen from straight above, 10,874 of them in two pictures, and set beside the same plane in the photograph (CIE Lab). Slopes agreed. Flats of gravel, membrane and concrete stood six steps of lightness too dark, because the map's sun is lower than the light of the photograph, and every covering but metal stood one step too red, which is all there is between a gray roof and one of taupe. Both are put right in `surround.ts`. The median distance fell from 7.4 to 4.1 on 1,428 flats and from 4.3 to 3.8 over all, and no covering is further off than before. 1,385 of the 10,874 planes are still more than ten steps off, most of them because a photograph of 2022 and a roof of 2025 are not the same roof, or because a tree throws its shade there.

A plane with a tone of its own was drawn without the light on its slope, and 245 of them stood eight steps too dark. They now take the light as their neighbors do. A sunny slope of shingle or tile that was read paler than its roof keeps the tone of the roof, unless it is laid in something else: the photograph runs into its white there, and what is reckoned back out of white is too light and too yellow.

White vents along a ridge, blue sheets on a slope and canopies at a door are laid on the roof as sheets of 26 cm and more (`sheet` in the units of a roof). Earlier years are drawn without them and in the light they had.

## The storm replay shows today's houses in today's light (2026-12-27)

The replay stands on the buildings of the present, so a roof that is put right on the map is put right there too, its tone and the light it lies in with it. It has no light of its own to keep. What must stay as it was are the years before the present: they are drawn as plain masses in the tones they had, and twelve views of 1926, 1952 and 1987 were compared with phase 7 and are the same to the pixel.

## One roof, one light (2026-12-27)

A roof was painted in the light of the photograph where the lidar has its planes, and from afar. A tall block kept its bare tone on the steps above its roof, and a building without planes had it close to and lost it from afar. The light is now put on the tone of the whole roof before anything is drawn with it (`inLight` in `src/atlas/street/surround.ts`), and what the roof is laid in goes with the tone, for the shader knows a covering by its color. The buildings modeled by hand are painted by their models and take none of it, near or far.

Paving that was read green under a tree lost the green and became as pale as concrete, asphalt too. Now only concrete is lifted to the tone of concrete in the shade. Six pieces that this touched were no asphalt at all but scraps of lawn, and are gone.

An arc that the compiler draws round a traced outline reaches for no wall. Each of its points had looked for one by itself, one came to lie past the next, and a brick walk folded over itself.

## The chapter drawers share the timeline's public wording (2026-12-28)

The Sources & Evidence drawers of the creation series and After the Boom printed the conflict register as written. Nine of the eleven chapters showed a note to the register's editors: "the current site" for this site's text removed on December 15, 2026 (cfl-0001, cfl-0014), statuses written as instructions ("Keep both", "Use 'grew up in Tampa'", "Do not publish 832 as a measured survey", "present all documented accounts with their sources"), and a batch label with asset ids (cfl-0012). The register belongs to the research work and stays as it is. The drawers now take public wording from the file the timeline already used, moved from `src/content/timeline/conflicts.json` to `src/content/conflict-wording.json`, so a dispute reads the same in a chapter and on a card, but for the research ids the timeline leaves out. All three compilers read the register and the wording through `scripts/conflict-wording.mjs`.

An entry words a register entry field by field (title, sides, reason, status). It gives the reason it differs (`why`) and, under `replaces`, the register's own words for each field it words. Twenty-two entries have it: the nineteen the timeline words, and cfl-0007, cfl-0015 and cfl-1215, whose statuses are instructions.

Pull request #108 had put the timeline's disputes in plain words, for "View sources", while this change was in review. Asked which words the drawers should print, the owner chose the plain ones (2026-12-28), so the fifteen disputes that a chapter and the timeline both word read the same in both places. The other disputes in the drawers, their claims and their evidence labels stay as they were. A status or a reason that the plain words leave out prints no label. Every side of a dispute is still given.

The compile stops:

- when a chapter or the timeline would show a note to the editors in any field of a conflict. The notes are patterns in the module: this site called "the current site" or "the site", a file path, a batch, "should be reviewed", and a sentence or clause that opens with an instruction (keep, use, prefer, do not, present all and the like). A new register entry written that way needs wording before a page can show it. Notes in entries no page shows are left to the register.
- when the register's words for a worded field change. Wording written against old words could hide a correction, so the change is read, the wording is checked against it, and the new words are copied into `replaces`.
- when a worded status would call a dispute open that the register resolved, or the reverse. Whether a dispute is open still comes from the register.
- when wording names a dispute that no page shows or the register lacks.

Claims are still quoted as research recorded them, citations included, as the drawer says. One citation names a research batch (clm-9916) and three claims name repository files (clm-9906, clm-9914, clm-9930). They are with the research director in RESEARCH_FEEDBACK.md, with the register's notes.

## Motion is drawn on the display's frames, and a slow machine is never paused (2026-12-27)

Every earlier speed report of the map and the storm replay was taken on software rendering, where the pixels cost so much that nothing else showed. With the cost of the pixels taken away (`scripts/perf-free-graphics.mjs`: the card is reported as an Apple M2 and every draw call does nothing) the map still ran at 20 to 40 frames a second and stopped for up to a second and a half. The page's own script was holding it back.

- **No timer between frames.** What moves asks for the display's next frame from the frame it is drawn in. The 30 ms wait is gone. One timer is left: the look every 200 ms when map life is on and all of it is out of sight.
- **No freeze and no rest.** Two frames over 50 ms used to stop everything that moved, with a wait that doubled up to a minute. A slow frame used to be followed by a rest of up to a second and a half. Both are gone. A machine that cannot hold the rate is given a plainer picture.
- **Software rendering has one frame in flight** and no added wait.
- **Tests hold this.** `tests/pace.test.ts` and `tests/browser/map-life.spec.ts` fail if a frame is asked for from a timer again, or if a slow card stops the movers.

## One governor for the map and the storm replay (2026-12-27)

`src/atlas/governor.ts` serves both scenes. It reads the real time between frames while something moves and aims at the display's own rate, never below 60 a second.

- **Half a second.** A quarter of a second of frames a fifth over the aim is enough to give something up.
- **Pixels first, and only while moving.** The share of pixels drawn falls in steps to a half while the view moves and comes back at rest. A level of detail is given up only after that.
- **Total pixels are capped while the view itself moves**, not only the ratio: a large window on a dense screen is then held to a count. At first the cap held the picture at rest too. Main has none, so on the largest dense screens the picture at rest had fewer pixels than before, which is not allowed; since December 28 a picture whose view is at rest has what the level's ratio gives, as on main.
- **A level below the old lowest** in both ladders.
- **A step up is a trial.** It is undone at once if it is slow, and the wait before the next trial doubles.
- **Where the floor buys nothing** (a display capped at 30, a processor) the picture is given back.
- **Shaders are compiled ahead** for the levels beside the one in use, so a change of level does not hitch.
- A steady 25 ms frame does not stay at top quality: `tests/governor.test.ts` and `tests/browser/storm-theatre.spec.ts` fail if it does. The storm replay used to accept 40 frames a second.

## What a frame may build: four milliseconds, and the rest elsewhere (2026-12-27)

The ground, the shore, the roofs and the bridges are made the first time a view reaches them. Each builder had a time of its own inside the frame (40 ms for the ground, 24 for the shore, a whole square of roofs) and was given more after a slow frame. A zoom into ground not yet seen was a row of frames of a tenth of a second and one of more than a second.

- **One allowance of 4 ms** for everything a frame builds (`src/atlas/budget.ts`). It never grows.
- **Roofs are worked out in a worker** (`src/atlas/street/roofs.worker.ts`). A square of the island is some seventy buildings and a third of a second of work, and one building alone can take a tenth. The map hands the buildings over, goes on drawing their level tops, and makes only the meshes when the lists of numbers come back. Without a worker, or if it fails, the map makes them itself within the allowance. `tests/roofs-remote.test.ts` holds the two to the same triangles.
- **A square of ground is made in steps**: its things a millisecond and a half at a time, then each sheet, then each sheet's patches. `tests/grounds.test.ts` holds the result to the ground made at once.
- **Between frames** the map goes on building in the moments the browser says it has to spare, for no longer than the browser says.
- **What cannot be cut finer is made ahead of need**: the roofs round the Village, the streets given to their squares, the sheet of lawns and the standing cars are made after the first picture, in idle moments, and never while a hand is on the view. They were made in the frame of the first close view.
- **Plants are chosen by chunk of ground** in lists that are kept, and their sizes are worked out once. Choosing them afresh was the most of a zoom's time.
- **The cost.** Roofs and ground now appear over a second or two after a zoom where they used to appear at once after a stop. The owner asked for a picture that never freezes.
- **The display is timed for one second and no longer** (`measureDisplay`). On software rendering it asked for frames of its own for seven seconds beside the loop's, and the browser test that allows one loop caught it.

## A machine with no graphics card builds in the frames it does not draw (2026-12-27)

On software rendering a drawn frame is a quarter to a full second during which the page's own thread can do nothing: the browser waits there for the picture. Main hid this by pausing. With the pauses gone, every frame asked for only because a builder still waited was drawn, back to back, and each gave the building its 4 ms: a close view took over forty seconds to fill in, and the page answered nothing meanwhile.

- **A frame says why it was asked for** (`src/atlas/loop.ts`): `request()` to draw, `build()` only to go on building. With a card both are drawn, as before.
- **On software rendering a frame that only goes on building is not drawn.** It builds for 12 ms and returns, so the display's frames come many to the second and the page answers between them.
- **While something in view still waits to be built, a picture is drawn a second after the last one was finished**, and at once when the last piece is done. What is put off this way is whatever asked for a picture: a finished piece, a square of ground arriving, the water moving. The reader's own move is drawn in the next frame, and a resize in its own.
- **The steps that wait for an idle moment are run as tasks between the frames**, ten milliseconds at a time, where the browser has the means (`scheduler.postTask`). A frame still gives them a third as long again as it took, 60 ms at most, when nothing else has for 0.4 s.
- **Measured here**: a close view at the top level was whole 23 seconds after it was opened, where main took 26; the Merry Makers Club's view 21 seconds, where the first attempt took over 40. Once it is whole the pictures at rest match main's.
- **Map life is made when the hand is off the map**, on any machine. Its first routes and the first frame that draws them are over a second of work in two pieces, which could land three seconds into a drag. They are not made shorter: a view still stalls once, at rest, some seconds after it opens.
- **What it cost, before the next section**: once the map was whole, what moved was drawn frame after frame, so a script or a press was answered a frame later than on main and the year ruler ran slower. Six browser tests ran out of time and the map's tests took about a third longer.

## With no graphics card, what moves by itself stands still (2026-12-28)

The owner's decision, after seeing what the section above cost. The brief had said no pause on any machine.

- **On software rendering the water, map life and the swimmer are held where the time puts them**, exactly as for a reader who asked for less motion (`calm` in `src/atlas/scene.ts`). Only what the reader moves is drawn: a drag, a zoom, a turn, the walk, a change of year or of hour. Those are drawn one frame in flight with nothing waited for, as before.
- **This is not the old freeze.** It is decided from the card's name before the first frame. No frame time can still anything, and a slow card is never stilled: it is given a plainer picture. The tests that hold that are unchanged.
- **`?atlasflow=1` draws it moving all the same** on such a machine. The browser tests of motion use it, because the machines that run them have no card. Nothing in the atlas links to it.
- **The storm replay is not touched**: it moves only when the reader plays it.
- **What it gives**: the page answers as quickly as on main. The six browser tests pass again; three of them are back to main's text. The pressing of a swimming pin and the dense slider drag keep their rewritten form, which does not depend on the pace of frames.
- **What it leaves**: a reader with no graphics card sees a still map, as on main once it had frozen, and without the two seconds of motion main showed first.

## Shadows and corner shading while walking (2026-12-27)

- **A frame that only waits for something to be built does not redraw the shadow map.** Each builder says when it has finished a piece.
- **On the street walk the shadow map is kept while walking** and drawn again every ten metres, with room for that in its extent.
- **Corner shading is off while the walker moves** and back the moment they stop. It drew the whole scene a second time: 1,027 draw calls and 2.8 million triangles a frame before, 474 and 1.3 million while walking now. The picture at rest is the same.

## The page is measured when it changes, not in every frame (2026-12-27)

Each frame used to ask the page for every pin, measure the controls and build a text of the map life's figures. `src/atlas/page.ts` now keeps the lists and the boxes and reads them again only when the page changes (a watcher on the map's own elements, the end of a transition, a resize, a new font). Labels are measured once for a state of the page and placed by arithmetic. The figures of map life are written only when one of them changes. The time dock's blur of the map behind it was taken off here, as work a card does in every frame for a bar that is 94% opaque, and put back the next day: without it the roofs behind show through the bar as faint sharp shapes, and the picture at rest is not to change.

## Not done, because it would change the picture at rest (2026-12-27)

- The storm replay's chips keep their blur over the canvas. They are 62% opaque and the blur shows.
- The map keeps antialiasing at every level. It belongs to the WebGL context and cannot be turned off without making a new one.
- Cheaper water and sky shaders, a sky at half resolution, corner shading at half resolution and merged draw calls on the walk were not tried. In the free-graphics test the storm replay already holds 60 frames a second, so what its shaders cost can only be seen on a real card.

## A zoom keeps its frames (2026-12-28)

After the six steps a zoom still missed frames: a frame of 50 to 100 ms in three of the four zooms in this container at its fastest, 5 to 21 over 33 ms and up to 200 ms at its slowest. Each cause below was found by listing, for every late frame, what the frame before it was spent on (`scripts/perf-free-graphics.mjs --perf --frames`), and by sampling the processor (`--profile`).

- **Plants are chosen a kind at a time** (`src/atlas/flora.ts`, `Spread`). Choosing the plants of a view took 13 to 24 ms and sent 2 to 9 MB to the card, and a zoom asked for it every few frames. A view on its way is now given room: a quarter of its radius, six tenths when it is growing. While it stays inside that ground nothing is chosen. The next choice is begun when four tenths of the room are used and is made one kind of plant to a frame, with the last choice still drawn. A view that leaves what is drawn is chosen for whole, at once, as before.
- **A view at rest has exactly the plants it had.** Three hundred milliseconds after the last move the plants are chosen again for the view as it stands, with no room. Room at rest was considered, since it would spare the first frame of the next move one whole choice of 5 ms. It was not taken: it draws plants outside the picture all the time the map is at rest, and the gain is one frame.
- **The canvas keeps its size** (`src/atlas/fewer.ts`). The governor draws a moving picture with fewer pixels. That was done by resizing the canvas, 20 to 47 ms at the first frame of every move and again at its end. The moving picture is now drawn into the lower left corner of the full canvas, copied into a texture, and drawn stretched over the whole. The picture at rest is drawn straight to the canvas as before. The walk with corner shading keeps the old way: its second picture is sized by the pixel ratio.
- **Two ways not taken for that.** Scaling the canvas with CSS would move every pointer position and the focus ring. Drawing into a render target would change the colour pipeline and cost a second antialiased buffer.
- **Numbers go to the card ahead of the mesh they belong to** (`sender` in `src/atlas/street/mesh.ts`). The renderer sends what a mesh is made of in the frame that first draws it. A square of roofs is 13 to 21 MB and that frame took as long as three. The renderer sends the numbers of a mesh whose material is never drawn just the same, so one such mesh carries 4 MB a frame of what is not yet shown. A square of roofs is shown when its last list has gone. What is made ahead (below) is handed over the same way, on machines with a graphics card.
- **More is made ahead**: the level tops round the Village (25 ms in the frame of the first zoom out), the close forms of the bridges and of Bayshore (pieces of 5 to 20 ms), and the shaders of all that was made ahead, compiled off the frames where the card can.
- **Gating a new mesh until its shader is compiled was not done.** The plain form is hidden when the full one is shown, so the buildings would be gone for those frames.
- **The people who stay at a place wait for the hand.** They take 50 ms to make and were made in the turn their code arrived in, which was the middle of a zoom in. They are now made in a moment between frames once the hand is off the map, as map life is.
- **A wheel notch counts as the hand**, for 400 ms, whether or not it moved the view. At the end of the zoom a notch moves nothing, and a step that ran between two notches made the first frame of the way back late.
- **A frame that is heavy without building builds for less** (`allowanceFor` in `src/atlas/budget.ts`). The allowance is what is left of 11 ms after the rest of the frame's script, between 1 and 4 ms. It never exceeds 4.
- **The plants' order is put right by numbers.** Asking a rule of every pair of plants took most of the time of a choice. Each plant is now one number, its depth to the millimetre and its place, and two within a millimetre are put right by their exact depths afterwards, so the order is the one the rule gave.
- **The costs.** While the map moves, plants are drawn for ground outside the picture, so the card works on more of them. A square of roofs appears five or six frames later than it did. What is made ahead is on the card before any view shows it. A moving picture at reduced size costs one copy of itself. None of the four can be weighed without a real card.
- **The test counts every gap, and a close view zooms out first.** For a few hours the script left out any gap before which the page had asked for no frame, as a rest the page chose. That was wrong and was taken back: main draws on a 30 ms timer and asks for no frame between any two, so it was let off nearly all its slow frames and its drag read 60 frames a second where it is 44. A timer and a rest cannot be told apart from outside the page. Every gap is counted, such gaps are reported in a column of their own (`rests`), and this branch has none in any stage. What stays of that change: a view that is close already zooms out first, since at the limit of the zoom the wheel moves nothing, and the stages begin once the view has filled in.
- **What it came to.** Measured back to back with the script as it stands, 25 of 26 desktop stages and 16 of 16 phone stages meet the aim (95% of frames within 20 ms, none over 33.5), against 21 and 14 after the six steps and 9 and 6 on main. A second run of the same build met it in all of them. No zoom has a frame over 33.5 ms; the overview's had one of 100 ms and main's one of 867. Zooming out over the residential street still misses four to seven single frames in five seconds.

## Main's map changes fitted to the frame loop (2026-12-28)

Main moved by twelve pull requests while the smooth-motion work was on its branch, and both sides rewrote the same parts of the scene. Where they met:

- **What main made lazy is made ahead.** Main draws the blocks beside the Village as masses until a view comes close, and models the close form of a kind of plant when one is first seen that close: opening the map costs less. Left there, the work would fall into the frames of the first zoom in, which is what this branch took out. So both are made in idle moments after the first picture (`surroundMesh().ahead`, `flora().ahead`), and the opening keeps what main gained.
- **What main builds in idle moments waits for the hand.** The bridges, Bayshore and its trees are a good part of a second each, and the city on the far shores some 500 pieces. They are heavy steps like the rest: none runs while the hand is on the map or for 0.4 seconds after, and the far city stops at the end of the idle moment it was given, not after 6 ms whatever the moment.
- **The far city's pieces were not cut finer.** Some take 12 to 35 ms, more than an idle moment has, so for some twenty seconds after opening a frame at rest can be late. Cutting them is a change to main's new builder, and it was left as it came.
- **One rule for when the canvas is sized.** Main sizes it right before a frame is drawn, so the old picture stays up, stretched, until the new one is there. This branch has frames that only build (a machine with no graphics card): those leave the canvas alone, and a resize is drawn in a frame of its own as before.
- **The ground keeps main's rule and this branch's allowance.** A square waits for its own file only; what a neighbor's file adds later is laid by itself; the sheet from afar stays up while squares are being laid. All of it inside 4 ms a frame. The mark that a square's uprights were made (`stood`) went: with main's rule a square can be raised more than once.
- **Roofs with a demolition day are made on the page.** The storm replay gives each corner the day its building is torn down, asked of the scene by a function. A function cannot be sent to the worker, so those squares are not asked of it.
- **`islandMesh` takes `gone` before `remote`**, in the order the two arrived on main and here.
- **The map says when its idle work is done** (`data-ahead` on the canvas), and the free-graphics script waits for it. Without that, opening work fell inside the first timed stage in one run and before it in the next. Main does not say, and is timed as before.
- **The time dock's blur is back.** Pictures of main and the merged branch were compared counting every pixel, not only those more than 8 levels apart. The bare canvases are identical. The page differed under the time dock by 1 to 10 levels on a desktop: the blur this branch had removed. It can be seen, so it is restored and a test holds it.
- **The worker is told what the page is told.** Main's `basins()` gives the house modeller the pools, in the page's copy of the code. The roofs worker has a copy of its own, so `roofsRemote` posts the pools to it before the first square and whenever `basins()` is called again. Any later fact a house is modelled by and the page is told at run time has to go the same way; the comparison of pictures that counts every pixel is what found this one.
- **The cap on pixels is for a moving view only** (see "One governor", above): found while looking into the same comparison, by reading the canvas's size in a 2880 by 1800 window.
- **Tests brought in line, none skipped.** Main's test that ground squares come one after another now asks as the map asks, with a frame's allowance. This branch's test that stepped ground equals ground made at once allows for the sheet from afar, which main keeps up while squares are laid, and checks that it is put away after. The rule that the scene has one timer allows a second: the four seconds a lost graphics card is given to come back.

## A control is named by what it shows (2026-12-29)

- **The rule.** The words a link or a button shows are in its name, in the order they are shown, so that they can be said to voice control (WCAG 2.5.3). A name may say more than is shown, before or after. It may not leave out or reword what is shown.
- **A control that wraps a picture takes no `aria-label`.** A picture from a library can fail, and words then stand in its place, drawn by a component further down. An `aria-label` on the wrapper cannot know that, and hides those words from the name. The wrapper is named by its content: what it does, in a span that is not shown (`.srOnly`, or `.vSr` on `/values`), and then the picture's description or the stand-in. The stand-in carries the words it shows in its own name. Where the control itself knows that its picture failed, an `aria-label` is kept and the words are added to it.
- **Words that are not shown sit inside their control.** They are placed out of the flow, so the link or button is made their box (`position: relative`). Left to the page, they escape any scrolling box around the control and can widen the page.
- **A heading that is shortened on a phone is named by the short word.** "Sort by Water" names the button that shows "Water". The full word is the column's heading at a desk, and the table's caption gives it in full for the column the table is sorted by.
- **A range of sources is named as it is written.** A link that shows "15–17" is named "Sources 15–17". It was named "Sources 15 to 17", so that the range would be read aloud as a range, and at first the rule was not applied to it. It is applied now, because that name reworded what is shown: the link shows "15" and "17" side by side, and the name put a word between them, which is also how axe-core reads it. Someone who says what they see may say "fifteen to seventeen", "fifteen through seventeen" or "fifteen dash seventeen". No wording of ours stands for all three, so the figures stay as they are written and each person's software matches them in its own way. How a dash between two numbers is read aloud is left to the reader's screen reader, as it is for every other range on the site: the years on a pin, the dates of a record. One function writes the numbers for the link and for its name (`components/record/sources.ts`), so the two cannot drift apart. Not tried with a screen reader.
- **The buttons of a photo collection are named by their content** (`components/gallery/collection.tsx`). Each begins, unseen, with what was its whole `aria-label`: what it does, where its photograph stands in the set, what it is of and when. Whatever it shows follows. That is the panel that stands in for a photograph that did not load, and on the last preview the count of the photographs that are not previewed, read as "+13 more photographs". The panel has no role and no name of its own, so it is read as it stands. A preview's panel shows a year and nothing else, so it says first, unseen, that the photograph is unavailable. The picture has an empty description, since the button already says what it is of.
- **The handle of a sheet on a phone keeps its `aria-label`**, because it knows what it shows. Down, it shows "More" and is named "Show more of the record". Drawn up, it shows "Map" and is named "Map: show less of the record".
- **A year written short on the map's ruler is named by its two figures and then by the year.** A marked year that follows another marked year is written as its last two figures: "82" stands beside "1981". It was named "1982", which does not hold "82" as a word, so someone who said the figures they saw did not reach it. It is named "82: 1982": what is shown first, as it is shown, and then what it is short for, in the way the handle of a sheet is named "Map: show less of the record". The name holds "82" and "1982" as whole words, so either can be said. Writing all four figures was weighed and not taken. A year on the ruler is 24 px wide, as wide as two figures, and a year in four figures is 23 to 27 px. Two records a year apart would touch, and three in a row (1926, 1927, 1928) would read as one number of twelve figures. To keep the few pixels that stand between two marks now, a year would have to be about 31 px wide: a ruler nearly a third longer, with nine and a half years across a phone where there are twelve, and every drag and throw carrying less far, for the sake of four names in twenty-one. Smaller figures would have to be about 9 px to fit, where the smallest on the ruler are 11.5 px. So nothing on the ruler is drawn differently, and the cost is that assistive technology is given two figures before the year on those four marks. Not tried with a screen reader. The ruler writes each button's name from what is written on it (`markName` in `components/ruler-motion.ts`), so no mark can be written one way and named another, whoever marks the ruler. The Village's ruler is the same component, and its marks are dots with nothing written on them that are not buttons and are kept from assistive technology, so there is nothing there to name.
- **A thumbnail in the opened gallery shows the year as its date writes it.** The corner of a thumbnail showed the first four figures of the date, and the thumbnail is named with the date. For a decade the two differed: "1970" was shown and the name said "1970s", which does not hold "1970" as a word. The corner shows "1970s": the run of letters and figures that holds the year (`components/gallery/year-word.ts`), which is always a whole word of the date and so of the name. It is also what the record says, which dates the photograph to a decade and not to the year 1970. A full date still shows its year alone, since a corner has room for no more. The panel that stands in for a preview that did not load shows the same word, so that one photograph is not "1970s" under the gallery and "1970" on its panel. The name was left as it was, an `aria-label`: the thumbnail knows what it shows, and nothing drawn further down can take its place. On a phone a thumbnail is 56 px wide and "1970s" is 27 px.

## A box takes a tab stop only while it scrolls (2026-12-29)

- **First, do not scroll.** A table or a key that can be made to fit is made to fit: cells fold, a key wraps. A box that scrolls sideways hides what is in it from anyone who does not think to drag it, and in Safari from anyone without a pointer.
- **If it may still scroll, or has to, `ScrollRegion` holds it** (`components/scroll-region.tsx`). The tables under the charts of `/storms` and `/values` are wider than a phone and cannot be folded, and the hourly readings are a tall list in a short box. It measures the box, and while its content is wider or taller than it, gives it `tabindex="0"`, the role of a group and a name. When the content fits, all three go. A stop that does nothing is a cost to every keyboard user, at every width, for the sake of a state that may never come.
- **A group, not a region.** A region is a landmark, and a landmark that comes and goes with the width of the window would change the outline of the page.

## The map gives its graphics context up when its canvas has left the page (2026-12-28)

- **What.** `destroy()` in `src/atlas/scene.ts` calls `renderer.forceContextLoss()` before `renderer.dispose()`, when the canvas is no longer on the page. Before, a map that was left deleted what it had made on the card and kept the context until the browser's next collection, which comes when the page's memory fills and not when the card's does. Counted with `scripts/perf-leaks.mjs`: one context held after every visit to `/explore` or `/village`, none now.
- **Why only when the canvas has gone.** A context that was let go cannot draw on its canvas again. The effect that starts the map is cleaned up after React has taken the canvas off the page, so a real leaving finds it gone. A cleanup with the canvas still there (React runs effects twice in development) leaves the context alone, as before. The storm replay lets go without asking because it makes a new canvas for every attempt.
- **Held by** `tests/browser/map-leave.spec.ts`, which keeps every context so that none can be collected and requires each to be lost, and by a line in `tests/atlas-loop.test.ts`.

## The street table's rank numbers take the muted ink, and its first cell stays a cell (2026-12-28)

- **Colour.** The numbers down the left of "Value by street" on `/values` had a grey of their own, `#8b9893`: 2.70 to 1 on the page at 13 px, where WCAG AA asks 4.5. They take `var(--muted)`, 6.54 to 1, which the table's headings already use. The Davis house badge on `/houses` also misses (4.38 to 1) and was left: its colours are the identity's terracotta and cream, and that is the owner's call.
- **Layout.** A table cell laid out as a flex box is only as tall as what is in it, so its border is not its row's. Where a cell needs its contents side by side, they go in a box inside the cell (`.streetCell`).

## A shadow that waits while the map moves: written, measured, not taken (2026-12-28)

- **What was found.** A pinch or a wheel zoom draws the shadow map again in 44 to 59% of its frames, where a drag draws it in 3 to 7%: every builder that finishes a piece asks for the map in its own frame, and a zoom finishes pieces in most frames. The kept map of "A zoom keeps its frames" spares a zoom little.
- **What was tried.** While the map is moving, what was just built waits up to 120 ms for the map to be drawn again, and the map is drawn in the frame the move ends in. Shadow passes in a pinch fell to 13 to 18% of frames and draw calls by 16 to 20%; the picture at rest was identical in eight views, every pixel counted.
- **Why it is not in the code.** With drawing switched off the script's frame times were no better: the frame's building allowance takes the time that is freed. And in the Village the longest frame of a pinch was 67 ms or more in four of eight runs with the change, against none of eight without. The saving is on the card, and there was no card to measure it on. The change is kept as `docs/pull-requests/bug-perf-audit-2026-12-28/shadow-pacing.patch` for a trial on a phone.
- **If it is taken up.** A frame that draws the shadow map after a wait should build within the least allowance: the mean cost of recent frames, which sets the allowance, no longer counts a shadow pass in every other frame.

## The header fetches the catalog's search when Search is first used (2026-12-29)

The header is in the root layout, and its search read the records, the photographs, the stories, the three series, the evidence and the timeline index: 444 kB of script (103 gzipped) in every page's first load. The search is now `src/components/header-search.ts`, and the header fetches it. That was less than half of what every page carried for no use of its own. The rest is the fifth point below.

- **The search itself is fetched, not a second index made from it.** The code is the code that was in the header, moved, so what it finds cannot have changed: 309 searches gave the same markup before and after. Everything the search reads and prints is 89 rows, and an index of only that would be 20.6 kB (7.0 gzipped) where the search's own scripts are 207 kB (57 gzipped) on a page whose router has already fetched the home page's script, and 444 kB (103 gzipped) where it has not. The index would need a builder in the catalog and a matcher in the header that must find exactly what this code finds, with a test to hold the two together. It is the next step if the first search is felt to wait, and `searchCatalog(term)` returning plain rows is the seam it would go behind.
- **Asked for at the first sign of use, not in an idle moment.** Pointing at Search, reaching it with the keyboard or pressing it starts the download, a moment before the click that opens it, and opening it or typing asks again if it is not there. Fetching it in an idle moment on every page was considered and not done: every visitor would still download it, on a phone's connection too, to save a wait that few of them would have had, and it could not then be said or tested that the catalog comes only when Search is used.
- **The list an empty box shows comes with the page.** Every place and every Island Story, 21 links, were in each page's HTML inside the closed search, and they still are. The root layout runs the search for an empty box on the server and gives the header the result (2.1 kB in each page), so an open search lists them at once and the header's markup is the same byte for byte.
- **Until the search has come, the list does not change.** Showing nothing, or a word such as "Searching", would have been new markup, and "No matches" would have been false. The list an empty box shows stays, residents' stories wait with it so that the list always answers one search, and the list answers what is typed when the search arrives. Only a download that fails says anything: one line in the list's place, and the next letter asks again.
- **What the root layout draws from the server is drawn by nothing on the home page.** Next's webpack build writes, for each page, which script each Client Component needs. It makes that list for a page by laying the lists of the page's folders over one another, and the home page is in the root layout's folder and comes after it. A Client Component that both draw from the server therefore gets the home page's script on every page. The footer's links (`next/link`), its invitation and the links of the not-found page, which Next sends with every page, were such components, so every one of the 1,074 prerendered pages fetched the home page's script: 850 kB with the Village's records and the catalog in it. The footer and the not-found page's body are now Client Components of their own, which the home page does not import, and their links are their own imports. `tests/header-search.test.ts` reads the imports and fails if the two ever share one again.
- **Ways not taken for that.** A route group for the home page changes nothing: Next strips groups from a page's name before it lays the lists. Plain anchors in the footer and on the not-found page would lose the router's navigation. The order in which the lists are laid is Next's, not ours to set.
- **The logo still fetches the home page ahead.** Next's router fetches the page behind each link in view, with its script, so the home page's 850 kB still arrives on every page, half a second after the page is running. That is after the page can answer, which is what a first load measures, but it is still downloaded. Turning the logo's prefetch off would trade it for a slower way home. The better cure is in the home page: its cards should be given what they draw by the server, and then neither the home page nor the pages that fetch it ahead would carry the Village's records. Neither was done here.

## A browser test looks at the legend once the page has answered the scroll (2026-12-29)

On a wide window the timeline's legend is an open panel until the reader scrolls, then folds to its pill. The page hears of a scroll in the browser's next frame, and React draws the fold in a task of its own after that frame. A test that scrolled and looked at once could find the panel still open, and its click then waited for a control the fold had hidden, until the test ran out of time. `showLegend` in `tests/browser/timeline.spec.ts` now waits before it looks: for a frame, whose callbacks run after its scroll events, and then for an idle callback, which runs once the page has run all it had queued. No length of time is waited for, and the page is not changed.

- **Not a wait for the dock's `data-state`.** Where the page stands does not say which state is coming. A panel that held focus while the page scrolled stays open after focus has left it, until the next scroll (5 times of 5 here). A helper that waited for the pill wherever a scroll calls for one would wait there for good.
- **Not a retry inside the helper.** The fold that did the harm landed after the helper had looked and returned, where a retry inside it cannot see it.
- **Not a retry round each use of the legend.** Every box ticked and every Reset would need one, and a run that looked too soon would still spend a click's whole wait before it tried again.
- **Not a mark on the page for tests to wait on.** The page does as designed, and the mark would be there for the tests alone.

## The timeline is six parts with their events inside (Seb, 2026-12-29)

The owner could not tell whether "Before the islands, To 1923" and "1874 to 1879, Two islands in the bay" were two separate points or one inside the other, found the same menu across the top and down the left side, and asked for specific titles, more text, more photographs, videos and charts. The brief is `docs/prompts/timeline-redesign.md`, and the reading of the old page is `docs/pull-requests/timeline-redesign/audit.md`.

- **A part is a band, an event is on the line.** A part opens with a tinted band the full width of the column: "Part 1 of 6", its name as the large heading, its dates and number of events, and two or three sentences. Its events follow on the line with smaller headings, each marked "Event 2 of 7".
- **Every event has one order:** date, title, text, pictures or film or chart, links, sources. Before, the picture came first, and a reader met it without knowing what it was of. The browser test that wanted 30 percent of the first photograph in the first window now wants the first event's date and title there.
- **One menu.** The row across the top is gone. The list on the left names the six parts and, under the part being read, its events by year and short name, with the current one marked. The phone's sheet is the same list. Without scripts the list is in the page, with every event. The short names (32 characters at most) are written by hand, since a title is too long for the list.
- **Titles say what happened,** in 4 to 14 words: "Buyers take 300 lots in three hours, all still underwater", not "300 lots in three hours". The text is 40 to 140 words, always open, and its first sentence is at most 40 words, because search results and link previews begin with it.
- **35 events, not 25.** Ten were added where the record supports them: 1899, 1921 (two), 1954, 1985, 1986, 1989, 2007, 2023 and October 2024. Every address (`#1929-pool`) that worked still works. The compiler holds the list to 30 to 45, so that it does not grow into the list of everything that the first design turned down.
- **Several pictures, none enlarged.** The library's files are about 710 px wide. They are set two or three to a row, sized by their own proportions so that a row has one height, and never cropped. Every photograph states its own date, and a picture from another year says so in its caption.
- **Films load nothing until a reader plays them.** The poster is one of the site's own cleared photographs, credited, or else a plain panel with the film's title. It is never the host's thumbnail, whose rights are not cleared and whose request would tell the host who is reading. Play puts a youtube-nocookie player in the poster's place, at the same size. A film whose owner does not allow that opens at its own site. Only films already in `src/content/linked-videos.ts` are used.
- **Charts are drawn on the server from the record,** as SVG, with a title that states the finding and every number checked against a claim or the data file it comes from. There are six: the two islands against today's shore, parcels with a building, the gauge during Helene, high and low water in five storms, demolition permits by year, and house prices by year.
- **"Show more events"** replaces "Show" as the name of the filter, its button and its sheet. What it does and its `?show=` address are unchanged.

Considered and rejected: the text on the left with pictures on the right (a long empty column under short text, lines of 400 px, and links beside the pictures rather than after them); parts that open and close (it hides the text the owner asked to see more of, and breaks the browser's own search); and showing no text until a reader opens it, for the same reason.

## The home page's cards are given what they draw by the server (2026-12-29)

The home page's script held the Village's record and its pictures, the catalog and the landmark index: 850 kB of its 1,458, which every other page then fetched ahead for the logo's link. A Server Component now reads the records and hands each pin and card the fields it prints. The page's script is 830 kB smaller and the page is the same byte for byte.

- **The components moved, and nothing was written again.** The Village's strip was already drawn on the server with plain props. Its fault was where three components lived: in `village-media.tsx`, a file marked `'use client'` that also imports the records for the galleries, and what such a file imports goes to the browser whichever of its components a page draws. They are now in `village-parts.tsx`, as they were. For the landmarks the pins and cards stay Client Components, because a press opens the drawer in place, and `home-landmarks.tsx` reads the catalog for them. Moving code and not rewriting it is why the markup could be compared and found the same.
- **Wording and addresses that hold no record have files of their own in `src/content/`.** `street-view.ts`, `landmark-status.ts` and `village-href.ts` import nothing, as `directory-filter.ts` already did for the Places list, and the files they came from export them again. The other way was to forbid the home page's Client Components all of `src/content/`, as the header's test does, and to put how a landmark's status reads under `src/components/` with the catalog importing it from there. The test names the files a Client Component of the home page may reach and requires each to import nothing, so a record cannot come in through one.
- **The list of pins is on the server, with its icons.** Which landmarks are pinned, and each pin's place, icon and label, were one list in the Client Component. They are still one list, now beside the code that reads each pin's landmark. Leaving the icons in the browser would have meant two lists to keep in step. The price is that each icon's drawing travels in the page, about 350 bytes a pin.
- **Rows in the page, and not records in the script.** The rows are 12.9 kB more HTML (2.8 gzipped), and the same again in what the router fetches for the home page from another page. That buys 830 kB less script (127 gzipped) before the home page answers and 685 kB less (92 gzipped) fetched ahead on every other page. A card is handed its landmark's address, which its plate would print if the plate stood alone and does not print beside a title. It was left in the row so that the plate's code, which the map shares, is as it was.
- **The drawer reads the catalog, and waits for a press.** It prints a landmark's whole record, so it imports the landmark index and the catalog, and it is fetched when a pin or a card is first pressed. The page used to carry both for it. Where the router has already fetched the map ahead, which it has within seconds, the first opening fetches what it did (602 kB against 599). Where it has not, it fetches 783 kB against 585. Handing the drawer one landmark's record from the server would mean a request for each opening, or all 24 records in the page. Neither was done.
- **The drawer does not fetch the Village's record for an address.** It imported `villageHref` from `village.ts`, a function of one line, and with it 608 kB. That was hidden while the page carried the record anyway, and it would have made the first opening 1,391 kB once it did not. It is the one change here that is not the home page's cards, and it is here because this change would otherwise have made that opening slower.
- **The home page still fetches the map ahead.** Its router fetches the page behind "Explore the island", and the map reads every one of these records, so a visitor to the home page downloads as much in the first six seconds as before (3,092 kB against 3,109), after the page answers and not before. Turning that prefetch off would make the way into the map slower. It is the owner's choice and was left.
- **The browser test asks the site as a host serves it.** The suite's first server is the local edition, where the home page also draws the invitation to share a memory, fetched once the page is running, and its photograph is drawn by the archive's component, which reads the catalog. So on the computer that runs the local edition the catalog still comes before anything is pressed, and the test failed there as first written. A reader never meets that server, so the test goes to the second, which is started as a host starts it. Handing the invitation its photograph from the server would end it, and would put a trace of the invitation in the built page, which `invite.tsx` is written to avoid. It was left.
- **Built on pull request #122's branch.** The rule this keeps (the root layout and the home page draw no Client Component in common from the server), the test that holds it and the two scripts that measure are #122's, and without #122 the header would put the catalog back in the home page's first load. #122 was open when this began and was merged before this was finished. Main was then merged in, so this pull request shows its own commits only.

## A link that stands in for a button is not prefetched (2026-12-29)

The header's Explore and Stories are buttons that open a list. Until scripts run, each is a link to its group's first address, `/explore` and `/stories`, so a reader without scripts still reaches the map and the stories (`src/components/site-nav.tsx`). Once scripts run that link lasts one render, and an effect then puts the button in its place. `tests/browser/prefetch.spec.ts`, "the footer's links prefetch nothing · desktop", failed now and then on a machine with no graphics card, with `/explore` among the routes prefetched.

- **The cause, confirmed.** Next (16.5.1) hands every link it may prefetch to an IntersectionObserver as the link is mounted, and begins to prefetch the link's page when the observer reports it in view. At a desk's width the stand-in is in view in the header. If the browser draws a frame and delivers the observer's report between React's first commit and the render that puts the button there, Next asks for `/explore`. Traced on main's build at `37bedd8`, loading `/no-such-page` at 1440 by 900, four loads each way: at the machine's own speed the button replaced the link 10 to 16 ms after the first commit and the report did not come in that time. With the processor slowed four times the button took 74 to 100 ms, the report came 27 to 33 ms after the commit, and the request followed it.
- **How often.** The same page, a fresh browser for every load, the processor slowed through Chrome's `Emulation.setCPUThrottlingRate`. The figure is the loads in which a request with `rsc: 1` went to `/explore`.

  | Processor | Before | After |
  |---|---|---|
  | 1440 by 900, as it is | 1 of 50 | 0 of 50 |
  | 1.5 times slower | 40 of 40 | 0 of 40 |
  | 2 times | 28 of 30 | 0 of 30 |
  | 3 times | 30 of 30 | 0 of 30 |
  | 4 times | 10 of 10 | 0 of 10 |
  | 6 times | 30 of 30 | 0 of 30 |
  | 10 times | 20 of 20 | 0 of 20 |
  | 20 times | 8 of 10 | 0 of 10 |
  | 40 times | 20 of 20 | 0 of 20 |
  | 390 by 844, as it is, 4 times and 20 times | 0 of 60 | 0 of 60 |

  So a machine half as slow again is enough, and a page that draws no map is no protection: the missing page draws none. Below 1181 px the stand-in is not displayed, and nothing was asked for there.
- **What it fetched: the route's tree, and no more.** No load of the 240 at a desk's width fetched a script under `/chunks/app/explore/`. In the 210 of them where each request was recorded by kind, the only request to `/explore` was for the route's tree (`next-router-segment-prefetch: /_tree`), which is 305 bytes. Next cancels a link's prefetch when the link is removed, and a cancelled prefetch is not taken further when its tree comes back. `/stories` was never asked for: Next sends four prefetches at a time, the topmost links first. The first four were `/`, `/explore`, `/houses` and `/values`, and the Stories stand-in, further along the header, was gone before its turn came. So what a reader paid was small. Nothing kept it small: had a tree come back before the button replaced the link, Next would have gone on to the page's data and its script, and Explore's script is the largest on the site.
- **The fault is the page's, not the test's.** The test holds that with the menus closed no link in view leads to `/explore`, so nothing asks for it. That is the rule of "A prefetch fetches a page's data and code, not its pictures": the header prefetches the links it shows. The stand-in is shown to a reader without scripts, for whom nothing is prefetched at all. With scripts it was a request made or not made by the speed of the machine, on behalf of a link that could no longer be followed. To pass with the page as it was, the test would have had to stop counting `/explore` and `/stories` at a desk's width, or stop counting a route's tree, and either would leave the footer's heaviest link unchecked, which is what "The footer's fourteen links are not prefetched" was for.
- **The change.** `prefetch={false}` on that one link. Next then never watches it, at any width or speed. Without scripts it is the link it was (`navigation.spec.ts` and `stories.spec.ts` hold its address). The lists' own links are as they were: they prefetch while their list is shown, in a list opened at a desk or in the phone menu.
- **Held by** a new test in `prefetch.spec.ts`, "on a slow machine a closed menu prefetches nothing, and an open one its links", at both sizes. It slows the processor four times, loads `/no-such-page` and requires that no request goes to any of the six pages that only the two lists link to, and that none of Explore's script is fetched. It requires that the stand-in is never handed to an IntersectionObserver, which holds at any speed, and that the logo is, so that the check cannot pass by seeing nothing. Then it opens the lists and requires their links to be prefetched. At the phone size no request could be made before the change either, so there the test fails before the change on the observer alone.
- **Ways not taken.** A retry or a longer wait in the footer's test would hide a request the page really made. Drawing the button from the start, with the link inside `<noscript>`, would change the header's markup for every reader and need a way to hide a dead button from a reader without scripts, to reach the same end. The footer's test is as it was.

## What moves is made a piece to an idle moment (2026-12-30)

The cars, boats and people of the map were made in one idle turn: the grid of the far shores, the boats' ways, the graph of the streets, the traffic on it and the models. An idle turn holds a press as long as any other task, and this one was the longest left in the opening of the map. The pieces now take a turn each, through the same `idle` that keeps such work out from under the hand (`rouse` in `scene.ts`).

- **A generator, as the roofs have.** `rouse` stops after each piece and stays plain code that runs in order. `streetLife` takes the graph and `islandLife` the streets as a last argument, and each makes its own where none is given, so the tests and any other caller need not change.
- **Nothing half made is kept.** If what moves is no longer wanted between two pieces, the pieces are dropped and made afresh later. Nothing is on the graphics card until the last of them.
- **Two lookups cost more than they had to.** Whether a street's point is on the island was asked of the whole outline, edge by edge, and each lamp was held against every other lamp. Each now asks only what is near. The answers are the same, and tests hold them to the long way.
- **Left as they are:** the first picture and its shaders, and the picture of the far ground. They are single pieces of the renderer's work and not a row of the map's own.
