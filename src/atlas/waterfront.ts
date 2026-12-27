// What is painted or laid on the ground at the waterfront landmarks: the airfield's runway
// markings and taxi lines, the lines of the tennis courts, the sand of the dog beach, the walk
// round the Marjorie Park basin and the joints of the seawall's cap.
//
// The runways, taxiways, courts and shore are mapped (OpenStreetMap). The runway figures are the
// published ones (research batch 93xx): length, width, designators and displaced thresholds. The
// paint follows the standard pattern at those distances; it is not traced from a survey of the
// paint, and the sand's extent is not surveyed either. Everything here is two meshes: one film of
// paint that the renderer lays over the surface under it, and one of the surfaces themselves.
import * as T from 'three'
import { Surface } from './geometry'
import { local, type AtlasData } from './geo'
import { beach, shoreRun } from './marina'
import { waterLevel } from './water'
import { courts, runways, type Runway } from '../content/landmarks'

export type XY = [number, number]
const foot = 0.3048
/** The levels things lie at, in scene metres: the ground's areas, the runways, and the film of paint on each. */
export const levels = { area: 0.62, court: 0.64, runway: 0.88, taxiway: 0.7, sand: 0.58, walk: 0.57 }
export const tones = {
  marking: '#f3f1e8',
  taxi: '#e2bd45',
  court: '#f6f2e6',
  net: '#4b5257',
  sand: '#f3efe4',
  wet: '#e4dcc8',
  walk: '#e6dfcd',
  joint: '#b9b19c',
}

/** A runway as mapped: its two ends on the centre line, its mapped width, and its ring. */
export type Strip = { runway: Runway; ring: XY[]; ends: [XY, XY]; long: number; wide: number; u: XY; r: XY }
const inRing = ([x, z]: XY, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
  }
  return hit
}
/** The long axis of a mapped runway, from the end named first (the lower number) to the other. */
export function strip(runway: Runway, ring: XY[]): Strip | undefined {
  const pts = ring.slice(0, -1)
  if (pts.length < 4) return
  // The longest mapped side gives the direction. The ends are where the pavement stops along it,
  // on the line midway between its two long sides.
  let u: XY = [1, 0],
    side = 0
  for (let i = 0; i < pts.length; i++) {
    const [p, q] = [pts[i], pts[(i + 1) % pts.length]]
    const len = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (len > side) [side, u] = [len, [(q[0] - p[0]) / len, (q[1] - p[1]) / len]]
  }
  const along = pts.map((p) => p[0] * u[0] + p[1] * u[1]),
    across = pts.map((p) => -p[0] * u[1] + p[1] * u[0])
  const [from, to, near, far] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)]
  const at = (d: number, w: number): XY => [u[0] * d - u[1] * w, u[1] * d + u[0] * w]
  let [a, b] = [at(from, (near + far) / 2), at(to, (near + far) / 2)]
  const long = to - from,
    wide = far - near
  // A runway's number is its magnetic heading in tens of degrees: the end named for the lower
  // number is the one a pilot lands over heading that way. North is -z, east is +x.
  const heading = ((Math.atan2(u[0], -u[1]) * 180) / Math.PI + 360) % 360
  const want = runway.magnetic[0]
  const off = (h: number) => Math.abs(((h - want + 540) % 360) - 180)
  if (off(heading) > off((heading + 180) % 360)) {
    ;[a, b] = [b, a]
    u = [-u[0], -u[1]]
  }
  // A pilot's right hand, heading along u.
  return { runway, ring, ends: [a, b], long, wide: Math.abs(wide), u, r: [-u[1], u[0]] }
}

// The strokes of the numerals painted on a runway, on a grid 2 wide and 4 high, read from the
// threshold: the foot of each numeral is toward the landing aircraft.
const strokes: Record<string, [number, number, number, number][]> = {
  '1': [[1, 0, 1, 4], [1, 4, 0.35, 3.3]],
  '2': [[0, 4, 2, 4], [2, 4, 2, 2.4], [2, 2.4, 0, 0], [0, 0, 2, 0]],
  '3': [[0, 4, 2, 4], [2, 4, 0.9, 2.3], [0.9, 2.3, 2, 2.3], [2, 2.3, 2, 0], [2, 0, 0, 0]],
  '4': [[1.5, 0, 1.5, 4], [1.5, 4, 0, 1.3], [0, 1.3, 2, 1.3]],
  '6': [[2, 4, 0, 4], [0, 4, 0, 0], [0, 0, 2, 0], [2, 0, 2, 2], [2, 2, 0, 2]],
  '8': [[0, 0, 2, 0], [2, 0, 2, 4], [2, 4, 0, 4], [0, 4, 0, 0], [0, 2, 2, 2]],
}
/** Every mark painted on one runway, as flat quads in scene metres. */
export type Mark = { kind: 'edge' | 'centre' | 'bar' | 'arrow' | 'chevron' | 'numeral' | 'stripe'; of: string; quad: [XY, XY, XY, XY] }
/**
 * The paint of one runway at the published figures: side stripes, a dashed centre line, and at
 * each end the displaced threshold (arrows up to a bar across the runway, chevrons before it) and
 * the runway's number beyond the bar. `others` are the runways that cross it, whose pavement
 * interrupts the side stripes and centre line.
 */
export function markings(s: Strip, others: XY[][] = []): Mark[] {
  const out: Mark[] = []
  const { runway, u, r } = s
  // Sizes follow the standard for a 100 ft runway and narrow with the runway's own width.
  const k = Math.min(1, runway.width_ft / 100)
  const half = (runway.width_ft * foot) / 2
  const crossed = (p: XY) => others.some((ring) => inRing(p, ring))
  for (const end of [0, 1] as const) {
    const o = s.ends[end]
    const dir: XY = end ? [-u[0], -u[1]] : u,
      right: XY = end ? [-r[0], -r[1]] : r
    const at = (d: number, w: number): XY => [o[0] + dir[0] * d + right[0] * w, o[1] + dir[1] * d + right[1] * w]
    const rect = (kind: Mark['kind'], d0: number, d1: number, w0: number, w1: number) => out.push({ kind, of: runway.ends[end], quad: [at(d0, w0), at(d1, w0), at(d1, w1), at(d0, w1)] })
    const displaced = runway.displaced_ft[end] * foot
    // The threshold bar, 10 ft deep, across the full width.
    rect('bar', displaced, displaced + 10 * foot, -half + 0.9, half - 0.9)
    // Arrows along the centre line of the displaced part, pointing to the bar.
    const each = 24 * k
    const count = Math.max(1, Math.floor((displaced - 9) / (each + 6)))
    for (let i = 0; i < count; i++) {
      const tip = displaced - 8 - i * (each + 6)
      rect('arrow', tip - each, tip - 5 * k, -0.35, 0.35)
      out.push({ kind: 'arrow', of: runway.ends[end], quad: [at(tip, 0), at(tip - 5.5 * k, 2.3 * k), at(tip - 4.4 * k, 0), at(tip - 5.5 * k, -2.3 * k)] })
    }
    // Arrowheads across the runway just before the bar.
    const heads = runway.width_ft >= 100 ? 4 : 3
    for (let i = 0; i < heads; i++) {
      const w = (-half * 0.72) + ((half * 1.44) * i) / (heads - 1)
      out.push({ kind: 'chevron', of: runway.ends[end], quad: [at(displaced - 1.2, w), at(displaced - 1.2 - 7 * k, w + 2.2 * k), at(displaced - 1.2 - 5.4 * k, w), at(displaced - 1.2 - 7 * k, w - 2.2 * k)] })
    }
    // The number: 60 ft tall on a 100 ft runway, its foot 20 ft past the bar.
    const tall = 60 * foot * k,
      unit = tall / 4,
      stroke = 5 * foot * k * 0.5
    const digits = runway.ends[end].split('')
    const gap = 15 * foot * k
    const span = digits.length * 2 * unit + (digits.length - 1) * gap
    const base = displaced + 10 * foot + 20 * foot * k
    digits.forEach((digit, n) => {
      const left = -span / 2 + n * (2 * unit + gap)
      for (const [x0, y0, x1, y1] of strokes[digit] ?? []) {
        const [ax, ay, bx, by] = [left + x0 * unit, base + y0 * unit, left + x1 * unit, base + y1 * unit]
        const long = Math.hypot(bx - ax, by - ay) || 1
        // Square ends that reach half a stroke past each joint, so corners close.
        const [ex, ey] = [((bx - ax) / long) * stroke, ((by - ay) / long) * stroke]
        const [nx, ny] = [(-(by - ay) / long) * stroke, ((bx - ax) / long) * stroke]
        out.push({ kind: 'numeral', of: runway.ends[end], quad: [at(ay - ey + ny, ax - ex + nx), at(by + ey + ny, bx + ex + nx), at(by + ey - ny, bx + ex - nx), at(ay - ey - ny, ax - ex - nx)] })
      }
    })
  }
  // Between the two numbers: a dashed centre line, 120 ft on and 80 ft off.
  const reach = (end: 0 | 1) => runway.displaced_ft[end] * foot + 10 * foot + (20 + 60 + 40) * foot * k
  const o = s.ends[0]
  const at = (d: number, w: number): XY => [o[0] + u[0] * d + r[0] * w, o[1] + u[1] * d + r[1] * w]
  const free = s.long - reach(0) - reach(1)
  const dash = 120 * foot,
    space = 80 * foot
  const dashes = Math.max(1, Math.floor((free + space) / (dash + space)))
  const first = reach(0) + (free - (dashes * dash + (dashes - 1) * space)) / 2
  for (let i = 0; i < dashes; i++) {
    const d = first + i * (dash + space)
    if (crossed(at(d + dash / 2, 0)) && runway.width_ft < 100) continue
    out.push({ kind: 'centre', of: runway.designator, quad: [at(d, -0.45), at(d + dash, -0.45), at(d + dash, 0.45), at(d, 0.45)] })
  }
  // Threshold stripes: eight long bars between the runway end and the number, as the aerial shows.
  for (const end of [0, 1] as const) {
    const o = s.ends[end]
    const dir: XY = end ? [-u[0], -u[1]] : u,
      right: XY = end ? [-r[0], -r[1]] : r
    const at = (d: number, w: number): XY => [o[0] + dir[0] * d + right[0] * w, o[1] + dir[1] * d + right[1] * w]
    const displaced = runway.displaced_ft[end] * foot
    for (let i = 0; i < 8; i++) {
      const w0 = -half * 0.72 + (half * 1.44 * i) / 8 + 0.35
      const w1 = w0 + half * 0.12
      out.push({ kind: 'stripe', of: runway.ends[end], quad: [at(displaced - 18, w0), at(displaced - 2, w0), at(displaced - 2, w1), at(displaced - 18, w1)] })
    }
  }
  return out
}

/** The lines of one tennis court, laid on a mapped court: the outer lines, the singles lines, the service boxes and the net. */
export function courtLines(ring: XY[]): { quad: [XY, XY, XY, XY]; net: boolean }[] {
  const pts = ring.slice(0, -1)
  if (pts.length < 4) return []
  // The mapped court's own long and short sides.
  let best = { l: 0, c: [0, 0] as XY, u: [1, 0] as XY, w: 0 }
  for (let i = 0; i < pts.length; i++) {
    const [a, b] = [pts[i], pts[(i + 1) % pts.length]]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len < 2) continue
    const u: XY = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
    const us = pts.map((p) => p[0] * u[0] + p[1] * u[1]),
      vs = pts.map((p) => -p[0] * u[1] + p[1] * u[0])
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]
    const l = u1 - u0,
      w = v1 - v0
    const mid = (m: number, n: number): XY => [u[0] * m - u[1] * n, u[1] * m + u[0] * n]
    const c = mid((u0 + u1) / 2, (v0 + v1) / 2)
    if (!best.l || l * w < best.l * best.w) best = l >= w ? { l, w, c, u } : { l: w, w: l, c, u: [-u[1], u[0]] }
  }
  if (!best.l) return []
  // A court is 78 by 36 ft, and what is mapped is that court and not the clay round it. Where the outline is smaller, the
  // lines shrink to fit in it with their own breadth.
  const t = 0.09
  const k = Math.min(1, (best.l - 2 * t - 0.04) / 23.77, (best.w - 2 * t - 0.04) / 10.97)
  const [L, W, S, B] = [23.77 * k, 10.97 * k, 8.23 * k, 6.4 * k]
  const { c, u } = best
  const v: XY = [-u[1], u[0]]
  const at = (m: number, n: number): XY => [c[0] + u[0] * m + v[0] * n, c[1] + u[1] * m + v[1] * n]
  const bar = (m0: number, n0: number, m1: number, n1: number, net = false) => {
    const along = Math.abs(m1 - m0) > Math.abs(n1 - n0)
    return { net, quad: (along ? [at(m0, n0 - t), at(m1, n1 - t), at(m1, n1 + t), at(m0, n0 + t)] : [at(m0 - t, n0), at(m1 - t, n1), at(m1 + t, n1), at(m0 + t, n0)]) as [XY, XY, XY, XY] }
  }
  return [
    bar(-L / 2, -W / 2, L / 2, -W / 2),
    bar(-L / 2, W / 2, L / 2, W / 2),
    bar(-L / 2, -W / 2, -L / 2, W / 2),
    bar(L / 2, -W / 2, L / 2, W / 2),
    bar(-L / 2, -S / 2, L / 2, -S / 2),
    bar(-L / 2, S / 2, L / 2, S / 2),
    bar(-B, -S / 2, -B, S / 2),
    bar(B, -S / 2, B, S / 2),
    bar(-B, 0, B, 0),
    bar(0, -W / 2 - 0.9 * k, 0, W / 2 + 0.9 * k, true),
  ]
}

/** The basin of Marjorie Park Marina: the shore the promenade walks. */
export const promenade = { west: 240, east: 440, north: -1020, south: -862 }

/**
 * The waterfront's ground work as two meshes. `paint` is a film: the renderer draws it over the
 * surface under it, so the two never fight for one depth. Present day only: both belong in the
 * town group, which is shown for the survey year alone. The map of today draws the tennis courts
 * itself, with their clay, their fences and their lamps where the aerial shows them (fields.ts),
 * half a meter beside the mapped outlines, and the paint of the runways and the taxiways as it was
 * traced (airport-ground.ts): it asks for no lines here. The storm replay does.
 */
export function waterfront(data: AtlasData, lined = true) {
  const paint = new Surface(),
    laid = new Surface()
  const land = data.land.map((ring) => ring.map(local) as XY[])
  const quad = (batch: Surface, q: [XY, XY, XY, XY], y: number, hex: string, id = 0) => {
    const c = new T.Color(hex)
    const v = q.map(([x, z]): [number, number, number] => [x, y, z])
    batch.tri(v[0], v[1], v[2], c, id)
    batch.tri(v[0], v[2], v[3], c, id)
  }
  // The airfield: each mapped runway takes the paint of its published figures.
  const strips = runways.flatMap((runway) => {
    const area = data.areas.find((a) => a.id === runway.way)
    return area ? (strip(runway, area.p.map(local) as XY[]) ?? []) : []
  })
  const marks = strips.flatMap((s) => markings(s, strips.filter((o) => o !== s).map((o) => o.ring)))
  // The map of today draws the paint that lies there, line by line as it was traced (airport-ground.ts). This rule is the storm replay's.
  for (const m of lined ? marks : []) quad(paint, m.quad, levels.runway + 0.012, tones.marking, strips.find((s) => s.runway.designator === m.of || s.runway.ends.includes(m.of))?.runway.way)
  // A yellow line down the middle of every taxiway.
  for (const line of data.lines) if (lined && line.kind === 'taxiway') paint.ribbon(line.p.map(local) as XY[], -0.22, 0.22, levels.taxiway + 0.012, tones.taxi)
  // The tennis courts.
  let lines = 0
  for (const a of data.areas) {
    if (!lined || !courts.has(a.id)) continue
    for (const l of courtLines(a.p.map(local) as XY[])) {
      quad(paint, l.quad, levels.court + 0.012, l.net ? tones.net : tones.court, a.id)
      lines++
    }
  }
  // The seawall's cap is cast in lengths: a joint across it every eight metres.
  let joints = 0
  for (const ring of land)
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = [ring[i - 1], ring[i]]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (long < 1) continue
      const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
      // The cap lies on the landward side of the shore line.
      const inland = inRing([(a[0] + b[0]) / 2 + uz * 0.5, (a[1] + b[1]) / 2 - ux * 0.5], ring) ? 1 : -1
      for (let d = 4; d < long - 1; d += 8) {
        const [x, z] = [a[0] + ux * d, a[1] + uz * d]
        quad(paint, [[x - ux * 0.05, z - uz * 0.05], [x + ux * 0.05, z + uz * 0.05], [x + ux * 0.05 + uz * 0.95 * inland, z + uz * 0.05 - ux * 0.95 * inland], [x - ux * 0.05 + uz * 0.95 * inland, z - uz * 0.05 - ux * 0.95 * inland]], 0.612, tones.joint)
        joints++
      }
    }
  // The walk round the Marjorie Park basin, behind the seawall's cap.
  const quay = shoreRun(land, promenade)
  if (quay.length > 2) {
    const [a, b] = quay
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const ring = land.find((l) => l.includes(a))!
    const inland = inRing([(a[0] + b[0]) / 2 + ((b[1] - a[1]) / long) * 0.5, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / long) * 0.5], ring) ? 1 : -1
    laid.ribbon(quay, 0.95 * inland, 4.1 * inland, levels.walk, tones.walk)
    paint.ribbon(quay, 4.1 * inland, 4.32 * inland, levels.walk + 0.012, tones.joint)
  }
  // The dog beach: sand over the wall and its cap, and a strand falling away under the water.
  const strand = shoreRun(land, beach)
  let sand = 0
  if (strand.length > 2) {
    const [a, b] = strand
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const ring = land.find((l) => l.includes(a))!
    const inland = inRing([(a[0] + b[0]) / 2 + ((b[1] - a[1]) / long) * 0.5, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / long) * 0.5], ring) ? 1 : -1
    // Narrow at both ends, so the sand runs out along the shore instead of stopping at a line.
    const n = strand.length
    const deep = (i: number) => 4 + 13 * Math.sin((Math.PI * i) / (n - 1)) ** 0.6
    const normal = (i: number): XY => {
      const [p, q] = [strand[Math.max(0, i - 1)], strand[Math.min(n - 1, i + 1)]]
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
      return [((q[1] - p[1]) / l) * inland, (-(q[0] - p[0]) / l) * inland]
    }
    const dry = new T.Color(tones.sand),
      wet = new T.Color(tones.wet)
    for (let i = 0; i + 1 < n; i++) {
      const [p, q] = [strand[i], strand[i + 1]]
      const [np, nq] = [normal(i), normal(i + 1)]
      const at = (o: XY, k: XY, by: number, y: number): [number, number, number] => [o[0] + k[0] * by, y, o[1] + k[1] * by]
      // Inland: dry sand on the ground. Seaward: over the cap, then down under the water.
      laid.tri(at(p, np, deep(i), levels.sand), at(q, nq, deep(i + 1), levels.sand), at(q, nq, -0.4, 0.66), dry)
      laid.tri(at(p, np, deep(i), levels.sand), at(q, nq, -0.4, 0.66), at(p, np, -0.4, 0.66), dry)
      const out = (j: number) => -(3 + 5 * Math.sin((Math.PI * j) / (n - 1)))
      laid.tri(at(p, np, -0.4, 0.66), at(q, nq, -0.4, 0.66), at(q, nq, out(i + 1), waterLevel - 0.35), wet)
      laid.tri(at(p, np, -0.4, 0.66), at(q, nq, out(i + 1), waterLevel - 0.35), at(p, np, out(i), waterLevel - 0.35), wet)
      sand += Math.hypot(q[0] - p[0], q[1] - p[1])
    }
  }
  const film = paint.mesh()
  film.material.polygonOffset = true
  film.material.polygonOffsetFactor = -3
  film.material.polygonOffsetUnits = -4
  film.receiveShadow = true
  film.name = 'Waterfront paint'
  const ground = laid.mesh(undefined, true)
  ground.receiveShadow = true
  ground.name = 'Waterfront ground'
  // The paint takes no clicks of its own: a click on a runway's number lands on the runway.
  film.raycast = () => {}
  ground.raycast = () => {}
  return { paint: film, ground, plan: { strips, marks, courtLines: lines, joints, sand, quay: quay.length } }
}
