# East Davis Blvd streetscape, as built today (P5)

Batch: research/village-frontage-signage, 2026-12-16. Scope: both sides of the 200 and 300 blocks of E Davis Blvd (centreline stations about 240 to 620 m, the same station system as datasets/architecture). Everything here is present day only. None of it may be carried back into earlier periods.

Street View images were viewed as reference only. No image or crop is committed and none may be used as a texture (src-6201). Every row carries a panorama id, heading and capture month so anyone can reopen the view.

| File | Rows | What it holds | How the site should use it |
|---|---|---|---|
| village-adjacency.csv | 14 | Each neighbouring building pair: touching, real gap or unclear; City gap, lidar roof cover, lot line distances, builder instruction | 3D: close or keep gaps exactly as instructed. Map: none. |
| village-units-frontage-survey-2026.csv | 45 | Per unit: storefront width estimate, storeys, doors, bays, awnings, notes | 3D: storefront rhythm and door placement. Village directory: storey counts. |
| village-signage-2026.csv | 42 | Every business sign read: exact legible text, partial or illegible flags, type, position, rough size, colours with approximate hex, lit status | 3D: sign panels drawn as plain text in the recorded colours (never a copied logo). Directory: cross-check names. |
| village-trees-2026.csv | 87 | Street-zone trees (within 20 m of the centreline) from 2025 lidar crowns plus City inventory points; species where known | 3D: tree placement and size. Use species_class to pick palm or oak models. |
| village-streetlights-2026.csv | 13 | Pole positions from lidar and Street View; fixture style and colour where seen | 3D: light poles. Rows marked estimate are candidates only. |
| village-colours-materials-2026.csv | 18 | Facade, trim, awning, roof and storefront frame per building, approximate hex | 3D: materials. All hex values are estimates. |
| village-street-furniture-2026.csv | 31 | Parking runs from City points, sidewalk lines, seating, signs on posts, fences, bike rack, bollards, string lights | 3D: street dressing. Temporary items are flagged. |

Evidence classes follow the charter. A colour or size is always an estimate. A sign text is verified_primary_fact only for the characters actually read; brackets [...] mark text that could not be read.

Station and offset: station is metres along the E Davis Blvd centreline (src-3203); offset is metres from it, positive to the east (odd-numbered) side, negative to the west (even-numbered) side.

Scripts (on the research box, not in Git): work/frontage/build_outputs.py, lidar_feat.py, pairs.py, strip.py, fetch.py.
