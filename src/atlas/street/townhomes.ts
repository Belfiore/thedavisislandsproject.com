// The eight townhomes of 1997 between the boulevard and the bay: one building of eight homes that share their walls, the
// two at the ends larger, under one roof, with their garages in a second row along the alley.
//
// No photograph of the front, the back or the walls is held here. What there is:
// - the lidar of January 2025, seen from both sides: every level, the skirt of tile and its slopes, the raised roofs of
//   the two ends, the bays, balconies and party walls at the back, the courts and what covers them, the garage row, the
//   entries that lie back in the front in mirrored pairs with a wide window beside each, the steps and the planting beds;
// - the aerial photograph of the winter of 2022 to 2023: the roofs' colors, the beds with their cream curbs, the walks;
// - the County's record: stucco, barrel tile, two storeys, a porch and a garage for two cars each, 1997.
// So the shape is measured. Not known are the windows of the upper floor and of the ends, the heads of the entries, the
// doors, the lamps, the downspouts, and every color but the roofs'. They are drawn as was usual for such a row in its
// year, and count as estimated: white aluminum windows with bars, a raised band of stucco round each, a lantern at every
// door and a downspout where two homes meet.
//
// Places are metres along the row from its north end (`u`, toward the south-southeast) and out of its front toward the
// street (`v`), and heights are over the ground beside it.
import { sceneBuildings } from '../../content/scene'
import { shaded, Side } from './house'
import { bars, cap, casing, dark, grown, pane, panes, wall, type Hole, type XY } from './masonry'
import type { Models } from './models'
import { Tools, type Finish, type Model, type Part, type Provenance } from './parts'
import { unit } from './rooftop'
import type { V } from './route'
import { sunlit } from './surround'
import type { Tint } from './villa-de-leon'

/** The outline all eight are drawn under, and the others, from north to south. */
export const townhomes = ['city-51680', 'city-374119', 'city-187107', 'city-388606', 'city-21645', 'city-83776', 'city-238060', 'city-244095']
/** Their garage row, which the City's outlines take in only in part. */
const garageRow = 'lid-+129+055'

/** Where the north end of the front stands, east and south in the scene, the bearing the row runs on, and the lawn. */
const at = { x: 518.5, z: -560, turn: (154 * Math.PI) / 180, lawn: 0.5 }
const [ux, uz] = [Math.sin(at.turn), -Math.cos(at.turn)]
/** A place on the row in the scene. */
export const rowPoint = (u: number, v: number, h: number): V => [at.x + ux * u + uz * v, at.lawn + h, at.z + uz * u - ux * v]

/** The two ends and the walls between the homes. */
const lines = [0, 7.2, 13.75, 20.3, 26.8, 33.25, 39.75, 46.25, 54.05]
const south = lines[8]
/** The levels: the ground floor, the floor over it, the flat of the roof, the eave, and the raised flats of the ends. */
const levels = { ground: 1.3, upper: 4.75, deck: 8.58, eave: 7.92, high: 9.5 }
/** How far back things stand: the front wall, where the tile meets the flat, the back wall of each floor, the bays, the courts, the garages. */
const front = -0.35,
  rear = -15,
  upperRear = -13.4,
  bay = -14.9,
  garages = { back: -18.1, front: -24.8, deck: 4.05 }

const from: Provenance = {
  source: 'USGS 3DEP lidar, January 2025, with the County’s aerial photograph and record',
  date: '2025',
  confidence: 'interpreted',
  basis: 'Its levels, roofs, bays, balconies, courts, garages, entries, steps and beds were read off the lidar and the aerial photograph. No photograph of its walls is held: the upper windows and the bars of all of them, the doors, the arches, the lamps, the downspouts and the colors of the walls are the usual ones for a row of 1997 and are estimated.',
}

/** The line of the back of the upper floor: bays with slanted sides at every other wall between homes, and the balconies' wall between them. */
function behind(): XY[] {
  const out: XY[] = [[0, upperRear]]
  for (const p of [lines[1], lines[3], lines[5], lines[7]]) out.push([p - 4.1, upperRear], [p - 2.7, bay], [p + 2.7, bay], [p + 4.1, upperRear])
  return [...out, [south, upperRear]]
}
/** Where the tile of the roof begins and ends: under the flat at the front, at the eave to the street, and under the flat at the back. The lidar and the aerial photograph agree on them to about two hands. */
const [inner, brow, tail] = [-0.4, 0.55, -12.9]
/** The height of the tile at the back, which falls on from the flat, a narrow strip over the balconies and a wide one over the bays. */
const skirtAt = (v: number) => levels.deck - 0.06 + (v - tail) * 0.62
/** How far the tile at the back reaches out over the wall under it. */
const lap = (v: number) => (v === bay ? 0.2 : 0.1)
/** A tone moved by so much in its red, its green and its blue. */
const moved = (hex: string, by: V) => '#' + by.map((k, i) => Math.min(255, Math.round(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * k)).toString(16).padStart(2, '0')).join('')

function draw(model: Model, id: number, tint: Tint) {
  const made: Record<string, Finish> = {}
  const parts: Part[] = []
  const tools = (name: string) => {
    const t = new Tools(model, 'Townhomes • ' + name, id, rowPoint)
    t.part.from = from
    t.part.finish = made
    parts.push(t.part)
    return t
  }
  const { wall: stucco, trim, tile } = tint
  // The home at the north end was being roofed anew when the aerial photograph was taken, in December 2022: its new tiles lay in
  // stacks on the white underlay, cleaner and redder than the weathered ones of the seven beside it, by about so much.
  const fresh = moved(tile, [1.05, 0.98, 0.99])
  const paint = {
    frame: '#f4f0e6',
    sash: '#f3efe5',
    drapes: '#cdc8ba',
    lamp: '#3a3632',
    door: '#5f4130',
    rail: '#33393b',
    floor: '#d6cebf',
    step: '#bdb8ae',
    curb: shaded(trim, 0.12),
    soil: '#6e5143',
    // The ground under dense planting, and the lawn of the first garden, which is a dull dark green in the photograph from the air.
    mulch: '#5b5240',
    grass: '#626d45',
    court: '#c6b8a4',
    metal: '#d4d4c9',
    sheet: '#cdd4d3',
    white: '#ece9e0',
    lip: '#efeadd',
    gate: '#f3efe4',
  }
  // What stands in the open courts: tables and seats in the grays and the white they have from the air.
  const furniture = { rug: '#a9aaa4', seat: '#7f7a72', white: '#eeece4', dark: '#4c4844' }
  Object.assign(made, { [stucco]: 'stucco', [trim]: 'stucco', [paint.curb]: 'stucco', [tile]: 'barrel-tile', [fresh]: 'barrel-tile', [paint.step]: 'concrete', [paint.floor]: 'concrete', [paint.court]: 'paver', [paint.metal]: 'metal-seam', [paint.sheet]: 'metal-seam', [paint.sash]: 'metal', [paint.drapes]: 'metal', [paint.white]: 'membrane', [paint.lip]: 'stucco', [paint.grass]: 'grass', [paint.soil]: 'sand', [paint.mulch]: 'sand', [furniture.rug]: 'concrete', [furniture.white]: 'metal' })
  // Each home had its flat roof coated at its own time, and each has the color that was read for it.
  const decks = townhomes.map((one) => sunlit(sceneBuildings.find((b) => b.id === one)?.look?.roof2 ?? '#b8b3ab'))
  for (const color of decks) made[color] = 'membrane'

  const w = tools('walls')
  /**
   * A window set back in its opening: leaves side by side, bars across them, the sky in its upper part, a sheer behind some.
   * Its bars and its sheer have the finish of metal, for a matt face is set back a little where a wall is seen aslant, and
   * from the usual distance all of them stood behind their own glass.
   */
  const window = (s: Side, h: Hole, leaves: number, rows = 1, drapes = false) => pane(s, h.m, h.z, h.wide, h.high, -(h.deep ?? 0.16), { frame: paint.sash, border: 0.09, leaves, rows, sash: rows === 2, tone: panes.room, sky: 0.3, arch: h.arch, ...(drapes ? { drapes: paint.drapes } : {}) })
  // Openings are told by where they stand along the row. Seen from the street its south end is at the left.
  const ahead = (u: number) => south - u
  /** The entries lie toward the wall shared with the home they are paired with, at the ends of the row toward its corners. */
  const homes = townhomes.map((_, i) => {
    const [a, b] = [lines[i], lines[i + 1]]
    const low = i % 2 === 0
    // The middle of the entry and of the wide window beside it, as the lidar has them.
    return { a, b, low, entry: low ? (i ? a + 1.5 : 1.6) : i === 7 ? 52.2 : b - 1.4, window: low ? (i ? b - 1.95 : 5.45) : i === 7 ? 48.4 : a + 1.95 }
  })
  const arch = 0.46
  const holes: Hole[] = homes.flatMap(({ entry, window: win }) => [
    { m: ahead(entry), z: levels.ground, wide: 1.9, high: 2.15, arch, deep: 1.05 },
    { m: ahead(win), z: 1.85, wide: 2.7, high: 1.85, deep: 0.28 },
    // The upper floor: over the wide window a pair, over the entry one with an arched head.
    { m: ahead(win) - 0.78, z: 5.5, wide: 1.15, high: 1.55, deep: 0.16 },
    { m: ahead(win) + 0.78, z: 5.5, wide: 1.15, high: 1.55, deep: 0.16 },
    { m: ahead(entry), z: 5.3, wide: 1.15, high: 1.45, arch: 0.4, deep: 0.16 },
  ])
  const face = wall(w, stucco, [south, front], [0, front], -0.4, levels.eave, holes)
  holes.forEach((h, k) => {
    const kind = k % 5
    if (kind === 0) {
      // The entry: a small porch in the wall, with the door at its back.
      const [l, r] = [h.m - h.wide / 2, h.m + h.wide / 2],
        top = h.z + h.high + arch
      face.pane(shaded(stucco, -0.05), l, r, h.z, top, -1.05)
      w.quad(paint.floor, face.at(l, h.z + 0.01), face.at(r, h.z + 0.01), face.at(r, h.z + 0.01, -1.05), face.at(l, h.z + 0.01, -1.05))
      face.pane(paint.frame, h.m - 0.58, h.m + 0.58, h.z, h.z + 2.2, -1.03)
      face.pane(paint.door, h.m - 0.48, h.m + 0.48, h.z + 0.02, h.z + 2.1, -1.015)
      for (const [z0, z1] of [[0.18, 0.95], [1.12, 1.9]]) for (const side of [-1, 1]) face.pane(shaded(paint.door, -0.22), h.m + side * 0.22 - 0.15, h.m + side * 0.22 + 0.15, h.z + z0, h.z + z1, -1.005)
    } else {
      window(face, h, kind === 1 ? 3 : 2, 2, kind === 1)
      face.block(trim, h.m - h.wide / 2 - 0.18, h.m + h.wide / 2 + 0.18, h.z - 0.13, h.z, 0.1)
      casing(face, h.m - h.wide / 2, h.m + h.wide / 2, h.z, h.z + h.high, 0.13, trim, 0.05, h.arch)
    }
    if (kind) return
    casing(face, h.m - h.wide / 2, h.m + h.wide / 2, h.z, h.z + h.high, 0.15, trim, 0.05, arch)
    // Its lantern hangs beside it on the side away from the wall between the homes.
    const lamp = h.m + (homes[Math.floor(k / 5)].low ? -1 : 1) * 1.42
    face.block(paint.lamp, lamp - 0.09, lamp + 0.09, 3.02, 3.36, 0.2)
    face.block('#e9ddbd', lamp - 0.06, lamp + 0.06, 3.07, 3.27, 0.22)
  })
  // Where two homes meet a downspout comes from the eave to the bed.
  for (const u of lines.slice(1, 8)) {
    face.block(paint.frame, ahead(u) - 0.055, ahead(u) + 0.055, 0.5, levels.eave - 0.12, 0.1)
    face.block(paint.frame, ahead(u) - 0.13, ahead(u) + 0.13, levels.eave - 0.32, levels.eave - 0.12, 0.17)
  }

  // The two ends, with a few windows, alike.
  for (const end of [0, 1]) {
    const [a, b]: [XY, XY] = end ? [[south, rear], [south, front]] : [[0, front], [0, rear]]
    const long = front - rear
    const place = (deep: number) => (end ? long - deep : deep)
    const cuts: Hole[] = [
      { m: place(3), z: 2.15, wide: 1.15, high: 1.5 },
      { m: place(7.6), z: 2.55, wide: 0.8, high: 1.1 },
      { m: place(3), z: 5.5, wide: 1.15, high: 1.55 },
      { m: place(7.6), z: 5.95, wide: 0.8, high: 1.1 },
      { m: place(11), z: 5.5, wide: 1.15, high: 1.55 },
    ]
    // The ground floor goes back farther than the floor over it, and its flat top is the balcony's floor.
    const back = long - (front - upperRear)
    const s = wall(w, stucco, a, b, -0.4, levels.upper, cuts.filter((h) => h.z < 4))
    const over = end ? wall(w, stucco, [south, upperRear], [south, front], levels.upper, 7.95, cuts.filter((h) => h.z > 4).map((h) => ({ ...h, m: h.m - back }))) : wall(w, stucco, [0, front], [0, upperRear], levels.upper, 7.95, cuts.filter((h) => h.z > 4))
    for (const h of cuts) {
      const own = h.z > 4 ? over : s
      const hole = h.z > 4 && end ? { ...h, m: h.m - back } : h
      window(own, hole, h.wide > 1 ? 2 : 1, 2)
      own.block(trim, hole.m - h.wide / 2 - 0.08, hole.m + h.wide / 2 + 0.08, h.z - 0.1, h.z, 0.07)
    }
  }

  // The back. Below, each home opens on its court. Above, bays and balconies take turns.
  const lower: Hole[] = homes.flatMap(({ a, b, low }) => {
    // The bay is at the wall this home shares on one side, and its balcony at the other.
    const [bayed, open] = low ? [b, a] : [a, b]
    return [
      { m: (bayed + open) / 2 + Math.sign(bayed - open) * 0.9, z: levels.ground, wide: 2.4, high: 2.15, deep: 0.16 },
      { m: open + Math.sign(bayed - open) * 1.15, z: levels.ground, wide: 0.95, high: 2.1, deep: 0.16 },
    ]
  })
  const ground = wall(w, stucco, [0, rear], [south, rear], -0.4, levels.upper, lower)
  lower.forEach((h, k) => (k % 2 ? (dark(ground, h, paint.door), ground.pane(paint.sash, h.m - 0.32, h.m + 0.32, h.z + 1, h.z + 1.9, -0.145), ground.pane(panes.room, h.m - 0.25, h.m + 0.25, h.z + 1.07, h.z + 1.83, -0.13)) : window(ground, h, 3, 1, k % 4 === 0)))
  const run = behind()
  for (let i = 0; i + 1 < run.length; i++) {
    const [a, b] = [run[i], run[i + 1]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    // Its head follows the tile, which falls toward the back: the slanted sides of a bay are higher at the house.
    const top: [number, number] = [skirtAt(a[1] - 0.12), skirtAt(b[1] - 0.12)]
    const slant = a[1] !== b[1],
      flat = !slant && a[1] === bay
    // Two homes share each bay, with one window to each side of the wall between them.
    const cuts: Hole[] = slant ? [{ m: long / 2, z: 5.24, wide: 0.75, high: 1.2 }] : flat ? [{ m: long * 0.27, z: 5.24, wide: 1.45, high: 1.2 }, { m: long * 0.73, z: 5.24, wide: 1.45, high: 1.2 }] : []
    if (!slant && !flat) {
      const middle = lines.find((p) => p > a[0] + 0.5 && p < b[0] - 0.5)
      for (const [l, r] of middle ? [[a[0], middle], [middle, b[0]]] : [[a[0], b[0]]]) if (r - l > 1.6) cuts.push({ m: (l + r) / 2 - a[0], z: levels.upper + 0.04, wide: Math.min(1.9, r - l - 0.5), high: 2.1 })
    }
    const s = wall(w, stucco, a, b, levels.upper - 0.1, top, cuts)
    for (const h of cuts) {
      window(s, h, h.wide > 1.2 ? 2 : 1, h.high > 2 ? 1 : 2)
      if (h.high < 2) s.block(trim, h.m - h.wide / 2 - 0.07, h.m + h.wide / 2 + 0.07, h.z - 0.09, h.z, 0.06)
    }
  }
  const b = tools('balconies and courts')
  // The balconies: the flat of the ground floor, behind a solid wall a metre high.
  for (let i = 0; i + 1 < run.length; i++) {
    const [p, q] = [run[i], run[i + 1]]
    if (p[1] !== upperRear || q[1] !== upperRear) continue
    const [l, r] = [i ? p[0] - 1.4 : p[0], i + 2 < run.length ? q[0] + 1.4 : q[0]]
    b.quad(paint.floor, [l, rear, levels.upper], [r, rear, levels.upper], [r, upperRear, levels.upper], [l, upperRear, levels.upper])
    b.slab(stucco, [[l, rear - 0.02], [r, rear - 0.02], [r, rear + 0.18], [l, rear + 0.18]], levels.upper - 0.1, 5.72)
    b.slab(paint.lip, [[l, rear - 0.07], [r, rear - 0.07], [r, rear + 0.23], [l, rear + 0.23]], 5.72, 5.8)
  }
  for (const u of [0.11, south - 0.11]) b.slab(stucco, [[u - 0.11, rear], [u + 0.11, rear], [u + 0.11, upperRear], [u - 0.11, upperRear]], levels.upper, 5.8)
  // The wall between two homes goes on past the house between their balconies, and as a low pier in the middle of a bay.
  for (const [i, u] of lines.slice(1, 8).entries()) i % 2 ? b.slab(stucco, [[u - 0.14, -15.75], [u + 0.14, -15.75], [u + 0.14, upperRear], [u - 0.14, upperRear]], levels.upper - 0.1, 7.3, paint.lip) : b.slab(stucco, [[u - 0.14, bay - 0.4], [u + 0.14, bay - 0.4], [u + 0.14, bay], [u - 0.14, bay]], levels.upper - 0.1, 6.75, paint.lip)
  // One balcony has a roof of ribbed sheets over it, pale blue-gray and in two panels, cut aslant along the bay beside it. The
  // photograph shows such a sheet over the balconies of the sixth home and the eighth too. The lidar of January 2025 looks down on
  // their open floors: they were gone by then.
  b.slab(paint.sheet, [[23.2, -15.9], [25.36, -15.9], [25.36, upperRear], [24.2, upperRear], [23.2, -14.6]], 7.1, 7.19)
  b.slab(paint.sheet, [[25.44, -15.9], [26.64, -15.9], [26.64, upperRear], [25.44, upperRear]], 7.1, 7.19)
  b.slab(paint.white, [[25.36, -15.94], [25.44, -15.94], [25.44, upperRear], [25.36, upperRear]], 7.06, 7.24)
  b.slab(paint.white, [[23.16, -15.98], [26.66, -15.98], [26.66, -15.88], [23.16, -15.88]], 7.02, 7.2)
  for (const u of [23.3, 26.5]) b.box(paint.white, u, -15.9, 0.1, 0.1, 0.1, 7.04)

  // The courts: a terrace at the height of the floor beside a passage at the height of the garage, between walls.
  const court = garages.back
  for (const [i, { a: l, b: r }] of homes.entries()) {
    const aisle = i % 2 === 0 ? [l, l + 1.75] : [r - 1.75, r]
    const patio = i % 2 === 0 ? [l + 1.75, r] : [l, r - 1.75]
    // Each terrace is laid in its own stone, by the photograph from the air. There the whole court lies in soft light: here the walls
    // and the house keep the sun off it, so each tone is taken a third lighter, or the courts look like holes from above.
    const laid = ['#c79a7a', '#d5b893', '#a5a299', '#b7b0a4', '#a8937f', '#a29c92', '#b3aca1', '#b7b0a4'][i]
    made[laid] = 'paver'
    b.slab(stucco, [[patio[0], court], [patio[1], court], [patio[1], rear], [patio[0], rear]], 0, levels.ground - 0.02, laid)
    b.quad(paint.court, [aisle[0], court, 0.25], [aisle[1], court, 0.25], [aisle[1], rear, 0.25], [aisle[0], rear, 0.25])
    for (let k = 0; k < 5; k++) b.slab(paint.step, [[aisle[0], rear - 0.3 * (k + 1)], [aisle[1], rear - 0.3 * (k + 1)], [aisle[1], rear], [aisle[0], rear]], 0.25, levels.ground - 0.21 * (k + 0.5))
  }
  for (const u of lines) {
    const m = Math.max(0.12, Math.min(south - 0.12, u))
    b.slab(stucco, [[m - 0.12, court], [m + 0.12, court], [m + 0.12, rear], [m - 0.12, rear]], -0.3, 3.9, paint.lip)
  }
  // The furniture of the open courts, where the photograph from the air has it. Its height is the ordinary one.
  {
    const on = levels.ground
    const seat = (u: number, v: number, wide: number, deep: number, back: 'u' | 'v', way: number, color: string, foot = on) => {
      b.box(color, u, v, foot, wide, deep, 0.42)
      if (back === 'u') b.box(shaded(color, -0.12), u + (way * (wide - 0.18)) / 2, v, foot + 0.42, 0.18, deep, 0.36)
      else b.box(shaded(color, -0.12), u, v + (way * (deep - 0.18)) / 2, foot + 0.42, wide, 0.18, 0.36)
    }
    const round = (u: number, v: number, r: number, foot: number, top: number, color: string) => {
      const ring = Array.from({ length: 10 }, (_, k): XY => [u + r * Math.cos((k * Math.PI) / 5), v + r * Math.sin((k * Math.PI) / 5)])
      b.slab(color, ring, foot, top)
    }
    // The first: two white chairs. The third: a sofa along the passage and a low white table on a gray rug.
    for (const [u, v] of [[3.3, -17], [4.1, -16.3]]) seat(u, v, 0.55, 0.55, 'u', -1, furniture.white)
    b.quad(furniture.rug, [16.1, -17.4, on + 0.005], [18, -17.4, on + 0.005], [18, -15.7, on + 0.005], [16.1, -15.7, on + 0.005])
    seat(15.95, -16.65, 0.8, 2, 'u', -1, furniture.seat)
    b.box(furniture.white, 17, -16.45, on, 0.85, 0.85, 0.4)
    // The fifth: a round white table with four chairs, and two more beside the passage. On its balcony two pale seats.
    b.box(furniture.dark, 31.3, -16.45, on, 0.14, 0.14, 0.7)
    round(31.3, -16.45, 0.65, on + 0.7, on + 0.75, furniture.white)
    for (const [u, v, back, way] of [[30.35, -16.55, 'u', -1], [32.3, -16.4, 'u', 1], [31.2, -15.5, 'v', 1], [31.75, -17.4, 'v', -1], [28.9, -17.3, 'u', -1], [28.9, -16.4, 'u', -1]] as const) seat(u, v, 0.52, 0.52, back, way, furniture.white)
    for (const u of [28, 28.85]) seat(u, -14.45, 0.7, 0.75, 'v', 1, furniture.white, levels.upper)
    // The seventh: a pale sofa round two sides of a gray rug, with a low dark table.
    b.quad(furniture.rug, [42.5, -17.2, on + 0.005], [45.1, -17.2, on + 0.005], [45.1, -15.5, on + 0.005], [42.5, -15.5, on + 0.005])
    seat(44.4, -17.6, 2.4, 0.75, 'v', -1, '#dcd3c4')
    seat(45.65, -16.4, 0.75, 1.7, 'u', 1, '#dcd3c4')
    b.box(furniture.dark, 43.9, -16.3, on, 0.6, 0.6, 0.4)
    // And yellow-green plants in a row on its balcony.
    for (const [u, tall, green] of [[41, 0.8, '#8a8f45'], [41.8, 0.95, '#6f7d3f'], [42.55, 0.9, '#939848'], [43.2, 0.7, '#6f7d3f']] as const) {
      b.rod(green, [u, -14.45, levels.upper], [u, -14.45, levels.upper + tall * 0.55], 0.2, 0.42, 7)
      b.rod(shaded(green, 0.1), [u, -14.45, levels.upper + tall * 0.55], [u, -14.45, levels.upper + tall], 0.42, 0.12, 7)
    }
  }
  // Three courts have a roof over them, each its own.
  const cover = (color: string, l: number, r: number, low: number, high: number) => {
    b.quad(color, [l, court + 0.1, low], [r, court + 0.1, low], [r, rear, high], [l, rear, high])
    b.quad(shaded(color, -0.2), [l, court + 0.1, low - 0.1], [r, court + 0.1, low - 0.1], [r, court + 0.1, low], [l, court + 0.1, low])
    for (const u of [l + 0.1, r - 0.1]) b.box(paint.white, u, court + 0.25, 0.2, 0.1, 0.1, low - 0.25)
  }
  cover(paint.white, 22.3, 26.6, 4.42, 4.5)
  cover(paint.metal, 35.4, 38.6, 3.44, 3.8)
  cover(paint.white, 46.4, 53.3, 4.42, 4.53)

  roofs()
  function roofs() {
    const t = tools('roof')
    const { deck, eave, high } = levels
    // The ends rise: a flat of their own in the middle, and tile falling from it to every side.
    const ends = [
      { out: -0.5, l: 2, r: 5.8, in: 7.3 },
      { out: south + 0.5, l: 52.1, r: 48.6, in: 46.4 },
    ]
    const [north, far] = ends
    // The flat between, in the color each home has.
    lines.slice(1, 8).forEach((_, k) => {
      const [l, r] = [k ? lines[k + 1] : north.in, k < 6 ? lines[k + 2] : far.in]
      if (k > 5) return
      const to = k === 5 ? far.in : r
      t.quad(decks[k + 1], [l, inner, deck + 0.08], [to, inner, deck + 0.08], [to, tail, deck - 0.06], [l, tail, deck - 0.06])
    })
    t.quad(tile, [north.in, brow, eave], [far.in, brow, eave], [far.in, inner, deck + 0.1], [north.in, inner, deck + 0.1])
    // The curb where the tile meets the flat.
    t.quad(paint.lip, [north.in, inner, deck + 0.1], [far.in, inner, deck + 0.1], [far.in, inner - 0.22, deck + 0.1], [north.in, inner - 0.22, deck + 0.1])
    t.quad(paint.lip, [north.in, tail, deck - 0.04], [far.in, tail, deck - 0.04], [far.in, tail + 0.2, deck - 0.04], [north.in, tail + 0.2, deck - 0.04])
    for (const [k, e] of ends.entries()) {
      const top: V[] = [[e.l, -2.05, high], [e.r, -2.05, high], [e.r, -10.9, high], [e.l, -10.9, high]]
      const [a, c, d, f] = top
      const foot: V = [e.out, brow, eave]
      const heel: V = [e.out, upperRear - lap(upperRear), skirtAt(upperRear - lap(upperRear))]
      const own = k ? tile : fresh
      const hipped: V = [e.out + (e.in > e.out ? 1 : -1), tail, deck - 0.06]
      // To the street, outward, inward and to the back.
      t.quad(own, foot, [e.in, brow, eave], [e.in, inner, deck + 0.1])
      t.quad(own, foot, [e.in, inner, deck + 0.1], c, a)
      t.quad(own, foot, a, f, hipped)
      t.quad(own, foot, hipped, heel)
      t.quad(own, c, [e.in, inner, deck + 0.1], [e.in, tail, deck - 0.06], d)
      t.quad(own, f, d, [e.in, tail, deck - 0.06], hipped)
      for (const [p, q] of [[a, foot], [c, [e.in, inner, deck + 0.1] as V], [f, hipped], [hipped, heel], [d, [e.in, tail, deck - 0.06] as V]] as [V, V][]) cap(t, shaded(own, -0.08), p, q, 0.09)
      // The flat with a white curb round it.
      t.quad(decks[k ? 7 : 0], a, c, d, f)
      for (let i = 0; i < 4; i++) {
        const [p, q] = [top[i], top[(i + 1) % 4]]
        t.quad(paint.lip, [p[0], p[1], high - 0.05], [q[0], q[1], high - 0.05], [q[0], q[1], high + 0.2], [p[0], p[1], high + 0.2])
        const m: XY = [(e.l + e.r) / 2, -6.5]
        const back = (c: V): V => [c[0] + Math.sign(m[0] - c[0]) * 0.2, c[1] + Math.sign(m[1] - c[1]) * 0.2, high + 0.2]
        t.quad(paint.lip, [p[0], p[1], high + 0.2], [q[0], q[1], high + 0.2], back(q), back(p))
        t.quad(paint.lip, back(p), back(q), [back(q)[0], back(q)[1], high], [back(p)[0], back(p)[1], high])
      }
      // The verge down the outer side has a thickness, as the eave has.
      t.quad(shaded(paint.frame, -0.06), foot, heel, [heel[0], heel[1], heel[2] - 0.16], [foot[0], foot[1], foot[2] - 0.16])
      t.quad(shaded(paint.frame, -0.2), [foot[0], foot[1], foot[2] - 0.16], [heel[0], heel[1], heel[2] - 0.16], [e.out + (k ? -0.5 : 0.5), upperRear, heel[2] - 0.12], [e.out + (k ? -0.5 : 0.5), front, eave - 0.12])
    }
    // The eave to the street: its edge and its underside.
    t.quad(shaded(paint.frame, -0.06), [north.out, brow, eave - 0.16], [far.out, brow, eave - 0.16], [far.out, brow, eave], [north.out, brow, eave])
    t.quad(shaded(paint.frame, -0.2), [north.out, brow, eave - 0.16], [far.out, brow, eave - 0.16], [far.out, front, eave - 0.1], [north.out, front, eave - 0.1])
    // The skirt at the back is one slope, cut along the bays.
    const line: V[] = behind().map(([u, v], i, all) => [i === 0 ? north.out : i === all.length - 1 ? far.out : u, v - lap(v), skirtAt(v - lap(v))])
    // The new tile ends at the first wall between two homes, in the middle of a bay.
    line.splice(3, 0, [lines[1], bay - lap(bay), skirtAt(bay - lap(bay))])
    const ridge = (u: number): V => [Math.max(north.out + 1, Math.min(far.out - 1, u)), tail, deck - 0.06]
    for (let i = 0; i + 1 < line.length; i++) {
      const [p, q] = [line[i], line[i + 1]]
      t.quad(q[0] <= lines[1] ? fresh : tile, ridge(p[0]), p, q, ridge(q[0]))
      t.quad(shaded(paint.frame, -0.06), p, q, [q[0], q[1], q[2] - 0.15], [p[0], p[1], p[2] - 0.15])
      t.quad(shaded(paint.frame, -0.2), [p[0], p[1], p[2] - 0.15], [q[0], q[1], q[2] - 0.15], [q[0], q[1] + 0.25, q[2] - 0.12], [p[0], p[1] + 0.25, p[2] - 0.12])
    }
    // One machine to a home on the flat, as measured.
    for (const [u, v, wide] of [[4.3, -4.9, 1.1], [10.35, -5.5, 1.5], [17.5, -5.5, 1.1], [23.3, -5.6, 1.3], [30.6, -5.5, 1.7], [36.4, -5.5, 1.2], [43.5, -5.25, 1.3], [49.75, -5.6, 1.1]]) {
      const base = u < 6 || u > 48 ? high : deck
      unit(t, { ring: [[u - wide / 2, v - 0.52], [u + wide / 2, v - 0.52], [u + wide / 2, v + 0.52], [u - wide / 2, v + 0.52]], base: base + 0.05, top: base + 1.15, kind: 'plant' }, 0, stucco, [])
    }
  }

  const g = tools('garages')
  // Eight garages for two cars under one flat roof, with a low white rim and a strip of tile along the alley.
  {
    const { back, front: alley, deck } = garages
    const [l, r] = [-0.35, south + 0.15]
    // Seen from the alley the north end is at the left.
    const doors: Hole[] = homes.map(({ a, b: c }) => ({ m: (a + c) / 2 - l, z: 0, wide: 4.88, high: 2.2, deep: 0.2 }))
    const s = wall(g, stucco, [l, alley], [r, alley], -0.35, 3.35, doors)
    for (const h of doors) {
      const [p, q] = [h.m - h.wide / 2, h.m + h.wide / 2]
      s.pane(paint.gate, p, q, 0, h.high, -0.2)
      // Four sections, each with its panels.
      for (let i = 1; i < 4; i++) s.pane(shaded(paint.gate, -0.22), p, q, i * 0.55 - 0.015, i * 0.55 + 0.015, -0.185)
      for (let i = 0; i < 4; i++) for (let k = 0; k < 8; k++) s.pane(shaded(paint.gate, -0.07), p + 0.61 * k + 0.09, p + 0.61 * k + 0.52, i * 0.55 + 0.1, i * 0.55 + 0.45, -0.19)
      s.pane(trim, p - 0.12, p, 0, h.high + 0.12, 0.025)
      s.pane(trim, q, q + 0.12, 0, h.high + 0.12, 0.025)
      s.pane(trim, p, q, h.high, h.high + 0.12, 0.025)
    }
    for (const u of lines.slice(1, 8)) {
      const m = u - l
      s.block('#4a4a44', m - 0.09, m + 0.09, 2.35, 2.68, 0.14)
    }
    wall(g, stucco, [r, alley], [r, back], -0.35, deck + 0.05)
    wall(g, stucco, [l, back], [l, alley], -0.35, deck + 0.05)
    // To the courts, a door from each passage.
    const ways: Hole[] = homes.map(({ a, b: c }, i) => ({ m: r - (i % 2 === 0 ? a + 0.95 : c - 0.95), z: 0.25, wide: 0.92, high: 2.05, deep: 0.1 }))
    const inward = wall(g, stucco, [r, back], [l, back], -0.35, 3.95, ways)
    for (const h of ways) dark(inward, h, paint.gate)
    // Two of the eight have had their roof coated anew: the rest is the gray it was laid in.
    for (const [p, q, color] of [[l, 7.3, '#8b8e8b'], [7.3, 14.2, '#c3c9ca'], [14.2, 46.1, '#8b8e8b'], [46.1, r, '#c3c9ca']] as const) {
      g.quad(color, [p, back, 3.87], [q, back, 3.87], [q, -24, deck + 0.04], [p, -24, deck + 0.04])
      made[color] = 'membrane'
    }
    // The rim, white from the air.
    g.slab(paint.lip, [[l, back - 0.22], [r, back - 0.22], [r, back], [l, back]], 3.75, 4.12)
    g.slab(paint.lip, [[l, -24.15], [r, -24.15], [r, -23.95], [l, -23.95]], 3.95, 4.22)
    for (const u of [l, r - 0.2]) g.slab(paint.lip, [[u, -24.15], [u + 0.2, -24.15], [u + 0.2, back], [u, back]], 3.75, 4.2)
    // The tile along the alley, turned round both corners.
    const [low, tip] = [3.36, -25.3]
    g.quad(fresh, [l - 0.35, tip, low], [lines[1], tip, low], [lines[1], -24.15, 4.1], [l, -24.15, 4.1])
    g.quad(tile, [lines[1], tip, low], [r + 0.35, tip, low], [r, -24.15, 4.1], [lines[1], -24.15, 4.1])
    g.quad(shaded(paint.frame, -0.06), [l - 0.35, tip, low - 0.14], [r + 0.35, tip, low - 0.14], [r + 0.35, tip, low], [l - 0.35, tip, low])
    g.quad(shaded(paint.frame, -0.2), [l - 0.35, tip, low - 0.14], [r + 0.35, tip, low - 0.14], [r + 0.35, alley, low - 0.05], [l - 0.35, alley, low - 0.05])
    for (const [u, k] of [[l, -1], [r, 1]]) {
      g.quad(k < 0 ? fresh : tile, [u + k * 0.35, tip, low], [u + k * 0.35, back, low + 0.1], [u, back, 4.02], [u, -24.15, 4.1])
      g.quad(shaded(paint.frame, -0.06), [u + k * 0.35, tip, low - 0.14], [u + k * 0.35, back, low - 0.04], [u + k * 0.35, back, low + 0.1], [u + k * 0.35, tip, low])
    }
  }

  yard(tools('front garden'))
  // Tile and flats look up, whichever way round they were told: a roof turned under catches its own shadow in stripes.
  const upward = new Set([tile, fresh, ...decks])
  for (const { faces } of parts)
    for (const f of faces) {
      const [a, b, c, d] = f.slice(1) as V[]
      if (upward.has(f[0]) && (b[2] - a[2]) * (c[0] - a[0]) < (b[0] - a[0]) * (c[2] - a[2])) f.splice(1, 4, ...(d ? [b, a, d, c] : [b, a, c]))
    }
  /** Up to each door two short flights with a landing between, and the beds beside them behind low walls. */
  function yard(t: Tools) {
    const bed = (ring: XY[], top: number, ground = paint.soil) => {
      // Told from above in the order the clock runs backward, whichever way it was written.
      const turn = ring.reduce((n, [u, v], i) => n + u * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * v, 0)
      const own = turn < 0 ? [...ring].reverse() : ring
      t.slab(paint.curb, own, -0.3, top)
      t.slab(ground, grown(own, -0.17), top - 0.02, top + 0.015)
    }
    const door = homes.map(({ entry }) => entry)
    // Between two paired doors one bed, wide at the sidewalk and narrow at the wall, in two levels, parted in the middle.
    const pairs: [number, number, number][] = [[11.3, 16.4, 1], [24.3, 29.4, 3], [37.3, 42.3, 5]]
    for (const [l, r, i] of pairs) {
      const [p, q, m] = [door[i] + 0.7, door[i + 1] - 0.7, (l + r) / 2]
      bed([[l + 0.1, 2.05], [p, front], [q, front], [r - 0.1, 2.05]], 1.25, i === 5 ? paint.soil : paint.mulch)
      bed([[l, 4.1], [l, 2.05], [m, 2.05], [m, 4.1]], 0.9, i === 5 ? paint.soil : paint.mulch)
      bed([[m, 4.1], [m, 2.05], [r, 2.05], [r, 4.1]], 0.9, i === 3 ? paint.mulch : paint.soil)
    }
    bed([[0.1, 4.1], [2.8, 4.1], [2.8, 2.05], [0.1, 2.05]], 0.9, paint.mulch)
    bed([[south - 0.1, 4.1], [south - 0.1, 2.05], [south - 2.7, 2.05], [south - 2.7, 4.1]], 0.9, paint.mulch)
    // At both ends the upper bed goes on beside the walk to the wall, like half of those between two doors.
    bed([[0.1, 2.05], [2.75, 2.05], [0.45, 0.55], [0.1, 0.55]], 1.25)
    bed([[south - 0.1, 2.05], [south - 0.1, 0.55], [south - 0.45, 0.55], [south - 2.65, 2.05]], 1.25, paint.mulch)
    // Two pale round basins stand in the beds before the sixth home, one of them among leaves.
    for (const [u, v] of [[38.45, 3], [41, 2.75]]) {
      const ring = (r: number) => Array.from({ length: 10 }, (_, k): XY => [u + r * Math.cos((k * Math.PI) / 5), v + r * Math.sin((k * Math.PI) / 5)])
      t.slab(paint.lip, ring(0.34), 0.9, 1.35)
      t.slab(paint.lip, ring(0.24), 1.35, 1.355, '#6f7a72')
    }
    // At the north corner a small one with three sides.
    bed([[-0.05, -1.1], [-1.85, -2.75], [-0.05, -4.4]], 0.45)
    const walks: XY[] = [[3, 4.7], [9.7, 11.3], [16.4, 18.1], [22.7, 24.3], [29.4, 31], [35.8, 37.3], [42.3, 44], [49.6, 51.2]]
    // Before the wide windows of each two homes one low bed, which the walks at its sides leave room at the wall.
    for (const i of [0, 2, 4, 6]) bed([[walks[i][1], 4.1], [walks[i][1], 2], [door[i] + 1.1, front], [door[i + 1] - 1.1, front], [walks[i + 1][0], 2], [walks[i + 1][0], 4.1]], 0.78, i ? paint.mulch : paint.grass)
    // The public sidewalk lies right at the foot of the beds: no grass grows between them.
    t.slab(paint.step, [[0.1, 4.05], [south - 0.1, 4.05], [south - 0.1, 4.62], [0.1, 4.62]], -0.2, 0.045)
    walks.forEach(([l, r], i) => {
      // From the sidewalk it goes straight, and then aslant to the entry.
      const entry = door[i]
      const [p, q] = [entry - 1.1, entry + 1.1]
      const across = (v: number): [number, number] => {
        const k = Math.max(0, Math.min(1, (2 - v) / 1.6))
        return [l + (p - l) * k, r + (q - r) * k]
      }
      const tread = (v1: number, v0: number, h: number) => {
        const [[a, c], [d, f]] = [across(v1), across(v0)]
        t.slab(paint.step, [[a, v1], [d, v0], [f, v0], [c, v1]], -0.25, h)
      }
      tread(4.2, 3.7, 0.03)
      for (let k = 0; k < 4; k++) tread(3.7 - k * 0.3, 3.4 - k * 0.3, 0.16 * (k + 1))
      tread(2.5, 0.75, 0.65)
      for (let k = 0; k < 3; k++) tread(0.75 - k * 0.3, k < 2 ? 0.45 - k * 0.3 : front, 0.65 + 0.21 * (k + 1))
      // A rail on one side of the upper steps, and a letter box on a post at the walk's head.
      const s = new Side(t, [entry - 1, 0.75], [entry - 1, front])
      bars(s, 0, s.long, 0.95, 1.9, 0, paint.rail, 0.18)
      t.box(paint.white, i % 2 ? r + 0.05 : l - 0.05, 4.2, 0, 0.12, 0.12, 1.15)
    })
  }
}

export const models: Models = { [townhomes[0]]: draw, ...Object.fromEntries([...townhomes.slice(1), garageRow].map((one) => [one, () => {}])) }
