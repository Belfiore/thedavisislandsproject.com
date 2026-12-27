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
  /** The flat foot of a hip along the eaves: a strip that every slope beside it rises from. It is laid in their covering where no other was read. */
  skirt?: boolean
  /** The colour and the covering of this plane alone, where they are not those of the rest of its roof. */
  own?: [color: string, cover?: RoofCover]
}
/** A thing standing on the roof. */
export type Unit = { ring: XY[]; base: number; top: number; kind: string; /** Of a sheet that lies on the roof: what it reflects. */ color?: string }
/** A pergola: bars with the sky between them, on posts. The upper bars run along the first side of its ring. */
export type Pergola = { ring: P[]; color: string }
export const unitKinds = ['plant', 'chimney', 'vent', 'skylight', 'solar', 'hatch', 'other', 'dome', 'stain', 'brick', 'sheet'] as const

const signed = (ring: P[]) => {
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i],
      q = ring[i + 1 < ring.length ? i + 1 : 0]
    sum = sum + p[0] * q[1] - q[0] * p[1]
  }
  return sum / 2
}

/** A corner of a plane as the settling keeps it: which corner of the roof it is, and how high the plane stands there. */
type Turn = { at: number; z: number }
type Piece = { f: Plane; rings: Turn[][]; size: number; touched: boolean }
/** A line a corner belongs on: its normal, its distance, how hard it holds, and whether the corner is still to be brought to it. */
type Line = { nx: number; ny: number; k: number; hold: number; wanted: boolean }
/** A plane smaller than this, in square metres, or narrower than `shardWide`, that nearly lies in its neighbour is a piece of it. */
const shard = 1.3
const shardWide = 0.42
/** How far a neighbour may miss the corners of a shard, and of a plane of its own size, and still be the same slope, in metres. */
const shardMiss = 0.7
const sameMiss = 0.22
/** How far the line where two planes meet may lie from the side the survey drew between them, in metres. */
const reach = 0.95
/** The most planes a roof may have and still be settled. A roof of more is a block or a hospital, read by itself. */
const settledTo = 120

/**
 * The planes of a roof with the faults of the reading taken out of it.
 *
 * The survey fits a plane to each patch of returns and draws the sides between them from where the returns change
 * over. The planes are good to a hand's breadth, the sides only to a metre. Where a side misses the line on which its
 * two planes meet, a ridge ends in a horn above one slope and a wedge of bare wall opens under it. So first a scrap
 * smaller than a dormer goes into the slope it nearly lies in, then one slope read as two becomes one, and then each
 * side is laid where its planes do meet. A step that both ends agree on stays a step, the free edge of a dormer or of
 * a higher roof keeps the wall under it, and the outer edge of the roof stays where it was seen.
 */
function settled(faces: Plane[]): Plane[] {
  if (faces.length < 2 || faces.length > settledTo) return faces
  const x: number[] = [],
    y: number[] = []
  const node = (p: P) => {
    for (let n = 0; n < x.length; n++) if (Math.abs(x[n] - p[0]) < 0.05 && Math.abs(y[n] - p[1]) < 0.05) return n
    x.push(p[0])
    return y.push(p[1]) - 1
  }
  const turning = (ring: Turn[]) => {
    let sum = 0
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) sum += x[ring[j].at] * y[ring[i].at] - x[ring[i].at] * y[ring[j].at]
    return sum / 2
  }
  let pieces = faces.map((f): Piece => {
    const rings = f.rings.map((ring) => ring.map((p): Turn => ({ at: node(p), z: p[2] })).filter((t, i, all) => t.at !== all[i ? i - 1 : all.length - 1].at))
    return { f, rings, size: turning(rings[0]), touched: false }
  })
  // A corner of one plane that lies along the side of another is a corner of both.
  for (const p of pieces)
    p.rings = p.rings.map((ring) => {
      const out: Turn[] = []
      for (let i = 0; i < ring.length; i++) {
        const s = ring[i],
          e = ring[i + 1 < ring.length ? i + 1 : 0]
        out.push(s)
        const ax = x[s.at],
          ay = y[s.at],
          dx = x[e.at] - ax,
          dy = y[e.at] - ay,
          long = Math.hypot(dx, dy)
        if (long < 0.12) continue
        const west = Math.min(ax, ax + dx) - 0.05,
          east = Math.max(ax, ax + dx) + 0.05,
          south = Math.min(ay, ay + dy) - 0.05,
          north = Math.max(ay, ay + dy) + 0.05
        let on: [number, number][] | undefined
        for (let n = 0; n < x.length; n++) {
          if (x[n] < west || x[n] > east || y[n] < south || y[n] > north || n === s.at || n === e.at) continue
          const t = ((x[n] - ax) * dx + (y[n] - ay) * dy) / long
          if (t < 0.05 || t > long - 0.05 || Math.abs((x[n] - ax) * dy - (y[n] - ay) * dx) / long > 0.05 || ring.some((r) => r.at === n)) continue
          ;(on ??= []).push([t / long, n])
        }
        if (on) for (const [t, n] of on.sort((u, v) => u[0] - v[0])) out.push({ at: n, z: s.z + (e.z - s.z) * t })
      }
      return out
    })
  const height = ({ f }: Piece, n: number) => f.a + f.b * x[n] + f.c * y[n]
  // No corner is carried higher than the lidar saw the roof.
  const peak = Math.max(...faces.map((f) => f.high))
  /** The plane on the left of each side, by the corners it runs between. */
  const sides = new Map<number, Piece>()
  const side = (a: number, b: number) => a * 65536 + b
  const own = (p: Piece) => {
    for (const ring of p.rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) sides.set(side(ring[j].at, ring[i].at), p)
  }
  pieces.forEach(own)
  /** The planes beside one, each with the length of the side they share. */
  const beside = (p: Piece) => {
    const out = new Map<Piece, number>()
    for (const ring of p.rings)
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [s, e] = [ring[j].at, ring[i].at]
        const q = sides.get(side(e, s))
        if (q && q !== p) out.set(q, (out.get(q) ?? 0) + Math.hypot(x[e] - x[s], y[e] - y[s]))
      }
    return out
  }
  /** Lays a plane into the one beside it. Nothing happens where the two would not make one clean piece. */
  const lay = (p: Piece, into: Piece) => {
    const next = new Map<number, Turn & { to: number }>()
    for (const one of [into, p])
      for (const ring of one.rings)
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [s, e] = [ring[j], ring[i]]
          const other = sides.get(side(e.at, s.at))
          if (other === p || other === into) continue
          if (next.has(s.at)) return false
          next.set(s.at, { at: s.at, z: one === into ? s.z : Math.min(peak, height(into, s.at)), to: e.at })
        }
    const loops: { ring: Turn[]; size: number }[] = []
    for (const start of [...next.keys()]) {
      if (!next.has(start)) continue
      const ring: Turn[] = []
      let at = start
      for (let t = next.get(at); t; t = next.get(at)) {
        ring.push({ at, z: t.z })
        next.delete(at)
        at = t.to
      }
      if (at !== start || ring.length < 3) return false
      loops.push({ ring, size: turning(ring) })
    }
    loops.sort((u, v) => v.size - u.size)
    if (!loops.length || loops[0].size <= 0 || loops.slice(1).some((l) => l.size >= 0)) return false
    into.rings = loops.map((l) => l.ring)
    into.size += p.size
    into.touched = true
    p.size = 0
    own(into)
    return true
  }
  const alike = (p: Piece, q: Piece) => p.f.own?.[0] === q.f.own?.[0]
  /** How far a plane, carried on, misses the corners of the one beside it. */
  const miss = (p: Piece, q: Piece) => p.rings[0].reduce((n, t) => Math.max(n, Math.abs(height(q, t.at) - t.z)), 0)
  pieces.sort((p, q) => p.size - q.size)
  for (const p of pieces) {
    if (p.size > 6) break
    let round = 0
    for (let i = 0, ring = p.rings[0], j = ring.length - 1; i < ring.length; j = i++) round += Math.hypot(x[ring[i].at] - x[ring[j].at], y[ring[i].at] - y[ring[j].at])
    if (p.size > shard && (2 * p.size) / round > shardWide) continue
    let best: Piece | undefined,
      least = shardMiss
    for (const [q, long] of beside(p)) {
      if (long < 0.3 || q.size < p.size || q.f.pitch < pitchedFrom || !alike(p, q)) continue
      const off = miss(p, q)
      if (off < least) [best, least] = [q, off]
    }
    if (best) lay(p, best)
  }
  pieces = pieces.filter((p) => p.size > 0).sort((p, q) => p.size - q.size)
  for (const p of pieces)
    for (const [q, long] of beside(p))
      if (q.size >= p.size && long > 0.3 && alike(p, q) && Math.hypot(p.f.b - q.f.b, p.f.c - q.f.c) < 0.1 && p.f.pitch >= pitchedFrom === q.f.pitch >= pitchedFrom && miss(p, q) < sameMiss && lay(p, q)) break
  pieces = pieces.filter((p) => p.size > 0)

  const lines: Line[][] = x.map(() => [])
  const astrayFrom = new Set<number>()
  for (const p of pieces)
    for (const ring of p.rings)
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [s, e] = [ring[j].at, ring[i].at]
        const dx = x[e] - x[s],
          dy = y[e] - y[s],
          long = Math.hypot(dx, dy)
        if (long < 0.02) continue
        const q = sides.get(side(e, s))
        if (q && s > e) continue
        let line: Line = { nx: dy / long, ny: -dx / long, k: (dy * x[s] - dx * y[s]) / long, hold: q ? 0.25 : 16, wanted: false }
        if (q) {
          const [gb, gc] = [p.f.b - q.f.b, p.f.c - q.f.c],
            lean = Math.hypot(gb, gc)
          const [ds, de] = [height(p, s) - height(q, s), height(p, e) - height(q, e)],
            most = Math.max(Math.abs(ds), Math.abs(de))
          if (lean >= 0.12 && most <= reach * lean) {
            // The free edge of a dormer or of a higher roof: the upper plane falls outward to it, and it keeps its wall.
            const up = Math.abs(ds) > Math.abs(de) ? ds > 0 : de > 0
            const out = (up ? -1 : 1) * ((up ? p : q).f.b * line.nx + (up ? p : q).f.c * line.ny)
            const free = most > 0.35 && out > (up ? p : q).f.pitch * 0.6
            const wanted = most >= 0.07 && long >= 0.25 && !free
            if (wanted || most < 0.07) line = { nx: gb / lean, ny: gc / lean, k: (q.f.a - p.f.a) / lean, hold: 1, wanted }
            if (wanted) astrayFrom.add(s).add(e)
          }
        }
        lines[s].push(line)
        lines[e].push(line)
      }
  const holders = new Map<number, [Piece, Turn[], number][]>()
  for (const p of pieces)
    for (const ring of p.rings)
      ring.forEach((t, i) => {
        const here = holders.get(t.at)
        if (here) here.push([p, ring, i])
        else holders.set(t.at, [[p, ring, i]])
      })
  const crosses = (a: number, b: number, c: number, d: number) => {
    const of = (p: number, q: number, r: number) => (x[q] - x[p]) * (y[r] - y[p]) - (y[q] - y[p]) * (x[r] - x[p])
    return of(a, b, c) * of(a, b, d) < 0 && of(c, d, a) * of(c, d, b) < 0
  }
  /** Whether the outlines through a corner still run round without crossing themselves. */
  const sound = (n: number) =>
    holders.get(n)!.every(([p, ring, i]) => {
      if (turning(ring) * (ring === p.rings[0] ? 1 : -1) < 0.02) return false
      const [a, b] = [ring[i ? i - 1 : ring.length - 1].at, ring[i + 1 < ring.length ? i + 1 : 0].at]
      for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) {
        const [c, d] = [ring[j].at, ring[k].at]
        if (c === n || d === n) continue
        if ((c !== a && d !== a && crosses(a, n, c, d)) || (c !== b && d !== b && crosses(n, b, c, d))) return false
      }
      return true
    })
  let moved = 0
  for (const n of astrayFrom) {
    const [px, py] = [x[n], y[n]]
    const off = (l: Line, u = x[n], v = y[n]) => Math.abs(l.nx * u + l.ny * v - l.k)
    const worst = lines[n].reduce((m, l) => (l.wanted ? Math.max(m, off(l)) : m), 0)
    if (worst < 0.04) continue
    // The place nearest to all its lines, by least squares, held a little to where it was.
    let xx = 0.004,
      xy = 0,
      yy = 0.004,
      rx = 0,
      ry = 0
    for (const { nx, ny, k, hold } of lines[n]) {
      const r = k - nx * px - ny * py
      xx += hold * nx * nx
      xy += hold * nx * ny
      yy += hold * ny * ny
      rx += hold * nx * r
      ry += hold * ny * r
    }
    const det = xx * yy - xy * xy
    const [mx, my] = [(rx * yy - ry * xy) / det, (ry * xx - rx * xy) / det]
    if (Math.hypot(mx, my) > reach * 1.25 || lines[n].some((l) => off(l, px + mx, py + my) > (l.wanted ? worst * 0.7 : l.hold > 1 ? 0.12 : Infinity))) continue
    ;[x[n], y[n]] = [px + mx, py + my]
    if (!sound(n)) {
      ;[x[n], y[n]] = [px, py]
      continue
    }
    moved++
    const here = holders.get(n)!
    const heights = here.map(([p]) => height(p, n))
    here.forEach(([p, ring, i], k) => {
      // Planes that meet there to a hand's breadth share one height.
      const met = heights.filter((h) => Math.abs(h - heights[k]) < 0.2)
      ring[i].z = Math.min(peak, met.reduce((a, b) => a + b, 0) / met.length)
      p.touched = true
    })
  }
  if (!moved && pieces.length === faces.length) return faces
  // Corners that are none any more: on a straight side of every plane they belong to.
  const gone = new Set<number>()
  for (const [n, here] of holders)
    if (
      here.every(([, ring, i]) => {
        const [a, b] = [ring[i ? i - 1 : ring.length - 1], ring[i + 1 < ring.length ? i + 1 : 0]]
        if (ring.length < 4 || gone.has(a.at) || gone.has(b.at)) return false
        const dx = x[b.at] - x[a.at],
          dy = y[b.at] - y[a.at],
          long = Math.hypot(dx, dy) || 1
        const k = ((x[n] - x[a.at]) * dx + (y[n] - y[a.at]) * dy) / (long * long)
        return k > 0 && k < 1 && Math.abs((x[n] - x[a.at]) * dy - (y[n] - y[a.at]) * dx) / long < 0.03 && Math.abs(a.z + (b.z - a.z) * k - ring[i].z) < 0.05
      })
    )
      gone.add(n)
  return pieces
    .map((p): Plane => {
      const rings = p.rings.map((ring) => ring.filter((t) => !gone.has(t.at)).map((t): P => [x[t.at], y[t.at], t.z]))
      const [xs, ys, zs] = [0, 1, 2].map((k) => rings[0].map((q) => q[k]))
      return { ...p.f, rings, west: Math.min(...xs), east: Math.max(...xs), south: Math.min(...ys), north: Math.max(...ys), low: Math.min(...zs), high: Math.max(...zs) }
    })
    .sort((p, q) => faces.findIndex((f) => f.a === p.a && f.b === p.b) - faces.findIndex((f) => f.a === q.a && f.b === q.b))
}

/** The planes and units of a compiled roof, in street metres. Its figures are centimetres from the outline's first corner. */
export function planes(shape: RoofShape, corner: Point): { faces: Plane[]; units: Unit[]; bars: Pergola[] } {
  const place = placed(corner)
  const laid = settled(asRead(shape, corner))
  for (const f of laid) if (!f.sloped) laps(f, laid)
  const units = (shape.u ?? []).map(([x, z, long, wide, turn, base, top, kind, color]): Unit => {
    const [ux, uz] = [Math.sin((turn * Math.PI) / 180), -Math.cos((turn * Math.PI) / 180)]
    const at = (u: number, v: number) => place(x + ux * u - uz * v, z + uz * u + ux * v)
    const [l, w] = [long / 2, wide / 2]
    const ring = [at(-l, -w), at(l, -w), at(l, w), at(-l, w)]
    const twice = ring.reduce((n, [a, b], i) => n + a * ring[(i + 1) % 4][1] - ring[(i + 1) % 4][0] * b, 0)
    return { ring: twice < 0 ? ring.reverse() : ring, base: base / 100, top: top / 100, kind: unitKinds[kind] ?? 'other', ...(color === undefined ? {} : { color: '#' + color.toString(16).padStart(6, '0') }) }
  })
  const bars = (shape.bars ?? []).map(([ring, color]): Pergola => ({ color, ring: [0, 3, 6, 9].map((i): P => [...place(ring[i], ring[i + 1]), ring[i + 2] / 100]) }))
  return { faces: laid, units, bars }
}
const placed = (corner: Point) => {
  const [x0, z0] = local(corner)
  return (x: number, z: number): XY => street(x0 + x / 100, z0 + z / 100) as XY
}
/** A roof's planes one by one, as the record has them, before they are fitted to each other. To ask only whether a roof is pitched, this is enough, and it costs a tenth. */
export function asRead(shape: RoofShape, corner: Point): Plane[] {
  const place = placed(corner)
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
  return faces
}

/**
 * A flat ridge, a cricket behind a chimney or a gusset between two hips: a narrow piece of near
 * flat roof that runs level into the slopes round it. It is laid in their covering, not in the
 * membrane of a real deck.
 */
const patch = 4
function laps(f: Plane, faces: Plane[]) {
  const ring = f.rings[0]
  let round = 0,
    flush = 0,
    up = 0
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]],
      long = Math.hypot(dx, dy)
    round += long
    if (long < 0.05) return
    const [x, y] = [(a[0] + b[0]) / 2 + (dy / long) * 0.1, (a[1] + b[1]) / 2 - (dx / long) * 0.1]
    const beside = above(faces, x, y, f)
    if (!beside || beside.pitch < pitchedFrom || Math.abs(heightAt(beside, x, y) - (a[2] + b[2]) / 2) >= 0.3) return
    flush += long
    // Outside a counter-clockwise ring is on its right.
    if (beside.b * dy - beside.c * dx > 0) up += long
  })
  const wide = (2 * Math.abs(signed(ring))) / round
  // A flat no larger than a dormer's top among the slopes is one of their pieces as well.
  f.sloped = flush > round * 0.5 && (wide < 1.3 || Math.abs(signed(ring)) < patch)
  f.ringed = flush > round * 0.7 && wide < 3
  f.skirt = up === flush && up > round * 0.3 && wide < 1.7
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
const astray = 0.6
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
/** How far eaves may reach past the walls under them, in metres. */
const eaves = 1.1
/**
 * Whether the step between two levels of a roof is the edge of eaves and no wall. The wall under it is the
 * outline's, which runs on up behind the lower roof: one drawn at the edge too would hang in the air before it.
 */
export function overhangs(outlines: XY[][], a: P, b: P) {
  if (!outlines.length) return false
  const { hit, far } = alongside(outlines, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
  return !hit && far > 0.3 && far < eaves
}
/** A piece of wall that stands a little outside the roof, brought in under its edge. */
function sheltered(faces: Plane[], run: Run): Run[] {
  const n = Math.max(1, Math.round(Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1]) / 0.8))
  const under = Array.from({ length: n + 1 }, (_, k) => {
    const [x, y] = [run.a[0] + ((run.b[0] - run.a[0]) * k) / n, run.a[1] + ((run.b[1] - run.a[1]) * k) / n]
    const near = nearest(faces, x, y)
    const face = above(faces, x, y)
    // Where the wall beside it crosses the edge the two still meet.
    const at: XY = face || near.far < 0.05 || near.far > astray * 1.6 ? [x, y] : near.at
    const own = face ?? near.face!
    return { at, own, z: Math.max(own.low, Math.min(own.high, heightAt(own, ...at))) }
  })
  const out: Run[] = []
  for (let k = 1, from = 0; k <= n; k++) {
    // As one piece for as long as the places between lie on its line.
    const [p, q] = [under[from], under[k + 1] ?? under[k]]
    const long = Math.hypot(q.at[0] - p.at[0], q.at[1] - p.at[1]) || 1
    if (k < n && q.own === p.own && under.slice(from + 1, k + 1).every(({ at }) => Math.abs((at[0] - p.at[0]) * (q.at[1] - p.at[1]) - (at[1] - p.at[1]) * (q.at[0] - p.at[0])) / long < 0.05)) continue
    const end = under[k]
    if (Math.hypot(end.at[0] - p.at[0], end.at[1] - p.at[1]) > 0.02) out.push({ a: p.at, b: end.at, za: p.own === end.own ? p.z : Math.max(end.own.low, Math.min(end.own.high, heightAt(end.own, ...p.at))), zb: end.z, face: end.own })
    from = k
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
        const [x, y] = [(run.a[0] + run.b[0]) / 2, (run.a[1] + run.b[1]) / 2]
        if (!faces.length || above(faces, x, y)) out.push(run)
        else if (nearest(faces, x, y).far <= astray) out.push(...sheltered(faces, run))
        else left.push([run.a, run.b])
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
      const within = hit && (far > astray || (far > 0.05 && left.length > 0 && alongside(left, x, y).far < 1.5))
      if (within && from < 0) from = k
      if (within || from < 0) continue
      const [p, q] = [at(from), at(k)]
      out.push({ a: [p[0], p[1]], b: [q[0], q[1]], za: p[2], zb: q[2], face })
      from = -1
    }
  }
  // Brought in first and closed after, so that two walls that were moved still meet; and the pieces that close them are brought in too.
  const runs = tuckedIn(faces, closed(faces, tuckedIn(faces, out))).flatMap((run) => dipped(faces, run))
  enclosed.set(faces, { outlines, least, runs })
  return runs
}
/**
 * A wall goes straight from the height of the roof over one end to that over the other. Where the roof dips between them, as in
 * a valley, the top of the wall would come through it: there it is bent down to the roof, and each half again where the dip is
 * longer than one point. The roof has to be as low a hand's breadth inside the wall as over its line: along the common edge of
 * two slopes a point falls on the lower one although the upper one covers the wall. A wall that stands much higher than the
 * roof beside it is the side of an upper floor, and stays.
 */
function dipped(faces: Plane[], run: Run, deep = 0): Run[] {
  const long = Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1])
  const n = Math.max(1, Math.round(long / 0.3))
  // The outside is on the right of a wall, as its outline goes round the house.
  const [ix, iy] = [(-(run.b[1] - run.a[1]) / long) * 0.08, ((run.b[0] - run.a[0]) / long) * 0.08]
  let [worst, by] = [0, 0.05]
  for (let k = 1; k < n * 2; k++) {
    const t = k / (n * 2)
    const p: XY = [run.a[0] + (run.b[0] - run.a[0]) * t, run.a[1] + (run.b[1] - run.a[1]) * t]
    const wall = run.za + (run.zb - run.za) * t
    const over = [p, [p[0] + ix, p[1] + iy] as XY].map((q) => { const face = above(faces, ...q); return face && wall - heightAt(face, ...q) })
    const least = Math.min(...over.map((v) => v ?? 0))
    if (least > by && least < 0.6) [worst, by] = [t, least]
  }
  if (!worst || long < 0.1) return [run]
  const mid: XY = [run.a[0] + (run.b[0] - run.a[0]) * worst, run.a[1] + (run.b[1] - run.a[1]) * worst]
  const z = run.za + (run.zb - run.za) * worst - by
  const halves: Run[] = [{ ...run, b: mid, zb: z }, { ...run, a: mid, za: z }]
  return deep < 5 ? halves.flatMap((half) => dipped(faces, half, deep + 1)) : halves
}
/**
 * Any wall that still stands outside the roof is brought in under its edge, a piece at a time: behind an eave that bends
 * inward a straight wall from one end to the other would cut the corner and stand in the open.
 */
function tuckedIn(faces: Plane[], runs: Run[]): Run[] {
  if (!faces.length) return runs
  const bare = (p: XY) => !above(faces, ...p) && nearest(faces, ...p).far > 0.08
  const under = (p: XY): XY => {
    if (above(faces, ...p)) return p
    const near = nearest(faces, ...p)
    if (near.far <= 0.05) return p
    // A finger's breadth past the edge, so that it lies under the roof and not on its rim.
    const past: XY = [near.at[0] + ((near.at[0] - p[0]) / near.far) * 0.03, near.at[1] + ((near.at[1] - p[1]) / near.far) * 0.03]
    return above(faces, ...past) ? past : near.at
  }
  return runs.flatMap((run) => {
    const long = Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1])
    const n = Math.max(1, Math.round(long / 0.3))
    const at = (k: number): XY => [run.a[0] + ((run.b[0] - run.a[0]) * k) / n, run.a[1] + ((run.b[1] - run.a[1]) * k) / n]
    if (!Array.from({ length: n }, (_, k) => k).some((k) => bare(at(k + 0.5)))) return [run]
    const out: Run[] = []
    const lay = (a: XY, b: XY, deep: number) => {
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.02) return
      const mid: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      if (deep < 5 && bare(mid)) {
        const m = under(mid)
        lay(a, m, deep + 1)
        lay(m, b, deep + 1)
        return
      }
      const face = above(faces, ...mid) ?? nearest(faces, ...mid).face ?? run.face
      const z = (p: XY) => {
        const own = above(faces, ...p) ?? face
        return own ? Math.max(own.low, Math.min(own.high, heightAt(own, ...p))) : run.za
      }
      out.push({ a, b, za: z(a), zb: z(b), face, patch: run.patch })
    }
    const pts = Array.from({ length: n + 1 }, (_, k) => under(at(k)))
    for (let k = 1; k <= n; k++) lay(pts[k - 1], pts[k], 0)
    return whole(out)
  })
}
/** The widest opening between two ends of the walls that is closed, in metres: anything wider may be a way in. */
const slit = 2.5
/**
 * The walls with the slits in them closed. A wall that follows the outline and one that follows the roof seldom
 * end in the same place, and the lawn behind the house would show between them.
 */
function closed(faces: Plane[], runs: Run[]): Run[] {
  const apart = (p: XY, q: XY) => Math.hypot(p[0] - q[0], p[1] - q[1])
  // A finger's length of edge between two planes that miss each other by a hair is no wall at all.
  runs = runs.filter((r, i) => apart(r.a, r.b) > 0.12 || runs.some((o, j) => j !== i && (apart(o.b, r.a) < 0.06 || apart(o.a, r.b) < 0.06)))
  const ends = runs.flatMap(({ a, b, za, zb }) => [
    { at: a, z: za, last: false },
    { at: b, z: zb, last: true },
  ])
  const loose = ends.filter((e) => !ends.some((o) => o.last !== e.last && apart(o.at, e.at) < 0.06))
  const pairs = loose.flatMap((e) => (e.last ? loose.filter((o) => !o.last && apart(o.at, e.at) < slit).map((o) => ({ e, o, far: apart(o.at, e.at) })) : [])).sort((p, q) => p.far - q.far)
  const met = new Set<object>()
  const patch = (a: XY, b: XY, z: number) => {
    const face = above(faces, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    const under = (at: XY) => (face ? Math.max(face.low, Math.min(face.high, heightAt(face, ...at))) : z)
    runs.push({ a, b, za: under(a), zb: under(b), face, patch: true })
  }
  for (const { e, o } of pairs) {
    if (met.has(e) || met.has(o)) continue
    met.add(e).add(o)
    patch(e.at, o.at, Math.min(e.z, o.z))
  }
  // An end that has no other end near it runs up to the wall that passes there.
  const walls = [...runs]
  for (const e of loose) {
    if (met.has(e)) continue
    let far = slit,
      at: XY | undefined
    for (const { a, b } of walls) {
      if (a === e.at || b === e.at) continue
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
      const k = Math.max(0, Math.min(1, ((e.at[0] - a[0]) * dx + (e.at[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
      const p: XY = [a[0] + dx * k, a[1] + dy * k]
      const d = apart(p, e.at)
      if (d < far) [far, at] = [d, p]
    }
    if (at && far > 0.06) patch(e.at, at, e.z)
  }
  return runs
}

/**
 * The upright slits at the corners where a wall drops from one level of the roof to the next. The wall between the two
 * levels hangs from the edge of the upper roof, a hand's breadth or more past the corner, and the lawn behind showed between them.
 * Each is the way from the corner to that wall, and the heights it stands between.
 */
export function corners(faces: Plane[], outlines: XY[][], runs: readonly Run[]): { a: XY; b: XY; low: number; high: number }[] {
  const steps = edges(faces).filter((e) => e.low && Math.max(e.a[2] - e.low[0], e.b[2] - e.low[1]) >= lowStep && !overhangs(outlines, e.a, e.b))
  const out: { a: XY; b: XY; low: number; high: number }[] = []
  for (const one of runs)
    for (const next of runs) {
      if (one === next || Math.hypot(one.b[0] - next.a[0], one.b[1] - next.a[1]) > 0.06) continue
      const [low, high] = [Math.min(one.zb, next.za), Math.max(one.zb, next.za)]
      if (high - low < lowStep) continue
      let far = 1.2,
        at: XY | undefined
      for (const { a, b } of steps) {
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
        const k = Math.max(0, Math.min(1, ((one.b[0] - a[0]) * dx + (one.b[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
        const p: XY = [a[0] + dx * k, a[1] + dy * k]
        const d = Math.hypot(p[0] - one.b[0], p[1] - one.b[1])
        if (d < far) [far, at] = [d, p]
      }
      if (at && far > 0.02) out.push({ a: one.b, b: at, low, high })
    }
  return out
}

type Curb = { face: Plane; beside: Plane; /** Whether the slope beside it runs down from the flat, and not up. */ falls: boolean; top: [P, P, P, P]; line: [P, P, P, P] }
/** How wide the edge of a flat is drawn, how high it stands, and how wide the dark line beside it is, in metres. */
const [curbWide, curbHigh, curbLine] = [0.16, 0.03, 0.13]
/** How wide the line of shade at the foot of a step is at most, in metres. */
const footWide = 0.32
/** How much darker than the roof it lies on that line is, at a step of a hand or so and at a higher one. */
const footDark = (rise: number) => (rise < 0.35 ? -0.15 : -0.3)
/** How far the roof of a home in a row laps over the line to the next one, in metres. */
const rowLap = 0.05
/** What only slopes are laid in. */
const laidAsSlope = new Set<string>(['barrel-tile', 'flat-tile', 'shingle', 'metal-seam', 'slate'])
/**
 * The edge of every flat that slopes run up to or down from. A deck let into a pitched roof has a metal edge or a
 * flashing round it. Drawn without one, it looks like a patch in another paint on the slope.
 */
export function curbs(faces: Plane[]): Curb[] {
  const out: Curb[] = []
  for (const f of faces) {
    // One laid in the tile, the shingle or the sheet of the slopes beside it is a low slope of the same roof, and has no edge.
    if (f.sloped || f.pitch >= pitchedFrom || laidAsSlope.has(f.own?.[1] ?? '')) continue
    for (const ring of f.rings)
      for (let i = 0; i < ring.length; i++) {
        const [a, b] = [ring[i], ring[(i + 1) % ring.length]]
        const long = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (long < 0.5) continue
        // Outside a counter-clockwise ring is on its right.
        const [ox, oy] = [(b[1] - a[1]) / long, (a[0] - b[0]) / long]
        const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
        const g = above(faces, x + ox * 0.1, y + oy * 0.1, f)
        if (!g || g.pitch < pitchedFrom || Math.max(Math.abs(heightAt(g, a[0], a[1]) - a[2]), Math.abs(heightAt(g, b[0], b[1]) - b[2])) >= lowStep) continue
        const falls = g.b * ox + g.c * oy < 0
        const at = (p: P, off: number, over: number, on: Plane): P => [p[0] + ox * off, p[1] + oy * off, heightAt(on, p[0] + ox * off, p[1] + oy * off) + over]
        const [near, far, on] = falls ? [0, curbLine, g] : [-curbWide - curbLine, -curbWide, f]
        out.push({ face: f, beside: g, falls, top: [at(a, -curbWide, curbHigh, f), at(a, 0, curbHigh, f), at(b, 0, curbHigh, f), at(b, -curbWide, curbHigh, f)], line: [at(a, near, 0.02, on), at(a, far, 0.02, on), at(b, far, 0.02, on), at(b, near, 0.02, on)] })
      }
  }
  return out
}

/** The pieces of a wall that make one flat face with one straight top, joined: one wall costs less to draw than its pieces. */
function whole(runs: readonly Run[]): Run[] {
  const out: Run[] = []
  for (const run of runs) {
    const last = out[out.length - 1]
    if (last && !last.face === !run.face && Math.hypot(last.b[0] - run.a[0], last.b[1] - run.a[1]) < 0.01 && Math.abs(last.zb - run.za) < 0.02) {
      const [ux, uy, vx, vy] = [last.b[0] - last.a[0], last.b[1] - last.a[1], run.b[0] - run.a[0], run.b[1] - run.a[1]]
      const [u, v] = [Math.hypot(ux, uy) || 1, Math.hypot(vx, vy) || 1]
      if (Math.abs(ux * vy - uy * vx) / Math.max(u, v) < 0.02 && ux * vx + uy * vy > 0 && Math.abs((last.zb - last.za) / u - (run.zb - run.za) / v) * Math.min(u, v) < 0.02) {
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
 * one plane from the colour of its kind, and `edge` how deep the edge of the roof is where that is known. `shade` gives
 * a colour made darker or lighter by a share, for the curb round a flat that the slopes run up to. `row` says that another
 * roof of the same row may go on at an open edge.
 */
export type Paint = { wall: string; slope: string; deck: string; trim: string; crown?: string; tone?: (f: Plane, color: string) => string; edge?: number; shade?: (color: string, by: number) => string; row?: boolean }
/**
 * Draws a building under its real roof: planes, the walls under them and between them, and the
 * edges of the eaves. `foot` is where the walls start, `floor` the line heights are counted from.
 */
export function raise(t: Tools, { faces }: { faces: Plane[] }, outlines: XY[][], paint: Paint, foot: number, floor: number, least: number) {
  const deep = paint.edge ?? eaveDepth
  // Only a roof in its own tones has them: plain massing stays as it was.
  const footed = (f: Plane) => !!(f.skirt && paint.crown && paint.tone)
  const colorOf = (f: Plane) => {
    const color = f.sloped || footed(f) ? paint.slope : ((f.ringed && paint.crown) || paint.deck)
    return paint.tone?.(f, color) ?? color
  }
  const enclosing = enclosure(faces, outlines, least)
  for (const { a, b, low, high } of corners(faces, outlines, enclosing)) t.quad(paint.wall, [...a, floor + low - 0.4], [...b, floor + low - 0.4], [...b, floor + high - tucked], [...a, floor + high - tucked])
  for (const run of whole(enclosing)) {
    // The wall is a rectangle up to the lower end of the roof over it, and the gable above that is its own face.
    const tuck = run.face ? tucked : 0
    const [za, zb] = [floor + Math.max(run.za - tuck, 0.4), floor + Math.max(run.zb - tuck, 0.4)],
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
  if (paint.shade) for (const c of curbs(faces)) {
    if (footed(c.face)) continue
    const [on, beside] = [colorOf(c.face), colorOf(c.beside)]
    const light = parseInt(on.slice(1, 3), 16) > 140
    // The metal edge of the flat, a finger high, and the dark line it throws on whichever of the two lies lower beside it.
    const from = t.part.faces.length
    t.quad(paint.shade(on, light ? -0.1 : 0.14), ...(c.top.map((p): P => [p[0], p[1], floor + p[2]]) as [P, P, P, P]))
    t.quad(paint.shade(c.falls ? beside : on, -0.3), ...(c.line.map((p): P => [p[0], p[1], floor + p[2]]) as [P, P, P, P]))
    t.look(from, c.top[0], [0, 0, 1])
  }
  for (const { a, b, low: under_, face } of edges(faces)) {
    const low = under_ && Math.max(a[2] - under_[0], b[2] - under_[1]) >= lowStep && overhangs(outlines, a, b) ? undefined : under_
    const [la, lb] = low ?? [a[2] - deep, b[2] - deep]
    // At the foot of a step the lower roof lies in the shade of the eave over it. Seen from straight above, with one covering on both,
    // a step was lost without that line, and a low one came through as a row of black dashes. At a low step it is fainter.
    const rise = under_ ? Math.max(a[2] - under_[0], b[2] - under_[1]) : 0
    if (paint.shade && rise > 0) {
      const wide = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const [ox, oy] = [(b[1] - a[1]) / wide, (a[0] - b[0]) / wide]
      const g = wide > 1.4 && above(faces, (a[0] + b[0]) / 2 + ox * 0.1, (a[1] + b[1]) / 2 + oy * 0.1, face)
      if (g) {
        const reach = Math.min(footWide, 0.12 + rise * 0.12)
        const on = (p: P, off: number): P => [p[0] + ox * off, p[1] + oy * off, floor + Math.min(p[2], heightAt(g, p[0] + ox * off, p[1] + oy * off) + 0.02)]
        const from = t.part.faces.length
        t.quad(paint.shade(colorOf(g), footDark(rise)), on(a, 0), on(a, reach), on(b, reach), on(b, 0))
        t.look(from, a, [-g.b, -g.c, 1])
      }
    }
    // Two homes of a row meet along one line, and each is rounded to its own centimeter: the dark under the roofs showed through
    // the hair between them as a row of black dashes. Each roof laps a finger over that line, just under the other.
    if (paint.row && !under_) {
      const wide = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const [ox, oy] = [((b[1] - a[1]) / wide) * rowLap, ((a[0] - b[0]) / wide) * rowLap]
      const on = (p: P, off: number): P => [p[0] + ox * off, p[1] + oy * off, floor + Math.min(p[2], heightAt(face, p[0] + ox * off, p[1] + oy * off)) - 0.01 * off]
      const from = t.part.faces.length
      t.quad(colorOf(face), on(a, 0), on(a, 1), on(b, 1), on(b, 0))
      t.look(from, a, [-face.b, -face.c, 1])
    }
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
