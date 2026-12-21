# Atlas time of day: the clock, the control, the light and the night

Branch `fable/atlas-time-of-day`, stacked on `fable/atlas-fidelity`. Today's map is drawn at the
time of day in Tampa, or at a time the reader chooses. Map life (cars, people, boats under way,
aircraft) has not landed on `main`, so this is the clock, the control, the lighting and the night,
with the day's rhythm and the event list as data and pure functions. The rhythm is applied only to
what the fidelity work already drew: lit windows, the three surveyed lamps, and the boats at their
docks, which are in their berths or away and dark or lit. **There is no traffic system here**, by
the brief's own instruction for this case: nothing moves along a street, a channel or a flight path,
and inventing movers in this pull request would put unreviewed, uncounted activity on a map whose
rule is that nothing is presented as a count.

Every figure and every picture here was made on a machine with no graphics card (Chrome on
SwiftShader, four cores). No frame time in this document was measured on a real card. What the
figures can say is how one build compares with another on the same machine in the same quarter of
an hour; what a frame costs on a reader's phone they cannot say.

## What a reader gets

- **A clock over the map** (`DayClock` in `src/atlas/island-time.tsx`), on today's island and
  today's Village only. Closed it is one chip: the time ("9:00 PM"), the part of the day (Night,
  Dawn, Golden hour, Day, Dusk) and whether the map is live or showing a chosen time. Open it has a
  slider over the day in five-minute steps, marks and text for that date's sunrise and sunset, six
  quick times (Dawn, Morning, Lunch, Afternoon, Sunset, Night; Dawn and Sunset are computed for the
  date), a day stepper (previous day, next day, Today, within twelve months of today either side)
  and "Now".
- **It opens live.** With no time in the address the map follows the real time in Tampa
  (America/New_York through `Intl`, daylight time included) and is drawn again once a minute by the
  clock's one timer.
- **A chosen time is in the address** as `?at=2026-12-19T21:00`, Tampa time, so a link or a
  picture shows the same light every time.
- **Keyboard and screen reader.** Every control is a button or a range input, at least 44 px each
  way. On the slider, left and right are five minutes, Page Up and Page Down an hour, Home and End
  the ends of the day. Escape closes the panel and returns to the chip. A settled time is announced
  in words ("9:00 PM, Saturday, December 19, 2026. Night. A chosen time."); live mode is announced
  once, not every minute.
- **Reduced motion.** The time is never eased: a change of time is one new picture. Nothing in
  this branch moves on its own.
- **Without WebGL** the clock is a line of text over the fallback ("9:00 PM in Tampa · Night"),
  with the event label when there is one.
- **A past year has no clock.** The year control decides: only when it is on today is there a time
  of day. Earlier years keep the fixed sun and their still look.

## Three addresses

| Address | What is drawn |
| --- | --- |
| no `at` | Live: the real time in Tampa. |
| `?at=2026-12-19T21:00` | That time on the island's clock (Tampa wall time, not UTC). A time in the hour the spring skips moves forward to the first real time; a time in the repeated autumn hour means its first occurrence. A date more than twelve months from today is brought back to the edge. |
| `?at=fixed` | The fixed sun the atlas had before it had a clock, with nothing lit. This is the light of the fidelity pull request's pictures. |

The scene given no time draws the fixed sun (that is what a past year gets, and what `?at=fixed`
asks for), and the page opens live, as D1 asks. The page's choice is one constant, `opensLive` in
`src/atlas/day-clock.ts`; set to `false` it opens the atlas under the fixed sun and leaves the real
time to the "Now" button.

Because the page is live by default, anything that takes pictures or measurements has to say which
light it wants. `address()` in `scripts/atlas-bookmarks.mjs` adds `at=fixed` unless the query
carries an `at`, so `atlas-screenshots.mjs` and `profile-atlas.mjs` keep drawing what they drew,
and the kept-picture test (`tests/browser/atlas-light.spec.ts`) asks for `at=fixed`.

## How the light follows the clock

- One clock (`src/atlas/clock.ts`) and one drawing loop (`src/atlas/loop.ts`), adopted by
  `src/atlas/scene.ts` in place of its own frame handle. The loop reads the clock once a frame.
  There is no second `requestAnimationFrame`, no interval and no clock for a layer. The one timer
  is the clock's, set for the next minute, re-armed only by a paint, stopped while the page is
  hidden.
- The sun comes from `sunAt()` (`src/atlas/sky.ts`) and goes through the light rig that the
  fidelity work added (`rig()` in `src/atlas/light.ts`). For a sun 24 degrees up or more the rig
  returns the fixed-sun day's values exactly, with only the direction moving, so survey colours
  stay true through the middle of the day. Below that the sun warms and weakens, the haze closes
  in, and under the horizon the sky's light falls to the night's.
- **Shadows** are drawn again only when the sun has moved 0.2 degrees, and not at all once the
  sun casts nothing. A scrub across the day redraws them as it goes; a live map redraws them about
  once a minute by day.
- **A change of time rebuilds nothing.** It sets light values, three numbers on the shared surface
  shader (`atlasLit`, `atlasGlow`, `atlasHomes`), one colour shared by every piece of lettering
  and, in the Village after dark, one number on the lamp mesh. The boats are the one thing with
  vertices that change: once a minute at most, and only when a boat has left or come back, the
  marina rewrites that boat's corners in the buffer it already has (`away()` in
  `src/atlas/marina.ts`). No geometry is made or thrown away.

### The night was lifted once

At the rig's first night strengths (sky light 0.74 on the map, 0.98 on the walk) the whole island
at 9 PM was a dark shape on black water: pins and names read, roofs and streets did not. The night
sky light is now 1.2 and 1.55 and the water's night tone `#2b3a5a`, which is brighter than a real
night and still under a fifth of the day's sky light. `nightlight` in `src/atlas/light.ts` is the
place to move it.

## What is record and what is dressing

| Thing | Standing |
| --- | --- |
| The sun's height and direction, sunrise, sunset, twilight, the part of the day | Computed for the date and place from `sunAt()`; sunrise and sunset agree within two minutes with NOAA's method worked independently in `tests/sun-times.test.ts` (the published tables could not be fetched from this machine). |
| Buildings, streets, trees, docks | Today's, on every date. The clock never backdates or forward-dates geometry, and the panel says so. |
| Which street lamps exist | Record: the Village street survey's lights whose form is a lantern or a cobra head, three of thirteen. The nine poles only the lidar found and the one plain shaft are not lit, and no lamp anywhere else on the island is mapped, so none is lit. |
| That those lamps are on after dark, their colour, brightness and the pool on the ground | Dressing. No lighting survey stands behind it. |
| Lit windows where panes are modelled (the Village's shopfronts, the window rows of the larger blocks) | Dressing. Each pane has a fixed place in the order panes come on and go off, and the share lit follows the hour (`modelledLit()` in `src/atlas/day-clock.ts`). It is not a count of anything. |
| Lit windows on houses and small blocks | Dressing, drawn by the wall's shader on walls that have no modelled windows (D13). Their number, place and size are a rule (`baysOf()` in `src/atlas/surface.ts`); no house's windows are surveyed. Nothing is added to the building: by day the wall is the plain wall it was. Garages, hangars, the hospital's main complex and buildings under 45 square metres are left dark (`lamplit()` in `src/atlas/street/surround.ts`). |
| Boats away from their berths by day | Dressing. Which boats and when is a rule (`boatAway()` in `src/atlas/day-rhythm.ts`): more out on a weekend afternoon than on a weekday, all home by half an hour after sunset. A boat that is out leaves an empty berth; none is drawn under way. |
| Lights on boats | Dressing. Three in ten of the cruisers and sloops afloat show a lit cabin, and every boat at a mooring a masthead lamp (`lampShare` in `src/atlas/marina.ts`). Docked boats are mostly dark, as D15 asks. |
| The event label | Record of a listing, with its status (held, listed, planned) and sources in `src/atlas/calendar.ts`. |

The note beside the control reads: "The buildings are today's on every date. Time-of-day activity
and night lights are illustrative: they follow described and assumed daily patterns, not counts,
logs or a schedule." The About page's "Reading the map" carries the same sentence, says which
lamps glow and why no others do, and says that a lit window on a house, an empty berth, a lit cabin
and a masthead lamp are drawn by rule and stand for no real window, household or boat.

## The day's rhythm, and where each pattern comes from

`src/atlas/day-rhythm.ts` holds twelve patterns as data, each with the basis the brief gives it.
Nothing on the map moves by them; "applied" means that lit windows, the boats at their docks or
the light follow the hour the pattern describes.

| Pattern | Basis | On the map today |
| --- | --- | --- |
| Early morning | plausible assumption | applied (lights) |
| Weekday morning commute and school run | plausible assumption | data only |
| Lunch | described by the owner | data only |
| Working hours | plausible assumption | data only |
| Older residents | described by the owner; the timing is a plausible assumption | data only |
| Afternoon | **no basis stated in the brief**: held as a plausible assumption, illustrative | applied (lights; boats away) |
| Cruise departures | **no basis stated in the brief**: held as a plausible assumption, illustrative | not drawn |
| Sunset | from research, and described by the owner | applied (boats home by half an hour after it) |
| Evening | plausible assumption | applied (lights) |
| Night | plausible assumption | applied (lights) |
| Tampa General | **no basis stated in the brief**: held as a plausible assumption, illustrative | applied (lights) |
| Ordinary daytime | plausible assumption, **illustrative** | data only |

The three patterns the brief gives no basis for carry `unstated: true` in the data and stay marked
illustrative, as does "Ordinary daytime". None of the twelve is a count, a log or a timetable.

One simplification is visible: Tampa General's windows follow the same share as every other
modelled pane. The hospital has a habit of its own in the data (`litShare(at, 'hospital')`), but
its panes share one mesh and one shader value with the rest, so it is not drawn apart.

## Events

Three events are in `src/atlas/calendar.ts`. When the chosen time falls inside one, its name, date
and a few words appear as a label by the clock. **Every event is a label only: nothing is animated
or drawn for an event.**

| Event | Window (Tampa time) | Status | Sources as recorded |
| --- | --- | --- | --- |
| Gasparilla invasion | Sat, Jan 31, 2026, 11:30 AM to 1 PM | held | The owner's brief |
| Holiday Lighted Boat Parade | Sat, Dec 19, 2026, 6:15 to 8:30 PM | listed | City of Tampa's event page; Tampa Riverwalk calendar. The two disagree on the end, and the conflict is kept in the record. The parade is on the Hillsborough River, outside this map, and the label says so. |
| Gasparilla invasion | Sat, Jan 30, 2027, 11:30 AM to 1 PM | planned | Gasparilla Pirate Fest schedule; City of Tampa's 2027 parade page; the Coast Guard's regulation for the marine parade |

**None of these sources was read again in the sessions that wrote this branch.** The official
pages cannot be reached from the machine it was written on. The dates and hours are as the owner's
brief of 2026-12-20 gives them, and each record says so in its `checked` field. D20 asks for
verified dates only: by that rule these three are **not verified by this work**, and they should be
read again at their sources before the label is relied on or the branch is merged. If that cannot
be done, emptying the list in `calendar.ts` removes the label and nothing else.

Yacht club racing is not in the list. The brief asks for its days and hours from the Davis Island
Yacht Club's published calendar; that calendar was not available, and race dates are not to be
worked out from the moon.

## What it costs to draw

Measured with `scripts/profile-atlas.mjs`, production builds, the full quality level forced
(`atlaslevel=0`, the heaviest the atlas draws; this machine would itself ship the lightest), one
frame with its shadows drawn afresh, median of 10, each run a fresh page. The fidelity build and
this branch were run one after another at each bookmark. The 8 AM and 5 PM columns come from a
second pass a few minutes later, whose own fixed-sun figures were 221, 370, 750, 179 and 239 ms on
the desktop and 153, 243, 202, 132 and 156 on the phone. The base column is `main` from the
fidelity pull request's final run, earlier the same day. Times are Wednesday, December 16, 2026.

**1440 by 900: one frame with its shadows drawn afresh, ms (median of 10)**

| Bookmark | Base (`main`) | Fidelity build, fixed sun | This branch, fixed sun | 8:00 AM | 12:30 PM | 5:00 PM | 9:00 PM |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---:|
| Whole island | 214 | 217 | 216 | 218 | 222 | 215 | 171 |
| Village | 447 | 355 | 358 | 367 | 351 | 339 | 225 |
| Walk | 837 | 747 | 765 | 840 | 770 | 796 | 650 |
| Marina | 197 | 178 | 183 | 188 | 187 | 183 | 134 |
| Residential | 296 | 231 | 237 | 232 | 236 | 231 | 149 |
| 1952 | 126 | 104 | 102 | n/a | n/a | n/a | n/a |

**1440 by 900: draw calls a frame, shadow pass included**

| Bookmark | Base (`main`) | Fidelity build, fixed sun | This branch, fixed sun | 8:00 AM | 12:30 PM | 5:00 PM | 9:00 PM |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---:|
| Whole island | 98 | 98 (45) | 98 (45) | 98 (45) | 98 (45) | 98 (45) | 53 (0) |
| Village | 98 | 97 (41) | 97 (41) | 101 (45) | 100 (44) | 100 (44) | 57 (0) |
| Walk | 140 | 137 (136) | 137 (136) | 142 (141) | 140 (139) | 138 (137) | 104 (103) |
| Marina | 62 | 62 (24) | 62 (24) | 66 (28) | 75 (37) | 64 (26) | 39 (0) |
| Residential | 55 | 55 (25) | 55 (25) | 56 (26) | 54 (24) | 62 (32) | 30 (0) |
| 1952 | 12 | 13 (1) | 13 (1) | n/a | n/a | n/a | n/a |

**390 by 844: one frame with its shadows drawn afresh, ms (median of 10)**

| Bookmark | Base (`main`) | Fidelity build, fixed sun | This branch, fixed sun | 8:00 AM | 12:30 PM | 5:00 PM | 9:00 PM |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---:|
| Whole island | 146 | 153 | 155 | 151 | 150 | 154 | 116 |
| Village | 315 | 243 | 234 | 242 | 246 | 240 | 164 |
| Walk | 269 | 207 | 209 | 236 | 209 | 213 | 152 |
| Marina | 150 | 137 | 138 | 133 | 142 | 137 | 99 |
| Residential | 197 | 160 | 158 | 162 | 163 | 161 | 109 |
| 1952 | 64 | 57 | 58 | n/a | n/a | n/a | n/a |

**390 by 844: draw calls a frame, shadow pass included**

| Bookmark | Base (`main`) | Fidelity build, fixed sun | This branch, fixed sun | 8:00 AM | 12:30 PM | 5:00 PM | 9:00 PM |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---:|
| Whole island | 98 | 98 (45) | 98 (45) | 98 (45) | 98 (45) | 98 (45) | 53 (0) |
| Village | 98 | 97 (41) | 97 (41) | 101 (45) | 100 (44) | 100 (44) | 57 (0) |
| Walk | 87 | 85 (35) | 85 (35) | 90 (40) | 88 (38) | 86 (36) | 51 (0) |
| Marina | 61 | 61 (23) | 61 (23) | 66 (28) | 74 (36) | 64 (26) | 39 (0) |
| Residential | 53 | 53 (25) | 53 (25) | 54 (26) | 52 (24) | 60 (32) | 28 (0) |
| 1952 | 12 | 13 (1) | 13 (1) | n/a | n/a | n/a | n/a |

Draw calls are given with the off-screen ones in brackets: the shadow pass, and on a wide screen at
the full level the walk's contact-shade pass too.

What the figures say:

- **Under the fixed sun this branch draws what the fidelity branch draws.** Same draw calls, same
  triangles, same number of shader programs and textures, frame times within 3% either way at
  every bookmark and size. A past year is untouched (13 draw calls, 102 against 104 ms).
- **Night costs less than day at every bookmark** (D16): 15 to 37% less frame time, 23 to 45 fewer
  draw calls. Once the sun casts nothing the shadow pass is not drawn, which pays for the lit
  windows and the lamp glow several times over. No full-screen pass was added, on a phone or
  anywhere else.
- **Lit windows cost no draw call.** Modelled panes were already drawn, and the house windows are
  a few lines in the wall shader that run only while `atlasGlow` is above zero. The walls carry
  three more bytes a corner for them (the `bay` attribute): 0.3 MB of buffers at the marina
  bookmark (17.7 against 17.4 MB), 8 more buffer objects.
- **One draw call is added at night, and only in the Village close-up:** the lamp glow, one mesh
  of two quads a lamp for three lamps, 36 vertices.
- **A moving sun changes what the shadow pass takes in, and this is over the base's draw calls at
  some hours.** Which squares of roofs and trees fall inside the light's box depends on where the
  sun stands. Against `main`'s count the most measured was 13 more at the marina at 12:30 PM (75
  against 62), 7 more on the residential street at 5 PM, 3 more in the Village and 2 or 3 more on
  the walk at 8 AM. All of it is in the shadow pass. In the map views it costs nothing that can be
  measured: every daytime frame time is within 5% of the fixed sun's, and under `main`'s. This is
  the documented allowance the budget asks for; it is not paid for by a saving in draw calls by
  day, only at night.
- **A low morning sun costs more on the walk.** At 8 AM the walk's frame took 817 ms against 739
  under the fixed sun on the desktop and 234 against 200 on the phone (medians of three
  alternations): 11% and 17% more. At 5 PM it was 4% and 7% more. Against `main`'s walk (837 and
  269) that is level on the desktop and 13% under on the phone, so it is inside the budget, but it
  spends most of what the fidelity work saved on the walk at the full level at that hour. At 9 PM
  the same frame takes 650 ms with no shadow pass, so the extra is in the shadow pass; the likely
  cause is that a low sun sees walls face on and fills far more of the shadow map, but that was
  not measured. Shortening the light's box along its own length was tried and changed neither the
  draw calls nor the time, so it was taken out again. At the level this machine ships, 8 AM on the
  walk was 159 against 154 ms and 101 against 95.
- **First frame.** Between 1.4 and 2.1 s in every run, live sun or fixed, with no pattern between
  the builds beyond the run-to-run spread (single runs).
- **Script size.** All script on the page, gzipped: 1,115,676 bytes on the fidelity build, 1,130,446 here, 14,770 more (1.3%). The scene's own chunks: 161,248 to 161,761 (0.3%). The rest is the clock, the control, the rhythm and the event list.

Not measured: a scripted pan at night, and anything on a graphics card.

## What the pictures showed

Forty-four pictures are in this folder, all taken on SwiftShader at the full level
(`atlaslevel=0`): 1440 by 900 at one device pixel, 390 by 844 at the phone's own three, close-ups
at two. The weekday is Wednesday, December 16, 2026 (sunrise 7:14 AM, sunset 5:37 PM); the weekend
day is Saturday, December 19. Each was looked at. File names are `<time>-<day>-<view>-<size>.jpg`.

| Time | Pictures | What they show |
| --- | --- | --- |
| 7:00 AM weekday | `0700-weekday-*`: whole island and Village at both sizes, marina | Fourteen minutes before sunrise, and it reads as night: dark land, lit windows, water a dark red-brown from the dawn horizon. True to the sun's height, but darker than a reader is likely to expect from "7 AM". The chip says Dawn. |
| 12:30 PM weekday | `1230-weekday-*`: the same five | The fidelity day with the shadows turned to a low winter noon. Survey colours as under the fixed sun. Nothing worse than `fixed-village-desktop.jpg`. |
| Sunset weekday (5:35 PM) | `sunset-weekday-*`: the same five, the residential street and the walk | **The weakest daytime picture.** With the sun on the horizon the rig lets almost no direct light through, so there are no shadows and no warm light: land and roofs go a flat grey-brown and the water a dark brown. The walk fares better: a mauve sky over a grey street. The chip says Dusk. |
| 5:00 PM weekday | `1700-weekday-village-desktop.jpg`, `1700-weekday-overview-desktop.jpg` | Not asked for; added to show what the low sun looks like half an hour earlier: warm light, long soft shadows, colours muted but true. This is what a reader pressing "Sunset" probably hopes for. |
| 9:00 PM weekday | `2100-weekday-*`: the same five, the residential street and the walk; `2100-weekday-reduced-*` with reduced motion | Navy map, roofs and streets told apart. Warm windows on the shopfronts, the larger blocks and the houses; two warm pools under the lanterns near 230 and 232 East Davis. The walk at night is the best of the night pictures: shopfronts glowing behind the awnings. The whole island is the weakest: a dark shape with every pin and name readable and a faint warm speckle, well short of the day map for finding a street. Reduced motion draws the same picture. |
| 3:00 PM weekend | `1500-weekend-*`: the same five | A clear winter afternoon, shadows longer and to the north-east, colours a little paler than midday. |
| Live | `live-desktop-open.jpg`, `live-phone.jpg`, `live-phone-open.jpg` | Taken at 8:38 AM Tampa time on December 20: the chip reads "8:38 AM · Day · live", the panel's slider stands at the time, and "Today" is greyed. |

Close-ups (`close-*.jpg`, pins off):

- `close-2100-houses.jpg`: the wall shader's windows on houses. They read as lit rooms from
  this height. On a wall seen at a slant a window is a thin slanted bar, and every window is the
  same size.
- `close-2100-lamps.jpg`: one of the three surveyed lamps, its head and its pool on the paving.
- `close-2100-docks.jpg`: two cabins lit among eleven boats; the rest dark. The lit cabin is a
  pale cream strip, not a glow: it can be missed.
- `close-1230-weekday-docks.jpg` and `close-1500-weekend-docks.jpg`: **the same eleven boats in
  both.** The rule sends out 4 of the harbour's boats at 12:30 PM on that Wednesday and 12 at 3 PM
  on that Saturday, and none of them is at this dock. `0900-weekend-marina-desktop.jpg` beside
  `2100-weekday-marina-desktop.jpg` shows the rule at work: 23 boats are out at 9 AM on the
  Saturday, and the upper dock has two empty berths that are filled at night.

What is worse, or not as asked:

- **On a phone the open panel covers the middle of the map** (`live-phone-open.jpg`,
  `2100-phone-open.jpg`): about 220 of the map's 420 px, with the pins and names under it and the
  lower map buttons. D8 says the control must not cover the year dock, the map life toggle, labels
  or landmark pins. Closed, it covers none of them: the chip and "Now" sit over the island's
  south-west corner, clear of every pin in the opening view, and the years stay free. Open, it
  breaks D8 for pins and labels until it is closed, and it hides most of the light it is changing.
  The panel is already as short as its contents allow (no heading, no scale, the note
  cut at its colon). The fix is to dock the open panel under the map on a phone and not over it;
  that is a change to where the panel is rendered and was not made here.
- **Leaf cards show at night.** Lit from above by the night sky, the edges of the leaf cards are
  lighter than the dark heart of a crown, and every tree carries a pale speckled outline
  (`close-2100-houses.jpg`, `2100-weekday-walk-desktop.jpg`). By day the same edges are what makes
  a crown read as leaves.
- **Dawn and sunset water is brown** on the whole-island and marina views. The water takes the
  horizon's colour from the storm replay's sky; over a whole basin it reads as murky.
- **The "Sunset" quick time lands on the flat picture.** It goes to the computed sunset, which is
  the right time and the dullest light. Moving it twenty-five minutes earlier would give the
  5:00 PM look but would no longer be the sunset the panel prints beside it. Left as computed; it
  is one line in `quickPicks()` (`src/atlas/sun-times.ts`) either way.
- **Weekday and weekend look alike** except at the docks, because nothing else on the map follows
  the day of the week.

## Not done

- **Moonlight.** Optional in the brief; not built.
- **Tampa General's own window habit**, as above.
- **Reflections of lights in the water** at night.
- **Navigation lights, boats under way, traffic, people, aircraft.** There are no movers.
- **Yacht club racing**, as above.
- **Event dates read again at their sources**, as above.
- **A night pan and a real card** were not measured.

## Tests

Run on this machine, 2026-12-20, software rendering, on the final code of this branch (which
contains the fidelity branch).

- `npm run typecheck`: clean.
- `npm test`: 407 of 407.
- `npm run build`: succeeds.
- `npm run test:e2e` with `CHROME_CHANNEL=chrome SOFTWARE_GL=1`, twice: **150 of 152, then 151 of
  152.** `main` in the same hour: 146 of 146.

The failures:

1. `storm-theatre.spec.ts:293`, "both storms play through lightning on one loop, keep their
   context and do not grow", **in both full runs**:
   `expect(second.geometries).toBeLessThanOrEqual(first.geometries)`, expected at most 95,
   received 99. On this branch it passes alone, passes with the rest of its file (8 of 8) and
   passes with the machine loaded. On `main` it passes alone and in the full run, and **fails
   alone when the machine is loaded** (expected at most 95, received 97). The second count is 99
   in every failing run; it is the first that moves. The test takes its first count after four
   seconds of play, and on a renderer that takes hundreds of milliseconds a frame the replay gets
   a different distance in four seconds from one run to the next, so the view at that moment
   holds more or fewer of the roof squares the scene keeps (at most 16 out of view, two geometries
   each). That is a difference of what is in view, bounded by the cap, and not something left
   behind. It is still a red test in a full run here where `main` is green, so it is listed as
   this work's failure and was not edited, skipped or loosened. Taking the first count at a
   settled chapter, as the second is, would make it say the same thing on any machine.
2. `buildings.spec.ts:168`, "a photograph on a business card opens the gallery, and Escape closes
   only that", in the first full run only: a 45 s timeout waiting for the gallery's image. It
   fails the same way on `main` and on the fidelity build when run alone in the same minute, and
   passed in the second full run and in `main`'s full run. The picture comes from a host this
   machine's network refuses most of the time. Not from this work.

What the suites cover that this branch added:

- `tests/day-clock.test.ts`: the address's `at`, both ways and at the clock changes; the rig by
  the hour (midday equals the fixed-sun rig apart from direction, sunset warm and weak, 9 PM with
  no sun, no shadows and the lamps on); which panes are lit and that they come on and go off in a
  fixed order; the words beside the control; the event label inside and
  outside its window; the lamps (lantern and cobra only, one mesh).
- `tests/lit-walls.test.ts`: a wall has a window to a bay and a storey and none where there is
  no room; the bytes a corner carries; only an upright wall standing on the ground is given
  them; buildings whose windows are modelled are left alone.
- `tests/day-rhythm.test.ts`, `tests/calendar.test.ts`, `tests/sun-times.test.ts`,
  `tests/clock.test.ts`, `tests/atlas-loop.test.ts`: the rhythm, the events, sunrise and sunset
  against NOAA's method, the one clock, and the one loop with its one minute timer.
- `tests/browser/day-clock.spec.ts` (5): keyboard, address, quick times, the day stepper, Escape,
  "Now", the event label, no clock in a past year, `at=fixed`, the text with no WebGL, and sizes
  at 390 px.
- `tests/browser/atlas-light.spec.ts` asks for `at=fixed` and passes against the picture kept by
  the fidelity branch.
