// The builder the ground and what stands on it are made with: triangles with a place, a normal, a color and what they are made
// of, gathered in the form the card takes them. The yards (yards.ts), the bridges (bridges.ts) and Bayshore (bayshore.ts) use it.
import * as T from 'three'
import { stuffs, type Finish } from './street/parts'

/** A place on the ground, east and south, and a place in the scene, east, up and south, in metres. */
export type XY = [number, number]
export type P = [number, number, number]

export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v))
export const area = (ring: XY[]) => ring.reduce((n, [x, y], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2

/** A line without the points that lie on the one before. */
export const distinct = (points: XY[]) => points.filter((p, i) => !i || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 0.02)
/** The place `by` metres to the right of a line at its corner `i`, seen from above with north up: on the mitre of the bend there. */
export function aside(line: XY[], i: number, by: number): XY {
  const p = line[i],
    a = line[Math.max(0, i - 1)],
    b = line[Math.min(line.length - 1, i + 1)]
  const [l1, l2] = [Math.hypot(p[0] - a[0], p[1] - a[1]), Math.hypot(b[0] - p[0], b[1] - p[1])]
  const n1 = l1 ? [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1] : [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2],
    n2 = l2 ? [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2] : n1
  const [mx, my] = [n1[0] + n2[0], n1[1] + n2[1]]
  const k = by / Math.max(0.35, (mx * mx + my * my) / 2)
  return [p[0] + mx * k, p[1] + my * k]
}

/**
 * How the slabs of a piece of concrete lie: a place, the way its joints are counted along and across, and how long and how wide
 * a slab is (0 where no joint runs that way), in metres.
 */
export type Slabs = { x: number; z: number; way: XY; long: number; wide: number }
/** So many steps to a slab in the bytes that say where in its slab a corner lies. */
export const fine = 128
/** The place in its slab of a corner `m` metres along or across it, in the bytes that say so. */
const joint = (m: number, size: number) => (size ? clamp(Math.round((m / size) * fine), -32000, 32000) : fine / 2)
/**
 * Room for the corners of a mesh, in the form the card takes them, which doubles when it is full. There are two million
 * corners on the ground of the island, and gathering them in plain lists took twice as long.
 */
export class Corners {
  count = 0
  private room = 256
  places = new Float32Array(this.room * 3)
  normals: Int8Array | Float32Array
  shades = new Float32Array(this.room * 3)
  constructor(whole = false) {
    this.normals = whole ? new Float32Array(this.room * 3) : new Int8Array(this.room * 3)
  }
  protected grow() {
    this.room *= 2
    this.places = wider(this.places)
    this.normals = wider(this.normals)
    this.shades = wider(this.shades)
  }
  /** Writes a place and a color, and returns where they went, three figures to a corner. */
  protected next(x: number, y: number, z: number, c: T.Color) {
    if (this.count === this.room) this.grow()
    const at = this.count++ * 3
    this.places[at] = x
    this.places[at + 1] = y
    this.places[at + 2] = z
    this.shades[at] = c.r
    this.shades[at + 1] = c.g
    this.shades[at + 2] = c.b
    return at
  }
  get empty() {
    return !this.count
  }
  /** What was gathered under a name, `size` figures to a corner. */
  protected held(from: T.TypedArray, size: number, normalized = false) {
    return new T.BufferAttribute(from.slice(0, this.count * size), size, normalized)
  }
}
/** The same figures with as much room again. */
export function wider<A extends Float32Array | Int8Array | Int16Array | Uint8Array>(from: A): A {
  const to = new (from.constructor as new (n: number) => A)(from.length * 2)
  to.set(from)
  return to
}
/** Gathers the triangles of one square: place, normal, colour, and what each is made of. */
export class Sheet extends Corners {
  private stuff = new Uint8Array(256)
  /** Where in its slab each corner lies, two figures each. Only what lies flat has them, and the middle of a slab is where no joint is drawn. */
  private joints = new Int16Array(512)
  slabs?: Slabs
  constructor(readonly jointed = false) {
    super()
  }
  protected grow() {
    super.grow()
    this.stuff = wider(this.stuff)
    if (this.jointed) this.joints = wider(this.joints)
  }
  private paints = new Map<string, T.Color>()
  private put(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: T.Color, made: number) {
    const at = this.next(x, y, z, c),
      n = at / 3
    this.normals[at] = Math.round(nx * 127)
    this.normals[at + 1] = Math.round(ny * 127)
    this.normals[at + 2] = Math.round(nz * 127)
    this.stuff[n] = made
    if (!this.jointed) return
    const { slabs } = this
    if (!slabs) {
      this.joints[n * 2] = this.joints[n * 2 + 1] = fine / 2
      return
    }
    const dx = x - slabs.x,
      dz = z - slabs.z
    this.joints[n * 2] = joint(dx * slabs.way[0] + dz * slabs.way[1], slabs.long)
    this.joints[n * 2 + 1] = joint(dz * slabs.way[0] - dx * slabs.way[1], slabs.wide)
  }
  paint(hex: string) {
    let c = this.paints.get(hex)
    if (!c) this.paints.set(hex, (c = new T.Color(hex)))
    return c
  }
  tri(a: P, b: P, c: P, hex: string, made = 0) {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2]
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
    const paint = this.paint(hex)
    this.put(a[0], a[1], a[2], nx / l, ny / l, nz / l, paint, made)
    this.put(b[0], b[1], b[2], nx / l, ny / l, nz / l, paint, made)
    this.put(c[0], c[1], c[2], nx / l, ny / l, nz / l, paint, made)
  }
  /** A level triangle whose corners have each a color, wound to face up. */
  level(three: XY[], y: number, colors: string[], made = 0) {
    for (const i of area(three) > 0 ? [2, 1, 0] : [0, 1, 2]) this.put(three[i][0], y, three[i][1], 0, 1, 0, this.paint(colors[i]), made)
  }
  quad(a: P, b: P, c: P, d: P, hex: string, made = 0) {
    this.tri(a, b, c, hex, made)
    this.tri(a, c, d, hex, made)
  }
  /** A level sheet over an outline and round its holes, facing up. */
  flat(ring: XY[], holes: XY[][], y: number, hex: string, made = 0, inner = hex) {
    const all = [ring, ...holes].flat()
    // Round a hole it may shade over into another color.
    const paints = [this.paint(hex), this.paint(inner)]
    // Wound so that its upper side is its front: a sheet seen from its back is lit as if from below.
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(
      ring.map(([x, z]) => new T.Vector2(x, z)),
      holes.map((h) => h.map(([x, z]) => new T.Vector2(x, z))),
    )) {
      const up = (all[j][0] - all[i][0]) * (all[k][1] - all[i][1]) - (all[k][0] - all[i][0]) * (all[j][1] - all[i][1]) < 0
      for (const at of up ? [i, j, k] : [i, k, j]) this.put(all[at][0], y, all[at][1], 0, 1, 0, paints[at < ring.length ? 0 : 1], made)
    }
  }
  /** A level sheet with four corners, one color along its first side and another along the side across from it. */
  fade(a: XY, b: XY, c: XY, d: XY, y: number, near: string, far: string, made = 0) {
    const [one, two] = [this.paint(near), this.paint(far)]
    for (const three of area([a, b, c, d]) > 0 ? [[c, b, a], [d, c, a]] : [[a, b, c], [a, c, d]]) for (const p of three) this.put(p[0], y, p[1], 0, 1, 0, p === a || p === b ? one : two, made)
  }
  /** A level band along an open line, its bends mitred. With `every`, a slab begins each so many metres along it. */
  ribbon(points: XY[], wide: number, y: number, hex: string, made = 0, every = 0) {
    const line = distinct(points)
    if (line.length < 2) return
    const sides = line.map((_, i): [XY, XY] => [aside(line, i, -wide / 2), aside(line, i, wide / 2)])
    let run = 0
    for (let i = 0; i + 1 < sides.length; i++) {
      const [[a, b], [c, d]] = [sides[i], sides[i + 1]]
      if (every) {
        const [p, q] = [line[i], line[i + 1]]
        const long = Math.hypot(q[0] - p[0], q[1] - p[1])
        const way: XY = [(q[0] - p[0]) / long, (q[1] - p[1]) / long]
        this.slabs = { x: p[0] - way[0] * (run % every), z: p[1] - way[1] * (run % every), way, long: every, wide: 0 }
        run += long
      }
      // Round a tight bend the band folds on itself: each half is turned face up on its own.
      for (const three of [[a, b, d], [a, d, c]]) {
        if (Math.abs(area(three)) < 1e-4) continue
        if (area(three) > 0) three.reverse()
        this.tri([three[0][0], y, three[0][1]], [three[1][0], y, three[1][1]], [three[2][0], y, three[2][1]], hex, made)
      }
    }
    this.slabs = undefined
  }
  /** A level band on the right of an open line, one color along the line and shading over into another at its far edge. */
  verge(points: XY[], wide: number, y: number, near: string, far: string, made = 0) {
    const line = distinct(points)
    if (line.length < 2) return
    const out = line.map((_, i) => aside(line, i, wide))
    for (let i = 0; i + 1 < line.length; i++) {
      // Round the inside of a tight bend the far edge folds on itself, and is left out.
      if ((out[i + 1][0] - out[i][0]) * (line[i + 1][0] - line[i][0]) + (out[i + 1][1] - out[i][1]) * (line[i + 1][1] - line[i][1]) <= 0) this.level([line[i], line[i + 1], out[i]], y, [near, near, far], made)
      else this.fade(line[i], line[i + 1], out[i + 1], out[i], y, near, far, made)
    }
  }
  /** An upright band along a line, from one height to another. */
  band(points: XY[], low: number, high: number, hex: string, made = 0, closed = true) {
    for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
      const [a, b] = [points[i], points[(i + 1) % points.length]]
      this.quad([a[0], low, a[1]], [b[0], low, b[1]], [b[0], high, b[1]], [a[0], high, a[1]], hex, made)
    }
  }
  /** A square bar between two points. */
  bar(a: P, b: P, thick: number, hex: string, made = 0) {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const flat = Math.hypot(dx, dz)
    // Across the bar, level, and then square to both.
    const u: P = flat > 1e-6 ? [(-dz / flat) * thick, 0, (dx / flat) * thick] : [thick, 0, 0]
    const long = Math.hypot(dx, dy, dz) || 1
    const v: P = flat > 1e-6 ? [((-dx * dy) / flat / long) * thick, (flat / long) * thick, ((-dz * dy) / flat / long) * thick] : [0, 0, thick]
    const at = (p: P, i: number, j: number): P => [p[0] + (u[0] * i + v[0] * j) / 2, p[1] + (u[1] * i + v[1] * j) / 2, p[2] + (u[2] * i + v[2] * j) / 2]
    // A wire, a rail or a slim post is under a pixel in most views: two sheets that cross show the same line in half the triangles.
    if (thick < 0.08) for (const [i, j] of [[1, 0], [0, 1]]) this.quad(at(a, -i, -j), at(b, -i, -j), at(b, i, j), at(a, i, j), hex, made)
    else for (const [[i0, j0], [i1, j1]] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) this.quad(at(a, i0, j0), at(b, i0, j0), at(b, i1, j1), at(a, i1, j1), hex, made)
  }
  /** A wall of some thickness along a line, with its cap. Each stretch runs on past its ends by so many halves of its thickness: one, to close a square corner. */
  wall(points: XY[], wide: number, low: number, high: number, hex: string, made = 0, cap = hex, [before, after] = [1, 1]) {
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (long < 0.05) continue
      const [ux, uz] = [((b[0] - a[0]) / long) * (wide / 2), ((b[1] - a[1]) / long) * (wide / 2)]
      const c = (p: XY, along: number, side: number, y: number): P => [p[0] + ux * along - uz * side, y, p[1] + uz * along + ux * side]
      for (const side of [-1, 1]) this.quad(c(a, -before, side, low), c(b, after, side, low), c(b, after, side, high), c(a, -before, side, high), hex, made)
      for (const [p, along] of [[a, -before], [b, after]] as [XY, number][]) this.quad(c(p, along, -1, low), c(p, along, 1, low), c(p, along, 1, high), c(p, along, -1, high), hex, made)
      this.quad(c(a, -before, -1, high), c(b, after, -1, high), c(b, after, 1, high), c(a, -before, 1, high), cap, made)
    }
  }
  /** A square block standing on its end, its sides turned by a bearing: its top and four sides. */
  block(x: number, z: number, wide: number, low: number, high: number, hex: string, bearing = 0, made = 0) {
    const [c, s] = [Math.cos((bearing * Math.PI) / 180), Math.sin((bearing * Math.PI) / 180)]
    const at = (i: number, j: number, y: number): P => [x + ((i * c - j * s) * wide) / 2, y, z + ((i * s + j * c) * wide) / 2]
    const round = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    round.forEach(([i, j], k) => {
      const [m, n] = round[(k + 1) % 4]
      this.quad(at(i, j, low), at(m, n, low), at(m, n, high), at(i, j, high), hex, made)
    })
    this.quad(at(-1, 1, high), at(1, 1, high), at(1, -1, high), at(-1, -1, high), hex, made)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', this.held(this.places, 3))
    g.setAttribute('normal', this.held(this.normals, 3, true))
    g.setAttribute('color', this.held(this.shades, 3))
    g.setAttribute('stuff', this.held(this.stuff, 1))
    if (this.jointed) g.setAttribute('uv', this.held(this.joints, 2))
    return g
  }
}
/** What a surface is made of, as the shader counts it (surface.ts). */
export const number = (f: Finish) => stuffs.indexOf(f)
