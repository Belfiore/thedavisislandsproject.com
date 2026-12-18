# Basemap

`gulf-coast.json` is the land outline behind the storm-track map on `/storms`. It is Natural Earth 1:10m land and lakes (public domain, naturalearthdata.com), clipped to 91°W to 74°W and 20°N to 33°N and simplified to 0.02 degrees by `scripts/prepare-coast.mjs`. The download stays outside the repository:

- https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_land.geojson
- https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_lakes.geojson

Rebuild with `node scripts/prepare-coast.mjs <land.geojson> <lakes.geojson>`. It is a reference outline for orientation, not a record of the island.
