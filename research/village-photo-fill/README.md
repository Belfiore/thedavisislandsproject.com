# Village photo fill (19 December 2026)

Seb, 19 December 2026: "still a bunch of images missing, worst case use google maps street photo, best case find a real photo of the building these shouldnt be empty".

## What the cards actually show

The home page Village strip and the Village list cards show a picture only when the building has an
**open** photograph. `cardPhoto()` in `src/content/village-media.ts` returns the main photo when it is
archival, else the first `open` gallery item, else nothing. A `credited_link` photo is never used on a
card, and a `streetview_live` main photo is not drawn on a card: the card shows a name plate and a
"View street" button. `scripts/compile-village-media.mjs` accepts only `archival_photo` (public domain
or CC BY 3.0) or `streetview_live` as a main photo.

Live home page, 19 December 2026: 6 of 18 cards show a photograph (bld-0005, bld-0026, bld-0027,
bld-0028, bld-0029, bld-0031). The other 12 show a name plate: bld-0018, 0019, 0020, 0021, 0022, 0023,
0024, 0025, 0030, 0032, 0033, 0034.

So a credited-link photo added to the index appears in the building's gallery, but it does not fill
the card. Only a new open photo (public domain or CC BY 3.0), such as Seb's own photos if licensed
that way, or a site change, fills a card. Research does not edit `src/`.

## What changed in the index

| Building | Change | Asset | Rights class |
|---|---|---|---|
| bld-0019 Bank OZK, 202 | New credited-link exterior. "202" and the Bank OZK sign are legible. Verified. | ast-10101 | copyright Bank OZK |
| bld-0034 Kiki's Treats, 340 | New credited-link storefront from the business site. No number legible. Probable. | ast-10102 | copyright business |
| bld-0021 Thai Island, 210 | New credited-link night view, 8 August 2010, Flickr title "Thai Island, Davis Island". Probable. | ast-10103 | all rights reserved |
| bld-0020 Margaritas, 205-209 | Existing Flickr item ast-9808 (Estela's sign, 2007) now has its image address, so the gallery can show it. | ast-9808 | CC BY-NC-ND 2.0 |
| bld-0023 DI Coffee Bar, 212-216 and bld-0025 220 East, 218-220 | Existing Flickr item ast-9807 (Island Laundry Center, 2007) now has its image address. | ast-9807 | CC BY-NC-ND 2.0 |

No `recommended_main_photo` changed. Every building keeps its Street View fallback.

## Existing gallery photos of the six buildings named in the brief

Viewed 19 December 2026, all HTTP 200 `image/*`:

- bld-0020: ast-9225 is an interior with dishes; ast-9808 is the Estela's sign and front windows.
- bld-0021: ast-0092 is the Thai Island storefront with sign and patio. A real exterior, but a credited link.
- bld-0025: ast-0091 is a close-up of the Soobak wall sign; ast-9807 is the laundry storefront.
- bld-0026: open 1973 Gandy photos (ast-9203 and others). The card already uses ast-9203.
- bld-0029: open 1970s flooded street (ast-9227); ast-9224 is the Oggi patio at night. The card already uses ast-9227.
- bld-0030: ast-0087 is the Duckweed price sign, not the building.

None of these can become a main photo unless it is open.

## Searched

- USF Digital Commons OAI-PMH: gandy (7,576 records) and gandy_street (6,776) in full, gandy_commercial
  in part (300 records). 102 Davis matches. Nothing new for the 12 buildings. The Chevron station photos
  stay unlinked (cfl-9202). The Wee-Wash-It address is not established.
- Wikimedia Commons: geosearch around the Village, Category:Davis Islands (Tampa) and subcategories.
  Panoramio and other geotagged files viewed. No Village storefront.
- Flickr: text searches for the business names, a bounding box over the Village, and "davis island tampa".
  Found ast-10103 and the 7-Eleven logo image (not the building).
- HCPLC Digital Collections: searches for Davis Boulevard, East Davis, banks, stores, service stations.
  Nothing for these buildings.
- Business and listing sites: Bank OZK, Kiki's, DI Coffee Bar, 220 East, Thai Island, Plum Tree,
  Margaritas, Duckweed, 7-Eleven, Oggi, the davisislandvillage.com directory, Old Tampa Photos, local blogs
  and FOX 13. Only Bank OZK and Kiki's published a usable exterior.
- KartaView: metadata works, but the image hosts still refuse the connection. Florida Memory: 403 to curl.

## Still without any linkable exterior photo

bld-0018 (201), bld-0022 (211), bld-0024 (215-217 Plum Tree), bld-0030 (302), bld-0032 (311 7-Eleven),
bld-0033 (337 former bank). These, and every card above, need Seb's phone photos or a site change to
show credited photos or a Street View still on cards.

## Site recommendation for Seb

To stop the cards being empty without new photos, the site could let a card fall back to the best
credited-link exterior with its credit, or draw the Street View fallback. Both are `src/` changes and
Seb's call. The Google Street View Static API stays banned.

Catalog: `catalog/` holds src-10101 to src-10105, ast-10101 to ast-10103, clm-10101 to clm-10103.
No image binaries are committed.
