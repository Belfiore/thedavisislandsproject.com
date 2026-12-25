// The island's greenery: the trees, palms, shrubs and hedges, each kind with a form of its own.
// A form is modelled once and drawn many times over (one instanced mesh a form), turned, scaled,
// stretched and tinted plant by plant so that no two neighbours match.
//
// The trees are a record in part. Each one stands where the 2025 lidar found a crown, at the
// height, spread and lowest leaves it measured, and takes on some of the green the aerial shows
// there. Its kind is the survey's reading; where that says nothing, it is told from the crown's
// shape. The leaves and limbs themselves are drawn by code and are nobody's portrait. No tree is
// planted by rule any more: only the shrubs and hedges, which are too low for the lidar to tell
// (planting, below).
//
// Three things make a crown look like leaves and stay cheap. Its body is a few dark, smooth
// masses that cast its shadow and let no sky through. Over them lie cards of leaves cut out of one
// drawn sheet, and each card turns to face the eye, so none is ever seen edge on and the crown's
// outline is always leafy. And the cards are lit as rounded clumps of one crown, light on the side
// of the sky and dark in the valleys between the boughs.
import * as T from 'three'
import type { Grove } from '../content/scene'
import { welded } from './weld'

export type Kind = 'oak' | 'broadleaf' | 'sabal' | 'royal' | 'coconut' | 'queen' | 'date' | 'fan' | 'conifer' | 'crape' | 'mangrove' | 'flowering' | 'shrub' | 'hedge'
export type Plant = {
  kind: Kind
  /** Scene metres east and south. */
  x: number
  z: number
  /** Crowned trees and shrubs: the radius of the crown. Palms: the height. Hedges: the length. All in metres. */
  size: number
  /** Crowned trees and shrubs: the height, where it is known. Hedges: the height. */
  tall?: number
  /** Palms: the radius of the head, in metres, where it is known. */
  spread?: number
  /** Hedges: the width in metres, where it is known. */
  wide?: number
  /** The height of the lowest leaves in metres, where it is known. */
  base?: number
  /** The height of the ground it stands on, where that is not the island's own. */
  ground?: number
  /** The colour the aerial shows for this very crown, as a hex tone. */
  green?: string
  /** Radians about the vertical. */
  turn: number
  /** 0 to 1: where in its kind's range of greens this plant falls. */
  tone: number
  /** A tree surveyed by its trunk and not by its crown: the trunk stands at `x`, `z`, and the crown leans off it. */
  exact?: boolean
  /** Where the trunk stands, in metres east and south of the crown's middle, where the survey saw it apart. The tree leans from the one to the other. */
  foot?: [east: number, south: number]
}

/** A number from 0 to 1 that depends only on its arguments. */
export function chance(a: number, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

type V = [number, number, number]
type Cell = [u: number, v: number, wide: number, high: number]
/** The parts of the sheet (sheetBytes): its left half is the leaves (leafBytes), its right half the fronds. */
const cells = {
  boughs: [
    [0.006, 0.012, 0.238, 0.476],
    [0.256, 0.012, 0.238, 0.476],
    [0.006, 0.512, 0.238, 0.476],
  ] as Cell[],
  /** The fourth square has no clear air: a white strip for wood and whatever has a color of its own, and beside it the dapple of leaves on the masses inside a crown. */
  solid: [0.476, 0.75, 0, 0] as Cell,
  dapple: [0.258, 0.516, 0.184, 0.468] as Cell,
  /** Feathers run from the stem at the left to the tip at the right. */
  feather: [0.502, 0.008, 0.496, 0.234] as Cell,
  plume: [0.502, 0.258, 0.496, 0.234] as Cell,
  /** A fan and a conifer's bough run from the stem at the bottom to the tip at the top. */
  fan: [0.504, 0.508, 0.242, 0.484] as Cell,
  needles: [0.754, 0.508, 0.242, 0.484] as Cell,
}
function normal(x: number, y: number, z: number): V {
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}
const lerp = T.MathUtils.lerp,
  clamp = T.MathUtils.clamp
/** Where a place on a crown's inner mass reads the dapple: laid over it from above, and drawn up its sides. The crown is 1 from the middle to the rim. */
const dappled = ([x, y, z]: V): [number, number] => {
  const [u, v, wide, high] = cells.dapple
  return [u + wide * clamp(0.5 + (x + 0.6 * (y - 0.9)) / 3.6, 0, 1), v + high * clamp(0.5 + (z - 0.6 * (y - 0.9)) / 3.6, 0, 1)]
}
const hex = (h: string) => new T.Color(h)
/** A colour from a run of tones: 0 is the first, 1 the last. */
function ramp(tones: T.Color[], t: number) {
  const at = clamp(t, 0, 1) * (tones.length - 1),
    i = Math.min(tones.length - 2, Math.floor(at))
  return tones[i].clone().lerp(tones[i + 1], at - i)
}

/** How a form naturally stands, in crown radii: the height of its lowest leaves and of the whole plant. */
type Shape = { low: number; natural: number }
/**
 * Gathers triangles with a normal and a colour at each corner. Forms are drawn in crown radii: the
 * crown reaches 1 from the middle, and the tree stands as many radii tall as its kind naturally
 * does. `fit` then brings the drawing to exactly that reach and to the height its matrix expects.
 */
class Form {
  positions: number[] = []
  normals: number[] = []
  colours: number[] = []
  /** Where each corner reads the sheet. Anything that is not leaves reads its solid square. */
  uvs: number[] = []
  /**
   * Four numbers a corner. The first three are how far a card's corner lies from the card's middle on
   * screen: across, up when seen from above, and up when seen from the side. They are nothing for
   * what is not a card. The last says how much of the plant's own tint the corner takes: 1 for
   * leaves, 0 for wood.
   */
  leaves: number[] = []
  /** How many corners come before the first card: the trunk, limbs, hearts and fronds, which alone cast the shadow. */
  solid?: number
  /** Where the lowest leaves are, from 0 at the ground to the form's own height. Set by `fit`. */
  low = 0
  put(p: V, n: V, c: T.Color, u = cells.solid[0], v = cells.solid[1], leafy = 1, x = 0, flat = 0, up = 0) {
    this.positions.push(...p)
    this.normals.push(...n)
    this.colours.push(c.r, c.g, c.b)
    this.uvs.push(u, v)
    this.leaves.push(x, flat, up, leafy)
  }
  /**
   * A card of leaves about `c`: two triangles that the vertex shader spreads out facing the eye.
   * It is lit from `n`, the way its clump faces on the crown.
   */
  card(c: V, n: V, size: number, spin: number, bough: number, tone: T.Color, leafy = 1) {
    this.solid ??= this.positions.length / 3
    const [u, v, wide, high] = cells.boughs[bough]
    const cos = Math.cos(spin) * size,
      sin = Math.sin(spin) * size
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => ({ x: a * cos - b * sin, y: a * sin + b * cos, u: u + (a * 0.5 + 0.5) * wide, v: v + (b * 0.5 + 0.5) * high }))
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const q = corners[k]
      this.put(c, n, tone, q.u, q.v, leafy, q.x, q.y, q.y)
    }
  }
  /** A rounded mass of 20 triangles pulled a little out of shape, lit from above and dark underneath. */
  blob(at: V, radii: V, dark: T.Color, light: T.Color, seed: number, rough = 0.12, leafy = 1) {
    const ball = new T.IcosahedronGeometry(1, 0).getAttribute('position')
    const colour = new T.Color()
    const turn = chance(seed, 5) * Math.PI * 2,
      cos = Math.cos(turn),
      sin = Math.sin(turn)
    for (let i = 0; i < ball.count; i++) {
      const bx = ball.getX(i),
        bz = ball.getZ(i)
      const u: V = [bx * cos - bz * sin, ball.getY(i), bx * sin + bz * cos]
      // Corners shared by several triangles must move together, so the roughness is keyed to the corner's place.
      const bump = 1 + rough * (chance(Math.round(bx * 97) + seed * 7919, Math.round(u[1] * 97), Math.round(bz * 97)) * 2 - 1)
      // The underside of a crown is flatter than its top.
      const y = u[1] < 0 ? u[1] * 0.62 : u[1]
      const p: V = [at[0] + u[0] * radii[0] * bump, at[1] + y * radii[1] * bump, at[2] + u[2] * radii[2] * bump]
      this.put(p, normal(u[0] / radii[0], u[1] / radii[1], u[2] / radii[2]), colour.copy(dark).lerp(light, T.MathUtils.smoothstep(u[1], -0.55, 0.85)), ...dappled(p), leafy)
    }
  }
  /** A round stem through a run of points, as wide at each as `radii` says. */
  stem(points: V[], radii: number[], sides: number, colours: T.Color[], leafy = 0) {
    const ring = (i: number, k: number): [V, V] => {
      const a = (k / sides) * Math.PI * 2
      const n: V = [Math.cos(a), 0, Math.sin(a)]
      return [[points[i][0] + n[0] * radii[i], points[i][1], points[i][2] + n[2] * radii[i]], n]
    }
    for (let i = 0; i + 1 < points.length; i++)
      for (let k = 0; k < sides; k++) {
        const [a, na] = ring(i, k),
          [b, nb] = ring(i, k + 1),
          [c, nc] = ring(i + 1, k),
          [d, nd] = ring(i + 1, k + 1)
        const low = colours[Math.min(i, colours.length - 1)],
          high = colours[Math.min(i + 1, colours.length - 1)]
        for (const [p, n, tone] of [
          [a, na, low],
          [c, nc, high],
          [b, nb, low],
          [b, nb, low],
          [c, nc, high],
          [d, nd, high],
        ] as const)
          this.put(p, n, tone, undefined, undefined, leafy)
      }
  }
  /**
   * A frond: a strip along a curved rib, reading one frond of the sheet from stem to tip. `half` is
   * its half-width. With a `fold` the two sides hang from the rib by that much of their width, or
   * stand up from it if it is less than nothing; without one the strip is flat and half the cost.
   * It is lit partly as itself and partly as a piece of the round head about `heart`.
   */
  frond(rib: V[], half: number, cell: Cell, dark: T.Color, light: T.Color, heart: V, fold = 0, leafy = 1) {
    const [u, v, wide, high] = cell
    const feather = cell === cells.feather || cell === cells.plume
    const steps = rib.length - 1
    const seat = rib.map((p, i) => {
      const a = rib[Math.max(0, i - 1)],
        b = rib[Math.min(steps, i + 1)]
      const along = normal(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      // Across the blade: level, and square to the rib.
      const side = normal(along[2], 0, -along[0])
      let up = normal(along[1] * side[2] - along[2] * side[1], along[2] * side[0] - along[0] * side[2], along[0] * side[1] - along[1] * side[0])
      if (up[1] < 0) up = [-up[0], -up[1], -up[2]]
      const out = normal(p[0] - heart[0], p[1] - heart[1] + 0.35, p[2] - heart[2])
      const t = i / steps
      return { p, side, up, out, t, tone: dark.clone().lerp(light, Math.min(1, t * 1.25)) }
    })
    const corner = (k: (typeof seat)[number], way: number) => {
      const w = half * way
      const drop = Math.abs(w) * fold
      const p: V = [k.p[0] + k.side[0] * w - k.up[0] * drop, k.p[1] - k.up[1] * drop, k.p[2] + k.side[2] * w - k.up[2] * drop]
      const lean = way * Math.min(1, Math.abs(fold)) * Math.sign(fold || 1) * 0.7
      const n = normal(k.up[0] * 0.6 + k.side[0] * lean + k.out[0] * 0.5, k.up[1] * 0.6 + k.out[1] * 0.5, k.up[2] * 0.6 + k.side[2] * lean + k.out[2] * 0.5)
      const across = way * 0.5 + 0.5
      this.put(p, n, k.tone, feather ? u + k.t * wide : u + across * wide, feather ? v + across * high : v + k.t * high, leafy)
    }
    for (let i = 0; i < steps; i++)
      for (const [l, r] of fold ? [[-1, 0], [0, 1]] : [[-1, 1]]) {
        const [a, b] = [seat[i], seat[i + 1]]
        for (const [k, way] of [[a, l], [b, l], [a, r], [a, r], [b, l], [b, r]] as [typeof a, number][]) corner(k, way)
      }
  }
  /**
   * Brings the drawing to size: its leaves reach 1 from the middle, taken as the mean of the farthest
   * leaf in each of sixteen directions, its lowest leaves hang where its shape says, and its top
   * stands at `tall`. A card counts to where its leaves end, which is short of its corner. A frond is
   * laid out by the corners of its strip, and `seen` is how far its leaflets reach of that.
   */
  fit({ low, natural }: Shape, tall = 1, seen = 1) {
    const reach = new Array(16).fill(0) as number[]
    let top = low * 1.01
    const { positions: p, normals: m, leaves: l } = this
    for (let i = 0; i < p.length / 3; i++) {
      if (!l[i * 4 + 3]) continue
      const own = Math.hypot(l[i * 4], l[i * 4 + 1]) * 0.56
      const sector = Math.floor(((Math.atan2(p[i * 3 + 2], p[i * 3]) + Math.PI) / (Math.PI * 2)) * 15.999)
      reach[sector] = Math.max(reach[sector], Math.hypot(p[i * 3], p[i * 3 + 2]) + own)
      top = Math.max(top, p[i * 3 + 1] + own)
    }
    const found = reach.filter((v) => v > 0)
    const across = (found.reduce((n, v) => n + v, 0) / found.length || 1) * seen
    // The trunk and the crown are each brought to their own share of the height.
    this.low = (low / natural) * tall
    const under = tall / natural,
      over = (tall - this.low) / (top - low)
    for (let i = 0; i < p.length / 3; i++) {
      const y = p[i * 3 + 1],
        k = y < low ? under : over
      p[i * 3] /= across
      p[i * 3 + 1] = y < low ? y * under : tall - (top - y) * over
      p[i * 3 + 2] /= across
      const n = normal(m[i * 3] * across, m[i * 3 + 1] / k, m[i * 3 + 2] * across)
      for (const a of [0, 1, 2]) m[i * 3 + a] = n[a]
      l[i * 4] /= across
      l[i * 4 + 1] /= across
      l[i * 4 + 2] *= over
    }
    return this
  }
  /** Puts the cards in an order in which any number of the first ones lie evenly about the crown. */
  private shuffle() {
    const from = this.solid!,
      n = (this.positions.length / 3 - from) / 6
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => ((a * 0.618034) % 1) - ((b * 0.618034) % 1))
    for (const [list, per] of [[this.positions, 3], [this.normals, 3], [this.colours, 3], [this.uvs, 2], [this.leaves, 4]] as [number[], number][]) {
      const cards = list.splice(from * per)
      for (const i of order) list.push(...cards.slice(i * 6 * per, (i + 1) * 6 * per))
    }
  }
  geometry() {
    if (this.solid !== undefined) this.shuffle()
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uvs, 2))
    g.setAttribute('leaf', new T.Float32BufferAttribute(this.leaves, 4))
    if (this.solid !== undefined) g.userData.solid = this.solid
    return g
  }
  get triangles() {
    return this.positions.length / 9
  }
}

/**
 * The leaves of a live oak, from the shaded underside to the top of the crown: the tones of the
 * surveyed street trees of the Village (street/props.ts).
 */
export const oakLeaves = ['#334830', '#3d5932', '#4c6935', '#607b3c', '#6f8b43', '#80954b']
/** The greens of each kind, from the shade under the crown to the leaves in the sun. */
const greens = {
  // Live oaks are the grey olive of the aerial, no darker under the crown than its shade there.
  oak: ['#38442f', '#455537', '#55683f', '#697c48', '#7f8f56', '#98a56a'],
  broadleaf: ['#3c4830', '#4a5936', '#5d6c3e', '#748149', '#8c9658', '#a5ab6d'],
  crape: ['#33472b', '#445e33', '#5a773d', '#738f4b', '#8ba55c', '#a3b873'],
  mangrove: ['#26392a', '#304a33', '#3d5c3a', '#4f7042', '#66884f', '#87a467'],
  flowering: ['#364a2d', '#455d35', '#58733e', '#6d8948', '#839f56', '#9ab36b'],
  cypress: ['#26392b', '#314a34', '#3f5c3d', '#506f49', '#628256', '#779566'],
  norfolk: ['#1f3428', '#2b4934', '#3a5f40', '#4d754c', '#648a5b', '#7d9f6e'],
  shrub: ['#3a4a2f', '#495c37', '#5d7040', '#73854b', '#8a995a', '#a2ad6f'],
  hedge: ['#33452e', '#405434', '#52673c', '#667b46', '#7c8e54', '#94a266'],
  sabal: ['#24361f', '#3e532f', '#5b7143', '#7c8e58'],
  royal: ['#254023', '#3d6234', '#578142', '#84a65f'],
  coconut: ['#364d29', '#4c6533', '#698045', '#8c9b5a'],
  queen: ['#2a4024', '#456030', '#637f42', '#8ca35b'],
  date: ['#33493a', '#4b6349', '#69805c', '#92a578'],
  fan: ['#2b3d23', '#485d32', '#697f47', '#8d9d60'],
}
const bark = { oak: '#67645a', smooth: '#85827a', crape: '#9c917f', root: '#625a4d', sabal: '#7f7867', royal: '#c8c6b9', palm: '#8c887c', date: '#75685a', conifer: '#5c564a', thatch: '#86795f' }
/** The flowers a flowering tree may carry, one form each: royal poinciana, golden tabebuia, and the pinks of tabebuia and bougainvillea. */
const flowers = [
  ['#b8381f', '#d9502b', '#ea7440'],
  ['#c99a1f', '#e2b937', '#f0d266'],
  ['#a83a72', '#c95590', '#dd86b0'],
]

/** One mass of leaves in a crown: its middle and its half-widths, in crown radii. */
type Lobe = { at: V; r: V }
/** A ring of `count` lobes `out` from the middle and `high` up, each about `wide` across and `deep` tall, none quite like the next. */
function ring(count: number, out: number, high: number, wide: number, deep: number, seed: number, loose = 1): Lobe[] {
  return Array.from({ length: count }, (_, i) => {
    const h = (k: number) => (chance(seed, i, k) * 2 - 1) * loose
    const angle = ((i + 0.32 * h(1)) / count) * Math.PI * 2 + seed
    const far = out * (1 + 0.16 * h(2)),
      size = 1 + 0.2 * h(4)
    return { at: [Math.cos(angle) * far, high + 0.13 * h(3), Math.sin(angle) * far] as V, r: [wide * size, deep * size, wide * size] as V }
  })
}
type Crown = {
  lobes: Lobe[]
  /** The height of the lowest leaves as drawn. */
  low: number
  tones: string[]
  /** How many cards lie on the crown, and their half-width: near the eye, and from afar. */
  cards: [near: number, far: number]
  size: [near: number, far: number]
  /** How many sides and storeys its dark body has when it is drawn from afar; near the eye each lobe has a heart of its own. */
  body: [sides: number, storeys: number]
  /** The tones of its flowers, and the share of the crown's top they cover. */
  bloom?: { tones: string[]; share: number }
  seed: number
}
/** How deep a point lies inside a lobe: under 1 is inside it. */
const within = (p: V, { at, r }: Lobe) => Math.hypot((p[0] - at[0]) / r[0], (p[1] - at[1]) / r[1], (p[2] - at[2]) / r[2])
/**
 * The body of a crown seen from afar: one smooth skin drawn round all of its lobes, that goes in
 * where they part and out where they swell. It keeps the sky out of the crown and gives it a
 * shadow with the crown's own outline, for a few dozen triangles.
 */
function body(form: Form, { lobes, low, body: [sides, storeys] }: Crown, dark: T.Color, light: T.Color) {
  // The skin is highest over the middle, and there it stays under the leaves of whichever lobes meet above the trunk.
  const crest = lobes.reduce((most, { at, r }) => Math.max(most, at[1] + r[1] * 0.72 * Math.sqrt(Math.max(0, 1 - (at[0] * at[0] + at[2] * at[2]) / (r[0] * r[0])))), 0)
  const top = Math.min(crest, Math.max(...lobes.map(({ at, r }) => at[1] + r[1] * 0.72)))
  const floor = low + 0.1 * (top - low)
  const middle = lerp(floor, top, 0.4)
  // A tall body shows more of its side between the leaves, so it stands farther in.
  const snug = storeys > 1 ? 0.75 : 0.84
  type Point = { p: V; n: V; c: T.Color }
  const point = (p: V, up: number): Point => ({ p, n: normal(p[0], p[1] - middle + up, p[2]), c: dark.clone().lerp(light, clamp((p[1] - floor) / (top - floor), 0, 1)) })
  const rows = Array.from({ length: storeys }, (_, row) => {
    const y = lerp(floor, top, storeys > 1 ? 0.24 + (0.5 * row) / (storeys - 1) : 0.42)
    return Array.from({ length: sides }, (_, k) => {
      const a = ((k + row * 0.5) / sides) * Math.PI * 2,
        cos = Math.cos(a),
        sin = Math.sin(a)
      // The farthest any lobe reaches this way at this height, drawn in a little so that the leaves cover it.
      const far = lobes.reduce((most, { at, r }) => {
        const level = Math.min(0.9, Math.abs(y - at[1]) / (r[1] * 1.25))
        const wide = r[0] * Math.sqrt(1 - level * level)
        const along = at[0] * cos + at[2] * sin,
          off = at[0] * sin - at[2] * cos
        return Math.abs(off) < wide ? Math.max(most, along + Math.sqrt(wide * wide - off * off)) : most
      }, 0.24)
      return point([cos * far * snug, y, sin * far * snug], 0.12)
    })
  })
  const put = (...points: Point[]) => points.forEach(({ p, n, c }) => form.put(p, n, c, ...dappled(p)))
  const cap = point([0, top, 0], 1),
    foot = point([0, floor, 0], -1)
  for (let k = 0; k < sides; k++) {
    const next = (k + 1) % sides
    put(rows[storeys - 1][k], cap, rows[storeys - 1][next])
    put(rows[0][k], rows[0][next], foot)
    for (let row = 0; row + 1 < storeys; row++) {
      const [a, b, c, d] = [rows[row][k], rows[row][next], rows[row + 1][k], rows[row + 1][next]]
      put(a, c, b)
      put(b, c, d)
    }
  }
}
/**
 * Dresses a crown in leaves: hearts inside it, and a shell of cards spread evenly over the outside
 * of its lobes. A card's green says where it sits: light on top of a lobe that stands clear, dark
 * down between two lobes and under the crown. Those valleys are what makes a crown read as boughs
 * and not as one ball.
 */
function dress(form: Form, crown: Crown, near: boolean) {
  const { lobes, seed } = crown
  const tones = crown.tones.map(hex)
  const top = Math.max(...lobes.map((l) => l.at[1] + l.r[1]))
  const middle: V = [0, lerp(crown.low, top, 0.35), 0]
  if (near) for (const [i, { at, r }] of lobes.entries()) form.blob(at, [r[0] * 0.8, r[1] * 0.8, r[2] * 0.8], tones[0].clone().lerp(tones[1], 0.5), tones[1].clone().lerp(tones[2], 0.5), seed + i)
  else body(form, crown, tones[0].clone().lerp(tones[1], 0.4), tones[1].clone().lerp(tones[2], 0.4))
  const count = crown.cards[near ? 0 : 1],
    size = crown.size[near ? 0 : 1]
  type Seat = { c: V; n: V; lobe: number; ny: number; key: number }
  const seats: Seat[] = []
  // The cards of each lobe wind down it from the top. Those that fall inside another lobe, or on the crown's
  // floor, are left out, and the winding is drawn closer until there are enough.
  const area = lobes.map(({ r }) => r[0] * (r[0] + r[1]))
  for (let dense = count; seats.length < count && dense < count * 12; dense *= 1.12) {
    seats.length = 0
    for (const [i, lobe] of lobes.entries()) {
      const n = Math.max(5, Math.round((dense * area[i]) / area.reduce((a, b) => a + b, 0)))
      for (let k = 0; k < n; k++) {
        const ny = 1 - ((k + 0.35 + 0.3 * chance(seed + i, k, 1)) / n) * 1.42,
          around = k * 2.399963 + 0.7 * chance(seed + i, k, 2) + i * 1.7,
          flat = Math.sqrt(Math.max(0, 1 - ny * ny))
        const u: V = [flat * Math.cos(around), ny, flat * Math.sin(around)]
        // Each card stands with its leaves a little proud of the lobe.
        const lift = (near ? 0.86 : 0.74) + 0.16 * chance(seed + i, k, 3)
        const c: V = [lobe.at[0] + u[0] * lobe.r[0] * lift, lobe.at[1] + u[1] * lobe.r[1] * lift * (u[1] < 0 ? 0.7 : 1), lobe.at[2] + u[2] * lobe.r[2] * lift]
        if (c[1] < crown.low + size * 0.4 || lobes.some((other, j) => j !== i && within(c, other) < 0.8)) continue
        seats.push({ c, n: normal(u[0] / lobe.r[0], u[1] / lobe.r[1], u[2] / lobe.r[2]), lobe: i, ny, key: chance(seed + i, k, 4) })
      }
    }
  }
  // A few too many: the ones let go are scattered, so no lobe is left bare.
  const kept = [...seats].sort((a, b) => a.key - b.key).slice(0, count)
  // The highest are drawn first. Seen from above they then hide the rest before those are painted.
  kept.sort((a, b) => b.c[1] - a.c[1])
  const petals = crown.bloom?.tones.map(hex)
  for (const { c, n, lobe, ny, key } of kept) {
    const crowded = lobes.reduce((sum, other, j) => (j === lobe ? sum : sum + Math.max(0, 1.45 - within(c, other)) * (other.at[1] + other.r[1] * 0.5 > c[1] ? 1 : 0.4)), 0)
    const height = clamp((c[1] - crown.low) / (top - crown.low), 0, 1)
    // One card in eight is a hollow where the shade inside the crown shows through.
    const grain = chance(seed + lobe, Math.round(key * 9973), 8)
    const light = (near ? 0.3 : 0.32) + 0.25 * Math.pow(height, 0.7) + 0.27 * Math.max(0, ny) - 0.55 * Math.min(0.8, crowded) + (near ? 0.26 : 0.2) * (grain - 0.35) - (grain < 0.12 ? 0.24 : 0) + 0.14 * (chance(seed, lobe, 9) - 0.5)
    const spin = key * 71,
      bough = Math.floor(chance(seed + lobe, Math.round(key * 9973), 5) * 3)
    const wide = size * (0.82 + 0.36 * chance(seed + lobe, Math.round(key * 9973), 6))
    const out = normal(c[0] - middle[0], (c[1] - middle[1]) * 1.2, c[2] - middle[2])
    const face = normal(n[0] * 0.6 + out[0] * 0.4, n[1] * 0.6 + out[1] * 0.4 + 0.12, n[2] * 0.6 + out[2] * 0.4)
    // Flowers come in drifts: most of one bough, little of the next.
    const drift = chance(seed, lobe, 11) * 0.5 + chance(seed + lobe, Math.round(key * 9973), 7) * 0.5
    const flower = petals && ny > 0.1 && height > 0.35 && drift < crown.bloom!.share
    form.card(c, face, flower ? wide * 0.74 : wide, spin, bough, flower ? ramp(petals, light + 0.1) : ramp(tones, Math.min(0.84, light)), flower ? 0.2 : 1)
  }
}
/** Limbs from the head of the trunk out into the lobes, each bending up as it goes. */
function limbs(form: Form, from: V, to: Lobe[], thick: number, wood: T.Color, near: boolean) {
  for (const { at, r } of to) {
    const end: V = [at[0] * 0.92, at[1] - r[1] * 0.1, at[2] * 0.92]
    const knee: V = [lerp(from[0], end[0], 0.5), lerp(from[1], end[1], 0.36), lerp(from[2], end[2], 0.5)]
    const lit = wood.clone().multiplyScalar(1.12)
    form.stem(near ? [from, knee, end] : [from, end], near ? [thick, thick * 0.66, thick * 0.28] : [thick, thick * 0.4], 3, [wood, lit, wood])
  }
}

/** The height a form is modelled at, which its matrix brings to the plant's own (placing). An oak's is its height for a crown of 1. */
const tallOf = (kind: Kind) => (kind === 'oak' ? 1.62 : 1)
/** How each form of each kind naturally stands. */
const shapes: Record<Kind, Shape[]> = {
  oak: [
    { low: 0.44, natural: 1.34 },
    { low: 0.5, natural: 1.66 },
    { low: 0.74, natural: 2.55 },
    { low: 0.5, natural: 1.58 },
  ],
  broadleaf: [
    { low: 0.66, natural: 2.12 },
    { low: 0.6, natural: 2.72 },
    { low: 0.7, natural: 2.2 },
  ],
  sabal: [
    { low: 3.5, natural: 5.1 },
    { low: 4, natural: 5.6 },
  ],
  royal: [{ low: 3.95, natural: 5.05 }],
  coconut: [
    { low: 2.75, natural: 4.2 },
    { low: 2.35, natural: 3.8 },
  ],
  queen: [{ low: 3.1, natural: 4.35 }],
  date: [{ low: 1.95, natural: 3.45 }],
  fan: [{ low: 8.7, natural: 10.3 }],
  conifer: [
    { low: 0.6, natural: 4.6 },
    { low: 0.3, natural: 6.4 },
    { low: 0.35, natural: 7.2 },
  ],
  crape: [{ low: 1.3, natural: 2.5 }],
  mangrove: [
    { low: 0.1, natural: 1.15 },
    { low: 0.1, natural: 1.1 },
  ],
  flowering: [
    { low: 0.78, natural: 2.04 },
    { low: 0.78, natural: 2.04 },
    { low: 0.78, natural: 2.04 },
  ],
  shrub: [
    { low: 0.04, natural: 1.1 },
    { low: 0.04, natural: 1.1 },
  ],
  hedge: [{ low: 0, natural: 1 }],
}

/**
 * A live oak: a short thick trunk that forks well under the leaves, limbs reaching out low, and a broad dome of several boughs at
 * uneven heights with shade between them. There are four: a wide old dome, a lopsided one with a
 * high shoulder, an upright young tree, and an open one whose boughs stand apart with daylight
 * between them, chosen by the crown's own shape (formFor).
 */
export function oak(near: boolean, which = 0) {
  const form = new Form()
  const wood = hex(bark.oak),
    dark = wood.clone().multiplyScalar(0.78)
  const crowns: (Omit<Crown, 'tones' | 'cards' | 'size'> & { fork: number; thick: number; reach: number })[] = [
    {
      lobes: [...ring(7, 0.62, 0.72, 0.36, 0.27, 3), ...ring(4, 0.3, 0.98, 0.36, 0.27, 8), { at: [0.05, 1.1, -0.06], r: [0.3, 0.22, 0.3] }],
      body: [14, 1],
      low: 0.44,
      fork: 0.23,
      thick: 0.1,
      reach: 7,
      seed: 31,
    },
    {
      lobes: [...ring(6, 0.6, 0.86, 0.38, 0.32, 5, 1.3), { at: [0.3, 1.3, 0.16], r: [0.42, 0.34, 0.42] }, { at: [-0.22, 1.12, -0.24], r: [0.38, 0.32, 0.38] }, { at: [-0.3, 1.0, 0.34], r: [0.32, 0.28, 0.32] }, { at: [0.12, 1.06, -0.46], r: [0.3, 0.25, 0.3] }],
      body: [14, 1],
      low: 0.5,
      fork: 0.26,
      thick: 0.105,
      reach: 6,
      seed: 57,
    },
    {
      lobes: [...ring(5, 0.5, 1.15, 0.46, 0.42, 2), ...ring(4, 0.4, 1.72, 0.44, 0.42, 6), { at: [0.06, 2.12, 0.04], r: [0.4, 0.4, 0.4] }],
      body: [8, 2],
      low: 0.74,
      fork: 0.46,
      thick: 0.092,
      reach: 5,
      seed: 83,
    },
    {
      lobes: [
        { at: [-0.3, 1.0, -0.2], r: [0.42, 0.31, 0.38] },
        { at: [0.34, 1.14, -0.3], r: [0.37, 0.28, 0.32] },
        { at: [0.54, 0.86, 0.24], r: [0.33, 0.24, 0.39] },
        { at: [-0.12, 1.08, 0.4], r: [0.38, 0.28, 0.3] },
        { at: [-0.66, 0.76, 0.26], r: [0.3, 0.2, 0.3] },
        { at: [0.04, 0.8, -0.74], r: [0.31, 0.2, 0.25] },
        { at: [-0.62, 0.82, -0.52], r: [0.25, 0.18, 0.27] },
        { at: [0.76, 0.72, -0.2], r: [0.25, 0.17, 0.22] },
        { at: [0.2, 0.74, 0.76], r: [0.27, 0.17, 0.22] },
        { at: [0.08, 1.36, 0.02], r: [0.27, 0.21, 0.29] },
      ],
      body: [14, 1],
      low: 0.5,
      fork: 0.25,
      thick: 0.1,
      reach: 9,
      seed: 97,
    },
  ]
  const o = crowns[which % crowns.length]
  const { fork, thick } = o
  const foot: V = [0, 0, 0],
    head: V = [0.02, fork, 0.01]
  if (near) form.stem([foot, [0.012, fork * 0.3, 0.004], head], [thick * 1.5, thick, thick * 0.86], 6, [dark, wood, wood])
  else form.stem([foot, head], [thick * 1.1, thick * 0.86], 3, [dark, wood])
  limbs(form, [0.02, fork * 0.92, 0.01], o.lobes.slice(0, near ? o.reach : 0), thick * 0.62, wood, near)
  dress(form, { ...o, tones: greens.oak, cards: [276, which % 4 === 2 ? 58 : 52], size: [which % 4 === 3 ? 0.164 : 0.178, 0.28] }, near)
  return form.fit(shapes.oak[which % 4], tallOf('oak'))
}

/** A broadleaf tree that is not an oak: rounder, more upright, one dense crown on a clear trunk. */
function broadleaf(near: boolean, which = 0) {
  const form = new Form()
  const wood = hex(bark.smooth)
  const o = [
    {
      lobes: [{ at: [0, 1.36, 0] as V, r: [0.72, 0.68, 0.72] as V }, ...ring(6, 0.5, 1.08, 0.44, 0.44, 11), ...ring(3, 0.34, 1.66, 0.42, 0.38, 14)],
      body: [9, 2],
      low: 0.66,
      seed: 111,
    },
    {
      lobes: [{ at: [0.04, 1.5, 0] as V, r: [0.72, 0.8, 0.72] as V }, ...ring(5, 0.52, 1.1, 0.46, 0.46, 17), ...ring(4, 0.42, 1.82, 0.42, 0.44, 19), { at: [-0.1, 2.3, 0.06] as V, r: [0.38, 0.42, 0.38] as V }],
      body: [9, 2],
      low: 0.6,
      seed: 137,
    },
    {
      // A loose crown on forked limbs: camphor, elm and the like, never one ball.
      lobes: [
        { at: [0.1, 1.62, -0.12] as V, r: [0.5, 0.44, 0.48] as V },
        { at: [-0.44, 1.3, 0.2] as V, r: [0.42, 0.36, 0.46] as V },
        { at: [0.5, 1.2, 0.3] as V, r: [0.4, 0.34, 0.36] as V },
        { at: [0.42, 1.08, -0.5] as V, r: [0.36, 0.3, 0.38] as V },
        { at: [-0.4, 1.0, -0.52] as V, r: [0.38, 0.3, 0.34] as V },
        { at: [-0.02, 1.02, 0.66] as V, r: [0.34, 0.26, 0.28] as V },
        { at: [-0.2, 1.9, 0.18] as V, r: [0.32, 0.28, 0.34] as V },
      ],
      body: [9, 2],
      low: 0.7,
      seed: 151,
    },
  ][which % 3] as Omit<Crown, 'tones' | 'cards' | 'size'>
  form.stem(
    [
      [0, 0, 0],
      [0.01, 0.4, 0],
      [0, 0.9, 0.01],
    ],
    [0.1, 0.066, 0.05],
    near ? 6 : 3,
    [wood.clone().multiplyScalar(0.8), wood, wood],
  )
  if (near) limbs(form, [0, 0.6, 0], o.lobes.slice(1, 6), 0.04, wood, near)
  dress(form, { ...o, tones: greens.broadleaf, cards: [230, 50], size: [0.185, 0.31] }, near)
  return form.fit(shapes.broadleaf[which % 3])
}

/** A crape myrtle: many thin pale stems spreading from one foot like a vase, and a light crown over them. */
function crape(near: boolean) {
  const form = new Form()
  const wood = hex(bark.crape)
  const lobes = [...ring(6, 0.56, 1.72, 0.36, 0.4, 23), ...ring(3, 0.26, 2.08, 0.36, 0.38, 29)]
  const stems = near ? 7 : 4
  for (let i = 0; i < stems; i++) {
    const { at } = lobes[near ? i : i * 2]
    const foot: V = [at[0] * 0.12, 0, at[2] * 0.12],
      end: V = [at[0] * 0.86, at[1] - 0.06, at[2] * 0.86]
    const knee: V = [lerp(foot[0], end[0], 0.3), 0.86, lerp(foot[2], end[2], 0.3)]
    form.stem([foot, knee, end], [0.04, 0.032, 0.014], 3, [wood.clone().multiplyScalar(0.86), wood, wood.clone().multiplyScalar(1.08)])
  }
  dress(form, { lobes, body: [10, 1], low: 1.3, tones: greens.crape, cards: [170, 34], size: [0.19, 0.31], seed: 151 }, near)
  return form.fit(shapes.crape[0])
}

/** A mangrove: a low, dense, dark mound of glossy leaves right down to the water, on prop roots that arch out from its foot. */
function mangrove(near: boolean, which = 0) {
  const form = new Form()
  const wood = hex(bark.root)
  const lobes = [
    [...ring(7, 0.62, 0.36, 0.38, 0.32, 37), ...ring(4, 0.32, 0.66, 0.4, 0.34, 41), { at: [0.05, 0.84, 0.05] as V, r: [0.36, 0.3, 0.36] as V }],
    [...ring(6, 0.6, 0.38, 0.42, 0.34, 43, 1.4), ...ring(3, 0.3, 0.74, 0.42, 0.36, 47, 1.4)],
  ][which % 2]
  const roots = near ? 13 : 7
  for (let i = 0; i < roots; i++) {
    const a = i * 2.399963 + which,
      far = 0.78 + 0.2 * chance(i, 211 + which)
    const out = (k: number, y: number): V => [Math.cos(a) * far * k, y, Math.sin(a) * far * k]
    form.stem(near ? [out(1.04, 0), out(0.92, 0.17), out(0.55, 0.3)] : [out(1.04, 0), out(0.7, 0.26)], near ? [0.013, 0.014, 0.018] : [0.018, 0.02], 3, [wood.clone().multiplyScalar(0.8), wood])
  }
  dress(form, { lobes, body: [12, 1], low: 0.08, tones: greens.mangrove, cards: [230, 36], size: [0.18, 0.31], seed: 173 + which }, near)
  return form.fit(shapes.mangrove[which % 2])
}

/** A flowering tree: a wide umbrella on limbs that spread like its ribs, its flowers over the green. */
function flowering(near: boolean, which = 0) {
  const form = new Form()
  const wood = hex(bark.smooth)
  const seed = 197 + which * 7
  const lobes = [...ring(7, 0.66, 1.2, 0.36, 0.3, seed), ...ring(4, 0.34, 1.52, 0.36, 0.32, seed + 1), { at: [0.03, 1.74, 0] as V, r: [0.34, 0.3, 0.34] as V }]
  form.stem(
    [
      [0, 0, 0],
      [0.02, 0.52, 0.01],
    ],
    [0.085, 0.06],
    near ? 6 : 3,
    [wood.clone().multiplyScalar(0.8), wood],
  )
  limbs(form, [0.02, 0.48, 0.01], lobes.slice(0, near ? 7 : 3), 0.042, wood, near)
  dress(form, { lobes, body: [12, 1], low: 0.78, tones: greens.flowering, cards: [220, 48], size: [0.18, 0.29], bloom: { tones: flowers[which % 3], share: [0.56, 0.62, 0.52][which % 3] }, seed }, near)
  return form.fit(shapes.flowering[which % 3])
}

/** A conifer: the Norfolk pine with its flat tiers of boughs, or a narrow cypress where the crown is slender. */
function conifer(near: boolean, which = 0) {
  const form = new Form()
  const wood = hex(bark.conifer)
  // Australian pine: a tall trunk and curtains of jointed needles that hang, not a broad crown.
  if (which === 2) {
    const tones = greens.norfolk.map(hex)
    const top = 7.2
    form.stem([[0, 0, 0], [0.02, 2.4, 0], [0, top - 0.2, 0]], [0.07, 0.045, 0.012], near ? 6 : 3, [wood])
    const sprays = near ? 18 : 10
    for (let i = 0; i < sprays; i++) {
      const t = i / (sprays - 1)
      const y = lerp(1.1, top - 0.15, t)
      const a = i * 2.399963
      const reach = 0.38 + 0.22 * (1 - t)
      const line = rib([0, y, 0], a, -0.15, reach, 0.85, near ? 3 : 2)
      form.frond(line, reach * (near ? 0.28 : 0.34), cells.needles, ramp(tones, 0.15), ramp(tones, 0.7), [0, y - 0.8, 0], near ? 0.28 : 0)
    }
    return form.fit(shapes.conifer[2], 1, 0.92)
  }
  if (which % 2) {
    const lobes: Lobe[] = [0.7, 1.5, 2.5, 3.6, 4.7, 5.6].flatMap((y, i) => {
      const w = [0.62, 0.72, 0.68, 0.56, 0.4, 0.22][i]
      return i < 5 ? ring(2, w * 0.36, y, w * 0.74, 0.86, 60 + i) : [{ at: [0, y, 0] as V, r: [w, 0.8, w] as V }]
    })
    form.stem([[0, 0, 0], [0, 0.8, 0]], [0.13, 0.1], near ? 5 : 3, [wood])
    dress(form, { lobes, body: [6, 2], low: 0.3, tones: greens.cypress, cards: [200, 50], size: [0.27, 0.46], seed: 223 }, near)
    return form.fit(shapes.conifer[1])
  }
  const tones = greens.norfolk.map(hex)
  const top = 4.6
  form.stem([[0, 0, 0], [0, 2.2, 0], [0, top - 0.12, 0]], [0.075, 0.055, 0.012], near ? 6 : 3, [wood])
  const tiers = near ? 11 : 8,
    boughs = near ? 6 : 5
  for (let i = tiers - 1; i >= 0; i--) {
    const t = i / (tiers - 1),
      y = lerp(0.72, top - 0.2, Math.pow(t, 0.92)),
      reach = Math.pow(1 - t, 0.72) * 0.94 + 0.1
    for (let k = 0; k < boughs; k++) {
      const a = ((k + (i % 2) * 0.5 + 0.22 * chance(i, k, 231)) / boughs) * Math.PI * 2
      const long = reach * (0.9 + 0.2 * chance(i, k, 232))
      const line = rib([0, y, 0], a, 0.16, long, 0.42, near ? 2 : 1)
      form.frond(line, long * (near ? 0.36 : 0.44), cells.needles, ramp(tones, 0.1 + 0.3 * t), ramp(tones, 0.55 + 0.4 * t + 0.15 * (chance(i, k, 233) - 0.5)), [0, y - 0.6, 0], near ? 0.32 : 0)
    }
  }
  return form.fit(shapes.conifer[0], 1, 0.9)
}

/** The rib of a frond leaving `from` at an angle above the level and arching over as it goes. */
function rib(from: V, around: number, rise: number, length: number, droop: number, steps: number): V[] {
  const points: V[] = [from]
  const step = length / steps
  let [x, y, z] = from
  for (let i = 0; i < steps; i++) {
    // The pitch halfway along this step, so that a frond of few steps ends where one of many does.
    const pitch = rise - (droop * (i + 0.5)) / steps
    x += Math.cos(around) * Math.cos(pitch) * step
    z += Math.sin(around) * Math.cos(pitch) * step
    y += Math.sin(pitch) * step
    points.push([x, y, z])
  }
  return points
}
type Palm = {
  /** How many fronds near the eye and from afar, and into how many lengths each is bent. */
  fronds: [near: number, far: number]
  steps: [near: number, far: number]
  /** The angle above the level of the highest frond and of the lowest, how long they are and how far they arch over. */
  rise: [highest: number, lowest: number]
  long: number
  droop: number
  half: [near: number, far: number]
  cell: Cell
  fold: [near: number, far: number]
  tones: string[]
  /** How far one frond is lighter or darker than the next, as a share of the tones. */
  uneven: number
  seed: number
}
/** The head of a palm: fronds wound evenly round the bud from the upright spear to the ones that hang. */
function head(form: Form, at: V, palm: Palm, near: boolean) {
  const n = near ? 0 : 1
  const tones = palm.tones.map(hex)
  const count = palm.fronds[n]
  for (let i = 0; i < count; i++) {
    const h = (k: number) => chance(palm.seed + i, k, 241)
    const t = i / (count - 1),
      around = i * 2.399963 + 0.35 * h(1)
    const rise = lerp(palm.rise[0], palm.rise[1], Math.pow(t, 0.85)) + 0.16 * (h(2) - 0.5)
    const line = rib(at, around, rise, palm.long * (0.88 + 0.2 * h(3)), palm.droop * (0.85 + 0.3 * h(4)), palm.steps[n])
    // The young fronds in the middle are the lightest, and the old ones underneath are in shade.
    const light = 1 - 0.6 * t + palm.uneven * (h(5) - 0.5)
    form.frond(line, palm.half[n], palm.cell, ramp(tones, light - 0.55), ramp(tones, light), at, palm.fold[n])
  }
}

/** A sabal (cabbage) palm: a rough trunk that may lean a little and a round ball of stiff fans, with the old ones hanging under it. */
function sabal(near: boolean, which = 0) {
  const form = new Form()
  const wood = hex(bark.sabal),
    dead = hex(bark.thatch)
  const top = which % 2 ? 4.6 : 4.1,
    lean = which % 2 ? 0.34 : 0.1
  const steps = near ? 8 : 2
  const line = Array.from({ length: steps + 1 }, (_, i): V => {
    const t = i / steps
    return [-lean * Math.pow(1 - t, 1.6), top * t, 0.12 * lean * Math.sin(t * Math.PI)]
  })
  // The stubs of old leaves leave the trunk rough: its rings are thick and thin by turns.
  form.stem(line, line.map((_, i) => (near ? 0.105 + (i % 2 ? 0.014 : -0.008) + (i === steps ? 0.03 : 0) : 0.105)), near ? 6 : 3, near ? line.map((_, i) => wood.clone().multiplyScalar(i % 2 ? 1.06 : 0.82)) : [wood.clone().multiplyScalar(0.85), wood])
  const at = line[steps]
  for (let i = 0; i < (near ? 9 : 3); i++) {
    const a = i * 2.399963 + 1
    form.frond(rib(at, a, -0.95, 0.62 + 0.14 * chance(i, 251), 0.5, near ? 2 : 1), 0.26, cells.fan, dead.clone().multiplyScalar(0.6), dead, at, 0, 0)
  }
  form.blob([at[0], at[1] + 0.12, at[2]], [0.28, 0.24, 0.28], hex(greens.sabal[0]).multiplyScalar(0.7), hex(greens.sabal[2]), 5)
  head(form, [at[0], at[1] + 0.12, at[2]], { fronds: [28, 18], steps: [2, 2], rise: [1.4, -0.95], long: 1, droop: 0.5, half: [0.31, 0.34], cell: cells.fan, fold: [0.3, 0], tones: greens.sabal, uneven: 0.42, seed: 261 + which * 40 }, near)
  return form.fit(shapes.sabal[which % 2], 1, 0.89)
}

/** A Washington fan palm: a very tall thin trunk, a small tight head of fans, and a brown skirt of dead ones under it. */
function fan(near: boolean) {
  const form = new Form()
  const wood = hex(bark.palm),
    dead = hex(bark.thatch)
  const top = 9.4
  form.stem([[-0.12, 0, 0], [-0.08, 0.5, 0], [0.03, top * 0.55, 0], [0, top, 0]], [0.24, 0.15, 0.115, 0.1], near ? 7 : 3, [wood.clone().multiplyScalar(0.8), wood, wood])
  const at: V = [0, top, 0]
  form.stem([[0, top - 1.5, 0], [0, top - 1.1, 0], [0, top - 0.3, 0]], [0.12, 0.3, 0.32], near ? 7 : 4, [dead.clone().multiplyScalar(0.6), dead.clone().multiplyScalar(0.78), dead.clone().multiplyScalar(0.9)])
  form.blob([0, top - 0.12, 0], [0.34, 0.3, 0.34], hex(greens.fan[0]).multiplyScalar(0.7), hex(greens.fan[2]), 13)
  if (near)
    for (let i = 0; i < 14; i++) form.frond(rib([0, top - 0.3 - (i % 3) * 0.3, 0], i * 2.399963, -0.75, 0.86, 0.75, 2), 0.24, cells.fan, dead.clone().multiplyScalar(0.55), dead, at, 0, 0)
  head(form, at, { fronds: [26, 16], steps: [2, 2], rise: [1.4, -0.7], long: 1, droop: 0.45, half: [0.31, 0.35], cell: cells.fan, fold: [0.3, 0], tones: greens.fan, uneven: 0.46, seed: 331 }, near)
  return form.fit(shapes.fan[0], 1, 0.89)
}

/** A royal palm: a smooth pale column a little swollen in the middle, a green crownshaft, and long feathered fronds that arch out from its tip. */
function royal(near: boolean) {
  const form = new Form()
  const wood = hex(bark.royal),
    shaft = hex('#6f9a55')
  const top = 4.5
  form.stem(near ? [[0, 0, 0], [0, 0.18, 0], [0, 1.9, 0], [0, 3.76, 0]] : [[0, 0, 0], [0, 3.76, 0]], near ? [0.13, 0.095, 0.105, 0.075] : [0.11, 0.08], near ? 8 : 4, [wood.clone().multiplyScalar(0.82), wood])
  // The crownshaft starts a little wider than the column under it.
  form.stem(near ? [[0, 3.74, 0], [0, 4.3, 0], [0, top, 0]] : [[0, 3.74, 0], [0, top, 0]], near ? [0.094, 0.066, 0.03] : [0.094, 0.045], near ? 8 : 4, [shaft, shaft.clone().multiplyScalar(1.1)])
  head(form, [0, top - 0.06, 0], { fronds: [19, 19], steps: [4, 2], rise: [1.35, -0.2], long: 1.2, droop: 1.6, half: [0.14, 0.14], cell: cells.feather, fold: [0.5, 0], tones: greens.royal, uneven: 0.26, seed: 401 }, near)
  return form.fit(shapes.royal[0], 1, 0.92)
}

/** A coconut palm: a slender trunk that leans and curves up to its head, and long yellow-green fronds whose leaflets hang. */
function coconut(near: boolean, which = 0) {
  const form = new Form()
  const wood = hex(bark.palm)
  const top = which % 2 ? 3.1 : 3.5,
    lean = which % 2 ? 0.95 : 0.55
  const steps = near ? 7 : 3
  // The head stands where the crown was found, and the foot off to one side.
  const line = Array.from({ length: steps + 1 }, (_, i): V => {
    const t = i / steps
    return [-lean * Math.pow(1 - t, 1.7), top * t, lean * 0.14 * Math.sin(t * Math.PI)]
  })
  form.stem(line, line.map((_, i) => (i ? 0.062 - 0.014 * (i / steps) : 0.1)), near ? 6 : 3, line.map((_, i) => wood.clone().multiplyScalar(i ? (i % 2 ? 1.05 : 0.92) : 0.75)))
  head(form, line[steps], { fronds: [27, 22], steps: [4, 2], rise: [1.35, -0.75], long: 1.24, droop: 1.35, half: [0.155, 0.15], cell: cells.plume, fold: [0.75, 0], tones: greens.coconut, uneven: 0.26, seed: 451 + which * 30 }, near)
  return form.fit(shapes.coconut[which % 2], 1, 0.94)
}

/** A queen palm: a slim ringed grey trunk and soft plumes that hang in a shaggy mop. */
function queen(near: boolean) {
  const form = new Form()
  const wood = hex(bark.palm).lerp(hex('#a8a59b'), 0.5)
  const top = 3.7
  const steps = near ? 6 : 2
  const line = Array.from({ length: steps + 1 }, (_, i): V => [0, (top * i) / steps, 0])
  form.stem(line, line.map((_, i) => 0.075 - 0.02 * (i / steps)), near ? 6 : 3, near ? line.map((_, i) => wood.clone().multiplyScalar(i % 2 ? 1.05 : 0.86)) : [wood])
  head(form, [0, top, 0], { fronds: [27, 22], steps: [4, 2], rise: [1.45, -0.1], long: 1.3, droop: 2, half: [0.155, 0.145], cell: cells.plume, fold: [0.65, 0], tones: greens.queen, uneven: 0.26, seed: 521 }, near)
  return form.fit(shapes.queen[0], 1, 0.96)
}

/** A Canary Island date palm: a trunk like a pillar, swollen under the head, and a full sphere of many stiff arching fronds. */
function date(near: boolean) {
  const form = new Form()
  const wood = hex(bark.date)
  const top = 2.5
  const rings = near ? 8 : 2
  const line = Array.from({ length: rings + 1 }, (_, i): V => [0, (top * i) / rings, 0])
  const swell = (t: number) => 0.125 + (t > 0.8 ? 0.06 : 0)
  form.stem(line, line.map((_, i) => swell(i / rings) + (near ? (i % 2 ? 0.014 : -0.008) : 0)), near ? 8 : 4, line.map((_, i) => wood.clone().multiplyScalar((i % 2 ? 1.12 : 0.8) * (i / rings > 0.8 ? 1.2 : 1))))
  form.blob([0, top + 0.04, 0], [0.26, 0.26, 0.26], hex('#38452f'), hex('#4c5c40'), 9)
  head(form, [0, top + 0.05, 0], { fronds: [46, 25], steps: [3, 2], rise: [1.5, -0.85], long: 1.1, droop: 0.95, half: [0.11, 0.15], cell: cells.feather, fold: [-0.35, 0], tones: greens.date, uneven: 0.24, seed: 571 }, near)
  return form.fit(shapes.date[0], 1, 0.95)
}

/** A shrub: a low loose mound of leaves down to the ground. */
function shrub(near: boolean, which = 0) {
  const form = new Form()
  const seed = 601 + which * 13
  const lobes = [{ at: [0.02, 0.62, 0] as V, r: [0.6, 0.5, 0.6] as V }, ...ring(4, 0.5, 0.4, 0.46, 0.4, seed, 1.3)]
  dress(form, { lobes: near ? lobes : lobes.slice(0, 5), body: [6, 1], low: 0.02, tones: greens.shrub, cards: [34, 14], size: [0.34, 0.44], seed }, near)
  return form.fit(shapes.shrub[which % 2], 1, 1.09)
}

/**
 * A length of hedge, one metre each way: a dark box, and leaves over its top and sides. The cards
 * keep a leaf's own size however long, tall or wide the hedge is, and the shader slides them along
 * it by a different amount for each length, the ones pushed off one end coming on at the other. Two
 * lengths set end to end therefore meet in leaves, with no gap and no repeat.
 */
function hedge(near: boolean) {
  const form = new Form()
  const tones = greens.hedge.map(hex)
  const deep = tones[0],
    lit = tones[1]
  const half = 0.5
  const section: [number, number][] = [
    [-half, 0],
    [-half, 1],
    [half, 1],
    [half, 0],
  ]
  for (let i = 0; i + 1 < section.length; i++) {
    const [z0, y0] = section[i],
      [z1, y1] = section[i + 1]
    const n = normal(0, z1 - z0 + 0.2, -(y1 - y0))
    const quad: V[] = [[-0.5, y0, z0], [0.5, y0, z0], [-0.5, y1, z1], [0.5, y1, z1]]
    for (const k of [0, 2, 1, 1, 2, 3]) form.put(quad[k], n, quad[k][1] ? lit : deep)
  }
  for (const x of [-0.5, 0.5]) {
    const n: V = [Math.sign(x), 0, 0]
    const quad: V[] = [[x, 0, -half], [x, 1, -half], [x, 1, half], [x, 0, half]]
    for (const k of x > 0 ? [0, 1, 2, 0, 2, 3] : [2, 1, 0, 3, 2, 0]) form.put(quad[k], n, quad[k][1] ? lit : deep)
  }
  const cards = near ? 78 : 22
  for (let i = 0; i < cards; i++) {
    const h = (k: number) => chance(i, k, 641)
    const x = (i + 0.5) / cards - 0.5
    // The top takes two cards in five, and each side the rest.
    const face = i % 5
    const top = face === 0 || face === 3
    const side = face === 1 || (face === 4 && i % 2) ? 1 : -1
    const y = top ? 1 : 0.08 + 0.86 * h(1),
      z = top ? h(2) - 0.5 : 0.5 * side
    const n = top ? normal(0.2 * (h(3) - 0.5), 1, z * 0.9) : normal(0.3 * (h(3) - 0.5), 0.3 + 0.4 * y, side)
    form.card([x, y, z], n, 0.8 + 0.4 * h(4), h(5) * 6.283, Math.floor(h(6) * 3), ramp(tones, top ? 0.66 + 0.3 * (h(7) - 0.5) : 0.14 + 0.46 * y + 0.24 * (h(7) - 0.5)))
  }
  return form
}

/**
 * A tree in the view of the whole island, where a crown is a few pixels across: twenty triangles.
 * A crown is one uneven mass of its kind's greens and a palm is a star of fronds. Its trunk comes last,
 * and is drawn only where such a tree is seen from nearer by, on a slow machine or after dark.
 */
function mass(at: V, radii: V, tones: string[], seed: number, tall: number, shade = 0.7, shoulder = 0.5) {
  const form = new Form()
  const range = tones.map(hex)
  const h = (i: number, k: number) => chance(seed, i, 690 + k)
  type Point = { p: V; n: V; c: T.Color }
  // A smooth mass has none of the shade between leaves, so it is toned down to the mean of the crown it stands for.
  const point = (x: number, y: number, z: number, light: number): Point => ({
    p: [at[0] + x * radii[0], at[1] + y * radii[1], at[2] + z * radii[2]],
    n: normal(x, 0.35 + 0.9 * Math.max(0, y), z),
    c: ramp(range, light).multiplyScalar(shade),
  })
  // An open dome, for nothing looks up at it: a crown, five shoulders and ten boughs at the rim, each
  // with a reach and a light of its own, so that the outline is a tree's and not a cut stone's.
  const crown = point(0.16 * (h(0, 1) - 0.5), 1, 0.16 * (h(0, 2) - 0.5), 0.7)
  const shoulders = Array.from({ length: 5 }, (_, i) => {
    const a = ((i + 0.3 * h(i, 3)) / 5) * Math.PI * 2,
      r = shoulder * (1 + 0.32 * h(i, 4))
    return point(Math.cos(a) * r, 0.62 + 0.3 * h(i, 5), Math.sin(a) * r, 0.34 + 0.6 * h(i, 6))
  })
  const rim = Array.from({ length: 10 }, (_, i) => {
    const a = ((i + 0.36 * (h(i, 7) - 0.5)) / 10) * Math.PI * 2,
      r = (i % 2 ? 0.76 : 0.88) + 0.32 * h(i, 8)
    return point(Math.cos(a) * r, -0.55 - 0.3 * h(i, 9), Math.sin(a) * r, 0.02 + 0.4 * h(i, 10))
  })
  const put = (...points: Point[]) => points.forEach(({ p, n, c }) => form.put(p, n, c))
  for (let i = 0; i < 5; i++) {
    const next = (i + 1) % 5
    put(crown, shoulders[next], shoulders[i])
    put(shoulders[i], rim[i * 2 + 1], rim[i * 2])
    put(shoulders[i], shoulders[next], rim[i * 2 + 1])
    put(shoulders[next], rim[(i * 2 + 2) % 10], rim[i * 2 + 1])
  }
  form.fit({ low: 0, natural: 1 }, tall)
  // It fills the whole of its outline, where a crown of leaves has gaps at the edge: drawn in to cover as much ground.
  for (let i = 0; i < form.positions.length; i++) if (i % 3 !== 1) form.positions[i] *= 0.87
  return stood(form, 0.62 * tall, 0.1, bark.smooth)
}
/** The corners of the trunk under a mass, which are its last. */
const trunkCorners = 18
/** Stands a mass on a trunk of three sides, `up` high. */
function stood(form: Form, up: number, thick: number, wood: string) {
  form.stem([[0, 0, 0], [0, up, 0]], [thick * 1.15, thick * 0.85], 3, [hex(wood).multiplyScalar(0.62), hex(wood).multiplyScalar(0.8)])
  return form
}
function star(natural: number, tones: string[], lift: number, wide: number, thick = 0.08, wood = bark.palm) {
  const form = new Form()
  // No frond of it shades another, so it is toned down to the mean of the head it stands for.
  const [low, high] = [ramp(tones.map(hex), 0.2).multiplyScalar(0.62), ramp(tones.map(hex), 0.8).multiplyScalar(0.8)]
  const heart: V = [0, natural - lift, 0]
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2 * chance(i, 661),
      up = i % 2
    const point = (r: number, y: number, turn = 0): V => [Math.cos(a + turn) * r, y, Math.sin(a + turn) * r]
    const base = natural - lift * (up ? 0.1 : 0.55)
    const corners = [point(0.02, base), point(0.6, base + lift * (up ? 0.1 : 0), -wide), point(up ? 0.9 : 1.05, base - lift * (up ? 0.3 : 0.9)), point(0.6, base + lift * (up ? 0.1 : 0), wide)]
    for (const k of [0, 2, 1, 0, 3, 2]) form.put(corners[k], normal(corners[k][0] - heart[0], corners[k][1] - heart[1] + 0.8, corners[k][2] - heart[2]), k === 0 ? low : high)
  }
  return stood(form.fit({ low: 0, natural: 1 }), (natural - lift * 0.4) / natural, thick, wood)
}

type Make = { near: () => Form; far?: () => Form }
const makes = (draw: (near: boolean, which: number) => Form, count = 1): Make[] => Array.from({ length: count }, (_, i) => ({ near: () => draw(true, i), far: () => draw(false, i) }))
/**
 * The plants as they are modelled. Each kind has one or more forms of its own, each drawn near the
 * eye and across a close view, and one mass for the view of the whole island.
 */
export const forms: Record<Kind, { models: Make[]; dot?: () => Form }> = {
  oak: { models: makes(oak, 4), dot: () => mass([0, 1.0, 0], [1, 0.5, 1], greens.oak, 1, 1.62) },
  broadleaf: { models: makes(broadleaf, 3), dot: () => mass([0, 1.2, 0], [1, 0.8, 1], greens.broadleaf, 2, 1) },
  sabal: { models: makes(sabal, 2), dot: () => star(5, greens.sabal, 0.9, 0.36, 0.11, bark.sabal) },
  royal: { models: makes(royal), dot: () => star(5, greens.royal, 0.5, 0.2, 0.09, bark.royal) },
  coconut: { models: makes(coconut, 2), dot: () => star(4, greens.coconut, 0.6, 0.22) },
  queen: { models: makes(queen), dot: () => star(4.4, greens.queen, 0.7, 0.24) },
  date: { models: makes(date), dot: () => star(3.4, greens.date, 0.9, 0.36, 0.14, bark.date) },
  fan: { models: makes(fan), dot: () => star(10, greens.fan, 0.9, 0.36) },
  conifer: { models: makes(conifer, 3), dot: () => mass([0, 2.2, 0], [1, 2.4, 1], greens.norfolk, 3, 1, 0.85, 0.26) },
  crape: { models: makes(crape), dot: () => mass([0, 1.8, 0], [1, 0.5, 1], greens.crape, 4, 1) },
  mangrove: { models: makes(mangrove, 2), dot: () => mass([0, 0.45, 0], [1, 0.7, 1], greens.mangrove, 5, 1) },
  flowering: { models: makes(flowering, 3), dot: () => mass([0, 1.1, 0], [1, 0.3, 1], greens.flowering, 6, 1) },
  shrub: { models: makes(shrub, 2) },
  hedge: { models: makes(hedge) },
}
/** The width of view, in metres to either side, past which a tree is one mass (`dot`). */
export const farOff = 700
/** From the street: past this many metres a tree is one mass too, and past the second it stands behind too much to be seen. */
export const [massOff, lostOff] = [380, 1500]
/** On the street, how far off a tree can stand and still throw its shade into the ground the shadow map holds, with the sun low. */
const shadeOff = 150
/** The ground a view of the map shows: half its width and half its depth in metres, the bearing it is seen along, and its tilt, in degrees; and how many pixels a metre takes. */
export type Frame = {
  across: number
  deep: number
  bearing: number
  tilt: number
  sharp?: number
  /** How far a shadow runs, in metres east and south for every metre of height. */
  fall?: [east: number, south: number]
}
/**
 * An eye in the air, which sees to the horizon: where it is, in scene metres, how many pixels a metre takes at one metre
 * from it, and whether it is `still` or on its way somewhere.
 */
export type Air = { eye: T.Vector3; sharp: number; still?: boolean }
/** From the air, a tree narrower than this many pixels is one mass, and a shrub narrower than the second is left out: what `farOff` and `shrubsOff` come to on the map. */
const [massFrom, shrubFrom] = [10, 3]
/** On the map, a tree narrower than this many pixels is one mass where none are detailed. A wider mass looks like a boulder. */
const boulder = 14
/** The share of a crown's cards of leaves worth drawing at so many pixels to the metre: where a crown is forty pixels wide, a third of them cover it. */
export const leafShare = (sharp = Infinity) => Math.min(1, Math.max(0.27, sharp / 23))
/**
 * How many pixels wide a plant has to stand on the screen to be drawn in detail; below it the plain form is the same
 * picture for a third of the cost. A hedge is judged by its height, for it is long and low. A palm's head is
 * all outline, and its plain form shows the same fronds.
 */
const fineFrom = (p: Plant) => (p.kind === 'hedge' ? 13 : p.kind === 'shrub' ? 22 : 46)
/** The width of a plant that `fineFrom` judges, in metres. */
const breadth = (p: Plant) => (p.kind === 'hedge' ? (p.tall ?? 1.1) : extent(p).radius * 2)
/** On the street, the pixels to the metre of a thing a metre away. */
const eyeful = 900
/** Below so many pixels to the metre a shrub's shadow is a pixel or two beside it, and is not drawn. */
const shrubShade = 9
/** Whether the crown of a tree at a step (dx, dz) from the middle of a view can be seen in it, with `spare` metres to pan before that is asked again. */
export function framed({ across, deep, bearing, tilt }: Frame, dx: number, dz: number, spare = 24) {
  const turn = (bearing * Math.PI) / 180
  const side = dx * Math.cos(turn) + dz * Math.sin(turn),
    away = dx * Math.sin(turn) - dz * Math.cos(turn)
  // The crown of a tall tree that stands below the frame is still in it, the more so the lower the view.
  const lean = Math.min(120, 24 * Math.tan((Math.min(85, tilt) * Math.PI) / 180))
  return Math.abs(side) < across * 1.05 + spare && away < deep * 1.05 + spare && away > -deep * 1.05 - spare - lean
}
/** Whether the shadow of a thing `tall` metres high, standing at a step from the middle of a view, can fall in it. */
export function shades(frame: Frame, dx: number, dz: number, tall: number, spare = 24) {
  const [east, south] = frame.fall ?? [0, 0]
  return [0, 0.5, 1].some((k) => framed(frame, dx + east * tall * k, dz + south * tall * k, spare))
}
/** Whether the sun has moved, or the view turned, so far that what is drawn for the one no longer does for the other. */
export const turnedFrom = (a: Frame, b: Frame) =>
  Math.abs(((a.bearing - b.bearing + 540) % 360) - 180) + Math.abs(a.tilt - b.tilt) > 6 || Math.hypot((a.fall?.[0] ?? 0) - (b.fall?.[0] ?? 0), (a.fall?.[1] ?? 0) - (b.fall?.[1] ?? 0)) > 0.12
/** The width of view past which a shrub is a pixel or two, and is left out. */
const shrubsOff = 450

/** A number from 0 to 1 that depends only on where a plant stands. */
const placed = (p: Plant, k: number) => chance(Math.round(p.x * 10), Math.round(p.z * 10), k)
/** The kinds whose crowns are cards of leaves over a few solid masses. */
const headed = new Set<Kind>(['oak', 'broadleaf', 'crape', 'flowering', 'mangrove'])
const palms = new Set<Kind>(['sabal', 'royal', 'coconut', 'queen', 'date', 'fan'])
/** The radius of a palm's head where only its height is known: it grows far less than the trunk does. */
const headOf: Partial<Record<Kind, number>> = { sabal: 2.1, royal: 3.1, coconut: 3, queen: 2.4, date: 3.6, fan: 1.6 }
/** How wide and how tall a plant stands, in metres. */
export function extent(p: Plant) {
  if (palms.has(p.kind)) return { radius: p.spread ?? (headOf[p.kind] ?? 2) * Math.pow(p.size / 11, 0.35), height: p.size }
  if (p.kind === 'hedge') return { radius: p.size / 2, height: p.tall ?? 1.1 }
  if (p.kind === 'shrub') return { radius: p.size, height: p.tall ?? p.size * (0.8 + 0.5 * p.tone) }
  return { radius: p.size, height: clamp(p.tall ?? p.size * shapes[p.kind][0].natural, p.size * 0.5, p.size * 14) }
}
/**
 * Which of its kind's forms a plant is drawn as. An oak's, a broadleaf's and a conifer's are told by the crown's own
 * shape, so that a wide crown is a dome and a slender one an upright tree; the rest go by where they stand.
 */
export function formFor(p: Plant) {
  const by = placed(p, 41)
  const { radius, height } = extent(p)
  const slender = height / radius
  if (p.kind === 'oak') {
    if (slender > 2.3 || (slender > 1.9 && by < 0.4)) return 2
    // The older and wider the oak, the farther its boughs stand apart.
    const pick = placed(p, 43),
      old = clamp((radius - 4) / 3, 0, 1)
    const [dome, shoulder] = [(slender < 1.5 ? 0.32 : 0.2) * (1 - 0.6 * old), (slender < 1.5 ? 0.54 : 0.58) * (1 - 0.45 * old)]
    return pick < dome ? 0 : pick < shoulder ? 1 : 3
  }
  if (p.kind === 'conifer') return height > 11 && slender > 3.6 ? 2 : slender > 6 || (slender > 4.6 && by < 0.3) ? 1 : 0
  // One broadleaf is round, one half as tall again, and one loose.
  if (p.kind === 'broadleaf') return slender > 3.4 ? 1 : slender < 2.2 ? (by < 0.45 ? 0 : 2) : by < 0.36 ? 1 : by < 0.62 ? 0 : 2
  return Math.floor(by * forms[p.kind].models.length)
}
/** How a plant is turned, sized and placed: the matrix that carries its model to its place. */
export function placing(p: Plant, ground = 0.5) {
  const m = new T.Matrix4()
  const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), p.turn)
  const at = new T.Vector3(p.x, p.ground ?? ground, p.z)
  if (p.kind === 'hedge') return m.compose(at, turn, new T.Vector3(p.size, p.tall ?? 1.1, p.wide ?? 0.9))
  const { radius, height } = extent(p)
  const high = height / tallOf(p.kind)
  // No crown is as wide one way as the other: up to a tenth more and as much less, over the same ground.
  const oval = p.kind === 'oak' || p.kind === 'broadleaf' ? 1 + 0.22 * (placed(p, 42) - 0.5) : 1
  m.compose(at, turn, new T.Vector3(radius * oval, high, radius / oval))
  if (p.kind === 'shrub' || p.kind === 'mangrove') return m
  if (p.foot) {
    // The trunk was seen: the tree leans from there to its crown, as far over as a tree of its height stands.
    const [east, south] = p.foot
    const share = Math.min(1, (0.32 * height) / Math.max(0.01, Math.hypot(east, south))),
      middle = (palms.has(p.kind) ? 0.92 : 0.7) * tallOf(p.kind)
    m.elements[4] -= (east * share) / middle
    m.elements[6] -= (south * share) / middle
    m.elements[12] += east * share
    m.elements[14] += south * share
    return m
  }
  if (palms.has(p.kind) || p.kind === 'conifer') return m
  // Each tree leans its own way, by two to seven degrees, and its width and height stay as measured.
  // Worked into the matrix, so it costs nothing to draw. The lidar places a tree by its crown, so it is
  // the foot that moves; one surveyed by its trunk keeps the trunk where it is.
  const lean = (0.03 + 0.09 * placed(p, 31)) * high * (p.kind === 'oak' ? 1 : 0.5),
    toward = placed(p, 32) * Math.PI * 2
  m.elements[4] += Math.cos(toward) * lean
  m.elements[6] += Math.sin(toward) * lean
  if (!p.exact) {
    const middle = 0.7 * tallOf(p.kind)
    m.elements[12] -= Math.cos(toward) * lean * middle
    m.elements[14] -= Math.sin(toward) * lean * middle
  }
  return m
}
/**
 * How a plant's form is stretched between its foot and its lowest leaves: where the form has them,
 * where this plant has them, the form's height, and how far the crown's outline swells and narrows.
 * The trunk takes up the one part and the crown the other, so a crown keeps its measured top and
 * bottom. A hedge is marked by a swell of less than nothing.
 */
export function standing(p: Plant): [number, number, number, number] {
  if (p.kind === 'hedge') return [0, 0, 1, -1]
  const tall = tallOf(p.kind)
  const { low, natural } = shapes[p.kind][formFor(p)]
  const from = low / natural
  const { radius, height } = extent(p)
  let to = from
  if (palms.has(p.kind)) {
    // A palm's head keeps its proportions: only so much of a taller palm is trunk, whatever hangs below.
    const deep = ((natural - low) * radius) / height
    to = clamp(p.base ? p.base / height : 1 - deep, 1 - deep * 1.4, 1 - deep * 0.8)
    to = clamp(to, 0.08, 0.97)
  } else if (p.kind !== 'shrub' && p.kind !== 'mangrove' && p.base) to = clamp(p.base / height, 0.06, 0.62)
  const swell = palms.has(p.kind) ? 0 : p.kind === 'conifer' ? 0.35 : 1
  return [from * tall, to * tall, tall, swell]
}

/** The mean colour of a form's leaves as drawn, which a plant's tint is measured from. */
function leafTone(form: Form) {
  const sum = new T.Color(0, 0, 0)
  let n = 0
  const from = form.solid ?? 0
  for (let i = from; i < form.colours.length / 3; i++) {
    if (form.leaves[i * 4 + 3] < 1) continue
    sum.r += form.colours[i * 3]
    sum.g += form.colours[i * 3 + 1]
    sum.b += form.colours[i * 3 + 2]
    n++
  }
  // The sheet lays its own shade over the card's colour.
  return sum.multiplyScalar(0.82 / Math.max(1, n))
}
const tonesOf = new Map<string, T.Color>()
/** The mean colour of the leaves of a plant's own form, before any tint. */
export function ownGreen(p: Plant) {
  const which = formFor(p),
    key = p.kind + which
  let tone = tonesOf.get(key)
  if (!tone) {
    const make = forms[p.kind].models[which]
    tonesOf.set(key, (tone = leafTone(make.far ? make.far() : make.near())))
  }
  return tone
}
const seen = new Map<string, T.Color>()
/** How far a crown goes toward the green the aerial shows, in lightness and in hue: most of the way, for that picture has its own light. */
const toward = { light: 0.98, hue: 0.62 }
/**
 * The tint laid over a plant's own leaves: a little yellower or bluer, lighter or darker. Where the
 * aerial gives the crown's colour the tint carries the form's mean tone toward it. The aerial's
 * figure is a mean over sun and shade together, so it is lifted a little first, and no tint goes
 * so far that a leaf stops being green: a crown read through a roof or a road stays a tree.
 */
export function tint(p: Plant) {
  const t = p.tone
  const warm = placed(p, 5)
  if (p.green) {
    let want = seen.get(p.green)
    if (!want) seen.set(p.green, (want = hex(p.green)))
    const own = ownGreen(p)
    const share = (c: T.Color, k: 'r' | 'b') => Math.max(0.004, c[k]) / Math.max(0.004, c.g)
    const g = clamp(Math.pow((want.g * 1.35) / own.g, toward.light), 0.5, 1.7)
    const r = g * clamp(Math.pow(share(want, 'r') / share(own, 'r'), toward.hue), 0.8, 1.3),
      b = g * clamp(Math.pow((share(want, 'b') * 1.1) / share(own, 'b'), toward.hue), 0.75, 1.45)
    const bright = 0.95 + 0.1 * t
    return new T.Color(r * bright * (0.985 + 0.03 * warm), g * bright, b * bright * (1.015 - 0.03 * warm))
  }
  // An oak keeps close to its own leaf tones, and lengths of one hedge close to each other: a part of the swing of the rest.
  const k = p.wide !== undefined ? 0.3 : p.kind === 'oak' ? 0.6 : 1
  return new T.Color(1 + k * (-0.16 + 0.24 * t + 0.06 * warm), 1 + k * (-0.12 + 0.2 * t), 1 + k * (-0.1 + 0.2 * (1 - warm) * t))
}

const sheet = 512
/**
 * The leaf sheet, as bytes: three boughs of leaves and a fourth square with no air in it, white for trunks
 * and anything else that is not leaves, and dappled for the masses inside a crown. A bough is many small tufts, each
 * filled with leaves that overlap, with the shade between them where the tuft is thick and clear air between
 * the tufts. Seen close, a card shows leaves about the length of a hand; from the map's height
 * the leaves run together and the card shows the tufts. The colour is a tone
 * laid over the card's own green, and the fourth byte says where there is a leaf. Worked out from
 * a fixed scramble, so every visit sees the same leaves, and no picture of a tree is kept in the
 * repository.
 */
export function leafBytes() {
  const data = new Uint8Array(sheet * sheet * 4)
  const half = sheet / 2
  const ease = (v: number) => Math.min(1, Math.max(0, v))
  /** Draws an oval into the square: `paint` is given each texel it touches and how far inside the oval that texel is, 0 to 1. */
  const oval = (x: number, y: number, long: number, wide: number, lie: number, edge: number, paint: (at: number, inside: number, across: number) => void) => {
    const cos = Math.cos(lie),
      sin = Math.sin(lie)
    const i0 = Math.max(0, Math.floor((x - long) * half)),
      i1 = Math.min(half - 1, Math.ceil((x + long) * half)),
      j0 = Math.max(0, Math.floor((y - long) * half)),
      j1 = Math.min(half - 1, Math.ceil((y + long) * half))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const dx = (i + 0.5) / half - x,
          dy = (j + 0.5) / half - y
        const along = (dx * cos + dy * sin) / long,
          across = (dy * cos - dx * sin) / wide
        const far = along * along + across * across
        if (far < 1) paint(j * half + i, Math.min(1, (1 - Math.sqrt(far)) / edge), Math.abs(across))
      }
  }
  for (let cluster = 0; cluster < 4; cluster++) {
    const ox = (cluster % 2) * half,
      oy = Math.floor(cluster / 2) * half
    const whole = cluster === 3
    // A run of numbers from 0 to 1 with no pattern in it: one drawn from the count alone sets the leaves in whorls.
    let state = 7919 * (cluster + 1)
    const any = () => {
      state = (state + 0x6d2b79f5) | 0
      let t = Math.imul(state ^ (state >>> 15), 1 | state)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    // The tufts: many small ones, thick about the middle and scattered out to the rim, each lying its own way and
    // as light or as dark as its place in the bough. Seen small the leaves run together and these tufts are what is
    // left. They are a hand or two wide on the tree, as the grain of a crown is on a photograph from the air: larger
    // ones make a crown look cut out of paper.
    const mass = new Float32Array(half * half),
      shade = new Float32Array(half * half).fill(whole ? 0.36 : 0.8)
    for (let k = 0; k < (whole ? 5200 : 150); k++) {
      const inner = k < 34
      const turn = (k * 0.381966 + 0.2 * (any() - 0.5)) * Math.PI * 2 + cluster * 2,
        out = inner ? 0.22 * Math.sqrt(any()) : 0.13 + 0.275 * Math.sqrt(any())
      // One in four stands in the shade of the rest.
      const light = any() < 0.27 ? 0.4 + 0.2 * any() : 0.7 + 0.3 * any()
      // The dapple is laid over a whole crown and a bough over a piece of one: both have tufts of one size on the tree.
      const long = whole ? 0.009 + 0.008 * any() : inner ? 0.05 + 0.035 * any() : 0.03 + 0.028 * any(),
        wide = whole ? 0.006 + 0.005 * any() : inner ? 0.034 + 0.02 * any() : 0.018 + 0.018 * any()
      const x = whole ? any() * 0.8 : 0.5 + out * Math.cos(turn) * (cluster === 1 ? 1.1 : 1),
        y = whole ? any() : 0.5 + out * Math.sin(turn) * (cluster === 2 ? 1.08 : 0.94)
      oval(x, y, long, wide, any() * Math.PI, 0.45, (at, inside) => {
        if (inside <= mass[at]) return
        mass[at] = inside
        shade[at] = light
      })
    }
    if (whole) {
      for (let j = 0; j < half; j++)
        for (let i = 0; i < half; i++) {
          const at = ((oy + j) * sheet + ox + i) * 4,
            from = j * half + i
          const tone = i >= half * 0.8 ? 1 : 0.36 + (shade[from] - 0.36) * ease(mass[from] / 0.3)
          data[at] = data[at + 1] = data[at + 2] = Math.round(255 * tone)
          data[at + 3] = 255
        }
      continue
    }
    // The leaves: small ovals that stand only where a tuft is, and reach a little past its edge.
    const cover = new Float32Array(half * half),
      tone = new Float32Array(half * half)
    for (let k = 0; k < 3000; k++) {
      const out = 0.47 * Math.sqrt(any()),
        turn = any() * Math.PI * 2
      const x = 0.5 + out * Math.cos(turn),
        y = 0.5 + out * Math.sin(turn)
      const seat = Math.min(half - 1, Math.floor(y * half)) * half + Math.min(half - 1, Math.floor(x * half))
      if (mass[seat] < 0.2) continue
      const light = shade[seat] * (0.8 + 0.2 * any())
      oval(x, y, 0.017 + 0.01 * any(), 0.008 + 0.004 * any(), any() * Math.PI, 0.3, (at, inside, across) => {
        if (inside <= cover[at]) return
        cover[at] = inside
        // A leaf is a little darker along its midrib.
        tone[at] = light * (0.88 + 0.12 * Math.min(1, across * 2))
      })
    }
    let sum = 0,
      count = 0
    for (let at = 0; at < half * half; at++) {
      // Deep inside a spray there is no air between the leaves, only shade.
      const thick = ease((mass[at] - 0.55) / 0.3)
      if (thick > cover[at]) {
        tone[at] = tone[at] * cover[at] + shade[at] * 0.74 * (1 - cover[at])
        cover[at] = thick
      }
      if (cover[at] > 0.5) {
        sum += tone[at]
        count++
      }
    }
    // Clear air is given the leaves' own mean tone: seen small, a card's edge then takes no pale fringe from it.
    const mean = count ? sum / count : 0.85
    for (let j = 0; j < half; j++)
      for (let i = 0; i < half; i++) {
        const from = j * half + i,
          at = ((oy + j) * sheet + ox + i) * 4
        data[at] = data[at + 1] = data[at + 2] = Math.round(255 * (cover[from] > 0 ? tone[from] : mean))
        data[at + 3] = Math.round(255 * cover[from])
      }
  }
  return { data, size: sheet }
}

/**
 * The fronds, as bytes, laid out like the leaf sheet: a stiff feather for the royal and the date
 * palm, a ragged plume for the coconut and the queen, a pleated fan for the sabal and the Washington
 * palm, and a flat bough of needles for the Norfolk pine. Each is drawn leaflet by leaflet as a
 * tapering stroke, with clear air between the tips.
 */
export function frondBytes() {
  const size = sheet
  const cover = new Float32Array(size * size),
    tone = new Float32Array(size * size)
  /** One stroke from a to b, `w0` wide at its start and `w1` at its tip, in texels. */
  const stroke = (ax: number, ay: number, bx: number, by: number, w0: number, w1: number, light: number, [x0, y0, x1, y1]: number[]) => {
    const wide = Math.max(w0, w1) + 1
    const dx = bx - ax,
      dy = by - ay,
      long = dx * dx + dy * dy || 1
    for (let y = Math.max(y0, Math.floor(Math.min(ay, by) - wide)); y <= Math.min(y1 - 1, Math.ceil(Math.max(ay, by) + wide)); y++)
      for (let x = Math.max(x0, Math.floor(Math.min(ax, bx) - wide)); x <= Math.min(x1 - 1, Math.ceil(Math.max(ax, bx) + wide)); x++) {
        const px = x + 0.5 - ax,
          py = y + 0.5 - ay
        const t = Math.min(1, Math.max(0, (px * dx + py * dy) / long))
        const off = Math.hypot(px - dx * t, py - dy * t)
        const inside = Math.min(1, (w0 + (w1 - w0) * t - off) * 0.8 + 0.5)
        if (inside <= 0) continue
        const at = y * size + x
        // A leaflet is lighter along its middle, and where two cross the nearer one shows.
        if (inside >= cover[at] - 0.05) tone[at] = light * (0.9 + 0.1 * Math.max(0, 1 - off / (w0 + 0.01)))
        cover[at] = Math.max(cover[at], inside)
      }
  }
  // The two feathers: leaflets off either side of the rib, long in the middle and short at both ends.
  for (const [row, plume] of [
    [0, false],
    [1, true],
  ] as const) {
    const box = [4, row * 128 + 3, 508, row * 128 + 125],
      mid = row * 128 + 64
    const count = plume ? 66 : 74
    for (let i = 0; i < count; i++)
      for (const way of [-1, 1]) {
        const h = (k: number) => chance(i * 2 + (way > 0 ? 1 : 0), row, 700 + k)
        const t = (i + 0.5 * h(1)) / count
        if (t < 0.09) continue
        // The wind parts the leaflets into locks, long in the middle and short at both sides. From the map's height a
        // leaflet is far finer than a pixel, and these notches are what keeps a frond a feather and not a paddle.
        const locks = plume ? 13 : 16
        const lock = Math.abs(((t * locks + (way > 0 ? 0.45 : 0) + 0.25 * chance(Math.floor(t * locks), row, 760 + way)) % 1) - 0.5) * 2
        const parted = 1 - (plume ? 0.62 : 0.5) * lock * lock
        const long = Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.84)), plume ? 0.42 : 0.55) * parted * (plume ? 0.86 + 0.14 * h(2) : 0.92 + 0.08 * h(2)) * 58
        // Square to the rib low on the frond, and swept to the tip near its end.
        const sweep = (plume ? 0.75 : 0.6) + t * 0.75 + (plume ? 0.3 : 0.1) * (h(3) - 0.5)
        const x = 6 + t * 470
        stroke(x, mid, Math.min(506, x + Math.sin(sweep) * long * 1.1), mid + way * Math.min(59, Math.cos(sweep * 0.72) * long), plume ? 3.3 : 3, 0.4, (0.62 + 0.38 * h(4)) * (1 - 0.3 * lock), box)
      }
    stroke(4, mid, 500, mid, 3.4, 1.2, 1, box)
  }
  // The fan: pleats spread from the end of the stalk, joined at the hand and split into points beyond.
  {
    const box = [4, 260, 252, 508]
    const [cx, cy] = [128, 346]
    const count = 21
    for (let i = 0; i < count; i++) {
      const h = (k: number) => chance(i, 9, 720 + k)
      const a = ((i + 0.5) / count - 0.5) * 4.7,
        long = (156 - 48 * Math.pow(Math.abs(a) / 2.35, 1.5)) * (0.88 + 0.14 * h(1))
      const tip = [cx + Math.sin(a) * Math.min(long, 121), cy + Math.cos(a) * long]
      const half = [lerp(cx, tip[0], 0.45), lerp(cy, tip[1], 0.45)]
      const light = i % 2 ? 1 : 0.66 + 0.12 * h(2)
      stroke(cx, cy, half[0], half[1], 1.5, 8, light, box)
      stroke(half[0], half[1], tip[0], tip[1], 7.6, 2.2, light, box)
    }
    stroke(128, 260, cx, cy + 40, 4, 2.5, 1, box)
  }
  // The conifer's bough: a stem, side twigs swept forward, and needles thick on all of them.
  {
    const box = [260, 260, 508, 508]
    const stem = 384
    for (let i = 0; i < 26; i++)
      for (const way of [-1, 1]) {
        const h = (k: number) => chance(i * 2 + (way > 0 ? 1 : 0), 11, 740 + k)
        const t = (i + 0.4 * h(1)) / 26
        const long = (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.62))) * (1 - t * 0.62) * 122 * (0.84 + 0.16 * h(2))
        const y = 264 + t * 226,
          x1 = stem + way * long * 0.93,
          y1 = Math.min(505, y + long * 0.5)
        stroke(stem, y, x1, y1, 5.6, 2.6, 0.72 + 0.28 * h(3), box)
      }
    stroke(stem, 260, stem, 500, 4, 2, 0.8, box)
  }
  let sum = 0,
    count = 0
  for (let at = 0; at < size * size; at++)
    if (cover[at] > 0.5) {
      sum += tone[at]
      count++
    }
  // Clear air is given the fronds' own mean tone, so that seen small an edge takes no pale fringe from it.
  const mean = sum / Math.max(1, count)
  const data = new Uint8Array(size * size * 4)
  for (let at = 0; at < size * size; at++) {
    data[at * 4] = data[at * 4 + 1] = data[at * 4 + 2] = Math.round(255 * (cover[at] > 0 ? tone[at] : mean))
    data[at * 4 + 3] = Math.round(255 * cover[at])
  }
  return { data, size }
}

// One sheet serves every set of greenery on the page: the leaves on its left half and the fronds on
// its right. It is not drawn in front of the first picture. Until it is, its cards are clear air and
// a tree shows its trunk and dark masses alone; it is drawn in the next frame, or ahead of that while
// the page is idle (leavesReady). It is let go of on the card when the last set that used it is.
let sheetMap: T.DataTexture | undefined
let sheetDrawn = false
let sheetUsers = 0
function leafSheet() {
  if (!sheetMap) {
    const data = new Uint8Array(sheet * 2 * sheet * 4)
    // The solid square is there from the start, for the trunks and hearts of the first picture.
    for (let j = sheet / 2; j < sheet; j++) data.fill(255, (j * 2 + 0.5) * sheet * 4, (j * 2 + 1) * sheet * 4)
    sheetMap = new T.DataTexture(data, sheet * 2, sheet, T.RGBAFormat, T.UnsignedByteType)
    sheetMap.magFilter = T.LinearFilter
    // The nearest of its smaller copies, and not a blend of two: half the reading, and at one distance from the eye the same leaves.
    sheetMap.minFilter = T.LinearMipmapNearestFilter
    sheetMap.generateMipmaps = true
    sheetMap.needsUpdate = true
  }
  sheetUsers++
  return sheetMap
}
/** Draws the sheet if it has not been drawn. True when this call drew it. */
export function leavesReady() {
  if (sheetDrawn || !sheetMap) return false
  const to = sheetMap.image.data as Uint8Array
  for (const [half, { data }] of [leafBytes(), frondBytes()].entries())
    for (let j = 0; j < sheet; j++) to.set(data.subarray(j * sheet * 4, (j + 1) * sheet * 4), (j * 2 + half) * sheet * 4)
  sheetMap.needsUpdate = true
  return (sheetDrawn = true)
}
function leaveSheet() {
  if (--sheetUsers <= 0) {
    sheetUsers = 0
    sheetMap?.dispose()
  }
}

/** What moves the leaves: a clock in seconds and how strongly the air stirs, 0 for none. Set by the scene. */
export const breeze = { leafTime: { value: 0 }, leafWind: { value: 0 } }
/** How far the night has come, 0 by day and 1 after dark. Set by the scene from the light rig's lamps. */
export const leavesNight = { value: 0 }

// What the vertex shader does to a plant, in the order it does it. The crown is brought to this
// tree's own lowest leaves (standing). Its outline swells and narrows in two and three places about
// the trunk, turned by where the tree stands, so that neighbours drawn from one form differ; the
// crown's own radius stays the mean. Then it stirs in the air. The shadow is given the first two.
const rise = /* glsl */ `
  #ifdef USE_INSTANCING
  // Two numbers from where the plant stands, without a sine.
  vec3 leafSeat = fract(instanceMatrix[3].xzx * vec3(0.1031, 0.1030, 0.0973));
  leafSeat += dot(leafSeat, leafSeat.yzx + 33.33);
  vec2 leafOwn = fract((leafSeat.xx + leafSeat.yz) * leafSeat.zy);
  vec3 leafScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  if (stand.w >= 0.0) {
    transformed.y = transformed.y < stand.x
      ? transformed.y * stand.y / stand.x
      : stand.z - (stand.z - transformed.y) * (stand.z - stand.y) / (stand.z - stand.x);
    float crown = smoothstep(stand.y * 0.7, stand.y + 0.03, transformed.y);
    vec2 axis = normalize(leafOwn - 0.5 + 0.001);
    float reach = length(transformed.xz) + 0.0001;
    float c = dot(transformed.xz, axis) / reach;
    float s = (transformed.x * axis.y - transformed.z * axis.x) / reach;
    transformed.xz *= 1.0 + crown * stand.w * (0.09 * (2.0 * c * c - 1.0) + 0.07 * (3.0 * s - 4.0 * s * s * s));
    #ifdef LEAF_AIR
    float air = leafWind * crown;
    transformed.xz += air * (vec2(0.016, 0.009) * sin(leafTime * 1.1 + leafOwn.x * 6.2831) + 0.007 * sin(leafTime * 2.9 + transformed.y * 5.0 + leafOwn.y * 6.2831));
    #endif
  }
  #endif
`
// The cards. Each is a point on the crown until here, where it is spread out facing the eye, as wide
// as the crown is wide and as tall as the crown is stretched. A hedge's cards are sized by its
// surface instead, in metres, set in from it so that the leaves end where the hedge does, and slid
// along it.
const slide = /* glsl */ `
  #ifdef USE_INSTANCING
  float hedgeLeaf = 0.0;
  if (stand.w < 0.0) {
    float leafSize = clamp(sqrt(leafScale.x * (2.0 * leafScale.y + leafScale.z) / 125.0), 0.16, 0.6);
    // The box shrinks with them, so that it stays inside its leaves.
    vec2 inset = min(vec2(0.45) * leafSize / leafScale.yz, vec2(0.3));
    if (leaf.x != 0.0) {
      hedgeLeaf = leafSize;
      transformed.x = fract(transformed.x + 0.5 + leafOwn.x) - 0.5;
      transformed.yz -= objectNormal.yz * inset;
    } else {
      transformed.y -= step(0.5, transformed.y) * inset.x * 1.3;
      transformed.z -= sign(transformed.z) * inset.y * 1.2;
    }
  }
  #endif
`
const spread = /* glsl */ `
vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
#ifdef USE_INSTANCING
if (leaf.x != 0.0) {
  // How upright the plant stands on the screen: 0 seen from straight above, 1 from the side.
  float upright = abs(viewMatrix[1].y);
  float tallness = min(leafScale.y * (stand.z - stand.y) / max(0.001, stand.z - stand.x), leafScale.x * 2.0);
  vec2 cardAt = hedgeLeaf > 0.0 ? leaf.xy * hedgeLeaf : vec2(leaf.x * leafScale.x, mix(leaf.y * leafScale.x, leaf.z * tallness, upright));
  mvPosition.xyz += vec3(cardAt, 0.3 * length(cardAt));
}
#endif
gl_Position = projectionMatrix * mvPosition;
`
/**
 * The light on a plant, worked out at its corners and not at every pixel. Leaves take no shadow, and a card is a
 * few pixels wide in most views, so nothing is lost by it, and a crown is a quarter cheaper to draw. Each card is lit
 * as a rounded clump, turned a little toward its own edge.
 */
const lit = /* glsl */ `
#ifdef LEAF_AIR
if (leaf.x != 0.0) vNormal = (vNormal + vec3(normalize(leaf.xy) * 0.5, 0.0)) * 0.95;
#endif
leafLight = ambientLightColor;
#if NUM_DIR_LIGHTS > 0
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
    leafLight += max(dot(vNormal, directionalLights[i].direction), 0.0) * directionalLights[i].color;
  }
  #pragma unroll_loop_end
#endif
#if NUM_HEMI_LIGHTS > 0
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_HEMI_LIGHTS; i++) {
    leafLight += getHemisphereLightIrradiance(hemisphereLights[i], vNormal);
  }
  #pragma unroll_loop_end
#endif
leafLight *= RECIPROCAL_PI;
`
const lightPars = '#include <lights_pars_begin>\nvarying vec3 leafLight;\n'
/** Has a fragment shader take the light worked out at the corners. */
const lighted = (fragment: string) =>
  fragment
    .replace('#include <common>', '#include <common>\nvarying vec3 leafLight;')
    .replace('#include <lights_lambert_fragment>', '')
    .replace('#include <lights_fragment_begin>', 'reflectedLight.directDiffuse = diffuseColor.rgb * leafLight;')
    .replace('#include <lights_fragment_maps>', '')
    .replace('#include <lights_fragment_end>', '')
type Shader = T.WebGLProgramParametersWithUniforms
const pars = '#include <common>\nattribute vec4 leaf;\nattribute vec4 stand;\n'
/**
 * Keeps a material's own shader when another scene adds to it. The storm replay sets
 * `onBeforeCompile` on the island's materials to wet them and bend the plants; the leaves need
 * theirs to be drawn at all. What is set later is run first, and this after it.
 */
function keeping<M extends T.Material>(material: M, own: (shader: Shader) => void, key: string): M {
  let added: M['onBeforeCompile'] | undefined
  let named: (() => string) | undefined
  Object.defineProperty(material, 'onBeforeCompile', {
    configurable: true,
    get: () => (shader: Shader, renderer: T.WebGLRenderer) => {
      added?.call(material, shader, renderer)
      own(shader)
    },
    set: (later: M['onBeforeCompile']) => (added = later),
  })
  Object.defineProperty(material, 'customProgramCacheKey', { configurable: true, get: () => () => key + (named?.call(material) ?? ''), set: (later: () => string) => (named = later) })
  return material
}
/** The material of every plant close enough to have leaves: trunk, hearts, cards and fronds in one, so one shader draws them all. */
function foliage(map: T.Texture) {
  return keeping(
    // Where the picture is smoothed over several samples a pixel, a leaf's edge is smoothed with it (alpha to
    // coverage). That leaves the edge's own alpha in the picture, and the page behind would show through it as a
    // pale rim round every leaf, so the blending keeps the leaf's colour and the picture's alpha.
    new T.MeshLambertMaterial({
      vertexColors: true,
      map,
      side: T.DoubleSide,
      alphaTest: 0.42,
      alphaToCoverage: true,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.ZeroFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
    }),
    (shader) => {
      shader.uniforms.leafTime = breeze.leafTime
      shader.uniforms.leafWind = breeze.leafWind
      shader.uniforms.leafNight = leavesNight
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#define LEAF_AIR\n' + pars + lightPars + 'uniform float leafTime;\nuniform float leafWind;')
        // The plant's tint is for its leaves, not its wood.
        .replace('#include <color_vertex>', '#include <color_vertex>\n#if defined(USE_INSTANCING_COLOR) && defined(USE_COLOR)\nvColor.rgb = color * mix(vec3(1.0), instanceColor.rgb, leaf.w);\n#endif')
        .replace('#include <normal_vertex>', '#include <normal_vertex>' + lit)
        .replace('#include <begin_vertex>', '#include <begin_vertex>' + rise + slide)
        .replace('#include <project_vertex>', spread)
      // Leaves are seen from both sides and lit as part of the crown from either: a normal is not turned to face the eye.
      shader.fragmentShader = lighted(shader.fragmentShader)
        .replace('#include <common>', '#include <common>\nuniform float leafNight;')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
#ifdef USE_MAP
  // The points of a frond are thinner than a pixel from any way off, and the smaller copies of the sheet average them
  // away: a palm would lose a third of its head. They are given back what each halving takes. Leaves are broad enough.
  vec2 leafAlong = dFdx(vMapUv), leafDown = dFdy(vMapUv);
  if (vMapUv.x > 0.5) {
    vec2 leafTexels = vec2(textureSize(map, 0));
    vec2 leafStep = vec2(dot(leafAlong * leafTexels, leafAlong * leafTexels), dot(leafDown * leafTexels, leafDown * leafTexels));
    diffuseColor.a *= 1.0 + 0.3 * clamp(0.5 * log2(max(leafStep.x, leafStep.y)), 0.0, 5.0);
  }
  // Through dusk the cut-out rim of a leaf catches the sky and speckles. Tighten the cut and settle
  // the crown toward its darker heart. Daylight is untouched: leafNight is 0 until dusk.
  if (leafNight > 0.0) {
    diffuseColor.a = mix(diffuseColor.a, smoothstep(0.5, 0.82, diffuseColor.a), leafNight);
    diffuseColor.rgb *= mix(1.0, 0.8, leafNight);
  }
#endif
`,
        )
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;')
    },
    'atlas-foliage',
  )
}
/** The same plants for the shadow pass: the cards face the sun there, and their leaves let light through between them. */
const foliageShadow = (map: T.Texture) =>
  keeping(
    new T.MeshDepthMaterial({ map, alphaTest: 0.5, side: T.DoubleSide }),
    (shader) => (shader.vertexShader = shader.vertexShader.replace('#include <common>', pars).replace('#include <begin_vertex>', '#include <begin_vertex>' + rise).replace('#include <project_vertex>', 'float hedgeLeaf = 0.0;' + spread)),
    'atlas-foliage-shadow',
  )

/** The forms already drawn, by name. Drawing one takes a millisecond or so, and every set of greenery on the page uses the same ones. */
const drawnForms = new Map<string, { attributes: Record<string, T.BufferAttribute>; index: T.BufferAttribute; solid?: number }>()
function modelled(name: string, make: () => Form) {
  let form = drawnForms.get(name)
  if (!form) {
    const g = welded(make().geometry())
    drawnForms.set(name, (form = { attributes: g.attributes as Record<string, T.BufferAttribute>, index: g.index!, solid: g.userData.solid }))
  }
  const geometry = new T.BufferGeometry()
  for (const [key, from] of Object.entries(form.attributes)) geometry.setAttribute(key, new T.BufferAttribute(from.array, from.itemSize))
  geometry.setIndex(new T.BufferAttribute(form.index.array, 1))
  if (form.solid !== undefined) geometry.userData.solid = form.solid
  return geometry
}
/** A hedge longer than this is drawn in lengths, so that its leaves stay leaves. */
const longest = 4
function lengths(p: Plant): Plant[] {
  if (p.kind !== 'hedge' || p.size <= longest * 1.1) return [p]
  const n = Math.ceil(p.size / longest)
  return Array.from({ length: n }, (_, i) => {
    const off = ((i + 0.5) / n - 0.5) * p.size
    return { ...p, x: p.x + Math.cos(p.turn) * off, z: p.z - Math.sin(p.turn) * off, size: p.size / n }
  })
}
/** A shrub or a hedge that was measured, which is drawn from farther off than the ones planted by rule. */
const measured = (p: Plant) => (p.kind === 'hedge' ? p.wide !== undefined : p.kind === 'shrub' ? p.tall !== undefined : true)

/** The tint of a flowering tree drawn as one mass, which has no flowers of its own: part of the way from its green to them. */
function inFlower(p: Plant, tint: T.Color) {
  const petals = hex(flowers[formFor(p)][1]),
    leaves = hex(greens.flowering[3])
  return tint.lerp(new T.Color(petals.r / leaves.r, petals.g / leaves.g, petals.b / leaves.b), 0.2)
}

/**
 * What the single masses are drawn with: boughs of light and shade a few metres across, and an outline
 * with leaves missing from it, so that a crown seen from high up is a tree's and not a polished stone.
 */
function clumped() {
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.FrontSide })
  return keeping(material, (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + lightPars + 'varying vec3 vBough;\nvarying float vEdge;')
      .replace('#include <normal_vertex>', '#include <normal_vertex>' + lit)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBough = (instanceMatrix * vec4(position, 1.0)).xyz;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvEdge = abs(normalize(transformedNormal).z);')
    shader.fragmentShader = lighted(shader.fragmentShader)
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vBough;
varying float vEdge;
float boughHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1137, 0.0973));
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float bough(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 e = vec2(0.0, 1.0);
  return mix(
    mix(mix(boughHash(i), boughHash(i + e.yxx), f.x), mix(boughHash(i + e.xyx), boughHash(i + e.yyx), f.x), f.y),
    mix(mix(boughHash(i + e.xxy), boughHash(i + e.yxy), f.x), mix(boughHash(i + e.xyy), boughHash(i + 1.0), f.x), f.y), f.z);
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec3 boughAt = vBough + vec3(4000.0, 40.0, 4000.0);
float boughFine = 1.0 - smoothstep(0.7, 2.2, max(length(dFdx(vBough.xz)), length(dFdy(vBough.xz))));
float boughBig, boughSmall = 0.5;
if (boughFine > 0.0) {
  boughBig = bough(boughAt / 2.6);
  boughSmall = mix(0.5, bough(boughAt / 0.9), boughFine);
} else boughBig = 0.5 + 0.7 * (boughHash(floor(boughAt / 2.6)) - 0.5); // Boughs finer than a pixel: one tone to each, as even as theirs.
if (vEdge < 0.42 * boughSmall) discard;
diffuseColor.rgb *= 0.42 + 0.72 * boughBig + 0.5 * boughSmall;
diffuseColor.g *= 1.0 + 0.06 * (boughBig - 0.5);`,
      )
  }, 'atlas-boughs')
}

/**
 * The greenery as drawn: for each form one mesh of detailed plants near the middle of the view and
 * one of plain ones for the rest, and for each kind one of masses for the whole island. Plants are
 * moved between them as the view moves. A form with no plants has no mesh. From high up, a crown
 * narrower than `least` of the view's half width is left out.
 */
export function flora(plants: Plant[], ground = 0.5, least = 0) {
  const group = new T.Group()
  group.name = 'Greenery'
  const plain = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const clumps = clumped()
  const leaves = leafSheet()
  const leafy = foliage(leaves)
  const shadow = foliageShadow(leaves)
  type Set = { kind: Kind; of: Plant[]; matrices: Float32Array; tints: Float32Array; stands: Float32Array; near?: T.InstancedMesh; far?: T.InstancedMesh; dot?: T.InstancedMesh }
  const sets: Set[] = []
  /** Which of a kind's single masses are drawn: every one, none, or those a rule picks. */
  type Which = 'all' | 'none' | ((p: Plant) => boolean)
  const masses: ((which: Which, trunks?: boolean) => void)[] = []
  // True when every form is sent to the card whether or not it has a plant to draw (`steady`, below).
  let steady = false
  /** The share of a detailed crown's cards of leaves that is drawn (leafShare). */
  let share = 1
  /** The same for a plain shrub, which on most maps is a few pixels wide. */
  let shrubShare = 1
  /** And for a plain crown where no crown is detailed: a few cards round the hearts, which already fill it, are the same picture. After dark fewer still tell. */
  let plainShare = 1
  const trims: (() => void)[] = []
  const counts: Partial<Record<Kind, number>> = {}
  const sorted = new Map<string, Plant[]>()
  for (const p of plants) {
    counts[p.kind] = (counts[p.kind] ?? 0) + 1
    const key = p.kind + ':' + formFor(p)
    if (!sorted.has(key)) sorted.set(key, [])
    sorted.get(key)!.push(...lengths(p))
  }
  function mesh(kind: Kind, name: string, make: () => Form, count: number, material: T.Material) {
    const geometry = modelled(name, make)
    const solid: number | undefined = geometry.userData.solid
    const m = new T.InstancedMesh(geometry, material, count)
    let ranged: (() => void) | undefined, untrimmed: (() => void) | undefined
    if (solid !== undefined) {
      // The shadow is cast by the trunk, the limbs, the hearts and the highest of the cards:
      // they are what makes the shade under a tree leafy and not a blot.
      // A hedge is a thin row of them, and keeps them all; so does a plain crown, which has few.
      const few = kind === 'hedge' || !name.endsWith('near')
      const small = kind === 'shrub' && few
      ranged = () => {
        const cards = (geometry.index!.count - solid) / 6
        // On a map a crown is a few dozen cells of the shadow map wide: a third of its cards, and nothing inside them, throw a shadow with the light coming through.
        const [from, part] = kind === 'hedge' ? [0, 0] : few || !headed.has(kind) ? [0, few ? (small || share === 1 ? 1 : 0.5) : 0.6] : share < 1 ? [solid, 0.34] : [0, 0.6]
        geometry.setDrawRange(from, solid - from + Math.round(cards * part) * 6)
      }
      const trim = () => {
        const cards = (geometry.index!.count - solid) / 6
        // A shrub four or five pixels wide is its leaves: a handful of them hide all there is behind.
        const from = small && shrubShare < 0.5 ? solid : 0
        geometry.setDrawRange(from, solid - from + Math.round(cards * (small ? shrubShare : few ? (kind === 'hedge' ? Math.max(0.5, shrubShare) : plainShare) : share)) * 6)
      }
      untrimmed = trim
      trims.push(trim)
    }
    // Some plants are only there for the shadow they throw into the view.
    let shown = 0
    m.onBeforeShadow = () => {
      shown = m.count
      m.count = m.userData.casts ?? m.count
      ranged?.()
    }
    m.onAfterShadow = () => {
      m.count = shown
      untrimmed?.()
    }
    if (material === leafy) {
      geometry.setAttribute('stand', new T.InstancedBufferAttribute(new Float32Array(count * 4), 4))
      m.customDepthMaterial = shadow
    }
    m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
    m.count = 0
    m.visible = false
    m.castShadow = true
    // Leaves take no shadows: at this size a shadow map only speckles them.
    m.receiveShadow = false
    // The plants of a kind are spread over the whole island, so the mesh is always in view.
    m.frustumCulled = false
    // Crowns hide more than anything else in a view, so they go first, and what they hide is not shaded.
    m.renderOrder = -0.5
    m.name = kind
    m.userData.form = name.split(' ').at(-1)
    group.add(m)
    return m
  }
  for (const kind of Object.keys(forms) as Kind[]) {
    const { models, dot } = forms[kind]
    let first: Set | undefined
    for (const [which, { near, far }] of models.entries()) {
      const of = sorted.get(kind + ':' + which)
      if (!of) continue
      const set: Set = { kind, of, matrices: new Float32Array(of.length * 16), tints: new Float32Array(of.length * 3), stands: new Float32Array(of.length * 4) }
      of.forEach((p, i) => {
        placing(p, ground).toArray(set.matrices, i * 16)
        tint(p).toArray(set.tints, i * 3)
        set.stands.set(standing(p), i * 4)
      })
      set.near = mesh(kind, `${kind} ${which} near`, near, of.length, leafy)
      if (far && of.some(measured)) set.far = mesh(kind, `${kind} ${which} far`, far, of.length, leafy)
      sets.push(set)
      first ??= set
    }
    if (!dot || !first) continue
    const all = sets.filter((s) => s.kind === kind)
    const each = all.flatMap(({ of, matrices, tints }) =>
      of.map((p, i) => ({ p, matrix: matrices.subarray(i * 16, i * 16 + 16), tint: kind === 'flowering' ? inFlower(p, new T.Color().fromArray(tints, i * 3)).toArray() : tints.subarray(i * 3, i * 3 + 3) })),
    )
    const m = (first.dot = mesh(kind, `${kind} dot`, dot, each.length, palms.has(kind) ? plain : clumps))
    // The view of the whole island shows them all and nothing moves in it, so they are set down once for it.
    let held: Which = 'none'
    masses.push((which, trunks = true) => {
      m.geometry.setDrawRange(0, trunks ? Infinity : m.geometry.getAttribute('position').count - trunkCorners)
      if (typeof which === 'function' || (which === 'all' && held !== 'all')) {
        const shown = typeof which === 'function' ? each.filter(({ p }) => which(p)) : each
        shown.forEach(({ matrix, tint }, n) => {
          m.instanceMatrix.array.set(matrix, n * 16)
          m.instanceColor!.array.set(tint, n * 3)
        })
        m.count = shown.length
        m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true
      } else if (which === 'all') m.count = each.length
      if (which !== 'none') held = which
      else m.count = 0
      m.visible = steady || m.count > 0
    })
  }
  let state = ''
  const last = new T.Vector3(Infinity, 0, 0)
  /** How far round `last` the detailed plants reach, and how far any plant is drawn at all. */
  let reach = 0,
    drawn = 0,
    held: Frame | undefined
  /** True once a frame has been asked for: the sheet is drawn for the one after it. */
  let asked = false
  /** Hands a mesh the plants it is to draw. With `depth`, the nearest go first: a crown behind another is then hidden before it is shaded. */
  /**
   * Gives a mesh the plants to `keep`, nearest first where their `depth` is told. Those that are not `seen` come last, and
   * only cast. Where told which `cast`, those come first, and the rest are only seen.
   */
  function fill(mesh: T.InstancedMesh | undefined, set: Set, keep: (i: number) => boolean, { depth, seen, cast }: { depth?: (i: number) => number; seen?: (i: number) => boolean; cast?: (i: number) => boolean } = {}) {
    if (!mesh) return
    let n = 0
    let kept = set.of.map((_, i) => i).filter(keep)
    const shown = seen ? kept.filter(seen) : kept
    if (shown.length < kept.length) kept = [...shown, ...kept.filter((i) => !seen!(i))]
    const casting = cast && kept.filter(cast)
    if (casting) kept = [...casting, ...kept.filter((i) => !cast(i))]
    if (depth) {
      const far = new Map(kept.map((i) => [i, depth(i)]))
      kept.sort((a, b) => far.get(a)! - far.get(b)!)
    }
    const stand = mesh.geometry.getAttribute('stand') as T.InstancedBufferAttribute
    const to = mesh.instanceMatrix.array as Float32Array,
      colours = mesh.instanceColor!.array as Float32Array,
      stands = stand.array as Float32Array
    for (const i of kept) {
      to.set(set.matrices.subarray(i * 16, i * 16 + 16), n * 16)
      colours.set(set.tints.subarray(i * 3, i * 3 + 3), n * 3)
      stands.set(set.stands.subarray(i * 4, i * 4 + 4), n * 4)
      n++
    }
    mesh.count = shown.length
    mesh.userData.casts = casting?.length ?? n
    // An empty mesh is not sent at all: its shader is then not compiled until there is something to draw with it.
    mesh.visible = steady || n > 0
    if (!n) return
    // Only the plants drawn are sent again.
    for (const a of [mesh.instanceMatrix, mesh.instanceColor!, stand]) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, n * a.itemSize)
      a.needsUpdate = true
    }
  }
  /** The form each plant had when an eye in the air was last given its view, set by set, and what that view was. */
  let aired: { forms: Uint8Array[]; eye: T.Vector3; on: boolean; sharp: number } | undefined
  /** What the choice of a form goes by, worked out once: where each plant stands, how wide it is, and the least width in pixels for its leaves and for its plain form. */
  let gauges: { x: Float32Array; z: Float32Array; wide: Float32Array; leaves: Float32Array; plain: Float32Array; below: Uint8Array }[] | undefined
  const [none, near, far, mass] = [0, 1, 2, 3]
  const gauge = (set: Set) => {
    const of = <A,>(make: (p: Plant) => number, into: { from: (all: Plant[], make: (p: Plant) => number) => A }) => into.from(set.of, make)
    const plainly = (p: Plant) => !!set.far && measured(p)
    return {
      x: of((p) => p.x, Float32Array),
      z: of((p) => p.z, Float32Array),
      wide: of(breadth, Float32Array),
      leaves: of((p) => (!set.near ? Infinity : plainly(p) ? fineFrom(p) : shrubFrom), Float32Array),
      plain: of((p) => (!plainly(p) ? Infinity : p.kind === 'hedge' ? 0 : p.kind === 'shrub' ? shrubFrom : massFrom), Float32Array),
      below: of((p) => (set.kind === 'shrub' || set.kind === 'hedge' ? none : mass), Uint8Array),
    }
  }
  /** Gives every plant the form that its width on the screen is worth to an eye in the air. Returns true when any changed hands. */
  function aloft(on: boolean, centre: T.Vector3, wanted: number, { eye, sharp, still = true }: Air) {
    const off = Math.hypot(eye.x - centre.x, eye.y, eye.z - centre.z)
    // On the way a plant may be a little larger than it was judged to be. Where the eye comes to rest they are judged again.
    if (aired && aired.on === on && Math.abs(sharp / aired.sharp - 1) < 0.08 && aired.eye.distanceTo(eye) < (still ? 1 : Math.max(6, off * 0.15))) return false
    gauges ??= sets.map(gauge)
    let same = !!aired
    // What stands well behind the eye is one mass too: it is there for its shade, and for a turn of the view.
    const [ax, az] = [centre.x - eye.x, centre.z - eye.z],
      behind = -60 * Math.hypot(ax, az)
    const forms = gauges.map(({ x, z, wide, leaves, plain, below }, k) => {
      const now = new Uint8Array(x.length),
        was = aired?.forms[k]
      for (let i = 0; i < now.length; i++) {
        const [dx, dz, cx, cz] = [x[i] - eye.x, z[i] - eye.z, x[i] - centre.x, z[i] - centre.z]
        const pixels = (wide[i] * sharp) / Math.max(4, Math.sqrt(dx * dx + eye.y * eye.y + dz * dz))
        now[i] = on && pixels >= leaves[i] && cx * cx + cz * cz < wanted * wanted ? near : pixels >= plain[i] && dx * ax + dz * az >= behind ? far : plain[i] === Infinity ? none : below[i]
        if (same && was![i] !== now[i]) same = false
      }
      return now
    })
    aired = { forms, eye: eye.clone(), on, sharp }
    if (same) return false
    // The next view of another sort is worked out afresh.
    state = ''
    held = undefined
    // As many leaves as a crown well in front of the middle of the view needs, so that a turn of the view changes none.
    share = leafShare(sharp / (off * 0.4))
    shrubShare = plainShare = 1
    for (const trim of trims) trim()
    const massed = new Set<Plant>()
    sets.forEach((set, k) => {
      if (set.dot) set.dot.castShadow = true
      if (set.kind === 'shrub') for (const m of [set.near, set.far]) if (m) m.castShadow = true
      fill(set.near, set, (i) => forms[k][i] === near)
      fill(set.far, set, (i) => forms[k][i] === far)
      set.of.forEach((p, i) => forms[k][i] === mass && massed.add(p))
    })
    for (const show of masses) show((p) => massed.has(p))
    return true
  }
  return {
    group,
    /** How many plants of each kind there are. */
    counts,
    /**
     * Draws the plants within `radius` metres of `centre` in detail when `on`, and the rest
     * plainly. With `only`, plants well outside that view are not drawn at all, which is right for
     * the map, whose camera sees no farther than its frame, and wrong for an eye at street level:
     * 'street' gives it the far ones as single masses. An eye in the air (`Air`) gives each plant the form its width on
     * the screen is worth, as far as the horizon. With `frame`, detail stops at the edges of the view.
     * Returns true when plants changed hands, so the caller can redraw its shadows.
     */
    detail(on: boolean, centre: T.Vector3, radius: number, only: boolean | 'street' | Air = false, frame?: Frame) {
      // The first picture is not kept waiting for the leaves, and the next has them.
      const leaved = (on || asked) && leavesReady()
      asked = true
      if (typeof only === 'object') return aloft(on, centre, Math.min(900, radius * 1.15 + 40), only) || leaved
      aired = undefined
      // Detailed plants reach a little past the view, and no farther than a detailed plant can be told from a plain one.
      const wanted = on ? Math.min(900, radius * 1.15 + 40) : 0
      // What stands outside the view still throws its shade into it, so the drawn ground is wider than the view.
      const needed = only === true ? radius * 1.1 + 50 : Infinity
      const next = on ? 'near' : only === true && radius > farOff ? 'dot' : only === true && radius > shrubsOff ? 'trees' : 'far'
      const moved = last.distanceTo(centre)
      const fits = needed === Infinity ? drawn === Infinity : needed + moved <= drawn && drawn < needed * 2.4 + 200
      const turned = !!frame && !!held && turnedFrom(frame, held)
      // A view told by its frame is chosen for that frame, with room to pan before it is chosen again. From afar there is nothing to choose.
      const fitted = next === 'dot' ? undefined : frame
      const step = fitted && !on ? Math.max(14, radius * 0.06) : 14
      const by = moved < (frame || only === 'street' ? step : wanted * 0.12) && Math.abs(radius - reach) < reach * (frame ? 0.05 : 0.15)
      if (next === state && fits && (!on && !fitted ? true : !turned && !fitted === !held && by)) return leaved
      held = fitted
      share = leafShare(frame?.sharp)
      shrubShare = Math.min(1, Math.max(0.2, (frame?.sharp ?? Infinity) / 24))
      plainShare = on || only !== true ? 1 : Math.min(1, Math.max(0.4, (frame?.sharp ?? Infinity) / 6.5)) * (leavesNight.value < 0.45 ? 1 : 0.6)
      for (const trim of trims) trim()
      state = next
      last.copy(centre)
      reach = radius
      drawn = only === true ? needed * 1.35 + 60 : Infinity
      // An eye on the street has the whole island before it, most of it behind the first houses.
      const street = only === 'street'
      const room = Math.max(24, step + 10)
      const inFrame = (f: Frame, p: Plant) => framed(f, p.x - centre.x, p.z - centre.z, room)
      const castsIn = (f: Frame, p: Plant) => shades(f, p.x - centre.x, p.z - centre.z, extent(p).height, room)
      /** Where no plant is detailed (a wider view, night, a slow machine), a tree too narrow on the screen for its plain form to tell is one mass. */
      const massed = (p: Plant) => !on && !!fitted && !street && p.kind !== 'shrub' && p.kind !== 'hedge' && breadth(p) * (fitted.sharp ?? Infinity) < boulder
      for (const set of sets) {
        const away = (i: number) => Math.hypot(set.of[i].x - centre.x, set.of[i].z - centre.z)
        // In a close view a plain plant is drawn where the frame reaches, and one whose shade falls into it from outside is there for its shadow alone.
        const seen = (i: number) => (fitted ? inFrame(fitted, set.of[i]) : drawn === Infinity || away(i) < drawn)
        const kept = (i: number) => seen(i) || (!!fitted && castsIn(fitted, set.of[i]))
        const worth = (i: number) => {
          const sharp = street ? eyeful / Math.max(4, away(i)) : (frame?.sharp ?? Infinity)
          return !measured(set.of[i]) || !set.far || breadth(set.of[i]) * sharp >= fineFrom(set.of[i])
        }
        const close = (i: number) => on && away(i) < wanted && worth(i) && (!frame || framed(frame, set.of[i].x - centre.x, set.of[i].z - centre.z))
        const turn = ((frame?.bearing ?? 0) * Math.PI) / 180
        if (set.kind === 'shrub') for (const m of [set.near, set.far]) if (m) m.castShadow = street || (frame?.sharp ?? Infinity) >= shrubShade
        // On the street the shadow map lies close about the eye.
        const about = street ? (i: number) => away(i) < shadeOff : undefined
        if (set.dot) set.dot.castShadow = !street
        const depth = frame && ((i: number) => set.of[i].x * Math.sin(turn) - set.of[i].z * Math.cos(turn))
        fill(set.near, set, close, { depth, cast: about })
        fill(set.far, set, (i) => next !== 'dot' && !(next === 'trees' && set.kind === 'shrub') && measured(set.of[i]) && !massed(set.of[i]) && kept(i) && !close(i) && !(street && away(i) > massOff), { depth: fitted ? (i) => (seen(i) ? 0 : 1e6) + depth!(i) : undefined, seen, cast: about })
      }
      for (const show of masses) show(next === 'dot' ? (least ? (p) => extent(p).radius * 2 >= least * radius : 'all') : street ? (p) => Math.hypot(p.x - centre.x, p.z - centre.z) > Math.max(massOff, wanted) && Math.hypot(p.x - centre.x, p.z - centre.z) < lostOff : fitted ? (p) => massed(p) && (inFrame(fitted, p) || castsIn(fitted, p)) : 'none', next !== 'dot')
      return true
    },
    /**
     * Sends every form to the card from the first frame, with or without a plant to draw. A scene
     * that counts what it holds on the card, and expects the count to stand still once its views
     * have all been seen, asks for this (the storm replay). The atlas does not: it keeps a form's
     * shader out of the first picture until there is something to draw with it.
     */
    steady() {
      steady = true
      for (const set of sets) for (const mesh of [set.near, set.far, set.dot]) if (mesh) mesh.visible = true
    },
    dispose() {
      for (const set of sets)
        for (const mesh of [set.near, set.far, set.dot]) {
          mesh?.geometry.dispose()
          mesh?.dispose()
        }
      clumps.dispose()
      plain.dispose()
      leafy.dispose()
      shadow.dispose()
      leaveSheet()
    },
  }
}

export type XY = [number, number]
/** What the planting rules read: the mapped streets, parks and buildings, and where the water is. */
export type Grounds = {
  /** Streets that carry trees: their centre lines and widths in scene metres. `major` marks the boulevards. */
  streets: { id: number; points: XY[]; width: number; major: boolean }[]
  /** Every paved line, tree-lined or not: nothing is planted on one. */
  ways: { points: XY[]; width: number }[]
  /** Parks and gardens. */
  parks: { id: number; ring: XY[] }[]
  /** Outlines nothing may be planted on: pitches, pools, runways, aprons, piers. */
  kept: XY[][]
  /** Building outlines, with the id of each. Shrubs and yard trees stand beside them. */
  buildings: { id: number; ring: XY[] }[]
  /** Metres from a point of land to the nearest water. */
  toWater: (x: number, z: number) => number
  /** True where trees come from a survey instead and none are to be planted by rule. */
  surveyed: (x: number, z: number) => boolean
  /** True where nothing at all is planted: the Village's own street model. */
  modelled: (x: number, z: number) => boolean
}
const inside = (x: number, z: number, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
  }
  return hit
}
/** A grid over the island marking the ground that is taken: by a building, a road, or a plant already placed. */
function taken(grounds: Grounds, size = 2) {
  const all = [...grounds.ways.flatMap((w) => w.points), ...grounds.buildings.flatMap((b) => b.ring), ...grounds.parks.flatMap((p) => p.ring)]
  const west = Math.min(...all.map((p) => p[0])) - 20,
    north = Math.min(...all.map((p) => p[1])) - 20
  const width = Math.ceil((Math.max(...all.map((p) => p[0])) + 20 - west) / size),
    height = Math.ceil((Math.max(...all.map((p) => p[1])) + 20 - north) / size)
  const cells = new Uint8Array(width * height)
  const disc = (x: number, z: number, r: number) => {
    const reach = Math.ceil(r / size),
      far = (r + size * 0.5) ** 2
    const col = Math.floor((x - west) / size),
      row = Math.floor((z - north) / size)
    for (let j = row - reach; j <= row + reach; j++)
      for (let i = col - reach; i <= col + reach; i++) {
        if (i < 0 || j < 0 || i >= width || j >= height) continue
        if ((west + (i + 0.5) * size - x) ** 2 + (north + (j + 0.5) * size - z) ** 2 <= far) cells[j * width + i] = 1
      }
  }
  const fill = (ring: XY[]) => {
    // Edge by edge, each telling the rows it crosses where: a drawn-out outline has a hundred rows and a hundred edges.
    const rows = new Map<number, number[]>()
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const ax = ring[i][0],
        az = ring[i][1],
        bx = ring[j][0],
        bz = ring[j][1]
      const last = Math.min(height - 1, Math.floor((Math.max(az, bz) - north) / size))
      for (let row = Math.max(0, Math.floor((Math.min(az, bz) - north) / size)); row <= last; row++) {
        const z = north + (row + 0.5) * size
        if (az > z === bz > z) continue
        const hit = ax + ((z - az) / (bz - az)) * (bx - ax),
          hits = rows.get(row)
        if (hits) hits.push(hit)
        else rows.set(row, [hit])
      }
    }
    for (const [row, hits] of rows) {
      hits.sort((a, b) => a - b)
      for (let k = 0; k + 1 < hits.length; k += 2)
        for (let col = Math.max(0, Math.floor((hits[k] - west) / size)); col <= Math.min(width - 1, Math.floor((hits[k + 1] - west) / size)); col++) cells[row * width + col] = 1
    }
  }
  for (const { points, width: w } of grounds.ways)
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        dx = points[i][0] - x,
        dz = points[i][1] - z
      const long = Math.hypot(dx, dz)
      for (let d = 0; d <= long; d += size * 0.7) disc(x + (dx * d) / (long || 1), z + (dz * d) / (long || 1), w / 2)
    }
  for (const b of grounds.buildings) fill(b.ring)
  for (const ring of grounds.kept) fill(ring)
  return {
    /** True when the ground within `r` metres of a point is free. */
    free(x: number, z: number, r: number) {
      const reach = Math.ceil(r / size)
      const col = Math.floor((x - west) / size),
        row = Math.floor((z - north) / size)
      for (let j = row - reach; j <= row + reach; j++)
        for (let i = col - reach; i <= col + reach; i++) {
          if (i < 0 || j < 0 || i >= width || j >= height) return false
          if (cells[j * width + i] && Math.hypot(west + (i + 0.5) * size - x, north + (j + 0.5) * size - z) <= r + size * 0.5) return false
        }
      return true
    },
    take: disc,
  }
}
/**
 * Where the dressing's plants stand: trees along the streets, trees and shrubs in the parks,
 * shrubs, hedges and the odd tree beside the buildings. Every choice is made from the ids and
 * places of mapped things, so the island is planted the same way on every visit. Nothing is
 * planted on a building, a road, a pitch or the water, or where surveyed crowns are drawn.
 */
export function planting(grounds: Grounds): Plant[] {
  const plants: Plant[] = []
  const ground = taken(grounds)
  const dry = (x: number, z: number, by: number) => grounds.toWater(x, z) > by
  const tree = (kind: 'oak' | 'sabal' | 'royal', x: number, z: number, a: number, b: number) => {
    const u = chance(a, b, 7),
      v = chance(a, b, 8)
    const size = kind === 'oak' ? 3.9 + 3.6 * u * u + 0.8 * v : kind === 'sabal' ? 6.5 + 5 * u : 11 + 7 * u
    plants.push({ kind, x, z, size, tall: kind === 'oak' ? size * (1.45 + 0.4 * v) : undefined, turn: v * Math.PI * 2, tone: chance(a, b, 9) })
    ground.take(x, z, kind === 'oak' ? 2.2 : 1.2)
  }
  const kindFor = (h: number, oaks: number, sabals: number) => (h < oaks ? 'oak' : h < oaks + sabals ? 'sabal' : 'royal')
  // Along the streets: a tree every twenty metres or so, on alternate sides, set back from the kerb.
  for (const street of grounds.streets) {
    const habit = chance(street.id, 1)
    // A street is planted mostly in one kind. The boulevards lean to royal palms, the side streets to oaks.
    const [oaks, sabals] = street.major ? (habit < 0.45 ? [0.1, 0.15] : habit < 0.7 ? [0.15, 0.7] : [0.75, 0.15]) : habit < 0.62 ? [0.86, 0.1] : habit < 0.84 ? [0.45, 0.45] : habit < 0.93 ? [0.12, 0.2] : [0.1, 0.8]
    let n = 0,
      carried = 6 + 8 * chance(street.id, 2)
    for (let i = 1; i < street.points.length; i++) {
      const [x, z] = street.points[i - 1],
        dx = street.points[i][0] - x,
        dz = street.points[i][1] - z
      const long = Math.hypot(dx, dz)
      if (!long) continue
      let d = carried
      for (; d < long; d += 10 + 8 * chance(street.id, n, 3)) {
        n++
        const side = (n % 2 ? 1 : -1) * (street.width / 2 + 3.4 + 1.8 * chance(street.id, n, 4))
        const px = x + (dx * d - dz * side) / long,
          pz = z + (dz * d + dx * side) / long
        const kind = kindFor(chance(street.id, n, 5), oaks, sabals)
        if (grounds.surveyed(px, pz) || grounds.modelled(px, pz) || !dry(px, pz, 3) || !ground.free(px, pz, 0.4)) continue
        tree(kind, px, pz, street.id, n)
      }
      carried = d - long
    }
  }
  // In the parks: trees scattered over the grass, and shrubs along the edges.
  for (const park of grounds.parks) {
    const xs = park.ring.map((p) => p[0]),
      zs = park.ring.map((p) => p[1])
    const step = 14
    for (let gx = Math.min(...xs), i = 0; gx < Math.max(...xs); gx += step, i++)
      for (let gz = Math.min(...zs), j = 0; gz < Math.max(...zs); gz += step, j++) {
        if (chance(park.id + i, j, 1) > 0.42) continue
        const px = gx + step * chance(park.id + i, j, 2),
          pz = gz + step * chance(park.id + i, j, 3)
        if (!inside(px, pz, park.ring) || grounds.surveyed(px, pz) || grounds.modelled(px, pz) || !dry(px, pz, 4) || !ground.free(px, pz, 1.4)) continue
        tree(kindFor(chance(park.id + i, j, 4), 0.58, 0.3), px, pz, park.id + i, j)
      }
    for (let i = 0, j = park.ring.length - 1; i < park.ring.length; j = i++) {
      const [ax, az] = park.ring[j],
        [bx, bz] = park.ring[i]
      const long = Math.hypot(bx - ax, bz - az)
      for (let d = 3, k = 0; d < long; d += 5.5, k++) {
        if (chance(park.id + i, k, 5) > 0.4) continue
        for (const way of [2.2, -2.2]) {
          const px = ax + ((bx - ax) * d + (bz - az) * way) / long,
            pz = az + ((bz - az) * d - (bx - ax) * way) / long
          if (!inside(px, pz, park.ring) || grounds.modelled(px, pz) || !dry(px, pz, 2) || !ground.free(px, pz, 0.8)) continue
          plants.push({ kind: 'shrub', x: px, z: pz, size: 0.8 + 0.7 * chance(park.id + i, k, 6), turn: chance(park.id + i, k, 7) * 6.283, tone: chance(park.id + i, k, 8) })
          break
        }
      }
    }
  }
  // Beside the buildings: shrubs against the walls, here and there a hedge, and a tree in some yards.
  for (const { id, ring } of grounds.buildings) {
    let twice = 0
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i],
        [bx, bz] = ring[(i + 1) % ring.length]
      twice += ax * bz - bx * az
    }
    const size = Math.abs(twice) / 2
    if (size < 60 || size > 1400) continue
    const cx = ring.reduce((n, p) => n + p[0], 0) / ring.length,
      cz = ring.reduce((n, p) => n + p[1], 0) / ring.length
    if (grounds.modelled(cx, cz)) continue
    // Which side of each wall is outdoors depends on the way the outline runs.
    const turn = twice > 0 ? 1 : -1
    let longest = 0,
      best = -1
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i],
        [bx, bz] = ring[(i + 1) % ring.length]
      const long = Math.hypot(bx - ax, bz - az)
      if (long > longest) [longest, best] = [long, i]
      if (long < 3.5 || chance(id, i, 1) > 0.42) continue
      const count = long > 9 ? 2 : 1
      for (let k = 0; k < count; k++) {
        const r = 0.6 + 0.55 * chance(id, i, 2 + k)
        const t = (k + 0.3 + 0.4 * chance(id, i, 4 + k)) / count
        const off = (0.5 + r) * turn
        const px = ax + (bx - ax) * t + ((bz - az) / long) * off,
          pz = az + (bz - az) * t - ((bx - ax) / long) * off
        if (!dry(px, pz, 1.5) || !ground.free(px, pz, 0.4)) continue
        plants.push({ kind: 'shrub', x: px, z: pz, size: r, turn: chance(id, i, 6 + k) * 6.283, tone: chance(id, i, 8 + k) })
      }
    }
    if (best >= 0 && longest >= 7 && chance(id, 0, 20) < 0.18) {
      // A clipped hedge a little way off the longest wall, where there is room for it.
      const [ax, az] = ring[best],
        [bx, bz] = ring[(best + 1) % ring.length]
      const off = (3.4 + 2 * chance(id, 0, 21)) * turn
      const long = Math.min(longest, 5 + 6 * chance(id, 0, 22))
      const mx = (ax + bx) / 2 + ((bz - az) / longest) * off,
        mz = (az + bz) / 2 - ((bx - ax) / longest) * off
      const ux = (bx - ax) / longest,
        uz = (bz - az) / longest
      const clear = [-0.5, -0.25, 0, 0.25, 0.5].every((k) => dry(mx + ux * long * k, mz + uz * long * k, 2) && ground.free(mx + ux * long * k, mz + uz * long * k, 0.7))
      if (clear) {
        plants.push({ kind: 'hedge', x: mx, z: mz, size: long, tall: 0.9 + 0.5 * chance(id, 0, 23), turn: -Math.atan2(uz, ux), tone: chance(id, 0, 24) })
        for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) ground.take(mx + ux * long * k, mz + uz * long * k, 0.8)
      }
    }
    // Yard trees, off whichever sides have open ground: most lots have one, many two.
    const wanted = chance(id, 0, 30) < 0.82 ? (chance(id, 0, 34) < 0.45 ? 2 : 1) : 0
    const reach = Math.sqrt(size) * 0.7
    for (let k = 0, got = 0; k < 7 && got < wanted; k++) {
      const angle = chance(id, k, 31) * 6.283,
        far = reach + 3 + 4.5 * chance(id, k, 32)
      const px = cx + Math.cos(angle) * far,
        pz = cz + Math.sin(angle) * far
      if (grounds.surveyed(px, pz) || grounds.modelled(px, pz) || !dry(px, pz, 3) || !ground.free(px, pz, 1.2)) continue
      tree(kindFor(chance(id, k, 33), 0.56, 0.3), px, pz, id, k + 40)
      got++
    }
  }
  return plants
}
/**
 * A crown the lidar found, as a plant: at its own height and spread, with its lowest leaves at
 * `base` and the aerial's `green` where those are known. Its kind is the survey's where that says
 * (`named`), and otherwise told from its shape: a tall narrow crown is drawn as a palm, royal if it
 * is very tall, and anything else as an oak.
 */
export function crown(x: number, z: number, height: number, radius: number, i: number, named?: string, base?: number, green?: string): Plant {
  const slim = radius < 2.3 && height > 6.5 && height / radius > 3.6
  const kind = named && named in forms ? (named as Kind) : slim ? (height >= 12.5 ? 'royal' : 'sabal') : 'oak'
  const palm = palms.has(kind)
  const plant: Plant = { kind, x, z, size: palm ? height : Math.max(0.5, radius), turn: chance(i, 1) * Math.PI * 2, tone: chance(i, 2) }
  if (palm) plant.spread = Math.max(0.5, radius)
  else plant.tall = height
  if (base) plant.base = base
  if (green) plant.green = green
  return plant
}
/**
 * A list of surveyed trees as plants, keyed by where each stands so that none changes when another
 * is added. A row may end with two numbers more: where the trunk stands from the crown's middle,
 * east and south, in tenths of a metre as the rest are.
 */
export function grove({ kinds, greens, trees }: Grove): Plant[] {
  return trees.map((row) => {
    const [x, z, height, radius, base, kind, green, east = 0, south = 0] = row as readonly number[]
    const plant = crown(x / 10, z / 10, height / 10, radius / 10, Math.imul(x, 73856093) ^ Math.imul(z, 19349663), kinds[kind], base / 10, greens[green])
    if (east || south) plant.foot = [east / 10, south / 10]
    return plant
  })
}
