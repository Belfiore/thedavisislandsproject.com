# Bug and performance audit · December 28, 2026

Branch `claude/lucid-hypatia-ovcjhp`. The audit was made on main at `d916ca0` (pull requests 114, 115, 117 and 118 merged). Pull request 119, the archive's photograph sizes, was merged while it ran, and the branch was then carried onto main at `ad5dc19`. 119 changes the addresses and widths of photographs and touches none of the 3D code and nothing on `/values`, so the measurements stand as taken (the site sweep is of main before 119), and every check was run again on the code as it now is. Nothing under `research/` was edited, nothing in `/timeline`, and none of `wikimedia.mjs`, `scripts/compile-photo-archive.mjs` or `scripts/compile-landmarks.mjs`. No package was added.

**Every figure here was taken in a container with no graphics card.** Chrome draws WebGL on the processor there (SwiftShader). Two kinds of figure come out of that, and they prove different things:

- *Free graphics* (`scripts/perf-free-graphics.mjs`): the page is told the card is a fast one and every draw call is turned into nothing, so what is timed is the page's own script. Draw calls, triangles and shadow passes are counted exactly. This says whether the script keeps its frames. It says nothing about how long a real card takes to draw them.
- *Counts* (`scripts/perf-leaks.mjs`): contexts, buffers, textures, listeners, workers and frames asked for. These are exact on any machine. Megabytes on the card are reckoned from what was sent, not read from a card.

Nothing here was timed on a phone or on a computer with a card. Where a conclusion needs one, it says so.

## 1. Checks

| Check | Main at `d916ca0`, before any change | This branch on `d916ca0` | This branch on main at `ad5dc19`, the final code |
|---|---|---|---|
| `npm run typecheck` | clean | clean | clean |
| `npm test` | 1,300 of 1,300 pass | 1,301 of 1,301 pass | 1,303 of 1,303 pass (two tests are 119's, one is this branch's) |
| `npm run build` | passes | passes | passes |
| `npm run test:e2e` | 458 of 458 pass, 1.0 hour | 461 of 461 pass, 1.1 hours | 463 of 463 pass, 1.1 hours (two tests are 119's, three are this branch's) |
| `python research/tools/validate.py` | 0 errors, 0 warnings | 0 errors, 0 warnings | 0 errors, 0 warnings (nothing under `research/` differs from main) |

The browser tests ran with `SOFTWARE_GL=1`, which the suite provides for machines like this one: every wait is allowed three times as long. One worker, as the configuration sets.

**Flakiness.** None was seen. The suite has no retries, and in all three full runs every test passed at its first attempt. `PROGRESS.md` records `journeys.spec.ts:27` failing on main at `d916ca0` on other machines with no graphics card, and pull request 119 has since given that test the time it needs. It passed in every run here, before 119 and after. The three browser tests this branch adds were also run against main's build, where each fails, which is what they are for. One more run of the suite on this branch was stopped after 46 tests, all passing, when the two fixes on `/values` were added; it is not in the table.

On GitHub the pull request's own checks run the suite again in eight shards.

The only warnings in the build are `THREE_CJS_DEPRECATED` from the compile scripts that load `three` with `require`. They come before Next starts and do not reach the site.

## 2. Bugs fixed

Three, each with a test that fails on main's build and passes on this one.

### The 3D map kept its graphics context after its page was left

**What happened.** Leaving `/explore` or `/village` by a link deleted everything the map had put on the card but kept the WebGL context itself until the browser next collected garbage. A browser collects when the page's own memory fills, not when the card's does, and until then the context keeps its drawing buffer and counts against the few a browser allows a page (Chrome allows sixteen on a desktop and fewer on a phone). The storm replay has always let its context go at once; the map did not.

**Root cause.** `destroy()` in `src/atlas/scene.ts` ended with `renderer.dispose()`, which frees what three.js made but leaves the context alive.

**Fix.** `destroy()` now calls `renderer.forceContextLoss()` first, and only when the canvas is no longer on the page. A canvas still on the page keeps its context, because a context once lost cannot draw on that canvas again: React runs an effect twice in development, and the storm replay avoids the same trap by making a new canvas for every attempt.

**Files.** `src/atlas/scene.ts` (four lines), `tests/browser/map-leave.spec.ts` (new), `tests/atlas-loop.test.ts` (one test added).

**How it was verified.** `scripts/perf-leaks.mjs`, five visits to each page from `/about` and back by the site's own router, at 1440 by 900, counting contexts that are neither lost nor collected:

| Page | Contexts still held after leaving, before a collection | After a forced collection | Buffers, textures, programs left | Workers left | Frames asked for in 2 s after leaving |
|---|---|---|---|---|---|
| `/explore`, main | 1 after every visit | 0 | 0 | 0 | 0 |
| `/explore`, this branch | 0 after every visit | 0 | 0 | 0 | 0 |
| `/village`, main | 1 after every visit | 0 | 0 | 0 | 0 |
| `/village`, this branch | 0 after every visit | 0 | 0 | 0 | 0 |
| `/storms`, main and this branch | 0 | 0 | 0 | 0 | 0 |

The new browser test opens the map, leaves by the header link, holds every context so that none can be collected, and requires each to be lost; then it goes back and requires a new canvas with a context that draws. It fails on main's build, where the context is still alive, and passes on this branch.

**Nothing visual changes.** There are no before and after pictures of the map because no pixel differs: see section 4.

A first run of the leak script reported a real leak (contexts alive even after a collection, one more per visit). That was the script's own fault: a Playwright element handle was holding the canvas. A heap snapshot showed it, the script was corrected, and the figures above are from the corrected script.

### The rank numbers in the street table on `/values` were too faint to read

**What happened.** The numbers 1 to 10 down the left of "Value by street" were a grey of 2.70 to 1 against the page, at 13 px. WCAG AA asks 4.5 to 1 of text that size. axe-core reported it on the page at desktop width; under 640 px the numbers are not shown.

**Root cause.** `.rank` in `src/app/values/values.css` had a grey of its own, `#8b9893`, used nowhere else on the site.

**Fix.** The site's muted ink, `var(--muted)` (`#475b55`): 6.54 to 1. One line.

**Files.** `src/app/values/values.css`, `tests/browser/values.spec.ts` (one test added: axe-core's contrast rule on the table, and the ratio worked out from the page's own colours).

### Each row of that table was ruled in two pieces, a pixel apart

**What happened.** The line under a street's name sat above the line under the rest of its row: 1.05 px under the first row and 1.55 px under the others at 1440 and 768 px wide, 0.42 and 0.92 px at 390. It shows as a step in every row's rule.

**Root cause.** `.leaderboard tbody th` was `display: flex`, so the row's first cell was laid out as a box only as tall as its words (41.14 px) and not as a cell of its row (42.19 to 42.69 px). Its bottom border was drawn where the box ended.

**Fix.** The rank and the street's name sit in a box of their own inside the cell (`.streetCell`), and the cell is a table cell again. Rows and columns are where they were, to the hundredth of a pixel; the name and its rank sit 0.5 to 1.3 px lower, in the middle of the row.

**Files.** `src/components/values/streets.tsx`, `src/app/values/values.css`, `tests/browser/values.spec.ts` (one test added: every cell of a row ends at the same height, at 1440, 768 and 390 px wide).

**Before and after, both fixes.** The top of the table. At 390 px the rank numbers are hidden, so only the rule changes there.

| | Before (main) | After |
|---|---|---|
| 1440 px | ![before, 1440](values-ranks-1440-before.png) | ![after, 1440](values-ranks-1440-after.png) |
| 390 px | ![before, 390](values-ranks-390-before.png) | ![after, 390](values-ranks-390-after.png) |

## 3. Performance

### Measured, changed

| What | Before | After | Conditions |
|---|---|---|---|
| WebGL contexts held after leaving `/explore` or `/village`, until the next collection | 1 | 0 | counts, exact on any machine |
| Client script, all 131 chunks | 19.16 MB, 5.65 MB gzipped | the same | `next build --webpack`; nothing here was meant to change it |

Leaving the map is the only thing this pull request makes cheaper. A context kept until the next collection keeps its drawing buffer: the colour and depth of every pixel of the canvas, several times over where the picture is smoothed. How many megabytes that is on a given phone was not measured, because there is no card here to ask.

### Measured, found sound, not changed

All at 1440 by 900 and 390 by 844 unless it says otherwise. Free graphics unless it says counts.

**`/explore`, script time.** Main keeps 59 to 60 frames a second at rest, in a drag, in a wheel zoom, in a turn and in a two finger pinch at every bookmarked view. Phone, mean of the runs taken: at rest 3.0 to 5.5 ms of script a frame; one finger drag 3.8 to 6.2 ms; pinch 7.7 to 9.8 ms. The longest frame of a pinch on main was never over 50 ms (three display frames), and most runs had no frame over 33. The tables are in [free-graphics.md](free-graphics.md).

**Pinch and wheel zoom were added to the measuring script.** `scripts/perf-free-graphics.mjs` now pinches with two fingers on a phone (in twice, out twice), records how long each pointer move or wheel notch waited for its picture, and reports the share of frames that drew the shadow map. Touch input sent through the DevTools protocol reaches the page later than a real finger does, so the waits (36 to 56 ms median for touch, 14 ms for a mouse drag) are only good for comparing one build with another, not as latencies a reader would feel.

**Years, map life, away and back (counts).** Five cycles of today, 1952, 1926 and map life off: buffers, textures, programs and megabytes on the card were the same after every cycle (822 buffers, 24 textures, 85.1 MB reckoned), and the heap grew by about 0.1 MB a cycle. Five visits away and back left no buffer, texture, program, worker, listener or running frame loop behind. Listeners on the window and document returned to the same count every time.

**Hidden tab and reduced motion (counts of frames asked for in 3 s).** `/explore` with motion forced on: 30 while shown, 0 while the tab is hidden, 28 when shown again. With reduced motion: 0. As this machine draws it (no card, so what moves by itself is held still): 0. `/village`: 24, 0, 22. No timer and no interval ran in any of these. One loop asks for the frames.

**`/storms`.** The replay was ready 6.6 s after the page was asked for on this machine. 60 frames a second in every free graphics stage that draws, 2.0 to 3.4 ms of script a frame, 88 to 95 draw calls. Switching between Helene and Milton eight times: buffers 1,466 then 1,469 and steady, textures 12, programs 48, heap up 0.1 MB a round. Frames asked for in 2 s: 0 at rest, 12 playing (the processor draws them one at a time here), 0 paused, 0 playing but scrolled out of sight, 0 with the tab hidden. A replay hidden while playing stays paused when it is shown again, which the code says is intended.

**`/tour`.** Loaded in 0.7 s from a local server at both sizes. The whole walk with the main button, 30 screens: the browser's own measure from a press to the next picture was 48 ms median and 64 ms at most at 390 by 844, 56 and 88 ms at 1440 by 900. A reload at three screens on the way came back to the same screen each time, in 0.3 to 0.4 s. No screen was wider than its window and there was no error. The large map at 390 by 844: 60 frames a second in a one finger drag and in a two finger pinch, no frame over 33.5 ms, no long task, script about 2 ms a frame; a double tap enlarges; Escape closes. At 1440 by 900 see finding 8, and for what moves on a reload finding 9. The photographs come from hosts this container may not reach, so their loading was not measured; the 11 pictures in the page at the end of the walk all carry their width and height, and the suite's own tests of a photograph that fails pass.

**`/village`.** Same engine as `/explore`: the street walk kept 60 frames a second walking and looking round (script 5.0 to 5.8 ms a frame, 390 to 490 draw calls, about 1.2 million triangles). Cleanup as in the table above.

**Site sweep** (`scripts/site-sweep.mjs`, new): the sixteen pages of the brief, `/timeline` (read, not edited) and eight record pages, at both sizes, 50 page loads. No exception, no hydration error, no page wider than its window, no control without a name, one first-level heading on every page, and 0 broken links of the 1,417 internal links found. What it did find is in section 5. The committed script leaves `/timeline` out. Run again on the final build: 48 page loads, the same result, 0 broken links of 1,342.

### Not measured

- Anything on a real graphics card or a real phone: frame times with drawing, memory on a card, heat, battery.
- Pictures from Wikimedia Commons and the library servers. This container may not reach those hosts, so every such picture counts as failed here and nothing can be said about them. The Wikimedia sizing work on the other branch was left alone.

## 4. The picture at rest is unchanged

Eight views (the whole island, the Village, the marina and a residential street, at both sizes), at the top level of the quality ladder, drawn on the processor, on main and on a build with the change of this pull request, the shadow patch of finding 1 and the clock change of finding 13: every pixel of the 3D picture is identical at rest. After the same zoom and drag in each, six of the eight are identical and two differ in a few tree crowns, by less than main differs from its own second run (finding 10). The only other difference between the two sets is the thumb of the time slider, which had moved one pixel because the pictures were taken six minutes apart.

The shadow patch is the only change tried here that could alter the picture. The code in this pull request has neither it nor the clock change, and draws exactly as main does.

## 5. Findings not changed, by weight

**1. A pinch or wheel zoom draws the shadow map again in about half of its frames. (Performance, 3D, likely felt on phones. Not changed: the gain cannot be shown without a card.)**
Pull request 117 keeps the shadow map while the view moves and draws it again only when the view leaves it. That works for a drag: 3 to 7% of frames draw it at phone size. A zoom builds something in most of its frames (a square of ground, a row of plants, a roof), and every builder asks for the map to be drawn again in its own frame, so in a pinch 44 to 59% of frames draw every building and tree a second time from the sun.

A change that makes what was just built wait up to 120 ms for its shadow while the map is moving, and draws it in the frame the move ends in, was written, tested and measured: [shadow-pacing.patch](shadow-pacing.patch), which applies to this branch with `git apply`. Over eight alternating runs of each build at phone size:

| Pinch | Frames that drew the shadow map | Draw calls a frame | Triangles a frame | Frames a second | Script a frame | Longest frame of each run, ms |
|---|---|---|---|---|---|---|
| Whole island, main | 44.4% | 211 | 432,000 | 59.5 | 7.69 ms | 33, 33, 33, 50, 50, 33, 33, 33 |
| Whole island, patched | 14.9% | 178 | 372,000 | 59.4 | 7.70 ms | 50, 33, 50, 17, 33, 67, 33, 17 |
| Village, main | 49.8% | 362 | 724,000 | 59.1 | 9.79 ms | 50, 33, 50, 33, 50, 33, 33, 33 |
| Village, patched | 13.3% | 291 | 614,000 | 58.9 | 9.49 ms | 67, 100, 33, 33, 67, 33, 33, 67 |

So the patch removes two thirds to three quarters of the shadow passes and 16 to 20% of the draw calls of a pinch, and the picture at rest is identical (section 4). A wheel zoom and a turn at desktop size gain the same way ([free-graphics.md](free-graphics.md)). But the script's frame times do not improve on this machine, because the frame's building allowance takes up the time that is freed, and in the Village the longest single frame was 67 ms or more in four of eight patched runs against none of eight on main. In the four runs of each where every frame over 25 ms was listed, the count was the same: 19 and 19. Eight runs do not settle whether that is chance. The saving is on the card, which this machine does not have, so the patch is offered and not applied. It should be tried on a phone: if a pinch is smoother with it, it is worth having; if the longest hitch is longer, the next step is to give a frame that draws the shadow map the least building allowance.

**2. Every page downloads the whole catalog for the header's search. (Performance, site-wide, certain.)**
`src/components/header.tsx` is a client component and imports the records, photographs, stories, three series, the evidence and the timeline index, to search them. Those arrive on every page, including `/about` and `/sources`, as about 1.1 MB of script (about 190 kB gzipped) out of a first load of 1.77 MB (400 kB gzipped). Loading the search index when the search box is first used would take that off every first visit. It changes how the header's search starts, and the search has browser tests of its own, so it is left as a recommendation.

| Page | Script the page's HTML asks for | Gzipped |
|---|---|---|
| `/about`, `/sources`, `/stories`, `/places`, `/branding` | 1.77 to 1.78 MB | 399 to 404 kB |
| `/` | 1.76 MB | 398 kB |
| `/houses`, `/values` | 1.81 to 1.90 MB | 414 to 422 kB |
| `/storms` | 1.99 MB | 467 kB |
| `/tour` | 2.31 MB | 553 kB |
| `/explore`, `/village` | 3.11 MB | 725 kB |

The map's own scene, the island's buildings, the trees and the ground are fetched after that, as they should be. The two largest chunks, 4.3 MB (1.13 MB gzipped) and 3.8 MB (1.29 MB gzipped), are in no page's HTML: they are fetched when they are needed.

**3. Opening the map blocks the page for a second or more at a time. (Performance, 3D, known.)**
While `/explore` opens, the longest single stretch of script was 0.9 to 1.8 s at phone size on this machine (six stretches over 200 ms in each opening), and a view settles about 20 s after it opens (the street walk about 65 s). A tap that lands in one of those stretches waits for it. Pull request 116 went after this by building between frames and was closed; nothing of that kind was tried here.

**4. One colour contrast failure against WCAG AA is left. (Accessibility, certain, a brand colour.)**
The "D. P. Davis house" badge on `/houses` and on the house pages: the site's terracotta, `#a65032`, on the badge's cream, `#f5e3c8`, at 11 px bold is 4.38 to 1, where 4.5 is asked. A fill of `#f8ead6` gives 4.65; text of `#a04c2f` gives 4.68. It misses by little and either cure changes a colour of the identity, so the choice is the owner's. The other failure the scan found, the rank numbers on `/values`, is fixed (section 2).

**5. Visible text that is not in the accessible name. (Accessibility, WCAG 2.5.3, level A.)**
Links and buttons that wrap a picture and its caption carry an `aria-label` that does not contain the caption's words, so someone who speaks what they see to voice control may not reach them: the picture links on `/about`, the story pages and `/stories/island`, the pieces on `/branding` (15), the gallery openers on `/village`, "Enlarge photograph" on the archive pages, the Coliseum pin on the home page, and "Sort by waterfront" on `/values` at phone width.

**6. Two regions that scroll sideways cannot be reached by keyboard at 390 pixels.**
The claims ladder on `/storms` and the map legend on `/values`. Chrome makes such regions focusable by itself; Safari does not.

**7. Controls that overlap or sit closer than 24 pixels.**
Landmark pins on the map where two landmarks are close, and storm dots on the strip on `/storms` (10 at desktop width, 15 at phone width). WCAG 2.5.8 excuses a control whose place is set by what it stands for, which both are, so this is noted and not called a failure.

**8. The tour's large map at 1440 by 900 drew 22 frames a second in a drag here.**
Script took about a tenth of the time, so the rest is painting a full-window SVG on the processor. A machine with a card paints it otherwise and this may not show there at all. If it does, moving the map with a transform while the hand is on it, and redrawing when it lets go, would cure it.

**9. On a reload of `/tour` at a stop, the page jumps up by the height of the site's header.**
At 390 by 844 the page as the server sends it has the site's header and the whole tour under it, so that it reads before any script runs. About 0.3 s later the tour takes the whole window and the header goes: `main` moves up 70 px. The browser scores it as a layout shift of 0.083 on each such load, under the 0.1 that counts as good, and 0.005 at 1440 by 900. It follows from a choice that is worth keeping, so it is noted and not changed.

**10. After a move, a few tree crowns at rest are not the same from run to run.**
Main against main, the Village at phone size after the same pinch and drag: 0.21% of pixels differ, all in tree crowns. Which of a plant's forms is drawn depends on which frames had time to choose. It is hard to see and was there before.

**11. The heap is a little larger after each visit to a 3D page.**
After a collection: about 0.7 MB a visit for `/explore` and `/village`, 0.4 MB for `/storms`, 0.2 MB for `/tour` (which has no 3D, so some of this is the router's own). Nothing on the card is kept. Not traced further.

**12. Console warnings that are not faults.**
Chrome warns on about half the pages that a stylesheet "was preloaded but not used". Those are the stylesheets of the pages the header links to, fetched ahead by Next. A page served from localhost asks whether it is the local edition and gets a 404 on a server started as a host starts it; a page at a public address never asks.

**13. Checked and found too small to change.**
The island's clock (`wallOf` in `src/atlas/clock.ts`) asks the browser's calendar on the frame path: 64 ms in a seven second pinch of the whole island, 0.15 ms a frame. Keeping the last second's reading was written and measured: 54 ms. The callers ask for many different instants, so little is saved, and the change was dropped.
The map's controls read the canvas's box on every wheel notch and pinch move: the handlers did not reach the profile's threshold of 60 ms in a seven second pinch. The tour's large map works its labels out again on every move: about 2 ms a frame at phone size.
