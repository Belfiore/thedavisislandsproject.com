# The longest stall while the 3D map loads, taken apart · December 30, 2026

Branch `claude/map-life-stall`, from main at `483d142`. It takes one commit from pull request #116, which was closed when #117 had rebuilt the same code. The rest of #116 is dropped: main answers a hand on the map faster than that branch did.

- **The stall.** With #117 and #129 in, the longest task while `/explore` loads was the making of what moves, about four seconds in: 646 to 708 ms in three runs of a production build, on a machine with no graphics card and with the draw calls stubbed so that only script is left. A press that lands in it waits for its end.
- **Two lookups.** `life/roads.ts` asked of every point of every street whether it lies in the island's outline, edge by edge. The edges are now sorted into bands, and the street graph is made in about half the time. `lamps.ts` held each lamp against every other, and now against those near it. Both give the same answers: the graph has the same digest as main's.
- **Five turns for one.** The far shores' grid, the boats, the street graph, the traffic and the models each have an idle moment of their own, between which the page answers (`rouse` in `scene.ts`; DECISIONS.md, "What moves is made a piece to an idle moment").
- **After.** The five pieces took 61 to 171 ms each. The longest task of the load is now the first picture, 333 to 357 ms (368 to 410 on main in the same runs). The time lost to long tasks fell from between 2,978 and 3,392 ms to between 2,439 and 2,760.
- **Tests.** New: the outline's bands against the whole outline, the lamps against every lamp (`tests/lamps.test.ts`), and an island handed its streets against one that makes them.

### Not done, and why

- **The first picture**, about 345 ms here, and a task of about 280 ms for the far ground. Both were there before.
- **A real graphics card.** None of this was measured on one, and the reader's own machine has not been timed.

**Checks (2026-12-30).** `npm run typecheck` clean, `npm test` 1,323 of 1,323, the Python tests and the build pass. `SOFTWARE_GL=1 npm run test:e2e` 565 of 565, in eight shards, traces off. With main at `1912ddc` (#136) merged in: typecheck clean, `npm test` 1,324 of 1,324, the Python tests and the build pass. On that merge 157 of 157 browser tests of the map and the photo pages. With main at `ec1779f` (#137, photo dates) merged in as well: typecheck, `npm test` 1,325 of 1,325, the Python tests, the build, and 23 of 23 browser tests of the archive, the old Tampa photographs and the map. The whole browser suite on the last merge is left to main's own run. Pushed to main at the owner's request.

# Nine photographs dated the same everywhere · December 30, 2026

Branch `claude/magical-fermi-gq9gvv`, from main at `483d142`. The owner asked for the archive to have the tour's dates for the nine photographs the tour had corrected. The evidence for each was read again first, and three of the tour's own dates changed.

| Photograph | The archive had | Now | The library has |
|---|---|---|---|
| `ast-9524`, the wooden bridge | 1925 | November 27, 1926. The tour had "About 1927" | the same |
| `ast-9522`, the newsreel crew | 1925 | April 1, 1926 | the same |
| `ast-9515`, the Palmerin | 1926 | November 16, 1926 | the same |
| `ast-13111`, the bridge being built | 1970 | About 1966 | 1970 |
| `ast-13652`, the women bowlers | January 1, 1970 | Before June 1965. The tour had "Before 1965" | 1970 |
| `ast-13117`, the Islands Restaurant | 1973 | 1960s. The tour had "About 1964" (cfl-1311 is still open) | 1973 |
| `ast-13693`, the Mirasol Apartments | January 1, 1960 | 1960s | 1960 |
| `ast-0058`, Davis Island Super Foods | 1960 | 1960s | 1960, "circa 1960s" |
| `ast-0013`, the two islands from the air | February 4, 1925 | Before October 1924 | February 4, 1925, for the copy |

- **The three days** are from the library's own records of its items 4356, 4286 and 8844, read on December 30. Each gives the negative's number and the day it was taken.
- **The other six** are our reading of a picture. The archive page and the landmark panel say so beside the date: what the library has, and why ours differs.
- **The restaurant.** "About 1964" said too much. Old Tampa Photos, which has the sale in 1964, files what is probably the same picture as circa 1960, and the owners were trying to part with the building in 1962.
- **Where.** The archive, the landmark panels and covers, the event panels, the tour, the branding page, the Village, and two of the timeline's cards. The timeline's check now asks for the date in `data/tour/photo-corrections.json` before the catalog's.
- **Words that gave the old dates** are changed: four notes on the tour, a key fact of the Administration Building ("1925 promotional newsreel shoots") and the golf course story, which argued from a "1973 building".
- **On the map**, a panel says "Photographed about 1966" where the date is ours, not "in 1966".
- **A correction that does not reach a page** now stops the build, on the landmark panels and the branding page.

**Not done.** `ast-13650`, `ast-13651`, `ast-13653` and `ast-13654` are more bowlers at the same lanes, and `ast-13112` is the same bridge being built. The archive still has 1970 for all five. Nothing under `research/` changed.

**Seen, and older than this.** A landmark's panel in a past year of the map can lead with a photograph that has no date, and then says "Photographed in 0": the Coliseum, the Mirasol and Tampa General in 1950. An undated photograph is compiled with the year 0, which `leadOf` in `src/components/landmarks/photos.ts` takes for the latest one before the map's year.

# Library scans the gallery can show · December 30, 2026

Branch `cursor/spanish-apartments-gallery-89b1`, from main at `97fbdb4`. The owner found that one photograph in the Spanish Apartments gallery would not open.

The gallery asks the county library for a 1,200-pixel copy. For a scan smaller than that, the library refuses the enlargement and still serves the thumbnail and the scan itself. The large view then said the photograph was unavailable, the zoom controls left, and the thumbnail strip grew into the space they had kept, so the last thumbnails came into view. Moving to the next photograph brought the controls and the shorter strip back.

The viewer, the record photographs, the archive, the stories, the tour and the branding exhibit now ask for that scan when the enlargement is refused. The same refusal affected other landmark galleries, including the Country Club, the Palace of Florence, the Venetian Apartments, the bridges, the hospital, the airport and the tennis club.

The courtyard print the owner sent is not in the gallery: the publication rules show only photographs held by the library, the University of South Florida or Wikimedia Commons, and no such record of this print was found. The Coliseum print is already in the Coliseum gallery as the University of South Florida photograph “Davis Islands Coliseum”.

# The courtyard of the Spanish Apartments dated · December 30, 2026

Branch `claude/magical-fermi-gq9gvv`, from main at `f19bf0f`. The owner asked for the date to be put right after the entry below left it at 2007.

- **The day.** `ast-9517` was taken October 29, 2006. Research has that for the same file as `ast-9905`, and `data/scene/looks-by-hand-2026.json` has it from the Commons page, read on December 23. The register has only the year 2007.
- **Where it shows.** The archive, the panel and the cover of the Spanish Apartments, and the Villa de Leon stop of the tour, where two sentences also said 2007. In the archive the photograph moves up one place.
- **How.** The day is in `data/tour/photo-corrections.json`. The archive and the landmarks take a date from there only for a photograph whose photographer is mended there too, which is this one. The other nine dates in that file are still the tour's alone.

A test holds the words about each of the tour's photographs to the year it was taken. Nothing under `research/` changed.

# Two landmark photographs credited by name · December 30, 2026

Branch `claude/magical-fermi-gq9gvv`, from main at `3625403`. The owner asked for the credit of the Spanish Apartments courtyard to be put right on its landmark page, which the entry below left.

`landmarks-media.csv` credits two photographs to a "Wikimedia Commons contributor". Both lead their landmark's panel. Tampa General is also on the home page, where its card printed "Wikimedia Commons" and no name.

- `ast-9517`, the courtyard of the Spanish Apartments, is now "Ebyabe / Wikimedia Commons (CC BY 2.5).", from the reviewed correction the tour and the archive already use. It had CC BY-SA 3.0.
- `ast-9310`, Tampa General from Bayshore, is now "DanTD / Wikimedia Commons (CC BY-SA 4.0).", from the 93xx register. Its license was right.

`scripts/compile-landmark-catalog.mjs` stops if a photograph credited to a contributor has no name in either place. Nothing under `research/` changed.

# The timeline, rebuilt as six parts · December 29, 2026

Branch `claude/beautiful-hopper-e3usfd`, with main at `373d97f` (#126) at `7e22bff`, at `3625403` (#132) and at `97fbdb4` (#135) merged in. The brief is `docs/prompts/timeline-redesign.md`, the reading of the old page is `docs/pull-requests/timeline-redesign/audit.md`, and the choices are in `DECISIONS.md` under "The timeline is six parts with their events inside". Nothing under `research/` was edited and no package was added.

| | Before | After |
|---|---|---|
| Events | 25 | 35 |
| Words in the events | 583 | 3,097 |
| Photographs | 17 | 69 |
| Charts | 2 | 6 |
| Videos | 0 | 12 |
| Events with nothing to look at | 5 | 1 |
| Lists of the periods on the page | 2 | 1 |

**What changed.**

1. A part opens with a band: "Part 1 of 6", its name, its dates and two or three sentences. Its events follow on the line, each marked "Event 2 of 7".
2. Every event reads date, title, text, pictures, links, sources. The picture used to come first.
3. One menu, on the left or in the phone's sheet, with the current part's events under it and the current event marked. "Skip to the first part" shows on keyboard focus only.
4. Every title says what happened, and every event has 40 to 140 words, each number checked against the record.
5. Ten new events: 1899, 1921 (two), 1954, 1985, 1986, 1989, 2007, 2023 and October 2024. Every old address still works.
6. The homepage's sixth tile, which said "No cleared photograph yet", has one.

**Not illustrated.** The Bayshore Pavilion (2007): the only photograph found, `ast-9309`, has a licence label the compiler does not accept as cleared. Four more events have films or a chart but no photograph: the C-17 (2012), Idalia (2023), Helene and Milton (2024). Three FEMA photographs of Davis Islands after Helene (`ast-13017`, `ast-13018`, `ast-13019`, public domain) could fill one of them, but this machine may not reach fema.gov or dvidshub.net, so they were not looked at and not used.

**Not seen here.** Wikimedia refused this machine two photographs, `ast-13702` (the Davis house in 1952) and `ast-13716` (the airport in 2024). Their descriptions follow the ones the self-guided tour already has.

**The search index** (`timeline-index.generated.json`) went from 8.3 to 11.7 kB, 3.7 kB compressed. The header fetches it only when Search is used.

**Checks.** Typecheck clean, 1,310 unit tests pass, the build passes. Browser tests with no graphics card, in three runs at a time: 544 of 545 pass. The other, `day-clock.spec.ts:443` (a record opened from one at full screen on the 3D map), ran out of time under that load and then passed 4 times of 4 with less running; nothing it covers was changed here. After main at `7e22bff` was merged in: typecheck, build, all 1,316 unit tests, and the 169 browser tests of the timeline, the homepage, search, production and accessible names pass. The other browser tests were not run again on that tree. After main at `3625403`: typecheck, build, 69 unit tests and 125 browser tests where the two meet (the timeline, the homepage, the gallery and prefetching) pass. After main at `97fbdb4`: typecheck, all 1,320 unit tests and the build pass; the rest is left to this pull request's checks.

# Photographers named in the archive · December 29, 2026

Branch `claude/magical-fermi-gq9gvv`, from main at `b9445ba`. The owner asked for the names after the work on the doubles showed that they were missing.

43 Wikimedia photographs in the archive are under a Creative Commons license that asks for the photographer's name, and their credit said only "Wikimedia Commons". The names were in the data and were not printed. The photograph's page, its card and the page's description now say, for example, "Eric Statzer, via Wikimedia Commons" (`creditOf` in `src/content/photo-archive.ts`). A credit that has the name already is printed as before.

`ast-9517`, the courtyard of the Spanish Apartments, had "Wikimedia Commons contributor" for a name and CC BY-SA 3.0 for a license. Research holds the same file as `ast-9905`: Ebyabe, CC BY 2.5. The tour had that correction, and the archive now takes it from the same list, `data/tour/photo-corrections.json`. It is the only entry whose data changed. The compiler stops if a photograph under such a license names nobody.

**Not done.** The Spanish Apartments landmark page still shows the register's name and license for that photograph. The entry above mends that.

# The link that stands in for a menu's button is not prefetched · December 29, 2026

Branch `claude/brave-bohr-a9mvpo`, from main at `37bedd8`. `tests/browser/prefetch.spec.ts`, "the footer's links prefetch nothing · desktop", failed once in a full run of the browser suite on a machine with no graphics card, with `/explore` among the routes prefetched, and passed every time it was run again. Nothing under `research/` was edited and no package was added. The reasoning is in DECISIONS.md, "A link that stands in for a button is not prefetched".

**The cause, confirmed.** The header's Explore and Stories are buttons. Until scripts run each is a link to its group's first address, and once they run that link lasts one render (`src/components/site-nav.tsx`). Next watches every link it may prefetch, and at a desk's width the stand-in is in view. Where the browser drew a frame and reported the link in view before the button took its place, Next asked for `/explore` from the header. The footer never did.

**How often.** `/no-such-page` loaded in a fresh browser each time, on a build of main at `37bedd8` and on this branch's build, with the processor slowed through Chrome's `Emulation.setCPUThrottlingRate`. The figure is the loads in which a request with `rsc: 1` went to `/explore`.

| Size and processor | Before | After |
|---|---|---|
| 1440 by 900, as it is | 1 of 50 | 0 of 50 |
| 1.5 times slower | 40 of 40 | 0 of 40 |
| 2 times | 28 of 30 | 0 of 30 |
| 3 times | 30 of 30 | 0 of 30 |
| 4 times | 10 of 10 | 0 of 10 |
| 6 times | 30 of 30 | 0 of 30 |
| 10 times | 20 of 20 | 0 of 20 |
| 20 times | 8 of 10 | 0 of 10 |
| 40 times | 20 of 20 | 0 of 20 |
| 390 by 844, as it is, 4 times and 20 times | 0 of 60 | 0 of 60 |

At the machine's own speed the button replaced the link 10 to 16 ms after React's first commit, and the observer's report did not come in that time. Slowed four times it took 74 to 100 ms and the report came after 27 to 33.

**What it fetched.** Less than was feared. No load of the 240 at a desk's width fetched a script under `/chunks/app/explore/`, and where requests were recorded by kind (210 loads) the one request was for the route's tree, 305 bytes: Next cancels a link's prefetch when the link is removed. `/stories` was never asked for, because its stand-in was gone before its turn among Next's four requests at a time. The request was still one the page should not make, and nothing but timing kept it from going on to Explore's data and script.

**What changed.**

1. `src/components/site-nav.tsx`: `prefetch={false}` on the link that stands in for a group's button. Without scripts it is the link it was. The lists' own links still prefetch while their list is shown.
2. `tests/browser/prefetch.spec.ts`: a new test at both sizes, "on a slow machine a closed menu prefetches nothing, and an open one its links". With the processor slowed four times it requires that none of the six pages only the two lists link to is asked for, that none of Explore's script is fetched, that the stand-in is never handed to an IntersectionObserver while the logo is, and that an opened list prefetches its links. The footer's test is as it was.

**Before and after, by the tests.** Against the two builds, each test 20 times at each size:

| | Main at `37bedd8` | This branch |
|---|---|---|
| The new test | 40 of 40 fail | 40 of 40 pass |
| The footer's test, processor slowed four times by a line added for the run and taken out again | 17 of 40 fail, and 16 of 40 in a second run, all 16 at desktop size | 40 of 40 pass |
| The whole of `prefetch.spec.ts`, five times | not run | 35 of 35 pass |

On main's build the new test fails at desktop size on the request to `/explore`. At phone size the stand-in is not displayed (below 1181 px the header's row gives way to the menu) and no request can be made, so there it fails on the observer alone.

**Checks.** `npm run typecheck` is clean. `npm test`: 1,309 of 1,309 pass. `npm run build` passes. `SOFTWARE_GL=1 npm run test:e2e` on one worker, 1.2 hours: 528 of 528 pass, the footer's test and the new one at both sizes among them. It was run with `--trace off`, and with `CHROME_PATH` naming the Chrome already on the machine (159), because the build Playwright asks for (160) was not there. Since that build was made, only comments in the two source files, DECISIONS.md and this file have changed.

**Not done.**

1. **The footer's test does not slow the processor itself.** It was left exactly as it was. The new test beside it does, and holds the cause at any speed.
2. **No other link was changed.** A search of `src/` found no other link that an effect replaces after the first render.

# A click waited for the map to be built · December 29, 2026

Branch `claude/amazing-babbage-713kp3`. A reported INP of 595 ms on a header link to the 3D map, 594 ms of it input delay: the main thread was busy, not the link's handler.

`start()` in `src/atlas/scene.ts` made the shore, ground, docks, south end and Village surroundings in one task, and `island()` made the island's buildings, yards and plants in another. The first is now `prepare()`, which runs before `start()` and ends its task between pieces (`src/atlas/breathe.ts`). `island()` does the same, and attaches what it made only when all of it is made.

A key pressed every 250 ms for the first 25 s of `/explore`, production build, Chromium drawing WebGL on the processor, three runs each. Times are how long a press waited.

| | Before | After |
|---|---|---|
| Longest wait in the first 2.5 s | 801 to 1,032 ms | 114 to 133 ms |
| 90th percentile | 389 to 529 ms | 201 to 263 ms |
| Presses that waited over 500 ms | 8 to 11 | 5 to 7 |
| Longest wait in 25 s | 891 to 1,084 ms | 1,126 to 1,264 ms |

The longest wait did not fall, and was higher in these runs. It comes after the first 2.5 s, while the map draws and compiles its shaders, which this machine does on the processor. Not measured on a graphics card.

# Each photograph once in the archive · December 29, 2026

Branch `claude/magical-fermi-gq9gvv`, from main at `1750859`. The owner asked for the four doubles to go.

`ast-9308`, `ast-9309` and `ast-9310` (Tampa General and its helicopter) and `ast-9316` (the Yacht Club) were in the archive twice. Research holds each in `research/waterfront/catalog/assets.json` and in `waterfront-media.csv`, with two addresses of one Commons file, and `scripts/compile-photo-archive.mjs` told photographs apart by address. It was more than clutter: the page of each led on to itself, so a reader who went through the archive by its arrows could not pass any of the four.

A Commons photograph is now known by its file name, whatever its address. The entry kept is the catalog's, which has the day the photograph was taken and an address that comes in any size, with the photographer that the register names. `ast-9310` is also in `landmarks-media.csv`, under "Wikimedia Commons contributor", which is not taken for a name. The archive goes from 830 entries to 826. No photograph left it, and no other entry changed. The compiler stops if a photograph is ever listed twice again.

The tour read the entry without a name, so `data/tour/photo-corrections.json` supplied three of them. Those three corrections are gone, and the tour's compiled photographs are the same, byte for byte.

# The records leave the home page's script · December 29, 2026

Branch `claude/cool-edison-5dbt6h`, from `claude/exciting-heisenberg-6590vh` at `ff26909`, the head of pull request #122, which was still open then and was merged while this was being checked. This is the first thing #122 left under "Not done", and it stands on #122: the rule it keeps, the test that holds the rule and the two scripts that measure are all there. Nothing under `research/` was edited, nothing in `/timeline`, and no package was added.

Main was merged in twice. The first time was at `cd1e3b2`, after pull request #120 landed there while this was being measured. #120 changed the stylesheet and one line of the home page's timeline. The second was at `46c1d51`, after #122 itself landed, and it changed nothing here but the order of the entries in this file. The figures below were taken before the first merge and checked again after it, with #122 and main merged on the one side and this branch on the other: every script a page names has the same name and size as before the merge, so no figure for script moved.

**What was in the script, and why.** The home page asked for 1,457.8 kB of script, and 850.0 kB of it was records: the Village's record and its pictures (576.6 kB), the catalog (134.2 kB), the landmark index (78.7 kB) and the code that goes with them. Two files marked `'use client'` imported them, and what such a file imports goes to the browser with it.

1. `src/components/village-media.tsx` imports the Village's record for the galleries of `/explore` and `/village`. The home page's Village strip is drawn on the server and already handed its cards plain props, but the three pieces it draws (the picture on a card, a credit, "View street") lived in that file.
2. `src/components/landmarks/home.tsx` imported the landmark catalog to draw five pins and ten cards, and the catalog joins the landmark index to the site's own records.

Every other page paid too. The logo links home, and the router fetches the page behind a link in view, with its script.

**What changed.**

1. **The Village's cards.** `src/components/village-parts.tsx` (new) holds the picture on a card, the credit, "View street" and the window it opens, moved as they were. They are given all they draw and import no record. `building-card.tsx`, `building-list.tsx` and `story.tsx` import them from there. `village-media.tsx` keeps the galleries, which read the records, and draws its credits and Street Views with the same pieces.
2. **The landmarks.** `src/components/landmarks/home-landmarks.tsx` (new, a Server Component) reads the catalog and hands each pin seven fields and each card nine, with five of its photograph, as plain rows. It also holds the list of pins, with their icons. `home.tsx` keeps the pins, the cards, the filter and the drawer's host, and imports only the catalog's types. `src/app/page.tsx` changed one import.
3. **Three files of `src/content/` that import nothing**, in the manner of `directory-filter.ts`: `street-view.ts` (how a Street View is named and where it is shown), `landmark-status.ts` (whether a landmark stands, and how that reads) and `village-href.ts` (the Village's address on the map). Each is code moved out of `village-media.ts`, `landmark-catalog.ts` and `village.ts`, which export it again under the same names, so no other file changed what it imports.
4. **The drawer.** A landmark's drawer is fetched when a pin or a card is first pressed, and it does read the landmark index and the catalog. It also imported `villageHref` from `village.ts`, and so the Village's whole record, for one address. It now imports it from `village-href.ts`.

**First load, before and after.** As #122 measured: `next build --webpack`, served by `next start`, the scripts each page's HTML names, gzip at level 9 (`scripts/first-load.mjs`). The build before is #122's head, and it gives #122's figures again.

| Page | Before, raw | After, raw | Before, gzipped | After, gzipped |
|---|---|---|---|---|
| `/` | 1,457.8 kB | 627.5 kB | 323.2 kB | 196.5 kB |
| `/about` | 611.2 kB | 611.0 kB | 190.4 kB | 190.4 kB |
| `/explore`, `/village` | 2,800.8 kB | 2,800.8 kB | 648.7 kB | 648.5 kB |

Each figure counts Next's polyfills, 112.6 kB (39.5 gzipped), which a current browser never fetches. Without them the home page goes from 1,345.2 kB to 514.9 (283.7 to 157.0 gzipped). What the home page asks for beyond what every page asks for was six scripts of 850.0 kB (134.5 gzipped) and is two of 20.0 kB (7.9 gzipped). No script its HTML names holds the Village's record, its pictures, the catalog or the landmark index. The twelve other pages #122 measured are within 0.2 kB of its table, raw, and within 0.1 kB gzipped, but for `/storms`, 0.7 kB more gzipped (257.4 to 258.1), where webpack divided the same script another way.

**What `/about` fetches ahead**, in its first six seconds (`scripts/later-load.mjs`):

| | Before | After |
|---|---|---|
| Named in the HTML and fetched | 498.6 kB, 150.9 gzipped | 498.4 kB, 150.9 gzipped |
| Fetched ahead by the router | 1,392.4 kB, 270.4 gzipped | 707.7 kB, 178.5 gzipped |
| Together | 1,891.0 kB, 421.3 gzipped | 1,206.1 kB, 329.4 gzipped |
| Fetched when Search is first pointed at | 206.9 kB, 56.5 gzipped | 206.9 kB, 56.5 gzipped |

Of the 707.7 kB, 20.0 is the home page's. The rest belongs to the other pages behind the header's links: `/storms` (224.9 kB), `/saved` (157.9 kB, 134.2 of it the catalog), `/houses` (141.3 kB), `/branding` (115.6 kB) and `/values` (47.9 kB).

**What it costs.**

1. **The page's HTML is 12.9 kB larger** (166.3 kB to 179.2, and 24.7 to 27.5 gzipped). With main merged in it is 166.5 kB to 179.4, #120's line being in both. The rows the server hands the pins and cards travel in the page, where they used to be worked out in the browser from the records. The router fetches the same rows when it fetches the home page ahead: that payload went from 55.5 kB to 67.8 (10.4 to 13.3 gzipped).
2. **A drawer opened before the router has fetched anything ahead waits for more.** The catalog and the landmark index came with the page and now come with the drawer:

| First opening of a landmark on the home page | Before | After |
|---|---|---|
| The router has fetched the map ahead, as it has within seconds | 598.8 kB, 101.6 gzipped | 601.9 kB, 102.8 gzipped |
| Nothing fetched ahead | 585.4 kB, 92.4 gzipped | 783.2 kB, 135.8 gzipped |

Without the fourth change above the last figure was 1,391.0 kB (210.3 gzipped). The page and the drawer together, with nothing fetched ahead, went from 1,930.5 kB to 1,298.1.

**What the home page still downloads.** A first load is what a page must have before it answers. Half a second later the home page's own router fetches ahead the pages behind its links, and "Explore the island" is one. The map reads all of these records for itself, so a visitor to the home page still downloads them, after the page answers and not before:

| The home page's first six seconds | Before | After |
|---|---|---|
| Named in the HTML and fetched | 1,345.2 kB, 283.7 gzipped | 514.9 kB, 157.0 gzipped |
| Fetched ahead by the router | 1,763.5 kB, 445.4 gzipped | 2,577.3 kB, 565.5 gzipped |
| Together | 3,108.7 kB, 729.1 gzipped | 3,092.2 kB, 722.5 gzipped |

So on the home page the gain is in how soon it answers (830 kB less script to fetch, read and run first), not in what a visit downloads. On every other page it is 685 kB less script downloaded. The figure fetched ahead before is the total less what the HTML names.

**The home page is the same to the reader.** Compared between the build before and the build after, in a browser at 1440 by 900 and 390 by 844:

- The page as the server sends it, with its scripts taken out and the names of its own files evened: 101.9 kB, the same byte for byte. It holds 5 pins, 10 landmark cards, 18 Village cards and 31 pictures.
- The page after its script has run, at both sizes with the library's pictures answered and at 1440 with them refused: the same markup.
- The band of landmarks under All, Standing and Lost. The drawer opened from a pin and from a card, with where focus and the address are after Escape. The windows of all 12 "View street" buttons. The strip after "Next buildings". All the same markup.
- Nine screenshots, three of the whole page and six of the drawer: not one pixel differs.

Outside hosts are refused on this machine, so the library's photographs were compared by what the markup asks for (address, sizes, description, lazy loading, no referrer) and not by their pixels.

The comparison was made again after main was merged in, between #122 with main and this branch with main: the 34 captures of markup and the nine screenshots are the same. One capture of the build before had to be taken twice. The small picture of the map under "Where to start" is loaded lazily, and at 390 px it had arrived in one screenshot and not in the other, which two captures of that same build also show.

**Tests.**

- `tests/home-records.test.ts` (new) reads the imports, as `tests/header-search.test.ts` does. No Client Component the home page draws from the server reaches a file of `src/content/` or a JSON file, but for `street-view.ts` and `landmark-status.ts`, which must themselves import nothing. No file that reads the records for the page is marked `'use client'`. The only things the page's Client Components fetch later are the landmark drawer and the local edition's invitation, and the drawer does not reach the Village's record. The pins and cards print what the catalog holds. Put back six ways (the catalog imported by the pins, the Village's pictures by a card, the strip drawn from `village-media.tsx`, `'use client'` on the server's file, a record imported by `street-view.ts`, a record fetched by a card as soon as it runs), it fails each time.
- `tests/browser/home-load.spec.ts` (new) holds the built site to it: with the router's own fetches refused, no script the home page fetches holds any of the four records, the page shows its pins and cards all the same, and the catalog and the landmark index arrive when a landmark is opened. It fails on the build before, naming the Village's script. It asks the site as a host serves it (the second of the suite's two servers), and that was learned the hard way: as first written it asked the suite's first server, the local edition, and failed there in the whole suite, here and on GitHub. See the fifth thing under "Not done".
- The reader of imports moved from `tests/header-search.test.ts` to `tests/support/imports.ts`, and the three helpers that watch a page's scripts from `tests/browser/search-load.spec.ts` to `tests/browser/scripts.ts`, so that the new tests and #122's use the same ones. #122's tests are otherwise as they were.

**Checks.** On this branch with main merged in the first time. The second merge changed no file but this one. `npm run typecheck` is clean. `npm test`: 1,313 of 1,313 pass. `npm run build` passes. `SOFTWARE_GL=1 npm run test:e2e` on one worker, one hour: 464 of 465 pass. The one that failed was this change's own new test, `home-load.spec.ts`, as first written, which asked the local edition (the fifth thing under "Not done"). Mended, it passes under the suite's own two servers with the other tests of the home page's files (`home`, `landmarks`, `buildings` and `search-load`, 35 tests in all), and it still fails when it is pointed at the local edition. The other 464 were not run again on this machine, the mend having changed that one file. On GitHub the commit with the mend (`34279e4`) passed all of it: `verify` and the eight browser shards. The commit before it (`076626f`) failed in the shard that held that test, 1 of 58, and its run was cut off by the next push with three shards unfinished. The timeline test that ran out of time for #122 passed here this time.

**Not done.**

1. **The home page fetches the map ahead**, 2.6 MB of script with these records in it, for "Explore the island" and the links on its cards. Whether the way into the map should be instant at that price is the owner's choice, as the logo's prefetch was in #122. The logo's now costs every other page 20 kB.
2. **`/saved` holds the catalog** (134.2 kB, 29.6 gzipped), and the header links to it, so every page still fetches the catalog ahead. Its list could be given what it shows as the home page's cards now are. That is also why the first use of Search still fetches 206.9 kB and not 443.6.
3. **The drawer fetches every landmark's story at once**: 388.6 kB (43.2 gzipped) for 24 landmarks, to show one.
4. **Focus after a second drawer.** On the home page, close a drawer opened from a pin, open another from a card and close it: focus goes back to the pin, at the top of the page. `LandmarkHost` remembers what opened the first drawer and never forgets it. It is so on main and was left as it is, since this change was to alter nothing the reader meets.
5. **On the computer that runs the local edition the home page still fetches the catalog**, once it is running and before anything is pressed. There the page draws the invitation to share a memory (`src/community/invite.tsx`, fetched apart so that a built page carries no trace of it), and the invitation's photograph is drawn by the archive's component, which reads the catalog: 134.2 kB in one more script. A hosted site never fetches the invitation, so no reader pays for it. Handing the invitation its photograph from the server would put a trace of it in the built page, which that file is written to avoid, so it was left.
6. Carried from #122: a compiled index for the search, and the timeline test that runs out of time.

# A timeline test that looked at the legend too soon · December 29, 2026

Branch `claude/lucid-maxwell-mf9py4`, from main at `cd1e3b2`, the merge of pull request #120, with main at `46c1d51` (#122) then at `37bedd8` (#121, #123) and at `1750859` (#127) merged in. Pull request 125 to main, not merged. Only `tests/browser/timeline.spec.ts`, `DECISIONS.md` and this file changed: no page, no package, nothing under `research/`.

**What failed.** "Reset with an era's last row near the top keeps the next era's heading in view · desktop" ran out of its 135 seconds with no graphics card: 5 runs in 40 as reported on main at `ad5dc19`, 2 in 40 here on the same commit. At phone size it did not.

**Why.** On a wide window the legend is an open panel until the reader scrolls, then folds to its pill. The page hears of a scroll in the browser's next frame, and React draws the fold in a task of its own after that frame. The test scrolls and then calls `showLegend`, which looked at once. When it looked before the fold it found the panel open and returned, the panel folded, and the click on Reset waited for a hidden link until the time ran out. The page does as designed. The race was in the test.

**The fix.** `showLegend` waits for the page to answer its last scroll before it looks: for a frame, whose callbacks run after its scroll events, then for an idle callback, which runs once the page has run all it had queued. No length of time is waited for. A call took 30 to 50 ms on average here and 350 ms at most; with the processor slowed six times, 160 to 290 ms and 1.1 seconds at most. No line of any test changed. The test opens the legend from its pill, as it did in the runs that passed before, and checks what it checked.

**Why not wait for the dock's `data-state`.** Where the page stands does not say which state is coming. A panel that held focus while the page scrolled stays open after focus has left it, until the next scroll: 5 times of 5 here. A helper that waited for the pill there would wait for good. A retry inside the helper would not help either: the fold lands after the helper has returned. `DECISIONS.md` has the rest.

**Other callers of `showLegend` and `tick`.** `tick` calls `showLegend`, so both are mended. Measured on main with a probe in the helper that was then taken out, 40 runs each at desktop size:

| Test | How it scrolls before the legend | Looked too soon |
|---|---|---|
| Reset with an era's last row near the top (the one reported) | `scrollBy` | 2 of 40 |
| axe finds no WCAG 2.1 A or AA problem | a jump to a card's address on a page already open | 1 of 40 |
| Reset with every kind on | `scrollBy` | 0 of 40 |
| Back and Forward after a search result | a search result's jump to a card | 0 of 40 |
| the legend adds and removes the storms | the page opens at a card's address | 0 of 40 |
| with reduced motion nothing moves | the mouse wheel, then a wait for the place | 0 of 40 |

The second may well be the failure noted on December 28 as `timeline.spec.ts:440`, "once under load": that test began on line 440 then. What it said when it failed was not kept, so this is not certain. The third and fourth are open to the same race and did not lose it in 40. A page that opens at a card's address has folded by the time it is ready, 140 times of 140, so the fifth is not open to it. The other callers use the legend before anything has scrolled. A phone's legend is a sheet that Show opens, so no phone test is open to it.

**How it was shown to hold.**
1. Outside the suite, in the same browser drawn on the processor, a scroll and then the old look: the panel was seen open and then folded 17 times in 60, and 3 in 60 with four other processes busy.
2. The same with the new wait: the fold was there every time, 760 of 760 (400 plain, 160 with the processor slowed six times, 200 with four other processes busy). After a jump to a card's address on an open page: 200 of 200, the panel still open in 10 of them when the jump returned.
3. In the suite, on the build of `ad5dc19`: the reported test 120 of 120 at desktop size, the six tests above 25 times each at both sizes, 300 of 300, and the whole of `timeline.spec.ts` twice, 210 of 210.
4. On the build of this branch at `cd1e3b2`: the reported test 100 of 100 at desktop size and 40 of 40 at phone size, with no timeout. With main's #122 merged in: 100 of 100 at desktop size again, and the whole of `timeline.spec.ts` 105 of 105.
5. With the rule taken out of the page (era headings left out of `keepPlace`), the test fails 6 times in 6 at its own check: the heading moved by about 350 pixels. The page was then put back.

**Checks, with `SOFTWARE_GL=1`, before #122 was merged in.** `npm run typecheck` clean. `npm test` 1,302 of 1,302. `npm run build` passes. `npm run test:e2e`: 459 of 460 in one hour, the whole of `timeline.spec.ts` among them.

**With #122 merged in.** `npm run typecheck` clean. `npm test` 1,308 of 1,308. `npm run build` passes. `npm run test:e2e`: 464 of 464 in 55 minutes, the footer test below among them. On GitHub the pull request's checks passed at `b82aea5`: `verify` and all eight shards of the browser tests.

**With #121 and #123 merged in as well.** Another session merged main at `37bedd8` into this branch on GitHub at 18:39 UTC. That merge was kept, not overwritten. Neither pull request touches the timeline or its tests. On that tree: `npm run build` passes, the reported test 100 of 100 at desktop size, and the whole of `timeline.spec.ts` 105 of 105. The type check, the unit tests and the whole browser suite were not run here again after it: GitHub's checks ran them on the pull request at `5e29c93`, and `verify` and all eight shards passed. Main at `1750859` (#127, nine photographs' addresses) was merged in after that, with nothing rerun here.

**The one failure, before the merge, is not from this change.** `prefetch.spec.ts:99`, "the footer's links prefetch nothing · desktop", which runs before the timeline spec, found `/explore` prefetched. It then passed 20 times of 20 alone and 25 of 25 with its file, and it passes on GitHub for main at `cd1e3b2`. A likely cause, not confirmed: until its scripts run, the header's Explore button is a plain link to `/explore` (`NavGroup` in `site-nav.tsx`), and on a slow machine Next can see that link before it becomes a button. Every other route in the failing run is one a passing run prefetches too. It is left for a change of its own.

# The last nine photographs at sizes Wikimedia cuts · December 29, 2026

Branch `claude/magical-fermi-gq9gvv`, with main at `37bedd8` merged in. The owner asked for the nine photographs that #119 left, and gave the sizes of eight, which Wikimedia would not give to this machine.

The eight Commons photographs of the Creation series, `ast-9901` to `ast-9908`, and one of 36 Columbia Dr, `ast-9415`, were linked to the untouched original. The liner Majestic leaving Southampton is 8,592 pixels wide and 6.8 MB. The eight now come at 1,280 and the house at 500, since its original is 640. Zooming brings the original. No other address in the compiled data changed.

`tests/wikimedia.test.ts` now reads every JSON file under `src/content`, not a list of them. On the data before this change it failed on these nine and on nothing else. The check for copied house pictures knows a file by its own name, without the size before it.

**Not done.** Four photographs are still in the archive twice: `ast-9308`, `ast-9309`, `ast-9310` and `ast-9316`. The entry above mends that.

# The last two names that left out what is shown: the year ruler and the gallery's thumbnails · December 29, 2026

Branch `claude/exciting-gauss-0noruo`, made on `claude/laughing-clarke-9kzwrj`, pull request #126, since #126 was still open: first on #126 at `033d950`, which was main at `37bedd8` and #126's ten files, and then brought up to #126 at `9418a3d`, which had taken main at `04e016e` with pull requests #125 and #127. This change is sixteen files. Until #126 is merged, this branch's pull request shows nineteen against main: #126's ten and these sixteen, seven of them the same files. These are the two that #126 found and did not change, and they were the last known cases of axe-core's `label-content-name-mismatch` (WCAG 2.5.3, Label in Name). Nothing under `research/` and nothing of `/timeline` was edited. `tests/browser/timeline.ts`, which is edited, is the helper for the map's year ruler and no test of the `/timeline` page uses it. No new package.

**Reproduced first, on #126's build.** axe-core 4.14.1, the one rule, at 1440 by 900 and at 390 by 844, with every request that leaves the server refused or answered with a drawing.

| Where | At a desk | On a phone |
|---|---|---|
| `/explore?place=f-4c-phantom-crash-1966&year=1966` | 1: "82" | none, the Time sheet being shut |
| `/explore?year=1966`, the Time sheet open on a phone | 1: "82" | 1: "82" |
| `/explore?year=1926` | 2: "27", "28" | 4: "27", "28", "66", "82" |
| `/explore?year=1965` | 2: "66", "82" | 2: "66", "82" |
| `/explore?year=1981` | 2: "66", "82" | 1: "82" |
| `/explore` at today's year | none | none |
| `/village` at three years, and at today's with the Time sheet open on a phone | none | none |
| The gallery of `/village?building=bld-0005`, opened | 2: both thumbnails dated "1970s" | 1 or 2, as they scroll into the strip |
| The galleries of `bld-0028` and `bld-0029`, opened on each of the two | 2 in each: the same two photographs | 2 in each |
| The tour's viewer at `/tour#village` | 1: a thumbnail dated "1960s" | 1 |
| The tour's viewer at `/tour#mirasol` | 1: a thumbnail dated "1960s" | 1 |

So there were eight thumbnails in five galleries, and not two in one. The two photographs of the 1970s are in the galleries of three Village buildings, and the tour, which opens the same viewer, has a photograph of the 1960s at each of two stops. Every date in the compiled content was read for its form: 8,271 of them, 8,046 with a year. In 25 the year is joined to something, and every one of those is a decade, written ten ways, such as "1970s", "circa mid-1960s" and "About 1930s".

One more thing about how axe-core decides, read in its source: it drops whatever stands in brackets from both the name and the words shown before it compares them. So "1982 (82)" would not have held "82".

**The cures.** Both are weighed in `DECISIONS.md`, under "A control is named by what it shows".
1. **A year written short on the ruler is named by its two figures and then by the year.** "82" is named "82: 1982", and "27", "28" and "66" likewise. The other seventeen marks are written whole and named as before. Nothing is drawn differently: the ruler was photographed on #126's build and on this one at 1926, 1966 and 1981 at both sizes, and the six pairs are the same byte for byte. Four figures were not taken because a year is 24 px wide and a year in four figures is 23 to 27 px. `markName` in `components/ruler-motion.ts` writes the name, and the ruler itself calls it (`components/year-ruler.tsx`), so no mark can be written one way and named another.
2. **A thumbnail shows the year as its date writes it.** "1970s" for a decade, where it showed "1970". `yearWord` in `components/gallery/year-word.ts` gives the run of letters and figures that holds the year, which is a whole word of the date and so of the name. A full date still shows its year. The panel that stands in for a preview that did not load (`components/gallery/collection.tsx`) shows the same word, so one photograph is not written two ways. It fits: on a phone a thumbnail is 56 px wide and "1970s" is 27 px, 3 px from the left edge, where "1970" was 22 px.

**The Village's ruler was checked and is not at fault.** It is the same component, and its marks are dots with nothing written on them, in a part kept from assistive technology. They are not buttons. A test now holds that.

**Tests.**
1. `tests/browser/accessible-names.spec.ts` has 16 more, 70 in all. Two for the ruler on `/explore`, one at each size: every mark's name is read directly, on show or not, the four short ones by name, and then the ruler is brought to 1966, 1926, 1965, 1981 and today and scanned at each, with the short marks beside the marker checked to be on show. Two for the Village's ruler. Twelve for the opened gallery (the Village building and the two tour stops, at both sizes, pictures refused and answered): every thumbnail's name, that what its corner shows is a whole word of that name, then each thumbnail dated to a decade opened, read against the caption, measured inside its thumbnail and scanned.
2. The exception for `.rulerMarks` is gone from the table of drawers, so the scans of the two drawers on `/explore` are the whole page.
3. `tests/year-ruler.test.ts` holds `markName` and draws the island's ruler to check all 21 marks. `tests/record-drawer.test.ts` holds `yearWord` over thirteen forms of date and draws the viewer's strip.
4. Lookups by year: `record` in `tests/browser/timeline.ts` finds a marked year however it is written, and `yearName` is what it matches. The two assertions on `aria-label` in `year-ruler.spec.ts` use it, and so do the four lookups in `journeys.spec.ts`, `gallery.spec.ts` and `landmarks.spec.ts`, which asked for "1952", "1954" and "Today" by their exact names. Those three names did not change. They go through the helper so that a new record the year before one of them does not break a test of something else. `time-dock.spec.ts` reads the titles of the Village's dots and needed nothing.
5. Against #126's build: 14 of the 16 new tests fail and the two for the Village's ruler pass, as they should. The scan of the event's drawer at a desk fails too, in both picture states, now that it reads the ruler. The new unit test for the ruler fails against the old component.

**Checks (December 29, 2026), in a container with no graphics card.** Main moved while they ran, and #126 with it, so there are two trees. Nothing that came in touches a file this change touches.
1. **As first written, on #126 at `033d950`.** `npm run typecheck` clean. `npm test` 1,312 of 1,312, which is the 1,310 of #126 and two new. The Python tests the workflow runs, 20 of 20. `npm run build` passes. `SOFTWARE_GL=1 npm run test:e2e` 558 of 558 in 57.4 minutes on one worker, none flaky, which is the 542 of #126 and the 16 new.
2. **On #126 at `9418a3d`**, which brought main's #125 and #127, and which is this branch as it stands. Typecheck clean, 1,312 of 1,312, 20 of 20, and the build passes. The browser suite on this tree was still running here when this was written, and is run by the pull request's own checks. Its result is in the pull request.

The browser suite was run with the container's own Chrome through `CHROME_PATH`. `PROGRESS.md` was the only file to settle by hand when the branch was brought up to date. It is #126's file, in its order, with this entry added above #126's.

**Looked at outside the suite.** The one rule was run again on this build wherever it had found something on #126's: the ruler at the five years and both sizes, the drawer of the event, the Village at three years, the galleries of the three Village buildings opened on each photograph dated to a decade (in both picture states for `bld-0005`), and the tour's viewer opened at both stops. No node anywhere. The strip was photographed at 390 by 844 with its pictures answered and refused: "1970s" stands in its corner in both, and matches the "1970s" of the caption above it.

**Not done.**
1. **Not tried in Safari, with a screen reader or with voice control.** The names were read from Chrome's accessibility tree, by Playwright and by axe-core. How a screen reader says "82: 1982" was not heard.
2. **W3C's page on this criterion is still out of reach from this container**, so the decision rests on the rule in `DECISIONS.md` and on axe-core's reading, and quotes no guidance.
3. **A date with its year in brackets**, such as "Undated (c. 1926)", would show "1926" under a name that axe-core reads without it. No date in the content is written so today.

# Names that hold what is shown, in the drawers · December 29, 2026

Branch `claude/laughing-clarke-9kzwrj`, made on `claude/zealous-hawking-bj78iy`, pull request #123, at `333c5d9` while that was open, and brought up to its last commit, `3b735e6`. Main took #123 as `37bedd8` while this branch's pull request, #126, was being opened, with the same files as `3b735e6`. So against main this branch is its own ten files. The two of finding 5's kind that #123 left in drawers the audit's sweep does not open, and a third met while reproducing them. Nothing under `research/` and nothing of the timeline was edited: the timeline has its own viewer and does not use the numbered source links or the photo collection. No new package.

**Reproduced first, on #123's build.** axe-core 4.14.1, `label-content-name-mismatch` alone, at 1440 by 900 and at 390 by 844, with every outside picture refused and then answered. The second case had only been read in the code. It is real.

| Drawer | Pictures refused | Pictures answered |
|---|---|---|
| A building of the Village, `/village?building=bld-0005` | 5 at both sizes: the large photograph, the last preview, three ranges of sources | 4 at both sizes: the last preview, three ranges |
| An event, `/explore?place=f-4c-phantom-crash-1966&year=1966` | 2: the large photograph, one range | 1: the range |
| A landmark, `/explore?landmark=davis-island-yacht-club` | 3: the large photograph, the last preview, one range | 2: the last preview, the range |
| A landmark opened from a pin on the home page | 2 at a desk, 1 on a phone | 1 at a desk, none on a phone |

How axe-core decides, read in its source: it takes the text on screen inside a control that has an `aria-label`, whether or not that text is hidden from assistive technology, splits it and the name into words, and asks for the shown words side by side in the name, in order. So "15–17" is "15" and "17", which "Sources 15 to 17" does not hold side by side. "+13" is "13", which a name without the count does not hold. A preview's panel with a year alone often passed, because "1966" is a word of "May 26, 1966". The count is found on a phone only once the sheet is drawn up, since a sheet that is down cuts the previews off.

**The cures.**
1. **A range of sources is named as it is written.** A link that shows "15–17" is named "Sources 15–17", where it was "Sources 15 to 17". The old name was written so that a range is read aloud as a range, and it was weighed against that: see "A control is named by what it shows" in `DECISIONS.md`. One function in `components/record/sources.ts` now writes the numbers for the link and for its name. A single number is "Source 5", as before.
2. **The buttons of a photo collection have no `aria-label`** (`components/gallery/collection.tsx`). Each begins, in words that are not shown, with what the label said: "Open photograph 3 of 17", what it is of and when. So a button whose photograph loaded is named exactly as before. Then comes whatever it shows. A large photograph that did not load: "· Photograph unavailable here The description and archive record are below". A preview that did not load: "· Photograph unavailable here · 1935", the year being all its panel shows. The last preview: "· +13 more photographs". The panel was marked as an image named by the photograph's description, which kept its own words out of the name. It is read as it stands now. Chrome's accessibility tree gives the same names as the tests read.
3. **The handle of a sheet on a phone**, found on the way. Drawn up, it shows "Map" and was named "Show less of the record". It is named "Map: show less of the record". Down, it shows "More" and is named "Show more of the record", as before. It is in every record's and landmark's drawer on a phone, and the sweep never draws a sheet up.

**Found on the way and not changed.** Both are outside the drawers, and each needs a choice about what is shown.
1. **The year ruler under the map on `/explore`.** A marked year that follows another marked year shows its last two figures and is named by the year: "27", "28", "66" and "82" for 1927, 1928, 1966 and 1982. axe-core reports the one that is on screen, which depends on the year the ruler is at: "82" at 1966 at a desk. At today's year none is on screen, which is why the sweep did not see it. The cure is to show four figures or to put the short form in the name, and other tests find these buttons by their year.
2. **The strip of thumbnails in the opened gallery** (`components/gallery/photo-viewer.tsx`, which the tour uses too). Each thumbnail shows the year of its date in its corner and is named with the whole date. For a decade the two differ: "1970" is shown and the name says "1970s". Two thumbnails of one Village building today. Showing "1970s" would cure it and would be truer to the record.

**Tests.** `tests/browser/accessible-names.spec.ts` has 16 more, 54 in all: four drawers (a Village building, an event, a landmark on the map, a landmark from the home page), each at both sizes with pictures refused and answered. Each reads the name of every button of the collection directly, checks that the words a button shows are in its name whole and in order, reads the handle down and drawn up, reads the label of every numbered link and the name of each one on show, and then runs axe-core's rule over the whole page. On `/explore` the scan leaves out the marks of the year ruler, for the reason above, and says so. The scan of "a row of the photographs over time", which #123 kept to `.villagePhotos` because of the source links, is the whole page now. `tests/record-drawer.test.ts` holds the new name of a range, that every figure shown is a word of the name, and that the buttons of a collection carry no `aria-label` and hide nothing they show. Against #123's build, with these tests, all 16 fail and so does the widened scan: 17 of 17.

**Checks (December 29, 2026), in a container with no graphics card.** Main moved twice while they ran, and #123 with it, so there are three trees.
1. **The code as first written, on #123 at `333c5d9`.** `npm run typecheck` clean. `npm test` 1,303 of 1,303, which is the 1,302 of #123 and one new. The Python tests the workflow runs, 20 of 20. `npm run build`. `SOFTWARE_GL=1 npm run test:e2e` 535 of 535 in 52.8 minutes, none flaky, which is the 519 of #123 and the 16 new.
2. **With main at `46c1d51` merged in**, which brought pull requests #120 and #122. Typecheck clean, 1,309 of 1,309, 20 of 20, the build, and the browser suite 539 of 539 in 53.3 minutes, none flaky.
3. **On #123 at `3b735e6`**, which brought pull request #121, which is this branch as it stands, and which is what main holds since #123 was merged. Typecheck clean, 1,310 of 1,310, 20 of 20, and the build. The browser suite on this tree is run by the pull request's own checks, and its result is in the pull request.

`PROGRESS.md` and `DECISIONS.md` were the only files to settle by hand each time this branch was brought up to date. They are #123's, in its order, with this entry and this branch's change to one section added. The browser suite was run with the container's own Chromium through `CHROME_PATH`.

**Looked at outside the suite, on the first tree.** The four drawers were scanned with the sources opened at a note, with every folded part opened and as a full record, at both sizes and in both picture states: no node in any drawer. The large photograph, the row of previews and the handle were photographed on #123's build and on this one, in the Village drawer and the home page's, at both sizes and in both picture states: 18 pictures, each the same byte for byte, so nothing is drawn differently.

**Not done.**
1. **The two above**: the ruler's short years and the gallery's decade thumbnails.
2. **Not tried in Safari, with a screen reader or with voice control.** The names were read from Chrome's accessibility tree, by Playwright and by axe-core. In particular, how each screen reader says "Sources 15–17" was not heard.
3. **W3C's page on this criterion could not be reached from this container**, so the decision rests on the rule in `DECISIONS.md` and on axe-core's reading, and quotes no guidance.

# Three layout faults · December 28, 2026

Branch `claude/clever-pascal-0nkbcj`.

1. Home timeline: tile headings were aligned to the bottom, so a two-line span lifted its era name above the others. They now align to the top. The storms era has a mat that reads "No cleared photograph yet" in place of a tall panel.
2. Home Village strip: card titles touched their pictures. They now have 14 px above them.
3. An open header menu was painted under the tour's sticky bar. The header now rises above it while a menu is open.

# The catalog leaves every page's first load · December 29, 2026

Branch `claude/exciting-heisenberg-6590vh`, from main at `ad5dc19`, the merge of pull request #119. This is finding 2 of the audit in pull request #121, which is still open: the header's search put the whole catalog in every page's first load. Nothing under `research/` was edited, nothing in `/timeline`, and no package was added.

**Two things put it there, not one.** The audit named the first. Measuring found the second, which was hidden behind it.

1. `src/components/header.tsx` imported the records, the photographs, the stories, the three series, the evidence and the timeline index to search them. The header is in the root layout, so their script was in every page: 444 kB, 103 gzipped.
2. Every page also fetched all of the home page's script: 850 kB, 134 gzipped, with the Village's records (577 kB) and the catalog in it. Next's webpack build lists, for each page, the script each Client Component needs, and a component that both the root layout and the home page draw from the server is listed with the home page's. The footer's links, its invitation and the links on the not-found page were three such.

The two share the catalog's own 134 kB, so the audit's "about 1.1 MB" was the two together, and the larger part of it was never the search's. Taking the imports out of the header alone left 1,459 kB of the 1,767 on `/about`.

**What changed.**

1. The search is `src/components/header-search.ts`, the same code moved. The header imports nothing from `@/content`. It fetches the search when Search is first pointed at, focused, pressed or opened, and the root layout works out on the server the list an open search shows before anything is typed (every place and every Island Story, 2.1 kB) and hands it to the header.
2. The footer (`src/components/footer.tsx`) and the body of the not-found page (`src/components/missing.tsx`) are Client Components, so the root layout draws nothing from the server that the home page also draws. Their markup is as it was.

**First load, before and after.** The scripts each page's own HTML names, as the audit counted them: `next build --webpack`, served by `next start`, gzip at level 9 (`scripts/first-load.mjs`, new). Main at `ad5dc19` gives the audit's figures again.

| Page | Before, raw | After, raw | Before, gzipped | After, gzipped |
|---|---|---|---|---|
| `/about` | 1,767.2 kB | 611.2 kB | 396.8 kB | 190.4 kB |
| `/sources` | 1,766.5 kB | 610.5 kB | 396.5 kB | 190.1 kB |
| `/stories` | 1,769.7 kB | 613.7 kB | 397.8 kB | 191.4 kB |
| `/places` | 1,774.6 kB | 618.6 kB | 399.3 kB | 192.9 kB |
| `/archive` | 1,767.2 kB | 611.2 kB | 396.8 kB | 190.4 kB |
| `/timeline` | 1,788.5 kB | 643.7 kB | 403.4 kB | 201.3 kB |
| `/values` | 1,811.6 kB | 655.6 kB | 411.6 kB | 205.2 kB |
| `/branding` | 1,781.0 kB | 723.0 kB | 401.6 kB | 210.2 kB |
| `/houses` | 1,905.0 kB | 749.0 kB | 419.3 kB | 212.8 kB |
| `/saved` | 1,771.4 kB | 765.6 kB | 398.6 kB | 227.9 kB |
| `/storms` | 1,988.6 kB | 832.6 kB | 463.8 kB | 257.4 kB |
| `/tour` | 2,307.8 kB | 1,151.8 kB | 550.5 kB | 344.1 kB |
| `/` | 1,763.7 kB | 1,457.8 kB | 395.2 kB | 323.2 kB |
| `/explore`, `/village` | 3,107.9 kB | 2,800.8 kB | 721.0 kB | 648.7 kB |

Each figure counts Next's polyfills, 112.6 kB (39.5 gzipped), which the HTML names for old browsers and a current one never fetches. Without them `/about` goes from 1,654.6 kB to 498.6 (357.3 to 150.9 gzipped). Of the 1,074 pages the build prerenders, all asked for the home page's script before and one does now, the home page. The home page, the map and the Village still hold the Village's records and the catalog in their first load because their own components read them.

**What a first load is not.** About half a second after a page is running, Next's router fetches ahead the pages behind the links in view, with their script. The logo links to the home page, so its script, the Village's records and the catalog among it, is still downloaded on every page: after the page answers, and not before it can. On `/about`, in the first six seconds (`scripts/later-load.mjs`, new):

| | Before | After |
|---|---|---|
| Named in the HTML and fetched | 1,654.6 kB, 357.3 gzipped | 498.6 kB, 150.9 gzipped |
| Fetched ahead by the router | 439.5 kB, 119.1 gzipped | 1,392.4 kB, 270.4 gzipped |
| Together | 2,094.1 kB, 476.4 gzipped | 1,891.0 kB, 421.3 gzipped |
| Fetched when Search is first pointed at | nothing | 206.9 kB, 56.5 gzipped |

So what a page must have before it answers fell by two thirds, and what a visit downloads in all fell by a tenth. Where the router has fetched nothing ahead, the first use of Search fetches 443.6 kB (102.9 gzipped) in six scripts.

**The search behaves as it did.** Compared between the build before and the build after, in a browser:

- The header, the footer and the skip link as the server sends them are the same byte for byte on 15 pages, and so is the not-found page's body. The 21 links of the closed search are still in every page's HTML.
- For 309 searches drawn from every word the search reads, and the awkward ones (nothing, spaces, a full stop, initials, an address written three ways), the results are the same markup: 1,316 result links, 7 searches with no matches.
- The keyboard is the same: focus goes to the box, Escape empties a box that has words in it and a second Escape closes Search and gives focus back to its button, and Tab goes the same way.

**While the search is on its way.** The box takes what is typed. The list stays as it is with an empty box, residents' stories wait with it, and nothing says that a word has no matches. When the search arrives the list answers what was typed. If the download fails the list gives way to "The search did not load. Check the connection, then type again.", and the next letter asks again.

**Tests.** `tests/header-search.test.ts`: what each group finds, that the empty list is plain values, that nothing the header imports reaches `src/content`, and that the root layout and the home page draw no Client Component in common from the server. `tests/browser/search-load.spec.ts`: no script on `/about` or on a missing page holds any of the six sources until Search is pointed at or focused, when all six arrive; a search typed as the page becomes interactive, with the catalog held back, is answered when it comes; a failed download is said and asked for again. All four browser tests fail on main's build. `tapAsInteractive` moved from `navigation.spec.ts` to `tests/browser/interactive.ts`, which both files use.

**Checks.** `npm run typecheck` is clean. `npm test`: 1,308 of 1,308 pass. `npm run build` passes. `SOFTWARE_GL=1 npm run test:e2e` on one worker, 56.7 minutes: 462 of 464 pass, the four new tests among them. On GitHub the commit before this entry (`3fe4c61`) passed all of it: `verify` and the eight browser shards. Neither of the two that failed here uses the header's search, and neither failure is this change's.

1. `timeline.spec.ts:1528` at desktop size, "Reset with an era's last row near the top keeps the next era's heading in view", ran out of its 135 seconds. Run alone it does so 1 time in 10 on this build and 5 times in 40 on a build of main. The test's `showLegend` looks at the legend just after a scroll, finds it still open and returns. The legend then folds into its pill, and the click on Reset waits for a link that is no longer shown. `/timeline` and its tests were out of bounds for this change, so the test is as it was found.
2. `values.spec.ts:132`, "on a phone the dossier is a bottom sheet and nothing overflows", typed an address and pressed Enter at once, and the page fetches its addresses after it is running. Over 20 loads of each build, Enter came 6 to 58 ms after the addresses here and 11 to 78 ms after them on main, so the test passed by that much and no more. Run alone it passed 100 times in 100 on each build. It now waits for the address to be offered before Enter, as the first search in that file already did. With the addresses held back two seconds, the old steps open nothing and the new ones open the record.

**Not done.**

1. **The home page's own script.** It holds the Village's record and its pictures (577 kB, 64 gzipped) because `src/components/village-media.tsx` imports them to draw the Village's cards, and the catalog (134 kB) and the landmark index (79 kB) because `src/components/landmarks/home.tsx` does. With what goes with them that is 850 kB (134 gzipped) of the home page's 1,458, and it is what the router fetches ahead on every other page. Giving those components what they draw from the server would take it off both.
2. **A compiled index for the search.** Everything the search reads and prints is 89 rows: 20.6 kB, 7.0 gzipped. An index of that, made by the catalog, would replace the 207 to 444 kB the first use fetches now. It needs a second form of the search kept equal to the first, so it was left (see DECISIONS.md).
3. **The logo's prefetch** was left as it is. Turning it off would save the home page's script on every other page and make the way home slower. That is the owner's choice.
4. **The timeline test that runs out of time** (the first of the two under Checks) is left for a change that may touch `/timeline`'s tests.

# Bug and performance audit · December 28, 2026

Branch `claude/lucid-hypatia-ovcjhp`. The audit was made on main at `d916ca0` (pull requests 114, 115, 117 and 118 merged) and the branch was then carried onto main at `ad5dc19`, after pull request 119 was merged. Nothing under `research/` was edited, nothing in `/timeline`, and none of the Wikimedia sizing files. No package was added. The account, the tables and the ranked findings are in [docs/pull-requests/bug-perf-audit-2026-12-28](docs/pull-requests/bug-perf-audit-2026-12-28/README.md).

**Not measured on a real graphics card.** The container has none. Script times are with drawing switched off (`scripts/perf-free-graphics.mjs`); contexts, buffers, textures, listeners, workers and frames are counted, which is exact anywhere. Nothing here says how long a card takes to draw a frame.

**What was looked at.** `/explore`, `/village`, `/storms` and `/tour` at 1440 by 900 and 390 by 844: opening, drag, wheel zoom, turn, two finger pinch, years, map life, away and back, a hidden tab, reduced motion. Then 25 routes at both sizes for console errors, exceptions, hydration, failed requests, overflow, headings, names of controls, an axe-core scan and every internal link.

**Three faults corrected, each with a test that fails on main's build.**
1. The map kept its WebGL context after `/explore` or `/village` was left, until the browser's next collection: one context held after every visit, counted. `destroy()` now lets the context go when the canvas has left the page. None held now (`tests/browser/map-leave.spec.ts`).
2. The rank numbers in the street table on `/values` were a grey of 2.70 to 1 on the page. They take the site's muted ink, 6.54 to 1.
3. Each row of that table was ruled in two pieces a pixel apart, because the row's first cell was a flex box. The cell is a table cell again, with the rank and the name in a box inside it. Rows and columns did not move.

**Found sound.** No buffer, texture, program, worker, listener or frame loop is left behind by any 3D page. Changing the year and turning map life on and off gathers nothing. A hidden tab and reduced motion ask for no frames. The storm replay gathers nothing in eight changes of storm and asks for no frames paused, at rest or out of sight. The tour's large map keeps 60 frames a second in a drag and a pinch at phone size. The sweep found no exception, no hydration error, no page wider than its window and no broken link in 1,417.

**Written, measured and not taken.**
1. A shadow that waits up to 120 ms while the map moves. A pinch draws the shadow map again in 44 to 59% of its frames; with the change 13 to 18%, with 16 to 20% fewer draw calls and the same picture at rest. But script time was no better with drawing off, and the longest frame of a Village pinch was longer in four of eight runs. The gain is on the card, which could not be measured, so it is kept as a patch in the pull request's folder for a trial on a phone.
2. A clock reading kept for its second: 64 ms became 54 in a seven second pinch. Too little to carry.

**Left for the owner, by weight.** The header's search puts about 1.1 MB of catalog (190 kB gzipped) into every page's first load. Opening the map blocks the page for 0.9 to 1.8 s at a time. One contrast failure left, 4.38 to 1 on the Davis house badge, which is a brand colour. Visible text missing from accessible names on picture links. Two sideways-scrolling regions that a keyboard cannot reach in Safari at phone width. The rest is in the README.

**New scripts.** `scripts/perf-leaks.mjs` counts what a 3D page leaves behind. `scripts/site-sweep.mjs` is the sweep. `scripts/perf-free-graphics.mjs` gained a two finger pinch, the wait from a pointer move to its picture, and the share of frames that draw the shadow map.

**Checks on the final code, on main at `ad5dc19`.** `npm run typecheck` clean. `npm test` 1,303 of 1,303. `npm run build` passes. `npm run test:e2e` with `SOFTWARE_GL=1` and no retries: 463 of 463 in 1.1 hours. Before 119 was merged the branch had 461 of 461 in 1.1 hours, and main at `d916ca0` before any change 458 of 458 in 1.0 hour. `python research/tools/validate.py`: 0 errors, 0 warnings.

# Names that hold what is shown, and no box a keyboard cannot scroll · December 29, 2026

Branch `claude/zealous-hawking-bj78iy`, from main at `ad5dc19`, the merge of pull request #119. Findings 5 and 6 of the audit in pull request #121, which is still open. Its `scripts/site-sweep.mjs` was run from its branch at `2a5074f` and is not part of this branch. Nothing under `research/` and nothing of the timeline was edited. No new package.

**Finding 5: words on a link or button that its name left out (WCAG 2.5.3, level A).** The sweep found axe-core's `label-content-name-mismatch` on 15 page loads. Twelve of them show only when an outside picture does not load, as on the audit's machine and on this one: the words that stand in for the picture, such as "Preview unavailable · See the library record", were shown inside a link or button whose `aria-label` named the picture alone. Those are About, two stories, the overview of the stories, a record page of the archive and `/branding`, at both sizes. Three show for every reader: the Coliseum's pin on the home page, a Village card whose picture is a plate of words, and "Sort by waterfront" on a heading that reads "Water" on a phone.

In each place the name now holds what is shown, whether the picture came or not.
1. **A link or button around a print from a library** (`Photo` in `components/archive.tsx`, the Enlarge button of a record page, the Village's gallery buttons, a piece on `/branding`) has no `aria-label`. Its name is what it does, in words that are not shown, and then what it holds: the picture's description, or the stand-in's words. The stand-in (`components/print.tsx`) is named by the description and then by the words it shows.
2. **A photograph of a story series** (`story-series-photo.tsx`, `creation/photos.tsx`) keeps its `aria-label`, and the words shown in place of a failed picture are added to it.
3. **A Village plate** ("Street scene", "Street View") is read as it stands, then the date on it, then the caption it has no room for. The plate was hidden from assistive technology before.
4. **A `/branding` plate** is read as it stands: kind, title, date and why there is no picture. It was marked as an image with a name of its own, which kept its words out of the link's name.
5. **The Coliseum's pin** is named "Coliseum · 1925–67, lost landmark: open its story". Its name began "Davis Islands Coliseum", which the pin does not show. The other four pins keep the catalog's names, which hold the words on them.
6. **The headings that sort the street table** on `/values` are named "Sort by" and the heading shown: "Sort by Waterfront" at a desk, "Sort by Water" on a phone. The chip over the map is named "Stop highlighting", the street and its count of homes.

**Finding 6: boxes that scroll and that a keyboard cannot reach.** Chrome lets a keyboard into any box that scrolls. Safari does not.
1. **The key of the `/values` map wraps** on a phone, as it does at a desk. On one line it ran 578 px off the side of a 390 px screen with its scrollbar hidden, so five of the eight colours of the first key were out of sight. It is three lines at 390 px and four at 320.
2. **The claims tables on `/storms` fit.** Up to 520 px a storm's year goes under its name, a heading may take a second line and so may "million". Unfolded, the first table is 453 px wide: on a 390 px screen its last column, what was paid, was out of sight. Both tables now fit down to 320 px.
3. **If a claims table is ever wider than its figure, only the table scrolls, and a keyboard can reach it.** `components/scroll-region.tsx` watches the box. While it scrolls, and only then, it takes a tab stop, the role of a group and the table's caption as its name. Where everything fits it adds nothing, so the claims tables take no tab stop at any width today.
4. **Six more tables on the same two pages, which the sweep never opened.** The tables under a chart ("Read the replay as text", "Acres and depth at each water level", the hourly readings, all the storms, demolition permits by year, and "Show the numbers" on `/values`) are closed until asked for. Opened at 390 px, axe-core found the same fault in four of them, and in a fifth at 320 px. They cannot be folded to fit: the replay is 686 px wide. They are held by the same box, so each takes a tab stop and a name while it scrolls and none while it fits. The hourly readings are taller than their box at every width, so they take one at a desk too.

**Found on the way and corrected.**
1. **An upright tablet scrolled sideways on `/storms`.** Between 741 and about 840 px the first claims table was wider than its figure with nothing to hold it: the page was 39 px too wide at 741 and 23 at 760. The small print of a heading now goes under it up to 900 px, and the table fits.
2. **A failed print on a record page was drawn inside the round mark.** `.enlarge span` was written for the mark in the corner and took every span in the button, so "Preview unavailable" was set in a circle 42 px wide and cut off. The rule now names the mark.
3. **A story-series photograph that failed before the page's script ran** never showed its stand-in, only the browser's broken picture. It checks when it is first drawn, as the library prints do.
4. **Words that are not shown must sit inside their control.** Placed against the page, the "Sort by" of the last heading of the street table stuck out of the table's own scrolling box on a 320 px phone, and the page scrolled sideways by 4 px. This was caught before it was committed, and a test holds it.

**Tests.** `tests/browser/accessible-names.spec.ts`, 38 tests: each page of the finding at both sizes, once with every outside picture refused and once with every one answered, the name of the control read directly and then axe-core's rule over the whole page. `tests/browser/scroll-regions.spec.ts`, 21 tests: the claims tables at thirteen widths from 320 to 1,440 px, the table forced wider than its figure and scrolled with the arrow keys, the key of the map for each of its five colourings at 320, 390 and 640 px, and every table of `/storms` and `/values` with all of them opened, on a phone and at a desk. Against main's build 43 of the first 55 fail, and the 12 that pass are states main had right. The last four were written after that build was put away. `viewer.spec.ts` found the Enlarge button by its `aria-label`, and now finds it by its class.

**Checks (December 29, 2026), on the final code, in a container with no graphics card.** `npm run typecheck` is clean. `npm test` passes 1,302 of 1,302. `npm run build` passes. `SOFTWARE_GL=1 npm run test:e2e` passes 519 of 519 at the first attempt, with one worker, in 47 minutes: the 460 of main and the 59 new ones. `python3 -m unittest discover -s tests -p 'test_*.py'` passes 20 of 20.

**The sweep, on the final build.** 48 page loads, 24 routes at 1440 by 900 and 390 by 844. Neither rule is reported on any of them. On main `label-content-name-mismatch` was on 15 and `scrollable-region-focusable` on 2. `color-contrast` is on 7 and `target-size` on 4, as on main, and both are outside this work. No broken link in 1,342. A second scan of the same routes and sizes with every outside picture refused and then answered, 96 page loads, found no node for either rule, where main had 52. That scan was made before the last two changes, and the three pages they touch, `/storms`, `/values` and the home page, were scanned again after them.

**A trap in the checkout.** A copy of a build left in the working folder under a name Git does not ignore (here `.next-main`, to serve main beside the branch) makes three unit tests fail with `spawnSync git ENOBUFS`: they list every file Git can see, and 11,000 more are too many for the buffer. Remove the copy, or name it `.next-fixture` or `.next-hosted`, which are ignored.

**Not done.**
1. **Two more of finding 5's kind, in drawers the sweep does not open.** The numbered source links show "15–17" and are named "Sources 15 to 17", which axe-core counts as a mismatch. It was seen in the Village drawer of a building. The pictures of a collection in a record's or a landmark's drawer (`components/gallery/collection.tsx`) are named by an `aria-label`. That one was read in the code and not run.
2. **The `/timeline`** has pictures of the same kind and was left alone, as asked.
3. **The contrast of the Davis house badge** and **the overlapping pins and storm dots** are left to the owner, as the audit says.
4. **Not tried in Safari or with a screen reader.** The names were read from Chrome's accessibility tree and by axe-core. No Mac or phone was at hand.

# Archive photographs at sizes Wikimedia cuts · December 28, 2026

Branch `claude/magical-fermi-gq9gvv`, from main at `d916ca0`, the merge of pull request #117. The owner asked for the archive to be mended the way the tour was in #118, and gave the sizes of 29 photographs, which Wikimedia would not give to this machine.

Eleven photographs in the archive could be refused. Five were linked to the untouched original, as their own thumbnails too, and one more, the Yacht Club, both that way and at its full width: Tampa General Hospital twice, its helicopter, the dining saloon of the Majestic and Helen Wainwright. Five were asked for at 1,200 pixels, which is more than they have, so the original came: Davis's residence, two of the Palace of Florence, a plane at the airport and the airport in Eric Statzer's picture. The landmark pages share eight of these, and two were covers on the home page, Tampa General at 5,152 pixels wide.

`scripts/wikimedia.mjs` now gives the archive, the landmarks and the covers a size below the photograph's own, from `data/wikimedia-sizes.json`, and the catalog stops when it has to cut a photograph whose size is not there. Eight that research gave as cuts already are left as they were. No other photograph's address changed, and the tour's data is the same as before. `tests/wikimedia.test.ts` reads every address those pages publish, and fails on the old ones.

Two things in the gallery followed. It named every large picture 1,200 wide, so the Yacht Club's, now 960, left 38 pixels of its frame empty on a phone; `source-set.ts` gives the true width, and `gallery.spec.ts` measures the frame. And zooming now fetches the original of any Wikimedia photograph, which it did only for some. The landmark tests held a picture to research's address to the letter. They now hold it to a cut of that same file, and still know a copy of it by its name.

**A browser test that main was failing.** `journeys.spec.ts:27` failed on main at `d916ca0`, and then here, at the same line. It gave a building's record 1.5 seconds to open after a click on the map. With no graphics card it can take longer. The record then opened, the map moved and narrowed, and the next click, measured on the old map, fell on the Map help button until the time ran out. The record was open and right in the picture the test took. It failed in the same way here, on one core, and now waits a tenth of the time the test is allowed and measures the map before each click.

**Softer than before.** Two that are 800 pixels wide, `ast-13119` and `ast-13010`, and one that is 720, `ast-13707`, now come at 500. Three come at 960: Davis's residence, `ast-13702`, from 1,096, the airport, `ast-13715`, from 1,125, and the Yacht Club, `ast-9316`, from 1,200. The Majestic is only 500 wide and comes at 330. In a landmark's gallery, zooming brings the original.

**Not done.** Eight photographs in `src/content/creation.generated.json` and one in `src/content/dp-davis-houses-compiled.json` still loaded originals; the entry of December 29 mends those. Four photographs are in the archive twice, under one number each: `ast-9308`, `ast-9309`, `ast-9310` and `ast-9316`.

# Smooth motion: main merged in, pull request 117 · December 28, 2026

Branch `claude/stoic-cray-f7brhj` (also `claude/exciting-ride-l64ypx`). Pull request 117 to main. Nothing under `research/` was edited. The account, the tables and the pictures are in [docs/pull-requests/smooth-motion](docs/pull-requests/smooth-motion/README.md), step 8.

**Still not measured on a real graphics card.** As below: the figures say the page's script keeps its frames, not that a card does.

**What was merged.** Main up to pull request 115. Pull requests 104 to 114 changed the map's scene on the same lines this branch did: the far shores as a city, a lost graphics card that comes back, a canvas sized when it is drawn, bridges built after the first picture, ground squares that wait only for their own file, close forms made when first seen. The walking tour (115) does not touch the map.

**How it was fitted.**
1. What main made lazy (the blocks beside the Village, the close forms of the plants) is made ahead of the first close view, in idle moments.
2. What main builds in idle moments (bridges, Bayshore, the far city) waits for the hand to leave the map.
3. A frame that only builds leaves the canvas at its size.
4. Ground squares keep main's rule inside the frame's 4 ms.
5. Roofs with a demolition day are made on the page, not in the worker.
6. The map says on its canvas while idle work is left, and the test script waits for it.

**Figures, free graphics, main at 0abcfd8 against the merged branch, the same day.** Stages that meet the aim: desktop 24 of 26 (main: 9), phone 15 of 16 (main: 8). Three runs of the merged branch gave 25, 24 and 24 at desktop size and 15 each time on a phone; before the merge the branch had 25 and 26 of 26, and 16 of 16. Longest frame in a zoom of the whole island 50 ms (main: 1,633), of the residential street 33 ms (main: 650). Each miss is one frame of 50 ms.

**Three faults found by comparing pictures pixel by pixel, all corrected.**
1. The time dock had lost its blur in step 6. Roofs showed through the bar as faint sharp shapes. The blur is back. The earlier comparison counted only pixels more than 8 levels apart and missed it.
2. The roofs worker did not know the pools, which main now gives the house modeller: back-door steps ran into the water. The page passes the pools on.
3. The picture was held to 8.3 million pixels even at rest, which main never did: softer on the largest dense screens. The cap now holds only while the view itself moves.

**What is new to say.** For some twenty seconds after a view opens, while the far shores are built, a frame at rest can be late (seen: four over 33 ms in five seconds, the longest 83). Moves are not affected. A view settles after about 21 seconds, where it was 12 to 13.

**Pictures at rest, main at 49f2795 against the merged branch.** Twenty views, every pixel counted: nineteen identical. The street walk at desktop size differs by one or two levels in 5.4% of its pixels, as main does from its own second picture. In a 2880 by 1800 window the canvas has main's size and 76 of 20.7 million pixels differ.

**Checks on the merged code.** `npm run typecheck` clean. `npm test` 1,299 of 1,299. `npm run build` passes. `npm run test:e2e` runs in the pull request's checks, eight shards; on the first merge commit (04025c6 and 011cfbb, before the three corrections) all eight passed.

# Zooms keep their frames · December 28, 2026

Branch `claude/exciting-ride-l64ypx` (also `claude/stoic-cray-f7brhj`), on top of the smooth-motion work below. Not merged, no pull request, not deployed. Nothing under `research/` was edited. The account, the tables and the pictures are in [docs/pull-requests/smooth-motion](docs/pull-requests/smooth-motion/README.md), step 7.

**Still not measured on a real graphics card.** The figures are from `scripts/perf-free-graphics.mjs`, where drawing costs nothing. They say the page's script keeps its frames through a zoom. They do not say a card does.

**What was wrong.** After the six steps a zoom on the map still had frames of 50 to 100 ms: plants chosen whole every few frames, the canvas resized at the start and end of every move, a square of roofs sent to the card in one frame, and several things made in the frame that first showed them.

**What changed.**
1. Plants are chosen one kind to a frame while the view moves, with room round the view, and exactly as before once it rests (`src/atlas/flora.ts`).
2. A moving picture with fewer pixels is drawn into a corner of the canvas and stretched. The canvas is not resized (`src/atlas/fewer.ts`).
3. Roofs and what is made ahead go to the card before the frame that shows them, 4 MB a frame (`sender` in `src/atlas/street/mesh.ts`).
4. The level tops round the Village, the close forms of the bridges and of Bayshore, and their shaders are made in idle moments.
5. The people who stay at a place are made once the hand is off the map. A wheel notch counts as the hand for 0.4 seconds.
6. A frame that is already heavy builds for less than 4 ms (`allowanceFor` in `src/atlas/budget.ts`).
7. The measuring script lists each late frame with what the frame before it was spent on (`--frames`, `--profile`), zooms a close view out first, and reports gaps before which the page asked for no frame. Every gap is counted. A version that left those gaps out flattered main and was taken back the same day.

**Figures, free graphics, three builds measured back to back.** Stages that meet the aim (95% of frames within 20 ms, none over 33.5): desktop 25 of 26 now, 21 after the six steps, 9 on main; phone 16 of 16, 14 and 6. A second run of this build met it in all 26 and 16. Longest frame in a zoom: overview 17 ms (100 after the six steps, 867 on main), Village 17 (50, 67), marina 33 (50, 300), residential street 33 (33, 450). Most sent to the card in one frame: 9 MB (23, 35).

**What still misses.** Zooming out over the residential street misses four to seven single frames in five seconds (98% within 20 ms). Map life can take 20 ms in one frame; that was the one missed stage. Opening a view is unchanged.

**Pictures at rest.** Twenty pictures held against those of the six steps: eighteen identical to the last pixel, two differing in under 0.03% of their pixels, by as much as main differs from itself between two takings. A view zoomed out and back on the graphics-card path rests on the same picture, pixel for pixel, as before this work.

**Checks.** Typecheck clean. Unit tests 1,130 of 1,130. Build passes. Browser suite 411 of 412; `timeline.spec.ts:440` failed once under load and passed alone, on a page this work does not touch. New tests in `tests/zoom.test.ts` and `tests/roofs-remote.test.ts`, each seen to fail with its rule taken out.

# Smooth motion on the map and the storm replay · December 27, 2026

Branch `claude/exciting-ride-l64ypx` (also `claude/stoic-cray-f7brhj`), from main at 24247b7. Not merged, no pull request, not deployed. `/timeline` is untouched. Nothing under `research/` was edited. The full account, the table and the pictures are in [docs/pull-requests/smooth-motion](docs/pull-requests/smooth-motion/README.md).

**Not measured on a real graphics card.** This was built where WebGL is drawn on the processor. The figures come from `scripts/perf-free-graphics.mjs`, which reports the card as an Apple M2 and makes every draw call do nothing: what is left is the page's own script. It says the script no longer holds the frame rate back. It does not say a card draws the pixels in time. `?perf=1` on `/explore`, `/village` and `/storms` shows the real figures on any machine and runs a 30 second test.

**What was wrong.** With the pixels free the map ran at 20 to 30 frames a second at rest and 22 to 44 in a drag, and stopped for up to 1.9 seconds in a zoom. Motion waited on a 30 ms timer, froze after two slow frames, rested after one, and built ground and roofs for 40 ms and more inside a frame.

**What changed.**
1. A measuring panel (`?perf=1`) and the free-graphics test script.
2. Motion is drawn on the display's own frames. The timer, the freeze and the rest are gone.
3. One governor for both scenes: pixels given up within half a second while moving and restored at rest, then levels; total pixels capped; a level under the old lowest; shaders compiled ahead.
4. A frame builds for 4 ms and no more. Roofs are worked out in a worker. Ground is made in steps and in the browser's idle moments. What cannot be cut finer is made ahead of need. Plants are chosen by chunk.
5. Shadows are redrawn when they change. On the walk the shadow map is kept and corner shading is off while moving, which halves the draw calls and triangles.
6. The page is measured when it changes, not in every frame. The time dock's blur was taken off here and put back on December 28: it showed.
7. On software rendering, where a drawn frame holds the page for a quarter of a second and more: a frame that only goes on building is not drawn, and what moves by itself (water, map life, the swimmer) stands still as it does for reduced motion. Only what the reader moves is drawn there. The owner chose this on December 28 over a map that kept moving. On any machine the making of map life waits until the reader's hand is off the map.

**After, in the same test.** Desktop: 60 frames a second at rest in every map view, 54 to 59 in a drag, 44 to 59 in a zoom, the longest frame 200 ms where it was 1,900. Phone: 60 at rest and 57 to 60 in a drag, where it was 21 to 31. The storm replay held 60 before and after. 11 of 26 desktop stages meet the aim of 95% of frames within 20 ms and none over 33, where 5 did; on the phone 9 of 16, where 4 did. The zooms are the worst misses: 5 to 21 frames over 33 ms in five seconds. Opening a view is no smoother than it was: stalls of two to three seconds while the map is first made, before and after.

**The picture at rest is the same.** Twenty before and after pairs, six map views and four storm moments at two sizes, each taken once the view had filled in. None differs in more than 0.02% of its pixels and fourteen are identical. The island in 1952 is unchanged.

**On software rendering the map stands still unless the reader moves it.** The first version of this work kept it moving there, as the brief said; the page then answered a frame late, six browser tests ran out of time and the map's tests took a third longer. `?atlasflow=1` draws it moving on such a machine, which is how the browser tests hold the rules of motion.

**Not done.** Cheaper water and sky shaders, a half-resolution sky, half-resolution corner shading, merged draws on the walk, removing the storm chips' blur and dropping antialiasing on weak cards. Each changes the picture or cannot be weighed without a card.

**Checks (2026-12-28, on the final code).** `npm run typecheck` clean. `npm test`: 1,118 of 1,118. `npm run build` passes. `npm run test:e2e`: 411 of 412 in 44 minutes; the one failure, `journeys.spec.ts:27`, fails on main too in this container. On the version that kept the map moving with no graphics card the suite took 1.4 hours and nine tests failed, six of them that version's own doing. No test was skipped or deleted: the dense slider drag, the pressing of a swimming pin and the reading of forty boxes were rewritten so as not to depend on the pace of frames, and a new browser test holds the rule for a machine with no graphics card.

# Three tour photographs at sizes Wikimedia cuts · December 28, 2026

Branch `claude/magical-fermi-gq9gvv`, from main at `49f2795`, the merge of pull request #115. The owner asked for this fix and for it to go live.

`/tour` asked Wikimedia for three small photographs at their own full width: D. P. Davis's residence (`ast-13702`), the Palace of Florence in 2013 (`ast-13707`) and the Yacht Club (`ast-9316`). Wikimedia cuts only sizes of its own and rounds up to the next. When that is no smaller than the picture it sends the untouched original, from a server that limits requests. That server refused the first two on every try from one shared address on December 28, and its message says to use the standard sizes. A reader who is refused sees the description in place of the photograph.

`scripts/compile-tour.ts` now asks Wikimedia only for a width whose cut is smaller than the picture. The first and third come at 960 pixels at most, the second at 500, a little softer on a sharp phone than its own 720. No other photograph's address changed. A test in `tests/tour.test.ts` fails on the old addresses.

**The browser tests wait longer where there is no graphics card.** Two tests this change does not touch failed on GitHub at `36f9006`: "a storefront shows how it is drawn and who was there" ran out of its 45 seconds, and "the gallery steps through a landmark's photographs" did not see the atlas panel in 12. Two like them failed on December 28 before this, at `1720959` and `342baf4`, and were mended one at a time. GitHub's machines draw the map with the processor, and the page answers nothing while they do. Here, drawn the same way, the panel comes after 9.5 seconds, and after 12.6 with the processor slowed three times. `playwright.config.ts` now allows three times as long on GitHub and with `SOFTWARE_GL=1`. On the slowed processor both tests failed here with the same messages before, and pass now. No check inside any test changed, and on a computer with a graphics card nothing did.

**Not done.** The archive's own pages still asked for pictures from Wikimedia at one fixed width; the entry above mends that. A reader whose computer has no graphics card still waits about ten seconds for the atlas to answer.

# The walking tour, one screen at a time · December 28, 2026

Branch `claude/magical-fermi-gq9gvv`, from main at `128d635`, with main at `0abcfd8` (#114) merged in. Pull request [#115](https://github.com/Belfiore/thedavisislandsproject.com/pull/115). The owner asked on December 28 for it to go to the live site. Nothing under `research/` was edited. The brief is `docs/prompts/walking-tour.md`.

`/tour` was one long page that opened on the cart loop, with stop 1 about 1,460 pixels down, 18 pins at building centers on an invented outline of the island, and directions only at the end of each audio clip. It is now an overview, then a stop, the way to the next stop, and so on to a finish.

**The route.** The walk is the default: 14 stops, 3 miles, about 2 hours, from the lot at Marjorie Park and back to it. The cart loop has all 18 stops and 8.4 miles, with the same screens. Stops are addressed by name (`/tour#mirasol`, `/tour#walk-mirasol`), and `#stop-1` to `#stop-18` still open the places they did. The stops are in `src/content/tour/stops/`, the standing spots in `places.ts`, the directions in `walks.ts` and `drives.ts`.

**The compiler.** `scripts/compile-tour.ts` runs at the end of `npm run catalog`. It routes every leg on foot along the measured sidewalks, the crossings of OpenStreetMap and those seen painted on the street (`src/content/tour/ways.ts`) or by cart along the streets, measures each step, and writes the base map and the photographs. No distance or time on the page is typed by hand. It stops when a photograph's license is not one of the few on its list, when a step cannot be routed, or when a Creative Commons picture names no photographer.

**The maps** are SVG from the site's own land, streets, sidewalks and footprints: a pin on the spot, a cone for the way to face, the subject filled in, numbers for the things to look for, and on a walk A, B, the line and its steps. They pan and zoom without a library or a key. Every street in a leg's directions is named on that leg's map on a phone, with these left out for want of room: Arbor Place on the way to the hospital or straight to the bridges, and on the cart loop Itasca Avenue, Bosphorous Avenue on the drive to the airport, and East Davis Boulevard on the long drive back to the Village. The note about the Garden Club on the way back also names Bering Street, which is not on that map. A test holds all three routes to that list.

**The photographs.** 102: four to six at a stop, and one each for the cover and the fire station, each looked at. Nine dates and four credits are mended for the tour in `data/tour/photo-corrections.json`, each with its reason.

**The owner's pictures** go in `public/tour/` and appear at their stop on the next `npm run catalog`. `docs/tour-shot-list.md` lists what to take and what to check at each stop.

**Facts corrected.** The hospital's direction from the bridges, the Mirasol's yacht basin, the corners of the Merry Makers Club and the country club, the yacht club's place, permit dates that were given as demolition dates, and the seaplane basin's decade. They are listed with their records in RESEARCH_FEEDBACK.md under "The walking tour".

**The review.** Six readers went over the finished tour (moving around, the words, the facts, the directions, the look, reading and access) and two more tried to knock down what they found. 82 findings, many of them the same thing twice. The ones that held up are fixed: Back twice after leaving out the hospital gave an empty screen, the photograph viewer opened to nothing without a signal, focus was lost after closing it, a double tap jumped a screen, streets named in the directions were not on the map, Chippewa Avenue was crossed in the words but not on the ground, the airport drive went the long way, and some twenty lines of copy said more than their sources. Each fault that a browser can show has a test. Two findings were turned down after a second look at the pictures.

**The second review.** After the pull request was open, five more readers went over it (a visitor's walk, the behavior, the facts, the directions, the claims in the pull request) and five others tried to knock their findings down. All 39 held and are fixed. The worst: the photograph viewer never loaded its stylesheet on `/tour`, so it opened with no picture and no close button in reach. The cart loop told drivers to stop in a moving lane of Davis Boulevard for two stops; the cart now waits on Aegean Avenue and those three stops are one short walk. The walk to the hospital from the cart left out a crossing. Landmarks were missing from every map but their own. A tap before the script had started was lost, a pinch on the large map jumped when it was let go, and Back from a cart stop kept the walker on the cart loop. Four facts were tightened. The tests that were said to check left and right and compass words let most reversals pass. Reversing any one of the 40 turns in the written directions now fails them.

**The third look.** Three more readers took only what the second round had changed and found 18 faults, all fixed: the cart loop's words from Villa de Leon sent people back toward the bridge, a double tap on the last screen could wipe what was visited, a pinch followed one finger of the two, street names on the long drives could lie along the next street, and the tests did not always hold a turn to its street. The first screen now also shows where the walk starts above the button on the shortest phones.

**Tests changed on purpose.** `tests/tour.test.ts` and `tests/browser/tour.spec.ts` held the old headline, pins, order, links and one photograph per stop, and are rewritten for the new page. The checks on facts, credits and dashes are kept and widened.

**A test of the atlas, too.** On GitHub "Beside a panel drawn wide on a tablet" in `tests/browser/day-clock.spec.ts` failed once, at `342baf4`, after it had passed at `7992210`. Nothing in the atlas is changed here. With no graphics card the processor draws the map, and the page answers nothing for longer than the 12 seconds the test waited. Slowed three times, the old test fails here with the same message on the same line, and passes with the first two waits at 80 seconds. It makes the same checks. Pull request #114 does the same for the panel's own test, which failed on main at `1720959` for this reason.

**Checks (2026-12-28).** `npm run typecheck` clean. `npm test` 1,241 of 1,241. `python3 -m unittest discover -s tests -p 'test_*.py'` 20 of 20. `npm run build` passes, 1,089 pages. `tour.spec.ts` on that production build, 31 of 31. The full Playwright suite runs on GitHub: 454 of 454 at `7992210`, before the third look's fixes. The pull request's checks have the result for its last commit. Every screen of the walk and the cart loop was looked at by eye at 390 x 844, and a sample at 1440 x 900 and 844 x 390.

**Not done.**

- Nobody has walked it. Every spot, crossing and sightline comes from data, and the lot at Marjorie Park is called public on the word of OpenStreetMap.
- Several cited sites could not be opened from here (dicivic.org, oldtampaphotos.com, tampa.gov, tgh.org, npgallery.nps.gov, tampabay.com), so their links have not been clicked. The Mirasol's status should be looked up again just before this goes live.
- Two notes on one article disagree about the Coliseum's $100,000: the price of a sale in 1963, or what the owner later asked the City. The tour gives only the second, and the Coliseum's own page gives only the first.
- The voice is the browser's, and many phones stop it when the screen locks. Recorded files can take its place.

# The landmark panel's resize test waits for a slow map · December 28, 2026

Branch `claude/compassionate-volta-g1fygo`, from main at `128d635`. Not merged and not deployed. Only `tests/browser/identity.spec.ts` changed: no page, style or data.

**The fault.** The browser test that resizes the landmark panel on `/explore` failed once on main, at `1720959`, after the same files had passed on pull request #112. It waited 12 seconds for the resize handle to report the panel's width. With no graphics card the processor draws the map, and the page can answer nothing for longer than that. When the handle appeared, its width was right.

**The repair.** The waits that can meet that freeze have 80 seconds, and the whole test 240 seconds in place of 45. It opens the map three times and took 41 seconds here at full speed with the map drawn on the processor, so the old limit had little to spare. It makes the same checks in the same order.

**Checks (2026-12-28).** With the map drawn on the processor, and the processor slowed three times, the old test fails and the new one passes in 1.7 minutes. Slowed five times, the new one passes in 2.6 minutes. At full speed all four tests in the file pass. `npx tsc --noEmit` is clean. The pull request's own run covers the rest.

**Not done.** The freeze itself. A reader whose computer has no graphics card and a slow processor waits through it too.

# Chapter drawers in public words · December 28, 2026

Branch `claude/determined-thompson-nth8l0`, from main at `d877716`, with main at `6030ef1` (#106, #107 and #110) and then `1720959` (#108, #109, #111 and #112) merged in. Pull request #113. Not merged and not deployed. Nothing under `research/` was edited.

The Sources & Evidence drawers of the creation series and After the Boom printed the conflict register word for word, notes to its editors included. Nine of the eleven chapters showed at least one: "the current site" (cfl-0001, cfl-0014), "Keep both" (cfl-0005), "Do not publish" (cfl-0007, cfl-1215), "Use 'grew up in Tampa'" (cfl-0015), batch labels, asset ids and "should be reviewed" (cfl-0012), "Prefer the 1927 contemporary figure for the opening announcement, and keep the others" (cfl-1211) and "present all documented accounts with their sources" (cfl-9903).

**One wording for every page.** The timeline's public wording moved to `src/content/conflict-wording.json`, and the creation, After the Boom and timeline compilers all read it, with the register, through `scripts/conflict-wording.mjs`. It has twenty-two entries: the timeline's nineteen, in the plain words pull request #108 gave them, and three more whose statuses were instructions (cfl-0007, cfl-0015, cfl-1215). Each gives its reason and the register's words it replaces. The owner chose the plain words for the drawers on December 28, so fifteen of their 29 disputes now read as they do on the timeline. A status or reason the plain words leave out prints no label. The timeline compiles to the same bytes as on main.

**The compile stops** when a chapter or the timeline would show a note to the editors in a conflict, when the register changes words that have public wording, and when wording would call a dispute open that the register resolved, or the reverse.

**The test.** `tests/conflict-wording.test.ts` renders all eleven drawers and fails on the notes, checks each conflict against the register and the wording, and checks the wording against the register. Run against main's drawers it fails at the first chapter, on "current site".

**Checks (2026-12-28).** Before main was merged in: `npm run typecheck` clean, `npm test` 1,207 of 1,207, `npm run build` passes (1,089 pages), and `npm run test:e2e` 415 of 415, run on this container's Chromium through `CHROME_PATH` since the build Playwright 1.66 expects is not installed here. After: `npm run typecheck` clean, `npm test` 1,208 of 1,208, `python3 -m unittest discover -s tests -p 'test_*.py'` 20 of 20, `npm run build` passes (1,089 pages). The pull request's CI runs the browser suite on the merge. The built pages hold none of the register's notes quoted above, and do hold their public wording.

**Checks (2026-12-28), with the plain words from #108.** On the merge with main at `7cf2259`: `npm run typecheck` clean, all 1,223 unit tests pass, the build passes, and so do the 56 browser tests of the stories, their drawers and the journeys. The later merge brought in #109, #111 and #112, which change nothing the drawers read. The pull request's own run covers the final merge.

**Not done.**

- The register itself is unchanged. Its notes, and what would let the site print it as written, are in RESEARCH_FEEDBACK.md.
- Claims are still quoted as research recorded them, as the drawer says. The drawer of Three Hours on Franklin Street prints clm-9916's citation, which ends "cross-referenced with batch 22xx", and three claims in three creation chapters name repository files (clm-9906, clm-9914, clm-9930).
- The Downtown Airport says "Some later descriptions call the stone coquina" and cites cfl-0014, which in public words has no coquina side: the register's only one was this site's old text. src-10025 (Kite-Powell, dicivic.org) is recorded as describing a coquina terminal and is not cited there.

# Search, the phone menu and the account menu stay open when tapped at once · December 28, 2026

Branch `claude/stoic-lovelace-23yeu7`, from main at `d877716`, with main at `618ee5b` and then `f94882c` merged in on December 28. Pull request #112. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited.

**The fault.** The header closed its search and its phone menu when the route changed, and also once as the page loaded. A reader who tapped Search just as the page became interactive saw it open and shut again some 50 ms later, and the phone menu went the same way. It also made the archive's phone test fail now and then. The account menu, whose button shows between 1181 and 1500 pixels, had the same fault.

**The repair.** The header keeps the last route and closes them only when the route differs from it. `/explore?view=village` is known to be the Village only once its query is read, just after loading, and learning that no longer counts as a change. Following a result or a menu link, Back and Forward still close both. The account menu (`resident-stories/account.tsx`) compares its route in the same way, and a press outside, Escape, a link in it and Back still close it.

**Tests.** `navigation.spec.ts` taps Search and the menu straight after React's first commit, on `/archive` and `/explore?view=village`, with the library's pictures still loading. A picture that has already failed hides the fault, because React then runs its effects early. On the old build these four fail every time, 20 of 20. The account menu is tapped the same way on `/about` at 1280 pixels, and that fails 5 of 5 on the build before its repair.

**Checks (2026-12-27).** `npm run typecheck` clean. `npm test` 1,203 of 1,203. `npm run build` passes. The archive's phone test 25 of 25 with `--repeat-each 25`. The browser specs that use the header's search or menu (`archive`, `breakpoints`, `journeys`, `navigation`, `resident-voices`, `timeline`) 143 of 143. After the account menu's repair (2026-12-28): typecheck, `npm test` and the build again, with the same results, and `navigation`, `resident-stories` and `resident-voices` 27 of 27. The rest of the browser suite was not run here. All of these were before main was merged in; after it only typecheck was run again, and the pull request's own run does the rest.

# The timeline tests read the hosted server without draft mode · December 27, 2026

Branch `claude/brave-clarke-dp2ffm`, from main at `d877716`, with main at `618ee5b` and then `24f4915` merged in on December 28. Pull request #111. Not merged and not deployed. Only `tests/browser/timeline.spec.ts` and this file changed; the site is unchanged.

- **What went.** `openOff` read the preview ID from `.next/prerender-manifest.json`, set the `__prerender_bypass` cookie for the hosted server so that Next rendered `/timeline` there in draft mode, and required `no-store` in the answer. `leaveOff` cleared the cookie after the two tests that read that server, since a cookie goes to every port of a host. The comment said both servers ran from one build folder and shared `.next/server/route-cache`. That was never so on main with the timeline in it: PR #74, merged on December 22 just before the timeline (PR #75), gave each server its own copy of the build, and since PR #83 each server makes its own copy while `caches.spec.ts` checks the separation ("Each browser-test server keeps the pages it regenerates", below). `openOff` is now the visit `open` makes, pointed at the hosted server. `leaveOff`, its two calls and the `node:fs` and `node:path` imports are gone.
- **The assumption, checked first.** The hosted server answers with the build's prerendered pages until it renders them again itself. The build prerenders `/timeline` (static, revalidated after 10 minutes), and `.next/server/app/timeline.html` has story sharing closed: no link to `/stories/write` in the page or its RSC payload, "Resident stories are not available right now." in the legend, no memories box, and the five photo-wanted panels and the closing list without an invitation.
- **The order the cookie was for.** Both servers were started by hand as `playwright.config.ts` starts them, with a scratch config, not committed, that reuses them. The fixture server was made to regenerate `/timeline` with sharing open, and kept it in its `route-cache` with 6 links to `/stories/write`, before the hosted server was first asked for it. Then the two tests ran at both sizes. With a folder each they passed 4 of 4. With both servers on one folder they failed 4 of 4: the hosted server answered with the fixture's copy, "No dated resident stories yet." and 6 links to `/stories/write`. Without the cookie the tests still catch a shared folder.

**Checks (2026-12-27), on the branch.** `npm run typecheck` clean. `npm test` 1,203 of 1,203. `npm run build` passes, 1,089 pages, and prerenders `/timeline` as above. `CHROME_CHANNEL=chrome npm run test:e2e` 415 of 415 in 47.0 min, traces off: the two tests at both sizes, all 105 tests in `timeline.spec.ts` and `caches.spec.ts` among them. After the run `.next` held no `route-cache` folder. Node 24; browser tests on the container's Chromium, Chrome for Testing 159.

**Checks (2026-12-28), with main at `618ee5b` merged in.** Only PROGRESS.md conflicted. Main's own run at `618ee5b` passed `verify` and all eight shards, and the merge adds only this branch's test change to it. `npm run typecheck` clean. `npm run build` passes, 1,089 pages, `/timeline` still with sharing closed. `timeline.spec.ts`, `caches.spec.ts` and `viewer.spec.ts` (main changed the photo viewer, which the timeline opens): 117 of 117 in 3.0 min, the two tests at both sizes among them. `npm test` and the rest of the browser suite were not run again: nothing they read differs from main's.

# One listener for fragment entries: the timeline's copy removed · December 27, 2026

Branch `claude/elegant-ride-mf8vis`, from main at `d877716`, with main at `7cf2259` merged in. Pull request #109. Not merged and not deployed. Only `src/components/timeline/controls.tsx` and this file changed.

- **Why.** Since pull request #81 (the entry of December 22 below), `src/components/fragment-history.tsx`, in the root layout, has the router stamp every history entry a fragment link makes, on every page. The island timeline's `onHash`, in `LegendDock`, did the same for `/timeline` through `replaceAddress`. The December 22 entry says the timeline was not merged. It was: pull request #75 merged at 17:09 UTC that day, 18 minutes before the fix's first commit, and that check read main as fetched at 16:57. Main has run both listeners since #81 merged.
- **The change.** The `if (!history.state?.__NA) replaceAddress(...)` line in `onHash` is gone, with its comment and its import. `replaceAddress` stays for `sync` and `go`. Two lines of comment say where the stamping happens now.
- **What the second listener did.** Measured on production builds of main and of this branch, in Chrome 159 at 1440 and 390 pixels on `/timeline`, with `history.replaceState` wrapped to note who called it. For Skip to content, and for a card reached the way the header search reaches one on this page (it sets `location.hash`), main made two `replaceState(null, …)` calls per link, one from each listener, and the router then wrote its state once: React folded the two restores into one render. This branch makes one call and the same single write. On both builds the entry held the router's state afterwards, each link added one entry, nothing reloaded, and scroll and focus were the same (`main` after Skip, the card's title after the card).
- **The tests.** No new test. `timeline.spec.ts`, "Back from another page to a search result's address brings the timeline back at the card" (desktop and phone), follows a search result and then Skip to content on `/timeline`, leaves for another page each time and goes Back. It passes here on the layout's listener alone. The same steps with every window `hashchange` listener that reads `__NA` refused by an init script (two on main, one here) left the map, or the story, on screen at the timeline's address on both builds, so the test rests on that listener.

### Not done, and why

- **The first milliseconds after a full load's first render.** On 20 full loads of `/timeline` on main (both sizes), the timeline's listener was added in a layout effect and the layout's 2.2 to 5.3 ms later, with the router's effects, in a later task: a task posted when the first was added ran before the second every time. In that gap the router has not patched `replaceState` yet; the timeline's copy, through `replaceAddress`, waited for the patch and then stamped. Now a fragment link whose `hashchange` is dispatched inside the gap leaves an entry the router ignores on Back from another page, as the layout's listener alone would on any page. Measured on `/timeline` only, and not reproduced: no key or click can be timed into a few milliseconds.

**Checks (2026-12-27), on the branch.** `npm run typecheck` clean. `npm test` 1203 of 1203. `npm run build` succeeds. `CHROME_CHANNEL=chrome npm run test:e2e` 413 of 415 in 55.2 min, the fragment-history tests and the timeline's Back and Forward tests among them. The two failures are on `/explore`, each a 12 s wait for a panel's width that ran out: "Beside a panel drawn wide on a tablet…" (`day-clock.spec.ts:339`) and "the story panel resizes, remembers its width…" (`identity.spec.ts:61`). Neither loads `/timeline`. Run alone three times each, both passed 3 of 3 on this branch's build and failed 1 of 3 on main's, with the same timeout.

# Plain wording across the site, sources behind a click · December 23, 2026

Branch `claude/compassionate-volta-g1fygo`, from main at `4122c0d`. Not merged and not deployed. Nothing under `research/` changed, and the stories are left as they were at the owner's request.

The owner found the pages written like a research report: "unconfirmed" in running text, rows of counts, method notes in the open, headings that did not say what they were about. The rules now in force are in `DECISIONS.md` (2026-12-23).

- **Shared pieces.** `src/components/reveal.tsx`: `Reveal`, `ViewSources` and `BoldFacts`.
- **`/houses` and each house.** Counts became two bold sentences. "What this rests on" is now "View sources". The notes on unconfirmed attributions, dates and statuses are inside it.
- **`/values`.** Shorter, with "Prices on Davis Islands over 100 years", "How much a house gains", "Prices since Hurricane Helene" and "Value by street". "How these numbers are made" is closed until clicked.
- **`/storms`.** "Water levels during Helene and Milton" replaces "Helene and Milton at the gauges". Heights read as feet above a normal high tide. Flood insurance claims have their own section. Every "Sources" row is a "View sources" toggle.
- **`/timeline`.** Evidence words, "Accounts differ" and the empty photograph panels are off the cards. Eras, 14 cards and 63 row titles are reworded. The accounts and disputes are in plain words under "View sources", and the compile step stops if a number in that wording is not in the research.
- **`/about`.** Rewritten in short, plain sentences. The six-moment history keeps the owner's own wording.
- **Home, footer, `/branding`, `/about/branding`, `/archive`, `/sources`.** Plain introductions. A photograph's page gives title, date, photographer and library number, with the rest under "View sources". The one print whose library date conflicts with its title reads "Library date: July 10, 1928".
- **The map, the Village and the places.** Building, landmark, house and place panels say what is known and leave out the rest. The "Gaps in the record" sections, evidence labels and "possibly here" tags are gone, and a building with nobody known in a year says nothing. Each panel ends in "View sources". `/village/records` is "Early businesses". `/places` lost its coverage numbers. The layer, legend and year texts on `/explore` are shorter, with methods folded. The wording is in `village-copy.ts`, `island-copy.ts`, `place-copy.ts`, `landmark-copy.ts` and `house-copy.ts` (all in `src/content/`), over research's own files. `tests/village-copy.test.ts` checks its years and numbers against research.
- **Inside "View sources".** Outside the stories, no claim, conflict or building number is printed, and "Unverified" and "Interpretation" read "As reported" and "Our reading of the sources" (`src/content/standing.ts`). Conflicting accounts are still both given there. The ids stay in the markup for the tests.
- **Hedges kept on purpose.** "The county estimates that" for most Village buildings, because the year is only the county's. "A resident remembers" for a memory. "By 1994" for a first sighting. Tampa General's first bed count is off the page, because the sources give 180, 186 and 250; all three are under "View sources".
- **Not touched: the stories.** Their pages still print claim numbers and evidence labels in their notes. All 40 `/stories` pages have the same text as before.
- **Merged with main at `d877716`, December 27, and at `618ee5b` and `6030ef1`, December 28.** The two later merges (#106 and #107, then #110) conflicted only in this file, and every entry is kept. In the first, eleven files conflicted. Where main had new facts, the plain wording now states them: the shore, roofs, docks and trees come from the 2025 laser survey, roof colors and streets from the 2022 to 2023 aerial photograph, the hospital's helipads from the survey, and earlier years stand on the government map of their time. `/archive`, `/branding` and the place pages show main's new photographs and the 1925 booklet in the same plain wording (`plain` in `src/components/archive-more.tsx`); the stories keep main's. `/about` counts all the photographs. The text of all 43 `/stories` pages is the same as on main. `/tour`, which main added, was not reworded.
- **Search.** Shorter names on the page do not narrow a search. The Places page, the map's place list and the story editor still match research's own names and addresses, and the Places page lists a place first when its shown name matches.
- **Unknown opening years.** The map no longer says "Not yet built" of a landmark whose opening year nobody has found, such as the Davis Islands playground.
- **Checks.** `npm run typecheck` and `npm run build` are clean, and before the merge `npm test` passes 584 of 584. All 391 browser tests passed, run in parts in this session's container. The last change, the order of search results on `/places`, was followed by a new build, the full unit suite and the identity, navigation and Old Tampa Photos specs (23 of 23), not by all 391 again. Outside photograph and video hosts are blocked in the container, so their pictures were not seen loading.

# One module for the compilers' date helpers · December 27, 2026

Branch `claude/zealous-lovelace-suiqd4`, from main at `d877716`, with main at `618ee5b` (#106 and #107) merged in. Pull request #110. Not merged and not deployed. `/timeline` and `/houses` are untouched: their compiled files are byte for byte the same. Nothing under `research/` was edited. This closes the open item of "DPD Houses timeline: the last year of a range" (December 22, 2026).

- **The copies.** `npm run catalog` runs the compilers in plain Node, which cannot import TypeScript, so `scripts/compile-timeline.mjs` and `scripts/compile-dp-davis-houses.mjs` each carried a copy of the site's date helpers in `src/content/dates.ts`. On main both copies were the same code as `dates.ts` with its types taken out.
- **One module.** Both compilers now import `scripts/dates.mjs`: `months`, `dayText`, `lastIncluded`, `eventDate`, `eitherDate` and `sortKey` as `dates.ts` has them, without the types, and the timeline compiler's own `nextUnit` and `PRECISIONS`, which `dates.ts` does not have. Neither compiler defines or exports these helpers any more. The houses compiler's `dateLabel`, which gives a photograph's date in its library catalog's own wording ("c. 1926-1937"), takes `months` from the module and is otherwise unchanged. `dates.ts` now names its copy, so the next edit changes both.
- **The tests.** `tests/dates.test.ts` now holds both files to every case it held the site to. A new test compares them more widely: `eventDate` for each of 11 starts with each of 21 ends and with no end, at all seven precisions (1,694 in all); `dayText`, `sortKey` and `lastIncluded` on all of those dates; `eitherDate` on every pair of their days; `months`; and `PRECISIONS` against the keys of `precisionText`. It also checks that `nextUnit` and `lastIncluded` undo each other. `tests/houses.test.ts` (evt-9410 "1927 to 1929", evt-9412 "September 2, 2015 to 2021" and the twelve dates) and `tests/timeline.test.ts` (every card and row) import the module where they imported a compiler. Changing the copy's wording of a range across months, one of its month names, or only the site's wording of a decade fails the suite each time.
- **Why a copy, and not `dates.ts` itself.** Node 22.24 and 24.24, both in this container, can import `dates.ts` from a script and strip its types, but each run prints a warning, since `package.json` declares no module type. The catalog would also depend on the Node version of every machine that runs it: CI takes 24 from `.nvmrc`, this container runs 22 by default, `package.json` has no `engines` field, and the Node version of the Vercel build is a project setting the repository does not show.
- **Output.** `src/content/dp-davis-houses-compiled.json`, `src/content/timeline.generated.json` and `src/content/timeline-index.generated.json`, deleted and made again by `npm run catalog`, are byte for byte the files main's code makes, and so are the other 124 files the catalog writes. 19 of the 31 photograph dates in the houses record go through `dateLabel`'s use of `months`, so the comparison covers it.

**Checks (2026-12-27), on Node 24.24 as in CI, before main was merged in.** `npm run typecheck` clean. `npm test` 1,204 of 1,204. `python3 -m unittest discover -s tests -p 'test_*.py'` 20 of 20. `npm run build` passes, 1,089 pages, with the build's `tests/evidence.test.ts` 10 of 10. `npm run test:e2e` was not run: every compiled file is byte for byte main's, and the only change to the site's own code is a comment in `dates.ts`, so no page can differ. What main brought since, #106's photo viewer and #107's workflow, touches no file of this branch but this one, and the pull request's run checks the merge.

# Eight browser test shards, and a newer push cancels a pull request's older run · December 27, 2026

Branch `claude/vigilant-darwin-lmvjkr`, restarted from main at `d877716` after pull request #78, the six browser test shards, was merged on 22 December. Pull request #107. Not merged. It changes `.github/workflows/checks.yml` and this file. No test was skipped, disabled, quarantined or given more time.

- **Eight shards.** On 27 December main's run for #105 passed all 415 tests, but the slowest of six shards took 18.6 of the 25 minutes after which Playwright stops it, 2 more than on 25 December, and CI has varied by 30% between runs of the same tests. Shards get equal numbers of tests, not equal time, and slow tests come together: the five `day-clock.spec.ts:262` tests take 7.5 minutes. From the time the merged report lists for each test, the slowest shard would have 18.5 minutes of tests with 6 shards, 17.1 with 7, 14.3 with 8, 15.6 with 9 and 16.3 with 10. For six shards that model is within 0.3 minutes of each shard's measured time. So eight. On #107 the eight shards' tests took 1.6 to 11.4 minutes and all 415 passed; the run took 25.7 minutes from its first job's start to its last job's end, 13.0 of them in `verify`, and 77 runner minutes. Against the model, built from main's run, shard 2 took 10.0 minutes where it had 14.3 and shard 5 took 11.4 where it had 9.9: runners differ by that much. Each shard adds about a minute of setup. New tests move the boundaries; when the slowest shard passes 20 minutes, the workflow's comment says how to work the number out again.
- **A newer push cancels the older run.** A push to a pull request now cancels the run still going for its older commit (`concurrency` with `cancel-in-progress`), whose result no longer counts. Each push to main has a group of its own, so no run on main is cancelled or kept waiting, and every merge still gets its own result.
- **What the cancelling is worth: little.** From #78's merge to 14:15 UTC on 27 December, 58 runs had jobs that ran, for 3,588 runner minutes (each job rounded up to the minute): 2,669 on pull requests and 919 on main. A run on main used 54 to 71, three quarters of it the tests themselves. Five pull request runs were still going when a newer push to the same pull request came; cancelling them then would have saved 134 of those minutes. None of it is billed: the repository is public, and GitHub's timing API reports no billable time for this workflow. Nor did jobs wait long for a runner: of 455, 4 waited more than a minute and none more than 2.4 minutes. The gain is runners freed sooner in a burst of pushes, and no stale result finishing after a newer one.
- **`verify` gets 25 minutes.** It took 3.4 to 4.5 minutes on 22 and 23 December, 4.1 to 7.8 on 24 and 25 December, and on 27 December 10.5 on main (`npm test` 5.3, `npm run typecheck` 2.3, `npm run build` 2.1) and 13.0 on #107. Cut off before the build, it would leave the browser tests nothing to run.
- **The shards on main.** In the 15 runs on main from #78's merge to 25 December whose jobs started, all six shards ran to the end and the merged report listed every result. None reached Playwright's stop at 25 minutes or the job limit of 40; the slowest shard job took 20.7 minutes. 11 passed. 4 failed on tests: `journeys.spec.ts:246` (#78's merge), `day-clock.spec.ts:262` on desktop, phone and tablet (#77; #85 changed that test, and it has passed since) and `storm-theatre.spec.ts:293` at its own 10-minute limit (#91 and #92). The six merges of 23 December from 14:04 to 14:17 UTC have no run of their own: GitHub did not start their jobs, for a reason on the account rather than in this workflow. The first run on main to include them, for #90 on 24 December, passed. The run for #105 on 27 December passed too: `verify` 10.5 minutes, the six shards 3.2 to 19.4, 80 runner minutes.
- **#78's entry** below now says it was merged. It calls its minutes runner minutes rather than billed, and no longer cites the free plan's 500 MB of artifact storage, which may not apply to a public repository; GitHub's billing pages could not be read from here.

**Checks (2026-12-27).** `actionlint` 1.7.12 finds no problems, and reports a misspelled context put into the group's expression to test it. Nothing that `npm run typecheck`, `npm test`, `npm run build` or `npm run test:e2e` covers changed; each run on the pull request does all four. On #107 the commits were pushed one at a time. Run 52123080916, for the first, was cancelled within 20 seconds of the second push, 51 seconds into `verify`, with "Canceling since a higher priority waiting request for Foundation checks-pr-107 exists", and the second commit's run began its `verify` 8 seconds later. That run, 52123175899, was cancelled the same way, 10.6 minutes into `verify`, when the eight-shard commit came. Run 52124485146, on that commit, passed: 415 of 415 tests, `verify` 13.0 minutes, the shard jobs 2.6 to 12.1.

# The second audit, every pool, and the far shores · December 27, 2026

Branch `claude/atlas-fidelity-2-phase-8`, from main with phases 5, 6 and 7 in it. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited. Phase 8 of [docs/atlas-fidelity-2-prompt.md](docs/atlas-fidelity-2-prompt.md), section 6: the second audit pass, its repairs, and speed. Item by item in [the checklist](docs/pull-requests/atlas-fidelity-2/checklist.md), finding by finding in [the audit](docs/pull-requests/atlas-fidelity-2/audit.md).

**The second audit.** Reviewers who had not done the work looked at all 37 squares again beside the aerial, and judged the 315 findings still open from the first pass. 217 were right by then, 64 were better, 30 were still wrong, 1 was no error and 3 cannot be settled. They named 321 new ones. Those were repaired, and five other reviewers looked at each place once more: 278 fixed, 35 better, 5 no error, 3 that no source can settle. What they still found wrong was repaired again. A last look named 66 more: 63 fixed, 3 open.

**Causes, not places.** Where the same error showed twice its cause was fixed for the whole island. Most back yards had a blob for a pool in a ragged patch of pavement: 1,161 pools and spas and 772 terraces are traced by eye. 34 houses stood two to five meters beside their roofs. Steps and air conditioners stood in the pools of 198 houses. 58 words on the road were loose strokes.

**Plain ground and plain roofs.** 2,951 pieces of paving have the straight edges and curves they were built with. 1,625 roofs that a machine had read with torn edges were made plain again against the lidar, and 327 are drawn by hand. 399 porches, carports and flats on 276 roofs are laid in what the photograph shows, and flats lie in the photograph's light. Set beside the photograph on 10,874 planes, the median distance of a roof's tone fell from 4.3 to 3.8 steps of CIE Lab.

**A review for bugs.** On the owner's request eight reviewers searched all the work, and others tried to disprove each report: 52 bugs, 4 of them serious. All are repaired here, and so are 16 found in the repairs and 9 in the last round. The four serious ones are on main until this branch is merged: no dragging or pinching by touch, a camera thrown back at every change of size or quality, half a gigabyte in the storm replay, and bare lawn at every second place one goes to. All in [the review](docs/pull-requests/atlas-fidelity-2/review.md).

**Houses drawn by lot.** To know how right the island is where nobody looked, 60 houses that no round had seen were drawn by lot at the end and judged by three fresh reviewers: 20 right, 39 with small faults, 1 plainly wrong, 6.9 of 10 on the mean. That one and four more were drawn anew afterwards.

**The far shores.** Harbour Island, downtown, Hyde Park and the port were bare land. They are now drawn from the lidar, the City's outlines, OpenStreetMap and the aerial: 4,458 buildings, their streets and bridges, tanks, docks and trees, quieter than the island and lit at night.

**The bay.** Open water is gray blue, the basins are olive and the dredged channel is nearly black, as the photographs of two winters have them.

**Speed.** Software rendering, against phase 7. The six bookmarks and three places at the south end at both sizes: 2% faster to 5% slower, and the opening view 10% slower on a desktop. Between them, where the far shores fill the picture, it is more: +24% at zoom 1.5 and +75% over Harbour Island, which was bare land. Both still draw faster than the residential block does.

**Checks (2026-12-27).** `npm run typecheck` clean. `npm test` 1,203 of 1,203. `python3 -m unittest discover -s tests -p 'test_*.py'` 20 of 20. `npm run build` passes. `npm run test:e2e`: running, its result is in the pull request. The kept picture of the Village still matches. 1926, 1952 and 1987 are the same to the pixel.

**Side by side.** Aerial, before and after for 40 places are in [docs/pull-requests/atlas-fidelity-2/phase-8](docs/pull-requests/atlas-fidelity-2/phase-8).

**Still wrong.** Two houses in three have a small fault: planted beds paved over, curved drives with straight sides, small marks of a roof missing, patio roofs and cages missing or misshapen, a spike or a slab on a roof edge. 136 of 1,844 homes have no paving to a street. 1,624 wall colors are weakly read or a default, and no photograph shows them. The far shores are plain close to. The whole list, with what would fix each, is in the pull request.

# The photo viewer's controls stay put when the picture zooms · December 25, 2026

Branch `claude/adoring-lovelace-ffnyta`, from main at `945c9cb`, with main at `d877716` merged in on December 27. Not merged and not deployed.

"One width for Enlarge and Fit to window" in `src/components/viewer/viewer.css` never took effect: `.lightboxControls button` outranked it. At 1440 px the button grew from 105 to 144 px on zoom and took 39 px from the caption. At 390 and 414 px, with previous and next buttons, zooming pushed those buttons to a second row and took 54 px from the photograph. The rule now outranks the general one, at both sizes.

**Phones.** The 132 px written for phones was also too narrow: "Fit to window" needs 136. At that width the controls would take two rows at rest. So at 600 px and under the button is 76 px, words only, and shows "Fit"; its name for a screen reader is still "Fit to window". The controls stay on one row from 360 px up. At 320 px they take two rows with previous and next, as before.

**Tablets.** At 768 px with previous and next, the controls now sit under the caption at rest as well as zoomed. Before, they moved there on zoom. Of two captions measured at rest, the photograph loses 15 px with a short one and gains 29 px with a long one.

**Checks (2026-12-27), with main merged in.** `npm run typecheck` clean. Unit tests 1,203 of 1,203. `next build` passes. A new browser test in `tests/browser/viewer.spec.ts` holds every control, the caption and the stage to the same box at rest and zoomed at 1440, 1024, 768, 414, 390, 360 and 320 px, with and without previous and next, and one row of controls from 360 px up. It fails with the old selectors. `viewer` and the other specs that open it (`timeline`, `visual-identity`, `journeys`, `gallery`, `archive`, `resident-stories`, `landmarks`, `buildings`, `record-drawer`, `branding`, `creation`): 188 of 188. The full `npm run test:e2e` was not run.

**Still wrong.** "A phone reader can search the archive" in `archive.spec.ts` fails now and then, on main at `945c9cb` too (2 of 19 runs). The header closes the search dialog when the page first loads as well as when the route changes, so a tap on Search during loading can open it and have it shut at once. Left alone here.

# The south end, the airport, and people where people are · December 25, 2026

Branch `claude/atlas-fidelity-2-phase-7`, from `claude/atlas-fidelity-2-phase-6` (pull request #102). Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited. Phase 7 of [docs/atlas-fidelity-2-prompt.md](docs/atlas-fidelity-2-prompt.md), sections 5E, 5F and 5G. A first drawing of this phase came to main with pull request #95. This one takes its place. Item by item in [the checklist](docs/pull-requests/atlas-fidelity-2/checklist.md).

**The yacht club, the beaches, the ramp.** The club's gate, quay, docks, hoists and yard, with every boat and trailer read off the aerial. The dog runs with their fences, wash station, shelters and bare ground. The ramp as one grooved plane that goes on under the water, with two gangways, and 26 trailers in its lot. One road round the airfield, its dashes, and lots of shell with 556 short posts.

**The airport.** Slabs, runway and taxi paint, 46 signs, 552 lamps, mown grass, and 25 parked aircraft of six kinds, each where the photograph has it. The terminal with its folded white roof, terrace, wing and walk. The hangars, lots, fences and gates.

**People.** The busy hours have three to four times the walkers and more than four times the cyclists of before. They are varied, go alone, in pairs and in groups, with dogs, strollers and children. One round of 19 minutes is planned when the site is built, so that nobody walks through anybody. Others play, swim, sail, fish, garden and sit at tables at some 640 places. Rigs come over the bridge, back down the ramp, park and leave.

**Compared by fresh eyes.** Two reviewers who had not seen the work named some 50 differences. Each was checked against the aerial and the lidar, and nearly all are repaired.

**Speed.** Software rendering, against phase 6, in all six views at both sizes: 1% faster to 2% slower. Two views that had been empty cost more: the yacht club from above 14 to 16%, the airport's hangars 35%, and they still draw in less than half the time of a residential street.

**Checks (2026-12-25).** `npm run typecheck` clean. `npm test` 1,070 of 1,070. `python3 -m unittest discover -s tests -p 'test_*.py'` 18 of 18. `npm run build` passes. The kept picture of the Village still matches. 1926 and 1952 are the same to the pixel. The browser suite's result is in the pull request.

**Side by side.** Aerial, before and after for 32 places are in [docs/pull-requests/atlas-fidelity-2/phase-7](docs/pull-requests/atlas-fidelity-2/phase-7).

**Still wrong.** The boats ashore are those of a day in December when many were out: another photograph, of January, has a boat on nearly every trailer. The bay walk and the bridge are thinner of people than the brief wants. No sign carries words that no source shows. The pavement of the airfield has soft clouds where the real one has cracks.

# Self-guided historic tour · December 25, 2026

Replaced on December 28, 2026. See "The walking tour, one screen at a time" above.

Branch `cursor/self-guided-historic-tour-ee98`, from main. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited.

`/tour` is a phone-first guide to 18 historic stops. Visitors choose the full island loop or the 14-stop walkable core, step through stops, open the verified Google Maps pin, hear the stop with the browser's own speech, and mark stops visited in this browser. Photographs reuse rights-cleared repository addresses already shown elsewhere on the site, plus local story pictures for the Coliseum, airport and Village. Private residential stops 5 and 8 keep the street-and-sidewalk note.

**Checks (2026-12-25).** `npm run typecheck` clean. `npm test` 743 of 743. `python3 -m unittest discover -s tests -p 'test_*.py'` 18 of 18. `npm run build` passes, 1,089 pages. Targeted Playwright: `tour`, `navigation` and `home`, 20 of 20.

# The shore, the trees, the ground, the fields and the fences, as they were measured · December 24, 2026

Branch `claude/atlas-fidelity-2-phase-6`, from `claude/atlas-fidelity-2-phase-5` (pull request #101). Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited. Phase 6 of [docs/atlas-fidelity-2-prompt.md](docs/atlas-fidelity-2-prompt.md), sections 5C and 5D. The first part of this phase came to main with pull request #92. This is the second part: what had been drawn by rule is now read from the lidar of January 2025 and the County's aerial. Item by item in [the checklist](docs/pull-requests/atlas-fidelity-2/checklist.md).

**The shore.** The edge of the island as the lidar has it, with 13.0 km of seawall, 3.7 km of rock, 1.1 km of mangroves, 541 m of beach, and the bank and ramp between them. The edge itself was seen on 79% of its length. The bay shows sand off the beaches and weed off the spit, and its regular stripes are gone.

**Trees and plants.** 37,113 plants with their measured place, height and width, in 22 kinds, each crown in the color the aerial has. Areca screens, clipped hedges and garden beds stand as such.

**The ground.** Streets, drives, walks and lots in the tone and the stuff they are made of. The shops' street with its bays, raised curbs, beds and three brick crossings. The airfield's pavement and markings. 1,576 parked cars stand where the aerial shows one. 754 parking bays, 22 drives and a pool that a rule had made up are taken out.

**Fields and courts.** Four ball fields, eight clay courts, the basketball court, the playground and the fitness yards, each with what stands on it. Their lamps burn from dusk to 22:00, which is an estimate.

**Fences, cages and docks.** 4,082 fences, walls and hedges with 243 gates; 140 pool cages; 431 private decks and floats, 208 lifts and 114 boats.

**Compared by fresh eyes.** Reviewers who had not seen the work looked at each of the five parts beside the aerial, in two rounds. In the second they named 16 differences to a part. The builders checked each one against the aerial and the lidar, repaired what was right, and gave a reason for the rest.

**Speed.** Software rendering, against phase 5, in all six views at both sizes: 4 to 14% slower, from 20 to 44% before the cuts. The table is in the pull request.

**Checks (2026-12-24).** `npm run typecheck` clean. `npm test` 1,009 of 1,009. `python3 -m unittest discover -s tests -p 'test_*.py'` 18 of 18. `npm run build` passes. The kept picture of the Village is drawn again, because its street, trees and cars changed; the same roof reads the same tone in both. Earlier years are as in phase 5. The storm replay looks as it did and takes the same time a frame. The browser suite's result is in the pull request.

**Side by side.** Aerial, before and after for 27 places are in [docs/pull-requests/atlas-fidelity-2/phase-6](docs/pull-requests/atlas-fidelity-2/phase-6).

**Still wrong.** The kind of 4,951 trees is less than 40% sure. 37 low white fences are drawn as panels, and at least two of them are open rails. The shallows are those of one winter day. The open water is a little bluer than on the aerial, with a pale rim along the walls.

# Every building in its own shape, down to its doors and windows · December 24, 2026

Branch `claude/atlas-fidelity-2-phase-5`, from `cursor/integrate-approved-atlas-prs-60f0` (pull request #100), which holds phase 3's repair, phase 4 and the other approved branches. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited. Phase 5 of [docs/atlas-fidelity-2-prompt.md](docs/atlas-fidelity-2-prompt.md): the building system, at the standard of the two places the owner approved on 2026-12-24. Item by item in [the checklist](docs/pull-requests/atlas-fidelity-2/checklist.md).

**One drawing of each landmark.** This branch and pull request #95 had each drawn the Mirasol, the Palace of Florence, the Palmerin, the fire station, the tennis club and 220 East. The ones here stay, because they were compared with photographs in three rounds. The Street View colors, solar roofs, terminal, south end, ground squares, fields and bay are the other branches'.

**Landmarks by hand.** Tampa General with every wing, its garages, plant and helipads, and the Taneja Tower as the building site it is. The Palace of Florence, the Palmerin and the Mirasol from their photographs. The Administration Building, Fire Station 17, the Garden Club and the Junior League. The tennis clubhouse, the marina, the yacht club and the Roy Jenkins Pool. The eight townhomes as one building. The Village's shops with their real roofs, Bay Isle's court, and the cover before 220 East. Thirteen houses that have a free photograph of their street front.

**Apartments, offices and rows.** 59 larger buildings: 34 read one by one from the lidar, the aerial and photographs, 25 by rule. 205 homes in rows: 124 of them are now 27 whole buildings, and in 41 more groups the walls between homes are closed.

**Every other house** has a front to its street, a door where the walk ends, a garage where the drive ends, porches, windows of its age, trim, and a roof in the material on record.

**What was put right for all of them.** Walls meet at every upright corner: 969 slits on 646 houses showed the lawn behind. No wall stands under an eave. Windows stand before their glass at every distance. The two lower picture levels keep the colors, the tiles and the trunks of the trees. The last hour of the day is warm, and the Village is lit after dark.

**Compared with photographs and aerials three times.** Reviewers who had not seen the work were given only the reference and the picture. Round 1 found 99 differences and round 2 found 89, most of them smaller. The builders repaired what was right and gave a reason for the rest. Round 3 looked at 73 of those again: 38 were right, the rest were better or still there, and 24 were new.

**Real and default,** of 2,381 buildings: a wall color read for 608 (590 from Street View, 18 from other photographs), a weak reading marked `estimated` for 836, a default for 688, and no record for 249 roofs that no public map outlines. A roof color for 1,923 and a roof shape for 2,347. Windows from photographs on the 62 buildings drawn by hand, as far as the photographs reach; by rule for the rest.

**Speed.** Software rendering on a busy machine, against phase 4, desktop and phone: residential block +1 and +5%, the Village +15 and +11%, the Mirasol +5 to +8 and +5%, the marina +9 and +11%, the whole island -8 and -9%, walking -11 and +3%. One desktop reading of the Mirasol was 36%; two longer runs of the same build read 8 and 5%.

**Checks (2026-12-24).** `npm run typecheck` clean. `npm test` 930 of 930. `python3 -m unittest discover -s tests -p 'test_*.py'` 18 of 18. `npm run build` passes. The kept picture of the Village (`tests/browser/golden/village-light.png`) is drawn again, because the shops changed; the light on the ground, the road and the trees is the same. Earlier years (1926, 1952, 1987, at levels 0 and 2) are drawn as they were in phase 4. The browser suite's result is in the pull request.

**Opening the map.** Fitting every roof together had come before the first picture, only to ask which roofs are pitched. The question is now read off the record: 0.6 s of processor time for the far view against 2.6 s, and 1.1 s in phase 4.

**Side by side.** Aerial, before and after for 27 places are in [docs/pull-requests/atlas-fidelity-2/phase-5](docs/pull-requests/atlas-fidelity-2/phase-5).

**Still wrong.** 1,773 wall colors are a weak reading, a default or unknown. Twenty-nine homes in 13 rows may still show a slot between them. The backs and sides that no photograph shows are ordinary ones. The height of the Taneja Tower is worked out from its floors.

# Approved atlas work of 24 December brought together · December 24, 2026

Branch `cursor/integrate-approved-atlas-prs-60f0`, from main at `7b53f74` (phase 6, pull request #92). Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited. Pull requests #93 to #99 stay open.

This branch holds, together: the phase 3 repair and the photo viewer (#97), the bridges and Bayshore (#99), Tier 1 landmarks, 220 East's canopy and era windows (#95), remaining eaves, attached rows, 71 solar roofs and north-slope shade (#96), 1,404 Street View wall colors and the eight 1997 townhomes (#94), the south end, airport terminal `city-318208` and wing `city-350201`, and busier life (#93), and 250 m ground tiles with 100 m storm-replay patches (#98). Phase 6 courts, fields, pools, trees and water from main stay. Present day only: 1926, 1952 and 1987 are unchanged.

The looks test that a hand-authored wall is kept now reads the compiled look, so the terminal's Street View wall from phase 7 is not treated as overwritten.

**Checks (2026-12-24).** `npm run typecheck` clean. `npm test` 739 of 739. `python3 -m unittest discover -s tests -p 'test_*.py'` 18 of 18. `npm run build` passes, 1,088 pages. Targeted Playwright, software rendering: `storm-theatre`, `buildings`, `landmarks`, `village-view`, `atlas-light`, `street` and `historical-atlas`, 49 tests. 48 passed at the first go. The phone walk of East Davis timed out waiting for the address to take `m=47.5`; the same test passed when run again by itself.

# The close ground loads a square at a time; the storm replay keeps time on a processor · December 24, 2026

Branch `cursor/atlas-ground-tiles-storms-1b5e`, from main after pull request #91. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited.

Phase 3 left the map opening 20 to 45% slower than after phase 2, past the 15% the brief allows, and two storm tests timed out on GitHub's software renderer. The close ground is now cut into 250 m squares and fetched as a view reaches them. The storm replay draws the island in patches, and on a processor it keeps the measured roofs without the windows and doors that a storm view cannot tell apart.

**Speed.** All figures here come from software rendering, measured back to back against main on this machine. The scene scripts the map loads fell from 3.82 MB gzipped to 3.68 MB. Draw calls and triangles at rest match main in every bookmark, at both sizes. Opening the whole island is no slower: 4,422 to 3,471 ms to the first desktop frame. A close view comes to rest in about the same time, because it waits for the squares it shows. The tables are in the pull request.

**Checks (2026-12-24).** `npm run typecheck` clean. `npm test` 673 of 673. `npm run build` passes. `tests/browser/storm-theatre.spec.ts` 8 of 8, in 7.0 minutes. `atlas-light` matches the kept Village picture. `historical-atlas`, `village-view`, `village`, `buildings` and `street` pass.

# South end, airport, boats and life · December 24, 2026

Branch `cursor/atlas-fidelity-phase-7-ab69`, from main at `09b03dd`. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited. Bridges and Bayshore, tennis and ball-field geometry, and the bay water shader were left alone. Phase 7 of [docs/atlas-fidelity-2-prompt.md](docs/atlas-fidelity-2-prompt.md). Item by item in [the checklist](docs/pull-requests/atlas-fidelity-2/checklist.md).

**The south end.** Trailers in the ramp lot stand in marked stalls, most of them hitched to a pickup. The breakwater off the ramp is drawn. Floating docks have gangways and piles. The dog beach has nearly white sand, a band of mangroves, and the fences already surveyed. The yacht club yard holds sailboats in rows, and more boats stand along the south shore road.

**The airport.** The terminal `city-318208` is drawn as the terminal: off-white pavilion, butterfly canopy on one tapered pier, blue-gray tile bays and planters, dark glass and louvers, white double doors. The linked west wing `city-350201` has warm off-white stucco, a crimson entry alcove, teal window bays, an ADA canopy and a blue-gray plinth. Both were looked at in Google Street View, December 2026; no panorama is kept. It is no longer dressed as a hangar. Runways are pale grey, without the invented edge lines. Aprons, tie-downs, parked aircraft, fuel tanks, the windsock and helipad paint are laid from the aerial.

**Life.** Walkers are offered twice as often, cyclists three times. Some walkers are children. People stand at the tennis, the ball field, café tables, the pool, the dog beach and the docks, by the day's rhythm. Truck-and-trailer rigs drive to the ramp, back in, park and leave, the trailer swinging in the turns.

**Pictures.** Before and after for the terminal, the boat ramp, the dog beach and the yacht club, and busy-hour views of the Village, the beach and the trail, are in [phase-7](docs/pull-requests/atlas-fidelity-2/phase-7). Review pictures used `atlaslevel=0&at=fixed&life=0`. Levels 1 to 3 were looked at on the terminal.

**Checks (2026-12-24).** `npm run typecheck` clean. `npm test` 678 of 678. `npm run build` passes, 1,088 pages. Targeted Playwright: `map-life`, `atlas-light`, `historical-atlas`, `landmarks`, `buildings` and `visual-identity`, 46 of 46. Speed, software rendering, still desktop frames at `atlaslevel=0`: overview 538 ms, Village 1,134 ms, walk 2,967 ms, marina 453 ms, residential 1,083 ms, 1952 228 ms. The 1952 view still draws 13 calls and 34,125 triangles.

**Still wrong.** The yacht club clubhouse has no Street View coverage behind its private gate and still needs an owner photograph; it is still the measured mass. Parallel taxiways and some airport paint remain open. Shoreline rock and the water colour are phase 6.

# Street View wall colors for 1,404 buildings, and the eight townhomes as one row · December 24, 2026

Branch `cursor/street-view-wall-colors-d3f5`, from main. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited. Present day only: 1926, 1952 and 1987 are unchanged. Bridges, Bayshore, tennis, the ball field, water, the airport, the dog beach, the boat ramp and the ground-data split were left alone.

**Wall colors.** 1,404 buildings were sampled from Google Street View in December 2026 and calibrated to daylight: 577 priority buildings, then 831 more houses and island-wide buildings. Four Pass 1 readings from user-contributed photospheres (`city-134427`, `city-355762`, `city-370071`, `city-43088`) are left out, and those walls are defaults again. The samples live in `data/scene/wall-colors-street-2026.json` and `scripts/scene/walls.py` writes them into `looks-2026.json` only where the wall was still a default. Villa de Leon stays rose from its photograph. The Village survey fronts stay as research recorded them. The eight townhomes keep the hand-authored colors. Each sample keeps source "Google Street View, December 2026", the date, and high, medium or low confidence, mapped onto the looks file as interpreted or estimated. No Street View picture is in Git.

**The eight townhomes** east of the Village (`city-51680` to `city-244095`) are drawn as one continuous 2-storey attached stucco row: walls `#ccc4b6`, trim `#f0eee9`, barrel-tile roof, raised stoops with arched transoms, and 2-car garage doors on the west alley. The City outlines still hold their published gaps; the walls drawn today stand on the party line.

**Known and default,** of 2,132 buildings in `looks-2026.json`: wall color 1,443 read, 689 still a default marked estimated. Four airport buildings are in the sample and held back for that phase. Roof color is unchanged.

**Checks (2026-12-24).** `npm run typecheck` clean. `npm test` 673 of 673. `python3 -m unittest discover -s tests -p 'test_*.py'` 11 of 11. `npm run build` passes, 1,088 pages. Targeted Playwright: `atlas-light`, `buildings`, `village-view` and `street`, 20 of 20. The roofs test that counts walls no one has seen now expects more than 800, because 892 island walls are still a guess.

# Walls under their eaves, attached rows closed, solar panels drawn · December 24, 2026

Branch `cursor/roof-eave-attached-solar-c030`, from main at `09b03dd`. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited. The eight townhomes of 1997, bridges, courts, water, the airport and the south end are left to the branches that own them.

**Eaves.** Walls that still stood outside or through a roof were chords across a jagged or concave eave, and heights carried on past the edge. Each stray wall is now brought in under the roof, split where a straight piece would leave it, and capped at the plane over it. Of 155 km of wall, 181 m still stand more than 8 cm outside a roof, against 748 m before; 29 m still come through, against 65 m.

**Attached rows.** Twenty-six groups of three or more buildings stand less than 2.6 m apart. Townhouse and condo rows of one year now meet on the middle of the gap, moving no corner more than 1.6 m, and share one roof colour. Detached houses stay apart. The eight townhomes of 1997 are unchanged.

**Roofs.** 71 roofs marked with solar panels now carry them: 44 from the oblongs read on the aerial, the rest as one array on the largest slope. A north-facing slope is darker than before, nearer the shade the photograph shows.

**The audit.** Solar findings that were open for phase 5 are marked fixed or better. Other phase 5 roof-form and landmark findings that need a hand rebuild stay open.

# Tier 1 landmarks, 220 East's canopy, shop roofs and era windows · December 24, 2026

Branch `cursor/atlas-fidelity-phase-5-7de0`, from main at `09b03dd` (phase 3). Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited. Phase 5 of [docs/atlas-fidelity-2-prompt.md](docs/atlas-fidelity-2-prompt.md), scoped to Section 5A: the other Tier 1 landmarks, the Mirasol, 220 East's left-hand canopy, shop rooftop plant, and windows, doors and balconies by era. Villa de Leon's phase 3 model is unchanged. Bridges, tennis, water, the airport, the yacht club, Street View wall colours and the eight townhomes are left to their own pull requests. Item by item in [the checklist](docs/pull-requests/atlas-fidelity-2/checklist.md).

**Landmarks drawn by hand,** from the lidar masses and the photographs in [references.md](docs/pull-requests/atlas-fidelity-2/references.md), today only: the Mirasol (`city-169177`) with its tower, wings, pool, site walls and docks; Palace of Florence; the Palmerin; the 1925 Administration Building; the Garden Club; the Junior League; the tennis clubhouse; Fire Station 17. Tampa General keeps its measured wings and gains a name panel and cooling plant. Bay Isle stays the Village street model, which already draws its arcade. From afar the plain mass still stands.

**220 East.** The dark canopy on the left-hand patio is drawn from the survey and the aerial: about 10.5 m by 4 m, nearly flat, with thin posts and the string lights last seen in April 2022. Earlier years do not get it.

**Shops and houses.** Village shop roofs draw the lidar's plant as coolers with fans, plus a hatch, a drain and the back of a sign. Ordinary windows sit back in the opening, with frames and sills, and a 1926 Mediterranean, a 1950s ranch and a 2015 house keep different windows. Balconies stay slabs and rails where the record has them.

**Speed.** Software rendering. Still desktop frames at `atlaslevel=0`: overview 587 ms, Village 1,060 ms, residential 1,044 ms. Figures compare builds on this machine only.

**Checks.** `npm run typecheck` clean. `npm test` 676 of 676. `npm run build` passes, 1,088 pages. Targeted Playwright: buildings, landmarks, village-view, atlas-light, 28 of 28.

**Pictures.** After views at `atlaslevel=0&at=fixed&life=0` are in [phase-5](docs/pull-requests/atlas-fidelity-2/phase-5).

# The bridges stand up and land on Bayshore · December 24, 2026

Branch `claude/atlas-fidelity-2-phase-4`, from the phase 3 branch. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited. Phase 4 of [docs/atlas-fidelity-2-prompt.md](docs/atlas-fidelity-2-prompt.md): the crossings. Item by item in [the checklist](docs/pull-requests/atlas-fidelity-2/checklist.md).

**The bridges.** Both bridges, their three ramps and the two bridges over the canals are drawn from the lidar of January 2025: the height of the deck every 2.5 m, crown and fall, edges, curbs, walks, joints, parapets with their rails, beams, caps and piers, lamps, signs and painted lanes, one direction each. Clear height over mean high water, measured: 10.2 to 12.0 ft at the channel of the north bridge, where the City's code has 9.8, and 12.8 to 13.8 ft under the middle span of the south one, where it has 13.1.

**Bayshore.** The boulevard with both carriageways, the median with its paths, hedges and beds, the balustrade on the seawall, the walk by the water, lamps and signals. Behind it a strip of the mainland as measured ground, with its streets, walks, parking lots, 1,300 trees and plain blocks for 101 buildings. It ends a few blocks inland, where the far shore goes on flat and pale.

**What moves.** Cars come from Hyde Park and Bayshore, climb, cross, land and go back the same ways, and others pass along Bayshore without coming to the island. Walkers and cyclists use the north bridge's walks and the walk by the bay. The south bridge has no sidewalk, so nobody walks there. Golf carts stay on the island. Small motor boats pass under both channel spans. How many there are of each is the atlas's own choice, and says so.

**Compared with the photograph three times,** meter for meter from straight above, at the ramps, the crossings, Swann Avenue, the quay at Platt Street and both canals. That put right the curbs where ramps open, 19 lamps the City's list has in the wrong place or in the middle of a road (10 moved, 9 that no source shows left out), crossings and paths, the brick court at the quay, trees that were wires, and palms that were drawn as round trees.

**Measured and default.** Of the records of the crossing, 2,874 are measured, 18 interpreted and 64 estimated. The 101 blocks on the mainland have a measured outline, height and roof color; their walls and windows are defaults. On the island nothing changed: of 2,381 buildings, 2,347 have a measured roof shape, 1,923 a roof color read from the aerial, and 18 a wall color read from a photograph. The other 2,363 wall colors are defaults, marked as such.

**Speed.** Software rendering, so the figures only compare builds. Against phase 3 no view of the six is more than 8% slower at either size: the first view 211 to 223 ms on a desktop and 200 to 215 ms on a phone, the others within 3%. A view of the bridges themselves takes 344 ms where it took 149, and 226 ms where it took 99 on a phone, because there was a flat plate there before. That is less than a residential street takes (401 and 283 ms).

**Checks.** `npm run typecheck` clean, `npm test` 718 of 718, the Python tests 18 of 18, `npm run build` passes. `npm run test:e2e`: 402 of 405 at the first go. The other three (the archive search on a phone, a timeline reset, the footer's links) passed three times out of three by themselves. 1926, 1952 and 1987 look as they did. The storm replay takes as long as before.

**Side by side.** Nineteen places, each after phase 3, as it is and in the public-domain aerial, are in [docs/pull-requests/atlas-fidelity-2/phase-4](docs/pull-requests/atlas-fidelity-2/phase-4).

**Still wrong.** The undersides are partly inferred: the lidar sees a beam's depth in a few places only. The mainland's buildings have no real walls. The tall ship at the Platt Street quay and the exercise yard by the boulevard are not drawn.

# Courts, fields, water and trees of the present-day map · December 24, 2026

Branch `cursor/atlas-fidelity-phase-6-eade`, from main at `09b03dd` (phase 3, pull request #91). Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited. Bridges, Bayshore, the airport, the dog beach, the boat ramp, the yacht club and the rates of people walking are left for phases 4 and 7. Phase 6 of [docs/atlas-fidelity-2-prompt.md](docs/atlas-fidelity-2-prompt.md). Item by item in [the checklist](docs/pull-requests/atlas-fidelity-2/checklist.md).

**What the island got, today only.** The eight clay courts at 59 Columbia Drive have clay run-off, nets on posts, shared windscreened fences, benches, light poles and a practice wall, and the trees that stood over them are left off the drawing. The four ball fields have clean clay infields in place of the jagged parking that had been read there, with grass diamonds, mounds, bases, foul lines, dugouts, bleachers, a scoreboard and lights. The basketball court has a concrete surface, lines and hoops; the hospital playground has swings, a slide and a shade. Gates carry a brace. Nineteen houses with a garage on the County record and no drive now have an estimated apron. One mapped pool the photograph missed is drawn. Parking lots that had no painted bay have estimated stalls. Tall narrow crowns the classifier had called broadleaf are drawn as Australian pine. Today's bay is darker and less blue, calmer in the basins, with foam at the seawall.

**Still open.** About 90 lots where the County counts a pool still have none, because the County extra-feature cache is not in this session and neither the photograph nor the lidar showed those pools. About 140 houses still have no drive. Seawalls, rock and mangrove stay with the later shore work.

**Speed.** Software rendering, desktop, still frames, `atlaslevel=0`: overview 584 ms, Village 1,061 ms, walk 2,283 ms, marina 409 ms, residential 1,039 ms, a past year 216 ms. These figures compare builds on this machine only.

**Checks.** `npm run typecheck` clean. `npm test` 676 of 676. `npm run build` passes, 1,088 pages. Targeted Playwright: `atlas-light`, `historical-atlas` and `map-life`, 19 of 19.

# Villa de Leon and one residential block finished; streets, yards and gardens over the whole island · December 24, 2026

Branch `claude/atlas-fidelity-2-phase-3`, from the phase 2 branch `claude/peaceful-mendel-49h9l3`. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited. Phase 3 of [docs/atlas-fidelity-2-prompt.md](docs/atlas-fidelity-2-prompt.md): two places finished by hand, as the standard for the rest. The owner approved both on 2026-12-24, so phase 5, the building system, may start. Item by item in [the checklist](docs/pull-requests/atlas-fidelity-2/checklist.md).

**The two places.** Villa de Leon with its court, corner, street and neighbors (`/explore?cam=-165,-1395,12,180,50`), and the lots round `/explore?cam=-260,330,11,40,50`. The Villa has a model of its own: rose walls and white trim, the square tower with three arches under its own tiles, the balustraded loggia, balconies, the court with its fountain, gate, walks and planting. The ground of both places was traced from the aerial.

**What the whole island got from it,** by rule and from measurements, today only:

- **Streets as they are.** Carriageways, curbs, sidewalks, medians, lane lines, crossings, stop bars and turn arrows from the aerial and the lidar, in place of one width and one pale band for every road.
- **Yards.** 5,087 pieces of paving with their material and color, 853 pools (133 of them under screens), 4,071 fences, walls and hedges, 1,363 docks, 249 small roofs no map has, planting along the house fronts, and the cars that stood in the drives.
- **Lamps and lines.** 616 street lamps, 765 power poles and the wires between them.
- **Houses.** Roofs and walls drawn in what they are made of, garage doors where a drive ends, front doors where a walk ends, windows by rule. Walls stand under their roofs: they came out through the eaves on 957 buildings.
- **Trees.** Limbs, open crowns and leaves at the grain a photograph shows, palms with feathered fronds, each crown's own green.
- **Light.** A stronger sun and deeper shade, set against the photograph, with light thrown back at walls by the paving. Weather on roofs, walls and roads as strong as the aerial has it.
- **The first view.** The Village's shops no longer turn orange from afar, and flat roofs no longer show stripes.

**Compared with photographs four times.** Each round, reviewers who had not seen the work were given only the reference and the picture, and ranked what differed. Round 1 named the ground, the light and the trees. Round 2 named walls outside roofs, the Villa's forecourt and flat parks. Round 3 put leaves that were too large and surfaces without texture first. Round 4 named roofs without texture, a blank half gable, soil and tracks on a cleared lot that is lawn, and oaks on limbs too thin. All of that was changed after it. Its marks, before those changes, were 7 of 10 for likeness and 6 of 10 for beauty, for both places.

**Known and default,** of 2,132 buildings: roof shape 2,098 measured, 34 default. Roof color 1,814 measured, 214 estimated from the photograph, 104 default. Wall material 1,831 on record. Year built 1,840. Wall color 43 taken from a source, 18 of them read with confidence and 25 estimated from a weaker one, the rest a default for the building's material and age, marked as one. Windows are placed one by one on one building, the Villa.

**The audit.** Phase 3 took 207 of the first pass's findings. Each place was drawn again and laid beside the aerial, and three reviewers judged the pairs: 94 are fixed, 5 are lots cleared since the photograph, 2 were no errors, 62 are better and still not right, 39 are as wrong as before, and 5 cannot be judged from above. Of all 780 findings, 458 are settled and 322 open, each with the phase that takes it.

**Speed.** Software rendering, so the figures only compare builds. In the brief's six views a still picture is up to 15% slower than after phase 2, at the limit: the residential street on a desktop, measured three times at 12, 13 and 15%. The others are 11% slower at most, but for the same street on a phone at 14%. **Outside those six some views are slower than the 15% allowed:** night on a residential street by 58 to 76%, the middle zoom and the Mirasol by 18 to 26% on a phone, the lowest picture level by 23% on a desktop. Night still costs about two thirds of the same street by day. The first version of this entry said no view was over 15%, after measuring only the six; others then took up to 119% longer, and the storm replay twice as long, which failed two of its browser tests. Both were repaired: the replay now draws from 26% quicker to 8% slower than after phase 2. **Opening the map is 20 to 45% slower, past the 15% the brief allows.** It had doubled, and the ground and the roofs are now made only when a view reaches them. The island's data grew from 1.40 to 2.74 MB compressed. Loading it by area is left for phase 8.

**Side by side.** Fifteen places, each after phase 2, as it is and in the public-domain aerial, are in [docs/pull-requests/atlas-fidelity-2/phase-3](docs/pull-requests/atlas-fidelity-2/phase-3).

**Checks (2026-12-24).** `npm run typecheck` clean. `npm test` 675 of 675, and 11 of 11 Python tests. `npm run build` passes, 1,088 pages. `npm run test:e2e`: all 404 of that build pass, in six shards. One kept picture, the Village's light, was drawn again first, because it held an invented lawn where there is a parking lot, and trees that were not there. 1926, 1952 and 1987 against phase 2: outside the Village not a pixel differs, and in it none by more than one step in 255. The storm replay runs. GitHub's run then failed one test this work does not touch, the photo viewer's zoom. It had found a real fault: a photo was fitted before the viewer's controls had their place in the footer, and shrank by 3% when they came. In 4 of 8 openings here the wrong size showed. The place is now kept from the start, and a test watches the size at every frame (10 of 10).

# The map reads the real island: references, looks, roofs and trees · December 23, 2026

Branch `claude/peaceful-mendel-49h9l3`, from main with main at `776bd8f` merged in. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited. Phase 2 of [docs/atlas-fidelity-2-prompt.md](docs/atlas-fidelity-2-prompt.md): the references, the data and the first audit. Item by item in [the checklist](docs/pull-requests/atlas-fidelity-2/checklist.md).

**What was fetched.** All seven lidar tiles of January 2025 that hold the island, one at a time, each cut to the island and the raw tile deleted. The County's aerials of 2022 and 2023 at 8 cm to the pixel, and the federal aerial of January 2023. The County's building records for every parcel with a building, without owner, folio or address. The City's open data. A new OpenStreetMap extract. 124 photographs, listed with author, license and date in [references.md](docs/pull-requests/atlas-fidelity-2/references.md). None of the photographs or tiles is in Git.

**What it became,** in `data/scene/`, each record with a source, a date and a confidence:

- `roofs-2026.json`: 2,116 roofs as the planes the lidar shows, 26,074 of them, half of each roof's returns within 2.2 cm of its planes at the median, and 1,749 chimneys, vents and pieces of plant where they stand.
- `trees-2026.json`: 26,875 trees and larger shrubs with height, crown, kind and tone.
- `looks-2026.json`: what each of 2,132 buildings looks like. `looks-by-hand-2026.json`: 116 of them read by eye from photographs.
- `helipads-2026.json`: the two pads on the hospital's bay-side pavilion, one with a helicopter on it in the lidar.
- `features-2026.json`: what OpenStreetMap maps, for the phases to come.

**What the map draws from it, today only.** Every roof with measured planes is drawn as those planes, in its own color and covering. Every tree stands where the lidar found it, and no tree is planted by rule. Years before today are drawn as before.

**What is known and what is a default,** of 2,132 buildings:

| | Read or on record | Believable default, marked |
|---|---|---|
| Roof shape | 2,098 | 34 |
| Roof color | 1,814 measured, 214 estimated from the photograph | 104 |
| Wall material | 1,831 | 301 |
| Year built | 1,840 | 292 |
| Wall color | 43, of which 25 only estimated from their source | 2,089 |
| Where the windows are | the Village's fronts | the rest |

**The gap that matters most is wall color.** An aerial does not show a wall, and no street-level source could be used: Mapillary needs an account token and its picture host allowed, KartaView failed its security check, and Google's terms do not allow it. So 2,089 walls carry a default chosen from the building's material and age, and none of them is presented as fact.

**What the first audit found** is in [audit.md](docs/pull-requests/atlas-fidelity-2/audit.md), square by square.

It holds 780 findings over 37 squares. Six causes behind them were fixed here:

- Roofs were drawn a third too dark, and white ones yellow. They now go through the photograph's own exposure curve, the one the map's streets are drawn at. The typical roof went from 22 units of CIE Lab away from the photograph to 7.
- 189 buildings had walls standing round open grass, where an outline takes in a court or a wing that has gone. Walls now follow the measured roof.
- The hospital's helipads stood on the wrong roof.
- 21 pool screens and pergolas were drawn as solid roofs.
- Narrow flat ridges between two slopes were painted as white decks.
- Default brick came out dark red.

What stays open is listed there with the phase that takes it: mostly streets, driveways and sidewalks, docks, the water and the shore.

**Speed.** With real trees the detailed oaks tripled in the residential view, and that view and the street walk came out 40 to 57% slower. Three changes took it back: detailed trees fill the frame and not a circle round it, a crown is given as many leaf cards as it has pixels for, and from the street a tree past 380 m is a single mass. The land is now drawn after what stands on it. Figures are in the pull request; all of them come from software rendering.

**Side by side.** Fifteen places, each as it was, as it is and in the public-domain aerial, are in [docs/pull-requests/atlas-fidelity-2/phase-2](docs/pull-requests/atlas-fidelity-2/phase-2), made with `scripts/atlas-audit.mjs --places` and `scripts/scene/places.py`.

**A fault found and fixed.** The hospital's garage showed open decks on its lowest 6 m only, once its roof was drawn from the lidar. Its decks now go up as high as the roof over each wall.

**Checks (2026-12-23).** `npm run typecheck` clean. `npm test` 588 of 588. `npm run build` passes. `npm run test:e2e`: 404 tests, run in six shards; 402 passed the first time. The two that failed pass now: the kept picture of the Village's light, which was drawn again because the roofs and trees in it are now the real ones (the light itself is unchanged), and one timeline test that ran out of time while the machine was busy and passes when run again on both screen sizes.

# Merge main into the archival photographs branch · December 23, 2026

Branch `cursor/expand-archival-photos-coliseum-club-village-53e9`, with main at `c01ef31` merged in. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited.

Pull requests #86, #89, #83 and #87 are on main. This merge keeps the polished Island Story titles, openings and photographs of S001–S013, the three new stories S014–S016, and the 132xx archival photo sweep. The rights-cleared photographs, gallery wiring, and 1925 booklet and Old Tampa Photos mappings from this branch stay in place. The photo archive compiler now also reads the 132xx catalog that landed with pull request #89, so `/archive` holds 830 rights-cleared photographs. Landmark drawers grew again where that catalog held more pictures: the Coliseum to 28, the Country Club to 68, the Village to 16, Tampa General to 35, the airport to 48. The booklet pages for Distinguished Homes and the courtyard rendering now also appear on S014; the Business Center and Wide Boulevards pages appear on S016.

**Checks (2026-12-23), after the merge.** `npm run typecheck` clean. `npm test` 572 of 572. `python3 -m unittest discover -s tests -p 'test_*.py'` 11 of 11. `npm run build` passes, 1,088 pages. `tests/browser/archive.spec.ts` 3 of 3. The full e2e suite is left to GitHub Actions.

# Archival photographs: Coliseum, Country Club, Village, landmarks and the 1925 booklet · December 23, 2026

Branch `cursor/expand-archival-photos-coliseum-club-village-53e9`, from main at `0cd757a`. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited.

The photo archive now compiles 295 rights-cleared photographs from the research catalogs and shows them on `/archive`, landmark drawers, place pages and the matching stories. Landmark drawers grew where the catalogs held more pictures: the Coliseum from 5 to 12, the Country Club from 2 to 8, the Village from 2 to 14, Tampa General from 10 to 28, the airport from 3 to 19.

Old Tampa Photos pages stay link-only. The gallery titled “Davis Islands Sales Brochure 1924” is Chip Weiner’s photographs of the library copy. The cover is *Life on Davis Islands*; the copyright page reads 1925. All 22 gallery images are listed in published order on `/archive`, `/branding`, and the stories and places each page belongs to. The 31 Davis Islands index entries stay linked; entries whose research mapping left the place empty now also appear on Berkeley, the Biscayne Hotel, the Garage, Hardware, Flora Dora, Seddon Channel and the Boulevard Apartments.

**Checks (2026-12-23), on the branch.** `npm run typecheck` clean. `npm test` 570 of 570. `python3 -m unittest discover -s tests -p 'test_*.py'` 11 of 11. `npm run build` passes, 550 pages. Targeted Playwright with system Chrome: `gallery`, `stories`, `stories-overview`, `archive`, `landmarks`, `old-tampa-photos` and `journeys` passed. The full e2e suite is left to GitHub Actions.

# Merge main after pull request #86 · December 23, 2026

Branch `cursor/add-three-missing-island-stories-634a`, with main at `425abcf` merged in. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited.

Pull request #86 polished the titles, openings and photographs of S001–S013. This branch keeps that polish and adds S014, S015 and S016.

# Three Island Stories from the house, storm and postwar research · December 23, 2026

Branch `cursor/add-three-missing-island-stories-634a`, from main at `a584da7`. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` was edited.

Three Island Stories that the collection did not yet tell, written only from claims already in `research/`:

- **S014** How D. P. Davis built the first houses on Davis Islands. Hampton, Adams, the model homes, Davis’s own two addresses, the combined twin houses, National Register listing without local landmark protection, and the 2024–2025 loss of 32 Aegean Avenue and 116 West Davis Boulevard.
- **S015** Hurricane Helene and Hurricane Milton on Davis Islands. Gauge readings kept apart from modeled depth, permits kept apart from completed demolition, and Milton’s negative surge. Cross-linked to S007.
- **S016** How the Village and south-end streets replaced open land and the golf course. The 1938–39 aerial, Stone & Webster’s hold and the 1945 sale, East Davis after the war, Burnham’s 1954–55 golf-course dates, and the open country-club demolition conflict.

The Burgert house photographs in the houses catalog are still `public_domain_candidate`, so they are not used as story pictures. The 1938 Village aerial crop is public domain; a JPEG of that crop is now `public/stories/village/1938-village.jpg`. The Helene story uses the existing storm illustration.

# Island Story titles: Olympian, airport, and jet · December 23, 2026

Branch `cursor/editorial-polish-stories-photos-a8fd`, following Seb’s review of the titles on pull request #86. Not merged and not deployed. `/timeline` is untouched.

S010 is now “Olympian Helen Wainwright swims around Davis Islands.” The same rule was applied to the other Island Story titles: a reader who does not already know a person’s name, a local place, or an aircraft code should get the hook from the title. Changed titles: S008 “The disappearance of developer D. P. Davis”; S004 “An Air Force C-17 lands at Peter O. Knight Airport by mistake”; S003 “The storefronts of East Davis Boulevard”; S005 “The Davis Arms Hotel and the Mirasol Hotel”; S013 “The 1966 F-4C fighter jet crash on Geneva Place.” Related labels and tests that named those titles were updated. The other seven Island Story titles already said what they were about.

# Fractional window widths at the 740 and 900 px breakpoints · December 22, 2026

Branch `claude/funny-noether-j3r6wy`, from main at `b50fe4d`. Not merged and not deployed. In the site only `src/app/globals.css` changed; every other stylesheet and all script are unchanged.

- **The gap.** `src/app/globals.css` paired `(max-width: 740px)` with `(min-width: 741px)`, and `(max-width: 900px)` with `(min-width: 901px)`. A window can be a fraction of a CSS pixel wide: at 200 percent zoom 1481 device pixels are 740.5 CSS pixels, and at 125 percent display scaling a 926 pixel window is 740.8. There both halves of a pair are false. Measured in Chromium on main's build: at 740.5 and 740.8 px the homepage had the 741 px layout except the hero art's fade, which was the gradient of the `(max-width: 900px)` rule, one no whole width shows. At 900.5 px the footer, the stories grid and the menu's spacing were 901 px's, the search button's 15 px text was 900 px's (901 px sets 14 px), and the Saved link's 20 px margin was neither 900 px's 15 px nor 901 px's 14 px.
- **The fix.** Each wider layout is now the negation of the narrower one's query: `not all and (max-width: 740px)` and `not all and (max-width: 900px)`. A Media Queries 3 `not` negates the whole query, so a wider layout with an upper bound of its own nests that bound inside: `@media not all and (max-width: 900px) { @media (max-width: 1320px) { … } }`, and the same for 1230 px; the two 741 px blocks for the hero art's fade are now one block with the 1080 px rule nested. The narrower layouts' rules are unchanged. A fractional window now gets the wider layout, as it already did from the site's other max-width rules, and nothing changes at any whole width. The built CSS keeps the nesting as written. On eight pages measured at 740.5 and 900.5 px (`/`, `/stories`, `/storms`, `/about`, `/places`, `/archive`, `/houses`, `/values`), every element whose display, position, flex direction or wrap, grid columns, visibility, order or float changes at those bounds takes the wider layout, except the category chips on `/places`, which follow `places.css`'s own `(min-width: 741px)`. DECISIONS.md says why max-width is the bound kept.
- **Range syntax would not have closed it.** Next's build runs postcss-preset-env for Next's default browsers, and it rewrites `(width <= 740px)` and `(width > 740px)` as `(max-width: 740px)` and `(min-width: 741px)`, the old pair. A probe rule in a throwaway build came out exactly so.
- **The test.** `tests/browser/breakpoints.spec.ts`. Playwright sets viewports in whole CSS pixels at any device scale factor, and Chromium rounds an iframe's width to a whole pixel, but it lays out a page inside an iframe zoomed by CSS as it lays out a zoomed tab: 740.5 px wide at zoom 2 is a 740.5 px window, where `(max-width: 740px)` and `(min-width: 741px)` are both false. The first check reads every `@media` query in globals.css from the file and, half a pixel inside each bound the file names, requires the queries that match to be those of a whole width beside it. The other three open the homepage at 740, 741 and 740.5 px (200 percent), at 740, 741 and 740.8 px (125 percent), and at 900, 901 and 900.5 px (200 percent), read what the paired blocks set (gutter, header height, cover direction, art position and fade, carousel card, storm grid; footer and stories grids, menu, Saved and search spacing), and require the fractional window to have all of one neighbour's. On main's build all four fail, and the first names the twelve queries at 740 and 900 px and no other. On the branch all four pass.
- **A gallery check that dropped a key.** In the first full run, "browsing photographs keeps the place, year, address and sidebar scroll, and returns focus" in `tests/browser/gallery.spec.ts` failed with "Expected 150%, Received 100%". The viewer offers zoom, and answers + and -, only once the photograph has loaded (`zoom.can` in `src/components/viewer/lightbox.tsx`). The test pressed + as soon as the gallery was visible, so on a slow first load the key was ignored. It failed the same way on main's build, 2 of 5. The test now waits for the zoom level to read 100% before pressing +, and passed 10 of 10 from a cold server. Every assertion is kept. It is its own commit.
- **Still open, outside this file.** The same gap is in other stylesheets, left alone here: `src/app/places/places.css` 88 `(min-width: 741px)` against 286 and 394; `src/components/landmarks/landmarks.css` 694 against 769, 949 and 1087; `src/app/values/values.css` 455 `(min-width: 901px)` against 1287; `src/atlas/atlas.css` 12, 18, 258 and 1229 against eleven 740 and 900 px max-width rules; `src/components/resident-stories/resident-stories.css` 347 `(min-width: 1181px) and (max-width: 1500px)` against 362 `(max-width: 1180px)`. In script, `WIDE_QUERY` in `src/components/landmarks/resize.tsx` is `(min-width: 741px)`, false at 740.5 px, and `src/components/values/parcel-map.tsx` 180 and 212 test `window.innerWidth <= 900`; Chromium rounds `innerWidth` (740.5 px reads 740, 740.8 reads 741).

**Checks (2026-12-22), on the branch.** `npm run typecheck` clean. `npm test` 509 of 509. `npm run build` succeeds. `npm run test:e2e` 235 of 235 in 20.9 min; the full run before the gallery fix was 234 of 235, that check failing as above. `tests/browser/breakpoints.spec.ts` fails 4 of 4 on main's stylesheet and passes 4 of 4 on the branch. Browser tests ran on the container's Chromium, Chrome for Testing 159 (revision 1243, where Playwright 1.66 asks for 1259), through a scratch browsers folder that links it under the expected revision; nothing in the repository was changed for that.

# Island Stories editorial and photo pass · December 23, 2026

Branch `cursor/editorial-polish-stories-photos-a8fd`, from main at `4122c0d`. Not merged and not deployed. `/timeline` is untouched. Nothing under `research/` changed.

Read all 13 Island Stories and all 21 chapters in Creation & Land Boom, After the Boom, and After 1945. Titles that asked a question or leaned on a turn of phrase now say what the story is about. Openings name Davis Islands as a Tampa neighborhood in Hillsborough Bay where a reader would otherwise start in the middle of the record. Cute section headings were rewritten as plain labels. Facts, dates, disputes and citations stay as they were.

Photographs added, all already published on the site: `ast-9326` and `ast-12007` on the pool story; `ast-9302` on the hospital story; `ast-0044` and `ast-0045` on the hotel story; `ast-0033` on the making of the islands; `ast-9515` on the Islands Club chapter. No unverified or unlicensed picture was added.

**Checks.** `npm run typecheck` clean. `npm test` 569 of 569. `python3 -m unittest discover -s tests -p 'test_*.py'` 11 of 11. `npm run build` passes, 259 pages. `tests/browser/stories.spec.ts`, `stories-overview.spec.ts` and `after-1945.spec.ts` passed. The county library image host did not return pictures in this environment; captions and archive links still show, and the reused series photographs fall back to “Photograph unavailable here. Open it at its archive.”

# Day-clock bar checks: nine atlas views inside CI timing · December 23, 2026

Branch `fix/day-clock-bar-pressable-timeout`, from main at `a8de69f`. Not merged and not deployed. `/timeline` is untouched.

GitHub runs 51210433125 on main and 51243554964 on pull request #79 failed `e2e 1/6` on `tests/browser/day-clock.spec.ts:262`. Each of those tests opens nine `/explore` addresses and, for each, waits until Map help is on the page and then checks that every control can be pressed. Locally under software WebGL the five viewports take 23 to 30 seconds. The default 45 s ends on GitHub while a later view is still loading, so the failure is either Map help not yet found or `page.evaluate` cut off. The small phone, the fastest of the five, sometimes finished in time. The assertions are unchanged. Each of those tests now has 120 s, as the slow-clock test in the same file already does.

**Checks (2026-12-23), on the branch.** `npm run typecheck` clean. `npm test` 568 of 568. `npm run build` passes, 259 pages. `SOFTWARE_GL=1 npx playwright test tests/browser/day-clock.spec.ts --repeat-each=3`: 81 of 81. The five bar-pressable viewports took 21.7 to 27.0 seconds.

# Each browser-test server keeps the pages it regenerates · December 22, 2026

Branch `claude/upbeat-darwin-o7mad2`, from main at `b50fe4d`. Not merged and not deployed. Only the browser-test setup changed; the site is unchanged.

- **The problem.** `playwright.config.ts` starts two production servers: the local edition, with the Resident Stories fixture, and one started as a host starts it. Next 16.5.1 keeps every page it regenerates in the build folder it serves from, at `server/route-cache`, beside its data and image caches in `cache/`, and a server reads that folder for any page it does not already hold in memory. When both served `.next`, the hosted server answered with pages the fixture server had rendered with Resident Stories on, in that run and in later ones. Reproduced here with two servers on one folder: after the fixture server regenerated `/stories`, the hosted server's first `/stories` had `data-residents="none"`, an `x-nextjs-cache: HIT` on the fixture server's copy.
- **What main already had.** PR #74 gave each server a copy of `.next`, both made by the first server's command, with the second server polling for `BUILD_ID`. Playwright 1.66 starts web servers one after the other, so the servers were kept apart, but each run copied all of `.next` twice (514 MB a copy here, 457 MB of it the compiler's cache, which `next start` never reads), the second server leaned on the first server's command, and no test read one regenerated page from both servers. `stories-overview.spec.ts` still said the servers shared `route-cache` and to rebuild before running it again.
- **The change.** Each server copies `.next` itself before it starts (`tests/browser/copy-build.mjs`), into the folder `NEXT_DIST_DIR` names, which `next.config.ts` reads as `distDir`. The copy keeps file times, since Next dates a prerendered page from its file, leaves out `cache/webpack`, and clones files where the disk can (APFS, Btrfs, XFS). A copy is 57 MB. It refuses any folder not named `.next-` and a word, and says to build first when `.next` has no build. The folder names and ports are in `tests/browser/servers.ts`, which the config, the teardown and the new test share. Why a copy and not a second build, and not a change to how Next caches, is written in `playwright.config.ts`.
- **The test.** `tests/browser/caches.spec.ts` expires the fixture's Resident Stories data, waits until the fixture server has rendered `/stories` again with the service on and kept it in its folder, then asks the hosted server for `/stories` (it must answer `off`) and reads the hosted server's folder (every copy of `/stories` there must be `off`). The folder is read because a server that already holds a page in memory does not read its folder for that page again: once another file has asked the hosted server for `/stories`, even a shared folder answers `off`.
- **Done since.** `claude/island-timeline` worked around the shared cache in `tests/browser/timeline.spec.ts`, reading the hosted server with a draft-mode cookie. The workaround was removed on December 27, 2026: see "The timeline tests read the hosted server without draft mode", above.

**Checks (2026-12-22), on the branch.** With both servers on one folder (a temporary config, not committed), the new test failed 4 of 4 with the hosted server answering `none`, and failed on the folder check (`["off", "none"]`) when the hosted server had served `/stories` first. On the committed setup it passed 4 of 4, and with the hosted server warmed first. A copy matches `.next` file for file, less `cache/webpack`: contents identical, sizes, modes and modification times equal to the millisecond. `npm run typecheck` clean. `npm test` 509 of 509. `npm run build` succeeds. `CHROME_CHANNEL=chrome npm run test:e2e` 232 of 232 in 20.4 min, then the whole suite twice more without a rebuild, 232 of 232 each time (20.2 and 19.0 min). The new test ran 24th, before any other file asked the hosted server for a page. After the three runs `.next` held no `route-cache` folder: no server had written to it.

# Prefetching no longer downloads other pages' pictures · December 22, 2026

Branch `claude/wonderful-euler-vyvh24`, from main at `b50fe4d`. Not merged and not deployed.

- **The cause.** Next prefetches the route behind each link in view. For every `<img>` a route's Server Components draw without `loading="lazy"`, React writes a preload hint into the route's payload (the `:HL` rows of its `.rsc` files), and the browser acts on it as soon as the prefetch arrives, on the page that is open. The header's logo and Home link prefetch `/` from every page, so every page downloaded `/island.webp` (590,322 bytes, at high priority), `/stories/majestic/majestic.jpg` (102,701) and `/stories/airport/tarmac.jpg` (33,314). A scan of every prerendered payload found the same in `/about/branding` (its five device icons, 68,898 bytes, prefetched from `/about`), `/stories` and `/stories/island` (the story covers) and five story pages (their lead pictures; the F-4C story's three crash photographs come from digitalcommons.usf.edu).
- **The fix, at the source.** `src/components/lead-image.tsx`, a Client Component, now draws the homepage illustration and a story's lead picture (`StoryFigure` with `lead`, in story lists and at the head of a story). Its `<img>` is still in its own page's HTML, which preloads it as before, but the payload carries only its props. The device icons and tab favicons on `/about/branding` and the crash photographs at the foot of their story are far down their pages, and are now `loading="lazy"` like the share images beside them. After the change the only image hints in any prerendered payload are the two site logos, which every page already shows.
- **The footer's fourteen links are `prefetch={false}`.** On a phone, where the header's links sit in the closed menu, the footer coming into view on `/about` set off 26 payload requests (107,426 bytes), 14 scripts (255,279 bytes, Explore's page chunk at 69,944 and Storms' at 65,858 among them) and 182,184 bytes of story pictures. Turning off only the 3D Map link would not have been enough: `/village` redirects to the map, so The Village link fetched Explore's chunk too. The header still prefetches the links it shows, the homepage included; without its pictures that prefetch is 9,532 bytes of page data and the homepage's two stylesheets (6,008). Links in a page's own text still prefetch: `/about` links to the map five times, so Explore's chunk still loads there once those links are in view.
- **Measured** on a production build in Chromium, recording 6 s after load and 6 s after scrolling to the end. `/about` at 1440 by 900: 11 image requests before (one of them a library picture the script refused), the 2 logos and that picture after. At 390 by 844: 10 images (818,467 bytes) before, the 2 logos (23,232) after; scrolling to the footer made 56 requests before and none after. The 404 page, whose footer is in view at once: 12 images (1,000,651 bytes) and Explore's chunk before, 2 images (23,232) and no Explore chunk after, at both sizes. The homepage itself is unchanged: its HTML preloads the same pictures (`/island.webp` at high priority), the illustration is requested in the first batch at High priority, 3 runs of 3 at each size, and the hero is pixel for pixel the same at 1440 and 390. No console errors or hydration warnings on the eight changed or affected pages.
- **Tests.** `tests/browser/prefetch.spec.ts`, at 1440 by 900 and 390 by 844. On `/about`, once the homepage's page data has been prefetched and 1.5 s more: no request for the illustration or the two story pictures, and no same-site picture the page does not show. The homepage's HTML preloads `/island.webp` once, in the head, at high priority, and the hero shows it. On the 404 page, with the footer in view: no payload request for any page only the footer links to there (`/explore`, `/village`, `/stories` and its two collections, `/about/branding`, `/sources`) and no request for Explore's chunk. They wait for that one response and a fixed time, never for the network to go quiet. Against the build from `b50fe4d` the four leak checks failed (the footer ones on `/explore`, the first page they name) and the preload check passed.
- **Not changed.** The homepage's own HTML still preloads `majestic.jpg` and `tarmac.jpg`, as it did, though they are far below the hero. Making the covers in story lists lazy would stop that, but it would also change how `/stories` and `/stories/island` load their first covers, so it is left for its own decision. `/timeline` is not on main; nothing here is specific to a page.

**Checks (2026-12-22), on the branch.** `npm run typecheck` clean. `npm test` 509 of 509. `npm run build` succeeds. `npm run test:e2e` 236 of 236 in 18.4 min on the committed tree, and 236 of 236 in 18.9 min before the footer check was widened and one line reformatted. The prefetch file passed 15 of 15, each test three times. With the footer's links prefetching again, the widened footer check failed at both sizes on `/explore`, all seven of its pages having been prefetched. Browser tests ran on the container's Chromium (`CHROME_CHANNEL=chrome`), traces off.

# Back to an address reached by a fragment link · December 22, 2026

Branch `claude/elegant-ride-mf8vis`, from main at `b50fe4d`. Not merged and not deployed.

- **The bug.** In a production build, on `/about`: Tab, Enter on Skip to content, follow any link, then Back. The address went back to `/about#main` and the other page stayed on screen. A plain fragment link adds a history entry whose `history.state` is null, and Next 16.5.1's router does nothing on `popstate` when the state is null (`handlePopState`, `node_modules/next/dist/client/components/app-router.js`, lines 61 to 65; a state that is not null but has no `__NA` reloads the page instead). Every plain fragment link on the site did the same. Back from `/storms` to a contents link's address on `/about/branding` showed the storm page at `/about/branding#logos`.
- **The fix.** `src/components/fragment-history.tsx`, mounted once in `src/app/layout.tsx`, listens for `hashchange`. When the entry holds no `__NA`, it calls `history.replaceState(null, '', location.pathname + location.search + location.hash)`. The router patches that method: it restores the page it is showing at that address, then writes its own state into the entry with another replace, so history does not grow. On `/about`, `/about/branding`, `/houses`, `/stories/residents` and `/sources` it left the scroll position and focus where the fragment link put them and asked the server for nothing. The house-page prefetches seen after `/houses#collection` are the same when the cards are scrolled into view without the link. On `/explore` (the map and the Village view) and `/storms` the WebGL canvases were the same elements afterwards.
- **When the listener starts.** It is added in the same run of effects as the router's patch, just before it, on all 15 loads measured over five pages, so it never meets an unpatched `replaceState`.
- **The island timeline.** `claude/island-timeline` is not merged (17 commits past its merge base with main, `45e28bb`) and was not touched. The `onHash` handler in its `LegendDock` does the same for `/timeline` through `replaceAddress`. When that branch merges, its `if (!history.state?.__NA) replaceAddress(...)` line repeats this work (a second restore of the same address, harmless) and should go. The rest of `onHash` stays.
- **The test.** `tests/browser/fragment-history.spec.ts`, at 1440 and 390 pixels. On `/about`: Tab, Enter on Skip to content, Tab to the first link in main, Enter, Back. The About heading must be on screen without a reload, Skip must have added one entry once the router's state is in it, and Forward must return to the followed page with nothing added. A second test follows the Logos contents link on `/about/branding`, follows it again at the same address, then a footer link, then Back. Before the fix all four tests failed at the Back step: no About heading, and "Source register" where the identity page should be. After it, 20 of 20 passed, and 12 of 12 with four busy processes on the container's four cores.

### Not done, and why

- **A fragment link followed before the page hydrates.** The router's first write then goes into the fragment's entry, and the entry before it, the page as it first loaded, keeps no state. One Back at a time still works: Back from the fragment's entry to it fires `hashchange`, and the listener stamps it. Going two entries back at once from another page straight to it (`history.go(-2)`, or Chrome's long-press Back list) still shows the other page. Measured with the page's scripts held back. A stamp cannot help there, because the router is showing another page; it would take a navigation on `popstate`.
- **A link to the address already shown** (Skip to content twice, a contents link twice) replaces the entry, fires `popstate` with a null `event.state` and fires no `hashchange`. Chrome 159 keeps the entry's own state then, the router's or a page's, so Back works, and the second test covers it. The HTML Standard's "navigate to a fragment" reads as giving the replacing entry null state; an engine that does that would lose the router's state with no `hashchange` to stamp it again.
- **Other browsers.** Only Chromium is installed here (Chrome for Testing 159). Nothing was tried in Firefox or Safari.

**Checks (2026-12-22), on the branch.** `npm run typecheck` clean. `npm test` 509 of 509. `npm run build` succeeds. `CHROME_CHANNEL=chrome npm run test:e2e` 233 of 235 in 19.3 min, the four new tests among them. The two failures fail the same way without the fix, here, and neither follows a fragment link. "A photograph on a business card opens the gallery" (`buildings.spec.ts`) failed 2 of 2 on both builds: its picture is on `digitalcommons.usf.edu`, which this container's proxy refuses, so the viewer shows "Preview unavailable" and has no image to measure. "Browsing photographs keeps the place, year, address…" (`gallery.spec.ts`) failed 1 of 2 on both builds, with the zoom still at 100% after `+`. On `/branding`, an old identity fragment set in the page (`#logos`, `#colour`) still moves to `/about/branding`, and `#archive` stays.

# DPD Houses timeline: the last year of a range · December 22, 2026

Branch `claude/brave-bardeen-y5ikrf`, from main at `b50fe4d`. Not merged and not deployed. Only `scripts/compile-dp-davis-houses.mjs`, `tests/houses.test.ts` and this file changed. Nothing under `research/` was edited.

- **The fault.** The houses compiler's `whenLabel` printed a range's stored end year as its last year. Research stores an interval's start as included and its end as excluded (`RESEARCH.md`), so evt-9410, stored as 1927 to 1930, read "1927 to 1930", though one pair of twins was combined in 1927 and the other bought in November 1928 and combined by May 1929; and evt-9412, stored as 2015-09-02 to 2022, read "September 2, 2015 to 2022", though the last of its three demolitions was in 2021.
- **The fix.** The compiler dates its timeline with `eventDate`, `lastIncluded` and `dayText`, copied from the site's helpers because the script runs in plain Node. The copy is the form the island timeline shares from `src/content/dates.ts`, line for line the copy in that branch's `scripts/compile-timeline.mjs`, and main's `eventDate` in `src/content/creation.ts` gives the same text for every houses event. evt-9410 now reads "1927 to 1929" and evt-9412 "September 2, 2015 to 2021", in the `/houses` event list, the ribbon's tooltips and the dated events in the house drawer on `/explore`. Every other field of the compiled record is unchanged. The compile now stops on an end that is not an ISO date or does not come after its start.
- **The other dates the houses pages print** need nothing: demolition permits, National Register listings, the years in the counts and the source dates are single dates, and the photographs' dates are their library catalog's own wording ("c. 1926-1937"), not research intervals.
- **The test.** `tests/houses.test.ts` pins both labels, checks every houses event against the site's `eventDate` (imported from `src/content/creation.ts`, which still exports it once the island timeline moves it), and checks the compiler's copy and the site's helper on the same twelve dates at year, month and day precision. On main's compiler it fails, reading "1927 to 1930" where it expects "1927 to 1929".

**Checks (2026-12-22), on the branch.** `npm run typecheck` clean. `npm test` 510 of 510. `npm run build` passes, 256 pages, with the build's `tests/evidence.test.ts` 10 of 10. The built `/houses` page and its client chunk carry both new labels and neither old one, and at 1440 and 390 pixels both events read correctly with no sideways scroll. `tests/browser/houses.spec.ts` 5 of 5, on the container's Chromium through a wrapper config that only sets the browser path, the results folder and traces off. The full `npm run test:e2e` was not run: no browser spec reads these labels.

### Not done, and why

- ~~**One module for the compilers' date helpers.** The island timeline's `scripts/compile-timeline.mjs` keeps its own copy of the same three functions. Once that branch lands, the two copies can become one module beside the compilers; doing it now would edit a file only that branch has.~~ Done 2026-12-27: both compilers import `scripts/dates.mjs`. See "One module for the compilers' date helpers · December 27, 2026".

# Peter O. Knight Airport: the June 1934 start is no longer credited to the WPA · December 22, 2026

Branch `claude/zen-cerf-9cfeoa`, from main at `b50fe4d`. Not merged and not deployed. Nothing under `research/` changed.

- **The error.** The landmark drawer's timeline for Peter O. Knight Airport read "June 1934 · WPA airport and seaplane basin construction begins". The Works Progress Administration was created by Executive Order 7034 on May 6, 1935, so work begun in June 1934 did not start as a WPA project, and research's own clm-12025 dates the WPA's share of the airport to 1935 to 1939. The wording traces to clm-0088, "Airport begun June 1934 with WPA labor", which research's landmark lists repeat. The drawer's story and key facts said the same.
- **What the drawer says now.** Timeline: "June 1934 · Airport construction begins. The opening year is still unsettled." The seaplane basin is left out of that line: no source dates its start to June 1934, and the one dated account of it, the WPA share, runs 1935 to 1939. The story's first sentence drops "as a New Deal Works Progress Administration project" and reads "Begun in June 1934, with an opening year that is still unsettled, Peter O. Knight Airport (KTPF) served as Tampa's primary commercial airport...". Key facts reads "Municipal airport begun June 1934" for "WPA-built municipal airport begun June 1934". The WPA is still named for the 1930s airfield, the 1938 photograph of the administration building and the terminal's murals. The seaplane basin's own record carries the same research line, dated June 1934 to 1935. The drawer draws no timeline for a single date, so it was never shown; it now reads "Airport and seaplane basin construction begins".
- **Left as research recorded it.** Four panels quote clm-0088 word for word, labelled Unverified: the "When did the airport open?" dispute on `/places/peter-o-knight-airport` and in the map's place panel, the map's year panel from 1934 to 1941, and the Sources & Evidence drawer of "The Downtown Airport". Those panels quote claims as research recorded them, so they change when research corrects the claim. Research records to correct: clm-0088 in `research/catalog/claims.json`, the story and first highlight of lm-9305 in `research/datasets/landmarks/landmarks.json`, and the first airport milestone in `research/datasets/waterfront-landmarks/waterfront-landmarks.json`. The 130xx gap answers (`research/timeline-gaps-130xx/part-b-answers.md` and `.json`) also describe "construction beginning June 1934 ($426,264 WPA project)"; clm-12024, the claim for that figure, does not call it a WPA project.
- **Not changed.** The drawer's year note ("It dates from 1935") and its status line take 1935 from research's `year_built`, beside a June 1934 start and an unsettled opening year. That is the opening-year dispute (cfl-0014), not the WPA date.
- **Test.** `tests/landmark-catalog.test.ts` pins the new milestone, fails any landmark milestone dated before 1935 that names the WPA, and fails the airport's story or key facts if research's two 1934 WPA phrasings return. Against main's drawer the test fails, and each of its checks catches main's text: both milestones and both phrasings.

**Checks (2026-12-22), on the branch.** `npm run typecheck` clean. `npm test` 510 of 510. `npm run build` succeeds. The `journeys`, `landmarks`, `record-drawer` and `interwar` browser specs 31 of 31, on the container's Chromium through a git-ignored wrapper config that only sets the browser path, the paths relative to the config, the results folder and traces off. The full browser suite was not run. In the production build the airport drawer was read at 1440 × 900 and 390 × 844, on `/explore` and as the homepage sheet: "WPA airport", "WPA-built", "WPA labor" and "Works Progress Administration project" do not appear in it.

# Atlas controls: two browser tests on a slow CI runner · December 22, 2026

Branch `claude/gallant-planck-fs6y2b`, with main at `ae76cc0` merged in. Not merged and not deployed. `/timeline` is untouched.

GitHub run 51190716563 failed two tests that this branch already owns. Neither failure was a lost press or a mover drawn in the inland view.

- **The slow-machine clock.** `day-clock.spec.ts` throttles the CPU tenfold and presses the time slider twenty-four times. On that runner each press took about a second, so the default 45 s ended while the last assertion was still looking for the bar. The page snapshot at that moment already showed 7:00 PM and the slider at 1140. The test now has 120 s, and still requires every five-minute step, 7:00 PM, and `at=2026-12-21T19:00`.
- **Nothing in sight.** `map-life.spec.ts` meant to watch four seconds. Sixteen waits of 230 ms, each census read taking up to a second on GitHub, stretched that watch to about 28 s, so a passer-by was counted and the 60 s retry never found a quiet window. The samples now follow the same four seconds the look count measures, and still require `near` to stay 0 and the looks to stay between 3 and 21.

# Browser tests in six shards · December 22, 2026

Branch `claude/vigilant-darwin-lmvjkr`, from main at `11a5953`. Merged as pull request #78 on December 22, with main and its Python fix (#76) merged in first. It changes `.github/workflows/checks.yml`, `playwright.config.ts` and `.gitignore`. No test was skipped, disabled, quarantined or given more time.

- **Why the suite stopped fitting.** Main at `45e28bb` ran every check and then the browser tests in one job, and was cancelled at 30 minutes with 160 of 231 tests done (run 50906460152). Pull request #74 then ran the whole job twice with half the tests in each, and the last two runs on main before the Python step broke (`4829d1c`, `d2ebb83`) passed, with halves of 14.0 to 19.3 minutes behind about 4 minutes of checks and an install. Main now has 344 tests in 40 files; the timeline added 105. On CI they took 38 and 39 minutes in all (the two runs below), and because `--shard` without `fullyParallel` keeps each file whole, two halves come out at about 26 and 12 minutes of tests, by the first run's shard times, and the larger, behind 3.5 to 4.5 minutes of checks and the install, needs 30 to 38.
- **The setup.** `verify` keeps every step, in order, through `npm run build`. Then it packs what the build made that Git ignores (`.next` without webpack's 457 MB cache, and the catalog's files in `public/` and `src/content/`; 11 MB) and uploads it as the `build` artifact. Six `e2e` jobs each check out, run `npm ci`, unpack that build, run `npx playwright install --with-deps chromium` and then `npm run test:e2e -- --shard=i/6`: one worker against the two `next start` servers on 3131 and 3132, as before. `e2e-report` merges their blob reports into one list in its log and one HTML report with the traces of any failure (artifact `playwright-report`).
- **Shards divide by test.** `playwright.config.ts` now sets `fullyParallel: true`, so a shard boundary can fall inside a file. The files are very uneven: here `storm-theatre.spec.ts` takes 5 minutes for 8 tests, one of them 4, and `timeline.spec.ts` 4 minutes for 105. From this container's times per test, four to eight shards divided by file leave the slowest at 7.4 to 12.9 minutes here, and five or more leave one or two shards with nothing to run; divided by test, 6.8 to 8.9 minutes, none idle. At six the gain is small (7.0 against 7.6) but no runner sits idle, and the balance holds better as tests are added. With one worker the tests still run one at a time, in file order. A serial describe (`resident-stories`, `resident-voices`, the timeline's Neighbors' memories) is never divided.
- **What the specs share.** Each `playwright test` run picks a new random `DIP_TEST_FOLDER`, so the review database (`.local/community/<folder>/review.db`) and the Resident Stories fixture (`.local/resident-stories/<folder>`) start empty, and each server copies the build for itself (`.next-fixture`, `.next-hosted`) before it starts, so `server/route-cache` and `cache/fetch-cache` belong to one server in one run; pull request #74 did that part. On CI each shard is also its own machine. Within a shard the specs still share one store: `resident-stories` leaves its story published for the specs after it, and `stories-overview` and the timeline pass with it or without it. Each of the six shards was run alone here, from the packed build in a fresh checkout as on CI, and passed apart from three failures that also fail on their own (below). `resident-voices` and `stories-overview` also pass alone, with no story left by `resident-stories`.
- **The browser tests no longer wait on every check.** The build, the pack and the upload run whenever `npm ci` worked, and the shards run whenever the build was uploaded. A failed check still fails `verify` and the run. Before, any failure skipped the browser tests: the Python step has failed on main since `b50fe4d`, so the browser tests have not run on main since, nor on any branch made from it, and `timeline.spec.ts:937` broke without a run to show it (below).
- **Limits.** `verify` has 15 minutes and needs about 3 to 4. Each shard has 40, and `--global-timeout` stops Playwright at 25, so a shard that runs long reports what failed and what did not run instead of being cut off, even after an 8-minute install. The slowest shard's tests took 13.3 and 10.4 minutes in the two runs. `e2e-report` has 10 and needs 1.
- **The stopgap: not taken.** In one job the tests would take the 38 to 39 minutes they took in shards, or up to 50 on a slow day (CI has varied by 30% between runs of the same tests), plus 4 for the checks and up to 8 for the install: 42 to 62 minutes, so 60 would not always hold, and less as tests are added. The split replaces it.

What is honest to say about it:

- The shards are not even. Playwright divides by count, not time, and `storm-theatre.spec.ts:293` alone takes about 4 minutes here and more on CI, so its shard is the slowest: 13.3 and 10.4 minutes of tests in the two runs, against 2.5 to 9.0 for the others. As tests are added the boundaries move. If a shard ever reports tests that did not run, add one: `--shard` reads the length of the matrix list.
- `PWTEST_SHARD_WEIGHTS` would weight shards by time, but it is internal to Playwright and undocumented, so it is not used.
- Minutes: the two runs below used 52 and 53 runner minutes (each job is rounded up to the minute): `verify` 4 or 5, the shards 47, the report 1. The two-job layout would use about 47 for this suite, by estimate, if its larger half fit in 30 minutes. GitHub bills none of them: the repository is public, and its timing API reports no billable time for this workflow. The wall time drops from over 30 minutes to 16 to 18. A run now has six jobs going at once, and the free plan runs 20 at a time, so a burst of merges can queue.
- Storage: the build is 11 MB and is kept 1 day, as are the blob reports (100 to 150 KB, or about 5 MB for a shard with two failures and their traces). The HTML report is kept 3 days; with two failures it was 5.8 to 6.2 MB. Before this change the workflow uploaded nothing.
- A shard whose job is cancelled outright, rather than stopped by its own timeout, uploads no blob, and the merged report then leaves its tests out. That shard's job still shows as failed.

**Checks (2026-12-22), on the branch.** `npm run typecheck` clean. `npm test` 558 of 558. `python3 -m unittest discover -s tests -p 'test_*.py'`: 10 run, 1 error, main's (below). `npm run build` passes, 259 pages. `npm run test:e2e` here, in Chromium's headless shell 1243 (the build this container has; Playwright 1.66 expects 1259) on 4 processors, with the six shards each run alone from the packed build in a fresh checkout: 341 of 344, in 3.5, 3.7, 5.5, 7.1, 2.7 and 2.8 minutes, 25.2 in all. On GitHub Actions, run 51137162946 on `4b25772`: `verify` 3.2 minutes, failing at the Python step as on main, with the build made all the same; the six shards started 3.3 minutes in and took 4.8, 9.6, 7.7, 14.2, 3.2 and 4.2 minutes, of which the tests took 3.8, 8.2, 6.9, 13.3, 2.5 and 3.5 and Chrome's install 18 to 55 seconds; `e2e-report` 0.6. 342 of 344 passed, and the merged report listed the two failures. 18.2 minutes from the first job's start to the last one's end. That run stopped Playwright at 20 minutes and the shard jobs at 35; run 51142013296 on `33a7b52` has the limits above: `verify` 4.1 minutes, failing the same way; the shards 6.1, 8.8, 9.8, 11.2, 3.8 and 4.6 minutes (tests 5.3, 8.0, 9.0, 10.4, 2.8 and 3.7, install 22 to 32 seconds); `e2e-report` 0.6; the same 342 of 344; 16.1 minutes in all. `map-life.spec.ts:289` passed on CI both times.

### Not done, and why

- **Main's Python step.** It has failed on main since `b50fe4d` (pull request #73): `research/tools/validate.py` finds 43 schema errors in that batch (13 claims with no `precision`, 27 assets with empty `source_refs`, two sources with an empty `date_published`, one source whose `access_status` is a sentence). Fixing them needs the research, so they are left for whoever maintains `research/`; pull request #76 proposes fixes. `tests/test_auction_package.py` also hides the count: it cuts the validator's output at the last `}`, which falls inside an error message, so it fails on the JSON rather than on the 43 errors.
- **Browser test failures on main**, not from this change. `timeline.spec.ts:937`, desktop and phone, expects `/village?year=1925` to lead to Explore, a redirect that pull request #70 removed; it fails here and on CI. `map-life.spec.ts:289` counts 25 to 28 looks in four seconds where it allows 21: here it fails from main's merge of pull request #72 (`2d7e6b2`) on and passes at `62af02e` before it, but it passed on GitHub's runner. Its 520 by 400 window counts as a phone (`max-width: 740px`), where #72's pin clustering runs every 120 ms; that is the likely cause, not a confirmed one.
- **A run on main.** Only a merge can show it. The runs above are push runs of this branch, made by adding its name to `on.push.branches` and taking it out again afterwards.
- **Per-test times from CI.** The blob reports could not be downloaded into this container (the artifact host is blocked), so CI is compared with local runs per shard, not per test.

# Atlas fidelity 2, phase 1: the controls over the map · December 22, 2026

Branch `claude/gallant-planck-fs6y2b`, with main at `11a5953` merged in. Not merged and not deployed. Phase 1 of `docs/atlas-fidelity-2-prompt.md`; the map's drawing is unchanged but for the water on the street walk. On a phone a record that is opened has its place in sight over it. The checklist and the before and after pictures are in `docs/pull-requests/atlas-fidelity-2/`.

- **No note over today's map.** "Today · ±5 m" and the Village's "Modern map" are gone. The figure is still in the sidebar. Earlier years keep their note, which is the key to the hatching.
- **The time of day is one bar.** The time, a slider and "Now". On a desktop and a tablet it is always in sight; on a phone it is in the Time sheet of #72, under the years. The slider's track is that date's own night, low sun and daylight. The six quick times, the date row, the Map life switch and the sentence about today's buildings are gone. `?at=` and `?life=0` still work.
- **The years are one long ruler.** 24 px a year, sliding under a fixed marker: dragged, thrown, tapped, turned by a wheel or a trackpad, or moved by the keys. The records are marked on it and the separate row of year buttons is gone. The Village has the same ruler.
- **On a phone the layout is that of #72.** The map fills the screen, and the Time sheet holds the same bar and the same ruler as a desktop. Every control is 44 px but for the marks on the ruler, which are 24 where two years with a record stand side by side. The step buttons reach the same years.
- **Small screens.** What lies over a wide map is laid out by the map's own size. No control is covered at 390 by 844, 390 by 664, 320 by 568, 768 by 1024 and 1440 by 900, on the island, in the Village, on the street walk, with a record open and, on a phone, with the Time sheet open.
- **Older faults found on the way and put right.** On a slow machine a press on the time slider or the year could be lost, because an older address came back after a newer one was written. The time and `life=0` were lost on the way into the Village. The browser's Back during a change of year was undone. A Village building's record ran 19 px off a 320 px screen. With no WebGL the time in Tampa stood still. On the street walk the bay was drawn over the road at some shapes of the screen. In #72's phone layout an open landmark or building lay behind its own record, a Village building's record ran on under the bar at the foot, that bar was 186 px wide on a screen of 390, it marked a sheet that a story covered, and the dots of the places stood 10 px off their points.

**Main merged in twice, and what that changed.** The 1926 swimmer's caption (#69) stood where this branch has its buttons, and on a phone over ten landmark pins. It is at the foot of the map now, and she passes under the map's buttons. A key pressed at midnight went back into the evening before; it stays at midnight. The About page names the swimmer, whom its words about movement left out. The button that closes Map help was 19 px and is 44. The phone layout (#72) came in while this was being tested: this branch's own phone layout is gone, and its bar and ruler are in the Time sheet. `/village` is an address of its own again (#71), so a year or a time chosen there is written there.

Checks on December 22, 2026, on the merged code: `npm run typecheck` clean, `npm test` 568 of 568, `npm run build` passes, `npm run test:e2e` 389 of 390 in one run. The one that failed, "With nothing that moves in sight" in map-life.spec, took nothing in sight at one moment for nothing in sight over the next four seconds, and on the lower, wider map of #72's phone layout something passes near in between. It now measures four seconds with nothing in sight throughout, to the same limit, and that file passes 8 of 8. The browser tests were run in two halves at the same time, with the Chromium already on the machine, because the one Playwright asks for could not be fetched. No test was skipped. The tests of what is gone (the open clock panel, the quick times, the Map life switch, the row of year buttons) were rewritten to hold the new rules. One test of the gallery waited for a photograph on the University of South Florida library's site, which cannot be reached from here; it answers that request itself now and holds all it held. Two tests of the island timeline (#75) still waited for `/explore?view=village` after a press on a Village row; since #71 that row opens `/village` itself, and they ask for that now.

`python3 -m unittest discover -s tests -p 'test_*.py'` fails on main and so here: 43 entries of `research/timeline-gaps-131xx` do not fit their schema. That is the subject of #76 and is not touched here. Its browser tests fail only in the two timeline tests named above.

Known and left: nothing on the page stops the movement for a reader whose device does not ask for less motion (DECISIONS.md, "What moves has no switch").

# Catalog validation on CI · December 22, 2026

Branch `cursor/fix-python-catalog-validate-67ec`, from main at `11a5953`. Not merged and not deployed. `/timeline` is untouched.

GitHub Foundation checks on main failed in the Python unittest step. `research/tools/validate.py` runs JSON Schema checks only when `jsonschema` is installed. GitHub's runner has that package; a local Python without it skips those checks and reports 0 errors. With schema checks on, batch 131xx had 43 schema errors. `validate.py` then printed `ERROR` lines after its JSON report. Those lines contain `}` characters, so `test_catalog_validates` sliced past the report and raised `JSONDecodeError: Extra data`.

The 131xx catalog records now match the schemas, and the test reads the first JSON value from the validator output. `/timeline` app code was not changed.

The two Playwright journeys “a Village row opens the Village in its year on the map” now expect `/village?year=…`, matching the Village page those row links already open.

**Checks.** `npm run typecheck` clean. `npm test` 558 of 558. `python3 -m unittest discover -s tests -p 'test_*.py'` 11 of 11, both with `jsonschema` installed and with it absent. `python3 research/tools/validate.py` 0 errors with schema checks on. `npm run build` passes. The two updated Village-row Playwright tests passed at desktop and phone.

# The island timeline · December 22, 2026

Branch `claude/island-timeline`, rebased onto main at `45e28bb`. Not merged and not deployed. Built from Part A of `docs/prompts/island-timeline.md`; Part B, the research brief, was not started. Nothing under `research/` was edited, no archival image was copied into `public/`, and nothing lets a reader submit, suggest, edit, vote on or report an event.

- **The page.** `/timeline` tells the island's story in 25 main events in six eras, from the two islands on the charts of 1874 to 1879 to the island today. One column on a spine. Each card is a photograph (or a figure drawn from its record, a link to a photograph we may not show, or a plain "wanted" panel), the date as the record gives it, an evidence word, a title of six words or fewer, one or two sentences, its links (the map, the story or chapter, the archive record) and Share and Save. "How we know" opens the claims, sources and disputes behind the card.
- **The legend.** Seven kinds of events add 111 compact rows: storms, landmarks and buildings, the Village, D. P. Davis and his houses, sky and water, land and law, and maps and aerial photographs. Neighbors' memories adds published Resident Stories that carry a date. The legend only filters. It writes `?show=` to the address, works without JavaScript through real checkboxes and CSS, keeps the reader's place when rows come and go, and says what is shown in a live region. Wide windows get a sticky era rail and a legend that folds to a pill; phones and tablets get a bar with the era and legend sheets.
- **The compiler.** `scripts/compile-timeline.mjs` joins the editorial cards to the research and stops the build when a card cites a missing or regraded claim, dates itself differently from its first event, shows an uncleared photograph, breaks the writing rules, states a number no cited record gives, or leaves an open conflict neither shown nor waived; and when an event another page publishes is neither a card, a row nor a suppression with a reason. Sources recorded as owner decisions or internal messages, and claims that cite them, never reach the page.
- **In the rest of the site.** Timeline in the header right after Explore, not prefetched. The header search finds cards by title, sentence, printed date or year. The homepage shows the six eras after "Where to start". Explore's year panel lists that year's cards. Island Stories, the chapters of all three series, the storms page, the sources page and the saved shelf link to the cards they share. The sitemap lists the page.
- **Main's new work.** The branch was rebased onto main at `45e28bb`, which brought After the Boom, After 1945 and new 1927 research. The hospital card no longer gives a bed count, which the register now disputes (cfl-1211). After the Boom's timeline is read like the creation series': 10 rows and 4 suppressions that repeat a card. Four cards now link to a chapter of After the Boom or After 1945, and those chapters link back.
- **The second review.** Reset and Back or Forward keep the legend, the address and the reader's place in step. The legend's sheet and the era sheet close, and focus moves to the wide layout's own controls, when the window crosses 1100 px; while a sheet is open the rest of the page is inert. Every window width gets exactly one layout, including widths between two whole CSS pixels. A row opened from a link lets go once the reader jumps elsewhere. Row photographs keep their space while they load, carry their credit under them and say when they fail. The phone bar's buttons work before the page's scripts arrive, and its era names are never cut off. The homepage's era photographs wait until their section nears the screen, and the timeline links from stories, chapters, the storms page, Explore's year panel and the saved shelf no longer prefetch it. How we know gives every side of a dispute a card waives. The first sale card now cites clm-2235 for the sale at the Davis office, and the 1934 airport card links to After the Boom's chapter on the downtown airport.
- **Corrections from the second review.** The airport card no longer says work began in June 1934 "with WPA labor": the WPA was created in May 1935. The 1957 card says what the reading of the aerial photograph found (a building on 1,311 of 1,986 parcels, 393 it could not tell) instead of giving bounds the register says run high. Stone & Webster's card says Davis Islands, Inc. was its company, the twin bridges card says where the spans run, two captions lose a sentence the credit already said, and twelve alt texts that repeated a catalogue title now say what each photograph shows. The legend's status line moved into the legend, so a change made in the phone sheet is still announced while the page behind it is inert.
- **The third review.** A search result, an era link or the skip link on the timeline no longer breaks Back once the reader follows a link from where it led. Choosing Timeline in the header while the address carries `?show=` or a row's hash resets the legend and the rows. Back and Forward between two places on the timeline restore the place the browser kept instead of jumping to the card. A Reset that hides the last row of an era keeps the next era's heading in view. Before the page's scripts arrive, an open legend sheet makes the page behind it inert, as it does after, and a tablet turned past 1100 px in that moment gets the wide layout with nothing left inert. A timeline link followed soon after Back moves focus to the card's title as any other does. The focus ring on a row photograph's link is drawn on its frame instead of being clipped. How we know drops research ids and the register's working notes, and shows eight disputes in public wording (`src/content/timeline/conflicts.json`, with the reason for each); the compile stops if an id would reach the page. The bridge dedication photograph's alt text says what the two men at the center hold, and the first sale card's waiver says the dispute is about the street prefix.

What is honest to say about it:

- Every card, caption, era sentence and suppression reason is a draft for Seb. The pull request lists them beside the spec's draft table and every change from it.
- Five cards have no photograph yet, and the 1966 Phantom crash links to the University of South Florida's photographs, which are not cleared for display here.
- The homepage shows five eras as photographs. The storms era's tile is typographic until a cleared photograph exists: none of its four cards has one.
- The county library's image server refuses Chrome in this container, Wikimedia sometimes rate-limits it and USF Digital Commons is blocked, so screenshots can show the fallback panel. The browser tests stub every image host.
- Phone LCP is about 1.7 s on the spec's 390 by 844 phone (4x slower processor, Fast 3G), where the first photograph starts just below the fold and the title is the largest thing on screen. On 412 by 915 and 430 by 932 phones the photograph is in view and arrives at about 5.9 s. The pull request gives the numbers.
- The page's HTML is about 97 KB compressed. About 54 KB is React's payload, which repeats the page for hydration; the How we know panels are about 45 KB counting their copy in that payload, and the rows about 15 KB.
- After 1945 keeps its timeline in TypeScript rather than compiled content, so the compiler cannot read it. Its events, including the golf course subdivision (evt-9510) and the Venetian Apartments (evt-9512), stay held or listed for intake review.
- Errors found in the research while building are listed in the pull request, not fixed, because `research/` was off limits.

**Checks (2026-12-22), on the branch at `41a5a7f`, from a clean build.** Main had not moved since the rebase (`45e28bb`), so merging it changed nothing. `npm run typecheck` clean. `npm test` 550 of 550 (and the build's `tests/evidence.test.ts` 10 of 10). `python3 -m unittest discover -s tests -p 'test_*.py'` 10 of 10. `npm run build` passes, 257 pages. `npm run test:e2e` in Chrome (`CHROME_CHANNEL=chrome`): 331 of 336 in 20.2 minutes, with `timeline.spec.ts` 105 of 105. Four of the five failures fail the same way on a build of main at `45e28bb`: `village-view.spec.ts:15`, `:34` and `:81` look for Explore and The Village as links in the header, which main turned into a menu button, and `buildings.spec.ts:174` waits for a USF photograph this container's network refuses. The fifth, `storm-theatre.spec.ts:293`, counted 99 geometries against 97 and then passed 2 of 2 alone, as recorded on main before. The specs that publish a Resident Story run with the timeline spec after them: 129 of 129. The Forward test 30 of 30; it failed 10 of 24 before the pause described in `DECISIONS.md`.

Pictures of the page at 1440, 390 and 320 pixels, with what each shows, are in `docs/pull-requests/island-timeline/`.

### Not done, and why

- **Part B**, the research brief for more events and photographs: not started, as asked.
- **Reader submissions**: not built, by Seb's decision of 21 December 2026.
- **The research corrections** in the pull request: for whoever maintains `research/`.
- **Rows from After 1945**: they wait for that series to become compiled content.
- **The register's working notes in main's chapter drawers.** The timeline shows eight register entries in public wording and no research ids; the creation series' and After the Boom's chapter drawers still print the register as written, notes to the editors and the two sentences about this site's earlier text included. The pull request lists the chapters.
- **No screen reader, physical phone, Safari or Firefox testing.** None is available in this container. Keyboard paths, names, roles and focus were tested in Chromium.

# Simpler phones · December 22, 2026

Branch `cursor/simplify-phone-layout-2a49`, from main at `45e28bb`. Not merged and not deployed. Pictures are in `docs/pull-requests/mobile-simplify/`. Desktop layout is unchanged. `/timeline` is untouched.

- **Explore on a phone.** The map fills the screen under a slim header. Places, Time and Layers open from a bottom bar. Each sheet starts closed and covers at most about half the screen.
- **One year control.** The year slider and the time of day sit in the Time sheet. The year chip row and the other map clutter are gone. Zoom, reset and help stay on the map; rotate and north stay in help.
- **Pins.** Close pins cluster; a cluster opens a short list. Only the selected pin is named. Pins are 44 px. Header search, saved and menu are 44 px. Touch help says “Drag to move, pinch to zoom”.
- **Also done, small.** Internal ids (`bld-…`, `clm-…`) are hidden from visitors. The first-visit intro is skipped on phones.
- **Left out.** Collapsing Storms, Houses, Sources and Branding behind taps: those pages are long, and #67 already touches Storms and Houses.

**Checks.** `npm run typecheck` clean. `npm test` 508 of 508. `npm run build` passes. `npm run test:e2e` (`CHROME_CHANNEL=chrome SOFTWARE_GL=1`): 227 of 231. The three `village-view.spec.ts` failures look for top-level header links named Explore and The Village, which now sit in the Explore group; the same three fail on main. The phone walk test passed on a rerun after focusing the street slider.

**Follow-up.** GitHub Foundation checks hit the 30-minute job limit during browser tests. Pin clustering now runs only on a phone, about eight times a second, so it does not add a second animation loop on desktop. The job limit is 45 minutes so the suite can finish.

# Fact-check corrections on the live site · December 22, 2026

Branch `cursor/fact-check-site-claims-c951`, from main at `45e28bb`. Not merged and not deployed. `/timeline` was not touched.

- **Golf course.** *Burnham v. Davis Islands, Inc.*, 87 So. 2d 97 (Fla. 1956), says Davis Islands, Inc. operated the course until December 31, 1954, and that the Byars-Thompson plat was recorded April 29, 1955. The After 1945 series, its timeline event `evt-9510`, and the Country Club landmark no longer date the closure to 1950 or treat city ownership as settled. Kite-Powell’s city-ownership account stays on the record beside the court opinion.
- **Other copy.** The About page counts the Places directory, not the five original place records. Fire Station No. 17 keeps 1958 and April 1959. Peter O. Knight no longer treats 1935 as a settled opening year. Tampa General’s Davis Islands campus is given as 982 licensed beds, from the hospital’s FY2025 fact sheet. The yacht club slip count is marked as a secondary estimate.

# Overnight quality sweep after the combined merges · December 22, 2026

Branch `cursor/overnight-quality-sweep-440b`, from main at `45e28bb`. Not merged and not deployed. Nothing under `research/` was edited.

The live site at davisislandsproject.com was serving that merge. Sitemap URLs all answered, and the same-origin pictures loaded. The defects below are the ones that were clearly wrong.

- **The Village has its own page again.** `/village` had been a temporary redirect to `/explore?view=village`, so search results used the island map’s title and description. `/village` now serves the same atlas view, with the Village title and the description the old Village page used. `/explore?view=village` still opens the view without a second address for in-map links. Leaving the Village for the whole island, a landmark or a story goes to `/explore`.
- **The sitemap lists every public place.** It had kept the original five place records, while `/places` lists 122. It now lists the directory, `/village`, and the resident-story guidelines.
- **Search descriptions.** `/village/records` had the site-wide default. Three Village place pages used a research gap that starts “Unknown”. Archive prints used only the library credit. Each now has a description of the page itself.
- **The 404 page** has its own title. **`/robots.txt`** is served, points at the sitemap, and keeps admin, account, sign-in, saved items and API addresses out of the crawl.
- **Skip to content** now moves focus to `main`. The Village view tests look for the Explore group, which is what the header has used since the combined merge.
- The header still marks The Village as the current page on the Village view. That matches the view. After scripts load, Explore is a group button, so the old tests that looked for an Explore link were stale.
- **`/about` counts the Places directory.** “What’s here so far” had used the original five place records. It now uses `directory.length`, the same list `/places` shows.

**Left for the owner, not changed.** After the Boom and After 1945 still go back to `/stories`, while Creation goes back to `/stories/island`. `/explore?view=village` still uses the island map’s description; `/village` is the address the header and footer use. County library pictures can return 403 to some clients; the page keeps the citation and a fallback.

**Checks.** `npm run typecheck` clean. `npm test` 508 of 508. `npm run build` passes, with `/explore` and `/village` still static. The built About page reads “122 places”, matching the directory. Targeted browser tests for the Village, navigation, buildings, the time dock, the street walk, production, stories and the homepage passed. A full `npm run test:e2e` run was 229 of 232. The homepage check failed in that full run because the two test servers share a route cache, and passed 10 of 10 on a fresh build. The two storm-theatre failures are the intermittent replay checks this sweep was told to leave.

# Helen Wainwright on the 1926 map · December 22, 2026

Branch `cursor/helen-wainwright-1926-swim-e7a3`, from main. Not merged and not deployed. The one missing piece of the Explore consolidation: she is drawn as a swimmer in the 1926 view only. She is not pinned, and no route is drawn. The newspaper report gives no surveyed course (clm-8264), and its date is the paper's, not the swim's. The approved plan left no recorded caption, so the map uses a cautious caption written from her Island Story. Her place is a function of time alone. She uses the atlas's one loop from #55, with no new timer. Reduced motion holds her still. A click opens her Island Story. `/timeline` is unchanged.

# Sunset light and night trees · December 22, 2026

Branch `cursor/atlas-sunset-night-trees-33dd`, from main at `45e28bb`. Not merged and not deployed. Notes and before and after pictures are in `docs/pull-requests/atlas-sunset-night-trees/`.

- **Sunset.** The computed sunset was flat and brown: almost no direct light, and water and haze taking the storm replay's mauve horizon. The rig now keeps a warm sun and a shadow through sunset, and holds the atlas's own haze, backdrop and water until dusk. Midday is still the fixed-sun light.
- **Night trees.** Oak leaf cards speckled at night. After dark the map draws the plain crowns instead, which have no cut-out edges. Daylight close-ups still draw the leaves.
- Vehicle, boat and people sizes, the cruise ship, tug and police boat, the phone time panel and `/timeline` are unchanged.

**Checks.** `npm run typecheck` clean. `npm test` 508 of 508. `npm run build` passes. Browser pictures taken at 1440 and 390. `npm run test:e2e` 228 of 231: the three failures are `village-view.spec.ts` looking for header links that now sit in the Explore group, which this branch does not touch. The atlas light, day clock, map life and walk tests passed.

# Nine more researched videos, linked where a visitor already looks · December 22, 2026

Branch `cursor/add-missing-researched-videos-a3e7`, from main at `45e28bb`. Not merged and not deployed. PR #59 already linked the C-17 clips, one Helene surge clip, one 2023 drone clip, the 1948 air show excerpt and the Mirasol tour. This change adds the nine newer videos that research listed and PR #59 left off. Flower of Tampa is still not treated as Davis Islands. Video files are not copied. The `/timeline` feature is unchanged.

- **Storms.** `/storms` keeps Helene’s surge as the Play clip, and now also links the Helene aftermath report, the empty island before Milton, residents a year later, and the second 2023 drone clip.
- **Peter O. Knight.** The airport pin and place record keep the 1948 film, and now link two March 18, 2016 news clips of the fatal crash. Those clips are watch links only. The 2006 house-crash chapter also links the I-Team report.
- **Village and East Davis.** The 2024 history tour, which includes the business district, is on the Village pin and `/stories/east-davis-boulevard`.
- **Origins.** The 2026 Then and Now film is on `/stories/making-the-islands` and the Creation series page, above the timeline appendix.
- **36 Columbia Drive.** The April 2024 FOX 13 visit is on the house dossier and on `/stories/1926-real-estate-bust`.

**Checks (2026-12-22), on the branch.** `npm run typecheck` clean. `npm test` 509 of 509. `npm run build` passes. Linked-video, After 1945, storms, houses and Creation browser journeys passed. Full `npm run test:e2e` with `CHROME_CHANNEL=chrome SOFTWARE_GL=1`: 231 of 234. The three failures are in `village-view.spec.ts`, which still looks for top-level header links named Explore and The Village; the same three fail on main at `45e28bb`.

# Storm replay theatre: intermittent verify failures · December 22, 2026

Branch `cursor/fix-storm-theatre-flakes-d391`, from main at `45e28bb`. Not merged and not deployed. `/timeline` is unchanged.

- **Map life, a held hour fell behind when nothing was in sight.** GitHub `verify (1)` failed `tests/browser/map-life.spec.ts`: after three seconds the movers' clock had advanced one second, not two. The clock takes at most 250 ms a frame, so a hitch does not throw movers forward. With nothing in or near the view the atlas looks again a few times a second, and on a software renderer a look can take longer than that stride. Each look then counted as a quarter of a second, and a chosen hour ran slow. Out of sight the clock now follows the time the look took: nothing was on screen to jump, and what comes into the view is met on time. The stride still holds while anything is in sight. The check still asks for two seconds of clock after three seconds, and lets a look already in flight finish before it reads the canvas, which is written only when a look is drawn. Under four busy threads and software rendering the old check failed 6 of 6; after the change it passed 8 of 8. Alone, with software rendering, it passed 4 of 4, and the map-life file passed 8 of 8.
- **Storm replay, geometry count after a second tour.** GitHub `verify (2)` failed the lifecycle check: 86 geometries after the second tour, 84 after the first. Not a leak. A software frame can jump a long way along a 2.2 s flight, so roof squares near the places in between were never asked for. The next tour's flight landed on a different set of places and uploaded them. One measured tour stopped at 123 after the first pass; Helene's Peak surge on the second pass took it to 125. The replay now marks every close square the camera passed, and the squares the chosen view itself wants, so the first tour uploads them. Choosing a view also marks the canvas moving before the next frame, so a rest check cannot take the previous chapter's stillness for this one. The geometry check is unchanged. Eight measured tours after that each reached 125 on the first pass and stayed there. The lifecycle check itself passed 4 of 4.
- **The hosted homepage, on a second browser run.** Each test server now starts from its own copy of the build, taken before either server answers. The fixture server regenerates the homepage with Resident Stories on. Copying after that, or copying a `.next` a previous run had already regenerated, made the hosted check see `data-voices="none"` instead of `off`. The hosted check passed twice in a row without a rebuild.

**Checks (2026-12-22), on the branch.** `npm run typecheck` clean. `npm test` 509 of 509. `npm run build` succeeds. Software GL, here: `npm run test:e2e -- --shard=1/2` 119 of 119 in 11.0 min; `--shard=2/2` 112 of 112 in 13.2 min. The storm lifecycle check passed 4 of 4 alone.

GitHub `verify` failed now and then on three checks in `tests/browser/storm-theatre.spec.ts`. The causes, measured here:

- **Geometry count after a second tour** (`97` against `93`, `99` against `97`, under load `77` against `74`). Not a leak. Three.js counts a geometry when it is first drawn. The island's roof squares are built when a close view needs them, kept up to sixteen out of view, and let go after that. A diagnostic tour logged the count rising and falling between 95 and 101 at the same overview. The test took its first count as soon as the first tour paused, and its second after 2.5 s at Afternoon calm, so a slow renderer could still be uploading after the first sample. The first count under load was 74, the second 77.
- **Quality governor, expected 4, received 3.** The governor sampled every drawn frame, including a still picture poked to show a new level. Those gaps are idle or software-GL times, not the fed card. After the first feed the picture had climbed; a few slow real frames stepped it down, a step that bought nothing raised the floor, and the second feed could not reach level 4. A simulation of that mix ends at 3 or 2. Isolated, the still picture often draws too few frames for the mix to show, which is why the check passed alone and failed on GitHub.
- **300 s timeout waiting for Play, the slider, or a chapter.** Under load a click resolved the button and then waited for it to be stable. One software frame took 12 s, and chapter clicks took 4 to 13 s, because the replay built every roof square a close view wanted in one frame. A second stall: the tour brings lightning forward and then stills the weather. The flash clock only advanced while the weather ran, so a pause mid-flash froze the glow, and the flash kept asking for frames. After hold was released at the seawall the picture drew for 45 s without resting (frames 26 to 182). The page stopped answering Playwright.

The replay now builds one roof square a frame and keeps drawing until that view's squares are done, keeps those squares rather than letting them go, finishes a flash even if the weather has been stilled, and the governor watches only frames of a running replay. A square built as the camera leaves is shown for two frames so the card uploads it then, not on a later visit. The geometry check counts both times at Afternoon calm, after the camera has arrived, the picture has come to rest, and the count has stood still. The quality check reads the level in the same turn as the feed. The loop check still asks for one draw a display frame; the probe counts a second draw only when it starts as soon as the last one ended, because software GL can reuse a timestamp for a later frame. Every assertion is kept.

Repeated here, software GL: the lifecycle check passed 4 of 4 alone, and the whole storm theatre file passed 3 of 3. On GitHub that check reached the ten storm switches and then hit its 300 s limit, so the limit is 600 s. The checks themselves are unchanged.

The same `verify` job was also failing or being cancelled for three other reasons, all present on main:

- **Map life, 7:25 PM after 30 slider steps from 5:00 PM.** Each arrow is five minutes, so 30 steps are 7:30 PM. The clock's key handler read the minute of the last paint. Keys that arrived before React re-rendered all stepped from the same minute, and steps were lost. On GitHub the chip was still catching up, 7:15 PM then 7:20 PM, and never reached 7:30 PM. The handler steps from the minute the last key chose, and a paint of an earlier minute no longer puts that count back. A later GitHub run spent the test's two minutes on those thirty keys, each waiting behind a software frame. The test now has four minutes. The next GitHub run stopped at 7:10 PM: keys more than 200 ms apart each wrote the address, and an earlier write arriving late cleared the newer time. The clock now keeps the chosen time until the address shows that same minute. The 7:30 PM check is unchanged.
- **Leaving the atlas, no loop seen on return.** The check counted a loop only if its callback ran four times in two seconds. On GitHub a software frame can take most of a second, so a running loop was counted as none. The check still asks for one loop, and now waits long enough for a slow frame to show it.
- **Village view, three tests.** After Explore became a group, `village-view.spec.ts` still looked for top-level Main links named Explore and The Village. Those tests now open the Explore group, as `navigation.spec.ts` already does. `/village` still redirects to the view; PR #70's change of that address is left to that pull request.
- **The job cancelled at 30 minutes** while `npm run test:e2e` was still running. After the combined merges the suite is 231 tests on one worker, and the last main run after #65 was cancelled at the limit. `verify` now runs two Playwright shards, each with the same checks, so the suite finishes inside the limit without dropping coverage.
- **The hosted homepage showed Resident Stories as on.** The two test servers shared one Next cache. A visit to `/` on the fixture server regenerated the homepage with the service on, and the hosted check then saw that copy. Each server now keeps its own copy of the build.

# A race in the panel resize test · December 21, 2026

Branch `claude/fix-panel-resize-race`, from main at `55479ce`. Not merged and not deployed. Only `tests/browser/identity.spec.ts` changed; the panel and its handle are unchanged.

- **The failure.** "The story panel resizes, remembers its width, goes full screen and Esc steps back" failed now and then in a full `npm run test:e2e` run, with "Expected 360, Received 461" after the handle was double-clicked, and passed when its file ran alone.
- **Why.** The handle reports the narrowest width, 360, until a ResizeObserver has measured the panel (`src/components/landmarks/resize.tsx`). The test recorded its starting width as soon as the drawer was shown. On a busy machine the first measurement can come later, so the test recorded 360, while the panel's real width at 1440 pixels is 461. The reset then rightly returned 461.
- **The fix.** The test now waits until the handle reports the panel's measured width, then records it. Every assertion it made is kept.

**Checks (2026-12-21), on the branch.** With every ResizeObserver report delayed by 1.5 s, main's test fails with "Expected 360, Received 461" and the fixed test passes, 5 of 5. `npm run typecheck` clean. `npm test` 308 of 308. `npm run build` passes. `npm run test:e2e` 145 of 146, the resize test passing; the one failure, the storm replay's geometry count after a second tour, is in code this branch does not touch, and its file passed 8 of 8 alone. Browser tests ran on the container's Chromium through a wrapper config that only sets the browser path, the results folder and traces off.

# Linked videos on the C-17 event, the storm page and Peter O. Knight · December 21, 2026

Branch `cursor/link-researched-videos-d128`, from main at `55479ce`. Not merged and not deployed. No new stories. Flower of Tampa (1958) is not presented as Davis Islands. Video files are not copied: every clip stays on YouTube, FOX 13 or Florida Memory.

- **C-17 landing.** The existing story `/stories/an-airport-on-the-bay` is unchanged in its essay. It now points at the map event `c-17-wrong-airport-landing-2012`. Clicking that event on the 3D map opens the record with a Play control for the news report, watch links for the airplane on the ground and the departure, and a link to the story. The story still cites The Aviationist for the departure, and now also shows the same three clips. The YouTube player loads only after Play, so the map panel stays light.
- **Storm page.** After the Helene and Milton gauges, a short “water on camera” section offers Play for the Helene surge clip and links the catalogued FOX 13 fire video and one 2023 drone flood clip. The second 2023 drone clip is left off so the page is not crowded.
- **Peter O. Knight pin.** The landmark drawer links the 1:29 Betty Skelton Day excerpt (July 11, 1948) and the full Florida Memory film.
- **Mirasol pin.** A 2009 promotional tour is linked, because that landmark already exists.

# After 1945 Island Stories · December 21, 2026

Branch `cursor/after-1945-island-stories-dd9c`, from main at `55479ce`. Not merged and not deployed. Nothing under `research/` was edited. Notes are in `docs/pull-requests/after-1945-stories/README.md`.

- Ten readable chapters at `/stories/after-1945`, modeled on Creation and Land Boom: the postwar boom, the golf course subdivision, the Country Club’s later lives, Berkeley Prep in the Biscayne hotel, the Islands Club at the Palmerin, the Venetian Apartments and the second bridge, the Cat Man, the 1975 wrestlers’ crash, the 2006 King Air crash and 2007 rebuild, and the January 2026 Mirasol rezoning denial.
- The 1963 axe death at 51 Albemarle is not included.
- The 1948 Betty Skelton Day film and the 2007 Extreme Makeover news video are linked, not copied. Flower of Tampa is not treated as footage of Davis Islands.
- The stories list, search, sitemap and resident-story links include the series.

Checks: `npm run typecheck` clean. `npm test` 314 of 314. `npm run build` passed. After 1945, Creation and Island Stories browser journeys passed. A full `npm run test:e2e` run was 146 of 150: the four failures were storm-theatre geometry and quality, the East Davis walk at 390, and one viewer fit check. The viewer check passed on a rerun. The storm and walk failures repeated and do not touch these stories. In this environment the county library image host returned 403 to Chrome, so series photographs fall back to their archive links.

# The disappearance of D. P. Davis, with the TampaPix death stories · December 21, 2026

Branch `cursor/dp-davis-tampapix-disappearance-b98d`, from main at `55479ce`. Not merged and not deployed. The existing Island Story `disappearance-of-d-p-davis` (S008) is unchanged in slug and title. No second story was added.

The essay already had the porthole, Lucille Zehring, the captain’s suicide suspicion, Milton’s shorter accident account, the faked-death talk, Sumter Lowry’s $300,000 investigation and the steward at the door, George on the Berengaria, and citations to TampaPix and Rodney Kite-Powell. It now also carries the TampaPix page’s remaining disappearance material, rewritten in the same voice and cited through new catalog claims `clm-8290`–`clm-8305`:

- Voyage companions Alice Smith, Raymond C. Schindler, Gay Young, Le Roy Delaney and George, and the disputed divorce theory of the trip.
- Milton’s fuller retelling: a party, a big open porthole, a storm, and a leg blown out of Lucille’s hands; plus Milton’s claim that Davis meant to divorce his second wife.
- Jerome McLeod’s suicide belief, and the steward who overheard “I can go on living or end it…” and a splash, kept in conflict with Lowry’s steward who had to be told of the fall.
- Kite-Powell’s questions about a party versus two people alone, a man sitting in a large porthole, and a splash heard through a closed door.
- The murder theory and the disputed claim that Davis carried up to $50,000.
- July 1927 letters, the disputed Mack Sennett billing, and Lucille’s August 1927 marriage, kept short.

Disputed accounts stay disputed. Family genealogy from the same TampaPix page was left out. Kite-Powell’s material is attributed as TampaPix presents it, from *In Search of David Paul Davis*.

**Checks (2026-12-21).** `npm run typecheck` clean. `npm test` 308 of 308. `python3 research/tools/validate.py` 0 errors. `npm run build` passes. `npm run test:e2e` with `CHROME_CHANNEL=chrome SOFTWARE_GL=1`: 144 of 146. The two failures are both in `tests/browser/storm-theatre.spec.ts` (geometry count after a second storm tour, and the quality governor settling at level 4). The same two tests fail on main at `55479ce` with the same assertions, so they are not caused by this story change. The stories journeys at 1440, 390 and 320 passed, including the updated disappearance page.

# The Explore group in the header · December 21, 2026

Branch `claude/tender-goldberg-thhxgt`, stacked on `claude/overnight-home-brand-stories` (the homepage and navigation pull request) at `b56c7bc`. The first of four steps that make Explore the place where the island's places and stories meet. Not merged and not deployed. Only the header and its tests changed: nothing under `research/` or `data/`, and no atlas code.

- **Explore is a group, like Stories.** Its button shows three links, each with a line saying how it differs: The 3D map (`/explore`), The Village (`/village`) and Every place, as a list (`/places`). It uses the same disclosure as Stories: one group open at a time, Escape or a press outside closes it, the page you are on is marked `aria-current="page"`, and a page inside a section (a place's record under the list, the Village's records) marks that section. Before scripts load, Explore is a plain link to the 3D map. The phone menu lists the three links under an "Explore" label, as it does the Stories links.
- **The top row is shorter.** Home, Explore, DPD Houses, Values, Branding, Stories, Storms, Archive, About. "The Village" and "Places" moved into the Explore group, so the row no longer has three separate ways into the same places.
- `site-nav.tsx` now has one `NavGroup` for both groups, so they cannot drift apart.

**Checks (2026-12-21), on the branch.** `npm run typecheck` clean; `npm test` 310 of 310; `npm run build` passes; `npm run test:e2e` 177 of 177, with two new tests in `navigation.spec.ts` (the Explore group's links, notes and current marking; Explore as a link without scripts) and the phone and fit tests extended to the Explore group. Browser tests ran on the container's Chromium through a wrapper config that only sets the browser path, the results folder and traces off.

# Homepage, Stories navigation and historical branding · December 21, 2026

Branch `claude/overnight-home-brand-stories`, from main at `55479ce`. Not merged and not deployed. Nothing under `research/` or `data/` was edited; no atlas, renderer, storm, Resident Stories backend, authentication or database code was changed, and no package, font or archival image was added. The plan and audit, the writing review (every changed line against its original) and the design review are in `docs/pull-requests/overnight-home-brand-stories/`, with before and after screenshots.

- **Historical branding and the project's identity.** `/branding` is the *Selling the Dream* exhibition alone, under one heading, with a new section on the rooftop DAVIS ISLANDS sign of the D. P. Davis Properties office (Burgert Brothers, January 14 and 15, 1925, `ast-2202` and `ast-2204`, public domain) and the Davis Islands Garage sign (`ast-0049`) in "The brand in the street". The logos, colours, icons, usage notes and downloads moved to `/about/branding`, "The Project's Visual Identity", which says where each part of the logo comes from and labels it as a historical source, the founder's named influence, a modern interpretation or modern design. A Type section gives the two web typefaces and says neither has a 1920s source. Old `/branding#logos`-style links are forwarded in the browser.
- **Stories.** `/stories` is an overview of both collections; `/stories/island` is the full Island Stories list. The collection switch has a "Stories" step back to the overview and marks the current collection with a tick as well as a fill. The header's Stories button opens the three pages as plain links (Escape, outside click and focus handled; a plain link before scripts load); the phone menu lists all three. Navigation lives in `src/components/site-nav.tsx`.
- **Homepage.** After the unchanged hero: "About the project", then four cards (3D Map, Stories, Property Values, Storms), each one link over the whole card. Resident Stories shows a short note when the service is not configured. The footer has three groups of links and keeps the map credit and the local-only share link.
- **Copy.** Collection names are proper names everywhere they are names; four pages got their own descriptions; the 404 page explains itself. Nothing historical was reworded.
- **Design review.** `/about/branding` no longer overflows a 320 px phone, and homepage section links stack under their heading on small phones. On a story page the open Stories group marks the collection the story belongs to. An axe-core scan (run from outside the project, nothing installed in it) found three problems from main on the reworked pages, now fixed: the Iconic Places photo credits (4.05:1, now 6.54:1), the name of the "See all 24" link, and the archive filter counts on `/branding` (3.6:1, now 5.5:1). Contrast of every new colour pair, focus rings, layout shift and console output were checked; see `design-review.md`.

What is honest to say about it:

- The rooftop sign used is the best match for the brief's description among three catalogued photographs of it; which print Sebastian meant is an open question in the pull request, as is the public line naming him as the source of that influence.
- `/about` still says "5 places" while the Places directory lists over a hundred. Flagged, not changed.
- Photographs from archive.org, Digital Commonwealth and USF Digital Commons cannot be fetched here, and the county library's image server refuses headless Chrome, so some pictures in the screenshots show the site's own fallback panel.
- The two browser test servers serve one build and share Next's on-disk route cache (`.next/server/route-cache`). A page the fixture server regenerates is then what the hosted server serves until the next build, so the hosted "Resident Stories off" checks depend on running after a fresh build, in file order. This was already true of the homepage check; `stories-overview.spec.ts` says so where it matters.

**Checks (2026-12-21).** On `main` at `55479ce` first: `npm run typecheck` clean, `npm test` 308 of 308, `npm run build` passes, `npm run test:e2e` 146 of 146. On the branch at `99070ed`: `npm run typecheck` clean; `npm test` 310 of 310, 2 of them new (no Island Story slug may be the name of a fixed page under `/stories`; the two new signs are cleared pictures with their library credit); `npm run build` passes; `npm run test:e2e` 174 of 175, with 29 new tests in `home.spec.ts`, `navigation.spec.ts`, `stories-overview.spec.ts`, `visual-identity.spec.ts` and `branding.spec.ts`. Browser tests ran on Playwright's Chromium in the container (no graphics card), through a wrapper config that only sets the browser path, the results folder and traces off, each run on a fresh build. Three full runs on the branch: 173, 174 and 174 of 175. My own `stories-overview.spec.ts:41` failed in the first (it assumed nothing was published in the shared test store) and was rewritten to accept either state. `storm-theatre.spec.ts:293` failed in the first and third: the second tour's three.js geometry count came out 2 and 4 above the first. It passed in `main`'s one run and 5 of 5 times alone on the branch; the branch changes no storm code, and the count includes objects that appear only at some moments, so whether the first tour drew them depends on the frame rate of software rendering. Intermittent, cause not proven. `identity.spec.ts:61` failed once (it read the panel's width before the default was applied) and passed 5 of 5 alone; that file is untouched. axe-core 4 (WCAG 2.2 A and AA rules, run from a scratch folder) on the changed pages and both menus: three problems from `main` fixed, two left (the hero's Coliseum pin, kept as the brief asks, and the fallback plate's words inside a picture link whose image fails). No horizontal overflow at 320, 390, 768, 1024, 1440 and 1920 on the changed pages; layout shift under 0.07; no hydration warnings or script errors.

### Not done, and why

- **The four questions for the owner** (which rooftop photograph, the founder line, the letter-height comparison, the About page counts) are in the pull request, not decided here.
- **No screen reader, physical phone, Safari or Firefox testing.** None is available in this container. Keyboard paths, names, roles and focus were tested in Chromium.
- **The storm replay test** above was left as it is: storm code and its tests are outside this brief.
- **The header shift from the account area**, and the hero pin's accessible name, are from `main` and outside this brief.
- **Merging with pull request 54** will need the Interwar card moved to `src/app/stories/island/page.tsx` and a small conflict in `header.tsx` resolved; see the pull request.

# The Village as a view of Explore · December 21, 2026

Branch `claude/explore-village-view`, stacked on `claude/explore-stories-layer` (Island Stories on Explore) at `3c2f579`. This is the fourth of four steps that make Explore the place where the island's places and stories meet. Not merged and not deployed. Nothing under `research/` or `data/` was edited, and no building, business, year or record was added.

- **One map.** The Village is now a view of Explore, at `/explore?view=village`. It is the same map with the same camera, so going in and out does not reload the page or the scene. The sidebar becomes the Village's own: its buildings north to south, the business search, the walk and each building's record. "The whole island" at its top goes back to the island in the year shown, with the island's switches.
- **The address.** `/village` redirects to the view and passes its query through, so `/village?building=bld-0005`, `?walk=` with `m=`, and `?year=` all still open where they did. The redirect is temporary (307), so the owner can still make `/village` the view's own address again. `/village/records` is unchanged. Every link in the site's pages that pointed at `/village` now points at the view through one helper, `villageHref` in `src/content/village.ts`. The header's link is still `/village` and goes through the redirect, since #56 replaces this header. The sitemap drops `/village`, since it is no longer a page of its own.
- **Three ways in.** The header's "The Village" (marked current while the view is open). A chip on the island map, "The Village · East Davis, building by building", shown from 1925 on while the map is close over East Davis (zoom 3 or closer, with the centre of the map within 420 m of the Village), and never on the island-wide view or in the walk. And the Village landmark's "Every Village building and business" link. On the island map, a click on a Village storefront also opens the view on that building's record.
- **What stays on the map.** The landmarks, events and Island Stories around East Davis stay drawn in the view, so the church and the East Davis story's book stay where the reader saw them. The Village landmark's own pin is not drawn in the view, since the view is that landmark. A landmark, event or story opened from the view opens in the island sidebar, and Back returns to the view. The small place dots are not drawn in the view: the Village's businesses are its buildings' records there, and a dot for each would count them twice.
- **The year.** The view keeps its own dock, 1925 to today, with the Village's dated marks. A year is kept going in from 1925 on; from an earlier year the view opens today, and an address with a year before 1925 opens today too.
- **No Future.** The Village's Future period is gone. It showed today's buildings and a note that no planned development for the Village is on record. The owner chose to drop it on 21 December 2026. The dock now has Past and Present.
- **The tab title** reads "The Village · The Davis Islands Project" while the view is open, as `/village` did.

**Checks (2026-12-21), on the branch.** `npm run typecheck` clean. `npm test` 333 of 333, with 2 new in `tests/village-view.test.ts` (the link helper, and the redirect rule is temporary and the only one for `/village`). `npm run build` passes. `tests/browser/village-view.spec.ts` (7 new, at 1440 and 390 pixels) passes: the redirect keeps its query, the title and header, the chip close over East Davis and not island-wide, in and out without a reload, Back, the year kept from 1925 and no chip in 1921, the landmark link, the chip clear of the phone's timeline, a landmark and an event opened from the view, and a storefront click on the island. The time dock, journey, building, landmark, street and resident voices tests were updated for the view's address and the dropped Future; `npm run test:e2e` 172 of 174; the two failures (the business card gallery's image timeout, and the panel resize test reading its width before the panel is measured) are timing, and both files passed alone. Browser tests ran on the container's Chromium through a wrapper config that only sets the browser path, the results folder and traces off.

# Island Stories on Explore · December 21, 2026

Branch `claude/explore-stories-layer`, stacked on `claude/explore-place-list` (one place list) at `ffaf527`. This is the third of four steps that make Explore the place where the island's places and stories meet. Not merged and not deployed. Nothing under `research/` or `data/` was edited, and no story, place, year or quote was added: every pin stands at a point the landmark and event records already give.

- **One table.** `src/content/story-places.ts` says where each of the 13 Island Stories is set on the map. Six are pinned, each at one place the map already draws: Roy Jenkins Pool, Peter O. Knight Airport, the storefronts of East Davis, the Coliseum, Tampa General Hospital (the hurricane story) and the F-4C crash. Seven are not, each with its reason in the table: the making of the islands, the first sale, the 1926 bust, the two hotel sites, D. P. Davis lost at sea, Helen Wainwright's swim and the park sold by the lot. The owner chose the Coliseum and the hospital, and chose not to pin the bust or the two hotel sites, on 21 December 2026. A unit test fails if a story is in neither list, or in both.
- **Pins.** A pinned story is a small open book beside the pin of its place, in the years that pin is drawn, never before. The F-4C story has no pin before 1966 and the airport story none before the airport. The scene stands the book up and to the left of its place's pin, as it stands an event beside a landmark. Its title shows when it is pointed at, focused or open. It follows the list's category and search with its place.
- **On a phone** the books give way to a small mark on the place's own pin, whose accessible name says "Island Story:" and the title, and whose record lists the story.
- **A card.** A book opens the story in a card over the map (`/explore?story=<slug>`): its title, topic and year, its deck, "Read the story" to `/stories/<slug>`, and "Where it is set", which opens the place's own record. In a year before its place, the card says when the pin comes.
- **The year.** "About {year}" lists the Island Stories set in that year, by the year the story's own record gives (the making of the islands in 1927, East Davis in 1952) or the year of the event it is pinned at (the F-4C in 1966). A story that is not pinned is reached this way, or from `/stories`.
- **The records.** A landmark's drawer has an "Island Stories" section just under its overview, so on a phone the pin's mark leads straight to it, the panel of a place or event lists its stories, and the place pages on `/places` link them. They all read the one table, which replaces a hard-coded link on the F-4C page and the two fields stories used before (`place`, `eventPlace`). The Coliseum fire and the C-17 landing name the Coliseum and airport stories, and the Bay Isle building names the East Davis story, without a second pin.
- **Story pages.** "See it on the map" on the Coliseum and hospital stories now opens the story's pin and card (`/explore?story=<slug>`); before, it opened the island with nothing selected. The pool, airport and East Davis stories still open their place record, and the crash story its event record, which have the photographs; the pool and airport links now say "See it on the map" in place of "Explore the island today".
- **A switch.** "Island Stories" sits in On the map under More places and is kept in the address as `stories=0`.
- **A fix.** Each switch in On the map is a hidden checkbox under a drawn track. The checkbox was placed against the whole map rather than its row, so it did not scroll with the sidebar, and at 1440 by 900 it made the page 131 px taller than the window, which let the page scroll under the map. It now sits in its row, and the track passes a press to it. A mouse, a finger and the keyboard all still toggle it.
- **Helen Wainwright** was not drawn on that branch. She waited for the map's moving life (#55), and then appears in the 1926 view only.

**Checks (2026-12-21), on the branch.** `npm run typecheck` clean. `npm test` 331 of 331, with 5 new in `tests/story-places.test.ts` (every story in one list once, every place a story names exists, the owner's choices, the records that name a story, the stories of a year). `npm run build` passes. `tests/browser/story-layer.spec.ts` (9 new, at 1440 and 390 pixels) passes, as do the layer, place, journey, landmark, event and drawer tests it touches; the full `npm run test:e2e` result is in the pull request. Browser tests ran on the container's Chromium through a wrapper config that only sets the browser path, the results folder and traces off.

# One place list on Explore · December 21, 2026

Branch `claude/explore-place-list`, stacked on `claude/zen-tesla-6ubp00` (the shared record drawer) at `0daa06f`. This is the second of four steps that make Explore the place where the island's places and stories meet. Not merged and not deployed. Nothing under `research/` or `data/` was edited, and no record was published that was not already published on `/places`.

- **One list.** The list beside the 3D map is now the same directory as `/places`. It has the 24 landmarks, the 4 events and the 92 other places, with the same categories (Parks & green space through Businesses, Events, Lost places) and the same search. A landmark answers the categories of the directory rows that describe it: the yacht club is both Water and Clubs, and the Village is Businesses. "Lost places" keeps the three demolished landmarks; the yacht club's plan that was never built does not make the club lost. The search reads a landmark's own names and its rows' other names too, so "Davis Islands Swimming Pool" finds Roy Jenkins Pool. A category with no places is not offered.
- **More places.** Below the landmarks and events, the other places are split three ways. First come those on the map in the year shown, then those that are not, each with its reason ("From 2017", "Lost by 1979", "Lost", "Not known to stand today", "Its years are not on the timeline yet", "Water on the 1921 map"). The 17 with no sourced position are folded under their own heading, each a link to its page on `/places`. A row opens the place on the map in the year shown if it is on that map. Otherwise it opens in a year it is: the last mapped year a lost place stood, or its first year.
- **Small dots, only when close.** Each of those places with a point is a small green dot, one to a point, with a number where several share it. The dots are drawn only from the zoom at which every landmark is labelled, so the island-wide view stays clear. A place that is open, pointed at in the list, or found by a search shows at any distance. A dot opens its place; a numbered dot lists its places, closing any open record, and on a phone it unfolds the list. That narrows the list only: the map keeps every pin and dot. A dot at a landmark's own point (the swim school at the pool) stands just beside the pin, as events do, so both can be pointed at.
- **A switch.** "More places" sits in On the map under Events, says how many places are on the map and at how many points, and is kept in the address as `places=0`.
- **The years.** `compile-gazetteer.mjs` now gives each place `year_start` and `year_end` where research gives a plain year, and refuses one that ends before it begins. A place is drawn from its first year up to, but not including, its last. A place standing today with no first year is drawn today only. A lost place, or one not known to stand today, is drawn only when both years are known. `compile-geography.mjs` tests each place's point against every dated outline, as it does for landmarks and events, and a place is never drawn where the land of its year is water.
- **A fix.** A place from the directory that is not one of the site's own now opens in a past year it stood. Before, `/explore?place=cadillac-apartments&year=1950`, and the "See it on the 3D map" links on `/places` for lost places, opened nothing.

**Checks (2026-12-21), on the branch.** `npm run typecheck` clean. `npm test` 326 of 326, with 9 new in `tests/place-layer.test.ts` (the year rule, water, the dots, every row once, the year a row opens in, landmark categories and search, a chosen point). `npm run build` passes. The browser tests in `tests/browser/place-layer.spec.ts` (6, at 1440 and 390 pixels) and the updated landmark, journey and event tests pass; the full `npm run test:e2e` result is in the pull request. Browser tests ran on the container's Chromium through a wrapper config that only sets the browser path, the results folder and traces off.

# One record drawer for every record on the map · December 20, 2026

Branch `claude/zen-tesla-6ubp00`, from main at `55479ce`. Not merged and not deployed. Nothing under `research/` or `data/` was edited, and no record was published that was not already published: the drawers show what the catalogs already allowed, laid out one way. Pictures of each acceptance record, at 1440 and 390 pixels, are in `docs/pull-requests/record-drawers/`.

**The audit.** Four drawers had grown apart. `Panel` (places, events, map footprints) led with a "What the record shows" list and put an event's one-line description where its record should be. `StoryDrawer` (the 24 landmarks) had the full-screen view, the resize handle and a "Copy link" pill. `HouseDrawer` was a small card with its own bar. `BuildingStory` (the 18 Village buildings) had a third bar, a Share pill at the bottom, source chips on every line and a fourth way of listing sources. Sources were shown three ways (pills, chips, plain lists), photographs four ways, and only the landmarks could be read full screen. The F-4C crash showed one sentence although the catalog holds 8 claims about it, a dispute and 3 open-licensed Gandy photographs, which were hard-coded on its story page only.

**One drawer** (`src/components/record/`). Every record now has the same bar (back to the list, previous and next where there are neighbours, copy link as an icon with a shown and announced copied state, expand, close), the same header (kind, title, date · place, status), then its photographs, a cited overview of one or two paragraphs, View full record, its own modules, related records, and Sources & references folded at the foot. What differs is which modules a record uses: a dispute block, facts, a timeline, the Village's business cards, a house's tier.

- **Two states.** Compact beside the map (a bottom sheet on a phone). Full over the map, a reading column with wider photographs. On `/explore` and `/village` the full state is `view=full` in the address and an entry in the history: the browser's Back closes it, Forward opens it, a copied link opens it. Back to map, the collapse icon and Esc close it without adding to the history. The camera, the year, the selection, the filters and the list are never touched; the compact record comes back scrolled where it was, with focus on the control that opened the full one. The full record opens at its top with focus on its title.
- **Citations.** Superscript note numbers, a run of three or more as a range ("1–4"), each named for screen readers ("Sources 1 to 4"). A source is numbered once per record, at its first citation. A number opens the folded list at its note, highlights and focuses it, and offers Back to the text. Each note gives the title, author or institution, date, link, identifier, note and, for a photograph, its rights.
- **Photographs.** Reviewed photographs the site may show lead, historical before modern, and open in the site's one viewer, which now has a strip of thumbnails for sets of three or more. Street View is offered after them, never instead. Photographs held by an archive that does not allow copies (Old Tampa Photos) are cards that say whose they are, why they are not shown and where to see them; nothing is fetched from them. A record with nothing to show draws nothing: no empty frame.
- **Events.** `compile-old-tampa-photos.mjs` now writes `event_media`: catalog assets with an open licence (CC BY-NC 3.0 so far), tied to their event through claims that share a source. It fails if any other asset is not in copyright or link only, or if any is marked as copied into the repository. `event-records.ts` gathers an event's published claims (overview order follows the Island Story for the F-4C), its disputes and photographs. The F-4C drawer leads with the three Gandy photographs, tells what happened and the damage, cited and marked Unverified, keeps the disputed accounts side by side in the full record, and links Old Tampa Photos' copy. Its story page reads the same list.
- **Places and footprints.** "What the record shows" is gone: its statements are the overview, cited, with the gaps and cautions kept. Footprints keep their measurements and map notes behind a labelled disclosure.
- **Landmarks.** The map actions sit under the header as secondary buttons; the intro is cited; the rest of the story is in the full record; nearby events and landmarks are related records in the same drawer.
- **Houses.** Tier and status in the header, the summary cited, conflicting evidence kept as disputes, Read house dossier as the one primary link.
- **The Village.** The building's name is the title and its address and year built the line under it. Archival photographs lead (the chosen main photograph today; in an earlier year the latest taken by then, never a later one called a view of that year), Street View follows. Who is in the building now, every business by decade with its period readable at a glance and its evidence label, and the gaps ("They may have been occupied", "A gap is not a vacancy") are as they were. Source chips became note numbers; each card's notes and dated records stay behind its disclosure. The building's history and the photograph timeline fold in the compact record and open in the full one; how the map draws the building in the year shown stays visible. On a phone the Village page still scrolls as one under the map, so its bar keeps All buildings instead of the sheet handle.

What is honest to say about it:

- **Landmark stories are cited as a whole.** Research's story files list their sources per story, not per paragraph, so a landmark's intro carries all of its story's note numbers. Mapping paragraphs to sources is research work that has not been done; the note under the list says so.
- **Images were not seen loading here.** This machine's network refuses the library, USF and the brand hosts, so screenshots show the drawers' "Photograph unavailable here" fallback and the browser tests use stand-in pictures. Every image address is the one the catalogs already used.
- **Village restricted aerials stay text rows** in the photograph timeline, as ADR-9201 has them, rather than cards: their reuse terms are pending, which is not the same as an archive refusing copies.

**Checks (2026-12-20).** `npm run typecheck` clean. `npm test` 317 of 317, 9 of them new in `tests/record-drawer.test.ts` (sources numbered once in reading order, citation runs and their screen-reader names, dates at the record's precision, the same bar, header and numbered sources on every record, no empty frame, link-only photographs as links never images, event photographs open-licensed and never copied, and the F-4C as a full event record whose drawer leads with its photographs and keeps the dispute); the photograph guard in `tests/landmarks.test.ts` also caught a screenshot named after a landmark, which was renamed. `npm run build` passes. `npm run test:e2e` with `SOFTWARE_GL=1` on the preinstalled Chromium: the last full run was 150 of 152. One failure was a new assertion of mine that looked for a note number while the source list was still folded; the test now opens it first. The other was `buildings.spec.ts` "a photograph on a business card opens the gallery", which timed out waiting for the viewer's image under the full run's load; it passed in the run before and alone afterwards. `record-drawer.spec.ts` and `buildings.spec.ts` then passed 15 of 15. `tests/browser/record-drawer.spec.ts` has 6 new journeys covering every acceptance record at 1440 and 390 pixels: the F-4C crash (order of the drawer, citations, gallery and strip, full record with the browser's Back and Forward), keyboard only (Enter, Esc closes the viewer, then the full record, with the map state kept), Bank OZK, a D.P. Davis house and the Coliseum, a record with no photograph and one with many sources, and the phone sheet with a swipe in the viewer.

### Not done, and why

- **The values dossier** (the parcel drawer) and the standalone `/places`, `/houses` and `/stories` pages keep their layouts. They are pages, not map drawers, and their URLs are unchanged.
- **Previous and next** are offered only where records have an order: the Village street. Landmarks, events and houses have no agreed sequence; nearby records are listed instead.
- **The Village shared-wall notes** in "On the map" keep their source links, because each names the dated evidence for one wall, and the Village browser tests check those links open the source.

# After the Boom stories, 1927-1945 · December 20, 2026

Branch `cursor/interwar-1927-1945-story-pack-3bb1`. Not merged and not deployed.

- Five readable chapters at `/stories/interwar-1927-1945`, modeled on the Creation series: Finished on Paper, A Hospital on the Park, Bridge, Golf, and the Pool, The Downtown Airport, and The Island in Wartime.
- The stories list, search, sitemap, resident-story links, and the pool, airport, hospital, bridge, and golf place pages point to the series. The hospital and airport place pages, and their landmark drawers, say the opening bed count and the airport opening year are still unsettled.
- Public-domain library photographs are shown from their repositories. Link-only items stay links. The two unconfirmed video leads are not shown as footage of Davis Islands.
- Still unsettled: hospital dedication day, bed count, cost and bond; airport opening year; when the airlines left; the 1928 bridge year reprint; and any surviving 1927-1945 film.

# Interwar research pack, 1927-1945 · December 20, 2026

Branch `cursor/interwar-1927-1945-story-pack-3bb1`. Research pack for the series above. Not merged and not deployed.

- Evidence-backed story pack for 1927-1945: Stone & Webster completion, Tampa Municipal Hospital, 1928 bridge and golf course, 1929 pool, WPA airport, and the war years.
- Photos, maps, and video leads are catalogued as links with source, date, and rights. No image or film files were committed.
- Open questions remain on the hospital dedication day, airport opening year, and any surviving 1927-1945 film.

# The atlas: cruise ships, the harbour and an escort · December 21, 2026

Branch `fable/atlas-map-life`, still stacked on `fable/atlas-time-of-day` at `5d32388`, still not merged and not deployed. The owner asked: "Add cruise ships", and set where they go: "Cruise ships and other big ships go only in Sparkman Channel and the main ship channel east of Harbour Island. Never put a big ship in Seddon Channel." Having seen the first ship close up, they asked for "a modest pass, not a full rebuild of the model", and for a tug and a police boat "travelling with the ship". This entry covers both, the four commits pushed to the preview earlier today (`06a75d7` to `89f8125`) and the ship and escort after them. The account, with where and when to look, is the section "Cruise ships and the harbour" at the top of `docs/pull-requests/atlas-map-life/README.md`; the reasoning is the last two entries of `DECISIONS.md`; the derived data is G09 in `DATA_SOURCES.md` and `data/port/README.md`. Nothing under `research/` was edited.

- **The harbour beyond the island is drawn,** flat, from two NOAA charts (US5TPAHI and US5TPAGI, downloaded 2026-12-21): Harbour Island, the mainland, Hookers Point, the dredged channel by its charted names and 22 lit marks. The downloads stay out of Git; `scripts/port/build.py` derives `data/port/port.json` and `scripts/compile-port.mjs` writes the ignored `public/port.json`.
- **Ships sail in the charted channel and nowhere else.** Cruise ships come up Cut D and Sparkman Channel in the early morning, are turned in the basin at its head, lie in Ybor Channel or on the turning channel through the day and sail between 3:10 and 3:50 PM. A freighter, a tanker and a barge with her tug come and go at Hookers Point on their own hours. The tests fail if any hull, at any size it is drawn, is over Seddon Channel, its basin, Garrison Channel or land, and no two ships are under way in the cut at once going opposite ways.
- **A modest pass on the cruise ship:** a rounded raked bow, a dark band at the waterline, separate windows and balcony rails on five decks, stepped deck fronts, eight lifeboats a side on davits, a bridge with a band of glass, an oval funnel raked aft, the pool, and a white wake and V while she moves. No line's name or livery.
- **Her escort.** The small dark boat the owner saw was the first version's harbour tug; it was reshaped as a stubby brick-red tug with a fender band and a raised wheelhouse. A police boat is new: white, a blue band, a light bar that flashes blue and red after dark, no force's name. Alongside her in the harbour, the tug forward and the police boat aft; out in the cut, the tug 150 m ahead of her bow and the police boat 150 m astern, on her track, so that both show from the whole-island view. They appear only with her.
- **From far off, ships are drawn larger in the cut and never in the harbour:** a cruise ship up to 1.5 times her size, her tug and police boat until each is 12 pixels long, at most four and nine times their size.
- **The island's boats and aircraft give way to the port.** The boats' lane is brought in where the far shores or the ships' line come near; boats bound north leave by Seddon and Garrison Channels; landings on runway 22 touch down 520 m further along, so that they cross the ship channel above the tallest funnel.
- **The day's rhythm** has cruise arrivals, cruise departures and port traffic applied, each a plausible assumption, with their tests and the research note's rows. **The About page** says the ships are illustrative and the far shores and channel are drawn from NOAA's charts and are not for navigation.

**Measured (software rendering, full level, three builds in a rotating order, three passes: the base, the last push `89f8125` and this code).** A fresh frame of the whole island at 12:30 PM and 3:48 PM: at 1440 by 900 this code measured 7.0% and 3.7% faster than the base and 2.8% and 1.7% faster than the last push; at phone size 3.4% slower than the base and level with the last push at 12:30 PM, and **12.0% slower than the base and 11.2% slower than the last push at 3:48 PM, with the ship under way, in all three passes.** Seven more passes of that cell, the last push and this code alternating, did not repeat it (median 166.7 ms against 171.6; this code the slower in two of seven), and two runs of one build half a minute apart differed by 14 ms. I read it as this machine's noise, with moderate confidence. Draw calls 102, +4 on the base, none added by the ship or the escort (the far shores added one). Triangles 913,789, +8,937 on the last push and +72,721 on the base. Memory 91.5 MB, +1.1 MB on the last push and +8.7 on the base. Script in a fresh frame 2.6 to 4.2 ms, against 2.0 to 3.4 for the base. A frame while things move was not measured again.

What is honest to say about it:

- **The far shores are the chart's, not OpenStreetMap's.** Every connection to the Overpass service was reset. NOAA says the shoreline may be more than twenty years old. No building, quay or terminal is drawn on them.
- **No sailing list, port schedule or escort rule was read.** The hours, the calls per day, the six berths, the line a ship keeps to, the turns, the speeds and where the escort keeps are the atlas's own.
- **From far off the ships are out of proportion,** the police boat nine times its size. In the harbour nothing is enlarged, so at phone size a ship alongside is about 26 pixels long.
- **The escort's move round her bow and stern is quick for a tug,** up to 7.1 m a second for a minute or two.
- **Runway 22's displaced landing is mine.** The airport's real thresholds were not read.
- **Motion was still not seen running smoothly:** no graphics card here.

**Checks (2026-12-21, on `f6aa40c`, the last commit of code).** `npm run typecheck` clean. `npm test` 465 of 465 (457 before the ships). `npm run build` succeeds. `npm run test:e2e` with `CHROME_CHANNEL=chrome SOFTWARE_GL=1`: 160 of 160 in 12.3 minutes, the photograph test and the storm replay test included. `python research/tools/validate.py`: 0 errors, 0 warnings. `research/` is byte for byte the base's. The counts of `requestAnimationFrame`, `setInterval` and `setTimeout` in `src` are still the base's (16, 2, 36). No test was skipped, loosened or edited to pass.

### Not done, and why

- **OpenStreetMap's coastline** for the far shores: the Overpass service could not be reached. The chart's land is used instead.
- **Buildings, quays and terminals on the far shores.** Not asked for, and no rights-cleared source was fetched.
- **A fuller graphics pass on the ship and the atlas.** Left for later, as the owner asked.
- **The Gasparilla invasion's route (stretch).** The channel is now drawn, but no route or date was read.
- **A look on a real graphics card and a real phone.** Not available here.

# The atlas: map life, busier and easier to see · December 21, 2026

Branch `fable/atlas-map-life`, still stacked on `fable/atlas-time-of-day` at `5d32388`, still not merged and not deployed. The owner looked at the preview and wrote: "I don't see cruise ships, planes or helicopters. It should be busier, with more cars and more going on around the island. Make the planes at Peter O. Knight easy to see. There should always be Cessnas taking off and flying loops. Helicopters should land on the Tampa General building and take off again, and they should also do sunset tours from the airport." This entry is what was done about it. The account, with where and when to look, is section 0 of `docs/pull-requests/atlas-map-life/README.md`; the reasoning is the last eight entries of `DECISIONS.md`; the derived data is M02, M08, M09, M10 and the new M13 in `DATA_SOURCES.md`, with open questions R28 and R29. Nothing under `research/` was edited.

- **From far off, what moves is drawn larger than life.** A car is at least 8.5 pixels long, a boat 13, an aircraft or helicopter in the air 27, and each is its true size once the view is close enough. Before, nothing was drawn above three times its size.
- **An aircraft is always in the circuit.** A circuit every 160 seconds at every hour, night included, and arrivals, departures and more circuits between them by day. One runway is in use for a whole day. A landing follows a take-off by 24 seconds and turns off at the first taxiway. Aircraft taxi out from one stand and home to another, keeping right of the taxiway's line, and no longer pass through each other.
- **A helicopter lands on Tampa General every few minutes:** a place every six minutes, 85 in 100 filled by day and 35 at night, standing two to three minutes.
- **Helicopter tours toward sunset,** a new pattern in `src/atlas/day-rhythm.ts` with its row in `docs/3d-atlas-animation-research.md` and its tests: a yellow helicopter lifts from the middle of an apron at the airport, flies once round the island over the water and lands, from 100 minutes before the computed sunset to 30 after it.
- **About four times the cars, about twice the people, and boats passing all day.** On a December Monday about 90 cars on the move at 12:30 PM and 260 at 5:30 PM, against 23 and 57. Nights stay quiet, as the owner's description of the day has them.
- **A fault fixed on the way:** two walkers on one route shared whichever walking speed was asked for first, so the same time did not always give the same island. The pace is now part of the route's name.
- **The About page** now says in plain words that aircraft and helicopters are drawn far more often than they fly, that the tours lift from an apron because the atlas holds no helipad at the airport, and that from far off everything that moves is drawn larger than life.

**Measured (software rendering, full level, base and branch alternately, three passes).** A fresh frame of the whole island is 5.0% and 7.0% slower than the base at 1440 by 900 (12:30 PM and 5:25 PM) and 6.2% and 7.3% slower at phone size; the branch was the slower in all twelve passes. The Village is within 3%. Draw calls +3, as before. Triangles +55,646 where they were +35,500. Memory +6.7 MB where it was +4.3. Script in a fresh frame +0.7 ms at midday and +1.1 ms at the evening peak. While things move, map life costs 3 to 7% at 1440 by 900 and 10 to 12% at phone size (one window each). After the page opens the picture takes 0.4 to 1.0 seconds longer to stop changing, as it did in the first version.

What is honest to say about it:

- **Every budget in the plan is now exceeded but the draw calls,** and each overrun grew with this update: triangles by 85%, memory by more than double, script at the evening peak. I did not cut movers to get back under, because the owner asked for more of them. That was decided without a real graphics card to check it on.
- **Things are far too big from far off.** At the whole-island view a car is drawn about 45 m long and an aircraft about 140 m. The brief's "without appearing disproportionately large from above" is not met at far zooms.
- **The airport and the hospital are far busier than the real ones,** and circuits are flown all night. No count of either was read (R29).
- **Nothing about the tours was read:** no operator, pad, route or timetable (R28).
- **Two aircraft can be on the runway at once** on runways 22 and 18, well apart. For about ten minutes round 4 AM on a day the runway changes, nothing flies.
- **With four times the cars, two pass through each other at a junction more often.** There is still no give-way.
- **Motion was still not seen running smoothly:** no graphics card here.

**Checks (2026-12-21, on the final code).** `npm run typecheck` clean. `npm test` 457 of 457 (base 407). `npm run build` succeeds. `python research/tools/validate.py`: 0 errors, 0 warnings. `research/` is byte for byte the base's. The counts of `requestAnimationFrame`, `setInterval` and `setTimeout` in `src` are still the base's (16, 2, 36). `npm run test:e2e` with `CHROME_CHANNEL=chrome SOFTWARE_GL=1`, three full runs that day: 158 of 160 on the update one phrase of the About page short of final (the photograph test, on a host the network refuses, and `storm-theatre.spec.ts:293`, 99 against 95); then on the final build **146 of 160, and fifteen minutes later 160 of 160.** The run of 146 failed ten tests of the home page that need its scripts to have started, with `production.spec.ts:54`, `viewer.spec.ts:93`, the photograph test and the storm test. Six of the ten were run alone five minutes later and passed, and the next full run passed everything. That run began seconds after a preview server left running through the rebuild was stopped, and the home page imports nothing this branch touches, but the mechanism was not found and it could not be made to happen again. No test was skipped, loosened or edited.

### Not done, and why

- **Cruise ships.** Still not drawn and not started. They sail down Sparkman Channel and the ship channel east of the island, past Harbour Island and the port, and the atlas draws only Davis Islands: no far shore, no channel line. A ship drawn without them would be in the wrong water, and the day's rhythm rules out a big ship in Seddon Channel. It needs new derived geography that this machine could not fetch, a ship model and a wider default view. Asked of the owner in the pull request.
- **A frame while things move at phone size, on a real phone.** Not available here.
- **The motion frames of the bridges, the Village and the marina** were not taken again; they show the first version's numbers.

# The atlas: map life · December 20, 2026

Branch `fable/atlas-map-life`, stacked on `fable/atlas-time-of-day` at `5d32388`. Not merged and not deployed. No building, lot, business or past-year data was added or changed, and nothing under `research/` was edited. The write-up, the measurements and the pictures are in `docs/pull-requests/atlas-map-life/README.md`; the plan is beside it; the reasoning is in `DECISIONS.md` and the derived data in `DATA_SOURCES.md` (M01 to M12).

- **Things move on today's island, as an illustration.** Cars over the bridges and about the island, golf carts on island streets only, walkers, joggers, dog walkers and cyclists, boats that leave their berths and come home, boats passing, a water taxi, a race fleet in the brief's windows, light aircraft at Peter O. Knight, and an occasional helicopter on Tampa General's roof. How many follows `src/atlas/day-rhythm.ts`. None of it is a count, a log or a schedule, and nothing is drawn for an earlier year.
- **The Village has its own.** People on its two pavements and cars standing in its marked spaces, laid on the street model's measured ground and numbered by the Village's hours (`src/atlas/life/village.ts`).
- **One loop.** No `requestAnimationFrame`, interval or timer was added. Movers keep the atlas's one loop drawing through the water's existing timer and stop under the water's rules: reduced motion, a hidden page, a canvas out of sight, the lowest level, two slow frames. With nothing that moves in or near the view, the view is looked at five times a second.
- **A pure function of one time** (`src/atlas/paths.ts`, `src/atlas/life/`): where anything is depends only on the movers' time and fixed seeds, so the same time gives the same island. Live, that time is the atlas's. Held, it is the held time plus up to 30 minutes of play, then it starts again.
- **Three draws** for everything: one mesh of slots for the solids, one of flattened boxes for the shadows, one of additive quads for the lights. Nothing is allocated in a frame and nothing lights or shadows the scene.
- **One switch,** "Map life", on the sunrise line of the open clock, kept in the address as `life=0`. The notice beside the clock and the About page say the movement is illustrative.

**Measured (software rendering, full level, both sizes, base and branch alternately).** A fresh frame: 31 of 40 cells within 5%, 7 slower by more than 5%, 2 faster. At phone size 11 of the 16 map cells are slower by 2 to 8%. Measured again after the Village work, the whole island at 12:30 PM at 1440 by 900 is 7.8% slower at the median of eight passes. Draw calls +1 to +3. Triangles +31,300 at night and +35,500 by day; memory on the card +4.0 to +4.3 MB. A moving frame is 2 to 6% slower at 1440 by 900 and up to 15% slower for the whole island at phone size.

What is honest to say about it:

- Every number is software rendering on a machine with no graphics card, and motion was judged from frame sequences at a few frames a second. Nothing was seen moving smoothly.
- Triangles and memory are over the plan's own budget (30,000 and 3 MB).
- With map life on, a dry view with nothing moving in it is drawn five times a second. The base drew it only when the reader moved the map.
- No give-way at junctions; cars pass through slower carts; taxiing aircraft can pass through each other. A parked car fades in and out where it stands.
- At the whole-island view only boats and aircraft read as moving. The Village's moving traffic is about one car in the block at a time.
- One-way streets, the lane round the island, the race course, the taxi's line, the circuits and the helicopter's approaches are the atlas's own, not surveyed or charted. Harbour Island is not drawn.
- The facts the brief gives (the Davis Boulevard count, Sec. 14-55, the water taxi's hours, the race calendar, the airport's hours and circuit sides) were not read at their sources from this machine (R21, R23 to R27).

**Checks (2026-12-20).** `npm run typecheck` clean. `npm test` 455 of 455 (base 407). `npm run build` succeeds. `npm run test:e2e` with `CHROME_CHANNEL=chrome SOFTWARE_GL=1`: 158 of 160 on the final code (base 152 of 152); an earlier run of this branch gave 158 of 159. `buildings.spec.ts:168` failed in both of this branch's full runs on a photograph host the network refuses, and fails the same way alone on the base build. `storm-theatre.spec.ts:293` failed in the final full run (99 geometries against 95) and passed in the earlier one; alone it failed two runs in three on the base build and two in three on this branch, and nothing in the replay imports map life. Neither test was edited. `python research/tools/validate.py`: 0 errors, 0 warnings. `research/` is byte for byte the base's.

### Not done, and why

- **Construction crews.** Allowed only at a lot the scene marks as cleared or rebuilding; it marks none.
- **Commercial shipping and the Gasparilla invasion's route (stretch).** The far shores and the charted channels are not in the atlas and could not be fetched from this machine.
- **Life in earlier years (stretch).** No dated record of what moved, where.
- **Movers on the walk.** The models are made to be seen from above.
- **Give-way, following distance, cars seen to park, pavements outside the Village.** Each is a follow-up in the README.
- **A look on a real graphics card and a real phone.** Not available here.
- **The storm replay's geometry test.** Investigated, found to fail on the unmodified base at the same rate, and left unchanged; suggested as a task of its own.

# The atlas: time of day · December 20, 2026

Branch `fable/atlas-time-of-day`, stacked on `fable/atlas-fidelity`. Not merged and not deployed. No building, lot, business or past-year data was added or changed. The write-up, the day and night figures and the pictures are in `docs/pull-requests/atlas-time-of-day/README.md`; the reasoning is in `DECISIONS.md`.

- **One clock and one loop** (`src/atlas/clock.ts`, `src/atlas/loop.ts`). Today's map opens at the real time in Tampa and is drawn again once a minute. `?at=2026-12-19T21:00` holds a time; `?at=fixed` gives the fixed sun the atlas had, which is what every picture and measurement of the fidelity work asks for.
- **The control** (`DayClock` in `src/atlas/island-time.tsx`): a chip that opens to a slider in five-minute steps, sunrise and sunset for the date, six quick times, a day stepper within twelve months, and "Now". Buttons and a range input, 44 px, announced in words, text only without WebGL, absent in a past year.
- **The light** follows `sunAt()` through the fidelity rig: day values unchanged while the sun is 24 degrees up or more, warmer and weaker below, a night brighter than night so the map still reads. Shadows are drawn again when the sun has moved 0.2 degrees and not at all once it casts nothing.
- **Night.** Three surveyed lamps glow (the lanterns and the cobra head; no other lamp is mapped). Modelled panes light by a fixed order. Houses and small blocks have no modelled windows, so the wall shader draws lit ones on plain walls after dark, by rule. A few cabins and the moored boats' masthead lamps are lit. All of it is dressing and the note by the control and on `/about` says so.
- **The day's rhythm and the events are data and pure functions** (`src/atlas/day-rhythm.ts`, `src/atlas/calendar.ts`) with tests. They are applied only to what was already drawn: lit windows, and the boats at their docks, which are in their berths or away. **No traffic system was built**: map life has not landed, and nothing moves along a street, a channel or a flight path.
- **A change of time rebuilds nothing.** Light values, three shader numbers, one shared colour for lettering, one number on the lamp mesh; a boat that leaves or returns has its corners rewritten in the buffer it already has.

**Measured (software rendering, full level, both sizes).** Under the fixed sun this branch draws what the fidelity branch draws: same draw calls and triangles, frame times within 3%. Night costs less than day at every bookmark, 15 to 37% of the frame and 23 to 45 draw calls, because the shadow pass is not drawn. No full-screen pass was added. Script on the page grew 14,770 bytes gzipped (1.3%).

What is honest to say about it:

- Every number is software rendering. Nothing was measured on a graphics card, and a night pan was not measured.
- A moving sun takes more into the shadow pass at some hours than `main` drew: up to 13 draw calls (marina, 12:30 PM in December). In the map views that costs no measurable time. On the walk a low morning sun costs 11% of the frame on a desktop and 17% on a phone against the fixed sun, level with `main` or under it.
- **On a phone the open panel covers about half the map**, pins and names with it, until it is closed. The brief says it must not. Closed, it covers none of them. Not fixed here.
- The three events' dates and hours are the brief's. Their sources could not be reached from this machine, so they are not verified by this work.
- At the computed sunset the picture is flat and brown: the rig lets almost no direct light through with the sun on the horizon. Half an hour earlier it is warm with long shadows. The "Sunset" quick time goes to the computed sunset.
- At night the leaf cards' edges show as a pale speckle on every crown, and the whole island is a dark shape with readable pins: the weakest of the night pictures.
- Weekday and weekend differ only at the docks.

**Checks (2026-12-20).** `npm run typecheck` clean. `npm test` 407 of 407. `npm run build` succeeds. `npm run test:e2e` with `SOFTWARE_GL=1`: 150 of 152, then 151 of 152 on a second run (`main` 146 of 146). `storm-theatre.spec.ts:293` failed in both full runs (geometry count 95 then 99); it passes alone, with its file and under load, and `main` fails it alone when the machine is loaded. The first count is taken after four seconds of play and depends on how far a slow renderer gets. Listed as this work's failure, not edited. `buildings.spec.ts:168` failed once on a photograph host the network refuses, and fails the same way on `main`.

### Not done, and why

- **Traffic, people, boats under way, aircraft.** Out of scope until map life lands.
- **The phone panel docked under the map.** A change to where the panel is rendered; left for its own change.
- **Moonlight, reflections of lights in the water, navigation lights.** Optional or dependent on movers.
- **Tampa General's own window habit.** Its panes share one mesh and one shader value with the rest.
- **Yacht club racing.** The club's calendar was not available.
- **Events read again at their sources.** The pages cannot be reached from this machine.

# The atlas: a step up in fidelity inside a measured budget · December 20, 2026

Branch `fable/atlas-fidelity`, from main at `55479ce`. Not merged and not deployed. No past-year data, no building, lot or business was added or changed, and nothing under `research/` or `data/` was edited. The before and after tables, the pictures and what each thing cost are in `docs/pull-requests/atlas-fidelity/README.md`; the plan and the baseline are in `docs/atlas-fidelity-plan.md`; the reasoning is in `DECISIONS.md` from "The light is worked out from a sun" to "Boats are lofted, and still record nothing".

- **Measured first.** `scripts/profile-atlas.mjs` and `scripts/atlas-bookmarks.mjs` draw six fixed views (whole island, Village close-up, walk on East Davis, marina, a residential street, 1952) at 1440 by 900 and 390 by 844 and record the frame's time on the card, the pan, the longest script, draw calls, triangles, programs, textures, memory and the first frame. A frame's time went on trees, the shadow pass and water shaded where it could not be seen, so those were made cheaper before anything was added.
- **One light rig** (`src/atlas/light.ts`): every light value is a function of a sun, and the fixed sun gives the constants the atlas had. Highlights are eased by a shoulder that leaves every survey colour where it was (`src/atlas/tone.ts`).
- **One ladder of quality** (`src/atlas/quality.ts`) in place of three separate fallbacks, moved by a governor that reads what frames cost. `?atlaslevel=0` to `3` holds a level for measuring.
- **Hitches.** The surveyed street is made ready while the page is idle; the per-frame copy of every front is gone; the island's roofs are built one square a frame. While the map moves the shadow map is kept until the view leaves it.
- **Surfaces** (`src/atlas/surface.ts`): grain, broad patches, courses down a pitched roof, shade at a wall's foot, glass that mirrors the sky. A screen effect that records nothing; no roof is drawn as tile.
- **Trees.** A crown is a solid heart under a shell of leaf cards, 362 triangles an oak where it was 1,048, each with its own lean and lobes. The one named Canary Island date palm has its own form at its lidar size.
- **Village fronts** audited against the survey (`docs/pull-requests/atlas-fidelity/fronts-audit.md`). 220 East's patio cover is one dark sloped awning with no posts; 218 has its valance; 304's frames follow the survey.
- **Boats** are lofted hulls in a fine and a plain form in one mesh. Still scene dressing.
- **Lettering** is a distance from each letter's edge (`src/atlas/street/letters.ts`): sharp at any size, about a tenth of the memory.
- **Contact shade** from the band at a building's foot, the shader's shade toward the ground and the sun's own shadow. No new full-screen pass.
- **The first picture is drawn plain.** The surfaces, the leaves and the walk's corner shading are added in the frame after it, so their shaders are not compiled in front of it.

**Measured (software rendering, base and branch back to back, both sizes).** Frame time on the card as shipped to a machine with no card: whole island 220 to 209 ms, Village close-up 355 to 203, walk 375 to 161, marina 174 to 149, residential street 233 to 157, 1952 117 to 111 (1440 by 900; the phone size falls 31 to 65%). Held at the full level: Village 447 to 370, walk 837 to 761, marina 197 to 184, residential 296 to 247, 1952 126 to 106, whole island the same within noise (221 against 215 over three alternations). Draw calls are never higher (Village 98 to 97, walk 140 to 137). Triangles at the Village 2.19 million to 1.31 million. The pan's longest script at the marina 96 to 30 ms. The first picture is no later, after the surfaces were moved out of it. Script sent +1.0% gzipped. No new full-screen pass.

What is honest to say about it:

- Every number is software rendering (SwiftShader). Nothing was measured on a graphics card.
- The pan's longest script is longer in a few views where it had almost none (whole island on a phone 4 to 26 ms, 1952 8 to 29), all under 50 ms. Card memory at the full level is 6 to 9 MB higher away from the Village.
- On the walk the leaf cards streak overhead, the smallest signs across the street are a little lighter, and flat roofs and the road surface are close to unchanged.
- This branch broke the storm replay's "do not grow" test (roofs built a square a call, tree forms sent to the card late) and then fixed it; the base build passes that test.

**Checks (2026-12-20).** `npm run typecheck` clean. `npm test` 356 of 356. `npm run build` succeeds. `npm run test:e2e` with `SOFTWARE_GL=1`: 146 of 147 before the storm replay fix, the one failure being the test above; it passes alone after the fix, as does the kept-picture test. The full suite on the final code was run on the time-of-day branch, which contains this one.

### Not done, and why

- **No graphics card.** Every figure is software rendering. What a card does with the grain, the leaf cards and the shadow map is unverified, and the level each kind of card starts at is a guess until it is measured. The README gives the steps.
- **A kept picture of the still scene** was not built: its saving cannot be measured on a machine that never moves the water. First thing to try on a card.
- **Lidar crowns and roof plant beyond the Village** need the island-wide lidar import, staged and reviewed outside the public site. The tiles cannot be fetched from this machine.
- **Roof coverings, colour from the air, worn paving, rounded kerbs, manholes** have no source in the repository and were not invented.
- **On the walk, crowns overhead streak**: the leaf cards are cut for the map's height. Open.
- **Storefront conflicts at 211 to 213 and 215** stand in the record, and the shot list in the README says what would settle them.

# The storm replay: the freeze found and fixed, adaptive quality, and a stormier picture · December 20, 2026

Branch `claude/storm-performance`, from main at `c89c54f`. Not merged and not deployed. Nothing under `research/`, `data/` or `src/atlas/` was edited, and the record the replay reads is unchanged. The full measurements, the ranked suspects and the steps for measuring on a graphics card are in `docs/pull-requests/storm-performance/README.md`, with before and after pictures beside it.

- **Why it froze.** Not memory, not a lost context: the replay's drawing loop forked. `frame()` cleared its animation-frame handle on entry, so `poke()` called from inside a frame (by sheet lightning, and by the old quality fallback's `resize()`) asked the browser for a second loop, and every later frame of a flash doubled them. Measured with the new probe at Helene's peak: 1, then 8, 16, 32, 64 draws per display frame, frame gaps of 1.5 to 12.4 s, then no answer; a trace shows the page's main thread waiting on the GPU in single commits of 0.7, 1.2, 2.3 … 187 and 377 seconds. Lightning needs nine seconds of heavy rain in play, so at 1× it struck at Helene's height and at 4× in Milton, never in the calm hours. Fixed with `storm-loop.ts`, one loop that a poke can only extend; tested with a simulated display.
- **Why it lagged.** On a weak card the frame is the card's: at Helene's peak the bay and the water over the land are 55% of it, the sky 10%, the town 22%, the rain lines nothing. The old scene asked every card for MSAA, a pixel ratio of 1.6 and full detail, redrew the sun's shadow map nearly every daytime frame, and its fallback took about 95 slow frames to act, could only go down, and forked when it did. The page's JavaScript was 1.2 to 1.5 ms a frame throughout.
- **Quality that adapts** (`storm-quality.ts`). Five levels (pixel ratio, shadow map, share of rain streaks, cloud and water detail); the start level and MSAA from the card's kind; a governor that steps down after about 0.7 s of slow frames, tries a level up after 4 s of fast ones, undoes a step up that proves too slow and leaves that level alone twice as long each time, and undoes a step down that buys nothing. Shadows are no longer switched at dusk and dawn (which rebuilt every lit shader) and are redrawn at most ten times a second. On this machine, software-rendered: Helene's peak 404 → 192 ms a frame after this step and 205 ms with Phase 3's picture; Milton's low 224 → 149 and 162 ms; Helene at 4× in 63 s instead of 100 s.
- **Context and lifecycle.** A lost WebGL context is asked back and the picture redrawn when the browser returns it; after 5 s the reader gets "Try the 3D replay again" on a fresh canvas instead of a dead picture. The WebGL check now lets its own context go (the old page held two), and the scene lets its context go on leaving the page. Geometry, texture and heap stay flat across three replays and ten storm switches.
- **Readings off the render path.** The clock, readings, scrubber and captions read a small store; only they re-render as the replay plays, not the whole theatre and its table of every chapter (React time an update 1.54 → 0.52 ms, worst 9.3 → 2.3 ms). The live readings, their tags and the table are as they were.
- **No garbage a frame.** Colours, vectors, the buoys and the shadow key are made once; the sky's colours fill a reused set (identical over 1,350 cases); the record's times are parsed once (`snapshot()` 44 → 17 µs). Small, as measured.
- **The picture (Phase 3), inside a budget of +10% frame time at Helene's peak and Milton's low on the overview camera, no new draw calls and no new textures:** rain as thin streaks stretched along their fall, slanting in the wind, coming in sheets that drift with it, lit by lightning and by lamps still burning, and still as strong as the best track's rain on the whole; cloud bands across the bearing to the storm; lightning that lights the thick of the cloud toward the strike instead of the whole sky; rain shafts toward the horizon; trees and palms leaning and swaying with the modelled wind; silty, moving water over the streets; spray at the seawall in a gale; a wet bay bottom at Milton's low. Measured +7% and +8% at the budget's two points; the close seawall view is +12%. Cut for cost: foam streaks over the open bay and a second noise read in the rain shafts.
- **Measuring.** `?stormdebug=1` adds an overlay and `window.__stormStats()` (frame time, JS time, the card's time where Chrome allows it, heap, draw calls, geometries and textures, level, glow and shadow redraws, uploads, React time, lost contexts, draws per display frame); `&stormlevel=N` and `&stormaa=0|1` hold a level or antialiasing. `scripts/profile-storm-replay.mjs` drives a production build through steady moments, held lightning, full replays at 4× and storm switches with Chrome traces; `scripts/storm-screenshots.mjs` takes the pictures. Neither is a test, and nothing of it is on without the flag.

What is honest to say about it:

- Every number was measured on software rendering (SwiftShader). Frames ran 2.5 to 8 a second here; a graphics card will be much faster, and MSAA, shadows and pixel ratio weigh differently there. The relative figures carry over; the absolute ones do not.
- The kind of crash a reader saw on a real card is inferred, not observed: here the page's main thread froze waiting on the GPU and no process died in 13 minutes. On a card the same runaway can end as "Page Unresponsive", a GPU process reset or a killed tab.
- Water depth over land, the hospital's dry ring, Milton's dry island, the sun, the outage curve and the storm's distance come from the record exactly as before. Rain, cloud, lightning, spray, silt and the plants' sway are drawn from the best track and the modelled wind; none suggests a measurement, and the key says they are not radar.

**Checks (2026-12-20).** `npm run typecheck` clean. `npm test` 308 of 308, 6 of them new in `tests/storm-theatre.test.ts` (the loop under a simulated display, a still replay coming to rest, the governor stepping down within about a second, stepping up without flapping, undoing a step that buys nothing and ignoring pauses, and the start level for each kind of card). `npm run build` passes. `npm run test:e2e` with `SOFTWARE_GL=1` on the installed Chrome (`CHROME_CHANNEL=chrome`: Playwright's pinned build is not installed on this machine): 146 of 146, with 2 new tests in `tests/browser/storm-theatre.spec.ts`: both storms' chapters with lightning brought forward and some play, twice, then ten storm switches, must draw once a display frame, never lose the context, keep geometry and texture counts and the heap within 8 MB, keep one live context, stop drawing when scrolled away and let the context go when the page is left; and the governor, fed frame times through the measurements page, must climb, back off a level that is too much, and step down again. The first full run was 145 of 146: that lifecycle test then counted contexts by their loss events, which a long run can miss for a canvas already let go; it now asks each context whether it is lost, and passed alone and in the second full run. The buildings gallery test that failed in earlier records passed in both runs. Before and after measurements were made on separate production builds of each commit, in both rendering modes.

### Not done, and why

- **No graphics card.** Frame rates on real hardware, the GPU-timer readings in the overlay, and the starting level chosen for each kind of card are unverified. The README beside the pictures gives the exact steps and the overlay address for a reading on the owner's machine.
- **MSAA cannot change while the replay runs.** It belongs to the WebGL context; it is chosen once from the card's kind. Turning it off later would mean a new context and rebuilding the scene.
- **Shadow cost on a card** was not measurable here (shadows are off at the software level and at night), only how often the map is redrawn.
- **The lamp glow** is still worked out in JavaScript: measured at about 0.5% of the main thread, it was not worth the risk of changing its look.
- **Colour grading and a darker blackout** were not attempted: both need a full-screen pass or a change to every material, and the night is drawn lighter than a real blackout on purpose so the water can be read.
- **Process memory** of the GPU and renderer processes could not be sampled with this machine's Chrome wrapper; memory was judged from the settled JS heap and three.js's geometry and texture counts.
- **The sound** was not heard (no audio output here); thunder still follows each flash, now that flashes no longer multiply the frames.

# The atlas sidebar, events as a layer, and lots between readings · December 19, 2026

Branch `claude/practical-ramanujan-3nvlp5`, from main at `8104bd4`. Nothing under `research/` was edited. Not merged and not deployed.

- **Why 1952 was empty and today full.** Lots were drawn only in the 8 calendar years photographed (1938, 1939, 1957, 1965, 1976, 1982, 1984, 1995) and buildings only for today, so every other year after 1938 was bare land: the map said nothing stood there in 1952, when the 1951 directory counted over 445 homes and the 1957 photograph shows 1,311 lots built. Today's buildings are still not drawn in the past (48% of the lots built in 1957 now hold a building the County dates later). Instead, between two readings the earlier one is drawn and labelled, and the lots the next one first shows built are hatched gold, "built by 1957, year not known"; after 1995 the last reading is carried to 2025. Before November 1938 nothing is drawn and the switch says why. The year panel gives both counts. See the 2026-12-19 decision that supersedes "Lots are shown only in the year they were photographed".
- **City-directory counts.** 1931 to 1961, labelled Unverified with their claims and sources, in the year panel until the 1965 reading. Never mixed with the lot counts.
- **Sidebar.** One list, "On the map": Landmarks, Events, Built lots (Buildings today), D.P. Davis and Davis-era houses, Today's coastline. Each is a switch with its count for the year and, while on, its key; one that cannot be used in a year says why in place of its switch, and a category or search in Places marks Landmarks and Events "Filtered". Under it, two tabs: Places (search and categories, Events among them) and About the year (the year's record). On a phone the switches are followed by the year's record, and places open from the pill over the map. The houses layer is an overlay now: it keeps the landmarks, events and lots, follows the main timeline (its own year bar is gone) and does not move the camera.
- **Events.** Their own switch (`events=0`), an Events chip and search in the directory, rows with a diamond. Pointing at a diamond names it and it stays a diamond (it used to turn into a square with no name). An event opens from its own year (it opened only today before, so clicking a pin in 1971 did nothing). An event recorded at a landmark's spot stands 26 px beside it on screen, so the Coliseum fire can be clicked under the lost Coliseum. Event pins are checked against the land of every year.

What is honest to say about it:

- A year between readings shows the earlier reading, not that year. Of the 286 lots built in 1938-39, 26 are read empty and 37 unclear in 1957, so 1952 can show a few lots as built that were cleared before 1957. The label says which photograph the lots are from.
- The gold lots are "built by" the next reading. Which of the 1,090 stood in 1952 is not known, and none is counted for 1952.
- The directory counts are a secondary tabulation of listed addresses, not a census of buildings.

Typecheck and the production build passed. 289 application tests passed, 5 of them new or rewritten: in `tests/historical-atlas.test.ts` the lot span of every kind of year (none before November 1938, a reading, between two, after 1995), the kept and gained counts recomputed from the published file, and the directory counts' claims and sources; in `tests/old-tampa-photos.test.ts` an event's record from its own year, every event pin on land in every year it is shown, and the Events filter, search and wording. All 136 browser journeys passed in one run on the final build. `historical-atlas.spec.ts` now drives the switches in the sidebar and the About tab, and checks 1952 (1938-39 lots with 1,090 marked for 1957), 2005 (carried) and 1934 (none, with the reason); `old-tampa-photos.spec.ts` has two new journeys: the hover name and the diamond's turn, and the Events chip (pins and rows, the Filtered badges, no movement under the pointer, an event opened in 1971 and a pin clicked in 1969). They ran against the container's Chromium through a wrapper config, as before. An axe-core scan (WCAG 2.1 A and AA) of `/explore` in six states at 1440 x 900 and 390 x 844 found one new problem, the chip counts at 4.2:1, fixed to 5.5:1, and one older one, noted in AUDIT.md. `git diff origin/main -- research` is empty. Screenshots, with before and after for 1952 and for the event hover, are in `docs/pull-requests/explore-sidebar/`. Merged with main at `d7c3dce` (Resident Stories phase 2): the Resident Stories pill sits with the category chips and has its count at full strength (4.96:1, its terracotta at 0.8 would be 3.45:1). On the merged tree 302 application tests passed and 143 of 144 journeys; the other, `viewer.spec.ts` click-to-zoom, read the zoom mid-animation (2.42 for 2.5) and passed three times on its own. It does not touch the atlas.

# Resident Stories, phase 2: stories beside the record · December 19, 2026

Branch `claude/resident-stories-island-links`, from main at `2102184` (after pull request 47, phase 1). Nothing under `research/` or `data/` was edited; they were read only to resolve record ids. No resident story, name, quote or photograph was invented: the site still ships with none, and every story in the tests and screenshots is marked as a test.

- **One set of pieces.** `ResidentMemoriesSection` (server) shows a record's published stories, a one-line invitation when there are none, and nothing at all when the service is off or does not answer. `MemoriesPanel` (client) does the same inside the map drawers. Both use the phase 1 `ResidentStoryCard`, now with a compact row, and the phase 1 `ContextualSharePrompt`, now with an inline form.
- **Where stories appear.** Place pages (`/places/[slug]`), every storm on `/storms` (accounts per storm, all loaded with the page so switching storms can never show another storm's accounts, and `?event=evt-1223` opens on that storm), the twelve Island Stories and the creation series chapters, the Explore landmark drawer (with a ring on pins that have stories, a "Resident Stories" filter and a count in the directory), the Village building story, the homepage ("The island, in their own words"), site search (its own "Resident stories" group; the bundled group is now "Island Stories"), the sitemap, and `/stories/residents?about=type:id` for "all stories about this".
- **Linking that holds.** A story links to a record by any id it has carried (a gazetteer id, a P-id, a research id) and is stored under its current id (`src/resident-stories/entity-refs.ts`). The 17 Village buildings and 59 Village businesses with no directory entry can now be chosen by their research ids, the directory's new events link as events, and Island Stories and chapters can be linked from the editor. A building and the businesses that occupied it stay separate: a story about a shop is filed under the shop, and a landmark never shows stories about a business that once used its building.
- **Writing from context.** "Share your story" links carry `place`, `building`, `business`, `event` or `story` and a `from` path. Only real records are carried, unknown ones are named on the page, `from` is checked like a sign-in redirect, and the cleaned context survives sign-in and onboarding. The editor offers "Back to the page you came from".
- **Back to the research.** A resident story's page ends with "The history behind this memory": the Island Stories and chapters it is linked to, and the essays about places it is linked to. Article JSON-LD, Open Graph and Twitter tags, with the site image when there is no cover.
- **Editors.** A "Homepage" queue to put featured stories in order, a homepage preview on the review page, the story's position, an Island Stories link picker, and a warning when a story mentions a street address that is not already a public place on the site.
- **Caching.** The historical pages stay static. Story data for them is cached under one tag, cleared by every change the public can see, with a ten-minute fallback (`src/resident-stories/queries.ts`, `http.ts`). The map and Village pages get one link index for all their pins, not a query per pin.
- **Emails.** Optional "We received your story", "Your story is published" and "An editor asked for a change" through Resend, each recorded under a unique key before sending so it goes once. With no key nothing is sent; the fixture writes to a local outbox. Nothing was provisioned.
- **Database.** `supabase/migrations/0002_resident_stories_connected.sql` adds `featured_rank`, the `set_order` audit action and `resident_story_notifications`, closed to every browser role.

What is honest to say about it:

- As in phase 1, the Supabase, R2 and Resend adapters type-check against their documented APIs but were never run against live services. The multi-record filter (`.or()` over `entity_type` and `entity_id`) is the newest untested piece. The row level security for 0002 was checked against a local Postgres 16.
- One place cannot collect stories: the Proposed Yacht Club Section is compiled with a site id instead of its research id `plc-11002`. Logged in `RESEARCH_FEEDBACK.md`.
- Batched reads have ceilings: 200 linked stories for one storms page and 5,000 links for the map index. Past those, counts would run low. Far beyond what the site will see soon, but not unlimited.
- The address check is a pattern (house number, words, street type) and a prompt for the editor, not a filter.
- Emails are sent after the response, best effort. A server stopped mid-send leaves a `pending` row. Failed or stuck emails are sent again only when an editor presses "Send them again" on `/admin`; nothing retries on a timer.
- `?event=` is read after the page loads, so the storm chart shows Helene for a moment first.

Typecheck and 277 application tests passed (12 new in `tests/resident-stories-connected.test.ts`: ids old and new, duplicate and invalid links, directory events, landmark and Village attribution, Island Story links, contextual write links and open-redirect attempts, the address check, published-only batched reads with distinct counts, withdrawal, search, the sitemap, homepage order and who may set it, emails sent once with no story text, and every read reporting "unavailable" with no backend). The migration and row level security check, now with 0002, passed against a local Postgres 16. The production build passed with no Resident Stories variables set, with places, storms, chapters, Explore, the Village, the homepage and the sitemap still static. The full run of 132 Chrome journeys passed, including the 8 new ones in `tests/browser/resident-voices.spec.ts` (a place's invitation through sign-in to the editor, bad links, storm accounts, approval, a refused made-up quote, homepage preview and order, the place, essay, storm and story pages, Village building or business, the homepage strip and search, the phone strip and the map drawer, and withdrawal), and `production.spec.ts` against a host-like server. Checked by eye at 1440 and 390, which found and fixed a card wider than a phone, a chooser wider than a phone, and storm-page heading styles leaking into cards. Screenshots, with test data only, are in `docs/pull-requests/resident-stories-connected/`.

Follow-up the same day, after merging main (the historical atlas, pull request 50, and the Village photo fill, pull request 44) into the branch:

- **Owner sign-off.** The site owner approved the consent wording ("Before you send" in the editor) and `/stories/residents/guidelines`. The "Draft for owner review" note is gone, and the consent version each sent story records is now `rs-consent-2026-12-19` instead of `rs-consent-2026-12-draft`. That is the owner's approval, not a legal review. A writer whose editor was open across the change is told to reload rather than "tick the box".
- **Sending emails again.** When an email to a contributor failed, or has been "sending" for more than 15 minutes, `/admin` says how many and offers "Send them again" (`POST /api/resident-stories/admin/emails`, editors only). Each is rebuilt from the story as it is now and dropped as `skipped` if it is no longer true. At most five tries per email; a compare-and-set on the new `attempts` column means two editors pressing at once send it once. `0002` gains `attempts` and `claimed_at` (it is not applied anywhere yet, so the migration was edited rather than followed by a `0003`).

Typecheck and 297 application tests passed (a new one sends failed, stuck, withdrawn and spent emails again and checks that only the true ones go, once; the stale-consent message has its own check). The row level security check, with a new compare-and-set and five-try check on the notification log, passed against a local Postgres 16. The production build passed, and so did all 142 Chrome journeys. The retry control was also driven once in a browser against the fixture at 390 px, which found that refreshing the page after sending removed the box before its result could be read; the result now stays.

# The island through time: dated land, lot readings and year-aware links · December 19, 2026

Branch `claude/historical-atlas-overnight`, from main at `10cd398`. Nothing under `research/` was edited. One pull request, not merged and not deployed.

- **The land of every year.** `/explore` draws the island of the year chosen, from 1879 to today, from dated records only: research's 1879 and 1921 natural islands, the 1927 plan as a dashed line, the dredging of October 1924 to 1927, inferred land for 1928 to 1941, five USGS quads traced here (1942, 1954, 1969, 1981, 1995) and today's OpenStreetMap coast. A year without a map carries the last one forward and says so; nothing is carried back. Before this branch, every year after 1927 stood on today's coast. See G07 in DATA_SOURCES.md and the 2026-12-19 decisions.
- **One answer for a year.** `src/content/island-state.ts` (`islandState(year)`) gives the land, its status and accuracy, the bridges, the landmarks with the ground under each, the dated claims, the lot reading and the neighbouring records. The map, the year panel and the tests read it.
- **Timeline.** 21 record years in a strip under the map, any year between them on the slider, arrow keys a year at a time and Page Up and Page Down record to record. The panel says what each year is drawn from, its accuracy, its acreage, how many catalogued landmarks stand, and its sources. Compare with today, landmarks and lots are switches kept in the address.
- **Lots.** Research's seven aerial readings of today's 1,986 lots (1938-39 to 1995) are drawn in the years the photographs were taken: built, empty or unclear by confidence, with the count as a range and research's open conflicts beside it. No folio, address or parcel id is published. See G08.
- **Links follow the year.** A lost landmark and the directory open the last mapped year it stood (1954 for the Coliseum, the Venetian and the old clubhouse) instead of a fixed 1926. Events open in their year. The camera no longer jumps when the year changes.
- **Sources.** `/sources#maps-of-the-land` lists each USGS quad with its download link and rights.
- **Audit items.** The island-massing finding is closed (today's island is 1,885 measured buildings); the STOP lettering, fixed on main, now has a test; two accessibility problems found by an axe scan are fixed (contrast of unbuilt landmark rows, pin names); the record strip fits at 1440 px. See the follow-up in AUDIT.md.
- **For research.** RESEARCH_FEEDBACK.md has sixteen requests, the most useful first: a traced 1938-39 shoreline, any dated stage of the fill, the airport fill dates, and the 1931 Sanborn sheets after 1 January 2027. It also notes that `research/manifest.sha256` is stale for 11 files on main.

What is honest to say about it:

- The 1928 to 1941 land is inferred, and the 1924 to 1927 fill is shown as a single "being made" area, not stages. Both are labelled so and both are in R17.
- No building is drawn for any year before the present, apart from the Village records, the landmarks and the lot readings. A lot reading says a lot held a building, not which one.
- Quad accuracy is the map standard for its scale (±15 to 20 m), not a measured residual.
- Screenshots were taken in headless Chromium with SwiftShader. Archive images are blocked in this sandbox, so pictures show their fallbacks.

Typecheck passed. 269 application tests passed, 19 of them new: `tests/temporal-resolution.test.ts` (dates and intervals, land from the first survey, no outline before its dates, each period's land, the dredging and airport years, carried changes, bridges, no landmark on water, the record years), `tests/spatial-geometry.test.ts` (scene origin and axes, WGS84 bounds, closed simple rings and their areas, the natural shore inside later outlines, sources with checksums and rights), `tests/historical-atlas.test.ts` (no folio, address or parcel id in the lot file, counts equal to research's, reading years only, lots on the land of their year, linkable sources), and a STOP lettering test in `tests/dressing.test.ts`. The 10 Python tests and `research/tools/validate.py` (0 errors, 0 warnings) passed, and the production build passed. All 130 browser journeys passed in one run before main was merged in; on the merged tree (main at 2102184, with Resident Stories) 284 application tests and 133 of 134 journeys passed, the other being the Village business-card gallery, which timed out while its image host was refused here and passed twice when run on its own. 10 journeys are new in `tests/browser/historical-atlas.spec.ts` (each record's land, the dredging key, a carried year, the keyboard, the switches in the address, no pin on water, the phone dock, no WebGL, the lot readings, readable unbuilt rows and pin names); `identity.spec.ts` "the story panel resizes" failed once in five separate runs and passed on each rerun. They ran against the container's Chromium through a wrapper config, as before. An axe-core scan (WCAG 2.1 A and AA) of `/explore` in six states, `/sources` and `/places` at 1440 x 900 and 390 x 844 reports no violations. `git diff origin/main -- research` is empty. Screenshots of all 21 record years at both sizes, and main against this branch for 1926, 1952 and 1969, are in `docs/pull-requests/historical-atlas/`.

# Resident Stories, phase 1: accounts, writing, review and publishing · December 19, 2026

Branch `claude/resident-stories-platform`, from main at `f2c70a5` (after pull request 43). Nothing under `research/` was edited. No resident story, name, quote or photograph was invented: the site ships with none, and the only stories and photos anywhere are test data in the browser tests and the screenshots, labelled as such. One pull request, not merged and not deployed. No service was provisioned and no production system was touched.

- **Off until configured.** With no Supabase variables every page builds and renders, `/stories/residents` shows an invitation to be among the first writers, the header shows no account links, and every write and sign-in route answers 503 with a plain message. `/admin` still answers 404 on a host, as `production.spec.ts` requires. A test-only fixture (`RESIDENT_STORIES_FIXTURE=1`) keeps a JSON store and photo folder under `.local/resident-stories/`; it refuses to run on a host, beside Supabase, or outside a test folder or `next dev`.
- **Database.** `supabase/migrations/0001_resident_stories.sql`: profiles, stories, revisions, media, links, suggested places, reports, removal requests and an append-only moderation log, with row level security. The public can read only published stories and the public columns of their photos and links; never emails, last names, drafts, revisions or private originals. Triggers stop anyone but the server from changing a role, a status, a slug once set, or a photo row. `supabase/tests/rls-check.sql` checks each allowed and forbidden case against a disposable Postgres; CI runs it.
- **Accounts.** Passwordless sign-in by emailed link or six-digit code (Supabase), with "Sign in" and "Create account" in the header (an icon menu at 1181 to 1500 px, the nav menu on a phone) and, once signed in, My stories, Write a story, Account settings, Moderation (editors only) and Sign out. Account creation shows the byline live ("Margaret W."), offers a pen name, explains why an account is needed, and returns the person to the page or place they came from. Reading never needs an account.
- **Stories pages.** `/stories` gains an Island Stories / Resident Stories tab bar (the twelve researched stories are unchanged). `/stories/residents` (and `/stories?tab=residents`) has featured stories, recent stories with search and decade, topic and place filters, a photo strip and the empty-state invitation. `/stories/residents/[slug]` labels each story "Resident Story", says it is a personal recollection and not fact-checked, shows the cover, inline photos and a gallery in the site's one `Lightbox` and `ZoomImage`, links related places and events, and has a Report an issue dialog.
- **Writing.** `/stories/write/[id]`: a TipTap editor limited to paragraphs, two heading sizes, bold, italic, links, quotes, lists and the writer's own photos; the server rebuilds the document from a whitelist on every save and pages render it with React elements only. A date chooser that never demands an exact day (stored as an inclusive start, exclusive end and a precision), a searchable place and event picker over real ids with "Suggest a place not listed", topic, family-story flag, autosave after 1.5 s, Save now, a last-saved time, a copy kept on the device with an offer to restore it, a warning before leaving unsaved work, an exact preview using the public page component, and a consent checkbox recorded with its version. Photos go from the browser straight to a private R2 bucket by a short-lived address; the server checks the bytes (JPEG, PNG or WebP by their first bytes, 20 MB, 24 a story), removes EXIF and GPS, and makes previews. Each needs a description before sending. `/account/stories` lists each story with its status and the editor's note.
- **Moderation.** `/admin` (noindex) checks the editor role in the database on every request. Queues: waiting, changes requested, published, reported, suggested places, removal requests. A review page shows the exact public page, the contributor's private details, the photos with their originals, and approve, request changes, decline, take down, put back, feature, homepage quote (accepted only if copied exactly from the published text), links and cover. Every action is logged. Approving copies the stripped photos to the public bucket; taking down or withdrawing deletes those copies. Suggested places never become places by themselves. The local edition's review desk moved from `/admin` to `/admin/local`.
- **Guidelines.** `/stories/residents/guidelines` and the consent wording are marked "Draft for owner review".
- **Setup.** `docs/resident-stories-setup.md` is the checklist: Supabase project, migration, redirect URLs and email templates, granting the editor role in SQL, R2 buckets and CORS, and the Vercel variables. `.env.example` lists them.

What is honest to say about it:

- The Supabase and R2 adapters were written against their documented APIs and type-check, but were never run against a live Supabase project or R2 bucket; none was available or provisioned. The browser tests run the same service rules through the fixture adapter. The first real sign-in, upload and approval should be tried by hand (setup guide, section 5).
- HEIC photos from iPhones are refused with instructions, because `sharp` here cannot read them.
- The rate limits on sign-in and saving are per server instance and in memory; Supabase's own email limits are the real guard.
- Screenshots and browser tests found and fixed, before this commit: toolbar clicks taking focus from the text, Preview wiping the draft, parallel uploads arriving out of order, a cover image stretched by its height attribute, and `/account/stories` being frozen at build time.

Typecheck and 261 application tests passed (15 new: byline, rich-text sanitising against script, attribute and link tricks, upload sniffing, EXIF and GPS removal, dates, the story and revision lifecycle, role and ownership checks, quotes, reports, suggested places, fixture gating and safe redirects). The row level security check passed against a local Postgres 16. The production build passed with no Resident Stories variables set. The 4 new Chrome journeys in `tests/browser/resident-stories.spec.ts` passed (tabs and empty state; write, autosave, photo, preview and send; another account getting 404 for someone's draft and 403 from moderation; an editor approving, the public page hiding private details, a public photo with no EXIF, and the shared lightbox). The full run of 115 Chrome journeys passed, including `community.spec.ts` against the review desk's new address and `production.spec.ts` against a host-like server with no Resident Stories settings. They ran against the container's preinstalled Chromium, linked under the build number this Playwright expects; the config is unchanged for that. Checked by eye at 1440, 768 and 390. Screenshots, with test data only, are in `docs/pull-requests/resident-stories/`.

# Old Tampa Photos index, location associations and Events · December 19, 2026

Branch `cursor/old-tampa-photos-locations-80a9`, from main at `f2c70a5`. One pull request, not merged and not deployed.

- **Index.** All 31 entries on the Old Tampa Photos Davis Islands index are catalogued as link-only records (batch 110xx) and associated with the matching landmark, gazetteer place, Village building or event. Clicking Mirasol, the pharmacy, the tennis club and the other locations shows those entries. Photographs are not copied: each item links to Old Tampa Photos, with credit and All Rights Reserved. Where the landmark already has an HCPLC or Wikimedia photograph, that open archive record is listed beside the link.
- **Mirasol basin.** The 1928 “Boats in the Mirasol Hotel Yacht Basin” entry is under Hotel Mirasol, as asked. Old Tampa Photos argues the basin is Marjorie Park Marina; that second association is kept.
- **Events.** `/places` and the Explore map have an Events category. Every event has a map pin: the 26 May 1966 F-4C crash at 695 Geneva Place, the 25 February 1971 police helicopter crash at Peter O. Knight, the 20 July 2012 C-17 landing at Peter O. Knight, and the 26 January 1967 Coliseum fire. Pins that share a landmark point are offset slightly so the landmark pin stays clickable.
- **F-4C story.** `/stories/f-4c-phantom-crash` tells the crash in original prose, cites the Old Tampa Photos page, and shows three Gandy Collection photographs from USF Digital Commons under CC BY-NC 3.0. No Squarespace image is copied or hotlinked. The newspaper injury report and the co-pilot’s daughter’s later account are both kept.

# Creation & Land Boom, 1924 to 1926: a six-chapter series in /stories · December 19, 2026

Branch `claude/creation-story-series`, from main at `c77bc43`. Nothing under `research/` was edited. One pull request, not merged and not deployed.

- **Where it lives.** A featured card at the top of `/stories` leads to `/stories/creation-1924-1926`, the series index, and six chapters under it: Two Muddy Islands; The Promoter and the Machine; Raising an Island From the Bay; Three Hours on Franklin Street; Stucco, Arches, and a Bridge; One-Third Built, and Gone at Sea. Each page has a sticky progress rail (done, here, ahead, "Chapter n of 6") and previous and next links. The chapters are static (`generateStaticParams`, `dynamicParams = false`) and are in the sitemap. The twelve existing stories are unchanged.
- **Publication boundary.** `scripts/compile-creation.mjs` runs with `npm run catalog`, reads the research catalogs, the claims pack, its README table and `conflicts.md` read-only, and writes `src/content/creation.generated.json` (ignored by Git) from explicit lists: 69 claims, 21 conflicts, 14 photographs and 45 timeline events. It fails the build if an ID is missing or duplicated, or if a pack photograph is not on `upload.wikimedia.org` with a public-domain or Creative Commons licence and a Commons page.
- **Chapters.** `src/content/creation.ts` holds the words, each paragraph, quote, figure and callout carrying the claim, conflict, event and source IDs it rests on. Chapter 3 has the acreage comparison (113.5 and 129.7 natural, about 800 Hurst, 825 Covington, 851.8 the 1927 Young plan, 862.4 OpenStreetMap, 875 unverified) on one 0 to 900 scale, with unverified figures outlined. Chapter 4 has the auction figures ($1,683,582, $32.7 million in 2026 dollars, 20% down); chapter 5 the 64 and 14 permits; chapter 6 Stone & Webster's $2.5 million and $9 million and the one-third built.
- **Myth vs Record.** Five collapsible callouts: the two islands' names (cfl-0001), 875 acres (cfl-0007), the "great Davis Islands auction" (the Davis sales were at fixed prices; the only documented land auction on the islands was the city's in 1954; clm-2203, linking that story), and cfl-9901 and cfl-9902 in chapter 5. Two side-by-side account sets: the Bay Isle question (cfl-0012) and Davis's loss at sea (cfl-9903), the day and the cause each shown as the sources tell them, with no verdict.
- **Sources & Evidence.** Every chapter ends with a drawer listing each claim (evidence class, value, citation, sources), conflict (sides, reason, status), event, source and photograph with its rights. Every ID in the text links to its entry.
- **Photographs.** All open the shared `Lightbox` and `ZoomImage` (whole picture, zoom that follows the mouse, larger file on zoom). The creator, date, repository and licence sit under each picture and in the viewer, with the licence linked. Nothing is copied into `public/`: Commons and HCPLC URLs come from the catalogs, and the branding pages through `itemById`.
- **Master timeline.** 1860 to 1934, 45 events, filterable by era and by evidence, each with its date precision and evidence badge. On the series index and in a drawer on every chapter, opened on that chapter's era.
- **Cleanups.** `src/content/essays.ts` cites `cfl-9903` instead of the standalone `clm-8222` (lines 34 and 96), and `src/content/evidence.ts` gives cfl-9903 its dispute heading and folds clm-8222 into it. AGENTS.md says "forest green".

Departures from the brief, and why:

- The timeline takes evt-0001 to 0032 and evt-1201 to 1203 inside 1860 to 1934, plus evt-7201 and evt-9901 to 9910, which the chapters cite. evt-0028 (1945) is outside the range and left out.
- Where the README table grades an event, that grade is used; otherwise the badge shows the weakest class among its linked claims and is marked with an asterisk, with a note saying so.
- G. F. Young's surveying role and the "Drawdy Corner" name were left out: no claim in the catalog carries them.
- The previews of Commons photographs are the original files, as cataloged. They are heavy on a phone; Commons thumbnails would be lighter but are not in the catalog, so none were invented.

What is honest to say about it:

- Wikimedia refused the sandbox (429) and the other image hosts are blocked here, so the photographs were checked with stand-in drawings, in the tests and in the screenshots. Their URLs, credits and licences are checked against the catalog, not by loading them.
- Every number in the chapter text is checked by a test against the records the passage cites. That proves each number appears in its sources, not that the sentence reads them correctly; the wording was checked by hand.

Typecheck, 246 application tests (12 new, in `tests/creation.test.ts`: chapter order and leads, every ID resolving, claim values and evidence matching the research, every number in a passage found in its cited records, the acreage rows, the five myths and two account sets, photograph URLs, credits and licences, no em dashes or hype words and no sentence over 40 words, the timeline's coverage, order and grades, interval dates, a full render with credits and drawers, and the essays' cfl-9903 group) and the production build passed. The 9 new Chrome journeys in `tests/browser/creation.spec.ts` passed (navigation at 1440, 768 and 390; Myth vs Record by click and Enter; the lightbox's credits, fit, arrows, zoom and Esc; licences in the figure and viewer on a phone; drawer IDs and jumps; timeline filters; reduced motion; chapters readable without JavaScript). The full run of 111 journeys passed 110: the Village business-card gallery timed out once while its image host (static.wixstatic.com) was refused here, and passed when run again on its own; this branch changes no Village code. They ran against the container's Chromium through a wrapper config, as before. Checked by eye at 1440, 768 and 390; no page scrolls sideways. Screenshots, with stand-in pictures, are in `docs/pull-requests/creation-story-series/`.

# Island identity, resizable stories, DPD Houses and the Places directory · December 18, 2026

Branch `claude/island-brand-and-explore`, from main at `b959609`. Nothing under `research/` was edited. One pull request, not merged and not deployed.

- **Identity.** The `island/` set from `davis-islands-website-assets.zip` is in `public/brand/`, unchanged: the SVG and PNG logos, emblem, favicon, app and maskable icons, and the link-preview images (the 16, 32 and 48 px favicon PNGs were left out, as nothing uses them). The `heron/` set was not used. Forest green `#114933` and warm ivory `#F7F3E8` replace `#103f3b` and `#faf8f0` everywhere in `src`, through `--ink` and `--paper` and the few hard-coded copies. The header shows `logo-header.svg` at 56 px tall on a desktop, 52 px at 741 to 1080 and 46 px on a phone; the footer is now forest green with the ivory logo at 72 px. The palm mark in `brand.tsx` and `src/app/icon.svg` is gone. Next's file conventions carry the rest: `favicon.ico`, `icon.svg`, `apple-icon.png`, `opengraph-image.png` and `twitter-image.png` with alt text, `manifest.ts` (theme `#114933`, background `#F7F3E8`, 192, 512 and maskable icons) and a `viewport` theme colour.
- **/branding.** The page opens with the modern identity: the primary logo light and dark, five configurations (primary, single-line, stacked, wordmark, emblem) on both grounds with their downloads, the palette with contrast (9.35 to 1), favicon and device icons with a browser tab at real size, sharing images, Do and Don't, and a table of every file. "Where the lettering comes from" sets two pages already cited on the page (ast-9747, ast-9749, *Suniland*, November 1924 and February 1925) beside the new wordmark and says what was kept, changed and added, and that the wordmark is a modern reconstruction, not a 1920s logo. It says that "Dream Islands Come True" and "Tampa's Own Venice" were not found on any item examined and are not used. Every section carries a "Modern identity" or "Historical sources" badge. The exhibition, *Selling the Dream*, follows unchanged as part two (its title is now an h2), with every chapter, citation and the full archive.
- **Name pills.** A landmark's name pill is part of its pin button: 32 px tall, pointer cursor, hover and focus styles, and it opens the same story. Tab, Enter and Space reach it; the button's accessible name is the landmark's. The open landmark's pill stays on, in forest green, and stays clickable. Label collision boxes grew to match the taller pill.
- **Story panel.** On the explorer (and the homepage drawer) a handle on the panel's edge resizes it between 360 px and 60% of the window. The map reflows once the drag ends, double-click resets, and the width is kept in `localStorage` (`dip:landmark-panel-width`). The handle is a focusable `role="separator"` with `aria-valuenow`; arrows move it 24 px, Home and End go to the limits. "Expand" beside the close button slides the story over the map in 250 ms (instant with reduced motion), with photographs up to 1040 px and text held to 720 px, centred; it becomes "Shrink" and returns to the earlier width. Full screen adds `&view=full`, and Copy link copies it. Esc shrinks, a second Esc closes; X always closes. On a phone the bottom sheet stays, full screen is full height, and there is no handle.
- **DPD Houses.** The nav, h1, title, back links and the map layer's link say "DPD Houses", with "Homes built by D. P. Davis Properties, and Davis-era homes still being verified." under the h1. The address stays `/houses`, and the tier wording is unchanged.
- **Places.** `scripts/compile-gazetteer.mjs` reads `research/datasets/gazetteer/places.json` (or `GAZETTEER_PATH`) at build time and keeps only public fields; when the file is missing it writes an empty list, so the build passes. `src/content/directory.ts` merges it with `records.ts`: an entry for the same research record as a site place (the pool, gaz-005; the airport, gaz-064) is folded into it, and nothing else is deduplicated. `/places` has a sticky search, the eleven README categories as chips with counts (empty ones hidden) and a Present / Lost / All switch, all kept in the address. Rows are grouped by category, A to Z, with the former name, address, years, a Lost or Never built tag, an evidence badge, and a Map link only where there is a landmark, a site record or a sourced point (it opens `/explore` with the place selected). Every row has a page at `/places/[slug]` with the description, years, status, evidence, position and sources; the five site places keep their pages and gain that record. Groups use `content-visibility`, and the search is deferred, so 500 rows stay quick.
- **One photo viewer.** `src/components/gallery/gallery.tsx` is deleted. The sidebars' photographs open `photo-viewer.tsx`, which is the shared `Lightbox` and `ZoomImage` from pull request 39, with the date, title, photographer, credit, licence or rights, the archive page and the original under every picture. The old gallery kept Tab inside itself and the shared `Lightbox` did not, so `Lightbox` now wraps Tab and Shift+Tab round its own controls, for every viewer on the site.

Departures from the brief, and why:

- The phone breakpoint is 740 px, as everywhere else on the site, not 768. At 741 to 900 the explorer keeps its split view, so the handle is offered there too.
- The single-line logo is offered on /branding but not used in the header: at 46 px the primary logo is legible on a phone and the bar has the room.
- The gazetteer reached main with pull request 41 while this was open, and main was merged in. `/places` now lists 117 places. A checkout without `research/datasets/gazetteer/places.json` still builds and lists the five site places, with the empty categories hidden.
- The shared viewer has no thumbnail strip; the old gallery's thumbnails went with it. Arrows, swipe and the count step through.
- AGENTS.md still says "deep teal". It is the owner's working agreement, so it is left for the owner to change.

What is honest to say about it:

- The asset README calls the SVGs "vector reconstructions, not exact archival reproductions"; the page says the same.
- The image hosts are refused here, so archive photographs were checked as their credited fallbacks.
- Drag resizing was tested with a mouse; touch on the handle was not tried on a real tablet.

Typecheck (with and without the gazetteer), 234 application tests (5 new, in `tests/directory.test.ts`, on eight real gazetteer records copied into `tests/fixtures/gazetteer-sample.json`), the 10 Python tests and the production build, with and without the gazetteer, passed. All 102 Chrome journeys passed against the build without the gazetteer (5.9 minutes) and again after main, with the gazetteer, was merged in (5.6 minutes): 4 new in `tests/browser/identity.spec.ts` (the header logo's size, clearance and no sideways scroll at 1440, 1280, 1024, 768 and 390, the icons and manifest; a pill click and Enter opening the story; the handle's keys, limits, stored width and double-click reset, full screen in the address, Esc then Esc, X, and no handle on a phone; the Places chip counts, filters in the address and the empty state, compared with the total read on load so they hold with 5 places or 117), and the gallery, archive, landmark, journey, houses and branding journeys updated for the shared viewer and the new names. They ran against the container's Chromium through a wrapper config, as the project's Playwright version expects another browser build. Checked by eye at 1440, 1280, 1024, 768 and 390 on the home page, /branding, /houses, /places, a place page and /explore, with the drawer resized, expanded and on a phone; no page scrolls sideways at 390. Before and after pictures are in `docs/pull-requests/island-brand-and-explore/`. CI first failed on the archival-picture guard in `tests/branding.test.ts`, which matched "brand" in the identity's PNGs and these pictures; those 30 files are now named in its allowlist and the guard stands for everything else. It then failed on the Places test, which counted rows once straight after Clear filters, during the render in which the list is still empty; the page restores every row, and the test now waits for it.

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

# The Village time dock · December 18, 2026

Branch `claude/village-time-dock`, from main at `fcb8c01`. Pull request open, not merged and not deployed. `research/` was read and not changed.

- **One time dock.** The Past, Present and Future toggle and the year control left the panel for one bar along the bottom of the 3D map, the map's full width, on a translucent ground: the period, the year, a scrubber marked with storms, land sales and building events, and a step either way. One row of 56 px on a desktop; the scale and the tick key rise above it on hover or focus. On a phone it sits on the sheet's edge in two rows, 92 px, with 44 px steps. Left and right step a year anywhere in the dock, Home and End go to 1925 and today, and a polite live region says the year and how many buildings stood once it settles. The year stays in the address (`?year=1960`); today needs none. Moving through time never moves the camera.
- **When a lot appears.** `arrivalOf` in `src/content/village.ts`: the catalog's `existence.start` when set (Bay Isle, April 1926), otherwise the earlier of the county's "actual year built", read from `existence.note`, and the lot's first business in `village-occupancy-timeline.csv` (now compiled onto each building). Where the business is more than two years earlier than the county year (302, 311, 337) the lot shows an earlier building from that year until the county's, as an interpretation. Within two years (232, 304) the county year is taken as imprecise: the building stands from the business year and reads "Built by 1949 (county record says 1950)", so no business shows before its building. The map draws it as a plain low block set inside the lot, never today's outline. `existence()`, the map, the list and the building story all use this one rule.
- **The list follows the year.** Only lots standing in the year are listed and drawn. The header reads "15 buildings in 1960, north to south"; 1925 says "The Village had no buildings yet. The first, the Bay Isle Building, opened in 1926." A row names the business of that year ("In 1960:", or "possibly" when only reported), names the lot by its address before today with "Today: …" under it, and marks a county-only date "Built about 1953 (county record)". Future lists today's buildings and a "Proposed" box, which says that no planned development is on record. Rows fade and fold in and out in 180 ms, and not at all with reduced motion.
- **Rows.** A row is a card whose title button covers it. With no photograph it shows a quiet plate: the street number large and the use small, no repeated name. "View street" is a small text button in the meta line, so the picture is never covered. Photographs keep their date chips, and a new archival `main_photo` in the media index shows on its row with no code change.
- **Map labels.** In the Village only the building selected and the one pointed at are named; hover still links the list and the map both ways.

What is honest to say about it:

- Research holds no earlier-building state for 337. Its earlier building, 1975 to 1981, rests only on a business dated six years before the county year, and is labelled an interpretation.
- No planned or proposed Village development is in research, so the Future box is an honest empty state.
- The image hosts are refused by this session's network, so row photographs were seen as their dated fallbacks.

Typecheck, 203 application tests (4 new for the existence rule, the three earlier buildings, the two-year tolerance, the 1925 empty state and the list wording), 10 Python tests and the production build passed. All 67 Chrome journeys passed (8 new in `tests/browser/time-dock.spec.ts`); in one earlier run the Village business-card gallery timed out waiting for a photograph from thatssotampa.com, which this network refuses. Checked at 1440 by 900 and 390 by 844 in 1925, 1926, 1955, 1975 and today.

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
