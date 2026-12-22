# Timeline Gap Research Batch (130xx)

This topic package answers Part B (questions B1 through B19) of `docs/prompts/island-timeline.md` (from branch `claude/funny-pasteur-4h9g0y`) against `origin/main` (`45e28bb`), and adds rights-cleared post-1960 photographs of Davis Islands.

## Contents
- `part-b-answers.md`: All 19 answers (B1 through B19) in the exact required Part B row format, plus the post-1960 photograph table.
- `part-b-answers.json`: Machine-readable JSON version of the 19 Part B answers.
- `catalog/sources.json`: 16 newly verified sources (`src-13001` through `src-13016`).
- `catalog/claims.json`: 13 newly verified claims (`clm-13001` through `clm-13013`).
- `catalog/events.json`: 4 newly dated events (`evt-13001` through `evt-13004`).
- `catalog/assets.json`: 19 newly cataloged link-only photographic assets (`ast-13001` through `ast-13019`).

## Major Findings
1. **Golf course closure and subdivision corrected (`cfl-1303`)**: Florida Supreme Court opinion *Burnham v. Davis Islands, Inc.*, 87 So. 2d 97 (Fla. 1956), proves the golf course operated through **31 December 1954** and the Byars-Thompson subdivision plat was recorded **29 April 1955**, correcting the secondary '1950' date in `evt-9510`.
2. **DICA incorporation vs. 1956 existence (`cfl-1301`)**: Florida Sunbiz Document #729677 confirms `DAVIS ISLANDS CIVIC ASSOCIATION, INC.` was incorporated **15 May 1974**, while *Burnham v. Davis Islands, Inc.* proves an earlier Davis Islands Civic Association already appeared as *amicus curiae* on **16 March 1956**.
3. **Outbound bridge NBI conflict (`cfl-1302`)**: FHWA National Bridge Inventory confirms Davis Island Bridge (`105605`) and ramps (`105625`, `105626`) were built in **1966**, while recording Plant Avenue Bridge Off Davis Island (`105606`) as Built **1927** with no reconstruction year entered.
4. **Primary 1926 newspapers on D. P. Davis (`cfl-9903`)**: *The Evening Star* (13 Oct 1926, p. 7) and *The Washington Times* (14 Oct 1926, p. 5) both place the loss on **Wednesday, 13 October 1926**, and directly conflict on cause ('Falls From Liner' vs. Commander Metcalf's wireless 'jumped through cabin port').
5. **Coliseum post-fire demolition**: A 1967 George Skip Gandy IV photograph at USF Digital Commons shows the Coliseum roof in mid-collapse during demolition, proving the structure did not burn completely to the ground in January 1967.
6. **USGS Hurricane Helene HWMs mechanically verified zero**: Live USGS STN API query for Event `346` (`2024 Helene`) returned 321 HWMs nationwide, 16 in Florida, and **0** in Hillsborough County or on Davis Islands.
7. **Post-1960 photographs**: Added 10 fully rights-cleared modern/federal photographs (2008 to 2024: 3 FEMA/DVIDS Public Domain Hurricane Milton Davis Islands photos + 7 Wikimedia Commons CC BY / CC BY-SA / CC0 photos), 1 cleared 1945 Burgert Brothers photo (`NoC-US`), and 8 link-only 1960s-1970s USF Gandy photos (rights unsettled per `cfl-4204`).
