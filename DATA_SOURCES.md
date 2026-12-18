# Source and gap register

Reviewed 2026-12-15. The website builds from local catalogs. Browsers request approved images from the library.

## Geography in use

**G01 · [OpenStreetMap](https://www.openstreetmap.org/copyright)**. Two [Overpass](https://overpass-api.de/) results with base timestamps 2026-12-15 05:15:35 and 05:16:36 UTC. Exact response SHA-256 hashes are in [atlas.json](public/atlas.json). This file contains two closed shoreline rings, 2,077 buildings, 648 line features including streets and taxiways, and 35 areas including runways and two swimming pools. It is an adapted database under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Keep the visible credit and link, preserve access to the adapted data and review [OSMF attribution guidance](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) before distribution. Independent editorial records are maintained separately.

The extract joins reviewed coastline way IDs, filters by bounding-box center or line vertex, and drops names, addresses, owner, telephone and contact fields. Way IDs are source references. Coastline simplification, missing relations, boundary crossings, bare road ends, height quality and unmodeled structures limit accuracy. The pipeline handles simple rings only. It does not survey coverage or reconstruct terrain. The raw files stay private and ignored.

Pool site way [1053697726](https://www.openstreetmap.org/way/1053697726) locates the complex. Basin ways 775139318 and 775139319 and nearby structures 775139314, 775139316 and 775139317 drive selection. The [pool model notes](POOL_MODEL.md) distinguish the mapped geometry from the illustrative architecture and landscaping. Airport outlines and runway polygons are available in the same source. Commercial matches 522963677, 522963681 and 522963684 use proximity, building tags and pharmacy node 430980776. Treat these associations as approximate until floor plans or parcel evidence confirm them. No previous footprint is inferred.

**G02 · [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 1:10m land and lakes**, public domain. Clipped to the Gulf and Florida and simplified for the storm-track map on `/storms` only. See [data/basemap/README.md](data/basemap/README.md). It gives orientation, not evidence about the island.

**G03 · Waterfront landmarks**, research batch 93xx in [research/datasets/waterfront-landmarks](research/datasets/waterfront-landmarks/README.md), reviewed 2026-12-17. [scripts/compile-landmarks.mjs](scripts/compile-landmarks.mjs) reads it and writes the ignored `src/content/landmarks.generated.json`, which the five landmark cards on `/explore` and the scene read. Nothing under `research/` is changed and no picture is copied.

- **Measured.** Roof heights of 25 buildings come from the 2025 lidar summary in `tgh-campus-massing.csv` and the scene data, on City outlines. The six hospital wings, eight piers and both runways are OpenStreetMap ways from G01. Runway length, width and displaced thresholds are the published airport figures. The mapped runway pavement agrees with them to under a metre in length.
- **Assumed and said so.** The lidar summary has one set of figures for the whole main hospital complex, so each wing is drawn at one of those figures (5.28, 17.06, 20.88 and 35 to 42.31 m) and its card says the level is assumed. The mapped wings overhang the City outline in places, up to about 22 m at the Northeast Wing. Both outlines are kept. The Taneja Tower has no surveyed height and is not drawn.
- **Dressing.** Boats, finger docks, pilings, hoists, trailers, kayaks, the fuel dock, runway and taxiway paint, court lines and colour, sand, the basin walk, garage decks, hangar doors, helipad positions and markings.
- **Photographs.** 27 rows of `waterfront-media.csv`, each with HTTP 200 on its record page when research checked it: 22 from the Tampa-Hillsborough County Public Library's Burgert Brothers collection, 4 from Wikimedia Commons and 1 from the University of South Florida. A card links every picture to its record with its credit and licence. Commons and USF pictures load from the verified image address. Library pictures load from the library's own IIIF rendition of the verified item, by the same rule as the photographic register below. A test fails if any other address appears, or if a picture is found in `public/` or in Git.
- **Conflict kept.** Research places the public boat ramp on the west shore of the Seaplane Basin. The map has both courtesy piers (ways 624251703 and 624251704) and the ramp's drive on the east shore, so the ramp is drawn there and the card states both accounts.

**G04 · Storm replay record**, compiled from the reviewed storm datasets in [research/datasets/storms](research/datasets/storms/README.md) by [scripts/compile-storm-theatre.mjs](scripts/compile-storm-theatre.mjs), which `scripts/compile-storms.mjs` runs. It writes the ignored `src/content/storm-theatre.generated.json`, read only by the replay on `/storms`. The rules it follows are research's own, in [ANIMATION_SPEC.md](research/datasets/storms/ANIMATION_SPEC.md). Nothing under `research/` is changed and no photograph is shown.

- **Measured.** The bay's height is the NOAA CO-OPS East Bay gauge (8726674), hourly in NAVD88, with the 6-minute peak of 8.05 ft at 00:42 EDT on 27 September 2024 and the 6-minute low of -4.78 ft at 22:12 EDT on 9 October 2024 added as their own readings. The gauge is 3.4 km from the island. The sun's height and bearing are computed for the island and the minute shown.
- **Modeled.** Water on the land comes from the 4 m flood raster cut from the January 2025 USGS lidar: a cell takes water once the gauge passes the level at which the bay can reach it, and stands at gauge level minus that level, true to scale. The island itself is drawn level, as the atlas draws it, so the slope of the real ground is not shown. Parcels appear only as counts by level (how many have median ground under the gauge, and their median depth: 1,951 of 1,989 and 1.5 ft at the peak). The wind over the island is read from the best track's 34, 50 and 64 kt radii, not from an anemometer.
- **Best-track estimate.** The storm's place and strength are the NHC HURDAT2 fixes for AL092024 and AL142024, with straight lines between fixes.
- **Recorded.** Power is the Florida Public Service Commission's reports for Tampa Electric in Hillsborough County, shown report by report with its gaps (no report between 20:58 on 26 September and 05:57 on 27 September). There is no island outage record, and the label says so. The airfield under up to 4 ft of water (Hillsborough County Aviation Authority) and the hospital's flood barrier holding (FEMA case study) are stated beside their views.
- **Illustrative, and labelled.** The line of the hospital's barrier is a ring round its mapped wings, not the surveyed barrier. The bay bottom shown when Milton draws the water down is invented: the lidar has no depths. Cloud, rain, lightning and sound are drawn from the storm's distance and wind radii and are not radar or recordings. Which lamps go out is a share matching the county figure, plus every lamp the model has water at.
- **Buildings are today's.** The replay stands on the atlas's present buildings (City outlines at January 2025 lidar heights), not a survey of September 2024. Nothing is backdated.
- **Demolition permits: lot positions are published, by the owner's decision (Seb, 18 Dec 2026).** Until now nothing parcel-level left `research/`: the page showed demolitions as counts. The replay's last chapter marks the 185 lots with a full-demolition permit issued from 26 September 2024 to 16 December 2026. For each lot the record holds a position in scene metres, rounded to a metre, the number of days to the permit's issue and the number of days to a new-house permit, and nothing else: no folio, address, owner, permit number or wording. A test fails if any of those appears. The permits are public records of the Hillsborough County Property Appraiser. A position still points at a lot; the owner was shown that and chose to keep the markers over counts alone. The exception covers these positions and day counts only. Everything else parcel-level stays in `research/`.
- **Conflict kept.** Research's baseline (clm-1276) is the 2015 to 2023 mean of 27.1 lots a year, which gives about 60 of the 185 as expected without the storm. The chart further down the page uses the 2006 to 2023 mean of 22.2 a year and says about 49. The replay states the first and names its years; both stand.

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

## Historical geography

The atlas uses [natural island traces](research/geography/predevelopment/natural-islands.geojson) for 1879 and 1921, with uncertainty estimates of 40 and 50 m respectively. The [1927 outline](research/geography/plans/young-1927-plan-outline.geojson) is a proposed plan. The [fit](research/geography/georeferencing/young-1927/fit.json) is based on a preview and the closest 70% of the modern coastline. See [the intake review](INTAKE_REVIEW.md) for limitations.

## Photographic register

The [asset catalog](research/catalog/assets.json) supplies titles, dates, credit requirements, rights and host links. The [compiler](scripts/compile-catalog.mjs) accepts a reviewed list of public domain library photographs and derives image service URLs from their item identifiers. Keep the credit “Courtesy, Tampa-Hillsborough County Public Library System” and the link to each library item. If a preview is offline, the reader can still follow that link. Keep original scans, restricted imagery, private storage URLs and cached derivatives out of Git. See the [twelve-photo comparison](INTAKE_REVIEW.md#twelve-original-archive-entries) for the changes from the earlier edition.

## Written and commercial sources

[Claims](research/catalog/claims.json), the [source catalog](research/catalog/sources.json) and the [conflict register](research/reports/conflicts.md) govern historical statements. Treat uncataloged material from earlier versions as research leads. Preserve both sides of a dispute. [Unit groups](research/catalog/commercial-units.json), [businesses](research/catalog/businesses.json) and [occupancies](research/catalog/occupancies.json) retain their distinct IDs. A sighting does not prove a continuous tenancy. Individual Bay Isle unit geometry and current occupants remain unknown.

## D. P. Davis and Davis-era houses

The [houses dataset](research/datasets/dp-davis-houses/README.md) (52 rows, 94xx IDs), its GeoJSON, its [photograph list](research/datasets/dp-davis-houses/dp-davis-houses-media.csv), its [program timeline](research/datasets/dp-davis-houses/dp-davis-program-timeline.csv), the house claims in its catalog and conflicts cfl-9401 to cfl-9404 feed `/houses`, the 52 house dossiers and the houses layer on `/explore`. [The compiler](scripts/compile-dp-davis-houses.mjs) runs in `npm run catalog` and writes `src/content/dp-davis-houses-compiled.json`, which is ignored like the other projections.

- **Three tiers, never mixed.** Tier 1 (6 houses) is the only one called a D. P. Davis house: the record ties it to Davis, his company, its officers or its successor by permit, occupancy or promotion. Tier 2 (14) are National Register houses others built under his program. Tier 3 (32) are standing houses the county dates to 1924 to 1926 whose builder permits are not yet read; each is labelled "Davis-era house (builder not yet verified)", is off by default on the map and is counted in no Davis heading.
- **What is left out.** Folios, the county's status basis, owners and occupants after 1935, mailing details and the dataset's working notes. Folio numbers are scrubbed from the position and date notes, and the conflict notes are reworded so no file name or field name reaches the page. The build fails if any of these appear ([tests](tests/houses.test.ts)).
- **Positions.** Today's county parcel centroids, good to about 15 m, not surveyed building points. The map draws pins, never a footprint, so no past footprint is invented.
- **Dates.** A demolition date is the date the demolition permit was issued. 53 Aegean Avenue is "probably demolished about 1997", unconfirmed. Status is as of December 2026.
- **Photographs.** 25 photographs, each checked with HTTP 200 by research: Burgert Brothers images linked from the [Tampa-Hillsborough County Public Library](https://digitalcollections.hcplc.org/) with the library's credit, and 2007 Wikimedia Commons photographs under CC BY 2.5 or CC BY-SA 3.0 with author and licence. Browsers load them from their hosts. Nothing is copied into `public/`. A house with no photograph has a typographic plate, not a placeholder.
- **Street View.** A dossier for a standing house can embed Google's Street View when `GOOGLE_EMBED_KEY` is set at build time. No key and no Street View image is in Git.

## Branding, advertising and postcards

The [branding dataset](research/datasets/branding/README.md) (73 items: 48 postcards, 15 street and signage photographs, 6 print advertisements, 3 maps and renderings, 1 brochure), its [design-language notes](research/datasets/branding/design-language-notes.md) and the batch 97xx [catalog](research/branding/README.md) feed `/branding`, "Selling the Dream". [The compiler](scripts/compile-branding.mjs) runs in `npm run catalog` and writes the ignored `src/content/branding.generated.json`.

- **Pictures.** Only items marked public domain (66) or "no known copyright restrictions" (2, Boston Public Library Tichnor cards) are shown, each loaded from its repository's own address (USF, the Tampa-Hillsborough County Public Library, Digital Commonwealth, Internet Archive) with its credit line and a link to the record. Nothing is copied into `public/` or Git.
- **Link only.** The USF card with an undetermined rights statement, the two Internet Archive airport cards and the USF Burgert bus photograph with no rights statement, and the Old Tampa Photos brochure (all rights reserved) are published as source cards. Their image addresses never leave `research/`.
- **Words.** Printed copy is published exactly as research recorded it, with how it was read ("caption read on the preview", "title from item"). The exhibit's quotations and panel captions are checked word for word against the dataset at compile time. "Dream Islands Come True" and "Tampa's Own Venice" were not found on any item and are not quoted.
- **What is left out.** The dataset's working notes and cross-reference column, and each claim's recorder and notes. Notes that warn a reader (an approximate catalog year, a visual interpretation, a rendering that may not have been built) are reworded as a public caution. A catalog year research calls approximate is shown as a decade; a catalog date earlier than the islands' name is shown as undated.
- **Dates.** Exact days come from the batch catalog where it records them "as cataloged", or from the item title; otherwise the year, or the era.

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
| R06 | Builders of the 32 tier-3 houses | Read the 1924 to 1926 City of Tampa building permit ledgers for each address. Promote a house only on a permit, occupancy or promotion record that names Davis or his company. |
| R07 | First-year house count | Settle 55 against 60 houses and 64 permits (cfl-9404) from the 1925 and 1926 permit ledgers. |
| R08 | 32 Aegean Avenue's architect and cost, and 53 Aegean Avenue's demolition | Find the 1925 permit for 32 Aegean; find the demolition permit or a dated aerial for 53 Aegean. |
| R09 | Tampa General roof levels | Extract per-wing roof heights from the 2025 lidar tiles (research task A9301), and the finished Taneja Tower from the next survey. Replace the assumed wing levels. |
| R10 | Seaplane Basin ramp and beach | Settle which shore the public ramp is on, and survey the extent of the sand at the dog beach. |
| R11 | Helene on the island itself | Find surveyed high-water marks, a dated outage record for the island, and the surveyed line of the hospital's flood barrier, to check the replay's modeled water, its lamps and its barrier ring. |
| R12 | Bay depths round the island | Bring in NOAA bathymetry so the bay bottom shown at Milton's low is measured, not drawn. |
