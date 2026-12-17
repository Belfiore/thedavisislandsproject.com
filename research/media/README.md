# Village media package (batch 92xx)

Topic catalog for the Village photo pass of 17 Dec 2026 (ADR-0010 pattern, ADR-9201).

- catalog/sources.json: src-9201 to src-9205
- catalog/assets.json: ast-9201 to ast-9228. Each carries building_refs, occupancy_refs and media_role
  so the media index can place it.
- catalog/claims.json: clm-9201 to clm-9206

Output: datasets/village-media/. Builder: tools/media/build_village_media_index.py.
