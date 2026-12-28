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

**3. Quality control** (commit bd9ad4c). One governor for both scenes, on real frame times during motion, aiming at the display's rate and at least 60. It gives up pixels within half a second while the view moves and restores them at rest, then gives up levels. Total pixels are capped. Both ladders have a level under the old lowest. Shaders for the neighbouring levels are compiled ahead.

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

**6. Page work** (commit e452367). Control positions, pins and label sizes are kept and read again only when the page changes. The map life's figures are written only when one changes. The time dock's blur over the moving canvas is gone.

## Reverted or skipped, and why

- **Nothing was reverted.**
- **Steps 4, 5 and 6 are one commit** (e452367), not three. They meet in the same lines of `src/atlas/scene.ts`, and cutting them apart would have meant three builds of code that was never run in that form. A further commit followed for software rendering, after the whole browser suite showed what the first one cost there.
- **One choice was changed back by the owner.** The first version kept the map moving on software rendering, as the brief said. Held against what it cost there, the owner chose on December 28 to hold ambient motion still on such machines. See "Software rendering".
- **One attempt was dropped.** Running the idle steps as background-priority tasks on software rendering filled a view in more slowly than before: the browser holds such tasks back while a page loads. They run at ordinary priority, ten milliseconds at a time.
- **Step 5 is partial.** The shader and resolution candidates change what the picture looks like at rest or cannot be weighed without a card. They are listed below and none was made.
- **The storm replay's chips keep their blur.** They are 62% opaque, so removing it would show.
- **The map keeps antialiasing at every level.** It is fixed when the WebGL context is made.

## The table

The free-graphics test, main at 24247b7 against this branch, both measured with the script as it now stands. Five seconds a stage, begun once the view has filled in and map life has been made. Each cell: frames a second, the time 95% of frames come within, the longest frame in milliseconds, and the count of frames over 33 ms. The aim is met when 95% of frames are within 20 ms and none is over 33.5. The last column is for the 30 second test on your computer.

### Desktop, 1440 by 900

| view | stage | before | after | aim met | your computer |
|---|---|---|---|---|---|
| overview | rest | 24.9 fps · p95 66.7 · worst 66.8 · 30 over 33 | 59.6 fps · p95 16.7 · worst 50 · 1 over 33 | no | |
| overview | drag | 43.5 fps · p95 50 · worst 83.3 · 56 over 33 | 59.2 fps · p95 16.8 · worst 50 · 2 over 33 | no | |
| overview | zoom | 13.2 fps · p95 150.1 · worst 1899.8 · 65 over 33 | 43.8 fps · p95 50 · worst 200 · 20 over 33 | no | |
| overview | turn | 54.3 fps · p95 33.3 · worst 50.1 · 4 over 33 | 59.6 fps · p95 16.7 · worst 33.4 · 0 over 33 | yes | |
| village | rest | 19.6 fps · p95 66.7 · worst 66.8 · 55 over 33 | 59.6 fps · p95 16.7 · worst 33.4 · 0 over 33 | yes | |
| village | drag | 37.5 fps · p95 50 · worst 83.4 · 76 over 33 | 53.6 fps · p95 33.3 · worst 116.6 · 4 over 33 | no | |
| village | zoom | 20.8 fps · p95 100.1 · worst 133.3 · 65 over 33 | 52.3 fps · p95 33.4 · worst 66.6 · 5 over 33 | no | |
| village | turn | 26.9 fps · p95 83.3 · worst 133.3 · 69 over 33 | 56.4 fps · p95 33.3 · worst 33.4 · 0 over 33 | no | |
| walk | rest | no frames | no frames |  | |
| walk | walk | 32.5 fps · p95 50 · worst 116.8 · 19 over 33 | 59 fps · p95 16.8 · worst 83.3 · 1 over 33 | no | |
| walk | look | 42.2 fps · p95 33.4 · worst 50.1 · 7 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| marina | rest | 20.3 fps · p95 66.7 · worst 66.8 · 49 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| marina | drag | 44.3 fps · p95 50 · worst 100.1 · 78 over 33 | 58.6 fps · p95 16.8 · worst 66.7 · 2 over 33 | no | |
| marina | zoom | 22.2 fps · p95 116.6 · worst 633.3 · 62 over 33 | 52.5 fps · p95 33.3 · worst 100 · 6 over 33 | no | |
| marina | turn | 28.8 fps · p95 83.3 · worst 566.7 · 64 over 33 | 54 fps · p95 33.3 · worst 50 · 4 over 33 | no | |
| residential | rest | 21.4 fps · p95 66.7 · worst 83.3 · 45 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes | |
| residential | drag | 38.7 fps · p95 50 · worst 666.6 · 86 over 33 | 58.5 fps · p95 16.8 · worst 50.1 · 4 over 33 | no | |
| residential | zoom | 13.4 fps · p95 150 · worst 833.3 · 66 over 33 | 44.6 fps · p95 50 · worst 149.9 · 21 over 33 | no | |
| residential | turn | 45.1 fps · p95 50 · worst 216.6 · 19 over 33 | 46 fps · p95 33.4 · worst 100 · 14 over 33 | no | |
| past | rest | 29.8 fps · p95 33.4 · worst 66.7 · 1 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| past | drag | 42.9 fps · p95 50 · worst 50.1 · 27 over 33 | 59.1 fps · p95 16.8 · worst 50 · 1 over 33 | no | |
| past | zoom | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 59.3 fps · p95 16.8 · worst 50 · 2 over 33 | no | |
| past | turn | 59.4 fps · p95 16.8 · worst 50 · 1 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes | |
| storm | held | no frames | no frames |  | |
| storm | held, turning | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes | |
| storm | playing 1x | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| storm | playing 4x | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes | |
| storm | playing 4x, turning | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 59.6 fps · p95 16.7 · worst 33.4 · 0 over 33 | yes | |

### Phone, 390 by 844

| view | stage | before | after | aim met | your computer |
|---|---|---|---|---|---|
| overview | rest | 24.6 fps · p95 66.7 · worst 66.8 · 28 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| overview | drag | 22.3 fps · p95 50.1 · worst 66.6 · 159 over 33 | 59.7 fps · p95 16.8 · worst 50 · 1 over 33 | no | |
| village | rest | 20.7 fps · p95 66.7 · worst 66.8 · 63 over 33 | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | yes | |
| village | drag | 21.6 fps · p95 66.6 · worst 66.8 · 154 over 33 | 59.1 fps · p95 16.8 · worst 66.7 · 1 over 33 | no | |
| walk | rest | no frames | no frames |  | |
| walk | walk | 56.2 fps · p95 16.8 · worst 133.4 · 4 over 33 | 59 fps · p95 16.7 · worst 83.4 · 1 over 33 | no | |
| walk | look | 58.7 fps · p95 16.8 · worst 50.1 · 1 over 33 | 59.4 fps · p95 16.8 · worst 50.1 · 1 over 33 | no | |
| marina | rest | 20.7 fps · p95 66.7 · worst 66.7 · 48 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| marina | drag | 21.7 fps · p95 66.6 · worst 83.4 · 151 over 33 | 57.2 fps · p95 16.8 · worst 83.4 · 2 over 33 | no | |
| residential | rest | 23.6 fps · p95 66.7 · worst 66.7 · 25 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| residential | drag | 21.6 fps · p95 66.6 · worst 66.7 · 153 over 33 | 58.3 fps · p95 16.8 · worst 66.6 · 4 over 33 | no | |
| past | rest | 30 fps · p95 33.4 · worst 33.5 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| past | drag | 31.1 fps · p95 50 · worst 66.7 · 38 over 33 | 59.7 fps · p95 16.8 · worst 50 · 1 over 33 | no | |
| storm | held | no frames | no frames |  | |
| storm | held, turning | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | yes | |
| storm | playing 1x | 60 fps · p95 16.8 · worst 16.8 · 0 over 33 | 59.8 fps · p95 16.8 · worst 33.3 · 0 over 33 | yes | |
| storm | playing 4x | 59.8 fps · p95 16.7 · worst 33.4 · 0 over 33 | 59.8 fps · p95 16.7 · worst 33.3 · 0 over 33 | yes | |
| storm | playing 4x, turning | 60 fps · p95 16.7 · worst 16.8 · 0 over 33 | 59.7 fps · p95 16.8 · worst 33.3 · 0 over 33 | yes | |

On the walk, "rest" has no frames in either column: nothing moves there, so nothing is drawn. The same holds for the storm replay while it is held. On a phone the test drags and does not zoom or turn. The four full result files are beside this one. The tables were measured on the build before the last change (map life waits for the reader's hand), which does nothing in these stages; the Village and the marina were measured again after it and agree.

## Unproven without a real graphics card

Everything below needs the 30 second test on a real card before it can be called done.

- **60 frames a second on a laptop or a phone.** The free-graphics test shows the script holds 54 to 60 frames a second at rest, in a drag and on the walk, and 44 to 52 in a zoom. It says nothing of what the pixels cost.
- **The governor's steps.** That it gives up pixels within half a second and restores them at rest is tested on timings fed to it. How often it does so on a real card, and whether the change of sharpness is seen, is not known.
- **Shader hitches.** The shaders of neighbouring levels are compiled ahead. Whether a real driver still stalls the first time a new one is drawn cannot be seen here: draw calls do nothing in the test.
- **Uploads.** A square of roofs or ground is 2 to 16 MB of numbers sent to the card in one frame. Squares now arrive one at a time. What one such upload costs on a real card is not measured.
- **The storm replay's water and sky.** On software rendering the two water surfaces were about 55% of a frame and the sky 10%. With free graphics the replay holds 60 in every stage, so its script is not the cost. If a real card misses the aim there, the candidates are: a cheaper water shader on the open bay, the sky at half resolution, and no blur under the chips.
- **Antialiasing on the map.** It is on at every level and cannot be switched without a new WebGL context. If the pixel count is what a phone cannot hold, starting weak cards without it is the next thing to try. It changes the picture on those cards.
- **Corner shading at half resolution on the walk.** It is off while the walker moves. At rest it is as before, at full resolution and four samples.
- **The worker.** Roofs come from a worker in Chromium here, with the same triangles as before (`tests/roofs-remote.test.ts`). Safari and Firefox were not run. Where a worker cannot start, the map makes the roofs itself, 4 ms a frame.

## What still misses the aim in the free-graphics test

The aim while something moves is 95% of frames within 20 ms and none over 33 ms. A single missed display frame at 60 a second is a 33.3 ms frame and counts as met; two missed is 50 ms and does not. By that rule 11 of 26 desktop stages meet it where 5 did, and 9 of 16 phone stages where 4 did. The figures are noisy: this container has four processors and the browser's own work shares them. The same stage run twice differs by a frame or two over 33 ms.

- **Zooming in**: 5 to 21 frames over 33 ms in five seconds, the longest 67 to 200 ms. Before: 62 to 66 frames over, the longest 133 to 1,900 ms. What is left is the frame in which a new square's numbers are sent to the card, choosing the plants for each new width of view (8 to 22 ms a time), and frames of 40 to 50 ms that no part of the scene's own work accounts for. Those were not traced to a cause. The browser collecting memory is a guess.
- **Dragging and turning**: one to four frames of 50 to 117 ms in five seconds in most views. Turning over the residential street is the worst: 14 frames over 33 ms, 46 frames a second, no better than before.
- **Walking**: one frame of 83 ms in five seconds.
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

- **All twenty are the same**: none differs in more than 0.02% of its pixels, and fourteen are identical to the last pixel.
- The overview, the Village and the marina were taken 25 seconds after loading on both sides: map life (boats, cars) arrives after the twelfth second, and a picture with it cannot be compared to one without. The other views and the storm moments were taken at 12 seconds on main and 25 on this branch, and match all the same.
- The island in 1952 is the same on both sizes. No other earlier year was pictured.
- No choice was made that changes the picture at rest.

## Checks

On the final code, 2026-12-28, in this container (software rendering, four processors).

- `npm run typecheck`: clean.
- `npm test`: 1,118 of 1,118.
- `npm run build`: passes.
- `npm run test:e2e`, the whole browser suite: 411 of 412 passed, in 44 minutes. The one failure, `journeys.spec.ts:27`, fails on main too in this container (a click on the map lands on the help button) and was left alone.
- The same suite on the version that kept the map moving with no graphics card (commit 3f7bec9): 402 of 411, in 1.4 hours. Six of those nine failures were that version's own doing.
- Tests rewritten and kept, none skipped or deleted:
  - `street.spec.ts:43` makes nine moves with the pointer and gives the slider the other 241 positions in one go. That is a harder test of the limit on address updates than the drag was, and it does not depend on how fast frames come.
  - `wainwright.spec.ts:9` and `:50` press her pin where it is while she swims, without waiting for it to stand still.
  - `place-layer.spec.ts:49` reads its forty boxes in one call.
  - `map-life.spec.ts` asks for motion with `atlasflow=1`, as it did on main, and has a new test that with no graphics card what moves by itself stands still, no frame is asked for, and the reader's own move is drawn.
- After the last change the hardware path was measured again with pixels free on two views: map life was moving, and the figures were no worse than the tables'. The container ran about twice as fast at that hour for both builds (main's overview zoom: longest frame 867 ms where the table has 1,900; this branch: 50 ms where the table has 200), so the tables' absolute figures are on the slow side for both columns. Each pair in the tables was measured back to back.
