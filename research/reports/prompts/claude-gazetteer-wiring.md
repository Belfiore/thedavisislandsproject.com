# Prompt for Claude Code (Opus, cloud): wire the Davis Islands Gazetteer into /places and the Explore map

Start by fetching `origin` and creating a clean branch `claude/gazetteer-places` from `origin/main` (check `git status` is clean first). Do NOT modify anything under `research/`.

Read `AGENTS.md`, `DATA_SOURCES.md`, `PROGRESS.md`, and then:
- `research/datasets/gazetteer/README.md` (field mapping to `/places` and to the Explore pins)
- `research/datasets/gazetteer/places.json` (gazetteer records grouped into 11 categories)
- `research/datasets/gazetteer/places.geojson` (points for records with a sourced coordinate)
- `src/app/places/page.tsx`, `src/components/directory.tsx`, `src/content/records.ts`
- `src/content/landmark-catalog.ts`, `src/atlas/landmark-layer.tsx`, `src/components/landmarks/drawer.tsx`

## Goal

Seb says the Places page is far too short and should list all the parks, baseball fields, basins, hotels and so on, past and present, plus businesses that were missing (the old dance studio, the dentist, Seaborn school). The research gazetteer now holds that list. Turn `/places` into a complete, calm, browsable directory of Davis Islands, and let the Explore map show the same places as pins, without inventing anything.

## 1. Data compiler

- Add a build-time compiler (follow the pattern of the existing landmark compiler) that reads `research/datasets/gazetteer/places.json` and writes a public file such as `src/content/gazetteer-compiled.json`.
- Copy only the fields listed in the README mapping. Keep `record_id`, `claim_ids`, `evidence_classes`, `sources`, `status`, `years.label`, `coordinate_precision` and `notes`.
- Keep the 5 existing `/places` entries (P001..P005) and their slugs and URLs working. Match them to gazetteer records by `record_id` so no place appears twice.
- Do not add, rename, move or re-date any place. If a field is missing, show nothing for it. Never fill gaps with guesses.

## 2. /places page

- Page title "Places", with a one-line count such as "N places and businesses, past and present" computed from the data.
- A sticky, compact filter bar: text search (matches name, alternate names, address), category chips in the README order (Parks and green space; Sports and recreation; Water: basins, marinas, ramps, channels, beaches; Hotels and lodging; Clubs and gathering places; Schools; Churches; Civic and health; Aviation; Businesses (Village and elsewhere); Lost places), and a status toggle (All, Present, Lost).
- Group results by category with a heading and count. A record that is lost appears in its own category with a "Lost" badge and also under Lost places; do not show it twice in the same list view when "All" is selected (show it in its own category, and list it under Lost places only when that chip is selected).
- Each entry is a compact row or card: name, status badge (Present, Lost, Never built, Status unknown), years label, address, and the one-sentence description. Evidence badge: show the strongest evidence class from `evidence_classes` as a small, quiet label (for example "Primary record", "Corroborated", "Unverified"); entries with no claim ids show "See record".
- Progressive disclosure: clicking a row expands sources (title linked to `url`), claim ids, alternate names, coordinate precision and notes. Keep the collapsed list scannable.
- Entries without coordinates stay in the list with a small "Location not yet mapped" note.
- Filters and search sync to the URL query string so a filtered view can be shared.
- Mobile: filter bar collapses into one row with a filter button; rows stay readable.

## 3. Explore map pins

- Add a "Places" layer, OFF by default, showing gazetteer records that have coordinates and are not already drawn as one of the 24 landmark pins (match by landmark ids in `record_refs`).
- Use smaller, quieter markers than the landmark pins, styled by category, with lost places as hollow markers.
- Hover shows the name; clicking the marker or its name opens the same detail content as the /places row (status, years, description, evidence badge, sources).
- Add the category chips as filters for this layer only. Keep performance steady; cluster or thin markers at low zoom if needed.
- Mark approximate coordinates (`block_approximate`, `gnis_point`, or notes saying approximate) with a subtle "approximate location" note in the detail.

## 4. Rules

- Do not invent names, dates, addresses, coordinates, descriptions or images.
- Do not copy images into `public/`. The gazetteer has no images.
- Show no personal names of living business owners.
- Credit "© OpenStreetMap contributors" where OSM-derived coordinates are shown on the map, if not already credited.
- Add tests: every gazetteer record compiles; no duplicate place for P001..P005; no pin without coordinates; every source link is kept as given.
- Run lint, type checks, tests and the production build.

## 5. Pull request

Open a pull request from `claude/gazetteer-places` into `main` with: what changed, screenshots of /places and the Explore layer, test results, and any data problems found. Do not merge it. Seb decides on merging.
