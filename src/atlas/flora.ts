// The island's greenery: live oaks, sabal and royal palms, shrubs and clipped hedges. Each kind is
// modelled once and drawn many times over (one instanced mesh a kind), turned, scaled and tinted
// plant by plant so that no two neighbours match.
//
// None of it is a record. Around the Village the crowns stand where the 2025 lidar found them, at
// the height and spread it measured; what kind of tree each one is, the lidar does not say, and
// it is chosen here from its shape. Everywhere else the planting is scene dressing: trees along
// the mapped streets, in the mapped parks and beside the mapped buildings, placed by rule.
import * as T from 'three'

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
  private put(p: V, n: V, c: T.Color) {
    this.positions.push(...p)
    this.normals.push(...n)
    this.colours.push(c.r, c.g, c.b)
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
  /**
   * A spray of leaves: one small folded quad lying on a crown's surface at `c`, facing along `n`.
   * `spin` turns it about `n`, and `fold` lifts two of its corners so it catches the light unevenly.
   */
  spray(c: V, n: V, size: number, spin: number, fold: number, colour: T.Color) {
    const flat = Math.hypot(n[0], n[2])
    const e1: V = flat > 0.05 ? [-n[2] / flat, 0, n[0] / flat] : [1, 0, 0]
    const e2: V = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]]
    const corner = (q: number, lift: number): V => {
      const u = Math.cos(q + spin) * size,
        v = Math.sin(q + spin) * size * 0.8
      return [c[0] + e1[0] * u + e2[0] * v + n[0] * lift, c[1] + e1[1] * u + e2[1] * v + n[1] * lift, c[2] + e1[2] * u + e2[2] * v + n[2] * lift]
    }
    const q = [corner(0, fold), corner(1.57, -fold * 0.4), corner(3.14, fold), corner(4.71, -fold * 0.4)]
    // Wound so that the face turned away from the crown is the front.
    const out = (a: V, b: V, d: V) => {
      const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        [vx, vy, vz] = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]
      return (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] > 0
    }
    for (const [i, j, k] of out(q[0], q[1], q[2]) ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) for (const m of [i, j, k]) this.put(q[m], n, colour)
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
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3))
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
 * a broad low crown of leaf clusters. Each cluster is a dark heart under a shell of small leaf
 * sprays, lighter toward the sky: the street tree's own vocabulary. From afar the sprays are too
 * small to see, and each cluster is one mass shaded through the same tones.
 */
export function oak(near: boolean) {
  const form = new Form()
  const [dark, light] = leaf.oak.map(hex)
  const tones = oakLeaves.map(hex)
  const wood = hex(bark.oak)
  const lobes = near ? 7 : 3
  const sprays = 58
  const trunk = 0.46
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
  for (let i = 0; i < lobes; i++) {
    const middle = i === 0
    const angle = (i / Math.max(1, lobes - 1)) * Math.PI * 2 + 0.4
    const out = middle ? 0 : 0.5 + 0.12 * chance(i, 11)
    const at: V = [Math.cos(angle) * out, (middle ? 1.02 : 0.74 + 0.2 * chance(i, 12)) * 1, Math.sin(angle) * out]
    const r = middle ? 0.66 : 0.46 + 0.1 * chance(i, 13)
    const radii: V = [r, r * (middle ? 0.58 : 0.62), r]
    if (!near) {
      // One mass, from the shade under the crown to the lit leaves on top of it.
      form.blob(at, radii, 0, tones[0], tones[4], i + 1, 0.12)
      continue
    }
    // The heart, a little inside the shell.
    form.blob(at, [radii[0] * 0.86, radii[1] * 0.86, radii[2] * 0.86], 0, dark, light, i + 1, 0.1)
    for (let k = 0; k < sprays; k++) {
      // Over the top and sides of the cluster, thinning out underneath.
      const ny = 1 - chance(i, k, 21) * 1.5,
        az = chance(i, k, 22) * Math.PI * 2,
        flat = Math.sqrt(1 - ny * ny)
      const n: V = [flat * Math.cos(az), ny, flat * Math.sin(az)]
      const reach = 0.96 + chance(i, k, 23) * 0.18
      const c: V = [at[0] + n[0] * radii[0] * reach, at[1] + n[1] * radii[1] * (ny < 0 ? 0.62 : 1) * reach, at[2] + n[2] * radii[2] * reach]
      const size = r * (0.25 + 0.15 * chance(i, k, 24))
      const tone = tones[Math.max(0, Math.min(5, Math.floor((ny * 0.5 + 0.5) * 3.7 + chance(i, k, 25) * 2.3)))]
      form.spray(c, n, size, chance(i, k, 26) * Math.PI * 2, (chance(i, k, 27) - 0.5) * 0.5 * size, tone)
    }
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

/** The plants as they are modelled, near and far, with the triangles in each. */
export const forms = {
  oak: { near: () => oak(true), far: () => oak(false) },
  sabal: { near: () => sabal(true), far: () => sabal(false) },
  royal: { near: () => royal(true), far: () => royal(false) },
  shrub: { near: shrub, far: undefined },
  hedge: { near: hedge, far: undefined },
} satisfies Record<Kind, { near: () => Form; far?: () => Form }>

/** How a plant is turned, sized and placed: the matrix that carries its model to its place. */
export function placing(p: Plant, ground = 0.5) {
  const m = new T.Matrix4()
  const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), p.turn)
  const at = new T.Vector3(p.x, ground, p.z)
  if (p.kind === 'oak') {
    // The modelled oak stands 1.62 high for a crown of 1. A measured height stretches or squats it, within reason.
    const high = p.tall ? T.MathUtils.clamp(p.tall / (1.62 * p.size), 0.6, 1.9) : 1
    return m.compose(at, turn, new T.Vector3(p.size, p.size * high, p.size))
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

/**
 * The greenery as drawn: for each kind one mesh of detailed plants near the middle of the view
 * and one of plain ones for the rest. Plants are moved between the two as the view moves.
 */
export function flora(plants: Plant[], ground = 0.5) {
  const group = new T.Group()
  group.name = 'Greenery'
  const kinds = Object.keys(forms) as Kind[]
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  const blades = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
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
      const m = new T.InstancedMesh(form.geometry(), palm ? blades : material, of.length)
      m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(of.length * 3), 3)
      m.count = 0
      m.castShadow = true
      // Leaves take no shadows: at this size a shadow map only speckles them.
      m.receiveShadow = false
      // The plants of a kind are spread over the whole island, so the mesh is always in view.
      m.frustumCulled = false
      m.name = kind
      group.add(m)
      return m
    }
    return [{ kind, of, matrices, tints, near: mesh(forms[kind].near())!, far: mesh(forms[kind].far?.()) }]
  })
  let state = ''
  const last = new T.Vector3(Infinity, 0, 0)
  let reach = 0
  function fill(mesh: T.InstancedMesh | undefined, set: (typeof sets)[number], keep: (i: number) => boolean) {
    if (!mesh) return
    let n = 0
    const to = mesh.instanceMatrix.array as Float32Array,
      colours = mesh.instanceColor!.array as Float32Array
    for (let i = 0; i < set.of.length; i++) {
      if (!keep(i)) continue
      to.set(set.matrices.subarray(i * 16, i * 16 + 16), n * 16)
      colours.set(set.tints.subarray(i * 3, i * 3 + 3), n * 3)
      n++
    }
    mesh.count = n
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
  }
  return {
    group,
    /** How many plants of each kind there are. */
    counts: Object.fromEntries(sets.map((s) => [s.kind, s.of.length])) as Partial<Record<Kind, number>>,
    /**
     * Draws the plants within `radius` metres of `centre` in detail when `on`, and the rest
     * plainly. Returns true when plants changed hands, so the caller can redraw its shadows.
     */
    detail(on: boolean, centre: T.Vector3, radius: number) {
      // Detailed plants reach a little past the view, and no farther than a detailed plant can be told from a plain one.
      const wanted = on ? Math.min(900, radius * 1.15 + 40) : 0
      const next = on ? 'near' : 'far'
      if (next === state && (!on || (last.distanceTo(centre) < wanted * 0.12 && Math.abs(wanted - reach) < reach * 0.15))) return false
      state = next
      last.copy(centre)
      reach = wanted
      for (const set of sets) {
        const close = (i: number) => on && Math.hypot(set.of[i].x - centre.x, set.of[i].z - centre.z) < wanted
        fill(set.near, set, close)
        fill(set.far, set, (i) => !close(i))
      }
      return true
    },
    dispose() {
      for (const set of sets)
        for (const mesh of [set.near, set.far]) {
          mesh?.geometry.dispose()
          mesh?.dispose()
        }
      material.dispose()
      blades.dispose()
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
/**
 * A crown the lidar found, as a plant. The lidar gives its height and spread and not its kind:
 * a tall narrow crown is drawn as a palm, royal if it is very tall, and anything else as an oak.
 */
export function crown(x: number, z: number, height: number, radius: number, i: number): Plant {
  const palm = radius < 2.3 && height > 6.5 && height / radius > 3.6
  const kind = palm ? (height >= 12.5 ? 'royal' : 'sabal') : 'oak'
  return { kind, x, z, size: palm ? height : Math.max(1.2, radius), tall: palm ? undefined : height, turn: chance(i, 1) * Math.PI * 2, tone: chance(i, 2) }
}
