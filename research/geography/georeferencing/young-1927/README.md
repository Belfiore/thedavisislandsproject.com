# G. F. Young 1927 map: index georeference

Status: index-grade only. Done 2026-12-15 by Hattie the Historian (research bot).

## What was used

| Item | Value |
| --- | --- |
| Map | "Map, Davis Islands, Tampa, Florida, 1927, Color" (alt. title "Davis Islands, Tampa in the Bay"), G. F. Young; Florida Grower Press; art and engraving by Tampa Photo Engraving Co. USF Special Collections MAP G3934.T3G46 1927 D38. Scale given by USF as [1:4600]. Sheet 55.7 x 86.0 cm. |
| Landing page | https://digitalcommons.usf.edu/fl_maps_local/21/ (src-0023, ast-0027) |
| Image actually used | USF "Medium" preview, https://digitalcommons.usf.edu/fl_maps_local/1020/preview.jpg, 400 x 258 px, sha256 6cab55f2991a9b5cf9987163ed5e6b6a1aea68518fa47eaf994220c51e55d20f. Kept at /workspace/davis-islands/work/young1927/pv.jpg on the research box, not in Git. |
| Master scan | 765.6 MB file (plus two reverse-side files of 767.3 and 765.6 MB). NOT downloaded: on 2026-12-15 the download URL returned HTTP 403 with a Cloudflare "Just a moment..." JavaScript check. Not retried or worked around. |
| Rights | USF marks the item http://rightsstatements.org/vocab/NoC-US/1.0/ (No Copyright, United States). |
| Modern reference | OpenStreetMap land polygon in public/atlas.json (land[0] and land[1], snapshot 2026-12-15, ODbL 1.0, "© OpenStreetMap contributors"). |
| Target CRS | EPSG:3087 (NAD83(HARN) Florida GDL Albers, metres). GeoJSON output in EPSG:4326. |

## Method

1. Colour-threshold water (R < 140, B >= G - 8, B > 90) on the preview; clip to the map neatline; take the land component that contains the island.
2. Use only the outer outline. At about 10 m per pixel, canals narrower than about 20 m are not resolved.
3. Register the outline to the modern OSM outline: grid search over rotation (2 degree steps) and scale (IoU), then iterative closest point with a similarity transform (rotation, uniform scale, translation), keeping the closest 70% of boundary pairs each round. This trimming drops places where the shoreline changed after 1927 and canal mouths the preview cannot resolve.
4. Repeat with a 6-parameter affine as a check.

This is shape matching, not hand-picked control points. The control assumption is that most of the outer seawall line built from 1925 onward has not moved. The overlay supports that for about 70% of the perimeter.

## Results

| Measure | Similarity | Affine (check) |
| --- | --- | --- |
| Scale | 10.03 m per pixel | 10.02 m per pixel |
| Rotation | 116.2 degrees | 116.1 degrees |
| RMS, kept 70% of pairs | 11.5 m | 10.5 m |
| Median pair distance | 7.5 m | 6.7 m |
| IoU with modern outline | 0.892 | 0.895 |

Independent check on scale: the sheet is 86.0 cm wide; at 1:4600 that is about 3,956 m on the ground, and the 400 px preview gives about 10 m per pixel. This agrees with the fitted 10.03 m per pixel. The map's top edge faces roughly west. North is to the right.

Files here:

- fit.json: transform parameters (A, t), RMS, pair counts, and the affine alternative.
- young1927-medium-preview.jgw: world file for the 400 x 258 preview (EPSG:3087, pixel-centre convention).
- young1927-medium-preview.points: 16 tie points sampled evenly from the kept boundary pairs, in QGIS georeferencer format (mapX = lon, mapY = lat, EPSG:4326). They are derived from the shape fit. They are not independent control points.

Vector output: geography/plans/young-1927-plan-outline.geojson (feature young-1927-plan-outline), marked as an interpretation.

## Findings (interpretation)

- The outer outline drawn in 1927 matches the modern island within 25 m along most of the shore. Inside a 25 m tolerance the plan has no land that is missing today. Modern land outside the plan outline totals about 26 acres. The largest piece (about 18 acres) is at the south-east end near -82.4479, 27.9094 (airport and seaplane-basin area). About 5.5 acres is at the north tip near -82.4596, 27.9388 (hospital end).
- Outline area of the 1927 plan is about 852 acres (canals and the detached western island included, because the preview cannot separate them). Allow about +/- 50 acres for a one-pixel edge error. This is consistent in size with the 800 and 825 acre figures in cfl-0007. It does not settle that conflict.
- The map is a sales plat. It shows the planned layout, including the southern residential lobes later used for the airport. It does not prove those areas were filled by 1927. Burgert aerials (see archive/burgert-fill-sequence.csv) show the southern fill still under way in June 1927.

## Limits

- Index grade. Do not use for lot lines, street centrelines or building placement. Use for overlays, outline comparison and orientation only.
- The 30% of pairs dropped by trimming are not error-free. They are where the plan and today differ or where the preview is too coarse.
- OSM is not survey grade. Its shoreline is mapped from imagery with unknown accuracy, probably a few metres.
- No vertical information.

## Next step

Download the 765 MB master once Seb approves storage and the file can be fetched (a person in a normal browser should be able to clear the check). Then pick 20 or more control points at street intersections that still exist in the north half (Davis Boulevard, Columbia Drive, Biscayne Avenue, Bosphorous Avenue and similar), fit a second-order polynomial or thin-plate spline, hold out 5 checkpoints, and digitise streets, blocks, lots and canals as dated plan layers.
