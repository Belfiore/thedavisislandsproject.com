# Prompt: make the 3D map look like the real Davis Islands

How to run it:

1. Start a new session on `Belfiore/thedavisislandsproject.com`, paste everything below the line, and ask for phases 1 and 2 of section 8.
2. Run each later phase in its own session. Paste the same text and end your message with: "Do phase N only. Make visuals look better."
3. Keep that last sentence word for word. Anthropic's guide for Opus 5.6 says the model keeps 3D scenes simple unless asked for more, and that this sentence, placed in the message that asks for the work, improved most visuals. It also used about 15 to 40 percent more output tokens and took considerably longer.
4. Use high effort for phases 3 and 5, where the agent compares its pictures with photos. Medium is a sensible start for the rest.

---

Make the 3D map on `/explore` and `/village` look like the real Davis Islands, today. The test is simple: someone who lives there should recognise their own street, their own building and its color without reading a label.

Most of the island currently fails that test. Buildings are plain blocks in colors picked at random, trees are planted by a formula, fences and pools do not exist, and the bridges lie flat on the water.

## How to read this prompt

The items below are examples of a standard. They are not the full scope. I listed what I noticed in a few minutes. For every item, ask what kind of mistake it is, then find and fix every other case of that mistake on the island.

- "The tennis courts have no nets or fences" means every sports surface, playground, dog run, pool deck and secure site needs its real equipment and enclosure.
- "Villa de Leon is pink" means every building's color has to be right, not only that one.
- "These townhomes have gaps" means every attached row on the island has to be checked.
- "The Mirasol pool is missing" means every pool is missing, and so are the parking lots, driveways and patios.

Section 6 is the audit that finds the rest. It is required work, and a third of the effort should go there.

Accuracy is half of this. The other half is that the map should look beautiful. Make visuals look better. Do not stop at the simplest version that satisfies an item: anything a visitor can zoom in on should hold up at that zoom. Section 5H says how.

## 1. Why it looks wrong: causes already found

I had the code, the data and the rendered map checked before writing this. Fix these causes, because patching single buildings will not get there. Confirm each one yourself first.

| What you see | Cause | Where |
| --- | --- | --- |
| Random colors | `dress()` picks wall and roof tones by hashing the building's id. No real color is stored for anything outside the Village fronts | `src/atlas/street/surround.ts` |
| Blank houses | Only buildings of 3+ storeys, or tall and broad ones, get windows (`glazed()`). About 1,570 of the 1,885 buildings outside the Village are bare walls | `surround.ts` |
| Identical windows | `glaze()` repeats one flat rectangle every 3.4 m on every wall | `surround.ts` |
| Trees in the wrong place | Only 1,025 trees, around the Village, come from lidar. The other 4,012 oaks and palms, and all the hedges and shrubs, are planted by a rule. Some of their crowns cover the tennis courts | `src/atlas/flora.ts` (`planting`), `data/scene/canopy-2026.json` |
| Two pools on the whole island | The OpenStreetMap query for pools covers one small box around the Roy Jenkins Pool | `scripts/detail.overpass` |
| No fences, walls, gates, parking lots, mangroves, beach or dog park | They were never requested from OpenStreetMap, and the extract drops tags such as `sport`, `bridge` and `layer` | `scripts/base.overpass`, `scripts/detail.overpass`, `scripts/extract.py` |
| Flat, broken bridges | Roads are drawn as ribbons at one height, and the extract drops any road with no point on the island. One span lies at water level, the other stops in the middle of the water, and Bayshore Boulevard is not drawn at all | `src/atlas/geometry.ts`, `scripts/extract.py` |
| Gaps in the townhomes | The City drew each unit as its own outline with a 1.1 to 2.2 m gap. Each unit then got its own random roof, which is why one end is black and the other orange | `data/scene/island-2026.json`, `data/scene/buildings-2026.json` |
| Wrong massing on landmarks | The lidar summary holds three heights per building, so towers and stepped roofs are placed by a formula (`tiers()`) | `surround.ts` |
| Stranded boats | Trailers are scattered over open grass because the parking lot was never mapped | `trailerPark` in `src/atlas/marina.ts` |
| Terminal looks like a shed | `city-318208` is dressed as one of the airport hangars, though its outline is distinctive | `hangars` in `src/content/landmarks.ts` |

## 2. Rules I am changing

`DECISIONS.md` and some tests forbid parts of this work. They were written when no source for colors or materials was in the repository. As the owner, I am replacing these rules for the present-day scene:

- "No tile", "No named covering" and "No colour from the air". Real roof materials and colors are now wanted.
- "Colouring buildings from the County roll" being rejected. The County's building records list exterior wall and roof cover, as `research/datasets/architecture/hcpa-building-characteristics-2026-12-16.csv` shows for the Village. Use those fields for the whole island.
- "No choice is made from anything known about a particular house." The aim is now the opposite.
- The plainest possible 220 East awning. Find the real one and draw it.
- Bringing in a public-domain aerial, a new OpenStreetMap extract and new lidar readings. All approved.

Write each change into `DECISIONS.md` with the date. Change the tests that enforced the old rules so that they enforce the new ones. `tests/dressing.test.ts` is the main one: it requires walls and roofs to use only the random palette. Do not delete a test just to get a pass.

These rules stay:

- Every real detail carries its source, date and confidence in the data. Where nothing is known, use a believable default marked `estimated`, never one presented as fact. Keep this out of the map's own interface.
- What I say in this prompt counts as a source: record it as "owner, December 2026". Take exact positions from the aerial or lidar.
- Do not edit anything under `research/`. New facts go in `data/scene/`.
- No owner names, folios or street addresses in published files. No large images, point clouds or downloaded photos in Git. Street-level photos are for looking at, never for textures.
- Present day only. Earlier years must look exactly as they do now.
- The storm replay on `/storms` uses the same buildings (`src/components/storms/storm-scene.ts`). It must still work and still run well.

## 3. Step 0: get the references first

You cannot match real buildings without seeing them. Before writing any drawing code, check that you can reach these, and ask me to allow all the blocked ones in a single request:

- `overpass-api.de`: OpenStreetMap. Already allowed, but it was dropping connections on December 21 and 22, 2026.
- `arcgis.tampagov.net`: City building outlines, sidewalks, parking and tree inventory
- `rockyweb.usgs.gov`: 2025 lidar tiles, listed in `scripts/scene/fetch.py`
- `imagery.nationalmap.gov`: USGS/USDA aerial, public domain, used by `scripts/scene/check.py`
- `maps.hillsboroughcounty.org` and the Property Appraiser's site: wall material, roof cover, pools, docks, fences, storeys
- `commons.wikimedia.org`, `upload.wikimedia.org`, `en.wikipedia.org`, `digitalcommons.usf.edu`: licensed photos
- A street-level source such as Mapillary for wall colors, doors, balconies and awnings

If the aerial and street-level photos stay blocked, do the work that does not need them (section 4, and whatever parts of 5B and 5D the lidar alone supports), then stop and tell me exactly what is missing. Do not fill the gap with invented colors.

The lidar tiles are large (about 5 GB in total). Download one, crop it to the island, save the summary and delete the raw tile before the next.

## 4. The interface over the map

Files: `src/atlas/island-time.tsx`, `src/atlas/atlas.tsx`, `src/atlas/atlas.css`.

1. **Remove the "Today · ±5 m" box** at the top left, and the matching "Modern map" note in the Village view. Keep the note for earlier years, because it holds the key to the hatching. The accuracy figure stays in the sidebar's year panel.
2. **Replace the time-of-day control with one compact bar** at the top left that is always visible: the time, a slider and a "Now" button in a single short, wide rectangle. Dragging changes the light immediately. "Now" returns to the live time in Tampa. Nothing opens or closes, so no X is needed.
3. **Remove from that control:** the Dawn, Morning, Lunch, Afternoon, Sunset and Night buttons, the date row, the Map life switch, and the sentence that begins "The buildings are today's on every date". Movement is always on, except for visitors whose device asks for reduced motion. Keep `?at=` and `?life=0` working in the address, since links and tests use them.
4. **Make the year timeline much longer.** It squeezes 1879 to 2026 into about 4 pixels a year in a 1,100-pixel window, so a small drag jumps years. Build a ruler wider than the screen that slides under a fixed marker, with at least 14 pixels a year on desktop and 18 on a phone. Label the years, mark the dated records on it, and merge in the separate row of year buttons above it so there is one timeline. Dragging, trackpad, arrow keys, Page Up/Down and Home/End must all work.

Check all of it at 1440 by 900 and 390 by 844. Touch targets are at least 44 px, and nothing covers the map's own buttons.

## 5. The island itself

### A. Buildings

Create `data/scene/looks-2026.json`, keyed by building id: wall color and material, roof color, material and form, storeys, balconies, awnings, porches, garage doors, chimneys, rooftop equipment, and the source, date and confidence of each. The renderer reads this first and falls back to the default only where a field is empty.

Work in three tiers:

1. **Landmarks and everything on Davis Boulevard, East Davis and Columbia Drive.** Model each by hand from photos: true massing, towers, arches, balconies, trim, courtyards, entrances and signs. At a minimum: Villa de Leon, the Mirasol, Palace of Florence, the Palmerin, the 1925 Administration Building, Bay Isle, the fire station, Garden Club, Junior League, tennis clubhouse, Roy Jenkins Pool, yacht club, marina buildings and Tampa General.
2. **Every apartment block, townhome row, condo and shop.** Individual colors, roof, balconies, window layout, stairs, parking and pool.
3. **Every house.** Roof color sampled from the aerial inside its own outline. Roof and wall material from the County record. Wall color from street-level photos where one exists. Front door, garage, windows, porch, driveway, pool, dock and fence placed to suit that lot, with the front facing its street. Vary the window type with the era of the house: a 1926 Mediterranean, a 1950s ranch and a 2015 build should not share windows.

Known cases to get right first:

- **Villa de Leon** (also called the Spanish Apartments and Ponce de Leon), 16 Davis Boulevard, `osm-522963576`. It is rose pink with white trim, a barrel-tile roof, white French balconies, a balustraded loggia near the top, and a square tower with three arched openings under its own tile roof, around a courtyard with a fountain. The map draws it beige, two storeys, with no tower. The lidar already shows a top of 16.5 m against a main roof near 10.8 m. Reference: the Commons photo credited in `research/datasets/landmarks/landmarks-media.csv` as `ast-9517`.
- **The Mirasol**, 84 Davis Boulevard, `city-169177`. Its upper floors are placed by formula. Rebuild it from lidar points and photos, with its pool, site walls, docks and real colors.
- **The eight townhomes** east of the Village: `city-51680`, `city-374119`, `city-187107`, `city-388606`, `city-21645`, `city-83776`, `city-238060`, `city-244095`. County records show eight adjoining units, all built in 1997, with two larger ends. Draw one continuous building with shared walls, one matching design and one roof scheme. Then check the rest: there are 24 groups of three or more buildings standing less than 2.6 m apart (117 buildings), some attached and some not. Decide each from parcel lines, year built and the aerial. `DECISIONS.md` already closes shared walls in the Village; extend that approach.
- **220 East Davis**: the awning is missing on its left-hand side. The survey records a dark canopy over the front patio with string lights.
- **Shop roofs**: air-conditioning units, ducts, vents, conduit and cables, parapets, drains, hatches and the backs of signs. Place them from the aerial and lidar where they can be seen.
- **Windows everywhere**: frames, sills, some depth in the opening, varied sizes, doors and shopfront glass. **Balconies**: real slabs and railings wherever the building has them.

### B. Bridges

- Build both bridges to and from Bayshore Boulevard as raised structures: sloped approaches, deck thickness, beams, piers in the water, railings, sidewalks, lane markings and lamps. Each carries one direction of traffic.
- Take the deck profile from the 2025 lidar. As a check, Tampa's city code lists clearances of 9.8 ft at the north bridge and 13.1 ft at the south bridge above mean high water. The code sits at library.municode.com, chapter 14, article V.
- Carry the roads across to Bayshore and draw that landing properly: the boulevard with its median, the balustrade seawall and wide sidewalk, the junctions, and simple massing for the buildings behind.
- Cars, cyclists and walkers must follow the slope and carry on along Bayshore instead of vanishing at the end of the span. Pedestrians and bikes are currently kept off the bridges in `src/atlas/life/traffic.ts`; allow them where there is a real sidewalk. Golf carts stay off. Small boats may pass underneath.
- Do the same for the small Davis Boulevard bridge over the canal, and any other crossing.

### C. Fences, walls, courts and fields

- **Tennis complex, 59 Columbia Drive:** eight clay courts and a practice wall. Stand real nets on posts. Add tall windscreened chain-link fencing with gates, benches, light poles and the clay run-off around the lines. Courts that sit side by side share one enclosure. Move the trees off the courts.
- **Baseball field:** clay infield and mound, bases, foul lines, backstop, dugouts, outfield fence, bleachers, scoreboard and lights, in the shape the aerial shows.
- **Every other field, court and playground:** the right markings, goals, equipment, surfaces, paths and shade.
- **Fences and walls across the island:** the Mirasol, apartment courts, pool enclosures, private garden walls and hedges, marina gates, hospital grounds. Take them from OpenStreetMap barriers, the County's extra-feature records and the aerial. Build one reusable kit: chain-link, windscreen, picket, stucco wall, wrought iron, wood, gate.

### D. Trees, plants and water

- Read every tree on the island from the 2025 lidar: position, height and crown width, as already done around the Village. Use the City tree inventory for species where it exists. Turn the planting rule off wherever lidar covers the ground.
- Make the species recognisable: live oak, royal palm, sabal, Canary Island date palm, mangrove, and flowering trees where recorded.
- **Water:** less uniform. Vary color with depth and distance from shore, and add wind patches, ripples in more than one direction, wakes, shallows, foam at the seawalls and calmer water in the basins and canals.
- **Ground:** real parking lots with stalls, driveways, medians, planting beds, and lawns that are not one flat green.

### E. The south end

- **Yacht club:** its gate and fence across the end of the road, and the clubhouse, docks and dry-storage yard as they really are.
- **Beach and dog park:** a band of mangroves behind the beach. Redraw the sand, the fenced dog runs with their double gate, the fence running into the water, the wash station, shade and parking from the aerial.
- **Boat ramp:** the ramp lanes, floating docks with hinged gangways and pilings, the wash-down area, and the paved trailer lot with marked long stalls. The map has a basic ramp and two piers between ways `624251703` and `624251704`.
- **Boats on trailers belong behind trucks.** Hitch every trailer in the lot to a pickup or stand it in a marked stall. Add moving truck-and-trailer rigs that come over the bridge, drive down to the ramp, back a boat in, park and later leave. The trailer has to swing correctly in corners.

### F. Peter O. Knight Airport

- Draw the terminal to its real shape. The City outline `city-318208` appears to be it: 426 square metres, 39 corners, angled ends and a narrow walkway off one side, linked to `city-350201`. Confirm against the aerial, then model its actual roof, glass, entrance, canopy and colors, and stop dressing it as a hangar.
- Add the perimeter security fence with its gates, following its real line.
- Check the hangars, aprons, tie-downs with parked aircraft, fuel area, beacon, windsock, signs, parking lot and runway lights against the aerial.

### G. Life

- At busy hours, show at least twice as many people walking and three times as many cycling as now, on real sidewalks, the trail, the bridges, Bayshore, the Village, the parks and the beach. Raise `rates.foot` and `rates.cycle` in `src/atlas/life/traffic.ts`, and `room` in `src/atlas/life/index.ts` to match, or the extra ones will not be drawn.
- Vary them: clothes, runners, strollers, children, dogs, groups. Put people in places too: playing tennis, on the ball field, at café tables, in the pool, on the dog beach, on the docks. Keep the day and night rhythm.

### H. The look of the picture

**Where the gain is.** In December 2026 a throwaway build turned on contact shading for the map, with a stronger sun and cooler shade. The picture barely improved. What makes it look cheap is bare walls, a handful of roof colors, one flat green for the ground and near-identical trees. Spend the effort on form, color, materials and ground first, and on light last.

**Do not ship any of these:**

- A house with no door or windows, or a wall with one dark rectangle repeated at even spacing.
- A street where every roof is one of the same few colors.
- The same tree at different sizes side by side, or a crown that reads as dark green noise with a jagged edge.
- One flat green running from the road to the seawall.
- A building that meets the lawn in a hard line, with no path, step, planting bed or driveway.
- The same pale band along every road. Draw a real curb and sidewalk, at the real width, where one exists.
- The same two gray boxes standing in for the equipment on every flat roof.

After the first finished block, look at which shortcuts you used instead and add them to this list.

Added after the first finished block, December 2026:

- An eave that wanders in small steps because the lidar was copied corner by corner. A straight eave is drawn straight.
- A garage door in the middle of the front, or a front door the front walk does not lead to.
- A tall blank wall between two levels of a roof.
- A shadow under a tree that is one solid dark disc, with no light coming through the leaves.
- Every crown of a kind as the same closed ball. Old live oaks are wide, open and uneven.
- Shrubs as a row of dots at even spacing.
- A street whose gray changes in a hard line at every junction.
- An arrow or a word painted on a street that has come out as loose white scraps.
- A drive or a deck with a ragged edge where a tree hid it in the aerial.
- White that has turned cream or pink, and gray that has turned brown, from the warmth of the light.

**Materials.** Barrel tile, flat tile, shingle, metal and flat membrane roofs must differ in shape and sheen, not only in color. So must stucco, siding, brick, glass, water, sand and asphalt. The map's lit surfaces are almost all plain matt today.

**Trees.** Give each species its own outline, several greens, lighter tops, soft edges and a visible trunk and limbs.

**Light.** Warm sun, cooler shade, and buildings that sit in the ground. The contact shading in `src/atlas/occlusion.ts` runs only on the street walk; three.js supports it for the map's parallel camera too. Keep it on the map only if the gain is worth the frame time. `tests/light.test.ts` fixes the daylight values. You may change them for the present day if recorded wall colors still look right on screen and earlier years do not change.

### I. How to check your own pictures

- **Ask for the best picture.** A machine with no graphics card drops to the plainest level: blob trees, no surface grain, still water. Cloud sessions are such machines. Add `atlaslevel=0&at=fixed&life=0` to the address for every review picture and allow about 40 seconds a view. Before each pull request, also look at levels 1 to 3, which many visitors will get.
- **Match the reference.** Use the same angle, crop and scale as the photo or aerial, side by side. Keep the long edge at or under 2,576 pixels, because larger images are shrunk before you see them. Crop and enlarge the parts that matter, and measure instead of guessing.
- **Work in rounds.** Write a numbered list of what differs, worst first. Fix it, take the same crop again and compare. Do at least three rounds on every tier 1 building. When tuning light or materials, change one thing at a time.
- **Use a fresh reviewer.** For each landmark and the finished block, give a separate agent only the reference and the render, and ask what differs. Do not tell it what you changed or what you think of it.
- **Brief every helper fully.** A helper agent sees only its own brief. Include the sentence "Make visuals look better.", the list above, the reference and these checking steps.

## 6. The audit that finds what I did not list

1. Divide the island into the 400 m squares the renderer already uses. For each square, put the aerial beside a top-down render at the same scale, then beside two angled views.
2. Go through every square with this checklist: building shape, height, roof form, roof color, wall color, windows, doors, balconies, awnings, rooftop equipment, attached or detached, pools, patios, docks, fences, walls, gates, driveways, parking, paths, trees, hedges, fields, signs, lamps, shoreline, and anything in the aerial that is absent from the map.
3. Log every mismatch in `docs/pull-requests/atlas-fidelity-2/audit.md` with the square, what is wrong, the evidence and the outcome.
4. When a mismatch appears twice, fix its cause across the island.
5. Run the whole audit again after the fixes. Finish when a full pass finds nothing obvious, or when what is left needs a photo or access from me.
6. Judge the look of every square as well, against section 5H, by day and at night.

## 7. Speed

The map must stay smooth. Use instances for fences, windows, balconies, trees and people. Draw detail only close up, with simpler forms further away. Build new pieces in idle time, as the code already does. Measure with `scripts/profile-atlas.mjs` before and after, at both screen sizes and all six bookmarks. If a view gets more than 15% slower, make it cheaper before moving on. Say plainly which numbers come from software rendering.

## 8. Order of work

Read `AGENTS.md`, `docs/atlas-fidelity-plan.md`, `DECISIONS.md` and the Next.js guide in `node_modules/next/dist/docs/` first. Then work in these phases, each on its own branch with its own pull request. If my message names a phase, do only that one. If an earlier phase is not merged yet, branch from its branch. Do not merge or deploy.

1. Interface changes (section 4). These need no outside data.
2. References and data: new extracts, lidar trees and roofs, `looks-2026.json`, the audit's first pass.
3. Two finished places, to set the standard before anything is repeated across the island: Villa de Leon with its courtyard, street and neighbours, and one ordinary residential block (`/explore?cam=-260,330,11,40,50`). Finish everything in both: buildings, roofs, windows, ground, trees, fences and light. Show me each beside its reference and wait for my yes before starting phase 5. Phase 4 does not depend on it.
4. Bridges and Bayshore.
5. Building system at the standard of phase 3: colors, roofs, windows, balconies, attached rows, then the other tier 1 landmarks, then tiers 2 and 3.
6. Fences, courts, fields, pools, parking, trees and water.
7. South end, airport, boats and people.
8. Second audit pass, fixes and performance.

Use parallel agents where the files do not overlap, and agree on the data format first.

Keep a checklist of every item in the phase in `docs/pull-requests/atlas-fidelity-2/checklist.md` and update it as you go. Do not end your turn to announce the next step, to offer to continue, or because a milestone is done. Put progress notes beside your next action and keep going. Stop only when the phase is finished, when you need my yes on the two finished places, when missing access blocks everything that is left, or before anything destructive.

## 9. Done means

- `npm run typecheck`, `npm test`, `npm run build` and `npm run test:e2e` all pass, with their results reported.
- You have looked at the rendered map yourself, at the best picture level, as section 5I describes. Tests passing is not proof that it looks right.
- Nothing on the "do not ship" list in section 5H is left in the places you worked on.
- Each pull request has before, after and reference images side by side for: Villa de Leon, the Mirasol, the eight townhomes, 220 East, the tennis complex, the ball field, both bridges, the airport terminal, the boat ramp, the dog beach, the yacht club gate and three ordinary residential streets. If a reference photo's licence does not allow it in Git, link to it.
- Each pull request states how many buildings have a real wall color, a real roof color and real windows, and how many are still estimated.
- `PROGRESS.md`, `DATA_SOURCES.md` and `DECISIONS.md` are current.
- You finish with a short list of what is still wrong and exactly which photo, address or access from me would fix each item.
