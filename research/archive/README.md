# Burgert Brothers views of the making of Davis Islands, in date order

File: burgert-fill-sequence.csv (111 rows). Built 2026-12-15 from the Tampa-Hillsborough County Public Library System CONTENTdm collection p15391coll1 (src-0020). Query: full-text "davis islands" (659 records), plus "bay isle", "davis boulevard", "east davis boulevard", "mirasol", "palace of florence", "palmerin" and "davis arms". Rows kept: 1924 to 1928 views whose titles mention dredging, fill, seawalls, aerial or elevated views, or construction across the island. The query results are saved on the research box at /workspace/davis-islands/work/hcplc_all.json (not in Git).

Credit line for every image: "Courtesy, Tampa-Hillsborough County Public Library System." The library marks these items NoC-US (no copyright in the United States). Images are linked, not copied into Git.

## How the order was checked

- catalog_date is the library's date. Most come from the negative sleeve or ledger ("Neg. no. 17040; taken January 13, 1926").
- Burgert numbered its main-series negatives in sequence. For each row the CSV gives the nearest lower and higher numbered Davis Islands negatives with day dates. "consistent" means the catalog date falls between them, allowing 3 days. "OUT_OF_SEQUENCE" is a flag for checking, not a verdict.
- Lettered series (C, V, R, F, S, TPL) are separate number runs and were not checked.

## Flags found

| Pointer | Negative | Catalog date | Note |
| --- | --- | --- | --- |
| 8560 | 20165 | 1923-07-07 | Negative 20166 is dated 1926-07-07. Probably 1926-07-07, three years later than cataloged (cfl-0019). |
| 1584 | 13074 | 1925-02-11 | Sequence suggests about 1925-01-28 to 1925-02-04. Minor. |
| 4227 | 14279 | 1925-06-08 | Next to 14278 (1925-05-23). One date may be off. Minor. |

## Land-creation stages seen in the aerials (interpretation from 700 px scans)

| Date (catalog) | Pointer, negative | What the image shows |
| --- | --- | --- |
| before Oct 1924 (copied 1925-02-04) | 1997, 13107 | Natural islands, no dredging (batch 1, cfl-0017). |
| 1925-04-09 | 1994, 13802 | Dredging under way at the north end (batch 1, ast-0015). |
| 1926-02-13 | 4262, 17603 | North section filled. To the south only a perimeter dike or spoil line, with open water inside. Print credited "Hamilton Maxwell, Inc., N.Y." |
| 1926-07-16 and 17 | 4334, 20279; 4335, 20280 | South perimeter further closed; interior partly still water. |
| 1926-11-27 | 4326, 21838 | North half with streets and buildings; southern lobes partly filled. |
| 1927-06-12 | 2390, 23976; 1983, 23978 | Dredging still under way; large bare fill at the south end with a few streets. |
| 1928-06-23 | 1981, 26964; 6417, 26965 | North end with the hospital and scattered houses; "completed lots with streets and seawalls" (title of 6417). |

These are readings of small scans, not measurements. Before any stage polygon is drawn, each aerial needs a higher-resolution copy and rectification. Obliques need a camera model. Treat stage boundaries as unknown until then.

## Village index (batch 3)

- village-occupancy-timeline.csv: by time. village-by-building.csv: by building. village-photo-coverage.csv: photo status per business. All three are derived from the catalogs; see DATA_DICTIONARY.md.
