# The atlas: fidelity plan · December 20, 2026

Branch `fable/atlas-fidelity`, from main at `55479ce`. This is Step 0 of the fidelity brief: what
is there now, what it costs, what causes the hitches, and the order of the work. Written before
any drawing code was changed. The figures are in `docs/pull-requests/atlas-fidelity/measurements/`
and the pictures beside them.

## What was found first

- **Map life has not landed.** Main is `55479ce`. All 50 pull requests are closed, none is about
  it, no branch is ahead of main, and a search of the code for it finds nothing. There are no
  cars, people or boats under way to drive. So Parts A, B and C are done in full, and of Part D the
  clock, the control, the light and the night. The daily rhythm and the events are built as data
  and pure functions with tests and are applied only to what already exists: boats at their docks
  or away, lights on or off. No traffic system is built.
- **This machine has no graphics card.** There is no GPU device at all; WebGL is drawn on the
  processor by SwiftShader, and no computer of the owner's is attached to the session. Every
  number below is a software-rendered number. Figures relative to the same view on another commit
  carry over to a card in direction; absolute frame times do not, and the balance shifts: a card
  is much quicker at filling pixels than SwiftShader is.
- **The lidar tiles cannot be fetched here.** `scripts/scene/fetch.py` reads them from
  `rockyweb.usgs.gov`, which this session may not reach, and the USGS bucket on Amazon holds only
  the project's browse pictures and metadata, not the point cloud. So nothing that needs a new
  reading of the point cloud is done in this work: tree crowns beyond the Village blocks and
  rooftop plant beyond the Village's own buildings. Both are on the list for the owner.

## How it is measured

`scripts/atlas-bookmarks.mjs` fixes six views as addresses, and each is measured at 1440 by 900
and 390 by 844:

| Key | View | Address |
| --- | --- | --- |
| overview | The whole island | `/explore` |
| village | The Village from 220 East, as in the owner's picture | `/explore?cam=414,-498,17,24,52` |
| walk | The walk on East Davis | `/village?walk=north-shops` |
| marina | Marjorie Park basin, close | `/explore?cam=412,-930,20,-30,52` |
| residential | A dense residential street | `/explore?cam=-260,330,11,40,50` |
| past | The island in 1952 | `/explore?year=1952` |

`scripts/profile-atlas.mjs` opens each on a production build with a probe that sits outside the
page: it wraps the WebGL calls, so the same script measures the base commit and this branch. It
reads the time the card takes for a frame (its own fence after the frame's last command), the
time between drawn frames and the longest stretch of script during a scripted pan and zoom (from
a Chrome trace: on software rendering the browser's own long-task figure follows the card, not
the script), draw calls, triangles, live shader programs and textures, an estimate of the card's
memory, the time to the first finished frame, and the size of the script sent.

The scene falls back on a slow machine: plain trees, still water, no street shading, one frame at
a time. On this machine the base commit therefore does not draw the picture the owner sees. Two
builds of the base were measured:

- **as shipped**: the base commit untouched. What a machine with no card gets today.
- **full**: the base commit with its fallbacks held off
  (`docs/pull-requests/atlas-fidelity/base-full.patch`, five lines in `pace.ts` and `scene.ts`).
  The picture a quick machine gets, at this machine's speed. The before pictures are taken from
  this build, because it is the picture in the owner's screenshot.

## The baseline

Software rendering, the median of ten fresh frames of each view. Full tables, both sizes, in
`measurements/step0-base.json` and `measurements/step0-base-full.json` (`node scripts/atlas-table.mjs <file>`).

| View, 1440 by 900 | Frame, as shipped | Frame, full | Draw calls, full | Triangles, full | Programs | Textures | Memory, MB | First frame, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Whole island | 213 ms | 221 ms | 98 | 874,232 | 16 | 9 | 75.8 | 1,798 |
| Village from 220 East | 370 ms | 476 ms | 98 | 2,191,522 | 19 | 12 | 113.3 | 2,066 |
| Walk on East Davis | 381 ms | 847 ms | 140 | 4,457,404 | 38 | 20 | 231.9 | 1,758 |
| Marina basin | 178 ms | 194 ms | 62 | 1,062,706 | 16 | 9 | 75.4 | 1,749 |
| Residential street | 237 ms | 302 ms | 55 | 1,364,174 | 15 | 9 | 76.6 | 1,825 |
| The island in 1952 | 115 ms | 121 ms | 13 | 34,125 | 6 | 11 | 64.8 | 1,161 |

At 390 by 844 the same views take 145, 252, 276, 130, 158 and 60 ms as shipped. The script sent
for `/explore` is 5,023,624 bytes in 35 files, 1,102,940 gzipped; the three scene chunks are
158,355 gzipped.

## Where a frame goes

Measured on the full build by leaving kinds of draw call out (`--skip`), 1440 by 900:

| View | Whole frame | Without the shadow pass | Without instanced draws (trees, piles) | Without the rest of the picture |
| --- | ---: | ---: | ---: | ---: |
| Whole island | 220 ms | 188 | 160 | 86 |
| Village from 220 East | 448 ms | 358 | 235 | 274 |
| Marina basin | 203 ms | 165 | 131 | 95 |
| Residential street | 301 ms | 239 | 188 | 142 |
| The island in 1952 | 125 ms | 133 | 127 | 5 |

What that says:

1. **Trees are the largest single cost wherever there are buildings.** At the Village they are
   213 of 448 ms. A detailed oak is 1,048 triangles and 360 of them are in that view, each drawn
   twice (once into the shadow map); the 32 surveyed street trees are 3,942 triangles each. Even
   from across the island the plain oak is 72 triangles 3,293 times over, twice: 474,000 of the
   overview's 874,000 triangles.
2. **The water is shaded where it cannot be seen.** In 1952 the picture is 34,125 triangles and
   still takes 125 ms, all of it filling pixels, most of that the water's shader. The water is a
   plane under the whole island and is drawn first, so at the Village, where no water is in view,
   every pixel pays for it and is then painted over.
3. **The shadow pass is a fifth of a close frame** (90 ms at the Village), most of it the same
   trees again.

So the saving comes before the spending: draw the water last and not at all when none is in view;
give the shadow map plain stand-ins for the tree crowns; make every tree cheaper. What that buys
is the budget for the surfaces.

## What causes the hitches

A pan and zoom at the Village, the marina and the residential street on the full build, with a
processor profile (`--cpu`). Script time in a frame is 1.6 to 3.6 ms at the median. The long
frames:

| View | Longest script in one frame | Frames over 50 ms | Cause |
| --- | ---: | ---: | --- |
| Village | 107 ms | 2 | The street model built inside the frame |
| Marina | 103 ms | 1 | The street model built inside the frame when the pan comes within 800 m of the Village, with 56 ms of that uploading its sign lettering |
| Residential | 74 ms | 1 | A square of the island's roofs built inside the frame (`triangles()` 70 ms over the pan) |

And one steady tax: while the Village is in range, `paint()` calls `street.show()` every frame,
which works out the street's key for the year, which calls `today()` for every building, which
copies each front through `JSON.parse(JSON.stringify())`. That is 91 to 104 ms of processor over
a pan and most of its 94 to 179 ms of garbage collection. Label placement reads the layout each
frame (`getBoundingClientRect`, 89 ms over the Village pan): small, and left alone unless it shows
again.

Fixes, in Part A: keep the street's key and each building's present-day look once worked out;
build the street model and the island's roofs ahead of need in short slices between frames;
write geometry straight into typed arrays; compile shaders and upload textures before the frame
that needs them.

## The gaps, ranked by what each buys for what it costs

"Cost" is the expected change to the full frame at the Village on this machine; each is measured
when built and written into the pull request's table. An item that cannot be paid for is cut.

| # | Gap in the owner's picture | What is done | Expected cost | Record or dressing |
| --- | --- | --- | --- | --- |
| 1 | Trees are one faceted blob | Crowns of leaf cards with bent normals, several shapes a kind, variation by plant, smooth edges, three levels of detail, a plain stand-in in the shadow map | Saves: fewer triangles than now | Dressing. Where a tree stands, how tall and how wide is the lidar's around the Village and the survey's on East Davis; its kind and leaves are not recorded |
| 2 | Flat light, nothing sits on the ground | Walls darken toward the ground, roofs shade inside their rims, each tree and building shades the ground at its foot | Small: no new pass, a few triangles | Dressing |
| 3 | One flat colour a wall, hard boxes | Grain and weathering in the shader, a coping line and a base course on the dressed masses, eased edges on the street's own fronts | Moderate: two texture reads a pixel | Dressing. Proportions, heights and colours stay the record's |
| 4 | Roofs are bland | Courses on pitched roofs, mottled membrane on flat ones, a shaded rim | In 3 | Dressing. Roof shape is the lidar's. No tile is drawn where no tile is recorded |
| 5 | 220 East's patio cover is wrong | Drawn from the survey rows again; where they do not settle its form, the most neutral one, and the shot needed is listed | None | Record where the rows say, otherwise marked interpreted |
| 6 | Soft sign lettering | Lettering from a distance field, sharp at any zoom | Small | The record's words and colours, unchanged |
| 7 | Boats are polygonal | Lofted hulls with smooth normals by kind, fewer triangles from afar | About even | Dressing: the fleet is scene dressing already |
| 8 | Roads are flat polygons | Asphalt grain, wheel paths, concrete joints, kerb faces, painted lines with clean edges | In 3 | Lines and kerbs where mapped; grain is dressing. No manhole or drain unless mapped |
| 9 | Water ignores the light | Glint and sky follow the light rig | None by day | Dressing |
| 10 | Glass is a flat tone | Sky in the glass, a dim interior | Small | Dressing; panes stay where the record has them |

## What needs evidence from the owner

Nothing here is guessed in the meantime: each is drawn in its most neutral form, or not at all.

1. **220 East's patio cover.** The survey says "dark canopy over a front patio, string lights",
   attached to the 230 wall, last seen April 2022. It does not say whether it is a solid roof, a
   louvred one, a pergola or a stretched fabric, nor how many posts it has. One photograph from
   across East Davis Boulevard, and one from under it looking up, would settle it.
2. **Roof colours and materials.** No licence-cleared aerial is in the repository. A dated photograph
   from above (a drone still, or a cleared orthophoto) of the Village blocks would let roof
   colours be recorded instead of dressed.
3. **The lidar tiles**, or a session that may reach `rockyweb.usgs.gov`: for tree crowns across
   the whole island and for rooftop plant beyond the Village's own 15 buildings.
4. **Street lamps.** Night lighting draws lamps only where they are mapped. If the City's street
   light inventory is to be used, its export is needed.
5. **A graphics card.** The numbers here are software-rendered. One run of
   `scripts/profile-atlas.mjs` on the owner's machine would say what the picture costs there.

## Order of work

1. **Part A, the foundation.** The light rig (`src/atlas/light.ts`, on the storm replay's sky from
   `src/atlas/sky.ts`) fed today's fixed sun and checked to give today's light exactly. Tone
   mapping chosen by measuring what each does to the survey's colours. Shadows that follow a
   moving sun without redrawing more often. The savings above. The hitch fixes. A quality ladder
   and governor in place of the three separate fallbacks. Measure.
2. **Part B, surfaces**, in the order of the table: contact shading, wall and roof grain, roads,
   lettering, water, glass. Measure after each.
3. **Part C, models**: trees first, since they pay for the rest, then 220 East and the audit of
   the other fronts, then boats, then props where mapped.
4. **First pull request**: the table before and after, what was cut, record against dressing.
5. **Part D on its own branch**, stacked: clock, control, sun, the rig driven by time, night,
   and the rhythm and events as data.
