// The walls that `raise` and `enclosure` (roof.ts) leave out: under them one looked in below a roof and out through the house.
//
// Both look at a whole edge of a roof by its middle: whether something lower lies beside it, how high that stands, and whether
// the edge is that of an eave with the wall of the house behind it. An edge can run on past the end of the roof beside it, or
// leave the eave and run on inside the walls. Then the middle speaks for only a part of it, and along the rest there is no wall,
// or one that starts too high. And where two roofs of one house do not quite meet, the wall that runs between them is as high
// as the lower one. Here each edge is walked a hand's length at a time, and a wall is given wherever none stands.
import { above, edges, enclosure, heightAt, lowStep, overhangs, type Edge, type Plane, type Run } from './roof'

type XY = [number, number]
type P = [number, number, number]
/** A piece of wall between two levels: outside is on the right of a to b, `low` is where it starts at each end, and a and b lie on the upper roof. */
export type Step = { a: P; b: P; low: [number, number]; face: Plane }

/** How long a piece of an edge is looked at at once, in meters, the shortest piece worth a wall, and the least of a wall worth its two triangles, in square meters. */
const [pace, least, worth] = [0.25, 0.12, 0.25]
/** How far beside an edge the lower roof is looked for, and how far off a wall may stand and still be the one under an edge. */
const [beside, near] = [0.08, 0.75]
/** How far a wall may start over the roof below it before the slit shows. */
const slit = 0.2

/** Cuts a length into the stretches along which `at` says the same thing, each with what it says. */
function stretches<T>(long: number, at: (m: number) => T): [from: number, to: number, says: T][] {
  const n = Math.max(1, Math.round(long / pace))
  const out: [number, number, T][] = []
  let from = 0,
    says = at((0.5 / n) * long)
  for (let k = 1; k <= n; k++) {
    const m = ((k + 0.5) / n) * long
    const now = k < n ? at(m) : says
    if (now === says && k < n) continue
    let to = long
    if (k < n) {
      // Where between the two places the one gives way to the other.
      let lo = m - long / n
      to = m
      for (let i = 0; i < 6; i++) {
        const mid = (lo + to) / 2
        if (at(mid) === says) lo = mid
        else to = mid
      }
    }
    out.push([from, to, says])
    ;[from, says] = [to, now]
  }
  return out
}
const along = ([a, b]: [P, P], m: number, long: number): P => [0, 1, 2].map((k) => a[k] + ((b[k] - a[k]) * m) / long) as P
const same = (known: { outlines: XY[][] } | undefined, outlines: XY[][]) => !!known && known.outlines.length === outlines.length && known.outlines.every((ring, i) => ring === outlines[i])

const walked = new WeakMap<Plane[], { outlines: XY[][]; steps: Step[] }>()
/** The pieces of wall that are missing between two levels of a roof, for walls that stand on these outlines. */
export function missing(faces: Plane[], outlines: XY[][]): readonly Step[] {
  const known = walked.get(faces)
  if (known && same(known, outlines)) return known.steps
  const steps: Step[] = []
  walked.set(faces, { outlines, steps })
  if (faces.length < 2 || !outlines.length) return steps
  // What stands already: an edge with a lower roof beside its middle that is no eave there.
  const drawn = new Map<Plane, Edge[]>()
  for (const e of edges(faces)) {
    if (!e.low || (Math.max(e.a[2] - e.low[0], e.b[2] - e.low[1]) >= lowStep && overhangs(outlines, e.a, e.b))) continue
    const list = drawn.get(e.face)
    if (list) list.push(e)
    else drawn.set(e.face, [e])
  }
  for (const f of faces) {
    if (!faces.some((g) => g !== f && g.low < f.high - lowStep && g.west < f.east + 0.1 && g.east > f.west - 0.1 && g.south < f.north + 0.1 && g.north > f.south - 0.1)) continue
    for (const ring of f.rings)
      for (let i = 0; i < ring.length; i++) {
        const [a, b] = [ring[i], ring[(i + 1) % ring.length]]
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
        const long = Math.hypot(dx, dy)
        if (long < least) continue
        // Only the roofs beside this edge can lie under it, and most edges have none that is lower at either end: a hip, a ridge or a valley.
        const [w, e, u, o] = [Math.min(a[0], b[0]) - 0.2, Math.max(a[0], b[0]) + 0.2, Math.min(a[1], b[1]) - 0.2, Math.max(a[1], b[1]) + 0.2]
        const by = faces.filter((g) => g !== f && g.west < e && g.east > w && g.south < o && g.north > u)
        if (!by.some((g) => g.low < Math.max(a[2], b[2]) - lowStep && [a, b].some((p) => p[2] - heightAt(g, p[0], p[1]) > lowStep - 0.1))) continue
        const [ox, oy] = [(dy / long) * beside, (-dx / long) * beside]
        // The walls along this very edge, from and to in its own measure, and where each starts.
        const mine = (drawn.get(f) ?? []).flatMap(({ a: p, b: q, low }) => {
          const [t, s] = [p, q].map((c) => ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / long)
          return s > t && [p, q].every((c) => Math.abs((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / long < 0.03) ? [{ t, s, low: low! }] : []
        })
        const wall = (m: number) => mine.find(({ t, s }) => m > t - 0.02 && m < s + 0.02)
        const foot = (w: (typeof mine)[number], m: number) => w.low[0] + ((w.low[1] - w.low[0]) * (m - w.t)) / (w.s - w.t)
        /** The lower roof that a wall is missing over, at a place along the edge. */
        const open = (m: number): Plane | undefined => {
          const [x, y, z] = along([a, b], m, long)
          const under = above(by, x + ox, y + oy)
          if (!under) return
          const low = heightAt(under, x + ox, y + oy)
          const stands = wall(m)
          if (z - low < lowStep || (stands && foot(stands, m) < low + slit)) return
          // Another roof may lie over the edge itself, and an eave has its wall behind it.
          const over = above(by, x - ox, y - oy)
          return (over && heightAt(over, x - ox, y - oy) > z + 0.1) || overhangs(outlines, [x, y, z], [x, y, z]) ? undefined : under
        }
        for (const [from, to, under] of stretches(long, open)) {
          if (!under || to - from < least) continue
          const [p, q] = [from, to].map((m) => along([a, b], m, long))
          const low = [p, q].map((c) => Math.min(c[2], Math.max(under.low, Math.min(under.high, heightAt(under, c[0] + ox, c[1] + oy))))) as [number, number]
          if (((p[2] + q[2] - low[0] - low[1]) / 2) * (to - from) < worth) continue
          steps.push({ a: p, b: q, low, face: f })
        }
      }
  }
  return steps
}

/** `behind`: how high the wall goes that stands before it and is only too low for the roof, if there is one. */
type Bare = Run & { behind?: number }
const stood = new WeakMap<Plane[], { outlines: XY[][]; more: readonly Bare[] }>()
/**
 * The outer walls that `enclosure` leaves out: from the ground up, wherever the edge of the roof lies on the outline or
 * within it, over open air, and no wall near it reaches so high.
 */
export function bare(faces: Plane[], outlines: XY[][], least: number): readonly Bare[] {
  const known = stood.get(faces)
  if (known && same(known, outlines)) return known.more
  const runs = enclosure(faces, outlines, least)
  const more: Bare[] = []
  if (outlines.length)
    for (const { a, b, low, face } of edges(faces)) {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (low || long < 0.3) continue
      const [w, e, u, o] = [Math.min(a[0], b[0]) - near, Math.max(a[0], b[0]) + near, Math.min(a[1], b[1]) - near, Math.max(a[1], b[1]) + near]
      const close = runs.filter((r) => Math.min(r.a[0], r.b[0]) < e && Math.max(r.a[0], r.b[0]) > w && Math.min(r.a[1], r.b[1]) < o && Math.max(r.a[1], r.b[1]) > u)
      let last: Run | undefined
      const lacks = (m: number) => {
        const at = along([a, b], m, long)
        const high = at[2] - lowStep
        // Mostly the wall that stood by the place before stands by this one too.
        if (last && by(last, at, high)) return false
        return !(last = close.find((r) => by(r, at, high))) && !more.some((r) => by(r, at, high)) && beyond(outlines, at) <= 0.3
      }
      for (const [from, to, is] of stretches(long, lacks)) {
        if (!is || to - from < 0.3) continue
        const [p, q] = [from, to].map((m) => along([a, b], m, long))
        // A finger inside the edge, under the board along it.
        const [x, y] = [((a[1] - b[1]) / long) * 0.06, ((b[0] - a[0]) / long) * 0.06]
        const mid = along([p, q], 0.5, 1)
        more.push({ a: [p[0] + x, p[1] + y], b: [q[0] + x, q[1] + y], za: p[2], zb: q[2], face, behind: runs.find((r) => by(r, mid, 2))?.za })
      }
    }
  stood.set(faces, { outlines, more })
  return more
}
/** All the outer walls of a building that can be seen from outside, where its windows and doors go. */
export const outerWalls = (faces: Plane[], outlines: XY[][], least: number): readonly Run[] => [...enclosure(faces, outlines, least), ...bare(faces, outlines, least).filter((r) => r.behind === undefined)]
/** Whether a piece of wall stands near a place and reaches as high as `z` there. */
function by(r: Run, at: P, z: number) {
  const [dx, dy] = [r.b[0] - r.a[0], r.b[1] - r.a[1]]
  const k = Math.max(0, Math.min(1, ((at[0] - r.a[0]) * dx + (at[1] - r.a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(at[0] - r.a[0] - dx * k, at[1] - r.a[1] - dy * k) < near && r.za + (r.zb - r.za) * k > z
}
/** How far a place lies outside the outlines: nothing where it is within. */
function beyond(rings: XY[][], [x, y]: P | XY) {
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
  return hit ? 0 : far
}
