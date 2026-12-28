// Tampa General Hospital and its campus at the north end of the island, drawn by hand from what is recorded of it.
//
// Plan, heights, floors and most window rows: the USGS lidar of January 2025, each wing read on its own and each wall
// looked at from its own side. Roofs, plant, courts and drives: the County aerial of January 2023. Colors and fronts:
// three photographs on Wikimedia Commons, the pavilion on the bay from Bayshore Boulevard (2023) and the east side
// from the water (2009, Tampageneral.JPG), and for what neither shows the default of the building's record. They were
// looked at and are not in the map. Where they differ from the lidar or the aerial, the newer record is drawn.
//
// Not photographed are the south and west faces of the older wings, the south face of the pavilion, the south tower, the
// north part of the plant (built after 2009), the garages and the lift tower of the helipads. The windows of the pavilion's
// south face, of the brick wings and of both ends of the south tower were read off the lidar, wall by wall: glass gives no
// returns, brick and concrete do. The colors of all these are estimated.
//
// The tower that is being built at the north end is estimated in all but its place, its plan and its floors: how far its
// glass has come, its cores, hoist, cranes and everything in its yard are the ordinary make of such a site.
//
// Places are written as the scene has them, "x,z" in metres east and south, and heights are metres over the ground.
import type { SceneBuilding } from '../../content/scene'
import { Tools, type Finish, type Model, type Provenance } from './parts'
import { alcove, grown, hoop, level, parapet, post, slab, wall, type Hole, type XY } from './masonry'
import { exhaust, packaged, run, stack } from './rooftop'
import { Side, shaded } from './house'
import type { V } from './route'
import type { Lit } from './shops'
import type { Models } from './models'
import type { Tint } from './villa-de-leon'

const lidar: Provenance = {
  source: 'USGS lidar, FL Hillsborough Pinellas B24',
  date: '2025',
  confidence: 'measured',
  basis: 'Masses, floors and window rows from the lidar; colors from photographs of 2009 and 2023 where they show them, else estimated.',
}
/** The height of the lawn in the scene: y is up. */
const lawn = 0.5
const frame = (x: number, y: number, z: number): V => [x, lawn + z, -y]
/** A line of places as the scene has them, turned to metres east and north. Rings run counter-clockwise from above. */
const line = (s: string): XY[] => s.split(' ').map((p) => p.split(',').map(Number)).map(([x, z]) => [x, -z])

/** What things are painted, brought up from the photographs to the light of the scene. */
export const paint = {
  // The pavilion of 2007: two floors of gray-brown precast, two of yellow, a rose panel with the name on it.
  gold: '#d9be8d', cream: '#d9cbac', dun: '#ac9c8b', rose: '#b8847f', pier: '#c3c2bc', shade: '#eceae2',
  // The older wings.
  brick: '#ab876d', tan: '#b8936e', old: '#a6886c', cast: '#c4b69c', white: '#dedad0', red: '#a1735c', fin: '#ddd5c2', mansard: '#4b4641',
  // The plant on the shore.
  plant: '#deb983', band: '#a5968a', wine: '#8f6764',
  // The south tower: its north face leans into view on the aerial, in the shade, and was brought up by the walk below it, which lies half in the sun.
  sand: '#d2bd99',
  precast: '#d1c4ab', concrete: '#c5c0b1', deck: '#a3a6a3', rib: '#a59b86', kerb: '#d6d1c4',
  roof: '#b3b2aa', pale: '#dedbd0', worn: '#9c9b95', steel: '#b9bcb7', louver: '#33383a', slat: '#4d5354', room: '#2c3133', soffit: '#8b867b',
  // The metal of the small house by the river and the roofs over the kitchens (aerial of 2023).
  russet: '#8a705f', maroon: '#5c3f39',
  // The brown metal over the entrance and the glass of the canopies, gray-green over the drive that shows through it (aerial of 2023).
  // Both are plain paint: the finish of a metal roof or of a window takes the blue of the sky, and neither looks blue from the air.
  bronze: '#8b8174', pane: '#7d8680',
}
/** Glass: the blue of the pavilion, which mirrors the bay, and the gray of the rest. */
const blue = '#48809c',
  gray = '#3b4a52',
  // The small panes of 1927 show the dark of the rooms (2009).
  old1927 = '#3d4648'
const finish: Record<string, Finish> = {
  [blue]: 'glass', [gray]: 'glass', [old1927]: 'glass',
  [paint.gold]: 'concrete', [paint.cream]: 'concrete', [paint.dun]: 'concrete', [paint.rose]: 'concrete', [paint.pier]: 'concrete', [paint.concrete]: 'concrete', [paint.precast]: 'concrete', [paint.sand]: 'concrete',
  [paint.brick]: 'brick', [paint.tan]: 'brick', [paint.old]: 'brick', [paint.red]: 'brick', [paint.cast]: 'stone', [paint.white]: 'stucco',
  [paint.plant]: 'block', [paint.wine]: 'block', [paint.rib]: 'metal-seam', [paint.russet]: 'metal-seam', [paint.maroon]: 'metal-seam', '#b39c74': 'metal-seam', [paint.mansard]: 'metal-seam', [paint.shade]: 'metal', [paint.louver]: 'metal', [paint.slat]: 'metal',
  [paint.roof]: 'membrane', [paint.pale]: 'membrane', [paint.worn]: 'membrane', [paint.deck]: 'concrete',
}

/**
 * A row of openings along a wall: the height of its foot, how high the openings are, and where they stand, either `at`
 * places along the wall or one every `pace` between `from` and `to` (counted from the far end where negative).
 */
type Row = {
  z: number; high: number; wide: number; pace?: number; at?: number[]; from?: number; to?: number
  /** Lights side by side, and the height of the bars across them as shares of the opening. */
  lights?: number; bars?: number[]
  frame?: string; glass?: string; deep?: number
  /** Slats in place of glass, or nothing but the dark behind it. */
  made?: 'louver' | 'open'
}
/** Rows of the same openings, one a floor. */
const floors = (at: number[], row: Omit<Row, 'z'>): Row[] => at.map((z) => ({ z, ...row }))
const placed = (long: number, r: Row): number[] => {
  if (r.at) return r.at.filter((m) => m - r.wide / 2 > 0.02 && m + r.wide / 2 < long - 0.02)
  const from = r.from ?? 0.7,
    to = r.to === undefined ? long - 0.7 : r.to < 0 ? long + r.to : r.to
  const n = Math.floor((to - from - r.wide) / (r.pace ?? 4) + 1.02)
  // The openings are spread to fill the wall, with the first and the last a little in from its ends.
  const pace = n > 1 ? Math.min((to - from - r.wide) / (n - 1), (r.pace ?? 4) * 1.12) : 0
  return Array.from({ length: Math.max(0, n) }, (_, i) => (from + to) / 2 + (i - (n - 1) / 2) * pace)
}
/** What is set in an opening: glass in its lights behind a frame, slats, or the dark. */
function set(s: Side, h: Hole, r: Row) {
  const d = -(h.deep ?? 0.2),
    [l, e, z0, z1] = [h.m - h.wide / 2, h.m + h.wide / 2, h.z, h.z + h.high]
  if (r.made) {
    s.pane(r.made === 'open' ? paint.room : paint.louver, l, e, z0, z1, d)
    if (r.made === 'louver') for (let z = z0 + 0.35; z < z1 - 0.1; z += 0.45) s.pane(paint.slat, l, e, z, z + 0.07, d + 0.03)
    return
  }
  const f = r.frame ?? '#c9c8c0',
    b = 0.06,
    n = r.lights ?? 1,
    each = (h.wide - b) / n
  s.pane(f, l, e, z0, z1, d)
  for (let i = 0; i < n; i++) s.pane(r.glass ?? gray, l + b + each * i, l + each * (i + 1), z0 + b, z1 - b, d + 0.02)
  for (const k of r.bars ?? []) s.pane(f, l, e, z0 + h.high * k - 0.03, z0 + h.high * k + 0.03, d + 0.035)
}
/**
 * What stands before the walls of the main complex: every wing by its outline, its foot and its roof. A wing that is lower
 * than the wall behind it covers the windows there up to its own roof, so the wings are listed once, before any wall is drawn.
 */
let wings: { ring: XY[]; foot: number; deck: number }[] = []
/** Whether the wings are being listed, and nothing drawn. */
let listing = false
const holds = (ring: XY[], [x, y]: XY) => ring.reduce((odd, [ax, ay], i) => {
  const [bx, by] = ring[(i + 1) % ring.length]
  return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd
}, false)
/** What is left of an opening over the roofs and under the bridges that stand right before it, or nothing where they cover it. */
function uncovered(s: Side, h: Hole): Hole | undefined {
  let [lo, hi] = [h.z, h.z + h.high]
  for (const m of [h.m - h.wide / 2 + 0.15, h.m, h.m + h.wide / 2 - 0.15]) {
    const [x, y] = s.at(m, 0, 0.3)
    for (const w of wings) {
      if (w.deck < lo || w.foot > hi || !holds(w.ring, [x, y])) continue
      if (w.foot > h.z + h.high / 2) hi = Math.min(hi, w.foot - 0.1)
      else lo = Math.max(lo, w.deck + 0.12)
    }
  }
  // A window cut to less than half of it would only show a strip of glass over the roof: it is left out.
  return hi - lo < Math.max(0.55, h.high * 0.5) ? undefined : { ...h, z: lo, high: hi - lo }
}
/** A wall from a to b with its rows of openings. A row that does not fit between its foot and its top is left out, and so is what a lower wing before the wall covers. */
function front(t: Tools, color: string, a: XY, b: XY, foot: number, top: number, rows: Row[] = []) {
  if (listing) return new Side(t, a, b)
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const plain = new Side(t, a, b)
  const holes = rows
    .filter((r) => r.z > foot + 0.02 && r.z + r.high < top - 0.05)
    .flatMap((r) => placed(long, r).map((m): [Hole | undefined, Row] => [uncovered(plain, { m, z: r.z, wide: r.wide, high: r.high, deep: r.deep ?? 0.2 }), r]))
    .filter((pair): pair is [Hole, Row] => pair[0] !== undefined)
  const s = wall(t, color, a, b, foot, top, holes.map(([h]) => h))
  for (const [h, r] of holes) set(s, h, r)
  return s
}
type Mass = {
  ring: string | XY[]; foot?: number; deck: number; top?: number; wall: string; roof?: string; cope?: string
  /** The openings of every wall, and of single ones by their number round the ring. `null` leaves a wall out: a taller mass hides it. */
  rows?: Row[]; sides?: Record<number, Row[] | null>; feet?: Record<number, number>
  /** Wells that go down through its roof. */
  wells?: XY[][]
}
/** Twice the area of a ring: above nothing where it runs counter-clockwise from above. */
export const turnOf = (ring: XY[]) => ring.reduce((n, [x, y], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0)
/** One wing: its walls, its roof, and the parapet round it. */
function mass(t: Tools, o: Mass) {
  const given = typeof o.ring === 'string' ? line(o.ring) : o.ring
  // A ring that runs the other way would show its walls from inside.
  const ring = turnOf(given) > 0 ? given : [...given].reverse()
  const top = o.top ?? o.deck + 0.5
  if (listing) {
    wings.push({ ring, foot: o.foot ?? 0, deck: o.deck })
    return ring
  }
  const n = ring.length
  const hidden = ring.map((_, i) => o.sides?.[i] === null)
  ring.forEach((a, i) => {
    const rows = o.sides && i in o.sides ? o.sides[i] : o.rows
    if (rows !== null) front(t, o.wall, a, ring[(i + 1) % n], o.feet?.[i] ?? o.foot ?? 0, top, rows)
  })
  level(t, o.roof ?? paint.roof, hidden.includes(true) ? ring : grown(ring, -0.2), o.deck, o.wells)
  // The parapet runs along the open sides only: against a taller wing the roof ends at its wall.
  const [cope, inside] = [o.cope ?? paint.kerb, shaded(o.wall, -0.1)]
  if (!hidden.includes(true)) parapet(t, ring, o.deck, top, cope, inside, 0.35, false)
  else for (let i = 0; i < n; i++) {
    if (hidden[i] || !hidden[(i + n - 1) % n]) continue
    const open = [ring[i]]
    for (let k = i; !hidden[k % n]; k++) open.push(ring[(k + 1) % n])
    parapet(t, open, o.deck, top, cope, inside, 0.35, true)
  }
  return ring
}
/** A box on a roof or on the ground: rooftop houses, stair heads, tanks. */
const block = (t: Tools, ring: string, foot: number, top: number, color: string, roof = paint.roof) => mass(t, { ring, foot, deck: top - 0.25, top, wall: color, roof })
/** A dark line round or along a wall, where two panels or two pours meet. */
const joint = (s: Side, z: number, m0 = 0, m1 = s.long, color = '#7d7568', high = 0.05, proud = 0.012) => s.pane(color, m0, m1, z - high / 2, z + high / 2, proud)
/** A rail of two pipes on posts along an open or a closed line. */
function rail(t: Tools, ring: XY[], z: number, color = '#c9ccc9', high = 1.05, open = true, pace = 2.4) {
  for (const [lo, hi] of [[high - 0.06, high], [high * 0.52, high * 0.52 + 0.04]]) hoop(t, color, ring, z + lo, ring, z + hi, open)
  for (let i = 0; i < ring.length - (open ? 1 : 0); i++) {
    const s = new Side(t, ring[i], ring[(i + 1) % ring.length])
    const n = Math.max(1, Math.round(s.long / pace))
    for (let k = 0; k <= n; k++) s.pane(color, (s.long * k) / n - 0.03, (s.long * k) / n + 0.03, z, z + high, 0)
  }
}
/** A square column standing on the ground at a place, turned with the line it stands under. */
const column = (t: Tools, [x, y]: XY, size: number, foot: number, top: number, color: string) => {
  const r = size / 2
  hoop(t, color, [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], foot, [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], top)
}
/** A flight of steel steps from one place to another, or a landing where both are as high: its tread, the beam at each side, and a rail of two pipes over the sides that are open. */
function steps(t: Tools, a: V, b: V, wide: number, rails: [left: boolean, right: boolean] = [true, true], color = '#a3a7a4') {
  const s = new Side(t, [a[0], a[1]], [b[0], b[1]])
  const [z0, z1, h] = [a[2], b[2], wide / 2]
  const at = (end: 0 | 1, out: number, up: number) => s.at(end * s.long, (end ? z1 : z0) + up, out)
  t.quad(color, at(0, h, 0), at(1, h, 0), at(1, -h, 0), at(0, -h, 0))
  t.quad(shaded(color, -0.4), at(0, -h, -0.2), at(1, -h, -0.2), at(1, h, -0.2), at(0, h, -0.2))
  for (const [out, open] of [[-h, rails[0]], [h, rails[1]]] as const) {
    t.quad(shaded(color, -0.15), at(0, out, -0.2), at(1, out, -0.2), at(1, out, 0.03), at(0, out, 0.03))
    if (!open) continue
    for (const [lo, hi] of [[0.52, 0.57], [0.98, 1.05]]) t.quad(color, at(0, out, lo), at(1, out, lo), at(1, out, hi), at(0, out, hi))
    const n = Math.max(1, Math.round(s.long / 1.8))
    for (let k = 0; k <= n; k++) {
      const [m, z] = [(s.long * k) / n, z0 + ((z1 - z0) * k) / n]
      s.pane(color, m - 0.03, m + 0.03, z, z + 1.05, out)
    }
  }
  // The risers show from the front as dark lines across the flight.
  if (Math.abs(z1 - z0) > 0.5) for (let k = 1, n = Math.round(Math.abs(z1 - z0) / 0.36); k < n; k++) {
    const [m, z] = [(s.long * k) / n, z0 + ((z1 - z0) * k) / n + 0.012]
    t.quad(shaded(color, -0.35), s.at(m - 0.03, z, h - 0.05), s.at(m + 0.03, z, h - 0.05), s.at(m + 0.03, z, 0.05 - h), s.at(m - 0.03, z, 0.05 - h))
  }
}
/** A flat strip along a line from a to b, lying over whatever it crosses: the seam of a roof, the bar of a skylight. */
function strip(t: Tools, color: string, a: V, b: V, wide: number, up = 0.03) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const [x, y] = [((b[1] - a[1]) / long) * wide * 0.5, (-(b[0] - a[0]) / long) * wide * 0.5]
  t.quad(color, [a[0] - x, a[1] - y, a[2] + up], [a[0] + x, a[1] + y, a[2] + up], [b[0] + x, b[1] + y, b[2] + up], [b[0] - x, b[1] - y, b[2] + up])
}
const between = (a: XY, b: XY, k: number): XY => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
const group = (model: Model, name: string, id: number, from: Provenance = lidar) => {
  const t = new Tools(model, name, id, frame)
  t.part.finish = finish
  t.part.from = from
  return t
}

// ---------------------------------------------------------------------------------------------
// The pavilion on the bay, opened in 2007: a long bow of fifteen bays on tall square columns.

/**
 * The bow, bay by bay from the north, as the lidar has its wall from 9 to 24 m. The corners lie between the openings,
 * so that no window is bent, and each bay but the first has its column 5.2 m before its end.
 */
const bow = line('-198.3,-1857.1 -201.69,-1853.41 -207.99,-1846.71 -214.35,-1840.04 -220.57,-1833.42 -226.93,-1826.75 -232.95,-1820.11 -238.56,-1812.85 -243.42,-1805.21 -247.65,-1796.9 -250.82,-1788.69 -253.39,-1780.1 -255.34,-1771.13 -256.45,-1761.76 -256.41,-1753.01 -255.68,-1743.62 -254.6,-1734.1')
/** Its south face, up to the glass bay at the corner. */
const [corner, turned] = [bow[16], line('-219.6,-1728.6')[0]]
/** Heights: the underside of the upper floors, the change from gray to yellow, and the foot of the sunshade. */
const up = { soffit: 8.6, change: 16.15, edge: 24.8 }
/** The openings of one bay, counted from its column: as wide and as far apart as the photograph has them. */
const tall = (m: number): Row => ({ z: 0, high: 2.55, wide: 1.5, at: [m - 0.55, m + 2.25], lights: 2, bars: [0.12, 0.62], glass: blue, frame: '#b9b2ad', deep: 0.35 })
const square = (at: number[], z: number): Row => ({ z, high: 0.7, wide: 0.66, at, glass: blue, frame: '#8d8577', deep: 0.22 })
const wide = (at: number[], z: number): Row => ({ z, high: 1.6, wide: 3.05, at, lights: 3, bars: [0.34], glass: blue, frame: '#d8d6cf', deep: 0.2 })
const grays = [9.95, 13.45],
  yellows = [16.45, 20.35]

/** One stretch of the upper floors, with a column's place along it for its openings. */
function bay(t: Tools, a: XY, b: XY, cols: number[], hide?: [from: number, to: number]) {
  const s = new Side(t, a, b),
    long = s.long
  const clear = (at: number[], w: number) => at.filter((m) => m - w / 2 > 0.05 && m + w / 2 < long - 0.05)
  const shown = (at: number[], w: number) => clear(at, w).filter((m) => !hide || m + w / 2 < hide[0] || m - w / 2 > hide[1])
  const big = [...new Set(cols.flatMap((c) => [c - 1.95, c + 2.65]).map((m) => +m.toFixed(2)))]
  const small = cols.flatMap((c) => [c - 2.7, c + 4.5])
  const high = cols.flatMap((c) => [c - 0.55, c + 2.25])
  front(t, paint.dun, a, b, up.soffit, up.change, grays.map((z) => wide(shown(big, 3.05), z)))
  front(t, paint.gold, a, b, up.change, up.edge, yellows.flatMap((z, i) => {
    const pick = i ? clear : shown
    return [{ ...tall(0), z, at: pick(high, 1.5) }, square(pick(small, 0.66), z + 1.72)]
  }))
  // The pale panels: over each wide window, between two tall ones, and in line with the small ones.
  for (const z of grays) for (const m of shown(big, 3.05)) s.pane(shaded(paint.dun, 0.18), m - 1.55, m + 1.55, z + 1.6, z + 2.05, 0.012)
  yellows.forEach((z, i) => {
    const pick = i ? clear : shown
    for (const c of cols) if (pick([c - 0.55], 1.5).length && pick([c + 2.25], 1.5).length) s.pane(paint.cream, c + 0.2, c + 1.5, z - 0.02, z + 2.6, 0.012)
    const stops = [...pick(high, 1.5).map((m) => [m - 0.75, m + 0.75]), ...pick(small, 0.66).map((m) => [m - 0.33, m + 0.33])].sort((p, q) => p[0] - q[0])
    let from = 0
    for (const [p, q] of [...stops, [long, long]]) {
      if (p - from > 0.05 && !(hide && !i && p > hide[0] && from < hide[1])) s.pane(paint.cream, from, p, z + 1.68, z + 2.46, 0.01)
      from = q
    }
  })
  for (const z of [12.45, up.change, 20.05, 23.35]) joint(s, z)
  return s
}
/** The white sunshade: slats on brackets that stand on the edge of the roof and reach out over the wall. */
function sunshade(t: Tools, ring: XY[], z: number) {
  for (const [p, q] of [[-0.55, -0.2], [0, 0.35], [0.5, 0.85], [1.02, 1.4]]) hoop(t, paint.shade, grown(ring, p, true), z + 1.38, grown(ring, q, true), z + 1.3, true)
  hoop(t, paint.shade, grown(ring, 1.42, true), z + 1.16, grown(ring, 1.42, true), z + 1.36, true)
  for (let i = 0; i + 1 < ring.length; i++) {
    const s = new Side(t, ring[i], ring[i + 1])
    const n = Math.max(1, Math.round(s.long / 1.55))
    for (let k = 0; k < n; k++) {
      const m = (s.long * (k + 0.5)) / n
      s.pane(paint.shade, m - 0.07, m + 0.07, z - 0.25, z + 1.3, 0.06)
      for (const e of [-0.07, 0.07]) t.quad(paint.shade, s.at(m + e, z + 0.95, 0.06), s.at(m + e, z + 1.12, 1.4), s.at(m + e, z + 1.3, 1.4), s.at(m + e, z + 1.3, 0.06))
    }
  }
}
/** An ambulance in the bays and on the drive: a white van with a box behind and a red stripe. `turn` is where it heads, in radians from east. */
function ambulance(t: Tools, [x, y]: XY, z: number, turn: number) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  const q = (u: number, v: number): XY => [x + u * c - v * s, y + u * s + v * c]
  const box = (color: string, u0: number, u1: number, w: number, z0: number, z1: number, lid = color) => t.slab(color, [q(u0, -w), q(u1, -w), q(u1, w), q(u0, w)], z + z0, z + z1, lid)
  box('#eceae4', -3.3, 1.2, 1.1, 0.45, 2.75)
  box('#b5483a', -3.32, 1.21, 1.115, 1.15, 1.4)
  box('#eceae4', 1.2, 2.1, 0.98, 0.45, 2.15, '#dcdad4')
  box('#2f3b42', 1.25, 2.05, 0.995, 1.35, 1.9)
  box('#eceae4', 2.1, 3.1, 0.95, 0.45, 1.3)
  for (const [u, v] of [[-2, -0.98], [-2, 0.98], [2.2, -0.86], [2.2, 0.86]]) t.slab('#23272a', [q(u - 0.4, v - 0.12), q(u + 0.4, v - 0.12), q(u + 0.4, v + 0.12), q(u - 0.4, v + 0.12)], z, z + 0.78)
}

// ---------------------------------------------------------------------------------------------
/**
 * The letters of the two signs that the photographs show, as the strokes of a round plain hand: the width of each letter as
 * a share of the height of a capital, and its lines. The island's buildings are drawn without painted signs, so these
 * stand as what they are, separate letters fixed to the wall.
 */
const round = (x: number, y: number, rx: number, ry: number, from: number, to: number): XY[] => Array.from({ length: 7 }, (_, i): XY => [x + rx * Math.cos(from + ((to - from) * i) / 6), y + ry * Math.sin(from + ((to - from) * i) / 6)])
const PI = Math.PI
const glyphs: Record<string, [wide: number, lines: XY[][]]> = {
  T: [0.72, [[[0.36, 0], [0.36, 1]], [[0, 1], [0.72, 1]]]],
  G: [0.82, [round(0.42, 0.5, 0.42, 0.5, 0.7, 2 * PI - 0.35), [[0.82, 0.32], [0.82, 0.48], [0.46, 0.48]]]],
  H: [0.72, [[[0, 0], [0, 1]], [[0.72, 0], [0.72, 1]], [[0, 0.52], [0.72, 0.52]]]],
  a: [0.52, [round(0.26, 0.34, 0.26, 0.34, 0, 2 * PI), [[0.52, 0], [0.52, 0.68]]]],
  m: [0.84, [[[0, 0], [0, 0.68]], round(0.21, 0.45, 0.21, 0.23, PI, 0), [[0.42, 0.45], [0.42, 0]], round(0.63, 0.45, 0.21, 0.23, PI, 0), [[0.84, 0.45], [0.84, 0]]]],
  p: [0.54, [[[0, -0.28], [0, 0.68]], round(0.27, 0.34, 0.27, 0.34, 0, 2 * PI)]],
  e: [0.54, [round(0.27, 0.34, 0.27, 0.34, 0, 2 * PI - 0.75), [[0, 0.36], [0.54, 0.36]]]],
  n: [0.48, [[[0, 0], [0, 0.68]], round(0.24, 0.42, 0.24, 0.26, PI, 0), [[0.48, 0.42], [0.48, 0]]]],
  r: [0.32, [[[0, 0], [0, 0.68]], round(0.24, 0.42, 0.24, 0.26, PI, 1.1)]],
  l: [0.06, [[[0.03, 0], [0.03, 1]]]],
  o: [0.56, [round(0.28, 0.34, 0.28, 0.34, 0, 2 * PI)]],
  s: [0.44, [[[0.44, 0.58], [0.32, 0.68], [0.12, 0.68], [0, 0.56], [0.06, 0.42], [0.38, 0.28], [0.44, 0.14], [0.32, 0], [0.12, 0], [0, 0.1]]]],
  i: [0.06, [[[0.03, 0], [0.03, 0.68]], [[0.03, 0.88], [0.03, 1]]]],
  t: [0.34, [[[0.14, 0.94], [0.14, 0.1], [0.24, 0], [0.34, 0.02]], [[0, 0.68], [0.34, 0.68]]]],
  ' ': [0.36, []],
}
/** A line of letters on a side, spread to fill the metres from one end to the other. On a wall that bends, `on` gives for a place along it the side it lies on and where that side begins, so that every letter lies flat on its own piece of the wall. */
function letters(t: Tools, on: Side | ((m: number) => [side: Side, begin: number]), color: string, text: string, [m0, m1]: [number, number], z: number, high: number, proud: number) {
  const width = [...text].reduce((n, c) => n + glyphs[c][0], 0)
  // The narrower the place, the narrower the letters, and what is left goes between them.
  const k = Math.min(high, ((m1 - m0) * 0.8) / width),
    gap = (m1 - m0 - width * k) / (text.length - 1),
    half = high * 0.085
  let m = m0
  for (const c of text) {
    const [wide, lines] = glyphs[c]
    const [s, begin] = on instanceof Side ? [on, 0] : on(m + (wide * k) / 2)
    for (const pts of lines)
      for (let i = 0; i + 1 < pts.length; i++) {
        const [a, b] = [pts[i], pts[i + 1]].map(([x, y]): XY => [m - begin + x * k, z + y * high])
        const long = Math.hypot(b[0] - a[0], b[1] - a[1])
        const [ex, ez] = [((b[0] - a[0]) / long) * half, ((b[1] - a[1]) / long) * half]
        t.quad(color, s.at(a[0] - ex + ez, a[1] - ez - ex, proud), s.at(b[0] + ex + ez, b[1] + ez - ex, proud), s.at(b[0] + ex - ez, b[1] + ez + ex, proud), s.at(a[0] - ex - ez, a[1] - ez + ex, proud))
      }
    m += wide * k + gap
  }
}

function pavilion(model: Model, id: number) {
  const t = group(model, 'West pavilion • ' + id, id)
  const n = bow.length - 1
  // The upper floors. The rose panel stands out from three bays at the south end, over three floors, and hides what is behind it.
  const rose: Record<number, [from: number, to: number]> = { 13: [3.2, 99], 14: [-1, 99], 15: [-1, 3.75] }
  for (let i = 0; i < n; i++) {
    const [a, b] = [bow[i], bow[i + 1]]
    const s0 = new Side(t, a, b)
    const c = i ? s0.long - 5.2 : -0.2
    const s = bay(t, a, b, [c], rose[i])
    if (i) {
      // Its column, a light on its face, as tall as the two open levels.
      post(s, c, -0.5, 1.7, 1.7, 0, up.soffit + 0.35, paint.pier)
      for (const z of [2.2, 4.3, 6.4]) joint(s, z, c - 0.85, c + 0.85, '#9d9c95', 0.05, 0.362)
      s.block('#f1efe6', c - 0.28, c + 0.28, 7.55, 7.85, 0.62, 0.35)
    }
  }
  // The rose panel, along its own length: four wide windows in each of its lower rows, a row of narrow ones with small square
  // ones between them, and on the blank band between the two the name in white letters (photograph of 2023).
  {
    const [p, q] = [new Side(t, bow[13], bow[14]).at(3.2, 0), new Side(t, bow[15], bow[16]).at(3.75, 0)]
    const back: XY[] = [[p[0], p[1]], bow[14], bow[15], [q[0], q[1]]]
    const face = grown(back, 0.35, true)
    const [foot, head] = [up.soffit - 0.1, 20.25]
    const sides: [Side, number][] = []
    let from = 0
    for (let i = 0; i < 3; i++) {
      const long = Math.hypot(face[i + 1][0] - face[i][0], face[i + 1][1] - face[i][1])
      const own = (at: number[]) => at.map((m) => m - from).filter((m) => m > 0 && m < long)
      const s = front(t, paint.rose, face[i], face[i + 1], foot, head, [
        ...grays.map((z) => wide(own([2.8, 7.75, 12.3, 16.85]), z)),
        { ...wide(own([1.9, 8.3, 11.3, 17.25]), 17.2), wide: 1.5, high: 1.55, lights: 2 },
        square(own([4.05, 6.35, 13.2, 14.5]), 17.95),
      ])
      for (const z of [12.45, 16.95, 19.35]) joint(s, z, 0, long, '#7e4f49', 0.05)
      for (const m of own([0.5, 9.98, 18.2])) joint(s, 12.8, m - 0.025, m + 0.025, '#7e4f49', 8.3)
      sides.push([s, from])
      from += long
      t.quad(paint.rose, [...back[i], head], [...back[i + 1], head], [...face[i + 1], head], [...face[i], head])
    }
    for (const k of [0, 3]) t.quad(paint.rose, [...back[k], foot], [...face[k], foot], [...face[k], head], [...back[k], head])
    letters(t, (m) => [...sides].reverse().find(([, begin]) => m >= begin) ?? sides[0], '#f6f4ec', 'Tampa General Hospital', [0.9, from - 0.6], 15.52, 1.24, 0.12)
  }
  southFace(t)
  // The end on the lane has no windows, and the back looks over the low roofs toward the center block.
  const north = line('-185,-1854.9 -198.3,-1857.1'),
    back = line('-190.9,-1815.2 -185,-1854.9')
  for (const [lo, hi, color] of [[4, up.change, paint.dun], [up.change, up.edge, paint.gold]] as const) {
    const end = front(t, color, north[0], north[1], lo, hi)
    // The lidar finds no opening in it: only the joints and the pale bands go round from the front.
    for (const z of [6.05, up.soffit, 12.45, up.change, 20.05, 23.35]) if (z > lo && z <= hi) joint(end, z)
    for (const z of yellows) if (z > lo) end.pane(paint.cream, 0, end.long, z + 1.68, z + 2.46, 0.01)
    front(t, color, back[0], back[1], lo, hi, floors([5.9, 9.95, 13.45, 17.6, 21.5], { wide: 2.4, high: 1.6, pace: 4.6, lights: 2, glass: blue }))
  }
  const loop = [...bow, turned]
  // The edge of the roof under the sunshade, and the roof with its two open courts.
  const court = line('-201.2,-1801.6 -205.4,-1772.3 -225,-1775 -223,-1780.6 -218.2,-1790.8 -212,-1799.7 -206.6,-1805.7 -204.9,-1805.9'),
    terrace = line('-206.1,-1765.8 -208.9,-1746.6 -224.4,-1744.8 -226.4,-1768.4')
  const strip = line('-205.4,-1741.6 -195.9,-1805.6')
  const outer = [...bow, turned, ...line('-218.4,-1727.9 -212.2,-1725.9 -207.2,-1725 -201.4,-1725 -200.9,-1728.9 -203,-1734.4'), ...strip, ...line('-190.9,-1815.2 -185,-1854.9')]
  level(t, paint.roof, outer, 24.6, [[...court].reverse(), [...terrace].reverse()])
  hoop(t, paint.kerb, loop, up.edge - 0.02, grown(loop, -0.35, true), up.edge - 0.02, true)
  parapet(t, [back[0], back[1], bow[0]], 24.6, 25.3, paint.kerb, paint.gold)
  sunshade(t, [north[0], ...loop], up.edge)
  front(t, paint.gold, strip[0], strip[1], 16.8, 25.3, floors([18.1, 21.6], { wide: 2.6, high: 1.7, pace: 4.4, lights: 2, glass: blue }))
  // The courts: a light one with a roof at 13 m, and the terrace with its parasols beside the wing that joins the two sides.
  for (const [ring, floor, roof] of [[court, 13, paint.worn], [terrace, 13.1, '#a2765f']] as const) {
    // Both rings run clockwise from above, so their walls look into the court, with the glass and the frames of the front on the bay.
    ring.forEach((p, i) => front(t, paint.gold, p, ring[(i + 1) % ring.length], floor, 24.9, floors([13.9, 17.4, 21.2], { wide: 2.5, high: 2, pace: 3.3, lights: 2, bars: [0.34], glass: blue, frame: '#d8d6cf' })))
    level(t, roof, ring, floor)
  }
  for (const [x, z] of [[-212.4, -1748.2], [-220.6, -1750], [-215.6, -1753.6], [-222, -1756.6], [-213, -1758.8], [-218.6, -1761.6], [-223.4, -1764.6]]) parasol(t, [x, -z], 13.1)
  // The upper house on the crescent, the two stair heads, and the glass bay over the corner by the drive.
  mass(t, { ring: '-196.2,-1835.6 -203.4,-1836.8 -215.5,-1826.8 -228,-1814.6 -236.5,-1803 -242.3,-1791 -245.6,-1778 -246.9,-1764 -247,-1740.2 -228,-1737.6 -227.9,-1768 -224.9,-1778.6 -217.4,-1791.6 -208.8,-1802.5 -199,-1813', foot: 24.6, deck: 28.5, top: 28.75, wall: paint.cream, roof: paint.worn })
  mass(t, { ring: '-203,-1737.2 -213.4,-1740.8 -214.7,-1729.4 -204.1,-1728.2', foot: 24.6, deck: 28.45, top: 28.9, wall: paint.gold, roof: paint.roof })
  const curve = line('-219.6,-1728.6 -218.4,-1727.2 -212.2,-1725 -207.2,-1724 -201.2,-1724.1 -200.6,-1728.9')
  for (let i = 0; i + 1 < curve.length; i++) curtain(t, curve[i], curve[i + 1], 13)
  level(t, paint.roof, [...curve, ...line('-204,-1729 -214,-1729.8')], 24.62)
  sunshade(t, curve, up.edge)
  below(t)
  return t
}
/** A wall of glass from floor to floor between bands of precast, with a thin ledge out over each row, as the lidar has it on the bay over the corner by the drive and beside it. */
function curtain(t: Tools, a: XY, b: XY, foot: number) {
  const s = new Side(t, a, b)
  const bands = [[8.6, 9.6], [12.4, 13.5], [16.1, 17.3], [20, 21.2], [23.9, 24.9]]
  const n = Math.max(1, Math.round(s.long / 1.45))
  bands.forEach(([z0, z1], i) => {
    const next = bands[i + 1]?.[0]
    if (z1 > foot) s.pane(paint.cream, 0, s.long, Math.max(z0, foot), z1, 0)
    if (!next || next < foot) return
    const low = Math.max(z1, foot)
    t.quad(paint.kerb, s.at(0, low), s.at(s.long, low), s.at(s.long, low, -0.14), s.at(0, low, -0.14))
    s.pane('#b9b2ad', 0, s.long, low, next, -0.14)
    for (let k = 0; k < n; k++) s.pane(blue, (s.long * k) / n + 0.04, (s.long * (k + 1)) / n - 0.04, low + 0.08, next - 0.06, -0.12)
    slab(s, 0, s.long, z1 + 1.82, z1 + 1.9, 0.42, paint.shade)
  })
}
/**
 * The south face over the drive. No photograph shows it, only the lidar: gray-brown and yellow as the bow for 27 m, with
 * the windows where the wall gives no returns, and glass in bands from there to the corner. Its colors are carried round from the bow.
 */
function southFace(t: Tools) {
  const s = new Side(t, corner, turned)
  const at = (m: number, out = 0): XY => [s.at(m, 0, out)[0], s.at(m, 0, out)[1]]
  const split = 27.2
  const openings: [at: number, wide: number, lights: number][] = [[5, 3.05, 3], [9.7, 1.6, 1], [13.5, 5, 5], [22.5, 5, 5]]
  const high = [5.2, 9.7, 15.95, 19, 25.1]
  front(t, paint.dun, corner, at(split), up.soffit, up.change, grays.flatMap((z) => openings.map(([m, w, lights]) => ({ ...wide([m], z), wide: w, lights }))))
  front(t, paint.gold, corner, at(split), up.change, up.edge, yellows.map((z) => ({ ...tall(0), z, at: high })))
  for (const z of grays) for (const [m, w] of openings) s.pane(shaded(paint.dun, 0.18), m - w / 2, m + w / 2, z + 1.6, z + 2.05, 0.012)
  for (const z of yellows) {
    s.pane(paint.cream, 16.7, 18.25, z - 0.02, z + 2.6, 0.012)
    for (const [p, q] of [[0, 4.45], [5.95, 8.95], [10.45, 15.2], [19.75, 24.35], [25.85, split]]) s.pane(paint.cream, p, q, z + 1.68, z + 2.46, 0.01)
  }
  for (const z of [12.45, up.change, 20.05, 23.35]) joint(s, z, 0, split)
  s.t.quad(paint.dun, s.at(split, up.soffit), s.at(split, up.soffit, -0.25), s.at(split, up.edge, -0.25), s.at(split, up.edge))
  curtain(t, at(split, -0.25), at(s.long, -0.25), up.soffit)
  // Where the straight glass meets the curved bay a post closes the corner, from the ceiling of the drive to the roof (estimated).
  t.slab(paint.cream, [[-0.3, -0.45], [0.25, -0.45], [0.25, 0.08], [-0.3, 0.08]].map(([m, out]) => at(s.long + m, out)).reverse(), up.soffit, up.edge)
  for (const c of [6.45, 17.7]) post(s, c, -0.5, 1.7, 1.7, 0, up.soffit + 0.35, paint.pier)
  // Under it the wall lies back from the columns, as it does behind the bow.
  t.quad(paint.soffit, s.at(0, up.soffit), s.at(s.long, up.soffit), s.at(s.long, up.soffit, -9), s.at(0, up.soffit, -9))
  const inside = front(t, paint.gold, at(9.6, -5), at(s.long + 0.6, -5), 0, up.soffit, [{ z: 0.05, high: 2.6, wide: 2.6, at: [6, 15], lights: 2, glass: blue }, { z: 4.9, high: 2.2, wide: 3.2, at: [4.5, 10.5, 16.5, 21.5], lights: 3, glass: blue }])
  for (const z of [3.95, 6.05]) joint(inside, z)
}
/** A round white parasol on its pole, with the table under it. */
function parasol(t: Tools, [x, y]: XY, z: number, r = 1.5) {
  const n = 8,
    rim = Array.from({ length: n }, (_, i): V => [x + r * Math.cos((i * 2 * Math.PI) / n), y + r * Math.sin((i * 2 * Math.PI) / n), z + 2.2])
  for (let i = 0; i < n; i++) t.quad(i % 2 ? '#efece3' : '#e6e2d8', rim[i], rim[(i + 1) % n], [x, y, z + 2.75])
  t.rod('#b4b7b6', [x, y, z], [x, y, z + 2.5], 0.04, 0.04, 4)
  t.slab('#8b867b', Array.from({ length: 6 }, (_, i) => [x + 0.55 * Math.cos((i * Math.PI) / 3), y + 0.55 * Math.sin((i * Math.PI) / 3)]), z + 0.7, z + 0.75)
}
/**
 * Under the pavilion: the lane along the seawall runs behind the columns, and over it a second drive, for the ambulances,
 * climbs from the north between the columns and comes out at the south end in a curved ramp down to the street. The lower
 * level lies in the dark, as a garage does; the upper one has the yellow wall of the house at its back (photograph of 2023).
 */
function below(t: Tools) {
  const inner = grown(bow, -10, true)
  const under = grown(bow, -0.3, true)
  const [night, pale] = ['#4b4842', '#dcc79d']
  // The ceiling, and the walls at the back: dark on the lower level with the doors of the lifts, yellow with pale lines on the upper.
  for (let i = 0; i + 1 < bow.length; i++) {
    t.quad(paint.soffit, [...bow[i], up.soffit], [...bow[i + 1], up.soffit], [...inner[i + 1], up.soffit], [...inner[i], up.soffit])
    front(t, night, inner[i], inner[i + 1], 0, 3.95, i % 4 === 1 ? [{ z: 0.05, high: 2.4, wide: 2, at: [4], lights: 2 }] : [])
    if (i < 4) continue
    const s = front(t, paint.gold, inner[i], inner[i + 1], 3.95, up.soffit, i % 2 ? [{ z: 4.3, high: 2.9, wide: 3.4, at: [4.2], lights: 5, bars: [0.33, 0.66], glass: '#3b4144' }] : [{ z: 5.5, high: 1.4, wide: 2.6, at: [4.6], lights: 2, glass: blue }])
    for (const z of [4.7, 5.9, 7.1]) for (const [p, q] of i % 2 ? [[0, 2.4], [6, s.long]] : [[0, 3.2], [6, s.long]]) joint(s, z, p, q, pale, 0.09)
  }
  const end = line('-185,-1854.9')[0]
  front(t, night, end, inner[0], 0, 4.2)
  // The north third is closed over the lane: a yellow wall with small windows, dark under it.
  for (let i = 0; i < 4; i++) {
    const s = front(t, paint.gold, under[i], under[i + 1], 3.95, up.soffit, i === 3 ? [] : [square([1.4, 7.9], 6.35), { z: 5.5, high: 1.7, wide: 1.25, at: [3.4, 5.9], lights: 1, glass: blue }])
    joint(s, 6.05)
    t.quad(paint.soffit, [...under[i], 3.95], [...under[i + 1], 3.95], [...inner[i + 1], 3.95], [...inner[i], 3.95])
  }
  t.quad(paint.gold, [...under[4], 3.95], [...inner[4], 3.95], [...inner[4], up.soffit], [...under[4], up.soffit])
  // The upper drive: level at 4 m from the ninth column on, and the ramp up to it from the fourth, open underneath as far as
  // the seventh. Between the seventh and the eighth a wall of pale concrete closes what is under it.
  const rise = (i: number) => Math.min(4, Math.max(0.05, ((i - 3.4) / 4.4) * 4))
  const lip = grown(bow, -1.5, true),
    far = grown(bow, -9.6, true)
  for (let i = 4; i + 1 < bow.length; i++) {
    const [p, q] = [rise(i), rise(i + 1)]
    const strip = (color: string, ring: XY[], lo: number, hi: number) => t.quad(color, [...ring[0], Math.max(0, p + lo)], [...ring[1], Math.max(0, q + lo)], [...ring[1], q + hi], [...ring[0], p + hi])
    const [edge, back] = [[lip[i], lip[i + 1]], grown([lip[i], lip[i + 1]], -0.22, true)]
    t.quad(paint.deck, [...lip[i], p], [...lip[i + 1], q], [...far[i + 1], q], [...far[i], p])
    t.quad(night, [...lip[i], p - 0.45], [...lip[i + 1], q - 0.45], [...far[i + 1], q - 0.45], [...far[i], p - 0.45])
    // The low wall along it with its coping, and the rail of two pipes on that.
    strip(paint.pier, edge, -0.55, 0.95)
    strip('#a9a69c', edge.map((e, k) => grown(edge, 0.012, true)[k]), -0.12, -0.05)
    strip(paint.pier, back, 0, 0.95)
    t.quad(paint.kerb, [...lip[i], p + 0.95], [...lip[i + 1], q + 0.95], [...back[1], q + 0.95], [...back[0], p + 0.95])
    for (const k of [1.12, 1.3]) strip('#c9ccc9', edge, k, k + 0.05)
    const s = new Side(t, lip[i], lip[i + 1])
    for (let k = 0; k < 4; k++) {
      const [m, z] = [(s.long * (k + 0.5)) / 4, p + ((q - p) * (k + 0.5)) / 4]
      s.pane('#c9ccc9', m - 0.03, m + 0.03, z + 0.95, z + 1.32, 0)
    }
  }
  {
    const c = (i: number): XY => {
      const s = new Side(t, lip[i], lip[i + 1])
      return [s.at(s.long - 5, 0)[0], s.at(s.long - 5, 0)[1]]
    }
    const s = wall(t, paint.pier, c(7), lip[8], 0, [rise(7.4) - 0.5, rise(8) - 0.5])
    for (const z of [0.75, 1.5, 2.25]) joint(s, z, 0, s.long, '#a9a69c')
    const on = front(t, paint.pier, lip[8], c(8), 0, 3.5)
    for (const z of [0.75, 1.5, 2.25, 3]) joint(on, z, 0, on.long, '#a9a69c')
  }
  // Ambulances stand nose to tail along the upper drive, as they do in the photograph.
  for (const [i, k] of [[8, 0.75], [9, 0.62], [11, 0.25], [12, 0.5], [13, 0.72]] as const) {
    const [p, q] = [grown(bow, -4.6, true)[i], grown(bow, -4.6, true)[i + 1]]
    ambulance(t, between(p, q, k), 4.02, Math.atan2(q[1] - p[1], q[0] - p[0]) + (i === 11 ? Math.PI : 0))
  }
  // The south end: the ramp down to the street in a curve, between low walls, half of it under a canopy.
  const path: [string, number][] = [['-248.6,-1737', 4], ['-240.4,-1727.9', 3.95], ['-233,-1721.6', 3.5], ['-225,-1718.1', 2.75], ['-216,-1715.6', 1.7], ['-207,-1713.7', 0.65], ['-201.6,-1712.9', 0.06]]
  const mid = path.map(([p]) => line(p)[0])
  const [near, off] = [grown(mid, 3.3, true), grown(mid, -3.3, true)]
  for (let i = 0; i + 1 < mid.length; i++) {
    const [p, q] = [path[i][1], path[i + 1][1]]
    t.quad(paint.deck, [...near[i], p], [...near[i + 1], q], [...off[i + 1], q], [...off[i], p])
    for (const [edge, w] of [[near, 0.25], [off, -0.25]] as const) {
      const lid = grown(edge, w, true)
      t.quad(paint.kerb, [...edge[i], 0], [...edge[i + 1], 0], [...edge[i + 1], q + 0.85], [...edge[i], p + 0.85])
      t.quad(paint.kerb, [...lid[i], 0], [...lid[i + 1], 0], [...lid[i + 1], q + 0.85], [...lid[i], p + 0.85])
      t.quad(paint.pale, [...edge[i], p + 0.85], [...edge[i + 1], q + 0.85], [...lid[i + 1], q + 0.85], [...lid[i], p + 0.85])
    }
  }
  // Along its curved edge the canopy has a sunshade like that of the roof: the lidar has the outer line, and the aerial the dark
  // gaps between the slats and the edge of the canopy a meter behind it. Three slats lie on brackets that stand on that edge.
  const brow = grown(line('-236,-1729.9 -232.4,-1726 -228.8,-1722.7 -223.2,-1719.9 -217.5,-1718.2 -212.6,-1717.4'), -0.95, true)
  t.slab(paint.kerb, [...brow, ...line('-212.2,-1720.4 -219.4,-1724 -220.2,-1729.2')], 8.55, 9.15, paint.roof)
  for (const [p, q] of [[0.14, 0.34], [0.46, 0.66], [0.78, 0.98]]) t.slab(paint.shade, [...grown(brow, q, true), ...grown(brow, p, true).reverse()], 8.88, 8.94)
  for (let i = 0; i + 1 < brow.length; i++) {
    const s = new Side(t, brow[i], brow[i + 1])
    const n = Math.max(1, Math.round(s.long / 1.55))
    for (let k = 0; k < n; k++) for (const [e, f] of [[-0.05, 0.05], [0.05, -0.05]]) {
      const m = (s.long * (k + 0.5)) / n + e
      t.quad(paint.shade, s.at(m, 8.62), s.at(m, 8.8, 0.96), s.at(m, 8.88, 0.96), s.at(m, 8.88))
      if (e < f) t.quad(paint.shade, s.at(m, 8.62), s.at(m + 0.1, 8.62), s.at(m + 0.1, 8.8, 0.96), s.at(m, 8.8, 0.96))
    }
  }
  const feet = grown(brow, -0.45, true)
  for (const [i, k] of [[0, 0.25], [1, 0.4], [3, 0], [4, 0.75]]) column(t, between(feet[i], feet[i + 1], k), 0.7, 0, 8.55, paint.pier)
  // The low curved front beside it, of two floors, with its garden wall at the foot.
  const podium = line('-219.65,-1729.1 -219.6,-1728 -219,-1724.4 -214,-1721.9 -207.8,-1719 -201.5,-1718.7 -196,-1719.6 -190.6,-1721.4 -185,-1724.2 -180.2,-1727.5 -182.4,-1730.8 -202.6,-1733.8')
  mass(t, { ring: podium, foot: 0, deck: 13.05, top: 13.6, wall: paint.dun, roof: paint.roof, sides: { 10: null, 11: null }, rows: floors([1.1, 5.2, 9.4], { wide: 2.6, high: 1.8, pace: 3.6, lights: 2, glass: blue, frame: '#d8d6cf' }) })
}

// ---------------------------------------------------------------------------------------------
// The two rooftop helipads of 2024, the bridge between them and their lift tower.

/**
 * The pads: the middle of their decks, their size along and across without the net round them, and which way the long side
 * lies, all read again off the lidar: the net shows in it as a strip 1.7 m wide a little under the deck. The northern pad
 * lies along the wall under it. data/scene/helipads-2026.json, where the helicopters land, has the same middles.
 */
export const pads = [
  { at: [-232.8, 1804.1] as XY, long: 15.1, across: 14.8, turn: 123 },
  { at: [-235.7, 1748.9] as XY, long: 19.7, across: 19.6, turn: 175 },
]
/** The height of their decks over the ground. The helicopters stand on it (surround.ts, `helipads`), so nothing here rises over it but the lights at the rim. */
export const padDeck = 30.47
const padTones = { deck: '#9da3a0', line: '#f4f1e6', mark: '#b5483a', net: '#8a8f8d' }
function helipads(model: Model, id: number, b: SceneBuilding) {
  const pad = group(model, 'Helipads • ' + b.id, id, {
    source: 'USGS lidar, FL Hillsborough Pinellas B24',
    date: '2025',
    confidence: 'measured',
    basis: 'Place, size and height read off the lidar, which has a helicopter standing on one of the two. The markings are illustrative: no picture shows them.',
  })
  for (const { at: c, long, across, turn } of pads) {
    const a = (turn * Math.PI) / 180
    const [ux, uy, vx, vy] = [Math.sin(a), Math.cos(a), -Math.cos(a), Math.sin(a)]
    const p = (u: number, v: number): XY => [c[0] + ux * u + vx * v, c[1] + uy * u + vy * v]
    const sq = (h: number, w: number): XY[] => [p(-h, -w), p(-h, w), p(h, w), p(h, -w)]
    const ring = sq(long / 2, across / 2)
    const lit = padDeck
    level(pad, padTones.deck, ring, lit)
    hoop(pad, shaded(padTones.deck, -0.25), ring, lit - 0.55, ring, lit)
    level(pad, paint.soffit, ring, lit - 0.55)
    // The safety net round the deck, a little under it, on its frame.
    hoop(pad, padTones.net, ring, lit - 0.3, grown(ring, 1.7), lit - 0.16)
    hoop(pad, '#d7dad6', grown(ring, 1.7), lit - 0.24, grown(ring, 1.7), lit - 0.14)
    for (const [i, a] of ring.entries()) {
      const s = new Side(pad, a, ring[(i + 1) % 4])
      const n = Math.round(s.long / 2.5)
      for (let k = 0; k <= n; k++) pad.quad('#d7dad6', s.at((s.long * k) / n - 0.05, lit - 0.27, 0), s.at((s.long * k) / n + 0.05, lit - 0.27, 0), s.at((s.long * k) / n + 0.05, lit - 0.13, 1.7), s.at((s.long * k) / n - 0.05, lit - 0.13, 1.7))
    }
    // The legs it stands on, down to the roof of the upper house or of the wing round it.
    for (const u of [-0.42, 0, 0.42]) for (const v of [-0.42, 0, 0.42]) column(pad, p(long * u, across * v), 0.5, 24.7, lit - 0.5, paint.steel)
    // The edge of the landing area, the circle to touch down in, the white cross of a hospital and its red H.
    const flat = (color: string, u0: number, v0: number, u1: number, v1: number, z: number) => pad.quad(color, [...p(u0, v0), z], [...p(u1, v0), z], [...p(u1, v1), z], [...p(u0, v1), z])
    hoop(pad, padTones.line, sq(long / 2 - 0.5, across / 2 - 0.5), lit + 0.05, sq(long / 2 - 0.9, across / 2 - 0.9), lit + 0.05)
    const round = (r: number) => Array.from({ length: 28 }, (_, i) => p(r * Math.cos((i * Math.PI) / 14), r * Math.sin((i * Math.PI) / 14)))
    const r = Math.min(long, across) / 2 - 2
    hoop(pad, padTones.line, round(r), lit + 0.05, round(r - 0.45), lit + 0.05)
    // The H is let into the cross, not laid on it: two sheets a hair apart would flicker from across the bay.
    for (const [u0, v0, u1, v1] of [[-4.6, -1.5, -1.3, 1.5], [1.3, -1.5, 4.6, 1.5], [-1.5, -4.6, 1.5, -1.5], [-1.5, 1.5, 1.5, 4.6], [-1.3, -1.5, 1.3, -1.05], [-1.3, 1.05, 1.3, 1.5], [-1.3, -0.6, -0.22, 0.6], [0.22, -0.6, 1.3, 0.6]]) flat(padTones.line, u0, v0, u1, v1, lit + 0.05)
    for (const [u0, v0, u1, v1] of [[-1.3, -1.05, 1.3, -0.6], [-1.3, 0.6, 1.3, 1.05], [-0.22, -0.6, 0.22, 0.6]]) flat(padTones.mark, u0, v0, u1, v1, lit + 0.05)
    for (let k = 0; k < 4; k++) for (const m of [0.1, 0.5, 0.9]) pad.box('#e7c65f', ...between(ring[k], ring[(k + 1) % 4], m), lit - 0.02, 0.3, 0.3, 0.14)
  }
  const t = group(model, 'Helipad lift • ' + id, id)
  // The walk that joins the two along the inner edge of the upper house, and the bridge to the lift.
  const walk = line('-204.8,-1814.6 -211.6,-1815 -221.4,-1800.6 -225.2,-1794.8 -236,-1777 -235,-1762.6 -228.6,-1762.6 -229.2,-1776 -208,-1808.8 -204.6,-1810.2')
  t.slab(shaded(padTones.deck, -0.25), walk, 29.75, 30.2, padTones.deck)
  rail(t, walk.slice(1, 3), 30.2)
  rail(t, walk.slice(3, 6), 30.2)
  rail(t, walk.slice(6, 10), 30.2)
  // From the walk to the edge of the northern pad, and the two stairs down to the roof (lidar).
  t.slab(shaded(padTones.deck, -0.25), line('-221.4,-1800.7 -225.4,-1801.2 -228.2,-1796.8 -225.3,-1794.8'), 29.9, 30.44, padTones.deck)
  steps(t, [-234.7, 1737.2, 30.4], [-234.7, 1734.4, 30.4], 1.5)
  steps(t, [-234.2, 1734, 30.4], [-228, 1734.7, 25.3], 1.2)
  steps(t, [-233.4, 1815.4, 30.4], [-231.9, 1818, 30.4], 1.3)
  steps(t, [-231.6, 1817.6, 30.4], [-226.6, 1814.4, 25.3], 1.2)
  for (const p of line('-210,-1811 -217,-1800 -224.5,-1789 -230.6,-1779 -232,-1768')) column(t, p, 0.6, 24.7, 29.8, paint.steel)
  mass(t, { ring: '-196.2,-1804.4 -203.6,-1805.6 -202.4,-1812 -194.9,-1810.6', foot: 24.6, deck: 39.6, top: 40.1, wall: paint.cream, roof: paint.pale, rows: [{ z: 30.3, high: 2.4, wide: 1.9, at: [3.4], lights: 2 }, { z: 35.6, high: 1.2, wide: 2.6, at: [3.4], made: 'louver' }] })
  // The orange windsock is what every pad has; where it stands here no picture shows.
  t.rod('#d7dad6', [-199, 1808, 40], [-199, 1808, 44], 0.06, 0.05, 5)
  t.rod('#d9793a', [-199, 1808, 43.9], [-197.2, 1808.9, 43.6], 0.32, 0.14, 7)
}

// ---------------------------------------------------------------------------------------------
// The center of the hospital: the low block with the plant on it, the great brick slab, the tallest wing.

/** The floors of the brick wings, 3.87 m apart: the sills of their windows, where the walls stop giving returns (lidar). */
const sills = [12.9, 16.75, 20.6, 24.5, 28.35, 32.25]
/** The wide windows of the brick wings, one to a bay between narrow piers of brick, at the places along the wall where the lidar has them. */
const ribbon = (at: number[], over: Partial<Row> = {}): Omit<Row, 'z'> => ({ wide: 7, high: 2.1, at, lights: 6, frame: '#b7b4aa', deep: 0.3, ...over })
const spread = (over: Partial<Row> = {}): Omit<Row, 'z'> => ({ wide: 4.6, high: 1.8, pace: 5.4, from: 0.9, to: -0.9, lights: 4, frame: '#b7b4aa', deep: 0.3, ...over })
function center(model: Model, id: number, tint: Tint) {
  const t = group(model, 'Center block • ' + id, id)
  const { brick } = paint
  // The low block between the pavilion and the tall wings.
  mass(t, {
    ring: '-139,-1784 -193.9,-1792.5 -203,-1741 -203,-1734.2 -196,-1733 -159.4,-1727.9 -145.2,-1742.2', deck: 16.8, top: 17.7, wall: tint.wall, roof: paint.worn, cope: paint.kerb,
    sides: { 0: null, 1: null, 2: null, 3: [], 4: [...floors([1, 5.75, 9.6], spread({ from: 15 })), { z: 13, ...spread({ high: 1.75 }) }], 5: floors([1], { wide: 3, high: 2.4, pace: 5, lights: 3 }), 6: floors([13.2], { wide: 2.2, high: 1.8, pace: 4.6, lights: 2 }) },
  })
  // The stair that climbs along its cut corner under a sloping roof.
  {
    const s = new Side(t, ...(line('-159.4,-1727.9 -145.2,-1742.2') as [XY, XY]))
    const [l, r] = [4.4, 17.2]
    for (const [a, b, z0, z1] of [[l, r, 5.7, 12.3], [r, s.long, 12.3, 12.3]]) {
      t.quad(paint.precast, s.at(a, z0 - 2.4, 2.1), s.at(b, z1 - 2.4, 2.1), s.at(b, z1 + 0.9, 2.1), s.at(a, z0 + 0.9, 2.1))
      t.quad(paint.roof, s.at(a, z0 + 0.9, 2.1), s.at(b, z1 + 0.9, 2.1), s.at(b, z1 + 0.9), s.at(a, z0 + 0.9))
      t.quad(paint.soffit, s.at(a, z0 - 2.4, 2.1), s.at(b, z1 - 2.4, 2.1), s.at(b, z1 - 2.4), s.at(a, z0 - 2.4))
    }
    t.quad(paint.precast, s.at(l, 3.3), s.at(l, 3.3, 2.1), s.at(l, 6.6, 2.1), s.at(l, 6.6))
    t.quad(paint.precast, s.at(s.long, 9.9), s.at(s.long, 9.9, 2.1), s.at(s.long, 13.2, 2.1), s.at(s.long, 13.2))
  }
  // The covered walk from the pavilion's garden round the corner to the drop-off: its roof runs up to the walls (lidar).
  const cover = line('-181,-1730.8 -178.8,-1726.8 -156,-1723.6 -142.6,-1736.4 -135.4,-1736.8 -134.3,-1740.35 -145,-1742.05 -159.3,-1727.8')
  t.slab(paint.pier, cover, 5.2, 5.64, paint.roof)
  for (const p of line('-178.6,-1727.8 -170,-1726.4 -162,-1725.4 -156.4,-1724.6 -149.6,-1730.8 -143,-1737.2 -136,-1737.8')) column(t, p, 0.55, 0, 5.2, paint.pier)
  // The rest of the roof steps: a strip to the north, a lower roof to the east, the deck of the plant. The strip has its wall at
  // the west end too: without it a window of the great slab behind it was seen through the step.
  mass(t, { ring: '-138.8,-1786.4 -186.2,-1793.4 -187,-1787.9 -176.6,-1784.6 -139,-1779.2', foot: 16.5, deck: 20.6, top: 21.2, wall: brick, sides: { 0: null } })
  mass(t, { ring: '-121,-1783.9 -139,-1786.6 -144.9,-1742.2 -134,-1740.4 -129.1,-1771.6 -128,-1779.3 -121,-1778.3', deck: 12.8, top: 13.4, wall: tint.wall, sides: { 0: null, 1: null, 2: floors([1, 5.9, 9.6], { wide: 3, high: 1.8, pace: 4.4, lights: 3 }), 3: null, 4: null, 5: null, 6: null } })
  mass(t, { ring: '-154.2,-1768.4 -177.6,-1772.2 -179,-1761 -163.6,-1758.6 -154.2,-1757.6', foot: 16.7, deck: 18.5, top: 18.65, wall: paint.steel })
  // The great slab: eight bays of ribbon windows between bands of brick on both long sides, and blank ends.
  mass(t, {
    ring: '-127.2,-1813.3 -190.3,-1822.6 -194.1,-1794.9 -123.7,-1784.3', deck: 36, top: 36.65, wall: brick, foot: 12.5,
    sides: { 0: floors(sills, ribbon([3.4, 11.3, 19.2, 27.1, 35, 43, 50.9, 58.6], { wide: 6.9 })), 1: [{ z: 30.7, high: 2.2, wide: 1.1, at: [10.9], made: 'open' }, ...floors([32.2], { wide: 1.4, high: 1.6, at: [22], lights: 1 })], 2: [
      ...floors(sills, ribbon([12.6, 20.5, 28.35, 36.35, 44.35, 52.25, 60.15, 67.6], { wide: 6.9 })), ...floors(sills.slice(2), ribbon([4.5], { wide: 6.9 })),
      // The one beside the step looks out over the roof before it, so its sill is raised over a curb.
      { z: 17.5, ...ribbon([4.5], { wide: 6.9, high: 1.5 }) },
    ], 3: null },
  })
  // What lies on the low roof below that window: a long duct from it to the south, a box beside it, and three hoods (lidar).
  if (!listing) {
    const s = new Side(t, ...(line('-194.1,-1794.9 -123.7,-1784.3') as [XY, XY]))
    const lying = (m0: number, m1: number, o0: number, o1: number, high: number, color: string) => t.slab(color, [[m0, o0], [m0, o1], [m1, o1], [m1, o0]].map(([m, o]): XY => [s.at(m, 0, o)[0], s.at(m, 0, o)[1]]).reverse(), 16.8, high, shaded(color, 0.08))
    lying(5.9, 7.6, 2.9, 24, 18.4, paint.steel)
    lying(4.6, 7.1, 0.55, 1.6, 18.45, '#a9ada9')
    for (const [m0, m1, o0, o1] of [[0.1, 1.5, 5.4, 9.4], [-2, -0.6, 18, 20], [1.5, 4.4, 18, 20]]) lying(m0, m1, o0, o1, 18.9, '#c6c8c2')
  }
  // The stair on its west end, from a door in the wall up to the roof in two flights. The lidar of 2025 has its landings and
  // its slopes; its make, of galvanized steel, is the ordinary one, for no picture shows it.
  if (!listing) {
    const s = new Side(t, ...(line('-190.3,-1822.6 -194.1,-1794.9') as [XY, XY]))
    const at = (m: number, z: number, out: number): V => s.at(m, z, out)
    steps(t, at(10.1, 30.6, 0.65), at(13, 30.6, 0.65), 1.2, [false, true])
    steps(t, at(13, 30.6, 0.65), at(17.8, 33.6, 0.65), 1.2, [false, true])
    steps(t, at(17.8, 33.6, 1.25), at(19.2, 33.6, 1.25), 2.4, [false, true])
    steps(t, at(17.8, 33.6, 1.9), at(14.5, 35.7, 1.9), 1.1, [true, true])
    steps(t, at(14.5, 35.7, 1.25), at(13, 35.7, 1.25), 2.4, [true, false])
    for (const [m, z] of [[13, 30.4], [17.8, 33.4], [14.5, 35.5]]) t.quad('#8c908d', s.at(m, z - 1.6), s.at(m, z - 1.4), s.at(m, z, 2.3), s.at(m, z - 0.2, 2.3))
  }
  // The tallest wing, an L: a blank wall to the north laid out in panels, with three small dark windows one over another. Where
  // it meets the slab and the south wing there is a deep corner, open down to the low roof, with a slot of windows at its back (lidar).
  const tower = mass(t, {
    ring: '-101.3,-1803.4 -127.4,-1807.3 -127.5,-1808.1 -152.6,-1811.6 -154.2,-1794.4 -123.1,-1789.5 -123.7,-1784.3 -123.9,-1781.2 -121.1,-1780.9 -121.3,-1778.9 -124.3,-1778.6 -128.7,-1738.7 -111.2,-1736.1 -108.1,-1759.3 -107.4,-1772.4 -105.7,-1789.5 -102.7,-1790.6', deck: 42.3, top: 42.75, wall: brick,
    feet: { 0: 12.5, 1: 24, 2: 35.8, 3: 35.8, 4: 35.8, 5: 35.8, 6: 12.6, 7: 12.6, 8: 12.6, 9: 35.8, 10: 35.8, 11: 35.8, 12: 35.8, 13: 5.2, 14: 5.2, 15: 5.2, 16: 5.2 },
    rows: [{ z: 37.6, high: 1.95, wide: 2.2, pace: 5.2, lights: 2, frame: '#b7b4aa' }],
    sides: { 0: floors([23.7, 27.5, 31.3], { wide: 0.95, high: 1.6, at: [12], lights: 1, frame: '#2e3133', glass: '#2e3a40' }), 1: [], 6: [], 7: [], 8: floors([...sills, 36.1], { wide: 1.4, high: 2.1, at: [1.05], lights: 1, frame: '#b7b4aa' }), 9: [], 14: floors([...sills.slice(0, 6), 35.6, 8.6], { wide: 2.3, high: 1.9, pace: 4.6, lights: 2, frame: '#b7b4aa' }), 15: [], 16: [] },
  })
  const face = new Side(t, tower[0], tower[1])
  for (let z = 16.3; z < 42; z += 3.62) joint(face, z, 0, face.long, '#84604a', 0.09)
  for (const m of [6.5, 16.5]) face.pane('#84604a', m - 0.045, m + 0.045, 12.5, 42.6, 0.013)
  // The south wing under the same roofline: ribbon windows on both long sides, a blank corner at each side of its south end.
  const wing = mass(t, {
    ring: '-101.7,-1767.8 -121.2,-1770.7 -121.1,-1778.3 -128.1,-1779.3 -138.6,-1708.2 -110.9,-1704.2', foot: 11, deck: 36.05, top: 36.95, wall: brick,
    sides: {
      0: null, 1: null, 2: [], 3: floors(sills, ribbon([3.9, 11.8, 19.8, 27.75, 35.6, 43.5, 51.6, 59.45, 67.2])),
      4: sills.flatMap((z) => [{ z, ...ribbon([9.35], { wide: 2.2, lights: 2 }) }, { z, ...ribbon([13.85], { wide: 5.2, lights: 5 }) }, { z, ...ribbon([18.6], { wide: 2.8, lights: 3 }) }]),
      5: floors(sills, ribbon([4.35, 12.2, 20.2, 28.1, 36, 43.95, 51.8, 59.6])),
    },
  })
  // It stands on columns two floors high, with glass set back behind them: the drop-off runs along it.
  const inside = grown(wing, -4)
  level(t, paint.soffit, wing, 11)
  for (const i of [3, 4, 5]) {
    const [a, b] = [inside[i], inside[(i + 1) % 6]]
    front(t, tint.wall, a, b, 0, 11, [{ z: 0.3, high: 4.3, wide: 4.4, pace: 5.2, lights: 3, bars: [0.6], frame: '#8f9290' }, { z: 5.9, high: 4.3, wide: 4.4, pace: 5.2, lights: 3, bars: [0.5], frame: '#8f9290' }])
    const s = new Side(t, wing[i], wing[(i + 1) % 6])
    // The piers of the west side were counted from its south end, those of the east side from there too.
    const stand = i === 4 ? [0.8, 10.7, 16.9, s.long - 0.8] : Array.from({ length: 9 }, (_, k) => Math.min(s.long - 0.8, Math.max(0.8, i === 3 ? s.long - 0.35 - 7.92 * k : 0.35 + 7.92 * k)))
    for (const m of stand) post(s, m, -0.8, 1.5, 1.5, 0, 11.1, paint.precast)
    // Along the north half of the side to the drop-off the brick comes down over the second floor (lidar).
    if (i === 5) front(t, brick, [s.at(32, 0, 0.03)[0], s.at(32, 0, 0.03)[1]], [s.at(s.long, 0, 0.03)[0], s.at(s.long, 0, 0.03)[1]], 7.8, 11.4)
  }
  // A white canopy along its foot on the street.
  const street = new Side(t, wing[4], wing[5])
  slab(street, -0.4, street.long + 0.4, 5, 5.45, 2.1, paint.pier, paint.roof)
  // Its underside goes back to the glass between the columns, but not past the ones at the corners, where the open sides begin.
  t.quad(paint.soffit, street.at(-0.4, 5), street.at(street.long + 0.4, 5), street.at(street.long + 0.4, 5, 2.1), street.at(-0.4, 5, 2.1))
  t.quad(paint.soffit, street.at(4, 5, -4), street.at(street.long - 4, 5, -4), street.at(street.long - 4, 5), street.at(4, 5))
  // What stands on the roofs, where the lidar of 2025 has it and as the aerial of 2023 shows it: the head of the stairs, an L
  // with a round vent in its corner, hoods and vents round it, trays of cable on low feet, antennas along the edges.
  mass(t, { ring: '-116.2,-1802.3 -100.7,-1800 -101.9,-1789.9 -105.8,-1790.6 -105.1,-1796.7 -116.5,-1798.5', foot: 42.3, deck: 45, top: 45.25, wall: brick, roof: paint.pale })
  mass(t, { ring: '-103.1,-1767.9 -110,-1768.8 -109.5,-1772.6 -102.6,-1771.6', foot: 5.2, deck: 44.8, top: 45.2, wall: brick })
  const unit = (ring: string, foot: number, top: number, turn = false) => packaged(t, line(ring), foot, top, { turn, tone: paint.steel })
  unit('-168.4,-1768.9 -174.6,-1769.8 -175.2,-1763.4 -169.6,-1762.2', 18.6, 22.05)
  unit('-158.4,-1764.4 -162.4,-1765.4 -163.8,-1761.4 -159.8,-1758.8', 18.6, 22, true)
  unit('-142,-1809 -147.4,-1809.8 -146.8,-1806 -141.4,-1805.2', 42.3, 43.9)
  unit('-126.6,-1800.4 -133.4,-1801.4 -132.9,-1797.9 -126.1,-1796.9', 42.3, 44.1, true)
  unit('-117,-1760 -120.4,-1760.4 -121.4,-1753.6 -118,-1753', 42.3, 44)
  if (!listing) {
    for (const [x, z, r, h] of [[-160, -1809, 0.6, 37.2], [-184, -1812, 0.5, 37.1], [-182, -1802, 0.6, 37.2], [-122, -1725, 0.6, 37.2], [-128, -1716, 0.5, 37], [-118, -1712, 0.5, 37]] as const) exhaust(t, [x, -z], r, 36, h)
    for (const [x, z] of [[-113, -1781], [-117, -1777], [-120, -1773], [-114, -1745], [-122, -1746]] as const) exhaust(t, [x, -z], 0.55, 42.3, 43.4)
    const tilt = 0.147
    const turned = ([x, y]: XY, u: number, v: number): XY => [x + u * Math.cos(tilt) + v * Math.sin(tilt), y - u * Math.sin(tilt) + v * Math.cos(tilt)]
    const box = (c: XY, u: number, v: number) => [turned(c, -u, -v), turned(c, u, -v), turned(c, u, v), turned(c, -u, v)]
    // Hoods over shafts, each a lid on a neck of louvers.
    for (const [x, z, u] of [[-114.2, -1795, 1.3], [-107.5, -1793.8, 1.2], [-120.1, -1789.5, 1.4], [-114.2, -1788.3, 1.2], [-121.6, -1783.6, 1.2]] as const) {
      const c: XY = [x, -z]
      hoop(t, paint.slat, box(c, u - 0.3, u - 0.3), 42.3, box(c, u - 0.3, u - 0.3), 43.1)
      t.slab('#c6c8c2', box(c, u, u), 43.05, 43.5, '#d3d4cd')
    }
    exhaust(t, [-115.2, 1782.8], 1.1, 42.3, 43.8)
    for (const [x, z] of [[-112.4, -1785.6], [-112.7, -1784.2]] as const) exhaust(t, [x, -z], 0.6, 42.3, 43.4)
    exhaust(t, [-104.3, 1797.8], 1.3, 45, 46.4)
    for (const x of [-108.6, -108]) stack(t, [x, 1789], 0.26, 42.3, 46, paint.steel)
    // The dish on its foot looks up to the south, as every dish on the island does.
    t.rod('#9aa09e', [-118.5, 1784.3, 42.3], [-118.5, 1784.3, 43.6], 0.08, 0.08, 6)
    t.rod('#d9dad4', [-118.5, 1784, 43.9], [-118.4, 1783.5, 44.25], 0.2, 0.95, 12)
    // The trays: along the crown from west to east, then down the wing.
    run(t, [[-149.5, 1805.4, 42.72], [-124.5, 1801.8, 42.72], [-119.6, 1768, 42.72], [-117.4, 1742, 42.72]], 0.45, 0.14, '#8f9490')
    for (let k = 0; k < 18; k++) {
      const p = k < 7 ? between([-149.5, 1805.4], [-124.5, 1801.8], (k + 0.5) / 7) : k < 14 ? between([-124.5, 1801.8], [-119.6, 1768], (k - 6.5) / 7) : between([-119.6, 1768], [-117.4, 1742], (k - 13.5) / 4)
      t.slab('#6b6e6b', box(p, 0.3, 0.12), 42.3, 42.6)
    }
    // Cabinets in a row on the slab, and the low steel frame beside them on its rusty feet.
    for (let k = 0; k < 6; k++) t.slab(k % 3 ? '#cfd0ca' : '#b9bdb9', box(between([-154.7, 1805.6], [-155, 1795.6], k / 5), 0.42, 0.72), 36, 37.75)
    {
      const c: XY = [-173, 1803.5]
      const q = (k: number): XY => [c[0] + 4.6 * Math.cos(tilt - (k * Math.PI) / 2), c[1] + 4.6 * Math.sin(tilt - (k * Math.PI) / 2)]
      for (let k = 0; k < 4; k++) {
        t.rod('#8c908d', [...q(k), 37.3], [...q(k + 1), 37.3], 0.11, 0.11, 4)
        t.rod('#8a5f45', [...q(k), 36], [...q(k), 37.3], 0.16, 0.16, 5)
      }
      for (const k of [0, 1]) t.rod('#8c908d', [...q(k), 37.3], [...q(k + 2), 37.3], 0.09, 0.09, 4)
    }
    // The antennas of the telephone companies: white panels on pipes behind the parapets, and a few whips.
    const panels = (a: XY, b: XY, n: number, foot: number) => {
      const s = new Side(t, a, b)
      for (let k = 0; k < n; k++) {
        const m = (s.long * (k + 0.5)) / n
        t.rod('#9aa09e', s.at(m, foot), s.at(m, foot + 2.7), 0.05, 0.05, 4)
        s.block('#e2e2dc', m - 0.17, m + 0.17, foot + 0.9, foot + 2.7, 0.28, 0.08)
      }
      for (const z of [1.1, 2.3]) s.pane('#9aa09e', 0, s.long, foot + z, foot + z + 0.05, 0)
    }
    panels(line('-151.6,-1811')[0], line('-153.2,-1796')[0], 6, 42.3)
    panels(line('-134.6,-1808.6')[0], line('-147.4,-1810.4')[0], 6, 42.3)
    panels(line('-128.2,-1739.6')[0], line('-112,-1737.2')[0], 7, 42.3)
    for (const [x, z, h] of [[-114, -1797, 52.5], [-117, -1801.5, 49.5], [-118.5, -1800, 48.7], [-114, -1758, 51.5]] as const) t.rod('#a9ada9', [x, -z, 42.3], [x, -z, h], 0.07, 0.03, 4)
  }
  // Skylights and the long low hoods on the low roof.
  for (const ring of ['-181.2,-1740.4 -190.6,-1741.8 -189.9,-1744 -180.8,-1742.6', '-161.4,-1736.8 -170.2,-1738 -169.8,-1740 -161,-1738.8', '-151.8,-1736.2 -159.8,-1737.4 -159.5,-1739.6 -151.5,-1738.4']) block(t, ring, 16.8, 18.35, paint.pale, paint.pale)
  run(t, [[-176, 1748, 17.7], [-167, 1750.6, 17.7], [-166, 1757.4, 17.7]], 0.9, 0.6, paint.steel)
  run(t, [[-162, 1741.6, 17.7], [-163.2, 1752, 17.7]], 0.8, 0.6, paint.steel)
  // A rack of pipes on low frames, seven meters long, with valves and boxes among them and a branch to the south. No duct runs on
  // from it (lidar and aerial).
  if (!listing) {
    const [from, to]: [XY, XY] = [[-162.1, 1775.8], [-154.4, 1773.9]]
    const off = (p: XY, by: number): XY => [p[0] + by * 0.24, p[1] + by * 0.97]
    for (const [by, z, r, a, b] of [[-0.55, 17.35, 0.1, 0, 0.94], [-0.2, 17.35, 0.08, 0.1, 1], [0.12, 17.6, 0.12, 0, 0.8], [0.5, 17.35, 0.08, 0.24, 1], [0.75, 17.8, 0.06, 0.3, 0.72]] as const) t.rod(by === 0.12 ? '#d3d4ce' : '#a7aaa5', [...off(between(from, to, a), by), z], [...off(between(from, to, b), by), z], r, r, 6)
    for (const k of [0.04, 0.3, 0.56, 0.82]) {
      const [a, b] = [off(between(from, to, k), -0.8), off(between(from, to, k), 0.95)]
      t.rod('#7f8583', [...a, 17.2], [...b, 17.2], 0.05, 0.05, 4)
      for (const p of [a, b]) t.rod('#7f8583', [...p, 16.7], [...p, 17.9], 0.05, 0.05, 4)
    }
    for (const [k, by, w, h] of [[0.02, 0.2, 0.36, 1.0], [0.19, -0.5, 0.3, 0.75], [0.42, 0.5, 0.42, 1.2], [0.6, -0.4, 0.34, 1.35], [0.75, 0.6, 0.3, 0.9], [0.97, 0.1, 0.4, 1.0]] as const) {
      const c = off(between(from, to, k), by)
      t.slab('#c3c5bf', [[c[0] - w, c[1] - w], [c[0] + w, c[1] - w], [c[0] + w, c[1] + w], [c[0] - w, c[1] + w]], 16.7, 16.7 + h, '#dcdcd6')
    }
    for (const by of [0, 0.34]) t.rod('#c3c5bf', [-157.2 + by, 1773.8, 17.4], [-157.9 + by, 1770.1, 17.4], 0.1, 0.1, 6)
    // Four pipes side by side from the machines' own deck to the east edge, on low sleepers, a pale box beside them and a dish.
    const [west, east]: [XY, XY] = [[-154, 1764.7], [-142.4, 1763.1]]
    for (const by of [-0.54, -0.18, 0.18, 0.54]) t.rod('#c9cac3', [...off(west, by), 17.35], [...off(east, by), 17.35], 0.14, 0.14, 6)
    for (const k of [0.06, 0.29, 0.52, 0.75, 0.97]) t.rod('#7f8583', [...off(between(west, east, k), -0.8), 17.1], [...off(between(west, east, k), 0.8), 17.1], 0.09, 0.09, 4)
    t.slab('#cfd0ca', [[-153.6, 1760.1], [-150.3, 1759.6], [-150, 1762], [-153.2, 1762.5]], 16.7, 18.1, '#dcdcd6')
    t.rod('#8d918d', [-148.2, 1773.2, 16.7], [-148.2, 1773.2, 17.6], 0.09, 0.09, 6)
    t.rod('#dfdfd9', [-148.2, 1773.2, 17.6], [-147.9, 1772.7, 18.2], 0.25, 1.25, 16)
    t.slab('#c3c5bf', [[-158.4, 1769.5], [-157.2, 1769.5], [-157.2, 1770.3], [-158.4, 1770.3]], 16.7, 17.75, '#dcdcd6')
  }
  // West of the machines' own deck the low roof is crowded: a dozen exhausts of all sizes round a run of duct, a rack of
  // pipes on a steel frame, four cans in a row, and two rows of small square skylights before the long hoods (lidar, aerial).
  if (!listing) {
    for (const [x, z, r, h] of [
      [-189, -1757.6, 0.75, 18.6], [-187.2, -1757, 0.55, 18.3], [-186.6, -1754.8, 0.45, 18.4], [-185.2, -1756.8, 0.5, 18.1], [-184.4, -1753.8, 0.4, 18.2], [-183.2, -1752.4, 0.45, 17.9], [-182.7, -1756.4, 0.5, 18.3],
      [-180.4, -1752.4, 0.55, 17.9], [-178.8, -1751.8, 0.45, 17.8], [-181.4, -1759, 0.55, 17.9], [-180.4, -1764.6, 0.6, 18.1], [-189.6, -1751.2, 0.4, 17.7], [-182.4, -1749.8, 0.4, 17.6], [-198, -1750.4, 0.45, 17.6],
    ] as const) exhaust(t, [x, -z], r, 16.7, h)
    for (let k = 0; k < 4; k++) stack(t, [-194 + k * 0.1, 1753.4 - k * 0.9], 0.3, 16.7, 17.9, paint.steel)
    run(t, [[-190.4, 1759.4, 17.6], [-187.8, 1755.8, 17.6], [-188, 1752.6, 17.6]], 0.45, 0.4, paint.steel)
    run(t, [[-185.8, 1755.6, 17.5], [-181.6, 1754.6, 17.5], [-178.4, 1753, 17.5]], 0.4, 0.35, paint.steel)
    // The rack: a broad duct along its north end, and pipes on frames to the south of it.
    run(t, [[-184, 1778.2, 19.1], [-175, 1776.9, 19.1]], 1, 0.8, paint.steel)
    for (const x of [-183.9, -183, -182.1]) t.rod('#aeb1ac', [x, 1777.6, 18.3], [x - 0.9, 1770.8, 18.3], 0.14, 0.14, 6)
    for (let k = 0; k < 4; k++) {
      const [x, y] = [-184.4 - k * 0.27, 1777 - k * 2.05]
      t.rod('#7f8583', [x, y, 18.15], [x + 2.8, y + 0.4, 18.15], 0.07, 0.07, 4)
      for (const [u, v] of [[0, 0], [2.8, 0.4]] as const) t.rod('#7f8583', [x + u, y + v, 16.7], [x + u, y + v, 18.35], 0.07, 0.07, 4)
    }
    for (let k = 0; k < 9; k++) for (const v of [0, 2.3]) {
      const [x, y] = [-176.6 + k * 2.05 + v * 0.15, 1745.2 - k * 0.3 - v]
      if (x < -164.6 || x > -162.2) t.slab('#d6d6cf', [[x - 0.4, y - 0.4], [x + 0.4, y - 0.4], [x + 0.4, y + 0.4], [x - 0.4, y + 0.4]], 16.7, 16.95, '#e4e6e3')
    }
  }
  // The lattice mast that stands over the brick in both photographs, plain gray. The lidar has its foot, its arm and its head at 75 m.
  if (!listing) mast(t, [-118, 1786], 42.3, 75)
}
/** A guyed radio mast: four legs and their lacing, the arm across it near its head, and its wires at two heights. */
function mast(t: Tools, [x, y]: XY, foot: number, top: number) {
  const [gray, r] = ['#8f9490', 0.3]
  const leg = (k: number): XY => [x + (k === 1 || k === 2 ? r : -r), y + (k > 1 ? r : -r)]
  const n = Math.round((top - foot) / 1.5)
  for (let k = 0; k < 4; k++) t.rod(gray, [...leg(k), foot], [...leg(k), top - 1.4], 0.05, 0.05, 3)
  // The lacing of each side, one bar a step that turns back at every floor of it.
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 4; k++) {
    const [z0, z1] = [foot + ((top - foot) * i) / n, foot + ((top - foot) * (i + 1)) / n]
    const [p, q] = i % 2 ? [leg((k + 1) % 4), leg(k)] : [leg(k), leg((k + 1) % 4)]
    const [nx, ny] = [((q[1] - p[1]) / (2 * r)) * 0.03, ((q[0] - p[0]) / (2 * r)) * 0.03]
    t.quad(gray, [...p, z0], [q[0] + nx, q[1] - ny, z1 - 0.05], [q[0], q[1], z1 + 0.05], [p[0], p[1], z0 + 0.1])
  }
  t.rod(gray, [x, y, top - 1.4], [x, y, top], 0.05, 0.03, 4)
  for (const z of [top - 2.6, top - 1.6]) t.rod(gray, [x - 1.75, y + 0.25, z], [x + 1.75, y - 0.25, z], 0.06, 0.06, 4)
  for (const e of [-1.7, 0, 1.7]) t.rod('#dcdcd6', [x + e, y - e * 0.143, top - 2.9], [x + e, y - e * 0.143, top - 1.2], 0.1, 0.1, 5)
  for (const share of [0.45, 0.9]) for (const [ex, ey] of [[-9, 12], [11, 8], [2, -26], [-7, -9]]) t.rod('#a3a7a4', [x, y, foot + (top - foot) * share], [x + ex, y + ey, foot + 0.4], 0.018, 0.018, 3)
}

// ---------------------------------------------------------------------------------------------
// The wings to the north: two blocks over the loading docks, and between them low roofs.
function northern(model: Model, id: number, tint: Tint) {
  const t = group(model, 'North wings • ' + id, id)
  const { brick } = paint
  // The block by the docks: two rows of windows in pairs over them, a row set back under a sloping band of louvers.
  const pairs = (z: number, high: number): Row => ({ z, high, wide: 2.9, at: Array.from({ length: 6 }, (_, i) => [6.6 + i * 7.9, 10.6 + i * 7.9]).flat(), lights: 2, frame: '#b7b4aa' })
  const docks = mass(t, {
    ring: '-128.2,-1856.4 -175.6,-1863.5 -181.4,-1822.4 -132.4,-1826.5', deck: 17.2, top: 18.4, wall: tint.wall, roof: paint.pale,
    sides: { 0: [pairs(6, 1.9), pairs(9.8, 2), { z: 13.7, high: 2.1, wide: 5.6, pace: 6.4, from: 0.6, to: -8, lights: 4 }], 1: [{ ...pairs(6, 1.9), at: [6, 10, 14, 26, 30, 34] }, { ...pairs(9.8, 2), at: [6, 10, 14, 26, 30, 34] }, { z: 13.7, high: 2.1, wide: 3, at: [6, 14, 22, 30], lights: 2 }], 2: null, 3: floors([6, 9.9, 13.7], { wide: 2.6, high: 1.9, pace: 5.2, lights: 2 }) },
  })
  for (const [i, from, to] of [[0, -0.6, 41.5], [3, 0, 99]] as const) {
    const s = new Side(t, docks[i], docks[(i + 1) % 4])
    const e = Math.min(to, s.long + 0.6)
    t.quad(paint.steel, s.at(from, 16.25, 1.5), s.at(e, 16.25, 1.5), s.at(e, 18.35, 0.1), s.at(from, 18.35, 0.1))
    t.quad(paint.soffit, s.at(from, 16.2), s.at(e, 16.2), s.at(e, 16.2, 1.5), s.at(from, 16.2, 1.5))
    for (let k = 1; k < 5; k++) t.quad(paint.slat, s.at(from, 16.25 + k * 0.42, 1.51 - k * 0.28), s.at(e, 16.25 + k * 0.42, 1.51 - k * 0.28), s.at(e, 16.33 + k * 0.42, 1.47 - k * 0.28), s.at(from, 16.33 + k * 0.42, 1.47 - k * 0.28))
  }
  block(t, '-138.2,-1847.6 -169.4,-1852.1 -170.8,-1841 -138.6,-1836', 17.2, 22.9, tint.wall, paint.pale)
  mass(t, { ring: '-150.4,-1829 -181.4,-1833.4 -183.4,-1821.4 -150,-1816.6', foot: 12.9, deck: 20.6, top: 21.2, wall: brick, roof: paint.worn, sides: { 2: null } })
  mass(t, { ring: '-125.3,-1824.8 -150.4,-1828.6 -152,-1817 -126.8,-1813.3', foot: 12.6, deck: 24.4, top: 24.95, wall: brick, roof: paint.worn, sides: { 2: null } })
  // The link to the pavilion, and the platforms of the docks with their roofs.
  mass(t, { ring: '-178.8,-1844.6 -186.8,-1845.9 -190.4,-1823 -182.6,-1821.8', deck: 13.05, top: 13.5, wall: tint.wall, sides: { 1: null, 3: null }, rows: floors([5.6, 9.4], { wide: 2.4, high: 1.8, pace: 3.4, lights: 2 }) })
  mass(t, { ring: '-177.4,-1853.2 -185.8,-1854.4 -186.8,-1846 -178.6,-1844.6', deck: 5.5, top: 5.8, wall: tint.wall, sides: { 1: null } })
  // Three walled roofs stand out from it over the docks, with open bays between them (lidar, aerial).
  const [bays, clay] = [{ top: 6.35, wall: paint.precast, roof: paint.worn }, floors([0.9], { wide: 2.8, high: 3.5, pace: 4.4, made: 'open' })]
  mass(t, { ring: '-157.4,-1876 -167.2,-1877.3 -168.9,-1864.4 -159.2,-1863', deck: 5.6, ...bays, sides: { 2: null } })
  mass(t, { ring: '-167.8,-1870 -177.6,-1871.4 -178.4,-1865.6 -168.6,-1864.2', deck: 6, ...bays, sides: { 0: [], 1: clay, 2: null, 3: null } })
  mass(t, { ring: '-120.6,-1873.6 -143.4,-1877 -145.6,-1860.6 -128.2,-1858 -127.6,-1864.8 -121.4,-1863.8', deck: 5.6, ...bays, sides: { 2: null, 3: null } })
  const back = new Side(t, line('-128.4,-1857')[0], line('-175.4,-1864.1')[0])
  for (let k = 0; k < 9; k++) {
    // The doors of the docks in their dark frames, behind the platform the trucks back up to.
    const m = 4 + k * 5
    back.pane('#6d7270', m - 1.4, m + 1.4, 1.2, 4.4, 0.05)
    back.pane(k % 3 ? '#d8d6cd' : paint.room, m - 1.2, m + 1.2, 1.2, 4.2, 0.07)
  }
  t.slab(paint.concrete, line('-145,-1861.2 -159,-1863.3 -159.3,-1861.1 -145.3,-1859'), 0, 1.15)
  // Two trucks where the aerial of December 2022 has them, clear of the painted crossing. A third stood in a recess that is roofed over here.
  for (const [x, z, long] of [[-178.65, -1865.5, 5.6], [-179.75, -1861.9, 8]] as const) truck(t, [x, -z], 171.5, long)
  truck(t, [-153.6, 1867.4], 82, 7)
  for (const x of [-150.4, -147]) t.slab('#4a6456', [[x - 1.1, 1862.6], [x + 1.1, 1862.3], [x + 1.8, 1868], [x - 0.4, 1868.3]], 0.15, 2.7)
  // The brick block to the east of the docks with its ducts, and the lower one in front: a white band, dark windows, a white band.
  mass(t, {
    ring: '-77.4,-1849.5 -114.9,-1855.2 -121.8,-1807.5 -116.6,-1805.7 -86.4,-1801.4 -82.4,-1815.6', deck: 17.1, top: 17.7, wall: brick, roof: paint.pale,
    rows: floors([1.2, 5.2, 9.1, 13.1], { wide: 2.2, high: 1.7, pace: 6, lights: 2 }), sides: { 0: [], 2: null, 3: null, 4: null },
  })
  mass(t, { ring: '-76.3,-1860.4 -105,-1864.9 -106.4,-1854 -77.6,-1849.8', deck: 12.45, top: 12.9, wall: brick, roof: paint.pale, sides: { 2: null }, rows: [{ z: 1, high: 2.6, wide: 2, pace: 7, lights: 2 }] })
  for (const i of [0, 1, 3]) {
    const ring = line('-76.3,-1860.4 -105,-1864.9 -106.4,-1854 -77.6,-1849.8')
    const s = new Side(t, ring[i], ring[(i + 1) % 4])
    s.block('#e4e1d7', -0.1, s.long + 0.1, 11.2, 12.95, 0.12)
    s.pane('#2e3a40', 0.1, s.long - 0.1, 9.3, 11.2, 0.03)
    for (let m = 1.6; m < s.long - 0.5; m += 1.6) s.pane('#6d7270', m - 0.04, m + 0.04, 9.3, 11.2, 0.045)
    s.block('#e4e1d7', -0.1, s.long + 0.1, 7.5, 9.3, 0.12)
  }
  block(t, '-79.8,-1800.4 -78.6,-1815 -86.4,-1816 -88.4,-1802', 12.6, 20.8, tint.wall, paint.pale)
  block(t, '-81.4,-1796.8 -100.2,-1799.4 -100.6,-1802.9 -81.6,-1799.9', 5.3, 24.4, brick)
  // The low roofs round them.
  mass(t, { ring: '-117.8,-1833.4 -129.4,-1835 -127.2,-1808 -121.4,-1807.2', deck: 12.8, top: 13.2, wall: brick })
  mass(t, { ring: '-62,-1843 -78.9,-1837.2 -79.6,-1833.4 -65.2,-1831.2 -62.2,-1825 -64.8,-1800.4 -61.4,-1798.2 -49.6,-1796.6 -46.4,-1809 -46.4,-1820.6 -50.6,-1826.2 -60,-1834 -57.2,-1838', deck: 12.8, top: 13.2, wall: tint.wall, rows: floors([1, 5.2, 9.2], { wide: 2, high: 1.7, pace: 5, lights: 2 }), roof: paint.worn })
  mass(t, { ring: '-65.4,-1850.4 -77.2,-1852.2 -79.4,-1836.6 -67.8,-1834.8', deck: 5.4, top: 5.75, wall: brick, roof: paint.worn })
  mass(t, { ring: '-69.6,-1831.8 -79.4,-1833.3 -82,-1819.2 -71.6,-1817.4', deck: 5.4, top: 5.75, wall: brick, roof: paint.worn })
  // The covered way and its pipes along the lane between the two blocks, up to the foot of the footbridge.
  mass(t, { ring: '-113.6,-1858.6 -114.6,-1870.6 -118.6,-1870 -116.6,-1856', foot: 8.2, deck: 9.2, top: 9.4, wall: paint.pier })
  for (const p of line('-120.4,-1838.6 -119,-1848')) stack(t, p, 0.35, 0, 15)
  packaged(t, line('-92.4,-1839.6 -97.6,-1840.4 -98.8,-1832.8 -93.6,-1832'), 17.1, 19.2, { tone: paint.steel })
  packaged(t, line('-100.6,-1822 -106.2,-1822.8 -106.8,-1818.8 -101.2,-1818'), 17.1, 19, { tone: paint.steel, turn: true })
  run(t, [[-84, 1846, 18.4], [-96, 1847.8, 18.4], [-97, 1841, 18.4]], 1.2, 1, paint.steel)
  exhaust(t, [-88, 1825], 0.7, 17.1, 18.6)
  exhaust(t, [-108, 1846], 0.6, 17.1, 18.4)
  packaged(t, line('-86,-1857.4 -90.4,-1858 -90.8,-1855 -86.4,-1854.4'), 12.45, 14.2, { tone: paint.steel })
}
/** A box truck backed up to a dock. `turn` is the way it faces, in degrees from east toward north, and `long` the length of its box. */
function truck(t: Tools, [x, y]: XY, turn: number, long = 11, box = '#e3e1d8') {
  const a = (turn * Math.PI) / 180,
    [c, s] = [Math.cos(a), Math.sin(a)]
  const q = (u0: number, u1: number, w: number): number[][] => [[u0, -w], [u1, -w], [u1, w], [u0, w]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c])
  t.slab(box, q(5 - long, 5, 1.25), 1.15, 3.9)
  t.slab('#5b6163', q(5 - long, 7, 0.9), 0.55, 1.15)
  t.slab('#c9cbc8', q(5.4, 7.6, 1.15), 0.6, 2.9)
  t.slab('#2f3b42', q(6.9, 7.62, 1.05), 1.8, 2.6)
  for (const u of [6.4 - long, 7.6 - long, 6.4]) for (const v of [-1, 1]) t.slab('#23272a', [[u - 0.48, v - 0.16], [u + 0.48, v - 0.16], [u + 0.48, v + 0.16], [u - 0.48, v + 0.16]].map(([p, r]) => [x + p * c - r * s, y + p * s + r * c]), 0, 0.96)
}

// ---------------------------------------------------------------------------------------------
// The tan brick wing in the shape of a Y on the north side, and the white shaft behind it with the hospital's sign.
function yWing(model: Model, id: number) {
  const t = group(model, 'Y wing • ' + id, id)
  const { tan } = paint
  // Seven floors, 3.5 m apart. The row over the low roofs has louvers in it; the photograph of 2009 shows the frames white.
  const rows = [17.05, 20.6, 24.1, 27.6, 31.1].map((z): Row => ({ z: z - 0.85, high: 1.65, wide: 2, pace: 4.15, lights: 2, frame: '#dcdad2', deep: 0.18, from: 0.3, to: -0.3 }))
  const slats: Row = { z: 12.3, high: 2.15, wide: 2.1, pace: 4.15, made: 'louver', from: 0.3, to: -0.3 }
  const ring = line('-20.9,-1839.7 -26.6,-1837.4 -32.6,-1834.9 -38.4,-1834.9 -45,-1839.2 -51.6,-1844.5 -54.6,-1843.2 -59.4,-1845.6 -61.4,-1843.2 -57.6,-1838.4 -60,-1834 -49.4,-1825.4 -47.2,-1822.2 -46.4,-1809 -33.9,-1807 -31.6,-1819.2 -27.4,-1822.3 -15,-1827.4 -13.4,-1831.6 -11.3,-1835.6 -12.7,-1837.9 -16.4,-1839.9')
  const windowed = [0, 1, 2, 3, 4],
    blank = [5, 6, 7, 8, 9, 18, 19, 20, 21, 12, 13]
  mass(t, {
    ring, deck: 33.8, top: 34.3, wall: tan, roof: paint.pale, cope: '#6b5a47',
    rows: [slats, ...rows, ...floors([1.2, 5.2, 8.7], { wide: 2, high: 1.6, pace: 4.15, lights: 2 })],
    sides: Object.fromEntries([
      ...blank.map((i) => [i, []]),
      ...windowed.map((i) => {
        // Narrow single windows toward the east end, wide pairs from the bend on.
        const w = i < 2 ? 1.35 : 2
        return [i, [{ ...slats, wide: w + 0.15 }, ...rows.map((r) => ({ ...r, wide: w })), { ...rows[0], z: 5.4, wide: 1.3, high: 1.8, pace: 8 }]]
      }),
    ]) as Record<number, Row[]>,
  })
  // The house over the stem, and the rail round the roof. The photograph of 2009 has it joined to the shaft, a little lower and
  // of the same white, over the brick of the wing; its west wall leans in (lidar).
  mass(t, { ring: '-34.6,-1825.8 -43,-1827.2 -46.1,-1809.4 -36.2,-1807.6', foot: 33.8, deck: 37.7, top: 38, wall: paint.white, roof: paint.pale, cope: '#6f6c66' })
  rail(t, grown(ring, -0.7).slice(1, 6), 34.3, '#d8c58f', 0.75)
  // The white shaft: a blank wall to the east with the sign at the top of it, as photographed.
  const shaft = mass(t, { ring: '-34.4,-1806.9 -48,-1809 -49.7,-1796.7 -36,-1794.8', foot: 12.4, deck: 40.1, top: 40.55, wall: paint.white, roof: paint.pale, cope: '#6f6c66', sides: { 1: [{ z: 38, high: 1.4, wide: 1.6, at: [4, 9], made: 'louver' }] } })
  const s = new Side(t, shaft[3], shaft[0])
  // The plate is blue with a white TGH over a yellow curve, and the name stands beside it in three lines of blue.
  s.block('#2f62ae', 0.7, 5.2, 34.9, 39.6, 0.18)
  const arc = (k: number, r: number) => s.at(2.95 + (2.15 + r) * Math.cos(k), 36.9 + (1.45 + r) * Math.sin(k), 0.2)
  for (let i = 0; i < 9; i++) {
    const [p, q] = [Math.PI * (1 + i / 9), Math.PI * (1 + (i + 1) / 9)]
    const w = (k: number) => 0.06 + 0.3 * Math.sin(k - Math.PI)
    t.quad('#e8c33c', arc(p, 0), arc(q, 0), arc(q, -w(q)), arc(p, -w(p)))
  }
  letters(t, s, '#f6f4ec', 'TGH', [1.05, 4.85], 36.3, 2.3, 0.21)
  letters(t, s, '#2f62ae', 'Tampa', [5.6, 9.1], 38.35, 1.1, 0.06)
  letters(t, s, '#2f62ae', 'General', [5.6, 10], 36.8, 1.1, 0.06)
  letters(t, s, '#2f62ae', 'Hospital', [5.6, 10.5], 35.25, 1.1, 0.06)
  for (const [x, z, h] of [[-38, -1800, 47], [-39.6, -1801, 45.6], [-44, -1802, 45], [-46.6, -1799, 46.6]] as const) t.rod('#b4b7b6', [x, -z, 40.2], [x, -z, h], 0.05, 0.03, 4)
  exhaust(t, [-36.8, 1796.2], 0.6, 40.2, 41.6)
  for (const [x, z] of [[-18, -1833], [-24, -1829], [-52, -1836], [-56, -1841], [-40, -1831]] as const) exhaust(t, [x, -z], 0.4, 33.8, 34.9)
  // The low roofs at its foot on the north, with the glazed corner and the tan air handler that the photograph shows.
  const low = (ring: string, h: number, sides: Record<number, Row[] | null>, wallColor: string = tan, roof = paint.worn) => mass(t, { ring, deck: h, top: h + 0.35, wall: wallColor, roof, sides, cope: '#5f5a52' })
  const glazedRow: Row = { z: 5.75, high: 2.6, wide: 2.9, pace: 3.3, lights: 2, frame: '#4b4f50', deep: 0.12, from: 0.3, to: -0.3 }
  low('-26,-1838 -30.2,-1847.2 -35.2,-1846.6 -39.8,-1848.6 -46.6,-1841 -40,-1835.6 -33.4,-1834.6', 9.05, { 0: [glazedRow], 1: [glazedRow, { z: 1, high: 1.3, wide: 1.2, pace: 1.6 }], 2: [glazedRow, { z: 1, high: 1.3, wide: 1.2, pace: 1.6 }], 4: null, 5: null, 6: null })
  low('-40.4,-1848.8 -53,-1859 -60,-1850.6 -52.4,-1844.2 -46.8,-1841.2', 5.55, { 0: [{ z: 2.6, high: 1.1, wide: 2.6, pace: 3, lights: 3 }], 2: null, 3: null, 4: null })
  low('-20.6,-1840 -23.4,-1845.8 -29.6,-1845.6 -26,-1838', 5.5, { 0: floors([1.1], { wide: 1.4, high: 1.4, pace: 2.4 }), 2: null, 3: null })
  low('-10.6,-1821 -11.4,-1835.4 -16.6,-1831.4 -15.2,-1822.8', 5, { 1: null })
  low('-10.6,-1804.4 -10.6,-1820.4 -15.2,-1821 -17.6,-1806', 5.35, { 2: null, 3: null }, tan, paint.pale)
  const handler = line('-34,-1838.6 -39.6,-1839 -39.2,-1845.2 -33.8,-1844.6')
  packaged(t, handler, 9.05, 12.2, { tone: '#cfa57c' })
  mass(t, { ring: '-19.4,-1794.2 -20.2,-1824.8 -28.4,-1822 -32.6,-1817.6 -35.8,-1796', deck: 12.8, top: 13.1, wall: tan, rows: floors([1.2, 5.2, 9.2], { wide: 1.8, high: 1.7, pace: 4.4, lights: 2 }), sides: { 1: null, 2: null, 3: null, 4: null }, roof: paint.worn })
  packaged(t, line('-22.8,-1814.8 -26.8,-1814.2 -27.6,-1803 -24.4,-1802.6'), 12.8, 15.5, { tone: paint.steel })
  // The tent roof over the way from the north drive, and the covered porch beside it.
  t.slab(paint.pier, line('-30.4,-1851.2 -30.4,-1856.8 -35.6,-1856.2 -36.2,-1850'), 3.55, 3.9, paint.pale)
  for (const p of line('-31,-1856.2 -35,-1855.8')) column(t, p, 0.35, 0, 3.6, paint.pier)
}

// ---------------------------------------------------------------------------------------------
// The hospital of 1927: brown brick with bands of cast stone, under a low metal roof with two belfries, and its smokestack.
/** The edge of its eaves (lidar), three quarters of a metre out from the walls: the long body, bent twice, with two arms to the north. */
const eaves1927 = line('9.3,-1771.6 -12.4,-1788.8 -10.1,-1804.3 -18.2,-1805.6 -20,-1792.2 -64.9,-1799 -63.1,-1812.2 -71.2,-1813.6 -73,-1798.3 -81,-1795 -101.1,-1787.2 -95.6,-1774.7 -92.2,-1776.2 -71.5,-1784.9 -26.2,-1778.4 -18.6,-1777.2 -0.9,-1763 1.2,-1761.3')
const first = grown(eaves1927, -0.75)
/** The four pavilions at its ends: each a little wider than the arm it closes, under a hipped roof of its own. Their eaves, with the height of the ridge. */
const pavilions1927: [eaves: XY[], ridge: number][] = [
  [line('-2,-1761.2 4,-1756 10.7,-1764.4 4.7,-1769.6').reverse(), 25.75], [line('8.1,-1774.1 6.1,-1771.4 9.2,-1769.1 11.1,-1772'), 25.2],
  [line('-102.7,-1781.5 -98.9,-1771.3 -91.6,-1774.2 -95.4,-1784.4'), 25.75], [line('-101.1,-1788.4 -98.9,-1783 -95.1,-1784.5 -97.4,-1789.8'), 25.3],
]
function hospital1927(model: Model, id: number) {
  const t = group(model, 'Hospital of 1927 • ' + id, id)
  const { old, cast } = paint
  const eave = 23.9
  // The base of cast stone, three floors of brick, a band, and the top floor with its piers of cast stone.
  const frameTone = '#7d7a72'
  const pace = 3.5
  const plain = (z: number, high: number, w = 1.25): Row => ({ z, high, wide: w, pace, frame: frameTone, glass: old1927, bars: [0.5], lights: 1, deep: 0.22 })
  const ends = pavilions1927.map(([eaves, ridge]) => ({ ring: grown(turnOf(eaves) > 0 ? eaves : [...eaves].reverse(), -0.75), eaves: turnOf(eaves) > 0 ? eaves : [...eaves].reverse(), ridge }))
  if (listing) {
    for (const { ring } of [{ ring: first }, ...ends]) wings.push({ ring, foot: 0, deck: eave + 0.2 })
    return
  }
  const side = (a: XY, b: XY, end = false) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const rows = long > 3 ? [plain(1.6, 2, 1.3), plain(5.6, 2, 1.3)] : []
    front(t, cast, a, b, 0, 9.2, rows)
    front(t, old, a, b, 9.2, 20.1, long > 3 ? [plain(10.2, 2.2), plain(13.7, 1.95), plain(17.2, 1.95)] : [])
    const s = front(t, old, a, b, 20.1, eave, long > 3 ? [plain(21, 1.95, 1.4)] : [])
    if (long < 1) return
    slab(s, -0.1, long + 0.1, 9, 9.45, 0.16, cast)
    slab(s, -0.1, long + 0.1, 19.95, 20.4, 0.2, cast)
    slab(s, -0.1, long + 0.1, 23.35, eave, 0.24, cast)
    // The piers stand to each side of the windows of the top floor, with a small sunk panel over each.
    for (const m of long < 3 ? [] : placed(long, plain(21, 1.95, 1.4))) {
      if (!uncovered(s, { m, z: 21, wide: 1.4, high: 1.95 })) continue
      for (const e of [-0.95, 0.95]) s.pane(cast, m + e - 0.16, m + e + 0.16, 20.4, 23.35, 0.09)
      s.pane(shaded(cast, -0.12), m - 0.7, m + 0.7, 19.95 - 0.55, 19.95 - 0.12, 0.012)
      s.block(cast, m - 0.8, m + 0.8, 17.02, 17.18, 0.1)
      s.block(cast, m - 0.8, m + 0.8, 13.52, 13.68, 0.1)
    }
    if (!end) return
    // Pediments over the tall windows at the ends of the arms, with a round medallion above them.
    for (const m of placed(s.long, plain(10.2, 2.2))) {
      if (!uncovered(s, { m, z: 10.2, wide: 1.3, high: 2.2 })) continue
      s.block(cast, m - 0.95, m - 0.62, 9.45, 12.5, 0.14)
      s.block(cast, m + 0.62, m + 0.95, 9.45, 12.5, 0.14)
      s.block(cast, m - 1.1, m + 1.1, 12.5, 12.8, 0.2)
      t.quad(cast, s.at(m - 1.1, 12.8, 0.18), s.at(m + 1.1, 12.8, 0.18), s.at(m, 13.5, 0.18))
    }
    const c = s.long / 2
    const at = (k: number, r: number) => s.at(c + r * Math.cos((k * Math.PI) / 7), 16.4 + r * Math.sin((k * Math.PI) / 7), 0.05)
    for (let k = 0; k < 14; k++) t.quad(cast, at(k, 0.68), at(k + 1, 0.68), at(k + 1, 0.4), at(k, 0.4))
  }
  first.forEach((a, i) => side(a, first[(i + 1) % first.length], i === 2 || i === 6))
  for (const { ring } of ends) ring.forEach((a, i) => {
    const b = ring[(i + 1) % 4]
    // A side that lies wholly inside the long body is not drawn.
    if (![0.25, 0.5, 0.75].every((k) => holds(first, between(a, b, k)))) side(a, b, true)
  })
  // The roof: ribbed metal up from a deep eave to a flat middle behind its edge.
  const out = grown(first, 0.75),
    crest = grown(first, -2.5)
  hoop(t, shaded(cast, -0.25), first, eave - 0.02, out, eave - 0.02)
  hoop(t, '#6f6b64', out, eave - 0.02, out, eave + 0.2)
  hoop(t, paint.rib, out, eave + 0.2, crest, 25.95)
  hoop(t, '#5d5a55', crest, 25.95, crest, 26.15)
  hoop(t, '#5d5a55', crest, 26.15, grown(first, -2.75), 26.15)
  level(t, paint.worn, grown(first, -2.7), 25.95)
  for (const { eaves, ring, ridge } of ends) {
    hoop(t, shaded(cast, -0.25), ring, eave - 0.02, eaves, eave - 0.02)
    hoop(t, '#6f6b64', eaves, eave - 0.02, eaves, eave + 0.2)
    peak(t, eaves, eave + 0.2, ridge, paint.rib)
  }
  // Three small dormers in each long slope.
  for (const i of [0, 4, 9, 13, 14, 16]) {
    const s = new Side(t, out[i], out[(i + 1) % out.length])
    const n = Math.max(1, Math.floor(s.long / 11))
    for (let k = 0; k < n; k++) {
      const m = (s.long * (k + 0.5)) / n
      s.pane(paint.louver, m - 0.45, m + 0.45, 24.55, 25.15, -0.9)
      for (const e of [-0.45, 0.45]) t.quad(paint.rib, s.at(m + e, 24.55, -0.9), s.at(m + e, 25.15, -0.9), s.at(m + e, 25.15, -2.2))
      t.quad(paint.rib, s.at(m - 0.55, 25.15, -0.8), s.at(m + 0.55, 25.15, -0.8), s.at(m + 0.55, 25.25, -2.3), s.at(m - 0.55, 25.25, -2.3))
    }
  }
  // The higher hipped roof over the middle, from the white shaft to the wing on the other side, on walls of its own.
  const middle = line('-50.3,-1780.3 -39.3,-1778.7 -36,-1794.7 -48.3,-1796.3')
  grown(middle, -0.6).forEach((a, i, ring) => i !== 2 && front(t, old, a, ring[(i + 1) % 4], 20.4, 26.1))
  hoop(t, shaded(cast, -0.25), grown(middle, -0.6), 26.05, middle, 26.05)
  peak(t, middle, 26.25, 30.3, paint.rib, 5)
  // The two belfries: square, three arches to a side, a band, and a pyramid of ribbed metal. Beside each a plain brick box (lidar, photograph of 2009).
  for (const [x, z] of [[-64.3, -1798], [-21.05, -1791.7]] as const) {
    const [c, r] = [[x, -z] as XY, 1.95]
    const turn = 0.143
    const corner = (k: number, h = r): XY => {
      const a = turn * -1 + ((2 * k + 1) * Math.PI) / 4
      return [c[0] + h * Math.SQRT2 * Math.cos(a), c[1] + h * Math.SQRT2 * Math.sin(a)]
    }
    const ring = [3, 0, 1, 2].map((k) => corner(k))
    ring.forEach((a, i) => {
      const holes: Hole[] = [-1.05, 0, 1.05].map((m) => ({ m: r + m, z: 26.9, wide: 0.72, high: 1, arch: 0.36, deep: 0.3 }))
      const s = wall(t, old, a, ring[(i + 1) % 4], 24.6, 29.1, holes)
      for (const h of holes) s.pane(paint.room, h.m - 0.36, h.m + 0.36, h.z, h.z + 1.37, -0.31)
      s.block(cast, -0.05, 2 * r + 0.05, 26.6, 26.82, 0.1)
      s.block(cast, -0.05, 2 * r + 0.05, 28.85, 29.1, 0.13)
    })
    const wide = [3, 0, 1, 2].map((k) => corner(k, r + 0.42))
    hoop(t, shaded(cast, -0.25), ring, 29.05, wide, 29.05)
    peak(t, wide, 29.2, 30.65, paint.rib)
  }
  mass(t, { ring: '-71.8,-1797.7 -66.7,-1797 -67.2,-1793.6 -72.3,-1794.3', foot: 25.5, deck: 29.3, top: 29.6, wall: old, cope: '#6f6b64' })
  mass(t, { ring: '-19.5,-1790.2 -14.4,-1789.5 -14.9,-1786.1 -20,-1786.8', foot: 25.5, deck: 31, top: 31.3, wall: old, cope: '#6f6b64' })
  // Along the edge of the flat roof a gangway of steel leads over from the wing beside it (aerial).
  steps(t, [-82.4, 1799.2, 25.2], [-78.8, 1792.9, 26.3], 1.3)
  for (const [x, z] of [[-94, -1779.5], [-60, -1788], [-31, -1785], [1, -1768]] as const) stack(t, [x, -z], 0.18, 25.95, 26.9, paint.steel)
  block(t, '-14.7,-1782 -11.8,-1779.7 -10.4,-1781.6 -13.3,-1783.9', 25.9, 26.75, paint.pale, paint.pale)
  // The smokestack: one tan-brown brick from the foot to the lip, a third wider at the foot than at the head. Its width at each
  // height is the lidar's. The photograph of 2009 has soot on it, darkest a little over the middle and fading both ways.
  const at: XY = [8.37, 1767.1]
  const ring = (r: number) => Array.from({ length: 16 }, (_, i): XY => [at[0] + r * Math.cos((i * Math.PI) / 8), at[1] + r * Math.sin((i * Math.PI) / 8)])
  const widths: [z: number, r: number][] = [[0, 2.1], [24.3, 1.85], [26.5, 1.66], [28, 1.55], [30, 1.45], [32, 1.33], [34, 1.26], [36, 1.19], [38, 1.15], [41.4, 1.15]]
  const soot = (z: number) => Math.max(0, 0.62 - Math.abs(z - 34) * 0.105)
  const tone = (z: number) => shaded(old, -soot(z) * 0.72)
  for (let i = 0; i + 1 < widths.length; i++) {
    const [[z0, r0], [z1, r1]] = [widths[i], widths[i + 1]]
    // Above the roofs in short courses, so that the soot fades without an edge.
    const n = i ? 3 : 1
    for (let k = 0; k < n; k++) {
      const [p, q] = [z0 + ((z1 - z0) * k) / n, z0 + ((z1 - z0) * (k + 1)) / n]
      const r = (z: number) => r0 + ((r1 - r0) * (z - z0)) / (z1 - z0)
      hoop(t, i ? tone((p + q) / 2) : old, ring(r(p)), p, ring(r(q)), q)
    }
  }
  hoop(t, shaded(old, -0.06), ring(1.15), 41.4, ring(1.34), 41.75)
  hoop(t, shaded(old, -0.06), ring(1.34), 41.75, ring(1.34), 42)
  hoop(t, paint.kerb, ring(1.34), 42, ring(0.9), 42)
  level(t, paint.room, ring(0.92), 41.7)
}
/** Four slopes that meet over the middle of a ring, in a point or a ridge. `hip` is how far the ridge stops short of each end. */
function peak(t: Tools, ring: XY[], eave: number, top: number, color: string, hip?: number) {
  const mid = (a: XY, b: XY): XY => between(a, b, 0.5)
  const [a, b, c, d] = ring
  const [w, l] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])]
  if (Math.abs(w - l) < 0.4) {
    const p: V = [...mid(a, c), top]
    ring.forEach((q, i) => t.quad(color, [...q, eave], [...ring[(i + 1) % 4], eave], p))
  } else {
    const [m, n] = l > w ? [mid(a, b), mid(c, d)] : [mid(b, c), mid(d, a)]
    const k = (hip ?? Math.min(w, l) / 2) / Math.max(w, l)
    const [p, q]: V[] = [[...between(m, n, k), top], [...between(m, n, 1 - k), top]]
    const [r0, r1, r2, r3] = l > w ? [a, b, c, d] : [b, c, d, a]
    t.quad(color, [...r0, eave], [...r1, eave], p)
    t.quad(color, [...r1, eave], [...r2, eave], q, p)
    t.quad(color, [...r2, eave], [...r3, eave], q)
    t.quad(color, [...r3, eave], [...r0, eave], p, q)
  }
  hoop(t, shaded(color, -0.35), ring, eave - 0.12, ring, eave)
}

// ---------------------------------------------------------------------------------------------
// South of it: the other wing in the shape of a Y, the kitchens, the low building on the street, the five-sided brick block.
function southern(model: Model, id: number, tint: Tint) {
  const t = group(model, 'South wings • ' + id, id)
  const { tan } = paint
  const low = (ring: string, h: number, o: Partial<Mass> = {}) => mass(t, { ring, deck: h, top: h + 0.35, wall: tint.wall, roof: paint.worn, ...o })
  // Four floors, 3.45 m apart: ribbons of windows along the arms over their bands, paired ones up the stem (lidar).
  const arm = floors([0.9, 4.2, 7.65, 11.1], { wide: 4.1, high: 2.05, pace: 4.9, lights: 4, frame: '#b7b4aa', from: 0.6, to: -0.6 })
  const stem = floors([4.2, 7.65, 11.1, 14.6], { wide: 1.7, high: 1.9, pace: 4, lights: 2, frame: '#b7b4aa' })
  mass(t, { ring: '-38.9,-1778.6 -52.2,-1780.5 -55.4,-1757.6 -58.8,-1752.3 -54.4,-1740 -48.4,-1738.9 -40,-1749.4 -41.7,-1756', deck: 20.4, top: 21, wall: tan, roof: paint.pale, rows: stem, sides: { 0: null, 2: [], 4: arm.slice(0, 3), 6: [] } })
  const wells = [line('-63.9,-1748.2 -59.7,-1749.9 -55.7,-1740.6 -59.8,-1738.9'), line('-39.8,-1747.9 -36.3,-1744.7 -43.1,-1736.3 -47,-1738.6')].map((r) => (turnOf(r) > 0 ? r : [...r].reverse()))
  mass(t, { ring: '-58.4,-1753.5 -78.4,-1745 -81.4,-1743.4 -83.4,-1741.2 -79.4,-1730.6 -76.4,-1731.6 -54.6,-1739.8', deck: 16.4, top: 16.85, wall: tan, roof: paint.pale, wells: [wells[0]], sides: { 0: arm, 1: [], 2: [], 3: [], 4: [], 5: arm, 6: null } })
  mass(t, { ring: '-39.9,-1749.6 -48,-1738.8 -27.8,-1722.8 -25.6,-1724.4 -19.2,-1731.2 -19.4,-1733.6 -22.2,-1736.2', deck: 16.4, top: 16.85, wall: tan, roof: paint.pale, wells: [wells[1]], sides: { 0: null, 1: arm, 2: [], 3: [], 4: [], 5: [], 6: arm } })
  for (const ring of ['-77.6,-1741.2 -81.9,-1739.2 -79.9,-1733.6 -76.2,-1735.2', '-25.6,-1732.4 -30,-1727.8 -26.4,-1724.2 -21.8,-1729']) block(t, ring, 16.4, 18.9, tan, paint.pale)
  // At both joints of the arms with the stem a well sinks into the roof, with a raised rim and pale slats over the dark: the
  // eastern one is slatted from end to end, the western one is half closed by a flat lid (aerial).
  for (const [k, ring] of wells.entries()) {
    const [rim, foot] = [grown(ring, 0.3), 13.6]
    hoop(t, paint.kerb, rim, 16.4, rim, 16.95)
    hoop(t, paint.kerb, rim, 16.95, ring, 16.95)
    hoop(t, shaded(tan, -0.25), [...ring].reverse(), foot, [...ring].reverse(), 16.95)
    // Daylight falls through them: between the slats the photograph is a middle gray and not the dark of a room.
    level(t, '#626360', ring, foot)
    // The slats lie across the long way of the eastern well and along that of the western one.
    const q = (u: number, v: number): XY => between(between(ring[0], ring[1], u), between(ring[3], ring[2], u), v)
    const place = (u: number, v: number): XY => {
      const long = Math.hypot(ring[1][0] - ring[0][0], ring[1][1] - ring[0][1]) > Math.hypot(ring[2][0] - ring[1][0], ring[2][1] - ring[1][1])
      return long ? q(u, v) : q(v, u)
    }
    const north = place(0, 0.5)[1] > place(1, 0.5)[1]
    const p = (u: number, v: number): XY => place(north ? u : 1 - u, v)
    const flat = (color: string, u0: number, u1: number, v0: number, v1: number, z: number, drop = 0) => {
      const c: XY[] = [p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1)]
      const r = turnOf(c) > 0 ? c : [...c].reverse()
      level(t, color, r, z)
      if (drop) hoop(t, shaded(color, -0.3), r, z - drop, r, z)
    }
    if (k) for (let i = 0; i < 12; i++) flat('#d3cfc3', (i + 0.2) / 12, (i + 0.72) / 12, 0.02, 0.98, 16.6, 0.2)
    else {
      flat('#cbc8bd', 0.04, 0.46, 0.06, 0.8, 16.5, 0.5)
      for (let i = 0; i < 6; i++) flat('#d3cfc3', 0.5, 0.97, (i + 0.25) / 6, (i + 0.72) / 6, 16.6, 0.2)
    }
  }
  packaged(t, line('-43.8,-1759.7 -46.4,-1760.1 -46.1,-1762.3 -43.5,-1761.9'), 20.4, 21.9)
  packaged(t, line('-48.8,-1742.9 -51.6,-1743.2 -51.4,-1745.4 -48.6,-1745.1'), 20.4, 22.1)
  // Low roofs to both sides of the stem, the court of the chapel garden with its square pavilion, and the kitchens.
  // Both run in under the eaves of 1927 and up to the stem, with no gap (lidar).
  low('-51.9,-1782.9 -64.8,-1784.75 -70.2,-1756 -67.8,-1749.2 -58.6,-1753 -55.1,-1757.6', 5.8, { rows: floors([0.7], { wide: 3, high: 2.9, pace: 3.8, lights: 3 }), sides: { 0: null, 3: null, 4: null, 5: null } })
  low('-25.1,-1779.05 -38.8,-1781.05 -40.9,-1764.2 -28,-1760.8', 5.85, { rows: floors([0.7], { wide: 3, high: 2.9, pace: 3.8, lights: 3 }), sides: { 0: null, 1: null }, roof: paint.pale })
  low('-21.4,-1778.45 -25.1,-1779.05 -27.4,-1765.4 -23,-1764.6', 5.3, { sides: { 0: null, 1: null } })
  // On the western one a long box of tan ribbed metal, on the eastern one its fans and small units (aerial, lidar).
  if (!listing) {
    const box = line('-60.6,-1781.5 -61,-1778.9 -53.3,-1777.8 -52.9,-1780.4')
    t.slab('#b39c74', turnOf(box) > 0 ? box : [...box].reverse(), 5.8, 9.5, '#bfa880')
    packaged(t, line('-38.4,-1773.7 -38.2,-1772.3 -35.8,-1772.6 -36,-1774'), 5.85, 6.95, { tone: '#a08a72' })
    for (const [x, z, r, top] of [[-30.6, -1776.7, 0.7, 7.45], [-30.9, -1772.5, 0.7, 7.45], [-31.9, -1768.8, 0.7, 7.4], [-34.6, -1777.4, 0.5, 6.9], [-35, -1771, 0.45, 6.8], [-33.2, -1775.8, 0.4, 6.8], [-37.4, -1766.2, 0.35, 6.6]] as const) exhaust(t, [x, -z], r, 5.85, top)
    run(t, [[-33.4, 1774.8, 6.2], [-32.6, 1770.4, 6.2]], 0.5, 0.4, paint.steel)
    run(t, [[-58.4, 1765.5, 6.3], [-59.1, 1758.8, 6.3]], 0.45, 0.4, paint.steel)
    for (const [x, z, r] of [[-43.8, -1778.4, 0.45], [-45.1, -1776.3, 0.45], [-44.2, -1773.2, 0.4], [-50, -1770.6, 0.3], [-46.2, -1754.4, 0.35]] as const) exhaust(t, [x, -z], r, 20.4, 21.5)
    t.box('#c9ccc9', -41.6, 1774.7, 20.4, 1.1, 1.5, 0.45)
    // A white trellis along the south edge of the eastern roof and round its corner, over the court (aerial).
    const [sw, se] = line('-40.6,-1764.1 -28,-1760.75')
    const s = new Side(t, sw, se)
    const white = '#e6e3da'
    for (const out of [0.12, 1.25]) s.block(white, 0.5, s.long + 1.2, 5.3, 5.5, out + 0.07, out - 0.07)
    for (let k = 0; k <= 9; k++) {
      const m = 0.6 + ((s.long + 0.5) * k) / 9
      s.block(white, m - 0.06, m + 0.06, 5.5, 5.66, 1.35, 0.05)
    }
    for (const m of [0.6, s.long / 2, s.long + 1.1]) column(t, [s.at(m, 0, 1.25)[0], s.at(m, 0, 1.25)[1]], 0.16, 0, 5.3, white)
  }
  // The covered walk from the hospital of 1927 past the garden with the round bed to the chapel and the dining hall (lidar).
  if (!listing) {
    const way = line('-21.1,-1777.4 -23,-1760.6 -17.9,-1755.3 -13,-1758.5')
    const [l, r] = [grown(way, 0.85, true), grown(way, -0.85, true)]
    for (let i = 0; i + 1 < way.length; i++) {
      const q: XY[] = [l[i], l[i + 1], r[i + 1], r[i]]
      const top = [4.35, 3.65, 4][i]
      t.slab('#a59c8c', turnOf(q) > 0 ? q : [...q].reverse(), top - 0.3, top, '#b3aa99')
      const n = Math.max(1, Math.round(Math.hypot(way[i + 1][0] - way[i][0], way[i + 1][1] - way[i][1]) / 4.2))
      for (let k = i ? 0 : 1; k <= n; k++) for (const e of [l, r]) column(t, between(between(e[i], e[i + 1], k / n), between(way[i], way[i + 1], k / n), 0.2), 0.2, 0, top - 0.3, paint.precast)
    }
  }
  const chapel = low('-20.6,-1752.4 -25.6,-1757.2 -31.4,-1751.4 -25.6,-1746.2', 5.85, { wall: paint.precast, roof: paint.pale, rows: floors([0.5], { wide: 1.6, high: 2.6, pace: 2.4, lights: 1 }) })
  // A skirt of ribbed metal slopes out from its flat roof on all four sides, and a square skylight stands in the middle (aerial).
  const skirt = line('-18.5,-1751.5 -25.5,-1758.5 -32.2,-1752.5 -25,-1744.6')
  hoop(t, '#a3906d', skirt, 5, grown(skirt, -2.1), 6.05)
  hoop(t, '#8a795c', skirt, 4.8, skirt, 5)
  hoop(t, paint.soffit, grown(skirt, -2.1), 4.8, skirt, 4.8)
  mass(t, { ring: chapel.map((p) => between(p, [-26, 1751.7], 0.62)), foot: 5.8, deck: 6.7, top: 6.9, wall: paint.kerb, roof: gray })
  kitchens(t, tint, low)
  riverHouse(t)
  // The low building on the street with its higher middle, and the covered way across its roofs to the wing behind.
  low('-29.2,-1708.8 -45.6,-1721.6 -59,-1723.8 -77.8,-1726.6 -82.6,-1697.9 -49.4,-1692.7 -47,-1704.6 -30.2,-1702.1', 5.55, { roof: paint.roof, wall: paint.precast, cope: paint.kerb, rows: floors([0.6], { wide: 2.4, high: 2.7, pace: 4, lights: 2 }) })
  low('-59.4,-1717.7 -73.8,-1719.9 -75,-1711.4 -61.2,-1709.2', 8.15, { foot: 5.5, roof: paint.roof, wall: paint.precast })
  t.slab('#a98a6d', line('-46.2,-1721.4 -49.4,-1693 -47.2,-1692.8 -43.8,-1720').reverse(), 5.5, 6.65, '#a98a6d')
  packaged(t, line('-52.4,-1711.4 -55.8,-1711.9 -55.4,-1714.9 -52,-1714.4'), 5.5, 7.6)
  for (const [x, z] of [[-79, -1716], [-68, -1702], [-64, -1700.4], [-38, -1709]] as const) exhaust(t, [x, -z], 0.5, 5.5, 6.6)
  brickBlock(model, id)
}
/** The kitchens and the dining hall between the hospital of 1927 and the river: one flat roof in the shape of a fan that touches the old walls, and a lower one beside it with two long monitors of dark red-brown metal (lidar, aerial of 2023). */
function kitchens(t: Tools, tint: Tint, low: (ring: string, h: number, o?: Partial<Mass>) => XY[]) {
  low('-10.8,-1768.6 -16.2,-1754.6 -14,-1741.8 -5.6,-1738.2 4.4,-1737.2 12.4,-1741.6 13.6,-1759 15,-1762.4 14.6,-1766 8,-1768 0,-1764.5', 5.25, { rows: floors([0.6], { wide: 2.2, high: 2.7, pace: 3.6, lights: 2 }), roof: paint.roof, sides: { 5: null, 6: null, 7: null, 8: null, 9: null, 10: null } })
  low('-13.8,-1738.8 -18.2,-1739.2 -19.5,-1753.4 -15,-1754', 3.4)
  low('13.4,-1760.4 31.2,-1758.4 42,-1757 39.5,-1738.5 22,-1740 12.2,-1741.6', 3.1, { roof: paint.roof, sides: { 0: null, 5: null, 2: [{ z: 0.4, high: 1.9, wide: 1.6, at: [4, 9, 14], lights: 2 }] } })
  if (listing) return
  // The face of the higher roof over the lower one, and the pipe that runs from the old wing over both.
  front(t, tint.wall, line('12.4,-1741.6')[0], line('13.6,-1759')[0], 3, 5.6)
  for (const ring of ['13.8,-1756.8 25,-1755.4 24.6,-1751.2 13.4,-1752.4', '13,-1749 23.8,-1747.6 23.4,-1743.6 12.4,-1744.9']) {
    const r = turnOf(line(ring)) > 0 ? line(ring) : line(ring).reverse()
    hoop(t, shaded(paint.maroon, -0.2), grown(r, -0.25), 3.1, grown(r, -0.25), 4)
    peak(t, r, 4, 5.3, paint.maroon, 0.05)
  }
  const small = line('8.2,-1753.6 11.5,-1753.3 11.4,-1750.1 8.1,-1750.4')
  hoop(t, '#6b413a', grown(small, -0.15).reverse(), 5.25, grown(small, -0.15).reverse(), 6.6)
  peak(t, turnOf(small) > 0 ? small : [...small].reverse(), 6.6, 7.5, '#76463d')
  run(t, [[-5, 1764.4, 5.75], [4.6, 1745.4, 5.75], [12, 1744.4, 5.75]], 0.4, 0.3, paint.steel)
  run(t, [[29.4, 1757.6, 3.7], [27.8, 1742, 3.7]], 0.4, 0.3, paint.steel)
  run(t, [[38.8, 1756, 3.7], [37.6, 1744, 3.7], [24.6, 1743, 3.7]], 0.4, 0.3, paint.steel)
  for (const [x, z, r] of [[-9, -1758, 0.5], [1.8, -1748.8, 0.45], [-6, -1746, 0.4]] as const) exhaust(t, [x, -z], r, 5.25, 6.2)
  // The canopy over the terrace by the lane: a thin pale roof with a dark edge on four thin posts, a tan wall at its south end (photograph of 2009).
  const roof = line('32,-1763.8 31,-1758.2 41.2,-1757 40.6,-1763')
  t.slab('#4f4b46', roof, 4.45, 4.85, '#c9c5b9')
  t.slab(paint.kerb, grown(roof, -0.15), 4.3, 4.45)
  for (const p of line('32.6,-1763.2 35.2,-1763 37.8,-1762.8 40.2,-1762.6')) column(t, p, 0.16, 0, 4.4, '#d8d2c2')
  front(t, paint.tan, line('32.4,-1758.6')[0], line('40.9,-1757.5')[0], 0, 4.4)
  front(t, paint.tan, line('40.9,-1757.5')[0], line('32.4,-1758.6')[0], 0, 4.4, [{ z: 0.05, high: 2.2, wide: 1, at: [4.6], lights: 1, frame: '#b9b3a4' }])
}
/**
 * The small house by the river: tan brick under a skirt of russet metal round a flat roof, with ten round-headed vents in the
 * skirt, tall louvred arches toward the river, and a plain annex along its north side under one wide half-round window
 * (photograph of 2009 for the walls, aerial of 2023 for the roof, lidar for the heights).
 */
function riverHouse(t: Tools) {
  const { tan, russet } = paint
  const eaves = line('33.2,-1773.4 16.9,-1775.8 15,-1760 30.9,-1757.9')
  const ring = grown(eaves, -0.55)
  if (listing) return void wings.push({ ring, foot: 0, deck: 7.6 })
  const [north, east] = [new Side(t, ring[0], ring[1]), new Side(t, ring[3], ring[0])]
  // The river side: two tall arches of louvers, the northern one over a door, and a smaller window over the canopy.
  const arches: Hole[] = [{ m: 6.2, z: 1.2, wide: 2.1, high: 4.15, arch: 1.05, deep: 0.3 }, { m: 10.4, z: 3, wide: 2.1, high: 2.35, arch: 1.05, deep: 0.3 }, { m: 2.5, z: 5, wide: 1.4, high: 1.5, arch: 0.35, deep: 0.25 }]
  wall(t, tan, ring[3], ring[0], 0, 7.4, arches)
  for (const h of arches) {
    const [l, r] = [h.m - h.wide / 2, h.m + h.wide / 2]
    east.pane(paint.louver, l, r, h.z, h.z + h.high, -0.31)
    east.arch(paint.louver, l, r, h.z + h.high, h.arch!, -0.31)
    for (let z = h.z + 0.3; z < h.z + h.high; z += 0.42) east.pane(paint.slat, l, r, z, z + 0.08, -0.27)
  }
  east.pane('#5a5650', 9.6, 11.2, 0.05, 2.5, 0.03)
  for (const m of [4.4, 8.3, 12.2]) east.block('#efe9da', m - 0.14, m + 0.14, 4.55, 4.85, 0.24)
  // The north side: the half-round window that stands on the roof of the annex, and a cast medallion beside it.
  const lunette: Hole = { m: 6.1, z: 5.6, wide: 3.4, high: 0.02, arch: 1.15, deep: 0.25 }
  wall(t, tan, ring[0], ring[1], 0, 7.4, [lunette])
  north.arch(gray, 4.4, 7.8, 5.61, 1.15, -0.24, 10)
  for (const m of [5.25, 6.1, 6.95]) north.pane('#c9c8c0', m - 0.04, m + 0.04, 5.6, m === 6.1 ? 6.74 : 6.58, -0.22)
  north.block('#dcd8cc', 4.3, 7.9, 5.5, 5.62, 0.08)
  const medal = (k: number) => north.at(10.6 + 0.45 * Math.cos((k * Math.PI) / 6), 6.4 + 0.45 * Math.sin((k * Math.PI) / 6), 0.05)
  for (let k = 0; k < 12; k++) t.quad(paint.cast, north.at(10.6, 6.4, 0.05), medal(k), medal(k + 1))
  front(t, tan, ring[1], ring[2], 0, 7.4)
  front(t, tan, ring[2], ring[3], 0, 7.4)
  // The skirt and the flat roof.
  const crest = grown(eaves, -2.45)
  hoop(t, shaded(tan, -0.2), ring, 7.38, eaves, 7.38)
  hoop(t, '#d6cfbd', eaves, 7.38, eaves, 7.62)
  hoop(t, russet, eaves, 7.62, crest, 9)
  hoop(t, shaded(russet, -0.25), crest, 9, crest, 9.14)
  level(t, paint.pale, crest, 9.12)
  for (const [i, places] of [[0, [3.4, 8, 12.6]], [1, [5.4, 10]], [2, [3.6, 8, 12.4]], [3, [5.2, 10.4]]] as const) {
    const s = new Side(t, eaves[i], eaves[(i + 1) % 4])
    for (const m of places) {
      // A half round of metal that runs back into the slope, with slats in its face.
      const [n, r, z, face] = [6, 0.55, 7.98, -0.62]
      const on = (k: number, d: number) => s.at(m - r * Math.cos((k * Math.PI) / n), z + 0.95 * Math.sin((k * Math.PI) / n) * (r / 0.55), d)
      for (let k = 0; k < n; k++) {
        t.quad(shaded(russet, 0.08), on(k, face), on(k + 1, face), on(k + 1, -1.95), on(k, -1.95))
        t.quad(paint.louver, s.at(m, z, face - 0.03), on(k, face - 0.03), on(k + 1, face - 0.03))
      }
      s.pane(shaded(russet, 0.08), m - r, m + r, z - 0.16, z, face)
    }
  }
  exhaust(t, [24.6, 1762.4], 0.55, 9.12, 10)
  stack(t, [22, 1766.8], 0.2, 9.12, 10.4, paint.steel)
  stack(t, [25, 1766.6], 0.2, 9.12, 10.4, paint.steel)
  stack(t, [20.4, 1770.6], 0.3, 9.12, 12.6, '#c6c8c2')
  // The annex along its north side, plain brick with a dark edge, and the low white roofs between the house and the smokestack.
  mass(t, { ring: '12.8,-1781.6 34.2,-1778.9 33.6,-1774.2 12.2,-1776.6', deck: 5.35, top: 5.6, wall: tan, roof: paint.worn, cope: '#4f4b46', sides: { 2: null } })
  mass(t, { ring: '12.4,-1776.6 17.2,-1776 16,-1767 10.4,-1766.6', deck: 6.3, top: 6.55, wall: tan, roof: paint.pale, sides: { 0: null, 1: null } })
  mass(t, { ring: '6,-1780.8 12.6,-1780.2 12.4,-1776.6 6.4,-1777.2', deck: 4, top: 4.2, wall: paint.white, roof: paint.pale, sides: { 1: null } })
  for (const z of [1.4, 5.35]) joint(new Side(t, line('34.2,-1778.9')[0], line('12.8,-1781.6')[0]), z, 0, 21, '#7e6650')
  t.rod('#8f8a80', [30.4, 1779.55, 0], [30.4, 1779.55, 5.4], 0.08, 0.08, 6)
}
/** The five-sided block of red-brown brick by the entrance: ribbon windows between pale fins, a tall glazed floor at the top, a dark metal mansard. */
function brickBlock(model: Model, id: number) {
  const t = group(model, 'East block • ' + id, id)
  const { red, fin } = paint
  const ring = line('49.1,-1732.8 -2.8,-1734.5 -2.8,-1720.3 20.7,-1695.9 23.6,-1695.6 49.1,-1719.7')
  // The heights of the sills, 3.65 m apart (lidar), and under them the brick, two metres of it.
  const steps = [7.2, 10.85, 14.5, 18.15, 21.8]
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    const s = new Side(t, a, b)
    if (s.long < 5) return front(t, red, a, b, 0, 32)
    const n = Math.max(2, Math.round(s.long / 7.35)),
      w = s.long / n
    // The window bands lie back between the bands of brick, and the pale fins cross them.
    const band = (z0: number, z1: number) => s.block(red, 0, s.long, z0, z1, 0)
    for (const [z0, z1, d] of [[0, 4.6, -3], ...steps.map((z) => [z, z + 1.55, -0.45]), [25.5, 30.2, -0.45]]) {
      const [p, q] = [z0 ? 0 : 0.6, z0 ? s.long : s.long - 0.6]
      t.quad(shaded(red, -0.1), s.at(0, z0), s.at(s.long, z0), s.at(q, z0, d), s.at(p, z0, d))
      t.quad(shaded(red, -0.25), s.at(0, z1), s.at(s.long, z1), s.at(q, z1, d), s.at(p, z1, d))
      s.pane('#3f4446', p, q, z0, z1, d)
      const k = z0 === 25.5 ? 6 : z0 ? 5 : 2
      for (let j = 0; j < n; j++)
        for (let c = 0; c < k; c++) {
          const [l, r] = [w * j + 0.3 + ((w - 0.6) * c) / k, w * j + 0.3 + ((w - 0.6) * (c + 1)) / k]
          if (z0 === 25.5) for (const [e, f] of [[25.55, 26.6], [26.7, 28.8], [28.9, 30.15]]) s.pane(gray, l + 0.04, r - 0.04, e, f, d + 0.02)
          else if (z0 || (l > p && r < q)) s.pane(gray, l + 0.04, r - 0.04, z0 + 0.06, z1 - 0.06, d + 0.02)
        }
    }
    let foot = 4.6
    for (const z of steps) {
      band(foot, z)
      foot = z + 1.55
    }
    band(foot, 25.5)
    band(30.2, 32)
    for (let j = 0; j <= n; j++) {
      const m = Math.min(s.long - 0.26, Math.max(0.26, w * j))
      for (const z of steps) s.block(fin, m - 0.26, m + 0.26, z - 0.15, z + 1.7, 0.16, -0.45)
      s.block(fin, m - 0.26, m + 0.26, 25.35, 30.35, 0.16, -0.45)
      s.block(fin, m - 0.35, m + 0.35, 0, 4.7, 0, -0.7)
    }
  })
  // The west side has a stair behind glass near its corner.
  const west = new Side(t, ring[2], ring[3])
  west.block('#565b5c', 4.6, 11, 10, 30, 0.12)
  for (let z = 10.2; z < 29.4; z += 1.2) for (let k = 0; k < 4; k++) west.pane(gray, 4.7 + k * 1.58, 6.2 + k * 1.58, z, z + 1.1, 0.14)
  // The mansard leans in from the brick to the coping, ribbed, and stands free of the roof behind it on braces.
  const lip = grown(ring, 0.04),
    crest = grown(ring, -1.15)
  hoop(t, red, ring, 31.98, lip, 32)
  hoop(t, paint.mansard, lip, 32, crest, 35.4)
  hoop(t, paint.steel, crest, 35.4, grown(ring, -1.35), 35.4)
  hoop(t, '#8b867b', grown(ring, -1.35), 35.4, grown(ring, -1.35), 32.1)
  level(t, paint.pale, grown(ring, -0.6), 32.1)
  mass(t, { ring: '30,-1722.4 28.8,-1723.4 17,-1723.7 15.9,-1722.6 15.8,-1717.4 17.8,-1714.9 27.4,-1714.5 30,-1717', foot: 32.1, deck: 36.1, top: 36.45, wall: red, roof: paint.pale, rows: [{ z: 33, high: 1.8, wide: 2.2, pace: 5, made: 'louver' }] })
  for (let i = 0; i < ring.length; i++) {
    const s = new Side(t, grown(ring, -1.35)[i], grown(ring, -1.35)[(i + 1) % ring.length])
    for (let m = 1.5; m < s.long - 1; m += 2.6) t.quad('#a99b72', s.at(m, 35), s.at(m + 0.14, 35), s.at(m + 0.14, 32.15, -2), s.at(m, 32.15, -2))
  }
  packaged(t, line('14.4,-1722.4 10.8,-1722.4 10.8,-1719.4 14.4,-1719.4'), 32.1, 33.9)
  packaged(t, line('24.2,-1711 21.2,-1711 21.2,-1708.6 24.2,-1708.6'), 32.1, 33.6)
}

// ---------------------------------------------------------------------------------------------
// The buildings of the campus that have an outline of their own.

/**
 * The curved entrance walk by the brick block: a roof of brown metal with raised seams, pitched to both sides of a ridge that
 * bends round the turning circle to the garage, two small gables across it, and a white canopy along its foot. The hall it
 * starts from has the same roof round a sunken white deck with a skylight. Heights from the lidar, all else from the aerial.
 */
function entrance(model: Model, id: number) {
  const t = group(model, 'Entrance walk • ' + id, id)
  // The oval bed in the circle before it: a curb with a yellow line on it and dark mulch (aerial).
  const oval = Array.from({ length: 24 }, (_, i): XY => {
    const [u, w] = [6.3 * Math.cos((i * Math.PI) / 12), 5.1 * Math.sin((i * Math.PI) / 12)]
    return [-16.2 + u * 0.978 + w * 0.208, 1697.6 + w * 0.978 - u * 0.208]
  })
  hoop(t, '#d2b04c', oval, 0, oval, 0.3)
  hoop(t, '#d2b04c', oval, 0.3, grown(oval, -0.16), 0.3)
  level(t, '#574c40', grown(oval, -0.16), 0.29)
  // The hall it starts from, against the brick block.
  const hall = line('-3.2,-1734.4 -16.4,-1734.8 -16.4,-1720.6 -3.2,-1720.6')
  hall.forEach((a, i) => i !== 3 && front(t, paint.precast, a, hall[(i + 1) % 4], 0, 10.2, [{ z: 0.4, high: 3.2, wide: 2.6, pace: 3.4, lights: 2 }, { z: 5, high: 4, wide: 2.6, pace: 3.4, lights: 2, bars: [0.5] }]))
  const [low, crest] = [10.35, 12.05]
  const [metal, seam, edge] = [paint.bronze, shaded(paint.bronze, -0.3), shaded(paint.bronze, -0.38)]
  /** One slope from its eave up to its ridge, with a seam every 0.55 m that runs down it. */
  const slope = (a: V, b: V, c: V, d: V, ribbed = true) => {
    t.quad(metal, a, b, c, d)
    const mix = (p: V, q: V, k: number): V => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]
    const n = Math.max(1, Math.round(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - d[0], c[1] - d[1])) / 0.55))
    if (ribbed) for (let k = 0; k < n; k++) strip(t, seam, mix(a, b, (k + 0.5) / n), mix(d, c, (k + 0.5) / n), 0.09)
  }
  const up = (s: string, z: number) => line(s).map((p): V => [...p, z])
  // Its roof: two hips out to the street side and the lane, and gentler slopes from their ridge in to the white deck.
  const [ne, nw, sw] = up('-3,-1735 -16.4,-1735 -16.4,-1722', low)
  const [r1, r2, r3] = up('-6,-1731.5 -14.2,-1731.5 -14.2,-1722', 11.65)
  const [d1, d2, d3, d4] = up('-6.2,-1728.4 -12.3,-1728.4 -12.3,-1722 -6.2,-1722', 10.95)
  slope(ne, nw, r2, r1), slope(nw, sw, r3, r2)
  slope(d2, d1, r1, r2), slope(d3, d2, r2, r3)
  t.quad(metal, sw, [d3[0], d3[1], low], d3, r3)
  for (const [p, q] of [[ne, nw], [nw, sw]]) t.quad(edge, [p[0], p[1], 9.95], [q[0], q[1], 9.95], q, p)
  for (const [p, q] of [[r1, r2], [r2, r3], [nw, r2], [ne, r1]]) strip(t, edge, p, q, 0.2, 0.05)
  const white = '#e2dfd5'
  const deck = [d1, d2, d3, d4].map(([x, y]): XY => [x, y])
  hoop(t, white, deck, 10.4, deck, 10.95)
  hoop(t, white, deck, 10.95, grown(deck, -0.25), 10.95)
  hoop(t, shaded(white, -0.1), grown(deck, -0.25), 10.95, grown(deck, -0.25), 9.5)
  level(t, white, grown(deck, -0.25), 9.5)
  const light = line('-8.9,-1726.6 -11.1,-1726.6 -11.1,-1724.4 -8.9,-1724.4')
  t.slab(paint.steel, light, 9.5, 10)
  level(t, '#4d555a', grown(light, -0.12), 10.02)
  for (const [p, q] of [[0, 2], [1, 3]]) strip(t, white, [...light[p], 10.02], [...light[q], 10.02], 0.1)
  const spine = line('-16.4,-1718.4 -12.8,-1718.4 -9.4,-1717.9 -6,-1716.6 -3,-1714.6 -0.4,-1712 2.2,-1708.8 4.2,-1705.4 5.5,-1701.8 5.9,-1698.2 5.7,-1694.4 4.8,-1690.6 3.2,-1687.3 0.8,-1684.4')
  const [far, near] = [grown(spine, 3.6, true), grown(spine, -3.6, true)]
  // The pale gutter between the hall, the walk and the wall of the brick block.
  level(t, paint.pale, line('-3,-1735 -6,-1731.5 -6.2,-1728.4 -6.2,-1722 -4.6,-1720 -1,-1717.4 1.8,-1714.6 -3,-1720.6'), 10.3)
  for (let i = 0; i + 1 < spine.length; i++) {
    const [a, b]: V[] = [[...spine[i], crest], [...spine[i + 1], crest]]
    slope([...far[i], low], [...far[i + 1], low], b, a, i > 0)
    slope([...near[i + 1], low], [...near[i], low], a, b, i > 0)
    strip(t, edge, a, b, 0.24, 0.05)
    t.quad(paint.soffit, [...far[i], 9.9], [...far[i + 1], 9.9], [...near[i + 1], 9.9], [...near[i], 9.9])
  }
  for (const line of [far, near]) hoop(t, edge, line, 9.9, line, low, true)
  // Its west end is a gable too, and the last bay ends in one at the garage.
  t.quad(paint.precast, [...near[0], low], [...far[0], low], [...spine[0], crest])
  // The two gables across it: each side runs from the ridge out over the eave, with a wall of plaster in the end.
  for (const [k, share] of [[5, 0.3], [9, 0]] as const) {
    const s = between(spine[k], spine[k + 1], share)
    const [p, q] = share ? [spine[k], spine[k + 1]] : [spine[k - 1], spine[k + 1]]
    const long = Math.hypot(q[0] - p[0], q[1] - p[1])
    const [ux, uy] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long]
    for (const way of [1, -1]) {
      const at = (out: number, along: number, z: number): V => [s[0] + uy * out * way + ux * along, s[1] - ux * out * way + uy * along, z]
      const [top, tip, l, r] = [at(0, 0, crest + 0.02), at(3.85, 0, crest - 0.3), at(3.8, -2, low + 0.05), at(3.8, 2, low + 0.05)]
      t.quad(shaded(metal, 0.06), top, tip, l), t.quad(shaded(metal, 0.06), top, r, tip)
      strip(t, edge, top, tip, 0.2, 0.05)
      t.quad(paint.precast, at(3.75, -2, low - 0.4), at(3.75, 2, low - 0.4), at(3.75, 2, low), at(3.75, -2, low))
      t.quad(paint.precast, at(3.75, -1.95, low), at(3.75, 1.95, low), at(3.75, 0, crest - 0.36))
    }
  }
  // Under it the way runs between columns, glazed along its first half (the lidar has walls to z -1705 and nothing south of it).
  const [wallOut, wallIn] = [grown(spine, 2.6, true), grown(spine, -2.6, true)]
  for (let i = 0; i + 1 < spine.length; i++) {
    for (const [p, q] of [[wallIn[i + 1], wallIn[i]], [wallOut[i], wallOut[i + 1]]] as const) {
      const long = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (i < 8 && (p !== wallIn[1] || i)) front(t, paint.precast, p, q, 0, 9.9, [{ z: 0.3, high: 3.4, wide: long - 0.7, at: [long / 2], lights: 2 }, { z: 6.4, high: 3, wide: long - 0.7, at: [long / 2], lights: 2 }])
      column(t, q, 0.6, 0, 9.9, paint.precast)
    }
  }
  // The white canopy hangs off its eave on the side of the circle, five metres deep, on a row of posts.
  const [along, out] = [line('-16.3,-1715.1 -11.2,-1715 -6.3,-1712.9 -2,-1709.6 0.8,-1705.3 2.4,-1699.2'), line('-15.8,-1710.3 -11.3,-1710 -8,-1708.5 -5,-1705.5 -3,-1702 -2.4,-1698.8')]
  t.slab('#eceae2', [...out, ...[...along].reverse()], 5.45, 6.1, '#f3f1e9')
  for (const [i, p] of out.entries()) t.rod(paint.pier, [...between(p, along[i], 0.1), 0], [...between(p, along[i], 0.1), 5.5], 0.2, 0.2, 8)
}

/**
 * Square shades along the promenade: the lidar of 2025 has six, each 3 m to a side and 2.8 m high, a little lower in the middle
 * than at the rim, and the aerial of winter 2022/23 has the two bare arms of each from corner to corner. The mast in the
 * middle and the pale cloth are estimated.
 */
function shades(t: Tools) {
  for (const [x, z, turn] of [[46.9, -1782.2, 24], [54.25, -1765.35, 20], [59.3, -1749, 20], [67.9, -1734.6, 20], [70.5, -1729.35, 20], [70.7, -1724.45, 24]]) {
    const corner = (k: number): V => [x + 2.12 * Math.cos(((turn + 45 + k * 90) * PI) / 180), -z - 2.12 * Math.sin(((turn + 45 + k * 90) * PI) / 180), 2.9]
    for (let k = 0; k < 4; k++) t.quad(k % 2 ? '#e9e5da' : '#e2ded2', corner(k + 1), corner(k), [x, -z, 2.76])
    t.rod(paint.steel, [x, -z, 0], [x, -z, 2.76], 0.05, 0.05, 6)
  }
}
/** The plant on the shore: the yellow block with its cooling yard, as the photograph of 2009 has it, and the taller part built north of it since. */
function plant(model: Model, id: number) {
  seawall(group(model, 'Seawall • ' + id, id, wallSeen), eastShore)
  shades(group(model, 'Shades on the promenade • ' + id, id))
  const t = group(model, 'Central plant • ' + id, id)
  // Between the road and the promenade runs a low guard rail, pale yellow in the aerial. The lidar of 2025 has it just under a
  // meter high and 22 m long; its three lengths and its posts are the ordinary make.
  for (const [a, b] of ['11,-1857.2 13.8,-1851.4', '14.2,-1850.5 17.3,-1844', '17.7,-1843.1 20.6,-1837.1'].map((p) => line(p))) {
    const guard = new Side(t, a, b)
    for (const z of [0.42, 0.82]) guard.block('#d6c78f', 0, guard.long, z, z + 0.13, 0.05, -0.05), guard.pane('#d6c78f', 0, guard.long, z, z + 0.13, -0.05)
    for (let k = 0; k <= 3; k++) post(guard, 0.1 + ((guard.long - 0.2) * k) / 3, 0, 0.1, 0.1, 0, 0.95, '#c9ba84')
  }
  const { plant: yellow, band, wine } = paint
  const louver = (z: number, high: number, at: number[], w: number): Row => ({ z, high, wide: w, at, made: 'louver', deep: 0.3 })
  const stripes = (s: Side, tones: number[], proud = 0.1) => tones.forEach((z) => s.block(band, 0, s.long, z, z + 1, proud))
  const P = { ne: '15.1,-1827.3', nw: '-3.9,-1817.9', sw: '13.6,-1783.2', s: '18.1,-1782.1', se: '33.8,-1789.2' }
  const at = (s: string) => line(s)[0]
  // The shore side: 24 m of the low part, its south end painted wine red, then the part that stands a floor higher.
  const shore = new Side(t, at(P.se), at(P.ne))
  const step = shore.long - 12.7
  const flat = (m: number): XY => shore.at(m, 0).slice(0, 2) as XY
  front(t, wine, flat(0), flat(8.8), 3.6, 18.3, [louver(14.9, 2.2, [5.4], 5.6), louver(10.1, 4.2, [5.4], 5.6), { z: 4.2, high: 3.4, wide: 3.2, at: [2.6], made: 'open' }, { z: 7.9, high: 0.9, wide: 0.9, at: [6.2], made: 'louver' }])
  front(t, yellow, flat(8.8), flat(step), 3.6, 18.3, [louver(14.9, 2.2, [3, 8], 4), louver(10.1, 4.2, [3, 8], 4), louver(14.9, 2.2, [15], 6.4), louver(10.1, 4.2, [15], 6.4)])
  front(t, yellow, flat(step), at(P.ne), 0, 24.1, [louver(19.6, 3.5, [2.6], 3.4), louver(19.6, 3.5, [8.6], 6)])
  stripes(shore, [2.7, 8.8, 14.6, 17.3])
  const high = new Side(t, flat(step), at(P.ne))
  stripes(high, [23.1])
  // The open ground floor under the low part, where the generators stand, and the red curb at its foot.
  for (let m = 1; m < 19; m += 3.6) post(shore, m, -0.4, 0.8, 0.8, 0, 2.8, band)
  alcove(shore, 0.4, 19, 0.02, 2.8, 5, { wall: '#4d4a44', floor: paint.concrete })
  front(t, yellow, flat(19), flat(step), 0, 3.6)
  for (const m of [11.4, 15.2]) post(shore, m, -2, 2.9, 1.6, 0.1, 2.1, '#e6e2d6')
  shore.block('#b5483a', 0, shore.long, 0, 0.18, 0.35)
  for (const m of [12.2, 20.4]) for (const [p, r] of [[0.7, 0.62], [1, 0.46]]) t.rod(p > 0.8 ? '#8f9490' : paint.steel, shore.at(m, 5.6, 0), shore.at(m, 5.6, p), r, r, 10)
  // The end toward the north, seen from the bay before the new part went up, and the blind sides.
  const end = front(t, yellow, at(P.ne), at(P.nw), 0, 24.1, [louver(19.6, 3.5, [3, 7.4, 11.8], 3), louver(10.4, 3.3, [4.4, 8.8], 3.4), { z: 4, high: 3.6, wide: 1.5, at: [4.4], made: 'open' }])
  stripes(end, [2.7, 8.8, 14.6, 17.3, 23.1])
  const long = new Side(t, at(P.nw), at(P.sw))
  const cut = 12.5
  const back = (m: number): XY => long.at(m, 0).slice(0, 2) as XY
  front(t, yellow, at(P.nw), back(cut), 0, 24.1, [{ z: 0.1, high: 3, wide: 3, at: [4, 10], made: 'louver' }])
  front(t, yellow, back(cut), at(P.sw), 0, 18, [{ z: 0.1, high: 3, wide: 3, at: [5, 12, 19], made: 'louver' }])
  front(t, yellow, at(P.sw), at(P.s), 0, 18)
  front(t, yellow, at(P.s), at(P.se), 0, 18, [{ z: 0.1, high: 3, wide: 3.4, at: [6], made: 'louver' }])
  // The walls of the yard end in a broad cap of concrete, and their inner sides go down to its floor.
  const yard = [back(cut), at(P.sw), at(P.s), at(P.se), flat(step)]
  const wallTop = grown(yard, -1, true)
  hoop(t, paint.kerb, yard, 18.3, wallTop, 18.3, true)
  hoop(t, shaded(yellow, -0.15), wallTop, 18.3, wallTop, 10, true)
  front(t, yellow, flat(step), back(cut), 10, 24.1, [{ z: 10.1, high: 2.6, wide: 2.4, at: [6, 13], made: 'louver' }])
  const upper = [at(P.ne), at(P.nw), back(cut), flat(step)]
  level(t, paint.pale, upper, 23.9)
  parapet(t, upper, 23.9, 24.15, band, yellow, 0.35, false)
  level(t, paint.concrete, [flat(step), back(cut), at(P.sw), at(P.s), at(P.se)], 10)
  coolingYard(t)
  northPlant(t)
}
/** Places round a point, for whatever is round from above. */
const circle = ([x, y]: XY, r: number, n = 16): XY[] => Array.from({ length: n }, (_, i): XY => [x + r * Math.cos((i * 2 * Math.PI) / n), y + r * Math.sin((i * 2 * Math.PI) / n)])
/** A fan that looks up: its stack from the deck it stands on, open at the top, the blades down in it, and a guard of two bars across. */
function fan(t: Tools, c: XY, r: number, deck: number, top: number, o: { stack: string; blade: string; blades: number; sides?: number; guard?: string }) {
  const n = o.sides ?? 16
  const [out, lip, low] = [circle(c, r, n), circle(c, r * 0.9, n), deck + (top - deck) * 0.25]
  hoop(t, shaded(o.stack, -0.1), out, deck, out, top)
  hoop(t, o.stack, out, top, lip, top)
  hoop(t, shaded(o.stack, -0.35), [...lip].reverse(), low - 0.1, [...lip].reverse(), top)
  level(t, paint.room, lip, low - 0.1)
  for (let k = 0; k < o.blades; k++) {
    const a = ((k + 0.3) * 2 * Math.PI) / o.blades
    const p = (d: number, w: number, z: number): V => [c[0] + d * Math.cos(a) - w * Math.sin(a), c[1] + d * Math.sin(a) + w * Math.cos(a), z]
    t.quad(o.blade, p(r * 0.12, -r * 0.07, low), p(r * 0.86, -r * 0.17, low), p(r * 0.86, r * 0.14, low + 0.1), p(r * 0.12, r * 0.07, low + 0.06))
  }
  level(t, shaded(o.blade, 0.1), circle(c, r * 0.17, 8), low + 0.12)
  if (o.guard) for (const a of [0.72, 0.72 + Math.PI / 2]) {
    const [dx, dy, w] = [Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.025]
    t.quad(o.guard, [c[0] - dx + dy * w / r, c[1] - dy - dx * w / r, top - 0.05], [c[0] + dx + dy * w / r, c[1] + dy - dx * w / r, top - 0.05], [c[0] + dx - dy * w / r, c[1] + dy + dx * w / r, top - 0.05], [c[0] - dx - dy * w / r, c[1] - dy + dx * w / r, top - 0.05])
  }
}
/**
 * The cooling yard: seven fans in one straight line, five on one long casing of steel and two on another, with a beam of
 * concrete across the yard between them. Places and heights are those of the lidar of 2025; the aerial of 2023 has one fan
 * fewer, for the first casing ended short of the north wall then. Its colors, the pipes and the braces come from the aerial.
 */
function coolingYard(t: Tools) {
  const [skin, lid] = ['#a3a398', '#c4c2b6']
  for (const ring of [line('8.7,-1809.3 16.8,-1792.75 22.85,-1795.55 14.75,-1812.2'), line('17.5,-1791.1 20.85,-1784.6 26.8,-1787.4 23.75,-1794')]) {
    hoop(t, paint.slat, ring, 11.4, ring, 15.6)
    hoop(t, skin, ring, 15.6, ring, 20.15)
    level(t, lid, ring, 20.15)
    // The slats at its foot where the air goes in, the seams of its panels, and the legs it stands on.
    for (const [i, a] of ring.entries()) {
      const s = new Side(t, a, ring[(i + 1) % 4])
      for (const z of [12.4, 13.4, 14.4]) s.pane('#7e8480', 0, s.long, z, z + 0.16, 0.02)
      const n = Math.max(2, Math.round(s.long / 3.7))
      for (let k = 1; k < n; k++) s.pane(shaded(skin, -0.3), (s.long * k) / n - 0.05, (s.long * k) / n + 0.05, 11.4, 20.15, 0.03)
      for (const m of [0.3, s.long - 0.3]) post(s, m, -0.3, 0.3, 0.3, 10, 11.4, paint.steel)
    }
    const [w, e] = [new Side(t, ring[0], ring[1]), new Side(t, ring[3], ring[2])]
    const n = Math.round(w.long / 3.66)
    for (let k = 1; k < n; k++) t.line(shaded(lid, -0.3), ...(w.at((w.long * k) / n, 0).slice(0, 2) as XY), ...(e.at((e.long * k) / n, 0).slice(0, 2) as XY), 0.1, 20.17)
  }
  for (const p of line('12.45,-1809.05 14.1,-1805.75 15.72,-1802.4 17.33,-1799.1 18.95,-1795.8 21.34,-1790.9 22.97,-1787.55')) fan(t, p, 1.82, 20.15, 21.65, { stack: '#d3cdba', blade: '#a9aba5', blades: 7, guard: '#d9d6ca' })
  // Gratings to walk on along both sides of the casings, halfway up.
  for (const [a, b] of [['8.1,-1808.4', '16,-1792.3'], ['15.4,-1812.6', '23.4,-1796.4']] as const) {
    const s = new Side(t, line(a)[0], line(b)[0])
    t.quad('#8d918b', s.at(0, 14.4, 0.45), s.at(s.long, 14.4, 0.45), s.at(s.long, 14.4, -0.45), s.at(0, 14.4, -0.45))
    for (let k = 0; k <= 4; k++) t.rod('#7e8480', s.at((s.long * k) / 4, 10, 0), s.at((s.long * k) / 4, 14.4, 0), 0.08, 0.08, 4)
  }
  // The beams of concrete that brace the walls: one across between the casings, one on each side of the shorter one, and two ties of steel.
  const beam = (a: string, b: string, wide: number, z0: number, z1: number, color: string) => {
    const s = new Side(t, line(a)[0], line(b)[0])
    const at = (m: number, out: number) => s.at(m, 0, out).slice(0, 2) as XY
    t.slab(shaded(color, -0.12), [at(0, wide / 2), at(s.long, wide / 2), at(s.long, -wide / 2), at(0, -wide / 2)], z0, z1, color)
  }
  beam('10.9,-1788.5', '29.3,-1797.3', 0.95, 17.4, 18.28, '#c9c1ac')
  beam('16.5,-1791', '19.9,-1783.4', 0.6, 17.5, 18.25, '#c9c1ac')
  beam('24.5,-1794.6', '28,-1787.4', 0.6, 17.5, 18.25, '#c9c1ac')
  beam('26.4,-1802', '24.3,-1795.4', 0.25, 17.95, 18.2, '#c9c1ac')
  beam('8.7,-1794', '16.3,-1791.4', 0.25, 17.95, 18.2, '#c9c1ac')
  // Pipes in pale green run along both sides and turn in to the casings.
  const green = '#8fae9f'
  for (const [pts, way] of [['7.7,-1804.7 13.7,-1792.4 16.6,-1786.6', 1], ['19,-1812.8 22,-1806.6 25.4,-1799.6 28.6,-1792.9', -1]] as const) {
    const run = line(pts)
    for (let i = 0; i + 1 < run.length; i++) {
      const s = new Side(t, run[i], run[i + 1])
      t.rod(green, s.at(0, 11.6), s.at(s.long, 11.6), 0.3, 0.3, 8)
      for (const m of [s.long * 0.2, s.long * 0.7]) {
        t.rod(green, s.at(m, 11.6), s.at(m, 11.6, -way * 2.6), 0.22, 0.22, 7)
        t.rod(green, s.at(m, 10), s.at(m, 11.6), 0.2, 0.2, 6)
      }
      t.rod(green, s.at(0.3, 10.7, way * 0.9), s.at(s.long - 0.3, 10.7, way * 0.9), 0.17, 0.17, 6)
    }
  }
}
/**
 * The north part of the plant, built since 2009 and in no photograph: its walls are drawn in the paint of the part beside it,
 * and the joints of the panels are estimated. Its outline and all that stands on its roof are where the lidar of 2025 has them.
 */
function northPlant(t: Tools) {
  const { plant: yellow, band } = paint
  const ring = line('1.6,-1856.8 -7.1,-1860.9 -17.5,-1855.8 -19,-1858.9 -22.7,-1857.1 -14.3,-1839.6 -12.2,-1840.7 -5.1,-1825.3 12.6,-1833.9')
  const n = ring.length
  const [deck, rim] = [32.3, 32.95]
  const openings: Row[][] = [
    // The corner toward the drive is open for the first eight meters, on columns.
    [{ z: 9.2, high: 2.8, wide: 2.2, at: [5], made: 'louver' }], [], [], [],
    [{ z: 0.1, high: 3.4, wide: 3.4, at: [6, 13], made: 'louver' }], [], [], [],
    [{ z: 26, high: 2.2, wide: 4.6, pace: 5.1, made: 'louver' }, { z: 28.6, high: 1.8, wide: 4.6, pace: 5.1, made: 'louver' }, { z: 30.7, high: 1, wide: 4.6, pace: 5.1, made: 'louver' }],
  ]
  ring.forEach((a, i) => {
    const foot = i < 2 ? 8.2 : 0
    const s = front(t, yellow, a, ring[(i + 1) % n], foot, rim, openings[i])
    for (const z of [7.6, 24.6]) s.block(band, 0, s.long, z, z + 0.9, 0.12)
    s.block(band, -0.05, s.long + 0.05, rim - 1, rim, 0.14)
    // No picture shows these walls. The panels between the bands take the size of those of the south part, which the photograph of 2009 shows: an estimate.
    for (const z of [12, 16.2, 20.4]) joint(s, z, 0, s.long, shaded(yellow, -0.22), 0.07)
    const bays = Math.max(1, Math.round(s.long / 5.4))
    for (let k = 1; k < bays; k++) s.pane(shaded(yellow, -0.22), (s.long * k) / bays - 0.035, (s.long * k) / bays + 0.035, i < 2 ? 8.5 : 0, 24.6, 0.012)
  })
  // The open corner: its columns, the wall set back behind them, and the ceiling between.
  for (const p of line('0.7,-1856 -6.8,-1859.7 -11.8,-1857.3 -16.4,-1855')) column(t, p, 1, 0, 8.2, yellow)
  const deep = [[4.35, 1851.1], grown(ring, -4)[1], [-15.74, 1852.2], ring[2]] as XY[]
  for (let i = 0; i < 3; i++) front(t, yellow, deep[i], deep[i + 1], 0, 8.2, i < 2 ? [{ z: 0.1, high: 4.4, wide: 3.8, pace: 5.4, made: 'louver' }] : [])
  t.quad(paint.soffit, [...ring[0], 8.2], [...ring[1], 8.2], [...deep[1], 8.2], [...deep[0], 8.2])
  t.quad(paint.soffit, [...ring[1], 8.2], [...ring[2], 8.2], [...deep[2], 8.2], [...deep[1], 8.2])
  // The roof is a deck round a deep pit, open to the sky, where the coolers stand.
  const pit = line('0.9,-1855.1 -1.9,-1854.2 -0.9,-1851.9 -13.1,-1846.2 -11,-1841.3 -10.9,-1841.2 -4.4,-1829.5 -6,-1828.7 -5,-1826.8 11.1,-1834.3')
  level(t, paint.pale, ring, deck, [[...pit].reverse()])
  const inner = grown(ring, -0.8)
  hoop(t, paint.kerb, ring, rim, inner, rim)
  hoop(t, shaded(paint.kerb, -0.12), inner, rim, inner, deck)
  hoop(t, shaded(paint.kerb, -0.12), [...pit].reverse(), 26.5, [...pit].reverse(), deck)
  level(t, '#c6c3b7', pit, 26.5)
  // The head of the stairs in the corner, and the curb round the lower corner beside it.
  mass(t, { ring: '-17.6,-1855.9 -19,-1858.8 -22.5,-1857.1 -21,-1854', foot: deck, deck: 33.1, top: 33.25, wall: yellow, roof: paint.pale })
  const curb = line('-17.3,-1847.7 -14.4,-1848.8 -11.1,-1841.4')
  hoop(t, shaded(paint.kerb, -0.1), curb, deck, curb, rim, true)
  hoop(t, paint.kerb, curb, rim, grown(curb, -0.4, true), rim, true)
  hoop(t, shaded(paint.kerb, -0.1), grown(curb, -0.4, true), rim, grown(curb, -0.4, true), deck, true)
  // Four rows of four fans on casings the color of rust, over a platform of grating.
  t.slab('#6f716a', line('-8.4,-1846.7 -0.5,-1830.6 7.2,-1834.3 -0.3,-1850.1'), 27.7, 28, '#8b8c82')
  const [u, v]: XY[] = [[0.9, 0.436], [-0.436, 0.9]]
  for (const [x, z] of [[-3.9, -1846.9], [-2.1, -1842.4], [-0.1, -1838], [2.1, -1833.5]]) {
    const q = (a: number, b: number): XY => [x + u[0] * a + v[0] * b, -z + u[1] * a + v[1] * b]
    const box = (a: number, b: number) => [q(-a, -b), q(a, -b), q(a, b), q(-a, b)]
    hoop(t, '#8f7052', box(3.2, 1.15), 28.1, box(3.2, 1.15), 29.5)
    level(t, '#a88663', box(3.2, 1.15), 29.5)
    for (let k = 0; k < 4; k++) fan(t, q(-2.2 + k * 1.5, 0), 0.7, 29.5, 29.9, { stack: '#dedcd2', blade: '#a7aaa8', blades: 5, sides: 10 })
    t.slab(paint.steel, [q(-3.9, -0.7), q(-3.3, -0.7), q(-3.3, 0.7), q(-3.9, 0.7)], 28, 29.2)
  }
  // The intakes along the wall on the shore: eight dark boxes behind it, each under a frame of pale bars like a ladder.
  {
    const [a, b] = line('-0.05,-1853.6 9.35,-1834.2')
    const s = new Side(t, a, b)
    const each = s.long / 8
    for (let k = 0; k < 8; k++) {
      const [l, r] = [k * each + 0.12, (k + 1) * each - 0.12]
      const box = [s.at(l, 0, 1.15), s.at(r, 0, 1.15), s.at(r, 0, -1.15), s.at(l, 0, -1.15)].map((p) => p.slice(0, 2) as XY)
      t.slab('#7b7d78', box, 26.5, 31.6, paint.louver)
      for (const w of [-1.05, 1.05]) t.quad('#d9d7cc', s.at(l, 31.9, w + 0.1), s.at(r, 31.9, w + 0.1), s.at(r, 31.9, w - 0.1), s.at(l, 31.9, w - 0.1))
      for (let i = 0; i < 5; i++) {
        const m = l + 0.07 + ((r - l - 0.14) * i) / 4
        t.quad('#d9d7cc', s.at(m - 0.07, 31.9, 1.05), s.at(m + 0.07, 31.9, 1.05), s.at(m + 0.07, 31.9, -1.05), s.at(m - 0.07, 31.9, -1.05))
      }
    }
  }
  // Seven exhausts in a row on a strip of deck along the southwest edge: three thin ones and four broad ones with a cone on top (lidar, aerial).
  t.slab('#a5a498', line('-12,-1840.5 -6,-1828.7 -4.4,-1829.5 -10.9,-1841.1'), 32, 33, '#b7b5a9')
  for (const [x, z] of [[-10.2, -1838.7], [-9.5, -1837.4], [-8.9, -1836.1]] as const) stack(t, [x, -z], 0.36, 33, 36, paint.steel)
  for (const [x, z] of [[-8.1, -1834.5], [-7.3, -1832.9], [-6.5, -1831.3], [-5.8, -1829.8]] as const) {
    t.rod('#c4c6c0', [x, -z, 33], [x, -z, 36.3], 0.72, 0.72, 12)
    t.rod('#d2d3cd', [x, -z, 36.3], [x, -z, 37.25], 0.72, 0.4, 12)
    level(t, paint.room, circle([x, -z], 0.33, 10), 37.27)
  }
  // The link to the yellow block, a floor lower.
  mass(t, { ring: '0.4,-1828 -5.1,-1825.3 -7.5,-1825.4 -3.7,-1817.8 3.4,-1821.4', foot: 0, deck: 26.2, top: 26.6, wall: yellow, roof: paint.pale, rows: [], sides: { 0: null }, feet: { 3: 23.9 } })
}

/** The south tower across the street: nine floors of sand-colored walls, windows in threes on the north, long bands on the bow to the south. */
function southTower(model: Model, id: number) {
  const t = group(model, 'South tower • ' + id, id)
  const { sand: precast } = paint
  const sills = [2.1, 6.25, 10.6, 14.8, 18.95, 23.1, 27.4]
  const ring = line('-68.6,-1678 -142.6,-1688.9 -144.9,-1669.6 -136.8,-1668.5 -81,-1660.5 -71.2,-1659.1')
  const long = 74.8,
    each = long / 8
  const threes = Array.from({ length: 8 }, (_, i) => [2.5, 4.68, 6.86].map((m) => i * each + m)).flat()
  mass(t, {
    ring, deck: 32.2, top: 33.3, wall: precast, roof: paint.worn, cope: '#e6e2d6',
    sides: {
      0: sills.map((z) => ({ z, high: 2.35, wide: 1.45, at: threes, lights: 1, bars: [0.66], frame: '#6d7270', deep: 0.34 })),
      // One window to a floor near the corner at each end, beside the stairs (lidar).
      1: floors(sills.slice(1), { wide: 1.45, high: 2.35, at: [15.9], lights: 1, bars: [0.66], frame: '#6d7270', deep: 0.34 }), 2: [],
      3: floors([29.2], { wide: 4.4, high: 1.6, pace: 5.6, lights: 3 }), 4: floors(sills, { wide: 3.2, high: 1.7, pace: 4.4, lights: 3 }), 5: floors(sills.slice(1), { wide: 1.45, high: 2.35, at: [2.5], lights: 1, bars: [0.66], frame: '#6d7270', deep: 0.34 }),
    },
    feet: { 3: 27.9 },
  })
  // A pale line at each floor, and the piers between the groups of windows, a little proud.
  const north = new Side(t, ring[0], ring[1])
  for (const z of [4.95, 9.2, 13.6, 17.75, 21.9, 26.1, 30.6]) joint(north, z, 0, long, '#a4977c', 0.08, 0.015)
  for (const i of [1, 5]) for (const z of [4.95, 9.2, 13.6, 17.75, 21.9, 26.1, 30.6]) {
    const end = new Side(t, ring[i], ring[(i + 1) % 6])
    joint(end, z, 0, end.long, '#a4977c', 0.08, 0.015)
  }
  for (let i = 0; i <= 8; i++) {
    const m = Math.min(long - 0.6, Math.max(0.6, i * each))
    north.block(shaded(precast, 0.12), m - 0.55, m + 0.55, 0, 32.4, 0.22)
  }
  // The entrance on the street: glass under a canopy on posts.
  slab(north, 33, 43, 4.1, 4.5, 4.4, paint.pier, paint.roof)
  for (const m of [33.6, 42.4]) post(north, m, 4, 0.4, 0.4, 0, 4.1, paint.pier)
  north.pane('#8f9290', 34.6, 41.4, 0, 3.5, 0.05)
  for (let k = 0; k < 4; k++) north.pane(gray, 34.75 + k * 1.68, 36.25 + k * 1.68, 0.1, 3.4, 0.07)
  // The stair towers at both ends, with a long low strip of glass at every landing (lidar; the lowest one stands behind a palm there).
  const strips = (at: number, wide: number) => floors([9, 13.3, 17.6, 21.85, 26.05], { wide, high: 1.1, at: [at], lights: 4, frame: '#6d7270', deep: 0.25 })
  mass(t, { ring: '-141.4,-1685.6 -146.6,-1684.8 -145,-1676.4 -140.8,-1677', foot: 0, deck: 35.3, top: 35.65, wall: shaded(precast, 0.06), roof: paint.roof, rows: [], sides: { 1: strips(4.7, 5.3) } })
  mass(t, { ring: '-65.9,-1673.4 -70.6,-1672.8 -69.8,-1665.6 -65,-1666.2', foot: 0, deck: 35.3, top: 35.67, wall: shaded(precast, 0.06), roof: paint.roof, rows: [], sides: { 3: strips(3, 5) } })
  // The plant stands in a long trough between two screens on the roof.
  for (const z of [0, 5.8]) {
    const [p, q] = [line('-71,-1673.8')[0], line('-140.6,-1684.2')[0]]
    const s = new Side(t, [p[0], p[1] - z], [q[0], q[1] - z])
    s.pane(shaded(precast, -0.08), 0, s.long, 32.2, 33.7, 0.12)
    s.pane(shaded(precast, -0.14), 0, s.long, 32.2, 33.7, -0.12)
    t.quad(paint.kerb, s.at(0, 33.7, -0.12), s.at(s.long, 33.7, -0.12), s.at(s.long, 33.7, 0.12), s.at(0, 33.7, 0.12))
  }
  for (const ring of ['-117.4,-1676.4 -117.7,-1678.6 -130.2,-1680.3 -129.8,-1677.6', '-102.3,-1673.6 -102.7,-1676.4 -114.2,-1677.9 -113.8,-1675.2', '-86,-1671.2 -86.4,-1673.9 -98.6,-1675.4 -98.2,-1672.8']) {
    const r = line(ring)
    hoop(t, paint.steel, r, 32.3, r, 34.8)
    level(t, '#d6d8d2', r, 34.8)
    for (let k = 0; k < 4; k++) exhaust(t, between(between(r[0], r[1], 0.5), between(r[3], r[2], 0.5), 0.14 + k * 0.24), 1, 34.6, 35.2)
  }
  block(t, '-106,-1664.6 -117,-1666.2 -116.4,-1672.6 -106.4,-1671.4', 32.2, 33.65, precast)
  t.rod('#b4b7b6', [-111, 1668, 33.6], [-111, 1668, 38.4], 0.07, 0.04, 5)
  // The bow to the south: a floor lower, over an open ground floor on round columns.
  const bowed = line('-136.8,-1668.5 -131.3,-1664.6 -126.4,-1661.2 -121.1,-1658.6 -115,-1656.6 -109,-1655.5 -103,-1654.8 -97.5,-1654.9 -92,-1655.4 -86.9,-1656.4 -82.2,-1658 -81,-1660.5')
  const bands: [number, number][] = [[5, 8.8], [10.1, 13.05], [14.35, 17.2], [18.65, 21.45], [22.95, 26.05], [27.4, 28.7]]
  for (let i = 0; i + 1 < bowed.length; i++) {
    const s = new Side(t, bowed[i], bowed[i + 1])
    bands.forEach(([z0, z1], k) => {
      s.pane(precast, 0, s.long, z0, z1, 0)
      for (let z = z0 + 0.72; z < z1 - 0.2; z += 0.72) joint(s, z, 0, s.long, '#a4977c', 0.06)
      const next = bands[k + 1]?.[0]
      if (!next) return
      const n = Math.max(1, Math.round(s.long / 1.5))
      s.pane('#6d7270', 0, s.long, z1, next, -0.3)
      for (let j = 0; j < n; j++) s.pane(gray, (s.long * j) / n + 0.05, (s.long * (j + 1)) / n - 0.05, z1 + 0.05, next - 0.05, -0.28)
      t.quad(paint.kerb, s.at(0, z1), s.at(s.long, z1), s.at(s.long, z1, -0.3), s.at(0, z1, -0.3))
      t.quad(shaded(precast, -0.3), s.at(0, next), s.at(s.long, next), s.at(s.long, next, -0.3), s.at(0, next, -0.3))
    })
  }
  level(t, paint.soffit, bowed, 5)
  level(t, paint.worn, bowed, 27.9)
  hoop(t, '#e6e2d6', bowed, 28.7, grown(bowed, -0.35, true), 28.7, true)
  hoop(t, shaded(precast, -0.1), grown(bowed, -0.35, true), 28.7, grown(bowed, -0.35, true), 27.9, true)
  for (const p of grown(bowed, -0.9, true).slice(1, 11)) t.rod(precast, [...p, 0], [...p, 5], 0.45, 0.45, 9)
}

// ---------------------------------------------------------------------------------------------
// The garages: one structure in three parts, seven open decks on columns, with ramps on the roof. Walls, wells, ramps and
// their heights are where the lidar of 2025 has them, and the paint on the top decks is read off the aerial of 2023, both laid
// out in the garages' own grid. No picture shows their walls: the color, the bands and the glass of the stairs are estimated.
/** A place in the garages' own grid: `e` metres northeast along the ramps and `f` southeast, from the corner where the seams of the three parts meet the west aisle. */
const grid = (e: number, f: number): XY => [-28.3 + 0.7314 * e + 0.682 * f, 1594.7 + 0.682 * e - 0.7314 * f]
/** The outer walls of a garage: a pale band round each deck, open between them, with the dark of the decks behind. `tops` is the height of the top deck at each point, for the way up runs along some of the walls. */
function openWalls(t: Tools, pts: XY[], tops: number[], wallColor: string) {
  const deep = grown(pts, -6, true)
  for (let i = 0; i + 1 < pts.length; i++) {
    const s = new Side(t, pts[i], pts[i + 1])
    const [za, zb] = [tops[i], tops[i + 1]]
    const n = Math.max(1, Math.round(s.long / 9))
    /** A strip along the wall between two heights over deck `k`, with its color and how far it stands out. */
    const strip = (color: string, share: number, lo: number, hi: number, proud: number) => t.quad(color, s.at(0, za * share + lo, proud), s.at(s.long, zb * share + lo, proud), s.at(s.long, zb * share + hi, proud), s.at(0, za * share + hi, proud))
    strip(wallColor, 0, 0, 0.9, 0)
    t.quad(paint.concrete, [...pts[i], 0.05], [...pts[i + 1], 0.05], [...deep[i + 1], 0.05], [...deep[i], 0.05])
    t.quad('#4a4a46', [...deep[i], 0], [...deep[i + 1], 0], [...deep[i + 1], zb - 0.6], [...deep[i], za - 0.6])
    for (let k = 1; k <= 7; k++) {
      const share = k / 7,
        high = k === 7 ? 1.1 : 1
      const [a, b] = [za * share, zb * share]
      strip(wallColor, share, -0.5, high, 0)
      strip(shaded(wallColor, -0.25), share, -0.13, -0.08, 0.015)
      t.quad(shaded(wallColor, -0.12), s.at(0, a + high), s.at(s.long, b + high), s.at(s.long, b + high, -0.22), s.at(0, a + high, -0.22))
      t.quad(shaded(wallColor, -0.12), s.at(s.long, b, -0.22), s.at(0, a, -0.22), s.at(0, a + high, -0.22), s.at(s.long, b + high, -0.22))
      t.quad('#77756d', s.at(0, a - 0.5), s.at(s.long, b - 0.5), [...deep[i + 1], b - 0.5], [...deep[i], a - 0.5])
      if (k < 7) t.quad(paint.deck, s.at(0, a), s.at(s.long, b), [...deep[i + 1], b], [...deep[i], a])
    }
    for (let k = 0; k <= n; k++) {
      const m = Math.min(s.long - 0.4, Math.max(0.4, (s.long * k) / n))
      post(s, m, -0.5, 0.75, 0.9, 0, za + ((zb - za) * m) / s.long - 0.4, shaded(wallColor, -0.05))
    }
  }
}
const carTones = ['#e9e7e1', '#e9e7e1', '#c3c6c8', '#8f9599', '#3b4046', '#23272b', '#23272b', '#8c2f30', '#46607a', '#5c6166']
/** A car on a deck: `turn` in radians from east. */
function car(t: Tools, [x, y]: XY, z: number, turn: number, k: number) {
  const color = carTones[k % carTones.length]
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  const p = (u: number, v: number, h: number): V => [x + u * c - v * s, y + u * s + v * c, z + h]
  const [l, w] = [2.3, 0.92]
  const ring = (h: number, a: number, b: number, d: number): V[] => [p(-a, -d, h), p(b, -d, h), p(b, d, h), p(-a, d, h)]
  const [low, waist, sill, lid] = [ring(0.28, l, l, w), ring(0.86, l, l * 0.97, w), ring(0.88, l * 0.86, l * 0.42, w * 0.94), ring(1.45, l * 0.6, l * 0.08, w * 0.74)]
  for (let i = 0; i < 4; i++) {
    t.quad(color, low[i], low[(i + 1) % 4], waist[(i + 1) % 4], waist[i])
    t.quad('#2f3b42', sill[i], sill[(i + 1) % 4], lid[(i + 1) % 4], lid[i])
  }
  t.quad(color, waist[0], waist[1], waist[2], waist[3])
  t.quad(color, lid[0], lid[1], lid[2], lid[3])
}
/** The stalls along a line from a to b on a deck: a white stroke every 2.6 m to one side or to both, and cars in a share of them. */
function stalls(t: Tools, a: XY, b: XY, z: (k: number) => number, o: { full?: number; both?: boolean; seed?: number; spine?: string; deep?: number } = {}) {
  const s = new Side(t, a, b)
  const n = Math.max(1, Math.round(s.long / 2.62))
  const pace = s.long / n
  const out = Math.atan2(s.out[1], s.out[0])
  const deep = o.deep ?? 5.4
  for (const way of o.both ? [1, -1] : [1]) {
    for (let i = 0; i <= n; i++) {
      const h = z(i / n) + 0.02
      // Both ways round they face the sky: a stroke that faced the deck was lit from under it, and was lost from far off.
      const [p, q] = [i * pace + 0.07 * way, i * pace - 0.07 * way]
      t.quad(stripe, s.at(p, h), s.at(q, h), s.at(q, h, deep * way), s.at(p, h, deep * way))
    }
    for (let i = 0; i < n; i++) {
      const roll = Math.abs(Math.sin((i + 1) * 12.9898 + (o.seed ?? 1) * 78.233 + way) * 43758.5453) % 1
      // Rows fill from one end, as the aerial has them near the ways into the hospital.
      if (roll > (o.full ?? 0.2) * (1.5 - i / n)) continue
      const p = s.at((i + 0.5) * pace, 0, 2.7 * way)
      car(t, [p[0], p[1]], z((i + 0.5) / n), out + (roll * 97 % 1 > 0.5 ? Math.PI : 0), Math.floor(roll * 1000 + i * 7))
    }
  }
  if (o.both) strip(t, o.spine ?? stripe, [...a, z(0)], [...b, z(1)], 0.12, 0.02)
}
/** The white of the stalls and the yellow of the lanes. */
const [stripe, lane] = ['#efede5', '#d8b84a']
/** How high a deck lies at a place of the grid. */
type Lie = number | ((e: number, f: number) => number)
const lies = (z: Lie, e: number, f: number) => (typeof z === 'number' ? z : z(e, f))
const placeOn = (e: number, f: number, z: number): V => [...grid(e, f), z]
/** A place just over a deck, for the paint on it. */
const onDeck = (z: Lie, e: number, f: number) => placeOn(e, f, lies(z, e, f) + 0.03)
/** The height along a line of measured points, straight from each to the next. */
const through = (points: XY[]) => (m: number) => {
  const i = points.findIndex(([k]) => k >= m)
  if (i < 1) return points[i < 0 ? points.length - 1 : 0][1]
  const [[k0, z0], [k1, z1]] = [points[i - 1], points[i]]
  return z0 + ((z1 - z0) * (m - k0)) / (k1 - k0)
}
/** A piece of deck between two places of the grid along each axis. */
const plate = (t: Tools, color: string, e0: number, f0: number, e1: number, f1: number, z: Lie, up = 0) =>
  t.quad(color, placeOn(e0, f0, lies(z, e0, f0) + up), placeOn(e0, f1, lies(z, e0, f1) + up), placeOn(e1, f1, lies(z, e1, f1) + up), placeOn(e1, f0, lies(z, e1, f0) + up))
/** Stalls from one place of the grid to another, on the right hand of whoever walks along them. */
const row = (t: Tools, a: XY, b: XY, z: Lie, o: Parameters<typeof stalls>[4]) => stalls(t, grid(...a), grid(...b), (k) => lies(z, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k), o)
/** Yellow lines on a deck through places of the grid, one after another. */
const lines = (t: Tools, z: Lie, ...lists: XY[][]) => {
  for (const pts of lists) for (let i = 0; i + 1 < pts.length; i++) strip(t, lane, placeOn(...pts[i], lies(z, ...pts[i])), placeOn(...pts[i + 1], lies(z, ...pts[i + 1])), 0.13, 0.025)
}
/** Arrows in the lanes: where each stands, and which way it points along the grid. */
const arrows = (t: Tools, z: Lie, ...list: [e: number, f: number, de: number, df: number][]) => {
  for (const [e, f, de, df] of list) {
    const p = (on: number, side: number): V => onDeck(z, e + de * on - df * side, f + df * on + de * side)
    t.quad(lane, p(-0.95, -0.13), p(-0.95, 0.13), p(0.15, 0.13), p(0.15, -0.13))
    t.quad(lane, p(0.05, -0.42), p(0.05, 0.42), p(0.95, 0))
  }
}
/** A bay closed with slanting yellow lines. */
const hatched = (t: Tools, z: Lie, e0: number, f0: number, e1: number, f1: number) => {
  lines(t, z, [[e0, f0], [e1, f0], [e1, f1], [e0, f1], [e0, f0]])
  const wide = e1 - e0
  for (let f = f0 + 0.9; f < f1 + wide; f += 1.1) {
    const [p, q] = [Math.min(f, f1), Math.max(f - wide, f0)]
    lines(t, z, [[e0 + f - p, p], [e0 + f - q, q]])
  }
}
/** The letters of the two words on the decks, each as the strokes of a stencil one wide and one high. */
const stencil: Record<string, XY[][]> = {
  S: [[[1, 0.85], [0.8, 1], [0.2, 1], [0, 0.8], [0.15, 0.55], [0.85, 0.45], [1, 0.2], [0.8, 0], [0.2, 0], [0, 0.15]]], T: [[[0, 1], [1, 1]], [[0.5, 0], [0.5, 1]]], O: [[[0.2, 0], [0, 0.2], [0, 0.8], [0.2, 1], [0.8, 1], [1, 0.8], [1, 0.2], [0.8, 0], [0.2, 0]]],
  P: [[[0, 0], [0, 1], [0.8, 1], [1, 0.8], [0.8, 0.5], [0, 0.5]]], Y: [[[0, 1], [0.5, 0.5], [1, 1]], [[0.5, 0.5], [0.5, 0]]], I: [[[0.5, 0], [0.5, 1]]], E: [[[1, 0], [0, 0], [0, 1], [1, 1]], [[0, 0.5], [0.8, 0.5]]], L: [[[0, 1], [0, 0], [1, 0]]], D: [[[0, 0], [0, 1], [0.7, 1], [1, 0.7], [1, 0.3], [0.7, 0], [0, 0]]],
}
/** A bar across a lane and the word before it, to be read by whoever drives toward the bar. Both words are on the aerial. */
const word = (t: Tools, z: Lie, text: string, e: number, f: number, de: number, df: number) => {
  // To the right of whoever looks along (de, df) lies (df, -de) on the ground, which is (-df, de) in the grid, for its second axis runs to the right of the first.
  const p = (on: number, side: number): V => onDeck(z, e + de * on - df * side, f + df * on + de * side)
  t.quad(lane, p(0.9, -1.25), p(0.9, 1.25), p(1.5, 1.25), p(1.5, -1.25))
  const pace = 2.3 / text.length
  for (const [i, c] of [...text].entries()) for (const pts of stencil[c]) for (let k = 0; k + 1 < pts.length; k++) {
    const [a, b] = [pts[k], pts[k + 1]].map(([x, y]) => p(-1.1 + y * 1.6, -1.15 + pace * (i + 0.12 + x * 0.68)))
    strip(t, lane, a, b, 0.13, 0)
  }
}
/**
 * What is lit after dark on the campus, by its place, filled as the campus is drawn: the lamps on the garages' decks, and
 * the red lights on the cranes. That they burn, and how bright, is the atlas's own choice: no survey says so.
 */
export const alight = { decks: new Map<string, Lit>(), cranes: new Map<string, Lit>() }
const light = (into: Map<string, Lit>, lit: Lit) => into.set(lit.at.map((v) => v.toFixed(1)).join(), lit)
/** A lamp on a deck: a pole with two heads. */
function lamp(t: Tools, [x, y]: XY, z: number) {
  light(alight.decks, { at: t.point(x, y, z + 7.3), size: 1.5, pool: { at: t.point(x, y, z + 0.12), reach: 11 } })
  t.rod('#5b6163', [x, y, z], [x, y, z + 7.4], 0.09, 0.06, 5)
  for (const d of [-0.7, 0.7]) t.box('#5b6163', x + d * 0.73, y + d * 0.68, z + 7.35, 0.6, 0.45, 0.14)
}
/** A square well through the decks: its curb and its walls going down into the dark. */
function well(t: Tools, ring: XY[], z: (p: XY) => number, wallColor: string) {
  const r = turnOf(ring) > 0 ? ring : [...ring].reverse()
  r.forEach((a, i) => {
    const b = r[(i + 1) % r.length]
    const s = new Side(t, b, a)
    t.quad(shaded(wallColor, -0.2), s.at(0, 9), s.at(s.long, 9), s.at(s.long, z(a) + 0.9), s.at(0, z(b) + 0.9))
    const o = new Side(t, a, b)
    t.quad(wallColor, o.at(0, z(a), 0.2), o.at(o.long, z(b), 0.2), o.at(o.long, z(b) + 0.9, 0.2), o.at(0, z(a) + 0.9, 0.2))
    t.quad(paint.kerb, o.at(0, z(a) + 0.9, 0.2), o.at(o.long, z(b) + 0.9, 0.2), o.at(o.long, z(b) + 0.9), o.at(0, z(a) + 0.9))
  })
  level(t, '#1f2426', r, 9)
}
const cream = '#d8caae'
/** The top deck where it is level, in all three parts. */
const topDeck = 20.42
/** The end of the deck toward the river: its corners from the stair in the south to the stair in the north. */
const riverside = { se: [131.6, 69.8] as XY, mid: [141.3, 37.5] as XY, ne: [156, -10.5] as XY }

/** The northwest garage, and the north half of the deck on the shore. */
function garageNorth(model: Model, id: number) {
  const t = group(model, 'Garage northwest • ' + id, id)
  // The deck lies level along the street and rises on both sides of the middle to the long aisle at the back.
  const rise = through([[-42.5, 18.95], [-11.4, topDeck]])
  const z = (_e: number, f: number) => rise(f)
  const edge: XY[] = [[78.3, -17.3], [78.3, -12.3], [73.5, -12.3], [73.5, -42.5], [73.5, -48.9], [66.8, -48.9], [66.8, -56], [-7.2, -56], [-7.2, -48.8], [-14.1, -48.8], [-14.1, -42.5], [-14.1, -11.4], [-14.1, 2]]
  openWalls(t, edge.map(([e, f]) => grid(e, f)), edge.map(([, f]) => rise(f)), cream)
  const river: XY[] = [riverside.mid, riverside.ne, [155.9, -17.4], [84.2, -17.4]]
  openWalls(t, river.map(([e, f]) => grid(e, f)), river.map(() => topDeck), cream)
  for (const [e0, f0, e1, f1] of [
    [-7.2, -56, 66.8, -48.8], [-14.1, -48.8, 73.5, -45.4], [-14.1, -45.4, 10.7, -42.5], [49, -45.4, 73.5, -42.5], [6.3, -42.5, 10.7, -41.8], [49, -42.5, 53.6, -41.8],
    [-14.1, -42.5, 6.3, -11.4], [53.6, -42.5, 73.5, -11.4], [-14.1, -11.4, 73.5, -2.5], [-8.6, -2.5, 73.5, 2], [-14.1, 1.5, -8.6, 2],
  ]) plate(t, paint.deck, e0, f0, e1, f1, z)
  // The middle deck stands 3 m over the street side and runs down to the back.
  const [m0, m1, front_] = [10.7, 49, -45.4]
  const middle = through([[front_, 22.05], [-10.4, topDeck]])
  const zm = (_e: number, f: number) => middle(f)
  plate(t, paint.deck, m0, front_, m1, -11, zm)
  const [head, rim] = [middle(front_) + 1.05, 0.25]
  t.quad(cream, placeOn(m1, front_, 18.95), placeOn(m0, front_, 18.95), placeOn(m0, front_, head), placeOn(m1, front_, head))
  t.quad(shaded(cream, -0.1), placeOn(m0, front_ + rim, 22), placeOn(m1, front_ + rim, 22), placeOn(m1, front_ + rim, head), placeOn(m0, front_ + rim, head))
  plate(t, paint.kerb, m0, front_, m1, front_ + rim, head)
  for (const [e, way] of [[m0, 1], [m1, -1]]) {
    const at = (out: number, f: number, up: number) => placeOn(e + out * way, f, middle(f) + up)
    t.quad(cream, at(0, front_, -3), at(0, -11, -1), at(0, -11, 1.05), at(0, front_, 1.05))
    t.quad(shaded(cream, -0.1), at(rim, front_, 0), at(rim, -11, 0), at(rim, -11, 1.05), at(rim, front_, 1.05))
    t.quad(paint.kerb, at(0, front_, 1.05), at(0, -11, 1.05), at(rim, -11, 1.05), at(rim, front_, 1.05))
  }
  // Six wells in a row down each side of it, with beams of concrete between them.
  const inside = ([x, y]: XY) => rise(0.682 * (x + 28.3) - 0.7314 * (y - 1594.7))
  for (const [a, b] of [[6.3, 10.5], [49.2, 53.6]]) for (const [k, [c, d]] of [[-41.8, -37.3], [-36.3, -32], [-31, -26.8], [-25.8, -21.6], [-20.6, -16.4], [-15.6, -11.4]].entries()) {
    well(t, [grid(a, c), grid(b, c), grid(b, d), grid(a, d)], inside, cream)
    if (k) plate(t, paint.kerb, a, c - 0.8, b, c - 0.2, z, 0.9)
  }
  // The rows, as the aerial has them: along the street, both aisles, the two sides and the middle of the high deck, and the back.
  row(t, [-5, -55.7], [66.4, -55.7], 18.95, { full: 0.62, seed: 3 })
  row(t, [-13.8, -2.8], [-13.8, -42], z, { full: 0.14, seed: 5, deep: 4.9 })
  row(t, [6, -42.2], [6, -11.2], z, { full: 0.1, seed: 7, deep: 6 })
  row(t, [m0 + 0.3, -11.9], [m0 + 0.3, -43.4], zm, { full: 0.16, seed: 9, deep: 4.8 })
  row(t, [29, -43.2], [29, -11.2], zm, { full: 0.16, seed: 19, both: true, deep: 5.7 })
  row(t, [m1 - 0.3, -43.4], [m1 - 0.3, -11.9], zm, { full: 0.4, seed: 17, deep: 5.8 })
  row(t, [54, -11.2], [54, -42.2], z, { full: 0.95, seed: 11, deep: 5.2 })
  row(t, [73.2, -47.6], [73.2, -3.2], z, { full: 0.95, seed: 13, deep: 5.4 })
  row(t, [60.2, 1.7], [0, 1.7], z, { full: 0.42, seed: 15 })
  lines(t, z, [[-5, -42.4], [-5, -10.8]], [[63.3, -42.8], [63.3, -10.8]], [[4.7, -46.8], [58.3, -46.8]], [[-0.8, -7.3], [61, -7.3]])
  lines(t, zm, [[11, -40.7], [15.3, -40.7]], [[11, -39.9], [15.3, -39.9]], [[42.8, -40.7], [48.6, -40.7]], [[42.8, -39.9], [48.6, -39.9]])
  arrows(t, z, [-7.3, -36.6, 0, 1], [-7.3, -16.4, 0, 1], [-2.9, -36.6, 0, -1], [-2.9, -16.4, 0, -1], [61, -37, 0, 1], [61, -16.2, 0, 1], [65.5, -37, 0, -1], [65.5, -16.2, 0, -1],
    [6.7, -48.7, -1, 0], [51.7, -48.7, -1, 0], [6.7, -44.6, 1, 0], [6, -9, -1, 0], [29.5, -9, -1, 0], [51, -9, -1, 0], [6, -5.5, 1, 0], [29.3, -5.5, 1, 0], [51, -5.5, 1, 0])
  // By the drive below: a white sign wall in three steps, and a steel frame across the drive 7 m up. What either of them says is on no picture we have, so both are left without words.
  for (const [x0, z0, x1, z1, high] of [[-85.6, -1625.6, -84, -1630.4, 4.2], [-84, -1630.5, -81.9, -1636.3, 2.75], [-81.9, -1636.4, -80.2, -1641.8, 4.1]] as const) {
    const s = new Side(t, [x0, -z0], [x1, -z1])
    s.block('#e2dfd6', 0, s.long, 0, high, 0.3, -0.3)
    s.block('#b9b5aa', -0.04, s.long + 0.04, 0, 0.35, 0.36, -0.36)
  }
  {
    const [a, b] = [line('-64.6,-1660.8')[0], line('-60.2,-1649')[0]]
    const s = new Side(t, a, b)
    const metal = '#b9bdbb'
    for (const w of [-0.75, 0.75]) for (const z of [5.7, 6.95]) t.rod(metal, s.at(0, z, w), s.at(s.long, z, w), 0.07, 0.07, 4)
    for (let k = 0; k < 10; k++) {
      const [m, e] = [(s.long * k) / 10, (s.long * (k + 1)) / 10]
      for (const w of [-0.75, 0.75]) t.rod(metal, s.at(m, k % 2 ? 6.95 : 5.7, w), s.at(e, k % 2 ? 5.7 : 6.95, w), 0.045, 0.045, 3)
      t.rod(metal, s.at(m, 6.95, k % 2 ? 0.75 : -0.75), s.at(e, 6.95, k % 2 ? -0.75 : 0.75), 0.045, 0.045, 3)
    }
    for (const m of [0.2, s.long - 0.2]) for (const w of [-0.75, 0.75]) t.rod(metal, s.at(m, 0, w), s.at(m, 6.95, w), 0.12, 0.12, 6)
  }
  // The north half of the deck on the shore.
  const shoreDeck = ([[73.5, -12.3], [73.5, -4.6], [82, -4.6], [92.7, -1.2], [115.2, 26.2], riverside.mid, riverside.ne, [155.9, -17.4], [84.2, -17.4], [84.2, -15.4], [78.3, -15.4], [78.3, -12.3]] as XY[]).map((p) => grid(...p))
  level(t, paint.deck, turnOf(shoreDeck) > 0 ? shoreDeck : shoreDeck.reverse(), topDeck)
  // One row along its wall and one down its middle, open where the lane with the word on it goes through.
  row(t, [86.9, -17.1], [148.4, -17.1], topDeck, { full: 0.3, seed: 21 })
  row(t, [90.5, 1.6], [82.4, 1.6], topDeck, { full: 0.9, seed: 23, both: true, spine: lane, deep: 5.6 })
  row(t, [97.5, 1.6], [137.2, 1.6], topDeck, { full: 0.42, seed: 24, both: true, spine: lane, deep: 5.6 })
  lines(t, topDeck, [[94.2, -4], [94.2, 7.2]], [[90.5, 1.6], [94.2, 1.6]], [[137.2, -4], [138.9, -4], [138.9, 1.6], [137.2, 7.2]])
  word(t, topDeck, 'STOP', 92.4, 5.6, 0, 1)
  hatched(t, topDeck, 78.6, -15.2, 81.5, -12.4)
  for (const e of [89.6, 111.4, 137.3]) lamp(t, grid(e, 1.6), topDeck)
  for (const [e, f] of [[6, -26.4], [10.6, -26.4], [49.1, -26.4], [53.8, -26.4]] as const) lamp(t, grid(e, f), rise(f) + 0.9)
  // The stairs and lifts: round ones outside two corners, each with a short landing to the deck, and square towers on the walks to the hospital.
  for (const [e, f, far, h] of [[71.6, -53, 73.5, 20.02], [-12.1, -52.7, -14.1, 20.02]] as const) {
    const [x, y] = grid(e, f)
    const ring = (r: number) => circle([x, y], r, 14)
    hoop(t, paint.white, ring(2), 0, ring(2), h)
    hoop(t, paint.kerb, ring(2), h, ring(1.75), h)
    hoop(t, shaded(paint.white, -0.15), ring(1.75), h, ring(1.75), h - 2.6)
    level(t, paint.concrete, ring(1.75), h - 2.6)
    for (let k = 1; k < 7; k++) hoop(t, paint.room, ring(2.02).slice(8, 12), 2.89 * k - 1.1, ring(2.02).slice(8, 12), 2.89 * k - 0.2, true)
    plate(t, paint.concrete, Math.min(e, far), f + 1.6, Math.max(e, far), -48.8, 18.93)
    for (const side of [e, far]) t.quad(paint.white, placeOn(side, f + 1.6, 16), placeOn(side, -48.8, 16), placeOn(side, -48.8, h), placeOn(side, f + 1.6, h))
  }
  // The floor of the narrow yard between the garage and the lift tower, a story up.
  plate(t, paint.worn, 73.5, -41.8, 78.4, -12.3, 3.3)
  // An open shaft at the west corner, where the two garages meet.
  well(t, [grid(-13.9, -2.4), grid(-8.8, -2.4), grid(-8.8, 1.4), grid(-13.9, 1.4)], () => topDeck, paint.white)
  tower(t, [[73.4, -46.6], [76.6, -46.6], [76.6, -49.2], [78.3, -49.2], [78.3, -47.6], [82.3, -47.6], [82.3, -41.8], [76.6, -41.8], [76.6, -44.2], [73.4, -44.2]], 0, 26.85)
  tower(t, [[78.4, -24.4], [84.1, -24.4], [84.1, -17.2], [78.4, -17.2]], 0, 28.9)
  tower(t, [[152, -17.5], [155.8, -17.5], [155.8, -10.7], [152, -10.7]], topDeck, 23.92)
}
/** A stair and lift tower between places of the grid, with a band of windows up it where it stands on the ground. */
function tower(t: Tools, places: XY[], foot: number, top: number) {
  mass(t, { ring: places.map((p) => grid(...p)), foot, deck: top - 0.3, top, wall: paint.white, roof: paint.pale, rows: foot < 9 ? floors([2, 5, 8, 11, 14, 17], { wide: 1, high: 1.5, pace: 9, lights: 1 }) : [], cope: paint.kerb })
}
/** The garage on the shore, the south half of its deck. */
function garageEast(model: Model, id: number) {
  const t = group(model, 'Garage east • ' + id, id)
  const outer: XY[] = [[61, 76.9], [129.5, 76.9], [129.5, 69.8], riverside.se, riverside.mid]
  openWalls(t, outer.map(([e, f]) => grid(e, f)), outer.map(() => topDeck), cream)
  // The shafts through the decks near the west side: a wide one round two sides of the stair tower, then three wells, one of them round a corner, and one behind the south stair.
  const box = (e0: number, f0: number, e1: number, f1: number): XY[] => [[e0, f0], [e1, f0], [e1, f1], [e0, f1]]
  const shafts = [box(73.9, -4.2, 81.5, 7.6), box(74, 16.7, 78.3, 24.7), [[69.2, 34.7], [78.3, 34.7], [78.3, 43.5], [74, 43.5], [74, 38.9], [69.2, 38.9]] as XY[], box(74, 53.4, 78.2, 61.8), box(74.3, 71.8, 78.3, 76.5)].map((ring) => ring.map((p) => grid(...p)))
  const ring = ([[61, 2], [73.5, 2], [73.5, -4.6], [82, -4.6], [92.7, -1.2], [115.2, 26.2], riverside.mid, riverside.se, [129.5, 69.8], [129.5, 76.9], [61, 76.9]] as XY[]).map((p) => grid(...p))
  level(t, paint.deck, turnOf(ring) > 0 ? ring : ring.reverse(), topDeck, shafts.map((r) => (turnOf(r) > 0 ? [...r].reverse() : r)))
  for (const r of shafts) well(t, r, () => topDeck, cream)
  // The stair tower stands in the corner of its shaft, with a canopy of slats over its door.
  tower(t, [[73.4, -2.9], [78.8, -2.9], [78.8, 6.6], [73.4, 6.6]], 9, 28.45)
  t.slab('#c9cbc5', ([[72.3, 2.3], [73.4, 2.3], [73.4, -1.2], [72.3, -1.2]] as XY[]).map((p) => grid(...p)), 22.9, 23.1)
  tower(t, [[62.2, 72.2], [70.2, 72.2], [70.2, 73.5], [74.1, 73.5], [74.1, 76.7], [62.2, 76.7]], topDeck - 0.5, 28.45)
  tower(t, [[125.6, 69.2], [129.5, 69.2], [129.5, 76.6], [125.6, 76.6]], topDeck, 23.92)
  // The rows by the river, 18.6 m apart, each with a yellow line down its middle that turns round its end.
  for (const [f, e0, e1, wide, full, seed] of [[20.5, 82.3, 129.2, 5.7, 0.26, 33], [39.3, 82.3, 126.6, 5.6, 0.14, 35], [58.2, 82, 118.8, 5.6, 0, 36]]) {
    row(t, [e0, f], [e1, f], topDeck, { full, seed, both: true, spine: lane, deep: wide })
    lines(t, topDeck, [[79.7, f], [e0, f]], [[e1, f], [e1 + 2.7, f]], [[e1 + 2.6, f], [e1 + 2.6, f - wide], [e1 + 4.6, f - wide], [e1 + 1.2, f + wide], [e1, f + wide], [e1 + 2.6, f]])
  }
  row(t, [124, 76.6], [81.9, 76.6], topDeck, { full: 0.08, seed: 31, deep: 5.2 })
  row(t, [154.6, -7.4], [131.4, 68.9], topDeck, { full: 0.14, seed: 37, deep: 5.2 })
  // The aisle beside the south garage, and the ways through between the wells: half of the bays are yellow lanes with an arrow in them.
  for (const [a, b, full] of [[15.4, 24.8, 0.6], [40.6, 45.4, 0.5], [54.8, 62.4, 0.5]]) row(t, [73.6, a], [73.6, b], topDeck, { full, seed: 39 + a, deep: 5.2 })
  lines(t, topDeck, [[64.1, 2], [64.1, 66]], [[73.7, 8.2], [73.7, 16.4]], [[73.7, 25], [73.7, 34.3]], [[73.7, 43.8], [73.7, 53]], [[73.7, 62.2], [73.7, 71.4]],
    [[68, 8.6], [82.4, 8.6], [82.4, 1.6]], [[70.5, 12.4], [79, 12.4]], [[68, 15.4], [79.2, 15.4], [79.2, 26.3], [73.7, 26.3]], [[68, 30.2], [79.4, 30.2]], [[74, 33.7], [79.4, 33.7], [79.4, 45.5], [68, 45.5]], [[68, 49.3], [79.4, 49.3]], [[68, 53], [79.4, 53], [79.4, 63.8], [68, 63.8]], [[68, 67.5], [79.4, 67.5]], [[68, 71.4], [79.4, 71.4]])
  arrows(t, topDeck, [69.2, 13.9, 1, 0], [78, 10.5, -1, 0], [69.2, 32, 1, 0], [78, 28.3, -1, 0], [69.2, 51.2, 1, 0], [78, 47.4, -1, 0], [69.5, 69.4, 1, 0], [78, 65.7, -1, 0], [62.2, -0.4, 0, 1], [66, -0.4, 0, -1], [62.3, 37.7, 0, 1], [66, 37.7, 0, -1])
  hatched(t, topDeck, 68.1, -2.5, 71.6, 7.2)
  for (const [e, f] of [[89.7, 20.5], [111.6, 20.5], [131.8, 20.5], [89.7, 39.3], [126.4, 39.3], [89.7, 58.2], [106.2, 58.2], [120.5, 58.2]] as const) lamp(t, grid(e, f), topDeck)
  float(group(model, 'Floating dock', id, {
    source: 'Hillsborough County orthophotography, 2023',
    date: '2022-12',
    confidence: 'measured',
    basis: 'Place, size and gangway from the aerial; the height of the deck over the water, its boards and its piles are estimated.',
  }))
}
/** How high the water stands against the ground beside the buildings. */
const tide = -1.4
/**
 * Today's shore of the hospital's land from the south end of the garages round the point to the bridge, the water on its
 * right, as the lidar of 2025 has it (data/scene/shore). It is drawn in two parts that meet at x = 0, for the map builds and
 * hides its models in squares of 400 m, and there one square ends.
 */
const [eastShore, westShore] = [
  line('127.5,-1623.3 122,-1627.8 120.4,-1630.3 107,-1658.2 103.7,-1667.7 91.9,-1692 81.1,-1714.6 65.5,-1747 58.2,-1764.5 28.1,-1826.6 10.7,-1863.7 3.9,-1877 0,-1883.3'),
  line('0,-1883.3 -6.8,-1892.8 -26.8,-1915 -39.9,-1930.2 -67,-1960.9 -72,-1965.9 -79.8,-1970.3 -91.5,-1972.3 -101.3,-1970.6 -110.2,-1966 -115.5,-1961.4 -148.5,-1925.2 -185.1,-1886.8 -210.9,-1859 -244.1,-1824.3 -275,-1791.6 -314.2,-1749 -316.6,-1744.8'),
]
/** Where the gangway of the float leaves it. */
const gateway = line('77.8,-1721.5')[0]
/** What the seawall is drawn from. */
const wallSeen: Provenance = {
  source: 'Photographs of 2009 and 2023, USGS lidar 2025, Hillsborough County orthophotography 2023',
  date: '2023-02',
  confidence: 'interpreted',
  basis: 'Cap, ribs, posts and rail as the photographs have them from the water, the place of the rail from the lidar. The depth of the cap and the size of the ribs are estimated from the pictures, and the wall follows the shore as the lidar of 2025 has it.',
}
/**
 * The seawall of the hospital, as the photographs of 2009 and 2023 have it from the water: a deep gray cap of concrete, cast in
 * lengths of about 9 m, over ribs of sheet pile with the dark between them, and on the cap a pale gray rail of pipes from one
 * square post of concrete to the next. The rail stands where the lidar of 2025 has one; it had none along the site of the
 * new tower. It is drawn a hand before the plain wall of the island.
 */
function seawall(t: Tools, shore: XY[]) {
  const [cap, face, rib, dark, wet, seam, square, pipe] = ['#b5b0a4', '#a39e92', '#938d80', '#3a3a36', '#5f5b50', '#7b776c', '#bcb8ac', '#c3c7c6']
  t.part.finish = { ...t.part.finish, [cap]: 'concrete', [face]: 'concrete', [rib]: 'concrete', [square]: 'concrete' }
  const [top, under, bed] = [0.2, -0.56, tide - 1.1]
  const [lip, behind, back] = [0.34, -1, 0.14].map((by) => grown(shore, by, true))
  const railed = (x: number) => x < -184 || (x > -11 && x < 119.4)
  for (let i = 0; i + 1 < shore.length; i++) {
    const s = new Side(t, back[i], back[i + 1])
    // The cap and the wall, a length at a time.
    const n = Math.max(1, Math.round(s.long / 9.1))
    const pace = s.long / n
    const gate = (gateway[0] - s.a[0]) * -s.out[1] + (gateway[1] - s.a[1]) * s.out[0]
    for (let k = 0; k <= n; k++) {
      const m = k * pace
      if (k < n) {
        const [a, b, c, d, e, g] = [lip, behind, back].flatMap((l) => [between(l[i], l[i + 1], k / n), between(l[i], l[i + 1], (k + 1) / n)])
        t.quad(cap, [...c, top], [...d, top], [...b, top], [...a, top])
        t.quad(cap, [...c, 0.02], [...d, 0.02], [...d, top], [...c, top])
        t.quad(face, [...a, under], [...b, under], [...b, top], [...a, top])
        t.quad(dark, [...e, under], [...g, under], [...b, under], [...a, under])
        t.quad(dark, [...e, bed], [...g, bed], [...g, under], [...e, under])
      }
      // Two lengths of the cap meet in a dark seam, on its top and down its face.
      if (k < n || i + 2 === shore.length) {
        s.pane(seam, m - 0.03, m + 0.03, under, top, 0.215)
        t.quad(seam, s.at(m - 0.03, top + 0.012, 0.2), s.at(m + 0.03, top + 0.012, 0.2), s.at(m + 0.03, top + 0.012, -1.1), s.at(m - 0.03, top + 0.012, -1.1))
        if (railed(s.at(m, 0)[0])) s.block(square, m - 0.17, m + 0.17, top, top + 1.2, 0, -0.34), s.pane(square, m - 0.17, m + 0.17, top, top + 1.2, -0.34)
      }
      if (k === n || !railed(s.at(m + pace / 2, 0)[0])) continue
      // Three pipes from post to post on thin uprights, open where the gangway goes down to the float.
      const open = gate > m && gate < m + pace && Math.hypot(s.at(gate, 0)[0] - gateway[0], s.at(gate, 0)[1] - gateway[1]) < 2
      for (const [a, b] of open ? [[m + 0.17, gate - 0.75], [gate + 0.75, m + pace - 0.17]] : [[m + 0.17, m + pace - 0.17]]) {
        for (const z of [0.42, 0.74]) s.pane(pipe, a, b, top + z - 0.022, top + z + 0.022, -0.17)
        t.rod(pipe, s.at(a, top + 1.05, -0.17), s.at(b, top + 1.05, -0.17), 0.04, 0.04, 4)
        const u = Math.max(1, Math.round((b - a) / 2))
        for (let q = open ? 0 : 1; q <= (open ? u : u - 1); q++) s.pane(pipe, a + ((b - a) * q) / u - 0.025, a + ((b - a) * q) / u + 0.025, top, top + 1.05, -0.17)
      }
    }
    // The ribs, down into the water, with the line of the tide on them. The dark between them is the depth of the pile.
    const ribs = Math.max(1, Math.round(s.long / 1.1))
    for (let k = 0; k < ribs; k++) {
      const m = ((k + 0.5) * s.long) / ribs
      const [l, r] = [m - 0.33, m + 0.33]
      s.pane(rib, l, r, tide + 0.3, under, 0.16)
      s.pane(wet, l, r, bed, tide + 0.3, 0.16)
    }
  }
}
/** The float on the river just north of the garage: a gangway from the seawall down to a platform of gray boards between its piles (aerial of 2023; its height over the water is estimated). */
function float(t: Tools) {
  const deck = tide + 0.45
  const [nw, sw, se, ne] = line('82,-1727.6 86.2,-1718.8 89.2,-1720.2 85,-1728.8')
  const ring = [sw, se, ne, nw]
  t.slab('#5f625f', grown(ring, -0.12), tide - 0.25, deck - 0.18)
  t.slab('#a29c8f', ring, deck - 0.18, deck, '#aaa497')
  // The boards lie across it, and a rubbing strip runs round it.
  const s = new Side(t, sw, se)
  const long = Math.hypot(nw[0] - sw[0], nw[1] - sw[1])
  for (let k = 1; k < 26; k++) t.quad('#8c8679', s.at(0.04, deck + 0.012, (-long * k) / 26 - 0.03), s.at(s.long - 0.04, deck + 0.012, (-long * k) / 26 - 0.03), s.at(s.long - 0.04, deck + 0.012, (-long * k) / 26 + 0.03), s.at(0.04, deck + 0.012, (-long * k) / 26 + 0.03))
  hoop(t, '#d3cfc4', grown(ring, 0.03), deck - 0.12, grown(ring, 0.03), deck - 0.02)
  for (const [p, dx, dy] of [[nw, 0.5, 0.35], [ne, 0.3, 0.45], [sw, -0.3, -0.45], [se, -0.5, -0.35]] as const) {
    t.rod('#6a5a48', [p[0] + dx * 0.6, p[1] + dy * 0.6, tide - 1.6], [p[0] + dx * 0.6, p[1] + dy * 0.6, tide + 2.5], 0.17, 0.16, 8)
    t.rod('#e9e7e1', [p[0] + dx * 0.6, p[1] + dy * 0.6, tide + 2.5], [p[0] + dx * 0.6, p[1] + dy * 0.6, tide + 2.75], 0.19, 0.03, 8)
  }
  // Cleats along both long sides.
  for (const k of [0.2, 0.45, 0.7]) for (const e of [0.18, s.long - 0.18]) t.box('#5b5f60', ...([s.at(e, 0, -long * k)[0], s.at(e, 0, -long * k)[1]] as XY), deck, 0.14, 0.34, 0.12)
  const [from, to] = [gateway, line('85.1,-1723.7')[0]]
  t.quad('#8d8a80', ...([[...from, 0.15], [...to, deck + 0.15]].flatMap(([x, y, z], i) => [0.6, -0.6].map((e) => {
    const g = new Side(t, from, to)
    return g.at(i ? g.long : 0, z, i ? -e : e)
  })) as [V, V, V, V]))
  steps(t, [...from, 0.2], [...to, deck + 0.2], 1.25, [true, true], '#b7bab5')
}
/** The south garage with its four ramps, and the low clinic along its foot. */
function garageSouth(model: Model, id: number) {
  const t = group(model, 'Garage south • ' + id, id)
  const top = topDeck
  const [w0, w1, e1] = [-14.1, 0, 61]
  const outer: XY[] = [[w0, 2], [w0, 77], [9.5, 77], [e1, 77]]
  openWalls(t, outer.map(([e, f]) => grid(e, f)), outer.map(() => top), cream)
  const shaft = ([[-13.8, 37.6], [-8.6, 37.6], [-8.6, 39.4], [-13.8, 39.4]] as XY[]).map((p) => grid(...p))
  for (const [f0, f1] of [[2, 37.6], [39.4, 77]]) plate(t, paint.deck, w0, f0, w1, f1, top)
  plate(t, paint.deck, -8.6, 37.6, w1, 39.4, top)
  well(t, shaft, () => top, paint.white)
  /**
   * Four strips lie side by side between the two aisles. Each climbs from one of them, or runs down to it, until a wall across
   * it, where the way goes on a floor lower: `step` is where that wall stands, `high` the strip on its upper side.
   */
  type Strip = { f0: number; f1: number; step: number; high: XY[]; low: XY[] }
  const strips: Strip[] = [
    { f0: 2, f1: 20.5, step: 14.6, low: [[0, top], [14.6, 19.6]], high: [[14.6, 22.68], [24, 22.1], [34, 21.95], [61, top]] },
    { f0: 20.5, f1: 39.4, step: 45.4, low: [[45.4, 19.56], [61, top]], high: [[0, top], [26, 21.95], [34, 22], [45.4, 22.66]] },
    { f0: 39.4, f1: 58, step: 45.4, low: [[45.4, 19.56], [61, top]], high: [[0, top], [26, 21.95], [34, 22], [45.4, 22.66]] },
    { f0: 58, f1: 77, step: 9.6, low: [[0, top], [9.6, 19.88]], high: [[9.6, 22.92], [26, 22.02], [33, 21.93], [61, top]] },
  ]
  const heights = strips.map(({ step, high, low }) => {
    const [up, down] = [through(high), through(low)]
    return (e: number) => ((high[0][0] === step ? e > step : e < step) ? up(e) : down(e))
  })
  /** A wall between two strips or at the end of one, a meter over the higher of its two sides. */
  const dividing = (f: number, from: number, to: number, crest: (e: number) => number) => {
    const stops = [...new Set([from, to, 9.6, 14.6, 26, 34, 45.4])].filter((e) => e >= from && e <= to).sort((a, b) => a - b)
    for (let i = 0; i + 1 < stops.length; i++) {
      const [a, b] = [stops[i], stops[i + 1]]
      const [za, zb] = [crest(a + 0.01) + 1.05, crest(b - 0.01) + 1.05]
      const [n, s] = [f - 0.14, f + 0.14]
      t.quad(cream, placeOn(b, n, 19.4), placeOn(a, n, 19.4), placeOn(a, n, za), placeOn(b, n, zb))
      t.quad(cream, placeOn(a, s, 19.4), placeOn(b, s, 19.4), placeOn(b, s, zb), placeOn(a, s, za))
      t.quad(paint.kerb, placeOn(a, n, za), placeOn(a, s, za), placeOn(b, s, zb), placeOn(b, n, zb))
    }
    for (const e of [from, to]) t.quad(cream, placeOn(e, f - 0.14, 19.4), placeOn(e, f + 0.14, 19.4), placeOn(e, f + 0.14, crest(e) + 1.05), placeOn(e, f - 0.14, crest(e) + 1.05))
  }
  strips.forEach(({ f0, f1, step, high, low }, i) => {
    for (const run of [high, low]) for (let k = 0; k + 1 < run.length; k++) {
      const [[a, za], [b, zb]] = [run[k], run[k + 1]]
      t.quad(paint.deck, placeOn(a, f0, za), placeOn(a, f1, za), placeOn(b, f1, zb), placeOn(b, f0, zb))
    }
    // The wall across it looks over the lower side, with a curb to the upper one.
    const over = heights[i](step + (high[0][0] === step ? 0.02 : -0.02)) + 1.05
    const back = step + (high[0][0] === step ? 0.28 : -0.28)
    t.quad(cream, placeOn(step, f0, 19.4), placeOn(step, f1, 19.4), placeOn(step, f1, over), placeOn(step, f0, over))
    t.quad(shaded(cream, -0.1), placeOn(back, f1, over - 1.2), placeOn(back, f0, over - 1.2), placeOn(back, f0, over), placeOn(back, f1, over))
    t.quad(paint.kerb, placeOn(step, f0, over), placeOn(step, f1, over), placeOn(back, f1, over), placeOn(back, f0, over))
  })
  const [z1, z2, z3, z4] = heights
  const most = (a: (e: number) => number, b: (e: number) => number) => (e: number) => Math.max(a(e), b(e))
  dividing(2.1, 0, 60, most(z1, () => top))
  for (const [f, crest] of [[20.5, most(z1, z2)], [58, most(z3, z4)]] as const) dividing(f, -0.5, 26, crest), dividing(f, 34, 60.6, crest)
  dividing(39.4, -0.5, 61, z2)
  // The outer wall rises with the last of them.
  dividing(76.86, 0, 61, z4)
  // The rows on both sides of every strip, as the aerial has them. The way through between the strips stays open.
  const pair = (f0: number, f1: number, z: (e: number) => number, north: [XY, number][], south: [XY, number][], seed: number) => {
    north.forEach(([[a, b], full], i) => row(t, [a, f0], [b, f0], (e) => z(e), { full, seed: seed + i, deep: 5.5 }))
    south.forEach(([[a, b], full], i) => row(t, [b, f1], [a, f1], (e) => z(e), { full, seed: seed + 5 + i, deep: 5.2 }))
  }
  pair(2.3, 20.3, z1, [[[0.2, 14], 0.4], [[15, 60], 0.3]], [[[-1.9, 14.1], 0.5], [[15.6, 26], 0], [[34.3, 60.2], 0.4]], 41)
  pair(20.7, 39.2, z2, [[[-1.9, 24.4], 0.1], [[34.7, 45], 0.5], [[46.6, 60.1], 0.6]], [[[-1.9, 45], 0], [[46.6, 60.1], 0.2]], 51)
  pair(39.6, 57.8, z3, [[[-1.7, 45], 0.12], [[46.8, 60.2], 0.2]], [[[-1.7, 24.4], 0.2], [[34.7, 45], 0], [[46.6, 60.1], 0]], 61)
  pair(58.2, 76.7, z4, [[[-1.1, 9.4], 0.5], [[11.2, 24.4], 0.1], [[34.7, 60.6], 0.12]], [[[-6.2, 8.9], 0.4], [[10.8, 60.8], 0.12]], 71)
  // Along the west wall, with two bays closed with yellow lines.
  for (const [a, b, full] of [[2.4, 20.2, 0.4], [22.4, 33, 0.4], [42.9, 69, 0.28]]) row(t, [w0 + 0.3, b], [w0 + 0.3, a], top, { full, seed: 49 + a, deep: 5.2 })
  hatched(t, top, -13.6, 20.4, -9.2, 22.2)
  hatched(t, top, -13.6, 70.6, -9, 73.6)
  lines(t, top, [[-5.7, 2], [-5.7, 66.4]])
  lines(t, (e) => z4(e), [[0.1, 68.5], [9.3, 68.5]])
  arrows(t, top, [-7.4, 4, 0, 1], [-4.1, 4, 0, -1], [-7.1, 42.5, 0, 1], [-3.8, 42.5, 0, -1])
  for (const [f, z] of [[10, z1], [28.9, z2], [47.6, z3], [66.3, z4]] as const) word(t, (e) => z(e), 'YIELD', 0, f, -1, 0)
  for (const [f, z] of [[13.4, z1], [32.4, z2], [51, z3], [70, z4]] as const) word(t, (e) => z(e), 'YIELD', 58.7, f, 1, 0)
  for (const [e, f, z] of [[-0.4, 20.5, z2], [10, 20.5, z2], [20.8, 20.5, z1], [39.2, 20.5, z2], [50, 20.5, z1], [60.5, 20.5, z1], [-0.3, 58, z3], [34.2, 58, z3], [60.6, 58, z4]] as const) lamp(t, grid(e, f), z(e) + 1)
  tower(t, [[-14, 34.4], [-8.4, 34.4], [-8.4, 37.5], [-14, 37.5]], 0, 23.35)
  tower(t, [[-14, 73.9], [-8.3, 73.9], [-8.3, 76.8], [-14, 76.8]], top, 23.5)
  // The clinic at its foot: one tall floor, white under a gray roof, with blue awnings over its doors (aerial).
  const clinic = mass(t, { ring: '57.8,-1571.6 29.8,-1545.6 41,-1533.4 68.6,-1559.8', deck: 6.1, top: 6.6, wall: paint.precast, roof: paint.pale, rows: [{ z: 0.9, high: 2.1, wide: 2.2, pace: 3.8, lights: 2 }], sides: { 0: null } })
  const door = new Side(t, clinic[2], clinic[3])
  for (const [side, m] of [[door, 22], [new Side(t, clinic[1], clinic[2]), 6]] as const) {
    side.pane('#8f9290', m - 1.4, m + 1.4, 0, 2.7, 0.04)
    side.pane(gray, m - 1.25, m + 1.25, 0.1, 2.55, 0.06)
    t.quad('#3f6fae', side.at(m - 1.9, 2.8, 1.7), side.at(m + 1.9, 2.8, 1.7), side.at(m + 1.9, 3.7), side.at(m - 1.9, 3.7))
    side.pane('#3f6fae', m - 1.9, m + 1.9, 2.55, 2.8, 1.7)
  }
  packaged(t, line('59.4,-1561.6 56.2,-1564.4 53.8,-1561.8 57,-1559'), 6.1, 7.7)
  packaged(t, line('38,-1541.6 41.2,-1538.6 43.2,-1540.8 40,-1543.8'), 6.1, 7.6)
}

// ---------------------------------------------------------------------------------------------
// The small things: the footbridge over the lane, the glass canopy of the drop-off, a shed, and the site of the new tower.
function footbridge(model: Model, id: number) {
  const t = group(model, 'Footbridge • ' + id, id)
  // An enclosed bridge at the second floor, with the lane open under it: its deck is 5.4 m up (its underside is not in the lidar; estimated).
  const [a, b, c, d] = line('-120.5,-1833.6 -110.3,-1899.3 -113.4,-1899.8 -123.5,-1834.1')
  const [foot, top] = [5.2, 9]
  t.quad(paint.soffit, [...a, foot], [...b, foot], [...c, foot], [...d, foot])
  for (const [p, q] of [[a, b], [c, d]] as [XY, XY][]) {
    const s = front(t, paint.pier, p, q, foot, top, [{ z: 6.6, high: 1.5, wide: 3.4, pace: 3.9, lights: 3 }])
    s.block(paint.pier, 0, s.long, foot - 0.25, foot + 0.35, 0.12)
  }
  front(t, paint.pier, b, c, foot, top)
  level(t, paint.roof, [a, b, c, d], top - 0.1)
  parapet(t, [a, b, c, d], top - 0.1, top, paint.kerb, paint.pier, 0.2, false)
  for (const k of [0.42, 0.62, 0.82, 0.985]) for (const [p, q] of [[a, b], [d, c]] as const) column(t, between(between(p, q, k), between(a, c, 0.5), 0), 0.7, 0, foot, paint.concrete)
}
/** What stands over the drives and the terraces: the fan of glass at the drop-off, a flat canopy of glass on the other side of the south wing, the white frame between the fan and the wing, and the glass roof on the terrace of the south wings. */
function dropOff(model: Model, id: number) {
  const t = group(model, 'Drop-off canopies • ' + id, id)
  const [white, lead, plate] = ['#e4e4de', '#b3b9b0', '#cfccc1']
  /** Glass between four corners, two at the wall or the drive and two at the far end, in a grid of thin bars. */
  const sheet = (q: [V, V, V, V], across: number, down: number, bars = lead, rim = white) => {
    const mix = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
    t.quad(paint.pane, q[0], q[1], q[2], q[3])
    t.quad(shaded(paint.pane, -0.12), ...([q[3], q[2], q[1], q[0]].map(([x, y, z]): V => [x, y, z - 0.05]) as [V, V, V, V]))
    for (let i = 0; i <= across; i++) strip(t, i % across ? bars : rim, mix(q[0], q[1], i / across), mix(q[3], q[2], i / across), i % across ? 0.06 : 0.1)
    for (let i = 0; i <= down; i++) strip(t, i % down ? bars : rim, mix(q[0], q[3], i / down), mix(q[1], q[2], i / down), i % down ? 0.06 : 0.1)
  }
  const at = (s: string, z: number[]) => line(s).map((p, i): V => [...p, z[i % z.length]])
  /**
   * The fan over the drive: seven blades of glass from the wing round to the walk, each with a solid pale slab at its outer
   * end, a lower slab between every two of those, and a ladder of bars in the gaps between the blades (aerial, lidar).
   */
  const blades = [
    '-107.2,-1722.5 -104.3,-1721.6 -102.2,-1728 -105.3,-1728.7', '-103.8,-1721.5 -101.5,-1720.1 -98.4,-1725.9 -101.3,-1727.3',
    '-101.2,-1719.8 -99,-1718.1 -94.8,-1723.4 -96.8,-1725', '-98.7,-1717.7 -96.7,-1715.6 -92,-1720.1 -93.7,-1722.2',
    '-96.5,-1715.4 -94.9,-1713 -89.6,-1716.5 -90.9,-1719', '-94.8,-1712.9 -93.6,-1710 -87.9,-1712.4 -88.8,-1715.2',
    '-93.8,-1709.7 -93.3,-1706.8 -86.8,-1708.2 -87.3,-1711',
  ].map((s) => at(s, [6.8, 6.8, 6.3, 6.3]) as [V, V, V, V])
  const past = (a: V, b: V, by: number, z: number): V => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [b[0] + ((b[0] - a[0]) / long) * by, b[1] + ((b[1] - a[1]) / long) * by, z]
  }
  for (const [i, q] of blades.entries()) {
    sheet(q, 3, 8)
    const flat = (list: V[]) => list.map(([x, y]): XY => [x, y])
    t.slab(plate, flat([past(q[0], q[3], 0.05, 0), past(q[1], q[2], 0.05, 0), past(q[1], q[2], 3.4, 0), past(q[0], q[3], 3.4, 0)]), 5.7, 6.1)
    const next = blades[i + 1]
    if (!next) continue
    for (let k = 1; k <= 6; k++) {
      const [a, b] = [[q[1], q[2]], [next[0], next[3]]].map(([m, n]): V => [m[0] + ((n[0] - m[0]) * k) / 7, m[1] + ((n[1] - m[1]) * k) / 7, m[2] + ((n[2] - m[2]) * k) / 7])
      strip(t, white, a, b, 0.09)
    }
    t.slab(shaded(plate, -0.12), flat([past(q[1], q[2], -0.7, 0), past(q[1], q[2], 2.6, 0), past(next[0], next[3], 2.6, 0), past(next[0], next[3], -0.7, 0)].reverse()), 4.9, 5.2)
    // A post stands in every second gap, under the bar that carries the blades.
    if (i % 2 === 0) t.rod(white, [...between(flat([q[2]])[0], flat([next[3]])[0], 0.5), 0], [...between(flat([q[2]])[0], flat([next[3]])[0], 0.5), 6.2], 0.16, 0.16, 7)
    t.rod(white, [q[3][0], q[3][1], 6.1], [next[3][0], next[3][1], 6.1], 0.1, 0.1, 5)
  }
  for (const [x, y] of [blades[6][1], blades[6][2], blades[0][3]]) t.rod(white, [x, y, 0], [x, y, 6.2], 0.16, 0.16, 7)
  // On the other side of the wing: two blades with a ladder between them, and posts at the corners.
  const pair = ['-145,-1733.4 -142.3,-1733.9 -141,-1726.6 -143.7,-1725.9', '-140.5,-1734.1 -137.5,-1734.3 -137.9,-1726.3 -140.6,-1726.6'].map((s) => at(s, [6.45, 6.45, 7.05, 7.05]) as [V, V, V, V])
  for (const q of pair) {
    sheet(q, 3, 8)
    for (const [x, y, z] of q) t.rod(white, [x, y, 0], [x, y, z - 0.05], 0.12, 0.12, 7)
  }
  for (let k = 0; k <= 6; k++) {
    const [a, b] = [[pair[0][1], pair[0][2]], [pair[1][0], pair[1][3]]].map(([m, n]): V => [m[0] + ((n[0] - m[0]) * k) / 6, m[1] + ((n[1] - m[1]) * k) / 6, m[2] + ((n[2] - m[2]) * k) / 6])
    strip(t, white, a, b, 0.09)
  }
  // The roof over the terrace beside the south wings: one plain sheet with hardly a bar to be seen, and tan gutters at both ends.
  const terrace = at('-42.4,-1728.3 -33.4,-1720.8 -30.7,-1723.9 -39.9,-1731.1', [5.25]) as [V, V, V, V]
  sheet(terrace, 7, 2, shaded(paint.pane, 0.1), shaded(paint.pane, 0.16))
  for (const [p, q] of [[terrace[0], terrace[3]], [terrace[1], terrace[2]]]) strip(t, '#8a8172', p, q, 0.34, 0.05)
  for (const [x, y, z] of terrace) t.rod(white, [x, y, 0], [x, y, z - 0.05], 0.13, 0.13, 7)
  // Between the fan and the wing a low roof of dull panels runs along the wall under white bars, and a solid one goes on from it (lidar; the bars are on the aerial).
  const [l, r]: V[][] = [at('-107.6,-1726.4 -106.1,-1737', [5]), at('-104.4,-1728.4 -101.9,-1737', [5])]
  t.quad('#8f918a', l[0], r[0], r[1], l[1])
  t.quad(paint.soffit, ...([l[1], r[1], r[0], l[0]].map(([x, y, z]): V => [x, y, z - 0.06]) as [V, V, V, V]))
  const bar = (a: V, b: V, r = 0.1) => t.rod(white, a, b, r, r, 4)
  for (const [a, b] of [l, r]) {
    bar([a[0], a[1], 5.1], [b[0], b[1], 5.1])
    for (const [x, y] of [a, b]) t.rod(white, [x, y, 0], [x, y, 5.1], 0.13, 0.13, 7)
  }
  for (let i = 0; i <= 6; i++) bar([...between([l[0][0], l[0][1]], [l[1][0], l[1][1]], i / 6), 5.15], [...between([r[0][0], r[0][1]], [r[1][0], r[1][1]], i / 6), 5.15], 0.07)
  t.slab(plate, line('-106,-1737.1 -101.9,-1737.1 -100.2,-1742 -105.4,-1742.2'), 5.35, 5.7)
  // Bare frames for shade, bars that cross over posts: one on the terrace by the low building, one in the garden west of the south tower.
  for (const [h, ...bars] of [[4.7, [-46.5, 1694.5, -40.4, 1701.2], [-44.6, 1702.6, -40.6, 1693.8]], [5.1, [-173.2, 1671.6, -159.6, 1675.6], [-170.6, 1677.4, -163.4, 1667.8]]] as [number, ...[number, number, number, number][]][])
    for (const [x0, y0, x1, y1] of bars) {
      bar([x0, y0, h], [x1, y1, h], 0.12)
      for (const [x, y] of [[x0, y0], [x1, y1]]) t.rod(white, [x, y, 0], [x, y, h], 0.12, 0.12, 7)
    }
}
function shed(model: Model, id: number) {
  seawall(group(model, 'Seawall • ' + id, id, wallSeen), westShore)
  const t = group(model, 'Tank shed • ' + id, id)
  mass(t, { ring: '-107.6,-1889.3 -111.5,-1889.8 -110.8,-1895.3 -107.1,-1894.8', deck: 4.4, top: 4.65, wall: paint.pier, rows: [{ z: 0.1, high: 2.4, wide: 1.6, pace: 3, made: 'louver' }] })
}
function links(model: Model, id: number, o: { ring: string; top: number }) {
  const t = group(model, 'Link • ' + id, id)
  const ring = line(o.ring)
  t.slab(paint.pier, ring, o.top - 0.45, o.top, paint.roof)
  for (const p of grown(ring, -0.4)) column(t, p, 0.4, 0, o.top - 0.45, paint.pier)
}
/**
 * The Taneja Tower at the tip, as it stands in 2026: its frame is up and it is being closed in.
 *
 * Measured, by the lidar of January 2025: the columns of its ground floor on a grid of 9.2 m, 7.8 m tall, and the masts of
 * two tower cranes. On record: a plaza floor with twelve floors over it, topped out in April 2026, 534,000 to 565,000
 * square feet, both cranes still standing in August 2026. Estimated from these: that it goes one bay farther east than the
 * columns that stood in 2025, which gives it the area on record, and 4.4 m for each of its floors, which puts the roof at
 * 60.6 m. No height is published and no licensed picture shows it, so the glass is plain and gray. How far up each bay has
 * been closed, the two cores behind it, the hoist, the fence with its gate and all that stands in the yard are guesses as
 * well: they are what such a site ordinarily has, put where there is room (DECISIONS.md, "The hospital is drawn by hand
 * from its lidar").
 */
const [plaza, storey, over, southeast] = [7.8, 4.4, 12, [-56, 1880] as XY]
export const tanejaTop = plaza + storey * over
/** A place in the tower: along its grid to the east and across it to the north, from the column at its southeast corner. */
const inTower = (u: number, v: number): XY => [southeast[0] + u * 0.9864 + v * 0.1644, southeast[1] - u * 0.1644 + v * 0.9864]
/**
 * Its outline. The southwest corner is left out: a tank shed stood there in 2025, and no column. The northeast corner is cut
 * off along the river, 5 m behind the seawall: the last column of 2025 before the river stands 15 m short of it, so how the
 * building ends there is estimated, and a square corner would leave no ground between it and the water.
 */
const plan: XY[] = [[-39, -1.4], [10.6, -1.4], [10.6, 44.7], [3.4, 50.6], [-66, 50.6], [-66, 7.6], [-39, 7.6]]
export const tanejaRing = plan.map(([u, v]) => inTower(u, v))
/** Its two cores of concrete, for the stairs and the lifts: a corner in the grid, and their size. */
const cores: [u: number, v: number, wide: number, deep: number][] = [[-44, 22, 9, 12], [-12, 24, 12, 9]]
/**
 * How many floors of each bay are glazed, along each side of the outline: the glaziers work round the building, ahead on the
 * river side and behind where the hoist runs up the west side, so the edge of the glass goes up and down from bay to bay.
 */
const glazed = [[7, 8, 8, 9, 9], [9, 9, 8, 9, 8], [8], [8, 7, 8, 7, 7, 6, 6, 5], [5, 4, 0, 0, 5], [5, 6, 6], [6]]
function taneja(model: Model, id: number) {
  const t = group(model, 'Taneja Tower, being built • ' + id, id, { source: 'USGS lidar, FL Hillsborough Pinellas B24', date: '2026', confidence: 'estimated', basis: 'Columns, their grid and the crane masts as measured in January 2025. Thirteen floors and the topping out of April 2026 are on record. Its height, about 61 m, its east edge, its glass and how far it has come, the cores, the hoist, the fence and what stands in the yard are estimated.' })
  // It opens in 2028: no window of it is lit before.
  t.part.vacant = true
  // The ground is made up: 0.6 m over the lawns beside it (lidar), and still a building site.
  const earth = '#b0a38a', frame = '#c3beb2', edge = '#cbc7bc', raw = '#b3aea2', under = '#8b877d', studs = '#a9adab', spandrel = '#5a6a70', mullion = '#9aa3a2', guard = '#d08a3c'
  t.part.finish = { ...finish, [earth]: 'sand', [frame]: 'concrete', [edge]: 'concrete', [raw]: 'concrete', [spandrel]: 'glass', [mullion]: 'metal', '#b0884f': 'wood', '#6f858b': 'glass', '#dcd8cd': 'metal', '#b5533f': 'metal' }
  const made = line('-160.6,-1887.6 -167.4,-1899.4 -155.8,-1912 -146.8,-1924.4 -137.8,-1931.4 -127.8,-1943.8 -118.8,-1950.4 -106.9,-1965 -96,-1970.8 -84.2,-1970.4 -72.4,-1963.6 -61.4,-1953.6 -52.4,-1941.6 -41.4,-1930.6 -34.4,-1920.8 -30.2,-1911.8 -29,-1890.2 -30.4,-1876 -55,-1881 -99,-1887 -123,-1889')
  const pad = turnOf(made) > 0 ? made : [...made].reverse()
  hoop(t, shaded(earth, -0.05), pad, 0.07, grown(pad, -1.2), 0.6)
  level(t, earth, grown(pad, -1.2), 0.6)
  const ring = turnOf(tanejaRing) > 0 ? tanejaRing : [...tanejaRing].reverse()
  level(t, raw, grown(ring, 0.6), 0.64)
  const at = (k: number) => (k ? plaza + storey * (k - 1) : 0.62)
  const back = grown(ring, -1.1)
  const sides = ring.map((a, i) => {
    const s = new Side(t, a, ring[(i + 1) % ring.length])
    const counts = glazed[i]
    return { s, counts, wide: s.long / counts.length }
  })
  const lowest = Math.min(...glazed.flat())
  for (let k = 1; k <= over + 1; k++) {
    const [foot, top] = [at(k - 1), at(k)]
    const open = k === 1 || k - 1 > lowest
    // The slab: its edge all round, and where the floor over or under it is open, its top and its underside.
    hoop(t, edge, ring, top - 0.42, ring, top)
    if (open) level(t, under, [...ring].reverse(), top - 0.42)
    if (open && k > 1) level(t, raw, ring, foot + 0.006)
    for (const { s, counts, wide } of sides) counts.forEach((most, j) => {
      if (k === 1) return
      const [l, r] = [wide * j, wide * (j + 1)]
      if (k - 1 <= most) {
        // Glass from slab to slab, with an opaque pane before the edge of the floor, in units of about 2.3 m.
        const n = Math.max(2, Math.round(wide / 2.3))
        s.pane(mullion, l, r, foot - 0.44, top - 0.42, 0.13)
        for (let q = 0; q < n; q++) {
          const [p0, p1] = [l + ((r - l) * q) / n + 0.05, l + ((r - l) * (q + 1)) / n - 0.05]
          s.pane(spandrel, p0, p1, foot - 0.38, foot + 0.72, 0.15)
          s.pane(gray, p0, p1, foot + 0.8, top - 0.48, 0.15)
        }
        if (k - 1 === most) {
          t.quad(mullion, s.at(l, top - 0.42, 0), s.at(r, top - 0.42, 0), s.at(r, top - 0.42, 0.13), s.at(l, top - 0.42, 0.13))
        }
        for (const [m, next] of [[l, counts[j - 1]], [r, counts[j + 1]]]) if (next !== undefined && next < k - 1) t.quad(mullion, s.at(m, foot - 0.44, 0), s.at(m, foot - 0.44, 0.13), s.at(m, top - 0.42, 0.13), s.at(m, top - 0.42, 0))
      } else {
        // Not closed yet: the first floors over the glass have their brackets and a frame of studs, the rest a rail with a net.
        if (k - 2 === most && most) for (let q = 0; q <= 5; q++) s.pane(studs, l + (wide * q) / 5 - 0.05, l + (wide * q) / 5 + 0.05, foot, q % 5 ? foot + 1.3 : top - 0.42, -0.1)
        for (const z of [0.5, 1.05]) s.pane(guard, l, r, foot + z, foot + z + 0.07, -0.05)
        for (let q = 0; q < 4; q++) s.pane(guard, l + (wide * q) / 4 - 0.035, l + (wide * q) / 4 + 0.035, foot, foot + 1.12, -0.06)
        s.pane('#c79a62', l, r, foot, foot + 0.16, -0.04)
      }
    })
  }
  // The columns: round the edge, and on the grid of 9.2 m inside it, from the ground to the roof.
  for (const [i, a] of back.entries()) {
    const b = back[(i + 1) % back.length]
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9.2)
    for (let k = 0; k < Math.max(1, n); k++) column(t, between(a, b, k / Math.max(1, n)), 0.85, 0.6, tanejaTop - 0.42, frame)
  }
  const inner = grown(ring, -4)
  for (let u = -55.2; u < 9; u += 9.2) for (let v = 9.2; v < 48; v += 9.2) {
    const inCore = cores.some(([cu, cv, cw, cd]) => u > cu - 1 && u < cu + cw + 1 && v > cv - 1 && v < cv + cd + 1)
    if (!inCore && holds(inner, inTower(u, v))) column(t, inTower(u, v), 0.85, 0.6, tanejaTop - 0.42, frame)
  }
  // The cores, seen through the open floors, with a door to each of them, and a floor over the roof.
  for (const [u, v, wide, deep] of cores) {
    const core = [inTower(u, v), inTower(u + wide, v), inTower(u + wide, v + deep), inTower(u, v + deep)]
    const doors = [0, ...Array.from({ length: over + 1 - lowest }, (_, k) => lowest + k)].map((k): Row => ({ z: at(k) + 0.05, high: 2.4, wide: 1.5, at: [3, 6.4], made: 'open' }))
    core.forEach((a, i) => front(t, '#a5a096', a, core[(i + 1) % 4], 0.6, tanejaTop, doors))
    mass(t, { ring: core, foot: tanejaTop, deck: tanejaTop + 4.6, top: tanejaTop + 4.9, wall: '#beb9ad', roof: '#aeaba2', rows: [{ z: tanejaTop + 0.1, high: 2.2, wide: 1.2, at: [2.4], made: 'open' }] })
    // Rods stand out of the top of the walls where the next pour would go on.
    for (const [i, a] of core.entries()) for (let k = 0; k < 7; k++) t.rod('#8a5f45', [...between(a, core[(i + 1) % 4], (k + 0.5) / 7), tanejaTop + 4.8], [...between(a, core[(i + 1) % 4], (k + 0.5) / 7), tanejaTop + 5.7], 0.05, 0.05, 3)
  }
  onRoof(t, ring)
  hoist(t, sides[4].s)
  // What waits on the open floors near the edge: bundles of studs, boards, crates.
  for (const [k, u, v, long, kind] of [[8, -20, 45.4, 3, 0], [9, -34, 46.4, 3.6, 1], [10, -50, 44.4, 3, 2], [11, -12, 46, 3.6, 0], [12, -42, 46, 3, 1], [9, 5.6, 14, 3, 2], [10, 6, 30, 3.6, 0], [11, 5.4, 40, 3, 1], [12, 6, 8, 3, 2], [7, -60, 14, 3, 0], [8, -61, 41, 3.6, 1], [10, -60.6, 20, 3, 0], [11, -61, 42, 3, 2], [9, -14, 3, 3.6, 1], [10, 2, 3.4, 3, 0], [12, -26, 3.2, 3, 0]] as const) pile(t, inTower(u, v), at(k - 1), long, kind, u > 0 || u < -58 ? 90 : 0)
  yard(t, pad)
  // Two tower cranes on the masts the lidar has. Both are taller than the frame by now, and which way they point is a guess.
  for (const [x, z, high, way] of [[-124, -1907, tanejaTop + 13, 0.5], [-27.5, -1899.5, tanejaTop + 22, 2.6]] as const) crane(t, [x, -z], high, way)
}
/** The roof of the frame: a curb round it, half of the membrane laid over pale boards, and the steel of the house for the plant. */
function onRoof(t: Tools, ring: XY[]) {
  const top = tanejaTop
  level(t, '#aaa69b', ring, top)
  hoop(t, '#c3beb2', ring, top, ring, top + 0.75)
  hoop(t, '#d2cec3', ring, top + 0.75, grown(ring, -0.3), top + 0.75)
  hoop(t, '#a9a599', grown(ring, -0.3), top + 0.75, grown(ring, -0.3), top)
  for (const z of [1.3, 1.75]) hoop(t, '#d08a3c', grown(ring, -0.15), top + z, grown(ring, -0.15), top + z + 0.06)
  for (const [i, a] of ring.entries()) {
    const s = new Side(t, a, ring[(i + 1) % ring.length])
    for (let m = 1; m < s.long; m += 3) s.pane('#d08a3c', m - 0.035, m + 0.035, top + 0.75, top + 1.8, -0.15)
  }
  const q = (u: number, v: number): XY => inTower(u, v)
  const sheet = (color: string, u0: number, v0: number, u1: number, v1: number, z: number) => level(t, color, [q(u0, v0), q(u1, v0), q(u1, v1), q(u0, v1)], top + z)
  sheet('#cfc8a8', -30, 0, 9.4, 21, 0.05)
  sheet(paint.pale, -14, 0, 9.4, 21, 0.09)
  sheet(paint.pale, -30, 0, -14, 9, 0.09)
  for (let k = 0; k < 5; k++) t.rod('#e4e2da', [...q(-26 + k * 1.1, 13), top + 0.35], [...q(-26 + k * 1.1, 15.2), top + 0.35], 0.24, 0.24, 6)
  // The frame of the house for the plant: posts, beams and the joists of one bay, in the red of steel that has only its first coat.
  const steel = '#7f5445'
  const [us, vs] = [[-31, -24, -17], [27, 34.5, 42]]
  for (const u of us) for (const v of vs) column(t, q(u, v), 0.34, top, top + 5.4, steel)
  const beam = (a: XY, b: XY, z: number, r = 0.2) => t.rod(steel, [...a, top + z], [...b, top + z], r, r, 4)
  for (const u of us) beam(q(u, vs[0]), q(u, vs[2]), 5.4)
  for (const v of vs) beam(q(us[0], v), q(us[2], v), 5.4)
  for (let k = 1; k < 5; k++) beam(q(-31 + k * 1.4, 34.5), q(-31 + k * 1.4, 42), 5.45, 0.1)
  beam(q(-31, 27), q(-24, 27), 0.3), beam(q(-31, 27), q(-24, 27), 5)
  packaged(t, [q(-55, 40), q(-47, 40), q(-47, 43.6), q(-55, 43.6)], top + 0.35, top + 3, { tone: '#c9ccc6' })
  for (const [u, v, long, kind] of [[-56, 14, 3.6, 0], [-52, 14, 3.6, 1], [-6, 42, 3.6, 2], [0, 42, 3, 0], [-58, 30, 3, 1]] as const) pile(t, q(u, v), top, long, kind, 0)
}
/** The hoist on the west side: a mast of lattice tied to the floors, a cage on each side of it, and at every floor a landing with its gate. */
function hoist(t: Tools, s: Side) {
  const m = s.long * 0.5,
    [out, wide] = [2.2, 0.7]
  const [paintwork, bare] = ['#c98b2f', '#a4a9a6']
  const high = tanejaTop + 5
  const leg = (k: number, z: number): V => s.at(m + (k === 1 || k === 2 ? wide / 2 : -wide / 2), z, out + (k > 1 ? wide / 2 : -wide / 2))
  for (let k = 0; k < 4; k++) t.rod(paintwork, leg(k, 0.6), leg(k, high), 0.07, 0.07, 3)
  for (let i = 0, z = 0.6; z + 2.2 < high; z += 2.2, i++) for (let k = 0; k < 4; k++) t.rod(paintwork, leg(i % 2 ? (k + 1) % 4 : k, z), leg(i % 2 ? k : (k + 1) % 4, z + 2.2), 0.04, 0.04, 3)
  const box = (color: string, m0: number, m1: number, z0: number, z1: number, d0: number, d1: number) => {
    s.block(color, m0, m1, z0, z1, d1, d0)
    s.pane(color, m0, m1, z0, z1, d0)
  }
  // The cages: one up at the tenth floor, one at the foot.
  for (const [side, z] of [[-1, plaza + storey * 8 + 0.1], [1, 1]] as const) {
    const [a, b] = side < 0 ? [m - 2.05, m - 0.5] : [m + 0.5, m + 2.05]
    box('#d9a441', a, b, z, z + 2.5, 0.75, 3.7)
    for (const h of [0.9, 1.7]) s.pane('#5b5f60', a + 0.12, b - 0.12, z + h, z + h + 0.55, 3.72)
    box('#6b6f70', a + 0.3, b - 0.3, z + 2.5, z + 2.95, 1.2, 2.6)
  }
  for (let k = 0; k <= over; k++) {
    const z = plaza + storey * k
    box('#b0884f', m - 2.1, m + 2.1, z - 0.16, z, 0, 0.7)
    for (const a of [m - 2.05, m + 0.45]) for (const h of [0.1, 0.6, 1.1, 1.6, 2]) s.pane('#d08a3c', a, a + 1.6, z + h, z + h + 0.08, 0.66)
    for (const a of [m - 2.05, m - 0.45, m + 0.45, m + 2.05]) s.pane('#d08a3c', a - 0.04, a + 0.04, z, z + 2.1, 0.66)
    if (k % 2 === 0) for (const e of [-1, 1]) t.rod(bare, s.at(m + e * 1.2, z - 0.25, 0), s.at(m + e * 0.35, z - 0.25, out - 0.35), 0.06, 0.06, 3)
  }
  // The fence round its foot.
  for (const [a, b] of [[m - 2.8, m + 2.8]]) {
    for (const h of [0.2, 1.1, 2]) s.pane(bare, a, b, 0.6 + h, 0.68 + h, 4.6)
    for (let k = 0; k <= 6; k++) s.pane(bare, a + ((b - a) * k) / 6 - 0.03, a + ((b - a) * k) / 6 + 0.03, 0.6, 2.7, 4.6)
  }
}
/** A stack of what a building site is made of, turned by degrees: 0 studs in a bundle, 1 boards on battens, 2 a crate. */
function pile(t: Tools, [x, y]: XY, z: number, long: number, kind: 0 | 1 | 2, turn = 0) {
  const a = (turn * Math.PI) / 180 - 0.165
  const [c, s] = [Math.cos(a), Math.sin(a)]
  const q = (u: number, v: number): XY => [x + u * c - v * s, y + u * s + v * c]
  const box = (color: string, u0: number, u1: number, v0: number, v1: number, z0: number, z1: number, lid = color) => t.slab(color, [q(u0, v0), q(u1, v0), q(u1, v1), q(u0, v1)], z + z0, z + z1, lid)
  const h = long / 2
  for (const u of [-h * 0.6, h * 0.6]) box('#7a6247', u - 0.08, u + 0.08, -0.62, 0.62, 0, 0.14)
  if (kind === 0) box('#aab0ae', -h, h, -0.55, 0.55, 0.14, 0.75, '#bcc1be')
  else if (kind === 1) box('#cbb88a', -h, h, -0.6, 0.6, 0.14, 0.7, '#d8c89d'), box('#cbb88a', -h * 0.96, h * 0.9, -0.55, 0.6, 0.78, 1.25, '#d8c89d')
  else box('#b0884f', -h * 0.8, h * 0.8, -0.6, 0.6, 0.14, 1.5, '#a07a45')
}
/** The yard west of the tower and the ground round it: a fence with a gate on the lane, cabins, trucks, and what is stacked there. */
function yard(t: Tools, pad: XY[]) {
  const z = 0.6
  const q = inTower
  // The fence stands on the edge of the made ground, bulging round the foot of the eastern crane and along the south side,
  // where the frame has come out over that edge, and is closed with green netting.
  const [net, tube] = ['#6d7f70', '#b4b8b4']
  const fence = grown(pad, -1.3).flatMap((p): XY[] =>
    Math.abs(p[0] + 31.6) < 3 && Math.abs(p[1] - 1890) < 4 ? [[-22.6, 1894], [-22.6, 1905.6]] : Math.abs(p[0] + 54.8) < 2 && Math.abs(p[1] - 1882.3) < 2 ? [[-96.4, 1883.2], [-45, 1874.9]] : [p])
  const gate: XY = [-146, 1890.6]
  for (const [i, a] of fence.entries()) {
    const b = fence[(i + 1) % fence.length]
    const s = new Side(t, a, b)
    // The gate is a gap of eight metres in the side along the lane, with its two leaves swung in.
    const [ux, uy] = [(b[0] - a[0]) / s.long, (b[1] - a[1]) / s.long]
    const g = (gate[0] - a[0]) * ux + (gate[1] - a[1]) * uy
    const near = Math.abs((gate[0] - a[0]) * -uy + (gate[1] - a[1]) * ux)
    const gap = g > 4 && g < s.long - 4 && near < 3
    for (const [m0, m1] of gap ? [[0, g - 4], [g + 4, s.long]] : [[0, s.long]]) {
      s.pane(net, m0, m1, 0.45, 2.15, 0)
      s.pane(tube, m0, m1, 2.15, 2.22, 0)
      const n = Math.max(1, Math.round((m1 - m0) / 3.2))
      for (let k = 0; k <= n; k++) s.pane(tube, m0 + ((m1 - m0) * k) / n - 0.045, m0 + ((m1 - m0) * k) / n + 0.045, 0.1, 2.3, 0.03)
    }
    if (!gap) continue
    for (const [m, way] of [[g - 4, -1], [g + 4, 1]]) {
      const from = s.at(m, 0)
      const to = s.at(m + way * 0.9, 0, -3.7)
      const leaf = new Side(t, [from[0], from[1]], [to[0], to[1]])
      for (const h of [0.25, 1.15, 2.05]) leaf.pane(tube, 0, leaf.long, z + h - 0.3, z + h - 0.22, 0)
      for (let k = 0; k <= 4; k++) leaf.pane(tube, (leaf.long * k) / 4 - 0.035, (leaf.long * k) / 4 + 0.035, 0.4, 2.45, 0)
      post(s, m, 0, 0.18, 0.18, 0.1, 2.7, tube)
    }
  }
  // Tracks worn from the gate to the foot of the hoist and round the north side.
  const worn = '#a08f74'
  for (const [pts, w] of [[[q(-91, -5.6), q(-91, 9), q(-83, 21), q(-73, 31)], 5.4], [[q(-83, 21), q(-84, 33), q(-72, 50), q(-60, 58), q(-26, 58.4)], 4.6]] as [XY[], number][]) {
    const [l, r] = [grown(pts, w / 2, true), grown(pts, -w / 2, true)]
    for (let i = 0; i + 1 < pts.length; i++) t.quad(worn, [...l[i], z + 0.02], [...l[i + 1], z + 0.02], [...r[i + 1], z + 0.02], [...r[i], z + 0.02])
  }
  // The cabins of the site office, two on two, with their stair, and a row of small ones beside them.
  const box = (color: string, u0: number, v0: number, u1: number, v1: number, z0: number, z1: number, lid = color) => t.slab(color, [q(u0, v0), q(u1, v0), q(u1, v1), q(u0, v1)], z + z0, z + z1, lid)
  for (const [u, floor] of [[-101.6, 0], [-98.2, 0], [-101.6, 2.9], [-98.2, 2.9]] as const) {
    box('#dcdad0', u, -2, u + 3.2, 10, floor + 0.25, floor + 2.9, '#e8e6dd')
    const s = new Side(t, q(u + 3.2, -2), q(u + 3.2, 10))
    if (u > -100) for (const m of [1.8, 5.2, 8.6]) s.pane(m === 5.2 && !floor ? '#7d8487' : '#3b4a52', m - (m === 5.2 && !floor ? 0.5 : 0.75), m + (m === 5.2 && !floor ? 0.5 : 0.75), z + floor + (m === 5.2 && !floor ? 0.3 : 1.2), z + floor + 2.35, 0.03)
    if (u > -100) s.pane('#8f9490', 0, 12, z + floor + 2.72, z + floor + 2.9, 0.03)
  }
  steps(t, [...q(-94.4, 1), z + 0.1], [...q(-94.4, 6), z + 3.1], 1)
  for (let k = 0; k < 5; k++) box(k % 2 ? '#4f7f8c' : '#5d8a94', -99.4 + k * 1.35, 11, -98.2 + k * 1.35, 12.2, 0, 2.2, '#dfe2dd')
  // Boxes for scrap and for tools.
  for (const [u, v, color] of [[-75, 34.6, '#4a6456'], [-75, 41.6, '#8c4a35'], [-95.4, 17.4, '#5b6f80']] as const) {
    const ring = [q(u, v), q(u + 2.4, v), q(u + 2.4, v + 6), q(u, v + 6)]
    hoop(t, color, ring, z + 0.15, ring, z + 1.9)
    const lined = grown(ring, -0.1)
    hoop(t, color, ring, z + 1.9, lined, z + 1.9)
    hoop(t, shaded(color, -0.35), [...lined].reverse(), z + 1.2, [...lined].reverse(), z + 1.9)
    level(t, '#8d7f69', lined, z + 1.35)
  }
  // Stacks: steel for the slabs, timber, tables of formwork, crates of glass on edge, blocks.
  for (const [u, v] of [[-90.6, 22.4], [-88.5, 23.6]] as const) {
    for (let k = 0; k < 5; k++) t.rod('#8a5f45', [...q(u - 0.6 + k * 0.3, v - 1.1), z + 0.3], [...q(u - 0.6 + k * 0.3, v + 7), z + 0.3], 0.13, 0.13, 4)
    for (const e of [0.5, 5]) box('#7a6247', u - 0.9, v + e, u + 0.9, v + e + 0.16, 0, 0.18)
  }
  for (const [u, v, long, kind, turn] of [[-79, 38, 4.8, 1, 0], [-79, 40.4, 4.8, 1, 0], [-86.5, 17.4, 4.2, 0, 90], [-52, 63.4, 4.8, 1, 0], [-45, 63.8, 4.8, 1, 0], [-37.6, 63, 4.2, 0, 0], [16.4, 22, 4.8, 1, 90], [16.8, 30, 4.2, 0, 90], [16.4, 38, 3.6, 2, 90], [-60, 11.4, 3.6, 2, 0], [-24, 4, 4.2, 1, 0], [-8, 12, 3.6, 0, 90], [-30, 44, 3.6, 2, 0]] as const) pile(t, q(u, v), z, long, kind, turn)
  for (let k = 0; k < 4; k++) box('#b0884f', -31 + k * 5.8, 53 - k * 0.1, -26 + k * 5.8, 55.4 - k * 0.1, 0.1 + (k % 2) * 0.1, 0.9 + (k % 3) * 0.35, '#c29a5e')
  const crate = (u: number, v: number) => {
    // Panes on edge that lean from both sides on a frame of timber.
    for (const e of [-1, 1]) t.quad('#6f858b', [...q(u, v + e * 0.75), z + 0.3], [...q(u + 3.2, v + e * 0.75), z + 0.3], [...q(u + 3.2, v + e * 0.2), z + 2.3], [...q(u, v + e * 0.2), z + 2.3])
    for (const e of [0.1, 3.1]) t.quad('#b0884f', [...q(u + e, v - 0.85), z], [...q(u + e, v + 0.85), z], [...q(u + e, v + 0.15), z + 2.4], [...q(u + e, v - 0.15), z + 2.4])
    box('#7a6247', u, v - 0.9, u + 3.2, v + 0.9, 0.05, 0.3)
  }
  for (const [u, v] of [[-80, 26], [-80, 28.6], [-80, 31.2], [-54, 30]] as const) crate(u, v)
  // Trucks: a mixer at the foot of the tower, a flatbed with glass just inside the gate, a lift, and the pickups of the crews.
  mixer(t, q(-76.6, 6), z, 88)
  flatbed(t, q(-88.4, 5), z, -99)
  for (const [k, v] of [0, 2.9, 5.8, 8.7].entries()) car(t, q(-81.6, v), z, -0.165 + (k % 2 ? Math.PI : 0), k * 3)
  scissor(t, q(-62.6, 44), z, 7.2)
}
/** The chassis of a truck with its cab: `at` gives a place on it, along and across. */
function chassis(t: Tools, [x, y]: XY, z: number, turn: number, long: number, cab: string) {
  const a = (turn * Math.PI) / 180,
    [c, s] = [Math.cos(a), Math.sin(a)]
  const at = (u: number, v: number): XY => [x + u * c - v * s, y + u * s + v * c]
  const box = (color: string, u0: number, u1: number, w: number, z0: number, z1: number, lid = color) => t.slab(color, [at(u0, -w), at(u1, -w), at(u1, w), at(u0, w)], z + z0, z + z1, lid)
  const h = long / 2
  box('#4a4e50', -h, h - 0.4, 0.55, 0.7, 1.05)
  box(cab, h - 2.1, h, 1.2, 0.55, 2.75)
  box('#2f3b42', h - 1.5, h + 0.02, 1.215, 1.6, 2.35)
  for (const u of [-h + 0.9, -h + 2.15, h - 1.1]) for (const v of [-1, 1]) t.rod('#23272a', [...at(u, v * 0.85), z + 0.5], [...at(u, v * 1.2), z + 0.5], 0.5, 0.5, 9)
  return { at, box, h }
}
/** A mixer: its drum lies slanting on the chassis, with a band of red round it, and the chute hangs at the back. */
function mixer(t: Tools, p: XY, z: number, turn: number) {
  const { at, box, h } = chassis(t, p, z, turn, 8.6, '#e6e3da')
  const along = (u: number, up: number): V => [...at(u, 0), z + up]
  t.rod('#dcd8cd', along(h - 2.4, 1.9), along(h - 4.4, 2.3), 0.75, 1.2, 12)
  t.rod('#b5533f', along(h - 4.4, 2.3), along(h - 5, 2.42), 1.2, 1.2, 12)
  t.rod('#dcd8cd', along(h - 5, 2.42), along(-h + 0.6, 3), 1.2, 0.55, 12)
  box('#8d9290', -h - 0.1, -h + 0.7, 0.5, 2.2, 3.1)
  t.quad('#8d9290', [...at(-h, -0.3), z + 2.2], [...at(-h, 0.3), z + 2.2], [...at(-h - 1.5, 0.25), z + 1.2], [...at(-h - 1.5, -0.25), z + 1.2])
}
/** A flatbed with two crates of glass on it. */
function flatbed(t: Tools, p: XY, z: number, turn: number) {
  const { at, box, h } = chassis(t, p, z, turn, 10.4, '#46607a')
  box('#8a7a60', -h - 0.2, h - 2.4, 1.25, 1.05, 1.22, '#a08e70')
  for (const u of [-h + 0.4, -h + 3.8]) {
    for (const e of [-1, 1]) t.quad('#6f858b', [...at(u, e * 0.75), z + 1.3], [...at(u + 3, e * 0.75), z + 1.3], [...at(u + 3, e * 0.15), z + 3.2], [...at(u, e * 0.15), z + 3.2])
    for (const e of [0.05, 2.95]) t.quad('#b0884f', [...at(u + e, -0.85), z + 1.22], [...at(u + e, 0.85), z + 1.22], [...at(u + e, 0.12), z + 3.3], [...at(u + e, -0.12), z + 3.3])
  }
}
/** A lift on crossed arms, its platform up at the glass. */
function scissor(t: Tools, [x, y]: XY, z: number, high: number) {
  const [body, arm] = ['#c98b2f', '#5b5f60']
  t.box(body, x, y, z + 0.35, 1.3, 2.6, 0.7)
  for (const e of [-0.9, 0.9]) t.box('#23272a', x, y + e, z, 1.4, 0.6, 0.6)
  const n = 4
  for (const side of [-0.5, 0.5]) for (let k = 0; k < n; k++) {
    const [z0, z1] = [z + 1.05 + ((high - 1.05) * k) / n, z + 1.05 + ((high - 1.05) * (k + 1)) / n]
    for (const e of [-1, 1]) t.rod(arm, [x + side, y - e * 1.1, z0], [x + side, y + e * 1.1, z1], 0.06, 0.06, 4)
  }
  t.box(body, x, y, z + high, 1.3, 2.8, 0.16)
  const ring: XY[] = [[x - 0.65, y - 1.4], [x + 0.65, y - 1.4], [x + 0.65, y + 1.4], [x - 0.65, y + 1.4]]
  rail(t, ring, z + high + 0.16, body, 1.05, false, 1.4)
}
/** A tower crane: a mast of lattice, a cab, a jib with its hook, and a short arm with the weight. */
function crane(t: Tools, [x, y]: XY, high: number, way: number) {
  const yellow = '#d9b53a'
  t.slab('#bdb9ae', [[x - 3, y - 3], [x + 3, y - 3], [x + 3, y + 3], [x - 3, y + 3]], 0, 0.85)
  const leg = (k: number): XY => [x + (k === 1 || k === 2 ? 0.95 : -0.95), y + (k > 1 ? 0.95 : -0.95)]
  for (let k = 0; k < 4; k++) {
    t.rod(yellow, [...leg(k), 0.6], [...leg(k), high], 0.13, 0.13, 3)
    for (let z = 0.6, i = 0; z + 3.6 < high; z += 3.6, i++) t.rod(yellow, [...leg(i % 2 ? (k + 1) % 4 : k), z], [...leg(i % 2 ? k : (k + 1) % 4), z + 3.6], 0.06, 0.06, 3)
  }
  const [e, n] = [Math.cos(way), Math.sin(way)]
  const p = (m: number, side: number, z: number): V => [x + e * m - n * side, y + n * m + e * side, z]
  const [jib, tail] = [46, -15]
  // A red light at the head and at both ends of the jib.
  for (const at of [p(0, 0, high + 7.3), p(jib, 0, high + 1.6), p(tail, 0, high + 0.6)]) light(alight.cranes, { at: t.point(...at), size: 1.7 })
  // The jib is a beam of three pipes with lacing between them, held by two ties from the head.
  for (const side of [-0.7, 0.7]) t.rod(yellow, p(tail, side, high), p(jib, side, high), 0.09, 0.09, 3)
  t.rod(yellow, p(1.5, 0, high + 1.4), p(jib, 0, high + 1.1), 0.09, 0.09, 3)
  for (let m = 2; m < jib - 2; m += 4) for (const side of [-0.7, 0.7]) {
    t.rod(yellow, p(m, side, high), p(m + 2, 0, high + 1.35), 0.05, 0.05, 3)
    t.rod(yellow, p(m + 2, 0, high + 1.35), p(m + 4, side, high), 0.05, 0.05, 3)
  }
  t.rod(yellow, p(0, 0, high), p(0, 0, high + 7), 0.35, 0.12, 4)
  for (const [m, z] of [[jib * 0.62, 1.3], [tail + 1.5, 0.1]]) t.rod('#5b5f60', p(0, 0, high + 6.8), p(m, 0, high + z), 0.045, 0.045, 3)
  t.box('#8d8a83', x + e * (tail + 2.2), y + n * (tail + 2.2), high - 2.2, 2.2, 2.2, 2.2)
  t.box('#e4e2da', x - n * 1.7 + e, y + e * 1.7 + n, high - 2.3, 1.5, 1.5, 2.1)
  t.rod('#5b5f60', p(jib * 0.55, 0, high), p(jib * 0.55, 0, high - 16), 0.04, 0.04, 3)
  t.box('#3a3d3e', x + e * jib * 0.55, y + n * jib * 0.55, high - 17, 0.6, 0.6, 1)
}

const none = () => undefined
/** The main complex is drawn whole under one id. Its parts keep their own names for whoever reads the exchange. */
function mainModel(model: Model, id: number, tint: Tint, b: SceneBuilding) {
  const all = (to: Model) => {
    pavilion(to, id)
    helipads(to, id, b)
    center(to, id, tint)
    northern(to, id, tint)
    yWing(to, id)
    hospital1927(to, id)
    southern(to, id, tint)
  }
  wings = known
  if (!known.length) {
    listing = true
    all([])
    listing = false
  }
  all(model)
  // The other buildings of the campus stand apart from these wings.
  wings = []
}
const known: typeof wings = []
export const models: Models = {
  'city-392785': mainModel,
  'city-322748': southTower,
  'city-352625': garageNorth,
  'city-778346': garageEast,
  'city-44302': garageSouth,
  'city-224428': plant,
  // The shaft of the plant's north part has a small outline of its own and is drawn with the plant.
  'out--20--1857': none,
  'osm-948831493': entrance,
  'osm-948831498': footbridge,
  'out--93--1722': dropOff,
  'out--109--1892': shed,
  'osm-948831492': (model, id) => links(model, id, { ring: '-59.2,-1723.8 -63,-1724.2 -62.4,-1728.6 -65,-1735.4 -61.8,-1736.6 -58.9,-1729.2', top: 4.15 }),
  // The end of the low building on the street, drawn with it.
  'osm-948831488': none,
  'city-411945': taneja,
}
