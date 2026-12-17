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
