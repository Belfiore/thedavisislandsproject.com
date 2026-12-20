# Map life: plan

Written before the build, 2026-12-20, on `fable/atlas-map-life` from `origin/fable/atlas-time-of-day`
at `5d32388`. Updated when the build finds a better way; the last section lists what changed.

The aim is a believable living miniature of today's island: a few cars, carts, people, boats and
aircraft in the right places at the right hours. It is an illustration of island life, not a
tracker, and nothing in it is a count, a log or a schedule.

## Baseline (before any change)

- `npm run typecheck` clean, `npm test` 407 of 407, `npm run build` succeeds.
- `npm run test:e2e` with `CHROME_CHANNEL=chrome SOFTWARE_GL=1`: 152 of 152 in 11.0 minutes.
  `storm-theatre.spec.ts:293` passed in this run; it is the known intermittent one.
- `python research/tools/validate.py`: 0 errors, 0 warnings. `sha256sum -c research/manifest.sha256`
  reports the same 11 stale entries `RESEARCH_FEEDBACK.md` already records for `main`; nothing
  under `research/` is touched by this work.
- This machine has no graphics card (Chrome on SwiftShader, 4 cores). A full-level frame takes
  150 to 800 ms here, so the scene's own slow-frame rule stills the water, and it will still the
  movers too. Frame times are compared against the base on the same machine and mean nothing
  absolute.

## Architecture

One module tree, `src/atlas/life/`, with paths, schedules, models and drawing kept apart, and one
thin seam in `scene.ts`.

| File | What it holds | Needs a GPU |
| --- | --- | --- |
| `src/atlas/paths.ts` | Polyline paths: arc length, position, heading, eased turns, lateral offset, and timed tracks (a path with a speed profile, so position is a function of seconds). | No |
| `src/atlas/life/roads.ts` | The road and footway graph from `public/atlas.json`: junctions, one-way inference, bridges, routing, right-hand lanes. | No |
| `src/atlas/life/waterways.ts` | Navigable water: a clearance grid from the shore field and the harbour's decks, a cost field to an offshore lane, routes from any berth. | No |
| `src/atlas/life/airways.ts` | Runway ends, taxi routes, departures, approaches and circuits; the hospital pads. | No |
| `src/atlas/life/schedule.ts` | Who is out and where they are, as pure functions of motion time, atlas time and a seed. Timetables for traffic, slots for people, voyages for berthed boats, flights. | No |
| `src/atlas/life/models.ts` | Low-poly forms: cars, cart, person, dog, cyclist, aircraft, helicopter; boats reuse `craft` from `marina.ts`. | No |
| `src/atlas/life/batch.ts` | Three fixed-capacity batches (below). | Yes |
| `src/atlas/life/index.ts` | `islandLife()`: builds the above once, `update(sim, at, view)` writes the batches, `summary()` for tests, `dispose()`. | Yes |

`scene.ts` gains: building `islandLife` after the first picture (in the existing idle warm-up),
one call in `paint`, one more term in the existing end-of-frame condition, and `life(on)` on the
returned handle. Nothing else of the simulation lives there.

## Time: atlas time and motion time

Two clocks, both read from the frame's `(now, at)` and never from `Date` inside a mover.

- **Atlas time `at`** is what the loop already passes: light, activity levels, weekday or weekend,
  sunset, event windows.
- **Motion time `sim`** says where a mover is along its route.

| Mode | `sim` |
| --- | --- |
| Live | `sim = at`. Movers follow the real time in Tampa; two browsers show the same island. |
| Held | `sim = held + run`. `run` is the animated time since the clock was last set: it starts at 0 and grows by each frame's elapsed display time (capped at 250 ms a frame, so a pause is not a jump). Light and activity stay at `held`. |
| Scrub, quick pick, day step, "Now" | The clock is set, so `run = 0` and the state is that of the new time. A jump of more than 2 s fades the movers in over 0.6 s of animation instead of teleporting them. |
| Reduced motion | `run` stays 0: `sim = at`. Movers stand where that instant puts them, and nothing asks for another frame. |
| Map life off, fixed light, a past year, the walk | No movers, no mover work, no frames asked for. |

Every mover state is a pure function `state(sim, at, seed)`. Nothing integrates position from
frame to frame; `run` is the only thing that accumulates, and it is a clock, not a position.

Reproducing a picture: a held time with reduced motion draws exactly `state(T, T)`. Without reduced
motion a held picture is `state(T + run, T)`, and `run` is published on the canvas
(`data-life`) so a test can read which instant it is looking at.

Activity gates use `min(start of trip, at)`: live, a trip is decided by the level at the moment it
began, so a car is never deleted mid-road when the level falls; held, trips that begin later are
decided by the held level, so the island stays as busy as the chosen hour however long it is held.

Berthed boats follow motion time: a boat leaves at its `boatAway` leave time on `sim` and its berth
empties at the same instant from the same function, so it is never drawn twice. Held for a long
while, the boats' schedule runs ahead of the held light; that is the price of letting things move
naturally in a held scene, and it is recorded in `DECISIONS.md`.

## One loop

`atlasLoop` stays the only loop. No `requestAnimationFrame`, `setInterval` or timer is added.

- `paint(now, at)` computes `sim` once and calls `life.update(sim, at, view)`.
- The existing end-of-frame rule sets the one `flow` timer when the water may move. Its condition
  becomes "the water may move, or the movers may move": same timer, same 30 ms cadence, same
  slow-frame lull that doubles to a minute. `drift()` stays the only thing it calls.
- Movers may move when: map life is on, the map is timed (today, not fixed), not the walk, no
  reduced motion, tab visible, canvas on screen, and the last two frames were not both slower than
  the existing 50 ms threshold. When they may not, no frame is asked for and the atlas is drawn on
  demand as before.
- Toggling, scrubbing, remounting, a change of year, of quality level or of visibility all go
  through `loop.request()`, which is already one pending frame however often it is called.

## Paths and geographical data

Nothing new is fetched. Everything is derived at start-up from what the atlas already draws, so no
derived file is stored and none can drift from the map.

- **Roads.** `public/atlas.json` lines (OpenStreetMap, ODbL). The extract dropped names and tags,
  so one-way streets are inferred: a way with a vertex off the land is a bridge span and one-way in
  its node order (the two spans run opposite ways, which checks out against driving on the right);
  that direction carries down a chain of ways until the first real junction; a closed way is a
  roundabout; a short pair of ways sharing both ends in opposite order is a split round a median.
  Everything else is two-way with cars offset to the right of the centreline. Routing is shortest
  time on the graph with residential and service streets slower than the boulevard, so through
  traffic keeps to Davis Boulevard and only trips that end on a side street use it.
- **Bridges.** The map ends a short way out on each span and draws no mainland. Cars fade in at
  the end of the inbound span and out at the end of the outbound one.
- **Carts.** Routed on the same graph with bridge spans removed, so no cart route can cross one.
- **People and bicycles.** Footways, cycleways, paths and the edges of residential streets.
- **Water.** A 6 m grid of clearance from the scene's shore field, with the harbour's decks and
  berths blocked. A cost field from one hand-placed offshore lane round the island (150 to 250 m
  off the mapped shore, in scene metres, checked by test to be in open water) gives every dock,
  slip and mooring a route out that stays in the water and mid-canal. The lane's east side is
  Seddon Channel; its gates lead off the map north and south.
- **Air.** Runway ends and taxiways as mapped. Circuits are built from the runway ends with the
  published directions (04 and 36 right, 22 and 18 left), which puts every circuit over the water
  east of the airport. The hospital's pads are the two the scene already draws on the roof.

Limits, stated in `DATA_SOURCES.md`: inferred one-way streets, an offshore lane that is not a
charted channel, no mainland, no Harbour Island.

## Models and batches

Three draws for everything that moves, whatever the number of movers.

1. **Solids.** One mesh holding a fixed number of copies of each model (cars, cart, person, dog,
   cyclist, each boat kind, aeroplane, helicopter). Each copy is a slot; a small float texture
   holds every slot's place, turn, size, colour and fade, and the Lambert shader is patched to read
   it. This is instancing with more than one model in a single draw; an `InstancedMesh` for each
   model would be twelve or more draws. Slots not in use have no size and draw nothing. Receives
   the scene's shadows; casts none into the shadow map.
2. **Shades.** One mesh of a plain box for each slot, flattened onto the ground or the water along
   the sun's direction: a crisp shadow that agrees with the scene's sun, with no second shadow
   pass. Off when the sun casts nothing.
3. **Glows.** One additive `InstancedMesh` of soft quads: headlights and tail lights after dark,
   boat lights, wakes, runway edge lights and the airport beacon. No light sources.

Per frame: no geometry, material or object is created; the slot texture (a few kilobytes) and the
glow matrices are rewritten in place.

Scale. At the whole-island view a car is about one pixel. Vehicles, boats and aircraft are drawn
up to 3 times their size at the farthest zoom and at true size from a middling zoom in; people
are left out below the zoom where a person is under a pixel. Recorded as a decision.

## Capacity and quality

| | Level 0 to 1 | Level 2 | Level 3 |
| --- | ---: | ---: | ---: |
| Cars and carts | 72 | 54 | 36 |
| People, dogs, bicycles | 110 | 80 | 50 |
| Boats | 44 | 36 | 28 |
| Aircraft | 6 | 6 | 6 |

Fewer movers on a slower level, the same rules. Continuous motion follows the existing motion
policy at every level.

## Budgets

- Draw calls: 3 more in a daytime frame, 2 at night (no shades). Target was 8.
- Triangles: under 30,000 more, most of them degenerate when few movers are out.
- Script: `update` under 1 ms a frame on a desktop for a full load.
- Memory: under 3 MB of buffers, one 512 by 4 float texture.
- Start-up: the graph, the routes and the water field are built after the first picture in the
  existing idle warm-up, in under 60 ms on a desktop.
- When movers may not move, zero added frames.

## Milestones

1. Paths, graph, water field, batches, the seam in `scene.ts`, the toggle, tests for the loop and
   the time model.
2. Cars, carts, people, joggers, dog walkers, bicycles. The car pattern is reshaped to the
   Davis Boulevard count pattern the brief gives, with its basis label, test and research note
   changed together. Construction is left out: the scene marks no cleared or rebuilding lot.
3. Boats: voyages from berths tied to `boatAway`, passing boats in Seddon Channel, the water taxi,
   kayaks, anchored boats at sunset, race fleets only in the windows the brief gives.
4. Aircraft at Peter O. Knight, helicopters at the two roof pads, runway lights and beacon.
5. Stretch, only if 1 to 4 are done, verified and inside the budget: commercial ships need Harbour
   Island and the port shorelines, which the map does not have. Expected to be left out.
6. Stretch: historical life. Expected to be left out; the past years stay as they are.

## Principal risks

- **A forked loop.** Guarded by using only `loop.request()` and the one existing timer, and by
  tests that count pending frames through toggles, scrubs, remounts and returns to live.
- **Movers through buildings or across land.** Roads come from the map; water routes are checked
  in tests against the shore field; taxi routes follow mapped taxiways.
- **The shader patch.** One patched Lambert material; if it fails to compile the batch is not
  shown and the atlas is otherwise unchanged.
- **The walk.** A street-level view needs better models than a miniature does. Movers are not
  drawn on the walk in this change.
- **Facts that cannot be read from here.** The network allows no source for the count, the yacht
  club calendar, the taxi's hours, the city code or the airport's circuits. They are recorded as
  the owner's brief of 2026-12-20 gives them, labelled so, and listed for review.
- **This machine cannot show smooth motion.** Motion evidence is a sequence of frames at stepped
  times, and the motion policy is tested by counting frames, not by watching.

## What the build changed

The plan above is as it was written before the build. These are the places where the build found
a better way; `DECISIONS.md` and the pull request's README describe the result.

- **The movers have one time, not two.** The plan gave every mover `state(sim, at, seed)` and
  gated trips on `min(start of trip, at)`. As built, everything is a pure function of `sim`
  alone: a timetable decides each trip from the level at the trip's own start, which is a
  function of its place in the timetable. This is simpler, and it removed the case where a
  long-held scene and its traffic disagree.
- **A held hour is played for thirty minutes and starts again.** The plan let `run` grow
  without limit. Left to run, a held five o'clock would have become six with the light still at
  five. The restart is a jump of the movers' clock, so it fades like any other.
- **`update(sim, look)` and `census()`** in place of `update(sim, at, view)` and `summary()`.
  `look` carries the scale, the darkness, the sun and the share of movers the level draws.
- **Capacity is a share, not a table.** There is room for 52 saloons, 46 taller cars, 24
  pickups, 20 carts, 80 people, 24 dogs, 16 bicycles, 5 aeroplanes, 2 helicopters and 57 boats
  of eight kinds, and a level draws all of what is about, 85%, 65% or half. Which movers are kept
  is fixed by each mover's own seed, so stepping a level down does not reshuffle the island. The
  room for cars and carts was raised late, when a count through three days showed the weekday
  evening peak could hold more saloons than there were places for.
- **The water has a lane, not a cost field alone.** Routes out of the canals are found on the
  grid; round the island, boats follow a lane by bearing from a point in the middle, with the
  sector behind the bridges closed. A test found nineteen boats whose way out crossed the
  island because that sector was drawn too wide; it was narrowed, and the test now checks every
  berth's route against the land and the decks.
- **Runway centrelines are the long axis of the mapped outline,** not the mean of its corners,
  which lay toward one edge.
- **The race course moved.** Laid from the lane's bearings it crossed the land south of the
  yacht club; it is now in open water south-west of the Seaplane Basin.
- **The switch stands on the sunrise line of the clock.** With a row of its own the open clock
  was 50 px taller: on a phone the slider went under the landmarks' bar, and in the Village the
  switch went under the timeline. Found by the existing phone test and by looking.
- **`?atlasflow=1`.** The plan said the motion rules would be tested by counting frames, not by
  watching. On a machine with no graphics card the atlas stills everything after two frames, so
  there were no frames to count. The flag keeps things moving for a test; nothing links to it.
- **Budgets as measured** are in the README. Three draws by day and two at night, as planned.
- **The Village got its own people and parked cars.** The plan put Village walkers on the street
  graph like everyone else. Looked at closely, lunch in the Village was one car and nobody on
  foot, with every stall empty. People now keep to lines on the street model's two pavements and
  cars stand in the stalls the lidar shows, both numbered by the Village's own pattern
  (`src/atlas/life/village.ts`).
- **With nothing that moves in sight the view is looked at five times a second,** not thirty.
  The plan had the loop draw at speed whenever anything was in being anywhere.
- **People are drawn up to half as large again** until they stand twelve pixels tall. The plan
  enlarged them only in the far view, where they are not drawn at all.
