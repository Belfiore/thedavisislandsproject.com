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

The City outlines leave slots of 0.4 to 2.6 m between ten pairs of neighbours that the owner reports as touching (16 December 2026). For the present year the model sets both facing walls on the assessor's parcel line between them, moving no corner more than 1.6 m. The City outline stays in the compiled record unchanged. Each moved wall is recorded on the building as an interpretation, with the parcel dataset and its source, and is shown that way in the panel and in the Blender scene. Earlier years keep the City outline as it is: a 2026 parcel line and a 2026 field note say nothing about 1960.

Considered and rejected: closing the slots by stretching one building over the other, which would need a guess at whose wall it is; and editing the outline in the data, which would hide the difference between what was measured and what was inferred.

The pair list lives in `src/content/village-adjacency.json` until research delivers `village-adjacency.csv`. At 234 and 238 the walls meet at the rear only. The patio between their street fronts is open in the December 2025 view and stays open.

## One street model, with the first study's detail

`codex/east-davis` is merged. Its 19 files were already on this branch unchanged, so the merge keeps this branch's tree. Four buildings are Codex's hand-built models, refitted to the measured widths and heights: Bank OZK, Little Palm, Bay Isle and Kiki's. For the other fourteen Codex drew a generic shop row, and this branch's building-specific fronts are kept. Detail that the quality pass had removed is restored from Codex: full oak canopies, parapets with copings, café tables, the awnings and sign at 234, and the number at 340. Heights stay at the lidar survey values, which are 0.5 to 1.4 m lower than Codex's estimates.

