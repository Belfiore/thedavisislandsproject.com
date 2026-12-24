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
  /** Paints replaced wherever they appear in the look. */
  swap?: Record<string, string>
  faces?: (faces: Face[]) => Face[]
}
const drop = (face: Face, test: (i: Item) => boolean): Face => ({ ...face, items: face.items.filter((i) => !test(i)) })
const add = (face: Face, ...items: Item[]): Face => ({ ...face, items: [...face.items, ...items] })
const each = (face: Face, fn: (i: Item) => Item): Face => ({ ...face, items: face.items.map(fn) })
const lettered = (i: Item) => i.kind === 'sign'
const bronze = '#3b342e',
  white = '#f4f4f2',
  ink = '#2b2b2b',
  gold = '#c9a54a'
/** 304: the survey's storefront frames. White or silver on the yellow units, green on the green front at 304 E. */
const framed304 = (i: Item): Item => (i.kind === 'units' ? { ...i, trim: white } : i.kind === 'shop' ? { ...i, trim: soft('#3FA34D') } : i)
/** Height of the sign band on the Village Shops arcade: the canopy edge is 0.55 m deep. */
const fascia = { z: 3.03, out: 2.4, height: 0.48 }

/**
 * The cover over the patio front of 220, on the left-hand (south) end as seen from the boulevard.
 * The survey gives a dark canopy and string lights (unt-3215, clr-6208, fur-6220) and the City
 * permit of 24 May 2011 an awning (evt-3215). The aerial of 2023 and the hand reading in
 * looks-by-hand-2026.json give its place: about 10.5 m along the front, 4 m out to the sidewalk,
 * nearly flat, about 3.2 m above the ground. Thin posts are estimated: a cover that deep needs
 * something at its outer edge. The owner, December 2026, asked for the real cover, not the
 * plainest awning.
 */
export const patioCover: Item = { kind: 'canopy', from: 79.5, to: 90.0, paint: '#2b2b2b', depth: 4.0, height: 3.2, posts: { shape: 'thin', spacing: 2.6, paint: '#2a2a2a' }, thick: 0.16 }
/** The rows the patio cover rests on, and what they leave open. */
export const patioCoverRecord = {
  building: 'bld-0025',
  rows: ['unt-3215', 'clr-6208', 'fur-6220', 'evt-3215'],
  seen: '2022-04',
  open: ['cloth or a solid roof', 'whether the posts stood after the 2024 storms and the 2025 repair permit'],
}

const patches: Record<string, Patch> = {
  // 201 · beige front under a dark brown mansard band, with a fascia sign over the entry.
  'bld-0018': {
    note: 'Beige walls under a dark brown fascia band. The fascia sign over the entry is drawn plain: its words were last read in April 2022.',
    paint: soft('#D8CDB4'),
    swap: { '#cdb892': soft('#D8CDB4'), '#c2ad86': soft('#D8CDB4'), '#b9a47e': soft('#4A3B30') },
    faces: ([north, south]) => [
      each(north, (i) => (i.kind === 'shop' ? { ...i, trim: bronze } : i)),
      add(
        each(south, (i) => (i.kind === 'shop' ? { ...i, trim: bronze } : i)),
        { kind: 'survey', sign: 'sgn-6216', lines: ['RUST & PYLE PA', 'PATENT TRADEMARK & COPYRIGHT ATTORNEYS'], at: 19.5, z: 3.15, out: 0.68, width: 5.8, height: 0.6, board: soft('#D8CDB4'), ink: bronze },
      ),
    ],
  },
  // 202 · Bank OZK: grey-blue stucco, white arch surrounds, dark grey letters on the tower.
  'bld-0019': {
    note: 'Light grey-blue stucco with white arch surrounds. The bank name stands in dark grey letters on the entry tower.',
    paint: soft('#B9C0C4'),
    faces: ([entry, ...rest]) => [
      add(drop(entry, lettered), { kind: 'survey', sign: 'sgn-6201', lines: ['Bank OZK'], at: 23.25, z: 4.56, out: 0.95, width: 3, ink: '#3c4248', letter: 0.56 }),
      ...rest,
    ],
  },
  // 210 · green corrugated shed roof on white piers, the name on a grey parapet band above it.
  'bld-0021': {
    note: 'A green corrugated shed roof on white piers over the patio. The name is on the grey parapet band above the roof.',
    faces: ([face]) => [
      add(
        each(drop(face, lettered), (i) =>
          i.kind === 'slope' ? { ...i, rise: 0.47, paint: soft('#7FA37A') } : i.kind === 'piers' ? { ...i, paint: '#f2f2f0', width: 0.2 } : i,
        ),
        { kind: 'panel', from: face.from, to: face.to, base: 2.97, height: 0.32, paint: soft('#A9ADAD'), out: 0.3 },
        { kind: 'survey', sign: 'sgn-6202', lines: ['Thai Island'], at: 43.3, z: 3.13, out: 0.36, width: 2.5, height: 0.28, board: '#bfc3c2', ink: '#2f3338' },
      ),
    ],
  },
  // 211–213 · buff brick, a stepped parapet with white caps, two wood doors numbered 211 and 213.
  'bld-0022': {
    note: 'Buff brick with a stepped parapet and white caps. Two wood doors carry the numbers 211 and 213. The window lettering last read in April 2022 is left off.',
    paint: soft('#C8A97E'),
    swap: { '#cfb083': soft('#C8A97E') },
    faces: ([face]) => [
      add(
        each(face, (i) => (i.kind === 'shop' ? { ...i, trim: bronze, wood: true } : i)),
        // The step is recorded. Its width and height are estimated.
        { kind: 'block', from: 67.4, to: 73.4, back: 0, depth: 0.3, base: 4.04, top: 4.44, paint: soft('#C8A97E') },
        { kind: 'block', from: 67.3, to: 73.5, back: -0.03, depth: 0.36, base: 4.44, top: 4.5, paint: '#f2f2f0' },
        { kind: 'survey', sign: 'sgn-6219', lines: ['PROforma'], at: 66, z: 1.75, out: 0.47, width: 1.1, ink: white, letter: 0.2 },
        { kind: 'survey', sign: 'sgn-6219', lines: ['211'], numeral: true, at: 69.33, z: 2, out: 0.5, width: 0.5, ink: white, letter: 0.18 },
        { kind: 'survey', sign: 'sgn-6219', lines: ['213'], numeral: true, at: 71.47, z: 2, out: 0.5, width: 0.5, ink: white, letter: 0.18 },
      ),
    ],
  },
  // 212–216 · cream parapet over a full-width black and white striped awning on five white piers.
  'bld-0023': {
    note: 'A cream parapet over a black and white striped awning that runs the full width on five white piers. The faint parapet letters over 212 could not be read and are not drawn.',
    paint: soft('#E6E1D3'),
    swap: { '#efece2': soft('#E6E1D3') },
    faces: ([face]) => {
      const stripes: Item[] = [],
        n = 30,
        w = (face.to - face.from) / n
      for (let i = 0; i < n; i++)
        stripes.push({ kind: 'slope', from: i ? face.from + i * w : face.from, to: i === n - 1 ? face.to : face.from + (i + 1) * w, paint: i % 2 ? '#f2f2f2' : '#1a1a1a', base: 2.45, rise: 0.62, depth: 2.4, seams: 0 })
      return [
        {
          ...face,
          items: [
            ...face.items.flatMap((i): Item[] =>
              i.kind === 'canopy'
                ? []
                : i.kind === 'panel'
                  ? [{ ...i, height: 2.55, out: 0.3 }]
                  : i.kind === 'units'
                    ? [{ ...i, wall: soft('#E6E1D3') }]
                    : // The coffee bar's name moves from the old canopy edge to the parapet, in dark letters.
                      i.kind === 'sign'
                      ? [{ ...i, z: 3.32, out: 0.3, ink: '#33363a', letter: 0.28 }]
                      : [i],
            ),
            ...stripes,
            { kind: 'piers', from: face.from + 0.35, to: face.to - 0.35, count: 4, width: 0.34, paint: white, out: 2.55, height: 2.45 },
          ],
        },
      ]
    },
  },
  // 215–217 · red brick with a red fabric awning. One unit's awning is lettered, one has a dark panel.
  'bld-0024': {
    note: 'Red brick with a red fabric awning. The awning over 215 B carries the Plum Tree name. The dark panel over 215 C is drawn plain: its words were last read in April 2022.',
    paint: soft('#9B4A3A'),
    swap: { '#8a4f3c': soft('#9B4A3A'), '#a3352c': soft('#B22A2A') },
    faces: ([face]) => [
      add(
        face,
        { kind: 'survey', sign: 'sgn-6220', lines: ['Davis Island'], units: ['unt-3211'], z: 2.93, out: 0.42, width: 3, height: 0.6, board: '#2a1e1e', ink: '#d9627a' },
        { kind: 'survey', sign: 'sgn-6221', lines: ['Plum Tree'], business: 'biz-0037', units: ['unt-3212'], z: 2.73, out: 0.98, width: 3.4, height: 0.3, lean: 0.65, ink: white, letter: 0.3 },
      ),
    ],
  },
  // 218–220 · white awning with a valance at 218. A dark cover over the patio front and a raised parapet sign at 220.
  'bld-0025': {
    note: 'A white fabric awning with a valance at 218, drawn plain because its words were last read in April 2022. A dark canopy over the patio at the left-hand end of 220, reaching toward the sidewalk, with string lights: the survey records the canopy and the lights, and the aerial of 2023 gives its length and depth. The name is on a raised parapet.',
    paint: soft('#EDEAE0'),
    swap: { '#e8e1d2': soft('#EDEAE0') },
    faces: ([front, ...rest]) => [
      add(
        drop(front, lettered),
        // The awning and its valance are recorded. Its width is estimated: it is drawn over the door.
        { kind: 'slope', from: 69.2, to: 74.2, paint: '#f2f2f0', base: 2.5, rise: 0.5, depth: 1.2, seams: 0, valance: 0.34 },
        { kind: 'survey', sign: 'sgn-6204', lines: ['OGGI', 'WOOD FIRED'], business: 'biz-0042', at: 71.7, z: 2.33, out: 1.47, width: 3.5, height: 0.34, board: '#f2f2f0', ink },
        patioCover,
        // The parapet is raised behind the sign. Its height is estimated.
        { kind: 'block', from: 82.2, to: 87.2, back: 0, depth: 0.3, base: 3.98, top: 4.62, paint: soft('#EDEAE0') },
        { kind: 'survey', sign: 'sgn-6205', lines: ['220 East'], at: 84.7, z: 4.3, out: 0.08, width: 2.4, height: 0.5, board: soft('#D9C27A'), ink },
      ),
      ...rest,
    ],
  },
  // 219–245 · the Village Shops: white arcade, navy roof, one fascia panel over each shop.
  'bld-0026': {
    note: 'A white arcade on square piers under a dark navy roof. Each shop has its own fascia panel, in the colours seen in December 2025. Panels whose words could not be read are drawn plain.',
    paint: soft('#F2F2EE'),
    swap: { '#27344a': soft('#2B3442') },
    faces: ([face]) => [
      add(
        drop(face, lettered),
        // Seen at the north end in April 2022. A panel in the same colours, mostly behind a tree, is there in December 2025.
        { kind: 'survey', sign: 'sgn-6222', lines: ['FARRELL\'S'], business: 'biz-0045', at: 96.7, ...fascia, width: 3.6, board: soft('#E8603C'), frame: soft('#2E8B57'), ink: white },
        { kind: 'survey', sign: 'sgn-6224', lines: ['GRECIAN ISLAND', 'RESTAURANT'], units: ['unt-3217'], ...fascia, width: 3.4, board: soft('#1F4FA0'), ink: white },
        { kind: 'survey', sign: 'sgn-6225', lines: ['Davis Island', 'Animal Clinic'], units: ['unt-3218', 'unt-3219'], ...fascia, width: 3.8, board: white, ink },
        { kind: 'survey', sign: 'sgn-6226', lines: [], plain: 'The fascia words could not be read in the December 2025 view.', units: ['unt-3220'], ...fascia, width: 3.8, board: '#f1efe8', ink },
        { kind: 'survey', sign: 'sgn-6226', lines: ['TeBella Tea Company'], units: ['unt-3220'], z: 1.95, out: 0.5, width: 2.3, ink: '#eadfb4', letter: 0.17 },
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
    swap: { '#f2efe6': soft('#F0F0EC'), '#4f3a28': '#86694d', '#8a6846': soft('#A08060'), '#2f5f9e': soft('#1F2F6B') },
    faces: ([face]) => {
      let slat = 0
      const items = face.items.flatMap((i): Item[] => {
        // The survey records a door and plain wall at the ground floor, not a shop window.
        if (i.kind === 'shop')
          return [
            { kind: 'panel', from: face.from, to: face.to, base: 0, height: 3.05, paint: soft('#F0F0EC'), out: 0.3 },
            { kind: 'door', at: 97.9, paint: soft('#1F2F6B') },
          ]
        if (i.kind === 'panel' && i.to - i.from < 0.2) return [{ ...i, paint: slat++ % 8 === 4 ? soft('#2D4F9E') : i.paint }]
        return [i]
      })
      return [
        add(
          { ...face, items },
          { kind: 'panel', from: 99, to: 101.2, base: 0, height: 3, paint: soft('#2F5FA8'), out: 0.36 },
          { kind: 'roundel', at: 100.1, z: 1.75, r: 0.6, paint: soft('#F2C230') },
          { kind: 'survey', sign: 'sgn-6207', lines: [], plain: 'A painted sun and palm. Drawn as a plain yellow disc on the blue wall.', at: 100.1, z: 1.75, out: 0.36, width: 0, ink },
          { kind: 'survey', sign: 'sgn-6206', lines: ['Lawyer'], at: 97.8, z: 1.55, out: 7.1, width: 0.6, height: 0.9, board: white, ink: soft('#1F3D7A'), posts: soft('#1F3D7A') },
        ),
      ]
    },
  },
  // 232 · the pharmacy: blue-grey siding, white trim, a grey shingle mansard with the sign on it.
  'bld-0028': {
    note: 'Light blue-grey siding with white trim under a grey shingle mansard, as seen in December 2025. The pharmacy sign is on the mansard, a small panel is over the centre door and the post office panel is at the south end.',
    paint: soft('#AEB9C6'),
    swap: { '#e9e5d8': soft('#AEB9C6'), '#6f7f8c': soft('#5A6270') },
    faces: ([face]) => [
      add(
        drop(face, lettered),
        { kind: 'survey', sign: 'sgn-6208', lines: ['DAVIS ISLANDS', 'PHARMACY'], at: 109.7, z: 3.12, out: 0.75, width: 2.6, height: 0.8, board: white, ink: '#262c30' },
        { kind: 'survey', sign: 'sgn-6209', lines: ['Good Neighbor Pharmacy'], at: 109.7, z: 2.14, out: 0.5, width: 1.7, height: 0.26, board: white, ink: soft('#1F3D7A') },
        { kind: 'survey', sign: 'sgn-6210', lines: ['Post Office'], confirmed: '2025-12', at: 115.9, z: 2.02, out: 0.5, width: 1.4, height: 0.44, board: white, ink: soft('#1F4E9A') },
      ),
    ],
  },
  // 234 · two storeys: white stucco, charcoal awnings, a dark pent roof and a square sign with a round badge.
  'bld-0029': {
    note: 'White stucco with charcoal awnings on the upper windows and a dark shingle pent roof. A white square panel carries a dark round badge. The glass door at the south end is numbered 238.',
    paint: soft('#EEEEEA'),
    swap: { '#f3f1ee': soft('#EEEEEA'), '#5b5550': soft('#4A4E57'), '#262c30': '#2e2e2e', '#a8322a': soft('#B23A2E') },
    faces: ([face]) => [
      add(
        each(drop(face, lettered), (i) => (i.kind === 'shop' && i.from > 124 ? { ...i, door: 'south' } : i)),
        { kind: 'panel', from: 123.2, to: 125.2, base: 3.85, height: 2, paint: '#2b2b2b', out: 0.3 },
        { kind: 'panel', from: 123.27, to: 125.13, base: 3.92, height: 1.86, paint: white, out: 0.34 },
        { kind: 'survey', sign: 'sgn-6211', lines: ['OGGI', 'ITALIAN STREET FOOD'], at: 124.2, z: 4.85, out: 0.44, width: 1.5, ink: white, letter: 0.34 },
        { kind: 'survey', sign: 'sgn-6212', lines: ['238'], numeral: true, at: 128.63, z: 2.36, out: 0.5, width: 0.8, height: 0.26, board: '#e9e7e0', ink },
      ),
    ],
  },
  // 236–238 · Bay Isle: butter yellow stucco. The black awning keeps its street number.
  'bld-0005': {
    note: 'Butter yellow stucco with white trim and black iron balconies. The black entrance awning carries the street number: the script name above it was only partly read and is left off.',
    paint: soft('#E8D28A'),
    faces: ([front, step, court, ...rest]) => [
      front,
      add(step, { kind: 'survey', sign: 'sgn-6214', lines: ['FUSION & SUSHI'], at: 149.5, z: 2.55, out: 0.42, width: 1.4, height: 0.3, board: white, ink }),
      add(court, { kind: 'survey', sign: 'sgn-6215', lines: ['WASH-DRY-FOLD'], at: 156, z: 1.7, out: 0.2, width: 1.7, ink: white, letter: 0.16 }),
      ...rest,
    ],
  },
  // 302 · white gable front with a red base band, two names on the gable.
  'bld-0030': {
    note: 'A white gable front with a red base band and a blue tile roof on the side wing. Two names stand on the gable, as read in July 2024.',
    paint: soft('#F4F4F2'),
    swap: { '#eeeadf': soft('#F4F4F2'), '#c9b79c': soft('#B03A2E'), '#3f6fa3': soft('#2F6DB5') },
    faces: ([north, gable, ...rest]) => [
      north,
      add(
        drop(gable, lettered),
        { kind: 'survey', sign: 'sgn-6235', lines: ['DUCKWEED', 'URBAN GROCERY'], business: 'biz-0032', at: 211, z: 5.05, out: 0.2, width: 4.5, ink: '#1a1a1a', inks: ['#1a1a1a', soft('#D2232A')], letter: 0.5 },
        { kind: 'survey', sign: 'sgn-6236', lines: ['THE BOOZY PIG', 'butchery . kitchen'], at: 211, z: 3.97, out: 0.22, width: 3, height: 0.56, board: white, ink: '#1a1a1a' },
      ),
      ...rest,
    ],
  },
  // 304 · pale yellow stucco under light blue tile pent roofs, a green pub front at the south end.
  'bld-0031': {
    note: 'Pale yellow stucco under light blue tile pent roofs, with a green front at 304 E. Window and door frames are white on the yellow units and green at 304 E. A blue fabric awning at 304 A is lettered in gold. Signs are as read in July 2024.',
    paint: soft('#EED98A'),
    swap: { '#efd696': soft('#EED98A'), '#387851': soft('#3FA34D'), '#5f8fb8': soft('#7FB2D6') },
    faces: ([front, south, ...rest]) => [
      add(
        // Frames are white or silver on the yellow units and green at 304 E (clr-6215).
        each(drop(front, lettered), framed304),
        // The awning is recorded at 304 A. Its width is estimated.
        { kind: 'slope', from: 224.5, to: 228.3, paint: soft('#1F3F8F'), base: 2.55, rise: 0.6, depth: 1.2, seams: 0 },
        { kind: 'survey', sign: 'sgn-6238', lines: ['ANCHOR TAVERN'], at: 226.4, z: 2.86, out: 0.93, width: 3.4, height: 0.28, lean: 0.56, ink: gold, letter: 0.28 },
        { kind: 'survey', sign: 'sgn-6238', lines: ['ANCHOR TAVERN', 'Davis Islands'], at: 226.4, z: 3.85, out: 0.3, width: 2, height: 0.8, board: white, ink },
        { kind: 'survey', sign: 'sgn-6239', lines: ['304'], numeral: true, at: 237.68, z: 2, out: 0.5, width: 0.5, ink: white, letter: 0.18 },
        { kind: 'survey', sign: 'sgn-6240', lines: ['T&L NAILS'], units: ['unt-3234'], z: 3.5, out: 0.3, width: 3.6, ink: soft('#D2232A'), letter: 0.36 },
        { kind: 'survey', sign: 'sgn-6241', lines: ['Molly Malone\'s'], at: 253.3, z: 3.4, out: 0.3, width: 3.2, ink: gold, letter: 0.34 },
      ),
      add(each(south, framed304), { kind: 'survey', sign: 'sgn-6241', lines: ['BEER WINE SPIRITS'], at: 259.05, z: 1.9, out: 0.5, width: 2.4, ink: gold, letter: 0.16 }),
      ...rest,
    ],
  },
  // 311 · the corner store: tan stone veneer, a dark grey fascia and a plain striped brand panel.
  'bld-0032': {
    note: 'Light tan stone veneer under a dark grey fascia. The brand panel at the corner is drawn as a plain white panel with three stripes and the name in plain type.',
    paint: soft('#CDBB98'),
    swap: { '#d2c0a0': soft('#CDBB98'), '#4a4037': '#4a4a4a' },
    faces: ([face, ...rest]) => [
      add(face, {
        kind: 'survey',
        sign: 'sgn-6242',
        lines: ['7-Eleven'],
        at: 233.4,
        z: 4.2,
        out: 0.38,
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
    swap: { '#dccbad': soft('#E9DFC6'), '#af5839': soft('#B5583A') },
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

const repaint = (item: Item, swap: Record<string, string>): Item =>
  JSON.parse(JSON.stringify(item), (_, v) => (typeof v === 'string' && swap[v.toLowerCase()] ? swap[v.toLowerCase()] : v))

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
  // Asked for on every frame of a close view, and the answer for a look never changes: the
  // repainting below copies the whole look, so it is done once.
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
  const swap = patch.swap ?? {}
  const faces = look.faces.map((face) => ({ ...face, items: face.items.map((i) => repaint(i, swap)) }))
  const patched = patch.faces ? patch.faces(faces) : faces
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
