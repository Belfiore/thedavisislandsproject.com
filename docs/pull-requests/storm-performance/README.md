# Storm replay: why it froze, why it lagged, and what changed

Branch `claude/storm-performance`, from `main` at `c89c54f`. Every figure here was measured on this
machine, which has no graphics card: Chrome draws WebGL on the processor with SwiftShader, with or
without `SOFTWARE_GL=1` (both modes report `SwiftShader driver`). Frame times are therefore
software-rendering times, 2.5 to 8 frames a second, not what a real card does. What carries over
is relative: how many times a frame is drawn, JavaScript time a frame, collections, uploads, memory,
and how much each part of the picture costs compared with the others. Nothing here was measured on a
real GPU.

## The freeze ("crash") is a forked drawing loop

`frame()` in `storm-scene.ts` cleared its animation-frame handle on entry (`raf = 0`). Two things
called `poke()` from inside a frame: sheet lightning (`if (flash > 0.002) poke()`) and the quality
step (`resize()` → `poke()`). `poke()` saw no handle and asked the browser for a second callback;
the end of the frame then asked for another. From then on two loops ran. Every later frame in which
a flash was still visible doubled them again. All callbacks of one display frame share its
timestamp, so the extra loops advance no clock and the flash lasts as many display frames as before,
about a dozen. A simulation of the old scheduling gives 1, 2, 4 … 4096 draws per display frame and
then stays at 4096.

Measured, not inferred:

- **The probe** (`?stormdebug=1`, "draws per display frame") at Helene's peak with the weather
  running: 1, then 8, 16, 32, 64 draws per display frame after the first flash, frame gaps of 1.5,
  3.1, 6.3, 12.4 s, and then the page stopped answering (45 s with no reply to a script). Same in
  the Milton replay at 4×: 8 → 16 → 32 → 64 → 128, frozen at 41% of the storm.
- **A Chrome trace** of a Helene replay on the old code: bursts of 16, 32, 64 … 1024 animation-frame
  callbacks, each followed by a single `Commit → GLES2::ReadPixels` on the page's main thread that
  waited for the GPU process to execute all of them: 0.7, 1.2, 2.3, 5.2, 9.7, 20.5, 43, 91, 187 and
  377 seconds. The 377 s wait ended only when the trace was stopped.
- **The trigger is the storm itself.** Lightning fires only while the replay plays, the best
  track's rain is above 0.4, and nine seconds of heavy rain have passed in play time. At the default
  1× speed Helene reaches that in the evening of 26 September; at 4× Helene's heavy rain lasts only
  about 4.5 s of play and the replay got through, while Milton's lasts longer and forked every time.
  Calm hours never flash, which is why they looked fine.
- **The old quality fallback forked too.** Its step down called `resize()` from inside the frame, so
  on a slow card each step down doubled the drawing instead of lightening it.

What kind of crash: here, a **frozen renderer main thread** (the page's own thread blocked in
`ReadPixels` waiting on the GPU process, which was 100% busy executing the queued frames). No
renderer or GPU process died in 13 minutes of watching, and no WebGL context was lost. On a real
graphics card the same runaway queues thousands of full-scene draws a display frame; whether Chrome
then shows "Page Unresponsive", resets the GPU process (losing every WebGL context in the browser) or
kills the tab depends on the driver and the watchdog, and I could not observe it here. Ruled out as
the cause, with measurements: memory growth (settled JS heap 27 to 29 MB over three replays and ten
storm switches, geometry and texture counts constant at 67 and 6), lost contexts (none), a second
WebGL context from a remount (the old page kept two live, the WebGL check's and the scene's, but
never more, and it did not grow), audio nodes (Web Audio is off until the reader presses Sound, and
the freeze happens with it off).

## The lag

The per-frame JavaScript was never the problem: 1.2 to 1.5 ms a frame on the old code. The rest of
the frame is the card. Leaving parts of the picture out one at a time at Helene's peak (software,
lowest level, `stages: breakdown` in the profile script):

| Left out | Frame ms (191 with everything) | Share |
|---|---|---|
| the bay plane | 138 | 28% |
| the water over the land | 139 | 27% |
| the town: streets, buildings, greenery, marinas together | 150 | 22% |
| the sky dome | 171 | 10% |
| the greenery | 177 | 7% |
| the measured buildings | 181 | 5% |
| the lamps | 189 | 1% |
| the rain (old 1-pixel lines) | 191 | 0% |

On the old code the scene asked for MSAA on every card, including this software one, and drew the
full cloud and water detail at every quality level. Measured at Helene's peak on the same build:
full detail to plainer detail at the lowest level, 390 → 318 ms; then MSAA off, 318 → 192 ms. On a
real card MSAA costs far less than in software, but the old scene also started every card at its top
setting (pixel ratio 1.6, MSAA, a 2048 shadow map) and re-rendered the shadow map nearly every frame
of a daytime replay, with a fallback that needed about 95 slow frames to act, could only go down,
and forked when it did.

## Suspects, ranked

| # | Suspect | Evidence | Verdict | Confidence |
|---|---|---|---|---|
| 1 | Forked `requestAnimationFrame` loop (not on the list) | Draws per display frame 1 → 128 on the probe; doubling commit stalls to 377 s in the trace; simulation of the old code | **Confirmed: the freeze.** | High |
| 2 | Fill rate (water, sky, MSAA, pixel ratio) | Breakdown above: water 55%, sky 10%, MSAA +66% in software, pixel ratio 0.8 vs 1.0 −24%, plainer detail −21%; rain 0% | **Confirmed: the steady lag on a weak card** (rain ruled out) | High here, moderate for real cards |
| 3 | Quality fallback too slow, one-way, cannot drop MSAA | ~95 frames over 34 ms before acting; forked when it acted; MSAA fixed on | **Confirmed** | High |
| 4 | Shadows | Re-rendered whenever the sun moved 0.7°: several times a second at 1×, nearly every frame at 4×, by day at quality 0. Off at night and in software, so not measurable here as time | **Minor to moderate** on a real card by day; not a storm-night cause | Moderate |
| 5 | React re-renders | 1.57 ms a HUD render, worst 9.3 ms, at up to 9 renders a second | **Minor** (about 1.4% of the main thread) | High |
| 6 | Lamp glow `glow()` | 2.8 ms a recompute, 0.6 a second here, about 1.6 a second at real-time 4×: ~0.5% of the main thread, 0.19 MB uploaded each time | **Minor.** The key changes only as fast as the data, not every frame | High |
| 7 | Garbage every frame | ~0.75 ms a scavenge, 39 ms a minute; 22% of hitches contained a collection, which is the rate chance alone gives | **Ruled out as a cause of hitches**; cleaned up anyway | High |
| 8 | Memory growth across replays and switches | Settled heap 27.0 → 28.4 MB over three replays and ten switches; 67 geometries and 6 textures throughout | **Ruled out** | High |
| 9 | Lost context / second context | No context lost; two live contexts (the WebGL check never released its own) | **Minor** (fixed) | High |

## What changed

| Commit | Change | Measured effect (software GL) |
|---|---|---|
| `ea13b0e` | One drawing loop (`storm-loop.ts`): a poke from inside a frame only asks for more frames | Lightning hold: 64 draws a display frame and a freeze → 1, worst frame 12.4 s → 0.42 s. Milton at 4×: frozen at 41% → done in 72 s. No freezes in any run since. |
| `af23256` | Start level and MSAA from the card's kind; five levels (pixel ratio, shadow map, rain share, cloud and water detail); a governor that steps down after ~0.7 s of slow frames, tries up after 4 s of fast ones, undoes a step up that proves too slow and bars it for twice as long each time, and undoes a step down that buys nothing; shadows no longer switched at dusk and dawn (which rebuilt every lit shader) and redrawn at most 10 times a second; lost context asked back and restored, or a retry button on a fresh canvas; the WebGL check's context released; the scene's released on unmount | Helene's peak 390 → 192 ms, Milton's low 226 → 144 ms; Helene at 4× in 61 s instead of 99 s; live contexts 2 → 1 |
| `4de7427`, `e569d15` | The readings in a small store outside React; only the parts that show them re-render; the chapter table drawn once; formatted texts made once a moment | React per HUD update 1.54 → 0.52 ms, worst 9.3 → 2.3 ms |
| `6c08e66` | No new colours, vectors, arrays or name lookups in a frame; burning lamps counted with the glow; detail chosen only when the view moves; the record's ISO times parsed once (`snapshot()` 44 → 17 µs) | Sky section 0.063 → 0.039 ms, detail section 0.084 → 0.064 ms a frame; collections −9%. Small, as the measurements predicted. |
| `6f70753` | Phase 3 (below) | Within the budget at the two budget points |

The lamp glow was left as it is: measured at about 0.5% of the main thread, and any change risked
its look.

## Phase 3: the budget and what it bought

Budget, set before starting: at Helene's peak and Milton's low on the overview camera, at the
level the scene starts at, no more than 10% more frame time than Phase 2; no new draw calls; no new
textures; no more than 0.2 ms more JavaScript a frame.

| | Phase 2 | Phase 3 | |
|---|---|---|---|
| Helene's peak, overview | 192 ms | 206 ms | +7% |
| Milton's low, overview | 149 ms | 161 ms | +8% |
| Helene's afternoon | 162 ms | 166 ms | +3% |
| Helene's aftermath | 158 ms | 166 ms | +5% |
| Milton's low, seawall camera | 121 ms | 136 ms | **+12%, over** |
| Top level held, Helene's peak | 322 ms | 348 ms | +8% |
| Draw calls (overview) | 58–64 | 58–64 | same |
| JS a frame, Helene's peak | 1.24 ms | 1.36 ms | +0.12 ms |

Run-to-run noise between two runs of the same build is about ±4%. The close seawall view goes over
the budget, by a few points; it is not one of the budget's points and is reported, not hidden.

Kept: rain as thin quads stretched along their fall (slanting in the wind, in sheets that drift with
the wind, lit by lightning and by lamps still burning), cloud bands lying across the bearing to the
storm, lightning that lights the thick of the cloud toward the strike, rain shafts toward the
horizon, plants leaning and swaying with the modelled wind, silty moving water over the streets,
spray at the seawall in a gale, and a wet bay bottom at Milton's low.

Cut for cost: the first Phase 3 build cost +20% at the top level (322 → 385 ms). Removing the
wind-streak foam over the open bay (a texture read over most of the screen) and a second noise read
in the rain shafts, and confining the seawall spray and the silt's flow to where they show, brought
it to +8%. The parts were not timed one by one. Not attempted: colour grading by storm phase
and a different night exposure (both need a full-screen pass or a change to every material, and the
night is already drawn lighter than a real blackout on purpose); splashes on roofs.

## Before and after, software GL

| | before, default | after, default | before, SOFTWARE_GL=1 | after, SOFTWARE_GL=1 |
|---|---|---|---|---|
| Helene’s peak, overview: frame ms avg / p95 / worst | 404 / 417 / 417 | 205 / 217 / 233 | 389 / 400 / 400 | 203 / 217 / 250 |
| Milton’s low, overview: frame ms avg / p95 / worst | 224 / 233 / 233 | 162 / 167 / 183 | 228 / 250 / 250 | 158 / 167 / 167 |
| Helene’s peak held with lightning: draws per display frame, worst frame | 64, 12.40 s, then froze | 1, 0.23 s | 64, 12.58 s, then froze | 1, 0.28 s |
| Replays at 4× (Helene, Milton, Helene) | 100 s, froze, 102 s | 63 s, 48 s, 63 s | 101 s, froze, 99 s | 65 s, 50 s, 65 s |
| Long tasks a minute, Helene replay (trace) | 215 | 343 | 213 | 333 |
| GC pauses, Helene replay: total ms (collections) | 63 (84) in 1.6 min | 41 (47) in 1.0 min | 80 (63) in 1.6 min | 50 (48) in 1.0 min |
| JS heap settled: before replays → after 3 replays, MB | 27.0 → 28.4 (after a reload) | 27.7 → 29.1 | 27.1 → 28.4 (after a reload) | 27.7 → 29.2 |
| renderer.info.memory after 10 switches: geometries / textures | 67 / 6 | 67 / 6 | 67 / 6 | 67 / 6 |
| JS heap settled after 10 switches, MB | 28.6 | 29.2 | 28.6 | 29.2 |
| Draw calls (overview, peak) | 59 | 59 | 59 | 59 |
| Live WebGL contexts | 2 (counted in the software-GL run) | 1 | 2 | 1 |
| Times the page stopped answering | 2 | 0 | 2 | 0 |

The baseline is `main` with the probe added (`28efe90`); "after" is this branch's last commit. Each
moment was held for 8 s on a freshly loaded page; the replays ran one after another on one page; a
page that stopped answering was closed and a fresh one opened, which is why the baseline's heap
figures follow a reload. Long tasks went up because more frames now fit in a minute: in software
every frame is a long task, the page waiting on the processor drawing it. A collection takes about
a millisecond in both.

## On a real graphics card

Not measured: this machine has none. To measure it:

1. `git checkout claude/storm-performance && npm ci && npm run build && npm run start`
2. Open `http://127.0.0.1:3000/storms?stormdebug=1` in Chrome, scroll to the replay. The overlay at
   the bottom left of the picture shows, every two seconds: frame time (average, p95, worst), JS time
   a frame, the card's own time a frame where Chrome allows the timer, JS heap, draw calls,
   triangles, geometries and textures, the level, glow and shadow redraws a second, texture upload,
   React time, lost contexts and draws per display frame.
3. For the two budget points: choose Helene, "Peak surge & blackout", camera "Island Overview", then
   in the console `__stormDebug.hold(true)`, wait ten seconds, and `copy(JSON.stringify(__stormStats(true)))`.
   Paste that. Then the same for Milton, "Bay pulled out", "Island Overview". `__stormDebug.hold(false)` stops.
4. Add `&stormlevel=0&stormaa=1` to the address to hold the top level with MSAA, `&stormlevel=4`
   for the lowest.
5. Or run the whole profile on the card: `npx playwright install chromium` once, then
   `node scripts/profile-storm-replay.mjs --headed --url http://127.0.0.1:3000 --label mine` and send
   `.local/storm-profile/mine/result.json`.
6. For the old code's numbers on the same card, check out `28efe90` (the probe without the fixes)
   and repeat. At 1× it will freeze at Helene's first flash of lightning: that is the bug.

## Screenshots

`before-*`: `main` with the probe, at the scene's own choice on this machine (its software setting:
pixel ratio 0.8, no shadows, half the rain, MSAA on). `after-*`: this branch at its own choice on
this machine (lowest level). `after-top-level-*`: this branch holding the top level with MSAA
(`?stormdebug=1&stormlevel=0&stormaa=1`), as a desktop graphics card would start. All at 1440 by 900
and 390 by 844, device scale 2, drawn by SwiftShader, at Helene's afternoon (4:30 PM), the 12:42 AM
peak, Milton's low (seawall camera, the chapter's own) and the aftermath.
