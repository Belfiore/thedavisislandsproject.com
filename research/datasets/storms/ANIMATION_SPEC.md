# Helene and Milton animation: data layers and what is real

For Seb and Codex. Written 2026-12-16. This is a research recommendation, not code.

Seb's idea: watch the storm cross, the island go dark, water rise, houses flood, then the demolitions. Every layer below says whether it is measured, recorded or modeled. The site should show that label on screen.

## Clock

Run on UTC internally and display Eastern time (EDT in Sep and Oct 2024). Suggested window for Helene: 2024-09-25 12:00 EDT to 2024-09-28 12:00 EDT, then a jump to the demolition timeline (2024-09-26 to 2026-12-16). Milton: 2024-10-08 12:00 EDT to 2024-10-11 12:00 EDT.

## Layers

| Layer | File | Status | How to drive it |
| --- | --- | --- | --- |
| Storm center and wind field | tracks/hurdat2-track-points.csv, storm-tracks.geojson | best-track estimate (NHC) | Interpolate between 6-hour points. Draw 34, 50 and 64 kt radii by quadrant (nautical miles). Helene passed about 107 nm west; Milton about 22 nm south and east. |
| Water level | gauges/water-levels-2024-helene-milton-hourly.csv (hourly); 6-minute data on request from CO-OPS | measured | Use East Bay (8726674) as the island water level. Convert to NAVD88 (already a column). |
| Water on the island | flood-model/flood-threshold-4m.png | modeled | At each frame, shade cells with 0 < value <= water level x 10. Helene at East Bay (measured) against modeled share of island land under water: 5 ft NAVD88 at 20:12 EDT 26 Sep (5%), 6 ft at 21:30 (42%), 7 ft at 22:36 (82%), peak 8.05 ft at 00:42 EDT 27 Sep (97%), back below 6 ft at 03:00 and below 5 ft at 04:42. Label: "Modeled from tide gauge and 2025 lidar. Real water entered through low seawalls and drains and drained more slowly." |
| Parcels flooding | flood-model/parcel-flood-estimates-helene.csv | modeled | Color a parcel when water level passes its ground_ft_median. Depth = level minus ground. |
| Lights going out | outages/teco-hillsborough-psc-2024.csv | recorded, county level only | Use the Hillsborough share out to dim the scene. Helene: no report between 20:58 EDT 26 Sep and 05:57 EDT 27 Sep; the real island blackout was likely total once water reached equipment, but there is no island record. Recommend: show darkness on the island as "likely" during flooding, and the county curve as measured in a side chart. Milton: county peaked at 75.6% out at 14:45 EDT 10 Oct. |
| Milton negative surge | gauges/...hourly.csv | measured | Show the shoreline pulling back: East Bay fell to -4.78 ft NAVD88 at 22:12 EDT 9 Oct. The flood raster can show exposed bay bottom only where lidar has bathymetry (it mostly does not); use a simple shoreline offset or a caption instead. |
| Evacuation and closures | events evt-1224, evt-1226, evt-1227 | recorded | Text cards at the order times. |
| Airport and hospital | claims on plc-1201, bld-0009 | recorded | Airfield under up to 4 ft (HCAA, AIN); TGH AquaFence ring stayed dry (FEMA, hospital account). |
| Demolitions | demolitions/post-helene-demolitions-by-parcel.csv | recorded (permit issue date) | Fade each house out on first_demolition_issue_date; show a new outline on first_new_construction_permit_date if present. Note: permit dates are not demolition dates. About 60 of the 185 would be expected without the storm. |

## Do not

- Do not show 5-8 ft of water over the whole island. Typical modeled depth was 1-3 ft above ground (cfl-1201).
- Do not call Milton a surge flood on Davis Islands. It was wind, rain and water pulled out of the bay.
- Do not show photos without checking rights in research/catalog/assets.json (all storm photos are link-only).

## Missing data that would improve it

Island high-water marks; Tampa Electric feeder or island outage times; City substantial-damage list by address; dated aerials after the storm (HCPA 2025 imagery) to confirm demolitions. See acquisition queue A20 to A26.
