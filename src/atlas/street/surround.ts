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
import { canopy, sceneScope, sourceTitle, surroundings as around, type RoofCover, type SceneBuilding } from '../../content/scene'
import { surveyed } from '../../content/streetscape'
import { garages, hangars, mainComplex, wings as mappedWings } from '../../content/landmarks'
import { local, type Building } from '../geo'
import { atPool } from '../pool'
import { Tools, type Face, type Finish, type Model, type Provenance } from './parts'
import { asRead, eaveDepth, edges, overhangs, pitchedFrom, planes, profile, raise, type Pergola, type Plane, type Unit, above, heightAt } from './roof'
import { fixtures, pergola, stained } from './rooftop'
import { drawn } from './models'
import { bare, missing, outerWalls } from './steps'
import { furnishBlock } from './blocks'
import { caps, furnish, shaded, styleOf, type Stretch } from './house'
import { furnishRow } from './rows'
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
// The island's lawns lie at 0.5 in the scene and the street's walks at 0.76. A roof read off the lidar is
// measured from the ground beside the building, so on the island its heights are counted from the lawn.
const lawn = -0.26
/** The line a building's measured roof is counted from, in the height of the street's model. */
export const grade = (b: SceneBuilding) => (b.lod === 3 ? lawn : floor)
const shapes = new WeakMap<SceneBuilding, { faces: Plane[]; units: Unit[]; bars: Pergola[] }>()
/** The planes of a building's real roof, where the lidar gave them. Worked out once a building. */
export function crownOf(b: SceneBuilding) {
  if (!b.shape?.f.length) return
  let made = shapes.get(b)
  if (!made) {
    made = planes(b.shape, b.ring[0])
    // A scrap of a plane that hangs in the air away from the walls, touching no other, is a branch or a sail.
    const walls = plan(b)
    const all = made.faces
    const joined = (f: Plane) => all.some((g) => g !== f && g.west < f.east + 0.4 && g.east > f.west - 0.4 && g.south < f.north + 0.4 && g.north > f.south - 0.4 && f.rings[0].some((p) => g.rings[0].some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.4)))
    const faces = all.filter((f) => Math.abs(area(f.rings[0].map((p): XY => [p[0], p[1]]))) > 12 || joined(f) || f.rings[0].some((p) => astray(walls, [p[0], p[1]]) < 0.6))
    if (faces.length < all.length) made = { ...made, faces }
    shapes.set(b, made)
  }
  return made.faces.length ? made : undefined
}
const leans = new WeakMap<SceneBuilding, boolean>()
/**
 * Whether any plane of a building's roof is pitched. The map asks it of every building before its first picture, to
 * choose their colours, so it is read off the record and does not wait for the roof to be put together.
 */
export function pitchedRoof(b: SceneBuilding) {
  let is = leans.get(b)
  if (is === undefined) {
    const read = b.shape?.f.length ? asRead(b.shape, b.ring[0]) : []
    leans.set(b, (is = read.length ? read.some((f) => f.sloped) : b.roof.type === 'hip' || b.roof.type === 'gable'))
  }
  return is
}

const area = (ring: XY[]) => ring.reduce((n, [x, y], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2
/** The outline in street metres, open (no repeated corner), counter-clockwise, without stub edges. `lean` moves it, in centimetres. */
export function outline(ring: [number, number][], lean: [east: number, south: number] = [0, 0]): XY[] {
  const pts = ring.slice(0, -1).map((p): XY => {
    const [x, z] = local(p) as [number, number]
    return street(x + lean[0] / 100, z + lean[1] / 100) as XY
  })
  const clean = pts.filter(([s, d], i) => {
    const [u, v] = pts[(i + pts.length - 1) % pts.length]
    return Math.hypot(s - u, d - v) > 0.05
  })
  return area(clean) < 0 ? clean.reverse() : clean
}
/** The outline a building is drawn on, and its courts: the one laid under its roof, where that was corrected. */
const plan = (b: SceneBuilding): XY[][] => {
  const [x0, z0] = local(b.ring[0])
  const traced = b.shape?.walls?.map((ring) => Array.from({ length: ring.length / 2 }, (_, i) => street(x0 + ring[i * 2] / 100, z0 + ring[i * 2 + 1] / 100) as XY))
  // The first is the house. Another inside it is a court, and one outside it a garage or a wing that stands by itself.
  // A wing that touches the house has a corner or two on its wall, or a hair past it, so most of the corners decide.
  const court = (ring: XY[]) => ring.filter((p) => within(p, traced![0])).length > ring.length / 2
  if (traced) return traced.map((ring, i) => (area(ring) < 0 === (i === 0 || !court(ring)) ? ring.reverse() : ring))
  return [outline(b.ring, b.shape?.lean), ...(b.holes ?? []).map((h) => outline(h, b.shape?.lean).reverse())]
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
const footprints = new WeakMap<SceneBuilding, XY[][]>()
/**
 * Where a building's walls stand. The City drew its outlines from the air, round the edge of the
 * roof, so under a pitched roof the walls stand back from them by the depth of its eaves: a
 * default for the age of the house (house.ts), not a measurement. An outline that lies to one side of its
 * roof is drawn under it (scripts/leaning.mjs), and walls laid down by hand stand where they were laid. The first
 * ring is the outer one.
 */
export function standing(b: SceneBuilding): XY[][] {
  let made = footprints.get(b)
  if (made) return made
  const rings = plan(b)
  const faces = crownOf(b)?.faces ?? []
  const pitched = faces.reduce((n, f) => n + (f.pitch >= pitchedFrom ? 1 : 0), 0) > faces.length / 2
  // The homes of a row have their walls laid under their roofs already (scripts/rows.mjs). One that has not keeps its
  // party walls where its neighbors have theirs.
  const by = pitched && !b.look?.group && !b.shape?.walls ? styleOf(b).eave : 0
  const back = by ? (inset(rings[0], by) ?? inset(smooth(rings[0], 0.7), by) ?? inset(rings[0], by / 2)) : undefined
  footprints.set(b, (made = back ? [back, ...rings.slice(1)] : rings))
  return made
}
/** How far a point lies outside a closed outline: nothing where it is within. */
function outside(ring: XY[], [x, y]: XY) {
  let least = Infinity,
    hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j],
      [bx, by] = ring[i]
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) hit = !hit
    const [dx, dy] = [bx - ax, by - ay]
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
    least = Math.min(least, Math.hypot(x - ax - dx * k, y - ay - dy * k))
  }
  return hit ? 0 : least
}
/** The same for a building whose walls stand in more than one ring: how far a point lies outside all of them. */
const astray = (rings: XY[][], p: XY) => rings.reduce((n, ring, i) => (i === 0 || area(ring) > 0 ? Math.min(n, outside(ring, p)) : n), Infinity)
/** The posts under a roof that reaches well past the walls: a porch, a carport, a covered terrace. */
function posts(t: Tools, faces: Plane[], rings: XY[][], floor: number, color: string) {
  const stood: XY[] = [],
    tall: [at: XY, high: number][] = []
  // Its four sides: the foot is on the ground and the head against the roof, where nobody sees either.
  const stand = ([x, y]: XY, high: number) => {
    const at: XY[] = [[x - 0.1, y - 0.1], [x + 0.1, y - 0.1], [x + 0.1, y + 0.1], [x - 0.1, y + 0.1]]
    at.forEach((p, i) => t.quad(color, [...p, 0], [...at[(i + 1) % 4], 0], [...at[(i + 1) % 4], high], [...p, high]))
  }
  for (const f of faces) {
    const ring = f.rings[0]
    const mid: XY = [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length]
    for (const [x, y, z] of ring) {
      if (z < 1.9 || z > 7 || astray(rings, [x, y]) < 2.2) continue
      // A little in from the corner, under the roof it carries.
      const off = Math.hypot(mid[0] - x, mid[1] - y) || 1
      const at: XY = [x + ((mid[0] - x) / off) * Math.min(0.3, off), y + ((mid[1] - y) / off) * Math.min(0.3, off)]
      if (stood.some((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < 1.7)) continue
      const under = above(faces, at[0], at[1])
      if (!under) continue
      stood.push(at)
      const high = Math.min(z, heightAt(under, at[0], at[1]))
      if (high > 4.2) tall.push([at, floor + high - 0.12])
      else stand(at, floor + high - 0.12)
    }
  }
  // Two storeys up, a corner that reaches out alone is a deep eave: a gallery has its posts in a row.
  for (const [at, high] of tall) if (tall.some(([p]) => p !== at && Math.hypot(p[0] - at[0], p[1] - at[1]) < 8)) stand(at, high)
}
/** The walls that `raise` leaves out (steps.ts): outer ones from the ground up, and those between two levels of the roof, a finger inside the board along the eave above them. */
function between(t: Tools, faces: Plane[], outlines: XY[][], color: string, foot: number, floor: number, least: number) {
  for (const { a, b, za, zb, behind } of bare(faces, outlines, least)) {
    const from = t.part.faces.length
    // Behind a wall that is only too low for the roof it closes what is left open over that one, and has no windows.
    const start = behind === undefined ? foot : Math.max(foot, floor + behind - 1)
    const [ha, hb] = [za, zb].map((z) => floor + Math.max(z - eaveDepth + 0.01, 0.4))
    const low = Math.min(ha, hb)
    if (low <= start) continue
    t.quad(color, [...a, start], [...b, start], [...b, low], [...a, low])
    if (Math.abs(ha - hb) > 0.02) t.quad(color, [...a, low], [...b, low], ha > hb ? [...a, ha] : [...b, hb])
    t.look(from, [...a, low], [b[1] - a[1], a[0] - b[0], 0], behind === undefined)
  }
  for (const { a, b, low } of missing(faces, outlines)) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [x, y] = [((a[1] - b[1]) / long) * 0.06, ((b[0] - a[0]) / long) * 0.06]
    const from = t.part.faces.length
    t.quad(color, [a[0] + x, a[1] + y, floor + low[0] - 0.05], [b[0] + x, b[1] + y, floor + low[1] - 0.05], [b[0] + x, b[1] + y, floor + b[2] - 0.03], [a[0] + x, a[1] + y, floor + a[2] - 0.03])
    t.look(from, a, [b[1] - a[1], a[0] - b[0], 0], true)
  }
}
/** The posts of a roof that stands open: at its corners and along its edges, and over the water down into it. */
function pillars(t: Tools, b: SceneBuilding, faces: Plane[], color: string) {
  const ring = inset(outline(b.ring), 0.3) ?? outline(b.ring)
  const low = b.over ? -2.2 : foot
  const stood: XY[] = []
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4))
    for (let k = 0; k < n; k++) {
      const [x, y] = [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]
      const under = above(faces, x, y)
      if (!under || stood.some((s) => Math.hypot(s[0] - x, s[1] - y) < 1.7)) continue
      stood.push([x, y])
      t.box(color, x, y, low, 0.2, 0.2, grade(b) + heightAt(under, x, y) - 0.1 - low)
    }
  })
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
export type Massing = 'measured planes' | 'flat' | 'parapet' | 'gable' | 'hip' | 'pitched, schematic' | 'flat at the median height' | 'stepped, schematic' | 'stepped by mapped wing' | 'by hand'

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
/** A building as the wide map has it: no higher than the highest plane of its own roof, for the returns of a crown or a mast over a shed pass for the shed. */
function below(b: SceneBuilding): SceneBuilding {
  if (!b.shape?.f.length) return b
  let most = b.height.eave
  for (const plane of b.shape.f) for (const ring of plane) for (let i = 2; i < ring.length; i += 3) most = Math.max(most, ring[i] / 100)
  if (b.height.top <= most) return b
  const { height, roof } = b
  return { ...b, height: { ...height, value: Math.min(height.value, most), top: most }, roof: { ...roof, ...(roof.deck ? { deck: Math.min(roof.deck, most) } : {}) } }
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
  return stack(levels(b), floor + (b.roof.deck ?? b.height.value), ring, holes, grain)
}
/** The same for any outline: `steps` rise from `from`, each on the innermost share of the outline it names. */
export function stack(steps: [height: number, share: number][], from: number, ring: XY[], holes: XY[][] = [], grain = 44): Tier[] {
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
  let base = from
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

/** One mapped wing of the hospital's main complex, in street metres, with the level it is drawn at. */
export type WingMass = { way: number; name: string; ring: XY[]; level: number; crown: Tier[] }
export type Campus = {
  /** The City outline: the podium everything stands on, at the lowest eave the survey found. */
  base: XY[]
  holes: XY[][]
  /** The part of the City outline no mapped wing covers: the curved bay front. Drawn at the largest roof level. */
  front?: XY[]
  frontLevel: number
  wings: WingMass[]
}
const distance = (p: XY, a: XY, b: XY) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p[0] - a[0] - dx * k, p[1] - a[1] - dy * k)
}
/** Metres from a point to the nearest edge of an outline. */
export const toEdge = (p: XY, ring: XY[]) => ring.reduce((n, a, i) => Math.min(n, distance(p, a, ring[(i + 1) % ring.length])), Infinity)
const middle = (ring: XY[]): XY => [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length]
/**
 * A plant floor on a roof: the largest rectangle that fits the outline clear of its edge, squared
 * to its long direction and drawn in to `want` square metres about its own middle.
 */
export function penthouse(ring: XY[], want: number, base: number, top: number, grain = 44): Tier[] {
  const r = box(ring)
  if (!r || top - base < 0.5) return []
  const cell = Math.max(0.9, Math.sqrt(area(ring)) / grain)
  const nx = Math.max(1, Math.round(r.l / cell)),
    ny = Math.max(1, Math.round(r.w / cell))
  const cx = r.l / nx,
    cy = r.w / ny
  const at = (k: number, m: number): XY => [r.c[0] + r.u[0] * k + r.v[0] * m, r.c[1] + r.u[1] * k + r.v[1] * m]
  const heights = new Int32Array(nx)
  let best = { size: 0, i0: 0, i1: 0, j0: 0, j1: 0 }
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const p = at(-r.l / 2 + (i + 0.5) * cx, -r.w / 2 + (j + 0.5) * cy)
      heights[i] = within(p, ring) && toEdge(p, ring) >= 2.5 ? heights[i] + 1 : 0
    }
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
  if (!best.size) return []
  const l = (best.i1 - best.i0 + 1) * cx,
    w = (best.j1 - best.j0 + 1) * cy
  const k = Math.min(1, Math.sqrt(want / (l * w)))
  const mid: XY = [-r.l / 2 + ((best.i0 + best.i1 + 1) / 2) * cx, -r.w / 2 + ((best.j0 + best.j1 + 1) / 2) * cy]
  const [p, q, u, v] = [at(mid[0] - (l * k) / 2, mid[1] - (w * k) / 2), at(mid[0] + (l * k) / 2, mid[1] - (w * k) / 2), at(mid[0] + (l * k) / 2, mid[1] + (w * k) / 2), at(mid[0] - (l * k) / 2, mid[1] + (w * k) / 2)]
  const back = (o: XY): XY => [-o[0], -o[1]]
  return [{ base, top, roofs: [[p, q, u, v]], walls: [{ a: p, b: q, out: back(r.v) }, { a: q, b: u, out: r.u }, { a: u, b: v, out: r.v }, { a: v, b: p, out: back(r.u) }] }]
}
const plans = new Map<string, Campus>()
/**
 * Tampa General's main complex, wing by wing. The City draws the whole complex as one outline and
 * the survey gives that outline one height summary, from a 5 m eave to a 42 m peak: a single slab
 * at any one of those heights is wrong everywhere. OpenStreetMap maps six wings inside it. Each
 * wing stands here on its mapped outline at the level src/content/landmarks.ts gives it, the City
 * outline under them all is the podium at the lowest eave, and the part of it no wing covers (the
 * curved front on the bay) stands at the largest roof level. Every level is one of the measured
 * figures; which wing stands at which is assumed until per-wing heights are extracted.
 */
export function campus(b: SceneBuilding, far = false, slack = 0.6): Campus | undefined {
  if (b.id !== mainComplex.id) return
  const key = far ? 'far:' + slack : 'near'
  const made = plans.get(key)
  if (made) return made
  const fit = (ring: XY[]) => (far ? loose(ring, slack) : ring)
  const city = outline(b.ring)
  const drawn = mappedWings.map((w) => ({ ...w, ring: outline(w.ring) }))
  // The run of the City outline that keeps clear of every wing: the front that no wing covers.
  const free = city.map((p) => drawn.every((w) => !within(p, w.ring) && toEdge(p, w.ring) > 4))
  let best: number[] = []
  for (let i = 0; i < city.length; i++) {
    if (!free[i] || free[(i + city.length - 1) % city.length]) continue
    const run: number[] = []
    for (let j = i; free[j % city.length] && run.length < city.length; j++) run.push(j % city.length)
    if (run.length > best.length) best = run
  }
  let front: XY[] | undefined
  if (best.length >= 3) {
    const before = city[(best[0] + city.length - 1) % city.length],
      after = city[(best[best.length - 1] + 1) % city.length]
    // Closed through the middle of the wing it leans on, which stands higher and hides the join.
    const host = drawn.reduce((a, w) => (toEdge(before, w.ring) + toEdge(after, w.ring) < toEdge(before, a.ring) + toEdge(after, a.ring) ? w : a))
    const shape = [before, ...best.map((i) => city[i]), after, middle(host.ring)]
    if (area(shape) > 400 && simple(shape)) front = fit(shape)
  }
  const total = area(city)
  const plan: Campus = {
    base: fit(city),
    holes: far ? [] : (b.holes ?? []).map((h) => outline(h).reverse()),
    front,
    frontLevel: b.roof.deck ?? b.height.value,
    wings: drawn.map((w) => ({
      way: w.way,
      name: w.name,
      ring: fit(w.ring),
      level: w.level,
      // The survey's highest returns cover about 3% of the whole outline: that much of the core carries the crown.
      crown: w.crown ? penthouse(w.ring, 0.03 * total, floor + w.level, floor + w.crown, far ? 22 : 44) : [],
    })),
  }
  plans.set(key, plan)
  return plan
}
/** The wall of each wing from afar, by its name on the map: brick or yellow as it is drawn close to (hospital.ts, `paint`), so that nothing changes color as the map comes near. */
const wingWalls: Record<string, string> = { 'West/Bayshore': '#d9be8d', 'Central Core': '#ab876d', 'North Wing': '#ab876d', 'Northeast Wing': '#b8936e', 'East Wing': '#a6886c', 'South Wing': '#b8936e' }
function complex(t: Tools, b: SceneBuilding, far: boolean, slack: number, tones: Tones): Massing {
  const { wall, deck, rim } = tones
  const plan = campus(b, far, slack)!
  const low = floor + b.height.eave
  sides(t, wall, plan.base, foot, low)
  for (const h of plan.holes) sides(t, wall, h, foot, low)
  cap(t, tones === plain ? deck : '#bcbab2', plan.base, low, plan.holes)
  // A block on its outline, with the dressing's low rim where the outline can carry one.
  // The dressing tells the levels apart by their roofs: the higher, the paler.
  const roof = (height: number) => (tones === plain ? deck : height >= 30 ? '#dcd7c9' : height >= 19 ? '#cfc9b9' : '#bcbab2')
  const raise = (ring: XY[], height: number, wall: string) => {
    const deck = roof(height)
    const level = floor + height
    const lip = tones !== plain && !far ? Math.min(0.5, b.height.top - height) : 0
    const inner = lip >= 0.12 ? inset(ring, 0.4) : undefined
    if (!inner) {
      sides(t, wall, ring, foot, level)
      cap(t, deck, ring, level)
      return
    }
    sides(t, wall, ring, foot, level + lip)
    cap(t, rim, ring, level + lip, [[...inner].reverse()])
    sides(t, rim, [...inner].reverse(), level, level + lip)
    cap(t, deck, inner, level)
  }
  if (plan.front) raise(plan.front, plan.frontLevel, tones === plain ? wall : wingWalls['West/Bayshore'])
  for (const w of plan.wings) {
    const own = tones === plain ? wall : (wingWalls[w.name] ?? wall)
    raise(w.ring, w.level, own)
    for (const tier of w.crown) {
      for (const side of tier.walls) t.quad(own, [...side.a, tier.base], [...side.b, tier.base], [...side.b, tier.top], [...side.a, tier.top])
      for (const [p, q, u, v] of tier.roofs) t.quad(roof(b.height.top), [...p, tier.top], [...q, tier.top], [...u, tier.top], [...v, tier.top])
    }
  }
  return 'stepped by mapped wing'
}

/**
 * One building as a plain mass under its roof. Returns the roof that could be drawn.
 * `far` draws it for a distant view: the outline loosened by up to `slack` metres and a level top
 * at the measured height, with no roof form.
 */
export function mass(t: Tools, b: SceneBuilding, far = false, slack = 0.6, tones: Tones = plain): Massing {
  if (far) b = below(b)
  const { wall, rim } = tones
  let { deck, slope } = tones
  const ring = far ? loose(outline(b.ring), slack) : outline(b.ring)
  const holes = far ? [] : (b.holes ?? []).map((h) => outline(h).reverse())
  const { eave, top, value } = b.height
  const pitched = b.roof.type === 'hip' || b.roof.type === 'gable'
  const real = far ? undefined : crownOf(b)
  // What the walls and the roof are made of, where that is known, for the way each takes the light.
  if (b.look && tones !== plain) {
    const { made, cover, cover2 } = b.look
    const flat = real ? !real.faces.some((f) => f.pitch >= pitchedFrom) : !pitched
    // The two are told apart by their color alone, also where one color was read for both.
    if (!flat && deck === slope) deck = bluer(deck)
    t.part.finish = {
      ...(made ? { [wall]: made } : {}),
      ...(!flat ? { [slope]: cover ?? cover2 ?? 'shingle' } : {}),
      [deck]: cover2 ?? 'membrane',
    }
  }
  if (real) {
    // Each plane in its own tone, and laid in what the rest of its roof is laid in unless it has a covering of its own.
    const tone = (f: Plane, color: string) => {
      const made = f.own?.[1] ?? t.part.finish?.[color]
      const shown = apartFrom(toned(f, color, made), made, t.part.finish)
      if (made && shown !== color) t.part.finish = { [shown]: made, ...t.part.finish }
      return shown
    }
    raise(t, real, b.open ? [] : tones === plain ? [ring, ...holes] : standing(b), { wall, slope, deck, trim: tones === plain ? rim : fascia(b, tones), ...(b.look?.roof2 ? {} : { crown: slope }), ...(tones === plain ? {} : { tone, shade: shaded, edge: b.shape?.edge && b.shape.edge / 100, row: !!b.look?.group }) }, foot, grade(b), eave)
    // Plain massing, which earlier years are drawn in, stays as it was.
    // From afar no such slit is as wide as a pixel, and the first picture of the whole island does not wait for them.
    if (!b.open && !far && tones !== plain) between(t, real.faces, standing(b), wall, foot, grade(b), eave)
    if (b.open) pillars(t, b, real.faces, rim)
    else if (tones !== plain) posts(t, real.faces, standing(b), grade(b), rim)
    if (tones !== plain) {
      const size = (cover?: string) => (cover === 'barrel-tile' ? { wide: 0.17, rise: 0.04 } : { wide: 0.13, rise: 0.03 })
      const main = b.look?.cover === 'metal-seam' ? undefined : { color: ridgeTone(slope, b.look?.cover), ...size(b.look?.cover) }
      // Where both slopes have a tone of their own the roll between them has it too: no roll of orange tile on a white hip.
      caps(t, real.faces.filter((f) => f.pitch >= pitchedFrom), grade(b), ([f, g]) => {
        if (!f.own || !g.own) return main && b.shape?.caps ? { ...main, color: capTone(b.shape.caps) } : main
        const cover = f.own[1] ?? b.look?.cover
        return cover === 'metal-seam' ? undefined : { color: rollTone(f.own[0], cover), ...size(cover) }
      })
    }
    return 'measured planes'
  }
  if (b.id === mainComplex.id && !pitched) return complex(t, b, far, slack, tones)
  // One light on the whole roof, near and far, and on the steps of a tall one. A building modeled by hand is painted by its model as it is, so its far mass is too.
  if (tones !== plain && !drawn[b.id]) {
    slope = inLight(t, slope, 1 + slopes.all)
    deck = inLight(t, deck, flats)
    tones = { ...tones, deck }
  }
  if (far) {
    // The same height as the full drawing reaches at its walls: the deck, or the eave under a pitched roof.
    const level = floor + (pitched ? (eave + value) / 2 : (b.roof.deck ?? value))
    sides(t, wall, ring, b.open ? level - 0.3 : foot, level)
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

/** A tone as it looks in `light` times the light, through the film's curve (`sunlit`): a dark roof gains much by it and a white one hardly. */
function exposed(color: string, light: number) {
  const key = color + light
  let out = lit.get(key)
  if (out) return out
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  // The curve lifts the darkest tones more than the photograph does: charcoal shingle came out up to a fifth too light.
  light *= Math.min(1, ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 0.27) ** 0.24)
  out = '#' + [r, g, b].map((v) => {
    const film = 1 - (1 - v) ** light
    return Math.round(255 * (film <= 0.0031308 ? film * 12.92 : 1.055 * film ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')
  }).join('')
  lit.set(key, out)
  return out
}
/**
 * The light a slope is painted in, as a share of the light on a flat. The map's own sun stands in the east and leaves a
 * pitched roof about a quarter darker than the flat ones beside it, all its sides together. In the photograph of the
 * island, taken in winter, the mean of a roof is as bright as its record says, its north side two thirds of that and
 * its south side a quarter more. `slopes` was fitted until some sixty roofs seen from above came out so. It is light
 * and not the roof's color.
 */
const slopes = { all: 0.42, south: 0.55, west: 0.15 }
const facing = (f: Plane) => {
  const [[x, , z], [x1, , z1]] = [world(0, 0), world(-f.b, -f.c)]
  const [east, south] = [(x1 - x) / (f.pitch || 1), (z1 - z) / (f.pitch || 1)]
  return 1 + Math.round(16 * Math.min(1, f.pitch / 0.36) * (slopes.all + slopes.south * south - slopes.west * east)) / 16
}
/**
 * What a face is laid in is known by its color. Where the tone of a slope came to the very tone of the flat beside it, or
 * of the wall, that slope lost its own covering and was drawn in theirs: it is moved by the least step there is until it is its own.
 */
function apartFrom(color: string, made: Finish | undefined, taken: Partial<Record<string, Finish>> = {}) {
  let own = color
  for (let n = 1; made && taken[own] && taken[own] !== made; n++) own = bluer(color, n)
  return own
}
/** A color moved by the least steps there are, toward the middle of its blue. */
function bluer(color: string, steps = 1) {
  const blue = parseInt(color.slice(5), 16)
  return color.slice(0, 5) + (blue + (blue < 128 ? steps : -steps)).toString(16).padStart(2, '0')
}
/**
 * The light a flat is painted in. The map's sun stands lower than the light of the photograph: gravel, membrane and concrete
 * came out six steps of lightness too dark (1,250 flats), where the streets and the slopes beside them agree with it. Metal mirrors the sky and is right as it is.
 */
const flats = 1.28
/** The colour one plane is drawn in: its own where one was read for it, else that of its roof, by the way it faces. */
export function toned(f: Plane, color: string, made?: Finish) {
  const metal = f.own?.[1] === 'metal-seam'
  const own = f.own ? sunlit(f.own[0], metal ? 'other' : 'roof') : color
  if (f.pitch >= pitchedFrom) return exposed(metal ? unmirrored(own) : own, facing(f))
  return metal || made === 'metal-seam' ? own : exposed(own, flats)
}
/** The tone of a whole roof in the light it is painted in. The shader knows a covering by its color, so what it is laid in goes with it to the new one. */
function inLight(t: Tools, color: string, light: number) {
  const made = t.part.finish?.[color]
  if (made === 'metal-seam' && light === flats) return color
  const shown = apartFrom(exposed(color, light), made, t.part.finish)
  if (made && shown !== color) t.part.finish = { [shown]: made, ...t.part.finish }
  return shown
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
  // Deeper creams, greiges and grays, for a house whose roof is as pale as the rest of these.
  quiet: ['#d6c7ae', '#cdc0ab', '#d2c4b4', '#c9c0b2', '#cfcabd', '#c8c9c3', '#d9c3a4', '#d8c9b8', '#c4bdb0', '#d3ccb4', '#f8f5ee', '#f6f0e2', '#d8bb95', '#cbb79a'],
  brick: ['#9c6550', '#b58a6c', '#c0a184', '#a87058', '#8c4f3f', '#cdb39a', '#7d4a3b'],
  block: ['#e9e4d8', '#dfdcd2', '#e6dfd0', '#d8d6cf', '#ece6d8'],
  tile: ['#b76a4b', '#a95f44', '#c17b56', '#9d5b45', '#b9704c'],
  shingle: ['#6f706c', '#62676a', '#7c7a73', '#59606a'],
  shake: ['#8b6f58', '#7e6551', '#96785d'],
  seam: ['#b7bebc', '#a8b4b3', '#c8c6b9', '#9fb0b4'],
  membrane: ['#d6d2c7', '#c9c6bc', '#bcbab2', '#dcd7c9', '#b3b3ad', '#cfc9b9'],
  // Cast concrete for a parking structure, and pale metal sheet for a hangar's walls.
  concrete: ['#d8d6cf', '#d3d0c6', '#dbd7cc'],
  cladding: ['#d9dcd8', '#cfd5d3', '#dcdad0', '#d3d8d4'],
}
/** Window glass and rooftop plant, in tones the renderer already takes for glass and metal. */
const pane = '#537075',
  plant = '#b4b7b6'
// What a camera makes of a surface under this sun: 1 - exp(-gain x reflectance), a gain a channel.
// It is the curve measured on the aerial photograph, at three quarters of its exposure, with less in its red than that would
// give: the map's sun is warm. On 9,100 planes of roof seen from above, in every covering but metal, the picture stood one
// step redder than the photograph (CIE Lab), which is all there is between a gray roof and one of taupe. Metal mirrors a blue
// sky and stood right, so it keeps the curve as it was measured, and so do walls of brick.
const film = { roof: [2.36, 2.34, 2.0], other: [2.45, 2.31, 2.0] }
const lit = new Map<string, string>()
/**
 * A roof's recorded colour as the map shows it. The record holds what the covering reflects, where
 * old asphalt is a dark grey. The map's streets and lawns are drawn as bright as a photograph taken
 * in the sun, so a roof drawn as recorded looks a third too dark beside them, and its tile brown.
 * Through this curve asphalt comes out as the map's own streets are, and tile as tile.
 */
export function sunlit(color: string, on: keyof typeof film = 'roof') {
  const key = on === 'roof' ? color : color + on
  let out = lit.get(key)
  if (out) return out
  const shown = [1, 3, 5].map((at, i) => {
    const v = parseInt(color.slice(at, at + 2), 16) / 255
    const back = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    const seen = 1 - Math.exp(-film[on][i] * back)
    return seen <= 0.0031308 ? seen * 12.92 : 1.055 * seen ** (1 / 2.4) - 0.055
  })
  // Gray stays gray and white stays white: the light they are drawn under is warm already, and would turn them to khaki and cream.
  const gray = Math.max(0, 1 - (Math.max(...shown) - Math.min(...shown)) / 0.12)
  shown[0] *= 1 - 0.02 * gray
  shown[2] *= 1 + 0.045 * gray
  const white = Math.max(0, Math.min(1, (Math.min(...shown) - 0.76) / 0.12))
  shown[0] *= 1 - 0.006 * white
  shown[2] = Math.min(1, shown[2] * (1 + 0.015 * white))
  out = '#' + shown.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')
  lit.set(key, out)
  return out
}
/**
 * A wall's color read off a photograph, brought up to daylight as `sunlit` does but as one tone: painted
 * stucco keeps its hue in the sun, and the film's curve would wash a rose wall to buff.
 */
export function aired(color: string) {
  const back = [1, 3, 5].map((at) => {
    const v = parseInt(color.slice(at, at + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  const light = back[0] * 0.21 + back[1] * 0.72 + back[2] * 0.07
  const k = Math.min((1 - Math.exp(-2.1 * light)) / light, 0.86 / Math.max(...back))
  const shown = back.map((v) => (v * k <= 0.0031308 ? v * k * 12.92 : 1.055 * (v * k) ** (1 / 2.4) - 0.055))
  return '#' + shown.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')
}
/** Brick whose color no one has read, in the sun: the film's curve, held back in color, since the joints between the bricks are gray. */
const brick = (color: string) => {
  const c = [1, 3, 5].map((at) => parseInt(sunlit(color, 'other').slice(at, at + 2), 16))
  const gray = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
  return '#' + c.map((v) => Math.round((v + (gray - v) * 0.34) * 0.94).toString(16).padStart(2, '0')).join('')
}
/**
 * The colours a building is drawn in: its own, where they are known (data/scene/looks-2026.json),
 * and a believable default for whichever is not.
 */
export function dress(b: SceneBuilding): Tones {
  const own = b.look,
    rest = likely(b)
  if (!own) return clear(b, rest)
  const [roof, roof2] = [own.roof, own.roof2].map((color, i) => color && (([own.cover, own.cover2][i] === 'metal-seam') ? unmirrored(sunlit(color, 'other')) : sunlit(color)))
  // A roof read as pitched that turns out to have no slope is one thing, and has that one colour.
  const pitched = pitchedRoof(b)
  return clear(b, {
    // Brick is laid in a darker pattern of courses, which takes back what the curve gives it.
    wall: (own.wall && own.made === 'brick' ? (own.guess?.includes('wall') && !own.shot ? brick(own.wall) : sunlit(own.wall, 'other')) : own.wall && own.shot ? aired(own.wall) : own.wall) ?? rest.wall,
    slope: roof ?? roof2 ?? rest.slope,
    deck: roof2 ?? (pitched ? level(roof ?? rest.slope, own.cover) : (roof ?? rest.deck)),
    rim: own.trim ?? rest.rim,
  })
}
/**
 * A metal roof's tone less the sky it mirrors. The record was read off a photograph, where the sky already lies on the
 * sheet, and the shader (surface.ts) lays it on once more: a dark metal roof came out a fifth paler than the photograph
 * has it, near the tone of a white wall in shade. A pale roof is as bright as the sky and hardly changes.
 */
const unmirrored = (color: string) =>
  '#' + [1, 3, 5].map((at) => {
    const v = parseInt(color.slice(at, at + 2), 16) / 255
    const seen = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    const own = Math.min(seen, Math.max(seen * 0.7, (seen - mirrored * 0.6) / (1 - mirrored)))
    return Math.round(255 * (own <= 0.0031308 ? own * 12.92 : 1.055 * own ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')
  }).join('')
/** How much of the sky a metal roof mirrors straight up (`sheens.metal` in surface.ts), and how bright that sky is. */
const mirrored = 0.13
/**
 * A flat on a pitched roof whose own colour no one has read: that of the roof round it, and not a tone of its own, which
 * made a patch on the slope. Among clay tiles it is what the clay leaves on a gray sheet.
 */
const level = (slope: string, cover?: RoofCover) => {
  // A hair darker, so that the two are two paints and each keeps what it is laid in.
  if (cover !== 'barrel-tile') return shaded(slope, -0.03)
  const c = [1, 3, 5].map((at) => parseInt(slope.slice(at, at + 2), 16))
  const gray = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
  return '#' + c.map((v) => Math.round(v + (gray - v) * 0.6).toString(16).padStart(2, '0')).join('')
}
/** The least a wall no one has seen differs from the roof over it: a step the eye takes in at once, as a distance in OKLab. */
export const apart = 0.08
const placed = new Map<string, [number, number, number]>()
/** A colour's place in OKLab, worked out once: the houses share a few hundred. */
function labOf(color: string) {
  const known = placed.get(color)
  if (known) return known
  const [red, green, blue] = [1, 3, 5].map((at) => {
    const v = parseInt(color.slice(at, at + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  const l = Math.cbrt(0.4122 * red + 0.5363 * green + 0.0515 * blue),
    m = Math.cbrt(0.2119 * red + 0.6807 * green + 0.1074 * blue),
    s = Math.cbrt(0.0883 * red + 0.2817 * green + 0.63 * blue)
  const lab: [number, number, number] = [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]
  placed.set(color, lab)
  return lab
}
/** How far apart two colours look: their distance in OKLab, where equal steps look equal. */
export function contrast(one: string, other: string) {
  const [a, b] = [labOf(one), labOf(other)]
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}
/** A wall as it looks on the side away from the sun: about half its light. */
const inShade = (color: string) => exposedTo(color, 0.5)
const exposedTo = (color: string, share: number) =>
  '#' + [1, 3, 5].map((at) => {
    const v = parseInt(color.slice(at, at + 2), 16) / 255
    const own = (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * share
    return Math.round(255 * (own <= 0.0031308 ? own * 12.92 : 1.055 * own ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')
  }).join('')
/**
 * The board along the eaves. A pale wall on its shaded side can come to the very tone of a roof in the sun, and the
 * house melts into one lump. Where nobody has seen the trim, the board between two such tones is a dark one, of bronze on
 * a newer house and of brown wood on an older one. The walls and the roof keep the tones they have.
 */
export function fascia(b: SceneBuilding, { wall, slope, rim }: Tones): string {
  if (b.look?.trim && !b.look.guess?.includes('trim')) return rim
  // The map's sun stands in the east: a south wall is in shade under a slope in full light, and an east wall is lit under one that is less so.
  const [south, east] = [exposed(slope, 1 + slopes.all + slopes.south), exposed(slope, 1 + slopes.all - slopes.west)]
  if (Math.min(contrast(inShade(wall), south), contrast(wall, east)) >= apart / 2) return rim
  const board = /19[2-5]0s|prewar|midcentury/.test(b.look?.era ?? '') ? '#6a5a4a' : '#4b443d'
  const off = (color: string) => Math.min(contrast(color, wall), contrast(color, east), contrast(inShade(color), south), contrast(inShade(color), inShade(wall)))
  return off(board) > off(rim) + 0.05 ? board : rim
}
/** Whether the tone of a building's walls is a guess that may give way: no photograph, no record and no research has it. */
export const guessed = (b: SceneBuilding) => !(b.look?.wall && (b.look.shot || !b.look.guess?.includes('wall'))) && !garages.has(b.id) && !hangars.has(b.id) && b.id !== mainComplex.id && b.height.method !== 'floors on record'
/**
 * A house whose walls match its roof reads as one lump. Where no one has seen the walls, and the default falls beside
 * the tone of the roof, they get one of the nearest of the quiet defaults that do not. It is as much a guess as before.
 */
function clear(b: SceneBuilding, tones: Tones): Tones {
  if (!guessed(b)) return tones
  const pitched = pitchedRoof(b)
  // The homes of a row have one paint, so it is held against the roofs of them all.
  const row = b.look?.row?.roofs?.length ? b.look.row.roofs.map((color) => sunlit(color)) : undefined
  const roofs = row ?? [pitched ? tones.slope : tones.deck]
  const nearest = (color: string) => Math.min(...roofs.map((roof) => contrast(color, roof)))
  if (nearest(tones.wall) >= apart) return tones
  const others = (b.look?.made === 'brick' ? tints.brick.map(brick) : [...tints.stucco, ...tints.block, ...tints.quiet])
    .filter((color) => nearest(color) >= apart)
    .map((color) => ({ color, far: contrast(color, tones.wall) }))
    .sort((p, q) => p.far - q.far)
  // The nearest few, in an order fixed by the id, so that two such houses side by side are seldom alike.
  const few = others.filter(({ far }) => far < others[0].far + 0.02)
  return few.length ? { ...tones, wall: few[Math.floor(hashOf(row ? b.look!.group! : b.id, 11) * few.length)].color } : tones
}
/**
 * The default: the same building always gets the same tones, from its id. Homes under pitched
 * roofs lean to clay tile, then shingle; large flat-roofed blocks to pale neutral walls. It is
 * drawn only where nothing is known, and is no statement about the building.
 */
export function likely(b: SceneBuilding): Tones {
  const pick = (list: string[], salt: number) => list[Math.floor(hashOf(b.id, salt) * list.length)]
  // What a building is is known for a few: research names the hospital's garages and the airfield's hangars.
  if (garages.has(b.id)) return { wall: pick(tints.concrete, 1), deck: '#b3b3ad', slope: '#b3b3ad', rim: pick(tints.concrete, 1) }
  if (hangars.has(b.id)) return { wall: pick(tints.cladding, 1), deck: pick(tints.seam, 6), slope: pick(tints.seam, 6), rim: '#f0ebdf' }
  if (b.id === mainComplex.id) return { wall: '#ece6d8', deck: '#c9c6bc', slope: '#c9c6bc', rim: '#f0ebdf' }
  const pitched = b.roof.type === 'hip' || b.roof.type === 'gable'
  const large = !pitched && (b.area >= 500 || b.height.value >= 10)
  const wall = large ? pick(tints.block, 1) : hashOf(b.id, 2) < 0.14 ? pick(tints.wash, 3) : pick(tints.stucco, 1)
  const h = hashOf(b.id, 4)
  const [tile, shingle, shake] = b.roof.type === 'hip' ? [0.5, 0.78, 0.9] : [0.3, 0.7, 0.86]
  const slope = pick(h < tile ? tints.tile : h < shingle ? tints.shingle : h < shake ? tints.shake : tints.seam, 5)
  return { wall, deck: pick(tints.membrane, 6), slope, rim: '#f0ebdf' }
}
/** The caps along a roof's ridges and hips: the roof's own color, a shade deeper. */
export const ridgeTone = (slope: string, cover?: string) => shaded(exposed(slope, 1 + slopes.all), cover === 'barrel-tile' ? -0.1 : -0.06)
/** The same between two slopes that were read by themselves, from their own tone. */
export const rollTone = (own: string, cover?: string) => shaded(exposed(sunlit(own), 1 + slopes.all), cover === 'barrel-tile' ? -0.1 : -0.06)
/** The caps of dark tile laid in pale mortar, in the tone they were read in (scripts/scene/ridges.py). */
export const capTone = (read: string) => exposed(sunlit(read), 1 + slopes.all)
/** Whether a building is large enough for its storeys to read: three or more, or tall and broad. */
export const glazed = (b: SceneBuilding) => b.storeys >= 3 || (b.height.value >= 9 && b.area >= 300)
/** The Taneja Tower, whose frame was up and whose floors were still open in 2026: nobody lights a room in it yet. */
const unfinished = new Set(['city-411945'])
/**
 * Whether a building's plain walls show lit windows after dark, drawn by the wall's shader: the
 * buildings whose windows are not modelled, large enough to be lived or worked in. A garage and a
 * hangar show what they are instead, and a shed stays dark. A house on record, a building of some
 * size and the hospital have windows of their own near to, and only from `far` are their walls lit
 * so. Scene dressing: it records nothing about any building, and nothing of it is drawn by day.
 */
export const lamplit = (b: SceneBuilding, far: boolean) => !unfinished.has(b.id) && (far || (!glazed(b) && !b.look && b.id !== mainComplex.id)) && !garages.has(b.id) && !hangars.has(b.id) && b.area >= 45
/** Marks a building's part so. */
const windows = (t: Tools, b: SceneBuilding, far: boolean) => {
  if (lamplit(b, far)) t.part.bays = { floor: t.point(0, 0, floor)[1] }
}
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
const curtain = '#354d53',
  void_ = '#34373a',
  steel = '#43484d'
/** A band of glass a storey along one wall: the ribbon windows of a hospital wing. */
function ribbon(t: Tools, a: XY, b: XY, out: XY, low: number, high: number, storey = 4.2, sill = 1, head = 2.9, color = curtain) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const storeys = Math.floor((high - low - 0.4) / storey)
  if (storeys < 1 || long < 3) return
  const along = (m: number): XY => [a[0] + ((b[0] - a[0]) * m) / long + out[0] * 0.06, a[1] + ((b[1] - a[1]) * m) / long + out[1] * 0.06]
  const p = along(0.5),
    q = along(long - 0.5)
  for (let f = 0; f < storeys; f++) t.quad(color, [...p, low + f * storey + sill], [...q, low + f * storey + sill], [...q, low + f * storey + head], [...p, low + f * storey + head])
}
const outward = (p: XY, q: XY): XY => {
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
  return [(q[1] - p[1]) / long, -(q[0] - p[0]) / long]
}
const walls = (ring: XY[], each: (a: XY, b: XY, out: XY) => void) => ring.forEach((p, i) => each(p, ring[(i + 1) % ring.length], outward(p, ring[(i + 1) % ring.length])))
/** Where the two helipads stand on a roof: the two places farthest from its edge, a pad's width apart. */
export function pads(ring: XY[], count = 2, radius = 9, apart = radius * 3.4): XY[] {
  const xs = ring.map((p) => p[0]),
    ys = ring.map((p) => p[1])
  const open: { p: XY; clear: number }[] = []
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 3)
    for (let y = Math.min(...ys); y <= Math.max(...ys); y += 3) {
      const p: XY = [x, y]
      if (within(p, ring)) open.push({ p, clear: toEdge(p, ring) })
    }
  const out: XY[] = []
  for (const c of open.sort((a, b) => b.clear - a.clear)) {
    if (out.length >= count || c.clear < radius + 2.5) break
    if (out.every((o) => Math.hypot(o[0] - c.p[0], o[1] - c.p[1]) > apart)) out.push(c.p)
  }
  return out
}
/** The wing the helipads stand on where the roof has not been measured: the largest open roof, the one research labels West/Bayshore. */
const padHost = (plan: Campus) => plan.wings.reduce((a, w) => (!w.crown.length && area(w.ring) > area(a.ring) ? w : a), plan.wings.find((w) => !w.crown.length)!)
/**
 * The decks the helipads stand on. Where the roof has been measured they are the two the lidar of
 * January 2025 shows (data/scene/helipads-2026.json). Failing that they are put on the largest open
 * wing, where nothing says they stand.
 */
function padDeck(b: SceneBuilding): { at: XY; radius: number; base: number; seen: boolean }[] {
  if (b.pads && crownOf(b)) return b.pads.map(({ at, height, wide }) => ({ at: street(...(local(at) as [number, number])) as XY, radius: wide * 0.42, base: grade(b) + height, seen: true }))
  const plan = campus(b)
  if (!plan) return []
  const host = padHost(plan)
  return pads(host.ring).map((at) => ({ at, radius: 9, base: floor + host.level, seen: false }))
}
/** How far above its deck a helicopter's skids rest. A pad put there by rule brings a deck of its own. */
const lift = (seen: boolean) => (seen ? 0.06 : 0.7)
/**
 * Where the hospital's two rooftop helipads are drawn, in scene metres [x, y, z], at the height
 * of their decks: for the helicopters that use them (life/airways.ts).
 */
export function helipads(buildings: SceneBuilding[]): V[] {
  const b = buildings.find((one) => one.id === mainComplex.id)
  return b ? padDeck(b).map(({ at: [s, d], base, seen }) => world(s, d, base + lift(seen))) : []
}
const padTones = { deck: '#9da3a0', line: '#f4f1e6', cross: '#f4f1e6', mark: '#b5483a', net: steel }
/**
 * The dressing of Tampa General's main complex: ribbon windows on every wing, a glazed front on
 * the bay, a louvred crown on the core, plant on the larger roofs, and the two rooftop helipads
 * research records on the Bayshore Pavilion (2024). Where on that roof they stand is not recorded.
 */
function adornCampus(model: Model, b: SceneBuilding, id: number) {
  const plan = campus(b)
  if (!plan) return
  const t = new Tools(model, 'Dressing • ' + b.id, id)
  t.part.from = dressing
  const top = floor + b.height.top
  if (plan.front) walls(plan.front, (p, q, out) => ribbon(t, p, q, out, floor, floor + plan.frontLevel, 4.2, 0.55, 3.5, pane))
  for (const w of plan.wings) {
    walls(w.ring, (p, q, out) => ribbon(t, p, q, out, floor, floor + w.level))
    // The crown is plant: a band of louvres round it, not windows.
    for (const tier of w.crown) for (const side of tier.walls) ribbon(t, side.a, side.b, side.out, tier.base, tier.top, tier.top - tier.base - 0.5, 1.6, tier.top - tier.base - 2.2, steel)
    // Plant on the open roofs, kept clear of their edges and under the highest return.
    const r = w.crown.length ? undefined : box(w.ring)
    const units = r ? Math.min(6, Math.floor(area(w.ring) / 1400)) : 0
    for (let i = 0; i < units && r; i++) {
      const k = (hashOf(b.id + w.way, 20 + i) - 0.5) * r.l * 0.7,
        m = (hashOf(b.id + w.way, 30 + i) - 0.5) * r.w * 0.7
      const wide = 5 + 5 * hashOf(b.id + w.way, 40 + i),
        deep = 3.5 + 3 * hashOf(b.id + w.way, 50 + i)
      const at = (u: number, v: number): XY => [r.c[0] + r.u[0] * (k + u) + r.v[0] * (m + v), r.c[1] + r.u[1] * (k + u) + r.v[1] * (m + v)]
      const clear = [at(-wide / 2 - 2, -deep / 2 - 2), at(wide / 2 + 2, -deep / 2 - 2), at(wide / 2 + 2, deep / 2 + 2), at(-wide / 2 - 2, deep / 2 + 2)]
      if (!clear.every((p) => within(p, w.ring))) continue
      t.slab(plant, [at(-wide / 2, -deep / 2), at(wide / 2, -deep / 2), at(wide / 2, deep / 2), at(-wide / 2, deep / 2)], floor + w.level, Math.min(top, floor + w.level + 2.4))
    }
  }
  helidecks(model, b, id)
}
function helidecks(model: Model, b: SceneBuilding, id: number) {
  const decks = padDeck(b)
  if (!decks.length) return
  const h = new Tools(model, 'Helipads • ' + b.id, id)
  h.part.from = decks[0].seen
    ? { source: sourceTitle('usgs-lidar-2025'), date: '2025', confidence: 'measured', basis: 'Place, size and height read off the lidar, which has a helicopter standing on one of the two. The markings are illustrative.' }
    : {
        source: 'Scene dressing',
        date: '2026',
        confidence: 'interpreted',
        basis: 'Illustrative. Research records two rooftop helipads on the Bayshore Pavilion, added in 2024. Where on the roof they stand, their size and their markings are not recorded.',
      }
  for (const { at: middle, radius: reach, base: roof, seen } of decks) {
    const [cx, cy] = middle
    const k = reach / 9
    // The measured deck is there already, so only its markings are drawn on it.
    const base = seen ? roof - 0.88 : roof
    const round = (radius: number, n = 16) => Array.from({ length: n }, (_, i): XY => [cx + Math.cos(circleAt(i, n)) * radius * k, cy + Math.sin(circleAt(i, n)) * radius * k])
    // A steel deck a step above the roof, a safety net round it, and the touchdown markings.
    if (!seen) {
      h.slab(padTones.net, round(10.2), base + 0.55, base + 0.7)
      h.slab(padTones.deck, round(9), base, base + 0.9)
    }
    const ring = round(7.2, 20),
      inner = round(6.7, 20)
    for (let i = 0; i < 20; i++) h.quad(padTones.line, [...ring[i], base + 0.93], [...ring[(i + 1) % 20], base + 0.93], [...inner[(i + 1) % 20], base + 0.93], [...inner[i], base + 0.93])
    const flat = (color: string, x0: number, y0: number, x1: number, y1: number, z: number) => h.quad(color, [cx + x0 * k, cy + y0 * k, z], [cx + x1 * k, cy + y0 * k, z], [cx + x1 * k, cy + y1 * k, z], [cx + x0 * k, cy + y1 * k, z])
    // A white cross with a red mark at its middle, as hospital pads carry.
    flat(padTones.cross, -4.6, -1.5, 4.6, 1.5, base + 0.93)
    flat(padTones.cross, -1.5, -4.6, 1.5, 4.6, base + 0.93)
    flat(padTones.mark, -1.05, -1.3, -0.6, 1.3, base + 0.96)
    flat(padTones.mark, 0.6, -1.3, 1.05, 1.3, base + 0.96)
    flat(padTones.mark, -0.6, -0.22, 0.6, 0.22, base + 0.96)
  }
}
const circleAt = (i: number, n: number) => (i * 2 * Math.PI) / n
/** A parking structure: an open band a level along every wall, between concrete spandrels and piers. */
function decks(t: Tools, ring: XY[], level: number, top: (a: XY, b: XY) => number = () => level) {
  const storey = 3.2
  const count = Math.max(1, Math.round((level - floor) / storey))
  const rise = (level - floor) / count
  walls(ring, (a, b, out) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const bays = Math.floor((long - 1.2) / 8.4)
    if (bays < 1) return
    const bay = (long - 1.2) / bays
    const stop = top(a, b)
    const along = (m: number): XY => [a[0] + ((b[0] - a[0]) * m) / long + out[0] * 0.06, a[1] + ((b[1] - a[1]) * m) / long + out[1] * 0.06]
    for (let f = 0; f < count; f++) {
      const sill = floor + f * rise + (f ? 1.15 : 0.2),
        head = floor + (f + 1) * rise - 0.55
      // A wing lower than the rest has fewer decks.
      if (head > stop) break
      for (let i = 0; i < bays; i++) {
        const p = along(0.6 + i * bay + 0.35),
          q = along(0.6 + (i + 1) * bay - 0.35)
        t.quad(void_, [...p, sill], [...q, sill], [...q, head], [...p, head])
      }
    }
  })
}
/** A hangar: wide sliding doors along its long walls, each a pale sheet under a dark track. */
function doors(t: Tools, ring: XY[], level: number) {
  const r = box(ring)
  const high = Math.min(level - 0.7, 5.2)
  if (!r || high < floor + 2.4) return
  walls(ring, (a, b, out) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    // Only the walls that run the length of the building carry doors.
    if (long < 6 || Math.abs((b[0] - a[0]) * r.u[0] + (b[1] - a[1]) * r.u[1]) < long * 0.8) return
    const bays = Math.max(1, Math.floor((long - 1) / 13))
    const bay = (long - 1) / bays
    const along = (m: number, proud = 0.06): XY => [a[0] + ((b[0] - a[0]) * m) / long + out[0] * proud, a[1] + ((b[1] - a[1]) * m) / long + out[1] * proud]
    for (let i = 0; i < bays; i++) {
      const from = 0.5 + i * bay + 0.6,
        to = 0.5 + (i + 1) * bay - 0.6
      t.quad(plant, [...along(from), floor + 0.05], [...along(to), floor + 0.05], [...along(to), high], [...along(from), high])
      t.quad(steel, [...along(from - 0.2, 0.09), high], [...along(to + 0.2, 0.09), high], [...along(to + 0.2, 0.09), high + 0.28], [...along(from - 0.2, 0.09), high + 0.28])
      const mid = (from + to) / 2
      t.quad(steel, [...along(mid - 0.07, 0.09), floor + 0.05], [...along(mid + 0.07, 0.09), floor + 0.05], [...along(mid + 0.07, 0.09), high], [...along(mid - 0.07, 0.09), high])
    }
  })
}
/** How high a wall between two levels of a roof has to be, in metres, before it is taken for a storey with windows in it. */
const storeyed = 2.1
/** The same over the garages of a row, whose roofs run up against the house between its floors: there the bedrooms look out over them. */
const overGarage = 1.4
/** The walls that stand between two levels of a roof, each stretch joined with the next in its line. */
function upper(faces: Plane[], outlines: XY[][], base: number, least = storeyed): Stretch[] {
  const out: Stretch[] = []
  for (const { a, b, low } of [...edges(faces).filter((e) => e.low && !overhangs(outlines, e.a, e.b)), ...missing(faces, outlines)]) {
    if (!low) continue
    const one: Stretch = { a: [a[0], a[1]], b: [b[0], b[1]], low: base + Math.max(...low), high: base + Math.min(a[2], b[2]) }
    if (one.high - one.low < least) continue
    const last = out.at(-1)
    const turn = last && (last.b[0] - last.a[0]) * (one.b[1] - one.a[1]) - (last.b[1] - last.a[1]) * (one.b[0] - one.a[0])
    if (last && Math.hypot(last.b[0] - one.a[0], last.b[1] - one.a[1]) < 0.1 && Math.abs(turn!) < 0.3) {
      last.b = one.b
      last.low = Math.max(last.low, one.low)
      last.high = Math.min(last.high, one.high)
    } else out.push(one)
  }
  return out.filter((w) => w.high - w.low > least && Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) > 1.8)
}
/**
 * What stands on and in a building whose roof was read off the lidar: each unit where the lidar
 * found it, and rows of windows, still by rule, on the walls that have room for them.
 */
/** Doors, windows and what goes with them: those of a row built as one from rows.ts, a larger building's from blocks.ts, any other's from house.ts. */
const fitted: typeof furnish = (t, b, stretches, f) => furnishRow(t, b, stretches, f) ?? furnishBlock(t, b, stretches, f) ?? furnish(t, b, stretches, f)
/**
 * What lies on a roof in a color of its own and marks the house: a white vent along a dark ridge, the white rim of a flat, blue
 * plastic over a skylight. Its corners lie on the roof under them, and over a ridge it is folded along its middle.
 */
export function sheet(t: Tools, u: Unit, floor: number, faces: Plane[]) {
  const half = (p: XY, q: XY): XY => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  const [a, b, c, d] = u.ring
  // The ring begins with a long side or a short one, by the way it was turned round.
  const across = Math.hypot(b[0] - a[0], b[1] - a[1]) < Math.hypot(c[0] - b[0], c[1] - b[1])
  const [p, q, r, s] = across ? [b, c, d, a] : [a, b, c, d]
  const [from, to] = [half(p, s), half(q, r)]
  // The two slopes of a ridge may leave a hair between them, and an awning lies on the roof with one side only.
  const [mid, ...sides] = [half(from, to), half(p, q), half(r, s)].map((x) => above(faces, ...x))
  const low = mid ?? sides[0] ?? sides[1]
  // The white rim of a flat lies half on the flat and half on the curb round it: it is the curb that is white.
  const curb = low && Math.hypot(r[0] - q[0], r[1] - q[1]) < 0.5 ? sides.find((f, i) => f && f !== low && f.pitch < 0.06 && heightAt(f, ...half(...([[p, q], [r, s]] as const)[i])) - heightAt(low, ...half(from, to)) > 0.2 && heightAt(f, ...half(from, to)) - heightAt(low, ...half(from, to)) < 0.6) : undefined
  const under = curb ?? low
  if (!under || !u.color) return
  const over = floor + 0.06
  /** The plane under a place of it. Past the edge of the roof, or over a lower one, it goes on as it lies. */
  const on = (x: XY) => {
    const met = above(faces, ...x)
    return met && Math.abs(heightAt(met, ...x) - heightAt(under, ...x)) < 0.4 ? met : under
  }
  const mix = (a: XY, b: XY, k: number): XY => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  /**
   * The heights of one long side at its two ends. A tip may reach over the raised edge of a flat or touch a higher roof, and a rim
   * may run from one plane onto the next: of what lies under its ends and of the plane under its middle, that which the roof follows closer.
   */
  const side = (a: XY, b: XY): [number, number] => {
    const lie = on(half(a, b))
    const ways: [number, number][] = [[heightAt(on(a), ...a), heightAt(on(b), ...b)], [heightAt(lie, ...a), heightAt(lie, ...b)]]
    const off = ([h, k]: [number, number]) => [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95].reduce((sum, t) => {
      const x = mix(a, b, t), met = above(faces, ...x)
      return sum + (met ? Math.min(0.6, Math.abs(h + (k - h) * t - heightAt(met, ...x))) : 0)
    }, 0)
    return off(ways[1]) < off(ways[0]) ? ways[1] : ways[0]
  }
  const laid = (a: XY, b: XY): [V, V] => {
    const [h, k] = side(a, b)
    return [[...a, over + h], [...b, over + k]]
  }
  const first = t.part.faces.length
  const [[P, Q], [R, S], [A, B]] = [laid(p, q), laid(r, s), laid(from, to)]
  const color = sunlit(u.color)
  if (Math.abs(A[2] + B[2] - (P[2] + Q[2] + R[2] + S[2]) / 2) < 0.01) t.quad(color, P, Q, R, S)
  else {
    t.quad(color, P, Q, B, A)
    t.quad(color, A, B, R, S)
  }
  t.look(first, P, [0, 0, 1])
}
function fitOut(model: Model, b: SceneBuilding, id: number, against?: (p: XY) => boolean) {
  const real = crownOf(b)!
  const base = grade(b)
  const tones = dress(b)
  if (real.units.length) {
    const t = new Tools(model, 'Roof units • ' + b.id, id)
    t.part.from = { source: sourceTitle('usgs-lidar-2025'), date: '2025', confidence: 'measured', basis: 'Place, size and height read off the lidar. What each one is was judged from its size, its shape and the aerial photograph.' }
    fixtures(t, real.units.filter((u) => u.kind !== 'stain' && u.kind !== 'sheet'), base, tones.wall, real.faces)
    for (const u of real.units) if (u.kind === 'sheet') sheet(t, u, base, real.faces)
  }
  const stains = real.units.filter((u) => u.kind === 'stain')
  if (stains.length) {
    const film = new Tools(model, 'Roof film • ' + b.id, id)
    film.part.lay = 'paint'
    film.part.from = { source: sourceTitle('county-aerial-2023'), date: '2023-01', confidence: 'interpreted', basis: 'The larger stains on this roof, each where the photograph has it.' }
    for (const u of stains) stained(film, u, base, real.faces, (f) => toned(f, f.pitch >= pitchedFrom ? tones.slope : tones.deck))
  }
  for (const one of real.bars) {
    const t = new Tools(model, 'Pergola • ' + b.id, id)
    t.part.from = { source: sourceTitle('usgs-lidar-2025'), date: '2025', confidence: 'measured', basis: 'Place, size and height read off the lidar and the aerial photograph. How far apart its bars lie was read off the photograph.' }
    pergola(t, one, base, base)
  }
  if (b.open) return
  const t = new Tools(model, 'Dressing • ' + b.id, id)
  t.part.from = dressing
  const rings = plan(b)
  if (garages.has(b.id) || hangars.has(b.id)) {
    const level = base + (b.roof.deck ?? b.height.value)
    // Each wall goes as high as the roof over it.
    const top = (a: XY, q: XY) => base + Math.min(...profile(real.faces, a, q, b.height.eave).flatMap((run) => [run.za, run.zb]))
    for (const edge of rings) garages.has(b.id) ? decks(t, edge, level, top) : doors(t, edge, base + b.height.eave)
    return
  }
  if (b.look) {
    // Every wall under the real roof, and every wall between two of its levels, gets the openings of its age.
    const walls_: Stretch[] = outerWalls(real.faces, standing(b), b.height.eave).map((run) => ({ a: run.a, b: run.b, low: base, high: base + Math.min(run.za, run.zb) }))
    fitted(t, b, walls_, { wall: tones.wall, trim: tones.rim, roof: tones.slope, ground: base, against, roofed: true, drive: b.look.drive && (street(b.look.drive[0] / 10, b.look.drive[1] / 10) as XY), path: b.look.path && (street(b.look.path[0] / 10, b.look.path[1] / 10) as XY), upper: upper(real.faces, standing(b), base, b.look.row ? overGarage : storeyed) })
    return
  }
  if (!glazed(b)) return
  const stand = (a: XY, q: XY, low: number, high: number) => high - low > 2.4 && glaze(t, a, q, outward(a, q), low, high)
  for (const run of outerWalls(real.faces, rings, b.height.eave)) stand(run.a, run.b, base, base + Math.min(run.za, run.zb))
  for (const { a, b: q, low } of edges(real.faces)) if (low && !overhangs(rings, a, q)) stand([a[0], a[1]], [q[0], q[1]], base + Math.max(...low), base + Math.min(a[2], q[2]))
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
export function adorn(model: Model, b: SceneBuilding, massing: Massing, id = 0, against?: (p: XY) => boolean) {
  if (massing === 'stepped by mapped wing') return adornCampus(model, b, id)
  if (massing === 'measured planes') {
    fitOut(model, b, id, against)
    if (b.id === mainComplex.id) helidecks(model, b, id)
    return
  }
  const pitched = massing === 'hip' || massing === 'gable' || massing === 'pitched, schematic'
  const ring = outline(b.ring)
  const holes = (b.holes ?? []).map((h) => outline(h).reverse())
  const { eave, top, value } = b.height
  const level = floor + (b.roof.deck ?? value)
  const t = new Tools(model, 'Dressing • ' + b.id, id)
  t.part.from = dressing
  // A garage shows its open decks and a hangar its doors: neither has rows of windows.
  if (!pitched && (garages.has(b.id) || hangars.has(b.id))) {
    for (const edge of [ring, ...holes]) (garages.has(b.id) ? decks : doors)(t, edge, level)
    return
  }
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
  const high = pitched ? floor + eave : level
  if (b.look) {
    fitted(
      t,
      b,
      [ring, ...holes].flatMap((edge) => edge.map((a, i): Stretch => ({ a, b: edge[(i + 1) % edge.length], low: floor, high }))),
      { wall: dress(b).wall, trim: dress(b).rim, roof: dress(b).slope, ground: b.lod === 3 ? lawn : floor, against },
    )
    return
  }
  if (!glazed(b)) return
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
  canopy.trees.forEach(([east, south, tall, wide], i) => {
    const [s, d] = street(east / 10, south / 10)
    const height = tall / 10,
      radius = Math.max(0.5, wide / 10)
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

/**
 * Tells whether a point lies in some other building of a list: where two stand wall to wall, no
 * window looks from one into the other.
 */
const crowd = (list: SceneBuilding[]) => {
  const all = list.map((b) => {
    // The homes of a row stand where their shared walls do, not where their outlines were drawn.
    const rings = b.look?.group && b.shape?.walls ? standing(b).filter((ring) => area(ring) > 0) : [outline(b.ring)]
    const [xs, ys] = [rings.flatMap((r) => r.map((p) => p[0])), rings.flatMap((r) => r.map((p) => p[1]))]
    return { b, rings, box: [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] }
  })
  return (own: SceneBuilding) => {
    const mine = all.find((o) => o.b === own)!.box
    const near = all.filter((o) => o.b !== own && o.box[0] < mine[1] + 3 && o.box[1] > mine[0] - 3 && o.box[2] < mine[3] + 3 && o.box[3] > mine[2] - 3)
    return (p: XY) => near.some((o) => p[0] >= o.box[0] && p[0] <= o.box[1] && p[1] >= o.box[2] && p[1] <= o.box[3] && o.rings.some((ring) => within(p, ring)))
  }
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
/** Writes on every part that `draw` adds for a building whose it is. */
const owned = <B extends { id: string }, R>(model: Model, draw: (b: B) => R) => (b: B): R => {
  const from = model.length
  const made = draw(b)
  for (const part of model.slice(from)) part.of = b.id
  return made
}
/**
 * The island beyond the Village blocks: one plain mass a building, as around the Village. A
 * part's id is the mapped OpenStreetMap way the building takes the place of, so a click on it
 * opens the same record the mapped block did, or that of the place it belongs to. `far` draws level tops on outlines loosened
 * further than around the Village, for the view of the whole island.
 *
 * These buildings were measured today (research ADR-3202): for any year but the survey's,
 * nothing is drawn.
 */
export function island(model: Model, buildings: (SceneBuilding & { mapped?: number; part?: number })[], year: number, far: boolean, dressed = false): Around[] {
  const each = islander(model, buildings, year, far, dressed)
  while (each.next()) {}
  return each.made
}
/**
 * The same, a building at a call: `next` adds one to the model and says whether more are left. The map builds the roofs
 * of a square of the island this way, a few buildings to a frame, so that no frame waits for a whole square (budget.ts).
 * What is made is the same as `island` makes, in the same order.
 */
export function islander(model: Model, buildings: (SceneBuilding & { mapped?: number; part?: number })[], year: number, far: boolean, dressed = false): { made: Around[]; next: () => boolean } {
  const made: Around[] = []
  if (!surveyed(year)) return { made, next: () => false }
  const others = dressed && !far ? crowd(buildings) : undefined
  const one = owned(model, (b: SceneBuilding & { mapped?: number; part?: number }): Around => {
    const opens = b.mapped ?? b.part ?? 0
    const t = new Tools(model, 'Building • ' + b.id, opens)
    t.part.from = sourceOf(b)
    // The few drawn by hand stand in place of their mass, wherever the map is near enough to show it.
    const own = dressed && !far && b.look ? drawn[b.id] : undefined
    if (own) {
      const { wall, deck, slope, rim } = dress(b)
      own(model, opens, { wall, deck, tile: slope, trim: rim }, b)
      model.splice(model.indexOf(t.part), 1)
      return { building: b, massing: 'by hand' as const }
    }
    const massing = mass(t, b, far, distant, dressed ? dress(b) : plain)
    if (dressed) windows(t, b, far)
    if (dressed && !far) adorn(model, b, massing, opens, others!(b))
    return { building: b, massing }
  })
  let i = 0
  return {
    made,
    next() {
      if (i < buildings.length) made.push(one(buildings[i++]))
      return i < buildings.length
    },
  }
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
export type Detail = 'near' | 'near, plain' | 'far, full' | 'far, plain' | 'all'
/** Buildings around the Village and, with them, the tree crowns. */
export function surroundings(model: Model, detail: Detail = 'all', dressed = false): Around[] {
  const each = surrounder(model, detail, dressed)
  while (each.next()) {}
  return each.made
}
/** The same, a building at a call, as `islander` is to `island`: `next` says whether more is left. What is made is the same, in the same order. */
export function surrounder(model: Model, detail: Detail = 'all', dressed = false): { made: Around[]; next: () => boolean } {
  const mine = around.filter((b) => detail === 'all' || detail.startsWith('near') === (b.lod === 1))
  const bare = detail.endsWith('plain')
  const others = dressed && !bare ? crowd(around) : undefined
  const one = owned(model, (b: (typeof around)[number]): Around => {
    const t = new Tools(model, 'Building • ' + b.id)
    t.part.from = sourceOf(b)
    const far = bare
    const own = dressed && !far && b.look ? drawn[b.id] : undefined
    if (own) {
      const { wall, deck, slope, rim } = dress(b)
      own(model, 0, { wall, deck, tile: slope, trim: rim }, b)
      model.splice(model.indexOf(t.part), 1)
      return { building: b, massing: 'by hand' as const }
    }
    const massing = mass(t, b, far, undefined, dressed ? dress(b) : plain)
    if (dressed) windows(t, b, far)
    if (dressed && !far) adorn(model, b, massing, 0, others!(b))
    return { building: b, massing }
  })
  const made: Around[] = []
  let i = 0,
    crowned = false
  return {
    made,
    next() {
      if (i < mine.length) made.push(one(mine[i++]))
      if (i < mine.length) return true
      // The map draws the lidar's crowns as trees of its own (flora.ts), so the dressed scene leaves these out.
      if (!crowned && !dressed && (detail === 'all' || detail === 'near')) crowns(model)
      crowned = true
      return false
    },
  }
}
