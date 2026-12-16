# ADR-1202: Storm research method (gauges, flood model, demolitions, cost)

Date: 2026-12-16. Status: accepted. Author: Hattie the Historian (research bot).

## Scope

How the storms path measures water, models flooding, counts demolitions and estimates cost. Applies to research/datasets/storms/ and claims clm-1201 onward.

## Decisions

1. Water levels. Use NOAA CO-OPS verified 6-minute data. East Bay (8726674, 3.4 km away, operating since 2019) is the reference gauge for the island. Old Port Tampa (8726607) is the second. McKay Bay Entrance (8726667) closed in 2020 and is used only for older monthly extremes. Report every level with its datum (MHHW and NAVD88) and time in UTC plus local time.
2. Terms. Storm surge = observed minus predicted tide (residual). Storm tide = water level on a fixed datum. Inundation = water above ground. These follow NHC usage and are never swapped.
3. Flood model. A connected bathtub: water at a gauge level floods every 2 m cell below that level that is connected to open water (priority-flood). Ground from the USGS 3DEP 1 m DEM (lidar January 2025). Output is labeled modeled everywhere. It ignores timing, seawall failure points, drains, waves and the short peak. It is a picture of where water could reach, not a record of where it did.
4. Demolitions. Count parcels, not permits, using the HCPA permit history for every island parcel. Full demolition = a demolition permit whose description names the whole structure, plus "probable" for bare demolition permits with no detail. Pools, docks, interiors and partial demolitions are excluded. Storm attribution is an estimate: observed count minus the 2015-2023 annual rate times the elapsed years, with a range from the lowest and highest baseline years.
5. Cost. Measured floor = NFIP paid claims in census tract 54.01, which equals the island. Any figure beyond that is an estimate with the formula stated. Citywide figures are never presented as island figures.
6. Privacy. No owner names. Permit descriptions are not republished (some contain personal names); only a class and a storm flag are kept. Addresses are kept because they are already in the parcel baseline and are public property records.

## Alternatives rejected

- Using news depth figures as measurements: they are estimates and mix surge with depth.
- Using the City active-permit layer for demolitions: it drops finished permits.
- Using zip 33606 for NFIP: it includes much of South Tampa.

## Reversibility

All derived files are rebuilt by the scripts in research/tools/storms/. Changing a threshold or classifier means re-running them.
