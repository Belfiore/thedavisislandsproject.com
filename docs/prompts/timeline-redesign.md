# Prompt: audit and rebuild the timeline page (`/timeline`)

Written 29 December 2026 from `main` at `1750859` and from the live page at 1700, 1440, 1280 and 390 px wide.

To start, open Claude Code on this repository and say:

> Read `docs/prompts/timeline-redesign.md` and do it, all phases, in order.

---

## The job

Rebuild https://davisislandsproject.com/timeline so that a reader who has never heard of Davis Islands always knows three things: which period they are in, which event they are looking at, and what happened. Then give the page far more to read and look at: longer text, more photographs, video, and charts.

First analyze the page as it is. Then redesign it. Then rewrite and extend the content. Do all three. Do not stop after the analysis to ask whether to go on; stop only for the owner decisions listed near the end.

Read first: `AGENTS.md`, `DESIGN.md`, `docs/prompts/island-timeline.md` (the brief for the current page), and the timeline sections of `DECISIONS.md` (search for "timeline").

## What the owner said

1. "Why put the menu sideways, and top to bottom on the left?"
2. "What is the difference between Before the islands, To 1923, and 1874 to 1879 and its title? Are they two separate points? Are they sub points?"
3. "Instead of Two islands in the bay be much more specific. Say the year on top, but then say what it is exactly. Add more text."
4. "More photos, more videos, more charts. It should be really clear what each step is."

## What is wrong now

These were measured on 29 December 2026. Confirm each one, then look for more.

**Periods and events look the same.**
- The page has two levels: six periods (called eras in the code), and events inside them. Nothing says so.
- The period's dates ("To 1923") are set in the same serif at about the same size as an event's title: 58.7 px against 60 px at 1700 px wide. The period's real name ("Before the islands") is an 18 px label above it. The least useful words are the biggest.
- The first period holds only one event, so its heading and that event read as two rival headings for one thing.
- An event's photograph comes before its date and title. The first photograph therefore sits between the period heading and the event and belongs to neither. Further down, a reader sees a large picture with no idea what it is for.

**The same menu is shown twice.** The six periods are a row across the top and a list down the left, both visible in the first window. The row scrolls away. The list stays.

**Titles are teasers.** "Two islands in the bay", "Tampa takes the deal", "The boom ends", "The wrong airport". A reader scanning titles alone does not learn the history.

**There is almost no text.** The 25 events hold about 580 words in total, about 23 each, on a page 28,000 px tall. The shortest is 10 words.

**The pictures often do not show the event.**
- "1874 to 1879" is illustrated with an aerial photograph from 1924.
- "Tampa takes the deal" (March 1924) shows a ship in the channel in July 1924.
- "Every lot sold" (October 1925) shows Franklin Street in January 1925.
- Every event has one picture at most. Five have nothing: the 1954 auction, the 1966 bridges, the 2012 C-17, the teardowns, and Davis Islands today. The 1966 jet crash has only a link.
- From 1945 on, only two of the ten events have a photograph.

**There is no video on the page,** although `src/content/linked-videos.ts` already lists confirmed footage of several of these events, three clips of the C-17 among them. **There are two charts.**

**The history is lopsided.** Events per period: 1, 7, 7, 3, 3, 4. Nothing at all between the 1967 fire and 2012, a gap of 45 years.

---

## Phase 1. Analyze

Photograph the whole live page at 1440 and 390 px wide, and the local build beside it. Read every event as a stranger would. Write `docs/pull-requests/timeline-redesign/audit.md`, two pages at most, with:

- The problems above, confirmed or corrected, and any you add. Rank them by how much they confuse a reader.
- One table of every event: date, present title, what is unclear about it, whether its picture shows the event, and what the record holds that could be added (claims, photographs, videos, data).
- Events missing from the story, with the research event ids that support them.
- The layout you chose, with the reason in two or three sentences.

The county library refuses Playwright's default browser name, so its photographs come back 403 and the page says "This photograph did not load." Readers do not see this. Do not report it as a bug. For screenshots, download those files with `curl` into the scratchpad and serve them through `page.route`.

## Phase 2. Redesign

Mock up two layouts with the first period and one crowded period (1924 to 1926), compare the screenshots, choose one, and build it. Requirements:

**1. Two levels that cannot be confused.**
- A period opens with a clear break: its number, its name as the large heading, its dates as smaller text, and two or three sentences on what happened in it. For example: "Part 1 of 6", "Before the islands", "Until 1923".
- Events sit visibly inside their period, on the line, with smaller headings than the period's.
- Each event says where it is, such as "Event 2 of 7", if that helps in the screenshots.

**2. The same order for every event:** the date, then a title that says what happened, then the text, then the pictures, video or chart, then links and sources. Date and title come before the picture, always.

**3. One menu.** On wide windows keep the list on the left, because it stays in view and that space is empty anyway. Remove the row across the top. Under the current period, list its events by year and short name, and mark the one being read. On phones and tablets keep the bar and its sheet, with the same two levels. The list must work without scripts.

**4. Less emptiness.** Cut the blank space between events. Let pictures and charts use the width that is free when the filter panel is closed. Most library photographs are only about 710 px wide, so do not enlarge them: set two or three side by side instead.

**5. The filter** ("Show more kinds of events") stays, and keeps working with `?show=`. Judge in the audit whether its label and place make sense to a newcomer.

Keep the site's fonts and colors. Keep the single column on the line; `DECISIONS.md` gives the reasons a sideways or zigzag timeline was rejected. Keep every existing event slug: saved events, search and links from stories depend on them. "Skip to era" should appear only on keyboard focus.

## Phase 3. Content

**Titles.** Say who did what, or what happened, in up to about 12 words. The titles alone, read top to bottom, should tell the history. Examples of the change wanted (check each against the record before using it):

| Now | Better |
| --- | --- |
| Two islands in the bay | Depot Key and Grassy Island, the two natural islands that came first |
| Tampa takes the deal | Tampa accepts D. P. Davis's offer to build Davis Islands |
| 300 lots in three hours | Buyers take 300 lots in the first three hours of sales |
| The wrong airport | An Air Force C-17 lands at Peter O. Knight by mistake |

**Text.** 60 to 130 words an event, always visible, not hidden behind a "read more". The first sentence states what happened. The rest gives what a curious neighbor would ask: who, where on today's island, how big or how much, what it led to. For the first event, for instance, the record gives Depot Key 113.4 acres and Grassy Island 16.3 acres on the 1874 to 1879 survey (`clm-9906`). Where the record is thin, write less. Never pad.

**New main events.** Fill the holes. Aim for at least three events in every period and no gap longer than about 20 years. Start from these research events, and check that each may be published. Several are already small rows behind the filter; one that becomes a main event must not appear twice:

- Before 1924: Florida grants Tampa the bay bottom around the two islands, 1899 (`evt-9901`); voters approve buying Little Grassy Island for a park, reported as 694 to 692, 1920 (`evt-0006`), and the city buys it, 1921 (`evt-0007`); the 1921 hurricane (`evt-1201`).
- 1945 to 1965: the 1948 air show (it has film); the golf course closes and becomes house lots, 1954 to 1956 (`evt-13001` to `evt-13003`).
- 1966 to 2003: Hurricane Elena, 1985 (`evt-1210`); Tampa General's trauma center, 1986 (`evt-9308`); the National Register listings, 1989 (`evt-9411`, `evt-9517`), which `rows.json` holds back until a claim supports them, so look for a citable source and leave them out if there is none.
- 2004 on: Hurricane Idalia, 2023 (`evt-1220`); Hurricane Milton, 2024 (`evt-1223`).

**Photographs.** Aim for two to four an event where cleared ones exist. The catalogs hold several hundred cleared photographs, including many from 1945 to 1965 that the page does not use. Leads:

- 1946 to 1959: aerials `ast-4241` to `ast-4251`, `ast-4253` to `ast-4255`, `ast-4271`; hospital `ast-9306`, `ast-9307`; the pool in 1947, `ast-13274`.
- Bridges: the old one in 1957, `ast-4261`; construction, `ast-13111` and `ast-13112`. Those two are dated only "about 1970", so find out which work they show before using them with 1966.
- Coliseum: `ast-0057`, `ast-0058`. Flooded street, 1970s: `ast-9227`, `ast-9228`. Yacht club from the air, about 1980: `ast-13674`, `ast-13675`.

Lead with a picture of the event itself. If a picture is from another date, put the date in the caption's first words. If it does not help explain the event, drop it. For the first event, lead with a map of the two islands and show the 1924 aerial second. Check the licence on each University of South Florida item's own page, because `cfl-4204` is open. The 1966 crash photographs are non-commercial, so they stay links.

**Video.** Put the clips from `src/content/linked-videos.ts` on their events: the C-17, Helene, the 2023 flooding, the 1948 air show, the 2024 history tour, and the "Then and now, from the air" film. Use the existing click-to-play player, so nothing loads from YouTube until the reader asks. Give it a still from the site's own cleared photographs, not YouTube's thumbnail, and show the title, source and date. Search for more real footage and list what you find with its owner and terms. Do not add any without a confirmed match.

**Charts.** Draw them from the data as SVG on the server, like the two in `src/components/timeline/figures.tsx`, with a title that states the finding, labels on the chart, and a text alternative. Read the `dataviz` skill first if you have it.

| Chart | Data | Watch out for |
| --- | --- | --- |
| The two islands, outlined, with their acres | `research/geography/predevelopment/natural-islands.geojson`, `clm-9906` | Label any outline of today's island as today's |
| Lots with a building: 1938-39, 1957, 1965, 1976, 1982, 1984, 1995 | `research/datasets/timeline/lot-buildout-summary.csv`, "Whole island" rows | Readings of aerials against today's 1,986 lots. Show the unclear lots. The 1957 count is probably high (`cfl-5202`). The dip in 1982 is unclear lots, not lost houses |
| High water at the East Bay gauge: Ian, Idalia, Debby, Helene, Milton | `research/datasets/storms/storm-history.csv` | Compare one gauge with itself only. Earlier storms were read at other stations. Milton pulled the bay down instead of raising it, so show its low as well |
| Demolition permits a year, 2005 to 2026 | `research/datasets/storms/demolitions/demolitions-by-year.csv` | 41 in 2024, 129 in 2025. 2026 is a part year. A permit is not a demolition |
| House prices over time | the data behind `/values` | Say whether prices are adjusted for inflation |

Add a chart only where it explains something. Two numbers make a sentence, not a chart.

**Writing.** Plain words, short sentences, no em or en dashes, none of the phrases in `copy-rules.json`, no mood lines. If something is not known, leave it out.

## Rules that change, and rules that do not

The owner's request overrides these older decisions. Change the code, the tests and `DECISIONS.md` together, and mark the old entries superseded:

- Titles of 2 to 6 words, and text of two sentences and 45 words at most (`scripts/compile-timeline.mjs`, "9. Copy", and `tests/timeline.test.ts`).
- Exactly 25 main events, and the sentence at the top that says so.
- One photograph, chart or link an event. Replace the single `photo_state` with an ordered list of media: photographs, charts, videos and links.
- The browser test that wants the first photograph at least 30 percent visible in the first window. Test instead that the first event's date and title are visible before its picture.

These stay:

- Every number is backed by a cited claim. Every photograph is cleared and credited. Disputes stay under "View sources". Nothing from a private source is published.
- No photograph files in Git. Do not edit `research/` to make a card pass.
- The page reads fully without scripts, on a phone, by keyboard and with a screen reader. Nothing jumps as pictures load.
- Longer text must not bloat the header search. Check the size of what `src/content/timeline-index.ts` ships before and after.

If a check fails because of a rule in the second list, fix the content, not the check.

## Phase 4. Check and hand over

- Look at your own screenshots, every period, at 1440, 1280 and 390 px. Fix what you see.
- Take one screenshot from the middle of the page. If a stranger could not name the period and the event from it, the design has failed.
- Read only the titles in order. If they do not tell the history, rewrite them.
- Run `npm run typecheck`, `npm test`, `npm run build` and `npm run test:e2e`. Report failures with their output.
- Update `DECISIONS.md` and `PROGRESS.md`. Commit in focused batches and push the branch. Do not open a pull request or deploy.

Finish with a short report: what changed, before and after pictures, a count of words, photographs, videos and charts before and after, events you could not illustrate, and the owner's decisions.

## Decisions for the owner

Ask these at the end, with a recommendation. Work around them until then.

1. May the timeline show the 1938, 1957 and 1982 aerials now in private storage? The 1957 frame (`ast-4204`) is public domain and would be the strongest picture on the page.
2. The 1931 Sanborn maps enter the public domain on 1 January 2027. Add them?
3. Cleared photographs of the island today are scarce. Can the owner supply about ten: the bridges, the Village, the pool, the hospital tower, the airport, raised new houses?
4. Should the site record short silent clips from its own 3D map and storm replay, for events with no footage? State the file sizes.
