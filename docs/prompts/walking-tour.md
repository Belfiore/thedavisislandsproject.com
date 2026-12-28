# Feature prompt: rebuild `/tour` as a walking guide for the phone

Written 28 December 2026 from the live page and `main` at `128d635`. To run it, open Claude Code on this repository, use high effort, and say:

> Read `docs/prompts/walking-tour.md` and do everything below the line. Make visuals look better.

---

Rebuild `/tour` so that someone who has never been to Davis Islands can park, open the page on a phone, and finish the walk without once wondering where to stand, what to look at, or which way to go next.

The person using it is outdoors, in sun, on cellular, holding the phone in one hand and looking up from it often. They read for ten seconds at a time. Design for that person at 390 x 844 first. Desktop is where people preview the walk before they go, and it should look good, but it comes second.

At every moment the page answers four questions, in this order:

1. Where am I, and where exactly do I stand?
2. What am I looking at, and why is it worth stopping for?
3. What should I notice that I would have walked past?
4. Where do I go now, and how far is it?

Use the lists below as a standard, not as the full scope. Walk through the whole tour yourself in the browser, as that person, and fix whatever else breaks the experience.

Read `AGENTS.md` first, then the Next.js guides in `node_modules/next/dist/docs/` for the APIs you touch. Work on a feature branch and open a pull request. Do not merge or deploy.

## 1. What is wrong now

I checked these on the live page at phone size and in the code. Confirm them before you fix them.

| Problem | Evidence |
| --- | --- |
| The tour starts too late | Stop 1 begins about 1,460 px down, under four paragraphs, most of it golf cart rules. "What to look for" is about 2,600 px down, below the photo, the audio player and two buttons |
| The map is wrong | `src/components/tour/route-map.tsx` draws an invented blob for the island. Stops 1, 2, 3 and 5 sit in the bay. It has no streets, it joins stops with straight lines through buildings, and it is closed by default at the bottom of the page |
| A stop has no map of its own | Only a Google Maps link, which searches raw coordinates. It gives no directions |
| Nobody is told where to stand | Pins are building centers or site centers, and several fall inside a building |
| Directions to the next stop are hidden | They exist only as the last sentence of each audio clip. A person who does not press play never gets them |
| It opens on the wrong route | The default is the 18-stop cart loop, not the walk |
| The distance is misleading | "3.0 to 3.2 miles" matches the one-way walk from stop 1 to stop 18. My routing on the repo's street data gives about 3.1 miles one way and about 3.7 with the walk back to the start. The full loop came out near 8 miles, not 6.1, but that figure is rough because stops 12 to 14 sit far from a street |
| The time is too short | 3.7 miles is about 75 minutes of walking before anyone stops. The audio alone adds about 17. "75 to 100 minutes" leaves almost no time to look. Two hours or a little more is honest |
| It starts where you cannot park | The page says to park near stops 17 and 18, but to start at stop 1, about 0.6 miles away |
| There is no ending | "Next" on stop 18 silently returns to stop 1 |
| One photo per stop | The compiled archive holds 830 rights-cleared photographs, including 55 tagged to the Mirasol and 41 to the Palace of Florence |
| Some photos do not help | Stop 10's file is only 400 px wide. Stop 15 shows a 1938 aerial, which nobody can match to a street. Stop 2 hotlinks a full-size Wikimedia original, and it failed to load in my test |
| At least one direction is wrong | Stop 1 says to look northwest for Tampa General. From that pin the hospital is east-northeast. Treat every compass word, "left", "right" and "across" in `src/content/tour.ts` as unchecked |
| Small layout faults | The "Walk, cart, or car" badge overlaps the stop title on a phone. The sticky bar takes about 130 px on every screen, mostly for a route switch people use once |

## 2. The shape of the tour

One screen, one job. The sequence is: **overview, then stop, walk, stop, walk, and so on, then finish.**

### Overview (the first screen)

A cover, not an instruction manual. Without scrolling on a phone it shows:

- A strong photograph and one sentence that makes a person want to go. The true story is good enough: people lined up overnight to buy lots that were still under water.
- Distance, honest total time, number of stops, and where it starts and ends.
- One main button: **Start the walk**. A returning visitor sees **Continue at stop 6** instead, with a quiet way to start over.

Below that:

- The real route map, with every stop numbered.
- **What you will learn**: three or four specific things, not general promises. For example: how two mud islands became a resort in about two years, how to spot what the 1920s builders borrowed from Spain and Florence, what was lost and what replaced it, and which building may be next.
- The stops in order, each with a thumbnail and the distance from the one before.
- **Before you go**: parking, restrooms, water, shade, the best time of day, and stroller or wheelchair notes. Say only what you can source, and leave out what you cannot.
- The choice between walking and cart, with walking as the default. Cart rules appear only to people who choose the cart. Carts may not use the mainland bridges, so check that the cart route never sends anyone onto them.

### Stop screen

In this order:

1. **Number, name, and one line on why you are here.** Under 20 words, and only true of this place.
2. **Stand here.** An exact public spot in words ("the west sidewalk of Davis Boulevard, across from the front stairs") with a map directly under it. See section 3.
3. **Look for these.** Three cues in the order the eye should take them. Each says where to point your eyes, what is there, and why it matters. Where a photograph shows the detail, put it beside the cue.
4. **Then and now**, plus the rest of the photographs. See section 4.
5. **The story**, in 80 to 130 words, with the best fact first.
6. **Before you leave.** One thing most people miss, or a small thing to do: find a detail, pace out a vanished building, turn around for a view.
7. **More history** behind a disclosure. This is where today's long text goes. Keep its facts.

Audio is one tap from the top of the screen, and it keeps playing while the person scrolls.

One main button stays within thumb reach at the bottom, and it names the next thing: **Walk to the Mirasol, 4 min**. Previous and the stop list are there but quieter. Moving on marks the stop visited, so there is no separate chore.

### Walk screen

- **You are here** and **Go here**, both named and both marked on the map, with the actual street route drawn between them.
- Distance and minutes.
- Short numbered steps using street names, turns and things you can see: which side of the street to be on, where to cross, and what tells you that you have arrived.
- **On the way**: one thing to look at during the walk. Legs longer than about five minutes need one. Good candidates come from the house records, the Village records and the detours.
- **Open walking directions** as the backup, using a Google Maps `dir` link with `travelmode=walking`, going to the standing spot and not to the building center.
- Main button: **I'm here**.

### Finish screen

What they saw, distance covered, one closing thought, the way back to the car if the route does not already end there, nearby places to sit down or eat in the Village, and links into `/explore`, `/stories` and `/timeline`.

### Where to start

Make the walk begin and end where people can park. My recommendation is the public lot at Marjorie Park (OpenStreetMap way 263659980, tagged `access=yes`, near 27.93378, -82.45618), in this order: Marjorie Park, Tampa General, the bridges, Villa de Leon, the Administration Building, Aegean Avenue, Palace of Florence, the Mirasol, D.P. Davis's villa site, Merry Makers Club, the Coliseum site, the Village, the Palmerin, the pool, and back to the park. By my routing that is about 3.6 miles.

Marjorie Park is also a good opening scene: downtown across the channel, and the ground under your feet that did not exist before 1924. Move the origin story there and let the bridge stop be about the bridge. Confirm that the public may park in that lot, and for how long, before the page says so. If you cannot, use the nearest place you can confirm and explain your choice in the pull request.

Give the stops new running numbers for the new order, and address them by slug (`/tour#mirasol`). Keep old `#stop-7` links pointing at the same places they did before. Make the browser's back button move back one screen, and restore the exact screen after a reload.

## 3. The map

Draw it from the site's own data so that it matches the design, loads instantly and needs no key. Do not add a map library or a paid service.

- `public/atlas.json` has the real land outline, building footprints, parks and streets, from OpenStreetMap.
- `data/scene/features-2026.json` has 441 road lines with their names, sidewalk tags and one-way tags, plus 301 crossings.
- `data/scene/streets-2026.json` has measured sidewalks.
- `src/atlas/life/roads.ts` already routes people on foot over these streets. See whether it can be reused before you write another router.

Add a compile script to `npm run catalog` that writes a small file holding only what the tour needs. Do not send the 687 KB atlas to a phone. No WebGL.

Every stop map shows real streets with names, building footprints, the subject filled in terracotta, a pin at the standing spot, and a cone showing which way to face. Walk maps show A, B and the route along streets and crossings. North is up, with a small arrow and a scale. Tapping opens it large, with pan and pinch. Credit OpenStreetMap.

Add an opt-in **Show where I am** button. It asks permission only when tapped, draws a blue dot with an accuracy ring, and gives the live distance to the next standing spot. The location stays on the phone: it is not stored, logged or sent. If permission is refused or the signal is poor, everything else still works.

Each distance, time and total on the page comes from this routed data. None is typed by hand.

## 4. Photographs

Aim for four to six good ones at each stop, and at least three wherever the archive allows it. Choose pictures that change what a person sees when they look up. Do not pad with near duplicates.

For each stop try to get: the place in its first years, the closest match to the view from the standing spot, a detail or interior the public cannot see from the street, and something with people in it.

- Use `photosForLandmark(slug)` in `src/content/photo-archive.ts`. The bridges, Aegean Avenue, West Davis Boulevard and the marina need a search by title as well, because the tags are incomplete.
- Good ones I saw: the Mirasol under construction in August 1925 (`ast-9510`), a 1926 view down the boulevard with the Palmerin, Mirasol and Palace of Florence together (`ast-9516`), the temporary wooden bridge (`ast-9524`), the lounge and reception hall inside the Merry Makers Club (`ast-9502`, `ast-9503`), and swimmers at the pool (`ast-13274`, `ast-13275`).
- Look at each photograph before you use it. Some archive titles and dates are wrong or in dispute.
- Every picture has a caption that says what to look at, plus its year, credit and source. A 2007 photograph is labeled 2007, not "today".
- **Then and now** is a side by side pair or a slider, used only when the two views really match. For demolished places, say "Hold this up to the townhouses in front of you" and mark the old footprint on the map only where the record supports it.
- Swipe between pictures, tap to enlarge. Reuse `src/components/gallery/` and `src/components/viewer/`.
- Request sizes that fit the screen, reserve the space so that the page does not jump, load the next stop's first picture early, and show a clean fallback on failure.
- Show nothing that is link-only or unsettled, and no Google imagery saved as a file.

The archive has no recent photograph for the bridges, the Administration Building, the Mirasol, the Merry Makers Club, the pool, Marjorie Park, or the Coliseum and Country Club sites. Do not fill those gaps with generated images. Write `docs/tour-shot-list.md` for Seb instead: for each stop, the exact place to stand, which way to face, what to include and the best light, in the style of `research/datasets/village-media/PHOTO_SHOT_LIST.md`. Build the page so his photos drop in later without code changes.

## 5. The writing

Every stop has to earn the walk to it. Find the one surprising, true thing about each place and open with that. Give each stop a different angle, so the set reads as one story: the sale, the build, the style, the crash, the people, the losses, the water, and what is at risk now.

Write like a neighbor who knows the island well. Short sentences, plain words, no brochure language, no "nestled", no "step back in time". Give a number only when a person can picture it. Addresses, register numbers and square footage belong under More history. The site's tests forbid em dashes and en dashes, so use neither.

This is the level of detail I want. The facts come from the current page. The standing spot is my reading of the map and needs checking.

> **Palace of Florence**
> *Most of the island pretended to be Spain. This building pretended to be a medieval palace in Florence.*
>
> **Stand here:** The west sidewalk of Davis Boulevard, across the street from number 45. Face the front stairs.
>
> **Look for these**
> 1. **Start at the roofline.** The notched edge is a battlement, the kind that shielded archers on a fortress wall. Here it guarded winter tenants.
> 2. **Drop to the two corner towers.** They frame the front the way a castle gate would.
> 3. **Finish at the stairs.** You climb to the door. The entrance was meant to be a performance.
>
> **Before you leave:** Look south down the boulevard for the taller tower. That is the Mirasol, and it is where you are going.

Rules for facts:

- Use what is already in the site and in `research/`. If you add a claim, cite its source. If sources disagree, say so briefly. Do not invent anything to make a stop more interesting.
- Check anything that may have changed. The Mirasol matters most. The page says a demolition permit was filed in October 2026 and began a 28-day review. That window has passed. News reports from early October also say city staff applied for landmark status, which the page leaves out. Find out what happened, date the statement on the page ("As of December 2026"), and confirm that the building is still standing. The marina's street number also needs checking: the page says 97 Columbia Drive, and a listing I found says 115.
- For private homes, the standing spot is on the public sidewalk or street edge, and the note about that sits beside it.
- No standing spot may be in a roadway, on private land, or behind a fence. Parts of Davis Boulevard are tagged 35 mph, so route people to crossings.

Rewrite each audio script to match its new screen: 60 to 90 seconds, beginning with where to stand and face, and pausing for the person to look. Take the walking directions out and put them in a separate short clip for the walk screen, so that walkers never hear cart directions. Today stop 10 reads out both. The browser's voice stops on many phones when the screen locks, so do not promise otherwise. Structure the player so that recorded files can replace it later.

## 6. Look and feel

Keep the site's design: Newsreader, DM Sans, warm ivory, forest green, muted terracotta. It should feel like a beautiful small guidebook, not an app dashboard. Photographs and maps carry the page. Avoid boxes inside boxes, rows of badges and decorative icons.

- Body text at least 17 px, contrast that holds up in sunlight, tap targets at least 44 px, nothing important hidden behind a gesture.
- Respect the phone's safe areas, so that the bottom button clears the home bar.
- Slim progress at the top ("6 of 14") that opens the list of stops. The route switch moves to the overview.
- Transitions are quick and quiet, and off when reduced motion is set.
- Works with a keyboard and a screen reader. Each map has a text equivalent, and the written directions are that equivalent. Focus moves to the new heading when the screen changes.
- The stops and directions are readable in the HTML before JavaScript runs.
- If the signal drops mid-walk, screens already opened and all the text and maps still work.

On desktop, put the map and the stop side by side and let the map stay in view.

## 7. Checks

Update `tests/tour.test.ts` and `tests/browser/tour.spec.ts` to match the new design. Several of today's tests lock in the old headline, pins, order and link format. Change those on purpose and say so in the pull request. Do not weaken the checks on facts, credits or dashes.

Add tests that prove:

- Every stop has a standing spot, a direction to face, a reason to be there, three cues, and photographs with credits, or a recorded reason for having fewer than three.
- Every standing spot is on land, outside every building footprint and close to a sidewalk or path.
- Every leg has a route along streets, written steps, a distance and a time, and the totals on the overview equal the sum of the legs.
- Compass words in the copy agree with the coordinates.
- Old `#stop-N` links reach the right place, and progress survives a reload.
- The whole walk can be completed at 390 x 844 using only the main button, from overview to finish.
- Nothing scrolls sideways at 360, 390 and 430 px, and there are no serious axe violations.

Then do the walk yourself. Go through every screen at 390 x 844 and look at screenshots of all of them. At each one ask: if I were standing there with no other information, would I know what to do? Is there a real reason to be here? Fix what fails, and look again.

Run `npm run typecheck`, `npm test`, `npm run build` and `npm run test:e2e`. Update `PROGRESS.md`. In the pull request include before and after phone screenshots, the table of legs with distances, and a list of everything that needs a person on the ground: standing spots, crossings, sightlines, parking and restrooms. You cannot verify those from data, so say so plainly.

## 8. Decisions already made

Go ahead on these without asking. List them in the pull request so that Seb can change them.

- Walking is the default route. The cart loop stays, with the same screens.
- The walk starts and ends at Marjorie Park if the parking checks out.
- All 14 walking stops stay. Tampa General is marked optional, with the distance saved by skipping it.
- No accounts, no analytics on location, no new paid services.
