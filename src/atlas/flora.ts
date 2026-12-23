// The island's greenery: live oaks, sabal and royal palms, shrubs and clipped hedges. Each kind is
// modelled once and drawn many times over (one instanced mesh a kind), turned, scaled and tinted
// plant by plant so that no two neighbours match.
//
// None of it is a record. Around the Village the crowns stand where the 2025 lidar found them, at
// the height and spread it measured; what kind of tree each one is, the lidar does not say, and
// it is chosen here from its shape. Everywhere else the planting is scene dressing: trees along
// the mapped streets, in the mapped parks and beside the mapped buildings, placed by rule.
import * as T from 'three'
import type { Grove } from '../content/scene'

export type Kind = 'oak' | 'sabal' | 'royal' | 'shrub' | 'hedge'
export type Plant = {
  kind: Kind
  /** Scene metres east and south. */
  x: number
  z: number
  /** Oaks and shrubs: the radius of the crown. Palms: the height. Hedges: the length. All in metres. */
  size: number
  /** Oaks: the height, where it is known. Hedges: the height. */
  tall?: number
  /** Radians about the vertical. */
  turn: number
  /** 0 to 1: where in its kind's range of greens this plant falls. */
  tone: number
  /** An oak whose height was surveyed for this very tree: it is drawn at that height, however slender that makes it. */
  exact?: boolean
}

/** A number from 0 to 1 that depends only on its arguments. */
export function chance(a: number, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

type V = [number, number, number]
/** Gathers triangles with a normal and a colour at each corner. */
class Form {
  positions: number[] = []
  normals: number[] = []
  colours: number[] = []
  /** Where each corner reads the leaf sheet (leafBytes). Anything that is not a card of leaves reads its solid corner. */
  uvs: number[] = []
  /** How many corners come before the first card of leaves: the trunk, limbs and hearts, which alone cast the shadow. */
  solid?: number
  private put(p: V, n: V, c: T.Color, u = 0.75, v = 0.75) {
    this.positions.push(...p)
    this.normals.push(...n)
    this.colours.push(c.r, c.g, c.b)
    this.uvs.push(u, v)
  }
  /**
   * A card of leaves: one flat square lying on a crown's surface at `c`, facing along `n`, that
   * shows one of the three clusters of the leaf sheet. Its corners are lit as part of the whole
   * crown, not each its own way: the normal at a corner points from the crown's middle `heart`
   * out through it, so a crown shades as one rounded mass with leaves at its edge.
   */
  card(c: V, n: V, size: number, spin: number, cluster: number, low: T.Color, high: T.Color, heart: V, girth: V) {
    if (this.solid === undefined) this.solid = this.positions.length / 3
    const flat = Math.hypot(n[0], n[2])
    const e1: V = flat > 0.05 ? [-n[2] / flat, 0, n[0] / flat] : [1, 0, 0]
    const e2: V = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]]
    const cos = Math.cos(spin) * size,
      sin = Math.sin(spin) * size
    // The cluster's square of the sheet, a texel in from its edges so its neighbours do not bleed in.
    const u0 = (cluster % 2) * 0.5 + 0.012,
      v0 = Math.floor(cluster / 2) * 0.5 + 0.012,
      span = 0.476
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => {
      const x = a * cos - b * sin,
        y = a * sin + b * cos
      const at: V = [c[0] + e1[0] * x + e2[0] * y, c[1] + e1[1] * x + e2[1] * y, c[2] + e1[2] * x + e2[2] * y]
      const out = normal((at[0] - heart[0]) / girth[0], (at[1] - heart[1]) / girth[1] + 0.25, (at[2] - heart[2]) / girth[2])
      return { at, out, u: u0 + (a * 0.5 + 0.5) * span, v: v0 + (b * 0.5 + 0.5) * span }
    })
    const lowest = Math.min(...corners.map((k) => k.at[1])),
      highest = Math.max(...corners.map((k) => k.at[1]))
    const tone = new T.Color()
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const q = corners[k]
      this.put(q.at, q.out, tone.copy(low).lerp(high, highest > lowest ? (q.at[1] - lowest) / (highest - lowest) : 1), q.u, q.v)
    }
  }
  /**
   * A rounded mass of leaves: a ball pulled out of shape, lit from above and dark underneath.
   * `detail` 0 is 20 triangles, 1 is 80.
   */
  blob(at: V, radii: V, detail: number, dark: T.Color, light: T.Color, seed: number, rough = 0.2) {
    const ball = new T.IcosahedronGeometry(1, detail).getAttribute('position')
    const colour = new T.Color()
    for (let i = 0; i < ball.count; i++) {
      const u: V = [ball.getX(i), ball.getY(i), ball.getZ(i)]
      // Corners shared by several triangles must move together, so the roughness is keyed to the corner's place.
      const bump = 1 + rough * (chance(Math.round(u[0] * 97) + seed * 7919, Math.round(u[1] * 97), Math.round(u[2] * 97)) * 2 - 1)
      // The underside of a crown is flatter than its top.
      const y = u[1] < 0 ? u[1] * 0.62 : u[1]
      this.put(
        [at[0] + u[0] * radii[0] * bump, at[1] + y * radii[1] * bump, at[2] + u[2] * radii[2] * bump],
        normal(u[0] / radii[0], u[1] / radii[1], u[2] / radii[2]),
        colour.copy(dark).lerp(light, T.MathUtils.smoothstep(u[1], -0.55, 0.85)),
      )
    }
  }
  /** A round stem through a run of points, as wide at each as `radii` says. */
  stem(points: V[], radii: number[], sides: number, colours: T.Color[]) {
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
        this.put(a, na, low)
        this.put(c, nc, high)
        this.put(b, nb, low)
        this.put(b, nb, low)
        this.put(c, nc, high)
        this.put(d, nd, high)
      }
  }
  /**
   * A palm frond: a blade along a curved rib, folded down the middle. `rib` runs from the crown
   * to the tip, and `widths` gives the blade's half-width at each point of it.
   */
  frond(rib: V[], widths: number[], dark: T.Color, light: T.Color, fold = 0.35) {
    const colour = new T.Color()
    for (let i = 0; i + 1 < rib.length; i++) {
      const a = rib[i],
        b = rib[i + 1]
      const along: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
      // Across the blade: level, and square to the rib.
      const side = normal(along[2], 0, -along[0])
      const up = normal(along[1] * side[2] - along[2] * side[1], along[2] * side[0] - along[0] * side[2], along[0] * side[1] - along[1] * side[0])
      for (const way of [-1, 1]) {
        const edge = (p: V, w: number): V => [p[0] + side[0] * w * way, p[1] - Math.abs(w) * fold, p[2] + side[2] * w * way]
        const a2 = edge(a, widths[i]),
          b2 = edge(b, widths[i + 1])
        // Each half of the blade leans away from the fold.
        const n = normal(up[0] + side[0] * way * fold, up[1], up[2] + side[2] * way * fold)
        const shade = (t: number) => colour.copy(dark).lerp(light, t).clone()
        const near = shade(i / (rib.length - 1)),
          far = shade((i + 1) / (rib.length - 1))
        // Wound so that the upper face of each half is its front.
        const corners: [V, T.Color][] = way > 0 ? [[a, near], [b, far], [a2, near], [a2, near], [b, far], [b2, far]] : [[a, near], [a2, near], [b, far], [a2, near], [b2, far], [b, far]]
        for (const [p, c] of corners) this.put(p, n, c)
      }
    }
  }
  /** A clipped hedge, one metre each way, standing on the ground: square sides, eased top edges. */
  hedge(dark: T.Color, light: T.Color) {
    const ease = 0.16
    const section: [number, number][] = [
      [-0.5, 0],
      [-0.5, 1 - ease],
      [-0.5 + ease, 1],
      [0.5 - ease, 1],
      [0.5, 1 - ease],
      [0.5, 0],
    ]
    const tone = (y: number) => new T.Color().copy(dark).lerp(light, y)
    for (let i = 0; i + 1 < section.length; i++) {
      const [z0, y0] = section[i],
        [z1, y1] = section[i + 1]
      // The section runs up the near side, over the top and down the far side, so its outside is on the right.
      const n = normal(0, z1 - z0, -(y1 - y0))
      const quad: V[] = [
        [-0.5, y0, z0],
        [0.5, y0, z0],
        [-0.5, y1, z1],
        [0.5, y1, z1],
      ]
      for (const k of [0, 2, 1, 1, 2, 3]) this.put(quad[k], n, tone(quad[k][1]))
    }
    for (const x of [-0.5, 0.5]) {
      const n: V = [Math.sign(x), 0, 0]
      for (let i = 1; i + 1 < section.length; i++) {
        const fan = [section[0], section[i], section[i + 1]]
        for (const [z, y] of x > 0 ? fan : fan.reverse()) this.put([x, y, z], n, tone(y))
      }
    }
  }
  /** Puts the cards in an order in which any number of the first ones lie evenly about the crown. */
  private shuffle() {
    const from = this.solid!,
      n = (this.positions.length / 3 - from) / 6
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => ((a * 0.618034) % 1) - ((b * 0.618034) % 1))
    for (const [list, per] of [[this.positions, 3], [this.normals, 3], [this.colours, 3], [this.uvs, 2]] as [number[], number][]) {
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
    if (this.solid !== undefined) g.userData.solid = this.solid
    return g
  }
  get triangles() {
    return this.positions.length / 9
  }
}
function normal(x: number, y: number, z: number): V {
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}

const bark = { oak: '#685846', sabal: '#8a7a63', royal: '#b9b4a6' }
const leaf = {
  // An oak's heart, dark so no sky shows through its crown.
  oak: ['#27392a', '#3a5233'],
  sabal: ['#3f6238', '#86a45c'],
  royal: ['#35633a', '#7fae5e'],
  shrub: ['#3f6636', '#7ea258'],
  hedge: ['#34582f', '#6c9650'],
}
/**
 * The leaves of a live oak, from the shaded underside to the top of the crown. These are the tones
 * of the surveyed street trees of the Village (street/props.ts), so a tree planted by rule or
 * raised from a lidar crown beside one of them is the same kind of tree, drawn the same way.
 */
export const oakLeaves = ['#334830', '#3d5932', '#4c6935', '#607b3c', '#6f8b43', '#80954b']
const hex = (h: string) => new T.Color(h)

/**
 * A live oak, drawn for a crown one metre in radius: a short thick trunk, limbs reaching out, and
 * a broad low crown of leaf clusters. Near the eye each cluster is a dark heart under a shell of
 * leaf cards, lighter toward the sky, each card a spray of leaves cut out of the leaf sheet. From
 * afar the leaves are too small to see, and each cluster is one mass shaded through the same tones.
 *
 * The trunk, limbs and hearts come first in the model and the cards after them: the shadow is cast
 * by the first part alone, which is a third of the triangles and the same shape on the ground.
 */
export function oak(near: boolean) {
  const form = new Form()
  const [dark, light] = leaf.oak.map(hex)
  const tones = oakLeaves.map(hex)
  const wood = hex(bark.oak)
  const lobes = near ? 7 : 3
  const cards = 9
  const trunk = 0.46
  // The middle of the whole crown, and its half-widths: what a card's corners are lit by.
  const heart: V = [0, 0.82, 0],
    girth: V = [1, 0.72, 1]
  form.stem(
    [
      [0, 0, 0],
      [0.01, trunk * 0.55, 0],
      [0.02, trunk, 0.01],
    ],
    near ? [0.105, 0.075, 0.07] : [0.09, 0.07, 0.065],
    near ? 6 : 3,
    [wood.clone().multiplyScalar(0.86), wood, wood],
  )
  // The clusters of the crown: one over the trunk, the rest in a ring about it at uneven heights.
  const clusters = Array.from({ length: lobes }, (_, i) => {
    const middle = i === 0
    const angle = (i / Math.max(1, lobes - 1)) * Math.PI * 2 + 0.4
    const out = middle ? 0 : 0.5 + 0.12 * chance(i, 11)
    const at: V = [Math.cos(angle) * out, middle ? 1.02 : 0.74 + 0.2 * chance(i, 12), Math.sin(angle) * out]
    const r = middle ? 0.66 : 0.46 + 0.1 * chance(i, 13)
    return { middle, at, r, radii: [r, r * (middle ? 0.58 : 0.62), r] as V }
  })
  for (const [i, { middle, at, r, radii }] of clusters.entries()) {
    if (!near) {
      // One mass, from the shade under the crown to the lit leaves on top of it.
      form.blob(at, radii, 0, tones[0], tones[4], i + 1, 0.12)
      continue
    }
    // The heart, well inside the shell: no sky shows through the crown, and it casts the shadow.
    form.blob(at, [radii[0] * 0.86, radii[1] * 0.86, radii[2] * 0.86], 0, dark, tones[2], i + 1, 0.1)
    // A limb from the head of the trunk into each outer cluster.
    if (!middle)
      form.stem(
        [
          [0.02, trunk * 0.92, 0.01],
          [at[0] * 0.55, trunk + (at[1] - trunk) * 0.5, at[2] * 0.55],
          [at[0] * 0.9, at[1] - r * 0.2, at[2] * 0.9],
        ],
        [0.05, 0.036, 0.02],
        3,
        [wood],
      )
  }
  if (near)
    for (const [i, { at, r, radii }] of clusters.entries()) {
      // One shell of cards close over the heart: the heart fills the crown, and the cards break its outline into leaves.
      for (let k = 0; k < cards; k++) {
        const top = k === 0
        // One on top, the rest in a ring that winds down the cluster's side.
        const ny = top ? 0.97 : 0.66 + ((k - 1) / (cards - 2)) * -0.9 + 0.16 * (chance(i, k, 21) - 0.5),
          az = (k / cards) * Math.PI * 2 * 1.618 + chance(i, k, 22) * 0.6 + i,
          flat = Math.sqrt(Math.max(0, 1 - ny * ny))
        const n: V = [flat * Math.cos(az), ny, flat * Math.sin(az)]
        const reach = 0.9 + chance(i, k, 23) * 0.14
        const c: V = [at[0] + n[0] * radii[0] * reach, at[1] + n[1] * radii[1] * (ny < 0 ? 0.62 : 1) * reach, at[2] + n[2] * radii[2] * reach]
        const size = r * (0.6 + 0.16 * chance(i, k, 24))
        // Where the card sits in the whole crown decides its greens: the shade under it, the lit leaves over it.
        const height = T.MathUtils.clamp((c[1] - 0.45) / 0.9, 0, 1)
        const step = Math.min(4, Math.floor(height * 3.2 + chance(i, k, 25) * 1.6))
        form.card(c, n, size, chance(i, k, 26) * Math.PI * 2, Math.floor(chance(i, k, 27) * 3), tones[step], tones[step + 1], heart, girth)
      }
    }
  return form
}

/** The curve of a palm trunk drawn for a height of one metre: `lean` is how far the head stands off the foot. */
function trunkLine(top: number, lean: number, steps: number): V[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    // Leaning from the foot and straightening toward the light.
    return [lean * (1 - (1 - t) * (1 - t)), top * t, lean * 0.3 * Math.sin(t * Math.PI)] as V
  })
}
/** The rib of a frond leaving `from` at an angle above the level and arching over as it goes. */
function rib(from: V, around: number, rise: number, length: number, droop: number, steps: number): V[] {
  const points: V[] = [from]
  let pitch = rise
  let [x, y, z] = from
  for (let i = 0; i < steps; i++) {
    const step = length / steps
    x += Math.cos(around) * Math.cos(pitch) * step
    z += Math.sin(around) * Math.cos(pitch) * step
    y += Math.sin(pitch) * step
    points.push([x, y, z])
    pitch -= droop / steps
  }
  return points
}

/**
 * A sabal (cabbage) palm, drawn one metre tall: a slender trunk that leans a little and a round
 * head of stiff fan leaves, the lowest hanging.
 */
export function sabal(near: boolean) {
  const form = new Form()
  const [dark, light] = leaf.sabal.map(hex)
  const wood = hex(bark.sabal)
  const top = 0.8
  const line = trunkLine(top, 0.06, near ? 4 : 1)
  form.stem(line, line.map((_, i) => 0.024 - 0.006 * (i / (line.length - 1))), near ? 6 : 3, [wood.clone().multiplyScalar(0.84), wood, wood.clone().lerp(dark, 0.35)])
  const head = line[line.length - 1]
  const fronds = near ? 17 : 6
  for (let i = 0; i < fronds; i++) {
    const around = i * 2.399963 + 0.3
    // From upright at the heart of the crown to hanging at its skirt.
    const rise = near ? 1.25 - (i / (fronds - 1)) * 2.0 : 0.5 - (i % 3) * 0.55
    const length = 0.19 + 0.05 * chance(i, 21)
    const r = rib(head, around, rise, length, 0.9, near ? 3 : 1)
    form.frond(r, near ? [0.012, 0.062, 0.078, 0.004] : [0.03, 0.085], dark.clone().multiplyScalar(0.82 + 0.3 * chance(i, 22)), light, 0.3)
  }
  if (near) form.blob([head[0], head[1] - 0.02, head[2]], [0.045, 0.05, 0.045], 0, wood.clone().lerp(dark, 0.5), dark, 3, 0.1)
  return form
}

/**
 * A royal palm, drawn one metre tall: a smooth pale column, a green crownshaft above it, and a
 * few long feathered fronds that arch out and hang at the tips.
 */
export function royal(near: boolean) {
  const form = new Form()
  const [dark, light] = leaf.royal.map(hex)
  const wood = hex(bark.royal)
  const shaft = hex('#6f9a55')
  const column: V[] = near
    ? [
        [0, 0, 0],
        [0, 0.05, 0],
        [0, 0.38, 0],
        [0, 0.74, 0],
        [0, 0.8, 0],
        [0, 0.9, 0],
      ]
    : [
        [0, 0, 0],
        [0, 0.78, 0],
        [0, 0.9, 0],
      ]
  form.stem(
    column,
    near ? [0.026, 0.02, 0.021, 0.016, 0.0165, 0.009] : [0.022, 0.016, 0.009],
    near ? 6 : 3,
    near ? [wood.clone().multiplyScalar(0.85), wood, wood, wood, shaft, shaft.clone().multiplyScalar(1.08)] : [wood, shaft, shaft],
  )
  const head: V = [0, 0.9, 0]
  const fronds = near ? 12 : 6
  for (let i = 0; i < fronds; i++) {
    const around = i * 2.399963
    const rise = near ? 1.15 - (i / (fronds - 1)) * 1.25 : 0.55 - (i % 2) * 0.5
    const length = 0.25 + 0.05 * chance(i, 31)
    const r = rib(head, around, rise, length, 1.55, near ? 5 : 2)
    form.frond(r, near ? [0.01, 0.045, 0.052, 0.046, 0.03, 0.003] : [0.02, 0.05, 0.006], dark.clone().multiplyScalar(0.84 + 0.28 * chance(i, 32)), light, 0.5)
  }
  return form
}

/** A shrub drawn for a radius of one metre: a low mound made of three. */
export function shrub() {
  const form = new Form()
  const [dark, light] = leaf.shrub.map(hex)
  form.blob([0, 0.52, 0], [0.78, 0.62, 0.78], 0, dark, light, 41, 0.18)
  form.blob([0.5, 0.36, 0.22], [0.52, 0.42, 0.5], 0, dark, light, 42, 0.18)
  form.blob([-0.42, 0.34, -0.3], [0.5, 0.4, 0.52], 0, dark, light, 43, 0.18)
  return form
}
export function hedge() {
  const form = new Form()
  const [dark, light] = leaf.hedge.map(hex)
  form.hedge(dark, light)
  return form
}

/**
 * A tree in the view of the whole island, where a crown is a few pixels across: one rounded mass
 * of the oak's own greens, twenty triangles, with no trunk under it. `at` and `radii` are in the
 * same frame as the plant's other forms.
 */
function dot(at: V, radii: V, low: string, high: string, seed: number) {
  const form = new Form()
  form.blob(at, radii, 0, hex(low), hex(high), seed, 0.1)
  return form
}
/** The plants as they are modelled: near the eye, across a close view, and from over the whole island. */
export const forms = {
  oak: { near: () => oak(true), far: () => oak(false), dot: () => dot([0, 0.92, 0], [0.98, 0.7, 0.98], oakLeaves[0], oakLeaves[4], 1) },
  sabal: { near: () => sabal(true), far: () => sabal(false), dot: () => dot([0.06, 0.82, 0], [0.17, 0.16, 0.17], leaf.sabal[0], leaf.sabal[1], 2) },
  royal: { near: () => royal(true), far: () => royal(false), dot: () => dot([0, 0.9, 0], [0.2, 0.1, 0.2], leaf.royal[0], leaf.royal[1], 3) },
  shrub: { near: shrub, far: undefined, dot: undefined },
  hedge: { near: hedge, far: undefined, dot: undefined },
} satisfies Record<Kind, { near: () => Form; far?: () => Form; dot?: () => Form }>
/** How wide a plant's crown is, in metres. A palm is sized by its height, and its head is about two fifths of that. */
const breadth = (p: Plant) => (p.kind === 'sabal' || p.kind === 'royal' ? p.size * 0.42 : p.size * 2)
/** The width of view, in metres to either side, past which a tree is one mass (`dot`). */
export const farOff = 700
/** From the street: past this many metres a tree is one mass too, and past the second it stands behind too much to be seen. */
export const [massOff, lostOff] = [380, 1500]
/** The ground a view of the map shows: half its width and half its depth in metres, the bearing it is seen along, and its tilt, in degrees; and how many pixels a metre takes. */
export type Frame = { across: number; deep: number; bearing: number; tilt: number; sharp?: number }
/** The share of a crown's cards of leaves worth drawing at so many pixels to the metre: where a crown is forty pixels wide, half of them cover it. */
export const leafShare = (sharp = Infinity) => Math.min(1, Math.max(0.45, sharp / 9))
/** Whether the crown of a tree at a step (dx, dz) from the middle of a view can be seen in it, with `spare` metres to pan before that is asked again. */
export function framed({ across, deep, bearing, tilt }: Frame, dx: number, dz: number, spare = 24) {
  const turn = (bearing * Math.PI) / 180
  const side = dx * Math.cos(turn) + dz * Math.sin(turn),
    away = dx * Math.sin(turn) - dz * Math.cos(turn)
  // The crown of a tall tree that stands below the frame is still in it, the more so the lower the view.
  const lean = Math.min(120, 24 * Math.tan((Math.min(85, tilt) * Math.PI) / 180))
  return Math.abs(side) < across * 1.05 + spare && away < deep * 1.05 + spare && away > -deep * 1.05 - spare - lean
}

/** How a plant is turned, sized and placed: the matrix that carries its model to its place. */
export function placing(p: Plant, ground = 0.5) {
  const m = new T.Matrix4()
  const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), p.turn)
  const at = new T.Vector3(p.x, ground, p.z)
  if (p.kind === 'oak') {
    // The modelled oak stands 1.62 high for a crown of 1. A measured height stretches or squats it, within reason.
    const high = p.tall ? T.MathUtils.clamp(p.tall / (1.62 * p.size), p.exact ? 0.4 : 0.6, p.exact ? 3.2 : 1.9) : 1
    m.compose(at, turn, new T.Vector3(p.size, p.size * high, p.size))
    // Each oak leans its own way, by two to seven degrees: the crown is carried off the foot of the
    // trunk, and its width and height stay as measured. Worked into the matrix, so it costs nothing to draw.
    const a = Math.round(p.x * 10),
      b = Math.round(p.z * 10)
    const lean = (0.03 + 0.09 * chance(a, b, 31)) * p.size * high,
      toward = chance(a, b, 32) * Math.PI * 2
    m.elements[4] += Math.cos(toward) * lean
    m.elements[6] += Math.sin(toward) * lean
    return m
  }
  if (p.kind === 'hedge') return m.compose(at, turn, new T.Vector3(p.size, p.tall ?? 1.1, 0.9))
  if (p.kind === 'shrub') return m.compose(at, turn, new T.Vector3(p.size, p.size * (0.8 + 0.5 * p.tone), p.size))
  // A palm's head keeps its size: only so much of a taller palm is trunk.
  const spread = Math.pow(p.size / 11, 0.35) * 11
  return m.compose(at, turn, new T.Vector3(spread, p.size, spread))
}
/** The tint laid over a plant's own colours: a little yellower or bluer, lighter or darker. */
export function tint(p: Plant) {
  const t = p.tone
  const warm = chance(Math.round(p.x * 10), Math.round(p.z * 10), 5)
  // An oak keeps close to its own leaf tones, which are the street trees' tones: half the swing of the rest.
  const k = p.kind === 'oak' ? 0.5 : 1
  return new T.Color(1 + k * (-0.16 + 0.24 * t + 0.06 * warm), 1 + k * (-0.12 + 0.2 * t), 1 + k * (-0.2 + 0.22 * (1 - warm) * t))
}

const sheet = 512
/**
 * The leaf sheet, as bytes: three boughs of leaves and a fourth square that is solid, for trunks
 * and anything else that is not leaves. A bough is a handful of sprays, each filled with small
 * leaves that overlap, with the shade between them where the spray is thick and clear air between
 * the sprays. Seen close, a card shows leaves about the length of a hand; from the map's height
 * the leaves run together and the card shows the sprays, with no speckle. The colour is a tone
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
    if (cluster === 3) {
      for (let j = 0; j < half; j++) data.fill(255, ((oy + j) * sheet + ox) * 4, ((oy + j) * sheet + ox + half) * 4)
      continue
    }
    // The sprays: where the bough is, how thick, and how light each spray is.
    const mass = new Float32Array(half * half),
      shade = new Float32Array(half * half).fill(0.86)
    for (let k = 0; k < 22; k++) {
      const out = 0.33 * Math.sqrt(chance(cluster, k, 61)),
        turn = chance(cluster, k, 62) * Math.PI * 2,
        light = 0.78 + 0.22 * chance(cluster, k, 66)
      oval(0.5 + out * Math.cos(turn), 0.5 + out * Math.sin(turn), 0.125 + 0.05 * chance(cluster, k, 64), 0.07 + 0.035 * chance(cluster, k, 65), chance(cluster, k, 63) * Math.PI, 0.45, (at, inside) => {
        if (inside <= mass[at]) return
        mass[at] = inside
        shade[at] = light
      })
    }
    // The leaves: small ovals that stand only where a spray is, and reach a little past its edge.
    const cover = new Float32Array(half * half),
      tone = new Float32Array(half * half)
    for (let k = 0; k < 1700; k++) {
      const out = 0.47 * Math.sqrt(chance(cluster, k, 71)),
        turn = chance(cluster, k, 72) * Math.PI * 2
      const x = 0.5 + out * Math.cos(turn),
        y = 0.5 + out * Math.sin(turn)
      const seat = Math.min(half - 1, Math.floor(y * half)) * half + Math.min(half - 1, Math.floor(x * half))
      if (mass[seat] < 0.2) continue
      const light = shade[seat] * (0.8 + 0.2 * chance(cluster, k, 76))
      oval(x, y, 0.024 + 0.012 * chance(cluster, k, 74), 0.0105 + 0.005 * chance(cluster, k, 75), chance(cluster, k, 73) * Math.PI, 0.3, (at, inside, across) => {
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
        tone[at] = tone[at] * cover[at] + shade[at] * 0.7 * (1 - cover[at])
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

// One leaf sheet serves every set of greenery on the page. It is drawn when a crown of leaves is
// first wanted, or ahead of that while the page is idle (leavesReady), and not in front of the
// first picture, which shows no tree close enough to have leaves. It is let go of on the card
// when the last set that used it is.
let sheetMap: T.DataTexture | undefined
let sheetDrawn = false
let sheetUsers = 0
function leafSheet() {
  if (!sheetMap) {
    sheetMap = new T.DataTexture(new Uint8Array(sheet * sheet * 4), sheet, sheet, T.RGBAFormat, T.UnsignedByteType)
    sheetMap.magFilter = T.LinearFilter
    sheetMap.minFilter = T.LinearMipmapLinearFilter
    sheetMap.generateMipmaps = true
  }
  sheetUsers++
  return sheetMap
}
/** Draws the leaf sheet if it has not been drawn. True when this call drew it. */
export function leavesReady() {
  if (sheetDrawn || !sheetMap) return false
  ;(sheetMap.image.data as Uint8Array).set(leafBytes().data)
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

// A crown near the eye is given an outline of its own and stirs in the air, in the vertex shader:
// two and three lobes about the trunk, turned by where the tree stands, so that neighbours drawn
// from one model differ. The outline swells and narrows about the crown's own radius, which stays
// the mean. Only the detailed crowns pay for it: from afar the outline cannot be told, and the
// plain form is drawn by the plain shader. The lean is in each tree's matrix (placing).
const sway = /* glsl */ `
  #ifdef USE_INSTANCING
  {
    // Two numbers from where the tree stands, without a sine.
    vec3 seat = fract(instanceMatrix[3].xzx * vec3(0.1031, 0.1030, 0.0973));
    seat += dot(seat, seat.yzx + 33.33);
    vec2 own = fract((seat.xx + seat.yz) * seat.zy);
    float crown = smoothstep(0.32, 0.8, transformed.y);
    vec2 axis = normalize(own - 0.5 + 0.001);
    float reach = length(transformed.xz) + 0.0001;
    float c = dot(transformed.xz, axis) / reach;
    float s = (transformed.x * axis.y - transformed.z * axis.x) / reach;
    transformed.xz *= 1.0 + crown * (0.1 * (2.0 * c * c - 1.0) + 0.07 * (3.0 * s - 4.0 * s * s * s));
    float air = leafWind * crown;
    transformed.xz += air * (vec2(0.016, 0.009) * sin(leafTime * 1.1 + own.x * 6.2831) + 0.007 * sin(leafTime * 2.9 + transformed.y * 5.0 + own.y * 6.2831));
  }
  #endif
`
/** Gives the material of the leaf cards its sway, and lights a card from both sides as part of its crown. */
function swaying<M extends T.MeshLambertMaterial>(material: M): M {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.leafTime = breeze.leafTime
    shader.uniforms.leafWind = breeze.leafWind
    shader.uniforms.leafNight = leavesNight
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float leafTime;\nuniform float leafWind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + sway)
    // A card is seen from both sides and lit as part of its crown from either: its normal is not turned to face the eye.
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float leafNight;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
#ifdef USE_MAP
{
  // Through dusk the cut-out rim of a leaf card catches the sky and speckles. Tighten the cut and
  // settle the crown toward its darker heart. Daylight is untouched: leafNight is 0 until dusk.
  // Full night draws the plain crowns instead (scene.ts), which have no card edges.
  diffuseColor.a = mix(diffuseColor.a, smoothstep(0.5, 0.82, diffuseColor.a), leafNight);
  diffuseColor.rgb *= mix(1.0, 0.7, leafNight);
}
#endif
`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        'float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;',
      )
  }
  material.customProgramCacheKey = () => 'atlas-leaf-cards-night'
  return material
}

/**
 * The greenery as drawn: for each kind one mesh of detailed plants near the middle of the view
 * and one of plain ones for the rest. Plants are moved between the two as the view moves. From
 * high up, where a tree is one mass, a crown narrower than `least` of the view's half width is left out.
 */
export function flora(plants: Plant[], ground = 0.5, least = 0) {
  const group = new T.Group()
  group.name = 'Greenery'
  const kinds = Object.keys(forms) as Kind[]
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  const blades = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  // The leaf sheet, and the material that cuts leaves out of it. Where the picture is smoothed
  // over several samples a pixel, a leaf's edge is smoothed with it (alpha to coverage).
  const leaves = leafSheet()
  const leafy = swaying(new T.MeshLambertMaterial({ vertexColors: true, map: leaves, side: T.DoubleSide, alphaTest: 0.42, alphaToCoverage: true }))
  /** The share of the cards that is drawn (leafShare). */
  let share = 1
  const trims: (() => void)[] = []
  const sets = kinds.flatMap((kind) => {
    const of = plants.filter((p) => p.kind === kind)
    if (!of.length) return []
    const matrices = new Float32Array(of.length * 16),
      tints = new Float32Array(of.length * 3)
    of.forEach((p, i) => {
      placing(p, ground).toArray(matrices, i * 16)
      tint(p).toArray(tints, i * 3)
    })
    const mesh = (form?: Form) => {
      if (!form) return
      const palm = kind === 'sabal' || kind === 'royal'
      const geometry = form.geometry()
      const solid: number | undefined = geometry.userData.solid
      const m = new T.InstancedMesh(geometry, palm ? blades : solid !== undefined ? leafy : material, of.length)
      if (solid !== undefined) {
        // The shadow is cast by the trunk, limbs and hearts alone: the cards would only fray its edge.
        m.onBeforeShadow = () => geometry.setDrawRange(0, solid)
        const trim = () => geometry.setDrawRange(0, solid + Math.round(((geometry.attributes.position.count - solid) / 6) * share) * 6)
        m.onAfterShadow = trim
        trims.push(trim)
      }
      m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(of.length * 3), 3)
      m.count = 0
      m.visible = false
      m.castShadow = true
      // Leaves take no shadows: at this size a shadow map only speckles them.
      m.receiveShadow = false
      // The plants of a kind are spread over the whole island, so the mesh is always in view.
      m.frustumCulled = false
      m.name = kind
      group.add(m)
      return m
    }
    return [{ kind, of, matrices, tints, near: mesh(forms[kind].near())!, far: mesh(forms[kind].far?.()), dot: mesh(forms[kind].dot?.()) }]
  })
  type Set = (typeof sets)[number]
  let state = ''
  const last = new T.Vector3(Infinity, 0, 0)
  /** How far round `last` the detailed plants reach, and how far any plant is drawn at all. */
  let reach = 0,
    drawn = 0,
    held: Frame | undefined
  // True when every form is sent to the card whether or not it has a plant to draw (`steady`, below).
  let steady = false
  /** Hands a mesh the plants it is to draw. With `depth`, the nearest go first: a crown behind another is then hidden before it is shaded. */
  function fill(mesh: T.InstancedMesh | undefined, set: Set, keep: (i: number) => boolean, depth?: (i: number) => number) {
    if (!mesh) return
    let n = 0
    const kept = set.of.map((_, i) => i).filter(keep)
    if (depth) {
      const far = new Map(kept.map((i) => [i, depth(i)]))
      kept.sort((a, b) => far.get(a)! - far.get(b)!)
    }
    const to = mesh.instanceMatrix.array as Float32Array,
      colours = mesh.instanceColor!.array as Float32Array
    for (const i of kept) {
      to.set(set.matrices.subarray(i * 16, i * 16 + 16), n * 16)
      colours.set(set.tints.subarray(i * 3, i * 3 + 3), n * 3)
      n++
    }
    mesh.count = n
    // An empty mesh is not sent at all: its shader is then not compiled until there is something to draw with it.
    mesh.visible = steady || n > 0
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
  }
  return {
    group,
    /** How many plants of each kind there are. */
    counts: Object.fromEntries(sets.map((s) => [s.kind, s.of.length])) as Partial<Record<Kind, number>>,
    /**
     * Draws the plants within `radius` metres of `centre` in detail when `on`, and the rest
     * plainly. With `only`, plants well outside that view are not drawn at all, which is right for
     * the map, whose camera sees no farther than its frame, and wrong for an eye at street level:
     * 'street' gives it the far ones as single masses. With `frame`, detail stops at the edges of the view.
     * Returns true when plants changed hands, so the caller can redraw its shadows.
     */
    detail(on: boolean, centre: T.Vector3, radius: number, only: boolean | 'street' = false, frame?: Frame) {
      // Detailed plants reach a little past the view, and no farther than a detailed plant can be told from a plain one.
      const wanted = on ? Math.min(900, radius * 1.15 + 40) : 0
      // What stands outside the view still throws its shade into it, so the drawn ground is wider than the view.
      const needed = only === true ? radius * 1.1 + 50 : Infinity
      const next = on ? 'near' : only === true && radius > farOff ? 'dot' : 'far'
      const moved = last.distanceTo(centre)
      const fits = needed === Infinity ? drawn === Infinity : needed + moved <= drawn && drawn < needed * 2.4 + 200
      const turned = !!frame && !!held && Math.abs(((frame.bearing - held.bearing + 540) % 360) - 180) + Math.abs(frame.tilt - held.tilt) > 6
      if (next === state && fits && (!on || (!turned && !frame === !held && moved < (frame ? 14 : wanted * 0.12) && Math.abs(wanted - reach) < reach * (frame ? 0.05 : 0.15)))) return false
      held = on ? frame : undefined
      share = leafShare(frame?.sharp)
      for (const trim of trims) trim()
      state = next
      if (on) leavesReady()
      last.copy(centre)
      reach = wanted
      drawn = only === true ? needed * 1.35 + 60 : Infinity
      for (const set of sets) {
        const away = (i: number) => Math.hypot(set.of[i].x - centre.x, set.of[i].z - centre.z)
        const seen = (i: number) => drawn === Infinity || away(i) < drawn
        const close = (i: number) => on && away(i) < wanted && (!frame || framed(frame, set.of[i].x - centre.x, set.of[i].z - centre.z))
        // An eye on the street has the whole island before it, most of it behind the first houses.
        const street = only === 'street'
        const turn = ((frame?.bearing ?? 0) * Math.PI) / 180
        fill(set.near, set, close, frame && ((i) => set.of[i].x * Math.sin(turn) - set.of[i].z * Math.cos(turn)))
        fill(set.far, set, (i) => next !== 'dot' && seen(i) && !close(i) && !(street && away(i) > massOff))
        fill(set.dot, set, (i) => (next === 'dot' && breadth(set.of[i]) >= least * radius) || (street && away(i) > Math.max(massOff, wanted) && away(i) < lostOff))
      }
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
      material.dispose()
      blades.dispose()
      leafy.dispose()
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
    const reach = Math.ceil(r / size)
    const col = Math.floor((x - west) / size),
      row = Math.floor((z - north) / size)
    for (let j = row - reach; j <= row + reach; j++)
      for (let i = col - reach; i <= col + reach; i++) {
        if (i < 0 || j < 0 || i >= width || j >= height) continue
        if (Math.hypot(west + (i + 0.5) * size - x, north + (j + 0.5) * size - z) <= r + size * 0.5) cells[j * width + i] = 1
      }
  }
  const fill = (ring: XY[]) => {
    const zs = ring.map((p) => p[1])
    for (let row = Math.max(0, Math.floor((Math.min(...zs) - north) / size)); row <= Math.min(height - 1, Math.floor((Math.max(...zs) - north) / size)); row++) {
      const z = north + (row + 0.5) * size
      const hits: number[] = []
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, az] = ring[i],
          [bx, bz] = ring[j]
        if (az > z !== bz > z) hits.push(ax + ((z - az) / (bz - az)) * (bx - ax))
      }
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
/** Which of the modelled plants stands for each kind of tree the survey names. */
const formOf: Record<string, Kind> = {
  oak: 'oak',
  broadleaf: 'oak',
  mangrove: 'oak',
  flowering: 'oak',
  crape: 'oak',
  conifer: 'oak',
  sabal: 'sabal',
  fan: 'sabal',
  queen: 'sabal',
  coconut: 'royal',
  date: 'royal',
  royal: 'royal',
  shrub: 'shrub',
}
/**
 * A crown the lidar found, as a plant: at its own height and spread. Its kind is the survey's
 * where that says (`named`), and otherwise told from its shape: a tall narrow crown is drawn as
 * a palm, royal if it is very tall, and anything else as an oak.
 */
export function crown(x: number, z: number, height: number, radius: number, i: number, named?: string): Plant {
  const palm = radius < 2.3 && height > 6.5 && height / radius > 3.6
  const kind = (named && formOf[named]) || (palm ? (height >= 12.5 ? 'royal' : 'sabal') : 'oak')
  const tall = kind === 'oak' || kind === 'hedge'
  return {
    kind,
    x,
    z,
    size: kind === 'sabal' || kind === 'royal' ? height : Math.max(kind === 'shrub' ? 0.5 : 1.2, radius),
    tall: tall ? height : undefined,
    turn: chance(i, 1) * Math.PI * 2,
    tone: chance(i, 2),
  }
}
/** A list of surveyed trees as plants, keyed by where each stands so that none changes when another is added. */
export function grove({ kinds, trees }: Grove): Plant[] {
  return trees.map(([x, z, height, radius, , kind]) => crown(x / 10, z / 10, height / 10, radius / 10, Math.imul(x, 73856093) ^ Math.imul(z, 19349663), kinds[kind]))
}
