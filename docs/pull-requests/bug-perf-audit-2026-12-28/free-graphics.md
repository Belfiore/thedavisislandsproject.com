# Free graphics figures · December 28, 2026

Taken with `scripts/perf-free-graphics.mjs` on production builds, in a container with no graphics card. Every draw call is turned into nothing, so the times are of the page's own script; draw calls, triangles and shadow passes are counted exactly. A stage lasts five seconds at desktop size and about seven on a phone. Where a view was run more than once the figures are means, and the longest frame of each run is listed.

## Main at `d916ca0`

### Phone, 390 by 844

| view | stage | runs | frames a second | script a frame, ms | longest script in a frame, ms | draw calls a frame | triangles a frame | frames that drew the shadow map | pointer to picture, median ms | longest frame of each run, ms |
|---|---|---|---|---|---|---|---|---|---|---|
| overview | rest | 8 | 60 | 3.10 | 26 | 119 | 328269 | 0% |  | 17, 17, 17, 17, 17, 17, 17, 17 |
| overview | drag | 8 | 60 | 3.76 | 47 | 121 | 336615 | 3.9% | 37 | 17, 17, 50, 17, 17, 17, 17, 33 |
| overview | pinch | 8 | 59.5 | 7.69 | 50 | 211 | 432098 | 44.4% | 50 | 33, 33, 33, 50, 50, 33, 33, 33 |
| village | rest | 8 | 60 | 5.46 | 14 | 209 | 330225 | 0% |  | 17, 17, 17, 17, 17, 17, 17, 17 |
| village | drag | 8 | 60 | 6.15 | 23 | 221 | 345459 | 3.5% | 40 | 17, 33, 17, 17, 17, 17, 17, 17 |
| village | pinch | 8 | 59.1 | 9.79 | 55 | 362 | 724390 | 49.8% | 56 | 50, 33, 50, 33, 50, 33, 33, 33 |
| marina | rest | 1 | 60 | 4.90 | 7 | 176 | 165781 | 0% |  | 17 |
| marina | drag | 1 | 60 | 5.84 | 12 | 178 | 173716 | 3.3% | 36 | 17 |
| marina | pinch | 1 | 59.5 | 9.84 | 32 | 373 | 685607 | 58.8% | 52 | 33 |
| residential | rest | 1 | 60 | 4.04 | 6 | 184 | 231540 | 0% |  | 17 |
| residential | drag | 1 | 59.8 | 4.99 | 52 | 203 | 286499 | 6.8% | 36 | 50 |
| residential | pinch | 1 | 60 | 8.68 | 21 | 254 | 555438 | 52.7% | 36 | 17 |

### Desktop, 1440 by 900

| view | stage | runs | frames a second | script a frame, ms | longest script in a frame, ms | draw calls a frame | triangles a frame | frames that drew the shadow map | pointer to picture, median ms | longest frame of each run, ms |
|---|---|---|---|---|---|---|---|---|---|---|
| overview | rest | 1 | 60 | 2.62 | 4 | 159 | 347838 | 0% |  | 17 |
| overview | drag | 1 | 60 | 2.95 | 9 | 172 | 348873 | 7.3% | 14 | 17 |
| overview | zoom | 1 | 59.5 | 6.27 | 35 | 137 | 347870 | 52.6% | 37 | 33 |
| overview | turn | 1 | 60 | 4.09 | 11 | 194 | 403646 | 30.6% | 20 | 17 |
| village | rest | 1 | 60 | 4.73 | 7 | 281 | 442701 | 0% |  | 17 |
| village | drag | 1 | 60 | 5.19 | 14 | 288 | 454617 | 5.7% | 14 | 17 |
| village | zoom | 1 | 60 | 5.63 | 13 | 361 | 522104 | 4.4% | 38 | 17 |
| village | turn | 1 | 60 | 6.20 | 14 | 394 | 565175 | 15.3% | 21 | 17 |
| marina | rest | 1 | 60 | 4.10 | 9 | 207 | 234173 | 0% |  | 17 |
| marina | drag | 1 | 60 | 4.52 | 14 | 197 | 207659 | 5.1% | 14 | 17 |
| marina | zoom | 1 | 59.7 | 6.13 | 24 | 361 | 526530 | 13.3% | 38 | 33 |
| marina | turn | 1 | 60 | 6.70 | 20 | 403 | 581202 | 19.7% | 22 | 17 |
| residential | rest | 1 | 60 | 3.91 | 6 | 266 | 364594 | 0% |  | 17 |
| residential | drag | 1 | 60 | 5.91 | 19 | 319 | 455251 | 13% | 14 | 17 |
| residential | zoom | 1 | 59.5 | 8.56 | 24 | 374 | 769703 | 58.4% | 39 | 33 |
| residential | turn | 1 | 60 | 6.44 | 13 | 390 | 556082 | 25.8% | 22 | 17 |

## Street walk and storm replay, main at `d916ca0`

One run at each size. The street walk is `/village?walk=north-shops`; the storm replay is `/storms`. The walk standing still and the replay held draw no frame at all, so they have no row.

| view | size | stage | frames a second | script a frame, ms | longest script in a frame, ms | draw calls a frame | triangles a frame | longest frame, ms |
|---|---|---|---|---|---|---|---|---|
| walk | desktop | walk | 59.8 | 5.22 | 44 | 488 | 1254856 | 33 |
| walk | desktop | look | 60 | 5.04 | 25 | 459 | 1212156 | 17 |
| storm | desktop | held, turning | 60 | 2.22 | 9 | 88 | 808902 | 17 |
| storm | desktop | playing 1x | 60 | 1.96 | 5 | 95 | 869473 | 17 |
| storm | desktop | playing 4x | 60 | 2.49 | 11 | 91 | 838841 | 17 |
| storm | desktop | playing 4x, turning | 60 | 3.38 | 11 | 94 | 861442 | 17 |
| walk | phone | walk | 59.8 | 5.75 | 36 | 409 | 1198950 | 33 |
| walk | phone | look | 60 | 5.68 | 18 | 387 | 1166943 | 17 |
| storm | phone | held, turning | 60 | 2.47 | 8 | 88 | 808885 | 17 |
| storm | phone | playing 1x | 60 | 2.17 | 4 | 94 | 869223 | 17 |
| storm | phone | playing 4x | 60 | 2.66 | 9 | 90 | 838389 | 17 |
| storm | phone | playing 4x, turning | 60 | 3.15 | 8 | 94 | 861937 | 17 |

## Main against main with `shadow-pacing.patch`

The patch is not part of this pull request (README, finding 1). Runs of the two builds were taken in turn.

### Phone, 390 by 844

| view | stage | runs | frames a second | script a frame, ms | draw calls a frame | triangles a frame | frames that drew the shadow map | longest frame of each run, ms |
|---|---|---|---|---|---|---|---|---|
| overview | drag | 8 and 8 | 60 → 59.9 | 3.76 → 3.71 | 121 → 120 | 336615 → 328073 | 3.9 → 3.1% | 17, 17, 50, 17, 17, 17, 17, 33 → 17, 33, 17, 33, 17, 50, 50, 17 |
| overview | pinch | 8 and 8 | 59.5 → 59.4 | 7.69 → 7.70 | 211 → 178 | 432098 → 371591 | 44.4 → 14.9% | 33, 33, 33, 50, 50, 33, 33, 33 → 50, 33, 50, 17, 33, 67, 33, 17 |
| village | drag | 8 and 8 | 60 → 60 | 6.15 → 6.02 | 221 → 220 | 345459 → 344584 | 3.5 → 3.1% | 17, 33, 17, 17, 17, 17, 17, 17 → 17, 17, 17, 17, 17, 17, 17, 17 |
| village | pinch | 8 and 8 | 59.1 → 58.9 | 9.79 → 9.49 | 362 → 291 | 724390 → 613574 | 49.8 → 13.3% | 50, 33, 50, 33, 50, 33, 33, 33 → 67, 100, 33, 33, 67, 33, 33, 67 |
| marina | drag | 1 and 1 | 60 → 60 | 5.84 → 6.09 | 178 → 178 | 173716 → 173241 | 3.3 → 3% | 17 → 17 |
| marina | pinch | 1 and 1 | 59.5 → 59.8 | 9.84 → 9.55 | 373 → 299 | 685607 → 578964 | 58.8 → 18.1% | 33 → 33 |
| residential | drag | 1 and 1 | 59.8 → 59.8 | 4.99 → 5.20 | 203 → 202 | 286499 → 285230 | 6.8 → 5.9% | 50 → 50 |
| residential | pinch | 1 and 1 | 60 → 60 | 8.68 → 8.46 | 254 → 204 | 555438 → 473459 | 52.7 → 14.2% | 17 → 17 |

### Desktop, 1440 by 900

| view | stage | runs | frames a second | script a frame, ms | draw calls a frame | triangles a frame | frames that drew the shadow map | longest frame of each run, ms |
|---|---|---|---|---|---|---|---|---|
| overview | drag | 1 and 1 | 60 → 60 | 2.95 → 3.32 | 172 → 170 | 348873 → 345767 | 7.3 → 5.4% | 17 → 17 |
| overview | zoom | 1 and 1 | 59.5 → 59.7 | 6.27 → 6.66 | 137 → 107 | 347870 → 285380 | 52.6 → 14.7% | 33 → 33 |
| overview | turn | 1 and 1 | 60 → 60 | 4.09 → 3.80 | 194 → 178 | 403646 → 375573 | 30.6 → 12.1% | 17 → 17 |
| village | drag | 1 and 1 | 60 → 60 | 5.19 → 5.09 | 288 → 287 | 454617 → 452678 | 5.7 → 5.1% | 17 → 17 |
| village | zoom | 1 and 1 | 60 → 60 | 5.63 → 5.49 | 361 → 357 | 522104 → 516189 | 4.4 → 2.5% | 17 → 17 |
| village | turn | 1 and 1 | 60 → 60 | 6.20 → 5.78 | 394 → 373 | 565175 → 535867 | 15.3 → 6.7% | 17 → 17 |
| marina | drag | 1 and 1 | 60 → 59.8 | 4.52 → 4.61 | 197 → 197 | 207659 → 207656 | 5.1 → 4.7% | 17 → 33 |
| marina | zoom | 1 and 1 | 59.7 → 60 | 6.13 → 5.40 | 361 → 343 | 526530 → 496276 | 13.3 → 4.7% | 33 → 17 |
| marina | turn | 1 and 1 | 60 → 59.8 | 6.70 → 5.52 | 403 → 366 | 581202 → 535514 | 19.7 → 6.7% | 17 → 33 |
| residential | drag | 1 and 1 | 60 → 60 | 5.91 → 4.88 | 319 → 345 | 455251 → 468538 | 13 → 7.6% | 17 → 17 |
| residential | zoom | 1 and 1 | 59.5 → 59.3 | 8.56 → 7.95 | 374 → 296 | 769703 → 638026 | 58.4 → 13.7% | 33 → 50 |
| residential | turn | 1 and 1 | 60 → 60 | 6.44 → 5.46 | 390 → 357 | 556082 → 519201 | 25.8 → 11.5% | 17 → 17 |

