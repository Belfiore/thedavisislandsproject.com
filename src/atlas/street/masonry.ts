// A kit for the few buildings drawn by hand: walls with real openings cut through them, what is
// set in the openings, and the cornices, parapets and small tiled roofs that finish a wall.
//
// The ordinary buildings carry their windows on the face of the wall (house.ts). Here a window
// lies back in the wall, so its reveal takes the light and throws a shadow, as the real one does.
import { ShapeUtils, Vector2 } from 'three'
import { glass, type Tools } from './parts'
import { Side, shaded } from './house'
import type { V } from './route'

export type XY = [number, number]
const night = '#1d2a2e',
  curtain = '#b9b8ad'

/** An opening in a wall: its middle along the wall, its foot, its size, and the rise of its arched head. */
export type Hole = { m: number; z: number; wide: number; high: number; arch?: number; deep?: number }
const headOf = (h: Hole, m: number) => {
  if (!h.arch) return h.z + h.high
  const k = (m - h.m) / (h.wide / 2)
  return h.z + h.high + h.arch * Math.sqrt(Math.max(0, 1 - k * k))
}
/** A wall from a to b (left to right as seen from outside) with its openings, up to `top`, which may differ end to end. */
export function wall(t: Tools, color: string, a: XY, b: XY, foot: number, top: number | [number, number], holes: Hole[] = []): Side {
  const s = new Side(t, a, b)
  const [ta, tb] = typeof top === 'number' ? [top, top] : top
  const crest = (m: number) => ta + ((tb - ta) * m) / s.long
  const cuts = new Set([0, s.long])
  const arcs = 8
  for (const h of holes) {
    const l = h.m - h.wide / 2
    for (let i = 0; i <= (h.arch ? arcs : 1); i++) cuts.add(l + (h.wide * i) / (h.arch ? arcs : 1))
  }
  const at = [...cuts].sort((p, q) => p - q)
  for (let i = 0; i + 1 < at.length; i++) {
    const [p, q] = [at[i], at[i + 1]]
    if (q - p < 0.002) continue
    const mid = (p + q) / 2
    const here = holes.filter((h) => Math.abs(mid - h.m) < h.wide / 2).sort((g, h) => g.z - h.z)
    let [lp, lq] = [foot, foot]
    for (const h of here) {
      if (h.z > Math.min(lp, lq) + 0.002) t.quad(color, s.at(p, lp), s.at(q, lq), s.at(q, h.z), s.at(p, h.z))
      ;[lp, lq] = [headOf(h, p), headOf(h, q)]
    }
    t.quad(color, s.at(p, lp), s.at(q, lq), s.at(q, crest(q)), s.at(p, crest(p)))
  }
  // The reveal of each opening: foot, sides and head, back into the wall.
  for (const h of holes) {
    const d = -(h.deep ?? 0.16),
      [l, r] = [h.m - h.wide / 2, h.m + h.wide / 2],
      up = h.z + h.high
    const inner = (p: V, q: V, m: V, n: V) => t.quad(color, p, q, m, n)
    inner(s.at(l, h.z), s.at(r, h.z), s.at(r, h.z, d), s.at(l, h.z, d))
    inner(s.at(l, h.z), s.at(l, up), s.at(l, up, d), s.at(l, h.z, d))
    inner(s.at(r, h.z), s.at(r, up), s.at(r, up, d), s.at(r, h.z, d))
    const n = h.arch ? arcs : 1
    for (let i = 0; i < n; i++) {
      const [p, q] = [l + (h.wide * i) / n, l + (h.wide * (i + 1)) / n]
      inner(s.at(p, headOf(h, p)), s.at(q, headOf(h, q)), s.at(q, headOf(h, q), d), s.at(p, headOf(h, p), d))
    }
  }
  return s
}
/** Fills an opening from side to side with one tone, set back from the face of the wall. */
function fill(s: Side, h: Hole, color: string, back: number, trim = 0) {
  const [l, r] = [h.m - h.wide / 2 + trim, h.m + h.wide / 2 - trim]
  s.pane(color, l, r, h.z + trim, h.z + h.high - (h.arch ? 0 : trim), back)
  if (h.arch) s.arch(color, l, r, h.z + h.high, h.arch - trim, back, 8)
}
/** An opening left dark: a loggia's depth, a belfry. */
export const dark = (s: Side, h: Hole, color = night) => fill(s, h, color, -(h.deep ?? 0.16))
/** A window in an opening: its frame, its leaves and their panes, a curtain behind some of them. */
export function casement(s: Side, h: Hole, frame: string, leaves = 2, rows = 3, drawn = 0, border = 0.07) {
  const d = -(h.deep ?? 0.16)
  fill(s, h, frame, d)
  fill(s, h, glass, d + 0.012, border)
  const [l, r] = [h.m - h.wide / 2 + border, h.m + h.wide / 2 - border],
    [lo, hi] = [h.z + border, h.z + h.high - (h.arch ? 0 : border)]
  if (drawn) s.pane(curtain, l, r, hi - (hi - lo) * drawn, hi, d + 0.018)
  for (let i = 1; i < leaves; i++) {
    const m = l + ((r - l) * i) / leaves
    s.pane(frame, m - border * 0.55, m + border * 0.55, lo, h.arch ? headOf(h, m) - border : hi, d + 0.03)
  }
  for (let i = 1; i < rows; i++) {
    const z = lo + ((hi - lo) * i) / rows
    s.pane(frame, l, r, z - 0.016, z + 0.016, d + 0.026)
  }
}
/** A pair of French doors: glass above, a panel below in each leaf, and the flat rail in front of them. */
export function french(s: Side, h: Hole, frame: string, rail = true, sill = true) {
  const d = -(h.deep ?? 0.16)
  fill(s, h, frame, d)
  const b = 0.09,
    leaf = (h.wide - b * 3) / 2,
    mid = h.z + h.high * 0.5
  for (const k of [0, 1]) {
    const l = h.m - h.wide / 2 + b + k * (leaf + b)
    s.pane(glass, l + 0.05, l + leaf - 0.05, mid + 0.06, h.z + h.high - 0.12, d + 0.014)
    s.pane(shaded(frame, -0.1), l + 0.05, l + leaf - 0.05, h.z + 0.14, mid - 0.06, d + 0.012)
  }
  s.pane(shaded(frame, -0.35), h.m - 0.012, h.m + 0.012, h.z + 0.05, h.z + h.high - 0.05, d + 0.016)
  const [l, r] = [h.m - h.wide / 2 - 0.02, h.m + h.wide / 2 + 0.02]
  if (sill) s.block(frame, l - 0.13, r + 0.13, h.z - 0.13, h.z, 0.17)
  if (rail) bars(s, l, r, h.z + 0.02, h.z + 1.02, 0.1, frame, 0.115)
}
/** Upright bars between two rails, standing off a wall. */
export function bars(s: Side, l: number, r: number, z0: number, z1: number, out: number, color: string, pace = 0.12) {
  s.pane(color, l, r, z1 - 0.045, z1, out)
  s.t.quad(color, s.at(l, z1, out), s.at(r, z1, out), s.at(r, z1, out - 0.04), s.at(l, z1, out - 0.04))
  s.pane(color, l, r, z0 + 0.05, z0 + 0.085, out)
  const n = Math.max(2, Math.round((r - l) / pace))
  for (let i = 0; i <= n; i++) {
    const m = l + ((r - l) * i) / n
    s.pane(color, m - 0.012, m + 0.012, z0, z1, out + 0.002)
  }
}
/** A sill: a block under an opening or a group of them. */
export const sill = (s: Side, l: number, r: number, z: number, color: string, proud = 0.13, high = 0.13) => {
  s.block(color, l, r, z - high, z, proud)
  s.t.quad(shaded(color, -0.25), s.at(l, z - high), s.at(r, z - high), s.at(r, z - high, proud), s.at(l, z - high, proud))
}

/** A closed line moved outward by `by` metres (inward where negative). The ring runs counter-clockwise from above. */
export function grown(ring: XY[], by: number, open = false): XY[] {
  const n = ring.length
  return ring.map((p, i) => {
    const before = open && i === 0 ? undefined : ring[(i + n - 1) % n],
      after = open && i === n - 1 ? undefined : ring[(i + 1) % n]
    const side = (a: XY, b: XY): XY => {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      return [(b[1] - a[1]) / long, -(b[0] - a[0]) / long]
    }
    const u = before ? side(before, p) : side(p, after!),
      v = after ? side(p, after) : side(before!, p)
    const k = by / Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1])
    return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k]
  })
}
/** A band between two copies of a line at two heights. */
export function hoop(t: Tools, color: string, low: XY[], z0: number, high: XY[], z1: number, open = false) {
  for (let i = 0; i < low.length - (open ? 1 : 0); i++) {
    const j = (i + 1) % low.length
    t.quad(color, [...low[i], z0], [...low[j], z0], [...high[j], z1], [...high[i], z1])
  }
}
/** The moulded cornice under a tiled eave: two steps leaning out from the wall to the edge of the tiles. */
export function cornice(t: Tools, color: string, ring: XY[], z: number, reach = 0.34, open = false) {
  const steps: [out: number, down: number][] = [[0.004, 0.46], [0.07, 0.42], [0.08, 0.3], [0.2, 0.2], [0.21, 0.12], [reach - 0.02, 0.05]]
  for (let i = 0; i + 1 < steps.length; i++)
    hoop(t, i === 1 ? shaded(color, -0.12) : color, grown(ring, steps[i][0], open), z - steps[i][1], grown(ring, steps[i + 1][0], open), z - steps[i + 1][1], open)
}
/** A level area. */
export function level(t: Tools, color: string, ring: XY[], z: number, holes: XY[][] = []) {
  const all = [...ring, ...holes.flat()]
  const flat = (r: XY[]) => r.map(([x, y]) => new Vector2(x, y))
  for (const [a, b, c] of ShapeUtils.triangulateShape(flat(ring), holes.map(flat))) t.quad(color, [...all[a], z], [...all[b], z], [...all[c], z])
}
/** The top of a parapet along an open or closed line: its coping, and its inner face down to the roof. */
export function parapet(t: Tools, ring: XY[], deck: number, top: number, coping: string, inside: string, thick = 0.28, open = true) {
  const inner = grown(ring, -thick, open),
    lip = grown(ring, 0.04, open)
  hoop(t, coping, lip, top - 0.09, lip, top, open)
  hoop(t, coping, lip, top, inner, top, open)
  hoop(t, inside, inner, top, inner, deck, open)
}
/** A run of half-round tiles along a line where slopes meet. */
export const cap = (t: Tools, color: string, a: V, b: V, r = 0.1) => t.rod(color, a, b, r, r, 6)
/**
 * A hipped roof over four corners (counter-clockwise from above), its ridge along the first side.
 * `ends` says how far each end leans in, the one behind the first side and then the one ahead of
 * it: 1 for a full hip, 0 for a gable or an end that runs into a taller wall.
 */
export function hip(t: Tools, tile: string, under: string, ring: XY[], eave: number, ridge: number, ends: [number, number] = [1, 1], over = 0.36) {
  const o = grown(ring, over)
  const [a, b, c, d] = o
  const mix = (p: XY, q: XY, m: number): XY => [p[0] + (q[0] - p[0]) * m, p[1] + (q[1] - p[1]) * m]
  const [m0, m1] = [mix(a, d, 0.5), mix(b, c, 0.5)]
  const run = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]),
    half = Math.min(0.5, Math.hypot(d[0] - a[0], d[1] - a[1]) / 2 / run)
  const [r0, r1] = [mix(m0, m1, half * ends[0]), mix(m1, m0, half * ends[1])]
  const [p, q]: V[] = [[...r0, ridge], [...r1, ridge]]
  t.quad(tile, [...a, eave], [...b, eave], q, p)
  t.quad(tile, [...c, eave], [...d, eave], p, q)
  if (ends[0]) t.quad(tile, [...d, eave], [...a, eave], p)
  if (ends[1]) t.quad(tile, [...b, eave], [...c, eave], q)
  // The ends of the tiles along the eave, and the shaded boards under it.
  hoop(t, shaded(tile, -0.3), o, eave - 0.07, o, eave)
  hoop(t, under, grown(ring, over - 0.02), eave - 0.05, grown(ring, 0.02), eave - 0.05)
  const crest = shaded(tile, 0.08)
  cap(t, crest, p, q)
  for (const [corner, peak, on] of [[a, p, ends[0]], [d, p, ends[0]], [b, q, ends[1]], [c, q, ends[1]]] as [XY, V, number][]) if (on) cap(t, crest, [...corner, eave], peak, 0.09)
}
/** A single slope: its low edge `low` from left to right as seen from outside, its high edge `high` in the same order. */
export function shed(t: Tools, tile: string, low: XY[], z0: number, high: XY[], z1: number) {
  for (let i = 0; i + 1 < low.length; i++) t.quad(tile, [...low[i], z0], [...low[i + 1], z0], [...high[i + 1], z1], [...high[i], z1])
  hoop(t, shaded(tile, -0.3), low, z0 - 0.07, low, z0, true)
}
