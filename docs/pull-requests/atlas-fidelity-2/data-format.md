# The present-day scene data: format

Agreed before the measuring began, so that each file could be made on its own. All of it is for the
present day only (research ADR-3202). Written by the scripts named here, into `data/scene/`.

## Rules for every file

- Positions are WGS84 `[longitude, latitude]`, seven places. Lengths are metres. Heights are above
  the ground beside the thing unless the field says `navd88`.
- The top of a file: `period: "present"`, `built` (date), `note`, `sources` (id to title, url,
  fetched, date, rights, method), `counts`, then the records, one to a line (`common.write`).
- Every record, or every field of one where fields differ, says `source`, `date` and `confidence`.
  `measured` is read off the lidar, the aerial or a survey. `estimated` is worked out from something
  measured, or a believable default where nothing is known (then `source` is `"default"`).
  `interpreted` is somebody's reading of a photograph or a description.
- Ids are stable: an id is made from the source's own id, or from the position rounded to a decimetre,
  never from the order of a list.
- No owner, address, parcel number or person's name, and no picture.

Source ids: `usgs-lidar-2025`, `county-aerial-2023`, `county-record-2026` (Property Appraiser),
`osm` (with the way's id in `ref`), `city-trees`, `city-lights`, `city-bridges`, `city-footprints`,
`village-survey` (research street survey), `owner-2026-12` (what the owner said, December 2026),
`photo:<catalog id or Commons file name>`, `default`.

## The files

| File | Script | What it holds |
| --- | --- | --- |
| `roofs-2026.json` | `roofs.py`, then `carpentry.py` | The real shape of every roof: its planes, levels, towers, dormers, plant and chimneys |
| `roofs-by-hand-2026.json` | by eye from the lidar and the aerial photograph | Roofs of that file put right: planes, small parts, tones and walls of the buildings named in it |
| `helipads-2026.json` | by eye from `cloud.py` | The two rooftop helipads of the hospital: place, height, size and bearing |
| `trees-2026.json` | `trees.py` | Every tree and large shrub on the island: place, height, crown, kind |
| `looks-2026.json` | `looks.py` | Colour, material, windows' era, storeys, balconies, porches, garages of every building |
| `features-2026.json` | `features.py` | What OpenStreetMap maps: roads with bridge and layer, courts, barriers, parking, beaches, piers |
| `grounds-2026.json` | `grounds.py` | Pools, cages, driveways, walks, patios, parking and its lines, docks and boat lifts |
| `grounds-by-hand-2026.json` | traced by hand | Two places in full: paving, pools, planting beds and painted lines, in place of what `grounds.py` read there, and corrections of streets, fences, poles and trees |
| `barriers-2026.json` | `barriers.py` | Fences, walls, hedges, windscreens and gates, with their height |
| `streets-2026.json` | `streets.py` | The public streets: carriageways, curbs, sidewalks, paths, paint, arrows and stop signs |
| `wires-2026.json` | `wires.py` | Street lamps, power poles and the lines between them |
| `outbuildings-2026.json` | `outbuildings.py` | Roofs no outline has: boathouses, sheds, pavilions, canopies, new houses |
| `bridges-2026.json` | `bridges.py` | Deck profiles, widths, rails, piers, and Bayshore Boulevard where the bridges land |
| `landing-2026.json` | `landing.py` | The ground of the mainland behind Bayshore: its shore, height, lawns, streets, walks and car parks |

### roofs-2026.json

`buildings`: keyed by building id.

```json
"city-1": {"ground": 1.62, "eave": 3.1, "top": 7.4, "fit": 0.06, "cover": 0.97, "confidence": "measured",
  "faces": [{"ring": [[lon, lat], ...], "h": [3.1, 3.1, 5.9], "holes": [{"ring": [...], "h": [...]}], "slope": 22.5, "facing": 131, "area": 41.2}],
  "units": [{"at": [lon, lat], "long": 1.8, "wide": 1.1, "turn": 37, "base": 3.4, "top": 4.3, "kind": "plant"}]}
```

`ring` is open (no repeated corner), counter-clockwise seen from above, and `h` gives the height above
`ground` (NAVD88) at each corner. Neighbouring faces share corners. Where two faces that touch differ
in height the wall between them is implied. A face reaches the roof's own edge, eaves included. `facing` is the
compass bearing downhill. `turn` is the compass bearing of the unit's long side. `kind` is `plant`, `chimney`, `vent`,
`skylight`, `solar`, `hatch` or `other`. A face can have a `kind` too: `parapet` for the raised rim of a
flat roof, `screen` for the screen over a pool or the bars of a pergola, which is no roof. `fit` is the median distance of the returns from the faces, `cover` the
share of the roof's returns that lie within 0.15 m of one.

`edges` says what `carpentry.py`, which runs after `roofs.py`, did with the row. `plain`: its planes, eaves and steps were made
again as a carpenter builds them, and its `fit` and `cover` are those of the new planes. `read`: it was looked at and left as
`roofs.py` read it, because no plainer shape agreed with the returns. A row without the word was drawn by hand or has a model.

When the map is made `scripts/compile-scene.mjs` draws an eave straight that the lidar read as a run of small steps
(`scripts/straighten.mjs`, not where `edges` is `plain`), files off thin teeth along an edge that no other plane shares, and moves the outline under a roof
it lies to one side of (`scripts/leaning.mjs`): the City traced its outlines on a photograph in which tall houses lean. All
leave the record as it is.

### roofs-by-hand-2026.json

`buildings`: keyed by building id, laid over the record of `roofs-2026.json` with the same id. Every record has `source` (one
id or a list, all in the file's `sources`), `date`, `confidence` and `why`: what was wrong and what is seen instead. The rest is optional:

- `instead`: places as `[lon, lat]`. The measured planes under them are left out. A place under which there is none stops the build.
- `faces`: planes to add, in the form of `roofs-2026.json` and on its heights. One can have a `color` and a `cover` (a `roofMaterial`)
  of its own, and the `kind` `pergola`: four corners and a `color`, drawn as bars on posts, the upper ones along its first side.
  Where a record has both `instead` and `faces`, the planes it keeps are drawn as they were measured, so that the new ones meet them.
  Otherwise their eaves are drawn straight like those of any roof.
- `units`: what stands on the roof, in place of the whole measured list. `dome` is a white plastic skylight.
- `tones`: `{"at", "color", "cover"}` for the highest plane over a place that keeps its measured shape.
- `walls`: rings the walls stand on, where the outline does not lie under the roof. The first is the outer one.
- `edge`: how deep the board round the roof is, in metres.

A `color` is what the surface reflects, as in `looks-2026.json`. The curve in `surround.ts` (`sunlit`) turns it into the tone of the map.

### trees-2026.json

`trees`: `{"id": "tre-<x dm>-<z dm>", "at": [lon, lat], "height": 12.3, "radius": 4.1, "base": 3.0, "kind": "oak", "species": "Quercus virginiana", "tone": "#5d7a46", "source": "usgs-lidar-2025", "date": "2025-01", "confidence": "measured", "named": "city-trees"}`.
`base` is the height of the lowest leaves. `kind` is one of `oak`, `broadleaf`, `sabal`, `royal`, `coconut`, `queen`,
`date`, `fan`, `conifer`, `crape`, `mangrove`, `flowering`, `shrub`. `named` says where the kind comes from
(`city-trees`, `osm`, `classifier`, `photo:...`); a classifier's guess carries `sure` from 0 to 1.

### looks-2026.json

`buildings`: keyed by building id. Every field is optional, and a field that is present is
`{"value": ..., "source": ..., "date": ..., "confidence": ...}`, with `ref` or `note` where useful.

`built` (year), `era` (`mediterranean-1920s`, `prewar`, `ranch-1950s`, `midcentury`, `contemporary-1980s`,
`contemporary-2000s`, `modern-2010s`, `commercial`, `institutional`), `storeys`,
`wall` (colour `#rrggbb`), `trim`, `wallMaterial` (`stucco`, `block`, `brick`, `siding`, `stone`, `glass`, `metal`, `concrete`),
`roof` (colour), `roof2` (a second roof colour, for a flat part beside a pitched one),
`roofMaterial` (`barrel-tile`, `flat-tile`, `shingle`, `metal-seam`, `membrane`, `gravel`, `slate`, `concrete`), `roofForm`,
`garage` (`{"cars": 2, "attached": true}`), `porch`, `balconies`, `awnings`, `chimneys`, `carport`, `solar`, `front`
(compass bearing of the side that faces its street), `attached` (ids of neighbours it shares a wall with), `group`
(id of the row it belongs to), `use` (`house`, `duplex`, `townhouse`, `apartments`, `condo`, `shop`, `office`, `civic`, `hospital`, `hangar`, `garage`, `outbuilding`, `other`).

Colours are those of the surface itself in plain daylight, with exposure, haze, the slope of the roof
and shadow taken out, so the renderer adds its own light. White stops at `#e7e7e7` in a measured roof.

- `roof` and `roofMaterial` are the larger part of the roof, or the pitched part where it is more than
  a third. `roof2` and `roof2Material` are the other part and `roof2On` says which that is, `flat` or
  `pitched`. A part is left out where its colour cannot be told from the first.
- `roofSpread`: up to three more tones of the main covering, for a mottled tile or a worn shingle.
  They are never shadow, leaves or water.
- `wallMaterial2`: the second wall material in the County's record.
- `garage` has `area` in square metres beside its value. `porch` has `parts`: the areas of its `open`,
  `screened` and `enclosed` pieces, the largest first. `balconies` and `awnings` have `parts`, a list
  of areas. The record says how large these are, not where.
- `solar` has `panels`: the corners of the dark oblongs that could be told apart, `[longitude, latitude]`.
  They place the panels; an array can be larger than its oblong. 27 of the 71 roofs with panels have no
  `panels`: the eye found them but the oblongs could not be told apart, so they need a likely place.
- `newer`: true where the lidar or the photographs show what stood there before, or a roof with no covering yet. Its roof colour is a default.
- A `source` of `default` on `roof`, `wall` or `trim` is a believable colour for the age and the material,
  the same at every build, and different from the neighbours'.

### looks-by-hand-2026.json

The same fields read by eye for the landmarks and one residential block. `looks.py` lays them over
its own, field by field, so nothing needs to read both files for a colour. Only this file has:

- `description`: statements to model from, each with `part`, `face`, `says`, `how` (`seen`, `measured`,
  `inferred`) and `by`; `gaps` says what is not known.
- `masses`: the main volumes, each a `ring` with `base`, `eave` and `top` in metres above the ground and
  the kind of `roof` (`flat`, `parapet`, `skirt`, `hip`, `gable`, `shed`, and once each `cone`,
  `pyramid`, `folded`, `butterfly` and `open`), with `ridge`, `overhang` or
  `open` (a roof on posts) where they apply.
- `openings`: doors, windows and arches wall by wall: `line` is the foot of the wall from left to right
  as seen from outside, `at` the metres from its left end, `w`, `sill` and `head`.

### features-2026.json

`features`: `{"id": "way/123", "kind": "road", "shape": "line", "at": [[lon, lat], ...], "tags": {...}}`, `shape` one of `point`,
`line`, `area` (closed, with `holes`), `date` the element's last edit. `kind` is one of `road`, `path`, `steps`, `barrier`, `pitch`,
`playground`, `dog-park`, `parking`, `parking-aisle`, `beach`, `wetland`, `water`, `pool`, `pier`, `breakwater`, `slipway`,
`park`, `garden`, `grass`, `runway`, `taxiway`, `apron`, `hangar`, `terminal`, `tree`, `tree-row`, `bench`, `lamp`, `crossing`,
`furniture`, `building-part`, `other`.

### grounds-2026.json

`pools`: `{"id", "ring", "deep": "#3f9aa0", "area", "caged": true, "cage": {"ring", "height"}, "deck": "#d8cdb8", ...}`.
`paving`: `{"id", "ring", "holes", "use": "driveway|walk|patio|pool-deck|parking|court|service|plaza", "surface": "concrete|paver|asphalt|gravel|shell|brick|tile", "color", ...}`.
`stalls`: painted lines, `{"line": [[lon, lat], [lon, lat]], "color"}`.
`docks`: `{"id", "ring", "height", "kind": "dock|boathouse|lift|gangway|pile", ...}`.
`lawns`: a mean colour a parcel-sized cell, where grass was read, for a lawn that is not one green.
Rings are open and never cross themselves, and `holes` are planted islands or beds inside a piece of paving.
Curbs and sidewalks are in `streets-2026.json`. `grounds.py` reads that file and ends the drives at its curbs, so it is run
after `streets.py`. Without it the script writes `sidewalks` and `kerbs` of its own here, which are coarser.

Order of drawing, from the ground up: lawns, paving, pools, sidewalks, carriageways. Paving never overlaps
paving or a pool. It runs up to a metre in under the eaves. A driveway crosses the sidewalk and ends 0.25 m inside the
carriageway, so no strip of grass shows at the kerb.

Every record of every list carries its own `source`, `date` and `confidence`. Nothing stands at the head of a list. `sources` at
the head of the file says what each `source` is and how it was read. `date` is that of the lidar (`2025-01`) or of the
photograph (`2022-12`), and `2026-12` for what was copied from OpenStreetMap. A record with `source` `default` has no `date`.

- Pools: `shape` is the kind of fitted form (`rectangle`, `round end`, `round`, `angular`, `free`), `spa` marks a small
  basin beside a larger one, and `cage.height` is that of the screen's top above the ground. `caged` without a
  `cage` is a pool under a roof or a screen whose outline was not read. `area` is in square metres.
  `lift` is how far a pool stands above the ground: the public pool is on the roof of a low building, as is its deck.
  `deep` is the photograph's color of the bluest part in the sun, which is pale, as the photograph is bright.
  Under a screen it is dulled by the mesh. `colorFrom: "default"` where no water color could be read.
- Paving: `colorFrom: "default"` where the colour is a default for the surface. `wood` marks planking. `edge` is the
  colour round a court. `ref` is the OpenStreetMap element of a court or an alley. `joints` are
  strips of grass, gravel or another stone inside one piece: `{"color", "width", "lines"}`. `lift` is how far a parking
  deck stands above the ground at its two ends, and `climb` the line it climbs along.
- A paving record with `source` `default` is a rim one metre wide round a pool whose deck could not be read.
- Docks: `height` is above the water. `top` is the top of a boathouse or a lifted boat, `rise` how far a gangway climbs,
  and `lost` a dock that stands in the photograph of 2022 and not in the lidar of 2025.
- Lawns: `turf` marks the outline of artificial grass. Every other record is the outline of a lot with the mean colour
  of its sunlit grass, and `area` is how much grass was seen.
- Stalls: lines on the ground only. Those on the roofs of the parking garages are not in the file.
- `estimated` paving lies mostly under crowns or was hard to tell from bare ground. A drive of a house that shows only
  in gaps between crowns is drawn as the best straight way from the street to the house, and is `estimated` too.
- A pool whose `source` is `usgs-lidar-2025` was dug after the photograph or lies dark in it. The County counts it and the
  lidar has a hole of its shape.
- A lot that had a house in the photograph and stood empty in January 2025 keeps only the mouth of its drive.

### grounds-by-hand-2026.json

`areas`: the places traced by hand, `{"name", "ring"}`. Inside them the rows of this file stand in place of those of
`grounds-2026.json`: `compile-grounds.mjs` leaves out every row of paving, every pool, painted line and outline of artificial
grass whose middle lies in an area. A lot that reaches over the edge of an area is traced whole or not at all.
`paving`, `pools` and `stalls` are as in that file. `joints` may also be a list of strips, where a drive has two kinds.
`beds`: `{"id", "ring", "holes", "cover": "mulch|groundcover|rock|sand", "color", "plants": "low|mixed|tall|grasses|sparse|none", "area", ...}`,
the planted and mulched places round the houses. They lie on no paving, pool, street, sidewalk or house.

- Outlines were drawn over the County aerial at 8 cm a pixel, and curves have a point every third of a metre or so. They
  are compiled to the centimetre, where the script's rows are compiled to the decimetre.
- `color` is the middle of the sunlit part of a surface. Where all of it lay in shade the color was judged beside a like
  surface in the sun, and mulch and ground cover are judged throughout.
- `estimated` marks what lies under crowns or in deep shade, and paving that shows only in gaps.
- `plants` is about how high a bed is grown. The single shrubs are not in the file: `scripts/bedded.mjs` sets them as dressing,
  0.9 to 1.7 m wide and 0.4 to 1.7 m high, most of a bed of one kind and a few plants of a second together in it, so that they touch
  and the mulch shows as a rim. `grasses` is a bed of loose olive grass, `sparse` one of small plants with the mulch open between them.
  In the compiled file a shrub has five figures: east, south, height, radius and kind (0 to 5, and 6 for those two).
- A bed may lie on an earlier one: a worn patch, a strip of bare sand, the track of a machine in a field. It is drawn a hair over the
  other and shades over into it. The field itself is a bed of `groundcover` with `plants` `none`.
- Where the lidar of 2025 finds a lot cleared that was built on in the photograph, nothing shows its ground in color. The places of
  its bare patches are those where the light that came back to the lidar was weak, their colors a guess, and all of it is `interpreted`.
- `pools` may have a `shelf`: `{"ring", "color"}`, the shallow ledge along the side, where its edge is as plain to see as the pool's own.
- The court of Villa de Leon and the medallion before its gate are not here. They are drawn with the building.

- `decks`: the bays painted on the roof of a parking deck, `{"id", "building", "color", "bays": [{"row", "line", "up"}]}`. `up` is the
  height of a line's two ends above the ground beside the building, read off the roof the lidar has there. The cars on the
  deck are dressing, as in the drives.
- `misread`: rows of the other files that are left out, each with `why`: what the building's own model already draws, and what the
  photographs show to be something else. `plants` corrects the kind (`kind`) or the color (`tone`) of a single tree. `kind` is the form it
  is drawn with, so a plant that has none of its own has the nearest, and `why` says what it is.
- `relaid`: `{"id", "in", "color", "surface", "why"}`, the tone and the covering of the piece of the script's paving that `in` names, read
  again by eye. Its outline stays.

Some rows set right what the scripts read of the streets and what stands beside them. They hold wherever they lie, inside the
areas or not, and each has `source`, `date` and `confidence`:

- `cleared`: `{"id", "ring", "of": ["paint|kerbs|sidewalks"], "why"}`. The rows of `streets-2026.json` have no names, so those of the lists
  in `of` are left out where the middle of the line lies in the ring. A ring that leaves nothing out stops the compiler.
- `paint`, `kerbs`, `sidewalks`: rows as in `streets-2026.json`, with an `id`, that are drawn as well. They are kept to the centimetre.
- `gutters`: `{"id", "line", "width": 0.5, "color"}`, the flat band of concrete along the edge of a street. Unlike a curb it runs on
  across the mouth of a drive.
- `tones`: `{"id", "at", "color", "why"}`, the color of the piece of street that `at` lies on, read again by eye. It is not evened with
  the other streets.
- `paving` with `"over": true` lies on a carriageway: the refuge of a crossing, the paved tip of an island. It is drawn above the
  street, so it must not reach under the medallion before the Villa.
- `islands`: `{"id", "in", "ring"}`, a planted place cut out of the piece of the script's paving that `in` names.
- `barriers`: rows as in `barriers-2026.json`. The material `brick` is a low plain wall without piers. `leaves` is the green of a hedge,
  where it is darker or paler than most.
- `pillars`: `{"id", "at", "height", "width", "turn", "color"}`, a square pillar that stands by itself. `turn` is the bearing of a side.
- `gateways`: `{"id", "ring", "height", "color"}`, a small flat roof on four posts over a gate. `height` is that of its top.
- `cars`: `{"id", "at", "bearing", "body": "saloon|tall|pickup", "paint"}`, the cars that stood in two lots when the photograph was taken.
  `paint` is a place from 0 to 99 in the list of paints in `src/atlas/cars.ts`.
- `grown`: trees as in `trees-2026.json`, with `why`: what stands in the lidar and was not told apart there. `compile-scene.mjs` adds them.
  `trunk` is where the foot stands, when that is not under the middle of the crown. An old oak with an open crown is two rows or more:
  the tree, and the far ends of its limbs.
- `moved`: `{"id", "from", "to", "why"}`, a pole or lamp that stands elsewhere than its row says, with the ends of its lines.

Some things are done by rule over the whole island. A pole or a lamp whose place lies in a carriageway is stood at the nearest
place behind the curb, and its arm still points over the street. A drive, a walk or a terrace that ends at a house is drawn out
1.1 m under the edge of its roof, for the wall stands up to 0.8 m inside that. A pool cage stands on paving of the kind that most of
it covers, and a side of it that ends less than 2 m from its house is drawn on to the wall.

Some of what the map draws on the ground is dressing, made by rule in `src/atlas/yards.ts` and `compile-grounds.mjs`, and is in no data file:

- **Slab joints.** Concrete whose joints nobody traced has them every 3 to 4.5 m on drives and lots and every 1.5 m on sidewalks, square
  to its own longest side. They are a picture laid over the sheet, so they cost no triangle and fade with distance. Where one of
  these joints lies is not known.
- **The sidewalk over a drive.** A drive of concrete is drawn over the sidewalk that crosses it, and only the joint on either side of the
  walk shows: `x` in the compiled file. The two are one slab there, as on the ground.
- **Curbs.** A curb is a line a hand wide, near the tone of its street, with a soft edge of sand and fallen leaves on the street beside it.
  In the compiled file each curb runs with its street on its right, and `beside` says which street that is.
- **Where two streets meet** each shades over into the other at the corners they share.
- **Cages.** The beams run both ways at even steps of about 2.5 m, along the cage's longer side and across it. Their places are not measured.

Two things are left out by rule and not by name, because the lidar saw one thing twice. What it read as a boathouse, a lift or a
pile under a roof of `outbuildings-2026.json` is that roof. A hedge, a wall or a wooden fence as tall as an eave that runs
along the edge of such a roof is that edge. A chain-link fence there stays, as it may be a dugout's.

Three things `compile-scene.mjs` and `compile-grounds.mjs` work out and no file here holds:

- **Straightened eaves** (`scripts/straighten.mjs`). The lidar has an eave only to within a point's spacing, so roof planes come out with
  edges that wander by a few decimetres. An edge that lies close to the City's outline, or to one of the roof's own two directions, is drawn
  along it. `roofs-2026.json` keeps what was read.
- **The front door's drive and path.** A drive that reaches a garage and a walk that reaches a front wall are handed to the building, which
  puts its garage door and its front door where they end.
- **Whole arrows.** `streets-2026.json` has the strokes of a painted arrow as they were read. Those that make one arrow are drawn as one
  arrow of the standard form, at its place and heading.

Outside the areas no bed was traced. The beds the map shows there along the fronts of houses are made by a rule
(`scripts/planted.mjs`), are in no data file and record nothing.

### barriers-2026.json

`barriers`: `{"id", "line": [[lon, lat], ...], "kind": "fence|wall|hedge|rail|gate|net|backstop|seawall", "material": "chain-link|windscreen|picket|stucco|iron|wood|vinyl|block|hedge|balustrade", "height": 1.8, "width": 0.1, "color", ...}`.

`height` is in metres above the ground beside the thing, `width` its thickness. A hedge's `width` and `height` are both
measured. Ids come from the middle of the line, so a line that is read again may get a new one.

- `colorFrom: "default"`: the color could not be read and is the usual one for the material.
- `note`: what a line read by hand is. `ref`: the OpenStreetMap element that confirms it.
- Fences: `screen` is `[low, high]`, the band of windscreen cloth on a chain-link fence in metres above the ground. `cap` is
  the color of a top rail. `wet` marks a fence that runs on into the water.
- Walls: `cap` is the color of a coping. `inside` is the height on the inner side where it differs. `use` names a practice wall.
- `piers` is the number of equal bays between piers, so there is one pier more than that; `pierColor` is their color.
- Gates: a gate is its own record between two pieces of fence. `leaf` is its height where the fence goes on above it.
  `open` marks one that stood open. A gate marked `estimated` is a judgment from a gap or a drive.
- Nets: `middle` is the height at the center of a tennis net. `roofed` marks a cage with a net over it.
- `kind: "seawall"` is the island's edge, whatever it is made of: `shore` is `seawall`, `seawall with riprap`, `riprap`,
  `bank`, `sand`. `height` runs from the water (0.05 m under NAVD88 zero on the day of the lidar) to the top, `top` is the
  same top in NAVD88, `out` how far rock or sand runs out from the line. The line is the lidar's edge, which lies up to
  some metres from the shore drawn in `public/atlas.json`.

`lamps`: `{"at", "height", "lamps"}`, the floodlights of the courts and fields, with how many lamps each carries.
`posts`: `{"line", "every", "height", "width", "material", "color"}`, a row of short posts and the metres between them.
`counts` gives the records and the metres of each kind, by confidence.

Black iron and black chain-link hardly answer the lidar. Those round the public places and in front of some houses were
traced by hand from the aerial; others in gardens are missing.

### streets-2026.json

Seven lists, each `{"source", "date", "confidence", "note", "rows"}`. A row that differs says so itself with its own
`confidence` or `source`.

`roads`: `{"ring", "holes", "surface": "asphalt|concrete|brick|paver", "color"}`, curb to curb, medians and islands cut out.
`kerbs`: `{"line", "height"}`. `sidewalks`: `{"line", "width"}`, the middle of the slabs. `paths`: the same with `surface` and `color`.
`paint`: `{"line", "width", "color": "white|yellow"}`, one row a stroke. `arrows`: `{"ring", "color", "turn"}`, the outline to fill.
`stops`: `{"at", "faces", "kind": "stop|yield", "ref"}`, where `faces` is a compass bearing and `ref` the OpenStreetMap node.

### wires-2026.json

`lamps`: `{"at", "kind": "wood|al|globe", "height", "arm"}`. `poles`: `{"at", "height", "turn", "crossarm", "transformer"}`.
`spans`: `{"line": [[lon, lat], [lon, lat]], "heights": [7.7, 7.7], "sag"}`, heights in meters above the ground at both ends.
`arm` and `turn` are compass bearings. The lines are measured in the lidar. 604 of the 616 lamps and 746 of the 765 poles are
`interpreted`: the City's list puts a lamp up to 15 m from its pole, so it is set on the nearest pole or line, and a pole stands
where a line ends or is held up. Which pole carries a transformer is dressing.

### outbuildings-2026.json

Roofs that stand in the lidar of January 2025 and that no outline of the City or of OpenStreetMap has. One record holds
what the other files keep apart for a mapped building, and `compile-scene.mjs` appends them to the island's buildings.

`buildings`: `{"id": "out-<x>-<z>", "use": {"value": "boathouse|canopy|house|shed|pavilion|garage|other", ...}, "over": "land|water", "open": {"value": true, "share": 0.62, ...}, "footprint": {"ring", "area", ...}, "height": {...}, "storeys": {...}, "roof": {...}, "shape": {...}, "look": {...}, "confidence", "flags"}`.
The id is made from the roof's place in scene meters, x east and z south, as whole numbers, and does not change when the
outline is drawn again. `footprint` is the edge of the roof: the lidar shows no wall. `height`, `storeys` and `roof` are as in
`island-2026.json`, `shape` is a record of `roofs-2026.json` and `look` one of `looks-2026.json`. Heights are above the land
beside the roof, or over the water above the nearest shore. No picture shows the walls, so `look` says nothing of them.
`open` marks a roof on posts with no walls, windows or doors. It is `measured` where the lidar reached the ground or the
water under the roof (`share` of the strip inside its edge), and otherwise what such a roof usually is, with the `basis`.

This file owns every roof over a boat slip. A `boathouse` under `docks` in `grounds-2026.json` that overlaps an `out-`
building is the same roof and must not be drawn again; one that overlaps none is a boat on a lift, not a roof.

### bridges-2026.json

Every way over water, and Bayshore Boulevard where the two bridges land. `scripts/scene/bridges.py` writes it from the
2025 lidar, the County's aerial and the City's layers. Rows carry `source`, `date` and `confidence` like everywhere else,
and a depth or a support that could not be seen says where its default comes from.

A bridge is measured along its own line, in the direction it is driven: `s` is metres along it, and `offsets` are metres
across it, negative to the left, in the order left edge, left kerb, right kerb, right edge.

- `bridges`: seven. The south bridge (to the island) with its ramp from Bayshore and its ramp to the hospital, the north
  bridge (to Bayshore) with its ramp, and the two over the canals. `kind` is `bridge` or `ramp`; a ramp `joins` a bridge.
  - `stations`: every 2.5 m, `height_navd88` on the line and `gutters_navd88` beside the kerbs, so both the crown and the
    fall across are there.
  - `deck`: where the structure begins and ends, its depth, surface and color. `approaches`, `kerb`, `walks`, `rail`,
    `lanes` with the painted lines, `joints`, `piers`, `abutments`, `supports`, `lamps`, `signs`, `cushions`.
  - `clearance`: the height of the underside over mean high water (taken as 0.25 m NAVD88), beside the City code's figure.
- `footways`: the footbridge over Bayshore, the walk under the north bridge and the hospital's covered walk.
- `bayshore`: both carriageways with heights, kerbs, painted lines, crossings, the median with its paths and planting, the
  mouths of the side streets, the walk by the water, the balustrade, benches and signals, lamps, trees, and `massing`:
  plain blocks for the buildings behind, a few levels each, from the lidar.

`node scripts/compile-bridges.mjs` lays it out in the scene's metres in `public/bridges.json` (types and `deckAt()` in
`src/content/bridges.ts`). It also joins the roads and walks to the island's own (`roads`, `walks`, `gates`), names the
streets they replace (`instead`), and marks where a small boat can pass (`passages`).

### landing-2026.json

The ground on which `bridges-2026.json` lands: the strip of the mainland from the bay to a few blocks behind Bayshore
Boulevard, from the west ramp to Platt Street. `scripts/scene/landing.py` writes it after `bridges.py`, whose roads, walks and
buildings it goes round. A ring closes by itself: its first point is not said again at its end.

- `region`: the land that is drawn from this file. Its shore is the outer foot of the balustrade, or the bank. Its inland edge
  stands for nothing on the ground: beyond it the plain far land begins.
- `mainland`: the shore `replaces` of `data/port/port.json` without that land, and without the tongue of land the chart draws
  over the water under the north bridge.
- `ground`: a grid of 5 m cells from the lidar's bare ground. `navd88` in decimetres, row after row from the north-west;
  `tones`, the lawn's color in the photograph.
- `paved`: streets, drives, car parks, courts and walks, each with `surface`, `color` and `ring`. No two overlap, and none
  overlaps a road, a walk or a building of `bridges-2026.json`. `interpreted` where trees or roofs hide most of it.
- `paint`, `crossings`: white paint off the boulevard, read from the photograph.
- `ledge`: the strip of concrete by the water below the balustrade. `cleared`: buildings of the older outlines that stand no more.
