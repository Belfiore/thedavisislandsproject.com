# Handoff: East Davis streetscape as built today (for the 3D Village build)

Written 2026-12-16 by Hattie the Historian. Branch research/village-frontage-signage. Data: research/datasets/streetscape/ (see its README for every column). Ready-to-paste prompt: research/reports/prompts/claude-village-frontage.md.

## The one rule

All of this is present day (P5, imagery 2022-04 to 2025-12, lidar January 2025). Show it only in the "today" state of the model. Never carry a sign, colour, tree, light or awning back into 1926, 1950s or any earlier period (ADR-3202, Seb's 4:21 PM rule). Street View is reference only and never a texture.

## How to place each layer

1. Walls (village-adjacency.csv). Start from the City footprints (datasets/architecture/village-footprints-city-2026.geojson), then apply each pair's builder_instruction:
   - status touching (9 pairs): close the gap. Move both side walls to the shared lot line (a_to_lot_line_m and b_to_lot_line_m tell you how far each wall sits from it). Nothing should show daylight between them at the street face.
   - status real gap (4 pairs): keep the gap at the City width.
   - status unclear (1 pair, 215/219): keep the City gap and mark it unverified.
   The City gaps of 0.4 to 2.6 m are drawing artefacts: 2025 lidar has roof returns across them for the touching pairs. Keep the City geometry file untouched; write snapped geometry as a derived build file.
2. Frontage (village-units-frontage-survey-2026.csv). Use storefront_width_m as the module per unit (estimate). Place doors and bays as described. Storeys: 2 for 230, 234 and the Bay Isle Building; 1 elsewhere.
3. Signs (village-signage-2026.csv). One flat panel per row at the recorded position and approximate size. Draw only legible_text as plain type in the recorded colours. Where text has [...], draw only the readable part or a blank panel of the same colour. Logos are described in notes; draw a simple neutral shape or nothing, never a copy. Window lettering and A-frames are optional detail; temporary items say so.
4. Trees (village-trees-2026.csv). Place at lat/lon. Use height_m and crown_diameter_m. species tells you palm or broadleaf; most broadleaf crowns are live oaks (interpretation). Lidar positions are crown peaks, so the trunk can be 0.5 to 2 m off.
5. Street lights (village-streetlights-2026.csv). Rows with a panorama are seen poles: use the fixture_style. Rows marked estimate are lidar candidates that may be utility poles or sign posts; show them as plain poles or hide them behind a "show unverified" toggle.
6. Colours (village-colours-materials-2026.csv). Apply per building. Hex values are estimates from photos, so keep them slightly desaturated rather than exact.
7. Street (village-street-furniture-2026.csv). Parking runs give stall counts and an angle estimate; sidewalk lines give position, not width. Seating, fences, signs on posts, bike rack, bollards and string lights are placed by station with plus or minus 5 m accuracy.

## How to show confidence

Use the evidence_class field. Suggested: verified_primary_fact and corroborated_fact at full opacity; interpretation slightly lighter or with an "i" badge; estimate shown but listed in a "how we know" panel; unknown left out of the default view. Every object should open a small card with its source ids, panorama id and image date.

## Known limits

- The west 200 block is mostly 2022-04 imagery; signs there may have changed. The east 200 block is 2025-12; the 300 block is 2024-07.
- Signs: 42 read, 18 fully legible, 21 partial, the rest illegible or blank. Names are not guessed.
- 337 (Bank of America) and 330-340 are hidden by trees; no signs read.
- No City tree inventory for mature street trees; species is inferred for most rows.
- Streetlights: no City layer covers this street; TECO data was not usable here. Only 4 poles are confirmed from imagery.
- Crosswalk positions, median, curb ramps, hydrants and signals are not recorded in this pass.
- Open conflicts cfl-6201 to cfl-6208.

## Other uses on the site

- Village directory: signage rows give present-day names and the record_crosscheck column flags gaps.
- Present-day developments: cfl-6204 (the 219-245 reroof between 2022 and 2025) is a story lead.
- Island Through Time: do not use these files for earlier years.
