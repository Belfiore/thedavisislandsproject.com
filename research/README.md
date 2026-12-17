# Davis Islands research foundation

This folder holds the evidence base behind The Davis Islands Project. It is research data, not website code. Nothing here is wired into the app. Seb decides what gets promoted.

Start with these files:

- [PROJECT_CHARTER.md](PROJECT_CHARTER.md): Seb's permanent research instructions (47 sections).
- [reports/next-assignment.md](reports/next-assignment.md), [reports/research-log.md](reports/research-log.md), [reports/gaps.md](reports/gaps.md), [reports/conflicts.md](reports/conflicts.md), [reports/acquisition-queue.md](reports/acquisition-queue.md), [reports/coverage-report.json](reports/coverage-report.json).
- [DATA_DICTIONARY.md](DATA_DICTIONARY.md): fields, ids, the eight evidence classes and how they map to the repo's confidence words.
- [GEOGRAPHIC_STANDARDS.md](GEOGRAPHIC_STANDARDS.md): coordinate systems, accuracy fields, shoreline rules.
- [decisions/](decisions/): consequential departures from the charter or the repo.

## Layout

| Path | What it holds |
| --- | --- |
| catalog/*.json | One sorted JSON array per record type: sources, claims, assets, places, buildings, events, people, organizations. |
| schemas/*.schema.json | JSON Schema (2020-12) for each catalog and for research GeoJSON properties. |
| geography/predevelopment/ | Traced outlines of the natural islands from the 1879 chart and the 1921 USGS quad, with uncertainty. |
| geography/reference/ | Modern PLSS sections from BLM CadNSDI, for orientation only. |
| geography/legal/ | Structured text of the 1924 contract boundary calls. |
| geography/manifests/ | How each geometry was made and how to redo or extend it. |
| tools/validate.py | Checks schemas, ids, references, dates and GeoJSON. |
| tools/export_deliveries.py | Converts claims to the RESEARCH.md delivery format and can stage them with scripts/stage.py. |
| timeline/catalog/, datasets/timeline/ | Timeline imagery: dated images and maps by period, snapshots, what stood where, build-out counts. Start with reports/handoff-timeline.md. |
| datasets/storms/ | Storm datasets: storm list, gauges, tracks, outages, modeled flood raster, demolitions, NFIP. See its README and ANIMATION_SPEC. |
| tools/storms/ | Scripts that build the storm datasets. |
| reports/storms-summary.md | Evidence summary for the storms path. |
| architecture/ | Village architecture topic package: sources, claims, assets, events, units and building states (bst-). See its README and ADR-3202. |
| datasets/architecture/ | Village outlines, lidar heights, HCPA characteristics and permits, Street View metadata, aerial index, units, change timeline. |
| tools/architecture/ | Scripts that build the architecture package. |
| reports/handoff-architecture.md | How the 3D scene should use the architecture data, period by period. |

## How this fits the existing repo

- The archive database (db/migrations/001_archive.sql) uses UUIDs. Research records use text ids (src-0001, plc-0001). They are provisional cross-source keys as RESEARCH.md allows. A UUID can be assigned at promotion and stored beside the text id. See decisions/ADR-0001.
- Every claim carries both the charter's evidence class and the repo's confidence word, so it can flow through scripts/stage.py unchanged.
- GeoJSON is WGS84, longitude first, like public/atlas.json. Scene work keeps the app's origin and axes (ADR-0002).
- Large rasters, scans and photographs stay out of Git. Their catalog entries hold the URL, repository id and, where we downloaded them, the SHA-256.

## Run the checks

```sh
python3 -m pip install jsonschema   # optional; schema checks are skipped without it
python3 research/tools/validate.py
python3 research/tools/export_deliveries.py --stage   # writes to ignored .local/
```
