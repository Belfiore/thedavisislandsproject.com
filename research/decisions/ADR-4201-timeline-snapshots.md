# ADR-4201: Timeline imagery package and snapshot model (id block 42xx)

Date: 2026-12-16. Status: proposed (Seb to confirm by merging).

## Original approach
The charter (sections 10, 26 and 40) asks for period layers. Earlier batches built topic packages (auction, storms, architecture) and building states by period for the Village only (ADR-3202). There was no island-wide list of which dated images exist, and no rule for which date a layer represents.

## New approach
1. New package research/timeline/ with catalog files in the 42xx id block (src-4201 to src-4222, ast-4201 to ast-4277, clm-4201 to clm-4252, evt-4201 to evt-4208, bld-4201 to bld-4203). Next free numbers: src-4223, ast-4278, clm-4253, evt-4209, bld-4204.
2. Island-wide snapshots (datasets/timeline/snapshots.csv): each snapshot is tied to a dated observation (an aerial, a survey, a Sanborn edition), not to a decade. Decade bins where we hold no observation are named as gaps (snap-1960s, snap-1970s) and marked low evidence.
3. snapshot-features.csv records only what a source shows at that snapshot. Nothing carries forward or back automatically. A builder may interpolate between snapshots, but must show it as interpolation.
4. Derived image crops are kept on the box until R2 has an endpoint (storage/timeline-derived-pending-r2.json). Small previews (under 300 KB each, public-domain federal images) are committed in datasets/timeline/previews/.
5. A new dataset type, directory-structure-counts.csv, puts secondary directory counts beside HCPA survivor counts so the loss of buildings over time can be estimated.

## Reason
The site's timeline must answer "what stood here in year X". That needs dated observations and an honest record of years with none.

## Evidence
UF METS frame lists, USGS imprints, HCPLC records, Sanborn 1931, Kite-Powell's directory counts.

## Trade-offs
Snapshots are uneven in time (dense 1924-1959, thin 1960-1999). The UI will look patchy until the FDOT and EarthExplorer frames are read.

## Reversibility
High. Files are additive and self-contained. Ids are permanent.
