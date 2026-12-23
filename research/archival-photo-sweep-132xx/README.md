# Archival photo sweep, batch 132xx

Overnight sweep of 23 December 2026 for archival photographs of Davis Islands landmarks: the Coliseum, the Country Club and golf course, the Village and East Davis Boulevard, the pool, Peter O. Knight Airport, the yacht basin, hotels and apartments, early houses, bridges, beaches and parks. It also covers the two Old Tampa Photos pages Seb named: the 1924 sales brochure and the Davis Islands index.

## Files

- catalog/sources.json: src-13201 to src-13209.
- catalog/assets.json: 573 link-only assets, ast-13201 to ast-13773.
- catalog/claims.json: clm-13201 to clm-13203.
- photo-gap-audit.md: cleared photographs per landmark before and after.
- brochure-pages.md and brochure-pages.json: all 22 gallery images of the brochure page.
- otp-index-inventory.md and otp-index-inventory.json: all images on the 31 Davis Islands index pages.

## Counts by landmark category

| Category | Rights-cleared | Link-only, underlying public domain | Rights unsettled | Total |
| --- | --- | --- | --- | --- |
| Hotels & apartments | 162 | 0 | 1 | 163 |
| Houses & residential streets | 83 | 0 | 0 | 83 |
| Island views & other | 65 | 0 | 2 | 67 |
| Country Club & golf | 58 | 0 | 0 | 58 |
| Beaches, parks, seawall, tennis | 33 | 0 | 10 | 43 |
| Airport | 34 | 0 | 1 | 35 |
| Yacht basin & boats | 32 | 0 | 1 | 33 |
| Bridges & entrance | 26 | 0 | 0 | 26 |
| Sales brochure | 0 | 22 | 0 | 22 |
| Village & Davis Blvd | 21 | 0 | 0 | 21 |
| Coliseum | 16 | 0 | 0 | 16 |
| Pool | 5 | 0 | 1 | 6 |
| **Total** | **535** | **22** | **16** | **573** |

Rights-cleared means the item's own page states public domain (HCPLC Burgert: "Public domain. Image may be used with the credit line..."), No Copyright - United States (USF Burgert), CC BY 3.0 (USF Gandy item pages; collection caveat cfl-4204 stays open) or a Commons licence of PD, CC BY or CC BY-SA.

Unsettled: 11 Tampa Photo Supply photographs (pool, 1950; Garden Club wedding receptions, 1964, privacy note), 1 Chamber of Commerce marina site plan, and 4 USF gandy_aerials items whose pages show no licence.

## Sources and method

- HCPLC Digital Collections, Burgert Brothers (p15391coll1), Tampa Photo Supply (p16054coll10), Chamber of Commerce (p16054coll9). Searched through the CONTENTdm JSON API; item pages checked.
- USF Digital Commons: burgert, gandy, gandy_street, gandy_aerials through OAI-PMH, because the search page returned HTTP 403. Item pages checked for the rights link.
- Wikimedia Commons categories for Davis Islands. Licences read from file metadata.
- Old Tampa Photos brochure page and Davis Islands index, read and every image listed.
- Florida Memory and the Library of Congress returned HTTP 403 to automated fetches. They are in the browser-check queue.

Duplicates were removed by repository id and Burgert negative number against every catalog in research/. Mapping to place and building records is by title and caption unless a note says the image was checked. No image files are committed. Every asset is link only.

## Not finished

The USF OAI harvest of gandy_commercial and the later sets (Dunn, Robertson and Fresh, Zylstra, postcard sets) had not finished or been screened when this batch was closed. Those sets may hold more Davis Islands photographs, credited on Old Tampa Photos as Hampton Dunn, Robertson and Fresh and Southern Photo.
