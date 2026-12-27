# Smooth motion on the map and the storm replay

Branch `claude/exciting-ride-l64ypx` (the same commits are on `claude/stoic-cray-f7brhj`), from main at 24247b7. Not merged, no pull request.

## What this is measured with

Nothing here was measured on a real graphics card. The container this was built in draws WebGL on the processor, and every earlier speed report of this site was taken that way. So the figures below come from one test, kept in the repository:

```bash
node scripts/perf-free-graphics.mjs --url http://127.0.0.1:3000 --label after
```

It opens each view in Chromium, reports the card as an Apple M2 so the page picks the level it would pick on a laptop, and turns every WebGL draw call into a count. What is left is everything except the pixels: the page's own script, the frame loop, building and uploading geometry, and the page around the canvas. A view that reaches 60 frames a second in this test is not held back by the script any more. Whether a real card then draws the pixels in time is what the last column of the table is for.

`--perf` adds the time each part of a frame took. `--profile` samples the processor and names the functions the time went to. `--views overview,marina` and `--sizes phone` choose what is run.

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

1. Open `http://localhost:3000/explore?perf=1`. A small panel appears over the map. Its first two lines name the graphics card and say `hardware` or `SOFTWARE ONLY`. If it says `SOFTWARE ONLY`, the browser is not using the card, and the numbers are not the ones wanted: turn on hardware acceleration in the browser's settings and reload.
2. Wait until the map has stopped filling in, about ten seconds.
3. Press **Run 30 s test**. Leave the mouse alone. The map rests, is dragged, zoomed and walked through by itself.
4. Press **Copy results** and paste them somewhere.
5. Do the same at `http://localhost:3000/village?perf=1` and at `http://localhost:3000/storms?perf=1` (the storm test plays the replay at 1x and at 4x).

Each stage's line ends in `ok` or `MISSED`. `ok` means 95% of frames came within 20 ms and none took more than 33 ms.

The panel is off unless the address has `perf=1`.

## What changed, step by step

**1. The measuring panel and the test script** (commit b28276c). `?perf=1` on `/explore`, `/village` and `/storms`: card, hardware or software, frames a second, the 95% and the worst frame, script time, card time where the browser allows it, draw calls, triangles, pixels drawn, quality level, shadow redraws, the slowest part of a frame, a 30 second test and a button that copies the results. `scripts/perf-free-graphics.mjs` is the test this report's table comes from.

**2. Frame timing** (commit bd9ad4c). Motion is asked for from the frame itself, on the display's own frames. The 30 ms timer, the freeze after two slow frames and the rest after a slow frame are gone. The check a few times a second is kept for when map life is on and none of it is in view. On software rendering one frame is in flight and nothing waits.

**3. Quality control** (commit bd9ad4c). One governor for both scenes, on real frame times during motion, aiming at the display's rate and at least 60. It gives up pixels within half a second while the view moves and restores them at rest, then gives up levels. Total pixels are capped. Both ladders have a level under the old lowest. Shaders for the neighbouring levels are compiled ahead.

**4. Hitches while dragging and zooming** (this commit).
- Everything a frame builds shares 4 ms, and that never grows.
- The island's roofs are worked out in a worker and only their meshes are made on the page.
- A square of ground is made in steps of a millisecond and a half.
- Between frames the map goes on building in the idle moments the browser reports.
- The roofs round the Village, the streets, the lawns and the standing cars are made ahead of the first close view, in idle moments, and never while a hand is on the map.
- Plants are chosen by chunk of ground in lists that are kept from frame to frame, and their sizes are worked out once.

**5. Graphics cost** (this commit, in part).
- Shadows are redrawn when something that throws one changes, not in every frame that waits for a builder.
- On the walk the shadow map is kept and redrawn every ten metres.
- Corner shading on the walk is off while the walker moves: 1,027 draw calls and 2.8 million triangles a frame before, 474 and 1.3 million now. It is back the moment they stop.
- Not done: cheaper water and sky shaders, the sky at half resolution, corner shading at half resolution, merged draws on the walk. See "Unproven" below.

**6. Page work** (this commit). Control positions, pins and label sizes are kept and read again only when the page changes. The map life's figures are written only when one changes. The time dock's blur over the moving canvas is gone.

## Reverted or skipped, and why

- **Nothing was reverted.**
- **Steps 4, 5 and 6 are one commit**, not three. They meet in the same lines of `src/atlas/scene.ts`, and cutting them apart would have meant three builds of code that was never run in that form.
- **Step 5 is partial.** The shader and resolution candidates change what the picture looks like at rest or cannot be weighed without a card. They are listed below and none was made.
- **The storm replay's chips keep their blur.** They are 62% opaque, so removing it would show.
- **The map keeps antialiasing at every level.** It is fixed when the WebGL context is made.

## The table

The free-graphics test, main at 24247b7 against this branch. Five seconds a stage. Each cell: frames a second, the time 95% of frames come within, the longest frame in milliseconds, and the count of frames over 33 ms. The aim is met when 95% of frames are within 20 ms and none is over 33.5. The last column is for the 30 second test on your computer.

### Desktop, 1440 by 900

| view | stage | before | after | aim met | your computer |
|---|---|---|---|---|---|
| overview | rest | 19.3 fps · p95 66.6 · worst 1366.7 · 11 over 33 | 59.8 fps · p95 16.7 · worst 33.3 · 0 over 33 | yes | |
| overview | drag | 41.9 fps · p95 50 · worst 50.1 · 48 over 33 | 58.4 fps · p95 16.8 · worst 50.1 · 2 over 33 | no | |
| overview | zoom | 25.3 fps · p95 83.4 · worst 1583.2 · 50 over 33 | 48.8 fps · p95 33.4 · worst 100.1 · 14 over 33 | no | |
| overview | turn | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 59.4 fps · p95 16.8 · worst 33.4 · 0 over 33 | yes | |
| village | rest | 22.9 fps · p95 66.7 · worst 66.7 · 37 over 33 | 59.6 fps · p95 16.8 · worst 50.1 · 1 over 33 | no | |
| village | drag | 46 fps · p95 50 · worst 66.7 · 63 over 33 | 58.7 fps · p95 16.8 · worst 50 · 2 over 33 | no | |
| village | zoom | 26.3 fps · p95 83.3 · worst 133.4 · 62 over 33 | 57.2 fps · p95 16.8 · worst 33.5 · 0 over 33 | yes | |
| village | turn | 34.3 fps · p95 66.6 · worst 83.3 · 63 over 33 | 51.7 fps · p95 33.3 · worst 83.4 · 3 over 33 | no | |
| walk | rest | no frames | no frames |  | |
| walk | walk | 59.6 fps · p95 16.8 · worst 50.1 · 1 over 33 | 59.6 fps · p95 16.8 · worst 49.9 · 1 over 33 | no | |
| walk | look | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| marina | rest | 23.6 fps · p95 66.7 · worst 66.8 · 33 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| marina | drag | 41.9 fps · p95 50 · worst 50.1 · 55 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| marina | zoom | 31.9 fps · p95 66.7 · worst 116.8 · 57 over 33 | 55.5 fps · p95 33.3 · worst 83.2 · 6 over 33 | no | |
| marina | turn | 32.2 fps · p95 50.1 · worst 483.3 · 65 over 33 | 58.7 fps · p95 16.8 · worst 50 · 1 over 33 | no | |
| residential | rest | 20.1 fps · p95 66.7 · worst 583.2 · 25 over 33 | 59.8 fps · p95 16.7 · worst 33.3 · 0 over 33 | yes | |
| residential | drag | 37.9 fps · p95 50 · worst 516.7 · 60 over 33 | 58.9 fps · p95 16.7 · worst 33.4 · 0 over 33 | yes | |
| residential | zoom | 18.3 fps · p95 166.8 · worst 533.4 · 68 over 33 | 49.6 fps · p95 49.9 · worst 116.6 · 15 over 33 | no | |
| residential | turn | 55.3 fps · p95 16.8 · worst 250 · 2 over 33 | 55.9 fps · p95 33.3 · worst 50 · 4 over 33 | no | |
| past | rest | 30 fps · p95 33.4 · worst 33.4 · 0 over 33 | 59.8 fps · p95 16.8 · worst 33.3 · 0 over 33 | yes | |
| past | drag | 46.1 fps · p95 33.4 · worst 50.1 · 3 over 33 | 59.4 fps · p95 16.8 · worst 33.4 · 0 over 33 | yes | |
| past | zoom | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 59.7 fps · p95 16.8 · worst 33.4 · 0 over 33 | yes | |
| past | turn | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes | |
| storm | held | no frames | no frames |  | |
| storm | held, turning | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| storm | playing 1x | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| storm | playing 4x | 59.8 fps · p95 16.7 · worst 33.3 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| storm | playing 4x, turning | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes | |

### Phone, 390 by 844

| view | stage | before | after | aim met | your computer |
|---|---|---|---|---|---|
| overview | rest | 27.1 fps · p95 66.7 · worst 66.8 · 16 over 33 | 59.8 fps · p95 16.7 · worst 33.3 · 0 over 33 | yes | |
| overview | drag | 21.8 fps · p95 50.1 · worst 66.6 · 161 over 33 | 59.7 fps · p95 16.8 · worst 33.3 · 0 over 33 | yes | |
| village | rest | 22.9 fps · p95 66.7 · worst 66.8 · 51 over 33 | 59.8 fps · p95 16.8 · worst 33.2 · 0 over 33 | yes | |
| village | drag | 22.3 fps · p95 50.1 · worst 66.8 · 161 over 33 | 59.8 fps · p95 16.8 · worst 33.4 · 0 over 33 | yes | |
| walk | rest | no frames | no frames |  | |
| walk | walk | 59.8 fps · p95 16.7 · worst 33.3 · 0 over 33 | 59.6 fps · p95 16.8 · worst 33.4 · 0 over 33 | yes | |
| walk | look | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes | |
| marina | rest | 24.6 fps · p95 66.7 · worst 66.8 · 29 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| marina | drag | 21.3 fps · p95 50.1 · worst 83.4 · 161 over 33 | 59.7 fps · p95 16.8 · worst 33.3 · 0 over 33 | yes | |
| residential | rest | 17.8 fps · p95 66.7 · worst 1350 · 20 over 33 | 59.8 fps · p95 16.8 · worst 33.3 · 0 over 33 | yes | |
| residential | drag | 21.7 fps · p95 50.1 · worst 66.6 · 158 over 33 | 59.6 fps · p95 16.7 · worst 50 · 1 over 33 | no | |
| past | rest | 30 fps · p95 33.4 · worst 33.5 · 0 over 33 | 59.8 fps · p95 16.7 · worst 33.3 · 0 over 33 | yes | |
| past | drag | 31.6 fps · p95 33.4 · worst 50.1 · 6 over 33 | 59.5 fps · p95 16.8 · worst 50 · 1 over 33 | no | |
| storm | held | no frames | no frames |  | |
| storm | held, turning | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| storm | playing 1x | 59.8 fps · p95 16.8 · worst 33.3 · 0 over 33 | 59.8 fps · p95 16.7 · worst 33.3 · 0 over 33 | yes | |
| storm | playing 4x | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| storm | playing 4x, turning | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 59.8 fps · p95 16.8 · worst 33.3 · 0 over 33 | yes | |

On the walk, "rest" has no frames in either column: nothing moves there, so nothing is drawn. The same holds for the storm replay while it is held. On a phone the test drags and does not zoom or turn.

## Unproven without a real graphics card

Everything below needs the 30 second test on a real card before it can be called done.

- **60 frames a second on a laptop or a phone.** The free-graphics test shows the script no longer stands in the way in most stages. It says nothing of what the pixels cost.
- **The governor's steps.** That it gives up pixels within half a second and restores them at rest is tested on timings fed to it. How often it does so on a real card, and whether the change of sharpness is seen, is not known.
- **Shader hitches.** The shaders of neighbouring levels are compiled ahead. Whether a real driver still stalls the first time a new one is drawn cannot be seen here: draw calls do nothing in the test.
- **Uploads.** A square of roofs or ground is 2 to 16 MB of numbers sent to the card in one frame. Squares now arrive one at a time. What one such upload costs on a real card is not measured.
- **The storm replay's water and sky.** On software rendering the two water surfaces were about 55% of a frame and the sky 10%. With free graphics the replay holds 60 in every stage, so its script is not the cost. If a real card misses the aim there, the candidates are: a cheaper water shader on the open bay, the sky at half resolution, and no blur under the chips.
- **Antialiasing on the map.** It is on at every level and cannot be switched without a new WebGL context. If the pixel count is what a phone cannot hold, starting weak cards without it is the next thing to try. It changes the picture on those cards.
- **Corner shading at half resolution on the walk.** It is off while the walker moves. At rest it is as before, at full resolution and four samples.
- **The worker.** Roofs come from a worker in Chromium here, with the same triangles as before (`tests/roofs-remote.test.ts`). Safari and Firefox were not run. Where a worker cannot start, the map makes the roofs itself, 4 ms a frame.

## What still misses the aim in the free-graphics test

The aim while something moves is 95% of frames within 20 ms and none over 33 ms. A single missed display frame at 60 a second is a 33.3 ms frame and counts as met; two missed is 50 ms and does not.

- **Zooming in on the island, the marina and a residential street**: 6 to 15 frames over 33 ms in five seconds, the longest 83 to 117 ms. Before: 50 to 68 frames over, the longest 117 to 1,583 ms. What is left is the frame in which a new square's numbers are sent to the card, choosing the plants for each new width of view (8 to 22 ms a time), and frames of 40 to 50 ms that no part of the scene's own work accounts for. They were not traced to a cause. The browser collecting memory is a guess.
- **One to four frames of 50 to 83 ms** in five seconds in some drags and turns, and one at rest in the Village. On a phone: one frame of 50 ms in two of the drags.
- **On software rendering a close view fills in more slowly while it is being moved.** A frame builds for 4 ms where it built for 40 and more. At rest such a machine is given half as long again as its frame took for building, and in this container every view was whole within twelve seconds of loading, as before. A machine with a card builds in 60 frames a second and in the idle time between them.

## Pictures at rest

Six map views and four storm moments, desktop and phone, before and after, side by side in [pictures](pictures). They were taken at the top quality level with reduced motion, twelve seconds after loading, and compared pixel by pixel.

- Seventeen of twenty are the same to within 0.1% of their pixels, twelve of them exactly.
- The map's overview on a desktop and the Village on both sizes differ by 0.3 to 0.9%: the after pictures have boats, cars and a walker in them. Map life is ready sooner than it was, and in the before pictures it had not yet arrived.
- The island in 1952 is the same on both sizes (0.001% of pixels on the desktop, none on the phone). No other earlier year was pictured.
- No choice was made that changes the picture at rest.

## Checks

- `npm run typecheck`: clean.
- `npm test`: 1,114 of 1,114.
- `npm run build`: passes.
- Browser tests of the map's motion and the storm replay (`tests/browser/map-life.spec.ts`, `tests/browser/storm-theatre.spec.ts`): 19 of 19. Two failed on the first run and pass after a fix: the display was being timed for seven seconds on software rendering, which the test that allows one loop caught.
- The whole browser suite (`npm run test:e2e`): RESULT_E2E

New tests fail if motion is driven by a timer again (`tests/pace.test.ts`, `tests/quality.test.ts`, `tests/browser/map-life.spec.ts`), if a slow card causes a pause (`tests/pace.test.ts`, `tests/browser/map-life.spec.ts`), if a steady 25 ms frame stays at the top level (`tests/governor.test.ts`, `tests/quality.test.ts`), if a builder is given a time of its own or one that grows (`tests/budget.test.ts`), and if the worker's roofs differ from the ones made on the page (`tests/roofs-remote.test.ts`).
