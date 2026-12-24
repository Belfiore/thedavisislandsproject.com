// The ground between the buildings, today: driveways, walks, patios and parking in their real
// outlines and colours, swimming pools with their coping and their screened cages, painted
// stalls, and the fences and walls round them. All of it was read off the aerial photograph and
// the lidar (data/scene/grounds-2026.json, barriers-2026.json). What is drawn on it here, a
// pool's coping, the posts of a fence, the frame of a cage, is the ordinary make of such a thing.
import * as T from 'three'
import type { Barrier, Bed, Flat, Grounds, GroundTile, Paved, Pool, Use } from '../content/grounds'
import { chance, framed, type Frame, type Plant } from './flora'
import { paintOf, standCar } from './cars'
import { patched, thinned } from './patches'
import { shared, sheer, surfaced } from './surface'
import { stuffs, type Finish } from './street/parts'

type XY = [number, number]
type P = [number, number, number]
/** The level of the lawns, and of what lies on them: each a finger over the last, so none fights another for one depth. */
const lawn = 0.5
/** What lies under shrubs that have grown together: near their own green, so that a gap between two is no black hole. */
const shade = '#66733f'
/** Pine bark and shredded hardwood, a season old. */
const mulch = ['#7a6450', '#83694f', '#6f5d4c', '#8a7258', '#76614f']
const levels = { patio: 0.56, 'pool-deck': 0.565, court: 0.57, plaza: 0.575, service: 0.58, parking: 0.585, driveway: 0.6, walk: 0.615, sidewalk: 0.609, road: 0.63, over: 0.634, gutter: 0.642 }
/** Concrete that a sidewalk runs on over lies above it: there the two are one slab. */
const aprons: Partial<Record<Use, number>> = { plaza: 0.6105, service: 0.611, parking: 0.6115, driveway: 0.612 }
const made: Record<Paved, Finish> = { concrete: 'concrete', paver: 'paver', asphalt: 'asphalt', gravel: 'gravel', shell: 'concrete', brick: 'paver', tile: 'paver', wood: 'wood', sand: 'sand', turf: 'grass', clay: 'sand' }
/** The side of the squares the ground is cut into, in metres: a square out of the view costs nothing. */
export const square = 250
/** How far the outlines drawn for the whole island may lie from the true ones, and the least area worth drawing there, in metres. */
const [coarse, small] = [1.2, 20]
/** Below so many pixels to the metre the ground is drawn for the whole island. */
export const afar = 0.65

const open = (flat: Flat): XY[] => {
  const out: XY[] = []
  for (let i = 0; i + 1 < flat.length; i += 2) out.push([flat[i] / 10, flat[i + 1] / 10])
  return out
}
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v))
const area = (ring: XY[]) => ring.reduce((n, [x, y], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2
/** The outline moved inward by `by` metres (outward where that is negative), corner by corner. */
export function inward(ring: XY[], by: number): XY[] {
  const way = area(ring) > 0 ? 1 : -1
  return ring.map((p, i): XY => {
    const a = ring[(i + ring.length - 1) % ring.length],
      b = ring[(i + 1) % ring.length]
    const [l1, l2] = [Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, Math.hypot(b[0] - p[0], b[1] - p[1]) || 1]
    const n1 = [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1],
      n2 = [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2]
    const [mx, my] = [n1[0] + n2[0], n1[1] + n2[1]]
    const k = Math.max(0.6, (mx * mx + my * my) / 2)
    return [p[0] + ((mx * by) / k) * way, p[1] + ((my * by) / k) * way]
  })
}

/** A line without the points that lie on the one before. */
const distinct = (points: XY[]) => points.filter((p, i) => !i || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 0.02)
/** The place `by` metres to the right of a line at its corner `i`, seen from above with north up: on the mitre of the bend there. */
function aside(line: XY[], i: number, by: number): XY {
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

/** A line with the points left out that lie within `by` metres of it without them. A closed one keeps its two farthest corners. */
export function eased(line: XY[], by: number, closed = false): XY[] {
  if (line.length < (closed ? 5 : 3)) return line
  if (closed) {
    const far = line.reduce((m, p, i) => (Math.hypot(p[0] - line[0][0], p[1] - line[0][1]) > Math.hypot(line[m][0] - line[0][0], line[m][1] - line[0][1]) ? i : m), 0)
    const there = eased(line.slice(0, far + 1), by),
      back = eased([...line.slice(far), line[0]], by)
    const out = [...there, ...back.slice(1, -1)]
    return out.length > 2 ? out : line
  }
  const keep = new Uint8Array(line.length)
  keep[0] = keep[line.length - 1] = 1
  const spans = [[0, line.length - 1]]
  for (let span = spans.pop(); span; span = spans.pop()) {
    const [from, to] = span
    const [[ax, ay], [bx, by_]] = [line[from], line[to]]
    const long = Math.hypot(bx - ax, by_ - ay)
    let worst = by,
      at = 0
    for (let i = from + 1; i < to; i++) {
      const off = long ? Math.abs((line[i][0] - ax) * (by_ - ay) - (line[i][1] - ay) * (bx - ax)) / long : Math.hypot(line[i][0] - ax, line[i][1] - ay)
      if (off > worst) [worst, at] = [off, i]
    }
    if (!at) continue
    keep[at] = 1
    spans.push([from, at], [at, to])
  }
  return line.filter((_, i) => keep[i])
}

/**
 * How the slabs of a piece of concrete lie: a place, the way its joints are counted along and across, and how long and how wide
 * a slab is (0 where no joint runs that way), in metres.
 */
type Slabs = { x: number; z: number; way: XY; long: number; wide: number }
/** So many steps to a slab in the bytes that say where in its slab a corner lies. */
const fine = 128
/** The place in its slab of a corner `m` metres along or across it, in the bytes that say so. */
const joint = (m: number, size: number) => (size ? clamp(Math.round((m / size) * fine), -32000, 32000) : fine / 2)
/**
 * Room for the corners of a mesh, in the form the card takes them, which doubles when it is full. There are two million
 * corners on the ground of the island, and gathering them in plain lists took twice as long.
 */
class Corners {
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
function wider<A extends Float32Array | Int8Array | Int16Array | Uint8Array>(from: A): A {
  const to = new (from.constructor as new (n: number) => A)(from.length * 2)
  to.set(from)
  return to
}
/** Gathers the triangles of one square: place, normal, colour, and what each is made of. */
class Sheet extends Corners {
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
  /** A wall of some thickness along a line, with its cap. */
  wall(points: XY[], wide: number, low: number, high: number, hex: string, made = 0, cap = hex) {
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (long < 0.05) continue
      const [ux, uz] = [((b[0] - a[0]) / long) * (wide / 2), ((b[1] - a[1]) / long) * (wide / 2)]
      const c = (p: XY, along: number, side: number, y: number): P => [p[0] + ux * along - uz * side, y, p[1] + uz * along + ux * side]
      for (const side of [-1, 1]) this.quad(c(a, -1, side, low), c(b, 1, side, low), c(b, 1, side, high), c(a, -1, side, high), hex, made)
      for (const [p, along] of [[a, -1], [b, 1]] as [XY, number][]) this.quad(c(p, along, -1, low), c(p, along, 1, low), c(p, along, 1, high), c(p, along, -1, high), hex, made)
      this.quad(c(a, -1, -1, high), c(b, 1, -1, high), c(b, 1, 1, high), c(a, -1, 1, high), cap, made)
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
const number = (f: Finish) => stuffs.indexOf(f)

/** One color moved toward another. */
const mixed = (a: string, b: string, k: number) => '#' + [0, 1, 2].map((i) => Math.round(part(a, i) * (1 - k) + part(b, i) * k).toString(16).padStart(2, '0')).join('')
/** A tone for water that lies under the sky the finish of a pool lays over it (`sheenOfWater`), so that with it the water has the color that was read. Fitted to the pools of one block, drawn and measured. */
const undersky = (hex: string) =>
  '#' +
  [
    [1.14, 30],
    [1.12, 23],
    [1.2, 31],
  ]
    .map(([by, less], i) => Math.round(clamp(part(hex, i) * by - less, 8, 235)).toString(16).padStart(2, '0'))
    .join('')
/** The stone round a pool, 0.3 m wide. */
const coping = '#d8cfbe'
/**
 * A pool: the coping round it as one band, and the water. Both are whole sheets, the water a finger over the stone that shows
 * round it: a thin upright rim between them would be less than a pixel wide in every view, and flicker as a ring of dots.
 */
function pool(s: Sheet, floor: Sheet, p: Pool) {
  const ring = open(p.r)
  if (ring.length < 3) return
  const water = undersky(poolTone(p.c))
  floor.flat(inward(ring, -0.3), [], levels.walk + 0.008, coping, number('concrete'))
  // The water shows its floor: a little paler over the shelf at the edge, and by degrees its own color toward the middle.
  const level = levels.walk + 0.024
  const deep = inward(ring, Math.min(1.1, Math.sqrt(Math.abs(area(ring))) * 0.17))
  // Where a pale shelf runs along its side the deep end has an edge as sharp as a step, and no shading over.
  if (p.s) {
    s.flat(ring, [], level, water, number('pool'))
    s.flat(open(p.s.r), [], level + 0.004, undersky(poolTone(p.s.c)), number('pool'))
    return
  }
  const good = Math.abs(area(deep)) > Math.abs(area(ring)) * 0.2 && Math.sign(area(deep)) === Math.sign(area(ring))
  if (good) {
    s.flat(ring, [deep], level, lighter(water, 0.16), number('pool'), water)
    s.flat(deep, [], level, water, number('pool'))
  } else s.flat(ring, [], level, water, number('pool'))
}
/** The frames are pale here, bone or bronze gone gray: over the water and the shade under it they read as a light grid. */
const alloy = '#c4bfae'
/** Its members are a hand deep, and show most of that from above. */
const slender = 0.075
/** The mesh between them, gray: under it water and deck are a shade duller. */
const mesh = '#575c53'
/** The side of its panels in metres, about: on the aerial they are 2 to 3 m, as even as a sheet of squared paper. */
const panel = 2.5
/**
 * The screened cage over a pool: its posts and beams, and the screen between them on a sheet of its own. The beams run both ways
 * at even steps along its longer side and across it, and a post stands under either end of each. The roof rises over the first
 * panel from the eave to its level middle.
 */
function cage(frame: Sheet, screen: Sheet, { r, h }: NonNullable<Pool['g']>) {
  const ring = open(r)
  if (ring.length < 3) return
  const { way, from, size } = lay(ring)
  const n = size.map((v) => Math.max(1, Math.round(v / panel)))
  const top = lawn + h / 10,
    // One panel wide it has no middle to rise to.
    eave = Math.min(...n) < 2 ? top : Math.min(top, lawn + Math.max(2.4, h / 10 - 0.8))
  const at = (u: number, v: number): XY => [way[0] * u - way[1] * v, way[1] * u + way[0] * v]
  const local = ring.map(([x, z]): XY => [x * way[0] + z * way[1], z * way[0] - x * way[1]])
  for (const k of [0, 1])
    for (let i = 1; i < n[k]; i++) {
      const on = from[k] + (size[k] * i) / n[k]
      const hits: number[] = []
      local.forEach((p, j) => {
        const q = local[(j + 1) % local.length]
        if (p[k] > on !== q[k] > on) hits.push(p[1 - k] + ((q[1 - k] - p[1 - k]) * (on - p[k])) / (q[k] - p[k]))
      })
      hits.sort((a, b) => a - b)
      for (let j = 0; j + 1 < hits.length; j += 2) {
        const [a, b] = [hits[j], hits[j + 1]]
        const rise = Math.min(size[1 - k] / n[1 - k], (b - a) / 2)
        const place = (m: number, y: number): P => {
          const [x, z] = k ? at(m, on) : at(on, m)
          return [x, y, z]
        }
        if (b - a < 0.4) continue
        const stops = eave === top ? [place(a, top), place(b, top)] : [place(a, eave), place(a + rise, top), place(b - rise, top), place(b, eave)]
        for (let m = 0; m + 1 < stops.length; m++) if (Math.hypot(stops[m][0] - stops[m + 1][0], stops[m][2] - stops[m + 1][2]) > 0.05) frame.bar(stops[m], stops[m + 1], slender, alloy)
        for (const m of [a, b]) frame.bar(place(m, lawn), place(m, eave), slender, alloy)
      }
    }
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) return
    frame.bar([a[0], lawn, a[1]], [a[0], eave, a[1]], slender, alloy)
    for (const y of [lawn + 0.9, eave]) frame.bar([a[0], y, a[1]], [b[0], y, b[1]], slender, alloy)
    screen.quad([a[0], lawn, a[1]], [b[0], lawn, b[1]], [b[0], eave, b[1]], [a[0], eave, a[1]], mesh)
  })
  screen.flat(ring, [], eave, mesh)
}
const part = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
const lighter = (hex: string, k: number) => '#' + [0, 1, 2].map((i) => Math.round(part(hex, i) * (1 - k) + 255 * k).toString(16).padStart(2, '0')).join('')
const darker = (hex: string, k: number) => '#' + [0, 1, 2].map((i) => Math.round(part(hex, i) * (1 - k)).toString(16).padStart(2, '0')).join('')

// Which openings a fence's panel has. Written in the panel's own metres by its shader: a bar, a
// picket or a mesh is far thinner than a pixel from most of the views, and there it becomes the
// share of the panel it covers, so a fence thins out with distance and never flickers.
const weave = { solid: 0, picket: 1, iron: 2, link: 3, screen: 4, net: 5, boards: 6 } as const
type Weave = keyof typeof weave
const see = /* glsl */ `
  float along = vWeave.x, up = vWeave.y;
  int kind = int(vWeave.z + 0.5);
  vec2 soft = max(fwidth(vWeave.xy), vec2(1e-4));
  float cover = 1.0;
  if (kind == 1 || kind == 2) {
    float pitch = kind == 1 ? 0.14 : 0.115, wide = kind == 1 ? 0.09 : 0.02;
    float at = abs(fract(along / pitch) - 0.5) * pitch;
    float s = soft.x * 0.7;
    float bar = clamp((wide * 0.5 - at) / s + 0.5, 0.0, 1.0);
    cover = mix(bar, wide / pitch, smoothstep(pitch * 0.35, pitch * 0.9, soft.x));
  } else if (kind == 3 || kind == 5) {
    float pitch = kind == 3 ? 0.06 : 0.05, wide = 0.005;
    vec2 d = vec2(along + up, along - up) / pitch;
    vec2 cell = abs(fract(d) - 0.5) * pitch;
    float s = max(soft.x, soft.y);
    float wire = clamp((wide - min(cell.x, cell.y)) / s + 0.5, 0.0, 1.0);
    cover = mix(wire, kind == 3 ? 0.2 : 0.3, smoothstep(0.004, 0.02, s));
  } else if (kind == 4) cover = 0.86;
  if (kind == 6) {
    float board = along / 0.14;
    float gap = abs(fract(board) - 0.5);
    float seen = 1.0 - smoothstep(0.04, 0.1, soft.x);
    diffuseColor.rgb *= 1.0 - seen * (smoothstep(0.42, 0.5, gap) * 0.45 - (fract(sin(floor(board) * 12.9898) * 43758.5453) - 0.5) * 0.16);
  }
  diffuseColor.a *= cover;
`
/** The panels of fences: upright sheets, each with its own weave. */
class Panels extends Corners {
  private weaves = new Float32Array(256 * 3)
  constructor() {
    super(true)
  }
  protected grow() {
    super.grow()
    this.weaves = wider(this.weaves)
  }
  add(a: XY, b: XY, low: number, high: number, kind: Weave, color: T.Color, from: number) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (long < 0.05) return
    const n: P = [-(b[1] - a[1]) / long, 0, (b[0] - a[0]) / long]
    const corners: [P, number, number][] = [
      [[a[0], low, a[1]], from, 0],
      [[b[0], low, b[1]], from + long, 0],
      [[b[0], high, b[1]], from + long, high - low],
      [[a[0], high, a[1]], from, high - low],
    ]
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [p, u, v] = corners[k]
      const at = this.next(p[0], p[1], p[2], color)
      this.normals.set(n, at)
      this.weaves[at] = u
      this.weaves[at + 1] = v
      this.weaves[at + 2] = weave[kind]
    }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', this.held(this.places, 3))
    g.setAttribute('normal', this.held(this.normals, 3))
    g.setAttribute('color', this.held(this.shades, 3))
    g.setAttribute('weave', this.held(this.weaves, 3))
    return g
  }
}
/** The tone each kind of fence has where none was read. */
const usual: Record<string, string> = { 'chain-link': '#8f9592', windscreen: '#24493b', picket: '#f2efe6', stucco: '#e8dfcd', brick: '#a47e6b', iron: '#23272a', wood: '#8f7355', vinyl: '#f1efe9', block: '#cdc8bd', balustrade: '#e9e2d2', hedge: '#4c6a35' }

/** Stands one fence or wall. Hedges are planted with the rest of the greenery instead (flora.ts). */
function stand(s: Sheet, panels: Panels, b: Barrier) {
  const line = open(b.p)
  const hex = b.c ?? usual[b.m] ?? '#d9d3c5'
  const high = lawn + b.t / 10
  if (b.m === 'brick') {
    // Low and plain, a course of brick on edge along its top.
    s.wall(line, (b.w ?? 3) / 10, lawn - 0.1, high, hex, number('paver'), darker(hex, 0.06))
    return
  }
  if (b.m === 'stucco' || b.m === 'block' || b.k === 'wall') {
    const wide = Math.max(0.15, (b.w ?? 2) / 10)
    s.wall(line, wide, lawn - 0.1, high - 0.08, hex, number(b.m === 'block' ? 'block' : 'stucco'))
    s.wall(line, wide + 0.09, high - 0.08, high, lighter(hex, 0.3))
    // Piers where the wall turns and along its length.
    for (const [p] of posts(line, 4.5)) s.bar([p[0], lawn, p[1]], [p[0], high + 0.06, p[1]], wide + 0.14, lighter(hex, 0.12), number('stucco'))
    return
  }
  if (b.m === 'balustrade') {
    s.wall(line, 0.3, lawn, lawn + 0.2, hex)
    s.wall(line, 0.28, high - 0.14, high, hex)
    for (const [p] of posts(line, 0.32)) s.bar([p[0], lawn + 0.2, p[1]], [p[0], high - 0.14, p[1]], 0.13, hex)
    for (const [p] of posts(line, 3.6)) s.bar([p[0], lawn, p[1]], [p[0], high + 0.04, p[1]], 0.4, hex)
    return
  }
  const kind: Weave = b.k === 'net' ? 'net' : ({ 'chain-link': 'link', windscreen: 'screen', picket: 'picket', iron: 'iron', wood: 'boards', vinyl: 'boards' } as Record<string, Weave>)[b.m] ?? 'link'
  const color = s.paint(hex)
  const slim = kind === 'iron' || kind === 'link' || kind === 'screen' || kind === 'net'
  const post = kind === 'screen' ? '#2b2f2d' : slim ? (kind === 'link' ? '#a7adaa' : hex) : darker(hex, 0.08)
  for (const [p] of posts(line, kind === 'link' || kind === 'screen' || kind === 'net' ? 3 : 2.4)) s.bar([p[0], lawn - 0.05, p[1]], [p[0], high + (slim ? 0.03 : 0.07), p[1]], slim ? 0.065 : 0.11, post)
  let from = 0
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q] = [line[i], line[i + 1]]
    panels.add(p, q, lawn + (kind === 'boards' ? 0.03 : 0.06), high - (kind === 'picket' ? 0 : 0.02), kind, color, from)
    // The mesh of a windscreened fence shows over its screen.
    from += Math.hypot(q[0] - p[0], q[1] - p[1])
    const rails = kind === 'picket' ? [0.3, 0.75] : kind === 'iron' ? [0.12, 0.96] : kind === 'boards' ? [1] : [0.99]
    for (const k of rails) {
      const y = lawn + (high - lawn) * k
      s.bar([p[0], y, p[1]], [q[0], y, q[1]], slim ? 0.045 : 0.07, post)
    }
  }
}
/** Places along a line for its posts: at every corner, and between them no farther apart than `gap`. */
export function posts(line: XY[], gap: number): [XY, number][] {
  const out: [XY, number][] = []
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (long < 0.05) continue
    const n = Math.max(1, Math.round(long / gap))
    for (let k = i && out.length ? 1 : 0; k <= n; k++) out.push([[a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], long / n])
  }
  return out
}

/** The triangles of an outline that runs over many squares, each given to the square its middle is in. */
function cut(ring: XY[], holes: XY[][]) {
  const all = [ring, ...holes].flat()
  const out = new Map<string, XY[][]>()
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(
    ring.map(([x, z]) => new T.Vector2(x, z)),
    holes.map((h) => h.map(([x, z]) => new T.Vector2(x, z))),
  )) {
    const three = [all[i], all[j], all[k]]
    const [x, z] = [0, 1].map((n) => Math.floor((three[0][n] + three[1][n] + three[2][n]) / 3 / square))
    // A sliver thinner than a hair has no side to speak of.
    if (Math.abs(area(three)) < 1e-4) continue
    // Wound so that the upper side is the front.
    if (area(three) > 0) three.reverse()
    out.set(x + ':' + z, [...(out.get(x + ':' + z) ?? []), three])
  }
  return out
}
/** The square a thing belongs to, by its first corner. */
const seat = (flat: Flat) => Math.floor(flat[0] / 10 / square) + ':' + Math.floor(flat[1] / 10 / square)
/**
 * Paving as it is drawn. The aerial's warm light is taken out of the reading, for the sun here adds its
 * own, and what was read in the shade of a building or a tree is no darker than the same thing is in the
 * sun: asphalt a gray, concrete a paler one, crushed shell nearly white, and brick and pavers their own dusty color.
 * The sun here is a little pinker than the one in the photograph: the last figures turn a gray toward the yellow that
 * asphalt and concrete have there, so that the drawn street, and not its hex here, has the color that was read.
 */
export function laidAs(s: Paved, hex: string) {
  const rgb = [0, 1, 2].map((i) => part(hex, i))
  const grey = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11
  const spread = Math.max(...rgb) - Math.min(...rgb)
  const [dim, low, high, own] = s === 'asphalt' ? [1.035, 92, 179, Math.min(0.35, 9 / Math.max(1, spread))] : s === 'shell' ? [1.03, 150, 242, 0.6] : (s === 'brick' || s === 'paver') && spread > 24 ? [0.93, 70, 190, 0.86] : s === 'wood' || s === 'clay' || s === 'turf' || s === 'sand' ? [0.95, 70, 215, 1] : [0.98, 146, 226, 0.7]
  const light = clamp(grey * dim, low, high)
  const lean = s === 'asphalt' ? [0.989, 1, 0.972] : s === 'concrete' || s === 'shell' ? [0.988, 1, 1] : [1, 1, 1]
  return '#' + rgb.map((v, i) => Math.round(clamp((light + (v - grey) * own * (light / Math.max(grey, 40))) * lean[i], 0, 255)).toString(16).padStart(2, '0')).join('')
}
/**
 * The water of a pool: its own reading, for no two are one blue. Only a reading washed out by the glare on it is brought
 * back toward blue-green, and one that is browner than water can be, as leaves and mesh over it make it, as far as it must.
 */
export function poolTone(hex: string) {
  const own = [0, 1, 2].map((i) => part(hex, i))
  const pale = clamp((own[0] * 0.3 + own[1] * 0.59 + own[2] * 0.11 - 165) / 70, 0, 1)
  const toward = (k: number) => own.map((v, i) => v * (1 - k) + [74, 158, 166][i] * k)
  let k = 0.08 + 0.32 * pale
  while (k < 1 && (toward(k)[2] < toward(k)[0] + 14 || toward(k)[1] < toward(k)[0] + 14 || toward(k)[0] * 0.3 + toward(k)[1] * 0.59 + toward(k)[2] * 0.11 > 186)) k += 0.04
  return '#' + toward(Math.min(1, k)).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
}
/** A strip in paving, as much darker or paler than the slabs beside it as it is in the photograph. */
export function jointTone(s: Paved, slab: string, strip: string) {
  const laid = laidAs(s, slab)
  return '#' + [0, 1, 2].map((i) => Math.round(clamp((part(laid, i) * part(strip, i)) / Math.max(24, part(slab, i)), 24, 250)).toString(16).padStart(2, '0')).join('')
}
/** A bed, its reading brought to the light of the lawns beside it: the photograph sees much of its own shade in one. */
const bedTone = (k: Bed['k'], hex: string) => (k === 'groundcover' ? lighter(hex, 0.1) : k === 'mulch' ? lighter(hex, 0.08) : hex)
/** An outline with its long sides broken up and every point moved in by up to a hand, as a bed's edge runs. */
function ragged(ring: XY[]): XY[] {
  const way = area(ring) > 0 ? 1 : -1
  const out: XY[] = []
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const long = Math.hypot(q[0] - p[0], q[1] - p[1])
    out.push(p)
    const n = Math.min(24, Math.round(long / 0.9))
    for (let k = 1; k < n; k++) {
      const by = 0.13 * chance(Math.round(p[0] * 10), Math.round(p[1] * 10), k) * way
      out.push([p[0] + ((q[0] - p[0]) * k) / n - ((q[1] - p[1]) / long) * by, p[1] + ((q[1] - p[1]) * k) / n + ((q[0] - p[0]) / long) * by])
    }
  })
  return out
}
/**
 * The way most of an outline's sides run, as the slabs in it are laid: down a drive and across it. The first direction is
 * that of its greater length, and `from` and `size` say where it begins and how far it reaches each way.
 */
function lay(ring: XY[]) {
  let [c, s] = [0, 0]
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const [dx, dz] = [q[0] - p[0], q[1] - p[1]]
    const turn = Math.atan2(dz, dx) * 4
    c += (dx * dx + dz * dz) * Math.cos(turn)
    s += (dx * dx + dz * dz) * Math.sin(turn)
  })
  const reach = (way: XY) => {
    const along = ring.map((p) => p[0] * way[0] + p[1] * way[1])
    return [Math.min(...along), Math.max(...along)]
  }
  const turn = Math.atan2(s, c) / 4
  let way: XY = [Math.cos(turn), Math.sin(turn)]
  let [a, b] = [reach(way), reach([-way[1], way[0]])]
  if (b[1] - b[0] > a[1] - a[0]) {
    way = [-way[1], way[0]]
    ;[a, b] = [b, [-a[1], -a[0]]]
  }
  return { way, from: [a[0], b[0]], size: [a[1] - a[0], b[1] - b[0]] }
}
/** What is poured in slabs, how long about, in metres, and whether joints run down it too where it is wide enough. */
const poured: Partial<Record<Use, [long: number, wide: number]>> = { driveway: [3, 3.3], service: [4, 4], parking: [4.5, 4.5], plaza: [3.2, 3.2], patio: [3, 3], walk: [1.5, 0] }
/**
 * The slabs of a piece of concrete whose joints nobody traced. They are dressing: concrete is poured in slabs about so long
 * here, and where the joints of this drive lie is not known. A single drive has them across it only, a double one down its middle too.
 */
function slabsOf(u: Use, ring: XY[]): Slabs | undefined {
  const about = poured[u]
  if (!about) return
  const { way, from, size } = lay(ring)
  const n = 0.86 + 0.34 * chance(Math.round(ring[0][0] * 10), Math.round(ring[0][1] * 10), 51)
  const [long, wide] = about.map((v, k) => (v && size[k] > v * (k ? 1.4 : 1.2) ? size[k] / Math.round(size[k] / v / (k ? 1 : n)) : 0))
  return { x: way[0] * from[0] - way[1] * from[1], z: way[1] * from[0] + way[0] * from[1], way, long, wide }
}
/** The middle of the sunlit sidewalks on the aerial. */
const sidewalk = '#d5ceb9'
/** How far apart the joints of a sidewalk are, in metres. */
const flag = 1.5
/**
 * Slabs of concrete, four by four, each a shade off the next, with the thin dark joints between them: a picture laid over what lies
 * flat, so that the joints of the whole island cost no triangle, and grow faint and are gone where they are finer than a pixel.
 */
function slabPicture() {
  const [many, side] = [4, fine * 4]
  const data = new Uint8Array(side * side * 4)
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const edge = Math.min(...[i, j].map((v) => Math.min(v % fine, fine - 1 - (v % fine))))
      const tone = 0.955 + 0.045 * chance(Math.floor(i / fine), Math.floor(j / fine), 52)
      data.fill(Math.round(255 * tone * (edge < 1 ? 0.74 : edge < 2 ? 0.92 : edge < 5 ? 0.985 : 1)), (j * side + i) * 4, (j * side + i) * 4 + 3)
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
/**
 * The color of a street at its corners: its own, and where it meets another street the middle of the two, so that one
 * shades over into the next and no wedge of one points into the other. The corners of two outlines that meet lie together.
 */
function meeting(streets: { ring: XY[]; holes: XY[][]; color: string; soft: boolean }[]) {
  const cells = new Map<number, [XY, number][]>()
  const cell = (p: XY, i = 0, j = 0) => (Math.floor(p[0]) + i + 32768) * 65536 + Math.floor(p[1]) + j + 32768
  streets.forEach(({ ring, soft }, n) => {
    if (!soft) return
    for (const p of ring) {
      const here = cells.get(cell(p))
      if (here) here.push([p, n])
      else cells.set(cell(p), [[p, n]])
    }
  })
  return streets.map(({ ring, holes, color, soft }, n) => {
    const own = new Map<XY, string>([ring, ...holes].flat().map((p) => [p, color]))
    if (soft)
      for (const p of ring) {
        const met = new Set<number>()
        for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const [q, m] of cells.get(cell(p, i, j)) ?? []) if (m !== n && Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.4) met.add(m)
        if (met.size) own.set(p, '#' + [0, 1, 2].map((k) => Math.round([...met].reduce((sum, m) => sum + part(streets[m].color, k), part(color, k)) / (met.size + 1)).toString(16).padStart(2, '0')).join(''))
      }
    return own
  })
}
/** Fallen oak leaves and sand, as they gather along the edge of a street. */
const litter = '#84704f'
/** What is laid on one square of the island, or stands on it, once a view has come near enough to want it. */
class Plot {
  /** Each thing in turn, as what puts it on a sheet. */
  readonly lying: ((flat: Sheet, water: Sheet) => void)[] = []
  readonly standing: ((s: { frame: Sheet; panels: Panels; screens: Sheet }) => void)[] = []
  laid = false
  stood = false
  /** The ground it covers, in cells of 50 m: a curb runs on past the square it begins in. */
  private cells = new Map<number, XY>()
  /** Adds the ground from one corner to the one across from it, in decimetres. */
  private cover(x0: number, z0: number, x1: number, z1: number) {
    for (let i = Math.floor(Math.min(x0, x1) / 500); i <= Math.floor(Math.max(x0, x1) / 500); i++)
      for (let j = Math.floor(Math.min(z0, z1) / 500); j <= Math.floor(Math.max(z0, z1) / 500); j++) {
        const key = (i + 2048) * 4096 + j + 2048
        if (!this.cells.has(key)) this.cells.set(key, [i * 50 + 25, j * 50 + 25])
      }
  }
  /** Adds what a line passes over, or with `whole` all that an outline spans. */
  over(flat: Flat, whole = false) {
    if (whole) {
      let [west, north, east, south] = [Infinity, Infinity, -Infinity, -Infinity]
      for (let i = 0; i + 1 < flat.length; i += 2) {
        west = Math.min(west, flat[i])
        east = Math.max(east, flat[i])
        north = Math.min(north, flat[i + 1])
        south = Math.max(south, flat[i + 1])
      }
      this.cover(west, north, east, south)
    } else for (let i = 0; i + 1 < flat.length; i += 2) this.cover(flat[i], flat[i + 1], flat[i + 2] ?? flat[i], flat[i + 3] ?? flat[i + 1])
    return this
  }
  /** How far the nearest of it that a view shows lies from the middle of that view, with room to pan; nothing where it shows none. */
  near(frame: Frame, centre: T.Vector3) {
    let least: number | undefined
    for (const [x, z] of this.cells.values()) {
      const away = Math.hypot(x - centre.x, z - centre.z)
      if ((least === undefined || away < least) && framed(frame, x - centre.x, z - centre.z, 60)) least = away
    }
    return least
  }
}
/** How long the squares that a view has newly come to may keep one frame waiting, in milliseconds, where drawing it takes no longer. The rest are made in the next. */
const patience = 40
/**
 * The ground's meshes, a set to each square of the island: what lies flat, and what stands up from it (fences, walls,
 * cages), drawn only in a close view. A square is made the first time a view takes it in (`detail`): all of them
 * together would keep the first picture waiting.
 */
/** Squares of close ground, fetched as a view reaches them. */
export type GroundTiles = {
  keys: string[]
  load: (key: string) => Promise<GroundTile>
  ready?: () => void
}
export function yards(data: Grounds, tiles?: GroundTiles, extraCars: number[] = []) {
  const group = new T.Group()
  group.name = 'Yards'
  const plots = new Map<string, Plot>()
  const plot = (key: string) => plots.get(key) ?? (plots.set(key, new Plot()), plots.get(key)!)
  /** Adds to what lies on the square an outline begins in, and to what stands there. */
  const lie = (of: Flat, lay: (flat: Sheet, water: Sheet) => void, whole = false) => void plot(seat(of)).over(of, whole).lying.push(lay)
  const up = (of: Flat, stand: (s: { frame: Sheet; panels: Panels; screens: Sheet }) => void) => void plot(seat(of)).over(of).standing.push(stand)
  // The streets: asphalt from curb to curb, a gutter and a curb along it, and the walk behind.
  // The aerial was taken a strip at a time, so one street reads a shade off the next where they meet. Each asphalt street keeps a third of what sets it apart.
  const tar = data.roads.filter((r) => r.s === 'asphalt')
  const usual = [0, 1, 2].map((i) => tar.reduce((n, r) => n + part(r.c, i), 0) / Math.max(1, tar.length))
  const evened = (s: Paved, c: string, own?: 1) => (s === 'asphalt' && !own ? '#' + usual.map((u, i) => Math.round(u + (part(c, i) - u) * 0.34).toString(16).padStart(2, '0')).join('') : c)
  const streets = data.roads.map(({ c, s, r, h, o }) => ({ ring: open(r), holes: (h ?? []).map(open), color: laidAs(s, evened(s, c, o)), soft: s === 'asphalt', made: number(made[s] ?? 'asphalt') }))
  const corners = meeting(streets)
  const held = new Set<string>()
  const fetching = new Set<string>()
  const arrived = new Map<string, GroundTile>()
  let extraLaid = false
  let roadsLaid = false
  function take(key: string, tile: GroundTile) {
    if (held.has(key)) return
    if (!roadsLaid) {
      arrived.set(key, tile)
      return
    }
    parcel(tile)
    held.add(key)
  }
  /** Gives the streets and walks, which every view needs, to their squares. */
  function parcelRoads() {
    streets.forEach(({ ring, holes, made }, n) => {
      for (const [key, part] of cut(ring, holes)) {
        plot(key).over(part.flat(2).map((v) => v * 10), true).lying.push((flat) => {
          for (const three of part) flat.level(three, levels.road, three.map((p) => corners[n].get(p)!), made)
        })
      }
    })
  }
  function parcelWalks(from: { walks?: Grounds['walks'] }) {
    for (const { w, c, p } of from.walks ?? []) lie(p, (flat) => flat.ribbon(open(p), w / 10, levels.sidewalk, laidAs('concrete', c ?? sidewalk), number('concrete'), flag))
  }
  /** Gives every thing on the ground to its square. */
  function parcel(from: Grounds | GroundTile) {
    // Most curbs here are low and gray with age: a line a hand wide that hardly differs from the street, paler in one stretch than
    // in the next, and on the street beside it a soft edge of sand and fallen leaves. The street lies on the right of each line.
    from.kerbs.forEach((line, n) => {
      lie(line, (flat) => {
        const points = open(line)
        const street = streets[from.beside?.[n] ?? -1]
        const color = street?.color ?? laidAs('asphalt', '#b1a994')
        if (street) flat.verge(points, 0.55, levels.road + 0.004, mixed(color, litter, 0.42), color, street.made)
        flat.ribbon(points, 0.13, levels.road + 0.09, mixed(color, '#c9c6b8', 0.2 + 0.5 * chance(line[0], line[1], 53)), number('concrete'))
      })
    })
    for (const { c, w, p } of from.gutters ?? []) lie(p, (flat) => flat.ribbon(open(p), w / 100, levels.gutter, laidAs('concrete', c), number('concrete')))
    parcelWalks(from)
    for (const { c, p } of from.marks ?? [])
      for (let i = 0; i + 4 < p.length; i += 5) {
        const [x, z, dx, dz, w] = p.slice(i, i + 5).map((v) => v / 100)
        lie([x * 10, z * 10, (x + dx) * 10, (z + dz) * 10], (flat) => flat.ribbon([[x, z], [x + dx, z + dz]], w, levels.road + 0.016, c))
      }
    for (const { c, r } of from.arrows ?? []) lie(r, (flat) => flat.flat(open(r), [], levels.road + 0.016, c))
    for (const { u, s, c, r, h, j, x, o } of from.paving) {
      lie(r, (flat) => {
        const ring = open(r),
          level = o ? levels.over : (s === 'concrete' && aprons[u]) || (levels[u] ?? 0.58)
        if (s === 'concrete' && !j && !o) flat.slabs = slabsOf(u, ring)
        flat.flat(ring, (h ?? []).map(open), level, laidAs(s, c), number(made[s] ?? 'concrete'))
        flat.slabs = undefined
        // Where a sidewalk runs on over a drive of concrete, only a joint on either side of it shows.
        for (const line of x ?? []) flat.ribbon(open(line), 0.05, level + 0.002, darker(laidAs(s, c), 0.24), number('concrete'))
        // The strips between its slabs, a hair above it. One finer than a pixel in the nearest view is not worth its triangles.
        for (const strip of j ?? []) for (const line of strip.l) flat.ribbon(open(line), Math.max(0.09, strip.w / 100), level + 0.006, jointTone(s, c, strip.c), number(strip.w > 25 ? made[s] ?? 'concrete' : 'gravel'))
      }, true)
    }
    // The beds that were traced: bare mulch or stone, or what grows over the ground, its edge a little ragged.
    for (const { k, c, r, h, p, n = 0, o } of from.beds ?? []) {
      lie(r, (flat) => {
        const ring = open(r)
        const stuff = number(k === 'groundcover' ? 'grass' : k === 'sand' ? 'sand' : 'gravel')
        if (o) {
          // A worn patch has no edge: it shades over into what is round it.
          const outline = ragged(ring)
          const inner = inward(ring, Math.min(1.2, Math.sqrt(Math.abs(area(ring))) * 0.14))
          const good = Math.abs(area(inner)) > Math.abs(area(ring)) * 0.2 && Math.sign(area(inner)) === Math.sign(area(ring))
          const [out, own] = [bedTone(o.k, o.c), bedTone(k, c)]
          flat.flat(outline, good ? [inner] : [], 0.54 + n * 0.0012, good ? mixed(out, own, 0.12) : mixed(out, own, 0.6), stuff, own)
          if (good) flat.flat(inner, [], 0.54 + n * 0.0012, own, stuff)
          return
        }
        flat.flat(ragged(ring), (h ?? []).map(open), 0.54, bedTone(k, c), stuff)
        // Under shrubs that touch there is shade and fallen leaf, and the mulch shows as a rim two hands wide.
        const under = p && !h ? inward(ring, 0.3) : []
        if (under.length > 2 && Math.sign(area(under)) === Math.sign(area(ring)) && Math.abs(area(under)) > Math.abs(area(ring)) * 0.3 && Math.abs(area(under)) < Math.abs(area(ring))) flat.flat(under, [], 0.5445, mixed(bedTone(k, c), shade, 0.6), number('grass'))
      }, true)
    }
    // Mulch, brown and a little uneven from one house to the next, under whatever paving crosses it, and by the wall in the shade of the shrubs.
    for (let i = 0, at = from.planting?.strips ?? []; i + 7 < at.length; i += 8) {
      const strip = at.slice(i, i + 8)
      lie(strip, (flat) => {
        const [a, b, c, d] = open(strip)
        flat.fade(a, b, c, d, 0.545, shade, mulch[Math.floor(chance(strip[0], strip[1], 6) * mulch.length)], number('gravel'))
      })
    }
    for (const p of from.pools) {
      lie(p.r, (flat, water) => pool(water, flat, p))
      const { g: caged } = p
      if (!caged) continue
      plot(seat(p.r)).over(caged.r)
      up(p.r, ({ frame, screens }) => cage(frame, screens, caged))
      // No grass grows in a cage: its deck runs to its foot, under whatever of it was seen.
      lie(p.r, (flat) => flat.flat(open(caged.r), [], levels.patio - 0.007, laidAs(caged.s ?? 'concrete', caged.c ?? p.d ?? coping), number(made[caged.s ?? 'concrete'] ?? 'concrete')))
    }
    for (const { c, p } of from.stalls)
      for (const bay of p) lie(bay, (flat) => flat.ribbon(open(bay), 0.11, 0.614, c))
    // A hand over the roof the lidar measured, which rises and falls by as much.
    for (const { c, p, cars = [] } of from.decks ?? []) {
      for (let i = 0; i + 5 < p.length; i += 6) {
        const [x0, z0, h0, x1, z1, h1] = p.slice(i, i + 6).map((v) => v / 10)
        const long = Math.hypot(x1 - x0, z1 - z0)
        const [ax, az] = [((z1 - z0) / long) * 0.06, (-(x1 - x0) / long) * 0.06]
        const [low, high] = [lawn + h0 + 0.08, lawn + h1 + 0.08]
        up([p[i], p[i + 1], p[i + 3], p[i + 4]], ({ frame }) => frame.quad([x0 - ax, low, z0 - az], [x1 - ax, high, z1 - az], [x1 + ax, high, z1 + az], [x0 + ax, low, z0 + az], c))
      }
      for (let i = 0; i + 5 < cars.length; i += 6) {
        up([cars[i], cars[i + 1]], ({ frame }) => standCar((a, b, d, hex) => frame.tri(a, b, d, hex), cars[i] / 10, cars[i + 1] / 10, lawn + cars[i + 5] / 10 + 0.05, cars[i + 2], cars[i + 3], paintOf(cars[i + 4])))
      }
    }
    for (const b of from.barriers) if (b.k !== 'hedge' && b.k !== 'seawall' && b.p.length >= 4) up(b.p, ({ frame, panels }) => stand(frame, panels, b))

    // White pillars, each under a cap of its own, and the little roofs on four posts over a gate.
    for (const { c, p } of from.pillars ?? [])
      for (let i = 0; i + 4 < p.length; i += 5) {
        const [x, z, high, wide] = p.slice(i, i + 4).map((v) => v / 10)
        up([p[i], p[i + 1]], ({ frame }) => {
          frame.block(x, z, wide, lawn, lawn + high - 0.09, c, p[i + 4], number('stucco'))
          frame.block(x, z, wide + 0.12, lawn + high - 0.09, lawn + high, lighter(c, 0.3), p[i + 4])
        })
      }
    for (const { c, r, h } of from.gateways ?? []) {
      up(r, ({ frame }) => {
        const [ring, top] = [open(r), lawn + h / 10]
        for (const [x, z] of inward(ring, 0.24)) frame.block(x, z, 0.24, lawn, top - 0.2, c, 0, number('stucco'))
        frame.flat(ring, [], top, lighter(c, 0.3))
        frame.band(ring, top - 0.24, top, c)
      })
    }

    for (let i = 0, cars = from.cars ?? []; i + 4 < cars.length; i += 5) {
      up([cars[i], cars[i + 1]], ({ frame }) => standCar((a, b, c, hex) => frame.tri(a, b, c, hex), cars[i] / 10, cars[i + 1] / 10, levels.driveway, cars[i + 2], cars[i + 3], paintOf(cars[i + 4])))
    }
  }
  function parcelCars(cars: number[]) {
    for (let i = 0; i + 4 < cars.length; i += 5) {
      up([cars[i], cars[i + 1]], ({ frame }) => standCar((a, b, c, hex) => frame.tri(a, b, c, hex), cars[i] / 10, cars[i + 1] / 10, levels.driveway, cars[i + 2], cars[i + 3], paintOf(cars[i + 4])))
    }
  }
  /** The squares a view takes in, with a neighbour's margin: a fence seated in the next square may still stand in this one. */
  function wanted(frame?: Frame, centre?: T.Vector3) {
    if (!tiles) return []
    if (!frame || !centre) return tiles.keys
    const keys = new Set<string>()
    for (const key of tiles.keys) {
      const [i, j] = key.split('_').map(Number)
      const x = (i + 0.5) * square,
        z = (j + 0.5) * square
      if (framed(frame, x - centre.x, z - centre.z, square + 60)) {
        // Three squares of margin: a close crop can take in ground whose square begins next door,
        // and a pan should find the next square already fetched.
        for (const di of [-3, -2, -1, 0, 1, 2, 3]) for (const dj of [-3, -2, -1, 0, 1, 2, 3]) keys.add(i + di + '_' + (j + dj))
      }
    }
    return [...keys].filter((key) => tiles.keys.includes(key))
  }
  function pull(keys: string[]) {
    if (!tiles) return
    for (const key of keys) {
      if (held.has(key) || fetching.has(key)) continue
      fetching.add(key)
      tiles.load(key).then(
        (tile) => {
          fetching.delete(key)
          if (held.has(key)) return
          take(key, tile)
          tiles.ready?.()
        },
        () => fetching.delete(key),
      )
    }
  }

  let distant: T.Mesh | undefined
  /** For the view of the whole island, one sheet of what is broad enough to be seen from there, its curves as fine as its pixels. */
  function spread() {
    const far = new Sheet()
    for (const { c, s, r, h, o } of data.roads) far.flat(eased(open(r), coarse, true), (h ?? []).map((hole) => eased(open(hole), coarse, true)), levels.road, laidAs(s, evened(s, c, o)))
    for (const { w, c, p } of data.walks) far.ribbon(eased(open(p), coarse), w / 10, levels.sidewalk, laidAs('concrete', c ?? sidewalk))
    for (const { u, s, c, r, h } of data.paving) if (Math.abs(area(open(r))) > small) far.flat(eased(open(r), coarse, true), (h ?? []).map((hole) => eased(open(hole), coarse, true)), levels[u] ?? 0.58, laidAs(s, c))
    for (const { k, c, r } of data.beds ?? []) if (Math.abs(area(open(r))) > small) far.flat(eased(open(r), coarse, true), [], 0.54, bedTone(k, c))
    for (const p of data.pools) if (p.r.length >= 6) far.flat(eased(open(p.r), coarse, true), [], 0.645, poolTone(p.c))
    const m = new T.Mesh(far.geometry(), plain)
    m.receiveShadow = true
    m.renderOrder = 0.25
    m.raycast = () => {}
    group.add(m)
    return m
  }

  const matt = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  const wet = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { kept: true })
  const slabs = slabPicture()
  const level = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map: slabs }), { flat: true })
  // From as far off as the whole island a covering is finer than a pixel, and only its tone is left.
  const plain = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const woven = new T.MeshLambertMaterial({ vertexColors: true, ...sheer })
  woven.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 weave;\nvarying vec3 vWeave;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWeave = weave;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWeave;').replace('#include <color_fragment>', '#include <color_fragment>' + see)
  }
  woven.customProgramCacheKey = () => 'atlas-fences'
  const netting = new T.MeshLambertMaterial({ vertexColors: true, opacity: 0.45, ...sheer })
  const flats: { whole: T.Mesh; near: T.Group }[] = [],
    uprights: T.Group[] = [],
    casting: T.Group[] = []
  let near = false,
    waiting = false
  /** Makes what lies on a square: whole for the view of the island, and in patches for a close one, where only those in sight are drawn. */
  function lay(of: Plot) {
    of.laid = true
    const [flat, water] = [new Sheet(true), new Sheet()]
    for (const thing of of.lying.splice(0)) thing(flat, water)
    for (const [sheet, material] of [[flat, level], [water, wet]] as const) {
      if (sheet.empty) continue
      const m = new T.Mesh(sheet.geometry(), material)
      m.receiveShadow = true
      // Drawn after what stands on it and before the land under it: what a crown or a roof hides of it is then not shaded.
      m.renderOrder = 0.25
      const pieces = patched(m)
      group.add(thinned(m), pieces)
      flats.push({ whole: m, near: pieces })
    }
  }
  /** Makes what stands on a square. */
  function raise(of: Plot) {
    of.stood = true
    const [frame, panels, screens] = [new Sheet(), new Panels(), new Sheet()]
    for (const thing of of.standing.splice(0)) thing({ frame, panels, screens })
    const g = new T.Group()
    if (!frame.empty) {
      const m = new T.Mesh(frame.geometry(), matt)
      m.castShadow = m.receiveShadow = true
      const pieces = patched(m)
      casting.push(pieces)
      g.add(pieces)
    }
    if (!panels.empty) {
      const m = new T.Mesh(panels.geometry(), woven)
      m.renderOrder = 2
      g.add(patched(m))
    }
    if (!screens.empty) {
      const m = new T.Mesh(screens.geometry(), netting)
      m.renderOrder = 2
      g.add(m)
    }
    g.visible = near
    group.add(g)
    uprights.push(g)
  }
  // No square is made yet, but what each will be drawn with is known, so that its shaders are ready when a view comes close.
  const primer = new T.Mesh(new T.BufferGeometry(), [level, wet, matt, woven, netting])
  primer.visible = false
  primer.raycast = () => {}
  group.add(primer)
  /** Makes the squares a view wants and has not had, the nearest first, until `most` milliseconds are gone. Says whether it made any, and leaves in `waiting` whether some are still to be made. */
  function make(close: boolean, most: number, frame?: Frame, centre?: T.Vector3) {
    if (!roadsLaid) {
      parcelRoads()
      roadsLaid = true
      if (!tiles) parcel(data)
      for (const [key, tile] of arrived) take(key, tile)
      arrived.clear()
    }
    if (tiles) {
      // A square laid before its tile arrives would keep only the roads: later paint, walks and
      // drives would be added to a plot already marked made, and never drawn.
      const need = wanted(frame, centre)
      pull(need)
      if (need.some((key) => !held.has(key))) {
        waiting = true
        return false
      }
      if (!extraLaid) {
        parcelCars(extraCars)
        extraLaid = true
      }
    }
    const wants = (p: Plot) => (!p.laid && p.lying.length > 0) || (close && !p.stood && p.standing.length > 0)
    const next: { p: Plot; away: number }[] = []
    for (const p of plots.values()) {
      const away = !wants(p) ? undefined : frame && centre ? p.near(frame, centre) : 0
      if (away !== undefined) next.push({ p, away })
    }
    next.sort((a, b) => a.away - b.away)
    const from = performance.now()
    let made = 0
    for (const { p } of next) {
      if (made && performance.now() - from > most) break
      if (!p.laid) lay(p)
      if (close && !p.stood) raise(p)
      made++
    }
    waiting = made < next.length
    return made > 0
  }
  return {
    group,
    /** What stands up, in patches, whose shadows the scene may limit to its view (patches.ts). */
    casting,
    /** The outlines of all of it, in scene metres: nothing is planted on them by rule, nor in the places whose beds were traced. */
    covered: [...(data.traced ?? []).map(open), ...((data as Grounds & { hold?: Flat[] }).hold ?? data.paving.filter((p) => p.s !== 'turf').map((p) => p.r)).map(open), ...data.pools.map((p) => inward(open(p.r), -0.4))],
    /**
     * Fences, walls and cages are thinner than a pixel over a wide view, and are drawn only in a close one. Of what lies
     * flat, only what is wide enough to show at `sharp` pixels to the metre is drawn. The squares that `frame` shows round
     * `centre` are made if they were not yet, as many as a frame has time for, the more the longer the last one took (`cost`, in
     * milliseconds): while `waiting` says some are left, ask again. Without a frame all of them are made at once. True
     * when what throws a shadow changed.
     */
    /** Starts fetching the squares a view will want, without waiting to draw them. */
    prefetch(frame?: Frame, centre?: T.Vector3) {
      if (tiles) pull(wanted(frame, centre))
    },
    detail(close: boolean, sharp = Infinity, frame?: Frame, centre?: T.Vector3, cost = 0) {
      const far = !close && sharp < afar
      if (far) distant ??= spread()
      const more = far ? (waiting = false) : make(close, frame ? Math.max(patience, cost) : Infinity, frame, centre)
      // Until the squares a nearer view wants have arrived, the sheet drawn from afar stays up.
      const holding = !far && !!tiles && flats.length === 0
      if (holding) distant ??= spread()
      if (distant) distant.visible = far || holding
      for (const f of flats) {
        ;(close ? f.near : f.whole).userData.thin(sharp)
        f.whole.visible = !close && !far
        f.near.visible = close
      }
      if (close === near) return close && more
      near = close
      for (const g of uprights) g.visible = close
      return true
    },
    /** Whether the view last asked for takes in squares that are still to be made. */
    get waiting() {
      return waiting
    },
    dispose() {
      group.traverse((o) => o instanceof T.Mesh && o.geometry.dispose())
      matt.dispose()
      wet.dispose()
      level.dispose()
      slabs.dispose()
      plain.dispose()
      woven.dispose()
      netting.dispose()
    },
  }
}

/** The greens of the shrubs people here plant along a house, by the number each has in scripts/bedded.mjs: a plain hedge plant, a dark glossy one, a bright yellow green, a gray green, a coppery one, a deep one, and a loose olive grass. */
const leaves = ['#68773f', '#5a6b3c', '#7f8d4a', '#7a8259', '#777347', '#536440', '#9a9562']
/** The leaves of the form a shrub is drawn with thin out toward its rim: so much larger it covers the ground its reach says. */
const leafy = 1.32
/** The shrubs of the beds along the houses, for the greenery to plant (flora.ts). */
export function bedding({ shrubs }: NonNullable<Grounds['planting']>): Plant[] {
  const out: Plant[] = []
  for (let i = 0; i + 4 < shrubs.length; i += 5) {
    const [x, z, tall, size] = shrubs.slice(i, i + 4).map((v) => v / 10)
    out.push({ kind: 'shrub', x, z, size: size * leafy, tall, green: leaves[shrubs[i + 4]] ?? leaves[0], turn: chance(shrubs[i], shrubs[i + 1], 4) * Math.PI * 2, tone: chance(shrubs[i], shrubs[i + 1], 5) })
  }
  return out
}
/** The hedges of the survey, cut into lengths for the greenery to plant (flora.ts). */
export function hedgerows(list: Barrier[], longest = 4): Plant[] {
  const out: Plant[] = []
  for (const b of list) {
    if (b.k !== 'hedge') continue
    const line = open(b.p)
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, c] = [line[i], line[i + 1]]
      const long = Math.hypot(c[0] - a[0], c[1] - a[1])
      if (long < 0.3) continue
      const n = Math.max(1, Math.ceil(long / longest))
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n
        const [x, z] = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]
        out.push({ kind: 'hedge', x, z, size: long / n + 0.12, tall: b.t / 10, wide: (b.w ?? 9) / 10, ...(b.g ? { green: b.g } : {}), turn: -Math.atan2(c[1] - a[1], c[0] - a[0]), tone: chance(Math.round(x * 10), Math.round(z * 10), 3) })
      }
    }
  }
  return out
}

/**
 * The colour of the grass over the whole island as one small picture, a texel to a cell of the
 * survey, for the land to be drawn with: no lawn is quite its neighbour's green. Cells where no
 * grass was read take the tone of those round them.
 */
export function lawnTones(lawns: NonNullable<Grounds['lawns']>, base: string) {
  const { across, down, tones } = lawns
  const n = across * down
  const values = new Float32Array(n * 3),
    known = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    if (tones[i * 3] === '.') continue
    const r = (tones.charCodeAt(i * 3) - 48) * 4,
      g = (tones.charCodeAt(i * 3 + 1) - 48) * 4
    // Browner than any lawn on the island is not grass: it is sand, or the shallows over it at the edge of the bay.
    if (r > g * 1.07) continue
    known[i] = 1
    values[i * 3] = r
    values[i * 3 + 1] = g
    values[i * 3 + 2] = (tones.charCodeAt(i * 3 + 2) - 48) * 4
  }
  const usualTone = [0, 1, 2].map((k) => part(base, k))
  // Spread the read tones into the cells beside them, a ring at a time.
  const beside = [-1, 1, -across, across]
  for (let round = 0; round < 6; round++) {
    const next: number[] = []
    for (let i = 0; i < n; i++) {
      if (known[i]) continue
      let [count, r, g, b] = [0, 0, 0, 0]
      for (const by of beside) {
        const j = i + by
        if (j < 0 || j >= n || !known[j]) continue
        count++
        r += values[j * 3]
        g += values[j * 3 + 1]
        b += values[j * 3 + 2]
      }
      if (count) next.push(i, r / count, g / count, b / count)
    }
    for (let k = 0; k < next.length; k += 4) {
      known[next[k]] = 1
      for (let c = 0; c < 3; c++) values[next[k] * 3 + c] = next[k + 1 + c]
    }
  }
  // The photograph was taken in January, when the grass is dun. What it tells is how each lawn differs from
  // the next: a lawn is drawn in the map's own green, moved toward dry, dark or lush as it was from the usual.
  const usual = [0, 1, 2].map((k) => {
    let sum = 0,
      count = 0
    for (let i = 0; i < n; i++) if (known[i]) (sum += values[i * 3 + k]), count++
    return count ? sum / count : 1
  })
  const data = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    data[i * 4 + 3] = 255
    if (!known[i]) {
      for (let k = 0; k < 3; k++) data[i * 4 + k] = clamp(Math.round(usualTone[k]), 0, 255)
      continue
    }
    const mean = (values[i * 3] / usual[0] + values[i * 3 + 1] / usual[1] + values[i * 3 + 2] / usual[2]) / 3
    const light = Math.pow(mean, 0.55)
    for (let k = 0; k < 3; k++) data[i * 4 + k] = clamp(Math.round(usualTone[k] * clamp(light * Math.pow(values[i * 3 + k] / usual[k] / mean, 0.9), 0.62, 1.3)), 0, 255)
  }
  const map = new T.DataTexture(data, across, down, T.RGBAFormat, T.UnsignedByteType)
  map.magFilter = map.minFilter = T.LinearFilter
  map.colorSpace = T.SRGBColorSpace
  map.needsUpdate = true
  return map
}

/** The grain of the grass, about 1: three sizes of soft spots, the coarse ones also a little drier or greener. */
const turf = /* glsl */ `
float lawnHash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1137));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float lawnSpot(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(lawnHash(i), lawnHash(i + vec2(1.0, 0.0)), f.x), mix(lawnHash(i + vec2(0.0, 1.0)), lawnHash(i + 1.0), f.x), f.y) - 0.5;
}
vec3 turf(vec2 at) {
  float pixel = max(length(dFdx(at)), length(dFdy(at)));
  vec2 p = at + 4000.0;
  float patches = (lawnSpot(p / 9.7) * 0.45 + lawnSpot(p.yx / 2.9 + p * 0.13) * 0.55) * (1.0 - smoothstep(1.0, 3.0, pixel));
  // What is finer than a pixel is not worked out at all.
  float tufts = 0.0, blades = 0.0;
  if (pixel < 0.8) tufts = lawnSpot(p.yx / 0.62 + p * 0.21) * (1.0 - smoothstep(0.2, 0.7, pixel));
  if (pixel < 0.3) blades = lawnSpot(p * mat2(0.8, 0.6, -0.6, 0.8) / 0.19) * (1.0 - smoothstep(0.08, 0.3, pixel));
  float light = 1.0 + 0.15 * patches + 0.2 * tufts + 0.34 * blades;
  return vec3(1.0 + 0.24 * patches + 0.05 * tufts, 1.0, 1.0 - 0.08 * patches) * light;
}
`

/**
 * Lays the surveyed greens over the land: the grass takes the tone of its own part of the island,
 * and keeps the mottle it is drawn with. Close to, it has the grain of turf: blades, tufts and worn patches, each let go of
 * as it grows finer than a pixel, so that nothing shimmers. The seawall and its cap are left as they are. Earlier
 * years draw their own land, and the Village, which keeps today's ground under its earlier streets, the plain green it had.
 */
export function lawned(terrain: T.Mesh, lawns: NonNullable<Grounds['lawns']>) {
  const tones = { value: lawnTones(lawns, '#929b68') }
  const frame = { value: new T.Vector4(lawns.west, lawns.north, 1 / (lawns.size * lawns.across), 1 / (lawns.size * lawns.down)) }
  const material = terrain.material as T.MeshLambertMaterial
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { lawnTones: tones, lawnFrame: frame, lawnToday: shared.atlasToday })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLawn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLawn = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLawn;\nuniform sampler2D lawnTones;\nuniform vec4 lawnFrame;\nuniform float lawnToday;\n' + turf)
      .replace(
        '#include <color_fragment>',
        `float lawnGrass = step(abs(vLawn.y - 0.5), 0.004) * lawnToday;
vec3 lawnTone = texture2D(lawnTones, (vLawn.xz - lawnFrame.xy) * lawnFrame.zw).rgb;
diffuseColor.rgb *= mix(vColor.rgb, lawnTone * turf(vLawn.xz), lawnGrass);`,
      )
  }
  material.customProgramCacheKey = () => 'atlas-lawns'
  material.needsUpdate = true
  // Let go of with the land it is laid on.
  terrain.geometry.addEventListener('dispose', () => tones.value.dispose())
}
