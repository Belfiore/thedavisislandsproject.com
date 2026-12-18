// The blocks around the Village for the present day: one plain mass per building, on its real
// outline, at its lidar height, under the roof form the lidar shows. No openings, colours or
// trim are drawn: nothing is known about them. Each building is its own part and carries where
// its outline and height come from. Tree crowns found in the lidar stand as instances.
//
// That plain mass is the record, and it is what the Blender exchange and the tests read. The
// map lays a dressing over it (`dress`, `adorn`): wall and roof tones, a rim to a flat roof,
// plant on the roof, rows of windows on the larger blocks. The dressing is chosen by rule from
// the building's id, shape and size. It is never a statement about the building, it never moves
// an outline, and it never stands above the highest return the lidar measured.
//
// Present day only (research ADR-3202): `surroundings` is called for the survey year alone.
import { ShapeUtils, Vector2 } from 'three'
import { canopy, sceneScope, sourceTitle, surroundings as around, type SceneBuilding } from '../../content/scene'
import { surveyed } from '../../content/streetscape'
import { local, type Building } from '../geo'
import { atPool } from '../pool'
import { Tools, type Face, type Model, type Provenance } from './parts'
import { street, world, type V } from './route'

export type XY = [number, number]
const wall = '#e4ddcd',
  deck = '#cdc8bc',
  slope = '#a9a297',
  rim = '#d6cfbf'
/** The tones a building is drawn in: its walls, a flat roof, a pitched roof, and the rim of a parapet. */
export type Tones = { wall: string; deck: string; slope: string; rim: string }
/** The record's own tones: nothing is known of any building's colours, so all share these. */
export const plain: Tones = { wall, deck, slope, rim }
// The ground the masses stand on, and the floor line of the street's own buildings.
const foot = -0.3,
  floor = 0.16

const area = (ring: XY[]) => ring.reduce((n, [x, y], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2
/** The outline in street metres, open (no repeated corner), counter-clockwise, without stub edges. */
export function outline(ring: [number, number][]): XY[] {
  const pts = ring.slice(0, -1).map((p): XY => street(...(local(p) as [number, number])) as XY)
  const clean = pts.filter(([s, d], i) => {
    const [u, v] = pts[(i + pts.length - 1) % pts.length]
    return Math.hypot(s - u, d - v) > 0.05
  })
  return area(clean) < 0 ? clean.reverse() : clean
}
const cross = (a: XY, b: XY, c: XY, d: XY) => {
  const side = (p: XY, q: XY, r: XY) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
}
const simple = (ring: XY[]) => {
  for (let i = 0; i < ring.length; i++)
    for (let j = i + 2; j < ring.length; j++) {
      if (i === 0 && j === ring.length - 1) continue
      if (cross(ring[i], ring[(i + 1) % ring.length], ring[j], ring[(j + 1) % ring.length])) return false
    }
  return true
}
/** The outline moved inward by `by` metres, or nothing when it would fold over itself. */
export function inset(ring: XY[], by: number): XY[] | undefined {
  const n = ring.length
  const moved = ring.map((p, i): XY => {
    const a = ring[(i + n - 1) % n],
      b = ring[(i + 1) % n]
    const e1 = [p[0] - a[0], p[1] - a[1]],
      e2 = [b[0] - p[0], b[1] - p[1]]
    const l1 = Math.hypot(e1[0], e1[1]) || 1,
      l2 = Math.hypot(e2[0], e2[1]) || 1
    // Inward normals of the two edges that meet here, for a counter-clockwise ring.
    const n1 = [-e1[1] / l1, e1[0] / l1],
      n2 = [-e2[1] / l2, e2[0] / l2]
    const bis = [n1[0] + n2[0], n1[1] + n2[1]]
    const len = Math.hypot(bis[0], bis[1])
    if (len < 0.2) return [p[0] + n1[0] * by, p[1] + n1[1] * by]
    const reach = Math.min(by / ((len * len) / 2), by * 3)
    return [p[0] + bis[0] * reach, p[1] + bis[1] * reach]
  })
  const kept = area(moved)
  if (kept <= 0 || kept >= area(ring) || !simple(moved)) return
  // No corner may cross to the far side of the building.
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (j !== i && j !== (i + n - 1) % n && cross(ring[i], moved[i], ring[j], ring[(j + 1) % n])) return
  return moved
}
/** The outline without jogs smaller than `by` metres, for laying a roof over it. */
export function smooth(ring: XY[], by: number): XY[] {
  const far = (a: XY, b: XY, p: XY) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / len
  }
  const run = (pts: XY[]): XY[] => {
    if (pts.length < 3) return pts
    let k = 0,
      most = 0
    for (let i = 1; i < pts.length - 1; i++) {
      const d = far(pts[0], pts[pts.length - 1], pts[i])
      if (d > most) [most, k] = [d, i]
    }
    return most <= by ? [pts[0], pts[pts.length - 1]] : [...run(pts.slice(0, k + 1)).slice(0, -1), ...run(pts.slice(k))]
  }
  // Split the ring at its two farthest-apart corners so each half has fixed ends.
  let split = 0
  for (let i = 1; i < ring.length; i++) if (Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]) > Math.hypot(ring[split][0] - ring[0][0], ring[split][1] - ring[0][1])) split = i
  const out = [...run(ring.slice(0, split + 1)).slice(0, -1), ...run([...ring.slice(split), ring[0]]).slice(0, -1)]
  return out.length >= 3 && area(out) > 0 ? out : ring
}
/** The smallest rectangle around an outline: its middle, its long and short directions and sizes. */
export function box(ring: XY[]) {
  let best: { fill: number; c: XY; u: XY; v: XY; l: number; w: number } | undefined
  for (let i = 0; i < ring.length; i++) {
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len < 0.5) continue
    const u: XY = [(b[0] - a[0]) / len, (b[1] - a[1]) / len],
      v: XY = [-u[1], u[0]]
    const us = ring.map((p) => p[0] * u[0] + p[1] * u[1]),
      vs = ring.map((p) => p[0] * v[0] + p[1] * v[1])
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]
    const size = (u1 - u0) * (v1 - v0)
    if (best && size >= best.l * best.w) continue
    const mid = (k: number, m: number): XY => [u[0] * k + v[0] * m, u[1] * k + v[1] * m]
    const c = mid((u0 + u1) / 2, (v0 + v1) / 2)
    best = u1 - u0 >= v1 - v0 ? { fill: 0, c, u, v, l: u1 - u0, w: v1 - v0 } : { fill: 0, c, u: v, v: [-u[0], -u[1]], l: v1 - v0, w: u1 - u0 }
  }
  if (!best) return
  best.fill = area(ring) / (best.l * best.w)
  return best
}
const cap = (t: Tools, color: string, ring: XY[], z: number, holes: XY[][] = []) => {
  const all = [...ring, ...holes.flat()]
  for (const [a, b, c] of ShapeUtils.triangulateShape(
    ring.map(([x, y]) => new Vector2(x, y)),
    holes.map((h) => h.map(([x, y]) => new Vector2(x, y))),
  ))
    t.quad(color, [...all[a], z], [...all[b], z], [...all[c], z])
}
const sides = (t: Tools, color: string, ring: XY[], z: number, top: number) => {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length]
    t.quad(color, [...a, z], [...b, z], [...b, top], [...a, top])
  }
}
/** How one building was drawn, for the tests and the scene's notes. */
export type Massing = 'flat' | 'parapet' | 'gable' | 'hip' | 'pitched, schematic' | 'flat at the median height' | 'stepped, schematic'

const within = (p: XY, ring: XY[]) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i],
      [bx, by] = ring[j]
    if (ay > p[1] !== by > p[1] && p[0] < ax + ((p[1] - ay) / (by - ay)) * (bx - ax)) inside = !inside
  }
  return inside
}
/**
 * The levels a flat roof steps up through above its largest one, lowest first: the height of
 * each and the share of the outline that stands at least that high.
 *
 * The lidar summary gives a roof's largest level (the deck), its median return and its 98th
 * percentile. Where the median stands clear of the deck, half the outline is at least that high.
 * Where the 98th percentile stands clear of everything else, a small part of the roof (a tower,
 * a plant room, a lift overrun) reaches it, drawn on 3% of the outline. Where that last step is
 * taller than three storeys, a step is drawn halfway up it on an eighth of the outline: the
 * summary records no level there, so that one is assumed, and the massing is called schematic.
 */
export function levels(b: SceneBuilding): [height: number, share: number][] {
  const { value, top } = b.height
  const deck = b.roof.deck ?? value
  const out: [number, number][] = []
  let last = deck
  if (value - deck >= 1.5) out.push([(last = value), 0.5])
  if (top - last >= 9) out.push([(last + top) / 2, 0.125])
  if (top - last >= 2.5) out.push([top, 0.03])
  return out
}
/** A block tall or large enough to be told apart from across the island. */
const landmark = (b: SceneBuilding) => b.area >= 1500 || b.height.top - (b.roof.deck ?? b.height.value) >= 8
type Wall = { a: XY; b: XY; out: XY }
type Tier = { base: number; top: number; roofs: XY[][]; walls: Wall[] }
/**
 * Where the upper levels of a stepped roof stand. Nothing records that, so each level is given
 * the part of the outline deepest inside it, squared to the building's own long direction: the
 * innermost half, then the innermost eighth, and so on. `grain` is how many cells the outline is
 * cut into along the side of a square of its area.
 */
export function tiers(b: SceneBuilding, ring: XY[], holes: XY[][] = [], grain = 44): Tier[] {
  const steps = levels(b)
  const r = steps.length ? box(ring) : undefined
  if (!r) return []
  const cell = Math.max(0.9, Math.sqrt(Math.abs(area(ring))) / grain)
  const nx = Math.max(1, Math.round(r.l / cell)),
    ny = Math.max(1, Math.round(r.w / cell))
  const cx = r.l / nx,
    cy = r.w / ny
  const at = (k: number, m: number): XY => [r.c[0] + r.u[0] * k + r.v[0] * m, r.c[1] + r.u[1] * k + r.v[1] * m]
  const corner = (i: number, j: number) => at(-r.l / 2 + i * cx, -r.w / 2 + j * cy)
  // How deep inside the outline each cell lies, in cells.
  const deep = new Float32Array(nx * ny)
  let count = 0
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const p = at(-r.l / 2 + (i + 0.5) * cx, -r.w / 2 + (j + 0.5) * cy)
      if (!within(p, ring) || holes.some((h) => within(p, h))) continue
      deep[j * nx + i] = Math.min(i + 1, nx - i, j + 1, ny - j)
      count++
    }
  const lower = (i: number, j: number, by: number, to: number) => (i < 0 || j < 0 || i >= nx || j >= ny ? to : Math.min(to, deep[j * nx + i] + by))
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i
      if (deep[k]) deep[k] = lower(i - 1, j, 1, lower(i, j - 1, 1, lower(i - 1, j - 1, 1.414, lower(i + 1, j - 1, 1.414, deep[k]))))
    }
  for (let j = ny - 1; j >= 0; j--)
    for (let i = nx - 1; i >= 0; i--) {
      const k = j * nx + i
      if (deep[k]) deep[k] = lower(i + 1, j, 1, lower(i, j + 1, 1, lower(i + 1, j + 1, 1.414, lower(i - 1, j + 1, 1.414, deep[k]))))
    }
  const ranked = Array.from(deep).filter((d) => d > 0).sort((p, q) => q - p)
  let base = floor + (b.roof.deck ?? b.height.value)
  const out: Tier[] = []
  // A step stands only on the step below it.
  let below: Uint8Array | undefined
  for (const [height, share] of steps) {
    // A step keeps off the roof's edge, and is never smaller than a stair head.
    const want = Math.min(ranked.length, Math.max(Math.ceil(5 / (cx * cy)), Math.round(share * count)))
    const least = Math.max(ranked[want - 1] ?? Infinity, 1.5)
    const open = new Uint8Array(nx * ny)
    let room = 0
    for (let k = 0; k < nx * ny; k++) if (deep[k] >= least && (!below || below[k])) room += open[k] = 1
    // The step is built from a few plain blocks: the largest rectangle that fits, then the next,
    // until most of it is covered. What is left over would only be slivers.
    const chosen = new Uint8Array(nx * ny)
    const roofs: XY[][] = []
    let covered = 0
    const heights = new Int32Array(nx)
    while (roofs.length < 7 && covered < room * 0.86) {
      let best = { size: 0, i0: 0, i1: 0, j0: 0, j1: 0 }
      heights.fill(0)
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) heights[i] = open[j * nx + i] ? heights[i] + 1 : 0
        // The largest rectangle under this row's skyline.
        const stack: number[] = []
        for (let i = 0; i <= nx; i++) {
          const h = i < nx ? heights[i] : 0
          while (stack.length && heights[stack[stack.length - 1]] >= h) {
            const tall = heights[stack.pop()!]
            const from = stack.length ? stack[stack.length - 1] + 1 : 0
            if (tall * (i - from) > best.size) best = { size: tall * (i - from), i0: from, i1: i - 1, j0: j - tall + 1, j1: j }
          }
          stack.push(i)
        }
      }
      // Blocks narrower than a room, or much smaller than the first, are left out.
      const narrow = Math.min((best.i1 - best.i0 + 1) * cx, (best.j1 - best.j0 + 1) * cy) < 2.2
      if (!best.size || (roofs.length && (narrow || best.size < room * 0.07))) break
      for (let j = best.j0; j <= best.j1; j++)
        for (let i = best.i0; i <= best.i1; i++) {
          open[j * nx + i] = 0
          chosen[j * nx + i] = 1
        }
      covered += best.size
      roofs.push([corner(best.i0, best.j0), corner(best.i1 + 1, best.j0), corner(best.i1 + 1, best.j1 + 1), corner(best.i0, best.j1 + 1)])
    }
    const on = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < ny && chosen[j * nx + i] === 1
    const walls: Wall[] = []
    below = chosen
    // A wall wherever the step's edge faces lower roof: runs along each row and column.
    const run = (along: 0 | 1) => {
      const [n, m] = along ? [ny, nx] : [nx, ny]
      const cellOn = (p: number, q: number) => (along ? on(q, p) : on(p, q))
      const point = (p: number, q: number) => (along ? corner(q, p) : corner(p, q))
      for (let q = 0; q <= m; q++)
        for (const side of [-1, 1] as const) {
          let from = -1
          for (let p = 0; p <= n; p++) {
            // An edge on line q, with the step on one side of it and not on the other.
            const edge = p < n && cellOn(p, side < 0 ? q : q - 1) && !cellOn(p, side < 0 ? q - 1 : q)
            if (edge && from < 0) from = p
            if (!edge && from >= 0) {
              const o = along ? r.u : r.v
              walls.push({ a: point(from, q), b: point(p, q), out: [o[0] * side, o[1] * side] })
              from = -1
            }
          }
        }
    }
    run(0)
    run(1)
    if (roofs.length) out.push({ base, top: floor + height, roofs, walls })
    base = floor + height
  }
  return out
}
/** Draws the upper levels of a stepped roof. Returns false when the roof has none. */
function step(t: Tools, b: SceneBuilding, ring: XY[], holes: XY[][], tones: Tones, grain?: number) {
  const list = tiers(b, ring, holes, grain)
  for (const tier of list) {
    for (const w of tier.walls) t.quad(tones.wall, [...w.a, tier.base], [...w.b, tier.base], [...w.b, tier.top], [...w.a, tier.top])
    for (const [p, q, u, v] of tier.roofs) t.quad(tones.deck, [...p, tier.top], [...q, tier.top], [...u, tier.top], [...v, tier.top])
  }
  return list.length > 0
}

/**
 * One building as a plain mass under its roof. Returns the roof that could be drawn.
 * `far` draws it for a distant view: the outline loosened by up to `slack` metres and a level top
 * at the measured height, with no roof form.
 */
export function mass(t: Tools, b: SceneBuilding, far = false, slack = 0.6, tones: Tones = plain): Massing {
  const { wall, deck, slope, rim } = tones
  const ring = far ? loose(outline(b.ring), slack) : outline(b.ring)
  const holes = far ? [] : (b.holes ?? []).map((h) => outline(h).reverse())
  const { eave, top, value } = b.height
  const pitched = b.roof.type === 'hip' || b.roof.type === 'gable'
  if (far) {
    // The same height as the full drawing reaches at its walls: the deck, or the eave under a pitched roof.
    const level = floor + (pitched ? (eave + value) / 2 : (b.roof.deck ?? value))
    sides(t, wall, ring, foot, level)
    cap(t, pitched ? slope : deck, ring, level)
    // A tall block keeps its steps from far off: it is a landmark on the skyline.
    if (!pitched && landmark(b) && step(t, b, ring, [], tones, 22)) return 'stepped, schematic'
    return pitched ? 'flat at the median height' : 'flat'
  }
  if (!pitched || top - eave < 0.5 || ring.length < 3) {
    // Flat, shed and unread roofs stand at the deck height. A shed's fall is not known, so it is not drawn.
    const level = floor + (b.roof.deck ?? value)
    // A parapet never stands above the highest return measured on the roof.
    const room = Math.max(0, top - (b.roof.deck ?? value))
    // The dressing gives a flat roof a low rim, as most have: no higher than the roof's highest return.
    const lip = b.roof.type === 'parapet' ? Math.min(b.roof.lip ?? 0, room) : tones !== plain && b.roof.type === 'flat' && room >= 0.12 ? Math.min(0.3, room) : 0
    const inner = lip > 0 && !holes.length ? inset(ring, 0.3) : undefined
    const stepped = pitched || ring.length < 3 ? false : step(t, b, ring, holes, tones)
    if (inner) {
      sides(t, wall, ring, foot, level + lip)
      cap(t, rim, ring, level + lip, [[...inner].reverse()])
      sides(t, rim, [...inner].reverse(), level, level + lip)
      cap(t, deck, inner, level)
      return stepped ? 'stepped, schematic' : 'parapet'
    }
    sides(t, wall, ring, foot, level)
    for (const h of holes) sides(t, wall, h, foot, level)
    cap(t, deck, ring, level, holes)
    if (stepped) return 'stepped, schematic'
    return pitched || (b.roof.type !== 'flat' && b.roof.type !== 'parapet') ? 'flat at the median height' : 'flat'
  }
  const low = floor + eave,
    high = floor + top
  sides(t, wall, ring, foot, low)
  const plan = smooth(ring, 0.9)
  const r = box(plan)
  if (r && r.fill >= 0.78 && !holes.length) {
    // A plain rectangle: the roof is drawn whole, with a small overhang.
    const over = b.lod === 1 ? 0.3 : 0.15
    const at = (k: number, m: number, z: number): V => [r.c[0] + r.u[0] * k + r.v[0] * m, r.c[1] + r.u[1] * k + r.v[1] * m, z]
    const l = r.l / 2 + over,
      w = r.w / 2 + over
    const ridge = b.roof.type === 'gable' ? l : Math.max(0, l - w)
    for (const k of [-1, 1]) {
      t.quad(slope, at(-l, k * w, low), at(l, k * w, low), at(ridge, 0, high), at(-ridge, 0, high))
      if (b.roof.type === 'gable') t.quad(wall, at(k * (l - over), -w + over, low), at(k * (l - over), w - over, low), at(k * (l - over), 0, high))
      else t.quad(slope, at(k * l, -w, low), at(k * l, w, low), at(k * ridge, 0, high))
    }
    cap(t, wall, ring, low)
    return b.roof.type as Massing
  }
  // An irregular plan: slopes rise from every wall to a level top. The run follows the measured pitch.
  const half = (2 * area(plan)) / plan.reduce((n, p, i) => n + Math.hypot(p[0] - plan[(i + 1) % plan.length][0], p[1] - plan[(i + 1) % plan.length][1]), 0)
  const pitch = Math.tan(((b.roof.slope ?? 22) * Math.PI) / 180)
  const run = (top - eave) / pitch
  for (const by of [1, 0.7, 0.45, 0.25].map((k) => Math.min(run, half * 0.9) * k)) {
    const inner = by >= 0.5 && !holes.length ? inset(plan, by) : undefined
    if (!inner) continue
    // Where the slopes cannot run their full length, the top stands as high as the pitch carries it.
    const peak = Math.min(high, low + by * pitch + 0.2)
    cap(t, wall, ring, low)
    for (let i = 0; i < plan.length; i++) {
      const j = (i + 1) % plan.length
      t.quad(slope, [...plan[i], low], [...plan[j], low], [...inner[j], peak], [...inner[i], peak])
    }
    cap(t, slope, inner, peak)
    return 'pitched, schematic'
  }
  const level = floor + value
  sides(t, wall, ring, low, level)
  for (const h of holes) sides(t, wall, h, foot, level)
  cap(t, deck, ring, level, holes)
  return 'flat at the median height'
}

const hashOf = (id: string, salt = 0) => {
  let h = (2166136261 ^ Math.imul(salt + 1, 40503)) | 0
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822519)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}
/** The dressing's tones. Stucco in warm creams and sands, a few washes of colour, and the roofs the islands wear. */
export const tints = {
  stucco: ['#efe6d3', '#ead9be', '#e7d0b0', '#eadacb', '#e0d5c0', '#f1ebdc', '#e4dac6', '#dccfb8', '#e6ded2', '#eddcc6', '#e9e2cf', '#e3d3bb'],
  wash: ['#e0c2a3', '#d7d6c8', '#cdd7d4', '#e6cf9f', '#d9c7b4', '#dfe0d2'],
  block: ['#e9e4d8', '#dfdcd2', '#e6dfd0', '#d8d6cf', '#ece6d8'],
  tile: ['#b76a4b', '#a95f44', '#c17b56', '#9d5b45', '#b9704c'],
  shingle: ['#6f706c', '#62676a', '#7c7a73', '#59606a'],
  shake: ['#8b6f58', '#7e6551', '#96785d'],
  seam: ['#b7bebc', '#a8b4b3', '#c8c6b9', '#9fb0b4'],
  membrane: ['#d6d2c7', '#c9c6bc', '#bcbab2', '#dcd7c9', '#b3b3ad', '#cfc9b9'],
}
/** Window glass and rooftop plant, in tones the renderer already takes for glass and metal. */
const pane = '#537075',
  plant = '#b4b7b6'
/**
 * The tones one building is dressed in. The same building always gets the same ones: they come
 * from its id. Homes under pitched roofs lean to clay tile, then shingle; large flat-roofed
 * blocks to pale neutral walls. No tone is a claim about the building.
 */
export function dress(b: SceneBuilding): Tones {
  const pick = (list: string[], salt: number) => list[Math.floor(hashOf(b.id, salt) * list.length)]
  const pitched = b.roof.type === 'hip' || b.roof.type === 'gable'
  const large = !pitched && (b.area >= 500 || b.height.value >= 10)
  const wall = large ? pick(tints.block, 1) : hashOf(b.id, 2) < 0.14 ? pick(tints.wash, 3) : pick(tints.stucco, 1)
  const h = hashOf(b.id, 4)
  const [tile, shingle, shake] = b.roof.type === 'hip' ? [0.5, 0.78, 0.9] : [0.3, 0.7, 0.86]
  const slope = pick(h < tile ? tints.tile : h < shingle ? tints.shingle : h < shake ? tints.shake : tints.seam, 5)
  return { wall, deck: pick(tints.membrane, 6), slope, rim: '#f0ebdf' }
}
/** Whether a building is large enough for its storeys to read: three or more, or tall and broad. */
export const glazed = (b: SceneBuilding) => b.storeys >= 3 || (b.height.value >= 9 && b.area >= 300)
/** Rows of windows along one wall, a row a storey, standing just proud of it. */
function glaze(t: Tools, a: XY, b: XY, out: XY, low: number, high: number) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const storeys = Math.floor((high - low) / 3.3)
  const bays = Math.floor((long - 1) / 3.4)
  if (storeys < 1 || bays < 1) return
  const rise = (high - low) / storeys,
    bay = (long - 1) / bays
  const along = (m: number): XY => [a[0] + ((b[0] - a[0]) * m) / long + out[0] * 0.05, a[1] + ((b[1] - a[1]) * m) / long + out[1] * 0.05]
  for (let f = 0; f < storeys; f++) {
    const sill = low + f * rise + Math.min(1, rise * 0.3),
      head = sill + Math.min(1.5, rise * 0.45)
    for (let i = 0; i < bays; i++) {
      const p = along(0.5 + i * bay + 0.4),
        q = along(0.5 + (i + 1) * bay - 0.4)
      t.quad(pane, [...p, sill], [...q, sill], [...q, head], [...p, head])
    }
  }
}
const dressing: Provenance = {
  source: 'Scene dressing',
  date: '2026',
  confidence: 'interpreted',
  basis: 'Illustrative. Windows and rooftop plant are placed by rule and record nothing about the building.',
}
/**
 * The dressing that stands on a building's plain mass: plant on a flat roof where the lidar
 * found something above the deck, and rows of windows on the larger blocks.
 */
export function adorn(model: Model, b: SceneBuilding, massing: Massing, id = 0) {
  const pitched = massing === 'hip' || massing === 'gable' || massing === 'pitched, schematic'
  const ring = outline(b.ring)
  const holes = (b.holes ?? []).map((h) => outline(h).reverse())
  const { eave, top, value } = b.height
  const level = floor + (b.roof.deck ?? value)
  const t = new Tools(model, 'Dressing • ' + b.id, id)
  t.part.from = dressing
  const room = top - (b.roof.deck ?? value)
  if (!pitched && massing !== 'flat at the median height' && b.area >= 120 && room >= 0.6) {
    // Plant on the roof: a few housings, no taller than what the lidar found above the deck.
    const r = box(ring)
    const units = r ? 1 + Math.floor(hashOf(b.id, 11) * Math.min(4, b.area / 220)) : 0
    for (let i = 0; i < units && r; i++) {
      const k = (hashOf(b.id, 20 + i) - 0.5) * r.l * 0.56,
        m = (hashOf(b.id, 30 + i) - 0.5) * r.w * 0.56
      const w = 1.3 + 1.5 * hashOf(b.id, 40 + i),
        d = 1.1 + 0.9 * hashOf(b.id, 50 + i)
      const at = (u: number, v: number): XY => [r.c[0] + r.u[0] * (k + u) + r.v[0] * (m + v), r.c[1] + r.u[1] * (k + u) + r.v[1] * (m + v)]
      const corners = [at(-w / 2, -d / 2), at(w / 2, -d / 2), at(w / 2, d / 2), at(-w / 2, d / 2)]
      // Each housing stands wholly on the roof, clear of its edge.
      const clear = [at(-w / 2 - 1, -d / 2 - 1), at(w / 2 + 1, -d / 2 - 1), at(w / 2 + 1, d / 2 + 1), at(-w / 2 - 1, d / 2 + 1)]
      if (!clear.every((p) => within(p, ring) && !holes.some((h) => within(p, h)))) continue
      t.slab(plant, corners, level, level + Math.min(1.3, room))
    }
  }
  if (!glazed(b)) return
  const high = pitched ? floor + eave : level
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i],
      q = ring[(i + 1) % ring.length]
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
    glaze(t, p, q, [(q[1] - p[1]) / long, -(q[0] - p[0]) / long], floor, high)
  }
  if (massing === 'stepped, schematic') for (const tier of tiers(b, ring, holes)) for (const w of tier.walls) glaze(t, w.a, w.b, w.out, tier.base, tier.top)
}

export const sourceOf = (b: SceneBuilding): Provenance => ({
  source: sourceTitle(b.outline.source),
  date: b.outline.date ?? b.height.date ?? '2025',
  confidence: b.confidence,
  basis: `Outline: ${b.outline.source}. Height: ${b.height.method}, ${b.height.source}, ${b.height.value} m. Roof: ${b.roof.type}, ${b.roof.confidence} confidence.${b.flags.length ? ' ' + b.flags.join(' ') : ''}`,
})

const leaf = ['#5d8552', '#6f9159', '#557a50']
/** A crown is a faceted ball and its trunk a tapering post, each drawn once and copied. */
function crowns(model: Model) {
  if (!canopy) return
  const frame = (x: number, y: number, z: number): V => [x, z, y]
  const from: Provenance = { source: sourceTitle(canopy.source), date: canopy.date, confidence: canopy.confidence, basis: 'Crown top, height and spread found in the lidar. Species not known.' }
  const balls = leaf.map((color, n) => {
    const t = new Tools(model, 'Tree crown • lidar ' + (n + 1), 0, frame)
    t.part.instances = []
    // Two rings of six facets between the poles of a unit ball.
    const ring = (lat: number, turn: number) => Array.from({ length: 6 }, (_, i): V => [Math.cos(lat) * Math.cos((i + turn) * 1.0472), Math.cos(lat) * Math.sin((i + turn) * 1.0472), Math.sin(lat)])
    const upper = ring(0.52, 0),
      lower = ring(-0.42, 0.5)
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6
      t.quad(color, [0, 0, 1], upper[i], upper[j])
      t.quad(color, upper[i], lower[i], upper[j])
      t.quad(color, lower[i], lower[j], upper[j])
      t.quad(color, [0, 0, -1], lower[j], lower[i])
    }
    return t.part
  })
  const post = new Tools(model, 'Tree trunk • lidar', 0, frame)
  post.part.instances = []
  post.rod('#77664f', [0, 0, 0], [0, 0, 1], 1, 0.7, 5)
  canopy.trees.forEach(([lon, lat, height, radius], i) => {
    const [s, d] = street(...(local([lon, lat]) as [number, number]))
    // The ball spans the crown: as wide as measured, and no deeper than the tree is tall.
    const deep = Math.min(radius, height * 0.42)
    balls[i % leaf.length].instances!.push({ at: world(s, d, height - deep), scale: [radius, deep, radius], turn: i * 0.7, from })
    post.part.instances!.push({ at: world(s, d, foot), scale: [0.11 + radius * 0.035, height - deep - foot, 0.11 + radius * 0.035], turn: 0, from })
  })
}

// The area the scene data covers, in street metres: the Village and one block beyond on every side.
const corners = (sceneScope?.corners ?? []).map((p) => street(...(local(p) as [number, number])))
const span = (k: 0 | 1) => (corners.length ? [Math.min(...corners.map((c) => c[k])), Math.max(...corners.map((c) => c[k]))] : [0, -1])
/** The covered area in street metres: stations, then offsets. */
export const scope = [span(0), span(1)]
const [[s0, s1], [d0, d1]] = scope
/** Whether a point of the scene lies in the area the present-day data covers. */
export function inScope(east: number, south: number) {
  const [s, d] = street(east, south)
  return s >= s0 && s <= s1 && d >= d0 && d <= d1
}
/**
 * Whether a mapped OpenStreetMap block gives way to the scene data. On the whole island every
 * block does: its height is a tag or a default, not a measurement, and the real building, where
 * there is one, is drawn from its City outline and lidar height instead (the Village blocks from
 * src/content/scene.ts, the rest of the island from src/content/island.ts).
 */
export function replaced(b: Building) {
  // The pool is a landmark with a model of its own.
  return !atPool(b.id)
}

/** A distant outline: corners closer than `slack` to the line between their neighbours are dropped. */
const loose = (ring: XY[], slack: number): XY[] => {
  const plain = smooth(ring, slack)
  if (plain.length >= 3 && Math.abs(area(plain)) > Math.abs(area(ring)) * 0.9) return plain
  // Too much of the plan went with them: try again with half the slack.
  return slack > 0.6 ? loose(ring, Math.max(0.6, slack / 2)) : ring
}
/** How far an outline is loosened for the whole-island view, where a house is a few pixels wide. */
export const distant = 2
/**
 * The island beyond the Village blocks: one plain mass a building, as around the Village. A
 * part's id is the mapped OpenStreetMap way the building takes the place of, so a click on it
 * opens the same record the mapped block did. `far` draws level tops on outlines loosened
 * further than around the Village, for the view of the whole island.
 *
 * These buildings were measured today (research ADR-3202): for any year but the survey's,
 * nothing is drawn.
 */
export function island(model: Model, buildings: (SceneBuilding & { mapped?: number })[], year: number, far: boolean, dressed = false): Around[] {
  if (!surveyed(year)) return []
  return buildings.map((b) => {
    const t = new Tools(model, 'Building • ' + b.id, b.mapped ?? 0)
    t.part.from = sourceOf(b)
    const massing = mass(t, b, far, distant, dressed ? dress(b) : plain)
    if (dressed && !far) adorn(model, b, massing, b.mapped ?? 0)
    return { building: b, massing }
  })
}
/** The tones of a selected building: walls, then roof. */
export const chosen = ['#f6ac5c', '#ff8649']
/** A building picked out on the map: its own mass under its roof, in the selection's tones. */
export function selection(model: Model, b: SceneBuilding) {
  const t = new Tools(model, 'Selected • ' + b.id)
  mass(t, b)
  t.part.faces = t.part.faces.map(([paint, ...corners]) => [paint === wall ? chosen[0] : chosen[1], ...corners] as Face)
}
export type Around = { building: SceneBuilding; massing: Massing }
/**
 * The level of detail of the blocks around the Village. The buildings next to the boulevard
 * (level 1 in the data) always carry their roofs. Those a block away (level 2) are drawn twice:
 * in full, and as level-topped masses for the street-level view and the wide map.
 */
export type Detail = 'near' | 'far, full' | 'far, plain' | 'all'
/** Buildings around the Village and, with them, the tree crowns. */
export function surroundings(model: Model, detail: Detail = 'all', dressed = false): Around[] {
  const mine = around.filter((b) => detail === 'all' || (detail === 'near') === (b.lod === 1))
  const drawn = mine.map((b) => {
    const t = new Tools(model, 'Building • ' + b.id)
    t.part.from = sourceOf(b)
    const far = detail === 'far, plain'
    const massing = mass(t, b, far, undefined, dressed ? dress(b) : plain)
    if (dressed && !far) adorn(model, b, massing)
    return { building: b, massing }
  })
  // The map draws the lidar's crowns as trees of its own (flora.ts), so the dressed scene leaves these out.
  if (!dressed && (detail === 'all' || detail === 'near')) crowns(model)
  return drawn
}
