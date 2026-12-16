# ADR-3201: Id block 3201 for the Village architecture branch

Date: 2026-12-16. Status: accepted. Author: Hattie the Historian (research bot).

## Original approach

ADR-0001 issues ids in sequence. ADR-1201 and ADR-0010 gave parallel branches their own blocks (12xx for storms, 22xx for the D. P. Davis sales).

## New approach

The architecture branch (research/village-architecture, cut from main at c7f599f) takes every new id from 3201 up, for every record type:

- src-3201 to src-3216
- clm-3201 onward, ast-3201 onward, evt-3201 onward, unt-3201 onward
- bst-3201 onward (the new building-state type, ADR-3202)
- cfl-3201 onward in reports/conflicts.md
- Acquisition items A3201 onward. Decision files ADR-3201 to ADR-3203.

New records live in the topic package research/architecture/catalog/ (the ADR-0010 layout), so the shared catalog arrays are not edited except for one change: unit_ref is filled on 40 existing occupancy records (see ADR-3203).

Exact last ids are listed in research/architecture/README.md.

## Reason

Ids must never collide or be renumbered. Other branches may be open at the same time.

## Trade-offs

Larger gaps in the id sequence. Readers look in two catalog folders. Both are already true after ADR-1201 and ADR-0010.

## Reversibility

Reversible for future branches. Ids issued here stay as they are.
