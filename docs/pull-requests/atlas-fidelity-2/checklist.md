# Atlas fidelity 2: checklist

The brief is `docs/atlas-fidelity-2-prompt.md`. Each phase adds its items here. An item is ticked when it is built, seen on screen at 1440 by 900 and 390 by 844, and held by a test.

## Phase 1: the controls over the map (section 4)

Built, then read three times for faults by review agents, the last time after the phone layout of #72 was merged in, each finding tried by a second one. What they found is put right and held by the tests named here.

| | Item | Where | Test |
|---|---|---|---|
| [x] | "Today · ±5 m" removed from today's map | `LandNote`, `src/atlas/island-time.tsx` | day-clock.spec "The bar is all there is"; historical-atlas.spec |
| [x] | "Modern map" note removed from the Village | `src/atlas/atlas.tsx` | day-clock.spec "The bar is all there is" |
| [x] | Earlier years keep their note and key | `LandNote` | historical-atlas.spec |
| [x] | Accuracy still in the sidebar's year panel | `YearPanel` | day-clock.spec, historical-atlas.spec |
| [x] | One bar with the time, a slider and "Now": always in sight on a desktop and a tablet, in the Time sheet on a phone | `DayClock`, `src/atlas/phone.css` | day-clock.spec |
| [x] | Dragging changes the time and the light at once | `DayClock` | day-clock.spec "Dragging the slider" |
| [x] | "Now" returns to the live time in Tampa | `DayClock` | day-clock.spec, map-life.spec |
| [x] | Quick times, date row, Map life switch and the sentence removed | `DayClock`, `src/atlas/sun-times.ts` | day-clock.spec "The bar is all there is" |
| [x] | Movement always on, still where the device asks for reduced motion | `src/atlas/atlas.tsx` | map-life.spec |
| [x] | `?at=` and `?life=0` still work | `src/atlas/atlas.tsx` | day-clock.spec, map-life.spec |
| [x] | Year ruler wider than the screen, under a fixed marker, 24 px a year (14 and 18 asked) | `src/components/year-ruler.tsx` | year-ruler.spec "far longer than the screen" |
| [x] | Years written, dated records marked, the row of year buttons merged in | `src/components/year-ruler.tsx` | year-ruler.spec |
| [x] | Drag, throw, trackpad, wheel, tap, arrows, Page Up and Down, Home and End | `src/components/year-ruler.tsx`, `ruler-motion.ts` | year-ruler.spec, `tests/year-ruler.test.ts` |
| [x] | Controls at least 44 px, none covered, at both sizes and at 390 by 664, 320 by 568 and 768 by 1024, on the map and in the Time sheet | `src/atlas/atlas.css`, `src/atlas/phone.css` | day-clock.spec "every part of the bar can be pressed" |
| [x] | A drag from the live time does not move the slider under the hand | `src/atlas/atlas.css` | day-clock.spec "A drag from the live time" |
| [x] | A step, a key or Back during a throw is the last word | `src/components/year-ruler.tsx`, `src/atlas/atlas.tsx` | year-ruler.spec "What is chosen while it runs" |
| [x] | A link followed or a record opened during a throw is not undone by it | `src/atlas/atlas.tsx` | year-ruler.spec "A link followed", "A record opened" |
| [x] | On a phone what is opened stands in sight over its record, its name clear of the buttons: the first one of a visit too, in a past year and held sideways | `inSight`, `src/atlas/scene.ts` | day-clock.spec "On a phone what is opened", "What is opened is in sight on a phone" |
| [x] | On a wide map a record opened from one at full screen is framed as any other | `inSight`, `src/atlas/scene.ts` | day-clock.spec "On a wide map a record opened" |
| [x] | The bar at the foot marks the sheet on the screen, and one press on Time leaves a story for the years | `src/atlas/atlas.tsx` | day-clock.spec "marks the sheet that is on the screen" |
| [x] | A Village building's record scrolls in its sheet, over the bar | `src/atlas/atlas.css` | buildings.spec "on a phone the map sits above" |
| [x] | The Time sheet leaves the map about half the screen | `src/atlas/phone.css` | day-clock.spec "every part of the bar can be pressed" |
| [x] | In an earlier year the Time sheet says that the Village's surroundings are not drawn | `src/atlas/atlas.tsx` | time-dock.spec "on a phone the dock" |
| [x] | A place's dot is drawn over its recorded point | `src/atlas/phone.css` | place-layer.spec "a place’s dot is drawn" |
| [x] | On a phone the bar at the foot is as wide as the screen | `src/atlas/phone.css` | day-clock.spec "On a phone the bar at the foot" |
| [x] | A year or a time chosen at `/village` is written there, and goes along to the island and back | `src/atlas/atlas.tsx` | time-dock.spec "at its own address the Village" |
| [x] | On a phone's street walk the storefront is in sight, on a street and not on water | `src/atlas/atlas.css`, `src/atlas/street/camera.ts`, `src/atlas/water.ts` | day-clock.spec "On a phone’s street walk" |
| [x] | Beside a panel drawn wide on a tablet nothing is covered and the slider keeps its length | `src/atlas/atlas.css` | day-clock.spec "Beside a panel drawn wide" |
| [x] | No press lost on a slow machine | `src/atlas/atlas.tsx` | day-clock.spec "On a slow machine" |
| [x] | A key at midnight stays at midnight, on the same date | `src/atlas/day-clock.ts` | `tests/day-clock.test.ts`; day-clock.spec "A chosen time is read" |
| [x] | The 1926 swimmer's caption hides no pin and no button, and she passes under the map's buttons | `src/atlas/stories-layer.css`, `src/atlas/scene.ts` | wainwright.spec "her caption hides no pin" |

**Found on the way, and done, because they are of the same kind.** The Village's timeline is the same ruler. The slider's track shows that date's night, low sun and daylight. Past and Present are 44 px. Page Up and Page Down go through the Village's marked years too. The throw of the ruler is measured from every move the browser reports, so that it still works while the map is busy drawing.

**An exception to 44 px.** A mark on the ruler is 24 px wide where the year before or after has a record too. The step buttons at the ends, 44 px, reach the same years.

### Before and after

Made at the best picture level, with the time held and movement off. "Before" is main at `11a5953`, which has the phone layout of #72. The phone pictures of the island and the Village have the Time sheet open.

| | 1440 by 900 | 390 by 844 |
|---|---|---|
| The island today | ![](today-desktop.jpg) | ![](today-phone.jpg) |
| The Village today | ![](village-desktop.jpg) | ![](village-phone.jpg) |
| The island in 1926 | ![](1926-desktop.jpg) | ![](1926-phone.jpg) |
| A landmark opened | | ![](coliseum-phone.jpg) |

## Phase 2: references, data and the first audit (sections 2, 3 and 6)

| | Item | Where | Held by |
|---|---|---|---|
| [x] | Which sources can be reached, tried one by one | [references.md](references.md), `DATA_SOURCES.md` G10 to G16 | |
| [x] | The five replaced rules written down with the date, and the tests that held them changed to hold the new ones | `DECISIONS.md`, `tests/dressing.test.ts` | the test itself |
| [x] | The County aerials of 2022 and 2023 read at 8 cm to the pixel over the whole island | `scripts/scene/aerial.py` | |
| [x] | The federal aerial of January 2023 for a third reading, and for pictures that may be shown | `scripts/scene/aerial.py` | |
| [x] | All seven lidar tiles of 2025 that hold the island, cut to the island one at a time, the raw tile deleted before the next | `scripts/scene/cloud.py` | |
| [x] | County building records for every building's parcel: year, use, storeys, walls, roof cover, garage, porch. No owner, folio or address kept | `scripts/scene/looks.py` | `tests/looks.test.ts` "nothing private" |
| [x] | A new OpenStreetMap extract | `data/scene/features-2026.json`, `scripts/base.overpass`, `scripts/detail.overpass` | |
| [x] | 124 reference photographs looked at, listed with author, license and date | [references.md](references.md) | |
| [x] | `looks-2026.json`: what each of 2,132 buildings looks like, a source, a date and a confidence to every field | `scripts/scene/looks.py` | `tests/looks.test.ts` "every reading", "a default is marked" |
| [x] | Tier 1 and 2 places read by hand from photographs | `data/scene/looks-by-hand-2026.json` | `tests/looks.test.ts` |
| [x] | Roof colors set by asphalt and concrete of known tone, shade and lean taken out | `scripts/scene/looks.py` | `tests/looks.test.ts` "no roof is darker" |
| [x] | Every roof as the planes the lidar shows, with chimneys and plant | `scripts/scene/roofs.py`, `data/scene/roofs-2026.json`, `src/atlas/street/roof.ts` | `tests/looks.test.ts`, four tests of roofs |
| [x] | Every tree and larger shrub where it stands, with its height, crown and kind | `scripts/scene/trees.py`, `data/scene/trees-2026.json` | `tests/looks.test.ts` "the trees stand" |
| [x] | The renderer reads all of it, today only | `scripts/compile-scene.mjs`, `src/atlas/street/surround.ts` | `tests/dressing.test.ts`, `tests/island.test.ts` |
| [x] | The first audit: 37 squares, three pictures each, every mismatch logged with its outcome | [audit.md](audit.md) | |
| [x] | Roofs shown as bright as the ground beside them, bright whites kept white | `sunlit`, `src/atlas/street/surround.ts` | `tests/looks.test.ts` "as bright as the ground" |
| [x] | Walls that follow the measured roof where an outline takes in open ground | `enclosure`, `src/atlas/street/roof.ts` | `tests/looks.test.ts` "no wall" |
| [x] | The hospital's helipads where the lidar shows them; pool screens not drawn as roofs | `data/scene/helipads-2026.json`, `scripts/scene/roofs.py` | `tests/dressing.test.ts`, `tests/looks.test.ts` |
| [x] | No view more than 15% slower | `framed`, `leafShare`, `src/atlas/flora.ts` | `tests/dressing.test.ts` "in a close view" |
| [x] | Before, after and the aerial side by side for fifteen places | [phase-2](phase-2), `scripts/atlas-places.json` | |
| [x] | A street-level source for wall colors, doors and awnings | `data/scene/wall-colors-street-2026.json`, `scripts/scene/walls.py`, `DATA_SOURCES.md` G18 | `tests/looks.test.ts` "Street View wall colors" |

## Phase 3: two places finished by hand, and what they needed over the whole island (section 5A)

The two places are Villa de Leon with its court, corner and neighbors, `/explore?cam=-165,-1395,12,180,50`, and the lots round `/explore?cam=-260,330,11,40,50`. What they needed was built as rules and data for the whole island wherever a rule could do it.

| | Item | Where | Held by |
|---|---|---|---|
| [x] | Villa de Leon drawn by hand: massing, tower with three arches, loggia, court, fountain, gate, medallion, tile roofs, white trim | `src/atlas/street/villa-de-leon.ts` | `tests/villa.test.ts` |
| [x] | Both places traced from the aerial: paving, joints, pools, beds, painted bays | `data/scene/grounds-by-hand-2026.json` | `tests/grounds.test.ts` |
| [x] | Every drive, walk, patio, pool, screen, dock, curb and sidewalk the photograph and the lidar show, island-wide | `scripts/compile-grounds.mjs`, `src/atlas/yards.ts` | `tests/grounds.test.ts` |
| [x] | Lane lines, crossings, stop bars and whole arrows, island-wide | `scripts/scene/streets.py`, `paint.py` | `tests/grounds.test.ts` |
| [x] | Fences, walls and hedges, and 249 small roofs no map has | `scripts/scene/barriers.py`, `outbuildings.py` | `tests/grounds.test.ts`, `tests/island.test.ts` |
| [x] | Street lamps, power poles and their lines | `scripts/scene/wires.py`, `src/atlas/poles.ts` | `tests/grounds.test.ts` |
| [x] | Walls and roofs drawn in what they are made of: shingle, tile, metal, membrane, brick, siding | `src/atlas/street/masonry.ts`, `src/atlas/surface.ts` | `tests/house.test.ts` |
| [x] | Garage doors where the drive ends, front doors where the walk ends | `src/atlas/street/house.ts`, `scripts/compile-scene.mjs` | `tests/house.test.ts` |
| [x] | Eaves straight, though the lidar's edge wanders | `scripts/straighten.mjs` | `tests/straighten.test.ts` |
| [x] | Trees with limbs, open crowns and leaves; palms with fronds; each crown's tone from the photograph | `src/atlas/flora.ts` | `tests/flora.test.ts`, `tests/leaves.test.ts` |
| [x] | Today's own light, set against the photograph; the bay at dusk | `src/atlas/light.ts` | `tests/light.test.ts` |
| [x] | Only what is in view is drawn, in the detail its size on the screen is worth | `src/atlas/patches.ts` | `tests/patches.test.ts` |
| [x] | Walls under their roofs, and no wall seen through one, island-wide | `scripts/leaning.mjs`, `src/atlas/street/mesh.ts` | `tests/roofs.test.ts`, `tests/looks.test.ts` |
| [x] | Eighteen roofs near the two places set right by hand: rims, square corners, skylights, pergolas | `data/scene/roofs-by-hand-2026.json` | `tests/roofs.test.ts` |
| [x] | The mean of a pitched roof as bright as the photograph's, no dotted eaves, no made-up canopies | `src/atlas/street/surround.ts`, `mesh.ts`, `house.ts` | `tests/roofs.test.ts`, `tests/house.test.ts` |
| [x] | Parks, ball fields and clay courts on their surveyed ground | `src/atlas/geometry.ts`, `src/atlas/scene.ts` | `tests/grounds.test.ts` |
| [x] | Stains, streaks and trowel marks on today's surfaces, as strong as the photograph has them; pools as dark as they are | `src/atlas/surface.ts`, `src/atlas/yards.ts` | `tests/surface.test.ts` |
| [x] | Leaves and fronds at the grain a photograph shows, and no bare mass in a crown | `src/atlas/flora.ts` | `tests/leaves.test.ts` |
| [x] | The Village keeps its own roofs from afar, its palms are the island's palms, its crossings have their worn brick | `src/atlas/street/outline.ts`, `props.ts`, `promenade.ts` | `tests/island.test.ts`, `tests/palms.test.ts` |
| [x] | Joints in concrete, soft curbs, streets that shade into each other, pool cages as an even grid | `src/atlas/yards.ts`, `scripts/compile-grounds.mjs` | `tests/grounds.test.ts` |
| [x] | The largest lots without saw teeth, small waves whose repeat never lines up, no docks or boat lifts taken for shrubs | `scripts/scene/settle.py`, `src/atlas/water.ts`, `data/scene/grounds-by-hand-2026.json` | `tests/grounds.test.ts`, `tests/water.test.ts` |
| [x] | Shingle with the grain of its tabs, no blank half to a gable, no lone tall posts, oaks on thicker limbs, and no soil or tracks on a lot that is lawn | `src/atlas/surface.ts`, `street/house.ts`, `street/surround.ts`, `flora.ts`, `data/scene/grounds-by-hand-2026.json` | `tests/surface.test.ts`, `tests/house.test.ts`, `tests/grounds.test.ts` |
| [x] | The ground and the roofs made when a view reaches them, and none in view left out | `src/atlas/yards.ts`, `street/mesh.ts`, `src/atlas/scene.ts` | `tests/grounds.test.ts` "a square of ground is made", `tests/island.test.ts` "drawn in squares" |
| [x] | No still picture more than 15% slower than after phase 2 | `src/atlas/patches.ts`, `flora.ts`, `surface.ts` | measured in all six views at both sizes, software rendering: 14% at most |
| [ ] | The map opens no more than 15% slower than after phase 2 | `src/atlas/yards.ts`, `src/atlas/scene.ts` | measured, software rendering: 20 to 45% slower, down from about twice as slow. What is left is spread thin: more houses, roofs and ground to build, more shaders, and 1.3 MB more to load |
| [x] | The 207 findings of the first audit that phase 3 took, each looked at again | [audit.md](audit.md) | three reviewers, pairs of map and aerial |
| [x] | Earlier years drawn as before: not a pixel off outside the Village, and in it none by more than one step in 255 | | pictures of 1926, 1952 and 1987 set against phase 2 |
| [x] | Before, after and the aerial side by side for fifteen places | [phase-3](phase-3) | |
| [x] | The owner's word on the two places, before phase 5 | Villa de Leon and the residential block, both approved | the owner, 2026-12-24 |

## Phase 4: the bridges and Bayshore (section 5B)

| | Item | Where | Held by |
|---|---|---|---|
| [x] | Seven decks from the 2025 lidar: height every 2.5 m, crown and fall, edges, curbs, walks, joints | `scripts/scene/bridges.py`, `data/scene/bridges-2026.json` | `tests/bridges.test.ts` |
| [x] | Clearance over the water set beside the City code's: 10.2 to 12.0 ft (9.8) on the north bridge, 12.8 to 13.8 ft (13.1) on the south | `data/scene/bridges-2026.json` | `tests/bridges.test.ts` |
| [x] | Raised structures: slab, beams, caps, piers, retaining walls, parapets, rails, lamps, signs, painted lanes | `src/atlas/bridges.ts` | `tests/bridges.test.ts` |
| [x] | The three ramps and their joins, one direction each, and the two canal bridges | `src/atlas/bridges.ts` | `tests/bridges.test.ts` |
| [x] | Bayshore Boulevard: both carriageways, median with its paths, hedges and beds, curbs, paint, balustrade, walk by the water, lamps, signals | `src/atlas/bayshore.ts` | `tests/bayshore.test.ts` |
| [x] | The mainland behind it as measured ground, with streets, walks, parking lots, trees and plain blocks for the buildings | `scripts/scene/landing.py`, `data/scene/landing-2026.json` | `tests/test_landing.py`, `tests/bayshore.test.ts` |
| [x] | The chart's tongue of land under the north bridge taken away | `src/atlas/far-shore.ts` | `tests/bayshore.test.ts` |
| [x] | Cars climb, cross, land and go on along Bayshore; none stops at a bridge's end | `src/atlas/life/roads.ts`, `traffic.ts` | `tests/atlas-life-bridges.test.ts` |
| [x] | Walkers and cyclists only on the north bridge's walks and the walk by the bay; golf carts stay on the island | `src/atlas/life/traffic.ts` | `tests/atlas-life-bridges.test.ts` |
| [x] | Small motor boats pass under the channel spans | `src/atlas/life/waterways.ts` | `tests/atlas-life-bridges.test.ts` |
| [x] | A far and a close form of each, the close one built in idle moments | `src/atlas/bridges.ts`, `bayshore.ts`, `scene.ts` | `tests/bridges.test.ts`, `tests/bayshore.test.ts` |
| [x] | Three rounds against the photograph from straight above, meter for meter; the last with life, at night and at the lower picture levels | | `scripts/scene/places.py`, `scripts/atlas-places.json` |
| [x] | Before, after and the aerial side by side for nineteen places | [phase-4](phase-4) | |

## Phase 5: the building system (section 5A)

| | Item | Where | Held by |
|---|---|---|---|
| [x] | Tampa General: every wing from the lidar, with its windows, plant, stack, mast, garages, helipads, dock and yards | `src/atlas/street/hospital.ts`, `data/scene/places/tampa-general.json` | `tests/hospital.test.ts` |
| [x] | The Taneja Tower as a building site, its height an estimate from its floors and marked as one | `src/atlas/street/hospital.ts` | `tests/hospital.test.ts` |
| [x] | Palace of Florence and Palmerin from their photographs, with court, ground, walks, lanes and crosswalks | `src/atlas/street/apartment-houses.ts` | `tests/apartment-houses.test.ts` |
| [x] | The Mirasol rebuilt from lidar and photographs: links, penthouse, balconies, stairs, pool, site walls, docks | `src/atlas/street/mirasol.ts` | `tests/mirasol.test.ts` |
| [x] | The eight townhomes as one building; 27 rows with 124 homes as one each; 41 more groups with their shared walls closed | `src/atlas/street/townhomes.ts`, `rows.ts` | `tests/rows.test.ts` |
| [ ] | No slot of light between the homes of any row | 29 homes in 13 groups keep their own walls | needs a front view of each |
| [x] | Administration Building, Fire Station 17, Garden Club, Junior League | `src/atlas/street/civic.ts` | `tests/civic.test.ts` |
| [x] | Tennis clubhouse, marina buildings and docks, yacht club, Roy Jenkins Pool | `src/atlas/street/waterside.ts`, `marina.ts` | `tests/waterside.test.ts`, `tests/boats.test.ts` |
| [x] | 220 East's cover, with its string lights; every shop roof with the plant the aerial and lidar show; awnings, doors, shopfront glass | `src/atlas/street/shop-fronts.ts`, `shop-fronts-south.ts`, `shops.ts` | `tests/shops.test.ts`, `tests/fronts.test.ts` |
| [x] | Bay Isle's court as it is: paving, piers, fountain, tables | `src/atlas/street/bay-isle.ts` | `tests/shops.test.ts` |
| [x] | Towers, apartment blocks and offices: 34 read one by one, 25 by rule | `src/atlas/street/blocks.ts`, `data/scene/places/larger-buildings.json` | `tests/blocks.test.ts` |
| [x] | Thirteen houses with a free photograph, each a model of its own | `src/atlas/street/photographed-houses.ts`, `photographed-houses-south.ts` | their two tests |
| [x] | Every other house: front to its street, door, garage, porch, windows of its age, chimney, trim, roof material by record | `src/atlas/street/house.ts` | `tests/house.test.ts`, `tests/houses.test.ts` |
| [x] | Walls meet at every corner, no wall under an eave, frames before their glass | `src/atlas/street/roof.ts`, `mesh.ts` | `tests/enclosure.test.ts` |
| [x] | Roof planes meet where they cross: no horns, shards or wedges of bare wall; a flat among slopes has its edge | `settled`, `curbs` in `src/atlas/street/roof.ts` | `tests/roofs.test.ts`, `tests/island.test.ts` |
| [x] | Porches, carports and flats have their own color and covering: 1,794 roofs read plane by plane, 407 planes on 286 of them | `scripts/scene/coverings.py`, `data/scene/roof-coverings-2026.json` | `tests/roofs.test.ts` |
| [x] | Only real plant stands on the roofs, and 163 chimneys that were missing | `scripts/standing.mjs`, `data/scene/places/left-coverings.json` | `tests/standing.test.ts` |
| [x] | Night: rooms of different warmth, roofs darker than walls, garage lamps, red lights on the cranes | `src/atlas/light.ts`, `surface.ts`, `street/hospital.ts` | `tests/light.test.ts`, `tests/hospital.test.ts` |
| [x] | The lower picture levels keep the colors, the tiles and the trunks | `src/atlas/surface.ts`, `flora.ts` | `tests/surface.test.ts`, `tests/flora.test.ts` |
| [x] | Windows whole, the last hour of sun warm, the Village lit after dark | `src/atlas/light.ts`, `street/mesh.ts`, `day-clock.ts` | `tests/light.test.ts`, `tests/lit-walls.test.ts` |
| [ ] | A real wall color for every building | 608 of 2,381 read (590 from Street View, 18 from other photographs), 836 weak readings, 688 defaults, 249 without a record | the rest need street-level photographs |

## Phase 6: fences, courts, fields, pools, parking, trees and water (sections 5C and 5D)

| | Item | Where | Held by |
|---|---|---|---|
| [x] | Eight clay courts with run-off, nets on posts, shared windscreened fences, benches, lights and a practice wall; trees off the courts | `data/scene/fields-2026.json`, `src/atlas/fields.ts`, `scripts/compile-scene.mjs` | `tests/fields.test.ts` |
| [x] | Ball fields with clean clay, grass diamonds, bases, foul lines, dugouts, bleachers, scoreboard and lights | `src/atlas/fields.ts` | `tests/fields.test.ts` |
| [x] | Basketball court and hospital playground with markings and equipment | `src/atlas/fields.ts` | `tests/fields.test.ts` |
| [x] | Fence kit: chain-link, windscreen, picket, stucco, iron, wood and gates with a brace | `src/atlas/yards.ts` | `tests/grounds.test.ts` |
| [x] | One pool that is on the map and in no reading. The drives and stalls that had been filled in here by rule are taken out again (see DECISIONS.md) | `data/scene/places/ground.json` | `tests/grounds.test.ts` |
| [x] | Australian pine drawn as a hanging conifer; lidar trees kept | `src/atlas/flora.ts`, `scripts/compile-scene.mjs` | `tests/flora.test.ts` |
| [x] | Today's bay darker, calmer in basins, foam at the seawall; earlier years unchanged | `src/atlas/water.ts` | `tests/grounds.test.ts`, `tests/fields.test.ts` |
| [x] | Before and after for the tennis complex, the ball field and three residential streets | [phase-6](phase-6) | |
| [ ] | The ~90 County-counted pools the photograph and lidar do not show | County extra-feature cache not in this session | |

### Phase 6, second part: read from the lidar and the aerial, and compared by fresh eyes

| | Item | Where | Held by |
|---|---|---|---|
| [x] | The edge of the island as the lidar has it: seawall with its cap, rock, mangroves, beach, bank and ramp, each where the aerial shows it | `scripts/scene/shore.py`, `data/scene/shore-2026.json`, `src/atlas/shore.ts` | `tests/shore.test.ts` |
| [x] | Shallows, weed and the light bottom off the beaches; a calmer bay without stripes | `scripts/scene/water.py`, `src/atlas/water.ts` | `tests/shore.test.ts`, `tests/water.test.ts` |
| [x] | 4,082 fences, walls and hedges with one kit, 243 gates, and gaps where a drive or a walk passes | `scripts/scene/barriers.py`, `src/atlas/fences.ts` | `tests/fences.test.ts` |
| [x] | 140 screened pool cages with the roof the lidar shows; 321 pools outlined again | `scripts/scene/cages.py`, `basins.py`, `src/atlas/cages.ts` | `tests/fences.test.ts` |
| [x] | Private docks: 431 decks and floats, 208 lifts, 114 boats | `scripts/scene/docks.py`, `src/atlas/docks.ts` | `tests/fences.test.ts`, `tests/boats.test.ts` |
| [x] | Four ball fields, eight clay courts, basketball court, playground and fitness yards from their own record, with what stands on them; lights until 22:00 | `data/scene/fields-2026.json`, `src/atlas/fields.ts` | `tests/fields.test.ts` |
| [x] | The airfield's ramp, taxiways, runways and markings | `scripts/scene/airfield.py`, `data/scene/airfield-2026.json` | `tests/grounds.test.ts` |
| [x] | The shops' street: bays, raised curbs, the walk that rises from them, beds, three brick crossings | `src/atlas/mainstreet.ts` | `tests/mainstreet.test.ts` |
| [x] | Lots with the bays that were seen, wheel stops, islands and poles; 1,576 parked cars where they stood | `scripts/scene/lots.py`, `scripts/parked.mjs`, `src/atlas/parked.ts` | `tests/lots.test.ts` |
| [x] | Concrete, asphalt, brick, pavers and shell read apart, each street in its own tone; 697 gaps between drives and streets paved | `scripts/scene/shade.py`, `mend.py`, `gaps.py` | `tests/grounds.test.ts` |
| [x] | 37,113 trees, palms, shrubs and hedges with measured height and width, 22 kinds, colored by their own crown | `scripts/scene/trees.py`, `src/atlas/flora.ts` | `tests/trees.test.ts`, `tests/flora.test.ts` |
| [x] | Invented bays and drives removed; four more false readings removed | `scripts/compile-grounds.mjs`, `data/scene/places/ground.json` | `tests/grounds.test.ts` |
| [x] | Two rounds by reviewers who had not seen the work, 16 findings to a part; the builders checked each against the aerial and the lidar and repaired what was right | | the pull request |
| [x] | No view more than 15% slower than phase 5, all six bookmarks, both sizes | `src/atlas/flora.ts`, `parked.ts`, `water.ts`, `yards.ts`, `shore.ts` | measured, software rendering |
| [ ] | The kind of every tree | 4,951 are less than 40% sure and 4,844 are the ordinary default | a walk, or photographs from the street |
| [ ] | 37 low white fences: rails or panels | drawn as panels | photographs from the street |

## Phase 7: south end, airport, boats and life (sections 5E, 5F, 5G)

The first drawing of this phase came to main with pull request #95. This one takes its place: what had been set out by rule is read from the County's aerial and the lidar.

| | Item | Where | Held by |
|---|---|---|---|
| [x] | The yacht club's gate, walls and yard: boats, trailers, racks, hoists and docks, each where it was seen; the square quay with its notch and steps | `data/scene/south-end-2026.json`, `src/atlas/south-end.ts`, `src/atlas/marina.ts` | `tests/south-end.test.ts`, `tests/boats.test.ts` |
| [x] | The beaches, the dog runs with their fences, wash station, shelters, benches and bare ground | `src/atlas/south-end.ts`, `data/scene/places/south-end.json` | `tests/south-end.test.ts` |
| [x] | The boat ramp as one grooved plane into the water, two gangways and floating docks, the lot with 26 standing trailers | `src/atlas/south-end.ts`, `src/atlas/trailers.ts` | `tests/south-end.test.ts`, `tests/south.test.ts` |
| [x] | One road round the airfield with its dashes, shell lots with 556 short posts, no made-up bays | `data/scene/south-end-2026.json` | `tests/south-end.test.ts` |
| [x] | The airfield traced once: slabs, runway and taxi paint, 46 signs, 552 lamps, mown grass | `data/scene/airport-2026.json`, `src/atlas/airport-ground.ts` | `tests/airport.test.ts` |
| [x] | 25 parked aircraft of six kinds where they stood; aircraft that taxi keep to the yellow line | `src/atlas/airport-ground.ts`, `src/atlas/life/airways.ts` | `tests/airport.test.ts`, `tests/atlas-life-air.test.ts` |
| [x] | The terminal with its folded roof, canopy, terrace, wing and covered walk; the lots, fences and gates round it | `src/atlas/street/terminal.ts`, `data/scene/places/airport.json` | `tests/airport.test.ts` |
| [x] | Rigs that drive in over the bridge, back down a lane, launch, park and leave, the trailer following the truck | `src/atlas/life/rigs.ts` | `tests/atlas-life-rigs.test.ts` |
| [x] | At least twice the walkers and three times the cyclists, varied, in pairs and groups, with dogs, strollers and children, and nobody through anybody | `src/atlas/life/planner.ts`, `traffic.ts`, `scripts/compile-traffic.ts` | `tests/atlas-life-traffic.test.ts`, `tests/atlas-life-apart.test.ts` |
| [x] | People at the courts, fields, pool, playgrounds, beaches, tables, docks, seawall and in yards | `data/scene/people-places.json`, `src/atlas/life/places.ts` | `tests/atlas-life-places.test.ts` |
| [x] | Two reviewers who had not seen the work, some 50 findings, each checked against the aerial | | the pull request says what was not repaired |
| [x] | No bookmark more than 15% slower | | measured, software rendering: 2% at most |
| [x] | Before, after and the aerial side by side for 32 places (names ending in `-after` and `-near` are pictures of the first drawing) | [phase-7](phase-7), `scripts/atlas-places.json` | |

## Phase 8: the second audit, its repairs, and speed (section 6)

| | Item | Where | Held by |
| --- | --- | --- | --- |
| [x] | All 37 squares looked at again by reviewers who had not done the work, the 315 open findings of the first pass judged again, 321 new ones | [audit.md](audit.md) | pairs of map and aerial, straight down and from two sides |
| [x] | Every repaired place looked at once more by five other reviewers, and what they found wrong repaired again | [audit.md](audit.md) | their verdict stands in each row |
| [x] | 1,161 pools and spas and 772 terraces traced by eye, none in another, none under a house | `data/scene/places/audit-pools.json`, `audit-yards.json` | `tests/pools-by-eye.test.ts`, `tests/grounds.test.ts`, `tests/fences.test.ts` |
| [x] | The hospital's seawall on today's shore; the breakwater as pale rubble | `src/atlas/street/hospital.ts`, `src/atlas/south-end.ts` | `tests/hospital.test.ts` |
| [x] | Walls under their roofs where the City's outline is far off; roofs, tones and houses put right | `scripts/leaning.mjs`, `scripts/compile-scene.mjs`, `data/scene/places/audit-buildings.json` | `tests/looks.test.ts`, `tests/by-hand.test.ts` |
| [x] | No back steps and no machine in a pool | `src/atlas/street/basins.ts` | `tests/house.test.ts` |
| [x] | Words, walks, paint, lamps and piers put right | `scripts/compile-grounds.mjs`, `data/scene/places/audit-ground.json` | `tests/grounds.test.ts`, `tests/fences.test.ts` |
| [x] | The bay in the colors of two winters | `data/scene/water-2026.json`, `src/atlas/water.ts` | `tests/water.test.ts` |
| [x] | Harbour Island, downtown, Hyde Park and the port as they are | `data/scene/far-2026.json`, `scripts/compile-far.mjs`, `src/atlas/far-city.ts` | `tests/far-shore.test.ts` |
| [x] | Lamplight on the ground's own color, lamps that stand close sharing one light | `src/atlas/street/` | a walk by night at two levels |
| [x] | 2,951 pieces of paving with straight edges and curves; 1,625 torn roofs made plain, 327 drawn by hand | `data/scene/grounds-2026.json`, `roofs-2026.json`, `data/scene/places/` | `tests/grounds.test.ts`, `tests/roofs.test.ts`, `tests/by-hand.test.ts` |
| [x] | 399 porches, carports and flats in their own covering, and one light on a whole roof, near and far | `data/scene/roof-coverings-2026.json`, `src/atlas/street/surround.ts` | `tests/roofs.test.ts` |
| [x] | All work of phases 5 to 8 reviewed for bugs: 52, then 16 in the repairs and 9 in the last round, all repaired | [review.md](review.md) | the test named in each row |
| [x] | 60 houses drawn by lot at the end and judged by reviewers who knew nothing of the work: 20 right, 39 small faults, 1 wrong | [audit.md](audit.md) | their marks stand there |
| [x] | No bookmark more than 15% slower | | measured, software rendering: 10% at most |
| [ ] | No view at all more than 15% slower | | not so where the far shores fill the picture: +24% at zoom 1.5, +75% over Harbour Island, which was bare land |
| [x] | Before, after and the aerial side by side for 40 places | [phase-8](phase-8) | |
