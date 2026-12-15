# ADR-0002 Keep the app's scene axes

Date: 2026-12-15. Status: proposed, awaiting Seb's review in the PR.

- Original approach: The charter suggests a Z-up local coordinate system for 3D reference.
- New approach: Keep the existing app convention: origin longitude -82.458, latitude 27.922; x east, y up, z south, metres.
- Reason: The website already renders with this convention (Three.js style, Y-up). Two conventions would cause silent errors in reconstruction references.
- Evidence: Existing repo docs (DATA_MODEL.md, scene code).
- Trade-offs: Blender and GIS users work Z-up and must swap axes on import. Documented in GEOGRAPHIC_STANDARDS.md.
- Reversibility: Reversible with a fixed axis swap.
