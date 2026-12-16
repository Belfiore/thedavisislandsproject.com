# Storms datasets (Davis Islands)

Built 2026-12-16 by Hattie the Historian (research bot), branch research/storms. Method: research/decisions/ADR-1202-storms-method.md. Scripts: research/tools/storms/.

Every file is either measured or recorded (gauges, tracks, outages, permits, NFIP) or modeled (flood-model). Modeled files say so in their names and metadata.

| File | What | Layer | Source |
| --- | --- | --- | --- |
| storm-history.csv | 23 storms 1921-2024 with closest approach, water levels and island effects | mixed (see columns) | HURDAT2, CO-OPS, cited news and reports |
| gauges/stations.csv | Gauges, location, datum offset MHHW minus NAVD88 | measured | CO-OPS mdapi |
| gauges/storm-peaks.csv | Max, min and residual per storm and gauge, 2022-2024 | measured (residual computed) | CO-OPS verified 6-min |
| gauges/water-levels-2024-helene-milton-hourly.csv | Hourly level, tide prediction and residual, 5 gauges | measured | CO-OPS |
| gauges/monthly-extremes-tampa-bay.csv | Monthly highest and lowest, full records | measured | CO-OPS |
| tracks/hurdat2-track-points.csv | Track points within 300 nm (full tracks for Helene and Milton), wind radii | best-track estimate | HURDAT2 |
| tracks/storm-tracks.geojson | Track lines, closest approach in properties | best-track estimate | HURDAT2 |
| outages/teco-hillsborough-psc-2024.csv | Tampa Electric accounts out in Hillsborough, Helene and Milton | recorded (county level) | Florida PSC |
| flood-model/flood-threshold-4m.png (+ .json, .pgw) | Lowest water level (tenths of a foot NAVD88) that floods each 4 m cell through connected water | modeled | USGS 3DEP 2025 lidar |
| flood-model/parcel-flood-estimates-helene.csv | Ground height and modeled depth per parcel at the two Helene gauge peaks | modeled | lidar + parcels |
| flood-model/flood-area-stats.json | Flooded acres and depth at each water level | modeled | lidar |
| demolitions/demolition-permits-davis-islands-2005-2026.csv | Every demolition-type permit, classified | recorded (class is interpretation) | HCPA permit history |
| demolitions/demolitions-by-year.csv | Parcels with full-demolition permits per year | recorded | HCPA |
| demolitions/post-helene-demolitions-by-parcel.csv | 185 parcels after Helene, first permit, rebuild permit date, roll status | recorded | HCPA |
| nfip/nfip-claims-by-event.csv | Claims and payments by event and block group | recorded | OpenFEMA |
| nfip/nfip-policies-in-force-2024-09-26.csv | Policies in force on the Helene date | recorded | OpenFEMA |

## Reading the flood raster

PNG grayscale, 8 bit. Value v: 0 = water, 255 = no data, otherwise the cell floods when the water level reaches v / 10 ft NAVD88. To draw water at level L ft NAVD88: shade cells where 0 < v <= L x 10. Depth at level L = L minus ground (ground is in the parcel CSV, not in the PNG). CRS EPSG:26917 (UTM 17N), 4 m cells, world file .pgw.

To convert a gauge reading in ft MHHW to NAVD88 at East Bay, add 0.86 ft.

## Limits

- Island boundary for NFIP = census tract 12057005401 (exactly the island).
- Power data is county level. No island outage data was found.
- Lidar was flown in January 2025, after the storms and after some demolitions. Fill and new slabs since then are not reflected.
- Demolition permits show intent, not completion dates.
- HCPA permit history begins in the 1990s; 2005 has one record, so the by-year file is reliable from 2006.

## Rights

All files derived from public-domain federal data or Florida public records. No owner names. Permit descriptions are not included.
