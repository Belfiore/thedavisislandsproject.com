// The terminal of Peter O. Knight Airport, city-318208, its wing, city-350201, and the covered walk between them.
//
// The outline and every fold of the white roof, the canopy over the way in, the terrace with its walls, the shade sails, the
// flat roof of the wing, its ribbed canopy and the ramp beside it are off the USGS lidar of January 2025 and the County aerial of
// December 2022, point by point. The colors of the walls are the ones on record (data/scene/looks-by-hand-2026.json). A
// photograph from the ramp (references.md, the amphibian of the airport's open day) shows the wing's white walls and its flat
// white rim. Where the panes, the doors and the posts stand in the walls is estimated, and the parts say so.
//
// Places are scene meters, x east and z south, with the height over the ground beside it as the third.
import { ShapeUtils, Vector2 } from 'three'
import { Tools, type Model, type Provenance } from './parts'
import type { Tint } from './villa-de-leon'

export const terminalId = 'city-318208'
export const terminalWing = 'city-350201'
export const terminalWalk = 'osm-624437023'

const lawn = 0.5
type XZ = [x: number, z: number]
type At = [x: number, z: number, high: number]
type V = [number, number, number]

const seen: Provenance = { source: 'USGS lidar 2025, County aerial 2022', date: '2025-01', confidence: 'measured', basis: 'The roof with its folds, the canopy, the terrace, the walls of the beds, the sails and the wing’s roofs as measured.' }
const walled: Provenance = {
  source: 'The colors on record, Google Street View, December 2026, and a photograph from the ramp',
  date: '2026-12',
  confidence: 'estimated',
  basis: 'The colors of walls, tile and glass are the ones on record. How far the walls stand in under the roof, where the panes divide and where the posts stand are the ordinary make.',
}

const wall = '#e9eae6',
  roof = '#f6f5f1',
  edge = '#ecebe6',
  soffit = '#cfc9ba',
  tile = '#9eaab3',
  louver = '#35332e',
  glass = '#1c2a30',
  door = '#f4f3ee',
  metal = '#dfe1de',
  steel = '#c5c8c4',
  low = '#f1f0ea',
  terrace = '#cbc2ae',
  soil = '#7d6a56',
  sail = '#e2dccd',
  iron = '#2f3331',
  wingWall = '#e5e4dc',
  wingRoof = '#8f8c88',
  crimson = '#982429',
  teal = '#4a6560'

/** The edge of the white roof from its western corner round by the north to the eastern one, and round by the south, with its height at each corner. */
const north: At[] = [[781, 1046.3, 4.3], [784.7, 1042.3, 3.85], [790.9, 1044, 3.9], [794.2, 1043.6, 4.05], [796.9, 1045.6, 3.95], [802.7, 1045.1, 4.8], [807, 1048.3, 3.9], [811, 1048, 4.4], [813, 1050, 3.88], [819.7, 1051.6, 3.72], [820.9, 1057, 4.4]]
const south: At[] = [north[0], [782.3, 1052, 3.68], [788.8, 1053.6, 3.7], [791.2, 1055.7, 4.1], [794.3, 1055.3, 3.7], [797.7, 1057.5, 3.85], [800.4, 1058.3, 4.65], [804.7, 1058, 3.7], [807.7, 1060.1, 4.3], [810.6, 1059.6, 3.65], [817, 1061.2, 3.72], north[10]]
/** The middle of the roof, where the folds of either side meet. */
const spine: At[] = [north[0], [785.6, 1048.1, 4.3], [789.8, 1049, 4.3], [793.4, 1049.8, 4.32], [796.6, 1050.6, 4.42], [801.6, 1052, 4.9], [806, 1053.4, 4.36], [809.3, 1054.2, 4.32], [812.4, 1055, 4.2], [817, 1056.2, 4.18], north[10]]
/** The canopy over the way in: a trough that falls from the roof and turns up at its far end. */
const canopy: Record<'a' | 'b' | 'c' | 'd' | 'near' | 'far' | 'tip', At> = { a: [797.7, 1057.5, 3.86], b: [800.4, 1058.3, 3.86], c: [794.7, 1064.9, 4], d: [799.7, 1066, 4.1], near: [798.9, 1058.4, 3.45], far: [797.7, 1062.7, 3.35], tip: [797.3, 1065.5, 4.42] }
/** The floor of the terrace on the side of the ramp, which stands as high as the floor inside. */
const floor = 0.78
const deck: XZ[] = [[809.7, 1042.5], [814.3, 1044.1], [821.9, 1050.4], [821, 1054.4], [819.9, 1054.4], [817, 1056], [805, 1052], [807, 1048.3]]
/** Its western part, which falls a little toward the bed there, round the middle of it. */
const falls: At[] = [[801.4, 1040.7, 0.57], [805.8, 1041.7, 0.62], [809.7, 1042.5, floor], [807, 1048.3, floor], [802.7, 1046.6, 0.72], [801, 1046.4, 0.7], [801.2, 1042.4, 0.62]]

class Drawn extends Tools {
  constructor(model: Model, name: string, id: number, from: Provenance) {
    super(model, name, id, (u, v, h) => [u, lawn + h, -v])
    this.part.from = from
  }
  /** A face of three or four corners that looks the way `to` points: x, z and up. */
  face(hex: string, to: V, ...list: At[]) {
    const [a, b, c] = list
    const [p, q] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]]
    // The scene is laid with z to the south, so this is turned about from the usual sense.
    const n: V = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
    const right = -(n[0] * to[0] + n[1] * to[1] + n[2] * to[2]) > 0
    const at = (right ? list : list.slice().reverse()).map(([x, z, h]): V => [x, -z, h])
    this.quad(hex, at[0], at[1], at[2], at[3])
  }
  up(hex: string, ...list: At[]) {
    this.face(hex, [0, 0, 1], ...list)
  }
  /** A flat floor of any outline. */
  flat(hex: string, ring: XZ[], high: number) {
    for (const [a, b, c] of ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), [])) this.up(hex, [...ring[a], high], [...ring[b], high], [...ring[c], high])
  }
  /** A strip of wall from one place to another that looks to the left of the way (`side` 1) or to the right. */
  stand(hex: string, [ax, az]: XZ, [bx, bz]: XZ, from: number, to: number, side: 1 | -1 = 1, [ha, hb] = [to, to]) {
    this.face(hex, [(bz - az) * side, -(bx - ax) * side, 0], [ax, az, from], [bx, bz, from], [bx, bz, hb], [ax, az, ha])
  }
  /** The rim that hangs from the edge of a roof between two of its corners. */
  hem(hex: string, a: At, b: At, deep: number, side: 1 | -1 = 1) {
    this.face(hex, [(b[1] - a[1]) * side, -(b[0] - a[0]) * side, 0], [a[0], a[1], a[2] - deep], [b[0], b[1], b[2] - deep], b, a)
  }
  /** A wall of some thickness along a line, with its top and its ends, on ground that may rise along it. */
  low(line: XZ[], thick: number, from: number, high: number | number[], hex: string, cap = hex) {
    const at = (i: number) => (typeof high === 'number' ? high : high[i])
    const [l, r] = [beside(line, thick / 2), beside(line, -thick / 2)]
    for (let i = 0; i + 1 < line.length; i++) {
      this.stand(hex, l[i], l[i + 1], from, 0, 1, [at(i), at(i + 1)])
      this.stand(hex, r[i], r[i + 1], from, 0, -1, [at(i), at(i + 1)])
      this.up(cap, [...l[i], at(i)], [...l[i + 1], at(i + 1)], [...r[i + 1], at(i + 1)], [...r[i], at(i)])
    }
    const n = line.length - 1
    this.stand(hex, r[0], l[0], from, at(0), 1)
    this.stand(hex, l[n], r[n], from, at(n), 1)
  }
  post(hex: string, [x, z]: XZ, from: number, to: number, r = 0.06, top = r) {
    this.rod(hex, [x, -z, from], [x, -z, to], r, top, 8)
  }
  /** A rail of posts and two or more bars along a line. */
  rail(hex: string, line: At[], high: number, bars: number[], apart = 1.6) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]]
      for (const h of bars) this.rod(hex, [a[0], -a[1], a[2] + h], [b[0], -b[1], b[2] + h], 0.025, 0.025, 4)
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / apart))
      for (let k = i ? 1 : 0; k <= n; k++) {
        const p = [0, 1, 2].map((j) => a[j] + ((b[j] - a[j]) * k) / n) as V
        this.rod(hex, [p[0], -p[1], p[2]], [p[0], -p[1], p[2] + high], 0.035, 0.035, 4)
      }
    }
  }
}
/** A line moved to its left by `off`, its corners kept as sharp as they are. */
function beside(line: XZ[], off: number, closed = false): XZ[] {
  const n = line.length
  const way = (i: number, j: number): XZ => {
    const [a, b] = [line[(i + n) % n], line[(j + n) % n]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]
  }
  return line.map(([x, z], i) => {
    const u = closed || i ? way(i - 1, i) : way(0, 1),
      v = closed || i < n - 1 ? way(i, i + 1) : way(n - 2, n - 1)
    const k = off / Math.max(0.45, 1 + u[0] * v[0] + u[1] * v[1])
    return [x + (u[0] + v[0]) * k, z + (u[1] + v[1]) * k]
  })
}
/** The faces between two lines that begin and end together, laid from one to the other by how far along each one is. */
function between(a: At[], b: At[], draw: (p: At, q: At, r: At) => void) {
  const share = (line: At[]) => {
    const s = [0]
    for (let i = 1; i < line.length; i++) s.push(s[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
    return s.map((v) => v / s[s.length - 1])
  }
  const [s, t] = [share(a), share(b)]
  for (let i = 0, j = 0; i + 1 < a.length || j + 1 < b.length; ) {
    const first = j + 1 >= b.length || (i + 1 < a.length && s[i + 1] <= t[j + 1])
    if (first) draw(a[i], a[i + 1], b[j]), i++
    else draw(a[i], b[j + 1], b[j]), j++
  }
}

/** Draws the terminal in place of its measured mass, close to. */
export function drawTerminal(model: Model, id: number, _tint: Tint) {
  const t = new Drawn(model, `Airport terminal • ${terminalId}`, id, seen)
  t.part.finish = { [roof]: 'stucco', [edge]: 'stucco', [sail]: 'membrane', [low]: 'stucco', [terrace]: 'concrete' }
  // The roof: each half falls and rises in folds from the edge to the middle.
  for (const side of [north, south]) between(side, spine, (p, q, r) => { if (p !== q && q !== r && p !== r) t.up(roof, p, q, r) })
  const round = [...north, ...south.slice(1, -1).reverse()]
  round.forEach((a, i) => t.hem(edge, a, round[(i + 1) % round.length], 0.26))
  // The canopy over the way in, with its rim, on one stout pier that narrows downward.
  {
    const { a, b, c, d, near, far, tip } = canopy
    for (const list of [[a, near, far, c], [near, b, d, far], [c, far, tip], [far, d, tip]]) t.up(roof, ...list)
    for (const [p, q] of [[a, c], [c, tip], [tip, d], [d, b]]) t.hem(edge, p, q, 0.24, -1)
    t.post(wall, [797.4, 1063.9], 0, 3.5, 0.34, 0.46)
  }

  // ---- The terrace on the ramp side: its floor, three steps up to it, its rail and the walls of its beds.
  t.flat(terrace, deck, floor)
  falls.forEach((p, k) => t.up(terrace, p, falls[(k + 1) % falls.length], [804.8, 1043.9, 0.66]))
  deck.slice(0, 3).forEach((a, k) => t.stand(low, a, deck[k + 1], 0, floor))
  t.stand(low, [801.4, 1040.7], [805.8, 1041.7], 0, 0, 1, [0.57, 0.62])
  // From its western end a ramp goes down between the beds, first to the north and then along the building.
  t.up(terrace, [797.5, 1038.4, 0.43], [801.4, 1040.7, 0.57], [801.2, 1042.4, 0.62], [797.3, 1039.8, 0.43])
  t.up(terrace, [797.5, 1038.4, 0.43], [797.3, 1039.8, 0.43], [789.2, 1040.7, 0.04], [789.3, 1039.4, 0.04])
  {
    const edge: XZ[] = [[805.9, 1041.72], [809.7, 1042.5], [814.1, 1044]]
    for (const k of [1, 2, 3, 4]) {
      const h = floor * (1 - k / 5)
      const [p, q, r] = beside(edge, 0.33 * k),
        [p0, q0, r0] = beside(edge, 0.33 * (k - 1))
      t.up(terrace, [...p, h], [...q, h], [...q0, h], [...p0, h])
      t.up(terrace, [...q, h], [...r, h], [...r0, h], [...q0, h])
      for (const [a, b] of [[p, q], [q, r], [r, r0], [p0, p]]) t.stand('#b3aa97', a, b, 0, h)
    }
  }
  t.rail(iron, [[814.3, 1044.1, floor], [821.9, 1050.4, floor], [821, 1054.3, floor]], 1.08, [0.12, 0.6, 1.04], 1.5)
  for (const [ring, earth] of [
    [[[782.2, 1042.9], [782.5, 1040.2], [789.2, 1039.4], [789.2, 1043.4]], 0.72],
    [[[789.2, 1040.7], [797.3, 1039.8], [801.2, 1042.4], [801, 1045.2], [797, 1045.4], [794.2, 1043.7], [790.9, 1044.1], [789.2, 1043.5]], 0.74],
    [[[780.7, 1045.6], [779.2, 1052.9], [789.4, 1060.7], [796.2, 1060.4], [797.6, 1057.6], [794.3, 1055.4], [789, 1053.6], [782.3, 1052]], 0.7],
    [[[800.4, 1058.4], [800.1, 1061.4], [805.7, 1065.1], [818.4, 1063.7], [819.8, 1058.7], [816.9, 1061], [810.6, 1059.4], [804.7, 1057.9]], 0.7],
  ] as [XZ[], number][]) t.flat(soil, ring, earth)
  // The bed before the ramp of the terrace lies on the slope: no more than a curb on the side of the airfield.
  t.up(soil, [797.9, 1038.2, 0.3], [804.3, 1037.3, 0.1], [807, 1039.2, 0.1])
  t.up(soil, [797.9, 1038.2, 0.3], [807, 1039.2, 0.1], [805.8, 1041.6, 0.45])
  t.up(soil, [797.9, 1038.2, 0.3], [805.8, 1041.6, 0.45], [801.4, 1040.6, 0.45])
  // Each stretch of low wall once, where it shows: the sides under the roof have none.
  for (const [line, high] of [
    [[[782.2, 1042.9], [782.5, 1040.2], [789.3, 1039.35], [797.5, 1038.3]], 0.78],
    [[[789.2, 1043.2], [789.2, 1040.7], [797.3, 1039.8], [801.2, 1042.4], [801, 1045.2]], 0.8],
    [[[801.4, 1040.6], [797.9, 1038.2], [804.3, 1037.3], [807, 1039.2], [805.8, 1041.6], [801.4, 1040.6]], [0.62, 0.5, 0.15, 0.15, 0.62, 0.62]],
    [[[780.7, 1045.6], [779.2, 1052.9], [789.4, 1060.7], [796.2, 1060.4]], 0.79],
    [[[800.4, 1058.4], [800.1, 1061.4], [805.7, 1065.1], [818.4, 1063.7], [819.8, 1058.7]], 0.79],
  ] as [XZ[], number | number[]][]) t.low(line, 0.2, 0, high, low)
  // The three sails over the terrace, each drawn in between its corners and hollow in the middle, and their posts.
  for (const corners of [
    [[804.8, 1042.8, 3.95], [809.9, 1042.7, 3.95], [806.2, 1045.4, 3.9]],
    [[805.6, 1046.8, 4], [809.9, 1042.8, 3.75], [808.9, 1048.1, 4]],
    [[810, 1042.8, 3.7], [813.2, 1048.7, 3.95], [809.1, 1048, 4]],
  ] as At[][]) {
    const mid: At = [0, 1, 2].map((k) => corners.reduce((n, p) => n + p[k], 0) / 3) as At
    mid[2] -= 0.42
    const line = corners.flatMap((a, i) => {
      const b = corners[(i + 1) % 3]
      return [0, 0.25, 0.5, 0.75].map((f): At => {
        const bow = 0.62 * f * (1 - f)
        return [a[0] + (b[0] - a[0]) * f + (mid[0] - (a[0] + b[0]) / 2) * bow, a[1] + (b[1] - a[1]) * f + (mid[1] - (a[1] + b[1]) / 2) * bow, a[2] + (b[2] - a[2]) * f - 0.6 * f * (1 - f)]
      })
    })
    line.forEach((p, i) => t.up(sail, p, line[(i + 1) % line.length], mid))
  }
  t.post(low, [809.8, 1042.55], 0, 4.05, 0.11)
  t.post(low, [814.2, 1044.05], 0, 3.9, 0.11)

  // ---- The walls under the roof, in from its edge, all panes between narrow posts, with bays of blue-gray tile where two walls meet.
  const w = new Drawn(model, `Airport terminal, walls • ${terminalId}`, id, walled)
  w.part.finish = { [wall]: 'stucco', [tile]: 'block', [glass]: 'glass', [door]: 'glass' }
  const ring = beside(round.map(([x, z]): XZ => [x, z]), -1.05, true)
  const entry = round.indexOf(south[6])
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (long < 0.4) return
    w.stand(wall, a, b, 0, 3.6)
    const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    const on = (s: number, out: number): XZ => [a[0] + ux * s + uz * out, a[1] + uz * s - ux * out]
    const pane = (hex: string, s0: number, s1: number, from: number, to: number, out: number) => w.stand(hex, on(s0, out), on(s1, out), from, to)
    if (i === entry) {
      // The way in, under the canopy: two leaves of glass in pale frames, glass beside and over them, and a dark head between.
      const m = long / 2
      pane(glass, 0.08, long - 0.08, 0.1, 3.4, 0.03)
      pane(louver, m - 1.05, m + 1.05, 2.42, 2.72, 0.05)
      for (const s of [m - 1, m + 0.02]) pane(door, s, s + 0.98, 0.1, 2.4, 0.05), pane(glass, s + 0.09, s + 0.89, 0.3, 2.3, 0.07)
      return
    }
    if (long < 2.6) return pane(tile, 0.12, long - 0.12, 0.4, 3.3, 0.03)
    pane(tile, 0.1, 0.62, 0.1, 3.4, 0.03)
    pane(tile, long - 0.62, long - 0.1, 0.1, 3.4, 0.03)
    const bays = Math.max(1, Math.round((long - 1.5) / 1.35)),
      wide = (long - 1.5) / bays
    pane(soffit, 0.7, long - 0.7, 0.7, 3.38, 0.03)
    for (let k = 0; k < bays; k++) {
      const s = 0.75 + wide * k
      pane(glass, s + 0.05, s + wide - 0.05, 0.92, 2.62, 0.05)
      pane(glass, s + 0.05, s + wide - 0.05, 2.7, 3.3, 0.05)
    }
  })
  drawWalk(model, id)
  drawWing(model, id)
}

/** The covered walk between the two: a ribbed white roof on posts that bends to the terminal and climbs to the wing. */
function drawWalk(model: Model, id: number) {
  const t = new Drawn(model, `Covered walk • ${terminalWalk}`, id, { ...seen, basis: 'Its roof and how high it is as measured. Its posts are estimated.' })
  t.part.finish = { [metal]: 'metal-seam', [terrace]: 'concrete' }
  const above: At[] = [[765, 1043.9, 3.97], [768.6, 1043.8, 3.62], [771, 1043.5, 2.95], [773, 1042.9, 2.86], [775.6, 1042.15, 2.86], [778.2, 1042.1, 2.9], [781, 1042.5, 3], [783.6, 1043.3, 3.1]],
    below: At[] = [[765.2, 1046.7, 3.95], [768.8, 1046.6, 3.6], [771.2, 1046.4, 2.92], [773.6, 1046.1, 2.85], [775.8, 1045.25, 2.85], [777.7, 1044.9, 2.87], [779.6, 1045.1, 2.95], [781.4, 1046.1, 3.08]]
  for (let i = 0; i + 1 < above.length; i++) {
    const [a, b, c, d] = [above[i], above[i + 1], below[i + 1], below[i]]
    t.up(metal, a, b, c, d)
    t.hem(edge, a, b, 0.16)
    t.hem(edge, d, c, 0.16, -1)
    t.up(terrace, [a[0], a[1] + 0.3, 0.05], [b[0], b[1] + 0.3, 0.05], [c[0], c[1] - 0.3, 0.05], [d[0], d[1] - 0.3, 0.05])
    if (i) for (const p of [a, d]) t.post(steel, [p[0] + 0.1, p[1] + (p === a ? 0.22 : -0.22)], 0, p[2] - 0.1, 0.05)
  }
}

/** The wing: one tall story under a flat roof, with a ribbed canopy and a ramp at its western end. */
function drawWing(model: Model, id: number) {
  const t = new Drawn(model, `Airport wing • ${terminalWing}`, id, { ...seen, basis: 'The flat roof with its white strip, the units on it, the canopy, the ramp and the hoods over the windows as measured.' })
  t.part.finish = { [wingRoof]: 'membrane', [roof]: 'membrane', [metal]: 'metal-seam', [low]: 'stucco', [terrace]: 'concrete' }
  const high = 5.22
  const ring: XZ[] = [[740.6, 1041.8], [764.9, 1039.9], [765.8, 1051], [748.3, 1052], [748, 1050.2], [741.2, 1050.7]]
  t.flat(wingRoof, ring, high)
  // The strip of white along the side of the ramp, with its one step, and the rim round the whole.
  const strip = (ring: XZ[]) => t.flat(roof, ring, high + 0.02)
  strip([[740.6, 1041.8], [764.9, 1039.9], [765.25, 1044], [753, 1044.75], [752.9, 1043.9], [740.8, 1044.7]])
  strip([[752.9, 1043.9], [753.2, 1043.9], [753.3, 1046.4], [753, 1046.4]])
  t.low([...ring, ring[0]], 0.24, high - 0.42, high + 0.1, low)
  // What stands on it: two units, a skylight and the heads of a few pipes.
  for (const [x, z, a, b, h] of [[745.9, 1043.2, 0.8, 0.9, 0.8], [750, 1043, 0.8, 0.8, 1.2], [752.9, 1040.9, 0.9, 0.4, 0.4], [758.4, 1044.7, 0.5, 0.45, 0.3], [759.8, 1045, 0.45, 0.45, 0.35], [765 - 0.2, 1044.8, 0.45, 0.6, 0.4], [750.2, 1044.7, 0.25, 0.3, 0.4], [748.6, 1045.6, 0.2, 0.2, 0.35], [748.9, 1051.2, 0.22, 0.4, 0.3], [762.5, 1046.8, 0.2, 0.2, 0.3]]) {
    t.box('#d9d8d2', x, -z, high, a, b, h)
    if (h > 0.7) t.box('#4b5052', x, -z, high + h, a * 0.7, b * 0.7, 0.03)
  }
  // The canopy: ribbed sheets on a triangle from the corner of the wing out to the ramp and back, on three posts.
  const shade: At[] = [[740.7, 1043.1, 4.32], [735.8, 1045.9, 4.18], [741.6, 1055.9, 4.18], [748.2, 1052.1, 4.42], [748, 1050.3, 4.42], [741.2, 1050.7, 4.34]]
  for (const [a, b, c] of [[0, 1, 5], [1, 2, 5], [2, 4, 5], [2, 3, 4]]) t.up(metal, shade[a], shade[b], shade[c])
  for (const i of [0, 1, 2]) t.hem(edge, shade[i], shade[i + 1], 0.3, -1)
  for (const p of [[736.3, 1046.1], [738.9, 1050.7], [741.5, 1055.2]] as XZ[]) t.post(steel, p, 0, 4, 0.09)
  // The ramp up to its door, between low white walls.
  t.up(terrace, [732.7, 1045.9, 0.78], [735.5, 1044.2, 0.78], [739.7, 1055.9, 0.04], [738, 1056, 0.04])
  t.up(terrace, [735.5, 1044.2, 0.78], [740.6, 1043.2, 0.78], [741, 1049, 0.78], [737.1, 1048.7, 0.78])
  t.stand(low, [737.1, 1048.7], [741, 1049], 0, 0.78, -1)
  t.low([[738, 1056], [732.6, 1045.9], [735.6, 1044.1]], 0.16, 0, [0.95, 1.7, 1.7], low)
  t.low([[738.9, 1055.2], [734.3, 1045.7]], 0.12, 0, [0.95, 1.6], low)
  t.low([[739.7, 1055.9], [737.1, 1048.7]], 0.16, 0, [0.95, 1.5], low)
  // Low things on the side of the ramp: a flat roof over a store, and a condenser on its slab.
  t.box('#a9a59c', 753.9, -1040.35, 0, 9.4, 1.7, 2.1)
  t.box('#c2bfb6', 753.9, -1040.35, 2.1, 9.7, 2, 0.12)
  t.box('#d3d1c9', 755.2, -1038.3, 0.1, 1.2, 1.1, 2.2)
  t.box('#3f4446', 755.2, -1038.3, 2.3, 0.8, 0.8, 0.03)

  const w = new Drawn(model, `Airport wing, walls • ${terminalWing}`, id, walled)
  w.part.finish = { [wingWall]: 'stucco', [teal]: 'glass', [glass]: 'glass', [crimson]: 'stucco', [tile]: 'block' }
  const face = beside(ring, -0.16, true)
  face.forEach((a, i) => w.stand(wingWall, a, face[(i + 1) % face.length], 0, high - 0.3))
  /** Something flat on the wall between two corners, from and to a share of the way along. */
  const on = (a: XZ, b: XZ, hex: string, f: number, g: number, from: number, to: number, out: number) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      [nx, nz] = [((b[1] - a[1]) / long) * out, (-(b[0] - a[0]) / long) * out]
    const p = (k: number): XZ => [a[0] + (b[0] - a[0]) * k + nx, a[1] + (b[1] - a[1]) * k + nz]
    w.stand(hex, p(f), p(g), from, to)
  }
  // The side of the lot: a plinth, and a window under each of the hoods, which stand out more at one end than at the other.
  const [se, sw] = [face[2], face[3]]
  on(se, sw, tile, 0, 1, 0, 0.45, 0.03)
  for (const [k, x] of [749, 752.6, 756.2, 759.8].entries()) {
    const long = 3.2,
      z = (x: number) => sw[1] + ((se[1] - sw[1]) * (x - sw[0])) / (se[0] - sw[0])
    const deep = 0.85 - k * 0.04
    const hood: At[] = [[x, z(x), 3.86], [x + long, z(x + long), 3.86], [x + long, z(x + long) + 0.12, 3.8], [x, z(x) + deep, 3.8]]
    t.up(roof, ...hood)
    t.face(edge, [0.2, 1, 0], [...(hood[3].slice(0, 2) as XZ), 3.62], [...(hood[2].slice(0, 2) as XZ), 3.62], hood[2], hood[3])
    t.face(edge, [-1, 0, 0], [x, z(x), 3.62], [...(hood[3].slice(0, 2) as XZ), 3.62], hood[3], hood[0])
    const share = (x: number) => (se[0] - x) / (se[0] - sw[0])
    on(se, sw, door, share(x + long - 0.1), share(x + 0.2), 1.05, 3.45, 0.03)
    for (const n of [0, 1, 2]) on(se, sw, teal, share(x + 0.3 + ((long - 0.4) * (n + 1)) / 3 - 0.06), share(x + 0.3 + ((long - 0.4) * n) / 3), 1.13, 3.37, 0.05)
  }
  // The recess behind the canopy, in the red on record, with its door, and the end toward the terminal.
  const [nw, west] = [face[0], face[5]]
  on(west, nw, crimson, 0.04, 0.86, 0.78, 4.3, 0.03)
  on(west, nw, door, 0.3, 0.62, 0.8, 3.1, 0.05)
  for (const [f, g] of [[0.32, 0.455], [0.465, 0.6]]) on(west, nw, glass, f, g, 0.9, 3, 0.07)
  on(face[4], west, wingWall, 0, 1, 0, 0.1, 0.02)
  const [ne] = [face[1]]
  on(ne, se, door, 0.45, 0.6, 0.05, 2.35, 0.04)
  on(ne, se, glass, 0.46, 0.59, 0.12, 2.28, 0.06)
  // Small high windows on the side of the ramp.
  for (const x of [743.4, 747, 760.6, 763]) {
    const share = (x: number) => (x - nw[0]) / (ne[0] - nw[0])
    on(nw, ne, door, share(x - 0.65), share(x + 0.65), 2.1, 3.4, 0.03)
    on(nw, ne, teal, share(x - 0.57), share(x + 0.57), 2.18, 3.32, 0.05)
  }
}
