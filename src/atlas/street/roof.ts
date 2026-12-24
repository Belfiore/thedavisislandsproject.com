// A building under its real roof: the planes the 2025 lidar found (data/scene/roofs-2026.json),
// with the walls that stand under them.
//
// The survey gives each plane as a polygon with a height at every corner, and nothing else. What
// has to stand between them is worked out here, and nowhere claimed as a reading: the walls run
// from the ground up to whatever plane lies over the outline, a plane that stands higher than its
// neighbour has a wall down to it, and a plane that ends in the air has the edge of its eave.
import { ShapeUtils, Vector2 } from 'three'
import type { RoofCover, RoofShape } from '../../content/scene'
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
  /** Whether it is laid in the covering of the slopes: every slope is, and so is a sliver of flat between them. */
  sloped: boolean
  /** Whether slopes run level into a flat all round, so that it is their ridge or their crown. */
  ringed?: boolean
  /** The colour and the covering of this plane alone, where they are not those of the rest of its roof. */
  own?: [color: string, cover?: RoofCover]
}
/** A thing standing on the roof. */
export type Unit = { ring: XY[]; base: number; top: number; kind: string }
/** A pergola: bars with the sky between them, on posts. The upper bars run along the first side of its ring. */
export type Pergola = { ring: P[]; color: string }
export const unitKinds = ['plant', 'chimney', 'vent', 'skylight', 'solar', 'hatch', 'other', 'dome'] as const

const signed = (ring: P[]) => {
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i],
      q = ring[i + 1 < ring.length ? i + 1 : 0]
    sum = sum + p[0] * q[1] - q[0] * p[1]
  }
  return sum / 2
}

/** The planes and units of a compiled roof, in street metres. Its figures are centimetres from the outline's first corner. */
export function planes(shape: RoofShape, corner: Point): { faces: Plane[]; units: Unit[]; bars: Pergola[] } {
  const [x0, z0] = local(corner)
  const place = (x: number, z: number): XY => street(x0 + x / 100, z0 + z / 100) as XY
  const faces: Plane[] = []
  const tall = Math.max(...shape.f.map(([ring]) => ring.reduce((n, h, i) => (i % 3 === 2 ? Math.max(n, h) : n), 0))) / 100
  for (const [which, flat] of shape.f.entries()) {
    const rings = flat.map((ring, k) => {
      const out: P[] = []
      for (let i = 0; i + 2 < ring.length; i += 3) {
        const at = place(ring[i], ring[i + 1])
        out.push([at[0], at[1], ring[i + 2] / 100])
      }
      return signed(out) < 0 === (k === 0) ? out.reverse() : out
    })
    const outer = rings[0]
    if (!outer || outer.length < 3 || Math.abs(signed(outer)) < 0.05) continue
    // Lower than a person's chest it is a terrace or a stack of something, and no roof. A few square metres at the
    // height of a head beside a house are a shed of bins, a fence or its hedge.
    if (outer.every((p) => p[2] < 1.5) || (outer.every((p) => p[2] < 2.3) && Math.abs(signed(outer)) < 8 && tall > 2.6)) continue
    // The plane through the corners, by least squares about their middle.
    const n = outer.length
    const mid: P = [0, 0, 0]
    let [west, east, south, north, low, high] = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]
    for (const p of outer) {
      mid[0] += p[0]
      mid[1] += p[1]
      mid[2] += p[2]
      west = Math.min(west, p[0])
      east = Math.max(east, p[0])
      south = Math.min(south, p[1])
      north = Math.max(north, p[1])
      low = Math.min(low, p[2])
      high = Math.max(high, p[2])
    }
    mid[0] /= n
    mid[1] /= n
    mid[2] /= n
    let xx = 0,
      xy = 0,
      yy = 0,
      xz = 0,
      yz = 0
    for (const p of outer) {
      const dx = p[0] - mid[0],
        dy = p[1] - mid[1],
        dz = p[2] - mid[2]
      xx += dx * dx
      xy += dx * dy
      yy += dy * dy
      xz += dx * dz
      yz += dy * dz
    }
    const det = xx * yy - xy * xy
    const b = Math.abs(det) > 1e-6 ? (xz * yy - yz * xy) / det : 0,
      c = Math.abs(det) > 1e-6 ? (yz * xx - xz * xy) / det : 0
    faces.push({ rings, west, east, south, north, a: mid[2] - b * mid[0] - c * mid[1], b, c, pitch: Math.hypot(b, c), low, high, sloped: Math.hypot(b, c) >= pitchedFrom, ...(shape.dyed?.[which] ? { own: shape.dyed[which] } : {}) })
  }
  for (const f of faces) if (!f.sloped) laps(f, faces)
  const units = (shape.u ?? []).map(([x, z, long, wide, turn, base, top, kind]): Unit => {
    const [ux, uz] = [Math.sin((turn * Math.PI) / 180), -Math.cos((turn * Math.PI) / 180)]
    const at = (u: number, v: number) => place(x + ux * u - uz * v, z + uz * u + ux * v)
    const [l, w] = [long / 2, wide / 2]
    const ring = [at(-l, -w), at(l, -w), at(l, w), at(-l, w)]
    const twice = ring.reduce((n, [a, b], i) => n + a * ring[(i + 1) % 4][1] - ring[(i + 1) % 4][0] * b, 0)
    return { ring: twice < 0 ? ring.reverse() : ring, base: base / 100, top: top / 100, kind: unitKinds[kind] ?? 'other' }
  })
  const bars = (shape.bars ?? []).map(([ring, color]): Pergola => ({ color, ring: [0, 3, 6, 9].map((i): P => [...place(ring[i], ring[i + 1]), ring[i + 2] / 100]) }))
  return { faces, units, bars }
}

/**
 * A flat ridge, a cricket behind a chimney or a gusset between two hips: a narrow piece of near
 * flat roof that runs level into the slopes round it. It is laid in their covering, not in the
 * membrane of a real deck.
 */
function laps(f: Plane, faces: Plane[]) {
  const ring = f.rings[0]
  let round = 0,
    flush = 0
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]],
      long = Math.hypot(dx, dy)
    round += long
    if (long < 0.05) return
    const [x, y] = [(a[0] + b[0]) / 2 + (dy / long) * 0.1, (a[1] + b[1]) / 2 - (dx / long) * 0.1]
    const beside = above(faces, x, y, f)
    if (beside && beside.pitch >= pitchedFrom && Math.abs(heightAt(beside, x, y) - (a[2] + b[2]) / 2) < 0.3) flush += long
  })
  const wide = (2 * Math.abs(signed(ring))) / round
  f.sloped = flush > round * 0.5 && wide < 1.3
  f.ringed = flush > round * 0.7 && wide < 3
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
/** The plane whose edge lies nearest a point, how far off it is, and the place just inside that edge. */
export function nearest(faces: Plane[], x: number, y: number) {
  let best: Plane | undefined,
    least = Infinity,
    at: XY = [x, y]
  for (const f of faces) {
    if (Math.max(f.west - x, x - f.east, 0) + Math.max(f.south - y, y - f.north, 0) > least) continue
    for (const ring of f.rings)
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[j],
          dx = ring[i][0] - ax,
          dy = ring[i][1] - ay
        const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
        const far = Math.hypot(x - ax - dx * k, y - ay - dy * k)
        if (far >= least) continue
        ;[best, least] = [f, far]
        // Inside is on the left of an edge. At a corner the place is a step along the edge as well.
        const long = Math.hypot(dx, dy) || 1,
          in_ = Math.max(Math.min(0.5, within / long), Math.min(1 - Math.min(0.5, within / long), k))
        at = [ax + dx * in_ - (dy / long) * within, ay + dy * in_ + (dx / long) * within]
      }
  }
  return { face: best, far: least, at }
}
/** How far inside the edge of the roof a wall is brought that the outline has a little outside it, in metres. */
const within = 0.04
export type Run = { a: XY; b: XY; /** Height of the plane over each end. */ za: number; zb: number; face?: Plane; /** A piece that closes a slit between two walls. */ patch?: boolean }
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
  let from = 0,
    strayed = false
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
    // Two pieces under one plane are one piece of wall, unless one of them stands out past its edge.
    const beyond = !!face && !over(face, ...mid) && nearest([face], ...mid).far > 0.05
    if (last && last.face === face && !beyond && !strayed) [last.b, last.zb] = [run.b, run.zb]
    else out.push(run)
    strayed = beyond
    from = cuts[i]
  }
  return out
}
/** How deep the edge of an eave is drawn, in metres. */
export const eaveDepth = 0.18
/**
 * How far under the roof a wall is drawn to end. Drawn right up to it the two share an edge, and the wall comes
 * through the roof as a dotted line. The edge of the eave hangs lower than this, so no gap shows under it.
 */
const tucked = eaveDepth - 0.01

/** An edge of a plane: what it stands against, for the walls and eaves between planes. */
export type Edge = { a: P; b: P; /** The height of what lies on the other side, at each end; nothing where that is open air. */ low?: [number, number]; face: Plane }
/** What was worked out of a roof already: its walls, its eaves and its windows each ask for the same. */
const edged = new WeakMap<Plane[], Edge[]>()
const enclosed = new WeakMap<Plane[], { outlines: XY[][]; least: number; runs: Run[] }>()
/** Every edge of every plane, cut where its neighbour changes. Edges flush with their neighbour are left out. */
export function edges(faces: Plane[]): readonly Edge[] {
  const known = edged.get(faces)
  if (known) return known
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
        const west = Math.min(a[0], b[0]) - 0.06,
          east = Math.max(a[0], b[0]) + 0.06,
          south = Math.min(a[1], b[1]) - 0.06,
          north = Math.max(a[1], b[1]) + 0.06
        for (const corner of corners) {
          const x = corner[0],
            y = corner[1]
          if (x < west || x > east || y < south || y > north) continue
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
  edged.set(faces, out)
  return out
}
/** The flattest a plane may be and still be drawn as a pitched roof: about 7 degrees. */
export const pitchedFrom = 0.12

/** A step between two planes lower than this, in metres, is a lap of the roof and no wall. */
export const lowStep = 0.45

/** How far outside the roof a wall of the outline may stand before the roof is believed and not the outline. */
const astray = 1.15
const alongside = (rings: XY[][], x: number, y: number) => {
  let far = Infinity,
    hit = false
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[j],
        [bx, by] = ring[i],
        dx = bx - ax,
        dy = by - ay
      const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
      far = Math.min(far, Math.hypot(x - ax - dx * k, y - ay - dy * k))
      if (by > y !== ay > y && x < bx + ((y - by) / (ay - by)) * (ax - bx)) hit = !hit
    }
  return { hit, far }
}
/** A piece of wall that stands a little outside the roof, brought in under its edge. */
function sheltered(faces: Plane[], run: Run): Run[] {
  const n = Math.max(1, Math.round(Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1]) / 0.4))
  const under = Array.from({ length: n + 1 }, (_, k) => {
    const [x, y] = [run.a[0] + ((run.b[0] - run.a[0]) * k) / n, run.a[1] + ((run.b[1] - run.a[1]) * k) / n]
    const near = nearest(faces, x, y)
    const face = above(faces, x, y)
    // Where the wall beside it crosses the edge the two still meet. A sample farther out than the
    // outline as a whole is still brought in: leaving it would let the wall poke past the eave.
    const at: XY = face || near.far < 0.05 ? [x, y] : near.at
    const own = face ?? near.face!
    return { at, own, z: Math.max(own.low, Math.min(own.high, heightAt(own, ...at))) }
  })
  const out: Run[] = []
  // Each pulled sample is joined only to the next: a longer chord can cut a concave eave and stand outside the roof.
  for (let k = 1; k <= n; k++) {
    const [p, end] = [under[k - 1], under[k]]
    if (Math.hypot(end.at[0] - p.at[0], end.at[1] - p.at[1]) > 0.02) out.push({ a: p.at, b: end.at, za: p.own === end.own ? p.z : Math.max(end.own.low, Math.min(end.own.high, heightAt(end.own, ...p.at))), zb: end.z, face: end.own })
  }
  return out
}
/**
 * The outer walls of a building, in pieces, each with the height of the roof over its ends.
 *
 * They stand on the outline wherever the roof reaches it. An outline can also take in ground the
 * lidar found no roof on: a court, a terrace, a wing pulled down since it was drawn. A wall round
 * that would be a pen with the grass showing in it, so there the wall comes in to the roof's own edge.
 * So does a wall the outline has a hand's breadth outside the roof, which would stand open at its top.
 */
export function enclosure(faces: Plane[], outlines: XY[][], least: number): readonly Run[] {
  const known = enclosed.get(faces)
  if (known && known.least === least && known.outlines.length === outlines.length && known.outlines.every((ring, i) => ring === outlines[i])) return known.runs
  const out: Run[] = [],
    left: XY[][] = []
  for (const ring of outlines)
    for (let i = 0; i < ring.length; i++)
      for (const run of profile(faces, ring[i], ring[(i + 1) % ring.length], least)) {
        if (!faces.length) {
          out.push(run)
          continue
        }
        // A wall whose middle lies under the roof can still poke past the eave at its ends. Each
        // stretch is judged on its own, so a straight eave keeps a straight wall behind it.
        const long = Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1])
        const n = Math.max(1, Math.round(long / 0.4))
        const kind = (k: number) => {
          const t = (k + 0.5) / n
          const x = run.a[0] + (run.b[0] - run.a[0]) * t,
            y = run.a[1] + (run.b[1] - run.a[1]) * t
          if (above(faces, x, y)) return 'under' as const
          return nearest(faces, x, y).far <= astray ? ('near' as const) : ('far' as const)
        }
        let from = 0
        for (let k = 1; k <= n; k++) {
          if (k < n && kind(k) === kind(from)) continue
          const piece: Run = {
            a: [run.a[0] + ((run.b[0] - run.a[0]) * from) / n, run.a[1] + ((run.b[1] - run.a[1]) * from) / n],
            b: [run.a[0] + ((run.b[0] - run.a[0]) * k) / n, run.a[1] + ((run.b[1] - run.a[1]) * k) / n],
            za: run.za + ((run.zb - run.za) * from) / n,
            zb: run.za + ((run.zb - run.za) * k) / n,
            face: run.face,
          }
          const of = kind(from)
          if (of === 'under') out.push(piece)
          else if (of === 'near') out.push(...sheltered(faces, piece))
          else left.push([piece.a, piece.b])
          from = k
        }
      }
  for (const { a, b, low, face } of edges(faces)) {
    if (low) continue
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    // An edge can start under the eaves and end well inside: it is looked at a metre or so at a time.
    const n = Math.max(1, Math.round(long / 1.2))
    const at = (k: number): P => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n]
    let from = -1
    for (let k = 0; k <= n; k++) {
      const [x, y] = at(k + 0.5)
      const { hit, far } = k < n ? alongside(outlines, x, y) : { hit: false, far: 0 }
      // Close to the outline it still closes the corner beside a wall that was left out.
      const close = hit && (far > astray || (far > 0.05 && left.length > 0 && alongside(left, x, y).far < 1.5))
      if (close && from < 0) from = k
      if (close || from < 0) continue
      const [p, q] = [at(from), at(k)]
      out.push({ a: [p[0], p[1]], b: [q[0], q[1]], za: p[2], zb: q[2], face })
      from = -1
    }
  }
  const runs = whole(tuckedIn(faces, closed(faces, out)), faces)
    .filter((run) => Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1]) >= 0.08)
    .map((run) => {
      const cap = (p: XY, z: number) => {
        const f = above(faces, ...p)
        return f ? Math.min(z, heightAt(f, ...p)) : z
      }
      return { ...run, za: cap(run.a, run.za), zb: cap(run.b, run.zb) }
    })
  enclosed.set(faces, { outlines, least, runs })
  return runs
}
/** Any wall that still stands outside the roof is brought in under its edge. */
function tuckedIn(faces: Plane[], runs: Run[]): Run[] {
  const under = (p: XY): XY => {
    if (above(faces, ...p) || nearest(faces, ...p).far <= 0.05) return p
    let at = nearest(faces, ...p).at
    for (let i = 0; i < 4 && !above(faces, ...at); i++) {
      const near = nearest(faces, ...at)
      at = [at[0] + (near.at[0] - at[0]) * 1.4, at[1] + (near.at[1] - at[1]) * 1.4]
    }
    return above(faces, ...at) ? at : nearest(faces, ...p).at
  }
  return runs.flatMap((run) => {
    const long = Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1])
    const n = Math.max(1, Math.round(long / 0.3))
    let stray = false
    for (let i = 0; i < n && !stray; i++) {
      const k = (i + 0.5) / n
      const p: XY = [run.a[0] + (run.b[0] - run.a[0]) * k, run.a[1] + (run.b[1] - run.a[1]) * k]
      if (!above(faces, ...p) && nearest(faces, ...p).far > 0.08) stray = true
    }
    if (!stray) return [run]
    const pts = Array.from({ length: n + 1 }, (_, k) => under([run.a[0] + ((run.b[0] - run.a[0]) * k) / n, run.a[1] + ((run.b[1] - run.a[1]) * k) / n]))
    const out: Run[] = []
    const emit = (a: XY, b: XY, depth: number) => {
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.02) return
      const mid: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      if (depth < 5 && !above(faces, ...mid) && nearest(faces, ...mid).far > 0.08) {
        const m = under(mid)
        emit(a, m, depth + 1)
        emit(m, b, depth + 1)
        return
      }
      const face = above(faces, ...mid) ?? nearest(faces, ...mid).face ?? run.face
      const z = (p: XY) => {
        const over_ = above(faces, ...p) ?? face
        return over_ ? Math.max(over_.low, Math.min(over_.high, heightAt(over_, ...p))) : run.za
      }
      out.push({ a, b, za: z(a), zb: z(b), face, patch: run.patch })
    }
    for (let k = 1; k <= n; k++) emit(pts[k - 1], pts[k], 0)
    return out
  })
}
/** The widest opening between two ends of the walls that is closed, in metres: anything wider may be a way in. */
const slit = 2.5
/**
 * The walls with the slits in them closed. A wall that follows the outline and one that follows the roof seldom
 * end in the same place, and the lawn behind the house would show between them.
 */
function closed(faces: Plane[], runs: Run[]): Run[] {
  const ends = runs.flatMap(({ a, b, za, zb }) => [
    { at: a, z: za, last: false },
    { at: b, z: zb, last: true },
  ])
  const apart = (p: XY, q: XY) => Math.hypot(p[0] - q[0], p[1] - q[1])
  const loose = ends.filter((e) => !ends.some((o) => o.last !== e.last && apart(o.at, e.at) < 0.06))
  const pairs = loose.flatMap((e) => (e.last ? loose.filter((o) => !o.last && apart(o.at, e.at) < slit).map((o) => ({ e, o, far: apart(o.at, e.at) })) : [])).sort((p, q) => p.far - q.far)
  const met = new Set<object>()
  for (const { e, o } of pairs) {
    if (met.has(e) || met.has(o)) continue
    met.add(e).add(o)
    const mid: XY = [(e.at[0] + o.at[0]) / 2, (e.at[1] + o.at[1]) / 2]
    const face = above(faces, ...mid) ?? (nearest(faces, ...mid).far <= astray ? nearest(faces, ...mid).face : undefined)
    const z = Math.min(e.z, o.z)
    const under = (at: XY) => (face ? Math.max(face.low, Math.min(face.high, heightAt(face, ...at))) : z)
    const a = !above(faces, ...e.at) && nearest(faces, ...e.at).far > 0.08 ? nearest(faces, ...e.at).at : e.at
    const b = !above(faces, ...o.at) && nearest(faces, ...o.at).far > 0.08 ? nearest(faces, ...o.at).at : o.at
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.08) continue
    runs.push({ a, b, za: under(a), zb: under(b), face, patch: true })
  }
  return runs
}

/** The pieces of a wall that make one flat face with one straight top, joined: one wall costs less to draw than its pieces. */
function whole(runs: readonly Run[], faces?: Plane[]): Run[] {
  const out: Run[] = []
  for (const run of runs) {
    const last = out[out.length - 1]
    if (last && !last.face === !run.face && Math.hypot(last.b[0] - run.a[0], last.b[1] - run.a[1]) < 0.01 && Math.abs(last.zb - run.za) < 0.02) {
      const [ux, uy, vx, vy] = [last.b[0] - last.a[0], last.b[1] - last.a[1], run.b[0] - run.a[0], run.b[1] - run.a[1]]
      const [u, v] = [Math.hypot(ux, uy) || 1, Math.hypot(vx, vy) || 1]
      const mid: XY = [(last.a[0] + run.b[0]) / 2, (last.a[1] + run.b[1]) / 2]
      const held = !faces || !!above(faces, ...mid) || nearest(faces, ...mid).far <= 0.08
      if (held && Math.abs(ux * vy - uy * vx) / Math.max(u, v) < 0.02 && ux * vx + uy * vy > 0 && Math.abs((last.zb - last.za) / u - (run.zb - run.za) / v) * Math.min(u, v) < 0.02) {
        out[out.length - 1] = { ...last, b: run.b, zb: run.zb, patch: last.patch && run.patch }
        continue
      }
    }
    out.push(run)
  }
  return out
}

/**
 * `crown` is the colour of a flat the slopes run up to, where its own covering was not read. `tone` gives the colour of
 * one plane from the colour of its kind, and `edge` how deep the edge of the roof is where that is known.
 */
export type Paint = { wall: string; slope: string; deck: string; trim: string; crown?: string; tone?: (f: Plane, color: string) => string; edge?: number }
/**
 * Draws a building under its real roof: planes, the walls under them and between them, and the
 * edges of the eaves. `foot` is where the walls start, `floor` the line heights are counted from.
 */
export function raise(t: Tools, { faces }: { faces: Plane[] }, outlines: XY[][], paint: Paint, foot: number, floor: number, least: number) {
  const deep = paint.edge ?? eaveDepth
  const colorOf = (f: Plane) => {
    const color = f.sloped ? paint.slope : ((f.ringed && paint.crown) || paint.deck)
    return paint.tone?.(f, color) ?? color
  }
  for (const run of whole(enclosure(faces, outlines, least), faces)) {
    // The wall is a rectangle up to the lower end of the roof over it, and the gable above that is its own face.
    if (Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1]) < 0.04) continue
    const tuck = run.face ? tucked : 0
    const cap = (p: XY, z: number) => {
      const f = above(faces, ...p)
      return f ? Math.min(z, heightAt(f, ...p)) : z
    }
    const [za, zb] = [floor + Math.max(cap(run.a, run.za) - tuck, 0.4), floor + Math.max(cap(run.b, run.zb) - tuck, 0.4)],
      low = Math.min(za, zb)
    const from = t.part.faces.length
    t.quad(paint.wall, [...run.a, foot], [...run.b, foot], [...run.b, low], [...run.a, low])
    if (Math.abs(za - zb) > 0.02) t.quad(paint.wall, [...run.a, low], [...run.b, low], za > zb ? [...run.a, za] : [...run.b, zb])
    // Outside is on the right of a wall, as it is of an edge. A patch over a slit can run either way.
    if (!run.patch) t.look(from, [...run.a, low], [run.b[1] - run.a[1], run.a[0] - run.b[0], 0], true)
  }
  for (const f of faces) {
    const color = colorOf(f)
    const all = f.rings.flat()
    const from = t.part.faces.length
    for (const [a, b, c] of ShapeUtils.triangulateShape(
      f.rings[0].map(([x, y]) => new Vector2(x, y)),
      f.rings.slice(1).map((h) => h.map(([x, y]) => new Vector2(x, y))),
    ))
      t.quad(color, [all[a][0], all[a][1], floor + all[a][2]], [all[b][0], all[b][1], floor + all[b][2]], [all[c][0], all[c][1], floor + all[c][2]])
    t.look(from, all[0], [-f.b, -f.c, 1])
  }
  for (const { a, b, low, face } of edges(faces)) {
    const [la, lb] = low ?? [a[2] - deep, b[2] - deep]
    // A low step is flashing in the colour of its roof; only a taller one shows wall.
    const step = low && Math.max(a[2] - la, b[2] - lb) < lowStep ? (paint.edge ? paint.trim : colorOf(face)) : paint.wall
    // It starts a little under the lower roof, whose corners may lie some centimetres off their plane.
    const under = low ? 0.05 : 0
    // The board along the eaves runs on where the roof ends a storey over a lower one. Inside a parapet there is none.
    const tall = low && step === paint.wall && (paint.edge || (paint.tone && Math.max(a[2] - la, b[2] - lb) > 1.4))
    const board = tall ? Math.min(deep, a[2] - la, b[2] - lb) : 0
    // All of it hangs just inside the edge and just under it. Were they to share the edge, a board on the far side of
    // the house would come through the roof as a dotted line.
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const [nx, ny, drop] = step === paint.wall || !low ? [((a[1] - b[1]) / long) * 0.05, ((b[0] - a[0]) / long) * 0.05, 0.03] : [0, 0, 0]
    const at = (p: P, z: number): P => [p[0] + nx, p[1] + ny, floor + z]
    const from = t.part.faces.length
    t.quad(low ? step : paint.trim, at(a, la - under), at(b, lb - under), at(b, b[2] - Math.max(board, drop)), at(a, a[2] - Math.max(board, drop)))
    if (board) t.quad(paint.trim, at(a, a[2] - board), at(b, b[2] - board), at(b, b[2] - drop), at(a, a[2] - drop))
    // The boards and the walls between two roofs, which start inside an edge: those that share it are laps, seen from anywhere.
    if (drop) t.look(from, a, [b[1] - a[1], a[0] - b[0], 0], true)
  }
}
