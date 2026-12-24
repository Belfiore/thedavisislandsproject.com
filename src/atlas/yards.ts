// The ground between the buildings, today: driveways, walks, patios and parking in their real
// outlines and colours, swimming pools with their coping and their screened cages, painted
// stalls, and the fences and walls round them. All of it was read off the aerial photograph and
// the lidar (data/scene/grounds-2026.json, barriers-2026.json). What is drawn on it here, a
// pool's coping, the posts of a fence, the frame of a cage, is the ordinary make of such a thing.
import * as T from 'three'
import type { Barrier, Bed, Flat, Grounds, Paved, Pool } from '../content/grounds'
import { chance, type Plant } from './flora'
import { paintOf, standCar } from './cars'
import { patched, thinned } from './patches'
import { shared, surfaced } from './surface'
import { stuffs, type Finish } from './street/parts'

type XY = [number, number]
type P = [number, number, number]
/** The level of the lawns, and of what lies on them: each a finger over the last, so none fights another for one depth. */
const lawn = 0.5
/** What lies under shrubs that have grown together. */
const shade = '#4d5a37'
/** Pine bark and shredded hardwood, a season old. */
const mulch = ['#7a6450', '#83694f', '#6f5d4c', '#8a7258', '#76614f']
const levels = { patio: 0.56, 'pool-deck': 0.565, court: 0.57, plaza: 0.575, service: 0.58, parking: 0.585, driveway: 0.6, walk: 0.615, sidewalk: 0.609, road: 0.63, over: 0.634, gutter: 0.642 }
const made: Record<Paved, Finish> = { concrete: 'concrete', paver: 'paver', asphalt: 'asphalt', gravel: 'gravel', shell: 'concrete', brick: 'paver', tile: 'paver', wood: 'wood', sand: 'sand', turf: 'grass', clay: 'sand' }
/** The side of the squares the ground is cut into, in metres: a square out of the view costs nothing. */
const square = 400
/** How far the outlines drawn for the whole island may lie from the true ones, and the least area worth drawing there, in metres. */
const [coarse, small] = [1.2, 20]
/** Below so many pixels to the metre the ground is drawn for the whole island. */
const afar = 0.65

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

/** Gathers the triangles of one square: place, normal, colour, and what each is made of. */
class Sheet {
  positions: number[] = []
  normals: number[] = []
  shades: number[] = []
  stuff: number[] = []
  private paints = new Map<string, T.Color>()
  private put(p: P, n: P, c: T.Color, made: number) {
    this.positions.push(...p)
    this.normals.push(...n)
    this.shades.push(c.r, c.g, c.b)
    this.stuff.push(made)
  }
  paint(hex: string) {
    let c = this.paints.get(hex)
    if (!c) this.paints.set(hex, (c = new T.Color(hex)))
    return c
  }
  tri(a: P, b: P, c: P, hex: string, made = 0) {
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n: P = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    const l = Math.hypot(...n) || 1
    const out: P = [n[0] / l, n[1] / l, n[2] / l]
    const paint = this.paint(hex)
    for (const p of [a, b, c]) this.put(p, out, paint, made)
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
      for (const at of up ? [i, j, k] : [i, k, j]) this.put([all[at][0], y, all[at][1]], [0, 1, 0], paints[at < ring.length ? 0 : 1], made)
    }
  }
  /** A level sheet with four corners, one color along its first side and another along the side across from it. */
  fade(a: XY, b: XY, c: XY, d: XY, y: number, near: string, far: string, made = 0) {
    const [one, two] = [this.paint(near), this.paint(far)]
    for (const three of area([a, b, c, d]) > 0 ? [[c, b, a], [d, c, a]] : [[a, b, c], [a, c, d]]) for (const p of three) this.put([p[0], y, p[1]], [0, 1, 0], p === a || p === b ? one : two, made)
  }
  /** A level band along an open line, its bends mitred. */
  ribbon(points: XY[], wide: number, y: number, hex: string, made = 0) {
    const line = points.filter((p, i) => !i || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 0.02)
    if (line.length < 2) return
    const sides = line.map((p, i): [XY, XY] => {
      const a = line[Math.max(0, i - 1)],
        b = line[Math.min(line.length - 1, i + 1)]
      const [l1, l2] = [Math.hypot(p[0] - a[0], p[1] - a[1]), Math.hypot(b[0] - p[0], b[1] - p[1])]
      const n1 = l1 ? [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1] : [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2],
        n2 = l2 ? [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2] : n1
      const [mx, my] = [n1[0] + n2[0], n1[1] + n2[1]]
      const k = wide / 2 / Math.max(0.35, (mx * mx + my * my) / 2)
      return [[p[0] - mx * k, p[1] - my * k], [p[0] + mx * k, p[1] + my * k]]
    })
    for (let i = 0; i + 1 < sides.length; i++) {
      const [[a, b], [c, d]] = [sides[i], sides[i + 1]]
      // Round a tight bend the band folds on itself: each half is turned face up on its own.
      for (const three of [[a, b, d], [a, d, c]]) {
        if (Math.abs(area(three)) < 1e-4) continue
        if (area(three) > 0) three.reverse()
        this.tri([three[0][0], y, three[0][1]], [three[1][0], y, three[1][1]], [three[2][0], y, three[2][1]], hex, made)
      }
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
  get empty() {
    return !this.stuff.length
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new T.BufferAttribute(Int8Array.from(this.normals, (n) => Math.round(n * 127)), 3, true))
    g.setAttribute('color', new T.Float32BufferAttribute(this.shades, 3))
    g.setAttribute('stuff', new T.BufferAttribute(Uint8Array.from(this.stuff), 1))
    return g
  }
}
const number = (f: Finish) => stuffs.indexOf(f)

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
  const good = Math.abs(area(deep)) > Math.abs(area(ring)) * 0.2 && Math.sign(area(deep)) === Math.sign(area(ring))
  if (good) {
    s.flat(ring, [deep], level, lighter(water, 0.16), number('pool'), water)
    s.flat(deep, [], level, water, number('pool'))
  } else s.flat(ring, [], level, water, number('pool'))
}
const alloy = '#4a4640'
/** Its members are two fingers thick. */
const slender = 0.06
/** The mesh between them, faint and gray. */
const mesh = '#62665f'
/** The screened cage over a pool: its posts and beams, and the screen between them on a sheet of its own. */
function cage(frame: Sheet, screen: Sheet, { r, h }: NonNullable<Pool['g']>) {
  const ring = open(r)
  if (ring.length < 3) return
  const top = lawn + h / 10,
    eave = Math.min(top, lawn + Math.max(2.4, h / 10 - 0.9))
  const inner = inward(ring, Math.min(1.1, (top - eave) * 1.2 + 0.05))
  const flat = inner.length === ring.length && Math.abs(area(inner)) > Math.abs(area(ring)) * 0.3 ? inner : ring
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length
    const [a, b, c, d] = [ring[i], ring[j], flat[j], flat[i]]
    const bays = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.2))
    const on = (p: XY, q: XY, k: number): XY => [p[0] + ((q[0] - p[0]) * k) / bays, p[1] + ((q[1] - p[1]) * k) / bays]
    for (let k = 0; k < bays; k++) {
      const [p, q] = [on(a, b, k), on(d, c, k)]
      frame.bar([p[0], lawn, p[1]], [p[0], eave, p[1]], slender, alloy)
      frame.bar([p[0], eave, p[1]], [q[0], top, q[1]], slender, alloy)
    }
    for (const y of [lawn + 0.9, eave]) frame.bar([a[0], y, a[1]], [b[0], y, b[1]], slender, alloy)
    frame.bar([d[0], top, d[1]], [c[0], top, c[1]], slender, alloy)
    screen.quad([a[0], lawn, a[1]], [b[0], lawn, b[1]], [b[0], eave, b[1]], [a[0], eave, a[1]], mesh)
    screen.quad([a[0], eave, a[1]], [b[0], eave, b[1]], [c[0], top, c[1]], [d[0], top, d[1]], mesh)
  }
  screen.flat(flat, [], top, mesh)
  // The beams of its roof run across its short way.
  const long = flat.reduce((best, p, i) => (Math.hypot(flat[(i + 1) % flat.length][0] - p[0], flat[(i + 1) % flat.length][1] - p[1]) > Math.hypot(flat[(best + 1) % flat.length][0] - flat[best][0], flat[(best + 1) % flat.length][1] - flat[best][1]) ? i : best), 0)
  const [a, b] = [flat[long], flat[(long + 1) % flat.length]]
  const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const u: XY = [(b[0] - a[0]) / size, (b[1] - a[1]) / size]
  const along = flat.map((p) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1])
  for (let m = Math.min(...along) + 2.2; m < Math.max(...along) - 0.8; m += 2.2) {
    const hits: XY[] = []
    for (let i = 0; i < flat.length; i++) {
      const [p, q] = [along[i] - m, along[(i + 1) % flat.length] - m]
      if (p * q >= 0) continue
      const k = p / (p - q)
      hits.push([flat[i][0] + (flat[(i + 1) % flat.length][0] - flat[i][0]) * k, flat[i][1] + (flat[(i + 1) % flat.length][1] - flat[i][1]) * k])
    }
    if (hits.length === 2) frame.bar([hits[0][0], top, hits[0][1]], [hits[1][0], top, hits[1][1]], slender, alloy)
  }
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
class Panels {
  positions: number[] = []
  normals: number[] = []
  shades: number[] = []
  weaves: number[] = []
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
      this.positions.push(...p)
      this.normals.push(...n)
      this.shades.push(color.r, color.g, color.b)
      this.weaves.push(u, v, weave[kind])
    }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.shades, 3))
    g.setAttribute('weave', new T.Float32BufferAttribute(this.weaves, 3))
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
 */
export function laidAs(s: Paved, hex: string) {
  const rgb = [0, 1, 2].map((i) => part(hex, i))
  const grey = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11
  const spread = Math.max(...rgb) - Math.min(...rgb)
  const [dim, low, high, own] = s === 'asphalt' ? [0.98, 92, 178, 0.35] : s === 'shell' ? [1.03, 150, 242, 0.6] : (s === 'brick' || s === 'paver') && spread > 24 ? [0.93, 70, 190, 0.86] : s === 'wood' || s === 'clay' || s === 'turf' || s === 'sand' ? [0.95, 70, 215, 1] : [0.98, 146, 226, 0.7]
  const light = clamp(grey * dim, low, high)
  // The sun here is a little warm already, so a little of the photograph's yellow is taken out.
  const pale = clamp((light - 196) / 24, 0, 1)
  const lean = [1.004 - 0.016 * pale, 1, 1 + 0.022 * pale]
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
 * The ground's meshes, a set to each square of the island: `lie` what lies flat, `stand` what
 * stands up from it (fences, walls, cages), drawn only in a close view.
 */
export function yards(data: Grounds) {
  const group = new T.Group()
  group.name = 'Yards'
  const lying = new Map<string, Sheet>(),
    water = new Map<string, Sheet>(),
    standing = new Map<string, { frame: Sheet; panels: Panels; screens: Sheet }>()
  const lie = (key: string) => lying.get(key) ?? (lying.set(key, new Sheet()), lying.get(key)!)
  const basin = (key: string) => water.get(key) ?? (water.set(key, new Sheet()), water.get(key)!)
  const up = (key: string) => standing.get(key) ?? (standing.set(key, { frame: new Sheet(), panels: new Panels(), screens: new Sheet() }), standing.get(key)!)
  // The streets: asphalt from curb to curb, a gutter and a curb along it, and the walk behind.
  // The aerial was taken a strip at a time, so one street reads a shade off the next where they meet. Each asphalt street keeps a third of what sets it apart.
  const tar = data.roads.filter((r) => r.s === 'asphalt')
  const usual = [0, 1, 2].map((i) => tar.reduce((n, r) => n + part(r.c, i), 0) / Math.max(1, tar.length))
  const evened = (s: Paved, c: string, own?: 1) => (s === 'asphalt' && !own ? '#' + usual.map((u, i) => Math.round(u + (part(c, i) - u) * 0.34).toString(16).padStart(2, '0')).join('') : c)
  for (const { c, s, r, h, o } of data.roads) for (const [key, part] of cut(open(r), (h ?? []).map(open))) for (const [a, b, d] of part) lie(key).tri([a[0], levels.road, a[1]], [b[0], levels.road, b[1]], [d[0], levels.road, d[1]], laidAs(s, evened(s, c, o)), number(made[s] ?? 'asphalt'))
  for (const line of data.kerbs) {
    const points = open(line)
    const s = lie(seat(line))
    s.ribbon(points, 0.62, levels.road + 0.008, '#b9b7ad', number('concrete'))
    s.ribbon(points, 0.17, levels.road + 0.09, '#c9c6bc', number('concrete'))
  }
  for (const { c, w, p } of data.gutters ?? []) lie(seat(p)).ribbon(open(p), w / 100, levels.gutter, c, number('concrete'))
  for (const { w, c, p } of data.walks) lie(seat(p)).ribbon(open(p), w / 10, levels.sidewalk, laidAs('concrete', c ?? '#cdc9be'), number('concrete'))
  for (const { c, p } of data.marks)
    for (let i = 0; i + 4 < p.length; i += 5) {
      const [x, z, dx, dz, w] = p.slice(i, i + 5).map((v) => v / 100)
      lie(Math.floor(x / square) + ':' + Math.floor(z / square)).ribbon([[x, z], [x + dx, z + dz]], w, levels.road + 0.016, c)
    }
  for (const { c, r } of data.arrows ?? []) lie(seat(r)).flat(open(r), [], levels.road + 0.016, c)
  for (const { u, s, c, r, h, j, o } of data.paving) {
    const sheet = lie(seat(r)),
      level = o ? levels.over : levels[u] ?? 0.58
    sheet.flat(open(r), (h ?? []).map(open), level, laidAs(s, c), number(made[s] ?? 'concrete'))
    // The strips between its slabs, a hair above it. One finer than a pixel in the nearest view is not worth its triangles.
    for (const strip of j ?? []) for (const line of strip.l) sheet.ribbon(open(line), Math.max(0.09, strip.w / 100), level + 0.006, jointTone(s, c, strip.c), number(strip.w > 25 ? made[s] ?? 'concrete' : 'gravel'))
  }
  // The beds that were traced: bare mulch or stone, or what grows over the ground, its edge a little ragged.
  for (const { k, c, r, h, p } of data.beds ?? []) {
    const ring = open(r)
    lie(seat(r)).flat(ragged(ring), (h ?? []).map(open), 0.54, bedTone(k, c), number(k === 'groundcover' ? 'grass' : k === 'sand' ? 'sand' : 'gravel'))
    // Under shrubs that touch there is shade and fallen leaf, and the mulch shows as a rim two hands wide.
    const under = p && !h ? inward(ring, 0.3) : []
    if (under.length > 2 && Math.sign(area(under)) === Math.sign(area(ring)) && Math.abs(area(under)) > Math.abs(area(ring)) * 0.3 && Math.abs(area(under)) < Math.abs(area(ring))) lie(seat(r)).flat(under, [], 0.543, shade, number('grass'))
  }
  // Mulch, brown and a little uneven from one house to the next, under whatever paving crosses it, and by the wall in the shade of the shrubs.
  for (let i = 0, at = data.planting?.strips ?? []; i + 7 < at.length; i += 8) {
    const [a, b, c, d] = [0, 2, 4, 6].map((k): XY => [at[i + k] / 10, at[i + k + 1] / 10])
    lie(seat([at[i], at[i + 1]])).fade(a, b, c, d, 0.545, shade, mulch[Math.floor(chance(at[i], at[i + 1], 6) * mulch.length)], number('gravel'))
  }
  for (const p of data.pools) {
    pool(basin(seat(p.r)), lie(seat(p.r)), p)
    if (!p.g) continue
    cage(up(seat(p.r)).frame, up(seat(p.r)).screens, p.g)
    // No grass grows in a cage: its deck runs to its foot, under whatever of it was seen.
    lie(seat(p.r)).flat(open(p.g.r), [], levels.patio - 0.007, laidAs(p.g.s ?? 'concrete', p.g.c ?? p.d ?? coping), number(made[p.g.s ?? 'concrete'] ?? 'concrete'))
  }
  for (const { c, p } of data.stalls)
    for (const [x0, z0, x1, z1] of p) lie(seat([x0, z0])).ribbon([[x0 / 10, z0 / 10], [x1 / 10, z1 / 10]], 0.11, 0.6, c)
  // A hand over the roof the lidar measured, which rises and falls by as much.
  for (const { c, p, cars = [] } of data.decks ?? []) {
    for (let i = 0; i + 5 < p.length; i += 6) {
      const [x0, z0, h0, x1, z1, h1] = p.slice(i, i + 6).map((v) => v / 10)
      const long = Math.hypot(x1 - x0, z1 - z0)
      const [ax, az] = [((z1 - z0) / long) * 0.06, (-(x1 - x0) / long) * 0.06]
      const [low, high] = [lawn + h0 + 0.08, lawn + h1 + 0.08]
      up(seat([p[i], p[i + 1]])).frame.quad([x0 - ax, low, z0 - az], [x1 - ax, high, z1 - az], [x1 + ax, high, z1 + az], [x0 + ax, low, z0 + az], c)
    }
    for (let i = 0; i + 5 < cars.length; i += 6) {
      const { frame } = up(seat([cars[i], cars[i + 1]]))
      standCar((a, b, d, hex) => frame.tri(a, b, d, hex), cars[i] / 10, cars[i + 1] / 10, lawn + cars[i + 5] / 10 + 0.05, cars[i + 2], cars[i + 3], paintOf(cars[i + 4]))
    }
  }
  for (const b of data.barriers) if (b.k !== 'hedge' && b.k !== 'seawall' && b.p.length >= 4) stand(up(seat(b.p)).frame, up(seat(b.p)).panels, b)

  // White pillars, each under a cap of its own, and the little roofs on four posts over a gate.
  for (const { c, p } of data.pillars ?? [])
    for (let i = 0; i + 4 < p.length; i += 5) {
      const { frame } = up(seat([p[i], p[i + 1]]))
      const [x, z, high, wide] = p.slice(i, i + 4).map((v) => v / 10)
      frame.block(x, z, wide, lawn, lawn + high - 0.09, c, p[i + 4], number('stucco'))
      frame.block(x, z, wide + 0.12, lawn + high - 0.09, lawn + high, lighter(c, 0.3), p[i + 4])
    }
  for (const { c, r, h } of data.gateways ?? []) {
    const { frame } = up(seat(r))
    const [ring, top] = [open(r), lawn + h / 10]
    for (const [x, z] of inward(ring, 0.24)) frame.block(x, z, 0.24, lawn, top - 0.2, c, 0, number('stucco'))
    frame.flat(ring, [], top, lighter(c, 0.3))
    frame.band(ring, top - 0.24, top, c)
  }

  for (let i = 0, cars = data.cars ?? []; i + 4 < cars.length; i += 5) {
    const { frame } = up(seat([cars[i], cars[i + 1]]))
    standCar((a, b, c, hex) => frame.tri(a, b, c, hex), cars[i] / 10, cars[i + 1] / 10, levels.driveway, cars[i + 2], cars[i + 3], paintOf(cars[i + 4]))
  }

  // For the view of the whole island, one sheet of what is broad enough to be seen from there, its curves as fine as its pixels.
  const far = new Sheet()
  for (const { c, s, r, h, o } of data.roads) far.flat(eased(open(r), coarse, true), (h ?? []).map((hole) => eased(open(hole), coarse, true)), levels.road, laidAs(s, evened(s, c, o)))
  for (const { w, c, p } of data.walks) far.ribbon(eased(open(p), coarse), w / 10, levels.sidewalk, laidAs('concrete', c ?? '#cdc9be'))
  for (const { u, s, c, r, h } of data.paving) if (Math.abs(area(open(r))) > small) far.flat(eased(open(r), coarse, true), (h ?? []).map((hole) => eased(open(hole), coarse, true)), levels[u] ?? 0.58, laidAs(s, c))
  for (const { k, c, r } of data.beds ?? []) if (Math.abs(area(open(r))) > small) far.flat(eased(open(r), coarse, true), [], 0.54, bedTone(k, c))
  for (const p of data.pools) if (p.r.length >= 6) far.flat(eased(open(p.r), coarse, true), [], 0.645, poolTone(p.c))

  const matt = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  const wet = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { kept: true })
  const level = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { flat: true })
  // From as far off as the whole island a covering is finer than a pixel, and only its tone is left.
  const plain = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const woven = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, depthWrite: false })
  woven.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 weave;\nvarying vec3 vWeave;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWeave = weave;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWeave;').replace('#include <color_fragment>', '#include <color_fragment>' + see)
  }
  woven.customProgramCacheKey = () => 'atlas-fences'
  const netting = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: 0.2, depthWrite: false })
  const flats: { whole: T.Mesh; near: T.Group }[] = [],
    uprights: T.Group[] = [],
    casting: T.Group[] = []
  for (const [sheet, material] of [...[...lying.values()].map((s) => [s, level] as const), ...[...water.values()].map((s) => [s, wet] as const)]) {
    if (sheet.empty) continue
    const m = new T.Mesh(sheet.geometry(), material)
    m.receiveShadow = true
    // Drawn after what stands on it and before the land under it: what a crown or a roof hides of it is then not shaded.
    m.renderOrder = 0.25
    // Whole for the view of the island, and in patches for a close one, where only those in sight are drawn.
    const near = patched(m)
    near.visible = false
    group.add(thinned(m), near)
    flats.push({ whole: m, near })
  }
  for (const { frame, panels, screens } of standing.values()) {
    const g = new T.Group()
    if (!frame.empty) {
      const m = new T.Mesh(frame.geometry(), matt)
      m.castShadow = m.receiveShadow = true
      const pieces = patched(m)
      casting.push(pieces)
      g.add(pieces)
    }
    if (panels.positions.length) {
      const m = new T.Mesh(panels.geometry(), woven)
      m.renderOrder = 2
      g.add(patched(m))
    }
    if (!screens.empty) {
      const m = new T.Mesh(screens.geometry(), netting)
      m.renderOrder = 2
      g.add(m)
    }
    g.visible = false
    group.add(g)
    uprights.push(g)
  }
  const distant = new T.Mesh(far.geometry(), plain)
  distant.receiveShadow = true
  distant.renderOrder = 0.25
  distant.visible = false
  distant.raycast = () => {}
  group.add(distant)
  let near = false
  return {
    group,
    /** What stands up, in patches, whose shadows the scene may limit to its view (patches.ts). */
    casting,
    /** The outlines of all of it, in scene metres: nothing is planted on them by rule, nor in the places whose beds were traced. */
    covered: [...(data.traced ?? []).map(open), ...data.paving.filter((p) => p.s !== 'turf').map((p) => open(p.r)), ...data.pools.map((p) => inward(open(p.r), -0.4))],
    /**
     * Fences, walls and cages are thinner than a pixel over a wide view, and are drawn only in a close one. Of what lies
     * flat, only what is wide enough to show at `sharp` pixels to the metre is drawn. True when what throws a shadow changed.
     */
    detail(close: boolean, sharp = Infinity) {
      for (const f of flats) {
        ;(close ? f.near : f.whole).userData.thin(sharp)
        f.whole.visible = !close && sharp >= afar
      }
      distant.visible = !close && sharp < afar
      if (close === near) return false
      near = close
      for (const g of uprights) g.visible = close
      for (const f of flats) f.near.visible = close
      return true
    },
    dispose() {
      group.traverse((o) => o instanceof T.Mesh && o.geometry.dispose())
      matt.dispose()
      wet.dispose()
      level.dispose()
      plain.dispose()
      woven.dispose()
      netting.dispose()
    },
  }
}

/** The greens of the shrubs people here plant along a house, by the number each has in scripts/bedded.mjs: a plain hedge plant, a dark glossy one, a bright yellow green, a gray green, a coppery one, a deep one. */
const leaves = ['#66763f', '#4d5f37', '#8a9850', '#83896a', '#7d6a45', '#3f5236']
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
        out.push({ kind: 'hedge', x, z, size: long / n + 0.12, tall: b.t / 10, wide: (b.w ?? 9) / 10, turn: -Math.atan2(c[1] - a[1], c[0] - a[0]), tone: chance(Math.round(x * 10), Math.round(z * 10), 3) })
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
    const tone = [0, 1, 2].map((k) => (tones.charCodeAt(i * 3 + k) - 48) * 4)
    // Browner than any lawn on the island is not grass: it is sand, or the shallows over it at the edge of the bay.
    if (tone[0] > tone[1] * 1.07) continue
    known[i] = 1
    values.set(tone, i * 3)
  }
  const usualTone = [0, 1, 2].map((k) => part(base, k))
  // Spread the read tones into the cells beside them, a ring at a time.
  for (let round = 0; round < 6; round++) {
    const next: [number, number, number, number][] = []
    for (let i = 0; i < n; i++) {
      if (known[i]) continue
      let count = 0
      const sum = [0, 0, 0]
      for (const j of [i - 1, i + 1, i - across, i + across]) {
        if (j < 0 || j >= n || !known[j]) continue
        count++
        for (let k = 0; k < 3; k++) sum[k] += values[j * 3 + k]
      }
      if (count) next.push([i, sum[0] / count, sum[1] / count, sum[2] / count])
    }
    for (const [i, r, g, b] of next) {
      known[i] = 1
      values.set([r, g, b], i * 3)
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
    const ratio = [0, 1, 2].map((k) => (known[i] ? values[i * 3 + k] / usual[k] : 1))
    const light = Math.pow((ratio[0] + ratio[1] + ratio[2]) / 3, 0.55)
    for (let k = 0; k < 3; k++) data[i * 4 + k] = clamp(Math.round(usualTone[k] * clamp(light * Math.pow(ratio[k] / Math.pow(light, 1 / 0.55), 0.9), 0.62, 1.3)), 0, 255)
    data[i * 4 + 3] = 255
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
