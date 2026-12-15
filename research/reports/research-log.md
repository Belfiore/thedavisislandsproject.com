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
