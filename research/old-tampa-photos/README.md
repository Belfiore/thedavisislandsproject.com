# Old Tampa Photos Davis Islands index (batch 110xx)

Topic package for the 31 entries on the Old Tampa Photos Davis Islands index
(`https://www.oldtampaphotos.com/old-tampa-photos-and-history-index/davis-islands`),
examined 19 December 2026.

- `catalog/sources.json`: `src-11001` (the index) and `src-11002` to `src-11032` (each page)
- `catalog/assets.json`: `ast-11001` to `ast-11031`. Link-only. No image file is stored.
- `catalog/claims.json`: `clm-11001` to `clm-11034`
- `catalog/events.json`: `evt-11001` to `evt-11004`
- `catalog/places.json`: `plc-11001` (Geneva Place crash site), `plc-11002` (proposed Yacht Club Section)

Public mapping: `research/datasets/old-tampa-photos/index.json`.
Builder: `research/tools/old_tampa_photos/build_index.py`.

## Rights

Old Tampa Photos states that all content is the property of Chip Weiner Photographic Arts,
All Rights Reserved. Pages are cited and linked. Photographs are not copied into Git or `public/`.
Where the same landmark already has an HTTP-checked HCPLC or Wikimedia photograph, that open
archive record is cross-linked beside the Old Tampa Photos page.

## Conflicting location

The Burgert ledger titles one 1928 photograph as the Mirasol Yacht Basin. Old Tampa Photos
argues the basin is Marjorie Park Marina, with the Mirasol in the background. Both associations
are kept (`clm-11032`).
