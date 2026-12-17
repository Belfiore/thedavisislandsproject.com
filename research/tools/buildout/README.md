# tools/buildout

Scripts used for the lot-by-lot build-out (ADR-5201). They ran on the research box in /workspace/davis-islands/work/timeline/buildout2 and read large rasters that are not in Git (UF JP2 masters, the county 1938 mosaic export, FDOT MrSID files). Paths inside the scripts are box paths.

| Script | Job |
| --- | --- |
| refine2.py | Registers an aerial to the City street centerlines: renders a 7 m road template, matches it at every 3-way or larger intersection, fits a RANSAC homography in shrinking search windows, then reports RMS and leave-one-out error. |
| sift_init.py | Starting transform for a frame from SIFT matches to an already registered image (same flight or same era). |
| warp05.py | Warps registered images to a 0.5 m UTM 17N grid. |
| chips2.py | Makes chip sheets of parcels for visual reading. |
| feats.py | Texture, edge and bright or dark blob measures inside each parcel (shrunk 2 m). |
| fit.py | Logistic model per year from the visual readings, with leave-one-out agreement. |
| apply.py | Applies the model: built if score 0.75 or more, vacant if 0.25 or less, otherwise unclear. Visual readings override the model. |
| fdot_cov.py | Tests which FDOT frames show the island by matching them to the registered 1982 frame. |
| write_repo.py | Writes the catalog records and datasets. |

MrSID files were decoded with the free MrSID Decode SDK 10 (LizardTech/Extensis, rhel9 build, mrsiddecode), downloaded from https://www.lizardtech.com/developer. It is not committed.
