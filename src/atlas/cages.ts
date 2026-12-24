// The screened cages over swimming pools: a light frame of aluminum with insect screen between its bars, hung on the edge
// of the house's roof. From the eave of the frame its roof rises over a panel or so to a level middle, on as many of its
// sides as the lidar shows it rising (scripts/scene/cages.py): on all of them it is a mansard, on two that meet in the middle
// a gable. The outline, the heights and the color of the frame were read. How far apart its bars stand, its rails and where
// its door is are the ordinary make of such a cage.
import * as T from 'three'
import type { Pool } from '../content/grounds'
import { lawn, toned, type Kit } from './fences'
import { area, clamp, type P, type XY } from './sheet'

export type Cage = NonNullable<Pool['g']>
/** The shape of a cage in scene meters: its foot, where each corner of its eave and of its level middle is, and how high they lie. */
export type Hull = { ring: XY[]; eave: number[]; inner: XY[]; top: number; rises: boolean[]; housed: boolean[] }

/** The side of its panels, about: on the aerial they are 2 to 2.5 m, as even as squared paper. */
const panel = 2.3
/** Its bars, a hand deep and half as wide. */
const slim = 0.055, stout = 0.075
/** The screen, charcoal: water and deck are a shade duller under it, and at a slant it closes. */
const gauze = new T.Color('#343a35')
const door = { wide: 0.92, high: 2.05 }

const cross = (a: XY, b: XY) => a[0] * b[1] - a[1] * b[0]
/** Where two segments cross, as the share of the way along each, or nothing. */
function meet(a: XY, b: XY, c: XY, d: XY): [number, number] | undefined {
  const [u, v, w]: XY[] = [[b[0] - a[0], b[1] - a[1]], [d[0] - c[0], d[1] - c[1]], [c[0] - a[0], c[1] - a[1]]]
  const by = cross(u, v)
  if (Math.abs(by) < 1e-9) return
  return [cross(w, v) / by, cross(w, u) / by]
}
const within = (ring: XY[], [x, z]: XY) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > z !== ring[j][1] > z && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit
  return hit
}
/** The way in from each side of an outline. */
const inwards = (ring: XY[]) => {
  const turn = Math.sign(area(ring)) || 1
  return ring.map((a, i): XY => {
    const b = ring[(i + 1) % ring.length]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [(-(b[1] - a[1]) / long) * turn, ((b[0] - a[0]) / long) * turn]
  })
}
/** An outline with each side moved in by its own distance, or nothing where a side would turn round or the shape cross itself. */
function moved(ring: XY[], by: number[]): XY[] | undefined {
  const n = ring.length
  const ins = inwards(ring)
  const out = ring.map((p, i): XY => {
    const k = (i + n - 1) % n
    const [a, b] = [ins[k], ins[i]]
    const turn = cross(a, b)
    // Two sides that run on in one line.
    if (Math.abs(turn) < 0.12) return [p[0] + ((a[0] + b[0]) / 2) * Math.max(by[k], by[i]), p[1] + ((a[1] + b[1]) / 2) * Math.max(by[k], by[i])]
    // The place that lies so far in from both.
    return [p[0] + (by[k] * b[1] - by[i] * a[1]) / turn, p[1] + (by[i] * a[0] - by[k] * b[0]) / turn]
  })
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [ring[i], ring[(i + 1) % n], out[i], out[(i + 1) % n]]
    if ((b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1]) < -1e-6) return
    if (!within(ring, [(c[0] * 0.999 + (ring[i][0] + d[0]) * 0.0005), c[1] * 0.999 + (ring[i][1] + d[1]) * 0.0005]) && by.every(Boolean)) return
    for (let j = i + 2; j < n; j++) {
      if ((j + 1) % n === i) continue
      const t = meet(c, d, out[j], out[(j + 1) % n])
      if (t && t.every((v) => v > 0.001 && v < 0.999)) return
    }
  }
  return out
}

/** The hull of a cage from what was measured of it. */
export function hull({ r, h, e, w, a = [] }: Cage): Hull {
  const ring = Array.from({ length: r.length / 2 }, (_, i): XY => [r[i * 2] / 10, r[i * 2 + 1] / 10])
  const n = ring.length
  const top = lawn + h / 10
  // Where two slopes would run past each other they meet in a ridge.
  let inner = ring
  for (let k = 1; k > 0.05; k -= 0.05) {
    const tried = moved(ring, w.map((v) => (v / 10) * k))
    if (!tried) continue
    inner = tried
    break
  }
  const rises = w.map((v, i) => v > 0 && Math.max(Math.hypot(inner[i][0] - ring[i][0], inner[i][1] - ring[i][1]), Math.hypot(inner[(i + 1) % n][0] - ring[(i + 1) % n][0], inner[(i + 1) % n][1] - ring[(i + 1) % n][1])) > 0.05)
  const eave = ring.map((_, i) => {
    const low = [(i + n - 1) % n, i].filter((k) => rises[k]).map((k) => lawn + e[k] / 10)
    return low.length ? low.reduce((m, v) => m + v, 0) / low.length : top
  })
  return { ring, eave, inner, top, rises, housed: ring.map((_, i) => a.includes(i)) }
}

/** How high the roof of a cage lies over a place in it. */
export function roofAt({ ring, eave, inner, top }: Hull, p: XY) {
  if (within(inner, p)) return top
  const n = ring.length
  let best = top, off = Infinity
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const slope = [ring[i], ring[j], inner[j], inner[i]]
    const [a, b] = [ring[i], ring[j]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (long < 1e-6) continue
    const u: XY = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    const far = (q: XY) => Math.abs(cross(u, [q[0] - a[0], q[1] - a[1]]))
    const run = Math.max(far(inner[i]), far(inner[j]))
    if (run < 0.05) continue
    // How far outside the slope the place lies: none where it is on it, and next to none on its edge.
    let miss = 0
    if (!within(slope, p)) {
      miss = Infinity
      for (let k = 0; k < 4; k++) {
        const [c, d] = [slope[k], slope[(k + 1) % 4]]
        const l2 = (d[0] - c[0]) ** 2 + (d[1] - c[1]) ** 2
        const t = l2 ? clamp(((p[0] - c[0]) * (d[0] - c[0]) + (p[1] - c[1]) * (d[1] - c[1])) / l2, 0, 1) : 0
        miss = Math.min(miss, Math.hypot(p[0] - c[0] - (d[0] - c[0]) * t, p[1] - c[1] - (d[1] - c[1]) * t))
      }
    }
    if (miss >= off) continue
    const along = clamp(((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]) / long, 0, 1)
    const low = eave[i] + (eave[j] - eave[i]) * along
    off = miss
    best = low + (top - low) * clamp(far(p) / run, 0, 1)
  }
  return off < 0.05 ? best : top
}

/** The way the bars of a cage run: that of most of its sides. */
function wayOf(ring: XY[]): XY {
  let [c, s] = [0, 0]
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    const turn = Math.atan2(b[1] - a[1], b[0] - a[0]) * 4
    const w = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2
    c += w * Math.cos(turn)
    s += w * Math.sin(turn)
  })
  const turn = Math.atan2(s, c) / 4
  return [Math.cos(turn), Math.sin(turn)]
}

/** Which side the door of a cage is in, and how far along it its middle lies: beside the house, in the longest side that is free. */
export function doorOf({ ring, housed, eave }: Hull) {
  const n = ring.length
  const long = (i: number) => Math.hypot(ring[(i + 1) % n][0] - ring[i][0], ring[(i + 1) % n][1] - ring[i][1])
  const free = ring.map((_, i) => i).filter((i) => !housed[i] && long(i) > door.wide + 0.8 && Math.min(eave[i], eave[(i + 1) % n]) - lawn > 2)
  if (!free.length) return
  const near = free.filter((i) => housed[(i + 1) % n] || housed[(i + n - 1) % n])
  const side = (near.length ? near : free).sort((a, b) => long(b) - long(a))[0]
  return { side, at: housed[(side + 1) % n] ? long(side) - 0.35 - door.wide / 2 : 0.35 + door.wide / 2 }
}

/** Stands a cage in a kit of fences: its bars in the frame, its screens among the panels. */
export function cage({ frame, panels }: Kit, one: Cage) {
  const shape = hull(one)
  const { ring, eave, inner, top, rises, housed } = shape
  const n = ring.length
  if (n < 3) return
  const tone = one.f
  const shade = toned(tone, -0.12)
  const at = ([x, z]: XY, y: number): P => [x, y, z]
  const bar = (a: P, b: P, thick = slim, hex = tone) => {
    if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 0.05) frame.bar(a, b, thick, hex)
  }
  const between = (a: XY, b: XY, t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

  // The bars over the roof both ways at even steps, each with a post under either end that stands free.
  const way = wayOf(ring)
  const over: XY[] = [way, [-way[1], way[0]]]
  const feet: XY[][] = ring.map(() => [])
  over.forEach((u, k) => {
    // Bars that run along `u`, side by side along the other way.
    const v = over[1 - k]
    const off = ring.map((p) => p[0] * v[0] + p[1] * v[1])
    const [from, to] = [Math.min(...off), Math.max(...off)]
    const steps = Math.max(1, Math.round((to - from) / panel))
    for (let m = 1; m < steps; m++) {
      const d = from + ((to - from) * m) / steps
      // Where a line crosses a side, as how far along the line it does.
      const hits = (a: XY, b: XY): number[] => {
        const [p, q] = [a[0] * v[0] + a[1] * v[1] - d, b[0] * v[0] + b[1] * v[1] - d]
        if (p > 0 === q > 0) return []
        const c = between(a, b, p / (p - q))
        return [c[0] * u[0] + c[1] * u[1]]
      }
      const place = (t: number): XY => [u[0] * t + v[0] * d, u[1] * t + v[1] * d]
      const ends = ring.flatMap((a, i) => hits(a, ring[(i + 1) % n]).map((t): [number, number] => [t, i])).sort((a, b) => a[0] - b[0])
      const bends = inner.flatMap((a, i) => [...hits(a, inner[(i + 1) % n]), ...hits(ring[i], a)])
      for (let i = 0; i + 1 < ends.length; i += 2) {
        const [[a, side], [b, other]] = [ends[i], ends[i + 1]]
        if (b - a < 0.4) continue
        const stops = [a, ...bends.filter((t) => t > a + 0.08 && t < b - 0.08).sort((p, q) => p - q), b]
        // On the edge of the frame a place is as high as the eave, or the slope of the end that stands there.
        const heights = stops.map((t, j) => roofAt(shape, place(j === 0 ? t + 0.004 : j === stops.length - 1 ? t - 0.004 : t)))
        for (let j = 0; j + 1 < stops.length; j++) bar(at(place(stops[j]), heights[j]), at(place(stops[j + 1]), heights[j + 1]))
        feet[side].push(place(a))
        feet[other].push(place(b))
      }
    }
  })
  const way_in = doorOf(shape)
  const screen = (...round: P[]) => {
    for (let i = 1; i + 1 < round.length; i++) panels.sheet([round[0], round[i], round[i + 1]], gauze)
  }
  ring.forEach((a, i) => {
    const j = (i + 1) % n
    const b = ring[j]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (long < 0.05) return
    // The slope of its roof, the bar where that ends, and the one down the hip.
    if (rises[i]) {
      if (Math.hypot(inner[j][0] - inner[i][0], inner[j][1] - inner[i][1]) > 0.05) screen(at(a, eave[i]), at(b, eave[j]), at(inner[j], top), at(inner[i], top))
      else screen(at(a, eave[i]), at(b, eave[j]), at(inner[i], top))
      bar(at(inner[i], top), at(inner[j], top))
    }
    if (rises[i] || rises[(i + n - 1) % n]) bar(at(a, eave[i]), at(inner[i], top))
    // Its edge: over a side that does not slope it runs up from a low corner, along and down again.
    const edge: P[] = rises[i] ? [at(a, eave[i]), at(b, eave[j])] : [at(a, eave[i]), at(inner[i], top), at(inner[j], top), at(b, eave[j])]
    for (let k = 0; k + 1 < edge.length; k++) bar(edge[k], edge[k + 1], stout, housed[i] ? shade : tone)
    if (housed[i]) return
    screen(at(a, lawn), at(b, lawn), ...[...edge].reverse())
    const inWay = way_in?.side === i ? [way_in.at - door.wide / 2, way_in.at + door.wide / 2] : undefined
    // A rail at the height of a hip, one over the door where the wall is tall, and the plate along the ground.
    const rails = [lawn + 0.04, lawn + 0.9, ...(Math.min(eave[i], eave[j]) - lawn > 2.75 ? [lawn + door.high + 0.06] : [])]
    for (const [k, y] of rails.entries())
      for (const [p, q] of inWay && k < 2 ? [[0, inWay[0]], [inWay[1], long]] : [[0, long]]) if (q - p > 0.1) bar(at(between(a, b, p / long), y), at(between(a, b, q / long), y), k ? slim : stout)
    for (const foot of feet[i]) {
      const t = Math.hypot(foot[0] - a[0], foot[1] - a[1])
      if (t < 0.3 || t > long - 0.3 || (inWay && t > inWay[0] - 0.25 && t < inWay[1] + 0.25)) continue
      bar(at(foot, lawn), at(foot, roofAt(shape, between(foot, [foot[0] + inwards(ring)[i][0], foot[1] + inwards(ring)[i][1]], 0.004))))
    }
    if (!inWay) return
    // The door: its two posts, the leaf with a rail and a solid foot, and its handle.
    const [p, q] = inWay.map((t) => between(a, b, t / long))
    const head = lawn + door.high
    for (const post of [p, q]) bar(at(post, lawn), at(post, rails[2] ?? roofAt(shape, post)), stout)
    bar(at(p, head), at(q, head), stout)
    bar(at(p, lawn + 1), at(q, lawn + 1), stout)
    frame.quad(at(p, lawn + 0.05), at(q, lawn + 0.05), at(q, lawn + 0.32), at(p, lawn + 0.32), tone)
    const hand = between(p, q, 0.88)
    frame.block(hand[0], hand[1], 0.09, lawn + 1.0, lawn + 1.12, '#3b3d3c')
  })
  // Posts at the corners, but none in the corner of a house.
  ring.forEach((a, i) => {
    if (!housed[i] || !housed[(i + n - 1) % n]) bar(at(a, lawn), at(a, eave[i]), stout)
  })
  // The level middle of the roof.
  if (Math.abs(area(inner)) > 0.05) for (const three of T.ShapeUtils.triangulateShape(inner.map(([x, z]) => new T.Vector2(x, z)), [])) screen(...three.map((k) => at(inner[k], top)))
}
