# Next assignment (recommended)

Updated 2026-12-17 after Iconic Landmarks & Unified Map-Pin Dataset batch 95xx.

1. Hand `research/reports/prompts/claude-interactive-landmarks.md` to Opus 5.5 High (Cloud) once this PR merges, to wire clickable landmark pins + story/photo drawers onto BOTH the homepage hero map (10 hero-featured pins) and `/explore` (all 21 pins synced with the historical year slider).
2. Hand `research/reports/prompts/claude-dp-davis-houses.md` to Opus 5.5 High (Cloud) for the D.P. Davis houses map layer & `/houses` editorial profiles, and `research/reports/prompts/fable-waterfront-landmarks.md` to Fable 5.2 Extra (Cloud) for TGH stepped massing, marinas, airport, and framing landmarks.
3. Optional archival follow-up: HCPLC newspaper pass for `A9501` (Merry Makers architect/founding), `A9502` (Coliseum architect & 1959 vs. 1963 sale), and `A9503` (1928 A.W. Tillinghast golf course routing map).

---

# Next assignment (recommended)

Updated 2026-12-17 after Waterfront Landmarks, Marinas, Airport & TGH batch 93xx.

1. Hand research/reports/prompts/fable-waterfront-landmarks.md to Fable so /explore models TGH stepped massing, Marjorie Park Marina, DIYC, Peter O. Knight Airport/Seaplane Basin, and framing landmarks from research/datasets/waterfront-landmarks/.
2. Run per-wing USGS 2025 lidar extraction for the 6 OSM sub-buildings inside TGH city-392785 (A9301) once laspy is installed in .venv-gis.
3. Continue Village photo follow-ups: USF Gandy commercial set (A9201), Street View eye-check (A9202), and open Village conflicts cfl-9201 / cfl-9202.

Earlier plan kept below.


Updated 2026-12-17 after Village photo batch 92xx.

1. Site build from datasets/village-media/ (prompt in reports/prompts/claude-village-media.md). Seb runs it.
2. Finish the USF Gandy commercial and street OAI read for Davis Blvd items (A9201) and rebuild the index.
3. Check every Street View main view by eye (A9202) and fix headings.
4. Library-card newspaper photo pass for 1950-2005 storefronts (A9203); add Sea Swank and the 1973 bicycle shop as biz- and occ- records if confirmed.
5. Settle cfl-9202 (Chevron station lot) and cfl-9201 (Oggi date).

Earlier plan kept below.

Updated 2026-12-17 after build-out batch 72xx.

1. Resolve cfl-7201: read by eye the 74 parcels that are built in 1976 but unclear or vacant in 1982.
2. Count 1973, 1975, 1980, 1987 and 1991 from the FDOT frames on the box with the same scripts (tools/buildout, 72xx versions).
3. Trace 1957 and 1965 building footprints for the Village and landmarks first (ADR-3202).
4. Stereo heights from 1957 frames 63 to 65 for the hospital, the Mirasol and the Palace of Florence.
5. Check the other USF links flagged with ast-0057 (ast-0056 still open; ast-0058 fixed in 72xx).
6. When Seb sends A5201, record FDOT's answer and decide what can be shown.

Earlier plan kept below.

Updated 2026-12-16 after the lot build-out batch (ADR-5201).

Build-out batch 2:

1. Count 1976, 1984 and 1995 from the FDOT frames already on the box (fdot-aplus-frames.csv lists the frames that cover the island). Same scripts (tools/buildout). Then 1973, 1975, 1980, 1987 and 1991 if time allows.
2. Improve 1938: read the north half parcel by parcel by eye on the georeferenced mosaic and frame BQF-1-20, and retrain. Resolve cfl-5201 as far as the images allow.
3. Trace building footprints for 1957 and 1965 on the georeferenced images for the Village and the landmarks first (period footprints for the 3D scenes, ADR-3202).
4. Stereo heights from 1957 frames 63, 64 and 65, now georeferenced, for the hospital, the Mirasol and the Palace of Florence.
5. When Seb sends A5201, record FDOT's answer and decide what can be shown.
6. Watch for the NARA Atlanta reply (A4209, sent 16 Dec 2026).

Earlier plan kept below.

Updated 2026-12-16 after the timeline imagery batch.

Timeline batch 2: turn the images into counts, in this order.

1. Georeference USDA 23 Mar 1957 frame 64 to the City parcel layer (15+ intersections, record RMS). Mark every parcel built, empty or unclear. Repeat on the 1938-39 county mosaic and the 1982 frame. Output: lot-status-by-year.csv per parcel and block (A4210 method in handoff-timeline.md).
2. Shadow heights on the 1938 frame (date and time known) for the north end landmarks.
3. Read the LoC 1950-51 Tampa telephone directory yellow pages for island businesses (A4207) and the Hampton Dunn postcards (A4204).
4. If Seb approves sign-ins: FDOT APLUS 1965-1995 and EarthExplorer frames, then repeat step 1 for each.
5. On 1 Jan 2027: georeference Sanborn 1931 sheets 808-810 and trace footprints; commit images.

Earlier plan kept below.

Updated 2026-12-16 after the streetscape batch.

1. Lot-by-lot build-out (id block 52xx, research/lot-buildout): mark each lot built, empty or unclear on the 1938-39, 1957 and 1982 frames; shadow heights on 1938. Seb asked for this to continue.
2. FDOT APLUS inventory of the 84 Davis Islands frames and free pre-2000 downloads to work/timeline/aplus/ (no orders).
3. Streetscape follow-ups: a site photo walk or new Street View captures for the west 200 block, 337 and 330-340; add the new tenants as biz- and occ- records; resolve cfl-6201 to cfl-6208.

## Earlier recommendations

Updated 2026-12-16 after batch 5.

Batch 5: fill the building gaps in archive/village-building-use-gaps.csv, worst first, then return to the atlas.

1. Browser pass (Seb's session or a browser bot), no logins typed by the research bot:
   - Raised on Davis Island post 'what was in the Yeoman's building in the 1950s and 60s': read all replies, cite as 'group member comment', no names.
   - Groups in A25.
   - Google Maps place at 337 E Davis Blvd for the gym or club name and first review date.
   - Accela record details for 337 (A26).
   - Sunbiz for the remaining A28 entities (browser works).
   - The newly joined Facebook groups (A29) for 201, 202 before 2005, 236 in the 1950s and 60s, and the 337 gym.
   - AddressHistory for 201, 202, 205, 210, 211, 212, 214, 216, 218, 220, 230, 232, 238, 302, 304, 311, 337 and 340.
   - Yelp, Google and TripAdvisor first and last reviews for Iron Mike's, Slice, Glass Reunions, Studio Cabello.
   - The LinkedIn Bank OZK 'Grand Reopening' post (about 2025-12-12).
   - The 1992 USF Crow's Nest item on Radiant Rollers (cfl-0038).
2. With Seb's HCPLC card (A15): Tampa Bay Times and Tribune for each Village address 1955-2015.
3. City directories 1955-1990 (A16 if Seb pays, or HCPLC in person) for 201, 202, 205, 211, 212-217 and 236.
4. Accela paging for every Village address (list pages are public), to extend the permit record past what HCPA shows.
5. Atlas items carried: 1931 Sanborn sheets once public domain on 2027-01-01; Young 1927 master and 1887 chart in a browser, stored in R2 under ADR-0006.

Needs from Seb: a browser session for item 1; library card access; yes or no on A16 cost.

## Added 2026-12-16

6. Community submissions: wait for Seb's decisions on ADR-0009 (storage, public repo, release wording, minors, moderation, credit and licence defaults). Codex builds the UI from reports/codex-handoff-community-submissions.md. The research side reviews and promotes approved submissions.
7. Check other USF links in assets.json for the article-number versus item-number error found on ast-0057 (PR #5 lists ast-0056 and ast-0058 too).

## Storms path (added 2026-12-16, research/storms)

1. Seb decides whether to send the A1201 public records request (substantial damage list) and the A1203 Tampa Electric request. Drafts are in the acquisition queue.
2. Accela pass in a browser for the 185 demolition permits: final inspection dates (A1202).
3. Newspapers for older storms (A1207), starting with October 1946 (closest track) and September 1950 (cfl-1203).
4. Read the City Davis Islands Stormwater Analysis (src-1244) for seawall heights by segment; refine the flood model with seawall crest heights so water enters at the right places and times.
5. Codex can start the animation from datasets/storms/ANIMATION_SPEC.md now; layers are labeled measured or modeled.
## Added 2026-12-16 (D. P. Davis sales batch)

8. Auction page: with Seb's library card or an HCPLC visit, read the Tribune for 4-5 and 13-14 Oct 1924 (A2201). That settles four conflicts and may give a sale-day photo. Then the deed index (A2202) to name first buyers and fix parcel matches.
9. Browser read of Kite-Powell's thesis chapters 7-8 (A2206).
10. Recommend to Seb: add src-0011 to evt-0015's source_refs (its 2 Oct date comes from the NRHP, not Covington).

## Architecture path (added 2026-12-16, research/village-architecture)

1. Read the dated Street View panoramas listed in archive/village-architecture-photo-gaps.csv in a browser and describe facades, doors, signs and canopies per building and capture date (reference only, no textures). Start with the 2007-11 panoramas of 219-245 (pre-2008 canopy) and the 13 businesses that gained a candidate photo.
2. Locate UF aerial frames 1947-1990 on the index sheets and trace outlines per decade (A3205).
3. City Archives and Accela for permits before 2005, plans and final inspections (A3202, A3203), once Seb sends the request.
4. Settle cfl-3201 (236) and the 234 storey question.
5. 1931 Sanborn sheets from 1 Jan 2027 (public domain) for Bay Isle and any 1930s building.

## Batch 94xx Follow-On (D. P. Davis Houses)
1. **Promote Batch 94xx to the website:** Once `research/dp-davis-houses-94xx` is merged, hand `research/reports/prompts/claude-dp-davis-houses.md` to Claude Code to build the `/explore` "D.P. Davis Houses" map layer and `/houses/[slug]` profile pages.
2. **Deepen Tier 3 houses (`bld-9421`-`bld-9452`) and resolve `cfl-9401`-`cfl-9404`:** Work through `A9401` (1925-1928 City of Tampa Building Permit Ledgers) and `A9405` (1985-1986 Florida Master Site File survey of 129 properties) to upgrade Tier 3 houses into Tier 1/Tier 2 where primary evidence supports it, and add Burgert Brothers / Florida Memory photos for Tier 3 Aegean/Adalia/Adriatic houses.
