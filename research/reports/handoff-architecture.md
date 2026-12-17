# Handoff: architecture data for the 3D street

For the engineer building the East Davis scene. Read research/architecture/README.md and research/datasets/architecture/README.md with this.

## The rule

A building's look today must never be carried back to an earlier date. Pick a building's appearance from research/architecture/catalog/building-states.json by date: use the state whose valid_from and valid_to (exclusive) contain the scene year. If no state covers the year, or an attribute says "unknown", draw it as unknown or simplified. Do not copy the attribute from a later state. See ADR-3202.

Periods: P1 1926-1941, P2 1946-1969, P3 1970-1999, P4 2000 to 26 Sep 2024 (before Helene), P5 after Helene to 2026. research/archive/village-reconstruction-readiness.csv gives one row per building and period with a separate value and confidence for footprint, height, roof, facade, signage and entrances.

## Measured versus estimated

| Data | File | What it is |
| --- | --- | --- |
| Outline | village-footprints-city-2026.geojson | City of Tampa layer, current only. Probably drawn from the assessor sketch and includes canopies. Not surveyed |
| Height | village-lidar-heights.csv, epoch 2025 | Lidar estimate, about 0.3 to 0.5 m error. edge_band_p50_m is the parapet or eave, roof_p50_m the main roof, roof_p98_m the tallest element (tower, ridge or equipment). Heights are above local ground |
| Height 2007 | same file, epoch 2007 | Low confidence; disagrees with 2025 (cfl-3203). Use only for 2007, if at all |
| Storeys | HCPA characteristics plus lidar | Corroborated for 17 of 18 buildings. 302 is one storey under a tall canopy |
| Roof form | roof_form_interpretation | A heuristic from the point spread, not a reading of the roof |
| Frontage | village-units-frontage.csv | Estimate from address points along the street centerline |
| Wall and roof materials | hcpa-building-characteristics CSV | Assessor codes for the present building only (unverified_assertion). Not for earlier periods |
| Doors, signs, colours | none | Unknown. Not read from any image yet |

## Coordinates

All GeoJSON is WGS84, longitude first. The scene keeps the app origin and axes from ADR-0002 (origin -82.458, 27.922). Metrics in village-building-metrics.csv are computed in UTM 17N (EPSG 26917). Lidar z is NAVD88; the 2025 tiles are in EPSG 6443 (US feet), converted to metres.

## Image rights

- Street View: reference only. Google's terms forbid reuse as textures or derived imagery. The metadata file gives pano ids and dates only.
- 1938-39 USDA aerial crop: public domain, committed (aerials/1938-39-village-usda-mosaic-crop.png).
- County orthos 2013-2023: reuse terms not stated. Do not ship them as textures until the county confirms (A3208).
- Burgert photographs: public domain per HCPLC for the items already catalogued.

## What changes over time (the timeline)

village-building-change-timeline.csv lists dated changes per building with evidence class: assessor year built, permits grouped by type (roof, facade, change of use, storm repair, demolition), aerial and lidar observations, and the Coliseum fire (26 Jan 1967) and demolition (1967). Permit dates are issue dates, not completion dates.

## Open questions that affect the model

- cfl-3201: is 236 in the Bay Isle Building or in 234?
- 234: assessor says two storeys; the 2025 roof is a single level at about 6.4 m.
- 219-245: the storefronts and canopy before 2008 are unknown. The 2007-11 Street View panoramas may show them.
- 340: condo address points suggest the lot will be redeveloped.
