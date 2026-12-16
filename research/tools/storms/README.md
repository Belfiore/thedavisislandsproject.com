# Storm processing scripts

Run with Python 3 and numpy, tifffile, pyproj, imagecodecs (the box venv was /workspace/davis-islands/.venv-storms). Paths in the scripts point to the research bot's work folder (/workspace/davis-islands/work/storms), which holds raw downloads not kept in Git.

| Script | Does |
| --- | --- |
| dem_process.py | Reads USGS 3DEP 1 m tiles x35y309 and x35y310, converts to feet NAVD88, resamples to 2 m, computes the priority-flood threshold raster |
| dem_analyze.py | Per-parcel ground and modeled depth at gauge peaks; area statistics; writes the 4 m PNG |
| hcpa_fetch2.py | Fetches HCPA ParcelData for each parcel, drops owner, mailing, sales and street-view fields before saving |
| build1.py | Station table, hourly series, storm peaks, monthly extremes, East Bay threshold timing |
| build2.py | HURDAT2 tracks and closest approach, PSC outage table, flood-model copies, NFIP aggregates |
| build3.py, build4.py | Demolition permit classifier and demolition datasets |

Raw inputs fetched 2026-12-16 (America/New_York):

- CO-OPS: https://api.tidesandcurrents.noaa.gov/api/prod/datagetter (product water_level and predictions, interval 6 min, datums MHHW and NAVD, units english, time_zone gmt; product monthly_mean)
- CO-OPS metadata: https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations/{id}/datums.json and floodlevels.json
- HURDAT2: https://www.nhc.noaa.gov/data/hurdat/hurdat2-1851-2025-092326.txt
- USGS STN: https://api.waterdata.usgs.gov/stnservices/events/{id}/hwms/
- OpenFEMA: https://www.fema.gov/api/open/v3/NfipClaims and NfipPolicies, filtered by censusGeoid or censusTract
- PSC: https://www.floridapsc.com/pscfiles/HurricaneReport/Helene_*.pdf and Milton_*.pdf
- HCPA: https://gis.hcpafl.org/CommonServices/property/search/ParcelData?pin={STRAP}
- DEM: USGS 3DEP 1 m project FL_HillsboroughPinellas_B24 (two tiles, about 0.5 GB, not in Git)
