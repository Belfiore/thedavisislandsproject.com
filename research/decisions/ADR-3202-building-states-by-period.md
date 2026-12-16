# ADR-3202: Record building appearance as dated states, never carried back

Date: 2026-12-16. Status: proposed (needs Seb's review). Author: Hattie the Historian (research bot).

## Original approach

Building records (bld-) held one set of attributes: the assessor year built, current area, stories and a centroid. Nothing said which date a value belonged to. A 3D scene could read the 2026 outline and the 2026 assessor stories and draw them in 1926 without anyone noticing.

## New approach

Seb's rule (16 Dec 2026): a building's look today can never be carried back to an earlier date.

1. New record type building-state (bst-), schema schemas/building-state.schema.json, stored in research/architecture/catalog/building-states.json.
2. Each state has building_ref, period_code, valid_from, valid_to (exclusive), validity_basis, observed_first and observed_last, existence, attributes and a carry_rule.
3. Each attribute (footprint, height_m, storeys, roof_form, roof_cover, exterior_wall, facade, signage, entrances and so on) carries its own value, evidence_class, confidence, source_refs, and where useful asset_refs, method and the date it was observed.
4. validity is not observation. valid_from stays null when the start of a state is unknown, even if we have a photo from later. observed_first and observed_last record when evidence actually saw the state.
5. Where no evidence exists for a period, the attribute value is "unknown". It is never copied from a later state.
6. Five standard periods for readiness: P1 1926-1941, P2 1946-1969, P3 1970-1999, P4 2000 to Sep 2024 (before Helene), P5 Oct 2024 to 2026. A state can be shorter than its period (for example the 1938-39 aerial observation).
7. archive/village-reconstruction-readiness.csv gives one row per building and period with separate values and confidences for footprint, height, roof, facade, signage, entrances and photo coverage, plus a readiness level (R0 to R4, charter section 19). No single score hides missing facade evidence.
8. A permit that changes the exterior (canopy, storefront, roof structure, addition) closes the earlier state at the permit issue date and opens a new one. Issue date is marked as an issue date, not a completion date.

## Reason

Charter sections 18 and 19 require separate historical states and independent confidence per attribute. Seb asked for this explicitly. The 3D street scene needs to know which values it may use for which year.

## Evidence

The Village shows why: 17 of 18 present buildings did not exist in the 1938-39 aerial; the 219-245 strip had its canopy and storefronts replaced in 2008; 302 and 311 replaced earlier service stations; 2025 storm repairs changed several buildings again.

## Trade-offs

More records (65 states for 18 buildings) and many "unknown" values. That is honest but makes the readiness file look thin before 2000. Downstream code has to pick a state by date instead of reading one attribute.

## Reversibility

Additive. Existing bld- records are unchanged. States can be merged back into a single record later if Seb prefers, at the cost of losing dates.
