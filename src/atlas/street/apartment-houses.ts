// Two apartment houses of 1925 on Davis Boulevard, drawn by hand: the Palace of Florence and the Palmerin.
//
// How they were read. Each house was measured in a frame of its own, laid along its boulevard front: masses, roofs,
// ledges and sills from the USGS lidar of January 2025, and the places of windows, doors, arches and ornament from
// photographs, each fitted to the measured corners of the house so that a point in the picture gives a place on the wall
// (good to a hand or two near the camera, and to half a meter at the far end of a wall). The photographs are on Wikimedia
// Commons (2006 to 2009, in color) and in the collections of the Hillsborough County Public Library and the University of
// South Florida (1926 to 1973, for shape only). They were looked at, and are not in the map. What none of them shows is
// said where it is drawn. The sources, part by part, are in data/scene/places and in data/scene/looks-by-hand-2026.json.
import { ShapeUtils, Vector2 } from 'three'
import { chance } from '../flora'
import { laid } from '../surface'
import type { SceneBuilding } from '../../content/scene'
import { local } from '../geo'
import { Side, shaded } from './house'
import type { Models } from './models'
import { Tools, type Face, type Finish, type Model, type Part, type Provenance } from './parts'
import { unitKinds } from './roof'
import { unit } from './rooftop'
import type { V } from './route'
import type { Tint } from './villa-de-leon'

type XY = [number, number]
/** The height of the lawns in the scene. The houses are measured up from the ground at their foot. */
const lawn = 0.5

// ---------------------------------------------------------------------------------------------------------------------
// The kit both houses are drawn with.

/**
 * An opening in a wall: its middle along the wall, its foot, its width, its height up to where the head begins, and how
 * far the head rises over that. The head is a half round, with `lancet` two arcs that meet in a point, or with `head` a
 * drawn shape, the same on both sides. `floor` is what a deep one is paved with, where that is not the paint of the wall.
 */
type Opening = { m: number; z: number; wide: number; high: number; arch?: number; lancet?: boolean; head?: XY[]; deep?: number; floor?: string }
/** The share of the rise that a head of a drawn shape has reached at a share of the way from the middle to the jamb. */
const risen = (shape: XY[], k: number) => {
  const i = Math.max(1, shape.findIndex(([at]) => at <= k + 1e-9))
  const [[a, p], [b, q]] = [shape[i - 1], shape[i]]
  return p + ((q - p) * (a - Math.min(a, k))) / (a - b)
}
const headAt = (o: Opening, m: number) => {
  const half = o.wide / 2,
    k = Math.min(half, Math.abs(m - o.m)),
    foot = o.z + o.high
  if (!o.arch) return foot
  if (o.head) return foot + o.arch * risen(o.head, k / half)
  if (!o.lancet) return foot + o.arch * Math.sqrt(Math.max(0, 1 - (k / half) ** 2))
  const r = (o.arch ** 2 + half * half) / (2 * half)
  return foot + Math.sqrt(Math.max(0, r * r - (k + r - half) ** 2))
}
const steps = (o: Opening) => (!o.arch ? 1 : o.wide > 1.25 ? 8 : 6)
/** The places along an opening where its head is cut: even steps, but closer together where a round head stands steep. */
const cutsOf = (o: Opening) => {
  if (o.arch && o.head) return [...o.head.map(([k]) => o.m - (o.wide / 2) * k), ...o.head.slice(0, -1).reverse().map(([k]) => o.m + (o.wide / 2) * k)]
  const n = steps(o)
  return Array.from({ length: n + 1 }, (_, i) => o.m - (o.wide / 2) * (o.arch && !o.lancet ? Math.cos((Math.PI * i) / n) : 1 - (2 * i) / n))
}
/** How much darker the sides and head of an opening are, where the sky does not reach. */
const reveal = -0.2
/**
 * A wall from a to b (left to right as seen from outside) with openings cut through it, up to a level or a sloping top.
 * With `bare` the openings get no sides of their own.
 */
function wall(t: Tools, color: string, a: XY, b: XY, foot: number, top: number | [number, number], holes: Opening[] = [], bare = false) {
  const s = new Side(t, a, b)
  const [ta, tb] = typeof top === 'number' ? [top, top] : top
  const crest = (m: number) => ta + ((tb - ta) * m) / s.long
  // It is laid story by story: the round heads of one row of windows need no joints in the wall over the next. Each story
  // runs a finger into the one over it, in the same plane and the same paint, so that no light shows between them. For the
  // same reason each strip runs a little under its neighbors at either side: strips that only touch show as hairlines.
  const lap = (m: number, by: number) => (m <= 0 || m >= s.long ? m : m + by)
  const levels: number[] = []
  let done = -Infinity
  for (const h of [...holes].sort((g, h) => g.z - h.z)) {
    if (done > -Infinity && h.z > done + 0.05 && h.z > foot + 0.1 && (h.z + done) / 2 < Math.min(ta, tb) - 0.05) levels.push((h.z + done) / 2)
    done = Math.max(done, h.z + h.high + (h.arch ?? 0))
  }
  ;[...levels, Infinity].forEach((over, k) => {
    const under = k ? levels[k - 1] : foot
    const row = holes.filter((h) => h.z < over && h.z + h.high + (h.arch ?? 0) > under)
    const top = (m: number) => (over === Infinity ? crest(m) : over + 0.012)
    const at = [...new Set([0, s.long, ...row.flatMap(cutsOf)])].filter((m) => m >= 0 && m <= s.long).sort((p, q) => p - q)
    for (let i = 0; i + 1 < at.length; i++) {
      const [p, q] = [at[i], at[i + 1]]
      if (q - p < 0.002) continue
      const [mid, l, r] = [(p + q) / 2, lap(p, -0.006), lap(q, 0.006)]
      let [lp, lq] = [under, under]
      for (const h of row.filter((h) => Math.abs(mid - h.m) < h.wide / 2).sort((g, h) => g.z - h.z)) {
        if (h.z > Math.min(lp, lq) + 0.002) t.quad(color, s.at(l, lp), s.at(r, lq), s.at(r, h.z), s.at(l, h.z))
        ;[lp, lq] = [headAt(h, p), headAt(h, q)]
      }
      if (Math.max(top(p) - lp, top(q) - lq) > 0.002) t.quad(color, s.at(l, lp), s.at(r, lq), s.at(r, top(q)), s.at(l, top(p)))
    }
  })
  if (!bare) for (const h of holes) sides(s, h, color)
  return s
}
/** The foot, the sides and the head of an opening, back into the wall. */
function sides(s: Side, h: Opening, color: string, foot = true) {
  const d = -(h.deep ?? 0.16),
    [l, r, up] = [h.m - h.wide / 2, h.m + h.wide / 2, h.z + h.high],
    shade = shaded(color, reveal)
  if (foot) s.t.quad(h.floor ?? color, s.at(l, h.z), s.at(r, h.z), s.at(r, h.z, d), s.at(l, h.z, d))
  for (const m of [l, r]) s.t.quad(shade, s.at(m, h.z), s.at(m, up), s.at(m, up, d), s.at(m, h.z, d))
  const cuts = cutsOf(h)
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [p, q] = [cuts[i], cuts[i + 1]]
    s.t.quad(shade, s.at(p, headAt(h, p)), s.at(q, headAt(h, q)), s.at(q, headAt(h, q), d), s.at(p, headAt(h, p), d))
  }
}
/** Fills an opening with one tone, `back` from the face of the wall, up to `border` from its edge. */
function fill(s: Side, h: Opening, color: string, back: number, border = 0) {
  const o = { ...h, z: h.z + border, wide: h.wide - 2 * border, high: h.high - (h.arch ? border : 2 * border), ...(h.arch ? { arch: h.arch - border } : {}) }
  s.pane(color, o.m - o.wide / 2, o.m + o.wide / 2, o.z, o.z + o.high, back)
  if (o.arch) lunette(s, { ...o, z: o.z + o.high, high: 0 }, color, back)
}
/** The head of an opening alone, filled. */
function lunette(s: Side, o: Opening, color: string, back: number) {
  const cuts = cutsOf(o)
  for (let i = 0; i + 1 < cuts.length; i++) s.t.quad(color, s.at(cuts[i], o.z, back), s.at(cuts[i + 1], o.z, back), s.at(cuts[i + 1], headAt(o, cuts[i + 1]), back), s.at(cuts[i], headAt(o, cuts[i]), back))
}
/** The glass, its paler upper lights, a white blind behind some of it, and an opening whose depth is dark. */
const panes = { low: '#2e3a40', high: '#3d4d55', blind: '#c9cbc6', depth: '#2b2a29' }
type Sash = { frame: string; leaves?: number; cols?: number; rows?: number; blind?: number; border?: number; post?: number; hung?: boolean; panel?: number }
/**
 * A window or a pair of glazed doors set in an opening: its frame, leaves, bars, the lights of an arched head over their
 * own rail, and a blind drawn part of the way down. `hung` is a sash window with its meeting rail, `panel` how much of a
 * door is solid at its foot, `post` half the width of the frame between two leaves.
 */
function glazed(s: Side, h: Opening, { frame, leaves = 2, cols = 2, rows = 4, blind = 0, border = 0.075, post = 0.045, hung = false, panel = 0 }: Sash) {
  const d = -(h.deep ?? 0.16),
    [l, r] = [h.m - h.wide / 2 + border, h.m + h.wide / 2 - border],
    [lo, hi] = [h.z + border + h.high * panel, h.z + h.high - (h.arch ? 0.03 : border)],
    bar = 0.034
  fill(s, h, frame, d)
  const leaf = (r - l) / leaves
  for (let k = 0; k < leaves; k++) {
    const [p, q] = [l + leaf * k + (k ? post : 0), l + leaf * (k + 1) - (k + 1 < leaves ? post : 0)]
    // The two tones of the glass meet and do not overlap.
    const split = lo + (hi - lo) * (hung ? 1 - Math.max(0.45, blind) : 0.55)
    s.pane(panes.low, p, q, lo, split, d + 0.012)
    s.pane(blind ? panes.blind : panes.high, p, q, split, hi, d + 0.012)
    for (let i = 1; i < cols; i++) s.pane(frame, p + ((q - p) * i) / cols - bar / 2, p + ((q - p) * i) / cols + bar / 2, lo, hi, d + 0.026)
  }
  for (let i = 1; i < rows; i++) {
    const z = lo + ((hi - lo) * i) / rows,
      thick = hung && i * 2 === rows ? 0.05 : bar / 2
    s.pane(frame, l, r, z - thick, z + thick, d + 0.028)
  }
  if (!h.arch) return
  // The lights of the head: spokes from the middle of its foot, or in a pointed head two bars and a rail.
  const foot = h.z + h.high + 0.05,
    o: Opening = { ...h, z: foot, wide: r - l, high: 0, arch: h.arch - 0.05 - border }
  lunette(s, o, panes.high, d + 0.012)
  if (h.wide < 0.5) return
  if (h.lancet) {
    for (const k of [-1 / 3, 1 / 3]) s.pane(frame, h.m + ((r - l) / 2) * k - bar / 2, h.m + ((r - l) / 2) * k + bar / 2, foot, headAt(o, h.m + ((r - l) / 2) * k), d + 0.026)
    const z = foot + o.arch! * 0.45
    s.pane(frame, l + 0.09, r - 0.09, z - bar / 2, z + bar / 2, d + 0.026)
    return
  }
  for (const turn of h.wide < 0.75 ? [90] : [40, 90, 140]) {
    const [c, e] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
    const tip = [h.m + ((r - l) / 2) * c, foot + o.arch! * e]
    const [x, y] = [(-e * bar) / 2, (c * bar) / 2]
    s.t.quad(frame, s.at(h.m - x, foot - y, d + 0.026), s.at(tip[0] - x, tip[1] - y, d + 0.026), s.at(tip[0] + x, tip[1] + y, d + 0.026), s.at(h.m + x, foot + y, d + 0.026))
  }
}
/** A sill: a slab under one opening or a row of them, its underside in shade. */
function sill(s: Side, l: number, r: number, z: number, color: string, proud = 0.12, high = 0.13) {
  s.block(color, l, r, z - high, z, proud)
  s.t.quad(shaded(color, -0.25), s.at(l, z - high), s.at(r, z - high), s.at(r, z - high, proud), s.at(l, z - high, proud))
}
/** Cuts openings of one kind at the places given, in a run of them along a wall. */
const row = (at: number[], o: Omit<Opening, 'm'>): Opening[] => at.map((m) => ({ m, ...o }))

/** A level area over a ring of corners. */
function level(t: Tools, color: string, ring: XY[], z: number, holes: XY[][] = []) {
  const all = [...ring, ...holes.flat()],
    flat = (r: XY[]) => r.map(([x, y]) => new Vector2(x, y))
  for (const [a, b, c] of ShapeUtils.triangulateShape(flat(ring), holes.map(flat))) t.quad(color, [...all[a], z], [...all[b], z], [...all[c], z])
}
const rect = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
/** A beam along a line in space: its two sides, its top, and its underside where it can be seen. */
function beam(t: Tools, color: string, a: V, b: V, wide: number, lo: number, hi: number, under = false) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    [x, y] = [((b[1] - a[1]) / l) * (wide / 2), (-(b[0] - a[0]) / l) * (wide / 2)]
  const at = (p: V, k: number, z: number): V => [p[0] + x * k, p[1] + y * k, p[2] + z]
  for (const k of [1, -1]) t.quad(color, at(a, k, lo), at(b, k, lo), at(b, k, hi), at(a, k, hi))
  t.quad(color, at(a, 1, hi), at(b, 1, hi), at(b, -1, hi), at(a, -1, hi))
  if (under) t.quad(shaded(color, -0.3), at(a, 1, lo), at(b, 1, lo), at(b, -1, lo), at(a, -1, lo))
}
/** A cast balustrade over a line of floor levels: a curb, square balusters under a rail, and a post at each corner. */
function balustrade(t: Tools, color: string, line: V[], high = 0.9, pace = 0.23, posts = line.map((_, i) => i)) {
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]]
    beam(t, color, a, b, 0.2, -0.02, 0.12)
    beam(t, color, a, b, 0.22, high - 0.13, high, true)
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(l / pace))
    for (let k = 0; k < n; k++) {
      const m = (k + 0.5) / n,
        at = [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * m)
      upright(t, color, at[0], at[1], at[2] + 0.1, at[2] + high - 0.11, 0.09)
    }
  }
  for (const i of posts) {
    const [x, y, z] = line[i]
    t.box(color, x, y, z - 0.03, 0.26, 0.26, high + 0.07)
  }
}
/** A square bar standing up, without its ends. */
function upright(t: Tools, color: string, x: number, y: number, z0: number, z1: number, wide: number) {
  const r = wide / 2,
    ring: XY[] = [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]]
  ring.forEach((p, i) => t.quad(i % 2 ? shaded(color, -0.06) : color, [...p, z0], [...ring[(i + 1) % 4], z0], [...ring[(i + 1) % 4], z1], [...p, z1]))
}
/** Thin iron bars between two rails over a line of floor levels. */
function ironRail(t: Tools, color: string, line: V[], high = 0.85, pace = 0.15) {
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    beam(t, color, a, b, 0.04, high - 0.04, high)
    beam(t, color, a, b, 0.025, 0.08, 0.11)
    for (let k = 1; k < Math.round(l / pace); k++) {
      const m = k / Math.round(l / pace),
        at = (z: number, side: number): V => [a[0] + (b[0] - a[0]) * m + u[0] * side * 0.011, a[1] + (b[1] - a[1]) * m + u[1] * side * 0.011, a[2] + (b[2] - a[2]) * m + z]
      t.quad(color, at(0.08, -1), at(0.08, 1), at(high - 0.03, 1), at(high - 0.03, -1))
    }
  }
}
/** A round disc or an oval standing off a wall, its edge a little darker. */
function plate(s: Side, color: string, m: number, z: number, wide: number, tall: number, proud: number, n = 12, back = 0) {
  const at = (i: number, out: number) => s.at(m + (wide / 2) * Math.cos((i * 2 * Math.PI) / n), z + (tall / 2) * Math.sin((i * 2 * Math.PI) / n), out)
  for (let i = 0; i < n; i++) {
    s.t.quad(color, s.at(m, z, proud), at(i, proud), at(i + 1, proud))
    if (proud - back > 0.02) s.t.quad(shaded(color, -0.14), at(i, back), at(i + 1, back), at(i + 1, proud), at(i, proud))
  }
}
/** A small carved shield: a broad head drawn to a point, with a darker field inside its edge. */
function shield(s: Side, color: string, m: number, z: number, wide: number, tall: number) {
  const shape = (k: number): [number, number][] => [[-0.5, 0.5], [-0.5, -0.05], [0, -0.5], [0.5, -0.05], [0.5, 0.5]].map(([x, y]) => [m + x * wide * k, z + y * tall * k])
  for (const [k, out, tone] of [[1, 0.06, color], [0.66, 0.075, shaded(color, -0.13)]] as const) {
    const p = shape(k)
    s.t.quad(tone, s.at(...p[1], out), s.at(...p[3], out), s.at(...p[4], out), s.at(...p[0], out))
    s.t.quad(tone, s.at(...p[1], out), s.at(...p[2], out), s.at(...p[3], out))
  }
  const p = shape(1)
  for (let i = 0; i + 1 < p.length; i++) s.t.quad(shaded(color, -0.18), s.at(...p[i]), s.at(...p[i + 1]), s.at(...p[i + 1], 0.06), s.at(...p[i], 0.06))
}
/** An S scroll of flat iron in a plane through two directions from a point: `along` out and `up` high. */
function scroll(t: Tools, color: string, from: V, along: V, up: number, bar = 0.03) {
  const r = 0.27
  const path = [...[-70, 0, 70, 140, 200].map((a) => [a, 0.5 - r]), ...[20, -40, -110, -180, -250].map((a) => [a, r - 0.5])].map(([a, c]): XY => [0.5 + r * 1.6 * Math.cos((a * Math.PI) / 180), 0.5 + c + r * Math.sin((a * Math.PI) / 180)])
  const at = ([p, q]: XY): V => [from[0] + along[0] * p, from[1] + along[1] * p, from[2] + along[2] * p + up * q]
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b] = [at(path[i]), at(path[i + 1])]
    t.rod(color, a, b, bar / 2, bar / 2, 3)
  }
}
/** An iron lantern: a tapered cage of pale glass under a peaked cap. */
function lantern(t: Tools, color: string, x: number, y: number, z: number, size = 0.5) {
  const ring = (r: number): XY[] => rect(x - r, y - r, x + r, y + r),
    [low, high, cap] = [ring(size * 0.17), ring(size * 0.3), ring(size * 0.36)]
  t.slab(color, low, z - size * 0.08, z)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    t.quad('#e9dcb4', [...low[i], z], [...low[j], z], [...high[j], z + size * 0.7], [...high[i], z + size * 0.7])
    t.rod(color, [...low[i], z], [...high[i], z + size * 0.7], 0.014, 0.014, 3)
    t.quad(color, [...cap[i], z + size * 0.7], [...cap[j], z + size * 0.7], [x, y, z + size * 1.15])
  }
}
/** A round column with its base and cap. */
function column(t: Tools, color: string, x: number, y: number, z0: number, z1: number, r: number, n = 8) {
  t.rod(color, [x, y, z0 + 0.14], [x, y, z1 - 0.18], r, r * 0.88, n)
  t.box(color, x, y, z0, r * 2.7, r * 2.7, 0.08)
  t.rod(color, [x, y, z0 + 0.08], [x, y, z0 + 0.16], r * 1.25, r * 1.1, n)
  t.rod(color, [x, y, z1 - 0.2], [x, y, z1 - 0.07], r * 0.95, r * 1.35, n)
  t.box(color, x, y, z1 - 0.08, r * 2.9, r * 2.9, 0.08)
}
/**
 * A row of round arches on columns with nothing in it, cut through a wall by `wall`: one opening from the sill to the
 * springing, and the arches over it. The columns are put in with it.
 */
type Arcade = { at: number; count: number; pace: number; wide: number; sill: number; spring: number; deep: number; rise?: number }
function arcadeHoles(a: Arcade): Opening[] {
  const all = (a.count - 1) * a.pace + a.wide
  return [
    { m: a.at, z: a.sill, wide: all, high: a.spring - a.sill, deep: a.deep },
    ...Array.from({ length: a.count }, (_, i): Opening => ({ m: a.at + (i - (a.count - 1) / 2) * a.pace, z: a.spring, wide: a.wide, high: 0.001, arch: a.rise ?? a.wide / 2, deep: a.deep })),
  ]
}
function arcade(s: Side, a: Arcade, color: string, trim: string, r: number) {
  const [whole, ...heads] = arcadeHoles(a),
    shade = shaded(color, reveal),
    d = -a.deep
  s.t.quad(color, s.at(a.at - whole.wide / 2, a.sill), s.at(a.at + whole.wide / 2, a.sill), s.at(a.at + whole.wide / 2, a.sill, d), s.at(a.at - whole.wide / 2, a.sill, d))
  for (const m of [-1, 1]) s.t.quad(shade, s.at(a.at + (m * whole.wide) / 2, a.sill), s.at(a.at + (m * whole.wide) / 2, a.spring), s.at(a.at + (m * whole.wide) / 2, a.spring, d), s.at(a.at + (m * whole.wide) / 2, a.sill, d))
  for (const h of heads) {
    const cuts = cutsOf(h)
    for (let i = 0; i + 1 < cuts.length; i++) s.t.quad(shade, s.at(cuts[i], headAt(h, cuts[i])), s.at(cuts[i + 1], headAt(h, cuts[i + 1])), s.at(cuts[i + 1], headAt(h, cuts[i + 1]), d), s.at(cuts[i], headAt(h, cuts[i]), d))
  }
  for (let i = 0; i + 1 < heads.length; i++) {
    const m = (heads[i].m + heads[i + 1].m) / 2,
      [x, y] = s.at(m, 0, d / 2),
      gap = a.pace - a.wide
    // The foot of the wall between two arches rests on a block over the column.
    s.t.quad(shade, s.at(m - gap / 2, a.spring), s.at(m + gap / 2, a.spring), s.at(m + gap / 2, a.spring, d), s.at(m - gap / 2, a.spring, d))
    column(s.t, trim, x, y, a.sill, a.spring, r)
  }
}

// ---- Light.
/** The way to the sun of the map's fixed light (light.ts, `fixedSun`), in the scene's axes. */
const sunward: V = [0.649, 0.743, -0.162]
/**
 * Both fronts look southwest, away from the map's sun, where its shade turns cream to gray and paint to mud. The
 * photographs show those same walls in open shade, pale and full of color, so the faces turned from the sun are painted
 * a little lighter and those half turned half as much; those in full sun are held back a little. `kin` lists the paints this is done to, with the share each
 * channel gains; the finish of each goes with it. Three more numbers give what full sun does to it, where that differs.
 */
function inShade(parts: Part[], kin: Map<string, number[]>) {
  for (const part of parts)
    part.faces = part.faces.map((face) => {
      const [paint, a, b, c, d] = face,
        gain = kin.get(paint)
      if (!gain) return face
      const [u, v] = [b.map((p, i) => p - a[i]), c.map((p, i) => p - a[i])]
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        long = Math.hypot(...n) || 1
      // Level faces have the sky; the faces of a wall wind as seen from outside, those of a rod or a beam may not, and are left.
      if (Math.abs(n[1]) > 0.5 * long) return face
      const sun = (n[0] * sunward[0] + n[2] * sunward[2]) / long
      // Full sun bleaches the paint, which is held back a little there.
      const k = sun < 0.05 ? 1 : sun < 0.3 ? 0.5 : sun < 0.5 ? 0 : -0.5
      if (!k) return face
      const made = times(paint, (k < 0 && gain.length > 3 ? gain.slice(3) : gain.slice(0, 3)).map((g) => 1 + g * k)),
        stuff = part.finish?.[paint]
      if (stuff) part.finish![made] = stuff
      return [made, a, b, c, d] as Face
    })
}

// ---- Tiles.
/** A tone with each of its channels multiplied. */
const times = (hex: string, by: number[]) => '#' + by.map((k, i) => Math.round(Math.min(255, parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * k)).toString(16).padStart(2, '0')).join('')
const crowns = (tile: string) => [times(tile, [1.12, 1.05, 0.98]), times(tile, [1.02, 0.92, 0.84]), times(tile, [1.2, 1.12, 1.04]), times(tile, [0.94, 0.82, 0.74])]
/**
 * The ends of the tiles along an eave from a to b (outside on the right): half rounds with dark mouths, one for each row
 * that the roof's shader draws on the slope behind it (surface.ts counts the rows from the scene's zero).
 */
function tileEnds(t: Tools, tile: string, a: V, b: V, rise = 0.35, n = 4) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
    pitch = laid['barrel-tile']!.piece[0],
    tones = crowns(tile),
    // In the shade of its own tile: a darker clay, for a black one read as a gap from above.
    mouth = times(tile, [0.62, 0.54, 0.5])
  const [p, q] = [t.point(...a), t.point(...b)],
    start = -(p[0] * (q[0] - p[0]) + p[2] * (q[2] - p[2])) / l
  for (let k = Math.floor((start - l) / pitch) - 1; k * pitch < start; k++) {
    const m = start - pitch * (k + 0.5)
    if (m < 0.08 || m > l - 0.08) continue
    const at = (out: number, i: number, by = 1): V => {
      const [c, s] = [Math.cos((Math.PI * i) / n) * by, Math.sin((Math.PI * i) / n) * by]
      return [a[0] + u[0] * (m + 0.4 * pitch * c) + u[1] * out, a[1] + u[1] * (m + 0.4 * pitch * c) - u[0] * out, a[2] + ((b[2] - a[2]) * m) / l - 0.05 - out * rise + 0.12 * s]
    }
    const tone = tones[Math.floor(chance(k, Math.round(p[0] * 10), 5) * tones.length)]
    for (let i = 0; i < n; i++) t.quad(tone, at(0.08, i), at(0.08, i + 1), at(-0.12, i + 1), at(-0.12, i))
    if (n === 3) t.quad(mouth, at(0.082, 0, 0.9), at(0.082, 1, 0.9), at(0.082, 2, 0.9), at(0.082, 3, 0.9))
    else for (let i = 1; i < n; i++) {
      t.quad(mouth, at(0.082, 0, 0.9), at(0.082, i, 0.9), at(0.082, i + 1, 0.9))
    }
  }
}
/** Half-round tiles laid one over the next along a line where slopes meet or end. */
function ridge(t: Tools, tile: string, a: V, b: V, r = 0.13) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    flat = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    side: XY = [(b[1] - a[1]) / flat, -(b[0] - a[0]) / flat],
    tones = crowns(tile),
    count = Math.max(1, Math.round(l / 0.55)),
    n = 4
  for (let k = 0; k < count; k++) {
    const at = (along: number, r: number, i: number): V => {
      const [c, s, m] = [Math.cos((Math.PI * i) / n) * r, Math.sin((Math.PI * i) / n) * r, along / count]
      return [a[0] + (b[0] - a[0]) * m + side[0] * c, a[1] + (b[1] - a[1]) * m + side[1] * c, a[2] + (b[2] - a[2]) * m + s - 0.03]
    }
    const tone = tones[Math.floor(chance(k, Math.round(a[0] * 10), Math.round(a[1] * 10)) * tones.length)]
    for (let i = 0; i < n; i++) t.quad(tone, at(k, r, i), at(k, r, i + 1), at(k + 1, r * 0.84, i + 1), at(k + 1, r * 0.84, i))
  }
}
/** A small tiled roof leaning on a wall, over a door: tiles, their ends, a boarded underside, and its two brackets. */
function canopy(t: Tools, s: Side, tile: string, trim: string, l: number, r: number, low: number, high: number, out: number, drop = 0.75) {
  const back = high - 0.03
  t.quad(tile, s.at(l, low, out), s.at(r, low, out), s.at(r, high, 0.01), s.at(l, high, 0.01))
  tileEnds(t, tile, s.at(l, low, out), s.at(r, low, out), (high - low) / out)
  s.block(trim, l + 0.04, r - 0.04, low - 0.2, low - 0.05, out - 0.05)
  s.t.quad(shaded(trim, -0.2), s.at(l + 0.04, low - 0.2, 0), s.at(r - 0.04, low - 0.2, 0), s.at(r - 0.04, low - 0.2, out - 0.05), s.at(l + 0.04, low - 0.2, out - 0.05))
  for (const m of [l, r]) {
    t.quad(trim, s.at(m, low - 0.05, out), s.at(m, low - 0.05, 0), s.at(m, back, 0), s.at(m, low, out))
    ridge(t, tile, s.at(m, low + 0.02, out), s.at(m, high + 0.02, 0.02), 0.09)
  }
  for (const m of [l + 0.12, r - 0.12]) {
    // A bracket cut to a curve, thick at the wall.
    for (const k of [-0.06, 0.06]) t.quad(trim, s.at(m + k, low - 0.2, 0), s.at(m + k, low - 0.2, out * 0.75), s.at(m + k, low - 0.38, out * 0.4), s.at(m + k, low - 0.2 - drop, 0.02))
    t.quad(shaded(trim, -0.1), s.at(m - 0.06, low - 0.2 - drop, 0.06), s.at(m + 0.06, low - 0.2 - drop, 0.06), s.at(m + 0.06, low - 0.36, out * 0.42), s.at(m - 0.06, low - 0.36, out * 0.42))
    t.quad(shaded(trim, -0.05), s.at(m - 0.06, low - 0.36, out * 0.42), s.at(m + 0.06, low - 0.36, out * 0.42), s.at(m + 0.06, low - 0.2, out * 0.76), s.at(m - 0.06, low - 0.2, out * 0.76))
  }
}
/** A downspout of gray metal under its square hopper. */
function downspout(s: Side, m: number, foot: number, top: number, color: string) {
  s.block(shaded(color, 0.08), m - 0.05, m + 0.05, foot, top - 0.3, 0.1)
  s.block(color, m - 0.14, m + 0.14, top - 0.34, top, 0.2)
  s.t.quad(shaded(color, -0.2), s.at(m - 0.14, top - 0.34), s.at(m + 0.14, top - 0.34), s.at(m + 0.14, top - 0.34, 0.2), s.at(m - 0.14, top - 0.34, 0.2))
}
/**
 * An air conditioner of these houses: a round drum of fins under a pale rim, a dark guard over its fan and the motor in the
 * middle, off the roof on two bars. Both roofs have them in small groups (aerial of the winter of 2022, lidar of 2025).
 */
function drum(t: Tools, x: number, y: number, z0: number, z1: number, r = 0.38) {
  const n = 8,
    at = (i: number, r: number, z: number): V => [x + r * Math.cos((i * 2 * Math.PI) / n), y + r * Math.sin((i * 2 * Math.PI) / n), z],
    { drum: body, rim, guard } = plant
  for (let i = 0; i < n; i++) {
    t.quad(i % 2 ? body : shaded(body, -0.12), at(i, r, z0), at(i + 1, r, z0), at(i + 1, r, z1 - 0.07), at(i, r, z1 - 0.07))
    t.quad(rim, at(i, r * 1.03, z1 - 0.07), at(i + 1, r * 1.03, z1 - 0.07), at(i + 1, r * 1.03, z1), at(i, r * 1.03, z1))
    t.quad(rim, at(i, r * 1.03, z1), at(i + 1, r * 1.03, z1), at(i + 1, r * 0.74, z1), at(i, r * 0.74, z1))
    t.quad(guard, [x, y, z1 - 0.012], at(i, r * 0.76, z1 - 0.012), at(i + 1, r * 0.76, z1 - 0.012))
  }
  t.quad(rim, at(0, r * 0.27, z1), at(2, r * 0.27, z1), at(4, r * 0.27, z1), at(6, r * 0.27, z1))
}
const plant = { drum: '#b6bab3', rim: '#e6e6df', guard: '#565c5b', bar: '#a9aba6', lid: '#d5d1c5' }
/** A group of them in a row on two bars, from the first to the last. */
function drums(t: Tools, deck: number, row: XY[], { foot = 0.38, top = 1.16, r = 0.38 } = {}) {
  for (const [x, y] of row) drum(t, x, y, deck + foot, deck + top, r)
  const [a, b] = [row[0], row.at(-1)!],
    l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    u: XY = row.length > 1 ? [(b[0] - a[0]) / l, (b[1] - a[1]) / l] : [1, 0]
  for (const k of [-0.24, 0.24]) {
    const at = (p: XY, out: number): V => [p[0] + u[0] * out - u[1] * k, p[1] + u[1] * out + u[0] * k, deck + foot - 0.06]
    beam(t, plant.bar, at(a, -0.5), at(b, 0.5), 0.07, -0.05, 0.05)
    for (const [p, out] of [[a, -0.42], [b, 0.42]] as [XY, number][]) upright(t, plant.bar, at(p, out)[0], at(p, out)[1], deck, deck + foot - 0.08, 0.06)
  }
}
/** The fittings the lidar found on a roof, each at its size, standing on the deck as it is drawn here. `named` tells which kinds are wanted: the rest is drawn by hand. */
function fittings(t: Tools, b: SceneBuilding, into: (x: number, z: number) => XY, deckAt: (at: XY) => number | undefined, wallTone: string, named: (kind: string, at: XY) => boolean) {
  const [x0, z0] = local(b.ring[0] as [number, number])
  for (const [x, z, long, wide, turn, base, top, kind] of b.shape?.u ?? []) {
    const [ux, uz] = [Math.sin((turn * Math.PI) / 180), -Math.cos((turn * Math.PI) / 180)],
      at = (u: number, v: number) => into(x0 + (x + ux * u - uz * v) / 100, z0 + (z + uz * u + ux * v) / 100),
      [l, w] = [long / 2, wide / 2],
      place = into(x0 + x / 100, z0 + z / 100),
      deck = deckAt(place)
    if (deck === undefined || !named(unitKinds[kind] ?? 'other', place)) continue
    const ring = [at(-l, -w), at(l, -w), at(l, w), at(-l, w)],
      twice = ring.reduce((n, [p, q], i) => n + p * ring[(i + 1) % 4][1] - ring[(i + 1) % 4][0] * q, 0)
    unit(t, { ring: twice < 0 ? ring.reverse() : ring, base: 0, top: (top - base) / 100, kind: unitKinds[kind] ?? 'other' }, deck, wallTone, [])
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The Palace of Florence.
//
// Its own frame: x runs along the boulevard front from its north corner to the southeast, y back from the boulevard, and
// heights are over the sidewalk at that corner. The lidar shows a clean rectangle of 41.17 by 22.88 m round a court that
// opens to the boulevard.
export const palaceOfFlorence = 'city-772075'
export const palace = { origin: [13.17, -1381.56] as XY, along: [0.5924, 0.8057] as XY, long: 41.17, deep: 22.88 }
const palaceAt = (x: number, y: number, z: number): V => [palace.origin[0] + x * palace.along[0] + y * palace.along[1], lawn + z, palace.origin[1] + x * palace.along[1] - y * palace.along[0]]
const palaceFrom = (x: number, z: number): XY => {
  const [dx, dz] = [x - palace.origin[0], z - palace.origin[1]]
  return [dx * palace.along[0] + dz * palace.along[1], dx * palace.along[1] - dz * palace.along[0]]
}
const palaceSource: Provenance = {
  source: 'USGS lidar, FL Hillsborough Pinellas B24',
  date: '2025',
  confidence: 'measured',
  basis: 'Masses, stairs, balconies and roofs from the lidar. Openings and ornament fitted from photographs of 2006 to 2009 and, for the south side, of 1927. The east half of the back is estimated.',
}
/** Heights over the sidewalk, all from the lidar: a parapet's notch and the top of the battlements over it. */
const PF = {
  /** The corners of the masses along the front and to the back. */
  north: 10.88, terrace: 16.18, court: 24.98, belvedere: 35.87, end: 41.17, block: 15.28, back: 22.88, bel: 5.22,
  wing: { deck: 9.05, notch: 10.02, top: 10.35 }, tall: { deck: 12.85, notch: 13.7, top: 14.05 }, bell: { deck: 13.65, notch: 14.05, top: 14.38 },
  tower: { x: 5, y: 4.57, deck: 20.72, notch: 22.15, top: 22.5 }, stairHead: { deck: 12.35, notch: 12.72, top: 13.05 },
  floor: 0.3, landing: 3.45, gallery: 5.05,
}
/** The head of the back stair, which stands over the roof at the lane, and its window, by its place along the front. */
const stairs = { x0: 17.3, x1: 20.2, y0: 18.6 }
const stairEye: Opening = { m: 18.95, z: 9.2, wide: 0.56, high: 1.26, arch: 0.28 }
/** The small windows low in the tower, by their places along the front and back from it. The walls of the block below rise past their sills in the same plane, and are cut for them too. */
const towerEyes: { front: Opening[]; north: Opening[] } = {
  front: [{ m: 1.28, z: 13.35, wide: 0.56, high: 1.15, arch: 0.58, lancet: true }],
  north: [{ m: 3.1, z: 13.4, wide: 0.46, high: 1.03, arch: 0.24 }, { m: 1.42, z: 12.4, wide: 0.76, high: 2.22 }],
}
/**
 * Window frames are white, a little colder than the cream of the moldings. The masonry of the pavement before the doors
 * is brown, the paving of the court red tile (photographs of 2007). `deep` is the boarding over the open room of the tower,
 * `stained` and `hatch` the roof over it as the aerial of the winter of 2022 has it.
 */
const PFtone = { frame: '#f3f3ee', iron: '#2f2b28', door: '#3a2420', step: '#8b7a6c', court: '#8b7268', tiles: '#9a7a6a', pale: '#cbbfae', stone: '#f0ede4', spout: '#9b9a94', marble: '#fdfcf8', deep: '#2f2520', stained: '#b9bbb3', hatch: '#8a6a52', plaque: '#4b332c', letters: '#c9a98a', flower: '#a8323a', soil: '#5c4433', pot: '#ebe9e2' }

/**
 * A row of battlements with a V cut in the top of each, as the photographs show them, and the pale cap that follows it.
 * `lip` is the edge of the cap down the front of each, left out where no street sees that front.
 */
function battlements(t: Tools, tone: { wall: string; cap: string }, a: XY, b: XY, lv: { deck: number; notch: number; top: number }, { inside = true, lip = true } = {}) {
  const s = new Side(t, a, b),
    thick = 0.3,
    n = Math.max(2, Math.round((s.long - 0.36) / 0.635)),
    pace = (s.long - 0.36) / n,
    cut = 0.13
  const cap = (z: number, p: number, q: number) => {
    s.pane(tone.cap, p, q, z - 0.055, z + 0.01, 0.035)
    t.quad(tone.cap, s.at(p, z + 0.01, 0.035), s.at(q, z + 0.01, 0.035), s.at(q, z + 0.01, -thick), s.at(p, z + 0.01, -thick))
  }
  cap(lv.notch, 0, s.long)
  if (inside) s.pane(shaded(tone.wall, 0.12), 0, s.long, lv.deck - 0.05, lv.notch, -thick)
  for (let i = 0; i <= n; i++) {
    const [l, m, r] = [pace * i, pace * i + 0.18, pace * i + 0.36]
    t.quad(tone.wall, s.at(l, lv.notch), s.at(r, lv.notch), s.at(m, lv.top - cut))
    t.quad(tone.wall, s.at(l, lv.notch), s.at(m, lv.top - cut), s.at(l, lv.top))
    t.quad(tone.wall, s.at(r, lv.notch), s.at(r, lv.top), s.at(m, lv.top - cut))
    // From the roof behind it the cut is a hand wide and is left out.
    t.quad(tone.wall, s.at(r, lv.notch, -thick), s.at(l, lv.notch, -thick), s.at(l, lv.top - cut / 2, -thick), s.at(r, lv.top - cut / 2, -thick))
    // The two ends of a run lie in the face of the next one round the corner, and have its paint.
    for (const k of [l, r]) t.quad(k < 0.01 || k > s.long - 0.01 ? tone.wall : shaded(tone.wall, -0.05), s.at(k, lv.notch, 0), s.at(k, lv.notch, -thick), s.at(k, lv.top, -thick), s.at(k, lv.top, 0))
    for (const k of [l, r]) {
      t.quad(tone.cap, s.at(k, lv.top, 0.03), s.at(m, lv.top - cut, 0.03), s.at(m, lv.top - cut, -thick), s.at(k, lv.top, -thick))
      if (lip) t.quad(tone.cap, s.at(k, lv.top - 0.07, 0.03), s.at(m, lv.top - cut - 0.07, 0.03), s.at(m, lv.top - cut, 0.03), s.at(k, lv.top, 0.03))
    }
  }
}
/** The band under the battlements of the low wings: a molding, and under it cream pointed arches with the wall inside them, a block with a lozenge at each end. */
function blindArcade(t: Tools, tone: { wall: string; cream: string }, a: XY, b: XY, ends: [boolean, boolean] = [true, true]) {
  const s = new Side(t, a, b),
    [foot, crest, out] = [8.67, 9.68, 0.07],
    block = 0.5,
    [from, to] = [ends[0] ? block : 0, s.long - (ends[1] ? block : 0)],
    n = Math.max(1, Math.round((to - from) / 0.64)),
    pace = (to - from) / n
  s.block(tone.cream, 0, s.long, crest, crest + 0.1, 0.1)
  s.block(tone.cream, 0, s.long, crest + 0.1, crest + 0.2, 0.15)
  s.t.quad(shaded(tone.cream, -0.22), s.at(0, crest + 0.1, 0.1), s.at(s.long, crest + 0.1, 0.1), s.at(s.long, crest + 0.1, 0.15), s.at(0, crest + 0.1, 0.15))
  for (let i = 0; i < n; i++) {
    const h: Opening = { m: from + pace * (i + 0.5), z: foot, wide: pace - 0.13, high: 0.14, arch: 0.55, lancet: true },
      [l, r] = [h.m - h.wide / 2, h.m + h.wide / 2],
      cuts = [l, l + h.wide * 0.2, h.m, r - h.wide * 0.2, r]
    s.pane(tone.cream, from + pace * i, l, foot, crest, out)
    s.pane(tone.cream, r, from + pace * (i + 1), foot, crest, out)
    for (let k = 0; k + 1 < cuts.length; k++) {
      const [p, q] = [cuts[k], cuts[k + 1]]
      t.quad(tone.cream, s.at(p, headAt(h, p), out), s.at(q, headAt(h, q), out), s.at(q, crest, out), s.at(p, crest, out))
      // The shade that lies along the edge of each arch.
      t.quad(shaded(tone.wall, -0.24), s.at(p, headAt(h, p) - 0.045, 0.008), s.at(q, headAt(h, q) - 0.045, 0.008), s.at(q, headAt(h, q) + 0.02, 0.008), s.at(p, headAt(h, p) + 0.02, 0.008))
    }
  }
  ends.forEach((is, k) => {
    if (!is) return
    const [l, r] = k ? [s.long - block, s.long] : [0, block],
      m = (l + r) / 2
    s.pane(tone.cream, l, r, foot, crest, out)
    s.t.quad(shaded(tone.cream, -0.3), s.at(m - 0.1, 9.2, out + 0.006), s.at(m, 9, out + 0.006), s.at(m + 0.1, 9.2, out + 0.006), s.at(m, 9.4, out + 0.006))
    for (const e of [l, r]) t.quad(shaded(tone.cream, -0.12), s.at(e, foot), s.at(e, foot, out), s.at(e, crest, out), s.at(e, crest))
  })
}
/** A bay of a corbel table, in meters along its wall: its two edges, where its pointed arch springs, and its peak. */
type Bay = { l: number; r: number; spring: number; peak: number }
/** The shade in a hollow under a corbeled arch: how dark, and from which share of its height to which. */
const hollow = [[-0.13, 0, 0.3], [-0.27, 0.3, 0.6], [-0.42, 0.6, 1]] as const
/**
 * A projecting face carried on pointed arches between legs that slant back into the wall. `crest` is the height of its
 * top along the wall, `feet` the height of each leg's foot at the face and at the wall. Past an end of the wall the legs
 * run back to its corner. The map looks down on it, where the face hides the hollows behind the arches: so the shade in each
 * hollow is painted on the wall, all but black at the head of the arch and gone at the feet of its two legs, and the legs
 * stand pale between them down to where they run into the wall, as long and pointed as the photographs show them.
 */
function corbels(t: Tools, color: string, s: Side, out: number, [left, right]: XY, crest: [m: number, z: number][], bays: Bay[], feet: XY[]) {
  const shade = shaded(color, -0.3),
    top = (m: number) => {
      const i = Math.max(1, crest.findIndex(([at]) => at >= m - 1e-6))
      const [[p, y], [q, z]] = [crest[i - 1], crest[i]]
      return y + ((z - y) * (m - p)) / (q - p)
    },
    held = (m: number) => Math.min(s.long, Math.max(0, m))
  const holes = bays.map((b): Opening => ({ m: (b.l + b.r) / 2, z: b.spring, wide: b.r - b.l, high: 0, arch: b.peak - b.spring, lancet: true }))
  // A leg stands before the first bay, between two, and after the last.
  feet.forEach(([low, high], i) => {
    const [l, r] = [i ? bays[i - 1].r : -left, i < bays.length ? bays[i].l : s.long + right]
    for (const [p, q] of parted(l, r, crest.map(([m]) => m))) t.quad(color, s.at(p, low, out), s.at(q, low, out), s.at(q, top(q), out), s.at(p, top(p), out))
    t.quad(shaded(color, -0.13), s.at(l, low, out), s.at(r, low, out), s.at(held(r), high), s.at(held(l), high))
    for (const [m, bay] of [[l, bays[i - 1]], [r, bays[i]]] as [number, Bay | undefined][]) if (bay) t.quad(shade, s.at(m, low, out), s.at(m, bay.spring, out), s.at(held(m), bay.spring), s.at(held(m), high))
  })
  holes.forEach((h, k) => {
    const cuts = [...new Set([...cutsOf(h), ...crest.map(([m]) => m).filter((m) => Math.abs(m - h.m) < h.wide / 2)])].sort((p, q) => p - q)
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [p, q] = [cuts[i], cuts[i + 1]]
      t.quad(color, s.at(p, headAt(h, p), out), s.at(q, headAt(h, q), out), s.at(q, top(q), out), s.at(p, top(p), out))
      t.quad(shade, s.at(p, headAt(h, p), out), s.at(q, headAt(h, q), out), s.at(held(q), headAt(h, q)), s.at(held(p), headAt(h, p)))
    }
    // The wall behind the arch, darker the higher it lies, from a line between the feet of its two legs.
    const [l, r] = [held(bays[k].l), held(bays[k].r)]
    if (r - l < 0.05) return
    const foot = (m: number) => feet[k][1] + ((feet[k + 1][1] - feet[k][1]) * (m - l)) / (r - l),
      // The top band runs on behind the face, so that nothing shows through between the two.
      at = (m: number, share: number) => foot(m) + Math.max(0, headAt(h, m) - foot(m)) * share + (share === 1 ? 0.14 : 0)
    hollow.forEach(([tone, from, to]) => {
      // The head of the arch takes four pieces, the bands under it one.
      const columns = to === 1 ? [0, 0.22, 0.5, 0.78, 1] : [0, 0.5, 1]
      for (let i = 0; i + 1 < columns.length; i++) {
        const [p, q] = [l + (r - l) * columns[i], l + (r - l) * columns[i + 1]]
        t.quad(shaded(color, tone), s.at(p, at(p, from), 0.008), s.at(q, at(q, from), 0.008), s.at(q, at(q, to), 0.008), s.at(p, at(p, to), 0.008))
      }
    })
  })
}
const parted = (l: number, r: number, at: number[]): XY[] => {
  const cuts = [l, ...at.filter((m) => m > l + 0.01 && m < r - 0.01).sort((p, q) => p - q), r]
  return cuts.slice(1).map((q, i) => [cuts[i], q])
}
/** A corner pier of a parapet, its flat cap a little wider than it. */
function pier(t: Tools, tone: { wall: string; cap: string }, x: number, y: number, z0: number, z1: number, wide = 0.55) {
  t.slab(tone.wall, rect(x - wide / 2, y - wide / 2, x + wide / 2, y + wide / 2), z0, z1 - 0.05)
  t.slab(tone.cap, rect(x - wide / 2 - 0.04, y - wide / 2 - 0.04, x + wide / 2 + 0.04, y + wide / 2 + 0.04), z1 - 0.07, z1)
}
/** An iron bracket at the head of a pier, carrying a lantern out over the corner. */
function lampArm(t: Tools, color: string, x: number, y: number, z: number, way: XY) {
  const at = (out: number, up: number): V => [x + way[0] * out, y + way[1] * out, z + up]
  t.rod(color, at(0.3, -0.25), at(1.15, -0.25), 0.028, 0.028, 4)
  t.rod(color, at(0.3, -1.25), at(1.05, -1.25), 0.022, 0.022, 4)
  t.rod(color, at(1.02, -1.9), at(1.02, 0.1), 0.026, 0.026, 4)
  scroll(t, color, at(0.34, -1.2), [way[0] * 0.62, way[1] * 0.62, 0], 0.9)
  lantern(t, color, ...(at(1.02, 0.12) as [number, number, number]), 0.75)
}
/** A lion sitting on its pedestal, in white cast stone: a plinth, a body, a chest and a head. */
function lion(t: Tools, color: string, x: number, y: number, z: number, toward: XY) {
  t.box(color, x, y, z, 0.5, 0.5, 0.12)
  t.box(shaded(color, -0.05), x, y, z + 0.12, 0.38, 0.38, 0.26)
  t.box(color, x, y, z + 0.38, 0.46, 0.46, 0.06)
  const [u, v] = toward
  t.rod(color, [x - u * 0.12, y - v * 0.12, z + 0.44], [x + u * 0.02, y + v * 0.02, z + 0.86], 0.17, 0.1, 7)
  t.rod(shaded(color, -0.06), [x + u * 0.12, y + v * 0.12, z + 0.44], [x + u * 0.08, y + v * 0.08, z + 0.78], 0.06, 0.07, 5)
  t.rod(color, [x - u * 0.02, y - v * 0.02, z + 0.8], [x + u * 0.15, y + v * 0.15, z + 1.0], 0.14, 0.09, 7)
}
/** A bench of white cast stone on two carved feet. */
function bench(t: Tools, color: string, x: number, y: number, along: XY, long = 1.35) {
  const s = new Side(t, [x - (along[0] * long) / 2, y - (along[1] * long) / 2], [x + (along[0] * long) / 2, y + (along[1] * long) / 2])
  s.block(color, 0, long, 0.5, 0.6, 0.21, -0.21)
  s.pane(color, 0, long, 0.5, 0.6, -0.21)
  s.t.quad(shaded(color, -0.3), s.at(0, 0.5, -0.21), s.at(long, 0.5, -0.21), s.at(long, 0.5, 0.21), s.at(0, 0.5, 0.21))
  for (const m of [0.26, long - 0.26]) t.box(shaded(color, -0.08), ...(s.at(m, 0).slice(0, 2) as XY), 0, along[0] ? 0.14 : 0.34, along[0] ? 0.34 : 0.14, 0.5)
}
/** A tapered pot of white cast stone with earth in it. */
function urn(t: Tools, color: string, x: number, y: number, z = 0, r = 0.42, high = 0.62) {
  t.rod(color, [x, y, z], [x, y, z + high - 0.12], r * 0.62, r * 0.92, 10)
  t.rod(color, [x, y, z + high - 0.12], [x, y, z + high], r, r, 10)
  level(t, PFtone.soil, Array.from({ length: 8 }, (_, i): XY => [x + r * 0.85 * Math.cos((i * Math.PI) / 4), y + r * 0.85 * Math.sin((i * Math.PI) / 4)]), z + high + 0.004)
}

/** The shades of its wall paint that are drawn, all of them stucco. */
const skinTones = [0, reveal, 0.12, -0.05, -0.12, -0.24, -0.3, -0.35, ...hollow.map(([k]) => k)]
export function drawPalace(model: Model, id: number, tint: Tint, b: SceneBuilding) {
  const { wall: skin, trim: cream, deck } = tint,
    // The same pale tan clay as on the Palmerin (aerial of 2022). All there is of it here, the roof of the arcade and the hoods
    // over the doors, slopes away from the sun of the map, so it is laid as pale as it must be to come out in the tone of the aerial.
    tile = times(tint.tile, [1.32, 1.26, 1.17])
  const { north: N, terrace: T, court: C, belvedere: B, end: E, block: K, back: R, bel: L } = PF
  const { frame, iron, door } = PFtone
  const finish: Record<string, Finish> = { [tile]: 'barrel-tile', [deck]: 'membrane', [iron]: 'metal', [PFtone.spout]: 'metal' }
  for (const k of skinTones) finish[shaded(skin, k)] = 'stucco'
  const tools = (name: string) => {
    const t = new Tools(model, 'Palace of Florence • ' + name, id, palaceAt)
    t.part.from = palaceSource
    t.part.finish = finish
    return t
  }
  const tone = { wall: skin, cap: cream, cream }
  const t = tools('walls'),
    trim = tools('trim'),
    metal = tools('iron')
  const on = (to: Tools, s: Side) => Object.assign(Object.create(Side.prototype), s, { t: to }) as Side

  // ---- What the openings are, by kind: height of the sill, the width, the head.
  const casement2 = { z: 5.68, wide: 0.97, high: 1.76, arch: 0.55 },
    small2 = { z: 6.24, wide: 0.6, high: 1.35, arch: 0.28 },
    arched1 = { z: 2.05, wide: 0.93, high: 1.72, arch: 0.52 },
    small1 = { z: 2.5, wide: 0.65, high: 1.66 },
    lancet3 = { z: 9.3, wide: 1, high: 1.56, arch: 0.97, lancet: true }
  /** Glazes a run of openings, some of them with a blind behind, always the same ones. */
  const glaze = (s: Side, holes: Opening[], sash: Partial<Sash> = {}) =>
    holes.forEach((h) => glazed(s, h, { frame, blind: chance(Math.round(h.m * 10), Math.round(h.z * 10), 7) < 0.4 ? 0.45 : 0, ...sash }))
  const sills = (s: Side, groups: [number, number][], z: number) => groups.forEach(([l, r]) => sill(on(trim, s), l, r, z, cream))

  // ---- The boulevard front of the block under the tower, three stories.
  {
    const threes = row([3.45, 5.47, 8.04], lancet3),
      twos = row([1.76, 2.85, 3.97], casement2),
      slits = row([5.89, 10.25], small2),
      doors = row([2.11, 4.06], { z: 1.3, wide: 1, high: 2.53, arch: 0.53 }),
      lows = row([5.89, 10.23], small1)
    const loggia: Opening = { m: 8.09, z: 5, wide: 1.6, high: 2.3, arch: 1.17, lancet: true, deep: 1.1, floor: shaded(PFtone.tiles, -0.45) },
      entry: Opening = { m: 8.1, z: 0.28, wide: 1.62, high: 3.4, deep: 1.5 }
    const cut = [...threes, ...twos, ...slits, ...doors, ...lows, loggia, entry]
    const s = wall(t, skin, [0, 0], [N, 0], -0.2, 13.7, [...cut, ...towerEyes.front], true)
    for (const h of cut) sides(s, h, skin)
    glaze(s, threes, { leaves: 1, cols: 3, rows: 4, hung: true, blind: 0.5 })
    glaze(s, twos)
    glaze(s, slits, { leaves: 1, cols: 2, rows: 4, hung: true })
    glaze(s, lows, { leaves: 1, cols: 2, rows: 4, hung: true })
    glaze(s, doors, { panel: 0.04, rows: 5 })
    sills(s, threes.map((h): [number, number] => [h.m - 0.62, h.m + 0.62]), 9.3)
    sills(s, [[1.09, 4.64]], 5.68)
    sills(s, slits.map((h): [number, number] => [h.m - 0.42, h.m + 0.42]), 6.24)
    sills(s, [[7.17, 9.01]], 5)
    sills(s, lows.map((h): [number, number] => [h.m - 0.42, h.m + 0.42]), 2.5)
    // The balcony cut into the wall over the door: dark doors behind, and a cream rail of crossed bars.
    const back: Opening = { m: 8.09, z: 5, wide: 1.6, high: 2.3, arch: 1.17, lancet: true, deep: 1.1 }
    fill(s, back, shaded(skin, -0.35), -1.1)
    s.pane(door, 7.42, 8.76, 5, 7.02, -1.06)
    for (const m of [7.52, 8.12]) s.pane(panes.high, m, m + 0.54, 5.95, 6.75, -1.04)
    const rail = on(trim, s)
    rail.block(cream, 7.26, 8.92, 5.86, 5.98, 0.02, -0.12)
    rail.block(cream, 7.26, 8.92, 5.02, 5.1, 0.02, -0.12)
    for (let i = 0; i < 6; i++) {
      const [l, r] = [7.29 + i * 0.267, 7.29 + (i + 1) * 0.267]
      for (const [p, q] of [[l, r], [r, l]]) trim.quad(cream, s.at(p - 0.035, 5.1, 0.01), s.at(p + 0.035, 5.1, 0.01), s.at(q + 0.035, 5.86, 0.01), s.at(q - 0.035, 5.86, 0.01))
    }
    // The doorway: steps inside it up to dark glazed doors, a tile hood over it, and two broad steps before it.
    fill(s, entry, shaded(skin, -0.4), -1.5)
    for (let i = 0; i < 6; i++) {
      const [z, y] = [0.28 + i * 0.172, 0.12 + i * 0.2]
      s.pane(PFtone.step, 7.29, 8.91, z, z + 0.172, -y)
      t.quad(shaded(PFtone.step, 0.12), s.at(7.29, z + 0.172, -y), s.at(8.91, z + 0.172, -y), s.at(8.91, z + 0.172, -y - 0.2), s.at(7.29, z + 0.172, -y - 0.2))
    }
    s.pane(door, 7.34, 8.86, 1.31, 3.6, -1.46)
    for (const m of [7.48, 8.16]) {
      s.pane(panes.depth, m, m + 0.56, 1.65, 3.4, -1.44)
      for (let i = 1; i < 4; i++) s.pane(door, m, m + 0.56, 1.65 + i * 0.44 - 0.02, 1.65 + i * 0.44 + 0.02, -1.43)
    }
    trim.slab(PFtone.step, rect(6.62, -0.95, 9.66, 0), -0.1, 0.13)
    trim.slab(PFtone.step, rect(6.87, -0.5, 9.4, 0), 0.13, 0.28)
    canopy(trim, on(trim, s), tile, cream, 7, 9.25, 3.86, 4.2, 1.36)
    // The mask in its wreath, and the half round of the sundial.
    plate(on(trim, s), shaded(cream, -0.12), 1.37, 9.92, 0.86, 0.86, 0.05)
    plate(on(trim, s), shaded(cream, -0.3), 1.37, 9.92, 0.56, 0.56, 0.062, 12, 0.05)
    plate(on(trim, s), shaded(cream, -0.06), 1.37, 9.93, 0.3, 0.42, 0.09, 8, 0.06)
    const dial = on(trim, s)
    for (let i = 0; i < 8; i++) {
      const at = (k: number) => dial.at(9.76 - 0.48 * Math.cos((k * Math.PI) / 8), 10.62 - 0.48 * Math.sin((k * Math.PI) / 8), 0.05)
      trim.quad(cream, dial.at(9.76, 10.62, 0.05), at(i), at(i + 1))
    }
    for (const m of [6.35, 11.5]) s.pane(PFtone.iron, m - 0.2, m + 0.2, 0.28, 0.5, 0.012)
  }
  // ---- The lower part beside it, two stories under a roof terrace.
  {
    const twos = row([12.43 - N, 14.4 - N], casement2),
      ones = row([12.04 - N, 13.29 - N, 14.5 - N], { ...arched1, z: 1.98, high: 1.72, wide: 0.96 })
    const s = wall(t, skin, [N, 0], [T, 0], -0.2, 10.02, [...twos, ...ones])
    glaze(s, twos)
    glaze(s, ones)
    sills(s, [[11.75 - N, 15.05 - N]], 5.68)
    sills(s, [[11.45 - N, 15.1 - N]], 1.98)
    blindArcade(trim, tone, [N, 0], [T, 0])
    battlements(t, tone, [N, 0], [T, 0], { ...PF.wing, deck: 9.3 })
  }
  // ---- The south wing on the boulevard, and the belvedere on its corner.
  {
    const x = (m: number) => m - C
    const twos = row([26.83, 28.87].map(x), casement2),
      slits = row([31.05, 35.2].map(x), small2),
      doors = row([37.5, 39.45].map(x), { z: 5.02, wide: 0.97, high: 2.45, arch: 0.53 }),
      ones = row([26.63, 27.87, 29.2].map(x), { ...arched1, wide: 0.92 }),
      lows = row([31.1, 35.5].map(x), small1),
      trio = row([37.15, 38.45, 39.65].map(x), { z: 2.05, wide: 0.92, high: 2.2 })
    const niche: Opening = { m: x(33.1), z: 5.08, wide: 1.6, high: 2.7, deep: 1, floor: shaded(PFtone.tiles, -0.45) },
      entry: Opening = { m: x(33.12), z: 0.1, wide: 1.38, high: 2.85, arch: 0.85, lancet: true, deep: 1.7 }
    const s = wall(t, skin, [C, 0], [E, 0], -0.2, 10.02, [...twos, ...slits, ...doors, ...ones, ...lows, ...trio, niche, entry])
    glaze(s, twos)
    glaze(s, slits, { leaves: 1, rows: 4, hung: true })
    glaze(s, doors, { panel: 0.04, rows: 5 })
    glaze(s, ones)
    glaze(s, lows, { leaves: 1, rows: 4, hung: true })
    glaze(s, trio, { rows: 5 })
    sills(s, [[x(26.2), x(27.46)], [x(28.24), x(29.5)]], 5.68)
    sills(s, slits.map((h): [number, number] => [h.m - 0.42, h.m + 0.42]), 6.24)
    sills(s, [[x(32.18), x(34.02)]], 5.08)
    sills(s, [[x(26.05), x(29.9)], [x(36.56), x(40.24)]], 2.05)
    sills(s, lows.map((h): [number, number] => [h.m - 0.42, h.m + 0.42]), 2.5)
    // The balcony cut into the wall, its rail of crossed bars and its tile hood.
    fill(s, niche, shaded(skin, -0.35), -1)
    s.pane(door, x(32.6), x(33.6), 5.08, 7.1, -0.96)
    s.pane(panes.high, x(32.72), x(33.48), 5.9, 6.9, -0.94)
    const rail = on(trim, s)
    rail.block(cream, x(32.28), x(33.92), 5.98, 6.1, 0.02, -0.12)
    rail.block(cream, x(32.28), x(33.92), 5.1, 5.18, 0.02, -0.12)
    for (let i = 0; i < 6; i++) {
      const [l, r] = [x(32.3) + i * 0.267, x(32.3) + (i + 1) * 0.267]
      for (const [p, q] of [[l, r], [r, l]]) trim.quad(cream, s.at(p - 0.035, 5.18, 0.01), s.at(p + 0.035, 5.18, 0.01), s.at(q + 0.035, 5.98, 0.01), s.at(q - 0.035, 5.98, 0.01))
    }
    canopy(trim, rail, tile, cream, x(31.85), x(34.35), 8.1, 8.45, 1.12, 0.5)
    // The pointed doorway with its steps, its lanterns and the shield over it.
    fill(s, entry, shaded(skin, -0.42), -1.7)
    for (let i = 0; i < 6; i++) {
      const [z, y] = [0.1 + i * 0.18, 0.2 + i * 0.22]
      s.pane(PFtone.step, x(32.43), x(33.81), z, z + 0.18, -y)
      t.quad(shaded(PFtone.step, 0.12), s.at(x(32.43), z + 0.18, -y), s.at(x(33.81), z + 0.18, -y), s.at(x(33.81), z + 0.18, -y - 0.22), s.at(x(32.43), z + 0.18, -y - 0.22))
    }
    s.pane(door, x(32.55), x(33.7), 1.18, 3.3, -1.66)
    s.pane(panes.depth, x(32.72), x(33.52), 1.7, 3.1, -1.64)
    shield(on(trim, s), shaded(cream, -0.1), x(33.3), 4.37, 0.46, 0.62)
    for (const m of [32, 34.2]) lantern(metal, iron, m, -0.24, 2.75, 0.42)
    for (const m of [38.4]) s.pane(PFtone.iron, x(m) - 0.24, x(m) + 0.24, 0.26, 0.46, 0.012)
    blindArcade(trim, tone, [C, 0], [E, 0])
    battlements(t, tone, [C, 0], [B, 0], PF.wing)
  }
  // ---- The south side, over the parking (1927, by the Burgert Brothers; seen from afar in 2007).
  {
    const ys = (list: number[]) => list
    const twos = row(ys([5.6, 8.6, 10.95, 12.12, 13.3, 15.6, 18.5, 19.68]), { ...casement2, wide: 0.92 }),
      doorway = row([2.4], { z: 5.02, wide: 0.95, high: 2.42, arch: 0.5 }),
      square = row([1.92], { z: 2.08, wide: 0.9, high: 2.12 }),
      ones = row(ys([5.15, 8.1, 10.35, 11.5, 12.65, 14.9, 17.7, 18.9]), arched1)
    const s = wall(t, skin, [E, 0], [E, R], -0.2, 10.02, [...twos, ...doorway, ...square, ...ones])
    glaze(s, twos)
    glaze(s, doorway, { panel: 0.04, rows: 5 })
    glaze(s, square, { rows: 5 })
    glaze(s, ones)
    sills(s, [[4.98, 6.22], [7.98, 9.22], [10.35, 13.9], [14.98, 16.22], [17.9, 20.28]], 5.68)
    sills(s, [[1.3, 2.54], [4.53, 5.77], [7.48, 8.72], [9.75, 13.25], [14.28, 15.52], [17.08, 19.5]], 2.05)
    s.pane(PFtone.iron, 3.2, 3.62, 0.28, 0.5, 0.012)
    blindArcade(trim, tone, [E, 0], [E, R])
    battlements(t, tone, [E, L], [E, R], PF.wing)
    for (const m of [9.75, 16.7]) downspout(on(trim, s), m, 0, 9.55, PFtone.spout)
  }
  // ---- The back, on the lane. Its north half is in the photograph of 2007; the rest goes on in the same rhythm and is estimated.
  {
    const x = (m: number) => E - m
    const twos = row([2.08, 3.29, 8.33, 11.12, 15.15, 16.6, 23.4, 26.4, 29.4, 32.4, 35.6, 38.6].map(x), { ...casement2, z: 5.76, wide: 0.92 }),
      slits = row([6.1, 13.4, 21.2, 34].map(x), { ...small2, z: 6.3 }),
      stair = row([18.6], { z: 5.05, wide: 0.95, high: 1.85, arch: 0.5 }).map((h) => ({ ...h, m: x(h.m) })),
      ones = row([2.36, 9.85, 11.65, 16.1, 19.6, 22.3, 25.3, 28.3, 31.3, 34.3, 37.3].map(x), { ...arched1, z: 2.05 }),
      slim = row([6, 13.6].map(x), { ...small1, wide: 0.5 })
    const entry: Opening = { m: x(7.9), z: 0.05, wide: 1.05, high: 2.85, deep: 0.35 },
      late: Opening = { m: x(33), z: 0.05, wide: 1.05, high: 2.3, deep: 0.35 },
      eye: Opening = { ...stairEye, m: x(stairEye.m) }
    const s = wall(t, skin, [E, R], [0, R], -0.2, 9.95, [...twos, ...slits, ...stair, ...ones, ...slim, entry, late, eye])
    glaze(s, twos)
    glaze(s, slits, { leaves: 1, rows: 4, hung: true })
    glaze(s, stair)
    glaze(s, ones)
    glaze(s, slim, { leaves: 1, rows: 4, hung: true })
    sills(s, twos.map((h): [number, number] => [h.m - 0.62, h.m + 0.62]), 5.76)
    sills(s, stair.map((h): [number, number] => [h.m - 0.62, h.m + 0.62]), 5.05)
    sills(s, slits.map((h): [number, number] => [h.m - 0.42, h.m + 0.42]), 6.3)
    sills(s, slim.map((h): [number, number] => [h.m - 0.38, h.m + 0.38]), 2.5)
    sills(s, ones.map((h): [number, number] => [h.m - 0.6, h.m + 0.6]), 2.05)
    for (const h of [entry, late]) {
      fill(s, h, door, -0.35)
      s.pane(panes.high, h.m - 0.36, h.m + 0.36, h.high - 0.55, h.high - 0.12, -0.33)
      s.pane(shaded(door, 0.12), h.m - 0.36, h.m + 0.36, 0.3, h.high - 0.85, -0.335)
    }
    s.pane(shaded(door, 0.2), x(4.28), x(3.4), 0.35, 1.04, 0.02)
    // The head of the back stair rises out of the wall with nothing before it, so the battlements stop on either side of it.
    const edge = { deck: 8.95, notch: 9.95, top: 10.25 }
    battlements(t, tone, [E, R], [stairs.x1, R], edge, { lip: false })
    battlements(t, tone, [stairs.x0, R], [0, R], edge, { lip: false })
    for (const m of [5.8, 14, 23.2, 32.2]) downspout(on(trim, s), x(m), 0, 9.55, PFtone.spout)
    // Yellow bollards guard them from the cars.
    for (const m of [5.3, 14.6, 22.7, 32.8]) trim.rod('#e3bd3a', [m, R + 0.62, 0], [m, R + 0.62, 1.05], 0.09, 0.09, 8)
    pier(t, tone, 0.24, R - 0.24, 9.9, 11.35, 0.5)
    lampArm(metal, iron, 0.12, R - 0.12, 11, [-0.71, 0.71])
  }
  // ---- The north side, on the side street: first the low part, then the block of three stories.
  {
    const x = (m: number) => R - m
    const twos = [...row([20.34].map(x), casement2), ...row([16.6].map(x), { ...casement2, high: 1.5, arch: 0.95, lancet: true })],
      ones = row([21, 19.72, 17.32, 16.04].map(x), { ...arched1, z: 2.1, wide: 0.88 })
    const s = wall(t, skin, [0, R], [0, K], -0.2, 10.02, [...twos, ...ones])
    glaze(s, twos)
    glaze(s, ones)
    sills(s, twos.map((h): [number, number] => [h.m - 0.62, h.m + 0.62]), 5.68)
    sills(s, [[x(21.5), x(19.22)], [x(17.82), x(15.54)]], 2.1)
    blindArcade(trim, tone, [0, R], [0, K], [true, false])
    battlements(t, tone, [0, R], [0, K], PF.wing)
    downspout(on(trim, s), x(15.45), 0, 9.55, PFtone.spout)
  }
  {
    const x = (m: number) => K - m
    const pair = row([13.45, 12.33].map(x), { z: 9.3, wide: 0.86, high: 1.75, arch: 0.45 }),
      points = row([10.3, 8.62].map(x), { ...lancet3, z: 8.72, high: 2.05, wide: 0.86, arch: 0.85 }),
      odd = row([7.35].map(x), { z: 11.3, wide: 0.6, high: 0.62 }),
      slit = row([1.85].map(x), { z: 9.3, wide: 0.62, high: 1.6 }),
      twos = row([13.85, 11.95, 6.19, 2.5].map(x), casement2),
      ones = row([14.2, 12.92, 11.68, 10, 8.78, 6.84, 5.72].map(x), { ...arched1, z: 2.1, wide: 0.86 })
    // Two doors under one blind arch, onto the terrace.
    const blind: Opening = { m: x(2.53), z: 1.3, wide: 2, high: 2.55, arch: 0.98, deep: 0.14 }
    const cut = [...pair, ...points, ...odd, ...slit, ...twos, ...ones, blind]
    const s = wall(t, skin, [0, K], [0, 0], -0.2, 13.7, [...cut, ...towerEyes.north.map((h) => ({ ...h, m: x(h.m) }))], true)
    for (const h of cut) sides(s, h, skin)
    glaze(s, pair)
    glaze(s, points, { rows: 5 })
    glaze(s, [...odd, ...slit], { leaves: 1, rows: 4 })
    glaze(s, twos)
    glaze(s, ones)
    fill(s, blind, shaded(skin, -0.05), -0.14)
    const inner = new Side(t, [0.14, K], [0.14, 0])
    for (const m of [3.03, 2.03]) glazed(inner, { m: x(m), z: 1.3, wide: 0.94, high: 2.5, arch: 0.47, deep: -0.03 }, { frame, rows: 5, panel: 0.04 })
    plate(on(trim, inner), cream, x(2.53), 4.5, 0.3, 0.3, 0.05, 8)
    sills(s, [[x(14.05), x(11.74)]], 9.3)
    sills(s, twos.map((h): [number, number] => [h.m - 0.62, h.m + 0.62]), 5.68)
    sills(s, [[x(14.75), x(13.65)], [x(13.45), x(11.15)], [x(10.5), x(8.28)], [x(7.35), x(5.2)]], 2.1)
    sills(s, [[x(2.27), x(1.43)]], 9.3)
    const plaque = on(trim, s)
    plaque.block(shaded(cream, -0.06), x(1.32), x(0.78), 8.16, 8.7, 0.05)
    plate(plaque, shaded(cream, -0.2), x(1.05), 8.43, 0.34, 0.4, 0.07, 8)
  }

  // ---- The molding round the three stories, and the battlements of every high mass.
  const molded = (a: XY, b: XY, z = 13) => {
    const s = new Side(trim, a, b)
    s.block(cream, 0, s.long, z, z + 0.13, 0.08)
    s.block(cream, 0, s.long, z + 0.13, z + 0.3, 0.16)
    trim.quad(shaded(cream, -0.25), s.at(0, z + 0.13, 0.08), s.at(s.long, z + 0.13, 0.08), s.at(s.long, z + 0.13, 0.16), s.at(0, z + 0.13, 0.16))
  }
  molded([6.28, 0], [N, 0])
  molded([N, 0], [N, K])
  molded([N, K], [0, K])
  molded([0, K], [0, PF.tower.y])
  const block: XY[] = [[N, 0], [N, K], [0, K]]
  battlements(t, tone, [6.3, 0], [N, 0], PF.tall)
  battlements(t, tone, block[0], block[1], PF.tall, { lip: false })
  battlements(t, tone, block[1], block[2], PF.tall, { lip: false })
  battlements(t, tone, block[2], [0, PF.tower.y], PF.tall)
  {
    // Seen over the terrace, two small windows beside the tower's block; and the plain wall over the back wing, estimated.
    const wide = row([1.5, 3.08], { z: 10.3, wide: 1.12, high: 1 })
    const s = wall(t, skin, [N, 0], [N, K], 9.2, 13.7, wide)
    glaze(s, wide, { leaves: 2, rows: 2 })
    const back = row([2.4, 5.4, 8.4], { ...casement2, z: 9.75, high: 1.45, wide: 0.9, arch: 0.45 })
    const r = wall(t, skin, [N, K], [0, K], 8.9, 13.7, back)
    glaze(r, back)
    sills(r, back.map((h): [number, number] => [h.m - 0.58, h.m + 0.58]), 9.75)
    stack(t, trim, tone)
  }

  tower(tools, tone, iron, finish)
  outsideStair(tools, tone, iron)
  belvedere(tools, tone, iron)
  courtOf(tools, { ...tone, tile }, iron, { glaze, sills, on, casement2, arched1 })
  balconies(tools, tone, iron)

  // ---- The terrace before the arched doors, at the corner of the two streets.
  {
    const s = tools('terrace')
    const ring: XY[] = [[0, 4.55], [-1.33, 4.55], [-1.33, -1.3], [5, -1.3], [5, 0]]
    ring.slice(1).forEach((q, i) => wall(s, skin, ring[i], q, -0.2, 1.33))
    level(s, PFtone.tiles, [[-1.33, -1.3], [5, -1.3], [5, 0], [0, 0], [0, 4.55], [-1.33, 4.55]], 1.3)
    const line = [[-0.1, 4.43], [-1.21, 4.43], [-1.21, -1.18], [4.88, -1.18], [4.88, -0.1]].map(([x, y]): V => [x, y, 1.33])
    balustrade(s, cream, line, 0.72, 0.25, [1, 2, 3])
  }

  // ---- What stands on the sidewalk: potted palms by the doors and white benches (photographs of 2007).
  {
    const s = tools('furniture')
    for (const [x, y] of palaceUrns) urn(s, PFtone.pot, x, y)
    bench(s, PFtone.stone, 13.3, -0.5, [1, 0])
    bench(s, PFtone.stone, 27.95, -0.5, [1, 0])
  }

  // ---- The white roofs, and what stands on them.
  const roofs = tools('roofs')
  level(roofs, deck, [[0.3, K], [0.3, R - 0.3], [E - 0.3, R - 0.3], [E - 0.3, 0.3], [C + 0.3, 0.3], [C + 0.3, K + 0.3], [T, K + 0.3], [T, K]], PF.wing.deck)
  level(roofs, deck, rect(N, 0.3, T - 0.3, K + 0.02), 9.3)
  // The terrace lies a step over the roof behind it.
  roofs.quad(shaded(deck, -0.08), [T - 0.3, K + 0.02, PF.wing.deck - 0.02], [N, K + 0.02, PF.wing.deck - 0.02], [N, K + 0.02, 9.3], [T - 0.3, K + 0.02, 9.3])
  level(roofs, deck, rect(0.3, 0.02, N - 0.3, K - 0.3), PF.tall.deck)
  terraceRoof(roofs, cream)
  {
    // The head of the back stair, flush with the wall on the lane, with one tall narrow window (photograph of 2007).
    const { x0, x1, y0 } = stairs,
      y1 = R
    const eye: Opening = { ...stairEye, m: x1 - stairEye.m }
    const s = wall(t, skin, [x1, y1], [x0, y1], 9.95, 12.72, [eye], true)
    glazed(s, eye, { frame, leaves: 1, rows: 4 })
    sills(s, [[eye.m - 0.4, eye.m + 0.4]], eye.z)
    const ring: XY[] = [[x0, y1], [x0, y0], [x1, y0], [x1, y1]]
    ring.slice(1).forEach((q, i) => wall(t, skin, ring[i], q, 8.9, 12.72))
    level(roofs, deck, rect(x0 + 0.2, y0 + 0.2, x1 - 0.2, y1 - 0.2), 12.35)
    battlements(t, tone, [x1, y1], [x0, y1], PF.stairHead, { lip: false })
    ring.slice(1).forEach((q, i) => battlements(t, tone, ring[i], q, PF.stairHead, { lip: false }))
    fill(new Side(t, [x1, y0], [x1, y1]), { m: 1.1, z: 9.05, wide: 0.9, high: 2.05 }, PFtone.door, 0.02)
  }
  fittings(roofs, b, palaceFrom, ([x, y]) => (x < N && y < K ? (x < 5.6 && y < 5.1 ? undefined : PF.tall.deck) : x < T && y < K ? undefined : x > B && y < L ? undefined : x > C || y > K ? PF.wing.deck : undefined), skin, (kind) => kind !== 'plant')
  {
    // The air conditioners, group by group, by the aerial of the winter of 2022; the lidar of 2025 has the same groups.
    const units = tools('air conditioners')
    const low = PF.wing.deck,
      high = PF.tall.deck
    const groups: [number, XY[]][] = [
      [low, [[2.95, 19.15], [2.9, 18.1], [2.9, 17.05]]],
      [low, [[7.85, 21.55], [7.85, 20.55], [7.85, 19.55]]],
      [low, [[6.05, 20.65], [6.1, 19.5]]],
      [low, [[11.65, 20.75], [12.6, 20.75]]],
      [high, [[8, 11.5], [8, 10.5], [8, 9.5]]],
      [high, [[5.75, 9.2], [5.8, 8.1]]],
      [high, [[10.1, 3], [10.15, 2.15], [10.15, 1.3]]],
      [low, [[23.25, 18.7], [24.15, 18.65]]],
      [low, [[28.85, 18.6], [29.75, 18.6]]],
      [low, [[36.4, 17.85], [36.4, 16.85]]],
      [low, [[30.45, 11.15], [30.5, 10.2]]],
      [low, [[36.45, 11.15], [36.45, 10.15]]],
      [low, [[36.45, 7.95], [36.45, 7]]],
      [low, [[30.45, 5.5], [30.45, 4.45]]],
    ]
    for (const [z, row] of groups) drums(units, z, row)
  }
  const kin = new Map<string, number[]>()
  for (const k of skinTones) if (k <= 0) kin.set(shaded(skin, k), [0.13, 0.13, 0.15])
  for (const k of [0, -0.05, -0.06, -0.08, -0.12]) kin.set(shaded(cream, k), [0.2, 0.18, 0.16])
  inShade(model.filter((p) => p.name.startsWith('Palace of Florence')), kin)
}
/** Where the potted palms stand on the boulevard, in the house's own frame: two by each door. */
export const palaceUrns: XY[] = [[6.35, -0.75], [10.35, -0.75], [31.05, -0.75], [35.45, -0.75]]

type Maker = (name: string) => Tools
type Tone = { wall: string; cap: string; cream: string }
/** The tower: a loggia of three arches to each side, a room that leans out over it on pointed corbels, battlements, and the iron crown. */
function tower(tools: Maker, tone: Tone, iron: string, finish: Record<string, Finish>) {
  const { x: X, y: Y, deck, notch } = PF.tower,
    t = tools('tower'),
    { wall: skin, cream } = tone,
    { frame } = PFtone
  const ring: XY[] = [[0, 0], [X, 0], [X, Y], [0, Y]]
  const [sillAt, spring] = [16.45, 17.98]
  // The lidar reaches the floor of the open room through its arches, 0.9 m under the sills. The light that comes in on all
  // four sides fills it, and in the photographs the sky shows through the arches across from the ones looked into.
  const [floor, dim] = [15.55, shaded(skin, -0.32)]
  // How far the box stands out past each side, front, south, back and north.
  const out = [0.7, 0.55, 0.5, 0.55]
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % 4],
      l = Math.hypot(c[0] - a[0], c[1] - a[1])
    // Seen from outside: on the front the arches stand a little right of the middle, on the north side a little left of it.
    const open: Arcade = { at: i === 0 ? 2.62 : i === 3 ? Y - 2.3 : l / 2, count: 3, pace: 0.89, wide: 0.64, sill: sillAt, spring, deep: 0.34, rise: 0.4 }
    const small: Opening[] = i === 0 ? towerEyes.front : i === 3 ? towerEyes.north.map((h) => ({ ...h, m: Y - h.m })) : []
    const s = wall(t, skin, a, c, 11.9, 19.2, [...arcadeHoles(open), ...small], true)
    arcade(s, open, skin, cream, 0.105)
    small.forEach((h) => {
      sides(s, h, skin)
      glazed(s, h, { frame, leaves: 1, rows: 4 })
    })
    s.block(cream, open.at - 1.35, open.at + 1.35, sillAt - 0.1, sillAt, 0.08)
    // The inside of the open room, seen through the arches: its four walls stop at one another, for one that ran on to the
    // corner would show its edge as a dark line down the outside of the next.
    const [p, q] = [s.at(0.34, 0, -0.34), s.at(l - 0.34, 0, -0.34)]
    wall(t, dim, [q[0], q[1]], [p[0], p[1]], floor, 19, arcadeHoles({ ...open, at: l - 0.34 - open.at }), true)
    // The corbels: six pointed arches to a side.
    const [left, right] = [out[(i + 3) % 4], out[(i + 1) % 4]],
      span = l + left + right,
      pace = span / 6
    const bays = Array.from({ length: 6 }, (_, k): Bay => ({ l: -left + pace * k + 0.1, r: -left + pace * (k + 1) - 0.1, spring: 19.78, peak: 20.46 }))
    corbels(t, skin, s, out[i], [left, right], [[-left, 20.88], [l + right, 20.88]], bays, Array.from({ length: 7 }, (): XY => [19.72, 18.98]))
    // Painted shields hang on the legs of the two street sides (photograph of 2009).
    if (i === 0 || i === 3) {
      const paints = i ? [['#2a2826', '#e8e4d8'], ['#6b3a2e', '#d9c9b8']] : [['#26262a', '#f0ece2'], ['#7c5a44', '#f0ece2'], ['#8c4632', '#8c4632'], ['#2a2a2c', '#f0ece2']]
      paints.forEach(([one, two], k) => {
        const m = i ? l - 2.05 + k * 1.02 : 0.95 + k * 0.98,
          at = (x: number, z: number): V => s.at(m + x, z, 0.1 + (z - 18.95) * 0.62)
        t.quad(one, at(0, 20.05), at(-0.13, 19.75), at(0, 19.45), at(0.13, 19.75))
        t.quad(two, at(-0.08, 19.62), at(-0.055, 18.95), at(0.055, 18.95), at(0.08, 19.62))
      })
    }
  })
  // Its floor has the tile of the terraces, for want of a picture of it; along the back runs a step or a bench 0.45 m high (lidar).
  level(t, PFtone.tiles, rect(0.34, 0.34, X - 0.34, Y - 0.34), floor)
  t.slab(shaded(skin, -0.12), rect(1.4, 3.55, 3.6, Y - 0.34), floor, 16)
  level(t, PFtone.deep, rect(0.34, 0.34, X - 0.34, Y - 0.34), 19)
  // The carved plaques round the arches.
  const [front, side] = [new Side(t, ring[0], ring[1]), new Side(t, ring[3], ring[0])]
  front.block(shaded(cream, -0.08), 0.42, 0.98, 18.38, 18.92, 0.05)
  plate(front, shaded(cream, -0.2), 0.7, 18.65, 0.36, 0.36, 0.07, 8)
  shield(front, shaded(cream, -0.12), 1, 15.9, 0.42, 0.66)
  shield(front, shaded(cream, -0.12), 4.55, 17.25, 0.3, 0.46)
  shield(side, shaded(cream, -0.12), Y - 1.45, 15.4, 0.46, 0.66)
  plate(side, shaded(cream, -0.1), Y - 0.54, 17.54, 0.34, 0.42, 0.1, 6)

  // The room over the corbels: its string course, its parapet and the roof behind.
  const box: XY[] = [[-0.55, -0.7], [X + 0.55, -0.7], [X + 0.55, Y + 0.5], [-0.55, Y + 0.5]]
  box.forEach((a, i) => {
    const c = box[(i + 1) % 4],
      s = wall(t, skin, a, c, 20.88, notch)
    s.block(cream, -0.05, s.long + 0.05, 20.86, 20.94, 0.05)
    s.block(cream, -0.09, s.long + 0.09, 20.94, 21.03, 0.09)
    battlements(t, tone, a, c, { deck, notch, top: PF.tower.top }, { inside: false })
  })
  // Behind the battlements the parapet is a ledge a stride wide, in the paint of the walls (lidar, and red in the aerial).
  const inner = rect(0.4, 0.05, 4.8, 4.3)
  level(t, skin, box, notch - 0.03, [inner])
  inner.forEach((a, i) => wall(t, shaded(skin, -0.05), inner[(i + 1) % 4], a, deck - 0.02, notch - 0.03))
  const roof = tools('tower roof')
  roof.part.finish = { ...finish, [PFtone.stained]: 'membrane' }
  level(roof, PFtone.stained, inner, deck)
  // A pale box in the corner as high as the battlements (lidar), and a flat brown hatch before it (aerial).
  roof.slab('#c3c1b7', rect(3.42, 2.95, 4.79, 4.29), deck, 22.42, '#d8d8d0')
  roof.slab(PFtone.hatch, rect(0.95, 1.75, 2.5, 3.3), deck, deck + 0.12)
  box.forEach(([x, y], i) => pier(t, tone, x + (x < 1 ? 0.28 : -0.28), y + (y < 1 ? 0.28 : -0.28), 22.05, i ? 23 : 23.75))
  const metal = tools('crown')
  // It stands out over the corner of the two streets.
  lampArm(metal, iron, -0.45, -0.6, 23.7, [-0.72, -0.7])
  // Two hoops from corner to corner cross under a gilded ball and a staff; the lidar has the crossing at 27.3 m and the tip at 29.
  const mid: XY = [2.5, 1.94],
    top = 27.2
  for (const [dx, dy] of [[2.62, 2.45], [2.62, -2.45]]) {
    const at = (k: number): V => {
      const a = (k * Math.PI) / 16
      return [mid[0] - dx * Math.cos(a), mid[1] - dy * Math.cos(a), 21.9 + (top - 21.9) * Math.sin(a) ** 0.9]
    }
    for (let i = 0; i < 16; i++) metal.rod(iron, at(i), at(i + 1), 0.032, 0.032, 4)
    // Each foot is stayed by two struts.
    for (const k of [3, 13]) for (const e of [0.35, 0.62]) metal.rod(iron, at(k), [mid[0] + (k < 8 ? -dx : dx) * e * 1.15, mid[1] + (k < 8 ? -dy : dy) * e * 1.15, 21.6], 0.02, 0.02, 3)
  }
  metal.rod(iron, [...mid, 26.4], [...mid, 28.95], 0.03, 0.02, 5)
  ball(metal, '#b9a88a', [...mid, 26.85], 0.24)
  metal.box(iron, ...mid, 28.95, 0.1, 0.1, 0.1)
  metal.quad(iron, [mid[0], mid[1], 28.75], [mid[0] + 0.08, mid[1] - 0.05, 27.9], [mid[0] + 0.3, mid[1] - 0.2, 28.1])
}
function ball(t: Tools, color: string, [x, y, z]: V, r: number) {
  for (let i = -2; i < 2; i++) {
    const [a, b] = [(i * Math.PI) / 4, ((i + 1) * Math.PI) / 4]
    for (let k = 0; k < 8; k++) {
      const at = (turn: number, up: number): V => [x + r * Math.cos(up) * Math.cos(turn), y + r * Math.cos(up) * Math.sin(turn), z + r * Math.sin(up)]
      const [p, q] = [(k * Math.PI) / 4, ((k + 1) * Math.PI) / 4]
      t.quad(shaded(color, i < 0 ? -0.2 : 0.1 * i), at(p, a), at(q, a), at(q, b), at(p, b))
    }
  }
}
/** The stair that climbs round the outside of the tower on pointed corbels, from the balcony over the bay on the side street to the roof of the block. */
function outsideStair(tools: Maker, tone: Tone, iron: string) {
  const t = tools('outside stair'),
    { wall: skin, cream } = tone,
    o = 1.33,
    [low, mid, high, last] = [8.7, 12.35, 14.55, 15.4]
  const front = new Side(t, [0, 0], [6.3, 0]),
    side = new Side(t, [0, 7.5], [0, 0]),
    tread = shaded(cream, -0.12)
  // Along the front it climbs to the south, along the side street to the front.
  const mids = [-0.1, 1.05, 2.16, 3.22, 4.5]
  const apex = [12.15, 12.46, 13.1, 13.82, 14.34, 14.36]
  const foot: XY[] = [[11.4, 10.3], [11.42, 10.31], [12.18, 11.06], [12.9, 11.79], [13.5, 12.41], [13.5, 12.4], [13.42, 12.36]]
  corbels(t, skin, front, o, [o, 0], [[-o, mid], [0, mid], [3.4, high], [6.3, high]], apex.map((peak, i): Bay => ({ l: (i ? mids[i - 1] + 0.1 : -o + 0.16), r: i < 5 ? mids[i] - 0.1 : 6.12, peak, spring: Math.max(foot[i][0], foot[i + 1][0]) + 0.06 })), foot)
  const legs = [0.67, 1.88, 3.05, 4.2, 5.36, 6.48, 7.64]
  const peaks = [8.95, 9.55, 10.25, 10.97, 11.64, 12.14, 12.14, 12.13],
    feet: XY[] = [[7.6, 6.5], [7.95, 6.9], [8.45, 7.27], [9.18, 8.05], [9.9, 8.77], [10.62, 9.5], [11.36, 10.33], [11.38, 10.3], [11.4, 10.28]]
  corbels(t, skin, side, o, [0, o], [[0, low], [5.5, mid], [7.5 + o, mid]], peaks.map((peak, i): Bay => ({ l: i ? legs[i - 1] + 0.1 : 0.1, r: i < 7 ? legs[i] - 0.1 : 7.5 + o - 0.16, peak, spring: Math.min(peak - 0.35, Math.max(feet[i][0], feet[i + 1][0]) + 0.05) })), feet)
  // Its treads and landings.
  const flight = (s: Side, m0: number, m1: number, z0: number, z1: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const [p, q, z] = [m0 + ((m1 - m0) * i) / n, m0 + ((m1 - m0) * (i + 1)) / n, z0 + ((z1 - z0) * (i + 1)) / n]
      t.quad(tread, s.at(p, z), s.at(q, z), s.at(q, z, o), s.at(p, z, o))
      t.quad(shaded(tread, -0.15), s.at(p, z - (z1 - z0) / n), s.at(p, z), s.at(p, z, o), s.at(p, z - (z1 - z0) / n, o))
    }
  }
  flight(side, 0, 5.5, low, mid, 20)
  level(t, tread, [[-o, -o], [0, -o], [0, 2], [-o, 2]], mid)
  flight(front, 0, 3.4, mid, high, 12)
  level(t, tread, rect(3.4, -o, 6.3, 0), high)
  // The end of the front flight stands open over the roof of the block: a cream bracket under it, and the last few steps beside the tower.
  t.quad(skin, [6.3, -o, 13.42], [6.3, 0, 12.36], [6.3, 0, high], [6.3, -o, high])
  const inner = new Side(t, [6.3, 0], [6.3, 4])
  wall(t, skin, [6.3, 0], [6.3, 4], 12.8, [high, last])
  wall(t, skin, [6.3, 4], [5, 4], 12.8, last)
  for (let i = 0; i < 5; i++) {
    const [p, q, z] = [i * 0.21, (i + 1) * 0.21, high + ((last - high) * (i + 1)) / 5]
    t.quad(tread, inner.at(p, z), inner.at(q, z), inner.at(q, z, -1.3), inner.at(p, z, -1.3))
  }
  level(t, tread, rect(5, 1.05, 6.3, 4), last)
  const r = o - 0.12
  balustrade(t, cream, [[-r, 7.5, low], [-r, 2, mid], [-r, -r, mid], [0, -r, mid], [3.4, -r, high], [6.18, -r, high], [6.18, 0, high], [6.18, 1.05, last], [6.18, 3.9, last], [5.1, 3.9, last]], 0.9, 0.23, [1, 3, 4, 5, 8])
  // The pier at the corner carries an iron lamp.
  t.box(cream, -r, -r, mid - 0.02, 0.42, 0.42, 1.05)
  const metal = tools('stair lamp')
  metal.rod(iron, [-r, -r, mid + 1.02], [-r, -r, mid + 2.95], 0.035, 0.025, 5)
  metal.box(iron, -r, -r, mid + 1.02, 0.26, 0.26, 0.06)
  lantern(metal, iron, -r, -r, mid + 2.98, 0.8)

  // The bay over the side street, its roof a balcony with the same rail, on scrolled brackets.
  const bay: XY[] = [[0, 10.95], [-1.3, 10.95], [-1.3, 7.5], [0, 7.5]],
    window: Opening = { m: 1.82, z: 5.7, wide: 0.95, high: 1.74, arch: 0.5 },
    slim: Opening = { m: 0.65, z: 5.8, wide: 0.5, high: 1.6, arch: 0.25 }
  bay.slice(1).forEach((q, i) => {
    const h = i === 1 ? window : slim
    // Its two sides are a shade deeper than its front, or from the street nothing would tell it from the wall behind.
    const s = wall(t, i === 1 ? skin : shaded(skin, -0.12), bay[i], q, 4.7, low, [h])
    glazed(s, h, { frame: PFtone.frame, leaves: i === 1 ? 2 : 1 })
    sill(s, h.m - h.wide / 2 - 0.13, h.m + h.wide / 2 + 0.13, h.z, cream)
  })
  level(t, shaded(skin, -0.3), bay, 4.7)
  // The shade that always lies on the wall right under it.
  t.quad(shaded(skin, -0.24), [-0.03, 10.95, 4.4], [-0.03, 7.5, 4.4], [-0.03, 7.5, 4.72], [-0.03, 10.95, 4.72])
  level(t, tread, bay, low)
  // The brackets are weathered stone, slender and dark under the bay in the photographs, each with a curl at its outer end.
  const stone = shaded(cream, -0.36)
  for (const y of [7.68, 9.22, 10.77]) {
    const at = (x: number, z: number, k: number): V => [x, y + k, z]
    const line: [number, number][] = [[-1.27, 4.55], [-1.05, 4.52], [-0.6, 4.42], [0, 4.33]]
    for (const k of [-0.08, 0.08]) t.quad(stone, at(0, 4.7, k), at(-1.27, 4.7, k), at(-1.05, 4.52, k), at(0, 4.33, k))
    line.slice(1).forEach(([x, z], i) => t.quad(shaded(cream, -0.5), at(line[i][0], line[i][1], -0.08), at(line[i][0], line[i][1], 0.08), at(x, z, 0.08), at(x, z, -0.08)))
  }
  balustrade(t, cream, [[-r, 7.5, low], [-r, 10.83, low], [0, 10.83, low]], 0.9, 0.23, [0, 1])
}
/** The open room on the south corner: three arches on Ionic columns to each street side, medallions, and tall piers at the corners. */
function belvedere(tools: Maker, tone: Tone, iron: string) {
  const { belvedere: X0, end: X1, bel: Y } = PF,
    { deck, notch } = PF.bell,
    { wall: skin, cream } = tone,
    t = tools('belvedere'),
    metal = tools('belvedere iron')
  const ring: XY[] = [[X0, 0], [X1, 0], [X1, Y], [X0, Y]]
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % 4],
      l = Math.hypot(c[0] - a[0], c[1] - a[1])
    // The wall to the roof of the wing has only a door in it; that side is in no photograph.
    if (i === 2) {
      const h: Opening = { m: l / 2, z: 9.1, wide: 1, high: 2.1, deep: 0.1 }
      const s = wall(t, skin, a, c, 8.95, notch, [h])
      fill(s, h, PFtone.frame, -0.1)
      s.pane(panes.low, h.m - 0.36, h.m + 0.36, 9.9, 11.05, -0.085)
      return battlements(t, tone, a, c, PF.bell, { lip: false })
    }
    const open: Arcade = { at: i === 0 ? 2.8 : l / 2, count: 3, pace: 1.5, wide: 1.2, sill: 10.12, spring: 11.88, deep: 0.36 }
    const s = wall(t, skin, a, c, 10, notch, arcadeHoles(open), true)
    arcade(s, open, skin, cream, 0.115)
    // Ionic scrolls on the caps.
    for (const k of [-0.75, 0.75]) for (const e of [-0.17, 0.17]) plate(s, cream, open.at + k + e, 11.76, 0.17, 0.17, 0.02, 6)
    // The inside of these walls stops at the next one, or its edge would show as a line on the outside; the wall to the roof is a single face.
    const [from, to] = [i === 3 ? 0.02 : 0.36, l - (i === 1 ? 0.02 : 0.36)],
      [p, q] = [s.at(from, 0, -0.36), s.at(to, 0, -0.36)]
    wall(t, shaded(skin, -0.24), [q[0], q[1]], [p[0], p[1]], 9.2, 13.4, arcadeHoles({ ...open, at: to - open.at }), true)
    for (const [k, z] of [[-1.5, 13], [1.5, 13]]) {
      plate(s, cream, open.at + k * 1.03, z, 0.74, 0.74, 0.05)
      plate(s, shaded(cream, -0.22), open.at + k * 1.03, z, 0.5, 0.5, 0.062, 12, 0.05)
      plate(s, shaded(cream, -0.05), open.at + k * 1.03, z, 0.26, 0.34, 0.08, 8, 0.06)
    }
    shield(s, shaded(cream, -0.08), open.at, 12.95, 0.26, 0.36)
    s.block(cream, -0.06, l + 0.06, 9.92, 10.06, 0.09)
    const at = (m: number): V => s.at(m, 10.12, -0.16)
    ironRail(metal, iron, [at(open.at - 2.05), at(open.at + 2.05)], 0.92, 0.17)
    battlements(t, tone, a, c, PF.bell)
  })
  ring.forEach((a, i) => {
    const s = new Side(t, a, ring[(i + 1) % 4])
    s.block(cream, -0.1, s.long + 0.1, 13.42, 13.52, 0.07)
    s.block(cream, -0.14, s.long + 0.14, 13.52, 13.64, 0.13)
  })
  const inner = rect(X0 + 0.3, 0.3, X1 - 0.3, Y - 0.3)
  level(t, PFtone.tiles, inner, 9.25)
  level(t, shaded(skin, -0.34), inner, 13.4)
  level(tools('belvedere roof'), '#e7ebe6', inner, deck)
  // The one on the corner of the street and the parking is the tallest, and carries a lamp.
  ring.forEach(([x, y], i) => pier(t, tone, x + (x < 38 ? 0.28 : -0.28), y + (y < 1 ? 0.28 : -0.28), notch - 0.1, i === 1 ? 16.12 : 15.12))
  lampArm(metal, iron, X1 - 0.2, 0.2, 15.6, [0.85, -0.53])
}
/** The balcony round the south corner and the two that face each other over the court, their cream slabs on iron scrolls. */
function balconies(tools: Maker, tone: Tone, iron: string) {
  const { cream } = tone,
    t = tools('balconies'),
    metal = tools('balcony iron')
  const slab = (ring: XY[]) => {
    t.slab(cream, ring, 4.74, 4.96)
    level(t, shaded(cream, -0.28), ring, 4.74)
  }
  const rails = (line: XY[], posts: XY[]) => {
    ironRail(metal, iron, line.map(([x, y]): V => [x, y, 4.96]), 0.84)
    for (const [x, y] of posts) {
      t.box(cream, x, y, 4.9, 0.2, 0.2, 0.92)
      t.box(cream, x, y, 5.82, 0.26, 0.26, 0.07)
    }
  }
  const { end: E, terrace: T, court: C } = PF
  slab([[36.2, 0], [36.2, -1.13], [E + 1.21, -1.13], [E + 1.21, 4.6], [E, 4.6], [E, 0]])
  rails([[36.32, 0], [36.32, -1.02], [E + 1.09, -1.02], [E + 1.09, 4.48], [E, 4.48]], [[36.32, -1.02], [38.2, -1.02], [40.1, -1.02], [E + 1.09, -1.02], [E + 1.09, 1.4], [E + 1.09, 3], [E + 1.09, 4.48]])
  for (const x of [36.55, 38.6, 40.7]) scroll(metal, iron, [x, -0.03, 4.12], [0, -0.85, 0], 0.58, 0.045)
  for (const y of [1.4, 4.2]) scroll(metal, iron, [E + 0.03, y, 4.12], [0.85, 0, 0], 0.58, 0.045)
  for (const [x, way] of [[T, 1], [C, -1]] as XY[]) {
    slab(way > 0 ? rect(x, 1.1, x + 1.02, 4.25) : rect(x - 1.02, 1.1, x, 4.25))
    const o = x + way * 0.92
    rails([[x, 1.22], [o, 1.22], [o, 4.13], [x, 4.13]], [[o, 1.22], [o, 4.13]])
    for (const y of [1.5, 3.85]) scroll(metal, iron, [x + way * 0.03, y, 4.12], [way * 0.8, 0, 0], 0.58, 0.045)
  }
}
type Fit = {
  glaze: (s: Side, holes: Opening[], sash?: Partial<Sash>) => void
  sills: (s: Side, groups: [number, number][], z: number) => void
  on: (to: Tools, s: Side) => Side
  casement2: Omit<Opening, 'm'>
  arched1: Omit<Opening, 'm'>
}
/** The court: its three walls, the white stair to a landing and its two flights to the gallery, the arcade under a tile roof, the fountain and the lions. */
function courtOf(tools: Maker, tone: Tone & { tile: string }, iron: string, { glaze, sills, on, casement2, arched1 }: Fit) {
  const t = tools('court'),
    metal = tools('court iron'),
    { wall: skin, cream, tile } = tone,
    { terrace: T, court: C, block: K, floor, landing, gallery } = PF,
    { frame, marble, stone } = PFtone,
    mid = (T + C) / 2
  // The two walls that face each other.
  const doors = { z: 5.02, wide: 0.95, high: 2.52, arch: 0.52 }
  {
    const twos = row([6.3, 9.5], { ...casement2, wide: 0.92 }),
      pair = row([2.18, 3.2], doors),
      ones = row([2.7, 6.4, 9.6], { ...arched1, z: 1.95, wide: 0.9 }),
      slim = row([12.6], { z: 5.9, wide: 0.6, high: 1.7 })
    const s = wall(t, skin, [T, 0], [T, K], -0.2, 10.02, [...twos, ...pair, ...ones, ...slim])
    glaze(s, twos)
    glaze(s, pair, { panel: 0.04, rows: 5 })
    glaze(s, ones)
    glaze(s, slim, { leaves: 1 })
    sills(s, twos.map((h): [number, number] => [h.m - 0.6, h.m + 0.6]), 5.68)
    sills(s, ones.map((h): [number, number] => [h.m - 0.6, h.m + 0.6]), 1.95)
    blindArcade(t, tone, [T, 0], [T, 13.1], [true, false])
    battlements(t, tone, [T, 0], [T, K], { ...PF.wing, deck: 9.3 })
  }
  {
    const y = (m: number) => K - m
    const twos = row([6.05, 9.3].map(y), { ...casement2, wide: 0.92 }),
      pair = row([2.9, 1.88].map(y), doors),
      ones = row([2.4, 6.05, 9.23].map(y), { ...arched1, z: 1.9, wide: 0.86 }),
      slim = row([12.4].map(y), { z: 5.9, wide: 0.6, high: 1.7 })
    const s = wall(t, skin, [C, K], [C, 0], -0.2, 10.02, [...twos, ...pair, ...ones, ...slim])
    glaze(s, twos)
    glaze(s, pair, { panel: 0.04, rows: 5 })
    glaze(s, ones)
    glaze(s, slim, { leaves: 1 })
    sills(s, twos.map((h): [number, number] => [h.m - 0.6, h.m + 0.6]), 5.68)
    sills(s, ones.map((h): [number, number] => [h.m - 0.58, h.m + 0.58]), 1.9)
    blindArcade(t, tone, [C, 13.1], [C, 0], [false, true])
    battlements(t, tone, [C, K], [C, 0], PF.wing)
    // The name of the house on its brown board, in the three lines of the photograph.
    s.block(PFtone.plaque, y(1.3), y(0.24), 2.95, 3.73, 0.05)
    for (const [l, r, z0, z1] of [[1.25, 0.29, 3.66, 3.68], [1.25, 0.29, 3, 3.02], [1.25, 1.235, 3, 3.68], [0.305, 0.29, 3, 3.68]]) s.pane(PFtone.letters, y(l), y(r), z0, z1, 0.055)
    const words = (text: string, z: number, wide: number, high: number) => t.part.signs.push({ text, color: PFtone.letters, corners: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => palaceAt(...s.at(y(0.77) + (p * wide) / 2, z + (q * high) / 2, 0.062))) })
    words('PALACE', 3.51, 0.6, 0.19)
    words('of', 3.335, 0.15, 0.13)
    words('FLORENCE', 3.15, 0.8, 0.19)
  }
  // The floor, one step over the sidewalk: red tile, with a pale square under the fountain.
  const paving = tools('court floor')
  const front = -0.55
  paving.slab(PFtone.step, rect(T - 0.45, front, C + 1.05, 0), -0.1, floor)
  level(paving, PFtone.court, [[T, 0], [T - 0.42, 0], [T - 0.42, front + 0.03], [C + 1.02, front + 0.03], [C + 1.02, 0], [C, 0], [C, K], [T, K]], floor + 0.01)
  const [fx, fy] = [20.5, 3.47]
  // A thin pale line round the fountain, square to the court, with darker brick inside it (aerial).
  level(paving, PFtone.pale, rect(fx - 1.72, fy - 1.72, fx + 1.72, fy + 1.72), floor + 0.018)
  level(paving, shaded(PFtone.court, -0.08), rect(fx - 1.6, fy - 1.6, fx + 1.6, fy + 1.6), floor + 0.026)

  // ---- The fountain: a round basin, a bowl on a stem, and a small figure.
  const disc = (r: number, n = 20): XY[] => Array.from({ length: n }, (_, i) => [fx + r * Math.cos((i * 2 * Math.PI) / n), fy + r * Math.sin((i * 2 * Math.PI) / n)])
  const water = '#8fb0ad'
  t.slab(stone, disc(1.08), floor, 0.52)
  level(t, water, disc(0.92), 0.53)
  t.rod(stone, [fx, fy, 0.5], [fx, fy, 1.1], 0.2, 0.09, 8)
  t.rod(stone, [fx, fy, 1.08], [fx, fy, 1.28], 0.16, 0.58, 14)
  level(t, water, disc(0.5, 14), 1.285)
  t.rod(stone, [fx, fy, 1.28], [fx, fy, 1.55], 0.08, 0.06, 6)
  t.rod(stone, [fx, fy, 1.55], [fx, fy, 1.85], 0.1, 0.05, 6)
  t.rod(stone, [fx, fy, 1.84], [fx, fy, 1.96], 0.06, 0.05, 6)

  // ---- The grand stair: seventeen white steps, its sides solid, and the landing it reaches.
  const [x0, x1, y0, y1, y2] = [19.05, 22.1, 6.9, 11.4, 13.3],
    n = 17
  for (let i = 0; i < n; i++) {
    const [y, z] = [y0 + ((y1 - y0) * i) / n, floor + ((landing - floor) * i) / n],
      up = (landing - floor) / n,
      go = (y1 - y0) / n
    t.quad(shaded(marble, -0.1), [x0, y, z], [x1, y, z], [x1, y, z + up], [x0, y, z + up])
    t.quad(marble, [x0, y, z + up], [x1, y, z + up], [x1, y + go, z + up], [x0, y + go, z + up])
  }
  for (const x of [x0, x1]) t.quad(skin, [x, y0, floor], [x, y1, floor], [x, y1, landing], [x, y0, floor])
  level(t, marble, rect(x0, y1, x1, y2), landing)
  // A brown mat of tile lies in the landing (aerial of 2022).
  level(t, PFtone.court, rect(19.45, y1 + 0.3, 21.75, y2 - 0.45), landing + 0.012)
  // The two flights that turn from it along the back, over an arched door and a round window to each side.
  for (const k of [-1, 1]) {
    const x = (m: number) => mid + k * m
    const [a, c, wallEnd] = [1.03, 3.15, (C - T) / 2],
      top = 4.86,
      steps = 8
    for (let i = 0; i < steps; i++) {
      const [p, q, z, up] = [a + ((c - a) * i) / steps, a + ((c - a) * (i + 1)) / steps, landing + ((top - landing) * i) / steps, (top - landing) / steps]
      t.quad(shaded(marble, -0.08), [x(p), y1, z], [x(p), y2, z], [x(p), y2, z + up], [x(p), y1, z + up])
      t.quad(marble, [x(p), y1, z + up], [x(q), y1, z + up], [x(q), y2, z + up], [x(p), y2, z + up])
    }
    t.quad(marble, [x(c), y1, top], [x(wallEnd), y1, top], [x(wallEnd), y2, top], [x(c), y2, top])
    // The wall under it, cut for the round window and the pointed door.
    const from: XY = k > 0 ? [mid + 1.52, y1] : [T, y1],
      to: XY = k > 0 ? [C, y1] : [mid - 1.52, y1],
      s0 = new Side(t, from, to),
      at = (m: number) => (k > 0 ? m - 1.52 : s0.long - (m - 1.52))
    const pointed: Opening = { m: at(3.54), z: floor, wide: 1, high: 1.9, arch: 0.9, lancet: true, deep: 0.5 }
    const ground = (m: number) => landing + ((top - landing) * Math.min(1, Math.max(0, (m - a) / (c - a))))
    const cuts = k > 0 ? [0, at(c), s0.long] : [0, at(c), s0.long]
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [p, q] = [cuts[i], cuts[i + 1]],
        height = (m: number) => ground(k > 0 ? m + 1.52 : s0.long - m + 1.52)
      const hole = pointed.m > p && pointed.m < q ? [{ ...pointed, m: pointed.m - p }] : []
      wall(t, skin, [from[0] + p, y1], [from[0] + q, y1], 0, [height(p), height(q)], hole)
    }
    fill(s0, pointed, panes.depth, -0.5)
    s0.pane(PFtone.door, pointed.m - 0.42, pointed.m + 0.42, floor, floor + 2, -0.45)
    plate(s0, cream, at(2.92), 3.44, 0.84, 0.84, 0.03, 16)
    plate(s0, panes.depth, at(2.92), 3.44, 0.62, 0.62, 0.042, 16, 0.03)
    // The rails: down the stair, round the landing's corner, up the flight and along to the wall.
    // They stand a finger in from the faces of the walls that carry them.
    const r = x1 - mid - 0.13,
      edge = y1 + 0.13
    balustrade(t, cream, [[x(r + 0.36), y0 + 0.35, floor + 0.2], [x(r), y0 + 0.75, floor + 0.55], [x(r), edge, landing + 0.02], [x(c), edge, top], [x(wallEnd - 0.1), edge, top]], 0.82, 0.22, [0, 2, 3])
    t.box(cream, x(r + 0.36), y0 + 0.35, floor, 0.44, 0.44, 1.32)
    // Two lamps stand at its foot.
    metal.rod(iron, [x(r + 0.36), y0 + 0.35, 1.6], [x(r + 0.36), y0 + 0.35, 3.05], 0.035, 0.028, 5)
    lantern(metal, iron, x(r + 0.36), y0 + 0.35, 3.05, 0.78)
    lion(t, stone, k < 0 ? T + 0.42 : C - 0.62, k < 0 ? 0.35 : 0.72, floor, [0, -1])
  }
  // The wall behind the landing, up to the gallery, and the gallery's own back wall with its dark doors.
  // It is painted white from side to side, behind the two flights as well.
  wall(t, marble, [T, y2], [C, y2], landing - 0.05, gallery)
  t.quad(PFtone.tiles, [T, y2 - 0.02, gallery + 0.02], [C, y2 - 0.02, gallery + 0.02], [C, K, gallery + 0.02], [T, K, gallery + 0.02])
  const inside: Opening[] = row([1.76, 4.4, 7.04], { z: gallery, wide: 1.05, high: 2.2, arch: 0.5, deep: 0.12 })
  const behind = wall(t, shaded(skin, -0.12), [T, K], [C, K], gallery, 10.02, inside)
  inside.forEach((h) => glazed(behind, h, { frame: PFtone.door, rows: 4, panel: 0.25 }))
  battlements(t, tone, [T, K], [C, K], PF.wing, { lip: false })
  // ---- The arcade: five round arches on slender columns, shields between them, under a leaning tile roof.
  const five: Arcade = { at: mid - T, count: 5, pace: 1.76, wide: 1.5, sill: gallery, spring: 7.15, deep: 0.26 }
  const s = wall(t, skin, [T, y2], [C, y2], gallery, 8.42, arcadeHoles(five), true)
  arcade(s, five, skin, cream, 0.1)
  for (let i = 0; i < 4; i++) {
    const m = five.at + (i - 1.5) * five.pace
    plate(s, cream, m, 7.68, 0.38, 0.38, 0.04, 10)
    plate(s, '#5b4a44', m, 7.68, 0.27, 0.27, 0.052, 8, 0.04)
  }
  t.quad(shaded(cream, -0.1), [T, y2 + 0.26, 8.4], [C, y2 + 0.26, 8.4], [C, K, 8.9], [T, K, 8.9])
  balustrade(t, cream, [[T + 0.05, y2 + 0.13, gallery], [C - 0.05, y2 + 0.13, gallery]], 0.82, 0.22, [])
  const roof = tools('arcade roof')
  roof.quad(tile, [T, 13, 8.44], [C, 13, 8.44], [C, K, 9.36], [T, K, 9.36])
  tileEnds(roof, tile, [T, 13, 8.44], [C, 13, 8.44], 0.4)
  t.quad(shaded(cream, -0.15), [T, 13.02, 8.36], [C, 13.02, 8.36], [C, y2, 8.36], [T, y2, 8.36])
  // Planters of red flowers and a bench along the south wall.
  for (const y of [2.35, 4.6]) {
    t.box(stone, C - 0.55, y, floor, 0.45, 0.9, 0.42)
    t.box(PFtone.flower, C - 0.55, y, floor + 0.42, 0.42, 0.86, 0.2)
  }
  const seat = tools('court bench')
  const long = 1.2
  seat.box(stone, C - 0.5, 3.48, floor + 0.42, 0.42, long, 0.09)
  for (const y of [3.05, 3.9]) seat.box(shaded(stone, -0.08), C - 0.5, y, floor, 0.32, 0.14, 0.42)
}
/**
 * The stack on the terrace, against the wall of the block: 0.8 m square and 15.1 m high by the lidar. In the photograph of
 * 2006 its four sides end in the same cut as the battlements, over a narrow slot with slats toward the boulevard and a thin
 * molding under that. It stands on the terrace, and the sheets of the roof there are cut round it.
 */
function stack(t: Tools, trim: Tools, tone: { wall: string; cap: string }) {
  const [x0, y0, x1, y1, top] = [10.9, 7.05, 11.72, 7.93, 15.13],
    ring = rect(x0, y0, x1, y1)
  t.slab(tone.wall, ring, 9.2, top - 0.2)
  trim.slab(tone.cap, rect(x0 - 0.03, y0 - 0.03, x1 + 0.03, y1 + 0.03), 13.74, 13.8)
  ring.forEach((a, i) => {
    const s = new Side(t, a, ring[(i + 1) % 4]),
      m = s.long / 2
    for (const [p, zp, q, zq] of [[0, top, m, top - 0.13], [m, top - 0.13, s.long, top]]) {
      t.quad(tone.wall, s.at(p, top - 0.21), s.at(q, top - 0.21), s.at(q, zq - 0.06), s.at(p, zp - 0.06))
      trim.quad(tone.cap, s.at(p, zp - 0.07, 0.03), s.at(q, zq - 0.07, 0.03), s.at(q, zq, 0.03), s.at(p, zp, 0.03))
      trim.quad(tone.cap, s.at(p, zp, 0.03), s.at(q, zq, 0.03), s.at(q, zq, -0.12), s.at(p, zp, -0.12))
    }
  })
  const front = new Side(t, ring[0], ring[1])
  front.pane(panes.depth, 0.33, 0.49, 13.95, 14.5, 0.012)
  for (let i = 0; i < 4; i++) front.pane(shaded(tone.wall, -0.24), 0.33, 0.49, 14.05 + i * 0.12, 14.09 + i * 0.12, 0.018)
}
/**
 * What stands on the terrace over the low part: a leaning roof of pale metal sheets. In the aerial of the winter of 2022
 * the sheets cover all of it but the end at the street. The lidar of January 2025, after the hurricanes of that autumn, has
 * them over the front half only, torn off along a crooked line, and behind them three bare beams from wall to wall, 1.6 m
 * apart as all of them are: it is the last that was seen of it, and is what is drawn. The two seats at the open end are in
 * both; the bench and the table behind lie under the sheets in the aerial and open to the sky in the lidar.
 */
function terraceRoof(t: Tools, cream: string) {
  const metal = '#d3d7da',
    { north: N, terrace: T, wing } = PF,
    deck = 9.3
  t.part.finish = { ...t.part.finish, [metal]: 'metal-seam' }
  const z = (x: number) => 12.75 - ((x - N) / (T - N)) * 1.35
  const end = T + 0.4
  // Its torn edge, piece by piece: a corner that still reaches past the stack, a strip that hangs on beyond it, and the rest.
  for (const [a, b, from, back] of [[N, 12.6, 4.86, 9.15], [12.6, 14.3, 4.86, 8.25], [12.6, 14.7, 8.88, 9.15], [14.3, end, 4.86, 8.55]]) {
    t.quad(metal, [a, from, z(a)], [b, from, z(b)], [b, back, z(b)], [a, back, z(a)])
    t.quad(shaded(metal, -0.3), [b, back, z(b) - 0.05], [a, back, z(a) - 0.05], [a, back, z(a)], [b, back, z(b)])
  }
  t.quad(shaded(metal, -0.35), [N, 4.88, z(N) - 0.12], [end, 4.88, z(end) - 0.12], [end, 4.88, z(end)], [N, 4.88, z(N)])
  t.quad(shaded(metal, -0.2), [end, 4.86, z(end) - 0.12], [end, 8.55, z(end) - 0.12], [end, 8.55, z(end)], [end, 4.86, z(end)])
  // The beams run down from the wall of the block to the parapet over the court, each on a post there.
  for (const y of [4.98, 8.2, 9.8, 11.4, 13]) {
    beam(t, cream, [N, y, z(N) - 0.1], [end - 0.1, y, z(end - 0.1) - 0.1], 0.12, -0.12, 0.06)
    upright(t, cream, T - 0.16, y, wing.notch, z(T - 0.16) - 0.2, 0.12)
  }
  const [cushion, wood] = ['#cfc476', '#8d8375']
  for (const [x, y, long] of [[12.35, 2.35, 1.9], [14.65, 2.45, 1.7]]) {
    t.box(wood, x, y, deck, 0.66, long, 0.3)
    t.box(cushion, x, y, deck + 0.3, 0.62, long - 0.06, 0.12)
    t.quad(cushion, [x - 0.31, y + long / 2 - 0.55, deck + 0.42], [x + 0.31, y + long / 2 - 0.55, deck + 0.42], [x + 0.31, y + long / 2, deck + 0.78], [x - 0.31, y + long / 2, deck + 0.78])
  }
  t.box(wood, 11.6, 10, deck, 0.45, 2.05, 0.45)
  t.box(wood, 13.9, 10, deck + 0.62, 0.66, 1.6, 0.08)
  t.box(shaded(wood, -0.3), 13.9, 10, deck, 0.3, 0.9, 0.62)
}

// ---------------------------------------------------------------------------------------------------------------------
// The Palmerin.
//
// Its own frame: x runs along the boulevard front from the west to the southeast, y back from the boulevard, and heights
// are over the ground at its foot. The arcade in the middle opens on a small court with a fountain; a wing of three
// stories stands to the west of it and behind it, one of two stories to the southeast.
export const palmerinHotel = 'city-772047'
export const palmerin = { origin: [219.2, -853.6] as XY, along: [0.54869, 0.83603] as XY }
const palmerinAt = (x: number, y: number, z: number): V => [palmerin.origin[0] + x * palmerin.along[0] + y * palmerin.along[1], lawn + z, palmerin.origin[1] + x * palmerin.along[1] - y * palmerin.along[0]]
const palmerinFrom = (x: number, z: number): XY => {
  const [dx, dz] = [x - palmerin.origin[0], z - palmerin.origin[1]]
  return [dx * palmerin.along[0] + dz * palmerin.along[1], dx * palmerin.along[1] - dz * palmerin.along[0]]
}
const palmerinSource: Provenance = {
  source: 'USGS lidar, FL Hillsborough Pinellas B24',
  date: '2025',
  confidence: 'measured',
  basis: 'Masses, roofs, sills and stairs from the lidar. Openings and ornament fitted from photographs of 2006 and 2007 and, for the southeast side, of 1926 to 1973.',
}
const palmerinGuess: Provenance = { ...palmerinSource, confidence: 'estimated', basis: 'Walls, roofs, the chimney and the lean-to from the lidar. No photograph shows this side: the windows follow the rhythm of the sides that are known.' }
/** The corners of the masses and the heights of their floors and roofs, from the lidar. */
const PM = {
  west: -12.48, wing: -0.48, arcade: 3.2, arcadeEnd: 13.8, porch: 18.15, south: 17.45, end: 29.37, face: 0.03, court: 3.72, courtEnd: 12.3, room: 15.5, step: 5.56, backWing: 18.36, back: 30, backOut: 31.54,
  bay: { x: -6.05, y: 5.2, eave: 12.08, peak: 13.7 }, tower: { x0: -4.4, x1: 0.55, y0: 15.65, y1: 18.55, eave: 15.08, peak: 16.3 }, corner: { x: 22.4, y: 10.4, eave: 8.68, peak: 9.95 },
  tall: { eave: 10.62, top: 11.47, deck: 11.2 }, low: { eave: 7.55, top: 8.27 }, porchDeck: 4.76, ceiling: 4.5, floor: 0.58,
}
/** Sash and trim are cream, the plant on the roofs gray and pale metal. */
const PMtone = { frame: '#f3f1e8', iron: '#2b2a29', plaque: '#3a2a20', rail: '#ecebe5', concrete: '#c3bdae', walk: '#b3aa9a', annex: '#564c48', water: '#5f7f80', gray: '#a9aba8', planted: '#7b874b', bench: '#55584f', canvas: '#ddd6c6' }

// ---- Its arches. Each springs like a round one and turns up into a point; the great ones before the court have cusps inside.
/** Shapes of heads: from the jamb (1) to the middle (0) of an opening, the share of the whole rise. */
const swept = (k: number) => (k > 0.42 ? 0.72 * Math.sqrt(Math.max(0, 1 - ((k - 0.2) / 0.8) ** 2)) : 0.692 + 0.2575 * (0.42 - k) + 1.134 * (0.42 - k) ** 2)
const ogee: XY[] = [1, 0.985, 0.94, 0.86, 0.74, 0.58, 0.42, 0.3, 0.18, 0.08, 0].map((k) => [k, k ? swept(k) : 1])
const ogeeSmall: XY[] = [1, 0.93, 0.74, 0.42, 0.18, 0].map((k) => [k, k ? swept(k) : 1])
const cusped: XY[] = [[1, 0], [0.97, 0.2], [0.89, 0.35], [0.76, 0.45], [0.62, 0.46], [0.5, 0.405], [0.47, 0.52], [0.42, 0.63], [0.32, 0.72], [0.2, 0.79], [0.09, 0.88], [0, 1]]
/**
 * The cream molding round the head of an opening: a band that follows it and sweeps up to `peak`, in two steps, the
 * inner one lower. With `imposts` it rests on small blocks; `reach` keeps it from running past a middle line it shares.
 */
function molding(s: Side, color: string, h: Opening, band: number, peak: number, { proud = 0.1, imposts = true, reach = [-Infinity, Infinity] as XY, plain = false } = {}) {
  const foot = h.z + h.high,
    half = h.wide / 2,
    shape = h.head ?? ogee
  const ks = [...shape.map(([k]) => -k), ...shape.slice(0, -1).reverse().map(([k]) => k)]
  const inner = (k: number): XY => [h.m + k * half, foot + (h.arch ?? 0) * risen(shape, Math.abs(k))],
    outer = (k: number): XY => [Math.min(reach[1], Math.max(reach[0], h.m + k * (half + band))), foot + (peak - foot) * risen(ogee, Math.abs(k))],
    middle = (k: number): XY => {
      const [p, q] = [inner(k), outer(k)]
      return [p[0] * 0.6 + q[0] * 0.4, p[1] * 0.6 + q[1] * 0.4]
    }
  const low = proud * 0.55
  for (let i = 0; i + 1 < ks.length; i++) {
    const strip = (c: string, f: (k: number) => XY, a: number, g: (k: number) => XY, b: number) => s.t.quad(c, s.at(...f(ks[i]), a), s.at(...f(ks[i + 1]), a), s.at(...g(ks[i + 1]), b), s.at(...g(ks[i]), b))
    if (plain) strip(color, inner, proud, outer, proud)
    else {
      strip(shaded(color, -0.05), inner, low, middle, low)
      strip(shaded(color, -0.16), middle, low, middle, proud)
      strip(color, middle, proud, outer, proud)
    }
    strip(shaded(color, -0.13), inner, 0, inner, plain ? proud : low)
    strip(shaded(color, -0.08), outer, 0, outer, proud)
  }
  if (!imposts) return
  for (const e of [-1, 1]) {
    const [p, q] = [h.m + e * (half - 0.05), h.m + e * (half + band + 0.05)].sort((a, b) => a - b)
    s.block(color, p, q, foot - 0.08, foot + 0.02, proud + 0.05)
    s.block(shaded(color, -0.08), p + 0.05, q - 0.05, foot - 0.2, foot - 0.08, proud)
  }
}
/** The carved capital that stands on the point of an arch: a neck, a bell opening upward, and its slab. */
function finial(s: Side, color: string, m: number, z: number, high = 0.5, wide = 0.4) {
  const bell = (z0: number, z1: number, w0: number, w1: number, p0: number, p1: number, c: string) => {
    s.t.quad(c, s.at(m - w0 / 2, z0, p0), s.at(m + w0 / 2, z0, p0), s.at(m + w1 / 2, z1, p1), s.at(m - w1 / 2, z1, p1))
    for (const e of [-1, 1]) s.t.quad(shaded(c, -0.16), s.at(m + (e * w0) / 2, z0), s.at(m + (e * w0) / 2, z0, p0), s.at(m + (e * w1) / 2, z1, p1), s.at(m + (e * w1) / 2, z1))
  }
  bell(z, z + high * 0.4, wide * 0.5, wide * 0.36, 0.09, 0.08, color)
  s.block(color, m - wide * 0.28, m + wide * 0.28, z + high * 0.36, z + high * 0.46, 0.13)
  bell(z + high * 0.46, z + high * 0.86, wide * 0.44, wide * 0.92, 0.1, 0.19, shaded(color, -0.07))
  s.block(color, m - wide / 2, m + wide / 2, z + high * 0.86, z + high, 0.21)
}
/** Leaves carved in low relief round a small shield, light on the darker ground of a panel. */
function carving(s: Side, color: string, m: number, z: number, wide: number, tall: number, out: number) {
  const leaf = (x: number, y: number, turn: number, long: number, thick: number) => {
    const [c, e] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
    const at = (u: number, v: number) => s.at(m + x * wide + (u * c - v * e) * wide, z + y * tall + (u * e + v * c) * wide, out)
    s.t.quad(color, at(-long / 2, 0), at(0, -thick / 2), at(long / 2, 0), at(0, thick / 2))
  }
  s.t.quad(color, s.at(m - 0.09 * wide, z + 0.12 * tall, out), s.at(m, z - 0.16 * tall, out), s.at(m + 0.09 * wide, z + 0.12 * tall, out), s.at(m, z + 0.3 * tall, out))
  for (const e of [-1, 1]) {
    leaf(e * 0.2, -0.02, e * 38, 0.24, 0.09)
    leaf(e * 0.34, -0.2, e * -24, 0.22, 0.08)
    leaf(e * 0.16, -0.27, e * -8, 0.2, 0.07)
    leaf(e * 0.11, 0.36, e * -55, 0.2, 0.07)
  }
}
/** A blind head over a window: a panel in the shape of the arch with leaves in it, its molding and its capital. */
function tympanum(s: Side, color: string, l: number, r: number, z: number, high: number, { peak = z + high + 0.2, band = 0.1, top = 0.36, wide = 0.27, imposts = true } = {}) {
  const h: Opening = { m: (l + r) / 2, z, wide: r - l, high: 0, arch: high, head: ogeeSmall }
  lunette(s, h, shaded(color, -0.2), 0.03)
  carving(s, color, h.m, z + high * 0.34, r - l, high, 0.045)
  molding(s, color, h, band, peak, { proud: 0.09, imposts, plain: true })
  if (top) finial(s, color, h.m, peak - 0.1, top, wide)
}
/** The low head of cream over a pair of windows: a flat molding that lifts to a point in the middle, a lozenge under it. */
function label(s: Side, color: string, l: number, r: number, z: number, wall: string) {
  const m = (l + r) / 2,
    w = r - l,
    top: XY[] = [[0, 0.2], [0.05, 0.25], [0.24, 0.27], [0.38, 0.33], [0.5, 0.47], [0.62, 0.33], [0.76, 0.27], [0.95, 0.25], [1, 0.2]]
  for (let i = 0; i + 1 < top.length; i++) {
    const [[a, b], [c, d]] = [top[i], top[i + 1]]
    s.t.quad(color, s.at(l + a * w, z, 0.08), s.at(l + c * w, z, 0.08), s.at(l + c * w, z + d, 0.08), s.at(l + a * w, z + b, 0.08))
    s.t.quad(shaded(color, -0.06), s.at(l + a * w, z + b, 0.08), s.at(l + c * w, z + d, 0.08), s.at(l + c * w, z + d), s.at(l + a * w, z + b))
  }
  for (const e of [l, r]) s.t.quad(shaded(color, -0.15), s.at(e, z), s.at(e, z, 0.08), s.at(e, z + 0.2, 0.08), s.at(e, z + 0.2))
  s.t.quad(shaded(color, -0.3), s.at(l, z), s.at(r, z), s.at(r, z, 0.08), s.at(l, z, 0.08))
  s.t.quad(wall, s.at(m - 0.13, z + 0.22, 0.088), s.at(m, z + 0.13, 0.088), s.at(m + 0.13, z + 0.22, 0.088), s.at(m, z + 0.31, 0.088))
}
/** A shaft wound like a rope between a drum with its ring and a carved capital. */
function twisted(t: Tools, color: string, x: number, y: number, z0: number, z1: number, r: number) {
  const [a, b, n, turns] = [z0 + 0.92, z1 - 0.24, 10, 1.1],
    rows = Math.round((b - a) / 0.2)
  const at = (i: number, k: number): V => {
    const turn = (2 * Math.PI * i) / n + (turns * 2 * Math.PI * k) / rows,
      out = i % 2 ? r : r * 0.8
    return [x + out * Math.cos(turn), y + out * Math.sin(turn), a + ((b - a) * k) / rows]
  }
  for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) t.quad(shaded(color, i % 2 ? -0.12 : 0), at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1))
  t.box(color, x, y, z0, r * 2.9, r * 2.9, 0.34)
  t.rod(color, [x, y, z0 + 0.34], [x, y, z0 + 0.86], r * 1.08, r, 10)
  t.rod(color, [x, y, z0 + 0.84], [x, y, z0 + 0.95], r * 1.22, r * 1.22, 10)
  t.rod(shaded(color, -0.06), [x, y, z1 - 0.26], [x, y, z1 - 0.07], r * 0.95, r * 1.45, 8)
  t.box(color, x, y, z1 - 0.08, r * 3, r * 3, 0.08)
}
/** A round boss of cast stone: a solid disc of cream, on it a rim and leaves in low relief, a shade off it and no more. */
function rosette(s: Side, color: string, m: number, z: number, wide: number) {
  plate(s, color, m, z, wide, wide, 0.06, 14)
  plate(s, shaded(color, -0.05), m, z, wide * 0.8, wide * 0.8, 0.07, 10, 0.06)
  for (let i = 0; i < 6; i++) {
    const [c, e] = [Math.cos((i * Math.PI) / 3), Math.sin((i * Math.PI) / 3)],
      at = (u: number, v: number) => s.at(m + (u * c - v * e) * wide, z + (u * e + v * c) * wide, 0.082)
    s.t.quad(color, at(0.05, 0), at(0.2, -0.075), at(0.35, 0), at(0.2, 0.075))
  }
}
/** A dark shield with a pale edge, as they hang beside the arches. The words on them are left out. */
function plaque(s: Side, edge: string, field: string, m: number, z: number) {
  const shape = (k: number): XY[] => [[-0.27, 0.02], [-0.27, -0.12], [0, -0.24], [0.27, -0.12], [0.27, 0.02], [0.32, 0.2], [0.2, 0.17], [0, 0.23], [-0.2, 0.17], [-0.32, 0.2]].map(([x, y]) => [m + x * k, z + y * k])
  for (const [k, out, tone] of [[1, 0.05, edge], [0.8, 0.056, field]] as const) {
    const p = shape(k)
    p.forEach((q, i) => s.t.quad(tone, s.at(m, z, out), s.at(...q, out), s.at(...p[(i + 1) % p.length], out)))
  }
}

// ---- Its roofs.
/** A slope of tiles between an eave and an upper line, corner by corner, with the ends of the tiles and a dark soffit. The eave runs with the outside on its right; `hips` names the corners where two slopes meet in a ridge. */
function skirt(t: Tools, tile: string, under: string, eave: V[], upper: V[], hips: number[]) {
  for (let i = 0; i + 1 < eave.length; i++) {
    const [a, b, c, d] = [eave[i], eave[i + 1], upper[i + 1], upper[i]]
    t.quad(tile, a, b, c, d)
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      way: XY = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l],
      deep = (d[0] - a[0]) * way[0] + (d[1] - a[1]) * way[1]
    tileEnds(t, tile, a, b, (d[2] - a[2]) / deep, 3)
    const k = 0.62 / deep,
      back = (p: V, q: V): V => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] - 0.08],
      lip = (p: V): V => [p[0], p[1], p[2] - 0.08]
    t.quad(under, lip(a), lip(b), back(b, c), back(a, d))
    t.quad(shaded(tile, -0.3), lip(a), lip(b), b, a)
  }
  for (const i of hips) ridge(t, tile, eave[i], upper[i], 0.12)
}
/** A hipped roof over a rectangle of eaves, up to a ridge between two points. */
function hipped(t: Tools, tile: string, under: string, [x0, y0, x1, y1]: number[], z: number, top: number, a: XY, b: XY) {
  const [p, q]: V[] = [[...a, top], [...b, top]]
  skirt(t, tile, under, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [x0, y0, z]], [p, q, q, p, p], [0, 1, 2, 3])
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.1) ridge(t, tile, p, q, 0.12)
}

export function drawPalmerin(model: Model, id: number, tint: Tint, b: SceneBuilding) {
  const { wall: skin, trim: cream, deck } = tint,
    { frame, iron, concrete, rail } = PMtone,
    // One mixed clay on every roof, a pale tan with a red piece here and there; the low strips round the court are only a little warmer (aerial of 2022).
    tile = times(tint.tile, [1, 1.01, 1]),
    clay = times(tint.tile, [1.03, 0.98, 0.92]),
    { west: W, wing: I, arcade: A, arcadeEnd: Z, porch: P, south: S, end: E, face: F, court: C, courtEnd: D, room: R, step: Q, backWing: K, back: B, backOut: O, bay, tower, corner, tall, low, floor } = PM
  const finish: Record<string, Finish> = { [tile]: 'barrel-tile', [clay]: 'barrel-tile', [deck]: 'membrane', [iron]: 'metal', [PMtone.gray]: 'metal', [concrete]: 'concrete', [PMtone.walk]: 'concrete', [PMtone.water]: 'pool', [PMtone.annex]: 'shingle', [PMtone.planted]: 'grass' }
  for (const k of [0, reveal, -0.08, -0.12, -0.3]) finish[shaded(skin, k)] = 'stucco'
  // Cloth has no finish of its own, and what has none is mottled like old stone: the even one of stucco is the nearest.
  finish[PMtone.canvas] = 'stucco'
  const tools = (name: string, guessed = false) => {
    const t = new Tools(model, 'The Palmerin • ' + name, id, palmerinAt)
    t.part.from = guessed ? palmerinGuess : palmerinSource
    t.part.finish = finish
    return t
  }
  const t = tools('walls'),
    trim = tools('trim'),
    metal = tools('iron'),
    roof = tools('roofs'),
    behind = tools('back walls', true),
    under = shaded(cream, -0.38)
  const on = (to: Tools, s: Side) => Object.assign(Object.create(Side.prototype), s, { t: to }) as Side
  /** A sash window or a pair of them: its edges along the wall in the frame of the house, its sill and its head. */
  type Light = [l: number, r: number, lo: number, hi: number]
  /** A wall with its sash windows, each with a cream sill, some with a blind down, always the same ones. */
  const face = (to: Tools, a: XY, c: XY, foot: number, top: number, lights: Light[], more: Opening[] = [], bare = false) => {
    const along = (at: number) => Math.abs(at - (Math.abs(c[0] - a[0]) > Math.abs(c[1] - a[1]) ? a[0] : a[1]))
    const holes = lights.map(([l, r, lo, hi]): Opening => ({ m: (along(l) + along(r)) / 2, z: lo, wide: Math.abs(r - l), high: hi - lo, deep: 0.2 }))
    const s = wall(to, skin, a, c, foot, top, [...holes, ...more], bare)
    if (bare) for (const h of holes) sides(s, h, skin)
    for (const h of holes) {
      glazed(s, h, { frame, leaves: h.wide > 1.25 ? 2 : 1, cols: 1, rows: 2, hung: true, border: 0.11, post: 0.09, blind: chance(Math.round(h.m * 10), Math.round(h.z * 10), 11) < 0.45 ? 0.5 : 0 })
      sill(on(trim, s), h.m - h.wide / 2 - 0.15, h.m + h.wide / 2 + 0.15, h.z, cream, 0.13, 0.19)
    }
    return s
  }
  /**
   * The cream cornice under an eave: a band under a molding, its lower edge cut into small half rounds (photographs of 2007).
   * The eave stands out half a meter over it, so it is as deep as a hand and a half to be seen from above at all, as it is there.
   */
  const bed = (s: Side, z: number, l = 0, r = s.long, deep = 0.32) => {
    const e = on(trim, s),
      top = z + 0.02,
      low = top - deep,
      n = Math.max(2, Math.round((r - l + 0.2) / 0.3)),
      pace = (r - l + 0.2) / n
    e.block(cream, l - 0.18, r + 0.18, top - 0.11, top, 0.21)
    e.block(cream, l - 0.1, r + 0.1, low, top - 0.11, 0.12)
    e.t.quad(shaded(cream, -0.2), e.at(l - 0.18, top - 0.11, 0.12), e.at(r + 0.18, top - 0.11, 0.12), e.at(r + 0.18, top - 0.11, 0.21), e.at(l - 0.18, top - 0.11, 0.21))
    for (let i = 0; i < n; i++) {
      const m = l - 0.1 + (i + 0.5) * pace,
        at = (x: number, y: number) => e.at(m + x * pace, low - y, 0.115)
      e.t.quad(cream, at(-0.31, 0.1), at(0.31, 0.1), at(0.46, 0), at(-0.46, 0))
      e.t.quad(cream, at(-0.31, 0.1), at(0, 0.145), at(0.31, 0.1))
    }
  }
  /** The place of an air conditioner under a window, closed with a plate in the color of the wall. */
  const sleeve = (s: Side, m: number, z: number) => s.block(shaded(skin, -0.08), m - 0.45, m + 0.45, z, z + 0.42, 0.03)
  const floors: XY[] = [[2, 3.5], [5.15, 6.7], [8.25, 9.8]]

  // ---- The west wing on the boulevard: three stories, and at its corner a bay a little higher with a balcony.
  const pair: XY = [-10.7, -8.86],
    single: XY = [-7.04, -6.18],
    middle: XY = [-4.47, -2.66]
  {
    const s = face(t, [W, F], [bay.x, F], -0.3, tall.eave - 0.05, [[...pair, 8.2, 9.75], [...pair, 5.07, 6.6], [...pair, 1.98, 3.5], [...single, 8.2, 9.75], [...single, 5.07, 6.6], [...single, 1.98, 3.5]])
    bed(s, tall.eave - 0.1)
    const e = on(trim, s)
    for (const [l, r] of [[-10.86, -9.8], [-9.76, -8.7]]) tympanum(e, cream, l - W + 0.08, r - W - 0.08, 6.72, 0.62, { peak: 7.55, band: 0.12, top: 0.42, wide: 0.32, imposts: false })
    e.block(cream, pair[0] - W - 0.16, pair[1] - W + 0.16, 6.62, 6.72, 0.11)
    label(e, cream, pair[0] - W - 0.06, pair[1] - W + 0.06, 3.54, skin)
    s.block(shaded(skin, -0.12), 2.18, 3.28, 1.27, 1.72, 0.03)
    for (const m of [2.45, 2.75]) s.pane(iron, m - 0.08, m + 0.08, 0.42, 0.58, 0.012)
  }
  {
    const s = face(t, [bay.x, F], [I, F], -0.3, bay.eave - 0.05, [[...middle, 8.2, 9.63], [...middle, 5.09, 6.68], [...middle, 2, 3.58]])
    bed(s, bay.eave - 0.1)
    const e = on(trim, s),
      m = (x: number) => x - bay.x
    label(e, cream, m(middle[0]) - 0.06, m(middle[1]) + 0.06, 3.6, skin)
    // The frame of the top window: carved corners round a leafed arch, thin columns that hang to half its height, and a crown.
    // The wall shows between the arch and the two corners, which are cut to follow it.
    for (const k of [-1, 1]) {
      const at = (x: number, z: number, out = 0.03) => e.at(m(-3.59) + k * x, z, out)
      trim.quad(shaded(cream, -0.2), at(1.12, 11.18), at(0.36, 11.18), at(0.78, 10.86))
      trim.quad(shaded(cream, -0.2), at(1.12, 11.18), at(0.78, 10.86), at(1.12, 10.2))
      trim.quad(cream, at(1.02, 11.1, 0.045), at(0.58, 11.1, 0.045), at(0.82, 10.95, 0.045))
      trim.quad(cream, at(1.06, 10.95, 0.045), at(0.88, 10.84, 0.045), at(1.04, 10.5, 0.045))
    }
    tympanum(e, cream, m(-4.5), m(-2.64), 9.74, 1.12, { peak: 11.02, band: 0.16, top: 0, imposts: false })
    e.block(cream, m(-4.5), m(-2.64), 9.63, 9.75, 0.09)
    e.block(cream, m(-4.92), m(-2.28), 11.18, 11.27, 0.12)
    e.block(cream, m(-5), m(-2.2), 11.27, 11.36, 0.2)
    e.t.quad(shaded(cream, -0.25), e.at(m(-5), 11.18), e.at(m(-2.2), 11.18), e.at(m(-2.2), 11.27, 0.2), e.at(m(-5), 11.27, 0.2))
    finial(e, cream, m(-3.59), 11.02, 0.62, 0.36)
    for (const x of [-4.8, -2.38]) {
      const [cx, cy] = e.at(m(x), 0, 0.09)
      trim.rod(cream, [cx, cy, 8.95], [cx, cy, 11.05], 0.055, 0.055, 6)
      trim.box(cream, cx, cy, 11.03, 0.2, 0.2, 0.15)
      trim.box(cream, cx, cy, 9.62, 0.16, 0.16, 0.12)
      trim.rod(cream, [cx, cy, 8.74], [cx, cy, 8.95], 0.02, 0.09, 6)
    }
    // The balcony, a hand deep, on two brackets.
    const [p, q, out] = [m(-4.89), m(-2.39), 0.34]
    e.block(cream, p - 0.06, q + 0.06, 7.34, 7.5, out + 0.06)
    e.t.quad(shaded(cream, -0.3), e.at(p, 7.34), e.at(q, 7.34), e.at(q, 7.34, out), e.at(p, 7.34, out))
    balustrade(trim, cream, [e.at(p + 0.1, 7.5), e.at(p + 0.1, 7.5, out - 0.08), e.at(q - 0.1, 7.5, out - 0.08), e.at(q - 0.1, 7.5)], 0.7, 0.2, [])
    for (const x of [p + 0.12, q - 0.12]) {
      e.block(cream, x - 0.17, x + 0.17, 7.5, 8.24, out + 0.03)
      const [bx, by] = e.at(x, 0, out - 0.14)
      trim.rod(cream, [bx, by, 8.24], [bx, by, 8.36], 0.09, 0.13, 7)
      trim.rod(cream, [bx, by, 8.36], [bx, by, 8.48], 0.13, 0.04, 7)
      e.block(cream, x - 0.14, x + 0.14, 7.12, 7.34, out - 0.06)
    }
    // The wall sweeps out from under the bay to the low wall beside it.
    const sweep = (u: number) => 7 - 1.05 * Math.sqrt(Math.max(0, 1 - ((0.1 - u) / 0.58) ** 2))
    for (let i = 0; i < 7; i++) {
      const [l, r] = [I + (0.58 * i) / 7, I + (0.58 * (i + 1)) / 7]
      t.quad(skin, [l, F, 5.2], [r, F, 5.2], [r, F, sweep(r)], [l, F, sweep(l)])
      t.quad(shaded(skin, -0.08), [l, F, sweep(l)], [r, F, sweep(r)], [r, F + 0.42, sweep(r)], [l, F + 0.42, sweep(l)])
    }
    t.quad(skin, [0.1, F, 5.2], [0.1, F + 0.42, 5.2], [0.1, F + 0.42, 5.95], [0.1, F, 5.95])
  }
  // The side of the wing over the porch and the court, and the bay's walls above the roofs.
  {
    const s = face(t, [I, F], [I, bay.y], 4.7, bay.eave - 0.05, [[1.1, 2.8, 8.2, 9.75], [4.6, 5.08, 8.6, 9.75], [1.1, 2.8, 5.35, 6.6]])
    bed(s, bay.eave - 0.1)
    const c = face(t, [I, bay.y], [I, tower.y0], 4.7, tall.eave - 0.05, [8.2, 5.35].flatMap((z): Light[] => [[6.2, 7.95, z, z + 1.45], [9.4, 9.85, z + 0.3, z + 1.45], [11.3, 11.75, z + 0.3, z + 1.45], [12.7, 14.4, z, z + 1.45]]))
    bed(c, tall.eave - 0.1)
    sleeve(s, 1.92, 7.55)
    sleeve(c, 1.88, 7.55)
    sleeve(c, 8.35, 7.55)
    bed(face(t, [I, bay.y], [bay.x, bay.y], tall.deck, bay.eave - 0.05, []), bay.eave - 0.1)
    bed(face(t, [bay.x, bay.y], [bay.x, F], tall.eave, bay.eave - 0.05, []), bay.eave - 0.1)
  }
  // ---- The long side to the northwest, the annex at its front, and the stair outside.
  {
    const pairs: XY[] = [[1.25, 2.75], [7.5, 9.2], [14.35, 16], [18.5, 20.3], [26.2, 27.9]],
      slits: XY[] = [[4.9, 5.35], [10.75, 11.2], [21.95, 22.5]]
    const lights = floors.slice(1).flatMap(([z, h]): Light[] => [...pairs.map(([l, r]): Light => [l, r, z, h]), ...slits.map(([l, r]): Light => [l, r, z + 0.3, h])])
    const doors = [4.42, 7.5].map((z): Opening => ({ m: B - 12.4, z, wide: 0.95, high: 2.1, deep: 0.14 }))
    const s = face(t, [W, B], [W, F], -0.3, tall.eave - 0.05, [...lights, [18.5, 20.3, 2.1, 3.6], [14.35, 16, 2.1, 3.6], [26.1, 28.2, 2.1, 3.6]], doors)
    for (const h of doors) {
      fill(s, h, PMtone.rail, -0.14)
      s.pane(panes.low, h.m - 0.26, h.m + 0.26, h.z + 1.05, h.z + 1.85, -0.125)
    }
    for (const [l, r] of [pairs[0], pairs[1]]) label(on(trim, s), cream, B - r - 0.06, B - l + 0.06, 6.74, skin)
    for (const [l, r] of pairs.slice(0, 4)) sleeve(s, B - (l + r) / 2, 7.5)
    bed(s, tall.eave - 0.1)
  }
  annex(tools, skin, cream, face)
  fireStair(tools('outside stair'), rail, concrete)

  // ---- The arcade: three cusped arches on twisted columns, a second row behind them, under a hipped roof.
  const heads = (at: number[], from: number, deep: number): Opening[] => at.map((x) => ({ m: Math.abs(x - from), z: 2.98, wide: 2.15, high: 0.001, arch: 1.67, head: cusped, deep }))
  const middles = [5.91, 8.43, 10.94],
    outer = 5.2
  const arcadeRow = (a: XY, c: XY, tone: string, deep: number, molded: boolean, columns: boolean, top = 6.4) => {
    const from = a[0],
      hs = heads(middles, from, deep),
      whole: Opening = { m: Math.abs(8.43 - from), z: floor - 0.03, wide: 7.21, high: 3.01 - floor, deep },
      s = wall(t, tone, a, c, 0.3, top, [whole, ...hs], true),
      dark = shaded(skin, reveal)
    if (deep) {
      for (const h of hs) sides(s, h, skin, false)
      for (const e of [-1, 1]) t.quad(dark, s.at(whole.m + e * 3.605, floor), s.at(whole.m + e * 3.605, 2.98), s.at(whole.m + e * 3.605, 2.98, -deep), s.at(whole.m + e * 3.605, floor, -deep))
      for (const x of [7.17, 9.685]) t.quad(dark, s.at(Math.abs(x - from) - 0.2, 2.98), s.at(Math.abs(x - from) + 0.2, 2.98), s.at(Math.abs(x - from) + 0.2, 2.98, -deep), s.at(Math.abs(x - from) - 0.2, 2.98, -deep))
    }
    if (molded) {
      const lines = [-Infinity, 7.17, 9.685, Infinity].map((x) => (Number.isFinite(x) ? Math.abs(x - from) : x))
      const e = on(trim, s)
      hs.forEach((h) => {
        const reach: XY = [Math.max(...lines.filter((x) => x < h.m)), Math.min(...lines.filter((x) => x > h.m))]
        molding(e, cream, h, 0.36, outer, { reach, imposts: false, proud: 0.14 })
        finial(e, cream, h.m, outer - 0.1, 0.64, 0.5)
      })
      for (const k of [-1, 1]) {
        const [p, q] = [whole.m + k * 3.55, whole.m + k * 3.94].sort((x, y) => x - y)
        e.block(cream, p, q, 2.88, 3, 0.17)
        e.block(shaded(cream, -0.08), p + 0.05, q - 0.05, 2.72, 2.88, 0.11)
      }
    }
    if (columns) for (const x of [7.17, 9.685]) twisted(trim, cream, x, a[1] + (c[0] > a[0] ? deep / 2 : -deep / 2), 0.35, 2.98, 0.185)
    return s
  }
  {
    const s = arcadeRow([A, F], [Z, F], skin, 0.38, true, true)
    const e = on(trim, s)
    for (const x of [7.17, 9.685]) rosette(e, cream, x - A, 5.22, 0.6)
    plaque(e, cream, PMtone.plaque, 3.6 - A, 2.2)
    plaque(e, cream, PMtone.plaque, 13.32 - A, 2.27)
    arcadeRow([Z, F + 0.38], [A, F + 0.38], shaded(skin, -0.12), 0, false, false, 5.4)
    arcadeRow([A, C - 0.32], [Z, C - 0.32], skin, 0.32, true, true, 5.4)
    arcadeRow([Z, C], [A, C], skin, 0, true, false)
    const [left, right] = [face(t, [A, C], [A, F], 4.6, 6.4, []), face(t, [Z, F], [Z, C], 4.6, 6.4, [])]
    level(t, shaded(cream, -0.24), rect(A, F, Z, C), 5.35)
    hipped(roof, tile, under, [2.87, -0.42, 14.12, 4.2], 6.5, 7.62, [4.95, 1.89], [12.05, 1.89])
    for (const w of [s, left, right]) bed(w, 6.4, 0, w.long, 0.36)
    // Four steps up to it across all three arches, with an iron rail at each column.
    const [l, r] = [4.7, 12.16]
    for (let i = 0; i < 4; i++) {
      const [y, z] = [-1.25 + i * 0.34, floor * ((i + 1) / 4)]
      trim.slab(concrete, rect(l, y, r, 0.42), i ? floor * (i / 4) - 0.01 : -0.2, z)
    }
    for (const x of [4.92, 7.17, 9.685, 11.94]) {
      ironRail(metal, iron, [[x, -1.32, 0], [x, -0.2, floor]], 0.85, 0.6)
      metal.rod(iron, [x, -1.32, -0.05], [x, -1.32, 0.86], 0.022, 0.022, 4)
    }
  }
  // ---- The low walls on both sides of it, each with one arch, under a coping of tile.
  /** One arch: its opening, the molding round it, and the capital on its point. */
  const arch = (m: number, wide: number, foot: number, spring: number, rise: number, deep = 0.3): Opening => ({ m, z: foot, wide, high: spring - foot, arch: rise, head: ogee, deep })
  const crowned = (s: Side, h: Opening, peak: number, band = 0.27, top = 0.44) => {
    const e = on(trim, s)
    sides(s, h, skin, false)
    molding(e, cream, h, band, peak, { proud: 0.12 })
    if (top) finial(e, cream, h.m, peak - 0.08, top, 0.42)
  }
  /** Tiles leaning outward on the top of a low wall, their eave to the right of the way from a to c. */
  const coping = (a: XY, c: XY, lowAt: number, highAt: number, wide: number, tone = clay) => {
    const s = new Side(roof, a, c)
    roof.quad(tone, s.at(0, lowAt, 0.28), s.at(s.long, lowAt, 0.28), s.at(s.long, highAt, 0.28 - wide), s.at(0, highAt, 0.28 - wide))
    tileEnds(roof, tone, s.at(0, lowAt, 0.28), s.at(s.long, lowAt, 0.28), (highAt - lowAt) / wide, 3)
    s.pane(shaded(skin, -0.08), 0, s.long, PM.porchDeck, highAt - 0.05, 0.28 - wide)
    for (const m of [0, s.long]) roof.quad(shaded(tone, -0.1), s.at(m, lowAt - 0.1, 0.28), s.at(m, lowAt - 0.1, 0.28 - wide), s.at(m, highAt, 0.28 - wide), s.at(m, lowAt, 0.28))
    roof.quad(under, s.at(0, lowAt - 0.06, 0.28), s.at(s.long, lowAt - 0.06, 0.28), s.at(s.long, lowAt - 0.06, 0), s.at(0, lowAt - 0.06, 0))
    on(trim, s).block(cream, 0, s.long, lowAt - 0.25, lowAt - 0.1, 0.09)
  }
  {
    const w = arch(1.25 - I, 1.94, -0.12, 2.68, 1.11)
    const s = wall(t, skin, [I, F], [A, F], -0.3, 5.2, [w], true)
    crowned(s, w, 4.22)
    coping([0.1, F], [A, F], 5.36, 5.62, 0.75)
    const e = arch(15.62 - Z, 2.13, floor, 2.73, 1.08)
    const o = wall(t, skin, [Z, F], [P, F], -0.3, 5.2, [e], true)
    crowned(o, e, 4.16)
    t.quad(concrete, o.at(e.m - 1.06, floor), o.at(e.m + 1.06, floor), o.at(e.m + 1.06, floor, -0.3), o.at(e.m - 1.06, floor, -0.3))
    coping([Z, F], [P + 0.1, F], 5.36, 5.62, 0.75)
    ironRail(metal, iron, [o.at(e.m - 1.06, floor, -0.1), o.at(e.m + 1.06, floor, -0.1)], 1, 0.16)
    const two = [1.5, 3.72].map((v) => arch(v - F, 1.5, floor, 2.75, 1.13))
    const side = wall(t, skin, [P, F], [P, Q], -0.3, 5.2, two, true)
    for (const h of two) {
      crowned(side, h, 4.12, 0.24, 0.4)
      t.quad(concrete, side.at(h.m - 0.75, floor), side.at(h.m + 0.75, floor), side.at(h.m + 0.75, floor, -0.3), side.at(h.m - 0.75, floor, -0.3))
      ironRail(metal, iron, [side.at(h.m - 0.75, floor, -0.1), side.at(h.m + 0.75, floor, -0.1)], 1, 0.16)
    }
    coping([P, F - 0.1], [P, Q], 5.36, 5.6, 0.75)
    // The same walls from inside the porch, where they lie in shade.
    const shade = shaded(skin, -0.12)
    wall(t, shade, [P - 0.3, Q - 0.05], [P - 0.3, F + 0.3], floor, PM.ceiling, two.map((h) => ({ ...h, m: Q - 0.05 - F - h.m })), true)
    wall(t, shade, [P - 0.3, F + 0.3], [Z, F + 0.3], floor, PM.ceiling, [{ ...e, m: P - 0.3 - Z - e.m }], true)
    wall(t, shade, [Z, Q - 0.05], [P - 0.3, Q - 0.05], floor, PM.ceiling)
    // Behind the arch on the west a ramp climbs past the wall of the wing, with a rail along its open side.
    const inner = wall(t, shade, [I + 0.02, F + 0.3], [I + 0.02, R], -0.2, PM.ceiling, [{ m: 2.4, z: 1.7, wide: 0.7, high: 1, arch: 0.55, lancet: true, deep: 0.12 }])
    fill(inner, { m: 2.4, z: 1.7, wide: 0.7, high: 1, arch: 0.55, lancet: true }, panes.low, -0.12)
    t.quad(concrete, [0.1, -0.85, -0.04], [2.4, -0.85, -0.04], [2.4, 4, floor], [0.1, 4, floor])
    t.quad(shaded(concrete, -0.2), [2.4, F + 0.3, 0], [2.4, 4, 0], [2.4, 4, floor], [2.4, F + 0.3, floor])
    ironRail(metal, iron, [[2.36, F + 0.35, 0.1], [2.36, 4, floor]], 0.95, 0.16)
  }
  court(tools, { skin, cream, concrete, iron, deck, clay }, { wallOf: (a, c, foot, top, holes) => wall(t, skin, a, c, foot, top, holes, true), crowned, coping, arch, on })

  // ---- The wing of two stories to the southeast, its corner bay beside the porch.
  {
    const x = (u: number) => u - S
    const door: Opening = { m: x(27.35), z: 0.87, wide: 1.12, high: 2.22, deep: 0.1 }
    const s = face(t, [S, Q], [E, Q], -0.3, low.eave - 0.05, [[19.64, 20.46, 5.15, 6.65], [23.05, 23.88, 5.2, 6.72], [25.5, 27.5, 5.2, 6.72], [19.2, 20.05, 1.5, 3.45], [21.6, 22.5, 1.55, 3.45], [23.1, 24, 1.55, 3.45], [24.5, 25.4, 1.55, 3.45]], [door])
    wall(t, skin, [S, Q], [corner.x, Q], low.eave - 0.05, corner.eave - 0.05)
    bed(s, low.eave - 0.1, x(corner.x), s.long)
    bed(s, corner.eave - 0.1, 0, x(corner.x))
    const e = on(trim, s)
    tympanum(e, cream, x(19.57), x(20.53), 6.72, 0.78, { peak: 7.68, band: 0.14, top: 0.42, wide: 0.32 })
    for (const u of [19.05, 21.05]) rosette(e, cream, x(u), 7.86, 0.46)
    // Three tall windows in one cream frame: carved panels below, thin columns between, a leafed arch over each.
    triple(e, trim, cream, [21.6, 23.1, 24.5].map(x), 0.9, 0.55, 1.55, 3.45)
    // A broad plain door of cream without any glass, in a thin frame (photograph of 2007).
    fill(s, door, frame, -0.1)
    s.pane('#ddd8c9', door.m - 0.5, door.m + 0.5, door.z + 0.02, door.z + 2.16, -0.09)
    s.pane(iron, door.m + 0.38, door.m + 0.44, door.z + 0.98, door.z + 1.1, -0.08)
    // The door stands four steps up, a landing before it with rails, the steps down toward the boulevard.
    trim.slab(concrete, rect(26.6, 3.95, 28.2, Q), -0.2, 0.85)
    for (let i = 0; i < 4; i++) trim.slab(concrete, rect(26.75, 2.95 + i * 0.33, 28.05, 4), i ? i * 0.17 : -0.2, 0.17 * (i + 1))
    for (const u of [26.68, 28.12]) ironRail(metal, iron, [[u, 2.9, 0], [u, 4, 0.85], [u, Q - 0.05, 0.85]], 0.92, 0.17)
    // Its side to the avenue, with the long wing behind it a story higher.
    const v = (z: number, h: number, list: XY[]): Light[] => list.map(([l, r]) => [l, r, z, h])
    const f = face(t, [E, Q], [E, K - 0.4], -0.3, low.eave - 0.05, [...v(4.95, 6.7, [[7.35, 9.25], [14.75, 16.5]]), ...v(5.35, 6.7, [[10.75, 11.3], [12.8, 13.3]]), [6.9, 7.9, 1.26, 3.2], ...v(1.15, 3.1, [[9.85, 10.75], [11.35, 12.25], [12.85, 13.75]]), [15.9, 16.95, 1.26, 3.2]])
    bed(f, low.eave - 0.1)
    triple(on(trim, f), trim, cream, [9.85, 11.35, 12.85].map((y) => y - Q), 0.9, 0.45, 1.15, 3.1)
    const g = face(t, [E, K - 0.4], [E, B], -0.3, tall.eave - 0.05, [...v(8.2, 9.8, [[19.75, 21.6], [26.7, 28.6]]), [24, 24.6, 8.5, 9.8], ...v(5.1, 6.6, [[19.55, 21.5], [26.5, 28.4]]), [22.5, 23.1, 5.4, 6.6], [23.8, 24.6, 5.1, 6.6], ...v(1.8, 3.35, [[19.4, 21.2], [23.1, 25], [26.2, 28]])])
    bed(g, tall.eave - 0.1)
    // The bay's walls above the roofs, and its side over the porch.
    const h = [face(t, [corner.x, Q], [corner.x, corner.y], low.eave, corner.eave - 0.05, []), face(t, [corner.x, corner.y], [S, corner.y], low.eave, corner.eave - 0.05, []), face(t, [S, corner.y], [S, Q], 4.6, corner.eave - 0.05, [[7.1, 8.6, 5.3, 6.7]])]
    for (const w of h) bed(w, corner.eave - 0.1)
    // Toward the roofs of the porch; in no photograph.
    bed(face(behind, [S, K], [S, corner.y], 4.6, low.eave - 0.05, [[11.6, 13.2, 5.3, 6.7], [15.2, 16.8, 5.3, 6.7]]), low.eave - 0.1)
  }
  // ---- The wing behind the court. The top floor of its front is in the photographs as far as the bays leave it open.
  {
    const s = face(t, [tower.x1, K], [E, K], 4.6, tall.eave - 0.05, [[2.6, 3.1, 8.6, 9.77], [4.33, 6.17, 8.4, 9.77], [7.39, 7.95, 8.6, 9.77], [10.3, 12.1, 8.4, 9.77], [13.6, 14.15, 8.6, 9.77], [15.5, 17.2, 8.4, 9.77], [23.2, 23.7, 9.2, 9.85], [25.9, 27.9, 8.6, 9.85], [4.33, 6.17, 5.4, 6.8], [10.3, 12.1, 5.4, 6.8], [15.3, 17, 5.4, 6.8]])
    bed(s, tall.eave - 0.1)
    backWalls(tools, behind, skin, cream, tile, face, bed)
  }

  // ---- The tower in the corner of the court, an open room under its roof.
  {
    const { x0, x1, y0, y1 } = tower,
      top = tower.eave - 0.05,
      thick = 0.3
    const three: Opening[] = [-3.28, -2.1, -0.92].map((x) => arch(x - x0, 1, 11.7, 13.6, 0.72, thick)),
      whole: Opening = { m: -2.1 - x0, z: 11.7, wide: 3.36, high: 1.9, deep: thick }
    /** A side with three arches on slender columns; `m` is where the middle one stands. */
    const loggia = (a: XY, c: XY, foot: number, m: number) => {
      const hs = three.map((h) => ({ ...h, m: h.m - three[1].m + m, z: 13.6, high: 0.001 }))
      const s = wall(t, skin, a, c, foot, top, [{ ...whole, m }, ...hs], true)
      const e = on(trim, s)
      for (const h of hs) {
        sides(s, h, skin, false)
        molding(e, cream, h, 0.13, 14.5, { proud: 0.06, imposts: false, plain: true })
        plate(e, cream, h.m, 14.52, 0.14, 0.2, 0.08, 6)
      }
      for (const k of [-1, 1]) {
        t.quad(shaded(skin, reveal), s.at(m + k * 1.68, 11.7), s.at(m + k * 1.68, 13.6), s.at(m + k * 1.68, 13.6, -thick), s.at(m + k * 1.68, 11.7, -thick))
        column(trim, cream, ...(s.at(m + k * 0.59, 0, -thick / 2).slice(0, 2) as XY), 11.7, 13.6, 0.075, 7)
        e.block(cream, m + k * 1.72 - 0.1, m + k * 1.72 + 0.1, 13.5, 13.62, 0.06)
      }
      sill(e, m - 1.85, m + 1.85, 11.72, cream, 0.12, 0.13)
      bed(s, tower.eave - 0.1)
      return s
    }
    loggia([x0, y0], [x1, y0], 4.6, whole.m)
    loggia([x1, y1], [x0, y1], tall.deck, x1 + 2.1)
    for (const [a, c, foot] of [[[x1, y0], [x1, y1], 4.6], [[x0, y1], [x0, y0], tall.deck]] as [XY, XY, number][]) {
      const h = arch(1.5, 0.62, 12.2, 13.86, 0.5, thick)
      const s = wall(t, skin, a, c, foot, top, [h], true)
      sides(s, h, skin)
      const e = on(trim, s)
      molding(e, cream, h, 0.13, 14.56, { proud: 0.06, plain: true })
      sill(e, 1.08, 1.92, 12.2, cream, 0.1, 0.12)
      bed(s, tower.eave - 0.1)
    }
    const room = rect(x0 + thick, y0 + thick, x1 - thick, y1 - thick)
    room.forEach((a, i) => {
      // The two walls with a single arch from inside: without them one sees the sunlit outside of the wall from behind.
      const c = room[(i + 1) % 4],
        long = y1 - y0 - thick * 2,
        h = arch(i === 1 ? 1.5 - thick : long + thick - 1.5, 0.62, 12.2, 13.86, 0.5, thick)
      if (i % 2) wall(t, shaded(skin, -0.24), a, c, 11.65, 14.9, [h], true)
    })
    // The floor reaches into the walls: behind the sills one would look down their thickness to the lawn.
    level(t, shaded(skin, -0.12), rect(x0 + 0.02, y0 + 0.02, x1 - 0.02, y1 - 0.02), 11.68)
    level(t, shaded(skin, -0.3), room, 14.9)
    hipped(roof, tile, under, [x0 - 0.45, y0 - 0.45, x1 + 0.45, y1 + 0.45], tower.eave, tower.peak, [-2.95, 17.1], [-0.9, 17.1])
  }

  // ---- The roofs: tiles over the eaves, and white decks behind them.
  {
    const [z, h, d] = [tall.eave, tall.top, tall.deck]
    const eave: V[] = [[0.55, 17.95, z], [29.82, 17.95, z], [29.82, 30.45, z], [18.05, 30.45, z], [18.05, 32, z], [-0.95, 32, z], [-0.95, 30.45, z], [-12.93, 30.45, z], [-12.93, -0.42, z], [bay.x, -0.42, z]],
      upper: V[] = [[0.55, 20.15, h], [27.62, 20.15, h], [27.62, 28.25, h], [15.85, 28.25, h], [15.85, 29.8, h], [1.25, 29.8, h], [1.25, 28.25, h], [-10.73, 28.25, h], [-10.73, 1.78, h], [bay.x, 1.78, h]]
    skirt(roof, tile, under, eave, upper, [1, 2, 4, 5, 7, 8])
    skirt(roof, tile, under, [[-0.03, bay.y, z], [-0.03, tower.y0, z]], [[-2.23, bay.y, h], [-2.23, tower.y0, h]], [])
    // It runs on under the tower and stops inside the tower's walls, on the outside of which its edge would show as a white line.
    const flat: XY[] = [...upper.map(([x, y]): XY => [x, y]), [bay.x, bay.y], [-2.23, bay.y], [-2.23, tower.y0 + 0.15], [tower.x1 - 0.15, tower.y0 + 0.15], [tower.x1 - 0.15, tower.y1 + 0.15], [tower.x1, tower.y1 + 0.15]]
    level(roof, deck, flat, d)
    upper.slice(1).forEach((q, i) => roof.quad(shaded(deck, -0.06), [upper[i][0], upper[i][1], d], [q[0], q[1], d], q, upper[i]))
    // The tiles of the wing behind the court end at the tower: a small upright face closes their end above the deck, and one the
    // step from the deck down to them.
    {
      const on = (y: number) => z + ((h - z) * (y - 17.95)) / 2.2,
        even = 17.95 + (2.2 * (d - z)) / (h - z),
        x = tower.x1
      roof.quad(shaded(deck, -0.06), [x, even, d], [x, 20.15, d], [x, 20.15, h])
      roof.quad(shaded(deck, -0.06), [x, tower.y1 - 0.02, on(tower.y1 - 0.02)], [x, even, d], [x, tower.y1 - 0.02, d])
    }
    roof.quad(shaded(deck, -0.06), [-2.23, bay.y, d], [-2.23, tower.y0, d], [-2.23, tower.y0, h], [-2.23, bay.y, h])
    hipped(roof, tile, under, [bay.x - 0.45, -0.42, I + 0.45, bay.y + 0.45], bay.eave, bay.peak, [-3.3, 2.6], [-3.24, 2.6])
    hipped(roof, tile, under, [S - 0.5, Q - 0.46, corner.x + 0.45, corner.y + 0.45], corner.eave, corner.peak, [19.85, 7.98], [19.95, 7.98])
  }
  {
    const [z, h] = [low.eave, low.top],
      flat = (x: number) => 8.2 - (x - 18.95) * 0.028
    skirt(roof, tile, under, [[16.95, 17.95, z], [16.95, corner.y, z]], [[18.95, 17.95, h], [18.95, corner.y, h]], [])
    skirt(roof, tile, under, [[corner.x, 5.1, z], [29.82, 5.1, z], [29.82, 17.95, z]], [[corner.x, 7.1, h], [27.82, 7.1, h], [27.82, 17.95, h]], [1])
    roof.quad(deck, [18.95, 7.1, flat(18.95)], [27.82, 7.1, flat(27.82)], [27.82, K, flat(27.82)], [18.95, K, flat(18.95)])
    roof.quad(shaded(deck, -0.06), [27.82, 7.1, flat(27.82)], [27.82, 17.95, flat(27.82)], [27.82, 17.95, h], [27.82, 7.1, h])
    roof.quad(shaded(deck, -0.06), [corner.x, 7.1, flat(corner.x)], [27.82, 7.1, flat(27.82)], [27.82, 7.1, h], [corner.x, 7.1, h])
  }
  onTheRoof(tools, skin, cream)
  fittings(tools('roof units'), b, palmerinFrom, ([x, y]) => (y > K || x < I ? tall.deck : x > 18.95 ? 8.2 - (x - 18.95) * 0.028 : PM.porchDeck), skin, (kind, [, y]) => kind === 'vent' || (kind === 'plant' && y < K))

  const kin = new Map<string, number[]>()
  // The photographs have the shaded fronts a deep coral under trim that is all but white, so there the wall gains red alone
  // and the cream goes as far toward white as paint can.
  for (const k of [0, reveal, -0.08, -0.12, -0.3]) kin.set(shaded(skin, k), [0.13, 0.0, 0.03, 0.1, 0.13, 0.15])
  for (const k of [0, -0.05, -0.06, -0.07, -0.08, -0.1, -0.13, -0.16, -0.2]) kin.set(shaded(cream, k), k > -0.04 ? [0.062, 0.075, 0.12, 0.06, 0.06, 0.07] : k > -0.14 ? [0.17, 0.18, 0.21, 0.1, 0.1, 0.1] : [0.1, 0.11, 0.13, 0.1, 0.1, 0.1])
  inShade(model.filter((p) => p.name.startsWith('The Palmerin')), kin)
}
type FaceOf = (to: Tools, a: XY, c: XY, foot: number, top: number, lights: [number, number, number, number][], more?: Opening[], bare?: boolean) => Side

/**
 * Three tall windows in one frame of cream: carved panels under a broad sill, a wound shaft from the ground to the heads
 * between two windows, a leafed arch over each, and at either end the capital alone, hung on the wall (photograph of 2007).
 */
function triple(e: Side, t: Tools, cream: string, at: number[], wide: number, foot: number, lo: number, hi: number) {
  const [l, r] = [at[0] - 0.2, at[2] + wide + 0.2],
    cap = hi + 0.12
  // One piece of cream from side to side under the windows, so that no paint of the wall shows between the panels.
  e.block(cream, l, r, foot - 0.1, lo - 0.02, 0.05)
  const edges = [l, ...at.flatMap((m) => [m, m + wide]), r]
  for (let i = 0; i < edges.length; i += 2) e.block(cream, edges[i], edges[i + 1], lo - 0.02, cap, 0.05)
  for (const m of at) {
    e.block(cream, m, m + wide, hi, cap, 0.05)
    e.pane(shaded(cream, -0.1), m - 0.1, m + wide + 0.1, foot, lo - 0.2, 0.058)
    carving(e, cream, m + wide / 2, (foot + lo - 0.2) / 2, wide * 1.15, lo - 0.2 - foot, 0.066)
    // The frame goes on into the wall as far as the sashes.
    const [x0, x1, z0] = [m + 0.005, m + wide - 0.005, lo + 0.005]
    for (const [p, zp, q, zq] of [[x0, z0, x1, z0], [x1, z0, x1, hi], [x0, hi, x0, z0]]) e.t.quad(shaded(cream, -0.06), e.at(p, zp, 0.05), e.at(q, zq, 0.05), e.at(q, zq, -0.2), e.at(p, zp, -0.2))
    tympanum(e, cream, m + 0.02, m + wide - 0.02, cap + 0.02, 0.86, { peak: cap + 1.02, band: 0.13, top: 0.42, wide: 0.3, imposts: false })
  }
  e.block(cream, l, r, lo - 0.18, lo - 0.02, 0.12)
  const capital = (m: number) => {
    const [x, y] = e.at(m, 0, 0.12)
    t.rod(shaded(cream, -0.06), [x, y, cap - 0.24], [x, y, cap - 0.04], 0.08, 0.15, 7)
    t.box(cream, x, y, cap - 0.05, 0.3, 0.26, 0.08)
  }
  for (const i of [0, 1]) {
    const m = (at[i] + wide + at[i + 1]) / 2,
      [x, y] = e.at(m, 0, 0.09)
    rope(t, cream, x, y, foot - 0.12, cap - 0.22, 0.1)
    capital(m)
  }
  capital(l - 0.06)
  capital(r + 0.06)
}
/** A slender shaft wound like a rope, without a base. */
function rope(t: Tools, color: string, x: number, y: number, z0: number, z1: number, r: number) {
  const [n, rows, turns] = [8, 10, 1.6]
  const at = (i: number, k: number): V => {
    const turn = (2 * Math.PI * i) / n + (turns * 2 * Math.PI * k) / rows,
      out = i % 2 ? r : r * 0.8
    return [x + out * Math.cos(turn), y + out * Math.sin(turn), z0 + ((z1 - z0) * k) / rows]
  }
  for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) t.quad(shaded(color, i % 2 ? -0.13 : 0), at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1))
}
/** The low annex on the northwest: one story under a hipped roof that leans on the wing, white boards at its eave. */
function annex(tools: (name: string, guessed?: boolean) => Tools, skin: string, cream: string, face: FaceOf) {
  const t = tools('annex'),
    { west: W, face: F } = PM,
    [x0, y0, y1, z, top] = [-18.04, F + 0.42, 10, 3.9, 4.95],
    o = 0.46
  face(t, [x0, y0], [W, y0], -0.3, z, [[-17.7, -16.1, 1.9, 3.4], [-15.4, -13.9, 1.9, 3.4]])
  face(t, [x0, y1], [x0, y0], -0.3, z, [[1.2, 2.6, 1.9, 3.4], [4.2, 5.7, 1.9, 3.4], [7.3, 8.8, 1.9, 3.4]])
  face(t, [W, y1], [x0, y1], -0.3, z, [[-14.6, -13.4, 1.9, 3.4]])
  const [a, b, c, d]: V[] = [[W, y0 - o, z], [x0 - o, y0 - o, z], [x0 - o, y1 + o, z], [W, y1 + o, z]],
    [p, q]: V[] = [[W, 3.2, top], [W, 8, top]]
  t.quad(PMtone.annex, b, a, p)
  t.quad(PMtone.annex, c, b, p, q)
  t.quad(PMtone.annex, d, c, q)
  for (const [m, n] of [[a, b], [b, c], [c, d]]) {
    t.quad(PMtone.rail, [m[0], m[1], z - 0.2], [n[0], n[1], z - 0.2], [n[0], n[1], z + 0.02], [m[0], m[1], z + 0.02])
  }
  level(t, shaded(cream, -0.32), rect(x0 - o, y0 - o, W, y1 + o), z - 0.18)
}
/** The stair outside the northwest wall: from the ground to the second and the third floor, two short flights to a story, with thin white rails. */
function fireStair(t: Tools, white: string, tread: string) {
  const [x0, x1, x2, x3] = [-17.6, -16.2, -13.9, PM.west],
    [y0, y1, y2] = [10.45, 11.75, 13]
  const slab = (ring: XY[], z: number) => t.slab(tread, ring, z - 0.14, z)
  const flight = (a: number, z0: number, b: number, z1: number, y: number, Y: number) => {
    const n = 8
    for (let i = 0; i < n; i++) {
      const [p, q, z] = [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n, z0 + ((z1 - z0) * (i + 1)) / n]
      t.quad(tread, [p, y, z], [q, y, z], [q, Y, z], [p, Y, z])
      t.quad(shaded(tread, -0.25), [p, y, z - (z1 - z0) / n], [p, Y, z - (z1 - z0) / n], [p, Y, z], [p, y, z])
    }
    for (const k of [y, Y]) t.quad(white, [a, k, z0 - 0.22], [b, k, z1 - 0.22], [b, k, z1 + 0.04], [a, k, z0 + 0.04])
  }
  slab(rect(x2, y0, x3, y1), 1.35)
  // Down to the lawn between the annex and the wall.
  for (let i = 0; i < 6; i++) t.slab(tread, rect(x2, y1 + i * 0.28, x3, y1 + (i + 1) * 0.28), 0, 1.35 - (i + 1) * 0.2)
  for (const [z, half, up] of [[1.35, 2.9, 4.42], [4.42, 5.95, 7.48]]) {
    flight(x2, z, x1, half, y0, y1 - 0.05)
    slab(rect(x0, y0, x1, y2), half)
    flight(x1, half, x2, up, y1 + 0.05, y2)
    slab(rect(x2, y0, x3, y2), up)
    ironRail(t, white, [[x2, y0, z], [x1, y0, half], [x0, y0, half], [x0, y2, half], [x1, y2, half], [x2, y2, up], [x3, y2, up]], 1, 0.3)
    ironRail(t, white, [[x2, y1, z], [x1, y1, half]], 1, 0.3)
    ironRail(t, white, [[x1, y1, half], [x2, y1, up], [x2, y0, up], [x3, y0, up]], 1, 0.3)
  }
  for (const [x, y] of [[x0, y0], [x0, y2], [x1, y0], [x1, y2], [x2, y0], [x2, y2]]) upright(t, white, x, y, 0, 8.5, 0.1)
}
type Kit = {
  wallOf: (a: XY, c: XY, foot: number, top: number, holes: Opening[]) => Side
  crowned: (s: Side, h: Opening, peak: number, band?: number, top?: number) => void
  coping: (a: XY, c: XY, lowAt: number, highAt: number, wide: number) => void
  arch: (m: number, wide: number, foot: number, spring: number, rise: number, deep?: number) => Opening
  on: (to: Tools, s: Side) => Side
}
/**
 * The court: its walls with their arches, the porch round it, the walks, the fountain and the umbrellas. The arches of the back wall
 * are in the photographs, seen through the arcade; those of the two sides are estimated after them.
 */
function court(tools: (name: string, guessed?: boolean) => Tools, tone: { skin: string; cream: string; concrete: string; iron: string; deck: string; clay: string }, { wallOf, crowned, coping, arch, on }: Kit) {
  const { arcade: A, arcadeEnd: Z, court: C, courtEnd: D, room: R, step: Q, backWing: K, wing: I, porch: P, south: S, face: F, floor, ceiling, porchDeck, tower } = PM,
    { skin, cream, concrete, deck } = tone,
    t = tools('court'),
    trim = tools('court trim'),
    roof = tools('porch roof')
  const back = [5.98, 8.45, 10.88].map((x) => arch(x - A, 2.06, floor, 2.8, 1.2)),
    small = [4.1, 12.85].map((x): Opening => ({ m: x - A, z: 1.9, wide: 0.55, high: 0.75, arch: 0.35, head: ogeeSmall, deep: 0.25 }))
  const s = wallOf([A, D], [Z, D], 0.3, 5.2, [...back, ...small])
  for (const h of back) crowned(s, h, 4.42, 0.24, 0.4)
  for (const h of small) {
    sides(s, h, skin)
    molding(on(trim, s), cream, h, 0.08, 3.12, { proud: 0.06, imposts: false, plain: true })
  }
  const side = [2, 6.2].map((m) => arch(m, 2.06, floor, 2.8, 1.2))
  for (const [a, c] of [[[A, C], [A, D]], [[Z, D], [Z, C]]] as XY[][]) {
    const w = wallOf(a, c, 0.3, 5.2, side)
    for (const h of side) crowned(w, h, 4.42, 0.24, 0)
    coping(a, c, 5.32, 5.58, 1)
  }
  coping([A, D], [Z, D], 5.36, 5.6, 0.8)
  // The rooms behind the porch, and the white glazed doors that the photographs show through the middle arch.
  const doors: Opening = { m: 8.4 - I, z: floor, wide: 1.9, high: 2.7, deep: 0.1 }
  const rooms = wall(t, shaded(skin, -0.12), [I, R], [S, R], floor - 0.1, ceiling, [doors, { m: 4.6 - I, z: 1.5, wide: 0.9, high: 1.7, deep: 0.1 }, { m: 12.3 - I, z: 1.5, wide: 0.9, high: 1.7, deep: 0.1 }])
  glazed(rooms, doors, { frame: PMtone.frame, leaves: 2, cols: 2, rows: 5 })
  for (const m of [4.6, 12.3]) glazed(rooms, { m: m - I, z: 1.5, wide: 0.9, high: 1.7, deep: 0.1 }, { frame: PMtone.frame, leaves: 1, cols: 1, rows: 2, hung: true })
  wall(t, shaded(skin, -0.12), [S, R], [S, Q], floor - 0.1, ceiling)
  // Floors of concrete, and over the porch its boarded ceiling and the white roof.
  const around: XY[] = [[2.4, F + 0.3], [P - 0.3, F + 0.3], [P - 0.3, Q], [S, Q], [S, R], [I, R], [I, 4], [2.4, 4]]
  const walks: XY[] = [[7.55, C], [9.5, C], [9.5, 5.4], [11.05, 6.9], [12.95, 6.9], [12.95, 9.1], [11.05, 9.1], [9.5, 10.6], [9.5, D], [7.55, D], [7.55, 10.6], [6, 9.1], [4.1, 9.1], [4.1, 6.9], [6, 6.9], [7.55, 5.4]]
  level(t, concrete, around, floor, [rect(A, C, Z, D)])
  level(t, PMtone.walk, walks, floor)
  // Low green in the four corners, level with the walks but for its leaves.
  level(t, PMtone.planted, rect(A, C, Z, D), floor + 0.05, [walks])
  const top: XY[] = [[I, F + 0.4], [A, F + 0.4], [A, D + 0.5], [Z, D + 0.5], [Z, F + 0.4], [S, F + 0.4], [S, K], [tower.x1, K], [tower.x1, tower.y0], [I, tower.y0]]
  level(roof, deck, top, porchDeck)
  level(roof, shaded(cream, -0.3), top, ceiling)
  roof.quad(deck, [S, F + 0.4, porchDeck], [P - 0.4, F + 0.4, porchDeck], [P - 0.4, Q, porchDeck], [S, Q, porchDeck])
  // The fountain: a pale ring of eight sides in the paving, where the old basin stood, and in it a wide bowl on a foot
  // with a smaller one over it, 1.3 m over the floor in the lidar of 2025.
  const f = tools('fountain'),
    [x, y] = [8.45, 7.95],
    ring = (r: number, n: number, z: number): V[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos(((i + 0.5) * 2 * Math.PI) / n), y + r * Math.sin(((i + 0.5) * 2 * Math.PI) / n), z])
  const [outer, inner] = [ring(1.12, 8, floor + 0.012), ring(0.82, 8, floor + 0.012)]
  outer.forEach((a, i) => f.quad(shaded(cream, -0.08), a, outer[(i + 1) % 8], inner[(i + 1) % 8], inner[i]))
  f.rod(cream, [x, y, floor], [x, y, 0.8], 0.42, 0.3, 8)
  f.rod(cream, [x, y, 0.8], [x, y, 1.2], 0.16, 0.12, 8)
  f.rod(cream, [x, y, 1.1], [x, y, 1.36], 0.2, 0.64, 12)
  level(f, PMtone.water, ring(0.56, 12, 0).map(([p, q]): XY => [p, q]), 1.37)
  f.rod(cream, [x, y, 1.34], [x, y, 1.62], 0.1, 0.07, 7)
  f.rod(cream, [x, y, 1.56], [x, y, 1.72], 0.08, 0.3, 10)
  f.rod(cream, [x, y, 1.7], [x, y, 1.92], 0.06, 0.02, 6)
  // A table at the end of each arm of the walk under a broad umbrella. They are not in the aerial of the winter of 2022, but
  // the lidar of January 2025 has two alike: smooth thin cones 2.3 m across, 2.9 m high in the middle and 2.6 at the rim, with
  // seats under them. They throw its light back as strongly as the white roofs beside them and far more than the tiles or
  // the paving do, so they are pale; the tone itself is that of plain canvas.
  const shade = tools('court umbrellas', true)
  for (const [u, v] of [[4.54, 7.94], [11.98, 7.89]]) {
    const edge = Array.from({ length: 8 }, (_, i): XY => [u + 1.18 * Math.cos(((i + 0.5) * Math.PI) / 4), v + 1.18 * Math.sin(((i + 0.5) * Math.PI) / 4)])
    edge.forEach((a, i) => {
      const c = edge[(i + 1) % 8]
      shade.quad(PMtone.canvas, [...a, 2.58], [...c, 2.58], [u, v, 2.92])
      shade.quad(shaded(PMtone.canvas, -0.12), [...a, 2.44], [...c, 2.44], [...c, 2.58], [...a, 2.58])
    })
    shade.rod(PMtone.bench, [u, v, floor], [u, v, 2.9], 0.03, 0.03, 5)
    shade.rod(PMtone.bench, [u, v, floor + 0.7], [u, v, floor + 0.74], 0.55, 0.55, 10)
    for (const [p, q] of [[0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85]]) {
      shade.box(PMtone.bench, u + p, v + q, floor + 0.4, 0.44, 0.44, 0.05)
      shade.box(PMtone.bench, u + p * 1.24, v + q * 1.24, floor + 0.45, p ? 0.04 : 0.42, p ? 0.42 : 0.04, 0.42)
    }
  }
}
/** The side to the lane behind the house, which no photograph shows: the walls, the chimney and the lean-to are measured, the windows a guess. */
function backWalls(tools: (name: string, guessed?: boolean) => Tools, t: Tools, skin: string, cream: string, tile: string, face: FaceOf, bed: (s: Side, z: number) => void) {
  const { west: W, wing: I, end: E, back: B, backOut: O, tall } = PM,
    x = 17.6,
    top = tall.eave - 0.05,
    three = (pairs: XY[], slits: XY[], ground = true) => [8.2, 5.15, 2].slice(0, ground ? 3 : 2).flatMap((z): [number, number, number, number][] => [...pairs.map(([l, r]): [number, number, number, number] => [l, r, z, z + 1.52]), ...slits.map(([l, r]): [number, number, number, number] => [l, r, z + 0.3, z + 1.52])])
  bed(face(t, [E, B], [x, B], -0.3, top, [...three([[26, 27.7], [20.4, 22.1]], [[24.2, 24.7], [18.6, 19.1]], false)], [{ m: E - 27.75, z: 0.85, wide: 0.95, high: 2.1, deep: 0.14 }]), tall.eave - 0.1)
  bed(face(t, [x, O], [I, O], -0.3, top, [...three([[14.4, 16.1], [10.5, 12.2], [4.6, 6.3]], [[13.1, 13.6], [6.9, 7.4]]), [1.4, 3.1, 8.2, 9.72], [1.4, 3.1, 5.15, 6.67]], [{ m: x - 2.5, z: 0.35, wide: 1, high: 2.1, deep: 0.14 }]), tall.eave - 0.1)
  bed(face(t, [I, B], [W, B], -0.3, top, three([[-4.6, -2.9], [-11.1, -9.4]], [[-6.3, -5.8], [-8, -7.5]])), tall.eave - 0.1)
  bed(face(t, [x, B], [x, O], -0.3, top, []), tall.eave - 0.1)
  bed(face(t, [I, O], [I, B], -0.3, top, []), tall.eave - 0.1)
  const s = new Side(t, [E, B], [x, B]),
    o = new Side(t, [x, O], [I, O])
  s.pane('#e3dfd2', E - 27.75 - 0.475, E - 27.75 + 0.475, 0.85, 2.95, -0.14)
  o.pane('#e3dfd2', x - 2.5 - 0.5, x - 2.5 + 0.5, 0.35, 2.45, -0.14)
  // The chimney, outside the wall from the ground to over the eave.
  const stack = tools('chimney')
  stack.slab(skin, rect(8.03, O - 0.4, 9.4, 32.3), -0.2, 12.3)
  stack.slab(cream, rect(7.95, O - 0.48, 9.48, 32.38), 12.3, 12.45)
  stack.slab(skin, rect(8.2, O - 0.25, 9.23, 32.13), 12.45, 12.58)
  // A lean-to with a tiled roof, a small gable over a door, the stoop at the corner, and two low boxes of gray metal.
  const shed = tools('lean-to', true)
  shed.slab(skin, rect(21.2, B, 23.85, 31.7), -0.2, 2.9)
  shed.quad(tile, [23.95, 31.95, 2.95], [21.1, 31.95, 2.95], [21.1, B, 3.32], [23.95, B, 3.32])
  tileEnds(shed, tile, [23.95, 31.95, 2.95], [21.1, 31.95, 2.95], 0.19, 3)
  for (const u of [21.1, 23.95]) shed.quad(cream, [u, 31.95, 2.8], [u, B, 2.8], [u, B, 3.3], [u, 31.95, 2.93])
  shed.quad(tile, [1.5, 32.35, 3], [1.5, O, 3], [2.5, O, 3.72], [2.5, 32.35, 3.72])
  shed.quad(tile, [3.5, O, 3], [3.5, 32.35, 3], [2.5, 32.35, 3.72], [2.5, O, 3.72])
  shed.quad(cream, [3.5, 32.33, 2.95], [1.5, 32.33, 2.95], [2.5, 32.33, 3.68])
  const stoop = tools('back stoop', true)
  stoop.slab(PMtone.concrete, rect(26.95, B, 28.55, 31.3), -0.1, 0.83)
  for (let i = 0; i < 3; i++) stoop.slab(PMtone.concrete, rect(26.95, 31.3 + i * 0.3, 28.55, 31.6 + i * 0.3), -0.1, 0.62 - i * 0.2)
  for (const u of [27, 28.5]) ironRail(stoop, PMtone.iron, [[u, B + 0.05, 0.83], [u, 31.3, 0.83], [u, 32.2, 0.1]], 0.9, 0.2)
  const boxes = tools('boxes behind', true)
  for (const [x0, y0, x1, y1, h] of [[-4.15, 30.4, -2.25, 32, 1.8], [18.3, 30.35, 20.1, 31.45, 1.72], [24.05, 30.4, 24.95, 31.3, 2.4]]) boxes.slab('#8d918c', rect(x0, y0, x1, y1), 0, h)
}
/**
 * What stands on the white decks. Behind the long roof a screen of salmon walls, open to the back, hides the largest plant.
 * Near the northeast end of the west wing are four air conditioners in a row with four small boxes behind them, two more
 * stand beside the screen, and three plain curbs with pale lids lie about (aerial of the winter of 2022, sizes from the
 * lidar of 2025).
 */
function onTheRoof(tools: (name: string, guessed?: boolean) => Tools, skin: string, cream: string) {
  const t = tools('roof screen'),
    d = PM.tall.deck,
    thin = 0.24
  for (const [x0, y0, x1, y1, top] of [[17.7, 20.75, 17.94, 23.4, 13.05], [17.94, 20.75, 25.75, 20.75 + thin, 13.02], [25.51, 20.99, 25.75, 23.4, 12.98]]) {
    t.slab(skin, rect(x0, y0, x1, y1), d - 0.05, top - 0.05)
    t.slab(shaded(cream, -0.08), rect(x0 - 0.03, y0 - 0.03, x1 + 0.03, y1 + 0.03), top - 0.05, top)
  }
  // The block at its south end, salmon too, under a lid of pale gray green.
  t.slab(skin, rect(24.05, 21, 25.5, 22.55), d - 0.05, 13.4)
  t.slab('#cdd4ca', rect(24, 20.98, 25.53, 22.6), 13.4, 13.5)
  const units = tools('roof plant')
  drums(units, d, [[-6.03, 24.2], [-4.95, 24.2], [-3.98, 24.2], [-2.87, 24.2]], { foot: 0.35, top: 0.97, r: 0.4 })
  drums(units, d, [[19.7, 24.3], [21.22, 24.3]], { foot: 0.35, top: 0.95, r: 0.4 })
  for (const [x, y] of [[-6.4, 25.05], [-5.3, 25.05], [-4.05, 25.05], [-2.8, 25.05], [19.98, 25.15], [20.95, 25.15]]) units.slab(plant.lid, rect(x - 0.24, y - 0.16, x + 0.24, y + 0.16), d, d + 0.58)
  // Inside the screen: a low platform, a round fan on its drum, the box beside it and the duct that runs from it.
  units.slab(plant.lid, rect(18.35, 21.45, 21.7, 23.1), d, d + 0.36)
  drum(units, 20.7, 22.72, d + 0.36, 12.65, 0.44)
  units.slab(PMtone.gray, rect(19.95, 21.2, 21.6, 22.2), d + 0.36, 12.62)
  units.slab(plant.bar, rect(21.6, 21.35, 24.05, 22.3), d + 0.12, 12.24)
  for (const [x, y, long, wide, high] of [[-3.5, 21.32, 1.12, 0.88, 0.62], [3.69, 25.48, 0.95, 0.95, 0.58], [12.96, 25.98, 1.1, 0.85, 0.58]]) {
    units.slab(shaded(plant.lid, -0.14), rect(x - long / 2 + 0.06, y - wide / 2 + 0.06, x + long / 2 - 0.06, y + wide / 2 - 0.06), d - 0.02, d + high - 0.12)
    units.slab(plant.lid, rect(x - long / 2, y - wide / 2, x + long / 2, y + wide / 2), d + high - 0.12, d + high)
  }
  // On the low roof over the porch a square unit with its fan up, and the box that serves it.
  unit(units, { ring: rect(12.95, 12.85, 14.3, 14.2), base: 0, top: 1.64, kind: 'plant' }, PM.porchDeck, skin, [])
  units.slab(plant.lid, rect(13.2, 14.3, 14.1, 14.95), PM.porchDeck, 5.06)
}

export const models: Models = { [palaceOfFlorence]: drawPalace, [palmerinHotel]: drawPalmerin }
