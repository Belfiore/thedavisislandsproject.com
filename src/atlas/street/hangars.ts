// The hangars and sheds of Peter O. Knight Airport, each drawn by hand.
//
// Roofs: the outline, the ridge, the eaves and every fold are off the USGS lidar of January 2025, and the colors, the vents along
// a ridge, the pale panes let into a roof and the white trim round it are off the County aerial of December 2022. Doors: no
// picture that may be used shows one from near. Where each stands is read from the ground. A row for small aircraft has a stub of
// taxiway to every door, by turns on one side and the other, as such rows are built, and one of the great hangars has the rails of
// its doors running out past both ends of one wall. How wide a door is follows from how far apart they are, and how it is made is
// the ordinary make: the parts say so. The walls' ribbed metal and its colors are estimated, but for the largest at the north end,
// whose pale walls and low gable a photograph of 2017 shows (Peter_O_Knight_Airport_2017.jpg).
//
// Each stands in a frame of its own: meters along its ridge, across it to the left, and up from the ground beside it.
import { Tools, type Model, type Provenance } from './parts'
import { blot, laid } from './rooftop'
import type { V } from './route'
import { turned } from './waterside'
import type { Models } from './models'

type Side = 'left' | 'right' | 'front' | 'back'
/** Doors in one wall: where the middle of each is along it, how wide and how high, and how they open: a leaf that folds up in the middle, leaves that slide past one another, or a plain door for people. */
type Doors = { side: Side; at: number[]; wide: number; high: number; opens: 'fold' | 'slide' | 'walk' | 'pane'; leaves?: number }
type Hangar = {
  id: string
  name: string
  /** The middle of its frame in scene meters, and how far its ridge is turned from east against the clock. */
  at: [number, number]
  deg: number
  /** Where each half of the roof begins and ends along the ridge: the left one and the right one. */
  left: [number, number]
  right: [number, number]
  /** How far the roof reaches to either side, where its ridge lies between, and how high its eaves and its ridge are. */
  across: [right: number, left: number]
  ridge: number
  eave: [right: number, left: number]
  high: number
  wall: string
  roof: string
  doors: Doors[]
  /** Vents along the ridge: the middles, how long and how wide. */
  vents?: { at: number[]; long: number; wide: number; hex: string }
  /** Pale panes let into the roof: along, across, how long and how wide. */
  panes?: { at: [number, number][]; size: [number, number]; hex: string }
  /** The slab it stands on, as far as it shows round the walls. */
  slab?: number
  /** Ribs of the walls and gutters are left off what is no more than a shed. */
  plain?: true
}

const trim = '#f2f1ec',
  dark = '#3b4144',
  gutter = '#dedcd3',
  concrete = '#cdc5b5',
  leaf = '#dcdad2',
  fold = '#a9a89f',
  frame = '#8f9290',
  glazing = '#354d53',
  steel = '#b4b7b6'
const seen: Provenance = { source: 'USGS lidar 2025, County aerial 2022', date: '2025-01', confidence: 'measured', basis: 'Outline, ridge, eaves, vents and colors of the roof as measured.' }
const guessed: Provenance = { source: 'default', date: '2026-12', confidence: 'estimated', basis: 'Doors stand where the taxiway meets the wall. Their make, the ribs of the walls and the color under the roof are the ordinary ones of such a hangar.' }

/** So many places, evenly `apart`, from the first. */
const every = (from: number, apart: number, n: number) => Array.from({ length: n }, (_, i) => from + apart * i)
/** The ridge of every hangar lies along the lines the field is laid out on, 7 degrees from east, or square to them. */
const lie = 7.02

const list: Hangar[] = [
  {
    id: 'city-273281', name: 'North hangar', at: [923, 786], deg: lie + 90, left: [-15.4, 15.4], right: [-15.4, 15.4], across: [-23, 23], ridge: 0, eave: [7.38, 7.38], high: 9.2,
    wall: '#dfe3e3', roof: '#efeeec', slab: 0,
    doors: [{ side: 'back', at: [0], wide: 42, high: 6.2, opens: 'slide', leaves: 6 }, { side: 'left', at: [-9], wide: 1.1, high: 2.2, opens: 'walk' }, { side: 'right', at: [-7.5, 6], wide: 1.1, high: 2.2, opens: 'walk' }, { side: 'front', at: [-9], wide: 1.1, high: 2.2, opens: 'walk' }],
    vents: { at: every(-11.6, 4.03, 7), long: 3.6, wide: 0.62, hex: '#c9c9c5' },
    panes: { at: [-19, -11.5, 6.7, 14.2].flatMap((v, i) => every(-10.5, 7.45, 4).map((u): [number, number] => [u + (i % 2 ? 0.5 : 0), v])), size: [0.62, 2.7], hex: '#e9e4cf' },
  },
  {
    id: 'city-270861', name: 'Row A', at: [923.5, 836], deg: lie, left: [-47.5, 49.1], right: [-50.7, 46.1], across: [-4.6, 6.6], ridge: 1, eave: [4.2, 4.2], high: 4.69,
    wall: '#d6d0c2', roof: '#cbc4b6', slab: 0.9,
    doors: [{ side: 'right', at: [-43.9, -24.7, -5.6, 13.5, 32.6], wide: 12.4, high: 3.3, opens: 'fold' }, { side: 'left', at: [-34.6, -15.3, 4, 23.3, 42.6], wide: 12.4, high: 3.3, opens: 'fold' }],
    panes: { at: [[-42.4, 4.2], [30.6, 5.2]], size: [1.1, 2], hex: '#e2e4e2' },
  },
  {
    id: 'city-76403', name: 'Row B', at: [923, 871], deg: lie, left: [-53.4, 54], right: [-53.4, 54], across: [-8.65, 8.95], ridge: 0.15, eave: [4.1, 4.14], high: 4.87,
    wall: '#d9d5ca', roof: '#f1f0ed', slab: 1.1,
    doors: [{ side: 'left', at: every(-46.9, 12.54, 8), wide: 11.8, high: 3.3, opens: 'fold' }, { side: 'right', at: every(-40.4, 12.54, 8), wide: 11.8, high: 3.3, opens: 'fold' }],
  },
  {
    id: 'city-336607', name: 'Row C', at: [919.5, 909], deg: lie, left: [-63.7, 62.6], right: [-63.7, 62.6], across: [-9.65, 8.15], ridge: -0.85, eave: [4.11, 4.09], high: 4.86,
    wall: '#d4cebf', roof: '#d2ccbf', slab: 1.1,
    doors: [{ side: 'left', at: every(-51, 12.54, 9), wide: 11.8, high: 3.3, opens: 'fold' }, { side: 'right', at: every(-57.2, 12.54, 10), wide: 11.8, high: 3.3, opens: 'fold' }],
  },
  {
    id: 'city-244640', name: 'Row D', at: [916, 948], deg: lie, left: [-68.1, 70.8], right: [-68.1, 70.8], across: [-9.55, 7.9], ridge: -0.9, eave: [4.15, 4.16], high: 4.9,
    wall: '#d4cebf', roof: '#d3cabb', slab: 1.1,
    doors: [{ side: 'left', at: every(-55.5, 12.54, 10), wide: 11.8, high: 3.3, opens: 'fold' }, { side: 'right', at: every(-61.4, 12.54, 11), wide: 11.8, high: 3.3, opens: 'fold' }],
  },
  {
    id: 'city-192496', name: 'Row E', at: [938, 989], deg: lie, left: [-46, 45.7], right: [-46, 45.7], across: [-10.75, 11.25], ridge: 0.2, eave: [5.38, 5.38], high: 6.31,
    wall: '#d6d0c3', roof: '#d3cabb', slab: 1.1,
    doors: [{ side: 'left', at: [-28.1, -10.8, 6.3, 23, 38.6], wide: 13.8, high: 4.4, opens: 'fold' }, { side: 'right', at: [-37.3, -19.5, -2, 14.8, 30.8], wide: 13.8, high: 4.4, opens: 'fold' }],
  },
  {
    id: 'city-354037', name: 'East hangar, north', at: [1145, 656], deg: lie, left: [-38.1, 38], right: [-38.1, 38], across: [-8.7, 10.3], ridge: 0.8, eave: [5.05, 5.06], high: 5.87,
    wall: '#dcdad1', roof: '#ebe8df', slab: 1.2,
    doors: [{ side: 'left', at: every(-31.6, 15.6, 5), wide: 14.4, high: 4.2, opens: 'slide', leaves: 4 }, { side: 'right', at: every(-31.6, 15.6, 4), wide: 14.4, high: 4.2, opens: 'slide', leaves: 4 }, { side: 'front', at: [-4.6], wide: 1.1, high: 2.2, opens: 'walk' }, { side: 'right', at: [29.4, 34.4], wide: 1.7, high: 1.2, opens: 'pane' }],
    vents: { at: every(-35.4, 13.76, 5), long: 3.1, wide: 0.7, hex: '#5a6268' },
  },
  {
    id: 'city-330361', name: 'East hangar, south', at: [1165, 700], deg: lie, left: [-39.9, 43], right: [-39.9, 43], across: [-12.05, 11.75], ridge: -0.1, eave: [7.05, 7.05], high: 7.57,
    wall: '#dcdad1', roof: '#ebe6da', slab: 1.3,
    doors: [{ side: 'left', at: every(-31, 20.6, 4), wide: 19.2, high: 5.8, opens: 'slide', leaves: 4 }, { side: 'right', at: every(-31, 20.6, 4), wide: 19.2, high: 5.8, opens: 'slide', leaves: 4 }, { side: 'front', at: [5], wide: 1.1, high: 2.2, opens: 'walk' }],
    vents: { at: every(-29.4, 9.12, 8), long: 3.1, wide: 0.7, hex: '#5a6268' },
  },
  {
    id: 'city-176190', name: 'South hangar', at: [946, 1076], deg: lie + 90, left: [-18.6, 12.7], right: [-18.6, 12.7], across: [-23.8, 22.6], ridge: -0.6, eave: [7.29, 7.31], high: 9.23,
    wall: '#d8d3c6', roof: '#d6cfc1', slab: 0,
    doors: [{ side: 'front', at: [-0.6], wide: 42, high: 6.2, opens: 'slide', leaves: 6 }, { side: 'left', at: [-1.6], wide: 1.1, high: 2.2, opens: 'walk' }, { side: 'right', at: [3, -9], wide: 1.1, high: 2.2, opens: 'walk' }, { side: 'back', at: [-9, 11], wide: 1.1, high: 2.2, opens: 'walk' }],
    vents: { at: every(-13.4, 4.27, 7), long: 3.7, wide: 0.6, hex: '#c3beb3' },
    panes: { at: [-15.6, -7.6, 7.9, 15.4].flatMap((v) => every(-14.5, 7.6, 4).map((u): [number, number] => [u, v])), size: [0.6, 2.9], hex: '#ddd6c2' },
  },
  {
    id: 'city-355762', name: 'White building', at: [993, 1074], deg: lie, left: [-5.7, 6.8], right: [-5.7, 6.8], across: [-6.45, 9.5], ridge: 4.65, eave: [3.69, 4.21], high: 4.64,
    wall: '#e6e4dc', roof: '#f4f3ef', plain: true, slab: 0,
    doors: [{ side: 'back', at: [-3.2, 3.4], wide: 0.95, high: 2.1, opens: 'walk' }, { side: 'back', at: [0.2, 6.4], wide: 1.4, high: 1.1, opens: 'pane' }, { side: 'front', at: [1], wide: 0.95, high: 2.1, opens: 'walk' }, { side: 'front', at: [-4, 6], wide: 1.4, high: 1.1, opens: 'pane' }, { side: 'right', at: [-3, 3.6], wide: 1.4, high: 1.1, opens: 'pane' }],
    panes: { at: [[-1.4, 7.3], [2.3, 6.9]], size: [0.8, 2.7], hex: '#e2e1da' },
  },
  {
    id: 'osm-522955264', name: 'Shed by the beacon', at: [896, 1087], deg: lie, left: [-3.5, 4.9], right: [-3.4, 5], across: [-6.2, 3.5], ridge: -1.35, eave: [3.03, 3.04], high: 3.43,
    wall: '#d2cdc0', roof: '#c6c2bc', plain: true, slab: 0,
    doors: [{ side: 'front', at: [-3.6, 1], wide: 2.7, high: 2.3, opens: 'fold' }, { side: 'right', at: [0.6], wide: 0.95, high: 2.1, opens: 'walk' }],
  },
]

/** How high the roof is at a place across the ridge. */
const over = (h: Hangar, v: number) => (v > h.ridge ? h.high - ((h.high - h.eave[1]) * (v - h.ridge)) / (h.across[1] - h.ridge) : h.high - ((h.high - h.eave[0]) * (h.ridge - v)) / (h.ridge - h.across[0]))

function drawHangar(model: Model, id: number, h: Hangar) {
  const at = turned(...h.at, h.deg)
  const t = new Tools(model, `${h.name} • ${h.id}`, id, at)
  t.part.from = seen
  t.part.finish = { [h.roof]: 'metal-seam', [h.wall]: h.plain ? 'siding' : 'metal-seam', [concrete]: 'concrete', [glazing]: 'glass' }
  const [right, left] = h.across
  // The walls stand in under the roof by a hand's breadth, and by more at a gable.
  const inn = 0.22,
    thin = 0.14
  const [v0, v1] = [right + inn, left - inn]
  const halves: [span: [number, number], out: number, wall: number][] = [[h.left, left, v1], [h.right, right, v0]]
  for (const [[u0, u1], out, wall] of halves) {
    const up = out > h.ridge ? 1 : -1
    const [low, top] = [over(h, out), h.high]
    const quad = (hex: string, a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => (up > 0 ? t.quad(hex, a, b, c, d) : t.quad(hex, d, c, b, a))
    quad(h.roof, [u0, h.ridge, top], [u1, h.ridge, top], [u1, out, low], [u0, out, low])
    quad(h.wall, [u0, out, low - thin], [u1, out, low - thin], [u1, h.ridge, top - thin], [u0, h.ridge, top - thin])
    // The white trim along the gables and the gutter along the eaves, both a little proud.
    for (const [u, s] of [[u0, -1], [u1, 1]] as [number, number][]) {
      const face = [[u, h.ridge, top - thin - 0.1], [u, out, low - thin - 0.1], [u, out, low + 0.03], [u, h.ridge, top + 0.03]] as [number, number, number][]
      if (s * up > 0) t.quad(trim, face[0], face[1], face[2], face[3])
      else t.quad(trim, face[3], face[2], face[1], face[0])
      quad(trim, [Math.min(u, u - s * 0.2), h.ridge, top + 0.03], [Math.max(u, u - s * 0.2), h.ridge, top + 0.03], [Math.max(u, u - s * 0.2), out, low + 0.03], [Math.min(u, u - s * 0.2), out, low + 0.03])
    }
    t.box(gutter, (u0 + u1) / 2, out + up * 0.06, low - 0.17, u1 - u0, 0.14, 0.15)
    // Its long wall, down to the ground, with a pipe from the gutter every bay.
    const head = over(h, wall) - thin
    const [a0, a1] = [u0 + inn, u1 - inn]
    quad(h.wall, [a1, wall, 0], [a0, wall, 0], [a0, wall, head], [a1, wall, head])
    if (!h.plain) {
      // Between two doors, or where there is none, at the ends of the bays.
      const doors = h.doors.find((d) => d.side === (up > 0 ? 'left' : 'right') && d.opens !== 'walk' && d.opens !== 'pane')?.at
      const n = Math.max(1, Math.round((a1 - a0) / 5.2))
      for (const u of doors ? doors.slice(1).map((m, i) => (m + doors[i]) / 2) : Array.from({ length: n + 1 }, (_, i) => a0 + 0.3 + ((a1 - a0 - 0.6) * i) / n)) t.box(gutter, u, wall + up * 0.05, 0.1, 0.12, 0.1, head - 0.1)
    }
  }
  // The gable walls, each in two halves where the ends of the roof are stepped, with the wall between the steps.
  for (const s of [1, -1]) {
    const [ul, ur] = s > 0 ? [h.left[1] - inn, h.right[1] - inn] : [h.left[0] + inn, h.right[0] + inn]
    const wall = (u: number, a: number, b: number) => {
      const four = [[u, a, 0], [u, b, 0], [u, b, over(h, b) - thin], [u, a, over(h, a) - thin]] as [number, number, number][]
      if (s > 0) t.quad(h.wall, four[0], four[1], four[2], four[3])
      else t.quad(h.wall, four[3], four[2], four[1], four[0])
    }
    wall(ur, v0, h.ridge)
    wall(ul, h.ridge, v1)
    if (Math.abs(ul - ur) > 0.1) {
      const [a, b] = [Math.min(ul, ur), Math.max(ul, ur)]
      const r = h.ridge
      if ((ul > ur) === (s > 0)) t.quad(h.wall, [a, r, 0], [b, r, 0], [b, r, h.high - thin], [a, r, h.high - thin])
      else t.quad(h.wall, [b, r, 0], [a, r, 0], [a, r, h.high - thin], [b, r, h.high - thin])
    }
  }
  const [u0, u1] = [Math.min(h.left[0], h.right[0]), Math.max(h.left[1], h.right[1])]
  // The cap over the ridge, the vents that sit on it and the panes.
  t.box(h.plain ? h.roof : trim, (Math.max(h.left[0], h.right[0]) + Math.min(h.left[1], h.right[1])) / 2, h.ridge, h.high - 0.02, Math.min(h.left[1], h.right[1]) - Math.max(h.left[0], h.right[0]), 0.34, 0.06)
  if (h.vents)
    for (const u of h.vents.at) {
      const { long, wide, hex } = h.vents
      t.box(steel, u, h.ridge, h.high, long, wide * 0.62, 0.2)
      const [a, b, c, d, e, f] = [u - long / 2, u + long / 2, h.ridge - wide / 2, h.ridge + wide / 2, h.high + 0.2, h.high + 0.36]
      t.quad(hex, [a, c, e], [b, c, e], [b, h.ridge, f], [a, h.ridge, f])
      t.quad(hex, [b, d, e], [a, d, e], [a, h.ridge, f], [b, h.ridge, f])
      for (const s of [a, b]) t.quad(hex, [s, c, e], [s, d, e], [s, h.ridge, f])
    }
  if (h.panes)
    for (const [u, v] of h.panes.at) {
      const [a, b] = [h.panes.size[0] / 2, h.panes.size[1] / 2]
      t.quad(h.panes.hex, [u - a, v - b, over(h, v - b) + 0.03], [u + a, v - b, over(h, v - b) + 0.03], [u + a, v + b, over(h, v + b) + 0.03], [u - a, v + b, over(h, v + b) + 0.03])
    }
  if (h.slab) t.box(concrete, (u0 + u1) / 2, (right + left) / 2, 0, u1 - u0 + h.slab * 2 - 0.4, left - right + h.slab * 2 - 0.4, 0.2095)

  const own = new Tools(model, `${h.name}, doors • ${h.id}`, id, at)
  own.part.from = guessed
  own.part.finish = { [glazing]: 'glass', [leaf]: 'metal-seam' }
  for (const doors of h.doors) drawDoors(own, h, doors, [v0, v1])
}
/** The doors of one wall, in a frame that looks at it from outside: along it to the right, out from it, and up. */
function drawDoors(t: Tools, h: Hangar, { side, at, wide, high, opens, leaves = 4 }: Doors, [v0, v1]: [number, number]) {
  for (const m of at) {
    const half = side === 'left' || (side === 'front' && m > h.ridge) || (side === 'back' && m > h.ridge) ? h.left : h.right
    const place = (along: number, out: number, up: number): [number, number, number] =>
      side === 'left' ? [m - along, v1 + out, up] : side === 'right' ? [m + along, v0 - out, up] : side === 'front' ? [half[1] - 0.22 + out, m + along, up] : [half[0] + 0.22 - out, m - along, up]
    const flat = (hex: string, a: number, b: number, low: number, top: number, out: number) => t.quad(hex, place(a, out, low), place(b, out, low), place(b, out, top), place(a, out, top))
    /** A shallow box on the wall: its face, its top and its ends. */
    const block = (hex: string, a: number, b: number, low: number, top: number, out: number, from = 0) => {
      flat(hex, a, b, low, top, out)
      t.quad(hex, place(a, out, top), place(b, out, top), place(b, from, top), place(a, from, top))
      t.quad(hex, place(b, out, low), place(b, from, low), place(b, from, top), place(b, out, top))
      t.quad(hex, place(a, from, low), place(a, out, low), place(a, out, top), place(a, from, top))
    }
    const w = wide / 2
    if (opens === 'walk') {
      block(frame, -w - 0.07, w + 0.07, 0, high + 0.07, 0.04)
      flat('#7d8b90', -w, w, 0.06, high, 0.055)
      flat(dark, w - 0.18, w - 0.1, 1, 1.12, 0.07)
    } else if (opens === 'pane') {
      const sill = 1.05
      block(trim, -w - 0.08, w + 0.08, sill - 0.08, sill + high + 0.08, 0.05)
      for (const s of [-1, 1]) flat(glazing, s < 0 ? -w : 0.03, s < 0 ? -0.03 : w, sill, sill + high, 0.06)
    } else if (opens === 'fold') {
      // One leaf the width of the bay, hinged across its middle, which folds up and out under its head.
      const foot = 0.22
      block(frame, -w - 0.12, w + 0.12, foot, high + 0.16, 0.06)
      flat(leaf, -w, w, foot + 0.05, high * 0.54, 0.09)
      flat(leaf, -w, w, high * 0.54 + 0.05, high + 0.02, 0.09)
      flat(fold, -w, w, high * 0.54, high * 0.54 + 0.05, 0.1)
      const n = Math.max(2, Math.round(wide / 3))
      for (let i = 1; i < n; i++) flat(fold, -w + (wide * i) / n - 0.03, -w + (wide * i) / n + 0.03, foot + 0.05, high + 0.02, 0.1)
      flat(dark, -w, w, foot, foot + 0.05, 0.095)
    } else {
      // Leaves that slide past one another on two rails, by turns before and behind. The great doors run out past the walls.
      const long = side === 'front' || side === 'back' ? 4.2 : 0
      block(steel, -w - 0.2 - long, w + 0.2 + long, high + 0.02, high + 0.34, 0.42)
      for (let i = 0; i < leaves; i++) {
        const [a, b] = [-w + (wide * i) / leaves, -w + (wide * (i + 1)) / leaves]
        const out = i % 2 ? 0.14 : 0.27
        block(leaf, a - 0.06, b + 0.06, 0.24, high + 0.02, out)
        flat(fold, a - 0.06, a + 0.04, 0.24, high + 0.02, out + 0.012)
        flat(fold, b - 0.04, b + 0.06, 0.24, high + 0.02, out + 0.012)
        flat(fold, a, b, high * 0.5, high * 0.5 + 0.08, out + 0.012)
      }
      flat(dark, -w, w, 0.2, 0.25, 0.3)
      if (long) for (const s of [-1, 1]) for (const d of [w + long, w + 0.6]) t.rod(steel, place(s * d, 0.24, 0), place(s * d, 0.24, high + 0.1), 0.11, 0.11, 6)
    }
  }
}

/** The hangar by the terminal's lot: a roof folded into five low waves, six skylights set on it, and a lower wing behind with two folds of its own. */
function drawFolded(model: Model, id: number) {
  const at = turned(882, 1068, lie)
  const t = new Tools(model, 'Folded hangar • city-159443', id, at)
  const roof = '#bcb8af',
    fall = '#aeaaa2',
    wall = '#d3cec2'
  t.part.from = seen
  t.part.finish = { [roof]: 'metal-seam', [fall]: 'metal-seam', [wall]: 'metal-seam', [glazing]: 'glass', [concrete]: 'concrete' }
  /** A roof that rises and falls across the building, over a run of places and heights, with the walls of its ends. */
  const waves = (line: [number, number][], u0: number, u1: number, foot: number) => {
    for (let i = 0; i + 1 < line.length; i++) {
      const [[a, p], [b, q]] = [line[i], line[i + 1]]
      t.quad(q > p + 0.05 ? fall : roof, [u0, a, p], [u1, a, p], [u1, b, q], [u0, b, q])
      for (const [u, s] of [[u0 + 0.2, -1], [u1 - 0.2, 1]]) {
        const four = [[u, a, foot], [u, b, foot], [u, b, q - 0.12], [u, a, p - 0.12]] as [number, number, number][]
        if (s > 0) t.quad(wall, four[0], four[1], four[2], four[3])
        else t.quad(wall, four[3], four[2], four[1], four[0])
      }
      // The edge of the sheets, which shows as a pale line along either end.
      for (const [u, s] of [[u0, -1], [u1, 1]]) {
        const four = [[u, a, p - 0.16], [u, b, q - 0.16], [u, b, q + 0.02], [u, a, p + 0.02]] as [number, number, number][]
        if (s > 0) t.quad('#d9d6cd', four[0], four[1], four[2], four[3])
        else t.quad('#d9d6cd', four[3], four[2], four[1], four[0])
      }
    }
    const [first, last] = [line[0], line[line.length - 1]]
    t.quad(wall, [u0 + 0.2, first[0] + 0.2, foot], [u1 - 0.2, first[0] + 0.2, foot], [u1 - 0.2, first[0] + 0.2, first[1]], [u0 + 0.2, first[0] + 0.2, first[1]])
    t.quad(wall, [u1 - 0.2, last[0] - 0.2, foot], [u0 + 0.2, last[0] - 0.2, foot], [u0 + 0.2, last[0] - 0.2, last[1]], [u1 - 0.2, last[0] - 0.2, last[1]])
    for (const [v, y] of [first, last]) t.box(gutter, (u0 + u1) / 2, v, y - 0.18, u1 - u0, 0.16, 0.16)
  }
  // Valleys and crests from south to north, as the lidar has them: a crest is a meter and more broad.
  const crests = [-7.0, -2.6, 1.95, 6.45, 10.95]
  const line: [number, number][] = [[-8.65, 6.35]]
  crests.forEach((v, i) => {
    line.push([v, 5.92])
    if (i < crests.length - 1) line.push([v + 1.65, 6.35], [crests[i + 1] - 1.65, 6.35])
  })
  waves([...line, [12.5, 6.35]], -15.5, 16.6, 0)
  waves([[-12.25, 4.3], [-11, 4.05], [-9.8, 4.34], [-8.65, 4.06]], -15.7, 16.4, 0)
  // What the weather has left on the sheets: rust along the laps above the valleys, and pale blotches where the coat has worn (aerial).
  const film = new Tools(model, 'Folded hangar, weathering • city-159443', id, at)
  film.part.from = { ...seen, date: '2023-01', confidence: 'interpreted', basis: 'The larger streaks and blotches of the roof, each about where the aerial has it.' }
  film.part.lay = 'paint'
  const rise = (v: number) => {
    const i = line.findIndex(([a], n) => n + 1 < line.length && v >= a && v <= line[n + 1][0])
    const [[a, p], [b, q]] = i < 0 ? [line[line.length - 1], [12.5, 6.35]] : [line[i], line[i + 1]]
    return p + ((q - p) * (v - a)) / (b - a)
  }
  for (const [v, runs] of [[-6.3, [[-1.5, 6.8], [-13.6, -11.2]]], [-1.45, [[-4, 1.5], [2.2, 13]]], [3, [[-1.2, 2.4]]], [7.5, [[-7.2, -1.4], [-0.9, 2.6], [-14.4, -12.6]]], [11.65, [[-3, 4.5], [5, 9.8], [-12.5, -8]]]] as [number, [number, number][]][])
    for (const [a, b] of runs) {
      const n = Math.max(2, Math.round((b - a) / 1.6))
      // A streak wanders by a hand and is broader where water stands.
      const edge = (k: number, up: number): V => {
        const y = v + 0.05 * Math.sin(k * 2.3 + v) + up * (k === 0 || k === n ? 0.03 : 0.07 + 0.05 * Math.sin(k * 1.7 + a) ** 2)
        return [a + ((b - a) * k) / n, y, rise(y) + 0.02]
      }
      for (let k = 0; k < n; k++) film.quad(laid(roof, '#5d4a3d', 0.55), edge(k, -1), edge(k + 1, -1), edge(k + 1, 1), edge(k, 1))
    }
  for (const [n, [u, v, along, across]] of [[-9, 8.6, 6, 0.9], [2, 8.9, 7, 0.8], [11, 4.1, 5, 0.8], [-3, 4.3, 6, 0.9], [8, -0.4, 8, 0.8], [-10, -0.2, 5, 0.9], [-2, -4.8, 7, 0.9], [10, -5, 5, 0.8], [4, -7.9, 9, 0.5], [-9, -7.8, 6, 0.5]].entries()) blot(film, roof, '#f1efe8', [u, v], along, across, (_, y) => rise(y) + 0.012, n + 1, 12)
  // The skylights: curbed boxes with a dark pane on the side to the north and a pale back.
  for (const [u, v] of [[-5.8, 9.4], [6.3, 9.3], [-5.8, 4.8], [6.3, 4.7], [-5.8, 0.3], [6.3, 0.2], [-5.8, -4.3], [6.3, -4.4]] as [number, number][]) {
    t.box('#e6e3da', u, v, 6.3, 1.35, 1.5, 0.3)
    t.quad(glazing, [u - 0.58, v + 0.02, 6.615], [u + 0.58, v + 0.02, 6.615], [u + 0.58, v + 0.66, 6.615], [u - 0.58, v + 0.66, 6.615])
    t.quad('#f3f1ea', [u - 0.58, v - 0.66, 6.615], [u + 0.58, v - 0.66, 6.615], [u + 0.58, v - 0.06, 6.615], [u - 0.58, v - 0.06, 6.615])
  }
  t.box('#e6e3da', -14.2, 9.6, 6.3, 1.5, 1.6, 0.7)
  const own = new Tools(model, 'Folded hangar, doors • city-159443', id, at)
  own.part.from = guessed
  own.part.finish = { [glazing]: 'glass', [leaf]: 'metal-seam' }
  // Its great doors look on the ramp; the lower wing has the offices, on the side of the lot.
  const ends = { left: [-15.3, 16.4], right: [-15.3, 16.2], ridge: 0 } as unknown as Hangar
  drawDoors(own, ends, { side: 'left', at: [-7.2, 8.4], wide: 14, high: 4.9, opens: 'slide', leaves: 4 }, [-12.05, 12.3])
  drawDoors(own, ends, { side: 'right', at: [-12.8, 1.2, 9.6], wide: 1, high: 2.1, opens: 'walk' }, [-12.05, 12.3])
  drawDoors(own, ends, { side: 'right', at: [-9.6, -6.4, -3.2, 4.6, 7.2, 13], wide: 1.6, high: 1.2, opens: 'pane' }, [-12.05, 12.3])
  drawDoors(own, { left: [-15.3, 16.6], right: [-15.3, 16.6], ridge: 0 } as unknown as Hangar, { side: 'front', at: [-6.4, 3.4], wide: 1, high: 2.1, opens: 'walk' }, [0, 0])
}
/** The white cabin before the white building: raised off the ground, with a deck and a ramp along it. */
function drawCabin(model: Model, id: number) {
  const at = turned(990.7, 1062, lie)
  const t = new Tools(model, 'Cabin • out-990-1062', id, at)
  const wall = '#e4e2da',
    deck = '#a7b0b6',
    roof = '#f3f2ee'
  t.part.from = { ...seen, basis: 'Roof, deck and ramp as measured. Its walls, windows and door are estimated.' }
  t.part.finish = { [wall]: 'siding', [glazing]: 'glass', [deck]: 'wood' }
  t.box(wall, 0, 0, 0.7, 7.0, 3.2, 3.35)
  t.box('#8c8a83', 0, 0, 0, 6.8, 3.0, 0.7)
  t.quad(roof, [-3.7, -1.85, 4.17], [3.7, -1.85, 4.8], [3.7, 1.85, 4.8], [-3.7, 1.85, 4.17])
  for (const v of [-1.85, 1.85]) t.quad(trim, ...((v < 0 ? [[-3.7, v, 4.0], [3.7, v, 4.0], [3.7, v, 4.8], [-3.7, v, 4.17]] : [[3.7, v, 4.0], [-3.7, v, 4.0], [-3.7, v, 4.17], [3.7, v, 4.8]]) as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]))
  t.quad(trim, [3.7, -1.85, 4.0], [3.7, 1.85, 4.0], [3.7, 1.85, 4.8], [3.7, -1.85, 4.8])
  t.quad(trim, [-3.7, 1.85, 4.0], [-3.7, -1.85, 4.0], [-3.7, -1.85, 4.17], [-3.7, 1.85, 4.17])
  for (const u of [-2.2, 1.9]) for (const v of [-1.62, 1.62]) t.box(glazing, u, v, 1.8, 1.3, 0.05, 1.05)
  t.box('#7d8b90', 0, 1.62, 0.75, 0.95, 0.06, 2.1)
  // The deck in front of its door and the ramp that comes back along it, with their rails.
  t.box(deck, 0.6, 2.75, 0.62, 10.5, 2.0, 0.1)
  t.quad(deck, [-4.6, 3.85, 0.05], [4.4, 3.85, 0.7], [4.4, 5.05, 0.7], [-4.6, 5.05, 0.05])
  const rail = (a: [number, number, number], b: [number, number, number]) => {
    for (const up of [0.5, 0.98]) t.rod('#c9cfd2', [a[0], a[1], a[2] + up], [b[0], b[1], b[2] + up], 0.03, 0.03, 4)
    for (let i = 0; i <= 5; i++) { const p = [0, 1, 2].map((k) => a[k] + ((b[k] - a[k]) * i) / 5) as [number, number, number]; t.rod('#c9cfd2', p, [p[0], p[1], p[2] + 0.98], 0.03, 0.03, 4) }
  }
  rail([-4.6, 5.05, 0.05], [4.4, 5.05, 0.7])
  rail([-4.6, 3.8, 0.72], [4.4, 3.8, 0.72])
  rail([5.8, 1.8, 0.72], [5.8, 5.05, 0.72])
}
/** The stair and the covered gallery at the east end of the north one of the east hangars. */
function drawGallery(model: Model, id: number) {
  const at = turned(1145, 656, lie)
  const t = new Tools(model, 'East hangar, north, stair • city-354037', id, at)
  t.part.from = { ...seen, basis: 'The sloping roof beside the end wall and the stair off it as the aerial and the lidar have them. Its posts and rails are estimated.' }
  t.part.finish = { [trim]: 'metal-seam', [concrete]: 'concrete' }
  t.quad('#eceae2', [38, -8.6, 4.73], [39.55, -8.6, 4.61], [39.55, -1.2, 4.61], [38, -1.2, 4.73])
  t.quad('#eceae2', [38, -1.2, 4.6], [39.55, -1.2, 4.48], [39.55, -8.6, 4.48], [38, -8.6, 4.6])
  for (const v of [-8.4, -4.9, -1.4]) t.rod(steel, [39.4, v, 0], [39.4, v, 4.5], 0.05, 0.05, 6)
  // The gallery it shelters, and the flight that comes down eastward.
  t.box('#9aa0a2', 38.7, -4.9, 2.55, 1.5, 7.2, 0.1)
  for (let i = 0; i < 12; i++) t.box('#9aa0a2', 39.7 + i * 0.26, -5.6, 2.42 - i * 0.2, 0.28, 1.1, 0.05)
  for (const v of [-6.15, -5.05]) { t.rod('#6f7577', [39.6, v, 2.5], [42.6, v, 0.1], 0.04, 0.04, 4); t.rod('#6f7577', [39.6, v, 3.5], [42.6, v, 1.1], 0.03, 0.03, 4) }
  t.rod('#6f7577', [39.45, -8.4, 3.6], [39.45, -6.15, 3.6], 0.03, 0.03, 4)
  t.rod('#6f7577', [39.45, -5.05, 3.6], [39.45, -1.4, 3.6], 0.03, 0.03, 4)
}

export const hangars = list
export const models: Models = {
  ...Object.fromEntries(list.map((h) => [h.id, (model: Model, id: number) => { drawHangar(model, id, h); if (h.id === 'city-354037') drawGallery(model, id) }])),
  'city-159443': (model, id) => drawFolded(model, id),
  'out-990-1062': (model, id) => drawCabin(model, id),
}
