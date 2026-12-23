// A building under its real roof: the planes the 2025 lidar found (data/scene/roofs-2026.json),
// with the walls that stand under them.
//
// The survey gives each plane as a polygon with a height at every corner, and nothing else. What
// has to stand between them is worked out here, and nowhere claimed as a reading: the walls run
// from the ground up to whatever plane lies over the outline, a plane that stands higher than its
// neighbour has a wall down to it, and a plane that ends in the air has the edge of its eave.
import { ShapeUtils, Vector2 } from 'three'
import type { RoofShape } from '../../content/scene'
import { local, type Point } from '../geo'
import { street } from './route'
import type { Tools } from './parts'

type XY = [number, number]
type P = [x: number, y: number, z: number]
export type Plane = {
  /** The outer ring counter-clockwise, then any holes clockwise: street metres, and height above the floor line. */
  rings: P[][]
  west: number
  east: number
  south: number
  north: number
  /** The height of the plane over a point: a + b x + c y. */
  a: number
  b: number
  c: number
  /** Metres of rise to a metre of run. */
  pitch: number
  /** The heights of its lowest and highest corners. */
  low: number
  high: number
}
/** A thing standing on the roof. */
export type Unit = { ring: XY[]; base: number; top: number; kind: string }
export const unitKinds = ['plant', 'chimney', 'vent', 'skylight', 'solar', 'hatch', 'other'] as const

const signed = (ring: P[]) => ring.reduce((n, [x, y], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2

/** The planes and units of a compiled roof, in street metres. Its figures are centimetres from the outline's first corner. */
export function planes(shape: RoofShape, corner: Point): { faces: Plane[]; units: Unit[] } {
  const [x0, z0] = local(corner)
  const place = (x: number, z: number): XY => street(x0 + x / 100, z0 + z / 100) as XY
  const faces: Plane[] = []
  for (const flat of shape.f) {
    const rings = flat.map((ring, k) => {
      const out: P[] = []
      for (let i = 0; i + 2 < ring.length; i += 3) out.push([...place(ring[i], ring[i + 1]), ring[i + 2] / 100])
      return signed(out) < 0 === (k === 0) ? out.reverse() : out
    })
    const outer = rings[0]
    if (!outer || outer.length < 3 || Math.abs(signed(outer)) < 0.05) continue
    // Lower than a person's chest it is a terrace or a stack of something, and no roof.
    if (outer.every((p) => p[2] < 1.5)) continue
    // The plane through the corners, by least squares about their middle.
    const n = outer.length
    const mid = [0, 1, 2].map((k) => outer.reduce((sum, p) => sum + p[k], 0) / n)
    let xx = 0,
      xy = 0,
      yy = 0,
      xz = 0,
      yz = 0
    for (const [x, y, z] of outer) {
      const [dx, dy, dz] = [x - mid[0], y - mid[1], z - mid[2]]
      xx += dx * dx
      xy += dx * dy
      yy += dy * dy
      xz += dx * dz
      yz += dy * dz
    }
    const det = xx * yy - xy * xy
    const b = Math.abs(det) > 1e-6 ? (xz * yy - yz * xy) / det : 0,
      c = Math.abs(det) > 1e-6 ? (yz * xx - xz * xy) / det : 0
    const xs = outer.map((p) => p[0]),
      ys = outer.map((p) => p[1])
    faces.push({ rings, west: Math.min(...xs), east: Math.max(...xs), south: Math.min(...ys), north: Math.max(...ys), a: mid[2] - b * mid[0] - c * mid[1], b, c, pitch: Math.hypot(b, c), low: Math.min(...outer.map((p) => p[2])), high: Math.max(...outer.map((p) => p[2])) })
  }
  const units = (shape.u ?? []).map(([x, z, long, wide, turn, base, top, kind]): Unit => {
    const [ux, uz] = [Math.sin((turn * Math.PI) / 180), -Math.cos((turn * Math.PI) / 180)]
    const at = (u: number, v: number) => place(x + ux * u - uz * v, z + uz * u + ux * v)
    const [l, w] = [long / 2, wide / 2]
    const ring = [at(-l, -w), at(l, -w), at(l, w), at(-l, w)]
    const twice = ring.reduce((n, [a, b], i) => n + a * ring[(i + 1) % 4][1] - ring[(i + 1) % 4][0] * b, 0)
    return { ring: twice < 0 ? ring.reverse() : ring, base: base / 100, top: top / 100, kind: unitKinds[kind] ?? 'other' }
  })
  return { faces, units }
}

/** Whether a point lies in a plane's outline and in none of its holes. */
export function over(f: Plane, x: number, y: number) {
  if (x < f.west || x > f.east || y < f.south || y > f.north) return false
  let hit = false
  for (const ring of f.rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i],
        [bx, by] = ring[j]
      if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) hit = !hit
    }
  return hit
}
export const heightAt = (f: Plane, x: number, y: number) => f.a + f.b * x + f.c * y
/** The highest plane over a point, or nothing. */
export function above(faces: Plane[], x: number, y: number, but?: Plane) {
  let best: Plane | undefined,
    high = -Infinity
  for (const f of faces) {
    if (f === but || !over(f, x, y)) continue
    const h = heightAt(f, x, y)
    if (h > high) [best, high] = [f, h]
  }
  return best
}
/** The plane whose edge lies nearest a point, and how far off it is. */
function nearest(faces: Plane[], x: number, y: number) {
  let best: Plane | undefined,
    least = Infinity
  for (const f of faces) {
    if (Math.max(f.west - x, x - f.east, 0) + Math.max(f.south - y, y - f.north, 0) > least) continue
    for (const ring of f.rings)
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[j],
          dx = ring[i][0] - ax,
          dy = ring[i][1] - ay
        const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
        const far = Math.hypot(x - ax - dx * k, y - ay - dy * k)
        if (far < least) [best, least] = [f, far]
      }
  }
  return { face: best, far: least }
}
export type Run = { a: XY; b: XY; /** Height of the plane over each end. */ za: number; zb: number; face?: Plane }
/**
 * A wall line cut wherever the plane over it changes, with the height of the roof over each end of
 * each piece. Where nothing lies over it (a wall a little outside the roof the lidar saw) the
 * nearest plane within two metres is carried on to it, and past that the wall stands at `least`.
 */
export function profile(faces: Plane[], a: XY, b: XY, least: number): Run[] {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  const long = Math.hypot(dx, dy)
  if (long < 0.02) return []
  const cuts = [0, 1]
  const [w, e, s, n] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]
  for (const f of faces) {
    if (f.west > e || f.east < w || f.south > n || f.north < s) continue
    for (const ring of f.rings)
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [px, py] = ring[j],
          qx = ring[i][0] - px,
          qy = ring[i][1] - py
        const det = dx * qy - dy * qx
        if (Math.abs(det) < 1e-9) continue
        const t = ((px - a[0]) * qy - (py - a[1]) * qx) / det,
          u = ((px - a[0]) * dy - (py - a[1]) * dx) / det
        if (t > 0 && t < 1 && u >= -1e-6 && u <= 1 + 1e-6) cuts.push(t)
      }
  }
  cuts.sort((p, q) => p - q)
  const out: Run[] = []
  let from = 0
  for (let i = 1; i < cuts.length; i++) {
    // Slivers go with the piece after them.
    if ((cuts[i] - from) * long < 0.04 && i < cuts.length - 1) continue
    const at = (t: number): XY => [a[0] + dx * t, a[1] + dy * t]
    const mid = at((from + cuts[i]) / 2)
    let face = above(faces, mid[0], mid[1])
    if (!face) {
      const near = nearest(faces, mid[0], mid[1])
      if (near.far < 2) face = near.face
    }
    const p = at(from),
      q = at(cuts[i])
    // A steep plane carried on past its edge would soon stand over its own ridge: it goes no higher or lower than its corners.
    const under = (at: XY) => (face ? Math.max(face.low, Math.min(face.high, heightAt(face, ...at))) : least)
    const run: Run = { a: p, b: q, za: under(p), zb: under(q), face }
    const last = out[out.length - 1]
    // Two pieces under one plane are one piece of wall.
    if (last && last.face === face) [last.b, last.zb] = [run.b, run.zb]
    else out.push(run)
    from = cuts[i]
  }
  return out
}
/** How deep the edge of an eave is drawn, in metres. */
export const eaveDepth = 0.18

/** An edge of a plane: what it stands against, for the walls and eaves between planes. */
export type Edge = { a: P; b: P; /** The height of what lies on the other side, at each end; nothing where that is open air. */ low?: [number, number]; face: Plane }
/** Every edge of every plane, cut where its neighbour changes. Edges flush with their neighbour are left out. */
export function edges(faces: Plane[]): Edge[] {
  const out: Edge[] = []
  const corners = faces.flatMap((f) => f.rings.flat())
  for (const f of faces)
    for (const ring of f.rings)
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length]
        const dx = b[0] - a[0],
          dy = b[1] - a[1],
          long = Math.hypot(dx, dy)
        if (long < 0.03) continue
        const cuts = [0, 1]
        for (const [x, y] of corners) {
          const t = ((x - a[0]) * dx + (y - a[1]) * dy) / (long * long)
          if (t * long < 0.05 || (1 - t) * long < 0.05) continue
          if (Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / long < 0.06) cuts.push(t)
        }
        cuts.sort((p, q) => p - q)
        // Outside a counter-clockwise ring is on its right.
        const [ox, oy] = [dy / long, -dx / long]
        let from = 0
        for (let k = 1; k < cuts.length; k++) {
          if ((cuts[k] - from) * long < 0.05 && k < cuts.length - 1) continue
          const at = (t: number): P => [a[0] + dx * t, a[1] + dy * t, a[2] + (b[2] - a[2]) * t]
          const [p, q, m] = [at(from), at(cuts[k]), at((from + cuts[k]) / 2)]
          from = cuts[k]
          const beside = above(faces, m[0] + ox * 0.08, m[1] + oy * 0.08, f)
          if (!beside) {
            out.push({ a: p, b: q, face: f })
            continue
          }
          const low: [number, number] = [heightAt(beside, p[0], p[1]), heightAt(beside, q[0], q[1])]
          if (p[2] - low[0] < 0.09 && q[2] - low[1] < 0.09) continue
          out.push({ a: p, b: q, low: [Math.min(low[0], p[2]), Math.min(low[1], q[2])], face: f })
        }
      }
  return out
}
/** The flattest a plane may be and still be drawn as a pitched roof: about 7 degrees. */
export const pitchedFrom = 0.12

/** A step between two planes lower than this, in metres, is a lap of the roof and no wall. */
export const lowStep = 0.45

export type Paint = { wall: string; slope: string; deck: string; trim: string }
/**
 * Draws a building under its real roof: planes, the walls under them and between them, and the
 * edges of the eaves. `foot` is where the walls start, `floor` the line heights are counted from.
 */
export function raise(t: Tools, { faces }: { faces: Plane[] }, outlines: XY[][], paint: Paint, foot: number, floor: number, least: number) {
  for (const ring of outlines)
    for (let i = 0; i < ring.length; i++)
      for (const run of profile(faces, ring[i], ring[(i + 1) % ring.length], least)) {
        // The wall is a rectangle up to the lower end of the roof over it, and the gable above that is its own face.
        const [za, zb] = [floor + Math.max(run.za, 0.4), floor + Math.max(run.zb, 0.4)],
          low = Math.min(za, zb)
        t.quad(paint.wall, [...run.a, foot], [...run.b, foot], [...run.b, low], [...run.a, low])
        if (Math.abs(za - zb) > 0.02) t.quad(paint.wall, [...run.a, low], [...run.b, low], za > zb ? [...run.a, za] : [...run.b, zb])
      }
  for (const f of faces) {
    const color = f.pitch >= pitchedFrom ? paint.slope : paint.deck
    const all = f.rings.flat()
    for (const [a, b, c] of ShapeUtils.triangulateShape(
      f.rings[0].map(([x, y]) => new Vector2(x, y)),
      f.rings.slice(1).map((h) => h.map(([x, y]) => new Vector2(x, y))),
    ))
      t.quad(color, [all[a][0], all[a][1], floor + all[a][2]], [all[b][0], all[b][1], floor + all[b][2]], [all[c][0], all[c][1], floor + all[c][2]])
  }
  for (const { a, b, low, face } of edges(faces)) {
    const [la, lb] = low ?? [a[2] - eaveDepth, b[2] - eaveDepth]
    // A low step is flashing in the colour of its roof; only a taller one shows wall.
    const step = low && Math.max(a[2] - la, b[2] - lb) < lowStep ? (face.pitch >= pitchedFrom ? paint.slope : paint.deck) : paint.wall
    t.quad(low ? step : paint.trim, [a[0], a[1], floor + la], [b[0], b[1], floor + lb], [b[0], b[1], floor + b[2]], [a[0], a[1], floor + a[2]])
  }
}
