// Seven houses of the 1920s that someone photographed from the street, each drawn by hand: city-772073, city-742454,
// city-232470, city-772038, city-410653, city-152313 and city-378187.
//
// How they were read. Roofs, eaves, ridges, decks and chimneys stand where the USGS lidar of January 2025 has them, and
// the plan of the roofs was checked on the County's aerial of winter 2022/23. The street fronts are those of photographs
// on Wikimedia Commons of 2007 to 2011 (looks-by-hand-2026.json names them): each picture was fitted to the measured
// corners of its house, so that a point in it gives a place on the wall, good to a hand or two near the camera and to half
// a meter at the far end of a wall. The pictures were looked at, and are not in the map. A thing that only a photograph
// shows is drawn as it stood on its date. What faces a yard no picture shows: the windows there are ordinary ones of the
// house's age, set where its rooms would have them, and are estimated.
//
// Every house has a frame of its own, laid along its street front: x runs along the front from left to right as it is seen
// from the street, y goes back from the street, and heights are over the lawn.
import { ShapeUtils, Vector2 } from 'three'
import type { SceneBuilding } from '../../content/scene'
import { chance } from '../flora'
import { local } from '../geo'
import { laid } from '../surface'
import { Side, shaded } from './house'
import { disc, grown, hoop, level } from './masonry'
import type { Models } from './models'
import { Tools, type Face, type Finish, type Model, type Part, type Provenance } from './parts'
import { unitKinds } from './roof'
import { unit } from './rooftop'
import type { V } from './route'
import type { Tint } from './villa-de-leon'

type XY = [number, number]
/** The height of the lawns in the scene. */
const lawn = 0.5
/** How deep a wall goes into the ground, so that none ends over a slope. */
const foot = -0.3

// ---------------------------------------------------------------------------------------------------------------------
// The kit.

/** A tone with each of its channels multiplied. */
const times = (hex: string, by: readonly number[]) => '#' + by.map((k, i) => Math.round(Math.min(255, Math.max(0, parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * k))).toString(16).padStart(2, '0')).join('')
const long = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1])
const mix = (a: XY, b: XY, k: number): XY => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
const rect = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

// ---- Walls and what is set in them.
/**
 * An opening in a wall: its middle along the wall, its foot, its width, and its height up to where the head begins. The
 * head is flat, or rises over that by `arch` as a round, or with `point` as two arcs that meet. `rake` is how much higher
 * the right end of the sill lies than the left, and `tilt` the same of the head.
 */
type Opening = { m: number; z: number; wide: number; high: number; arch?: number; point?: boolean; rake?: number; tilt?: number; deep?: number }
const headAt = (o: Opening, m: number) => {
  const half = o.wide / 2,
    k = Math.min(half, Math.abs(m - o.m)),
    top = o.z + o.high + ((o.tilt ?? 0) * (m - o.m)) / o.wide
  if (!o.arch) return top
  if (!o.point) return top + o.arch * Math.sqrt(Math.max(0, 1 - (k / half) ** 2))
  const r = (o.arch ** 2 + half * half) / (2 * half)
  return top + Math.sqrt(Math.max(0, r * r - (k + r - half) ** 2))
}
const footAt = (o: Opening, m: number) => o.z + ((o.rake ?? 0) * (m - o.m)) / o.wide
/** The places along an opening where its head is cut, closer together where a round head stands steep. */
const cutsOf = (o: Opening) => {
  const n = !o.arch ? 1 : o.wide > 1.6 ? 12 : o.wide > 0.55 ? 8 : 6
  return Array.from({ length: n + 1 }, (_, i) => o.m - (o.wide / 2) * (o.arch && !o.point ? Math.cos((Math.PI * i) / n) : 1 - (2 * i) / n))
}
/** How much darker the sides and the head of an opening are, where little of the sky reaches. */
const reveal = -0.16
/** The top of a wall: one height, or a line of places along it with their heights. */
type Crest = number | XY[]
const crestAt = (c: Crest, m: number) => {
  if (typeof c === 'number') return c
  const i = Math.max(1, c.findIndex(([at]) => at >= m - 1e-6)),
    [[p, a], [q, b]] = [c[i - 1], c[i]]
  return a + ((b - a) * (Math.min(q, Math.max(p, m)) - p)) / (q - p || 1)
}
/** A wall from a to b (left to right as seen from outside) with openings cut through it. With `bare` they get no sides of their own. */
function wall(t: Tools, color: string, a: XY, b: XY, low: number, crest: Crest, holes: Opening[] = [], bare = false) {
  const s = new Side(t, a, b)
  const at = [...new Set([0, s.long, ...(typeof crest === 'number' ? [] : crest.map(([m]) => m)), ...holes.flatMap(cutsOf)])].filter((m) => m >= 0 && m <= s.long).sort((p, q) => p - q)
  for (let i = 0; i + 1 < at.length; i++) {
    const [p, q] = [at[i], at[i + 1]]
    if (q - p < 0.002) continue
    const mid = (p + q) / 2
    let [lp, lq] = [low, low]
    for (const h of holes.filter((h) => Math.abs(mid - h.m) < h.wide / 2).sort((g, h) => g.z - h.z)) {
      const [fp, fq] = [footAt(h, p), footAt(h, q)]
      if (Math.max(fp - lp, fq - lq) > 0.002) t.quad(color, s.at(p, lp), s.at(q, lq), s.at(q, fq), s.at(p, fp))
      ;[lp, lq] = [headAt(h, p), headAt(h, q)]
    }
    const [cp, cq] = [crestAt(crest, p), crestAt(crest, q)]
    if (Math.max(cp - lp, cq - lq) > 0.002) t.quad(color, s.at(p, lp), s.at(q, lq), s.at(q, cq), s.at(p, cp))
  }
  if (!bare) for (const h of holes) sides(s, h, color)
  return s
}
/** The foot, the sides and the head of an opening, back into the wall. */
function sides(s: Side, h: Opening, color: string, sole = true, shade = shaded(color, reveal)) {
  const d = -(h.deep ?? 0.16),
    [l, r] = [h.m - h.wide / 2, h.m + h.wide / 2]
  if (sole) s.t.quad(color, s.at(l, footAt(h, l)), s.at(r, footAt(h, r)), s.at(r, footAt(h, r), d), s.at(l, footAt(h, l), d))
  for (const m of [l, r]) s.t.quad(shade, s.at(m, footAt(h, m)), s.at(m, headAt(h, m)), s.at(m, headAt(h, m), d), s.at(m, footAt(h, m), d))
  const cuts = cutsOf(h)
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [p, q] = [cuts[i], cuts[i + 1]]
    s.t.quad(shade, s.at(p, headAt(h, p)), s.at(q, headAt(h, q)), s.at(q, headAt(h, q), d), s.at(p, headAt(h, p), d))
  }
}
/** The same opening, smaller by `b` on every side. */
const within = (h: Opening, b: number): Opening => ({ ...h, z: h.z + b, wide: h.wide - 2 * b, high: h.high - (h.arch ? b : 2 * b), ...(h.arch ? { arch: Math.max(0.02, h.arch - b) } : {}) })
/** Fills an opening with one tone, `back` in front of the face of the wall (behind it where negative). */
function fill(s: Side, h: Opening, color: string, back: number, border = 0) {
  const o = within(h, border)
  if (!o.rake && !o.tilt) s.pane(color, o.m - o.wide / 2, o.m + o.wide / 2, o.z, o.z + o.high, back)
  const cuts = cutsOf(o),
    base = (m: number) => (o.rake || o.tilt ? footAt(o, m) : o.z + o.high)
  if (o.arch || o.rake || o.tilt) for (let i = 0; i + 1 < cuts.length; i++) s.t.quad(color, s.at(cuts[i], base(cuts[i]), back), s.at(cuts[i + 1], base(cuts[i + 1]), back), s.at(cuts[i + 1], headAt(o, cuts[i + 1]), back), s.at(cuts[i], headAt(o, cuts[i]), back))
}
/** The glass: its lower lights, near black in every photograph, the upper ones that take a little of the sky, and a blind or a curtain. */
const panes = { low: '#2e3a40', high: '#3d4d55', blind: '#c9cbc6', slats: '#dcd9cf' }
type Sash = { frame: string; leaves?: number; cols?: number; rows?: number; blind?: number; border?: number; bar?: number; /** How much of a door is solid at its foot. */ panel?: number; /** Louvered shutters behind the glass. */ slats?: string; transom?: number }
/** A window or a glazed door set in an opening: frame, leaves, bars, a blind drawn part of the way down, or shutters behind it. */
function glazed(s: Side, h: Opening, { frame, leaves = 2, cols = 1, rows = 3, blind = 0, border = 0.07, bar = 0.032, panel = 0, slats, transom = 0 }: Sash) {
  const d = -(h.deep ?? 0.16),
    [l, r] = [h.m - h.wide / 2 + border, h.m + h.wide / 2 - border],
    [lo, hi] = [h.z + border + h.high * panel, h.z + h.high - (h.arch ? 0 : border)],
    crown = (m: number) => (h.arch ? headAt(within(h, border), m) : headAt(h, m) - border),
    slant = (h.rake ?? 0) !== 0 || (h.tilt ?? 0) !== 0
  fill(s, h, frame, d)
  if (slant) fill(s, h, panes.low, d + 0.012, border)
  else {
    const cut = lo + (hi - lo) * 0.55
    if (h.arch) fill(s, { ...within(h, border), z: h.z + h.high - 0.001, high: 0.001 }, panes.high, d + 0.012)
    if (slats) {
      s.pane(slats, l, r, lo, hi, d + 0.012)
      const n = Math.max(3, Math.round((hi - lo) / 0.13))
      for (let i = 0; i < n; i++) s.pane(shaded(panes.low, 0.12), l, r, lo + ((hi - lo) * (i + 0.12)) / n, lo + ((hi - lo) * (i + 0.5)) / n, d + 0.02)
    } else {
      s.pane(panes.low, l, r, lo, cut, d + 0.012)
      s.pane(panes.high, l, r, cut, hi, d + 0.012)
      if (blind) s.pane(panes.blind, l, r, hi - (hi - lo) * blind, hi, d + 0.02)
    }
  }
  const base = (m: number) => (slant ? footAt(h, m) + border : lo)
  const leaf = (r - l) / leaves
  for (let k = 0; k < leaves; k++) {
    const p = l + leaf * k
    if (k) upright(p, 0.045)
    for (let i = 1; i < cols; i++) upright(p + (leaf * i) / cols, bar / 2)
  }
  function upright(m: number, half: number) {
    s.t.quad(frame, s.at(m - half, base(m), d + 0.036), s.at(m + half, base(m), d + 0.036), s.at(m + half, crown(m), d + 0.036), s.at(m - half, crown(m), d + 0.036))
  }
  if (slant) return
  for (let i = 1; i < rows + (h.arch ? 1 : 0); i++) {
    const z = lo + ((hi - lo) * i) / rows
    s.pane(frame, l, r, z - bar / 2, z + bar / 2, d + 0.028)
  }
  if (transom) s.pane(frame, l, r, transom - 0.05, transom + 0.05, d + 0.044)
}
/** A sill: a slab under one opening or a row of them, its underside in shade. */
function sill(s: Side, l: number, r: number, z: number, color: string, proud = 0.12, high = 0.12) {
  s.block(color, l, r, z - high, z, proud)
  s.t.quad(shaded(color, -0.25), s.at(l, z - high), s.at(r, z - high), s.at(r, z - high, proud), s.at(l, z - high, proud))
}
/** A flat molding round an opening or a blind one: up its sides from `z0` and round its head, `wide` broad, standing `proud` of the wall. */
function molded(s: Side, o: Opening, color: string, wide: number, proud = 0.06, legs = true, back = 0) {
  const outer: Opening = { ...o, wide: o.wide + 2 * wide, ...(o.arch ? { arch: o.arch + wide * (o.point ? 1.25 : 1) } : { high: o.high + wide }) }
  const [a, b] = [cutsOf(o), cutsOf(outer)]
  const n = a.length - 1
  const [l, r, L, R] = [a[0], a[n], b[0], b[n]]
  const spring = (m: number) => o.z + o.high + ((o.tilt ?? 0) * (m - o.m)) / o.wide
  const ring = (cuts: number[], q: Opening) => cuts.map((m, i): XY => [m, i === 0 || i === cuts.length - 1 ? (q.arch ? spring(m) : headAt(q, m)) : headAt(q, m)])
  const [p, q] = [ring(a, o), ring(b, outer)]
  for (let i = 0; i < n; i++) {
    s.t.quad(color, s.at(...p[i], proud), s.at(...p[i + 1], proud), s.at(...q[i + 1], proud), s.at(...q[i], proud))
    s.t.quad(shaded(color, -0.12), s.at(...q[i], back), s.at(...q[i + 1], back), s.at(...q[i + 1], proud), s.at(...q[i], proud))
    s.t.quad(shaded(color, -0.2), s.at(...p[i], back), s.at(...p[i + 1], back), s.at(...p[i + 1], proud), s.at(...p[i], proud))
  }
  if (!legs) return
  for (const [m0, m1] of [[L, l], [r, R]]) {
    s.t.quad(color, s.at(m0, o.z, proud), s.at(m1, o.z, proud), s.at(m1, m1 === l ? p[0][1] : q[n][1], proud), s.at(m0, m0 === L ? q[0][1] : p[n][1], proud))
    for (const m of [m0, m1]) s.t.quad(shaded(color, -0.12), s.at(m, o.z, back), s.at(m, o.z, proud), s.at(m, spring(m), proud), s.at(m, spring(m), back))
  }
}
/** A beam along a line in space: its two sides, its top, and its underside where it can be seen. */
function beam(t: Tools, color: string, a: V, b: V, wide: number, lo: number, hi: number, under = false) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    [x, y] = [((b[1] - a[1]) / l) * (wide / 2), (-(b[0] - a[0]) / l) * (wide / 2)]
  const at = (p: V, k: number, z: number): V => [p[0] + x * k, p[1] + y * k, p[2] + z]
  t.quad(color, at(a, 1, lo), at(b, 1, lo), at(b, 1, hi), at(a, 1, hi))
  t.quad(color, at(b, -1, lo), at(a, -1, lo), at(a, -1, hi), at(b, -1, hi))
  t.quad(color, at(a, 1, hi), at(b, 1, hi), at(b, -1, hi), at(a, -1, hi))
  if (under) t.quad(shaded(color, -0.25), at(a, 1, lo), at(b, 1, lo), at(b, -1, lo), at(a, -1, lo))
}
/** Iron bars between two rails over a line of floor levels, with a row of small diamonds or rings between them where asked. */
function ironRail(t: Tools, color: string, line: V[], high = 0.85, pace = 0.15, worked: 'diamonds' | 'rings' | undefined = undefined) {
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < 0.1) continue
    const u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    beam(t, color, a, b, 0.045, high - 0.045, high)
    beam(t, color, a, b, 0.025, 0.07, 0.1)
    if (worked) beam(t, color, a, b, 0.02, high - 0.28, high - 0.255)
    const n = Math.max(2, Math.round(l / pace))
    const on = (m: number, z: number, k = 0): V => [a[0] + (b[0] - a[0]) * m + u[0] * k, a[1] + (b[1] - a[1]) * m + u[1] * k, a[2] + (b[2] - a[2]) * m + z]
    for (let k = 0; k <= n; k++) {
      const m = k / n,
        half = k === 0 || k === n ? 0.02 : 0.011
      t.quad(color, on(m, 0, -half), on(m, 0, half), on(m, high - 0.03, half), on(m, high - 0.03, -half))
      if (!worked || k === n) continue
      const c = (k + 0.5) / n,
        mid = worked === 'rings' ? high - 0.15 : high * 0.42,
        [w, h] = worked === 'rings' ? [0.055, 0.055] : [l / n / 2, 0.11]
      for (const [p, q] of [[[-w, 0], [0, h]], [[0, h], [w, 0]], [[w, 0], [0, -h]], [[0, -h], [-w, 0]]] as [XY, XY][]) t.quad(color, on(c, mid + p[1] - 0.009, p[0]), on(c, mid + q[1] - 0.009, q[0]), on(c, mid + q[1] + 0.009, q[0]), on(c, mid + p[1] + 0.009, p[0]))
    }
  }
}
/** A round column with its base and its cap. `twist` winds a darker line round it. */
function column(t: Tools, color: string, x: number, y: number, z0: number, z1: number, r: number, { n = 8, twist = 0, cap = 2.9 } = {}) {
  t.box(color, x, y, z0, r * 2.7, r * 2.7, 0.07)
  t.rod(color, [x, y, z0 + 0.07], [x, y, z0 + 0.15], r * 1.25, r * 1.05, n)
  if (!twist) t.rod(color, [x, y, z0 + 0.14], [x, y, z1 - 0.18], r, r * 0.88, n)
  else {
    // A rope of stone: a round core cut by a groove that climbs round it.
    const steps = Math.max(6, Math.round(((z1 - z0) * 6 * twist) / 2)),
      tall = (z1 - z0 - 0.3) / steps
    const on = (k: number, i: number): V => {
      const a = (i * 2 * Math.PI) / 6 + (k * Math.PI) / 5,
        p = i % 2 ? r * 0.84 : r * 1.04
      return [x + p * Math.cos(a), y + p * Math.sin(a), z0 + 0.13 + tall * k]
    }
    for (let k = 0; k < steps; k++) for (let i = 0; i < 6; i++) t.quad(i % 2 ? shaded(color, -0.1) : color, on(k, i), on(k, i + 1), on(k + 1, i + 1), on(k + 1, i))
  }
  t.rod(color, [x, y, z1 - 0.2], [x, y, z1 - 0.07], r * 0.95, r * 1.35, n)
  t.box(color, x, y, z1 - 0.08, r * cap, r * cap, 0.08)
}
/** A small carved shield, a broad head drawn to a point, with a darker field inside its edge, on a face that stands `on` before the wall. */
function shield(s: Side, color: string, m: number, z: number, wide: number, tall: number, on = 0) {
  const shape = (k: number): XY[] => ([[-0.5, 0.5], [-0.5, -0.05], [0, -0.5], [0.5, -0.05], [0.5, 0.5]] as XY[]).map(([x, y]) => [m + x * wide * k, z + y * tall * k])
  for (const [k, out, tone] of [[1, on + 0.06, color], [0.66, on + 0.075, shaded(color, -0.13)]] as const) {
    const p = shape(k)
    s.t.quad(tone, s.at(...p[1], out), s.at(...p[3], out), s.at(...p[4], out), s.at(...p[0], out))
    s.t.quad(tone, s.at(...p[1], out), s.at(...p[2], out), s.at(...p[3], out))
  }
  const p = shape(1)
  for (let i = 0; i + 1 < p.length; i++) s.t.quad(shaded(color, -0.18), s.at(...p[i], on), s.at(...p[i + 1], on), s.at(...p[i + 1], on + 0.06), s.at(...p[i], on + 0.06))
}
/** A round disc or an oval standing off a wall, its edge a little darker. */
function plate(s: Side, color: string, m: number, z: number, wide: number, tall: number, proud: number, n = 12) {
  const at = (i: number, out: number) => s.at(m + (wide / 2) * Math.cos((i * 2 * Math.PI) / n), z + (tall / 2) * Math.sin((i * 2 * Math.PI) / n), out)
  for (let i = 0; i < n; i++) {
    s.t.quad(color, s.at(m, z, proud), at(i, proud), at(i + 1, proud))
    if (proud > 0.02) s.t.quad(shaded(color, -0.14), at(i, 0), at(i + 1, 0), at(i + 1, proud), at(i, proud))
  }
}
/** A bracket under something that stands out of a wall: thick at the wall, cut to a curve below. */
function bracket(s: Side, color: string, m: number, wide: number, z: number, out: number, drop: number) {
  const [l, r] = [m - wide / 2, m + wide / 2]
  const line: XY[] = [[out, z], [out, z - drop * 0.28], [out * 0.62, z - drop * 0.5], [out * 0.3, z - drop * 0.86], [0, z - drop]]
  for (const at of [l, r]) for (let i = 1; i + 1 < line.length; i++) s.t.quad(shaded(color, -0.06), s.at(at, line[0][1], 0), s.at(at, line[i][1], line[i][0]), s.at(at, line[i + 1][1], line[i + 1][0]))
  for (const at of [l, r]) s.t.quad(shaded(color, -0.06), s.at(at, z, 0), s.at(at, z, out), s.at(at, line[1][1], out))
  for (let i = 0; i + 1 < line.length; i++) s.t.quad(i ? shaded(color, -0.1 * i) : color, s.at(l, line[i + 1][1], line[i + 1][0]), s.at(r, line[i + 1][1], line[i + 1][0]), s.at(r, line[i][1], line[i][0]), s.at(l, line[i][1], line[i][0]))
}
/** An iron lantern: a tapered cage of pale glass under a peaked cap. */
function lantern(t: Tools, color: string, x: number, y: number, z: number, size = 0.45) {
  const ring = (r: number): XY[] => rect(x - r, y - r, x + r, y + r),
    [low, high, lid] = [ring(size * 0.17), ring(size * 0.3), ring(size * 0.36)]
  t.slab(color, low, z - size * 0.08, z)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    t.quad('#e9dcb4', [...low[i], z], [...low[j], z], [...high[j], z + size * 0.7], [...high[i], z + size * 0.7])
    t.rod(color, [...low[i], z], [...high[i], z + size * 0.7], 0.014, 0.014, 3)
    t.quad(color, [...lid[i], z + size * 0.7], [...lid[j], z + size * 0.7], [x, y, z + size * 1.15])
  }
}
/** An urn of cast stone on its foot. */
function urn(t: Tools, color: string, x: number, y: number, z: number, size: number) {
  const line: XY[] = [[0.2, 0], [0.12, 0.12], [0.1, 0.24], [0.34, 0.46], [0.42, 0.72], [0.38, 0.86], [0.48, 1]]
  for (let i = 0; i + 1 < line.length; i++) t.rod(i % 2 ? color : shaded(color, -0.07), [x, y, z + line[i][1] * size], [x, y, z + line[i + 1][1] * size], line[i][0] * size, line[i + 1][0] * size, 8)
}
/** Steps down from a floor: treads and risers in front of a wall, `n` of them from `top` to the ground, each a finger wider than the one above it. */
function steps(s: Side, l: number, r: number, top: number, n: number, color: string, landing = 0.9, tread = 0.32, low = 0) {
  const rise = (top - low) / n
  for (let k = 0; k < n; k++) s.block(k % 2 ? shaded(color, -0.05) : color, l - 0.012 * k, r + 0.012 * k, low - 0.2, top - rise * k, landing + tread * k)
}
/** A downspout under its square head. */
function downspout(s: Side, m: number, low: number, top: number, color: string) {
  s.block(color, m - 0.05, m + 0.05, low, top - 0.28, 0.1)
  s.block(shaded(color, 0.08), m - 0.13, m + 0.13, top - 0.3, top, 0.2)
  s.t.quad(shaded(color, -0.2), s.at(m - 0.13, top - 0.3), s.at(m + 0.13, top - 0.3), s.at(m + 0.13, top - 0.3, 0.2), s.at(m - 0.13, top - 0.3, 0.2))
}

// ---- Tiles.
/**
 * What a roof is laid in: the tone it has from above, the red-brown clay in the hollows between its rows, and, where the
 * photograph shows a roof laid tile by tile from several firings, the shares of each channel those tiles have. The rows
 * are drawn a little lighter than the tone, by as much as the hollows are darker, so that from above it is the one measured.
 * The tone is that of the County's aerial of 2022/23. The photographs of 2007 show the same tile redder: it is older now.
 */
type Tile = { tone: string; crown: string; gap: string; blend?: number[][] }
const pitch = laid['barrel-tile']!.piece[0],
  course = laid['barrel-tile']!.piece[1]
const tiled = (tone: string, blend?: number[][]): Tile => ({ tone, crown: times(tone, [1.05, 1.04, 1.03]), gap: times(tone, [0.72, 0.56, 0.5]), blend })
const wobble = [0, 0.035, -0.04, 0.065, -0.07, 0.015, -0.02]
/** The tone of one tile that lies by itself: a ridge, an eave. */
const oneOf = (tile: Tile, ...salt: [number, number, number]) => {
  const k = chance(...salt)
  if (tile.blend) return times(tile.crown, tile.blend[Math.floor(k * tile.blend.length)])
  const by = 1 + wobble[Math.floor(k * 7)] * 1.4
  return times(tile.crown, [by, by * 0.98, by * 0.96])
}
/** A plane shape with the part cut away where `far` is over nothing. */
const cut = <P extends number[]>(shape: P[], far: (p: P) => number): P[] =>
  shape.flatMap((p, i): P[] => {
    const q = shape[(i + 1) % shape.length],
      [u, v] = [far(p), far(q)]
    return [...(u <= 0 ? [p] : []), ...(u * v < 0 ? [p.map((w, k) => w + ((q[k] - w) * u) / (u - v)) as P] : [])]
  })
/**
 * A tiled slope: a bed in the tone of the hollows, and on it a row of crowns from eave to ridge for every row that the
 * roof's shader draws (surface.ts, whose rows are counted from the scene's zero across the fall of the roof). The shader
 * rounds and laps the crowns. The corners lie in one plane, counter-clockwise from above.
 */
function slope(t: Tools, tile: Tile, corners: V[]) {
  // East, north and up, whatever the frame of the house.
  const ring = corners.map((p) => t.point(...p)).map(([x, y, z]): V => [x, -z, y])
  const n: V = [0, 0, 0]
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]
    n[0] += (p[1] - q[1]) * (p[2] + q[2])
    n[1] += (p[2] - q[2]) * (p[0] + q[0])
    n[2] += (p[0] - q[0]) * (p[1] + q[1])
  })
  const size = Math.hypot(...n) * Math.sign(n[2]) || 1
  for (let i = 0; i < 3; i++) n[i] /= size
  const flat = Math.hypot(n[0], n[1]) || 1
  const put = (color: string, shape: V[], up = 0) => {
    const at = shape.map((p) => p.map((v, i) => v + n[i] * up)).map(([x, y, z]): V => [x, z, -y])
    for (let i = 1; i + 1 < at.length; i += 2) t.part.faces.push(at[i + 2] ? [color, at[0], at[i], at[i + 1], at[i + 2]] : [color, at[0], at[i], at[i + 1]])
  }
  put(tile.gap, ring)
  const row = (p: V) => (n[1] * p[0] - n[0] * p[1]) / flat / pitch,
    down = (p: V) => ((n[0] * p[0] + n[1] * p[1]) / flat / n[2]) / course
  const salt = Math.round(ring[0][0] * 10) + Math.round(ring[1][1] * 7),
    rows = ring.map(row)
  const lay = (shape: V[], k: number, turn: number, by?: number[]) => {
    if (shape.length < 3) return
    const light = 1 + wobble[Math.floor(chance(k, salt, turn) * 7)]
    const made = times(tile.crown, by ?? [light, light * (chance(k, salt, turn + 1) < 0.5 ? 1 : 0.98), light])
    t.part.finish![made] = 'barrel-tile'
    put(made, shape, 0.035)
  }
  for (let k = Math.floor(Math.min(...rows)); k < Math.max(...rows); k++) {
    const strip = cut(cut(ring, (p) => k + 0.11 - row(p)), (p) => row(p) - k - 0.89)
    if (strip.length < 3) continue
    const falls = strip.map(down),
      [high, low] = [Math.min(...falls), Math.max(...falls)]
    if (tile.blend) {
      // Runs of one to four tiles of the same firing.
      for (let at = Math.floor(high), i = 0; at < low; i++) {
        const next = at + 1 + Math.floor(chance(k, at, salt) * 3.6)
        lay(cut(cut(strip, (p) => at - down(p)), (p) => down(p) - next), k, i, tile.blend[Math.floor(chance(at, k, salt + 1) * tile.blend.length)])
        at = next
      }
    } else if (low - high > 3 && chance(k, salt, 3) < 0.35) {
      // Here and there half a row was laid again with other tiles.
      const at = high + (low - high) * (0.25 + 0.5 * chance(k, salt, 4))
      lay(cut(strip, (p) => down(p) - at), k, 5)
      lay(cut(strip, (p) => at - down(p)), k, 7)
    } else lay(strip, k, 5)
  }
}
/** The ends of the tiles along an eave from a to b (outside on the right): half rounds with dark mouths, one for each row of the slope behind them. */
function tileEnds(t: Tools, tile: Tile, a: V, b: V, rise = 0.35, n = 3) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  const [p, q] = [t.point(...a), t.point(...b)],
    start = -(p[0] * (q[0] - p[0]) + p[2] * (q[2] - p[2])) / l,
    mouth = shaded(tile.gap, -0.45)
  for (let k = Math.floor((start - l) / pitch) - 1; k * pitch < start; k++) {
    const m = start - pitch * (k + 0.5)
    if (m < 0.08 || m > l - 0.08) continue
    const at = (out: number, i: number, by = 1): V => {
      const [c, s] = [Math.cos((Math.PI * i) / n) * by, Math.sin((Math.PI * i) / n) * by]
      return [a[0] + u[0] * (m + 0.4 * pitch * c) + u[1] * out, a[1] + u[1] * (m + 0.4 * pitch * c) - u[0] * out, a[2] + ((b[2] - a[2]) * m) / l - 0.05 - out * rise + 0.12 * s]
    }
    const tone = oneOf(tile, k, Math.round(p[0] * 10), 5)
    for (let i = 0; i < n; i++) t.quad(tone, at(0.08, i), at(0.08, i + 1), at(-0.14, i + 1), at(-0.14, i))
    if (n === 3) t.quad(mouth, at(0.082, 0, 0.86), at(0.082, 1, 0.86), at(0.082, 2, 0.86), at(0.082, 3, 0.86))
    else for (let i = 1; i < n; i++) t.quad(mouth, at(0.082, 0, 0.86), at(0.082, i, 0.86), at(0.082, i + 1, 0.86))
  }
}
/** Half-round tiles laid one over the next along a line where slopes meet, or along an edge. */
function ridge(t: Tools, tile: Tile, a: V, b: V, r = 0.12) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    flat = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  if (l < 0.12) return
  const side: XY = [(b[1] - a[1]) / flat, -(b[0] - a[0]) / flat],
    count = Math.max(1, Math.round(l / 0.45)),
    n = 4
  for (let k = 0; k < count; k++) {
    const at = (along: number, r: number, i: number): V => {
      const [c, s, m] = [Math.cos((Math.PI * i) / n) * r, Math.sin((Math.PI * i) / n) * r, along / count]
      return [a[0] + (b[0] - a[0]) * m + side[0] * c, a[1] + (b[1] - a[1]) * m + side[1] * c, a[2] + (b[2] - a[2]) * m + s - 0.02]
    }
    const tone = oneOf(tile, k, Math.round(a[0] * 10), Math.round(a[1] * 10))
    for (let i = 0; i < n; i++) t.quad(tone, at(k, r, i), at(k, r, i + 1), at(k + 1, r * 0.84, i + 1), at(k + 1, r * 0.84, i))
    if (!k) t.quad(shaded(tile.gap, -0.3), at(0, r, 0), at(0, r, 1), at(0, r, 3), at(0, r, 4))
  }
}

// ---- Roofs.
/** One side of a roof: the height of its eave and how many meters it climbs for each one inward. Nothing where the side is a gable or runs into a taller wall. */
type Fall = [z: number, rise: number] | 0
type Eaves = {
  /** The tone of the boards under the eave, and of the board or gutter along its edge. */
  under: string
  edge?: string
  /** How tall the edge is. */
  deep?: number
  /** Brackets under the eave: how far apart, how wide, how far down. */
  brackets?: [pace: number, wide: number, drop: number, color: string]
}
type Roofing = { flat?: number; deck?: string; /** The curb round a flat middle, and the sides it stands on where not on all. */ curb?: string; curbs?: number[]; /** How far the roof reaches past its walls, one for all sides or one for each. */ over: number | number[]; eaves: Eaves; /** The sides that lie inside a taller part, whose edges nobody sees. */ hid?: number[]; /** Where along a side another roof goes on from the eave, so that no edge shows. */ gaps?: Record<number, [number, number]>; ends?: number }
type Roof = { walls: XY[]; at: (p: XY) => number; crest: (i: number, drop?: number) => Crest; under: (a: XY, b: XY, drop?: number) => XY[] }
/** A ring moved inward by a measure for each of its sides (0 is the one from its first corner to its second). */
function inset(ring: XY[], by: number[]): XY[] {
  const n = ring.length
  const line = (i: number) => {
    const [a, b] = [ring[i], ring[(i + 1) % n]],
      l = long(a, b),
      [x, y] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
    return { x, y, c: a[0] * x + a[1] * y + by[i] }
  }
  return ring.map((_, i) => {
    const [p, q] = [line((i + n - 1) % n), line(i)],
      det = p.x * q.y - p.y * q.x
    return [(p.c * q.y - q.c * p.y) / det, (p.x * q.c - q.x * p.c) / det]
  })
}
/**
 * A roof over a ring of corners (its eaves, counter-clockwise from above), each side rising at its own pitch, so that
 * ridges and hips fall where the slopes meet and nothing stands open between them. A flat middle cuts them off where the
 * lidar has one. Parts of a house are drawn as such roofs over walls that run into each other: what lies inside another
 * part is not seen, and the valleys come out where the two meet.
 */
function roof(t: Tools, tile: Tile, ring: XY[], falls: Fall[], o: Roofing): Roof {
  const n = ring.length,
    over = typeof o.over === 'number' ? ring.map(() => o.over as number) : o.over
  const planes = falls.map((fall, i) => {
    if (!fall) return undefined
    const [a, b] = [ring[i], ring[(i + 1) % n]],
      l = long(a, b),
      [x, y] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
    return (p: number[]) => fall[0] + fall[1] * ((p[0] - a[0]) * x + (p[1] - a[1]) * y)
  })
  const at = (p: number[]) => Math.min(o.flat ?? Infinity, ...planes.map((f) => (f ? f(p) : Infinity)))
  const same = (p: number, q: number) => Math.abs(p - q) < 0.002
  planes.forEach((f, i) => {
    if (!f) return
    let shape: XY[] = ring
    planes.forEach((g, j) => g && i !== j && (shape = cut(shape, (p) => f(p) - g(p))))
    if (o.flat !== undefined) shape = cut(shape, (p) => f(p) - o.flat!)
    if (shape.length < 3 || Math.abs(ShapeUtils.area(shape.map(([x, y]) => new Vector2(x, y)))) < 0.01) return
    slope(t, tile, shape.map(([x, y]): V => [x, y, f([x, y])]))
    // The caps where it meets its neighbors.
    shape.forEach((p, k) => {
      const q = shape[(k + 1) % shape.length]
      for (let j = i + 1; j < n; j++) {
        const g = planes[j]
        if (g && same(f(p), g(p)) && same(f(q), g(q)) && long(p, q) > 0.12) ridge(t, tile, ...((f(p) < f(q) ? [[...p, f(p)], [...q, f(q)]] : [[...q, f(q)], [...p, f(p)]]) as [V, V]))
      }
    })
  })
  if (o.flat !== undefined) {
    let shape: XY[] = ring
    for (const f of planes) if (f) shape = cut(shape, (p) => o.flat! - f(p))
    if (shape.length >= 3) {
      level(t, o.deck ?? tile.tone, shape, o.flat)
      if (o.curb) shape.forEach((p, k) => {
        const q = shape[(k + 1) % shape.length],
          l = long(p, q)
        if (l < 0.05 || !planes.some((f, i) => f && same(f(p), o.flat!) && same(f(q), o.flat!) && (o.curbs?.includes(i) ?? true))) return
        beam(t, o.curb!, [...mix(p, q, -0.09 / l), o.flat!], [...mix(p, q, 1 + 0.09 / l), o.flat!], 0.19, -0.06, 0.1)
      })
    }
  }
  const walls = inset(ring, over),
    e = o.eaves,
    deep = e.deep ?? 0.14,
    edge = e.edge ?? e.under
  const under = (a: XY, b: XY, drop = deep - 0.04): XY[] => {
    // A line under the roof bends where it passes from one slope to the next.
    const l = long(a, b),
      marks = new Set([0, l])
    const on = (m: number) => mix(a, b, m / l)
    const all = [...planes.filter((f) => f !== undefined), ...(o.flat !== undefined ? [() => o.flat!] : [])]
    for (const [i, f] of all.entries()) for (const g of all.slice(i + 1)) {
      const [u, v] = [f(on(0)) - g(on(0)), f(on(l)) - g(on(l))]
      if (u * v < 0) marks.add((l * u) / (u - v))
    }
    return [...marks].sort((p, q) => p - q).map((m): XY => [m, at(on(m)) - drop])
  }
  ring.forEach((a, i) => {
    if (o.hid?.includes(i)) return
    const j = (i + 1) % n,
      b = ring[j],
      [p, q] = [walls[i], walls[j]],
      fall = falls[i]
    if (fall) {
      const z = fall[0]
      const s = new Side(t, a, b),
        gap = o.gaps?.[i]
      for (const [m0, m1] of gap ? [[0, gap[0]], [gap[1], s.long]] : [[0, s.long]]) {
        if (m1 - m0 < 0.2) continue
        if (o.ends !== 0) tileEnds(t, tile, [...mix(a, b, m0 / s.long), z], [...mix(a, b, m1 / s.long), z], fall[1], o.ends)
        s.pane(edge, m0, m1, z - deep, z - 0.015, -0.02)
      }
      if (over[i] > 0.05) t.quad(shaded(e.under, -0.08), [...a, z - deep], [...b, z - deep], [...q, z - deep], [...p, z - deep])
      if (e.brackets) {
        const [pace, wide, drop, color] = e.brackets,
          w = new Side(t, p, q),
          count = Math.max(1, Math.round(w.long / pace))
        for (let k = 0; k < count; k++) bracket(w, color, (w.long * (k + 0.5)) / count, wide, z - deep, over[i] - 0.1, drop)
      }
      return
    }
    // A gable: the edge of the roof climbs along it, tiles on top and a board under them.
    const line = under(a, b, 0),
      s = new Side(t, a, b)
    for (let k = 0; k + 1 < line.length; k++) {
      const [[m0, z0], [m1, z1]] = [line[k], line[k + 1]]
      t.quad(edge, s.at(m0, z0 - deep, -0.01), s.at(m1, z1 - deep, -0.01), s.at(m1, z1, -0.01), s.at(m0, z0, -0.01))
      if (over[i] > 0.04) t.quad(shaded(e.under, -0.08), s.at(m0, z0 - deep), s.at(m1, z1 - deep), s.at(m1, z1 - deep, -over[i]), s.at(m0, z0 - deep, -over[i]))
      ridge(t, tile, ...((z0 <= z1 ? [s.at(m0, z0 + 0.03, -0.05), s.at(m1, z1 + 0.03, -0.05)] : [s.at(m1, z1 + 0.03, -0.05), s.at(m0, z0 + 0.03, -0.05)]) as [V, V]), 0.1)
    }
  })
  return { walls, at, under, crest: (i, drop) => (falls[i] ? (falls[i] as [number, number])[0] - deep + 0.05 : under(walls[i], walls[(i + 1) % n], drop)) }
}
/** The top of a wall that stands over a flat roof: its coping, the inner face down to the deck. */
function parapet(t: Tools, line: XY[], deck: number, top: number, coping: string, inside: string, thick = 0.24, open = false) {
  const inner = grown(line, -thick, open),
    lip = grown(line, 0.03, open)
  hoop(t, coping, lip, top - 0.07, lip, top, open)
  hoop(t, coping, lip, top, inner, top, open)
  hoop(t, inside, inner, top, inner, deck, open)
}
/** A part under a flat roof inside parapets: `holes` for the sides that have any. */
function flatRoofed(t: Tools, color: string, ring: XY[], deck: number, top: number, tone: string, coping: string, holes: Record<number, Opening[]> = {}, hid: number[] = []) {
  level(t, tone, ring, deck)
  parapet(t, ring, deck, top, coping, color)
  return ring.map((a, i) => (hid.includes(i) ? new Side(t, a, ring[(i + 1) % ring.length]) : wall(t, color, a, ring[(i + 1) % ring.length], foot, top - 0.03, holes[i])))
}
/** A small tiled roof leaning on a wall over a door or a window, on a boarded underside, with its two cheeks. */
function canopy(s: Side, tile: Tile, under: string, l: number, r: number, low: number, high: number, out: number) {
  const { t } = s,
    rise = (high - low) / out
  slope(t, tile, [s.at(l, low, out), s.at(r, low, out), s.at(r, high, 0), s.at(l, high, 0)])
  tileEnds(t, tile, s.at(l, low, out), s.at(r, low, out), rise)
  s.pane(under, l, r, low - 0.12, low - 0.01, out - 0.02)
  t.quad(shaded(under, -0.15), s.at(l, low - 0.12, 0), s.at(r, low - 0.12, 0), s.at(r, low - 0.12, out - 0.02), s.at(l, low - 0.12, out - 0.02))
  for (const m of [l, r]) {
    t.quad(under, s.at(m, low - 0.12, out - 0.02), s.at(m, low - 0.12, 0), s.at(m, high, 0), s.at(m, low, out))
    ridge(t, tile, s.at(m, low + 0.03, out), s.at(m, high + 0.03, 0.02), 0.09)
  }
}

// ---- Light.
/** The way to the sun of the map's fixed light (light.ts, `fixedSun`), in the scene's axes. */
const sunward: V = [0.649, 0.743, -0.162]
/**
 * West and south fronts look away from the map's sun, and there its shade turns cream to khaki and pink to gray. The
 * photographs show those same walls in open shade or in evening sun, pale and full of color. So the faces turned from the
 * sun are painted a little lighter than the color on record, and those half turned half as much; `kin` lists the paints
 * this is done to, with what each channel is multiplied by. The color itself is not changed: it is the one the map should show.
 */
function inShade(parts: Part[], kin: Map<string, readonly number[]>) {
  for (const part of parts)
    part.faces = part.faces.map((face) => {
      const [paint, a, b, c, d] = face,
        gain = kin.get(paint)
      if (!gain) return face
      const [u, v] = [b.map((p, i) => p - a[i]), c.map((p, i) => p - a[i])]
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        size = Math.hypot(...n) || 1
      if (Math.abs(n[1]) > 0.5 * size) return face
      const sun = (n[0] * sunward[0] + n[2] * sunward[2]) / size,
        k = sun < 0.05 ? 1 : sun < 0.3 ? 0.5 : 0
      if (!k) return face
      const made = times(paint, gain.map((g) => 1 + (g - 1) * k)),
        stuff = part.finish?.[paint]
      if (stuff) part.finish![made] = stuff
      return [made, a, b, c, d] as Face
    })
}

/** The kinds of `unitKinds` that are chimneys, of stucco and of brick. */
const chimneys = new Set([1, 9])

// ---- One house.
/** A house being drawn: its paints, a place for each of its parts, and the way from its frame into the scene. */
class House {
  readonly parts: Part[] = []
  readonly wall: string
  readonly trim: string
  readonly deck: string
  readonly tile: Tile
  private readonly made: Record<string, Finish>
  constructor(
    private readonly model: Model,
    private readonly id: number,
    readonly b: SceneBuilding,
    { wall, trim, tile, deck }: Tint,
    /** The corner its frame starts from, as meters east and south in the scene, and the way its front looks, in degrees from north. */
    private readonly frame: { at: XY; facing: number },
    private readonly from: Provenance,
    more: { blend?: number[][]; finish?: Record<string, Finish> } = {},
  ) {
    this.wall = wall
    this.trim = trim
    this.deck = deck
    this.tile = tiled(tile, more.blend)
    this.made = { [wall]: 'stucco', [shaded(wall, reveal)]: 'stucco', [deck]: 'membrane', [panes.low]: 'glass', [panes.high]: 'glass', [this.tile.gap]: 'concrete', ...more.finish }
  }
  /** Lengths of the frame in the scene: `at` is its zero, x runs to the right of one who looks at the front. */
  point = (x: number, y: number, z: number): V => {
    const a = ((this.frame.facing - 90) * Math.PI) / 180,
      [e, n] = [Math.sin(a), Math.cos(a)]
    return [this.frame.at[0] + x * e - y * n, lawn + z, this.frame.at[1] - x * n - y * e]
  }
  /** A place in the scene, in the frame. */
  into = (x: number, z: number): XY => {
    const a = ((this.frame.facing - 90) * Math.PI) / 180,
      [e, n] = [Math.sin(a), Math.cos(a)],
      [p, q] = [x - this.frame.at[0], this.frame.at[1] - z]
    return [p * e + q * n, -p * n + q * e]
  }
  part(name: string, from: Provenance = this.from) {
    const t = new Tools(this.model, this.b.id + ' • ' + name, this.id, this.point)
    t.part.from = from
    t.part.finish = { ...this.made }
    this.parts.push(t.part)
    return t
  }
  /** The machines the lidar found on the roof, each at its size, standing on the deck as it is drawn here. Its chimneys are not among them: each house has its own drawn by hand. */
  machines(deckAt: (at: XY) => number | undefined) {
    const t = this.part('machines', measured('The machines on the roof, by the lidar.')),
      [x0, z0] = local(this.b.ring[0] as [number, number])
    for (const [x, z, l, w, turn, base, top, kind] of this.b.shape?.u ?? []) {
      const [ux, uz] = [Math.sin((turn * Math.PI) / 180), -Math.cos((turn * Math.PI) / 180)],
        at = (u: number, v: number) => this.into(x0 + (x + ux * u - uz * v) / 100, z0 + (z + uz * u + ux * v) / 100),
        [p, q] = [l / 2, w / 2],
        deck = deckAt(this.into(x0 + x / 100, z0 + z / 100))
      if (deck === undefined || chimneys.has(kind)) continue
      const ring = [at(-p, -q), at(p, -q), at(p, q), at(-p, q)],
        twice = ring.reduce((n, [a, b], i) => n + a * ring[(i + 1) % 4][1] - ring[(i + 1) % 4][0] * b, 0)
      unit(t, { ring: twice < 0 ? ring.reverse() : ring, base: 0, top: (top - base) / 100, kind: unitKinds[kind] ?? 'other' }, deck, this.wall, [])
    }
    // Where the roof has none, there is no such part.
    if (!t.part.faces.length) for (const list of [this.parts, this.model]) list.splice(list.indexOf(t.part), 1)
  }
  /** Lifts the paints of the shaded sides: the walls by one share a channel, and the trim by less. */
  light(gain: readonly number[], trim: readonly number[] = gain.map((g) => 1 + (g - 1) * 0.6), more: string[] = []) {
    const kin = new Map<string, readonly number[]>()
    for (const [paint, by] of [[this.wall, gain], [this.trim, trim], ...more.map((c) => [c, gain])] as [string, readonly number[]][]) for (const k of [0, reveal, -0.06, -0.08, -0.12, -0.05]) kin.set(k ? shaded(paint, k) : paint, by)
    inShade(this.parts, kin)
  }
}
const lidar = 'usgs-lidar-2025'
const measured = (basis: string, refs: string[] = ['county-aerial-2023']): Provenance => ({ source: lidar, date: '2025-01', confidence: 'measured', basis, refs })
const pictured = (photo: string, date: string, basis: string): Provenance => ({ source: photo, date, confidence: 'interpreted', basis, refs: [lidar, 'county-aerial-2023'] })
/** Ordinary windows in a wall that no picture shows: one at each place, all of one size. */
const ordinary = (at: number[], z: number, wide = 0.9, high = 1.35): Opening[] => at.map((m) => ({ m, z, wide, high, deep: 0.14 }))
const iron = '#2f3331'

// ---------------------------------------------------------------------------------------------------------------------
// The house with the bell tower, 1925 (city-410653).
//
// Four photographs of September 2007 to 2011 show its street front, its tower from both streets and the wall along the
// side street. x runs from the south corner of the eaves to the tower, y back from the street.
export const towerHouse = 'city-410653'
function drawTowerHouse(model: Model, id: number, tint: Tint, b: SceneBuilding) {
  const seen = pictured('photo:ast-9415', '2007-09-12', 'The street front, the tower and the garden wall as four photographs of 2007 to 2011 show them; the roofs, the ledge and the lookout stand at the heights of the lidar.')
  const h = new House(model, id, b, tint, { at: [65.55, -1412.59], facing: 49 }, measured('Eaves, decks, terrace, tower and chimney by the lidar.'), { finish: { '#5b3d2b': 'wood', '#6b4a35': 'wood', '#bba98d': 'concrete' } })
  const { wall: tan, trim, tile } = h
  const eaves: Eaves = { under: trim, edge: trim, deep: 0.2, brackets: [0.62, 0.17, 0.34, trim] }
  // ---- The main block: tiles round a flat middle, the slope toward the side street set back beside the tower.
  const t = h.part('house')
  const main = roof(t, tile, rect(0.05, -0.05, 10.9, 7.45), [[6.89, 0.585], [6.6, 0.64], 0, [6.95, 0.6]], { flat: 8.25, deck: h.deck, curb: trim, over: [0.8, 0.75, 0, 0.75], eaves, hid: [2] })
  const back = roof(t, tile, rect(8.2, 5.2, 11.8, 7.45), [[6.95, 0.61], [6.98, 0.637], 0, 0], { flat: 8.25, deck: h.deck, curb: trim, over: [0.75, 0.8, 0, 0], eaves, hid: [2, 3] })
  const rear = roof(t, tile, rect(0.05, 7.45, 11.8, 13.2), [0, [6.98, 0.637], [6.95, 0.61], [6.95, 0.6]], { flat: 8.25, deck: h.deck, curb: trim, over: [0, 0.8, 0.75, 0.75], eaves, hid: [0] })
  // The street front. Its measures run from the south corner.
  {
    const pair = (m: number): Opening[] => [-0.36, 0.36].map((k) => ({ m: m + k, z: 4.45, wide: 0.6, high: 1.05, arch: 0.3 }))
    const single = (m: number): Opening => ({ m, z: 4.98, wide: 0.46, high: 0.72, arch: 0.23 })
    const [one, two] = [pair(1.33), pair(3.73)]
    const low: Opening[] = [1.52, 2.62].map((m) => ({ m, z: 1.05, wide: 0.86, high: 1.6, arch: 0.17, deep: 0.2 }))
    const door: Opening = { m: 5.3, z: 0.52, wide: 0.92, high: 1.95, arch: 0.16, deep: 0.28 }
    const side: Opening = { m: 6.45, z: 1.35, wide: 0.42, high: 1, arch: 0.21 }
    const s = wall(t, tan, main.walls[0], [8.4, main.walls[0][1]], foot, main.crest(0), [...one, ...two, single(5.24), single(6.42), ...low, door, side])
    for (const [m, holes] of [[1.33, one], [3.73, two]] as [number, Opening[]][]) {
      holes.forEach((o, i) => glazed(s, o, { frame: trim, leaves: 2, rows: 4, blind: i ? 0 : 0.35 }))
      molded(s, { m, z: 4.45, wide: 1.44, high: 1.08, arch: 0.72 }, trim, 0.05, 0.04)
      // The little column between the two, and the rosette over it.
      const [x, y] = s.at(m, 0, 0.02).slice(0, 2)
      t.rod(trim, [x, y, 4.5], [x, y, 5.36], 0.05, 0.045, 6)
      s.block(trim, m - 0.1, m + 0.1, 5.34, 5.47, 0.09)
      plate(s, trim, m, 5.95, 0.2, 0.2, 0.05, 10)
      sill(s, m - 0.86, m + 0.86, 4.45, trim, 0.13, 0.13)
    }
    for (const m of [5.24, 6.42]) {
      glazed(s, single(m), { frame: trim, leaves: 1, cols: 2, rows: 3 })
      sill(s, m - 0.34, m + 0.34, 4.98, trim, 0.11, 0.12)
    }
    low.forEach((o) => glazed(s, o, { frame: trim, leaves: 2, rows: 3, slats: panes.slats }))
    molded(s, { m: 2.07, z: 1.05, wide: 2.18, high: 1.62, arch: 0.26 }, trim, 0.05, 0.045)
    sill(s, 0.86, 3.28, 1.05, trim, 0.13, 0.14)
    // The plank door in its frame, under a round molding on two thin columns, with a carved boss between.
    glazed(s, door, { frame: '#5b3d2b', leaves: 1, rows: 0, panel: 0.62, border: 0.1 })
    s.pane('#6b4a35', 4.93, 5.67, 0.6, 1.95, -0.255)
    for (const m of [5.12, 5.3, 5.48]) s.pane(shaded('#6b4a35', -0.3), m - 0.008, m + 0.008, 0.6, 1.95, -0.247)
    molded(s, { ...door }, trim, 0.13, 0.05)
    molded(s, { m: 5.3, z: 0.52, wide: 1.36, high: 1.95, arch: 1, point: true }, trim, 0.12, 0.09, false)
    for (const m of [4.56, 6.04]) {
      s.block(trim, m - 0.05, m + 0.05, 0.52, 2.4, 0.1)
      s.block(trim, m - 0.1, m + 0.1, 2.38, 2.52, 0.14)
    }
    shield(s, trim, 5.3, 2.98, 0.26, 0.42)
    glazed(s, side, { frame: trim, leaves: 1, cols: 2, rows: 4 })
  }
  // The side toward the drive: narrow arched windows to both sides of the chimney breast, a pair near the back.
  {
    const up: Opening[] = [2.05, 5.9, 9.3, 9.95].map((m) => ({ m: 12.35 - m, z: 4.6, wide: 0.45, high: 1.1, arch: 0.22 }))
    const low: Opening[] = [{ m: 12.35 - 2.05, z: 0.95, wide: 0.55, high: 1.7, arch: 0.27 }, { m: 12.35 - 6.2, z: 0.1, wide: 1, high: 2.1, arch: 0.4, deep: 0.3 }, ...[9.3, 9.95].map((m): Opening => ({ m: 12.35 - m, z: 1.15, wide: 0.45, high: 0.95, arch: 0.22 }))]
    const s = wall(t, tan, rear.walls[3], main.walls[0], foot, main.crest(3), [...up, ...low])
    for (const o of [...up, low[0], low[2], low[3]]) {
      glazed(s, o, { frame: trim, leaves: 1, cols: 2, rows: 4 })
      sill(s, o.m - 0.32, o.m + 0.32, o.z, trim, 0.1, 0.11)
    }
    glazed(s, low[1], { frame: '#5b3d2b', leaves: 1, rows: 3, panel: 0.4 })
  }
  // The back, over the terrace, and the side toward the other street: ordinary windows, estimated but for the arched one beside the stair.
  {
    const s = wall(t, tan, rear.walls[2], rear.walls[3], foot, rear.crest(2), [...ordinary([1.6, 9], 4.45), { m: 4.6, z: 3.24, wide: 1.5, high: 2.1 }, ...ordinary([9], 1)])
    for (const m of [1.6, 9]) glazed(s, ordinary([m], 4.45)[0], { frame: trim, rows: 3 })
    glazed(s, ordinary([9], 1)[0], { frame: trim, rows: 3 })
    glazed(s, { m: 4.6, z: 3.24, wide: 1.5, high: 2.1 }, { frame: trim, rows: 4, panel: 0.25 })
  }
  {
    const holes: Opening[] = [{ m: 1.15, z: 4.35, wide: 0.78, high: 1.05, arch: 0.36 }, { m: 3.9, z: 4.2, wide: 0.95, high: 1.4 }, { m: 1.2, z: 0.4, wide: 1.1, high: 1.7, arch: 0.55, deep: 0.3 }, { m: 3.9, z: 0.4, wide: 1.6, high: 2 }]
    const s = wall(t, tan, back.walls[1], rear.walls[2], foot, back.crest(1), holes)
    for (const o of holes) glazed(s, o, { frame: trim, rows: 4, panel: o.z < 1 ? 0.2 : 0 })
    for (const o of holes.slice(0, 2)) sill(s, o.m - o.wide / 2 - 0.12, o.m + o.wide / 2 + 0.12, o.z, trim, 0.14, 0.14)
    wall(t, tan, [10.15, back.walls[0][1]], back.walls[1], foot, back.crest(0))
    // Black awnings with a scalloped edge along the ground floor.
    awning(s, 0.2, 3.1, 2.35, 3, 1.1, ['#26282a', '#26282a'], 0.2)
    awning(s, 3.2, 5.9, 2.35, 3, 1.1, ['#26282a', '#26282a'], 0.2)
  }
  // The recess between the tower and that wing: a door on a landing upstairs under a black awning, reached from the stair.
  {
    const door: Opening = { m: 1.35, z: 3.55, wide: 0.9, high: 2.05, deep: 0.2 },
      arch: Opening = { m: 1.4, z: 0.3, wide: 1, high: 1.4, arch: 0.5, deep: 0.3 }
    const s = wall(t, tan, [10.15, 3.2], [10.15, 6.1], foot, 6.6, [door, arch])
    glazed(s, door, { frame: trim, leaves: 1, rows: 3, panel: 0.4 })
    glazed(s, arch, { frame: '#5b3d2b', leaves: 1, rows: 3, panel: 0.4 })
    awning(s, 0.2, 2.7, 5.55, 6.35, 1.35, ['#26282a', '#26282a'], 0.2)
    t.box(tan, 10.95, 4.7, 3.3, 1.6, 2.9, 0.22)
    // A wall falls from the tower beside the landing, with a white cap.
    const w = new Side(t, [11.75, 3.2], [11.75, 5.9])
    t.quad(tan, w.at(0, 2.6), w.at(1.25, 3.3), w.at(1.25, 4), w.at(0, 5))
    beam(t, trim, [11.75, 3.2, 5], [11.75, 4.45, 4], 0.24, -0.02, 0.1)
    beam(t, trim, [11.75, 4.45, 4], [11.75, 4.75, 4], 0.24, -0.02, 0.1)
    // The spiral stair of white iron.
    const [x, y, r] = [12.15, 5.35, 0.85]
    t.rod(trim, [x, y, foot], [x, y, 4.5], 0.05, 0.05, 6)
    const n = 17
    for (let k = 0; k < n; k++) {
      const [a, c] = [k, k + 1].map((i) => 0.6 + (i * Math.PI * 1.75) / n),
        z = 0.2 + (3.3 * (k + 1)) / n
      const on = (w: number, r: number): XY => [x + r * Math.cos(w), y + r * Math.sin(w)]
      t.quad(trim, [...on(a, 0.05), z], [...on(a, r), z], [...on(c, r), z], [...on(c, 0.05), z])
      t.quad(shaded(trim, -0.15), [...on(a, 0.05), z - 0.05], [...on(a, r), z - 0.05], [...on(a, r), z], [...on(a, 0.05), z])
      t.rod(trim, [...on(a, r), z], [...on(a, r), z + 0.95], 0.013, 0.013, 3)
      t.rod(iron, [...on(a, r), z + 0.95], [...on(c, r), z + 0.95 + 3.3 / n], 0.022, 0.022, 4)
    }
  }
  // ---- The chimney: a breast up the side wall, a slim stack over the tiles with an arched slot in each face, a tiled cap.
  {
    const ring = rect(0.42, 3.85, 1.55, 5.05)
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % 4],
        s = wall(t, tan, a, c, i === 1 ? 7 : foot, i % 2 ? 9.42 : [[0, 9.42], [long(a, c) / 2, 9.95], [long(a, c), 9.42]], [{ m: long(a, c) / 2, z: 8.75, wide: 0.24, high: 0.32, arch: 0.12, deep: 0.3 }])
      fill(s, { m: s.long / 2, z: 8.75, wide: 0.24, high: 0.32, arch: 0.12, deep: 0.3 }, '#3a352f', -0.3)
    })
    for (const [p, q] of [[1, 2], [3, 0]]) {
      const [a, c] = [grown(ring, 0.1)[p], grown(ring, 0.1)[q]],
        mid = (y: number): V => [0.985, y, 10]
      slope(t, tile, [[...a, 9.36], [...c, 9.36], mid(c[1]), mid(a[1])])
      tileEnds(t, tile, [...a, 9.36], [...c, 9.36], 0.9)
    }
    ridge(t, tile, [0.985, 3.78, 10.02], [0.985, 5.12, 10.02], 0.1)
  }

  // ---- The porch: a tiled hip on one thick white column and a bracket of the tower.
  const p = h.part('porch', seen)
  {
    const r = roof(p, tile, rect(4.5, -2.1, 8.3, 0.8), [[3.08, 0.58], 0, 0, [3.1, 0.55]], { over: [0.3, 0, 0, 0.3], eaves: { under: trim, edge: trim, deep: 0.13 }, hid: [1, 2] })
    beam(p, trim, [4.85, -1.7, 2.72], [8.1, -1.7, 2.72], 0.26, 0, 0.3, true)
    beam(p, trim, [4.85, -1.7, 2.72], [4.85, 0.8, 2.72], 0.26, 0, 0.3, true)
    level(p, shaded(trim, -0.12), r.walls, 2.97)
    const s = new Side(p, [4.5, -1.83], [8.02, -1.83])
    for (let k = 0; k < 6; k++) s.block(trim, 0.45 + k * 0.56, 0.56 + k * 0.56, 2.86, 2.97, 0.2)
    column(p, trim, 5.05, -1.7, 0.5, 2.74, 0.19, { n: 12, cap: 2.3 })
    // The scrolls of its cap.
    for (const k of [-0.24, 0.24]) p.rod(trim, [5.05 + k, -1.92, 2.52], [5.05 + k, -1.48, 2.52], 0.085, 0.085, 8)
    bracket(new Side(p, [8.02, -0.2], [8.02, -2]), trim, 1.5, 0.3, 2.74, 0.5, 0.62)
    bracket(new Side(p, [5.6, 0.78], [4.4, 0.78]), trim, 0.75, 0.3, 2.74, -0.5, 0.62)
    lantern(p, iron, 6.05, -0.75, 2.3, 0.42)
    // The raised floor, the steps down to the drive, and the iron rail with its diamonds.
    p.box('#bba98d', 6.42, -0.55, foot, 3.2, 2.7, 0.5 - foot)
    const f = new Side(p, [4.82, 0.75], [4.82, -1.75])
    steps(f, 0.35, 1.9, 0.5, 3, '#bba98d', 0.32)
    ironRail(p, iron, [[5.25, -1.82, 0.5], [8, -1.82, 0.5]], 0.85, 0.17, 'diamonds')
    for (const y of [0.35, -1.2]) ironRail(p, iron, [[4.75, y, 0.5], [3.9, y, 0.05]], 0.85, 0.17)
  }

  // ---- The tower, from its spreading foot to the open lookout under its own roof.
  const w = h.part('tower', seen)
  const ring = rect(8.02, -1.45, 12.6, 3.4)
  const sides4 = ring.map((a, i): [XY, XY] => [a, ring[(i + 1) % 4]])
  hoop(w, tan, grown(ring, 0.26), foot, grown(ring, 0.17), 0.7)
  hoop(w, tan, grown(ring, 0.17), 0.7, ring, 1.62)
  const [sillAt, spring, ledgeAt] = [1.78, 3.72, 8.15]
  /** The head of a lancet: a round light in a white ring, dark glass round it up to the point, and a white bar under it. */
  const eye = (s: Side, o: Opening, out: number) => {
    fill(s, { m: o.m, z: 3.42, wide: o.wide - 0.1, high: 0.08, arch: 0.58, point: true }, '#38434a', out)
    s.pane(trim, o.m - o.wide / 2, o.m + o.wide / 2, 3.36, 3.44, out + 0.01)
    plate(s, trim, o.m, 3.66, 0.46, 0.46, out + 0.01, 14)
    plate(s, '#232c31', o.m, 3.66, 0.36, 0.36, out + 0.02, 14)
  }
  {
    // Toward the street: three lancets with a round light in each head, under one tall pointed arch.
    const lights = [-0.8, 0, 0.8].map((k): Opening => ({ m: 2.29 + k, z: sillAt, wide: 0.58, high: 1.72, arch: 0.66, point: true, deep: 0.18 }))
    const s = wall(w, tan, ...sides4[0], 1.62, ledgeAt, lights)
    for (const o of lights) {
      glazed(s, o, { frame: trim, leaves: 1, cols: 2, rows: 4, border: 0.06, slats: panes.slats, transom: 3.42 })
      eye(s, o, -0.125)
    }
    for (const k of [-0.4, 0.4]) {
      s.block(trim, 2.29 + k - 0.075, 2.29 + k + 0.075, sillAt, 3.42, 0.05)
      s.block(trim, 2.29 + k - 0.12, 2.29 + k + 0.12, 3.38, 3.54, 0.09)
    }
    sill(s, 0.92, 3.66, sillAt, trim, 0.16, 0.16)
    // Measured on the photograph that looks at it nearly square: 2.7 m from foot to foot, its point 2.3 m over them, and
    // the band almost twice as broad at the point as at the feet, which is what draws the point out.
    const line = (half: number, rise: number) => Array.from({ length: 25 }, (_, k): XY => {
      const m = 2.29 - half * Math.cos((Math.PI * k) / 24)
      return [m, headAt({ m: 2.29, z: 3.55, wide: 2 * half, high: 0.05, arch: rise, point: true }, m)]
    })
    const [inner, outer] = [line(1.15, 1.86), line(1.37, 2.28)]
    for (let k = 0; k < 24; k++) {
      w.quad(trim, s.at(...inner[k], 0.14), s.at(...inner[k + 1], 0.14), s.at(...outer[k + 1], 0.14), s.at(...outer[k], 0.14))
      w.quad(shaded(trim, -0.12), s.at(...outer[k]), s.at(...outer[k + 1]), s.at(...outer[k + 1], 0.14), s.at(...outer[k], 0.14))
      w.quad(shaded(trim, -0.3), s.at(...inner[k]), s.at(...inner[k + 1]), s.at(...inner[k + 1], 0.14), s.at(...inner[k], 0.14))
    }
    for (const k of [-1.28, 1.28]) {
      s.block(trim, 2.29 + k - 0.14, 2.29 + k + 0.14, 3.42, 3.56, 0.17)
      s.block(trim, 2.29 + k - 0.09, 2.29 + k + 0.09, 3.28, 3.42, 0.12)
    }
    for (const [l, r] of [[-0.04, 0.88], [3.7, s.long + 0.04]]) s.block(trim, l, r, spring - 0.05, spring + 0.06, 0.07)
    // A square medallion, the carved white figure over the arch, and a shield.
    s.block(trim, 0.42, 0.82, 5.5, 5.9, 0.05)
    plate(s, shaded(trim, -0.1), 0.62, 5.7, 0.3, 0.3, 0.07, 10)
    shield(s, trim, 0.62, 5.7, 0.16, 0.2)
    relief(s, trim, 2.29, 6.75, 0.62, 0.95)
    shield(s, trim, 3.72, 7.2, 0.26, 0.42)
  }
  {
    // Toward the side street: a shallow bay with two lancets, its white sloped top on a row of small arches.
    const s = wall(w, tan, ...sides4[1], 1.62, ledgeAt, [{ m: 1.27, z: 6.3, wide: 0.4, high: 0.88 }, { m: 3.75, z: 6.3, wide: 0.4, high: 0.88 }])
    for (const m of [1.27, 3.75]) {
      glazed(s, { m, z: 6.3, wide: 0.4, high: 0.88 }, { frame: trim, leaves: 1, rows: 1, border: 0.04 })
      sill(s, m - 0.3, m + 0.3, 6.3, trim, 0.1, 0.12)
      cage(s, m, 6.24, 0.52, 1.02)
    }
    shield(s, trim, 2.33, 7.28, 0.27, 0.4)
    shield(s, trim, 2.72, 7.26, 0.27, 0.42)
    const [a, c, d, e] = [s.at(1.05, 0, 0), s.at(1.05, 0, 0.2), s.at(3.95, 0, 0.2), s.at(3.95, 0, 0)].map((v): XY => [v[0], v[1]])
    const lights = [-0.5, 0.5].map((k): Opening => ({ m: 1.45 + k, z: sillAt, wide: 0.62, high: 1.72, arch: 0.66, point: true, deep: 0.16 }))
    const f = wall(w, tan, c, d, foot, 5.15, lights)
    wall(w, tan, a, c, foot, 5.15)
    wall(w, tan, d, e, foot, 5.15)
    for (const o of lights) {
      glazed(f, o, { frame: trim, leaves: 1, cols: 2, rows: 4, border: 0.06, slats: panes.slats, transom: 3.42 })
      eye(f, o, -0.105)
    }
    f.block(trim, 1.37, 1.53, sillAt, 3.42, 0.05)
    for (const [l, r] of [[0, 0.62], [1.29, 1.61], [2.28, 2.9]]) f.block(trim, l, r, 3.42, 3.6, 0.07)
    sill(f, 0.5, 2.4, sillAt, trim, 0.14, 0.14)
    plate(f, trim, 1.45, 4.12, 0.2, 0.2, 0.05, 10)
    corbels(f, trim, -0.02, 2.92, 4.72, 5.1, 7)
    f.block(trim, -0.04, 2.94, 5.1, 5.34, 0.2, -0.22)
    w.quad(trim, f.at(-0.04, 5.34, 0.2), f.at(2.94, 5.34, 0.2), f.at(2.8, 5.72, -0.18), f.at(0.1, 5.72, -0.18))
    for (const [m, k] of [[-0.04, 0.1], [2.94, 2.8]]) w.quad(trim, f.at(m, 5.34, 0.2), f.at(m, 5.34, -0.2), f.at(k, 5.72, -0.18))
    for (const [l, r] of [[-0.04, 1.05], [3.95, s.long + 0.04]]) s.block(trim, l, r, spring - 0.05, spring + 0.06, 0.07)
  }
  {
    wall(w, tan, ...sides4[2], 1.62, ledgeAt)
    const s = wall(w, tan, ...sides4[3], 1.62, ledgeAt, [{ m: 3.25, z: 5.35, wide: 0.42, high: 0.95 }])
    glazed(s, { m: 3.25, z: 5.35, wide: 0.42, high: 0.95 }, { frame: trim, leaves: 1, rows: 1, border: 0.04 })
    cage(s, 3.25, 5.28, 0.54, 1.1)
    s.block(trim, 2.3, s.long + 0.04, spring - 0.05, spring + 0.06, 0.07)
  }
  // The ledge all round on its row of small hanging arches.
  for (const [a, c] of sides4) corbels(new Side(w, a, c), trim, -0.02, long(a, c) + 0.02, 7.72, 8.15, Math.round(long(a, c) / 0.4))
  const [lip, floor] = [grown(ring, 0.17), 8.44]
  hoop(w, trim, lip, ledgeAt, lip, floor)
  hoop(w, shaded(trim, -0.2), ring, ledgeAt, lip, ledgeAt)
  level(w, trim, lip, floor)
  // The lookout: three round arches on each side, on pairs of white columns, open through and through.
  const l = h.part('lookout', seen)
  const thick = 0.36,
    inner = grown(ring, -thick)
  const cap = roof(l, tile, rect(7.3, -2.17, 13.35, 4.12), [[10.9, 0.545], [10.9, 0.545], [10.9, 0.545], [10.9, 0.545]], { over: 0.72, eaves: { under: trim, edge: trim, deep: 0.22, brackets: [0.5, 0.17, 0.32, trim] } })
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % 4],
      [p, q] = [inner[(i + 1) % 4], inner[i]],
      row = (all: number, turn: boolean): Opening[] => [
        { m: all / 2, z: floor, wide: 3.24, high: 1.3, deep: thick },
        ...[-1.18, 0, 1.18].map((k): Opening => ({ m: all / 2 + (turn ? -k : k), z: 9.74, wide: 0.88, high: 0.001, arch: 0.46, deep: thick })),
      ]
    const s = wall(l, tan, a, c, floor - 0.02, cap.crest(i), row(long(a, c), false), true)
    wall(l, shaded(tan, -0.1), p, q, floor, 10.72, row(long(p, q), true), true)
    const [, ...heads] = row(long(a, c), false)
    for (const o of heads) sides(s, { ...o, high: 0.001 }, tan, false)
    for (const m of [s.long / 2 - 1.62, s.long / 2 + 1.62]) l.quad(shaded(tan, reveal), s.at(m, floor), s.at(m, 9.74), s.at(m, 9.74, -thick), s.at(m, floor, -thick))
    for (const k of [-0.59, 0.59]) {
      const m = s.long / 2 + k
      l.quad(shaded(tan, reveal), s.at(m - 0.15, 9.74), s.at(m + 0.15, 9.74), s.at(m + 0.15, 9.74, -thick), s.at(m - 0.15, 9.74, -thick))
      for (const e of [-0.105, 0.105]) {
        const [x, y] = s.at(m + e, 0, -thick / 2)
        column(l, trim, x, y, floor, 9.734, 0.062, { n: 7, cap: 3.2 })
      }
    }
  })
  level(l, '#8d8475', inner, floor + 0.02)
  level(l, '#5a4636', inner, 10.7)

  // ---- The terrace behind, the garage block and the wall along the side street.
  const g = h.part('terrace and garage')
  {
    const s = flatRoofed(g, tan, rect(2.7, 12.4, 7.8, 21.97), 3.23, 4.14, '#d7cdb9', trim, { 1: ordinary([3, 6.5], 0.9, 1, 1.4) }, [0])
    for (const m of [3, 6.5]) glazed(s[1], ordinary([m], 0.9, 1, 1.4)[0], { frame: trim, rows: 3 })
    // What the aerial shows on the terrace: a slatted roof beside the house and plants in boxes along both edges.
    for (const [x, y] of [[3.3, 13], [5.4, 13], [3.3, 14.6], [5.4, 14.6]]) g.rod('#8f8d86', [x, y, 3.2], [x, y, 5.3], 0.04, 0.04, 4)
    for (let k = 0; k < 9; k++) g.box('#c9cac6', 4.35, 12.95 + k * 0.21, 5.3, 2.4, 0.13, 0.05)
    for (const [x, y, wide, deep, tall] of [[7.2, 18.3, 0.5, 3.6, 0.75], [3.3, 17.6, 0.5, 2.6, 0.6], [5.2, 20.6, 3, 0.5, 0.7]]) {
      g.box(shaded(tan, -0.12), x, y, 3.2, wide, deep, 0.4)
      g.box('#6d7a4b', x, y, 3.6, wide * 0.9, deep * 0.94, tall)
    }
    const r = roof(g, tile, rect(-1.45, 21.5, 5.57, 27.2), [[6.29, 0.535], [6.3, 0.52], [6.25, 0.54], [6.35, 0.47]], { flat: 7.29, deck: h.deck, curb: trim, over: 0.45, eaves: { under: trim, edge: trim, deep: 0.14 } })
    // Two dark doors to the drive under a strip of tiles, and arched windows over them (2007).
    const up: Opening[] = [1.05, 1.75].map((m) => ({ m, z: 4.3, wide: 0.55, high: 0.95, arch: 0.27 })),
      doors: Opening = { m: 1.75, z: 0.05, wide: 2.5, high: 2.2, deep: 0.25 }
    const front = wall(g, tan, r.walls[0], r.walls[1], foot, r.crest(0), [...up, doors])
    up.forEach((o) => glazed(front, o, { frame: trim, leaves: 1, cols: 2, rows: 4 }))
    fill(front, doors, '#5b3d2b', -0.25)
    for (const m of [0.95, 1.35, 1.75, 2.15, 2.55]) front.pane('#3f2a1e', m - 0.015, m + 0.015, 0.05, 2.25, -0.24)
    molded(front, doors, trim, 0.12, 0.05)
    canopy(front, tile, trim, -0.1, 4.2, 3.12, 3.6, 0.95)
    for (const i of [1, 2, 3]) {
      const w = wall(g, tan, r.walls[i], r.walls[(i + 1) % 4], foot, r.crest(i), ordinary(i === 2 ? [1.8, 4.4] : [2.4], 4.15, 0.9, 1.25))
      for (const m of i === 2 ? [1.8, 4.4] : [2.4]) {
        glazed(w, ordinary([m], 4.15, 0.9, 1.25)[0], { frame: trim, rows: 3 })
        sill(w, m - 0.58, m + 0.58, 4.15, trim)
      }
    }
  }
  // ---- The garden wall: out from the tower's back corner and then along the sidewalk, higher than a person under a white
  // cap, with a gate of dark boards between two posts with urns. The lidar of 2025 still has its line.
  const y = h.part('garden wall', seen)
  {
    const [out, tall] = [16.55, 2.15]
    const run = (a: XY, c: XY) => {
      beam(y, tan, [...a, 0], [...c, 0], 0.22, foot, tall + 0.006)
      beam(y, trim, [...a, 0], [...c, 0], 0.32, tall, tall + 0.09, true)
    }
    run([12.5, 3.25], [out + 0.11, 3.25])
    run([out, 3.25], [out, 13.85])
    run([out, 15.35], [out, 24.5])
    for (const k of [13.95, 15.25]) {
      y.box(tan, out, k, foot, 0.36, 0.36, 2.35 - foot)
      y.box(trim, out, k, 2.35, 0.5, 0.5, 0.1)
      urn(y, trim, out, k, 2.45, 0.42)
    }
    const s = new Side(y, [out, 14.12], [out, 15.08])
    s.block('#5b3d2b', 0, s.long, 0.05, 2, 0.03, -0.03)
    for (let k = 1; k < 5; k++) s.pane('#3f2a1e', (s.long * k) / 5 - 0.012, (s.long * k) / 5 + 0.012, 0.05, 2, 0.035)
  }
  h.machines(() => 8.25)
  h.light([1.12, 1.1, 1.09])
}
/** A row of small arches hanging under a ledge: a white band with round notches cut into its foot. */
function corbels(s: Side, color: string, l: number, r: number, low: number, high: number, n: number) {
  const each = (r - l) / n,
    out = 0.13
  const f = new Side(s.t, s.at(l, 0, out).slice(0, 2) as XY, s.at(r, 0, out).slice(0, 2) as XY)
  const notch = Array.from({ length: n }, (_, i): Opening => ({ m: each * (i + 0.5), z: low - 0.001, wide: each * 0.68, high: (high - low) * 0.42, arch: each * 0.34, deep: out }))
  wall(s.t, color, [f.at(0, 0)[0], f.at(0, 0)[1]], [f.at(f.long, 0)[0], f.at(f.long, 0)[1]], low, high, notch, true)
  for (const o of notch) sides(f, o, color, false, shaded(color, -0.22))
}
/** The carved figure of white stone over an arch: a scrolled frame round an oval, and what hangs from it. */
function relief(s: Side, color: string, m: number, z: number, wide: number, tall: number) {
  plate(s, color, m, z + tall * 0.1, wide * 0.72, tall * 0.62, 0.11, 12)
  plate(s, shaded(color, -0.12), m, z + tall * 0.12, wide * 0.42, tall * 0.4, 0.125, 10)
  plate(s, color, m, z + tall * 0.14, wide * 0.24, tall * 0.24, 0.17, 8)
  s.block(color, m - wide * 0.34, m + wide * 0.34, z + tall * 0.38, z + tall * 0.5, 0.13)
  for (const k of [-1, 1]) {
    plate(s, color, m + k * wide * 0.4, z + tall * 0.32, wide * 0.24, tall * 0.18, 0.15, 8)
    plate(s, color, m + k * wide * 0.42, z + tall * 0.04, wide * 0.18, tall * 0.26, 0.1, 8)
    plate(s, color, m + k * wide * 0.28, z - tall * 0.2, wide * 0.26, tall * 0.2, 0.12, 8)
  }
  s.block(color, m - wide * 0.1, m + wide * 0.1, z - tall * 0.46, z - tall * 0.12, 0.09)
  plate(s, color, m, z - tall * 0.46, wide * 0.26, tall * 0.1, 0.11, 8)
}
/** The iron grille of a small window, bars standing past its cross bars on every side. */
function cage(s: Side, m: number, z: number, wide: number, high: number) {
  for (let i = 0; i < 4; i++) s.block(iron, m - wide / 2 + (wide * i) / 3 - 0.012, m - wide / 2 + (wide * i) / 3 + 0.012, z - 0.12, z + high + 0.12, 0.2, 0.18)
  for (let i = 0; i < 4; i++) s.block(iron, m - wide / 2 - 0.1, m + wide / 2 + 0.1, z + (high * (i + 0.5)) / 4 - 0.012, z + (high * (i + 0.5)) / 4 + 0.012, 0.18, 0)
}
/** A cloth awning over a door or a window: stripes down its slope, a hanging edge, and its two cheeks. */
function awning(s: Side, l: number, r: number, low: number, high: number, out: number, [pale, dark]: [string, string], skirt = 0.18, stripes = 1) {
  const n = stripes * 2 + 1,
    each = (r - l) / n
  for (let i = 0; i < n; i++) {
    const [p, q, c] = [l + each * i, l + each * (i + 1), i % 2 ? pale : dark]
    s.t.quad(c, s.at(p, low, out), s.at(q, low, out), s.at(q, high, 0.01), s.at(p, high, 0.01))
    s.pane(shaded(c, -0.07), p, q, low - skirt, low, out)
  }
  for (const m of [l, r]) {
    s.t.quad(dark, s.at(m, low, 0), s.at(m, low, out), s.at(m, high, 0.01))
    s.t.quad(shaded(dark, -0.07), s.at(m, low - skirt, 0), s.at(m, low - skirt, out), s.at(m, low, out), s.at(m, low, 0))
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The pink house, 1925 (city-152313).
//
// One photograph of January 2007 shows its street front: a single wall that steps down from the gable in two shoulders
// capped with tiles and then sweeps to a flat parapet. x runs from the left corner of the gable's eaves, y back from the street.
export const pinkHouse = 'city-152313'
function drawPinkHouse(model: Model, id: number, tint: Tint, b: SceneBuilding) {
  const seen = pictured('photo:ast-9417', '2007-01-15', 'The street front with its awnings, the slatted balcony, the green door and the hood over the upper window as the photograph of 2007 shows them. The aerial of 2023 does not tell whether the awnings still hang: the palms and the shade lie over them.')
  // Tan and brown tiles laid at random, as the photograph and the aerial have them.
  const h = new House(model, id, b, tint, { at: [-93.92, -1195.63], facing: 258.5 }, measured('Eaves, ridges, decks and parapets by the lidar.'), { blend: [[1, 1, 1], [1.08, 1.04, 0.98], [0.82, 0.76, 0.74], [1.12, 1.1, 1.06], [0.94, 0.84, 0.76], [1.04, 0.92, 0.8], [0.72, 0.66, 0.66]], finish: { '#3c6352': 'wood' } })
  const { wall: pink, trim: green, tile } = h
  const step = '#3c6352',
    stripes: [string, string] = ['#f0f0ea', '#4f5a56']
  const eaves: Eaves = { under: shaded(pink, -0.06), edge: green, deep: 0.13 }
  const t = h.part('house')
  roof(t, tile, rect(0, 0.02, 5.15, 8), [0, [6.6, 0.434], 0, [6.51, 0.43]], { over: [0.1, 0.4, 0, 0.3], eaves, hid: [2] })
  const cross = roof(t, tile, rect(0.15, 5.5, 8.72, 10.85), [[6.56, 0.472], 0, [6.32, 0.455], 0], { over: [0.4, 0.35, 0.4, 0.3], eaves })
  // ---- The street front, in one wall from corner to corner.
  const f = h.part('street front', seen)
  const [left, right, face, thick] = [0.3, 10.2, 0.12, 0.26]
  {
    const at = (u: number) => u - left
    const sweep = Array.from({ length: 9 }, (_, i): XY => {
      const a = (i / 8) * (Math.PI / 2)
      return [at(5.31) + 1.75 * (1 - Math.cos(a)), 4.62 + 0.86 * (1 - Math.sin(a))]
    })
    const crest: XY[] = [[0, 6.56], [at(2.68), 7.6], [at(4.62), 6.76], [at(4.625), 6.36], [at(5.3), 5.86], ...sweep, [right - left, 4.62]]
    const door: Opening = { m: at(2.22), z: 0.72, wide: 1, high: 2.12, deep: 0.22 },
      balcony: Opening = { m: at(2.25), z: 4.05, wide: 1.5, high: 2.25, deep: 0.25 },
      slot: Opening = { m: at(4.86), z: 4.7, wide: 0.29, high: 0.92, deep: 0.24 }
    const low: Opening[] = [4.52, 5.72, 7.95, 9.15].map((u) => ({ m: at(u), z: 1.5, wide: 0.95, high: 1.3, deep: 0.18 }))
    const s = wall(f, pink, [left, face], [right, face], foot, crest, [door, balcony, slot, ...low])
    fill(s, slot, shaded(pink, -0.24), -0.24)
    // Its back where it stands free over the flat roof, and what lies on its top: tiles on the slopes, stucco on the rest.
    wall(f, pink, [right, face + thick], [5.05, face + thick], 3.9, [...crest].reverse().map(([m, z]): XY => [right - left - m, z]).filter(([m]) => m <= right - 5.05), [], true)
    for (let i = 0; i + 1 < crest.length; i++) f.quad(pink, s.at(...crest[i]), s.at(...crest[i + 1]), s.at(...crest[i + 1], -thick), s.at(...crest[i], -thick))
    for (const [a, c] of [[[at(4.62), 6.78], [at(2.68), 7.64]], [[0, 6.6], [at(2.68), 7.64]], [[at(5.38), 5.84], [at(4.62), 6.4]]] as [XY, XY][]) for (const back of [-0.03, -0.2]) ridge(f, tile, s.at(a[0], a[1], back), s.at(c[0], c[1], back), 0.13)
    f.box(green, 4.72, 0.28, 6.72, 0.2, 0.34, 0.1)
    // The dark green door: louvers under a glazed head, on green steps between two planters.
    fill(s, door, green, -0.2)
    s.pane(panes.low, door.m - 0.36, door.m + 0.36, 1.95, 2.72, -0.19)
    for (let i = 0; i < 9; i++) s.pane(shaded(green, i % 2 ? 0.14 : -0.2), door.m - 0.36, door.m + 0.36, 0.84 + i * 0.115, 0.9 + i * 0.115, -0.19)
    steps(s, door.m - 0.85, door.m + 0.85, 0.7, 3, step, 0.75, 0.36)
    for (const k of [-1, 1]) {
      const [x, y] = s.at(door.m + k * 1.75, 0, 1.05)
      f.slab(step, rect(x - 0.32, y - 0.32, x + 0.32, y + 0.32), foot, 0.62)
      f.box('#6f7d46', x, y, 0.62, 0.55, 0.55, 0.5)
      f.box('#b8433c', x, y - 0.05, 1.08, 0.36, 0.36, 0.12)
    }
    // The balcony over it: a wide dark green box of upright slats before louvered doors, under a small tiled hood that the aerial shows too.
    glazed(s, balcony, { frame: green, leaves: 2, rows: 1, slats: shaded(green, 0.12) })
    const [l, r, out, floor] = [balcony.m - 0.87, balcony.m + 0.87, 0.75, 3.96]
    s.block(green, l, r, floor - 0.12, floor, out)
    f.quad(shaded(green, -0.2), s.at(l, floor - 0.12), s.at(r, floor - 0.12), s.at(r, floor - 0.12, out), s.at(l, floor - 0.12, out))
    s.block(green, l, r, floor + 0.86, floor + 0.93, out, out - 0.07)
    for (const m of [l, r]) s.block(green, m - 0.03, m + 0.03, floor + 0.86, floor + 0.93, out)
    const slat = (a: V, c: V) => {
      const d = shaded(green, 0.05),
        w = 0.035,
        u: XY = [((c[0] - a[0]) / (Math.hypot(c[0] - a[0], c[1] - a[1]) || 1)) * w, ((c[1] - a[1]) / (Math.hypot(c[0] - a[0], c[1] - a[1]) || 1)) * w]
      const n = Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.105)
      for (let i = 0; i <= n; i++) {
        const [x, y] = mix([a[0], a[1]], [c[0], c[1]], i / n)
        f.quad(d, [x - u[0], y - u[1], a[2]], [x + u[0], y + u[1], a[2]], [x + u[0], y + u[1], a[2] + 0.86], [x - u[0], y - u[1], a[2] + 0.86])
      }
    }
    slat(s.at(l, floor, out), s.at(r, floor, out))
    slat(s.at(l, floor, 0), s.at(l, floor, out))
    slat(s.at(r, floor, 0), s.at(r, floor, out))
    for (const m of [l + 0.06, r - 0.06]) for (const o of [out - 0.06]) f.rod(green, s.at(m, floor, o), s.at(m, 6.3, o), 0.035, 0.035, 4)
    canopy(s, tile, green, l - 0.05, r + 0.05, 6.32, 6.72, 0.95)
    // The two wide pairs of windows and the striped awnings over them and over the door.
    low.forEach((o) => glazed(s, o, { frame: green, leaves: 2, rows: 1 }))
    for (const u of [5.12, 8.55]) sill(s, at(u) - 1.15, at(u) + 1.15, 1.5, green, 0.09, 0.09)
    awning(s, at(1.24), at(3.18), 2.86, 3.56, 0.95, stripes, 0.16, 7)
    awning(s, at(3.9), at(6.36), 2.5, 3.25, 1, stripes, 0.16, 9)
    awning(s, at(7.35), at(9.8), 2.5, 3.25, 1, stripes, 0.16, 9)
    // Three clay pipes that let the roof drain, and the iron arm of the lamp beside the door.
    for (const u of [8.24, 8.45, 8.66]) {
      const [x, y, z] = s.at(at(u), 3.9)
      f.rod('#a8573f', [x, y + 0.02, z], [x, y - 0.12, z], 0.08, 0.08, 8)
      disc(s, '#4a2a22', at(u), 3.9, 0.055, 0.055, 0.125)
    }
    lantern(f, iron, ...(s.at(at(3.02), 2.15, 0.22) as [number, number, number]), 0.34)
  }
  // ---- The other walls. The window of the upper floor that looks over the flat roof is in the photograph; the rest is estimated.
  {
    const s = wall(t, pink, [4.75, cross.walls[0][1]], cross.walls[1], 3.9, cross.crest(0), [{ m: 1.75, z: 4.85, wide: 1.2, high: 0.95 }])
    glazed(s, { m: 1.75, z: 4.85, wide: 1.2, high: 0.95 }, { frame: green, leaves: 2, rows: 1 })
    awning(s, 1, 2.52, 5.78, 6.12, 0.55, [green, green], 0.08)
    const side = wall(t, pink, [4.75, 0.3], [4.75, 5.95], 3.9, 6.5, [{ m: 2.6, z: 4.7, wide: 0.9, high: 1.2 }])
    glazed(side, { m: 2.6, z: 4.7, wide: 0.9, high: 1.2 }, { frame: green, rows: 3 })
    const plain = (a: XY, c: XY, crest: Crest, holes: Opening[], low = foot) => {
      const w = wall(t, pink, a, c, low, crest, holes)
      for (const o of holes) {
        glazed(w, o, { frame: green, rows: 3 })
        sill(w, o.m - o.wide / 2 - 0.1, o.m + o.wide / 2 + 0.1, o.z, pink)
      }
    }
    plain([0.3, 5.9], [0.3, face], 6.46, [...ordinary([1.6, 4.2], 4.3), ...ordinary([1.6, 4.2], 1.3)])
    plain([0.47, 5.9], [0.3, 5.9], 6.46, [])
    plain(cross.walls[1], cross.walls[2], cross.crest(1), ordinary([1.5, 3.3], 4.55, 0.9, 1.2))
    plain(cross.walls[2], cross.walls[3], cross.crest(2), ordinary([2, 5.4], 4.75, 0.9, 1.1))
    plain(cross.walls[3], cross.walls[0], cross.crest(3), [...ordinary([2.2], 4.3), ...ordinary([2.2], 1.3)])
  }
  // ---- The flat parts: the wing at the corner, with a strip of tiles along its side parapet, and the rooms at the back.
  const [front, side, rear] = [[4.9, 0.2], [right, 5.85], [right - 0.02, 0.2]] as XY[]
  {
    const ring: XY[] = [front, rear, [right - 0.02, side[1]], [4.9, side[1]]]
    level(t, h.deck, ring, 4)
    const wide: Opening = { m: 2.9, z: 1.2, wide: 1.7, high: 1.45 }
    const s = wall(t, pink, [right, face], side, foot, 4.62, [wide])
    glazed(s, wide, { frame: green, leaves: 3, rows: 2 })
    parapet(t, [[right, face + thick], side, [8.35, side[1]]], 4, 4.62, pink, pink, 0.24, true)
    wall(t, pink, side, [8.3, side[1]], foot, 4.6)
    slope(t, tile, [s.at(0.1, 4.28, 0.42), s.at(s.long, 4.28, 0.42), s.at(s.long, 4.56, 0), s.at(0.1, 4.56, 0)])
    tileEnds(t, tile, s.at(0.1, 4.28, 0.42), s.at(s.long, 4.28, 0.42), 0.6)
    t.quad(shaded(pink, -0.2), s.at(0.1, 4.2), s.at(s.long, 4.2), s.at(s.long, 4.22, 0.4), s.at(0.1, 4.22, 0.4))
    const g = flatRoofed(t, pink, [[0.4, 10.3], [8.6, 10.3], [8.6, 13.3], [0.4, 13.3]], 4.08, 4.5, h.deck, pink, { 1: ordinary([1.5], 1.1), 3: ordinary([1.5], 1.1) })
    for (const k of [1, 3]) glazed(g[k], ordinary([1.5], 1.1)[0], { frame: green, rows: 3 })
    const doors: Opening = { m: 1.35, z: 0.15, wide: 1.5, high: 2.05 },
      e = flatRoofed(t, pink, [[2.75, 13.1], [6.75, 13.1], [6.75, 15.75], [2.75, 15.75]], 4.15, 4.42, h.deck, pink, { 1: [doors], 2: ordinary([1.2, 2.8], 1.1) }, [0])
    glazed(e[1], doors, { frame: green, rows: 3, panel: 0.2 })
    for (const m of [1.2, 2.8]) glazed(e[2], ordinary([m], 1.1)[0], { frame: green, rows: 3 })
    // A tiled porch roof on two posts at the garden door.
    slope(t, tile, [[8.7, 13.4, 2.75], [8.7, 15.6, 2.75], [6.75, 15.6, 3.35], [6.75, 13.4, 3.35]])
    tileEnds(t, tile, [8.7, 13.4, 2.75], [8.7, 15.6, 2.75], 0.3)
    beam(t, green, [8.55, 13.45, 2.6], [8.55, 15.55, 2.6], 0.12, 0, 0.12, true)
    for (const y of [13.5, 15.5]) t.box(green, 8.55, y, foot, 0.12, 0.12, 2.606 - foot)
  }
  // ---- The white cloth over the terrace at the back, on thin posts (aerial and lidar).
  const c = h.part('canopy', measured('A white flat cover 2.8 m high behind the house.'))
  {
    const ring: XY[] = [[2.9, 16.4], [5.85, 16.4], [5.6, 19.5], [2.95, 19.8]]
    c.slab('#e9e9e4', ring, 2.68, 2.8)
    level(c, '#c9c9c4', ring, 2.68)
    for (const [x, y] of grown(ring, -0.15)) c.rod('#b4b7b6', [x, y, foot], [x, y, 2.68], 0.035, 0.035, 4)
  }
  h.machines((at) => (at[0] > 4.9 && at[1] < 6 ? 4 : at[1] > 10.8 ? 4.1 : undefined))
  h.light([1.08, 1.1, 1.115], [1.06, 1.06, 1.08])
}

/** The openings of a wall lined in another tone than its own: painted wood to the face of the wall. */
const lined = (s: Side, holes: Opening[], color: string) => holes.forEach((o) => sides(s, o, color, true, shaded(color, -0.06)))
const greens = ['#4f6a39', '#577240', '#486233', '#5f7b47', '#425a2f', '#536e3d']
/** Ivy on a wall: leaves in small tilted patches of several greens, wherever `grows` says, and clear of the openings. */
function ivy(s: Side, grows: (m: number, z: number) => boolean, top: number, clear: Opening[], cell = 0.2) {
  const salt = Math.round(s.a[0] * 10),
    [n, k] = [Math.ceil(s.long / cell), Math.ceil(top / cell)]
  const node = (i: number, j: number): V => {
    const by = (q: number) => chance(i, j, salt + q) - 0.5
    // Past both ends of the wall, so that it closes round a corner.
    return s.at(i === 0 ? -0.12 : i === n ? s.long + 0.12 : Math.min(s.long, i * cell + by(1) * cell * 0.62), Math.max(-0.1, j * cell + by(2) * cell * 0.62), 0.08 + by(3) * 0.1)
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
    const [m, z] = [(i + 0.5) * cell, (j + 0.5) * cell]
    if (!grows(m, z) || clear.some((o) => Math.abs(m - o.m) < o.wide / 2 + cell * 0.42 && z > o.z - cell * 0.4 && z < headAt(o, m) + cell * 0.45)) continue
    const tone = greens[Math.floor(chance(i, j, salt + 7) * greens.length)]
    s.t.quad(tone, node(i, j), node(i + 1, j), node(i + 1, j + 1))
    s.t.quad(shaded(tone, chance(i, j, salt + 8) * 0.1 - 0.05), node(i, j), node(i + 1, j + 1), node(i, j + 1))
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The house under the ivy, 1925 (city-742454).
//
// One photograph of October 2007 shows its long front and the wing with the front door. x runs from the north corner of the
// eaves to the south, y back from the street.
export const ivyHouse = 'city-742454'
function drawIvyHouse(model: Model, id: number, tint: Tint, b: SceneBuilding) {
  const seen = pictured('photo:ast-9412', '2007-10-07', 'The long front, its balconies, doors and ivy and the wing of the front door as the photograph of 2007 shows them. The north third is far off in it and is drawn after the south one, whose twin it is. No later picture shows the walls: the ivy may have been cut since.')
  // The photograph shows orange clay with single yellow and dark brown tiles between. On the aerial of 2022/23 the same
  // slopes, the porch among them, are of one even tone, at a scale where the mottled roof of city-152313 shows every tile:
  // the roof was laid again since. The small roof over the entrance no picture from the air shows, so it keeps its old tiles.
  const h = new House(model, id, b, tint, { at: [-145.33, -259.44], facing: 277.5 }, measured('Eaves, hips, ridges and the flat middle of the south range by the lidar.'), { finish: { '#5a3626': 'wood', '#6d4431': 'wood' } })
  const { wall: sand, tile } = h
  const mottled: Tile = { ...tile, blend: [[1.06, 0.95, 0.88], [1.02, 0.94, 0.9], [1.12, 0.98, 0.88], [0.97, 0.88, 0.84], [1.05, 0.98, 0.94], [1.24, 1.28, 1.12], [0.64, 0.58, 0.62], [1.1, 0.96, 0.86]] }
  const [red, sash, white, brown, gutter] = ['#7d3f33', '#aaa68e', '#ebe7dc', '#5f4034', '#46413b']
  const eaves: Eaves = { under: '#5d4a3d', edge: gutter, deep: 0.15, brackets: [0.72, 0.1, 0.13, '#5d4a3d'] }
  const t = h.part('house')
  const north = roof(t, tile, rect(-0.1, 0.83, 7.06, 20.13), [[6.15, 0.372], [6.12, 0.383], [6.12, 0.37], [6.13, 0.383]], { over: [1.02, 1.46, 0.92, 0.52], eaves, gaps: { 3: [7.38, 11.78] } })
  // The lower eave of the middle ends in the two inside corners, where the end thirds step forward. Behind their walls its
  // slopes go on to the valleys.
  const ends: [number, number][] = [[3.5, 5.6], [16.22, 19]],
    middle = roof(t, tile, rect(ends[0][1], 0.93, ends[1][0], 9.92), [[5.76, 0.378], 0, [5.9, 0.35], 0], { over: [1.23, 0, 0.77, 0], eaves, hid: [1, 3] })
  for (const [l, r] of ends) roof(t, tile, rect(l, 2.2, r, 9.92), [[middle.at([10, 2.2]), 0.378], 0, [5.9, 0.35], 0], { over: 0, eaves, hid: [0, 1, 2, 3] })
  for (const x of [ends[0][1], ends[1][0]]) t.quad(eaves.under, [x, 0.95, 5.61], [x, 1.92, 5.61], [x, 1.92, middle.at([10, 1.92])], [x, 0.95, middle.at([10, 0.95])])
  const south = roof(t, tile, rect(15.6, 0.83, 22.6, 11.02), [[6.15, 0.385], [6.12, 0.375], 0, [6.1, 0.39]], { over: [1.07, 1.16, 0, 0.62], eaves, hid: [2] })
  const range = roof(t, tile, [[19.05, 7.55], [33.45, 7.55], [33.45, 20.17], [15.6, 20.17], [15.6, 11.02], [19.05, 11.02]], [[6.12, 0.377], [6.14, 0.4], [6.1, 0.375], [6.1, 0.39], 0, 0], { flat: 7.42, deck: h.deck, over: [1.4, 1.08, 0.58, 0.62, 0, 0], eaves, hid: [4, 5], gaps: { 0: [0, 3.5] } })
  const bay = roof(t, tile, rect(-1.8, 8.35, -0.1, 12.75), [0, 0, 0, [5.5, 0.375]], { over: [0.42, 0, 0.27, 0.36], eaves: { under: eaves.under, edge: gutter, deep: 0.13 }, hid: [1] })

  // ---- The street front.
  const f = h.part('street front', seen)
  const door = (m: number): Opening => ({ m, z: 3.45, wide: 0.98, high: 2.1, deep: 0.24 }),
    tall = (m: number): Opening => ({ m, z: 1.12, wide: 0.78, high: 1.52, deep: 0.2 })
  // The two end thirds: a tall glazed door on an iron balcony, and two narrow casements under it.
  const third = (a: XY, c: XY, crest: Crest, m: number, grows: (m: number, z: number) => boolean) => {
    const holes = [door(m), tall(m - 1.15), tall(m + 1.15)],
      s = wall(f, sand, a, c, foot, crest, holes, true)
    lined(s, holes, red)
    glazed(s, holes[0], { frame: sash, leaves: 2, rows: 5, panel: 0.08 })
    for (const o of holes.slice(1)) {
      glazed(s, o, { frame: sash, leaves: 2, rows: 4 })
      sill(s, o.m - 0.5, o.m + 0.5, o.z, white, 0.09, 0.12)
    }
    // A molded slab on two carved brackets, and a rail of iron scrolls.
    const [l, r] = [m - 1.24, m + 1.24]
    s.block(sand, l, r, 3.32, 3.44, 0.78)
    s.block(sand, l + 0.07, r - 0.07, 3.2, 3.326, 0.7)
    f.quad(shaded(sand, -0.28), s.at(l, 3.32), s.at(r, 3.32), s.at(r, 3.32, 0.78), s.at(l, 3.32, 0.78))
    f.quad(shaded(sand, -0.3), s.at(l + 0.07, 3.2), s.at(r - 0.07, 3.2), s.at(r - 0.07, 3.2, 0.7), s.at(l + 0.07, 3.2, 0.7))
    for (const k of [-0.82, 0.82]) bracket(s, sand, m + k, 0.3, 3.2, 0.6, 0.72)
    ironRail(f, iron, [s.at(l + 0.05, 3.44), s.at(l + 0.05, 3.44, 0.72), s.at(r - 0.05, 3.44, 0.72), s.at(r - 0.05, 3.44)], 0.92, 0.13, 'diamonds')
    ivy(s, grows, 5.8, [...holes, { m, z: 3.1, wide: 2.55, high: 1.3 }])
    return s
  }
  third([0.38, 1.85], [5.6, 1.85], north.crest(0), 2.75, (m, z) => z < 5.35 + 0.3 * Math.sin(m * 2.1))
  third([16.22, 1.9], [21.44, 1.9], south.crest(0), 2.75, (m, z) => (z > 2.95 ? m < 1.75 + 0.18 * Math.sin(z * 3.1) && z < 5.55 - 0.25 * Math.max(0, m - 1.1) : m < 3.4 + 0.12 * Math.sin(z * 4) && z < 2.95))
  {
    const s0 = 5.6,
      c = 11.9 - s0,
      great: Opening = { m: c, z: 3.38, wide: 1.36, high: 0.92, arch: 0.68, deep: 0.3 },
      entrance: Opening = { m: c, z: 0.42, wide: 1.75, high: 2.05, deep: 0.45 },
      doors = [-2.72, 2.72].map((k): Opening => ({ m: c + k, z: 0.42, wide: 1.02, high: 2.28, arch: 0.51, deep: 0.28 })),
      small: Opening = { m: c - 2.85, z: 4.32, wide: 0.42, high: 0.52, arch: 0.21, deep: 0.2 }
    const holes = [great, entrance, ...doors, small],
      s = wall(f, sand, [s0, 2.16], [16.22, 2.16], foot, middle.crest(0), holes, true)
    lined(s, [great, ...doors], red)
    lined(s, [small], sand)
    lined(s, [entrance], red)
    glazed(s, great, { frame: sash, leaves: 2, cols: 2, rows: 3 })
    molded(s, great, white, 0.2, 0.05)
    // A white apron from the window down to the small roof over the entrance.
    s.block(white, c - 0.88, c + 0.88, 2.98, 3.38, 0.07)
    glazed(s, small, { frame: sash, leaves: 1, rows: 2 })
    for (const o of doors) {
      glazed(s, o, { frame: red, leaves: 2, rows: 4, transom: 2.62, border: 0.09 })
      molded(s, o, white, 0.12, 0.04)
    }
    glazed(s, entrance, { frame: red, leaves: 2, cols: 2, rows: 4, border: 0.1 })
    canopy(s, mottled, white, c - 1.42, c + 1.42, 2.62, 3.06, 1)
    for (const k of [-1.18, 1.18]) bracket(s, white, c + k, 0.16, 2.5, 0.7, 0.45)
    // Iron gates before the entrance, higher toward the middle, and a lantern on each side.
    {
      const top = (m: number) => 1.95 + 0.32 * Math.cos(((m - c) / 0.9) * (Math.PI / 2)),
        bars = 15
      for (let i = 0; i <= bars; i++) {
        const m = c - 0.9 + (1.8 * i) / bars
        s.pane(iron, m - 0.012, m + 0.012, 0.45, top(m), 0.1)
        if (i < bars) f.quad(iron, s.at(m, top(m) - 0.04, 0.1), s.at(m + 1.8 / bars, top(m + 1.8 / bars) - 0.04, 0.1), s.at(m + 1.8 / bars, top(m + 1.8 / bars), 0.1), s.at(m, top(m), 0.1))
      }
      for (const z of [0.5, 0.95, 1.65]) s.pane(iron, c - 0.9, c + 0.9, z - 0.018, z + 0.018, 0.105)
      for (const k of [-0.45, 0.45]) plate(s, iron, c + k, 1.3, 0.3, 0.42, 0.11, 8)
      for (const k of [-1.24, 1.24]) lantern(f, iron, ...(s.at(c + k, 1.75, 0.3) as [number, number, number]), 0.5)
    }
    // The terrace, as deep as its edge lies in the aerial of 2023.
    steps(s, c - 4.8, c + 4.6, 0.4, 2, '#cfc6b4', 2.7, 0.4)
    for (const k of [-1.72, 1.72]) urn(f, '#b9a184', ...(s.at(c + k, 0.4, 0.95) as [number, number, number]), 0.72)
    ivy(s, (m, z) => z < 4.95 + 0.22 * Math.sin(m * 1.7) + 0.12 * Math.sin(m * 4.3), 5.6, [...holes, { ...great, z: 2.9, wide: 1.85, high: 1.45, arch: 0.9 }, { m: c, z: 0.3, wide: 2.95, high: 2.75 }])
    for (const [a, d, crest] of [[[5.6, 1.85], [5.6, 2.16], 6.02], [[16.22, 2.16], [16.22, 1.9], 6.02]] as [XY, XY, number][]) ivy(wall(f, sand, a, d, foot, crest), (_, z) => z < 5.4, 5.6, [])
  }
  // The side of the south third, with its brown downpipe and the two casements that look over the porch.
  {
    const up = [3.7, 5.8].map((m): Opening => ({ m, z: 4.08, wide: 0.92, high: 1.44, deep: 0.18 })),
      s = wall(f, sand, [21.44, 1.9], [21.44, 9], foot, south.crest(1), up, true)
    lined(s, up, red)
    for (const o of up) glazed(s, o, { frame: sash, leaves: 2, rows: 3 })
    for (const o of up) sill(s, o.m - 0.6, o.m + 0.6, o.z, white, 0.09, 0.12)
    downspout(s, 0.62, 0, 5.35, brown)
    f.rod(brown, s.at(0.62, 5.3, 0.12), s.at(1.05, 5.95, 0.75), 0.045, 0.045, 6)
  }
  {
    // The wall set back over the porch. Two of its windows are in the photograph; a palm hides the rest, which go on in the same row.
    const up = [[1.45, 0.6], [2.95, 0.95], [6, 0.95], [8.9, 0.95]].map(([m, wide]): Opening => ({ m, z: 4.42, wide, high: 1.05, deep: 0.18 })),
      low: Opening[] = [{ m: 7.6, z: 1, wide: 1.5, high: 1.5, deep: 0.18 }],
      s = wall(f, sand, [21.44, 8.95], range.walls[1], foot, range.crest(0), [...up, ...low], true)
    lined(s, [...up, ...low], red)
    for (const o of [...up, ...low]) glazed(s, o, { frame: sash, leaves: 2, rows: 3 })
  }
  // ---- The porch wing with the front door, a step back from the front, under a hip of its own.
  {
    const hood = roof(f, tile, rect(21.44, 2.05, 28.65, 8.94), [[3.07, 0.3], [3.05, 0.35], [4.32, -0.015], 0], { over: [0.8, 1.12, 0, 0], eaves: { under: brown, edge: brown, deep: 0.13, brackets: [0.55, 0.09, 0.11, brown] }, hid: [2, 3] })
    const oval = (m: number): Opening => ({ m, z: 1.98, wide: 0.54, high: 0.02, arch: 0.36 })
    const front: Opening = { m: 2.62, z: 0.32, wide: 1.3, high: 2.1, arch: 0.24, deep: 0.26 }
    const s = wall(f, sand, [21.44, 2.85], [26.92, 2.85], foot, hood.crest(0), [front], true)
    lined(s, [front], '#5a3626')
    // Two leaves of carved wood, each with a slim glazed panel behind iron.
    fill(s, front, '#5a3626', -0.24)
    for (const k of [-1, 1]) {
      const m = front.m + k * 0.31
      s.block('#6d4431', m - 0.27, m + 0.27, 0.4, 2.42, -0.2, -0.24)
      s.pane(panes.low, m - 0.16, m + 0.16, 1.2, 2.24, -0.195)
      for (const p of [-0.08, 0, 0.08]) s.pane(iron, m + p - 0.008, m + p + 0.008, 1.2, 2.24, -0.19)
      for (const [lo, hi] of [[0.5, 0.78], [0.86, 1.1]]) s.block(shaded('#6d4431', 0.08), m - 0.17, m + 0.17, lo, hi, -0.18, -0.2)
      s.pane('#b98d4a', front.m + k * 0.05 - 0.015, front.m + k * 0.05 + 0.015, 1.18, 1.42, -0.17)
    }
    s.block('#5a3626', front.m - 0.03, front.m + 0.03, 0.36, 2.55, -0.17, -0.24)
    for (const m of [1.02, 4.25]) {
      const o = oval(m)
      plate(s, shaded(sand, -0.14), m, 2, o.wide + 0.1, 0.84, 0.015, 16)
      plate(s, panes.low, m, 2, o.wide, 0.74, 0.02, 16)
      for (const p of [-0.13, 0, 0.13]) s.pane(iron, m + p - 0.009, m + p + 0.009, 1.7, 2.3, 0.03)
      s.pane(iron, m - 0.25, m + 0.25, 1.99, 2.008, 0.032)
    }
    s.block('#4a3328', 1.62, 1.95, 1.12, 1.42, 0.16)
    steps(s, 1.6, 3.65, 0.3, 2, '#d8cfbd', 0.75, 0.4)
    wall(f, sand, [26.92, 2.85], [26.92, 4.07], foot, 2.98)
    wall(f, sand, [26.92, 4.07], [27.53, 4.07], foot, 2.98)
    const side = wall(f, sand, [27.53, 4.07], [27.53, 8.95], foot, 2.98, [{ m: 2.4, z: 1, wide: 1.6, high: 1.4 }])
    glazed(side, { m: 2.4, z: 1, wide: 1.6, high: 1.4 }, { frame: sash, leaves: 2, rows: 3 })
    downspout(new Side(f, [26.92, 2.85], [26.92, 4.07]), 0.2, 0, 2.92, brown)
  }
  // ---- The sides that no picture shows: ordinary casements of the same make, estimated.
  {
    const plain = (a: XY, c: XY, crest: Crest, holes: Opening[], low = foot) => {
      const s = wall(t, sand, a, c, low, crest, holes)
      for (const o of holes) {
        glazed(s, o, { frame: sash, leaves: 2, rows: 3, panel: o.z < 0.5 ? 0.12 : 0 })
        if (o.z > 0.5) sill(s, o.m - o.wide / 2 - 0.1, o.m + o.wide / 2 + 0.1, o.z, white, 0.08, 0.1)
      }
    }
    const pairs = (at: number[], wide = 0.95) => [...ordinary(at, 4.15, wide, 1.4), ...ordinary(at, 1.05, wide, 1.6)]
    // North, with its bay.
    plain([0.38, 19.21], [0.38, 12.48], north.crest(3), pairs([2, 5]))
    plain([0.38, 8.82], [0.38, 1.85], north.crest(3), pairs([2, 5.2]))
    plain([0.38, 12.48], [-1.44, 12.48], bay.under([0.38, 12.48], [-1.44, 12.48]), ordinary([0.95], 1.05, 0.7, 1.6))
    plain([-1.44, 12.48], [-1.44, 8.82], 5.42, pairs([1.83], 1.9))
    plain([-1.44, 8.82], [0.38, 8.82], bay.under([-1.44, 8.82], [0.38, 8.82]), ordinary([0.87], 1.05, 0.7, 1.6))
    // The ends to the east, and the three sides of the court.
    plain([5.6, 19.21], [0.38, 19.21], north.crest(2), pairs([1.5, 3.7]))
    plain([5.6, 9.15], [5.6, 19.21], north.crest(1), [...ordinary([2, 5, 8], 4.15), ...ordinary([2, 5, 8], 0.2, 1.3, 2.3)])
    plain([16.22, 9.15], [5.6, 9.15], middle.crest(2), [...ordinary([1.6, 4, 8.6], 3.9), ...ordinary([1.6, 4, 8.6], 0.2, 1.4, 2.3)])
    plain([16.22, 19.6], [16.22, 9.15], south.crest(3), [...ordinary([2.15, 5.15, 8.15], 4.15), ...ordinary([2.15, 5.15, 8.15], 0.2, 1.3, 2.3)])
    plain([32.37, 19.6], [16.22, 19.6], range.crest(2), pairs([2, 5, 8.2, 11.4, 14.2]))
    plain(range.walls[1], [32.37, 19.6], range.crest(1), pairs([1.8, 5, 8.6]))
  }
  // ---- The chimney.
  {
    const ring = rect(9.42, 7.62, 10.62, 8.52)
    hoop(t, sand, ring, 6, ring, 9)
    t.slab(sand, grown(ring, 0.07), 9, 9.12)
    t.slab(shaded(sand, -0.1), grown(ring, -0.08), 9.12, 9.26)
    level(t, '#3a352f', grown(ring, -0.16), 9.265)
  }
  // ---- The walk to the front door: white and red tiles laid like a chessboard, in a cross with a round place in its middle,
  // and the stepping stones that go on from two of its arms.
  {
    const w = h.part('walk', { ...measured('The cross of tiles, its round middle and the stepping stones by the aerial of 2023; the red and white of the tiles by the photograph of 2007.', ['photo:ast-9412']), source: 'county-aerial-2023', date: '2022-12' })
    const ring = ([[-150.55, -238.45], [-151.75, -238.55], [-151.75, -237.14], [-152.11, -236.96], [-152.51, -236.56], [-152.6, -236.37], [-157.2, -237.05], [-157, -235.65], [-152.77, -234.98], [-152.51, -234.44], [-152.11, -234.04], [-152.45, -234], [-152.6, -232.45], [-151.4, -232.25], [-151.15, -233.72], [-150.49, -233.79], [-149.99, -234.04], [-149.49, -234.64], [-147.45, -234.4], [-147.45, -235.85], [-149.37, -236.12], [-149.59, -236.56], [-149.99, -236.96], [-150.49, -237.21]] as XY[]).map(([x, z]) => h.into(x, z))
    const over = (x: number, y: number) => ring.reduce((odd, a, i) => {
      const c = ring[(i + 1) % ring.length]
      return a[1] > y !== c[1] > y && x < a[0] + ((c[0] - a[0]) * (y - a[1])) / (c[1] - a[1]) ? !odd : odd
    }, false)
    // It lies on the plain walk of the grounds, which keeps the planting off it and is what shows from afar.
    level(w, '#e2ddd1', ring, 0.15)
    const size = 0.31,
      flat = (x: number, y: number, half: number, z: number, color: string) => w.quad(color, [x - half, y - half, z], [x + half, y - half, z], [x + half, y + half, z], [x - half, y + half, z])
    const [x0, y0] = ring.reduce(([p, q], [x, y]) => [Math.min(p, x), Math.min(q, y)], [99, 99])
    for (let i = 0; i < 24; i++) for (let k = 0; k < 40; k++) {
      const [x, y] = [x0 + (i + 0.5) * size, y0 + (k + 0.5) * size]
      if ((i + k) % 2 && [-1, 1].every((p) => over(x + p * 0.13, y - 0.13) && over(x + p * 0.13, y + 0.13))) flat(x, y, size / 2, 0.165, '#bd8f7e')
    }
    for (const [x, z] of [[-151.1, -239.4], [-151, -240.2], [-150.4, -245.1], [-150.3, -245.9], [-150.2, -246.7], [-150, -247.6], [-149.4, -248.7], [-152.1, -231.7], [-152.5, -230.8], [-152.6, -229.7], [-152.4, -228.6], [-152, -227.6], [-151.3, -226.8], [-150.3, -226], [-149, -225.1], [-147.9, -224.2], [-146.8, -223.5], [-145.5, -223], [-144.3, -222.6]]) flat(...h.into(x, z), 0.23, 0.06, '#d3ccbc')
  }
  h.machines((at) => (at[0] > 19 && at[0] < 30.4 && at[1] > 11 && at[1] < 16.8 ? 7.42 : undefined))
  h.light([1.16, 1.133, 1.17], [1.06, 1.06, 1.08], [white, sash])
}

/** A stucco pier with a molded cap, and an iron lantern on it where one stood. */
function pier(t: Tools, color: string, cap: string, [x, y]: XY, high: number, wide = 0.56, lit = false) {
  const at = (r: number) => rect(x - r, y - r, x + r, y + r)
  hoop(t, color, at(wide / 2), foot - 0.2, at(wide / 2), high)
  t.slab(cap, at(wide / 2 + 0.05), high, high + 0.09)
  hoop(t, cap, at(wide / 2 + 0.05), high + 0.09, at(wide / 2 + 0.13), high + 0.16)
  t.slab(cap, at(wide / 2 + 0.13), high + 0.16, high + 0.25)
  if (lit) {
    t.rod(iron, [x, y, high + 0.25], [x, y, high + 0.42], 0.09, 0.03, 6)
    lantern(t, iron, x, y, high + 0.45, 0.5)
  }
}
/** A leaf of an iron gate or a panel of a fence: twisted bars under a row of rings, with spears over them or scrolls. */
function panel(t: Tools, a: V, b: V, high: number, over: 'spears' | 'scrolls') {
  ironRail(t, iron, [a, b], high, 0.17, 'rings')
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    on = (m: number, z: number): V => [a[0] + ((b[0] - a[0]) * m) / l, a[1] + ((b[1] - a[1]) * m) / l, a[2] + ((b[2] - a[2]) * m) / l + z]
  if (over === 'spears') {
    const n = Math.round(l / 0.17)
    for (let k = 1; k < n; k++) t.quad(iron, on((l * k) / n - 0.014, high), on((l * k) / n + 0.014, high), on((l * k) / n, high + 0.13))
    return
  }
  const n = Math.max(2, Math.round(l / 0.42))
  for (let k = 0; k < n; k++) {
    // A curl of flat iron, drawn as a coil of short pieces.
    const [m, r, way] = [(l * (k + 0.5)) / n, 0.13, k % 2 ? 1 : -1]
    const curl = (i: number): V => on(m + way * (r * (1 - i / 11)) * Math.cos((i * Math.PI) / 4), high + r * 0.9 + r * (1 - i / 11) * Math.sin((i * Math.PI) / 4))
    for (let i = 0; i < 8; i++) t.rod(iron, curl(i), curl(i + 1), 0.012, 0.012, 3)
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The house with the gallery, 1928 (city-772038).
//
// One photograph of October 2007, from the northwest corner of the lot, shows its front behind the fence. x runs from the
// north corner of the eaves to the south, y back from the street.
export const galleryHouse = 'city-772038'
function drawGalleryHouse(model: Model, id: number, tint: Tint, b: SceneBuilding) {
  const seen = pictured('photo:ast-9414', '2007-10-07', 'The wooden balcony, the block with the iron balconet, the gallery on twisted columns and the windows of the upper floors as the photograph of 2007 shows them through its trees.')
  const h = new House(model, id, b, tint, { at: [48.32, -631.92], facing: 289 }, measured('Eaves, hips, ridges, flat decks and the chimney by the lidar.'), { finish: { '#8c5f4e': 'stucco', '#d2bfab': 'stucco' } })
  const { wall: peach, trim, tile } = h
  const gutter = '#4d4640',
    eaves: Eaves = { under: shaded(trim, -0.1), edge: '#6d5b4d', deep: 0.14 }
  const t = h.part('house')
  // ---- The roofs, north to south.
  const north = roof(t, tile, rect(-1.14, -1.15, 4, 8.65), [[6.2, 0.59], 0, [5.63, 0.47], [6.16, 0.5]], { flat: 7.02, deck: h.deck, over: [0.15, 0, 0.55, 0.54], eaves, hid: [0, 1] })
  const long1 = roof(t, tile, rect(4, -2.38, 14.25, 8.65), [[6.13, 0.54], 0, [5.63, 0.47], 0], { flat: 7.02, deck: h.deck, over: [0.58, 0, 0.55, 0], eaves, hid: [1, 3] })
  roof(t, tile, rect(1.75, -3.9, 6.15, 0.5), [[7.33, 0.48], [7.33, 0.48], [7.33, 0.48], [7.33, 0.48]], { over: 0.45, eaves })
  const west = roof(t, tile, rect(14.2, -3.85, 18.95, 11.7), [[6.9, 0.59], [7.12, 0.62], 0, [6.95, 0.61]], { over: [0.5, 0.1, 0.4, 0.45], eaves })
  const cross = roof(t, tile, rect(16.75, -2.06, 26.3, 3.9), [[6.6, 0.655], 0, [6.55, 0.655], 0], { over: [0.5, 0.4, 0.45, 0], eaves, hid: [3] })
  const tower = roof(t, tile, rect(18.9, -5.43, 22.75, -1.1), [[9.25, 0.5], [9.2, 0.55], [9.2, 0.5], [9.26, 0.55]], { over: 0.45, eaves })
  const gable = roof(t, tile, rect(18.8, 13.9, 25.95, 20.54), [0, [6, 0.665], 0, [5.97, 0.665]], { over: [0.12, 0.5, 0.45, 0.5], eaves })
  const lean = roof(t, tile, rect(21.9, 3.65, 26.3, 13.6), [0, [3.71, 0.21], 0, 0], { over: [0, 0.45, 0, 0], eaves, hid: [0, 2, 3] })
  const back = roof(t, tile, rect(12.7, 11.2, 19.3, 17.42), [0, 0, [2.5, 0.29], 0], { over: [0, 0, 0.4, 0.3], eaves, hid: [0, 1] })
  const rear = roof(t, tile, rect(-1.11, 8, 3.3, 15.18), [0, [3.11, 0.385], 0, [3.14, 0.365]], { over: [0, 0.4, 0.4, 0.51], eaves, hid: [0] })
  const cased = (s: Side, holes: Opening[], cols = 2, rows = 4) => {
    for (const o of holes) {
      glazed(s, o, { frame: trim, leaves: 2, cols: cols - 1, rows, panel: o.z < 0.5 ? 0.12 : 0 })
      if (o.z > 0.6) sill(s, o.m - o.wide / 2 - 0.09, o.m + o.wide / 2 + 0.09, o.z, trim, 0.09, 0.11)
    }
  }
  const plain = (a: XY, c: XY, crest: Crest, holes: Opening[] = [], low = foot) => {
    const s = wall(t, peach, a, c, low, crest, holes)
    cased(s, holes)
    return s
  }

  // ---- The street front.
  const f = h.part('street front', seen)
  {
    // The north end: a wooden balcony under a tiled roof of its own, a glazed door behind it and a casement below.
    const s = wall(f, peach, [-0.6, -1], [2.25, -1], foot, 6.15, [{ m: 0.95, z: 3.36, wide: 0.95, high: 2.05 }, { m: 1.25, z: 0.95, wide: 1.25, high: 1.42 }])
    glazed(s, { m: 0.95, z: 3.36, wide: 0.95, high: 2.05 }, { frame: trim, leaves: 1, cols: 2, rows: 4, panel: 0.2, border: 0.1 })
    molded(s, { m: 0.95, z: 3.36, wide: 0.95, high: 2.05 }, trim, 0.1, 0.03)
    cased(s, [{ m: 1.25, z: 0.95, wide: 1.25, high: 1.42 }])
    const [l, r, out, floor] = [0, 2.78, 1.28, 3.34]
    roof(f, tile, rect(-0.9, -2.6, 2.15, -0.95), [[5.43, 0.585], 0, 0, 0], { over: [0.25, 0, 0, 0.2], eaves: { under: trim, edge: trim, deep: 0.13 }, hid: [1, 2] })
    s.block(trim, l, r, floor - 0.16, floor, out)
    f.quad(shaded(trim, -0.22), s.at(l, floor - 0.16), s.at(r, floor - 0.16), s.at(r, floor - 0.16, out), s.at(l, floor - 0.16, out))
    for (let k = 0; k < 5; k++) s.block(shaded(trim, -0.05), l + 0.12 + k * 0.62, l + 0.24 + k * 0.62, floor - 0.32, floor - 0.154, out + 0.1)
    const rail = (a: V, c: V) => {
      beam(f, trim, a, c, 0.09, 0.93, 1, true)
      beam(f, trim, a, c, 0.06, 0.1, 0.16)
      const n = Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.15)
      for (let k = 1; k < n; k++) f.box(trim, a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n, floor + 0.14, 0.05, 0.05, 0.8)
    }
    rail(s.at(l + 0.06, floor, out - 0.06), s.at(r, floor, out - 0.06))
    rail(s.at(l + 0.06, floor, 0), s.at(l + 0.06, floor, out - 0.06))
    for (const [m, o] of [[l + 0.07, out - 0.07], [r - 0.07, out - 0.07], [l + 0.07, 0.07]]) {
      // Square below, turned above, with a carved arm on each side of the head.
      const [x, y] = s.at(m, 0, o)
      f.box(trim, x, y, floor, 0.14, 0.14, 1.02)
      f.rod(trim, [x, y, floor + 1.02], [x, y, floor + 1.2], 0.045, 0.07, 6)
      f.rod(trim, [x, y, floor + 1.2], [x, y, floor + 1.75], 0.07, 0.045, 6)
      f.box(trim, x, y, floor + 1.75, 0.13, 0.13, 0.3)
    }
    beam(f, trim, s.at(l, 5.39, out - 0.07), s.at(r, 5.39, out - 0.07), 0.12, -0.18, 0, true)
    beam(f, trim, s.at(l + 0.07, 5.39, 0), s.at(l + 0.07, 5.39, out - 0.07), 0.12, -0.18, 0, true)
    for (const [m, k] of [[l + 0.14, 1], [r - 0.14, -1]]) f.quad(trim, s.at(m, 4.92, out - 0.07), s.at(m + k * 0.4, 5.22, out - 0.07), s.at(m, 5.22, out - 0.07))
  }
  {
    // The block beside it, hung with a creeper: white shuttered doors on a shallow iron balconet.
    const doors: Opening = { m: 1.75, z: 3.2, wide: 1.25, high: 2.25 },
      side = wall(f, peach, [2.2, -1], [2.2, -3.45], foot, 7.26),
      s = wall(f, peach, [2.2, -3.45], [5.7, -3.45], foot, 7.26, [doors])
    wall(f, peach, [5.7, -3.45], [5.7, -1.75], foot, 7.26)
    glazed(s, doors, { frame: trim, leaves: 2, rows: 1, slats: '#efede6', border: 0.09 })
    molded(s, doors, trim, 0.09, 0.03)
    s.block(iron, 0.8, 2.7, 3.08, 3.14, 0.42)
    ironRail(f, iron, [s.at(0.82, 3.12, 0), s.at(0.82, 3.12, 0.4), s.at(2.68, 3.12, 0.4), s.at(2.68, 3.12, 0)], 0.95, 0.115)
    ivy(s, (m, z) => z < 6.5 + 0.3 * Math.sin(m * 3) && (Math.abs(m - 1.75) > 1.02 + 0.12 * Math.sin(z * 3.7) || z < 2.75), 6.9, [doors])
    ivy(side, (m, z) => m > 1.75 + 0.35 * Math.sin(z * 2.3) + z * 0.05 && z < 6.4, 6.8, [])
    // Its three walls over the roofs behind.
    wall(f, peach, [2.2, 0.05], [2.2, -1], 6, 7.26)
    wall(f, peach, [5.7, -1.8], [5.7, 0.05], 6, 7.26)
    wall(f, peach, [5.7, 0.05], [2.2, 0.05], 6.5, 7.26)
  }
  {
    // The gallery: an open porch along the ground floor, red-brown inside, on white columns like twisted rope.
    const shade = '#8c5f4e'
    roof(f, tile, rect(5.7, -5.43, 18.9, -1.8), [[2.92, 0.262], 0, 0, 0], { over: [0.38, 0, 0, 0.1], eaves: { under: gutter, edge: gutter, deep: 0.16 }, hid: [1, 2] })
    const low: Opening[] = [2, 5.2, 7.6].map((m) => ({ m, z: 0.25, wide: 1.5, high: 2.15 }))
    const s = wall(f, shade, [5.7, -1.8], [14.7, -1.8], foot, 3.5, low)
    for (const o of low) glazed(s, o, { frame: trim, leaves: 2, cols: 2, rows: 4, panel: 0.15 })
    const end = wall(f, shade, [14.7, -3.35], [19.37, -3.35], foot, 3.3, [{ m: 2.4, z: 0.25, wide: 1.5, high: 2.15 }])
    wall(f, shade, [14.7, -1.8], [14.7, -3.35], foot, 3.3)
    glazed(end, { m: 2.4, z: 0.25, wide: 1.5, high: 2.15 }, { frame: trim, leaves: 2, cols: 2, rows: 4, panel: 0.15 })
    level(f, shaded(shade, -0.1), [[6.1, -1.8], [6.1, -5.05], [18.9, -5.05], [18.9, -1.8]].reverse() as XY[], 2.78)
    f.slab('#a5705a', rect(5.7, -5.35, 19.2, -1.8), foot, 0.22)
    beam(f, trim, [6.1, -5, 2.72], [19.2, -5, 2.72], 0.24, -0.16, 0.08, true)
    beam(f, trim, [6.22, -5, 2.72], [6.22, -3.4, 2.72], 0.24, -0.16, 0.08, true)
    for (let k = 0; k < 6; k++) column(f, trim, 6.3 + k * 2.5, -5, 0.22, 2.58, 0.15, { twist: 1, cap: 2.4 })
    f.quad(peach, [5.8, -3.45, 2.8], [5.8, -5.05, 2.8], [5.8, -5.05, 2.86], [5.8, -3.45, 3.27])
  }
  {
    // The wall over the gallery, sunlit in the photograph and nearly hidden there: its windows are estimated but for the one beside the tower.
    const s = wall(f, peach, [5.7, -1.8], [14.7, -1.8], 3.5, long1.crest(0), ordinary([2.2, 5.4], 4.3, 1.2, 1.5))
    cased(s, ordinary([2.2, 5.4], 4.3, 1.2, 1.5))
    wall(f, peach, [14.7, -1.75], [14.7, -3.35], 3.5, 6.9)
    const one: Opening = { m: 2.7, z: 4.35, wide: 1.05, high: 1.5 },
      e = wall(f, peach, [14.7, -3.35], [19.37, -3.35], 3.5, west.crest(0), [one])
    cased(e, [one])
    // A row of small round vents under the eave.
    for (let k = 0; k < 8; k++) disc(e, shaded(peach, -0.4), 1.6 + k * 0.3, 6.45, 0.055, 0.055, 0.012)
    downspout(e, 4.45, 3.2, 6.8, trim)
  }
  {
    // The tower, three floors: groups of white windows with small panes on the third.
    const group = (m: number, n: number): Opening[] => Array.from({ length: n }, (_, i) => ({ m: m + (i - (n - 1) / 2) * 0.72, z: 7.45, wide: 0.62, high: 1.25, deep: 0.12 }))
    const [a, c, d, e] = tower.walls as [XY, XY, XY, XY]
    const front = [...group(1.47, 3), ...ordinary([1.47], 4.3, 1.3, 1.4), ...ordinary([1.47], 1, 1.3, 1.5)],
      s = wall(f, peach, a, c, foot, tower.crest(0), front)
    const left = wall(f, peach, [e[0], -1.55], a, foot, tower.crest(3), group(1.75, 3)),
      right = wall(f, peach, c, d, foot, tower.crest(1), group(1.6, 2))
    wall(f, peach, d, e, 6.5, tower.crest(2))
    for (const [w, n] of [[s, 3], [left, 3], [right, 2]] as [Side, number][]) {
      const m = w === s ? 1.47 : w === left ? 1.75 : 1.6
      for (const o of group(m, n)) glazed(w, o, { frame: trim, leaves: 1, cols: 3, rows: 4, border: 0.06, bar: 0.028 })
      sill(w, m - n * 0.36 - 0.1, m + n * 0.36 + 0.1, 7.45, trim, 0.1, 0.12)
    }
    cased(s, front.slice(3))
  }
  // ---- The rest, which no picture shows: ordinary windows with small panes, estimated.
  plain([-0.6, 8.1], [-0.6, -1], north.crest(3), [...ordinary([1.8, 4.6, 7.4], 4.1, 1.1, 1.4), ...ordinary([1.8, 4.6, 7.4], 0.95, 1.1, 1.5)])
  plain([14.7, 8.1], [-0.6, 8.1], 5.54, [...ordinary([3, 6.4, 9.6], 3.9, 1, 1.35), ...ordinary([3, 6.4, 9.6], 0.2, 1.4, 2.2)])
  plain([18.85, 11.3], [14.65, 11.3], west.under([18.85, 11.3], [14.65, 11.3]), ordinary([1.4, 2.8], 4.9, 0.95, 1.35), 3.2)
  plain([14.65, 11.3], [14.65, 8.1], west.crest(3), ordinary([1.6], 4.6, 0.95, 1.35))
  plain([22.28, -1.56], [25.9, -1.56], cross.crest(0), [...ordinary([2.55], 4.3, 1, 1.4), ...ordinary([2.55], 1, 1, 1.5)])
  {
    const s = plain([25.9, -1.56], [25.9, 3.45], cross.under([25.9, -1.56], [25.9, 3.45]), [...ordinary([1.4, 3.6], 4.3, 1.05, 1.5), ...ordinary([1.4, 3.6], 1, 1.05, 1.5)])
    disc(s, shaded(peach, -0.35), 2.5, 7.35, 0.2, 0.2, 0.012)
  }
  plain([25.9, 3.45], [22, 3.45], cross.crest(2), [], 3.4)
  {
    // The flat part behind the ridge, and the garden room that leans on it.
    const ring: XY[] = [[18.9, 3.6], [22, 3.6], [22, 13.95], [18.9, 13.95]]
    level(t, h.deck, ring, 7.04)
    plain([22, 3.45], [22, 13.95], 7.2, ordinary([2.4, 5, 7.6], 5, 1, 1.4), 3.4)
    plain([22, 13.95], [18.6, 13.95], 7.2, [], 3)
    parapet(t, [[22, 3.45], [22, 13.95], [18.6, 13.95]], 7.04, 7.23, trim, peach, 0.2, true)
    const doors = ordinary([1.6, 4.2, 6.8, 9], 0.25, 1.5, 2.2)
    cased(wall(t, peach, [25.85, 3.4], [25.85, 13.6], foot, lean.crest(1), doors), doors)
    plain([25.85, 13.58], [22, 13.58], lean.under([25.85, 13.58], [22, 13.58]))
  }
  plain([25.45, 13.95], [25.45, 20.09], gable.crest(1), [...ordinary([1.6, 4.4], 4.1, 1, 1.4), ...ordinary([1.6, 4.4], 1, 1, 1.5)])
  plain([25.45, 20.09], [19.3, 20.09], gable.under([25.45, 20.09], [19.3, 20.09]), [...ordinary([1.7, 4.4], 4.1, 1, 1.4), ...ordinary([1.7, 4.4], 1, 1, 1.5)])
  plain([19.3, 20.09], [19.3, 14.02], gable.crest(3), ordinary([1.4, 4.2], 4.1, 1, 1.4))
  // The gable toward the street looks out over the low roof of the garden room.
  plain([19.3, 14.02], [25.45, 14.02], gable.under([19.3, 14.02], [25.45, 14.02]), ordinary([4.6], 4.75, 1.1, 1.35), 3)
  {
    plain([19.32, 17.02], [13, 17.02], back.crest(2), ordinary([1.9, 4.7], 0.2, 1.3, 1.95))
    plain([13, 17.02], [13, 8.1], back.under([13, 17.02], [13, 8.1]), ordinary([3], 0.95, 1.3, 1.3))
  }
  plain([2.9, 8.1], [2.9, 14.78], rear.crest(1), ordinary([1.6, 4.6], 0.95, 1.05, 1.4))
  plain([2.9, 14.78], [-0.6, 14.78], rear.under([2.9, 14.78], [-0.6, 14.78]), ordinary([1.8], 0.95, 1.2, 1.4))
  plain([-0.6, 14.78], [-0.6, 8.1], rear.crest(3), ordinary([2, 5], 0.95, 1.05, 1.4))
  // ---- The covered terrace to the south, on posts.
  {
    const c = h.part('terrace', measured('A roof 2.7 m high over the terrace; its posts are estimated.'))
    roof(c, tile, rect(25.95, 4.8, 29.45, 13.05), [0, [2.69, 0.222], 0, 0], { over: [0, 0.25, 0, 0], eaves: { under: trim, edge: trim, deep: 0.14 }, hid: [3] })
    beam(c, trim, [29.2, 5, 2.52], [29.2, 12.85, 2.52], 0.18, -0.14, 0.05, true)
    for (let k = 0; k < 4; k++) c.box(trim, 29.2, 5.05 + k * 2.6, foot, 0.2, 0.2, 2.4 - foot)
  }
  // ---- The chimney beside the tower.
  {
    const ring = rect(22.6, -2.12, 24.05, -1.3)
    hoop(t, peach, ring, foot, ring, 10.85)
    t.slab(trim, grown(ring, 0.08), 10.85, 10.98)
    for (const [x, y] of grown(ring, -0.12)) t.box(peach, x, y, 10.98, 0.18, 0.18, 0.18)
    t.slab(shaded(trim, -0.05), grown(ring, 0.05), 11.14, 11.24)
  }
  // ---- The fence along the street and the gates of the drive.
  {
    const g = h.part('fence', pictured('photo:ast-9414', '2007-10-07', 'Cream piers with white caps, iron panels under a row of rings and scrolled double gates, as the photograph of 2007 shows them. The piers and the gates stand where the lidar of 2025 has them: in 2007 the gates were at the sidewalk, in one line with the fence.'))
    // The lidar has the flat top of each pier at 2.1 m and the iron between them. From the gates the fence comes out to the
    // sidewalk and follows it in one straight line, but for a step of a meter and a half in to the gate of the front walk.
    const at = (z: number): XY => [38.6 - 0.4205 * (z + 632.3), z]
    const line = ([[44.95, -633.75], at(-632.3), at(-628.25), [36.4, -623.8], [35.75, -621.7], at(-618.2), at(-614.35), at(-610.4), at(-606.5)] as XY[]).map(([x, z]) => h.into(x, z))
    const cream = '#d2bfab'
    line.forEach((p, i) => pier(g, cream, trim, p, 1.95, 0.56, i === 0))
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, c] = [line[i], line[i + 1]],
        l = long(a, c)
      panel(g, [...mix(a, c, 0.3 / l), 0.12], [...mix(a, c, 1 - 0.3 / l), 0.12], i === 3 ? 1.5 : 1.62, i === 3 ? 'scrolls' : 'spears')
      if (l > 5) g.box(iron, ...mix(a, c, 0.5), foot, 0.08, 0.08, 1.85)
    }
    const far = h.into(46.75, -639.5),
      mid = mix(line[0], far, 0.5),
      l = long(line[0], far)
    pier(g, cream, trim, far, 1.95, 0.56, true)
    panel(g, [...mix(line[0], far, 0.32 / l), 0.05], [...mix(line[0], far, 0.5 - 0.03 / l), 0.05], 1.7, 'scrolls')
    panel(g, [...mix(line[0], far, 0.5 + 0.03 / l), 0.05], [...mix(line[0], far, 1 - 0.32 / l), 0.05], 1.7, 'scrolls')
    g.box(iron, mid[0], mid[1], 0.05, 0.07, 0.07, 2)
  }
  h.machines((at) => (at[1] < 6 && at[0] < 14 ? 7.02 : undefined))
  h.light([1.11, 1.1, 1.155], [1.06, 1.06, 1.08])
}

// ---------------------------------------------------------------------------------------------------------------------
// The long low house with the entrance tower, 1925 (city-232470).
//
// One photograph of October 2007 shows its street front while it was being made over. x runs along the front from south to
// north, y back from the street, and zero is the corner of the tower's eaves: the house lies to the left of it.
export const longHouse = 'city-232470'
const longHouseStands = { at: [104.09, -892.78] as XY, facing: 104 }
/**
 * Where a house stands on the ground, in the scene, for the soft shade at the foot of its walls (mesh.ts). The City outline
 * of this one lies some meters beside the walls the lidar shows, and the shade lay as a dark rectangle on its drive.
 */
export const footing: Record<string, XY[]> = {
  [longHouse]: ([[-26.95, 4.3], [-22.35, 4.3], [-22.35, 2.6], [-20.2, 1.15], [-14.27, 1.1], [-7.2, 1.04], [0.3, 1.3], [0.3, 18.9], [6.3, 18.9], [6.3, 25.5], [-2.8, 25.5], [-2.8, 15], [-7.3, 15], [-7.3, 10.3], [-17, 10.3], [-17, 15.1], [-26.95, 15.5]] as XY[]).map(([x, y]) => {
    const a = ((longHouseStands.facing - 90) * Math.PI) / 180,
      [e, n] = [Math.sin(a), Math.cos(a)]
    return [longHouseStands.at[0] + x * e - y * n, longHouseStands.at[1] - x * n - y * e]
  }),
}
function drawLongHouse(model: Model, id: number, tint: Tint, b: SceneBuilding) {
  const seen = pictured('photo:ast-9413', '2007-10-07', 'The entrance tower, the gable with its three glazed doors, the turrets and the windows of the long front as the photograph of 2007 shows them.')
  const h = new House(model, id, b, tint, longHouseStands, measured('Eaves, ridges, gables, the flat part, the tower and the turrets by the lidar, which the City outline misses by some meters.'), { finish: { '#6b2f26': 'wood', '#aaa59b': 'stone', '#ecdad1': 'stucco' } })
  const { wall: white, trim, tile } = h
  const [stone, rose, gutter, red] = ['#969793', '#ecdad1', '#4a443f', '#6b2f26'],
    eaves: Eaves = { under: shaded(white, -0.08), edge: gutter, deep: 0.11 }
  const t = h.part('house')
  // ---- The roofs, from the south end to the tower, and the wings behind.
  const end = roof(t, tile, rect(-27.25, 3.9, -21.3, 15.9), [[3.24, 0.42], 0, [3.36, 0.41], 0], { over: [0.4, 0, 0.4, 0.3], eaves, hid: [1] })
  const high = roof(t, tile, [[-22.4, 2.15], [-19.85, 0.8], [-19.45, 0.8], [-19.45, 15.02], [-22.4, 15.02]], [[3.05, 0.55], [3, 0.395], 0, [3.615, 0.41], 0], { over: [0.35, 0.35, 0, 0.02, 0.1], eaves, hid: [3] })
  const south = roof(t, tile, rect(-19.45, 0.8, -14.2, 10.6), [[3, 0.395], 0, [3.3, 0.44], 0], { over: [0.35, 0, 0.35, 0], eaves, hid: [1, 3] })
  const middle = roof(t, tile, rect(-14.25, 1.7, -7.15, 6.64), [[3.7, 0.43], 0, 0, 0], { over: [0, 0.06, 0.06, 0.06], eaves, hid: [0] })
  const gable = roof(t, tile, rect(-14.69, 0.9, -6.97, 5.4), [0, [3.75, 0.38], 0, [3.75, 0.38]], { over: [0.14, 0.25, 0, 0.42], eaves, hid: [2] })
  const low = roof(t, tile, rect(-14.2, 6.5, -7.2, 10.62), [0, 0, [2.55, 0.4], 0], { over: [0, 0, 0.35, 0], eaves, hid: [0, 1, 3] })
  const north = roof(t, tile, rect(-7.2, 1, 0.55, 10.6), [[3.13, 0.42], 0, [3.18, 0.42], 0], { over: [0.35, 0.2, 0.35, 0], eaves, hid: [3] })
  const wing = roof(t, tile, rect(-21.3, 8.8, -16.8, 15.35), [0, [3.18, 0.71], 0, [3.5, 0.74]], { over: [0, 0.35, 0.3, 0.35], eaves, hid: [0] })
  const rear = roof(t, tile, rect(-7.55, 5.9, -3, 15.25), [0, [3.36, 0.71], 0, [3.19, 0.71]], { over: [0, 0.35, 0.3, 0.35], eaves, hid: [0] })
  const lean = roof(t, tile, rect(-3.7, 12.65, 0.45, 15.2), [0, [2.78, 0.25], 0, 0], { over: [0, 0.3, 0, 0], eaves, hid: [0, 2, 3] })
  const shed = roof(t, tile, rect(-3.2, 15.2, 0.42, 18.95), [0, [2.3, 0.3], 0, 0], { over: [0, 0.3, 0, 0.1], eaves, hid: [0, 2] })
  const annex = roof(t, tile, rect(-2.95, 18.85, 6.6, 25.87), [0, [4.07, 0.31], 0, [3.9, 0.31]], { over: [0.15, 0.4, 0.25, 0.4], eaves })
  const pane = (s: Side, holes: Opening[], leaves = 1, rows = 1) => {
    for (const o of holes) {
      glazed(s, o, { frame: trim, leaves, rows, border: 0.08 })
      if (o.z > 0.4) sill(s, o.m - o.wide / 2 - 0.05, o.m + o.wide / 2 + 0.05, o.z, trim, 0.06, 0.07)
    }
  }

  // ---- The street front.
  const f = h.part('street front', seen)
  {
    // The south end: a plain white wall round to the corner, a narrow window and a glazed door.
    const y = 1.15,
      s = wall(f, white, [-20.2, y], [-14.27, y], foot, south.crest(0), [{ m: 1.4, z: 0.55, wide: 0.72, high: 1.85, deep: 0.22 }, { m: 5, z: 0.3, wide: 0.78, high: 2.15, deep: 0.22 }])
    pane(s, [{ m: 1.4, z: 0.55, wide: 0.72, high: 1.85, deep: 0.22 }, { m: 5, z: 0.3, wide: 0.78, high: 2.15, deep: 0.22 }])
    const turn = wall(f, white, [-22.35, 2.6], [-20.2, y], foot, 2.98)
    downspout(s, 0.06, 0, 2.9, gutter)
    downspout(turn, 0.4, 0, 2.9, gutter)
    const far = wall(f, white, [-27, 4.3], [-22.35, 4.3], foot, end.crest(0), [{ m: 3.7, z: 0.55, wide: 0.72, high: 1.85, deep: 0.22 }])
    pane(far, [{ m: 3.7, z: 0.55, wide: 0.72, high: 1.85, deep: 0.22 }])
    wall(f, white, [-22.35, 4.3], [-22.35, 2.6], foot, 3.3)
  }
  {
    // The gable: three glazed doors set back behind two square piers with carved caps, a line of tiles over them, and the
    // pierced pattern of clay rings and triangles in the gable.
    const [l, r, y] = [-14.27, -7.2, 1.04],
      m0 = -10.83 - l,
      opening: Opening = { m: m0, z: 0.3, wide: 4.96, high: 2.55, deep: 0.85 }
    const s = wall(f, white, [l, y], [r, y], foot, gable.under([l, y], [r, y]), [opening])
    const doors = [-1.82, 0, 1.82].map((k): Opening => ({ m: opening.wide / 2 + k, z: 0.32, wide: k ? 0.9 : 1.5, high: 2.12, deep: 0.05 })),
      back = wall(f, shaded(white, -0.05), s.at(opening.m - opening.wide / 2, 0, -0.85).slice(0, 2) as XY, s.at(opening.m + opening.wide / 2, 0, -0.85).slice(0, 2) as XY, 0.3, 2.85, doors)
    doors.forEach((o, i) => glazed(back, o, { frame: trim, leaves: i === 1 ? 2 : 1, rows: 1, border: 0.1 }))
    f.quad('#c9c4b8', s.at(m0 - 2.48, 0.31, -0.85), s.at(m0 + 2.48, 0.31, -0.85), s.at(m0 + 2.48, 0.31), s.at(m0 - 2.48, 0.31))
    for (const k of [-1.08, 1.08]) {
      const [a, c] = [m0 + k - 0.2, m0 + k + 0.2]
      s.block(white, a, c, 0.3, 2.86, 0, -0.4)
      s.block(stone, a - 0.07, c + 0.07, 2.56, 2.85, 0.05, -0.45)
      s.block(shaded(stone, -0.12), a + 0.05, c - 0.05, 2.62, 2.76, 0.075, 0.05)
    }
    for (const k of [-2.3, 2.3]) s.block(stone, m0 + k - 0.2, m0 + k + 0.2, 2.56, 2.85, 0.05)
    // The line of tiles.
    slope(f, tile, [s.at(m0 - 2.6, 3.12, 0.34), s.at(m0 + 2.6, 3.12, 0.34), s.at(m0 + 2.6, 3.3, 0), s.at(m0 - 2.6, 3.3, 0)])
    tileEnds(f, tile, s.at(m0 - 2.6, 3.12, 0.34), s.at(m0 + 2.6, 3.12, 0.34), 0.5)
    f.quad(shaded(white, -0.2), s.at(m0 - 2.6, 3.05), s.at(m0 + 2.6, 3.05), s.at(m0 + 2.6, 3.07, 0.32), s.at(m0 - 2.6, 3.07, 0.32))
    // The pattern: a ring, a triangle and a crescent by turns.
    const hole = '#5b3a31'
    for (let k = -3; k <= 3; k++) {
      const [m, z] = [m0 + k * 0.42, 4.06]
      disc(s, hole, m, z, 0.135, 0.135, 0.012)
      disc(s, white, m, z, 0.07, 0.07, 0.02)
      if (k < 3) for (const [w, up] of [[0.07, 1], [0.06, -1]]) f.quad(hole, s.at(m + 0.21 - w, z - 0.17 * up, 0.012), s.at(m + 0.21 + w, z - 0.17 * up, 0.012), s.at(m + 0.21, z - 0.05 * up, 0.012))
    }
    for (const k of [-1, 1]) f.quad(hole, s.at(m0 + k * 1.52, 3.9, 0.012), s.at(m0 + k * 1.74, 3.9, 0.012), s.at(m0 + k * 1.52, 4.05, 0.012))
    wall(f, white, [l, 3.6], [l, y], foot, 3.7)
    wall(f, white, [r, y], [r, 3.6], foot, 3.7)
  }
  {
    // Between the gable and the tower: a window of three lights, and a smaller one beside the tower.
    const three: Opening = { m: 1.95, z: 1.13, wide: 1.72, high: 1.28, deep: 0.16 },
      small: Opening = { m: 5.6, z: 1.13, wide: 0.85, high: 0.9, deep: 0.16 },
      s = wall(f, white, [-7.2, 1.35], [0.1, 1.35], foot, north.crest(0), [three, small])
    pane(s, [three], 3)
    pane(s, [small])
    downspout(s, 6.95, 0, 3, gutter)
  }
  // ---- The entrance tower.
  {
    const e = h.part('tower', seen)
    const ring = rect(0.1, -0.6, 3.48, 4.25),
      upper = rect(0.22, 0.2, 3.36, 3.49),
      brim = rect(-0.03, -0.76, 3.61, 4.41)
    const cap = roof(e, tile, rect(0, 0, 3.58, 3.69), [[5.29, 0.43], [5.29, 0.44], [5.29, 0.43], [5.29, 0.44]], { over: 0.21, eaves: { under: shaded(white, -0.1), edge: gutter, deep: 0.12 } })
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % 4],
        door: Opening = { m: 1.69, z: 0.52, wide: 1.18, high: 1.72, arch: 0.59, deep: 0.3 }
      if (i === 0) {
        const s = wall(e, white, a, c, foot, 4.15, [door])
        // Cast stone round the door, drawn to a point 0.7 m over its round head, as measured on the photograph.
        const outer: Opening = { m: 1.69, z: 0.1, wide: 1.96, high: 2.1, arch: 1.34, point: true }
        const [p, q] = [cutsOf(door), cutsOf(outer)]
        const n = 24
        const line = (o: Opening, k: number): XY => {
          const at = o.m - (o.wide / 2) * Math.cos((Math.PI * k) / n)
          return [at, headAt(o, at)]
        }
        for (let k = 0; k < n; k++) e.quad(k % 4 < 2 ? stone : shaded(stone, 0.05), s.at(...line(door, k), 0.05), s.at(...line(door, k + 1), 0.05), s.at(...line(outer, k + 1), 0.05), s.at(...line(outer, k), 0.05))
        for (let k = 0; k < n; k++) e.quad(shaded(stone, -0.12), s.at(...line(outer, k), 0), s.at(...line(outer, k + 1), 0), s.at(...line(outer, k + 1), 0.05), s.at(...line(outer, k), 0.05))
        for (const [m0, m1] of [[q[0], p[0]], [p[p.length - 1], q[q.length - 1]]]) {
          s.block(stone, m0, m1, 0.1, 2.2, 0.05)
          s.block(stone, Math.min(m0, m1) - (m0 < 1 ? 0.08 : 0), Math.max(m0, m1) + (m1 > 2 ? 0.08 : 0), 1.77, 2.2, 0.07)
        }
        // The door: dark red wood round one tall pane, with a lattice in the glass.
        fill(s, door, red, -0.28)
        fill(s, door, panes.low, -0.265, 0.17)
        for (let k = -3; k <= 3; k++) for (const way of [-1, 1]) {
          const [x, z] = [1.69 + k * 0.12, 1.5]
          const [a0, a1] = [Math.max(1.3, Math.min(2.08, x - way * 0.4)), Math.max(1.3, Math.min(2.08, x + way * 0.4))]
          e.quad('#8d989a', s.at(a0, z + ((a0 - x) / way) * 1.5 - 0.01, -0.26), s.at(a1, z + ((a1 - x) / way) * 1.5 - 0.01, -0.26), s.at(a1, z + ((a1 - x) / way) * 1.5 + 0.012, -0.26), s.at(a0, z + ((a0 - x) / way) * 1.5 + 0.012, -0.26))
        }
        // An urn with a lid on a plinth to each side, and two steps between.
        for (const m of [0.42, 2.96]) {
          s.block(stone, m - 0.38, m + 0.38, foot, 0.42, 0.72)
          const [x, y] = s.at(m, 0, 0.36)
          const jar: XY[] = [[0.15, 0], [0.24, 0.16], [0.27, 0.36], [0.24, 0.52], [0.14, 0.62], [0.22, 0.66], [0.1, 0.74], [0.09, 0.84], [0.02, 1.02]]
          for (let k = 0; k + 1 < jar.length; k++) e.rod(k % 2 ? '#d3cec1' : '#c7c1b2', [x, y, 0.42 + jar[k][1]], [x, y, 0.42 + jar[k + 1][1]], jar[k][0], jar[k + 1][0], 9)
        }
        s.block(stone, 0.8, 2.58, foot, 0.5, 0.4)
        s.block(shaded(stone, -0.06), 0.78, 2.6, foot, 0.28, 0.74)
      } else if (i === 1) {
        const slots = [1.6, 2.35].map((m): Opening => ({ m, z: 1.75, wide: 0.34, high: 0.75, arch: 0.17, deep: 0.2 })),
          s = wall(e, white, a, c, foot, 4.15, slots)
        slots.forEach((o) => glazed(s, o, { frame: trim, leaves: 1, rows: 1, border: 0.05 }))
      } else wall(e, white, a, c, i === 3 ? 2.4 : foot, 4.15)
      // The skirt of tiles, and over it the set-in head with a grille of round clay pipes in each face.
      const [p, q, g, k] = [brim[i], brim[(i + 1) % 4], upper[(i + 1) % 4], upper[i]]
      slope(e, tile, [[...p, 4.17], [...q, 4.17], [...g, 4.45], [...k, 4.45]])
      tileEnds(e, tile, [...p, 4.17], [...q, 4.17], 0.3)
      ridge(e, tile, [...p, 4.19], [...k, 4.47], 0.09)
      const out = new Side(e, p, q)
      e.quad(shaded(white, -0.18), ...([out.at(0, 4.08), out.at(out.long, 4.08), [...ring[(i + 1) % 4], 4.08], [...ring[i], 4.08]] as [V, V, V, V]))
      out.pane(gutter, 0, out.long, 4.08, 4.16, -0.02)
      const w = wall(e, white, k, g, 4.4, cap.crest(i))
      for (let row = 0; row < 3; row++) for (let j = 0; j < 6; j++) {
        disc(w, '#9a4c3c', w.long / 2 + (j - 2.5) * 0.155, 4.76 + row * 0.15, 0.072, 0.072, 0.02)
        disc(w, '#3a2420', w.long / 2 + (j - 2.5) * 0.155, 4.76 + row * 0.15, 0.052, 0.052, 0.024)
      }
    })
  }
  // ---- The three turrets that carry the chimneys: rose stucco, small arched openings, a cap of tiles.
  {
    const k = h.part('turrets', pictured('photo:ast-9413', '2007-10-07', 'Two turrets and the top of a third behind the ridge, as the photograph of 2007 shows them; their places and heights are those of the lidar.'))
    for (const [x, y, from] of [[-2.64, 5.72, 4.4], [-13.27, 4.93, 4.2], [-2.25, 12.83, 2.9]]) {
      const [p, q] = [0.5, 0.6],
        ring = rect(x - p, y - q, x + p, y + q)
      ring.forEach((a, i) => {
        const c = ring[(i + 1) % 4],
          l = long(a, c),
          holes = (i % 2 ? [-0.24, 0.24] : [0]).map((d): Opening => ({ m: l / 2 + d, z: 6.08, wide: i % 2 ? 0.2 : 0.3, high: 0.26, arch: i % 2 ? 0.1 : 0.15, deep: 0.3 }))
        const s = wall(k, rose, a, c, from, 6.62, holes)
        for (const o of holes) fill(s, o, '#3f3633', -0.28)
        s.block(rose, -0.04, l + 0.04, 5.86, 5.93, 0.04)
      })
      roof(k, tile, rect(x - p - 0.14, y - q - 0.14, x + p + 0.14, y + q + 0.14), [[6.66, 0.6], [6.66, 0.6], [6.66, 0.6], [6.66, 0.6]], { over: 0.14, eaves: { under: rose, edge: rose, deep: 0.07 } })
    }
    const [x, y] = [-19.1, 11.4]
    k.box(rose, x, y, 4.7, 0.62, 0.62, 0.95)
    k.box(shaded(rose, -0.08), x, y, 5.65, 0.74, 0.74, 0.08)
  }
  // ---- The rest, estimated but for the walls that rise over the lower roofs.
  {
    const plain = (a: XY, c: XY, crest: Crest, holes: Opening[] = [], from = foot) => pane(wall(t, white, a, c, from, crest, holes), holes, 2, 2)
    plain([-14.19, 6.58], [-14.19, 2.5], middle.under([-14.19, 6.58], [-14.19, 2.5]), [], 3.6)
    plain([-7.21, 2.5], [-7.21, 6.58], middle.under([-7.21, 2.5], [-7.21, 6.58]), [], 3.6)
    plain([-7.21, 6.58], [-14.19, 6.58], middle.under([-7.21, 6.58], [-14.19, 6.58]), ordinary([1.6, 3.5, 5.4], 4.55, 0.9, 0.8), 3.9)
    plain([-19.5, 6.4], [-19.5, 15], high.under([-19.5, 6.4], [-19.5, 15]), [], 3)
    plain([-19.4, 15], [-22.3, 15], 3.44)
    plain([-22.3, 15], [-22.3, 2.6], high.under([-22.3, 15], [-22.3, 2.6]), [], 3)
    plain([-26.95, 15.5], [-26.95, 4.3], end.under([-26.95, 15.5], [-26.95, 4.3]), ordinary([2.4, 5.6, 8.8], 0.95, 1.1, 1.3))
    plain([-21.3, 15.5], [-26.95, 15.5], end.crest(2), ordinary([1.6, 3.8], 0.95, 1.1, 1.3))
    plain([-21.3, 15], [-21.3, 15.5], 3.4)
    plain([-14.24, 6.58], [-14.24, 10.25], south.under([-14.24, 6.58], [-14.24, 10.25]), [], 2.4)
    plain([-7.2, 10.25], [-7.2, 6.58], north.under([-7.2, 10.25], [-7.2, 6.58]), [], 2.4)
    plain([0.15, 15.2], [-3.65, 15.2], lean.under([0.15, 15.2], [-3.65, 15.2]))
    plain([-3.65, 15.2], [-3.65, 14.93], 3)
    plain([-17.15, 10.2], [-17.15, 15.05], wing.crest(1), ordinary([1.6, 3.4], 0.95, 0.9, 1.3))
    plain([-17.15, 15.05], [-20.95, 15.05], wing.under([-17.15, 15.05], [-20.95, 15.05]), ordinary([1.9], 0.95, 1.2, 1.3))
    plain([-13.8, 10.25], [-17.2, 10.25], south.crest(2), ordinary([1.6], 0.2, 1.5, 2.1))
    plain([-7.2, 10.27], [-13.85, 10.27], low.crest(2), ordinary([1.4, 3.3, 5.2], 0.2, 1.5, 2))
    plain([-7.2, 14.95], [-7.2, 10.2], rear.crest(3), ordinary([1.4, 3.4], 0.2, 1.2, 2.1))
    plain([-3.35, 14.95], [-7.2, 14.95], rear.under([-3.35, 14.95], [-7.2, 14.95]), ordinary([1.9], 0.95, 1.2, 1.3))
    plain([0.35, 4], [0.35, 8.4], north.under([0.35, 4], [0.35, 8.4]), ordinary([2.6], 1, 1, 1.2))
    // The flat part to the north, behind its low white parapet, and the two sheds after it.
    t.slab(white, rect(0.08, 8.4, 0.66, 12.7), foot, 4.15)
    level(t, h.deck, rect(-3.3, 10, 0.1, 12.7), 3.33)
    beam(t, white, [-3.05, 12.68, 3.3], [0.1, 12.68, 3.3], 0.22, 0, 0.24)
    plain([0.15, 12.7], [0.15, 19.02], [[0, 2.72], [2.5, 2.72], [2.55, 2.24], [6.32, 2.24]], ordinary([1.3, 4.2], 0.95, 0.9, 1.1))
    plain([-3.1, 18.9], [-3.1, 15.2], shed.under([-3.1, 18.9], [-3.1, 15.2]))
    plain([-2.5, 18.9], [-3.1, 18.9], shed.under([-2.5, 18.9], [-3.1, 18.9]))
    // The back building: the photograph has its end toward the street, with a pair of lights below and a small one above.
    const s = wall(t, white, [-2.55, 19], [6.2, 19], foot, annex.under([-2.55, 19], [6.2, 19]), [{ m: 7.5, z: 0.95, wide: 1.35, high: 1.3 }, { m: 5.7, z: 3.1, wide: 0.75, high: 0.6 }])
    pane(s, [{ m: 7.5, z: 0.95, wide: 1.35, high: 1.3 }, { m: 5.7, z: 3.1, wide: 0.75, high: 0.6 }], 2)
    plain([6.2, 19], [6.2, 25.62], annex.crest(1), ordinary([1.8, 4.6], 0.95, 1.1, 1.3))
    plain([6.2, 25.62], [-2.55, 25.62], annex.under([6.2, 25.62], [-2.55, 25.62]), ordinary([2, 4.4, 6.8], 0.95, 1.1, 1.3))
    plain([-2.55, 25.62], [-2.55, 19], annex.crest(3), ordinary([2, 4.6], 0.95, 1.1, 1.3))
  }
  h.machines((at) => (at[0] > -3.2 && at[0] < 0.1 && at[1] > 10 && at[1] < 12.7 ? 3.33 : undefined))
  h.light([1.06, 1.06, 1.08], undefined, [rose])
}

/** A white sill that climbs with the foot of a raking window, its lower end rounded off. */
function rakedSill(s: Side, o: Opening, color: string, past = 0.16, high = 0.12, proud = 0.13) {
  const [l, r] = [o.m - o.wide / 2 - past, o.m + o.wide / 2 + past],
    at = (m: number, z: number, out: number) => s.at(m, footAt(o, m) + z, out)
  s.t.quad(color, at(l, -high, proud), at(r, -high, proud), at(r, 0, proud), at(l, 0, proud))
  s.t.quad(color, at(l, 0, 0), at(r, 0, 0), at(r, 0, proud), at(l, 0, proud))
  s.t.quad(shaded(color, -0.25), at(l, -high, 0), at(r, -high, 0), at(r, -high, proud), at(l, -high, proud))
  for (const m of [l, r]) s.t.quad(shaded(color, -0.1), at(m, -high, 0), at(m, -high, proud), at(m, 0, proud), at(m, 0, 0))
  plate(s, color, l + 0.02, footAt(o, l) - high * 0.75, 0.17, 0.17, proud + 0.02, 8)
}
/** An iron post of two thin bars with scrollwork between, from a floor to the roof over it. */
function ironPost(t: Tools, [x, y]: XY, [dx, dy]: XY, z0: number, z1: number, wide = 0.26) {
  const at = (k: number, z: number): V => [x + dx * k, y + dy * k, z]
  for (const k of [0, wide]) t.rod(iron, at(k, z0), at(k, z1), 0.016, 0.016, 4)
  const n = Math.round((z1 - z0) / 0.32)
  for (let i = 0; i < n; i++) {
    const [lo, hi] = [z0 + ((z1 - z0) * i) / n, z0 + ((z1 - z0) * (i + 1)) / n],
      mid = (lo + hi) / 2
    for (const [p, q] of [[[wide / 2, lo], [wide * 0.85, mid]], [[wide * 0.85, mid], [wide / 2, hi]], [[wide / 2, hi], [wide * 0.15, mid]], [[wide * 0.15, mid], [wide / 2, lo]]] as [XY, XY][]) t.rod(iron, at(...p), at(...q), 0.011, 0.011, 3)
  }
}
/** A clay box of green and red flowers. */
function flowers(t: Tools, x: number, y: number, z: number, long: number) {
  t.box('#b4604a', x, y, z, long, 0.26, 0.24)
  t.box('#5b7a40', x, y, z + 0.24, long * 0.92, 0.3, 0.16)
  for (let i = 0; i < 4; i++) t.box('#c3473c', x + long * (i / 4 - 0.375), y + (i % 2 ? 0.05 : -0.07), z + 0.37, 0.1, 0.12, 0.08)
}

// ---------------------------------------------------------------------------------------------------------------------
// The house with the angled wings, 1927 (city-378187).
//
// Two ranges meet at a blunt angle, and where they meet a gable with the front door looks at the corner of two streets.
// One photograph of January 2007 shows it from there. x runs along the eastern range, y back from the street.
export const angledHouse = 'city-378187'
function drawAngledHouse(model: Model, id: number, tint: Tint, b: SceneBuilding) {
  const seen = pictured('photo:ast-9418', '2007-01-15', 'The gable with its arched door, raking windows and deep eaves, the iron balcony under the carried-out roof and the room at the end with its terrace, as the photograph of 2007 shows them.')
  const h = new House(model, id, b, tint, { at: [31.91, -383.23], facing: 154 }, measured('Eaves, ridges, flat parts, lean-tos and the chimney by the lidar.'), { finish: { '#6e2427': 'wood', '#41332f': 'wood', '#a9673f': 'metal' } })
  const { wall: cream, trim, tile } = h
  const eaves: Eaves = { under: trim, edge: trim, deep: 0.16, brackets: [0.62, 0.09, 0.12, trim] },
    boards: Eaves = { under: trim, edge: trim, deep: 0.2 }
  const t = h.part('house')
  /** Where the three ridges meet, and the directions of the western range (along it, and back from the street) and of the gable (toward the street, and to its right). */
  const [px, py] = [5.27, 2.8],
    west = (along: number, back: number): XY => [px - 0.7 * along + 0.714 * back, py + 0.714 * along + 0.7 * back],
    out = (along: number, right: number): XY => [px - 0.478 * along + 0.878 * right, py - 0.878 * along - 0.478 * right]
  // ---- The roofs.
  const east = roof(t, tile, rect(px, -1.05, 15.45, 6.6), [[6.25, 0.405], 0, [6.42, 0.4], 0], { over: [0.6, 0.45, 0.6, 0], eaves, hid: [3], gaps: { 0: [8.7 - px, 12.6 - px] } })
  const range = roof(t, tile, [west(11.05, -3.65), west(0, -3.65), west(0, 3.75), west(11.05, 3.75)], [[6.38, 0.403], 0, [6.33, 0.405], 0], { over: [0.65, 0, 0.65, 0.65], eaves, hid: [1] })
  const gable = roof(t, tile, [out(5.35, -3.3), out(5.35, 3.25), out(0, 3.25), out(0, -3.3)], [0, [6.44, 0.434], 0, [6.42, 0.434]], { over: 0, eaves: boards, hid: [2] })
  level(t, h.deck, [[13.15, 6.3], [13.15, 9.45], [8.15, 9.8], [4.5, 13.4], [1.7, 11.1], [6.6, 5.7]], 6.52)
  // The boards under the deep eaves of the gable, following the slope of the roof, and the timbers that carry them.
  {
    const lay = (a: XY, c: XY, d: XY, e: XY) => t.quad(shaded(trim, -0.14), ...([a, c, d, e].map((p): V => [...p, gable.at(p) - 0.19]) as [V, V, V, V]))
    lay(out(5.33, -3.28), out(5.33, 0), out(0, 0), out(0, -3.28))
    lay(out(5.33, 0), out(5.33, 3.23), out(0, 3.23), out(0, 0))
    // Five timbers carry them. A broad white board closes the edge, and the ends of three timbers stand out under it: one at
    // the peak and one near the foot of each slope.
    const hang = (r: number, lo: number, hi: number, from: number, to: number, wide: number) => beam(t, trim, [...out(from, r), gable.at(out(5, r)) + lo], [...out(to, r), gable.at(out(5, r)) + lo], wide, 0, hi - lo, true)
    for (const r of [-1.35, 1.6]) hang(r, -0.38, -0.19, 5.3, 3.4, 0.16)
    // They are as deep as the board and half as much again, and stand close against it, so that board and ends read as one.
    for (const r of [-3.02, 0, 2.97]) {
      hang(r, -0.6, -0.03, 5.66, 3.4, 0.32)
      t.quad(trim, ...(([[-0.16, -0.6], [0.16, -0.6], [0.16, -0.03], [-0.16, -0.03]] as XY[]).map(([k, z]): V => [...out(5.66, r + k), gable.at(out(5, r)) + z]) as [V, V, V, V]))
    }
    for (const [r0, r1] of [[-3.36, 0], [0, 3.31]]) {
      const edge = (away: number, r: number, z: number): V => [...out(away, r), gable.at(out(5, Math.max(-3.28, Math.min(3.23, r)))) + z]
      t.quad(trim, edge(5.5, r0, -0.38), edge(5.5, r1, -0.38), edge(5.5, r1, -0.03), edge(5.5, r0, -0.03))
      t.quad(trim, edge(5.5, r0, -0.03), edge(5.5, r1, -0.03), edge(5.36, r1, -0.03), edge(5.36, r0, -0.03))
      t.quad(shaded(trim, -0.25), edge(5.5, r0, -0.38), edge(5.5, r1, -0.38), edge(5.36, r1, -0.38), edge(5.36, r0, -0.38))
      const r = r0 || r1
      t.quad(trim, edge(5.5, r, -0.38), edge(5.36, r, -0.38), edge(5.36, r, -0.03), edge(5.5, r, -0.03))
    }
    // The tails of the rafters along the two eaves, up against the boards.
    for (let k = 0; k < 7; k++) for (const [r, i] of [[3.2, 1], [-3.25, -1]]) beam(t, trim, [...out(4.9 - k * 0.62, r), gable.at(out(4.9 - k * 0.62, r)) - 0.3], [...out(4.9 - k * 0.62, r - i * 1.2), gable.at(out(4.9 - k * 0.62, r - i * 1.2)) - 0.3], 0.09, 0, 0.12, true)
  }

  // ---- The gable and its front door.
  const f = h.part('street front', seen)
  {
    // The wall turns the corner in a curve.
    const curve: XY[] = [[2.2, 1.55], [2.68, -1.2], [2.8, -1.75], [3.12, -2.2], [3.6, -2.5], [4.15, -2.63]]
    const crest = (a: XY, c: XY) => gable.under(a, c, 0.18)
    for (let i = 0; i + 1 < curve.length; i++) wall(f, cream, curve[i], curve[i + 1], foot, crest(curve[i], curve[i + 1]))
    const [a, c] = [curve[curve.length - 1], [7.95, -0.45] as XY],
      l = long(a, c),
      door: Opening = { m: l - 1.05, z: 0.14, wide: 1.42, high: 1.75, arch: 0.71, deep: 0.45 },
      stair: Opening = { m: l - 0.88, z: 4.28, wide: 0.66, high: 0.82, arch: 0.33, rake: 0.34, deep: 0.16 },
      lower: Opening = { m: 1.05, z: 2.45, wide: 0.52, high: 0.86, arch: 0.26, rake: 0.36, deep: 0.16 }
    const s = wall(f, cream, a, c, foot, crest(a, c), [door, stair, lower])
    for (const o of [stair, lower]) {
      glazed(s, o, { frame: trim, leaves: 1, cols: 3, rows: 4 })
      // The upright and the level bars that a raking window has here as well.
      for (let k = 1; k < 4; k++) s.pane(trim, o.m - o.wide / 2 + 0.07, o.m + o.wide / 2 - 0.07, o.z + 0.2 + k * 0.24, o.z + 0.23 + k * 0.24, -0.125)
      for (const k of [-0.5, 0.5]) s.pane(trim, o.m + (k * o.wide) / 3 - 0.014, o.m + (k * o.wide) / 3 + 0.014, footAt(o, o.m + (k * o.wide) / 3) + 0.05, headAt(o, o.m + (k * o.wide) / 3) - 0.06, -0.12)
      molded(s, { ...o, z: o.z + 0.2, high: o.high - 0.2, rake: 0 }, trim, 0.11, 0.05)
      rakedSill(s, o, trim)
    }
    plate(s, trim, 1.08, 5.18, 0.72, 0.76, 0.06, 18)
    plate(s, panes.low, 1.08, 5.18, 0.5, 0.54, 0.065, 16)
    for (const k of [-1, 1]) f.quad(trim, s.at(0.9, 5.18 - k * 0.19, 0.075), s.at(0.93, 5.18 - k * 0.21, 0.075), s.at(1.26, 5.18 + k * 0.19, 0.075), s.at(1.23, 5.18 + k * 0.21, 0.075))
    // The door: dark red planks and a carved panel, deep in a broad ring of white stone.
    fill(s, door, '#6e2427', -0.43)
    for (let k = -3; k <= 3; k++) s.pane(shaded('#6e2427', -0.3), door.m + k * 0.19 - 0.008, door.m + k * 0.19 + 0.008, 0.2, 2.1, -0.425)
    fill(s, { m: door.m, z: 1.1, wide: 0.74, high: 0.55, arch: 0.37 }, shaded('#6e2427', 0.12), -0.42)
    plate(s, shaded('#6e2427', -0.35), door.m, 1.72, 0.34, 0.42, -0.41, 10)
    molded(s, door, trim, 0.31, 0.1)
    s.block('#c6bca6', door.m - 1.2, door.m + 1.2, foot, 0.13, 0.95)
    lantern(f, iron, ...(s.at(door.m - 1.32, 2.15, 0.2) as [number, number, number]), 0.36)
  }
  // ---- The eastern range: leaded windows below, the balcony in iron, and the room at the end.
  {
    const u = 7.75,
      square = (m: number): Opening => ({ m, z: 0.92, wide: 0.92, high: 1.42 }),
      three: Opening = { m: 3.15, z: 0.86, wide: 1.95, high: 1.6 },
      door: Opening = { m: 2.6, z: 3.36, wide: 0.78, high: 2.12, deep: 0.2 },
      up: Opening = { m: 5.85, z: 4.25, wide: 1.9, high: 1.3 }
    const s = wall(f, cream, [u, -0.45], [15, -0.45], foot, east.crest(0), [square(0.95), three, square(5.75), door, up])
    const leads = (lo: number, hi: number, l: number, r: number) => {
      const lead = '#8b9698'
      for (let m = l + 0.11; m < r - 0.04; m += 0.115) s.pane(lead, m - 0.007, m + 0.007, lo, hi, -0.13)
      for (let z = lo + 0.11; z < hi - 0.04; z += 0.115) s.pane(lead, l, r, z - 0.007, z + 0.007, -0.128)
    }
    for (const m of [0.95, 5.75]) {
      const o = square(m)
      glazed(s, o, { frame: trim, leaves: 1, rows: 1, transom: 1.6 })
      leads(1.66, 2.26, m - 0.38, m + 0.38)
      // White curtains in the lower light, a hood of white stucco over the window.
      s.pane('#dfe0dc', m - 0.38, m + 0.38, 1, 1.54, -0.14)
      s.block(trim, m - 0.68, m + 0.68, 2.42, 2.68, 0.13)
      s.t.quad(shaded(trim, -0.25), s.at(m - 0.68, 2.42), s.at(m + 0.68, 2.42), s.at(m + 0.68, 2.42, 0.13), s.at(m - 0.68, 2.42, 0.13))
    }
    glazed(s, three, { frame: trim, leaves: 3, rows: 1, border: 0.12 })
    for (let k = -1; k <= 1; k++) leads(1, 2.32, three.m + k * 0.57 - 0.24, three.m + k * 0.57 + 0.24)
    s.block(trim, three.m - 1.15, three.m + 1.15, 2.48, 2.72, 0.06)
    sill(s, three.m - 1.1, three.m + 1.1, 0.86, trim, 0.1, 0.12)
    glazed(s, door, { frame: '#41332f', leaves: 1, cols: 3, rows: 4, panel: 0.35, border: 0.1 })
    glazed(s, up, { frame: trim, leaves: 3, rows: 2, border: 0.1 })
    s.block(trim, up.m - 1.12, up.m + 1.12, 5.62, 5.8, 0.18)
    sill(s, up.m - 1.02, up.m + 1.02, up.z, trim, 0.1, 0.11)
    // The balcony: a thick white slab, iron posts up to the roof, which is carried out over it.
    const [l, r, deep, floor] = [1.4, 4.85, 1.15, 3.32]
    s.block(trim, l, r, floor - 0.12, floor, deep + 0.05)
    s.block(trim, l + 0.06, r - 0.06, floor - 0.42, floor - 0.12, deep - 0.03)
    f.quad(shaded(trim, -0.28), s.at(l, floor - 0.42), s.at(r, floor - 0.42), s.at(r, floor - 0.42, deep), s.at(l, floor - 0.42, deep))
    for (const m of [l + 0.3, r - 0.3]) bracket(s, cream, m, 0.24, floor - 0.42, 0.7, 0.55)
    ironRail(f, iron, [s.at(l + 0.06, floor, 0), s.at(l + 0.06, floor, deep), s.at(r - 0.06, floor, deep), s.at(r - 0.06, floor, 0)], 0.95, 0.125, 'diamonds')
    const v = -0.45 - deep
    for (const [x, way] of [[u + l + 0.06, 1], [u + r - 0.06, -1]]) {
      ironPost(f, [x, v], [way, 0], floor, 5.82)
      ironPost(f, [x, v], [0, 1], floor, 5.82)
      // Scrolls that spring from the post along the eave.
      for (let i = 0; i < 5; i++) {
        const on = (k: number): V => [x + way * (0.26 + 0.62 * (k / 5)), v, 5.35 + 0.42 * Math.sin((k / 5) * (Math.PI / 2))]
        f.rod(iron, on(i), on(i + 1), 0.013, 0.013, 3)
      }
    }
    beam(f, trim, [u + l - 0.4, v, 5.8], [u + r + 0.1, v, 5.8], 0.12, 0, 0.12, true)
    roof(f, tile, rect(8.7, -1.72, 12.6, -1.05), [[5.98, 0.405], 0, 0, 0], { over: [0.1, 0, 0, 0], eaves: { under: trim, edge: trim, deep: 0.13 }, hid: [2] })
    f.quad(shaded(trim, -0.1), [8.75, -1.68, 5.86], [12.55, -1.68, 5.86], [12.55, -0.45, 6.06], [8.75, -0.45, 6.06])
    for (let k = 0; k < 7; k++) f.box(trim, 8.95 + k * 0.56, -1.76, 5.84, 0.09, 0.14, 0.11)
    flowers(f, u + 3.7, v + 0.2, floor + 0.01, 0.75)
  }
  {
    const ring = rect(15, -0.45, 17.75, 6.55),
      arch: Opening = { m: 1.6, z: 0.82, wide: 1.66, high: 0.98, arch: 0.83, deep: 0.38 },
      sides4 = flatRoofed(f, cream, ring, 3.3, 3.42, h.deck, trim, { 0: [arch], 1: [{ ...arch, m: 2 }, { ...arch, m: 4.9 }], 2: ordinary([1.3], 1, 1.1, 1.3) }, [3])
    // A round arch open to the street, the frame of another behind it; the two to the side are estimated after it.
    for (const [s, o] of [[sides4[0], arch], [sides4[1], { ...arch, m: 2 }], [sides4[1], { ...arch, m: 4.9 }]] as [Side, Opening][]) {
      fill(s, o, '#4a4f4f', -0.36)
      molded(s, within(o, 0.16), trim, 0.09, -0.3, true, -0.35)
      fill(s, within(o, 0.16), panes.low, -0.34)
      sill(s, o.m - 0.95, o.m + 0.95, o.z, trim, 0.06, 0.1)
    }
    glazed(sides4[2], ordinary([1.3], 1, 1.1, 1.3)[0], { frame: trim, rows: 3 })
    for (const i of [0, 1, 2]) {
      const s = sides4[i]
      s.block(trim, -0.09, s.long + 0.09, 3.14, 3.28, 0.09)
      s.block(trim, -0.14, s.long + 0.14, 3.28, 3.42, 0.14)
      f.quad(shaded(trim, -0.25), s.at(-0.09, 3.14), s.at(s.long + 0.09, 3.14), s.at(s.long + 0.09, 3.14, 0.09), s.at(-0.09, 3.14, 0.09))
    }
    // The rail stands at the edge and closes all three sides.
    const e = (p: XY): V => [...p, 3.42]
    ironRail(f, iron, [e([15.05, -0.4]), e([17.7, -0.4]), e([17.7, 6.5]), e([15.05, 6.5])], 0.92, 0.13, 'diamonds')
    flowers(f, 16.6, -0.12, 3.43, 0.7)
    flowers(f, 17.45, 1.5, 3.43, 0.28)
  }

  // ---- The western range and the sides that the photograph does not reach.
  {
    const plain = (a: XY, c: XY, crest: Crest, holes: Opening[] = [], from = foot) => {
      const s = wall(t, cream, a, c, from, crest, holes)
      for (const o of holes) {
        glazed(s, o, { frame: trim, leaves: 2, rows: 3, panel: o.z < 0.5 ? 0.12 : 0 })
        if (o.z > 0.6) sill(s, o.m - o.wide / 2 - 0.1, o.m + o.wide / 2 + 0.1, o.z, trim, 0.1, 0.11)
      }
      return s
    }
    // Two of its windows and the small bay under a copper roof are in the photograph, seen from the side.
    const s = plain(west(10.4, -3), [2.2, 1.55], range.crest(0), [...ordinary([2, 4.6, 6.9], 4.2, 0.95, 1.5), ...ordinary([2, 4.6], 0.95, 1.05, 1.5)])
    s.block(trim, 6.2, 7.6, 0.75, 2.344, 0.5)
    for (const k of [0, 1, 2]) s.pane(panes.low, 6.3 + k * 0.44, 6.63 + k * 0.44, 1.05, 2.15, 0.51)
    f.quad('#a9673f', s.at(6.1, 2.35, 0.6), s.at(7.7, 2.35, 0.6), s.at(7.45, 2.78, 0), s.at(6.35, 2.78, 0))
    for (const [m, k] of [[6.1, 6.35], [7.7, 7.45]]) f.quad('#a9673f', s.at(m, 2.35, 0.6), s.at(m, 2.35, 0), s.at(k, 2.78, 0))
    f.quad(shaded('#a9673f', -0.3), s.at(6.1, 2.35), s.at(7.7, 2.35), s.at(7.7, 2.35, 0.6), s.at(6.1, 2.35, 0.6))
    const [a, c] = [west(10.4, 3.1), west(10.4, -3)]
    plain(a, c, range.under(a, c), ordinary([1.6, 4.5], 4.2, 0.95, 1.4))
    plain([1.95, 11.3], a, range.crest(2), ordinary([1], 4.3, 0.8, 1.1))
    // The low part at its end, flat under a white edge.
    const low = [west(12.75, -2.85), west(10.4, -2.85), west(10.4, 2.2), west(12.75, 2.2)]
    const g = flatRoofed(t, cream, low, 3.32, 3.46, h.deck, trim, { 0: ordinary([1.2], 1, 1.1, 1.3), 2: ordinary([1.2], 1, 1.1, 1.3), 3: ordinary([1.5, 3.6], 1, 1.1, 1.3) }, [1])
    for (const [i, at] of [[0, [1.2]], [2, [1.2]], [3, [1.5, 3.6]]] as [number, number[]][]) {
      for (const o of ordinary(at, 1, 1.1, 1.3)) glazed(g[i], o, { frame: trim, rows: 3 })
      g[i].block(trim, -0.08, g[i].long + 0.08, 3.22, 3.46, 0.08)
    }
    // The end of the eastern range over the terrace, and the back.
    plain([15, -0.45], [15, 6], east.under([15, -0.45], [15, 6]), [{ m: 2.2, z: 3.44, wide: 0.95, high: 2.1 }, ...ordinary([4.6], 4.25, 0.9, 1.3)])
    plain([15, 6], [13.1, 6], east.crest(2))
    plain([13.1, 5.9], [13.1, 9.42], 6.6, ordinary([1.9], 4.6, 0.9, 1.2))
    plain([13.1, 9.42], [8.15, 9.76], 6.6, ordinary([1.3, 3.6], 4.95, 0.95, 1.1))
    plain([8.15, 9.76], [4.5, 13.35], 6.6, ordinary([1.4, 3.6], 4.95, 0.95, 1.1))
    plain([4.5, 13.35], [1.8, 11.15], 6.6, ordinary([1.7], 4.6, 0.9, 1.2))
    parapet(t, [[13.1, 6.4], [13.1, 9.42], [8.15, 9.76], [4.5, 13.35], [1.8, 11.15]], 6.52, 6.66, trim, cream, 0.18, true)
    // The lean-tos under tiles along the back.
    const lean = roof(t, tile, rect(5.7, 9.6, 14.4, 15.8), [0, 0, [2.6, 0.295], 0], { over: [0, 0.3, 0.4, 0], eaves: { under: trim, edge: trim, deep: 0.14 }, hid: [0, 3] })
    plain([14.1, 9.4], [14.1, 15.4], lean.under([14.1, 9.4], [14.1, 15.4]), ordinary([3.6], 0.95, 1.2, 1.2))
    plain([14.1, 15.4], [9.5, 15.4], lean.crest(2), ordinary([1.3, 3.3], 0.2, 1.4, 2))
    const wing = roof(t, tile, [[9.92, 15.82], [7.09, 18.65], [2.87, 14.41], [5.75, 11.6]], [[2.56, 0.3], 0, 0, 0], { over: [0.4, 0.3, 0, 0], eaves: { under: trim, edge: trim, deep: 0.14 }, hid: [2, 3] })
    plain(wing.walls[0], wing.walls[1], wing.crest(0), ordinary([2], 0.2, 1.5, 2))
    plain(wing.walls[1], wing.walls[2], wing.under(wing.walls[1], wing.walls[2]), ordinary([2.6], 0.95, 1.2, 1.2))
    const nook = roof(t, tile, [[2.95, 14.5], [0.95, 12.5], [2.05, 11.4], [4.05, 13.4]], [[3.3, 0.43], 0, 0, 0], { over: [0.3, 0.2, 0, 0], eaves: { under: trim, edge: trim, deep: 0.12 }, hid: [2, 3] })
    plain(nook.walls[0], nook.walls[1], nook.crest(0), ordinary([1.3], 0.2, 0.95, 2.05))
    plain(nook.walls[1], nook.walls[2], nook.under(nook.walls[1], nook.walls[2]))
    const step = roof(t, tile, rect(13, 6, 14.65, 9.5), [0, [3.05, 0.33], 0, 0], { over: [0, 0.3, 0, 0], eaves: { under: trim, edge: trim, deep: 0.12 }, hid: [0, 2, 3] })
    plain([14.35, 5.98], [14.35, 9.5], step.crest(1), ordinary([2], 0.2, 0.95, 2.05))
    plain([14.35, 9.5], [14.08, 9.5], 2.95)
  }
  // ---- The chimney over the back of the eastern range.
  {
    const ring = rect(9.2, 5.35, 10.5, 6.2)
    hoop(t, cream, ring, 6, ring, 8.5)
    t.slab(trim, grown(ring, 0.09), 8.5, 8.64)
    t.slab(cream, grown(ring, -0.06), 8.64, 8.78)
    level(t, '#3a352f', grown(ring, -0.16), 8.785)
  }
  // ---- The iron fence between cream piers, the gate with its lanterns, the fountain and the open pavilion on the lawn.
  {
    const g = h.part('fence', { ...pictured('photo:ast-9418', '2007-01-15', 'The black iron fence between cream piers and the gate with two lanterns as the photograph of 2007 shows them; the piers stand where their white caps are in the aerial of 2023.'), confidence: 'interpreted' })
    const at = (list: XY[]) => list.map(([x, z]) => h.into(x, z))
    const pier7 = (p: XY, lit = false) => pier(g, cream, trim, p, 1.62, 0.56, lit)
    const fence = (list: XY[], bends: number[] = []) => {
      const line = at(list)
      line.forEach((p, i) => (bends.includes(i) ? g.box(iron, p[0], p[1], foot, 0.08, 0.08, 1.75) : undefined))
      for (let i = 0; i + 1 < line.length; i++) {
        const [p, q] = [line[i], line[i + 1]],
          l = long(p, q),
          [k0, k1] = [bends.includes(i) ? 0 : 0.29 / l, bends.includes(i + 1) ? 1 : 1 - 0.29 / l]
        ironRail(g, iron, [[...mix(p, q, k0), 0.1], [...mix(p, q, k1), 0.1]], 1.3, 0.17, 'rings')
        if (l > 3.5) for (const k of [1 / 3, 2 / 3]) g.box(iron, ...mix(p, q, k), foot, 0.07, 0.07, 1.75)
      }
    }
    fence([[24, -382.4], [26.1, -379.3], [30.9, -379.65], [35.6, -380.15], [40.4, -380.85]])
    fence([[43.3, -381.3], [48.2, -382.15], [53.2, -383.35], [55.05, -385.2], [55.9, -387.9], [56.3, -392.9], [56.6, -398], [57, -403.2], [57.3, -408.3]], [3])
    fence([[14.7, -379], [18.7, -382.3]])
    const lit: XY[] = [[40.4, -380.85], [43.3, -381.3], [18.7, -382.3], [22.5, -382.4]]
    for (const p of at([[24, -382.4], [26.1, -379.3], [30.9, -379.65], [35.6, -380.15], [48.2, -382.15], [53.2, -383.35], [55.9, -387.9], [56.3, -392.9], [56.6, -398], [57, -403.2], [57.3, -408.3], [14.7, -379]])) pier7(p)
    for (const p of at(lit)) pier7(p, true)
    const [a, c] = at(lit),
      l = long(a, c)
    for (const [k0, k1, up] of [[0.3 / l, 0.5 - 0.02 / l, 1], [0.5 + 0.02 / l, 1 - 0.3 / l, -1]]) {
      ironRail(g, iron, [[...mix(a, c, k0), 0.08], [...mix(a, c, k1), 0.08]], 1.3, 0.14, 'rings')
      // The top of the two leaves rises in one curve toward the middle.
      for (let i = 0; i < 5; i++) {
        const on = (k: number): V => [...mix(a, c, k0 + ((k1 - k0) * k) / 5), 1.36 + 0.3 * Math.sin(((up > 0 ? k : 5 - k) / 5) * (Math.PI / 2))]
        g.rod(iron, on(i), on(i + 1), 0.02, 0.02, 4)
      }
    }
    const yard = h.part('fountain and pavilion', measured('A round basin with a figure in it, and an open ring of posts, by the aerial of 2023 and the lidar of 2025; what the figure is they do not tell.'))
    const [fx, fy] = h.into(44.9, -385.8)
    const round = (x: number, y: number, r: number, n = 16): XY[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i * 2 * Math.PI) / n), y + r * Math.sin((i * 2 * Math.PI) / n)])
    yard.slab('#d9d3c4', round(fx, fy, 1.55), foot, 0.1)
    hoop(yard, '#e4dfd2', round(fx, fy, 1.15), 0.1, round(fx, fy, 1.15), 0.48)
    hoop(yard, '#e4dfd2', round(fx, fy, 1.15), 0.48, round(fx, fy, 0.95), 0.48)
    level(yard, '#5f7f80', round(fx, fy, 0.95), 0.38)
    urn(yard, '#e4dfd2', fx, fy, 0.38, 1)
    yard.rod('#e4dfd2', [fx, fy, 1.36], [fx, fy, 1.44], 0.62, 0.68, 12)
    urn(yard, '#e4dfd2', fx, fy, 1.44, 0.8)
    const [gx, gy] = h.into(49.85, -395.1)
    const ring8 = round(gx, gy, 1.35, 8)
    level(yard, '#a58d76', round(gx, gy, 1.5, 8), 0.06)
    ring8.forEach(([x, y], i) => {
      yard.box(trim, x, y, foot, 0.13, 0.13, 3.35 - foot)
      const q = ring8[(i + 1) % 8]
      beam(yard, trim, [x, y, 3.35], [...q, 3.35], 0.22, -0.02, 0.2, true)
    })
  }
  h.machines((at) => Math.max(0, east.at(at), range.at(at)) && Math.max(at[0] > 6 ? east.at(at) : 0, at[0] <= 6 ? range.at(at) : 0) - 0.03)
  h.light([1.06, 1.06, 1.08])
}

// ---------------------------------------------------------------------------------------------------------------------
// The low white house, 1925 (city-772073).
//
// One photograph of January 2007 shows its long front under a strip of tiles, with the slab of white stucco that stands
// up over the roof and the carved panel round the door. x runs from the south corner to the north one, y back from the street.
export const whiteHouse = 'city-772073'
function drawWhiteHouse(model: Model, id: number, tint: Tint, b: SceneBuilding) {
  const seen = pictured('photo:ast-9411', '2007-01-15', 'The front as the photograph of 2007 shows it. Fronds hide the left third of the carved panel: its left pilaster, shield and finial are drawn as the pair of the right ones. A shrub hides the foot of the pierced square and most of the arched window.')
  const h = new House(model, id, b, tint, { at: [-129.35, -1363.4], facing: 92.3 }, measured('The tiled strip, the decks, their parapets and the slab over the roof by the lidar.'))
  const { wall: white, trim, tile } = h
  const t = h.part('house')
  // ---- The strip of tiles along the front: one slope, its eave 0.4 m farther out from the middle of the house on.
  const eaves: Eaves = { under: trim, edge: trim, deep: 0.06 },
    slant = 0.358,
    top = 4.9,
    z = (y: number) => top - slant * (3.3 - y)
  const left = roof(t, tile, rect(-0.12, 0.17, 7.05, 3.3), [[z(0.17), slant], 0, 0, 0], { over: [0.3, 0, 0, 0.12], eaves, hid: [1, 2] })
  roof(t, tile, rect(7.05, -0.45, 8.6, 3.3), [[z(-0.45), slant], 0, 0, 0], { over: [0.35, 0, 0, 0.12], eaves, hid: [1, 2] })
  roof(t, tile, rect(8.6, 0.4, 14.1, 3.3), [[z(0.4), slant], 0, 0, 0], { over: 0, eaves, hid: [0, 1, 2, 3] })
  const right = roof(t, tile, rect(14.1, -0.45, 17.85, 3.3), [[z(-0.45), slant], 0, 0, 0], { over: [0.35, 0.12, 0, 0], eaves, hid: [2, 3] })
  roof(t, tile, rect(13.72, -0.45, 14.1, -0.16), [[z(-0.45), slant], 0, 0, 0], { over: [0.29, 0, 0, 0], eaves, hid: [1, 2] })
  // ---- The flat roofs behind it, white, each at its own height and level all along.
  const lid = '#e4e4e1'
  const low = flatRoofed(t, white, rect(0, 3.3, 17.73, 10.35), 4.25, 4.62, lid, trim, { 3: ordinary([2.2, 5], 1, 1, 1.35), 2: ordinary([13, 15.6], 1, 1, 1.35), 1: ordinary([2, 5], 1, 1, 1.35) }, [0])
  hoop(t, trim, [[17.77, 3.31], [-0.04, 3.31]], 4.2, [[17.77, 3.31], [-0.04, 3.31]], top, true)
  t.quad(trim, [-0.04, 3.3, top], [17.77, 3.3, top], [17.77, 3.5, top], [-0.04, 3.5, top])
  t.quad(white, [17.77, 3.5, top], [17.77, 3.5, 4.2], [-0.04, 3.5, 4.2], [-0.04, 3.5, top])
  for (const x of [-0.04, 17.77]) t.quad(white, [x, 3.3, 4.2], [x, 3.5, 4.2], [x, 3.5, top], [x, 3.3, top])
  // In 2007 the upper floor ended behind the entrance: to the right of it the photograph has trees over the ridge. The
  // aerial of 2022/23 and the lidar of 2025 have it at one height as far as the north wall. The windows of the part built
  // since no picture shows: they are ordinary ones, estimated.
  const upper = rect(5.8, 4.9, 17.1, 11.9),
    small: Opening = { m: 1.75, z: 5.05, wide: 0.6, high: 0.8 },
    since = ordinary([5.7, 7.85, 10], 5.2, 0.95, 1.2)
  level(t, lid, upper, 7)
  parapet(t, upper, 7, 7.18, trim, white)
  const over = [
    wall(t, white, upper[0], upper[1], 4.2, 7.15, [small, ...since]),
    wall(t, white, upper[1], upper[2], foot, 7.15, ordinary([2, 5], 5.1, 0.95, 1.2)),
    wall(t, white, upper[2], upper[3], 4.2, 7.15),
    wall(t, white, upper[3], upper[0], foot, 7.15, ordinary([3.2, 5.6], 5.1, 0.95, 1.2)),
  ]
  glazed(over[0], small, { frame: trim, leaves: 1, rows: 2 })
  for (const o of since) {
    glazed(over[0], o, { frame: trim, rows: 3 })
    sill(over[0], o.m - 0.58, o.m + 0.58, o.z, trim, 0.09, 0.1)
  }
  for (const [s, at] of [[over[1], [2, 5]], [over[3], [3.2, 5.6]]] as [Side, number[]][]) for (const o of ordinary(at, 5.1, 0.95, 1.2)) {
    glazed(s, o, { frame: trim, rows: 3 })
    sill(s, o.m - 0.58, o.m + 0.58, o.z, trim, 0.09, 0.1)
  }
  const rear = flatRoofed(t, white, rect(6.45, 11.9, 17.45, 16.5), 6.3, 6.5, lid, trim, { 1: [...ordinary([2.3], 1, 1, 1.35), ...ordinary([2.3], 4.4, 1, 1.25)], 2: [...ordinary([6.2, 9], 4.4, 1, 1.25), { m: 7.6, z: 0.2, wide: 2.4, high: 2.1 }], 3: [...ordinary([2.3], 1, 1, 1.35), ...ordinary([2.3], 4.4, 1, 1.25)] })
  const porch = flatRoofed(t, white, rect(13.2, 16.5, 17.4, 19.6), 2.95, 3.1, lid, trim, { 1: [{ m: 1.55, z: 0.1, wide: 2.3, high: 2.35 }], 2: [{ m: 2.1, z: 0.1, wide: 3.2, high: 2.35 }], 3: [{ m: 1.55, z: 0.1, wide: 2.3, high: 2.35 }] }, [0])
  fill(porch[1], { m: 1.55, z: 0.1, wide: 2.3, high: 2.35 }, '#454b4a', -0.15)
  fill(porch[2], { m: 2.1, z: 0.1, wide: 3.2, high: 2.35 }, '#454b4a', -0.15)
  fill(porch[3], { m: 1.55, z: 0.1, wide: 2.3, high: 2.35 }, '#454b4a', -0.15)
  for (const [s, at, w, z] of [[low[3], [2.2, 5], 1, 1], [low[2], [13, 15.6], 1, 1], [low[1], [2, 5], 1, 1], [rear[1], [2.3], 1, 1], [rear[3], [2.3], 1, 1]] as [Side, number[], number, number][]) for (const o of ordinary(at, z, w, 1.35)) {
    glazed(s, o, { frame: trim, rows: 3 })
    sill(s, o.m - 0.6, o.m + 0.6, o.z, trim, 0.09, 0.1)
  }
  for (const [s, at] of [[rear[1], [2.3]], [rear[2], [6.2, 9]], [rear[3], [2.3]]] as [Side, number[]][]) for (const o of ordinary(at, 4.4, 1, 1.25)) {
    glazed(s, o, { frame: trim, rows: 3 })
    sill(s, o.m - 0.6, o.m + 0.6, o.z, trim, 0.09, 0.1)
  }
  glazed(rear[2], { m: 7.6, z: 0.2, wide: 2.4, high: 2.1 }, { frame: trim, leaves: 3, rows: 4, panel: 0.1 })
  // The two ends of the strip under the slope.
  wall(t, white, left.walls[3], [left.walls[0][0], 0.47], foot, left.under(left.walls[3], [left.walls[0][0], 0.47]))
  wall(t, white, [17.73, -0.1], [17.73, 3.3], foot, right.under([17.73, -0.1], [17.73, 3.3]), ordinary([1.7], 1.2, 0.8, 1.2))
  glazed(new Side(t, [17.73, -0.1], [17.73, 3.3]), ordinary([1.7], 1.2, 0.8, 1.2)[0], { frame: trim, rows: 3 })

  // ---- The street front.
  const f = h.part('street front', seen)
  /** The run of molding under an eave. */
  const cornice = (s: Side, l: number, r: number, z: number) => {
    for (const [lo, hi, out, from] of [[0.2, 0.11, 0.05, 0], [0.11, 0, 0.11, 0.05]]) {
      s.block(trim, l, r, z - lo, z - hi, out)
      f.quad(shaded(trim, -0.22), s.at(l, z - lo, from), s.at(r, z - lo, from), s.at(r, z - lo, out), s.at(l, z - lo, out))
    }
  }
  {
    const three: Opening = { m: 4.73, z: 1.28, wide: 2.04, high: 1.48, deep: 0.2 },
      arched: Opening = { m: 1.27, z: 1, wide: 1.2, high: 1.2, arch: 0.55, deep: 0.2 },
      eave = z(0.17) - 0.04
    const s = wall(f, white, [0, 0.47], [7.18, 0.47], foot, eave, [arched, three])
    cornice(s, 0, 7.18, eave)
    glazed(s, arched, { frame: trim, leaves: 2, rows: 2 })
    sill(s, 0.53, 2.01, 1, trim, 0.13, 0.15)
    // Three lights of small panes with a light over each, under a head cut back at a slant.
    glazed(s, three, { frame: trim, leaves: 3, cols: 3, rows: 1, border: 0.08 })
    for (let k = 0; k < 3; k++) {
      const [l, r] = [three.m - 0.94 + k * 0.627, three.m - 0.94 + (k + 1) * 0.627]
      s.pane(panes.high, l + 0.05, r - 0.05, 2.4, 2.67, -0.16)
      s.pane(trim, (l + r) / 2 - 0.016, (l + r) / 2 + 0.016, 2.4, 2.67, -0.155)
      for (const z of [1.69, 2.01]) s.pane(trim, l, r, z - 0.016, z + 0.016, -0.17)
    }
    s.pane(trim, three.m - 0.97, three.m + 0.97, 2.29, 2.4, -0.15)
    f.quad(shaded(white, -0.2), s.at(3.71, 2.76, -0.02), s.at(5.75, 2.76, -0.02), s.at(5.86, 2.93, 0.012), s.at(3.6, 2.93, 0.012))
    sill(s, 3.6, 5.86, 1.28, trim, 0.1, 0.13)
    wall(f, white, [7.18, 0.47], [7.18, -0.1], foot, z(-0.1) - 0.05)
    const next = wall(f, white, [7.18, -0.1], [8.6, -0.1], foot, z(-0.45) - 0.04)
    cornice(next, 0, 1.41, z(-0.45) - 0.04)
    // The vine that climbed the corner between the two.
    ivy(next, (m, z) => z < 2.5 + 0.9 * Math.sin(m * 2.2 + 0.4), 3.4, [], 0.1)
  }
  // The slab that stands up over the roof, one deep window at its foot.
  {
    const ring = rect(8.6, -0.14, 10.2, 1),
      slit: Opening = { m: 1.17, z: 1.55, wide: 0.66, high: 1.36, deep: 0.36 }
    const s = wall(f, white, ring[0], ring[1], foot, 7.35, [slit])
    fill(s, slit, panes.low, -0.355)
    s.pane(trim, slit.m - 0.33, slit.m + 0.33, 1.55, 1.6, -0.34)
    s.pane(trim, slit.m - 0.33, slit.m + 0.33, 2.2, 2.24, -0.34)
    wall(f, white, ring[1], ring[2], 3.4, 7.35)
    wall(f, white, ring[2], ring[3], 3.4, 7.35)
    wall(f, white, ring[3], ring[0], foot, 7.35)
    level(f, trim, ring, 7.35)
  }
  // The entrance: a panel of white cast stone from the head of the door to the cornice, standing a hand proud of the wall.
  {
    const [l, r] = [10.2, 14.1],
      s = new Side(f, [l, -0.14], [r, -0.14]),
      w = r - l,
      m = w / 2,
      door: Opening = { m, z: 0.42, wide: 1.16, high: 2.2, deep: 0.42 },
      head: Opening = { m, z: 2.62, wide: 0.78, high: 0.36, deep: 0.42 },
      stone = '#f1f0ec'
    wall(f, white, [l, -0.14], [r, -0.14], foot, 4.7, [door, head], true)
    // The reveal, with the step its head makes to both sides.
    const shade = shaded(white, reveal)
    f.quad(trim, s.at(m - 0.58, 0.42), s.at(m + 0.58, 0.42), s.at(m + 0.58, 0.42, -0.42), s.at(m - 0.58, 0.42, -0.42))
    for (const k of [-1, 1]) {
      f.quad(shade, s.at(m + k * 0.58, 0.42), s.at(m + k * 0.58, 2.62), s.at(m + k * 0.58, 2.62, -0.42), s.at(m + k * 0.58, 0.42, -0.42))
      f.quad(shade, s.at(m + k * 0.58, 2.62), s.at(m + k * 0.39, 2.62), s.at(m + k * 0.39, 2.62, -0.42), s.at(m + k * 0.58, 2.62, -0.42))
      f.quad(shade, s.at(m + k * 0.39, 2.62), s.at(m + k * 0.39, 2.98), s.at(m + k * 0.39, 2.98, -0.42), s.at(m + k * 0.39, 2.62, -0.42))
    }
    f.quad(shade, s.at(m - 0.39, 2.98), s.at(m + 0.39, 2.98), s.at(m + 0.39, 2.98, -0.42), s.at(m - 0.39, 2.98, -0.42))
    fill(s, door, white, -0.415)
    fill(s, head, white, -0.415)
    // The white screen door: dark glass above, upright slats below.
    s.pane(trim, m - 0.43, m + 0.43, 0.42, 2.76, -0.37)
    s.pane(panes.low, m - 0.3, m + 0.3, 1.52, 2.62, -0.362)
    s.pane('#4b5052', m - 0.3, m + 0.3, 0.64, 1.34, -0.362)
    for (let k = 0; k < 9; k++) s.pane(trim, m - 0.285 + k * 0.067, m - 0.25 + k * 0.067, 0.64, 1.34, -0.352)
    // The panel, cut out round the head of the door.
    const [out, foot2] = [0.07, 2.2],
      dark = shaded(stone, -0.2)
    for (const [a, c, lo] of [[0, m - 0.58, foot2], [m - 0.58, m - 0.39, 2.62], [m - 0.39, m + 0.39, 2.98], [m + 0.39, m + 0.58, 2.62], [m + 0.58, w, foot2]]) {
      s.pane(stone, a, c, lo, 4.7, out)
      f.quad(shaded(stone, -0.2), s.at(a, lo), s.at(c, lo), s.at(c, lo, out), s.at(a, lo, out))
    }
    for (const a of [0, w]) f.quad(shaded(stone, -0.1), s.at(a, foot2), s.at(a, foot2, out), s.at(a, 4.7, out), s.at(a, 4.7))
    for (const k of [-1, 1]) for (const [a, lo, hi] of [[0.58, foot2, 2.62], [0.39, 2.62, 2.98]]) f.quad(shaded(stone, -0.14), s.at(m + k * a, lo), s.at(m + k * a, hi), s.at(m + k * a, hi, out), s.at(m + k * a, lo, out))
    // Cornice, the band under it, the pilasters with their drops, and a shield beside each.
    s.block(stone, -0.05, w + 0.05, 4.56, 4.66, 0.16)
    s.block(stone, -0.1, w + 0.1, 4.66, 4.78, 0.24)
    s.block(stone, 0.1, w - 0.1, 3.98, 4.06, 0.13)
    for (const [z, d] of [[4.56, 0.16], [3.98, 0.13]]) f.quad(shaded(stone, -0.28), s.at(0.1, z, 0.07), s.at(w - 0.1, z, 0.07), s.at(w - 0.1, z, d), s.at(0.1, z, d))
    f.quad(shaded(stone, -0.05), s.at(-0.1, 4.78, 0.24), s.at(w + 0.1, 4.78, 0.24), s.at(w + 0.1, 4.78, -0.5), s.at(-0.1, 4.78, -0.5))
    wall(f, white, [r, 0.36], [l, 0.36], 3.6, 4.78)
    wall(f, white, [r, -0.14], [r, 0.36], 3.4, 4.7)
    wall(f, white, [l, 0.36], [l, -0.14], 3.4, 4.7)
    // White on white in full sun shows nothing of a hand's depth, so the line of shade beside and under each piece is painted.
    s.pane(dark, 0, w, 4.47, 4.56, out + 0.01)
    s.pane(dark, 0.1, w - 0.1, 3.92, 3.98, out + 0.01)
    s.pane(shaded(white, -0.16), -0.05, 0, foot2, 4.6, 0.012)
    s.pane(shaded(white, -0.16), 0, m - 0.58, foot2 - 0.06, foot2, 0.012)
    s.pane(shaded(white, -0.16), m + 0.58, w, foot2 - 0.06, foot2, 0.012)
    for (const c of [0.52, w - 0.52]) {
      s.pane(dark, c - 0.155, c - 0.1, 2.58, 3.94, out + 0.01)
      s.pane(dark, c - 0.185, c - 0.13, 4.06, 4.52, out + 0.01)
      s.block(shaded(stone, -0.05), c - 0.1, c + 0.1, 2.62, 3.97, 0.12)
      s.block(stone, c - 0.14, c + 0.14, 3.86, 3.985, 0.15)
      s.block(shaded(stone, -0.05), c - 0.13, c + 0.13, 4.06, 4.565, 0.11)
      shield(s, stone, c, 2.5, 0.3, 0.34, out)
      for (let k = 0; k < 5; k++) plate(s, shaded(stone, -0.2), c, 2.78 + k * 0.24, 0.12, 0.16, 0.13, 6)
      // The finial, a turned spire on its foot.
      const [x, y] = s.at(c, 0, -0.05)
      f.box(stone, x, y, 4.78, 0.26, 0.26, 0.07)
      for (const [z0, z1, p, q] of [[4.85, 4.95, 0.06, 0.12], [4.95, 5.05, 0.12, 0.07], [5.05, 5.1, 0.11, 0.09], [5.1, 5.5, 0.085, 0.015]]) f.rod(stone, [x, y, z0], [x, y, z1], p, q, 8)
    }
    for (const c of [0.98, w - 0.98]) {
      shield(s, dark, c - 0.03, 3.62, 0.39, 0.54, 0.02)
      shield(s, stone, c, 3.64, 0.32, 0.46, 0.045)
    }
    // Three wide white steps, a tall jar at each end and flowers beside the door.
    for (const [a, z, d] of [[1.15, 0.42, 0.55], [1.45, 0.28, 0.87], [1.78, 0.14, 1.2]]) s.block(a === 1.45 ? shaded(trim, -0.04) : trim, m - a, m + a, foot, z, d)
    for (const [c, d] of [[m - 1.95, 0.72], [m + 1.98, 0.62]]) {
      const [x, y] = s.at(c, 0, d)
      for (const [z0, z1, p, q] of [[0, 0.5, 0.16, 0.28], [0.5, 0.68, 0.28, 0.24], [0.68, 0.76, 0.2, 0.26]]) f.rod('#dfe0de', [x, y, z0], [x, y, z1], p, q, 10)
      level(f, '#4a3d2e', Array.from({ length: 10 }, (_, i): XY => [x + 0.22 * Math.cos((i * Math.PI) / 5), y + 0.22 * Math.sin((i * Math.PI) / 5)]), 0.75)
      for (const [z0, z1, p, q] of [[0.75, 0.95, 0.04, 0.24], [0.95, 1.18, 0.24, 0.27], [1.18, 1.38, 0.27, 0.05]]) f.rod(greens[2], [x, y, z0], [x, y, z1], p, q, 9)
    }
    for (const c of [m - 0.88, m + 0.88]) {
      const [x, y] = s.at(c, 0, 0.3)
      f.rod('#e6e6e2', [x, y, 0.42], [x, y, 0.62], 0.1, 0.15, 8)
      f.box('#4f6a3a', x, y, 0.62, 0.32, 0.3, 0.16)
      for (let i = 0; i < 4; i++) f.box('#b5524a', x + 0.1 * Math.cos(i * 1.7), y + 0.1 * Math.sin(i * 1.7), 0.75, 0.1, 0.1, 0.08)
    }
  }
  // The right wing: a blank wall but for a square of round holes set in rows, with small diamonds between them.
  {
    const eave = z(-0.45) - 0.04,
      s = wall(f, white, [14.1, -0.1], [17.73, -0.1], foot, eave)
    wall(f, white, [14.1, -0.14], [14.1, -0.1], foot, eave)
    cornice(s, -0.36, 3.63, eave)
    const [m0, z0, across, up] = [0.98, 2.46, 0.3, 0.285]
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 4; k++) {
        const [m, z] = [m0 + k * across, z0 - i * up]
        plate(s, shaded(white, -0.38), m, z, 0.21, 0.21, 0.008, 12)
        plate(s, '#3a4043', m - 0.012, z + 0.01, 0.17, 0.18, 0.014, 12)
        if (i === 3 || k === 3) continue
        const [p, q, d] = [m + across / 2, z - up / 2, 0.062]
        f.quad('#5b6061', s.at(p, q - d, 0.008), s.at(p + d, q, 0.008), s.at(p, q + d, 0.008), s.at(p - d, q, 0.008))
      }
  }
  h.machines((at) => (at[1] > 11.9 ? 6.3 : at[0] > 5.8 && at[1] > 4.9 ? 7 : at[1] > 3.5 ? 4.25 : undefined))
  h.light([1.05, 1.05, 1.07])
}

export const models: Models = {
  [whiteHouse]: drawWhiteHouse,
  [angledHouse]: drawAngledHouse,
  [longHouse]: drawLongHouse,
  [galleryHouse]: drawGalleryHouse,
  [ivyHouse]: drawIvyHouse,
  [pinkHouse]: drawPinkHouse,
  [towerHouse]: drawTowerHouse,
}
