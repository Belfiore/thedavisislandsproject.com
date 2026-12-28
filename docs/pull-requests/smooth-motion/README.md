# Smooth motion on the map and the storm replay

Branch `claude/stoic-cray-f7brhj` (the same commits are on `claude/exciting-ride-l64ypx`), begun from main at 24247b7, with main merged in up to pull request 115 on December 28. Pull request 117. The six steps were done on December 27, the zoom hitches that were left on December 28 (step 7 below), and main was merged in the same day (step 8).

## What this is measured with

Nothing here was measured on a real graphics card. The container this was built in draws WebGL on the processor, and every earlier speed report of this site was taken that way. So the figures below come from one test, kept in the repository:

```bash
node scripts/perf-free-graphics.mjs --url http://127.0.0.1:3000 --label after
```

It opens each view in Chromium, reports the card as an Apple M2 so the page picks the level it would pick on a laptop, and turns every WebGL draw call into a count. What is left is everything except the pixels: the page's own script, the frame loop, building and uploading geometry, and the page around the canvas. A view that reaches 60 frames a second in this test is not held back by the script any more. Whether a real card then draws the pixels in time is what the last column of the table is for.

`--perf` adds the time each part of a frame took. `--frames` lists every frame that came late with what the frame before it was spent on. `--profile` samples the processor and names the functions the time went to. `--views overview,marina` and `--sizes phone` choose what is run. `node scripts/perf-free-compare.mjs` puts the results of two or more runs side by side, as in the table below.

## How to run the 30 second test on your computer

There is no public preview that I could open from the container this was built in. Vercel builds a preview of every push to this repository, and the last commit's check on GitHub links to it; that preview is on your account, so only you can say whether it opens. The way that needs nothing but this repository:

```bash
git fetch origin claude/exciting-ride-l64ypx
```

```bash
git checkout claude/exciting-ride-l64ypx
```

```bash
npm ci
```

```bash
npm run build
```

```bash
npm run start
```

Then, in the browser you normally use, with its window at the size you normally use:

1. Open `http://localhost:3000/explore?perf=1`. A small panel appears over the map. Its first two lines name the graphics card and say `hardware` or `SOFTWARE ONLY`. If it says `SOFTWARE ONLY`, the browser is not using the card, the water and the traffic stand still, and the numbers are not the ones wanted: turn on hardware acceleration in the browser's settings and reload.
2. Wait until the map has stopped filling in, about ten seconds.
3. Press **Run 30 s test**. Leave the mouse alone. The map rests, is dragged, zoomed and walked through by itself.
4. Press **Copy results** and paste them somewhere.
5. Do the same at `http://localhost:3000/village?perf=1` and at `http://localhost:3000/storms?perf=1` (the storm test plays the replay at 1x and at 4x).

Each stage's line ends in `ok` or `MISSED`. `ok` means 95% of frames came within 20 ms and none took more than 33 ms.

The panel is off unless the address has `perf=1`.

## What changed, step by step

**1. The measuring panel and the test script** (commit b28276c). `?perf=1` on `/explore`, `/village` and `/storms`: card, hardware or software, frames a second, the 95% and the worst frame, script time, card time where the browser allows it, draw calls, triangles, pixels drawn, quality level, shadow redraws, the slowest part of a frame, a 30 second test and a button that copies the results. `scripts/perf-free-graphics.mjs` is the test this report's table comes from.

**2. Frame timing** (commit bd9ad4c, and the later commits for software rendering). Motion is asked for from the frame itself, on the display's own frames. The 30 ms timer, the freeze after two slow frames and the rest after a slow frame are gone. The check a few times a second is kept for when map life is on and none of it is in view. On software rendering one frame is in flight and nothing waits; a frame that only goes on building is not drawn there, and what moves by itself stands still (see "Software rendering" below).

**3. Quality control** (commit bd9ad4c). One governor for both scenes, on real frame times during motion, aiming at the display's rate and at least 60. It gives up pixels within half a second while the view moves and restores them at rest, then gives up levels. Total pixels are capped while the view itself is moved (at first they were capped at rest too: see "Reverted" below). Both ladders have a level under the old lowest. Shaders for the neighbouring levels are compiled ahead.

**4. Hitches while dragging and zooming** (commit e452367).
- Everything a frame builds shares 4 ms, and that never grows.
- The island's roofs are worked out in a worker and only their meshes are made on the page.
- A square of ground is made in steps of a millisecond and a half.
- Between frames the map goes on building in the idle moments the browser reports.
- The roofs round the Village, the streets, the lawns and the standing cars are made ahead of the first close view, in idle moments, and never while a hand is on the map.
- Plants are chosen by chunk of ground in lists that are kept from frame to frame, and their sizes are worked out once.
- The making of map life, over a second of work in two pieces some seconds after a view opens, waits until the reader's hand is off the map. It is not made any shorter: see "What still misses".

**5. Graphics cost** (commit e452367, in part).
- Shadows are redrawn when something that throws one changes, not in every frame that waits for a builder.
- On the walk the shadow map is kept and redrawn every ten metres.
- Corner shading on the walk is off while the walker moves: 1,027 draw calls and 2.8 million triangles a frame before, 474 and 1.3 million now. It is back the moment they stop.
- Not done: cheaper water and sky shaders, the sky at half resolution, corner shading at half resolution, merged draws on the walk. See "Unproven" below.

**6. Page work** (commit e452367). Control positions, pins and label sizes are kept and read again only when the page changes. The map life's figures are written only when one changes. The time dock's blur over the moving canvas was taken off here and put back on December 28: see "Reverted" below.

**7. Zoom hitches** (commits 9247979 and 26eb2ea, December 28, asked for after the six steps). After the six steps a zoom still had frames of 50 to 100 ms, and up to 200 when the container ran slower. Each late frame was traced to what the frame before it did (`--perf --frames`), and the causes were taken one at a time:
- Plants were chosen whole every few frames, 13 to 24 ms and 2 to 9 MB each time. A moving view now keeps its plants while it is inside the ground they were chosen for, with room to move, and the next choice is made one kind of plant to a frame. Three tenths of a second after the last move the view gets exactly the plants it had before.
- The canvas was resized at the first frame of every move and again at its end, 20 to 47 ms each. A moving picture with fewer pixels is now drawn into a corner of the canvas and stretched over it.
- A square of roofs, and the roofs round the Village, were sent to the card in the frame that first drew them, 13 to 21 MB at once. They now go ahead of that frame, 4 MB a frame.
- The level tops round the Village (25 ms), the close forms of the bridges and of Bayshore (5 to 20 ms a piece) and the shaders of everything made ahead are made in idle moments, before the zoom that shows them.
- The people who stay at a place (50 ms) were made in the middle of a zoom in. They wait until the hand is off the map. A wheel notch counts as the hand for 0.4 seconds, even one that moves nothing.
- A frame that is already heavy builds for less than 4 ms.

**8. Main merged in** (commits 04025c6 and 011cfbb, December 28). Main had moved by twelve pull requests (104 to 115) since this branch left it, and several of them changed the map's scene. Each was fitted to the new frame loop:
- Main draws the blocks beside the Village as plain masses until a view comes close, and models the close form of a kind of plant when one is first seen that close. Both made opening the map cheaper and would have put the work into the frames of the first zoom in. They are made ahead of that view, in idle moments, as the roofs are.
- Main builds the bridges, Bayshore, its trees and the city on the far shores in idle moments after the first picture. Here those steps also wait for the hand to leave the map, and the far city never takes more of an idle moment than the browser gave it.
- Main gives the canvas its new size only when a frame is drawn into it. A frame that only builds leaves the canvas alone.
- Main's rule for the ground (a square waits for its own file only, and what a neighbor's file adds later is laid by itself) is kept inside the frame's 4 ms.
- In the storm replay, roofs that carry the day their building is torn down are made on the page and not in the worker: the day is asked of the scene.
- Main tells the house modeller where the pools are, so that the steps at a back door end short of the water. The roofs worker is a separate copy of that code and was told nothing: its houses ran their steps into the pool. This showed as 774 pixels on the residential street, in the comparison that counts every pixel. The page now passes the pools to the worker before it asks for a square, and again when they change, and a test holds that.
- The map says on its canvas while any idle work is left (`data-ahead`), and the test script waits for that before it times a view.

## Reverted or skipped, and why

- **One change to the page was reverted: the time dock has its blur again.** Step 6 took the blur off the bar under the map, on the reasoning that the bar is 94% opaque and a card pays for the blur in every frame. That was wrong about the picture. Without the blur the roofs and streets behind the bar show through it as faint sharp shapes where there was an even wash: [before and after](pictures/time-dock-blur-before-after.png), main above, this branch as it was below. The first comparison of pictures missed it because it counted only pixels that differ by more than 8 levels of 255, and these differ by 1 to 10. The blur is back (December 28), a test holds it, and the pictures were compared again counting every pixel. What the blur costs a real card was never measured here.
- **A second change to the picture at rest was reverted: the cap on total pixels.** Step 3 held the picture to 8.3 million pixels at the top level, at rest as well as in motion. Main has no such cap. In a map area of more than about three million CSS pixels on a dense screen (a 6K display, or a 5K one with the map full screen) the picture at rest was drawn with fewer pixels than on main: in a 2880 by 1800 window, 3430 by 2419 where main draws 4009 by 2828. The test windows (1440 by 900, and a phone) are too small for the cap to bite, so no picture showed it; it was found on December 28 by reading the canvas's size in a large window. The cap now holds only while the view itself is dragged, zoomed, turned or flown. At rest, and with only the water and map life moving, the picture has the pixels it had on main, in a window of any size, unless the governor finds the frames late.
- **One change to the test was taken back.** For a few hours on December 28 the script left out any gap before which the page had asked for no frame, as a rest the page chose. Main draws on a 30 ms timer and asks for no frame between any two, so it was let off nearly all of its slow frames: its drag read 60 frames a second where it is 44. Every gap is counted again. Such gaps are reported in a column of their own; this branch has none in any stage.
- **Steps 4, 5 and 6 are one commit** (e452367), not three. They meet in the same lines of `src/atlas/scene.ts`, and cutting them apart would have meant three builds of code that was never run in that form. A further commit followed for software rendering, after the whole browser suite showed what the first one cost there.
- **One choice was changed back by the owner.** The first version kept the map moving on software rendering, as the brief said. Held against what it cost there, the owner chose on December 28 to hold ambient motion still on such machines. See "Software rendering".
- **One attempt was dropped.** Running the idle steps as background-priority tasks on software rendering filled a view in more slowly than before: the browser holds such tasks back while a page loads. They run at ordinary priority, ten milliseconds at a time.
- **Step 5 is partial.** The shader and resolution candidates change what the picture looks like at rest or cannot be weighed without a card. They are listed below and none was made.
- **The storm replay's chips keep their blur.** They are 62% opaque, so removing it would show.
- **The map keeps antialiasing at every level.** It is fixed when the WebGL context is made.

## The table

The free-graphics test on three builds, measured back to back on December 28 with the script as it now stands: main at 24247b7, this branch after the six steps (c0eccb0), and this branch now, with the zoom work. Five seconds a stage, begun once the view has filled in and map life has been made. Each cell: frames a second, the time 95% of frames come within, the longest frame in milliseconds, and the count of frames over 33 ms. The aim is met when 95% of frames are within 20 ms and none is over 33.5. The last column is for the 30 second test on your computer.

### Desktop, 1440 by 900

| view | stage | main | after the six steps | now | aim met now | your computer |
|---|---|---|---|---|---|---|
| overview | rest | 30 fps · p95 33.4 · worst 33.4 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| overview | drag | 44.5 fps · p95 50 · worst 50.1 · 22 over 33 | 59.4 fps · p95 16.7 · worst 33.4 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| overview | zoom | 38.4 fps · p95 50 · worst 866.7 · 19 over 33 | 57.9 fps · p95 16.8 · worst 100 · 1 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| overview | turn | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| village | rest | 26.9 fps · p95 66.7 · worst 66.8 · 16 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| village | drag | 41.7 fps · p95 50 · worst 50.1 · 48 over 33 | 59.5 fps · p95 16.8 · worst 33.4 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| village | zoom | 31 fps · p95 50.1 · worst 66.8 · 26 over 33 | 59.5 fps · p95 16.7 · worst 50 · 1 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| village | turn | 38.5 fps · p95 50 · worst 50.1 · 52 over 33 | 59.6 fps · p95 16.7 · worst 33.4 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| walk | rest | no frames | no frames | no frames |  |  |
| walk | walk | 59.8 fps · p95 16.7 · worst 33.4 · 0 over 33 | 59.8 fps · p95 16.8 · worst 33.4 · 0 over 33 | 59.8 fps · p95 16.8 · worst 33.4 · 0 over 33 | yes |  |
| walk | look | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| marina | rest | 28.3 fps · p95 66.6 · worst 66.7 · 9 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| marina | drag | 41.6 fps · p95 50 · worst 50.1 · 47 over 33 | 59.4 fps · p95 16.8 · worst 33.3 · 0 over 33 | 59.6 fps · p95 16.8 · worst 49.9 · 1 over 33 | no |  |
| marina | zoom | 33.1 fps · p95 50 · worst 300 · 24 over 33 | 59 fps · p95 16.8 · worst 50.1 · 1 over 33 | 59.8 fps · p95 16.7 · worst 33.3 · 0 over 33 | yes |  |
| marina | turn | 37.9 fps · p95 50 · worst 250 · 51 over 33 | 58.7 fps · p95 16.8 · worst 83.3 · 2 over 33 | 59.8 fps · p95 16.8 · worst 33.4 · 0 over 33 | yes |  |
| residential | rest | 28.4 fps · p95 50 · worst 66.8 · 9 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| residential | drag | 38.7 fps · p95 50 · worst 349.9 · 49 over 33 | 59.5 fps · p95 16.7 · worst 33.3 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| residential | zoom | 36.9 fps · p95 66.7 · worst 450 · 21 over 33 | 56.8 fps · p95 33.2 · worst 33.4 · 0 over 33 | 58.9 fps · p95 16.8 · worst 33.4 · 0 over 33 | yes |  |
| residential | turn | 56.1 fps · p95 33.3 · worst 33.4 · 0 over 33 | 59.8 fps · p95 16.7 · worst 33.3 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| past | rest | 30 fps · p95 33.4 · worst 33.4 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| past | drag | 46.3 fps · p95 33.4 · worst 50 · 1 over 33 | 59.6 fps · p95 16.7 · worst 33.4 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| past | zoom | 59.8 fps · p95 16.7 · worst 33.4 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| past | turn | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| storm | held | no frames | no frames | no frames |  |  |
| storm | held, turning | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| storm | playing 1x | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| storm | playing 4x | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| storm | playing 4x, turning | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |

### Phone, 390 by 844

| view | stage | main | after the six steps | now | aim met now | your computer |
|---|---|---|---|---|---|---|
| overview | rest | 30 fps · p95 33.4 · worst 33.4 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| overview | drag | 24.3 fps · p95 66.6 · worst 66.7 · 123 over 33 | 59.7 fps · p95 16.8 · worst 33.3 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| village | rest | 26.1 fps · p95 50.1 · worst 50.1 · 39 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| village | drag | 21.8 fps · p95 50.1 · worst 66.6 · 158 over 33 | 59.7 fps · p95 16.7 · worst 50 · 1 over 33 | 59.9 fps · p95 16.7 · worst 33.4 · 0 over 33 | yes |  |
| walk | rest | no frames | no frames | no frames |  |  |
| walk | walk | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 59.8 fps · p95 16.8 · worst 33.4 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| walk | look | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| marina | rest | 27.5 fps · p95 66.7 · worst 66.8 · 14 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| marina | drag | 21.5 fps · p95 50.1 · worst 66.7 · 159 over 33 | 59.7 fps · p95 16.7 · worst 49.9 · 1 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| residential | rest | 28.6 fps · p95 50 · worst 66.7 · 8 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| residential | drag | 21.9 fps · p95 50.1 · worst 66.7 · 149 over 33 | 59.8 fps · p95 16.8 · worst 33.3 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| past | rest | 30 fps · p95 33.4 · worst 33.5 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| past | drag | 31.7 fps · p95 33.3 · worst 50 · 4 over 33 | 59.7 fps · p95 16.7 · worst 33.3 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| storm | held | no frames | no frames | no frames |  |  |
| storm | held, turning | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| storm | playing 1x | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| storm | playing 4x | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| storm | playing 4x, turning | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |

On the walk, "rest" has no frames in any column: nothing moves there, so nothing is drawn. The same holds for the storm replay while it is held. On a phone the test drags and does not zoom or turn. A close view (the Village, the marina, the residential street) zooms out first and then back in; the others zoom in first. The full figures of each run (script time, draw calls, triangles, the most sent to the card in a frame) are beside this file: main at [desktop](free-graphics-before.md) and [phone](free-graphics-before-phone.md) size, after the six steps at [desktop](free-graphics-six-steps.md) and [phone](free-graphics-six-steps-phone.md) size, and now at [desktop](free-graphics-after.md) and [phone](free-graphics-after-phone.md) size.

Each cell is one run of five seconds, and one run differs from the next by a frame in the busiest stages. The last column was measured twice: 25 of 26 desktop stages met the aim in the run shown and 26 of 26 in the next, and 16 of 16 phone stages in both.

The container ran about twice as fast on December 28 as when the first tables were made: the middle column's overview zoom had a longest frame of 200 ms then and has 100 here. Only figures in the same table should be compared.

## The table again, with main merged in

Main as it stood at 0abcfd8 (pull requests 104 to 114; the walking tour that followed does not touch the map) and this branch with main merged in, as it is now, measured the same day, the same way. This is the comparison that says what merging the pull request changes.

### Desktop, 1440 by 900

| view | stage | main now | this branch, main merged in | aim met | your computer |
|---|---|---|---|---|---|
| overview | rest | 28 fps · p95 66.6 · worst 66.7 · 12 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| overview | drag | 42.1 fps · p95 50 · worst 50.1 · 47 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| overview | zoom | 25.9 fps · p95 66.7 · worst 1633.3 · 32 over 33 | 58.5 fps · p95 16.8 · worst 50 · 1 over 33 | no |  |
| overview | turn | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| village | rest | 24 fps · p95 66.7 · worst 66.8 · 35 over 33 | 59.8 fps · p95 16.8 · worst 33.2 · 0 over 33 | yes |  |
| village | drag | 43.2 fps · p95 50 · worst 50.1 · 52 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| village | zoom | 25.5 fps · p95 66.7 · worst 66.7 · 59 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| village | turn | 37.3 fps · p95 50 · worst 83.3 · 55 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| walk | rest | no frames | no frames |  |  |
| walk | walk | 59.8 fps · p95 16.7 · worst 33.3 · 0 over 33 | 59.6 fps · p95 16.8 · worst 33.4 · 0 over 33 | yes |  |
| walk | look | 59.8 fps · p95 16.8 · worst 33.3 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| marina | rest | 25 fps · p95 66.7 · worst 66.7 · 27 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| marina | drag | 41.4 fps · p95 50 · worst 50.1 · 48 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| marina | zoom | 27.1 fps · p95 66.7 · worst 450 · 49 over 33 | 59.2 fps · p95 16.8 · worst 50 · 1 over 33 | no |  |
| marina | turn | 35.8 fps · p95 50 · worst 349.9 · 55 over 33 | 58.5 fps · p95 16.8 · worst 33.4 · 0 over 33 | yes |  |
| residential | rest | 25.5 fps · p95 66.7 · worst 66.8 · 23 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| residential | drag | 36.2 fps · p95 50 · worst 616.7 · 55 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| residential | zoom | 28.5 fps · p95 100 · worst 650 · 32 over 33 | 58 fps · p95 16.8 · worst 33.4 · 0 over 33 | yes |  |
| residential | turn | 55.2 fps · p95 33.3 · worst 50 · 2 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| past | rest | 30 fps · p95 33.4 · worst 33.4 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| past | drag | 46 fps · p95 33.4 · worst 50.1 · 4 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| past | zoom | 59.8 fps · p95 16.8 · worst 33.3 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| past | turn | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| storm | held | no frames | no frames |  |  |
| storm | held, turning | 59.8 fps · p95 16.7 · worst 33.3 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| storm | playing 1x | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| storm | playing 4x | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| storm | playing 4x, turning | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |

### Phone, 390 by 844

| view | stage | main now | this branch, main merged in | aim met | your computer |
|---|---|---|---|---|---|
| overview | rest | 29.6 fps · p95 33.4 · worst 66.6 · 3 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| overview | drag | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| village | rest | 25.7 fps · p95 50.1 · worst 66.7 · 41 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| village | drag | 58.2 fps · p95 16.8 · worst 199.9 · 2 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| walk | rest | no frames | no frames |  |  |
| walk | walk | 59.8 fps · p95 16.7 · worst 33.4 · 0 over 33 | 59.8 fps · p95 16.7 · worst 33.2 · 0 over 33 | yes |  |
| walk | look | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| marina | rest | 25.4 fps · p95 66.7 · worst 66.8 · 25 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| marina | drag | 59.3 fps · p95 16.8 · worst 50.1 · 1 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| residential | rest | 26.4 fps · p95 66.7 · worst 66.7 · 21 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| residential | drag | 56.3 fps · p95 16.8 · worst 500 · 2 over 33 | 59.8 fps · p95 16.7 · worst 50.1 · 1 over 33 | no |  |
| past | rest | 30 fps · p95 33.4 · worst 33.4 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| past | drag | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| storm | held | no frames | no frames |  |  |
| storm | held, turning | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| storm | playing 1x | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes |  |
| storm | playing 4x | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |
| storm | playing 4x, turning | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes |  |

24 of 26 desktop stages meet the aim (main: 9) and 15 of 16 phone stages (main: 8). The three that miss have one frame of 50 ms each: zooming the whole island and zooming the marina at desktop size, and dragging the residential street on a phone. The merged branch was measured three times that day as the corrections below went in: 25, 24 and 24 desktop stages, and 15 phone stages each time. The table is the last run, on the code as merged. Before main was merged in, the same test gave 25 and 26 of 26 and 16 of 16: main's new far shores and bridges cost a stage or two. The full figures are beside this file: main at [desktop](free-graphics-main-now.md) and [phone](free-graphics-main-now-phone.md) size, and the merged branch at [desktop](free-graphics-merged.md) and [phone](free-graphics-merged-phone.md) size.

**A view now takes longer to settle before it is timed: about 21 seconds, where it was 12 to 13.** Two things are in that. Main builds the city on the far shores after the first picture, some 500 pieces in idle moments. And the script now waits until the map says no idle work is left; before, it waited only for map life. Main's own figures above are timed as before, since main does not say when it is done.

## Unproven without a real graphics card

Everything below needs the 30 second test on a real card before it can be called done.

- **60 frames a second on a laptop or a phone.** The free-graphics test shows the script now holds 59 to 60 frames a second in every stage. It says nothing of what the pixels cost.
- **The governor's steps.** That it gives up pixels within half a second and restores them at rest is tested on timings fed to it. How often it does so on a real card, and whether the change of sharpness is seen, is not known.
- **Shader hitches.** The shaders of neighbouring levels, and of what is made ahead, are compiled ahead. Whether a real driver still stalls the first time a new one is drawn cannot be seen here: draw calls do nothing in the test. Three shaders were still first used inside a zoom in this container.
- **Uploads.** No frame now sends more than 9 MB to the card at desktop size or 11 on a phone, where one sent 23 and 18. The largest left are the marina's boats and docks and the street's plants on the walk, which do not go ahead of their frame. What an upload costs on a real card is not measured. In the test it costs a copy in memory, one to two milliseconds a megabyte.
- **The copy of a moving picture.** When the governor has lowered the pixels of a moving picture, the picture is drawn small, copied into a texture and drawn again stretched. On a real card that is one copy and one full-screen draw a frame. The canvas resize it replaces cost 20 to 47 ms twice a move here; what either costs on a real card is not known. A probe that draws for real showed the stretched picture correct at half size.
- **Plants outside the picture.** While the map moves, plants are drawn for ground a quarter of the view's radius beyond its edges, six tenths while zooming out. The card works on those too. At rest it does not.
- **Card memory.** What is made ahead of need is on the card before any view shows it: the roofs round the Village are some 20 MB. A reader who never comes close pays for them all the same.
- **The storm replay's water and sky.** On software rendering the two water surfaces were about 55% of a frame and the sky 10%. With free graphics the replay holds 60 in every stage, so its script is not the cost. If a real card misses the aim there, the candidates are: a cheaper water shader on the open bay, the sky at half resolution, and no blur under the chips.
- **Antialiasing on the map.** It is on at every level and cannot be switched without a new WebGL context. If the pixel count is what a phone cannot hold, starting weak cards without it is the next thing to try. It changes the picture on those cards.
- **Corner shading at half resolution on the walk.** It is off while the walker moves. At rest it is as before, at full resolution and four samples.
- **The worker.** Roofs come from a worker in Chromium here, with the same triangles as before (`tests/roofs-remote.test.ts`). Safari and Firefox were not run. Where a worker cannot start, the map makes the roofs itself.

## What still misses the aim in the free-graphics test

The aim while something moves is 95% of frames within 20 ms and none over 33 ms. A single missed display frame at 60 a second is a 33.3 ms frame and counts as met; two missed is 50 ms and does not. By that rule 25 of 26 desktop stages meet it (main: 9, after the six steps: 21) and 16 of 16 phone stages (main: 6, after the six steps: 14). A second run of the same build met it in all 26 and all 16.

- **Zooming out from a close view is the busiest stage left.** Over the residential street 98% of frames are within 20 ms and four to seven single frames in five seconds are missed (33 ms), nearly all in the first second and a half, while ground, shore and plants for many times the area are made and sent. No one cause is left there: each of those frames has 15 to 30 ms of script made of a few milliseconds each of uploads, plants, ground and map life.
- **Map life can take 20 ms in one frame.** Its routes are planned in the frame that needs them. That was the one missed stage in the table (the marina's drag, one frame of 50 ms) and it can fall in any stage.
- **The first frame of a move from rest** chooses the plants of one sheet whole, about 5 ms, because a view at rest is given no room beyond its edges.
- **The browser collecting memory** shows as a frame of 20 to 25 ms in a part of the scene that otherwise takes none. It was seen once in some ten runs.
- **With main merged in, three stages miss by one frame of 50 ms**: the zoom of the whole island and of the marina at desktop size, and the drag of the residential street on a phone. In the zoom of the island the time goes to a shader that is first used in the middle of the zoom (seen in a profile: 49 to 59 ms in the card's compile log). It was not chased further.
- **For some twenty seconds after a view opens, a frame at rest can be late.** The far shores are built in idle moments, in pieces of which some take 12 to 35 ms where the idle moment was 8 at the most. Timed before the script waited for that work, the Village at rest had four frames over 33 ms in its first five seconds, the longest 83 ms. A move is not affected: the building waits while the hand is on the map. The pieces are main's and were not cut finer here.
- **Opening a view is not smoother than it was.** While a page loads and the map is first made, the longest single stall is 2.2 to 3.1 seconds (before: 2.6 to 3.2), and there are 5 to 12 stalls over 0.2 seconds (before: 4 to 14). This was not in the six steps and was not worked on. Two parts stand out: the first picture, and the making of map life some seconds after it, 1.1 to 1.5 seconds in one piece.

## Software rendering

A machine with no graphics card, and the test machines on GitHub, draw WebGL on the processor. There a drawn frame is a quarter to a full second in which the page's own thread can do nothing. Main hid that by pausing. This branch does not pause, so:

- **While a view fills in, the frames that only wait for a builder are not drawn.** They build for 12 ms each and the page answers between them. A picture is drawn a second after the last, and at once when the view is whole. A close view at the top level was whole 23 seconds after opening in this container, where main took 26 (each measured once).
- **What moves by itself stands still there**, as it does for reduced motion: the water, map life and the swimmer are held where the time puts them, and only what the reader moves is drawn. This was decided on December 28. The first version kept the map moving on such a machine, as the brief said: the page then answered every press a frame late, the year ruler ran slower, six browser tests ran out of time and the map's tests took about a third longer.
- **It is not the old freeze.** It is decided from the card's name before the first frame. No frame time can still anything, and a slow card is never stilled.
- **`?atlasflow=1` draws it moving all the same.** The browser tests of motion use it, because the machines that run them have no card.
- **The governor does not simplify the picture on software rendering beyond its starting level.** It treats a gap of more than a quarter of a second as rest, and every software frame is longer than that. With only the reader's own moves drawn there, that matters less than it did.

## Pictures at rest

Six map views and four storm moments, desktop and phone, before and after, side by side in [pictures](pictures). They were taken at the top quality level with reduced motion, once the view had finished filling in, and compared pixel by pixel.

- **All twenty were called the same**: none differs in more than 0.02% of its pixels by more than 8 levels of 255. That count was too lenient. It let through the time dock without its blur, which differed by 1 to 10 levels under the bar on the six desktop map views and can be seen. That change is reverted, and the comparison at the end of this section counts every pixel.
- The overview, the Village and the marina were taken 25 seconds after loading on both sides: map life (boats, cars) arrives after the twelfth second, and a picture with it cannot be compared to one without. The other views and the storm moments were taken at 12 seconds on main and 25 on this branch, and match all the same.
- The island in 1952 is the same on both sizes. No other earlier year was pictured.
- One choice did change the picture at rest, the time dock's blur, and it is reverted (see "Reverted or skipped").
- **After the zoom work the twenty were taken again** and held against those of the six steps. Eighteen are identical to the last pixel. The walk at desktop size differs in 0.017% of its pixels, as it did between main and the six steps. One storm moment on a phone differs in 0.026%; main, taken again the same hour, differs from its own earlier picture by exactly as much.
- **A view that has been moved comes to rest on the same picture.** The pictures above are of views that were never moved, and the zoom work changes what happens during and after a move. So the residential street was pictured on the code path a graphics card takes (the card reported as a real one, the pixels drawn for real), then zoomed out six notches and pictured at rest, then zoomed back in and pictured again, on this branch before and after the zoom work. All three pictures are identical to the last pixel between the two.
- **With main merged in, the twenty were taken once more, and every pixel counted** (December 28), against main at 49f2795 built the same hour. Nineteen are identical to the last pixel. The twentieth is the street walk at desktop size, where 5.4% of the pixels differ by one or two levels of 255 in the shading of corners; main, pictured twice, differs from itself by the same 5.5% in the same places. Getting there took three corrections, each described above: the time dock's blur, the pools the worker was not told of, and the cap on pixels.
- **A large window** (2880 by 1800, the map area 2430 by 1714): the canvas is 4009 by 2828 on both, and of its 20.7 million pixels 76 differ, in five spots of leaves and lawn that cannot be told apart enlarged. Whether main differs from itself by as much there was not checked.

## Checks

**With main merged in** (2026-12-28, the code as merged):

- `npm run typecheck`: clean.
- `npm test`: 1,299 of 1,299. The count rose with main's tests and the walking tour's.
- `npm run build`: passes.
- `npm run test:e2e`: run by the pull request's checks on GitHub, in eight shards. On the first merge commits (04025c6, 011cfbb) all eight passed. The three corrections made after that were pushed as a further commit and the checks ran again before the merge.
- Tests brought in line with the merged rules, none skipped or deleted:
  - `tests/grounds.test.ts`: main's test that ground squares come one after another now asks as the map does, with a frame's allowance. This branch's test that stepped ground equals ground made at once allows for the sheet from afar, which main keeps up while squares are laid.
  - `tests/pace.test.ts`: the scene may have two timers, not one. The second is main's: four seconds for a lost graphics card to come back.
  - `tests/page.test.ts` held the time dock to having no blur. It now holds it to having one.
  - `tests/governor.test.ts` held a picture at rest to a count of pixels. It now holds it to having every pixel the level's ratio gives, and holds the count to a moving view.
- New tests:
  - the close form of a kind of plant is modelled ahead of the view that first shows it (`tests/zoom.test.ts`);
  - the bridges, Bayshore and the far city wait for the hand, and the canvas is sized only in a frame that is drawn (`tests/zoom.test.ts`);
  - the roofs worker is told of the pools before it is asked for a square, and again when they change (`tests/roofs-remote.test.ts`).

**Before main was merged in**, on the code as it stood then, in this container (software rendering, four processors):

- `npm run typecheck`: clean.
- `npm test`: 1,130 of 1,130.
- `npm run build`: passes.
- `npm run test:e2e`, the whole browser suite: 411 of 412 passed, in 43 minutes. The one failure, `timeline.spec.ts:440` at desktop size (the legend's dock had not opened within 12 seconds), is on `/timeline`, which this branch does not touch, and passed when run by itself straight after. `journeys.spec.ts:27`, which failed in the earlier run and fails on main, passed this time.
- The suite before the zoom work, on the six steps (c0eccb0): 411 of 412, in 44 minutes.
- The same suite on the version that kept the map moving with no graphics card (commit 3f7bec9): 402 of 411, in 1.4 hours. Six of those nine failures were that version's own doing.
- Tests rewritten and kept, none skipped or deleted:
  - `street.spec.ts:43` makes nine moves with the pointer and gives the slider the other 241 positions in one go. That is a harder test of the limit on address updates than the drag was, and it does not depend on how fast frames come.
  - `wainwright.spec.ts:9` and `:50` press her pin where it is while she swims, without waiting for it to stand still.
  - `place-layer.spec.ts:49` reads its forty boxes in one call.
  - `map-life.spec.ts` asks for motion with `atlasflow=1`, as it did on main, and has a new test that with no graphics card what moves by itself stands still, no frame is asked for, and the reader's own move is drawn.
  - `tests/budget.test.ts` held a frame's allowance to exactly 4 ms. It now holds it to 4 ms at the most, less where the rest of the frame is heavy, and holds the plants' own millisecond and a half to being spent into the frame's allowance as well.
  - `tests/atlas-loop.test.ts` held idle steps back while the view moved. It now holds them back after any press, wheel notch or key as well.
- New tests for the zoom work, in `tests/zoom.test.ts` and `tests/roofs-remote.test.ts`. Each was run against the code with its rule taken out, and failed:
  - a moving view keeps its plants while it is inside the ground they were chosen for;
  - a choice made on the way is made a kind at a time and no tree in the frame is missing in any frame of it;
  - a view come to rest has the plants, the order and the colours of one that never moved;
  - a view that leaves what is drawn is chosen for whole in that frame;
  - two plants within a millimetre in depth keep the order they always had;
  - no frame hands more than 4 MB to the card ahead of time, each list goes once, and no square of roofs is shown before the card has all of it;
  - the level tops round the Village are made ahead, and the frame that first shows them makes nothing;
  - the scene's own lines for each of the above.
