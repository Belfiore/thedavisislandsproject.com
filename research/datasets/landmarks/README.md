# Unified Davis Islands Iconic Landmarks Dataset (Batch 95xx)

This dataset is the single canonical source of clickable landmark markers for BOTH the homepage hero map and the `/explore` interactive 3D map.

## Files
- `landmarks.json`: 21 iconic Davis Islands landmarks (10 `hero_featured: true` for the homepage hero map, all 21 for `/explore`), combining newly researched Batch 95xx landmarks (Merry Makers Club, Davis Islands Coliseum, Hotel Mirasol, Palace of Florence, Palmerin Hotel, Spanish Apartments, Venetian Apartments, Davis Islands Country Club & Golf Course, D.P. Davis Administration Building, Bridges & Royal Palm Way, The Village, Marjorie Park, Roy Jenkins Pool, Sandra W. Freedman Tennis Complex, Davis Islands Garden Club, Davis Islands Baptist Church) with cross-referenced Batch 93xx waterfront landmarks (Tampa General Hospital, Marjorie Park Marina, Davis Island Yacht Club, Seaplane Basin & Dog Beach, Peter O. Knight Airport).
- `landmarks.geojson`: WGS84 GeoJSON FeatureCollection of all 21 landmark pins.
- `landmarks-media.csv`: 43 HTTP-200 verified, directly renderable credited archival & modern photographs (HCPLC Burgert Brothers IIIF + Wikimedia Commons) linked by `landmark_id` and `asset_id`.

## Counts
- Total landmarks: **21** (14 standing, 4 transformed, 3 demolished lost landmarks)
- Homepage hero featured pins (`hero_featured: true`): **10** (geographically distributed north-to-south so the hero map stays balanced and uncrowded)
- Verified HTTP-200 credited photos: **43** (zero copied binaries, zero broken links)

## Publication-Boundary Rules
1. Compile only public fields from `landmarks.json` and `landmarks-media.csv` into `src/content/landmarks-compiled.json` at build time via `scripts/compile-landmarks.mjs`.
2. Preserve `status` (`standing`, `transformed`, `demolished`), `year_built`, and `year_demolished` so lost landmarks (Davis Islands Coliseum 1925–1967, Venetian Apartments 1925–1965, Davis Islands Country Club 1926–1966) sync cleanly with the `/explore` historical year slider.
3. Always display `credit_line` and link `source_url` for every photograph (ADR-9201). Do NOT copy archival binaries into `public/`.
4. Never fabricate coordinates, dates, or missing photos; for landmarks without archival photos (e.g., 211 Como St), render a clean typographic fact header rather than a broken placeholder.
