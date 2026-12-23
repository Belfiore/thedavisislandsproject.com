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
| `roofs-2026.json` | `roofs.py` | The real shape of every roof: its planes, levels, towers, dormers, plant and chimneys |
| `trees-2026.json` | `trees.py` | Every tree and large shrub on the island: place, height, crown, kind |
| `looks-2026.json` | `looks.py` | Colour, material, windows' era, storeys, balconies, porches, garages of every building |
| `features-2026.json` | `features.py` | What OpenStreetMap maps: roads with bridge and layer, courts, barriers, parking, beaches, piers |
| `grounds-2026.json` | `grounds.py` | Pools, cages, driveways, walks, patios, parking and its lines, docks and boat lifts |
| `barriers-2026.json` | `barriers.py` | Fences, walls, hedges, windscreens and gates, with their height |
| `outbuildings-2026.json` | `outbuildings.py` | Roofs no outline has: boathouses, sheds, pavilions, canopies, new houses |
| `bridges-2026.json` | `bridges.py` | Deck profiles, widths, rails, piers, and the Bayshore landing |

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
`skylight`, `solar`, `hatch` or `other`. `fit` is the median distance of the returns from the faces, `cover` the
share of the roof's returns that lie within 0.15 m of one.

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

### barriers-2026.json

`barriers`: `{"id", "line": [[lon, lat], ...], "kind": "fence|wall|hedge|rail|gate|net|backstop|seawall", "material": "chain-link|windscreen|picket|stucco|iron|wood|vinyl|block|hedge|balustrade", "height": 1.8, "width": 0.1, "color", ...}`.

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

`bridges`: `{"id": "bridge-north", "name", "ways": [osm ids], "oneway": "to-island|to-mainland", "stations": [{"at", "height_navd88", "left", "right"}], "kerb", "walks": [...], "rail": {...}, "lanes", "piers": [...], "clearance"}`.
`bayshore`: carriageways, median, balustrade, walk and kerb lines with heights; `massing`: simple blocks behind it.
