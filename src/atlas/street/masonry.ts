// A kit for walls: real openings cut through them, what is set in the openings, and the cornices,
// parapets and small tiled roofs that finish a wall. A window lies back in the wall, so its reveal
// takes the light and throws a shadow, as the real one does.
//
// The first half is for the few buildings drawn by hand, which lay their own walls. The second half
// is for the ordinary ones, whose walls are drawn already when their windows are placed (`Openings`).
import { ShapeUtils, Vector2 } from 'three'
import { glass, type Face, type Part, type Tools } from './parts'
import { Side, shaded } from './house'
import { street, world, type V } from './route'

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

// ---------------------------------------------------------------------------------------------
// Openings in the walls of an ordinary house.
//
// Its walls stand as plain sheets, drawn with its roof from what was measured (surround.ts). What
// follows cuts openings in those sheets, and sets a window, a door or a porch back in each.

type Cut = { k0: number; k1: number; z0: number; z1: number; /** The rise of an arched head over z1. */ rise: number }
/** One upright face of a wall as it was drawn: `a` its left end seen from outside, `foot` and `top` at both ends. */
type Sheet = { a: XY; u: XY; long: number; foot: [number, number]; top: [number, number]; cuts: Cut[] }
/** How far a wall may lie from the line its windows are laid out on, in metres. */
const beside = 0.09
/** How many pieces half of an arched head is drawn in. */
const halfArc = 3
/** The walls of a building already drawn, for openings to be cut in. */
export class Openings {
  private readonly sheets = new Map<number, Sheet>()
  private readonly peaks: V[] = []
  private readonly lined = new WeakMap<Side, { sheet: Sheet; from: number; off: number }[]>()
  constructor(
    private readonly part: Part | undefined,
    private readonly color: string,
  ) {
    part?.faces.forEach(([paint, ...corners], i) => {
      if (paint !== color) return
      const [a, b, c, d] = corners.map((p): V | undefined => p && [...(street(p[0], p[2]) as XY), p[1] - ground])
      const near = (p: V, q: V) => Math.abs(p[0] - q[0]) < 0.004 && Math.abs(p[1] - q[1]) < 0.004
      // The top of a gable is a triangle of its own over the sheet.
      if (!d) {
        if (near(a!, c!) || near(b!, c!)) this.peaks.push(c!)
        return
      }
      const long = Math.hypot(b![0] - a![0], b![1] - a![1])
      if (long < 0.3 || !near(a!, d) || !near(b!, c!)) return
      this.sheets.set(i, { a: [a![0], a![1]], u: [(b![0] - a![0]) / long, (b![1] - a![1]) / long], long, foot: [a![2], b![2]], top: [d[2], c![2]], cuts: [] })
    })
  }
  /** The sheets a line lies on, where each begins along it, and how far the first lies in front of it. */
  private on(s: Side) {
    let found = this.lined.get(s)
    if (!found) {
      found = []
      const [p, q] = [s.at(0, 0), s.at(s.long, 0)]
      const u: XY = [(q[0] - p[0]) / s.long, (q[1] - p[1]) / s.long]
      for (const sheet of this.sheets.values()) {
        if (sheet.u[0] * u[0] + sheet.u[1] * u[1] < 0.995) continue
        const from = (sheet.a[0] - p[0]) * u[0] + (sheet.a[1] - p[1]) * u[1]
        if (from > s.long - 0.05 || from + sheet.long < 0.05) continue
        const out = (k: number) => (sheet.a[0] + sheet.u[0] * k - p[0]) * s.out[0] + (sheet.a[1] + sheet.u[1] * k - p[1]) * s.out[1]
        const [near, far] = [out(Math.max(0, -from)), out(Math.min(sheet.long, s.long - from))]
        if (Math.max(Math.abs(near), Math.abs(far)) < beside) found.push({ sheet, from, off: (near + far) / 2 })
      }
      this.lined.set(s, found)
    }
    return found
  }
  /** How far in front of its line a wall was drawn (behind it where negative), if it was drawn at all. */
  off(s: Side): number | undefined {
    const on = this.on(s)
    return on.length ? on.reduce((n, o) => n + o.off, 0) / on.length : undefined
  }
  /** The peak of the gable over a wall, as metres along it and its height. */
  peak(s: Side): [m: number, z: number] | undefined {
    const [p, q] = [s.at(0, 0), s.at(s.long, 0)]
    const u: XY = [(q[0] - p[0]) / s.long, (q[1] - p[1]) / s.long]
    let best: [number, number] | undefined
    for (const [x, y, z] of this.peaks) {
      const m = (x - p[0]) * u[0] + (y - p[1]) * u[1]
      if (m < 0.8 || m > s.long - 0.8 || Math.abs((x - p[0]) * s.out[0] + (y - p[1]) * s.out[1]) > beside) continue
      if (!best || z > best[1]) best = [m, z]
    }
    return best
  }
  /**
   * Cuts an opening through a wall, with an arched head of that `rise` where one is asked for. Says whether it could:
   * the wall has to stand the whole width and height of it, and clear of the openings there already.
   */
  cut(s: Side, m0: number, m1: number, z0: number, z1: number, rise = 0): boolean {
    const head = z1 + rise
    const got: [Sheet, Cut][] = []
    let wide = 0
    for (const { sheet, from } of this.on(s)) {
      const k0 = Math.max(0, m0 - from),
        k1 = Math.min(sheet.long, m1 - from)
      if (k1 - k0 < 0.01) continue
      const at = (ends: [number, number], k: number) => ends[0] + ((ends[1] - ends[0]) * k) / sheet.long
      for (const k of [k0, k1]) if (z0 < at(sheet.foot, k) - 0.01 || head > at(sheet.top, k) - 0.1) return false
      if (sheet.cuts.some((c) => c.k0 < k1 - 0.001 && c.k1 > k0 + 0.001 && c.z0 < head - 0.001 && c.z1 + c.rise > z0 + 0.001)) return false
      wide += k1 - k0
      got.push([sheet, { k0, k1, z0, z1, rise }])
    }
    if (wide < m1 - m0 - 0.03 || (rise && got.length > 1)) return false
    for (const [sheet, cut] of got) sheet.cuts.push(cut)
    return true
  }
  /** Draws the walls again with what was cut out of them. Each piece looks the way its wall did. */
  done() {
    const part = this.part
    if (!part || ![...this.sheets.values()].some((s) => s.cuts.length)) return
    const faces: Face[] = [],
      moved = new Array<number>(part.faces.length + 1)
    part.faces.forEach((face, i) => {
      moved[i] = faces.length
      const sheet = this.sheets.get(i)
      if (sheet?.cuts.length) faces.push(...this.pieces(sheet))
      else faces.push(face)
    })
    moved[part.faces.length] = faces.length
    if (part.facings) part.facings = part.facings.map((f) => ({ ...f, from: moved[f.from], to: moved[f.to] }))
    part.faces = faces
  }
  private pieces({ a, u, long, foot, top, cuts }: Sheet): Face[] {
    const out: Face[] = []
    const at = (k: number, z: number) => world(a[0] + u[0] * k, a[1] + u[1] * k, z)
    const low = (k: number) => foot[0] + ((foot[1] - foot[0]) * k) / long,
      high = (k: number) => top[0] + ((top[1] - top[0]) * k) / long
    const marks = [...new Set([0, long, ...cuts.flatMap((c) => [c.k0, c.k1])])].sort((p, q) => p - q)
    for (let i = 0; i + 1 < marks.length; i++) {
      const [k0, k1] = [marks[i], marks[i + 1]]
      if (k1 - k0 < 0.002) continue
      const mid = (k0 + k1) / 2
      let z: [number, number] = [low(k0), low(k1)]
      for (const c of cuts.filter((c) => c.k0 < mid && c.k1 > mid).sort((p, q) => p.z0 - q.z0)) {
        if (c.z0 > Math.min(...z) + 0.002) out.push([this.color, at(k0, z[0]), at(k1, z[1]), at(k1, c.z0), at(k0, c.z0)])
        z = [c.z1 + c.rise, c.z1 + c.rise]
      }
      out.push([this.color, at(k0, z[0]), at(k1, z[1]), at(k1, high(k1)), at(k0, high(k0))])
    }
    // The corners over an arched head.
    for (const c of cuts) {
      if (!c.rise) continue
      const m = (c.k0 + c.k1) / 2,
        r = (c.k1 - c.k0) / 2
      const on = (i: number) => at(m - r * Math.cos((Math.PI * i) / (halfArc * 2)), c.z1 + c.rise * Math.sin((Math.PI * i) / (halfArc * 2)))
      for (let i = 0; i < halfArc * 2; i++) out.push([this.color, at(i < halfArc ? c.k0 : c.k1, c.z1 + c.rise), on(i), on(i + 1)])
    }
    return out
  }
}
/** The height of the street model's zero in the scene (route.ts, `world`). */
const ground = world(0, 0)[1]

/** The tones a window's glass is seen in: a dark room, a paler one, one behind a sheer, and the sky mirrored in the upper part. */
export const panes = { dark: glass, room: '#354d53', deep: '#2e3a40', sky: '#537075' }
/** What fills an opening. */
export type Glazing = {
  frame: string
  /** The width of the frame, of the uprights between its leaves, and of the thin bars. */
  border: number
  leaves: number
  /** Bars across every leaf. */
  rows?: number
  /** A heavier bar across the middle: the two halves of a window that slides up. */
  sash?: boolean
  tone?: string
  /** The share of the pane, from its head, that mirrors the sky. */
  sky?: number
  /** What hangs behind it: drapes drawn to both sides, or a blind let down over a share of it. */
  drapes?: string
  blind?: [color: string, share: number]
  /** The rise of an arched head. */
  arch?: number
}
/** Sets a window in an opening, `d` metres in front of the wall: behind its face where negative. */
export function pane(s: Side, m: number, z: number, wide: number, high: number, d: number, g: Glazing) {
  const [l, r] = [m - wide / 2, m + wide / 2],
    top = z + high,
    b = g.border
  const arch = g.arch ?? 0
  s.pane(g.frame, l, r, z, top, d)
  const [p, q, lo, hi] = [l + b, r - b, z + b, arch ? top : top - b]
  s.pane(g.tone ?? panes.dark, p, q, lo, hi, d + 0.012)
  if (arch) {
    s.arch(g.frame, l, r, top, arch, d, 6)
    s.arch(g.sky ? panes.sky : (g.tone ?? panes.dark), p, q, top + (b > 0.05 ? b * 0.6 : 0), arch - b * 1.6, d + 0.012, 6)
  } else if (g.sky) s.pane(panes.sky, p, q, hi - (hi - lo) * g.sky, hi, d + 0.018)
  if (g.drapes) for (const [x, y] of [[p, p + (q - p) * 0.2], [q - (q - p) * 0.2, q]]) s.pane(g.drapes, x, y, lo, hi, d + 0.022)
  else if (g.blind) s.pane(g.blind[0], p, q, hi - (hi - lo) * g.blind[1], hi, d + 0.022)
  for (let i = 1; i < g.leaves; i++) {
    const at = p + ((q - p) * i) / g.leaves
    s.pane(g.frame, at - b * 0.5, at + b * 0.5, lo, hi, d + 0.034)
  }
  const rows = g.sash ? 2 : (g.rows ?? 1)
  for (let i = 1; i < rows; i++) {
    const at = lo + ((hi - lo) * i) / rows,
      half = g.sash ? 0.035 : 0.02
    s.pane(g.frame, p, q, at - half, at + half, d + 0.03)
  }
}
/** The sides and the foot of an opening, back into the wall, with a sill that stands `out` in front of it. */
export function reveal(s: Side, m: number, z: number, wide: number, high: number, d: number, wall: string, sill?: { color: string; out: number; high?: number; past?: number }) {
  const [l, r, top] = [m - wide / 2, m + wide / 2, z + high]
  for (const at of [l, r]) s.t.quad(wall, s.at(at, z), s.at(at, z, d), s.at(at, top, d), s.at(at, top))
  if (!sill) return s.t.quad(wall, s.at(l, z), s.at(r, z), s.at(r, z, d), s.at(l, z, d))
  const past = sill.past ?? 0.1
  ledge(s, l, r, z, d, sill.color, sill.out, sill.high ?? 0.09, past)
}
/** A sill or a coping: its top from `back` to `out`, and its front. */
export function ledge(s: Side, l: number, r: number, z: number, back: number, color: string, out: number, high: number, past = 0) {
  s.t.quad(color, s.at(l - past, z, out), s.at(r + past, z, out), s.at(r, z, back), s.at(l, z, back))
  s.pane(color, l - past, r + past, z - high, z, out)
}
/** Flat boards or stone round an opening: up both sides, over its head, and round an arched one. */
export function casing(s: Side, l: number, r: number, z0: number, z1: number, wide: number, color: string, proud = 0.03, arch = 0) {
  s.pane(color, l - wide, l, z0, arch ? z1 : z1 + wide, proud)
  s.pane(color, r, r + wide, z0, arch ? z1 : z1 + wide, proud)
  if (!arch) return s.pane(color, l, r, z1, z1 + wide, proud)
  const m = (l + r) / 2,
    n = 6
  const on = (k: number, more: number) => s.at(m - ((r - l) / 2 + more) * Math.cos((Math.PI * k) / n), z1 + (arch + more) * Math.sin((Math.PI * k) / n), proud)
  for (let k = 0; k < n; k++) s.t.quad(color, on(k, 0), on(k + 1, 0), on(k + 1, wide), on(k, wide))
}
/** Steps up from the ground to a door: treads and risers, their ends, and a low wall to each side of a long flight. */
export function flight(s: Side, l: number, r: number, foot: number, top: number, color: string, landing = 0.9, cheek?: string) {
  const n = Math.max(1, Math.round((top - foot) / 0.18)),
    rise = (top - foot) / n
  const out = (k: number) => landing + 0.3 * k
  for (let k = 0; k < n; k++) {
    const z = top - rise * k
    s.t.quad(color, s.at(l, z, k ? out(k - 1) : 0), s.at(r, z, k ? out(k - 1) : 0), s.at(r, z, out(k)), s.at(l, z, out(k)))
    s.pane(shaded(color, -0.1), l, r, z - rise - (k === n - 1 ? 0.15 : 0), z, out(k))
    if (!cheek) for (const at of [l, r]) s.t.quad(shaded(color, -0.12), s.at(at, foot - 0.15, k ? out(k - 1) : 0), s.at(at, foot - 0.15, out(k)), s.at(at, z, out(k)), s.at(at, z, k ? out(k - 1) : 0))
  }
  if (!cheek) return
  // A low wall falls with the stair on each side.
  const [w, e] = [0.2, out(n - 1) + 0.05]
  for (const at of [l - w, r]) {
    const lid = (o: number) => top + 0.16 - Math.max(0, ((o - landing) / Math.max(0.3, e - landing)) * (top - foot - 0.12))
    for (const m of [at, at + w]) {
      s.t.quad(cheek, s.at(m, foot - 0.15, 0), s.at(m, foot - 0.15, e), s.at(m, lid(e), e), s.at(m, lid(landing), landing))
      s.t.quad(cheek, s.at(m, foot - 0.15, 0), s.at(m, lid(landing), landing), s.at(m, lid(landing), 0))
    }
    const cap = shaded(cheek, 0.12)
    s.t.quad(cap, s.at(at, lid(landing), 0), s.at(at + w, lid(landing), 0), s.at(at + w, lid(landing), landing), s.at(at, lid(landing), landing))
    s.t.quad(cap, s.at(at, lid(landing), landing), s.at(at + w, lid(landing), landing), s.at(at + w, lid(e), e), s.at(at, lid(e), e))
    s.pane(cheek, at, at + w, foot - 0.15, lid(e), e)
  }
}
/** A room open to the front, seen through what was cut in the wall before it: its floor, its sides and its back. */
export function alcove(s: Side, l: number, r: number, floor: number, top: number, deep: number, paint: { wall: string; floor: string }, open: [left: boolean, right: boolean] = [false, false]) {
  s.t.quad(paint.floor, s.at(l, floor), s.at(r, floor), s.at(r, floor, -deep), s.at(l, floor, -deep))
  s.pane(paint.wall, l, r, floor, top, -deep)
  for (const [at, clear] of [[l, open[0]], [r, open[1]]] as const) if (!clear) s.t.quad(paint.wall, s.at(at, floor), s.at(at, floor, -deep), s.at(at, top, -deep), s.at(at, top))
}
export type Leaf = 'panel' | 'plank' | 'glass' | 'slab'
/** The leaves of a front door in their frame, `d` metres in front of the wall. */
export function doors(s: Side, m: number, floor: number, wide: number, high: number, d: number, o: { kind: Leaf; leaf: string; frame: string; leaves?: number; border?: number }) {
  const b = o.border ?? 0.07,
    n = o.leaves ?? 1
  const [l, r] = [m - wide / 2, m + wide / 2]
  s.pane(o.frame, l, r, floor, floor + high, d)
  s.pane(o.leaf, l + b, r - b, floor + 0.02, floor + high - b, d + 0.012)
  const each = (wide - 2 * b) / n,
    dark = shaded(o.leaf, -0.28)
  for (let k = 0; k < n; k++) {
    const [p, q] = [l + b + each * k, l + b + each * (k + 1)]
    const e = Math.min(0.15, each * 0.2)
    if (o.kind === 'glass') s.pane(panes.room, p + e * 0.7, q - e * 0.7, floor + 0.2, floor + high - 0.2, d + 0.02)
    else if (o.kind === 'panel') for (const [z0, z1] of [[0.18, 0.92], [1.08, high - 0.24]]) s.pane(dark, p + e, q - e, floor + z0, floor + z1, d + 0.02)
    else if (o.kind === 'plank') s.pane(panes.deep, (p + q) / 2 - 0.13, (p + q) / 2 + 0.13, floor + 1.45, floor + 1.78, d + 0.02)
    else s.pane(o.frame, q - e * 1.4, q - e * 1.1, floor + 0.75, floor + 1.55, d + 0.024)
    if (k) s.pane(shaded(o.leaf, -0.5), p - 0.012, p + 0.012, floor + 0.02, floor + high - b, d + 0.026)
  }
}
export type Rollup = 'panel' | 'carriage' | 'plain' | 'glazed'
/** A garage door in its opening: four sections, with their panels, their lights or their boards. */
export function rollup(s: Side, m: number, ground: number, wide: number, high: number, d: number, kind: Rollup, leaf: string) {
  const [l, r] = [m - wide / 2, m + wide / 2],
    line = shaded(leaf, -0.24),
    tall = high / 4
  s.pane(leaf, l, r, ground, ground + high, d)
  for (let i = 1; i < 4; i++) s.pane(line, l, r, ground + i * tall - 0.018, ground + i * tall + 0.018, d + 0.012)
  if (kind === 'plain') return
  const n = Math.max(2, Math.round(wide / (kind === 'glazed' ? 1.25 : kind === 'carriage' ? 1.2 : 0.62))),
    each = wide / n
  if (kind === 'glazed') return s.pane(panes.dark, l + 0.06, r - 0.06, ground + tall + 0.05, ground + high - 0.05, d + 0.008), void uprights(leaf, 0.04)
  // A row of lights across the head of it.
  if (kind === 'carriage') s.pane(panes.room, l + 0.12, r - 0.12, ground + 3 * tall + 0.09, ground + high - 0.12, d + 0.01)
  uprights(kind === 'carriage' ? line : line, kind === 'carriage' ? 0.025 : 0.02)
  function uprights(color: string, half: number) {
    for (let k = 1; k < n; k++) s.pane(color, l + each * k - half, l + each * k + half, ground, ground + high, d + 0.016)
  }
}
/** A railing between two places on a wall's face, `out` metres in front of it: a top rail, a foot rail, and bars or a sheet of glass. */
export function railing(s: Side, a: [m: number, out: number], b: [m: number, out: number], floor: number, color: string, kind: 'bars' | 'glass' | 'balusters' = 'bars', high = 1) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (long < 0.2) return
  const at = (k: number, z: number) => s.at(a[0] + (b[0] - a[0]) * k, floor + z, a[1] + (b[1] - a[1]) * k)
  const strip = (paint: string, k0: number, k1: number, z0: number, z1: number) => s.t.quad(paint, at(k0, z0), at(k1, z0), at(k1, z1), at(k0, z1))
  strip(color, 0, 1, high - (kind === 'bars' ? 0.05 : 0.09), high)
  if (kind === 'glass') strip('#a9bcbc', 0, 1, 0.06, high - 0.09)
  else strip(color, 0, 1, 0.07, kind === 'bars' ? 0.11 : 0.15)
  const pace = kind === 'glass' ? 1.3 : kind === 'bars' ? 0.2 : 0.24
  const n = Math.max(1, Math.round(long / pace)),
    half = (kind === 'bars' ? 0.014 : kind === 'glass' ? 0.02 : 0.045) / long
  for (let i = kind === 'balusters' ? 0 : 0; i <= n; i++) strip(color, Math.max(0, i / n - half), Math.min(1, i / n + half), 0, high)
}
/** An upright box standing `out` metres in front of a wall: a post, a pier, a machine. Its foot is not drawn. */
export function post(s: Side, m: number, out: number, wide: number, deep: number, foot: number, top: number, color: string, lid = color) {
  const [l, r, p, q] = [m - wide / 2, m + wide / 2, out - deep / 2, out + deep / 2]
  s.pane(color, l, r, foot, top, q)
  s.pane(color, l, r, foot, top, p)
  for (const at of [l, r]) s.t.quad(color, s.at(at, foot, p), s.at(at, foot, q), s.at(at, top, q), s.at(at, top, p))
  s.t.quad(lid, s.at(l, top, p), s.at(r, top, p), s.at(r, top, q), s.at(l, top, q))
}
/** A small roof falling away from the wall over a window or a door: its slope, its edge and its two ends. */
export function hood(s: Side, l: number, r: number, z: number, out: number, rise: number, paint: { roof: string; edge: string }) {
  s.t.quad(paint.roof, s.at(l, z, out), s.at(r, z, out), s.at(r, z + rise, 0), s.at(l, z + rise, 0))
  s.pane(paint.edge, l, r, z - 0.09, z, out)
  for (const at of [l, r]) s.t.quad(paint.edge, s.at(at, z - 0.09, out), s.at(at, z, out), s.at(at, z + rise, 0), s.at(at, z - 0.09 - out * 0.5, 0))
}
/** A flat slab standing out of a wall: a canopy, a balcony, a band. Its underside is drawn where it can be seen. */
export function slab(s: Side, l: number, r: number, z0: number, z1: number, out: number, color: string, top = color) {
  s.pane(color, l, r, z0, z1, out)
  s.t.quad(top, s.at(l, z1), s.at(r, z1), s.at(r, z1, out), s.at(l, z1, out))
  if (out > 0.12) for (const at of [l, r]) s.t.quad(color, s.at(at, z0), s.at(at, z0, out), s.at(at, z1, out), s.at(at, z1))
}
/** A round or an oval window, a pipe, a medallion: eight corners. */
export function disc(s: Side, color: string, m: number, z: number, wide: number, high: number, d: number) {
  const on = (k: number) => s.at(m + wide * Math.cos((Math.PI * (k + 0.5)) / 4), z + high * Math.sin((Math.PI * (k + 0.5)) / 4), d)
  s.t.quad(color, on(0), on(1), on(2), on(3))
  s.t.quad(color, on(3), on(4), on(7), on(0))
  s.t.quad(color, on(4), on(5), on(6), on(7))
}
/** Where the two sides of a pointed arch run, from the spring to the point: `k` from 0 to 3. */
const pointed = (half: number, rise: number, k: number): XY => [[half, 0], [half * 0.86, rise * 0.42], [half * 0.52, rise * 0.76], [0, rise]][k] as XY
/** The filled head of a pointed window. */
export function lancet(s: Side, color: string, l: number, r: number, z: number, rise: number, d: number) {
  const m = (l + r) / 2,
    half = (r - l) / 2
  for (const way of [-1, 1]) {
    const [a, b, c] = [1, 2, 3].map((k) => pointed(half, rise, k))
    s.t.quad(color, s.at(m, z, d), s.at(m + way * half, z, d), s.at(m + way * a[0], z + a[1], d), s.at(m + way * b[0], z + b[1], d))
    s.t.quad(color, s.at(m, z, d), s.at(m + way * b[0], z + b[1], d), s.at(m + way * c[0], z + c[1], d))
  }
}
/** A band round a pointed head. */
export function ogive(s: Side, color: string, m: number, half: number, z: number, rise: number, wide: number, d: number) {
  for (const way of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const [a, b, c, e] = [pointed(half, rise, k), pointed(half, rise, k + 1), pointed(half + wide, rise + wide * 1.3, k + 1), pointed(half + wide, rise + wide * 1.3, k)]
      s.t.quad(color, ...([a, b, c, e].map(([x, y]) => s.at(m + way * x, z + y, d)) as [V, V, V, V]))
    }
}
