# Atlas map life: things move on today's island

Branch `fable/atlas-map-life`, from `fable/atlas-time-of-day` at `5d32388`. Today's island now has
cars on the bridges and the boulevard, golf carts on the island's streets, people walking, jogging,
cycling and walking dogs, boats that leave their berths and come home, boats passing in the
channel, a water taxi, a race fleet in the yacht club's windows, light aircraft always in the
circuit at Peter O. Knight, a helicopter landing on Tampa General's roof every few minutes, and
helicopter tours round the island toward sunset. How much of each is about follows the hour, the
day of the week and the date.

**The newest part is the next section, on cruise ships and the harbour,** added later on
2026-12-21. Section 0 is the update made earlier that day, after the owner looked at the first
preview. The sections after it were written on 2026-12-20 and have been corrected where the
updates made them untrue; figures that were measured before an update say so.

It is an illustration. Nothing that moves is a real car, boat, aircraft or person, nothing is a
count, a log or a schedule, and nothing is drawn for an earlier year.

Every figure and picture here was made on a machine with no graphics card (Chrome on SwiftShader,
four cores). No frame time in this document was measured on a real card. The figures say how this
branch compares with its base on the same machine, run alternately; they do not say what a frame
costs on a reader's phone.

## Cruise ships and the harbour, added on 2026-12-21

The owner asked: "Add cruise ships", and later said where they may go: "Cruise ships and other
big ships go only in Sparkman Channel and the main ship channel east of Harbour Island. Never put
a big ship in Seddon Channel," and "Make the ships large enough and clear enough to spot from the
overview, in the same way planes and helicopters were made easy to see." Having looked at the
first ship close up, they asked for "a modest pass, not a full rebuild of the model", and: "A
cruise ship is usually accompanied by a tug boat and a police boat. Add both, travelling with the
ship."

### What changed

- **The harbour beyond Davis Islands is drawn.** Harbour Island, the mainland and Hookers Point
  are drawn as flat land from two NOAA charts, US5TPAHI and US5TPAGI (`data/port/port.json`,
  `DATA_SOURCES.md` G09). The chart also gives the dredged channel by its own names, Seddon
  Channel, its turning basin and Garrison Channel, and 22 lit marks, which flash at night. The
  line a ship keeps to, where she is turned and the six berths are the atlas's own, placed against
  the charted wall. No buildings are drawn on the far shores.
- **Ships sail in the charted channel and nowhere else.** Cruise ships come up the ship channel
  from about half past five in the morning. They are turned in the basin at the head of Sparkman
  Channel, lie at a terminal through the day and sail in the afternoon. A freighter, a tanker and
  a barge with her tug come and go to berths on Hookers Point on their own hours. No ship is ever
  given Seddon or Garrison Channel, and no two are under way in the cut at once going opposite
  ways.
- **A cruise ship in the atlas's low-poly manner,** generic, with no line's name or livery. She
  has a rounded, raked bow, a slight swell to her sides, a dark band at the waterline and separate
  windows on five cabin decks with balcony rails. Her deck fronts step back from the bow, eight
  lifeboats a side hang on davits, and she has a bridge with a dark band of glass, a mast, an
  oval funnel raked aft and a pool on the top deck. A white wake and a V from her quarters show
  while she moves.
- **Her escort: a tug and a police boat.** The tug is short and stubby, brick red, with a black
  fender band and a raised wheelhouse. The police boat is white with a blue band and a light bar,
  blue and red, which flashes at night; there is no force's name or crest. In the harbour both
  keep alongside on the side away from her berth's wall, the tug forward of her middle and the
  police boat aft. Out in the cut the tug leads 150 m ahead of her bow and the police boat
  follows 150 m astern, on her own track. The move between the two takes five minutes. They come
  and go at the map's edge with her, leave her five minutes after she is alongside and come back
  four minutes before she sails. The small dark boat the owner saw by her stern was the first
  version's harbour tug; it was reshaped, not doubled.
- **From far off, ships are drawn larger in the cut, and never in the harbour.** A ship is drawn
  up to 1.5 times her size, until a cruise ship is 44 pixels long. Her tug and police boat are
  drawn up to 12 pixels long, at most four and nine times their size.
- **The island's own boats and aircraft give way to the port.** The boats' lane is brought in
  where the far shores or the ships' line come near. Boats bound north leave by Seddon and
  Garrison Channels, and the water taxi goes up Garrison Channel. Landings on runway 22 touch
  down 520 m further along, so that they cross the ship channel at about 70 m, above the tallest
  funnel.
- **The day's rhythm, its tests and the research note were updated together:** cruise
  departures, cruise arrivals and port traffic are applied today, each a plausible assumption.
- **The About page** says that the ships are illustrative and that the far shores and channel
  are drawn from NOAA's charts and are not for navigation.

### Where and when to look

| To see | Address | What happens |
| --- | --- | --- |
| A cruise ship with her escort alongside | `/explore?at=2026-12-21T15:40&cam=1485,-2274,8,250,48` | The ship that sailed at 3:30 PM, at the north end of Upper Sparkman Channel. The tug is alongside forward of her middle and the police boat aft, on the near side. In the next three minutes they move out ahead of her and astern. |
| The same ship with her escort in line | `/explore?at=2026-12-21T15:44&cam=1215,-1555,4,250,48` | The tug 150 m ahead of her bow at the upper left, the police boat 150 m astern in her wake at the lower right. |
| The whole island | `/explore?at=2026-12-21T15:48` | The ship in Lower Sparkman Channel, passing the freighter at her berth on Hookers Point, drawn larger, with the tug ahead and the police boat astern. At the right of the island. |
| A cruise ship coming in | `/explore?at=2026-12-21T06:35` | The ship due alongside at 7:05 AM coming up Sparkman Channel east of the island before dawn, her escort in line. |
| Ships at the terminals through the day | `/explore?at=2026-12-21T12:30` | Two cruise ships lie in Ybor Channel on a Monday, three at the weekend and one on Tuesday and Wednesday. |
| Live | `/explore` | A cruise ship casts off at 3:50 PM every day, another at 3:30 PM on Sunday, Monday, Thursday, Friday and Saturday, and a third at 3:10 PM at the weekend. Each is off the map about half an hour later. |

Pictures, all on Monday 21 December 2026:

| What | 1440 by 900 | 390 by 844 |
| --- | --- | --- |
| 3:40 PM, Upper Sparkman Channel: escort alongside | [picture](1540-weekday-cruise-ship-escort-alongside-desktop.jpg) | [picture](1540-weekday-cruise-ship-escort-alongside-phone.jpg) |
| 3:44 PM, Upper Sparkman Channel: tug ahead, police boat astern | [picture](1544-weekday-cruise-ship-escort-in-line-desktop.jpg) | [picture](1544-weekday-cruise-ship-escort-in-line-phone.jpg) |
| 3:48 PM, the whole island, the default view | [picture](1548-weekday-overview-desktop.jpg), [the ship enlarged](1548-weekday-overview-detail-desktop.jpg) | [picture](1548-weekday-overview-phone.jpg), [the ship enlarged](1548-weekday-overview-detail-phone.jpg) |
| 3:48 PM, the whole island from the south-west | [picture](1548-weekday-cruise-ship-island-desktop.jpg), [the ship enlarged](1548-weekday-cruise-ship-island-detail-desktop.jpg) | |
| 3:44 PM, the ship before and after the modest pass | [before](1544-weekday-cruise-ship-before-desktop.jpg), [after](1544-weekday-cruise-ship-after-desktop.jpg) | |

### What it costs

Measured on 2026-12-21 as in section 6, Chrome on SwiftShader with no graphics card, the full
level forced, a fresh frame at a held time, the median of ten frames. Three production builds
were served side by side and run in a rotating order in every cell, three passes: the base
(`5d32388`), the last push before the ship's pass and the escort (`89f8125`, which already drew
the far shores and the first ships), and this code. Every pass is given, not only the median.

| Whole island, a fresh frame, ms | Base | Last push | Now | Now against the base | Now against the last push |
| --- | --- | --- | --- | ---: | ---: |
| 1440 by 900, 12:30 PM | 234.1, 239.5, 223.0 | 226.1, 223.9, 210.7 | 217.7, 230.2, 215.0 | -7.0% | -2.8% |
| 390 by 844, 12:30 PM | 160.0, 159.4, 164.5 | 165.5, 174.1, 161.4 | 165.4, 175.7, 163.2 | +3.4% | -0.1% |
| 1440 by 900, 3:48 PM | 229.2, 227.5, 221.0 | 226.5, 223.0, 218.8 | 214.6, 222.4, 219.1 | -3.7% | -1.7% |
| **390 by 844, 3:48 PM** | 163.5, 159.0, 160.6 | 160.9, 161.7, 168.4 | **182.0, 179.8, 174.7** | **+12.0%** | **+11.2%** |

The percentages compare the medians of the three passes. At 12:30 PM two cruise ships lie at the
terminals; at 3:48 PM one is under way in Lower Sparkman Channel with her tug and
police boat, drawn larger.

- **The phone's whole island at 3:48 PM, the view the owner will look at, was the slower of the
  three builds in all three passes.** Seven more passes of that cell alone, the last push and
  this code alternating, did not repeat it: this code took 163.7 to 168.5 ms (median 166.7) and
  the last push 164.1 to 176.2 ms (median 171.6), and this code was the slower of the pair in
  two of the seven. Two runs of one build with map life off, half a minute apart, gave 154
  and 168 ms. I read the first three passes as this machine's noise, with moderate confidence. It is
  not shown that the ship and her escort cost nothing at phone size, only that the cost is
  smaller than this machine can measure.
- **At 1440 by 900 this code measured faster than the base,** where the update before it
  measured the whole island 5 to 7% slower. Nothing in either change makes a frame cheaper. On this machine a
  difference under about 10% between two runs is not a finding.

| What a frame holds, whole island | Base | Before the ships (`41d7630`) | Last push | Now |
| --- | ---: | ---: | ---: | ---: |
| Draw calls | 98 | 101 | 102 | 102 |
| Triangles, 12:30 PM | 841,068 | 896,714 | 904,852 | 913,789 |
| Buffers / textures / programs | 235 / 14 / 27 | 248 / 15 / 30 | 251 / 15 / 30 | 251 / 15 / 30 |
| Memory on the card, 1440 by 900 (three.js's estimate) | 82.8 MB | 89.5 MB | 90.4 MB | 91.5 MB |
| Memory on the card, 390 by 844 | 47.7 MB | | 55.3 MB | 56.5 MB |
| Script in a fresh frame, 1440 by 900, 12:30 PM, three passes | 2.8, 2.3, 2.0 ms | | 3.3, 3.2, 3.1 ms | 3.2, 3.5, 2.6 ms |
| Script in a fresh frame, 390 by 844, 3:48 PM, three passes | 2.2, 2.0, 2.1 ms | | 3.5, 3.4, 3.1 ms | 3.6, 4.2, 4.2 ms |

- **The ship and her escort add no draw call, buffer, texture or program.** The far shores and
  the channel's marks, in the push before, added one draw. Map life and the harbour together are
  +4 draws on the base, within the brief's eight.
- **Triangles +8,937 on the last push,** all in the one mesh of slots that every mover is drawn
  from: the cruise ship's finer model in her four slots, the reshaped tug's five and
  the police boat's four. Every slot is
  sent whether or not it holds anything, so the cost is the same at 3 AM as at 3:48 PM.
- **Memory +1.1 to 1.2 MB on the last push.**
- **Script:** this code's 4.2 ms at phone size at 3:48 PM is in the range the last push gave (2.8
  to 4.5 ms over all its cells), and in the seven further passes this code took 3.1 to 3.7 ms
  against the last push's 3.1 to 4.1.

| Budget (the plan's) | Planned | Now, against the base |
| --- | --- | --- |
| Draw calls (the brief's aim: eight or fewer) | 3 by day | +4 with the far shores. Met. |
| Triangles | Under 30,000 | **+72,721. Over by 142%.** |
| Memory | Under 3 MB | **+8.7 MB at 1440 by 900, +8.8 MB at phone size. Nearly three times the budget.** |
| Script | Under 1 ms | +0.9 ms at midday at 1440 by 900; **+1.2 to +2.1 ms at phone size with a ship under way. Over.** |

Each overrun grew again. The harbour and the ships are about a quarter of the triangles added
(17,075 of 72,721). The fixes are the ones named above and still not done: colours and normals as
bytes, and not sending the slots that are empty, which here would take the cruise ships' and
police boats' slots off the card for most of the day. A frame while things move was not measured
again for this change.

### What is worse, or not as asked

- **The far shores are the chart's, not OpenStreetMap's,** because the Overpass service could not
  be reached from this machine. NOAA notes that the shoreline may be more than twenty years old,
  so quays and fills built since may be missing. The far shores are flat: no buildings, quays or
  terminals are drawn on them.
- **No sailing list, port schedule or escort rule was read.** The hours, how many ships call on
  each day, the berths, the speeds and where the escort keeps are mine. Real cruise ships at
  Tampa call on their own timetable and are escorted as the Coast Guard and the port arrange.
- **Triangles, memory and script are further over the plan's budget** (above), and the slots
  for the ships and the police boats are sent to the card all day.
- **The ship is still simple.** It is a modest pass in the atlas's manner, and a fuller graphics
  pass is left for later, as the owner asked.
- **From far off the ships are out of proportion.** A cruise ship is drawn up to half as large
  again, and her tug up to four times and her police boat up to nine times their size, so that
  they can be found. In the harbour nothing is enlarged, so at the phone's whole-island view a
  ship there is about 26 pixels long and her police boat a speck. The owner chose on 2026-12-21
  to keep the escort's sizes, so that it stays easy to spot, and to revisit them in the later
  graphics pass.
- **The police boat follows in her wake,** and the white of the wake partly washes it out from
  far off.
- **The escort's move up her side and round her bow is quick for a tug:** up to about 14 knots
  over the water for a minute or two.
- **Runway 22's displaced landing is mine,** to keep landings above the funnels. The airport's
  real thresholds were not read.
- **Motion was still not seen running smoothly:** no graphics card here.

### Checks

On `f6aa40c`, the last commit of code. `npm run typecheck` is clean. `npm test` passes 465 of 465
(457 before the ships; the base 407). The tests added hold that no hull, at any size it is
drawn, is over Seddon Channel, its turning basin, Garrison Channel or land; that two ships' hulls
keep at least 20 m apart through a week, and 10 m drawn at the most (32.5 m and 34.8 m measured);
and, at every second of a day's cruise calls, that the escort keeps at least 3 m from her and
from each other at true size and 10 m from her drawn at the most (4.0 m and 23.8 m measured),
keeps off land, the island and barred water, and goes no faster than 7.5 m a second (7.1
measured). `npm run build` succeeds. `npm run test:e2e`
with `CHROME_CHANNEL=chrome SOFTWARE_GL=1` passed 160 of 160 in 12.3 minutes, the photograph test
and the storm replay test included. `python research/tools/validate.py` gives 0 errors and 0
warnings. `research/` is unchanged and `research/manifest.sha256` is the base's. The counts of
`requestAnimationFrame`, `setInterval` and `setTimeout` in `src` are the base's (16, 2, 36).

## 0. Changed on 2026-12-21, after the owner saw the preview

The owner's words: "I looked at the preview and I don't see cruise ships, planes or helicopters.
It should be busier, with more cars and more going on around the island. Make the planes at
Peter O. Knight easy to see. There should always be Cessnas taking off and flying loops.
Helicopters should land on the Tampa General building and take off again, and they should also
do sunset tours from the airport."

The first version followed the brief's restraint (occasional helicopters, aircraft mostly by
day, nothing oversized from above) and at the whole-island view almost none of it could be
found. Where the brief and the later request disagree, the later request was followed.

### What changed

- **From far off, what moves is drawn larger than life.** At the whole-island view a car is at
  least 8.5 pixels long, a boat 13 and an aircraft or helicopter in the air 27. Each returns to
  its true size once the view is close enough. Before, nothing was drawn above three times its
  size or six pixels.
- **An aircraft is always in the circuit.** A circuit is flown every 160 seconds at every hour,
  night included. From 7 AM to 7 PM arrivals, departures and more circuits fill most of the
  places between, so by day two are usually in the air and one or two on the ground.
- **One runway a day.** The runway in use holds for a whole day and changes at about 4 AM
  Eastern. A landing follows a take-off by 24 seconds, lands, and turns off at the first
  taxiway. Aircraft taxi out from one stand and home to another and keep to the right of the
  taxiway's line, so they no longer pass through each other.
- **A helicopter lands on Tampa General every few minutes.** A place every six minutes: 85 in
  100 filled by day, 35 in 100 at night. It comes in over about 80 seconds, stands two to three
  minutes with its rotor run down, lifts and leaves. Alternate visits use alternate pads.
- **Helicopter tours toward sunset.** A yellow helicopter lifts from the middle of an apron at
  the airport, flies once round the island over the water at 150 m, and lands where it lifted,
  a little over seven minutes later. A place every four minutes from 100 minutes before the
  computed sunset to 30 minutes after it. It is a new pattern in the day's rhythm, with its row
  in the research note.
- **About four times the cars, about twice the people, and boats passing all day.**

| On Monday December 21, 2026 | Before | Now |
| --- | --- | --- |
| Cars on the move, mean, 12:30 PM | 23 | 91 |
| Cars on the move, mean, 5:30 PM | 57 | 263 |
| Cars on the move, mean, 3 AM | 2 | 16 |
| Everything in being at 12:26 PM (one look) | | 201: 108 cars, 4 carts, 44 people, 24 parked, 13 boats, 2 aircraft, 1 helicopter |
| Everything in being at 5:23 PM (one look) | | 386: 238 cars, 22 carts, 75 people, 13 parked, 16 boats, 3 aircraft, 3 helicopters |
| Everything in being at 9:00 PM (one look) | | 30: 9 cars, 6 people, 8 parked, 1 boat, 3 aircraft, 1 helicopter |

- **A fault found on the way.** With twice the people, the same time no longer always gave the
  same island: two walkers on one route shared whichever walking speed was asked for first. The
  speed is now part of the route's name. The fault predates this update.

### Where and when to look

Add each address to the preview's own. `at=` holds a time: the map opens at that minute, plays
on from it for 30 minutes and starts again. The clock on the page keeps showing the held minute.
Without `at=` the map is live, on the time in Tampa.

| To see | Address | What happens |
| --- | --- | --- |
| Aircraft taking off and flying the circuit | `/explore?at=2026-12-21T12:24&cam=900,750,2.4,0,50` | Two are already in the air. One lands 24 seconds in, another lifts off at 1 minute 20 seconds, one more lands at 1 minute 44 seconds, and the next lifts off at 2 minutes 40 seconds. Runway 22 is in use that day: take-offs go toward the south-west and the circuit is over the bay to the east. |
| The same from the whole island | `/explore?at=2026-12-21T12:24` | White aircraft at the south-east end of the island, on the runway and over the water. |
| A helicopter landing on Tampa General | `/explore?at=2026-12-21T12:24&cam=-150,-1790,9,20,55` | A red helicopter comes in from the first second, lands at 1 minute 22 seconds, stands, lifts at 4 minutes 9 seconds. The next arrives at 6 minutes on the other pad. |
| A sunset tour lifting off | `/explore?at=2026-12-21T17:19&cam=777,886,5,0,50` | A yellow helicopter lands in the first ten seconds. The next is on the pad at 40 seconds and lifts at one minute. |
| Tours going round the island | `/explore?at=2026-12-21T17:19` | Two yellow helicopters over the water, four minutes apart, the island on their left. Sunset that day is 5:39 PM. |
| The evening's traffic | `/explore?at=2026-12-21T17:15` | The busiest hour: about 240 cars, most of them on Davis Boulevard and the bridges. |
| The Village at lunch | `/explore?at=2026-12-21T12:30&cam=450,-520,10,24,52` | Cars on the boulevard, parked cars, people on the pavements. |
| Live | `/explore` | Aircraft at any hour. A helicopter at the hospital most minutes of the day. Tours only in the hour and a half before sunset: on December 21 from about 4:15 to 5:50 PM Eastern. Cars are few after 9 PM and before 6 AM, as the owner's description of the day has it. |

### What it costs

Measured on 2026-12-21 as in section 6: Chrome on SwiftShader with no graphics card, production
builds of the base and of this branch served side by side, the full level forced, a fresh frame
at a held time, the median of ten frames, three passes with the two builds alternating.

| A fresh frame, base → this branch, ms | 12:30 PM | 5:25 PM |
| --- | --- | --- |
| Whole island, 1440 by 900 | 221 → 232 (+5.0%) | 219 → 234 (+7.0%) |
| Whole island, 390 by 844 | 158 → 168 (+6.2%) | 156 → 167 (+7.3%) |
| The Village, 1440 by 900 | 382 → 382 (0.0%) | 355 → 365 (+2.8%) |

- **The whole island is 5 to 7% slower than the base at both sizes,** and the branch was the
  slower of the pair in all twelve whole-island passes. Before the update the same cells were
  measured at +7.8% (1440 by 900, eight passes) and +2.4% (phone) at 12:30 PM, so the update
  did not make 1440 by 900 measurably worse and made phone size about four points worse. These
  are differences of 10 ms in frames of 160 to 230 ms on a software renderer.
- **The Village is within 3%.** Most of what was added is elsewhere on the island.

| What a frame holds, whole island, 12:30 PM | Base | Before the update | Now |
| --- | ---: | ---: | ---: |
| Draw calls | 98 | 101 | 101 |
| Triangles | 841,068 | 876,600 | 896,714 |
| Triangles added by map life | | 35,500 | 55,646 |
| Buffers / textures / programs | 235 / 14 / 27 | 248 / 15 / 30 | 248 / 15 / 30 |
| Memory on the card (three.js's estimate) | 82.8 MB | 87.1 MB | 89.5 MB |
| Script in a fresh frame, 12:30 PM | 2.1 ms | | 2.8 ms |
| Script in a fresh frame, 5:25 PM | 2.2 ms | | 3.3 ms |

| Budget (the plan's) | Planned | Now |
| --- | --- | --- |
| Draw calls (the brief's aim: eight or fewer) | 3 by day | +3. Met. |
| Triangles | Under 30,000 | **+55,646. Over by 85%.** |
| Memory | Under 3 MB | **+6.7 MB. Over by more than double.** |
| Script | Under 1 ms | +0.7 ms at midday, **+1.1 ms at the evening peak. Over at the peak.** |

All three overruns grew with this update, and all three are of my own plan's figures. The
movers are 714 slots where there were 328, and every slot is sent to the card whether or not it
holds anything, so the cost is the same at 3 AM as at 5 PM. Cars' wheels became one quad each
instead of a box, which took 40 triangles off each car, 15,400 in all, or the count would be
that much higher. The brief says to cut movers before geography or accessibility if a budget is exceeded.
I did not cut, because the owner asked for more movers the day after the budget was written,
and 55,000 triangles in three draws is small beside the 841,000 the island already draws. That
is a judgement made without a real graphics card to check it on, and it is the first thing to
look at on one. The fixes are the same as before and still not done: colours and normals as
bytes, and not sending the slots that are empty.

**A frame while things move,** this branch only, kept moving by `atlasflow=1`, map life off →
on, one 12 second window each:

| Whole island | Time | ms from one frame to the next, off → on | Script ms a frame, off → on |
| --- | --- | ---: | ---: |
| 1440 by 900 | 12:30 PM | 199.7 → 204.8 (+2.6%) | 0.9 → 1.4 |
| 390 by 844 | 12:30 PM | 132.4 → 146.1 (+10.3%) | 0.7 → 1.2 |
| 1440 by 900 | 5:25 PM | 196.2 → 210.7 (+7.4%) | 0.9 → 1.7 |
| 390 by 844 | 5:25 PM | 133.7 → 149.6 (+11.9%) | 0.8 → 1.5 |

Phone size is the worst case, as it was: 10 to 12% slower with map life on. One window each is
a thin measurement; the direction agrees with the fresh frames above.

### What is worse, or not as the brief asked

- **Things are far too big from far off.** At the whole-island view a car is drawn about 45 m
  long on a road 7 m wide and an aircraft about 140 m long. Where each is stays true. The
  brief's "without appearing disproportionately large from above" is not met at far zooms.
- **The airport and the hospital are far busier than the real ones,** and aircraft fly circuits
  all night. No count of either was read (R29). The About page says so in plain words.
- **Nothing about the tours was read:** no operator, pad, route, timetable or aircraft (R28).
  That tours fly from the airport at sunset is the owner's statement. The atlas holds no
  helipad at the airport, so they lift from the middle of an apron.
- **Two aircraft can be on the runway at once** on the two runways where the turn-off is far
  from the threshold: on runway 22 about 7% of the time with at least 650 m between them, and
  on runway 18 about 3% with at least 230 m. Never on 04 or 36.
- **For about ten minutes round 4 AM on a day the runway changes, nothing flies.**
- **A helicopter that lands at the hospital and one that leaves are drawn as one visit.** The
  roof has no hangar and none is implied; the same helicopter is not followed anywhere else.
- **Two tours fly the same line four minutes apart,** and a tour that lands fades out on the
  pad as the next fades in.
- **Cruise ships were not drawn in this update.** They were added later the same day (the section
  above this one).
- **Motion was still not seen running smoothly.** This machine has no graphics card. The
  timetables are tested, and stills and frame sequences were looked at.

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
  in use, land and taxi back, or leave and arrive over the bay. One is always in the circuit,
  and more come and go by day (section 0). After dark the runway's edge lights and a white and
  green beacon are drawn.
- **Helicopters** come to the two rooftop pads the scene already draws on Tampa General, stand
  two to three minutes with the rotor run down, and leave: one every few minutes by day, fewer
  at night. Toward sunset, yellow tour helicopters lift from the airport and circle the island.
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
- **Commercial shipping and the Gasparilla invasion's route.** Left out on 2026-12-20, because
  the atlas had only Davis Islands' own shore. Commercial shipping was added on 2026-12-21 with
  the harbour beyond the island (the section on cruise ships, before section 0). The invasion
  stays a named event beside the time control: no route for it has been read, and nothing of
  any size is drawn in Seddon Channel.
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

**Scale.** At the whole-island view a car is one pixel. Since 2026-12-21 a car, cart or cyclist
is drawn at least 8.5 pixels long (up to 11 times its size), a boat 13 (up to 7 times) and an
aircraft or helicopter in the air 27 (up to 16 times, half of that enlargement on the ground),
and each is its true size once the view is close enough: from about zoom 10 for a car and 16
for an aircraft at 1440 by 900. People are not drawn in the far view at all. Closer in they are drawn up to half as
large again until they stand twelve pixels tall: at true size a person over the Village is seven
pixels and the pavements read as empty. A parked car is its true size at any distance.

## 4. Paths and where they come from

Nothing was fetched and no derived file is stored. Every path is worked out when the page starts
from what the atlas already draws, so it cannot drift from the map. `DATA_SOURCES.md` (M01 to M13)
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
  crossed the island, which is now fixed. The lane is not a charted channel. Since the harbour was drawn
  on 2026-12-21 the lane is brought in toward the island where the far shores or the ships' line
  come near. Boats do not pass under the bridges.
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
| Aircraft movements | Plausible assumption | A circuit every 160 seconds at every hour, and other movements between by day, at the owner's request of 2026-12-21. Far more than the real field; no count was read (R29). |
| Helicopters at Tampa General | Plausible assumption, and described by Seb (that they land on the building and take off again) | A place every six minutes, 85 in 100 filled by day and 35 at night, from invented directions. Far more often than air ambulances fly. Generic, in no operator's colours. |
| Sunset helicopter tours | Described by Seb, and a plausible assumption (the hours, the route, how many, where they lift from) | From 100 minutes before the computed sunset to 30 after it, a place every four minutes, once round the island. No operator or route was read (R28). |

**One thing to know about the weekday shape.** It is held as cars setting out. The number of cars
that set out in an hour at midday is 60 to 70% of the evening peak's, and a test holds that. The
number on the island at one moment is another thing: in December about 42% at midday, because
trips to the beach for the sunset are long and overlap the evening peak. By the hour, since the
update of 2026-12-21, the mean number of cars about on a Monday in December is 10, 12, 11, 10,
11, 40, 109, 125, 93, 97, 102, 98, 96, 103, 102, 128, 173, 239, 136, 83, 34, 10, 10, 10 (midnight
to 11 PM), and on a Saturday 12, 11, 10, 10, 11, 10, 10, 14, 54, 72, 74, 82, 82, 78, 71, 73, 88,
152, 105, 69, 28, 12, 10, 12. Before the update they were about a quarter of that.

## 6. What it costs to draw

**Everything in this section was measured on 2026-12-20, before the update of 2026-12-21.** The figures after the update are in section 0, under "What it costs".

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

All the stills were taken again on 2026-12-21, after the update. The motion frames of the bridges, the Village and the marina are from 2026-12-20, before it, and show fewer cars and boats than there are now; the three motion sets at the airport and the hospital are new.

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
| Peter O. Knight at 12:26 PM: one aircraft climbing out, one rolling out | [desktop](1226-weekday-airport-circuit-desktop.jpg) |
| The airfield's lights at 9:00 PM | [desktop](2100-weekday-airport-night-desktop.jpg) |
| A helicopter on Tampa General's roof, 12:26 PM | [desktop](1226-weekday-hospital-pad-desktop.jpg) |
| A tour helicopter on the apron it lifts from, 5:24 PM | [desktop](1724-weekday-tour-pad-desktop.jpg) |
| The south of the island at 5:23 PM: tours, aircraft and the evening's cars | [desktop](1723-weekday-tours-from-the-south-desktop.jpg) |
| Davis Islands Beach before sunset, 5:25 PM | [desktop](1725-weekday-beach-sunset-desktop.jpg) |

![The Village at lunch, close in](1230-weekday-village-close-desktop.jpg)

![The race fleet on a Thursday evening in July](1900-thursday-july-yacht-club-race-desktop.jpg)

**Motion: frames a few seconds apart**

| What | Frames |
| --- | --- |
| The bridges at 5:15 PM, at 0, 5 and 10 s | [1](motion-bridges-1715-1.jpg), [2](motion-bridges-1715-2.jpg), [3](motion-bridges-1715-3.jpg) |
| The Village at 12:30 PM, at 0, 5 and 10 s: people walk on, a car turns out, the parked cars stay | [1](motion-village-1230-1.jpg), [2](motion-village-1230-2.jpg), [3](motion-village-1230-3.jpg) |
| A cruiser comes home to Marjorie Park Marina, Saturday 11:26 AM, at 24, 40 and 57 s | [1](motion-marina-1126-saturday-1.jpg), [2](motion-marina-1126-saturday-2.jpg), [3](motion-marina-1126-saturday-3.jpg) |
| An aircraft takes off on runway 22, 12:25 PM, at 18, 26 and 35 s, with another coming round the circuit | [1](motion-airport-takeoff-1225-1.jpg), [2](motion-airport-takeoff-1225-2.jpg), [3](motion-airport-takeoff-1225-3.jpg) |
| A helicopter lands on Tampa General, 12:25 PM, at 8, 16 and 24 s | [1](motion-hospital-landing-1225-1.jpg), [2](motion-hospital-landing-1225-2.jpg), [3](motion-hospital-landing-1225-3.jpg) |
| A sunset tour lifts off, 5:20 PM, at 0, 11 and 22 s | [1](motion-tour-liftoff-1720-1.jpg), [2](motion-tour-liftoff-1720-2.jpg), [3](motion-tour-liftoff-1720-3.jpg) |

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

**Run again on 2026-12-21 after the cruise ships and their escort, on `f6aa40c`:**
`npm run typecheck` clean, `npm test` 465 of 465, `npm run build` succeeds, `npm run test:e2e`
160 of 160 in 12.3 minutes, `python research/tools/validate.py` 0 errors and 0 warnings,
`research/` unchanged. The table below is the run before.

Run on 2026-12-21 on the final code, after the update of section 0. The commits after `e555a6b`
change documents only. On 2026-12-20 the first version (`682e467`) gave 455 of 455 unit tests and
158 of 160 browser tests.

| Check | Base (`5d32388`) | This branch |
| --- | --- | --- |
| `npm run typecheck` | Clean | Clean |
| `npm test` | 407 of 407 | 457 of 457 |
| `npm run build` | Succeeds | Succeeds |
| `npm run test:e2e` with `CHROME_CHANNEL=chrome SOFTWARE_GL=1` | 152 of 152 in 11.0 minutes | **160 of 160 in 11.6 minutes in the last full run. 146 of 160 in the one before it, on the same build** (below) |
| `python research/tools/validate.py` | 0 errors, 0 warnings | 0 errors, 0 warnings |

`research/` is unchanged: `git diff 5d32388 --name-only -- research` lists nothing, and
`research/manifest.sha256` is the same file as on the base (its own SHA-256 begins `dadf7ee3`).

**Every full run of the browser suite on this branch, in order.** No test was skipped, loosened
or edited at any point.

| When | Code | Result | What failed |
| --- | --- | --- | --- |
| 2026-12-20 | `49772ed`, before the last browser test was added | 158 of 159 | The photograph test |
| 2026-12-20 | `682e467` | 158 of 160 in 12.4 minutes | The photograph test; the storm replay test (99 against 95) |
| 2026-12-21 | The update, one phrase of the About page short of final | 158 of 160 in 11.8 minutes | The photograph test; the storm replay test (99 against 95) |
| 2026-12-21 | Final build, first run | **146 of 160 in 14.8 minutes** | Fourteen, listed below |
| 2026-12-21 | Final build, second run, fifteen minutes later | **160 of 160 in 11.6 minutes** | None |
| 2026-12-21 | `f6aa40c`, the cruise ships and their escort | **160 of 160 in 12.3 minutes** | None |

**The run of 146 is not explained, and it is not hidden.** Its fourteen failures were:

- ten tests of the home page that need its scripts to have started (`buildings.spec.ts:132`,
  the four of `intro.spec.ts`, `journeys.spec.ts:2` and `:99`, `landmarks.spec.ts:35`, `:114`
  and `:225`): a button pressed and nothing happened, or the intro never cleared;
- `production.spec.ts:54`, which timed out waiting for a response;
- `viewer.spec.ts:93`, a zoom of 2.42 where 2.5 is expected;
- the photograph test and the storm replay test (97 against 95), the two that fail here
  anyway.

Run on their own five minutes later on the same build, the four intro tests,
`landmarks.spec.ts:35` and `buildings.spec.ts:132` all passed; `viewer.spec.ts:93` failed once
more and then passed. In the second full run all 160 passed, the photograph test and the storm
replay test among them, for the first time on this machine. What I know: that run was started
seconds after I stopped a preview server that had been left running while the site was rebuilt
under it; the home page does not import anything this branch adds or changes (map life is made
only by the atlas's scene); the other tests of the home page, which only read it, passed in the
same run. What I do not know is the mechanism. My guess, held with low confidence, is that the
leftover server and the rebuild left the page cache in a state the next server served for its
first ten minutes. I could not make it happen again. A reviewer who sees those ten fail on the
repository's own check should not accept this paragraph as the reason.

**The two tests that failed in the earlier full runs.**

- `tests/browser/buildings.spec.ts:168`, "a photograph on a business card opens the gallery, and
  Escape closes only that": timed out after 45 seconds waiting for the enlarged photograph. The
  picture is served by `digitalcommons.usf.edu`, which this machine's network refuses (the proxy
  reports the refusal). It passed in the base's full run at the start of the work, failed in both
  of this branch's full runs, and failed alone on the base build and on this branch's build when
  the two were run one after the other. Nothing in this branch touches the gallery.
- `tests/browser/storm-theatre.spec.ts:293`: 99 geometries after the second tour against a limit
  of 95. This is the intermittent failure of section 9, which the unmodified base shows too.

**New unit tests: 50,** in `tests/` (48 on 2026-12-20, two more on 2026-12-21, both in the air tests).

| File | Tests | What they hold |
| --- | --- | --- |
| `atlas-paths.test.ts` | 7 | Headings and offsets, a place and a height along a path, a track that starts and ends at rest and slows for a bend, a position from the time alone, the nearest point of a path |
| `atlas-life-roads.test.ts` | 7 | The graph joins every way, the two bridge spans are one-way, every junction can be driven to from the bridge and back, no route runs a one-way backwards, traffic keeps right, a route without bridges never touches a span |
| `atlas-life-schedule.test.ts` | 9 | Live, the movers are on the atlas clock; held, they run on and are replayed; a jump fades; a timetable gives the same trips however it is asked; a frame's list is made once |
| `atlas-life-traffic.test.ts` | 8 | Carts never on a bridge and gone at night, the weekday shape of cars, people early and late, the same time gives the same streets, the Village's people and parked cars, room for the busiest hour |
| `atlas-life-water.test.ts` | 8 | The lane is open water and never crosses the bridges, berths have a way out clear of land and decks, a boat is never at her dock and under way at once, the race windows, the taxi's hours, day and night and weekend, anchoring toward sunset, the same time gives the same water |
| `atlas-life-air.test.ts` | 8 | Four runway ends, circuits on the side given for each, every movement from every stand, an aircraft in the air at every look through four days and more by day, no two aircraft within 9 m on the ground and one runway a day, helicopters at the hospital only on the scene's own pads and as often as stated, tours only about the sunset from an apron and over the water, the airfield's lights |
| `atlas-life-index.test.ts` | 1 | A parked car is drawn and is not counted as something moving |
| `quality.test.ts` | 2 more | The test-only flag that keeps things moving must be asked for in so many words; the pace of the slow look |

`day-rhythm.test.ts` keeps its nine tests; the weekday shape's expectations changed with the
data, and its basis labels and `docs/3d-atlas-animation-research.md` changed with them. On
2026-12-21 the helicopter levels and the new tour pattern changed the same three together.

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
| In the full suite, final run of 2026-12-20 | Not run again | Failed: 99 against 95 (at `682e467`) |
| In the full suite, 2026-12-21, three runs | Not run again | Failed: 99 against 95. Failed: 97 against 95. Passed |
| GitHub Actions, the repository's own check, on another machine | Failed: 97 against 95 (run 50636826439, on `5d32388`) | Not finished when this was written |

For the runs alone, the base build was served beside this branch's and the runs were made one
after another on the same machine in the same half hour. The final full run was made of this
branch only.

- **It is an existing failure of the base.** It fails on the unmodified base build: two runs in
  three alone, the same as this branch alone. Counting every run alone or in a suite, the base failed 2 of 4 and
  this branch 5 of 8. The time-of-day work's own record (`PROGRESS.md`) has it failing in both of
  that branch's full runs, with counts of 95 and 99.
- **It fails on the base in the repository's own check too.** The "Foundation checks" run on the
  base's head (`5d32388`, GitHub Actions, a different machine with a different renderer) ended
  151 passed, 1 failed, and the one was this test: 97 against 95. So the check on the pull request
  this one is stacked on is already red for this reason, before any of this branch's code.
- **It is not an interaction between tests.** It fails when it is the only test run, and it
  passed in two of this branch's five full runs.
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
with four runs on the base and eight on this branch that is not evidence of a difference, and there is no path by
which this branch's code runs in the replay: nothing under `src/components/storms` or
`src/app/storms` imports `src/atlas/life` or `src/atlas/scene.ts`. I hold that conclusion with
high confidence for "not caused by map life" and only moderate confidence for the cause named
above. Fixing the test belongs to the storm replay and is suggested as
a task of its own.

## 10. Weaknesses and limits

- **This machine cannot show smooth motion, and no real graphics card was used.** Motion was
  seen at about 7 frames a second in a small window with `?atlasflow=1`, and judged from frame
  sequences. Speed, spacing and the fade at a jump need a look on a real device.
- **A fresh frame costs more here:** 5 to 7% for the whole island at both sizes, and up to 3%
  in the Village (section 0). On a real card the added work is three draws and about 55,600
  triangles, where the plan allowed 30,000.
- **The movers hold 6.7 MB on the card,** where the plan allowed 3. Colours and normals are
  stored as floats, and every slot is sent whether it is in use or not; bytes and sending only
  the slots in use would bring it down.
- **At the whole-island view what moves is drawn far larger than life** (section 0), and people
  are still not drawn there.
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
  car can run through a slower cart ahead of it. With four times the cars this happens more
  often than it did. Aircraft on the ground now keep clear of each other (section 0).
- **One-way streets are inferred.** A one-way residential street is drawn two-way.
- **The lane round the island is not a channel.** Boats keep near Davis Islands where the far
  shores or the ships' line come near, and none passes under the bridges.
- **Some boats that are "out" are not seen to leave:** nine berths deep in the canals have no
  route that keeps clear, and catamarans and boats on trailers simply are not there.
- **Sails appear when a boat reaches open water,** in one frame.
- **Circuits are small and quick,** and one runway is used for a whole day whatever the wind,
  which the atlas does not know.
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
- **The browser suite is not steady here.** On the final build it gave 146 of 160 and then,
  fifteen minutes later, 160 of 160 (section 8). The run of 146 failed ten tests of the home
  page's scripts that passed alone and in the next run; I did not find why. In the three full
  runs before those, `buildings.spec.ts:168` failed each time because the photograph's host is
  refused by this machine's network, and `storm-theatre.spec.ts:293` failed twice; it is the
  base's own intermittent failure (section 9). No test was edited.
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
5. **Helicopters at the hospital: one every few minutes by day, generic and unmarked.** You asked
   to see them land and take off; this is far more often than air ambulances fly, and the About
   page says so. Say if it should be fewer. The pads are where the dressing puts them on the
   roof.
6. **Circuits are drawn smaller than real ones** so that one fits the map.
7. **Far off, things are drawn far larger than life** (a car at least 8.5 pixels, an aircraft
   27), **and people up to half as large again until they stand twelve pixels tall.** This is
   what makes the whole-island view read as busy, and it is against the brief's "without
   appearing disproportionately large from above". Say if the sizes should come down. For the
   cruise ship's tug and police boat you chose on 2026-12-21 to keep them as they are and to
   revisit them in the later graphics pass; the rest is still open.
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

13. **Cruise ships and the port.** Drawn since 2026-12-21. Their hours, how many call on each
    day, the berths and the escort's places are mine; say if any should follow a real timetable
    or practice. The far shores are NOAA's chart land, which may be more than twenty years old;
    say if OpenStreetMap's coastline should replace them once it can be fetched. A fuller
    graphics pass on the ships is left for later, as you asked.
14. **Circuits through the night.** "Always" was taken literally: an aircraft is in the circuit
    at 3 AM. Say if nights should be quiet.
15. **Sunset tours: the yellow helicopter, the apron it lifts from, the way round and the
    hours** are all mine. If there is a real operator, pad or route you have in mind, it should
    replace them (R28).
16. **How busy the streets are.** About four times the cars of the first version: about 90 on
    the move at midday and 260 at the evening peak. Nights are left quiet because your
    description of the day says they are.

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
