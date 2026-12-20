# Draft entries for DECISIONS.md

Written for `fable/atlas-time-of-day`. `DECISIONS.md` and `PROGRESS.md` were not edited on this
branch; these are to be moved in, or changed, when the branch is integrated.

## The atlas has one clock, and today's map is drawn at the time in Tampa

Today's island and today's Village are drawn at a time of day: the real time in Tampa unless the
reader chooses one. The time is held by one clock (`src/atlas/clock.ts`) and read once a frame by
the one drawing loop (`src/atlas/loop.ts`), which `src/atlas/scene.ts` now uses in place of its own
frame handle. Tampa's wall time and the instant are converted through `Intl` for America/New_York,
never by a fixed offset.

- **One timer.** A live map with nothing moving draws no frames, so the clock sets one timeout for
  the next minute. Only a paint re-arms it, and it is stopped while the page is hidden. There is no
  second animation frame, no interval and no clock for a layer.
- **Everything is worked out from the time, never added up frame by frame.** The same time always
  gives the same picture, so a scrub backward, a link and a screenshot all agree.
- **A change of time rebuilds nothing.** It sets light values, two numbers on the shared surface
  shader and one on the lamp mesh.
- **A past year has no time of day.** It keeps the fixed sun and its still look. The year control
  decides, and the clock is not shown.
- **The time is never eased,** so reduced motion needs no case of its own: a change of time is one
  new picture.

## The page opens live, and the fixed sun has an address of its own

The owner's brief asks for a live default. The pictures and measurements of the fidelity work were
all made under one fixed sun, and a page that opens at the real time would make every one of them a
different picture. So there are three states, not two: live (no `at` in the address), a chosen time
(`?at=2026-12-19T21:00`, Tampa time) and the fixed sun (`?at=fixed`).

- **The scene given no time draws the fixed sun.** That is what a past year gets and what
  `?at=fixed` asks for. Checked against a build of the commit this branch started from: the same
  view is the same in every pixel.
- **The page's choice is one constant,** `opensLive` in `src/atlas/day-clock.ts`.
- **The harness asks for the fixed sun by default.** `address()` in `scripts/atlas-bookmarks.mjs`
  adds `at=fixed` unless a time is asked for, and the kept-picture test asks for it too.
- **A chosen time is kept within twelve months of today,** because the buildings are today's on
  every date and the label says so. A time in the hour the spring skips moves forward to the first
  real time; a time in the repeated autumn hour means its first occurrence.

Considered and not kept: opening under the fixed sun with "Now" one press away. It keeps every old
link's picture, and it is not what was asked for.

## The time control is a chip that opens, apart from the years

The years run along the bottom of the map. The time of day is a chip at the map's top left, under
the note about the land (on a phone at the lower left, above the years with a record), so the two
cannot be taken for one another. Closed it shows the time, the part of the day and whether the map
is live. Open it has the slider, sunrise and sunset for the date, six quick times, the day stepper
and "Now".

- **Every control is at least 44 px each way,** a button or a range input, with the time as text.
- **On a phone the open panel is cut down,** because it lies over the map it changes: no heading,
  no scale under the track, the note as far as its colon. It still covers the middle of the map
  while it is open. Closed, it gives up its icon when "Now" stands beside it, so the pair ends
  short of the pins at the island's south end.
- **The time is announced when it settles, and live mode once,** not every minute.
- **Without WebGL** the time, the part of the day and any event are a line of text.

## Night is brighter than night, so the map can still be read

Under the horizon the light rig falls to a night of its own (`nightlight` in `src/atlas/light.ts`).
At its first strengths the whole island at 9 PM was a dark shape on black water. The night sky
light was raised from 0.74 to 1.2 on the map and from 0.98 to 1.55 on the walk, and the water's
night tone from `#22304d` to `#2b3a5a`. That is under a fifth of the day's sky light. The whole
island at night is still the weakest picture, and the houses show no light because they have no
modelled windows.

- **Midday is untouched.** For a sun 24 degrees up or more the rig returns the fixed-sun day's
  values, with only the direction moving, so survey colours hold through the middle of the day.
- **Shadows are drawn again when the sun has moved 0.2 degrees,** and not at all once it casts
  nothing.

Not built: moonlight, and lights reflected in the water.

## Only the lamps the survey shows are lit, and nothing else on the island

After dark the Village's street lamps glow: a halo at the head and a warm pool on the ground, one
mesh and one draw call, with no real light added to the scene (`src/atlas/lamps.ts`). It is in the
scene only at night, in the Village close-up, on today's map.

- **Three of the survey's thirteen lights are lit:** the two lanterns and the cobra head, the
  forms a dated street view shows carrying a lamp. The nine poles that only the lidar found may be
  utility poles, signals or sign posts, and the plain shaft carries no lamp in the record, so they
  stay dark.
- **No lamp is lit anywhere else,** because no lamp is mapped anywhere else. A dark street on the
  rest of the island is a gap in the record, not a finding that it is unlit.
- **That the lamps are on, their colour, their brightness and the width of the pool are
  illustrative.** No lighting survey stands behind them.

## Lit windows are dressing, the same pane every night, and never a count

A share of the modelled panes is lit after dark. Each pane has a fixed place in the order panes
come on and go off, so the same windows are lit at the same time on any visit, and a pane lit at a
small share stays lit as the share grows. The share follows the hour: none by day, most in the
evening, few after midnight (`modelledLit()` in `src/atlas/day-clock.ts`, from the habits in
`src/atlas/day-rhythm.ts`). The glass and its shader were there already, so the windows cost
nothing more to draw.

- **It is not a count of anything.** The note beside the control and the About page both say that
  time-of-day activity and night lights are illustrative.
- **One share for every modelled pane.** Tampa General has a habit of its own in the data, but its
  panes share a mesh and a shader value with the rest, so it is not yet drawn apart.
- **Houses have no modelled windows and show none.** Drawing them in the wall shader is not done.

## The day's rhythm and the events are data, and no traffic is drawn

Map life has not landed, so nothing moves by the hour. The day's twelve patterns
(`src/atlas/day-rhythm.ts`) and the dated events (`src/atlas/calendar.ts`) are data and pure
functions with tests. Building cars and people here would have put uncounted activity on the map
with nothing reviewed behind it.

- **Each pattern carries the basis the brief gives it:** described by the owner, from research, or
  a plausible assumption. The three the brief gives no basis (Afternoon, Cruise departures, Tampa
  General) and "Ordinary daytime" stay marked illustrative.
- **Every event is a label only.** When the chosen time falls inside a listed event its name and
  date appear by the clock; nothing is animated for it. The Holiday Lighted Boat Parade is marked
  as listed, not as held, and its two sources' disagreement about the end is kept.
- **The events' sources were not read again** in the sessions that wrote this. Their pages cannot
  be reached from the machine it was written on, and each record says so.
- **Yacht club racing is not listed.** Its dates are to come from the club's published calendar,
  which was not available, and are not to be worked out from the moon.
- **Boats away from their docks and lights on docked boats are asked of the marina only if it
  offers them.** On this branch it does not, so every boat is at its dock and dark.
