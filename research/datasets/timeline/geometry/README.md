# datasets/timeline/geometry

Whole-island parcel and road geometry for the build-out map. Built by Hattie the Historian on 17 Dec 2026 from files kept on the box (work/timeline/buildout/parcels-utm.geojson and roads-utm.geojson).

| File | What it is | Features |
| --- | --- | --- |
| parcels-2026-wgs84.geojson | Every Hillsborough County Property Appraiser parcel on Davis Islands, as the layer stood when fetched on 2026-12-15. 2,122 Polygon and 4 MultiPolygon features. | 2,126 |
| roads-2026-wgs84.geojson | Street centerline segments from the box roads file, as context lines for the map. | 410 |

## Coordinate system

- Both files were EPSG:32617 (WGS 84 / UTM zone 17N). They were reprojected to EPSG:4326 (WGS 84, longitude then latitude) with pyproj and shapely. Coordinates are rounded to 7 decimals (about 1 cm). No geometry became invalid through rounding.
- The files are plain RFC 7946 GeoJSON with no `crs` member, which means WGS 84.

## Parcels: properties

| Property | Source field | Notes |
| --- | --- | --- |
| parcel_id | FOLIO | String, 10 characters. Join key. |
| site_address | SITE_ADDR | As recorded. Null for 25 parcels. "0" for 8 parcels, kept as recorded. |
| subdivision | SUB | HCPA subdivision code. Null for 23 parcels. |
| hcpa_year_built | ACT | Assessor actual year built. Null when ACT was 0 (196 parcels). An assessor value, not a verified construction date. |

LEGAL1, LEGAL2, tBLDGS and tUNITS were dropped. No owner names are in the layer or the file.

## Join key

`parcel_id` = `parcel_id` in datasets/timeline/lot-buildout.csv = HCPA FOLIO (src-0095) = `hcpa_folio` in catalog/buildings.json.

Join check on 17 Dec 2026: all 2,126 parcel_id values in lot-buildout.csv have exactly one polygon. No parcel_id is missing, duplicated or extra. site_address and hcpa_year_built agree with lot-buildout.csv for every row.

The 140 parcels marked `condo_unit_no_geometry` in lot-buildout.csv do have polygons in this file. As the name says, they are condominium unit records, and the handoff says to skip them when drawing and read the parent parcel instead.

## Sources and rights

- Parcels: Hillsborough County Property Appraiser parcel layer (HC_Parcels FeatureServer 0), Davis Islands extract, fetched 2026-12-15. Source record src-0095. Public record.
- Roads: the box file roads-utm.geojson carries the schema of the City of Tampa GIS street centerlines (BaseMaps/RoadsCenterlineInfo), and it contains all 42 Village segments of the Village extract recorded as src-3203 with identical geometry. The build-out registration scripts describe it as the City street centerlines (ADR-5201). The download query and fetch date of this wider 410-segment file were not recorded in the files checked, so its exact origin and date are to confirm. City of Tampa public GIS data; attribution kept (as recorded for src-3203).
- The roads file is not clipped to the island. 136 of the 410 segments lie wholly outside the island parcel area (more than about 30 m from any parcel) (for example Harbour Island, Bayshore Blvd and the Davis Islands bridge approaches). Filter by extent when drawing if only the island is wanted.

## Rule for use

These are 2026 parcel boundaries, used only as a container for per-year status. Never draw them as historical building footprints. A parcel that is built in 1957 shows no 1957 footprint shape, because there is none yet. Never place today's building footprint in 1938, 1957, 1965 or 1982. The legend must say that today's parcel lines are used for all years (reports/handoff-timeline.md, "Year slider of built lots", items 4 and 6; ADR-3202).

Road centerlines are also today's lines. They are not evidence of where streets ran in earlier years.
