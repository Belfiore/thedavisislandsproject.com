# Research log

## 2026-12-15 (America/New_York): initial foundation, charter section 40 phases A to C

Researcher: Hattie the Historian (research bot). Branch research/initial-foundation.

Read the full charter (2,425 lines, 47 sections). Read the repo docs (README, RESEARCH.md, DATA_MODEL.md, DATA_SOURCES.md, DECISIONS.md, PROGRESS.md, ROADMAP.md, db/migrations/001_archive.sql, src/content/records.ts and stories.ts, public/atlas.json). Existing pool research (DATA_SOURCES.md R01) was left alone.

### Examined (text or image actually read)

- Covington, Sunland Tribune vol. 4: https://digitalcommons.usf.edu/sunlandtribune/vol4/iss1/5
- Meyer, Sunland Tribune vol. 18: https://digitalcommons.usf.edu/sunlandtribune/vol18/iss1/8
- Kite-Powell, Sunland Tribune vol. 25: https://digitalcommons.usf.edu/sunlandtribune/vol25/iss1/11
- Kite-Powell, Sunland Tribune vol. 27: https://digitalcommons.usf.edu/sunlandtribune/vol27/iss1/9
- Kite-Powell, five dicivic.org articles (URLs in catalog/sources.json src-0005 to src-0009)
- Tampa Bay History Center blog, 4 Feb 2024 (src-0010)
- NRHP MPDF 64500118 (full PDF, via curl; webFetch timed out)
- NRHP registration 89000971, Bay Isle Commercial Building: https://npgallery.nps.gov/GetAsset/5deebfe3-7d6f-4883-b5cc-d78e8fe000f7/
- State ex rel. Buford v. City of Tampa, 88 Fla. 196 (1924)
- Hurst v. D. P. Davis Properties, 69 F.2d 333 (5th Cir. 1934)
- City of Tampa v. Hickey, 502 So. 2d 1254 (Fla. 2d DCA 1986) (CourtListener timed out; read a mirror copy)
- USGS DS 727 T177 GeoTIFF and metadata; USGS 1921 Tampa quad GeoTIFF and metadata
- BLM CadNSDI section layer (queried by bounding box)
- HCPLC Burgert metadata and previews for 19 items (CONTENTdm singleitem API); USF burgert/23, 52, 138; USF gandy_aerials/313, 314
- Knetsch 2008 (partial); City of Tampa neighborhood page

### Identified, not examined

G. F. Young 1927 map (765 MB scans); N. M. Black 1887 chart; Life on Davis Islands 1927; USF thesis etd/1409; Celi 1757 journal; permit ledgers; plat books; Tribune issues; 1931 Sanborn (UFDC viewer needs JavaScript, fetch got no sheet list).

### Produced

33 sources, 97 claims, 29 assets, 16 places, 13 buildings and structures, 28 events, 21 people, 16 organizations, 4 traced island outlines, 9 PLSS reference sections, 1 structured legal description, 18 conflicts.

### Problems

webFetch timeouts on NPGallery and CourtListener; the sandbox session restarted twice (saved files survived). Repo-local git identity set to "Hattie the Historian (research bot)" with a .invalid address so commits are not attributed to Seb's email.

## 2026-12-15 evening (America/New_York): batch 2, Phase D atlas and first commercial records

Researcher: Hattie the Historian (research bot). Branch research/phase-d-atlas-commercial, stacked on research/initial-foundation (PR #1 not merged).

Read the full charter again (47 sections) and every file in reports/ and decisions/ first.

### Examined

- HCPLC Burgert collection (src-0020) through the CONTENTdm query API: "davis islands" (659 records), "bay isle", "davis boulevard" (133), "east davis boulevard", "mirasol" (54), "palace of florence", "palmerin" (15), "davis arms" (1). Item records for about 25 items. 700 px scans viewed for 17 items (Bay Isle, Mirasol, Palmerin, Davis Arms site, six aerials).
- NRHP 89000971 text (already on the box) for Bay Isle units and offices.
- USF fl_maps_local/21 landing page and its 400 x 258 px preview. Georeferenced (see geography/georeferencing/young-1927/).
- Repo public/atlas.json OSM land polygons (modern reference).
- Library of Congress Sanborn catalog API for Tampa (1931 and 1951 volumes not online).

### Tried and failed (not worked around)

- USF master scans for the 1927 Young map (765.6 MB) and the 1887 chart (1.2 MB): HTTP 403 with a Cloudflare JavaScript check, twice each.
- UFDC AA00041226 (1931 Sanborn): JavaScript app shell only; manifest and citation paths give the same shell; the old ufdc host gives HTTP 500.
- NOAA Historical Map & Chart Collection: catalog runs in JavaScript; guessed file ids returned empty pages. No chart id found.
- HathiTrust full-text search: Cloudflare check.
- Overpass API: busy or 406; used the repo's own OSM snapshot instead.
- Chronicling America search for "Davis Islands": 404 on the old API path and a timeout on the new one.

### Main findings

1. The Davis Arms Hotel and the Mirasol Hotel are different projects. Burgert negative 27069 is inscribed "Site on which Const. was Started in 1925 on Davis Arms Hotel ... Biscayne Ave. and Blanca St. ... July 7, 1928" and shows empty land. The Mirasol was under construction at 86 Davis Boulevard in August 1925. This contradicts the 1989 NRHP MPDF and corrects bld-0007.
2. Bay Isle Building: Burgert views show it in scaffolding on 13 Jan 1926 and complete on 16 Jun 1926 (matched by massing). This fits the NRHP dates and not a 1925 completion. The architect question is still open.
3. The 1927 Young plan outline fits today's island within about 25 m along most of the shore (index-grade fit, RMS 11.5 m). The final island outline was set by the 1925-27 plan, including the south end later used for the airport.
4. Aerials show the fill sequence: north section filled with only a perimeter line to the south on 13 Feb 1926; dredging still under way at the south end on 12 Jun 1927.
5. First occupants recorded: Davis Island Super Market (sign, 1952), Palmerin Hotel (1926-1936 sightings), Mirasol Hotel (1926-1948), Davis Islands Garage (1927), Stone & Webster offices in Bay Isle (NRHP, undated).
