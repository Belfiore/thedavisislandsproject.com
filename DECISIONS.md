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
