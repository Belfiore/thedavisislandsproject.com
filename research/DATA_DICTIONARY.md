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
