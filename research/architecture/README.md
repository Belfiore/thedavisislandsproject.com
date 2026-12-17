# research/architecture

Topic package (ADR-0010 layout) for the architectural reconstruction of the Village. validate.py reads catalog/*.json here automatically.

- catalog/sources.json: src-3201 to src-3216 (City GIS layers, USGS lidar 2007 and 2025, county and UF aerials, FDOT APLUS, EarthExplorer, City Archives, USF blueprints, Florida Master Site File, City permits, contours, HCPA ParcelData).
- catalog/claims.json: clm-3201 to clm-3348.
- catalog/assets.json: ast-3201 to ast-3260.
- catalog/events.json: evt-3201 to evt-3231.
- catalog/commercial-units.json: unt-3201 to unt-3240.
- catalog/building-states.json: bst-3201 to bst-3265. New type, schema schemas/building-state.schema.json, rules in ADR-3202.

Never renumber. Datasets are in research/datasets/architecture/. The engineering handoff is reports/handoff-architecture.md.

Tools: research/tools/architecture/. The build scripts and the geometry and lidar scripts need the work venv at /workspace/davis-islands/work/architecture/venv (shapely, laspy, pyproj, numpy). validate.py runs with any Python that has jsonschema.
