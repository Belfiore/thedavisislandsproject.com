# Data dictionary

## Ids

Prefixes follow the charter: src (source), clm (claim), ast (asset), plc (place), bld (building or structure, bridges included), par (parcel), unt (unit), biz (business), occ (occupancy), evt (event), per (person), org (organization), dev (present-day development), rec (reconstruction element). This batch adds cfl (conflict) for the conflict register and geo-legal for legal descriptions. Ids are four or more digits, never reused and never renumbered. A retired record stays in its catalog with a note.

## Dates

ISO 8601: YYYY, YYYY-MM or YYYY-MM-DD. Start is inclusive. End is exclusive, as in RESEARCH.md. A partial end date means the first day of that period, so "start 1912, end 1922" covers 1912 through 1921. Precision uses the repo words: day, month, year, decade, range, approximate, unknown. Unknown precision has no bounds.

## Evidence class and confidence

Each claim has the charter's evidence class and the repo confidence word. The mapping is fixed:

| Evidence class (charter) | Repo confidence | Use when |
| --- | --- | --- |
| verified_primary_fact | verified | A primary record examined by us says it directly. |
| corroborated_fact | supported | Two or more independent sources agree. Dependence is noted. |
| interpretation | inferred | Our reasoned reading of evidence. |
| estimate | approximate | A measurement or calculation with stated uncertainty. |
| community_recollection | recollection | Memory or tradition. |
| unverified_assertion | unverified | A source states it but we have not checked it against primary evidence. Most secondary-history facts sit here for now. |
| speculation | unverified | A possibility only. Flag in notes. |
| unknown | unknown | Not known. |

A claim from a court opinion is verified_primary_fact only for what the record says (the contract terms, the court's statement of facts). Party pleadings quoted in an opinion are unverified_assertion.

## Source fields

tier: A primary record or official map, B scholarly or official secondary, C popular secondary, D unsourced. access_status: identified, examined, partial, inaccessible, verified. rights: always filled; "Cite and link only" means no text or image copy in the repo.

## Asset rights_status

public_domain, public_domain_candidate (likely but confirm), in_copyright_until_YYYY-MM-DD, unknown. Assets are linked, not copied, unless already in public/archive.

## Commercial records (added 2026-12-15, batch 2)

Three linked catalogs, kept separate as the charter asks (section 18 and 20):

- catalog/commercial-units.json (unt-): a rentable space in a building. building_ref, label, floor, addresses (each with as_of and source_ref), unit_count, boundaries_known. When a source gives only a count (for example "six commercial units"), one record holds the count with boundaries_known false. Split it into one record per unit only when a plan, Sanborn sheet or directory shows the layout. Never invent unit numbers.
- catalog/businesses.json (biz-): the enterprise itself. name, alternate_names, category, organization_ref, first_observed, last_observed.
- catalog/occupancies.json (occ-): a business in a building (and unit when known). observations is a list of dated sightings, each with source_ref, asset_ref and basis (sign, caption, directory line, advertisement). first_observed and last_observed come from the observations. earliest_possible_start and latest_possible_end are hard limits from other facts (for example the building's completion). An occupancy does not assert continuous operation between observations, and gaps are not vacancies.

Query pattern for "what was here in year Y": occupancies where first_observed <= Y <= last_observed are definite for Y; those where earliest_possible_start <= Y <= latest_possible_end but outside the observed span are possible only.

## Plan geography

geography/plans/ holds planned or advertised layouts (not built conditions). Each feature carries depiction_type. Keep planned and built layers separate.


## Village index exports (added 2026-12-15, batch 3)

Two ways to read the same occupancy records. Both are rebuilt from catalog/occupancies.json, businesses.json and buildings.json; edit the catalogs, not the CSVs.

1. By time: archive/village-occupancy-timeline.csv. One row per occupancy, sorted by start. Answers "what was on the island in a given year, and where". Filter rows where start <= year and (end >= year or end is blank).
2. By building: archive/village-by-building.csv. Rows grouped by building, then by start. Answers "what was in this building over time, and how long each lasted". Buildings with no known occupant still get one row.

Columns:
- occ_id, business_id, building_id: catalog ids.
- address: the address most often recorded for that occupancy. unit: suite or window when known.
- start: reported opening if a source gives one, else first observation. start_type says which.
- end: reported closing if a source gives one, else last observation. Blank when the business was observed in or after June 2026 (end_type "open_as_of_2026-12"). end_type "assessor DBA only" means only the undated HCPA DBA field names it.
- first_observed, last_observed: dated evidence only. Presence between observations is not verified, and a gap is not a closure.
- precision, evidence_class: from the occupancy record (best presence evidence).
- observed_span_years (by-building file): end year minus start year; a rough length, not a measured tenure.
- photo_assets: ast- ids of catalogued photos. source_ids: src- ids.

DBPR note: the public inspection files start in July 2016. A first DBPR date in mid-2016 is the floor of the files, not an opening date.

archive/village-photo-coverage.csv lists every business and whether a dated photo is catalogued. "NO PHOTO FOUND" rows are the community call-out list.

## Parcel baseline (datasets/parcels/)

hcpa-parcels-davis-islands-2026-12-15.csv. Source: HCPA parcels layer, retrieved 2026-12-15. Selection: parcel centroid inside the City of Tampa Davis Islands neighborhood polygon. Fields: folio, pin, site_addr, site_zip, dor_code, dor_class, land_use_group, year_built_act (assessor actual year built), effective_year_eff (assessor effective year, reflects remodeling or condition), heated_area_sqft, buildings, stories, units, acreage, nbhc, dba_nonresidential (blank for residential classes 00-09), centroid_lon, centroid_lat (WGS84), selection. Owner names are excluded on purpose. Year built is an assessor value: class it as an estimate, never as a verified construction date.

## Street View index (datasets/streetview/)

pano_id, capture_month (Google metadata), lat, lon, query, signage_noted, rights. Imagery is Google's and is never committed.

## Social media sources

X posts are sources with the post URL, handle (creator) and post date (date_published). Business accounts and public posts only. Check-ins bound dates; they do not prove openings.

### Village exports: evidence columns (amended 2026-12-16)

- start_evidence_class: class of the evidence behind the start date. If start_type is reported_opening, the class of that opening claim; otherwise the class of the first presence observation.
- end_evidence_class: class of the evidence behind the end date. If end_type is reported_closing, the class of that closing claim; otherwise the class of the last presence observation (also used for rows still open).
- evidence_class: the weaker of start_evidence_class and end_evidence_class, by the order verified_primary_fact, corroborated_fact, interpretation, estimate, unverified_assertion, community_recollection, speculation, unknown. It is not the strongest observation in the list. Each observation keeps its own class in catalog/occupancies.json.
- village-photo-coverage.csv adds photo_kinds (archival, streetview, article), earliest_photo_date and a status of 'dated archival or Street View photo', 'linked article or business-site image only (copyright publisher)' or 'NO PHOTO FOUND: ask community'.
- Street View pano index signage_noted: text read from the panorama, 'reviewed ... no business name legible', or 'not reviewed for signage'.
- A business can have more than one occupancy when evidence puts it in more than one building (Davis Island Cleaners).

## Streetscape rows (ADR-6201)

Present-day CSV rows in datasets/streetscape/, each with its own row id: adj- (building pair), sgn- (sign), tre- (tree), lgt- (street light), clr- (colours and materials of a building), fur- (street surface or furniture item). Common columns: streetview_pano, heading, image_date (capture month), evidence_class, source_refs, period (always "P5 present day"). Station is metres along the E Davis Blvd centreline; offset is metres from it, positive east. Full column notes: datasets/streetscape/README.md.
