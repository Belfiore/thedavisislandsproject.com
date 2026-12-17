# Outline check, 2026

Every building outline in `data/scene/buildings-2026.json` was checked against two independent sources. Nothing was moved as a result: the outlines stay as their sources give them, and each one that is off carries a flag in the data.

## How it was checked

**Against the lidar (the measurement).** `scripts/scene/lidar.py` finds the roof edge in the 2025 USGS lidar along every wall that faces open ground and compares it with the outline. A building drawn in the wrong place shows opposite errors on opposite walls; eaves and canopies show the same error all round. The two are separated by least squares, so an overhang is not counted as an error. The result is `check.shift` (how far the roof lies from the outline, along and across the street) and `check.off` (its length) on each building.

**Against the aerial (the cross-check).** `scripts/scene/check.py aerial` lays every outline over the federal NAIP orthoimage served by The National Map (USGS and USDA, public domain), resampled to 0.3 m. Outlines more than 1 m off in the lidar are drawn red, the rest yellow. The pictures stay on this computer, in `.local/scene/check/` (`aerial-outlines.png`, `aerial-village-north.png`, `aerial-village-south.png`); no raster is committed. The aerial cannot settle one metre by itself: its pixels are a third of a metre at best and a 5 m roof leans up to a metre away from the point below the camera. It was read by eye for gross errors: an outline on the wrong lot, a missing building, a building that is gone.

## Result

- 161 of 247 outlines could be checked against the lidar. The median distance from the roof edge is 0.50 m and nine in ten are within 0.97 m.
- **13 outlines are off by more than 1 m.** Two are Village buildings.
- In the aerial, the two crops over the Village were read by eye, outline by outline: every Village outline sits on its roof and none lies on the wrong lot. The picture of the whole area was not read building by building, and the eight outlines with no standing building in the lidar (listed under `removed` in the data) were not each looked up in it.
- The County's 2026 aerial was not used: its server answers this computer with a placeholder picture, and that was left alone.

Directions are in the street's frame: south is along the boulevard toward Chippewa, east is toward the odd-numbered side.

| Building | Where | Off (m) | The roof lies | Outline covered by roof |
|---|---|---|---|---|
| `city-98622` | a block away | 1.51 | 1.05 m north and 1.08 m east | 80 % |
| `bld-0023` | 212 East Davis | 1.46 | 0.85 m south and 1.19 m west | 87 % |
| `city-440617` | a block away | 1.36 | 1.20 m south and 0.64 m east | 95 % |
| `city-695509` | a block away | 1.29 | 0.76 m south and 1.04 m west | 94 % |
| `bld-0005` | 238 East Davis | 1.28 | 0.82 m north and 0.98 m west | 81 % |
| `city-144994` | next to the boulevard | 1.25 | 1.25 m south | 68 % |
| `city-27376` | a block away | 1.23 | 1.15 m south and 0.44 m west | 94 % |
| `city-695512` | a block away | 1.08 | 0.84 m south and 0.68 m west | 81 % |
| `city-398531` | a block away | 1.06 | 1.06 m south | 91 % |
| `city-42133` | a block away | 1.06 | 1.03 m south | 87 % |
| `city-160816` | a block away | 1.04 | 1.02 m north | 93 % |
| `city-340360` | a block away | 1.04 | 1.03 m south | 68 % |
| `city-351374` | next to the boulevard | 1.02 | 0.85 m south and 0.56 m east | 88 % |

The two Village buildings:

- **212 East Davis (`bld-0023`), 1.46 m.** The roof lies 0.85 m south and 1.19 m west of the research outline.
- **238 East Davis, Bay Isle (`bld-0005`), 1.28 m.** The roof lies 0.82 m north and 0.98 m west of the research outline, and the lidar shows about 70 square metres of roof beyond it, which the aerial shows too on the west side.

Both are reported to the research director in `RESEARCH_FEEDBACK.md`. The scene draws them on the research outline until that file changes.

## What the check does not cover

- 86 outlines could not be checked: too few walls face open ground, or trees hide the roof edge.
- The outlines traced from the lidar itself (10 buildings) agree with the lidar by construction. The aerial is their only independent check, and each is marked "interpreted".
- A constant offset of 0.66 m between the lidar's frame and the City's was removed before the comparison (see DECISIONS.md). An error common to every City outline would not show here.
