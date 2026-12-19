# Davis Islands Gazetteer (batch 100xx)

A single list of Davis Islands places and businesses, past and present, built for the `/places` page and the Explore map pins. Seb asked on December 18, 2026 for a much longer Places page (parks, baseball fields, basins, hotels and so on) and for missing businesses such as the old dance studio, the dentist and Seaborn school.

## Files

| File | What it is |
|---|---|
| `places.json` | The gazetteer. `records[]` holds every entry; `categories[]` groups record ids under the 11 display categories. |
| `places.geojson` | Point features for the records that have a sourced coordinate (WGS84, lon/lat order). |
| `coordinates-lookup.json` | Cached OpenStreetMap and USGS GNIS points used by the build script, so the dataset rebuilds without the scratch extracts. |

Rebuild: `python3 research/tools/gazetteer/build_gazetteer.py`. Rows are defined in `research/tools/gazetteer/rows.py`. Coordinates are looked up from cited datasets, never typed by hand.

Catalog records behind the gazetteer are in `research/gazetteer/catalog/` (topic package, ADR-0010): sources `src-10001`..`src-10050`, claims `clm-10001`..`clm-10069`, places `plc-10001`..`plc-10012`, buildings `bld-10001`..`bld-10006`, businesses `biz-10001`..`biz-10030`, occupancies `occ-10001`..`occ-10018`.

## Record fields

| Field | Meaning |
|---|---|
| `id` | Export id `gaz-NNN`. Display order only. Join on `record_id` for stable identity. |
| `name`, `alternate_names` | Display name and other attested names. |
| `kind` | Short type label (park, ballfield, marina, hotel, school, business...). |
| `record_id`, `record_refs` | Stable catalog ids (plc-, bld-, biz-) the entry describes. Existing ids are reused; nothing is renumbered. |
| `category` | Primary display category. |
| `categories` | Primary category plus `Lost places` when the status is lost or never built. |
| `status` | `present`, `lost`, `never_built`, or `unknown` (current existence not established). |
| `lost_note` | Short note on how or when it was lost, when known. |
| `years` | `{label, start, end, precision}`. `label` is display text; `start`/`end` are years when known. |
| `address` | Address or location description as recorded. |
| `lon`, `lat` | WGS84 coordinate, or null when no sourced coordinate was found. |
| `coordinate_precision` | See `coordinate_precision_values` in the file: parcel_centroid, basin_centroid, block_approximate, bridge_midpoint, faa_arp, osm_node, osm_feature_centroid, gnis_point, none. |
| `coordinate_method` | Where the coordinate came from. |
| `description` | One sentence, drawn from the cited claims. |
| `claim_ids`, `evidence_classes` | Supporting claims and their evidence classes. An empty list means the entry restates an existing catalog record; follow `record_refs`. |
| `sources` | `{id, title, url}` for each source. |
| `new_in_batch_100xx` | True if the underlying record was added by this batch. |
| `image` | Always null in this batch. No images were added; rights for existing landmark photos stay in `research/datasets/landmarks/landmarks-media.csv`. |
| `notes` | Caveats, conflicts and approximations. |

## How the site gets its data today

- `/places` renders `src/components/directory.tsx`, which lists `places` from `src/content/records.ts`. That list has 5 entries (P001 Roy Jenkins Pool, P002 Bay Isle Building, P003 Peter O. Knight Airport, P004 232 East Davis, P005 230 East Davis).
- The Explore map landmark pins come from `research/datasets/landmarks/landmarks.json` (24 landmarks), read through `src/content/landmark-catalog.ts`.

This batch does not change `src/`. The mapping below is for the website change.

## Field mapping to `/places` (`Place` in `src/content/records.ts`)

| `Place` field | Gazetteer source |
|---|---|
| `id` | Keep existing P-ids for the 5 current entries. New entries: use the gazetteer `id` (`gaz-NNN`) or mint P-ids and store the mapping; never reuse a P-id. |
| `researchId` | `record_id` |
| `slug` | Slugify `name`; keep existing slugs for P001..P005. |
| `name` | `name` |
| `aliases` | `alternate_names` |
| `kind` | `kind`, or the `category` label |
| `address` | `address` |
| `point` | `[lon, lat]`; entries with null coordinates appear in the list only, with no map pin. |
| `sections` | `claim_ids` |
| `gap` | `notes` when it names an open question; otherwise omit. |
| (new) status badge | `status` and `lost_note` |
| (new) evidence badge | `evidence_classes` |
| (new) years | `years.label` |

## Field mapping to Explore map pins (`landmarks.json`)

| Landmark field | Gazetteer source |
|---|---|
| `lat`, `lon` | `lat`, `lon` (skip null) |
| `location_precision` | `coordinate_precision` |
| `name` | `name` |
| `category` | `category` |
| `status` | `present` -> standing, `lost` -> demolished/lost, `never_built` -> lost, `unknown` -> show as "status unknown" |
| `era_label` | `years.label` |
| `source_ids`, `claim_ids` | `sources[].id`, `claim_ids` |

Entries whose `record_refs` include an existing landmark id (for example `lm-9512` Marjorie Park) should reuse that pin rather than draw a second one.

## Rights and privacy

No images are included. OpenStreetMap data is ODbL: credit "© OpenStreetMap contributors". City, county and USGS data are public records. Business owner and practitioner names from the City tax receipt list were not copied.
