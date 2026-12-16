# ADR-1201: Separate id block for parallel research branches

Date: 2026-12-16. Status: accepted. Author: Hattie the Historian (research bot).

## Original approach

ADR-0001: ids are issued in sequence (next number after the current maximum) and never renumbered.

## New approach

When two research branches are built at the same time from the same main, the second branch takes ids from a separate block: the current maximum plus 1,000, rounded to the next hundred plus one. The storms branch (research/storms) uses:

- src-1201 to src-1247
- clm-1201 to clm-1286
- evt-1201 to evt-1233
- ast-1201 to ast-1230
- plc-1201 to plc-1203
- org-1201 to org-1210
- cfl-1201 to cfl-1205

Main stood at src-0137, clm-0181, ast-0092, evt-0032, plc-0016, org-0016 and cfl-0032 when this branch was cut (commit 3f2a0aa). The parallel branch research/pre2016-village continues in the 01xx range, so the two cannot collide whichever merges first.

Decision files from this branch use ADR-12xx numbers so the filenames do not collide either.

## Reason

Two workers adding ids in sequence from the same base would issue the same ids, and ids must never be renumbered after they exist.

## Trade-offs

Gaps in the sequence (0182 to 1200 are reserved for ordinary growth). Ids no longer show creation order across branches. Nothing else changes: ids stay four or more digits and match the schemas.

## Reversibility

Fully reversible for future branches. Ids already issued stay as they are.
