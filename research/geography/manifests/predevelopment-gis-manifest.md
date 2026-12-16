# Predevelopment GIS manifest

How the natural-island outlines in geography/predevelopment/natural-islands.geojson were made, and how to extend them.

## Inputs (not in Git)

| Asset | Source | Local path on the research box | SHA-256 |
| --- | --- | --- | --- |
| TampaBay_T177.zip (T177_1879_TBAY.tif, EPSG:3087, 5 m pixels, 16718 x 14750) | USGS DS 727, https://pubs.usgs.gov/ds/727/ | work/gis/TampaBay_T177.zip | 55cc5c49a3bf679e7c2c45e28fc7b37877f5f8df1d63355f509c367bf9b30159 |
| FL_Tampa_467560_1921_62500_geo.tif (NAD27 polyconic, 5.29 m) | USGS Historical Topographic Map Collection (topoView) | work/gis/FL_Tampa_467560_1921_62500_geo.tif | 329045a7ea8254d277923149f0e237e09a8a68943c18f4d90a57f5cd93842458 |

## Method

1. Crop window W -82.468, S 27.915, E -82.440, N 27.945.
2. Threshold the land or marsh tint to a mask. Seed a flood fill inside each island (seed found by grid search in native pixels).
3. Vectorise the mask with rasterio features, keep polygons over 20,000 square metres, reproject (pyproj), simplify at 5 m, round to six decimals.
4. Compute areas in EPSG:3087.

Tools: Python 3 venv with rasterio, shapely 2, pyproj, numpy, pillow. No GDAL command-line tools.

## Results

| Feature | Area (acres) | Uncertainty | Note |
| --- | --- | --- | --- |
| depot-key-1879 | 113.5 | about 40 m | includes a sliver of the chart label 'D' on the west edge |
| grassy-island-1879 | 16.3 | about 40 m | matches 16 1/3 acres of the 1881 purchase |
| depot-key-1921 | 94.5 | about 50 m | centroid about 60 m from 1879 |
| north-island-1921 | 19.1 | about 50 m | about 330 m west of the 1879 island |

## Known limits

- Threshold tracing follows ink, so labels and hatching can join the mask. Hand-correct against the raster in QGIS before any public map.
- Shoreline type is not stated. Treat as chart-depicted edge.
- An unnamed sand island near -82.463, 27.939 (1879) and a 23,400 square metre polygon near -82.461, 27.935 were not classified. Inspect by eye.
- Soundings were not transcribed. Next: digitise soundings and bottom notes as points with depth_ft and datum 'chart low water (unverified)'.

## Next geometry tasks

1. Download the N. M. Black 1887 chart (src-0024) and trace the same islands, channel and soundings.
2. Georeference the G. F. Young 1927 map (src-0023) with street intersections that still exist. Keep the GCPs and RMS error in a .points file and report them.
3. Georeference Burgert aerials 4335 (17 Jul 1926) and later dated views as fill-stage evidence. Obliques need a camera model; treat them as qualitative unless rectified.
4. Rebuild the PLSS corners in the bay from GLO plats and field notes, then draw the 1924 contract calls (geography/legal/).
