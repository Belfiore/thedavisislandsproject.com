# Feature prompt: The Davis Islands Timeline (`/timeline`)

Written 21 December 2026 from the state of `main` at `55479ce`. Part A is the build prompt for Claude Code. Part B is a research brief for Grok to close the gaps Part A depends on. Part C lists the decisions only Seb can make.

To start the build, open Claude Code on this repository and say:

> Read `docs/prompts/island-timeline.md` and do Part A. Do not start Part B.

---

## Part A: Build prompt

Work in `Belfiore/thedavisislandsproject.com`. Pull `origin/main`. Create `claude/island-timeline` from it. Open a pull request when done. Do not merge or deploy. Do not edit anything under `research/`. Read `AGENTS.md` first, then read the Next.js guide in `node_modules/next/dist/docs/` for every API you touch: this Next.js version has breaking changes.

You are the product designer and front-end engineer for this feature. The owner, Seb, wants one page that tells the whole story of Davis Islands from the bay before 1924 to today, top to bottom, in pictures and short plain sentences. It must be the easiest page on the site to use.

### 1. What the feature is

A single vertical timeline at `/timeline`. It shows about 25 main events, each as a large photograph, a date, a big clear title and one or two short sentences. Nothing else is visible by default. A small legend lets the reader add more kinds of events (storms, landmarks, the Village and so on) and take them away again. Every card links to where the site already tells more: the map in that year, the story, the archive record, the storm replay.

What it is not:

- Not a fifth date browser. The site already has the Explore year slider (`src/atlas/island-time.tsx`, `src/content/island-state.ts`), the Village time dock (`src/components/time-dock.tsx`), the DPD Houses timeline (`src/components/houses/timeline.tsx`) and the 1860 to 1934 master timeline in the creation series (`src/components/creation/timeline.tsx`). The new page is the front door that sends readers into those. Reuse their date formatting and evidence labels. Do not invent parallel ones.
- Not a 3D page. No Three.js, no WebGL, nothing from `src/atlas/` that pulls it in.
- Not a place for the homepage illustration (`public/island.webp`). AGENTS.md keeps it separate from the record.
- Not something readers add to. Seb decided this on 21 December 2026: the legend is a filter and nothing more. Build no form, button, API route, table or queue for readers to submit, suggest, edit, vote on or report timeline events. The only resident material on the page is published Resident Stories that already exist, shown read-only as the Neighbors' memories category (section 4).
- Not an encyclopedia. If a reader wants the list of every aerial flight or every permit, they use the legend or follow a link.

### 2. Read these first

- `AGENTS.md`, `PRODUCT.md`, `DESIGN.md`, `ARCHITECTURE.md` (temporal boundary), `DATA_MODEL.md` (time and evidence)
- `DECISIONS.md`, especially "A building's story says only what its dates support", "Events are their own layer, category and record", "City-directory counts are shown beside the lots, as secondary", "Lots are shown only in the year they were photographed" and its 2026-12-19 successor
- `research/reports/handoff-timeline.md` (what the imagery can and cannot say, period by period)
- `research/reports/conflicts.md` and `research/reports/gaps.md`
- Event catalogs: `research/catalog/events.json`, `research/stories/creation-1924-1926/catalog/events.json`, `research/landmarks/catalog/events.json`, `research/waterfront/catalog/events.json`, `research/auction/catalog/events.json`, `research/timeline/catalog/events.json`, `research/buildout/catalog/events.json`, `research/old-tampa-photos/catalog/events.json`, `research/dp-davis-houses/catalog/events.json`. 191 events in all.
- Claims and assets beside each of those (`claims.json`, `assets.json`, `sources.json`)
- Existing compiled content you should reuse rather than re-derive: `src/content/creation.ts` (`eventDate`, `precisionText`, `evidenceText`), `src/content/evidence.ts`, `src/content/landmark-catalog.ts` (cover photos with credit lines), `src/content/storms.ts`, `src/content/stories.ts`, `src/content/photographs.ts`, `src/content/old-tampa-photos.ts`, `src/content/buildout.ts`
- Shared viewer: `src/components/viewer/lightbox.tsx`. Every enlarged photo on the new page goes through it.
- Header and nav: `src/components/header.tsx`. Global tokens: `src/app/globals.css`.

### 3. Two tiers of events

**Main events** are a hand-picked editorial list. They are the only thing shown when the page loads. Each one is a full card with a photograph.

**More events** come from the existing catalogs by category. They are hidden until the reader turns their category on in the legend. Each one is a compact row on the spine: date, title, small thumbnail if one is cleared, and a link. They never take the size of a main card, so turning on Storms adds 24 small rows without burying the story.

#### The main events, draft

This is the starting list. Every sentence below was written from the claim it cites. Before publishing any card, re-read the claim, keep the text inside what it says, and drop any sentence you cannot trace. Seb reviews the final wording. "Label" is the evidence word the card shows (see section 7). "Photo" names a cleared candidate or marks a gap.

| # | Date shown | Title | Text (draft) | Research IDs | Label | Photo |
|---|---|---|---|---|---|---|
| 0 | Before 1924 | Two islands in the bay | Before the dredges, Hillsborough Bay held two small islands here, Depot Key and Grassy Island. Charts from the 1870s show about 130 acres of land between them. | evt-0001, clm-9906, clm-0011, cfl-0001 | Primary record | ast-0001 (May 1921, looking southeast toward Big Island and Little Grassy). Alternate: ast-0025 (1879 chart) |
| 1 | March 4, 1924 | Tampa takes the deal | The city accepted D. P. Davis's offer to build land in the bay. He had to wall the west side with a bulkhead and raise the fill at least seven feet above low tide. | evt-0009, clm-0036 | Corroborated | ast-0011 (12 July 1924, the channel and skyline from Little Grassy). Seb to confirm |
| 2 | October 4, 1924 | 300 lots in three hours | The first sale opened at the Davis office on Franklin Street. Buyers took 300 lots in the Hyde Park Section for $1,683,000. The dredges had not started. | evt-0016, evt-2201, clm-0055, evt-0017 | Corroborated | ast-2216 (Bay Circle sale crowd, 13 Oct 1924) or ast-2203 (the office, Jan 1925). Caption says which |
| 3 | October 6 or 10, 1924 | The dredges start | Dredges began pumping sand from the bay floor onto the shallows. They filled the north end first and worked south. | evt-0017, clm-0044, clm-9915, cfl-0008 | Unverified · Accounts differ | ast-0016 (dredging, 28 Apr 1925) |
| 4 | November 8, 1924 | A wooden bridge | A temporary wooden bridge opened from De Leon Street on the mainland. | evt-0019, clm-9514 | Corroborated | ast-9524 (the temporary bridge, 1925) |
| 5 | October 24, 1925 | Every lot sold | The last lots sold a year after the first. Sales came to $18,138,000. | evt-0022, clm-0058 | Unverified | ast-2204 (Franklin Street at dusk with the lit Davis Islands sign, Jan 1925) |
| 6 | December 15, 1925 | The Coliseum opens | A 40,000-square-foot dance hall opened at Chesapeake and Danube avenues. It was billed as the World's Greatest Dance Coliseum. | evt-9501, clm-9502, clm-9923 | Corroborated | ast-8242 (the dance floor, 23 Mar 1926, `public/stories/coliseum/dance-floor.jpg`) or ast-9505 (Isham Jones Orchestra, 1926) |
| 7 | 1925 to 1926 | Stucco on Davis Boulevard | The Palace of Florence, the seven-story Mirasol Hotel, the Palmerin and the Bay Isle Building went up in two years. The city issued 64 building permits on the islands in 1925. | clm-9919, evt-9406, clm-9404 | Corroborated | ast-0044 (Mirasol under construction, 13 Jan 1926) |
| 8 | Summer 1926 | The boom ends | Florida land prices collapsed. Many buyers stopped making payments, and the island's promised improvements were about a third done. | evt-9907, clm-9924 | Primary record | ast-0017 (aerial, 17 Jul 1926) |
| 9 | October 1926 | D. P. Davis lost at sea | Davis sailed from New York on the Majestic on October 9 with his son George. He was lost from the ship days later. Accounts of how still differ. | evt-0024, evt-7201, clm-8212, clm-8213, clm-0083, cfl-9903 | Unverified · Accounts differ | ast-8218 (`public/stories/majestic/majestic.jpg`, about 1925, exact date unknown) |
| 10 | 1926 to 1927 | Stone & Webster finishes the island | Stone & Webster took control in August 1926. Its company, Davis Islands, Inc., finished the dredging and the promised improvements by the end of 1927, for about $9 million. | evt-9408, evt-9909, clm-9406, clm-9926 | Corroborated | ast-0019 (aerial looking north, 12 Jun 1927) |
| 11 | 1927 | A hospital on the island | Tampa Municipal Hospital opened with 186 beds and the Gordon Keller School of Nursing. It became Tampa General in the 1950s. | evt-9302, clm-9302, evt-9305, clm-9303 | Primary record | Gap. ast-4277 (undated aerial of the hospital) or ast-9713 (postcard, about 1930). Check dates first |
| 12 | May 16, 1928 | The permanent bridge | Mayor D. B. McKay dedicated the permanent Davis Islands Bridge. | evt-0026, clm-9514, cfl-9501 | Corroborated · Accounts differ | ast-9525 (the dedication itself) |
| 13 | 1929 | A pool above the street | The Davis Islands Swimming Pool was built on Columbia Drive in 1929 for $75,000. Today it is Roy Jenkins Pool. | evt-9507, clm-9515, clm-8201 | Primary record | ast-9530 (entrance and garden, 10 Oct 1930) |
| 14 | 1934 to 1938 | An airport on the south end | Work began in June 1934 with WPA labor. Planes were using it by early 1937, and a limestone administration building followed in 1938. | evt-0027, clm-0088, cfl-0014 | Unverified · Accounts differ | ast-8282 (`public/stories/airport/runways.jpg`, 8 Oct 1936) |
| 15 | October 22, 1945 | New owners after the war | W. Howard Frankland and three partners bought Davis Islands, Inc. | evt-0028, clm-0089 | Unverified | Gap. Candidates: 1947 or 1948 USDA frames (ast-3243, ast-3244 are "public_domain_candidate", not cleared) |
| 16 | August 10 to 11, 1954 | The park sold by the lot | A war memorial park planned near the airport was never built. The city auctioned 56 of its lots for $173,440. | evt-2208, clm-2272, clm-2273 | Unverified | Gap. The auction catalog has no 1954 image |
| 17 | March 23, 1957 | The island fills in | A U.S. Department of Agriculture flight photographed the whole island. Read lot by lot, between 1,311 and 1,704 of 1,986 lots had a building. | evt-4203, clm-4201, clm-5202 | Interpretation | ast-4204 (the 1957 frame). Second figure: the 1957 lot build-out preview |
| 18 | 1966 | Two bridges for one | A pair of parallel spans replaced the 1928 bridge. | evt-9514, clm-9514 | Corroborated | Gap |
| 19 | May 26, 1966 | A jet falls on Geneva Place | An Air Force F-4C Phantom crashed into houses on Geneva Place near Jamaica Avenue. Five houses were damaged. | evt-11001, clm-11021, clm-11033 | Unverified | In copyright, link only. Use the link-out state (section 6) |
| 20 | January 26, 1967 | The Coliseum burns | The old Coliseum, by then a bowling alley, burned at night. The fire started about 9:30 p.m. and went unnoticed for more than an hour. | evt-9515, clm-0267, clm-0269, cfl-0040 | Corroborated · Accounts differ | ast-8244 (`public/stories/coliseum/tower.jpg`, about 1967) or ast-0057 (1967). Both CC BY 3.0, credit USF |
| 21 | July 20, 2012 | The wrong airport | An Air Force C-17 headed for MacDill landed at Peter O. Knight instead, about four miles away. It carried 23 passengers and 19 crew. | evt-11003, clm-8286 | Corroborated | Gap |
| 22 | September 26 to 27, 2024 | Helene floods the island | Hurricane Helene passed about 120 miles to the west, and its surge still flooded the island. At 12:42 a.m. on September 27 the bay at the East Bay gauge stood 7.2 feet above an average high tide. | evt-1222, clm-1221, clm-1242 | Primary record (gauge) | Gap. No cleared photograph. See section 6 |
| 23 | 2024 to 2026 | The teardowns | Two houses D. P. Davis lived in, 32 Aegean Avenue and 116 West Davis Boulevard, were permitted for demolition and torn down in 2024 and 2025. | evt-9413, evt-9414, clm-9410, clm-9412, evt-1233 | Primary record | Gap. Seb's own photograph |
| 24 | Today | Davis Islands today | Roy Jenkins Pool reopened in July 2025 after more than $600,000 in storm repairs. Tampa General's new 13-story tower topped out in April 2026. | evt-9518, clm-8208, evt-9314, clm-9307 | Primary record · Corroborated | Gap. Seb's own photograph |

Held back until research gives them a claim (section 11 and Part B):

- 15 May 1974, Davis Islands Civic Association founded (evt-9516 has no claim).
- 3 August 1989, National Register listing (evt-9411 cites clm-9407, which is about the 1985 to 1986 survey, not the listing; evt-9517 has no claim).
- 1965 Venetian Apartments demolished for the new bridge, 1966 Country Club clubhouse demolished, 1950s golf course subdivided (evt-9512, evt-9514 second half, evt-9510: no claims).

Rules for the main list:

- Keep it between 20 and 30. If a new event goes in, one comes out, or it goes to a legend category instead.
- A main event must have at least one claim, a date with stated precision, and either a cleared photograph or an explicit photo gap.
- Turning points beat curiosities. The C-17 and the Phantom are in because the site already has stories for them and readers love them. If the list grows past 30, they move to Sky and water.
- Card 2 uses $1,683,000 from clm-0055. The creation series uses $1,683,582 (contract face value). Pick one figure for the whole site, cite its claim, and note the other in "How we know".
- Card 22 translates MHHW as "an average high tide". Put the exact datum (7.20 ft above MHHW, 8.05 ft NAVD88) in "How we know".
- Card 23: check whether clm-1271 (about 2,000 letters) and clm-1272 (1,525 permits) are city-wide or island-only before using either number on the card. As drafted, the card uses neither.

### 4. The legend: add and remove events

One small control, labelled **Show**, always within reach. It lists the kinds of events, each a checkbox with a mark, a name and a count:

| Category | Default | Mark | Draws from |
|---|---|---|---|
| Main events | On, cannot be turned off | Filled terracotta dot | The editorial list above |
| Storms | Off | Water-blue ring | evt-1201 to evt-1233, the storms content |
| Landmarks and buildings | Off | Ink square | Landmark catalog events, waterfront events (hospital, yacht club, garden club, fire station) |
| The Village | Off | Gold square | Bay Isle and Village building events. Not the 2007 to 2026 permit records (evt-3201 to evt-3231): those are noise here |
| D. P. Davis and his houses | Off | Ink diamond outline | evt-9401 to evt-9415 |
| Sky and water | Off | Ink triangle | Airport, crashes, C-17, Tampa Sailing Squadron and Davis Island Yacht Club |
| Land and law | Off | Muted line | 1899, 1913 and 1921 legislation, plats, contract vote, court cases, receivership, the 1934 Hurst decision, the auction sales |
| Maps and aerial photographs | Off | Muted circle | evt-42xx and evt-52xx: the dated record of how we can see the island |
| Neighbors' memories | Off | Hollow terracotta dot | Published Resident Stories that carry a date, labelled Recollection. Rules below |

Behaviour:

- Main events stay on. The legend adds and removes the rest. Counts show how many rows each adds.
- Turning a category on adds its compact rows in date order between the main cards. Turning it off removes them. The reader's scroll position holds: anchor on the card nearest the top of the viewport before the change and restore it after.
- State lives in the address: `/timeline?show=storms,village`. A shared link opens with the same categories on. No `show` means main events only.
- Announce the change in a polite live region: "Showing 25 main events and 24 storms."
- Desktop: the legend is a compact panel pinned at the top right of the timeline column, collapsed to a pill ("Show · 2 more kinds") after the first scroll. Phone: a **Show** button in the sticky bar opens a bottom sheet with the same checkboxes and a Done button.
- Marks never rely on colour alone. Each has a shape and a word.
- A "Reset" link returns to main events only.

Decided by Seb, 21 December 2026: the legend only filters. It lets readers choose which kinds of events the timeline shows. It adds no way for readers to submit events. Do not build one, and do not put a "suggest an event" or "add to the timeline" control anywhere on the page.

**Neighbors' memories, exactly:**

- Source: the existing published-story read in `src/resident-stories/queries.ts` (`publishedStories`, which returns `stories`, `total` and `available`), under the same cache tag (`PUBLIC_TAG`) and refresh time (`PUBLIC_REVALIDATE`, 600 s) the homepage's `IslandVoices` uses. `publishedStories` takes a `limit`: read every published story, page by page if needed, and say in the PR how many the fixture and a large listing produce. Only `StorySummary` fields reach the page. No new query that reaches past what is already public, no new table, no new API route.
- Which stories: published stories whose `datePrecision` is not `unknown`. A story with no date is left out, not guessed.
- Where on the spine: at `dateStart`. The row shows the story's own `dateLabel` unchanged ("About 1962", "The 1960s", "1958 to 1964"). Never turn a decade or range into a single year. A decade or range story sits at its start and says it spans.
- What the row shows: the date label, the story's title exactly as published, the byline exactly as published, the word Recollection, and the cover thumbnail with its attribution if the story has one. It links to `/stories/residents/[slug]`. No excerpt on the timeline, no quotation, no editing, shortening or retitling of a contributor's words.
- Never on a main card. A recollection never supplies or confirms a fact in a main card's text or its evidence label.
- When Resident Stories are switched off, not configured or not answering (`available` is false), the category stays in the legend with no checkbox and the reason in place of it: "Resident stories are not available right now." This is how the Explore sidebar treats a layer that cannot be used. With no published dated stories, it reads "No dated resident stories yet."
- Freshness: a newly published story appears within `PUBLIC_REVALIDATE` without a rebuild, as on the homepage. The rest of the page stays static. Check in the Next.js docs in `node_modules/next/dist/docs/` how this version mixes a static page with one cached read before choosing between route-level revalidation and a cached server component.
- The copy rules in section 7 apply to the project's own words, never to a resident's. Exclude Resident Stories from the banned-word test.

The page may link to the existing Resident Stories pages, as the homepage already does ("Have a photograph or a memory we are missing?" in the closing block, and the photo-wanted cards). Those are plain links to `/stories/write`, which has its own accounts and moderation. They put nothing on the timeline, and a published story reaches the timeline only through the rules above.

### 5. Layout and navigation

**One column.** Do not alternate cards left and right. Alternating halves every photograph and makes the eye zigzag; on a phone it collapses to one column anyway. One column, photographs at full column width, the spine on the left.

**Desktop, 1100 px and wider**

- Main column about 760 px wide, centered. Prose inside it stays near 680 px, per DESIGN.md.
- The spine: a 2 px forest green line (`--ink` at about 35% opacity) running the full height, 48 px left of the column. Main events get a 14 px terracotta dot on it. Compact rows get an 8 px mark in their category's shape.
- A year rail, sticky on the left edge of the viewport: the six eras and their year ranges in DM Sans, the current one in terracotta. Clicking an era scrolls there. It reflects the reader's position with an IntersectionObserver, not a scroll listener.
- The legend at the top right of the column (section 4).

**Phone, under 700 px**

- Photographs go edge to edge. Text keeps the page gutter.
- The spine moves to a 2 px line at the left gutter, dots at 10 px.
- A thin sticky bar under the site header shows the current era and year ("1926 · Bust and the long wait"). Tapping it opens a sheet listing the six eras. A **Show** button on the same bar opens the legend.
- No hover-only information anywhere.

**Tablet** follows the phone layout with the desktop column width.

**Eras** (chapter breaks, each a full-width break with a large year range in Newsreader and one plain sentence):

1. Before the islands, to 1923
2. Making the islands, 1924 to spring 1926
3. Bust and the long wait, summer 1926 to 1945
4. Filling in, 1945 to 1965
5. A settled island, 1966 to 2003
6. Storms and rebuilding, 2004 to today

These names are drafts for Seb. Keep them short and literal.

**Top of the page**

- H1: "Davis Islands, 1879 to today" or similar. One sentence under it. A row of the six eras as jump links. No video, no autoplay, no splash.
- The first card's photograph loads eagerly. Nothing else does.

**End of the page**

- The "Today" card, then a closing block: "See today's island on the map" (`/explore`), "Read the stories" (`/stories`), and "Have a photograph or a memory we are missing?" (`/stories/write`).

**Deep links and history**

- Every main card and every compact row has a stable anchor from its slug, such as `/timeline#1924-10-04-first-sale`. Opening that address scrolls to it and focuses its heading.
- Each card has a small share control that copies its link.
- Do not push history entries while the reader scrolls. Only explicit jumps (era rail, deep link) change the hash, and they use `replaceState`.
- Back from a linked page returns to the same card. Test it.

**Keyboard**

- Natural tab order: legend, era rail, then cards in order. Each card's links are reachable.
- Do not hijack arrow keys or Page Up and Down. Native scrolling must behave exactly as on any other page.
- A visible "Skip to era" link at the top.

### 6. Photographs

The page is photo first. Rules:

- Show the whole picture. No cropping by `object-fit: cover`, no filters, no sepia, no colourising, no AI upscaling. DESIGN.md: keep archival originals unchanged. A very tall or very wide image sits on a `--light` mat within a maximum height of about 78vh.
- The credit sits directly under every photograph, every time: creator, date as catalogued, repository, licence. Use the asset's `rights_statement` and the existing credit lines in the landmark catalog. CC BY images need the full attribution and a licence link.
- The caption says what the photograph shows and when it was taken, which is often not the event's date. Card 2's photograph is captioned as the crowd at the Bay Circle sale later that month, not as the first sale.
- Clicking a photograph opens the shared lightbox (`src/components/viewer/lightbox.tsx`) with zoom.
- Every image needs written alt text that says what is in it. Do not start with "Photo of" or "Image of".
- Use only assets whose `rights_status` is cleared for display: `public_domain`, `public_domain (NoC-US)`, `NoC-US`, `no_known_copyright_restrictions`, CC BY and CC BY-SA with attribution. Never NC or ND licences, "link only", "in_copyright", "Google ToS", "public_domain_candidate" or "not_checked". The compiler enforces this (section 9).
- Postcards in `research/branding/catalog/assets.json` dated "1900" carry a placeholder date (`date_assessment` says so). Show them as "Postcard, undated" or with the period the assessment gives, never as 1900.
- Use the existing image delivery (library-hosted URLs, the landmark catalog's thumb and image URLs, the existing `public/stories/` files). Do not copy new archival files into `public/` and do not commit large originals.
- Lazy-load everything after the first card. Give every image intrinsic width and height so nothing jumps.

Where there is no cleared photograph:

- **Link-out state.** If an image exists but is link only (the 1966 Phantom crash), show a quiet panel the size of a short photo: "Photographs of this are held by the University of South Florida" and a link to the source. No thumbnail of the copyrighted image.
- **Photo wanted state.** If no image is known (1945, 1966 bridges, Helene, today), show a typographic card on a `--light` ground with the date large, and one line: "We don't have a photograph of this yet. Do you?" linking to `/stories/write`. It must look intentional, not broken.
- **A figure from the record** can stand in when it is honest: the 1957 lot build-out map, the Helene gauge chart from `/storms`. Label it as a figure, and a modelled flood view as a model, never as a photograph.

Photo coverage, so nobody is surprised. Counting display-cleared assets in the research catalogs by decade: 1920s about 135, 1930s about 41, 1940s 23, 1950s 33, 1960s 13, 1970s 25, 1980s 5, 1990s 2, 2000s 12, 2010s 2, 2020s 2. The first half of the timeline will be rich and the last half will be thin until Part B and Seb's own photographs fill it. Build the photo-wanted state well, because it will be seen.

### 7. Writing: plain, not machine-made

Seb's rule is no AI writing. Treat it as a hard requirement with a test.

Titles

- 2 to 6 words. Concrete nouns and verbs. Say what happened: "The Coliseum burns", "300 lots in three hours".
- No colons, no questions, no puns, no "The day that...", no "A new era".
- Sentence case.

Text

- One or two sentences, 45 words at most. Most cards should be under 30.
- Every fact traces to a claim listed on the card. If a sentence has no claim, delete it.
- Numbers as the claim gives them, with units. Dates in full on first use.
- Past tense for the event. Present tense only for what is still true ("Today it is Roy Jenkins Pool").
- Say who did it. Active voice.
- No em dashes and no en dashes. Write ranges in words: "1924 to 1926".
- No rhetorical questions, no exclamation marks, no lists of three for rhythm, no closing moral.

Never use these words or phrases (the test fails on them, case-insensitive): nestled, vibrant, bustling, iconic, storied, rich history, tapestry, testament, stands as, a glimpse, step back in time, journey, transformed into, pivotal, landmark moment, forever changed, little did, boasts, gem, hidden gem, timeless, charm, unveil, delve, embark, beacon, haven, paradise, oasis, it's worth noting, notably, in conclusion, marked a turning point, ushered in, rose from, against all odds.

Before and after:

- Machine: "Nestled in the heart of Davis Islands, the iconic Coliseum opened its doors in 1925, ushering in a vibrant era of dance and celebration."
- Plain: "A 40,000-square-foot dance hall opened at Chesapeake and Danube avenues. It was billed as the World's Greatest Dance Coliseum."

- Machine: "In a pivotal moment that would forever change the island, tragedy struck when visionary developer D. P. Davis mysteriously vanished at sea."
- Plain: "Davis sailed from New York on the Majestic on October 9 with his son George. He was lost from the ship days later. Accounts of how still differ."

Era sentences and the page introduction follow the same rules. Mark every piece of copy you write as a draft in the PR description so Seb can edit it.

These rules govern the project's own words only. A resident's story title and byline appear exactly as published, and the tests skip them.

### 8. Evidence, kept quiet

The page must stay clean, and every card must still say how sure we are. Do both like this:

- Under the date, one small word in DM Sans, muted: the evidence label. Use the site's existing words from `evidenceText` in `src/content/creation.ts`: Primary record, Corroborated, Interpretation, Estimate, Recollection, Unverified. A card takes the most cautious class among the claims its text uses.
- Where `conflicts.md` has an open dispute on the card's facts, add "Accounts differ" beside it.
- Date precision shows in the date itself, from `eventDate` and `precisionText`: "October 6 or 10, 1924", "Summer 1926", "1927", "About 1905". Never sharpen a date beyond its precision.
- A **How we know** disclosure at the foot of each card, closed by default, built on `<details>`. Inside: the claims in plain words, each linked to its source on `/sources`; any conflicts with both accounts side by side; the photograph's full record and archive link.
- Compact rows show the label but no disclosure. Their link goes to the record that has one.
- Recollections from Resident Stories are always labelled Recollection and never mixed into a main card's facts.

### 9. Data and code

Files (agree these boundaries before splitting work):

- `src/content/timeline/milestones.json`: the editorial list, hand-maintained. One object per main event:
  ```json
  {
    "slug": "1924-10-04-first-sale",
    "era": "making",
    "event_refs": ["evt-0016"],
    "date": { "start": "1924-10-04", "end": "1924-10-05", "precision": "day" },
    "title": "300 lots in three hours",
    "text": "The first sale opened at the Davis office on Franklin Street. Buyers took 300 lots in the Hyde Park Section for $1,683,000. The dredges had not started.",
    "claim_refs": ["clm-0055"],
    "expected_classes": { "clm-0055": "corroborated_fact" },
    "conflict_refs": [],
    "photo": { "asset_ref": "ast-2216", "alt": "...", "caption": "..." },
    "photo_state": "photo",
    "links": { "map": { "year": 1924 }, "story": "first-land-sale", "archive": null }
  }
  ```
  `photo_state` is one of `photo`, `figure`, `link_out`, `wanted`.
- `scripts/compile-timeline.mjs`: joins milestones to the research catalogs, derives the category rows, and writes `src/content/timeline.generated.json` (git-ignored, like the other generated files). Add it to the `catalog` script in `package.json`.
- `src/content/timeline.ts`: types and helpers, reusing `eventDate`, `precisionText` and `evidenceText`.
- `src/app/timeline/page.tsx`: static, pre-rendered server component.
- `src/components/timeline/`: `card.tsx`, `row.tsx`, `legend.tsx`, `era-rail.tsx`, `timeline.css`. Client code only where it is needed (legend URL sync, era rail highlight, share).

The compiler fails the build when:

- an `evt-`, `clm-`, `cfl-` or `ast-` ID a milestone uses does not exist;
- a claim's class differs from `expected_classes` (the claim was regraded and the card needs review);
- a milestone's date disagrees with its first event's start or precision;
- a photo's `rights_status` is not on the cleared list in section 6, or `photo_state` is `photo` with no asset;
- a title has more than 6 words or text has more than 45 words;
- any copy contains an em dash, an en dash or a word from the banned list in section 7;
- a category row comes from an event that no existing compiled selection publishes (raw research events go through `INTAKE_REVIEW.md` first).

Category rows: draw them from what the site already publishes through its compiled content (creation timeline, landmark catalog, storms, houses, old-tampa-photos events, buildout readings). An event that sits only in a raw research file is listed in the PR as "needs intake review", not shown.

Neighbors' memories rows are the one exception: they are read at request time from published Resident Stories (section 4), never compiled, and never written into `timeline.generated.json`.

Progressive enhancement:

- Without JavaScript the page shows the main events in order, with photographs, labels and links. The legend still works: render every row in the HTML with `data-category`, hide non-main rows with CSS, and make each legend checkbox a real `<input type="checkbox">` that shows its rows through `:has()`. JavaScript then adds URL sync, counts, the live region and scroll anchoring.
- The page imports nothing from `three` or `src/atlas/`. Add a test that the route's client bundle does not contain Three.js.

### 10. Connect it to the rest of the site

- Header: add **Timeline** to `pages` in `src/components/header.tsx`, right after Explore. The nav already has 11 items; check it at 1024, 1280 and 1440 px and on the phone menu, and say in the PR if it now crowds.
- Homepage (`src/app/page.tsx`): one new section after the cover, "Davis Islands in 25 moments": the six eras as a row of photographs with year ranges, each linking to `/timeline#era-...`. The cover illustration stays where it is and is not reused.
- Explore: in the "About {year}" tab, when a main event falls in the selected year, add "This year on the timeline" linking to the card. Each card's "On the map" link opens `/explore?year=YYYY` and, where the event has a place, that place.
- Stories: each story that matches a main card links to it near its date line. The card links back.
- Storms: the Helene card links to `/storms`. The storms page links to the card.
- Archive: a card's photograph links to `/archive/[id]` where that record exists.
- Search: add main events to the header search, grouped as "Timeline".
- `src/app/sitemap.ts`: add `/timeline`. Give the page its own title, description and Open Graph image (the 1957 aerial is a good candidate, with credit).
- Saved items: a main card can be bookmarked like a story, if the existing bookmark component makes it cheap. If not, leave it out and say so.

### 11. Look and feel

- Type: Newsreader for titles and text, DM Sans for dates, labels, captions, legend and controls. Both are already local.
- Title size: `clamp(34px, 4.2vw, 60px)`, weight 450, tight letter-spacing as the global `h3`. These are the largest things on the page after the photographs.
- Date: DM Sans 600, 15 to 16 px, tabular numerals, `--accent`. Label: DM Sans 13 px, `--muted`.
- Text: Newsreader, 20 to 22 px, line height about 1.45.
- Colours: only the tokens in `globals.css`. `--paper` ground, `--ink` text and spine, `--accent` dates and main dots, `--gold` and `--water` for their legend marks only.
- Space: a main card is a full stop. Leave 16 to 24vh between main cards on desktop and about 12vh on phone. Compact rows sit tight, 12 to 16 px apart.
- Motion: one gentle fade and 8 px rise as a photograph enters, once, 300 ms. Off under `prefers-reduced-motion`. No parallax, no scroll-jacking, no animated spine drawing, no autoplay.
- Era breaks: the year range in Newsreader at the global `h2` size, the era name above it in DM Sans small caps, one sentence below, a thin rule.

### 12. Accessibility and performance

- Semantics: page `h1`; eras are `section` with an `h2`; main cards are `article` inside an `ol` with an `h3` title; compact rows are list items with a plain text title.
- Contrast: 4.5:1 for all text. Check terracotta dates on ivory and on `--light`, and legend counts.
- Focus visible on every control. Legend sheet on phone traps focus while open and returns it on close. Escape closes it.
- `prefers-reduced-motion` respected in CSS and in any scroll behaviour.
- Budgets: phone LCP under 2.5 s on the test target, page client JavaScript under 40 kB gzip beyond the shared layout, no layout shift from images.

### 13. Tests

Unit (`tests/timeline.test.ts`):

- every milestone resolves its events, claims, conflicts and asset;
- expected classes match;
- dates agree with events and render at their precision;
- rights on the cleared list; placeholder-dated postcards never render as 1900;
- copy rules: word counts, banned words, no em or en dashes;
- every main card has a photo, figure, link-out or wanted state;
- category mapping: no permit records in The Village; every row has a category and a label;
- main list length between 20 and 30;
- Neighbors' memories: only published stories with a known date appear; each sits at its `dateStart` with its own `dateLabel`; titles and bylines match the published story character for character; with the store unavailable the category shows its reason and no checkbox; no recollection is cited by a main card;
- nothing for submissions: no new route under `src/app/api/` and no new table or migration in this branch, and the page renders no form, no `textarea` and no text input other than the legend checkboxes.

Browser (`tests/browser/timeline.spec.ts`, desktop 1440 x 900 and phone 390 x 844):

- loads with main events only; the first photograph is visible above the fold on desktop;
- era rail and phone era sheet jump to the right era and highlight it;
- legend adds and removes Storms rows, updates `?show=`, keeps the reader's place, announces the change;
- a shared `?show=storms,village` address opens with both on;
- a `#slug` deep link scrolls to and focuses the card; Back from a linked story returns to it;
- the lightbox opens from a card photograph and closes with Escape;
- with JavaScript disabled, main events render and a legend checkbox still reveals its rows;
- reduced motion: no transitions run;
- axe-core scan (WCAG 2.1 A and AA) in default, all-categories-on and legend-open states;
- Neighbors' memories against the local fixture repository (`src/resident-stories/fixture-repository.ts`): a published dated story appears when the category is on and links to its page; an undated story and an unpublished one never appear; with Resident Stories switched off the legend shows the reason.

Run `npm run typecheck`, `npm test`, `npm run build` and `npm run test:e2e`. Images may not load in the sandbox; say so and do not loop on it.

### 14. Deliverables

- The pull request, not merged. Description: what was built, every draft line of copy for Seb to edit, the list of photo gaps, the events held for intake review, and anything not done with the reason.
- Screenshots in `docs/pull-requests/island-timeline/`: desktop top, a 1920s run, an era break, a card with "How we know" open, legend open with two categories on, a photo-wanted card, the end of the page; phone top, a card, the legend sheet, the era sheet.
- A `PROGRESS.md` entry in the house format, with the honest limits.
- A `DECISIONS.md` entry for: two tiers of events, one column, main events always on, the legend as a filter only with no reader submissions (Seb, 21 December 2026), how the legend writes the address, how Neighbors' memories are chosen and placed, the photo states.

---

## Part B: Research brief for Grok

Paste this into Grok. What comes back is a lead list, not evidence. It goes into a research branch and through `scripts/stage.py` and `INTAKE_REVIEW.md` before anything reaches the site.

```text
You are helping research the history of Davis Islands, a neighborhood built on dredged land in Hillsborough Bay, Tampa, Florida, starting in 1924. I need sources and public-domain or openly licensed photographs to fill specific gaps. Accuracy matters more than volume. If you cannot find something, say "not found". Do not guess, summarize from memory, or fill a gap with a likely answer.

Watch for these mix-ups and reject any source that makes them:
- Davis Shores (St. Augustine, also D. P. Davis, 1925) is not Davis Islands.
- "Davis Causeway" in 1940s sources is the causeway to Clearwater, not Davis Islands.
- Other places called Davis Island or Davis Islands exist in other states.
- Locals say "Davis Island" (singular). The official name is Davis Islands.

For every item return one row with these fields:
- question_id (from the list below)
- what_it_says (one sentence, plain)
- exact_quote (verbatim from the source, under 50 words)
- date_stated (as the source states it, with its precision: day, month, year, circa)
- source_title, author, publisher, publication_date
- url (direct, not a search page) and repository identifier (call number, negative number, record ID)
- source_type (primary: newspaper of the day, government record, photograph, map; secondary: later history, website)
- for images: creator, date as catalogued, rights statement as the repository words it, licence URL, image page URL
- how_verified ("I opened the URL and the quote is on the page" or "I could not open it")
- conflicts (any other source that says something different, with its URL)

QUESTIONS

Dates and facts with no source yet
B1. When was the Davis Islands Civic Association founded? A date of 15 May 1974 is recorded without a source.
B2. When were the Mediterranean Revival buildings of Davis Islands listed on the National Register of Historic Places? Find the NRHP Multiple Property Submission and the listing date for the Palace of Florence, Palmerin Hotel and Spanish Apartments.
B3. When did the twin Davis Islands bridges open (recorded as 1966), and when was the 1928 bridge closed or removed?
B4. When was the Venetian Apartments building at 2 Davis Boulevard demolished (recorded as 1965), and why?
B5. When was the Davis Islands Country Club clubhouse at 501 Bosphorous Avenue demolished (recorded as 1966)?
B6. When did the Davis Islands Golf Course close and when was it subdivided (recorded only as the 1950s, "Byars-Thompson" addition)?
B7. When did Peter O. Knight Airport open to traffic? Accounts give 1935, 1936 and 1937.

Primary confirmation for facts that rest on later histories
B8. The first lot sale, 4 October 1924: 300 lots, Hyde Park Section, $1,683,000. Find a Tampa newspaper of 4 to 6 October 1924 or a D. P. Davis Properties advertisement.
B9. All lots sold by 24 October 1925, total $18,138,000. Find a 1925 newspaper report.
B10. The temporary wooden bridge from De Leon Street opened 8 November 1924. Find a 1924 report.
B11. D. P. Davis lost from the Majestic, October 1926. Find newspaper reports from 13 to 20 October 1926 and note where they disagree.
B12. W. Howard Frankland's group bought Davis Islands, Inc. on 22 October 1945. Find the Tampa Tribune of 23 October 1945 or another report.
B13. The 1967 Coliseum fire: find January 1967 newspaper reports, and anything saying whether the building was demolished afterwards or burned to the ground.

Photographs, 1940 to today (the biggest gap)
B14. Photographs of Davis Islands from the 1940s, 1960s, 1980s and 1990s in collections that state public domain, no known copyright restrictions, or CC BY: State Archives of Florida (Florida Memory), Library of Congress, National Archives, Tampa-Hillsborough County Public Library (Burgert Brothers and others), University of South Florida Digital Collections, Wikimedia Commons.
B15. US federal government photographs of Davis Islands after Hurricane Helene (September 2024) and Hurricane Milton (October 2024): FEMA, US Coast Guard, NOAA, USGS, US Army Corps of Engineers, National Guard (DVIDS). Federal works are generally public domain; give the page that says so.
B16. USGS high-water marks for Hurricane Helene on Davis Islands from the USGS Short-Term Network (STN) Flood Event Viewer: site IDs, heights, datums, locations.
B17. A photograph of the Air Force C-17 at Peter O. Knight Airport on 20 July 2012 from a US government source (DVIDS, af.mil, MacDill AFB) or under CC BY.
B18. Photographs of the twin Davis Islands bridges under construction or at opening, about 1965 to 1966.
B19. Photographs of Davis Islands in 1945 to 1950, the postwar house-building years.

Nothing from Newspapers.com, Getty, Alamy, Shutterstock or a newspaper's own photo store is usable as an image. Newspaper text is usable as a source if you give the page, date and a quote.
```

How to handle what Grok returns:

1. Open every URL. Grok invents citations; a row with no working link is discarded.
2. Check every quote is on the page.
3. File the survivors as a research batch on a `research/` branch in the catalog format (`research/schemas/`), with new IDs from the next free range, `rights_status` filled from the repository's own words, and any disagreement as a new `cfl-` entry.
4. Only after review do the new claims and assets reach `milestones.json`.

---

## Part C: Decisions for Seb

1. **Decided, 21 December 2026: the legend only filters.** Readers choose which kinds of events the timeline shows. No reader submissions on the timeline. Dated Resident Stories appear read-only as the Neighbors' memories category. One thing left to you: the page links to the existing `/stories/write` from the photo-wanted cards and the closing block, as the homepage does. Say if you want those links gone too.
2. **Photographs of the present.** Cleared photographs after 1990 are almost nonexistent in the catalogs: about 18 across 36 years, against about 70 more that are link only or in copyright. Ten of your own photographs would fix the end of the timeline faster than any research: the bridges, Davis Boulevard in the Village, Roy Jenkins Pool, the Tampa General tower, the yacht basin, the airport, a seawall, the lot at 116 West Davis Boulevard, a street of new elevated houses, the north end at dusk. They would be yours, so rights are clear.
3. **The private aerials.** The georeferenced 1938, 1957 and 1982 images sit in the private R2 bucket. Showing them on the timeline is a publishing decision. The 1957 frame (ast-4204) is public domain and the strongest single image the project has.
4. **The Sanborn 1931 sheets** enter the public domain on 1 January 2027. A 1931 card ("The shopping arcade that stayed on paper", from the handoff) could go in then.
5. **Era names and the page title** are drafts.
6. **The header** gains a 12th link. Whether the nav needs regrouping is a separate job.
