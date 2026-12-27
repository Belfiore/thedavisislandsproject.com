// Six houses of the 1920s and 1930s that someone photographed from the street, each drawn by hand: city-265144,
// city-772045, city-116179, city-138538, city-237496 and city-279071. With them goes city-203264, the garage with rooms
// over it behind city-116179, which no photograph shows.
//
// Three sources, and which of them says what:
// - the lidar of January 2025: every roof plane, eave, ridge, deck, parapet and chimney, and the walls it hit;
// - the County's aerial photograph of the winter of 2022/23: the plan of the roofs, skylights, terraces and walks;
// - one photograph of each front, of January or October 2007 (named in looks-by-hand-2026.json): the windows, doors,
//   arches, columns, balconies and trim. They were looked at, and no picture is in the map.
// Where the newer two contradict the photograph, they win, and the comment at that place says so. The backs and the sides
// no photograph shows have windows as was usual for such a house; those count as estimated.
//
// Every house has a frame of its own: `u` runs along its front to the right as seen from the street, `v` goes back from
// the street, and heights are over the lawn beside it. All in meters.
import { ShapeUtils, Vector2 } from 'three'
import { chance } from '../flora'
import { laid } from '../surface'
import { Side, shaded } from './house'
import { grown, hoop, level, panes } from './masonry'
import type { Draw, Models } from './models'
import { Tools, type Finish, type Model, type Provenance } from './parts'
import type { Plane } from './roof'
import { condenser } from './rooftop'
import { street, type V } from './route'
import { ridgeTone, toned } from './surround'
import type { Tint } from './villa-de-leon'

type XY = [number, number]
/** The lawn's height in the scene, and how far a wall goes down into it. */
const lawn = 0.5,
  foot = -0.25
const white = '#f0eeea',
  iron = '#232628',
  night = '#1d2326',
  brick = '#9a5b48'
const mix = (a: XY, b: XY, k: number): XY => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
const rect = (u0: number, v0: number, u1: number, v1: number): XY[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]
/** A tone with each of its channels multiplied. */
const times = (hex: string, by: number[]) => '#' + by.map((k, i) => Math.round(Math.min(255, parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * k)).toString(16).padStart(2, '0')).join('')

// ---- The kit.
type Kit = Tint & { t: Tools; point: (u: number, v: number, h: number) => V; /** What the slopes are laid in, and the board or gutter under their eaves. */ cover: Finish; board: string; deep: number }
/** Begins a house: `at` is where its frame lies east and south in the scene, and the bearing its front looks to. */
function begin(model: Model, id: number, name: string, [x, z, bearing]: V, tint: Tint, from: Provenance, { cover = 'barrel-tile', board = tint.trim, deep = 0.16 }: { cover?: Finish; board?: string; deep?: number } = {}): Kit {
  const turn = (bearing * Math.PI) / 180,
    [e, s] = [Math.sin(turn), -Math.cos(turn)]
  const point = (u: number, v: number, h: number): V => [x + s * u - e * v, lawn + h, z - e * u - s * v]
  const t = new Tools(model, name, id, point)
  t.part.from = from
  t.part.finish = { [tint.wall]: 'stucco', [tint.tile]: cover, [tint.deck]: 'membrane', [brick]: 'brick' }
  return { ...tint, t, point, cover, board, deep }
}
/** Where a photographed house's front comes from. `date` is the day of its photograph. */
const seen = (photo: string, date: string, basis: string): Provenance => ({
  source: 'USGS 3DEP lidar of January 2025, the County’s aerial photograph of 2022/23, and a photograph of the front (' + photo + ')',
  date,
  confidence: 'interpreted',
  basis: basis + ' Roofs, decks and chimneys are measured. Windows on the sides and the back that no photograph shows are the usual ones of its age.',
})

/** An opening: its middle along the wall, its foot, its width, its height up to where the head begins, and the rise of that head. A head that rises more than half its width is pointed. */
type Hole = { m: number; z: number; wide: number; high: number; rise?: number; deep?: number }
const headOf = (h: Hole, m: number) => {
  const [w, r, x] = [h.wide / 2, h.rise ?? 0, Math.min(h.wide / 2, Math.abs(m - h.m))]
  if (!r) return h.z + h.high
  if (r >= w) {
    const c = (r * r - w * w) / (2 * w)
    return h.z + h.high + Math.sqrt(Math.max(0, (w + c) ** 2 - (x + c) ** 2))
  }
  const R = (w * w + r * r) / (2 * r)
  return h.z + h.high + Math.sqrt(Math.max(0, R * R - x * x)) - R + r
}
/** The places along a wall where the head of an opening is cut. */
const cuts = (h: Hole) => {
  const n = !h.rise ? 1 : h.wide > 1.2 ? 12 : 8
  return Array.from({ length: n + 1 }, (_, i) => h.m - (h.wide / 2) * Math.cos((Math.PI * i) / n))
}
/** The line up one side of an opening, over its head and down the other, as meters along the wall and heights. */
const line = (h: Hole): XY[] => [[h.m - h.wide / 2, h.z], ...cuts(h).map((m): XY => [m, headOf(h, m)]), [h.m + h.wide / 2, h.z]]
/** An opening smaller by `b` all round. */
const within = (h: Hole, b: number): Hole => {
  const pointed = (h.rise ?? 0) >= h.wide / 2,
    wide = h.wide - 2 * b
  return { ...h, z: h.z + b, wide, high: h.high - (pointed ? b : 2 * b), ...(h.rise ? { rise: pointed ? (h.rise * wide) / h.wide : h.rise } : {}) }
}

/** A wall that bends round a center, from one bearing to another the way a clock runs backward, seen from outside from left to right. */
class Bend extends Side {
  constructor(t: Tools, readonly c: XY, readonly r: number, readonly from: number, to: number) {
    const on = (a: number): XY => [c[0] + r * Math.cos((a * Math.PI) / 180), c[1] + r * Math.sin((a * Math.PI) / 180)]
    super(t, on(from), on(to))
    this.long = (r * (to - from) * Math.PI) / 180
  }
  at(m: number, z: number, proud = 0): V {
    const a = (this.from * Math.PI) / 180 + m / this.r
    return [this.c[0] + (this.r + proud) * Math.cos(a), this.c[1] + (this.r + proud) * Math.sin(a), z]
  }
  /** How far along the wall a bearing lies. */
  to = (angle: number) => (this.r * (angle - this.from) * Math.PI) / 180
}
/** A line of heights along a wall, cut wherever the wall bends. */
function course(s: Side, top: number | XY[]): XY[] {
  const crest: XY[] = typeof top === 'number' ? [[0, top], [s.long, top]] : top
  if (!(s instanceof Bend)) return crest
  const out: XY[] = []
  for (let i = 0; i + 1 < crest.length; i++) {
    const n = Math.max(1, Math.ceil((crest[i + 1][0] - crest[i][0]) / 0.42))
    for (let k = 0; k < n; k++) out.push(mix(crest[i], crest[i + 1], k / n))
  }
  return [...out, crest[crest.length - 1]]
}
/** A wall with openings cut through it, up to a level or a line of heights. */
function wall(color: string, s: Side, low: number, top: number | XY[], holes: Hole[] = []) {
  const crest = course(s, top)
  const rise = (m: number) => {
    const i = Math.max(1, crest.findIndex(([at]) => at >= m - 1e-6))
    const [[a, p], [b, q]] = [crest[i - 1], crest[i]]
    return p + ((q - p) * (m - a)) / (b - a || 1)
  }
  const at = [...new Set([0, s.long, ...crest.map(([m]) => m), ...holes.flatMap(cuts)])].filter((m) => m >= 0 && m <= s.long).sort((p, q) => p - q)
  for (let i = 0; i + 1 < at.length; i++) {
    const [p, q] = [at[i], at[i + 1]]
    if (q - p < 0.004) continue
    const mid = (p + q) / 2
    let [lp, lq] = [low, low]
    for (const h of holes.filter((h) => Math.abs(mid - h.m) < h.wide / 2).sort((g, h) => g.z - h.z)) {
      if (h.z > Math.max(lp, lq) + 0.004) s.t.quad(color, s.at(p, lp), s.at(q, lq), s.at(q, h.z), s.at(p, h.z))
      ;[lp, lq] = [headOf(h, p), headOf(h, q)]
    }
    if (Math.max(rise(p) - lp, rise(q) - lq) > 0.004) s.t.quad(color, s.at(p, lp), s.at(q, lq), s.at(q, rise(q)), s.at(p, rise(p)))
  }
  // The sides, the head and the foot of each opening, back into the wall, in its shade.
  for (const h of holes) {
    const [d, ring] = [-(h.deep ?? 0.14), line(h)]
    ring.forEach(([m, z], i) => {
      const [n, y] = ring[(i + 1) % ring.length]
      if (Math.hypot(n - m, y - z) > 0.004) s.t.quad(shaded(color, i === ring.length - 1 ? -0.04 : -0.14), s.at(m, z), s.at(n, y), s.at(n, y, d), s.at(m, z, d))
    })
  }
}
/** Fills an opening with one tone, `out` meters in front of the face of its wall (behind it where negative). */
function sheet(s: Side, h: Hole, color: string, out: number) {
  const at = cuts(h)
  for (let i = 0; i + 1 < at.length; i++) s.t.quad(color, s.at(at[i], h.z, out), s.at(at[i + 1], h.z, out), s.at(at[i + 1], headOf(h, at[i + 1]), out), s.at(at[i], headOf(h, at[i]), out))
}
/** What is set in an opening. `cols` and `rows` are the lights of one leaf, `panel` the share of a door that is solid at its foot, `blind` the share a blind covers. */
type Look = { frame: string; leaves?: number; cols?: number; rows?: number; hung?: boolean; panel?: number; blind?: number; border?: number; tone?: string; bar?: number }
function glaze(s: Side, h: Hole, { frame, leaves = 2, cols = 1, rows = 3, hung = false, panel = 0, blind = 0, border = 0.07, tone = panes.dark, bar = 0.034 }: Look) {
  const d = -(h.deep ?? 0.14),
    g = within(h, border),
    lo = g.z + h.high * panel,
    hi = g.z + g.high,
    [l, r] = [g.m - g.wide / 2, g.m + g.wide / 2],
    light: Hole = { ...g, z: lo, high: hi - lo }
  sheet(s, h, frame, d)
  sheet(s, light, tone, d + 0.012)
  const up = lo + (hi - lo) * 0.5
  sheet(s, { ...light, z: up, high: hi - up }, blind ? '#cfcdc4' : panes.room, d + 0.016)
  if (panel) for (let i = 0; i < leaves; i++) s.pane(shaded(frame, -0.12), l + (g.wide * (i + 0.16)) / leaves, l + (g.wide * (i + 0.84)) / leaves, h.z + 0.12, lo - 0.1, d + 0.012)
  const upright = (m: number, w: number) => s.t.quad(frame, s.at(m - w / 2, lo, d + 0.032), s.at(m + w / 2, lo, d + 0.032), s.at(m + w / 2, headOf(g, m + w / 2), d + 0.032), s.at(m - w / 2, headOf(g, m - w / 2), d + 0.032))
  const leaf = g.wide / leaves
  for (let i = 0; i < leaves; i++) {
    if (i) upright(l + leaf * i, border * 1.3)
    for (let k = 1; k < cols; k++) upright(l + leaf * (i + k / cols), bar)
  }
  for (let i = 1; i < rows; i++) {
    const z = lo + ((hi - lo) * i) / rows,
      half = hung && i * 2 === rows ? 0.034 : bar / 2
    s.pane(frame, l, r, z - half, z + half, d + 0.028)
  }
  if (h.rise && rows > 1) s.pane(frame, l, r, hi - bar / 2, hi + bar / 2, d + 0.028)
}
/** A flat band round an opening that stands proud of the wall. `closed` carries it along the foot too. */
function casing(s: Side, h: Hole, color: string, wide: number, proud = 0.045, closed = false) {
  const inner = line(h),
    outer = grown(inner, -wide, !closed)
  const n = inner.length
  for (let i = 0; i < n - (closed ? 0 : 1); i++) {
    const [[a, b], [c, d], [e, f], [g, z]] = [inner[i], inner[(i + 1) % n], outer[(i + 1) % n], outer[i]]
    s.t.quad(color, s.at(a, b, proud), s.at(c, d, proud), s.at(e, f, proud), s.at(g, z, proud))
    s.t.quad(shaded(color, -0.1), s.at(g, z, proud), s.at(e, f, proud), s.at(e, f), s.at(g, z))
  }
}
/** A sill, with its shaded underside. */
function sill(s: Side, l: number, r: number, z: number, color: string, proud = 0.11, high = 0.1) {
  s.block(color, l, r, z - high, z, proud)
  s.t.quad(shaded(color, -0.3), s.at(l, z - high), s.at(r, z - high), s.at(r, z - high, proud), s.at(l, z - high, proud))
}
type Set = Hole & { look?: Look; sill?: string; case?: [wide: number, color: string] }
/** A wall and everything set in it. */
function face(k: Kit, a: XY | Side, b: XY | undefined, top: number | XY[], sets: Set[] = [], low = foot, color = k.wall): Side {
  const s = a instanceof Side ? a : new Side(k.t, a, b!)
  wall(color, s, low, top, sets)
  for (const h of sets) {
    if (h.look) glaze(s, h, h.look)
    if (h.case) casing(s, h, h.case[1], h.case[0])
    if (h.sill) sill(s, h.m - h.wide / 2 - 0.1, h.m + h.wide / 2 + 0.1, h.z, h.sill)
  }
  return s
}
/** Windows of one make at several places along a wall. */
const row = (at: number[], z: number, wide: number, high: number, look: Look, rest: Partial<Set> = {}): Set[] => at.map((m) => ({ m, z, wide, high, look, ...rest }))

// ---- Roofs.
/** A flat piece of a pitched roof, its corners the way a clock runs backward from above, in the light its side of the house has on the aerial. */
function slope(k: Kit, corners: V[]) {
  const n: V = [0, 0, 0]
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length]
    for (let j = 0; j < 3; j++) n[j] += (a[(j + 1) % 3] - b[(j + 1) % 3]) * (a[(j + 2) % 3] + b[(j + 2) % 3])
  })
  const [east, south] = [n[0] / n[2], n[1] / n[2]]
  const [o, p] = [k.point(0, 0, 0), k.point(east, south, 0)]
  const [a, b] = [street(o[0], o[2]), street(p[0], p[2])]
  const tone = toned({ pitch: Math.hypot(east, south), b: a[0] - b[0], c: a[1] - b[1] } as Plane, k.tile)
  k.t.part.finish![tone] = k.cover
  if (corners.length < 5) return k.t.quad(tone, corners[0], corners[1], corners[2], corners[3])
  for (const [a, b, c] of ShapeUtils.triangulateShape(corners.map(([x, y]) => new Vector2(x, y)), [])) k.t.quad(tone, corners[a], corners[b], corners[c])
}
/** The tones of the round pieces along an eave or a ridge, close to that of the slope and never quite one. */
const clays = (tile: string) => [times(tile, [1.08, 1.02, 0.96]), times(tile, [1, 0.92, 0.85]), times(tile, [1.15, 1.09, 1.02]), times(tile, [0.93, 0.83, 0.76])]
/**
 * The ends of barrel tiles along an eave from a to b (outside on the right): half rounds with dark mouths, one for each
 * row that the roof's shader draws on the slope behind it, which counts the rows from the scene's zero.
 */
function mouths(k: Kit, a: V, b: V, rise: number) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
    pitch = laid['barrel-tile']!.piece[0],
    tones = clays(k.tile),
    n = 4
  const [p, q] = [k.point(...a), k.point(...b)],
    start = -(p[0] * (q[0] - p[0]) + p[2] * (q[2] - p[2])) / l
  for (let i = Math.floor((start - l) / pitch) - 1; i * pitch < start; i++) {
    const m = start - pitch * (i + 0.5)
    if (m < 0.06 || m > l - 0.06) continue
    const at = (out: number, j: number, by = 1): V => {
      const [c, s] = [Math.cos((Math.PI * j) / n) * by, Math.sin((Math.PI * j) / n) * by]
      return [a[0] + u[0] * (m + 0.4 * pitch * c) + u[1] * out, a[1] + u[1] * (m + 0.4 * pitch * c) - u[0] * out, a[2] + ((b[2] - a[2]) * m) / l - 0.05 - out * rise + 0.12 * s]
    }
    const tone = tones[Math.floor(chance(i, Math.round(p[0] * 10), 5) * tones.length)]
    for (let j = 0; j < n; j++) k.t.quad(tone, at(0.08, j), at(0.08, j + 1), at(-0.12, j + 1), at(-0.12, j))
    for (let j = 1; j < n; j++) k.t.quad('#5a3a2c', at(0.082, 0, 0.9), at(0.082, j, 0.9), at(0.082, j + 1, 0.9))
  }
}
/** The caps along a ridge, a hip or the edge of a gable: short rounds that lap each other. */
function ridge(k: Kit, a: V, b: V, r = 0.13) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  if (l < 0.3) return
  const tone = ridgeTone(k.tile, k.cover)
  k.t.part.finish![tone] = 'plain'
  if (k.cover !== 'barrel-tile') r *= 0.75
  const flat = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    side: XY = [(b[1] - a[1]) / flat, -(b[0] - a[0]) / flat],
    count = Math.max(1, Math.round(l / 0.45)),
    n = 4
  for (let i = 0; i < count; i++) {
    const at = (along: number, r: number, j: number): V => {
      const [c, s, m] = [Math.cos((Math.PI * j) / n) * r, Math.sin((Math.PI * j) / n) * r, along / count]
      return [a[0] + (b[0] - a[0]) * m + side[0] * c, a[1] + (b[1] - a[1]) * m + side[1] * c, a[2] + (b[2] - a[2]) * m + s - 0.03]
    }
    const made = shaded(tone, [0, 0.06, -0.05, 0.03][Math.floor(chance(i, Math.round(a[0] * 10), Math.round(a[1] * 10)) * 4)])
    for (let j = 0; j < n; j++) k.t.quad(made, at(i, r, j), at(i, r, j + 1), at(i + 1, r * 0.84, j + 1), at(i + 1, r * 0.84, j))
  }
}
/** An eave from a to b (outside on the right): the ends of the tiles, the board or gutter under them, and the boards of the overhang in their own shade. */
function eave(k: Kit, a: V, b: V, rise: number, over = 0.5) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  const at = (p: V, back: number, down: number): V => [p[0] - u[1] * back, p[1] + u[0] * back, p[2] - down]
  if (k.cover === 'barrel-tile') mouths(k, a, b, rise)
  else k.t.quad(shaded(k.tile, -0.2), at(a, 0, 0.05), at(b, 0, 0.05), b, a)
  k.t.quad(k.board, at(a, 0.05, 0.04 + k.deep), at(b, 0.05, 0.04 + k.deep), at(b, 0.05, 0.02), at(a, 0.05, 0.02))
  if (over > 0.06) k.t.quad(shaded(k.board, k.board === k.trim ? -0.16 : -0.28), at(a, 0.05, 0.04 + k.deep), at(a, over, 0.04 + k.deep), at(b, over, 0.04 + k.deep), at(b, 0.05, 0.04 + k.deep))
}
/** The raking edge of a gable from its low corner up to the peak, or from the peak down: a board and a row of caps. */
function rake(k: Kit, a: V, b: V) {
  const drop = (p: V, d: number): V => [p[0], p[1], p[2] - d]
  k.t.quad(k.board, drop(a, 0.06 + k.deep), drop(b, 0.06 + k.deep), drop(b, 0.01), drop(a, 0.01))
  ridge(k, a, b, 0.09)
}
/**
 * A roof over four corners (the way a clock runs backward from above, the first side along the ridge), its ridge from `p`
 * at the end behind that side to `q`. `edges` says of each side in turn whether it is an eave (e), a gable (g) or runs
 * into something else (-). Roofs that meet run through each other, and the valleys come out where they do.
 */
function roof(k: Kit, [a, b, c, d]: [V, V, V, V], p: V, q: V, edges = 'eeee', over = 0.5) {
  slope(k, [a, b, q, p])
  slope(k, [c, d, p, q])
  const steep = (g: V, h: V, up: V) => (up[2] - g[2]) / (Math.abs((h[0] - g[0]) * (up[1] - g[1]) - (h[1] - g[1]) * (up[0] - g[0])) / Math.hypot(h[0] - g[0], h[1] - g[1]) || 1)
  for (const [i, g, h, peak] of [[1, b, c, q], [3, d, a, p]] as [number, V, V, V][]) {
    const hipped = Math.abs((h[0] - g[0]) * (peak[1] - g[1]) - (h[1] - g[1]) * (peak[0] - g[0])) > 0.05
    if (hipped) {
      slope(k, [g, h, peak])
      ridge(k, g, peak)
      ridge(k, h, peak)
    }
    if (edges[i] === 'e') eave(k, g, h, steep(g, h, peak), over)
    if (edges[i] === 'g') [[g, peak], [peak, h]].forEach(([x, y]) => rake(k, x, y))
  }
  if (edges[0] === 'e') eave(k, a, b, steep(a, b, p), over)
  if (edges[2] === 'e') eave(k, c, d, steep(c, d, p), over)
  ridge(k, p, q)
}
/** A roof over a rectangle, its ridge along `u` between two places at one height. */
const along = (k: Kit, [u0, v0, u1, v1]: number[], [front, back]: XY, [p, q, v, top]: number[], edges = 'eeee', over = 0.5) =>
  roof(k, [[u0, v0, front], [u1, v0, front], [u1, v1, back], [u0, v1, back]], [p, v, top], [q, v, top], edges, over)
/** The same with its ridge along `v`, from the front to the back. Its sides are in the order right, back, left, front. */
const across = (k: Kit, [u0, v0, u1, v1]: number[], [right, left]: XY, [p, q, u, top]: number[], edges = 'eeee', over = 0.5) =>
  roof(k, [[u1, v0, right], [u1, v1, right], [u0, v1, left], [u0, v0, left]], [u, p, top], [u, q, top], edges, over)
/** A lean-to of tile against a wall: its foot `out` in front of it at `low`, its head at `high`. */
function apron(k: Kit, s: Side, l: number, r: number, low: number, high: number, out: number, ends = 'ee', back = 0) {
  const n = s instanceof Bend ? Math.ceil((r - l) / 0.5) : 1
  for (let i = 0; i < n; i++) slope(k, [s.at(l + ((r - l) * i) / n, low, out), s.at(l + ((r - l) * (i + 1)) / n, low, out), s.at(l + ((r - l) * (i + 1)) / n, high, back), s.at(l + ((r - l) * i) / n, high, back)])
  eave(k, s.at(l, low, out), s.at(r, low, out), (high - low) / (out - back), out - back)
  for (const [i, m] of [l, r].entries()) {
    if (ends[i] !== 'e') continue
    k.t.quad(k.board, s.at(m, low - 0.04 - k.deep, out - 0.05), s.at(m, low - 0.02, out - 0.02), s.at(m, high - 0.02, back), s.at(m, high - 0.1 - k.deep, back))
    ridge(k, s.at(m, low, out), s.at(m, high, back), 0.09)
  }
}

// ---- Flat roofs, chimneys and the things that stand on them.
/** The top of a wall that stands over a flat roof: its coping, and its inner face down to the deck. */
function rim(k: Kit, s: Side, top: number | XY[], deck: number, { thick = 0.25, cope = k.trim, high = 0.1, proud = 0.045, cant = 0 }: { thick?: number; cope?: string; high?: number; proud?: number; /** How far a slanting strip of roofing reaches up the wall and out on the deck, as it is laid on such roofs. */ cant?: number } = {}) {
  const crest = course(s, top),
    low = grown(crest, high, true)
  for (let i = 0; i + 1 < crest.length; i++) {
    const [[m, z], [n, y], [a, b], [c, d]] = [crest[i], crest[i + 1], low[i], low[i + 1]]
    s.t.quad(cope, s.at(a, b, proud), s.at(c, d, proud), s.at(n, y, proud), s.at(m, z, proud))
    s.t.quad(cope, s.at(m, z, proud), s.at(n, y, proud), s.at(n, y, -thick - proud), s.at(m, z, -thick - proud))
    s.t.quad(cope, s.at(n, y, -thick - proud), s.at(m, z, -thick - proud), s.at(a, b, -thick - proud), s.at(c, d, -thick - proud))
    if (n - m > 0.02) s.t.quad(k.wall, s.at(n, deck, -thick), s.at(m, deck, -thick), s.at(m, z - 0.02, -thick), s.at(n, y - 0.02, -thick))
  }
  if (cant) s.t.quad(shaded(k.deck, -0.06), s.at(0, deck + cant, -thick - 0.005), s.at(0, deck + 0.004, -thick - cant * 1.4), s.at(s.long, deck + 0.004, -thick - cant * 1.4), s.at(s.long, deck + cant, -thick - 0.005))
}
/** A chimney: a solid stack with a slab on its top. */
function stack(k: Kit, [u0, v0, u1, v1]: number[], low: number, top: number, cap = k.trim, color = k.wall) {
  const ring = rect(u0, v0, u1, v1)
  hoop(k.t, color, ring, low, ring, top)
  k.t.slab(cap, grown(ring, 0.05), top, top + 0.1)
  k.t.slab(shaded(cap, -0.2), grown(ring, -0.16), top + 0.1, top + 0.22, night)
}
/** A thing turned on a lathe: an urn, a finial, a column. `shape` is its radius at each height. */
function lathe(t: Tools, color: string, [u, v]: XY, z: number, shape: [r: number, z: number][], n = 8) {
  const at = (i: number, j: number): V => [u + shape[j][0] * Math.cos((i * 2 * Math.PI) / n), v + shape[j][0] * Math.sin((i * 2 * Math.PI) / n), z + shape[j][1]]
  for (let j = 0; j + 1 < shape.length; j++) for (let i = 0; i < n; i++) {
    const tone = shape[j + 1][0] - shape[j][0] > 0.03 ? shaded(color, -0.1) : color
    if (shape[j + 1][0] < 0.004) t.quad(tone, at(i, j), at(i + 1, j), at(0, j + 1))
    else t.quad(tone, at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1))
  }
}
/** A square beam between two places. */
function beam(t: Tools, color: string, a: V, b: V, wide: number, high = wide) {
  const d = b.map((p, i) => p - a[i]),
    l = Math.hypot(...d),
    f = d.map((p) => p / l),
    level = Math.hypot(f[0], f[1])
  const s = level < 0.02 ? [1, 0, 0] : [f[1] / level, -f[0] / level, 0]
  const up = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]]
  const at = (p: V, x: number, y: number): V => [0, 1, 2].map((i) => p[i] + (s[i] * x * wide + up[i] * y * high) / 2) as V
  const ring: XY[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  ring.forEach(([x, y], i) => {
    const [z, w] = ring[(i + 1) % 4]
    t.quad(color, at(a, x, y), at(a, z, w), at(b, z, w), at(b, x, y))
  })
  for (const p of [a, b]) t.quad(color, ...(ring.map(([x, y]) => at(p, x, y)) as [V, V, V, V]))
}
/** An iron railing along a line (outside on the right): two rails and flat bars, which may belly outward. */
function railing(t: Tools, ends: V[], high = 0.9, pace = 0.13, belly = 0) {
  for (let i = 0; i + 1 < ends.length; i++) {
    const [a, b] = [ends[i], ends[i + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
      n = Math.max(2, Math.round(l / pace))
    for (const [z, thick] of [[high - 0.02, 0.045], [0.07, 0.03]]) beam(t, iron, [a[0], a[1], a[2] + z], [b[0], b[1], b[2] + z], thick)
    const shape: XY[] = belly ? [[0, 0.07], [belly * 0.8, high * 0.2], [belly, high * 0.34], [belly * 0.35, high * 0.6], [0, high * 0.78], [0, high]] : [[0, 0.07], [0, high]]
    for (let j = 0; j <= n; j++) {
      const m = j / n
      const at = (side: number, [out, z]: XY): V => [a[0] + (b[0] - a[0]) * m + u[0] * side * 0.012 + u[1] * out, a[1] + (b[1] - a[1]) * m + u[1] * side * 0.012 - u[0] * out, a[2] + (b[2] - a[2]) * m + z]
      // A bent bar is as thick as it is wide, or a rail that is seen from its end is a row of loose hooks.
      const deep = (side: number, [out, z]: XY) => at(0, [out + side * 0.012, z])
      for (let g = 0; g + 1 < shape.length; g++) for (const edge of belly ? [at, deep] : [at]) t.quad(iron, edge(-1, shape[g]), edge(1, shape[g]), edge(1, shape[g + 1]), edge(-1, shape[g + 1]))
    }
  }
}
/** A lantern of black iron and pale glass: standing where `foot` is nothing, else hung from an arm on a wall. */
function lantern(t: Tools, u: number, v: number, z: number, size = 0.5, color = iron) {
  const ring = (r: number) => rect(u - r, v - r, u + r, v + r),
    [low, high, cap] = [ring(size * 0.17), ring(size * 0.28), ring(size * 0.36)]
  t.slab(color, low, z - size * 0.08, z)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    t.quad('#e9dcb4', [...low[i], z], [...low[j], z], [...high[j], z + size * 0.7], [...high[i], z + size * 0.7])
    beam(t, color, [...low[i], z], [...high[i], z + size * 0.7], 0.025)
    t.quad(color, [...cap[i], z + size * 0.7], [...cap[j], z + size * 0.7], [u, v, z + size * 1.15])
  }
}
/** Steps down from a floor, away from a wall: `n` risers, each tread `deep`. */
function steps(t: Tools, color: string, s: Side, l: number, r: number, top: number, out: number, n: number, deep = 0.3, spread = 0) {
  for (let i = 0; i < n; i++) s.block(shaded(color, i % 2 ? -0.05 : 0.02), l - spread * i, r + spread * i, foot, top - (top * i) / n, out + deep * i, out + deep * (i - 1))
}
/** A deep opening with a room behind it: its floor, its sides and the wall at its back, which is given back to be filled. */
function recess(k: Kit, s: Side, h: Hole, floor: string, back = k.wall): Side {
  const d = -(h.deep ?? 1),
    [l, r] = [h.m - h.wide / 2, h.m + h.wide / 2],
    top = h.z + h.high + (h.rise ?? 0)
  k.t.quad(floor, s.at(l, h.z + 0.004), s.at(r, h.z + 0.004), s.at(r, h.z + 0.004, d), s.at(l, h.z + 0.004, d))
  const [a, b] = [s.at(l, 0, d), s.at(r, 0, d)]
  const behind = new Side(k.t, [a[0], a[1]], [b[0], b[1]])
  behind.pane(shaded(back, -0.1), 0, behind.long, h.z, top, 0)
  return behind
}
/** A bracket of dark timber under a balcony: a post on the wall, an arm, and the brace between them. */
function bracket(t: Tools, color: string, s: Side, m: number, z: number, out: number, drop: number, thick = 0.13) {
  beam(t, color, s.at(m, z - drop, thick / 2), s.at(m, z, thick / 2), thick)
  beam(t, color, s.at(m, z - thick / 2, 0), s.at(m, z - thick / 2, out), thick)
  beam(t, color, s.at(m, z - drop * 0.86, thick * 0.6), s.at(m, z - thick, out * 0.86), thick * 0.9)
}
/** Solid door leaves of raised panels. */
function planks(s: Side, h: Hole, color: string, leaves = 2, rows = 3, cols = 2, frame = color) {
  const d = -(h.deep ?? 0.14)
  sheet(s, h, frame, d)
  const leaf = (h.wide - 0.12) / leaves
  for (let i = 0; i < leaves; i++) {
    const l = h.m - h.wide / 2 + 0.06 + leaf * i
    s.pane(color, l + 0.012, l + leaf - 0.012, h.z + 0.02, h.z + h.high - 0.05, d + 0.02)
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const [w, t] = [leaf / cols, (h.high - 0.2) / rows]
      s.pane(shaded(color, 0.12), l + w * (c + 0.18), l + w * (c + 0.82), h.z + 0.1 + t * (r + 0.12), h.z + 0.1 + t * (r + 0.88), d + 0.03)
    }
  }
}
/** A flat-roofed piece: walls round a ring to a parapet, and the deck behind it. Sides named in `skip` stand against something else. */
function block(k: Kit, ring: XY[], deck: number, top: number, sets: Record<number, Set[]> = {}, skip: number[] = [], cope = k.trim) {
  ring.forEach((a, i) => {
    if (skip.includes(i)) return
    const s = face(k, a, ring[(i + 1) % ring.length], top, sets[i])
    if (top - deck > 0.05) rim(k, s, top, deck, { thick: 0.2, cope })
  })
  level(k.t, k.deck, ring, deck)
}
/** A pane of glass in a curb on a slope, its corners in the way of a clock run backward, `up` over the tiles. */
function skylight(k: Kit, corners: V[], up = 0.12, tone = '#c9d3d4') {
  const at = (i: number, by: number): V => [corners[i][0], corners[i][1], corners[i][2] + by]
  corners.forEach((_, i) => {
    const j = (i + 1) % corners.length
    k.t.quad('#d9d8d2', at(i, -0.1), at(j, -0.1), at(j, up), at(i, up))
  })
  k.t.quad(tone, at(0, up), at(1, up), at(2, up), at(3, up))
}

// ---- city-265144: the long porch on black posts, with a garage wing beside it.
/**
 * The County's roll of December 2026 lists no building on this lot. The aerial of the winter of 2022/23 and the lidar of
 * January 2025 both show the house as in the photograph, so it stands here until a newer picture shows it gone.
 *
 * The photograph seems to show the right end of the front roof hipped. From above it is a plain gable, which the eye
 * sees run together toward the middle of the picture, and it is drawn so.
 */
const longPorch: Draw = (model, id, tint) => {
  const black = tint.trim,
    frame = '#26282a',
    pale = '#d9d4c6'
  const k = begin(model, id, 'House • the long porch on black posts', [-203.06, -1149.31, 169.8], tint, seen('Wikimedia Commons, January 15, 2007', '2007-01-15', 'The porch, its posts and decks, the black doors and windows, the iron balcony, the two garage doors and the tile roofs over them are those of the photograph.'), { board: black, deep: 0.14 })
  const { t } = k
  const grid: Look = { frame, leaves: 2, cols: 2, rows: 5, border: 0.055 }
  const front = face(k, [0.05, 2.5], [11.95, 2.5], 6.66, [
    ...row([2.45, 4.19, 5.7], 0.46, 1.32, 2.2, { frame, leaves: 2, cols: 3, rows: 6, border: 0.08 }, { deep: 0.2 }),
    { m: 9.5, z: 0.27, wide: 1.66, high: 2.32, deep: 0.5 },
    { m: 2.51, z: 4.68, wide: 1, high: 1.57, look: grid, sill: k.wall },
    { m: 6.96, z: 5.23, wide: 0.5, high: 0.91, look: { frame, leaves: 1, cols: 2, rows: 3, border: 0.05 }, sill: k.wall },
    { m: 8.33, z: 4.58, wide: 1, high: 1.55, look: grid, sill: k.wall },
    { m: 9.55, z: 3.78, wide: 0.95, high: 2.12, deep: 0.1 },
    { m: 10.77, z: 4.5, wide: 1, high: 1.56, look: grid, sill: k.wall },
  ])
  planks(front, { m: 9.5, z: 0.27, wide: 1.66, high: 2.32, deep: 0.5 }, '#2d2c2b', 2, 4, 2)
  planks(front, { m: 9.55, z: 3.78, wide: 0.95, high: 2.12, deep: 0.1 }, '#2d2c2b', 1, 3, 2)
  // Black iron boxes for lamps on both sides of the entrance, each on crossed bars.
  for (const m of [8.05, 10.95]) {
    front.block(iron, m - 0.17, m + 0.17, 1.62, 2.48, 0.2)
    front.pane('#d8cfae', m - 0.09, m + 0.09, 1.75, 2.3, 0.205)
    for (const z of [1.72, 2.05, 2.38]) front.pane(iron, m - 0.3, m + 0.3, z, z + 0.035, 0.03)
  }
  // The gables of the front roof, the chimney on the left one, and the walls of the wing behind it.
  face(k, [11.95, 2.5], [11.95, 7.95], [[0, 6.66], [2.85, 8.28], [5.45, 6.84]])
  face(k, [0.05, 7.7], [0.05, 2.5], [[0, 6.95], [2.35, 8.28], [5.2, 6.66]], [...row([1.1, 4.2], 4.7, 0.95, 1.5, grid, { sill: k.wall }), ...row([1.1, 4.2], 1, 0.95, 1.5, grid, { sill: k.wall })])
  face(k, [2.1, 7.7], [0.05, 7.7], 6.95)
  stack(k, [-0.25, 4.8, 0.5, 5.75], foot, 9.35, pale)
  face(k, [2.1, 17.7], [2.1, 7.7], [[0, 6.68], [5.3, 6.68], [5.31, 6.86], [10, 6.86]], [...row([2.5, 7.4], 4.7, 0.95, 1.5, grid, { sill: k.wall }), ...row([7.4], 1, 0.95, 1.5, grid, { sill: k.wall })])
  face(k, [9.8, 14.9], [9.8, 17.7], 7.1, row([1.4], 4.8, 0.95, 1.5, grid, { sill: k.wall }))
  face(k, [9.8, 17.7], [2.1, 17.7], [[0, 7.1], [3.5, 9.08], [7.7, 6.6]], row([1.8, 5.9], 5.1, 0.95, 1.4, grid, { sill: k.wall }))
  // The front slope runs on up to the higher ridge of the wing behind it, whose left slope steps down a hand's height.
  const [lowEdge, crest, peak] = [6.6, 8.4, 9.2]
  slope(k, [[-0.05, 2.2, lowEdge], [12.05, 2.2, lowEdge], [12.05, 5.35, crest], [7.75, 5.35, crest], [6.3, 6.76, peak], [4.85, 5.35, crest], [-0.05, 5.35, crest]])
  slope(k, [[12.05, 8, 6.92], [-0.05, 8, 6.92], [-0.05, 5.35, crest], [12.05, 5.35, crest]])
  slope(k, [[1.7, 12.4, 6.75], [1.7, 7.95, 6.75], [4.85, 5.35, 8.427], [6.3, 6.76, peak], [6.3, 12.4, peak]])
  slope(k, [[1.7, 18.05, 6.57], [1.7, 12.4, 6.57], [6.3, 12.4, 9.02], [6.3, 18.05, 9.02]])
  t.quad(k.wall, [6.3, 12.4, 9.02], [1.7, 12.4, 6.57], [1.7, 12.4, 6.75], [6.3, 12.4, peak])
  slope(k, [[10.05, 7.6, 7.05], [10.05, 18.05, 7.05], [6.3, 18.05, peak], [6.3, 6.76, peak], [7.75, 5.35, 8.369]])
  ridge(k, [-0.05, 5.35, crest], [4.85, 5.35, crest])
  ridge(k, [7.75, 5.35, crest], [12.05, 5.35, crest])
  ridge(k, [4.85, 5.35, crest + 0.02], [6.3, 6.76, peak])
  ridge(k, [7.75, 5.35, crest + 0.02], [6.3, 6.76, peak])
  ridge(k, [6.3, 6.76, peak], [6.3, 18.05, peak])
  eave(k, [-0.05, 2.2, lowEdge], [12.05, 2.2, lowEdge], 0.57, 0.3)
  eave(k, [1.7, 8, 6.92], [-0.05, 8, 6.92], 0.56, 0.3)
  eave(k, [1.7, 12.4, 6.75], [1.7, 8, 6.75], 0.53, 0.4)
  eave(k, [1.7, 18.05, 6.57], [1.7, 12.4, 6.57], 0.53, 0.4)
  eave(k, [10.05, 14.9, 7.05], [10.05, 18.05, 7.05], 0.57, 0.25)
  for (const [a, b] of [[[12.05, 2.2, lowEdge], [12.05, 5.35, crest]], [[12.05, 5.35, crest], [12.05, 8, 6.92]], [[-0.05, 8, 6.92], [-0.05, 5.35, crest]], [[-0.05, 5.35, crest], [-0.05, 2.2, lowEdge]], [[10.05, 18.05, 7.05], [6.3, 18.05, peak]], [[6.3, 18.05, 9.02], [1.7, 18.05, 6.57]]] as [V, V][]) rake(k, a, b)

  // The porch: one straight eave, black posts with bracketed heads under a black beam, and two decks edged with brick.
  apron(k, front, 0.3, 12.05, 2.9, 3.88, 3.25)
  front.block(black, 0.6, 11.8, 3.82, 3.98, 0.05)
  beam(t, black, [0.7, -0.3, 2.64], [11.85, -0.3, 2.64], 0.18, 0.2)
  for (const u of [1, 4.35, 7.75, 11.6]) {
    t.box(black, u, -0.3, 0.25, 0.2, 0.2, 2.3)
    t.box(black, u, -0.3, 2.42, 0.86, 0.17, 0.12)
    t.box(black, u, -0.3, 2.3, 0.52, 0.17, 0.12)
    t.box(black, u, -0.3, 0.27, 0.3, 0.3, 0.2)
  }
  t.slab(k.wall, rect(0.45, -0.62, 7.5, 2.5), foot, 0.35)
  t.slab(brick, rect(0.41, -0.66, 7.54, 2.5), 0.35, 0.42, '#94705f')
  t.slab(k.wall, rect(7.5, -0.62, 12.1, 2.5), foot, 0.2)
  t.slab(brick, rect(7.54, -0.66, 12.14, 2.5), 0.2, 0.27, '#94705f')
  const edge = new Side(t, [8.3, -0.66], [11.1, -0.66])
  steps(t, brick, edge, 0, edge.long, 0.18, 0.34, 2, 0.34)

  // The iron balcony before the black door upstairs, on a flat box that lies on the tiles.
  t.slab(black, rect(8.5, 1.85, 10.72, 2.5), 3.5, 3.78)
  railing(t, [[8.55, 2.48, 3.78], [8.55, 1.9, 3.78], [10.67, 1.9, 3.78], [10.67, 2.48, 3.78]], 0.75)

  // The garage wing: a flat roof behind a low parapet, two black doors under a skirt of tile that turns the corner.
  const gates: Set[] = [{ m: 1.8, z: 0, wide: 2.15, high: 2.38, deep: 0.22 }, { m: 4.95, z: 0, wide: 2.4, high: 2.38, deep: 0.22 }]
  const garage = face(k, [11.95, 8], [18.9, 8], 7.22, [
    ...gates,
    { m: 0.68, z: 5.3, wide: 0.5, high: 0.95, look: { frame, leaves: 1, cols: 2, rows: 3, border: 0.05 }, sill: k.wall },
    { m: 2.6, z: 5, wide: 1.15, high: 0.9, look: { frame, leaves: 2, cols: 2, rows: 3, border: 0.05 }, sill: k.wall },
  ])
  for (const h of gates) {
    planks(garage, h, '#2b2a29', 2, 1, 6)
    for (const m of [-0.55, 0.55]) garage.pane('#b9c0bd', h.m + m - 0.11, h.m + m + 0.11, 1.85, 2.08, -0.18)
  }
  const flank = face(k, [18.9, 8], [18.9, 14.9], 7.22, row([1.8, 5], 4.7, 1, 1.4, grid, { sill: k.wall }))
  const behind = face(k, [18.9, 14.9], [9.8, 14.9], 7.22, [...row([1.8, 4.6, 7.4], 4.7, 1, 1.4, grid, { sill: k.wall }), ...row([1.8, 4.6, 7.4], 1, 1, 1.4, grid, { sill: k.wall })])
  for (const s of [garage, flank, behind]) rim(k, s, 7.22, 7, { cope: pale })
  level(t, k.deck, rect(9.7, 7.9, 18.7, 14.7), 7)
  slope(k, [[11.98, 7.4, 3.3], [19.5, 7.4, 3.3], [18.9, 8, 3.85], [11.98, 8, 3.85]])
  slope(k, [[19.5, 7.4, 3.3], [19.5, 15, 3.3], [18.9, 15, 3.85], [18.9, 8, 3.85]])
  eave(k, [11.98, 7.4, 3.3], [19.5, 7.4, 3.3], 0.9, 0.6)
  eave(k, [19.5, 7.4, 3.3], [19.5, 15, 3.3], 0.9, 0.6)
  ridge(k, [19.5, 7.4, 3.3], [18.9, 8, 3.85], 0.1)
  for (let u = 12.4; u < 19; u += 0.92) beam(t, black, [u, 8, 3.02], [u, 7.52, 3.02], 0.12, 0.14)
  for (let v = 8.6; v < 15; v += 0.92) beam(t, black, [18.9, v, 3.02], [19.38, v, 3.02], 0.12, 0.14)
  // The tiled hood over the upper windows, which rises over the parapet and hangs on timber brackets.
  apron(k, garage, 1.15, 5.85, 6.22, 7.5, 1.38, 'ee', -0.3)
  t.quad(k.wall, [17.8, 8.3, 7], [13.1, 8.3, 7], [13.1, 8.3, 7.48], [17.8, 8.3, 7.48])
  for (const m of [1.15, 5.85]) t.quad(k.wall, garage.at(m, 7.2, -0.3), garage.at(m, 7.2, 0), garage.at(m, 7.2, 0.02), garage.at(m, 7.46, -0.3))
  for (const m of [1.35, 5.65]) bracket(t, black, garage, m, 6.12, 1.2, 0.95)
  beam(t, iron, garage.at(3.4, 2.98, 0), garage.at(3.4, 2.98, 0.32), 0.03)
  lantern(t, 15.35, 7.68, 2.4, 0.44)

  // The low flat pieces behind, as the lidar has them, and the curved beam over the terrace there.
  block(k, [[-0.1, 17.7], [4.9, 17.7], [4.9, 22.2], [6.5, 22.2], [6.5, 26], [0.85, 26]], 4.05, 4.6, { 4: row([1.4, 4.2], 0.9, 1.3, 1.4, grid), 5: row([2, 5.6], 1, 1, 1.4, grid) }, [0, 1], pale)
  block(k, [[4.9, 17.7], [11.1, 17.7], [11.1, 22.2], [4.9, 22.2]], 3.55, 3.85, { 1: row([2.2], 1, 1.2, 1.4, grid), 2: row([1.4, 4], 0.15, 1.6, 2.1, { frame, leaves: 2, cols: 2, rows: 5 }) }, [0, 3], pale)
  level(t, k.deck, rect(0.75, 12.4, 2.1, 17.7), 3.4)
  for (const s of [face(k, [0.75, 17.7], [0.75, 12.4], 3.7), face(k, [0.75, 12.4], [2.1, 12.4], 3.7)]) rim(k, s, 3.7, 3.4, { thick: 0.2, cope: pale })
  const arc = new Bend(t, [8.75, 21], 3.15, 38, 132)
  for (const [m, n] of [0, 1, 2, 3, 4, 5].map((i) => [(arc.long * i) / 6, (arc.long * (i + 1)) / 6])) beam(t, pale, arc.at(m, 2.95), arc.at(n, 2.95), 0.3, 0.26)
  for (const m of [0.1, arc.long / 2, arc.long - 0.1]) t.box(pale, arc.at(m, 0)[0], arc.at(m, 0)[1], foot, 0.26, 0.26, 2.95 - foot)
}

// ---- city-772045: the rounded stair wall and the timbered balcony.
/**
 * Three things are newer than the photograph and are drawn as the aerial and the lidar have them. A pavilion under a hip
 * of its own stands before the stair, joined to the house by a short tiled link. The wing on the right, one story in the
 * picture, has two. And the balcony no longer runs past the left corner of its wall: the lidar finds open ground there,
 * and a floor only under the piece of the roof that reaches out over it.
 */
const stairHouse: Draw = (model, id, tint) => {
  const cream = '#e4dccb',
    brown = tint.trim
  const k = begin(model, id, 'House • the rounded stair wall and the timbered balcony', [-38.58, -838.61, 46.5], tint, seen('Wikimedia Commons, January 15, 2007', '2007-01-15', 'The rounded wall with its pointed windows and door, the outside stair, the balcony, its brackets and what opens on it are those of the photograph. The pavilion, the second floor of the right wing and the length of the balcony are newer and follow the lidar.'), { deep: 0.2 })
  const { t } = k
  const sash: Look = { frame: white, leaves: 1, cols: 3, rows: 4, hung: true, border: 0.06 },
    cased: Partial<Set> = { case: [0.13, cream], sill: cream }
  // The wing with the balcony. Its left wall looks on the terrace.
  face(k, [1.85, -0.3], [1.85, -5.55], 6.5, [...row([1.7, 4.05], 4.3, 0.95, 1.55, sash, cased), { m: 1.5, z: 0.95, wide: 0.6, high: 1.7, look: { ...sash, cols: 2 }, ...cased }])
  const front = face(k, [1.85, -5.55], [8.25, -5.55], 6.6, [
    ...row([0.62, 1.98], 4.42, 0.32, 1.5, { frame: white, leaves: 1, rows: 4, border: 0.045 }),
    { m: 1.3, z: 4.42, wide: 0.82, high: 1.5, look: { ...sash, cols: 2 } },
    { m: 5.1, z: 3.46, wide: 0.74, high: 2.2, look: { frame: white, leaves: 1, cols: 2, rows: 5, border: 0.11, panel: 0.06 }, case: [0.12, cream] },
    ...row([4.02, 4.44, 4.86, 5.28], 1.2, 0.3, 1.5, { frame: white, leaves: 1, rows: 1, border: 0.03 }),
  ])
  for (const h of [{ m: 1.3, z: 4.42, wide: 1.72, high: 1.5 }, { m: 4.65, z: 1.2, wide: 1.6, high: 1.5 }]) {
    casing(front, h, cream, 0.15)
    sill(front, h.m - h.wide / 2 - 0.2, h.m + h.wide / 2 + 0.2, h.z, cream)
  }
  front.block(cream, 3.7, 5.6, 2.85, 2.98, 0.09)
  face(k, [8.25, -5.55], [8.25, 3.7], 6.5, [...row([5.9], 4.3, 0.95, 1.5, sash, cased), ...row([1.2, 5.9], 1, 0.95, 1.5, sash, cased)])

  // The rounded wall follows the underside of its gable, which stands askew to the rest of the house.
  const [ru, rv] = [0.9393, 0.3431],
    left: XY = [-1.85, 2.42],
    right: XY = [left[0] + ru * 7.4, left[1] + rv * 7.4]
  const out = ([u, v]: XY, by: number): XY => [u + rv * by, v - ru * by]
  const over = (u: number, v: number) => {
    const by = (u - left[0]) * rv - (v - left[1]) * ru
    return 8 - 0.38 * Math.abs(by)
  }
  const drum = new Bend(t, [2, 3.2], 3.6, 125, 268)
  const crest = Array.from({ length: 41 }, (_, i): XY => {
    const m = (drum.long * i) / 40,
      [u, v] = drum.at(m, 0)
    return [m, over(u, v) - 0.13]
  })
  const lead: Look = { frame: '#3a4244', leaves: 1, cols: 3, rows: 7, border: 0.035, bar: 0.02 }
  const entry: Hole = { m: drum.to(241), z: 0.45, wide: 1, high: 1.2, rise: 0.85, deep: 0.25 }
  face(k, drum, undefined, crest, [
    { m: drum.to(211), z: 3.5, wide: 0.5, high: 0.92, rise: 0.46, deep: 0.13, look: lead, case: [0.2, cream] },
    { m: drum.to(251), z: 4.15, wide: 0.54, high: 0.95, rise: 0.48, deep: 0.13, look: lead, case: [0.22, cream] },
    { m: drum.to(184), z: 5.95, wide: 0.2, high: 0.5, rise: 0.18, look: { ...lead, cols: 1, rows: 2 }, case: [0.09, cream] },
    { ...entry, look: { frame: '#4b3a2e', leaves: 1, cols: 3, rows: 4, border: 0.1, panel: 0.3 }, case: [0.22, cream] },
  ])
  for (const [a, w, z] of [[211, 0.5, 3.5], [251, 0.54, 4.15], [184, 0.2, 5.95]]) sill(drum, drum.to(a) - w / 2 - 0.24, drum.to(a) + w / 2 + 0.24, z, cream, 0.12, 0.13)
  t.slab('#cfc8b9', [drum.at(entry.m - 0.8, 0), drum.at(entry.m - 0.8, 0, 0.9), drum.at(entry.m + 0.8, 0, 0.9), drum.at(entry.m + 0.8, 0)].map(([u, v]) => [u, v]), foot, 0.42)
  lantern(t, drum.at(drum.to(220), 0, 0.2)[0], drum.at(drum.to(220), 0, 0.2)[1], 2.25, 0.42)
  face(k, [-0.065, 7.85], [-0.065, 6.1], 6.25)
  const low = (p: XY, z: number): V => [p[0], p[1], z]
  roof(k, [low(out(left, 3.95), 6.5), low(out(right, 3.95), 6.5), low(out(right, -4.3), 6.366), low(out(left, -4.3), 6.366)], [...left, 8], [...right, 8], 'e-eg', 0.4)

  // The outside stair climbs round the wall behind a white parapet to a landing with two pointed arches.
  const run: V[] = [[-1.72, 1.2, 0.95], [-2.12, 2.1, 1.5], [-2.48, 3, 2.05], [-2.74, 3.8, 2.5], [-2.95, 4.6, 2.8], [-3.35, 5.35, 2.85], [-3.8, 6, 2.85], [-3.86, 7, 2.85], [-3.75, 7.85, 2.85]]
  const inner = grown(run.map(([u, v]): XY => [u, v]), 0.16, true)
  run.slice(1).forEach((b, i) => {
    const a = run[i],
      [c, d] = [inner[i], inner[i + 1]]
    t.quad(k.wall, [b[0], b[1], foot], [a[0], a[1], foot], a, b)
    t.quad(k.wall, [...c, foot], [...d, foot], [...d, b[2]], [...c, a[2]])
    t.quad(cream, a, b, [...d, b[2]], [...c, a[2]])
  })
  for (let i = 0; i < 12; i++) {
    const [a, b] = [i, i + 1].map((n) => {
      const x = (n / 12) * 4.4,
        j = Math.min(run.length - 2, Math.floor(x))
      const [u, v] = mix(inner[j], inner[j + 1], x - j)
      const angle = (Math.atan2(v - 3.2, u - 2) * 180) / Math.PI + 360
      return { edge: [u, v] as XY, wall: drum.at(drum.to(angle % 360), 0, -0.02) }
    })
    const z = 0.25 + ((i + 1) * 1.85) / 12
    t.quad('#ddd6c8', [...a.edge, z], [a.wall[0], a.wall[1], z], [b.wall[0], b.wall[1], z], [...b.edge, z])
    t.quad('#c5bdae', [...a.edge, foot], [a.wall[0], a.wall[1], foot], [a.wall[0], a.wall[1], z], [...a.edge, z])
  }
  level(t, '#d5cebf', [[-3.75, 7.85], [-3.7, 6.05], [-3.2, 5.3], [-2.85, 4.7], [-1.2, 4.7], [-0.1, 6.1], [-0.1, 7.85]], 2.1)
  const loggia: Hole[] = [0.85, 2.35].map((m) => ({ m, z: 2.12, wide: 0.98, high: 1.45, rise: 0.75, deep: 0.9 }))
  const back = face(k, [-3.75, 7.85], [-0.065, 7.85], 6.4, loggia)
  for (const h of loggia) {
    recess(k, back, h, '#c8c0b1')
    casing(back, h, cream, 0.1, 0.03)
  }
  lantern(t, -3.25, 5.45, 2.98, 0.42)

  // The roof over the balcony wing reaches a meter farther out where the balcony is.
  const fall = (v: number) => 6.35 + 0.446 * (v + 6.4),
    side = (u: number) => 8 - 0.385 * (u - 5.1)
  across(k, [1.3, -6.4, 9.3, 11.2], [side(9.3), 6.35], [-2.7, 11.2, 5.1, 8], 'e-e-')
  slope(k, [[3.95, -7.4, fall(-7.4)], [8.2, -7.4, fall(-7.4)], [8.2, -6.4, 6.35], [3.95, -6.4, 6.35]])
  eave(k, [1.3, -6.4, 6.35], [3.95, -6.4, 6.35], 0.45, 0.85)
  eave(k, [8.2, -6.4, 6.35], [9.3, -6.4, 6.38], 0.45, 0.85)
  eave(k, [3.95, -7.4, fall(-7.4)], [8.2, -7.4, fall(-7.4)], 0.45, 1.85)
  rake(k, [3.95, -6.4, 6.35], [3.95, -7.4, fall(-7.4)])
  rake(k, [8.2, -7.4, fall(-7.4)], [8.2, -6.4, 6.35])
  // A deep white floor. Its rail bellies out along the front only, and its two short ends have fewer bars: seen from its end
  // a row of bent bars runs together into a tangle.
  t.slab(white, rect(4.12, -7.28, 7.98, -5.55), 3.04, 3.46)
  const rail: V[] = [[4.18, -5.6, 3.46], [4.18, -7.22, 3.46], [7.92, -7.22, 3.46], [7.92, -5.6, 3.46]]
  railing(t, rail.slice(1, 3), 0.95, 0.13, 0.17)
  for (const i of [0, 2]) railing(t, rail.slice(i, i + 2), 0.95, 0.27)
  // Black posts hold the rail at its corners and in its middle, and white ones the roof over it.
  for (const [u, v] of [rail[1], rail[2], [6.05, -7.22], rail[0], rail[3]]) t.box(iron, u, v, 3.46, 0.05, 0.05, 1)
  for (const u of [4.24, 7.86]) t.box(white, u, -7.1, 3.46, 0.13, 0.13, 2.36)
  // Big triangles of dark timber carry the floor, as in the photograph: one at the corner, and three along the wall.
  for (const m of [2.45, 3.62, 4.78, 5.95]) bracket(t, brown, front, m, 3.04, 1.7, 1.45, 0.24)
  stack(k, [7.7, -2.45, 8.6, -1], 5.5, 8.65, '#8d6656')
  t.rod('#8d8f8c', [4.3, -1.2, 7.4], [4.3, -1.2, 7.95], 0.1, 0.1, 7)

  // The block behind: one ridge higher than the rest, whose front end is a small gable over the roofs before it.
  const west = (u: number) => 9.1 - 0.409 * (2.25 - u),
    north = (v: number) => 6.38 + 0.412 * (20.7 - v)
  slope(k, [[9.3, 11.2, side(9.3)], [9.3, 20.7, side(9.3)], [2.25, 14.1, 9.1], [2.25, 10.95, 9.1], [5.1, 10.95, 8], [5.1, 11.2, 8]])
  slope(k, [[-4.3, 12.8, west(-4.3)], [-4.3, 7.3, west(-4.3)], [-0.44, 11.2, 8], [-0.44, 10.95, 8], [2.25, 10.95, 9.1], [2.25, 14.1, 9.1], [-0.3, 16.73, west(-0.3)]])
  slope(k, [[-4.3, 7.3, 6.42], [5.1, 7.3, 6.42], [5.1, 11.2, 8], [-0.44, 11.2, 8]])
  slope(k, [[9.3, 20.7, 6.38], [-5.25, 20.7, 6.38], [-1.3, 16.73, north(16.73)], [-0.3, 16.73, north(16.73)], [2.25, 14.1, 9.1]])
  slope(k, [[-5.25, 12.8, 6.4], [-4.3, 12.8, 6.4], [-0.3, 16.73, north(16.73)], [-1.3, 16.73, north(16.73)]])
  slope(k, [[-5.25, 20.7, 6.38], [-5.25, 12.8, 6.4], [-1.3, 16.73, north(16.73)]])
  // The front end of the higher ridge: stucco under tile that reaches out over it, with three clay pipes for air, as such
  // small gables have them. The lidar measures the step; what fills it is estimated.
  t.quad(k.wall, [-0.5, 11.35, 7.9], [5.16, 11.35, 7.9], [2.25, 11.35, 9.06])
  for (const [u, z] of [[2.05, 8.42], [2.45, 8.42], [2.25, 8.68]]) for (const [r, color, v] of [[0.13, '#8d5f49', 11.33], [0.085, night, 11.32]] as [number, string, number][]) for (let i = 0; i < 8; i++) t.quad(color, [u, v, z], ...([i, i + 1].map((n): V => [u + r * Math.cos((n * Math.PI) / 4), v, z + r * Math.sin((n * Math.PI) / 4)]) as [V, V]))
  const beak = 10.95
  t.quad(k.board, [-0.2, beak, 7.9], [2.25, beak, 8.9], [2.25, beak, 9.08], [-0.44, beak, 7.99])
  t.quad(k.board, [2.25, beak, 8.9], [4.86, beak, 7.88], [5.08, beak, 7.99], [2.25, beak, 9.08])
  t.quad(shaded(k.board, -0.2), [-0.4, beak, 7.94], [-0.4, 11.35, 7.94], [2.25, 11.35, 9.03], [2.25, beak, 9.03])
  t.quad(shaded(k.board, -0.2), [2.25, beak, 9.03], [2.25, 11.35, 9.03], [5.05, 11.35, 7.94], [5.05, beak, 7.94])
  for (const [a, b] of [[[-0.44, 10.97, 8], [2.25, 10.97, 9.1]], [[2.25, 10.97, 9.1], [5.1, 10.97, 8]], [[2.25, 10.95, 9.1], [2.25, 14.1, 9.1]], [[9.3, 20.7, 6.38], [2.25, 14.1, 9.1]], [[-4.3, 7.3, 6.42], [-0.44, 11.2, 8]], [[2.25, 14.1, 9.1], [-0.3, 16.73, 8.03]], [[-1.3, 16.73, 8.02], [-0.3, 16.73, 8.02]], [[-5.25, 20.7, 6.38], [-1.3, 16.73, 8.02]], [[-5.25, 12.8, 6.4], [-1.3, 16.73, 8.02]]] as [V, V][]) ridge(k, a, b)
  eave(k, [-4.3, 12.8, 6.42], [-4.3, 7.3, 6.42], 0.41)
  eave(k, [-4.3, 7.3, 6.42], [-0.9, 7.3, 6.42], 0.4)
  eave(k, [9.3, 11.2, side(9.3)], [9.3, 20.7, side(9.3)], 0.385)
  eave(k, [9.3, 20.7, 6.38], [-5.25, 20.7, 6.38], 0.41)
  eave(k, [-5.25, 20.7, 6.38], [-5.25, 12.8, 6.4], 0.41)
  eave(k, [-5.25, 12.8, 6.4], [-4.3, 12.8, 6.4], 0.41)
  face(k, [8.8, 7.5], [8.8, 20.15], 6.4, [...row([2.2, 5], 4.2, 0.95, 1.5, sash, cased), ...row([9.2], 4.4, 0.95, 1.4, sash, cased), ...row([2.2, 4.6], 0.15, 1.5, 2.2, { frame: white, leaves: 2, cols: 2, rows: 5 }, { case: [0.13, cream] })])
  face(k, [8.8, 20.15], [-4.75, 20.15], 6.4, [...row([2, 5.4, 8.6, 11.8], 4.2, 0.95, 1.5, sash, cased), ...row([2, 5.4, 8.6, 11.8], 1, 0.95, 1.5, sash, cased)])
  face(k, [-4.75, 20.15], [-4.75, 13.35], 6.4, [...row([1.8, 5], 4.2, 0.95, 1.5, sash, cased), ...row([1.8, 5], 1, 0.95, 1.5, sash, cased)])
  face(k, [-4.75, 13.35], [-3.75, 13.35], 6.5)
  face(k, [-3.75, 13.35], [-3.75, 7.85], 6.5, [...row([1.4, 3.9], 4.2, 0.95, 1.5, sash, cased), ...row([1.4], 1, 0.95, 1.5, sash, cased)])

  // The link and the wing on the right, which stands over a garage for three cars, as the County's record counts them.
  along(k, [6.5, 3, 11.1, 8], [6.35, 6.35], [6.5, 9.2, 5.5, 7.3], 'eee-')
  face(k, [8.25, 3.65], [10.35, 3.65], 6.3, row([1.05], 1, 0.8, 1.4, sash, cased))
  face(k, [10.6, 7.4], [8.8, 7.4], 6.3)
  face(k, [10.6, 5.85], [10.6, 7.4], 6.3)
  along(k, [9.85, -3.85, 20.35, 6.45], [6.35, 6.35], [14.2, 16.1, 1.2, 8])
  const doors = [1.75, 4.65, 7.55].map((m): Hole => ({ m, z: 0, wide: 2.5, high: 2.25, deep: 0.2 }))
  const wing = face(k, [10.35, -3.05], [19.6, -3.05], 6.5, [...doors, ...row([1.75, 4.65, 7.55], 4.2, 1.05, 1.5, sash, cased)])
  for (const h of doors) {
    planks(wing, h, '#e6e1d6', 1, 4, 4, cream)
    casing(wing, h, cream, 0.12)
  }
  face(k, [19.6, -3.05], [19.6, 5.85], 6.5, [...row([2.2, 6.2], 4.2, 0.95, 1.5, sash, cased), ...row([6.2], 1, 0.95, 1.5, sash, cased)])
  face(k, [19.6, 5.85], [10.35, 5.85], 6.5, [...row([2, 4.8], 4.2, 0.95, 1.5, sash, cased), ...row([2, 4.8], 0.15, 1.5, 2.2, { frame: white, leaves: 2, cols: 2, rows: 5 }, { case: [0.13, cream] })])
  face(k, [10.35, 3.65], [10.35, -3.05], 6.5, row([2.6], 4.2, 0.95, 1.5, sash, cased))
  // The low room at the back by the pool.
  along(k, [9.2, 13.4, 13.2, 20.7], [2.85, 2.85], [9, 13.2, 17.05, 3.85], 'ege-')
  face(k, [8.8, 13.9], [12.7, 13.9], 2.85, row([2], 0.15, 1.7, 2.05, { frame: white, leaves: 2, cols: 2, rows: 5 }, { case: [0.1, cream] }))
  face(k, [12.7, 13.9], [12.7, 20.2], [[0, 2.85], [3.15, 3.7], [6.3, 2.85]], row([1.6, 4.7], 0.15, 1.5, 2.05, { frame: white, leaves: 2, cols: 2, rows: 5 }, { case: [0.1, cream] }))
  face(k, [12.7, 20.2], [8.8, 20.2], 2.85)

  // The pavilion before the stair and its link, newer than the photograph. What opens in their walls is not known.
  along(k, [-8.9, -8.6, -0.4, 0.45], [3.72, 3.72], [-4.8, -4.3, -4.08, 5.02])
  const lodge = rect(-8.25, -7.95, -1, -0.2)
  const openings: Set[][] = [row([1.9, 5.35], 0.95, 1.5, 1.5, { ...sash, leaves: 2, cols: 2 }, cased), row([1.6, 6], 0.95, 0.95, 1.5, sash, cased), row([2, 5.2], 0.95, 0.95, 1.5, sash, cased), row([2.2, 5.5], 0.95, 0.95, 1.5, sash, cased)]
  lodge.forEach((a, i) => face(k, a, lodge[(i + 1) % 4], 3.85, openings[i]))
  along(k, [-0.7, -5.45, 1.9, -2.65], [3.02, 3.02], [-0.7, 1.9, -4.05, 3.6], 'e-e-', 0.35)
  const gate: Hole = { m: 1.42, z: 0.3, wide: 1.5, high: 1.5, rise: 0.75, deep: 0.25 }
  for (const [a, b] of [[[-1, -5.1], [1.85, -5.1]], [[1.85, -3], [-1, -3]]] as [XY, XY][]) casing(face(k, a, b, 3.1, [gate]), gate, cream, 0.12)
}

// ---- city-116179: the cast stone entrance under a plain gabled roof.
const stoneDoor: Draw = (model, id, tint) => {
  const stone = '#ddd6c4',
    leaf = '#6b2e28',
    frame = '#e9e6da'
  const k = begin(model, id, 'House • the cast stone entrance', [-371.67, -408.9, 96.4], tint, seen('Wikimedia Commons, October 7, 2007', '2007-10-07', 'The entrance of cast stone, the French door on its iron balcony, the arched hood, the windows and the lantern are those of the photograph. A tree hides the top of the entrance, which is estimated.'), { board: stone, deep: 0.1 })
  const { t } = k
  t.part.finish![stone] = 'stone'
  const pair: Look = { frame, leaves: 2, cols: 2, rows: 4, border: 0.06 },
    narrow: Look = { ...pair, leaves: 1 },
    plain: Partial<Set> = { sill: k.wall }
  // The main front: a door and a balcony over the left window, the hooded window, and the stone entrance. `at` turns a place on the front into meters along its wall.
  const at = (u: number) => u - 6
  const door: Hole = { m: at(15.33), z: 0.54, wide: 1.3, high: 2.12, deep: 0.32 }
  const front = face(k, [6, 0], [17.6, 0], 6.42, [
    { m: at(8.22), z: 3.72, wide: 1.16, high: 2.26, deep: 0.16, look: { frame, leaves: 2, cols: 2, rows: 5, panel: 0.28, border: 0.075 } },
    { m: at(8.16), z: 1.3, wide: 1.36, high: 1.68, look: pair, ...plain },
    { m: at(11.07), z: 1.3, wide: 1.42, high: 1.68, look: pair, ...plain },
    door,
  ])
  planks(front, door, leaf, 2, 1, 1)
  for (const m of [-0.31, 0.31]) front.pane(panes.dark, door.m + m - 0.21, door.m + m + 0.21, 0.78, 2.52, -0.27)

  // The French door upstairs in its frame of stone, with a carved panel over it, and the balcony on iron brackets.
  const french: Hole = { m: at(8.22), z: 3.72, wide: 1.16, high: 2.26 }
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) front.block(shaded(stone, i % 2 ? 0 : -0.03), ...(s < 0 ? [french.m - 0.58 - (i % 2 ? 0.3 : 0.24), french.m - 0.58] : [french.m + 0.58, french.m + 0.58 + (i % 2 ? 0.3 : 0.24)]) as [number, number], 3.72 + i * 0.2825, 3.99 + i * 0.2825, 0.04)
  front.block(stone, french.m - 0.88, french.m + 0.88, 6, 6.3, 0.05)
  for (let i = 0; i < 7; i++) front.pane(shaded(stone, -0.13), french.m - 0.78 + i * 0.225, french.m - 0.6 + i * 0.225, 6.06 + (i % 2) * 0.03, 6.22 + (i % 2) * 0.03, 0.055)
  t.slab(iron, [front.at(1.35, 0), front.at(3.1, 0), front.at(3.1, 0, 0.5), front.at(1.35, 0, 0.5)].map(([u, v]) => [u, v]).reverse(), 3.62, 3.7)
  railing(t, [front.at(1.38, 3.7), front.at(1.38, 3.7, 0.47), front.at(3.07, 3.7, 0.47), front.at(3.07, 3.7)], 0.82, 0.145)
  for (const m of [1.5, 2.22, 2.95]) beam(t, iron, front.at(m, 3.05, 0.03), front.at(m, 3.62, 0.4), 0.05)

  // The hood over the second window: a round of pale stone under a molding with ears.
  const hood: Hole = { m: at(11.07), z: 3.02, wide: 1.56, high: 0.02, rise: 0.6 }
  sheet(front, hood, stone, 0.03)
  casing(front, hood, shaded(stone, -0.05), 0.1, 0.1)
  for (const s of [-1, 1]) front.block(shaded(stone, -0.05), hood.m + s * 0.98 - 0.16, hood.m + s * 0.98 + 0.16, 2.99, 3.08, 0.1)
  for (const [m, z] of [[-0.4, 3.12], [0, 3.2], [0.4, 3.12]]) front.pane(shaded(stone, -0.12), hood.m + m - 0.13, hood.m + m + 0.13, z, z + 0.2, 0.04)

  // The entrance: long and short blocks up both sides, a fan of blocks round a carved half round, a square head with
  // molded edges on corbels, and a narrower piece on top of it that ends in scrolls.
  const m = door.m,
    joint = shaded(stone, -0.24)
  for (const [a, b, z] of [[m - 1.42, m - 0.65, foot], [m + 0.65, m + 1.42, foot], [m - 0.65, m + 0.65, 2.66]]) front.pane(joint, a, b, z, 4.44, 0.05)
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) {
    const far = i % 2 ? 1.36 : 1.44,
      [a, b] = s < 0 ? [m - far, m - 0.67] : [m + 0.67, m + far]
    front.block(shaded(stone, i % 3 === 1 ? 0.02 : 0), a, b, 0.15 + i * 0.325, 0.15 + i * 0.325 + 0.305, 0.08)
  }
  const [cu, cz] = [m, 2.78]
  const ray = (a: number, r: number, proud: number) => front.at(cu + r * Math.cos((a * Math.PI) / 180), cz + r * Math.sin((a * Math.PI) / 180), proud)
  for (let i = 0; i < 11; i++) {
    const [a, b] = [180 - (i * 180) / 11 - 0.9, 180 - ((i + 1) * 180) / 11 + 0.9],
      tone = shaded(stone, [0, 0.03, -0.03][i % 3])
    t.quad(tone, ray(a, 0.72, 0.09), ray(b, 0.72, 0.09), ray(b, 1.32, 0.09), ray(a, 1.32, 0.09))
  }
  // The corners the fan leaves under the square head.
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const [a, b] = [i, i + 1].map((n) => 90 - s * (n * 18))
    const top = (deg: number): V => front.at(Math.max(m - 1.32, Math.min(m + 1.32, cu + (1.62 / Math.tan((deg * Math.PI) / 180) || 0))), Math.min(4.4, cz + 1.32 * Math.abs(Math.tan((deg * Math.PI) / 180))), 0.075)
    t.quad(shaded(stone, 0.01), ray(a, 1.35, 0.075), ray(b, 1.35, 0.075), top(b), top(a))
  }
  const half: Hole = { m, z: cz, wide: 1.34, high: 0.02, rise: 0.67 }
  sheet(front, half, shaded(stone, -0.05), 0.07)
  for (const [x, z, w] of [[-0.42, 0.12, 0.2], [0.42, 0.12, 0.2], [-0.2, 0.32, 0.2], [0.2, 0.32, 0.2], [0, 0.1, 0.2], [0, 0.46, 0.16]]) front.pane(shaded(stone, 0.12), m + x - w / 2, m + x + w / 2, cz + z - w / 2.6, cz + z + w / 2.6, 0.085)
  front.block(stone, m - 0.72, m + 0.72, 2.66, 2.78, 0.1)
  for (const s of [-1, 1]) {
    front.block(stone, m + s * 1.38 - 0.05, m + s * 1.38 + 0.05, 2.95, 4.44, 0.14)
    lathe(t, stone, [front.at(m + s * 1.38, 0, 0.1)[0], front.at(m + s * 1.38, 0, 0.1)[1]], 2.6, [[0.02, 0], [0.07, 0.12], [0.13, 0.28], [0.13, 0.35]], 6)
    front.block(stone, m + s * 1.1 - 0.34, m + s * 1.1 + 0.34, 4.4, 4.52, 0.17)
  }
  front.block(stone, m - 0.76, m + 0.76, 4.4, 5.12, 0.08)
  for (const x of [-0.26, 0.26]) front.pane(joint, m + x - 0.012, m + x + 0.012, 4.5, 5.1, 0.085)
  for (const s of [-1, 1]) {
    front.block(stone, m + s * 0.76 - 0.05, m + s * 0.76 + 0.05, 4.52, 5.12, 0.15)
    // A scroll: a round with a sunk eye, standing on the shoulder.
    for (const [r, z, proud, tone] of [[0.27, 5.38, 0.14, stone], [0.16, 5.38, 0.15, joint], [0.08, 5.38, 0.16, stone]] as [number, number, number, string][]) for (let i = 0; i < 10; i++) {
      const on = (n: number, out = proud) => front.at(m + s * 0.5 + r * Math.cos((n * Math.PI) / 5), z + r * Math.sin((n * Math.PI) / 5), out)
      t.quad(tone, front.at(m + s * 0.5, z, proud), on(i), on(i + 1))
      if (r > 0.2) t.quad(shaded(stone, -0.1), on(i, 0), on(i + 1, 0), on(i + 1), on(i))
    }
  }
  sheet(front, { m, z: 5.1, wide: 0.72, high: 0.12, rise: 0.36 }, stone, 0.1)
  casing(front, { m, z: 5.1, wide: 0.72, high: 0.12, rise: 0.36 }, stone, 0.08, 0.15)
  steps(t, '#b9b1a1', front, m - 1.35, m + 1.35, 0.5, 0.5, 3, 0.34)
  beam(t, iron, front.at(at(17.2), 3.2, 0), front.at(at(17.2), 3.2, 0.3), 0.04)
  lantern(t, 17.2, -0.28, 2.42, 0.62)
  for (const u of [6.45, 17.42]) front.block(k.wall, at(u) - 0.05, at(u) + 0.05, 0, 6.3, 0.1)

  // The main roof: two gabled pieces under one front slope, the left with its ridge a little lower and nearer the street.
  const fall = 0.4345
  along(k, [10, -0.35, 17.72, 10.9], [6.42, 6.5], [10, 17.72, 5.3, 6.42 + fall * 5.65], 'egeg', 0.35)
  along(k, [5.72, -0.35, 10, 10.9], [6.42, 5.85], [5.72, 10, 4.45, 6.42 + fall * 4.8], 'e-eg', 0.35)
  const gable = (v: number) => (v < 5.3 ? 6.42 + fall * (v + 0.35) : 8.875 - 0.424 * (v - 5.3))
  face(k, [10.06, 10.55], [10.06, 4.4], [[0, gable(10.55) - 0.08], [5.25, 8.79], [6.15, gable(4.4) - 0.08]], [], 5.6)
  face(k, [6, 10.55], [6, 0], [[0, 5.88], [6.1, 8.4], [10.55, 6.5]], [...row([2, 4.6], 4.1, 1, 1.5, pair, plain), ...row([1.8], 1.2, 1, 1.5, pair, plain)])
  stack(k, [5.62, 2.2, 6.42, 3.35], foot, 9.1, k.wall)
  const right = new Side(t, [17.6, 0], [17.6, 10.55])
  wall(k.wall, right, foot, [[0, 6.5], [5.3, 8.79], [10.55, gable(10.55) - 0.08]])

  // The wing on the right stands back, and its eave a little higher; before it a low square room with a parapet.
  slope(k, [[17.72, 3.05, 6.55], [20.6, 3.05, 6.55], [20.6, 6.72, 8.27], [17.72, 6.72, 8.27]])
  slope(k, [[20.6, 10.9, 6.5], [17.72, 10.9, 6.5], [17.72, 6.72, 8.27], [20.6, 6.72, 8.27]])
  ridge(k, [17.72, 6.72, 8.27], [20.6, 6.72, 8.27])
  eave(k, [17.72, 3.05, 6.55], [20.6, 3.05, 6.55], 0.47, 0.3)
  eave(k, [20.6, 10.9, 6.5], [17.72, 10.9, 6.5], 0.42, 0.35)
  rake(k, [20.6, 3.05, 6.55], [20.6, 6.72, 8.27])
  rake(k, [20.6, 6.72, 8.27], [20.6, 10.9, 6.5])
  const wing = face(k, [17.6, 3.3], [22.6, 3.3], [[0, 6.56], [2.75, 6.56], [2.751, 4.2], [5, 4.2]], [
    { m: 1.1, z: 1.35, wide: 0.98, high: 1.62, look: pair },
    { m: 3.95, z: 1.35, wide: 0.86, high: 1.25, look: pair, ...plain },
  ])
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) wing.block(stone, ...(s < 0 ? [0.61 - (i % 2 ? 0.3 : 0.2), 0.61] : [1.59, 1.59 + (i % 2 ? 0.3 : 0.2)]) as [number, number], 1.35 + i * 0.33, 1.66 + i * 0.33, 0.04)
  sill(wing, 0.3, 1.9, 1.35, stone, 0.18, 0.12)
  rim(k, new Side(t, [20.35, 3.3], [22.6, 3.3]), 4.2, 3.9, { cope: k.wall })
  const lowRight = face(k, [22.6, 3.3], [22.6, 6.2], 4.2, row([1.45], 1.35, 0.86, 1.25, pair, plain))
  rim(k, lowRight, 4.2, 3.9, { cope: k.wall })
  rim(k, face(k, [22.6, 6.2], [20.35, 6.2], 4.2, [], 3.2), 4.2, 3.9, { cope: k.wall })
  level(t, k.deck, rect(20.35, 3.4, 22.5, 6.1), 3.9)
  condenser(t, rect(20.9, 4.1, 21.75, 4.95), 3.95, 4.85)
  face(k, [20.35, 3.3], [20.35, 10.55], [[0, 6.56], [3.42, 8.17], [7.25, 6.56]], [...row([5.6], 4.2, 1, 1.5, pair, plain), ...row([5.9], 1.2, 1, 1.5, pair, plain)])
  // A lean-to over the side door behind that room.
  slope(k, [[22.65, 8.05, 2.9], [20.35, 8.05, 2.9], [20.35, 6.2, 3.6], [22.65, 6.2, 3.6]])
  eave(k, [22.65, 8.05, 2.9], [20.35, 8.05, 2.9], 0.38, 0.4)
  for (const u of [22.4]) t.box(k.wall, u, 7.7, foot, 0.25, 0.25, 2.9 - foot)

  // The low wing on the left.
  along(k, [-0.35, -0.2, 6, 7.25], [3.22, 3.32], [-0.35, 6, 2.6, 4.45], 'e-eg', 0.35)
  face(k, [0, 0.15], [6, 0.15], 3.24, [
    { m: 1.2, z: 1.2, wide: 0.95, high: 1.4, look: pair, ...plain },
    { m: 3.28, z: 1.2, wide: 0.78, high: 1.4, look: pair, ...plain },
    { m: 4.77, z: 1.45, wide: 0.42, high: 1.15, look: narrow, ...plain },
  ])
  face(k, [6, 6.9], [0, 6.9], 3.3, row([1.6, 4.3], 1.1, 1.2, 1.5, pair, plain))
  face(k, [0, 6.9], [0, 0.15], [[0, 3.3], [4.3, 4.36], [6.75, 3.24]], row([2, 4.6], 1.2, 0.95, 1.4, pair, plain))

  // The back, over the garden and the bay: the upper floor, and a low tiled room before it.
  face(k, [20.35, 10.55], [6, 10.55], [[0, 6.56], [10.29, 6.56], [10.3, 5.9], [14.35, 5.9]], [...row([1.6, 4.6, 7.6], 4.1, 1.15, 1.6, pair, plain), ...row([12.3], 4, 1, 1.4, pair, plain), ...row([1.8, 4.9], 0.2, 1.7, 2.2, { frame, leaves: 2, cols: 2, rows: 5 })])
  slope(k, [[13.4, 14.3, 2.68], [5.75, 14.3, 2.68], [5.75, 10.55, 3.6], [13.4, 10.55, 3.6]])
  eave(k, [13.4, 14.3, 2.68], [5.75, 14.3, 2.68], 0.25, 0.4)
  rake(k, [5.75, 10.55, 3.6], [5.75, 14.3, 2.68])
  rake(k, [13.4, 14.3, 2.68], [13.4, 10.55, 3.6])
  face(k, [13.1, 10.55], [13.1, 13.9], [[0, 3.5], [3.35, 2.7]], row([1.7], 0.2, 1.5, 2, { frame, leaves: 2, cols: 2, rows: 5 }))
  face(k, [13.1, 13.9], [6, 13.9], 2.7, row([1.3, 3.55, 5.8], 0.2, 1.7, 2.1, { frame, leaves: 2, cols: 2, rows: 5 }))
  face(k, [6, 13.9], [6, 10.55], [[0, 2.7], [3.35, 3.5]])
}

// ---- city-203264: the garage with rooms over it behind the stone entrance.
/**
 * The County lists one house of 1927 on the lot, with a garage for two cars that is as large as this building. The lidar
 * and the aerial have its roof: a gable of the same tile across it, and a flat strip behind. No picture shows its walls.
 * They are drawn as the house's are, with doors for two cars toward the drive and windows as such rooms have them.
 */
const carriage: Draw = (model, id, tint) => {
  const frame = '#e9e6da',
    oak = '#6b4a36'
  const from: Provenance = { source: 'USGS 3DEP lidar of January 2025 and the County’s aerial photograph of 2022/23', date: '2025-01', confidence: 'estimated', basis: 'The two slopes, the flat strip behind them and their heights are measured, and the garage for two cars is in the County’s roll. No picture shows the walls: their doors and windows are the usual ones of a garage of 1927 with rooms over it.' }
  const k = begin(model, id, 'Garage • rooms over two cars', [-371.67, -408.9, 96.4], tint, from, { board: '#ddd6c4', deep: 0.1 })
  const pair: Look = { frame, leaves: 2, cols: 2, rows: 4, border: 0.06 },
    plain: Partial<Set> = { sill: k.wall }
  const above = (at: number[]) => row(at, 3.35, 1, 1.35, pair, plain)
  const doors = [1.42, 3.98].map((m): Hole => ({ m, z: 0.05, wide: 2.2, high: 2.15, deep: 0.2 }))
  const front = face(k, [20.25, 14.3], [25.65, 14.3], 5.3, [...doors, ...above([1.42, 3.98])])
  for (const h of doors) planks(front, h, oak, 2, 3, 2, shaded(oak, -0.2))
  const entry: Hole = { m: 1.1, z: 0.12, wide: 0.92, high: 2.05, deep: 0.16 }
  // The end toward the garden, and the one toward the next lot: a gable each, and the low strip behind it.
  const gable = [[14.3, 5.28], [16.65, 6.42], [19.6, 5.04], [21.3, 5.04]] as XY[]
  const garden = face(k, [20.25, 21.3], [20.25, 14.3], gable.map(([v, z]): XY => [21.3 - v, z]).reverse(), [entry, ...above([1.9, 4.9]), ...row([3.4], 1.1, 1, 1.2, pair, plain)])
  planks(garden, entry, oak, 1, 2, 2, frame)
  face(k, [25.65, 14.3], [25.65, 21.3], gable.map(([v, z]): XY => [v - 14.3, z]), above([2, 5]))
  face(k, [25.65, 21.3], [20.25, 21.3], 5.04, [...above([1.4, 4]), ...row([2.7], 1.1, 1.2, 1.2, pair, plain)])
  along(k, [20, 13.95, 25.9, 19.65], [5.22, 5.1], [20, 25.9, 16.65, 6.5], 'eg-g', 0.35)
  k.t.slab(k.board, rect(20.05, 19.5, 25.85, 21.5), 4.9, 5.06, k.deck)
}

// ---- city-138538: the painted frieze between two pilasters.
const frieze: Draw = (model, id, tint) => {
  const k = begin(model, id, 'House • the painted frieze', [-41.21, -884.53, 209.8], tint, seen('Wikimedia Commons, January 15, 2007', '2007-01-15', 'The frieze, the pilasters, the windows, the door in its frame and the glazed doors of the wings are those of the photograph.'), { board: '#6d4c41', deep: 0.12 })
  const { t } = k
  const sash: Look = { frame: white, leaves: 1, cols: 4, rows: 4, hung: true, border: 0.055, bar: 0.026 },
    trio: Look = { frame: white, leaves: 3, cols: 1, rows: 2, hung: true, border: 0.05 },
    glazed: Look = { frame: white, leaves: 3, cols: 2, rows: 5, border: 0.06, bar: 0.026 }
  const door: Hole = { m: 6.55, z: 0.27, wide: 1.12, high: 2.18, deep: 0.45 }
  const front = face(k, [0, 2.95], [13.2, 2.95], 6.5, [
    ...row([2.6, 6.55, 10.5], 3.55, 1.2, 1.6, sash, { sill: white, case: [0.07, white] }),
    ...row([2.6, 10.5], 0.5, 1.16, 1.75, sash, { deep: 0.2 }),
    door,
  ])
  // Both lower windows sit in a broad flat frame of white, higher over the glass than beside it.
  for (const m of [2.6, 10.5]) {
    for (const [l, r, z0, z1] of [[m - 0.86, m - 0.58, 0.34, 2.68], [m + 0.58, m + 0.86, 0.34, 2.68], [m - 0.58, m + 0.58, 2.25, 2.68], [m - 0.58, m + 0.58, 0.34, 0.5]]) front.block(white, l, r, z0, z1, 0.05)
    sill(front, m - 0.92, m + 0.92, 0.36, white, 0.1, 0.09)
  }
  // The door lies deep in a molded frame of three steps under a flat cornice.
  planks(front, door, '#3b2a21', 2, 3, 1)
  casing(front, door, white, 0.22, 0.1)
  casing(front, { ...door, wide: door.wide + 0.44, high: door.high + 0.22 }, shaded(white, -0.05), 0.12, 0.05)
  casing(front, { ...door, wide: door.wide + 0.68, high: door.high + 0.34 }, white, 0.24, 0.14)
  front.block(white, door.m - 1.2, door.m + 1.2, 2.98, 3.1, 0.26)
  front.pane(shaded(white, -0.1), door.m - 0.8, door.m + 0.8, 2.82, 2.94, 0.145)
  steps(t, brick, front, door.m - 1.15, door.m + 1.15, 0.27, 0.45, 2, 0.35)
  // The frieze: figures, ovals and scrolls in dull gold on dark brown, right under the eave from corner to corner.
  const [ground, gold, dim] = ['#3d322a', '#80694a', '#5f4e3b']
  front.pane(ground, 0, 13.2, 5.6, 6.5, 0.025)
  for (let i = 0; i < 22; i++) {
    const m = 0.3 + i * 0.6
    if (i % 4 === 0) {
      const ring = (r: number, i: number) => front.at(m + r * 0.62 * Math.cos((i * Math.PI) / 4), 5.99 + r * Math.sin((i * Math.PI) / 4), 0.034)
      for (let j = 0; j < 8; j++) t.quad(gold, ring(0.2, j), ring(0.2, j + 1), ring(0.28, j + 1), ring(0.28, j))
    } else if (i % 4 === 2) {
      t.quad(gold, front.at(m - 0.12, 5.72, 0.034), front.at(m + 0.12, 5.72, 0.034), front.at(m + 0.05, 6.08, 0.034), front.at(m - 0.05, 6.08, 0.034))
      front.pane(gold, m - 0.055, m + 0.055, 6.1, 6.22, 0.034)
      for (const s of [-1, 1]) t.quad(dim, front.at(m + s * 0.05, 6.02, 0.034), front.at(m + s * 0.23, 6.18, 0.034), front.at(m + s * 0.23, 6.12, 0.034), front.at(m + s * 0.05, 5.94, 0.034))
    } else for (const s of [-1, 1]) {
      t.quad(dim, front.at(m - 0.24, 5.98 + s * 0.1, 0.034), front.at(m - 0.08, 5.98 + s * 0.2, 0.034), front.at(m + 0.02, 5.98 + s * 0.1, 0.034), front.at(m - 0.1, 5.98 + s * 0.05, 0.034))
      t.quad(gold, front.at(m, 5.98 - s * 0.1, 0.034), front.at(m + 0.14, 5.98 - s * 0.2, 0.034), front.at(m + 0.25, 5.98 - s * 0.08, 0.034), front.at(m + 0.12, 5.98 - s * 0.04, 0.034))
    }
  }
  front.block(white, 0, 13.2, 5.5, 5.6, 0.1)
  // The pilasters are whiter than the wall, with fine flutes, and widen in steps to a base that shows over the low wall
  // of the terrace.
  const lime = '#fbfaf7'
  for (const m of [0.4, 12.8]) {
    front.block(lime, m - 0.4, m + 0.4, foot, 5.5, 0.14)
    for (let i = 0; i < 7; i++) front.pane(shaded(lime, -0.2), m - 0.315 + i * 0.1, m - 0.285 + i * 0.1, 1.2, 5.24, 0.146)
    for (const [half, z0, z1, out] of [[0.54, foot, 0.8, 0.27], [0.5, 0.8, 0.95, 0.23], [0.45, 0.95, 1.08, 0.19], [0.45, 5.34, 5.5, 0.21]]) front.block(lime, m - half, m + half, z0, z1, out)
  }
  // The low white wall round the terrace, 0.75 m high in the lidar: plain, as the aerial has it, and open at the way in.
  // Its two short arms lie in the shade of the house, where a pure white turns blue, so the wall is a warmer one.
  for (const s of [-1, 1]) {
    const at = (u: number) => (s < 0 ? u : 13.44 - u)
    const line: XY[] = [[0.55, 2.68], [0.55, 0], [5.25, 0], [5.25, 0.32], [0.87, 0.32], [0.87, 2.68]].map(([u, v]): XY => [at(u), v])
    t.slab('#f2e8d6', s < 0 ? line : line.reverse(), foot, 0.75)
  }
  const side = face(k, [13.2, 2.95], [13.2, 11.1], 6.5),
    west = face(k, [0, 11.1], [0, 2.95], 6.5)
  for (const s of [side, west]) s.pane(ground, 0, s.long, 5.86, 6.5, 0.02)
  face(k, [13.2, 11.1], [0, 11.1], 6.5, [...row([2, 4.8, 8.4, 11.2], 3.55, 1.1, 1.55, sash, { sill: white }), ...row([2, 11.2], 0.55, 1.1, 1.7, sash, { sill: white }), ...row([5.2, 8], 0.2, 1.7, 2.2, glazed)])
  along(k, [-0.4, 2.3, 13.6, 11.62], [6.55, 6.55], [4.2, 8.8, 6.95, 8.47], 'eeee', 0.62)
  stack(k, [-0.02, 6.65, 0.72, 7.55], 5, 8.75, '#2c2a29')
  t.slab('#2c2a29', rect(0, 6.67, 0.7, 7.53), 8.85, 9.2)
  stack(k, [12.15, 6.35, 13.15, 7.55], 5, 8.5, white)
  // Skylights: a long one behind the ridge and one on each hipped end.
  const over = (v: number) => 8.47 - 0.411 * (v - 6.95)
  skylight(k, [[5.1, 7.25, over(7.25)], [7.5, 7.25, over(7.25)], [7.5, 7.75, over(7.75)], [5.1, 7.75, over(7.75)]])
  for (const [u0, u1] of [[1.95, 2.35], [10.4, 10.75]]) {
    const z = (u: number) => (u < 6 ? 6.55 + 0.417 * (u + 0.4) : 6.55 + 0.4 * (13.6 - u))
    skylight(k, [[u0, 6.3, z(u0)], [u1, 6.3, z(u1)], [u1, 7.35, z(u1)], [u0, 7.35, z(u0)]])
  }

  // The wings: two full stories, their eaves a meter under the main one, tile all round a flat top.
  const w: Kit = { ...k, board: white, deep: 0.16 }
  const doorsBelow: Partial<Set> = { case: [0.14, white] }
  const leftWing = face(k, [-2.9, 3.4], [0, 3.4], 5.2, [{ m: 1.45, z: 3.5, wide: 1.95, high: 1.25, look: trio, sill: white, case: [0.06, white] }, { m: 1.45, z: 0.25, wide: 1.95, high: 2.15, look: glazed, ...doorsBelow }])
  const rightWing = face(k, [13.2, 3.4], [15.75, 3.4], 5.2, [{ m: 1.25, z: 3.5, wide: 1.95, high: 1.25, look: trio, sill: white, case: [0.06, white] }, { m: 1.25, z: 0.25, wide: 1.95, high: 2.15, look: glazed, ...doorsBelow }])
  const outer = [face(k, [-2.9, 10.2], [-2.9, 3.4], 5.2, [...row([1.7, 5], 3.5, 1.6, 1.25, { ...trio, leaves: 2 }, { sill: white }), ...row([1.7, 5], 0.55, 1.5, 1.7, { ...sash, leaves: 2, cols: 2 }, { sill: white })]), face(k, [15.75, 3.4], [15.75, 11.1], 5.2, [...row([1.9, 5.7], 3.5, 1.6, 1.25, { ...trio, leaves: 2 }, { sill: white }), ...row([1.9, 5.7], 0.55, 1.5, 1.7, { ...sash, leaves: 2, cols: 2 }, { sill: white })])]
  face(k, [0, 10.2], [-2.9, 10.2], 5.2, row([1.45], 3.5, 1.6, 1.25, { ...trio, leaves: 2 }, { sill: white }))
  face(k, [15.75, 11.1], [13.2, 11.1], 5.2, row([1.25], 3.5, 1.6, 1.25, { ...trio, leaves: 2 }, { sill: white }))
  for (const s of [leftWing, rightWing, ...outer]) s.block(white, 0, s.long, 3.2, 3.3, 0.05)
  for (const [u, flatEdge, inside, v0, v1, f0, f1] of [[-3.15, -2, 0, 3.05, 10.5, 4.12, 9.35], [16.05, 14.9, 13.2, 3.05, 11.45, 4.12, 10.35]]) {
    const [lo, hi, s] = [5.24, 5.83, Math.sign(inside - u)]
    const turn = (...p: V[]) => (s > 0 ? p : p.reverse())
    slope(w, turn([u, v0, lo], [inside, v0, lo], [inside, f0, hi], [flatEdge, f0, hi]))
    slope(w, turn([u, v1, lo], [u, v0, lo], [flatEdge, f0, hi], [flatEdge, f1, hi]))
    slope(w, turn([inside, v1, lo], [u, v1, lo], [flatEdge, f1, hi], [inside, f1, hi]))
    level(t, k.deck, s > 0 ? rect(flatEdge, f0, inside, f1) : rect(inside, f0, flatEdge, f1), hi - 0.02)
    const edges: [V, V][] = [[[u, v0, lo], [inside, v0, lo]], [[u, v1, lo], [u, v0, lo]], [[inside, v1, lo], [u, v1, lo]]]
    for (const [a, b] of edges) s > 0 ? eave(w, a, b, 0.53, 0.32) : eave(w, b, a, 0.53, 0.32)
    for (const [a, b] of [[[u, v0, lo], [flatEdge, f0, hi]], [[u, v1, lo], [flatEdge, f1, hi]], [[flatEdge, f0, hi], [flatEdge, f1, hi]], [[flatEdge, f0, hi], [inside, f0, hi]], [[flatEdge, f1, hi], [inside, f1, hi]]] as [V, V][]) ridge(w, a, b, 0.1)
  }
  // A low roof of gray sheet along the left side, over the way to the back. The aerial shows it and the lidar has it from 2.3 to
  // 3.3 m; the beam and the posts that carry it, its white edge and its seams are the ordinary make of such a roof, estimated.
  const patio = (u: number, v: number, by = 0): V => [u, v, 2.5 + ((u + 5.5) * 0.9) / 2.6 + by]
  t.quad('#9aa197', patio(-5.5, 9.6), patio(-5.5, 3.5), patio(-2.9, 3.5), patio(-2.9, 9.6))
  t.quad(shaded(white, -0.2), patio(-5.5, 3.5, -0.2), patio(-5.5, 9.6, -0.2), patio(-2.9, 9.6, -0.2), patio(-2.9, 3.5, -0.2))
  for (let v = 4.11; v < 9.5; v += 0.61) t.quad('#c3c8bf', patio(-5.5, v + 0.03, 0.012), patio(-5.5, v - 0.03, 0.012), patio(-2.9, v - 0.03, 0.012), patio(-2.9, v + 0.03, 0.012))
  for (const [p, q] of [[[-5.52, 9.62], [-5.52, 3.48]], [[-5.52, 3.48], [-2.9, 3.48]], [[-2.9, 9.62], [-5.52, 9.62]]] as [XY, XY][]) beam(t, white, patio(...p, -0.1), patio(...q, -0.1), 0.09, 0.24)
  for (const v of [3.65, 6.55, 9.45]) t.box(white, -5.3, v, foot, 0.16, 0.16, 2.4 - foot)
}

// ---- city-237496: the round tower and the round porch ringed with rock.
const rocks = ['#8f8676', '#80776a', '#9c9382', '#756d60', '#877c69']
/** One rough stone on a wall: an uneven outline of seven corners, its face broken into planes around a high point. */
function rock(s: Side, m: number, z: number, [across, up]: XY, proud: number, salt: number, lean = 0) {
  const tone = rocks[Math.floor(chance(salt, 3, 1) * rocks.length)]
  const at = (j: number, k: number, out: number) => {
    const by = k * (0.8 + 0.4 * chance(salt, j % 7, 5)),
      turn = (j * Math.PI * 2) / 7 + 0.5 * chance(salt, j % 7, 6)
    const [x, y] = [by * across * Math.cos(turn), by * up * Math.sin(turn)]
    return s.at(m + x * Math.cos(lean) - y * Math.sin(lean), z + x * Math.sin(lean) + y * Math.cos(lean), out)
  }
  const top = s.at(m + across * 0.3 * (chance(salt, 1, 7) - 0.5), z + up * 0.3 * (chance(salt, 2, 7) - 0.3), proud)
  for (let j = 0; j < 7; j++) {
    s.t.quad(shaded(tone, -0.07 - 0.05 * (j % 3)), at(j, 1.1, -0.03), at(j + 1, 1.1, -0.03), at(j + 1, 0.84, proud * 0.72), at(j, 0.84, proud * 0.72))
    s.t.quad(shaded(tone, 0.05 * chance(salt, j, 8) - 0.02), at(j, 0.84, proud * 0.72), at(j + 1, 0.84, proud * 0.72), top)
  }
}
/** Rough boulders laid side by side along a line on a wall, each lying across the line. */
function boulders(s: Side, path: XY[], size: number, salt: number) {
  let left = 0,
    n = 0
  path.slice(1).forEach((b, i) => {
    const a = path[i],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      lean = Math.atan2(b[1] - a[1], b[0] - a[0])
    for (; left < l; n++) {
      const [m, z] = mix(a, b, left / l),
        half = size * (0.38 + 0.24 * chance(n, salt, 1))
      rock(s, m, z, [half, size * (0.5 + 0.2 * chance(n, salt, 2))], 0.18 + 0.16 * chance(n, salt, 4), n * 31 + salt, lean + 0.5 * (chance(n, salt, 9) - 0.5))
      left += half * 1.75
    }
    left -= l
  })
}
/** Rounded brackets of white wood along a wall under its eave. */
function corbels(k: Kit, s: Side, places: number[], z: number, out: number, color = white) {
  const shape: XY[] = [[0, -0.5], [out * 0.45, -0.46], [out * 0.8, -0.32], [out, -0.12], [out, 0]]
  for (const m of places) {
    for (let i = 0; i + 1 < shape.length; i++) k.t.quad(shaded(color, -0.05 * (3 - i)), s.at(m - 0.09, z + shape[i][1], shape[i][0]), s.at(m + 0.09, z + shape[i][1], shape[i][0]), s.at(m + 0.09, z + shape[i + 1][1], shape[i + 1][0]), s.at(m - 0.09, z + shape[i + 1][1], shape[i + 1][0]))
    for (const x of [-0.09, 0.09]) for (let i = 0; i + 1 < shape.length; i++) k.t.quad(shaded(color, -0.12), s.at(m + x, z, 0), s.at(m + x, z + shape[i][1], shape[i][0]), s.at(m + x, z + shape[i + 1][1], shape[i + 1][0]))
  }
}
/**
 * The photograph shows red barrel tile. The aerial of 2022/23 shows flat tile of a dark gray-brown on every slope, so the
 * roofs are drawn in that; the white boards and the rounded brackets under the eaves are drawn as they were.
 */
const roundTower: Draw = (model, id, tint) => {
  const stone = '#cfc5ae',
    relief = '#b9ae95',
    slab = '#7c5247',
    // The tops of all its parapets are painted white in the aerial.
    chalk = '#eceae2'
  const k = begin(model, id, 'House • the round tower and the rock porch', [-282.15, -396.37, 94.6], tint, seen('Wikimedia Commons, October 7, 2007', '2007-10-07', 'The tower with its band of relief, the pointed windows and door, the porch with its rock arches and slotted parapet, the chimney and the brackets are those of the photograph. The covering of the roofs is newer and follows the aerial.'), { cover: 'flat-tile', board: white, deep: 0.2 })
  const { t } = k
  t.part.finish![slab] = 'brick'
  const sash: Look = { frame: white, leaves: 1, cols: 3, rows: 2, hung: true, border: 0.07 },
    sills: Partial<Set> = { sill: k.wall }

  // ---- The tower. Its door looks to the front and left, where the walk comes from; so did the camera.
  const [cu, cv, r] = [12.9, 2.7, 3.6],
    top = 8
  const ends: [XY, XY][] = [[[cu - r, 8.45], [cu - r, cv]], [[cu + r, cv], [cu + r, 8.45]]]
  const drum = new Bend(t, [cu, cv], r, 180, 360),
    pointed: Look = { frame: white, leaves: 2, cols: 2, rows: 4, border: 0.055, bar: 0.028 }
  const door: Hole = { m: drum.to(225), z: 0.72, wide: 1.12, high: 1.35, rise: 0.92, deep: 0.3 }
  face(k, drum, undefined, top, [
    ...row([195, 225, 255].map(drum.to), 4.55, 0.8, 1, pointed, { rise: 0.66, deep: 0.2, sill: stone }),
    ...row([201, 249].map(drum.to), 1.5, 0.52, 1.05, { ...sash, cols: 2, rows: 4 }, { sill: stone }),
    door,
  ])
  const flanks = ends.map(([a, b]) => face(k, a, b, top))
  for (const s of [drum, ...flanks]) {
    rim(k, s, top, 6.9, { cope: chalk, thick: 0.32, high: 0.05 })
    // The band: rows of small carved squares over a dark string course.
    const n = Math.round(s.long / 0.34),
      wide = s.long / n
    s.t.part.finish![stone] = 'stone'
    for (let i = 0; i < Math.ceil(s.long / 0.42); i++) {
      const [a, b] = [i, i + 1].map((j) => (s.long * j) / Math.ceil(s.long / 0.42))
      s.pane(relief, a, b, 6.74, 7.93, 0.03)
      s.block('#4c4a45', a, b, 6.6, 6.74, 0.1)
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
      const [m, z] = [wide * (i + 0.5), 6.79 + j * 0.285]
      s.pane(shaded(stone, [0, -0.05, 0.03][(i + j * 2) % 3]), m - wide / 2 + 0.02, m + wide / 2 - 0.02, z, z + 0.26, 0.06)
      s.t.quad(relief, s.at(m, z + 0.03, 0.068), s.at(m + 0.09, z + 0.13, 0.068), s.at(m, z + 0.23, 0.068), s.at(m - 0.09, z + 0.13, 0.068))
    }
  }
  // Over the door the band is broken by one large carved block, a hand higher than the rest.
  const block_ = drum.to(226)
  for (const [a, b] of [[-0.66, -0.22], [-0.22, 0.22], [0.22, 0.66]]) drum.block(shaded(stone, -0.03), block_ + a, block_ + b, 6.74, 8.16, 0.15)
  // Weathered figures in low relief: three bodies side by side, each a head, a trunk and a skirt.
  const body = shaded(stone, -0.09)
  for (const [x, z, h] of [[-0.4, 6.9, 0.95], [0.02, 6.86, 1.08], [0.42, 6.92, 0.88]]) {
    const at = (dx: number, y: number) => drum.at(block_ + x + dx, z + y * h, 0.17)
    t.quad(body, at(-0.17, 0), at(0.17, 0), at(0.09, 0.45), at(-0.09, 0.45))
    t.quad(shaded(body, 0.03), at(-0.09, 0.45), at(0.09, 0.45), at(0.14, 0.76), at(-0.14, 0.76))
    t.quad(body, at(-0.07, 0.79), at(0.07, 0.79), at(0.06, 0.98), at(-0.06, 0.98))
  }
  level(t, k.deck, [...ends[0], ...Array.from({ length: 23 }, (_, i): XY => {
    const [u, v] = drum.at((drum.long * (i + 1)) / 24, 0, -0.1)
    return [u, v]
  }), ...ends[1]], 6.9)
  // The door: white, with a black strap that bends round it and four small pointed lights, in a ring of boulders.
  const leaf = within(door, 0.02)
  sheet(drum, leaf, '#eceae3', -0.28)
  casing(drum, { ...within(door, 0.16), deep: 0 }, iron, 0.075, -0.262, true)
  for (const x of [-0.13, 0.13]) for (const [z, h, rise] of [[1.4, 0.36, 0], [1.82, 0.3, 0.2]]) sheet(drum, { m: door.m + x, z, wide: 0.2, high: h, ...(rise ? { rise } : {}) }, panes.dark, -0.255)
  boulders(drum, grown(line(door), -0.24, true), 0.46, 7)
  for (const a of [201, 249]) rock(drum, drum.to(a), 2.72, [0.56, 0.15], 0.24, a)
  steps(t, slab, drum, door.m - 0.95, door.m + 0.95, 0.7, 0.5, 4, 0.32, 0.1)
  const lamp = drum.at(drum.to(209), 0, 0.12)
  t.box('#8a5a2c', lamp[0], lamp[1], 2.35, 0.16, 0.16, 0.6)

  // ---- The round porch: arches ringed with rock, and a terrace over it behind a parapet with small arched slots.
  const porch = new Bend(t, [2.4, 2.9], 3, 180, 360),
    [deck, rail] = [3.72, 4.42]
  const arch = (m: number): Hole => ({ m, z: 0.34, wide: 1.75, high: 1.25, rise: 1.3, deep: 0.35 })
  const slot = (m: number): Hole => ({ m, z: 3.86, wide: 0.2, high: 0.24, rise: 0.1, deep: 0.2 })
  const flank = new Side(t, [-0.6, 9.35], [-0.6, 2.9])
  const round = [226, 277, 326].map((a) => arch(porch.to(a))),
    straight = [2, 5].map(arch)
  const slots = Array.from({ length: 9 }, (_, i) => slot(porch.to(192 + i * 19))),
    more = [0.8, 2, 3.2, 4.4, 5.6].map(slot)
  face(k, porch, undefined, rail, [...round, ...slots])
  face(k, flank, undefined, rail, [...straight, ...more])
  face(k, [2.3, 9.35], [-0.6, 9.35], rail, [{ ...arch(1.5), wide: 1.5 }])
  for (const [s, arches, cut] of [[porch, round, slots], [flank, straight, more]] as [Side, Hole[], Hole[]][]) {
    rim(k, s, rail, deck, { cope: chalk, thick: 0.2, high: 0.06, proud: 0.03 })
    for (const h of cut) {
      sheet(s, h, shaded(k.wall, -0.42), -0.19)
      t.quad('#9c9484', s.at(h.m - 0.02, 3.78), s.at(h.m + 0.16, 3.62), s.at(h.m + 0.16, 3.56, 0.12), s.at(h.m - 0.02, 3.72, 0.12))
      t.quad('#8a8272', s.at(h.m - 0.02, 3.66), s.at(h.m + 0.16, 3.5), s.at(h.m + 0.16, 3.56, 0.12), s.at(h.m - 0.02, 3.72, 0.12))
    }
    for (const h of arches) {
      boulders(s, grown(line({ ...h, z: 0.1, high: h.high + h.z - 0.1 }), -0.2, true), 0.52, Math.round(h.m * 10))
      steps(t, slab, s, h.m - 1.15, h.m + 1.15, 0.34, 0.12, 2, 0.34)
    }
  }
  const floor = [...Array.from({ length: 21 }, (_, i): XY => {
    const [u, v] = porch.at((porch.long * i) / 20, 0, -0.05)
    return [u, v]
  }), [5.35, 2.9], [5.35, 3], [2.3, 3], [2.3, 9.3], [-0.55, 9.3]] as XY[]
  level(t, slab, floor, 0.34)
  level(t, k.deck, floor, deck)

  // ---- The left wing behind the porch, its chimney, and the row of brackets under its white eave.
  const glazed: Look = { frame: white, leaves: 1, cols: 2, rows: 3, border: 0.1, panel: 0.1 }
  const left = face(k, [2.3, 2.6], [9.3, 2.6], 6.62, [
    { m: 1.15, z: 3.75, wide: 1.1, high: 2.15, case: [0.09, '#c9c3b2'] },
    { m: 1.1, z: 0.34, wide: 1.1, high: 2.2, look: glazed },
  ])
  const end = face(k, [2.3, 9.4], [2.3, 2.6], 6.62, [{ m: 4.4, z: 4.35, wide: 0.95, high: 1.6, look: sash, ...sills }, { m: 1.6, z: 4.35, wide: 0.95, high: 1.6, look: sash, ...sills }, { m: 4.4, z: 0.34, wide: 1.1, high: 2.2, look: glazed }, { m: 1.6, z: 1.1, wide: 0.95, high: 1.6, look: sash, ...sills }])
  // The door on the terrace: white leaves, each with a tall pointed light of green glass.
  sheet(left, { m: 1.15, z: 3.75, wide: 1.1, high: 2.15 }, white, -0.18)
  for (const m of [0.89, 1.41]) sheet(left, { m, z: 4.35, wide: 0.3, high: 0.95, rise: 0.4 }, '#456b51', -0.165)
  corbels(k, left, [0.18, 0.95, 1.72, 2.49, 3.26, 4, 6.35], 6.36, 0.42)
  corbels(k, end, [6.55, 5.7, 4.85, 4, 3.15, 2.3, 1.45], 6.36, 0.42)
  along(k, [1.8, 2.05, 9.3, 9.9], [6.62, 6.62], [5.85, 9.3, 5.98, 8.12], 'e-ee', 0.52)
  // The stack grows out of the face of the wall and up through the eave: plain, tall, a row of small teeth under its cap.
  const shaft = rect(6.45, 2.36, 8.15, 3.62)
  hoop(t, k.wall, shaft, foot, shaft, 10.3)
  hoop(t, shaded(k.wall, -0.08), grown(shaft, 0.05), 9.86, grown(shaft, 0.05), 9.94)
  hoop(t, k.wall, grown(shaft, 0.07), 10.3, grown(shaft, 0.07), 10.42)
  shaft.forEach((a, i) => {
    const s = new Side(t, a, shaft[(i + 1) % 4])
    for (let m = 0.08; m < s.long; m += 0.2) s.block(shaded(k.wall, -0.03), m, m + 0.1, 10.12, 10.3, 0.07)
  })
  t.slab(white, grown(shaft, 0.12), 10.42, 10.56)
  t.slab('#d9d8d2', grown(shaft, -0.2), 10.56, 10.72)

  // ---- The wing that comes forward on the right. The tower takes the back of its left slope.
  const fore = [6.58, 8.05]
  slope(k, [[20.2, -7, fore[0]], [16.2, -3.2, fore[1]], [12.2, -7, fore[0]]].reverse() as V[])
  const lift = (u: number) => fore[0] + ((u - 12.2) * (fore[1] - fore[0])) / 4
  slope(k, [[12.2, -7, fore[0]], [16.2, -3.2, fore[1]], [16.2, 1.24, fore[1]], ...([[15.7, 0.42], [15, -0.24], [14.2, -0.66], [13.3, -0.88]] as XY[]).map(([u, v]): V => [u, v, lift(u)]), [12.2, -0.84, fore[0]]])
  slope(k, [[20.2, -7, fore[0]], [20.2, 6, fore[0]], [16.2, 6, fore[1]], [16.2, -3.2, fore[1]]])
  for (const [a, b] of [[[12.2, -7, fore[0]], [16.2, -3.2, fore[1]]], [[20.2, -7, fore[0]], [16.2, -3.2, fore[1]]], [[16.2, -3.2, fore[1]], [16.2, 1.3, fore[1]]]] as [V, V][]) ridge(k, a, b)
  eave(k, [12.2, -7, fore[0]], [20.2, -7, fore[0]], 0.38, 0.6)
  eave(k, [20.2, -7, fore[0]], [20.2, 2, fore[0]], 0.37, 0.6)
  eave(k, [12.2, -0.84, fore[0]], [12.2, -7, fore[0]], 0.37, 0.65)
  const inner = face(k, [12.85, -0.7], [12.85, -6.4], 6.6, [...row([1.3, 4], 4.1, 0.95, 1.55, sash, { sill: stone, case: [0.07, '#c9c3b2'] }), { m: 1.15, z: 1, wide: 0.85, high: 0.9, rise: 0.4, look: { ...sash, cols: 2 } }, { m: 3.95, z: 0.9, wide: 0.9, high: 1.05, rise: 0.45, look: { ...sash, cols: 2 } }])
  boulders(inner, grown(line({ m: 3.95, z: 0.8, wide: 0.9, high: 1.15, rise: 0.45 }), -0.14, true), 0.38, 41)
  const nose = face(k, [12.85, -6.4], [19.6, -6.4], 6.6, [...row([1.75, 5], 4.1, 1.5, 1.55, { ...sash, leaves: 2, cols: 2 }, { sill: stone, case: [0.07, '#c9c3b2'] }), ...row([1.75, 5], 0.95, 1.5, 1.6, { ...sash, leaves: 2, cols: 2 }, { sill: stone })])
  for (const m of [1.75, 5]) rock(nose, m, 2.74, [1.12, 0.2], 0.28, Math.round(m * 9))
  const outside = face(k, [19.6, -6.4], [19.6, 2.5], 6.6, [...row([1.6, 4.2], 4.1, 0.95, 1.55, sash, sills), ...row([1.6, 4.2], 1, 0.95, 1.55, sash, sills)])
  corbels(k, inner, [5.5, 4.7, 3.1, 2.2, 0.5], 6.32, 0.5)
  corbels(k, nose, [0.2, 0.75, 2.75, 3.4, 4.05, 6, 6.55], 6.32, 0.45)
  corbels(k, outside, [0.2, 0.8, 2.4, 3.1], 6.32, 0.45)
  // A plain bay with a flat roof stands in the angle on the right side.
  block(k, rect(19.4, -0.95, 21.4, 2.6), 6.75, 6.95, { 0: row([1], 4.2, 0.8, 1.3, { ...sash, cols: 2 }, sills), 1: row([1.75], 4.2, 0.95, 1.4, sash, sills) }, [3], chalk)
  skylight(k, [[16.95, -1.7, lift(15.45) + 0.02], [17.35, -1.7, lift(15.05) + 0.02], [17.35, -0.5, lift(15.05) + 0.02], [16.95, -0.5, lift(15.45) + 0.02]], 0.1)

  // ---- The wing to the right of the tower, the third floor over it, and the flat roofs behind.
  along(k, [16.5, 2, 24.4, 9.6], [6.6, 6.6], [16.5, 20.5, 5.8, 8.1], 'eee-')
  face(k, [19.6, 2.5], [23.9, 2.5], 6.6, [...row([3], 4.1, 0.95, 1.55, sash, sills), ...row([3], 1, 0.95, 1.55, sash, sills)])
  face(k, [23.9, 2.5], [23.9, 9.1], 6.6, [...row([1.8, 4.8], 4.1, 0.95, 1.55, sash, sills), ...row([1.8, 4.8], 1, 0.95, 1.55, sash, sills)])
  face(k, [23.9, 9.1], [21.6, 9.1], 6.6)
  const third = rect(13.2, 8.3, 21.6, 15.2)
  const upper = (at: number[]) => row(at, 7.75, 0.95, 1.4, sash, sills)
  const lower = (at: number[]) => [...row(at, 4.1, 0.95, 1.55, sash, sills), ...row(at, 1, 0.95, 1.55, sash, sills)]
  // No picture shows the wall over the deck of the tower. A door leads out on such a deck, with windows beside it: estimated.
  const out: Set = { m: 2.1, z: 6.94, wide: 1, high: 2.08, look: { ...glazed, panel: 0.3 } }
  const views: Set[][] = [[out, ...upper([4.4, 6.8])], [...upper([1.8, 5]), ...lower([3.4])], [...upper([1.6, 4.2, 6.8]), ...lower([1.6, 4.2, 6.8])], [...upper([1.8, 5])]]
  third.forEach((a, i) => corbels(k, face(k, a, third[(i + 1) % 4], 9.82, views[i]), i % 2 ? [0.3, 1.9, 3.5, 5, 6.6] : [0.3, 1.9, 3.5, 5, 6.6, 8.1], 9.55, 0.4))
  along(k, [12.7, 7.8, 22.1, 15.7], [9.8, 9.8], [16.75, 18, 11.8, 11.2], 'eeee', 0.5)
  block(k, rect(7.6, 8.45, 13.2, 12.2), 6.8, 7.12, { 2: row([3.8], 4.6, 1, 1.5, sash, sills), 3: row([1.9], 4.1, 0.95, 1.55, sash, sills) }, [0, 1], chalk)
  t.quad(k.wall, [9.1, 8.45, 6.78], [13.2, 8.45, 6.78], [13.2, 8.45, 6.9], [9.1, 8.45, 6.9])
  block(k, rect(7.6, 12.2, 13.2, 15.1), 3.82, 4.5, { 2: row([1.6, 4], 0.9, 1, 1.6, sash, sills), 3: row([1.5], 0.9, 1, 1.6, sash, sills) }, [0, 1], chalk)
  block(k, rect(6.3, 9.95, 7.6, 15), 2.5, 2.62, { 3: row([2.5], 0.1, 0.95, 2.05, { ...glazed, panel: 0.4 }) }, [1])
  block(k, rect(21.6, 13, 23.6, 15.5), 2.4, 2.52, { 1: row([1.2], 0.1, 0.95, 2.05, { ...glazed, panel: 0.4 }) }, [3])
  face(k, [9.3, 9.4], [2.3, 9.4], 6.62, [...row([2.4, 5.4], 4.1, 0.95, 1.55, sash, sills), ...row([5.4], 1, 0.95, 1.55, sash, sills)])
}

// ---- city-279071: the Mission front.
const mission: Draw = (model, id, tint) => {
  const clay = '#a9644a'
  const k = begin(model, id, 'House • the Mission front', [85.04, -421.22, 251.9], tint, seen('Wikimedia Commons, January 15, 2007', '2007-01-15', 'The parapet with its curved middle and its urns, the arched entrance between two columns, the windows in their white frames and the steps are those of the photograph.'), { board: '#26302c', deep: 0.11 })
  const { t } = k
  const [deck, rail] = [4.75, 5.12]
  // The front, its line as the lidar and the photograph have it: level at both sides, a step and a broad curve over the
  // entrance, a raised corner on the right and a small one on the left.
  const swell = Array.from({ length: 13 }, (_, i): XY => {
    const x = -1 + i / 6
    return [6.7 + x * 1.95, 5.5 + 0.52 * (1 - x * x) ** 0.8]
  })
  const crest: XY[] = [[0, 5.42], [0.4, 5.42], [0.5, 5.3], [0.72, 5.2], [0.82, rail], [4.22, rail], [4.32, 5.2], [4.4, 5.36], [4.56, 5.42], [4.66, 5.5], ...swell.slice(1, -1), [8.74, 5.5], [8.84, 5.42], [9, 5.36], [9.08, 5.2], [9.18, rail], [12.12, rail], [12.22, 5.22], [12.42, 5.32], [12.55, 5.36], [12.62, 5.52], [13.5, 5.52]]
  const mid = 6.7
  const porch: Hole = { m: mid, z: 0.58, wide: 2.72, high: 2.52, deep: 1.35 },
    lunette: Hole = { m: mid, z: 3.1, wide: 1.86, high: 0, rise: 0.93, deep: 1.35 }
  const bays: Hole[] = [2.3, 10.35].map((m) => ({ m, z: 0.95, wide: 2.5, high: 2.35, rise: 0.38, deep: 0.1 }))
  const front = new Side(t, [-1.1, 0], [12.4, 0])
  wall(k.wall, front, foot, crest, [porch, lunette, ...bays])
  rim(k, front, crest, deck, { cope: white, thick: 0.28, high: 0.09, proud: 0.05 })
  /** Three sashes under one low arch of white, the middle one wider, with short iron bars before their lower halves. */
  const triple = (s: Side, h: Hole) => {
    sheet(s, h, white, -0.1)
    casing(s, h, white, 0.13, 0.05)
    sill(s, h.m - h.wide / 2 - 0.2, h.m + h.wide / 2 + 0.2, h.z, white, 0.13, 0.12)
    for (const [x, w, cols] of [[-0.82, 0.52, 2], [0, 0.88, 3], [0.82, 0.52, 2]]) {
      const [z, high] = [h.z + 0.2, h.high - 0.36]
      glaze(s, { m: h.m + x, z, wide: w + 0.08, high, deep: 0.085 }, { frame: shaded(white, -0.06), leaves: 1, cols: 1, rows: 2, hung: true, border: 0.045 })
      for (let i = 1; i < cols; i++) s.pane(white, h.m + x - w / 2 + (w * i) / cols - 0.014, h.m + x - w / 2 + (w * i) / cols + 0.014, z + high / 2, z + high - 0.04, -0.045)
      for (let i = 1; i < 3; i++) s.pane(white, h.m + x - w / 2, h.m + x + w / 2, z + high / 2 + (high * i) / 6 - 0.014, z + high / 2 + (high * i) / 6 + 0.014, -0.047)
      for (let i = 0; i <= cols * 2; i++) s.pane(iron, h.m + x - w / 2 + (w * i) / (cols * 2) - 0.009, h.m + x - w / 2 + (w * i) / (cols * 2) + 0.009, z, z + 0.62, 0.04)
      s.pane(iron, h.m + x - w / 2, h.m + x + w / 2, z + 0.5, z + 0.53, 0.042)
    }
    // A small raised plaque in the head.
    s.pane(shaded(white, -0.1), h.m - 0.34, h.m + 0.34, h.z + h.high + 0.05, h.z + h.high + 0.24, -0.08)
    s.pane(shaded(white, -0.02), h.m - 0.16, h.m + 0.16, h.z + h.high + 0.07, h.z + h.high + 0.3, -0.07)
  }
  bays.forEach((h) => triple(front, h))
  // The entrance: two white columns carry the wall over a porch let into the house, under a fan of iron in the half round.
  const behind = recess(k, front, porch, clay)
  behind.pane(shaded(k.wall, -0.12), 0, behind.long, 3.1, 4.05, 0)
  const inside = behind.long / 2
  behind.pane(white, inside - 1.12, inside + 1.12, 0.58, 2.95, 0.03)
  behind.pane('#241f1b', inside - 0.48, inside + 0.48, 0.62, 2.68, 0.045)
  behind.pane('#3a2c24', inside - 0.36, inside + 0.36, 0.75, 2.55, 0.05)
  for (const s of [-1, 1]) {
    behind.pane(panes.dark, inside + s * 0.8 - 0.17, inside + s * 0.8 + 0.17, 1.35, 2.65, 0.045)
    for (const z of [1.67, 2, 2.32]) behind.pane(white, inside + s * 0.8 - 0.17, inside + s * 0.8 + 0.17, z - 0.018, z + 0.018, 0.055)
    const [u, v] = front.at(mid + s * 1.14, 0, -0.2)
    t.box(white, u, v, 0.58, 0.4, 0.4, 0.12)
    lathe(t, white, [u, v], 0.7, [[0.19, 0], [0.19, 0.06], [0.155, 0.12], [0.15, 0.9], [0.13, 1.95], [0.15, 1.99], [0.13, 2.02], [0.2, 2.2], [0.24, 2.28]], 12)
    t.box(white, u, v, 2.96, 0.5, 0.42, 0.14)
  }
  const fan = (a: number, d: number, out = -0.1) => front.at(mid + d * Math.cos((a * Math.PI) / 180), 3.12 + d * Math.sin((a * Math.PI) / 180), out)
  for (let i = 0; i <= 16; i++) {
    const a = (i * 180) / 16,
      w = 1
    t.quad(iron, fan(a - w * 4, 0.16), fan(a + w * 4, 0.16), fan(a + w * 0.7, 0.92), fan(a - w * 0.7, 0.92))
    if (i < 16) for (const d of [0.14, 0.5, 0.89]) t.quad(iron, fan(a, d), fan(a + 11.25, d), fan(a + 11.25, d + 0.028), fan(a, d + 0.028))
  }
  front.pane(iron, mid - 0.93, mid + 0.93, 3.09, 3.13, -0.1)
  const [lu, lv] = front.at(mid + 0.15, 0, -0.35)
  t.box(iron, lu, lv, 2.72, 0.2, 0.2, 0.34)
  steps(t, clay, front, mid - 1.5, mid + 1.5, 0.58, 0.18, 4, 0.31)
  t.quad(clay, front.at(mid - 1.36, 0.58), front.at(mid + 1.36, 0.58), front.at(mid + 1.36, 0.58, 0.18), front.at(mid - 1.36, 0.58, 0.18))
  const rails = front.at(mid + 1.42, 0, 0)
  railing(t, [[rails[0], rails[1], 0.55], [rails[0], rails[1] - 1.1, 0.12]], 0.88, 0.13)
  // White urns: one on the middle of the curve, one on the raised corner, and a large one with a plant beside the steps.
  const vase: [number, number][] = [[0.17, 0], [0.17, 0.05], [0.07, 0.09], [0.06, 0.16], [0.15, 0.26], [0.21, 0.42], [0.2, 0.5], [0.23, 0.53], [0.12, 0.62], [0.04, 0.7], [0.055, 0.75], [0, 0.82]]
  for (const [m, z] of [[mid, 6.02], [13.18, 5.52]]) {
    const [u, v] = front.at(m, 0, -0.14)
    t.box(white, u, v, z, 0.4, 0.34, 0.07)
    lathe(t, white, [u, v], z + 0.06, vase)
  }
  t.box(white, 7.65, -0.75, 0, 0.5, 0.5, 0.5)
  lathe(t, white, [7.65, -0.75], 0.5, [[0.18, 0], [0.1, 0.1], [0.11, 0.2], [0.3, 0.42], [0.36, 0.62], [0.46, 0.68], [0.4, 0.7]], 10)
  lathe(t, '#5f7a45', [7.65, -0.75], 1.12, [[0.36, 0], [0.5, 0.2], [0.4, 0.42], [0, 0.58]], 7)

  // The other walls of the high part, each with its coping, and the roof they stand round.
  const right = face(k, [12.4, 0], [12.4, 14], [[0, 5.52], [0.5, 5.52], [0.6, 5.36], [0.95, 5.22], [1.05, rail], [14, rail]], [...row([10.6], 0.9, 1.1, 1.6, { frame: white, leaves: 1, cols: 2, rows: 4, hung: true }, { sill: white }), { m: 12.8, z: 0.2, wide: 0.95, high: 2.1, look: { frame: white, leaves: 1, cols: 2, rows: 4, panel: 0.3 } }]),
    back = face(k, [12.4, 14], [-1.1, 14], rail),
    left = face(k, [-1.1, 14], [-1.1, 0], [[0, rail], [13, rail], [13.1, 5.2], [13.5, 5.3], [13.6, 5.42], [14, 5.42]], row([2.2, 5.2, 8.6, 11.6], 1.1, 1.1, 1.7, { frame: white, leaves: 1, cols: 3, rows: 4, hung: true }, { sill: white }))
  rim(k, right, [[0.33, 5.52], [0.5, 5.52], [0.6, 5.36], [0.95, 5.22], [1.05, rail], [14, rail]], deck, { cope: white, thick: 0.28, cant: 0.2 })
  rim(k, back, rail, deck, { cope: white, thick: 0.28, cant: 0.2 })
  rim(k, left, [[0, rail], [13, rail], [13.1, 5.2], [13.5, 5.3], [13.6, 5.42], [13.67, 5.42]], deck, { cope: white, thick: 0.28, cant: 0.2 })
  level(t, k.deck, rect(-0.9, 0.2, 12.2, 13.8), deck)
  stack(k, [11.8, 2.3, 12.75, 3.9], foot, 6.1, k.wall)
  t.slab(k.wall, rect(11.95, 2.6, 12.6, 3.6), 6.3, 6.42)
  for (const [u, v] of [[1.6, 7.1], [9.2, 7], [9, 12.8], [9.7, 2.3]]) t.rod('#8f908b', [u, v, deck], [u, v, deck + 0.4], 0.08, 0.08, 7)

  // The lower part behind, with a skylight and an air conditioner on it, and tile along its foot.
  const lowDeck = 4.1
  const lowRight = face(k, [12, 14], [12, 18], 4.65, [{ m: 2, z: 0.2, wide: 1.7, high: 2.15, look: { frame: white, leaves: 2, cols: 2, rows: 5 } }]),
    lowBack = face(k, [12, 18], [-0.6, 18], [[0, lowDeck], [10, lowDeck], [10.05, 4.65], [12.6, 4.65]]),
    lowLeft = face(k, [-0.6, 18], [-0.6, 14], 4.65)
  rim(k, lowRight, 4.65, lowDeck, { cope: white })
  rim(k, lowLeft, 4.65, lowDeck, { cope: white })
  rim(k, lowBack, [[10.05, 4.65], [12.6, 4.65]], lowDeck, { cope: white })
  level(t, k.deck, rect(-0.4, 14, 11.8, 18), lowDeck)
  t.slab('#dedcd4', rect(5, 14.4, 5.95, 17.3), lowDeck, 4.55, '#c9d3d4')
  condenser(t, rect(7.3, 16.95, 8.25, 17.75), lowDeck, 5.15)
  slope(k, [[12.8, 20.6, 3.55], [1.85, 20.6, 3.55], [1.85, 18, lowDeck], [11.2, 18, lowDeck]])
  slope(k, [[12.8, 18, 3.55], [12.8, 20.6, 3.55], [11.2, 18, lowDeck]])
  ridge(k, [12.8, 20.6, 3.55], [11.2, 18, lowDeck], 0.1)
  eave(k, [12.8, 20.6, 3.55], [1.85, 20.6, 3.55], 0.21, 0.5)
  eave(k, [12.8, 18, 3.55], [12.8, 20.6, 3.55], 0.34, 0.4)
  rake(k, [1.85, 18, lowDeck], [1.85, 20.6, 3.55])
  face(k, [12.4, 18], [12.4, 20.1], 3.55, row([1.05], 1, 0.95, 1.4, { frame: white, leaves: 1, cols: 2, rows: 4, hung: true }, { sill: white }))
  face(k, [12.4, 20.1], [2.35, 20.1], 3.55, [...row([1.8, 8.3], 1, 1.1, 1.5, { frame: white, leaves: 1, cols: 3, rows: 4, hung: true }, { sill: white }), ...row([5], 0.15, 1.8, 2.15, { frame: white, leaves: 2, cols: 2, rows: 5 })])
  face(k, [2.35, 20.1], [2.35, 18], [[0, 3.55], [2.1, 4]])
  t.slab(white, rect(12, 9.35, 12.95, 18), 2.88, 3.02, '#cfcabd')
  for (const v of [9.6, 13.8, 17.8]) t.box(white, 12.85, v, foot, 0.12, 0.12, 2.9 - foot)
  // The low room on the left under a tiled roof of its own, against the wall.
  slope(k, [[-3.4, 18.1, 3.55], [-3.4, 10.3, 3.55], [-0.6, 12.7, 4.15], [-0.6, 15.5, 4.15]])
  slope(k, [[-3.4, 10.3, 3.55], [-0.6, 10.3, 3.55], [-0.6, 12.7, 4.15]])
  slope(k, [[-0.6, 18.1, 3.55], [-3.4, 18.1, 3.55], [-0.6, 15.5, 4.15]])
  for (const [a, b] of [[[-3.4, 10.3, 3.55], [-0.6, 12.7, 4.15]], [[-3.4, 18.1, 3.55], [-0.6, 15.5, 4.15]]] as [V, V][]) ridge(k, a, b, 0.1)
  eave(k, [-3.4, 18.1, 3.55], [-3.4, 10.3, 3.55], 0.21, 0.45)
  eave(k, [-3.4, 10.3, 3.55], [-1.1, 10.3, 3.55], 0.25, 0.4)
  eave(k, [-0.6, 18.1, 3.55], [-3.4, 18.1, 3.55], 0.23, 0.4)
  face(k, [-2.95, 17.7], [-2.95, 10.7], 3.5, row([1.8, 5.2], 1.1, 1, 1.4, { frame: white, leaves: 1, cols: 2, rows: 4, hung: true }, { sill: white }))
  face(k, [-2.95, 10.7], [-1.1, 10.7], 3.5)
  face(k, [-0.6, 17.7], [-2.95, 17.7], 3.5)

  // The room on the right: tile hipped on three sides, a black gutter, and the wide window whose head bends at both ends.
  const [lowEave, apex] = [3.66, [12.4, 4.45, 4.8] as V]
  slope(k, [[12.4, 0.08, lowEave], [16.85, 0.08, lowEave], apex])
  slope(k, [[16.85, 0.08, lowEave], [16.85, 9, lowEave], apex])
  slope(k, [[16.85, 9, lowEave], [12.4, 9, lowEave], apex])
  ridge(k, [16.85, 0.08, lowEave], apex, 0.11)
  ridge(k, [16.85, 9, lowEave], apex, 0.11)
  eave(k, [12.4, 0.08, lowEave], [16.85, 0.08, lowEave], 0.26, 0.42)
  eave(k, [16.85, 0.08, lowEave], [16.85, 9, lowEave], 0.26, 0.45)
  eave(k, [16.85, 9, lowEave], [12.4, 9, lowEave], 0.25, 0.42)
  const sun = face(k, [12.4, 0.5], [16.4, 0.5], 3.62)
  const wide: Hole = { m: 2.05, z: 1.02, wide: 2.6, high: 1.95, rise: 0.2, deep: 0.02 }
  casing(sun, wide, white, 0.13, 0.06)
  sheet(sun, wide, white, 0.02)
  sill(sun, wide.m - 1.5, wide.m + 1.5, wide.z, white, 0.14, 0.12)
  for (const [x, w, cols] of [[-0.88, 0.62, 2], [0, 0.9, 3], [0.88, 0.62, 2]]) glaze(sun, { m: wide.m + x, z: 1.12, wide: w, high: 1.8, rise: x ? 0 : 0.1, deep: -0.03 }, { frame: shaded(white, -0.05), leaves: 1, cols, rows: 4, hung: true, border: 0.04, bar: 0.026 })
  const flank = row([2, 5.9], 1.02, 1.9, 2, { frame: white, leaves: 2, cols: 2, rows: 4, hung: true }, { case: [0.13, white], sill: white })
  face(k, [16.4, 0.5], [16.4, 8.6], 3.62, flank)
  face(k, [16.4, 8.6], [12.4, 8.6], 3.62, [{ m: 2, z: 0.2, wide: 1.8, high: 2.2, look: { frame: white, leaves: 2, cols: 2, rows: 5 }, case: [0.1, white] }])
}

export const models: Models = {
  'city-265144': longPorch,
  'city-772045': stairHouse,
  'city-116179': stoneDoor,
  'city-203264': carriage,
  'city-138538': frieze,
  'city-237496': roundTower,
  'city-279071': mission,
}
