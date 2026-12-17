# East Davis scene: Codex and Claude versions compared

Written 2026-12-17. Present-day (2026) street only.

## What was compared

- **Codex**: local branch `codex/east-davis` at `0916514`. Its `.blend` and seven renders are kept in `.local/east-davis/previous/` (not in Git).
- **Claude**: `claude/platform-pass` at `433ab40`, before the merge.

Both models were exported and rendered through the same Blender script from the same 23 cameras, one or more square-on view per building. The comparison sheets are in `.local/east-davis/compare/` (`buildings-1..6.jpg` and `seven-views-1..2.jpg`).

## The merge

`codex/east-davis` was merged into `claude/platform-pass` on 2026-12-16 as `3d60da0`. Codex's two commits changed 19 files. All 19 were already on this branch byte for byte (snapshot `6e893fd`), and 15 of them had since been developed further, so the merge keeps this branch's tree and records Codex's history as an ancestor. Nothing was lost from either branch, `main` was not touched and nothing was pushed.

## Building by building

Four buildings are Codex's hand-built models and were already the base on this branch: Bank OZK, Little Palm (205), Bay Isle (238) and Kiki's (340). For the other fourteen, Codex drew a generic shop row or a blank wall with estimated sizes.

| Address | Better before the merge | Why | In the merged scene |
| --- | --- | --- | --- |
| 201 | Claude | Codex: generic row on a tall blank block. Claude: two measured volumes with pilasters. | Claude |
| 202 Bank OZK | Same model | Codex's arcade and tower in both. Claude's is fitted to the City outline and lidar height. | Codex's model, measured size |
| 205–209 | Mixed | Codex's fronts were continuous. Claude had the dark 209 front but a 1.1 m slot at a City-outline notch. | Codex's 205 model, Claude's 209, slot closed |
| 210 | Claude | Green canopy on posts. Codex had a generic awning. | Claude |
| 211 | About equal | Both plain. Claude has the flat canopy on posts. | Claude |
| 212–216 | About equal | Codex had the café table. | Claude, table restored |
| 215–217 | Claude | Three unit bays in brick with a red awning. Codex had two tan bays. | Claude |
| 218–220 | About equal | Same composition. | Claude |
| 219–245 | Claude | 14 bays from the unit list. Codex had 11 equal bays. | Claude, table restored |
| 230 | Claude | The April 2022 view shows a timber screen and a blue awning. Codex drew three upper windows. | Claude, screen drawn as slats |
| 232 | Claude | Mansard, gable and two doors. Codex had a flat generic front. | Claude |
| 234–236 | Codex | Upper awnings, a visible sign and tables. Claude's sign was hidden behind the shop wall. | Codex's composition on the measured front |
| 238 Bay Isle | Mixed | Codex's model in both. Claude adds the court faces. Codex's camera was better. | Codex's model and framing, Claude's court |
| 302 | Claude | Gable with five arched windows. Codex had a generic row. | Claude |
| 304 | Claude | Five suites with porticos. Codex had three bays. | Claude |
| 311 | Claude | Storefront. Codex had a blank wall with three stripes. | Claude |
| 337 | Claude | Tile roofs and an arcade. Codex had blank walls. | Claude |
| 340 Kiki's | Codex, slightly | Codex's model in both. Codex had the number and an A-board. | Codex's model, number restored |

## Across the street

| Part | Better before the merge | In the merged scene |
| --- | --- | --- |
| Shared walls | Codex (continuous, hand-entered). Claude had the City-outline gaps. | Walls set on the parcel line, marked as interpreted |
| Trees | Codex (fuller oak canopies) | Codex's density |
| Parapets and copings | Codex | Restored, inside the surveyed heights |
| Café tables | Codex | Restored |
| Heights | Claude (2025 lidar). Codex's were estimates, 0.5 to 1.4 m taller. | Lidar |
| Widths and positions | Claude (City outlines). Codex's were hand-entered. | City outlines |
| Dated looks, sign rule, provenance | Claude only | Kept |
| Blender pipeline | Same script. Claude adds numbered cameras and provenance on each collection. | Claude |
| Web scene `/village` | Same geometry as Blender in both | Merged model |
| Tests | Codex 0 for the street. Claude 45. | 48 after the merge |

## Left out on purpose

- Codex's "ICE CREAM" A-board at Kiki's and its "PLUM TREE" sign had no dated sighting in research when the merge was made. The 2026 street survey has since recorded a Plum Tree awning (sgn-6221).
- Codex's taller estimated heights. The lidar values are kept.
