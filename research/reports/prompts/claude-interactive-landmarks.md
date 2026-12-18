# Prompt for Opus 5.5 High (Cloud): Interactive Iconic Landmarks & Story Pins (Homepage Hero + /explore)

Start by fetching `origin` and creating a clean branch `claude/interactive-landmarks` from `origin/main` (verify `git status` is clean first). Do NOT modify anything under `research/`.

Read `AGENTS.md`, `DATA_SOURCES.md`, `PROGRESS.md`, and these newly merged research files before writing code:
- `research/datasets/landmarks/README.md`
- `research/datasets/landmarks/landmarks.json` (24 Davis Islands landmarks: 17 standing, 4 transformed, 3 demolished lost landmarks; 10 marked `hero_featured: true`. Includes Tampa Fire Rescue Station No. 17, Davis Islands Park / Playground, and the Junior League of Tampa Headquarters)
- `research/datasets/landmarks/landmarks.geojson` (WGS84 FeatureCollection of all 24 pins)
- `research/datasets/landmarks/landmarks-media.csv` (45 HTTP-200 verified credited archival & modern photographs)

Also inspect `scripts/compile-village.mjs`, `scripts/compile-village-media.mjs`, the homepage hero map component, and the current `/explore` 3D map UI so visual language, typography, compiler patterns, and tests stay cohesive.

Design goal: transform both the homepage hero map and the `/explore` 3D map from passive scenery into an inviting, story-first interactive guide to Davis Islands' iconic standing and lost places—so a visitor can click directly on **The Merry Makers Club**, **Davis Islands Coliseum (1925–1967)**, **The Mirasol**, **Palace of Florence**, **Davis Islands Country Club & Golf Course (1926–1966)**, **Davis Island Yacht Club**, **Peter O. Knight Airport**, **Marjorie Park Marina**, **Roy Jenkins Pool**, or **The Village** and immediately read its verified story, concrete historical highlights, and credited archival photography.

## 1. Build-Time Publication Compiler (`scripts/compile-landmarks.mjs`)
- Compile ONLY public fields from `research/datasets/landmarks/landmarks.json` and `landmarks-media.csv` into `src/content/landmarks-compiled.json`, wired into the repo's build/compile scripts.
- Attach each landmark's chronological `media[]` array from `landmarks-media.csv` with exact `asset_id`, `year`, `caption`, `creator`, `repository`, `rights_status`, `credit_line`, `image_url`, and `source_url`. Do NOT copy archival binaries into `public/`.
- Precompute for each landmark: `nearest` (3 closest landmarks by Haversine distance in meters/miles, with `slug`, `name`, `short_label`, `status`, and `distance_m`) so every story drawer avoids dead ends.
- Add publication-boundary unit tests verifying:
  * All 24 landmarks compile cleanly with valid coordinates inside Davis Islands bounds.
  * Exactly 10 landmarks are flagged `hero_featured: true`.
  * Zero broken/unverified image URLs, zero missing `credit_line` or `source_url` fields, and zero private living-person fields leak into the compiled JSON.

## 2. Homepage Hero Interactive Landmark Pins
- Render the 10 `hero_featured: true` landmarks as crisp, clickable pill/dot markers directly over the homepage hero map (positioned cleanly so pills never overlap each other or block the hero headline/CTA).
- Visually distinguish **Standing/Transformed** pins (warm solid ivory/gold or teal pill) from **Lost Landmarks** (subtle dashed/ghosted outline pill with era badge, e.g., `Coliseum · 1925–67` and `Country Club · 1926–66`) so visitors immediately discover the vanished 1920s island alongside what still stands.
- Hovering a pin shows a compact tooltip with `pin_summary` and a thumbnail (when available).
- Clicking a pin on the homepage opens a sleek, non-blocking **Landmark Story Drawer** (side sheet on desktop, bottom sheet on mobile) displaying:
  * Hero archival photograph with full credit line and clickable archive source link (or clean typographic fact header for landmarks without archival photos).
  * Landmark title, address, status pill (`Standing`, `Transformed`, or `Lost · Demolished YYYY`), and era badge.
  * Verified `highlights` bullet strip + full `story_markdown` narrative.
  * Chronological photo strip (clickable lightbox with caption, year, creator, and archive link).
  * Primary CTA: **"Fly to this place on the 3D map"** linking to `/explore?landmark=<slug>` (plus **"Explore The Village"** for `the-village-east-davis-blvd`).
  * **"Nearby places"** strip showing the 3 closest landmarks so clicking through the island feels effortless.

## 3. `/explore` 3D Map: All 24 Landmark Pins, Sidebar List + Year-Slider Sync
- **Replace the current hardcoded 5-item `/explore` sidebar/map list** (`Roy Jenkins Pool`, `Bay Isle`, `Peter O. Knight`, `232 E Davis`, `230 E Davis`) with the full compiled landmark catalog from `src/content/landmarks-compiled.json`. Seb noticed that `/explore` only shows those few places and wants every iconic and neighborhood landmark: Tampa General Hospital, the Merry Makers Club, Fire Station 17, the parks, the tennis complex, and the rest.
  * Left sidebar: a searchable, filterable landmark list of all 24 landmarks, grouped or filtered by category (*All*, *Lost Landmarks*, *Hotels & Apartments*, *Social & Village*, *Marinas & Aviation*, *Parks & Civic*), with a text search box, status pill (standing / transformed / lost), and thumbnail where a photo exists.
  * Selecting a sidebar entry flies the 3D camera to that landmark, highlights its marker, and opens the Landmark Story Drawer. The sidebar selection, the map marker, and the URL (`/explore?landmark=<slug>`) stay in sync.
  * Keep the existing 3D map and year slider behavior; do not keep the old 5-item list as a separate competing list.
- Add a clean **"Iconic Landmarks"** toggle layer (ON by default at calm density, or toggleable in the layer bar) displaying all 24 landmarks on the `/explore` 3D map with category filter chips (*All*, *Lost Landmarks*, *Hotels & Apartments*, *Social & Village*, *Marinas & Aviation*, *Parks & Civic*).
- **Sync lost and post-1920s landmarks with the 3D map's historical year slider:**
  * Landmarks not yet built in the selected year (e.g., 1933 Yacht Club or 1957 Garden Club when viewing 1926) dim or hide cleanly.
  * Demolished landmarks (**Davis Islands Coliseum** 1925–1967, **Venetian Apartments** 1925–1965, **Davis Islands Country Club** 1926–1966) render as **active standing landmark markers** when the year slider is within their lifespan, and shift to a subtle **ghosted "Lost Landmark" marker** after their demolition year—so scrubbing from 1926 to 2026 lets visitors literally watch the Coliseum, Venetian Apartments, and Country Club vanish.
- Clicking any landmark pin (or arriving via deep link `/explore?landmark=<slug>`) smoothly flies the damped 3D camera to that landmark and opens the shared **Landmark Story Drawer** with its full narrative, highlights, credited chronological photo gallery, and "Nearby places" jump buttons.
- Keep URL state synced (`/explore?landmark=<slug>`) so any landmark can be shared directly by link.
- Keep all new map markers lightweight and performant so first-load blocking and 3D frame rate do not regress.

## 4. Verification & Pull Request
- Update `DATA_SOURCES.md` and `PROGRESS.md` following the repo's existing format.
- Run `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`.
- Visually inspect the `/explore` sidebar landmark list (all 24 entries, search and category filters) replacing the old 5-item list, the homepage hero pins + story drawer (including **The Merry Makers Club** and **Davis Islands Coliseum**) and `/explore?landmark=davis-islands-coliseum` (at both 1926 and 2026 on the year slider) at desktop (1440x900) and mobile (390x844).
- Commit cleanly on `claude/interactive-landmarks`, push, and open a PR. Do NOT merge without my go-ahead.
