# Atlas fidelity 2: checklist

The brief is `docs/atlas-fidelity-2-prompt.md`. Each phase adds its items here. An item is ticked when it is built, seen on screen at 1440 by 900 and 390 by 844, and held by a test.

## Phase 1: the controls over the map (section 4)

Built, then read twice for faults by review agents, each finding tried by a second one. What they found is put right and held by the tests named here.

| | Item | Where | Test |
|---|---|---|---|
| [x] | "Today · ±5 m" removed from today's map | `LandNote`, `src/atlas/island-time.tsx` | day-clock.spec "The bar is all there is"; historical-atlas.spec |
| [x] | "Modern map" note removed from the Village | `src/atlas/atlas.tsx` | day-clock.spec "The bar is all there is" |
| [x] | Earlier years keep their note and key | `LandNote` | historical-atlas.spec |
| [x] | Accuracy still in the sidebar's year panel | `YearPanel` | day-clock.spec, historical-atlas.spec |
| [x] | One bar with the time, a slider and "Now", always in sight | `DayClock` | day-clock.spec |
| [x] | Dragging changes the time and the light at once | `DayClock` | day-clock.spec "Dragging the slider" |
| [x] | "Now" returns to the live time in Tampa | `DayClock` | day-clock.spec, map-life.spec |
| [x] | Quick times, date row, Map life switch and the sentence removed | `DayClock`, `src/atlas/sun-times.ts` | day-clock.spec "The bar is all there is" |
| [x] | Movement always on, still where the device asks for reduced motion | `src/atlas/atlas.tsx` | map-life.spec |
| [x] | `?at=` and `?life=0` still work | `src/atlas/atlas.tsx` | day-clock.spec, map-life.spec |
| [x] | Year ruler wider than the screen, under a fixed marker, 24 px a year (14 and 18 asked) | `src/components/year-ruler.tsx` | year-ruler.spec "far longer than the screen" |
| [x] | Years written, dated records marked, the row of year buttons merged in | `src/components/year-ruler.tsx` | year-ruler.spec |
| [x] | Drag, throw, trackpad, wheel, tap, arrows, Page Up and Down, Home and End | `src/components/year-ruler.tsx`, `ruler-motion.ts` | year-ruler.spec, `tests/year-ruler.test.ts` |
| [x] | Controls at least 44 px, none covered, at both sizes and at 390 by 664, 320 by 568 and 768 by 1024 | `src/atlas/atlas.css` | day-clock.spec "every part of the bar can be pressed" |
| [x] | A drag from the live time does not move the slider under the hand | `src/atlas/atlas.css` | day-clock.spec "A drag from the live time" |
| [x] | A step, a key or Back during a throw is the last word | `src/components/year-ruler.tsx`, `src/atlas/atlas.tsx` | year-ruler.spec "What is chosen while it runs" |
| [x] | A link followed or a record opened during a throw is not undone by it | `src/atlas/atlas.tsx` | year-ruler.spec "A link followed", "A record opened" |
| [x] | On a phone an open record is whole and its name is clear of the buttons | `src/components/landmarks/landmarks.css`, `src/atlas/scene.ts` | day-clock.spec "On a phone an open record" |
| [x] | On a phone's street walk the storefront is in sight, on a street and not on water | `src/atlas/atlas.css`, `src/atlas/street/camera.ts`, `src/atlas/water.ts` | day-clock.spec "On a phone’s street walk" |
| [x] | Beside a panel drawn wide on a tablet nothing is covered and the slider keeps its length | `src/atlas/atlas.css` | day-clock.spec "Beside a panel drawn wide" |
| [x] | No press lost on a slow machine | `src/atlas/atlas.tsx` | day-clock.spec "On a slow machine" |
| [x] | A key at midnight stays at midnight, on the same date | `src/atlas/day-clock.ts` | `tests/day-clock.test.ts`; day-clock.spec "A chosen time is read" |
| [x] | The 1926 swimmer's caption hides no pin and no button, and she passes under the map's buttons | `src/atlas/stories-layer.css`, `src/atlas/scene.ts` | wainwright.spec "her caption hides no pin" |

**Found on the way, and done, because they are of the same kind.** The Village's timeline is the same ruler. The slider's track shows that date's night, low sun and daylight. The map's buttons, the places' bar, the walk's buttons and slider and Past and Present are 44 px on a phone. Where a phone's map is short the buttons stand three abreast under the bar. Page Up and Page Down go through the Village's marked years too. The throw of the ruler is measured from every move the browser reports, so that it still works while the map is busy drawing.

**An exception to 44 px.** A mark on the ruler is 24 px wide where the year before or after has a record too. The step buttons at the ends, 44 px, reach the same years. The pins on the land keep their size: 32 px for a landmark, 24 for a place.

### Before and after

Made at the best picture level, with the time held and movement off, so that only the controls differ, and on a phone the framing: the island and the street stand a little higher, clear of the bar and the timeline. "Before" is main at `f829018`. The walk is at level 2.

| | 1440 by 900 | 390 by 844 |
|---|---|---|
| The island today | ![](today-desktop.jpg) | ![](today-phone.jpg) |
| The Village today | ![](village-desktop.jpg) | ![](village-phone.jpg) |
| The island in 1926 | ![](1926-desktop.jpg) | ![](1926-phone.jpg) |
| The street walk | | ![](walk-phone.jpg) |
