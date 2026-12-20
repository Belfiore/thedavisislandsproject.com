# The 3D atlas in motion: what is known, described and assumed

Written 2026-12-20 for the time-of-day work on `/explore` and `/village`. This file was to come from the map life work (moving traffic, people, boats and aircraft). That work has not been built: at commit `55479ce` and on this branch the atlas has no moving traffic, no people and no aircraft, and no build order with stretch steps. So this file starts here, and it covers only what the time of day needs.

It is not a research report. No traffic count, pedestrian count, marina log, lighting survey or flight record of Davis Islands is in this repository, and none was found or read for this file. Everything below is one of three things, and says which:

- **from research**: a source outside the schedule supports the pattern.
- **described by Seb**: the owner described it. A described pattern, not a measured count.
- **plausible assumption**: nobody described or measured it. It is what such a place usually does.

The schedule itself is `src/atlas/day-rhythm.ts`, the dated events are `src/atlas/calendar.ts`, and `tests/day-rhythm.test.ts` fails if the table here and the schedule disagree on a name, a basis or what is applied.

## What is applied today, and what is data only

Three things that already exist on the map follow the time:

- **Lit windows.** The share of windows lit follows the hour and the sun: none by day, most in the evening, few after midnight, the hospital lit all night (`litShare`, `windowLit`). Which windows are lit is fixed by a hash, so the same time gives the same windows.
- **Lamps.** On as the sun goes down, by the same curve as the sky's own darkening (`lampsOn`, equal to the light rig's `lamps`).
- **Docked boats.** A modest share of the boats at the docks are away for part of the day, more at a weekend: some leave in the early morning, the others after midday, and all are home by a little after sunset (`boatAway`). At most about one boat in ten is out on a weekday and about one in five at a weekend. These shares are illustrative, not counted at any marina.

Everything else in the schedule is data and pure functions with tests, and drives nothing: there is no traffic system, and none was built here. `activity(kind, time)` gives each kind of thing a level from 0 to 1, `active(seed, level)` says whether one thing is about, and `presence(seed, kind, time)` fades it in and out over six seconds of the atlas's time. They are ready for the map life work to use.

The atlas says so on the page: "Time-of-day activity and night lights are illustrative: they follow described and assumed daily patterns, not counts, logs or a schedule."

## The daily patterns

The hours and levels in the schedule are the atlas's own choices for drawing each pattern. Where a pattern is described by Seb, the description is his and the numbers are still a choice. No level is a count.

| Pattern | Basis | Second basis | Today | What it is |
|---|---|---|---|---|
| Early morning | plausible assumption | | applied today | Joggers and dog walkers on the Davis Island Trail and Severn Avenue. Boats leaving the marinas and the Seaplane Basin ramp, more of them at a weekend. Applied to the docked boats only. |
| Weekday morning commute and school run | plausible assumption | | data only | More cars on the Davis Islands bridges, Davis Boulevard and the Tampa General loop on a weekday morning. |
| Lunch | described by Seb | | data only | More cars in the Village, and more traffic heading to Tampa General than to houses. Some visitors come to the island only for lunch and leave afterward. |
| Working hours | plausible assumption | | data only | Construction crews and trucks only where the scene already shows construction or data supports it; otherwise few and generic. No building is added and no lot is changed. |
| Older residents | described by Seb | plausible assumption (the timing: out walking in the morning and the late afternoon) | data only | At home for parts of the day and out walking at others. |
| Afternoon | plausible assumption | | applied today | Marina and yacht club activity, more of it at a weekend. Golf carts on island roads only, never on the bridges. The brief gives this pattern no basis, so it is held as the weakest. Applied to the docked boats only. |
| Cruise departures | plausible assumption | | not drawn | Around 3:30 to 4 PM on Sparkman Channel, as the brief states it. No sailing schedule was read. Not drawn: the scene has no big ships, and neither Harbour Island nor the port shorelines are drawn. The brief gives this pattern no basis. |
| Sunset | from research | described by Seb (the same pattern) | data only | More people, cars, carts and cyclists heading down Severn Avenue to Davis Islands Beach and the south tip, with boats anchored offshore. Tied to the computed sunset for the date. |
| Evening | plausible assumption | | applied today | Dinner traffic in the Village, then quieter. Applied to the lit shopfronts only. |
| Night | plausible assumption | | applied today | At 9 PM, for example: few cars, few people, and mostly still boats at the marinas and docks. Applied to the docked boats, all home, and to the windows going dark after midnight. |
| Tampa General | plausible assumption | | applied today | Shift-change traffic, drawn around 7 AM and 7 PM, and occasional Aeromed helicopter flights at plausible times. Never presented as a real schedule. The brief gives this pattern no basis beyond "plausible times". Applied to the hospital's windows only, lit through the night. |
| Ordinary daytime | plausible assumption | | data only | Not one of the patterns the brief lists. A middling level between the listed patterns, so the hours between them are not drawn as quiet as the night. |

Two notes on the bases:

- **Sunset** is marked "from research, and described by Seb" in the owner's brief. The research it refers to is not in this repository, so this file cannot cite it. The basis is recorded as the brief gives it; the source should be added here when it is to hand.
- **Afternoon, Cruise departures and Tampa General** have no basis in the brief. They are held as plausible assumptions, the weakest of the three, and the schedule marks each `unstated`.

### Left out: yacht club racing

The brief describes Thursday evening races, Sunday races and the Full Moon series, and says to take the days, hours and Full Moon dates from the Davis Island Yacht Club's published calendar and cite it, and not to compute race dates from moon phases. The repository has no source for any of it, and the club's calendar could not be read from the machine this was written on. So no race is in the schedule, no race fleet is drawn on any day, and nothing is computed from the moon. It goes in when the calendar is cited.

### Rules the schedule carries

- Golf carts keep to island roads and are never drawn on the bridges.
- No big ship is drawn in Seddon Channel. The one exception is the Gasparilla ship and its flotilla, inside an invasion's window only (`flotillaAllowed`), and nothing is drawn for it today.
- No Cross Bay Ferry.
- Construction crews appear only where the scene already shows construction or data supports it.
- Past years show none of this: time of day applies only when the year control is on the record's present year.
- With reduced motion, a change of time puts things where they are at that time and nothing moves continuously.

## The sun

Sunrise, sunset and civil twilight are found by root-finding on `sunAt()` (`src/atlas/sky.ts`), the function that lights the scene: the sun's centre at 0.833 degrees below the horizon for sunrise and sunset, and 6 degrees below for civil twilight. No time is written down.

`sunAt()` is a low-precision formula, so it was checked against the method of NOAA's solar calculator (after Meeus), worked independently in `tests/sun-times.test.ts`. NOAA's and the Naval Observatory's own tables could not be fetched from this machine, so the independent calculation is the reference. For the island (27.918 N, 82.455 W):

| Date | Sunrise | Against NOAA's method | Sunset | Against NOAA's method |
|---|---|---|---|---|
| 21 June 2026 | 6:34 AM EDT | 0.1 s later | 8:29 PM EDT | 0.7 s earlier |
| 21 December 2026 | 7:16 AM EST | 1.7 s earlier | 5:39 PM EST | 0.9 s earlier |

Five other dates (both equinoxes and the three event dates) agree within 3 seconds. The limit was 2 minutes, so the low-precision formula is kept. The published tables for Tampa, as remembered and not re-fetched, give about 6:35 AM and 8:29 PM for 21 June and 7:17 AM and 5:40 PM for 21 December, which is the same to the minute or within one.

## Dated events

An event is listed only with a date and time from an official source. The three below are as the owner's brief of 2026-12-20 gives them, which says they were checked that day. The official pages could not be read from this machine, so nothing here was confirmed again and nothing was added. Sources are entered in `DATA_SOURCES.md` (T02 to T04).

| Event | When | Status | On the map |
|---|---|---|---|
| Gasparilla invasion | Sat, Jan 31, 2026, about 11:30 AM to 1 PM | held | A label beside the time control. No route: in 2026 the route was shortened for wind, and no source here says what was sailed. |
| Holiday Lighted Boat Parade | Sat, Dec 19, 2026, from 6:15 PM; end loose, 8:30 PM used | listed | A label beside the time control. Nothing on the map: the route is on the Hillsborough River, outside the drawn area. |
| Gasparilla invasion | Sat, Jan 30, 2027, about 11:30 AM to 1 PM | planned | A label beside the time control, marked planned. No route until the Coast Guard's regulated area for the year is read and there are boats to draw. |

"Listed" means the date has passed and the official listing is the record; nothing here says whether the parade ran as listed.

**The boat parade's end is in conflict.** The City of Tampa's page has the parade start at 6:15 PM on the Hillsborough River near Sparkman Wharf and run through the Convention Center Basin to Armature Works, and gives no end. The Tampa Riverwalk calendar lists 6:15 to 8:30 PM and has the boats return to Sparkman Wharf. The City's page is used for the start and the route; 8:30 PM is the only end either gives, so it closes the window, marked loose.

## What could not be verified here

- The three event pages (City of Tampa, Tampa Riverwalk, Gasparilla Pirate Fest), the City's 2027 parade information page and the Coast Guard's special local regulation: not reachable from this machine.
- What route the 2026 invasion sailed.
- The Davis Island Yacht Club's race calendar.
- NOAA's and the Naval Observatory's published sunrise and sunset tables: replaced by an independent calculation.
- The research behind the Sunset pattern: not in the repository.
- Any count of cars, people, boats or flights, and any survey of lit windows. None exists here, and none is claimed.
