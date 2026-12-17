# Architecture

## Runtime boundaries

1. `scripts/stage.py` validates handoffs into a local review queue. The empty PostGIS archive under `db/migrations` is a separate destination for future approved records. Neither is a web endpoint.
2. `scripts/extract.py` converts two operator-fetched responses to an offline candidate. Only the reviewed, minimized G01 data goes into `public/atlas.json`. [Data sources](DATA_SOURCES.md) documents the release process.
3. [The compiler](scripts/compile-catalog.mjs) projects a reviewed selection from the read-only research catalogs, conflict register and GeoJSON into two ignored files in `src/content`. Published claim values, IDs, evidence classes and links come from these projections. Narrative sections reference claim or dispute IDs. The evidence components apply labels and retain opposing accounts. `npm run build` checks the rendered evidence against the original catalog. No staged candidates, local review data, credentials or raster files enter these projections.
4. `src/atlas/geo.ts` converts coordinates. `geometry.ts` batches outlines, road strips, buildings and instance transforms. A per-triangle way index enables raycasting against the batched mesh. `scene.ts` manages lifetime, projection, selection, camera, labels and lighting. It renders on changes. Detail geometry is generated near the camera at high zoom. Mobile uses smaller shadow maps.
5. `src/atlas/atlas.tsx` loads the geographic layer and Three.js only for spatial routes. Place slugs or building IDs plus a supported year drive the URL and browser history. Arbitrary camera poses are not serialized. The Village uses the same coordinates and place records. Future is an empty editorial state with the modern base visible.
6. Next.js pre-renders the publication, place pages and directory. Common navigation and the selection panel live in `src/components`. The directory, citations and editorial links do not require a graphics context. Static routes have canonical URLs, shared Open Graph art, a sitemap and Place JSON-LD where relevant.
7. The [photo catalog](src/content/photographs.ts) associates hosted library images with research IDs, catalog dates, subjects and reviewed places. A disputed date stays labeled. The map accepts a `photo` parameter only for a photograph of the selected place available by that year. A photograph whose year has no timeline stop links to the current map with its catalog date visible. The [procedural pool model](POOL_MODEL.md) renders at close range only in the current geometry window.

## Local contribution preview

The Node route at `/api/community` is restricted to loopback hostnames in development or an explicitly enabled local preview. One switch, `localEdition()` in `src/community/edition.ts`, decides whether the preview exists at all: it is on in the development server or with `DIP_LOCAL_REVIEW=1`, and always off where a host's own settings are present. When it is off the route and the `/community` and `/admin` pages answer 404 at request time, the store module is not loaded, and the links into the preview are not drawn. Writes require a matching HTTP origin, bounded JSON and validation. Readers receive approved memories labeled as unverified recollections. Review status, correction text, private evidence and revision reasons stay outside the reader response. Browser bookmarks use local storage and stay independent of contributions.

An HTTP-only writer cookie identifies the contributing browser for up to a year. The local SQLite store holds its digest. Every edit or decision adds a version in a transaction. Stale decisions fail. Only the latest version determines visibility. Withdrawal removes the contribution and all its versions. A local editor key unlocks a one-hour in-memory session. Restarting the process signs editors out. Key-date proposals form a separate private append-only history keyed by the building or local place ID. Legacy event histories stay in the local store. They do not change geographic validity or rewrite the compiled catalog.

This design supports one trusted computer and a single server process. It has no account recovery, synchronized sign-in, moderation team roles, public file uploads or internet-facing abuse controls. Before accepting real public contributions, move to a production-reviewed identity and storage design with role checks, access logs, privacy and retention policies, backups and consent review. The PostGIS research archive stays disconnected.

## Spatial contract

Exchange WGS84 GeoJSON coordinates in longitude, latitude order. Store geometry at SRID 4326. The local tangent approximation around (-82.458, 27.922) uses the lengths of one degree on the WGS84 ellipsoid at the origin. For coordinates in degrees and height in meters, use

```text
x = (longitude + 82.458) × 98432.57
y = local height
z = (27.922 - latitude) × 110818.18
```

X points east and negative Z points north. Terrain and water use display offsets with no surveyed vertical datum. Heights use OSM meter values where parseable, otherwise levels times 3.3 m or a 5 m fallback. The pool elevation is illustrative. For precise registration use surveyed control, a defined vertical reference and an ellipsoidal transform before extending the area. Keep authoritative input geometry unchanged. For future glTF use meters, Y up, a surveyed origin and an explicit local transform.

## Temporal boundary

Earlier selections remove modern buildings, roads and landscaping. The 1879 and 1921 views use only the corresponding chart traces. The 1927 plan uses a preview and shows a trimmed fit against a labeled modern coast. Other years use the modern coast for orientation. Historical place markers require observations for the selected year. Unknown dates never enter a time interval automatically. The Village uses individual observation dates and leaves intervening years unknown. Spatial validity includes the start and excludes the end. Precision remains separate.

## Provisional budgets

Production build measurements from the first checkout include about 147 kB gzip for modern homepage scripts, a 590 kB WebP cover and a 686 kB geographic layer (160 kB gzip). These are file measurements, not network timings. Keep homepage scripts under 200 kB gzip, cover under 700 kB, additional atlas code under 300 kB gzip, and initial geographic JSON under 1 MB raw. The geometry test enforces the last threshold.

For a representative phone target a 2.5 s homepage LCP, 4 s to first map interaction on a cold 10 Mbps connection, a sustained 30 fps during orbit and under 150 MB JS heap. Verify on real devices before treating these as release gates. The first browser suite checks interactions, not those budgets. Profile geometry rebuilds, shadow passes, context loss and repeated route transitions. Move to spatial cells with frustum culling and tile loading when profiling justifies the extra machinery.
