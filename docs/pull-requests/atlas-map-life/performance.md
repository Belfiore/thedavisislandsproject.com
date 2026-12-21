# Map life: the measurements in full

Read with section 6 of the [README](README.md), which says how these were made and what they do
and do not show. Everything here is from one machine with no graphics card (four cores of an Intel
Xeon at 2.30 GHz, 15 GB, Chrome for Testing 158.0.8127.88 headless, drawing in software through
ANGLE and SwiftShader). Base is `5d32388`, the branch is as of `49772ed`. The two builds were
served side by side and measured one after the other, cell by cell.

The Village's people and parked cars and more room for cars came later, in `682e467`. The last
section, "Measured again at `682e467`", has the cells measured after it. In every map view that
commit adds 1,900 triangles and 0.2 MB to the counts in the tables that come first.

## A frame drawn afresh, the picture standing still

`scripts/profile-atlas.mjs --stages still`, the full level (`atlaslevel=0`), Monday December 21,
2026. Each figure is the median of ten frames. A cell marked (3) was measured three times, base
and branch alternately, and shows the median of the three medians: these are the 22 cells whose
first pass differed by 4% or more.

**1440 by 900: one fresh frame, ms, base → this branch (runs)**

| View | 7:00 AM | 12:30 PM | 5:39 PM (sunset) | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 197 → 200 | 244 → 243 | 195 → 192 (3) | 201 → 193 (3) |
| Village | 266 → 260 (3) | 406 → 401 | 292 → 272 (3) | 267 → 271 |
| Walk | 714 → 707 (3) | 795 → 806 | 681 → 681 | 690 → 680 |
| Marina | 156 → 155 (3) | 206 → 231 (3) | 151 → 147 | 150 → 152 |
| Residential | 181 → 185 (3) | 283 → 276 (3) | 183 → 178 | 175 → 180 |

**390 by 844: one fresh frame, ms, base → this branch (runs)**

| View | 7:00 AM | 12:30 PM | 5:39 PM (sunset) | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 126 → 135 (3) | 182 → 175 (3) | 134 → 131 (3) | 133 → 133 |
| Village | 189 → 197 (3) | 266 → 280 (3) | 178 → 193 (3) | 187 → 201 (3) |
| Walk | 164 → 160 | 233 → 232 | 161 → 164 | 161 → 162 |
| Marina | 112 → 116 | 167 → 158 (3) | 113 → 116 (3) | 116 → 119 (3) |
| Residential | 129 → 127 (3) | 186 → 196 (3) | 130 → 140 (3) | 128 → 131 |

**1440 by 900: draw calls a frame, base → this branch**

| View | 7:00 AM | 12:30 PM | 5:39 PM (sunset) | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 53 → 55 | 98 → 101 | 53 → 54 | 53 → 55 |
| Village | 57 → 59 | 100 → 103 | 57 → 58 | 57 → 59 |
| Walk | 104 → 104 | 141 → 141 | 104 → 104 | 104 → 104 |
| Marina | 39 → 41 | 75 → 78 | 39 → 40 | 39 → 41 |
| Residential | 30 → 32 | 54 → 57 | 30 → 31 | 30 → 32 |

**390 by 844: draw calls a frame, base → this branch**

| View | 7:00 AM | 12:30 PM | 5:39 PM (sunset) | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 53 → 55 | 98 → 101 | 53 → 54 | 53 → 55 |
| Village | 57 → 59 | 100 → 103 | 57 → 58 | 57 → 59 |
| Walk | 51 → 51 | 89 → 89 | 51 → 51 | 51 → 51 |
| Marina | 39 → 41 | 74 → 77 | 39 → 40 | 39 → 41 |
| Residential | 28 → 30 | 52 → 55 | 28 → 29 | 28 → 30 |

**1440 by 900: triangles a frame, thousands, base → this branch**

| View | 7:00 AM | 12:30 PM | 5:39 PM (sunset) | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 438 → 467 | 841 → 875 | 438 → 467 | 438 → 467 |
| Village | 743 → 773 | 1318 → 1351 | 743 → 773 | 743 → 773 |
| Walk | 1568 → 1568 | 2210 → 2210 | 1568 → 1568 | 1568 → 1568 |
| Marina | 527 → 556 | 1015 → 1049 | 527 → 556 | 527 → 556 |
| Residential | 613 → 643 | 1099 → 1132 | 613 → 643 | 613 → 643 |

**390 by 844: triangles a frame, thousands, base → this branch**

| View | 7:00 AM | 12:30 PM | 5:39 PM (sunset) | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 438 → 467 | 841 → 875 | 438 → 467 | 438 → 467 |
| Village | 714 → 744 | 1269 → 1303 | 714 → 743 | 714 → 744 |
| Walk | 786 → 786 | 1427 → 1427 | 786 → 786 | 786 → 786 |
| Marina | 518 → 548 | 994 → 1028 | 518 → 547 | 518 → 548 |
| Residential | 531 → 560 | 995 → 1028 | 531 → 560 | 531 → 560 |

**1440 by 900: script time in the frame, ms, base → this branch**

| View | 7:00 AM | 12:30 PM | 5:39 PM (sunset) | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 2.2 → 3.4 | 2.8 → 3.1 | 2.6 → 2.9 | 2.6 → 2.9 |
| Village | 3 → 3.7 | 3 → 3.4 | 3.1 → 4.2 | 3.4 → 3.2 |
| Walk | 3 → 3.4 | 3 → 4.1 | 3.2 → 3.3 | 4 → 3.2 |
| Marina | 2.7 → 4.2 | 2.3 → 4.1 | 2.1 → 2.6 | 2.6 → 2.9 |
| Residential | 2 → 3.7 | 2.1 → 3 | 2.1 → 2.3 | 1.7 → 2.4 |

**390 by 844: script time in the frame, ms, base → this branch**

| View | 7:00 AM | 12:30 PM | 5:39 PM (sunset) | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 2.1 → 3.4 | 2.8 → 3.8 | 2.4 → 3 | 2.4 → 2.5 |
| Village | 3.9 → 4.3 | 3.1 → 4.6 | 2.6 → 3.6 | 3.1 → 3.1 |
| Walk | 2.3 → 2.2 | 4 → 2.8 | 2.3 → 2.4 | 2.1 → 2.3 |
| Marina | 2.1 → 3.2 | 3.5 → 3.3 | 2 → 2.9 | 2.2 → 2.9 |
| Residential | 1.8 → 2.9 | 2.1 → 3.4 | 2 → 2.7 | 1.8 → 2.2 |

**1440 by 900: buffers / textures / programs alive, base → this branch**

| View | 7:00 AM | 12:30 PM | 5:39 PM (sunset) | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 235/13/21 → 245/14/24 | 235/14/27 → 248/15/30 | 235/13/21 → 245/14/24 | 235/13/21 → 245/14/24 |
| Village | 207/11/21 → 217/12/23 | 233/12/27 → 246/13/30 | 207/11/21 → 217/12/23 | 207/11/21 → 217/12/23 |
| Walk | 204/21/36 → 204/21/36 | 229/22/41 → 229/22/41 | 204/21/36 → 204/21/36 | 204/21/36 → 204/21/36 |
| Marina | 147/13/22 → 157/14/24 | 183/14/28 → 196/15/31 | 147/13/22 → 157/14/24 | 147/13/22 → 157/14/24 |
| Residential | 133/13/20 → 143/14/23 | 173/14/27 → 186/15/30 | 133/13/20 → 143/14/23 | 133/13/20 → 143/14/23 |

**390 by 844: buffers / textures / programs alive, base → this branch**

| View | 7:00 AM | 12:30 PM | 5:39 PM (sunset) | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 235/13/21 → 245/14/24 | 235/14/27 → 248/15/30 | 235/13/21 → 245/14/24 | 235/13/21 → 245/14/24 |
| Village | 207/11/21 → 217/12/23 | 233/12/27 → 246/13/30 | 207/11/21 → 217/12/23 | 207/11/21 → 217/12/23 |
| Walk | 202/13/16 → 202/13/16 | 227/14/22 → 227/14/22 | 202/13/16 → 202/13/16 | 202/13/16 → 202/13/16 |
| Marina | 147/13/22 → 157/14/24 | 173/14/28 → 186/15/31 | 147/13/22 → 157/14/24 | 147/13/22 → 157/14/24 |
| Residential | 126/13/20 → 136/14/23 | 166/14/27 → 179/15/30 | 126/13/20 → 136/14/23 | 126/13/20 → 136/14/23 |

**1440 by 900: memory on the card, MB (estimate), base → this branch**

| View | 7:00 AM | 12:30 PM | 5:39 PM (sunset) | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 50.8 → 54.6 | 82.8 → 86.9 | 50.8 → 54.6 | 50.8 → 54.6 |
| Village | 58.4 → 62.2 | 91.7 → 95.8 | 58.4 → 62.2 | 58.4 → 62.2 |
| Walk | 176.9 → 176.9 | 209.4 → 209.4 | 176.9 → 176.9 | 176.9 → 176.9 |
| Marina | 51.1 → 54.8 | 91.4 → 95.5 | 51.1 → 54.8 | 51.1 → 54.8 |
| Residential | 51.5 → 55.3 | 84.7 → 88.8 | 51.5 → 55.3 | 51.5 → 55.3 |

**390 by 844: memory on the card, MB (estimate), base → this branch**

| View | 7:00 AM | 12:30 PM | 5:39 PM (sunset) | 9:00 PM |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 39.7 → 43.5 | 47.7 → 51.8 | 39.7 → 43.5 | 39.7 → 43.5 |
| Village | 47.4 → 51.1 | 56.6 → 60.7 | 47.4 → 51.1 | 47.4 → 51.1 |
| Walk | 42 → 42 | 50.5 → 50.5 | 42 → 42 | 42 → 42 |
| Marina | 40 → 43.8 | 55.4 → 59.5 | 40 → 43.8 | 40 → 43.8 |
| Residential | 38.7 → 42.5 | 47.9 → 52 | 38.7 → 42.5 | 38.7 → 42.5 |

### Every cell that differed by more than 2.5%, with each pass

Base passes, then the branch's. Three passes where there are three figures.

| Size | View | Time | Base | Branch | Change | Passes, base | Passes, branch |
| --- | --- | --- | ---: | ---: | ---: | --- | --- |
| 1440 by 900 | Marina | 12:30 PM | 206 | 231 | +12.1% | 206, 285, 206 | 215, 231, 276 |
| 390 by 844 | Village | 5:39 PM | 178 | 193 | +8.2% | 177, 192, 178 | 267, 193, 175 |
| 390 by 844 | Residential | 5:39 PM | 130 | 140 | +7.9% | 130, 138, 129 | 141, 140, 128 |
| 390 by 844 | Whole island | 7:00 AM | 126 | 135 | +7.4% | 126, 126, 126 | 140, 134, 135 |
| 390 by 844 | Village | 9:00 PM | 187 | 201 | +7.4% | 185, 193, 187 | 232, 201, 180 |
| 390 by 844 | Village | 12:30 PM | 266 | 280 | +5.4% | 266, 274, 265 | 277, 293, 280 |
| 390 by 844 | Residential | 12:30 PM | 186 | 196 | +5.4% | 262, 186, 181 | 225, 192, 196 |
| 390 by 844 | Village | 7:00 AM | 189 | 197 | +4.2% | 307, 189, 173 | 182, 282, 197 |
| 390 by 844 | Walk | 7:00 AM | 164 | 160 | -2.7% | 164 | 160 |
| 1440 by 900 | Marina | 5:39 PM | 151 | 147 | -2.9% | 151 | 147 |
| 390 by 844 | Whole island | 12:30 PM | 182 | 175 | -4.2% | 202, 182, 162 | 170, 177, 175 |
| 1440 by 900 | Whole island | 9:00 PM | 201 | 193 | -4.4% | 208, 201, 189 | 193, 201, 191 |
| 390 by 844 | Marina | 12:30 PM | 167 | 158 | -5.2% | 192, 167, 154 | 161, 158, 158 |
| 1440 by 900 | Village | 5:39 PM | 292 | 272 | -7.0% | 394, 292, 254 | 272, 303, 265 |

Of the 40 cells, 31 are within 5% either way, 7 are slower by more than 5% and 2 are faster by
more than 5%. The median change is +0.65% and the mean +1%.

## A frame while things move

The branch only, kept moving by `atlasflow=1` at the full level, with map life on and off
(`life=0`), one 12 second window each, the order alternating. Measured at `49772ed`.

| View | Size | Time | Frames in 12 s, map life off → on | Script ms a frame, off → on | ms from one frame to the next, off → on | Change |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Whole island | 1440 by 900 | 12:30 PM | 55 → 52 | 1.4 → 1.9 | 219.4 → 232.6 | +6.0% |
| Village | 1440 by 900 | 12:30 PM | none (at rest) → 36 | n/a → 2.5 | n/a → 338.9 | n/a |
| Marina | 1440 by 900 | 12:30 PM | 69 → 66 | 1.4 → 2 | 175.3 → 183.5 | +4.7% |
| Residential | 1440 by 900 | 12:30 PM | 54 → 52 | 1.3 → 1.9 | 225.2 → 230.8 | +2.5% |
| Whole island | 390 by 844 | 12:30 PM | 79 → 69 | 1.5 → 2.1 | 152.6 → 175.2 | +14.8% |
| Village | 390 by 844 | 12:30 PM | none (at rest) → 50 | n/a → 2.5 | n/a → 242.8 | n/a |
| Marina | 390 by 844 | 12:30 PM | 85 → 87 | 1.5 → 1.8 | 142.9 → 138.3 | -3.2% |
| Residential | 390 by 844 | 12:30 PM | 69 → 74 | 1.4 → 1.8 | 176.3 → 162.6 | -7.8% |
| Whole island | 1440 by 900 | 9:00 PM | 57 → 56 | 1.5 → 2 | 213.6 → 217.4 | +1.8% |
| Village | 1440 by 900 | 9:00 PM | none (at rest) → 38 | n/a → 2.5 | n/a → 317.1 | n/a |
| Marina | 1440 by 900 | 9:00 PM | 67 → 65 | 1.5 → 1.9 | 181.8 → 186.4 | +2.5% |
| Residential | 1440 by 900 | 9:00 PM | 62 → 60 | 1.2 → 1.8 | 196.5 → 200.6 | +2.1% |
| Whole island | 390 by 844 | 9:00 PM | 90 → 79 | 1.4 → 1.9 | 134.6 → 153.8 | +14.3% |
| Village | 390 by 844 | 9:00 PM | none (at rest) → 51 | n/a → 2.5 | n/a → 235 | n/a |
| Marina | 390 by 844 | 9:00 PM | 80 → 97 | 1.6 → 1.8 | 151.9 → 124.3 | -18.2% |
| Residential | 390 by 844 | 9:00 PM | 88 → 84 | 1.2 → 1.7 | 137.4 → 144.6 | +5.2% |

In the Village's view there is no water, so with map life off the page asks for no frames at all.
One window each: the marina's and the residential street's figures move both ways by more than
the difference being measured.

## Measured again at `682e467`

After the Village's people and parked cars and the added room for cars. The same method, Monday
December 21, 2026, base and branch alternately, two passes a cell. The whole island at 12:30 PM
at 1440 by 900 was measured six more times because its two passes agreed on a figure the first
measurement did not show.

**One fresh frame, ms: the passes, base then branch**

| Size | View | Time | Base passes | Branch passes | Change |
| --- | --- | --- | --- | --- | ---: |
| 1440 by 900 | Whole island | 12:30 PM | 234, 233, 327, 226, 230, 232, 227, 256 | 254, 257, 328, 280, 233, 236, 246, 235 | +7.8% (medians 232 and 250) |
| 1440 by 900 | Village | 12:30 PM | 407, 387 | 404, 407 | +2.1% |
| 390 by 844 | Whole island | 12:30 PM | 159, 164 | 168, 163 | +2.4% |
| 390 by 844 | Village | 12:30 PM | 264, 258 | 263, 263 | +0.7% |
| 1440 by 900 | Whole island | 9:00 PM | 186, 184 | 188, 185 | +1.0% |
| 1440 by 900 | Village | 9:00 PM | 248, 301 | 255, 257 | -6.6% |
| 390 by 844 | Whole island | 9:00 PM | 123, 128 | 135, 184 | +27.1% |
| 390 by 844 | Village | 9:00 PM | 178, 186 | 185, 185 | +1.5% |

In the eight passes of the first row the branch was the slower of the pair six times, the faster
once and level once. The third pair (327 and 328) is a hitch of the machine that caught both.

**What a frame holds at `682e467`: base → this branch**

| | 12:30 PM | 9:00 PM |
| --- | ---: | ---: |
| Draw calls, whole island | 98 → 101 | 53 → 55 |
| Draw calls, Village | 100 → 103 | 57 → 59 |
| Triangles, whole island | 841,068 → 876,614 (+35,546) | 437,847 → 469,191 (+31,344) |
| Triangles, Village, 1440 by 900 | 1,317,533 → 1,353,079 (+35,546) | 743,361 → 774,705 (+31,344) |
| Buffers / textures / programs, whole island | 235/14/27 → 248/15/30 | 235/13/21 → 245/14/24 |
| Memory on the card, MB, whole island at 1440 by 900 | 82.8 → 87.1 | 50.8 → 54.8 |

The movers' own three draws: the solids, 31,186 triangles in one draw whatever is about; the
shadows, 4,356 triangles in one draw by day and not drawn at night; the lights, two triangles a
light in one draw after dark.

**A frame while things move, at `682e467`**

The branch only, kept moving by `atlasflow=1`, map life off → on, one 12 second window each.

| View | Size | Time | Frames in 12 s, off → on | Script ms a frame, off → on | ms from one frame to the next, off → on | Change |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Whole island | 1440 by 900 | 12:30 PM | 59 → 57 | 1.2 → 1.8 | 206.2 → 214.3 | +3.9% |
| Village | 1440 by 900 | 12:30 PM | none (at rest) → 38 | n/a → 2.1 | n/a → 323.4 | n/a |
| Whole island | 390 by 844 | 12:30 PM | 85 → 79 | 1.2 → 1.7 | 142.3 → 152.1 | +6.9% |
| Village | 390 by 844 | 12:30 PM | none (at rest) → 56 | n/a → 2.0 | n/a → 217.0 | n/a |
| Whole island | 1440 by 900 | 9:00 PM | 65 → 63 | 1.1 → 1.4 | 186.9 → 190.8 | +2.1% |
| Village | 1440 by 900 | 9:00 PM | none (at rest) → 48 | n/a → 2.0 | n/a → 253.9 | n/a |
| Whole island | 390 by 844 | 9:00 PM | 84 → 88 | 1.2 → 1.4 | 144.6 → 137.5 | -4.9% |
| Village | 390 by 844 | 9:00 PM | none (at rest) → 53 | n/a → 2.3 | n/a → 229.8 | n/a |

## Measured again on 2026-12-21, after the busier island

The owner asked for more of everything after seeing the first preview (section 0 of the
README). These are the figures behind that section's tables. Base is still `5d32388`; the
branch is as of `e555a6b`. Same machine, same method: production builds of both served side by
side, `scripts/profile-atlas.mjs --stages still`, the full level (`atlaslevel=0`), Monday
December 21, 2026, the median of ten frames, three passes, the two builds alternating and
changing which goes first from cell to cell.

**One fresh frame, ms, each pass, base then this branch**

| Size | View | Time | Base, passes 1 to 3 | This branch, passes 1 to 3 | Median → median |
| --- | --- | --- | --- | --- | --- |
| 1440 by 900 | Whole island | 12:30 PM | 220.7, 224.5, 218.0 | 231.7, 247.5, 231.7 | 220.7 → 231.7 (+5.0%) |
| 390 by 844 | Whole island | 12:30 PM | 158.1, 160.2, 156.7 | 167.9, 166.8, 170.8 | 158.1 → 167.9 (+6.2%) |
| 1440 by 900 | Village | 12:30 PM | 379.0, 389.5, 382.0 | 372.8, 383.5, 382.1 | 382.0 → 382.1 (0.0%) |
| 1440 by 900 | Whole island | 5:25 PM | 218.6, 229.1, 218.7 | 233.9, 240.1, 227.0 | 218.7 → 233.9 (+7.0%) |
| 390 by 844 | Whole island | 5:25 PM | 155.9, 155.5, 152.9 | 166.8, 163.6, 168.9 | 155.5 → 166.8 (+7.3%) |
| 1440 by 900 | Village | 5:25 PM | 353.3, 355.3, 355.1 | 365.0, 370.8, 356.9 | 355.1 → 365.0 (+2.8%) |

In all twelve whole-island passes the branch was the slower of the pair, by 7 to 23 ms. In the
six Village passes it was the faster twice, level once and the slower three times.

**From the address to a picture at rest, ms, median of the three passes, base → this branch**

| Size | View | 12:30 PM | 5:25 PM |
| --- | --- | ---: | ---: |
| 1440 by 900 | Whole island | 2,233 → 2,648 | 2,079 → 2,798 |
| 390 by 844 | Whole island | 1,878 → 2,420 | 1,852 → 2,571 |
| 1440 by 900 | Village | 2,875 → 3,762 | 2,817 → 3,832 |

The first frame arrives no later (1,405 to 2,043 ms on the branch against 1,460 to 2,293 on the
base). The picture takes 0.4 to 1.0 seconds longer to stop changing, because what moves fades in
over a few frames after the first. The first version showed the same difference (for the whole
island at 1440 by 900 at 12:30 PM, 2,246 → 3,026 and 2,588 → 3,034 on 2026-12-20), so this is
not new with the update. It is a slow machine's figure: each of those frames takes 0.2 to 0.4
seconds here.

**What a frame holds, base → this branch**

| | 12:30 PM | 5:25 PM |
| --- | ---: | ---: |
| Draw calls, whole island | 98 → 101 | 98 → 101 |
| Draw calls, Village | 100 → 103 | 100 → 103 |
| Triangles, whole island | 841,068 → 896,714 (+55,646) | 841,068 → 896,708 (+55,640) |
| Triangles, Village, 1440 by 900 | 1,317,533 → 1,373,179 (+55,646) | 1,313,742 → 1,369,382 (+55,640) |
| Buffers / textures / programs, whole island | 235/14/27 → 248/15/30 | |
| Memory on the card, MB, whole island at 1440 by 900 | 82.8 → 89.5 | |
| Script in a fresh frame, ms, whole island at 1440 by 900 | 2.1 → 2.8 | 2.2 → 3.3 |

The movers' own three draws now: the solids, 46,524 triangles in one draw whatever is about
(714 slots where there were 328); the shadows, 758 boxes or 9,096 triangles in one draw by day
and not drawn at night; the lights, two triangles a light for up to 960 lights in one draw. The
26 and 20 triangles left over in the table are that third draw: 13 lights lit at 12:30 PM and 10
at 5:25 PM.

**A frame while things move, on 2026-12-21**

The branch only, the whole island, kept moving by `atlasflow=1`, map life off → on, one 12
second window each.

| Size | Time | ms from one frame to the next, off → on | Change | Script ms a frame, off → on |
| --- | --- | ---: | ---: | ---: |
| 1440 by 900 | 12:30 PM | 199.7 → 204.8 | +2.6% | 0.9 → 1.4 |
| 390 by 844 | 12:30 PM | 132.4 → 146.1 | +10.3% | 0.7 → 1.2 |
| 1440 by 900 | 5:25 PM | 196.2 → 210.7 | +7.4% | 0.9 → 1.7 |
| 390 by 844 | 5:25 PM | 133.7 → 149.6 | +11.9% | 0.8 → 1.5 |

The Village, the marina and the residential view were not measured again while moving. One
window a cell is thin: on 2026-12-20 the same kind of window gave -4.9% in one cell and +6.9% in
its neighbour.

**How many there are, Monday December 21, 2026, from the timetables and not from the screen**

Cars on the move, the mean of each hour from midnight: 10, 12, 11, 10, 11, 40, 109, 125, 93,
97, 102, 98, 96, 103, 102, 128, 173, 239, 136, 83, 34, 10, 10, 10. Ten-minute means: 91 at
12:30 PM (23 before the update), 263 at 5:30 PM (57), 16 at 3 AM (2), 65 at 8 PM.
