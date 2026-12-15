# Geographic standards

- Exchange: GeoJSON (RFC 7946), EPSG:4326, longitude then latitude, six decimals.
- Measurement: EPSG:3087 (Florida GDL Albers, metres). Every area states its CRS. EPSG:2882 (Florida West, US feet) for matching plats.
- Historic sources: record the source CRS and datum. USGS DS 727 T-sheets arrive rectified to EPSG:3087 with about 8 m stated error. USGS 1921 quad is NAD27 polyconic. Our NAD27 to WGS84 step used pyproj's default transform (about 20 m); install NADCON grids for better.
- Every historical geometry carries: source_refs, depicted_start, depicted_end_exclusive, positional_uncertainty_m, shoreline_definition, evidence_class, confidence, method. Uncertainty is total: map accuracy plus rectification plus tracing.
- Shorelines: say which line is drawn (chart high-water line, marsh edge, bulkhead, plat line). If not known, say so. Never present a chart trace as a survey.
- Mixed land and water: Davis Islands is made land. Keep natural islands, spoil land, fill stages and bulkheads as separate layers with dates.
- Legal descriptions: keep the original calls as text. Draw them only after the section corners in water are rebuilt from original GLO survey records.
- Scene: keep the app convention, origin [-82.458, 27.922], x east, y up, z south (ADR-0002).
- Large rasters stay out of Git (.gitignore already excludes *.tif). Store the URL and SHA-256.
