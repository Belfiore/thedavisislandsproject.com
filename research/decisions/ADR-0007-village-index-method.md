# ADR-0007: Village storefront index method (parcels, state license records, observed intervals)

Date: 2026-12-15. Status: accepted by the research director; open to Seb's review.

## Original approach
ADR-0004 set up commercial units, businesses and occupancies, with occupancies tied to a building. Only the Bay Isle Building existed as a Village building record.

## New approach
1. Buildings come from the HCPA parcel baseline (research/datasets/parcels/). One bld- record per Village commercial parcel (bld-0018 to bld-0034) plus bld-0035 Merry Makers Club. Assessor actual year built is stored as an estimate claim, never as a construction date. Addresses with no parcel of their own (214, 216, 220, 221-241 odd, 236) are assigned to the parcel that holds them. That assignment is an interpretation and is said so in notes.
2. Florida DBPR food service inspection files (public, July 2016 onward) are the backbone for food and drink businesses. Each occupancy stores the first and last inspection dates as observations, classed verified_primary_fact. The first 2016 date is the floor of the public files, not an opening date.
3. Reported openings and closings (news, business sites, posts) are kept separately as claims and as reported_opening and reported_closing fields on the occupancy. They are never merged into observed dates.
4. Social posts are sources with URL, handle and date. Check-ins bound dates; they do not prove an opening.
5. Two derived exports are rebuilt from the catalogs: archive/village-occupancy-timeline.csv (by time) and archive/village-by-building.csv (by building). A photo coverage list (archive/village-photo-coverage.csv) shows which businesses still need a photo.
6. Street View is used as metadata only (pano id, capture month, signage noted). No imagery is committed.

## Reason
Seb asked for two views: what was on the island in a given year, and what each building held over time. Parcels give stable building ids. State inspection files give dated, primary evidence for 2016 to now with no cost.

## Trade-offs
Before 2016 the index depends on photos, news and posts, so coverage is thin and uneven. Parcel-based buildings are not footprints; a parcel may hold several storefronts.

## Reversibility
High. The exports are derived; the build is repeatable from the catalogs.

## Amendment 2026-12-16: row evidence class

Original approach: a timeline row took the strongest class among its presence observations.
New approach: the row carries the class of the evidence behind its start and its end, and its evidence_class is the weaker of the two.
Reason: a row is read as 'this business was here from X to Y'. A strong recent inspection should not make a weak opening date look verified. Example: Davis Islands Pharmacy showed verified_primary_fact while its 1949 opening rests on a corroborated claim in conflict cfl-0022.
Evidence: build output 2026-12-16; pharmacy now corroborated_fact, Thai Island unverified_assertion.
Trade-offs: rows look weaker overall. Observation-level classes are unchanged, so nothing is lost.
Reversibility: High. One function in the build.
