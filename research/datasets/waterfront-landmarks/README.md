# Waterfront Landmarks Dataset (`research/datasets/waterfront-landmarks/`)

Generated 2026-12-17 (Research Batch 93xx) for Fable's 3D map overhaul and site landmark pages.

## Files
- `waterfront-landmarks.json` — Master structured profiles (WGS84 coordinates, bounding boxes, 2025 USGS lidar heights from `data/scene/island-2026.json`, OSM feature IDs from `public/atlas.json`, FAA/AirNav runway specs, municipal marina/park specs, historical milestones, and verified media references).
- `tgh-campus-massing.csv` — 16 lidar-measured TGH campus buildings, 6 OSM sub-footprints merged inside `city-392785`, and the 13-story Taneja Tower (topped out April 2026).
- `marinas-and-basins.csv` — Marjorie Park Marina, Davis Island Yacht Club Basin, Seaplane Basin (Boat Ramp & Dog Beach), and residential canals: coordinates, slip counts, OSM pier IDs, dock layouts, and accurate boat mix.
- `waterfront-media.csv` — 27 HTTP-200 verified archival (1925-1962) and modern (2009-2023) photographs with creator, repository, and `rights_status`.

## Modeling Rule
Keep every 2025 USGS lidar measurement intact. Where `city-392785` (TGH) is stepped into multi-tier massing using the 6 OSM sub-footprints, stay within its measured 5.28 m eave to 42.31 m top envelope and note decorative boats/docks beyond OSM pier geometry on `/about` as atmospheric scene detail rather than dated historical vessels.
