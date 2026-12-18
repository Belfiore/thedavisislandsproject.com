# Branding ephemera dataset

- `branding-ephemera.json` and `branding-ephemera.csv`: 73 verified items. Columns: `asset_id`, `title`, `category`, `era`, `year`, `tagline_or_copy`, `visual_notes`, `color_and_type_notes`, `creator`, `repository`, `rights_status`, `credit_line`, `image_url`, `source_url`, `featured`, `existing_catalog_asset`, `notes`.
- `featured` marks 18 items suggested as hero images for a gallery.
- `existing_catalog_asset` is filled when the row reuses an asset already cataloged in another package.
- `image_url` is a preview or access image served by the repository. Sizes vary: USF previews are 400 px wide.
- `design-language-notes.md`: design-historian reading and site ideas.

Categories: `brochure_and_prospectus`, `print_advertising`, `promotional_maps_and_birdseyes`, `vintage_postcards`, `signage_and_environmental_branding`.

Era values: `1924-1929 boom`, `1930-1945`, `1960-1989`, `undated`. Era is taken from the repository date or period and is approximate.

All `image_url` and `source_url` values returned HTTP 200 to curl on 17 December 2026.
