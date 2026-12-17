# Village media index (batch 92xx)

One record per Village building (18: bld-0005 and bld-0018 to bld-0034) for the building pages:
a display title, a recommended main photo, a chronological gallery and a business media map.
Built by `research/tools/media/build_village_media_index.py` from the research catalogs. Rebuild with:

    python3 research/tools/media/build_village_media_index.py --check-urls

No image binaries are stored here. Every item points at its repository page, and at an image URL
only where the repository itself serves one.

## Files

- `village-media-index.json`: the index. Top level `buildings[]` and `village_streetscape[]`.
- `village-media-items.csv`: the same items flat, one row per building and item, for review.
- `village-display-titles.csv`: curated titles ("238 E Davis Blvd · Bay Isle Building"), the basis
  and evidence class of each name, other names, and the archival main photo where one is chosen.
- `village-main-photo-streetview-2026-12-17.csv`: the Street View panorama, heading, pitch and field
  of view to use as a live main photo or fallback for each building, plus the default panorama
  Google returns for the street address today (metadata API, 17 Dec 2026).

## Item fields (`chronological_gallery[]`)

- `order`, `sort_date`, `date_label`: oldest first. Approximate dates read "about 1973". Undated items sort last.
- `category`: pre_building_aerial, aerial, construction, building_history, business_storefront,
  interior, streetscape, present_day, street_view, video.
- `occupancy_ids`: occupancies the research ties to the item (it shows that business, or was
  catalogued for it). Use these to put a photo inside a business card.
- `era_occupancy_ids`: occupancies on record at the address on the item's date that are not
  verified in the picture. Use only as "around this time" context, never as "this photo shows".
- `display_class`:
  - `open`: public domain or CC BY. Show the image with its credit. `displayable` is true.
  - `credited_link`: in copyright or rights not stated. Seb's rule of 17 Dec 2026 (t112u) is to
    include these with full credit. Show a credited card that links to the source page; a thumbnail
    from `image_url` is Seb's call. Never copy these files into Git or R2.
  - `streetview_live`: render live through the Google Maps Embed API (Street View mode) with
    `streetview.pano_id`, `heading`, `pitch`, `fov`. Never store Street View images.
  - `aerial_crop_pending`: public-domain aerial held in the private R2 bucket. Needs a per-lot crop
    served publicly before it can be shown.
  - `restricted_reference`: FDOT frames. Reuse terms pending (A5201). Do not display.
- `rights_status`, `credit`, `url`, `image_url`, `link_basis` (why the item is on this building).

## Main photo

`recommended_main_photo` is an archival photo where a strong open one exists (Bay Isle 1952,
Pharmacy 1973, 230 storefronts 1973, Super Foods 1960s). Everywhere else it is the
`streetview_live` record, which is also given for every building as `streetview_fallback`.
Headings are computed from the camera to the footprint centroid. They have not been checked by eye.

## Business media map

`business_media_map[occ-id]` lists `depicts` (asset ids tied to that business) and
`on_record_at_capture` (street views taken while the business was on record at the address).

## Limits

- Photo identifications made in this batch are claims (clm-9201 to clm-9206) with their evidence class.
- Aerial status per lot is the build-out model (datasets/timeline/lot-buildout.csv), with its confidence.
- USF Gandy dates are circa years.
