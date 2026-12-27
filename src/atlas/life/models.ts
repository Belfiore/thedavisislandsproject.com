// The models of things that move: a few plain shapes each, in the manner of the atlas's boats and
// street furniture. Each faces +x and stands on y = 0, a metre to a metre. They are generic: no
// make of car, no type of aircraft and no operator's livery is drawn.
//
// Boats are the marina's own models (marina.ts), so a boat under way is the boat that lay at the
// dock. The sailing ones are given their sails here.
//
// PEOPLE are not stiff models. The body everyone on the map has, what they can do with it and what
// they wear is figure.ts, and the dog, the bicycle and what goes with them companions.ts; both are
// handed on from here. The comment at the head of figure.ts says how to put someone on the map:
// an entry on the list with `act`, `phase` and `look`, or `posed()` for a figure built into a mesh.
import * as T from 'three'
import { craft, type Craft } from '../marina'
import type { Form } from './batch'
import { roadCars } from '../cars'
import { threshold } from '../day-rhythm'
import { modeled } from '../parked'
import { dress, posed, type Stance } from './figure'
export * from './figure'
export * from './companions'

type V = [number, number, number]
const tone = (hex: string) => {
  const c = new T.Color(hex)
  return [c.r, c.g, c.b] as V
}

/** Flat-faced triangles, each corner knowing whether the mover's own colour is laid over it. */
class Shape {
  positions: number[] = []
  normals: number[] = []
  colours: number[] = []
  paint: number[] = []
  shade: Form['shade'] = []
  tri(a: V, b: V, c: V, colour: V, painted = false) {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n: V = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    const l = Math.hypot(...n) || 1
    this.positions.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) {
      this.normals.push(n[0] / l, n[1] / l, n[2] / l)
      this.colours.push(...colour)
      this.paint.push(painted ? 1 : 0)
    }
  }
  /** Four corners in order round the face, seen from outside. */
  quad(a: V, b: V, c: V, d: V, colour: V, painted = false) {
    this.tri(a, b, c, colour, painted)
    this.tri(a, c, d, colour, painted)
  }
  /**
   * A block with a level foot and a level top, each a rectangle about the middle line: the foot
   * from `x0` to `x1` and `w0` to each side at height `y0`, the top from `x2` to `x3` and `w1` to
   * each side at `y1`. With the same numbers top and foot it is a box; with a smaller top it is a
   * cabin, a nose or a tail. `sides` and `top` are colours; `painted` says which take the mover's own.
   */
  block(x0: number, x1: number, w0: number, y0: number, x2: number, x3: number, w1: number, y1: number, sides: V, top: V = sides, painted: { sides?: boolean; top?: boolean } = {}, floor = false) {
    const f = (x: number, w: number): V => [x, y0, w],
      t = (x: number, w: number): V => [x, y1, w]
    this.quad(t(x2, -w1), t(x2, w1), t(x3, w1), t(x3, -w1), top, painted.top)
    this.quad(f(x1, -w0), t(x3, -w1), t(x3, w1), f(x1, w0), sides, painted.sides)
    this.quad(f(x0, w0), t(x2, w1), t(x2, -w1), f(x0, -w0), sides, painted.sides)
    this.quad(f(x0, -w0), t(x2, -w1), t(x3, -w1), f(x1, -w0), sides, painted.sides)
    this.quad(f(x1, w0), t(x3, w1), t(x2, w1), f(x0, w0), sides, painted.sides)
    if (floor) this.quad(f(x0, -w0), f(x1, -w0), f(x1, w0), f(x0, w0), sides, painted.sides)
  }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, colour: V, painted = false) {
    const w = (z1 - z0) / 2,
      mid = (z0 + z1) / 2
    const from = this.positions.length
    this.block(x0, x1, w, y0, x0, x1, w, y1, colour, colour, { sides: painted, top: painted }, true)
    for (let i = from + 2; i < this.positions.length; i += 3) this.positions[i] += mid
  }
  /**
   * A slab with any outline: `foot` at height `y0` and `top` at `y1`, each a ring of [x, z] with the
   * same number of corners, in either order round. A hull is one, wider at the deck than at the water.
   */
  slab(foot: [number, number][], y0: number, top: [number, number][], y1: number, sides: V, deck: V = sides, painted: { sides?: boolean; top?: boolean } = {}) {
    let area = 0
    for (let i = 0; i < top.length; i++) {
      const [ax, az] = top[i],
        [bx, bz] = top[(i + 1) % top.length]
      area += ax * bz - bx * az
    }
    // Seen from above, a ring that faces up runs with its area negative (as `block`'s top does).
    const order = area < 0 ? top.map((_, i) => i) : top.map((_, i) => top.length - 1 - i)
    const f = (i: number): V => [foot[order[i]][0], y0, foot[order[i]][1]],
      t = (i: number): V => [top[order[i]][0], y1, top[order[i]][1]]
    for (let i = 1; i + 1 < order.length; i++) this.tri(t(0), t(i), t(i + 1), deck, painted.top)
    for (let i = 0; i < order.length; i++) {
      const j = (i + 1) % order.length
      this.quad(f(j), t(j), t(i), f(i), sides, painted.sides)
    }
  }
  form(): Form {
    return { positions: this.positions, normals: this.normals, colours: this.colours, paint: this.paint, shade: this.shade }
  }
}

const glass = tone('#2b3a44'),
  tyre = tone('#23272a'),
  white = tone('#f2f0ea'),
  trim = tone('#c9cdcd')

/** How long each car is, in metres. */
export const carLong = { saloon: 4.7, tall: 4.8, pickup: 5.6 } as const
/** How many bodies there are of each sort of car, and the key of the one that a car with this number has: the same car every time it is seen. */
export const carBodies = { saloon: roadCars.saloon.length, tall: roadCars.tall.length, pickup: roadCars.pickup.length } as const
/** Of a hundred of its sort, how many have each of the bodies. Estimated: what is common on the roads now. */
const common: Record<keyof typeof carLong, number[]> = { saloon: [72, 28], tall: [46, 28, 10, 16], pickup: [70, 30] }
export function carBody(kind: keyof typeof carLong, id: number): number {
  let left = threshold(Math.abs(Math.round(id)) % 1e9, 640) * 100
  const list = common[kind]
  for (let k = 0; k < list.length; k++) if ((left -= list[k]) < 0) return k
  return 0
}
/**
 * A car as it is seen close to, or from the end of the street: the cars that stand in the drives and the lots are drawn by the same hand
 * (../parked.ts), so a car that goes by is of a piece with them. The dark plate that lies under one that stands is left
 * out: under these the ground is darkened softly instead (index.ts).
 */
export function carForm(kind: keyof typeof carLong, body: number, near: boolean): Form {
  const shape = roadCars[kind][body]
  const made = modeled(shape, near)
  const [p, n, c, k] = ['position', 'normal', 'color', 'coat'].map((name) => made.getAttribute(name).array as Float32Array)
  const s = new Shape()
  for (let i = 0; i < k.length; i += 3) {
    if (p[i * 3 + 1] < 0.05 && p[i * 3 + 4] < 0.05 && p[i * 3 + 7] < 0.05) continue
    s.positions.push(...p.subarray(i * 3, i * 3 + 9))
    s.normals.push(...n.subarray(i * 3, i * 3 + 9))
    s.colours.push(...c.subarray(i * 3, i * 3 + 9))
    // What is painted has the car's own color and a little of the sky in it, and glass more of the sky.
    for (let j = 0; j < 3; j++) s.paint.push(k[i + j] > 1.5 ? 2 : k[i + j] > 0.5 ? 3 : 0)
  }
  made.dispose()
  if (!near) {
    // From the end of the street a wheel is the one face of it that shows.
    const out = Math.max(...shape.hull.map((h) => h[1])) + 0.01
    for (const x of shape.axles) for (const z of [-1, 1]) wheelFace(s, x, z * out, shape.wheel)
  }
  s.shade = [[0, shape.cabin.roof * 0.42, 0, shape.long, shape.cabin.roof * 0.84, shape.wide]]
  return s.form()
}
/** The outer face of a wheel, eight sided. */
function wheelFace(s: Shape, x: number, z: number, r: number) {
  const at = (k: number): V => [x + Math.cos((k * Math.PI) / 4 + Math.PI / 8) * r, r + Math.sin((k * Math.PI) / 4 + Math.PI / 8) * r, z]
  for (let k = 1; k < 7; k++) {
    if (z > 0) s.tri(at(0), at(k), at(k + 1), tyre)
    else s.tri(at(0), at(k + 1), at(k), tyre)
  }
}
/** A car from far off, where it is some ten pixels long: a body, a cabin with dark glass, and its wheels showing under the sills. `kind` picks the proportions. */
export function car(kind: 'saloon' | 'tall' | 'pickup'): Form {
  const s = new Shape()
  const long = carLong[kind]
  const [wide, sill, waist, roof] = kind === 'saloon' ? [1.8, 0.3, 0.86, 1.42] : kind === 'tall' ? [1.9, 0.34, 1.0, 1.72] : [1.95, 0.38, 1.05, 1.78]
  const h = long / 2,
    w = wide / 2
  s.block(-h, h, w, sill, -h, h - 0.06, w - 0.03, waist, white, white, { sides: true, top: true })
  if (kind === 'pickup') {
    // The cab forward of the middle, and a dark bed behind it.
    s.block(-0.1, h - 1.25, w - 0.04, waist, 0.05, h - 1.75, w - 0.16, roof, glass, white, { top: true })
    s.quad([-h + 0.12, waist + 0.01, -w + 0.14], [-h + 0.12, waist + 0.01, w - 0.14], [-0.22, waist + 0.01, w - 0.14], [-0.22, waist + 0.01, -w + 0.14], tone('#3a3d3f'))
  } else if (kind === 'tall') s.block(-h + 0.12, h - 1.2, w - 0.04, waist, -h + 0.3, h - 1.75, w - 0.17, roof, glass, white, { top: true })
  else s.block(-h + 0.75, h - 1.15, w - 0.04, waist, -h + 1.3, h - 1.9, w - 0.2, roof, glass, white, { top: true })
  // Each wheel is the one face of it that shows: there are a couple of hundred cars, and a wheel's other five faces are never seen.
  for (const x of [-h + 0.82, h - 0.86])
    for (const z of [-1, 1]) {
      const out = z * (w + 0.02)
      const face: V[] = [[x - 0.33, 0, out], [x + 0.33, 0, out], [x + 0.33, 0.66, out], [x - 0.33, 0.66, out]]
      if (z > 0) s.quad(face[0], face[1], face[2], face[3], tyre)
      else s.quad(face[3], face[2], face[1], face[0], tyre)
    }
  s.shade = [[0, roof * 0.42, 0, long, roof * 0.84, wide]]
  return s.form()
}

/** The golf carts there are: one for two with a basket behind, one with a second bench that looks back, and one on larger wheels with a dark roof. */
export const cartKinds = 3
/** Sitting on a bench a little over knee high: at the wheel, or beside whoever is. */
const atWheel: Stance = { hips: [0, 0.8, 0], chest: [0.1, 0, 0], head: [0, 0.05, 0], hands: [[0.46, 1.06, -0.13], [0.46, 1.06, 0.13]], feet: [[0.56, 0.42, -0.1], [0.6, 0.42, 0.11]] },
  beside: Stance = { hips: [0, 0.8, 0], chest: [-0.02, 0, 0], head: [0.02, 0.3, 0], hands: [[0.3, 0.86, -0.12], [0.26, 0.86, 0.13]], feet: [[0.56, 0.42, -0.1], [0.54, 0.42, 0.11]] }
/**
 * A golf cart with someone at the wheel, on the left as carts are driven: a low deck, a cowl with a screen over it, a bench, and a
 * roof on four thin posts that the light comes in under. `near` has round wheels, the frame of the screen and the driver as he is on foot.
 */
export function cart(kind = 0, near = false): Form {
  const s = new Shape()
  const [seat, roof] = ([['#d9cfb8', '#f2f0ea'], ['#efece2', '#d5c6a4'], ['#3a3532', '#26292c']] as const)[kind].map(tone)
  const post = tone(kind === 2 ? '#23272a' : '#8f979a'),
    dark = tone('#2c3033')
  const r = kind === 2 ? 0.27 : 0.22,
    up = r - 0.22
  /** A thin bar between two places. */
  const bar = (a: V, b: V, thick: number, color: V) => {
    const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const l = Math.hypot(...d)
    const side: V = Math.abs(d[2]) > 0.9 * l ? [thick / 2, 0, 0] : [0, 0, thick / 2]
    const n: V = [(d[1] * side[2] - d[2] * side[1]) / l, (d[2] * side[0] - d[0] * side[2]) / l, (d[0] * side[1] - d[1] * side[0]) / l]
    const at = (p: V, k: number): V => {
      const [u, w] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][k & 3]
      return [p[0] + side[0] * u + n[0] * w, p[1] + side[1] * u + n[1] * w, p[2] + side[2] * u + n[2] * w]
    }
    for (let k = 0; k < 4; k++) s.quad(at(a, k), at(b, k), at(b, k + 1), at(a, k + 1), color)
  }
  // The deck, the cowl that slopes to the front, the box under the bench, and the bench with its back.
  s.box(-1.1, 0.75, 0.26 + up, 0.34 + up, -0.56, 0.56, dark)
  s.block(0.62, 1.18, 0.56, 0.26 + up, 0.62, 0.96, 0.5, 0.88 + up, white, white, { sides: true, top: true })
  s.block(-1.16, -0.02, 0.58, 0.32 + up, -1.1, -0.06, 0.55, 0.66 + up, white, white, { sides: true, top: true })
  s.box(-0.52, 0.02, 0.66 + up, 0.76 + up, -0.52, 0.52, seat)
  s.block(-0.6, -0.48, 0.52, 0.74 + up, -0.66, -0.58, 0.5, 1.16 + up, seat, seat, {}, true)
  if (kind === 1) {
    s.box(-1.12, -0.68, 0.66 + up, 0.75 + up, -0.5, 0.5, seat)
    s.box(-1.42, -1.1, 0.3 + up, 0.34 + up, -0.48, 0.48, dark)
  } else {
    s.box(-1.12, -0.7, 0.66 + up, 0.9 + up, -0.46, 0.46, dark)
  }
  // The roof, crowned a little, on its posts.
  const [front, back] = [0.82, kind === 1 ? -1.16 : -0.92]
  s.block(back, front, 0.6, 1.76 + up, back + 0.08, front - 0.08, 0.5, 1.83 + up, roof, roof, {}, true)
  for (const z of [-0.52, 0.52]) {
    bar([0.7, 0.86 + up, z], [0.52, 1.77 + up, z], 0.036, post)
    bar([-0.64, 0.7 + up, z], [-0.7, 1.77 + up, z], 0.036, post)
    if (kind === 1) bar([-1.08, 0.7 + up, z], [-1.1, 1.77 + up, z], 0.036, post)
  }
  if (near) {
    bar([0.6, 1.36 + up, -0.52], [0.6, 1.36 + up, 0.52], 0.026, post)
    // The wheel on its column, the lamps, and the rail of the bench.
    bar([0.6, 0.8 + up, -0.27], [0.2, 1.02 + up, -0.27], 0.04, dark)
    for (let k = 0; k < 8; k++) {
      const at = (i: number): V => {
        const t = (i * Math.PI) / 4
        return [0.17 + Math.sin(t) * 0.09, 1.04 + up + Math.sin(t) * 0.15, -0.27 + Math.cos(t) * 0.17]
      }
      bar(at(k), at(k + 1), 0.026, dark)
    }
    for (const z of [-0.36, 0.36]) s.box(1.06, 1.12, 0.56 + up, 0.68 + up, z - 0.08, z + 0.08, tone('#eef0ea'))
    for (const z of [-0.56, 0.56]) bar([-0.46, 0.94 + up, z], [-0.06, 0.9 + up, z], 0.03, post)
  }
  for (const x of [-0.78, 0.82])
    for (const z of [-1, 1]) {
      const n = near ? 14 : 8
      const [out, inner] = [z * 0.6, z * 0.42]
      for (let i = 0; i < n; i++) {
        const at = (k: number, w: number, q = r): V => [x + Math.cos((k / n) * Math.PI * 2) * q, r + Math.sin((k / n) * Math.PI * 2) * q, w]
        const [a, b] = z > 0 ? [i, i + 1] : [i + 1, i]
        s.tri([x, r, out], at(a, out), at(b, out), tyre)
        if (!near) continue
        s.quad(at(a, out), at(a, inner), at(b, inner), at(b, out), tyre)
        s.tri([x, r, out + z * 0.006], at(a, out + z * 0.006, r * 0.56), at(b, out + z * 0.006, r * 0.56), trim)
      }
    }
  const sits = (stance: Stance, look: number, z: number, size = 1) => {
    const body = posed(stance, look, { far: !near, x: -0.36, y: up, z, size })
    s.positions.push(...Array.from(body.positions))
    s.normals.push(...Array.from(body.normals))
    s.colours.push(...Array.from(body.colours))
    s.paint.push(...Array.from(body.paint))
  }
  sits(atWheel, dress('day', [0.13, 0.52, 0.81][kind]), -0.27)
  if (kind === 2) sits(beside, dress('day', 0.3), 0.27, 0.95)
  s.shade = [
    [0, 0.5 + up, 0, 2.3, 0.72, 1.12],
    [-0.05, 1.8 + up, 0, 1.8, 0.07, 1.2],
    [-0.36, 1.1 + up, -0.27, 0.4, 0.9, 0.42],
  ]
  return s.form()
}

/**
 * A child's stroller: three wheels, a frame, a seat under a hood in the mover's color with a child
 * in it, and the handle behind, where the hands of whoever pushes it are.
 */
export function stroller(): Form {
  const s = new Shape()
  const steel = tone('#4a4f54'),
    seat = tone('#33383d')
  const wheel = (x: number, z: number, r: number) => {
    for (let k = 0; k < 8; k++) {
      const [a, b] = [(k * Math.PI) / 4, ((k + 1) * Math.PI) / 4]
      for (const side of [-1, 1]) {
        const at = (t: number): V => [x + Math.cos(t) * r, r + Math.sin(t) * r, z + side * 0.025]
        const c: V = [x, r, z + side * 0.025]
        if (side > 0) s.tri(c, at(a), at(b), tyre)
        else s.tri(c, at(b), at(a), tyre)
      }
      s.quad([x + Math.cos(a) * r, r + Math.sin(a) * r, z + 0.025], [x + Math.cos(a) * r, r + Math.sin(a) * r, z - 0.025], [x + Math.cos(b) * r, r + Math.sin(b) * r, z - 0.025], [x + Math.cos(b) * r, r + Math.sin(b) * r, z + 0.025], tyre)
    }
  }
  wheel(-0.24, -0.25, 0.14)
  wheel(-0.24, 0.25, 0.14)
  wheel(0.4, 0, 0.12)
  for (const z of [-0.2, 0.2]) {
    // The long tube from the front wheel up to the handle, and the leg down to the back wheel.
    s.quad([0.38, 0.2, z * 0.3], [0.38, 0.24, z * 0.3], [-0.5, 1.02, z], [-0.5, 0.98, z], steel)
    s.quad([-0.24, 0.14, z], [-0.2, 0.14, z], [0.02, 0.56, z], [-0.02, 0.58, z], steel)
  }
  s.box(-0.53, -0.49, 0.98, 1.02, -0.2, 0.2, seat)
  s.block(-0.12, 0.28, 0.17, 0.34, -0.2, 0.3, 0.18, 0.5, seat, seat, {}, true)
  s.quad([-0.12, 0.45, 0.17], [-0.12, 0.45, -0.17], [-0.3, 0.92, -0.18], [-0.3, 0.92, 0.18], seat)
  // The child: a blanket, a shirt and a head, under the hood.
  s.block(-0.08, 0.3, 0.12, 0.48, -0.1, 0.24, 0.1, 0.58, tone('#d8cdb4'))
  s.block(-0.18, 0.02, 0.1, 0.52, -0.22, -0.06, 0.08, 0.74, tone('#e9c65b'))
  s.block(-0.22, -0.08, 0.07, 0.74, -0.21, -0.1, 0.055, 0.9, tone('#d9a683'), tone('#5b4030'))
  // The hood: three flat strips over a quarter of a circle.
  for (let k = 0; k < 3; k++) {
    const at = (i: number, z: number): V => {
      const a = Math.PI * (0.98 - i * 0.2)
      return [-0.08 + Math.cos(a) * 0.34, 0.74 + Math.sin(a) * 0.32, z]
    }
    s.quad(at(k, -0.2), at(k, 0.2), at(k + 1, 0.2), at(k + 1, -0.2), white, true)
    for (const z of [-0.2, 0.2]) s.tri([-0.12, 0.74, z], at(k, z), at(k + 1, z), white, true)
  }
  s.shade = [[0, 0.5, 0, 0.75, 0.7, 0.38]]
  return s.form()
}
/** A dog's lead, a meter long from the hand at its foot along +x: it is as many times that long as the two are apart. */
export function leash(): Form {
  const s = new Shape()
  s.quad([0, 0.006, -0.006], [0, 0.006, 0.006], [1, 0.006, 0.006], [1, 0.006, -0.006], tone('#2c2a2a'))
  s.quad([0, 0, 0], [1, 0, 0], [1, 0.012, 0], [0, 0.012, 0], tone('#2c2a2a'))
  return s.form()
}

/**
 * A boat trailer, as those that stand in the lot at the ramp are drawn (../trailers.ts): two galvanized rails drawn together
 * to the tongue, bunks under carpet, two axles with fenders, the post with its winch, a jack, the white
 * guides at the end and its lamps. It stands on the middle between its two axles, 4.95 m behind the ball
 * (rigs.ts, `rig`). `near` has round wheels and what is thinner than a hand.
 */
export function trailer(near = false): Form {
  const s = new Shape()
  const steel = tone('#a3a9ab'),
    dark = tone('#33383a'),
    carpet = tone('#4b4a45'),
    lamp = tone('#a83a2c')
  const deck = 0.5,
    wide = 0.86
  // A rail between two places, square, with its four long sides.
  const bar = (a: V, b: V, across: number, high: number, color: V) => {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
    const [ux, uz] = [((b[0] - a[0]) / l) * (across / 2), ((b[2] - a[2]) / l) * (across / 2)]
    const at = (p: V, side: number, up: number): V => [p[0] - uz * side, p[1] + up, p[2] + ux * side]
    s.quad(at(a, 1, high), at(b, 1, high), at(b, -1, high), at(a, -1, high), color)
    s.quad(at(a, 1, 0), at(b, 1, 0), at(b, 1, high), at(a, 1, high), color)
    s.quad(at(b, -1, 0), at(a, -1, 0), at(a, -1, high), at(b, -1, high), color)
    if (!near) return
    s.quad(at(b, 1, 0), at(b, -1, 0), at(b, -1, high), at(b, 1, high), color)
    s.quad(at(a, -1, 0), at(a, 1, 0), at(a, 1, high), at(a, -1, high), color)
  }
  for (const z of [-1, 1]) {
    bar([-1.4, deck, z * wide], [1.75, deck, z * wide], 0.08, 0.13, steel)
    bar([1.75, deck, z * wide], [4.05, deck - 0.03, z * 0.04], 0.08, 0.13, steel)
    bar([-1.3, deck + 0.2, z * 0.42], [2.3, deck + 0.24, z * 0.34], 0.14, 0.09, carpet)
    bar([-0.86, 0.72, z * 1.08], [0.86, 0.72, z * 1.08], 0.27, 0.04, steel)
    s.box(-1.45, -1.4, deck, deck + 0.12, z * 0.76 - 0.1, z * 0.76 + 0.1, lamp)
    s.box(-1.34, -1.28, deck, 1.62, z * (wide + 0.05) - 0.03, z * (wide + 0.05) + 0.03, tone('#eceae3'))
  }
  bar([3.6, deck - 0.02, 0], [4.95, 0.44, 0], 0.1, 0.1, steel)
  for (const x of [-1.0, 0.55, 1.7]) bar([x, deck + 0.04, -wide], [x, deck + 0.04, wide], 0.08, 0.1, steel)
  // The post for the bow with its winch, and the jack.
  s.box(3.86, 3.95, deck, 1.24, -0.05, 0.05, steel)
  s.box(3.72, 3.9, 1.1, 1.24, -0.1, 0.1, dark)
  if (near) s.box(4.42, 4.49, 0.18, 0.92, 0.1, 0.17, steel)
  for (const x of [-0.43, 0.43])
    for (const z of [-1, 1]) {
      const [out, back] = [z * 1.18, z * 0.98]
      const n = near ? 12 : 6
      for (let i = 0; i < n; i++) {
        const at = (k: number, w: number): V => [x + Math.cos((k / n) * Math.PI * 2) * 0.33, 0.33 + Math.sin((k / n) * Math.PI * 2) * 0.33, w]
        const hub: V = [x, 0.33, out]
        if (z > 0) s.tri(hub, at(i, out), at(i + 1, out), tyre)
        else s.tri(hub, at(i + 1, out), at(i, out), tyre)
        if (!near) continue
        if (z > 0) s.quad(at(i, out), at(i, back), at(i + 1, back), at(i + 1, out), tyre)
        else s.quad(at(i, back), at(i, out), at(i + 1, out), at(i + 1, back), tyre)
        const rim = (k: number): V => [x + Math.cos((k / n) * Math.PI * 2) * 0.18, 0.33 + Math.sin((k / n) * Math.PI * 2) * 0.18, out + z * 0.006]
        if (z > 0) s.tri([x, 0.33, out + 0.006], rim(i), rim(i + 1), trim)
        else s.tri([x, 0.33, out - 0.006], rim(i + 1), rim(i), trim)
      }
    }
  s.shade = [
    [0.1, 0.55, 0, 3.1, 0.12, 1.85],
    [2.9, 0.52, 0, 2.4, 0.1, 0.8],
    [0, 0.4, 0, 1.7, 0.66, 2.36],
  ]
  return s.form()
}
/** A boat out of the water, as she lies on a trailer: her whole hull, down to the keel, and nothing of her sail. */
export function aground(kind: 'runabout' | 'skiff'): Form {
  const made = craft[kind].form({ fine: true, afloat: false })
  const { long, beam } = craft[kind]
  const colours = made.colours.slice()
  return { positions: made.positions.slice(), normals: made.normals!.slice(), colours, paint: Array.from({ length: colours.length / 3 }, () => 1), shade: [[0, 0.35, 0, long * 0.92, 1, beam * 0.8]] }
}

/**
 * A light aeroplane: a cabin under a high wing, a nose, a tapering tail with its plane and fin,
 * and three wheels. About 7.3 m long and 10.9 m across the wing: the size of the single-engine
 * aircraft that use the field, and no particular type.
 */
export function aeroplane(): Form {
  const s = new Shape()
  const belly = 0.62
  s.block(-0.7, 1.5, 0.6, belly, -0.7, 1.3, 0.56, 1.95, white, white, {}, true)
  s.block(1.5, 3.25, 0.5, belly + 0.12, 1.3, 3.25, 0.36, 1.55, white, white, { sides: true, top: true }, true)
  s.block(-4.1, -0.7, 0.5, belly + 0.38, -4.1, -0.7, 0.5, 1.8, white, white)
  // The tail narrows aft: the block above is squared, so its far end is drawn in.
  for (let i = s.positions.length - 30 * 3; i < s.positions.length; i += 3)
    if (s.positions[i] < -4) {
      s.positions[i + 2] *= 0.2
      s.positions[i + 1] = 1.2 + (s.positions[i + 1] - 1.2) * 0.42 + 0.2
    }
  for (const z of [-1, 1]) s.quad([-0.5, 1.3, z * 0.61], [1.2, 1.3, z * 0.61], [1.1, 1.82, z * 0.585], [-0.5, 1.82, z * 0.585], glass)
  s.quad([1.31, 1.4, -0.5], [1.31, 1.4, 0.5], [1.31, 1.9, 0.5], [1.31, 1.9, -0.5], glass)
  s.box(0.0, 1.55, 1.95, 2.08, -5.45, 5.45, white)
  for (const z of [-1, 1]) s.box(0.0, 1.55, 1.955, 2.085, z * 5.45 - (z > 0 ? 0.7 : 0), z * 5.45 + (z > 0 ? 0 : 0.7), white, true)
  s.box(-4.15, -3.3, 1.52, 1.6, -1.7, 1.7, white)
  s.block(-4.15, -3.15, 0.04, 1.6, -4.2, -3.75, 0.03, 2.75, white, white, { sides: true, top: true })
  for (const [x, z] of [[0.35, -1.15], [0.35, 1.15], [2.7, 0]]) {
    s.box(x - 0.2, x + 0.2, 0, 0.4, z - 0.07, z + 0.07, tyre)
    s.box(x - 0.03, x + 0.03, 0.4, belly + 0.1, z - 0.03, z + 0.03, trim)
  }
  s.shade = [
    [-0.4, 1.3, 0, 7.3, 1.3, 1.0],
    [0.78, 2.0, 0, 1.5, 0.14, 10.9],
  ]
  return s.form()
}

/** A helicopter without its rotor: a cabin with a glazed nose, a boom, a fin and two skids. Generic, in no operator's colours. */
export function helicopter(): Form {
  const s = new Shape()
  s.block(-1.7, 1.5, 0.85, 0.75, -1.5, 1.3, 0.78, 2.35, white, white, { sides: true }, true)
  s.block(1.5, 2.75, 0.8, 0.85, 1.3, 2.2, 0.55, 2.0, glass, glass, {}, true)
  s.block(-6.4, -1.7, 0.2, 1.55, -6.4, -1.5, 0.16, 1.95, white, white, {}, true)
  s.block(-6.6, -5.7, 0.05, 1.5, -6.9, -6.3, 0.04, 2.9, white, white, { sides: true, top: true })
  s.box(-0.3, 0.3, 2.35, 2.72, -0.22, 0.22, trim)
  for (const z of [-1, 1]) {
    s.box(-1.6, 2.1, 0, 0.1, z * 1.05 - 0.05, z * 1.05 + 0.05, trim)
    for (const x of [-0.9, 1.2]) s.box(x - 0.04, x + 0.04, 0.1, 0.8, z * 1.0 - 0.04, z * 1.0 + 0.04, trim)
  }
  s.shade = [
    [0.4, 1.4, 0, 4.4, 1.9, 1.7],
    [-4.2, 1.75, 0, 4.6, 0.4, 0.4],
  ]
  return s.form()
}

/** Its rotor: two blades crossed, turned by the mover a little each frame. */
export function rotor(): Form {
  const s = new Shape()
  const blade = tone('#3a3f43')
  s.box(-5.4, 5.4, 0, 0.05, -0.14, 0.14, blade)
  s.box(-0.14, 0.14, 0.001, 0.051, -5.4, 5.4, blade)
  s.shade = []
  return s.form()
}

/** How long and how wide each ship is, in metres. */
export const shipSize = {
  liner: { long: 280, beam: 32 },
  freighter: { long: 180, beam: 28 },
  tanker: { long: 183, beam: 32 },
  tug: { long: 28, beam: 11 },
  barge: { long: 76, beam: 16 },
  police: { long: 12, beam: 3.8 },
} as const
export type Ship = keyof typeof shipSize

/** The outline of a hull seen from above: a squared stern, straight sides and a bow drawn to a point over `nose` metres. */
const hull = (long: number, beam: number, nose: number, inset = 0): [number, number][] => {
  const h = long / 2 - inset,
    w = beam / 2 - inset
  return [
    [-h, -w * 0.8],
    [-h + long * 0.022, -w],
    [h - nose, -w],
    [h - nose * 0.4, -w * 0.56],
    [h, 0],
    [h - nose * 0.4, w * 0.56],
    [h - nose, w],
    [-h + long * 0.022, w],
    [-h, w * 0.8],
  ]
}
/** A band of dark glass along both sides of a deckhouse: a row of windows or balconies from far off. */
const bands = (s: Shape, x0: number, x1: number, w: number, rows: [number, number][]) => {
  for (const [y0, y1] of rows)
    for (const z of [-1, 1]) {
      const out = z * (w + 0.06)
      const face: V[] = [[x0, y0, out], [x1, y0, out], [x1, y1, out], [x0, y1, out]]
      if (z > 0) s.quad(face[0], face[1], face[2], face[3], glass)
      else s.quad(face[3], face[2], face[1], face[0], glass)
    }
}
/** A row of separate windows down both sides of a deckhouse `w` out from the middle line: each `wide` metres in every `pitch`, from `x0` to `x1`. */
const windows = (s: Shape, x0: number, x1: number, w: number, y0: number, y1: number, wide: number, pitch: number, colour: V = glass) => {
  for (let x = x0; x + wide <= x1 + 0.01; x += pitch)
    for (const z of [-1, 1]) {
      const out = z * (w + 0.06)
      const face: V[] = [[x, y0, out], [x + wide, y0, out], [x + wide, y1, out], [x, y1, out]]
      if (z > 0) s.quad(face[0], face[1], face[2], face[3], colour)
      else s.quad(face[3], face[2], face[1], face[0], colour)
    }
}
/**
 * A band along a line of [x, z] corners, from `y0` to `y1`, set `out` metres outside it, each face
 * turned away from `centre`: a stripe round a hull, the glass across the front of a bridge.
 */
const band = (s: Shape, points: [number, number][], y0: number, y1: number, colour: V, centre: [number, number], out = 0.06, closed = false) => {
  const n = closed ? points.length : points.length - 1
  for (let i = 0; i < n; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length]
    let nx = b[1] - a[1],
      nz = a[0] - b[0]
    const l = Math.hypot(nx, nz) || 1
    nx /= l
    nz /= l
    if (nx * ((a[0] + b[0]) / 2 - centre[0]) + nz * ((a[1] + b[1]) / 2 - centre[1]) < 0) {
      nx = -nx
      nz = -nz
    }
    const A: V = [a[0] + nx * out, y0, a[1] + nz * out],
      B: V = [b[0] + nx * out, y0, b[1] + nz * out]
    const C: V = [B[0], y1, B[2]],
      D: V = [A[0], y1, A[2]]
    // The face of A, B, C looks along (-dz, dx) of the way from A to B: put the corners so that it looks out.
    if (-(B[2] - A[2]) * nx + (B[0] - A[0]) * nz >= 0) s.quad(A, B, C, D, colour)
    else s.quad(D, C, B, A, colour)
  }
}

/**
 * A cruise ship's hull seen from above, `inset` metres in from her side: a rounded stern, sides that
 * swell a little amidships, and a bow drawn round to the stem, `rake` metres farther forward than
 * the stem stands at the water. Starboard from the stern to the stem, then port back.
 */
const linerHull = (long: number, beam: number, inset: number, rake: number): [number, number][] => {
  const h = long / 2 - inset,
    w = beam / 2 - inset,
    nose = 62
  const side: [number, number][] = [
    [-h, w * 0.72],
    [-h + 3, w * 0.9],
    [-h + 10, w * 0.975],
    [-h * 0.45, w * 0.995],
    [h * 0.05, w],
    [h - nose, w * 0.995],
  ]
  for (const t of [0.3, 0.55, 0.75, 0.9]) side.push([h - nose + (nose + rake) * t, w * 0.995 * Math.sqrt(1 - t ** 2.3)])
  return [...side, [h + rake, 0], ...[...side].reverse().map(([x, z]): [number, number] => [x, -z])]
}
/** A deckhouse seen from above: square aft, its front drawn round over `round` metres. */
const rounded = (x0: number, x1: number, w: number, round: number): [number, number][] => {
  const side: [number, number][] = [
    [x0, w * 0.92],
    [x0 + 1.5, w],
    [x1 - round, w],
    [x1 - round * 0.45, w * 0.84],
    [x1 - round * 0.12, w * 0.5],
  ]
  return [...side, [x1, 0], ...[...side].reverse().map(([x, z]): [number, number] => [x, -z])]
}

/**
 * A cruise ship: a white hull on a dark band at the waterline, its bow rounded and raked; a boat
 * deck with the lifeboats hung on their davits under the decks above; five decks of balconies,
 * stepped back at the front so they fall away toward the bow; a bridge across the front with its
 * windows; a pool on the top deck; and a raked funnel with a dark top. About 280 m long, 32 m in
 * the beam and 52 m from the water to the funnel's top: the size of the ships that fit under the
 * Sunshine Skyway, and no line's ship. No name, no colours on the funnel.
 */
export function liner(): Form {
  const s = new Shape()
  const { long, beam } = shipSize.liner
  const boot = tone('#223142'),
    deck = tone('#d8d3c6'),
    teak = tone('#bfae8e'),
    lifeboat = tone('#e08a26'),
    canopy = tone('#f2a744'),
    davit = tone('#5f666b'),
    funnel = tone('#e4e1da'),
    smoke = tone('#262b31'),
    gear = tone('#8b9296')
  // The hull: dark along the waterline, white above it to the main deck, a little wider at the deck than at the water.
  s.slab(linerHull(long, beam, 1.6, 0), 0, linerHull(long, beam, 0.7, 2.2), 3.4, boot)
  s.slab(linerHull(long, beam, 0.7, 2.2), 3.4, linerHull(long, beam, 0, 7.5), 13.5, white, deck, { sides: true })
  // A row of portholes along the hull, where the sides run straight.
  windows(s, -60, 74, beam / 2 - 0.3, 8.4, 9.5, 1.3, 4.6)
  // On the bow, the gear the ship is moored and anchored with.
  for (const x of [100, 110]) for (const z of [-1, 1]) s.box(x, x + 2.6, 13.5, 14.5, z * 4 - 1, z * 4 + 1, gear)

  // The boat deck, narrower than the decks over it, with a row of large windows behind the boats.
  s.slab(rounded(-114, 96, 12.6, 18), 13.5, rounded(-114, 96, 12.6, 18), 17.6, white, deck, { sides: true })
  windows(s, -108, 78, 12.6, 14.4, 16.6, 3, 4.4)
  // The lifeboats: eight a side in a row, hung outboard of the boat deck from davits under the deck above.
  const boat: [number, number][] = [
    [-5.5, -1.1],
    [-4.6, -1.7],
    [3.8, -1.7],
    [5.5, 0],
    [3.8, 1.7],
    [-4.6, 1.7],
    [-5.5, 1.1],
  ]
  for (let i = 0; i < 8; i++)
    for (const side of [-1, 1]) {
      const x = -86 + i * 20,
        z = side * 14.3
      const at = (inset: number) => boat.map(([bx, bz]): [number, number] => [x + bx * (1 - inset), z + bz * (1 - inset)])
      s.slab(at(0.25), 14.1, at(0), 16.3, lifeboat, canopy)
      // A davit at each end: an arm down from under the deck above to the boat.
      for (const end of [-3.6, 3.6]) {
        const out = side * 15.25
        const face: V[] = [[x + end - 0.35, 16.3, out], [x + end + 0.35, 16.3, out], [x + end + 0.35, 17.6, out], [x + end - 0.35, 17.6, out]]
        if (side > 0) s.quad(face[0], face[1], face[2], face[3], davit)
        else s.quad(face[3], face[2], face[1], face[0], davit)
      }
    }

  // Five decks of cabins, each with its balconies: a white rail along the deck over a row of dark openings.
  // Each deck is a little shorter than the one under it at both ends, so the front falls away toward the bow.
  for (let k = 0; k < 5; k++) {
    const y0 = 17.6 + k * 3.2,
      x0 = -120 + k * 2.5,
      x1 = 90 - k * 3
    s.slab(rounded(x0, x1, 15.4, 18), y0, rounded(x0, x1, 15.4, 18), y0 + 3.2, white, deck, { sides: true })
    windows(s, x0 + 4, x1 - 18, 15.4, y0 + 0.5, y0 + 2.8, 2.8, 3.6)
    s.box(x0 + 3, x1 - 17, y0 + 0.45, y0 + 1.0, -16, 16, white, true)
  }
  // The bridge across the front of the top deck: its wings out to the ship's side, and dark glass right round its front.
  const bridge: [number, number][] = [
    [60, -16.4],
    [74, -16.4],
    [78, -13],
    [80, -7],
    [80.6, 0],
    [80, 7],
    [78, 13],
    [74, 16.4],
    [60, 16.4],
  ]
  s.slab(bridge, 33.6, bridge, 37.4, white, deck, { sides: true })
  band(s, bridge.slice(1, 8), 35.0, 36.9, glass, [60, 0])
  for (const side of [-1, 1]) band(s, [[60, side * 16.4], [74, side * 16.4]], 35.0, 36.9, glass, [67, 0])
  // The deck over the cabins, behind the bridge.
  s.slab(rounded(-96, 58, 13.2, 14), 33.6, rounded(-96, 58, 13.2, 14), 39.6, white, deck, { sides: true })
  windows(s, -92, 44, 13.2, 34.6, 37, 2.4, 3.6)
  // The mast over the bridge.
  s.box(69, 70.4, 37.4, 45.5, -0.7, 0.7, white)
  s.box(69.2, 70.2, 44.2, 44.8, -4.6, 4.6, white)
  // On the top deck: the pool in its deck, and the lido house forward of it.
  s.quad([-34, 39.63, -9], [-34, 39.63, 9], [22, 39.63, 9], [22, 39.63, -9], teak)
  s.quad([-24, 39.67, -5.2], [-24, 39.67, 5.2], [10, 39.67, 5.2], [10, 39.67, -5.2], tone('#5fb8c6'))
  s.box(26, 40, 39.6, 42.6, -7.5, 7.5, white, true)
  // The funnel: oval, narrowing and raked aft, with a dark top.
  const oval = (x: number, l: number, w: number): [number, number][] => Array.from({ length: 10 }, (_, i) => [x + Math.cos((i / 10) * 2 * Math.PI) * l, Math.sin((i / 10) * 2 * Math.PI) * w] as [number, number])
  s.slab(oval(-60, 12, 5.6), 39.6, oval(-66, 9, 4.4), 50.4, funnel)
  s.slab(oval(-66, 9, 4.4), 50.4, oval(-66.8, 8.4, 4.1), 52.4, smoke)
  s.shade = [
    [0, 6.7, 0, long * 0.95, 13.5, beam * 0.94],
    [-15, 26.5, 0, 205, 26, 29],
  ]
  return s.form()
}

/**
 * A cargo ship or a tanker: a dark hull in the mover's colour, a raised bow, the house and funnel
 * aft, and between them either hatch covers and two cranes or a flat deck with its pipes. Generic.
 */
export function freighter(kind: 'freighter' | 'tanker'): Form {
  const s = new Shape()
  const { long, beam } = shipSize[kind]
  const h = long / 2,
    w = beam / 2
  const boot = tone('#6e3a31'),
    steel = tone('#8d9290'),
    hatch = tone('#7c6f5d'),
    crane = tone('#d8c36a')
  const side = kind === 'tanker' ? 9 : 11
  s.slab(hull(long, beam, 34, 1), 0, hull(long, beam, 34, 0.4), 2.4, boot)
  s.slab(hull(long, beam, 34, 0.4), 2.4, hull(long, beam, 30), side, white, kind === 'tanker' ? tone('#8a4a3c') : steel, { sides: true })
  // The raised bow.
  s.slab([[h - 30, -w + 0.4], [h - 13, -w * 0.58], [h - 1, 0], [h - 13, w * 0.58], [h - 30, w - 0.4]], side, [[h - 30, -w + 0.4], [h - 13, -w * 0.58], [h - 1, 0], [h - 13, w * 0.58], [h - 30, w - 0.4]], side + 3, white, steel, { sides: true })
  // The house aft, with its bridge windows, and the funnel behind it.
  s.box(-h + 12, -h + 30, side, side + 17, -w + 2.5, w - 2.5, tone('#eeece4'))
  bands(s, -h + 13, -h + 29, w - 2.5, [[side + 13.6, side + 15.6]])
  s.quad([-h + 30.06, side + 13.6, w - 3], [-h + 30.06, side + 13.6, -w + 3], [-h + 30.06, side + 15.6, -w + 3], [-h + 30.06, side + 15.6, w - 3], glass)
  s.box(-h + 25, -h + 34, side + 17, side + 19, -w - 0.5, w + 0.5, tone('#eeece4'))
  s.block(-h + 5, -h + 12, 3.2, side, -h + 6, -h + 11, 2.6, side + 22, tone('#3d4347'), tone('#3d4347'))
  if (kind === 'freighter') {
    // Five hatch covers and two cranes between them.
    for (let i = 0; i < 5; i++) {
      const x = -h + 38 + i * 22.5
      s.box(x, x + 18, side, side + 2.2, -w + 4.5, w - 4.5, hatch)
    }
    for (const x of [-h + 58.5, -h + 103.5]) {
      s.box(x - 1.3, x + 1.3, side, side + 16, -1.3, 1.3, crane)
      s.box(x - 1, x + 15, side + 14.6, side + 16, -0.9, 0.9, crane)
    }
  } else {
    // A walkway and pipes down the middle, and the manifold across the deck amidships.
    s.box(-h + 34, h - 32, side, side + 1.6, -1.6, 1.6, steel)
    s.box(-6, 6, side, side + 2.6, -w + 3, w - 3, steel)
  }
  s.shade = [
    [0, side / 2, 0, long * 0.95, side, beam * 0.94],
    [-h + 21, side + 9, 0, 20, 18, beam - 5],
  ]
  return s.form()
}

/**
 * A harbour tug: short and broad, a low hull in the mover's colour inside a thick dark fender, a
 * heavier fender across the bow for pushing, a white house well forward and a raised wheelhouse
 * glazed all round, a mast and a funnel.
 */
export function tug(): Form {
  const s = new Shape()
  const { long, beam } = shipSize.tug
  const house = tone('#eeece4')
  s.slab(hull(long, beam, 8, 0.5), 0, hull(long, beam, 8), 2.8, white, tone('#7f8482'), { sides: true })
  // The fender round her sheer: sides only, so her deck keeps its colour.
  band(s, hull(long, beam, 8), 1.6, 2.9, tyre, [0, 0], 0.35, true)
  s.box(long / 2 - 2.2, long / 2 + 0.9, 0.4, 3.2, -2.4, 2.4, tyre)
  s.box(-3, 8, 2.8, 5.6, -3.8, 3.8, house)
  windows(s, -2, 7, 3.8, 4.0, 5.0, 1.4, 2.2)
  // The wheelhouse, a deck higher, with glass right round it.
  const wheelhouse: [number, number][] = [
    [1.6, -2.9],
    [7.8, -2.9],
    [7.8, 2.9],
    [1.6, 2.9],
  ]
  s.slab(wheelhouse, 5.6, wheelhouse, 9.2, house)
  band(s, wheelhouse, 7.3, 8.8, glass, [4.7, 0], 0.06, true)
  s.box(4.2, 4.8, 9.2, 12.4, -0.3, 0.3, house)
  s.box(4.3, 4.7, 11.6, 11.9, -2, 2, house)
  s.box(-5.4, -3, 2.8, 9.4, -1.2, 1.2, tone('#3d4347'))
  s.shade = [[0, 3, 0, long * 0.94, 6, beam * 0.9]]
  return s.form()
}

/** A deck barge: a plain steel box with raked ends, and a load heaped along it. */
export function barge(): Form {
  const s = new Shape()
  const { long, beam } = shipSize.barge
  const h = long / 2,
    w = beam / 2
  s.block(-h + 5, h - 5, w - 0.3, 0, -h, h, w, 3.4, tone('#4d5356'), tone('#6c7173'))
  s.block(-h + 7, h - 7, w - 1.8, 3.4, -h + 16, h - 16, w - 5.5, 7.6, white, white, { sides: true, top: true })
  s.shade = [[0, 3, 0, long * 0.97, 6, beam * 0.95]]
  return s.form()
}

/**
 * A police launch: a white hull with a blue band round it, a cabin forward of the middle with dark
 * glass, a light bar on its roof, blue to port and red to starboard, and two outboards at the
 * stern. Police colours, and no force's name or crest.
 */
export function police(): Form {
  const s = new Shape()
  const { long, beam } = shipSize.police
  const h = long / 2,
    w = beam / 2
  const blue = tone('#1f4f9c'),
    red = tone('#c8322b'),
    lamp = tone('#2e6fe0'),
    motor = tone('#33393d')
  s.slab(hull(long, beam, 4.2, 0.6), 0, hull(long, beam, 4.2), 1.5, white, tone('#e6e4de'))
  band(s, hull(long, beam, 4.2, 0.2), 0.7, 1.15, blue, [0, 0], 0.04, true)
  // The cabin, its glass and the light bar.
  s.block(-2.8, 2.6, w - 0.35, 1.5, -2.4, 1.6, w - 0.6, 3.2, white, white)
  windows(s, -2.3, 1.3, w - 0.5, 2.25, 2.95, 1.6, 1.8)
  s.quad([1.78, 3.0, -(w - 0.55)], [1.78, 3.0, w - 0.55], [2.2, 2.25, w - 0.45], [2.2, 2.25, -(w - 0.45)], glass)
  s.box(-0.7, 0.5, 3.2, 3.5, -0.85, 0, lamp)
  s.box(-0.7, 0.5, 3.2, 3.5, 0, 0.85, red)
  // Two outboards on the transom.
  for (const z of [-0.7, 0.7]) s.box(-h - 0.6, -h + 0.1, 0.1, 1.7, z - 0.32, z + 0.32, motor)
  s.shade = [
    [0, 0.8, 0, long * 0.95, 1.6, beam * 0.9],
    [-0.4, 2.4, 0, 5.2, 1.7, beam - 1.1],
  ]
  return s.form()
}

export type Rig = 'bare' | 'sail'
/**
 * One of the marina's boats as a mover: the same model the dock shows, drawn close to. Under sail
 * a sloop or a racing keelboat is given a mainsail and a jib on the spars it already has; the
 * dinghy already carries hers.
 */
export function boat(kind: Craft, rig: Rig = 'bare'): Form {
  const made = craft[kind].form({ fine: true, afloat: true })
  const positions = made.positions.slice(),
    normals = made.normals!.slice(),
    colours = made.colours.slice()
  // The dock tints every part of a boat but a kayak's dark seat: so does the mover.
  const paint: number[] = []
  for (let i = 0; i < colours.length; i += 3) paint.push(kind !== 'kayak' || colours[i] > 0.5 ? 1 : 0)
  const s = new Shape()
  if (rig === 'sail' && (kind === 'sloop' || kind === 'racer')) {
    const sail = tone('#fbfaf5')
    // Where the mast stands, the height of its foot and of its head, the boom's height and length, and the stem.
    const [step, foot, head, boom, back, stem, tack] = kind === 'sloop' ? [1.1, 0.95, 0.95 + 12.4, 2.3, 4.2, 4.75, 1.3] : [0.75, 0.68, 0.68 + 9.4, 1.55, 2.9, 3.35, 0.84]
    // The mainsail, let out a little to leeward, and the jib ahead of the mast: flat panels, seen from both sides.
    s.tri([step - 0.05, head - 0.3, 0], [step - 0.05, boom, 0], [step - back, boom + 0.05, 0.75], sail)
    s.tri([step + 0.05, foot + (head - foot) * 0.9, 0], [stem, tack, 0], [step - 0.4, boom - 0.1, 0.62], sail)
  }
  const { long, beam } = craft[kind]
  const high = kind === 'kayak' ? 0.4 : kind === 'cruiser' ? 2.6 : 1.1
  const shade: Form['shade'] = [[0, high / 2, 0, long * 0.92, high, beam * 0.82]]
  const tall = kind === 'sloop' ? 13 : kind === 'racer' ? 10 : kind === 'dinghy' ? 5 : kind === 'catamaran' ? 9 : 0
  if (tall) shade.push([0.2, tall / 2, 0, rig === 'sail' || kind === 'dinghy' ? long * 0.4 : 0.2, tall, 0.2])
  return {
    positions: positions.concat(s.positions),
    normals: normals.concat(s.normals),
    colours: colours.concat(s.colours),
    paint: paint.concat(s.paint),
    shade,
  }
}

// ---------------------------------------------------------------------------------------------
// What people have with them.
// ---------------------------------------------------------------------------------------------

/** A round thing about the vertical: rings of [radius, height] from the foot up, in so many sides, each ring's color its own. */
function turnedForm(s: Shape, rings: [r: number, y: number][], sides: number, color: (ring: number, side: number) => { tone: V; painted?: boolean }, lid = true) {
  const at = (k: number, i: number): V => [Math.cos((i / sides) * Math.PI * 2) * rings[k][0], rings[k][1], Math.sin((i / sides) * Math.PI * 2) * rings[k][0]]
  for (let k = 0; k + 1 < rings.length; k++)
    for (let i = 0; i < sides; i++) {
      const { tone: c, painted } = color(k, i)
      if (rings[k + 1][0] < 1e-3) s.tri(at(k, i), [0, rings[k + 1][1], 0], at(k, i + 1), c, painted)
      else s.quad(at(k, i), at(k + 1, i), at(k + 1, i + 1), at(k, i + 1), c, painted)
    }
  const top = rings.length - 1
  if (lid && rings[top][0] > 1e-3)
    for (let i = 1; i + 1 < sides; i++) {
      const { tone: c, painted } = color(top, i)
      s.tri(at(top, 0), at(top, i + 1), at(top, i), c, painted)
    }
}
/** A towel laid out, 1.75 m long, with a stripe across each end and a fold or two in it. */
export function towel(): Form {
  const s = new Shape()
  const [w, y] = [0.42, 0.025]
  const stops: [number, boolean][] = [[-0.88, true], [-0.7, false], [-0.6, true], [0.6, false], [0.7, true], [0.88, true]]
  for (let i = 0; i + 1 < stops.length; i++) {
    const [a, painted] = stops[i],
      b = stops[i + 1][0]
    s.quad([a, y, -w], [a, y, w], [b, y, w], [b, y, -w], tone(painted ? '#ffffff' : '#f3efe4'), painted)
  }
  s.box(-0.88, 0.88, 0, y - 0.004, -w, w, tone('#ffffff'), true)
  return s.form()
}
/** A beach bag with its two handles, standing open. */
export function bag(): Form {
  const s = new Shape()
  s.block(-0.2, 0.2, 0.1, 0, -0.25, 0.25, 0.15, 0.34, white, tone('#3a3a36'), { sides: true })
  for (const z of [-0.13, 0.13]) {
    s.box(-0.1, -0.07, 0.3, 0.5, z - 0.012, z + 0.012, tone('#d8cdb4'))
    s.box(0.07, 0.1, 0.3, 0.5, z - 0.012, z + 0.012, tone('#d8cdb4'))
    s.box(-0.1, 0.1, 0.48, 0.51, z - 0.012, z + 0.012, tone('#d8cdb4'))
  }
  return s.form()
}
/** A cool box: a body in one color, a pale lid with a rim, a handle over it. */
export function cooler(): Form {
  const s = new Shape()
  s.block(-0.27, 0.27, 0.16, 0, -0.29, 0.29, 0.18, 0.3, white, white, { sides: true })
  s.box(-0.31, 0.31, 0.3, 0.38, -0.2, 0.2, tone('#f1efe8'))
  s.box(-0.31, -0.29, 0.2, 0.42, -0.22, 0.22, tone('#c9cbc8'))
  s.box(0.29, 0.31, 0.2, 0.42, -0.22, 0.22, tone('#c9cbc8'))
  return s.form()
}
/** A beach umbrella: eight panels, every other one pale, on a pole that leans a little. */
export function parasol(): Form {
  const s = new Shape()
  const pale = tone('#f4f0e4')
  turnedForm(s, [[1.12, 1.86], [0.98, 1.97], [0.55, 2.13], [0, 2.2]], 16, (_, i) => ({ tone: (i >> 1) % 2 ? pale : white, painted: !((i >> 1) % 2) }), false)
  // Its underside, in its own shade.
  for (let i = 0; i < 16; i++) {
    const p = (k: number, r: number, y: number): V => [Math.cos((k / 16) * Math.PI * 2) * r, y, Math.sin((k / 16) * Math.PI * 2) * r]
    const c = (i >> 1) % 2 ? tone('#b9b5a8') : tone('#a5a5a5')
    s.tri(p(i, 1.11, 1.85), p(i + 1, 1.11, 1.85), [0, 2.14, 0], c, !((i >> 1) % 2))
  }
  s.box(-0.02, 0.02, 0, 2.28, -0.02, 0.02, tone('#e9e6dd'))
  return s.form()
}
/** A low folding chair for the beach: cloth on a frame of tubes. */
export function beachChair(): Form {
  const s = new Shape()
  const tube = tone('#c9cdcf')
  s.quad([-0.22, 0.2, -0.26], [-0.22, 0.2, 0.26], [0.26, 0.27, 0.26], [0.26, 0.27, -0.26], white, true)
  s.quad([-0.52, 0.72, -0.26], [-0.52, 0.72, 0.26], [-0.22, 0.2, 0.26], [-0.22, 0.2, -0.26], white, true)
  s.quad([-0.22, 0.19, -0.26], [-0.22, 0.19, 0.26], [-0.52, 0.71, 0.26], [-0.52, 0.71, -0.26], tone('#b8b8b8'), true)
  for (const z of [-0.28, 0.28]) {
    s.box(-0.24, 0.28, 0, 0.03, z - 0.015, z + 0.015, tube)
    s.box(0.24, 0.27, 0, 0.42, z - 0.015, z + 0.015, tube)
    s.box(-0.26, -0.23, 0, 0.42, z - 0.015, z + 0.015, tube)
    s.box(-0.34, 0.28, 0.42, 0.45, z - 0.025, z + 0.025, tube)
  }
  return s.form()
}
/** A child's bucket. */
export function bucket(): Form {
  const s = new Shape()
  turnedForm(s, [[0.08, 0], [0.115, 0.2]], 8, (k) => (k ? { tone: tone('#c9b48c') } : { tone: white, painted: true }))
  return s.form()
}
/** A paddle with a blade at each end, along z with its middle at 0: `paddleAt` says how it is held. */
export function paddle(): Form {
  const s = new Shape()
  const shaft = tone('#2a2e31')
  s.box(-0.016, 0.016, -0.016, 0.016, -0.84, 0.84, shaft)
  for (const k of [-1, 1]) {
    // Each blade is turned a little about the shaft, so that it is seen from above as well as from ahead.
    const at = (z: number, half: number): [V, V] => [[-half * 0.55, half * 0.83, z * k], [half * 0.55, -half * 0.83, z * k]]
    const rows = [at(0.8, 0.02), at(0.92, 0.085), at(1.12, 0.09), at(1.22, 0.045)]
    for (let i = 0; i + 1 < rows.length; i++) {
      s.quad(rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0], white, true)
      s.quad(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1], white, true)
    }
  }
  return s.form()
}
