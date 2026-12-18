# Village photo shot list for Seb's own phone photos

Batch 98xx, 18 December 2026. For the 14 East Davis Boulevard buildings that have no photo we can show in the list. Today they show a name plate, with a live Street View behind **View street**.

Free modern photos were searched on Wikimedia Commons, Flickr, Openverse, KartaView and Panoramax. None was found for these 14 buildings (see `research/village-modern-photos/README.md`). Your own photos are the surest way to fill them.

## Licence and credit (proposed)

- Seb licenses his photos under **CC BY 4.0**, credit **"Sebastian Belfiore"**. Seb confirms this; nothing is licensed until he says so.
- CC BY 4.0 lets the site show, crop and resize the photos, as long as the credit is shown. It also lets others reuse them with credit. If Seb prefers to keep all rights, say so and the photos will be catalogued as "owner's photo, used with permission".
- Site note: the site's compiler (scripts/compile-village-media.mjs) currently accepts only public_domain and CC BY 3.0 for photos shown as open items. Until CC BY 4.0 is added there, Seb's photos would appear as credited links. This is an engineering change for Seb.

## How the photos will be ingested

1. Seb puts the photos in one folder (Drive, or a zip) and tells Hattie where.
2. Hattie copies them to the work folder, checks each one against the building (address number, sign, facade), and records creator, date taken, licence and file hash.
3. Each photo gets a new asset id in the 98xx range (from ast-9810 on), with `creator: Sebastian Belfiore`, `rights_status: CC BY 4.0`, and the building id.
4. Small web-size copies (about 1600 px, a few hundred KB) can go in the repo or public R2 under ADR-9201, because CC BY is open. Originals stay out of Git.
5. The Village media index gets the photo as an open item, and as the main photo for buildings that now fall back to Street View. The site change itself goes to Claude as a prompt; research does not edit `src/`.

## File naming

`<building id>_<view>_<YYYY-MM>.jpg`, for example:

- `bld-0019_front_2026-12.jpg` (straight-on front)
- `bld-0019_angle_2026-12.jpg` (three-quarter view from along the sidewalk)
- `bld-0026_front-north_2026-12.jpg` (long rows: north and south halves)
- `streetscape_looking-south_2026-12.jpg`

Keep the phone's original file and its date. Do not add filters.

## General tips

- Stand on the sidewalk **across the street** from the building, so the whole facade fits. Step back to the kerb if parked cars block the ground floor.
- Hold the phone level, in landscape, with the lens square to the front. Avoid tilting up.
- Include the full facade from roofline to sidewalk, the shop signs and the street number if it shows.
- Take one straight-on shot and one angled shot per building.
- Skip faces and readable licence plates where you can. If people are in shot, take a second frame.
- An overcast morning gives even light on both sides. In sun, follow the times below.

## Which side and what light

East Davis Boulevard runs roughly north-north-west to south-south-east through the Village.

- **Even numbers (202 to 340)** are on the **west side**. Their fronts face about east-north-east. Stand on the **east sidewalk** (the odd-numbered side). Best light is **morning, about 8:15 to 10:30**. In late December the sun is in the east-south-east then and lights these fronts. By late morning the sun moves round to the south and the fronts fall into shade or side light.
- **Odd numbers (201 to 337)** are on the **east side**. Their fronts face about west-south-west. Stand on the **west sidewalk** (the even-numbered side). Best light is **afternoon, about 2:00 to 4:30**. The sun is in the south-west then and lights these fronts. After about 5:00 the light gets low and warm, and buildings across the street cast shadows.

Facade directions are estimated from the Street View headings in the media index (the camera looks at the front, so the front faces the opposite way). They have not been checked on site. Sun positions are computed for Tampa, 20 December, Eastern time.

## The 14 buildings

| Building | Address | Now | Stand on | Light | Include |
|---|---|---|---|---|---|
| bld-0018 | 201 E Davis Blvd | Office building | West sidewalk, across the street | Afternoon 2:00-4:30 | Full front, any sign, the corner if it is a corner lot |
| bld-0019 | 202 E Davis Blvd | Bank OZK | East sidewalk | Morning 8:15-10:30 | Full front, bank sign, drive-through side if visible from the street |
| bld-0020 | 205-209 E Davis Blvd | Margaritas Mexican Restaurant | West sidewalk | Afternoon 2:00-4:30 | Whole range 205-209, restaurant sign, awnings, patio |
| bld-0021 | 210 E Davis Blvd | Thai Island | East sidewalk | Morning 8:15-10:30 | Full front, Thai Island sign, patio |
| bld-0022 | 211 E Davis Blvd | Office building | West sidewalk | Afternoon 2:00-4:30 | Full front and entrance, any tenant sign |
| bld-0023 | 212-216 E Davis Blvd | DI Coffee Bar | East sidewalk | Morning 8:15-10:30 | Whole range 212-216, coffee bar sign, outdoor seats |
| bld-0024 | 215-217 E Davis Blvd | Plum Tree | West sidewalk | Afternoon 2:00-4:30 | Both storefronts, Plum Tree sign |
| bld-0025 | 218-220 E Davis Blvd | 220 East | East sidewalk | Morning 8:15-10:30 | Both storefronts, 220 East sign |
| bld-0026 | 219-245 E Davis Blvd | The Village Shops | West sidewalk; take 2-3 frames along the row | Afternoon 2:00-4:30 | North half, south half, and one angled view of the whole row; shop signs |
| bld-0029 | 234-236 E Davis Blvd | Oggi Italian | East sidewalk | Morning 8:15-10:30 | Full front, Oggi sign, patio; keep the Bay Isle corner out unless it fits naturally |
| bld-0030 | 302 E Davis Blvd | Gas station / corner store | East sidewalk, or the corner across Biscayne | Morning 8:15-10:30 | Store front, canopy or pumps if present, corner view |
| bld-0032 | 311 E Davis Blvd | 7-Eleven | West sidewalk | Afternoon 2:00-4:30 | Full front, 7-Eleven sign, parking in front if it is part of the view |
| bld-0033 | 337 E Davis Blvd | Former bank building | West sidewalk | Afternoon 2:00-4:30 | Full front, any current sign, drive-through side if visible |
| bld-0034 | 340 E Davis Blvd | Kiki's Treats | East sidewalk | Morning 8:15-10:30 | Full front and sign |

Also welcome, if you are there anyway:

- One or two **streetscape** shots looking north and south along East Davis Boulevard, from the middle of the street at the Biscayne Avenue crossing only if it is safe to stand there; otherwise from the sidewalk.
- Fresh fronts of the four buildings that already have archival photos: bld-0005 Bay Isle (238), bld-0027 (230, Miyako South), bld-0028 (232, Davis Islands Pharmacy), bld-0031 (304).

## Checklist

- [ ] 14 front shots, one per building
- [ ] 14 angled shots
- [ ] Extra frames for the Village Shops row (bld-0026)
- [ ] 2 streetscape shots
- [ ] Files named as above, originals kept
