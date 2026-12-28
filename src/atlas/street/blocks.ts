// The fronts of the larger ordinary buildings: apartment houses, condominiums, offices, hotels, clubs and parking decks.
//
// Their walls are cut open here. A window lies back in its wall, an open gallery is a real one with its slab, its posts
// and its rail, and a stair that climbs the outside of a building does so. For that the plain walls the building was
// given with its roof (roof.ts) are taken away, and the same walls are drawn again with their openings in them.
//
// Two things decide what a front is. For the buildings in `plans` its openings were read off the lidar of January 2025,
// seen from the side, and off the aerial photographs: where a wall is solid, where it lies back, at what height a floor
// comes to the open, where a stair runs. Every other one is built as its kind was built in its year, which is an
// estimate and says nothing of where any window of any building is. In both, the windows and doors of a solid wall are
// estimates: a laser goes through a pane, and shows none of them.
import { ShapeUtils, Vector2 } from 'three'
import type { SceneBuilding } from '../../content/scene'
import { Side, shaded, styleOf, toward, type Fitting, type Stretch } from './house'
import { standCar } from '../cars'
import { hoop, panes, wall, type Hole } from './masonry'
import { glass, type Face, type Provenance, type Tools } from './parts'
import { blot, exhaust, packaged, run as duct, stack } from './rooftop'
import { street, world, type V } from './route'
import { closeEaves } from './rows'

type XY = [number, number]
/** Two figures that go together: from and to, or a place on a building's own plan. */
export type Two = [number, number]
export type Box = [u0: number, v0: number, u1: number, v1: number]
/** What fills an opening. */
export type Kind = 'awning' | 'hung' | 'slider' | 'fixed' | 'patio' | 'door' | 'entry' | 'louver' | 'void'
/** `pale` is a rail of bars too thin and too close to be drawn one by one: a screen in the tone they have together, under a rail that is drawn. */
export type Rail = 'bars' | 'solid' | 'lattice' | 'glass' | 'pale'
/** Openings of one kind and size: the heights their feet stand at, and their middles along the front. */
export type Row = { as: Kind; size: Two; z: number[]; m: number[]; deep?: number; panes?: number; color?: string }
/** A part of a front that lies back and is open to the air, with the floors, rails and posts in it and what is in the wall behind. `gap` is where a stair comes in and no rail is. */
export type Open = { m: Two; z: Two; deep: number; floors?: number[]; rail?: Rail; high?: number; gap?: Two; curb?: number; posts?: number; post?: number; pier?: string; rows?: Row[]; back?: string }
/** Balconies that stand out from the wall, one over another, `high` being that of the rail. */
export type Bal = { m: Two; z: number[]; deep: number; rail: Rail; high?: number; fins?: boolean }
/** A band or a pier that stands out from the wall. `tone` is a color, or that of the wall or of the trim. */
export type Band = { m: Two; z: Two; out: number; tone?: string }
/**
 * A front: its line on the plan, with the outside on the right of it, and what is in it. Places along it (`m`) are those of the plan, u on
 * a front that runs along u and v on one that runs along v, and on a slanting one the way from its first end. `foot` is where it starts if
 * that is on a lower roof or over open ground, and `top` the least height of its wall where a canopy before it hides that from the plan. A
 * front gets the ordinary windows of its kind as well where nothing else is, clear of the stretches in `bare`, unless `rule` is false.
 */
export type Front = { line: Box; foot?: number; top?: number; rows?: Row[]; open?: Open[]; bal?: Bal[]; bands?: Band[]; tone?: string; rule?: false; bare?: Two[] }
/** A flight of steps from one place on the plan to another. */
export type Flight = { from: Two; to: Two; z: Two; wide: number; rail?: Rail | 'none' }
/** A slab in the air: a landing, a canopy, the floor over a parking bay. `ring` gives the outline of one that is no rectangle. `rails` names its railed edges (n and s are the first and last v, w and e the first and last u). */
export type Slab = { at: Box; ring?: Two[]; z: number; thick?: number; rails?: string; as?: Rail; posts?: Two[]; tone?: string }
/** A block standing on its plan: a post, a low wall, a planter. */
export type Block = { at: Box; z: Two; tone?: string }
/** A wall that stands free, through places in turn: a screen on a roof, the wall of a ramp or of a court. With four heights the last two are its foot and its top at the far end. */
export type Partition = { line: Two[]; z: Two | [foot: number, top: number, footThere: number, topThere: number]; thick?: number; tone?: string }
/** A length of one cross-section, such as a parapet that slants down behind. It runs along u or along v between its `ends`, and `section` is its outline, each corner a place across it and a height. `slope` is the color of its planes that look up at a slant, which are sheets as smooth as the rest: without it they would take the grain of shingles. */
export type Bar = { along: 'u' | 'v'; ends: Two; section: Two[]; tone?: string; slope?: string }
/** A boat at a dock or on a lift: its middle, the way its bow points on the plan in degrees from u toward v, its length and its width, the height of its keel, and the color of its hull. `cover` is a canvas drawn over all of it. */
export type Boat = { at: Two; bow: number; long: number; wide: number; z: number; tone?: string; cover?: string }
/** What stands on a flat roof and lies on it, at the height `z` over the ground: small round condensers by their middles, packaged units, ducts and trays, pipes, fans, patches of another tone and stains. */
export type Top = {
  z: number
  /** `size` is how wide one is and `up` its foot and its top over the roof. */
  fans?: { at: Two[]; size?: number; up?: Two; tone?: string }[]
  packs?: { at: Box; up: Two; turn?: true; fans?: number }[]
  ducts?: { path: Two[]; wide: number; deep?: number; up?: number; tone?: string }[]
  pipes?: Two[]
  exhausts?: Two[]
  patches?: { at: Box; tone: string | number }[]
  stains?: { at: Two; size: Two; tone?: string }[]
}
/** A car on a parking deck: its middle, the way its nose points on the plan in degrees from u toward v, the height of the floor under it, its make of body (a saloon, a tall one, a pickup) and its paint. */
export type Car = { at: Two; nose: number; z: number; body: 0 | 1 | 2; paint: string }
/** A building on its own plan: a place in the scene, the direction of u, and v square to it on the right. `flip` gives a mirrored one the length of u it is mirrored in. */
export type Plan = {
  at: Two
  u: Two
  flip?: number
  /** From what, when and how sure. */
  read: string
  fronts: Front[]
  flights?: Flight[]
  slabs?: Slab[]
  blocks?: Block[]
  /** Walls that rise past this height over the ground are of another color: stair and lift towers. */
  heads?: { from: number; tone: string }
  walls?: Partition[]
  bars?: Bar[]
  tops?: Top[]
  /** What belongs to the building and stands clear of it: its docks, the low walls of its courts. */
  yard?: { name: string; read: string; blocks?: Block[]; slabs?: Slab[]; walls?: Partition[]; bars?: Bar[]; boats?: Boat[] }
  cars?: Car[]
  frame?: string
  rail?: string
  door?: string
  /** The color of the slabs and bands. */
  slab?: string
  /**
   * What is in the walls that no front describes, by the way each looks on the plan and its middle there. Without it they get the ordinary
   * windows of their kind. Nothing for a wall means that there is none: a canopy is open below its roof.
   */
  other?: (w: { long: number; low: number; out: Two; mid: Two }) => Omit<Front, 'line'> | undefined
}
type Paint = { wall: string; trim: string; slab: string; rail: string; frame: string; door: string }
export type Counts = { windows: number; doors: number; garages: number; balconies: number }

const curtain = '#c5c9c4',
  shade = '#22343a',
  night = '#2b3335',
  alloy = '#c9ccc9',
  white = '#f1eee5',
  bronze = '#4b443d',
  black = '#34373a'
/** A number from 0 to 1 fixed by a building and what is asked about it. */
const dice = (id: string) => (salt: number, step = 0) => {
  let h = 2166136261 ^ Math.imul(salt + 1, 374761393) ^ Math.imul(step + 1, 668265263)
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822519)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}
type Roll = ReturnType<typeof dice>
/** How light a color is, from 0 to 1. */
const light = (color: string) => [1, 3, 5].reduce((n, i) => n + parseInt(color.slice(i, i + 2), 16), 0) / 765
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
/** Places spread evenly between two ends, each in the middle of its share. */
export const spread = (from: number, to: number, n: number) => Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 0.5)) / n)

/** A rail between two places at the height of the floor, level or up a stair. */
function rail(t: Tools, a: V, b: V, as: Rail, color: string, high = 1.02) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (long < 0.1) return
  const [nx, ny] = [((b[1] - a[1]) / long) * 0.035, (-(b[0] - a[0]) / long) * 0.035]
  const at = (k: number, z: number, side = 0): V => [a[0] + (b[0] - a[0]) * k + nx * side, a[1] + (b[1] - a[1]) * k + ny * side, a[2] + (b[2] - a[2]) * k + z]
  const strip = (c: string, k0: number, k1: number, z0: number, z1: number, side = 0) => t.quad(c, at(k0, z0, side), at(k1, z0, side), at(k1, z1, side), at(k0, z1, side))
  if (as === 'solid') {
    for (const side of [-1.8, 1.8]) strip(color, 0, 1, 0, high, side)
    t.quad(color, at(0, high, -1.8), at(1, high, -1.8), at(1, high, 1.8), at(0, high, 1.8))
    return
  }
  t.quad(color, at(0, high, -1), at(1, high, -1), at(1, high, 1), at(0, high, 1))
  strip(color, 0, 1, high - 0.05, high, 1)
  if (as === 'glass') strip('#a9bcbc', 0, 1, 0.08, high - 0.06)
  else if (as === 'pale') strip(shaded(color, -0.14), 0, 1, 0.08, high - 0.05)
  else strip(color, 0, 1, 0.08, 0.12)
  const uprights = (pace: number, thick: number) => {
    const n = Math.max(1, Math.round(long / pace))
    for (let i = 0; i <= n; i++) strip(color, clamp(i / n - thick / 2 / long, 0, 1), clamp(i / n + thick / 2 / long, 0, 1), 0.02, high - 0.04)
  }
  if (as === 'glass') uprights(1.3, 0.05)
  if (as === 'pale') uprights(1.6, 0.05)
  if (as === 'bars') uprights(0.17, 0.028)
  if (as === 'lattice') {
    // Pierced blocks: a grid as thick as its holes are wide.
    uprights(0.3, 0.09)
    for (const z of [0.33, 0.6]) strip(color, 0, 1, z, z + 0.08)
  }
}

/** What is set in an opening: `h` is the hole, whose reveal the wall has drawn. */
function fill(s: Side, h: Hole, r: Row, p: Paint, roll: number, count: Counts, sky = true) {
  const d = -(h.deep ?? 0.12)
  const [l, q, lo, hi] = [h.m - h.wide / 2, h.m + h.wide / 2, h.z, h.z + h.high]
  const frame = r.color ?? p.frame
  if (r.as === 'void') return s.pane(night, l, q, lo, hi, d)
  if (r.as === 'louver') {
    s.pane(shaded(p.trim, -0.35), l, q, lo, hi, d)
    for (let z = lo + 0.08; z < hi; z += 0.16) s.pane(p.trim, l, q, z, z + 0.07, d + 0.02)
    return
  }
  if (r.as === 'door') {
    s.pane(shaded(p.frame, -0.1), l, q, lo, hi, d)
    s.pane(r.color ?? p.door, l + 0.06, q - 0.06, lo + 0.02, hi - 0.06, d + 0.02)
    count.doors++
    return
  }
  const b = r.as === 'entry' ? 0.08 : 0.065
  s.pane(frame, l, q, lo, hi, d)
  s.pane(glass, l + b, q - b, lo + b, hi - b, d + 0.012)
  // The upper part of a pane mirrors the sky, where no floor or roof hangs over it.
  if (sky) s.pane(panes.sky, l + b, q - b, hi - b - (h.high - 2 * b) * 0.42, hi - b, d + 0.014)
  // The head of the opening throws its shade on the pane, and some have a curtain drawn.
  if (r.as !== 'fixed' && roll < 0.3) s.pane(curtain, l + b, q - b, roll < 0.05 ? lo + b : hi - b - (h.high - 2 * b) * (0.3 + roll), hi - b, d + 0.016)
  s.pane(shade, l + b, q - b, hi - b - 0.1, hi - b, d + 0.02)
  const upright = (m: number, w = 0.045) => s.pane(frame, m - w / 2, m + w / 2, lo + b, hi - b, d + 0.03)
  const across = (z: number, w = 0.04) => s.pane(frame, l + b, q - b, z - w / 2, z + w / 2, d + 0.026)
  const leaves = r.panes ?? (r.as === 'hung' ? Math.max(1, Math.round(h.wide / 1.1)) : r.as === 'awning' ? Math.max(1, Math.round(h.wide / 0.95)) : r.as === 'fixed' ? Math.max(1, Math.round(h.wide / 1.35)) : 2)
  for (let i = 1; i < leaves; i++) upright(l + (h.wide * i) / leaves, r.as === 'hung' ? 0.1 : 0.05)
  if (r.as === 'hung') across(lo + h.high * 0.5, 0.06)
  // Awning sashes and jalousies: panes lying one over another across the opening.
  if (r.as === 'awning') for (let i = 1, n = Math.round(h.high / 0.3); i < n; i++) across(lo + (h.high * i) / n, 0.028)
  if (r.as === 'entry') {
    across(lo + 2.15, 0.08)
    for (const m of [h.m - 0.09, h.m + 0.09]) s.pane(black, m - 0.02, m + 0.02, lo + 0.75, lo + 1.35, d + 0.06)
    count.doors++
    return
  }
  if (r.as === 'patio') s.pane(frame, l, q, lo, lo + 0.1, d + 0.03)
  else if (r.as !== 'fixed') s.block(p.slab, l - 0.06, q + 0.06, lo - 0.07, lo, 0.05)
  count.windows++
}
/** The openings of a list of rows as holes to be cut, each with its row. */
const holesOf = (rows: Row[] = []) => rows.flatMap((r) => r.z.flatMap((z) => r.m.map((m) => ({ r, hole: { m, z, wide: r.size[0], high: r.size[1], deep: r.deep ?? (r.as === 'door' ? 0.1 : 0.13) } satisfies Hole }))))

/** The top of a wall in pieces: from, to, and the height at both. */
type Crest = [m0: number, m1: number, z0: number, z1: number][]
/** The height of a wall over a place along it. At a step the lower side counts. */
const topAt = (crest: Crest, m: number) => Math.min(...crest.filter(([m0, m1]) => m > m0 - 0.02 && m < m1 + 0.02).map(([m0, m1, z0, z1]) => z0 + ((z1 - z0) * clamp((m - m0) / Math.max(m1 - m0, 0.01), 0, 1))))
/** The room there is under the roof over a stretch of a wall. */
const room = (crest: Crest, l: number, r: number) => Math.min(topAt(crest, l), topAt(crest, r), ...crest.flatMap(([m0, m1, z0, z1]) => [...(m0 > l && m0 < r ? [z0] : []), ...(m1 > l && m1 < r ? [z1] : [])]))
/** A wall from a to b with its openings, up to a roof that may rise and fall and step along it: wall() of masonry.ts for one that runs level. */
function standing(t: Tools, color: string, a: XY, b: XY, foot: number, crest: Crest, base: number, holes: Hole[]): Side {
  if (crest.every(([, , z0, z1]) => Math.abs(z0 - crest[0][2]) < 0.02 && Math.abs(z1 - crest[0][2]) < 0.02)) return wall(t, color, a, b, foot, base + crest[0][2], holes)
  const s = new Side(t, a, b)
  const at = [...new Set([0, s.long, ...crest.flatMap(([m0, m1]) => [m0, m1]), ...holes.flatMap((h) => [h.m - h.wide / 2, h.m + h.wide / 2])])].filter((m) => m >= 0 && m <= s.long).sort((p, q) => p - q)
  for (let i = 0; i + 1 < at.length; i++) {
    const [p, q] = [at[i], at[i + 1]]
    if (q - p < 0.002) continue
    const mid = (p + q) / 2
    let low = foot
    for (const h of holes.filter((h) => Math.abs(mid - h.m) < h.wide / 2).sort((g, h) => g.z - h.z)) {
      if (h.z > low + 0.002) t.quad(color, s.at(p, low), s.at(q, low), s.at(q, h.z), s.at(p, h.z))
      low = h.z + h.high
    }
    const [m0, m1, z0, z1] = crest.find(([from, to]) => mid >= from && mid <= to) ?? crest[crest.length - 1]
    const top = (m: number) => base + z0 + ((z1 - z0) * clamp((m - m0) / Math.max(m1 - m0, 0.01), 0, 1))
    t.quad(color, s.at(p, low), s.at(q, low), s.at(q, top(q)), s.at(p, top(p)))
  }
  for (const h of holes) {
    const [l, r, lo, hi, d] = [h.m - h.wide / 2, h.m + h.wide / 2, h.z, h.z + h.high, -(h.deep ?? 0.16)]
    for (const [p, q] of [[[l, lo], [r, lo]], [[l, lo], [l, hi]], [[r, lo], [r, hi]], [[l, hi], [r, hi]]] as [Two, Two][]) t.quad(color, s.at(...p), s.at(...q), s.at(...q, d), s.at(...p, d))
  }
  return s
}
/** A wall drawn with all that is in it. Its heights are counted from the ground. */
function elevation(t: Tools, a: XY, b: XY, foot: number, crest: Crest, base: number, front: Omit<Front, 'line'>, p: Paint, roll: Roll, salt: number, count: Counts) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const tone = front.tone ?? p.wall
  const up = (z: number) => base + z
  // Nothing is cut past the ends of the wall or through its top.
  const fits = ({ m, z, wide, high }: Hole) => m - wide / 2 > 0.04 && m + wide / 2 < long - 0.04 && z + high < room(crest, m - wide / 2, m + wide / 2) - 0.05
  const opens = (front.open ?? []).map((o) => ({ ...o, m: [Math.max(0.001, o.m[0]), Math.min(long - 0.001, o.m[1])] as Two })).map((o) => ({ ...o, z: [o.z[0], Math.min(o.z[1], room(crest, ...o.m) - 0.02)] as Two })).filter((o) => o.m[1] - o.m[0] > 0.3 && o.z[1] - o.z[0] > 0.3)
  const clear = (h: Hole) => !opens.some((o) => h.m + h.wide / 2 > o.m[0] - 0.05 && h.m - h.wide / 2 < o.m[1] + 0.05 && h.z + h.high > o.z[0] && h.z < o.z[1])
  const cuts = holesOf(front.rows).filter(({ hole }) => fits(hole) && clear(hole))
  const raised = <H extends Hole>(h: H): H => ({ ...h, z: up(h.z) })
  const s = standing(t, tone, a, b, foot, crest, base, [...cuts.map(({ hole }) => raised(hole)), ...opens.map((o): Hole => ({ m: (o.m[0] + o.m[1]) / 2, z: Math.max(foot, up(o.z[0])), wide: o.m[1] - o.m[0], high: up(o.z[1]) - Math.max(foot, up(o.z[0])), deep: o.deep }))])
  cuts.forEach(({ r, hole }, i) => fill(s, raised(hole), r, p, roll(salt, i), count))
  for (const [n, o] of opens.entries()) {
    const [l, r] = o.m
    const z0 = Math.max(foot, up(o.z[0]))
    const [ba, bb] = [s.at(l, 0, -o.deep), s.at(r, 0, -o.deep)]
    const shift = (row: Row): Row => ({ ...row, m: row.m.map((m) => m - l) })
    const behind = holesOf(o.rows?.map(shift)).filter(({ hole }) => hole.m - hole.wide / 2 > 0.03 && hole.m + hole.wide / 2 < r - l - 0.03 && hole.z + hole.high < o.z[1] - 0.03)
    const w = wall(t, o.back ?? tone, [ba[0], ba[1]], [bb[0], bb[1]], z0, up(o.z[1]), behind.map(({ hole }) => raised(hole)))
    behind.forEach(({ r: row, hole }, i) => fill(w, raised(hole), row, p, roll(salt + 40 + n, i), count, false))
    // The floors in it, each a slab whose edge shows, and a rail on it.
    for (const z of o.floors ?? []) {
      const top = up(z)
      t.quad(p.slab, s.at(l, top, 0.05), s.at(r, top, 0.05), s.at(r, top, -o.deep), s.at(l, top, -o.deep))
      t.quad(shaded(p.slab, -0.12), s.at(l, top - 0.2, 0.05), s.at(r, top - 0.2, 0.05), s.at(r, top - 0.2, -o.deep), s.at(l, top - 0.2, -o.deep))
      s.pane(p.slab, l, r, top - 0.2, top, 0.05)
      if (o.rail) {
        const [g, h] = o.gap ?? [r, r]
        for (const [x, y] of [[l + 0.03, Math.min(g, r - 0.03)], [Math.max(h, l + 0.03), r - 0.03]]) if (y > x) rail(t, s.at(x, top, -0.05), s.at(y, top, -0.05), o.rail, o.rail === 'solid' ? tone : p.rail, o.high ?? (o.rail === 'solid' ? 0.95 : 1.02))
        count.balconies++
      }
    }
    if (o.curb) {
      s.pane(tone, l, r, z0, z0 + o.curb, -0.02)
      t.quad(tone, s.at(l, z0 + o.curb, -0.02), s.at(r, z0 + o.curb, -0.02), s.at(r, z0 + o.curb, -0.2), s.at(l, z0 + o.curb, -0.2))
    }
    // Posts stand in the opening from its foot to its head.
    const thick = (o.post ?? 0.24) / 2
    for (let i = 1; i <= (o.posts ?? 0); i++) {
      const m = l + ((r - l) * i) / (o.posts! + 1)
      const [f0, f1] = [s.at(m - thick, z0), s.at(m + thick, z0)]
      const [g0, g1] = [s.at(m - thick, z0, -thick * 2), s.at(m + thick, z0, -thick * 2)]
      const lift = (q: V): V => [q[0], q[1], up(o.z[1])]
      for (const [q0, q1] of [[f0, f1], [g0, f0], [f1, g1]]) t.quad(o.pier ?? (o.back ? p.trim : tone), q0, q1, lift(q1), lift(q0))
    }
  }
  for (const one of front.bal ?? [])
    for (const z of one.z) {
      const [l, r] = one.m
      const top = up(z)
      s.block(p.slab, l, r, top - 0.2, top, one.deep)
      t.quad(shaded(p.slab, -0.12), s.at(l, top - 0.2), s.at(r, top - 0.2), s.at(r, top - 0.2, one.deep), s.at(l, top - 0.2, one.deep))
      const out = one.deep - 0.06
      const c = one.rail === 'solid' ? tone : p.rail
      rail(t, s.at(l + 0.05, top, out), s.at(r - 0.05, top, out), one.rail, c, one.high)
      for (const m of [l + 0.05, r - 0.05]) one.fins ? s.block(tone, m - 0.09, m + 0.09, top, top + 2.7, one.deep) : rail(t, s.at(m, top), s.at(m, top, out), one.rail, c, one.high)
      count.balconies++
    }
  for (const one of front.bands ?? []) {
    const c = one.tone === 'wall' ? tone : one.tone === 'trim' ? p.trim : (one.tone ?? p.slab)
    const low = room(crest, clamp(one.m[0], 0, long), clamp(one.m[1], 0, long))
    if (one.z[0] > low - 0.02) continue
    const [z0, z1] = [up(one.z[0]), up(Math.min(one.z[1], low))]
    if (one.out < 0.04) s.pane(c, one.m[0], one.m[1], z0, z1, one.out)
    else {
      s.block(c, one.m[0], one.m[1], z0, z1, one.out)
      if (one.out > 0.2) t.quad(shaded(c, -0.15), s.at(one.m[0], z0), s.at(one.m[1], z0), s.at(one.m[1], z0, one.out), s.at(one.m[0], z0, one.out))
    }
  }
}

/** A flight of concrete steps with its strings, its soffit and its rails. */
function flight(t: Tools, a: XY, b: XY, z0: number, z1: number, wide: number, p: Paint, as: Rail | 'none') {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const [ux, uy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
  const at = (m: number, side: number, z: number): V => [a[0] + ux * m - uy * side, a[1] + uy * m + ux * side, z]
  const n = Math.max(2, Math.round((z1 - z0) / 0.18))
  const [run, rise, half] = [long / n, (z1 - z0) / n, wide / 2]
  const riser = shaded(p.slab, -0.18)
  for (let i = 0; i < n; i++) {
    const [m, z] = [i * run, z0 + i * rise]
    t.quad(riser, at(m, -half, z), at(m, half, z), at(m, half, z + rise), at(m, -half, z + rise))
    t.quad(p.slab, at(m, -half, z + rise), at(m, half, z + rise), at(m + run, half, z + rise), at(m + run, -half, z + rise))
  }
  t.quad(riser, at(0, -half, z0 - 0.05), at(0, half, z0 - 0.05), at(long, half, z1 - 0.26), at(long, -half, z1 - 0.26))
  for (const side of [-half, half]) {
    t.quad(p.slab, at(0, side, z0 - 0.05), at(long, side, z1 - 0.26), at(long, side, z1 + 0.04), at(0, side, z0 + rise + 0.04))
    if (as !== 'none') rail(t, at(0, side, z0 + rise), at(long, side, z1), as, as === 'solid' ? p.wall : p.rail, 0.92)
  }
}

/** An outline run through counterclockwise, as a slab wants it: its sides then look outward. */
const round = (ring: XY[]): XY[] => (ring.reduce((n, p, i) => n + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0) < 0 ? [...ring].reverse() : ring)
/** A plane of four corners that looks the way `out` points, whichever way round they were given. */
function facing(t: Tools, color: string, [a, b, c, d]: [V, V, V, V], out: V) {
  const [e, f] = [[0, 1, 2].map((k) => b[k] - a[k]), [0, 1, 2].map((k) => d[k] - a[k])]
  const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]
  if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) t.quad(color, d, c, b, a)
  else t.quad(color, a, b, c, d)
}
/** The outside half of a small split system, one of a row on a roof: a square cabinet with a band of louvers, and the dark round of its fan in the lid. */
function puck(t: Tools, c: XY, east: XY, size: number, z0: number, z1: number, tone: string) {
  const long = Math.hypot(east[0] - c[0], east[1] - c[1]) || 1
  const [ux, uy] = [((east[0] - c[0]) / long) * size * 0.5, ((east[1] - c[1]) / long) * size * 0.5]
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]): XY => [c[0] + ux * p - uy * q, c[1] + uy * p + ux * q])
  const cut = z1 - (z1 - z0) * 0.22
  hoop(t, shaded(tone, -0.38), ring, z0, ring, cut)
  hoop(t, tone, ring, cut, ring, z1)
  t.quad(tone, ...(ring.map((p): V => [...p, z1]) as [V, V, V, V]))
  const n = 8
  const at = (i: number, r: number): V => [c[0] + size * r * Math.cos((i * 2 * Math.PI) / n), c[1] + size * r * Math.sin((i * 2 * Math.PI) / n), z1 + 0.02]
  for (let i = 0; i < n; i += 2) t.quad(night, [c[0], c[1], z1 + 0.02], at(i, 0.39), at(i + 1, 0.39), at(i + 2, 0.39))
}
/** An open boat of the common kind: a hull that narrows to its bow, a well inside its rim, a console under a small roof on four posts, an engine at the stern. */
function boat(t: Tools, on: (m: number, n: number) => XY, { long, wide, tone = '#eceae4', cover }: Boat, z: number) {
  const outline = (k: number, w: number): XY[] => [[-0.5, -0.46], [0.12, -0.5], [0.36, -0.34], [0.5, 0], [0.36, 0.34], [0.12, 0.5], [-0.5, 0.46]].map(([m, n]) => on(m * long * k, n * wide * w))
  const [keel, rim] = [outline(0.93, 0.62), outline(1, 1)]
  const top = z + 0.95
  rim.forEach((q, i) => {
    const j = (i + 1) % rim.length
    t.quad(tone, [...keel[i], z], [...keel[j], z], [...rim[j], top], [...q, top])
  })
  const lid = (ring: XY[], paint: string, h: number) => { for (let i = 1; i + 1 < ring.length; i++) t.quad(paint, [...ring[0], h], [...ring[i], h], [...ring[i + 1], h]) }
  lid(rim, cover ?? tone, top)
  if (cover) return lid(outline(0.8, 0.5), shaded(cover, 0.1), top + 0.35)
  lid(outline(0.82, 0.74), '#c9c6bb', top + 0.012)
  const box = (m0: number, n0: number, m1: number, n1: number, lo: number, hi: number, paint: string) => t.slab(paint, [on(m0, n0), on(m1, n0), on(m1, n1), on(m0, n1)], lo, hi)
  box(-0.12 * long, -0.2 * wide, 0.02 * long, 0.2 * wide, top, top + 0.7, '#dcdad3')
  box(-0.2 * long, -0.36 * wide, 0.08 * long, 0.36 * wide, top + 1.45, top + 1.52, '#e6e4dd')
  for (const [m, n] of [[-0.18, -0.3], [-0.18, 0.3], [0.05, -0.3], [0.05, 0.3]]) box(m * long - 0.03, n * wide - 0.03, m * long + 0.03, n * wide + 0.03, top, top + 1.45, alloy)
  box(-0.56 * long, -0.2, -0.5 * long, 0.2, z + 0.3, top + 0.55, black)
}
/** The color a flat roof is drawn in at a height, if there is one. */
function deckUnder(t: Tools, b: SceneBuilding, z: number): string | undefined {
  const part = t.model.find((one) => one.name === 'Building • ' + b.id)
  const level = t.point(0, 0, 0)[1]
  return part?.faces.find(([, p, q, r]) => [p, q, r].every((c) => Math.abs(c[1] - level - z) < 0.06))?.[0]
}

/** How far a wall of the outline may lie from the line of a front that was read and still be that front, in meters. */
const reach = 1.3
/**
 * The plain outer walls that came with the building's roof: taken out of its part, and given back as lines with the height of the wall over
 * both ends. All that stand on the ground go. One that stands on a lower roof goes if a front that was read takes its place, and is `upper`.
 * So does a tall one over a canopy right in front of a wall that stands on the ground: that wall is the same one, read a second time.
 */
type Run = { a: XY; b: XY; foot: number; za: number; zb: number; upper?: true }
function takeWalls(t: Tools, b: SceneBuilding, color: string, ground: number, claimed: (run: Run) => boolean): Run[] | undefined {
  const part = t.model.find((one) => one.name === 'Building • ' + b.id)
  if (!part?.facings) return
  const level = t.point(0, 0, 0)[1]
  const own = (v: V): V => [...(street(v[0], v[2]) as XY), v[1] - level]
  const gone = new Set<number>()
  const runs: Run[] = []
  const above: [number, Run][] = []
  for (const { from, to, outer } of part.facings) {
    const [paint, a, q, up, over] = part.faces[from]
    if (!outer || paint !== color || !over || to - from > 2) continue
    const [p0, p1, p2, p3] = [own(a), own(q), own(up), own(over)]
    const run: Run = { a: [p0[0], p0[1]], b: [p1[0], p1[1]], foot: Math.min(p0[2], p1[2]), za: p3[2], zb: p2[2] }
    if (run.foot > ground - 0.02) {
      run.upper = true
      above.push([from, run])
      continue
    }
    if (Math.abs(p0[2] - p1[2]) > 0.01) continue
    gone.add(from)
    if (to - from === 2) {
      const tip = own(part.faces[from + 1][3])
      if (Math.hypot(tip[0] - run.a[0], tip[1] - run.a[1]) < Math.hypot(tip[0] - run.b[0], tip[1] - run.b[1])) run.za = tip[2]
      else run.zb = tip[2]
      gone.add(from + 1)
    }
    runs.push(run)
  }
  const same = (r: Run) =>
    r.foot < ground + 4.5 && Math.min(r.za, r.zb) - r.foot > 4 && runs.some((g) => {
      const long = Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1])
      const [ux, uy] = [(g.b[0] - g.a[0]) / long, (g.b[1] - g.a[1]) / long]
      const [m0, m1] = [r.a, r.b].map((e) => (e[0] - g.a[0]) * ux + (e[1] - g.a[1]) * uy)
      return !g.upper && Math.max(g.za, g.zb) > Math.max(r.za, r.zb) - 1.8 && [r.a, r.b].every((e) => Math.abs((e[0] - g.a[0]) * uy - (e[1] - g.a[1]) * ux) < reach) && Math.min(m1, long) - Math.max(m0, 0) > 0.5 * Math.min(long, m1 - m0)
    })
  for (const [from, run] of above) {
    const taken = claimed(run)
    if (!taken && !same(run)) continue
    gone.add(from)
    if (taken) runs.push(run)
  }
  const kept: Face[] = [],
    now: number[] = []
  for (const [i, face] of part.faces.entries()) {
    now.push(kept.length)
    if (!gone.has(i)) kept.push(face)
  }
  now.push(kept.length)
  part.facings = part.facings.map((one) => ({ ...one, from: now[one.from], to: now[one.to] })).filter((one) => one.to > one.from)
  part.faces = kept
  if (part.finish?.[color]) t.part.finish = { ...t.part.finish, [color]: part.finish[color] }
  return runs
}
/** One flat wall with all the pieces of its top. */
type Sheet = { a: XY; b: XY; foot: number; crest: Crest; long: number; low: number }
/** Pieces that follow one another in one line, as one wall. A wing much lower than the piece beside it stays by itself. */
function sheets(runs: Run[]): Sheet[] {
  const out: Sheet[] = []
  const dir = (a: XY, b: XY): XY => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
  }
  const goes = (p: { a: XY; b: XY; low: number }, q: { a: XY; b: XY; low: number }) => {
    const [u, v] = [dir(p.a, p.b), dir(q.a, q.b)]
    return Math.hypot(p.b[0] - q.a[0], p.b[1] - q.a[1]) < 0.12 && u[0] * v[0] + u[1] * v[1] > 0.9995 && Math.abs(p.low - q.low) < 0.7
  }
  const join = (p: Sheet, q: Sheet): Sheet => ({ a: p.a, b: q.b, foot: p.foot, long: p.long + q.long, low: Math.min(p.low, q.low), crest: [...p.crest, ...q.crest.map(([m0, m1, z0, z1]): Crest[number] => [m0 + p.long, m1 + p.long, z0, z1])] })
  for (const r of runs) {
    const long = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1])
    const one: Sheet = { a: r.a, b: r.b, foot: r.foot, long, low: Math.min(r.za, r.zb), crest: [[0, long, r.za, r.zb]] }
    const last = out.at(-1)
    if (last && goes(last, one)) out[out.length - 1] = join(last, one)
    else out.push(one)
  }
  if (out.length > 2 && goes(out.at(-1)!, out[0])) out[0] = join(out.pop()!, out[0])
  return out
}

/** What a building of its kind and year has in its walls, where no source shows them. */
type Make = 'flats' | 'old flats' | 'condo' | 'office' | 'civic' | 'deck'
function makeOf(b: SceneBuilding): Make | undefined {
  const use = b.look?.use,
    built = b.look?.built ?? 1965
  if (use === 'apartments') return built < 1945 ? 'old flats' : built < 1979 ? 'flats' : 'condo'
  if (use === 'condo') return built < 1979 ? 'flats' : 'condo'
  if (use === 'garage' && b.area > 700) return 'deck'
  if (use === 'office' || use === 'hospital') return b.storeys >= 3 || b.area > 420 ? 'office' : undefined
  if (use === 'hotel') return 'condo'
  if (use === 'civic') return b.area > 180 ? 'civic' : undefined
  // A large house stays a house, however many floors it has.
  return use === 'other' && b.area > 420 && b.storeys >= 3 ? 'condo' : undefined
}
type Wall = { long: number; low: number; storeys: number; each: number; /** 1 toward the street, -1 away from it. */ facing: number; door?: number; /** Windows and nothing else. */ plain?: boolean }
/** A front as such buildings have it. */
function usual(make: Make, w: Wall, b: SceneBuilding, roll: Roll, salt: number, cooled: boolean): Omit<Front, 'line'> {
  const { long, storeys, each } = w
  const floors = Array.from({ length: storeys }, (_, i) => 0.12 + i * each)
  const rows: Row[] = [],
    open: Open[] = [],
    bands: Band[] = []
  const bal: Bal[] = []
  if (long < 1.7) return {}
  if (make === 'deck') {
    // A parking deck: open between the columns at every level, over a wall that stops a car.
    const bays = Math.max(1, Math.round((long - 0.8) / 8.2))
    for (const [i, z] of floors.entries()) {
      const [z0, z1] = [i ? z + 1.05 : 0.05, z + each - 0.75]
      if (z1 - z0 < 0.6) continue
      for (let k = 0; k < bays; k++) open.push({ m: [0.4 + ((long - 0.8) * k) / bays + 0.25, 0.4 + ((long - 0.8) * (k + 1)) / bays - 0.25], z: [z0, z1], deep: 4, back: night })
    }
    return { open }
  }
  if (make === 'office') {
    const pace = 3.7
    const bays = Math.max(1, Math.round((long - 0.7) / pace)),
      bay = (long - 0.7) / bays
    const middles = spread(0.35, long - 0.35, bays)
    const door = w.door !== undefined ? middles.reduce((p, m) => (Math.abs(m - w.door!) < Math.abs(p - w.door!) ? m : p)) : undefined
    // Windows between piers on every floor, and larger ones with the way in on the ground.
    rows.push({ as: 'fixed', size: [bay - 0.75, 1.65], z: floors.slice(1).map((z) => z + 0.9), m: middles })
    if (door !== undefined) {
      open.push({ m: [door - bay / 2 + 0.3, door + bay / 2 - 0.3], z: [0.05, Math.min(2.85, each - 0.35)], deep: 1.5, rows: [{ as: 'entry', size: [Math.min(2.2, bay - 1), 2.45], z: [0.1], m: [door] }] })
      bands.push({ m: [door - bay / 2, door + bay / 2], z: [Math.min(2.9, each - 0.3), Math.min(3.15, each - 0.05)], out: 1.7 })
    }
    const glassy = w.facing > 0.5
    rows.push({ as: 'fixed', size: [bay - 0.75, glassy ? 2.15 : 1.5], z: [glassy ? 0.4 : 1], m: middles.filter((m) => m !== door) })
    return { rows, open, bands }
  }
  if (make === 'civic') {
    const bays = Math.max(1, Math.round((long - 0.8) / 3.6))
    const middles = spread(0.4, long - 0.4, bays)
    const door = w.door !== undefined ? middles.reduce((p, m) => (Math.abs(m - w.door!) < Math.abs(p - w.door!) ? m : p)) : undefined
    if (door !== undefined) {
      rows.push({ as: 'entry', size: [1.9, 2.5], z: [0.1], m: [door] })
      if (w.low > 3.1) bands.push({ m: [door - 1.7, door + 1.7], z: [2.72, 2.92], out: 1.5 })
    }
    const wide = Math.min(1.5, long - 0.6)
    rows.push({ as: 'slider', size: [wide, Math.min(1.6, each - 1.4)], z: floors.map((z) => z + 0.85), m: middles.filter((m) => m !== door) })
    if (door !== undefined) rows.push({ as: 'slider', size: [wide, 1.6], z: floors.slice(1).map((z) => z + 0.85), m: [door] })
    return { rows, bands }
  }
  if (make === 'condo') {
    // Balconies one over another in bays, with a sliding door behind each, and a pair of windows between two bays.
    const n = Math.max(1, Math.round(long / 7.4)),
      share = long / n
    const wide = Math.min(4, share * 0.55)
    const stacked = !w.plain && long > 6 && Math.abs(w.facing) > 0.6 && b.look?.balconies !== false
    for (let k = 0; k < n; k++) {
      const flip = (k + salt) % 2 ? 1 : -1
      const m = share * (k + 0.5)
      if (stacked) {
        const c = m + flip * share * 0.18
        open.push({ m: [c - wide / 2, c + wide / 2], z: [floors[0], floors.at(-1)! + Math.min(2.45, each - 0.3)], deep: 1.6, floors: floors.slice(1), rail: 'bars', rows: [{ as: 'patio', size: [Math.min(2.4, wide - 0.7), 2.1], z: floors.map((z) => z + 0.05), m: [c] }] })
        if (share - wide > 2) rows.push({ as: 'slider', size: [Math.min(1.5, share - wide - 0.7), 1.45], z: floors.map((z) => z + 0.75), m: [m - flip * share * 0.3] })
      } else for (const at of share > 4.6 ? [m - share * 0.24, m + share * 0.24] : [m]) rows.push({ as: 'slider', size: [Math.min(1.4, long - 0.6), 1.45], z: floors.map((z) => z + 0.75), m: [at] })
    }
    if (w.door !== undefined && !stacked) rows.push({ as: 'entry', size: [1.8, 2.45], z: [0.1], m: [w.door] })
    return { rows, open, bal }
  }
  // Flats. A home of theirs is some seven meters of wall: a wide window to the living room, a narrower one to the bedroom, and a small
  // high one to the bath. They lie mirrored, home by home, so that two baths share a wall.
  const old = make === 'old flats'
  const as: Kind = old || (b.look?.built ?? 1965) < 1955 ? 'hung' : roll(3) < 0.6 ? 'awning' : 'slider'
  const n = Math.max(1, Math.round(long / 7.2)),
    share = long / n
  const sills = (up: number) => floors.map((z) => z + up)
  const ways: number[] = []
  // The way in: an opening in the wall between two homes, through both floors, with the doors on its two sides.
  if (w.door !== undefined && long > 7 && w.low > 2.6) {
    const m = n > 1 ? share * clamp(Math.round(w.door / share), 1, n - 1) : long / 2
    ways.push(m)
    const wide = old ? 1.7 : 2.3
    const top = old ? 2.55 : floors.at(-1)! + Math.min(2.3, each - 0.35)
    open.push({ m: [m - wide / 2, m + wide / 2], z: [0.05, top], deep: old ? 0.7 : 1.9, floors: old ? [] : floors.slice(1), rail: 'bars', rows: [{ as: 'door', size: [0.95, 2.1], z: old ? [0.1] : sills(0.02), m: [m] }] })
    if (old) bands.push({ m: [m - 1.25, m + 1.25], z: [2.65, 2.8], out: 0.75 })
  }
  const free = (m: number, wide: number) => m - wide / 2 > 0.3 && m + wide / 2 < long - 0.3 && ways.every((o) => Math.abs(m - o) > wide / 2 + 1.35)
  const put = (kind: Kind, m: number, wide: number, high: number, up: number, panes?: number) => {
    if (free(m, wide) && high > 0.4) rows.push({ as: kind, size: [wide, Math.min(high, each - up - 0.35)], z: sills(up), m: [m], panes })
  }
  if (long < 4.6) {
    put(as, long / 2, Math.min(old ? 0.95 : 1.1, long - 0.8), 1.25, 0.9)
    return { rows, open, bands }
  }
  for (let k = 0; k < n; k++) {
    const flip = (k + salt) % 2 ? 1 : -1
    const at = (part: number) => share * (k + 0.5) + flip * share * part
    if (old) {
      put(as, at(-0.3), 0.95, 1.45, 0.75)
      put(as, at(-0.05), 0.95, 1.45, 0.75)
      put(as, at(0.3), 0.95, 1.45, 0.75)
    } else {
      put(as, at(-0.24), Math.min(2.1, share * 0.3), 1.3, 0.85)
      put(as, at(0.13), 1.15, 1.1, 1.05)
      put(as, at(0.37), 0.6, 0.6, 1.55, 1)
      // A cooler set through the wall under some of the wide windows, unless the plant is seen on the roof.
      if (!cooled) for (const [i, z] of floors.entries()) if (roll(70 + salt, k * 4 + i) < 0.45 && free(at(-0.24), 1.4)) bands.push({ m: [at(-0.24) - 0.33, at(-0.24) + 0.33], z: [z + 0.32, z + 0.74], out: 0.3, tone: '#cfccc1' })
    }
  }
  // Balconies on record hang on the fronts that look to the street and away from it.
  if (!w.plain && b.look?.balconies && storeys > 1 && Math.abs(w.facing) > 0.6 && !ways.length) {
    for (let k = 0; k < n; k++) {
      const flip = (k + salt) % 2 ? 1 : -1
      const m = share * (k + 0.5) - flip * share * 0.24
      for (const row of rows) if (row.m[0] === m) Object.assign(row, { as: 'patio', size: [Math.min(1.9, row.size[0]), 2.1], z: [row.z[0], ...row.z.slice(1).map((z) => z - 0.8)] })
      bal.push({ m: [m - 1.4, m + 1.4], z: floors.slice(1), deep: 1.25, rail: 'bars' })
    }
  }
  return { rows, open, bands, bal }
}

const readings: Provenance = {
  source: 'USGS 3DEP lidar and County aerial photographs',
  date: '2025',
  confidence: 'interpreted',
  basis: 'Solid walls, open galleries, floors in the open and outside stairs were read off the lidar seen from the side and off the aerial photographs. Windows and doors are set as such buildings have them.',
}

/** The way a wall looks and its middle, on a building's own plan. */
function onPlan(plan: Plan, { a, b, long }: { a: XY; b: XY; long: number }): { out: Two; mid: Two } {
  const own = ([s, d]: XY): Two => {
    const [x, , z] = world(s, d, 0)
    const [dx, dz] = [x - plan.at[0], z - plan.at[1]]
    const u = dx * plan.u[0] + dz * plan.u[1]
    return [plan.flip === undefined ? u : plan.flip - u, dz * plan.u[0] - dx * plan.u[1]]
  }
  const mid: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const [p, q] = [own(mid), own([mid[0] + (b[1] - a[1]) / long, mid[1] - (b[0] - a[0]) / long])]
  return { out: [q[0] - p[0], q[1] - p[1]], mid: p }
}

/**
 * What stands and lies on the flat roofs of a larger building of which the pictures show no more than the roof: vent pipes, a fan or two and
 * where water has stood, laid out by rule from the building's id and marked estimated.
 */
function strew(t: Tools, b: SceneBuilding, roll: Roll) {
  const part = t.model.find((one) => one.name === 'Building • ' + b.id)
  if (!part) return
  const level = t.point(0, 0, 0)[1]
  type Flat = { tone: string; z: number; p: XY[]; size: number }
  const flats: Flat[] = []
  const all: { p: XY[]; z: number }[] = []
  for (const [tone, ...corner] of part.faces) {
    const c = corner.filter((q) => q !== undefined) as V[]
    const p = c.map((q) => street(q[0], q[2]) as XY)
    const size = Math.abs(p.reduce((n, [x, y], i) => n + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0)) / 2
    if (size < 0.05) continue
    const z = Math.max(...c.map((q) => q[1])) - level
    all.push({ p, z })
    if (z - Math.min(...c.map((q) => q[1])) + level < 0.05) flats.push({ tone, z, p, size })
  }
  const holds = (ring: XY[], [x, y]: XY) => {
    let hit = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > y !== ring[j][1] > y && x < ((ring[j][0] - ring[i][0]) * (y - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit
    return hit
  }
  // The levels of the roof, each with all its pieces; the lower ones may lie under a higher one.
  const levels: Flat[][] = []
  for (const one of flats) (levels.find((l) => Math.abs(l[0].z - one.z) < 0.06 && l[0].tone === one.tone) ?? levels[levels.push([]) - 1]).push(one)
  const units = t.model.find((one) => one.name === 'Roof units • ' + b.id)?.faces.flatMap(([, ...c]) => (c.filter((q) => q !== undefined) as V[]).map((q) => street(q[0], q[2]) as XY)) ?? []
  const [on, film] = [t.group('Roof fittings • ' + b.id), t.group('Roof film • ' + b.id)]
  on.part.from = film.part.from = { source: 'County aerial photograph', date: '2022-12', confidence: 'estimated', basis: 'Flat roofs of this size and age have pipes, a fan or two and stains where water stands. How many this one has and where they are was not read: they are laid out by rule.' }
  film.part.lay = 'paint'
  for (const [n, pieces] of levels.entries()) {
    const size = pieces.reduce((k, one) => k + one.size, 0)
    const { z, tone } = pieces[0]
    if (size < 60 || z < 2.2) continue
    const [xs, ys] = [0, 1].map((k) => pieces.flatMap((one) => one.p.map((q) => q[k])))
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const clear = (c: XY, r: number) =>
      [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dy]) => {
        const q: XY = [c[0] + dx, c[1] + dy]
        return pieces.some((one) => holds(one.p, q)) && !all.some((one) => one.z > z + 0.08 && holds(one.p, q))
      }) && !units.some((q) => Math.hypot(q[0] - c[0], q[1] - c[1]) < r + 0.3)
    const set: XY[] = []
    const place = (salt: number, r: number, apart: number): XY | undefined => {
      for (let i = 0; i < 24; i++) {
        const c: XY = [x0 + (x1 - x0) * roll(300 + salt + n * 40, i), y0 + (y1 - y0) * roll(500 + salt + n * 40, i)]
        if (clear(c, r) && !set.some((q) => Math.hypot(q[0] - c[0], q[1] - c[1]) < apart)) return set.push(c), c
      }
    }
    for (let i = 0; i < clamp(Math.round(size / 220), 1, 3); i++) {
      const c = place(i, 1.1, 5)
      if (c) exhaust(on, c, 0.28, z, z + 0.55)
    }
    for (let i = 0; i < clamp(Math.round(size / 70), 2, 9); i++) {
      const c = place(10 + i, 0.8, 1.6)
      if (c) stack(on, c, 0.065, z, z + 0.4)
    }
    for (let i = 0; i < clamp(Math.round(size / 160), 1, 5); i++) {
      const [long, wide] = [2.4 + 2.6 * roll(700 + n, i), 1.6 + 1.4 * roll(720 + n, i)]
      const c = place(24 + i, Math.max(long, wide) / 2 + 0.35, 1)
      if (c) blot(film, tone, shaded(tone, -0.17), c, long, wide, () => z, i + 1 + n, 14)
    }
  }
}

/** Fits a larger building's walls with what its kind has in them, or leaves the building to house.ts. */
export function furnishBlock(t: Tools, b: SceneBuilding, stretches: Stretch[], f: Fitting): Counts | undefined {
  const plan = plans[b.id]
  const make = makeOf(b)
  if (!plan && !make) return
  const roll = dice(b.id)
  const count: Counts = { windows: 0, doors: 0, garages: 0, balconies: 0 }
  const base = f.ground
  const built = b.look?.built ?? 1965
  const pick = (list: string[], salt: number) => list[Math.floor(roll(salt) * list.length)]
  const frame = plan?.frame ?? (make === 'office' ? pick([bronze, alloy, black], 1) : built < 1945 ? white : built < 1979 ? pick([alloy, alloy, white], 1) : pick([white, bronze, white], 1))
  const paint: Paint = {
    wall: f.wall,
    trim: f.trim,
    // Slabs and landings are concrete, painted with the walls where the trim is dark.
    slab: plan?.slab ?? (light(f.trim) > 0.5 ? shaded(f.trim, -0.06) : shaded(f.wall, 0.06)),
    rail: plan?.rail ?? (built > 1999 ? black : pick([white, white, black], 2)),
    frame,
    door: plan?.door ?? pick(styleOf(b).doors, 4),
  }
  // A plan's own places as places of the street model.
  const on = ([u, v]: Two): XY => {
    const k = plan!.flip === undefined ? u : plan!.flip - u
    return street(plan!.at[0] + plan!.u[0] * k - plan!.u[1] * v, plan!.at[1] + plan!.u[1] * k + plan!.u[0] * v) as XY
  }
  const lines = (plan?.fronts ?? []).map((one) => {
    const [p, q] = [on([one.line[0], one.line[1]]), on([one.line[2], one.line[3]])]
    const [a, c] = plan!.flip === undefined ? [p, q] : [q, p]
    const long = Math.hypot(c[0] - a[0], c[1] - a[1])
    return { one, a, c, long, ux: (c[0] - a[0]) / long, uy: (c[1] - a[1]) / long }
  })
  type Line = (typeof lines)[number]
  /** Where a wall lies along the line of a front, if it is a piece of that front. */
  const lies = (r: Run, { one, a, long, ux, uy }: Line) => {
    const [m0, m1] = [r.a, r.b].map((e) => (e[0] - a[0]) * ux + (e[1] - a[1]) * uy)
    const off = Math.max(...[r.a, r.b].map((e) => Math.abs((e[0] - a[0]) * uy - (e[1] - a[1]) * ux)))
    if (off > reach || (one.foot === undefined && one.top === undefined && r.upper)) return
    // A front that stands on a lower roof has nothing to do with the wall under that roof.
    if (one.foot !== undefined && (Math.max(r.za, r.zb) < base + one.foot + 1.2 || r.foot > base + one.foot + 1.5)) return
    // The wall of a parapet on the deck behind it is not a piece of it either.
    if (r.upper && one.foot === undefined && r.foot > base + one.top! - 1.5) return
    const size = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1])
    if (m1 - m0 < 0.9 * size || Math.min(m1, long) - Math.max(m0, 0) < 0.6 * (m1 - m0)) return size < reach && Math.min(m0, m1) > 0.3 && Math.max(m0, m1) < long - 0.3 ? 'step' : undefined
    return { r, m0, m1 }
  }
  // What a plan says of the walls under an eave is a gallery there, or a balcony. Where there is none the wall runs on.
  if (!plan) closeEaves(t.model.find((one) => one.name === 'Building • ' + b.id), b, f.wall)
  const taken = takeWalls(t, b, f.wall, base, (r) => lines.some((l) => (l.one.foot ?? l.one.top) !== undefined && lies(r, l)))
  const runs = taken ?? stretches.map((w): Run => ({ a: w.a, b: w.b, foot: base - 0.05, za: w.high, zb: w.high }))
  if (plan?.heads) {
    const part = t.model.find((one) => one.name === 'Building • ' + b.id)
    const over = t.point(0, 0, 0)[1] + base + plan.heads.from
    const { tone } = plan.heads
    if (part) {
      part.faces = part.faces.map((face): Face => {
        const [paint, ...c] = face
        const p = c.filter((q) => q !== undefined) as V[]
        return paint === f.wall && Math.max(...p.map((q) => q[1])) > over && Math.max(...p.map((q) => q[1])) - Math.min(...p.map((q) => q[1])) > 0.3 ? [tone, ...c] : face
      })
      if (part.finish?.[f.wall]) part.finish = { ...part.finish, [tone]: part.finish[f.wall] }
    }
  }
  const cooled = t.model.some((one) => one.name === 'Roof units • ' + b.id)
  const from = (z: number) => z - base
  /** How many floors a wall of this height has, and how high each is. */
  const floorsOf = (low: number) => {
    const storeys = clamp(Math.round((low - 0.1) / (make === 'office' ? 3.5 : make === 'deck' ? 3.1 : 2.85)), 1, Math.max(1, b.look?.storeys ?? b.storeys))
    return { storeys, each: Math.min(4.2, (low - 0.05) / storeys) }
  }
  // The fronts that were read. Each takes the place of the plain walls along its line, and their height.
  const covered = new Set<Run>()
  if (plan) {
    t.part.from = readings
    const foot = Math.min(base - 0.05, ...runs.map((r) => r.foot))
    for (const [n, { one, a, c, long, ...line }] of lines.entries()) {
      const crest: Crest = []
      const under: { r: Run; m0: number; m1: number }[] = []
      for (const r of runs) {
        const got = lies(r, { one, a, c, long, ...line })
        if (!got) continue
        // A step of the outline that lies across the line goes with it.
        covered.add(r)
        if (got !== 'step' && (one.top === undefined || from(Math.min(r.za, r.zb)) > one.top - 1)) under.push(got)
      }
      under.sort((g, h) => g.m0 - h.m0)
      // The front runs from the corner where the first of those walls begins to the one where the last ends, so that no slit is left there.
      const [first, last] = [under[0], under.at(-1)]
      const [ends, before]: [[XY, XY], number] = one.top !== undefined ? [[a, c], 0] : [[first && Math.abs(first.m0) < reach ? first.r.a : a, last && Math.abs(last.m1 - long) < reach ? last.r.b : c], first && Math.abs(first.m0) < reach ? first.m0 : 0]
      const wide = Math.hypot(ends[1][0] - ends[0][0], ends[1][1] - ends[0][1])
      for (const { r, m0, m1 } of under) {
        const lift = (m: number) => r.za + ((r.zb - r.za) * (m - m0)) / (m1 - m0)
        const [k0, k1] = [Math.max(before, m0), Math.min(before + wide, m1)]
        if (k1 > k0) crest.push([k0 - before, k1 - before, from(lift(k0)), from(lift(k1))])
      }
      // The top of the wall from end to end: what those walls had, and the least height where none was found.
      const plain = one.top ?? b.height.eave - 0.17
      const whole: Crest = []
      let far = 0
      for (const [m0, m1, z0, z1] of crest) {
        if (m1 < far + 0.05) continue
        if (one.top !== undefined && m0 > far + 0.05) whole.push([far, m0, plain, plain])
        whole.push([one.top !== undefined ? Math.max(far, m0) : far, m1, z0, z1])
        far = m1
      }
      if (!whole.length || (one.top !== undefined && far < wide - 0.05)) whole.push([far, wide, plain, plain])
      whole[whole.length - 1][1] = wide
      const [du, dv] = [one.line[2] - one.line[0], one.line[3] - one.line[1]]
      const along = (m: number) => (Math.abs(du) > 20 * Math.abs(dv) ? Math.abs(m - one.line[0]) : Math.abs(dv) > 20 * Math.abs(du) ? Math.abs(m - one.line[1]) : m)
      const place = (m: number) => (plan.flip === undefined ? along(m) : long - along(m)) - before
      const moved = <T extends { m: Two }>(o: T): T => ({ ...o, m: o.m.map(place).sort((g, h) => g - h) as Two })
      const turned = (r: Row): Row => ({ ...r, m: r.m.map(place) })
      const drawn = { ...one, rows: one.rows?.map(turned) ?? [], open: one.open?.map((o) => ({ ...moved(o), gap: o.gap && moved({ m: o.gap }).m, rows: o.rows?.map(turned) })), bal: one.bal?.map(moved), bands: one.bands?.map(moved) ?? [] }
      if (one.rule !== false) {
        const low = Math.min(...whole.map(([, , z0, z1]) => Math.min(z0, z1)))
        const more = low > 2.2 ? usual(make ?? 'flats', { long: wide, ...floorsOf(low), low, facing: 0, plain: true }, b, roll, 100 + n, cooled) : {}
        const shut = [...(one.bare ?? []).map((m) => moved({ m }).m), ...(drawn.bal ?? []).map((o) => o.m), ...drawn.rows.flatMap((r) => r.m.map((m): Two => [m - r.size[0] / 2 - 0.3, m + r.size[0] / 2 + 0.3])), ...(drawn.open ?? []).map((o): Two => [o.m[0] - 0.35, o.m[1] + 0.35])]
        const free = (l: number, r: number) => !shut.some((m) => r > m[0] && l < m[1])
        drawn.rows.push(...(more.rows ?? []).map((r) => ({ ...r, m: r.m.filter((m) => free(m - r.size[0] / 2, m + r.size[0] / 2)) })))
        drawn.bands.push(...(more.bands ?? []).filter((o) => free(o.m[0], o.m[1])))
      }
      elevation(t, ends[0], ends[1], under.some(({ r }) => !r.upper) ? foot : under.length ? Math.min(...under.map(({ r }) => r.foot)) : one.foot === undefined ? foot : base + one.foot, whole, base, drawn, paint, roll, 100 + n, count)
    }
    const corners = ([u0, v0, u1, v1]: Box) => [on([u0, v0]), on([u1, v0]), on([u1, v1]), on([u0, v1])]
    const toneOf = (tone?: string) => (tone === 'wall' ? paint.wall : tone === 'trim' ? paint.trim : (tone ?? paint.slab))
    for (const one of plan.slabs ?? []) {
      const [nw, ne, se, sw] = corners(one.at)
      const top = base + one.z
      const ring = round(one.ring?.map(on) ?? [nw, ne, se, sw])
      t.slab(toneOf(one.tone), ring, top - (one.thick ?? 0.2), top)
      for (let i = 1; i + 1 < ring.length; i++) t.quad(shaded(toneOf(one.tone), -0.15), ...([ring[0], ring[i + 1], ring[i]].map((q): V => [q[0], q[1], top - (one.thick ?? 0.2)]) as [V, V, V]))
      const edge: Record<string, [XY, XY]> = { n: [nw, ne], s: [sw, se], w: [nw, sw], e: [ne, se] }
      for (const side of one.rails ?? '') rail(t, [...edge[side][0], top], [...edge[side][1], top], one.as ?? 'bars', one.as === 'solid' ? paint.wall : paint.rail)
      for (const [u, v] of one.posts ?? []) t.slab(paint.trim, round(corners([u - 0.1, v - 0.1, u + 0.1, v + 0.1])), base - 0.05, top - 0.2)
      if (one.rails) count.balconies++
    }
    for (const one of plan.blocks ?? []) t.slab(toneOf(one.tone ?? 'wall'), round(corners(one.at)), base + one.z[0], base + one.z[1])
    const free = (s: Tools, one: Partition) => {
      const [z0, z1, y0 = z0, y1 = z1] = one.z
      const c = toneOf(one.tone ?? 'wall')
      const half = (one.thick ?? 0.2) / 2
      const pts = one.line.map(on)
      const total = pts.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0)
      const way = pts.slice(1).map((q, i): XY => [(q[0] - pts[i][0]) / Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), (q[1] - pts[i][1]) / Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])])
      // Its two sides meet in a miter at each corner.
      let far = 0
      const cuts = pts.map((q, i) => {
        if (i) far += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1])
        const [w0, w1] = [way[i - 1] ?? way[i], way[i] ?? way[i - 1]]
        const [mx, my] = [-(w0[1] + w1[1]), w0[0] + w1[0]]
        const k = half / Math.max(0.5, (mx * -w0[1] + my * w0[0]) / Math.hypot(mx, my)) / Math.hypot(mx, my)
        const [lo, hi] = [base + z0 + ((y0 - z0) * far) / total, base + z1 + ((y1 - z1) * far) / total]
        const at = (side: number, z: number): V => [q[0] + mx * k * side, q[1] + my * k * side, z]
        return { l0: at(-1, lo), l1: at(-1, hi), r0: at(1, lo), r1: at(1, hi) }
      })
      for (let i = 1; i < cuts.length; i++) {
        const [a, c2] = [cuts[i - 1], cuts[i]]
        const [ox, oy] = way[i - 1]
        facing(s, c, [a.l0, c2.l0, c2.l1, a.l1], [oy, -ox, 0])
        facing(s, c, [a.r0, c2.r0, c2.r1, a.r1], [-oy, ox, 0])
        facing(s, c, [a.l1, c2.l1, c2.r1, a.r1], [0, 0, 1])
      }
      for (const [end, [ox, oy], k] of [[cuts[0], way[0], -1], [cuts[cuts.length - 1], way[way.length - 1], 1]] as const) facing(s, c, [end.l0, end.r0, end.r1, end.l1], [ox * k, oy * k, 0])
    }
    for (const one of plan.walls ?? []) free(t, one)
    const length = (s: Tools, one: Bar) => {
      const c = toneOf(one.tone ?? 'trim')
      const place = (m: number, [n, z]: Two): V => [...on(one.along === 'u' ? [m, n] : [n, m]), base + z]
      const flat = ShapeUtils.triangulateShape(one.section.map(([n, z]) => new Vector2(n, z)), [])
      const turn = Math.sign(one.section.reduce((n, q, i) => n + q[0] * one.section[(i + 1) % one.section.length][1] - one.section[(i + 1) % one.section.length][0] * q[1], 0))
      const less = (p: V, q: V): V => [p[0] - q[0], p[1] - q[1], p[2] - q[2]]
      one.section.forEach((q, i) => {
        const r = one.section[(i + 1) % one.section.length]
        const up = ((q[0] - r[0]) * turn) / Math.hypot(r[0] - q[0], r[1] - q[1])
        if (one.slope) s.part.finish = { ...s.part.finish, [one.slope]: 'membrane' }
        facing(s, one.slope && up > 0.15 && up < 0.98 ? one.slope : c, [place(one.ends[0], q), place(one.ends[1], q), place(one.ends[1], r), place(one.ends[0], r)], less(place(0, [(r[1] - q[1]) * turn, (q[0] - r[0]) * turn]), place(0, [0, 0])))
      })
      for (const m of one.ends) for (const [i, j, k] of flat) s.quad(c, place(m, one.section[i]), place(m, one.section[j]), place(m, one.section[k]))
    }
    for (const one of plan.bars ?? []) length(t, one)
    for (const top of plan.tops ?? []) {
      const z = base + top.z
      const deck = deckUnder(t, b, z) ?? f.roof
      if (top.patches || top.stains) {
        // They lie on the roof as paint does, so that the two never fight for one plane.
        const film = t.group('Roof film • ' + b.id)
        film.part.from = readings
        film.part.lay = 'paint'
        for (const [i, { at, size, tone }] of (top.stains ?? []).entries()) blot(film, deck, tone ?? shaded(deck, -0.22), on(at), size[0], size[1], () => z, i + 1, 14)
        for (const { at, tone } of top.patches ?? []) film.quad(typeof tone === 'number' ? shaded(deck, tone) : tone, ...(round(corners(at)).map((q): V => [q[0], q[1], z + 0.016]) as [V, V, V, V]))
      }
      for (const { at, size = 0.8, up: [lo, hi] = [0.1, 1], tone = '#cfd0cb' } of top.fans ?? []) for (const q of at) puck(t, on(q), on([q[0] + 1, q[1]]), size, z + lo, z + hi, tone)
      for (const { at, up: [lo, hi], turn, fans } of top.packs ?? []) packaged(t, round(corners(at)), z + lo, z + hi, { turn, fans })
      for (const { path, wide, deep = 0.25, up: high = 0.3, tone = '#a9aca8' } of top.ducts ?? []) duct(t, path.map((q): V => [...on(q), z + high]), wide, deep, tone)
      for (const q of top.pipes ?? []) stack(t, on(q), 0.07, z, z + 0.42)
      for (const q of top.exhausts ?? []) exhaust(t, on(q), 0.3, z, z + 0.6)
    }
    if (plan.cars) {
      const s = t.group('Cars • ' + b.id)
      s.part.from = { ...readings, basis: 'They stood in these bays when the County took its photograph. Cars come and go: they are here for the scale and the life of the place.' }
      // Which way u runs, as a bearing: the cars are modeled in the scene's own meters.
      const way = (Math.atan2(plan.u[0], -plan.u[1]) * 180) / Math.PI
      for (const { at, nose, z, body, paint } of plan.cars) {
        const [x, , south] = world(...on(at), 0)
        standCar((p, q, r, hex) => s.quad(hex, ...([p, q, r].map(([e, up, d]): V => [...(street(e, d) as XY), up]) as [V, V, V])), x, south, base + z + 0.05, way + nose, body, paint)
      }
    }
    if (plan.yard) {
      const s = t.group(plan.yard.name + ' • ' + b.id)
      s.part.from = { ...readings, basis: plan.yard.read }
      for (const one of plan.yard.blocks ?? []) s.slab(toneOf(one.tone ?? 'wall'), round(corners(one.at)), base + one.z[0], base + one.z[1])
      for (const one of plan.yard.slabs ?? []) {
        const ring = round(one.ring?.map(on) ?? corners(one.at))
        s.slab(toneOf(one.tone), ring, base + one.z - (one.thick ?? 0.2), base + one.z)
        if (one.z > 1.8) for (let i = 1; i + 1 < ring.length; i++) s.quad(shaded(toneOf(one.tone), -0.2), ...([ring[0], ring[i + 1], ring[i]].map((q): V => [q[0], q[1], base + one.z - (one.thick ?? 0.2)]) as [V, V, V]))
      }
      for (const one of plan.yard.walls ?? []) free(s, one)
      for (const one of plan.yard.bars ?? []) length(s, one)
      for (const one of plan.yard.boats ?? []) boat(s, (m, n) => { const a = (one.bow * Math.PI) / 180; return on([one.at[0] + m * Math.cos(a) - n * Math.sin(a), one.at[1] + m * Math.sin(a) + n * Math.cos(a)]) }, one, base + one.z)
    }
    for (const one of plan.flights ?? []) flight(t, on(one.from), on(one.to), base + one.z[0], base + one.z[1], one.wide, paint, one.rail ?? 'bars')
  }
  // The rest, wall by wall.
  const front = b.look?.front === undefined ? undefined : toward(b, b.look.front)
  const rest = sheets(runs.filter((r) => !covered.has(r) && !r.upper)).map((s) => {
    const out: XY = [(s.b[1] - s.a[1]) / s.long, -(s.b[0] - s.a[0]) / s.long]
    const beside = (k: number): XY => [s.a[0] + (s.b[0] - s.a[0]) * k + out[0] * 0.9, s.a[1] + (s.b[1] - s.a[1]) * k + out[1] * 0.9]
    return { s, facing: front ? out[0] * front[0] + out[1] * front[1] : 0, shut: !!f.against && [0.15, 0.5, 0.85].filter((k) => f.against!(beside(k))).length >= 2 }
  })
  // The way in is where a walk is seen to end, or in the middle of the longest wall toward the street.
  const off = ({ s }: (typeof rest)[number], p: XY) => {
    const m = clamp(((p[0] - s.a[0]) * (s.b[0] - s.a[0]) + (p[1] - s.a[1]) * (s.b[1] - s.a[1])) / s.long, 0, s.long)
    return { m, far: Math.hypot(s.a[0] + ((s.b[0] - s.a[0]) * m) / s.long - p[0], s.a[1] + ((s.b[1] - s.a[1]) * m) / s.long - p[1]) }
  }
  const able = rest.filter((w) => !w.shut && w.s.long > 3.2 && from(w.s.low) > 2.7)
  const led = f.path && able.filter((w) => off(w, f.path!).far < 3).sort((p, q) => off(p, f.path!).far - off(q, f.path!).far)[0]
  const entry = plan ? undefined : (led ?? able.sort((p, q) => q.s.long * (0.4 + Math.max(0, q.facing)) - p.s.long * (0.4 + Math.max(0, p.facing)))[0])
  for (const [n, w] of rest.entries()) {
    const low = from(w.s.low)
    const { storeys, each } = floorsOf(low)
    const crest = w.s.crest.map(([m0, m1, z0, z1]): Crest[number] => [m0, m1, from(z0), from(z1)])
    const what = w.shut || low < 2.1 ? {} : plan?.other ? plan.other({ long: w.s.long, low, ...onPlan(plan, w.s) }) : usual(make ?? 'flats', { long: w.s.long, low, storeys, each, facing: w.facing, plain: !!plan, door: w === entry ? (led ? off(w, f.path!).m : w.s.long / 2) : undefined }, b, roll, n, cooled)
    if (what) elevation(t, w.s.a, w.s.b, w.s.foot, crest, base, what, paint, roll, n, count)
  }
  if (!plan?.tops && make !== 'deck') strew(t, b, roll)
  return count
}

const doors = (z: number[], m: number[]): Row => ({ as: 'door', size: [0.92, 2.08], z, m })
const one = (as: Kind, wide: number, high: number, z: number[], m: number[]): Row => ({ as, size: [wide, high], z, m })
const seen = 'USGS lidar of January 2025 seen from the side, County aerial of 2023'

/**
 * Two storeys round a court, a design of about 1964 that stands five times on the island, twice as its own mirror image. The two wings
 * reach to the street with plain ends. In the court, at both ends and behind, the wall lies open through both floors to a landing with
 * the doors on it, and a straight stair climbs to each along the wall.
 */
const aroundCourt = (at: Two, u: Two, flip?: number, more?: Partial<Plan>): Plan => ({
  at,
  u,
  flip,
  ...more,
  read: seen,
  fronts: [
    { line: [20.95, 1.75, 0.95, 1.75], bare: [[10.3, 14.6]], open: [{ m: [4.75, 12.05], z: [0.05, 5.4], deep: 1.9, floors: [3.15], rows: [doors([0.05, 3.17], [6.1, 10.9]), one('awning', 1.1, 1, [1.1, 4.2], [8.5])] }] },
    { line: [0.95, 43.65, 20.95, 43.65], bare: [[10.3, 14.6]], open: [{ m: [4.75, 12.05], z: [0.05, 5.4], deep: 1.9, floors: [3.15], rows: [doors([0.05, 3.17], [6.1, 10.9]), one('awning', 1.1, 1, [1.1, 4.2], [8.5])] }] },
    { line: [0.95, 1.75, 0.95, 12.45] },
    { line: [0.95, 32.95, 0.95, 43.65] },
    { line: [10.2, 14.25, 10.2, 31.15], rule: false, rows: [one('awning', 1.5, 1.35, [0.95, 4], [22.6])], open: ([[14.4, 18.8, 16.4], [26.4, 30.95, 29]] as const).map(([l, r, stair]): Open => ({ m: [l, r], z: [0.05, 5.4], deep: 1.7, floors: [3.12], rail: 'bars', gap: [stair - 0.6, stair + 0.6], rows: [doors([0.05, 3.14], [l + 0.9, r - 0.9])] })) },
    {
      line: [20.95, 43.65, 20.95, 1.75],
      bare: [[2, 6.4], [39, 43.2]],
      open: [
        ...([[6.35, 8.85], [36.9, 39.1]] as Two[]).map((m): Open => ({ m, z: [0.05, 5.4], deep: 1.5, floors: [3.12], rows: [doors([0.05, 3.14], [(m[0] + m[1]) / 2])] })),
        { m: [19.5, 26.1], z: [0.05, 5.4], deep: 1.6, floors: [3.12], rail: 'bars', posts: 1, rows: [doors([0.05, 3.14], [20.7, 24.9]), one('awning', 1, 1, [1.1, 4.2], [22.8])] },
      ],
    },
  ],
  slabs: [
    { at: [4.6, 0.5, 10.3, 1.75], z: 3.15, rails: 'nw' },
    { at: [4.6, 43.65, 10.3, 44.9], z: 3.15, rails: 'sw' },
    { at: [20.95, 6.35, 22.05, 8.5], z: 3.12, rails: 'es' },
    { at: [20.95, 36.9, 22.05, 39.05], z: 3.12, rails: 'en' },
  ],
  flights: [
    { from: [14.4, 1.12], to: [10.3, 1.12], z: [0, 3.15], wide: 1.1 },
    { from: [14.4, 44.28], to: [10.3, 44.28], z: [0, 3.15], wide: 1.1 },
    { from: [5.4, 16.4], to: [10.2, 16.4], z: [0, 3.12], wide: 1.1 },
    { from: [5.4, 29], to: [10.2, 29], z: [0, 3.12], wide: 1.1 },
    { from: [21.5, 2.2], to: [21.5, 6.35], z: [0, 3.12], wide: 1 },
    { from: [21.5, 43.2], to: [21.5, 39.05], z: [0, 3.12], wide: 1 },
  ],
})

const medicalFloors = [5.3, 8.45, 11.6, 14.75, 17.95, 21.1]
/** A long side of the medical building. */
const medicalSide = {
  rule: false as const,
  rows: [{ as: 'fixed', size: [7.35, 1.85], z: medicalFloors.map((z) => z + 1.05), m: [5.45, 13.6, 21.5], panes: 6, deep: 0.12 }] satisfies Row[],
  open: [{ m: [1.55, 25.55], z: [0.05, 4.75], deep: 3.6, curb: 0.55, back: '#4a4a47', rows: [{ as: 'fixed', size: [6.8, 3], z: [0.75], m: [5.45, 13.6, 21.5], panes: 5 }] }] satisfies Open[],
  bands: [
    ...medicalFloors.map((z): Band => ({ m: [1.3, 25.8], z: [z - 0.55, z + 0.95], out: 0.02, tone: '#dcdcd6' })),
    ...medicalFloors.flatMap((z) => ([[1.75, 9.15], [10.05, 17.25], [18.05, 25.35]] as Two[]).map((m): Band => ({ m, z: [z - 0.1, z + 0.06], out: 1.4, tone: 'trim' }))),
    ...[1.5, 9.6, 17.65, 25.55].map((m): Band => ({ m: [m - 0.2, m + 0.2], z: [0, 24.4], out: 0.42, tone: '#f2f0ea' })),
  ],
}
/** An end of it: two fields of precast panels, four wide and each two floors high, in a white frame, and the strip between them. */
const medicalEnd = ([l, r]: Two) => ({
  rule: false as const,
  open: [{ m: [1.7, 25.3], z: [0.05, 4.75], deep: 3, floors: [3.6], back: '#4a4a47', rows: [{ as: 'fixed', size: [5.6, 2.3], z: [0.6], m: [5, 21.8], panes: 4 }, one('entry', 2.6, 2.5, [0.08], [13.4])] }] satisfies Open[],
  bands: [
    { m: [l, r], z: [5, 24.2], out: 1.25, tone: '#eceae4' },
    { m: [1.4, 1.75], z: [4.8, 24.4], out: 0.1, tone: '#eceae4' },
    { m: [25.25, 25.6], z: [4.8, 24.4], out: 0.1, tone: '#eceae4' },
    { m: [1.4, 25.6], z: [4.75, 5.05], out: 0.1, tone: '#eceae4' },
    { m: [1.4, 25.6], z: [24, 24.4], out: 0.1, tone: '#eceae4' },
    ...([[1.75, l], [r, 25.25]] as Two[]).flatMap(([p, q]): Band[] => [...[1, 2, 3].map((k): Band => ({ m: [p + ((q - p) * k) / 4 - 0.04, p + ((q - p) * k) / 4 + 0.04], z: [5.05, 24], out: 0.015, tone: '#7f7669' })), ...[11.4, 17.7].map((z): Band => ({ m: [p, q], z: [z - 0.04, z + 0.04], out: 0.015, tone: '#7f7669' }))]),
  ] satisfies Band[],
})
/** A lounger on a terrace: a white bed and its raised back, by the middle of its head, the bed running from there toward `foot` (1 or -1) along `along`. */
const lounger = (u: number, v: number, along: 'u' | 'v', foot: 1 | -1, tone = '#f7f4ed'): Block[] =>
  ([[0, 1.9, 0.24, 0.36], [0, 0.6, 0.36, 0.72]] as const).map(([m, n, lo, hi]) => ({ at: along === 'u' ? [Math.min(u + m * foot, u + n * foot), v - 0.33, Math.max(u + m * foot, u + n * foot), v + 0.33] : [u - 0.33, Math.min(v + m * foot, v + n * foot), u + 0.33, Math.max(v + m * foot, v + n * foot)], z: [lo, hi], tone }))
/** A couch or an armchair: its frame with a back on one side, and dark cushions. */
const couch = ([u0, v0, u1, v1]: Box, back: 'n' | 's' | 'w' | 'e'): Block[] => [
  { at: [u0, v0, u1, v1], z: [0.1, 0.4], tone: '#4e5468' },
  { at: back === 'n' ? [u0, v0, u1, v0 + 0.2] : back === 's' ? [u0, v1 - 0.2, u1, v1] : back === 'w' ? [u0, v0, u0 + 0.2, v1] : [u1 - 0.2, v0, u1, v1], z: [0.1, 0.74], tone: '#e4dfd3' },
]
/** A table with four chairs drawn up to it. */
const dining = (u: number, v: number, wide = 1.5): Block[] => [
  { at: [u - wide / 2, v - 0.45, u + wide / 2, v + 0.45], z: [0.68, 0.75], tone: '#c6b79e' },
  { at: [u - 0.09, v - 0.09, u + 0.09, v + 0.09], z: [0, 0.68], tone: '#a79a83' },
  ...([[-0.4, -0.8], [0.4, -0.8], [-0.4, 0.8], [0.4, 0.8]] as Two[]).map(([m, n]): Block => ({ at: [u + m - 0.24, v + n - 0.24, u + m + 0.24, v + n + 0.24], z: [0, 0.46], tone: '#d9d2c4' })),
]
/** A planter of white masonry with low green in it. */
const planter = ([u0, v0, u1, v1]: Box, high: number, green = 0.35): Block[] => [
  { at: [u0, v0, u1, v1], z: [0, high], tone: '#f2eee4' },
  { at: [u0 + 0.16, v0 + 0.16, u1 - 0.16, v1 - 0.16], z: [high, high + green], tone: '#63793f' },
]
const towerFloors = [6.4, 9.1, 11.85, 14.55, 17.2, 19.8, 22.45, 25.1]
/** The salmon pink of its stair towers and of the band round its roof, in the photograph from Bayshore. */
const salmon = '#d6ad9e'
/** A gallery of the tower at the bridge along one piece of its outline: floors with a rail of thin bars, and a door and a wide window to each home behind it. */
const towerGallery = (line: Box, m0: number, m1: number, homes: number): Front => {
  const at = spread(m0 + 0.15, m1 - 0.15, homes)
  const z = [3.5, ...towerFloors.map((f) => f + 0.03)]
  return { line, foot: 3.3, rule: false, bands: [{ m: [m0, m1], z: [27.62, 28.67], out: 0.03, tone: salmon }], open: [{ m: [m0 + 0.06, m1 - 0.06], z: [3.45, 27.5], deep: 1.6, floors: towerFloors, rail: 'pale', back: '#cfc7ba', rows: m1 - m0 < 2.4 ? [doors(z, at)] : [doors(z, at.map((m) => m - (m1 - m0) / homes / 2 + 0.75)), one('slider', Math.min(1.9, (m1 - m0) / homes - 1.8), 1.35, z.map((f) => f + 0.78), at.map((m) => m + 0.62))] }] }
}
/** One of its three fronts to the water: balconies the whole width of each floor, deep in shade between white slabs, with white piers between the homes. */
const towerFront = (u: number, v0: number, v1: number, piers: number[]): Front => ({
  line: [u, v0, u, v1],
  foot: 3.3,
  rule: false,
  open: [v0 + 0.12, ...piers, v1 - 0.12].flatMap((l, i, all): Open[] => {
    const r = all[i + 1]
    if (r === undefined) return []
    const [p, q] = [l + 0.12, r - 0.12]
    return [{ m: [p, q], z: [3.45, 27.4], deep: 2, floors: towerFloors, rail: 'pale', back: '#746f67', rows: [{ as: 'patio', size: [3.5, 2.25], z: [3.5, ...towerFloors.map((z) => z + 0.03)], m: spread(p, q, Math.max(1, Math.floor((q - p) / 4))), panes: 3 }] }]
  }),
  bands: [
    ...[v0 + 0.12, ...piers, v1 - 0.12].map((m): Band => ({ m: [m - 0.13, m + 0.13], z: [3.3, 27.62], out: 0.08, tone: '#f3f1eb' })),
    { m: [v0, v1], z: [27.36, 27.64], out: 0.08, tone: '#f3f1eb' },
    { m: [v0, v1], z: [27.64, 28.67], out: 0.03, tone: salmon },
  ],
})
const slabFloors = [5.05, 7.9, 10.75, 13.65, 16.5, 19.4, 22.6]
const slabBays: Two[] = [[2.6, 5.4], [8, 14.6], [17, 23], [25.4, 32.4], [34.5, 41], [43.4, 49.6], [52.2, 55]]
/** The balconies of one bay of the slab in the park, floor over floor. */
const slabBay = ([l, r]: Two): Open => ({ m: [l, r], z: [5, 25.4], deep: 1.5, floors: slabFloors, rail: 'solid', high: 0.7, back: '#8f897d', rows: [{ as: 'patio', size: [Math.min(3.4, r - l - 0.6), 2.2], z: slabFloors.map((z) => z + 0.03), m: [(l + r) / 2], panes: 3 }] })
/** The roof frame of that slab, bay by bay: slotted, closed with a slab, and the ribs between the bays. The last figure is whether a bay is on the south edge. */
const slots: [l: number, r: number, south: boolean][] = [[2.4, 5.5, true], [11, 14.3, true], [19.9, 23.2, true], [28.9, 32.1, true], [38, 41, true], [46.8, 49.9, true], [7.7, 11, false], [34.1, 37.4, false], [42.9, 46.5, false], [51.8, 55.2, false]]
const closed: typeof slots = [[7.6, 11, true], [16.4, 19.9, true], [25.3, 28.9, true], [34.2, 38, true], [42.9, 46.8, true], [51.8, 55.4, true], [2.4, 5.6, false], [11, 14.4, false], [28.6, 32.2, false], [37.4, 41, false], [46.5, 49.8, false]]
const ribs = [...slots, ...closed].flatMap(([l, r, south]): [number, boolean][] => [[l, south], [r, south]])
/** Open ground under a building that stands on columns. */
const under = (m: Two): Open => ({ m, z: [0.05, 4.7], deep: 4.5, back: '#6b665b', posts: Math.max(1, Math.round((m[1] - m[0]) / 6.4) - 1), post: 0.62, pier: '#e4dfd2', rows: [{ as: 'fixed', size: [3, 2.3], z: [0.2], m: spread(m[0], m[1], Math.max(1, Math.round((m[1] - m[0]) / 7.5))), panes: 3 }] })
/** A pale awning over a window of the upper floor. */
const awning = (m: number): Band => ({ m: [m - 0.8, m + 0.8], z: [7, 7.18], out: 0.85, tone: '#a9c4bd' })
/** The door of a garage for two cars, closed. */
const car = (m: number): Row => ({ as: 'door', size: [4.8, 2.35], z: [0.04], m: [m], color: '#cfcec8' })
/** The foot of each stair of the pair of 1972 as an opening, and the box that stands forward over it. */
const stairs = (ways: Two[]) => ({
  bare: ways.map(([l, r]): Two => [l - 0.2, r + 0.2]),
  open: ways.map(([l, r]): Open => ({ m: [l + 0.15, r - 0.15], z: [0.05, 2.5], deep: 1.6, rows: [doors([0.05], r - l > 2.2 ? [l + 0.75, r - 0.75] : [(l + r) / 2])] })),
  bands: ways.map((m): Band => ({ m, z: [3.55, 4.6], out: 0.9, tone: 'wall' })),
})
/** The white of the screen along the roof of the block by the park, steel, and the two platforms for its machines. */
const [screen, screenBack, steel] = ['#f2efe7', '#fcfaf4', '#9da19f']
const platforms: Box[] = [[24.5, 8.5, 31.5, 13.2], [49, 10.8, 57, 14]]
const parkFloors = [2.85, 5.55, 8.25, 10.95, 13.65]
const parkBay = ([l, r]: Two): Open => ({ m: [l, r], z: [2.8, 15.9], deep: 1.4, floors: parkFloors, rail: 'solid', high: 0.88, rows: [{ as: 'patio', size: [2.4, 2.1], z: parkFloors.map((z) => z + 0.03), m: spread(l, r, Math.max(1, Math.round((r - l) / 4.2))) }] })
const carsUnder = ([l, r]: Two): Open => ({ m: [l, r], z: [0.05, 2.45], deep: 5, posts: Math.max(0, Math.round((r - l) / 6) - 1), post: 0.4, back: night })
const seawallFloors = [3.1, 6.2, 9.3, 12.45]
/** A corner or a bay of open porches, one over another, over the parking. */
const porches = ([l, r]: Two, posts: number): Open => ({ m: [l, r], z: [3.75, 15], deep: 1.7, floors: [3.95, 7.75, 11.65], rail: 'bars', posts, post: 0.34, rows: [{ as: 'patio', size: [2.6, 2.4], z: [3.98, 7.78, 11.68], m: spread(l, r, Math.max(1, Math.round((r - l) / 4))), panes: 3 }] })
/** A long side of the block with the way through: two stacks of balconies, the way, and the windows between, each with a sill and a head that stand forward. */
/** The openings of the parking on a closed ground floor. No picture shows it: they are what such floors have, and estimated. */
const airing = (...m: number[]): Row => ({ as: 'louver', size: [1.9, 0.95], z: [1.75], m })
const courtSide = (one_: Two, two: Two, way: Two, windows: number[], small: number[]) => ({
  open: [{ m: way, z: [0.05, 3.35], deep: 6, back: night }] satisfies Open[],
  bal: [one_, two].map((m): Bal => ({ m, z: [3.95, 7.75, 11.65], deep: 1.35, rail: 'bars', fins: true })),
  rows: [
    { as: 'patio', size: [2.8, 2.4], z: [3.98, 7.78, 11.68], m: [one_, two].map(([l, r]) => (l + r) / 2), panes: 3 },
    { as: 'slider', size: [1.35, 1.7], z: [4.75, 8.55, 12.45], m: windows },
    { as: 'slider', size: [1.2, 1.5], z: [4.85, 8.65, 12.55], m: small },
    airing(...spread(Math.min(one_[0], two[0]) - 3, way[0] - 0.8, 3), ...spread(way[1] + 0.8, Math.max(one_[1], two[1]) + 3, 3)),
  ] satisfies Row[],
  bands: windows.flatMap((m) => [4.75, 8.55, 12.45].flatMap((z): Band[] => [{ m: [m - 0.8, m + 0.8], z: [z - 0.22, z - 0.04], out: 0.3, tone: 'trim' }, { m: [m - 0.8, m + 0.8], z: [z + 1.74, z + 1.9], out: 0.22, tone: 'trim' }])),
})

/** The buildings whose fronts were read. */
export const plans: Record<string, Plan> = {
  'city-252762': aroundCourt([440.15, -362.16], [0.89959, -0.43673], undefined, {
    // The pipes and the stains lie where the aerial has them.
    tops: [
      {
        z: 5.83,
        pipes: [[12, 2.5], [13.3, 4.5], [5.3, 6.5], [5.5, 7.7], [15.8, 8.3], [14.5, 9.3], [18.1, 13.3], [19.7, 14.5], [18.1, 23.2], [16, 25.8], [18.1, 24.6], [19.7, 31.2], [14.5, 36.4], [15.5, 37.5], [5.4, 37.8], [5.3, 38.8], [13.2, 41.8], [12, 43]],
        stains: ([[4, 9.6, 5, 4.4, '#77776f'], [5, 5.4, 4.2, 3.4], [13.4, 21, 3.6, 4], [16.6, 18, 2.6, 3.4], [17, 24, 3, 4.4], [13.5, 31, 1.4, 3, '#83837b'], [12.6, 36, 3.2, 2.4], [5, 41.3, 3.4, 2.8, '#77776f'], [5, 36.2, 4, 2.8], [18, 40.6, 3, 2.4]] as [number, number, number, number, string?][]).map(([u, v, a, c, tone]) => ({ at: [u, v] as Two, size: [a, c] as Two, tone })),
      },
    ],
  }),
  'city-211604': aroundCourt([413.59, -417.05], [0.89799, -0.44001]),
  'city-374847': aroundCourt([356.78, -338.67], [0.8996, -0.43671]),
  'city-289206': aroundCourt([417.87, -300.54], [0.90127, -0.43325], 21.6),
  'city-337900': aroundCourt([391.2, -355.37], [0.89973, -0.43644], 21.6, {
    tops: [{ z: 5.81, pipes: [[6.2, 8.6], [7.3, 7.9], [15.6, 8.8], [18.9, 12.9], [15.2, 38.2], [6, 36.9]], exhausts: [[7.1, 8.4], [6.2, 38.6], [15.6, 37.5]], stains: [{ at: [19, 33.4], size: [2.1, 1.1], tone: '#3a3733' }, { at: [5.8, 34], size: [6, 4.4] }, { at: [14, 22], size: [4, 6] }, { at: [8, 5.4], size: [6, 3] }] }],
    // What stands round the pool that the homes on both sides of it share.
    yard: {
      name: 'By the pool',
      read: 'County aerial of December 2022: the shelter, the tables under their umbrellas and the chairs lie where it shows them. How high they are is estimated.',
      blocks: [
        ...([[12.6, 46.1], [11.1, 46.1], [9.7, 46.1], [8.2, 46.1], [4.7, 46.3], [13.1, 58.6], [11.5, 58.6], [9.8, 58.6], [8.1, 58.6], [6.4, 58.6]] as Two[]).flatMap(([u, v]): Block[] => [{ at: [u - 0.32, v, u + 0.32, v + 1.75], z: [0.22, 0.36], tone: '#f1efe8' }, { at: [u - 0.32, v > 50 ? v + 1.45 : v, u + 0.32, v > 50 ? v + 1.8 : v + 0.35], z: [0.3, 0.78], tone: '#f1efe8' }]),
        ...([[1.4, 51.2], [3.2, 51.2], [1.4, 55.1], [3.2, 55.1], [21.4, 57.9], [26.1, 57.9], [21.4, 60.3], [26.1, 60.3]] as Two[]).map(([u, v]): Block => ({ at: [u - 0.07, v - 0.07, u + 0.07, v + 0.07], z: [0, 2.35], tone: '#d8d3c6' })),
        ...([[23.6, 47.6], [2.4, 47.5], [3.3, 58], [23.3, 58.7]] as Two[]).flatMap(([u, v]): Block[] => [{ at: [u - 0.03, v - 0.03, u + 0.03, v + 0.03], z: [0, 2.3], tone: '#8f8b82' }, { at: [u - 0.5, v - 0.5, u + 0.5, v + 0.5], z: [0.66, 0.72], tone: '#eeebe2' }]),
      ],
      slabs: [
        ...([[23.6, 47.6], [2.4, 47.5], [3.3, 58]] as Two[]).map(([u, v]): Slab => ({ at: [u - 1.1, v - 1.1, u + 1.1, v + 1.1], ring: Array.from({ length: 8 }, (_, i): Two => [u + 1.1 * Math.cos((i * Math.PI) / 4), v + 1.1 * Math.sin((i * Math.PI) / 4)]), z: 2.25, thick: 0.14, tone: '#efece3' })),
        { at: [21.2, 57.7, 26.3, 60.5], z: 2.5, thick: 0.14, tone: '#8b8880' },
      ],
      bars: [{ along: 'v', ends: [50.9, 55.4], section: [[1.05, 2.3], [3.55, 2.3], [2.3, 3.2]], tone: '#a3a097' }],
    },
  }),
  // Half of that design, of 1960, with its court to the east and a gallery along the whole west side.
  'city-272413': {
    at: [371.82, -395.96],
    u: [0.9048, -0.4259],
    read: seen,
    fronts: [
      { line: [0.6, 0.6, 0.6, 27.7], open: [{ m: [3.6, 24], z: [2.75, 5.5], deep: 1.4, floors: [2.98], rail: 'bars', posts: 4, post: 0.14, rows: [doors([3], [5, 9.6, 13.4, 18, 22.4]), one('awning', 1.7, 1.2, [3.95], [7.2, 11.5, 15.7, 20.2])] }, { m: [3.6, 10.2], z: [0.05, 2.6], deep: 1.4, posts: 1, post: 0.14, rows: [doors([0.05], [5, 9.3]), one('awning', 1.7, 1.2, [1], [7.2])] }, { m: [15.2, 24], z: [0.05, 2.6], deep: 1.4, posts: 1, post: 0.14, rows: [doors([0.05], [16.4, 22.4]), one('awning', 1.7, 1.2, [1], [18.4, 20.6])] }] },
    ],
  },
  // The block of two homes of 1969 beside it, on two floors under one level roof. The County's record gives it an attached garage for two cars, and a car
  // stands across its street end in the aerial, so the garage opens on the alley at the back. Its windows are those of its neighbor, and an estimate.
  'city-323279': {
    at: [380.16, -367.24],
    u: [0.8964, -0.4438],
    read: seen,
    fronts: [
      { line: [25.75, 13.44, 25.75, 3.25], rule: false, rows: [one('awning', 1.7, 1.2, [0.95, 3.75], [5.2, 8.35, 11.5])] },
      { line: [0.3, 13.44, 25.75, 13.44], rule: false, rows: [one('awning', 1.7, 1.2, [0.95, 3.75], [3.4, 7, 19.2, 22.8]), one('awning', 1.7, 1.2, [3.75], [10.6, 15.6]), doors([0.05], [11.2, 15])], bands: [{ m: [10.3, 15.9], z: [2.45, 2.6], out: 0.95 }] },
      { line: [0.3, 0.3, 0.3, 13.44], rule: false, rows: [car(9.4), one('awning', 1.7, 1.2, [3.75], [3.2, 6.9, 10.6]), one('awning', 1.7, 1.2, [0.95], [3.2])] },
      { line: [25.75, 3.25, 8.75, 3.25], rule: false, rows: [one('awning', 1.7, 1.2, [0.95, 3.75], [11.4, 15.2, 19.4, 23.2])] },
      { line: [8.75, 0.3, 0.3, 0.3], rule: false, rows: [one('awning', 1.5, 1.2, [0.95, 3.75], [2.6, 6.4])] },
    ],
  },
  // The same half turned round, of 1971. A passage runs through it at both ends of the back, under the floor above.
  'city-382825': {
    at: [350.44, -548.01],
    u: [0.9048, -0.4259],
    read: seen,
    fronts: [
      { line: [20.7, 27.2, 20.7, 0.9], open: [{ m: [1, 2.3], z: [0.05, 2.6], deep: 3, back: night }, { m: [25.8, 27.1], z: [0.05, 2.6], deep: 3, back: night }] },
      { line: [10.6, 9.2, 10.6, 18.9], rule: false, rows: [one('awning', 1.5, 1.3, [0.95, 3.95], [14.05])], open: ([[9.3, 12.2], [15.9, 18.8]] as Two[]).map((m): Open => ({ m, z: [0.05, 5.1], deep: 1.4, floors: [3], rail: 'bars', rows: [doors([0.05, 3.02], [(m[0] + m[1]) / 2])] })) },
    ],
  },
  // A house of flats of 1972 along the street, two stories under one flat roof. The lidar finds a board standing round the front half of that roof: 0.4 meters
  // over it before the two ends, a little lower where the front lies back, and 0.85 before the middle bay.
  'city-89147': {
    at: [511.24, -635.44],
    u: [0.9047, -0.4261],
    read: seen,
    fronts: [
      { line: [12, 8.4, 12, 19.8], rule: false, rows: [doors([0.05], [9.6, 18.6]), one('slider', 1.8, 1.35, [0.9, 3.85], [12, 16.2])] },
      { line: [2.2, 6.9, 8.9, 6.9], rows: [doors([3], [8.3])] },
      { line: [8.9, 21.3, 2.2, 21.3], rows: [doors([3], [8.3])] },
    ],
    flights: [
      { from: [5.6, 11.6], to: [7.7, 11.6], z: [0, 1.2], wide: 1.1 },
      { from: [8.3, 11.05], to: [8.3, 8.4], z: [1.2, 3], wide: 1.1 },
      { from: [5.6, 16.6], to: [7.7, 16.6], z: [0, 1.2], wide: 1.1 },
      { from: [8.3, 17.15], to: [8.3, 19.8], z: [1.2, 3], wide: 1.1 },
    ],
    slabs: [
      { at: [7.7, 11.05, 8.9, 12.2], z: 1.2, thick: 1.2, rails: 'e' },
      { at: [7.7, 16, 8.9, 17.15], z: 1.2, thick: 1.2, rails: 'e' },
      { at: [7.7, 6.9, 8.9, 8.4], z: 3, rails: 'we' },
      { at: [7.7, 19.8, 8.9, 21.3], z: 3, rails: 'we' },
    ],
    blocks: [{ at: [3.05, 6.9, 3.25, 12.6], z: [0, 1.5] }, { at: [3.05, 15.4, 3.25, 21.3], z: [0, 1.5] }],
  },
  // A slab of flats seventy meters long, of 1968. Solid blocks with sash windows stand between galleries of three posts on both long
  // sides, and a stair runs straight out from the middle of each gallery. A photograph of its back of 1973 (gandy-1957 to 1969, research)
  // shows the blocks, the square posts and the pierced rails.
  'city-341766': {
    at: [231.15, -916.5],
    u: [0.8366, -0.5478],
    read: seen + ', photograph of about 1973',
    rail: '#eceae2',
    fronts: [
      { line: [12.55, 71.8, 12.55, 0.5], rows: [one('hung', 1.5, 1.4, [0.8, 3.65], [2.6, 6.2, 31, 34.6, 38.2, 41.4, 66, 69.6])], rule: false, open: longGallery([8.8, 28.4], 17.5).concat(longGallery([43.8, 64.1], 53.1)) },
      { line: [1, 0.5, 1, 71.8], rows: [one('hung', 1.5, 1.4, [0.8, 3.65], [2.6, 6.2, 30.3, 41.8, 67, 70])], rule: false, open: [...longGallery([8.4, 28.4], 17.5), ...longGallery([44, 64.2], 53.1), { m: [32.6, 39.6], z: [0.05, 5.3], deep: 1.5, floors: [2.85], rail: 'lattice', posts: 1, rows: [doors([0.05, 2.87], [34, 38.2])] }] },
    ],
    flights: [17.5, 53.1].flatMap((v): Flight[] => [
      { from: [16.4, v], to: [12.55, v], z: [0, 2.85], wide: 1.3 },
      { from: [-2.9, v], to: [1, v], z: [0, 2.85], wide: 1.3 },
    ]),
  },
  // Three wings and two courts, of 1959. On the long side the upper landings stand out from the wall, and a stair climbs in the middle.
  'city-164558': {
    at: [301.71, -795.4],
    u: [0.7685, 0.6398],
    read: seen,
    door: '#6b4034',
    fronts: [
      {
        line: [60.3, 1.2, 1.35, 1.2],
        open: [
          { m: [48.6, 55.7], z: [0.05, 5.45], deep: 1.4, floors: [3.2], rail: 'bars', rows: [doors([0.05, 3.22], [50, 54.4]), one('slider', 1.7, 1.15, [1, 4.15], [52.2])] },
          { m: [5.7, 12.1], z: [0.05, 5.45], deep: 1.4, floors: [3.2], rail: 'bars', rows: [doors([0.05, 3.22], [7, 11]), one('slider', 1.7, 1.15, [1, 4.15], [9])] },
          { m: [26.3, 35], z: [0.05, 5.45], deep: 2.2, floors: [3.2], rail: 'bars', gap: [29.4, 32.9], rows: [doors([0.05, 3.22], [27.8, 33.9])] },
        ],
      },
      { line: [1.35, 1.2, 1.35, 21.25], open: [{ m: [11.6, 17.4], z: [0.05, 5.4], deep: 1.4, floors: [3.2], rail: 'bars', gap: [16.2, 17.4], posts: 1, post: 0.16, rows: [doors([0.05, 3.22], [13.4])] }] },
      { line: [60.3, 21.25, 60.3, 1.2], open: [{ m: [11.6, 17.4], z: [0.05, 5.4], deep: 1.4, floors: [3.2], rail: 'bars', gap: [16.2, 17.4], posts: 1, post: 0.16, rows: [doors([0.05, 3.22], [13.4])] }] },
      // Round each court runs a gallery on posts under the eave, with the doors of the homes on both floors and a window to each beside its door.
      { line: [11.7, 13.2, 25.1, 13.2], rule: false, open: [{ m: [11.75, 25.05], z: [0.05, 5.35], deep: 1.35, floors: [3.15], rail: 'bars', gap: [18.5, 19.95], posts: 3, post: 0.16, rows: [doors([0.05, 3.17], [14.1, 22.6]), one('slider', 1.9, 1.2, [0.95, 4.1], [16.4, 20.4])] }] },
      { line: [36.7, 13.2, 50.1, 13.2], rule: false, open: [{ m: [36.75, 50.05], z: [0.05, 5.35], deep: 1.35, floors: [3.15], rail: 'bars', gap: [41.9, 43.35], posts: 3, post: 0.16, rows: [doors([0.05, 3.17], [39.2, 47.7]), one('slider', 1.9, 1.2, [0.95, 4.1], [41.4, 45.4])] }] },
      { line: [11.7, 18, 11.7, 13.2], rule: false, open: [{ m: [13.3, 17.95], z: [0.05, 5.35], deep: 1.35, floors: [3.15], rail: 'bars', rows: [doors([0.05, 3.17], [15.6])] }] },
      { line: [50.1, 13.2, 50.1, 18], rule: false, open: [{ m: [13.3, 17.95], z: [0.05, 5.35], deep: 1.35, floors: [3.15], rail: 'bars', rows: [doors([0.05, 3.17], [15.6])] }] },
      { line: [25.1, 13.2, 25.1, 21.1], rule: false, rows: [one('slider', 1.7, 1.2, [0.95, 4.05], [15.4, 18.9])] },
      { line: [36.7, 21.1, 36.7, 13.2], rule: false, rows: [one('slider', 1.7, 1.2, [0.95, 4.05], [15.4, 18.9])] },
    ],
    slabs: [
      { at: [49, -0.15, 55.6, 1.25], z: 3.2, rails: 'nwe' },
      { at: [5.8, -0.15, 12, 1.25], z: 3.2, rails: 'nwe' },
      // The landings half way up the two stairs in the courts.
      { at: [16.95, 16.65, 19.9, 18], z: 1.58, thick: 0.24, rails: 's', as: 'solid', tone: '#d8d4c8' },
      { at: [41.95, 16.65, 44.95, 18], z: 1.58, thick: 0.24, rails: 's', as: 'solid', tone: '#d8d4c8' },
    ],
    flights: [
      { from: [29.6, 0.6], to: [32.9, 0.6], z: [0, 3.2], wide: 1.1 },
      { from: [0.7, 20.6], to: [0.7, 17.3], z: [0, 3.2], wide: 1.1 },
      { from: [60.95, 20.6], to: [60.95, 17.3], z: [0, 3.2], wide: 1.1 },
      // An open stair of concrete stands in each court: up to a landing, and back to the gallery between closed parapets.
      { from: [17.65, 14.5], to: [17.65, 16.7], z: [0, 1.58], wide: 1.3 },
      { from: [19.22, 16.7], to: [19.22, 13.2], z: [1.58, 3.15], wide: 1.35, rail: 'solid' },
      { from: [44.25, 14.5], to: [44.25, 16.7], z: [0, 1.58], wide: 1.3 },
      { from: [42.65, 16.7], to: [42.65, 13.2], z: [1.58, 3.15], wide: 1.35, rail: 'solid' },
    ],
    // A low white wall curves round the foot of each, with plants inside it.
    walls: [18.4, 43.5].map((u): Partition => ({ line: Array.from({ length: 13 }, (_, i): Two => [u + 1.95 * Math.cos((Math.PI * (i / 12) * 1.16) - 0.25), 17.55 + 1.95 * Math.sin((Math.PI * (i / 12) * 1.16) - 0.25)]), z: [-0.05, 0.5], thick: 0.22, tone: '#ebe8df' })),
  },
  'city-411992': {
    at: [216.66, -730.21],
    u: [0.8214, 0.5704],
    read: seen,
    fronts: [
      { line: [26.2, 1.2, 2, 1.2], bare: [[2.4, 9], [20.6, 25.8]], rows: [doors([0.05, 3.02], [8.3, 21.7])] },
      { line: [2, 1.2, 2, 13.7], bare: [[9, 13.6]] },
      { line: [26.2, 13.7, 26.2, 1.2], bare: [[10, 13.6]] },
      { line: [27.4, 16.7, 27.4, 13.7], rule: false, open: [{ m: [13.9, 16.6], z: [0.05, 5.1], deep: 1.4, floors: [3], rows: [doors([0.05, 3.02], [15.2])] }] },
      { line: [0.9, 14.4, 0.9, 16.7], rule: false, open: [{ m: [14.5, 16.6], z: [0.05, 5.1], deep: 1.4, floors: [3], rows: [doors([0.05, 3.02], [15.6])] }] },
      { line: [11.2, 10.4, 17.1, 10.4], rows: [doors([0.05], [14.1])] },
    ],
    slabs: [
      { at: [7.6, 0, 9, 1.2], z: 3, rails: 'ne' },
      { at: [21, 0, 22.9, 1.2], z: 3, rails: 'nw' },
      { at: [-0.4, 12.7, 1.6, 17.4], z: 3, rails: 'ws' },
      { at: [27.4, 13.4, 28.8, 17.8], z: 3, rails: 'es' },
    ],
    flights: [
      { from: [3.4, 0.55], to: [7.6, 0.55], z: [0, 3], wide: 1.05 },
      { from: [26.4, 0.55], to: [22.9, 0.55], z: [0, 3], wide: 1.05 },
      { from: [0.2, 9], to: [0.2, 12.7], z: [0, 3], wide: 1.05 },
      { from: [28.2, 9.9], to: [28.2, 13.4], z: [0, 3], wide: 1.05 },
    ],
  },
  // An L of 1957 with an upper gallery on posts along the west wing and another along the south, each with its stair at the end.
  'city-64804': {
    at: [-143.65, -1498.57],
    u: [0.8058, 0.5922],
    read: seen,
    fronts: [
      { line: [1, 6.5, 1, 18], rule: false, rows: [one('awning', 1.7, 1.2, [0.95, 3.95], [8.4, 12.2, 16.2]), doors([0.05, 3.02], [10.4, 14.4])] },
      { line: [2.2, 18, 2.2, 27.8], bare: [[18, 23.4]] },
      { line: [12.3, 30.9, 16.5, 30.9], rule: false, rows: [one('awning', 1.7, 1.2, [0.95, 3.95], [14.4]), doors([0.05, 3.02], [12.9, 15.9])] },
      { line: [16.5, 29.6, 22.2, 29.6], bare: [[16.6, 21]] },
    ],
    slabs: [
      { at: [-0.2, 5.4, 1, 19.2], z: 3, rails: 'wn', posts: [[0, 6], [0, 10.4], [0, 14.8], [0, 19]] },
      { at: [11.3, 30.9, 17.4, 32.1], z: 3, rails: 'sw', posts: [[11.6, 31.9], [14.4, 31.9], [17.2, 31.9]] },
    ],
    flights: [
      { from: [0.4, 23.3], to: [0.4, 19.2], z: [0, 3], wide: 1.1 },
      { from: [21, 31.5], to: [17.4, 31.5], z: [0, 3], wide: 1.1 },
    ],
  },
  // A Z of 1964 with three stairs outside: along the east wall, in the corner of the north wing, and along the south wall.
  'city-100457': {
    at: [254.01, -814],
    u: [0.7635, -0.6458],
    read: seen,
    fronts: [
      { line: [1.6, 25.8, 6.2, 25.9], bare: [[1.6, 5]] },
      { line: [6.2, 27.7, 8.7, 27.7], rule: false, open: [{ m: [6.3, 8.6], z: [0.05, 5.5], deep: 1.6, floors: [3.05], rows: [doors([0.05, 3.07], [7.4])] }] },
      { line: [17.3, 25.9, 17.3, 14.8], bare: [[18.8, 23.6]], rows: [doors([0.05, 3.12], [18.3])] },
      { line: [16.1, 14.8, 16.1, 6.2], rows: [doors([0.05, 3.07], [7.2])] },
      { line: [14.2, 6.2, 14.2, 1.3], bare: [[1.4, 6]] },
    ],
    slabs: [
      { at: [4.9, 26.4, 9.6, 28.1], z: 3.05, rails: 'se' },
      { at: [17.3, 17.4, 19.4, 19], z: 3.1, rails: 'en' },
      { at: [14.2, 5.4, 16.9, 7.8], z: 3.05, rails: 'e' },
    ],
    flights: [
      { from: [1.2, 27.4], to: [4.9, 27.4], z: [0, 3.05], wide: 1.1 },
      { from: [18.8, 23.4], to: [18.8, 19], z: [0, 3.1], wide: 1.1 },
      { from: [15.4, 1.5], to: [15.4, 5.4], z: [0, 3.05], wide: 1.1 },
    ],
  },
  // Two storeys of 1972 with a closed west wall. To the street two fronts with a parapet stand forward, and between them the wall lies back under a deep roof.
  'city-409235': {
    at: [-24.32, -1343.27],
    u: [0.7805, -0.6251],
    read: seen,
    fronts: [
      { line: [15.2, 31.9, 15.2, 26.1], rule: false, rows: [one('slider', 2.4, 1.4, [0.8, 3.45], [29])] },
      { line: [15.2, 6, 15.2, 0.2], rule: false, rows: [one('slider', 2.4, 1.4, [0.8, 3.45], [3.1])] },
      { line: [13.7, 26.1, 13.7, 19.4], rule: false, open: [{ m: [19.7, 25.9], z: [0.05, 5.2], deep: 1.3, floors: [2.65], rail: 'bars', posts: 1, post: 0.16, rows: [doors([0.05, 2.67], [20.6, 25]), one('slider', 1.8, 1.3, [0.85, 3.5], [22.8])] }] },
      { line: [14.3, 19.4, 14.3, 12.7], rule: false, open: [{ m: [12.9, 19.2], z: [0.05, 5.2], deep: 1.9, floors: [2.65], rail: 'bars', posts: 1, post: 0.16, rows: [doors([0.05, 2.67], [13.8, 18.3]), one('slider', 1.8, 1.3, [0.85, 3.5], [16])] }] },
      { line: [13.7, 12.7, 13.7, 6], rule: false, open: [{ m: [6.2, 12.4], z: [0.05, 5.2], deep: 1.3, floors: [2.65], rail: 'bars', posts: 1, post: 0.16, rows: [doors([0.05, 2.67], [7.1, 11.5]), one('slider', 1.8, 1.3, [0.85, 3.5], [9.3])] }] },
    ],
    walls: [
      { line: [[12.4, 0.1], [15.42, 0.1], [15.42, 6.15], [14.3, 6.15]], z: [5.5, 6.14], thick: 0.16 },
      { line: [[14.3, 26], [15.42, 26], [15.42, 32.1], [12.4, 32.1]], z: [5.5, 6.14], thick: 0.16 },
      { line: [[14.22, 6.15], [14.22, 12.72]], z: [5.5, 5.95], thick: 0.16 },
      { line: [[14.22, 19.6], [14.22, 26]], z: [5.5, 5.95], thick: 0.16 },
      { line: [[13.9, 12.72], [14.75, 12.72], [14.75, 19.6], [13.9, 19.6]], z: [5.5, 6.62], thick: 0.16 },
    ],
  },
  // A long two-story house of 1949 under a tiled hip roof, with a garden court and no gallery. A flat canopy on two posts stands over the door at each end.
  'city-117593': {
    at: [-2.49, -1309.81],
    u: [0.8359, -0.5489],
    read: seen,
    fronts: [
      { line: [11.9, 0.7, 10, 0.7], rule: false, rows: [one('entry', 1.5, 2.35, [0.1], [10.95])] },
      { line: [10, 38.3, 11.9, 38.3], rule: false, rows: [one('entry', 1.5, 2.35, [0.1], [10.95])] },
      { line: [9.2, 11.8, 9.2, 27.2] },
      { line: [1.4, 37.1, 1.4, 1.9] },
    ],
    slabs: [
      { at: [8.9, -0.8, 13, 0.7], z: 3, thick: 0.16, posts: [[9.2, -0.6], [12.7, -0.6]], tone: 'trim' },
      { at: [8.9, 38.3, 13, 39.8], z: 3, thick: 0.16, posts: [[9.2, 39.6], [12.7, 39.6]], tone: 'trim' },
      { at: [-0.3, 9, 1.4, 10.8], z: 2.7, thick: 0.14, tone: 'trim' },
      { at: [-0.3, 28.7, 1.4, 30.5], z: 2.7, thick: 0.14, tone: 'trim' },
    ],
  },
  // One story round a court, of 1948, with a porch on eleven posts before a row of doors on the south-west.
  'city-27376': {
    at: [301.33, -719.44],
    u: [0.7139, 0.7002],
    read: seen,
    fronts: [{ line: [1.8, 28.8, 36.3, 28.8], rule: false, open: [{ m: [1.95, 36.15], z: [0.04, 2.24], deep: 2.8, posts: 11, post: 0.1, rows: [doors([0.05], spread(2.4, 35.7, 8).map((m) => m - 1.1)), one('awning', 1.5, 1.1, [0.95], spread(2.4, 35.7, 8).map((m) => m + 0.7))] }] }],
  },
  // Two of one design of 1972, two storeys in a long block with a wing at the end or both. The way in is a deep opening at the foot of each
  // stair, three or four on either side, and over it a closed box stands forward from the wall at the height of the landing.
  'city-301096': {
    at: [520.61, -192.63],
    u: [0.9041, -0.4274],
    read: seen,
    fronts: [
      { line: [20.3, 50.2, 20.3, 10.6], ...stairs([[16.8, 19.3], [29.9, 32.4], [43.1, 45.5]]) },
      { line: [11.3, 10.6, 11.3, 51.8], ...stairs([[17.3, 18.9], [30.3, 32], [43.5, 45.1]]) },
    ],
  },
  'city-374099': {
    at: [488.34, -258.99],
    u: [0.9048, -0.4259],
    read: seen,
    fronts: [
      { line: [20.3, 52.9, 20.3, 1.8], ...stairs([[6.4, 8.9], [19.6, 22], [32.7, 35.1], [45.8, 48.2]]) },
      { line: [11.3, 1.8, 11.3, 54.5], ...stairs([[6.9, 8.5], [20, 21.6], [33.1, 34.7], [46.2, 47.8]]) },
    ],
  },
  // A chapel of 1973 under a steep roof, with a school house beside it. A tall window parts its front gable from the ground to a beam at six
  // meters, and two narrow ones the gable behind. The slender gable between the chapel and the house has glass in it, with beams across at
  // three heights, over a door. A dark canopy that gives the laser no return stands before that door on the aerial.
  'city-178327': {
    at: [293.98, -465.4],
    u: [0.9047, -0.4261],
    read: seen,
    fronts: [
      {
        line: [2.75, 4.3, 2.75, 27.1],
        rule: false,
        rows: [
          { as: 'fixed', size: [2, 5.6], z: [0.45], m: [10.1], panes: 2, deep: 0.3 },
          one('entry', 1.9, 2.5, [0.08], [24.1]),
          { as: 'fixed', size: [2.9, 1.75], z: [3.8, 5.8], m: [23.4], panes: 2, deep: 0.2 },
          { as: 'fixed', size: [2.4, 1.3], z: [7.8], m: [23.6], panes: 2, deep: 0.2 },
        ],
        bands: [{ m: [8.8, 11.4], z: [6.15, 6.45], out: 0.15, tone: 'wall' }],
      },
      { line: [22.3, 21.4, 22.3, 0.6], rule: false, rows: [one('fixed', 0.9, 2.6, [3.3], [9.4, 12.4]), doors([0.05], [18.6])] },
    ],
    slabs: [{ at: [-0.1, 22.4, 2.75, 25.8], z: 3.15, thick: 0.12, posts: [[0.05, 22.55], [0.05, 25.65]], tone: '#33353a' }],
  },
  // A U of 1971 with plain walls. One passage leads through the middle of the east side to the court.
  'city-291083': {
    at: [354.39, -724.75],
    u: [0.7964, -0.6048],
    read: seen,
    fronts: [
      { line: [19.8, 43.2, 19.8, 1.5], open: [{ m: [21.4, 23.2], z: [0.05, 2.5], deep: 4, back: night }] },
      { line: [11.4, 8.1, 11.4, 36.6], open: ([[11.4, 14.2], [30.6, 33.4]] as Two[]).map((m): Open => ({ m, z: [0.05, 5.5], deep: 1.8, floors: [2.95], rail: 'bars', rows: [doors([0.05, 2.97], [(m[0] + m[1]) / 2])] })) },
    ],
  },
  // A tiled U of 1960. On the west the upper floor has a gallery over open parking, between two wings.
  'city-64155': {
    at: [326.11, -485.43],
    u: [0.9048, -0.4259],
    read: seen,
    fronts: [
      { line: [3.1, 10.7, 3.2, 33.4], rule: false, open: [{ m: [10.9, 33.2], z: [0.05, 2.65], deep: 4.4, posts: 6, back: '#8d8a82' }, { m: [10.9, 33.2], z: [2.85, 5.4], deep: 1.3, curb: 0, floors: [2.98], rail: 'bars', posts: 6, post: 0.14, rows: [doors([3], [12.4, 17.2, 22, 26.8, 31.6]), one('awning', 1.8, 1.2, [3.95], [14.8, 19.6, 24.4, 29.2])] }] },
      { line: [22.6, 13.6, 22.6, 2.4] },
      { line: [22.6, 42.3, 22.6, 31.1] },
    ],
    blocks: [{ at: [22.6, 4, 23.3, 12.4], z: [0, 0.75] }, { at: [22.6, 32.4, 23.3, 41.2], z: [0, 0.75] }],
  },
  // Three storeys of roof over two of flats, of 1993. Gables on every side, and a stair up the south wall to an upper door.
  'city-243695': {
    at: [461.36, -320.1],
    u: [0.9048, -0.4259],
    read: seen,
    fronts: [{ line: [1.4, 30.3, 18.6, 30.3], bare: [[6, 14.2]], rows: [doors([0.05, 3.72], [7.2])] }],
    slabs: [{ at: [6, 30.3, 8.5, 31.5], z: 3.7, rails: 'sw', posts: [[6.2, 31.3], [8.3, 31.3]] }],
    flights: [{ from: [14.2, 30.95], to: [8.5, 30.95], z: [0, 3.7], wide: 1.1 }],
  },
  // The Davis Medical Building of 1958 (photographs gandy-6647 to 6654, research): six floors on thin white posts over an open ground floor.
  // The long sides have a band of panels, a band of windows and a sun shelf at every floor, in three lengths with a post between. The ends
  // are of precast panels in a white frame, with a strip that stands forward in the middle: pierced blocks on the east, ribbed on the west.
  'city-311124': {
    at: [-172.12, -1629.11],
    u: [0.987, -0.1607],
    read: seen + ', photographs of the 1960s and of 2023',
    frame: '#d9dad5',
    slab: '#eceae4',
    fronts: [
      { line: [25.8, 1.4, 1.3, 1.4], ...medicalSide },
      { line: [1.3, 25.6, 25.8, 25.6], ...medicalSide },
      { line: [1.3, 1.4, 1.3, 25.6], ...medicalEnd([9.7, 17.2]), bands: [...medicalEnd([9.7, 17.2]).bands, ...spread(9.7, 16, 11).map((m): Band => ({ m: [m - 0.09, m + 0.09], z: [5, 24.1], out: 1.36, tone: '#f4f2ec' })), { m: [16.1, 17], z: [5.3, 23.9], out: 1.28, tone: '#5d7d80' }] },
      { line: [25.8, 25.6, 25.8, 1.4], ...medicalEnd([9.4, 17.2]), bands: [...medicalEnd([9.4, 17.2]).bands, ...medicalFloors.flatMap((z): Band[] => [{ m: [9.7, 13.15], z: [z + 0.25, z + 2.95], out: 1.27, tone: '#b9b5a9' }, { m: [13.45, 16.9], z: [z + 0.25, z + 2.95], out: 1.27, tone: '#b9b5a9' }]), ...medicalFloors.flatMap((z) => [0.75, 1.25, 1.75, 2.25, 2.7].map((k): Band => ({ m: [9.6, 17], z: [z + k, z + k + 0.1], out: 1.29, tone: '#e9e6dd' }))), ...spread(9.7, 16.9, 14).map((m): Band => ({ m: [m - 0.05, m + 0.05], z: [5.3, 24], out: 1.3, tone: '#e9e6dd' }))] },
    ],
    blocks: ([[28.4, 10.6], [28.4, 16.4], [35, 9.6], [35, 17.2]] as Two[]).map(([u, v]): Block => ({ at: [u - 0.12, v - 0.12, u + 0.12, v + 0.12], z: [0, 2.55], tone: '#6b6a66' })),
  },
  // The curved office house of 1954 next to it. Along its bowed front a band of windows runs at every floor between plain bands, and its two ends are closed.
  'city-112817': {
    at: [-160.78, -1584.08],
    u: [0.8568, -0.5157],
    read: seen,
    frame: '#a9aba7',
    fronts: [],
    other: ({ long, low, out }) => {
      if (low < 12 || Math.abs(out[0]) < 0.75 || long < 2.5) return {}
      const levels = [2.25, 6.1, 9.85, 13.85]
      return {
        rows: levels.map((z) => ({ as: 'fixed', size: [long - 0.3, 1.4], z: [z], m: [long / 2], panes: Math.max(2, Math.round(long / 1.45)), deep: 0.22 })),
        bands: levels.flatMap((z): Band[] => [{ m: [0, long], z: [z - 0.22, z - 0.04], out: 0.14, tone: 'trim' }, { m: [0, long], z: [z + 1.42, z + 1.54], out: 0.1, tone: 'wall' }]),
      }
    },
  },
  // The tall condominium of 1986 at the bridge: nine floors in three blocks that step back from the water, each open to it from end to end behind
  // a clear rail. Its homes are reached from open galleries on the land side, between three closed towers for the stairs and the lifts.
  'city-695574': {
    at: [-235.77, -1614.62],
    u: [0.993, 0.1185],
    read: seen + ', and a photograph from Bayshore of February 2023',
    slab: '#f1efe9',
    rail: '#e4e4df',
    door: '#7f6d60',
    heads: { from: 30, tone: salmon },
    fronts: [
      towerFront(0.6, 0.2, 28.6, [9.6, 19.1]),
      towerFront(4.4, 30.4, 47.6, [35.4]),
      towerFront(10, 50.7, 76, [63.3]),
      ...([[2.6, 28.7, 4.4, 30.4], [7.3, 47.7, 10, 50.7]] as Box[]).map((line): Front => ({ line, foot: 3.3, rule: false, bands: [{ m: [0, Math.hypot(line[2] - line[0], line[3] - line[1])], z: [27.64, 28.67], out: 0.03, tone: salmon }], open: [{ m: [0.1, Math.hypot(line[2] - line[0], line[3] - line[1]) - 0.1], z: [3.45, 27.4], deep: 1.1, floors: towerFloors, rail: 'pale', back: '#746f67', rows: [{ as: 'patio', size: [1.7, 2.2], z: [3.5, ...towerFloors.map((z) => z + 0.03)], m: [Math.hypot(line[2] - line[0], line[3] - line[1]) / 2] }] }] })),
      // The galleries on the street side follow every turn of the wall: the returns of their rails run on through the slanting pieces.
      towerGallery([20.2, 28.4, 20.2, 15.6], 15.6, 28.4, 3),
      towerGallery([20.5, 42.4, 20.5, 34.5], 34.5, 42.4, 2),
      towerGallery([23.4, 45.4, 20.6, 42.5], 0, 4, 1),
      towerGallery([26.5, 50.6, 26.5, 45.4], 45.4, 50.6, 1),
      towerGallery([30.2, 54.4, 26.4, 50.6], 0, 5.3, 1),
      // The wall over this one has no top of its own among the measured planes, so its height is given.
      { ...towerGallery([30.13, 60.75, 30.2, 54.45], 54.5, 60.7, 2), top: 28.67 },
      towerGallery([20.5, 7.5, 18.6, 7.5], 18.6, 20.5, 1),
      // The end toward the bridge: a stack of small windows, and at the corner the open side of the balconies.
      { line: [9.5, 0.1, 0.6, 0], rule: false, rows: [one('slider', 1, 1.1, [4.4, ...towerFloors.map((z) => z + 0.95)], [5.4])], open: [{ m: [0.75, 2.35], z: [3.45, 27.4], deep: 0.5, floors: towerFloors, rail: 'pale', back: '#5d5a55' }], bands: [...towerFloors.map((z): Band => ({ m: [2.5, 9.5], z: [z - 0.14, z - 0.06], out: 0.02, tone: 'trim' })), { m: [0.6, 9.5], z: [27.64, 28.67], out: 0.03, tone: salmon }] },
      { line: [9.8, 76.1, 29.6, 76.1], rule: false, rows: [one('slider', 1, 1.1, [4.4, ...towerFloors.map((z) => z + 0.95)], [16.6, 24.4])], open: [{ m: [9.9, 12.2], z: [3.45, 27.4], deep: 1.9, floors: towerFloors, rail: 'pale', back: '#746f67' }], bands: [...towerFloors.map((z): Band => ({ m: [12.3, 29.6], z: [z - 0.14, z - 0.06], out: 0.02, tone: 'trim' })), { m: [9.8, 29.6], z: [27.64, 28.67], out: 0.03, tone: salmon }] },
    ],
    // The parking deck is open under its floor. The three stair towers are blank and pink, and what is left of the main walls has nothing but the joints of its floors.
    other: ({ long, low }) =>
      low < 9
        ? low > 2.4 && long > 5 ? { tone: '#e9e6de', open: [{ m: [0.4, long - 0.4], z: [0.9, Math.min(2.6, low - 0.4)], deep: 4, posts: Math.max(0, Math.round(long / 5) - 1), post: 0.4, back: night }] } : { tone: '#e9e6de' }
        : low > 30
          ? { tone: salmon }
          : { bands: [...towerFloors.map((z): Band => ({ m: [0, long], z: [z - 0.14, z - 0.06], out: 0.02, tone: 'trim' })), { m: [0, long], z: [27.64, 28.67], out: 0.03, tone: salmon }] },
    walls: [
      // The white wall round the deck, which goes down beside the ramp, and the two walls of the slit between the ramp and the building with the posts in it.
      { line: [[25.6, 12], [39.9, 25], [41.6, 33], [43.4, 42.3]], z: [2.9, 4.3], thick: 0.22, tone: '#f2f0ea' },
      { line: [[43.4, 42.3], [45, 50], [46.4, 65], [46.6, 71]], z: [2.9, 4.3, -0.1, 1.2], thick: 0.22, tone: '#f2f0ea' },
      { line: [[28.5, 53], [28.5, 42.4], [29, 42.4], [30.5, 53], [30.5, 60.7]], z: [2.6, 4.3], thick: 0.22, tone: '#f2f0ea' },
    ],
    blocks: [44.2, 45.8, 47.4, 49, 50.6].map((v): Block => ({ at: [28.6, v - 0.12, 29 + (v - 42.4) * 0.14, v + 0.12], z: [3.4, 4.1], tone: '#d8d5cc' })),
    tops: [
      {
        z: 27.89,
        // Eight rows of small round condensers, each row on a frame of its own, one to a home.
        fans: ([[6.9, 13.6, 5.7, 5.7, 8], [8.6, 15.3, 14.5, 14.5, 8], [8.3, 15.1, 23.8, 23.8, 8], [9, 15.7, 34.1, 34.1, 8], [9.1, 15.9, 42.1, 42.1, 8], [14.7, 21.5, 53.1, 53.1, 8], [18.3, 24.7, 61.7, 61.7, 7], [14, 24.8, 70.5, 71.7, 11]] as const).map(([u0, u1, v0, v1, n]) => ({ at: Array.from({ length: n }, (_, i): Two => [u0 + ((u1 - u0) * i) / (n - 1), v0 + ((v1 - v0) * i) / (n - 1)]), size: 0.84, up: [0.35, 1.32] as Two, tone: '#d6d6d0' })),
        ducts: [...([[6.4, 14.1, 5.7, 5.7], [8.1, 15.8, 14.5, 14.5], [7.8, 15.6, 23.8, 23.8], [8.5, 16.2, 34.1, 34.1], [8.6, 16.4, 42.1, 42.1], [14.2, 22, 53.1, 53.1], [17.8, 25.2, 61.7, 61.7], [13.5, 25.3, 70.45, 71.75]] as const).map(([u0, u1, v0, v1]) => ({ path: [[u0, v0], [u1, v1]] as Two[], wide: 0.55, deep: 0.1, up: 0.36, tone: '#77766f' })), ...([[11.8, 13], [11.6, 22.5], [12.1, 33], [12.4, 40.9], [18, 51.9], [21.4, 60.6], [19.5, 69.9]] as Two[]).map(([u, v]) => ({ path: [[u - 0.35, v], [u + 0.35, v]] as Two[], wide: 0.7, deep: 0.8, up: 0.85, tone: '#c4c4bd' }))],
        pipes: [[4.6, 10.5], [16.8, 19.6], [7, 29.8], [17.2, 38.2], [9.4, 45], [12.6, 57.4], [26.4, 58.6], [13.2, 66], [27, 73]],
        // Where the old covering was mended, and the streaks of the weather between the seams (aerial of 2023).
        patches: [
          ...([[2.6, 11, 14, 0.5], [3, 13.4, 9, 0.3], [2.6, 21.1, 13.6, 0.55], [4.2, 24.6, 13, 0.3], [5, 27.2, 15, 0.4], [7, 29.3, 17, 0.35], [6.8, 31.9, 13, 0.5], [6.8, 36.3, 17, 0.45], [7, 39.4, 10.4, 0.3], [7.6, 44.9, 20, 0.6], [9.4, 47.3, 22, 0.35], [11.4, 49.6, 17.4, 0.5], [13.6, 55.9, 28, 0.5], [16, 57.6, 27, 0.3], [12.8, 59.6, 19, 0.4], [13, 64.2, 23.4, 0.45], [13.2, 66.7, 26, 0.35], [13.2, 73.4, 28, 0.6], [13.4, 75.2, 25, 0.3], [4, 7.6, 16.6, 0.4], [3, 16, 16, 0.3], [2.8, 19, 18.4, 0.35], [8, 34.8, 19, 0.3], [9.6, 52, 13.4, 0.4], [14, 62.4, 17.4, 0.3], [20.8, 69, 28.6, 0.35]] as const).map(([u0, v, u1, wide], i) => ({ at: [u0, v, u1, v + wide] as Box, tone: [-0.09, -0.06, -0.12][i % 3] })),
          ...([[6.4, 10.4, 7.6, 10.8], [3, 12.2, 4.2, 12.6], [5.8, 12.4, 8, 12.8], [3.8, 14.8, 11.8, 16], [10, 17.2, 15, 18], [3.6, 17, 6, 17.4], [12.6, 28, 15, 30.4], [2.6, 23, 4.2, 23.4], [5.2, 23.6, 7, 24], [18, 41.6, 19.8, 42.4], [6.2, 42.6, 8.2, 43], [12.6, 66.9, 14, 67.3], [20.4, 74.3, 23, 74.7]] as Box[]).map((at) => ({ at, tone: 0.1 })),
        ],
      },
    ],
    // The parking deck lies about 3.2 meters over the street, and its ramp falls to the south.
    cars: ([[36.9, 26.2, -56, 3.2, 2, '#7d2a35'], [39, 38, 0, 3.2, 0, '#f0f0ec'], [39.4, 40.6, 0, 3.2, 2, '#ecece8'], [40.7, 43, 0, 3.13, 2, '#e4e4e0'], [41.5, 48.6, 180, 2.57, 1, '#d9dbda'], [42.3, 57, 0, 1.73, 0, '#5b665f'], [42.2, 60.1, 0, 1.42, 0, '#c3c7ca'], [42.2, 32.7, 0, 3.2, 0, '#c3c7ca'], [3.6, 49, 180, 3.2, 2, '#ecece8'], [3, 56.8, 180, 3.2, 1, '#cfd1d1'], [3.4, 59.6, 180, 3.2, 1, '#b9bdc0']] as const).map(([u, v, nose, z, body, paint]): Car => ({ at: [u, v], nose, z, body, paint })),
    yard: {
      name: 'Terrace and docks',
      read: 'The boardwalk piers and the piles as the lidar of January 2025 and the aerial of 2023 have them. Boats come and go: these lay there in the photograph, and their make is an estimate. The loungers, couches, tables and planters on the terrace stand where the aerial shows each, at the heights such things have.',
      walls: [
        // The white wall along the quay, and the bench of planters that runs slanting toward the pool.
        { line: [[-9.55, 66.4], [-9.55, 84.6]], z: [-0.1, 0.65], thick: 0.4, tone: '#f4f1e8' },
        { line: [[-6.4, 65.8], [-4.3, 68.1]], z: [-0.1, 0.5], thick: 0.6, tone: '#e9e4d8' },
        { line: [[-6.3, 65.9], [-4.4, 68]], z: [0.5, 0.85], thick: 0.4, tone: '#63793f' },
      ],
      slabs: [
        { at: [-45.1, 8.7, -9.8, 10.8], z: -0.1, thick: 0.22, tone: '#a79c88' },
        { at: [-18.4, 1.4, -17, 17.6], z: -0.12, thick: 0.2, tone: '#a79c88' },
        { at: [-27.3, 1.5, -25.6, 17.7], z: -0.12, thick: 0.2, tone: '#a79c88' },
        { at: [-36, -2.3, -34.2, 18], z: -0.12, thick: 0.2, tone: '#a79c88' },
        { at: [-45.1, 4.5, -42.6, 14.5], z: -0.12, thick: 0.2, tone: '#a79c88' },
        { at: [-19, 61.6, -10.4, 63.4], z: -0.1, thick: 0.22, tone: '#a79c88' },
        { at: [-12.4, 58, -11, 65], z: -0.1, thick: 0.22, tone: '#a79c88' },
      ],
      blocks: [
        // Eight loungers with their heads away from the pool, six more along the south wall.
        ...Array.from({ length: 8 }, (_, i) => lounger(-2.5, 67.4 + i * 1.04, 'u', 1)).flat(),
        ...Array.from({ length: 6 }, (_, i) => lounger(-4.5 + i * 1.2, 83.3, 'v', -1)).flat(),
        ...[67.9, 70, 72.1, 74.2].map((v): Block => ({ at: [-3.1, v - 0.2, -2.7, v + 0.2], z: [0, 0.42], tone: '#f7f4ed' })),
        ...couch([-5.4, 61.6, -3.6, 62.4], 'n'),
        ...couch([-6.1, 63, -5.35, 63.75], 'w'),
        ...couch([-3.45, 63.1, -2.7, 63.85], 'e'),
        ...couch([-6.6, 74.2, -5.85, 76], 'e'),
        ...couch([-7.8, 73.1, -7.05, 73.85], 'n'),
        ...couch([-7.8, 75.95, -7.05, 76.7], 's'),
        ...couch([-6.6, 78.4, -5.85, 80.1], 'e'),
        ...couch([-7.9, 77.4, -7.15, 78.15], 'n'),
        ...couch([-7.8, 80.25, -7.05, 81], 's'),
        ...([[-4.4, 63.2], [-7.4, 74.8], [-7.5, 79.2], [3.8, 80.2]] as Two[]).map(([u, v]): Block => ({ at: [u - 0.45, v - 0.45, u + 0.45, v + 0.45], z: [0.08, 0.4], tone: '#f7f4ed' })),
        ...([[4.6, 81.4], [7.2, 80.1], [7.5, 83.1]] as Two[]).flatMap(([u, v]) => dining(u, v)),
        ...planter([-9.6, 61.7, -7, 66.1], 0.6, 0.3),
        ...planter([-9.3, 71, -8.2, 72.2], 0.55, 0.7),
        ...([[-17.7, -1.3], [-13.7, -1.2], [-13.7, 4], [-13.9, 21.1], [-18.1, 21.2], [-22.3, 21.1], [-26.6, 21], [-35.1, 21], [-44.1, 20.9], [-22.2, -1.5], [-26.6, -1.6], [-35.3, -3], [-40.8, 0.8], [-43.8, -1.8], [-11.7, 39.9], [-15.3, 48.8], [-20, 48.8], [-30.1, 48.8], [-34.8, 48.8], [-39.8, 49], [-44.9, 48.8], [-18.5, 62.6], [-19.3, 52.4], [-15, 52.4], [-19.3, 60.9], [-15, 60.9], [-18.4, 8.6], [-27.4, 8.6], [-36, 8.6], [-45, 8.6], [-22.5, 10.9], [-31, 10.9], [-40, 10.9], [-13.8, 10.9]] as Two[]).map(([u, v]): Block => ({ at: [u - 0.14, v - 0.14, u + 0.14, v + 0.14], z: [-3, 1.35], tone: '#8a7d6a' })),
      ],
      boats: [
        { at: [-15.4, 14.6], bow: 92, long: 7.6, wide: 2.6, z: -1.85, cover: '#3f4a52' },
        { at: [-22.2, 5.2], bow: 268, long: 7.2, wide: 2.5, z: -1.85 },
        { at: [-24, 14], bow: 90, long: 6.6, wide: 2.4, z: -1.85, tone: '#dfe3e4' },
        { at: [-31.6, 3.6], bow: 270, long: 8, wide: 2.7, z: -1.85 },
        { at: [-17.1, 56.6], bow: 91, long: 8.3, wide: 2.8, z: -0.9 },
      ],
    },
  },
  // The eight-story slab of 1973 in the park by the water: seven floors on columns, with balconies between broad piers on both long sides, a stack of balconies at the
  // end of each corridor, and a terrace all round the top floor.
  'city-755139': {
    at: [135.15, -1422.86],
    u: [0.8997, -0.4366],
    read: seen,
    slab: '#eeebe2',
    walls: [
      // The four walls on the roof, each in two lengths with the peak between them, and the low walls along the ends.
      ...[11.2, 18.9].flatMap((v): Partition[] => [
        { line: [[2, v], [6, v]], z: [25.7, 26.95, 25.7, 27.65], thick: 0.34, tone: '#f4f2ec' },
        { line: [[6, v], [16.8, v]], z: [25.7, 27.65, 25.7, 27], thick: 0.34, tone: '#f4f2ec' },
        { line: [[55.6, v], [51.2, v]], z: [25.7, 26.95, 25.7, 27.65], thick: 0.34, tone: '#f4f2ec' },
        { line: [[51.2, v], [40.7, v]], z: [25.7, 27.65, 25.7, 27], thick: 0.34, tone: '#f4f2ec' },
      ]),
      { line: [[2.25, 6.85], [2.25, 23.2]], z: [25.42, 26.58], thick: 0.5, tone: '#f4f2ec' },
      { line: [[55.35, 6.85], [55.35, 23.2]], z: [25.42, 26.58], thick: 0.5, tone: '#f4f2ec' },
      // The yard with the generator, behind the low wing.
      { line: [[28.4, 0.2], [28.4, -4], [36.5, -4], [36.5, 0.2]], z: [-0.05, 3.3], thick: 0.4 },
      // The slanting wall beside the way up from the deck to the machine room, and the frame of pipe over the open well.
      { line: [[20.95, 6.4], [20.95, 10.6]], z: [25.7, 28.95, 25.7, 26.85], thick: 1, tone: '#f4f2ec' },
      { line: [[23.4, 5.7], [23.4, 3.2]], z: [29.15, 29.25], thick: 0.1, tone: '#d9d2bb' },
      { line: [[26.3, 5.7], [26.3, 3.2]], z: [29.15, 29.25], thick: 0.1, tone: '#d9d2bb' },
      { line: [[23.4, 5.7], [26.3, 5.7]], z: [29.15, 29.25], thick: 0.1, tone: '#d9d2bb' },
    ],
    tops: [
      {
        z: 25.75,
        pipes: [[14.8, 13.2], [33.6, 11.3], [42.4, 11.9], [29, 16.2], [25.6, 18.2], [44, 20.6]],
        stains: ([[7, 13.6, 4, 2.2], [12, 14.2, 3.6, 4], [5.4, 15.8, 3, 1.6], [31, 12, 6, 5], [33.4, 15.6, 7, 4], [37, 18, 5, 5], [29.6, 19.4, 4, 3], [48.6, 14.2, 4.4, 2.4], [23.6, 19.4, 5, 2.6], [12, 21, 2.6, 1.4], [18.4, 17, 4, 5]] as const).map(([u, v, a, c]) => ({ at: [u, v] as Two, size: [a * 0.85, c] as Two, tone: '#95938a' })),
      },
      { z: 30.95, ducts: [{ path: [[18.9, 4.5], [18.9, 5.3]], wide: 0.7, deep: 0.24, up: 0.24, tone: '#d7d4ca' }] },
    ],
    fronts: [
      { line: [2.1, 21.6, 56, 21.6], rule: false, open: [under([2.9, 55.2]), ...slabBays.map(slabBay)] },
      // The low wing stands before a part of this front. Over its roof the wall goes on up, with a bay of balconies like the others.
      { line: [56, 8.35, 15.1, 8.35], top: 25.58, rule: false, open: [under([37.2, 55.2]), ...slabBays.filter(([l]) => l > 30).map(slabBay), { ...slabBay([28.6, 32.4]), z: [7.7, 25.4], floors: slabFloors.slice(1) }] },
      // The way in lies back in the foot of the stair tower, dark behind a blue awning.
      { line: [21.9, 1.3, 18.2, 1.3], rule: false, open: [{ m: [18.5, 21.6], z: [0.03, 2.75], deep: 1.8, back: '#4a4c4b', rows: [{ as: 'entry', size: [2.2, 2.45], z: [0.05], m: [20.05] }] }] },
      { line: [15.7, 8.5, 2.1, 8.5], rule: false, open: [under([2.9, 15.4]), ...slabBays.filter(([l]) => l < 12).map(slabBay)] },
      ...([[2.1, 8.5, 2.1, 21.6], [56, 21.6, 56, 8.3]] as Box[]).map((line): Front => ({ line, rule: false, open: [under([9.2, 20.8])], rows: [doors(slabFloors.map((z) => z + 0.02), [15])], bal: [{ m: [13.6, 16.4], z: slabFloors, deep: 1.7, rail: 'solid', high: 1.35 }] })),
    ],
    slabs: [
      // The concrete floor among the columns.
      { at: [2.3, 8.6, 55.8, 21.5], z: 0.08, thick: 0.2, tone: '#a39d90' },
      { at: [2.1, 21.6, 56, 23.1], z: 22.62 },
      { at: [2.1, 7, 15.7, 8.5], z: 22.62 },
      { at: [34.2, 7, 56, 8.3], z: 22.62 },
      // An outside stair goes down from the lowest balcony at either end, by a landing (lidar of January 2025), to a pad of concrete where the walk arrives.
      { at: [56.05, 19.9, 57.5, 22.2], z: 2.8, rails: 'es', as: 'solid' },
      { at: [0.2, 19.9, 2.05, 22.2], z: 2.8, rails: 'ws', as: 'solid' },
      { at: [56, 13.6, 57.75, 19.3], z: 0.09, thick: 0.2, tone: '#bfb8a8' },
      { at: [-1.1, 13.6, 2.2, 19], z: 0.09, thick: 0.2, tone: '#bfb8a8' },
      ...closed.map(([l, r, south]): Slab => ({ at: south ? [l, 21.6, r, 22.97] : [l, 7.07, r, 8.45], z: 25.8, thick: 0.3, tone: '#dedbd1' })),
      ...ribs.map(([m, south]): Slab => ({ at: south ? [m - 0.13, 21.6, m + 0.13, 22.97] : [m - 0.13, 7.07, m + 0.13, 8.45], z: 25.86, thick: 0.44, tone: '#f4f2ec' })),
    ],
    // On its roof a white frame runs along both long edges, the breadth of the balconies out from the deck, closed with slabs in some bays, slotted over
    // the terraces and open beside the piers. Four white walls stand on the roof, highest near the ends, and a low one runs along each end.
    bars: [
      { along: 'u', ends: [2, 55.6], section: [[22.96, 25.42], [22.96, 25.86], [23.2, 25.86], [23.2, 25.42]], tone: '#f4f2ec' },
      { along: 'u', ends: [2, 14.4], section: [[6.85, 25.42], [6.85, 25.86], [7.08, 25.86], [7.08, 25.42]], tone: '#f4f2ec' },
      { along: 'u', ends: [28.6, 55.6], section: [[6.85, 25.42], [6.85, 25.86], [7.08, 25.86], [7.08, 25.42]], tone: '#f4f2ec' },
      ...slots.flatMap(([l, r, south]) => [0.3, 0.7, 1.1].map((k): Bar => ({ along: 'u', ends: [l, r], section: ((n) => [[n - 0.13, 25.5], [n - 0.13, 25.82], [n + 0.13, 25.82], [n + 0.13, 25.5]] as Two[])(south ? 21.7 + k : 7.08 + k), tone: '#f4f2ec' }))),
      // The blue awning over the way in, which the aerial shows before the foot of the stair tower. Its height is estimated.
      { along: 'u', ends: [18.05, 21.95], section: [[1.32, 2.72], [1.32, 3.6], [-0.45, 2.92], [-0.45, 2.66]], tone: '#2f6cc4' },
    ],
    blocks: [{ at: [29.6, -2.6, 34.2, -0.9] as Box, z: [0, 2.25] as Two, tone: '#b3b4ae' }, ...([[2.1, 5.6], [10.4, 15], [19.4, 23.6], [28.4, 32.6], [37.4, 41], [45.8, 50]] as Two[]).flatMap(([l, r]): Block[] => [{ at: [l, 22.85, r, 23.05], z: [22.6, 24.3] }, ...(l > 34 || r < 15.5 ? [{ at: [l, 7.05, r, 7.25], z: [22.6, 24.3] } as Block] : [])])],
    flights: [
      { from: [57.12, 16.1], to: [57.12, 19.9], z: [0.08, 2.8], wide: 0.74, rail: 'solid' },
      { from: [56.4, 19.9], to: [56.4, 16.4], z: [2.8, 5.05], wide: 0.7, rail: 'solid' },
      { from: [0.66, 16.1], to: [0.66, 19.9], z: [0.08, 2.8], wide: 0.9, rail: 'solid' },
      { from: [1.6, 19.9], to: [1.6, 16.4], z: [2.8, 5.05], wide: 0.86, rail: 'solid' },
    ],
    other: ({ long }) => ({ rows: long > 5 ? [one('fixed', 0.7, 1.3, slabFloors.map((z) => z + 0.9), [long / 2])] : [] }),
  },
  // A block of six levels of 1985 over open parking. Its homes look out from balconies with closed parapets, in one run on the south-west and between piers on the north-east.
  'city-176930': {
    at: [385.24, -782.76],
    u: [0.7297, 0.6838],
    read: seen,
    slab: '#efece4',
    // Along the street the roof ends in a white screen that slants down behind, in three lengths that step back with the front, with a white ledge at its
    // foot over the top balconies, thin white walls standing square to it on the deck, and a lattice of steel where the first length is open.
    bars: [
      ...([[6, 10.6], [18.7, 31.8]] as Two[]).map((ends): Bar => ({ along: 'u', ends, section: [[2.7, 16.2], [2.7, 18.1], [3.1, 18.1], [4.25, 16.74], [4.9, 16.68], [4.9, 16.2]], tone: screen, slope: screenBack })),
      { along: 'u', ends: [10.6, 18.7], section: [[2.7, 16.2], [2.7, 16.68], [4.9, 16.68], [4.9, 16.2]], tone: screen },
      { along: 'u', ends: [31.8, 57.35], section: [[4.78, 16.2], [4.78, 18.5], [5.15, 18.5], [6.5, 16.74], [7.4, 16.68], [7.4, 16.2]], tone: screen, slope: screenBack },
      { along: 'u', ends: [57.35, 66.05], section: [[6.78, 16.2], [6.78, 18.1], [7.2, 18.1], [8.5, 16.8], [9.1, 16.68], [9.1, 16.2]], tone: screen, slope: screenBack },
    ],
    yard: {
      name: 'Low wing and yard',
      read: 'Lidar of January 2025 in slices and the aerial of December 2022: a low wing over parked cars joins the north-west end, with one flat gray roof at 2.75 meters, open along its side above a wall of 1.4. In the yard behind the south-east end a white generator stands on a concrete pad under and beside a small flat roof. The gray of the wing is read in the shade of the block and estimated for the light.',
      walls: [
        { line: [[0.35, 2.9], [0.35, 15.5], [3.7, 15.5]], z: [-0.1, 1.42], thick: 0.22 },
        { line: [[53.1, 25], [54.3, 25]], z: [0, 2.2], thick: 0.16, tone: screen },
        // The white rim of the pad.
        { line: [[53.05, 22.1], [53.05, 27.9], [57.6, 27.9], [57.6, 25.7]], z: [-0.05, 0.3], thick: 0.18, tone: screen },
      ],
      slabs: [
        { at: [0.12, 2.5, 6.1, 15.7], z: 2.7, thick: 0.45 },
        { at: [0.2, 2.58, 6.1, 15.62], z: 2.75, thick: 0.06, tone: '#5a6167' },
        { at: [53.1, 22, 57.55, 27.85], z: 0.12, thick: 0.2, tone: '#e3dbc7' },
        { at: [53.4, 22.2, 57.3, 23.7], z: 2.6, thick: 0.16, tone: '#a5a29a' },
      ],
      blocks: [
        ...[3, 6.1, 9.3, 12.4, 15.4].map((v): Block => ({ at: [0.2, v - 0.16, 0.5, v + 0.16], z: [0, 2.3] })),
        { at: [54.4, 24, 56, 27.2], z: [0.3, 1.75], tone: '#f1efe6' },
        { at: [54.5, 24.1, 55.9, 27.1], z: [0.1, 0.32], tone: '#4a4d4f' },
        { at: [54.36, 24.4, 54.4, 25.4], z: [0.6, 1.5], tone: '#8d918f' },
        { at: [56, 24.4, 56.04, 25.4], z: [0.6, 1.5], tone: '#8d918f' },
        { at: [54.75, 26.1, 55.65, 26.8], z: [1.75, 1.95], tone: '#9ea19d' },
        ...([[53.5, 23.6], [57.2, 23.6]] as Two[]).map(([u, v]): Block => ({ at: [u - 0.07, v - 0.07, u + 0.07, v + 0.07], z: [0, 2.45], tone: '#8d918f' })),
      ],
    },
    walls: [
      { line: [[6.15, 2.7], [6.15, 7.2]], z: [16.2, 18.1], tone: screen },
      { line: [[31.75, 2.7], [31.75, 7.4]], z: [16.2, 18.1], tone: screen },
      { line: [[57.35, 4.8], [57.35, 9.1]], z: [16.2, 18.1], tone: screen },
      { line: [[65.95, 6.8], [65.95, 11.2]], z: [16.2, 18.1], tone: screen },
      { line: [[65.95, 11.2], [65.95, 25.4], [57.5, 25.4]], z: [16.2, 16.85], thick: 0.16, tone: screen },
      { line: [[31.8, 4.95], [41.3, 4.95]], z: [18.4, 19.35], thick: 0.14, tone: '#d5d6d1' },
      ...[17.3, 18.1, 18.8, 19.5].map((z): Partition => ({ line: [[10.6, 4.5], [18.7, 4.5]], z: [z - 0.09, z], thick: 0.09, tone: steel })),
      { line: [[6.2, 20.05], [31.8, 20.05]], z: [16.2, 16.72], thick: 0.16, tone: screen },
      { line: [[31.95, 21.85], [48.7, 21.85]], z: [16.2, 16.72], thick: 0.16, tone: screen },
      { line: [[53.1, 21.85], [57.4, 21.85]], z: [16.2, 16.72], thick: 0.16, tone: screen },
    ],
    blocks: [
      ...([[10.6, 4, 8.4], [18.75, 4, 8.4], [27.5, 3.4, 8.4], [35.8, 5.6, 10.6], [40.1, 5.6, 10.6], [44.3, 5.6, 10.6], [53.1, 5.6, 10.6], [61.4, 7.6, 12.6]] as const).map(([u, v0, v1]): Block => ({ at: [u - 0.15, v0, u + 0.15, v1], z: [16.2, 18], tone: screen })),
      ...spread(10.1, 19.2, 7).map((u): Block => ({ at: [u - 0.05, 4.44, u + 0.05, 4.56], z: [16.6, 19.5], tone: steel })),
      // The legs of the two platforms.
      ...platforms.flatMap(([u0, v0, u1, v1]) => spread(u0, u1, 4).flatMap((u) => [v0 + 0.1, v1 - 0.1].map((v): Block => ({ at: [u - 0.07, v - 0.07, u + 0.07, v + 0.07], z: [16.3, 17.1], tone: '#7d8280' })))),
    ],
    slabs: [
      ...([[4.7, 1.6, 32.8, 2.9], [4.7, 2.8, 6.2, 5.5], [31.7, 3.7, 58.6, 5], [31.7, 2.8, 32.8, 3.8], [57.3, 6, 67, 7], [57.3, 4.9, 58.6, 6.1], [65.9, 6.9, 67, 9.7]] as Box[]).map((at): Slab => ({ at, z: 16.66, thick: 0.42, tone: screen })),
      ...platforms.map((at): Slab => ({ at, z: 17.25, thick: 0.16, rails: 'nesw', tone: '#8a8f8d' })),
    ],
    rail: '#8d9290',
    tops: [
      {
        z: 16.35,
        fans: [
          { at: [[8, 15.2], [9, 15.2], [10, 15.2], [8, 17.6], [9.6, 17.6], [19.8, 15.5], [20.7, 15.5], [21.5, 15.5], [20.2, 17.7], [21.3, 17.7], [24.3, 15.5], [25.3, 15.5], [26, 15.5], [24.4, 17.7], [25.9, 17.7], [37, 15.4], [38.6, 15.4], [37, 17.5], [38.6, 17.5], [44.5, 17.8], [45.5, 17.8], [46.4, 17.8], [44.6, 19.6], [46, 19.6], [51.3, 17.8], [52.3, 17.8], [53, 17.8], [51.4, 19.6], [52.8, 19.6], [62.5, 18.6], [63.5, 18.6], [64.2, 18.6], [62.6, 21.1], [64.1, 21.1]], size: 0.8, up: [0.08, 0.95] },
        ],
        // The white machines on the two platforms.
        packs: [
          { at: [24.7, 9, 25.8, 12.8], up: [0.9, 3], fans: 1 },
          { at: [26.4, 9.2, 29, 10.4], up: [0.9, 3.1] },
          { at: [26.6, 11.4, 28.4, 12.5], up: [0.9, 3] },
          ...[51.2, 52.4, 53.6].map((u) => ({ at: [u, 11.6, u + 1, 13] as Box, up: [0.9, 3.1] as Two })),
        ],
        // Trays of cable and ducts across the deck.
        ducts: [
          { path: [[6, 14.2], [32.4, 14.2]], wide: 0.45, deep: 0.12, up: 0.3 },
          { path: [[6, 11], [24, 11]], wide: 0.7, deep: 0.25, up: 0.42 },
          { path: [[14.4, 5], [14.4, 10.8]], wide: 0.7, deep: 0.25, up: 0.42 },
          { path: [[32, 13.3], [38.5, 13.3], [42, 16.4], [54, 16.4], [55.5, 15.8], [65.4, 15.8]], wide: 1.1, deep: 0.2, up: 0.36 },
          { path: [[32.6, 14], [32.6, 21.4]], wide: 0.4, deep: 0.12, up: 0.24 },
          { path: [[65.2, 16], [65.2, 25]], wide: 0.8, deep: 0.25, up: 0.42 },
          { path: [[22.5, 16.9], [24.5, 16.9]], wide: 0.4, deep: 0.3, up: 0.4 },
          { path: [[47.5, 18.8], [50.4, 18.8]], wide: 0.4, deep: 0.3, up: 0.4 },
        ],
        pipes: [[8.8, 8.6], [10.4, 8.4], [12.6, 8.7], [15.2, 8.7], [17.6, 8.6], [9, 10], [9, 12.6], [34.4, 9.6], [46, 12.2], [60.2, 14], [29, 18.6]],
        exhausts: [[33.4, 18.4]],
        stains: ([[20, 11.8, 6, 2.4], [12, 13, 5, 1.6], [28.6, 16.6, 4, 3], [36.6, 11, 5, 2.4], [48.6, 19.6, 3, 2], [59.4, 20.4, 5, 3], [44.6, 13.4, 5, 2], [16, 18.8, 6, 1.4]] as const).map(([u, v, a, c]) => ({ at: [u, v] as Two, size: [a, c] as Two })),
      },
    ],
    fronts: [
      { line: [31.8, 2.8, 6.1, 2.8], top: 16, rule: false, rows: [one('slider', 1.5, 1.3, parkFloors.map((z) => z + 0.85), [16.6])], open: [carsUnder([6.5, 31.4]), ...([[6.6, 10.2], [10.8, 14.2], [18.9, 22.7], [23.3, 27.1], [27.7, 31.3]] as Two[]).map(parkBay)] },
      { line: [57.3, 4.9, 31.8, 4.9], top: 16, rule: false, rows: [one('slider', 1.3, 1.3, parkFloors.map((z) => z + 0.85), [39.4])], open: [carsUnder([32.2, 56.9]), ...([[33.9, 36.9], [42, 44.6], [45.3, 48.9], [49.5, 53], [53.7, 57]] as Two[]).map(parkBay)] },
      { line: [66, 6.9, 57.3, 6.9], top: 16, rule: false, open: [carsUnder([57.7, 65.6]), ...([[57.8, 61.2], [61.9, 65.5]] as Two[]).map(parkBay)] },
      { line: [3.8, 20.1, 31.9, 20.1], top: 16, rule: false, open: [carsUnder([6.6, 31.5]), parkBay([6.6, 31.5])] },
      { line: [31.9, 21.9, 48.9, 21.9], top: 16, rule: false, rows: [one('slider', 1.5, 1.3, parkFloors.map((z) => z + 0.85), [34.2, 37.6])], open: [carsUnder([32.3, 48.5]), parkBay([40.3, 48.6])] },
      { line: [53, 21.9, 57.4, 21.9], top: 16, rule: false, open: [carsUnder([53.2, 57.2]), parkBay([53.2, 57.2])] },
      { line: [57.4, 25.5, 66, 25.5], top: 16, rule: false, rows: [one('slider', 1.6, 1.3, parkFloors.map((z) => z + 0.85), [59.8, 63.6])], open: [carsUnder([57.8, 65.6])] },
    ],
    other: ({ long, mid }) => (long > 9 ? { rows: [one('slider', 1.2, 1.2, parkFloors.map((z) => z + 0.95), [long * 0.3, long * 0.7])] } : long > 3.6 && mid[1] > 23.5 && mid[0] < 54 ? {} : { rows: [] }),
  },
  // The long canopy before its north-east side, over the drive.
  'lid--109+070': {
    at: [385.24, -782.76],
    u: [0.7297, 0.6838],
    read: seen,
    fronts: [],
    other: () => undefined,
    blocks: ([[8, 1.5], [14, 1.5], [20, 1.5], [26, 1.5], [34.8, 0.4], [37.6, 0.4], [42.4, 1.5], [48.2, 1.5], [53.8, 2.7], [57.2, 3.4], [61.6, 4.1], [65.8, 4.7]] as Two[]).map(([u, v]): Block => ({ at: [u - 0.12, v - 0.12, u + 0.12, v + 0.12], z: [0, 2.5], tone: 'trim' })),
  },
  // Four floors of homes over parking, under a seamed hip roof with a raised corner at two ends. Balconies stand in stacks at the corners and on the long
  // sides, and an open way of five meters leads through the middle.
  'city-772051': {
    at: [150.9, -1036.04],
    u: [0.9927, -0.1204],
    read: seen,
    rail: '#2f3234',
    fronts: [
      { line: [1.8, 7.9, 1.8, 39.4], top: 14.7, rule: false, ...courtSide([12.7, 17.4], [31.9, 36.4], [22, 27.2], [19, 23.6, 25.7, 30.2], [10.3, 38]) },
      { line: [27.5, 41, 27.4, 7.2], top: 14.7, rule: false, ...courtSide([31.5, 36], [12, 16.7], [22, 27.8], [18.2, 23, 25.1, 29.6], [9.6, 38.6]) },
      { line: [1.2, 39.4, 1.2, 48.1], top: 14.7, rule: false, open: [porches([39.7, 47.8], 2)], rows: [airing(41.8, 45.7)] },
      { line: [1.2, 48.1, 8.2, 48.1], top: 14.7, rule: false, open: [porches([1.5, 7.9], 1)], rows: [airing(4.7)] },
      { line: [28.2, 7.2, 28.2, 0.4], top: 14.7, rule: false, open: [porches([0.7, 6.9], 1)], rows: [airing(3.8)] },
      { line: [28.2, 0.4, 18.3, 0.4], top: 14.7, rule: false, open: [porches([18.6, 27.9], 2)], rows: [airing(21, 25.6)] },
      { line: [18.3, 2.1, 7, 2.1], top: 14.7, rule: false, open: [porches([7.6, 14.8], 1)], rows: [one('slider', 1.5, 1.6, [4.85, 8.6, 12.5], [16.5]), airing(9.6, 13.2)] },
      { line: [8.2, 47, 22.5, 47], top: 14.7, rule: false, open: [porches([15.4, 21.4], 1)], rows: [one('slider', 1.5, 1.6, [4.85, 8.6, 12.5], [9.8, 13.2]), airing(10.6, 14.6, 18.6)] },
      { line: [7, 1.4, 0.9, 1.4], rule: false, rows: [one('slider', 1.4, 1.6, [4.85, 8.6, 12.5], [2.6, 5.2]), airing(3.9)] },
      { line: [0.9, 1.4, 0.9, 7.9], rule: false, rows: [one('slider', 1.4, 1.6, [4.85, 8.6, 12.5], [3.2, 6]), airing(4.6)] },
      { line: [22.5, 47.3, 28.5, 47.2], rule: false, rows: [one('slider', 1.4, 1.6, [4.85, 8.6, 12.5], [24.2, 26.9]), airing(25.5)] },
      { line: [28.5, 47.2, 28.5, 41], rule: false, rows: [one('slider', 1.4, 1.6, [4.85, 8.6, 12.5], [42.6, 45.5]), airing(44)] },
    ],
  },
  // Four floors over a closed ground floor, looking east over the seawall. Three bays stand forward there, open in front from pier to pier, with a closed parapet at each floor.
  'city-440683': {
    at: [538.01, -670.17],
    u: [0.915, -0.4035],
    read: seen,
    fronts: [
      ...([[22.3, 6.5, 13.1], [22.8, 18.7, 25.3], [23.2, 30.8, 37.4]] as const).map(([u, v0, v1]): Front => ({ line: [u, v1, u, v0], rule: false, open: [{ m: [v0 + 0.3, v1 - 0.3], z: [2.95, 15], deep: 2.1, floors: seawallFloors, rail: 'solid', high: 0.75, rows: [{ as: 'patio', size: [4.6, 2.25], z: seawallFloors.map((z) => z + 0.03), m: [(v0 + v1) / 2], panes: 4 }] }] })),
      // Between the bays the wall lies back under the eave of the big roof, behind a terrace over the ground floor (aerial and lidar). What is in it no source shows: doors on the terrace and windows above are an estimate, set as on the ends.
      ...([[19.62, 18.7, 19.42, 13.1], [20.09, 30.8, 19.89, 25.3]] as const).map(([u, v, w, x]): Front => ({ line: [u, v, w, x], foot: 2.45, top: 15.2, rule: false, rows: [{ as: 'patio', size: [2.4, 2.2], z: [2.6], m: [(v + x) / 2] }, one('slider', 1.8, 1.4, seawallFloors.slice(1).map((z) => z + 0.85), [x + 1.6, v - 1.6])] })),
      { line: [2.4, 39, 19.6, 39], rule: false, rows: [{ as: 'patio', size: [2.2, 2.2], z: seawallFloors.map((z) => z + 0.03), m: [4.95, 16.1] }, one('slider', 1.6, 1.4, seawallFloors.map((z) => z + 0.85), [8.8, 12.2])], bal: [{ m: [3.4, 6.5], z: seawallFloors, deep: 1.8, rail: 'solid', high: 0.75 }, { m: [14.5, 17.7], z: seawallFloors, deep: 1.8, rail: 'solid', high: 0.75 }] },
      // The north end: a bay with a flat roof to the west, and beside it the wall stands back behind a terrace over the ground floor. Windows and doors on it are set as on the south end.
      { line: [10, 0.4, 0.8, 0.4], rule: false, rows: [one('slider', 1.6, 1.4, [0.95, ...seawallFloors.map((z) => z + 0.85)], [2.9, 7.9])] },
      { line: [18.8, 3.2, 10, 3.2], foot: 3.1, rule: false, rows: [{ as: 'patio', size: [2.4, 2.2], z: [3.13], m: [12.4, 16.4] }, one('slider', 1.8, 1.4, seawallFloors.slice(1).map((z) => z + 0.85), [12.4, 16.4])] },
      { line: [18.8, 6.4, 18.8, 3.2], foot: 3.1, rule: false, rows: [{ as: 'patio', size: [1.8, 2.2], z: seawallFloors.map((z) => z + 0.03), m: [5.1] }] },
      { line: [22.2, 0.4, 10, 0.4], rule: false, rows: [one('slider', 1.5, 1.1, [1.1], [12.6, 16.4, 20])] },
    ],
    slabs: seawallFloors.slice(1).map((z): Slab => ({ at: [18.8, 3.3, 21.9, 6.4], ring: [[18.8, 3.3], [21.9, 6.4], [18.8, 6.4]], z })),
    walls: [
      ...seawallFloors.slice(1).map((z): Partition => ({ line: [[18.85, 3.4], [21.85, 6.4]], z: [z, z + 0.75], thick: 0.12 })),
      // The terrace has a low wall round it, and so have the two between the bays. The flat roofs lie between two higher walls each.
      { line: [[10.1, 0.5], [22.1, 0.5], [22.2, 6.4]], z: [3, 3.85], thick: 0.2 },
      { line: [[22.65, 13.1], [22.65, 18.7]], z: [2.4, 3.3], thick: 0.2 },
      { line: [[23.05, 25.3], [23.05, 30.8]], z: [2.4, 3.3], thick: 0.2 },
      ...([[[18.9, 6.4], [22.7, 6.5]], [[19, 13], [22.8, 13]], [[19.3, 18.8], [23.2, 18.75]], [[19.5, 25.2], [23.4, 25.2]], [[19.8, 30.9], [23.6, 30.9]], [[20, 37.4], [23.7, 37.4]]] as Two[][]).map((line): Partition => ({ line, z: [15.3, 16.25], thick: 0.3, tone: '#f3f1ec' })),
      { line: [[0.8, 0.3], [0.8, 4.4]], z: [15.3, 16.7], thick: 0.34, tone: '#f3f1ec' },
      { line: [[9.8, 0.3], [9.8, 3.8]], z: [15.3, 16.3], thick: 0.34, tone: '#f3f1ec' },
    ],
    yard: {
      name: 'Pool deck and bays',
      read: 'Aerial of December 2022: three dark loungers stand slanting along the south edge of the pool, and a block of concrete lies at the head of each bay. Their heights are the ordinary ones.',
      walls: [[10.4, 47.6], [13.1, 47.7], [15.8, 47.7]].flatMap(([u, v]): Partition[] => {
        const [m, n] = [Math.cos(0.7), Math.sin(0.7)]
        return [{ line: [[u - m * 0.95, v + n * 0.95], [u + m * 0.95, v - n * 0.95]], z: [0.22, 0.34], thick: 0.64, tone: '#6d655e' }, { line: [[u - m * 0.95, v + n * 0.95], [u - m * 0.4, v + n * 0.4]], z: [0.34, 0.7, 0.34, 0.36], thick: 0.64, tone: '#7a7169' }]
      }),
      blocks: Array.from({ length: 14 }, (_, i): Block => ({ at: [-0.85, 5.6 + 2.93 * i - 0.85, -0.68, 5.6 + 2.93 * i + 0.85], z: [0, 0.14], tone: '#e5e0d4' })),
    },
    // A round table and its chairs on the terrace, and pots along its wall (aerial).
    blocks: [
      { at: [14.6, 1.4, 15.5, 2.3], z: [3.78, 3.85], tone: '#eceae3' },
      { at: [14.98, 1.78, 15.12, 1.92], z: [3.1, 3.78], tone: '#c9c6bd' },
      ...([[13.9, 1.6], [15.9, 1.7], [14.8, 0.95], [14.9, 2.55]] as Two[]).map(([u, v]): Block => ({ at: [u, v, u + 0.42, v + 0.42], z: [3.1, 3.55], tone: '#4a443e' })),
      ...([[18.2, 0.9], [19.6, 0.9], [21, 1], [21.3, 2.6], [21.4, 4.2], [11.4, 0.85]] as Two[]).flatMap(([u, v]): Block[] => [{ at: [u, v, u + 0.45, v + 0.45], z: [3.1, 3.5], tone: '#9a5f49' }, { at: [u - 0.12, v - 0.12, u + 0.57, v + 0.57], z: [3.5, 4.05], tone: '#5f7340' }]),
    ],
  },
  // Homes on two floors with a gallery along the court. Eight posts carry it, over a low wall at the ground.
  'city-440644': {
    at: [288.94, -553.76],
    u: [0.9065, -0.4223],
    read: seen,
    fronts: [
      { line: [17.6, 33.3, 17.6, 1.6], rule: false, open: [{ m: [1.9, 33], z: [0.05, 5], deep: 1.5, floors: [2.62], rail: 'bars', curb: 0.6, posts: 8, post: 0.18, rows: [doors([0.05, 2.64], spread(2, 33, 8).map((m) => m - 1)), one('slider', 1.6, 1.25, [0.95, 3.5], spread(2, 33, 8).map((m) => m + 0.75))] }] },
      { line: [14.3, 45.8, 26.3, 45.8], bare: [[14.3, 15.5]] },
    ],
  },
  // Four new homes in a row, three floors under roof decks with a stair head each. The first three are on the aerial of January 2023, the
  // fourth only in the lidar of January 2025. That shows their walls, rims, balconies and shades; what is in the walls is an estimate.
  'osm-522962750': {
    at: [86, -944.2],
    u: [0.9994, 0.035],
    read: seen,
    frame: '#3a3f41',
    door: '#6b4a33',
    rail: '#3a3f41',
    fronts: [
      { line: [22.5, 17.1, 22.5, 8.1], rule: false, rows: [car(14.4), one('entry', 1.3, 2.5, [0.1], [10]), one('fixed', 2.6, 2, [5.5], [10.6, 14.8]), { as: 'patio', size: [4.4, 2.45], z: [8.35], m: [12.8], panes: 4 }] },
      { line: [22.1, 25.5, 22.1, 17.1], rule: false, rows: [car(20.6), one('entry', 1.3, 2.5, [0.1], [24.2]), one('fixed', 2.6, 2, [5.5, 8.95], [19.4, 23.2])] },
      { line: [23.5, 8.1, 23.5, 5], rule: false, rows: [one('entry', 1.3, 2.5, [0.1], [6.6]), one('fixed', 1.8, 2, [5.5, 8.95], [6.6])] },
      { line: [24, 2.4, 24, -3.5], rule: false, rows: [one('entry', 1.3, 2.5, [0.1], [-2.2]), one('fixed', 2.4, 2, [5.5, 8.95], [-1])] },
      { line: [6.1, -0.2, 6.1, 8.1], rule: false, rows: [car(3), one('fixed', 2.2, 1.9, [5.2], [2, 5.8]), { as: 'patio', size: [4.4, 2.45], z: [8.35], m: [4], panes: 4 }] },
      { line: [1.5, 12, 1.5, 22.3], rule: false, rows: [one('patio', 2.6, 2.3, [0.1], [14.4, 19.9]), one('fixed', 2.2, 1.9, [5.4], [14.4, 19.9]), { as: 'patio', size: [3.4, 2.45], z: [8.35], m: [14.6, 19.8], panes: 3 }] },
      { line: [14, -6.5, 14, -0.2], rule: false, rows: [one('patio', 2.6, 2.3, [0.1], [-3.4]), one('fixed', 2.4, 1.9, [5.4], [-3.4]), { as: 'patio', size: [3.4, 2.45], z: [8.35], m: [-3.4], panes: 3 }] },
    ],
    slabs: [
      { at: [22.5, 8.4, 23.9, 16.9], z: 8.32, rails: 'nes', as: 'glass' },
      { at: [4.4, 0.4, 6.1, 8], z: 8.32, rails: 'wns', as: 'glass' },
      { at: [2.5, 1.2, 4.4, 8], z: 4.9, rails: 'wn', as: 'glass' },
      { at: [0.1, 12.2, 1.5, 22.2], z: 8.32, rails: 'wns', as: 'glass' },
      { at: [12.6, -6.3, 14, -0.3], z: 8.32, rails: 'wns', as: 'glass' },
      { at: [3.7, 22.3, 7.1, 26], z: 8.32, rails: 'wsn', as: 'glass' },
    ],
    other: ({ long }) => (long > 2.4 ? { rows: [one('fixed', Math.min(1.5, long - 0.9), 1.9, [1.3, 5.5, 8.95], long > 7 ? [long * 0.2, long * 0.5, long * 0.8] : [long / 2])] } : {}),
  },
  // A small office house of 1996 by the water, white with two towers under green hips and pale awnings, with long windows to the east, a terrace
  // there and a stair of two flights up the west end. The towers, the awnings, the stair and the terrace are on the aerial and in the lidar.
  'city-764264': {
    at: [454.54, -855.34],
    u: [0.9014, -0.4329],
    read: seen,
    frame: '#c9ccc9',
    rail: '#e9e7e0',
    fronts: [
      { line: [26.9, 21.6, 26.9, 10.1], rule: false, rows: [{ as: 'fixed', size: [7.2, 2.1], z: [1.6, 5.2], m: [14.4], panes: 6 }, one('fixed', 1, 1.6, [5.2], [18.75, 20.3]), one('fixed', 2, 1.8, [1.6], [19.6])], bands: [...[4.3, 8.2].map((z): Band => ({ m: [10.4, 21.4], z: [z, z + 0.2], out: 0.06, tone: 'trim' })), ...[18.75, 20.3].map(awning)] },
      { line: [27, 10.1, 27, 4.3], rule: false, rows: [{ as: 'fixed', size: [4, 1.9], z: [5], m: [7], panes: 4 }, { as: 'patio', size: [3.2, 2.3], z: [1.3], m: [7.4], panes: 3 }, one('fixed', 1.1, 1, [8.4], [5.8, 8.4])], bands: [{ m: [4.8, 9.2], z: [7, 7.18], out: 0.85, tone: '#a9c4bd' }] },
      { line: [27, 4.3, 21.5, 4.3], rule: false, rows: [one('patio', 2.6, 2.3, [1.3], [24.25]), one('fixed', 2.4, 1.7, [5.1], [24.25])] },
      { line: [12, 21.6, 26.9, 21.6], rule: false, rows: [one('fixed', 1.4, 1.7, [1.5, 5], [17, 20.8, 23.8]), one('entry', 1.1, 2.3, [1.4], [13.1])], bands: [17, 20.8, 23.8].map(awning) },
      { line: [2.8, 22.2, 12, 22.2], rule: false, rows: [one('fixed', 1.4, 1.7, [1.5, 5], [5.4, 9.2])] },
      { line: [2.8, 13, 2.8, 22.2], rule: false, rows: [one('fixed', 1.3, 1.7, [5], [16, 20.5]), one('fixed', 1.3, 1.7, [1.5], [20.5])], bands: [{ m: [14.3, 18], z: [7, 7.18], out: 0.6, tone: '#a9c4bd' }, { m: [19.6, 21.4], z: [7, 7.18], out: 0.6, tone: '#a9c4bd' }] },
      { line: [15.2, 10.1, 3.5, 10.1], rule: false, rows: [one('fixed', 1.4, 1.7, [1.5, 5], [6.8, 9.8, 12.8])] },
      { line: [3.5, 10.1, 3.5, 13], rule: false, rows: [one('entry', 1.2, 2.3, [4.75], [11.6])] },
    ],
    blocks: [
      { at: [3.5, 6.5, 4.1, 10.1], z: [0, 8.95] },
      { at: [27, 8.4, 31, 16.4], z: [0, 1.25], tone: '#cbc6ba' },
      { at: [12, 22.2, 14.2, 24.2], z: [0, 1.35], tone: '#cbc6ba' },
      { at: [-0.05, 15.9, 1.6, 19.8], z: [0, 3.05] },
      { at: [2.6, 22.5, 11.9, 22.72], z: [0, 1.4] },
      { at: [-1.3, 9.9, -1.1, 19.9], z: [0, 1.7] },
    ],
    slabs: [
      { at: [0.1, 10.4, 3.5, 12.8], z: 4.72, rails: 'nw', as: 'solid', thick: 0.3 },
      { at: [-1.1, 15.9, 1.6, 17.1], z: 3.08, rails: 'w', as: 'solid', thick: 0.3 },
    ],
    flights: [
      { from: [-0.5, 10.3], to: [-0.5, 15.9], z: [0, 3.08], wide: 1.1, rail: 'solid' },
      { from: [0.75, 15.9], to: [0.75, 12.8], z: [3.08, 4.72], wide: 1.2, rail: 'solid' },
    ],
    other: ({ long }) => ({ rows: long > 2.6 ? [one('fixed', 1.2, 1.6, [1.5, 5], [long / 2])] : [] }),
  },
  // A closed box of 1985 with round corners that stands over an open ground floor.
  'city-742459': {
    at: [312.95, -675.28],
    u: [0.7478, -0.6639],
    read: seen,
    fronts: [],
    other: ({ long, low }) => (low > 6 && long > 8 ? { open: [{ m: [0.8, long - 0.8], z: [0.05, 2.45], deep: 3.2, posts: Math.round(long / 6) - 1, post: 0.45, rows: [{ as: 'fixed', size: [long * 0.5, 2], z: [0.15], m: [long * 0.45], panes: 7 }, doors([0.05], [long * 0.85])] }], bands: [{ m: [0, long], z: [2.45, 2.7], out: 0.06, tone: 'trim' }, { m: [0, long], z: [5.1, 5.2], out: 0.05, tone: 'trim' }] } : {}),
  },
}
/** A gallery of the long slab: its upper floor with a pierced rail, open where the stair comes up, and a low wall at the ground. */
function longGallery([l, r]: Two, stair: number): Open[] {
  const share = (r - l) / 4
  const middles = [0.5, 1.5, 2.5, 3.5].map((k) => l + share * k)
  return [{ m: [l, r], z: [0.05, 5.3], deep: 1.5, floors: [2.85], rail: 'lattice', gap: [stair - 0.65, stair + 0.65], posts: 3, post: 0.3, rows: [doors([0.05, 2.87], middles.map((m) => m - 1.5)), one('hung', 1.5, 1.4, [0.8, 3.65], middles.map((m) => m + 0.7))] }]
}
