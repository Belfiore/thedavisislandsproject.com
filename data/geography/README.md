# Dated land of Davis Islands

This folder holds the reviewed, rights-cleared land outlines the atlas draws for each year. Nothing here is fitted, stretched or moved to agree with another outline, and modern geometry is never used for an earlier year.

| File | What it is |
| --- | --- |
| `sources.json` | The USGS quadrangles used: file, scan SHA-256, map date, the dates the map depicts and why, stated accuracy, shoreline definition, and the tracing settings. |
| `quads/<id>.geojson` | The land of Davis Islands traced from one quad, with its provenance. |
| `land-states.geojson` | Every dated outline, the 1927 plan, the dredging period, the inferred 1928 to 1941 land, the airport-era zone, the changes between maps and the bridges. This is what `scripts/compile-geography.mjs` reads. |

## Sources

- 1879 and 1921: Hattie the Historian's traces in `research/geography/predevelopment/natural-islands.geojson` (read only, cited by feature id).
- 1927: the planned outline in `research/geography/plans/young-1927-plan-outline.geojson`. A plan, drawn as a dashed outline only.
- 1942, 1954, 1969, 1981, 1995: USGS Historical Topographic Map Collection GeoTIFFs, public domain, from `https://prd-tnm.s3.amazonaws.com/StagedProducts/Maps/HistoricalTopo/GeoTIFF/FL/`. The dates are the dates the map depicts (air photographs, field checks), not the print date. See `sources.json` for each.
- Today: the two OpenStreetMap coastline rings in `public/atlas.json` (G01, 15 December 2026).

## Rebuilding

The rasters stay out of Git (`.local/` and `*.tif` are ignored). To rebuild from scratch:

1. Make a Python environment with rasterio, shapely, pyproj, scipy, numpy and pillow (the build used `.local/geo/venv`).
2. Download each quad named in `sources.json` into `.local/geo/quads/` and check its SHA-256.
3. Install the NADCON grid `us_noaa_conus.tif` from PROJ-data (`https://raw.githubusercontent.com/OSGeo/PROJ-data/master/us_noaa/us_noaa_conus.tif`) into the PROJ data directories of rasterio and pyproj. `warp_quads.py` refuses to run without it, because the fallback NAD27 to WGS84 shift is off by several metres.
4. `python scripts/geography/warp_quads.py` warps each quad to WGS84 at about 1 m.
5. `python scripts/geography/trace_quads.py` traces the land of each quad into `quads/`.
6. `python scripts/geography/build_states.py` writes `land-states.geojson`.
7. `npm run catalog` validates it and compiles what the site loads.

## How a year is drawn

`src/content/island-state.ts` decides, for any year, which outline is shown and how it is labelled:

- 1879 to 1911: the 1879 chart trace, "as charted 1874 to 1879", carried forward and marked as such.
- 1912 to 1924: the 1921 quad trace.
- A year is drawn as it stood at the end of that year (31 December), so 1924 shows the dredging that began on 6 October and the bridge that opened on 8 November.
- October 1924 to 1927: dredging. The natural islands stay drawn muted, the 1927 plan dashed, and the land reached by 1928 hatched as "being made". No outline of the fill in progress is known; research has dated statements (clm-0044, clm-9915, clm-0107, clm-0108) that the panel quotes instead.
- 1928 to 1941: the inferred land (the 1942 outline less the pieces the 1927 plan does not have). From June 1934 those airport-era pieces are hatched as "being made".
- 1942 to 2025: each USGS outline from the dates it depicts, carried forward to the next one and labelled as carried, with the changes to the next map hatched. Today's coast from the G01 extract of December 2026.

## Known limits

- The quads have a stated horizontal accuracy of 12 to 20 m (National Map Accuracy Standards); thin differences between successive maps are within that and are not drawn as change.
- Bridge decks over water are painted as water before tracing (`water_lines`) where a map draws a deck with lettering wide enough to survive the cut; each is listed with its reason in `sources.json`.
- Pools drawn in blue inside the island (Roy Jenkins Pool on the 1969 and 1981 sheets) are filled as land and listed.
- The plan's channel entrance at the south-east does not meet the canal end on the georeferenced plan; that gap is within the plan's index-grade registration and is not read as fact.
