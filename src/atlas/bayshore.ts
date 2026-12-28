// Bayshore Boulevard where the bridges land, today: its ground, its two carriageways and their median, the bay walk and
// the balustrade over the water, and the buildings behind as plain blocks. Where things lie, how high and what color
// they are was read from the 2025 lidar and the County's aerial (data/scene/bridges-2026.json and landing-2026.json).
// The make of a lamp, a bench, a baluster or a signal is the ordinary one of such a thing.
//
// There are two forms. The far one is two meshes, for the view of the whole island. The near one is made a piece at a
// time when the scene asks (`prepare`), and is shown only once all of it is there, so that nothing is ever half built.
import * as T from 'three'
import type { Bayshore, Bridges, Landing, Line3, Paint, Plan, RoadRow } from '../content/bridges'
import { chance, type Frame, type Plant } from './flora'
import { farTone, farTop, isWater } from './far-shore'
import type { Lamp } from './lamps'
import { inView, patched } from './patches'
import { area, aside, clamp, Corners, distinct, fine, number, Sheet, wider, type P, type XY } from './sheet'
import { bayAt, bayBytes, baysOf, surfaced } from './surface'
import { waterLevel } from './water'
import { inward, laidAs } from './yards'
import { finish } from './workshop'

/** From so many pixels to the metre the near form is drawn, and from the second the balusters one by one: under it two of them share a pixel. */
export const [closeFrom, balustersFrom] = [1.1, 5.5]
/** The side of a cell of the drawn ground in metres: near, and for the view of the whole island. */
const [fineCell, coarseCell] = [4, 22]
/** Over how many metres the ground of the landing eases into the plain far land behind it. */
const easing = 50
/** How far what is laid on the ground lies over it, and paint over what it is on, in metres. */
export const laidOver = 0.035
const paintOver = 0.022
/** How deep under the water the seawall goes, and up to where the water has stained it, as on the far shores. */
const [bed, stain] = [-5, waterLevel + 0.38]

const mix = (a: number, b: number, k: number) => a + (b - a) * k
const soft = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const plan = (flat: Plan): XY[] => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]])
const line3 = (flat: Line3): P[] => Array.from({ length: flat.length / 3 }, (_, i) => [flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]])
const part = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
const hexOf = (rgb: number[]) => '#' + rgb.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')
/** One color moved toward another. */
const mixed = (a: string, b: string, k: number) => hexOf([0, 1, 2].map((i) => mix(part(a, i), part(b, i), k)))

// ---------------------------------------------------------------- shapes in plan

/** How far a place lies outside an outline, in metres, less than nothing inside it, and never more than `reach` either way. */
export class Outline {
  private cells = new Map<number, number[]>()
  /** The sides that cross each band of the scene from west to east: whether a place lies inside turns on those alone. */
  private bands = new Map<number, number[]>()
  private low: XY = [Infinity, Infinity]
  private high: XY = [-Infinity, -Infinity]
  constructor(
    readonly ring: XY[],
    readonly reach = 8,
  ) {
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]
      for (const k of [0, 1]) {
        this.low[k] = Math.min(this.low[k], p[k])
        this.high[k] = Math.max(this.high[k], p[k])
      }
      const [x0, x1, z0, z1] = [Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1])].map((v, k) => Math.floor((v + (k % 2 ? reach : -reach)) / reach))
      const note = (to: Map<number, number[]>, key: number) => {
        const held = to.get(key)
        if (held) held.push(i)
        else to.set(key, [i])
      }
      for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) note(this.cells, this.key(a, b))
      for (let b = Math.floor(Math.min(p[1], q[1]) / reach); b <= Math.floor(Math.max(p[1], q[1]) / reach); b++) note(this.bands, b)
    })
  }
  private key = (a: number, b: number) => (a + 4096) * 16384 + b + 4096
  has(x: number, z: number) {
    if (x < this.low[0] || x > this.high[0] || z < this.low[1] || z > this.high[1]) return false
    let inside = false
    for (const i of this.bands.get(Math.floor(z / this.reach)) ?? []) {
      const a = this.ring[i],
        b = this.ring[(i + 1) % this.ring.length]
      if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside
    }
    return inside
  }
  off(x: number, z: number) {
    if (x < this.low[0] - this.reach || x > this.high[0] + this.reach || z < this.low[1] - this.reach || z > this.high[1] + this.reach) return this.reach
    let least = this.reach * this.reach
    for (const i of this.cells.get(this.key(Math.floor(x / this.reach), Math.floor(z / this.reach))) ?? []) {
      const [a, b] = [this.ring[i], this.ring[(i + 1) % this.ring.length]]
      least = Math.min(least, square(a, b, x, z))
    }
    return Math.sqrt(least) * (this.has(x, z) ? -1 : 1)
  }
}
/** The square of how far a place lies from the line between two others. */
function square(a: XY, b: XY, x: number, z: number) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1)
  return (x - a[0] - dx * t) ** 2 + (z - a[1] - dz * t) ** 2
}
/** What is left of a convex piece where `side` is more than nothing, its new corners set between the old ones. */
function trimmed<A extends number[]>(piece: A[], side: (p: A) => number): A[] {
  const out: A[] = []
  const sides = piece.map(side)
  for (let i = 0; i < piece.length; i++) {
    const j = (i + 1) % piece.length
    if (sides[i] > 0) out.push(piece[i])
    if (sides[i] > 0 !== sides[j] > 0) {
      const t = sides[i] / (sides[i] - sides[j])
      out.push(piece[i].map((v, k) => v + (piece[j][k] - v) * t) as A)
    }
  }
  return out
}
/** The part of an outline that lies in a triangle, as triangles. */
function inside(ring: XY[], three: XY[]): XY[][] {
  const way = area(three) > 0 ? 1 : -1
  let left = ring
  for (let i = 0; i < 3 && left.length > 2; i++) {
    const [a, b] = [three[i], three[(i + 1) % 3]]
    left = trimmed(left, (p) => way * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])))
  }
  left = distinct(left)
  if (left.length < 3) return []
  return T.ShapeUtils.triangulateShape(
    left.map(([x, z]) => new T.Vector2(x, z)),
    [],
  )
    .map((t) => t.map((i) => left[i]))
    .filter((t) => Math.abs(area(t)) > 1e-3)
}

/** What two convex pieces have in common. */
function shared(piece: XY[], other: XY[]): XY[] {
  const way = area(other) > 0 ? 1 : -1
  let left = piece
  for (let i = 0; i < other.length && left.length > 2; i++) {
    const [a, b] = [other[i], other[(i + 1) % other.length]]
    left = trimmed(left, (p) => way * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])))
  }
  return left.length > 2 && Math.abs(area(left)) > 1e-4 ? left : []
}

/** What is left of a convex piece once another convex shape is taken out of it, as convex pieces. */
function without(piece: XY[], hole: XY[]): XY[][] {
  const way = area(hole) > 0 ? 1 : -1
  const out: XY[][] = []
  let left = piece
  // Its long sides first: the cuts across, which would leave corners in the middle of other edges, then fall within it.
  const sides = hole.map((a, i) => [a, hole[(i + 1) % hole.length]]).sort(([a, b], [c, d]) => Math.hypot(d[0] - c[0], d[1] - c[1]) - Math.hypot(b[0] - a[0], b[1] - a[1]))
  for (const [a, b] of sides) {
    if (left.length < 3) break
    const side = (p: XY) => way * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]))
    const beyond = trimmed(left, (p) => -side(p))
    if (beyond.length > 2) out.push(beyond)
    left = trimmed(left, side)
  }
  // Nothing of the piece lies in the shape: it stays whole, not cut along lines that only pass by.
  return left.length > 2 && Math.abs(area(left)) > 1e-4 ? out : [piece]
}

/** The stretches of a walk that do not lie on a paved court, whose own brick runs on under the way over it. */
function besides(w: Bayshore['walks'][number], courts: Outline[]) {
  const [inner, outer] = [line3(w.inner), line3(w.outer)]
  const out: { width: number; color: string; inner: P[]; outer: P[] }[] = []
  let open = false
  const between = (line: P[], i: number, t: number) => line[i].map((v, k) => mix(v, line[i + 1][k], t)) as P
  for (let i = 0; i + 1 < inner.length; i++) {
    const steps = Math.max(1, Math.ceil(Math.hypot(inner[i + 1][0] - inner[i][0], inner[i + 1][2] - inner[i][2]) / 0.5))
    const over = Array.from({ length: steps }, (_, k) => {
      const [a, b] = [inner, outer].map((line) => between(line, i, (k + 0.5) / steps))
      return courts.some((court) => court.off((a[0] + b[0]) / 2, (a[2] + b[2]) / 2) < 0)
    })
    for (let k = 0; k < steps; k++) {
      if (over[k]) {
        open = false
        continue
      }
      if (!open) out.push({ width: w.width, color: w.color, inner: [between(inner, i, k / steps)], outer: [between(outer, i, k / steps)] })
      open = true
      if (k + 1 < steps && !over[k + 1]) continue
      const last = out[out.length - 1]
      last.inner.push(between(inner, i, (k + 1) / steps))
      last.outer.push(between(outer, i, (k + 1) / steps))
    }
  }
  return out
}

/** Where a place lies beside a line: on which stretch and how far along it, how far to the right of it, and how far past either end. */
type Found = { i: number; t: number; across: number; past: number; off: number }
/** A line through the scene that can be asked for its place nearest to another. */
class Track {
  readonly s: number[] = [0]
  /** By patch of the scene, the point of the line nearest to its middle: the nearest to any place in the patch is a few points from there. */
  private near = new Map<number, number>()
  constructor(readonly at: P[]) {
    for (let i = 1; i < at.length; i++) this.s.push(this.s[i - 1] + Math.hypot(at[i][0] - at[i - 1][0], at[i][2] - at[i - 1][2]))
  }
  get long() {
    return this.s[this.s.length - 1]
  }
  find(x: number, z: number): Found {
    const { at } = this
    const patch = 12
    const [a, b] = [Math.floor(x / patch), Math.floor(z / patch)]
    const nearest = (x: number, z: number, from: number, to: number) => {
      let near = from,
        least = Infinity
      for (let i = from; i < to; i++) {
        const [dx, dz] = [at[i][0] - x, at[i][2] - z]
        const d = dx * dx + dz * dz
        if (d < least) {
          least = d
          near = i
        }
      }
      return near
    }
    const key = (a + 4096) * 16384 + b + 4096
    let start = this.near.get(key)
    if (start === undefined) this.near.set(key, (start = nearest((a + 0.5) * patch, (b + 0.5) * patch, 0, at.length)))
    // The points lie some two and a half metres apart, and a corner of a patch eight and a half from its middle.
    const near = nearest(x, z, Math.max(0, start - 12), Math.min(at.length, start + 13))
    let best: Found = { i: 0, t: 0, across: 0, past: 0, off: Infinity }
    for (let i = Math.max(0, near - 2); i < Math.min(at.length - 1, near + 2); i++) {
      const [a, b] = [at[i], at[i + 1]]
      const [dx, dz] = [b[0] - a[0], b[2] - a[2]]
      const long = Math.hypot(dx, dz) || 1
      const run = ((x - a[0]) * dx + (z - a[2]) * dz) / long
      const t = clamp(run / long, 0, 1)
      const off = Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t)
      if (off >= best.off) continue
      const past = i === 0 && run < 0 ? -run : i === at.length - 2 && run > long ? run - long : 0
      best = { i, t, off, past, across: ((z - a[2]) * dx - (x - a[0]) * dz) / long }
    }
    return best
  }
  y({ i, t }: Found) {
    return mix(this.at[i][1], this.at[i + 1][1], t)
  }
  /** The place so many metres along it, and the way it runs there. */
  along(s: number): { p: P; way: XY } {
    let i = 1
    while (i < this.at.length - 1 && this.s[i] < s) i++
    const [a, b] = [this.at[i - 1], this.at[i]]
    const long = this.s[i] - this.s[i - 1] || 1
    const t = clamp((s - this.s[i - 1]) / long, 0, 1)
    return { p: [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], way: [(b[0] - a[0]) / long, (b[2] - a[2]) / long] }
  }
}
/** A carriageway: its rows, asked by place. */
class Road extends Track {
  constructor(readonly rows: RoadRow[]) {
    super(rows.map((r) => [r[1], r[2], r[3]]))
  }
  private mixed(k: number, { i, t }: Found) {
    return mix(this.rows[i][k] as number, this.rows[i + 1][k] as number, t)
  }
  edge(side: 'left' | 'right', f: Found) {
    return this.mixed(side === 'left' ? 6 : 7, f)
  }
  /** The height of its gutter, and how far that side is open, 0 to 1. */
  gutter(side: 'left' | 'right', f: Found) {
    return this.mixed(side === 'left' ? 8 : 9, f)
  }
  open(side: 'left' | 'right', f: Found) {
    return this.mixed(side === 'left' ? 10 : 11, f)
  }
  /** The height of its surface at a place on it: its crown, and the fall to either gutter. */
  surface(f: Found) {
    const side = f.across < 0 ? 'left' : 'right'
    return mix(this.y(f), this.gutter(side, f), clamp(f.across / (this.edge(side, f) || 1), 0, 1))
  }
  /** The place on a row so many metres across it. */
  place(i: number, across: number): XY {
    const r = this.rows[i]
    return [r[1] + r[4] * across, r[3] + r[5] * across]
  }
}

// ---------------------------------------------------------------- the ground

/**
 * Where the side of a road was open its edge was taken straight on, and in one place the chevrons of a gore are painted
 * outside of it. Paint lies on pavement: there the road is drawn as wide as what is painted on it, and a hand more.
 */
export function underPaint(rows: RoadRow[], lines: Paint[]): RoadRow[] {
  const road = new Road(rows)
  const wide = rows.map(() => 0)
  for (const l of lines) {
    const points = plan(l.line)
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]]
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))
      for (let k = 0; k <= n; k++) {
        const f = road.find(mix(a[0], b[0], k / n), mix(a[1], b[1], k / n))
        const over = f.across + 0.35 - road.edge('right', f)
        if (f.past || over <= 0 || over > 4 || road.open('right', f) === 0) continue
        for (const row of [f.i, f.i + 1]) wide[row] = Math.max(wide[row], over)
      }
    }
  }
  // From one stroke to the next, and out to nothing within a few metres past the last.
  const eased = wide.map((_, i) => wide.reduce((most, w, j) => (w ? Math.max(most, w * (1 - Math.max(0, Math.abs(rows[i][0] - rows[j][0]) - 4) / 9)) : most), 0))
  return rows.map((r, i) => (eased[i] > 0 && r[11] ? ([...r.slice(0, 7), r[7] + eased[i], ...r.slice(8)] as RoadRow) : r))
}

type Way = { rows: Bridges['decks'][number]['rows']; track: Track }
/** The height of a bridge's road at a place on it: its crown and the fall to its edges, or in a bend the lean from the one to the other. */
function wayOver(rows: Way['rows'], f: Found) {
  const at = (k: number) => mix(rows[f.i][k] as number, rows[f.i + 1][k] as number, f.t)
  return f.across < 0 ? mix(at(2), at(10), clamp(f.across / at(6), 0, 1)) : mix(at(2), at(11), clamp(f.across / at(9), 0, 1))
}
/**
 * The rows of a carriageway with their edges as what meets them wants them. Where no kerb was measured the side is open, and
 * the ground beside it lies level with the gutter. And where the ramp of a bridge comes in, both were measured over the same
 * pavement and lie within a finger of each other: there the edge of the boulevard is drawn a little over the ramp, so that
 * its own line is where the one ends and the other begins.
 */
export function edged(rows: RoadRow[], kerbs: Bayshore['kerbs'], ways: Way[]): RoadRow[] {
  const lines = kerbs.filter((k) => k.height >= 0.03 && k.line.length > 3).map((k) => new Track(line3(k.line)))
  return rows.map((row) => {
    const r = [...row] as RoadRow
    for (const [edge, gutter, open] of [[6, 8, 10], [7, 9, 11]] as const) {
      const [x, z] = [r[1] + r[4] * r[edge], r[3] + r[5] * r[edge]]
      if (!lines.some((l) => { const f = l.find(x, z); return f.off < 0.9 && f.past < 0.6 })) r[open] = 1
      let high = row[gutter]
      for (const share of [1, 0.75, 0.5]) {
        const [px, pz] = [r[1] + r[4] * r[edge] * share, r[3] + r[5] * r[edge] * share]
        const own = mix(row[2], row[gutter], share)
        for (const { rows: deck, track } of ways) {
          const f = track.find(px, pz)
          if (f.past || f.across < mix(deck[f.i][6], deck[f.i + 1][6], f.t) || f.across > mix(deck[f.i][9], deck[f.i + 1][9], f.t)) continue
          const over = wayOver(deck, f)
          if (Math.abs(over - own) < 0.15) high = Math.max(high, row[2] + (over + 0.025 - row[2]) / share)
        }
      }
      r[gutter] = Math.min(high, row[gutter] + 0.12)
    }
    return r
  })
}

/** The usual green of a lawn on the island (yards.ts), which the greens read here are laid over. */
const lawnGreen = '#929b68'
/** Bare ground: sand and shell under a parking lot or a building site. */
const sandy = '#cbbfa2'

/** The boulevard's own surfaces, by place, and the ground round them. */
export function groundOf({ bayshore: bay, landing, decks }: Pick<Bridges, 'bayshore' | 'landing' | 'decks'>) {
  // The ways of the bridges, which this ground keeps under.
  const ways = decks.map((d) => ({ rows: d.rows, wide: Math.max(...d.rows.map((r) => Math.max(-r[6], r[9]))), track: new Track(d.rows.map((r) => [r[1], r[2], r[3]])) }))
  const [north, south] = bay.carriageways.map((c) => new Road(edged(underPaint(c.rows, bay.lines), bay.kerbs, ways)))
  const rim = (road: Road) => road.rows.map((_, i) => road.place(i, road.rows[i][7]))
  const left = (road: Road, i: number) => road.place(i, road.rows[i][6])
  // Both run with the other on their left, so their right edges, one after the other, go once round the road.
  const corridor = new Outline([...rim(north), left(north, north.rows.length - 1), left(south, 0), ...rim(south), left(south, south.rows.length - 1), left(north, 0)])
  const courts = (landing?.paved ?? []).filter((p) => p.surface === 'brick').map((p) => new Outline(plan(p.ring)))
  const walks = bay.walks.flatMap((w) => besides(w, courts)).map((w) => {
    const { inner } = w
    // What was traced as its outer edge is where the shadow of the balustrade begins. The same concrete runs on under the
    // shadow to the foot of the balustrade, which is the width that was measured.
    const outer = w.outer.map((p, i): P => {
      const [dx, dz] = [p[0] - inner[i][0], p[2] - inner[i][2]]
      const k = Math.max(1, w.width / (Math.hypot(dx, dz) || 1))
      return [inner[i][0] + dx * k, p[1], inner[i][2] + dz * k]
    })
    return { track: new Track(outer.map((p, i): P => [(p[0] + inner[i][0]) / 2, p[1], (p[2] + inner[i][2]) / 2])), outline: new Outline([...outer.map((p): XY => [p[0], p[2]]), ...inner.map((p): XY => [p[0], p[2]]).reverse()]), outer, inner, color: w.color }
  })
  /** On which side of its middle line the bay is, seen along a walk. */
  const bayside = walks.map(({ track, outer }) => Math.sign(track.find(outer[1][0], outer[1][2]).across))

  // The heights and tones of the survey, the empty cells filled from those round them.
  const g = landing?.ground
  const count = g ? g.across * g.down : 0
  const heights = new Float32Array(count),
    greens = new Float32Array(count * 3)
  // The edges this ground has in common with the far land, and of those the ones that have land behind them.
  const shared: [XY, XY][] = [],
    inlandEdges: [XY, XY][] = []
  const lands = (landing?.mainland ?? []).map((ring) => new Outline(plan(ring)))
  let away = new Float32Array(0)
  if (g && landing) {
    /** Spreads what is known into the empty cells round it, a ring at a time, as far as the drawn ground can ask. */
    const spread = (known: Uint8Array, of: Float32Array, size: number) => {
      const beside = (i: number) => [i % g.across ? i - 1 : -1, (i + 1) % g.across ? i + 1 : -1, i - g.across, i + g.across].filter((j) => j >= 0 && j < count)
      let edge = Array.from(known.keys()).filter((i) => known[i] === 1)
      for (let ring = 0; edge.length && ring < 60; ring++) {
        const next = [...new Set(edge.flatMap((i) => beside(i).filter((j) => !known[j])))]
        const values = next.map((i) => {
          const from = beside(i).filter((j) => known[j])
          return Array.from({ length: size }, (_, c) => from.reduce((sum, j) => sum + of[j * size + c], 0) / from.length)
        })
        next.forEach((i, k) => {
          known[i] = 1
          values[k].forEach((v, c) => (of[i * size + c] = v))
        })
        edge = next
      }
    }
    const measured = new Uint8Array(count)
    g.y.forEach((y, i) => {
      if (y === null) return
      heights[i] = y
      measured[i] = 1
    })
    spread(measured, heights, 1)
    tones(g, greens, spread)
    // How far each cell lies from the land behind, whose edge it shares: a sweep down and a sweep back.
    for (const ring of landing.region.map(plan))
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length]
        if (isWater(landing, p, q)) return
        shared.push([p, q])
        // In the west the chart draws the shore a step outside of the seawall. The lawn does not fade toward that strip.
        const [mx, mz, long] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.hypot(q[0] - p[0], q[1] - p[1]) || 1]
        const deep = [-20, 20].some((by) => {
          const [x, z] = [mx - ((q[1] - p[1]) / long) * by, mz + ((q[0] - p[0]) / long) * by]
          return lands.some((land) => land.has(x, z))
        })
        if (deep) inlandEdges.push([p, q])
      })
    away = new Float32Array(count).fill(1e6)
    for (const [p, q] of inlandEdges) {
      const n = Math.ceil((Math.hypot(q[0] - p[0], q[1] - p[1]) / g.size) * 2) + 1
      for (let k = 0; k <= n; k++) {
        const [i, j] = [Math.floor((mix(p[0], q[0], k / n) - g.west) / g.size), Math.floor((mix(p[1], q[1], k / n) - g.north) / g.size)]
        if (i >= 0 && j >= 0 && i < g.across && j < g.down) away[j * g.across + i] = 0
      }
    }
    const step = [g.size, g.size * Math.SQRT2]
    for (const back of [false, true])
      for (let k = 0; k < count; k++) {
        const c = back ? count - 1 - k : k
        const [i, j] = [c % g.across, Math.floor(c / g.across)]
        for (const [di, dj] of [[-1, 0], [0, -1], [-1, -1], [1, -1]].map((d) => (back ? d.map((v) => -v) : d))) {
          if (i + di < 0 || i + di >= g.across || j + dj < 0 || j + dj >= g.down) continue
          away[c] = Math.min(away[c], away[(j + dj) * g.across + i + di] + step[di && dj ? 1 : 0])
        }
      }
  }
  /** A figure of the survey between the middles of its cells. */
  const read = (of: Float32Array, x: number, z: number, size = 1, c = 0) => {
    if (!g) return 0
    const u = clamp((x - g.west) / g.size - 0.5, 0, g.across - 1.001),
      v = clamp((z - g.north) / g.size - 0.5, 0, g.down - 1.001)
    const [i, j] = [Math.floor(u), Math.floor(v)]
    const at = (a: number, b: number) => of[((j + b) * g.across + i + a) * size + c]
    return mix(mix(at(0, 0), at(1, 0), u - i), mix(at(0, 1), at(1, 1), u - i), v - j)
  }
  /** How much of what was read is drawn at a place: none where the plain far land begins, all from `easing` metres on. */
  const own = (x: number, z: number) => {
    if (!g) return 0
    let far = read(away, x, z)
    // Near the edge to the last finger, so that the two lands meet at one height.
    if (far < 15) far = Math.sqrt(inlandEdges.reduce((least, [a, b]) => Math.min(least, square(a, b, x, z)), 1e6))
    return soft(far / easing)
  }
  const natural = (x: number, z: number) => mix(farTop, read(heights, x, z), own(x, z))
  // The ways down from the bridges run over this ground too, and bridges.ts draws them.
  /** Which of them pass near each patch of the ground. */
  const waysBy = new Map<number, typeof ways>()
  /**
   * How high the ground may be beside a way or under it: a hand lower than its surface, falling away under it and rising
   * from it, so that between two corners of the ground, wherever they fall, nothing comes up through the road. Under a
   * bridge that stands on piers this is far over the ground, and says nothing.
   */
  function under(x: number, z: number) {
    let most = Infinity
    if (!landing) return most
    const key = (Math.floor(x / 16) + 4096) * 16384 + Math.floor(z / 16) + 4096
    let close = waysBy.get(key)
    if (!close) {
      const [mx, mz] = [(Math.floor(x / 16) + 0.5) * 16, (Math.floor(z / 16) + 0.5) * 16]
      waysBy.set(key, (close = ways.filter(({ track, wide }) => track.find(mx, mz).off < 21 + wide)))
    }
    for (const { rows, track } of close) {
      const f = track.find(x, z)
      if (f.past > 6) continue
      const [a, b] = [rows[f.i], rows[f.i + 1]]
      const at = (k: number) => mix(a[k] as number, b[k] as number, f.t)
      const off = Math.max(at(6) - f.across, f.across - at(9))
      if (off > 9) continue
      // Its own surface, which in a bend leans from the one edge to the other.
      const over = wayOver(rows, f)
      most = Math.min(most, over - 0.15 + f.past * 0.08 + Math.max(-2, off) * 0.05 + Math.max(0, off - 5.5) ** 2 * 0.25)
    }
    return most
  }
  /**
   * How high the ground is at a place. Beside the road it comes up to the top of the kerb, and where a side street or a
   * drive comes in it lies just under the gutter; beside the walk it meets the walk.
   */
  function height(x: number, z: number) {
    let y = natural(x, z)
    const by = corridor.off(x, z)
    if (by < 4) {
      const [n, s] = [north.find(x, z), south.find(x, z)]
      const [road, f] = n.off < s.off ? [north, n] : [south, s]
      const side = f.across < 0 ? 'left' : 'right'
      const open = f.past > 0.3 ? 1 : soft(road.open(side, f) * 1.6)
      y = mix(road.gutter(side, f) + mix(0.135, -laidOver, open), y, soft((by - 0.3) / 3.4))
      // Under the road it falls away, for the corners where the ground can not be cut quite along the edge.
      if (by < 0) y -= Math.min(0.4, -by * 0.3)
    }
    for (const [k, { track, outline }] of walks.entries()) {
      const off = outline.off(x, z)
      if (off > 2) continue
      const f = track.find(x, z)
      y = mix(track.y(f) - 0.02, y, soft((off - 0.15) / (f.across * bayside[k] > 0 ? 3 : 1.6)))
    }
    return Math.min(y, under(x, z))
  }
  /** How far the ground runs in under the edge of the road there: a hand, and where there is a kerb only up to the middle of its top. */
  const reach = (x: number, z: number) => {
    const [n, s] = [north.find(x, z), south.find(x, z)]
    const [road, f] = n.off < s.off ? [north, n] : [south, s]
    return f.past > 0.3 || road.open(f.across < 0 ? 'left' : 'right', f) > 0.6 ? 0.1 : -0.08
  }
  /** The color of the grass there. */
  const tone = (x: number, z: number) => {
    const k = own(x, z)
    return [0, 1, 2].map((c) => mix(part(farTone.land, c), g ? read(greens, x, z, 3, c) : part(farTone.land, c), k))
  }
  const ends = [north, south].flatMap((road) => [0, road.rows.length - 1].map((i) => road.place(i, 0)))
  /** Whether a place lies just past an end of either carriageway, in the joint between the road and the pavement it runs on into. */
  const runsOn = (x: number, z: number, reach = 1.2) => {
    if (!ends.some((p) => Math.hypot(p[0] - x, p[1] - z) < 30)) return false
    // Not on the bay's side of it, where the lawn runs on too.
    const n = north.find(x, z)
    if (n.across > north.edge('right', n)) return false
    return [north, south].some((road) => {
      const f = road.find(x, z)
      return f.past > 0 && f.past < reach && f.across > road.edge('left', f) - 5 && f.across < road.edge('right', f)
    })
  }
  /** Whether a place lies between the walk and the water, on the concrete of the wall and its ledge. */
  const seaward = (x: number, z: number) =>
    walks.some(({ track, outline }, k) => {
      if (outline.off(x, z) > 7.9) return false
      const f = track.find(x, z)
      return f.off < 9 && f.past < 1 && f.across * bayside[k] > 0
    })
  /** The surface of the boulevard at a place, for what is painted on it or stands on its median; nothing off it. */
  function road(x: number, z: number) {
    const [n, s] = [north.find(x, z), south.find(x, z)]
    if (n.past < 3 && n.across >= north.edge('left', n) && n.across <= north.edge('right', n) + 0.4) return north.surface(n)
    if (s.past < 3 && s.across >= south.edge('left', s) && s.across <= south.edge('right', s) + 0.4) return south.surface(s)
    // Between the two, where the median stands.
    const [a, b] = [north.edge('left', n) - n.across, south.edge('left', s) - s.across]
    if (a < 0 || b < 0 || a > 14 || b > 14) return undefined
    return mix(north.gutter('left', n), south.gutter('left', s), a / (a + b || 1))
  }
  return { north, south, corridor, walks, shared, height, reach, natural, tone, own, seaward, runsOn, road, landing, ways }
}
type Ground = ReturnType<typeof groundOf>
/** The streets and yards of the landing. What is smaller than a parked car is a remainder from where the road was cut out of them. */
const pavedOf = (landing: Landing | null, least = 12) => (landing?.paved ?? []).filter((p) => Math.abs(area(plan(p.ring))) > least)

/** The greens the aerial shows, cell by cell, as the island's lawns take them (yards.ts, lawnTones): how each differs from the usual, laid over the map's own green. */
function tones(g: Landing['ground'], into: Float32Array, spread: (known: Uint8Array, of: Float32Array, size: number) => void) {
  const count = g.across * g.down
  const known = new Uint8Array(count),
    bare = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    if (g.tones[i * 3] === '.') continue
    known[i] = 1
    for (let c = 0; c < 3; c++) into[i * 3 + c] = (g.tones.charCodeAt(i * 3 + c) - 48) * 4
    // What is as red as it is green is no lawn: it is earth, sand or an old pavement.
    if (into[i * 3] > into[i * 3 + 1] * 1.03) bare[i] = 1
  }
  const usual = [0, 1, 2].map((c) => {
    let [sum, n] = [0, 0]
    for (let i = 0; i < count; i++) if (known[i] && !bare[i]) [sum, n] = [sum + into[i * 3 + c], n + 1]
    return n ? sum / n : 1
  })
  for (let i = 0; i < count; i++) {
    if (!known[i]) continue
    const seen = [0, 1, 2].map((c) => into[i * 3 + c])
    const mean = (seen[0] / usual[0] + seen[1] / usual[1] + seen[2] / usual[2]) / 3
    const light = Math.pow(mean, 0.55)
    const base = bare[i] ? mixed(lawnGreen, sandy, clamp((seen[0] / seen[1] - 1.03) * 9, 0.25, 0.9)) : lawnGreen
    for (let c = 0; c < 3; c++) into[i * 3 + c] = clamp(part(base, c) * clamp(light * (bare[i] ? 1 : Math.pow(seen[c] / usual[c] / mean, 0.9)), 0.66, 1.28), 0, 255)
  }
  spread(known, into, 3)
}

/** The lawns: corners with a normal, a color and what they are made of, for ground that rolls and whose color runs. */
class Lawn extends Corners {
  private stuff = new Uint8Array(256)
  constructor() {
    super(true)
  }
  protected grow() {
    super.grow()
    this.stuff = wider(this.stuff)
  }
  private c = new T.Color()
  add([x, y, z]: P, normal: P, rgb: number[], made: number) {
    this.c.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, T.SRGBColorSpace)
    const at = this.next(x, y, z, this.c)
    this.normals.set(normal, at)
    this.stuff[at / 3] = made
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', this.held(this.places, 3))
    g.setAttribute('normal', this.held(this.normals, 3))
    g.setAttribute('color', this.held(this.shades, 3))
    g.setAttribute('stuff', this.held(this.stuff, 1))
    return g
  }
}

/** The ground as triangles in cells, for what is laid on it to be cut to them: the one then lies a finger over the other everywhere. */
class Relief {
  private cells = new Map<number, P[][]>()
  constructor(readonly cell: number) {}
  private key = (i: number, j: number) => (i + 4096) * 16384 + j + 4096
  add(i: number, j: number, three: P[]) {
    const held = this.cells.get(this.key(i, j))
    if (held) held.push(three)
    else this.cells.set(this.key(i, j), [three])
  }
  /** What of an outline lies on the ground, as triangles `over` metres above it. */
  drape(ring: XY[], holes: XY[][], over: number, put: (a: P, b: P, c: P) => void) {
    const shape = new Outline(ring, this.cell * 1.5)
    // The piece as triangles, each with its bounds: two triangles cut each other cleanly, where a long thin piece cut by one
    // could come apart into two that a sliver joins.
    const round = [ring, ...holes].map(distinct).filter((r) => r.length > 2)
    const corners = round.flat()
    const [body, ...rest] = round.map((r) => r.map(([x, z]) => new T.Vector2(x, z)))
    const parts = T.ShapeUtils.triangulateShape(body, rest).map((t) => {
      const three = t.map((i) => corners[i])
      return { three, x0: Math.min(...three.map((p) => p[0])), x1: Math.max(...three.map((p) => p[0])), z0: Math.min(...three.map((p) => p[1])), z1: Math.max(...three.map((p) => p[1])) }
    })
    const [xs, zs] = [0, 1].map((k) => ring.map((p) => p[k]))
    for (let i = Math.floor(Math.min(...xs) / this.cell); i <= Math.floor(Math.max(...xs) / this.cell); i++)
      for (let j = Math.floor(Math.min(...zs) / this.cell); j <= Math.floor(Math.max(...zs) / this.cell); j++)
        for (const three of this.cells.get(this.key(i, j)) ?? []) {
          const [x, z] = [0, 2].map((k) => (three[0][k] + three[1][k] + three[2][k]) / 3)
          const reach = Math.max(...three.map((p) => Math.hypot(p[0] - x, p[2] - z)))
          const off = shape.off(x, z)
          if (off > reach) continue
          const flat = three.map((p): XY => [p[0], p[2]])
          const whole = off < -reach && !holes.length
          const cut = whole ? [flat] : parts.flatMap((p) => (p.x1 < x - reach || p.x0 > x + reach || p.z1 < z - reach || p.z0 > z + reach ? [] : [shared(flat, p.three)])).filter((piece) => piece.length > 2)
          // Cut by the seams within the outline alone it is still the whole triangle.
          const all = cut.length > 1 && cut.reduce((sum, piece) => sum + Math.abs(area(piece)), 0) > 0.999 * Math.abs(area(flat))
          for (const piece of all ? [flat] : cut) {
            const on = piece.map((p): P => [p[0], over + level(three, p[0], p[1]), p[1]])
            for (let k = 1; k + 1 < on.length; k++) put(on[0], on[k], on[k + 1])
          }
        }
  }
  /** The height of the drawn ground at a place, or nothing where none is drawn. */
  at(x: number, z: number) {
    for (const three of this.cells.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell))) ?? []) {
      const signs = three.map((a, i) => (three[(i + 1) % 3][0] - a[0]) * (z - a[2]) - (three[(i + 1) % 3][2] - a[2]) * (x - a[0]))
      if (signs.every((s) => s >= -1e-6) || signs.every((s) => s <= 1e-6)) return level(three, x, z)
    }
    return undefined
  }
}
/** The height of a triangle's plane at a place. */
function level([a, b, c]: P[], x: number, z: number) {
  const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
  if (Math.abs(d) < 1e-9) return Math.min(a[1], b[1], c[1])
  const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d,
    v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d
  return a[1] * u + b[1] * v + c[1] * (1 - u - v)
}

/** A strip between two lines as pieces, each as long as both lines are straight within a few fingers. */
function strips(outer: XY[], inner: XY[], loose: number): XY[][] {
  const out: XY[][] = []
  const straight = (line: XY[], i: number, j: number) => line.slice(i + 1, j).every(([x, z]) => square(line[i], line[j], x, z) < loose * loose)
  for (let i = 0; i + 1 < outer.length; ) {
    let j = i + 1
    while (j + 1 < outer.length && straight(outer, i, j + 1) && straight(inner, i, j + 1)) j++
    out.push([outer[i], outer[j], inner[j], inner[i]])
    i = j
  }
  return out
}
/**
 * Lays the ground of the landing, a column of cells at a time. The road and the walk have heights of their own, and the
 * ground ends a hand's breadth under the edge of each. `holes` are pieces cut out of it exactly, for what is narrower
 * than a cell; the road is cut by its outline where cells are small (`round`), which leaves far fewer pieces.
 */
function* lay(ground: Ground, cell: number, lawn: Lawn, holes: XY[][], round: boolean): Generator<undefined, Relief> {
  const relief = new Relief(cell)
  const { landing, corridor } = ground
  if (!landing) return relief
  // Which holes each cell has to do with.
  const gaps = new Map<string, XY[][]>()
  for (const hole of holes) {
    const [x0, x1, z0, z1] = [0, 0, 1, 1].map((k, i) => Math.floor((i % 2 ? Math.max : Math.min)(...hole.map((p) => p[k])) / cell))
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) gaps.set(i + ',' + j, [...(gaps.get(i + ',' + j) ?? []), hole])
  }
  const grass = number('grass'),
    stone = number('concrete')
  const normalAt = new Map<string, P>()
  const normal = (x: number, z: number): P => {
    const key = x.toFixed(2) + ',' + z.toFixed(2)
    let n = normalAt.get(key)
    if (!n) {
      const [dx, dz] = [ground.natural(x + 3, z) - ground.natural(x - 3, z), ground.natural(x, z + 3) - ground.natural(x, z - 3)].map((v) => v / 6)
      const l = Math.hypot(dx, 1, dz)
      normalAt.set(key, (n = [-dx / l, 1 / l, -dz / l]))
    }
    return n
  }
  const heights = new Map<string, number>()
  const height = (x: number, z: number) => {
    const key = x.toFixed(3) + ',' + z.toFixed(3)
    let y = heights.get(key)
    if (y === undefined) heights.set(key, (y = ground.height(x, z)))
    return y
  }
  for (const ring of landing.region.map(plan)) {
    const shape = new Outline(ring, cell * 1.5)
    const [xs, zs] = [0, 1].map((k) => ring.map((p) => p[k]))
    for (let i = Math.floor(Math.min(...xs) / cell); i <= Math.floor(Math.max(...xs) / cell); i++) {
      for (let j = Math.floor(Math.min(...zs) / cell); j <= Math.floor(Math.max(...zs) / cell); j++) {
        const [x0, z0, x1, z1] = [i * cell, j * cell, (i + 1) * cell, (j + 1) * cell]
        for (const three of [[[x0, z0], [x0, z1], [x1, z1]], [[x0, z0], [x1, z1], [x1, z0]]] as XY[][]) {
          const [x, z] = [0, 1].map((k) => (three[0][k] + three[1][k] + three[2][k]) / 3)
          const reach = cell * 0.75
          const off = shape.off(x, z)
          if (off > reach) continue
          // Where the outline comes through a cell twice, what is cut out of it can hold a piece across the gap, over the water.
          let pieces = off < -reach ? [three] : inside(ring, three).filter((t) => shape.off((t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3) < 0.05)
          if (round && corridor.off(x, z) < cell) pieces = pieces.map((piece) => trimmed(piece, (p) => corridor.off(p[0], p[1]) + ground.reach(p[0], p[1]))).filter((piece) => piece.length > 2)
          const whole = pieces
          for (const hole of gaps.get(i + ',' + j) ?? []) pieces = pieces.flatMap((piece) => without(piece, hole))
          // Where a hole was cut the pieces no longer meet corner to corner, and the water would shine through the cracks: the
          // same ground lies once more a little under them.
          if (round && pieces.length !== whole.length)
            for (let piece of whole) {
              if (area(piece) > 0) piece = [...piece].reverse()
              const low = piece.map(([px, pz]): P => [px, height(px, pz) - 0.3, pz])
              for (let k = 1; k + 1 < low.length; k++) for (const p of [low[0], low[k], low[k + 1]]) lawn.add(p, normal(p[0], p[2]), ground.tone(p[0], p[2]), grass)
            }
          for (let piece of pieces) {
            if (piece.length < 3) continue
            if (area(piece) > 0) piece = [...piece].reverse()
            const on = piece.map(([px, pz]): P => [px, height(px, pz), pz])
            const [mx, mz] = [0, 2].map((k) => on.reduce((sum, p) => sum + p[k], 0) / on.length)
            const laid = ground.seaward(mx, mz) ? ledgeTone : ground.runsOn(mx, mz) && piece.every(([px, pz]) => ground.runsOn(px, pz, 2.5) || corridor.off(px, pz) < 0.3) ? endTone : undefined
            for (let k = 1; k + 1 < on.length; k++) {
              const t = [on[0], on[k], on[k + 1]]
              if (Math.abs(area(t.map((p): XY => [p[0], p[2]]))) < 1e-3) continue
              relief.add(i, j, t)
              for (const p of t) lawn.add(p, normal(p[0], p[2]), laid ?? ground.tone(p[0], p[2]), laid ? stone : grass)
            }
          }
        }
      }
      yield
    }
  }
  return relief
}
/** The road where it runs on past its last station. */
const endTone = [0, 1, 2].map((c) => part(laidAs('concrete', '#d9cfbe'), c))
/**
 * A street or a yard on the ground. Where the ground goes over into the color of the far land a yard does too, and what is as large as
 * a street into that of the far streets, which run on from it (far-city.ts).
 */
function lies(on: Lawn, relief: Relief, ground: Ground, p: Landing['paved'][number], over: number) {
  const hex = laidAs(p.surface, p.color)
  const made = number(p.surface === 'brick' ? 'paver' : p.surface)
  const [laid, beyond] = [hex, Math.abs(area(plan(p.ring))) > 600 ? farTone.road : farTone.land].map((from) => [0, 1, 2].map((c) => part(from, c)))
  const up: P = [0, 1, 0]
  relief.drape(plan(p.ring), (p.holes ?? []).map(plan), over, (a, b, c) => {
    const turn = area([[a[0], a[2]], [b[0], b[2]], [c[0], c[2]]]) > 0
    for (const q of [a, turn ? c : b, turn ? b : c]) {
      const own = ground.own(q[0], q[2])
      on.add(q, up, laid.map((v, k) => mix(beyond[k], v, own)), made)
    }
  })
}
/** A strip under the seam between this ground and the far land, which have corners at other places along it: without it the water shines through in specks. */
function seam(s: Sheet, ground: Ground) {
  for (const [a, b] of ground.shared) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (long < 0.05) continue
    const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    const at = (p: XY, along: number, by: number): P => [p[0] + ux * along - uz * by, farTop - 0.06, p[1] + uz * along + ux * by]
    s.quad(at(a, -0.6, -0.6), at(b, 0.6, -0.6), at(b, 0.6, 0.6), at(a, -0.6, 0.6), farTone.land)
  }
}
/** The concrete between the walk and the water, gray and stained by salt. */
const ledgeTone = [0, 1, 2].map((c) => part('#cbc5b3', c))

// ---------------------------------------------------------------- the road and what is on it

/**
 * The concrete of the road, read along the middles of its lanes on the aerial at every hundred metres, first of the
 * carriageway toward downtown and then of the one that comes back: pale and warm in the west, grayer past the bridges.
 */
const concrete = [
  ['#ddd4c4', '#dcd2c0', '#dbd3c3', '#d7cfc0', '#c5beaf', '#c0b9a9', '#b9b3a3', '#bdb7a6', '#bcb5a2', '#c4bdab', '#cfc8b6'],
  ['#c2bba9', '#beb8a5', '#beb7a4', '#b9b3a2', '#bbb5a3', '#bcb5a5', '#c6bfae', '#cac2b1', '#d7cebd', '#d9cfbc', '#e0d7c5'],
]
const roadTone = (which: 0 | 1, s: number) => {
  const tones = concrete[which]
  const u = clamp(s / 100 - 0.5, 0, tones.length - 1.001)
  return mixed(tones[Math.floor(u)], tones[Math.floor(u) + 1], u % 1)
}
/** The length of a slab of the road, and how wide one is: the joints lie about so far apart on the aerial, and one runs along each lane line. */
const slab = { long: 4.6, wide: 3.35 }
const white = '#f1eee4'
const kerbTone = laidAs('concrete', '#cfc8b7')

/**
 * The kerbs, a length at a time: a face to the gutter (`a` to `b`) and a top a hand wide (to `c` and `d`). The ground or the
 * median comes up behind each. Where a kerb was measured a little way off the edge of its road, `gutter` is the line on that
 * edge from which the gutter is paved up to it.
 */
function kerbsOf({ north, south }: Pick<Ground, 'north' | 'south'>, bay: Bayshore) {
  return bay.kerbs.flatMap((kerb) => {
    if (kerb.height < 0.03) return []
    const line = line3(kerb.line)
    const flat = line.map((p): XY => [p[0], p[2]])
    const middle = flat[flat.length >> 1]
    const [n, o] = [north.find(...middle), south.find(...middle)]
    const own = Math.abs(n.across - north.edge(kerb.side, n)) < Math.abs(o.across - south.edge(kerb.side, o)) ? north : south
    // Away from its own road, which is on the one side of it or the other.
    const f = own.find(...flat[0]),
      g = own.find(...flat[flat.length - 1])
    const along = f.i + f.t < g.i + g.t ? 1 : -1
    const out = (kerb.side === 'right' ? 0.16 : -0.16) * along
    const gaps = flat.map((p) => {
      const f = own.find(...p)
      return Math.abs(f.across - own.edge(kerb.side, f))
    })
    return line.slice(1).map((b, i) => {
      const far = Math.max(gaps[i], gaps[i + 1])
      const back = -Math.sign(out) * (far + 0.12)
      return {
        a: line[i],
        b,
        c: aside(flat, i, out),
        d: aside(flat, i + 1, out),
        height: kerb.height,
        own,
        gutter: far > 0.04 && far < 0.8 ? ([aside(flat, i, back), aside(flat, i + 1, back)] as [XY, XY]) : undefined,
      }
    })
  })
}
/** The road's surface, the ground under its median, and its kerbs. */
function road(s: Sheet, ground: Ground, bay: Bayshore, fineForm: boolean) {
  const { north, south } = ground
  const made = number('concrete')
  const step = fineForm ? 1 : 4
  const rowsOf = (r: Road) => r.rows.map((_, i) => i).filter((i) => i % step === 0 || i === r.rows.length - 1)
  for (const [which, r] of [north, south].entries()) {
    const at = rowsOf(r)
    for (let k = 0; k + 1 < at.length; k++) {
      const [a, b] = [r.rows[at[k]], r.rows[at[k + 1]]]
      const hex = laidAs('concrete', roadTone(which as 0 | 1, (a[0] + b[0]) / 2))
      if (fineForm) {
        const way: XY = [a[5], -a[4]]
        const back = a[0] % slab.long
        s.slabs = { x: a[1] + a[4] * 0.55 - way[0] * back, z: a[3] + a[5] * 0.55 - way[1] * back, way, ...slab }
      }
      const place = (row: RoadRow, d: number, y: number): P => [row[1] + row[4] * d, y, row[3] + row[5] * d]
      // It runs a hand's breadth under the kerbs, which were measured apart from it and do not lie on its edge to the centimeter.
      const by = 0.1
      if (fineForm)
        for (const [d0, y0, d1, y1, e0, w0, e1, w1] of [[a[6] - by, a[8], 0, a[2], b[6] - by, b[8], 0, b[2]], [0, a[2], a[7] + by, a[9], 0, b[2], b[7] + by, b[9]]]) s.quad(place(a, d0, y0), place(a, d1, y1), place(b, e1, w1), place(b, e0, w0), hex, made)
      else s.quad(place(a, a[6], a[8]), place(a, a[7], a[9]), place(b, b[7], b[9]), place(b, b[6], b[8]), hex, made)
    }
    s.slabs = undefined
  }
  // What lies between the two: paved where the median is broken, and under it elsewhere. It runs a step under the edge of
  // either, which rises from its gutter, so that no gap shows where the one bends and the other does not.
  const under = 0.4
  const at = rowsOf(north)
  const over = at.map((i) => {
    const a = north.place(i, north.rows[i][6]),
      a1 = north.place(i, north.rows[i][6] + under)
    const f = south.find(a[0], a[1])
    const [p, q] = [south.rows[f.i], south.rows[f.i + 1]]
    const d = south.edge('left', f) + under
    return { a: [a1[0], north.rows[i][8] - 0.01, a1[1]] as P, b: [mix(p[1] + p[4] * d, q[1] + q[4] * d, f.t), south.gutter('left', f) - 0.01, mix(p[3] + p[5] * d, q[3] + q[5] * d, f.t)] as P }
  })
  for (let k = 0; k + 1 < over.length; k++) {
    const [p, q] = [over[k], over[k + 1]]
    const hex = laidAs('concrete', roadTone(0, north.rows[at[k]][0]))
    // Where the one runs on past the end of the other, all of it goes to that end.
    if (Math.hypot(p.b[0] - q.b[0], p.b[2] - q.b[2]) < 0.01) s.tri(p.b, p.a, q.a, hex, made)
    else s.quad(p.b, p.a, q.a, q.b, hex, made)
  }
  // The two do not end on one line across: the corner that leaves at either end is paved too.
  for (const [k, end] of [[0, south.rows.length - 1], [over.length - 1, 0]]) {
    const [n, o] = [north.place(at[k], north.rows[at[k]][6]), south.place(end, south.rows[end][6])]
    const corner: P = [o[0], south.rows[end][8] - 0.01, o[1]]
    const hex = laidAs('concrete', roadTone(0, north.rows[at[k]][0]))
    // Along the edge of the other from where the strip ends, which bends on the way.
    const from = south.find(over[k].b[0], over[k].b[2]).i + (end ? 1 : 0)
    const edge = [over[k].b]
    for (let j = from; end ? j <= end : j >= end; j += end ? 1 : -1) {
      const [x, z] = south.place(j, south.rows[j][6] + under)
      edge.push([x, south.rows[j][8] - 0.01, z])
    }
    for (const [j, p] of edge.entries()) if (j) s.tri(over[k].a, edge[j - 1], p, hex, made)
    s.tri(over[k].a, edge[edge.length - 1], corner, hex, made)
    s.tri(over[k].a, corner, [n[0], north.rows[at[k]][8] - 0.01, n[1]], hex, made)
    // And a strip under that whole end, over which the ground was cut round its corners.
    const [q, t] = [north.rows[at[k]], south.rows[end]]
    band(s, [[...north.place(at[k], q[7]), q[9]], [...n, q[8]], [...o, t[8]], [...south.place(end, t[7]), t[9]]].map(([x, z, y]): P => [x, y - 0.02, z]), 3, hex, made)
  }
  if (!fineForm) return
  for (const k of kerbsOf(ground, bay)) {
    const { a, b, c, d } = k
    const [ya, yb] = [a[1] + k.height, b[1] + k.height]
    if (k.gutter) s.quad([k.gutter[0][0], a[1] - 0.012, k.gutter[0][1]], [a[0], a[1] - 0.012, a[2]], [b[0], b[1] - 0.012, b[2]], [k.gutter[1][0], b[1] - 0.012, k.gutter[1][1]], laidAs('concrete', roadTone(k.own === north ? 0 : 1, 0)), made)
    s.quad([a[0], a[1] - 0.05, a[2]], [b[0], b[1] - 0.05, b[2]], [b[0], yb, b[2]], [a[0], ya, a[2]], mixed(kerbTone, '#8d8778', 0.35), made)
    s.quad([a[0], ya, a[2]], [b[0], yb, b[2]], [d[0], yb, d[1]], [c[0], ya, c[1]], kerbTone, made)
  }
  // Where the median is a hand wide there is only a low bar of concrete.
  for (const bar of bay.narrow) {
    const line = line3(bar.line)
    const high = Math.max(0.05, bar.height)
    band(s, line.map((p): P => [p[0], p[1] + high, p[2]]), bar.width, kerbTone, made)
    for (const by of [-bar.width / 2, bar.width / 2]) {
      const flat = line.map((p): XY => [p[0], p[2]])
      for (let i = 0; i + 1 < line.length; i++) {
        const [a, b] = [aside(flat, i, by), aside(flat, i + 1, by)]
        s.quad([a[0], line[i][1] - 0.05, a[1]], [b[0], line[i + 1][1] - 0.05, b[1]], [b[0], line[i + 1][1] + high, b[1]], [a[0], line[i][1] + high, a[1]], '#a29d91', made)
      }
    }
  }
}
/** A band along a line that rises and falls, its bends mitred. */
function band(s: Sheet, line: P[], wide: number, hex: string, made = 0, by = 0) {
  const flat = line.map((p): XY => [p[0], p[2]])
  const sides = flat.map((_, i) => [aside(flat, i, by - wide / 2), aside(flat, i, by + wide / 2)])
  for (let i = 0; i + 1 < line.length; i++) {
    const [[a, b], [c, d]] = [sides[i], sides[i + 1]]
    const [y0, y1] = [line[i][1], line[i + 1][1]]
    for (const three of [[[a[0], y0, a[1]], [b[0], y0, b[1]], [d[0], y1, d[1]]], [[a[0], y0, a[1]], [d[0], y1, d[1]], [c[0], y1, c[1]]]] as P[][]) {
      const turn = area(three.map((p): XY => [p[0], p[2]]))
      if (Math.abs(turn) < 1e-5) continue
      s.tri(three[0], three[turn > 0 ? 2 : 1], three[turn > 0 ? 1 : 2], hex, made)
    }
  }
}
/** A level shape whose corners each have a height, facing up. */
function sheetOver(s: Sheet, ring: XY[], y: (x: number, z: number) => number, hex: string, made = 0) {
  const on = ring.map(([x, z]): P => [x, y(x, z), z])
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(
    ring.map(([x, z]) => new T.Vector2(x, z)),
    [],
  )) {
    const turn = area([ring[i], ring[j], ring[k]])
    if (Math.abs(turn) < 1e-4) continue
    s.tri(on[i], on[turn > 0 ? k : j], on[turn > 0 ? j : k], hex, made)
  }
}

/** The median: grass, a path or concrete, raised over the road on either side, and what is planted on it as beds. */
function median(s: Sheet, ground: Ground, bay: Bayshore) {
  const base = (x: number, z: number) => ground.road(x, z) ?? ground.natural(x, z)
  for (const m of [...bay.median, ...bay.islands]) {
    // A bed of a square metre or two is a remainder from where the road was cut out of it.
    if (Math.abs(area(plan(m.ring))) < 3) continue
    const planted = m.kind === 'planted'
    const top = m.kind === 'painted' ? 0.012 : m.height - (planted ? 0.012 : 0)
    // The two islands at the side streets stand beside the road, on the ground.
    const high = (x: number, z: number) => Math.max(base(x, z), ground.corridor.off(x, z) > 0.5 ? ground.height(x, z) + laidOver : -9) + top
    const ring = plan(m.ring)
    sheetOver(s, ring, high, planted ? medianGreen : laidAs('concrete', m.kind === 'painted' ? '#c9c1ae' : m.kind === 'path' ? '#d5cbb7' : '#cbc3b1'), number(planted ? 'grass' : 'concrete'))
    if (m.kind === 'painted') continue
    // Its sides, which show where no kerb was measured.
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]
      const [y0, y1] = [high(p[0], p[1]), high(q[0], q[1])]
      s.quad([p[0], y0 - top - 0.05, p[1]], [q[0], y1 - top - 0.05, q[1]], [q[0], y1, q[1]], [p[0], y0, p[1]], '#bfb8a6', number('concrete'))
    })
  }
}
/** The grass of the median, which is watered: greener than the lawns. */
const medianGreen = '#87965c'

/** Paint, a stroke at a time, where the road is. */
function paint(s: Sheet, ground: Ground, relief: Relief, bay: Bayshore) {
  const on = (x: number, z: number) => (ground.road(x, z) ?? (relief.at(x, z) ?? ground.height(x, z)) + laidOver + 0.015) + paintOver
  // A long stroke bends with what it lies on, every few steps.
  const stroke = (line: XY[], wide: number, hex: string, by = 0) => {
    const points = line.flatMap((p, i): XY[] => {
      const q = line[i + 1]
      if (!q) return [p]
      const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2.6)
      return Array.from({ length: Math.max(1, n) }, (_, k): XY => [mix(p[0], q[0], k / n), mix(p[1], q[1], k / n)])
    })
    band(s, points.map(([x, z]): P => [x, on(x, z), z]), wide, hex, 0, by)
  }
  for (const l of [...bay.lines, ...(ground.landing?.paint ?? [])]) for (const line of dashed(l)) for (const by of l.double ? [-(l.double + l.width) / 2, (l.double + l.width) / 2] : [0]) stroke(line, l.width, white, by)
  // A ladder: a line along either edge of the crossing, and bars across it the way the cars go.
  for (const c of [...bay.crossings, ...(ground.landing?.crossings ?? [])]) {
    const [a, b] = plan(c.line)
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    const at = (along: number, across: number): XY => [a[0] + ux * along - uz * across, a[1] + uz * along + ux * across]
    const n = Math.max(1, Math.round(long / 1.2))
    for (const side of [-1, 1]) stroke(Array.from({ length: n + 1 }, (_, i) => at((long * i) / n, side * (c.width / 2 - 0.15))), 0.3, white)
    for (let i = 0; i < n; i++) stroke([at(((i + 0.5) * long) / n, -c.width / 2 + 0.3), at(((i + 0.5) * long) / n, c.width / 2 - 0.3)], 0.5, white)
  }
  for (const m of bay.marks) {
    const turn = (m.bearing * Math.PI) / 180
    const place = (right: number, ahead: number): XY => [m.at[0] + Math.cos(turn) * right + Math.sin(turn) * ahead, m.at[1] + Math.sin(turn) * right - Math.cos(turn) * ahead]
    const half = m.length / 2
    const head = (points: XY[]) => sheetOver(s, points.map(([r, a]) => place(r, a)), on, white)
    if (m.kind === 'arrow') {
      if (m.way === 'through') {
        stroke([place(0, -half), place(0, half - 0.8)], 0.16, white)
        head([[-0.32, half - 0.85], [0.32, half - 0.85], [0, half]])
      } else {
        const side = m.way === 'right' ? 1 : -1
        stroke([[0, -half], [0, 0.1], [side * 0.07, 0.36], [side * 0.24, 0.52], [side * 0.5, 0.58]].map(([r, a]) => place(r, a)), 0.17, white)
        head([[side * 0.45, 0.2], [side * 0.45, 0.96], [side * 1.05, 0.58]])
      }
    } else if (m.text) {
      const wide = /\d/.test(m.text) ? 0.62 : 0.44,
        gap = wide * 0.42
      const from = -(m.text.length * (wide + gap) - gap) / 2
      ;[...m.text].forEach((c, i) => {
        for (const line of letters[c] ?? []) stroke(line.map(([u, v]) => place(from + i * (wide + gap) + u * wide, (v - 0.5) * m.length)), 0.13, white)
      })
    }
  }
}
/** The strokes of a line of paint: all of it, or the dashes. */
export function dashed({ line, dash }: Paint): XY[][] {
  const points = distinct(plan(line))
  if (points.length < 2) return []
  if (!dash) return [points]
  const track = new Track(points.map(([x, z]) => [x, 0, z]))
  const out: XY[][] = []
  for (let s = 0; s < track.long - 0.05; s += dash[0] + dash[1]) {
    const end = Math.min(track.long, s + dash[0])
    const between = track.at.filter((_, i) => track.s[i] > s + 0.1 && track.s[i] < end - 0.1).map((p): XY => [p[0], p[2]])
    const [a, b] = [track.along(s).p, track.along(end).p]
    out.push([[a[0], a[2]], ...between, [b[0], b[2]]])
  }
  return out
}
/** The letters painted here, as strokes in a square: across, and up the way a driver reads them. */
const letters: Record<string, XY[][]> = {
  P: [[[0, 0], [0, 1], [0.78, 1], [1, 0.88], [1, 0.62], [0.78, 0.5], [0, 0.5]]],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.52], [0.8, 0.52]]],
  D: [[[0, 0], [0, 1], [0.66, 1], [1, 0.8], [1, 0.2], [0.66, 0], [0, 0]]],
  X: [[[0, 0], [1, 1]], [[0, 1], [1, 0]]],
  I: [[[0.5, 0], [0.5, 1]]],
  N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  G: [[[1, 0.84], [0.76, 1], [0.24, 1], [0, 0.84], [0, 0.16], [0.24, 0], [0.76, 0], [1, 0.16], [1, 0.46], [0.56, 0.46]]],
  M: [[[0, 0], [0, 1], [0.5, 0.42], [1, 1], [1, 0]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  '3': [[[0, 0.86], [0.24, 1], [0.76, 1], [1, 0.86], [1, 0.65], [0.76, 0.53], [0.4, 0.53]], [[0.76, 0.53], [1, 0.4], [1, 0.14], [0.76, 0], [0.24, 0], [0, 0.14]]],
  '5': [[[1, 1], [0.06, 1], [0, 0.56], [0.7, 0.6], [1, 0.44], [1, 0.16], [0.74, 0], [0.24, 0], [0, 0.14]]],
}

/** The bay walk, in slabs, and the overlooks that stand out over the water from it. */
function walk(s: Sheet, ground: Ground, bay: Bayshore, fineForm: boolean) {
  const made = number('concrete')
  for (const { outer, inner, color } of ground.walks) {
    const hex = laidAs('concrete', mixed(color, '#d6cfbb', 0.55))
    const step = fineForm ? 1 : 2
    let run = 0
    for (let i = 0; i + 1 < outer.length; i += step) {
      const j = Math.min(outer.length - 1, i + step)
      const [a, b, c, d] = [outer[i], outer[j], inner[j], inner[i]]
      const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
      const way: XY = [(b[0] - a[0]) / long, (b[2] - a[2]) / long]
      if (fineForm) s.slabs = { x: a[0] - way[0] * (run % 1.5), z: a[2] - way[1] * (run % 1.5), way, long: 1.5, wide: 0 }
      run += long
      s.quad(a, b, c, d, hex, made)
    }
    s.slabs = undefined
  }
  if (fineForm) for (const p of bay.platforms) sheetOver(s, plan(p.ring), () => p.y + 0.01, laidAs('concrete', '#d6cfbb'), made)
}

// ---------------------------------------------------------------- the wall and the balustrade

/** The wall at the water, wherever the region's edge is not shared with the far land: concrete above, stained below, and a coping. */
function* seawall(s: Sheet, ground: Ground, fineForm: boolean) {
  const { landing } = ground
  if (!landing) return
  const made = number('concrete')
  for (const ring of landing.region.map(plan)) {
    const lip = inward(ring, 0.36)
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length
      const [a, b] = [ring[i], ring[j]]
      if (!isWater(landing, a, b)) continue
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      const n = Math.max(1, Math.ceil(long / (fineForm ? 5 : 60)))
      for (let k = 0; k < n; k++) {
        const [p, q, r, t] = [[a, b, k / n], [a, b, (k + 1) / n], [lip[i], lip[j], (k + 1) / n], [lip[i], lip[j], k / n]].map(([u, v, at]) => [mix((u as XY)[0], (v as XY)[0], at as number), mix((u as XY)[1], (v as XY)[1], at as number)] as XY)
        const [y0, y1] = [ground.height(...p) + 0.05, ground.height(...q) + 0.05]
        const [w0, w1] = [Math.min(stain, y0 - 0.1), Math.min(stain, y1 - 0.1)]
        s.quad([p[0], w0, p[1]], [q[0], w1, q[1]], [q[0], y1, q[1]], [p[0], y0, p[1]], wallTone, made)
        s.quad([p[0], bed, p[1]], [q[0], bed, q[1]], [q[0], w1, q[1]], [p[0], w0, p[1]], farTone.wet, made)
        if (fineForm) s.quad([p[0], y0, p[1]], [q[0], y1, q[1]], [r[0], y1, r[1]], [t[0], y0, t[1]], '#cfc8b6', made)
      }
      if (fineForm && i % 40 === 39) yield
    }
  }
}
const wallTone = '#c9c2b0'
/** Cast concrete, washed pale by the sun and the salt. */
const cast = '#f6f3ec'

/**
 * How the balustrade is put together, as shares of its height: the base, the balusters, and the rail. Its shadow on the
 * walk, on the aerial, has a dark band for the base and one for the rail, each about a quarter of the whole, and the
 * light between the balusters fills the half between them. The posts stand no higher than the rail.
 */
const [base, rail] = [0.23, 0.77]
/** One post in five, and the one at either end of a run, is wider: that shadow shows a gap there twice as long. In metres. */
const [wideEvery, widePost] = [5, 1.15]

/**
 * The heights of a wall's foot without the bumps. The lidar could not see the foot where a shrub leans on the wall, and
 * read the leaves for it: two meters up for a few metres, with the wall as level on either side as before. What goes up
 * and comes down again within so many points of the line (about fifty metres) is such a bush. What goes up and stays, as
 * the wall does at the bridge to downtown, is the wall.
 */
export function settled(foot: number[], reach = 7): number[] {
  const at = (of: number[], i: number) => of[clamp(i, 0, of.length - 1)]
  const window = (of: number[], i: number, pick: (...all: number[]) => number, from: (i: number) => number) => pick(...Array.from({ length: reach * 2 + 1 }, (_, k) => from(i + k - reach)))
  // The lowest of its neighbors, and then the highest of those: the line runs on level past either end.
  const low = Array.from({ length: foot.length + reach * 4 }, (_, i) => window(foot, i - reach * 2, Math.min, (j) => at(foot, j)))
  // A bump of a few fingers is how such a wall lies, and stays.
  return foot.map((y, i) => {
    const level = window(low, i, Math.max, (j) => low[j + reach * 2])
    return y - level > 0.12 ? level : y
  })
}
type Run = { from: P; to: P; posts: [number, number]; high: number; wide: number; balusters: number | null; color: string }
const footOf = (b: Bayshore['balustrade'][number]): P[] => {
  const line = line3(b.foot)
  const y = settled(line.map((p) => p[1]))
  return line.map((p, i): P => [p[0], y[i], p[2]])
}
/** A run of the balustrade in panels, each straight from the middle of one post to the middle of the next. */
export function panelsOf(b: Bayshore['balustrade'][number]): Run[] {
  const track = new Track(footOf(b))
  const n = Math.max(1, Math.round(track.long / (b.panel ?? 6)))
  const post = (i: number) => (b.kind !== 'balustrade' ? 0.09 : i % wideEvery === 0 || i === n ? widePost : (b.post ?? 0.5))
  return Array.from({ length: n }, (_, i) => ({ from: track.along((track.long * i) / n).p, to: track.along((track.long * (i + 1)) / n).p, posts: [post(i), post(i + 1)], high: b.height, wide: b.width, balusters: b.balusters, color: mixed(b.color, cast, 0.8) }))
}
/** The runs round the three open sides of an overlook. */
function round(p: Bayshore['platforms'][number], like: Bayshore['balustrade'][number]): Run[] {
  const [a, b, c, d] = inward(plan(p.ring), 0.2)
  return [[b, c], [c, d], [d, a]].map(([p0, p1]) => ({ from: [p0[0], p.y, p0[1]], to: [p1[0], p.y, p1[1]], posts: [0.42, 0.42], high: like.height, wide: 0.5, balusters: 0.3, color: mixed(like.color, cast, 0.8) }))
}
/** A long box between two points at one height each, `wide` across: its two sides and its top, and its underside where that is seen. */
function beam(s: Sheet, a: P, b: P, wide: number, low: number, high: number, hex: string, made = 0, under = false) {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
  const [nx, nz] = [(-(b[2] - a[2]) / long) * (wide / 2), ((b[0] - a[0]) / long) * (wide / 2)]
  const at = (p: P, side: number, y: number): P => [p[0] + nx * side, p[1] + y, p[2] + nz * side]
  for (const side of [-1, 1]) s.quad(at(a, side, low), at(b, side, low), at(b, side, high), at(a, side, high), hex, made)
  s.quad(at(a, -1, high), at(a, 1, high), at(b, 1, high), at(b, -1, high), hex, made)
  if (under) s.quad(at(a, -1, low), at(b, -1, low), at(b, 1, low), at(a, 1, low), hex, made)
}
/** One panel: its base, its rail in two steps, and the post at its beginning (and its end where nothing follows). */
function panel(s: Sheet, r: Run, last: boolean) {
  const { from, to, high, color } = r
  const made = number('stucco')
  // The lidar's beam is a hand across and widens what it measures by about so much.
  const wide = Math.min(0.56, r.wide - 0.08)
  beam(s, from, to, wide - 0.02, -0.06, high * base, color, made)
  beam(s, from, to, wide - 0.14, high * rail, high * 0.86, mixed(color, '#8f8a7c', 0.16), made, true)
  beam(s, from, to, wide, high * 0.86, high, color, made, true)
  const long = Math.hypot(to[0] - from[0], to[2] - from[2])
  const way = [(to[0] - from[0]) / long, (to[2] - from[2]) / long]
  for (const [p, post, on] of [[from, r.posts[0], true], [to, r.posts[1], last]] as [P, number, boolean][]) {
    if (!on) continue
    const [a, b] = [-post / 2, post / 2].map((d): P => [p[0] + way[0] * d, p[1], p[2] + way[1] * d])
    beam(s, a, b, wide + 0.03, -0.06, high + 0.015, color, made)
    // Its two ends, which show between the panels.
    for (const e of [a, b]) {
      const [nx, nz] = [(-way[1] * (wide + 0.03)) / 2, (way[0] * (wide + 0.03)) / 2]
      s.quad([e[0] - nx, e[1] - 0.06, e[2] - nz], [e[0] + nx, e[1] - 0.06, e[2] + nz], [e[0] + nx, e[1] + high + 0.015, e[2] + nz], [e[0] - nx, e[1] + high + 0.015, e[2] - nz], color, made)
    }
  }
}
/** Where the balusters of a panel stand, an even step apart between its posts, and the way it runs. */
export function balustersOf(r: Run): { p: P; turn: number }[] {
  if (!r.balusters) return []
  const long = Math.hypot(r.to[0] - r.from[0], r.to[2] - r.from[2])
  const clear = long - (r.posts[0] + r.posts[1]) / 2
  // Half a gap at either end, so that the light by a post is as wide as any other.
  const n = Math.max(1, Math.round(clear / r.balusters) - 1)
  return Array.from({ length: n }, (_, i) => {
    const t = (r.posts[0] / 2 + (clear * (i + 1)) / (n + 1)) / long
    return { p: [mix(r.from[0], r.to[0], t), mix(r.from[1], r.to[1], t), mix(r.from[2], r.to[2], t)] as P, turn: -Math.atan2(r.to[2] - r.from[2], r.to[0] - r.from[0]) }
  })
}
/** A cast baluster one metre high: a foot, a belly at a third of its height, and a neck that narrows up to the rail. */
function balusterForm() {
  const s = new Sheet()
  const rings = [[0, 0.15], [0.34, 0.185], [1, 0.11]]
  for (let k = 0; k + 1 < rings.length; k++) {
    const [[y0, w0], [y1, w1]] = [rings[k], rings[k + 1]]
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [m, n] = [-j, i]
      s.quad([(i * w0) / 2, y0, (j * w0) / 2], [(i * w1) / 2, y1, (j * w1) / 2], [(m * w1) / 2, y1, (n * w1) / 2], [(m * w0) / 2, y0, (n * w0) / 2], '#ffffff', number('stucco'))
    }
  }
  return s.geometry()
}

// ---------------------------------------------------------------- what stands

/** A sheet for what stands, whose walls may have windows that are lit after dark (surface.ts, `baysOf`). */
class Blocks extends Sheet {
  private lit: number[] = []
  /** An upright piece of wall whose corners say where in the wall they lie, in bays and storeys: the shader lights a pane in each after dark. */
  pane(a: XY, b: XY, low: number, high: number, along: [number, number], up: [number, number], seed: number, hex: string, made = 0) {
    const from = this.count
    this.quad([a[0], low, a[1]], [b[0], low, b[1]], [b[0], high, b[1]], [a[0], high, a[1]], hex, made)
    const corner = (u: number, v: number) => [...bayBytes(along[u], up[v]), seed]
    for (const c of [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 0), corner(1, 1), corner(0, 1)]) this.lit.push(...c)
    this.marked.push(from)
  }
  private marked: number[] = []
  geometry() {
    const g = super.geometry()
    const bays = new Uint8Array(this.count * 3)
    this.marked.forEach((from, i) => bays.set(this.lit.slice(i * 18, i * 18 + 18), from * 3))
    g.setAttribute('bay', new T.BufferAttribute(bays, 3))
    return g
  }
}
/** A sheet that keeps only where its pieces lie, for the ground to be cut round them. */
class Noted extends Sheet {
  readonly pieces: XY[][] = []
  private note(...corners: P[]) {
    this.pieces.push(inward(corners.map((p): XY => [p[0], p[2]]), 0.05))
  }
  quad(a: P, b: P, c: P, d: P) {
    this.note(a, b, c, d)
  }
  tri(a: P, b: P, c: P) {
    this.note(a, b, c)
  }
}
/** The tones of the walls behind: what color each is was not measured, so they are the pale stuccos of the place, quieter than the island's, by chance. */
const walls = ['#e6e0d2', '#ddd8cb', '#e3dccb', '#d9d5cb', '#e8e3d8', '#dcd3c2']
const glass = '#8b9699'
/** How far apart the floors of a tall building are drawn, and from what height a building has bands of glass. */
const [floor, tallFrom] = [3.4, 12.4]

/** The height a building stands at on the ground that is drawn: its lowest corner for its walls, and its middle to measure its height from. */
export function standsAt(ground: Pick<Ground, 'height'>, m: Bayshore['massing'][number]) {
  const all = m.blocks.flatMap((b) => plan(b.ring)).map(([x, z]) => ground.height(x, z))
  return { foot: Math.min(...all) - 0.3, ground: all.reduce((a, b) => a + b, 0) / all.length }
}
/** A building: its measured blocks, its roof the color it was seen, and its floors as bands of shaded glass or rows of windows. */
function building(s: Blocks, ground: Ground, m: Bayshore['massing'][number], fineForm: boolean) {
  const { foot, ground: on } = standsAt(ground, m)
  const k = Math.round(m.blocks[0].ring[0] * 10),
    l = Math.round(m.blocks[0].ring[1] * 10)
  const wall = walls[Math.floor(chance(k, l, 71) * walls.length)]
  // The photograph's own color, its brightest whites held to what the light of the scene can bear.
  const roofOf = (hex: string) => mixed(laidAs('concrete', hex), hex, 0.55)
  const highest = Math.max(...m.blocks.map((b) => b.top))
  const spread = m.blocks.reduce((sum, b) => sum + Math.abs(area(plan(b.ring))), 0)
  const house = spread < 420 && highest < 12
  for (const [n, block] of m.blocks.entries()) {
    const ring = distinct(plan(block.ring))
    if (ring.length < 3) continue
    const top = on + block.top
    const roof = roofOf(block.color ?? m.color)
    const size = Math.abs(area(ring))
    // A small house has a pitched roof here, a large building a flat one: the lidar gave each its height and not its form.
    const eave = house && size > 14 ? pitched(s, ring, top, roof, fineForm) : undefined
    const flat = size > 160 && fineForm
    const lip = flat ? 0.55 : 0
    const wallTop = eave ?? top + lip
    const seed = Math.floor(chance(k, l, 72 + n) * 255)
    // Where one block stands on another its walls begin at the lower one's roof, and no window is drawn under that.
    const under = m.blocks.reduce((low, b) => (b !== block && b.top < block.top - 0.5 && new Outline(plan(b.ring), 1).has(...middle(ring)) ? Math.max(low, b.top) : low), 0)
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (long < 0.05) return
      s.quad([a[0], under ? on + under - 0.2 : foot, a[1]], [b[0], under ? on + under - 0.2 : foot, b[1]], [b[0], wallTop, b[1]], [a[0], wallTop, a[1]], wall)
      if (fineForm) windows(s, a, b, ring, on + under, eave ?? top, seed + i * 7, highest >= tallFrom)
    })
    if (eave !== undefined) continue
    s.flat(ring, [], top, roof)
    if (!flat) continue
    const within = inward(ring, 0.34)
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length
      const [b, c, d] = [ring[j], within[j], within[i]]
      s.quad([a[0], wallTop, a[1]], [b[0], wallTop, b[1]], [c[0], wallTop, c[1]], [d[0], wallTop, d[1]], mixed(wall, '#ffffff', 0.25))
      s.quad([d[0], top, d[1]], [c[0], top, c[1]], [c[0], wallTop, c[1]], [d[0], wallTop, d[1]], wall)
    })
  }
}
const middle = (ring: XY[]): XY => [ring.reduce((sum, p) => sum + p[0], 0) / ring.length, ring.reduce((sum, p) => sum + p[1], 0) / ring.length]
/** A hipped roof over an outline, its ridge at `top`: returns the height of its eave, or nothing where the outline is not one that a hip fits. */
function pitched(s: Sheet, ring: XY[], top: number, hex: string, fineForm: boolean) {
  const size = area(ring)
  let inner: XY[] | undefined,
    by = Math.sqrt(Math.abs(size)) * 0.36
  for (; by > 0.8; by *= 0.8) {
    const next = inward(ring, by)
    const left = area(next)
    if (Math.sign(left) !== Math.sign(size) || Math.abs(left) > Math.abs(size) * 0.62) continue
    // Moved in too far, a corner crosses its neighbor and a side turns back on itself.
    if (next.every((p, i) => { const j = (i + 1) % ring.length; return (next[j][0] - p[0]) * (ring[j][0] - ring[i][0]) + (next[j][1] - p[1]) * (ring[j][1] - ring[i][1]) >= 0 })) {
      inner = next
      break
    }
  }
  if (!inner) return undefined
  const rise = Math.min(2.2, by * 0.42)
  const eave = top - rise
  const over = fineForm ? inward(ring, -0.45) : ring
  const low = fineForm ? eave - 0.18 : eave
  ring.forEach((_, i) => {
    const j = (i + 1) % ring.length
    s.quad([over[i][0], low, over[i][1]], [over[j][0], low, over[j][1]], [inner[j][0], top, inner[j][1]], [inner[i][0], top, inner[i][1]], hex)
  })
  s.flat(inner, [], top, hex)
  return eave
}
/** The windows of one wall: a band of shaded glass to a floor on a tall building, and one window to a bay on a low one. */
function windows(s: Blocks, a: XY, b: XY, ring: XY[], from: number, to: number, seed: number, tall: boolean) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
  // Out of the wall by a finger, on the side away from the building.
  const out = area(ring) > 0 ? 1 : -1
  const at = (along: number): XY => [a[0] + ux * along + uz * out * 0.05, a[1] + uz * along - ux * out * 0.05]
  if (tall) {
    if (long < 3.2) return
    const floors = Math.floor((to - from) / floor)
    const bays = Math.max(1, Math.round((long - 1.2) / 3.4))
    for (let k = 0; k < floors; k++) {
      const y = from + k * floor
      s.pane(at(0.6), at(long - 0.6), y + 1.05, y + 2.55, [0, Math.min(20, bays)], [Math.min(7, k) + 0.3, Math.min(7, k) + 0.7], (seed + k * 31) % 256, glass, number('metal-seam'))
    }
    return
  }
  const fits = baysOf(long, to - from)
  if (!fits) return
  const wide = (long - 1) / fits.bays,
    storey = Math.min(3.1, (to - from) / fits.storeys)
  for (let k = 0; k < fits.storeys; k++)
    for (let i = 0; i < fits.bays; i++) {
      const mid = 0.5 + (i + 0.5) * wide
      s.pane(at(mid - 0.62), at(mid + 0.62), from + k * storey + 0.95, from + k * storey + 2.25, [i + 0.3, i + 0.7], [k + 0.3, k + 0.7], (seed + 13) % 256, '#7d898d')
    }
}

/** Where a lamp's light hangs: at the end of its arm where that was measured, and else so far over the nearer road. */
function armOf(l: Bayshore['lamps'][number], ground: Ground): XY {
  if (l.head) return [l.head[0], l.head[1]]
  const [n, s] = [ground.north.find(l.at[0], l.at[1]), ground.south.find(l.at[0], l.at[1])]
  const [road, f] = n.off < s.off ? [ground.north, n] : [ground.south, s]
  const { p } = road.along(road.s[f.i] + f.t * (road.s[f.i + 1] - road.s[f.i]))
  const far = Math.hypot(p[0] - l.at[0], p[2] - l.at[1]) || 1
  return [l.at[0] + ((p[0] - l.at[0]) / far) * 1.9, l.at[1] + ((p[2] - l.at[1]) / far) * 1.9]
}
/**
 * The lamps, the signals and the crossing signs, the benches, the gates and the frames. What hangs on a pole or an arm
 * too thin to throw a shadow goes with the small things, which throw none: its own would lie on the road by itself.
 */
function furniture(s: Sheet, small: Sheet, ground: Ground, bay: Bayshore) {
  const foot = (x: number, z: number, y: number) => Math.min(y, ground.road(x, z) ?? ground.height(x, z)) - 0.1
  for (const l of bay.lamps) {
    const [x, z] = l.at,
      top = l.base + l.height
    const [hx, hz] = armOf(l, ground)
    const metal = l.wood ? '#75695b' : '#a9adaa'
    s.block(x, z, l.wood ? 0.26 : 0.21, foot(x, z, l.base), top - 0.35, metal, 45)
    if (!l.wood) s.block(x, z, 0.36, foot(x, z, l.base), l.base + 0.5, '#b9b7ad')
    small.bar([x, top - 0.5, z], [mix(x, hx, 0.5), top - 0.1, mix(z, hz, 0.5)], 0.08, metal)
    small.bar([mix(x, hx, 0.5), top - 0.1, mix(z, hz, 0.5)], [hx, top - 0.05, hz], 0.08, metal)
    const long = Math.hypot(hx - x, hz - z) || 1
    const [ux, uz] = [(hx - x) / long, (hz - z) / long]
    beam(small, [hx - ux * 0.45, top - 0.13, hz - uz * 0.45], [hx + ux * 0.25, top - 0.13, hz + uz * 0.25], 0.3, 0, 0.13, '#8e9596', 0, true)
  }
  for (const g of bay.signals) {
    const [x, z] = g.at,
      top = g.base + g.height
    if (g.line) {
      // The mast and its arm, and a signal over each lane: three lights in a black case, at even steps along the outer half.
      const [, [ex, ez]] = plan(g.line)
      s.block(x, z, 0.3, g.base - 0.1, top + 0.3, '#8f9593', 45)
      s.bar([x, top - 0.3, z], [ex, top, ez], 0.18, '#8f9593')
      const long = Math.hypot(ex - x, ez - z)
      const [ux, uz] = [(ex - x) / long, (ez - z) / long]
      for (const k of [0.45, 0.7, 0.95]) {
        const [cx, cz] = [mix(x, ex, k), mix(z, ez, k)]
        const y = top - 0.62
        s.block(cx, cz, 0.36, y - 0.55, y + 0.55, '#24282a', (Math.atan2(uz, ux) * 180) / Math.PI)
        for (const side of [-1, 1])
          [['#c8402f', 0.34], ['#d9a53a', 0], ['#3f9a64', -0.34]].forEach(([hex, by]) => {
            const [nx, nz] = [-uz * side * 0.19, ux * side * 0.19]
            const p = (u: number, v: number): P => [cx + nx + ux * u, y + (by as number) + v, cz + nz + uz * u]
            s.quad(p(-0.11, -0.11), p(0.11, -0.11), p(0.11, 0.11), p(-0.11, 0.11), hex as string)
          })
      }
      continue
    }
    // A crossing sign faces the cars on either side of it, yellow green, with a pair of lights and a sun panel over it.
    const f = ground.north.find(x, z)
    const { way } = ground.north.along(ground.north.s[f.i])
    small.block(x, z, 0.1, g.base - 0.1, top - 0.25, '#a9adaa')
    small.block(x, z, 0.42, top - 0.3, top - 0.22, '#2f3a44')
    const p = (u: number, v: number, by: number): P => [x - way[1] * u + way[0] * by, top + v, z + way[0] * u + way[1] * by]
    for (const by of [-0.07, 0.07]) {
      const [a, b, c, d] = [p(0, -0.5, by), p(0.42, -0.92, by), p(0, -1.34, by), p(-0.42, -0.92, by)]
      small.quad(a, b, c, d, '#c6d63a')
      small.quad(p(-0.4, -1.75, by), p(0.4, -1.75, by), p(0.4, -1.5, by), p(-0.4, -1.5, by), '#262b2d')
      for (const side of [-1, 1]) small.quad(p(side * 0.24 - 0.09, -1.71, by * 1.2), p(side * 0.24 + 0.09, -1.71, by * 1.2), p(side * 0.24 + 0.09, -1.54, by * 1.2), p(side * 0.24 - 0.09, -1.54, by * 1.2), '#f0b63c')
    }
  }
  for (const f of bay.furniture) {
    if (f.kind === 'bench' && f.at) {
      // A white concrete bench, its back to the road: a slab on two feet and a slab behind it.
      const turn = ((f.bearing ?? 0) * Math.PI) / 180
      const [fx, fz] = [Math.sin(turn), -Math.cos(turn)]
      const y = ground.height(f.at[0], f.at[1])
      const p = (right: number, ahead: number): P => [f.at![0] - fz * right + fx * ahead, y, f.at![1] + fx * right + fz * ahead]
      const tone = '#efece2'
      beam(s, p(-0.9, 0.05), p(0.9, 0.05), 0.48, 0.38, 0.47, tone, 0, true)
      beam(s, p(-0.9, -0.24), p(0.9, -0.24), 0.1, 0.42, 0.86, tone, 0, true)
      for (const side of [-0.62, 0.62]) beam(s, p(side, -0.2), p(side, 0.25), 0.16, -0.05, 0.38, tone)
      for (const side of [-0.9, 0.9]) s.quad(p2(p(side, -0.29), 0.42), p2(p(side, -0.19), 0.42), p2(p(side, -0.19), 0.86), p2(p(side, -0.29), 0.86), tone)
    } else if (f.kind === 'gate' && f.line) {
      const [[ax, az], [bx, bz]] = plan(f.line)
      const y = ground.height((ax + bx) / 2, (az + bz) / 2)
      for (const up of [0.14, 1.02]) small.bar([ax, y + up, az], [bx, y + up, bz], 0.06, '#c3c6c2')
      for (let k = 0; k <= 12; k++) small.bar([mix(ax, bx, k / 12), y + 0.1, mix(az, bz, k / 12)], [mix(ax, bx, k / 12), y + 1.05, mix(az, bz, k / 12)], k % 6 ? 0.035 : 0.08, '#c3c6c2')
    } else if (f.at && f.length && f.width) {
      // The white frames on the median beside the columns of the flyovers: a low rail round a bed.
      const turn = ((f.bearing ?? 0) * Math.PI) / 180
      const [fx, fz] = [Math.sin(turn), -Math.cos(turn)]
      const y = (ground.road(f.at[0], f.at[1]) ?? ground.height(f.at[0], f.at[1])) + 0.14
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]): P => [f.at![0] + (fx * i * f.length!) / 2 - (fz * j * f.width!) / 2, y, f.at![1] + (fz * i * f.length!) / 2 + (fx * j * f.width!) / 2])
      c.forEach((p, i) => beam(s, p, c[(i + 1) % 4], 0.22, -0.1, 0.42, '#eeebe2'))
    }
  }
}
const p2 = (p: P, up: number): P => [p[0], p[1] + up, p[2]]

// ---------------------------------------------------------------- what grows

/** A plant that stands on ground of its own height, in scene metres, where the rest of the island's stand on one level. */
export type Rooted = Plant & { ground: number }
/**
 * A tree as it can stand, or nothing where the lidar took something else for one. Its returns are sorted by how high they
 * are and not by what gave them, so the rail of a bridge reads as a row of crowns a metre over the road, and a lamp as a
 * thin tree just as tall as itself. On the aerial neither is there. And no crown hangs over the road of a bridge.
 */
export function grown(t: Bayshore['trees'][number], bay: Bayshore, ground: Pick<Ground, 'ways'>): Bayshore['trees'][number] | undefined {
  const [x, z] = t.at
  const top = t.base + t.height
  if ([...bay.lamps, ...bay.signals].some((l) => Math.hypot(l.at[0] - x, l.at[1] - z) < 1.6 && Math.abs(l.base + l.height - top) < 0.8)) return undefined
  let radius = t.radius
  for (const { rows, track } of ground.ways) {
    const f = track.find(x, z)
    if (f.past > t.radius || f.off > 20 + t.radius) continue
    const at = (k: number) => mix(rows[f.i][k] as number, rows[f.i + 1][k] as number, f.t)
    if (top < at(2)) continue
    const off = Math.max(at(6) - f.across, f.across - at(9))
    if (off < 0.2) return undefined
    radius = Math.min(radius, Math.max(0.9, off + 0.4))
  }
  return radius === t.radius ? t : { ...t, radius }
}
/** The trees that were measured, and on the median the hedges and beds that were read off the aerial. */
export function plantsOf(bay: Bayshore, ground: Ground): Rooted[] {
  const out: Rooted[] = []
  const palm = (kind: string) => kind === 'date' || kind === 'sabal' || kind === 'royal' || kind === 'queen' || kind === 'coconut' || kind === 'fan'
  for (const read of bay.trees) {
    const t = grown(read, bay, ground)
    if (!t) continue
    const [x, z] = t.at
    const [i, j] = [Math.round(x * 10), Math.round(z * 10)]
    const plant: Rooted = { kind: t.kind as Plant['kind'], x, z, size: palm(t.kind) ? t.height : Math.max(0.5, t.radius), turn: chance(i, j, 1) * Math.PI * 2, tone: chance(i, j, 2), ground: ground.road(x, z) !== undefined ? ground.road(x, z)! + 0.13 : ground.height(x, z) }
    if (palm(t.kind)) plant.spread = Math.max(0.5, t.radius)
    else plant.tall = t.height
    if (t.leaves) plant.base = t.leaves
    out.push(plant)
  }
  const on = (x: number, z: number) => (ground.road(x, z) ?? ground.height(x, z)) + 0.12
  const inRoad = (x: number, z: number) =>
    [ground.north, ground.south].some((road) => {
      const f = road.find(x, z)
      return f.past === 0 && f.across > road.edge('left', f) && f.across < road.edge('right', f)
    })
  for (const p of bay.planting) {
    if (p.kind === 'gravel') continue
    const track = new Track(plan(p.line).map(([x, z]) => [x, 0, z]))
    if (p.kind === 'hedge') {
      // The low waving hedges are half a metre wide, narrower than the lidar tells apart from the grass beside them: their
      // shadow on the aerial is as long as that of a thing nearly half a metre high.
      const tall = p.width < 0.8 ? 0.44 : p.height
      const n = Math.max(1, Math.round(track.long / (p.width < 0.8 ? 0.7 : 3.6)))
      for (let k = 0; k < n; k++) {
        const { p: at, way } = track.along(((k + 0.5) * track.long) / n)
        out.push({ kind: 'hedge', x: at[0], z: at[2], size: track.long / n + 0.14, tall, wide: p.width, green: p.width < 0.8 ? '#9fa63a' : '#66753f', turn: -Math.atan2(way[1], way[0]), tone: chance(Math.round(at[0] * 10), Math.round(at[2] * 10), 3), ground: on(at[0], at[2]) })
      }
      continue
    }
    // The beds are low shrubs and flowers. Where each stands was not read: they fill the bed that was, in two loose rows.
    const n = Math.max(2, Math.round(track.long / 0.8))
    for (const side of [-1, 1])
      for (let k = 0; k < n; k++) {
        const { p: at, way } = track.along(((k + 0.2 + 0.6 * chance(k, side + 2, Math.round(p.line[0] * 10))) * track.long) / n)
        const off = side * (0.28 + 0.16 * chance(k, side + 5, Math.round(p.line[1] * 10)))
        const [x, z] = [at[0] - way[1] * off, at[2] + way[0] * off]
        // Where the median narrows to its end the line of a bed was read a little past it, in the road.
        if (inRoad(x, z)) continue
        const [i, j] = [Math.round(x * 10), Math.round(z * 10)]
        out.push({ kind: 'shrub', x, z, size: 0.42 + 0.2 * chance(i, j, 6), tall: 0.32 + 0.3 * chance(i, j, 7), green: inBed[Math.floor(chance(i, j, 8) * inBed.length)], turn: chance(i, j, 4) * Math.PI * 2, tone: chance(i, j, 5), ground: on(x, z) })
      }
  }
  return out
}
/** What the beds of the median read as on the aerial: gray green, gold and russet, a leaf plant rather than a flower. */
const inBed = ['#7f8a55', '#8f8b4c', '#a08a4e', '#74804f', '#9a7a4a', '#87904f']

// ---------------------------------------------------------------- the whole of it

/** Slabs of concrete, four by four, each a shade off the next, with a thin dark joint between them. */
function slabPicture() {
  const [many, side] = [4, fine * 4]
  const data = new Uint8Array(side * side * 4)
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const edge = Math.min(...[i, j].map((v) => Math.min(v % fine, fine - 1 - (v % fine))))
      const tone = 0.965 + 0.035 * chance(Math.floor(i / fine), Math.floor(j / fine), 62)
      data.fill(Math.round(255 * tone * (edge < 1 ? 0.8 : edge < 3 ? 0.95 : 1)), (j * side + i) * 4, (j * side + i) * 4 + 3)
      data[(j * side + i) * 4 + 3] = 255
    }
  const map = new T.DataTexture(data, side, side, T.RGBAFormat, T.UnsignedByteType)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(1 / (fine * many), 1 / (fine * many))
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapNearestFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export const bayshoreMesh = (data: Bridges) => finish(bayshoreSteps(data))
/** The same, a step at a time (workshop.ts). */
export function* bayshoreSteps(data: Bridges) {
  const ground = groundOf(data)
  yield
  const bay = data.bayshore
  const group = new T.Group()
  group.name = 'Bayshore'
  // Without the ground of the landing the plain far land lies over where the road is: all of it is then lifted clear.
  const lift = data.landing ? 0 : Math.max(0, farTop + 0.08 - Math.min(...bay.carriageways.flatMap((c) => c.rows.map((r) => Math.min(r[2], r[8], r[9])))))
  group.position.y = lift

  const plain = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const matt = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  const slabs = slabPicture()
  const flat = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map: slabs }), { flat: true })
  const turf = surfaced(new T.MeshLambertMaterial({ vertexColors: true }), { flat: true })
  const runs = bay.balustrade.flatMap((b) => {
    const own = panelsOf(b)
    return own.map((run, i) => ({ run, last: i === own.length - 1 }))
  })
  const like = bay.balustrade[0]
  if (like) for (const p of bay.platforms) runs.push(...round(p, like).map((run) => ({ run, last: true })))

  const mesh = (name: string, geometry: T.BufferGeometry, material: T.Material, { casts = false, order = 0.25 } = {}) => {
    const m = new T.Mesh(geometry, material)
    m.name = name
    m.castShadow = casts
    m.receiveShadow = true
    m.renderOrder = order
    m.raycast = () => {}
    return m
  }
  let triangles = 0
  const counted = (g: T.BufferGeometry) => ((triangles += g.getAttribute('position').count / 3), g)

  // The far form.
  const far = new T.Group()
  far.name = 'Bayshore from afar'
  {
    const lawn = new Lawn(),
      lying = new Sheet(),
      up = new Blocks()
    // Each piece of the road and the walk, drawn in by a hand, so that the ground runs a little way under it.
    const noting = new Noted()
    road(noting, ground, bay, false)
    walk(noting, ground, bay, false)
    const laying = lay(ground, coarseCell, lawn, noting.pieces, false)
    let step = laying.next()
    while (!step.done) {
      yield
      step = laying.next()
    }
    yield
    // A path or a drive is no wider than a pixel from there.
    for (const p of pavedOf(data.landing, 500)) lies(lawn, step.value, ground, p, laidOver * 2)
    yield
    seam(lying, ground)
    if (!data.landing) apron(lying, ground, lift)
    road(lying, ground, bay, false)
    walk(lying, ground, bay, false)
    yield
    for (const m of bay.median) if (m.kind === 'planted') sheetOver(lying, plan(m.ring).filter((_, i, all) => i % 6 === 0 || all.length < 24), (x, z) => (ground.road(x, z) ?? ground.natural(x, z)) + 0.12, medianGreen)
    for (const _ of seawall(up, ground, false));
    // From up there the balustrade is one pale line.
    for (const b of bay.balustrade) {
      const line = footOf(b).filter((_, i, all) => i % 3 === 0 || i === all.length - 1)
      for (let i = 0; i + 1 < line.length; i++) beam(up, line[i], line[i + 1], 0.7, 0, b.height, mixed(b.color, cast, 0.8))
    }
    yield
    for (const m of bay.massing) building(up, ground, m, false)
    yield
    if (!lawn.empty) far.add(mesh('Bayshore lawns from afar', counted(lawn.geometry()), plain, { order: 0.3 }))
    far.add(mesh('Bayshore roads from afar', counted(lying.geometry()), plain), mesh('Bayshore walls from afar', counted(up.geometry()), plain, { casts: true, order: 0 }))
  }
  group.add(far)

  // The near form, a piece at a time.
  const near = new T.Group()
  near.name = 'Bayshore close by'
  near.visible = false
  group.add(near)
  const thinning: T.Group[] = [],
    patches: T.Object3D[] = []
  let balusters: T.InstancedMesh | undefined,
    sift: ReturnType<typeof inView> | undefined,
    bands: T.Group | undefined
  const add = (m: T.Mesh) => {
    counted(m.geometry)
    const pieces = patched(m)
    near.add(pieces)
    thinning.push(pieces)
    if (m.castShadow) patches.push(pieces)
    return pieces
  }
  function* make(): Generator<undefined, void> {
    const lawn = new Lawn(),
      lying = new Sheet(true),
      up = new Blocks()
    const under = ground.walks.flatMap((w) => strips(w.outer.map((p): XY => [p[0], p[2]]), w.inner.map((p): XY => [p[0], p[2]]), 0.04)).map((piece) => inward(piece, 0.07))
    // And under the gutters that reach past the edge of the road.
    for (const { a, b, gutter } of kerbsOf(ground, bay)) if (gutter) under.push([gutter[0], [a[0], a[2]], [b[0], b[2]], gutter[1]])
    const relief = yield* lay(ground, fineCell, lawn, under, true)
    for (const p of pavedOf(data.landing)) {
      lies(lawn, relief, ground, p, laidOver)
      yield
    }
    if (!lawn.empty) add(mesh('Bayshore lawns', lawn.geometry(), turf, { order: 0.3 }))
    yield
    seam(lying, ground)
    if (!data.landing) apron(lying, ground, lift)
    road(lying, ground, bay, true)
    yield
    median(lying, ground, bay)
    walk(lying, ground, bay, true)
    yield
    paint(lying, ground, relief, bay)
    yield
    add(mesh('Bayshore paving', lying.geometry(), flat))
    yield
    yield* seawall(up, ground, true)
    for (const [i, { run, last }] of runs.entries()) {
      panel(up, run, last)
      if (i % 40 === 39) yield
    }
    for (const p of data.landing?.ledges ?? []) {
      const ring = plan(p.ring)
      sheetOver(up, ring, () => p.y, '#cbc5b3', number('concrete'))
      up.band(ring, Math.min(stain, p.y - 0.05), p.y, wallTone, number('concrete'))
      up.band(ring, bed, Math.min(stain, p.y - 0.05), farTone.wet, number('concrete'))
    }
    for (const p of bay.platforms) {
      const ring = plan(p.ring)
      up.band(ring, stain, p.y + 0.01, wallTone, number('concrete'))
      up.band(ring, bed, stain, farTone.wet, number('concrete'))
    }
    const small = new Sheet()
    furniture(up, small, ground, bay)
    rails(small, bay)
    if (!small.empty) add(mesh('Bayshore small things', small.geometry(), matt, { order: 0 }))
    yield
    for (const [i, m] of bay.massing.entries()) {
      building(up, ground, m, true)
      if (i % 12 === 11) yield
    }
    add(mesh('Bayshore walls', up.geometry(), matt, { casts: true, order: 0 }))
    yield
    // Between the base and the rail: from far off a band of shade, half stone and half what is behind it, and close to the balusters.
    const shade = new Sheet()
    for (const { run } of runs) {
      if (!run.balusters) continue
      const [a, b] = [run.from, run.to]
      shade.quad([a[0], a[1] + run.high * base, a[2]], [b[0], b[1] + run.high * base, b[2]], [b[0], b[1] + run.high * rail, b[2]], [a[0], a[1] + run.high * rail, a[2]], mixed(run.color, '#565c5d', 0.46))
    }
    bands = add(mesh('Bayshore balusters from afar', shade.geometry(), plain, { order: 0 }))
    yield
    const stood = runs.flatMap(({ run }) => balustersOf(run).map((b) => ({ ...b, run })))
    if (stood.length) {
      const m = new T.InstancedMesh(balusterForm(), matt, stood.length)
      m.name = 'Bayshore balusters'
      const [matrix, turn, up, tone] = [new T.Matrix4(), new T.Quaternion(), new T.Vector3(0, 1, 0), new T.Color()]
      stood.forEach(({ p, turn: by, run }, i) => {
        m.setMatrixAt(i, matrix.compose(new T.Vector3(p[0], p[1] + run.high * base, p[2]), turn.setFromAxisAngle(up, by), new T.Vector3(1, run.high * (rail - base), 1)))
        m.setColorAt(i, tone.set(run.color))
      })
      m.castShadow = m.receiveShadow = true
      m.raycast = () => {}
      m.computeBoundingSphere()
      m.visible = false
      near.add(m)
      triangles += (m.geometry.getAttribute('position').count / 3) * stood.length
      sift = inView([m])
      balusters = m
    }
  }
  const making = make()
  let made = false

  const pools = (l: Bayshore['lamps'][number]) => {
    const [x, z] = armOf(l, ground)
    const high = l.base + l.height
    // The pool of light lies over the highest ground it falls on, or the kerb and the lawn would cut it.
    let on = -Infinity
    for (const [i, j] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) on = Math.max(on, ground.road(x + i, z + j) ?? ground.height(x + i, z + j))
    return { id: l.id, form: 'cobra', head: [x, high - 0.15 + lift, z], pool: [x, on + 0.15 + lift, z], reach: 1.35 * l.height } satisfies Lamp
  }
  let shown = -1
  return {
    group,
    /** Builds the next piece of the near form. True while more waits. */
    prepare() {
      if (!made) made = !!making.next().done
      return !made
    },
    /**
     * Shows what is worth drawing at so many pixels to the metre (`frame.sharp`): the far form until the near one is made
     * and close enough to tell from it. Says whether what is drawn changed. Without a frame it is the far form.
     */
    detail(frame: Frame | undefined, centre: T.Vector3) {
      const sharp = frame?.sharp ?? 0
      const close = made && sharp >= closeFrom
      const state = close ? (sharp >= balustersFrom ? 2 : 1) : 0
      let changed = state !== shown
      shown = state
      far.visible = !close
      near.visible = close
      if (!close) return changed
      for (const g of thinning) if (g.userData.thin(sharp)) changed = true
      if (bands) bands.visible = state === 1
      if (balusters) balusters.visible = state === 2
      if (state === 2 && sift?.(frame, centre)) changed = true
      return changed
    },
    trees: plantsOf(bay, ground).map((p) => ({ ...p, ground: p.ground + lift })),
    lamps: bay.lamps.map(pools) as Lamp[],
    patches,
    /** All the triangles of both forms, once both are made. */
    get triangles() {
      return triangles
    },
    dispose() {
      group.traverse((o) => o instanceof T.Mesh && o.geometry.dispose())
      balusters?.dispose()
      for (const m of [plain, matt, flat, turf]) m.dispose()
      slabs.dispose()
    },
  }
}
/** The one length of pipe rail: two pipes on posts. */
function rails(s: Sheet, bay: Bayshore) {
  for (const b of bay.balustrade) {
    if (b.kind === 'balustrade') continue
    const track = new Track(footOf(b))
    const n = Math.max(1, Math.round(track.long / 2.35))
    const at = Array.from({ length: n + 1 }, (_, i) => track.along((track.long * i) / n).p)
    at.forEach((p, i) => {
      s.bar(p, p2(p, b.height), 0.085, '#b8bbb6')
      if (i) for (const k of [0.52, 0.97]) s.bar(p2(at[i - 1], b.height * k), p2(p, b.height * k), 0.08, '#b8bbb6')
    })
  }
}
/** Where the ground of the landing is not known: a plain strip as high as the far land, inland of the boulevard. */
function apron(s: Sheet, ground: Ground, lift: number) {
  const { rows } = ground.south
  for (let i = 0; i + 1 < rows.length; i++) {
    const [a, b, c, d] = [ground.south.place(i, rows[i][7]), ground.south.place(i + 1, rows[i + 1][7]), ground.south.place(i + 1, rows[i + 1][7] + 40), ground.south.place(i, rows[i][7] + 40)]
    const y = farTop - lift
    s.quad([a[0], y, a[1]], [d[0], y, d[1]], [c[0], y, c[1]], [b[0], y, b[1]], farTone.land)
  }
}
export { bayAt }
