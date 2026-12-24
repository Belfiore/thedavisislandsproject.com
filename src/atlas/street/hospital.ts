// Tampa General Hospital and its campus at the north end of the island, drawn by hand from what is recorded of it.
//
// Plan, heights, floors and most window rows: the USGS lidar of January 2025, each wing read on its own and each wall
// looked at from its own side. Roofs, plant, courts and drives: the County aerial of January 2023. Colors and fronts:
// three photographs on Wikimedia Commons, the pavilion on the bay from Bayshore Boulevard (2023) and the east side
// from the water (2009, Tampageneral.JPG), and for what neither shows the default of the building's record. They were
// looked at and are not in the map.
//
// Not photographed are the south and west faces of the older wings, the south tower, the north part of the plant (built
// after 2009), the garages and the lift tower of the helipads: their floors and openings follow the lidar where it shows
// them, and their colors are estimated.
//
// Places are written as the scene has them, "x,z" in metres east and south, and heights are metres over the ground.
import type { SceneBuilding } from '../../content/scene'
import { Tools, type Finish, type Model, type Provenance } from './parts'
import { alcove, grown, hoop, level, parapet, post, slab, wall, type Hole, type XY } from './masonry'
import { exhaust, packaged, run, stack } from './rooftop'
import { Side, shaded } from './house'
import type { V } from './route'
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
  precast: '#d1c4ab', concrete: '#c5c0b1', deck: '#a3a6a3', rib: '#8d8983', kerb: '#d6d1c4',
  roof: '#b3b2aa', pale: '#dedbd0', worn: '#9c9b95', steel: '#b9bcb7', louver: '#33383a', slat: '#4d5354', room: '#2c3133', soffit: '#8b867b',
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
  [paint.plant]: 'block', [paint.wine]: 'block', [paint.rib]: 'metal-seam', [paint.mansard]: 'metal-seam', [paint.shade]: 'metal', [paint.louver]: 'metal', [paint.slat]: 'metal',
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
/** A wall from a to b with its rows of openings. A row that does not fit between its foot and its top is left out. */
function front(t: Tools, color: string, a: XY, b: XY, foot: number, top: number, rows: Row[] = []) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const holes = rows
    .filter((r) => r.z > foot + 0.02 && r.z + r.high < top - 0.05)
    .flatMap((r) => placed(long, r).map((m): [Hole, Row] => [{ m, z: r.z, wide: r.wide, high: r.high, deep: r.deep ?? 0.2 }, r]))
  const s = wall(t, color, a, b, foot, top, holes.map(([h]) => h))
  for (const [h, r] of holes) set(s, h, r)
  return s
}
type Mass = {
  ring: string | XY[]; foot?: number; deck: number; top?: number; wall: string; roof?: string; cope?: string
  /** The openings of every wall, and of single ones by their number round the ring. `null` leaves a wall out: a taller mass hides it. */
  rows?: Row[]; sides?: Record<number, Row[] | null>; feet?: Record<number, number>; bare?: boolean
}
/** Twice the area of a ring: above nothing where it runs counter-clockwise from above. */
export const turnOf = (ring: XY[]) => ring.reduce((n, [x, y], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0)
/** One wing: its walls, its roof, and the parapet round it. */
function mass(t: Tools, o: Mass) {
  const given = typeof o.ring === 'string' ? line(o.ring) : o.ring
  // A ring that runs the other way would show its walls from inside.
  const ring = turnOf(given) > 0 ? given : [...given].reverse()
  const top = o.top ?? o.deck + 0.5
  ring.forEach((a, i) => {
    const rows = o.sides && i in o.sides ? o.sides[i] : o.rows
    if (rows !== null) front(t, o.wall, a, ring[(i + 1) % ring.length], o.feet?.[i] ?? o.foot ?? 0, top, rows)
  })
  if (!o.bare) level(t, o.roof ?? paint.roof, grown(ring, -0.2), o.deck)
  parapet(t, ring, o.deck, top, o.cope ?? paint.kerb, shaded(o.wall, -0.1), 0.35, false)
  return ring
}
/** A box with its four corners given by two of them and its width: rooftop houses, stair heads, tanks. */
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
  for (const [u, v] of [[-2, -0.98], [-2, 0.98], [2.2, -0.86], [2.2, 0.86]]) box('#23272a', u - 0.4, u + 0.4, 0, 0, 0.8), t.slab('#23272a', [q(u - 0.4, v - 0.12), q(u + 0.4, v - 0.12), q(u + 0.4, v + 0.12), q(u - 0.4, v + 0.12)], z, z + 0.78)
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
/** A line of letters on a side, spread to fill the metres from one end to the other. */
function letters(t: Tools, s: Side, color: string, text: string, [m0, m1]: [number, number], z: number, high: number, proud: number) {
  const width = [...text].reduce((n, c) => n + glyphs[c][0], 0)
  // The narrower the place, the narrower the letters, and what is left goes between them.
  const k = Math.min(high, ((m1 - m0) * 0.8) / width),
    gap = (m1 - m0 - width * k) / (text.length - 1),
    half = high * 0.085
  let m = m0
  for (const c of text) {
    const [wide, lines] = glyphs[c]
    for (const pts of lines)
      for (let i = 0; i + 1 < pts.length; i++) {
        const [a, b] = [pts[i], pts[i + 1]].map(([x, y]): XY => [m + x * k, z + y * high])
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
  // The upper floors. The rose panel stands out from three bays at the south end, over three floors.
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
    if (rose[i]) {
      const [m0, m1] = [Math.max(0, rose[i][0]), Math.min(s.long, rose[i][1])]
      const flat = (m: number): XY => [s.at(m, 0, 0.35)[0], s.at(m, 0, 0.35)[1]]
      const at = (ms: number[], w: number) => ms.filter((m) => m - w / 2 > m0 + 0.05 && m + w / 2 < m1 - 0.05).map((m) => m - m0)
      const third = { 13: [[c + 0.95], [c + 2.9, c + 4.5]], 14: [[c - 2.2, c + 0.75], [c + 2.7, c + 4.35]], 15: [[c - 2.3], []] }[i as 13 | 14 | 15]
      front(t, paint.rose, flat(m0), flat(m1), up.soffit - 0.1, 20.25, [
        ...grays.map((z) => wide(at([c - 1.95, c + 2.65], 3.05), z)),
        { ...wide(at(third[0], 1.5), 17.55), wide: 1.5, lights: 2 },
        square(at(third[1], 0.66), 18.35),
      ])
      for (const m of [m0, m1]) if (m > 0.01 && m < s.long - 0.01) t.quad(paint.rose, s.at(m, up.soffit - 0.1), s.at(m, up.soffit - 0.1, 0.35), s.at(m, 20.25, 0.35), s.at(m, 20.25))
      t.quad(paint.rose, s.at(m0, 20.25), s.at(m1, 20.25), s.at(m1, 20.25, 0.35), s.at(m0, 20.25, 0.35))
      for (const z of [12.45, up.change + 0.95]) joint(s, z, m0, m1, '#7e4f49', 0.05, 0.362)
    }
  }
  // The name, in white letters across the rose panel over the second row of windows.
  {
    const s = new Side(t, new Side(t, bow[13], bow[14]).at(4, 0).slice(0, 2) as XY, new Side(t, bow[15], bow[16]).at(3.2, 0).slice(0, 2) as XY)
    letters(t, s, '#f6f4ec', 'Tampa General Hospital', [0.4, s.long - 0.4], 15.75, 1.3, 1.12)
  }
  const south = bay(t, corner, turned, [6.5, 16])
  for (const c of [6.5, 17]) post(south, c, -0.5, 1.7, 1.7, 0, up.soffit + 0.35, paint.pier)
  // The end on the lane has no windows, and the back looks over the low roofs toward the center block.
  const north = line('-185,-1854.9 -198.3,-1857.1'),
    back = line('-190.9,-1815.2 -185,-1854.9')
  for (const [lo, hi, color] of [[4, up.change, paint.dun], [up.change, up.edge, paint.gold]] as const) {
    front(t, color, north[0], north[1], lo, hi)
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
    ring.forEach((p, i) => front(t, paint.gold, ring[(i + 1) % ring.length], p, floor, 24.9, floors([13.9, 17.4, 21.2], { wide: 2.5, high: 2, pace: 3.3, lights: 2, glass: blue })))
    level(t, roof, ring, floor)
  }
  for (const [x, z] of [[-212.4, -1748.2], [-220.6, -1750], [-215.6, -1753.6], [-222, -1756.6], [-213, -1758.8], [-218.6, -1761.6], [-223.4, -1764.6]]) parasol(t, [x, -z], 13.1)
  // The upper house on the crescent, the two stair heads, and the glass bay over the corner by the drive.
  mass(t, { ring: '-196.2,-1835.6 -203.4,-1836.8 -215.5,-1826.8 -228,-1814.6 -236.5,-1803 -242.3,-1791 -245.6,-1778 -246.9,-1764 -247,-1740.2 -228,-1737.6 -227.9,-1768 -224.9,-1778.6 -217.4,-1791.6 -208.8,-1802.5 -199,-1813', foot: 24.6, deck: 28.5, top: 28.75, wall: paint.cream, roof: paint.worn })
  mass(t, { ring: '-203,-1737.2 -213.4,-1740.8 -214.7,-1729.4 -204.1,-1728.2', foot: 24.6, deck: 28.45, top: 28.9, wall: paint.gold, roof: paint.roof })
  const curve = line('-219.6,-1728.6 -218.4,-1727.2 -212.2,-1725 -207.2,-1724 -201.2,-1724.1 -200.6,-1728.9')
  for (let i = 0; i + 1 < curve.length; i++) {
    const s = front(t, paint.cream, curve[i], curve[i + 1], 13, 24.9, floors([13.35, 16.75, 20.65], { wide: Math.max(0.5, new Side(t, curve[i], curve[i + 1]).long - 0.3), high: 2.3, at: [new Side(t, curve[i], curve[i + 1]).long / 2], lights: Math.max(1, Math.round(new Side(t, curve[i], curve[i + 1]).long / 1.4)), glass: blue }))
    for (const z of [15.9, 19.3, 23.2]) joint(s, z)
  }
  level(t, paint.roof, [...curve, ...line('-204,-1729 -214,-1729.8')], 24.62)
  sunshade(t, curve, up.edge)
  below(t)
  return t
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
 * climbs from the north and comes out at the south end in a curved ramp down to the street.
 */
function below(t: Tools) {
  const inner = grown(bow, -10, true)
  const under = grown(bow, -0.3, true)
  // The ceiling, and the wall at the back with a door and a window here and there.
  for (let i = 0; i + 1 < bow.length; i++) {
    t.quad(paint.soffit, [...bow[i], up.soffit], [...bow[i + 1], up.soffit], [...inner[i + 1], up.soffit], [...inner[i], up.soffit])
    front(t, i < 4 ? paint.soffit : paint.gold, inner[i], inner[i + 1], 0, up.soffit, i % 2 ? [{ z: 0.05, high: 2.4, wide: 2, at: [4], lights: 2 }, { z: 5.4, high: 1.4, wide: 2.2, at: [5], lights: 2, glass: blue }] : [{ z: 5, high: 2.1, wide: 3.2, at: [4.5], lights: 4, glass: blue }])
  }
  const end = line('-185,-1854.9')[0]
  front(t, paint.gold, end, inner[0], 0, 4.2)
  // The north third is closed over the lane: a yellow wall with small windows, dark under it.
  for (let i = 0; i < 4; i++) {
    const s = front(t, paint.gold, under[i], under[i + 1], 3.95, up.soffit, i === 3 ? [] : [square([1.4, 7.9], 6.35), { z: 5.5, high: 1.7, wide: 1.25, at: [3.4, 5.9], lights: 1, glass: blue }])
    joint(s, 6.05)
    t.quad(paint.soffit, [...under[i], 3.95], [...under[i + 1], 3.95], [...inner[i + 1], 3.95], [...inner[i], 3.95])
  }
  // The upper drive: level at 4 m from the ninth column on, and the ramp up to it from the fourth.
  const rise = (i: number) => Math.min(4, Math.max(0.05, ((i - 3.4) / 4.4) * 4))
  const lip = grown(bow, -1.5, true),
    far = grown(bow, -9.6, true)
  for (let i = 4; i + 1 < bow.length; i++) {
    const [p, q] = [rise(i), rise(i + 1)]
    t.quad(paint.deck, [...lip[i], p], [...lip[i + 1], q], [...far[i + 1], q], [...far[i], p])
    t.quad(paint.soffit, [...lip[i], p - 0.45], [...lip[i + 1], q - 0.45], [...far[i + 1], q - 0.45], [...far[i], p - 0.45])
    const foot = (z: number) => (i < 8 ? 0 : z - 0.5)
    t.quad(paint.pier, [...lip[i], foot(p)], [...lip[i + 1], foot(q)], [...lip[i + 1], q + 0.95], [...lip[i], p + 0.95])
    const back = grown([lip[i], lip[i + 1]], -0.22, true)
    t.quad(paint.pier, [...back[0], p], [...back[1], q], [...back[1], q + 0.95], [...back[0], p + 0.95])
    t.quad(paint.kerb, [...lip[i], p + 0.95], [...lip[i + 1], q + 0.95], [...back[1], q + 0.95], [...back[0], p + 0.95])
    const s = new Side(t, lip[i], lip[i + 1])
    s.pane('#c9ccc9', 0, s.long, 0, 0.01, 0)
    for (const k of [1.12, 1.3]) t.quad('#c9ccc9', [...lip[i], p + k], [...lip[i + 1], q + k], [...lip[i + 1], q + k + 0.05], [...lip[i], p + k + 0.05])
  }
  for (const [i, k] of [[9, 0.5], [11, 0.35], [13, 0.4]] as const) {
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
  const hood = line('-236,-1729.9 -230.8,-1725 -223.6,-1720.6 -213.2,-1717.6 -212.2,-1720.4 -219.4,-1724 -220.2,-1729.2')
  t.slab(paint.kerb, hood, 8.55, 9.15, paint.roof)
  t.slab(paint.shade, grown(hood, 0.9).slice(0, 4).concat(hood.slice(0, 4).reverse()), 7.85, 7.98)
  for (const p of grown(hood, -0.8).slice(0, 4)) column(t, p, 0.7, 0, 8.55, paint.pier)
  // The low curved front beside it, of two floors, with its garden wall at the foot.
  const podium = line('-219.6,-1728 -219,-1724.4 -214,-1721.9 -207.8,-1719 -201.5,-1718.7 -196,-1719.6 -190.6,-1721.4 -185,-1724.2 -180.2,-1727.5 -182.4,-1730.8 -202.6,-1733.8')
  mass(t, { ring: podium, foot: 0, deck: 13.05, top: 13.6, wall: paint.dun, roof: paint.roof, sides: { 9: null, 10: null }, rows: floors([1.1, 5.2, 9.4], { wide: 2.6, high: 1.8, pace: 3.6, lights: 2, glass: blue, frame: '#d8d6cf' }) })
}

// ---------------------------------------------------------------------------------------------
// The two rooftop helipads of 2024, the bridge between them and their lift tower.

/** The pads: their middle, their size along and across, and which way the long side lies (data/scene/helipads-2026.json). */
export const pads = [
  { at: [-232.75, 1804] as XY, long: 20.2, across: 19.4, turn: 59 },
  { at: [-235.8, 1749.2] as XY, long: 24.1, across: 23.4, turn: 176 },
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
    hoop(pad, padTones.net, ring, lit - 0.3, grown(ring, 1.5), lit - 0.16)
    hoop(pad, '#d7dad6', grown(ring, 1.5), lit - 0.24, grown(ring, 1.5), lit - 0.14)
    // The legs it stands on, down to the roof of the upper house or of the wing round it.
    for (const u of [-0.42, 0, 0.42]) for (const v of [-0.42, 0, 0.42]) column(pad, p(long * u, across * v), 0.5, 24.7, lit - 0.5, paint.steel)
    // The edge of the landing area, the circle to touch down in, the white cross of a hospital and its red H.
    const flat = (color: string, u0: number, v0: number, u1: number, v1: number, z: number) => pad.quad(color, [...p(u0, v0), z], [...p(u0, v1), z], [...p(u1, v1), z], [...p(u1, v0), z])
    hoop(pad, padTones.line, sq(long / 2 - 0.5, across / 2 - 0.5), lit + 0.02, sq(long / 2 - 0.9, across / 2 - 0.9), lit + 0.02)
    const round = (r: number) => Array.from({ length: 28 }, (_, i) => p(r * Math.cos((i * Math.PI) / 14), r * Math.sin((i * Math.PI) / 14)))
    const r = Math.min(long, across) / 2 - 2
    hoop(pad, padTones.line, round(r), lit + 0.02, round(r - 0.45), lit + 0.02)
    flat(padTones.line, -4.6, -1.5, 4.6, 1.5, lit + 0.025)
    flat(padTones.line, -1.5, -4.6, 1.5, -1.5, lit + 0.025)
    flat(padTones.line, -1.5, 1.5, 1.5, 4.6, lit + 0.025)
    flat(padTones.mark, -1.3, -1.05, 1.3, -0.6, lit + 0.04)
    flat(padTones.mark, -1.3, 0.6, 1.3, 1.05, lit + 0.04)
    flat(padTones.mark, -0.22, -0.6, 0.22, 0.6, lit + 0.04)
    for (let k = 0; k < 4; k++) for (const m of [0.1, 0.5, 0.9]) pad.box('#e7c65f', ...between(ring[k], ring[(k + 1) % 4], m), lit - 0.02, 0.3, 0.3, 0.14)
  }
  const t = group(model, 'Helipad lift • ' + id, id)
  // The walk that joins the two along the inner edge of the upper house, and the bridge to the lift.
  const walk = line('-204.8,-1814.6 -211.6,-1815 -221.4,-1800.6 -225.2,-1794.8 -236,-1777 -235,-1762.6 -228.6,-1762.6 -229.2,-1776 -208,-1808.8 -204.6,-1810.2')
  t.slab(shaded(padTones.deck, -0.25), walk, 29.75, 30.2, padTones.deck)
  rail(t, walk.slice(1, 6), 30.2)
  rail(t, walk.slice(6, 10), 30.2)
  for (const p of line('-210,-1811 -217,-1800 -224.5,-1789 -230.6,-1779 -232,-1768')) column(t, p, 0.6, 24.7, 29.8, paint.steel)
  mass(t, { ring: '-196.2,-1804.4 -203.6,-1805.6 -202.4,-1812 -194.9,-1810.6', foot: 24.6, deck: 39.6, top: 40.1, wall: paint.cream, roof: paint.pale, rows: [{ z: 30.3, high: 2.4, wide: 1.9, at: [3.4], lights: 2 }, { z: 35.6, high: 1.2, wide: 2.6, at: [3.4], made: 'louver' }] })
  // The orange windsock is what every pad has; where it stands here no picture shows.
  t.rod('#d7dad6', [-199, 1808, 40], [-199, 1808, 44], 0.06, 0.05, 5)
  t.rod('#d9793a', [-199, 1808, 43.9], [-197.2, 1808.9, 43.6], 0.32, 0.14, 7)
}

// ---------------------------------------------------------------------------------------------
// The center of the hospital: the low block with the plant on it, the great brick slab, the tallest wing.

/** The floors of the brick wings, 3.85 m apart: the sills of their windows. */
const sills = [12.5, 16.35, 20.2, 24.05, 27.9, 31.75]
const ribbon = (over: Partial<Row> = {}): Omit<Row, 'z'> => ({ wide: 6.7, high: 1.95, pace: 8, from: 0.9, to: -0.9, lights: 6, frame: '#b7b4aa', deep: 0.3, ...over })
function center(model: Model, id: number, tint: Tint) {
  const t = group(model, 'Center block • ' + id, id)
  const { brick } = paint
  // The low block between the pavilion and the tall wings.
  mass(t, {
    ring: '-139,-1784 -193.9,-1792.5 -203,-1741 -203,-1734.2 -196,-1733 -159.4,-1727.9 -145.2,-1742.2', deck: 16.8, top: 17.7, wall: tint.wall, roof: paint.worn, cope: paint.kerb,
    sides: { 0: null, 1: null, 2: null, 3: [], 4: [...floors([1, 5.75, 9.6], ribbon({ from: 15, high: 1.8, wide: 4.6, pace: 5.4, lights: 4 })), { z: 13, ...ribbon({ high: 1.75, wide: 4.6, pace: 5.4, lights: 4 }) }], 5: floors([1], { wide: 3, high: 2.4, pace: 5, lights: 3 }), 6: floors([13.2], { wide: 2.2, high: 1.8, pace: 4.6, lights: 2 }) },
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
  // The covered walk from the pavilion's garden round the corner to the drop-off.
  const cover = line('-181,-1729.8 -178.8,-1726.8 -156,-1723.6 -142.6,-1736.4 -135.4,-1736.8 -134.8,-1739.4 -143,-1740.6 -158.6,-1726.2')
  t.slab(paint.pier, cover, 5.2, 5.64, paint.roof)
  for (const p of line('-178.6,-1727.8 -170,-1726.4 -162,-1725.4 -156.4,-1724.6 -149.6,-1730.8 -143,-1737.2 -136,-1737.8')) column(t, p, 0.55, 0, 5.2, paint.pier)
  // The rest of the roof steps: a strip to the north, a lower roof to the east, the deck of the plant.
  mass(t, { ring: '-138.8,-1786.4 -187.2,-1793.6 -188,-1788 -176.6,-1784.6 -139,-1779.2', foot: 16.5, deck: 20.6, top: 21.2, wall: brick, sides: { 0: null, 1: null } })
  mass(t, { ring: '-124.5,-1784.5 -139,-1786.6 -144.9,-1742.2 -134,-1740.4', deck: 12.8, top: 13.4, wall: tint.wall, sides: { 0: null, 1: null, 2: floors([1, 5, 9], { wide: 3, high: 2, pace: 4.4, lights: 3 }), 3: null } })
  mass(t, { ring: '-154.2,-1768.4 -177.6,-1772.2 -179,-1761 -163.6,-1758.6 -154.2,-1757.6', foot: 16.7, deck: 18.5, top: 18.65, wall: paint.steel })
  // The great slab: eight bays of ribbon windows between bands of brick on both long sides, and blank ends.
  mass(t, {
    ring: '-127.2,-1813.3 -190.3,-1822.6 -194.1,-1794.9 -124,-1784.3', deck: 36, top: 36.65, wall: brick, foot: 12.5,
    sides: { 0: floors(sills, ribbon()), 1: [{ z: 29.9, high: 2.2, wide: 1.1, at: [15.2], made: 'open' }, ...floors([32.2], { wide: 1.4, high: 1.6, at: [20], lights: 1 })], 2: floors(sills.slice(2), ribbon()), 3: null },
  })
  // The fire stair on its west end.
  {
    const s = new Side(t, ...(line('-190.3,-1822.6 -194.1,-1794.9') as [XY, XY]))
    for (const [m0, m1, z0, z1] of [[9.5, 12.5, 29.6, 29.6], [12.5, 18.5, 29.6, 33.2]]) {
      t.quad('#8f3f34', s.at(m0, z0, 1.2), s.at(m1, z1, 1.2), s.at(m1, z1), s.at(m0, z0))
      t.quad('#8f3f34', s.at(m0, z0 + 0.9, 1.2), s.at(m1, z1 + 0.9, 1.2), s.at(m1, z1 + 1, 1.2), s.at(m0, z0 + 1, 1.2))
      t.quad('#8f3f34', s.at(m0, z0 - 0.25, 1.2), s.at(m1, z1 - 0.25, 1.2), s.at(m1, z1, 1.2), s.at(m0, z0, 1.2))
    }
  }
  // The tallest wing, an L: a blank wall to the north laid out in panels, with three small dark windows one over another.
  const tower = mass(t, {
    ring: '-101.3,-1803.4 -127.4,-1807.3 -127.5,-1808.1 -152.6,-1811.6 -154.2,-1794.4 -123.1,-1789.5 -128.7,-1738.7 -111.2,-1736.1 -108.1,-1759.3 -107.4,-1772.4 -105.7,-1789.5 -102.7,-1790.6', deck: 42.3, top: 42.75, wall: brick,
    feet: { 0: 12.5, 1: 24, 2: 35.8, 3: 35.8, 4: 35.8, 5: 35.8, 6: 35.8, 7: 35.8, 8: 5.2, 9: 5.2, 10: 5.2, 11: 5.2 },
    rows: [{ z: 37.6, high: 1.95, wide: 2.2, pace: 5.2, lights: 2, frame: '#b7b4aa' }],
    sides: { 0: floors([23.7, 27.5, 31.3], { wide: 0.95, high: 1.6, at: [12], lights: 1, frame: '#2e3133', glass: '#2e3a40' }), 1: [], 9: floors([...sills.slice(0, 6), 35.6, 8.6], { wide: 2.3, high: 1.9, pace: 4.6, lights: 2, frame: '#b7b4aa' }), 10: [], 11: [] },
  })
  const face = new Side(t, tower[0], tower[1])
  for (let z = 16.3; z < 42; z += 3.62) joint(face, z, 0, face.long, '#84604a', 0.09)
  for (const m of [6.5, 16.5]) face.pane('#84604a', m - 0.045, m + 0.045, 12.5, 42.6, 0.013)
  // The south wing under the same roofline: ribbon windows on both long sides, a blank corner at each side of its south end.
  const wing = mass(t, {
    ring: '-101.7,-1767.8 -129.2,-1771.9 -138.6,-1708.2 -110.9,-1704.2', foot: 11, deck: 36.05, top: 36.95, wall: brick,
    sides: { 0: null, 1: floors(sills, ribbon({ from: 1.2 })), 2: floors(sills, ribbon({ from: 7.2, to: -7.6, wide: 5.9, pace: 6.6, lights: 5 })), 3: floors(sills, ribbon({ from: 1.2 })) },
    feet: { 1: 11 },
  })
  // It stands on columns two floors high, with glass set back behind them: the drop-off runs along it.
  const inside = grown(wing, -4)
  level(t, paint.soffit, wing, 11)
  for (const i of [1, 2, 3]) {
    const [a, b] = [inside[i], inside[(i + 1) % 4]]
    front(t, tint.wall, a, b, 0, 11, [{ z: 0.3, high: 4.3, wide: 4.4, pace: 5.2, lights: 3, bars: [0.6], frame: '#8f9290' }, { z: 5.9, high: 4.3, wide: 4.4, pace: 5.2, lights: 3, bars: [0.5], frame: '#8f9290' }])
    const s = new Side(t, wing[i], wing[(i + 1) % 4])
    const n = Math.max(2, Math.round(s.long / 8))
    for (let k = 0; k <= n; k++) post(s, Math.min(s.long - 0.8, Math.max(0.8, (s.long * k) / n)), -0.8, 1.5, 1.5, 0, 11.1, paint.precast)
  }
  // A white canopy along its foot on the street.
  const street = new Side(t, wing[2], wing[3])
  slab(street, -0.4, street.long + 0.4, 5, 5.45, 2.1, paint.pier, paint.roof)
  t.quad(paint.soffit, street.at(-0.4, 5, -4), street.at(street.long + 0.4, 5, -4), street.at(street.long + 0.4, 5, 2.1), street.at(-0.4, 5, 2.1))
  // What stands on the roofs: stair heads, the plant with its cooling tower and ducts, vents.
  block(t, '-103.2,-1797 -117,-1799.8 -116.4,-1803 -101.4,-1800.6', 42.3, 45.3, brick)
  mass(t, { ring: '-103.1,-1767.9 -110,-1768.8 -109.5,-1772.6 -102.6,-1771.6', foot: 5.2, deck: 44.8, top: 45.2, wall: brick })
  const unit = (ring: string, foot: number, top: number, turn = false) => packaged(t, line(ring), foot, top, { turn, tone: paint.steel })
  unit('-168.4,-1768.9 -174.6,-1769.8 -175.2,-1763.4 -169.6,-1762.2', 18.6, 22.05)
  unit('-158.4,-1764.4 -162.4,-1765.4 -163.8,-1761.4 -159.8,-1758.8', 18.6, 22, true)
  unit('-142,-1809 -147.4,-1809.8 -146.8,-1806 -141.4,-1805.2', 42.3, 43.9)
  unit('-126.6,-1800.4 -133.4,-1801.4 -132.9,-1797.9 -126.1,-1796.9', 42.3, 44.1, true)
  unit('-117,-1760 -120.4,-1760.4 -121.4,-1753.6 -118,-1753', 42.3, 44)
  unit('-170.2,-1804.6 -176.4,-1805.6 -175.4,-1811.4 -169.4,-1810.6', 36, 37.9)
  for (const [x, z, r, h] of [[-160, -1809, 0.6, 37.2], [-184, -1812, 0.5, 37.1], [-182, -1802, 0.6, 37.2], [-122, -1725, 0.6, 37.2], [-128, -1716, 0.5, 37], [-118, -1712, 0.5, 37]] as const) exhaust(t, [x, -z], r, 36, h)
  for (const [x, z] of [[-113, -1781], [-117, -1784], [-120, -1777], [-114, -1745], [-122, -1746]] as const) exhaust(t, [x, -z], 0.55, 42.3, 43.4)
  // Skylights and the long low hoods on the low roof.
  for (const ring of ['-181.2,-1740.4 -190.6,-1741.8 -189.9,-1744 -180.8,-1742.6', '-161.4,-1736.8 -170.2,-1738 -169.8,-1740 -161,-1738.8', '-151.8,-1736.2 -159.8,-1737.4 -159.5,-1739.6 -151.5,-1738.4']) block(t, ring, 16.8, 18.35, paint.pale, paint.pale)
  run(t, [[-176, 1748, 17.7], [-167, 1750.6, 17.7], [-166, 1757.4, 17.7]], 0.9, 0.6, paint.steel)
  run(t, [[-162, 1741.6, 17.7], [-163.2, 1752, 17.7]], 0.8, 0.6, paint.steel)
  run(t, [[-143, 1763.6, 17.75], [-154, 1765.4, 17.75]], 1.1, 0.7, paint.steel)
  run(t, [[-152, 1772.8, 18.2], [-168, 1775, 18.2], [-174, 1775.8, 18.2]], 1, 0.7, paint.steel)
  // The guyed lattice mast that stands over the brick in both photographs. Its height is read off the older one.
  mast(t, [-121, 1800], 42.3, 57)
}
/** A guyed radio mast: three legs, their lacing, and three wires. */
function mast(t: Tools, [x, y]: XY, foot: number, top: number) {
  const leg = (k: number, r = 0.28): XY => [x + r * Math.cos((k * 2 * Math.PI) / 3), y + r * Math.sin((k * 2 * Math.PI) / 3)]
  const n = 6
  for (let i = 0; i < n; i++) {
    const [z0, z1] = [foot + ((top - foot) * i) / n, foot + ((top - foot) * (i + 1)) / n]
    const color = i % 2 ? '#e8e4da' : '#b5483a'
    for (let k = 0; k < 3; k++) {
      t.rod(color, [...leg(k), z0], [...leg(k), z1], 0.05, 0.05, 3)
      t.rod(color, [...leg(k), z0], [...leg(k + 1), z1], 0.025, 0.025, 3)
    }
  }
  for (let k = 0; k < 3; k++) t.rod('#8f9490', [x, y, foot + (top - foot) * 0.8], [...leg(k, k === 1 ? 14 : 9), foot + 0.4], 0.02, 0.02, 3)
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
  // Trucks where the lidar has them: three with their backs to the dock at the west end, one in the open bay, and two long bins beside it.
  for (const [x, z, long] of [[-183.6, -1869, 6.4], [-186.4, -1865, 9.6], [-188, -1861, 9.6]] as const) truck(t, [x, -z], 171.5, long)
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
  // The house over the stem with one sloping side, and the rail round the roof.
  mass(t, { ring: '-34.6,-1825.8 -43,-1827.2 -46.1,-1809.4 -36.2,-1807.6', foot: 33.8, deck: 37.7, top: 38, wall: tan, roof: paint.pale, cope: '#6b5a47' })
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
const first = line('11.5,-1769.8 -9.6,-1786 -9.6,-1790.2 -11.4,-1804.8 -17.9,-1805.7 -20.1,-1791.9 -62.6,-1798.2 -63.9,-1811.8 -70.4,-1812.8 -73.2,-1798.8 -96.4,-1788.9 -101.4,-1775.5 -98.6,-1774.4 -73.6,-1784.2 -71,-1785.1 -22.8,-1778.1 -17.2,-1775.8 -3.1,-1764.7 -1.6,-1761.1 3.6,-1757')
function hospital1927(model: Model, id: number) {
  const t = group(model, 'Hospital of 1927 • ' + id, id)
  const { old, cast } = paint
  const eave = 23.9
  // The base of cast stone, three floors of brick, a band, and the top floor with its piers of cast stone.
  const frameTone = '#7d7a72'
  const pace = 3.5
  const plain = (z: number, high: number, w = 1.25): Row => ({ z, high, wide: w, pace, frame: frameTone, glass: old1927, bars: [0.5], lights: 1, deep: 0.22 })
  const hidden = new Set([5, 8])
  first.forEach((a, i) => {
    const b = first[(i + 1) % first.length]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const rows = long > 3 ? [plain(1.6, 2, 1.3), plain(5.6, 2, 1.3)] : []
    front(t, cast, a, b, 0, 9.2, rows)
    front(t, old, a, b, 9.2, 20.1, long > 3 ? [plain(10.2, 2.2), plain(13.7, 1.95), plain(17.2, 1.95)] : [])
    const s = front(t, old, a, b, 20.1, eave, long > 3 ? [plain(21, 1.95, 1.4)] : [])
    if (long < 1) return
    slab(s, -0.1, long + 0.1, 9, 9.45, 0.16, cast)
    slab(s, -0.1, long + 0.1, 19.95, 20.4, 0.2, cast)
    slab(s, -0.1, long + 0.1, 23.35, eave, 0.24, cast)
    if (hidden.has(i) || long < 3) return
    // The piers stand to each side of the windows of the top floor, with a small sunk panel over each.
    for (const m of placed(long, plain(21, 1.95, 1.4))) {
      for (const e of [-0.95, 0.95]) s.pane(cast, m + e - 0.16, m + e + 0.16, 20.4, 23.35, 0.09)
      s.pane(shaded(cast, -0.12), m - 0.7, m + 0.7, 19.95 - 0.55, 19.95 - 0.12, 0.012)
      s.block(cast, m - 0.8, m + 0.8, 17.02, 17.18, 0.1)
      s.block(cast, m - 0.8, m + 0.8, 13.52, 13.68, 0.1)
    }
  })
  // Pediments over the tall windows at the ends of the arms, with a round medallion above them.
  for (const i of [3, 7, 10, 19]) {
    const s = new Side(t, first[i], first[(i + 1) % first.length])
    for (const m of placed(s.long, plain(10.2, 2.2))) {
      s.block(cast, m - 0.95, m - 0.62, 9.45, 12.5, 0.14)
      s.block(cast, m + 0.62, m + 0.95, 9.45, 12.5, 0.14)
      s.block(cast, m - 1.1, m + 1.1, 12.5, 12.8, 0.2)
      t.quad(cast, s.at(m - 1.1, 12.8, 0.18), s.at(m + 1.1, 12.8, 0.18), s.at(m, 13.5, 0.18))
    }
    const c = s.long / 2
    const at = (k: number, r: number) => s.at(c + r * Math.cos((k * Math.PI) / 7), 15.9 + r * Math.sin((k * Math.PI) / 7), 0.05)
    for (let k = 0; k < 14; k++) t.quad(cast, at(k, 0.68), at(k + 1, 0.68), at(k + 1, 0.4), at(k, 0.4))
  }
  // The roof: ribbed metal up from a deep eave to a flat middle behind its edge.
  const out = grown(first, 0.75),
    crest = grown(first, -2.5)
  hoop(t, shaded(cast, -0.25), first, eave - 0.02, out, eave - 0.02)
  hoop(t, '#6f6b64', out, eave - 0.02, out, eave + 0.2)
  hoop(t, paint.rib, out, eave + 0.2, crest, 25.95)
  hoop(t, '#5d5a55', crest, 25.95, crest, 26.15)
  hoop(t, '#5d5a55', crest, 26.15, grown(first, -2.75), 26.15)
  level(t, paint.worn, grown(first, -2.7), 25.8)
  // Three small dormers in each long slope.
  for (const i of [0, 5, 9, 12, 14, 16]) {
    const s = new Side(t, out[i], out[(i + 1) % out.length])
    const n = Math.max(1, Math.floor(s.long / 11))
    for (let k = 0; k < n; k++) {
      const m = (s.long * (k + 0.5)) / n
      s.pane(paint.louver, m - 0.45, m + 0.45, 24.55, 25.15, -0.9)
      for (const e of [-0.45, 0.45]) t.quad(paint.rib, s.at(m + e, 24.55, -0.9), s.at(m + e, 25.15, -0.9), s.at(m + e, 25.15, -2.2))
      t.quad(paint.rib, s.at(m - 0.55, 25.15, -0.8), s.at(m + 0.55, 25.15, -0.8), s.at(m + 0.55, 25.25, -2.3), s.at(m - 0.55, 25.25, -2.3))
    }
  }
  // The higher hipped roof over the middle, beside the white shaft.
  peak(t, line('-38.6,-1781 -41,-1796.4 -51.4,-1797.8 -49.2,-1782.6'), 26.2, 30.1, paint.rib, 2.4)
  // The two belfries: square, three arches to a side, a band, and a pyramid of ribbed metal.
  for (const [x, z] of [[-65.4, -1799.2], [-21.8, -1793]] as const) {
    const [c, r] = [[x, -z] as XY, 2.5]
    const turn = 0.143
    const corner = (k: number, h = r): XY => {
      const a = turn * -1 + ((2 * k + 1) * Math.PI) / 4
      return [c[0] + h * Math.SQRT2 * Math.cos(a), c[1] + h * Math.SQRT2 * Math.sin(a)]
    }
    const ring = [3, 0, 1, 2].map((k) => corner(k))
    ring.forEach((a, i) => {
      const holes: Hole[] = [-1.35, 0, 1.35].map((m) => ({ m: r + m, z: 27.6, wide: 0.9, high: 1.1, arch: 0.45, deep: 0.35 }))
      const s = wall(t, old, a, ring[(i + 1) % 4], 24.6, 30.2, holes)
      for (const h of holes) s.pane(paint.room, h.m - 0.45, h.m + 0.45, h.z, h.z + 1.56, -0.36)
      s.block(cast, -0.05, 2 * r + 0.05, 27.25, 27.5, 0.12)
      s.block(cast, -0.05, 2 * r + 0.05, 29.9, 30.2, 0.16)
      for (const h of holes) s.pane(cast, h.m - 0.62, h.m - 0.47, 27.5, 28.75, 0.05), s.pane(cast, h.m + 0.47, h.m + 0.62, 27.5, 28.75, 0.05)
    })
    peak(t, [3, 0, 1, 2].map((k) => corner(k, r + 0.45)), 30.2, 31.9, paint.rib)
  }
  mass(t, { ring: '-26.4,-1786.6 -30.6,-1787.2 -30.2,-1790.4 -26,-1789.8', foot: 25.8, deck: 29.3, top: 29.6, wall: old })
  mass(t, { ring: '-15.4,-1788 -19.6,-1788.6 -19.2,-1791 -15,-1790.4', foot: 25.8, deck: 31.1, top: 31.4, wall: old })
  // The smokestack: brown brick, tapering, its upper part darker with a century of smoke.
  const at: XY = [8.2, 1768.7]
  const ring = (r: number) => Array.from({ length: 14 }, (_, i): XY => [at[0] + r * Math.cos((i * Math.PI) / 7), at[1] + r * Math.sin((i * Math.PI) / 7)])
  const parts: [number, number, string][] = [[0, 2.15, cast], [6, 2.05, old], [22, 1.72, old], [30, 1.56, '#8d7050'], [36, 1.44, '#6b5b45'], [41, 1.36, '#6b5b45']]
  for (let i = 0; i + 1 < parts.length; i++) hoop(t, parts[i][2], ring(parts[i][1]), parts[i][0], ring(parts[i + 1][1]), parts[i + 1][0])
  hoop(t, '#5d5142', ring(1.5), 41, ring(1.5), 41.8)
  hoop(t, '#5d5142', ring(1.5), 41.8, ring(1.05), 41.8)
  level(t, paint.room, ring(1.05), 41.5)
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
  mass(t, { ring: '-58.4,-1753.5 -78.4,-1745 -81.4,-1743.4 -83.4,-1741.2 -79.4,-1730.6 -76.4,-1731.6 -54.6,-1739.8', deck: 16.4, top: 16.85, wall: tan, roof: paint.pale, sides: { 0: arm, 1: [], 2: [], 3: [], 4: [], 5: arm, 6: null } })
  mass(t, { ring: '-39.9,-1749.6 -48,-1738.8 -27.8,-1722.8 -25.6,-1724.4 -19.2,-1731.2 -19.4,-1733.6 -22.2,-1736.2', deck: 16.4, top: 16.85, wall: tan, roof: paint.pale, sides: { 0: null, 1: arm, 2: [], 3: [], 4: [], 5: [], 6: arm } })
  for (const ring of ['-77.6,-1741.4 -82.4,-1739.2 -80.6,-1733.2 -76.2,-1735', '-25.6,-1732.4 -30,-1727.8 -26.4,-1724.2 -21.8,-1729']) block(t, ring, 16.4, 18.9, tan, paint.pale)
  // Slats over a terrace at both joints of the arms with the stem, pale as the aerial has them.
  for (const [a, b] of [['-59.6,-1741.6', '-62.8,-1749.4'], ['-43.6,-1737.6', '-37.4,-1745']] as const) {
    const s = new Side(t, line(a)[0], line(b)[0])
    for (let k = 0; k < 4; k++) t.quad('#c9c4b6', s.at(0.4, 16.5, -k * 1.1), s.at(s.long - 0.4, 16.5, -k * 1.1), s.at(s.long - 0.4, 16.95, -k * 1.1 - 0.85), s.at(0.4, 16.95, -k * 1.1 - 0.85))
  }
  packaged(t, line('-46.4,-1745.4 -49.6,-1745.9 -49.2,-1749 -46,-1748.5'), 20.4, 22.1)
  // Low roofs to both sides of the stem, the court of the chapel garden with its square pavilion, and the kitchens.
  low('-52.6,-1781.2 -64.8,-1783.8 -70.2,-1756 -67.8,-1749.4 -60,-1752.6 -55.8,-1757.6', 5.8, { rows: floors([0.7], { wide: 3, high: 2.9, pace: 3.8, lights: 3 }), sides: { 4: null, 5: null } })
  low('-25.2,-1777.8 -38.4,-1780.6 -40.2,-1764.2 -28,-1760.8', 5.85, { rows: floors([0.7], { wide: 3, high: 2.9, pace: 3.8, lights: 3 }), sides: { 1: null }, roof: paint.pale })
  low('-21.4,-1777 -25,-1777.8 -27.4,-1765.4 -23,-1764.6', 5.3)
  const chapel = low('-20.6,-1752.4 -25.6,-1757.2 -31.4,-1751.4 -25.6,-1746.2', 5.85, { wall: paint.precast, roof: paint.pale, rows: floors([0.5], { wide: 1.6, high: 2.6, pace: 2.4, lights: 1 }) })
  // A skirt of ribbed metal slopes out from its flat roof on all four sides, and a square skylight stands in the middle (aerial).
  const skirt = line('-18.5,-1751.5 -25.5,-1758.5 -32.2,-1752.5 -25,-1744.6')
  hoop(t, '#a3906d', skirt, 5, grown(skirt, -2.1), 6.05)
  hoop(t, '#8a795c', skirt, 4.8, skirt, 5)
  hoop(t, paint.soffit, grown(skirt, -2.1), 4.8, skirt, 4.8)
  mass(t, { ring: chapel.map((p) => between(p, [-26, 1751.7], 0.62)), foot: 5.8, deck: 6.7, top: 6.9, wall: paint.kerb, roof: gray })
  low('-9.4,-1770 -12.6,-1764.6 -16.8,-1754.6 -14.8,-1741.8 -5,-1738.6 4,-1737.2 5,-1744.4 1.6,-1750', 5.25, { rows: floors([0.6], { wide: 2.2, high: 2.7, pace: 3.6, lights: 2 }), roof: paint.roof })
  low('8.4,-1766.4 -3,-1758.8 4.6,-1746.6 11.8,-1743.4 13.8,-1754 15,-1760', 5.05, { roof: paint.roof, sides: { 0: null, 1: null } })
  low('-13.8,-1738.8 -18.2,-1739.2 -19.5,-1753.4 -15,-1754', 3.4)
  // Two roofs of red tile over the kitchens, side by side.
  for (const [a, b] of [['14.2,-1756.8', '26,-1754.8'], ['13.2,-1750.6', '25,-1748.6']] as const) {
    const [p, q] = [line(a)[0], line(b)[0]]
    const ring: XY[] = [p, q, [q[0] - 0.7, q[1] + 4.2], [p[0] - 0.7, p[1] + 4.2]]
    hoop(t, tint.wall, grown(ring, -0.3), 0, grown(ring, -0.3), 4)
    peak(t, [ring[3], ring[0], ring[1], ring[2]], 4, 5.2, '#8d4a3c')
  }
  low('26.4,-1744 28.4,-1758.4 13.6,-1760.8 11.6,-1745.6', 3.6, { roof: paint.roof })
  low('38,-1742.2 41.6,-1756.6 31,-1758 28.6,-1743.6', 3.1, { roof: paint.roof, rows: [{ z: 0.1, high: 2.3, wide: 2.4, pace: 3.4, made: 'open' }] })
  // The old laundry on the shore: yellow brick, tall arched windows, a skirt of ribbed metal round its flat roof (photograph of 2009).
  {
    const ring = line('30.6,-1772.6 18.6,-1774.6 16.6,-1762 28.6,-1760')
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % 4]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      const holes: Hole[] = [0.2, 0.5, 0.8].map((k) => ({ m: long * k, z: 1.6, wide: 1.5, high: 3.1, arch: 0.75, deep: 0.25 }))
      const s = wall(t, tan, a, b, 0, 7.3, holes)
      for (const h of holes) {
        s.pane(paint.louver, h.m - 0.75, h.m + 0.75, h.z, h.z + 3.1, -0.26)
        s.arch(paint.louver, h.m - 0.75, h.m + 0.75, h.z + 3.1, 0.75, -0.26)
      }
      s.block(paint.cast, -0.1, long + 0.1, 7.0, 7.3, 0.15)
    })
    const [eave, crest] = [grown(ring, 0.5), grown(ring, -2)]
    hoop(t, '#55524c', eave, 7.2, eave, 7.4)
    hoop(t, paint.rib, eave, 7.4, crest, 9)
    level(t, paint.worn, crest, 9)
    for (let i = 0; i < 4; i++) {
      const s = new Side(t, eave[i], eave[(i + 1) % 4])
      for (const k of [0.3, 0.7]) {
        const m = s.long * k
        s.pane(paint.louver, m - 0.4, m + 0.4, 7.75, 8.35, -0.45)
        t.quad(paint.rib, s.at(m - 0.5, 8.35, -0.35), s.at(m + 0.5, 8.35, -0.35), s.at(m + 0.5, 8.45, -1.7), s.at(m - 0.5, 8.45, -1.7))
      }
    }
    stack(t, [24, 1764.5], 0.28, 9, 12.4, paint.steel)
    // The porch along the lane beside it, on thin posts.
    t.slab('#6d675c', line('31.6,-1772.4 36,-1771.6 34,-1759.4 29.6,-1760.2').reverse(), 3.2, 3.45, paint.roof)
    for (const p of line('35.6,-1771 34.8,-1766 34,-1761')) column(t, p, 0.16, 0, 3.2, '#c9bda3')
  }
  // The low building on the street with its higher middle, and the covered way across its roofs to the wing behind.
  low('-29.2,-1708.8 -45.6,-1721.6 -59,-1723.8 -77.8,-1726.6 -82.6,-1697.9 -49.4,-1692.7 -47,-1704.6 -30.2,-1702.1', 5.55, { roof: paint.roof, wall: paint.precast, cope: paint.kerb, rows: floors([0.6], { wide: 2.4, high: 2.7, pace: 4, lights: 2 }) })
  low('-59.4,-1717.7 -73.8,-1719.9 -75,-1711.4 -61.2,-1709.2', 8.15, { foot: 5.5, roof: paint.roof, wall: paint.precast })
  t.slab('#a98a6d', line('-46.2,-1721.4 -49.4,-1693 -47.2,-1692.8 -43.8,-1720').reverse(), 5.5, 6.65, '#a98a6d')
  packaged(t, line('-52.4,-1711.4 -55.8,-1711.9 -55.4,-1714.9 -52,-1714.4'), 5.5, 7.6)
  for (const [x, z] of [[-79, -1716], [-68, -1702], [-64, -1700.4], [-38, -1709]] as const) exhaust(t, [x, -z], 0.5, 5.5, 6.6)
  brickBlock(model, id)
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

/** The curved entrance walk by the brick block: a ribbed gable that bends round the turning circle to the garage, and a white canopy along it. */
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
  // The hall it starts from, against the brick block, with a light well in its roof.
  const hall = line('-3.2,-1734.4 -16.4,-1734.8 -16.4,-1720.6 -3.2,-1720.6')
  const well = line('-7,-1728.6 -11.2,-1728.6 -11.2,-1722.6 -7,-1722.6')
  hall.forEach((a, i) => i !== 3 && front(t, paint.precast, a, hall[(i + 1) % 4], 0, 10.4, [{ z: 0.4, high: 3.2, wide: 2.6, pace: 3.4, lights: 2 }, { z: 5, high: 4, wide: 2.6, pace: 3.4, lights: 2, bars: [0.5] }]))
  const eaves = grown(hall, 0.5)
  hoop(t, paint.rib, eaves, 10.2, grown(well, 0.6), 11.3)
  hoop(t, '#6f6b64', eaves, 9.95, eaves, 10.2)
  hoop(t, paint.precast, grown(well, 0.6), 11.3, well, 9.2)
  level(t, gray, well, 9.25)
  const spine = line('-16.4,-1718.4 -12.8,-1718.4 -9.4,-1717.9 -6,-1716.6 -3,-1714.6 -0.4,-1712 2.2,-1708.8 4.2,-1705.4 5.5,-1701.8 5.9,-1698.2 5.7,-1694.4 4.8,-1690.6 3.2,-1687.3 0.8,-1684.4')
  const [far, near] = [grown(spine, 3.7, true), grown(spine, -3.7, true)]
  for (let i = 0; i + 1 < spine.length; i++) {
    t.quad(paint.rib, [...far[i], 10.15], [...far[i + 1], 10.15], [...spine[i + 1], 11.85], [...spine[i], 11.85])
    t.quad(paint.rib, [...near[i + 1], 10.15], [...near[i], 10.15], [...spine[i], 11.85], [...spine[i + 1], 11.85])
    t.quad(paint.soffit, [...far[i], 9.9], [...far[i + 1], 9.9], [...near[i + 1], 9.9], [...near[i], 9.9])
  }
  for (const edge of [far, near]) hoop(t, '#6f6b64', edge, 9.9, edge, 10.15, true)
  // Under it the way runs between columns, glazed along its first half (the lidar has walls to z -1705 and nothing south of it).
  const [wallOut, wallIn] = [grown(spine, 2.6, true), grown(spine, -2.6, true)]
  for (let i = 0; i + 1 < spine.length; i++) {
    for (const [p, q] of [[wallIn[i + 1], wallIn[i]], [wallOut[i], wallOut[i + 1]]] as const) {
      const long = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (i < 8 && (p !== wallIn[1] || i)) front(t, paint.precast, p, q, 0, 9.9, [{ z: 0.3, high: 3.4, wide: long - 0.7, at: [long / 2], lights: 2 }, { z: 6.4, high: 3, wide: long - 0.7, at: [long / 2], lights: 2 }])
      column(t, q, 0.6, 0, 9.9, paint.precast)
    }
  }
  const canopy = line('-16.4,-1712.8 -11.4,-1711.8 -7.2,-1709.6 -4.3,-1706.2 -2.7,-1702.2 -2.3,-1698.6')
  const [a, b] = [grown(canopy, 2.1, true), grown(canopy, -2.1, true)]
  t.slab('#eceae2', [...b, ...a.reverse()].reverse(), 5.4, 5.95, '#f0eee6')
  for (const p of canopy.slice(0, 6)) t.rod(paint.pier, [...p, 0], [...p, 5.5], 0.22, 0.22, 8)
}

/** The plant on the shore: the yellow block with its cooling yard, as the photograph of 2009 has it, and the taller part built north of it since. */
function plant(model: Model, id: number) {
  const t = group(model, 'Central plant • ' + id, id)
  const { plant: yellow, band, wine } = paint
  const louver = (z: number, high: number, at: number[], w: number): Row => ({ z, high, wide: w, at, made: 'louver', deep: 0.3 })
  const stripes = (s: Side, tones: number[], proud = 0.1) => tones.forEach((z) => s.block(band, 0, s.long, z, z + 1, proud))
  const P = { ne: '15.1,-1827.3', nw: '-3.9,-1817.9', sw: '13.6,-1783.2', s: '18.1,-1782.1', se: '33.8,-1789.2' }
  const at = (s: string) => line(s)[0]
  // The shore side: 24 m of the low part, its south end painted wine red, then the part that stands a floor higher.
  const shore = new Side(t, at(P.se), at(P.ne))
  const step = shore.long - 14.2
  const flat = (m: number): XY => shore.at(m, 0).slice(0, 2) as XY
  front(t, wine, flat(0), flat(8.8), 3.6, 18.3, [louver(14.9, 2.2, [5.4], 5.6), louver(10.1, 4.2, [5.4], 5.6), { z: 4.2, high: 3.4, wide: 3.2, at: [2.6], made: 'open' }, { z: 7.9, high: 0.9, wide: 0.9, at: [6.2], made: 'louver' }])
  front(t, yellow, flat(8.8), flat(step), 3.6, 18.3, [louver(14.9, 2.2, [3, 8], 4), louver(10.1, 4.2, [3, 8], 4), louver(14.9, 2.2, [15], 6.4), louver(10.1, 4.2, [15], 6.4)])
  front(t, yellow, flat(step), at(P.ne), 0, 24.1, [louver(19.6, 3.5, [3], 3.6), louver(19.6, 3.5, [9.6], 6.4)])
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
  const cut = 14.6
  const back = (m: number): XY => long.at(m, 0).slice(0, 2) as XY
  front(t, yellow, at(P.nw), back(cut), 0, 24.1, [{ z: 0.1, high: 3, wide: 3, at: [4, 10], made: 'louver' }])
  front(t, yellow, back(cut), at(P.sw), 0, 18, [{ z: 0.1, high: 3, wide: 3, at: [5, 12, 19], made: 'louver' }])
  front(t, yellow, at(P.sw), at(P.s), 0, 18)
  front(t, yellow, at(P.s), at(P.se), 0, 18, [{ z: 0.1, high: 3, wide: 3.4, at: [6], made: 'louver' }])
  const wallTop = grown([back(cut), at(P.sw), at(P.s), at(P.se), flat(step)], -0.35, true)
  hoop(t, band, [back(cut), at(P.sw), at(P.s), at(P.se), flat(step)], 18.3, wallTop, 18.3, true)
  hoop(t, shaded(yellow, -0.15), wallTop, 18.3, wallTop, 10, true)
  front(t, yellow, flat(step), back(cut), 10, 24.1, [{ z: 10.1, high: 2.6, wide: 2.4, at: [6, 13], made: 'louver' }])
  const upper = [at(P.ne), at(P.nw), back(cut), flat(step)]
  level(t, paint.pale, upper, 23.9)
  parapet(t, upper, 23.9, 24.15, band, yellow, 0.35, false)
  level(t, paint.concrete, [flat(step), back(cut), at(P.sw), at(P.s), at(P.se)], 10)
  // The cooling yard: six cells in two rows of steel, each with a round stack and its fan, and green pipes round them.
  const u: V = [0.43, -0.9, 0]
  for (const [x, z, r] of [[13.4, -1808.3, 2.5], [15.8, -1803.2, 2.5], [18.2, -1798.2, 2.5], [20.6, -1793.1, 2.5], [21.6, -1789.2, 1.9], [24.6, -1788.4, 0]] as const) if (r) cell(t, [x, -z], r, u)
  cell(t, [24.4, 1793.8], 2.2, u)
  for (const [m, z] of [[1.6, 12.4], [2.8, 13.4]] as const) for (const side of [-1, 1]) {
    const mid: XY = [17.6, 1799.6]
    const q = (l: number): V => [mid[0] + u[0] * l - u[1] * side * (3.6 + m), mid[1] + u[1] * l + u[0] * side * (3.6 + m), z]
    t.rod('#5f8f78', q(-11), q(11), 0.28, 0.28, 7)
    for (const l of [-9, -3, 3, 9]) t.rod('#5f8f78', q(l), [q(l)[0], q(l)[1], 10], 0.16, 0.16, 5)
  }
  northPlant(t)
}
/** One cell of the cooling towers: its box of slats on legs, and the round stack with a fan in it. */
function cell(t: Tools, [x, y]: XY, r: number, [ux, uy]: V) {
  const h = r + 0.15
  const q = (a: number, b: number): XY => [x + ux * a - uy * b, y + uy * a + ux * b]
  const ring = [q(-h, -h), q(h, -h), q(h, h), q(-h, h)]
  const round = (k: number) => Array.from({ length: 16 }, (_, i): XY => [x + k * Math.cos((i * Math.PI) / 8), y + k * Math.sin((i * Math.PI) / 8)])
  hoop(t, paint.slat, ring, 11.4, ring, 14.2)
  hoop(t, '#8f9490', ring, 14.2, ring, 18)
  level(t, paint.steel, ring, 18)
  for (const p of ring) column(t, between(p, [x, y], 0.06), 0.25, 10, 11.4, paint.steel)
  hoop(t, '#a9aca6', round(r * 0.96), 18, round(r * 0.9), 19)
  hoop(t, '#a9aca6', round(r * 0.9), 19, round(r), 19.9)
  level(t, paint.room, round(r * 0.9), 18.9)
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3
    const p = (d: number, w: number, z: number): V => [x + d * Math.cos(a) - w * Math.sin(a), y + d * Math.sin(a) + w * Math.cos(a), z]
    t.quad('#c7cac4', p(0.3, -0.16, 19.1), p(r * 0.86, -0.3, 19.05), p(r * 0.86, 0.3, 19.25), p(0.3, 0.16, 19.25))
  }
  t.rod(paint.steel, [x, y, 18.9], [x, y, 19.5], 0.35, 0.3, 7)
}
/** The north part of the plant, built since 2009 and in no photograph: its walls are drawn in the paint of the part beside it, and the joints of the panels are estimated. */
function northPlant(t: Tools) {
  const { plant: yellow, band } = paint
  const ring = line('1.6,-1856.8 -7.9,-1860.8 -21.6,-1858.2 -14.9,-1839.4 -4.8,-1825 12.9,-1833')
  const open = grown(ring, -2)
  const tops: (Row[] | null)[] = [
    // The corner toward the drive is open for the first eight meters, on columns.
    [{ z: 9.2, high: 2.8, wide: 2.2, at: [5], made: 'louver' }],
    [],
    [{ z: 0.1, high: 3.4, wide: 3.4, at: [6, 13], made: 'louver' }],
    [],
    [],
    [{ z: 26, high: 2.2, wide: 4.6, pace: 5.1, made: 'louver' }, { z: 28.6, high: 1.8, wide: 4.6, pace: 5.1, made: 'louver' }, { z: 30.7, high: 1.4, wide: 4.6, pace: 5.1, made: 'louver' }],
  ]
  ring.forEach((a, i) => {
    const s = front(t, yellow, a, ring[(i + 1) % 6], i < 2 ? 8.2 : 0, 32.5, tops[i] ?? [])
    for (const z of [7.6, 24.6]) s.block(band, 0, s.long, z, z + 0.9, 0.12)
    s.block(band, -0.05, s.long + 0.05, 31.9, 32.9, 0.14)
    // No picture shows these walls. The panels between the bands take the size of those of the south part, which the photograph of 2009 shows: an estimate.
    for (const z of [12, 16.2, 20.4]) joint(s, z, 0, s.long, shaded(yellow, -0.22), 0.07)
    const bays = Math.max(1, Math.round(s.long / 5.4))
    for (let k = 1; k < bays; k++) s.pane(shaded(yellow, -0.22), (s.long * k) / bays - 0.035, (s.long * k) / bays + 0.035, i < 2 ? 8.5 : 0, 24.6, 0.012)
  })
  for (const p of line('0.6,-1856.2 -7.8,-1859.8 -14.4,-1858.6 -20.6,-1857.4')) column(t, p, 1, 0, 8.2, yellow)
  const set2 = line('0.4,-1853 -7,-1856.4 -18.4,-1854.4 -16.6,-1849.4')
  for (let i = 0; i < 3; i++) front(t, yellow, set2[i], set2[i + 1], 0, 8.2, i < 2 ? [{ z: 0.1, high: 4.4, wide: 3.8, pace: 5.4, made: 'louver' }] : [])
  t.quad(paint.soffit, ...([[...ring[0], 8.2], [...ring[1], 8.2], [...ring[2], 8.2], [...set2[2], 8.2]] as [V, V, V, V]))
  t.quad(paint.soffit, [...ring[0], 8.2], [...set2[2], 8.2], [...set2[1], 8.2], [...set2[0], 8.2])
  // The roof is a rim round an open deck where the coolers stand, four rows of four with their fans, and a row of tall louvers along the shore.
  const pit = line('-0.6,-1850.6 -8.6,-1847 -6.4,-1839.6 -2.2,-1829 9.2,-1833.8')
  level(t, paint.pale, open, 32, [[...pit].reverse()])
  hoop(t, band, ring, 32.9, grown(ring, -0.3), 32.9)
  hoop(t, shaded(yellow, -0.1), grown(ring, -0.3), 32.9, grown(ring, -0.3), 32)
  hoop(t, paint.pale, grown(ring, -0.3), 32, open, 32)
  hoop(t, shaded(yellow, -0.2), [...pit].reverse(), 26.2, [...pit].reverse(), 32)
  level(t, paint.worn, pit, 26.2)
  const u: XY = [0.43, -0.9],
    v: XY = [-0.9, -0.43]
  for (let row = 0; row < 4; row++) {
    const c: XY = [3.4 - u[0] * 4.6 * (row - 0.2) + v[0] * 4.4, 1832.6 - u[1] * 4.6 * (row - 0.2) + v[1] * 4.4 + 4.4]
    const q = (a: number, b: number): XY => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b]
    const box = [q(-1.25, -4.9), q(1.25, -4.9), q(1.25, 4.9), q(-1.25, 4.9)]
    hoop(t, '#c98a4e', box, 26.6, box, 26.85)
    hoop(t, paint.steel, box, 26.85, box, 28.9)
    level(t, '#d6d8d2', box, 28.9)
    for (let k = 0; k < 4; k++) {
      const [x, y] = q(0, -3.7 + k * 2.46)
      const disc = Array.from({ length: 10 }, (_, i): XY => [x + 0.95 * Math.cos((i * Math.PI) / 5), y + 0.95 * Math.sin((i * Math.PI) / 5)])
      hoop(t, '#8f9490', disc, 28.9, disc, 29.2)
      level(t, paint.room, disc, 29.05)
    }
  }
  // Five exhaust stacks in a row along the southwest edge, 5 m over the roof, and two units beside them (lidar, aerial).
  for (const [x, z] of [[-9.6, -1836.6], [-8.4, -1834.7], [-7.3, -1832.8], [-6.2, -1831], [-5.4, -1829.3]] as const) stack(t, [x, -z], 0.62, 32, 37, paint.steel)
  packaged(t, line('-12,-1845 -15.2,-1846.6 -13.8,-1849 -10.8,-1847.4'), 32, 35.6)
  packaged(t, line('-9.4,-1840.4 -12.4,-1842 -11.4,-1844.2 -8.4,-1842.6'), 32, 35)
  // The link to the yellow block, a floor lower.
  mass(t, { ring: '3.4,-1829 -4.8,-1825 -7,-1820.4 -3.6,-1817.8 6.4,-1822.6', foot: 0, deck: 26.1, top: 26.5, wall: yellow, roof: paint.pale, sides: { 0: null, 3: null } })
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
      0: sills.map((z) => ({ z, high: 2.35, wide: 1.45, at: threes, lights: 1, bars: [0.66], frame: '#6d7270', deep: 0.34 })), 1: [], 2: [],
      3: floors([29.2], { wide: 4.4, high: 1.6, pace: 5.6, lights: 3 }), 4: floors(sills, { wide: 3.2, high: 1.7, pace: 4.4, lights: 3 }), 5: floors(sills, { wide: 1.45, high: 2.35, pace: 4.4, lights: 1, from: 7 }),
    },
    feet: { 3: 27.9 },
  })
  // A pale line at each floor, and the piers between the groups of windows, a little proud.
  const north = new Side(t, ring[0], ring[1])
  for (const z of [4.95, 9.2, 13.6, 17.75, 21.9, 26.1, 30.6]) joint(north, z, 0, long, '#a4977c', 0.08, 0.015)
  for (let i = 0; i <= 8; i++) {
    const m = Math.min(long - 0.6, Math.max(0.6, i * each))
    north.block(shaded(precast, 0.12), m - 0.55, m + 0.55, 0, 32.4, 0.22)
  }
  // The entrance on the street: glass under a canopy on posts.
  slab(north, 33, 43, 4.1, 4.5, 4.4, paint.pier, paint.roof)
  for (const m of [33.6, 42.4]) post(north, m, 4, 0.4, 0.4, 0, 4.1, paint.pier)
  north.pane('#8f9290', 34.6, 41.4, 0, 3.5, 0.05)
  for (let k = 0; k < 4; k++) north.pane(gray, 34.75 + k * 1.68, 36.25 + k * 1.68, 0.1, 3.4, 0.07)
  // The stair towers at both ends.
  mass(t, { ring: '-141.4,-1685.6 -146.6,-1684.8 -145,-1676.4 -140.8,-1677', foot: 0, deck: 35.3, top: 35.65, wall: shaded(precast, 0.06), roof: paint.roof })
  mass(t, { ring: '-65.9,-1673.4 -70.6,-1672.8 -69.8,-1665.6 -65,-1666.2', foot: 0, deck: 35.3, top: 35.67, wall: shaded(precast, 0.06), roof: paint.roof })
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
// The garages: one structure in three parts, seven open decks on columns, with ramps on the roof (lidar, aerial). No picture
// shows their walls: the color, the bands and the glass of the stairs are estimated.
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
/** The stalls along a line from a to b on a deck: a white stroke every 2.7 m to one side or to both, and cars in a share of them. */
function stalls(t: Tools, a: XY, b: XY, z: (k: number) => number, o: { full?: number; both?: boolean; seed?: number; spine?: string } = {}) {
  const s = new Side(t, a, b)
  const n = Math.max(1, Math.floor(s.long / 2.7))
  const pace = s.long / n
  const out = Math.atan2(s.out[1], s.out[0])
  for (const way of o.both ? [1, -1] : [1]) {
    for (let i = 0; i <= n; i++) {
      const h = z(i / n) + 0.02
      t.quad('#e9e7de', s.at(i * pace - 0.06, h), s.at(i * pace + 0.06, h), s.at(i * pace + 0.06, h, 5.2 * way), s.at(i * pace - 0.06, h, 5.2 * way))
    }
    for (let i = 0; i < n; i++) {
      const roll = Math.abs(Math.sin((i + 1) * 12.9898 + (o.seed ?? 1) * 78.233 + way) * 43758.5453) % 1
      // Rows fill from one end, as the aerial has them near the ways into the hospital.
      if (roll > (o.full ?? 0.2) * (1.5 - i / n)) continue
      const p = s.at((i + 0.5) * pace, 0, 2.7 * way)
      car(t, [p[0], p[1]], z((i + 0.5) / n), out + (roll * 97 % 1 > 0.5 ? Math.PI : 0), Math.floor(roll * 1000 + i * 7))
    }
  }
  if (o.both) t.line(o.spine ?? '#e9e7de', a[0], a[1], b[0], b[1], 0.12, z(0.5) + 0.02)
}
/** A lamp on a deck: a pole with two heads. */
function lamp(t: Tools, [x, y]: XY, z: number) {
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
/** Between two heights along a ramp, by the share of the way. */
const along = (a: number, b: number) => (k: number) => a + (b - a) * k

/** The northwest garage, and the north half of the deck on the shore. */
function garageNorth(model: Model, id: number) {
  const t = group(model, 'Garage northwest • ' + id, id)
  const [n, w, s, seam] = [grid(68.8, -55.8), grid(-13.6, -55.8), grid(-13.6, 0), grid(68.8, 0)]
  const top = 20.2,
    low = 18.7
  openWalls(t, [grid(68.8, -10), n, w, s], [top, low, low, top], cream)
  const [ne, re, notch] = [grid(158, -19), grid(86.4, -19), grid(74.4, -16.6)]
  openWalls(t, [grid(140.6, 37.5), ne, re, notch, grid(68.8, -10)], [top, top, top, top, top], cream)
  // The way round the middle: level along the street, then up on both sides to the long aisle at the back.
  const at = (e: number, f: number): XY => [n[0] + (w[0] - n[0]) * e + (seam[0] - n[0]) * f, n[1] + (w[1] - n[1]) * e + (seam[1] - n[1]) * f]
  const rise = (f: number) => (f < 0.3 ? low : f > 0.92 ? top : low + ((f - 0.3) / 0.62) * (top - low))
  const [e0, e1, f0, f1] = [0.223, 0.738, 0.19, 0.84]
  const plate = (color: string, a: number, b: number, c: number, d: number, z0: number, z1: number) => t.quad(color, [...at(a, c), z0], [...at(b, c), z0], [...at(b, d), z1], [...at(a, d), z1])
  const [open, last] = [0.167, 0.272 + 5 * 0.1225]
  plate(paint.deck, 0, 1, 0, open, low, low)
  plate(paint.deck, e0, e1, open, 0.3, low, low)
  for (const [a, b] of [[0, e0 - 0.048], [e1 + 0.048, 1]]) {
    plate(paint.deck, a, b, open, 0.3, low, low)
    plate(paint.deck, a, b, 0.3, 0.92, low, top)
  }
  // The deck between the wells and past the last of them.
  for (const [a, b] of [[e0 - 0.048, e0], [e1, e1 + 0.048]]) for (let k = 0; k < 5; k++) plate(paint.deck, a, b, 0.272 + k * 0.1225, 0.2895 + k * 0.1225, rise(0.272 + k * 0.1225), rise(0.2895 + k * 0.1225))
  for (const [a, b] of [[e0 - 0.048, e0], [e1, e1 + 0.048]]) if (last < 0.92) plate(paint.deck, a, b, last, 0.92, rise(last), top)
  plate(paint.deck, 0, 1, 0.86, 1, rise(0.86), top)
  plate(paint.deck, e0, e1, f1, 0.86, rise(f1), rise(0.86))
  // The middle deck stands 4 m over the aisle on the street side and runs down to the back.
  const middle = (f: number) => 22.7 - ((f - f0) / (f1 - f0)) * (22.7 - rise(f1))
  plate(paint.deck, e0, e1, f0, f1, 22.7, rise(f1))
  t.quad(cream, [...at(e0, f0), low], [...at(e1, f0), low], [...at(e1, f0), 23.6], [...at(e0, f0), 23.6])
  t.quad(shaded(cream, -0.1), [...at(e1, f0 + 0.004), 22.7], [...at(e0, f0 + 0.004), 22.7], [...at(e0, f0 + 0.004), 23.6], [...at(e1, f0 + 0.004), 23.6])
  t.quad(paint.kerb, [...at(e0, f0), 23.6], [...at(e1, f0), 23.6], [...at(e1, f0 + 0.004), 23.6], [...at(e0, f0 + 0.004), 23.6])
  for (const e of [e0, e1]) t.quad(cream, [...at(e, f0), low], [...at(e, f1), rise(f1)], [...at(e, f1), rise(f1) + 0.5], [...at(e, f0), 23.6])
  // Six wells in a row down each side of it.
  for (const [a, b] of [[e0 - 0.048, e0 - 0.002], [e1 + 0.002, e1 + 0.048]])
    for (let k = 0; k < 6; k++) {
      const [c, d] = [0.167 + k * 0.1225, 0.272 + k * 0.1225]
      well(t, [at(a, c), at(b, c), at(b, d), at(a, d)], (p) => rise(((p[0] - n[0]) * (seam[0] - n[0]) + (p[1] - n[1]) * (seam[1] - n[1])) / ((seam[0] - n[0]) ** 2 + (seam[1] - n[1]) ** 2)), cream)
    }
  const row = (a: [number, number], b: [number, number], z: (k: number) => number, full: number, seed: number, both = false) => stalls(t, at(...a), at(...b), z, { full, seed, both })
  row([0.985, 0.01], [0.03, 0.01], () => low, 0.42, 3)
  row([0.01, 0.1], [0.01, 0.8], (k) => rise(0.1 + 0.7 * k), 0.8, 5)
  row([e0 - 0.052, 0.9], [e0 - 0.052, 0.2], (k) => rise(0.9 - 0.7 * k), 0.75, 7)
  row([e1 + 0.052, 0.2], [e1 + 0.052, 0.88], (k) => rise(0.2 + 0.68 * k), 0.12, 9)
  row([0.99, 0.95], [0.99, 0.12], (k) => rise(0.95 - 0.83 * k), 0.12, 11)
  row([0.06, 0.99], [0.9, 0.99], () => top, 0.5, 13)
  row([e0 + 0.004, f0 + 0.05], [e0 + 0.004, f1 - 0.03], (k) => middle(f0 + 0.05 + k * (f1 - f0 - 0.08)), 0.35, 15)
  row([e1 - 0.004, f1 - 0.03], [e1 - 0.004, f0 + 0.05], (k) => middle(f1 - 0.03 - k * (f1 - f0 - 0.08)), 0.1, 17)
  row([0.48, f1 - 0.06], [0.48, f0 + 0.08], (k) => middle(f1 - 0.06 - k * (f1 - f0 - 0.14)), 0.14, 19, true)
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
  // Yellow lines down the aisles.
  const yellow = (a: [number, number], b: [number, number], z: number) => t.line('#d8b84a', ...at(...a), ...at(...b), 0.14, z)
  yellow([0.86, 0.145], [0.14, 0.145], low + 0.02)
  yellow([0.86, 0.9], [0.1, 0.9], rise(0.9) + 0.06)
  // The north half of the deck on the shore.
  const shoreDeck = [grid(140.6, 37.5), grid(115.2, 26.2), grid(92.7, -1.2), grid(68.8, 0), grid(68.8, -10), notch, re, ne].reverse()
  level(t, paint.deck, turnOf(shoreDeck) > 0 ? shoreDeck : [...shoreDeck].reverse(), top)
  // Its rows lie 18.5 m apart, as the aerial has them, with a yellow line down the middle of each and the lamps on it.
  stalls(t, grid(88, -18.6), grid(153, -18.6), () => top, { full: 0.3, seed: 21 })
  stalls(t, grid(146, -2), grid(84, -2), () => top, { full: 0.4, seed: 23, both: true, spine: '#d8b84a' })
  for (const e of [92, 113, 134]) lamp(t, grid(e, -2), top)
  for (const [e, f] of [[0.48, 0.42], [0.48, 0.68], [0.9, 0.5]] as const) lamp(t, at(e, f), e === 0.48 ? middle(f) : rise(f))
  // The stair and lift towers: round ones at two corners, square ones on the walks to the hospital.
  for (const [x, z, h] of [[-13.6, -1684.4, 19.9], [-77.4, -1626.8, 20.6]] as const) {
    const ring = (r: number) => Array.from({ length: 14 }, (_, i): XY => [x + r * Math.cos((i * Math.PI) / 7), -z + r * Math.sin((i * Math.PI) / 7)])
    hoop(t, paint.white, ring(2.6), 0, ring(2.6), h)
    hoop(t, paint.kerb, ring(2.6), h, ring(2.3), h)
    hoop(t, shaded(paint.white, -0.15), ring(2.3), h, ring(2.3), h - 2.6)
    level(t, paint.concrete, ring(2.3), h - 2.6)
    for (let k = 1; k < 7; k++) hoop(t, paint.room, ring(2.62).slice(8, 12), 2.89 * k - 1.1, ring(2.62).slice(8, 12), 2.89 * k - 0.2, true)
  }
  tower(t, '3.4,-1682 -0.8,-1685.6 -5.9,-1681 -1.6,-1677.4', 0, 26.85)
  tower(t, '21.6,-1665.4 16,-1670.2 13.4,-1665.2 17.6,-1660.8', 0, 28.9)
  tower(t, '32.8,-1644.2 29.6,-1640.8 23.4,-1646.9 26.8,-1650.4', 9, 28.2)
  tower(t, '77.8,-1709.2 75.4,-1713.8 71.4,-1711.2 75.6,-1706.8', top, 23.7)
}
/** A stair and lift tower with a door on the top deck and a band of windows up it. */
function tower(t: Tools, ring: string, foot: number, top: number) {
  mass(t, { ring, foot, deck: top - 0.3, top, wall: paint.white, roof: paint.pale, rows: foot < 9 ? floors([2, 5, 8, 11, 14, 17], { wide: 1, high: 1.5, pace: 9, lights: 1 }) : [], cope: paint.kerb })
}
/** The garage on the shore, the south half of its deck. */
function garageEast(model: Model, id: number) {
  const t = group(model, 'Garage east • ' + id, id)
  const top = 20.2
  const [se, ne] = [grid(128.6, 76.3), grid(140.6, 37.5)]
  openWalls(t, [grid(60.8, 76.3), se, ne], [top, top, top], cream)
  // Three wells through the decks near the west side, one of them round a corner.
  const wells = [line('45.6,-1633.4 40.6,-1638.6 36.6,-1634.6 41.4,-1629.4'), line('59.4,-1618.2 52.4,-1625 45.6,-1618 50,-1613.8 53.4,-1617.4 56,-1614.8'), line('71.8,-1604.6 65.8,-1611 62,-1607.4 68,-1601')]
  const ring = [ne, grid(115.2, 26.2), grid(92.7, -1.2), grid(68.8, 0), grid(60.8, 0), grid(60.8, 76.3), se]
  level(t, paint.deck, turnOf(ring) > 0 ? ring : ring.reverse(), top, wells.map((r) => (turnOf(r) > 0 ? [...r].reverse() : r)))
  for (const r of wells) well(t, r, () => top, cream)
  stalls(t, grid(122, 75.9), grid(78, 75.9), () => top, { full: 0.06, seed: 31 })
  stalls(t, grid(138, 17.8), grid(84, 17.8), () => top, { full: 0.3, seed: 33, both: true, spine: '#d8b84a' })
  stalls(t, grid(132, 36.5), grid(84, 36.5), () => top, { full: 0.16, seed: 35, both: true, spine: '#d8b84a' })
  stalls(t, grid(126, 56), grid(84, 56), () => top, { full: 0.08, seed: 36, both: true, spine: '#d8b84a' })
  stalls(t, between(ne, se, 0.03), between(ne, se, 0.93), () => top, { full: 0.1, seed: 37 })
  t.line('#d8b84a', ...grid(70, 4), ...grid(70, 66), 0.14, top + 0.02)
  for (const [e, f] of [[91, 17.8], [113, 17.8], [134, 17.8], [91, 36.5], [108, 36.5], [91, 56], [108, 56]] as const) lamp(t, grid(e, f), top)
  tower(t, '76.8,-1590.8 72.6,-1588.4 67,-1583.6 70,-1580.4 78,-1587.8', top - 0.5, 28.2)
  tower(t, '117.6,-1627.4 113.4,-1631.6 110.8,-1629 115.2,-1624.8', top, 23.65)
}
/** The south garage with its four ramps, and the low clinic along its foot. */
function garageSouth(model: Model, id: number) {
  const t = group(model, 'Garage south • ' + id, id)
  const top = 20.2
  const [sw, s, se] = [grid(-13.6, 0), grid(-13.6, 76.5), grid(60.8, 76.5)]
  openWalls(t, [sw, s, se], [top, top, top], cream)
  const quad = (color: string, a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => t.quad(color, ...([d, c, b, a].map(([e, f, z]): V => [...grid(e, f), z]) as [V, V, V, V]))
  // The two aisles, level, and four strips between them: the outer two run down to the northeast, the inner two up.
  quad(paint.deck, [-13.6, 0, top], [0, 0, top], [0, 76.5, top], [-13.6, 76.5, top])
  quad(paint.deck, [46, 19, 19.6], [61, 19, top], [61, 57, top], [46, 57, 19.6])
  const ramp = (f0: number, f1: number, e0: number, e1: number, z0: number, z1: number, seed: number, full: number) => {
    quad(paint.deck, [e0, f0, z0], [e1, f0, z1], [e1, f1, z1], [e0, f1, z0])
    // Its low walls, from the deck beside it to a curb over its own.
    for (const f of [f0, f1]) {
      quad(cream, [e0, f, 19.4], [e1, f, 19.4], [e1, f, z1 + 0.85], [e0, f, z0 + 0.85])
      quad(paint.kerb, [e0, f, z0 + 0.85], [e1, f, z1 + 0.85], [e1, f + 0.22, z1 + 0.85], [e0, f + 0.22, z0 + 0.85])
      quad(shaded(cream, -0.1), [e1, f + 0.22, 19.4], [e0, f + 0.22, 19.4], [e0, f + 0.22, z0 + 0.85], [e1, f + 0.22, z1 + 0.85])
    }
    // And the wall across its high end, which looks away from the ramp.
    const [high, h0, h1] = z0 > z1 ? [e0, f1, f0] : [e1, f0, f1]
    quad(cream, [high, h0, 19.4], [high, h1, 19.4], [high, h1, Math.max(z0, z1) + 0.85], [high, h0, Math.max(z0, z1) + 0.85])
    const z = along(z0, z1)
    stalls(t, grid(e0 + 2, f0 + 0.3), grid(e1 - 2, f0 + 0.3), (k) => z(k), { full, seed })
    stalls(t, grid(e1 - 2, f1 - 0.3), grid(e0 + 2, f1 - 0.3), (k) => z(1 - k), { full: full / 2, seed: seed + 1 })
  }
  quad(paint.deck, [0, 0, top], [11, 0, 19.7], [11, 19, 19.7], [0, 19, top])
  // The face of the step where the north garage's deck runs on beside it.
  quad(cream, [0, 0, top - 0.02], [11, 0, 19.68], [11, 0, top], [0, 0, top])
  quad(paint.deck, [0, 57, top], [11, 57, 19.7], [11, 76, 19.7], [0, 76, top])
  ramp(0.3, 19, 11, 61, 22.7, top, 41, 0.42)
  ramp(19, 38, 0, 46, top, 22.2, 43, 0.12)
  ramp(38, 57, 0, 46, top, 22.2, 45, 0.08)
  ramp(57, 75.6, 11, 61, 22.6, top, 47, 0.1)
  stalls(t, grid(-13.3, 74), grid(-13.3, 1), () => top, { full: 0.3, seed: 49 })
  t.line('#d8b84a', ...grid(-5, 3), ...grid(-5, 73), 0.14, top + 0.02)
  for (const [e, f, z] of [[30, 19, 21.4], [12, 38, 20.7], [40, 38, 22], [28, 57, 21.3]] as const) lamp(t, grid(e, f), z)
  tower(t, '-14.8,-1564.8 -10.6,-1560.2 -14,-1557.4 -18.2,-1561.6', 0, 23.9)
  tower(t, '16.4,-1534.6 12.6,-1530.8 9.8,-1533.6 13.6,-1537.4', top, 23.2)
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
  const [glassy, white] = ['#7fa3ae', '#e4e4de']
  const c: XY = [-107.5, 1706.8]
  const [r0, r1, n] = [14.6, 24.6, 9]
  const p = (r: number, a: number, z: number): V => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), z]
  // Nine blades from the wall of the wing round to the walk, each on two ribs, and gaps between them that show the bars.
  const [from, each] = [0.02, 0.166]
  for (let i = 0; i < n; i++) {
    const [a, b] = [from + i * each + 0.014, from + (i + 1) * each - 0.014]
    t.quad(glassy, p(r0, a, 6.5), p(r1, a, 6), p(r1, b, 6), p(r0, b, 6.5))
    t.quad(glassy, p(r0, b, 6.46), p(r1, b, 5.96), p(r1, a, 5.96), p(r0, a, 6.46))
    for (const k of [a, b]) t.rod(white, p(r0, k, 6.55), p(r1 + 2.2, k, 5.98), 0.06, 0.06, 4)
    for (const r of [17, 19.5, 22]) t.rod(white, p(r, a, 6.42 - (r - r0) * 0.05), p(r, b, 6.42 - (r - r0) * 0.05), 0.04, 0.04, 4)
    t.rod(white, p(r1 - 3.4, a, 5.9), p(r1 - 3.4, b + 0.028, 5.9), 0.14, 0.14, 6)
    if (i % 2 === 0) t.rod(white, p(r1 - 3.4, a, 0), p(r1 - 3.4, a, 5.9), 0.16, 0.16, 7)
    // The outer end of every blade is a white plate.
    t.quad('#dcdad2', p(r1, a, 6.02), p(r1 + 2.2, a, 5.94), p(r1 + 2.2, b, 5.94), p(r1, b, 6.02))
  }
  t.rod(white, p(r1 - 3.4, from + n * each, 0), p(r1 - 3.4, from + n * each, 5.9), 0.16, 0.16, 7)
  /** A flat roof of glass on a frame: four corners with their heights, bars both ways and posts at the corners. */
  const sheet = (color: string, q: [V, V, V, V], across: number, down: number) => {
    t.quad(color, q[0], q[1], q[2], q[3])
    t.quad(color, ...([q[3], q[2], q[1], q[0]].map(([x, y, z]): V => [x, y, z - 0.05]) as [V, V, V, V]))
    const mix = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k + 0.03]
    for (let i = 0; i <= across; i++) t.rod(white, mix(q[0], q[1], i / across), mix(q[3], q[2], i / across), 0.05, 0.05, 4)
    for (let i = 0; i <= down; i++) t.rod(white, mix(q[0], q[3], i / down), mix(q[1], q[2], i / down), 0.05, 0.05, 4)
    for (const [x, y, z] of q) t.rod(white, [x, y, 0], [x, y, z - 0.05], 0.13, 0.13, 7)
  }
  sheet(glassy, [[-147.4, 1733.6, 5.9], [-144.8, 1727.2, 6.8], [-138.2, 1726.8, 6.8], [-138.2, 1735, 6.15]], 4, 5)
  sheet('#86a29c', [[-42.4, 1728.4, 5.1], [-33.4, 1720.7, 5.1], [-30.6, 1723.9, 5.1], [-39.8, 1731, 5.1]], 7, 2)
  // The white frame between the fan and the wing has no roof: two long bars and seven across.
  const bar = (a: V, b: V, r = 0.1) => t.rod(white, a, b, r, r, 4)
  for (const [q, r] of [[[-107.2, 1740, 6], [-107.2, 1731.4, 6]], [[-102.2, 1741, 6], [-103.2, 1731.4, 6]]] as [V, V][]) {
    bar(q, r)
    for (const [x, y] of [q, r]) t.rod(white, [x, y, 0], [x, y, 6], 0.13, 0.13, 7)
  }
  for (let i = 0; i < 7; i++) bar([-107.2, 1740 - i * 1.43, 6.08], [-102.2 - i * 0.17, 1741 - i * 1.6, 6.08], 0.07)
  // Bare frames for shade, bars that cross over posts: one on the terrace by the low building, one in the garden west of the south tower.
  for (const [h, ...bars] of [[4.7, [-46.5, 1694.5, -40.4, 1701.2], [-44.6, 1702.6, -40.6, 1693.8]], [5.1, [-173.2, 1671.6, -159.6, 1675.6], [-170.6, 1677.4, -163.4, 1667.8]]] as [number, ...[number, number, number, number][]][])
    for (const [x0, y0, x1, y1] of bars) {
      bar([x0, y0, h], [x1, y1, h], 0.12)
      for (const [x, y] of [[x0, y0], [x1, y1]]) t.rod(white, [x, y, 0], [x, y, h], 0.12, 0.12, 7)
    }
  t.part.finish = { ...finish, [glassy]: 'glass', '#86a29c': 'glass' }
}
function shed(model: Model, id: number) {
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
 * 60.6 m. No height is published and no licensed picture shows it, so the glass is plain and gray, and how far up it has
 * been closed is a guess (DECISIONS.md, "The hospital is drawn by hand from its lidar").
 */
const [plaza, storey, over, southeast] = [7.8, 4.4, 12, [-56, 1880] as XY]
export const tanejaTop = plaza + storey * over
/** A place in the tower: along its grid to the east and across it to the north, from the column at its southeast corner. */
const inTower = (u: number, v: number): XY => [southeast[0] + u * 0.9864 + v * 0.1644, southeast[1] - u * 0.1644 + v * 0.9864]
/** Its outline. The southwest corner is left out: a tank shed stood there in 2025, and no column. */
const plan: XY[] = [[-39, -1.4], [10.6, -1.4], [10.6, 50.6], [-66, 50.6], [-66, 7.6], [-39, 7.6]]
export const tanejaRing = plan.map(([u, v]) => inTower(u, v))
function taneja(model: Model, id: number) {
  const t = group(model, 'Taneja Tower, being built • ' + id, id, { source: 'USGS lidar, FL Hillsborough Pinellas B24', date: '2026', confidence: 'estimated', basis: 'Columns, their grid and the crane masts as measured in January 2025. Thirteen floors and the topping out of April 2026 are on record. Its height, about 61 m, its east edge and its glass are estimated.' })
  // It opens in 2028: no window of it is lit before.
  t.part.vacant = true
  // The ground is made up: 0.6 m over the lawns beside it (lidar), and still a building site.
  const earth = '#b0a38a', frame = '#c3beb2', edge = '#cbc7bc', inside = '#6d6a64'
  const made = line('-160.6,-1887.6 -167.4,-1899.4 -155.8,-1912 -146.8,-1924.4 -137.8,-1931.4 -127.8,-1943.8 -118.8,-1950.4 -106.9,-1965 -96,-1970.8 -84.2,-1970.4 -72.4,-1963.6 -61.4,-1953.6 -52.4,-1941.6 -41.4,-1930.6 -34.4,-1920.8 -30.2,-1911.8 -29,-1890.2 -30.4,-1876 -55,-1881 -99,-1887 -123,-1889')
  const pad = turnOf(made) > 0 ? made : [...made].reverse()
  hoop(t, shaded(earth, -0.05), pad, 0.07, grown(pad, -3.2), 0.6)
  level(t, earth, grown(pad, -3.2), 0.6)
  const ring = turnOf(tanejaRing) > 0 ? tanejaRing : [...tanejaRing].reverse()
  const back = grown(ring, -1.1)
  const closed = 8
  const at = (k: number) => (k ? plaza + storey * (k - 1) : 0)
  // Floor by floor: the edge of the slab, and under it glass where the front is closed, or the dark between the columns.
  for (let k = 1; k <= over + 1; k++) {
    const [foot, top] = [at(k - 1), at(k)]
    hoop(t, edge, ring, top - 0.42, ring, top)
    const shut = k > 1 && k <= closed
    if (shut) for (const [i, a] of ring.entries()) {
      const s = new Side(t, a, ring[(i + 1) % ring.length])
      const bays = Math.max(1, Math.round(s.long / 4.6))
      const wide = s.long / bays
      s.pane('#8f9896', 0, s.long, foot, top - 0.42, -0.14)
      for (let m = 0; m < bays; m++) for (const [l, r] of [[0.06, wide / 2 - 0.03], [wide / 2 + 0.03, wide - 0.06]]) s.pane(gray, m * wide + l, m * wide + r, foot + 0.95, top - 0.5, -0.1)
    }
    else {
      hoop(t, inside, grown(ring, -7), foot, grown(ring, -7), top - 0.42)
      hoop(t, shaded(edge, -0.2), back, top - 0.42, ring, top - 0.42)
      if (foot) rail(t, grown(ring, -0.3), foot, '#c99b4a', 1.05, false, 4.6)
      if (foot) hoop(t, shaded(edge, -0.05), ring, foot + 0.004, grown(ring, -7), foot + 0.004)
    }
  }
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length]
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9.2)
    for (let k = 0; k < n; k++) {
      const p = between(back[i], back[(i + 1) % ring.length], k / n)
      column(t, p, 0.9, 0, plaza - 0.42, frame)
      column(t, p, 0.8, at(closed), tanejaTop - 0.42, frame)
    }
  }
  level(t, '#b7b4aa', ring, tanejaTop)
  rail(t, grown(ring, -0.3), tanejaTop, '#c99b4a', 1.05, false, 4.6)
  // The two shafts for stairs and lifts stand a floor over the roof.
  for (const [u, v, wide, deep] of [[-44, 22, 9, 12], [-12, 24, 12, 9]]) mass(t, { ring: [inTower(u, v), inTower(u + wide, v), inTower(u + wide, v + deep), inTower(u, v + deep)], foot: tanejaTop, deck: tanejaTop + 4.6, top: tanejaTop + 4.9, wall: '#beb9ad', roof: '#aeaba2' })
  // Two tower cranes on the masts the lidar has. Both are taller than the frame by now, and which way they point is a guess.
  for (const [x, z, high, way] of [[-124, -1907, tanejaTop + 13, 0.5], [-27.5, -1899.5, tanejaTop + 22, 2.6]] as const) crane(t, [x, -z], high, way)
}
/** A tower crane: a mast of lattice, a cab, a jib with its hook, and a short arm with the weight. */
function crane(t: Tools, [x, y]: XY, high: number, way: number) {
  const yellow = '#d9b53a'
  t.slab('#bdb9ae', [[x - 3, y - 3], [x + 3, y - 3], [x + 3, y + 3], [x - 3, y + 3]], 0, 0.6)
  const leg = (k: number): XY => [x + (k === 1 || k === 2 ? 0.95 : -0.95), y + (k > 1 ? 0.95 : -0.95)]
  for (let k = 0; k < 4; k++) {
    t.rod(yellow, [...leg(k), 0.6], [...leg(k), high], 0.13, 0.13, 3)
    for (let z = 0.6, i = 0; z + 3.6 < high; z += 3.6, i++) t.rod(yellow, [...leg(i % 2 ? (k + 1) % 4 : k), z], [...leg(i % 2 ? k : (k + 1) % 4), z + 3.6], 0.06, 0.06, 3)
  }
  const [e, n] = [Math.cos(way), Math.sin(way)]
  const p = (m: number, side: number, z: number): V => [x + e * m - n * side, y + n * m + e * side, z]
  const [jib, tail] = [46, -15]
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
  pavilion(model, id)
  helipads(model, id, b)
  center(model, id, tint)
  northern(model, id, tint)
  yWing(model, id)
  hospital1927(model, id)
  southern(model, id, tint)
}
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
