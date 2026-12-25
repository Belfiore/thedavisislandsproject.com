// The lines trips are made along: out of a drive or a lot, along the streets and into another.
//
// A car keeps its lane, a little nearer the middle where a car stands at the curb, and turns square into the drive it
// goes to. Someone on foot keeps to the sidewalk on the right of the way he goes, or to the verge where there is
// none, crosses at the corners and goes in at the drive. What the ground allows was worked out beforehand (ways.ts).
//
// Pure: geometry only.
import { dense, trackOf, pathOf, place, type Pose, type Track, type XZ } from '../paths'
import { driven, gentle, lane, lay, widths, type Edge, type Laid, type Leg, type Net, type Tree } from './roads'
import { keeps, wheelStep, type Berth, type WaysOf } from './ways'

/** Where a trip begins or ends: a drive or a place in a lot, or, where nothing is known of the ground, a junction. */
export type Stop = { key: string; x: number; z: number } & ({ berth: Berth; edge: Edge } | { berth?: undefined; j: number })
/** Part of a stretch, in meters from where the traveler comes on to it. */
type Part = { edge: Edge; forward: boolean; from: number; to: number }
export type Wheels = 'car' | 'bicycle'

/** How fast everyone on foot goes along a track as it is laid, in meters a second: a pace of his own is a share of it. */
export const footPace = 2.6
const apart = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1])
const isStreet = (e: Edge) => (driven as string[]).includes(e.kind) && e.kind !== 'service'

/** Where the line p + d and the line q + e meet, if they do. */
function meet(p: XZ, d: XZ, q: XZ, e: XZ): XZ | undefined {
  const cross = d[0] * e[1] - d[1] * e[0]
  if (Math.abs(cross) < 0.2) return undefined
  const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / cross
  return [p[0] + d[0] * t, p[1] + d[1] * t]
}

export function routes(net: Net, ways: WaysOf) {
  const stopOf = (berth: Berth): Stop => ({ key: `d${Math.round(berth.x)},${Math.round(berth.z)}`, x: berth.x, z: berth.z, berth, edge: net.edges[berth.edge] })
  const junction = (j: number): Stop => ({ key: `j${j}`, x: net.x[j], z: net.z[j], j })

  /** What it costs to reach a stop by a tree of ways, or to leave it by one. */
  const cost = (tree: Tree, stop: Stop, weigh: (e: Edge) => number) => {
    if (!stop.berth) return tree.cost[stop.j]
    const e = stop.edge
    const share = stop.berth.along / e.length
    return Math.min(tree.cost[e.a] + weigh(e) * share, tree.cost[e.b] + weigh(e) * (1 - share))
  }
  /** The parts of stretches from a tree's root to a stop, or, for a tree that leads inward, from the stop to its root. */
  const parts = (tree: Tree, stop: Stop, weigh: (e: Edge) => number): Part[] | undefined => {
    const whole = (run: Leg[] | undefined) => run?.map(({ edge, forward }): Part => ({ edge, forward, from: 0, to: edge.length }))
    if (!stop.berth) return whole(legsOf(tree, stop.j))
    const e = stop.edge
    const { along } = stop.berth
    const byA = tree.cost[e.a] + weigh(e) * (along / e.length) <= tree.cost[e.b] + weigh(e) * (1 - along / e.length)
    const run = whole(legsOf(tree, byA ? e.a : e.b))
    if (!run) return undefined
    if (tree.outward) run.push({ edge: e, forward: byA, from: 0, to: byA ? along : e.length - along })
    else run.unshift({ edge: e, forward: !byA, from: byA ? e.length - along : along, to: e.length })
    return run
  }
  const legsOf = (tree: Tree, to: number): Leg[] | undefined => {
    if (!Number.isFinite(tree.cost[to])) return undefined
    const out: Leg[] = []
    for (let j = to; j !== tree.from; ) {
      const e = net.edges[tree.via[j]]
      const other = e.a === j ? e.b : e.a
      out.push({ edge: e, forward: tree.outward ? e.b === j : e.a === j })
      j = other
    }
    return tree.outward ? out.reverse() : out
  }

  // ------------------------------------------------------------------------------------------
  // On wheels.
  // ------------------------------------------------------------------------------------------
  const sides = new WeakMap<Edge, number | number[]>()
  const whole = new Map<Edge, [Edge?, Edge?, Edge?, Edge?]>()
  /** A stretch, or part of one, as what goes on wheels along it: its points in the order they are passed, and how far to the right of them it keeps. */
  const piece = ({ edge: e, forward, from, to }: Part, kind: Wheels): Leg => {
    if (e.across || e.lanes || e.y) return { edge: e, forward }
    const full = from <= 0 && to >= e.length - 1e-6
    const at = (forward ? 0 : 1) + (kind === 'car' ? 0 : 2)
    let kept = whole.get(e)
    if (!kept) whole.set(e, (kept = []))
    if (full && kept[at]) return { edge: kept[at]!, forward: true }
    const line = forward ? e.line : e.line.slice().reverse()
    const base = kind === 'car' ? (e.oneway ? 0 : (widths[e.kind] / 2) * keeps.car) : e.kind === 'cycleway' ? 0.45 : e.kind === 'footway' ? 0.4 : (widths[e.kind] / 2) * (e.kind === 'service' ? 0.6 : keeps.bicycle)
    const bend = ways.wheel(e, forward, kind === 'bicycle')
    let points = line,
      off: number[] | undefined
    if (bend) {
      const close = dense(line, wheelStep)
      if (close.length === bend.length) [points, off] = [close, bend.map((v) => v / 10)]
    }
    if (!full) {
      const cut: XZ[] = [],
        cutOff: number[] = []
      let gone = 0
      for (let i = 0; i < points.length; i++) {
        const next = i ? gone + apart(points[i], points[i - 1]) : 0
        const mix = (d: number) => {
          const t = (d - gone) / (next - gone || 1)
          cut.push([points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t])
          if (off) cutOff.push(off[i - 1] + (off[i] - off[i - 1]) * t)
        }
        if (i && gone < from && next > from) mix(from)
        if (next >= from && next <= to) {
          cut.push(points[i])
          if (off) cutOff.push(off[i])
        }
        if (i && gone < to && next > to) mix(to)
        gone = next
      }
      points = cut
      if (off) off = cutOff
    }
    const made: Edge = { ...e, line: points, length: to - from, oneway: true }
    sides.set(made, off ?? base)
    if (full) kept[at] = made
    return { edge: made, forward: true }
  }
  /** Where a car stands in a drive: how far its middle is from the end of it. */
  const deep = 2.7
  const standing = (b: Berth): XZ => {
    const l = Math.hypot(b.nx - b.x, b.nz - b.z) || 1
    return [b.nx - ((b.nx - b.x) / l) * deep, b.nz - ((b.nz - b.z) / l) * deep]
  }
  /** A run of parts on wheels, with the drive it comes out of and the one it goes into. */
  const onWheels = (run: Part[], kind: Wheels, how: Parameters<typeof lay>[1] = {}, start?: Stop, end?: Stop, aside?: (e: Edge) => number | number[]): Laid => {
    const pieces = run.map((part) => piece(part, kind))
    const { line, of } = lane(pieces, (e) => {
      const side = sides.get(e)
      return side ?? aside?.(e) ?? (e.oneway ? 0 : (widths[e.kind] / 2) * keeps[kind])
    })
    if (start?.berth) {
      line.unshift(standing(start.berth))
      of.unshift(0)
    }
    if (end?.berth) {
      line.push(standing(end.berth))
      of.push(pieces.length - 1)
    }
    return lay(pieces, { step: 10, radius: kind === 'car' ? 5 : 3.5, ...how }, { line, of })
  }

  // ------------------------------------------------------------------------------------------
  // On foot.
  // ------------------------------------------------------------------------------------------
  /** Where a line is at a place it is asked for: the nearest point of it, and which piece of it that is on. */
  const nearestOn = (line: XZ[], x: number, z: number) => {
    let best = Infinity,
      i = 0,
      p: XZ = line[0]
    for (let k = 1; k < line.length; k++) {
      const [a, b] = [line[k - 1], line[k]]
      const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1
      const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l2))
      const q: XZ = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      const d = Math.hypot(q[0] - x, q[1] - z)
      if (d < best) [best, i, p] = [d, k, q]
    }
    return { p, i }
  }
  /** The line of someone who walks a part of a stretch, on its right. `aside` is how far to the right he keeps where nothing was worked out: on the walks of the bridges and along the bay. */
  const walkOn = ({ edge, forward }: Part, aside: (e: Edge) => number): XZ[] => (edge.across ? null : ways.walk(edge, forward))?.slice() ?? lane([{ edge, forward }], (e) => aside(e)).line
  /** Which way a line runs at its end, taken over the last few meters of it, and at its start. */
  const heading = (line: XZ[], last: boolean): XZ => {
    const end = last ? line[line.length - 1] : line[0]
    let k = last ? line.length - 2 : 1
    while (last ? k > 0 && apart(line[k], end) < 4 : k < line.length - 1 && apart(line[k], end) < 4) k += last ? -1 : 1
    const other = line[Math.max(0, Math.min(line.length - 1, k))]
    const l = apart(end, other) || 1
    return last ? [(end[0] - other[0]) / l, (end[1] - other[1]) / l] : [(other[0] - end[0]) / l, (other[1] - end[1]) / l]
  }
  const reachOf = 18
  /** Where the end of one line crosses the beginning of the next, if it does. */
  const crossed = (a: XZ[], b: XZ[]) => {
    let far = 0
    for (let i = a.length - 1; i > 0 && far < reachOf; i--) {
      const [p, q] = [a[i - 1], a[i]]
      let on = 0
      for (let k = 1; k < b.length && on < reachOf; k++) {
        const [r, s] = [b[k - 1], b[k]]
        const ux = q[0] - p[0],
          uz = q[1] - p[1],
          vx = s[0] - r[0],
          vz = s[1] - r[1]
        const c = ux * vz - uz * vx
        if (Math.abs(c) > 1e-9) {
          const t = ((r[0] - p[0]) * vz - (r[1] - p[1]) * vx) / c,
            m = ((r[0] - p[0]) * uz - (r[1] - p[1]) * ux) / c
          if (t >= 0 && t <= 1 && m >= 0 && m <= 1) return { i, k, p: [p[0] + ux * t, p[1] + uz * t] as XZ }
        }
        on += apart(r, s)
      }
      far += apart(p, q)
    }
    return undefined
  }
  /** A run of parts on foot, from the drive he comes out of to the one he goes in at. */
  const onFoot = (run: Part[], aside: (e: Edge) => number, start?: Stop, end?: Stop) => {
    let line: XZ[] = [],
      of: number[] = []
    run.forEach((part, k) => {
      let own = walkOn(part, aside)
      if (!k && start?.berth) {
        const { p, i } = nearestOn(own, start.berth.x, start.berth.z)
        own = [[start.berth.nx, start.berth.nz], p, ...own.slice(i)]
      }
      if (k === run.length - 1 && end?.berth) {
        const { p, i } = nearestOn(own, end.berth.x, end.berth.z)
        own = [...own.slice(0, i), p, [end.berth.nx, end.berth.nz]]
      }
      if (line.length) {
        const x = crossed(line, own)
        if (x) {
          line = [...line.slice(0, x.i), x.p]
          of = [...of.slice(0, x.i), k - 1]
          own = own.slice(x.k)
        } else {
          const [p, q] = [line[line.length - 1], own[0]]
          const [d, e] = [heading(line, true), heading(own, false)]
          const corner = meet(p, d, q, e)
          // He goes on to the corner of the two walks and over from there, and does not cut across the middle of the junction.
          if (corner && apart(corner, p) < reachOf && apart(corner, q) < reachOf && (corner[0] - p[0]) * d[0] + (corner[1] - p[1]) * d[1] > -1 && (q[0] - corner[0]) * e[0] + (q[1] - corner[1]) * e[1] > -1) {
            line.push(corner)
            of.push(k)
          }
        }
      }
      for (const p of own) {
        line.push(p)
        of.push(k)
      }
    })
    return { line, of }
  }
  /** The seconds of a track on foot at which it steps off a curb: just before it comes on to the carriageway of a street. */
  const curbsOf = (track: Track, run: Part[]): number[] => {
    const nodes: { x: number; z: number; streets: Edge[] }[] = []
    run.forEach(({ edge, forward }, k) => {
      for (const j of k ? [forward ? edge.b : edge.a] : [forward ? edge.a : edge.b, forward ? edge.b : edge.a]) {
        const streets = net.at[j].map((i) => net.edges[i]).filter((e) => isStreet(e) && !e.across)
        if (streets.length) nodes.push({ x: net.x[j], z: net.z[j], streets })
      }
    })
    const out: number[] = []
    const P: Pose = { x: 0, y: 0, z: 0, turn: 0, slope: 0 }
    let was = true
    for (let d = 0; d < track.path.length; d += 0.6) {
      place(track.path, d, P, 0)
      let on = false
      for (const n of nodes) {
        if (Math.abs(n.x - P.x) > 22 || Math.abs(n.z - P.z) > 22) continue
        for (const e of n.streets) {
          const { p } = nearestOn(e.line, P.x, P.z)
          if (Math.hypot(p[0] - P.x, p[1] - P.z) < (widths[e.kind] / 2) * 0.96) on = true
        }
      }
      if (on && !was) out.push(Math.max(0, d - 1.1) / footPace)
      was = on
    }
    return out
  }
  /** A walk as a track, everywhere at one pace. */
  const walk = (run: Part[], aside: (e: Edge) => number = () => 0.4, start?: Stop, end?: Stop): Track => {
    const laid = gentle(lay(run.map(({ edge, forward }) => ({ edge, forward })), { afoot: true, radius: 1.4, step: 12 }, onFoot(run, aside, start, end)), 1.2, 1.2, 0.25)
    return trackOf(pathOf(laid.points, laid.heights), { cruise: footPace, gain: 9, brake: 9, grip: 99, base: 0 })
  }
  return { stopOf, junction, cost, parts, onWheels, walk, curbsOf, legsOf }
}
export type Routes = ReturnType<typeof routes>
export type { Part }
