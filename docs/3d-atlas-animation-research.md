# The 3D atlas in motion: what is known, described and assumed

Written 2026-12-20 for the time-of-day work on `/explore` and `/village`, and extended the same day for map life: the cars, golf carts, people, boats, aircraft and helicopters that move on today's island (`src/atlas/life`). It covers what the time of day and the movement need, and says of each pattern where it comes from.

It is not a research report. No traffic count, pedestrian count, marina log, lighting survey or flight record of Davis Islands is in this repository, and none was found or read for this file. Everything below is one of three things, and says which:

- **from research**: a source outside the schedule supports the pattern.
- **described by Seb**: the owner described it. A described pattern, not a measured count.
- **plausible assumption**: nobody described or measured it. It is what such a place usually does.

The schedule itself is `src/atlas/day-rhythm.ts`, the dated events are `src/atlas/calendar.ts`, and `tests/day-rhythm.test.ts` fails if the table here and the schedule disagree on a name, a basis or what is applied.

## What is applied today, and what is data only

Three things that stand still on the map follow the time:

- **Lit windows.** The share of windows lit follows the hour and the sun: none by day, most in the evening, few after midnight, the hospital lit all night (`litShare`, `windowLit`). Which windows are lit is fixed by a hash, so the same time gives the same windows.
- **Lamps.** On as the sun goes down, by the same curve as the sky's own darkening (`lampsOn`, equal to the light rig's `lamps`).
- **Docked boats.** A modest share of the boats at the docks are away for part of the day, more at a weekend: some leave in the early morning, the others after midday, and all are home by a little after sunset (`boatAway`). At most about one boat in ten is out on a weekday and about one in five at a weekend. These shares are illustrative, not counted at any marina.

And map life (`src/atlas/life`) draws things that move, from the same schedule:

- **Cars, golf carts, people and cyclists.** How many set out at an hour follows `activity(kind, time)`: each kind has a timetable of places, and the level says what share of the places hold a trip. Where they go follows the same levels: more to the Village at lunch and in the evening, more to the hospital at its busy hours, more toward the beach as sunset nears. Golf carts keep to island streets and are fewer after dark. The Village's own pattern also numbers two things that are only there: people on its two pavements, who are counted by what the hour adds to the level the Village keeps overnight, so that nobody strolls a shut street; and cars standing in its marked spaces, about half of them at lunch and in the evening and one or two overnight. A parked car is not counted as traffic.
- **Boats.** A boat that leaves a berth is the boat the marina draws there, at the times `boatTrip` gives, which are the same numbers `boatAway` uses to empty her berth. Other boats pass by day, more at a weekend; boats anchor off the beach toward sunset; and a race fleet sails only in the windows below.
- **Aircraft and helicopters.** Light aircraft at Peter O. Knight Airport: a circuit is flown at every hour, so one is always in the air, and from 7 AM to 7 PM others arrive and depart between them. A helicopter lands on Tampa General's rooftop pads and leaves again every few minutes by day, less often at night. Toward sunset, helicopter tours lift from an apron at the airport and fly once round the island. All three are far busier than the real field and the real hospital: the owner asked on 2026-12-21 for aircraft and helicopters that are easy to find, and the numbers are the atlas's choice, not a count.

Everything is a pure function of the time and a fixed seed: the same time gives the same island. Nothing is a count, a log, a schedule or a live position.

The About page says so, and Map help on the map says it in fewer words: "Movement, time-of-day activity and night lights are illustrative: the cars, boats, people and aircraft show plausible activity on today’s roads and waterways from described and assumed daily patterns, not counts, logs, a schedule or live tracking."

## The daily patterns

The hours and levels in the schedule are the atlas's own choices for drawing each pattern. Where a pattern is described by Seb, the description is his and the numbers are still a choice. No level is a count.

| Pattern | Basis | Second basis | Today | What it is |
|---|---|---|---|---|
| Early morning | plausible assumption | | applied today | Joggers and dog walkers on the Davis Island Trail and Severn Avenue, and on the walk along Bayshore Boulevard, which is fuller now and toward evening than in the middle of the day. That walk’s share is the atlas’s own choice: no count of people there is in this repository. Boats leaving the marinas and the Seaplane Basin ramp, more of them at a weekend. |
| Weekday traffic | described by Seb | plausible assumption (the levels, and the hospital’s share of the morning) | applied today | Cars on the bridges and Davis Boulevard on a weekday, in the shape the owner’s brief of 2026-12-20 gives for a count on Davis Boulevard: quiet from about 2 to 5 AM, a morning peak around 7:15 AM, midday at about 60 to 70 percent of the evening peak, an evening peak from about 4 to 6 PM, activity continuing to about 8 PM, and quieter after about 9 PM. The count itself is not in this repository and was not read: the shape is as described, the levels are the atlas’s choice, and nothing here counts vehicles. The cars that go by on Bayshore Boulevard without coming to the island keep the same hours. No count for Bayshore is in this repository: how many cars it has here, and how many of the island’s take it, are illustrative. No school bus or school drop-off is drawn. |
| Lunch | described by Seb | | applied today | More cars in the Village, and more traffic heading to Tampa General than to houses. Some visitors come to the island only for lunch and leave afterward. |
| Working hours | plausible assumption | | data only | Construction crews and trucks only where the scene already shows construction or data supports it. No building is added and no lot is changed. Today's scene marks no cleared or rebuilding lot, so none is drawn. |
| Older residents | described by Seb | plausible assumption (the timing: out walking in the morning and the late afternoon) | applied today | At home for parts of the day and out walking at others. |
| Afternoon | plausible assumption | | applied today | Marina and yacht club activity, more of it at a weekend. Golf carts on island roads only, never on the bridges. The brief gives this pattern no basis, so it is held as the weakest. |
| Cruise departures | plausible assumption | | applied today | Around 3 to 4 PM, as the brief states it: one cruise ship casts off at 3:50 PM every day, another at 3:30 PM on the days two or more call, and a third at 3:10 PM on Saturday and Sunday. Each is turned in the basin at the head of Sparkman Channel and goes down Sparkman Channel and Cut D, escorted the whole way by a tug and a police boat: alongside her in the harbour, and ahead of her and astern in the cut. No sailing schedule was read. The brief gives this pattern no basis. |
| Cruise arrivals | plausible assumption | | applied today | Around 7 AM, as the brief states it: alongside at 7:05 AM every day, 6:40 AM on the days two or more call and 6:15 AM on the days three do, coming up the channel from about half past five and turned in the basin. No arrival schedule was read. The brief gives this pattern no basis. |
| Port traffic | plausible assumption | | applied today | Cargo ships, tankers, barges and tugboats, as the brief lists them: a freighter most other days, a tanker on the days between, and a barge with her tug on most days, at berths on Hookers Point, each turned in the basin. No two ships are under way in the cut at once going opposite ways. No port schedule was read. The brief gives this pattern no basis. |
| Sunset | from research | described by Seb (the same pattern) | applied today | More people, cars, carts and cyclists heading down Severn Avenue to Davis Islands Beach and the south tip, with boats anchored offshore. Tied to the computed sunset for the date. |
| Sunset helicopter tours | described by Seb | plausible assumption (the hours, the route, how many there are and where at the airport they lift from) | applied today | Helicopter tours from Peter O. Knight Airport toward sunset, as the owner asked on 2026-12-21: up from an apron at the airport, once round the island off its shore, and down again. No operator, timetable or route was read. Tied to the computed sunset for the date. |
| Evening | plausible assumption | | applied today | Dinner traffic in the Village, then quieter. At a weekend, a lower late-afternoon rise in cars than a weekday's. |
| Night | plausible assumption | | applied today | At 9 PM, for example: few cars, few people, and mostly still boats at the marinas and docks. |
| Tampa General | plausible assumption | described by Seb (that helicopters land on the building and take off again) | applied today | Shift-change traffic, drawn around 7 AM and 7 PM, and helicopters at the rooftop pads. The brief asked for occasional Aeromed flights at plausible times; on 2026-12-21 the owner asked that helicopters be seen to land on the building and take off again, so one comes every few minutes by day and less often at night, far more often than air ambulances fly. Never presented as a real schedule. The brief gives the hours no basis beyond "plausible times". |
| Ordinary daytime | plausible assumption | | applied today | Not one of the patterns the brief lists. A middling level between the listed patterns, so the hours between them are not drawn as quiet as the night. For cars it is the weekend's level only: the weekday has its own described pattern. |
| Yacht club racing | described by Seb | | applied today | Race fleets in the windows the owner's brief of 2026-12-20 gives: Thursday evenings in the summer series, in 2026 from April 16 to October 8; an occasional Sunday afternoon; and the Full Moon series on December 17, 2026 and January 21, February 18 and March 18, 2027, around a 7 PM first warning. The club's calendar was not read from this machine. No race day is computed from the moon. |
| People in places | plausible assumption | | applied today | Who is on the courts, the fields, the playgrounds, at the pools, with the dogs, by the water and in the gardens, by the hour and by weekday or weekend. Where the places are is measured; how many people are at each, what they do and when they come is the atlas's own choice. No booking, opening hour, league or count was read. After dark, only where there is light: on the courts and the fields until their lamps go out at 10 PM, and at the tables of the Village. |

Two notes on the bases:

- **Sunset** is marked "from research, and described by Seb" in the owner's brief. The research it refers to is not in this repository, so this file cannot cite it. The basis is recorded as the brief gives it; the source should be added here when it is to hand.
- **Afternoon, Cruise departures, Cruise arrivals, Port traffic and Tampa General** have no basis in the brief. They are held as plausible assumptions, the weakest of the three, and the schedule marks each `unstated`. For Tampa General the owner has since described one thing, that helicopters land on the building and take off again; when and how often is still the atlas's choice.
- **Sunset helicopter tours** are not in the brief. The owner asked for them on 2026-12-21. That there are tours from the airport toward sunset is his description; everything about how they are drawn is an assumption.

### Left out

- **Construction activity.** The brief allows crews and trucks only at a lot the existing scene identifies as cleared or rebuilding, within the City's construction hours (Monday to Friday 7 AM to 6 PM, Saturday 8 AM to 6 PM, Sunday 10 AM to 6 PM). The scene identifies no such lot, and no building may be added, removed or changed to make one. So none is drawn.
- **School buses and school drop-off.** The brief rules them out. The weekday morning peak is drawn as cars only.
- **The Gasparilla invasion.** The brief allows the pirate ship and her flotilla in Seddon Channel inside an invasion's window, the next on January 30, 2027. Nothing is drawn for it: no route for the year has been read, and no ship of any size is drawn in Seddon or Garrison Channel at any time.
- **Historical life.** Earlier years show nothing moving. Modern traffic is never backdated, and no period traffic was researched or built.

### The weekday shape, and what is measured against it

The brief describes the weekday pattern as that of a count on Davis Boulevard. A count is of vehicles passing a point in an hour. What follows it here is the number of cars that set out in an hour, over the bridges and about the island: at midday that is 60 to 70 percent of the evening peak, as described. The number of cars on the map at one moment is a different thing, because some trips are longer than others: toward sunset more cars go the length of the island to the beach, so in the winter months the evening peak shows more cars at once than its share of trips alone would. `tests/atlas-life-traffic.test.ts` checks both.

The weekend's shape is an assumption: no commute, a later start, and a lower late-afternoon rise.

### Rules the schedule carries

- Golf carts keep to island roads and are never drawn on the bridges.
- No big ship is drawn in Seddon Channel. The one exception is the Gasparilla ship and its flotilla, inside an invasion's window only (`flotillaAllowed`), and nothing is drawn for it today.
- A large ship keeps to the middle of the dredged channel on NOAA's chart, from the open bay up Cut D and Sparkman Channel, is turned only in the basin at the head of Sparkman Channel, and is never drawn in Seddon or Garrison Channel. Runway 22's landings come in high enough to cross the channel at about 70 m, above the tallest ship.
- No Cross Bay Ferry.
- Construction crews appear only where the scene already shows construction or data supports it. Today none is drawn.
- A race fleet is drawn only inside a window the brief gives. Race days are never computed from the moon.
- A boat is never drawn at her dock and under way at once.
- The water taxi passes the northern tip only in its hours: Monday to Thursday 11:30 AM to 6:30 PM, Friday to Sunday 11:30 AM to 9:30 PM, as the brief gives them.
- Circuits at the airport are flown on the side the brief gives for each runway: 04 and 36 right, 22 and 18 left.
- Helicopters come to the hospital only at the two rooftop helipads the scene draws on Tampa General, and follow no schedule.
- One runway is in use for a whole day, as if by the wind, so the circuit is never flown two ways at once. Which runway is the atlas's choice.
- Helicopter tours lift from the middle of a mapped apron at the airport, because the map shows no helipad there, and fly round the island over the water.
- Past years show none of this: time of day applies only when the year control is on the record's present year.
- With reduced motion, a change of time puts things where they are at that time and nothing moves continuously.
- With map life left out (`?life=0`), in fixed mode (`?at=fixed`) and in the walk view, nothing that moves is drawn or worked out.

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
- The Davis Island Yacht Club's race calendar. The race windows are as the owner's brief gives them.
- The count on Davis Boulevard that the weekday shape is described from. It is not in the repository.
- The water taxi's hours, the airport's hours and pattern directions, the golf cart rule and the construction hours: all as the owner's brief gives them, not re-read at their sources from this machine.
- NOAA's and the Naval Observatory's published sunrise and sunset tables: replaced by an independent calculation.
- The research behind the Sunset pattern: not in the repository.
- Any count of cars, people, boats or flights, and any survey of lit windows. None exists here, and none is claimed.
