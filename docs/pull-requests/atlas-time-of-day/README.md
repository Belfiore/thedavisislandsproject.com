# Atlas time of day: the clock, the control, the light and the night

Branch `fable/atlas-time-of-day`, stacked on `fable/atlas-fidelity` (it started from `5981e26`).
Today's map is drawn at the time of day in Tampa, or at a time the reader chooses. Map life (cars,
people, boats under way, aircraft) has not landed, so this is the clock, the control, the lighting
and the night, with the day's rhythm and the event list as data and pure functions. **There is no
traffic system here**, by the brief's own instruction for this case: nothing exists yet for a
schedule of cars and people to drive, and inventing movers in this pull request would put
unreviewed, uncounted activity on a map whose rule is that nothing is presented as a count.

Everything was drawn and checked on a machine with no graphics card (Chrome on SwiftShader). No
frame time in this document was measured on a real card; the table at the end is left for the
measured figures.

## What a reader gets

- **A clock over the map** (`DayClock` in `src/atlas/island-time.tsx`), on today's island and
  today's Village only. Closed it is one chip: the time ("9:00 PM"), the part of the day (Night,
  Dawn, Golden hour, Day, Dusk) and whether the map is live or showing a chosen time. Open it has a
  slider over the day, marks and text for that date's sunrise and sunset, six quick times (Dawn,
  Morning, Lunch, Afternoon, Sunset, Night; Sunset is the computed one), a day stepper (previous
  day, next day, Today, within twelve months of today either side) and "Now".
- **It opens live.** With no time in the address the map follows the real time in Tampa
  (America/New_York, daylight time included) and is drawn again once a minute by the clock's one
  timer. See "Three addresses" below: this is the one place this branch does not do what the
  integration note asked, and it is one constant.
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
  of day. Earlier years keep the fixed sun and their still look, pixel for pixel.

## Three addresses

| Address | What is drawn |
| --- | --- |
| no `at` | Live: the real time in Tampa. |
| `?at=2026-12-19T21:00` | That time on the island's clock (Tampa wall time, not UTC). A time in the hour the spring skips moves forward to the first real time; a time in the repeated autumn hour means its first occurrence. A date more than twelve months from today is brought back to the edge. |
| `?at=fixed` | The fixed sun the atlas had before it had a clock, with nothing lit. This is the light of the fidelity pull request's pictures. |

The brief (D1) says the default is live. The integration note for this branch said that with no
time chosen the scene must look exactly as `fable/atlas-fidelity` does. Both are kept, at two
levels: the **scene** given no time draws the fixed sun (that is what a past year gets, and what
`?at=fixed` asks for), and the **page** opens live. The page's choice is `opensLive` in
`src/atlas/day-clock.ts`; setting it to `false` opens the atlas under the fixed sun and leaves the
real time to the "Now" button.

Checked: the Village close-up at `?at=fixed` on this branch against a build of the commit the
branch started from, same view, level 0, reduced motion. With the pin label hidden in both, the
two pictures are identical in every pixel.

Because the page is live by default, anything that takes pictures or measurements has to say which
light it wants. `address()` in `scripts/atlas-bookmarks.mjs` now adds `at=fixed` unless the query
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
  sun casts nothing (`casts` is false from just under the horizon down). A scrub across
  the day redraws them as it goes; a live map redraws them about once a minute by day.
- **A change of time rebuilds nothing.** It sets light values, two numbers on the shared surface
  shader (`atlasLit`, `atlasGlow`) and, in the Village after dark, one number on the lamp mesh.

### The night was lifted once

At the rig's first night strengths (sky light 0.74 on the map, 0.98 on the walk) the whole island
at 9 PM was a dark shape on black water: pins and names read, roofs and streets did not. The night
sky light is now 1.2 and 1.55 and the water's night tone `#2b3a5a`, which is brighter than a real
night and still under a fifth of the day's sky light. The whole island at night is still the
weakest picture of the set; `nightlight` in `src/atlas/light.ts` is the place to move it.

## What is record and what is dressing

| Thing | Standing |
| --- | --- |
| The sun's height and direction, sunrise, sunset, twilight, the part of the day | Computed for the date and place from `sunAt()`; sunrise and sunset agree within two minutes with NOAA's method worked independently in `tests/sun-times.test.ts` (the published tables could not be fetched from this machine). |
| Buildings, streets, trees, docks | Today's, on every date. The clock never backdates or forward-dates geometry, and the panel says so. |
| Which street lamps exist | Record: the Village street survey's lights whose form is a lantern or a cobra head, three of thirteen. The nine poles only the lidar found and the one plain shaft are not lit, and no lamp anywhere else on the island is mapped, so none is lit. |
| That those lamps are on after dark, their colour, brightness and the pool on the ground | Dressing. No lighting survey stands behind it. |
| Lit windows | Dressing. Each modelled pane has a fixed place in the order panes come on and go off, and the share lit follows the hour (`modelledLit()` in `src/atlas/day-clock.ts`, from `litShare()` in `src/atlas/day-rhythm.ts`). It is not a count of anything. |
| Boats away from their docks, lights on docked boats | Dressing, and not drawn on this branch: see "When the boats land". |
| The event label | Record of a listing, with its status (held, listed, planned) and sources in `src/atlas/calendar.ts`. |

The note beside the control reads: "The buildings are today's on every date. Time-of-day activity
and night lights are illustrative: they follow described and assumed daily patterns, not counts,
logs or a schedule." The About page's "Reading the map" carries the same sentence and says which
lamps glow and why no others do.

## The day's rhythm, and where each pattern comes from

`src/atlas/day-rhythm.ts` holds twelve patterns as data, each with the basis the brief gives it.
Nothing on the map moves by them yet; "applied today" means only that lit windows or the light
follow the hour the pattern describes.

| Pattern | Basis | On the map today |
| --- | --- | --- |
| Early morning | plausible assumption | applied (lights) |
| Weekday morning commute and school run | plausible assumption | data only |
| Lunch | described by the owner | data only |
| Working hours | plausible assumption | data only |
| Older residents | described by the owner; the timing is a plausible assumption | data only |
| Afternoon | **no basis stated in the brief**: held as a plausible assumption, illustrative | applied (lights) |
| Cruise departures | **no basis stated in the brief**: held as a plausible assumption, illustrative | not drawn |
| Sunset | from research, and described by the owner | data only |
| Evening | plausible assumption | applied (lights) |
| Night | plausible assumption | applied (lights) |
| Tampa General | **no basis stated in the brief**: held as a plausible assumption, illustrative | applied (lights) |
| Ordinary daytime | plausible assumption, **illustrative** | data only |

The three patterns the brief gives no basis for carry `unstated: true` in the data and stay marked
illustrative, as does "Ordinary daytime". None of the twelve is a count, a log or a timetable.

One simplification is visible: Tampa General's windows follow the same share as every other
modelled pane. The hospital has a habit of its own in the data (`litShare(at, 'hospital')`), but
its panes share one mesh and one shader value with the rest, so it cannot yet be drawn apart.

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
brief of 2026-12-20 gives them, and each record says so in its `checked` field. They should be
read again before the label is relied on.

Yacht club racing is not in the list. The brief asks for its days and hours from the Davis Island
Yacht Club's published calendar; that calendar was not available, and race dates are not to be
worked out from the moon.

## Night, and what it costs to draw

- No full-screen pass was added.
- **One draw call is added at night, and only in the Village close-up:** the lamp glow, one mesh
  of two quads a lamp (a pool on the ground and a halo at the head) for three lamps, 36 vertices.
  It is not in the scene by day, on the whole-island view or in a past year.
- Lit windows cost no draw call: the glass was already drawn, and its shader already had the lamp
  term, which was 0.
- Lettering and painted lines, which take no light, are dimmed after dark by setting their
  materials' colour. Nothing is traversed by day.
- The shadow pass is skipped once the sun casts nothing.

| Bookmark | Day, fixed sun | 9 PM | Draw calls day / night |
| --- | --- | --- | --- |
| Whole island | _to be measured_ | _to be measured_ | _to be measured_ |
| Village | _to be measured_ | _to be measured_ | _to be measured_ |
| Marina | _to be measured_ | _to be measured_ | _to be measured_ |
| Residential | _to be measured_ | _to be measured_ | _to be measured_ |
| Walk | _to be measured_ | _to be measured_ | _to be measured_ |

`scripts/profile-atlas.mjs` was not run for this branch.

## What the pictures showed

Taken at 1440 by 900 on SwiftShader, Saturday, December 19, 2026 (sunrise 7:16 AM, sunset 5:38
PM), plus a phone at 390 by 844.

- **12:30 PM, Village and marina.** The fidelity day: survey colours, the same shadows turned to
  the midday sun. Nothing worse than the fixed-sun picture.
- **5:25 PM (golden hour), Village and marina.** Warm, low light, long soft shadows, colours
  muted. Reads well in both.
- **7:00 AM, Village.** Sixteen minutes before sunrise, and it reads as night with the lamps and
  some windows on. True to the sun's height, but a reader may expect "dawn" to look lighter than
  this.
- **9:00 PM, Village.** Dark navy map, roofs and streets still told apart, pale lit windows on
  the shopfronts and the larger blocks, two warm pools under the lanterns near 230 and 232 East
  Davis. Harder to read than day.
- **9:00 PM, marina.** Near-black water, pale boats, dark land. No boat shows a light.
- **9:00 PM, whole island.** The weakest picture. After the lift the island's streets, canals and
  roofs can be made out and every pin and name reads, but it is far darker than the day map, and
  the houses show no lit windows because houses have no modelled windows.
- **Phone, 9:00 PM, clock open.** The panel stands above the years with a record and under the
  notes at the top; every control is 44 px high; nothing is wider than the page. While it is open
  it covers the middle of the map, including the lower map buttons. Closed, the chip and "Now"
  end short of the pins at the island's south end in the opening view.

## Not done

- **Lit windows on houses.** Houses have no modelled windows, so the residential island is dark
  at night apart from its larger blocks. The brief asks the wall shader to draw them where windows
  are not modelled; that is a change to the shared surface shader and the building mesh, and it
  has to leave the surveyed Village fronts alone.
- **Moonlight.** Optional in the brief; not built.
- **Tampa General's own window habit**, as above.
- **Reflections of lights in the water** at night.
- **Navigation and anchor lights, boats under way, traffic, people, aircraft.** There are no
  movers.
- **Yacht club racing**, as above.
- **Boats away and dock lights** are wired but have nothing to call on this branch.
- The full browser suite and the frame profile were not run on this branch. The unit suite (382
  tests) and the clock's own browser checks (5) pass.

## When the boats land

`scene.ts` already asks the marina, if it offers them, for two things, and does nothing if it does
not:

- `docks.away(isAway)`: once a minute, and when the mode changes, with
  `(index) => boatAway(index, at) > 0.5` from `day-rhythm.ts`, or `() => false` with no time of
  day. If it returns true the shadows are drawn again.
- `docks.lights(share)`: every time the light is set, with the rig's `lamps` (0 by day, 1 at
  night) times `dockLights` (0.12, in `day-clock.ts`). If the marina means something else by
  `share`, such as a brightness for every boat, change the call, not the constant's meaning.

## The kept picture is out of date on the branch below

`tests/browser/atlas-light.spec.ts` fails on this branch, and it fails the same way on a build of
the commit the branch started from: 7.5 to 8.6 of 255 mean difference against a limit of 2.5. The
kept picture was drawn before the leaf crowns and the surface grain. It needs drawing again on
`fable/atlas-fidelity` with `UPDATE_GOLDEN=1`; it was left alone here so the two branches do not
both change one binary file.

A second, smaller thing in that test: the canvas's neighbours are hidden once, as soon as the
canvas shows, and the "The Village" pin label sometimes arrives after that and stays in the
picture. It moves the mean by about 1 of 255, inside the limit, but it makes two runs of one build
differ.

## Tests

- `tests/day-clock.test.ts` (7): the address's `at`, both ways and at the clock changes; the rig
  by the hour (midday equals the fixed-sun rig apart from direction, sunset warm and weak, 9 PM
  with no sun, no shadows and the lamps on); which panes are lit and that they come on and go off
  in a fixed order; the words beside the control; the event label inside and outside its window;
  the lamps (lantern and cobra only, one mesh).
- `tests/atlas-loop.test.ts`: one more, for a frame drawn at once in place of the one waiting.
- `tests/browser/day-clock.spec.ts` (5): keyboard, address, quick times, the day stepper, Escape,
  "Now", the event label, no clock in a past year, `at=fixed`, the text with no WebGL, and sizes at
  390 px.
- With the data commits' own tests: `npm test` runs 382 and all pass. `npx tsc --noEmit -p .` is
  clean. `npm run build` succeeds.
