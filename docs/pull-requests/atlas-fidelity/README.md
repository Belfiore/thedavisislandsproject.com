# The atlas: a step up in fidelity, inside a measured budget

Branch `fable/atlas-fidelity`, from `main` at `55479ce`. Not merged and not deployed. The plan it
followed, with the inventory and the baseline, is `docs/atlas-fidelity-plan.md`. The time of day
is a second pull request stacked on this one (`fable/atlas-time-of-day`); here the new light rig
is fed the one fixed sun the atlas always had.

**Where the numbers come from.** This machine has no graphics card. Every figure below is Chrome
drawing WebGL on the processor with SwiftShader (`SOFTWARE_GL=1`), on production builds of the
base commit and of this branch, served side by side and measured back to back. Frame times are
software-rendering times, several times what a card takes. What carries over is the comparison
between the two builds, and the counts (draw calls, triangles, shader programs, textures, script
size), which are the same on any machine. **Nothing here was measured on a real GPU**, and the
steps for doing so are at the end.

## What changed on the screen

- **Trees.** A crown near the eye is a trunk, limbs and rounded hearts under a shell of leaf
  cards, where it was a faceted ball: 362 triangles an oak where it was 1,048. Each leans its own
  way and its outline swells in lobes about the measured radius. The surveyed street trees and
  the planted ones are now one drawing. The one palm the City names as a Canary Island date palm
  (`tre-6240`) has its own form at its lidar height and crown; it had been a cabbage palm scaled
  to three times its size.
- **220 East's patio cover** is one dark sloped awning off the wall, with no posts. It was a flat
  dark roof on thin posts that no source records. Every other Village front was read against its
  survey rows (`fronts-audit.md`): 218 gained the valance its sign is on, 304's frames follow the
  survey, and two fronts where the record disagrees with itself were left alone.
- **Surfaces.** Walls, roofs and paving carry a fine grain, broad faint patches, courses down a
  pitched roof and a little shade toward the foot of a wall. Glass mirrors the sky.
- **Shade where things meet.** The band at a building's foot falls fast in the first half metre,
  walls darken toward the ground, and the sun's shadow is softer at its edge and steadier while
  the map moves.
- **Sign lettering** is kept as a distance from each letter's edge, so it is sharp at any size
  and no longer stands in a grey blur.
- **Boats** are lofted hulls with a sheer, a boot stripe, tapered cabins and round masts, where
  they were boxes. Trailers stand on the ground (they floated 0.42 of a hull's length above it).
- **Light.** Every light value comes from one function of the sun (`src/atlas/light.ts`).
  Highlights are eased by a shoulder of the atlas's own that leaves every survey colour where it
  was (mean colour difference 0.00, worst 0.03, against 3.6 to 4.5 for the standard curves).
- **Hitches.** The tenth of a second a drag stood still when the Village or a new square of roofs
  first came into view is paid while the page is idle.

The whole-island view and every past year look as they did. The 1952 view was compared with the
base build pixel for pixel and nothing changed.

## The budget

Six bookmarks (`scripts/atlas-bookmarks.mjs`), each at 1440 by 900 and 390 by 844. "As shipped"
is what a machine with no card gets: both builds start at their lowest level of the picture. "Full"
holds both at their highest level (the base build with its fallbacks held off by
`base-full.patch`, this branch with `?atlaslevel=0`), which is the nearest this machine comes to
what a card draws. The base and the branch were measured one after the other at each bookmark, so
drift in the machine falls on both. The JSON is in `measurements/`.

**As shipped to a machine with no card, 1440 by 900** (base, then branch)

| View | Frame, ms | Pan frame, ms | Pan: longest script, ms | First frame, ms | Draw calls | Triangles | Programs | Textures | Card memory, MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Whole island | 220 → 209 (-5%) | 191 → 176 (-8%) | 5 → 4 | 1,480 → 1,527 (+3%) | 98 → 98 | 874k → 841k | 16 → 26 | 9 → 13 | 76 → 58 |
| Village close-up | 355 → 203 (-43%) | 345 → 201 (-42%) | 40 → 32 | 1,928 → 1,947 (+1%) | 82 → 81 | 1,384k → 1,057k | 19 → 25 | 12 → 11 | 113 → 65 |
| Walk on East Davis | 375 → 161 (-57%) | 385 → 185 (-52%) | 40 → 46 | 1,928 → 1,947 (+1%) | 87 → 69 | 2,960k → 936k | 18 → 19 | 12 → 12 | 111 → 61 |
| Marina | 174 → 149 (-14%) | 143 → 144 (0%) | 96 → 30 | 2,246 → 1,986 (-12%) | 48 → 48 | 855k → 878k | 16 → 26 | 9 → 13 | 75 → 59 |
| Residential street | 233 → 157 (-32%) | 243 → 177 (-27%) | 96 → 29 | 1,942 → 1,462 (-25%) | 45 → 45 | 877k → 904k | 15 → 26 | 9 → 13 | 77 → 60 |
| The island in 1952 | 117 → 111 (-5%) | 101 → 90 (-11%) | 8 → 29 | 1,256 → 1,291 (+3%) | 13 → 13 | 34k → 34k | 6 → 6 | 11 → 11 | 65 → 41 |

**As shipped to a machine with no card, 390 by 844** (base, then branch)

| View | Frame, ms | Pan frame, ms | Pan: longest script, ms | First frame, ms | Draw calls | Triangles | Programs | Textures | Card memory, MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Whole island | 152 → 105 (-31%) | 136 → 71 (-48%) | 4 → 26 | 1,568 → 1,613 (+3%) | 98 → 98 | 874k → 841k | 16 → 26 | 9 → 13 | 41 → 36 |
| Village close-up | 243 → 114 (-53%) | 236 → 78 (-67%) | 4 → 8 | 1,807 → 1,759 (-3%) | 82 → 81 | 1,384k → 1,057k | 19 → 25 | 12 → 11 | 78 → 43 |
| Walk on East Davis | 273 → 95 (-65%) | 259 → 86 (-67%) | 18 → 18 | 1,788 → 1,905 (+7%) | 87 → 69 | 2,960k → 936k | 18 → 19 | 12 → 12 | 73 → 37 |
| Marina | 128 → 83 (-35%) | 101 → 58 (-42%) | 18 → 15 | 1,814 → 1,763 (-3%) | 47 → 47 | 849k → 872k | 16 → 26 | 9 → 13 | 40 → 36 |
| Residential street | 154 → 82 (-47%) | 149 → 59 (-60%) | 34 → 29 | 1,387 → 1,336 (-4%) | 43 → 43 | 855k → 832k | 15 → 26 | 9 → 13 | 41 → 36 |
| The island in 1952 | 58 → 35 (-40%) | 54 → 35 (-36%) | 4 → 17 | 1,205 → 1,189 (-1%) | 13 → 13 | 34k → 34k | 6 → 6 | 11 → 11 | 30 → 23 |

**Held at the full level, 1440 by 900** (base, then branch)

| View | Frame, ms | Pan frame, ms | Pan: longest script, ms | First frame, ms | Draw calls | Triangles | Programs | Textures | Card memory, MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Whole island | 214 → 220 (+3%) | 187 → 164 (-12%) | 29 → 23 | 1,671 → 1,930 (+15%) | 98 → 98 | 874k → 841k | 16 → 26 | 9 → 14 | 76 → 82 |
| Village close-up | 447 → 370 (-17%) | 423 → 269 (-36%) | 103 → 64 | 2,113 → 2,126 (+1%) | 98 → 97 | 2,192k → 1,310k | 19 → 26 | 12 → 12 | 113 → 90 |
| Walk on East Davis | 837 → 761 (-9%) | 869 → 756 (-13%) | 36 → 37 | 1,933 → 1,936 (0%) | 140 → 137 | 4,457k → 2,205k | 38 → 42 | 20 → 22 | 232 → 209 |
| Marina | 197 → 184 (-7%) | 171 → 144 (-16%) | 101 → 31 | 2,058 → 1,930 (-6%) | 62 → 62 | 1,063k → 940k | 16 → 27 | 9 → 14 | 75 → 84 |
| Residential street | 296 → 247 (-16%) | 293 → 187 (-36%) | 67 → 66 | 2,143 → 1,832 (-15%) | 55 → 55 | 1,364k → 1,106k | 15 → 27 | 9 → 14 | 77 → 85 |
| The island in 1952 | 126 → 106 (-16%) | 104 → 95 (-8%) | 28 → 33 | 1,213 → 1,231 (+1%) | 12 → 13 | 34k → 34k | 6 → 6 | 11 → 11 | 65 → 65 |

**Held at the full level, 390 by 844** (base, then branch)

| View | Frame, ms | Pan frame, ms | Pan: longest script, ms | First frame, ms | Draw calls | Triangles | Programs | Textures | Card memory, MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Whole island | 146 → 156 (+7%) | 132 → 113 (-14%) | 23 → 25 | 1,370 → 1,608 (+17%) | 98 → 98 | 874k → 841k | 16 → 26 | 9 → 14 | 41 → 47 |
| Village close-up | 315 → 234 (-26%) | 300 → 179 (-41%) | 21 → 16 | 1,997 → 2,046 (+2%) | 98 → 97 | 2,022k → 1,261k | 19 → 26 | 12 → 12 | 78 → 55 |
| Walk on East Davis | 269 → 196 (-27%) | 259 → 186 (-28%) | 17 → 23 | 1,895 → 1,935 (+2%) | 87 → 85 | 2,960k → 1,423k | 18 → 21 | 12 → 14 | 73 → 50 |
| Marina | 150 → 136 (-9%) | 118 → 93 (-21%) | 23 → 19 | 1,816 → 1,749 (-4%) | 61 → 61 | 1,011k → 920k | 16 → 27 | 9 → 14 | 40 → 48 |
| Residential street | 197 → 155 (-21%) | 192 → 127 (-34%) | 34 → 43 | 1,377 → 1,424 (+3%) | 53 → 53 | 1,264k → 1,002k | 15 → 27 | 9 → 14 | 41 → 49 |
| The island in 1952 | 64 → 56 (-12%) | 55 → 51 (-7%) | 10 → 4 | 1,187 → 1,216 (+2%) | 12 → 13 | 34k → 34k | 6 → 6 | 11 → 11 | 30 → 30 |

Every measure at every bookmark, with the percentages, is in `measurements/tables.md`. Script sent
for `/explore`: 1,104,347 bytes gzipped on the base, 1,115,554 on the branch (+1.0%); the scene's own
chunks 158,492 and 161,242 (+1.7%).

The first-frame column was taken before the last change to the first picture (below), which can
only shorten it.

### Against the rules of the budget

1. **Frame time on the card: no worse at any bookmark.** As shipped it is 5 to 65% shorter
   everywhere. At the full level it is 7 to 27% shorter at five bookmarks. The whole island at
   the full level read +3% (1440 by 900) and +7% (390 by 844) in the run above, on five frames for
   the base. Measured again three times, base and branch alternately: 221 against 215 ms and 154
   against 149 ms (medians of three medians). It is the same within the noise of this machine.
2. **Longest script during the pan: shorter where it was long, and longer in several places where
   it was short.** The hitches the plan set out to remove are gone or halved: the marina 96 to 30 ms
   and 101 to 31, the residential street 96 to 29, the Village 103 to 64 at the full level.
   Against that, the whole island at 390 by 844 went from 4 to 26 ms as shipped, the 1952 view
   from 8 to 29 at 1440 by 900 as shipped, the residential street at 390 by 844 from 34 to 43 at
   the full level and the walk from 40 to 46, with smaller rises on a few other lines of
   `measurements/tables.md`. All are under the 50 ms a browser counts as a long task. The first is
   the street being made ready while idle and the garbage collection after it; the others I
   cannot tell from noise in single maxima. Read strictly, "no worse than base" is not met on
   those lines, and they are listed under what got worse.
3. **Draw calls: never higher,** except the 1952 view at the full level, 13 against 12. The base
   build itself reads 13 there as shipped and in the baseline of step 0, so this is the base's
   own variation between runs, not an added draw. The date palm's draw is inside what the trees
   gave back (Village 98 to 97, walk 140 to 137).
4. **No new full-screen pass,** on phones or anywhere else.
5. **First frame.** As shipped: within noise at every bookmark (-25% to +7%); the whole island,
   measured four more times alternately, 1,753 ms on the base against 1,571 on the branch
   (medians). At the full level the whole island was later, +15% and +17% in the run above, and
   that was real: three more alternations gave +13% and +18%. Two changes followed. The grain was
   moved out of the first picture (+5% and +10% over four alternations), and then every patched
   material was drawn by the renderer's own shader for the first picture, so that no program of
   the atlas's own is compiled in front of it. After that, over four alternations: 1,824 against
   1,800 ms at 1440 by 900 and 1,514 against 1,550 at 390 by 844 (+2%), which is inside the
   spread of the base's own four readings (1,430 to 1,658). The surfaces appear in the second
   frame, as the leaves do.

Not budget lines, but counted: shader programs rise by up to 12 a view (16 to 26 at the whole
island, 38 to 42 on the walk at the full level, unchanged at 6 in 1952), because surfaces, leaves
and lettering each have a shader of their own; all but the renderer's own are compiled after the
first picture or while idle. Textures rise by up to five small ones (the grain, the leaf sheet,
the lettering field). Card memory falls by 4 to 50 MB as shipped. At the full level it falls by 23 MB at the Village and on the walk and rises by 6 to 9 MB
at the whole island, the marina and the residential street, where the Village street is now made
ready ahead of need and held.

## What each thing cost, as measured

All on the processor, at the full level, 1440 by 900, in the session that built each one. They
are single readings of a noisy machine and are here for their size, not their last digit.

| Thing | Measured | Kept? |
| --- | --- | --- |
| Water drawn last, and not where none shows | Not measured on its own. In the plan, the 1952 view (34,125 triangles) took 125 ms, nearly all of it water, and every close view paid for water under its buildings | kept: a saving |
| Plain stand-ins for crowns in the shadow pass, and the shadow map kept while the map moves | Pan, median frame: Village 397 to 288 ms, residential 249 to 181, marina 165 to 149, whole island 190 to 163; the shadow pass is drawn in about a third of the frames it was | kept: a saving |
| Surface grain, read trilinear with anisotropy 4 | Whole island 233 to 274 ms, Village 384 to 491, residential 242 to 318 | cut |
| Surface grain, read from the nearest size of the tile | 238, 428 and 270 ms at the same three views | kept |
| Leaf crowns, one shell of cards | 362 triangles an oak for 1,048; the Village draws 1.3 million triangles for 2.2 million | kept: a saving in triangles |
| A second, inner shell of cards | with it the leaves cost 116 ms of the Village frame | cut |
| A shape and wind for the far tree | 16 ms of a 233 ms whole-island frame | cut |
| Crowns and corner shading in the first picture | first picture 160 to 400 ms later at the Village and on the walk | moved to the second frame |
| Surfaces in the first picture | first picture of the whole island 200 to 240 ms later at the full level | moved to the second frame |
| Street made ready while idle | Pan, longest script: Village 107 to about 50 ms, marina 103 to 35 to 55, residential 74 to about 30; whole island 3 to about 20 (worse, and under the 50 ms a browser counts as long) | kept |
| Lettering as a distance field | Card textures at the Village 63.6 to 36.1 MB, on the walk 99.5 to 73.2 MB; one draw, one shader, as before | kept: a saving |
| Canary Island date palm | one more draw call in the picture and one in the shadow, in the Village views only | kept, inside the draw calls the trees gave back |
| Lofted boats | fleet 52,848 triangles near and 12,064 from afar, where it was 30,270 at every distance; same draw calls | kept |

## Cut, or not built, and why

- **A kept picture of the still scene** (draw only the water and what moves). Not built. The
  atlas already draws a frame only when something changes, and moves the water only on a machine
  whose last two frames took under 50 ms each. This machine never reaches that, so the saving
  could not be measured here. It needs a graphics card.
- **Sky visibility baked into the model's corners.** A building here is a few flat faces, so a
  figure carried at corners shades whole walls evenly and puts nothing in the corner. The contact
  shade comes from the band at the foot, the shader's shade toward the ground and the sun's own
  shadow.
- **Corner shading (GTAO) in the map view.** It is one more picture of the whole scene every
  frame. It stays on the walk, where it was. No new full-screen pass was added anywhere.
- **Lettering in several channels (MSDF).** That needs the typeface's outlines; the atlas letters
  its signs with the reader's own Arial through the canvas. One channel is made from that same
  drawing. Corners round off below about a texel.
- **Several crown shapes, a middle tree form, Spanish moss, other species.** Each shape is a draw
  call for each kind of tree in each of three sets of greenery, and only one species beyond "live
  oak, probably" is on record with a measured size (the date palm, which is drawn).
- **Boats that rock.** A slow bob and roll needs a shader of its own before the first picture.
- **Glass set back in a reveal, scalloped valances, pergolas, louvred canopies.** No front is
  recorded with one that is not already drawn, and cutting a reveal round every opening moves
  every sign lettered on glass.
- **Wheel paths, oil lines, patched asphalt, worn paint, rounded kerbs, manholes.** Each is a
  claim about a place that no survey in the repository makes.
- **Roof coverings and colour from the air.** No source says what any roof is covered with, and
  no public-domain photograph from the air is in the repository. No roof is drawn as tile.
- **Roof plant from the lidar's bumps, and lidar crowns beyond the Village.** The lidar summary in
  the repository covers the Village only, and the tiles cannot be fetched from this machine.
- **Merging by material, `BatchedMesh`, compressed textures, geometry built ahead.** Measured at
  the start, the frame went on trees, the shadow pass and unseen water, not on the number of
  things drawn. A view draws 55 to 140 things, selection already survives merging, and the
  scene's own textures are smaller than a decoder.

## What is record and what is dressing

| Thing | Standing |
| --- | --- |
| Building outlines, heights, roof shapes | Record: the City's outlines and the lidar, unchanged. |
| A surveyed tree's place, crown width and height | Record: the Village street survey and the lidar, unchanged. The date palm's species is the City inventory's. |
| How a crown is drawn: hearts, leaf cards, lean, lobes, greens, the number of a palm's leaves | Dressing. The measured radius stays the mean of the lobed outline (`tests/leaves.test.ts`). |
| Planted trees, shrubs and hedges away from the survey | Dressing, placed by rule, as before. |
| Village fronts: colours, awnings, signs, frames | Record: the survey rows and dated views, audited in `fronts-audit.md`. 220 East's cover is the plainest form its two sources allow. |
| Grain, patches, courses, shade at a wall's foot, the band on the ground, glass mirroring the sky | Screen effects. They say nothing of what a surface is made of; a wall's colour averaged over the wall is the colour that was read (`tests/surface.test.ts`). |
| Roof tones, window rows on larger blocks, boxes on flat roofs | Dressing chosen from the building's id, as before, labelled "Illustrative" on the part. |
| Boats, their kinds, places and paint | Dressing, as before. No boat is a record. |
| Lettering | Record: the words, colour and size of a sign that was read, shown only in the years its business was seen. The way it is drawn changed, not what it says. |
| Past years | Untouched. Past lots stay flat lots, and no current geometry is backdated. |

The About page's "Reading the map" already says which things are illustrative; nothing in this
pull request adds a kind of dressing it does not cover. The split is written up in `DECISIONS.md`
from "The light is worked out from a sun" to "Boats are lofted, and still record nothing".

## Pictures

In this folder, at both sizes, drawn at the full level on this machine: `before-*` and `after-*`
for the six bookmarks, and close-ups `before-close-*` and `after-close-*` of 220 East, roofs,
trees, the marina and the road with its parking.

Looked at, every one. What is better: tree crowns in every map view; 220 East; boats; pitched
roofs and walls; shade at the foot of buildings; lettering close to.

What is not better, or is worse:

- **On the walk, crowns overhead read as long brush strokes.** The leaf cards are cut for the
  map's height. From under a crown they are seen edge on and streak. The base build's faceted
  balls were plainer and did not streak.
- **The smallest signs across the street are a little lighter.** The old blur gave small letters a
  dark surround that read as heavier type.
- **Flat roofs and the road surface are close to unchanged.** They carry the grain and patches and
  nothing else, for the reasons under "Cut".
- **The pan has a longer piece of script in a few views where it had almost none:** the whole
  island on a phone 4 to 26 ms, the 1952 view 8 to 29, when the street is made ready while idle
  and the memory it used is collected. Under 50 ms, and worse than it was.
- **Card memory at the full level is 6 to 9 MB higher away from the Village,** because the
  Village street is made ready ahead of need and held.
- **The surfaces arrive one frame after the first picture,** as the leaves do: a reader on a fast
  machine may see the grain appear.
- **A shadow's edge is a little softer while the map is moving.**
- **The whole-island view and the past years are unchanged,** by intent: from that height a tree
  is a few pixels, and past years are not this pull request's to change.

## Checks

Run on this machine, 2026-12-20, software rendering.

- `npm run typecheck`: clean.
- `npm test`: 356 of 356.
- `npm run build`: succeeds.
- `npm run test:e2e` with `CHROME_CHANNEL=chrome SOFTWARE_GL=1`: 146 of 147 passed on the build
  before the last two commits. The one failure was
  `storm-theatre.spec.ts:293` ("both storms play through lightning on one loop, keep their context
  and do not grow"): `expect(second.geometries).toBeLessThanOrEqual(first.geometries)`, expected
  at most 93, received 101. **It was this branch's doing**, not the base's: run alone on a quiet
  machine the base passes and the branch failed. Two causes, both fixed. The island's roofs had
  been changed to build one square a call, and the storm replay asks once for a view, so its roofs
  arrived a square at a time across the tour (`detail(..., all)` in `street/mesh.ts` now builds
  every square a view wants for a scene that asks once). And a form of tree with no tree to draw
  was no longer sent to the card until it had one, so the count of what the card held crept up
  on the second tour (`steady()` in `flora.ts`, which the storm replay now calls). After the fix
  that test passes alone, and so does the kept-picture test.
- The full suite was run again on the final commit as part of the time-of-day branch, which
  contains this one: see that pull request.
- The kept picture (`tests/browser/golden/village-light.png`) was drawn again on purpose, because
  the trees, the shade and 220 East changed. Old against new: the mean colour of the picture moved
  by at most 1.03 of 255 in any channel, and over the 84% of pixels that changed little the mean
  change is under 0.3. The light did not shift.

## Needed from the owner

Photographs and facts, each tied to a row of `fronts-audit.md`:

1. **220 East's patio cover**: square to the front from across the boulevard, along its edge from
   the north end, and from under it. Cloth or solid, flat or pitched, how far it reaches, whether
   it stands on posts, and whether it is the 2011 awning or a later one.
2. **The December 2025 panorama `bqm5643n5oC3E-0PfZeung`**, indexed but read only for a lamp
   post: it shows the 220 patio from about 23 m.
3. **211 to 213**: is there a flat metal canopy on posts, or none? The look and the survey
   disagree from the same view.
4. **215 A to C**: does the red awning run across all three units?
5. **232**: the four arched-top windows and the centre door, square on.
6. **302** right end, **304 E** doors, **311** corner entry, **337** ramp: one photograph each.
7. **202 Bank OZK**: the window frame colour.

Data:

- **The lidar for the whole island**, staged and reviewed as the Village's was: tree crowns and
  what stands on flat roofs beyond the Village.
- **A public-domain photograph from the air**, if roofs are to take a colour from one.
- **The City's kerb lines**, if corners are to be rounder than the lidar's 2 m readings make them.
- **A reading on a graphics card**, below.

## Measuring on a graphics card

```bash
npm run build && npm run start
```

```bash
node scripts/profile-atlas.mjs --url http://127.0.0.1:3000 --out /tmp/atlas --label card
```

```bash
node scripts/atlas-table.mjs docs/pull-requests/atlas-fidelity/measurements/base-full.json /tmp/atlas/card/results.json
```

Leave `SOFTWARE_GL` unset so Chrome uses the card. The same script against a build of `55479ce`
gives the base. `?atlaslevel=0` to `3` holds one level of the picture; without it the governor
chooses. The kept picture of the still scene is the first thing worth trying there.
