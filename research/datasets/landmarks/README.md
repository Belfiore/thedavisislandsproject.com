# Unified Davis Islands Iconic Landmarks Dataset (Batch 95xx)

This dataset is the single canonical source of clickable landmark markers for BOTH the homepage hero map and the `/explore` interactive 3D map.

## Files
- `landmarks.json`: 24 iconic Davis Islands landmarks (10 `hero_featured: true` for the homepage hero map, all 24 for `/explore`), combining newly researched Batch 95xx landmarks (Merry Makers Club, Davis Islands Coliseum, Hotel Mirasol, Palace of Florence, Palmerin Hotel, Spanish Apartments, Venetian Apartments, Davis Islands Country Club & Golf Course, D.P. Davis Administration Building, Bridges & Royal Palm Way, The Village, Marjorie Park, Roy Jenkins Pool, Sandra W. Freedman Tennis Complex, Davis Islands Garden Club, Davis Islands Baptist Church, Tampa Fire Rescue Station No. 17, Davis Islands Park / Playground, Junior League of Tampa Headquarters) with cross-referenced Batch 93xx waterfront landmarks (Tampa General Hospital, Marjorie Park Marina, Davis Island Yacht Club, Seaplane Basin & Dog Beach, Peter O. Knight Airport).
- `landmarks.geojson`: WGS84 GeoJSON FeatureCollection of all 24 landmark pins.
- `landmarks-media.csv`: 45 HTTP-200 verified, directly renderable credited archival & modern photographs (HCPLC Burgert Brothers IIIF + Wikimedia Commons) linked by `landmark_id` and `asset_id`.

## Counts
- Total landmarks: **24** (17 standing, 4 transformed, 3 demolished lost landmarks)
- Homepage hero featured pins (`hero_featured: true`): **10** (geographically distributed north-to-south so the hero map stays balanced and uncrowded)
- Verified HTTP-200 credited photos: **45** (zero copied binaries, zero broken links)

## Publication-Boundary Rules
1. Compile only public fields from `landmarks.json` and `landmarks-media.csv` into `src/content/landmarks-compiled.json` at build time via `scripts/compile-landmarks.mjs`.
2. Preserve `status` (`standing`, `transformed`, `demolished`), `year_built`, and `year_demolished` so lost landmarks (Davis Islands Coliseum 1925–1967, Venetian Apartments 1925–1965, Davis Islands Country Club 1926–1966) sync cleanly with the `/explore` historical year slider.
3. Always display `credit_line` and link `source_url` for every photograph (ADR-9201). Do NOT copy archival binaries into `public/`.
4. Never fabricate coordinates, dates, or missing photos; for landmarks without archival photos (e.g., 211 Como St), render a clean typographic fact header rather than a broken placeholder.


## Update 2026-12-17 (neighborhood civic and park landmarks)
- Added `lm-9517` Tampa Fire Rescue Station No. 17 (601 E Davis Blvd, 1958, opened April 1959), `lm-9518` Davis Islands Park / Davis Islands Playground (155 Columbia Dr, on Marjorie Park land), and `lm-9519` Junior League of Tampa Headquarters (87 Columbia Dr, dedicated 1964). None is hero-featured, so the homepage hero stays at 10 pins.
- Fixed CSV quoting: 41 HCPLC IIIF `image_url` values and 1 Wikimedia `source_url` contain commas and were not quoted, so standard CSV parsers split them into an extra column. All URL fields are now quoted. All 45 `image_url` and `source_url` values returned HTTP 200 on recheck (GET).
- Not added, with reasons: Davis Islands Dog Park (already covered by `lm-9304` Seaplane Basin & Dog Beach; `plc-9304` lists the alternate name "Davis Islands Dog Park & Dog Beach"); Davis Islands Post Office (a USPS contract postal unit inside Davis Islands Pharmacy, 232 E Davis Blvd, already a Village building); "Park at Road Apex" (106 E Davis Blvd, a 0.47-acre City parcel with no verified public park name or history); 159 W Davis Blvd (St. Andrew's Episcopal rectory, not the church); no Davis Islands branch library or separately named Davis Islands trail was verified.
