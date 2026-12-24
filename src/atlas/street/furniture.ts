// Street furniture for the present street, from the street survey's furniture rows (fur-).
// The survey gives each thing a station along the street and the frontage it stands at, not a
// measured spot, so every offset here is set against that frontage and marked as such.
// Nothing here is drawn for an earlier year (research ADR-3202).
import { survey, type SurveyItem } from '../../content/streetscape'
import { streetSection } from '../../content/scene'
import { Tools, type Model, type Provenance, dark } from './parts'
import { confidenceOf, prototype } from './props'
import { world } from './route'
import { step } from './ground'

/** The survey counts stations from the north end of the City centreline; the scene from Bosphorous. */
export const stationShift = 257.63
const row = (id: string) => survey.furniture.find((f) => f.id === id)
const stationOf = (item: SurveyItem) => (item.station ? (item.station[0] + item.station[1]) / 2 - stationShift : NaN)

/** Where the walk begins on one side at a station: behind the kerb, or where the flush paving has risen. */
export function walkEdge(s: number, side: -1 | 1) {
  const rows = streetSection?.stations ?? []
  if (!rows.length) return 10.5
  const near = rows.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a))
  const k = side < 0 ? near.west : near.east
  return k.kerb !== null ? k.kerb + 0.28 : k.gutter + 3.2
}

/** How each furniture row is treated: drawn, or left out for a stated reason. */
export type Placement = { id: string; drawn: boolean; why: string; station?: number; side?: -1 | 1; offset?: number }
const notes: Record<string, string> = {
  'fur-6212': 'The City sidewalk centrelines are not drawn. The walk is laid out from the kerb lines the lidar shows.',
  'fur-6231': 'Golf carts are vehicles and are not modelled.',
}
for (let n = 6201; n <= 6211; n++) notes['fur-' + n] = 'A run of City parking points. The stalls are drawn from the paint lines the lidar shows.'

const red = '#b23a2e',
  green = '#4d7a4a',
  orange = '#e0792b',
  cream = '#efe6cf',
  timber = '#a5825c'

export function furniture(model: Model): Placement[] {
  const out: Placement[] = []
  const start = (id: string, name: string, side: -1 | 1, offset: number, note: string, at?: number) => {
    const item = row(id)
    if (!item) return
    const s = at ?? stationOf(item)
    const t = new Tools(model, `${name} • ${id}`)
    const old = (item.month ?? '') < '2024'
    const from: Provenance = {
      source: id,
      date: item.month ?? survey.surveyed.to,
      // Seen in a dated view. The place across the street is set by eye against the frontage.
      confidence: old ? 'interpreted' : confidenceOf(item.evidence) === 'measured' ? 'estimated' : 'interpreted',
      basis: `${note} The survey gives a station along the street only.${old ? ' Last seen in ' + item.month + '; it may have changed.' : ''}`,
      refs: item.sources,
    }
    t.part.from = from
    out.push({ id, drawn: true, why: note, station: s, side, offset })
    return { t, s, d: side * offset, from }
  }
  // A sign post is a square steel tube with a foot; anything thinner is a round leg.
  const post = (t: Tools, s: number, d: number, h: number, paint: string, r = 0.03) => {
    if (r < 0.03) return t.rod(paint, [s, d, step], [s, d, step + h], r, r, 6)
    t.box(paint, s, d, step, 0.05, 0.05, h)
    t.box('#70747a', s, d, step, 0.11, 0.11, 0.035)
  }
  // A sign plate is a thin sheet.
  const plate = (t: Tools, s: number, d: number, z: number, w: number, h: number, paint: string) => t.box(paint, s, d, step + z, w, 0.012, h)

  // Bay Isle courtyard: the fountain stands behind the fence, in the recess of the front.
  const fountain = start('fur-6213', 'Fountain', -1, 23.4, 'Three tiers, white, in the Bay Isle courtyard. Its middle, its width and the three curved benches round it are where the lidar of 2025 shows them.', 153.8)
  if (fountain) {
    const { t, s, d } = fountain
    t.rod('#e9e6dc', [s, d, step], [s, d, step + 0.45], 1.9, 1.9, 20)
    t.rod('#7fb0b4', [s, d, step + 0.45], [s, d, step + 0.47], 1.74, 1.74, 20)
    t.rod('#f3f1e8', [s, d, step + 0.45], [s, d, step + 1.1], 0.16, 0.12, 10)
    t.rod('#f3f1e8', [s, d, step + 1.1], [s, d, step + 1.22], 0.3, 0.8, 14)
    t.rod('#f3f1e8', [s, d, step + 1.22], [s, d, step + 1.75], 0.11, 0.09, 10)
    t.rod('#f3f1e8', [s, d, step + 1.75], [s, d, step + 1.85], 0.2, 0.5, 12)
    t.rod('#f3f1e8', [s, d, step + 1.85], [s, d, step + 2.25], 0.07, 0.05, 8)
    t.rod('#f3f1e8', [s, d, step + 2.25], [s, d, step + 2.32], 0.12, 0.26, 10)
    // The benches: each a quarter of the way round, 3 m from the middle.
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 5; i++) {
        const at = (n: number): [number, number] => [s + Math.cos(((k + 0.5) * 2 * Math.PI) / 3 + (n - 2.5) * 0.28) * 3, d + Math.sin(((k + 0.5) * 2 * Math.PI) / 3 + (n - 2.5) * 0.28) * 3]
        const [a, b] = [at(i), at(i + 1)]
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
        const l = Math.hypot(dx, dy)
        const [nx, ny] = [(-dy / l) * 0.2, (dx / l) * 0.2]
        t.slab('#ddd6c6', [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], step, step + 0.48)
      }
  }
  // The courtyard fence: cream piers with caps, black pickets between them, along the front of the recess.
  const fence = start('fur-6214', 'Courtyard fence', -1, 20.1, 'Black metal pickets between cream stucco piers with caps, across the front of the Bay Isle courtyard recess.', 157.5)
  if (fence) {
    const { t, d, from } = fence
    const [a, b] = [152.2, 162.8]
    const bays = 3
    for (let i = 0; i <= bays; i++) {
      const s = a + ((b - a) * i) / bays
      t.box(cream, s, d, step, 0.45, 0.45, 1.5)
      t.box('#f6efdc', s, d, step + 1.5, 0.56, 0.56, 0.09)
    }
    for (const z of [0.25, 1.2]) t.box(dark, (a + b) / 2, d, step + z, b - a, 0.035, 0.04)
    const picket = prototype(model, 'Fence picket • fur-6214')
    picket.rod(dark, [0, 0, 0], [0, 0, 1], 0.012, 0.012, 4)
    for (let s = a + 0.35; s < b - 0.3; s += 0.14)
      if (Math.abs(((s - a) / ((b - a) / bays)) % 1) > 0.07 && Math.abs(((s - a) / ((b - a) / bays)) % 1) < 0.93)
        picket.part.instances!.push({ at: world(s, d, step + 0.12), scale: [1, 1.22, 1], turn: 0, from })
  }
  const box = start('fur-6215', 'Newspaper box', -1, 19.2, 'A red sidewalk box at the Bay Isle frontage.')
  if (box) {
    box.t.box(red, box.s, box.d, step + 0.1, 0.45, 0.42, 1.0)
    box.t.box('#2a2d30', box.s, box.d + 0.215, step + 0.62, 0.34, 0.01, 0.34)
    for (const k of [-1, 1]) post(box.t, box.s + k * 0.17, box.d, 0.1, dark, 0.02)
  }
  const binAt = walkEdge(147.4, -1) + 0.55
  const bin = start('fur-6216', 'Litter bin', -1, binAt, 'A grey round litter bin at the kerb, Bay Isle frontage.')
  if (bin) {
    bin.t.rod('#6f7273', [bin.s, bin.d, step], [bin.s, bin.d, step + 0.06], 0.3, 0.3, 12)
    bin.t.rod('#8a8d8e', [bin.s, bin.d, step + 0.06], [bin.s, bin.d, step + 0.66], 0.27, 0.285, 12)
    bin.t.rod('#3a3d40', [bin.s, bin.d, step + 0.66], [bin.s, bin.d, step + 0.8], 0.25, 0.25, 12)
    bin.t.rod('#8a8d8e', [bin.s, bin.d, step + 0.8], [bin.s, bin.d, step + 0.85], 0.3, 0.3, 12)
    bin.t.rod('#6f7273', [bin.s, bin.d, step + 0.85], [bin.s, bin.d, step + 0.95], 0.3, 0.16, 12)
  }
  // Parking signs: a post with a plain panel in the sign's colours. The words are too small to letter.
  const limit = start('fur-6217', 'Parking signs', 1, walkEdge(110.4, 1) + 0.35, 'Green and white time-limit signs on posts at the kerb, in front of arcade 223 and 227. One post is drawn before each.')
  if (limit)
    for (const s of [limit.s - 2.4, limit.s + 2.4]) {
      post(limit.t, s, limit.d, 2.4, '#8a8d8e')
      plate(limit.t, s, limit.d - 0.03, 1.85, 0.3, 0.45, '#f4f4ee')
      plate(limit.t, s, limit.d - 0.045, 2.14, 0.3, 0.12, '#2f7d4f')
    }
  const none = start('fur-6218', 'No parking sign', -1, 26.4, 'A “No parking any time” sign on a post beside the Bank OZK entry.')
  if (none) {
    post(none.t, none.s, none.d, 2.3, '#8a8d8e')
    plate(none.t, none.s, none.d + 0.03, 1.8, 0.3, 0.45, '#f4f4ee')
    plate(none.t, none.s, none.d + 0.045, 1.95, 0.2, 0.2, '#b3312b')
  }
  const tow = start('fur-6219', 'Tow-away sign', -1, 21.5, 'A “Tow away zone” sign on a post in the 302 lot, with a disabled parking sign.')
  if (tow) {
    post(tow.t, tow.s, tow.d, 2.3, '#8a8d8e')
    plate(tow.t, tow.s, tow.d + 0.03, 1.85, 0.3, 0.45, '#f4f4ee')
    plate(tow.t, tow.s, tow.d + 0.045, 2.16, 0.3, 0.12, '#b3312b')
    post(tow.t, tow.s + 2.6, tow.d, 2.1, '#8a8d8e')
    plate(tow.t, tow.s + 2.6, tow.d + 0.03, 1.7, 0.3, 0.4, '#2f5fa8')
  }
  // The 220 patio: the umbrellas are laid over the record's tables (see today.ts). Here, the
  // orange posts along its street edge.
  const patio = start('fur-6220', 'Patio posts', -1, 16, 'Orange traffic posts at the street edge of the 220 patio. Their number is not recorded; one is drawn every 1.6 m across the patio front.', 84.4)
  if (patio) {
    const cone = prototype(model, 'Traffic post • fur-6220')
    cone.rod(orange, [0, 0, 0], [0, 0, 1], 0.05, 0.04, 8)
    cone.rod('#f1ede2', [0, 0, 0.7], [0, 0, 0.82], 0.047, 0.045, 8)
    cone.rod('#2a2d30', [0, 0, 0], [0, 0, 0.05], 0.14, 0.12, 8)
    for (let s = 80.4; s <= 88.5; s += 1.6) cone.part.instances!.push({ at: world(s, patio.d, step), scale: [1, 1.05, 1], turn: 0, from: patio.from })
  }
  const rail = start('fur-6221', 'Patio railing', -1, 15.4, 'A low railing in front of the Thai Island patio. The red umbrellas are laid over the record’s tables.', 43.5)
  if (rail) {
    const [a, b] = [40.3, 46.7]
    for (const z of [0.45, 0.9]) rail.t.box(dark, (a + b) / 2, rail.d, step + z, b - a, 0.04, 0.04)
    for (let s = a; s <= b + 0.01; s += (b - a) / 4) post(rail.t, s, rail.d, 0.92, dark, 0.025)
  }
  for (const [id, why] of [
    ['fur-6222', 'Grey market umbrellas and tables in front of 212 to 216: laid over the record’s tables, with one more at the survey’s station.'],
    ['fur-6223', 'Red folding umbrellas and metal tables at 234: the record’s four tables, in red.'],
  ] as const)
    if (row(id)) out.push({ id, drawn: true, why, station: stationOf(row(id)!), side: -1 })
  // 233 and 235: red metal chairs and tables, no umbrellas, outside the covered walk.
  const chairs = start('fur-6224', 'Café tables', 1, 13.9, 'Red metal chairs and tables in front of 233 and 235. Two tables are drawn, one before each.')
  if (chairs)
    for (const s of [chairs.s - 1.7, chairs.s + 1.7]) {
      const { t, d } = chairs
      t.rod('#3a3d40', [s, d, step], [s, d, step + 0.72], 0.03, 0.03, 6)
      t.rod('#8b8f92', [s, d, step + 0.72], [s, d, step + 0.75], 0.36, 0.36, 12)
      for (const k of [-1, 1]) {
        t.box(red, s + k * 0.62, d, step + 0.43, 0.4, 0.4, 0.035)
        t.box(red, s + k * 0.8, d, step + 0.46, 0.035, 0.4, 0.42)
        for (const u of [-0.17, 0.17]) for (const v of [-0.17, 0.17]) post(t, s + k * 0.62 + u, d + v, 0.43, red, 0.014)
      }
    }
  const picnic = start('fur-6225', 'Picnic tables', -1, 17.6, 'Green picnic tables in front of 304. Two are drawn. The covered wood patio at its side is drawn only as its lattice fence.')
  if (picnic)
    for (const s of [picnic.s - 2.2, picnic.s + 1.2]) {
      const { t, d } = picnic
      // Three boards to the top, a board to each seat, and a crossed frame at each end.
      for (const v of [-0.25, 0, 0.25]) t.box(green, s, d + v, step + 0.72, 1.8, 0.235, 0.045)
      for (const k of [-1, 1]) {
        t.box(green, s, d + k * 0.66, step + 0.42, 1.8, 0.26, 0.045)
        const x = s + k * 0.7
        t.box('#3f6a40', x, d, step + 0.37, 0.07, 1.56, 0.05)
        t.box('#3f6a40', x, d, step + 0.67, 0.07, 0.72, 0.05)
        for (const v of [-1, 1]) t.rod('#3f6a40', [x, d + v * 0.72, step], [x, d + v * 0.24, step + 0.7], 0.042, 0.042, 4)
      }
    }
  const lattice = start('fur-6226', 'Lattice fence', -1, 15.6, 'A wood lattice fence around the 304 A patio. Its run is not recorded; 6 m is drawn along the patio front at the survey’s station.')
  if (lattice) {
    const { t, s, d } = lattice
    t.box(timber, s, d, step + 0.1, 6, 0.05, 1.5)
    for (let u = -3; u <= 3.01; u += 2) t.box('#8f6f4c', s + u, d, step, 0.1, 0.1, 1.72)
    t.box('#8f6f4c', s, d, step + 1.6, 6.1, 0.09, 0.07)
  }
  // The 7-Eleven is 311, on the odd side: the survey's side for these two rows is turned round.
  const rack = start('fur-6227', 'Bike rack', 1, 26.1, 'A steel bike rack at the 7-Eleven front (311, the east side). Three hoops are drawn.')
  if (rack)
    for (let i = 0; i < 3; i++) {
      const { t, d } = rack
      const s = rack.s - 1 + i * 0.8
      for (const k of [-1, 1]) post(t, s, d + k * 0.3, 0.8, '#8b8f92', 0.022)
      t.box('#8b8f92', s, d, step + 0.8, 0.044, 0.64, 0.044)
    }
  const guard = start('fur-6228', 'Bollards', 1, 26.4, 'Black steel bollards along the 7-Eleven storefront (311, the east side). Their number is not recorded; one is drawn every 1.6 m.', 237.6)
  if (guard) {
    const bollard = prototype(model, 'Bollard • fur-6228')
    bollard.rod(dark, [0, 0, 0], [0, 0, 1], 0.09, 0.09, 10)
    bollard.rod(dark, [0, 0, 1], [0, 0, 1.06], 0.09, 0.03, 10)
    for (let s = 231.6; s <= 243.7; s += 1.6) if (Math.abs(s - (rack?.s ?? -99)) > 1.6) bollard.part.instances!.push({ at: world(s, guard.d, step), scale: [1, 1, 1], turn: 0, from: guard.from })
  }
  // Festoon lights along the arcade's roof edge: a line with a bulb every 0.6 m.
  const lights = start('fur-6229', 'String lights', 1, 15.36, 'Festoon string lights along the roof edge of the east arcade. The strings over the 220 patio are drawn with its awning (shop-fronts.ts).', 128.3)
  if (lights) {
    const { t, d, from } = lights
    const [a, b] = [95.2, 161.4]
    t.box('#2a2d30', (a + b) / 2, d, step + 2.6, b - a, 0.012, 0.012)
    const bulb = prototype(model, 'Festoon bulb • fur-6229')
    bulb.rod('#f6e2a4', [0, 0, -0.09], [0, 0, 0], 0.035, 0.02, 6)
    for (let s = a + 0.3; s < b; s += 0.6) bulb.part.instances!.push({ at: world(s, d, step + 2.6), scale: [1, 1, 1], turn: 0, from })
  }
  const pole = start('fur-6230', 'Utility pole', 1, 46.3, 'Wood utility poles with overhead lines stand in the alley behind the east arcade. One pole is drawn at the survey’s station; the others and the lines are not placed.')
  if (pole) {
    pole.t.rod('#7d6a55', [pole.s, pole.d, 0], [pole.s, pole.d, 10.5], 0.15, 0.1, 8)
    pole.t.box('#6f5d4a', pole.s, pole.d, 9.6, 2.2, 0.1, 0.1)
  }
  for (const item of survey.furniture) if (!out.some((p) => p.id === item.id)) out.push({ id: item.id, drawn: false, why: notes[item.id] ?? 'Not drawn.' })
  return out
}
