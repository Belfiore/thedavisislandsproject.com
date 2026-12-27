// Today's street, from the present-day street survey (research/datasets/streetscape).
// The survey's colours, signs and frontage notes are laid over the newest dated look of each
// building, for the present year only. Nothing here is ever used for an earlier year.
//
// A sign is lettered with the words the survey read in full, or with the name of the catalog
// business the survey matched it to. A name is never completed by guessing and no logo is drawn.
import { coloursOf, survey, surveySign, type SurveySign } from '../../content/streetscape'
import { business, grace, occupanciesOf, presenceIn, present, village, yearOf } from '../../content/village'
import type { Face, Item, Look, SurveySignItem } from './record'

/** Survey colours are estimates read from street views in sun and shade, so they are drawn a little muted. */
export function soft(hex: string, by = 0.12) {
  const n = parseInt(hex.slice(1), 16)
  const c = [n >> 16, (n >> 8) & 255, n & 255]
  const grey = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
  return '#' + c.map((v) => Math.round(v + (grey - v) * by).toString(16).padStart(2, '0')).join('')
}

/** The survey text with every part that was not read in full taken out. */
export const readable = (read: string) => read.replace(/\S*\[[^\]]*\]\S*/g, ' ')
const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '')
/** The catalog business a surveyed sign stands for: the survey's own match, or one named on the placement. */
export function businessOf(item: SurveySignItem) {
  const row = surveySign(item.sign)
  const matched = row?.occupancy ? village.occupancies.find((o) => o.id === row.occupancy)?.business : undefined
  return business(matched ?? item.business ?? '')
}
/** Whether a line may be lettered: the survey read it in full, or it is the matched business's name. */
export function inSurvey(line: string, item: SurveySignItem) {
  const row = surveySign(item.sign)
  if (!row) return false
  const b = businessOf(item)
  return squash(readable(row.read)).includes(squash(line)) || (!!b && [b.name, ...b.alternates].some((n) => squash(n) === squash(line)))
}

export type Wording = { lettered: boolean; seen: string; why: string }
/**
 * Whether the words of a surveyed sign are lettered for the present year.
 * The survey's views run from April 2022 to December 2025. A view from the last two years is
 * taken as the present street, the same allowance the occupancy record uses. Words seen only in
 * an older view are lettered when the catalog still has that business in the building today.
 * Otherwise the sign is drawn as its panel alone, in its recorded colours.
 */
export function wording(item: SurveySignItem): Wording {
  const row = surveySign(item.sign)!
  const seen = item.confirmed ?? row.month ?? survey.surveyed.from
  if (!item.lines.length) return { lettered: false, seen, why: item.plain ?? 'No words were read on this sign.' }
  if (item.numeral) return { lettered: true, seen, why: 'A street number.' }
  if (present - yearOf(seen)! <= grace) return { lettered: true, seen, why: `Read in the ${seen} view.` }
  const b = businessOf(item)
  const here = b && occupanciesOf(row.building).some((o) => o.business === b.id && presenceIn(o, present))
  if (here) return { lettered: true, seen, why: `Read in the ${seen} view. ${b.name} is still recorded here.` }
  return { lettered: false, seen, why: `The words were last seen in the ${seen} view and nothing later confirms the business, so the panel is left plain.` }
}

type Patch = {
  /** What the survey changed, in plain words, for the building panel. */
  note: string
  paint?: string
  faces?: (faces: Face[]) => Face[]
}
const drop = (face: Face, test: (i: Item) => boolean): Face => ({ ...face, items: face.items.filter((i) => !test(i)) })
const add = (face: Face, ...items: Item[]): Face => ({ ...face, items: [...face.items, ...items] })
const lettered = (i: Item) => i.kind === 'sign'
const bronze = '#3b342e',
  white = '#f4f4f2',
  ink = '#2b2b2b',
  gold = '#c9a54a'
/** The board along the eave of the Village Shops arcade, where each shop has its panel: 0.7 m deep, 1.9 m out from the shops. */
const fascia = { z: 2.95, out: 1.88, height: 0.48 }

/**
 * The cover over the patio front of 220: what is known of it and from where. It is drawn in shop-fronts.ts. Until
 * December 2026 it was a plain strip over the door, because the street survey gives neither its place nor its size. The
 * aerial and the lidar do.
 */
export const patioCoverRecord = {
  building: 'bld-0025',
  /** Rows of the street survey: a dark canopy over the front patio, string lights, umbrellas, and the permit for an awning of May 2011. */
  rows: ['unt-3215', 'clr-6208', 'fur-6220', 'evt-3215'],
  seen: '2022-04',
  /** Where it lies, in meters along the boulevard and out from its middle, and how high it hangs: on its open side and at the wall of 230. */
  measured: { along: [89.65, 93.15], out: [15.6, 26.9], height: [2.68, 3.12], sources: ['Hillsborough County aerial, winter 2022/23, 8 cm', 'Lidar survey, 2025-01'] },
  /** The owner of the site says that it hangs on the left-hand side of 220. */
  told: 'owner, December 2026',
  open: ['how many posts carry it and where they stand', 'the pattern in which its lights are hung', 'what the painting on the patio wall shows'],
}

// The survey laid over each building: its paint, its signs and what is said of it. Where a sign stands is given on the
// measured front (shop-fronts.ts, shop-fronts-south.ts, bay-isle.ts): `at` along the boulevard, `out` from that front's wall.
const patches: Record<string, Patch> = {
  // 201 · beige front under a dark brown mansard band, with a fascia sign over the entry.
  'bld-0018': {
    note: 'Beige walls under a dark brown fascia band, with glazed bays standing out from the front and the south side as the lidar shows them. The fascia sign over the entry is drawn plain: its words were last read in April 2022.',
    paint: soft('#D8CDB4'),
    faces: ([north, south]) => [
      north,
      add(south, { kind: 'survey', sign: 'sgn-6216', lines: ['RUST & PYLE PA', 'PATENT TRADEMARK & COPYRIGHT ATTORNEYS'], at: 20, z: 2.87, out: 0.6, width: 5.4, height: 0.56, board: soft('#D8CDB4'), ink: bronze }),
    ],
  },
  // 202 · Bank OZK: grey-blue stucco, white arch surrounds, dark grey letters on the tower.
  'bld-0019': {
    note: 'Light gray-blue stucco with white arch surrounds. The bank name stands in dark gray letters on the entry tower.',
    paint: soft('#B9C0C4'),
    faces: ([entry, ...rest]) => [add(drop(entry, lettered), { kind: 'survey', sign: 'sgn-6201', lines: ['Bank OZK'], at: 24.2, z: 4.6, out: 0.02, width: 3, ink: '#3c4248', letter: 0.56 }), ...rest],
  },
  // 210 · green corrugated shed roof on white piers, the name on a grey parapet band above it.
  'bld-0021': {
    note: 'A green corrugated shed roof on white piers over the patio. The name is on the gray parapet band above the roof.',
    faces: ([face]) => [add(drop(face, lettered), { kind: 'survey', sign: 'sgn-6202', lines: ['Thai Island'], at: 43.7, z: 3.55, out: 0.08, width: 3, height: 0.44, board: '#bfc3c2', ink: '#2f3338' })],
  },
  // 211–213 · buff brick, a stepped parapet with white caps, two wood doors numbered 211 and 213.
  'bld-0022': {
    note: 'Buff brick with a stepped parapet and white caps. Two wood doors carry the numbers 211 and 213. The window lettering last read in April 2022 is left off.',
    paint: soft('#C8A97E'),
    faces: ([face]) => [
      add(
        face,
        { kind: 'survey', sign: 'sgn-6219', lines: ['PROforma'], at: 65, z: 1.75, out: -0.2, width: 1.1, ink: white, letter: 0.2 },
        { kind: 'survey', sign: 'sgn-6219', lines: ['211'], numeral: true, at: 69.62, z: 2.38, out: -0.19, width: 0.5, ink: white, letter: 0.18 },
        { kind: 'survey', sign: 'sgn-6219', lines: ['213'], numeral: true, at: 71.18, z: 2.38, out: -0.19, width: 0.5, ink: white, letter: 0.18 },
      ),
    ],
  },
  // 212–216 · cream parapet over a full-width black and white striped awning on five white piers.
  'bld-0023': {
    note: 'A cream parapet over a black and white striped awning that runs the full width on five white piers. The faint parapet letters over 212 could not be read and are not drawn.',
    paint: soft('#E6E1D3'),
    // The coffee bar's name is on the parapet, in dark letters.
    faces: ([face]) => [{ ...face, items: face.items.map((i): Item => (i.kind === 'sign' ? { ...i, at: 59.4, z: 3.8, out: 0.06, ink: '#33363a', letter: 0.32 } : i)) }],
  },
  // 215–217 · red brick with a red fabric awning. One unit's awning is lettered, one has a dark panel.
  'bld-0024': {
    note: 'Red brick with a red fabric awning. The awning over 215 B carries the Plum Tree name. The dark panel over 215 C is drawn plain: its words were last read in April 2022.',
    paint: soft('#9B4A3A'),
    faces: ([face]) => [
      add(
        face,
        { kind: 'survey', sign: 'sgn-6220', lines: ['Davis Island'], at: 81.2, z: 2.76, out: 0.06, width: 3, height: 0.6, board: '#2a1e1e', ink: '#d9627a' },
        { kind: 'survey', sign: 'sgn-6221', lines: ['Plum Tree'], business: 'biz-0037', at: 86.6, z: 2.68, out: 0.08, width: 3.4, height: 0.3, lean: 0.14, ink: white, letter: 0.34 },
      ),
    ],
  },
  // 218–220 · a long white awning with a valance at 218. A dark cloth over the patio at 220, with string lights.
  'bld-0025': {
    note: 'A long white fabric awning with a valance at 218, drawn plain because its words were last read in April 2022. At 220 a dark fabric canopy hung with string lights covers the south side of the front patio, on the left as one faces the building: its place, size and height are measured in the aerial of winter 2022/23 and the lidar of January 2025. Its posts are estimated. Gooseneck lamps lean out from the edge of the roof over the name.',
    paint: soft('#EDEAE0'),
    faces: ([front, ...rest]) => [
      add(
        drop(front, lettered),
        { kind: 'survey', sign: 'sgn-6204', lines: ['OGGI', 'WOOD FIRED'], business: 'biz-0042', at: 69.6, z: 2.84, out: 0.96, width: 3.4, height: 0.24, board: '#f2f2f0', ink },
        { kind: 'survey', sign: 'sgn-6205', lines: ['220 East'], at: 84.15, z: 3.34, out: 0.05, width: 2.4, height: 0.6, board: soft('#D9C27A'), ink },
      ),
      ...rest,
    ],
  },
  // 219–245 · the Village Shops: white arcade, navy roof, one fascia panel over each shop.
  'bld-0026': {
    note: 'A white arcade on square piers under a dark navy roof. Each shop has its own fascia panel, in the colors seen in December 2025. Panels whose words could not be read are drawn plain.',
    paint: soft('#F2F2EE'),
    faces: ([face]) => [
      add(
        drop(face, lettered),
        // Seen at the north end in April 2022. A panel in the same colours, mostly behind a tree, is there in December 2025.
        { kind: 'survey', sign: 'sgn-6222', lines: ['FARRELL\'S'], business: 'biz-0045', at: 95.4, ...fascia, width: 3.4, board: soft('#E8603C'), frame: soft('#2E8B57'), ink: white },
        { kind: 'survey', sign: 'sgn-6224', lines: ['GRECIAN ISLAND', 'RESTAURANT'], units: ['unt-3217'], ...fascia, width: 3.4, board: soft('#1F4FA0'), ink: white },
        { kind: 'survey', sign: 'sgn-6225', lines: ['Davis Island', 'Animal Clinic'], units: ['unt-3218', 'unt-3219'], ...fascia, width: 3.8, board: white, ink },
        { kind: 'survey', sign: 'sgn-6226', lines: [], plain: 'The fascia words could not be read in the December 2025 view.', units: ['unt-3220'], ...fascia, width: 3.8, board: '#f1efe8', ink },
        { kind: 'survey', sign: 'sgn-6226', lines: ['TeBella Tea Company'], units: ['unt-3220'], z: 1.7, out: -0.18, width: 2.3, ink: '#eadfb4', letter: 0.17 },
        { kind: 'survey', sign: 'sgn-6227', lines: [], plain: 'Only the letters “CR” could be read.', units: ['unt-3221'], ...fascia, width: 3.8, board: '#3a3a3a', ink: white },
        { kind: 'survey', sign: 'sgn-6228', lines: [], plain: 'A blank white panel in December 2025.', units: ['unt-3222'], ...fascia, width: 3.6, board: white, ink },
        { kind: 'survey', sign: 'sgn-6229', lines: [], plain: 'A blank white panel in December 2025.', units: ['unt-3223'], ...fascia, width: 3, board: white, ink },
        { kind: 'survey', sign: 'sgn-6230', lines: ['ISLANDS PIZZA'], units: ['unt-3225'], ...fascia, width: 4, board: soft('#4A5F78'), ink: white },
        { kind: 'survey', sign: 'sgn-6231', lines: [], plain: 'Only “…Y ROOM” could be read.', units: ['unt-3226'], ...fascia, width: 3.2, board: soft('#C9A54A'), ink },
        { kind: 'survey', sign: 'sgn-6232', lines: ['SPARTACO\'S', 'KITCHEN'], units: ['unt-3227'], ...fascia, width: 3.6, board: white, ink: '#151515' },
        { kind: 'survey', sign: 'sgn-6233', lines: ['L\'ATELIER', 'LUXURY CONSIGNMENT AND BOUTIQUE'], units: ['unt-3228'], ...fascia, width: 3.4, board: '#151515', ink: white },
        { kind: 'survey', sign: 'sgn-6234', lines: ['DI PILATES'], units: ['unt-3229'], ...fascia, width: 3.6, board: soft('#A6C94A'), ink: white },
      ),
    ],
  },
  // 230 · two storeys: ribbed tan panels with blue stripes over a white ground floor with a navy door.
  'bld-0027': {
    note: 'White stucco below, ribbed tan panels with blue stripes above. A navy door under a navy awning, and a blue wall panel with a plain yellow disc left of it, as seen in December 2025. The number of blue stripes is not recorded.',
    paint: soft('#F0F0EC'),
    faces: ([face]) => [
      add(
        face,
        { kind: 'survey', sign: 'sgn-6207', lines: [], plain: 'A painted sun and palm. Drawn as a plain yellow disc on the blue wall.', at: 100.05, z: 1.75, out: 0.05, width: 0, ink },
        { kind: 'survey', sign: 'sgn-6206', lines: ['Lawyer'], at: 97.8, z: 1.55, out: 6.9, width: 0.6, height: 0.9, board: white, ink: soft('#1F3D7A'), posts: soft('#1F3D7A') },
      ),
    ],
  },
  // 232 · the pharmacy: blue-grey siding, white trim, a grey shingle mansard with the sign on it.
  'bld-0028': {
    note: 'Light blue-gray siding with white trim under a gray shingle mansard, as seen in December 2025. The pharmacy sign is on a raised block of the roof, a small panel is over the center door and the post office panel is at the south end.',
    paint: soft('#AEB9C6'),
    faces: ([face]) => [
      add(
        drop(face, lettered),
        { kind: 'survey', sign: 'sgn-6208', lines: ['DAVIS ISLANDS', 'PHARMACY'], at: 112.5, z: 4.24, out: 1.55, width: 2.6, height: 0.8, board: white, ink: '#262c30' },
        { kind: 'survey', sign: 'sgn-6209', lines: ['Good Neighbor Pharmacy'], at: 108.6, z: 2.46, out: 0.05, width: 1.7, height: 0.24, board: white, ink: soft('#1F3D7A') },
        { kind: 'survey', sign: 'sgn-6210', lines: ['Post Office'], confirmed: '2025-12', at: 115.35, z: 1.9, out: 0.05, width: 1.1, height: 0.4, board: white, ink: soft('#1F4E9A') },
      ),
    ],
  },
  // 234 · two storeys: white stucco, charcoal awnings, a dark pent roof and a square sign with a round badge.
  'bld-0029': {
    note: 'White stucco with charcoal awnings on the upper windows and a dark shingle pent roof. A white square panel carries a dark round badge. The glass door at the south end is numbered 238.',
    paint: soft('#EEEEEA'),
    faces: ([face]) => [
      add(
        drop(face, lettered),
        { kind: 'survey', sign: 'sgn-6211', lines: ['OGGI', 'ITALIAN STREET FOOD'], at: 125.1, z: 5.12, out: 0.05, width: 1.5, ink: white, letter: 0.34 },
        { kind: 'survey', sign: 'sgn-6212', lines: ['238'], numeral: true, at: 129.3, z: 2.68, out: -0.08, width: 0.7, height: 0.2, board: '#e9e7e0', ink },
      ),
    ],
  },
  // 236–238 · Bay Isle: butter yellow stucco. The black awning keeps its street number.
  'bld-0005': {
    note: 'Butter yellow stucco with white trim and black iron balconies, drawn from color photographs of 2006 and 2007 and the survey of December 2025. The black entrance awning carries the street number: the script name above it was only partly read and is left off.',
    paint: soft('#E8D28A'),
    faces: ([front, step, court, ...rest]) => [
      front,
      add(step, { kind: 'survey', sign: 'sgn-6214', lines: ['FUSION & SUSHI'], at: 145.52, z: 1.75, out: 0, width: 0.84, height: 0.24, board: white, ink }),
      add(court, { kind: 'survey', sign: 'sgn-6215', lines: ['WASH-DRY-FOLD'], at: 138, z: 1.5, out: -2.5, width: 1, ink: white, letter: 0.12 }),
      ...rest,
    ],
  },
  // 302 · white gable front with a red base band, two names on the gable.
  'bld-0030': {
    note: 'A white gable front with a red base band and a blue tile roof on the side wing. Two names stand on the gable, as read in July 2024.',
    paint: soft('#F4F4F2'),
    faces: ([north, gable, ...rest]) => [
      north,
      add(
        drop(gable, lettered),
        { kind: 'survey', sign: 'sgn-6235', lines: ['DUCKWEED', 'URBAN GROCERY'], business: 'biz-0032', at: 213.2, z: 5.62, out: 0, width: 4.2, ink: '#1a1a1a', inks: ['#1a1a1a', soft('#D2232A')], letter: 0.5 },
        { kind: 'survey', sign: 'sgn-6236', lines: ['THE BOOZY PIG', 'butchery . kitchen'], at: 213.2, z: 4.5, out: 0.05, width: 3, height: 0.56, board: white, ink: '#1a1a1a' },
      ),
      ...rest,
    ],
  },
  // 304 · pale yellow stucco under light blue tile pent roofs, a green pub front at the south end.
  'bld-0031': {
    note: 'Pale yellow stucco under light blue tile pent roofs, with a green front at 304 E. Window and door frames are white on the yellow units and green at 304 E. A blue fabric awning at 304 A is lettered in gold. Signs are as read in July 2024.',
    paint: soft('#EED98A'),
    faces: ([front, south, ...rest]) => [
      add(
        drop(front, lettered),
        { kind: 'survey', sign: 'sgn-6238', lines: ['ANCHOR TAVERN'], at: 226.6, z: 2.42, out: 1.09, width: 3.4, height: 0.2, ink: gold, letter: 0.2 },
        { kind: 'survey', sign: 'sgn-6238', lines: ['ANCHOR TAVERN', 'Davis Islands'], at: 226.6, z: 3.6, out: 0.05, width: 2, height: 0.7, board: white, ink },
        { kind: 'survey', sign: 'sgn-6239', lines: ['304'], numeral: true, at: 236.2, z: 2.36, out: -0.2, width: 0.5, ink: white, letter: 0.18 },
        { kind: 'survey', sign: 'sgn-6240', lines: ['T&L NAILS'], units: ['unt-3234'], z: 3.6, out: 0, width: 3.6, ink: soft('#D2232A'), letter: 0.36 },
        { kind: 'survey', sign: 'sgn-6241', lines: ['Molly Malone\'s'], at: 252.6, z: 3.6, out: 0, width: 3.2, ink: gold, letter: 0.34 },
      ),
      add(south, { kind: 'survey', sign: 'sgn-6241', lines: ['BEER WINE SPIRITS'], at: 259.4, z: 1.7, out: -0.18, width: 2.4, ink: gold, letter: 0.16 }),
      ...rest,
    ],
  },
  // 311 · the corner store: tan stone veneer, a dark grey fascia and a plain striped brand panel.
  'bld-0032': {
    note: 'Light tan stone veneer under a dark gray fascia. The brand panel at the corner is drawn as a plain white panel with three stripes and the name in plain type.',
    paint: soft('#CDBB98'),
    faces: ([face, ...rest]) => [
      add(face, {
        kind: 'survey',
        sign: 'sgn-6242',
        lines: ['7-Eleven'],
        at: 234.6,
        z: 4.25,
        out: 0.05,
        width: 3.5,
        height: 0.8,
        board: white,
        ink: soft('#008163'),
        stripes: [soft('#F47B20'), soft('#008163'), soft('#EE2526')],
      }),
      ...rest,
    ],
  },
  // 337 · cream stucco under a terracotta tile roof. No sign was read.
  'bld-0033': {
    note: 'Cream stucco under a terracotta tile roof. Trees hide most of the front and no sign was read.',
    paint: soft('#E9DFC6'),
  },
}

/** Survey sign rows that are not drawn as their own panel, each with the reason. */
export const undrawn: Record<string, string> = {
  'sgn-6203': 'Faint parapet letters over 212 that could not be read. Nothing is drawn.',
  'sgn-6213': 'The black entrance awning at 238 already carries its street number. The script name above it was only partly read.',
  'sgn-6217': 'A small panel seen at 205 in April 2022. The front drawn at 205 is the owner’s later reference, which replaces it.',
  'sgn-6218': 'The Margaritas sign at 209 is drawn from the owner’s later reference for this front.',
  'sgn-6223': 'A panel over 221 mostly hidden by a tree in December 2025. It is taken as the same sign as sgn-6222 and not drawn twice.',
  'sgn-6237': 'A window graphic at 302 that was only partly read. Nothing is drawn.',
}

/**
 * Umbrella colours the street survey read, by building. They are laid over the record's tables
 * in order; `more` adds a table at the survey's own station where it saw more than the record has.
 */
export const umbrellas: Record<string, { row: string; cloths: string[]; more?: [number, number][] }> = {
  'bld-0021': { row: 'fur-6221', cloths: ['#b23a2e'] },
  'bld-0023': { row: 'fur-6222', cloths: ['#74777a'], more: [[54.4, -14.6]] },
  'bld-0025': { row: 'fur-6220', cloths: ['#b23a2e', '#3f8f8c'] },
  'bld-0029': { row: 'fur-6223', cloths: ['#b23a2e'] },
}
export type Today = { look: Look; note: string; rows: string[] }
/** The newest look of a building with the present-day survey laid over it. */
export function today(id: string, look: Look): Today | undefined {
  // Asked for on every frame of a close view, and the answer for a look never changes, so it is made once.
  const done = laid.get(look)
  if (done && done.id === id) return done.today
  const made = overlay(id, look)
  laid.set(look, { id, today: made })
  return made
}
const laid = new WeakMap<Look, { id: string; today: Today | undefined }>()
function overlay(id: string, look: Look): Today | undefined {
  const patch = patches[id]
  if (!patch) return undefined
  const patched = patch.faces ? patch.faces(look.faces) : look.faces
  const shade = umbrellas[id]
  let n = 0
  const drawn = shade
    ? patched.map((face) => ({
        ...face,
        items: face.items.flatMap((i): Item[] =>
          i.kind === 'tables' ? [...i.at, ...(shade.more ?? [])].map((at): Item => ({ kind: 'tables', at: [at], cloth: shade.cloths[n++ % shade.cloths.length] })) : [i],
        ),
      }))
    : patched
  const signs = drawn.flatMap((face) => face.items.flatMap((i) => (i.kind === 'survey' ? [i.sign] : [])))
  const colours = coloursOf(id)
  return {
    look: { ...look, paint: patch.paint ?? look.paint, faces: drawn },
    note: patch.note,
    rows: [...new Set([...(colours ? [colours.id] : []), ...signs, ...(shade ? [shade.row] : [])])],
  }
}
/** Every survey sign placed on a building today, with whether its words are lettered. */
export function placed(id: string, look: Look) {
  const t = today(id, look)
  return (t?.look.faces ?? []).flatMap((face) => face.items.flatMap((i) => (i.kind === 'survey' ? [{ item: i, face, wording: wording(i) }] : [])))
}
export const surveyedBuildings = Object.keys(patches)
export type { SurveySign }
