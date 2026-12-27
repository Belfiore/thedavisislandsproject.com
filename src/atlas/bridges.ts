// The bridges to Bayshore, their ramps, the two canal bridges and the footways that go with them, today. The road of each,
// its kerbs, walks, parapets, piers, lamps and signs stand where the 2025 lidar and the 2023 aerial show them
// (data/scene/bridges-2026.json, which scripts/compile-bridges.mjs turns into scene meters). What neither can show is
// drawn as such things are ordinarily made, and the comment beside it says so: the girders under a deck, the columns of a
// pier, the bays of a crash cushion, the floor of the hospital's covered walk.
//
// There are two forms. From afar each bridge is a plain solid, all of them one mesh. Close to, the same outline is
// drawn from every station of the survey, with girders, rails, joints and paint, a piece at a time (`prepare`).
import * as T from 'three'
import { deckAt, type Bridges, type Deck, type Footway, type Paint, type Plan, type Rail } from '../content/bridges'
import { chance, type Frame } from './flora'
import type { Lamp } from './lamps'
import { patched } from './patches'
import { aside, clamp, number, Sheet, type P, type XY } from './sheet'
import { surfaced } from './surface'
import { laidAs } from './yards'

/** The level of the water, of the bed the piers go down to, and of the foot of a wall that ends in the ground, in scene meters. */
const [water, bed, buried] = [-0.9, -4, -1.6]
/** The island's own streets lie at 0.63 with their paint just over it: the foot of a bridge that comes down among them is held clear of both. */
const street = 0.65
/** At so many pixels to the meter and more the close form is drawn. */
export const near = 3
/** On foot, how far off a bridge may be and still be drawn so, in meters. */
const afoot = 250
/** How thick the slab of a deck is at its edge where girders carry it, and how shallow a deck is all slab. Not measured: the ordinary make. */
const [slab, solidDeck] = [0.34, 0.62]
/** The width of a parapet. The lidar's own reading of it runs from 0.35 to 1 m, wider where the rail on it leans into the cell beside. */
const [slim, stout] = [0.36, 0.5]

const [concrete, asphalt] = [number('concrete'), number('asphalt')]
const tones = { metal: '#c3c7c3', pole: '#b9bebc', dark: '#5f5a4f', white: '#f7f4ea', yellow: '#e2b23a', black: '#2c2d2c', sign: '#2f6d52', back: '#8d9892', wet: '#6f6b5b', glass: '#5d7478', under: '#a39d8e' }
/**
 * Where the road of an approach is not the concrete of the deck: which stretch, its surface, and its color as the aerial
 * shows it, laid the way the island's streets are (laidAs in yards.ts), so that one runs into the other.
 */
const surfacing: Record<string, { from?: number; to?: number; color: string; made: number }[]> = {
  'bridge-south': [{ to: 45.6, color: '#959389', made: asphalt }, { from: 470.5, color: '#9d9d94', made: asphalt }],
  'bridge-south-ramp-hospital': [{ from: 207, color: '#a19f92', made: asphalt }],
  'bridge-north': [{ to: 180.6, color: '#a09f95', made: asphalt }],
  'bridge-davis-canal': [{ color: '#adaca1', made: asphalt }],
  'bridge-riviera-canal': [{ to: 229, color: '#aeada2', made: asphalt }, { from: 229, to: 264, color: '#b7b2a4', made: concrete }, { from: 264, color: '#aeada2', made: asphalt }],
}
/** The strips beside the road of the canal bridges are no paler than it on the aerial, where the walks of the bridges to Bayshore are. */
const strips: Record<string, string> = { 'bridge-davis-canal': '#b1ac9c', 'bridge-riviera-canal': '#b4ae9f' }
/** What the island's asphalt comes to there. */
const tar = '#a9a89d'

// ---------------------------------------------------------------- colors
const mixes = new Map<string, string>()
/** One color with a share of another in it. */
function mixed(a: string, b: string, share: number) {
  const key = a + b + share.toFixed(3)
  let c = mixes.get(key)
  if (!c) {
    const [p, q] = [a, b].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))
    mixes.set(key, (c = '#' + p.map((v, i) => Math.round(clamp(v + (q[i] - v) * share, 0, 255)).toString(16).padStart(2, '0')).join('')))
  }
  return c
}
/** A color so much lighter or darker. */
const lit = (hex: string, by: number) => (by >= 1 ? mixed(hex, '#fffdf4', (by - 1) * 2) : mixed(hex, '#1d1a14', 1 - by))

// ---------------------------------------------------------------- the builder
const less = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: P, b: P): P => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const blend = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
const upward: P = [0, 1, 0],
  downward: P = [0, -1, 0]

/** The sheet the bridges are made on: faces that are turned the way they are asked to look, and may shade from one edge to the other. */
class Stone extends Sheet {
  private shade(from: number, colors: string[]) {
    colors.forEach((hex, i) => {
      const c = this.paint(hex)
      this.shades.set([c.r, c.g, c.b], (from + i) * 3)
    })
  }
  private three(a: P, b: P, c: P, colors: [string, string, string], made: number) {
    const n = cross(less(b, a), less(c, a))
    if (dot(n, n) < 1e-7) return
    const from = this.count
    this.tri(a, b, c, colors[0], made)
    if (colors[1] !== colors[0] || colors[2] !== colors[0]) this.shade(from, colors)
  }
  /** A sheet between four corners in turn, the first two of one color and the last two of another, facing `toward`. */
  face(a: P, b: P, c: P, d: P, toward: P, hex: string, made = concrete, last = hex) {
    if (dot(cross(less(c, a), less(d, b)), toward) >= 0) {
      this.three(a, b, c, [hex, hex, last], made)
      this.three(a, c, d, [hex, last, last], made)
    } else {
      this.three(a, c, b, [hex, last, hex], made)
      this.three(a, d, c, [hex, last, last], made)
    }
  }
  facet(a: P, b: P, c: P, toward: P, hex: string, made = concrete) {
    if (dot(cross(less(b, a), less(c, a)), toward) >= 0) this.three(a, b, c, [hex, hex, hex], made)
    else this.three(a, c, b, [hex, hex, hex], made)
  }
  /**
   * A beam whose top runs from `a` to `b`: `wide` across, and `deep` plumb down from there, a hand narrower at the foot.
   * With upright sides the ones under a deck would be seen exactly edge on from overhead, and a face seen so is drawn as
   * a dotted line through whatever lies over it.
   */
  beam(a: P, b: P, wide: number, deep: number, hex: string, { made = concrete, ends = true, top = true, foot = hex } = {}) {
    const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
    const [ux, uz] = [(b[0] - a[0]) / long, (b[2] - a[2]) / long]
    const c = (p: P, side: number, down: number): P => { const w = (side * (down ? wide - 0.08 : wide)) / 2; return [p[0] - uz * w, p[1] - down, p[2] + ux * w] }
    for (const side of [-1, 1]) this.face(c(a, side, 0), c(b, side, 0), c(b, side, deep), c(a, side, deep), [-uz * side, 0, ux * side], hex, made, foot)
    if (top) this.face(c(a, -1, 0), c(b, -1, 0), c(b, 1, 0), c(a, 1, 0), upward, hex, made)
    this.face(c(a, -1, deep), c(b, -1, deep), c(b, 1, deep), c(a, 1, deep), downward, foot, made)
    if (ends) for (const [p, way] of [[a, -1], [b, 1]] as [P, number][]) this.face(c(p, -1, 0), c(p, 1, 0), c(p, 1, deep), c(p, -1, deep), [ux * way, 0, uz * way], hex, made, foot)
  }
  /** A square post from `low` to `high` that may lean: `turn` is the way one of its sides faces. */
  post(at: XY, foot: XY, wide: number, low: number, high: number, turn: XY, hex: string, last = hex, made = concrete, narrow = wide - 0.05) {
    // A little narrower at its foot, for the same reason as a beam.
    const c = ([x, z]: XY, i: number, j: number, y: number): P => { const w = (y === low ? narrow : wide) / 2; return [x + (turn[0] * i - turn[1] * j) * w, y, z + (turn[1] * i + turn[0] * j) * w] }
    for (const [i, j, k, l] of [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1]]) {
      const out: P = [turn[0] * (i + k) - turn[1] * (j + l), 0, turn[1] * (i + k) + turn[0] * (j + l)]
      this.face(c(at, i, j, high), c(at, k, l, high), c(foot, k, l, low), c(foot, i, j, low), out, hex, made, last)
    }
  }
  /** A round bar from one point to another, its sides shaded as round. */
  rod(a: P, b: P, r0: number, r1: number, hex: string, sides = 8, made = 0, last = hex) {
    const d = less(b, a)
    const l = Math.hypot(...d) || 1
    const w: P = [d[0] / l, d[1] / l, d[2] / l]
    const u0 = cross(Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], w)
    const m = Math.hypot(...u0)
    const u: P = [u0[0] / m, u0[1] / m, u0[2] / m],
      v = cross(w, u)
    const way = (i: number): P => {
      const t = (i / sides) * Math.PI * 2
      return [0, 1, 2].map((k) => u[k] * Math.cos(t) + v[k] * Math.sin(t)) as P
    }
    const off = (p: P, n: P, r: number): P => [p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r]
    for (let i = 0; i < sides; i++) {
      const [n, o] = [way(i), way(i + 1)]
      const from = this.count
      this.face(off(a, n, r0), off(a, o, r0), off(b, o, r1), off(b, n, r1), [n[0] + o[0], n[1] + o[1], n[2] + o[2]], hex, made, last)
      // Each corner takes the way the bar is turned there, so that it reads as round.
      for (let c = from; c < this.count; c++) {
        const p: P = [this.places[c * 3], this.places[c * 3 + 1], this.places[c * 3 + 2]]
        const near = Math.abs(dot(less(p, a), n)) >= Math.abs(dot(less(p, a), o)) ? n : o
        this.normals.set(near.map((q) => Math.round(q * 127)), c * 3)
      }
    }
  }
  /** A level box, turned: `long` along `way`, `wide` across it. */
  box(x: number, z: number, way: XY, long: number, wide: number, low: number, high: number, hex: string, made = concrete, cap = hex) {
    const c = (i: number, j: number, y: number): P => [x + (way[0] * i * long - way[1] * j * wide) / 2, y, z + (way[1] * i * long + way[0] * j * wide) / 2]
    this.face(c(-1, -1, high), c(1, -1, high), c(1, 1, high), c(-1, 1, high), upward, cap, made)
    for (const [i, j, k, l] of [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1]]) this.face(c(i, j, high), c(k, l, high), c(k, l, low), c(i, j, low), [way[0] * (i + k) - way[1] * (j + l), 0, way[1] * (i + k) + way[0] * (j + l)], hex, made)
  }
}

// ---------------------------------------------------------------- the stations
/** What stands on the edge of a deck: a parapet, solid so far up, with a metal rail on posts over that. */
type Make = { wide: number; solid: number; height: number; posts: number | null }
/**
 * One side of a station, in meters across the deck, negative to the left. The road runs from the middle to `mid` and on
 * to the `kerb`: the two are one, but where a ramp's lane lies beside the main road. Beyond the kerb is a walk, or the
 * narrow ledge of a bridge without one, raised by `step`, as far as the parapet's inner face, and the deck ends at `edge`.
 */
type Flank = { mid: number; midY: number; kerb: number; gutter: number; raised: boolean; step: number; walk: boolean; inner: number; edge: number; make?: Make; ground: number | null; /** Nothing is drawn beyond the road: another piece goes on there. */ open?: boolean }
type Station = { s: number; x: number; y: number; z: number; /** Where across the deck the height `y` is that of the road. */ middle: number; rx: number; rz: number; depth: number; left: Flank; right: Flank; /** How far it has gone in under a street of the island, from 0 to 1. */ sunk?: number }
type Side = 'left' | 'right'
const sides: Side[] = ['left', 'right']
const signOf = { left: -1, right: 1 } as const
/** A bridge as it is drawn: its stations, and between which two of them a ramp parts from it. */
type Bridge = { deck: Deck; stations: Station[]; forks: { side: Side; /** The last station that still has the ramp's lane beside it, and the one after the ramp has gone. */ wide: number; bare: number }[]; /** How far along its joints lie. */ joints: number[]; joined: 'start' | 'finish' | null }

const placed = (st: Station, d: number, y: number): P => [st.x + st.rx * d, y, st.z + st.rz * d]
/** The way the road runs at a station. */
const ahead = (st: Station): P => [st.rz, 0, -st.rx]
const triples = (flat: number[]) => Array.from({ length: Math.floor(flat.length / 3) }, (_, i): P => [flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]])
const couples = (flat: number[]) => Array.from({ length: Math.floor(flat.length / 2) }, (_, i): XY => [flat[i * 2], flat[i * 2 + 1]])

/** Where a place lies on a line of stations: how far along, and how far across. */
function onto(rows: { s: number; x: number; z: number; rx: number; rz: number }[], x: number, z: number) {
  let best = { s: rows[0].s, d: 0, away: Infinity }
  for (let i = 0; i + 1 < rows.length; i++) {
    const [a, b] = [rows[i], rows[i + 1]]
    const [dx, dz] = [b.x - a.x, b.z - a.z]
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
    const [px, pz] = [x - a.x - dx * t, z - a.z - dz * t]
    const away = Math.hypot(px, pz)
    if (away < best.away) best = { s: mix(a.s, b.s, t), d: px * mix(a.rx, b.rx, t) + pz * mix(a.rz, b.rz, t), away }
  }
  return best
}
/** What is read along a deck at a place, between the two readings beside it. */
function read(list: [s: number, v: number][], s: number) {
  if (s <= list[0][0]) return list[0][1]
  for (let i = 1; i < list.length; i++) if (s <= list[i][0]) return mix(list[i - 1][1], list[i][1], (s - list[i - 1][0]) / (list[i][0] - list[i - 1][0] || 1))
  return list[list.length - 1][1]
}
const middleOf = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
/**
 * A run of readings with the jitter of a lidar cell taken out: at each, the curve that fits those round it best, as far as
 * `same` goes. A mean would do for a straight line, but would cut the corner of every bend.
 */
function calmed(values: number[], same: (i: number, j: number) => boolean, reach = 6) {
  return values.map((v, i) => {
    let far = 0
    // Even on both sides, or a run that slopes would be pulled in at its ends.
    while (far < reach && i - far > 0 && i + far + 1 < values.length && same(i, i + far + 1) && same(i, i - far - 1)) far++
    if (far < 2) return v
    let [s0, s2, s4, y0, y2] = [0, 0, 0, 0, 0]
    for (let k = -far; k <= far; k++) {
      const w = far + 1 - Math.abs(k),
        y = values[i + k]
      s0 += w
      s2 += w * k * k
      s4 += w * k ** 4
      y0 += w * y
      y2 += w * k * k * y
    }
    return (s4 * y0 - s2 * y2) / (s0 * s4 - s2 * s2)
  })
}
/** A line beside a road, given by how far across it is at every station, made as straight on the ground as it was built: the stations' own middle wanders. */
function ironed(rows: { x: number; z: number; rx: number; rz: number }[], across: number[], same: (i: number, j: number) => boolean, reach = 6) {
  const [xs, zs] = [calmed(rows.map((r, i) => r.x + r.rx * across[i]), same, reach), calmed(rows.map((r, i) => r.z + r.rz * across[i]), same, reach)]
  return rows.map((r, i) => (xs[i] - r.x) * r.rx + (zs[i] - r.z) * r.rz)
}
const makeOf = (r: Rail): Make => ({ wide: clamp(r.width, slim, stout), solid: r.posts ? clamp(r.solid, 0.42, r.height) : r.height, height: r.height, posts: r.posts })

/** The shortest stretch that is drawn. */
const crumb = 0.45
/** How far a road that has come down among the island's streets still runs over them, going under their paving, and where that has happened. */
const [sinking, sunk, comeDown] = [10, 0.6, 0.82]
/**
 * The stations of a deck as they are drawn: the survey's rows, with what stands on either side of the road at each. Where
 * the approach lies on the mainland it is held a hand's breadth clear of the ground that is drawn there (`ground`), which
 * is coarser than the road.
 */
export function stationsOf(deck: Deck, ground: (x: number, z: number) => number = () => -Infinity): Station[] {
  // Where a deck ends the survey has a row to the centimeter beside the regular one. Of two so near only the end is kept: a strip narrower
  // than a hand or two throws no shadow (patches.ts), and would let a line of sun through the deck.
  const lines = deck.rows.filter((r, i) => !(i && deck.rows[i + 1] && deck.rows[i + 1][0] - r[0] < crumb))
  const rows = lines.map(([s, x, y, z, rx, rz, leftEdge, leftKerb, rightKerb, rightEdge, leftY, rightY, depth, leftGround, rightGround]) => ({ s, x, y, z, rx, rz, depth, left: { edge: leftEdge, kerb: leftKerb, y: leftY, ground: leftGround }, right: { edge: rightEdge, kerb: rightKerb, y: rightY, ground: rightGround } }))
  const flanks = Object.fromEntries(
    sides.map((side) => {
      const sign = signOf[side]
      const rails = deck.rails
        .filter((r) => r.side === side)
        .map((r) => {
          const at = triples(r.top).map(([x, , z]): [number, number] => { const p = onto(rows, x, z); return [p.s, p.d] }).sort((a, b) => a[0] - b[0])
          return { make: makeOf(r), at, from: at[0][0], to: at[at.length - 1][0] }
        })
      const walks = deck.walks
        .filter((w) => w.side === side)
        .map((w) => {
          const [inner, outer] = [w.inner, w.outer].map((l) => l && triples(l).map((p) => ({ ...onto(rows, p[0], p[2]), y: p[1] })))
          const steps = inner!.map((p) => p.y - read(rows.map((r) => [r.s, r[side].y]), p.s))
          const at = (outer ?? inner!.map((p) => ({ ...p, d: p.d + sign * w.width }))).map((p): [number, number] => [p.s, p.d]).sort((a, b) => a[0] - b[0])
          return { step: clamp(middleOf(steps), 0.12, 0.26), at, from: at[0][0] - 1.25, to: at[at.length - 1][0] + 1.25 }
        })
      const raw = rows.map((r): Flank => {
        const own = r[side]
        const rail = rails.find((q) => r.s >= q.from && r.s <= q.to) ?? rails.find((q) => r.s >= q.from - 1.25 && r.s <= q.to + 1.25),
          walk = walks.find((q) => r.s >= q.from && r.s <= q.to)
        // The road falls to its kerbs by a few parts in a hundred. Where the reading at the kerb says more it was taken off the nose between two roads.
        const gutter = clamp(own.y, r.y - Math.abs(own.kerb) * 0.075, r.y + Math.abs(own.kerb) * 0.075)
        const outer = rail ? read(rail.at, r.s) + (sign * rail.make.wide) / 2 : walk ? read(walk.at, r.s) : own.edge
        const edge = sign * Math.max(sign * outer, sign * own.kerb)
        const raised = sign * (edge - own.kerb) > 0.3
        return { mid: own.kerb, midY: gutter, kerb: own.kerb, gutter, raised, step: walk?.step ?? deck.kerb[side], walk: !!walk, inner: rail ? edge - sign * rail.make.wide : edge, edge: raised ? edge : own.kerb, make: raised ? rail?.make : undefined, ground: own.ground }
      })
      // The edge and the kerb are straight lines and long curves: what the lidar's cells make them jump is taken out.
      const alike = (i: number, j: number) => raw[i].raised === raw[j].raised && !!raw[i].make === !!raw[j].make && raw[i].walk === raw[j].walk && Math.abs(raw[i].edge - raw[j].edge) < 0.3 + 0.35 * Math.abs(i - j)
      const [edges, kerbs, gutters] = [ironed(rows, raw.map((f) => f.edge), alike), ironed(rows, raw.map((f) => f.kerb), alike), calmed(raw.map((f) => f.gutter), () => true, 3)]
      raw.forEach((f, i) => {
        f.kerb = f.mid = kerbs[i]
        f.gutter = f.midY = gutters[i]
        f.edge = f.raised ? edges[i] : kerbs[i]
        f.inner = f.make ? f.edge - sign * f.make.wide : f.edge
      })
      return [side, raw]
    }),
  ) as Record<Side, Flank[]>
  const out = rows.map((r, i): Station => {
    const st: Station = { s: r.s, x: r.x, y: r.y, z: r.z, middle: 0, rx: r.rx, rz: r.rz, depth: r.depth, left: flanks.left[i], right: flanks.right[i] }
    if (!r.depth && r.left.ground === null && r.right.ground === null) {
      st.y = Math.max(st.y, street)
      for (const side of sides) st[side].gutter = st[side].midY = Math.max(st[side].gutter, street)
    }
    return st
  })
  // The mainland's ground is laid under its approaches (bayshore.ts), so there the road lies as it was read. Where the reading ends, a ramp
  // goes in under the boulevard's own paving, and a road that still stands over the ground is drawn on, straight and at its own fall, until
  // it meets the ground.
  const ashore = (f: Station) => !f.depth && (f.left.ground !== null || f.right.ground !== null)
  for (const end of ['start', 'finish'] as const) {
    const list = end === 'start' ? out : [...out].reverse()
    const tip = list[0]
    if (!ashore(tip)) continue
    if (deck.kind === 'ramp') {
      for (const st of list) {
        const down = 0.05 * clamp(1 - Math.abs(st.s - tip.s) / 14, 0, 1)
        st.y -= down
        for (const side of sides) for (const k of ['gutter', 'midY'] as const) st[side][k] -= down
      }
      continue
    }
    const before = list.find((st) => Math.abs(st.s - tip.s) > 9)!
    const fall = clamp((before.y - tip.y) / Math.abs(before.s - tip.s), 0.01, 0.06)
    const way = Math.sign(tip.s - before.s)
    const f = ahead(tip)
    for (let on = 5; on <= 30; on += 5) {
      const [x, z] = [tip.x + f[0] * way * on, tip.z + f[2] * way * on]
      const under = ground(x, z)
      if (under === -Infinity || (on === 5 && tip.y - under < 0.15)) break
      const met = tip.y - fall * on < under + 0.03
      const y = met ? under - 0.04 : tip.y - fall * on
      const flank = (g: Flank): Flank => ({ ...bareOf(g), gutter: y + (met ? 0 : g.gutter - tip.y), midY: y + (met ? 0 : g.midY - tip.y) })
      const st: Station = { ...tip, s: tip.s + way * on, x, z, y, left: flank(tip.left), right: flank(tip.right) }
      if (end === 'start') out.unshift(st)
      else out.push(st)
      if (met) break
    }
  }
  // The island's own streets are drawn for themselves (yards.ts). Where an approach has come down to them it goes in under their paving, and ends.
  const settled = (st: Station) => !st.depth && !st.left.raised && !st.right.raised && st.left.ground === null && st.right.ground === null && st.y < comeDown
  for (const end of ['start', 'finish'] as const) {
    const list = end === 'start' ? out : [...out].reverse()
    const first = list.findIndex((st) => !settled(st))
    if (first < 1) continue
    const from = list[first].s
    for (const st of list.slice(0, first)) {
      const down = clamp(Math.abs(st.s - from) / sinking, 0, 1)
      st.y = mix(st.y, sunk, down)
      st.sunk = down
      for (const side of sides) st[side].gutter = st[side].midY = mix(st[side].gutter, sunk, down)
    }
    const kept = new Set(list.filter((st, i) => i >= first || Math.abs(st.s - from) < sinking + 2.6))
    out.splice(0, out.length, ...out.filter((st) => kept.has(st)))
  }
  // Where one parapet ends and another begins at another distance from the road, the first is held to its end and the second begins there:
  // two stations at one place.
  for (const side of sides) {
    const spans = deck.rails.filter((r) => r.side === side).map((r) => [firstOf(r.top), lastOf(r.top)].map((p) => onto(rows, ...p).s).sort((a, b) => a - b))
    for (let i = out.length - 1; i > 0; i--) {
      const [a, b] = [out[i - 1], out[i]]
      if (!a[side].make || !b[side].make || Math.abs(a[side].edge - b[side].edge) < 1) continue
      // One parapet that swings out where a ramp opens is still one.
      const near = spans.filter(([from, to]) => to > a.s - 1.25 && from < b.s + 1.25)
      if (near.length === 1 && near[0][0] < a.s - 1.25) continue
      // It is the bridge's own parapet, the nearer to the road, whose end is kept: the other runs on beside a ramp or a walk.
      const own = Math.abs(a[side].edge) < Math.abs(b[side].edge) ? a : b
      const ends = deck.rails.filter((r) => r.side === side).map((r) => onto(rows, ...(own === a ? lastOf(r.top) : firstOf(r.top))).s)
      const end = ends.find((s) => s >= a.s - 1.25 && s <= b.s + 1.25)
      const st = between([a, b], clamp((end ?? (a.s + b.s) / 2) + (own === a ? 0.3 : -0.3), a.s + crumb, b.s - crumb))
      // The road itself runs through: only what stands beside it changes.
      const held = (f: Flank): Flank => ({ ...f, mid: st[side].mid, midY: st[side].midY, kerb: st[side].kerb, gutter: st[side].gutter })
      out.splice(i, 0, { ...st, [side]: held(a[side]) }, { ...st, [side]: held(b[side]) })
    }
  }
  return out
}
const firstOf = (top: number[]): [number, number] => [top[0], top[2]]
const lastOf = (top: number[]): [number, number] => [top[top.length - 3], top[top.length - 1]]

/** A side without the ramp's lane that lies beside it: it ends where the main road does. */
const bareOf = (f: Flank): Flank => ({ ...f, kerb: f.mid, gutter: f.midY, edge: f.mid, inner: f.mid, raised: false, make: undefined, walk: false, open: true })
/** The outer kerb and edge of the stretch where a ramp's lane lies beside the main road, by which a ramp leaves or joins. */
type Join = {
  ramp: string
  side: Side
  /** The ramp's end that lies at the main road, and the stations of the main road that carry its lane. */
  end: 'start' | 'finish'
  from: number
  to: number
  /** From where the ramp's parapet stands on the main road's edge too, though the lidar's line of it does not go so far. */
  parapet?: number
}
/**
 * Beside a ramp's mouth the rows of the main road still hold the main road's own kerb, which leaves the ramp's lane out.
 * It is put back here from the ramp's own first station: the outer kerb and the parapet on it run straight from the last
 * station that has them whole to the ramp's, as the aerial shows at all three.
 */
const joins: Record<string, Join[]> = {
  'bridge-south': [
    { ramp: 'bridge-south-ramp-bayshore', side: 'right', end: 'finish', from: 233, to: 262 },
    { ramp: 'bridge-south-ramp-hospital', side: 'left', end: 'start', from: 385, to: 411 },
  ],
  // The aerial shows this ramp's parapet run on to the seawall of the island.
  'bridge-north': [{ ramp: 'bridge-north-ramp-bayshore', side: 'right', end: 'start', from: 163, to: 192, parapet: 171 }],
}
/** How far across a station the line between two places crosses it. */
function crossing(st: Station, a: P, b: P) {
  const f = ahead(st)
  const along = (p: P) => (p[0] - st.x) * f[0] + (p[2] - st.z) * f[2]
  const t = clamp(along(a) / (along(a) - along(b) || 1), 0, 1)
  const p = blend(a, b, t)
  return { d: (p[0] - st.x) * st.rx + (p[2] - st.z) * st.rz, y: p[1], t }
}

/** The height of the mainland's ground at a place, between the middles of the cells it was read in; none where a cell beside it is empty. */
function groundOf({ west, north, size, across, down, y }: NonNullable<Bridges['landing']>['ground']) {
  return (x: number, z: number) => {
    const [u, v] = [(x - west) / size - 0.5, (z - north) / size - 0.5]
    const [i, j] = [Math.floor(u), Math.floor(v)]
    if (i < 0 || j < 0 || i + 1 >= across || j + 1 >= down) return -Infinity
    const at = (a: number, b: number) => y[(j + b) * across + i + a] ?? -Infinity
    return mix(mix(at(0, 0), at(1, 0), u - i), mix(at(0, 1), at(1, 1), u - i), v - j)
  }
}
/** Every bridge with its stations, the ramps' lanes put back beside the main roads. */
function survey(decks: Deck[], ground?: (x: number, z: number) => number): Map<string, Bridge> {
  const all = new Map(
    decks.map((deck): [string, Bridge] => {
      const stations = stationsOf(deck, ground)
      return [deck.id, { deck, stations, forks: [], joints: deck.joints.map((j) => onto(stations, (j[0] + j[2]) / 2, (j[1] + j[3]) / 2).s).sort((a, b) => a - b), joined: null }]
    }),
  )
  for (const [id, list] of Object.entries(joins)) {
    const main = all.get(id)
    if (!main) continue
    for (const join of list) {
      const ramp = all.get(join.ramp)
      if (!ramp) continue
      ramp.joined = join.end
      const sign = signOf[join.side]
      const mouth = ramp.stations[join.end === 'start' ? 0 : ramp.stations.length - 1]
      const { stations } = main
      if (join.parapet) {
        const next = ramp.stations[join.end === 'start' ? 1 : ramp.stations.length - 2][join.side]
        if (next.make && !mouth[join.side].make) Object.assign(mouth[join.side], { make: next.make, edge: next.edge, inner: next.inner })
      }
      const first = stations.findIndex((s) => s.s >= join.from),
        last = stations.findLastIndex((s) => s.s <= join.to)
      const whole = join.end === 'start' ? first : last,
        wide = join.end === 'start' ? last : first
      const anchor = stations[whole],
        outer = mouth[join.side]
      // The lines the kerb and the edge keep from the last whole station to the ramp's mouth.
      const kerb: [P, P] = [placed(anchor, anchor[join.side].kerb, anchor[join.side].gutter), placed(mouth, outer.kerb, outer.gutter)],
        edge: [P, P] = [placed(anchor, anchor[join.side].edge, 0), placed(mouth, outer.edge, 0)]
      const stood = anchor[join.side].make ?? outer.make
      for (let i = first; i <= last; i++) {
        if (i === whole) continue
        const st = stations[i],
          f = st[join.side]
        const over = crossing(st, ...kerb)
        const make = join.parapet && st.s < join.parapet ? undefined : stood
        // Where the ramp's parapet runs on, so does the width of the walk inside it.
        const out = join.parapet && make ? over.d + outer.edge - outer.kerb : crossing(st, ...edge).d
        Object.assign(f, { kerb: over.d, gutter: over.y, raised: true, step: anchor[join.side].raised ? anchor[join.side].step : outer.step, edge: out, make, inner: make ? out - sign * make.wide : out, walk: anchor[join.side].walk })
      }
      // The straight is eased into the bend before it.
      const [lo, hi] = whole < wide ? [whole - 6, wide] : [wide, whole + 6]
      const eased = (k: 'kerb' | 'edge') => ironed(stations, stations.map((q) => q[join.side][k]), (i, j) => Math.min(i, j) >= lo && Math.max(i, j) <= hi)
      const [kerbs, edges] = [eased('kerb'), eased('edge')]
      for (let i = whole - 5; i <= whole + 5; i++) {
        const f = stations[i][join.side]
        Object.assign(f, { kerb: kerbs[i], edge: edges[i], inner: f.make ? edges[i] - sign * f.make.wide : edges[i], mid: Math.abs(f.mid - f.kerb) < 0.02 ? kerbs[i] : f.mid })
      }
      // Past the mouth the main road has its bare edge until its own parapet begins.
      const on = wide === last ? 1 : -1
      const its = (f: Flank) => !!f.make && Math.abs(f.edge) < Math.abs(f.mid) + 1.6
      for (let i = wide + on; stations[i] && !its(stations[i][join.side]) && Math.abs(stations[i].s - stations[wide].s) < 6; i += on) stations[i][join.side] = { ...bareOf(stations[i][join.side]), open: undefined }
      main.forks.push({ side: join.side, wide, bare: wide + on })
      // The ledge between the ramp's road and the side of the main bridge it runs along, which the rows leave out.
      const inside = join.side === 'left' ? 'right' : 'left'
      for (const st of ramp.stations) {
        const f = st[inside]
        if (f.raised || !st.depth) continue
        const [x, , z] = placed(st, f.kerb, 0)
        const by = onto(stations, x, z)
        const beside = sign * by.d - Math.abs(edgeAt(stations, by.s, join.side))
        const wideAs = clamp(beside + 0.2, 0, 1.25)
        if (wideAs < 0.35) continue
        Object.assign(f, { raised: true, edge: f.kerb - sign * wideAs, inner: f.kerb - sign * wideAs })
      }
      // At the mouth itself the main road still has the lane, so there the ledge is measured to its edge past the lane.
      const next = ramp.stations[join.end === 'start' ? 1 : ramp.stations.length - 2][inside]
      const at = mouth[inside]
      if (next.raised && !next.make && !at.raised && mouth.depth) {
        const past = [0, 1, 2, 3].flatMap((k) => stations[wide + on * (1 + k)] ?? [])
        const near = past.map((st) => { const p = placed(st, st[join.side].edge, 0); return sign * ((mouth.x + mouth.rx * at.kerb - p[0]) * st.rx + (mouth.z + mouth.rz * at.kerb - p[2]) * st.rz) })
        const wideAs = clamp(Math.min(...near) + 0.2, 0.05, 1.25)
        Object.assign(at, { raised: true, step: next.step, edge: at.kerb - sign * wideAs, inner: at.kerb - sign * wideAs })
      }
    }
  }
  // A parapet stands behind its kerb. Where the two lines were read across one another, the kerb holds.
  for (const { stations } of all.values())
    for (const st of stations) for (const side of sides) if (st[side].make) st[side].inner = signOf[side] * Math.max(signOf[side] * st[side].inner, signOf[side] * st[side].kerb)
  return all
}
const edgeAt = (stations: Station[], s: number, side: Side) => read(stations.map((r) => [r.s, r[side].edge]), s)

/** The station at any place along a bridge. */
function between(stations: Station[], s: number): Station {
  const i = clamp(stations.findIndex((r) => r.s >= s), 1, stations.length - 1)
  const [a, b] = [stations[i - 1], stations[i]]
  const t = clamp((s - a.s) / (b.s - a.s || 1), 0, 1)
  const by = t < 0.5 ? a : b
  const flank = (side: Side): Flank => {
    const [p, q, own] = [a[side], b[side], by[side]]
    const m = (k: 'mid' | 'midY' | 'kerb' | 'gutter' | 'inner' | 'edge') => (p.raised === q.raised && !!p.make === !!q.make ? mix(p[k], q[k], t) : own[k])
    return { ...own, mid: m('mid'), midY: m('midY'), kerb: m('kerb'), gutter: m('gutter'), inner: m('inner'), edge: m('edge') }
  }
  return { ...by, s, x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t), rx: mix(a.rx, b.rx, t), rz: mix(a.rz, b.rz, t), depth: Math.max(a.depth, b.depth), left: flank('left'), right: flank('right') }
}
/** The height of the straight line from one gutter to the other, across a station: a deck's underside follows it, and not the crown. */
const chord = (st: Station, d: number) => mix(st.left.gutter, st.right.gutter, (d - st.left.kerb) / (st.right.kerb - st.left.kerb || 1))

// ---------------------------------------------------------------- the road that was drawn, for what lies on it
/** The top sides of the decks, to find the height of the road under a line of paint. */
class Tops {
  private cells = new Map<string, P[][]>()
  add(a: P, b: P, c: P) {
    const [x0, x1, z0, z1] = [Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0]), Math.min(a[2], b[2], c[2]), Math.max(a[2], b[2], c[2])]
    for (let i = Math.floor(x0 / 5); i <= Math.floor(x1 / 5); i++)
      for (let j = Math.floor(z0 / 5); j <= Math.floor(z1 / 5); j++) {
        const key = i + ',' + j
        const held = this.cells.get(key)
        if (held) held.push([a, b, c])
        else this.cells.set(key, [[a, b, c]])
      }
  }
  /** The height of the road at a place, the one nearest `about` where two lie one over the other. */
  at(x: number, z: number, about: number) {
    let found: number | undefined
    for (const [a, b, c] of this.cells.get(Math.floor(x / 5) + ',' + Math.floor(z / 5)) ?? []) {
      const [ux, uz, vx, vz, px, pz] = [b[0] - a[0], b[2] - a[2], c[0] - a[0], c[2] - a[2], x - a[0], z - a[2]]
      const whole = ux * vz - uz * vx
      if (Math.abs(whole) < 1e-9) continue
      const [s, t] = [(px * vz - pz * vx) / whole, (ux * pz - uz * px) / whole]
      if (s < -1e-3 || t < -1e-3 || s + t > 1.001) continue
      const y = a[1] + (b[1] - a[1]) * s + (c[1] - a[1]) * t
      if (found === undefined || Math.abs(y - about) < Math.abs(found - about)) found = y
    }
    return found
  }
}

// ---------------------------------------------------------------- the decks
type Work = { stone: Stone; fine: Sheet; far: boolean; tops: Tops }
const tint = (deck: Deck, s: number) => {
  const other = surfacing[deck.id]?.find((r) => s >= (r.from ?? -Infinity) && s < (r.to ?? Infinity))
  return other ?? { color: deck.color, made: deck.surface === 'asphalt' ? asphalt : concrete }
}
/** The bays of a deck between its joints were poured one by one, and no two are quite of a tone. */
function bayTone(deck: Deck, joints: number[], s: number) {
  const bay = joints.filter((j) => j < s).length
  return 1 + (chance(bay, deck.rows.length, 11) - 0.5) * 0.05
}
/** Where across the half of a road its tone turns, as shares of the way to the kerb: the oil down the middle of a lane, and the dirt that lies along the kerb. */
const streaks: [share: number, tone: number][] = [[0, 1.012], [0.43, 0.965], [0.78, 1.012], [0.9, 0.985], [1, 0.9]]
const plainRoad: [share: number, tone: number][] = [[0, 1], [1, 1]]

const topOf = (f: Flank) => f.gutter + (f.raised ? f.step : 0)
const wallTop = (f: Flank, far: boolean) => topOf(f) + (f.make ? (far && f.make.posts ? f.make.solid + 0.12 : f.make.solid) : 0)
/** The color of the parapets: what the aerial shows of them is mostly their posts and their own shade. Where the sun falls on one it is a little lighter than its deck (#f3eddb beside #dad4c5 on the south bridge, #d0c9bb beside #c8c1b1 on the north). */
const coping = (deck: Deck) => lit(deck.color, 1.13)

/** A side without its walk. */
const unwalked = (f: Flank): Flank => ({ ...f, edge: f.kerb, inner: f.kerb, raised: false, make: undefined })
/** How the road and all that stands on its edges runs from one station to the next. */
function stretch(w: Work, deck: Deck, a: Station, b: Station, tone: number, at = (a.s + b.s) / 2) {
  const { stone, far, tops } = w
  const cover = tint(deck, at)
  const hue = lit(mixed(cover.color, tar, ((a.sunk ?? 0) + (b.sunk ?? 0)) / 2), tone)
  const carried = a.depth > 0 && b.depth > 0
  const thick = Math.max(a.depth, b.depth) <= solidDeck ? Math.max(a.depth, b.depth) : slab
  const top = (p: P, q: P, r: P, s: P, hex: string, made: number, last: string) => {
    stone.face(p, q, r, s, upward, hex, made, last)
    if (!far) {
      tops.add(p, q, r)
      tops.add(p, r, s)
    }
  }
  for (const side of sides) {
    const sign = signOf[side]
    // A walk that ends between the two is closed off at the one that has it: the other's own kerb runs between them.
    const [f, g] = a[side].raised === b[side].raised ? [a[side], b[side]] : [unwalked(a[side]), unwalked(b[side])]
    const inward = (out: number): P => [(a.rx + b.rx) * sign * out, 0, (a.rz + b.rz) * sign * out]
    const raised = f.raised && g.raised,
      make = raised && f.make && g.make ? f.make : undefined
    // The road, out from its crown.
    const bands = far ? plainRoad : streaks
    const spread = (st: Station, k: Flank, t: number): P => placed(st, mix(st.middle, k.mid, t), mix(st.y, k.midY, t))
    for (let i = 0; i + 1 < bands.length; i++) {
      const [[t, one], [u, two]] = [bands[i], bands[i + 1]]
      const beside = f.open || g.open || Math.abs(f.kerb - f.mid) > 0.05 || Math.abs(g.kerb - g.mid) > 0.05
      top(spread(a, f, t), spread(b, g, t), spread(b, g, u), spread(a, f, u), lit(hue, beside && t > 0.5 ? 1 : one), cover.made, lit(hue, beside && u > 0.5 ? 1 : two))
    }
    top(placed(a, f.mid, f.midY), placed(b, g.mid, g.midY), placed(b, g.kerb, g.gutter), placed(a, f.kerb, f.gutter), hue, cover.made, far ? hue : lit(hue, 0.93))
    if (raised) {
      const [p, q] = [topOf(f), topOf(g)]
      const paved = strips[deck.id] ?? (f.walk || sign * (f.edge - f.kerb) > 1.5 ? lit(mixed(deck.color, '#d3ccbb', 0.5), 1.02) : lit(deck.color, 0.93))
      stone.face(placed(a, f.kerb, p), placed(b, g.kerb, q), placed(b, g.kerb, g.gutter), placed(a, f.kerb, f.gutter), inward(-1), lit(deck.color, 1), concrete, lit(deck.color, 0.86))
      top(placed(a, f.kerb, p), placed(b, g.kerb, q), placed(b, make ? g.inner : g.edge, q), placed(a, make ? f.inner : f.edge, p), paved, concrete, lit(paved, 0.95))
    } else if (Math.abs(f.edge - f.kerb) > 0.02 || Math.abs(g.edge - g.kerb) > 0.02) top(placed(a, f.kerb, f.gutter), placed(b, g.kerb, g.gutter), placed(b, g.edge, g.gutter), placed(a, f.edge, f.gutter), lit(hue, 0.95), cover.made, lit(hue, 0.95))
    if (f.open || g.open) continue
    const rim = coping(deck)
    const [p, q] = make ? [topOf(f) + (wallTop(f, far) - topOf(f)), topOf(g) + (wallTop(f, far) - topOf(f))] : raised ? [topOf(f), topOf(g)] : [f.gutter, g.gutter]
    if (make) {
      stone.face(placed(a, f.inner, p), placed(b, g.inner, q), placed(b, g.inner, topOf(g)), placed(a, f.inner, topOf(f)), inward(-1), rim, concrete, lit(rim, 0.9))
      stone.face(placed(a, f.inner, p), placed(b, g.inner, q), placed(b, g.edge, q), placed(a, f.edge, p), upward, lit(rim, 1.03))
    }
    // Down the outside: the parapet and the edge of the slab are one face, and under it is the shade, or a wall to the ground.
    const [m, n] = [f.gutter - thick, g.gutter - thick]
    const skin = lit(rim, 0.95)
    if (carried) {
      stone.face(placed(a, f.edge, p), placed(b, g.edge, q), placed(b, g.edge, n), placed(a, f.edge, m), inward(1), skin, concrete, lit(skin, 0.9))
      continue
    }
    const [foot, down] = [f.ground === null ? buried : Math.min(f.ground - 0.7, m), g.ground === null ? buried : Math.min(g.ground - 0.7, n)]
    // A road that lies on the ground has no wall to speak of: its side goes into the earth.
    if (far || Math.max(p, q) - Math.max(f.ground ?? 0.5, g.ground ?? 0.5) < 0.6) {
      stone.face(placed(a, f.edge, p), placed(b, g.edge, q), placed(b, g.edge, down), placed(a, f.edge, foot), inward(1), skin, concrete, lit(skin, 0.84))
      continue
    }
    const set = 0.09 * sign
    stone.face(placed(a, f.edge, p), placed(b, g.edge, q), placed(b, g.edge, n), placed(a, f.edge, m), inward(1), skin, concrete, lit(skin, 0.94))
    stone.face(placed(a, f.edge, m), placed(b, g.edge, n), placed(b, g.edge - set, n), placed(a, f.edge - set, m), downward, lit(skin, 0.6))
    stone.face(placed(a, f.edge - set, m), placed(b, g.edge - set, n), placed(b, g.edge - set, down), placed(a, f.edge - set, foot), inward(1), lit(skin, 0.93), concrete, lit(skin, 0.76))
  }
  if (!carried) return
  const under = lit(tones.under, 0.86)
  const [l0, r0, l1, r1] = [a.left, a.right, b.left, b.right]
  if (far && thick === slab) {
    // From afar the girders are one block, set in from the edge so that its shade still draws a line under the deck.
    const inset = (f: Flank, side: Side) => (f.open ? f.edge : f.edge - signOf[side] * 0.8)
    const low = (st: Station, d: number) => chord(st, d) - st.depth
    for (const [f, g, side] of [[l0, l1, 'left'], [r0, r1, 'right']] as [Flank, Flank, Side][]) {
      if (f.open || g.open) continue
      const [d, e] = [inset(f, side), inset(g, side)]
      stone.face(placed(a, f.edge, f.gutter - slab), placed(b, g.edge, g.gutter - slab), placed(b, e, g.gutter - slab), placed(a, d, f.gutter - slab), downward, lit(tones.under, 0.8))
      stone.face(placed(a, d, f.gutter - slab), placed(b, e, g.gutter - slab), placed(b, e, low(b, e)), placed(a, d, low(a, d)), [a.rx * signOf[side], 0, a.rz * signOf[side]], tones.under)
    }
    const [d, e, d1, e1] = [inset(l0, 'left'), inset(r0, 'right'), inset(l1, 'left'), inset(r1, 'right')]
    stone.face(placed(a, d, low(a, d)), placed(b, d1, low(b, d1)), placed(b, e1, low(b, e1)), placed(a, e, low(a, e)), downward, under)
  } else stone.face(placed(a, l0.edge, l0.gutter - thick), placed(b, l1.edge, l1.gutter - thick), placed(b, r1.edge, r1.gutter - thick), placed(a, r0.edge, r0.gutter - thick), downward, under)
}
/** The end of what is raised at a side: of the walk, and of the parapet on it. */
function ending(w: Work, deck: Deck, st: Station, side: Side, way: 1 | -1, walk: boolean, parapet: boolean) {
  const f = st[side]
  const [x, , z] = ahead(st)
  const out: P = [x * way, 0, z * way]
  const foot = st.depth ? f.gutter - Math.min(st.depth, st.depth <= solidDeck ? st.depth : slab) : f.ground === null ? buried : f.ground - 0.7
  if (walk) w.stone.face(placed(st, f.kerb, topOf(f)), placed(st, f.edge, topOf(f)), placed(st, f.edge, foot), placed(st, f.kerb, foot), out, lit(deck.color, 0.96), concrete, lit(deck.color, 0.84))
  if (parapet) w.stone.face(placed(st, f.inner, wallTop(f, w.far)), placed(st, f.edge, wallTop(f, w.far)), placed(st, f.edge, topOf(f)), placed(st, f.inner, topOf(f)), out, lit(coping(deck), 0.96))
}
/** The stations two of which are drawn as one straight stretch, from afar: none is left out that lies off the line between its neighbors. */
function sparse(list: Station[], keep: Set<number>) {
  const out = [0]
  const alike = (a: Station, b: Station) => sides.every((k) => a[k].raised === b[k].raised && !!a[k].make === !!b[k].make && (a[k].ground === null) === (b[k].ground === null)) && a.depth === b.depth
  let from = 0
  for (let to = 2; to < list.length; to++) {
    const [a, b] = [list[from], list[to]]
    const fits = (i: number) => {
      const c = list[i]
      const t = (c.s - a.s) / (b.s - a.s)
      return ([(q: Station) => placed(q, 0, q.y), (q: Station) => placed(q, q.left.edge, q.left.gutter), (q: Station) => placed(q, q.right.edge, q.right.gutter)] as const).every((of) => {
        const [p, q, r] = [of(a), of(b), of(c)]
        const m = blend(p, q, t)
        return Math.hypot(m[0] - r[0], m[2] - r[2]) < 0.3 && Math.abs(m[1] - r[1]) < 0.12
      })
    }
    let good = b.s - a.s < 45
    for (let i = from + 1; good && i < to; i++) good = !keep.has(i) && alike(list[i], a) && alike(list[i], b) && fits(i)
    if (!good) out.push((from = to - 1))
  }
  out.push(list.length - 1)
  return out
}

/** A side of a station as a stretch sees it: where a ramp has parted from the road, its lane is left to the piece that carries it there. */
const seen = (bridge: Bridge, i: number, j: number): [Station, Station] => {
  let [a, b] = [bridge.stations[i], bridge.stations[j]]
  for (const { side, wide, bare } of bridge.forks) {
    if (i > Math.min(wide, bare) || j < Math.max(wide, bare)) continue
    if (i === wide) a = { ...a, [side]: bareOf(a[side]) }
    if (j === wide) b = { ...b, [side]: bareOf(b[side]) }
  }
  return [a, b]
}
/** The deck of one bridge from end to end, with its walks, its parapets and its approaches. */
function road(w: Work, bridge: Bridge) {
  const { deck, stations, forks, joints } = bridge
  const must = new Set(forks.flatMap((f) => [f.wide, f.bare]))
  stations.forEach((st, i) => { if (stations[i + 1]?.s === st.s) must.add(i).add(i + 1) })
  const use = w.far ? sparse(stations, must) : stations.map((_, i) => i)
  const modes: Record<Side, { walk: boolean; parapet: boolean }[]> = { left: [], right: [] }
  for (let k = 0; k + 1 < use.length; k++) {
    const [a, b] = seen(bridge, use[k], use[k + 1])
    const same = a.s === b.s
    if (!same) stretch(w, deck, a, b, w.far ? 1 : bayTone(deck, joints, (a.s + b.s) / 2))
    for (const side of sides) {
      // At a place where one thing ends and another begins, nothing runs on.
      const raised = a[side].raised && b[side].raised && !(same && Math.abs(a[side].edge - b[side].edge) > 0.1)
      modes[side].push({ walk: raised, parapet: raised && !!a[side].make && !!b[side].make })
    }
  }
  // Whatever begins or ends between two stretches is closed there.
  for (const side of sides)
    for (let k = 0; k <= modes[side].length; k++) {
      const [before, after] = [modes[side][k - 1], modes[side][k]]
      const st = stations[use[k]]
      if (before && (!after || before.walk !== after.walk || before.parapet !== after.parapet)) ending(w, deck, st, side, 1, before.walk && !after?.walk, before.parapet && !after?.parapet)
      if (after && (!before || before.walk !== after.walk || before.parapet !== after.parapet)) ending(w, deck, st, side, -1, after.walk && !before?.walk, after.parapet && !before?.parapet)
    }
  // The wall across each end of the structure, that holds the earth of the approach. A ramp has none where it joins the main bridge.
  for (const [end, way] of [['start', 1], ['finish', -1]] as ['start' | 'finish', 1 | -1][]) {
    if (bridge.joined === end) continue
    const carried = stations.filter((s) => s.depth > 0)
    if (!carried.length) continue
    const st = end === 'start' ? carried[0] : carried[carried.length - 1]
    const [x, , z] = ahead(st)
    const low = st.left.ground === null && st.right.ground === null ? -2.2 : Math.min(st.left.ground ?? water, st.right.ground ?? water) - 0.8
    const [l, r] = [st.left.edge, st.right.edge]
    w.stone.face(placed(st, l, st.left.gutter - 0.2), placed(st, r, st.right.gutter - 0.2), placed(st, r, low), placed(st, l, low), [x * way, 0, z * way], lit(deck.color, 0.82), concrete, lit(deck.color, 0.66))
  }
}
/** The places where a ramp meets a main bridge: the lane that runs from one to the other, and the nose between the two roads. */
function meeting(w: Work, bridges: Map<string, Bridge>) {
  for (const [id, list] of Object.entries(joins))
    for (const join of list) {
      const [main, ramp] = [bridges.get(id), bridges.get(join.ramp)]
      const fork = main?.forks.find((f) => f.side === join.side)
      if (!main || !ramp || !fork) continue
      const { side } = join,
        inside: Side = side === 'left' ? 'right' : 'left'
      const mouth = ramp.stations[join.end === 'start' ? 0 : ramp.stations.length - 1],
        wide = main.stations[fork.wide]
      // The main road's station cut down to the ramp's lane.
      const f = wide[side]
      const own: Flank = { ...bareOf(f), open: true }
      const lane: Station = { ...wide, middle: (f.mid + f.kerb) / 2, y: (f.midY + f.gutter) / 2, [side]: { ...f, mid: f.kerb, midY: f.gutter }, [inside]: own }
      const inner = mouth[inside]
      const edge = inner.raised ? inner.edge : inner.kerb
      const end: Station = { ...mouth, depth: Math.max(mouth.depth, 0.01), [side]: { ...mouth[side] }, [inside]: { ...bareOf(inner), mid: inner.kerb, midY: inner.gutter, kerb: edge, gutter: inner.gutter, edge, inner: edge } }
      const tone = w.far ? 1 : bayTone(main.deck, main.joints, wide.s)
      stretch(w, main.deck, lane, end, tone, wide.s)
      // The lane's edge has corners where the main road's has none, and between the two a hair of light would show: a strip of the same road lies under the seam.
      const [x0, , z0] = ahead(wide)
      const seam = (d: number, y: number, by: number): P => { const p = placed(wide, d, y - 0.012); return [p[0] + x0 * by, p[1], p[2] + z0 * by] }
      w.stone.face(seam(f.mid, f.midY, -0.12), seam(f.mid, f.midY, 0.12), seam(f.kerb, f.gutter, 0.12), seam(f.kerb, f.gutter, -0.12), upward, lit(main.deck.color, tone))
      // The undersides of the two roads and of the lane between them do not lie in one plane. A wall across each end of it, as deep as
      // the girders, closes what is open between them.
      for (const st of [wide, mouth])
        for (const way of [-1, 1]) {
          const [x, , z] = ahead(st)
          // Its top follows the road, a little under it.
          const line: [number, number][] = [[st.left.edge + 0.12, st.left.gutter], [st.left.kerb, st.left.gutter], [st.left.mid, st.left.midY], [st.middle, st.y], [st.right.mid, st.right.midY], [st.right.kerb, st.right.gutter], [st.right.edge - 0.12, st.right.gutter]]
          for (let i = 0; i + 1 < line.length; i++) {
            const [[d, y], [e, h]] = [line[i], line[i + 1]]
            w.stone.face(placed(st, d, y - 0.1), placed(st, e, h - 0.1), placed(st, e, Math.min(h - 0.2, chord(st, e) - st.depth + 0.08)), placed(st, d, Math.min(y - 0.2, chord(st, d) - st.depth + 0.08)), [x * way, 0, z * way], lit(tones.under, 0.95))
          }
        }
      for (const [st, way] of [[lane, -1], [end, 1]] as [Station, 1 | -1][]) {
        // What stands on one of the two alone is closed at it.
        const other = st === lane ? end : lane
        const turn = (join.end === 'start' ? way : -way) as 1 | -1
        ending(w, ramp.deck, st, side, turn, st[side].raised && !other[side].raised, !!st[side].make && !other[side].make)
      }
      // The nose: from the main road's bare edge across to the ramp's inner corner.
      const corner = placed(mouth, edge, inner.gutter)
      const step = Math.sign(fork.bare - fork.wide)
      const rim: Station[] = [wide]
      for (let i = fork.bare; main.stations[i]; i += step) {
        rim.push(main.stations[i])
        if (main.stations[i][side].make) break
      }
      // Where the parapet begins at once, the strip it stands on is part of the nose.
      const start = rim[rim.length - 1],
        [before, foot, brink] = [rim.length > 2 ? placed(rim[rim.length - 2], rim[rim.length - 2][side].edge, rim[rim.length - 2][side].gutter) : placed(wide, f.mid, f.midY), placed(start, start[side].mid, start[side].midY), placed(start, start[side].edge, start[side].gutter)]
      if (Math.hypot(before[0] - foot[0], before[2] - foot[2]) > 0.05 && Math.abs(start[side].edge - start[side].mid) > 0.05) {
        w.stone.facet(before, foot, brink, upward, lit(main.deck.color, tone))
        w.stone.facet(...([before, foot, brink].map((p): P => [p[0], p[1] - 0.34, p[2]]) as [P, P, P]), downward, lit(tones.under, 0.86))
        if (!w.far) w.tops.add(before, foot, brink)
      }
      const lip = rim.map((st, i) => (i ? placed(st, st[side].edge, st[side].gutter) : placed(st, f.mid, f.midY)))
      const thick = 0.34
      const sunk = (p: P): P => [p[0], p[1] - thick, p[2]]
      for (let i = 0; i + 1 < lip.length; i++) {
        w.stone.facet(lip[i], lip[i + 1], corner, upward, lit(main.deck.color, tone))
        w.stone.facet(sunk(lip[i]), sunk(lip[i + 1]), sunk(corner), downward, lit(tones.under, 0.86))
        if (!w.far) w.tops.add(lip[i], lip[i + 1], corner)
      }
      const last = lip[lip.length - 1],
        [x, , z] = ahead(main.stations[fork.wide])
      // Its blunt end, which looks up the gap between the two bridges.
      const deep = (p: P, by: number): P => [p[0], p[1] - by, p[2]]
      w.stone.face([last[0], last[1] + 0.2, last[2]], [corner[0], corner[1] + 0.2, corner[2]], deep(corner, 0.6), deep(last, 0.6), [x * step, 0, z * step], lit(main.deck.color, 0.95), concrete, lit(main.deck.color, 0.8))
      w.stone.face([last[0], last[1] + 0.2, last[2]], [corner[0], corner[1] + 0.2, corner[2]], corner, last, [-x * step, 0, -z * step], lit(main.deck.color, 0.95))
    }
}

// ---------------------------------------------------------------- what carries them
type Line = { left: P; right: P; depth: number }
/** The girders of a span: straight from pier to pier, as they are made. How many there are and how they are spaced is not known: one about every two meters is ordinary. */
function girders(w: Work, a: Line, b: Line) {
  const wide = Math.min(Math.hypot(a.right[0] - a.left[0], a.right[2] - a.left[2]), Math.hypot(b.right[0] - b.left[0], b.right[2] - b.left[2]))
  const n = clamp(Math.round(wide / 2) + 1, 2, 8)
  const top = slab - 0.06
  for (let k = 0; k < n; k++) {
    const t = n > 1 ? k / (n - 1) : 0.5
    const [p, q] = [blend(a.left, a.right, t), blend(b.left, b.right, t)]
    p[1] -= top
    q[1] -= top
    const [dp, dq] = [a.depth - top, b.depth - top]
    // The two ends may be of different depth, so the beam is drawn as deep as the shallower allows.
    w.stone.beam(p, q, 0.46, Math.min(dp, dq), lit(tones.under, 1), { ends: false, top: false, foot: lit(tones.under, 0.82) })
  }
}
/** The underside's line across a station, set in from both edges by half a girder and the overhang of the slab. */
const lineOf = (st: Station, from = st.left.edge + 0.75, to = st.right.edge - 0.75): Line => ({ left: placed(st, from, chord(st, from)), right: placed(st, to, chord(st, to)), depth: st.depth })

/** Whether a place lies under another of the decks, and so is no end of a pier. */
const sheltered = (bridges: Map<string, Bridge>, not: Bridge, x: number, z: number) =>
  [...bridges.values()].some((b) => {
    if (b === not) return false
    const p = onto(b.stations, x, z)
    const st = between(b.stations, p.s)
    return p.away < 14 && st.depth > 0 && p.d > st.left.edge - 1 && p.d < st.right.edge + 1 && p.s > b.stations[0].s && p.s < b.stations[b.stations.length - 1].s
  })

/** The piers of a bridge and, close to, the girders between them. */
function supports(w: Work, bridges: Map<string, Bridge>, bridge: Bridge, walks: Footway[]) {
  const { deck, stations } = bridge
  const carried = stations.filter((s) => s.depth > 0)
  if (!carried.length) return
  const figure = (kind: string, name: string, usual: number) => {
    const v = deck.supports[kind as 'cap']?.[name]
    return typeof v === 'number' ? v : usual
  }
  const body = lit(mixed(deck.color, '#c9c1b0', 0.4), 0.95),
    shade = lit(body, 0.88)
  const other = deck.piers.find((p) => p.kind !== 'abutment')?.kind ?? 'piles'
  const stood: Station[] = []
  for (const pier of deck.piers) {
    const s = clamp(pier.s, stations[0].s, stations[stations.length - 1].s)
    const st = between(stations, s)
    if (!st.depth) st.depth = carried[0].depth
    // Where a ramp joins the main bridge there is a pier and no earth behind it.
    const kind = pier.kind === 'abutment' ? (bridge.joined && (bridge.joined === 'start' ? s < carried[0].s + 12 : s > carried[carried.length - 1].s - 12) ? other : 'abutment') : pier.kind
    if (pier.kind !== 'abutment' || kind !== 'abutment') stood.push(st)
    if (kind === 'abutment') continue
    // Its ends, from its own line, no farther out than the deck and no farther in than its walks.
    const ends = couples(pier.line).map(([x, z]) => onto(stations, x, z).d).sort((a, b) => a - b)
    const reach = kind === 'cap' ? figure('cap', 'reach', 0.2) : 0
    const from = bridge.forks.some((f) => f.side === 'left') && st.left.kerb < st.left.mid - 0.3 ? st.left.edge + 0.1 : clamp(ends[0] - reach, st.left.edge - 0.1, st.left.edge + 0.6),
      to = bridge.forks.some((f) => f.side === 'right') && st.right.kerb > st.right.mid + 0.3 ? st.right.edge - 0.1 : clamp(ends[1] + reach, st.right.edge - 0.6, st.right.edge + 0.1)
    const seat = (d: number) => chord(st, d) - st.depth
    const [a, b] = [placed(st, from, seat(from)), placed(st, to, seat(to))]
    const dry = Math.max(st.left.ground ?? -9, st.right.ground ?? -9)
    const wet = dry < -0.35
    const foot = wet ? bed : dry - 0.9
    const long = to - from
    const across: XY = [st.rx, st.rz]
    // A column or a pile, stained where the tide wets it.
    const shaft = (d: number, lean: number, top: number, draw: (at: XY, foot: XY, low: number, high: number, hex: string, last: string, off: [number, number]) => void) => {
      // How much it has narrowed by a height, on the way down.
      const slim = (y: number) => (0.06 * (top - y)) / (top - foot)
      const spot = (y: number): XY => { const t = (top - y) / (top - water); const p = placed(st, d + lean * t, 0); return [p[0], p[2]] }
      const cuts = w.far || !wet ? [top, foot] : [top, water + 0.85, water + 0.3, foot]
      for (let i = 0; i + 1 < cuts.length; i++) if (cuts[i] > cuts[i + 1]) draw(spot(cuts[i]), spot(cuts[i + 1]), cuts[i + 1], cuts[i], i < 2 ? body : tones.wet, i < 1 || cuts.length === 2 ? shade : tones.wet, [slim(cuts[i]), slim(cuts[i + 1])])
    }
    if (kind === 'wall') {
      // The piers of 1927: solid across the stream, with a pointed nose at each end that stands proud of the deck up to a little over the water.
      const thick = figure('wall', 'width', 1.3),
        nose = figure('wall', 'nose', 1.8),
        crest = figure('wall', 'nose_top_navd88', 2.1) + water
      const f = ahead(st)
      w.stone.beam([a[0], a[1], a[2]], [b[0], b[1], b[2]], thick, Math.min(a[1], b[1]) - foot, body, { foot: shade })
      for (const [p, sign, d] of [[a, -1, from], [b, 1, to]] as [P, number, number][]) {
        if (sheltered(bridges, bridge, p[0] + st.rx * sign * 2.2, p[2] + st.rz * sign * 2.2)) continue
        // Where a footway hangs beside the deck the pier carries that too, and the nose begins beyond it.
        let out = 0
        for (const walk of walks) for (const q of triples(walk.line)) if (Math.hypot(q[0] - p[0], q[2] - p[2]) < 4.2) out = Math.max(out, sign * onto([st, { ...st, s: st.s + 1, x: st.x + f[0], z: st.z + f[2] }], q[0], q[2]).d - sign * d + walk.width / 2 + 0.5)
        const at = (along: number, side: number, y: number): P => { const q = placed(st, d + sign * along, y); return [q[0] + (f[0] * side * thick) / 2, y, q[2] + (f[2] * side * thick) / 2] }
        if (out > 0.2) {
          const high = Math.min(p[1], 9)
          const shelf = walks.length ? walkUnder(walks, p) : high
          for (const side of [-1, 1]) w.stone.face(at(0, side, shelf), at(out, side, shelf), at(out, side, foot), at(0, side, foot), [f[0] * side, 0, f[2] * side], body, concrete, shade)
          w.stone.face(at(0, -1, shelf), at(0, 1, shelf), at(out, 1, shelf), at(out, -1, shelf), upward, body)
          w.stone.face(at(out, -1, shelf), at(out, 1, shelf), at(out, 1, crest - 0.1), at(out, -1, crest - 0.1), [st.rx * sign, 0, st.rz * sign], body)
        }
        const tip = (y: number) => at(out + nose, 0, y)
        for (const side of [-1, 1]) {
          const way: P = [f[0] * side * nose + (st.rx * sign * thick) / 2, 0, f[2] * side * nose + (st.rz * sign * thick) / 2]
          const parts: [number, number, string, string][] = w.far ? [[crest, foot, body, shade]] : [[crest, water + 0.45, body, tones.wet], [water + 0.45, foot, tones.wet, tones.wet]]
          for (const [y0, y1, c0, c1] of parts) w.stone.face(at(out, side, y0), tip(y0), tip(y1), at(out, side, y1), way, c0, concrete, c1)
        }
        w.stone.facet(at(out, -1, crest), at(out, 1, crest), tip(crest), upward, lit(body, 1.03))
      }
      continue
    }
    const cap = kind === 'cap' ? { high: figure('cap', 'cap_height', 0.6), wide: figure('cap', 'cap_width', 1) } : { high: figure('piles', 'cap_height', 0.6), wide: figure('piles', 'cap_width', 0.9) }
    w.stone.beam(a, b, cap.wide, cap.high, body, { top: !w.far, foot: shade })
    const under = (d: number) => seat(d) - cap.high + 0.05
    if (kind === 'cap' && deck.supports.cap) {
      const size = figure('cap', 'column', 0.9)
      for (const t of [0.22, 0.78]) {
        const d = from + long * t
        shaft(d, 0, under(d), (at, down, low, high, hex, last, [p, q]) => (w.far ? w.stone.post(at, down, size * 0.9, low, high, across, hex, last) : w.stone.rod([at[0], high, at[1]], [down[0], low, down[1]], (size - p) / 2, (size - q) / 2, hex, 12, concrete, last)))
      }
    } else {
      // A row of square piles, the outer two of each pier leaning out. The canal bridges' piers were not seen: theirs are drawn the same, upright.
      const known = !!deck.supports.piles
      const every = figure('piles', 'pile_every', 2.6),
        size = figure('piles', 'pile', 0.45),
        lean = known ? figure('piles', 'lean_out', 0.6) : 0
      const n = Math.max(2, Math.round((long - 0.7) / every) + 1)
      for (let k = 0; k < n; k++) {
        if (w.far && k > 0 && k < n - 1) continue
        const d = from + 0.35 + ((long - 0.7) * k) / (n - 1)
        shaft(d, k === 0 ? -lean : k === n - 1 ? lean : 0, under(d), (at, down, low, high, hex, last, [p, q]) => w.stone.post(at, down, size - p, low, high, across, hex, last, concrete, size - q))
      }
    }
  }
  if (w.far || carried[0].depth <= solidDeck) return
  const line = [carried[0], ...stood, carried[carried.length - 1]].sort((a, b) => a.s - b.s).filter((st, i, all) => !i || st.s - all[i - 1].s > 1)
  for (let i = 0; i + 1 < line.length; i++) {
    let [a, b] = [line[i], line[i + 1]]
    for (const { side, wide, bare } of bridge.forks) {
      const [p, q] = [stations[wide].s, stations[bare].s].sort((m, n) => m - n)
      if (a.s > q || b.s < p) continue
      // The span over which a ramp parts: the main road's own girders stop at its own edge.
      a = { ...a, [side]: a[side].kerb === a[side].mid ? a[side] : bareOf(a[side]) }
      b = { ...b, [side]: b[side].kerb === b[side].mid ? b[side] : bareOf(b[side]) }
    }
    girders(w, lineOf(a), lineOf(b))
  }
  for (const { side, wide, bare } of bridge.forks) {
    const join = joins[deck.id].find((j) => j.side === side)
    const ramp = join && bridges.get(join.ramp)
    if (!join || !ramp) continue
    // And the girders of the ramp's lane, from its mouth to the first pier of the main road that carries both.
    const [p, q] = [stations[wide].s, stations[bare].s]
    const next = line.filter((st) => (p > q ? st.s >= p : st.s <= p)).sort((a, b) => Math.abs(a.s - p) - Math.abs(b.s - p))[0]
    if (!next) continue
    const f = next[side]
    const [d, e] = [f.mid, f.edge - signOf[side] * 0.75].sort((a, b) => a - b)
    const mouth = ramp.stations[join.end === 'start' ? 0 : ramp.stations.length - 1]
    girders(w, lineOf(mouth), lineOf(next, d, e))
  }
}
/** The underside of the footway that hangs beside a pier. */
const walkUnder = (walks: Footway[], p: P) => {
  let best: P | undefined
  for (const walk of walks) for (const q of triples(walk.line)) if (!best || Math.hypot(q[0] - p[0], q[2] - p[2]) < Math.hypot(best[0] - p[0], best[2] - p[2])) best = q
  return (best?.[1] ?? p[1]) - 0.32
}

// ---------------------------------------------------------------- what is on them
/** The runs of a parapet along a bridge, as the line of its middle. */
function parapets(bridge: Bridge, walks: Footway[]) {
  const out: { side: Side; make: Make; line: Station[]; /** Whether it ends at either end, or runs on there as the parapet of a ramp or of a footway. */ free: [boolean, boolean] }[] = []
  const list = Object.entries(joins).flatMap(([id, l]) => l.map((j) => ({ ...j, main: id })))
  const runsOn = (st: Station, side: Side) => {
    const own = bridge.stations
    const p = placed(st, st[side].edge, 0)
    if (walks.some((f) => triples(f.line).some(([x, , z], i, line) => (!i || i === line.length - 1) && Math.hypot(x - p[0], z - p[2]) < f.width))) return true
    return bridge.forks.some((f) => f.side === side && own[f.wide] === st) || list.some((j) => j.ramp === bridge.deck.id && j.side === side && st === own[j.end === 'start' ? 0 : own.length - 1])
  }
  for (const side of sides) {
    let line: Station[] = []
    const cut = () => {
      const make = line[0]?.[side].make
      if (make && line.length > 1) out.push({ side, make, line, free: [!runsOn(line[0], side), !runsOn(line[line.length - 1], side)] })
      line = []
    }
    bridge.stations.forEach((st, i) => {
      const fork = bridge.forks.find((f) => f.side === side && ((f.wide === i && f.bare === i - 1) || (f.bare === i && f.wide === i - 1)))
      const last = line[line.length - 1]
      if (!st[side].make || fork || (last && last.s === st.s && Math.abs(last[side].edge - st[side].edge) > 0.1)) cut()
      if (st[side].make) line.push(st)
    })
    cut()
  }
  return out
}
/** The metal rail on its posts along a line of tops, and the shallow panels cast into the concrete under it. */
function railing(w: Work, tops: P[], { solid, height, posts }: Make, faces?: { at: P[]; out: P }[]) {
  const [low, high] = [solid, height]
  const over = (p: P, by: number): P => [p[0], p[1] + by, p[2]]
  // Where one parapet takes over from another two stations stand at one place, and between them there is no rail.
  if (posts) for (let i = 0; i + 1 < tops.length; i++) if (Math.hypot(tops[i + 1][0] - tops[i][0], tops[i + 1][2] - tops[i][2]) > 0.01) w.fine.bar(over(tops[i], high - 0.045), over(tops[i + 1], high - 0.045), 0.09, tones.metal)
  const long = [0]
  for (let i = 1; i < tops.length; i++) long.push(long[i - 1] + Math.hypot(tops[i][0] - tops[i - 1][0], tops[i][2] - tops[i - 1][2]))
  const whole = long[long.length - 1],
    n = Math.max(1, Math.round((whole - 0.6) / (posts ?? 2.4)))
  const spot = (line: P[], m: number) => {
    const i = clamp(long.findIndex((l) => l >= m), 1, line.length - 1)
    return blend(line[i - 1], line[i], clamp((m - long[i - 1]) / (long[i] - long[i - 1] || 1), 0, 1))
  }
  for (let k = 0; k <= n; k++) {
    const m = 0.3 + ((whole - 0.6) * k) / n
    if (posts) {
      const p = spot(tops, m)
      w.fine.bar(over(p, low - 0.02), over(p, high - 0.06), 0.085, lit(tones.metal, 0.93))
    }
    if (k === n) break
    // The panels: a shade darker than the face they are cut into, under a line of their own shadow.
    const gap = (whole - 0.6) / n
    for (const face of faces ?? []) {
      const [a, b] = [spot(face.at, m + gap * 0.12), spot(face.at, m + gap * 0.88)]
      const [y0, y1] = [solid * 0.2, solid * 0.78]
      w.stone.face(over(a, y1), over(b, y1), over(b, y0), over(a, y0), face.out, lit('#d9d2c2', 0.93))
      w.stone.face(over(a, y1), over(b, y1), over(b, y1 - 0.035), over(a, y1 - 0.035), face.out, lit('#d9d2c2', 0.62))
    }
  }
}
/** The parapets' rails, panels and end posts. */
function rails(w: Work, bridge: Bridge, walks: Footway[]) {
  for (const run of parapets(bridge, walks)) rail(w, bridge.deck, run)
}
function rail(w: Work, deck: Deck, { side, make, line, free }: ReturnType<typeof parapets>[number]) {
  const rim = coping(deck)
  const sign = signOf[side]
  const mid = (st: Station) => placed(st, (st[side].inner + st[side].edge) / 2, topOf(st[side]))
  const faces = [
    { at: line.map((st) => placed(st, st[side].edge + sign * 0.006, topOf(st[side]))), out: [line[0].rx * sign, 0, line[0].rz * sign] as P },
    { at: line.map((st) => placed(st, st[side].inner - sign * 0.006, topOf(st[side]))), out: [-line[0].rx * sign, 0, -line[0].rz * sign] as P },
  ]
  railingAlong(w, line.map(mid), make, faces, line, side)
  // An end post at either end, as high as the rail.
  for (const st of [line[0], line[line.length - 1]].filter((_, i) => free[i])) {
    const f = st[side]
    const [x, , z] = ahead(st)
    const p = mid(st)
    const inner = st === line[0] ? 1 : -1
    w.stone.box(p[0] + x * 0.32 * inner, p[2] + z * 0.32 * inner, [x, z], 0.64, make.wide + 0.05, f.gutter - 0.05, topOf(f) + make.height + (make.posts ? 0.04 : 0.1), lit(rim, 0.97), concrete, lit(rim, 1.03))
  }
}
/** The same, with the faces turned as the bridge bends: a run is cut where it has turned by a few degrees. */
function railingAlong(w: Work, tops: P[], make: Make, faces: { at: P[]; out: P }[], line: Station[], side: Side) {
  const sign = signOf[side]
  // The panels' faces are told apart by which side of the parapet they lie on, so one way of looking does for a gentle bend; a sharp one is cut.
  let from = 0
  for (let i = 1; i < line.length; i++) {
    const turned = line[i].rx * line[from].rx + line[i].rz * line[from].rz
    if (turned > 0.6 && i < line.length - 1) continue
    const cut = (list: P[]) => list.slice(from, i + 1)
    const out: P = [line[from].rx * sign, 0, line[from].rz * sign]
    railing(w, cut(tops), make, [{ at: cut(faces[0].at), out }, { at: cut(faces[1].at), out: [-out[0], 0, -out[2]] }])
    from = i
  }
}

/** A stripe of paint, laid on the road. */
function stripe(w: Work, line: XY[], wide: number, hex: string, about: (x: number, z: number) => number, lift = 0.014) {
  const dense: XY[] = []
  line.forEach((p, i) => {
    const q = line[i - 1]
    if (q) {
      const n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 1.25)
      for (let k = 1; k < n; k++) dense.push([mix(q[0], p[0], k / n), mix(q[1], p[1], k / n)])
    }
    dense.push(p)
  })
  const on = ([x, z]: XY): P | undefined => { const y = w.tops.at(x, z, about(x, z)); return y === undefined ? undefined : [x, y + lift, z] }
  const edges = dense.map((_, i) => [on(aside(dense, i, -wide / 2)), on(aside(dense, i, wide / 2))])
  for (let i = 0; i + 1 < edges.length; i++) {
    const [[a, b], [c, d]] = [edges[i], edges[i + 1]]
    if (!a || !b || !c || !d || Math.abs(a[1] - c[1]) > 0.14 || Math.abs(b[1] - a[1]) > 0.12 || Math.abs(d[1] - c[1]) > 0.12) continue
    w.stone.face(a, c, d, b, upward, hex, 0)
  }
}
/** A stretch of a line, from so far along it to so far. */
function cutOut(line: XY[], from: number, to: number): XY[] {
  const out: XY[] = []
  let run = 0
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [p, q] = [Math.max(0, (from - run) / (long || 1)), Math.min(1, (to - run) / (long || 1))]
    if (p < q) {
      if (!out.length) out.push([mix(a[0], b[0], p), mix(a[1], b[1], p)])
      out.push([mix(a[0], b[0], q), mix(a[1], b[1], q)])
    }
    run += long
  }
  return out
}
function painted(w: Work, paint: Paint, about: (x: number, z: number) => number) {
  const line = couples(paint.line)
  const hex = paint.color === 'yellow' ? tones.yellow : tones.white
  const strokes = paint.double ? [-1, 1].map((k) => line.map((_, i) => aside(line, i, (k * (paint.double! + paint.width)) / 2))) : [line]
  for (const stroke of strokes) {
    if (!paint.dash) {
      stripe(w, stroke, paint.width, hex, about)
      continue
    }
    const whole = stroke.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - stroke[i - 1][0], p[1] - stroke[i - 1][1]) : 0), 0)
    for (let m = 0; m < whole; m += paint.dash[0] + paint.dash[1]) stripe(w, cutOut(stroke, m, Math.min(whole, m + paint.dash[0])), paint.width, hex, about)
  }
}
/** A crossing marked as a ladder, which is how the aerial shows them: two lines across the road and bars between. */
function crossingMarks(w: Work, { line, width }: { line: Plan; width: number }, about: (x: number, z: number) => number) {
  const [a, b] = couples(line)
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
  const at = (m: number, side: number): XY => [a[0] + ux * m - uz * side, a[1] + uz * m + ux * side]
  for (const side of [-1, 1]) stripe(w, [at(0, (side * (width - 0.3)) / 2), at(long, (side * (width - 0.3)) / 2)], 0.3, tones.white, about)
  const n = Math.max(2, Math.round(long / 1.2))
  for (let k = 0; k < n; k++) stripe(w, [at(((k + 0.5) * long) / n, -width / 2 + 0.3), at(((k + 0.5) * long) / n, width / 2 - 0.3)], 0.45, tones.white, about)
}
/** A lamp: an aluminum pole with a bracket out over the road and a flat head on it. Its height and where the head hangs are measured, its shape is the usual one. */
function lamp(w: Work, l: Deck['lamps'][number], head: XY) {
  const [x, z] = l.at
  const top = l.base + l.height
  const [dx, dz] = [head[0] - x, head[1] - z]
  const out = Math.hypot(dx, dz) || 1
  const way: XY = [dx / out, dz / out]
  w.stone.box(x, z, way, 0.42, 0.42, l.base - 0.5, l.base + 0.02, '#c9c2b2')
  w.stone.rod([x, l.base, z], [x, l.base + 0.35, z], 0.15, 0.12, tones.pole, 8)
  w.stone.rod([x, l.base + 0.35, z], [x, top - 0.75, z], 0.105, 0.065, tones.pole, 8)
  const p = (t: number, y: number): P => [x + dx * t, y, z + dz * t]
  const bend: P[] = [p(0, top - 0.8), p(0.18, top - 0.38), p(0.5, top - 0.14), p(0.82, top - 0.07)]
  for (let i = 0; i + 1 < bend.length; i++) w.stone.rod(bend[i], bend[i + 1], 0.045, 0.04, tones.pole, 6)
  w.stone.box(x + dx, z + dz, way, 0.78, 0.32, top - 0.13, top - 0.01, '#a3a9a7', 0)
  w.stone.box(x + dx * 1.02, z + dz * 1.02, way, 0.5, 0.24, top - 0.16, top - 0.125, '#efece0', 0)
}
/** Where a lamp's head hangs. For one that is known only from the City's list, over the road by the usual reach. */
function headOf(deck: Deck, l: Deck['lamps'][number]): XY {
  if (l.head) return [l.head[0], l.head[1]]
  const row = deck.rows.reduce((m, r) => (Math.hypot(r[1] - l.at[0], r[3] - l.at[1]) < Math.hypot(m[1] - l.at[0], m[3] - l.at[1]) ? r : m))
  const [dx, dz] = [row[1] - l.at[0], row[3] - l.at[1]]
  const long = Math.hypot(dx, dz) || 1
  return [l.at[0] + (dx / long) * 2.2, l.at[1] + (dz / long) * 2.2]
}
/** A gantry or a mast over the road, with its signs: plain green, since what is written on them was not read. Their number and width are not known either: one over each lane of a road is usual. */
function sign(w: Work, deck: Deck, s: Deck['signs'][number]) {
  const [a, b] = couples(s.line)
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const u: XY = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
  const at = (m: number, y: number): P => [a[0] + u[0] * m, y, a[1] + u[1] * m]
  const row = deck.rows.reduce((m, r) => (Math.hypot(r[1] - (a[0] + b[0]) / 2, r[3] - (a[1] + b[1]) / 2) < Math.hypot(m[1] - (a[0] + b[0]) / 2, m[3] - (a[1] + b[1]) / 2) ? r : m))
  // Those who drive here come from behind the station, so the face looks back down the road.
  const back: P = [-row[5], 0, row[4]]
  const [low, high] = [s.road + s.under, s.road + s.top]
  const gray = '#a9afad'
  const mast = s.kind.includes('mast')
  // A mast stands between the two roads, behind the crash cushion; a gantry on either side of the road.
  const cushion = deck.cushions[0] && couples(deck.cushions[0].line)[1]
  const stand = mast ? [cushion ? clamp((cushion[0] - a[0]) * u[0] + (cushion[1] - a[1]) * u[1], 0, long) : long / 2] : [0, long]
  const beam = mast ? (low + high) / 2 : high - 0.5
  for (const m of stand) {
    const p = at(m, 0)
    w.stone.box(p[0], p[2], u, 0.62, 0.62, s.road - 0.6, s.road + 0.35, '#cdc6b6')
    w.stone.rod([p[0], s.road + 0.3, p[2]], [p[0], beam + 0.45, p[2]], 0.2, 0.15, gray, 10)
  }
  // Two chords and the bracing between them.
  for (const y of [beam - 0.35, beam + 0.35]) w.stone.rod(at(0, y), at(long, y), 0.07, 0.07, gray, 6)
  const bays = Math.round(long / 1.1)
  for (let k = 0; k < bays; k++) w.fine.bar(at((long * k) / bays, beam + (k % 2 ? 0.35 : -0.35)), at((long * (k + 1)) / bays, beam + (k % 2 ? -0.35 : 0.35)), 0.06, gray)
  const panels = mast ? 2 : Math.max(2, Math.round(long / 6.2))
  for (let k = 0; k < panels; k++) {
    const m = mast ? (k ? long - 1.5 : 1.5) : (long * (k + 0.5)) / panels
    const wide = mast ? 2.8 : Math.min(3.8, (long / panels) * 0.72)
    const c = (side: number, y: number, off: number): P => { const p = at(m + (side * wide) / 2, y); return [p[0] + back[0] * off, y, p[2] + back[2] * off] }
    const flat = (inset: number, off: number, way: P, hex: string) => {
      const k2 = 1 - (inset * 2) / wide
      w.stone.face(c(-k2, high - inset, off), c(k2, high - inset, off), c(k2, low + inset, off), c(-k2, low + inset, off), way, hex, 0)
    }
    flat(0, 0.3, back, tones.white)
    flat(0.05, 0.306, back, tones.sign)
    flat(0, 0.24, [-back[0], 0, -back[2]], tones.back)
    for (const y of [low, high]) w.stone.face(c(-1, y, 0.24), c(1, y, 0.24), c(1, y, 0.3), c(-1, y, 0.3), [0, y === low ? -1 : 1, 0], tones.back, 0)
  }
}
/** A crash cushion: a yellow nose with its chevrons, and bays of steel fender behind it. The length, width and height are measured; the bays are how such a thing is made, and the aerial shows four. */
function cushion(w: Work, { line, width, height }: Deck['cushions'][number], about: (x: number, z: number) => number) {
  const [a, b] = couples(line)
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const u: XY = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
  const at = (m: number, side: number, y: number): P => [a[0] + u[0] * m - (u[1] * side * width) / 2, y, a[1] + u[1] * m + (u[0] * side * width) / 2]
  const ground = (m: number) => w.tops.at(a[0] + u[0] * m, a[1] + u[1] * m, about(a[0], a[1])) ?? about(a[0], a[1])
  const front: P = [-u[0], 0, -u[1]]
  const nose = Math.min(0.9, long * 0.24)
  const [g, h] = [ground(0), ground(nose)]
  w.stone.face(at(0, -0.8, g + height), at(0, 0.8, g + height), at(0, 0.8, g + 0.08), at(0, -0.8, g + 0.08), front, tones.yellow, 0)
  w.stone.face(at(0, -0.8, g + height), at(0, 0.8, g + height), at(nose, 1, h + height), at(nose, -1, h + height), upward, tones.yellow, 0)
  for (const side of [-1, 1]) w.stone.face(at(0, side * 0.8, g + height), at(nose, side, h + height), at(nose, side, h + 0.08), at(0, side * 0.8, g + 0.08), [-u[1] * side, 0, u[0] * side], tones.yellow, 0)
  // Black chevrons, pointing up the way one passes it.
  for (const y of [0.2, 0.5]) for (const side of [-1, 1]) {
    const p = (k: number, up: number): P => { const q = at(0, side * k, g + y * height + up); return [q[0] + front[0] * 0.01, q[1], q[2] + front[2] * 0.01] }
    w.stone.face(p(0, 0.24 * height), p(0.72, 0), p(0.72, 0.17 * height), p(0, 0.41 * height), front, tones.black, 0)
  }
  const bays = 4
  for (let k = 0; k < bays; k++) {
    const [m, n] = [nose + ((long - nose) * k) / bays, nose + ((long - nose) * (k + 1)) / bays]
    const [y, z] = [ground(m), ground(n)]
    for (const side of [-1, 1]) {
      const way: P = [-u[1] * side, 0, u[0] * side]
      w.stone.face(at(m, side, y + height * 0.94), at(n - 0.04, side, z + height * 0.94), at(n - 0.04, side, z + 0.16), at(m, side, y + 0.16), way, '#b7bbb8', 0, '#8e938f')
      w.stone.face(at(m, side * 0.9, y + height * 0.94), at(n - 0.04, side * 0.9, z + height * 0.94), at(n - 0.04, side, z + height * 0.94), at(m, side, y + height * 0.94), upward, '#d8d9d3', 0)
      w.stone.face(at(m, side * 0.9, y + height * 0.94), at(n, side * 0.9, z + height * 0.94), at(n, side * 0.9, z + 0.05), at(m, side * 0.9, y + 0.05), [-way[0], 0, -way[2]], '#7a7f7b', 0)
    }
    w.stone.face(at(n - 0.06, -0.9, z + height * 0.9), at(n - 0.06, 0.9, z + height * 0.9), at(n, 0.9, z + height * 0.9), at(n, -0.9, z + height * 0.9), upward, '#cfd1cb', 0)
    w.stone.face(at(m, -0.9, y + 0.06), at(n, -0.9, z + 0.06), at(n, 0.9, z + 0.06), at(m, 0.9, y + 0.06), upward, '#55564f', 0)
  }
}
/** About how high the road of a bridge is at a place, to tell it from another over or under it. */
const levelOf = ({ deck, stations }: Bridge) => (x: number, z: number) => deckAt(deck, x, z, 8) ?? between(stations, onto(stations, x, z).s).y
/** What lies and stands on one bridge, but for its paint. */
function furnishing(w: Work, bridge: Bridge) {
  const { deck, stations } = bridge
  const about = levelOf(bridge)
  for (const c of deck.crossings) crossingMarks(w, c, about)
  for (const j of deck.joints) {
    const [a, b] = couples(j)
    stripe(w, [a, b], 0.07, tones.dark, about, 0.01)
  }
  // The wide joint where the deck begins, which the aerial shows dark from kerb to kerb, and the seam where its pavement changes.
  for (const end of [deck.from, deck.to]) {
    if (deck.surface !== 'concrete' || (bridge.joined && Math.abs(end - (bridge.joined === 'start' ? stations[0].s : stations[stations.length - 1].s)) < 1)) continue
    // Most were read from the aerial with the rest.
    if (bridge.joints.some((s) => Math.abs(s - end) < 4)) continue
    const st = between(stations, end)
    const [a, b] = [placed(st, st.left.kerb + 0.05, 0), placed(st, st.right.kerb - 0.05, 0)]
    stripe(w, [[a[0], a[2]], [b[0], b[2]]], 0.16, lit(tones.dark, 0.8), about, 0.01)
  }
  if (deck.island) {
    const ring = couples(deck.island.ring)
    const mid: XY = [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length]
    const y = ring.map(([x, z]) => (w.tops.at(x, z, about(x, z)) ?? about(x, z)) + 0)
    const high = deck.island.height
    const heart: P = [mid[0], y.reduce((n, v) => n + v, 0) / y.length + high, mid[1]]
    ring.forEach((p, i) => {
      const j = (i + 1) % ring.length,
        q = ring[j]
      const [c, d]: P[] = [[p[0], y[i] + high, p[1]], [q[0], y[j] + high, q[1]]]
      w.stone.facet(c, d, heart, upward, lit(deck.color, 0.93))
      w.stone.face(c, d, [q[0], y[j] - 0.1, q[1]], [p[0], y[i] - 0.1, p[1]], [(p[0] + q[0]) / 2 - mid[0], 0, (p[1] + q[1]) / 2 - mid[1]], lit(deck.color, 1.05), concrete, lit(deck.color, 0.85))
    })
  }
  for (const l of deck.lamps) lamp(w, l, headOf(deck, l))
  for (const s of deck.signs) sign(w, deck, s)
  for (const c of deck.cushions) cushion(w, c, about)
}

// ---------------------------------------------------------------- the footways
const pale = '#c9c2b2'
/** How thick the wall beside one is. */
const footWall = 0.34
/** A walk on its own slab, with a wall and rail along one side. `held`: whether it is carried there, or lies on the ground. */
function footpath(w: Work, f: Footway, held: (p: P, i: number) => boolean) {
  const line = triples(f.line)
  const plan = line.map(([x, , z]): XY => [x, z])
  const at = (i: number, by: number, y: number): P => { const p = aside(plan, i, by); return [p[0], y, p[1]] }
  const half = f.width / 2
  const wall = f.wall && { sign: signOf[f.wall.side], solid: w.far ? 0.62 : 0.52, height: f.wall.height, wide: footWall }
  const use = w.far ? line.map((_, i) => i).filter((i) => i % 4 === 0 || i === line.length - 1 || held(line[i], i) !== held(line[Math.max(0, i - 1)], i - 1)) : line.map((_, i) => i)
  for (let k = 0; k + 1 < use.length; k++) {
    const [i, j] = [use[k], use[k + 1]]
    const [p, q] = [line[i][1], line[j][1]]
    const [dx, dz] = [plan[j][0] - plan[i][0], plan[j][1] - plan[i][1]]
    w.stone.face(at(i, -half, p), at(j, -half, q), at(j, half, q), at(i, half, p), upward, lit(pale, 1.02))
    const up = held(line[i], i) && held(line[j], j)
    const low = (y: number) => (up ? y - 0.32 : buried)
    if (up) w.stone.face(at(i, -half, low(p)), at(j, -half, low(q)), at(j, half, low(q)), at(i, half, low(p)), downward, lit(tones.under, 0.86))
    for (const sign of [-1, 1]) {
      const way: P = [-dz * sign, 0, dx * sign]
      const walled = wall && wall.sign === sign
      const [out, high] = walled ? [half + wall.wide, wall.solid] : [half, 0]
      w.stone.face(at(i, out * sign, p + high), at(j, out * sign, q + high), at(j, out * sign, low(q)), at(i, out * sign, low(p)), way, lit(pale, 1.06), concrete, lit(pale, 0.84))
      if (!walled) continue
      w.stone.face(at(i, half * sign, p + high), at(j, half * sign, q + high), at(j, half * sign, q), at(i, half * sign, p), [-way[0], 0, -way[2]], lit(pale, 1.05), concrete, lit(pale, 0.92))
      w.stone.face(at(i, half * sign, p + high), at(j, half * sign, q + high), at(j, out * sign, q + high), at(i, out * sign, p + high), upward, lit(pale, 1.1))
      if (up) w.stone.face(at(i, half * sign, low(p)), at(j, half * sign, low(q)), at(j, out * sign, low(q)), at(i, out * sign, low(p)), downward, lit(tones.under, 0.86))
    }
  }
  for (const i of [0, line.length - 1]) {
    const n = i ? i - 1 : 1
    const way: P = [plan[i][0] - plan[n][0], 0, plan[i][1] - plan[n][1]]
    const y = line[i][1]
    const low = held(line[i], i) ? y - 0.32 : buried
    w.stone.face(at(i, -half, y), at(i, half, y), at(i, half, low), at(i, -half, low), way, lit(pale, 0.95))
    if (wall) w.stone.face(at(i, half * wall.sign, y + wall.solid), at(i, (half + wall.wide) * wall.sign, y + wall.solid), at(i, (half + wall.wide) * wall.sign, low), at(i, half * wall.sign, low), way, lit(pale, 1))
  }
  if (w.far || !wall) return
  const mid = (half + wall.wide / 2) * wall.sign
  railing(w, line.map((p, i) => at(i, mid, p[1])), { wide: wall.wide, solid: wall.solid, height: wall.height, posts: 2.3 })
}
/** A stair: two flights with their steps between two low walls with a rail on each, and the landing where it turns, on four posts. The rise, the run and the number of steps are measured. */
function stair(w: Work, s: Footway['stairs'][number], ground: number) {
  for (const f of s.flights) {
    const [a, b, c, d] = couples(f.ring)
    const top = (m: XY, y: number): P => [m[0], y, m[1]]
    const side = (p: XY, q: XY, t: number): XY => [mix(p[0], q[0], t), mix(p[1], q[1], t)]
    const down: P = [d[0] + c[0] - a[0] - b[0], 0, d[1] + c[1] - a[1] - b[1]]
    const fall = f.top - f.bottom
    if (w.far) w.stone.face(top(a, f.top), top(b, f.top), top(c, f.bottom), top(d, f.bottom), upward, pale)
    else
      for (let k = 0; k < f.steps; k++) {
        const [t, u] = [k / f.steps, (k + 1) / f.steps]
        const [y, z] = [f.top - (fall * (k + 1)) / (f.steps + 1), f.top - (fall * k) / (f.steps + 1)]
        w.stone.face(top(side(a, d, t), z), top(side(b, c, t), z), top(side(b, c, t), y), top(side(a, d, t), y), down, lit(pale, 0.78))
        w.stone.face(top(side(a, d, t), y), top(side(b, c, t), y), top(side(b, c, u), y), top(side(a, d, u), y), upward, lit(pale, 1.04))
      }
    // The wall on either side follows the steps, and its foot the slope under them.
    const across: P = [b[0] - a[0], 0, b[1] - a[1]]
    const long = Math.hypot(across[0], across[2])
    for (const [p, q, sign] of [[a, d, -1], [b, c, 1]] as [XY, XY, number][]) {
      const off = (m: XY, by: number): XY => [m[0] + (across[0] / long) * by * sign, m[1] + (across[2] / long) * by * sign]
      const [u, v] = [0.5, -0.35]
      const out: P = [across[0] * sign, 0, across[2] * sign]
      for (const [by, way] of [[0.12, out], [-0.1, [-out[0], 0, -out[2]] as P]] as [number, P][]) w.stone.face(top(off(p, by), f.top + u), top(off(q, by), f.bottom + u), top(off(q, by), f.bottom + v), top(off(p, by), f.top + v), way, lit(pale, 1.06), concrete, lit(pale, 0.9))
      w.stone.face(top(off(p, 0.12), f.top + u), top(off(q, 0.12), f.bottom + u), top(off(q, -0.1), f.bottom + u), top(off(p, -0.1), f.top + u), upward, lit(pale, 1.1))
      w.stone.face(top(off(q, 0.12), f.bottom + u), top(off(q, -0.1), f.bottom + u), top(off(q, -0.1), f.bottom + v), top(off(q, 0.12), f.bottom + v), down, pale)
      if (w.far) continue
      const [m, n] = [top(p, f.top), top(q, f.bottom)]
      w.fine.bar([m[0], m[1] + 0.95, m[2]], [n[0], n[1] + 0.95, n[2]], 0.06, tones.metal)
      const posts = Math.max(2, Math.round(Math.hypot(n[0] - m[0], n[2] - m[2]) / 1.5))
      for (let k = 0; k <= posts; k++) {
        const r = blend(m, n, k / posts)
        w.fine.bar([r[0], r[1] + 0.48, r[2]], [r[0], r[1] + 0.95, r[2]], 0.05, tones.metal)
      }
    }
    w.stone.face(top(a, f.top - 0.35), top(b, f.top - 0.35), top(c, f.bottom - 0.35), top(d, f.bottom - 0.35), downward, lit(tones.under, 0.86))
  }
  const landing = triples(s.landing)
  const plan = landing.map(([x, , z]): XY => [x, z])
  const mid: XY = [plan.reduce((n, p) => n + p[0], 0) / plan.length, plan.reduce((n, p) => n + p[1], 0) / plan.length]
  const y = landing[0][1]
  // The side the flights come in on is open: the wall runs round the rest.
  const open = (p: XY, q: XY) => s.flights.some((f) => { const r = couples(f.ring); return [[r[0], r[1]], [r[2], r[3]]].some(([m, n]) => { const c: XY = [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2]; const [dx, dz] = [q[0] - p[0], q[1] - p[1]]; const t = ((c[0] - p[0]) * dx + (c[1] - p[1]) * dz) / (dx * dx + dz * dz || 1); return t > -0.1 && t < 1.1 && Math.hypot(c[0] - p[0] - dx * t, c[1] - p[1] - dz * t) < 0.5 }) })
  plan.forEach((p, i) => {
    const q = plan[(i + 1) % plan.length]
    const way: P = [(p[0] + q[0]) / 2 - mid[0], 0, (p[1] + q[1]) / 2 - mid[1]]
    w.stone.facet([p[0], y, p[1]], [q[0], y, q[1]], [mid[0], y, mid[1]], upward, lit(pale, 1.02))
    w.stone.facet([p[0], y - 0.3, p[1]], [q[0], y - 0.3, q[1]], [mid[0], y - 0.3, mid[1]], downward, lit(tones.under, 0.86))
    const high = open(p, q) ? 0 : 0.5
    w.stone.face([p[0], y + high, p[1]], [q[0], y + high, q[1]], [q[0], y - 0.3, q[1]], [p[0], y - 0.3, p[1]], way, lit(pale, 1.06), concrete, lit(pale, 0.9))
    if (!high) return
    const pull = (m: XY): XY => { const d = Math.hypot(m[0] - mid[0], m[1] - mid[1]) || 1; return [m[0] - ((m[0] - mid[0]) / d) * 0.24, m[1] - ((m[1] - mid[1]) / d) * 0.24] }
    const [r, t] = [pull(p), pull(q)]
    w.stone.face([r[0], y + high, r[1]], [t[0], y + high, t[1]], [t[0], y, t[1]], [r[0], y, r[1]], [-way[0], 0, -way[2]], pale)
    w.stone.face([p[0], y + high, p[1]], [q[0], y + high, q[1]], [t[0], y + high, t[1]], [r[0], y + high, r[1]], upward, lit(pale, 1.1))
    if (w.far) return
    const [m, n]: P[] = [[(p[0] + r[0]) / 2, y, (p[1] + r[1]) / 2], [(q[0] + t[0]) / 2, y, (q[1] + t[1]) / 2]]
    w.fine.bar([m[0], y + 0.95, m[2]], [n[0], y + 0.95, n[2]], 0.06, tones.metal)
    for (const e of [m, n]) w.fine.bar([e[0], y + 0.48, e[2]], [e[0], y + 0.95, e[2]], 0.05, tones.metal)
  })
  for (const p of plan.slice(0, w.far ? 2 : plan.length)) {
    const at: XY = [mix(p[0], mid[0], 0.22), mix(p[1], mid[1], 0.22)]
    w.stone.post(at, at, 0.36, ground - 0.9, y - 0.28, [1, 0], lit(pale, 0.94), lit(pale, 0.8))
  }
}
/** How high the covered walk is inside, from its floor to the underside of its roof, and how thick its roof and floor are. Its roof is measured; the rest is the ordinary make. */
const [storey, lid, floor] = [2.75, 0.34, 0.42]
/** The hospital's covered walk: a roof and a floor with glass between them, on pairs of posts. */
function coveredWalk(w: Work, f: Footway) {
  const line = triples(f.line)
  // The roof is level but for a few centimeters: one height does for all of it.
  const high = middleOf(f.roof ?? [10])
  const [a, b] = [line[0], line[line.length - 1]]
  const long = Math.hypot(b[0] - a[0], b[2] - a[2])
  const u: XY = [(b[0] - a[0]) / long, (b[2] - a[2]) / long]
  const [cx, cz] = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2]
  const half = f.width / 2
  // The roof is a dull brown from the air; the walls under it are taken to be the hospital's cream.
  const cream = '#d8cfbb'
  const under = high - lid - storey
  w.stone.box(cx, cz, u, long + 0.3, f.width + 0.3, high - lid, high, cream, 0, '#a1937f')
  w.stone.box(cx, cz, u, long, f.width, under - floor, under + 0.75, cream, number('stucco'))
  const at = (m: number, side: number, y: number): P => [a[0] + u[0] * m - u[1] * side, y, a[2] + u[1] * m + u[0] * side]
  w.stone.face(at(0, -half, under - floor), at(long, -half, under - floor), at(long, half, under - floor), at(0, half, under - floor), downward, lit(tones.under, 0.86))
  w.stone.face(at(0, -half - 0.15, high - lid), at(long, -half - 0.15, high - lid), at(long, half + 0.15, high - lid), at(0, half + 0.15, high - lid), downward, tones.under)
  for (const side of [-1, 1]) {
    const way: P = [-u[1] * side, 0, u[0] * side]
    w.stone.face(at(0, side * (half - 0.08), high - lid), at(long, side * (half - 0.08), high - lid), at(long, side * (half - 0.08), under + 0.75), at(0, side * (half - 0.08), under + 0.75), way, tones.glass, 0, lit(tones.glass, 0.86))
    if (w.far) continue
    const n = Math.round(long / 2.4)
    for (let k = 0; k <= n; k++) {
      const p = at((long * k) / n, side * (half - 0.06), 0)
      w.stone.box(p[0], p[2], u, 0.1, 0.12, under + 0.7, high - lid, lit(cream, 0.97), 0)
    }
    w.fine.bar(at(0, side * (half - 0.05), under + 2.05), at(long, side * (half - 0.05), under + 2.05), 0.08, lit(cream, 0.97))
  }
  for (const [m, way] of [[0, -1], [long, 1]]) w.stone.face(at(m, -half + 0.08, high - lid), at(m, half - 0.08, high - lid), at(m, half - 0.08, under + 0.7), at(m, -half + 0.08, under + 0.7), [u[0] * way, 0, u[1] * way], lit(tones.glass, 0.9), 0)
  const pairs = Math.max(2, Math.round(long / 11))
  for (let k = 0; k <= pairs; k++) {
    const m = 1.2 + ((long - 2.4) * k) / pairs
    for (const side of [-1, 1]) {
      const p = at(m, side * (half - 0.45), 0)
      w.stone.post([p[0], p[2]], [p[0], p[2]], 0.46, buried, under - floor, u, cream, lit(cream, 0.85), number('stucco'))
    }
    if (!w.far) w.stone.beam(at(m, -half + 0.1, under - floor + 0.02), at(m, half - 0.1, under - floor + 0.02), 0.5, 0.4, lit(cream, 0.9), { top: false, made: number('stucco') })
  }
}
/** The bracket that carries the footbridge from the end of each of the flyover's caps beside it. How it is carried was not seen: the caps run on under it. */
function brackets(w: Work, bridge: Bridge, f: Footway) {
  const line = triples(f.line)
  const plan = line.map(([x, , z]) => ({ x, z }))
  for (const pier of bridge.deck.piers) {
    if (pier.kind !== 'cap') continue
    const st = between(bridge.stations, pier.s)
    for (const side of sides) {
      const e = placed(st, st[side].edge, 0)
      let i = -1
      plan.forEach((p, k) => { if (Math.hypot(p.x - e[0], p.z - e[2]) < 2.6 && (i < 0 || Math.hypot(p.x - e[0], p.z - e[2]) < Math.hypot(plan[i].x - e[0], plan[i].z - e[2]))) i = k })
      if (i < 0) continue
      const y = line[i][1] - 0.3
      const d = st[side].edge - signOf[side] * 0.6
      const cap = chord(st, d) - st.depth
      const [a, b] = [placed(st, d, cap), placed(st, st[side].edge + signOf[side] * (f.width + 0.5), cap)]
      w.stone.beam(a, b, 1, 0.55, lit(pale, 0.95), { foot: lit(pale, 0.82) })
      const p = placed(st, st[side].edge + signOf[side] * (f.width / 2 + 0.3), 0)
      if (y > cap) w.stone.box(p[0], p[2], [st.rx, st.rz], f.width - 0.3, 0.7, cap - 0.05, y, lit(pale, 0.95))
    }
  }
}
function footway(w: Work, f: Footway, bridges: Map<string, Bridge>) {
  if (f.kind === 'covered walk') return coveredWalk(w, f)
  const beside = [...bridges.values()].filter((b) => triples(f.line).some(([x, , z]) => { const p = onto(b.stations, x, z); return p.away < 9 }))
  if (f.kind === 'footbridge') {
    footpath(w, f, () => true)
    for (const b of beside) if (!w.far) brackets(w, b, f)
    for (const s of f.stairs) stair(w, s, Math.min(...s.flights.map((l) => l.bottom)))
    return
  }
  // The bay walk hangs beside the old spans over the water; once it is lower than the seawall's back slope it is a ramp on the ground.
  const line = triples(f.line)
  const half = f.width / 2 + (f.wall ? footWall : 0)
  // It carries on the walk of the bridge, whose own line ends a step away: the two are brought together over its first few meters.
  for (const { stations } of beside)
    for (const side of sides) {
      const end = stations.findLast((st, i) => st[side].walk && st[side].make && !(stations[i + 1]?.[side].walk && Math.abs(stations[i + 1][side].edge - st[side].edge) < 1))
      if (!end) continue
      const to = placed(end, end[side].edge - signOf[side] * half, topOf(end[side]))
      if (Math.hypot(to[0] - line[0][0], to[2] - line[0][2]) > 1.6) continue
      const by = less(to, line[0])
      const near = line.filter((p) => Math.hypot(p[0] - to[0], p[2] - to[2]) > 1)
      const away = near.map((p) => clamp(1 - Math.hypot(p[0] - to[0], p[2] - to[2]) / 9, 0, 1))
      return footpath(w, { ...f, line: [to, ...near.map((p, i): P => [p[0] + by[0] * away[i], p[1] + by[1] * away[i], p[2] + by[2] * away[i]])].flat() }, (p) => p[1] > 2.9)
    }
  footpath(w, f, (p) => p[1] > 2.9)
}

// ---------------------------------------------------------------- the whole
/** Where each lamp's light falls. Only the lamps on the bridges: Bayshore's are its own. */
export function deckLamps(decks: Deck[]): Lamp[] {
  return decks.flatMap((deck) =>
    deck.lamps.map((l): Lamp => {
      const [x, z] = headOf(deck, l)
      const y = deckAt(deck, x, z, 3) ?? l.base
      const reach = 0.72 * l.height
      const row = deck.rows.reduce((m, r) => (Math.hypot(r[1] - x, r[3] - z) < Math.hypot(m[1] - x, m[3] - z) ? r : m))
      const i = deck.rows.indexOf(row)
      const [a, b] = [deck.rows[Math.max(0, i - 2)], deck.rows[Math.min(deck.rows.length - 1, i + 2)]]
      // The pool is level and the road is not: it hangs just so far over the lamp's own place that the road's rise does not swallow half of it.
      const rise = Math.abs(b[2] - a[2]) / (b[0] - a[0] || 1)
      // Over the water it ends at the edge of the deck: there is nothing at its height beyond.
      const off = (x - row[1]) * row[4] + (z - row[3]) * row[5]
      return { id: l.id, form: 'cobra', head: [x, l.base + l.height - 0.16, z], pool: [x, y + 0.06 + rise * reach * 0.55, z], reach, ...(row[12] > 0 && { within: { across: [row[4], row[5]], from: row[6] - off, to: row[9] - off } }) }
    }),
  )
}

/** The bridges. `prepare` makes the close form a piece at a time, and `detail` shows whichever form a view is worth. */
export function bridgeMesh(data: Bridges) {
  const group = new T.Group()
  group.name = 'Bridges'
  // The concrete of a deck is laid the way every other concrete of the atlas is, or a ramp would be of another stone than the boulevard it comes down to.
  const decks = data.decks.map((d) => (d.surface === 'asphalt' ? d : { ...d, color: laidAs('concrete', d.color) }))
  const bridges = survey(decks, data.landing ? groundOf(data.landing.ground) : undefined)
  const matt = surfaced(new T.MeshLambertMaterial({ vertexColors: true }))
  // Bars thinner than a hand are two sheets that cross (Sheet.bar), and are seen from either side.
  const metal = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  const hanging = data.footways.filter((f) => f.kind === 'walk under a bridge')

  const plain: Work = { stone: new Stone(), fine: new Sheet(), far: true, tops: new Tops() }
  for (const bridge of bridges.values()) {
    road(plain, bridge)
    supports(plain, bridges, bridge, hanging)
  }
  meeting(plain, bridges)
  for (const f of data.footways) footway(plain, f, bridges)
  const far = new T.Mesh(plain.stone.geometry(), matt)
  far.name = 'Bridges from afar'
  far.castShadow = far.receiveShadow = true
  far.raycast = () => {}
  far.geometry.computeBoundingSphere()
  group.add(far)

  const close = new T.Group()
  close.name = 'Bridges close to'
  close.visible = false
  group.add(close)
  const patches: T.Object3D[] = []
  // Where each of them lies on the map: most of them stand together on the bay, but the canal bridges are two kilometers from there.
  const places = [...[...bridges.values()].map(({ stations }) => stations.map((st): XY => [st.x, st.z])), ...data.footways.map((f) => triples(f.line).map(([x, , z]): XY => [x, z]))].map((line) => {
    const box = new T.Box2()
    for (const [x, z] of line) box.expandByPoint(new T.Vector2(x, z))
    return box
  })
  const reaches = (centre: T.Vector3, within: number) => places.some((box) => box.distanceToPoint(new T.Vector2(centre.x, centre.z)) < within)
  let triangles = far.geometry.getAttribute('position').count / 3

  // One set of sheets for each cluster of bridges that a close view could hold together.
  const tasks: (() => void)[] = []
  const clusters: { of: (id: string) => boolean; ways: Footway[] }[] = [
    { of: (id) => id.startsWith('bridge-south'), ways: [] },
    { of: (id) => id.startsWith('bridge-north'), ways: data.footways.filter((f) => f.kind !== 'covered walk') },
    { of: (id) => !id.startsWith('bridge-south') && !id.startsWith('bridge-north'), ways: data.footways.filter((f) => f.kind === 'covered walk') },
  ]
  for (const { of, ways } of clusters) {
    const w: Work = { stone: new Stone(), fine: new Sheet(), far: false, tops: new Tops() }
    const own = new Map([...bridges].filter(([id]) => of(id)))
    for (const bridge of own.values()) tasks.push(() => road(w, bridge))
    tasks.push(() => meeting(w, own))
    for (const bridge of own.values()) {
      tasks.push(() => supports(w, own, bridge, hanging))
      tasks.push(() => rails(w, bridge, hanging))
      for (const line of bridge.deck.lines) tasks.push(() => painted(w, line, levelOf(bridge)))
      tasks.push(() => furnishing(w, bridge))
    }
    if (ways.length) tasks.push(() => ways.forEach((f) => footway(w, f, own)))
    for (const [sheet, material, name] of [[w.stone, matt, 'Bridges'], [w.fine, metal, 'Rails of the bridges']] as const)
      tasks.push(() => {
        if (sheet.empty) return
        const mesh = new T.Mesh(sheet.geometry(), material)
        mesh.name = name
        mesh.castShadow = mesh.receiveShadow = true
        triangles += sheet.count / 3
        const pieces = patched(mesh)
        patches.push(pieces)
        close.add(pieces)
      })
  }
  return {
    group,
    patches,
    lamps: deckLamps(data.decks),
    get triangles() {
      return triangles
    },
    /** Whether pieces of the close form are still to be made. */
    get waiting() {
      return tasks.length > 0
    },
    /** Makes the next piece of the close form. True while more wait. */
    prepare() {
      tasks.shift()?.()
      return tasks.length > 0
    },
    /** Whether one of the bridges or footways lies within so many meters of a place. */
    reaches,
    /**
     * Shows the close form where a view is near enough to tell it from the plain one, and once all of it is made. Without
     * a frame the visitor is on foot, `centre` is where the eye is, and what lies along the street there is shown close to.
     * Says whether what is drawn, and so what throws a shadow, is another than before.
     */
    detail(frame: Frame | undefined, centre: T.Vector3) {
      // Out of the picture, with their shadows, they stay as they are: no shadow is worth drawing again for them.
      if (frame && !reaches(centre, Math.hypot(frame.across, frame.deep) + 60)) return false
      const want = !tasks.length && (frame ? (frame.sharp ?? 0) >= near : reaches(centre, afoot))
      if (want) for (const p of patches) (p.userData.thin as (sharp: number) => boolean)(frame?.sharp ?? Infinity)
      if (want === close.visible) return false
      close.visible = want
      far.visible = !want
      return true
    },
    dispose() {
      group.traverse((o) => (o as T.Mesh).geometry?.dispose())
      matt.dispose()
      metal.dispose()
    },
  }
}
