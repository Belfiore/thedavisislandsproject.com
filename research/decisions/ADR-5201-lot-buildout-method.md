# ADR-5201: Lot-by-lot build-out from aerials (id block 52xx)

Date: 2026-12-16. Status: proposed (Seb to confirm by merging).

## Original approach
The timeline batch (ADR-4201) gave island-wide counts only from HCPA year built (survivors) and directory totals. The next-assignment plan was to pick 15 or more intersections by hand per frame and mark every parcel by eye.

## New approach
1. Registration: every image is fitted to the City street centerlines (src-3203). A 7 m road template is matched at each intersection with three or more arms, and a homography is fitted with RANSAC in shrinking windows (60 m to 6 m). The island is flat, so a homography is the right model for a vertical frame; a second-order polynomial was tested and was no better. Error is reported as RMS and as leave-one-out RMS.
2. Reading: today's HCPA parcels (src-0095) are the units. Inside each parcel, shrunk 2 m to absorb registration error, the script measures texture, edges and bright or dark blobs. A small logistic model per year is trained on parcels read by eye from chip sheets (random and targeted samples, all listed in lot-buildout-validation.csv). Scores of 0.75 or more are built, 0.25 or less vacant, the rest unclear. Readings by eye override the model.
3. Every status is an interpretation. Confidence is capped at medium for 1938 and for 1982 vacant calls. Unknowns stay unknown.
4. FDOT APLUS frames (MrSID) are decoded with the free MrSID Decode SDK, not committed, not uploaded to R2, and not displayed until FDOT reuse terms are confirmed.
5. New ids in the 52xx block: src-5201, ast-5201 to ast-5298, clm-5201 to clm-5215, evt-5201 to evt-5209, cfl-5201 to cfl-5203, A5201 and A5202. Next free: src-5202, ast-5299, clm-5216, evt-5210, cfl-5204, A5203.

## Reason
Hand-picking points and reading 2,000 parcels by eye for each year is slow and not repeatable. The template method found 15 to 53 control points per image with leave-one-out errors near 2 m, and the model makes the reading repeatable and testable.

## Evidence
datasets/timeline/georeference-control.csv; datasets/timeline/lot-buildout-validation.csv; leave-one-out agreement per year in clm-5201 to clm-5204.

## Trade-offs
The model is only as good as the visual sample. 1938 is weak (the county mosaic is soft and 1920s roofs look like tree shadows). Parcels are 2026 lines, so a 1950s house on a lot later split will count twice. Condo unit records have no footprint and are excluded.

## Reversibility
High. Files are additive. Scripts in tools/buildout rerun the whole chain.
