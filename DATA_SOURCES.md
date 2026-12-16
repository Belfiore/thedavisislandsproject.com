# Source and gap register

Reviewed 2026-12-15. The application uses the local files below. No public service is queried at runtime.

## Geography in use

**G01 · [OpenStreetMap](https://www.openstreetmap.org/copyright)**. Two [Overpass](https://overpass-api.de/) results with base timestamps 2026-12-15 05:15:35 and 05:16:36 UTC. Exact response SHA-256 hashes are in [atlas.json](public/atlas.json). This file contains two closed shoreline rings, 2,077 buildings, 648 line features including streets and taxiways, and 35 areas including runways and two swimming pools. It is an adapted database under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Keep the visible credit and link, preserve access to the adapted data and review [OSMF attribution guidance](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) before distribution. Independent editorial records are maintained separately.

The extract joins reviewed coastline way IDs, filters by bounding-box center or line vertex, and drops names, addresses, owner, telephone and contact fields. Way IDs are source references. Coastline simplification, missing relations, boundary crossings, bare road ends, height quality and unmodeled structures limit accuracy. The pipeline handles simple rings only. It does not survey coverage or reconstruct terrain. The raw files stay private and ignored.

Pool site way [1053697726](https://www.openstreetmap.org/way/1053697726) locates the complex. Basin ways 775139318 and 775139319 and nearby structures 775139314, 775139316 and 775139317 drive selection. The [pool model notes](POOL_MODEL.md) distinguish the mapped geometry from the illustrative architecture and landscaping. Airport outlines and runway polygons are available in the same source. Commercial matches 522963677, 522963681 and 522963684 use proximity, building tags and pharmacy node 430980776. Treat these associations as approximate until floor plans or parcel evidence confirm them. No previous footprint is inferred.

### Rebuild and review

From the repository root, use Python 3.9+ with no extra packages. Reuse cached responses when possible. To request a fresh snapshot, run one small query at a time with an identifying agent. Check Overpass availability before retrying. A refresh will have new timestamps and may change way IDs.

```sh
mkdir -p .local
curl -fsSL -A 'DavisIslandsProject/0.1 (https://github.com/Belfiore/thedavisislandsproject.com)' -G --data-urlencode 'data@scripts/base.overpass' https://overpass-api.de/api/interpreter -o .local/osm.json
curl -fsSL -A 'DavisIslandsProject/0.1 (https://github.com/Belfiore/thedavisislandsproject.com)' -G --data-urlencode 'data@scripts/detail.overpass' https://overpass-api.de/api/interpreter -o .local/detail.json
python3 scripts/extract.py .local/osm.json .local/detail.json
cmp .local/atlas.json public/atlas.json
```

The extractor only writes to staging. Identical inputs produce identical output. A difference needs a geometry, licensing and privacy review, including overlap with the five place anchors. Check closure, holes, coordinate bounds, height outliers, building counts, and imagery at both zooms. Version the old snapshot, then promote the reviewed release through a pull request, update the release interval and rerun tests. Preserve raw bytes with their checksums in controlled storage before relying on long-term reproduction.

## Photographic register

The twelve Burgert Brothers Photographic Collection item records mark the photographs public domain. The [library use statement](https://hcplc.org/research/burgert) requests “Courtesy, Tampa-Hillsborough County Public Library System” alongside each image. Keep the item links and that exact credit. The small JPEGs under `public/archive` are the library's web derivatives. Fetch by item ID with `https://digitalcollections.hcplc.org/iiif/2/p15391coll1:ID/full/full/0/default.jpg`. Metadata is available at `https://digitalcollections.hcplc.org/digital/api/singleitem/collection/p15391coll1/id/ID`. Dates refer to exposures. Some prints were made decades later.

| Item | Subject | Date | Print | Negative |
|---|---|---|---|---|
| [4262](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4262) | Islands under development | 1926-02-13 | PA 3045 | 17603 |
| [2390](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/2390) | Dredging | 1927-06-12 | PA 1115 | 23976 |
| [4604](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4604) | Swimming competition | 1930-02-15 | PA 3391 | 31139 |
| [4605](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4605) | Pool deck | 1930-10-10 | PA 3393 | 32400 |
| [4606](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4606) | Pool entrance | 1930-10-10 | PA 3392 | 32399 |
| [4617](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4617) | Garden entrance and diver | 1932-06 | PA 3403 | 34936 |
| [5396](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/5396) | Airport administration building | 1939-04 | PA 4200 | V2029 |
| [4205](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4205) | Airport aerial | 1939-07-19 | PA 2989 | V2103 |
| [1980](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/1980) | Swimming and sunbathing | 1947-06-01 | PA 693 | 62156 |
| [7768](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/7768) | Bay Isle arcade | 1952-02-28 | PA 6925 | 69241 |
| [7769](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/7769) | Bay Isle | 1952-02-28 | PA 6926 | 69242 |
| [5414](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/5414) | Yacht basin | Spring 1956 | PA 4219 | V3186-1 |

The catalog assigns 4262 to Burgert Brothers. A Harrison Maxfield imprint is visible on the photograph. Keep both observations available until authorship is resolved. The structured dates for 4617 and 5414 give only the year. Their notes supply the month and season respectively. The [archive catalog](src/content/photographs.ts) stores date precision separately. Item 4604 establishes a meet by February 1930. The first public swim remains an open question.

**Art01** · The homepage WebP is an AI-assisted editorial illustration guided by a projected G01 rendering. Its building details, boats, label positions and skyline are illustrative. Never use it for measurements or archival claims.

## Written sources

The [reviewed content register](src/content/records.ts) links source keys to URLs. The [city reopening notice](https://www.tampa.gov/news/2025-07/roy-jenkins-pool-reopens-hurricane-repairs-update-170466) supports the 1929 construction, 1965 naming and 2025 reopening. [Public art notes](https://www.tampa.gov/sites/default/files/content/files/migrated/roy_jenkins-cero_plus_nager.pdf) document the 2014 renovation. [City neighborhood history](https://www.tampa.gov/neighborhoods/davis-islands) covers the keys and dredging. The civic association supplies secondary accounts of [the pool](https://dicivic.org/davis-islands-swimming-pool), [the shopping district](https://dicivic.org/davis-islands-in-the-1950s) and [airport](https://dicivic.org/tampa-general-and-peter-o-knight-airport-then-and-now). The [pharmacy website](https://davisislandspharmacy.com/) lists its address. This on-site statement was checked on 2026-12-15 and supplies no historical tenancy start or reliable opening hours. No original prose or other source imagery is licensed by these citations.

## Candidates for review

| Dataset | Suitability and status |
|---|---|
| [Hillsborough County building footprints](https://maps.hillsboroughcounty.org/arcgis1a/rest/services/SDEMapServices/ReferenceData/FeatureServer/2) | Ground outlines suitable for cross-checking present coverage. [Metadata](https://maps.hillsboroughcounty.org/arcgis1a/rest/services/SDEMapServices/ReferenceData/MapServer/2/iteminfo) describes rolling updates and disclaims accuracy. Confirm redistribution terms and vintage before incorporating. |
| [City of Tampa Location service](https://arcgis.tampagov.net/arcgis/rest/services/OpenData/Location/MapServer) | Footprint layer 0 is a second candidate. Confirm currency, underlying source and license. No geometry imported. |
| [UF aerial photography](https://maps.uflib.ufl.edu/collections/aerial-photography-florida/) and [USF aerial collections](https://digitalcommons.usf.edu/burgert/52/) | Useful for locating dated sequences. Check item rights and control points. A perspective view is unsuitable for tracing directly. No raster ingested. |

## Open research gaps

| ID | Evidence needed | Completion condition |
|---|---|---|
| R01 | Pool plans, first opening and closure | Resolve conflicting 2008/09 closure reports with city records. Log distinct opening, construction and repair evidence. |
| R02 | Shorelines, canal fill and historic terrain | Supply two registered survey or aerial epochs, with dates, rights, coordinate reference, residual error and independent review. |
| R03 | Village tenant histories | Match numbers 230, 232 and 238 to unit plans, dated directories and a current field check. Preserve gaps and relocations. |
| R04 | Airport | Establish original terminal position and opening chronology with airport plans and dated references. |
| R05 | Current geography | Reconcile parcel-free footprint counts, heights, boundaries and address points with city data after rights review. |
