# Handoff: building the Davis Islands timeline (for Claude Code, Codex or a person)

Written by Hattie the Historian, 16 Dec 2026. Read this before you build any time slider, period map, then-and-now view or 3D period scene.

## The short answer to "do we have enough images?"

- 1879 to 1931: yes for shoreline and the north third. Coast Survey 1879 and USGS 1921 shorelines are traced. 111 dated Burgert photographs cover the dredging (1924-1928). Sanborn 1931 gives building-level detail for the north third (facts now, images from 1 Jan 2027).
- 1936 to 1959: good. A georeferenced 1938-39 USDA mosaic, a dated 1938 frame, a 1948 index, three overlapping 23 March 1957 USDA verticals, four USGS quads (1944, 1947 x2, 1956) and about 60 dated Burgert and Graber obliques.
- 1960 to 1999: thin. One vertical (1982), quads photorevised 1969, 1981 and the 1995 edition, a few Gandy obliques with unsettled rights. The FDOT flights (1965, 1973, 1975, 1976, 1980, 1984, 1987, 1991, 1995) and USGS NHAP/NAPP frames would close this gap but need sign-ins Seb has not approved (A3206, A3207).
- 2000 to today: good. FDOT and county orthos, two lidar surveys, city footprints, Street View metadata, storm package.

Building by building, year by year: possible for the Village (architecture package) and for named landmarks. For the 1,700-odd houses, use counts and densities by area, not house-by-house claims, until the aerials are georeferenced and lots are counted.

## Files, in the order to use them

1. datasets/timeline/snapshots.csv: the list of time steps. Each row has a date window, readiness, best sources and assets, and what the snapshot can and cannot say about shoreline, streets and buildings. Drive the time slider from this, not from round decades.
2. datasets/timeline/snapshot-features.csv: what a source shows at a snapshot (feature_kind, ref, state, appearance, evidence_class). Only these rows are observations.
3. datasets/timeline/imagery-by-period.csv: every image or map we know of, by period, with rights and display class. Use display_class to decide what the site may show: display_with_credit, reference_only, catalog_only_until_2027-01-01, login_required, purchase_required, data_only, reference_negative_evidence.
4. datasets/timeline/directory-structure-counts.csv: island totals 1931-1961 from city directories (via Kite-Powell) beside HCPA survivors. Good for a growth chart.
5. datasets/timeline/area-buildout-hcpa-yearbuilt.csv: surviving buildings by decade in six north-to-south bands. Good for an animated density map, with a survivorship warning.
6. datasets/timeline/sanborn-1931-davis-islands-sheets.csv: what each 1931 sheet covers.
7. datasets/timeline/ufdc-hillsborough-volumes.csv: which UF aerial volumes do and do not show the island, so nobody searches them again.
8. timeline/catalog/*.json: sources, assets, claims, events, buildings for all of the above.
9. Older packages: archive/burgert-fill-sequence.csv (1924-28), geography/predevelopment/ (natural islands), geography/plans/young-1927-plan-outline.geojson, architecture/ (Village building states), storms/, auction/.

## Rules for the builder

- Never carry today's geometry, colour or height into the past (ADR-3202). A 2025 lidar roof is a 2025 roof.
- Show evidence class in the UI. Suggested: solid for verified or corroborated, hatched for interpretation, dotted outline for estimate, grey label for unknown.
- An oblique photo proves presence and look. It does not give positions. Use verticals and maps for positions.
- Sanborn 1931 images must not be shown or committed before 1 January 2027. After that date they are public domain.
- HCPA year built is not proof. Use it for density and as a hint, labelled as an estimate.
- Directory counts measure listed addresses, not standing buildings.
- If two sources disagree, show both (reports/conflicts.md). Examples: Mirasol 1925 or 1926 (cfl-4201), Graber 1958 or 1956-59 (cfl-4203).

## Ideas for the site, by section

### Island through time (main slider)
- Steps: 1879, 1921, Oct 1924, 1925, Feb 1926, 1927-28, Mar 1931, 1936-37, Nov 1938, 1941, 1944, 1947-48, 1953-56, Mar 1957, 1958-59, 1960s (gap), 1970s (gap), 1981-82, 1990s, 2000s, 2013-23, Helene 2024, today.
- For each step show the best vertical or map as a base where rights allow, overlay the traced shoreline, and a counter: "about N structures (source, class)". Counter values: 1931 about 115 (directory) or about 108 (Sanborn drawn, north third only); 1941 203; 1956 861 housing; 1961 1,510 directory structures. Label all as secondary counts.
- A "how we know" drawer listing the sources for the step.

### Swipe comparisons
- Best pairs: 1921 quad vs 1944 quad (island created); 23 Mar 1957 USDA vs 1982 frame (east side filling in; south end); 1944 vs 1995 quads (airport and south basin). All public domain.

### Growth chart
- Two lines from directory-structure-counts.csv: directory count and HCPA survivors. The gap between them is the story of demolition and rebuilding. Label it as an estimate.

### Commercial village
- Sanborn 1931 sheet 810 shows the Village blocks nearly empty, with a fireproof arcade drawn "From Plans" on the southeast corner of Davis Blvd and Biscayne (bld-4201) that was probably never built. Good story card: "the shopping arcade that stayed on paper".
- Bay Isle alone in 1938-39 and early 1950s; 230-232 built 1950-51; 26 business addresses by 1956 (clm-4249).

### Airport and south end
- 1934 start, 1937 opening, 1938 terminal, 1957 three-runway triangle, terminal replaced in the 1960s (clm-4251, clm-4241), 1954 City auction of the abandoned war memorial lands (clm-4252). The south end is the clearest before-and-after on the island.

### Digital archive
- Use imagery-by-period.csv as the browse index. Group by period, filter by display_class.

### 3D reconstruction
- 1931 north end: massing from Sanborn storeys and materials (clm-4219 to clm-4232). 1957: house density by band. Today: lidar. Show the reconstruction date and its evidence beside the model.

## Creative methods for the 1940s-1990s gap (Seb asked for these, 16 Dec 2026)

Each method says what it can prove, how to do it, and how to label the result.

1. Lot counting per aerial. Georeference the 1938-39 county mosaic (already georeferenced), the 1957 frame 64 and the 1982 frame 52 to the City parcel layer using 15 or more street intersections. For each parcel, mark built, empty or unclear. Result: built and empty lots per block per year. Label: interpretation (photo reading), with the RMS error of the fit. Start with 1957: it is the best single frame and splits the 1950s boom.
2. Directory to aerial matching. For a building, find the first year its address appears in a city directory and the first aerial where it is visible. The directory date bounds occupancy; the aerial bounds construction. A building visible in 1957 but listed first in 1958 was built by March 1957. Needs directory pages (HathiTrust full-text search for 1951, 1958, 1962, 1963 Polk; HCPLC in person; A16 if paid).
3. Shadow heights. Frame BQF-1-20 carries date and time (21 Nov 1938, 9:50 AM). With the sun position for that moment, shadow length gives height (height = shadow length x tan(sun elevation)). Works for tall buildings at the north end (hospital, Mirasol, Palazzo Firenze). The 1957 frames give the date but not the time; the time can be estimated from the shadow direction of a building of known height, then applied to the rest. Label: estimate, with stated error.
4. Stereo pairs. Frames 63, 64 and 65 of 1957 overlap. Viewed as a stereo pair they show which buildings are two storeys. Label: interpretation.
5. USGS photorevision as a change detector. The purple overprint on the 1969 and 1981 quads marks what changed since the last edition. Digitize the purple areas: they are dated change zones.
6. Postcards. Hampton Dunn Collection (USF, about 16,100 cards) has Davis Islands and airport cards. Postmarks give a latest date for the scene. Use for colour and look of landmarks 1930s-1960s. Check rights card by card.
7. Newspaper ads and "new home" listings. Tampa Tribune and Times real estate pages give address, builder, price and "open house" dates: a strong construction date for houses. Needs HCPLC card access (A15). Kite-Powell's notes cite specific issues worth reading first: Tribune 23 Oct 1945 (Frankland group buys 800 to 1,000 lots), 12 Apr 1950, 31 Dec 1950, 28 Dec 1952, 10-12 Aug 1954, 10 Oct 1955.
8. Telephone directories. The Library of Congress holds Tampa white and yellow pages for Feb 1950 to Feb 1951 (usteledirec07667). Yellow pages list island businesses with addresses: a 1950 Village snapshot.
9. Yearbooks, church and school histories. Anniversary booklets of island churches, clubs and schools often print dated photographs and building dates. Search HCPLC and USF catalogs by institution name. Label claims from them as secondary.
10. Film and newsreels. British Pathé and Getty hold Tampa newsreels (Gasparilla, regattas). Catalog only; footage costs money. Caution: "Davis Causeway" in 1940s films is the causeway to Clearwater, not Davis Islands.
11. FAA and airport records. NARA RG 237 (FAA) and HCAA files can date runway, hangar and terminal changes at Peter O. Knight. Draft request in the acquisition queue.
12. Army Corps permits. NARA Atlanta holds RG 77 Jacksonville District permit files to 1952. Later permits (docks, seawalls, the yacht basin) sit with the Jacksonville District. Use for shoreline change dates.
13. NOAA charts. Nautical charts of Hillsborough Bay show the shoreline, piers and conspicuous buildings (hospital, tanks) by edition year. The NOAA Historical Map and Chart Collection needs a browser.
14. HCPA survivors versus directory totals. The gap estimates how many early buildings were lost. Already computed in directory-structure-counts.csv: for 1961, about 1,510 directory structures against 789 surviving buildings built by 1961.

## What I could not do

- The 13 full-size crops (about 26 MB) are in the private R2 bucket davis-islands-research under timeline/derived/ (storage/r2-manifest.json). The bucket is private, so public display needs a separate publishing decision.
- No EarthExplorer or FDOT APLUS sign-in (Seb's decision).
- No newspaper, directory or postcard pages read in this batch.
- No lot counts or shadow measurements made yet. These are the next assignment.

## Lot-by-lot build-out (added 16 Dec 2026, ADR-5201)

What exists now: a status for every parcel (built, vacant or unclear) in seven dated snapshots: the 1938-39 county mosaic, 23 March 1957, 27 October 1965, 9 January 1976, 12 January 1982, 24 April 1984 and 20 March 1995 (1976, 1984 and 1995 added 17 Dec 2026, batch 72xx). This is not a footprint layer. It says whether a lot had a building, not its shape.

### Files and how to use them

- datasets/timeline/lot-buildout.csv: one row per HCPA parcel. Join key parcel_id = HCPA folio = FOLIO in the parcels layer (src-0095) and hcpa_folio in catalog/buildings.json. bld_refs and unt_refs are filled for Village parcels. Per year: status_YYYY, confidence_YYYY (high, medium, low), model_score_YYYY (0 to 1), method_YYYY (model or visual), source_asset_YYYY.
- datasets/timeline/lot-buildout-summary.csv: counts by band for the timeline's structure counter.
- datasets/timeline/previews/lot-buildout-1938.jpg, -1957.jpg, -1982.jpg: what the layer looks like over each image. The 1965 preview shows parcels only, because FDOT reuse terms are not confirmed.
- R2 timeline/buildout/: the three georeferenced public-domain images (0.5 m, UTM 17N, JPEG plus .jgw world file). Private bucket; publishing needs Seb's decision.
- timeline/georef/*.json: homographies and control points if you need to place other layers on the raw frames.

### Year slider of built lots

1. Steps: snap-1938-39, snap-1957, snap-1965, snap-1976, snap-1981-82, snap-1984, snap-1995, then modern footprints (City layer) for today. Do not invent steps between them. If you animate between two steps, label it as interpolation.
2. Draw each parcel by status: built = solid fill; vacant = outline only; unclear = hatched; condo_unit_no_geometry = skip (read the parent parcel); not_observed = no fill. Never fill unclear or not_observed parcels as built or vacant.
3. Show confidence: full opacity for high, lighter for medium, lightest for low. Show "Interpretation from aerial photograph" on hover with the source asset and image date.
4. Keep periods separate (ADR-3202). A parcel that is built in 1957 shows no 1957 footprint shape, because there is none yet. Never place today's building footprint in 1938, 1957, 1965, 1976, 1982, 1984 or 1995, even when HCPA says it is old. HCPA year built is a separate layer and an estimate.
5. Counter: use lot-buildout-summary.csv and show ranges (built to built plus unclear), not single numbers, beside Kite-Powell's directory counts from directory-structure-counts.csv. They count different things.
6. Today's parcel lines are used for all years. Say so in the legend.

### Joins to buildings and units
- Village: parcel_id to bld- via hcpa_folio; bld- to unt- via village-units-frontage.csv building_ref. Use building-states (bst-) for the Village look, and this file only for the "was the lot built" question.
- A parcel built in 1957 whose HCPA year is later held an earlier building that has since been replaced (or was misread). The notes column says which.

### What not to do
- Do not use FDOT 1965-1995 images on the site until A5201 is answered. The parcel statuses read from them may be shown.
- Do not treat 1938 vacant calls as fact; the model misses many 1920s houses there (see gaps).

## Build-out batch 72xx (added 17 Dec 2026)

### What changed
- Three new snapshots counted from FDOT frames already on the box: snap-1976 (HIL1774-07-20, ast-5239, 9 Jan 1976), snap-1984 (HIL3112-06-18, ast-5258, 24 Apr 1984) and snap-1995 (HIL4316-06-21, ast-5290, 20 Mar 1995). Each frame covers the whole island.
- Registration (georeference-control.csv, timeline/georef/h1976/h1984/h1995-homography.json): 44, 35 and 46 street-intersection control points; leave-one-out RMS 1.74 m, 2.03 m and 1.68 m.
- Counts of the 1,986 parcels with their own footprint (condo units excluded):

| Snapshot | Built | Vacant | Unclear | Built range |
| --- | --- | --- | --- | --- |
| snap-1938-39 | 286 | 1,172 | 528 | 286 to 814 |
| snap-1957 | 1,311 | 282 | 393 | 1,311 to 1,704 |
| snap-1965 | 1,678 | 123 | 185 | 1,678 to 1,863 |
| snap-1976 | 1,870 | 58 | 58 | 1,870 to 1,928 |
| snap-1981-82 | 1,830 | 29 | 127 | 1,830 to 1,957 |
| snap-1984 | 1,887 | 24 | 75 | 1,887 to 1,962 |
| snap-1995 | 1,910 | 19 | 57 | 1,910 to 1,967 |

- 1938-39: every unclear parcel in bands A and B (145) was read by eye on the mosaic and frame BQF-1-20. 10 moved to built and 29 to vacant; 106 stay unclear because the mosaic is too soft to tell a pale roof from open sand or a tree from a house.

### How /explore/island-rise should use the new columns
1. Read lot-buildout.csv by column name. New groups: status_1976, confidence_1976, model_score_1976, method_1976, source_asset_1976, and the same for 1984 and 1995. They are appended after notes, so the old column order is untouched.
2. Snapshot order for the scrubber: 1938-39, 1957, 1965, 1976, 1982, 1984, 1995, then today. Counts come from lot-buildout-summary.csv (snapshot_id snap-1976, snap-1984, snap-1995). Show ranges, never interpolated counts.
3. Styling is the same as the older years: built solid, vacant outline, unclear hatched, condo_unit_no_geometry skipped, not_observed no fill. Every status is evidence class interpretation.
4. The built count dips from 1976 to 1982 (cfl-7201). It is mostly more unclear parcels on the softer 1982 frame, not demolition. If the counter shows single numbers, it will look like the island lost buildings. Show the range, or footnote cfl-7201.
5. FDOT images for 1965, 1976, 1984 and 1995 stay off the site until A5201 is answered. The status layer itself can be shown; label it "Read from FDOT aerial, flight 1774 (9 Jan 1976)" and so on, without the photo.
6. Many parcels read built in 1976 to 1995 have an HCPA year built after the snapshot (716 in 1976, 666 in 1984, 585 in 1995). That is the teardown and rebuild record: an older house stood there. The notes column says so per parcel.

