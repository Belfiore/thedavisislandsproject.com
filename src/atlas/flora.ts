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
// Three things make a crown look like leaves and stay cheap. All of it is cards of leaves cut out of
// one drawn sheet, and each card turns to face the eye, so none is ever seen edge on and the crown's
// outline is always leafy. A few wide ones deep inside it, in shade, close it to the sky but for a gap
// here and there, through which its limbs show; there is no solid thing among the leaves. And the
// cards are lit as clumps of one crown, light on the side of the sky and dark in the valleys between the boughs.
import * as T from 'three'
import type { Grove } from '../content/scene'
import type { Budget } from './budget'
import { packed } from './patches'
import { welded } from './weld'

export type Kind = 'oak' | 'broadleaf' | 'sabal' | 'royal' | 'coconut' | 'queen' | 'date' | 'fan' | 'conifer' | 'crape' | 'mangrove' | 'flowering' | 'areca' | 'paradise' | 'shrub' | 'hedge'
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
  /** The survey's own name for it, where that is finer than `kind`: a laurel oak is an oak here, and has a form and a green of its own. */
  species?: string
  /** Placed by rule beside an outline on the map, and not seen (planting). */
  ruled?: true
}
/**
 * The trees the survey tells apart that are drawn with the forms of a kind near them: which kind, which of its forms, and the
 * green it goes toward where the aerial gives none. A form chosen by the crown's own shape is left out here (formFor).
 */
const species: Record<string, { kind: Kind; form?: number; green?: string }> = {
  laurel: { kind: 'oak', green: '#56643f' },
  camphor: { kind: 'broadleaf', form: 2, green: '#77883f' },
  elm: { kind: 'broadleaf', form: 2 },
  ficus: { kind: 'broadleaf', form: 0, green: '#4c5f3a' },
  magnolia: { kind: 'broadleaf', form: 3 },
  seagrape: { kind: 'broadleaf', form: 0, green: '#66803f' },
  norfolk: { kind: 'conifer', form: 0 },
  cypress: { kind: 'conifer', form: 1 },
  pine: { kind: 'conifer', form: 2 },
  casuarina: { kind: 'conifer', form: 3, green: '#8c9870' },
  foxtail: { kind: 'royal', form: 1 },
  bismarck: { kind: 'sabal', form: 2 },
  poinciana: { kind: 'flowering', form: 3 },
  jacaranda: { kind: 'flowering', form: 3 },
  bougainvillea: { kind: 'shrub', form: 2 },
  sago: { kind: 'shrub', form: 3 },
}
/** Every name a survey may give a plant. */
export const speciesNames = Object.keys(species)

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
  /** Six boughs: two of the small leaves of an oak, one for a card near the eye and a fuller one for a larger card from afar, and in a quarter of a square each one of broad glossy leaves, one of fine loose ones, one of needles and one of bare twigs. */
  boughs: [
    [0, 0, 0.25, 0.5],
    [0.25, 0, 0.25, 0.5],
    [0, 0.5, 0.125, 0.25],
    [0.125, 0.5, 0.125, 0.25],
    [0, 0.75, 0.125, 0.25],
    [0.125, 0.75, 0.125, 0.25],
  ] as Cell[],
  /** The fourth square has a white strip for smooth wood and whatever has a color of its own, the thick shaded bough that closes the inside of a crown, the middle of that bough, which has hardly any air in it, for the sides of a hedge, and the furrowed bark of a round tree. */
  solid: [0.476, 0.75, 0, 0] as Cell,
  shade: [0.25, 0.5, 0.15625, 0.3125] as Cell,
  thick: [0.292, 0.584, 0.072, 0.144] as Cell,
  bark: [0.254, 0.824, 0.19, 0.166] as Cell,
  /** Feathers run from the stem at the left to the tip at the right. */
  feather: [0.502, 0.008, 0.496, 0.234] as Cell,
  plume: [0.502, 0.258, 0.496, 0.234] as Cell,
  /** A fan and a conifer's bough run from the stem at the bottom to the tip at the top. */
  fan: [0.504, 0.508, 0.242, 0.484] as Cell,
  needles: [0.754, 0.508, 0.242, 0.484] as Cell,
}
/** How much of its square of the sheet a card shows. The margin is clear air, so that in the small copies of the sheet, where a texel is a sixteenth of the square, no line of the next bough's leaves is seen along a card's edge. */
const inset = 0.9
function normal(x: number, y: number, z: number): V {
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}
const lerp = T.MathUtils.lerp,
  clamp = T.MathUtils.clamp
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
  /** How many corners come before the first of the cards of which a share may be drawn: the trunk, the limbs, the fronds and the inside of the crown. */
  solid?: number
  /** The corners of the wide cards that close the inside of a crown, from the first to the one after the last. Its shadow does without them. */
  heart?: [number, number]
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
  card(c: V, n: V, size: number, spin: number, bough: number | 'shade', tone: T.Color, leafy = 1) {
    // Those deep inside a crown count with its trunk: they are drawn however few of the others are.
    if (bough !== 'shade') this.solid ??= this.positions.length / 3
    const [u, v, wide, high] = bough === 'shade' ? cells.shade : cells.boughs[bough]
    const cos = Math.cos(spin) * size,
      sin = Math.sin(spin) * size
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => ({ x: a * cos - b * sin, y: a * sin + b * cos, u: u + (a * inset * 0.5 + 0.5) * wide, v: v + (b * inset * 0.5 + 0.5) * high }))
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
      this.put(p, normal(u[0] / radii[0], u[1] / radii[1], u[2] / radii[2]), colour.copy(dark).lerp(light, T.MathUtils.smoothstep(u[1], -0.55, 0.85)), undefined, undefined, leafy)
    }
  }
  /**
   * A round stem through a run of points, as wide at each as `radii` says. With `barked` it reads the bark of the sheet, once
   * round it and once from foot to head, and with `flare` its foot spreads into so many roots.
   */
  stem(points: V[], radii: number[], sides: number, colours: T.Color[], leafy = 0, barked = false, flare = 0) {
    const ring = (i: number, k: number): [V, V] => {
      const a = (k / sides) * Math.PI * 2
      const n: V = [Math.cos(a), 0, Math.sin(a)]
      const r = radii[i] * (flare && i < 2 ? 1 + (i ? 0.1 : 0.42) * Math.cos(a * flare + 0.7) : 1)
      return [[points[i][0] + n[0] * r, points[i][1], points[i][2] + n[2] * r], n]
    }
    const [u, v, wide, high] = cells.bark
    const seat = (i: number, k: number): [number, number] | [] => (barked ? [u + (wide * k) / sides, v + (high * i) / (points.length - 1)] : [])
    for (let i = 0; i + 1 < points.length; i++)
      for (let k = 0; k < sides; k++) {
        const [a, na] = ring(i, k),
          [b, nb] = ring(i, k + 1),
          [c, nc] = ring(i + 1, k),
          [d, nd] = ring(i + 1, k + 1)
        const low = colours[Math.min(i, colours.length - 1)],
          high = colours[Math.min(i + 1, colours.length - 1)]
        for (const [p, n, tone, at] of [
          [a, na, low, seat(i, k)],
          [c, nc, high, seat(i + 1, k)],
          [b, nb, low, seat(i, k + 1)],
          [b, nb, low, seat(i, k + 1)],
          [c, nc, high, seat(i + 1, k)],
          [d, nd, high, seat(i + 1, k + 1)],
        ] as const)
          this.put(p, n, tone, at[0], at[1], leafy)
      }
  }
  /**
   * A frond: a strip along a curved rib, reading one frond of the sheet from stem to tip. `half` is
   * its half-width. With a `fold` the two sides hang from the rib by that much of their width, or
   * stand up from it if it is less than nothing; without one the strip is flat and half the cost.
   * It is lit partly as itself and partly as a piece of the round head about `heart`. A `pointed` one narrows to its stem
   * and to its tip, as the leaf itself does, and has half the triangles; a strip's square end shows where the sheet is seen small.
   */
  frond(rib: V[], half: number, cell: Cell, dark: T.Color, light: T.Color, heart: V, fold = 0, leafy = 1, pointed = false) {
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
    const corner = (k: (typeof seat)[number], side: number) => {
      const way = pointed && (k.t === 0 || k.t === 1) ? 0 : side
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
        const both = [[a, l], [b, l], [a, r], [a, r], [b, l], [b, r]] as [typeof a, number][]
        for (const [k, way] of both.slice(pointed && i === 0 ? 3 : 0, pointed && i === steps - 1 ? 3 : 6)) corner(k, way)
      }
  }
  /** A leaf with a shape of its own rather than the sheet's: a folded strip along a rib, as wide on each side at each of its points as `half` says. */
  blade(rib: V[], half: number[], dark: T.Color, light: T.Color, heart: V) {
    const seat = rib.map((p, i) => {
      const a = rib[Math.max(0, i - 1)],
        b = rib[Math.min(rib.length - 1, i + 1)]
      const along = normal(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      const side = Math.hypot(along[0], along[2]) < 0.05 ? ([1, 0, 0] as V) : normal(along[2], 0, -along[0])
      const out = normal(p[0] - heart[0], p[1] - heart[1] + 0.35, p[2] - heart[2])
      return { p, side, out, w: half[i], tone: dark.clone().lerp(light, i / (rib.length - 1)) }
    })
    const corner = ({ p, side, out, w, tone }: (typeof seat)[number], way: number) =>
      this.put([p[0] + side[0] * w * way, p[1] - (way ? w * 0.3 : 0), p[2] + side[2] * w * way], normal(out[0] * 0.6 + side[0] * way * 0.55, out[1] * 0.6 + 0.5, out[2] * 0.6 + side[2] * way * 0.55), tone)
    for (let i = 0; i + 1 < seat.length; i++)
      for (const [l, r] of [[-1, 0], [0, 1]]) for (const [k, way] of [[i, l], [i + 1, l], [i, r], [i, r], [i + 1, l], [i + 1, r]]) corner(seat[k], way)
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
    // The inside goes first, so that what is drawn may begin after it.
    if (this.heart) {
      const [from, to] = this.heart
      for (const [list, per] of [[this.positions, 3], [this.normals, 3], [this.colours, 3], [this.uvs, 2], [this.leaves, 4]] as [number[], number][]) list.unshift(...list.splice(from * per, (to - from) * per))
      this.heart = [0, to - from]
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uvs, 2))
    g.setAttribute('leaf', new T.Float32BufferAttribute(this.leaves, 4))
    if (this.solid !== undefined) g.userData.solid = this.solid
    if (this.heart) g.userData.heart = this.heart[1]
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
  magnolia: ['#26352a', '#2f4030', '#3b4e37', '#4c6040', '#66784f', '#8b9a6e'],
  crape: ['#4a4a30', '#5d5a38', '#726c42', '#87804e', '#9c945e', '#b0a873'],
  pine: ['#2f3e2c', '#3a4c33', '#4a5f3d', '#5e7449', '#778b5b', '#93a475'],
  casuarina: ['#323c2d', '#424e3b', '#57654f', '#6d7b61', '#849173', '#9ca887'],
  areca: ['#33502a', '#4b6b33', '#6b8a3f', '#94a854'],
  paradise: ['#2c4730', '#416139', '#5d7d49', '#83a065'],
  bismarck: ['#4d5a53', '#67766d', '#84938a', '#a0ada2'],
  mangrove: ['#2a3a2a', '#354932', '#435a3a', '#566d43', '#6e8450', '#8e9f68'],
  flowering: ['#364a2d', '#455d35', '#58733e', '#6d8948', '#839f56', '#9ab36b'],
  cypress: ['#26392b', '#314a34', '#3f5c3d', '#506f49', '#628256', '#779566'],
  norfolk: ['#25342a', '#324535', '#425840', '#566d4c', '#6d835a', '#88996c'],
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
  /** How many wide cards close its inside, near the eye and from afar, and their half-width. One that is mostly air has none. */
  inner?: [near: number, far: number, size?: number]
  /** The tones of its flowers, and the share of the crown's top they cover. */
  bloom?: { tones: string[]; share: number }
  /** Which bough of the sheet its cards are cut from, where that is not an oak's: one of small leaves near the eye, and from afar a fuller one with more and smaller tufts. */
  leaf?: number
  seed: number
}
/** How deep a point lies inside a lobe: under 1 is inside it. */
const within = (p: V, { at, r }: Lobe) => Math.hypot((p[0] - at[0]) / r[0], (p[1] - at[1]) / r[1], (p[2] - at[2]) / r[2])
/** How far a crown's lobes reach from its middle in the direction (cos, sin), at any height. */
const outline = (lobes: Lobe[], cos: number, sin: number) =>
  lobes.reduce((most, { at, r }) => {
    const along = at[0] * cos + at[2] * sin,
      off = at[0] * sin - at[2] * cos
    return Math.abs(off) < r[0] ? Math.max(most, along + Math.sqrt(r[0] * r[0] - off * off)) : most
  }, 0.2)
/** The share of a plant's own tint that a card takes which closes the inside of a crown: all but nothing of it, and by that it is known, for the shader sets it back behind the others (spread). */
const insideShare = 0.995
/**
 * The inside of a crown: wide cards of leaves in shade, one deep in each of its largest lobes. They keep the sky out but for a gap
 * here and there, and what shows between the leaves in the sun is then more leaves, dark, and the limbs among them.
 */
function closing(form: Form, { lobes, low, inner, seed }: Crown, tones: T.Color[], near: boolean) {
  if (!inner) return
  const count = Math.min(lobes.length, inner[near ? 0 : 1])
  // Taken one at a time, each the lobe farthest from those taken before it, so that a few still lie all over the crown.
  const taken: Lobe[] = [lobes.reduce((best, l) => (l.at[1] > best.at[1] ? l : best))]
  while (taken.length < count) {
    const apart = (l: Lobe) => Math.min(...taken.map((o) => Math.hypot(l.at[0] - o.at[0], (l.at[1] - o.at[1]) * 0.6, l.at[2] - o.at[2])))
    taken.push(lobes.filter((l) => !taken.includes(l)).reduce((best, l) => (apart(l) > apart(best) ? l : best)))
  }
  const top = Math.max(...lobes.map((l) => l.at[1] + l.r[1]))
  // Each is as wide as leaves no more of the crown open than the gaps one sees sky through. Wider ones only lay over each other: at half as wide again three deep, a fourteenth of a whole picture's work.
  const size = (inner[2] ?? 1.5 / Math.sqrt(count)) * (near ? 0.68 : 0.62)
  for (const [i, { at }] of taken.entries()) {
    const h = (k: number) => chance(seed + i, k, 881)
    const c: V = [at[0] * 0.84, lerp(at[1], lerp(low, top, 0.4), 0.3), at[2] * 0.84]
    // It stays well within the outline, where the leaves that catch the sun leave off.
    const away = Math.hypot(c[0], c[2]) || 1,
      most = Math.max(0, Math.min(away, outline(lobes, c[0] / away, c[2] / away) - size * 0.86)) / away
    c[0] *= most
    c[2] *= most
    form.card(c, normal(c[0] * 0.8, 0.75, c[2] * 0.8), size * (0.9 + 0.2 * h(1)), h(2) * 6.283, 'shade', ramp(tones, 0.1 + 0.3 * ((c[1] - low) / (top - low)) + 0.1 * h(3)).multiplyScalar(0.8), insideShare)
  }
}
/**
 * Dresses a crown in leaves: a few wide cards well inside it (closing), and cards strewn through the outer part of its lobes. Some stand
 * within a lobe and some out beyond it, for a crown is a thicket of twigs and not a set of balls: from above one looks past
 * the leaves in the sun to others in the shade and here and there to the dark inside, and at the rim to the ground. A card's
 * green says how much of the crown hangs over it, and which way it faces is mostly the crown's own roundness and partly chance.
 */
function dress(form: Form, crown: Crown, near: boolean) {
  const { lobes, seed } = crown
  const tones = crown.tones.map(hex)
  const top = Math.max(...lobes.map((l) => l.at[1] + l.r[1]))
  const middle: V = [0, lerp(crown.low, top, 0.2), 0]
  const from = form.positions.length / 3
  closing(form, crown, tones, near)
  if (crown.inner) form.heart = [from, form.positions.length / 3]
  const count = crown.cards[near ? 0 : 1],
    size = crown.size[near ? 0 : 1]
  type Seat = { c: V; n: V; lobe: number; ny: number; key: number; out: number }
  const seats: Seat[] = []
  // The cards of each lobe wind down it from the top. Those that fall well inside another lobe, or on the crown's
  // floor, are left out, and the winding is drawn closer until there are enough.
  const area = lobes.map(({ r }) => r[0] * (r[0] + r[1]))
  for (let dense = count; seats.length < count && dense < count * 12; dense *= 1.12) {
    seats.length = 0
    for (const [i, lobe] of lobes.entries()) {
      const n = Math.max(4, Math.round((dense * area[i]) / area.reduce((a, b) => a + b, 0)))
      for (let k = 0; k < n; k++) {
        const ny = 1 - ((k + 0.35 + 0.3 * chance(seed + i, k, 1)) / n) * 1.42,
          around = k * 2.399963 + 1.1 * chance(seed + i, k, 2) + i * 1.7,
          flat = Math.sqrt(Math.max(0, 1 - ny * ny))
        const u: V = [flat * Math.cos(around), ny, flat * Math.sin(around)]
        // Most lie about the lobe's skin, some deeper, and near the eye one in six stands out beyond it.
        const by = chance(seed + i, k, 3)
        const out = near && by > 0.84 ? 1 + 0.9 * (by - 0.84) : 0.6 + 0.42 * by
        const c: V = [lobe.at[0] + u[0] * lobe.r[0] * out, lobe.at[1] + u[1] * lobe.r[1] * out * (u[1] < 0 ? 0.7 : 1), lobe.at[2] + u[2] * lobe.r[2] * out]
        if (c[1] < crown.low + size * 0.3 || lobes.some((other, j) => j !== i && within(c, other) < 0.62)) continue
        seats.push({ c, n: normal(u[0] / lobe.r[0], u[1] / lobe.r[1], u[2] / lobe.r[2]), lobe: i, ny, key: chance(seed + i, k, 4), out })
      }
    }
  }
  // A few too many: the ones let go are scattered, so no lobe is left bare.
  const kept = [...seats].sort((a, b) => a.key - b.key).slice(0, count)
  // The highest are drawn first. Seen from above they then hide the rest before those are painted.
  kept.sort((a, b) => b.c[1] - a.c[1])
  const petals = crown.bloom?.tones.map(hex)
  for (const [i, { c, lobe, n, key, out }] of kept.entries()) {
    // How much of the crown hangs over this card: the leaves higher up and not far to a side.
    const over = kept.reduce((sum, { c: o }) => (o[1] > c[1] + size * 0.3 ? sum + Math.max(0, 1 - Math.hypot(o[0] - c[0], o[2] - c[2]) / (size * 2.1)) : sum), 0)
    const height = clamp((c[1] - crown.low) / (top - crown.low), 0, 1)
    const grain = chance(seed + lobe, Math.round(key * 9973), 8)
    // From afar the tufts on its cards do the work, and a card much darker than its neighbor would read as a hole.
    const light = near ? 0.5 + 0.22 * height - 0.55 * (1 - Math.exp(-over / 9)) + 0.26 * (grain - 0.5) + 0.12 * (chance(seed, lobe, 9) - 0.5) : 0.54 + 0.18 * height - 0.32 * (1 - Math.exp(-over / 6)) + 0.24 * (grain - 0.5)
    const spin = key * 71,
      // The third of the cards that is drawn from farther off, where each is wider, has the finer tufts (Form.shuffle).
      bough = crown.leaf ?? (near && (i * 0.618034) % 1 > 0.36 ? 0 : 1)
    // What stands out beyond a lobe is a spray and no more.
    const wide = size * (0.78 + 0.44 * chance(seed + lobe, Math.round(key * 9973), 6)) * (out > 1 ? 0.8 : 1)
    // Its leaves end about where the crown's outline does: a crown has bays in its edge and no spikes.
    const away = Math.hypot(c[0], c[2]) || 1,
      least = Math.min(1, Math.max(0, outline(lobes, c[0] / away, c[2] / away) - wide * (near ? 0.62 : 0.86)) / away)
    c[0] *= least
    c[2] *= least
    const dome = normal(c[0] - middle[0], (c[1] - middle[1]) * 1.1, c[2] - middle[2])
    const h = (k: number) => chance(seed + lobe, Math.round(key * 9973), k) - 0.5
    const face = normal(dome[0] * 0.62 + n[0] * 0.2 + 0.4 * h(12), dome[1] * 0.62 + n[1] * 0.2 + 0.2 + 0.2 * h(13), dome[2] * 0.62 + n[2] * 0.2 + 0.4 * h(14))
    // Flowers come in drifts: most of one bough, little of the next.
    const drift = chance(seed, lobe, 11) * 0.5 + chance(seed + lobe, Math.round(key * 9973), 7) * 0.5
    const flower = petals && n[1] > 0 && height > 0.35 && drift < crown.bloom!.share
    form.card(c, face, flower ? wide * 0.74 : wide, spin, bough, flower ? ramp(petals, light + 0.1) : ramp(tones, clamp(light, 0, 0.94)), flower ? 0.2 : 1)
  }
}
/** Limbs from the head of the trunk out into the lobes, each bending up as it goes, and near the eye twisting a little from side to side, as an oak's do. */
function limbs(form: Form, from: V, to: Lobe[], thick: number, wood: T.Color, near: boolean) {
  for (const [i, { at, r }] of to.entries()) {
    const end: V = [at[0] * 0.92, at[1] - r[1] * 0.1, at[2] * 0.92]
    const lit = wood.clone().multiplyScalar(1.12)
    const away = Math.hypot(end[0], end[2]) || 1
    const on = (t: number, up: number, k: number): V => {
      const aside = (chance(i, k, 861) - 0.5) * 0.22 * away
      return [lerp(from[0], end[0], t) - (end[2] / away) * aside, lerp(from[1], end[1], up), lerp(from[2], end[2], t) + (end[0] / away) * aside]
    }
    const own = thick * (0.8 + 0.4 * chance(i, 862))
    if (near) form.stem([from, on(0.34, 0.24, 1), on(0.68, 0.56, 2), end], [own, own * 0.78, own * 0.5, own * 0.2], 3, [wood, wood, lit, wood], 0, true)
    else form.stem([from, end], [own * 0.9, own * 0.36], 3, [wood, lit])
  }
}

/** The height a form is modelled at, which its matrix brings to the plant's own (placing). An oak's is its height for a crown of 1. */
const tallOf = (kind: Kind) => (kind === 'oak' ? 1.62 : 1)
/** How each form of each kind naturally stands. */
const shapes: Record<Kind, Shape[]> = {
  oak: [
    { low: 0.44, natural: 1.26 },
    { low: 0.46, natural: 1.5 },
    { low: 0.7, natural: 2.45 },
    { low: 0.5, natural: 1.55 },
    { low: 0.52, natural: 1.6 },
  ],
  broadleaf: [
    { low: 0.66, natural: 2.12 },
    { low: 0.6, natural: 2.72 },
    { low: 0.7, natural: 2.2 },
    { low: 0.34, natural: 2.9 },
  ],
  sabal: [
    { low: 3.5, natural: 5.1 },
    { low: 4, natural: 5.6 },
    { low: 1.3, natural: 2.75 },
  ],
  royal: [
    { low: 3.95, natural: 5.05 },
    { low: 2.5, natural: 3.5 },
  ],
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
    { low: 2.3, natural: 4.3 },
    { low: 0.42, natural: 2.75 },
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
    { low: 0.82, natural: 1.9 },
  ],
  areca: [{ low: 0.05, natural: 2.35 }],
  paradise: [{ low: 0.5, natural: 2.7 }],
  shrub: [
    { low: 0.04, natural: 1.1 },
    { low: 0.04, natural: 1.5 },
    { low: 0.04, natural: 1.1 },
    { low: 0.04, natural: 1 },
  ],
  hedge: [{ low: 0, natural: 1 }],
}

/**
 * A live oak: a short thick trunk that forks well under the leaves, limbs reaching out low, and a broad dome of several boughs at
 * uneven heights with shade between them. There are five: two wide old domes, one of them lopsided with a
 * high shoulder, an upright tree, and two of the usual size, one of them open, with boughs that stand apart and daylight
 * between them, chosen by the crown's own shape (formFor).
 */
export function oak(near: boolean, which = 0) {
  const form = new Form()
  const wood = hex(bark.oak),
    dark = wood.clone().multiplyScalar(0.78)
  const crowns: (Omit<Crown, 'tones'> & { fork: number; thick: number; reach: number })[] = [
    // Two old ones, wide and low, whose leaves are as large as a small tree's and so far finer for their width.
    {
      lobes: [...ring(9, 0.68, 0.7, 0.3, 0.2, 3, 1.5), ...ring(6, 0.38, 0.92, 0.3, 0.22, 8, 1.5), { at: [0.05, 1.04, -0.06], r: [0.28, 0.2, 0.3] }],
      inner: [16, 9],
      cards: [330, 58],
      size: [0.15, 0.25],
      low: 0.44,
      fork: 0.23,
      thick: 0.062,
      reach: 7,
      seed: 31,
    },
    {
      lobes: [
        { at: [-0.3, 0.96, -0.2], r: [0.4, 0.27, 0.36] },
        { at: [0.34, 1.1, -0.3], r: [0.35, 0.25, 0.3] },
        { at: [0.56, 0.84, 0.24], r: [0.31, 0.21, 0.37] },
        { at: [-0.12, 1.04, 0.4], r: [0.36, 0.25, 0.28] },
        { at: [-0.68, 0.74, 0.26], r: [0.28, 0.18, 0.28] },
        { at: [0.04, 0.78, -0.76], r: [0.29, 0.18, 0.23] },
        { at: [-0.64, 0.8, -0.54], r: [0.23, 0.16, 0.25] },
        { at: [0.78, 0.7, -0.22], r: [0.23, 0.15, 0.2] },
        { at: [0.2, 0.72, 0.78], r: [0.25, 0.15, 0.2] },
        { at: [0.08, 1.3, 0.02], r: [0.25, 0.19, 0.27] },
      ],
      inner: [10, 9],
      cards: [340, 58],
      size: [0.152, 0.252],
      low: 0.46,
      fork: 0.22,
      thick: 0.066,
      reach: 7,
      seed: 97,
    },
    // An upright one, taller than it is wide.
    {
      lobes: [...ring(5, 0.52, 1.1, 0.42, 0.36, 2, 1.4), ...ring(5, 0.4, 1.66, 0.38, 0.36, 6, 1.4), { at: [0.06, 2.08, 0.04], r: [0.36, 0.34, 0.36] }],
      inner: [11, 8],
      cards: [320, 56],
      size: [0.17, 0.275],
      low: 0.7,
      fork: 0.46,
      thick: 0.076,
      reach: 5,
      seed: 83,
    },
    // And two of the usual size: a dome with a high shoulder, and one whose boughs stand apart.
    {
      lobes: [...ring(7, 0.62, 0.8, 0.34, 0.27, 5, 1.6), { at: [0.3, 1.24, 0.16], r: [0.38, 0.28, 0.38] }, { at: [-0.22, 1.06, -0.24], r: [0.34, 0.28, 0.36] }, { at: [-0.34, 0.98, 0.34], r: [0.3, 0.25, 0.3] }, { at: [0.12, 1.0, -0.5], r: [0.28, 0.22, 0.3] }],
      inner: [11, 8],
      cards: [330, 58],
      size: [0.16, 0.245],
      low: 0.5,
      fork: 0.26,
      thick: 0.08,
      reach: 7,
      seed: 57,
    },
    {
      lobes: [...ring(6, 0.66, 0.84, 0.32, 0.24, 12, 1.8), ...ring(4, 0.34, 1.16, 0.32, 0.25, 15, 1.8), { at: [-0.06, 1.36, 0.1], r: [0.27, 0.22, 0.25] }],
      inner: [11, 8],
      cards: [326, 58],
      size: [0.162, 0.245],
      low: 0.52,
      fork: 0.27,
      thick: 0.078,
      reach: 6,
      seed: 68,
    },
  ]
  const o = crowns[which % crowns.length]
  const { fork, thick } = o
  const foot: V = [0, 0, 0],
    head: V = [0.02, fork, 0.01]
  // Its roots run out into the grass.
  if (near) form.stem([foot, [0.004, fork * 0.13, 0.002], [0.014, fork * 0.5, -0.004], head], [thick * 1.7, thick * 1.12, thick * 0.94, thick * 0.92], 9, [dark, wood, wood, wood], 0, true, 5)
  else form.stem([foot, head], [thick * 1.15, thick * 0.9], 3, [dark, wood])
  limbs(form, [0.02, fork * 0.94, 0.01], o.lobes.slice(0, near ? o.reach : 3), thick * 0.62, wood, near)
  dress(form, { ...o, tones: greens.oak }, near)
  return form.fit(shapes.oak[which % shapes.oak.length], tallOf('oak'), near ? 0.93 : which % crowns.length ? 0.95 : 1)
}

/**
 * A broadleaf tree that is not an oak: rounder, more upright, one dense crown on a clear trunk. The third is loose, on forked
 * limbs, as camphor and elm are, and the fourth a southern magnolia: a dense dark cone of broad glossy leaves, down to a low skirt.
 */
function broadleaf(near: boolean, which = 0) {
  const form = new Form()
  const wood = hex(bark.smooth)
  const o = [
    {
      lobes: [{ at: [0, 1.36, 0] as V, r: [0.72, 0.68, 0.72] as V }, ...ring(6, 0.5, 1.08, 0.44, 0.44, 11), ...ring(3, 0.34, 1.66, 0.42, 0.38, 14)],
      inner: [10, 7],
      low: 0.66,
      seed: 111,
    },
    {
      lobes: [{ at: [0.04, 1.5, 0] as V, r: [0.72, 0.8, 0.72] as V }, ...ring(5, 0.52, 1.1, 0.46, 0.46, 17), ...ring(4, 0.42, 1.82, 0.42, 0.44, 19), { at: [-0.1, 2.3, 0.06] as V, r: [0.38, 0.42, 0.38] as V }],
      inner: [10, 7],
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
      inner: [10, 7],
      low: 0.7,
      seed: 151,
    },
    {
      lobes: [...ring(6, 0.56, 0.86, 0.42, 0.4, 21, 0.9), ...ring(5, 0.4, 1.5, 0.4, 0.44, 25, 0.9), ...ring(3, 0.2, 2.16, 0.32, 0.42, 27, 0.9), { at: [0.02, 2.7, 0] as V, r: [0.2, 0.36, 0.2] as V }],
      inner: [14, 9],
      low: 0.34,
      seed: 163,
    },
  ][which % 4] as Omit<Crown, 'tones' | 'cards' | 'size'>
  form.stem(
    [
      [0, 0, 0],
      [0.006, 0.1, 0.002],
      [0.012, 0.42, 0],
      [0, 0.9, 0.01],
    ],
    [0.1, 0.07, 0.062, 0.05],
    near ? 8 : 3,
    [wood.clone().multiplyScalar(0.8), wood, wood, wood],
    0,
    near,
    near ? 4 : 0,
  )
  limbs(form, [0, 0.62, 0], o.lobes.slice(1, near ? 6 : 3), 0.04, wood, near)
  // All but the loose one have leaves as long as a hand.
  dress(form, { ...o, tones: which % 4 === 3 ? greens.magnolia : greens.broadleaf, cards: [240, 50], size: [0.2, 0.33], leaf: which % 4 === 2 ? undefined : 2 }, near)
  return form.fit(shapes.broadleaf[which % 4], 1, which % 4 === 2 ? (near ? 0.93 : 0.97) : near ? 0.956 : 0.95)
}

/**
 * A crape myrtle: many thin pale stems spreading from one foot like a vase. The aerial was flown in November and December, when
 * its few leaves have turned, so its crown is mostly twigs and thin enough to see the ground through.
 */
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
  dress(form, { lobes, low: 1.3, tones: greens.crape, cards: [150, 44], size: [0.25, 0.36], seed: 151, leaf: 5 }, near)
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
  dress(form, { lobes, inner: [11, 8], low: 0.08, tones: greens.mangrove, cards: [230, 40], size: [0.19, 0.32], seed: 173 + which, leaf: 2 }, near)
  return form.fit(shapes.mangrove[which % 2], 1, 0.94)
}

/**
 * A flowering tree: a wide umbrella on limbs that spread like its ribs, its flowers over the green. The fourth is one out of
 * flower with fine feathery leaves, as jacaranda and poinciana stand in winter.
 */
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
  dress(form, { lobes, inner: [11, 7], low: 0.78, tones: greens.flowering, cards: [220, 55], size: which % 4 === 3 ? [0.22, 0.32] : [0.19, 0.26], leaf: which % 4 === 3 ? 3 : undefined, bloom: which % 4 === 3 ? undefined : { tones: flowers[which % 4], share: [0.56, 0.62, 0.52][which % 4] }, seed }, near)
  return form.fit(shapes.flowering[which % 4], near ? 1 : 1.02, 0.95)
}

/**
 * A conifer: the Norfolk pine with its flat tiers of boughs, a narrow cypress where the crown is slender, or a slash pine, whose
 * trunk goes up bare for more than half its height to an open, uneven head of needles in tufts. The fourth is the Australian pine
 * of the south end's banks (Casuarina): a loose gray-green crown almost from the ground up, all long feathery boughs that reach
 * out and up beyond one another, a many-pointed star from above.
 */
function conifer(near: boolean, which = 0) {
  const form = new Form()
  const wood = hex(bark.conifer)
  if (which === 2) {
    const lobes: Lobe[] = [
      { at: [0.34, 2.6, 0.2], r: [0.44, 0.22, 0.4] },
      { at: [-0.44, 2.86, -0.12], r: [0.46, 0.24, 0.4] },
      { at: [0.1, 3.2, -0.44], r: [0.44, 0.24, 0.38] },
      { at: [-0.1, 3.42, 0.4], r: [0.42, 0.24, 0.38] },
      { at: [0.36, 3.7, 0.02], r: [0.38, 0.24, 0.36] },
      { at: [-0.12, 4.02, -0.04], r: [0.34, 0.28, 0.34] },
    ]
    form.stem([[0, 0, 0], [0.03, 1.4, 0], [-0.02, 2.8, 0.02], [0, 3.9, 0]], [0.125, 0.09, 0.07, 0.02], near ? 6 : 3, [wood.clone().multiplyScalar(0.8), wood.clone().lerp(hex('#8a6a52'), 0.4)])
    if (near) for (const { at } of lobes) form.stem([[0, at[1] - 0.24, 0], [at[0], at[1] - 0.04, at[2]]], [0.035, 0.012], 3, [wood])
    dress(form, { lobes, low: 2.3, tones: greens.pine, cards: [230, 56], size: [0.2, 0.32], seed: 241, leaf: 4 }, near)
    return form.fit(shapes.conifer[2], 1, 0.95)
  }
  if (which === 3) {
    form.stem([[0, 0, 0], [0.04, 0.8, 0.01], [-0.02, 1.7, 0.02], [0.02, 2.3, 0]], [0.06, 0.048, 0.03, 0.012], near ? 6 : 3, [wood])
    // The boughs reach out like the arms of a star, seven below and five above between them, each a string of soft sprays that grows thin
    // to its end, and a few long plumes stand past the rest. No cone and no ball: it is ragged all round.
    const lobes: Lobe[] = [{ at: [0.03, 2.2, 0], r: [0.26, 0.36, 0.26] }, { at: [0, 1.35, 0], r: [0.42, 0.55, 0.42] }]
    for (let i = 0; i < 12; i++) {
      const [low, h] = [i < 7, (k: number) => chance(i, k, 307)]
      const turn = (low ? i * 0.898 : i * 1.257 + 0.4) + 0.4 * (h(1) - 0.5)
      const [out, up] = [(low ? 0.7 : 0.45) + 0.16 * h(2), (low ? 0.85 : 1.6) + 0.3 * h(3)]
      lobes.push({ at: [Math.cos(turn) * out, up, Math.sin(turn) * out], r: [0.12 + 0.13 * Math.abs(Math.cos(turn)), 0.17, 0.12 + 0.13 * Math.abs(Math.sin(turn))] })
    }
    dress(form, { lobes, low: 0.5, tones: greens.casuarina, cards: [250, 52], size: [0.15, 0.26], seed: 317, leaf: 4 }, near)
    head(form, [0, 1.1, 0], { fronds: [14, 8], steps: [2, 1], rise: [0.75, 0.1], long: 0.8, droop: 0.4, half: [0.13, 0.17], cell: cells.plume, fold: [0, 0], tones: ['#414d3b', '#4d5a45', '#5b6951', '#67765b', '#74836a'], uneven: 0.2, seed: 331 }, near)
    return form.fit(shapes.conifer[3], 1, 0.95)
  }
  if (which === 1) {
    const lobes: Lobe[] = [0.7, 1.5, 2.5, 3.6, 4.7, 5.6].flatMap((y, i) => {
      const w = [0.62, 0.72, 0.68, 0.56, 0.4, 0.22][i]
      return i < 5 ? ring(2, w * 0.36, y, w * 0.74, 0.86, 60 + i) : [{ at: [0, y, 0] as V, r: [w, 0.8, w] as V }]
    })
    form.stem([[0, 0, 0], [0, 0.8, 0]], [0.13, 0.1], near ? 5 : 3, [wood])
    dress(form, { lobes, inner: [11, 8, 0.52], low: 0.3, tones: greens.cypress, cards: [200, 58], size: [0.27, 0.36], seed: 223, leaf: 3 }, near)
    return form.fit(shapes.conifer[1], 1, near ? 1 : 1.09)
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

/**
 * A sabal (cabbage) palm: a rough trunk that may lean a little and a round ball of stiff fans, with the old ones hanging under it.
 * The third is a Bismarck palm: a thick trunk, no taller than its head is wide, and huge silver fans.
 */
function sabal(near: boolean, which = 0) {
  const form = new Form()
  if (which === 2) {
    const gray = hex(bark.palm)
    form.stem([[0, 0, 0], [0, 1.7, 0]], [0.17, 0.13], near ? 7 : 3, [gray.clone().multiplyScalar(0.75), gray])
    head(form, [0, 1.76, 0], { fronds: [15, 12], steps: [2, 2], rise: [1.35, -0.35], long: 1, droop: 0.3, half: [0.5, 0.5], cell: cells.fan, fold: [0.34, 0], tones: greens.bismarck, uneven: 0.6, seed: 291 }, near)
    return form.fit(shapes.sabal[2], 1, 0.87)
  }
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

/**
 * A royal palm: a smooth pale column a little swollen in the middle, a green crownshaft, and long feathered fronds that arch out
 * from its tip. The second is the small palm of gardens with the same smooth trunk and crownshaft, a foxtail or a Christmas palm: fewer
 * fronds, short, full and curved well over.
 */
function royal(near: boolean, which = 0) {
  const form = new Form()
  if (which) {
    const gray = hex('#a9a498'),
      green = hex('#8fae6e')
    form.stem([[0, 0, 0], [0, 0.3, 0], [0, 2.5, 0]], [0.12, 0.085, 0.07], near ? 7 : 3, [gray.clone().multiplyScalar(0.8), gray])
    form.stem([[0, 2.48, 0], [0, 2.95, 0]], [0.085, 0.04], near ? 7 : 3, [green])
    head(form, [0, 2.92, 0], { fronds: [17, 13], steps: [4, 2], rise: [1.3, -0.05], long: 1.22, droop: 2, half: [0.21, 0.2], cell: cells.plume, fold: [0.45, 0], tones: greens.royal, uneven: 0.24, seed: 431 }, near)
    return form.fit(shapes.royal[1], 1, 0.96)
  }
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

/**
 * A clump of areca palm: a dozen thin green canes that spread from one foot, and feathered fronds that arch out from each, the
 * outermost down to the ground. It is a wide plume and never a ball.
 */
function areca(near: boolean) {
  const form = new Form()
  const cane = hex('#8b9a58')
  const tones = greens.areca.map(hex)
  const canes = near ? 9 : 6
  // A clump is so thick with leaves that nothing is seen through it: leaves in shade stand among the canes, from the ground up.
  for (let i = 0; i < 5; i++) {
    const a = i * 2.399963,
      out = i ? 0.34 : 0
    form.card([Math.cos(a) * out, 0.42 + 0.22 * i, Math.sin(a) * out], normal(Math.cos(a) * out, 0.8, Math.sin(a) * out), 0.62 - 0.05 * i, a, 'shade', ramp(tones, 0.12 + 0.07 * i).multiplyScalar(0.85), insideShare)
  }
  for (let i = 0; i < canes; i++) {
    const h = (k: number) => chance(i, k, 811)
    const a = i * 2.399963 + 0.5 * h(1),
      out = 0.46 * Math.sqrt((i + 0.3) / canes),
      high = lerp(1.55, 0.75, (i + 0.5 * h(2)) / canes)
    const top: V = [Math.cos(a) * out, high, Math.sin(a) * out]
    if (near && i > 3) form.stem([[Math.cos(a) * out * 0.35, 0, Math.sin(a) * out * 0.35], top], [0.026, 0.018], 3, [cane.clone().multiplyScalar(0.7), cane], 0)
    const fronds = near ? 7 : 5
    for (let k = 0; k < fronds; k++) {
      // Each cane throws its fronds outward from the clump, one of them nearly upright.
      const turn = a + (k === 0 ? 0.4 : (k - (fronds - 1) / 2) * (near ? 0.8 : 1.1)) + 0.6 * (chance(i, k, 813) - 0.5)
      const line = rib(top, turn, k ? 0.95 - 0.35 * chance(i, k, 814) : 1.35, 0.78 + 0.2 * chance(i, k, 815), 1.75, 2)
      const light = 0.45 + 0.35 * (high / 1.55) + 0.3 * (chance(i, k, 816) - 0.5) + (k ? 0 : 0.12)
      form.frond(line, near ? 0.155 : 0.165, cells.plume, ramp(tones, light - 0.4), ramp(tones, light), [0, 0.7, 0], near ? 0.5 : 0, 1, true)
    }
    // The young shoots about its foot clothe it to the ground.
    if (i % 2) continue
    const foot: V = [Math.cos(a + 1.2) * 0.42, 0.3, Math.sin(a + 1.2) * 0.42]
    form.frond(rib(foot, a + 1, 0.8, 0.62, 1.5, 2), near ? 0.22 : 0.26, cells.plume, ramp(tones, 0), ramp(tones, 0.4 + 0.2 * h(5)), [0, 0.3, 0], near ? 0.5 : 0, 1, true)
  }
  return form.fit(shapes.areca[0], 1, near ? 0.95 : 0.88)
}

/**
 * A giant bird of paradise: three or four leaning trunks, each with its long paddle leaves in one flat fan like an open hand,
 * the older ones split along the ribs.
 */
function paradise(near: boolean) {
  const form = new Form()
  const wood = hex('#7d7a60'),
    tones = greens.paradise.map(hex)
  const trunks = near ? 5 : 3
  for (let i = 0; i < trunks; i++) {
    const h = (k: number) => chance(i, k, 821)
    const a = i * 2.399963,
      out = i ? 0.34 : 0.05,
      high = [1.5, 1.1, 0.8, 0.5, 0.3][i]
    const top: V = [Math.cos(a) * out, high, Math.sin(a) * out]
    form.stem([[Math.cos(a) * out * 0.4, 0, Math.sin(a) * out * 0.4], top], [0.075, 0.055], near ? 4 : 3, [wood.clone().multiplyScalar(0.7), wood])
    const plane = a + 0.8 * h(2),
      leaves = near ? 8 : 6 - (i >> 1)
    for (let k = 0; k < leaves; k++) {
      // From one side of the fan over the top to the other.
      const t = (k / (leaves - 1)) * 2 - 1,
        way = plane + (t < 0 ? Math.PI : 0) + 0.35 * (chance(i, k, 822) - 0.5)
      const rise = Math.PI / 2 - Math.abs(t) * 1.15
      const line = rib(top, way, rise, 0.98 + 0.2 * chance(i, k, 823), 0.5 + 0.7 * Math.abs(t), near ? 4 : 2)
      const light = 0.55 + 0.4 * (chance(i, k, 824) - 0.4)
      form.blade(line, near ? [0.012, 0.012, 0.15, 0.13, 0.02] : [0.012, 0.15, 0.03], ramp(tones, light - 0.25), ramp(tones, light + 0.1), [0, high * 0.5, 0])
    }
  }
  return form.fit(shapes.paradise[0], 1, near ? 1 : 0.98)
}

/**
 * A shrub, down to the ground: a loose mound, an upright one of a few stems, a bougainvillea under its flowers, and a rosette of
 * long narrow leaves, as sago, flax and ginger grow.
 */
function shrub(near: boolean, which = 0) {
  const form = new Form()
  const seed = 601 + which * 13
  if (which === 3) {
    const tones = greens.shrub.map(hex)
    const leaves = near ? 26 : 15
    for (let i = 0; i < leaves; i++) {
      const t = i / (leaves - 1),
        h = (k: number) => chance(i, k, 831)
      const line = rib([0, 0.06, 0], i * 2.399963 + 0.4 * h(1), lerp(1.45, 0.35, t) + 0.15 * h(2), 1.12 + 0.2 * h(3), lerp(0.7, 1.5, t), near ? 3 : 2)
      form.blade(line, near ? [0.05, 0.075, 0.06, 0.008] : [0.07, 0.09, 0.012], ramp(tones, 0.1 + 0.2 * h(4)), ramp(tones, 0.8 - 0.4 * t + 0.25 * (h(5) - 0.5)), [0, 0.2, 0])
    }
    return form.fit(shapes.shrub[3], 1, 0.98)
  }
  const lobes: Lobe[] =
    which === 1
      ? [{ at: [0.12, 1.06, -0.05], r: [0.42, 0.46, 0.4] }, { at: [-0.4, 0.72, 0.2], r: [0.38, 0.42, 0.36] }, { at: [0.44, 0.56, 0.36], r: [0.36, 0.38, 0.34] }, { at: [-0.1, 0.5, -0.5], r: [0.4, 0.36, 0.34] }]
      : [{ at: [0.02, 0.6, 0], r: [0.54, 0.44, 0.54] }, ...ring(5, 0.54, 0.4, 0.38, 0.34, seed, 1.7)]
  const bloom = which === 2 ? { tones: flowers[2], share: 0.6 } : undefined
  dress(form, { lobes, inner: [4, 3, 0.62], low: 0.02, tones: greens.shrub, cards: [48, 16], size: [0.3, 0.43], seed, leaf: which === 1 ? 2 : undefined, bloom }, near)
  return form.fit(shapes.shrub[which], 1, 1.02)
}

/**
 * A length of hedge, one metre each way: a box of leaves in shade, and leaves in the light over its top, its sides and its
 * ends. The cards keep a leaf's own size however long, tall or wide the hedge is, and the shader slides them along
 * it by a different amount for each length, the ones pushed off one end coming on at the other. Two
 * lengths set end to end therefore meet in leaves, with no gap and no repeat, and the last one ends in leaves as well.
 */
function hedge(near: boolean) {
  const form = new Form()
  const tones = greens.hedge.map(hex)
  const deep = tones[1],
    lit = tones[2]
  const half = 0.5
  const [u, v, wide, high] = cells.thick
  const face = (quad: V[], n: V, order: number[], along: 0 | 2) => {
    for (const k of order) form.put(quad[k], n, quad[k][1] ? lit : deep, u + (quad[k][along] + 0.5) * wide, v + (along || quad[k][1] !== quad[(k + 2) % 4][1] ? quad[k][1] : quad[k][2] + 0.5) * high)
  }
  face([[-0.5, 0, -half], [0.5, 0, -half], [-0.5, 1, -half], [0.5, 1, -half]], normal(0, 0.35, -1), [0, 2, 1, 1, 2, 3], 0)
  face([[-0.5, 1, -half], [0.5, 1, -half], [-0.5, 1, half], [0.5, 1, half]], [0, 1, 0], [0, 2, 1, 1, 2, 3], 0)
  face([[-0.5, 1, half], [0.5, 1, half], [-0.5, 0, half], [0.5, 0, half]], normal(0, 0.35, 1), [0, 2, 1, 1, 2, 3], 0)
  for (const x of [-0.5, 0.5]) face([[x, 0, -half], [x, 1, -half], [x, 1, half], [x, 0, half]], normal(Math.sign(x), 0.35, 0), x > 0 ? [0, 1, 2, 0, 2, 3] : [2, 1, 0, 3, 2, 0], 2)
  const cards = near ? 78 : 26
  for (let i = 0; i < cards; i++) {
    const h = (k: number) => chance(i, k, 641)
    const x = (i + 0.5) / cards - 0.5
    // The top takes two cards in five, and each side the rest.
    const face = i % 5
    const top = face === 0 || face === 3
    const side = face === 1 || (face === 4 && i % 2) ? 1 : -1
    const y = top ? 1 : 0.08 + 0.86 * h(1),
      z = top ? h(2) - 0.5 : 0.5 * side
    const n = top ? normal(0.2 * (h(3) - 0.5), 1, z * 0.9) : normal(0.4 * (h(3) - 0.5), 0.35 + 0.4 * y, side)
    form.card([x, y, z], n, 0.75 + 0.55 * h(4), h(5) * 6.283, Math.floor(h(6) * 3), ramp(tones, top ? 0.66 + 0.36 * (h(7) - 0.5) : 0.26 + 0.4 * y + 0.3 * (h(7) - 0.5)))
  }
  // Those of the ends stay where they are (slide): between two lengths they are lost among the leaves.
  for (let i = 0; i < (near ? 8 : 4); i++) {
    const side = i % 2 ? 0.5 : -0.5,
      y = (i >> 1) / (near ? 4 : 2) + 0.2 + 0.2 * chance(i, 651)
    form.card([side, y, 0.6 * (chance(i, 652) - 0.5)], normal(side * 2, 0.35 + 0.4 * y, 0), 0.9, chance(i, 653) * 6.283, i % 3, ramp(tones, 0.26 + 0.42 * y))
  }
  return form
}

/**
 * A tree in the view of the whole island, where a crown is a few pixels across: ten triangles, and a palm seven.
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
  // An open mass, for nothing looks up at it: three high boughs, and six at the rim, each with a reach and a light of its own, so
  // that the outline is a tree's, with bays in it, and not a ball's. Ten triangles: the view of the whole island has thirteen thousand.
  const high = Array.from({ length: 3 }, (_, i) => {
    const a = ((i + 0.5 * (h(i, 3) - 0.5)) / 3) * Math.PI * 2,
      r = shoulder * (0.7 + 0.5 * h(i, 4))
    return point(Math.cos(a) * r, 0.72 + 0.28 * h(i, 5), Math.sin(a) * r, 0.3 + 0.62 * h(i, 6))
  })
  const rim = Array.from({ length: 6 }, (_, i) => {
    const a = ((i + 0.5 + 0.5 * (h(i, 7) - 0.5)) / 6) * Math.PI * 2,
      r = 0.78 + 0.42 * h(i, 8)
    return point(Math.cos(a) * r, -0.35 - 0.4 * h(i, 9), Math.sin(a) * r, 0.05 + 0.5 * h(i, 10))
  })
  const put = (...points: Point[]) => points.forEach(({ p, n, c }) => form.put(p, n, c))
  put(high[0], high[2], high[1])
  for (let i = 0; i < 3; i++) {
    const next = (i + 1) % 3
    put(high[i], rim[i * 2], rim[(i * 2 + 5) % 6])
    put(high[i], high[next], rim[i * 2])
    put(high[next], rim[i * 2 + 1], rim[i * 2])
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
/** A palm from there: seven fronds of one triangle each, about its trunk. */
function star(natural: number, tones: string[], lift: number, wide: number, thick = 0.08, wood = bark.palm) {
  const form = new Form()
  // No frond of it shades another, so it is toned down to the mean of the head it stands for.
  const [low, high] = [ramp(tones.map(hex), 0.3).multiplyScalar(0.62), ramp(tones.map(hex), 0.8).multiplyScalar(0.8)]
  const base = natural - lift * 0.3
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3 * chance(i, 661)
    const point = (r: number, y: number, turn = 0): V => [Math.cos(a + turn) * r, y, Math.sin(a + turn) * r]
    // Widest a third of the way out, where the leaflets are longest, and so turned that each shows its upper side.
    const corners = [point(1.05, natural - lift * (0.75 + 0.5 * chance(i, 662))), point(0.34, base, -wide * 2.1), point(0.34, base + lift * 0.2, wide * 2.1)]
    for (const k of [0, 1, 2]) form.put(corners[k], normal(corners[k][0], 1.1, corners[k][2]), k ? low : high)
  }
  return stood(form.fit({ low: 0, natural: 1 }), (natural - lift * 0.4) / natural, thick, wood)
}

/** A clump two or three pixels wide in the view of the whole island: a top a little to one side and four corners. There are two thousand of them. */
function tuft(at: V, radii: V, tones: string[], tall: number, shade = 0.7) {
  const form = new Form()
  const range = tones.map(hex)
  const point = (x: number, y: number, z: number, light: number) => ({ p: [at[0] + x * radii[0], at[1] + y * radii[1], at[2] + z * radii[2]] as V, n: normal(x, 0.35 + 0.9 * Math.max(0, y), z), c: ramp(range, light).multiplyScalar(shade) })
  const top = point(0.12, 0.8, -0.08, 0.66)
  const rim = [0.35, 1.95, 3.4, 5.05].map((a, i) => point(Math.cos(a) * (i % 2 ? 1 : 1.12), -0.5, Math.sin(a) * (i % 2 ? 1 : 1.12), [0.42, 0.2, 0.5, 0.26][i]))
  for (const i of [0, 1, 2, 3]) for (const { p, n, c } of [top, rim[(i + 1) % 4], rim[i]]) form.put(p, n, c)
  return stood(form.fit({ low: 0, natural: 1 }, tall), 0.62 * tall, 0.1, bark.smooth)
}

type Make = { near: () => Form; far?: () => Form }
const makes = (draw: (near: boolean, which: number) => Form, count = 1): Make[] => Array.from({ length: count }, (_, i) => ({ near: () => draw(true, i), far: () => draw(false, i) }))
/**
 * The plants as they are modelled. Each kind has one or more forms of its own, each drawn near the
 * eye and across a close view, and one mass for the view of the whole island.
 */
export const forms: Record<Kind, { models: Make[]; dot?: () => Form }> = {
  oak: { models: makes(oak, 5), dot: () => mass([0, 1.0, 0], [1, 0.5, 1], greens.oak, 1, 1.62) },
  broadleaf: { models: makes(broadleaf, 4), dot: () => mass([0, 1.2, 0], [1, 0.8, 1], greens.broadleaf, 2, 1) },
  sabal: { models: makes(sabal, 3), dot: () => star(5, greens.sabal, 0.9, 0.36, 0.11, bark.sabal) },
  royal: { models: makes(royal, 2), dot: () => star(5, greens.royal, 0.5, 0.2, 0.09, bark.royal) },
  coconut: { models: makes(coconut, 2), dot: () => star(4, greens.coconut, 0.6, 0.22) },
  queen: { models: makes(queen), dot: () => star(4.4, greens.queen, 0.7, 0.24) },
  date: { models: makes(date), dot: () => star(3.4, greens.date, 0.9, 0.36, 0.14, bark.date) },
  fan: { models: makes(fan), dot: () => star(10, greens.fan, 0.9, 0.36) },
  conifer: { models: makes(conifer, 4), dot: () => mass([0, 2.2, 0], [1, 2.4, 1], greens.norfolk, 3, 1, 0.85, 0.26) },
  crape: { models: makes(crape), dot: () => mass([0, 1.8, 0], [1, 0.5, 1], greens.crape, 4, 1) },
  mangrove: { models: makes(mangrove, 2), dot: () => mass([0, 0.45, 0], [1, 0.7, 1], greens.mangrove, 5, 1) },
  flowering: { models: makes(flowering, 4), dot: () => mass([0, 1.1, 0], [1, 0.3, 1], greens.flowering, 6, 1) },
  areca: { models: makes(areca), dot: () => tuft([0, 1.2, 0], [1, 0.8, 1], greens.areca, 1) },
  paradise: { models: makes(paradise), dot: () => mass([0, 1.4, 0], [1, 0.8, 1], greens.paradise, 8, 1) },
  shrub: { models: makes(shrub, 4) },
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
/**
 * How the map has its plants chosen. Choosing them for a view costs several milliseconds and sends megabytes to the card,
 * and a zoom asked for it every few frames: frames were missed for it. So on the map:
 *
 * - a view that is `moving` is given plants for more ground than it shows (`room`), keeps them for as long as it is inside
 *   that ground, and has the next choice begun `early`, while it still is;
 * - a choice begun while the last one still covers the view is made a kind of plant at a time, in the frames that follow,
 *   for as long as each frame has time (`budget`), and for `pressed` milliseconds a frame whatever the time once the view
 *   is close to the edge of what is drawn, so that it is finished before the view leaves it;
 * - a view that is `still` has its plants chosen for it exactly, as it always had, a kind at a time too.
 *
 * A view that has left what is drawn (a jump to another place, a fast pan) is chosen for at once, whole, as before.
 */
export type Spread = { pace: 'still' | 'moving'; budget: Budget }
/** How much ground beyond its frame a moving view is given plants for, as a share of its width; and the share of it gone at which the next choice is begun. */
const [room, early] = [0.25, 0.4]
/** The same for a view that is growing, a zoom out: it goes on growing, and what comes into it is small. */
const roomOut = 0.6
/** The share of its room gone at which a choice under way no longer waits for a frame with time to spare, and how long it then takes of each frame, in milliseconds. */
const [late, pressed] = [0.75, 2]
/**
 * How far a view has gone beyond the one its plants were chosen for, in metres: how far it has `moved`, how much wider or
 * deeper it has grown, how far its corners have swung round, how much farther a low view leans back, and how much longer
 * the shadows of the tallest thing run. Within the room a choice was given, every plant of the view is drawn.
 */
export function beyond(now: Frame, then: Frame, moved: number, tallest = 30) {
  const lean = (tilt: number) => Math.min(120, 24 * Math.tan((Math.min(85, tilt) * Math.PI) / 180))
  const swung = (Math.abs(((now.bearing - then.bearing + 540) % 360) - 180) * Math.PI) / 180
  const fall = Math.hypot((now.fall?.[0] ?? 0) - (then.fall?.[0] ?? 0), (now.fall?.[1] ?? 0) - (then.fall?.[1] ?? 0))
  return moved + Math.max(0, now.across - then.across, now.deep - then.deep) * 1.05 + swung * Math.hypot(now.across, now.deep) * 1.05 + Math.max(0, lean(now.tilt) - lean(then.tilt)) + fall * tallest
}
/** From the air, a tree narrower than this many pixels is one mass, and a shrub narrower than the second is left out: what `farOff` and `shrubsOff` come to on the map. Since the low planting of the gardens was measured there are twice as many shrubs, and at three pixels they were a quarter of what a frame draws. */
const [massFrom, shrubFrom] = [10, 4]
/** On the map, a tree narrower than this many pixels is one mass where none are detailed. A wider mass looks like a boulder. */
const boulder = 14
/** The share of a crown's cards of leaves worth drawing at so many pixels to the metre: where a crown is forty pixels wide, a third of them cover it. */
export const leafShare = (sharp = Infinity) => Math.min(1, Math.max(0.27, sharp / 23))
/**
 * How many pixels wide a plant has to stand on the screen to be drawn in detail; below it the plain form is the same
 * picture for a third of the cost. A hedge is judged by its height, for it is long and low. A palm's head is all outline, and
 * wants its many fronds soonest; the boughs of a round crown lie one over another, and few of them do for longer.
 */
const fineFrom = (p: Plant) => (p.kind === 'hedge' ? 13 : p.kind === 'shrub' ? 24 : p.kind === 'areca' ? 70 : palms.has(p.kind) ? 48 : 76)
/** The width of a plant that `fineFrom` judges, in metres. */
const breadth = (p: Plant) => (p.kind === 'hedge' ? (p.tall ?? 1.1) : extent(p).radius * 2)
/** On the street, the pixels to the metre of a thing a metre away. */
const eyeful = 900
/** Below so many pixels to the metre a shrub's shadow is a pixel or two beside it, and is not drawn. */
const shrubShade = 9
/** Whether the crown of a tree at a step (dx, dz) from the middle of a view can be seen in it, with `spare` metres to pan before that is asked again. */
export function framed({ across, deep, bearing, tilt }: Frame, dx: number, dz: number, spare = 24) {
  // Asked of every plant on the way of a drag: the turn of the view is worked out once for as long as it stays the same.
  if (bearing !== turnOf.bearing || tilt !== turnOf.tilt) {
    const turn = (bearing * Math.PI) / 180
    turnOf.bearing = bearing
    turnOf.tilt = tilt
    turnOf.cos = Math.cos(turn)
    turnOf.sin = Math.sin(turn)
    // The crown of a tall tree that stands below the frame is still in it, the more so the lower the view.
    turnOf.lean = Math.min(120, 24 * Math.tan((Math.min(85, tilt) * Math.PI) / 180))
  }
  const side = dx * turnOf.cos + dz * turnOf.sin,
    away = dx * turnOf.sin - dz * turnOf.cos
  return Math.abs(side) < across * 1.05 + spare && away < deep * 1.05 + spare && away > -deep * 1.05 - spare - turnOf.lean
}
const turnOf = { bearing: NaN, tilt: NaN, cos: 1, sin: 0, lean: 0 }
/** Whether the shadow of a thing `tall` metres high, standing at a step from the middle of a view, can fall in it. */
export function shades(frame: Frame, dx: number, dz: number, tall: number, spare = 24) {
  const east = frame.fall?.[0] ?? 0,
    south = frame.fall?.[1] ?? 0
  return framed(frame, dx, dz, spare) || framed(frame, dx + east * tall * 0.5, dz + south * tall * 0.5, spare) || framed(frame, dx + east * tall, dz + south * tall, spare)
}
/**
 * How far from the middle of a view a thing `tall` metres high can stand and still be in it, or throw its shadow into it
 * (`framed`, `shades`): no plant farther off than this needs to be asked.
 */
export function reachOf(frame: Frame, tall: number, spare = 24) {
  const fall = Math.hypot(frame.fall?.[0] ?? 0, frame.fall?.[1] ?? 0)
  return Math.hypot(frame.across * 1.05 + spare, frame.deep * 1.05 + spare + 120) + fall * tall
}
/** Whether the sun has moved, or the view turned, so far that what is drawn for the one no longer does for the other. */
export const turnedFrom = (a: Frame, b: Frame) =>
  Math.abs(((a.bearing - b.bearing + 540) % 360) - 180) + Math.abs(a.tilt - b.tilt) > 6 || Math.hypot((a.fall?.[0] ?? 0) - (b.fall?.[0] ?? 0), (a.fall?.[1] ?? 0) - (b.fall?.[1] ?? 0)) > 0.12
/** The width of view past which a shrub is a pixel or two, and is left out. */
const shrubsOff = 450

/** A number from 0 to 1 that depends only on where a plant stands. */
const placed = (p: Plant, k: number) => chance(Math.round(p.x * 10), Math.round(p.z * 10), k)
/** The kinds whose crowns are cards of leaves over a few solid masses. */
/** What grows near the ground and has no mass of its own for the view of the whole island: it is left out there. */
const small = new Set<Kind>(['shrub', 'areca', 'paradise'])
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
  const own = p.species ? species[p.species]?.form : undefined
  if (own !== undefined) return own
  const by = placed(p, 41)
  const { radius, height } = extent(p)
  const slender = height / radius
  if (p.kind === 'oak') {
    // A laurel oak holds its boughs up: it is the upright form unless it is nearly as wide as high, and never the old spreading one.
    if (p.species === 'laurel') return slender > 1.75 ? 2 : 3
    if (slender > 2.3 || (slender > 1.9 && by < 0.4)) return 2
    return radius > 6.2 || (radius > 5.4 && placed(p, 43) < 0.5) ? (placed(p, 44) < 0.5 ? 0 : 1) : placed(p, 44) < 0.5 ? 3 : 4
  }
  if (p.kind === 'conifer') return slender > 6 || (slender > 4.6 && by < 0.3) ? 1 : (p.base ?? 0) > height * 0.4 ? 2 : 0
  // One broadleaf is round, one half as tall again, and one loose.
  if (p.kind === 'broadleaf') return slender > 3.4 ? 1 : slender < 2.2 ? (by < 0.45 ? 0 : 2) : by < 0.36 ? 1 : by < 0.62 ? 0 : 2
  // A flowering tree is in flower where the aerial shows it in its flowers' color, and the rest of the year it is green.
  if (p.kind === 'flowering') return blooming(p.green) ?? 3
  // Of the rest, the forms past the first ones belong to plants known by name.
  if (p.kind === 'shrub') {
    // Shrubs of one green stand together in a bed or a row because they are one plant, so they have one form.
    const one = p.green ? chance(parseInt(p.green.slice(1), 16), 0, 16) : by
    return slender > 1.7 ? 1 : one < 0.62 ? 0 : one < 0.93 ? 1 : 3
  }
  return Math.floor(by * (p.kind === 'royal' ? 1 : p.kind === 'sabal' ? 2 : forms[p.kind].models.length))
}
/** Which of `flowers` a color seen from the air is: red, gold or pink, and nothing where it is a leaf's. */
function blooming(tone?: string) {
  if (!tone) return
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(tone.slice(i, i + 2), 16))
  if (r > g * 1.2) return b > g * 1.05 ? 2 : 0
  if (r > 160 && g > 130 && b < g * 0.62) return 1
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
  if (small.has(p.kind) || p.kind === 'mangrove') return m
  if (p.foot) {
    // The trunk was seen, or had to stand on the bank or the verge: the tree leans from there to its crown, as far over as a
    // tree of its height stands. One with boughs reaches farther than a palm can lean.
    const [east, south] = p.foot
    const share = Math.min(1, ((headed.has(p.kind) ? 0.5 : 0.32) * height) / Math.max(0.01, Math.hypot(east, south))),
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
  } else if (!small.has(p.kind) && p.kind !== 'mangrove' && p.base) to = clamp(p.base / height, 0.06, 0.62)
  const swell = palms.has(p.kind) ? 0 : p.kind === 'conifer' || p.kind === 'areca' || p.kind === 'paradise' ? 0.35 : 1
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
/**
 * The middle green of each kind over the island, for a tree no picture gives a color of its own: one along the Village street, which was
 * surveyed on foot, or one that stands under another. Medians of the tones in data/scene/trees-2026.json of what stands over four
 * meters, 25 trees and more of each.
 */
const usual: Partial<Record<Kind, string>> = { oak: '#8c8b66', broadleaf: '#9a9770', sabal: '#a4a278', royal: '#a8a57d', coconut: '#a9a96a', queen: '#9b9b70', date: '#a9a881', fan: '#b0ad84', mangrove: '#898d60' }
/** The middle green of all of them, for a kind that has too few trees for one of its own. */
const middling = '#8f8f68'
/**
 * The green of a crown as the sun would show it. One that is dark and blue as well was read in the shade, where only the sky lights
 * it, and nothing is known of its own color: it is taken for one of its kind, a little deeper than most.
 */
export function unshaded(read: T.Color, mean: T.Color) {
  const ease = (from: number, to: number, v: number) => ((t) => t * t * (3 - 2 * t))(clamp((v - from) / (to - from), 0, 1))
  const shade = ease(0.13, 0.08, read.g) * ease(0.45, 0.75, Math.max(0.004, read.b) / Math.max(0.004, read.g))
  return shade ? read.clone().lerp(mean.clone().multiplyScalar(0.72), shade) : read
}
/**
 * The tint laid over a plant's own leaves: a little yellower or bluer, lighter or darker. Where the aerial gives the crown's
 * colour the tint carries the form's mean tone toward it. That colour is of the sunlit quarter of a crown, and what the map
 * shows of one is mostly the same light on the same leaf shades, which evens it out: measured over nine hundred crowns, two that differ
 * by ten in the photograph came out three apart. So what a crown differs by from the usual one of its kind is laid on more strongly than
 * it was read, and a yellow tree stands out from the dark one beside it as it does from the air. No tint goes so
 * far that a leaf stops being green: a crown read through a roof or a road stays a tree.
 */
export function tint(p: Plant) {
  const t = p.tone
  const warm = placed(p, 5)
  const green = p.green ?? usual[p.kind]
  if (green) {
    const known = (h: string) => seen.get(h) ?? (seen.set(h, hex(h)), seen.get(h)!)
    const mean = known(usual[p.kind] ?? middling),
      want = unshaded(known(green), mean)
    const own = ownGreen(p)
    const share = (c: T.Color, k: 'r' | 'b') => Math.max(0.004, c[k]) / Math.max(0.004, c.g)
    // Past a point a darker crown is drawn only half as much darker, and a paler one paler, so that none is black or white and yet no two are leveled.
    // The darkest is nearly half as light as its leaves are: one read darker than that stood in the shade of a house or of a taller tree that morning.
    const laid = ((mean.g * 1.07) / own.g) * Math.pow(Math.max(0.01, want.g) / mean.g, 1.5)
    const g = laid < 0.91 ? Math.max(0.45, 0.33 + 0.64 * laid) : Math.min(2.3, laid > 1.8 ? Math.sqrt(1.8 * laid) : laid)
    // The hue of its kind, and beyond that how far this crown is from it.
    const hue = (k: 'r' | 'b') => Math.pow(share(mean, k) / share(own, k), 0.62) * Math.pow(share(want, k) / share(mean, k), 1.15)
    const r = g * clamp(Math.min(hue('r'), 1.2 / share(own, 'r')), 0.68 / share(own, 'r'), 1.42),
      // A dark crown is read bluer than its leaves are, for what is dark in it is lit by the sky. Only a pale one is really gray.
      b = g * clamp(Math.min(hue('b') * 1.1, (0.48 + 0.32 * Math.min(1, want.g / 0.3)) / share(own, 'b')), 0.6, 2.2)
    // Where the green is only its kind's, no two neighbors have quite the same.
    const bright = p.green ? 0.93 + 0.14 * t : 0.84 + 0.32 * t
    return new T.Color(Math.min(3.4, r * bright * (0.985 + 0.03 * warm)), Math.min(3.4, g * bright), Math.min(3.4, b * bright * (1.015 - 0.03 * warm)))
  }
  // An oak keeps close to its own leaf tones, and lengths of one hedge close to each other: a part of the swing of the rest.
  const k = p.wide !== undefined ? 0.3 : p.kind === 'oak' ? 0.6 : 1
  return new T.Color(1 + k * (-0.16 + 0.24 * t + 0.06 * warm), 1 + k * (-0.12 + 0.2 * t), 1 + k * (-0.1 + 0.2 * (1 - warm) * t))
}

const sheet = 512
/**
 * What a bough is made of: tufts of leaves scattered over its square, thick about the middle and in patches toward the rim, so
 * that its outline has bays and points and no two sides alike. `tries` is how many places are tried for one, `patch` how fine
 * the patches are and `ragged` how deep the bays; a tuft is so wide at the rim and at the middle, a leaf so long and wide, all
 * as shares of the square; and `thick` says how close the leaves lie.
 */
type Bough = { seed: number; tries: number; patch: number; ragged: number; tuft: [rim: number, middle: number]; leaf: [long: number, wide: number]; thick: number; bare?: boolean }
const boughs: { square: number; at: [number, number]; bough: Bough }[] = [
  { square: 256, at: [0, 0], bough: { seed: 11, tries: 62, patch: 0.85, ragged: 0.95, tuft: [0.052, 0.082], leaf: [0.018, 0.0085], thick: 32 } },
  // The one for a card that is a dozen pixels wide has few tufts, each large enough to be seen there, with a light side and a dark one.
  { square: 256, at: [256, 0], bough: { seed: 23, tries: 54, patch: 1.25, ragged: 0.95, tuft: [0.062, 0.1], leaf: [0.019, 0.0095], thick: 17 } },
  { square: 128, at: [0, 256], bough: { seed: 61, tries: 120, patch: 0.95, ragged: 0.8, tuft: [0.036, 0.055], leaf: [0.034, 0.0145], thick: 20 } },
  { square: 128, at: [128, 256], bough: { seed: 9, tries: 190, patch: 1.1, ragged: 1.1, tuft: [0.022, 0.034], leaf: [0.016, 0.007], thick: 50 } },
  { square: 128, at: [0, 384], bough: { seed: 73, tries: 60, patch: 0.9, ragged: 0.9, tuft: [0.05, 0.065], leaf: [0.055, 0.0055], thick: 24 } },
  { square: 128, at: [128, 384], bough: { seed: 19, tries: 60, patch: 0.8, ragged: 1, tuft: [0.02, 0.026], leaf: [0.022, 0.01], thick: 24, bare: true } },
  // The thick one that closes the inside of a crown.
  { square: 160, at: [256, 256], bough: { seed: 37, tries: 150, patch: 1.1, ragged: 0.4, tuft: [0.06, 0.085], leaf: [0.026, 0.0125], thick: 12 } },
]
/**
 * The leaf sheet, as bytes: seven boughs of leaves, a white strip for smooth trunks and anything else that is not leaves, and a
 * piece of furrowed bark. A bough is a few dozen tufts of leaves with
 * clear air between some of them, so that a card's outline is ragged at any size: seen close it shows leaves about as long as
 * a finger, and from the map's height the tufts. The first byte is a tone laid over the card's own green. The second and third
 * say which way the leaf there faces, across and down the sheet, with 128 for straight out: with them the shader gives every
 * tuft its lit side and its shaded one (foliage). The fourth says where there is a leaf. Worked out from a fixed scramble, so
 * every visit sees the same leaves, and no picture of a tree is kept in the repository.
 */
export function leafBytes() {
  const data = new Uint8Array(sheet * sheet * 4)
  /** A run of numbers from 0 to 1 with no pattern in it: one drawn from the count alone sets the leaves in whorls. */
  const run = (seed: number) => {
    let state = seed * 7919
    return () => {
      state = (state + 0x6d2b79f5) | 0
      let t = Math.imul(state ^ (state >>> 15), 1 | state)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
  type Leaf = { x: number; y: number; z: number; across: number; down: number; lie: number; light: number; long: number; wide: number }
  /** Paints leaves into a square of `n` texels, the lowest first, and shades each by what stands higher beside it. With `rim` it keeps its border clear, and without one its leaves run over it to the other side. */
  const paint = (n: number, leaves: Leaf[], rim: number) => {
    const height = new Float32Array(n * n),
      tone = new Float32Array(n * n),
      across = new Float32Array(n * n),
      down = new Float32Array(n * n),
      cover = new Float32Array(n * n)
    leaves.sort((a, b) => a.z - b.z)
    for (const { x, y, z, lie, light, long, wide, ...face } of leaves) {
      const cos = Math.cos(lie),
        sin = Math.sin(lie)
      const [i0, i1, j0, j1] = [Math.floor((x - long) * n), Math.ceil((x + long) * n), Math.floor((y - long) * n), Math.ceil((y + long) * n)]
      for (let j = Math.max(rim, j0); j <= Math.min(n - 1 - rim, j1); j++)
        for (let i = Math.max(rim, i0); i <= Math.min(n - 1 - rim, i1); i++) {
          const dx = (i + 0.5) / n - x,
            dy = (j + 0.5) / n - y
          const along = (dx * cos + dy * sin) / long,
            aside = (dy * cos - dx * sin) / wide
          const far = along * along + aside * aside
          if (far >= 1) continue
          const inside = Math.min(1, (1 - Math.sqrt(far)) / 0.35),
            at = j * n + i
          if (inside < 0.4 && cover[at] > inside) continue
          height[at] = z
          // A leaf is a little darker along its midrib, and one low down between the tufts is in their shade.
          tone[at] = light * (0.9 + 0.1 * Math.min(1, Math.abs(aside) * 2)) * Math.min(1, 0.5 + 0.62 * z)
          across[at] = face.across
          down[at] = face.down
          cover[at] = Math.max(cover[at], inside)
        }
    }
    // The mean height within a few texels, over the leaves only: a leaf below it is overhung, and darker by as much.
    const near = Math.max(1, Math.round(n * 0.03))
    const blurred = (from: Float32Array) => {
      let list = from
      for (const [step, line] of [[1, n], [n, 1]]) {
        const to = new Float32Array(n * n)
        for (let k = 0; k < n; k++)
          for (let i = 0, sum = 0; i < n + near; i++) {
            if (i < n) sum += list[k * line + i * step]
            if (i > 2 * near) sum -= list[k * line + (i - 2 * near - 1) * step]
            if (i >= near) to[k * line + (i - near) * step] = sum
          }
        list = to
      }
      return list
    }
    const over = blurred(height.map((v, i) => (cover[i] > 0.3 ? v : 0))),
      some = blurred(cover.map((v) => (v > 0.3 ? 1 : 0)))
    for (let i = 0; i < n * n; i++) tone[i] *= Math.max(0.55, 1 - 1.1 * Math.max(0, some[i] ? over[i] / some[i] - height[i] : 0))
    return { tone, across, down, cover }
  }
  /** The leaves of one tuft: a low dome of them, those at its edge facing outward. */
  const tuft = (into: Leaf[], any: () => number, [x, y, z]: V, [long, wide]: [number, number], lie: number, count: number, leaf: [number, number]) => {
    const cos = Math.cos(lie),
      sin = Math.sin(lie)
    for (let k = 0; k < count; k++) {
      const out = Math.sqrt(any()) * (1 + 0.35 * any() * any()),
        turn = any() * Math.PI * 2
      const [u, v] = [Math.cos(turn) * out, Math.sin(turn) * out]
      const rim = Math.min(1, out)
      const [px, py] = [(Math.cos(turn) * cos - Math.sin(turn) * sin) * rim, (Math.cos(turn) * sin + Math.sin(turn) * cos) * rim]
      into.push({
        x: x + u * long * cos - v * wide * sin,
        y: y + u * long * sin + v * wide * cos,
        z: z * 0.6 + Math.sqrt(1 - rim * rim) * 0.3 + 0.12 * any(),
        across: px * 0.8 + 0.5 * (any() - 0.5),
        down: py * 0.8 + 0.5 * (any() - 0.5),
        lie: Math.atan2(py, px) + 1.6 * (any() - 0.5),
        light: 0.78 + 0.22 * any(),
        long: leaf[0] * (0.75 + 0.5 * any()),
        wide: leaf[1] * (0.8 + 0.4 * any()),
      })
    }
  }
  const byte = (v: number) => Math.round(127.5 + 127.5 * clamp(v, -1, 1))
  for (const { square: n, at: [ox, oy], bough } of boughs) {
    const any = run(bough.seed)
    const leaves: Leaf[] = []
    // Seven waves across the square, each its own way: where they add up there is a patch of tufts, and where they do not a bay.
    const waves = Array.from({ length: 7 }, () => {
      const [way, fine] = [any() * Math.PI * 2, bough.patch * (0.6 + 0.9 * any()) * Math.PI * 2]
      return [Math.cos(way) * fine, Math.sin(way) * fine, any() * Math.PI * 2]
    })
    for (let k = 0; k < bough.tries; k++) {
      const out = Math.sqrt((k + 0.5) / bough.tries),
        turn = k * 2.399963 + 0.5 * any()
      const [x, y] = [Math.cos(turn) * out, Math.sin(turn) * out]
      const patch = waves.reduce((sum, [a, b, c]) => sum + Math.sin(a * x + b * y + c), 0) / 2.6
      if (patch * bough.ragged < out * out * 1.75 - 0.62 + 0.25 * (any() - 0.5)) continue
      const r = lerp(bough.tuft[1], bough.tuft[0], out) * (0.7 + 0.6 * any()),
        // It ends inside the part of its square that a card shows (inset).
        far = 0.475 * inset - r * 1.2
      const [long, wide] = [r * (1.1 + 0.6 * any()), r * (0.65 + 0.3 * any())]
      tuft(leaves, any, [0.5 + x * far, 0.5 + y * far, any() - 0.25 * out], [long, wide], turn + 1.6 * (any() - 0.5), Math.max(4, Math.round(bough.thick * long * wide * 1000)), bough.leaf)
      // A bare bough shows its twigs, which run out from its middle and are drawn as leaves are, end to end.
      if (bough.bare) for (let t = 0.04; t < 1; t += 0.09) leaves.push({ x: 0.5 + x * far * t, y: 0.5 + y * far * t, z: 0.3, across: 0, down: 0, lie: Math.atan2(y, x), light: 1, long: far * 0.07, wide: 0.007 * (2 - t) })
    }
    const { tone, across, down, cover } = paint(n, leaves, 3)
    let sum = 0,
      count = 0
    for (let i = 0; i < n * n; i++)
      if (cover[i] > 0.5) {
        sum += tone[i]
        count++
      }
    // Clear air is given the leaves' own mean tone: seen small, a card's edge then takes no pale fringe from it.
    const mean = count ? sum / count : 0.85
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const from = j * n + i,
          to = ((oy + j) * sheet + ox + i) * 4
        data[to] = Math.round(255 * (cover[from] > 0 ? tone[from] : mean))
        data[to + 1] = byte(cover[from] > 0 ? across[from] : 0)
        data[to + 2] = byte(cover[from] > 0 ? down[from] : 0)
        data[to + 3] = Math.round(255 * cover[from])
      }
  }
  // The rest of the fourth square has no air in it: the white strip at its right, and at its bottom the bark. That is long
  // plates with furrows between them, which part and join again as they go up. The third byte is left at rest: a plate faces only a little to its left or its right.
  const half = sheet / 2
  const [barkX, barkY] = [half, half + 164]
  const plate = (x: number, y: number) => {
    // Eleven furrows round the trunk, each wandering, so that the bark meets itself where it comes round.
    const turn = (x / 204) * Math.PI * 2
    const sway = 0.5 * Math.sin(y * 0.052 + 3 * Math.sin(turn)) + 0.42 * Math.sin(y * 0.11 + 2 * turn) + 0.3 * Math.sin(y * 0.23 + 5 * turn)
    const across = Math.abs(((turn * 11) / (Math.PI * 2) + sway + 100) % 1 - 0.5) * 2
    // Here and there a plate is broken across.
    const broken = Math.abs(((y * 0.045 + 0.8 * Math.sin(7 * turn + 1.3 * Math.floor((turn * 11) / (Math.PI * 2) + sway))) % 1 + 1) % 1 - 0.5) * 2
    return Math.min(across * 1.5, broken * 2.6 + 0.25, 1)
  }
  for (let j = 0; j < half; j++)
    for (let i = 0; i < half; i++) {
      const to = ((half + j) * sheet + half + i) * 4
      const strip = i >= half * 0.8
      if (!strip && (i + half < barkX || j + half < barkY)) continue
      const here = strip ? 1 : plate(i, j)
      const lean = strip ? 0 : plate(i - 1, j) - plate(i + 1, j)
      data[to] = strip ? 255 : Math.round(255 * (0.5 + 0.42 * here + 0.08 * chance(i, j, 17)))
      data[to + 1] = strip ? 128 : byte(0.55 * lean)
      data[to + 2] = 128
      data[to + 3] = 255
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
    tone = new Float32Array(size * size),
    across = new Float32Array(size * size),
    down = new Float32Array(size * size)
  /** One stroke from a to b, `w0` wide at its start and `w1` at its tip, in texels, a blade that faces a little to its left or its right by `tilt`. */
  const stroke = (ax: number, ay: number, bx: number, by: number, w0: number, w1: number, light: number, [x0, y0, x1, y1]: number[], tilt = 0) => {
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
        if (inside >= cover[at] - 0.05) {
          tone[at] = light * (0.9 + 0.1 * Math.max(0, 1 - off / (w0 + 0.01)))
          across[at] = (-dy / Math.sqrt(long)) * tilt
          down[at] = (dx / Math.sqrt(long)) * tilt
        }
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
        stroke(x, mid, Math.min(506, x + Math.sin(sweep) * long * 1.1), mid + way * Math.min(59, Math.cos(sweep * 0.72) * long), plume ? 3.3 : 3, 0.4, (0.62 + 0.38 * h(4)) * (1 - 0.3 * lock), box, 0.75 * (h(5) - 0.5))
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
      stroke(cx, cy, half[0], half[1], 1.5, 8, light, box, i % 2 ? 0.45 : -0.45)
      stroke(half[0], half[1], tip[0], tip[1], 7.6, 2.2, light, box, i % 2 ? 0.45 : -0.45)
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
        stroke(stem, y, x1, y1, 5.6, 2.6, 0.72 + 0.28 * h(3), box, 0.7 * (h(4) - 0.5))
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
    data[at * 4] = Math.round(255 * (cover[at] > 0 ? tone[at] : mean))
    data[at * 4 + 1] = Math.round(127.5 + 127.5 * across[at])
    data[at * 4 + 2] = Math.round(127.5 + 127.5 * down[at])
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
    for (let j = sheet / 2; j < sheet; j++) for (let i = sheet / 2; i < sheet; i++) data.set([255, 128, 128, 255], (j * 2 * sheet + i) * 4)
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
  sheetMap.mipmaps = smaller(to)
  sheetMap.generateMipmaps = false
  sheetMap.needsUpdate = true
  return (sheetDrawn = true)
}
/**
 * The sheet and its smaller copies, each half as wide as the last. The points of a frond are thinner than a pixel from any way off, and
 * a plain mean of four texels takes them away: a palm would lose a third of its head. So in every copy the fronds are given back what
 * the halving took. Leaves are broad enough. And bark has no air in it, though what lies beside it on the sheet has. Both were once
 * worked out for every pixel of every tree.
 */
export function smaller(whole: Uint8Array) {
  const all = [{ data: whole, width: sheet * 2, height: sheet }]
  let from = Float32Array.from(whole)
  for (let level = 1; all[level - 1].width > 1; level++) {
    const { width: w, height: h } = all[level - 1]
    const [width, height] = [Math.max(1, w >> 1), Math.max(1, h >> 1)]
    const to = new Float32Array(width * height * 4),
      data = new Uint8Array(width * height * 4)
    const back = 1 + 0.3 * Math.min(5, level)
    for (let j = 0; j < height; j++)
      for (let i = 0; i < width; i++) {
        const at = (j * width + i) * 4
        for (let k = 0; k < 4; k++) to[at + k] = (from[(j * 2 * w + i * 2) * 4 + k] + from[(j * 2 * w + Math.min(w - 1, i * 2 + 1)) * 4 + k] + from[(Math.min(h - 1, j * 2 + 1) * w + i * 2) * 4 + k] + from[(Math.min(h - 1, j * 2 + 1) * w + Math.min(w - 1, i * 2 + 1)) * 4 + k]) / 4
        for (let k = 0; k < 3; k++) data[at + k] = Math.round(to[at + k])
        const [u, v] = [(i + 0.5) / width, (j + 0.5) / height]
        data[at + 3] = v > 0.822 && u > 0.25 && u < 0.5 ? 255 : Math.min(255, Math.round(to[at + 3] * (u > 0.5 ? back : 1)))
      }
    all.push({ data, width, height })
    from = to
  }
  return all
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
      if (abs(transformed.x) < 0.499) transformed.x = fract(transformed.x + 0.5 + leafOwn.x) - 0.5;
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
  // A tall crown is taller by where its leaves are, and not by their being drawn out: long leaves hang like a willow's.
  float tallness = leafScale.y * (stand.z - stand.y) / max(0.001, stand.z - stand.x);
  float drawnOut = abs(leaf.y) > 0.0001 ? clamp(leaf.z * tallness / (leaf.y * leafScale.x), 0.85, 1.15) : 1.0;
  // What closes the inside of the crown lies behind the leaves in the light, from wherever it is looked at, and is always drawn, so it need not grow.
  bool inside = leaf.w > 0.99 && leaf.w < 0.999;
  vec2 cardAt = hedgeLeaf > 0.0 ? leaf.xy * hedgeLeaf : (inside ? 1.0 : leafGrow) * leafScale.x * vec2(leaf.x, leaf.y * mix(1.0, drawnOut, upright));
  mvPosition.xyz += vec3(cardAt, inside ? -0.17 * leafScale.x : 0.3 * length(cardAt));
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
if (leaf.x != 0.0) vNormal = (vNormal + vec3(normalize(leaf.xy) * 0.28, 0.0)) * 0.97;
#endif
leafLight = ambientLightColor;
#if NUM_DIR_LIGHTS > 0
  #ifdef LEAF_AIR
  leafSun = dot(vNormal, directionalLights[0].direction);
  #else
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
    leafLight += max(dot(vNormal, directionalLights[i].direction), 0.0) * directionalLights[i].color;
  }
  #pragma unroll_loop_end
  #endif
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
const lightPars = '#include <lights_pars_begin>\nvarying vec3 leafLight;\nvarying float leafSun;\n'
/** Has a fragment shader take the light worked out at the corners. */
const lighted = (fragment: string) =>
  fragment
    .replace('#include <common>', '#include <common>\nvarying vec3 leafLight;')
    .replace('#include <lights_lambert_fragment>', '')
    .replace('#include <lights_fragment_begin>', 'reflectedLight.directDiffuse = diffuseColor.rgb * leafLight;')
    .replace('#include <lights_fragment_maps>', '')
    .replace('#include <lights_fragment_end>', '')
type Shader = T.WebGLProgramParametersWithUniforms
const pars = '#include <common>\nattribute vec4 leaf;\nattribute vec4 stand;\nuniform float leafGrow;\n'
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
/**
 * The sun on a leaf. How far the clump it belongs to is turned to the sun comes from the corners of its card, and which way the
 * leaf itself faces from the sheet, so that every tuft has a lit side and a shaded one, whichever way its card is spun and
 * wherever the sun stands. The way to the sun is laid out along the sheet by how the sheet runs across the screen.
 */
const sunlit = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
  vec3 leafTo = directionalLights[0].direction;
  vec2 leafUp = leafAlong * leafTo.x + leafDown * leafTo.y;
  leafUp *= length(leafTo.xy) * inversesqrt(dot(leafUp, leafUp) + 1e-12);
  float leafLit = clamp(leafSun + 1.05 * dot(leafFace, leafUp), 0.0, 1.0);
  reflectedLight.directDiffuse = diffuseColor.rgb * (leafLight + RECIPROCAL_PI * leafLit * directionalLights[0].color);
#else
  reflectedLight.directDiffuse = diffuseColor.rgb * leafLight;
#endif
`
/** How much wider a card is drawn when only a share of a crown's are, so that the fewer still cover it. Its tufts widen with it, and are then as many pixels across as before. */
export const leafGrow = (share: number) => Math.pow(share, -0.31)
/** The material of every plant close enough to have leaves: trunk, hearts, cards and fronds in one, so one shader draws them all. */
function foliage(map: T.Texture, grow: { value: number }) {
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
      shader.uniforms.leafGrow = grow
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#define LEAF_AIR\n' + pars + lightPars + 'uniform float leafTime;\nuniform float leafWind;')
        // The plant's tint is for its leaves, not its wood.
        .replace('#include <color_vertex>', '#include <color_vertex>\n#if defined(USE_INSTANCING_COLOR) && defined(USE_COLOR)\nvColor.rgb = color * mix(vec3(1.0), instanceColor.rgb, leaf.w);\n#endif')
        .replace('#include <normal_vertex>', '#include <normal_vertex>' + lit)
        .replace('#include <begin_vertex>', '#include <begin_vertex>' + rise + slide)
        .replace('#include <project_vertex>', spread)
      // Leaves are seen from both sides and lit as part of the crown from either: a normal is not turned to face the eye.
      shader.fragmentShader = lighted(shader.fragmentShader)
        .replace('#include <common>', '#include <common>\nuniform float leafNight;\nvarying float leafSun;')
        .replace('reflectedLight.directDiffuse = diffuseColor.rgb * leafLight;', sunlit)
        .replace(
          '#include <map_fragment>',
          `
vec2 leafFace = vec2(0.0), leafAlong = vec2(0.0), leafDown = vec2(0.0);
#ifdef USE_MAP
  vec4 leafTexel = texture2D(map, vMapUv);
  diffuseColor *= vec4(leafTexel.rrr, leafTexel.a);
  leafFace = leafTexel.gb * 2.0 - 1.0;
  leafAlong = dFdx(vMapUv);
  leafDown = dFdy(vMapUv);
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
/** The same plants for the shadow pass: the cards face the sun there, and their leaves let light through between them. Fewer of them are drawn, each a little wider. */
const foliageShadow = (map: T.Texture) =>
  keeping(
    new T.MeshDepthMaterial({ map, alphaTest: 0.5, side: T.DoubleSide }),
    (shader) => {
      shader.uniforms.leafGrow = { value: 1.25 }
      shader.vertexShader = shader.vertexShader.replace('#include <common>', pars).replace('#include <begin_vertex>', '#include <begin_vertex>' + rise).replace('#include <project_vertex>', 'float hedgeLeaf = 0.0;' + spread)
    },
    'atlas-foliage-shadow',
  )

/** The forms already drawn, by name. Drawing one takes a millisecond or so, and every set of greenery on the page uses the same ones. */
const drawnForms = new Map<string, { attributes: Record<string, T.BufferAttribute>; index: T.BufferAttribute; solid?: number; heart?: number }>()
function modelled(name: string, make: () => Form) {
  let form = drawnForms.get(name)
  if (!form) {
    const g = welded(make().geometry())
    drawnForms.set(name, (form = { attributes: g.attributes as Record<string, T.BufferAttribute>, index: g.index!, solid: g.userData.solid, heart: g.userData.heart }))
  }
  const geometry = new T.BufferGeometry()
  for (const [key, from] of Object.entries(form.attributes)) geometry.setAttribute(key, new T.BufferAttribute(from.array, from.itemSize))
  geometry.setIndex(new T.BufferAttribute(form.index.array, 1))
  if (form.solid !== undefined) geometry.userData.solid = form.solid
  if (form.heart !== undefined) geometry.userData.heart = form.heart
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
  if (!flowers[formFor(p)]) return tint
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
 * What the lists given to one map say of each other. Where the low growth was surveyed, that placed by rule gives way to it: an
 * outline on the map may be that of a house that is gone. And no palm's head is eleven meters across: where a survey pairs a
 * palm's name with such a crown, the crown is that of the tree over it, and a palm as tall as it inside it is one of its tops.
 */
export function settled(plants: Plant[]): Plant[] {
  const surveyed = plants.some((p) => !p.ruled && (p.kind === 'shrub' || p.kind === 'hedge'))
  const broad = new Set(plants.filter((p) => palms.has(p.kind) && (p.spread ?? 0) > 5.5))
  if (!surveyed && !broad.size) return plants
  const top = (p: Plant) => palms.has(p.kind) && [...broad].some((b) => b !== p && Math.abs(b.size - p.size) < 1 && Math.hypot(b.x - p.x, b.z - p.z) < 0.7 * b.spread!)
  return plants.filter((p) => !(surveyed && p.ruled) && !top(p)).map((p) => (broad.has(p) ? { ...p, kind: 'oak' as const, size: p.spread!, spread: undefined, tall: p.size, exact: true } : p))
}
/** A fence, a wall or a hedge of the survey: its line in decimeters, and its height and width in the same. */
type Line = { k: string; t: number; w?: number; p: number[] }
/**
 * Hedges stood beside the fences and walls they are planted along. Both were read off the lidar as straight lines, a hand or two apart
 * at best, and where the two cross at a hair's angle the fence comes out through the face of the hedge. Each length is moved to the side
 * its hedge mostly keeps, and turned along the fence, so that leaves meet boards and neither stands in the other.
 */
export function beside(hedges: Plant[], barriers: Line[]): Plant[] {
  type Run = { x: number; z: number; ux: number; uz: number; long: number; half: number }
  const cell = 8
  const runs = new Map<string, Run[]>()
  for (const b of barriers) {
    if (!['fence', 'wall', 'backstop'].includes(b.k) || b.t < 6) continue
    for (let i = 0; i + 3 < b.p.length; i += 2) {
      const [x, z, x1, z1] = b.p.slice(i, i + 4).map((v) => v / 10)
      const long = Math.hypot(x1 - x, z1 - z)
      if (long < 1) continue
      const run = { x, z, ux: (x1 - x) / long, uz: (z1 - z) / long, long, half: (b.w ?? 1) / 20 }
      const keys = new Set<string>()
      for (let m = 0; m <= long + cell; m += cell / 2) keys.add(`${Math.floor((x + run.ux * Math.min(m, long)) / cell)}:${Math.floor((z + run.uz * Math.min(m, long)) / cell)}`)
      for (const key of keys) runs.set(key, [...(runs.get(key) ?? []), run])
    }
  }
  /** The fence a length of hedge touches, and how far to the left of it the middle of the length is. */
  const touched = (p: Plant) => {
    const [ux, uz] = [Math.cos(p.turn ?? 0), -Math.sin(p.turn ?? 0)]
    const [i, j] = [Math.floor(p.x / cell), Math.floor(p.z / cell)]
    let best: { run: Run; off: number } | undefined
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (const run of runs.get(`${i + a}:${j + b}`) ?? []) {
          if (Math.abs(run.ux * ux + run.uz * uz) < 0.9) continue
          const [dx, dz] = [p.x - run.x, p.z - run.z]
          const along = dx * run.ux + dz * run.uz
          const off = dx * run.uz - dz * run.ux
          if (along < -p.size * 0.3 || along > run.long + p.size * 0.3 || Math.abs(off) > (p.wide ?? 0.9) / 2 + run.half + 0.5) continue
          if (!best || Math.abs(off) < Math.abs(best.off)) best = { run, off }
        }
    return best
  }
  const out: Plant[] = []
  for (let i = 0; i < hedges.length; ) {
    // The lengths of one hedge follow one another.
    let n = i + 1
    while (n < hedges.length && hedges[n].tall === hedges[i].tall && hedges[n].wide === hedges[i].wide && Math.hypot(hedges[n].x - hedges[n - 1].x, hedges[n].z - hedges[n - 1].z) < (hedges[n].size + hedges[n - 1].size) / 2 + 0.4) n++
    const some = hedges.slice(i, n).map((p) => ({ p, by: p.kind === 'hedge' ? touched(p) : undefined }))
    const lead = some.find((s) => s.by)?.by?.run
    // One fence may run the other way from the next: sides are counted as of the first.
    const way = (run: Run) => (lead && run.ux * lead.ux + run.uz * lead.uz < 0 ? -1 : 1)
    const side = Math.sign(some.reduce((sum, { p, by }) => sum + (by ? by.off * way(by.run) * p.size : 0), 0)) || 1
    for (const { p, by } of some) {
      if (!by) {
        out.push(p)
        continue
      }
      const { run, off } = by
      // The leaves of its face stand out from it by up to half a meter, and are not to come through the boards: a clipped hedge at a
      // fence is a little slimmer than the laser, which saw both as one, has it.
      const wide = Math.max(0.5, (p.wide ?? 0.9) - 0.3)
      const move = side * way(run) * (wide / 2 + run.half + 0.5) - off
      const back = Math.cos(p.turn ?? 0) * run.ux - Math.sin(p.turn ?? 0) * run.uz < 0 ? -1 : 1
      out.push({ ...p, wide, x: p.x + run.uz * move, z: p.z - run.ux * move, turn: -Math.atan2(run.uz * back, run.ux * back) })
    }
    i = n
  }
  return out
}
/**
 * The greenery as drawn: for each form one mesh of detailed plants near the middle of the view and
 * one of plain ones for the rest, and for each kind one of masses for the whole island. Plants are
 * moved between them as the view moves. A form with no plants has no mesh. From high up, a crown
 * narrower than `least` of the view's half width is left out.
 */
/** For the checks: with `false`, every plant is asked for every view, as before plants were kept by chunk. What is drawn must be the same. */
export const chunks = { on: true }
export function flora(given: Plant[], ground = 0.5, least = 0) {
  const plants = settled(given)
  const group = new T.Group()
  group.name = 'Greenery'
  const plain = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const clumps = clumped()
  const leaves = leafSheet()
  /** One material for each of the shares below. They are one program: only how wide a card is drawn differs. */
  const grows = [1, 1, 1].map((value) => ({ value }))
  const [leafy, leafyPlain, leafyShrub] = grows.map((grow) => foliage(leaves, grow))
  const shadow = foliageShadow(leaves)
  type Set = { kind: Kind; of: Plant[]; matrices: Float32Array; tints: Float32Array; stands: Float32Array; near?: T.InstancedMesh; far?: T.InstancedMesh; dot?: T.InstancedMesh; work?: Work; /** Makes `near`, which has to be modelled first: when a plant is first seen that close. */ make: () => T.InstancedMesh }
  /**
   * What choosing a set's plants for a view works in, made once: the plants by chunk of ground, so that a close view asks
   * only those of the chunks it can reach, and the lists a choice is made in, so that a drag makes no new ones.
   */
  type Work = { cells: { x: number; z: number; list: Int32Array }[]; tallest: number; tall: Float64Array; across: Float64Array; wide: Float64Array; picks: Int32Array; other: Int32Array; rank: Float64Array; keys: Float64Array; place: Int32Array; is: Uint8Array }
  /** More than the plants of any one form: a plant's place in a list, kept beside its depth in one number (`fill`). */
  const spots = 262144
  /** The side of a chunk of plants, in metres. */
  const chunk = 128
  // How wide and how tall each plant is, is worked out once and kept beside it in a list of numbers: a view asks it of
  // every plant it weighs, many times a second on the way of a drag, and working it out afresh was the most of a zoom's time.
  const workOf = (set: Set): Work => {
    if (set.work) return set.work
    const n = set.of.length
    const lists = new Map<string, number[]>()
    // How tall each is, how far across its crown, and the width `fineFrom` judges (of a hedge, its height).
    const tall = new Float64Array(n),
      across = new Float64Array(n),
      wide = new Float64Array(n)
    let tallest = 0
    set.of.forEach((p, i) => {
      const key = Math.floor(p.x / chunk) + ':' + Math.floor(p.z / chunk)
      const list = lists.get(key)
      if (list) list.push(i)
      else lists.set(key, [i])
      const size = extent(p)
      tall[i] = size.height
      across[i] = size.radius * 2
      wide[i] = breadth(p)
      if (tall[i] > tallest) tallest = tall[i]
    })
    const cells = [...lists].map(([key, list]) => {
      const [i, j] = key.split(':').map(Number)
      return { x: (i + 0.5) * chunk, z: (j + 0.5) * chunk, list: Int32Array.from(list) }
    })
    return (set.work = { cells, tallest, tall, across, wide, picks: new Int32Array(n), other: new Int32Array(n), rank: new Float64Array(n), keys: new Float64Array(n), place: new Int32Array(n), is: new Uint8Array(n) })
  }
  const sets: Set[] = []
  /** Which of a kind's single masses are drawn: every one, none, or those a rule picks. */
  type Which = 'all' | 'none' | ((p: Plant, across: number, tall: number) => boolean)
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
  const trimmed = () => {
    for (const trim of trims) trim()
    for (const [i, part] of [share, plainShare, shrubShare].entries()) grows[i].value = leafGrow(part)
  }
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
      // The shadow is cast by the trunk, the limbs and the highest of the cards, and not by the wide cards inside them:
      // they are what makes the shade under a tree leafy and not a blot.
      // A hedge is a thin row of them, and keeps them all; so does a plain crown, which has few.
      const few = kind === 'hedge' || !name.endsWith('near')
      const bush = kind === 'shrub' && few
      ranged = () => {
        const cards = (geometry.index!.count - solid) / 6
        // On a map a crown is a few dozen cells of the shadow map wide: a fifth of its cards throw a shadow with the light coming through.
        const heart: number = geometry.userData.heart ?? 0
        const [from, part] = kind === 'hedge' ? [0, 0] : few || !headed.has(kind) ? [few && headed.has(kind) ? heart : 0, few ? (bush || share === 1 ? 1 : 0.42) : 0.6] : [heart, share < 1 ? Math.max(0.2, share * 0.4) : 0.6]
        geometry.setDrawRange(from, solid - from + Math.round(cards * part) * 6)
      }
      const trim = () => {
        const cards = (geometry.index!.count - solid) / 6
        // A shrub four or five pixels wide is its leaves: a handful of them hide all there is behind.
        const from = bush && shrubShare < 0.5 ? solid : 0
        geometry.setDrawRange(from, solid - from + Math.round(cards * (bush ? shrubShare : few ? (kind === 'hedge' ? Math.max(0.5, shrubShare) : plainShare) : share)) * 6)
      }
      untrimmed = trim
      trims.push(trim)
      // One made while the map is open takes the share that holds then.
      trim()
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
    if (material !== plain && material !== clumps) {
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
      const set: Set = {
        kind,
        of,
        matrices: new Float32Array(of.length * 16),
        tints: new Float32Array(of.length * 3),
        stands: new Float32Array(of.length * 4),
        make: () => (set.near ??= mesh(kind, `${kind} ${which} near`, near, of.length, kind === 'shrub' ? leafyShrub : leafy)),
      }
      of.forEach((p, i) => {
        placing(p, ground).toArray(set.matrices, i * 16)
        tint(p).toArray(set.tints, i * 3)
        set.stands.set(standing(p), i * 4)
      })
      if (far && of.some(measured)) set.far = mesh(kind, `${kind} ${which} far`, far, of.length, kind === 'shrub' ? leafyShrub : leafyPlain)
      sets.push(set)
      first ??= set
    }
    if (!dot || !first) continue
    const all = sets.filter((s) => s.kind === kind)
    const each = all.flatMap(({ of, matrices, tints }) =>
      of.map((p, i) => ({ p, across: extent(p).radius * 2, tall: extent(p).height, matrix: matrices.subarray(i * 16, i * 16 + 16), tint: kind === 'flowering' ? inFlower(p, new T.Color().fromArray(tints, i * 3)).toArray() : tints.subarray(i * 3, i * 3 + 3) })),
    )
    const m = (first.dot = mesh(kind, `${kind} dot`, dot, each.length, palms.has(kind) ? plain : clumps))
    // The view of the whole island shows them all and nothing moves in it, so they are set down once for it.
    let held: Which = 'none'
    masses.push((which, trunks = true) => {
      // Counted in corners as they are drawn, not as they are kept: like ones are kept once (weld.ts).
      m.geometry.setDrawRange(0, trunks ? Infinity : m.geometry.index!.count - trunkCorners)
      if (typeof which === 'function' || (which === 'all' && held !== 'all')) {
        let n = 0
        for (let k = 0; k < each.length; k++) {
          const { p, matrix, tint } = each[k]
          if (typeof which === 'function' && !which(p, each[k].across, each[k].tall)) continue
          m.instanceMatrix.array.set(matrix, n * 16)
          m.instanceColor!.array.set(tint, n * 3)
          n++
        }
        m.count = n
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
  /** How far the view may go beyond the one the plants were chosen for (`beyond`) and still be covered by them; and whether they were chosen for a view on its way. */
  let slack = 0,
    loose = false
  /** A choice under way (`Spread`): the pieces still to be done, what it is for, and what is to be noted when the last is done. */
  let job: { pieces: (() => void)[]; settle: () => void; centre: T.Vector3; frame: Frame; slack: number } | undefined
  /** Does pieces of the choice under way for as long as the frame has time, or without asking when the view is `near` the edge of what is drawn. True when any was done. */
  const work = ({ budget }: Spread, near: boolean) => {
    const from = performance.now()
    let done = false
    while (job) {
      const piece = job.pieces[0]
      if (near && performance.now() - from < pressed) {
        const began = performance.now()
        piece()
        budget.spend(performance.now() - began)
      } else if (!budget.take(piece)) break
      done = true
      job.pieces.shift()
      if (job.pieces.length) continue
      job.settle()
      job = undefined
    }
    return done
  }
  /** The tallest plant of the sheet, for how far a shadow can reach into a view. */
  let loftiest: number | undefined
  /** True once a frame has been asked for: the sheet is drawn for the one after it. */
  let asked = false
  /** Hands a mesh the plants it is to draw. With `depth`, the nearest go first: a crown behind another is then hidden before it is shaded. */
  /**
   * Gives a mesh the plants to `keep`, nearest first where their `depth` is told. Those that are not `seen` come last, and
   * only cast. Where told which `cast`, those come first, and the rest are only seen.
   */
  function fill(
    form: 'near' | 'far',
    set: Set,
    keep: (i: number) => boolean,
    { depth, seen, cast, within }: { depth?: (i: number) => number; seen?: (i: number) => boolean; cast?: (i: number) => boolean; within?: { x: number; z: number; reach: number } } = {},
  ) {
    if (form === 'far' && !set.far) return
    // Chosen in lists that are kept from one view to the next (`workOf`): on the way of a drag this is asked many times a second.
    const work = workOf(set)
    const { picks, other, rank, place, is } = work
    // Those to ask: every plant, or with `within` only those of the chunks of ground that reach it, in the order they are kept in.
    let asked = 0
    if (within && chunks.on && Number.isFinite(within.reach)) {
      const far = within.reach + chunk * 0.71
      let from = 0
      for (const cell of work.cells) {
        if (Math.hypot(cell.x - within.x, cell.z - within.z) > far) continue
        picks.set(cell.list, asked)
        asked += cell.list.length
        from++
      }
      if (from > 1) picks.subarray(0, asked).sort()
    } else {
      asked = set.of.length
      for (let i = 0; i < asked; i++) picks[i] = i
    }
    let n = 0
    for (let k = 0; k < asked; k++) if (keep(picks[k])) picks[n++] = picks[k]
    // The close form is modelled when a plant is first seen that close (`make`).
    if (form === 'near' && !set.near && !n) return
    const mesh = form === 'near' ? set.make() : set.far!
    // Those that are seen first, in their order, and after them those that only cast.
    let shown = n
    if (seen) {
      shown = 0
      let rest = 0
      for (let k = 0; k < n; k++) {
        const i = picks[k]
        if ((is[i] = seen(i) ? 1 : 0)) picks[shown++] = i
        else other[rest++] = i
      }
      picks.set(other.subarray(0, rest), shown)
    }
    // Where told which cast, those first, and the rest are only seen.
    let casting = -1
    if (cast) {
      casting = 0
      let rest = 0
      for (let k = 0; k < n; k++) {
        const i = picks[k]
        if (cast(i)) other[casting++] = i
        else place[rest++] = i
      }
      picks.set(other.subarray(0, casting), 0)
      picks.set(place.subarray(0, rest), casting)
    }
    if (depth && n < spots) {
      // The nearest first; of two as near as each other, the one that came first stays first. Each is one number, its
      // depth to the millimetre and then its place, and the numbers are put in order as numbers: asking a rule of every
      // pair took most of the time of a choice.
      const keys = work.keys
      for (let k = 0; k < n; k++) {
        const far = (rank[picks[k]] = depth(picks[k]))
        keys[k] = Math.round((far + 2e5) * 1000) * spots + k
      }
      keys.subarray(0, n).sort()
      other.set(picks.subarray(0, n))
      for (let k = 0; k < n; k++) picks[k] = other[keys[k] % spots]
      // Two within a millimetre of each other may stand the wrong way round: each is moved past the few before it that are
      // farther, so the order is exactly the one the rule gave, and the picture is the same to the last pixel.
      for (let k = 1; k < n; k++) {
        const i = picks[k]
        let j = k
        for (; j > 0 && rank[picks[j - 1]] > rank[i]; j--) picks[j] = picks[j - 1]
        picks[j] = i
      }
    } else if (depth) {
      for (let k = 0; k < n; k++) {
        const i = picks[k]
        rank[i] = depth(i)
        place[i] = k
      }
      picks.subarray(0, n).sort((a, b) => rank[a] - rank[b] || place[a] - place[b])
    }
    const stand = mesh.geometry.getAttribute('stand') as T.InstancedBufferAttribute
    const to = mesh.instanceMatrix.array as Float32Array,
      colours = mesh.instanceColor!.array as Float32Array,
      stands = stand.array as Float32Array
    // Number by number: a view of each plant's numbers, made to be copied from, was three things to throw away for every plant.
    const { matrices, tints } = set,
      stood = set.stands
    for (let k = 0; k < n; k++) {
      const i = picks[k]
      for (let c = 0, a = i * 16, b = k * 16; c < 16; c++) to[b + c] = matrices[a + c]
      for (let c = 0, a = i * 3, b = k * 3; c < 3; c++) colours[b + c] = tints[a + c]
      for (let c = 0, a = i * 4, b = k * 4; c < 4; c++) stands[b + c] = stood[a + c]
    }
    mesh.count = shown
    mesh.userData.casts = casting < 0 ? n : casting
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
      leaves: of((p) => (plainly(p) ? fineFrom(p) : shrubFrom), Float32Array),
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
    trimmed()
    const massed = new Set<Plant>()
    sets.forEach((set, k) => {
      if (set.dot) set.dot.castShadow = true
      if (set.kind === 'shrub') for (const m of [set.near, set.far]) if (m) m.castShadow = true
      fill('near', set, (i) => forms[k][i] === near)
      fill('far', set, (i) => forms[k][i] === far)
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
    detail(on: boolean, at: T.Vector3, radius: number, only: boolean | 'street' | Air = false, frame?: Frame, spread?: Spread) {
      // The first picture is not kept waiting for the leaves, and the next has them.
      const leaved = (on || asked) && leavesReady()
      asked = true
      if (typeof only === 'object') {
        job = undefined
        return aloft(on, at, Math.min(900, radius * 1.15 + 40), only) || leaved
      }
      aired = undefined
      // Detailed plants reach a little past the view, and no farther than a detailed plant can be told from a plain one.
      const wanted = on ? Math.min(900, radius * 1.15 + 40) : 0
      // What stands outside the view still throws its shade into it, so the drawn ground is wider than the view.
      const needed = only === true ? radius * 1.1 + 50 : Infinity
      const next = on ? 'near' : only === true && radius > farOff ? 'dot' : only === true && radius > shrubsOff ? 'trees' : 'far'
      const moved = last.distanceTo(at)
      // What is drawn reaches as far as the view needs, and not so much farther that most of it is out of sight.
      const reaches = needed === Infinity ? drawn === Infinity : needed + moved <= drawn
      const fits = reaches && (needed === Infinity || drawn < needed * 2.4 + 200)
      const turned = !!frame && !!held && turnedFrom(frame, held)
      // A view told by its frame is chosen for that frame, with room to pan before it is chosen again: from afar more room, for a pan
      // goes farther there, and as the whole island is three views long half of its trees are out of the picture all the same.
      const fitted = frame,
        whole = next === 'dot'
      const step = whole ? radius * 0.1 : fitted && !on ? Math.max(14, radius * 0.06) : 14
      const by = moved < (frame || only === 'street' ? step : wanted * 0.12) && Math.abs(radius - reach) < reach * (frame ? 0.05 : 0.15)
      const stays = next === state && fits && (!on && !fitted ? true : !turned && !fitted === !held && by)
      // The map says how its choices may be made (`Spread`). What is drawn is good for the view for as long as the view has not
      // left the ground it was chosen for (`beyond`): until then a new choice can be made a kind at a time, and none is missed.
      const mapped = !!spread && only === true && !!fitted
      const lofty = mapped ? (loftiest ??= Math.max(0, ...sets.map((set) => workOf(set).tallest))) : 0
      const far = mapped && !!held && state !== '' ? beyond(fitted!, held, moved, lofty) : Infinity
      const covered = reaches && far <= slack
      const onWay = mapped && spread!.pace === 'moving'
      // A choice broken off leaves some kinds chosen for a view that was left: the next is made whole, at once.
      let broken = false
      if (job) {
        // One under way is finished, as long as the view is still inside what is drawn and inside what is being chosen.
        if (covered && beyond(fitted!, job.frame, job.centre.distanceTo(at), lofty) <= job.slack) return work(spread!, far > slack * late) || leaved
        job = undefined
        broken = true
      } else if (onWay ? covered && fits && next === state && far <= slack * early && radius > reach * 0.6 : stays && !loose) return leaved
      // A phone packs its pixels closer than the eye tells apart: how many leaves tell goes mostly by the size they are seen at.
      const told = (frame?.sharp ?? Infinity) / packed.pixels ** 0.7
      share = leafShare(told)
      shrubShare = Math.min(1, Math.max(0.2, told / 24))
      // Beside detailed crowns the plain ones are those too small on the screen to tell, whatever the view: half their cards and the wide ones inside fill them.
      plainShare = only !== true ? 1 : on ? 0.5 : Math.min(1, Math.max(0.36, told / 13)) * (leavesNight.value < 0.45 ? 1 : 0.6)
      trimmed()
      // What is chosen now may be drawn in a later frame, when the view has gone on: where it was is kept.
      const centre = at.clone()
      // A view on its way is given the ground it will reach before the next choice is made, and the choice after it is begun early.
      const more = onWay ? radius * (state !== '' && radius > reach * 1.02 ? roomOut : room) : 0
      // How far out a view with no frame of its own has its plants drawn; one given room has it there as well, or a zoom out would be
      // told that what is drawn does not reach, with half its room still before it.
      const out = only === true ? needed * 1.35 + 60 + more * 1.3 : Infinity
      const settle = () => {
        state = next
        last.copy(centre)
        reach = radius
        drawn = out
        held = fitted
        loose = onWay
        slack = step + more
      }
      // An eye on the street has the whole island before it, most of it behind the first houses.
      const street = only === 'street'
      const spare = Math.max(24, step + 10 + (whole ? radius * 0.05 : 0)) + more
      const inFrame = (f: Frame, p: Plant) => framed(f, p.x - centre.x, p.z - centre.z, spare)
      const castsIn = (f: Frame, p: Plant, tall: number) => shades(f, p.x - centre.x, p.z - centre.z, tall, spare)
      /** Where no plant is detailed (a wider view, night, a slow machine), a tree too narrow on the screen for its plain form to tell is one mass. */
      const massed = (p: Plant, across: number) => !on && !!fitted && !street && p.kind !== 'shrub' && p.kind !== 'hedge' && across * (fitted.sharp ?? Infinity) < boulder
      const pieces: (() => void)[] = sets.map((set) => () => {
        const away = (i: number) => Math.hypot(set.of[i].x - centre.x, set.of[i].z - centre.z)
        // In a close view a plain plant is drawn where the frame reaches, and one whose shade falls into it from outside is there for its shadow alone.
        const seen = (i: number) => (fitted ? inFrame(fitted, set.of[i]) : out === Infinity || away(i) < out)
        // No plant beyond the reach of the view, or of the tallest shadow into it, is asked at all (`workOf`).
        const { tall, tallest, across, wide } = workOf(set)
        const within = { x: centre.x, z: centre.z, reach: fitted ? reachOf(fitted, tallest, spare) : out }
        const kept = (i: number) => seen(i) || (!!fitted && shades(fitted, set.of[i].x - centre.x, set.of[i].z - centre.z, tall[i], spare))
        const worth = (i: number) => {
          const sharp = street ? eyeful / Math.max(4, away(i)) : told
          return !measured(set.of[i]) || !set.far || wide[i] * sharp >= fineFrom(set.of[i])
        }
        const close = (i: number) => on && away(i) < wanted && worth(i) && (!frame || framed(frame, set.of[i].x - centre.x, set.of[i].z - centre.z))
        const turn = ((frame?.bearing ?? 0) * Math.PI) / 180
        // On the street the shadow map lies close about the eye.
        const about = street ? (i: number) => away(i) < shadeOff : undefined
        // The shade of a clump that small is under a pixel wide.
        if (set.dot) set.dot.castShadow = !street && set.kind !== 'areca'
        const depth = frame && ((i: number) => set.of[i].x * Math.sin(turn) - set.of[i].z * Math.cos(turn))
        fill('near', set, close, { depth, cast: about, within })
        fill('far', set, (i) => next !== 'dot' && !(next === 'trees' && set.kind === 'shrub') && measured(set.of[i]) && !massed(set.of[i], across[i]) && kept(i) && !close(i) && !(street && away(i) > massOff), { depth: fitted ? (i) => (seen(i) ? 0 : 1e6) + depth!(i) : undefined, seen, cast: about, within })
        if (set.kind === 'shrub') for (const m of [set.near, set.far]) if (m) m.castShadow = street || (frame?.sharp ?? Infinity) >= shrubShade
      })
      const massing = () => {
        for (const show of masses) show(whole ? (fitted || least ? (p, across, tall) => (!least || across >= least * radius) && (!fitted || inFrame(fitted, p) || castsIn(fitted, p, tall)) : 'all') : street ? (p) => Math.hypot(p.x - centre.x, p.z - centre.z) > Math.max(massOff, wanted) && Math.hypot(p.x - centre.x, p.z - centre.z) < lostOff : fitted ? (p, across, tall) => massed(p, across) && (inFrame(fitted, p) || castsIn(fitted, p, tall)) : 'none', !whole)
      }
      // The single masses of a wider view are set down before its trees are taken up, and taken up after a closer view's trees
      // are set down: in the frames between, a tree is drawn twice over and never left out.
      if (whole) pieces.unshift(massing)
      else pieces.push(massing)
      if (mapped && covered && !broken) {
        // What is drawn stands until the last of the new is, and until then it is judged by the view it was chosen for.
        job = { pieces, settle, centre, frame: fitted!, slack: step + more }
        work(spread!, far > slack * late)
        return true
      }
      for (const piece of pieces) piece()
      settle()
      return true
    },
    /** True while the view is owed a choice of plants: one is under way, or what is drawn was chosen for a view on its way. */
    get owing() {
      return loose || !!job
    },
    /**
     * Models the close form of one more kind of plant ahead of the view that first comes that close, for the map's idle
     * moments: made when first seen, a form is modelled in a frame of the zoom that shows it. True while more is left.
     */
    ahead() {
      sets.find((set) => !set.near)?.make()
      return sets.some((set) => !set.near)
    },
    /**
     * Sends every form to the card from the first frame, with or without a plant to draw. A scene
     * that counts what it holds on the card, and expects the count to stand still once its views
     * have all been seen, asks for this (the storm replay). The atlas does not: it keeps a form's
     * shader out of the first picture until there is something to draw with it.
     */
    steady() {
      steady = true
      for (const set of sets) for (const mesh of [set.make(), set.far, set.dot]) if (mesh) mesh.visible = true
    },
    dispose() {
      for (const set of sets)
        for (const mesh of [set.near, set.far, set.dot]) {
          mesh?.geometry.dispose()
          mesh?.dispose()
        }
      clumps.dispose()
      plain.dispose()
      for (const material of [leafy, leafyPlain, leafyShrub]) material.dispose()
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
          plants.push({ kind: 'shrub', x: px, z: pz, size: 0.8 + 0.7 * chance(park.id + i, k, 6), turn: chance(park.id + i, k, 7) * 6.283, tone: chance(park.id + i, k, 8), ruled: true })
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
        plants.push({ kind: 'shrub', x: px, z: pz, size: r, turn: chance(id, i, 6 + k) * 6.283, tone: chance(id, i, 8 + k), ruled: true })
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
        plants.push({ kind: 'hedge', x: mx, z: mz, size: long, tall: 0.9 + 0.5 * chance(id, 0, 23), turn: -Math.atan2(uz, ux), tone: chance(id, 0, 24), ruled: true })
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
  const finer = named ? species[named] : undefined
  // A tree the survey could only call broad-leaved, with a crown ten meters wide, is drawn with the open, spreading forms that nearly every
  // such tree on these streets has, on limbs that show. The round, closed ones are a garden tree's, and at that size a haystack.
  const wide = named === 'broadleaf' && radius > 4.8
  const kind = finer ? finer.kind : wide ? 'oak' : named && named in forms ? (named as Kind) : slim ? (height >= 12.5 ? 'royal' : 'sabal') : 'oak'
  const palm = palms.has(kind)
  const plant: Plant = { kind, x, z, size: palm ? height : Math.max(0.5, radius), turn: chance(i, 1) * Math.PI * 2, tone: chance(i, 2) }
  if (palm) plant.spread = Math.max(0.5, radius)
  else plant.tall = height
  if (base) plant.base = base
  if (green ?? finer?.green) plant.green = green ?? finer?.green
  if (finer) plant.species = named
  return plant
}
/**
 * A list of surveyed trees as plants, keyed by where each stands so that none changes when another
 * is added. A row may end with two numbers more: where the trunk stands from the crown's middle,
 * east and south, in tenths of a metre as the rest are.
 */
export function grove({ kinds, greens, trees }: Grove): Plant[] {
  const plants = trees.map((row) => {
    const [x, z, height, radius, base, kind, green, east = 0, south = 0] = row as readonly number[]
    const plant = crown(x / 10, z / 10, height / 10, radius / 10, Math.imul(x, 73856093) ^ Math.imul(z, 19349663), kinds[kind], base / 10, greens[green])
    if (east || south) plant.foot = [east / 10, south / 10]
    return plant
  })
  grownTogether(plants.filter((p) => p.kind === 'shrub'))
  return plants
}
/**
 * Plants kept out of the water of the pools and off the parked cars. The lidar gives a crown by its middle and a hedge as a row of circles, so a
 * palm that leans over a pool had its trunk in the water, and a bush read beside a drive grew through the car that stands there today. A trunk is
 * set at the water's edge and leans over from there. A bush whose own middle is in the water or on a car is none, and one that only reaches there
 * is clipped. `pools` are outlines and `cars` five numbers each (where, which way, what sort and paint), both in tenths of a meter.
 */
export function clearOf(plants: Plant[], pools: readonly (readonly number[])[], cars: readonly number[]): Plant[] {
  const cells = new Map<string, { pools: (readonly number[])[]; cars: number[] }>()
  const cell = (i: number, j: number) => cells.get(i + ':' + j) ?? cells.set(i + ':' + j, { pools: [], cars: [] }).get(i + ':' + j)!
  for (const r of pools) {
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (let i = 0; i < r.length; i += 2) [x0, z0, x1, z1] = [Math.min(x0, r[i]), Math.min(z0, r[i + 1]), Math.max(x1, r[i]), Math.max(z1, r[i + 1])]
    for (let i = Math.floor((x0 - 20) / 100); i <= Math.floor((x1 + 20) / 100); i++) for (let j = Math.floor((z0 - 20) / 100); j <= Math.floor((z1 + 20) / 100); j++) cell(i, j).pools.push(r)
  }
  for (let k = 0; k + 4 < cars.length; k += 5) for (let i = Math.floor((cars[k] - 45) / 100); i <= Math.floor((cars[k] + 45) / 100); i++) for (let j = Math.floor((cars[k + 1] - 45) / 100); j <= Math.floor((cars[k + 1] + 45) / 100); j++) cell(i, j).cars.push(k)
  return plants.flatMap((p) => {
    if (p.ground !== undefined || p.kind === 'hedge') return [p]
    const near = cells.get(Math.floor(p.x / 10) + ':' + Math.floor(p.z / 10))
    if (!near) return [p]
    const low = p.kind === 'shrub'
    // How far the plant may reach, for one that stands clear.
    let room = Infinity
    for (const r of near.pools) {
      const [x, z] = [(p.x + (p.foot?.[0] ?? 0)) * 10, (p.z + (p.foot?.[1] ?? 0)) * 10]
      let [odd, best, ex, ez] = [false, Infinity, 0, 0]
      for (let a = 0, b = r.length - 2; a < r.length; b = a, a += 2) {
        const [ax, az, dx, dz] = [r[a], r[a + 1], r[b] - r[a], r[b + 1] - r[a + 1]]
        if (az > z !== r[b + 1] > z && x < (dx * (z - az)) / dz + ax) odd = !odd
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
        const far = Math.hypot(ax + dx * t - x, az + dz * t - z)
        if (far < best) [best, ex, ez] = [far, ax + dx * t - x, az + dz * t - z]
      }
      if (low) {
        if (odd) return []
        room = Math.min(room, best / 10 + 0.25)
      } else if (odd) p = { ...p, foot: [(p.foot?.[0] ?? 0) + (ex * (1 + 5 / (best || 1))) / 10, (p.foot?.[1] ?? 0) + (ez * (1 + 5 / (best || 1))) / 10] }
    }
    if (low)
      for (const k of near.cars) {
        const [c, s] = [Math.cos(((cars[k + 2] - 90) * Math.PI) / 180), Math.sin(((cars[k + 2] - 90) * Math.PI) / 180)]
        const [east, south] = [p.x - cars[k] / 10, p.z - cars[k + 1] / 10]
        const [along, aside] = [Math.max(0, Math.abs(east * c + south * s) - 2.45), Math.max(0, Math.abs(south * c - east * s) - 0.95)]
        const off = Math.hypot(along, aside)
        if (off < 0.25) return []
        room = Math.min(room, off)
      }
    return [low && room < p.size ? { ...p, size: Math.max(0.4, room) } : p]
  })
}
/**
 * Shrubs that touch are one bed. The survey cuts such a bed into plants and gives each the circle of as much ground as its own piece,
 * and circles side by side leave a fifth of the ground bare between them: a bed would be drawn as a scatter of balls on a lawn. So
 * one that stands against two others or more reaches out until its leaves meet theirs.
 */
function grownTogether(shrubs: Plant[]) {
  const cells = new Map<string, Plant[]>(),
    cell = (p: Plant, i = 0, j = 0) => Math.floor(p.x / 6) + i + ':' + (Math.floor(p.z / 6) + j)
  for (const p of shrubs) cells.set(cell(p), [...(cells.get(cell(p)) ?? []), p])
  const met = shrubs.filter((p) => {
    let count = 0
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of cells.get(cell(p, i, j)) ?? []) if (q !== p && Math.hypot(q.x - p.x, q.z - p.z) < (q.size + p.size) * 1.12 + 0.3) count++
    return count > 1
  })
  for (const p of met) p.size *= 1.2
}
