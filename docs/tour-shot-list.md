# Shot list and ground check for the walking tour

December 28, 2026. For Seb, to take along on one walk. Two jobs at each stop: take the pictures, and check what the page says against what is there.

**Nobody has stood on these spots for this page.** Every standing spot, crossing and direction was worked out from measured sidewalks, building outlines, crossings from OpenStreetMap and the County's aerial photograph, and a laser survey from January 2025. Google Street View could not be opened from where the page was built. Treat the whole page as unproven until somebody has walked it once with the phone in hand.

9 of the 18 stops have no photograph from this century. The rest have one from 2007 to 2024, and each is labeled with its year.

## Before the first stop

These matter more than any picture.

- **The parking lot at Marjorie Park.** The page starts there and says it is public. That rests on one tag in OpenStreetMap (way 263659980, `access=yes`). Read the signs. Is it open to everybody? Is there a time limit? How many spaces are there? The page says about a dozen. If it turns out to be private or short, change `start` in `src/content/tour/walks.ts` and the first tip in `src/content/tour/visit.ts`.
- **The second lot,** at Davis Islands Park, 155 Columbia Drive. Same questions.
- **The restroom** at Davis Islands Park. Is it there, is it open, and when? The City lists it and one review says there is none.
- **Water.** Is there a drinking fountain anywhere on the way? The page says we found no record of one.
- **Curb ramps.** The City's records do not say which corners have them. Note each corner without one, and the page can warn people with strollers and wheelchairs.

## Crossings to try

The marked ones were read from OpenStreetMap, or from white bars seen in the laser survey of January 2025 and the County's aerial photograph of 2022 to 2023. For three of these we found no marked crosswalk, and the line simply goes straight over: Arbor Place at Columbia Drive, Danube Avenue at West Davis Boulevard, and Columbia Drive at Bosphorous Avenue. Five side streets that are not in this list have none either: Bering Street at Davis Boulevard, Aegean Avenue near Davis Boulevard, and Bosphorous, Barbados and Biscayne avenues where the walk crosses them along Danube Avenue.

- Columbia Drive at Arbor Place, then across Arbor Place.
- The two crosswalks at the top of Columbia Drive, with the small island between them. Is there a signal? Does hospital traffic stop?
- Davis Boulevard at the end of Columbia Drive, to the water side.
- Davis Boulevard at Villa de Leon.
- Davis Boulevard at Arbor Place, in front of the Palace of Florence.
- The crosswalk where Davis Boulevard splits into East and West.
- Danube Avenue at West Davis Boulevard, crossed on the way to Davis's last house and again on the way back.
- East Davis Boulevard at Chesapeake Avenue.
- East Davis Boulevard just before Bosphorous Avenue, used twice.
- Columbia Drive at Bosphorous Avenue, to the marina side.

## On the way

These are looked for during the walks. An oak can hide any of them.

- La Torreta, the corner house with the square tower at Columbia Drive and Arbor Place.
- 58 Davis Boulevard, three stories with its narrow end to the street.
- 137 and 141 Danube Avenue, two small apartment buildings.
- 232 East Davis Boulevard, the Davis Islands Pharmacy. Does it still have a post office counter?
- The Garden Club, on Columbia Drive just past Bering Street.
- For the cart loop: the airport fence on South Davis Boulevard, and the old bank at 337 East Davis Boulevard.

## How to add a picture

1. Save it in `public/tour/` as `<stop>_<view>_<YYYY-MM>.jpg`, about 1,600 pixels wide. The stop is the short name in brackets below, for example `mirasol_front_2027-01.jpg`. Keep the phone's original outside the repository.
2. Run `npm run catalog`. The picture appears at that stop, after the old ones, with its month and year. No code has to change.
3. To write its caption, or to set it beside an old picture as then and now, add it to `public/tour/captions.json`:

```json
{
  "mirasol_front_2027-01.jpg": {
    "caption": "The same front in January 2027.",
    "alt": "The Mirasol from across Davis Boulevard, with palms in front of the tower",
    "credit": "Sebastian Belfiore",
    "pair": "ast-13335",
    "say": "Start with the arches at the doors, and count what is left."
  }
}
```

Only `pair` two pictures that were taken from the same side. Each stop below gives the one to match. Without a caption the page writes a plain one, and without a credit it prints "Davis Islands Project".

A recorded voice can replace the phone's own the same way: `public/tour/audio/mirasol.mp3` for a stop, and `public/tour/audio/palace-of-florence-to-mirasol.mp3` for a walk. The words to read are in `audio` in `src/content/tour/stops/` and `src/content/tour/walks.ts`. For the cart loop, put `cart-` in front: `cart-palace-of-florence-to-mirasol.mp3`. Its words are in `src/content/tour/drives.ts`.

## Taking them

- Stand on the pin. If the view is better a few steps away, take it from there and write down where. The pin should move, not you.
- Hold the phone level, sideways, square to the front. Get the whole building, sidewalk to roof.
- Leave out faces, number plates and children. These are people's homes, a school and an assisted living home.
- For a picture that matches an old one, open the old one on the phone first and line up a corner or a roof.

## The stops

The numbers are the walk's. Four stops are only on the cart loop.

### 1. Marjorie Park (`marjorie-park`)

- **Stand:** The end of the park lawn, past the tall palm, where the grass ends at the shrubs along the water. [27.93477, -82.45587](https://www.google.com/maps/search/?api=1&query=27.934775,-82.455868)
- **Face:** north, 0 degrees. Late morning to midday.
- **Match:** [March 16, 1925](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/6700), `ast-13554`. The page has no picture from this century.
- **Take:**
  - `skyline`: downtown across the channel, with a strip of the lawn at the bottom so that the ground shows.
  - `lawn`: turn round and take the flat lawn and the tennis courts.
- **Check:**
  - Can you see the channel and the towers over the shrubs?
  - How close is the edge of the seawall, and is there a railing?
  - Does the eight-story building at 39 Columbia Drive hide any of downtown?

### 2. Tampa General Hospital (`tampa-general`)

- **Stand:** The far edge of the little garden, with the garden behind you and the hospital across the driveway. [27.93724, -82.45978](https://www.google.com/maps/search/?api=1&query=27.937235,-82.459780)
- **Face:** north, 351 degrees. Late morning to midday.
- **Match:** [1958](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/21295), `ast-9306`. The newest picture on the page is from 2023.
- **Take:**
  - `front`: the hospital across the driveway, ground floor to roof.
  - `ramp`: the road that climbs to the emergency room.
- **Check:**
  - May the public stand in the little garden, and is its far edge clear of the driveway?
  - Does the ground floor look like columns and parking, or does a lobby face you?
  - Can you see the ramp ahead to the left?
  - Are any posts or sockets for the flood wall showing? If so they deserve a cue.
  - Is there a building site at 62 Columbia Drive, and does it close a sidewalk?

### 3. The Davis Islands Bridges (`bridges`)

- **Stand:** The sidewalk along the seawall, just past the concrete ramp. [27.93714, -82.46039](https://www.google.com/maps/search/?api=1&query=27.937135,-82.460393)
- **Face:** west, 290 degrees. Morning, with the sun behind you.
- **Match:** [September 16, 1938](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/17281), `ast-13354`. The page has no picture from this century.
- **Take:**
  - `outbound`: the bridge that leaves the island, with Bayshore behind it.
  - `landing`: where the other bridge comes ashore, which is where the Venetian Apartments stood.
  - `under-the-ramp`: the walk you came by, under the concrete ramp.
- **Check:**
  - Is the seawall sidewalk open, dry and lit, and is it comfortable under the ramp?
  - Can you see that the first stretch of the outbound bridge sits on a solid bank?
  - Is the water visible over the railing?

### 4. Villa de Leon (`villa-de-leon`)

- **Stand:** The sidewalk of Davis Boulevard, beside the crosswalk, across the street from the stucco apartment building at number 16. [27.93561, -82.45912](https://www.google.com/maps/search/?api=1&query=27.935615,-82.459122)
- **Face:** west, 261 degrees. Morning, with the sun behind you.
- **Match:** [April 21, 1931](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/9047), `ast-13399`. The newest picture on the page is from 2020.
- **Take:**
  - `side`: the plain wall across the boulevard, with the roofs stepping down toward the corner.
  - `corner`: from the corner of Adalia Avenue, matching the 1931 picture. Stay on the sidewalk.
- **Check:**
  - Do parked cars or palms hide the wall?
  - Can you see the white gates under the oak from the standing spot?
  - Is the building still pink?

### 5. The Davis Islands Sales Office (`administration-building`)

- **Stand:** The sidewalk across Davis Boulevard from number 30, the Seaborn Day School, a few steps toward the bridge from its front door. [27.93503, -82.45851](https://www.google.com/maps/search/?api=1&query=27.935034,-82.458510)
- **Face:** southwest, 234 degrees. An overcast day; the sun is never behind you here.
- **Match:** [November 17, 1926](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4352), `ast-13269`. The page has no picture from this century.
- **Take:**
  - `front`: the whole front with the round tower, matching the 1926 picture. After school hours, with no children in it.
  - `tower`: the tower alone.
- **Check:**
  - Does the pin clear the oak, so that you see the round tower? The laser survey says it does by about ten steps.
  - Are the arches under the tower roof still open, and is the outside stair still there?
  - How many round awnings are there, and are they still blue?
  - Can you see the half-round back wall from Aegean Avenue?

### 6. The Show Home and the Empty Lot (`aegean-avenue`)

- **Stand:** The east sidewalk of Aegean Avenue, across the street from number 36. [27.93444, -82.45902](https://www.google.com/maps/search/?api=1&query=27.934440,-82.459024)
- **Face:** west, 263 degrees. Morning, with the sun behind you.
- **Match:** [March 3, 1926](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4260), `ast-13495`. The page has no picture from this century.
- **Take:**
  - `number-36`: the house from across the street, matching the picture of March 1926.
  - `number-32`: the empty lot, with number 36 at the edge of the frame.
- **Check:**
  - Is the grille of round holes still beside the front door, and can you see it past the shrubs?
  - Is the lot at 32 still empty, or has building begun?

### 7. Palace of Florence (`palace-of-florence`)

- **Stand:** The west sidewalk of Davis Boulevard, across the street from number 45. [27.93418, -82.45802](https://www.google.com/maps/search/?api=1&query=27.934180,-82.458020)
- **Face:** northeast, 53 degrees. Afternoon, with the sun behind you.
- **Match:** [December 16, 1927](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/19467), `ast-13301`. The newest picture on the page is from 2013.
- **Take:**
  - `front`: both towers and the stairs between them.
  - `looking-south`: down the boulevard, with the Mirasol at the end of it.
- **Check:**
  - Can you see the stairs and the balcony between the two halves?
  - Can you see the Mirasol from here through the oaks?

### 8. The Mirasol (`mirasol`)

- **Stand:** The east sidewalk of Davis Boulevard, at the corner of Bering Street, straight across from the tower. [27.93161, -82.45651](https://www.google.com/maps/search/?api=1&query=27.931610,-82.456513)
- **Face:** west, 265 degrees. Morning, with the sun behind you.
- **Match:** [November 17, 1926](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4353), `ast-13335`. The page has no picture from this century.
- **Take:**
  - `front`: the whole front, square on, matching the picture of November 1926. **This is the first picture to take. It may be the last chance.**
  - `arches`: the doors and the low arcades.
  - `top-floor`: the set-back top floor.
  - `notice`: anything that is posted.
- **Check:**
  - Is it still standing? Are people living in it?
  - Is there a notice, a fence or a crew?
  - How many of the nine front arches can you see?
  - Is the townhouse project at 85 Davis Boulevard, which has a City permit, on your side of the street, and does it close the sidewalk?

### 9. D.P. Davis’s Last House (`west-davis`)

- **Stand:** The east sidewalk of West Davis Boulevard, just south of Danube Avenue, across from the open corner lot at 116. [27.92856, -82.45713](https://www.google.com/maps/search/?api=1&query=27.928556,-82.457134)
- **Face:** west, 278 degrees. Morning, with the sun behind you.
- **Match:** [October 7, 2007](https://commons.wikimedia.org/wiki/File:Tampa_DI_116_W_Davis_Blvd02.jpg), `ast-13703`. The newest picture on the page is from 2007.
- **Take:**
  - `lot`: the lot from across the boulevard, matching the 2007 picture.
  - `street-sign`: the sign that says Davis.
- **Check:**
  - Is the lot still open? Is anything left on it?
  - Can you read the street sign from the spot?
  - Is the point of land where the boulevard splits a comfortable place to wait?

### 10. The Merry Makers Club (`merry-makers`)

- **Stand:** The sidewalk across Danube Avenue from the front doors, before Chippewa Avenue comes in on the other side. [27.92820, -82.45572](https://www.google.com/maps/search/?api=1&query=27.928200,-82.455720)
- **Face:** southwest, 212 degrees. An overcast day; the sun is never behind you here.
- **Match:** [1926](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4323/), `ast-9501`. The page has no picture from this century.
- **Take:**
  - `front`: the front doors on Danube Avenue, matching the 1939 picture.
  - `looking-back`: from farther up Danube, matching the picture of June 1926.
- **Check:**
  - Is the spot across Danube Avenue on a sidewalk, and clear of driveways?
  - Do the two pointed arches, the thin columns, the urns and the slim tower survive?

### 11. Where the Coliseum stood (`coliseum`)

- **Stand:** The corner of Danube and Chesapeake avenues. [27.92451, -82.45316](https://www.google.com/maps/search/?api=1&query=27.924507,-82.453157)
- **Face:** southwest, 214 degrees. An overcast day; the sun is never behind you here.
- **Match:** [October 5, 1927](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4385), `ast-13204`. The page has no picture from this century.
- **Take:**
  - `corner`: the townhouses across the intersection, matching the picture of October 1927.
- **Check:**
  - Is the old photograph a fair match from this corner?
  - Is there a marker or a name on the townhouses that mentions the Coliseum?

### 12. The Village (`village`)

- **Stand:** The corner of East Davis Boulevard and Biscayne Avenue. [27.92630, -82.45310](https://www.google.com/maps/search/?api=1&query=27.926301,-82.453099)
- **Face:** west, 263 degrees. Morning, with the sun behind you.
- **Match:** [June 24, 1941](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/20395), `ast-9201`. The newest picture on the page is from 2007.
- **Take:**
  - `bay-isle`: the front of the Bay Isle Building, matching the picture of June 1941.
  - `courtyard`: the fountain, from the public walk.
- **Check:**
  - How many of the three little towers can you see through the trees?
  - Can you see the fountain from across the boulevard?
  - Is there somewhere public to sit?

### 13. The Palmerin Hotel (`palmerin`)

- **Stand:** The west sidewalk of East Davis Boulevard, a few steps up from Bosphorous Avenue. [27.92947, -82.45594](https://www.google.com/maps/search/?api=1&query=27.929470,-82.455940)
- **Face:** northeast, 44 degrees. Afternoon, with the sun behind you.
- **Match:** [October 6, 1928](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4600), `ast-13428`. The newest picture on the page is from 2007.
- **Take:**
  - `front`: the arches with the tower above them, matching the picture of 1926. No residents in it, please.
- **Check:**
  - Can you see the tower above the arches?
  - What color is it now? Is the Hudson Manor sign still up?

### 14. Roy Jenkins Pool (`roy-jenkins-pool`)

- **Stand:** The sidewalk on the water side of Columbia Drive, with the marina behind you. [27.92974, -82.45463](https://www.google.com/maps/search/?api=1&query=27.929740,-82.454627)
- **Face:** south, 179 degrees. An overcast day; the sun is never behind you here.
- **Match:** [1929](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/17296), `ast-13277`. The page has no picture from this century.
- **Take:**
  - `wall`: the long wall and the tile roof at the near end.
  - `gates`: the way in at the far end, with the steel swimmers.
  - `deck`: from the deck, if the pool lets you.
- **Check:**
  - Is the marina sidewalk open, and safe to stop on?
  - Are the steel swimmers still on the gates?

### The Lost Country Club (`country-club`)

- **Stand:** The sidewalk at the corner of Itasca and Luzon avenues. [27.92184, -82.45531](https://www.google.com/maps/search/?api=1&query=27.921835,-82.455310)
- **Face:** west, 279 degrees. Morning, with the sun behind you.
- **Match:** [1926](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4243/), `ast-9520`. The page has no picture from this century.
- **Take:**
  - `site`: the houses where the clubhouse stood.
  - `looking-south`: down Itasca Avenue toward the canal.
- **Check:**
  - Is there a sidewalk at this corner, and room to stop a cart?
  - These are homes. Is there anything here that would bother the people in them?

### Davis Island Yacht Club (`yacht-club`)

- **Stand:** Where the public road ends and the sign says private. [27.90822, -82.44793](https://www.google.com/maps/search/?api=1&query=27.908220,-82.447930)
- **Face:** west, 275 degrees. Morning, with the sun behind you.
- **Match:** [January 9, 2020](https://commons.wikimedia.org/wiki/File:Davis_Island_Yacht_Club_in_Tampa,_Florida_-_Eric_Statzer.jpg), `ast-9316`. The newest picture on the page is from 2020.
- **Take:**
  - `docks`: the masts across the basin, as long a lens as the phone has.
  - `gate`: the end of the public road.
- **Check:**
  - What do the sign and the gate say?
  - Is the sand on the basin side open to the public?
  - Is one of the three docks missing or being rebuilt?
  - Where can a cart stop without blocking the road?

### The Seaplane Basin (`seaplane-basin`)

- **Stand:** The patch of old concrete between Severn Avenue and the round basin. [27.91127, -82.44751](https://www.google.com/maps/search/?api=1&query=27.911270,-82.447511)
- **Face:** southwest, 227 degrees. An overcast day; the sun is never behind you here.
- **Match:** [July 14, 1953](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/22408), `ast-4254`. The newest picture on the page is from 2024.
- **Take:**
  - `ramp`: the concrete slab, from the road to the water.
  - `basin`: the bowl, with the point at the far side.
- **Check:**
  - Is the concrete still open to walk on?
  - What is left of the two small piers?
  - Is Dog Beach open?
  - Is there a safe place to stop a cart?

### Peter O. Knight Airport (`airport`)

- **Stand:** The airport side of the crossing on Severn Avenue, in front of the terminal. [27.91245, -82.45061](https://www.google.com/maps/search/?api=1&query=27.912450,-82.450615)
- **Face:** northeast, 23 degrees. Afternoon, with the sun behind you.
- **Match:** [Undated](https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/7427), `ast-13285`. The newest picture on the page is from 2016.
- **Take:**
  - `runway`: over the fence, with a plane in it if you are lucky.
  - `parking-lot`: where the old terminal stood, matching the old picture.
- **Check:**
  - Can you see the long runway from the crossing?
  - Does the old photograph line up with the parking lot?
