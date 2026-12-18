# One photo viewer: whole pictures and zoom that follows the mouse · December 18, 2026

Branch `claude/lightbox-fit-and-zoom`, from main at `471ff84`. Nothing under `research/` was edited. Pull request open, not merged and not deployed.

- **One component.** `src/components/viewer/` holds the site's only full-window photo viewer: `Lightbox` (top bar, stage, caption and controls, an optional detail panel), `ZoomImage`, the pure geometry in `zoom-math.ts` and the full-size rule in `full-resolution.ts`. Its stylesheet is loaded once from the root layout.
- **Viewers moved onto it.** The `/branding` lightbox (`src/components/branding/exhibit.tsx`); the Village `MediaGallery` (`src/components/village-media.tsx`), which every Village entry point opens: View all, the photo timeline, business cards, history photos and the East Davis Boulevard strip; and the `/archive/[id]` print viewer (`src/app/archive/[id]/zoom.tsx`). `src/components/enlarge.tsx` was imported nowhere and is deleted with its CSS. The Village street-view sheet stays as it is: it shows a live Street View frame, not a photograph.
- **Nothing cut off.** The stage is only the space left after the top bar, the caption and the controls, and the picture is fitted inside it ("contain", enlarged to fill if the preview is small). The controls, Enlarge included, sit in the footer, never on the picture. In the `/branding` archive grid and chapters the picture sits in a window inset by the mat's margin and is fitted whole, so tall pages keep their bottom.
- **Zoom.** A click zooms to 2.5x on the point clicked; while zoomed the picture follows the mouse, from that point outwards, so the clicked spot stays under the pointer and each edge of the picture meets the stage's edge only as the pointer reaches it. A click, or Esc, zooms out; a second Esc closes. Wheel and trackpad pinch zoom from 1x to 4x around the pointer. On touch, a double tap zooms at that point or out, a drag pans, a pinch zooms, and a swipe changes slides only at 1x. +, - and 0 work from the keyboard. Cursors are zoom-in and zoom-out. Reduced motion makes every zoom instant.
- **Larger files.** Fetched only once zoom starts, and swapped in when decoded; the preview stays until then, and if the larger file fails. See DATA_SOURCES.md, "Larger files in the photo viewer".
- **A bug found on the way.** The first version reset the zoom whenever the stage changed size. Zooming relabels "Enlarge" as "Fit to window", the caption rewrapped, the stage shrank by 14 px and the zoom undid itself. The toggle now has one width, and a stage resize keeps the scale and the spot at the centre.

What is honest to say about it:

- The Internet Archive and Wikimedia full-size addresses follow those services' documented patterns but could not be fetched from this session (archive.org is refused, Wikimedia answered 429). The library's `full/full` was checked and answers.
- Pinch, drag and swipe were written for touch but only the double tap is covered by a test; none was tried on a real phone or tablet.
- The `/archive/[id]` page already shows the library's full-size file, so zooming there loads nothing new.

Typecheck, 217 application tests (8 new, in `tests/viewer.test.ts`), the 10 Python tests and the production build passed. All 72 Chrome journeys passed (8 new, in `tests/browser/viewer.spec.ts`; the archive, branding and building journeys updated for the shared viewer), the Village business-card gallery included. The new journeys answer the repositories with drawings of a known shape, so they do not depend on a library's server: the bottom of the February 1925 *Suniland* page (ast-9749) is inside the stage and above the controls, and every archive mat holds its whole piece, at 1280 by 720, 1440 by 900, 1920 by 1080, 768 by 1024 and 390 by 844; a click zooms to 2.5x with the clicked spot under the pointer; the mouse pans to each edge with no gap; a click, then Esc, zoom out; a second Esc closes and the address follows; the wheel stops at 1x and 4x; Enlarge zooms on the centre; the larger file is requested only on zoom; a double tap zooms on a phone. The journeys ran against the container's Chromium, as before. Checked by eye at the same five sizes, zoomed and at rest, on `/branding`, `/archive/7769` and the Village gallery.

# Explorer sidebar and photographs · December 18, 2026

Branch `claude/explorer-sidebar-redesign`, stacked on `claude/interactive-landmarks` (pull request 30), which rebuilt the sidebar this work changes and is not merged. `claude/interactive-landmarks` was brought up to main at `471ff84` and merged in here. After that merge: typecheck, 217 application tests, the production build and all 82 Chrome journeys passed. Not deployed. `research/` was read and not changed, and no record, citation, source id, asset id, date or rights statement was edited.

- **Sidebar order.** The landmark story and the place panel now read the same way: back to all places and close, the kind of place, the name, the address, the state and the map's year, the featured photograph with its date, caption and credit, previews and "View all N photographs", the introduction, key facts, the timeline, nearby places, "Measurements and map notes" and "Sources and references" behind labelled disclosures, then community actions. Tampa General opens with its 1927 history; roof heights and lidar wait in the disclosure. A landmark with no photograph shows no frame at all. When a place is open the sidebar widens to `clamp(380px, 32vw, 520px)` so the first photograph is in view without scrolling at 1280 by 720 and above.
- **Photograph collection.** `src/components/gallery/collection.tsx` is used by both sidebars. The featured photograph keeps its proportions, the whole picture is the button that opens the gallery, and it carries a visible enlarge mark. Previews are 4:3 crops on purpose, so a row stays even; the gallery shows each one whole. Credits sit with each picture. A photograph taken in another year than the map's says so ("Photographed in 1934. The map is set to 1952."), and browsing never moves the year.
- **Gallery.** `src/components/gallery/gallery.tsx` is a modal `<dialog>`, not the browser's full screen, loaded only when first opened. The picture is uncropped at its own aspect ratio, with the caption below it, never over it: date and date note, title, photographer, archive credit, licence, the project's own archive page and the original at its archive. Arrow keys, prev and next buttons, thumbnails and swipe move between photographs; +, -, 0, the buttons, Ctrl+wheel, double-click and pinch zoom to 400%, and a zoomed picture pans and resets on the next one. Escape closes the gallery and not the place. Tab goes round the gallery's controls. Focus returns to the exact button that opened it. Photograph changes are announced. A picture that fails keeps its caption and navigation, and zoom is disabled for it. The old landmark lightbox is removed.
- **Phone.** Below 741px the sidebar is a full-width sheet over the map at half height, with a "More" and "Map" handle that expands it to 92%. Expanded, the map strip keeps only the selected pin, and its controls and years return when the sheet comes down. The sheet and the map scroll separately, with safe areas and dynamic viewport units. The gallery fills the screen, with its arrows under the picture.
- **Place panel.** Panel is a client component on the same sheet. A place with a landmark story makes "Read the landmark story" its main action. Browsing photographs no longer writes `?photo=` to the address, but `?photo=` still opens a place with that photograph featured, in its own year only. A plain building says that no history is on record for it and puts its measurements in the disclosure.
- **Dates.** Research writes full dates day first. `monthFirst` turns only the exact form "11 February 2023" into "February 11, 2023", as the rest of the site writes them; a month, a year or an approximate date is left alone.

Departures from the brief, and why:

- At 741 to 900px (a tablet held upright) the split view stays, with a 340px sidebar beside a 428px map, rather than the phone sheet. Both stay readable there, and the map does not jump under a sheet.
- The timeline appears only where research gives dated milestones (the five waterfront landmarks) or a built and demolished pair (the lost landmarks). The others have no dated events to show, and none were invented.
- "Copy link" sits next to the main action when there is one and in the community section otherwise.

What is honest to say about it:

- Library and Wikimedia pictures were checked in screenshots by fetching them outside the browser and handing them in; the headless browser itself is still refused. The tests check addresses, credits, records and the failed state.
- At 1280px the site header's logo and menu used to touch. Main's "Fit ten header links at every width" fixed that, and it came in with the merge below: from 1181px, where the menu folds, to 1280px the logo stands 24 to 26px clear of the first link, with no sideways scroll.
- The Village business-card gallery test (`buildings.spec.ts`) fails here as it does on `claude/interactive-landmarks`, waiting for thatssotampa.com, which this network refuses. The street walk test failed once at 390px and passed nine times in a row on both branches.

Typecheck, 182 application tests and the production build passed. Of 66 Chrome journeys (7 new in `tests/browser/gallery.spec.ts`, and the landmark, journey and archive journeys that used the strip, the lightbox and the place photo buttons rewritten), 64 passed in the full run, with the two failures above. Checked at 1920 by 1080, 1440 by 900, 1280 by 720, 768 by 1024 and 390 by 844: landmarks with ten, five, one and no photographs, the two longest names, the Bay Isle place in 1926 and 1952, a plain building, the gallery on a desktop and a phone, the expanded phone sheet, and the story without WebGL.

# Interactive landmarks · December 18, 2026

Branch `claude/interactive-landmarks`, from main at `65862c3` (after pull requests 27 and 29), and brought up to main at `471ff84` (the storm replay, `/branding`, `/values` and the Village photo batch), which it leaves as it was. With main's G04 and G05 and gaps R11 to R14 taken, the landmark catalog is G06 in [DATA_SOURCES.md](DATA_SOURCES.md) and its gaps are R15 and R16. Pull request open, not merged and not deployed. `research/` was read and not changed.

After the merge: typecheck, 217 application tests and the production build passed, and 74 of 75 Chrome journeys. The one failure is the Village business-card gallery, which waits on thatssotampa.com, as before.

- **One catalog.** `scripts/compile-landmark-catalog.mjs` (in `npm run catalog`, after the waterfront compiler) joins research batch 95xx with the 93xx waterfront batch into 24 landmarks: 17 standing, 4 transformed, 3 demolished, 10 featured. It writes a small index for pins, the directory and the homepage (about 41 KB) and a story file that is fetched when a story is first opened (about 108 KB). Each landmark has its scene position, the three nearest landmarks by great-circle distance, and photographs oldest first with date, caption, creator, repository, licence, credit line, image and record. The five waterfront landmarks keep pull request 29's facts, milestones, cautions and hand-set views. The other 19 get a view from the precision of their point. Pull request 29's exports and tests are unchanged. See G06 in [DATA_SOURCES.md](DATA_SOURCES.md).
- **Homepage.** Five pins on the illustration at desktop width (The Village, Roy Jenkins Pool, Peter O. Knight Airport, Merry Makers Club and a ghosted "Coliseum · 1925–67"), three on a phone. A pin opens the story on the page, without a jump. A band after Island stories, "Iconic Places & Lost Landmarks", has the ten featured landmarks north to south, with All, Standing and Lost filters. Each card opens the story and links to the landmark on the 3D map.
- **Story drawer.** One component for both pages: a side sheet on a wide screen, a bottom sheet with a handle on a phone. Lead photograph with its full credit and record link, or a typographic plate when it fails or there is none. Status pill and years, highlights, the story, a photo strip with a lightbox (arrows, Escape), "Fly to on 3D map" on the homepage, "See it in 1926" for a lost landmark on `/explore`, "Copy link", the three nearest landmarks and the sources. On `/explore` a note says what the chosen year shows.
- **/explore.** A landmark directory replaces the five-item strip and the place list: search (accents and case ignored, addresses included) and six categories, each row with a thumbnail and its status. On a phone it folds to a "24 Landmarks" pill. Pins label only the anchors at the island's full extent, more as the camera comes closer or a category is chosen, and always the hovered and the open one. A label moves to the left or stands down rather than cover another pin or label. Lost landmarks have a dashed sepia ring. In each year a landmark not yet built is hidden, and the three demolished ones stand until their year and are ghosts after it. `?landmark=<slug>` opens a story in any year and follows the back button. Old waterfront ids are rewritten to the new slugs. The airport, pool and Village place pins give way to their landmarks, and their place records stay one click away from the story.

What is honest to say about it:

- `/explore?landmark=marjorie-park` used to open the marina. It now opens Marjorie Park, whose slug it is. The marina is `marjorie-park-marina`.
- The two batches disagree about four Burgert photographs: their rights, and which of two shows the airport and which the seaplane basin. The stricter rights and the library's own titles are published, and both landmarks show both pictures (gap R16). The Spanish Apartments' Commons photograph has no named author.
- Davis Islands Park has no verified opening year, so it appears today only (gap R15). Three landmarks have no verified photograph.
- Positions are research points of the precision each states, from a parcel centroid to an FAA reference point. Before 2026 the pins stand on the coast of that year, as the house pins do.
- Every archival picture was seen only in its fallback state here: the library refuses a browser from this container (403), Wikimedia rate-limits it, and USF is not reachable. The tests check each picture's address, credit and record link, and the plate. Live photographs are to be checked on the preview.
- Checked in a browser with software rendering only. The pin layer adds 24 buttons, placed again only when the camera, the window or the filter changes. Frame rates on a real graphics card and phone were not measured.

Typecheck, 182 application tests (8 new, for the catalog: counts and bounds, the waterfront links, views, nearest, credits and addresses, privacy, years and search), 10 Python tests and the production build passed. Of 59 Chrome journeys (11 new in `tests/browser/landmarks.spec.ts`, and the four that used the strip and the place pins rewritten), 58 passed. The one failure is the Village business-card gallery, which waits for a photograph from thatssotampa.com, which this network refuses, as on earlier branches. The repository pins a newer Playwright than the container's browser, so the journeys ran against the installed Chromium. Checked at 1440 by 900 and 390 by 844: the homepage hero and band, the drawer on both pages, the directory open and folded, and `/explore?landmark=davis-islands-coliseum` in 1926 and today.

# Property values · December 18, 2026

Branch `claude/property-values`, from main at `d4aae40`. Research batch 96xx was on `research/property-values-96xx` and not yet on main, so that branch is merged in unchanged; nothing under `research/` was edited. Pull request open, not merged and not deployed.

- **Data.** `scripts/compile-property-values.mjs` (in `npm run catalog`) writes four ignored files to `public/data/property/`: island insights, 2,101 parcel records, 9,955 recorded deeds by folio and 1,986 simplified outlines (about 370 KB gzipped together). The build fails on any owner, party, mailing or deed-reference field, on any deed number, and on any folio of the 25 withheld parcels. It checks research's own counts (2,126 parcels, 10,053 deeds, 5,431 qualified, 475 teardown signals, the $4.53B total) before writing.
- **/values**, in the main nav after Houses and in the sitemap. "The $4.53 Billion Island": a two-sentence opening with the 1924 sale ($1.68M, $32.74M in 2026 dollars, against 58 Bahama Cir's $30.04M), three figures ($4.53B and 53% land, $1.20M median house at $469/sq ft, 3.95× waterfront premium) and an address search over every published parcel.
- **Parcel map.** A 2D canvas of today's outlines: Market value, $/sq ft and Teardown potential, with Era built and Post-Helene permits under "More views"; All, Waterfront and Interior, with a Filter popover for land use and era. Hover shows address, value and year built. Ctrl or ⌘ and scroll zooms, as do the buttons and a pinch once zoomed; at the whole-island view a finger scrolls the page.
- **Dossier.** A side drawer on a wide screen (the map makes room for it), a bottom sheet on a phone. Always shown: the 2026 value with its land, building and other split, the teardown badge and $/sq ft against the island median; qualified sales in a list and a sparkline in 2026 and nominal dollars, with non-sale transfers behind a toggle; three nearby recent sales that open their own record. "Tax & storm details" holds assessed and taxable value with the Save Our Homes note, size, lot, year built, waterfront distance, modeled Helene depth and demolition permit. `?parcel=<folio>` opens a record directly.
- **Story bands.** Ninety years of median house prices in 2026 or nominal dollars, with $/sq ft and sales volume, the 1924 opening-day lot average, the 2008 crash, the 2020–24 boom and Helene, and a table view. Same-house appreciation against teardowns, and the 26 months since Helene against the 24 before. A sortable table of 47 streets (top 10 first) that frames a street on the map, and four price ladders.
- **Header.** With /branding merged from main there are eleven links. They no longer fit beside the brand below 1181 px, so the menu button now takes over at 1180 px instead of 900 px. Above that the links share the room the brand and search leave (up to 860 px, at least 10 px apart), replacing the fixed gap and padding /branding added; its 14 px type and icon-only search now run to 1320 px instead of 1240 px. A sweep of every width from 901 to 1440 px found no horizontal overflow, at least 24 px between the links and the brand or search, and at least 13.6 px between links. The first version overflowed at 1240 px in CI and broke `/street`'s width check.

What is honest to say about it:

- The 25 parcels the county lists without an address are treated as public-records exemptions and drawn blank, though the record does not say which blanks are exemptions (gap R13). They are still in research's island totals, so the map counts 466 teardown signals and 184 demolition permits where the page's totals say 475 and 185.
- Hospital, airport, civic and commercial parcels are a neutral tone in the value, $/sq ft and era views. Their values are in their records.
- Median prices before about 1969 rest on fewer than ten sales a year and are drawn as open dots, off the line. $/sq ft at sale uses today's heated area, which a rebuild changes.
- The "rebuilt" multiple in the teardown card includes the cost of building the new house, and the card says so. The dry-zone price after Helene is 12 sales, and the card says that too.
- `/values` is a snapshot of the 16 Dec 2026 roll and deeds through 23 Nov 2026. The scheduled refresh in research's feed spec is not built (gap R14).
- The map was checked with a mouse and in phone emulation. Pinch and two-finger gestures were not tried on a real phone.

Typecheck, 198 application tests (10 new, in `tests/property-values.test.ts`) and the production build passed. Of 59 Chrome journeys (5 new, in `tests/browser/values.spec.ts`), 58 passed. The Village business-card gallery failed, as on earlier branches: it waits for a photograph from thatssotampa.com, which this session's network refuses. The repository pins a newer Playwright than the container's browser, so the journeys ran against the installed Chromium. Checked at 1440 by 900 and 390 by 844: the whole page, the dossier for 532 Severn Ave, 78 Adalia Ave, 36 Columbia Dr and 171 Barbados Ave, every lens, the filter popover, a street framed on the map, and the chart and table on a phone.

# Selling the Dream: /branding · December 18, 2026

Branch `claude/branding-exhibit`, from main at `d4aae40`, with research batch 97xx merged in unchanged from `research/branding-marketing-ephemera-97xx` (pull request 33, still open), because the exhibit compiles from it. `research/`, the homepage, the atlas, `/storms` and `/values` were not touched.

- **Data.** `scripts/compile-branding.mjs` (in `npm run catalog`) writes the ignored `src/content/branding.generated.json`: all 73 items with short titles, readable dates, the printed copy split from how it was read, design notes, credit, rights, the source record, the batch claims with their evidence class, and a reader caution where research left one. Pictures only for the 68 cleared items; the other 5 are link-only. The exhibit's curation (hero, chapters, four quotations, four panel captions) lives in the compiler and fails the build if a quotation is not in the dataset word for word. `src/content/branding.ts` types it and holds the archive filter. 11 tests in `tests/branding.test.ts`.
- **/branding**, in the main nav after Houses. A hero diptych (the October 1924 *Suniland* page and the Tichnor linen Davis Boulevard card); chapter one, the five *Suniland* pages in a row with one line each, the wordmark drawn unboxed and boxed in the site's type, the bird emblem and DPD seal marked as interpretations, and four verified lines of copy; chapter two, the 1924 Curteich dredging card with its four panel captions, the sales office, prospect bus, fountain and Coliseum shoot, then the pool rendering and two linen cards; then the archive.
- **Archive.** One control bar: category pills with counts, a search box, a quiet "Featured only" toggle. Cards carry the picture in a mat, a short title and a date, nothing else.
- **Lightbox.** `/branding?item=<asset_id>`, opened in place from any piece. Picture fitted or enlarged, printed copy, design and print notes, the record's claims with evidence labels, caution, maker, holder, credit, rights pill, "View original record" and "Copy link". Esc and Back close it; ← and → step through the run it was opened from (the five ads, chapter two, or the archive as filtered). A failed preview becomes a typographic plate.
- **Header.** Ten main links no longer fit the old spacing: from 901 to 1440 px the nav sat against the logo. The header nav now has its own tighter gap and keeps at least 14 px from the logo and the search, and below 1240 px its links drop to 14 px and the search loses its label.

What is honest to say about it:

- This container cannot reach the image hosts (USF, Internet Archive and Digital Commonwealth are refused by its network; the library refuses its browser), so every picture was seen only as its fallback plate. Layout, the lightbox, filters and keyboard were checked; the pictures themselves need a look on a preview deployment.
- The hero's two items also appear in the chapters, as the brief asks: the October ad in the run of five, the Davis Boulevard card among the linen cards.
- The wordmark diagrams are set in the site's type and say so. They are not facsimiles.

Typecheck, 199 application tests (11 new), 10 Python tests and the production build passed. Of 59 Chrome journeys (5 new in `tests/browser/branding.spec.ts`), 58 passed: the Village business-card gallery waits for a photograph from thatssotampa.com, which this session's network refuses, as on earlier branches. The repository pins a newer Playwright than the container's browser, so the journeys ran against the installed Chromium. Checked at 1440 by 900 and 390 by 844: `/branding`, `/branding?item=ast-9746` and the link-only `/branding?item=ast-2220`.

# Waterfront landmarks · December 18, 2026

Branch `fable/waterfront-landmarks`, from main at `f2bb605` and brought up to main at `a0c77a9` (the houses layer), which it leaves as it was. Pull request open, not merged and not deployed. `research/` and `src/app/village/` were read and not changed.

- **Landmark records.** `scripts/compile-landmarks.mjs` (in `npm run catalog`) reads research batch 93xx and writes the ignored `src/content/landmarks.generated.json`: five landmarks with facts, dated milestones, cautions and sources, four framing places, 25 measured buildings, six hospital wings, eight piers and two runways. All 27 photographs of `waterfront-media.csv` are used once, each from its repository's own address with its credit and licence. Tests fail on any address research did not verify and on any copied picture in `public/` or in Git.
- **Jump to landmark.** A strip on `/explore` (one folding button on a phone) flies the camera in 1.4 seconds to a chosen view of Tampa General, Marjorie Park Marina, the Yacht Club, the Seaplane Basin and Knight Airport, and opens a card: facts, a photo strip in date order, a timeline, what is measured and what is dressing, and sources. `/explore?landmark=tgh` opens one directly. A click on a wing, hangar, clubhouse, runway or court opens its landmark, and four landmarks have labels on the map. The card is fetched when first opened.
- **Tampa General.** The main complex stands on its six mapped wings at figures from the lidar summary (17.1, 20.9 and 35 m, with a crown at 42.3 m), with glazed bands, a louvred crown, rooftop plant and two helipads as dressing. The three garages show open decks. The south tower and the other towers keep their measured heights. The Taneja Tower is described and not drawn.
- **Harbours.** Finger docks hang off the mapped pier spines. The City marina has 32 berths and a cruiser-heavy fleet with a fuel dock. The yacht club is sail-heavy, with a dry-sail yard, three hoists, catamarans and dinghies. The Seaplane Basin has a two-lane ramp between its two mapped piers, trailers, kayaks, a sparse mooring field and sand at the dog beach. The whole fleet is one batched mesh: 221 boats, about 30,000 triangles and four draw calls with the docks, where there were 191 boats, 68,000 triangles and seven.
- **Airfield.** Runway paint at the published figures on the mapped pavement: side stripes, dashed centre lines, displaced thresholds with arrows and chevrons, and the numbers 4, 22, 18 and 36. The mapped runways are 1,092.1 and 819.4 m long against 1,092 and 819 m published. Taxiways have yellow centre lines, and the eleven hangars are clad in metal with doors.
- **Framing.** Clay courts with lines at the tennis complex, turquoise pools, a walk round the marina basin, joints and a shaded foot on the seawall cap. All of it is one polygon-offset film and one ground mesh: about 7,000 triangles in two draw calls.
- **Trees.** The rule-planted and lidar-crown oaks share the street trees' palette and leaf-spray build, so the two no longer differ at the East Davis crossings.
- **Year slider.** Everything above belongs to the present-day group. A landmark link with an earlier year opens no card, and the strip is hidden in earlier years.

What is honest to say about it:

- The wing levels are assumed. The lidar summary has one set of figures for the whole complex, and the tiles could not be reached from this session. The mapped wings overhang the City outline by up to about 22 m. See [DECISIONS.md](DECISIONS.md) and gap R09 in [DATA_SOURCES.md](DATA_SOURCES.md).
- Research places the boat ramp on the basin's west shore. The mapped courtesy piers and drive are on the east shore, and the ramp is drawn there. The card states both. The extent of the sand is not surveyed (gap R10).
- Runway and court paint follows standard patterns at published distances. It is not traced from a survey. Court colour, boats, trailers, docks, hoists and helipad positions are dressing, and `/about` and the map help say so.
- Library previews load from the library's IIIF rendition of each verified item, as the photographic register already does. Wikimedia and USF pictures load at the size research verified, which is the full file, lazily.
- A close oak costs 1,048 triangles where it cost about 660. A close view of 300 m draws about 800,000 triangles of greenery against a tested limit of 900,000. The far view is unchanged at about 238,000.
- Checked in a browser with software rendering only. Frame rates on a real graphics card and a real phone were not measured.

Typecheck, 174 application tests (13 new here, for the landmark records, the views, the runway and court paint and the rebuilt harbours), 10 Python tests and the production build passed on the code merged with main. Of 48 Chrome journeys (2 new here, for the strip, the card and the phone layout), 47 passed: the Village business-card gallery waits for a photograph from thatssotampa.com, which this session’s network refuses, as in earlier sessions (it passed once here, on a run before the merge). This repository pins a newer Playwright than the container's browser, so the journeys ran against the installed Chromium with software rendering. The photographs were checked two ways once the session's network allowed the library and Wikimedia hosts. Asked for directly, all 22 library renditions answer 200 with a JPEG. In the test browser one Wikimedia picture loaded in its card, with its date, credit and licence; three were refused by Wikimedia's rate limit on this container's address (429), and the library's firewall refuses a browser from this container (403), exactly as it does for the photographs already published on `/archive`. Those strips were seen in their fallback state, with date, title, credit and link. The one USF picture could not be reached at all. A reader's own browser was not tested. Checked at 1440 by 900 and 390 by 844: the five landmark views and cards, the folded strip, the East Davis crossings and 1926.
# D. P. Davis and Davis-era houses · December 18, 2026

Branch `claude/dp-davis-houses`, from main at `f2bb605`. Not merged and not deployed. `research/` was read and not changed.

- **Data.** `scripts/compile-dp-davis-houses.mjs` (in `npm run catalog`) writes `src/content/dp-davis-houses-compiled.json`: 52 houses with slugs, the three nearest tier 1 or 2 houses by great-circle distance, credited photographs oldest first, a lead photograph, first owners to 1935 only, costs with their source, conflicts in plain words, the program timeline and counts kept apart by tier. 9 tests hold the publication boundary: no folio, owner after 1935, status basis, notes or file name, no photograph outside the checked list, and no tier 2 or 3 house called a D. P. Davis house.
- **/houses**, in the main nav after The Village. Above the fold: the headline, a survival strip (6 documented D. P. Davis houses, 14 National Register Davis-era houses, 6 of the 20 demolished since 2015 and 1 more probably lost, both of Davis's own homes gone in 2024 and 2025, 0 locally landmarked single-family houses) and "Explore on the 3D map". Then Davis's two homes side by side, the program in brief with the open 55, 60 or 64 house count, six street scenes, a 1924 to 2025 timeline with era filters, the 20 documented houses with pill filters kept in the address (`?tier=`, `status=`, `architect=`, `decade=`), and a closed "Research frontier" table of the 32 unverified houses.
- **/houses/[slug]**, 52 static dossiers: tier badge, current and historic address, status with demolition permit, year, cost and source, architect, builder, first owners, "Fly to house on 3D map", photographs with full credits, an optional Street View embed for standing houses when `GOOGLE_EMBED_KEY` is set, the record, preservation, open questions, the three nearest documented houses and every source.
- **/explore?layer=houses.** A switch in the atlas panel. Tier 1 pins in terracotta with a gold ring, tier 2 in teal, a demolished house hollow with its year and a dashed ghost ring on the ground. A year slider from 1924 to today: a house appears once built and turns to a ghost after its demolition permit, so 2014 to today shows the recent loss. Tier 3 is off by default behind its own checkbox, drawn as small dashed marks with its own legend entry. A pin opens a preview drawer (photograph or plate, tier, status, year, cost, architect, "Read house dossier") and `&house=<slug>` keeps it.

What is honest to say about it:

- Only the 6 tier 1 houses are called D. P. Davis houses, anywhere. Tier 3 is always "Davis-era house (builder not yet verified)".
- Positions are 2026 parcel centroids, good to about 15 m. Before 2026 the map shows the coast of that year with today's pins on open ground, and the panel says so.
- 53 Aegean Avenue's demolition is unconfirmed and shown that way. 32 Aegean Avenue has no recorded architect or cost.
- This session's network blocks the library and Wikimedia image hosts, so every photograph was seen only as its "Preview unavailable" fallback with its credit. The Street View embed was not seen live (no key here).

Typecheck, 161 application tests (9 new), the production build and 45 of 46 Chrome journeys passed (5 new in `tests/browser/houses.spec.ts`). The one failure is the Village business-card gallery, which needs a photograph from a host this network refuses, as on earlier branches. Checked at 1440 and 390 pixels: `/houses`, the dossiers for 36 Aegean Avenue (standing) and 116 W Davis Boulevard (demolished), and `/explore?layer=houses` today, in 2014 with tier 3 on, and with a house open.

# The 3D map, dressed and navigable · December 17, 2026

Branch `fable/3d-map-overhaul`, pull request 26, from main at `4a1119e` and brought up to main at `e1552d0`. The owner asked for it to be merged once GitHub's checks pass. `research/` and the Village pages were not touched.

- **Street.** The 338 lidar paint fragments on East Davis are fitted into about 100 clean strokes: double yellow centre line, lane lines, stop bars and parking bays at one pitch, cut at the kerb, none crossing another. Paint, crossing lines and paving joints lie as a film on the paving and draw without flicker. The three crossings are brick pavers inside concrete bands, with corner beds and shrubs. Lamps, stop signs, sign posts, bins and picnic tables were rebuilt. Street trees have limbs and leaf sprays; palms have bowed trunks and hanging fronds.
- **Water.** A shader with four scales of drifting ripples, sun glint and flecks, and colour by distance from the shore: turquoise in the canals and basins, deep blue in the bay, a pale line at the seawall.
- **Buildings.** Seventy-two tall flat-roofed buildings step up to their measured tops, Tampa General in three tiers to 42.3 m. On the web map the island's buildings carry restrained stucco and roof tones, parapet rims, rooftop equipment and window bands on the larger blocks. The record and the Blender exchange stay plain.
- **Light.** One warm sun with soft shadows that do not crawl as the map moves, sky fill, haze over the far bay, and contact shadows under buildings in a close view.
- **Greenery.** About 2,300 oaks, 1,700 palms, 5,700 shrubs and 170 hedges planted by rule, each kind one instanced mesh, in a plain form from afar and a detailed one up close.
- **Waterfront.** The mapped piers, and for atmosphere finger docks, pilings, 191 moored boats (sloops with masts, cruisers, runabouts, skiffs) and mooring buoys at Marjorie Park, the yacht club and along the canals: 68,000 triangles in seven draw calls.
- **Camera.** Damped everywhere. Drag or middle-drag to move, right-drag or Shift-drag to turn and tilt, wheel to the pointer, W A S D and arrows to glide, double click to fly there, a compass button that faces north, a collapsible controls list. Tilt and bounds are clamped.

What is honest to say about it:

- The dressing is not evidence. `/about`, the map help and a measured building's panel say so. See [DECISIONS.md](DECISIONS.md).
- The stepped roofs have measured heights and assumed positions, and say "schematic". Reading the real tiers needs the lidar point tiles, which this session could not reach. That is the next step for the hospital.
- No bench and no street-name blade was added: the survey lists no bench on East Davis, and signs are lettered only from a dated reading.
- Water depth is distance from the shore, not a sounding.
- The work was checked in a browser with software rendering only (no graphics card here). On such a machine the water is held still and trees keep their plain form, by design, and the first load is one to two seconds heavier than main. Frame rates on a real graphics card and on a real phone were not measured.
- The trees of the surveyed street and the rule-planted trees beside them are two different drawings and look it at the crossings.

Typecheck, 152 application tests, 10 Python tests, the production build and 40 of 41 Chrome journeys passed on the merged code in this session. The one failure here, the photograph gallery on a Village business card, needs images from library hosts this session's network blocks; GitHub's own run of the checks passed in full. One journey was corrected: the Village transect clicked its next point before the first record had opened. Checked at 1440 and 390 pixels: the whole island, Tampa General, house roofs, Marjorie Park, the yacht club, the East Davis crossings from above and on foot, and 1926.

# Storms · December 17, 2026

Branch `claude/storms-page`, from main at `5f26027`. Not merged and not deployed. `research/` and `src/atlas/` were read and not changed.

- **/storms**, linked from the main nav and from a new "Storms and surge" band on the home page. Four headline figures, each tagged measured, modeled or recorded as ANIMATION_SPEC asks.
- **A century of storms.** All 23 storms in the research history. A map of the 22 best tracks on a Natural Earth coastline, with 50 and 100 nm rings, the six-hourly fixes and the interpolated closest approach; a strip of every storm by year and distance; the research's water levels, island effects, evidence class and sources for the one selected; and a table view.
- **Helene and Milton at the gauges.** Hourly readings at five CO-OPS gauges in NAVD88, with the predicted tide, the band of the island's ground, the six-minute peak (8.05 ft) or low (−4.78 ft), a keyboard crosshair and a table.
- **Which parts go under.** The 4 m flood raster drawn on a canvas at any level from 1 to 10 ft, with each storm's East Bay peak as a preset and Helene's night played from the hourly East Bay record. The research's own 2 m area and depth figures are in a table, and quoted in the text. The spec's modeled-water label is on screen. Beside it, peak water against NFIP claims for five storms, and Helene's claims per 100 policies in each block group.
- **After the water.** Full-demolition permits by year, 2005 to 2026, against the 2006 to 2023 average (22.2), and running totals since Helene of lots with a demolition permit (185) and with a new-house permit after it (100). The permit data has no floor heights, so the page says the federal elevation rule and counts permits, not heights.
- **Data.** `scripts/compile-storms.mjs` (in `npm run catalog`) writes `src/content/storms-compiled.json` and `public/storms/flood-threshold.png`, both ignored like the other projections. It reads parcel centroids only to pick the island out of the raster, and refuses any folio, address, permit number, permit wording or owner field. The island mask comes to 852.5 acres against research's 858.3; the 4 m map runs a point or two wetter than the 2 m figures, and the page says so.
- **Basemap.** `data/basemap/gulf-coast.json`, prepared by `scripts/prepare-coast.mjs` from Natural Earth (public domain). Registered as G02 in DATA_SOURCES.md.

Not built from the spec: the wind field, the county outage curve (quoted in the limits only), the parcel-by-parcel flooding and the demolition fade-out, which would need parcel geometry on a public page. Typecheck, 132 application tests (11 new), the production build and 40 of 41 Chrome journeys passed (6 new for /storms). The one failure, the Village business-card gallery, waits for a photograph from thatssotampa.com, which this sandbox's network refuses; it does not touch this change. Checked at 1440, 1100, 905 and 390 pixels.

# The Village by building · December 17, 2026

Branch `claude/village-buildings`, up to date with main at `bc70b17`. Not merged and not deployed. `research/` was read and not changed.

- **Home page.** "The Village" sits under "Island stories" as its pair: three buildings with a dated photograph, who is there now and how many businesses are on record.
- **/village.** The panel lists all 18 buildings in street order, with a filter over every business past and present. The list and the map highlight each other.
- **A building.** Selecting one widens the panel to 47 percent and recentres the map on it. It shows who is there now, every business before, the building's own changes, the gaps and the sources. `/village?building=bld-0005` opens it directly, and older links by map footprint or place still work. On a phone the story is a sheet below the map.
- **Data.** `scripts/compile-village.mjs` now reads the occupancy timeline, the gaps and the photographs that may be reused. All 88 Village rows of the timeline appear, with two catalog records it leaves out. Two rows belong to buildings outside the Village (occ-0091 at bld-0015 and occ-0056 at bld-0035) and are not shown.

Fourteen of the 18 buildings have no photograph that may be shown, and have a plain plate with the address. The project has no lint command. With software rendering (`SOFTWARE_GL=1`) the two "Walk East Davis" tests fail now and then, on main as well as here: a key press on the walk slider is sometimes not saved to the address.

The panel's links into the memory-sharing preview use `Invite`, so a hosted site draws none of them. Typecheck, 100 application tests, the production build and 32 Chrome journeys passed on the merged code. Checked at 1440 and 390 pixels. See [DECISIONS.md](DECISIONS.md) for the wording rules and [RESEARCH_FEEDBACK.md](RESEARCH_FEEDBACK.md) for what research could settle.

# Airport story • December 17, 2026

Expanded [Peter O. Knight Airport](http://127.0.0.1:3182/stories/an-airport-on-the-bay) with three USF previews, coverage of the 2012 C-17 diversion and the earlier commercial terminal. [Source notes](stories-sources.md) preserve three opening dates and the missing newspaper original. Typecheck, 24 application tests, 10 Python tests, research validation and checksums, build and 17 browser journeys passed. All three images loaded at 1440 and 390 pixels. Local airport revision only.

# Land bust • December 17, 2026

[The year Davis Islands ran out of buyers](http://127.0.0.1:3182/stories/1926-real-estate-bust) adds three property histories and two aerials. [Source review](stories-sources.md) records the competing interpretations of the $4 million figure and missing original classified. Corrected the two related essays. Catalog validation, checksums, typecheck, build, 24 application tests, 10 Python tests and 17 browser tests passed. Checked live image loading at 1440 and 390 pixels. Local only.

Merged the timeline, build-out and streetscape research. Story records moved from the overlapping 42xx range to 82xx. Public story IDs and paths are unchanged.

# City auction • December 17, 2026

[The park Tampa sold by the lot](http://127.0.0.1:3182/stories/1954-city-auction) is the eleventh local story. [Source review](stories-sources.md) distinguishes the reported figures from verified arithmetic and records the missing Tribune pages and sale map. Typecheck, 24 application tests, 10 Python tests, catalog and checksum checks, build and 17 Chrome journeys passed. Inspected at 1440 and 390 pixels. No deployment.

# Story source review · December 17, 2026

[Hattie’s review file](stories-sources.md) maps the three essays to records and rights, with two scans. Removed the outbound date, distinguished the Tampa report from the loss and added George’s Paris stop. Swim details from indexed text are marked unconfirmed. The city auction is the next research choice. Typecheck, build, 24 application tests, 10 Python tests, catalog validation, manifest and 17 browser journeys passed locally. No deployment.

# Island stories · December 17, 2026

[Island stories](http://127.0.0.1:3182/stories) now has ten essays. The newest three lead the collection and homepage on the local `codex/island-stories` branch. No public deployment or production connection.

- [The disappearance of D. P. Davis](http://127.0.0.1:3182/stories/disappearance-of-d-p-davis) follows the October crossing from the New York sailing notice to George’s trip home. The ship and harbor views are period illustrations. The pier remains unconfirmed. The later deck plan is dated in the notes. Keep the disputed date, witness accounts and theories distinct pending the ship log and inquiry.
- [The last crowd at the Davis Islands Coliseum](http://127.0.0.1:3182/stories/davis-islands-coliseum) pairs the towers on Chesapeake with Gandy’s demolition photograph. The fire and subsequent demolition fit the existing resolution of cfl-0040. The date of conversion to bowling remains open in cfl-8241. Look for contemporary advertisements and deeds.
- [The Olympian who swam around Davis Islands](http://127.0.0.1:3182/stories/helen-wainwright) links back to the Davis story at the signing photograph. The Manchester Evening Herald of April 26, 1926, p. 10 supplies the reported distance, time, conditions and local teaching. Indexed newspaper text was available. The direct PDF returned 403, so the public citation points to the archive search with issue and page. The exact route and swim date remain unverified.

The [story catalog](research/stories/catalog) adds 44 claims, 23 sources and 12 credited web previews in this batch. Ten are public domain in the US. The two Gandy photographs carry creator, original title, source and CC BY 3.0 links. The catalog compiler checks approved filenames, credits, licensing, source links and file hashes. The site also uses the library’s dated copy of the contract signing.

TypeScript, 24 application tests, 10 Python tests, schema validation, research checksums, the production build and all 17 browser journeys passed with CHROME_CHANNEL=chrome. Checked all essays with scripts disabled at 1440, 390 and 320 pixels. Reviewed the index and new articles in Chrome at 1440 and 390 pixels with images enabled, including the related links and demolition caption. Local captures and working sources stay outside Git.

# Island stories · December 16, 2026

The local branch `codex/island-stories` starts from GitHub main at `e30146c`. [Island stories](http://127.0.0.1:3182/stories) now leads with [Roy Jenkins Pool](http://127.0.0.1:3182/stories/upstairs-for-a-swim). The five original URLs and saved IDs remain intact. New stories cover the [first land sale](http://127.0.0.1:3182/stories/first-land-sale) and [Tampa General during three hurricanes](http://127.0.0.1:3182/stories/tampa-general-in-a-hurricane). Each passage has expandable sources. The reader can continue to the next essay without a map or JavaScript.

The [story catalog](research/stories/catalog) adds ten claims and three sources. City records support construction in 1929. The first public swim is still undated. The pool plans and deck entry details come from Kite-Powell’s account. The land sale retains the 300 and 306 counts and name variants. The connection between the market at Bay Isle and Pete’s remains open. The [essays](src/content/essays.ts) are editorial retellings. Automated checks verify references, labels, rights and links, while wording requires editorial review. The site now selects 72 claims and 13 public domain photographs, including the January 1925 Franklin Street view. The three chapter illustrations are decorative.

Type checking, 24 application tests, 10 Python tests, schema validation, research checksums, the production build and 17 Chrome journeys passed. Used CHROME_CHANNEL=chrome because Playwright’s default Chromium build was absent. Checked every essay and expanded notes with scripts disabled at 1440, 390 and 320 pixels. Reviewed live library images and local screenshots at 1440 and 390 pixels. No deployment or production connection.

# Shared website integration · December 16, 2026

Combined the research site with the About redesign already merged on GitHub at `38e2079`. Kept its illustrated sections and six timeline scenes. The timeline now cites the catalog for the island names, first sale, garage, airport fill and market. The pool opening remains a question. The sale entry uses the supported lot count and duration from `clm-0055`. Its citation mentions a different sale total, so the amount is omitted.

The combined edition passed type checking, 23 application tests including nine build-time evidence tests, five Python tests, a production build and 14 Chrome journeys. The catalog validator reported no errors or warnings. Reviewed the About timeline at 1440 and 390 pixels. No files in `research/` changed. The repository’s main workflow validates changes without a deployment step.

# Milestone 3 · Research and The Village · December 15, 2026

Local branch `codex/research-site` starts at `c3a793d`, after the owner merged both research submissions. The About page corrections are separate in `9306cd0`. The website integration is in `5778ca0`. No merge, deployment or change to `research/` is included here. The following milestone supersedes the earlier walkthroughs.

## Review locally

- [Business and unit records](http://127.0.0.1:3030/village/records) show five businesses, five occupancy records and two unit groups. [The Village in 1952](http://127.0.0.1:3030/village?year=1952) demonstrates a dated observation. Search also links to businesses without a map position.
- [Bay Isle](http://127.0.0.1:3030/places/bay-isle-building), [the two hotel sites](http://127.0.0.1:3030/stories/two-hotel-sites) and [the early names](http://127.0.0.1:3030/stories/making-the-islands) preserve conflicting evidence. The [source register](http://127.0.0.1:3030/sources) includes an offline court citation. The [archive](http://127.0.0.1:3030/archive) links to 12 public domain photographs on the library’s host.
- [Chart traces](http://127.0.0.1:3030/explore?year=1879) and the [approximate plan](http://127.0.0.1:3030/explore?year=1927) use separate periods. The modern pool model stays illustrative. All historical narratives use catalog claims and source links. The local editor stores private proposals, and approved community memories remain labeled as personal recollections.
- See [the intake review](INTAKE_REVIEW.md) for all 27 potential conflict pairs, 33 flagged claims, four sequence flags, the comparison of the original twelve photographs, withheld facts and specific questions for the researchers.

## Verification

All 19 deliveries and 110 candidates staged successfully. Research schema validation reported zero errors or warnings. Type checking, 22 application tests, five Python tests, the production build and 14 Chrome journeys passed. Eight of the application tests also run as a required prebuild check. The build generated 38 static pages. The browser suite uses a disposable store. The separate PostGIS migration smoke test was not run this time because the local PostgreSQL installation lacks PostGIS. No database migration changed.

All twelve real previews loaded in Chrome. Additional checks covered 18 pages at nine widths from 320 to 1440 pixels, with no horizontal overflow, broken links among 35 internal destinations or browser exceptions. Screenshots are kept in the ignored `.local/screenshots/` folder.

## Remaining work

The research team can review the [flagged records](INTAKE_REVIEW.md#findings-for-the-research-maintainers), identify individual commercial suites and supply catalog support for the pool chronology and omitted photographs. Story questions, ordering, controls, modern location anchors and the illustration are editorial. Keep new historical prose in catalog claims. The build checks structured statements and linked records. Free-form editorial text still needs human review.

# Milestone 2 · Local landmark walkthrough · December 15, 2026

The [shared baseline](https://github.com/Belfiore/thedavisislandsproject.com/commit/75e2fafe74142fba5b0a091aa7e6cdfa74ba8d57) passed [GitHub checks](https://github.com/Belfiore/thedavisislandsproject.com/actions/runs/49627805041), including the PostGIS migration. All 65 baseline files matched the local Git objects. Keep using the latest `main` in [Belfiore/thedavisislandsproject.com](https://github.com/Belfiore/thedavisislandsproject.com) for research branches.

## Available in the local edition

- The [pool](http://127.0.0.1:3030/explore?place=roy-jenkins-pool&year=2026) has a selectable [close-up model](POOL_MODEL.md) based on two modern basin polygons and three nearby structures. It falls back to the simple footprint geometry at a distance. A modern shoreline and dated markers remain the only spatial reference for earlier years.
- The [archive](http://127.0.0.1:3030/archive) contains 12 credited photographs from 1926 through 1956. Filter, sort, enlarge or search by caption, year, print or negative. A [1930 competition](http://127.0.0.1:3030/archive/4604) links to its dated place and map view. The atlas accepts photos for that place through the selected year. Bookmarks for places, stories and photographs stay in the browser.
- The [local review walkthrough](README.md#try-local-editorial-review) covers optional anonymity, consent, editing, withdrawal, publication, taking a memory down, private corrections and sourced key-date revisions. Each correction requires a separate editorial decision. The original entry remains visible in the revision history. The local store is separate from both the shared catalog and the PostGIS research archive.

## Verification

Type checking, 15 application tests, five Python intake tests, the production build and ten Chrome journeys passed locally. Three repetitions of the archive and mobile bookmark journeys passed after adding a wait for navigation before reloading. Browser checks use a disposable database and separate reader, editor and contributor contexts. Verified that pending, edited and withdrawn memories, private corrections and private revision reasons stay out of reader responses.

Reviewed the pool at 1440 × 930 and 390 × 844, the 1930 view, photo detail, archive filters, contribution form, editor sign-in and tablet navigation. Captures are in `.local/screenshots/`. Node 23.7 reports experimental SQLite support and the test runner reports a Three.js CommonJS deprecation. The browser renderer uses ES modules. Fresh installs target Node 24.

## Remaining work

The pool architecture is illustrative. Source plans, opening documentation and measured detail are still needed. No historical geometry has been inferred from current outlines. The local editor is a single-machine preview. Public accounts, multi-editor permissions, uploads, cloud backups and public submissions remain disabled. Next, prioritize the [Village storefront and occupancy evidence](DATA_SOURCES.md#open-research-gaps) for 230, 232 and 238 East Davis Boulevard while pool research continues independently.

# Milestone 1 · December 15, 2026

## Ready for local review

- The Next.js application runs on loopback. The homepage, search, five place records, four photo essays, About and directory work without a map connection. Six credited Burgert Brothers photographs link to library records. The illustrated cover is separate from the geographic reconstruction.
- The island and Village share 2,077 modern OSM building footprints, two land polygons, 648 lines and 35 areas. Buildings and named landmarks are selectable. The pool water and entrance resolve to the same place record. Selection, historical date and Village mode use URL history.
- The atlas offers 1930, 1939, 1952, 1965, 2014 and a 2026 snapshot. The Village offers 1952, the present and a future view with an explicit evidence gap. Search covers curated addresses, tenants, names and story titles.
- The private schema, migration, SQL smoke checks, review-only intake, [source register](DATA_SOURCES.md) and [external handoff](RESEARCH.md) are ready. No live database is connected.

## Verification

Local Node 23.7 and npm 10.9 on macOS. The repository targets Node 24 for fresh installs. TypeScript and the production build passed. Six application tests, five Python intake tests and five Chrome journeys passed. The final browser suite passed twice consecutively. It covers date-link persistence, live rotation and selection, history navigation, a missing geographic layer and reduced-motion mobile navigation. The schema and rollback assertions passed on disposable embedded PostgreSQL/PostGIS. Native PostGIS was unavailable locally. The [first CI run](https://github.com/Belfiore/davis-islands-project/actions/runs/49480450436) passed from a clean install on Node 24, including a separate PostgreSQL 16 / PostGIS 3.5 service and Chromium browser tests.

Desktop and phone screenshots were inspected, including the homepage, Village, island, pool, directory and editorial views. The 820 px tablet layout was also inspected. Local captures live under `.local/screenshots/` and are excluded from Git. Adjustments included title contrast, mobile framing, neighborhood detail and marker collisions. Geographic re-extraction matched the checked-in file byte for byte.

## Limits and next work

The current model is a proof of concept. Heights are unverified, windows and trees are illustrative, storefront matches are approximate and the pool lacks a surveyed architectural model. Earlier views show dated evidence on a clearly labeled modern coastline. No historical land changes or historic building geometries have been verified. The directory does not cover every address. The prototype makes no claims about unverified vacancies, tenants or upcoming developments.

Physical mobile GPU performance, accessibility with assistive technology, label density under arbitrary rotations and precise geographic registration need further testing. No production hosting, authentication, public submissions, editor UI, alerts or live business feeds are enabled. Next, complete the [Roy Jenkins Pool milestone and independent assignments](ROADMAP.md).

## East Davis street study

On `codex/east-davis`, the present-day Village has a 346 m walk between the two supplied crossings with 11 stops, a distance slider and selectable detailed buildings in the atlas. The website and an editable Blender scene share geometry. No cars are modeled. See [the source notes and rebuild steps](EAST_DAVIS.md) for the field checks still needed. All research was read-only. No research PR was merged.

TypeScript, 25 unit tests, the local production build and all 16 browser tests passed with Chrome, including 390 and 1240 px walk tests. The scene was rendered locally using Blender 5.2.6. Physical phone performance and a façade-by-façade photographic survey remain open. No deployment.

The distance slider now saves its position to the address after a 200 ms pause. Previously a long drag exceeded Safari’s limit on history updates and crashed the page. A browser test reproduces the limit.

## Research baseline

The shared repository is now [Belfiore/thedavisislandsproject.com](https://github.com/Belfiore/thedavisislandsproject.com). The previous repository is preserved. Research agents can branch from main using the [handoff format](RESEARCH.md) and [gap register](DATA_SOURCES.md). Website feature development continues on separate branches.

## Platform pass · 2026-12-16

Branch `claude/platform-pass`, built on `codex/east-davis` with `main` and the Village architecture research merged in. Not pushed, not deployed. `research/` was read only; open questions are in [RESEARCH_FEEDBACK.md](RESEARCH_FEEDBACK.md). The audit that preceded the work is [AUDIT.md](AUDIT.md) and the choices made are in [DECISIONS.md](DECISIONS.md).

**Street accuracy.** All 18 research buildings, both sides from 201 and Bank OZK to Kiki's, are drawn from one record (`src/atlas/street/record.ts`): the City outline, the lidar wall height, and one look per dated view with the view's id, its date and a confidence level for facade, colour and signage. The per-building `switch` and the hand-entered elevation table are gone. Lettering appears only for a business research saw there that year.

**Time.** The Village takes any year from 1925. A look is never carried back before its first dated view. Years without one show a plain block, and years before a building is recorded show nothing. The timeline marks storms, land sales and building events, including the Coliseum fire of January 1967.

**Connections.** Selecting a storefront, on the map or at street level, shows how it is drawn and from which views, each business recorded at the address with dates, evidence class and sources, recorded changes, and a "Photo wanted" marker where no dated photograph exists. For 2024 the Village shows Hurricane Helene's measured gauge curve and the modelled depth at each building, labelled apart.

**Quality.** The present-day street fell from about 181,000 to 119,000 triangles. Building meshes are cached by state, and the roadway is built once, so dragging the year does not rebuild the scene. Every building is reachable from a keyboard list. Timeline and storm buttons are 44 px. The storm animation is hidden when reduced motion is requested.

**Checks.** `npm run typecheck`, `npm test` (45 tests), `npm run build` and `npm run test:e2e` (21 browser tests with Chrome, at 390 and 1240 px) pass.

**Blender.** The editable scene was rebuilt from the 2026 street with Blender's `bpy` 5.2.6 module, installed into `.local/bpy` (outside Git). `.local/east-davis/East Davis.blend` holds 18 building collections, each with its research id, matched views and confidence levels, and seven numbered cameras. All seven renders were regenerated and inspected. The previous file and renders are kept in `.local/east-davis/previous/`.

**Not done.** No Street View key was set, so views were checked by eye in a browser and never stored. Bay Isle's court and the less visible fronts remain approximate. Milton, storm tracks, outages and demolitions are not built. Three audit reader reports (street, interface and journeys) did not return and were covered by direct inspection instead. Physical phone performance and a screen-reader pass are still open.

## Merge with the first street study · 2026-12-16

`codex/east-davis` (0916514) is merged into `claude/platform-pass`. Not pushed. Both models were rendered from the same 23 cameras, one or more per building, and compared. The sheets are in `.local/east-davis/compare/`.

**Shared walls.** Ten pairs of neighbours now touch in the present street. Their facing walls stand on the parcel line from `research/datasets/architecture/village-parcels-hcpa-2026.geojson`. The City outline is unchanged in the data, and every moved wall is marked as an interpretation on the building, in the panel and in the Blender collection. Years before 2026 are not affected. (Changed on 2026-12-17: each wall now closes from the year of its own evidence. See "Shared walls by date" below.)

**Detail restored from Codex.** Oak canopies are back to full density. Every building has a parapet and coping inside its surveyed height. Café tables are back at 212, the Village Shops, Oggi and the Bay Isle corner. 234–236 has its upper awnings and a sign that is no longer hidden behind the shop wall. 340 carries its number. The slot between 205 and 207 is closed. The Bay Isle view uses Codex's framing.

**Kept from this branch.** Measured outlines and lidar heights, dated looks, the sign rule, provenance on every building, and the building-specific fronts for the fourteen buildings Codex drew as generic shop rows.

**Checks.** `npm run typecheck`, `npm test` (48 tests), `npm run build` and `npm run test:e2e` pass. The Blender scene and its seven renders were regenerated.

**Waiting on the street survey.** `village-signage-2026.csv`, `village-trees-2026.csv`, `village-streetlights-2026.csv` and `village-adjacency.csv` are not in `research/datasets/architecture/` yet. Tree and lamp positions, table positions and colours are still read by eye from the dated views. The compiler prints a notice when the adjacency file arrives.

## Overnight pass: match the real street · started 2026-12-17

Scope: East Davis Blvd 200 and 300 blocks plus one block on every side (Bosphorous Ave to Chippewa Ave, Como St to Channel Dr). Present day only. Branch `claude/platform-pass`, not pushed. This list is updated after every commit, so the last ticked line is where work stopped.

- [x] **Step 0 · Backup and merge.** `.local/east-davis/` copied to `.local/east-davis-backup-2026-12-17/`. The Codex comparison is in `docs/scene-merge-notes.md`. `codex/east-davis` was already merged on 2026-12-16 (`3d60da0`).
- [x] **Hattie's survey merged.** `research/village-frontage-signage` appeared on GitHub at the first fetch and is merged (`780932d`). Its files are under `research/datasets/streetscape/`, not `datasets/architecture/`. `npm run catalog` now also compiles them to `src/content/streetscape.generated.json`.
- [x] **Step 2 · Shared walls from the survey.** Nine pairs touch (survey rows adj-6201 to 6207, 6209, 6210). Four real gaps stay open. **215/219 is left open and flagged**: the brief lists it as touching, the survey found open ground in part of the gap and marks it unclear. The panel says "Not settled" on both buildings.
- [x] **Step 1 · Invented blocks removed, real outlines and lidar heights in.** `data/scene/buildings-2026.json` holds 247 buildings: the 18 Village buildings (research outlines and research lidar heights, joined to their `bld-` and `unt-` ids) and 229 around them. Outlines: 204 City of Tampa, 15 OpenStreetMap where the City has none (flagged), 10 traced from the lidar where no layer has one (flagged, interpreted). Heights: 246 are the median 2025 lidar roof return above the ground beside the building; one (`city-3299`) has no roof in the lidar, is on the County roll as one storey, and is drawn at 1 × 3.2 m as an estimate. Roof form from the lidar with a confidence. **Removed:** all 202 mapped OpenStreetMap blocks inside the covered area, for the present day (the Roy Jenkins Pool keeps its own landmark model). They were drawn at OSM height tags that nothing measured: 173 of the 185 that sit over a real building stood more than 2 m too tall (median drawn 12.4 m, median measured 5.5 m). The block behind Margaritas (way 522963129) was drawn 18.2 m tall; the house there measures 5.7 m. Eight stood where the 2025 lidar shows no building at all (ways 522962319, 522962321, 522962523, 522963024, 522963088, 522963530, 522963694, 1099431558) and nothing replaces them. The full list, with old and measured heights, is `docs/scene-removed-blocks.md`. The invented window grids and stand-in street trees are also gone from the covered area; 1,025 tree crowns found in the lidar stand there instead, as instances. Earlier years are untouched. Not drawn: 18 small roofs (30 to 60 m²) the lidar shows with no outline in any layer, listed under `gaps` in the data file.
- [x] **Step 3 · Signs, colours and facade detail from the survey.** For 2026 the survey is laid over the newest look of 15 buildings (`src/atlas/street/today.ts`); 205–209 and 340 keep the owner's own later fronts. All 42 sign rows are accounted for: 36 are drawn (27 lettered, 9 as plain panels in their colours) and 6 are not drawn, each with a stated reason. Five panels are plain because their words were last read in April 2022 and nothing later confirms the business: the 201 fascia, the 218 awning valance, the 215 C panel, the 230 post sign and the 211 window lettering. Colours follow the survey, slightly muted. Facade corrections from the frontage notes: striped awning on five white piers at 212, parapet band and white piers at 210, stepped parapet and two numbered wood doors at 211, white awning and patio canopy at 218–220, blue wall panel and striped upper storey at 230, blue-grey siding at 232, the square badge panel and a 238 door at 234, awning and oval sign at 304 A. Every business the catalog has as definite today has lettering, except that 304 A reads “Anchor Tavern” where the catalog says “The Anchor Bar”.
- [x] **Step 4a · Trees and street lights from the survey.** All 87 surveyed trees are drawn at their surveyed place and lidar size as instances of three prototypes (large broadleaf, small broadleaf, palm): 67 broadleaf or unclear, 20 palms. One crown peak fell in a travel lane and its trunk is moved 0.5 m to the lane edge. Five City inventory trees have no measured size and are drawn small (3.6 m), marked as an estimate. All 13 light rows are drawn: 4 in the style a dated view shows (two lanterns, one cobra head on a wood pole, one plain shaft), 9 as plain pale poles marked "interpreted" because the survey could not confirm what they are. Each copy carries its `tre-`/`lgt-` id, date and confidence into the web scene and the Blender file. Years 2022 to 2025 keep the first study's by-eye planting; nothing from the survey reaches them.
- [x] **Step 4b · The street surface, parking, furniture and the scale check.** Lidar intensity shows the street's paint, so the stalls are no longer estimated: `scripts/scene/lidar.py street` reads 338 straight paint lines between the brick crossings (centre line, lane lines, stall stripes, hatching, the parallel bay's ticks) and writes them to `data/scene/street-2026.json`. The stall stripes stand at 45.7° to the kerb (median of 64), slanting north toward the kerb on the east side and south on the west. 85 % or more of the City's 86 marked spaces on the boulevard have a painted line beside them; trees hide the rest. The same run measures the gutter and kerb every 2 m: the east kerb of the 200 block stands 11.9 m from the centreline behind a flush apron, the west side of the 200 block is flush for 55 % of its length, and the 300-block bulbs bring the kerb in to about 9.1 m. Today's street is drawn from these; 2022 to 2025 keep the layout read by eye from the views. Disabled spaces are marked blue at the City's points. Street furniture comes from the survey's `fur-` rows (`src/atlas/street/furniture.ts`): the Bay Isle fountain, fence and newspaper box, a litter bin, three sets of parking signs, patio posts and a railing, café tables, picnic tables, a lattice fence, the 7-Eleven bike rack and bollards, festoon lights on the arcade and a utility pole. The survey gives a station only, so each offset is set against the frontage it names and marked as such. Umbrellas take the survey's colours. Pickets, posts, bollards and bulbs are instances. Rooftop plant stands on 16 Village roofs where the lidar shows it. Every part of the present scene now carries a source, a date and a confidence (tested). **Scale check:** add `?scale=1` to `/village` to stand a 1.8 m person and a 4.5 m car by the east kerb at station 100.
- [x] **Step 5.1 · Materials, light and level of detail.** Each surface now has a finish (`Finish` in `src/atlas/street/parts.ts`). Brick and stucco are set only where the street survey's colour row names them beside a colour (`surveyFinishes`): brick at 211–213, 215–217, 340 and the chimney at 209; stucco on eleven buildings; siding, ribbed panels and stone veneer stay plain. Glass and metal follow the element drawn (panes, frames, railings, posts, rooftop plant). On the web, brick carries courses (75 mm by 225 mm), glass and metal catch the sun, and walls stay matt. On the street the sun is warmer and lower in tone, shadows have soft edges, and corners and recesses are shaded by an ambient occlusion pass (`src/atlas/occlusion.ts`; screens 750 px and wider; `?shade=0` turns it off). In Blender the same finishes become node materials (brick courses on wall coordinates, sand-finish stucco, glass, metal), with a warm sun, a sky that runs from haze to blue, and occlusion in every material. The buildings a block from the boulevard (level 2 in the data, 158 of them) come at two levels of detail: with their roofs for the close map, and as level-topped masses on loosened outlines for the street view and the wide map (46 % fewer triangles). None of this reaches earlier years (tested).
- [x] **Step 5.2 · Outline check and new renders.** `docs/scene-outline-check.md` lists the 13 outlines whose roof edge in the lidar lies more than 1 m away (two in the Village: 212 at 1.46 m, 238 at 1.28 m). 161 of 247 outlines could be checked; the median is 0.50 m. The federal NAIP aerial (public domain) was fetched as a cross-check and the two Village crops read by eye: every Village outline sits on its roof. The overlays stay in `.local/scene/check/`. The Blender scene was rebuilt and all views rendered again to `.local/east-davis/view-0.png` to `view-9.png`: the seven earlier views, one from each end of East Davis (7 and 8) and one over the Village (9). Before-and-after sheets are in `.local/east-davis/compare/overnight-*.jpg`. The Blender file gains a plain ground and the mapped streets as setting, both labelled as not surveyed.
- [x] **Shared walls by date (owner's go-ahead, 2026-12-17).** Each shared wall now closes from the year of its earliest dated evidence, and in no earlier year. Five pairs (202/210, 210/212, 212/218, 218/230, 230/232) were seen touching in the April 2022 street view, so they close from 2022. The other four (232/234, 234/238, 205/211, 211/215) close from 2025, the year the lidar that shows roof across each gap was flown (January 2025). Before 2022 nothing changes. The date and its kind (`since`, `seenBy`) are compiled from the survey row and the lidar file, the panel names the evidence with its date, and a plain block (205 in 2025) meets its neighbour too. Signs, colours, paint, furniture and finishes are still 2026 only.
- [x] **Frame pacing for slow machines (2026-12-17).** The first GitHub check on pull request 14 failed on the two long-drag browser tests, which timed out on a machine with no graphics card. The scene now times its frames and, when they are slow, sends one at a time with a rest after each; the street shading is tried only on a machine that draws a plain frame quickly (`src/atlas/pace.ts`, `tests/pace.test.ts`, and "A slow machine is sent one frame at a time" in `DECISIONS.md`). With software rendering the 241-move drag went from 142 s to about 6 s here; with a graphics card nothing changes. `SOFTWARE_GL=1 npm run test:e2e` reproduces GitHub's rendering.

### Where the overnight pass stands

All five steps are committed on `claude/platform-pass`. The branch was pushed on 2026-12-17 on the owner's say-so and is open for review as pull request 14 (https://github.com/Belfiore/thedavisislandsproject.com/pull/14). It was merged into `main` on 2026-12-17 on the owner's instruction (merge commit `ae9a72b`), after GitHub's check passed on the branch together with `main`. Nothing is deployed. Earlier notes in this file that say "not pushed" or "not merged" describe the state before that. See the commits with `git log --oneline ae9a72b^1..ae9a72b^2`.

Checked against `main` as it stood on 2026-12-17 (`ecfa46f`, 18 commits newer than this branch's last merge from it) by a trial merge that was not committed: no conflicts, and typecheck, 83 unit tests, 10 Python tests, the build (46 static pages) and 24 browser tests all pass on the combination.

- Scene data: `scripts/scene/fetch.py` (City layers, lidar tiles, County storey counts), `scripts/scene/lidar.py` (crop, measure, `street` for paint and kerbs), `scripts/scene/build.py` (writes `data/scene/*.json`), `scripts/scene/check.py` (check pictures in `.local/scene/check/`). Run them with `.local/lidar/bin/python`; the lidar tiles (about 1.7 GB) and every raster stay in `.local/`.
- `npm run catalog` compiles `data/scene/*.json` to `src/content/scene.generated.json`; `src/content/scene.ts` is the loader. Tests: `tests/scene.test.ts` (loader, joins, closed walls, present-only), `tests/ground.test.ts` (paint, kerbs, furniture, rooftop plant, provenance, scale figures), `tests/finish.test.ts` (finishes, levels of detail).
- Debug switches on `/village`: `?scale=1` stands a 1.8 m person and a 4.5 m car in the street; `?shade=0` turns the ambient occlusion off. The occlusion is also left off by itself on a machine that draws slowly.

Against the brief's "done means":

- No invented buildings remain inside the covered area. Outside it the island map still draws OpenStreetMap blocks at their tagged heights, which run far too tall; that is beyond this pass. (Changed on 2026-12-17 on `claude/island-heights`: see "Island heights" below.)
- Every building has a real outline and a sourced height: 203 City outlines, 18 research outlines, 15 OpenStreetMap outlines where the City has none, and 10 traced from the lidar where no layer has the building (marked interpreted). 246 heights are lidar medians; one is a storey estimate.
- The Village walls touch where the research adjacency file says they do. 215/219 is "not settled" there and stays open; 234/238 meet at the rear only.
- Every Village business with a sign row in the survey has its sign. Five panels last read in April 2022 are drawn blank, and the units with no sign row (233 A, 337, 330 to 340) have none.
- Trees and lights are in place from the survey. Nine of thirteen light rows are unverified lidar candidates and are drawn as plain poles.
- Tests pass at the last commit: typecheck clean, 86 unit tests, the build (38 static pages) and 21 browser tests, the browser tests both with a graphics card and with software rendering.

One regression was caught by the browser tests and fixed before the last commit: after the finishes change each street mesh carries four materials, and leaving a map page failed when the scene was disposed. `dispose()` now handles both, with a test.

Not drawn, and why: curved paint (bay ends), arrows and symbols; the string of lights over the 220 patio (last seen April 2022); the other utility poles and their lines behind the east arcade (not placed by the survey); golf carts (vehicles); lawns, drives and yards around the Village (no source read for them).

Open questions for the owner:

- ~~Should the closed shared walls also apply to 2022 to 2025?~~ Decided 2026-12-17: the owner left the choice to the engineer, and each wall now closes from the year of its own evidence (see "Shared walls by date"). Research is asked to confirm the dates in `RESEARCH_FEEDBACK.md`.
- At 304 the catalog has "The Anchor Bar" and both signs read "Anchor Tavern". The scene letters what the signs say; the name on record is the research director's call (in `RESEARCH_FEEDBACK.md`).
- The ten lidar-traced outlines go one step beyond the brief's three footprint sources. Keep them, or leave those buildings out until a layer has them?
- The pool keeps its illustrative model; its real buildings are in the data with lidar heights (for example a 6.8 m gabled hall). Rebuild the pool from the data next?

## First deployment from this repository · 2026-12-17

The owner connected the host to this repository on 2026-12-17. Until then the live site served the build of 2026-12-15 from an older repository. Every push to `main` now publishes, so the memory-sharing preview was closed first, on branch `claude/production-gate` (pull request 16).

- [x] **The preview is closed on a hosted site.** `/community`, `/admin` and `/api/community` answer 404 anywhere but the local edition, the review store is never opened there, and no page links to them (`src/community/edition.ts`, `local.ts`, `invite.tsx`; DECISIONS.md, "The memory-sharing preview does not exist on a hosted site"). The local edition works as before in the development server and in the browser tests.
- [x] **Tests.** `tests/edition.test.ts` covers the switch, the store and the endpoint in each closed configuration. `tests/browser/production.spec.ts` runs against a second test server started as a host starts it. Taking the host rule or the endpoint's check out makes them fail.
- [x] **Checked by hand on the production build**, started three ways: plain, with a host's setting and the local switch both set, and as the local edition for comparison. In the first two every page and request above answered 404, also when the request posed as this computer, and no file was written.

Visible changes on a hosted site: the home page ends after the stories (the "What do you remember?" block belongs to the local edition), the footer has no "Share a memory" link, and place pages show the research record without the memories section. The place page's opening line no longer says "or contribute a memory".

Published on 2026-12-17: on the owner's instruction pull request 16 was merged into `main` (merge commit `d4db4bd`), and the host published it within a minute. Checked on https://davisislandsproject.com afterwards: `/admin`, `/community` and every request to `/api/community` answer 404, eleven public pages and the sitemap carry no mention of the preview, and `TEST_URL=https://davisislandsproject.com npx playwright test tests/browser/production.spec.ts` passes (it only reads). Research pull requests 15 and 13 were merged the same day and published the same way: a merge to `main` is now a deployment.

## The Village, second pass · 2026-12-17

On branch `claude/village-polish`, from `main` at `1456294` (pull request 17 is merged and live). Merged as pull request 18 (`e0c1a34`) and live the same day.

- [x] **Home page strip** is a carousel of all 18 buildings in street order: three cards at a time, about one and a third on a phone, with arrows, arrow keys, Home and End, and a position ("1–3 of 18"). `src/components/carousel.tsx`.
- [x] **A sourced summary** at the top of every building's panel (`src/content/village-summaries.json`, checked when the catalog is compiled).
- [x] **The timeline** is a line of cards under decade marks. A card leads with its years, then the name, the trade and how the dates are known. Source links and notes are inside the card. The "Photo wanted" pill on each row is gone, with one quiet line at the end instead.
- [x] **Photographs on cards**: 29 businesses in 12 buildings. 7 photographs are shown on 5 cards (one photograph belongs to two businesses), and the rest are links. A shown photograph opens to the whole window (`src/components/enlarge.tsx`).

201, 202 and 205 come first on the street and have no photograph that can be shown, so the owner chose to open the home page strip at the Bay Isle building (card 13). The street order is unchanged and the left arrow leads back to 201. On branch `claude/carousel-bay-isle`.

## Island heights: measured buildings for the whole island · 2026-12-17

Branch `claude/island-heights`, cut from `main` at `4d9075c`. Merged into `main` on 2026-12-17 as pull request 20. Present day (2026) only.

- [x] **The pipeline reaches the whole island.** `scripts/scene/fetch.py footprints island` reads every City of Tampa building outline in the island's box (4,478 rows, listed by id first because the City server drops a row from each page). `lidar.py crop island` files the lidar returns near an outline in 200 m squares under `.local/scene/island/`; `lidar.py measure island` measures each outline by the Village's rule, 400 m at a time. `build.py island` writes `data/scene/island-2026.json`; `check.py island` draws check pictures into `.local/scene/check/island/`. The Village outputs were rebuilt after the changes and are the same byte for byte.
- [x] **The lidar tiles.** The two tiles already here cover the northern half. The owner was asked about the five others on 2026-12-17 and answered "All five" in the parent chat the same day. They were fetched from the same USGS server: 471802 (446 MB), 471803 (375 MB), 472103 (150 MB), 472102 (56 MB) and 471202 (1,951 MB, the hospital end), 3.0 GB together. All seven tiles (4.4 GB) are in `.local/scene/lidar/` and the filed returns (3.0 GB) in `.local/scene/island/`. Neither is in Git. Tile 471203 has no island building on it and was not fetched.
- [x] **The County roll for roofs the lidar cannot see.** `fetch.py storeys island` reads the County parcel layer once for the island: parcel shape, storey count, year built and count of buildings, nothing else, and the shapes are not kept. The roll's storey count turned out to be a total for the parcel, not for a building, so `build.py` divides it by the roll's count of buildings. Checked against the 1,457 measured buildings that stand alone on their parcel: storeys at 3.2 m come within one storey of the lidar for 95 % and within 2 m for 67 %, and run 0.7 m low at the median. In the end only four buildings needed it.
- [x] **The island map draws these buildings for 2026 in place of the tagged blocks.** No OpenStreetMap block is raised to a tag any more, anywhere on the island. The pool keeps its own model. The island's data is fetched after the first view (305 KB compressed) and drawn in 400 m squares: from afar, level tops on outlines loosened by up to 2 m, 35,377 triangles against 33,435 for the old blocks; in a close view, the squares in sight get their roofs. A click opens the height, its method, the outline's source and date, the roof form and every caution.
- [x] **Tests.** `tests/island.test.ts` (13 tests): the loader, City before OpenStreetMap, heights by method, estimates that say so, every mapped block accounted for, nothing drawn twice, the triangle budget, and nothing drawn, shown or clickable in any earlier year. `tests/scene.test.ts` now expects every mapped block but the pool's to give way.

### What the island file holds

1,885 buildings outside the Village blocks, which keep their own file of 247.

| Outline | Height | Buildings |
|---|---|---|
| City of Tampa | lidar median | 1,797 (31 of them from last returns, flagged) |
| City of Tampa | County storeys at 3.2 m, marked estimate | 4 |
| OpenStreetMap, where the City has none (flagged) | lidar median | 84 (13 from last returns) |

So 1,801 outlines are the City's and 84 are OpenStreetMap's; 1,881 heights are measured and 4 are storey estimates. No building waits for a lidar tile. Measured heights run from 2.0 m to 31.9 m (a hospital building), with a median of 5.2 m.

The four estimates are City outlines with no roof in the lidar on a parcel where the roll lists one building. Three are dated 2025 or 2026 by the roll, after the lidar was flown in January 2025 (`city-178700`, `city-386166`, `city-695311`). The fourth is dated 1970 and may have been cleared (`city-440625`).

Overall, 1,634 buildings are marked measured and 251 estimated (an OpenStreetMap outline, last returns, an outline more than 1 m off its roof, or a storey estimate). Roof forms read: 1,377 hip, 255 flat, 190 gable, 31 parapet, 16 shed, 12 unknown.

Flagged, among the 1,881 measured: 250 with roof beyond the outline in the lidar (rebuilt or extended since the outline was drawn), 135 whose outline lies more than 1 m from the roof edges (of 1,503 that could be checked; the median is 0.54 m), 104 with an unclear roof form, 84 on an OpenStreetMap outline, 58 under tree cover, 44 measured from last returns. 546 carry at least one of these.

Left out and listed in the file with the reason (62):

- 35 OpenStreetMap outlines with no roof in the lidar and no City outline. For 8 of them the roll lists a building on the parcel, 7 of those dated 2024 to 2026: a new house stands there and no layer has its outline yet.
- 27 City outlines with no roof in the lidar: 22 with no building on the roll, 3 that are not among the buildings the roll counts, and 2 on parcels with several buildings, where the roll cannot say which stand.

Also listed, not drawn: 24 roofs of 30 square metres or more that no layer outlines (18 of them 60 square metres or more, the largest 418). 78 outlines under 4 square metres are not buildings and are skipped.

`docs/island-tagged-heights.md` lists the mapped blocks whose drawn height was more than 2 m from the measured one: 1,632 of the 1,782 that can be compared, 1,593 too tall and 39 too short. The median was drawn at 12.3 m and measures 4.65 m. The largest miss runs the other way: a hospital building (way 522962384) was drawn at 10 m and measures 31.9 m. 4 blocks stand on an estimate and 62 have nothing in their place, with the reason.

**Checks before the merge with `main` (2026-12-17).** `npm run typecheck` clean, `npm test` 100 of 100, `npm run build` (47 static pages), and the 24 browser tests twice: with a graphics card and with software rendering as on GitHub's machine.

**Checks on the merged branch (2026-12-17).** `npm run typecheck` clean, `npm test` 117 of 117 (`main` brought 17 more), `npm run build`, and the 34 browser tests twice: with a graphics card (1.1 minutes) and with software rendering as on GitHub's machine (3.0 minutes). In the browser, a measured building on `/explore` still opens as "Measured building" with its roof height, outline, roof form and confidence.

**Merged with `main` (2026-12-17, on the owner's say-so).** `main` had moved since this branch was cut: pull requests 13, 17, 18 and 19 were merged, and GitHub's `main` stood at `8f82f38`. That `main` is now merged into this branch (`a7bf672`), so the branch holds everything on `main` plus the island work, and adds to `main` only the 23 files of this pass. Five files conflicted. Three were these notes (`PROGRESS.md`, `DECISIONS.md`, `RESEARCH_FEEDBACK.md`), where both sides had added sections at the end: `main`'s are kept first, as they stand on `main`, and the island sections follow. In `src/atlas/scene.ts` both sides added a function to the engine and both are kept; both had also named a function `mark()`, so `main`'s (the tint on the Village building pointed at) keeps the name and the island's is now `pickOut()`. In `src/components/panel.tsx`, `main` had taken the Village building record out of the panel; it stays out, and the panel keeps the measured-building block from this branch. The branch was then pushed on the owner's say-so and opened as pull request 20 (https://github.com/Belfiore/thedavisislandsproject.com/pull/20). After all three checks passed on GitHub it was merged into `main` on 2026-12-17 on the owner's instruction (merge commit `dcf33f2`), and Vercel published that commit to the live site.

### Not done, and why

- **No outline is traced from the lidar on the island.** The Village pass traced ten; here the 24 roofs with no outline are listed as gaps instead, so every drawn building stands on the City's or OpenStreetMap's outline as the brief asks. This leaves out some standing buildings, among them the new houses on lots that were cleared and rebuilt.
- **86 island buildings cannot be clicked.** A click finds a building through the mapped OpenStreetMap way it replaced, and these stand where no way is mapped. They are drawn and carry their sources in the data.
- **The main hospital building is one City outline of 30,669 square metres** (`city-392785`), drawn as a single mass at its median roof height, 20.9 m, though its highest returns are at 42 m. Its towers are not told apart, and it is flagged: the lidar shows about 2,485 square metres of roof beyond the outline.
- **Tree crowns from the lidar are not extended beyond the Village blocks.** The stand-in street trees remain there, and the help text says they are illustrative.
- **The pool** still keeps its illustrative model, as before.

## Village photographs from research batch 92xx · 2026-12-17

Built on `claude/village-photos` from `main` at `4a1119e` (pull request 21, the Village media index). Nothing under `research/` was changed.

- **Compile step.** `scripts/compile-village-media.mjs` (now part of `npm run catalog`) projects `research/datasets/village-media/village-media-index.json` into `src/content/village-media.generated.json`: per building its display title, other names, main photo, Street View fallback, chronological gallery and business media map. Each item keeps `display_class`, `credit`, `rights_status`, `url`, `image_url`, `date_label`, `category`, `occupancy_ids`, `era_occupancy_ids` and `streetview`. Research working fields (`notes`, `link_basis`, `verification`, camera coordinates) stay behind. Only `open` and `credited_link` items may carry an image address; aerials and Street Views never do. Every address must be https with no key, signature or private storage host, and the Street View Static API is refused outright. Two presentational clean-ups: the research remark "Linked, not copied into the repo" is dropped from credit lines, and a credit that repeats one name ("That's So Tampa, That's So Tampa") names it once. Undated items, sorted by research as `9999`, are marked "Undated".
- **Tests.** `tests/village-media.test.ts` fails if a building lacks a main photo or a display title, if an item has no credit, if any image file in the repository is named for an item that is not `open` or for a Street View panorama, or if a Google key appears in the code or the compiled record. `tests/buildings.test.ts` now checks business photos against the media map (every catalogued photo of a business is on its card, never dated after it) and that a building page shows only repository images.
- **Titles.** `titleOf` returns the curated display title ("238 E Davis Blvd · Bay Isle Building") on the building page, the `/village` list and the home strip, with other names beneath. A building with no photograph shows a plate with its name, never a bare number.
- **Main photo.** Today's building page leads with `recommended_main_photo`: the archival photograph with its credit, or a live Street View through the Maps Embed API (`GOOGLE_EMBED_KEY`, lazy-loaded, "Google Street View, <month>"). An earlier year still shows only a photograph taken by then. List rows and strip cards show the archival main photo or the first open photograph, else a plate with a "View street" button that opens the embed. Without a key every Street View is a link to the same view in Google Maps.
- **Photographs over time.** Every building page lists its gallery oldest first, by decade, with date, kind, caption and credit; aerials are dated text rows and FDOT frames are never shown as pictures.
- **Gallery.** "View all photos / media" opens a full-window gallery of every item: filter by kind and by business, arrow keys and swipe, credit and source on each slide. Credited items show their source's image with full credit and a link (Seb, 17 Dec 2026).
- **Business cards.** Each card shows the pictures research ties to that business, and street views from its years under "Street views from its years here", worded "On record at this address in <month year>".
- **Building history and the street.** The history section shows construction, building, pre-building and aerial items; `/village` shows the two streetscape photographs today.
- **Summaries.** Two wording changes in `src/content/village-summaries.json` (bld-0026 "on record here in 2026"; bld-0028 pharmacy sentence turned round). Their cited records are unchanged.

**Checks (2026-12-17).** `npm run catalog`, `npm run typecheck` clean, `npm test` 121 of 121, `npm run build`, and the 35 browser tests with `CHROME_CHANNEL=chrome` (Playwright's own Chromium is not installed here). Checked `/village`, the home strip and buildings 238, 219 and 202 in the browser at 1440 and 375 pixels, with no horizontal overflow; the embed address was checked with a dummy key and the Maps link without one.

### Not done, and why

- **No live embed was seen.** No Embed API key is set locally or in this repository; the iframe address is built and tested, but a real panorama loads only once `GOOGLE_EMBED_KEY` is set in the host's environment. Restrict that key to the site's addresses: an embed key is always visible in the page.
- **Street View headings are geometric and not checked by eye** (research's own caveat). 17 gallery views have no heading and open at the panorama's default.
- **Aerial crops are not served yet**, so every aerial is a dated line of text.
- **A building's title can name a later business.** In a past year the list row still reads "232 E Davis Blvd · Davis Islands Pharmacy", as the title names the building; the businesses listed for that year are unchanged.

## Storm replay in three dimensions · 2026-12-18

Built on `fable/storms-3d-animation` from `main` at `65862c3`. Nothing under `research/`, `src/app/page.tsx`, `src/atlas/atlas.tsx`, `src/content/landmarks.ts` or `src/components/landmark*` was changed, so it does not touch the landmarks branch.

- [x] **A replay section on `/storms`,** "The two storms, hour by hour": Helene (25 to 28 September 2024) and Milton (8 to 11 October 2024), three days each in Eastern time. On a desktop the picture takes about two thirds of the width and a panel the rest: the storm switch, the clock, readings for the gauge, the modeled land reached, the storm's distance, the wind radius over the island and the county's outage report, then chapters and camera views. On a phone the picture is on top with Play, the timeline and Sound directly under it, and the readings fold away. Every reading carries its Measured, Modeled, Recorded or Best-track estimate tag.
- [x] **The island is the atlas's own.** `storm-scene.ts` builds the land, seawall, streets, greenery, measured buildings, marinas, hospital and airfield with the same functions as `/explore` (`geometry`, `marina`, `waterfront`, `islandMesh`, `surroundMesh`) and lays the weather over them. No atlas file is edited.
- [x] **Water.** The bay follows the East Bay gauge. Over the land, each place takes water when the gauge passes the level at which the 4 m raster says the bay reaches it, at that depth in true metres. At Helene's peak that is a median of 1.5 ft over the parcels reached, never 5 to 8 ft. The hospital's barrier ring stays dry. Milton's low of -4.78 ft draws the bay off the seawall and shows a bay bottom that is labelled illustrative. Milton never puts water on the land, and a browser test steps through its three days to hold that.
- [x] **Sky and light.** The sun is computed for the island and the minute; cloud, rain, haze, cloud shadows and soft sheet lightning follow the best track's distance and wind radii. The surge peak at 12:42 a.m. is drawn in the dark with the lamps the water has reached out. Lamps also go out in the county's share, under the label "County outage curve (recorded); island blackout likely during flooding".
- [x] **Sound** is made in the browser with Web Audio: wind, rain, the bay on the seawall and distant thunder one to three seconds after a flash. It is off until the Sound button is pressed, and fades out when the replay pauses, scrolls away or the tab is hidden. No audio file is shipped.
- [x] **Chapters.** Helene: Afternoon calm, Seawalls topped (8:12 PM), Peak surge & blackout (12:42 AM), Dawn recession, Aftermath (185 permits). Milton: Before landfall, Bay pulled out (-4.78 ft, 10:12 PM), Peak blackout (75.6%). Times come from the gauge and outage records, not typed in.
- [x] **Aftermath.** In clear daylight each of the 185 lots is marked on the day its demolition permit was issued, with a ring when a new-house permit follows, and the building drawn there today is lowered. The caption says a permit date is not a demolition date and that about 60 of the 185 would be expected at the 2015 to 2023 pace.
- [x] **Without the picture.** The section is made only when scrolled to. With reduced motion set it stays still until invited, and without WebGL it says so. In both cases the clock, readings, chapters and a table of every chapter's figures still work.
- [x] **Record.** `scripts/compile-storm-theatre.mjs` writes the ignored `src/content/storm-theatre.generated.json`. See G04 in `DATA_SOURCES.md` for what is measured, modeled, recorded and illustrative.

**Checks (2026-12-18).** `npm run typecheck` clean. `npm test` 188 of 188 (14 new in `tests/storm-theatre.test.ts`). `npm run build` passes. `npm run test:e2e`, with software rendering: 53 of 54 on the final run and 54 of 54 on the run before it. All 6 new tests in `tests/browser/storm-theatre.spec.ts` and the 6 existing storms tests pass on every run. The one failure is `buildings.spec.ts` "a photograph on a business card opens the gallery": the gallery's picture loads from an outside host that this machine's network refuses, and the page shows its "Preview unavailable" fallback. The same test fails the same way on an untouched checkout of `main` (`65862c3`) on this machine, and that page is not changed on this branch. Playwright's pinned Chromium build is not installed on this machine, so the tests ran on the Chromium that is (build 1243). Looked at in Chromium at 1440 by 900 and 390 by 844: Helene's afternoon, the 00:42 peak, Milton's low and the aftermath. The picture draws in 33 to 72 draw calls.

**Lot positions kept (2026-12-18, on the owner's say-so).** The aftermath chapter publishes a position and two day counts for each of the 185 lots, a change from counts only. The owner was asked and chose to keep them (G04 in `DATA_SOURCES.md`). GitHub's `verify` check passed on the pull request (31) at `395fbf9`. Not merged.
### Not done, and why

- **Frame rate was not measured on a graphics card.** This machine has none, so every look and test ran on software rendering, where the scene starts at its lowest quality. The scene steps its own quality down if frames run slow, but 60 frames a second on a real card is unverified.
- **The sound was not heard.** The machine has no audio output. The mix is unit-tested and the button is tested in the browser; the balance needs a listen.
- **The mainland is not drawn.** The atlas holds only the island, so the replay shows it alone in the bay.
- **No high-water marks, island outage record or surveyed barrier line** exist in the record to check the modeled water, the lamps or the ring against (R11). Bay depths are not in the record (R12).
- **The hospital is lit throughout Helene's flood** because its ground stays dry in the model. Whether it kept grid power is not in the record; the caption does not claim it.
- **Flood water is never seen by day in Helene's replay,** because the surge came and went in the dark. The night is drawn lighter than a real blackout so the water can be read.

