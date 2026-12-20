# Atlas map life: things move on today's island

Branch `fable/atlas-map-life`, from `fable/atlas-time-of-day` at `5d32388`. Today's island now has
cars on the bridges and the boulevard, golf carts on the island's streets, people walking, jogging,
cycling and walking dogs, boats that leave their berths and come home, boats passing in the
channel, a water taxi, a race fleet in the yacht club's windows, light aircraft at Peter O. Knight
and an occasional helicopter on Tampa General's roof. How much of each is about follows the hour,
the day of the week and the date.

It is an illustration. Nothing that moves is a real car, boat, aircraft or person, nothing is a
count, a log or a schedule, and nothing is drawn for an earlier year.

Every figure and picture here was made on a machine with no graphics card (Chrome on SwiftShader,
four cores). No frame time in this document was measured on a real card. The figures say how this
branch compares with its base on the same machine, run alternately; they do not say what a frame
costs on a reader's phone.

## 1. What a reader gets

- **Cars** come on to the island over the inbound span of the Davis Islands bridges and leave over
  the outbound one, run down Davis Boulevard, turn into the Village, the hospital and the side
  streets, and stop. A weekday is quiet from about 2 to 5 AM, peaks about 7:15 AM, holds through
  midday and peaks higher from 4 to 6 PM. A weekend day starts later and is flatter.
- **Golf carts** keep to the island: they are routed on a street map that has no bridges in it.
  Fewer after dark, none late at night, slower than cars.
- **People**: walkers, joggers, dog walkers and cyclists on the Davis Island Trail, Severn Avenue,
  the residential kerbs and the southern recreation area. Joggers and dog walkers early, walkers
  morning and late afternoon, and a drift toward Davis Islands Beach before sunset.
- **The Village** has its own: people on its two pavements, about nineteen at lunch and fifteen
  in the evening, and cars standing in its marked spaces, about half of them taken at lunch and
  in the evening. Both sit on the street model's measured ground, between its kerbs and shop
  fronts and between its painted stripes.
- **Boats.** A docked boat that the day's rhythm sends out is seen to leave her berth, find her
  way down the canal or out of the basin, and come home; her berth is empty exactly while she is
  out. Boats pass in Seddon Channel, more at a weekend. A water taxi passes the northern tip in
  its hours. Kayaks keep near the shore. Toward sunset a few boats lie at anchor off the beach.
  A race fleet sails in the windows the brief gives and no others.
- **Aircraft** taxi from a stand, take off, fly a small circuit on the side given for the runway
  in use, land and taxi back, or leave and arrive over the bay. Mostly by day. After dark the
  runway's edge lights and a white and green beacon are drawn.
- **Helicopters** come to the two rooftop pads the scene already draws on Tampa General, stand a
  few minutes with the rotor running down, and leave. A few at night.
- **After dark**: headlights and tail lights, a white light on a boat, an aircraft's lights. None
  is a light source; all are soft additive quads.
- **One switch**, "Map life", in the open time panel beside the sunrise and sunset. On by default,
  kept in the address as `life=0` when off, worked by keyboard and by touch.
- **The notice** beside the time control now reads: "Movement, time-of-day activity and night
  lights are illustrative: the cars, boats, people and aircraft show plausible activity on today's
  roads and waterways from described and assumed daily patterns, not counts, logs, a schedule or
  live tracking." The About page says the same at more length, and that the helicopters follow no
  schedule and the roof pads are placed by the scene's dressing, not a survey.

No simulated object has a label and none can be selected.

## 2. Milestones

| Milestone | State |
| --- | --- |
| 1. Path infrastructure and mover framework | Done |
| 2. Road and pedestrian life | Done, except construction (below) |
| 3. Local marine life | Done |
| 4. Aviation and hospital helicopters | Done |
| 5. Commercial marine traffic (stretch) | Left out |
| 6. Historical life (stretch) | Left out |

**Left out, and why**

- **Construction crews.** The brief allows them only at a lot the scene already identifies as
  cleared or rebuilding. The scene identifies none, and no building may be changed to make one.
- **School buses and drop-off.** Excluded by the brief.
- **Commercial shipping and the Gasparilla invasion's route.** They need Harbour Island, the
  mainland and port shorelines and the charted channels. The atlas has only Davis Islands' own
  shore, and the machine that built this could not reach NOAA or OpenStreetMap to fetch more. A
  ship drawn past an island with no far bank would be in the wrong water. The invasion stays a
  named event beside the time control, as before.
- **Life in earlier years.** There is no dated record in the repository of what moved, where, in
  any earlier year. The earlier years are untouched and a test holds that no mover is made for one.

## 3. Architecture and the movers' time

```
src/atlas/paths.ts            polylines, arc length, eased turns, lane offsets, timed tracks   (pure)
src/atlas/life/roads.ts       the street graph: junctions, one-way inference, bridges, routes  (pure)
src/atlas/life/schedule.ts    the movers' clock, timetables, the list a frame fills            (pure)
src/atlas/life/traffic.ts     cars, carts, people, cyclists, the Village's people and parking
src/atlas/life/village.ts     the Village's pavement lines and marked spaces, off the street model
src/atlas/life/waterways.ts   the water's chart, berth routes, passing boats, taxi, races      (pure)
src/atlas/life/airways.ts     runways, taxi routes, circuits, helicopters, airfield lights     (pure)
src/atlas/life/models.ts      low-poly forms; boats are the marina's own models
src/atlas/life/batch.ts       three draws: solids, shadows, lights
src/atlas/life/index.ts       islandLife(): stands what is about for a frame
```

`scene.ts` gained a seam of about a hundred lines: the life is made once after the first picture
in the existing idle warm-up, `paint` calls one function (`stir`) that works out the movers' time
and stands them, the existing frame-end rule that keeps the water moving gained one more term, and
the returned handle gained `life(on)`. Everything pure is tested without a browser.

**One loop.** No `requestAnimationFrame`, `setInterval` or timer was added anywhere. The atlas's
`atlasLoop` draws every frame. Movers keep the loop drawing through the water's own existing
timer, under the water's own rules: they stop with reduced motion, a hidden page, a canvas out of
sight, the lowest quality level and two slow frames in a row, and the existing pause that doubles
up to a minute is the only recovery. With map life off, or no movers made, and no water in sight
the atlas draws on demand again. With map life on and nothing that moves in or near the view it
is looked at again five times a second on that same timer, which is short of drawing on demand
(section 6, "When animation stops"). Browser tests count the page's animation frames to hold all
of this (section 8).

**The movers' time.** Where anything is, is a pure function of one number, `sim`, and fixed seeds.
Nothing is stepped from frame to frame.

| Mode | The movers' time | What is seen |
| --- | --- | --- |
| Live | `sim` is the atlas's time | Movers follow the real time in Tampa. Two browsers show the same island. |
| Held at a chosen time | `sim` is the held time plus `run`, the display time since the clock was last set (at most 250 ms a frame). After 30 minutes `run` starts again. | Light and the hour stay put, things go on moving, and a held hour never drifts into the next. |
| Slider, quick time, day step, "Now" | The clock is set: `run` is nothing | The island of the new time. A move of more than 2 s is a jump: everything is drawn faint and comes back over 0.6 s, so nothing is seen to leap. |
| Reduced motion, lowest level, slow machine | `run` stays at nothing | Movers stand where the time puts them. No frame is asked for. |
| Map life off, `?at=fixed`, an earlier year, the walk | none | No movers are stood and nothing is worked out. |

A picture is reproduced by holding a time with reduced motion: that draws exactly the state of that
minute. Every still picture below was taken that way. Without reduced motion the canvas carries
the second being drawn and `run` (`data-life`), so a test can read which instant it has.

**Three draws.** Solids: one mesh holding a fixed number of copies of each of twenty models, with a
small float texture giving each copy its place, turn, size, colour and fade (instancing for many
models in one draw; an `InstancedMesh` for each would be twenty draws). Shadows: one mesh of
flattened boxes laid along the sun's direction, so the scene's shadow map is not drawn again in
every frame that something moves. Lights: one additive `InstancedMesh` of soft quads. Nothing is
allocated in a frame. The target was eight draws or fewer; it is three by day and one or two when
the sun casts nothing.

**Scale.** At the whole-island view a car is one pixel. Vehicles, boats and aircraft are drawn up
to three times their size there, never beyond six pixels, and at their true size from the middle
zooms in. People are not drawn in the far view at all. Closer in they are drawn up to half as
large again until they stand twelve pixels tall: at true size a person over the Village is seven
pixels and the pavements read as empty. A parked car is its true size at any distance.

## 4. Paths and where they come from

Nothing was fetched and no derived file is stored. Every path is worked out when the page starts
from what the atlas already draws, so it cannot drift from the map. `DATA_SOURCES.md` (M01 to M12)
has the full account.

- **Streets** are the lines of `public/atlas.json` (OpenStreetMap). The extract dropped the tags,
  so one-way streets are inferred from shape: a way with a point off the land is a bridge span,
  one-way in the order of its points; that direction carries to the first real junction; a closed
  way is a roundabout; two short ways sharing both ends are the sides of a median. The two bridge
  spans come out running opposite ways, as driving on the right needs. Routing prefers the
  boulevard, so side streets carry only trips that end on them.
- **The map ends a short way out on each span,** so cars appear at the end of the inbound span and
  go at the end of the outbound one, fading over a few seconds.
- **The Village's pavements and marked spaces** come from the street model the atlas already
  draws there, which is fitted to the kerb lines and paint the 2025 lidar shows. People keep to
  three lines on each pavement, 13.1 to 14.1 m from the centreline. Cars stand in 41 spaces: one
  between each two stripes of the five bays a car can be shown in. Three fitted bays are left
  empty because what they mark is not known, and the City's parking points are not used to place
  a car.
- **Water.** A grid of the water near the island with its clearance from the land and the decks,
  a lane round the island well off the shore, and for every berth the way out to the lane. A test
  checks every berth's route against the land and the decks. It found nineteen boats whose way out
  crossed the island, which is now fixed. The lane is not a charted channel. Harbour Island is not
  drawn, so on the Seddon Channel side the lane is held near Davis Islands. Boats do not pass
  under the bridges: the map has no water beyond them.
- **Air.** The mapped runways and taxiways. Each runway's centreline is the long axis of its
  mapped outline. Circuits are on the side the brief gives (04 right, 36 right, 22 left, 18 left)
  and all fall over the water. They are smaller than real ones (about 700 m wide, 240 m high) so
  that one can be seen whole.
- **The hospital's pads** are the two the scene's dressing draws on the Bayshore Pavilion's roof
  (`helipads()` in `src/atlas/street/surround.ts`), at about 22 m. Their place on the roof is
  illustrative, not surveyed: research records the pads on that roof with no position. The
  OpenStreetMap ground helipad points and the airport's helipads are not used.

## 5. Activity patterns, and what is assumed

Each pattern keeps its basis label in `src/atlas/day-rhythm.ts`; the table of all of them is in
`docs/3d-atlas-animation-research.md`.

| What | Basis | Notes |
| --- | --- | --- |
| Weekday traffic shape | Described by Seb | The brief's "documented Davis Boulevard count pattern". The count is not in the repository and was not read (R23). The levels are the atlas's own. |
| Weekend traffic | Plausible assumption | A later, flatter day. |
| Golf carts off the bridges | Described by Seb | "City code Sec. 14-55" as the brief cites it; the code was not read. |
| Morning joggers and dog walkers, lunch in the Village, sunset at the beach | From research and described by Seb, as the time-of-day work recorded them | Unchanged. |
| People on the Village's pavements, cars in its spaces | The Village pattern above; the numbers are a plausible assumption | People are counted by what the hour adds to the Village's overnight level, so nobody strolls a shut street. A space has its turn every 44 minutes and a car stays 20 to 41. No count of either was read. |
| Boats out for the day | Plausible assumption | The share that leaves is the existing illustrative share; this work adds the leaving. |
| Yacht club racing | Described by Seb | Thursday evenings April 16 to October 8, 2026; Full Moon series December 17, 2026, January 21, February 18 and March 18, 2027; occasional Sundays. Which Sundays, the hours, the fleet and the course are the atlas's. No date is computed from the moon. The club's calendar is still to be cited (R21). |
| Water taxi hours | Described by Seb | Monday to Thursday 11:30 AM to 6:30 PM, Friday to Sunday to 9:30 PM. Not read from the operator. |
| Airport hours and circuit sides | Described by Seb | Staffed 7 AM to 7 PM; 04 right, 36 right, 22 left, 18 left. The FAA Chart Supplement was not read (R26). |
| Helicopters | Plausible assumption | About a dozen visits a day, a few at night, from invented directions. Generic, in no operator's colours. |

**One thing to know about the weekday shape.** It is held as cars setting out. The number of cars
that set out in an hour at midday is 60 to 70% of the evening peak's, and a test holds that. The
number on the island at one moment is another thing: in December about 45% at midday, because
trips to the beach for the sunset are long and overlap the evening peak. By the hour, the mean
number of cars about on a Monday in December is 3, 2, 3, 2, 3, 11, 29, 33, 25, 27, 26, 26, 24, 25,
25, 32, 48, 60, 39, 25, 9, 4, 3, 3 (midnight to 11 PM), and on a Saturday 3, 4, 3, 3, 2, 3, 2, 4,
16, 18, 19, 22, 20, 20, 19, 20, 25, 42, 29, 19, 8, 3, 3, 3.

## 6. What it costs to draw

All the tables are in [performance.md](performance.md). This section says how they were made
and what they show.

### How it was measured

- **Machine.** Four cores of an Intel Xeon at 2.30 GHz, 15 GB, no graphics card. Chrome for
  Testing 158.0.8127.88, headless, drawing in software through ANGLE and SwiftShader.
- **What that means.** Every pixel and every vertex is worked by the processor, so a frame takes
  100 to 800 ms here where a graphics card takes a few. These frame times compare this branch
  with its base on one machine. They are not what a reader's phone will see. What carries over to
  any machine is the count of draws, triangles and buffers, and the script time.
- **Alternating.** The base (`5d32388`) was built and served beside this branch, and each cell was
  measured on the base and then on the branch, one after the other.
- **Cells.** 1440 by 900, and 390 by 844 at three device pixels. The whole island, the Village,
  the walk, the marina and a residential street (`scripts/atlas-bookmarks.mjs`). Monday December
  21, 2026 at 7:00 AM, 12:30 PM, 5:39 PM (the computed sunset) and 9:00 PM. The full level of the
  picture (`atlaslevel=0`), which this machine would not choose for itself.
- **Figures.** `scripts/profile-atlas.mjs --stages still`: the median of ten frames drawn afresh.
  A single pass on this machine can be 40% out either way with identical draws, in either build,
  so the 22 cells whose first pass differed by 4% or more were measured twice more, and show the
  median of three.
- **Which commit.** The forty cells were measured at `49772ed`. Two changes came after: `dc32303`
  alters only how long the loop waits when nothing that moves is in sight, and `682e467` added the
  Village's people and parked cars and more room for cars. After `682e467` the whole island and
  the Village were measured again at 12:30 PM and 9:00 PM at both sizes ("Measured again", below),
  and the counts of triangles and memory in this section are the later ones.

### A frame drawn afresh: base → this branch, ms

| 1440 by 900 | 7:00 AM | 12:30 PM | 5:39 PM | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 197 → 200 | 244 → 243 | 195 → 192 | 201 → 193 |
| Village | 266 → 260 | 406 → 401 | 292 → 272 | 267 → 271 |
| Walk | 714 → 707 | 795 → 806 | 681 → 681 | 690 → 680 |
| Marina | 156 → 155 | 206 → 231 | 151 → 147 | 150 → 152 |
| Residential | 181 → 185 | 283 → 276 | 183 → 178 | 175 → 180 |

| 390 by 844 | 7:00 AM | 12:30 PM | 5:39 PM | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 126 → 135 | 182 → 175 | 134 → 131 | 133 → 133 |
| Village | 189 → 197 | 266 → 280 | 178 → 193 | 187 → 201 |
| Walk | 164 → 160 | 233 → 232 | 161 → 164 | 161 → 162 |
| Marina | 112 → 116 | 167 → 158 | 113 → 116 | 116 → 119 |
| Residential | 129 → 127 | 186 → 196 | 130 → 140 | 128 → 131 |

Of the 40 cells, 31 are within 5% either way, 7 are slower by more than 5% and 2 are faster by
more than 5%. The median is +0.65%. That average is not the finding. Where and when it is slower:

- **At phone size, 11 of the 16 cells on the map are slower, by 2 to 8%.** The Village is slower
  at all four times (+4.2, +5.4, +8.2, +7.4%), the residential street at three (+5.4, +7.9,
  +2.3%), the marina at three (+3.6, +2.7, +2.6%), the whole island at 7:00 AM (+7.4%, and the
  three passes agree: 126, 126, 126 against 140, 134, 135). The other five are level or faster
  (0 to -5.2%). I read this as real. A phone-size frame is the cheapest the atlas draws, so a
  fixed cost shows most there.
- **At 1440 by 900 the change is inside the noise** except the marina at 12:30 PM (+12.1%), whose
  passes were 206, 285, 206 against 215, 231, 276: one outlier on each side, and I do not trust
  the figure either way.
- **The walk is unchanged,** as it should be: nothing is drawn on it.
- **No time of day stands out.** 12:30 PM adds one more draw (the shadows) and about 4,000 more
  triangles than night, and is not measurably worse for it.

### Measured again after the Village's people and parked cars

Base → this branch at `682e467`, ms, two passes each (the mean), alternating as before.

| | 12:30 PM | 9:00 PM |
| --- | ---: | ---: |
| Whole island, 1440 by 900 | 232 → 250 (+7.8%), eight passes | 185 → 187 (+1.0%) |
| Village, 1440 by 900 | 397 → 405 (+2.1%) | 274 → 256 (-6.6%) |
| Whole island, 390 by 844 | 162 → 166 (+2.4%) | 126 → 160 (+27.1%) |
| Village, 390 by 844 | 261 → 263 (+0.7%) | 182 → 185 (+1.5%) |

- **The whole island at 12:30 PM at 1440 by 900 is slower: 7.8% at the median of eight passes,**
  and the branch was the slower of the pair in six of the eight (base 234, 233, 327, 226, 230,
  232, 227, 256; branch 254, 257, 328, 280, 233, 236, 246, 235). The first measurement of this
  cell, one pass, had it level (244 → 243). I take the eight passes as the better figure: this is
  the view with the most triangles in it by day, and the branch adds 35,500 to it.
- **The Village is level** in three of its four cells, and its fourth (9:00 PM at 1440 by 900,
  -6.6%) rests on one slow base pass (248 and 301).
- **The whole island at 9:00 PM at phone size (+27%) rests on one slow branch pass** (135 and
  184, against 123 and 128). The other pass is +7%, which agrees with the forty cells above.
- **The Village's 23 parked cars and 19 people at lunch cost nothing that can be measured.** They
  are more copies in the same three draws.

### What a frame holds: base → this branch

| | 7:00 AM | 12:30 PM | 5:39 PM | 9:00 PM | Walk |
| --- | ---: | ---: | ---: | ---: | ---: |
| Draw calls, whole island | 53 → 55 | 98 → 101 | 53 → 54 | 53 → 55 | no change |
| Triangles, whole island, thousands | 438 → 469 | 841 → 877 | 438 → 469 | 438 → 469 | no change |
| Buffers / textures / programs, whole island | 235/13/21 → 245/14/24 | 235/14/27 → 248/15/30 | 235/13/21 → 245/14/24 | 235/13/21 → 245/14/24 | no change |
| Memory on the card, MB (three.js's estimate), whole island at 1440 by 900 | 50.8 → 54.8 | 82.8 → 87.1 | 50.8 → 54.8 | 50.8 → 54.8 | no change |
| Script time in the frame, ms, range over the map's views and both sizes | +0.4 to +1.7 | -0.2 to +1.8 | +0.2 to +1.1 | -0.2 to +0.7 | -1.2 to +1.1 |

The other views differ from the whole island by the same amounts.

| Budget | Planned | Measured |
| --- | --- | --- |
| Draw calls (the brief's aim: eight or fewer) | 3 by day, 2 at night | +3 at 12:30 PM, +2 at 7:00 AM and 9:00 PM, +1 at sunset. Met. |
| Triangles | Under 30,000 | +31,300 at night, +35,500 by day. **Over by 4% at night and 18% by day.** |
| Memory | Under 3 MB of buffers | +4.0 MB at night, +4.3 MB by day. **Over by more than 1 MB.** |
| Script | `update` under 1 ms on a desktop | +0.3 to +0.6 ms a moving frame on this processor (below). Met. |

The two overruns are of my own plan's figures, not the brief's. The last 1,900 triangles and
0.2 MB are room for cars, added so that none goes undrawn at the evening peak. I have left the
overruns and say so: the fix (colours and normals as bytes, and not drawing slots that hold
nothing) changes the batch's layout and wants a real card to check it on. It is the first
follow-up. The solids are one draw of 31,200 triangles whatever is about: a slot that holds
nothing is drawn as a point.

### A frame while things move

The base cannot be kept moving on this machine, so this compares the branch with map life off and
on, kept moving by `atlasflow=1`: one 12 second window each.

| View | Size | 12:30 PM, ms from frame to frame, off → on | 9:00 PM, off → on |
| --- | --- | ---: | ---: |
| Whole island | 1440 by 900 | 219 → 233 (+6.0%) | 214 → 217 (+1.8%) |
| Marina | 1440 by 900 | 175 → 184 (+4.7%) | 182 → 186 (+2.5%) |
| Residential | 1440 by 900 | 225 → 231 (+2.5%) | 197 → 201 (+2.1%) |
| Whole island | 390 by 844 | 153 → 175 (+14.8%) | 135 → 154 (+14.3%) |
| Marina | 390 by 844 | 143 → 138 (-3.2%) | 152 → 124 (-18.2%) |
| Residential | 390 by 844 | 176 → 163 (-7.8%) | 137 → 145 (+5.2%) |
| Village | both | at rest → 339 and 243 | at rest → 317 and 235 |

- **The whole island at phone size is the worst case: about 15% slower while moving,** at both
  times. Everything that is about is in that view and drawn enlarged. On this machine that is
  about 20 ms a frame of vertex work in software.
- **At 1440 by 900 a moving frame is 2 to 6% slower.**
- **The marina and the residential street at phone size moved both ways** (+5.2% to -18.2%).
  One window is not enough to say more than that the cost there is smaller than the noise.
- **Script time rose from about 1.4 to about 1.9 ms a frame** (2.5 ms in the Village), including
  the scene's own work.
- **Measured again after the Village's people and parked cars** (`682e467`), the same way: the
  whole island 206 → 214 (+3.9%) and 187 → 191 (+2.1%) at 1440 by 900, 142 → 152 (+6.9%) and
  145 → 138 (-4.9%) at phone size; the Village, moving, 323 and 254 ms a frame at 1440 by 900 and
  217 and 230 at phone size, with 2.0 to 2.3 ms of script. No slower than before them.
- **The Village is a change of kind, not of degree.** With no water in sight the base draws
  nothing until the reader moves the map. With map life on and something in sight it now draws
  continuously, as every view with water already did.

### When animation stops

Each of these is held by a test in `tests/browser/map-life.spec.ts`, which counts the page's
animation frames from before its first script.

| Condition | What the loop does |
| --- | --- |
| Reduced motion | The movers stand where the time puts them. No frame is asked for on their account. |
| The tab is hidden, or the map is scrolled out of sight | No frame is asked for. Shown again, things move on. |
| Map life switched off | Nothing is stood. With no water in sight, no frame at all. |
| An earlier year, or the fixed sun | Nothing is made or stood. |
| The walk | Nothing is stood. |
| Two frames in a row over 50 ms | Everything stands, with the water. One frame is tried again after 2 s, then 4 s, doubling to a minute. This is the water's existing rule, and no second watchdog was added. On this machine it is the normal state. |
| The lowest level of the picture | The movers stand; half of them are drawn. |
| Map life on, no water and no mover in or near the view | The view is looked at again five times a second, on the same one timer, so that what comes into it is met at the edge. Measured in a 520 by 400 window: 19 frames in 4 s, against 34 with cars in sight. |
| Leaving the atlas | The loop ends. Coming back starts one. |

The last but one is a compromise and not a full return to drawing on demand: with map life on,
an empty view is still drawn five times a second. Coming fully to rest there needs the movers to
say when the next of them will arrive, which they do not yet do.

## 7. Pictures

Every still was taken at the full level of the picture with landmark pins and events hidden, at a
held time. On this machine a held time stands still after two frames, so a still shows exactly
the state of that minute. The desktop stills are the map at 1440 by 900, at two device pixels;
the phone stills are 390 wide. The motion frames were taken from a page kept moving by
`?atlasflow=1`; the clock in them shows the held minute, and the caption says how many seconds
the movers' clock had run.

**The whole island through a weekday (Monday December 21, 2026)**

| | 1440 by 900 | 390 by 844 |
| --- | --- | --- |
| Morning, 8:00 AM (7 AM in December is before sunrise) | [desktop](0800-weekday-overview-desktop.jpg) | [phone](0800-weekday-overview-phone.jpg) |
| Lunchtime, 12:30 PM | [desktop](1230-weekday-overview-desktop.jpg) | [phone](1230-weekday-overview-phone.jpg) |
| Before sunset, 5:25 PM | [desktop](1725-weekday-overview-desktop.jpg) | [phone](1725-weekday-overview-phone.jpg) |
| Night, 9:00 PM | [desktop](2100-weekday-overview-desktop.jpg) | [phone](2100-weekday-overview-phone.jpg) |
| Weekend morning, Saturday 9:30 AM | [desktop](0930-saturday-overview-desktop.jpg) | [phone](0930-saturday-overview-phone.jpg) |
| Reduced motion, 12:30 PM: movers stand where the time puts them | [desktop](1230-weekday-reduced-overview-desktop.jpg) | [phone](1230-weekday-reduced-overview-phone.jpg) |
| Map life off, 12:30 PM | [desktop](1230-weekday-life-off-overview-desktop.jpg) | [phone](1230-weekday-life-off-overview-phone.jpg) |
| An earlier year, 1952: nothing moves and there is no clock | [desktop](1952-past-desktop.jpg) | [phone](1952-past-phone.jpg) |

The whole page at 12:30 PM, with the pins and the notice: [desktop](1230-weekday-page-overview-desktop.jpg).

![The whole island at 12:30 PM on a weekday](1230-weekday-overview-desktop.jpg)

**Close in**

| Place | Picture |
| --- | --- |
| The Village at lunch: parked cars in the marked spaces, people on the pavements | [desktop](1230-weekday-village-desktop.jpg), [phone](1230-weekday-village-phone.jpg), [closer](1230-weekday-village-close-desktop.jpg) |
| The Village at 7:30 PM and at 9:00 PM | [7:30 PM](1930-weekday-village-evening-desktop.jpg), [9:00 PM](2100-weekday-village-desktop.jpg) |
| Marjorie Park Marina, Saturday 10:00 AM: berths empty where boats are out | [desktop](1000-saturday-marina-desktop.jpg), [phone](1000-saturday-marina-phone.jpg) |
| Davis Island Yacht Club, Saturday 10:00 AM | [desktop](1000-saturday-yacht-club-desktop.jpg) |
| The race fleet, Thursday July 16, 2026, 7:00 PM | [desktop](1900-thursday-july-yacht-club-race-desktop.jpg) |
| Seddon Channel and the water taxi off the northern tip, Saturday 11:47 AM | [desktop](1147-saturday-seddon-channel-water-taxi-desktop.jpg) |
| The bridges at 5:15 PM | [desktop](1715-weekday-bridges-desktop.jpg) |
| Peter O. Knight: an aircraft on short final for runway 36, 12:22 PM | [desktop](1222-weekday-airport-final-desktop.jpg) |
| The airfield's lights at 9:00 PM | [desktop](2100-weekday-airport-night-desktop.jpg) |
| A helicopter on Tampa General's roof, 12:15 PM | [desktop](1215-weekday-hospital-pad-desktop.jpg) |
| Davis Islands Beach before sunset, 5:25 PM | [desktop](1725-weekday-beach-sunset-desktop.jpg) |

![The Village at lunch, close in](1230-weekday-village-close-desktop.jpg)

![The race fleet on a Thursday evening in July](1900-thursday-july-yacht-club-race-desktop.jpg)

**Motion: frames a few seconds apart**

| What | Frames |
| --- | --- |
| The bridges at 5:15 PM, at 0, 5 and 10 s | [1](motion-bridges-1715-1.jpg), [2](motion-bridges-1715-2.jpg), [3](motion-bridges-1715-3.jpg) |
| The Village at 12:30 PM, at 0, 5 and 10 s: people walk on, a car turns out, the parked cars stay | [1](motion-village-1230-1.jpg), [2](motion-village-1230-2.jpg), [3](motion-village-1230-3.jpg) |
| A cruiser comes home to Marjorie Park Marina, Saturday 11:26 AM, at 24, 40 and 57 s | [1](motion-marina-1126-saturday-1.jpg), [2](motion-marina-1126-saturday-2.jpg), [3](motion-marina-1126-saturday-3.jpg) |
| An aircraft lands on runway 36, 12:21 PM, at 44, 51 and 59 s | [1](motion-airport-final-1221-1.jpg), [2](motion-airport-final-1221-2.jpg), [3](motion-airport-final-1221-3.jpg) |

**What I looked for, and what I found**

- **Clipping and height.** Parked cars stand on the carriageway between their stripes and stop
  short of the kerb. People on the Village's pavements stand on the walk, not in it. Aircraft
  shadows fall on the ground under them, through any building.
- **Orientation.** Cars face the way they go and keep right; parked cars face the kerb; a boat's
  wake is astern; an aircraft on final points up the runway.
- **Scale and speed.** A car is a car's size beside a stall. A person at true size is too small
  to see over the Village, which is why people are enlarged there (section 3).
- **Density.** The first Village picture showed one car and nobody on foot at lunch. That was
  wrong and was fixed (people on the pavements, cars in the spaces). At the whole-island view
  only the boats and aircraft read as moving.
- **Synchrony.** Cars of one timetable follow each other at a spacing; no two things were seen to
  move in step.
- **Appearing.** Things fade in and out over a few seconds, and after a jump of the clock. A sail
  appears in one frame. A parked car fades in where it stands.
- **Phone.** The switch and the clock keep their 44 px and cover no control; the open clock still
  covers about half the map, as before this work.
- **Night.** Headlights read as pools on the road; parked cars are dark; the airfield's lights
  and the beacon read as points.
- **The beach picture's kayaks on the sand** are the scene's own dressing, there with map life
  off too.

## 8. Tests

Run on 2026-12-20 on the code at `682e467`. The commits after it change documents only.

| Check | Base (`5d32388`) | This branch |
| --- | --- | --- |
| `npm run typecheck` | Clean | Clean |
| `npm test` | 407 of 407 | 455 of 455 |
| `npm run build` | Succeeds | Succeeds |
| `npm run test:e2e` with `CHROME_CHANNEL=chrome SOFTWARE_GL=1` | 152 of 152 in 11.0 minutes | 158 of 160 in 12.4 minutes |
| `python research/tools/validate.py` | 0 errors, 0 warnings | 0 errors, 0 warnings |

`research/` is unchanged: `git diff 5d32388 --name-only -- research` lists nothing, and
`research/manifest.sha256` is the same file as on the base (its own SHA-256 begins `dadf7ee3`).

**The two browser tests that failed in the final full run.** Neither was skipped, loosened or
edited.

- `tests/browser/buildings.spec.ts:168`, "a photograph on a business card opens the gallery, and
  Escape closes only that": timed out after 45 seconds waiting for the enlarged photograph. The
  picture is served by `digitalcommons.usf.edu`, which this machine's network refuses (the proxy
  reports the refusal). It passed in the base's full run at the start of the work, failed in both
  of this branch's full runs, and failed alone on the base build and on this branch's build when
  the two were run one after the other. Nothing in this branch touches the gallery.
- `tests/browser/storm-theatre.spec.ts:293`: 99 geometries after the second tour against a limit
  of 95. This is the intermittent failure of section 9, which the unmodified base shows too.

An earlier full run of this branch, at `49772ed` and before the last browser test was added, gave
158 of 159: the photograph test failed and the storm test passed.

**New unit tests: 48,** in `tests/`.

| File | Tests | What they hold |
| --- | --- | --- |
| `atlas-paths.test.ts` | 7 | Headings and offsets, a place and a height along a path, a track that starts and ends at rest and slows for a bend, a position from the time alone, the nearest point of a path |
| `atlas-life-roads.test.ts` | 7 | The graph joins every way, the two bridge spans are one-way, every junction can be driven to from the bridge and back, no route runs a one-way backwards, traffic keeps right, a route without bridges never touches a span |
| `atlas-life-schedule.test.ts` | 9 | Live, the movers are on the atlas clock; held, they run on and are replayed; a jump fades; a timetable gives the same trips however it is asked; a frame's list is made once |
| `atlas-life-traffic.test.ts` | 8 | Carts never on a bridge and gone at night, the weekday shape of cars, people early and late, the same time gives the same streets, the Village's people and parked cars, room for the busiest hour |
| `atlas-life-water.test.ts` | 8 | The lane is open water and never crosses the bridges, berths have a way out clear of land and decks, a boat is never at her dock and under way at once, the race windows, the taxi's hours, day and night and weekend, anchoring toward sunset, the same time gives the same water |
| `atlas-life-air.test.ts` | 6 | Four runway ends, circuits on the side given for each, every movement from every stand, mostly by day, helicopters only on the scene's own pads, the airfield's lights |
| `atlas-life-index.test.ts` | 1 | A parked car is drawn and is not counted as something moving |
| `quality.test.ts` | 2 more | The test-only flag that keeps things moving must be asked for in so many words; the pace of the slow look |

`day-rhythm.test.ts` keeps its nine tests; the weekday shape's expectations changed with the
data, and its basis labels and `docs/3d-atlas-animation-research.md` changed with them.

**New browser tests: 8,** in `tests/browser/map-life.spec.ts`. They count the frames asked of the
browser and the timers set, so each is a test of the one loop and not of a picture.

1. Toggling map life, scrubbing the time and returning to live never leave two frames waiting.
2. The switch works by keyboard; off, nothing is drawn or asked for, and the address keeps it.
3. With reduced motion the movers stand where the time puts them, and the same time gives the
   same picture.
4. A hidden page and a map out of sight ask for no frames; shown again, things move on.
5. With nothing that moves in sight the view is looked at again a few times a second, not
   thirty.
6. Leaving the atlas ends its loop, and coming back starts one.
7. Nothing modern moves in an earlier year, and nothing at all under the fixed sun.
8. On a phone the switch takes a finger, hides nothing and is hidden by nothing, on the island
   and in the Village.

`tests/browser/day-clock.spec.ts` changed by one line, for the notice's new wording.

## 9. The storm replay test

`tests/browser/storm-theatre.spec.ts`, "both storms play through lightning on one loop, keep
their context and do not grow" (line 293). It tours every chapter of both storms twice and asserts
that the second tour leaves no more geometries uploaded than the first.

| Run | Base (`5d32388`) | This branch |
| --- | --- | --- |
| In the full suite, first run | Passed | Passed (at `49772ed`) |
| Alone, run 1 | Failed: 97 against a limit of 95 | Failed: 99 against 97 |
| Alone, run 2 | Passed | Failed: 101 against 95 |
| Alone, run 3 | Failed: 99 against 97 | Passed |
| In the full suite, final run | Not run again | Failed: 99 against 95 (at `682e467`) |
| GitHub Actions, the repository's own check, on another machine | Failed: 97 against 95 (run 50636826439, on `5d32388`) | Not finished when this was written |

For the runs alone, the base build was served beside this branch's and the runs were made one
after another on the same machine in the same half hour. The final full run was made of this
branch only.

- **It is an existing failure of the base.** It fails on the unmodified base build: two runs in
  three alone, the same as this branch alone. Counting the full runs, the base failed 2 of 4 and
  this branch 3 of 5. The time-of-day work's own record (`PROGRESS.md`) has it failing in both of
  that branch's full runs, with counts of 95 and 99.
- **It fails on the base in the repository's own check too.** The "Foundation checks" run on the
  base's head (`5d32388`, GitHub Actions, a different machine with a different renderer) ended
  151 passed, 1 failed, and the one was this test: 97 against 95. So the check on the pull request
  this one is stacked on is already red for this reason, before any of this branch's code.
- **It is not an interaction between tests.** It fails when it is the only test run, and it
  passed in two of the three full runs.
- **It is not a geometry leak from this branch.** Nothing under `src/components/storms` changed,
  and of the atlas files the storm scene imports (`geometry.ts`, `water.ts`, `marina.ts`,
  `waterfront.ts`, `street/mesh.ts`, `geo.ts`, `sky.ts`) none changed. `street/surround.ts`, which
  dresses the hospital in both, changed only by naming an expression that was already there and
  adding a function the replay does not call.
- **Map life allocates nothing in the replay.** `islandLife` is made only by the atlas's scene
  (`src/atlas/scene.ts`), which the storms page does not use.
- **What I think it is, not confirmed:** three.js counts a geometry when it is first drawn, so a
  thing that is only on screen at certain moments (lightning, rain, the aftermath's marks) is
  counted in whichever tour first happens to draw it. The first tally itself varies between 95 and
  97. That is late upload, not a leak, and it makes the comparison depend on timing.

The test was not skipped, loosened or changed. The largest growth seen (six) was on this branch;
with four and five runs a side that is not evidence of a difference, and there is no path by
which this branch's code runs in the replay: nothing under `src/components/storms` or
`src/app/storms` imports `src/atlas/life` or `src/atlas/scene.ts`. I hold that conclusion with
high confidence for "not caused by map life" and only moderate confidence for the cause named
above. Fixing the test belongs to the storm replay and is suggested as
a task of its own.

## 10. Weaknesses and limits

- **This machine cannot show smooth motion, and no real graphics card was used.** Motion was
  seen at about 7 frames a second in a small window with `?atlasflow=1`, and judged from frame
  sequences. Speed, spacing and the fade at a jump need a look on a real device.
- **A fresh frame costs a little more here:** about 3 to 8% at phone size in the views that hold
  movers, and about 8% for the whole island at midday at 1440 by 900 (section 6). On a real card
  the added work is three draws and about 35,000 triangles.
- **The movers hold a little over 4 MB on the card,** where the plan allowed 3. Colours and
  normals are stored as floats; bytes would bring it under.
- **At the whole-island view only boats and aircraft read as moving.** A car there is a few
  dark pixels even enlarged, and people are not drawn.
- **The Village's moving traffic is thin:** about one car in the block at a time. What makes it
  read as a busy street at lunch is the parked cars and the people, not the traffic.
- **A parked car is not seen to arrive.** It fades in over three seconds in its space and fades
  out when its stay ends. No car drives in or backs out.
- **People under the Village Shops' canopy cannot be seen from above.** Much of the east pavement
  is under it, so that side shows fewer people than are on it.
- **The island's other walkers still use the street graph,** which has no pavements. A few times
  an hour one walks along the edge of the Village's carriageway, behind the parked cars, where
  the graph's line runs.
- **Three of the Village's eight fitted parking bays are left empty,** and the count of spaces
  (41) is what the lidar's stripes give, not the City's count of 85.
- **No give-way at junctions.** Two cars can pass through each other where streets cross, and a
  car can run through a slower cart ahead of it. Taxiing aircraft can pass through each other.
- **One-way streets are inferred.** A one-way residential street is drawn two-way.
- **The lane round the island is not a channel.** Boats keep near Davis Islands on the Seddon
  Channel side because Harbour Island is not drawn, and none passes under the bridges.
- **Some boats that are "out" are not seen to leave:** nine berths deep in the canals have no
  route that keeps clear, and catamarans and boats on trailers simply are not there.
- **Sails appear when a boat reaches open water,** in one frame.
- **Circuits are small and quick,** and one runway is used for three hours at a time whatever
  the wind, which the atlas does not know.
- **Shadows from the air fall on ground level,** through any building under them.
- **Nothing moves on the walk.** The street-level view has no movers.
- **A held time's boats can run up to 30 minutes ahead of the held light,** because leaving a
  berth is on the movers' clock.
- **With map life on, a view with nothing moving in it is still drawn five times a second**
  (section 6). The base drew such a view only when the reader moved the map.
- **A band across the top of the map in pictures taken at some window sizes** (1200 by 760 and
  900 by 560, not 1440 by 900) is the headless browser's capture, not the page: the canvas's own
  pixels are whole there, and the base build shows the same band. No picture here has it.
- **The switches on this page follow the address.** Presses faster than the address can follow
  need not each count. This is how the landmark and event switches already behaved.
- **The browser suite is not green here: 158 of 160.** `buildings.spec.ts:168` failed in both of
  this branch's full runs, and alone on both builds, because the photograph's host is refused by
  this machine's network. `storm-theatre.spec.ts:293` failed in the final full run and is the
  base's own intermittent failure (section 9). Neither was edited.
- **From the time-of-day work, unchanged:** the open clock covers about half a phone's map; the
  sunset is flat and brown; 7 AM in December is before sunrise, so the "weekday morning" picture
  is taken at 8; leaf cards speckle at night. The switch adds no height to the clock.

## 11. For Seb to decide

1. **"Map life" as the name, and the clock as its place.** It is on by default and sits beside
   the sunrise and sunset in the open time panel.
2. **A held hour is played for 30 minutes and then starts again.** The alternative is a frozen
   picture whenever a time is chosen.
3. **The weekday shape is held as cars setting out,** so midday has 60 to 70% of the evening's
   departures and about 45% of its cars at one moment in December. If the count you have in mind
   is of cars passing a point, departures is the closer match; say if it should be the other.
4. **Racing is now drawn from the windows in your brief,** which replaces the earlier decision to
   draw none until the club's calendar is cited (R21). One Sunday in three has a fleet; that
   share is mine.
5. **Helicopters: about a dozen visits a day, a few at night, generic and unmarked.** The number
   is invented. The pads are where the dressing puts them on the roof.
6. **Circuits are drawn smaller than real ones** so that one fits the map.
7. **Far off, things are drawn up to three times their size, and people up to half as large
   again until they stand twelve pixels tall.** Without the first the whole-island view shows
   nothing moving; without the second the Village's pavements read as empty.
8. **Parked cars in the Village.** They were not in your brief. They are there because the
   Village with every stall empty at lunch looked shut. About half the 41 spaces at lunch and in
   the evening; the share is mine. Say if they should go, or if the share is wrong.
9. **People in the Village follow the Village's hours and number about nineteen at lunch.** That
   number is mine too.
10. **`?atlasflow=1`,** a test-only address flag that keeps things moving on a machine that would
   still them. Nothing links to it.
11. **The wording of the notice** beside the time control and on the About page.
12. **Facts recorded as your brief gives them and not read again:** the Davis Boulevard count,
    Sec. 14-55, the water taxi's hours, the race calendar, the airport's hours and circuit sides,
    the marina's return to service. Each has an open question in `DATA_SOURCES.md` (R21, R23 to
    R27).

## 12. What should follow

- Look at it on a real graphics card and a real phone: frame rate while moving, the speed of
  things, the fade at a jump.
- Dock the open clock under the map on a phone (recorded in the time-of-day work).
- Give way at junctions and a following distance behind slower traffic.
- Cars that are seen to pull into and out of the Village's spaces, and pavements for the rest of
  the island's walkers.
- Say when the next mover will reach an empty view, so that it can rest fully until then.
- Bring in the far shores and the charted channels (NOAA ENC, OpenStreetMap coastline), then the
  commercial shipping and the invasion's route.
- Cite the club's calendar, the count, the Chart Supplement and the taxi's timetable, and replace
  the brief's figures where they differ.
- A surveyed position for the roof pads.
- Raise sails over a few seconds; land aircraft shadows on roofs.
- Store the movers' colours and normals as bytes, and stop drawing the slots not in use.
- Movers on the walk, with models fit to be seen from the pavement.
- Stabilise the storm replay's geometry test (suggested as a separate task).
