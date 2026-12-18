# Prompt for Fable: Waterfront Landmarks, Marinas, Airport & TGH (Batch 93xx)

Paste this prompt into **Fable** (on branch `fable/3d-map-overhaul` or a fresh branch from `origin/main` after Batch 93xx merges) to ground the 3D Davis Islands map (`/explore`) in the verified lidar, GIS, and municipal specs from `research/datasets/waterfront-landmarks/`:

```text
Read these newly merged research files first before editing any 3D scene code:
- research/datasets/waterfront-landmarks/waterfront-landmarks.json
- research/datasets/waterfront-landmarks/tgh-campus-massing.csv
- research/datasets/waterfront-landmarks/marinas-and-basins.csv
- research/datasets/waterfront-landmarks/README.md

Also inspect data/scene/island-2026.json and public/atlas.json (which those CSVs reference by exact scene_id and OSM way id). Do NOT modify anything under research/ or src/app/village/.

Use this evidence-backed data to upgrade five landmark zones in the 3D map (/explore):

1. Tampa General Hospital (TGH) Stepped Multi-Tier Massing (src/atlas/geometry.ts, scene.ts):
   - Currently city-392785 renders as one flat 20.88 m slab because the City footprint merges 6 distinct OSM hospital wings (ways 948831487, 948831489, 948831490, 948831491, 948831494, 948831496) whose 2025 lidar heights span 5.28 m eave to 42.31 m peak.
   - Replace the single flat extrusion for city-392785 with stepped multi-tier hospital massing guided by those 6 OSM sub-footprints in public/atlas.json and tgh-campus-massing.csv (low-rise podiums, ~20 m mid-wings, and 35-42.3 m main inpatient tower peaks, plus subtle rooftop parapet/mechanical detail and the two rooftop helipads atop the Bayshore Pavilion).
   - Keep the surrounding TGH buildings at their exact lidar heights from island-2026.json: south tower city-322748 (31.92 m / top 35.99 m), the three ~20.3 m structured parking garages (city-352625, city-44302, city-778346 with open/slotted garage facade articulation), and adjacent towers city-695574 (27.79 m), city-755139 (26.05 m), and city-311124 (25.01 m).

2. Marjorie Park Marina (plc-9301, centroid -82.4541, 27.9306):
   - Anchor piers to the two real OSM pier spines in public/atlas.json (ways 281708591 and 281708601) and add realistic perpendicular finger docks (~32 monthly + transient slips), pilings, and a fuel/pumpout dock edge.
   - Highlight the hip-roofed Dock Master building (city-33666, 97 Columbia Dr, 5.16 m / top 7.03 m) and concrete seawall promenade.
   - Populate slips with an accurate present-day vessel mix: power cruisers (25-45 ft), center-console motorboats, and mid-size sailing cruisers with masts.

3. Davis Island Yacht Club (DIYC, plc-9302, centroid -82.4501, 27.9085):
   - Build piers directly on the 4 OSM pier polygons in public/atlas.json (ways 624248555, 624248557, 624248559, 624251566) with finger slips, pilings, and small-boat hoist/dry-sail yard cues near the 2004 hip-roof clubhouse (city-272510, 9.24 m / top 12.54 m) and dockhouse (city-114962, 3.27 m).
   - Make DIYC sailboat-dominant: moored keelboats and racing sailboats with slender masts and rigging, plus small dinghies/catamarans and a couple of club tender launches.

4. Peter O. Knight Airport (KTPF) & Seaplane Basin (plc-1201, plc-9303, plc-9304):
   - Crisp runway markings on OSM Runway 4/22 (477368743: 3,583 x 100 ft, displaced thresholds 179/180 ft, markings "4" and "22") and Runway 18/36 (477368744: 2,687 x 75 ft, displaced thresholds 203/201 ft, markings "18" and "36"), plus clean taxiway/apron contrast.
   - Style the 11 lidar-measured airport hangars/FBO buildings (city-244640 through city-318208, 4.21-8.41 m) as light-industrial coastal metal hangars rather than residential stucco.
   - At the Seaplane Basin (-82.4488, 27.9102): render the two east-shore OSM piers (624251703, 624251704), the 2-lane public boat ramp + courtesy dock on the west shore (846 Severn Ave), sandy beach tint at Dog Beach / Davis Islands Beach (1002 Severn St), and a light mix of trailered runabouts, kayaks, and a few moored sailboats.

5. Framing Waterfront Landmarks & Transparency Note:
   - Give crisp coastal detailing to the perimeter Davis Islands Seawall, Roy Jenkins Pool (OSM pool basins 775139318 and 775139319 with turquoise pool water), Sandra W. Freedman Tennis Complex (8 terracotta/clay courts + hip-roof clubhouse city-134427 at 6.44 m), and Davis Islands Garden Club (city-43088 at 4.49 m flat roof on Seddon Channel).
   - Keep all decorative boats, finger docks beyond OSM pier geometry, and TGH sub-wing stepping clearly disclosed in one short line on /about as atmospheric scene detail derived from research/datasets/waterfront-landmarks/ rather than dated historical vessels.

Keep npm run typecheck, npm test, and npm run build green, and visually verify all five zones in the browser before opening/updating the PR.
```
