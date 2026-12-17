# East Davis Boulevard street study

The Village street is drawn from one record per building in `src/atlas/street/record.ts`. Open The Village, pick a year on the timeline and choose Walk East Davis. Select a stop, move the distance slider or drag the view. Select a storefront to see how it is drawn and who was there. The URL keeps the year, stop and distance. No vehicles, seasonal displays or original photographs are included.

Each building has its City of Tampa outline (2026), its lidar wall height (2025) and one look per dated view, with the view's id and date and a confidence level for facade, colour and signage. A look is drawn only inside its dates. Other years show a plain block, or nothing before the building is recorded. See [DECISIONS.md](DECISIONS.md) for the rule and [RESEARCH_FEEDBACK.md](RESEARCH_FEEDBACK.md) for what research could add.

## Shared walls

Nine pairs of neighbours touch on the street but stand 0.4 to 2.6 m apart in the City outlines. Their facing walls are drawn on the assessor's parcel line from the year each pair was first seen touching: 2022 for five pairs (street view, April 2022) and 2025 for four (lidar, January 2025). No wall is closed in an earlier year. The outline in the data is not changed. Each building's panel, and its collection in the Blender scene (`shared_walls`), names the neighbour, the distance moved, the dated evidence and the word "interpretation". The pairs come from the survey's `research/datasets/streetscape/village-adjacency.csv`; 215/219 is not settled there and stays open.

## Registration

The user supplied the approximate endpoints. The centerline starts at [-82.45390082429645, 27.927589028218136] and ends at [-82.45237269881456, 27.92477859285446]. The scene uses the project's WGS84 tangent plane in metres. Station increases south and offset increases toward the odd-numbered shops. The middle crossing is near station 174.2. Intersections are simplified. The orthographic atlas substitutes detailed geometry at close range. Earlier years keep the modern model hidden.

Building outlines in the street model come from the City of Tampa outlines held in research. The surrounding map and the way ids below come from the project's [OpenStreetMap extract](DATA_SOURCES.md), © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Compare the outlines with the [research parcel index](https://github.com/Belfiore/thedavisislandsproject.com/blob/ca47b432cc910d1cd2893af0466637fa720eab66/research/archive/village-by-building.csv) and [signage observations](https://github.com/Belfiore/thedavisislandsproject.com/blob/ca47b432cc910d1cd2893af0466637fa720eab66/research/datasets/streetview/streetview-pano-index-2026-12-15.csv). These candidate matches are for visual review. A parcel center cannot establish a unit boundary. No research PR is merged or required to render the study.

| Approximate reference | Research building | OSM way |
| --- | --- | --- |
| 201 | bld-0018 | 522963135 |
| 202 | bld-0019 | 522963693 |
| 205–209 | bld-0020 | 522963518 |
| 210 | bld-0021 | 522963692 |
| 211 | bld-0022 | 522963519 |
| 212–216 | bld-0023 | 522963691, 522963688 |
| 215–217 | bld-0024 | 522963675 |
| 218–220 | bld-0025 | 522963686 |
| 219–241 | bld-0026 | 522963672 |
| 230 | bld-0027 | 522963684 |
| 232 | bld-0028 | 522963681 |
| 234–236 | bld-0029 | 522963679 |
| 238 | bld-0005 | 522963677 |
| 302 | bld-0030 | 522962338 |
| 304 | bld-0031 | 522962334 and three extensions |
| 311 | bld-0032 | 522962346 and canopy 522962356 |
| 337 | bld-0033 | 522963080 and 769482746 |
| 340 | bld-0034 | 522962286 |

## Visual evidence and limits

- [North approach](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=27.92747,-82.45385&heading=156) and [bank](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=27.9273165,-82.4537387&heading=247), April 2022. Check the bank entrance tower, four arches and separate forecourt. [Bank OZK's branch list](https://assets.contentstack.io/v3/assets/blt55f97d23af1029bd/bltc4431bc21a70639d/64136e939642cf6c83a20691/Bank_OZK_Hours_of_Operations_-_2.1.23.pdf#page=3) gives the address.
- [Little Palm Café](https://www.littlepalmcafe.com/) lists 205. The three undated photographs supplied by the owner of this project supersede the older street view for its exterior. Door, four-pane glazing, fascia, lamps and trim are interpreted from those photos. The exact bay width is unknown. The letters convey the sign only. There is no claim of an opening date or current trading status.
- [Bay Isle and opposite shops](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=27.9265192,-82.4532985&heading=252), December 2025. Black canopy, tricolor window, warm stucco, Oggi roundel, white retail arcade opposite. The sign treatment leaves the address dispute cfl-0023 unresolved. The model creates no historical tenancies.
- [South of Biscayne](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=27.9261022,-82.4531407&heading=155) and 304, July 2024. Hatched zones, delineators, shop roof colors and fueling canopy. [Overhead view](https://www.google.com/maps/@?api=1&map_action=map&center=27.92619,-82.45313&zoom=19&basemap=satellite) for visual comparison only. Its exact acquisition date was unavailable. Street View and satellite images are neither stored nor used as textures.
- [KIKI's own storefront photograph](https://www.kikistreats.com/#location) shows a deep blue-banded canopy, exposed posts, lawn, seating, counter and menu boards. Its southern projection is interpreted as open space beneath the roof. The wave decoration, chalkboard and menu shapes are simplified original graphics. Other poster artwork and unreadable text are omitted.

Dimensions above ground, materials, service areas, roof details, actual stall counts, signage, landscaping, individual business placements and the less documented façades remain estimates. Some raw map tags suggest heights around 14–18 m for visually single-story buildings. The detailed scene uses lower estimates and leaves the raw extract untouched. Check with dated photography of both sides, measured elevations and a parking survey before public release.

## Editable scene

The TypeScript geometry under `src/atlas/street` feeds both the web renderer and Blender through `src/atlas/street/exchange.ts`. The exchange file lists every part, ten cameras and, for each building, the dated views it was matched to and its confidence levels. The Blender script stores these on each building's collection. Blender uses native editable type, material nodes, bevels, camera bookmarks and Cycles lighting. Direct Blender edits stay in the saved file. Save edits under a new name before regenerating.

Blender's `bpy` 5.2.6 Python module needs Python 3.13. It is a 245 MB download and installs to about 725 MB. With [uv](https://docs.astral.sh/uv/) available, set it up once from the project root. `.local/` is ignored by Git.

```sh
uv venv --python 3.13 .local/bpy
uv pip install --python .local/bpy/bin/python bpy==5.2.6
```

Then, with the repository dependencies installed, run these from the project root. Add a year to the first command to export that year's state instead of the present.

```sh
node_modules/.bin/tsx scripts/prepare-street.ts
.local/bpy/bin/python scripts/east_davis.py --render-street 0 1 2 3 4 5 6
```

The exchange file, editable scene and previews go to `.local/east-davis/`. Neither the website nor the test suite needs Blender. In Blender, web coordinates [east, up, south] become [east, north, up]. The saved file opens on Little Palm. The other cameras, numbered 1 to 9, cover Bay Isle, Bank OZK, the approach to Biscayne, KIKI, two overviews, a view along the boulevard from each end and an aerial over the Village. Each building is a collection named by address and look. Its custom properties hold the research id and name, the dated views it was matched to and the confidence levels.
