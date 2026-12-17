# datasets/timeline

Timeline imagery package (ADR-4201). Built by Hattie the Historian on 16 Dec 2026 with work/timeline scripts kept on the box.

| File | What it is |
| --- | --- |
| snapshots.csv | Dated time steps from 1879 to today with readiness and best sources. snap-1976, snap-1984 and snap-1995 are now counted. |
| snapshot-features.csv | What each source shows at each snapshot. Observations only. |
| imagery-by-period.csv | Every known image or map by period, with rights and display class. |
| directory-structure-counts.csv | Directory counts 1931-1961 (Kite-Powell, from Tampa city directories) beside HCPA survivor counts. |
| area-buildout-hcpa-yearbuilt.csv | Surviving buildings by decade in six bands. Estimate; survivorship bias. |
| sanborn-1931-davis-islands-sheets.csv | Coverage and named buildings of each 1931 Sanborn sheet. |
| ufdc-hillsborough-volumes.csv | Which UF aerial volumes show the island. |
| lot-buildout.csv | Every parcel built, vacant or unclear in 1938-39, 1957, 1965, 1976, 1982, 1984 and 1995, with confidence, model score, method, source asset and joins to bld- and unt- (ADR-5201). The 1976, 1984 and 1995 column groups (added 17 Dec 2026, 72xx) sit at the end of each row, after notes, so the original column order is unchanged. Read columns by name. |
| lot-buildout-summary.csv | Build-out by band and year, with min and max built share. |
| lot-buildout-validation.csv | Parcels read by eye and used to train and check the model. 72xx added 526 readings for 1976, 1984 and 1995 and 145 for the 1938-39 north-half review (sample n38). |
| lot-buildout-hcpa-mismatches.csv | Parcels read as vacant although HCPA gives an earlier year built (cfl-5203). |
| georeference-control.csv | Registration method, control points and error per image; homographies in timeline/georef/. |
| fdot-aplus-frames.csv | The 98 pre-2000 FDOT frames (ast-5201 to ast-5298): flight date, coverage, local path, rights. |
| geometry/ | 2026 HCPA parcel polygons (2,126) and street centerlines (410) in WGS 84, for drawing lot-buildout.csv on a map. 2026 boundaries only, a container for per-year status, never historical footprints. See geometry/README.md. |
| previews/ | Small JPEG previews of public-domain federal images. Full crops: R2 timeline/derived/, listed in storage/r2-manifest.json. |

Read reports/handoff-timeline.md before building anything from these files.
