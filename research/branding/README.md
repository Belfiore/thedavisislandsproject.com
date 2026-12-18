# Davis Islands branding, advertising, postcards and marketing ephemera

Batch 97xx, 17 December 2026. Requested by Seb (t162u): scan for beautiful Davis Islands marketing material and anything branding related, and keep it in its own section for a possible site feature, for example "Selling the Dream: Davis Islands Advertising, Postcards and Brand Design".

## What is here

- `catalog/sources.json`: 7 sources (`src-9701` to `src-9707`).
- `catalog/assets.json`: 61 new assets (`ast-9701` to `ast-9761`).
- `catalog/claims.json`: 16 claims (`clm-9701` to `clm-9716`).
- `../datasets/branding/`: publication table of 73 items (the 61 new assets plus 12 items already cataloged elsewhere, cross-referenced by their existing ids), design-language notes, and a README.

No image files are committed. Every item is link-first, following ADR-9201: only open material may be copied, and this batch copies none.

## Categories

| Category | Items |
| --- | --- |
| vintage_postcards | 48 |
| signage_and_environmental_branding | 15 |
| print_advertising | 6 |
| promotional_maps_and_birdseyes | 3 |
| brochure_and_prospectus | 1 |

Counts are from `datasets/branding/branding-ephemera.json`.

## Curation criteria

1. The item is about Davis Islands, Tampa, or is D. P. Davis promotion tied to it. Postcards of the St. Petersburg Coliseum and of "El Mirasol" in Palm Beach matched the keyword search and were excluded.
2. The item page and image URL returned HTTP 200 to `curl -sIL` on 17 December 2026. 145 URLs were checked, all 200.
3. Printed words are quoted only when read on the image or in the repository record. Quotes from Old Tampa Photos are marked as secondary.
4. Items already cataloged in `auction/`, `catalog/`, or `landmarks/` keep their ids and are cross-referenced, not duplicated.

## Rights breakdown

| rights_status | Items |
| --- | --- |
| public_domain | 66 |
| not_stated | 3 |
| no_known_copyright_restrictions | 2 |
| copyright_undetermined | 1 |
| restricted_link_only | 1 |

- USF Dunn postcards carry NoC-US, except `dunn_postcards/3149` (UND, copyright undetermined).
- HCPLC Burgert Brothers photographs are marked public domain (NoC-US) by the library.
- Suniland issues on Internet Archive carry a Public Domain Mark.
- Boston Public Library Tichnor cards: "No known copyright restrictions."
- The two Internet Archive Curteich airport postcards have no rights statement.
- The Old Tampa Photos brochure reproduction is all rights reserved by Chip Weiner. Link only.

## Not included, and why

- Florida Memory items could not be HTTP-200 checked: curl received HTTP 403 (Cloudflare challenge). Their search lists were read through a web fetch. Candidates, recorded by identifier only: RC11050 "Advertisement for Davis Island - Tampa, Florida", RC01953 "Magazine advertisement for property at Davis Islands", postcards PC13632, PC13884, PC4416G, PC5405, PC13872, PC5138, PC4416M, PC13880, PC13885, PC4416N, and item 331476 "The Future of Florida pamphlet, ca. 1926" by D. P. Davis. Item page URLs were confirmed only for 274248 and 331476.
- "Life on Davis Islands, Tampa in the Bay" (ast-2221) and "Florida's Wonder Spot" (ast-2222) are known only from secondary descriptions. No online copy was verified.
- Library of Congress returned HTTP 403 to curl. Wikimedia Commons search was busy. Neither was searched fully.
- USF "Florida Digital Postcards" repeats six Dunn cards. Not added separately.

## Date caution

USF postcard records often show "Creation Date 1900" with "circa 1900s". That is a placeholder. The dataset leaves `year` blank in those cases and puts the era as `undated` unless the record gives a period.
