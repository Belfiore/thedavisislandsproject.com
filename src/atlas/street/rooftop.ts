// What stands on a roof: air conditioners, chimneys, vents, skylights, hatches and solar panels,
// each where the 2025 lidar found it and as large as it was found. The survey says no more than
// that. The fans, louvres, caps and frames drawn here are what such a thing ordinarily has.
import { cap, grown, hoop, level, type XY } from './masonry'
import { shaded } from './house'
import { glass, type Tools } from './parts'
import { above, heightAt, over, pitchedFrom, type Pergola, type Plane, type Unit } from './roof'
import type { V } from './route'

const brick = '#9c6550',
  steel = '#b9bcb7',
  dull = '#9b9f9b',
  shade = '#4a4f50',
  curbing = '#c3c2ba',
  cell = '#2b3547',
  frame = '#8f979c',
  dome = '#eef0ee',
  pit = '#474d4d',
  blade = '#7e8482'

/** The four corners of a unit with its long side first, its middle, and its size. */
function plan(ring: XY[]) {
  const side = (i: number) => Math.hypot(ring[(i + 1) % 4][0] - ring[i][0], ring[(i + 1) % 4][1] - ring[i][1])
  const at = side(0) >= side(1) ? ring : [ring[1], ring[2], ring[3], ring[0]]
  const [long, wide] = [Math.max(side(0), side(1)), Math.min(side(0), side(1))]
  const mix = (u: number, v: number): XY => [0, 1].map((k) => at[0][k] + (at[1][k] - at[0][k]) * u + (at[3][k] - at[0][k]) * v) as XY
  return { long, wide, mix }
}
const disc = (c: XY, r: number, n = 12): XY[] => Array.from({ length: n }, (_, i) => [c[0] + r * Math.cos((i * 2 * Math.PI) / n), c[1] + r * Math.sin((i * 2 * Math.PI) / n)])

/** A fan in the top of a unit: its opening, the guard round it, four blades and the motor in the middle. */
function fan(t: Tools, c: XY, r: number, z: number, turn = 0.4) {
  const n = r > 0.42 ? 12 : 10
  level(t, pit, disc(c, r, n), z + 0.02)
  hoop(t, dull, disc(c, r * 1.02, n), z, disc(c, r * 1.02, n), z + 0.075)
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * Math.PI) / 2
    const at = (k: number, by: number): V => [c[0] + r * k * Math.cos(a + by), c[1] + r * k * Math.sin(a + by), z + 0.045]
    t.quad(blade, at(0.24, 0), at(0.9, -0.12), at(0.9, 0.34), at(0.26, 0.7))
  }
  level(t, dull, disc(c, r * 0.26, 6), z + 0.06)
}
/**
 * An air conditioner in one steel box, as shops and offices have: it stands on a curb, the coil and the fans are at one end
 * and the air handler at the other, under a lid with its seams, with the hood for outside air on its end. `turn` puts the
 * fans at the other end. Which end they are at is read from the aerial where the unit has been looked at.
 */
export function packaged(t: Tools, ring: XY[], base: number, top: number, { turn = false, tone = steel, fans }: { turn?: boolean; tone?: string; fans?: number } = {}) {
  const { long, wide, mix: at } = plan(ring)
  const mix = (u: number, v: number) => at(turn ? 1 - u : u, v)
  const high = top - base
  const foot = Math.min(0.3, high * 0.28)
  t.slab(curbing, grown(ring, -0.09), base - 0.04, base + foot)
  const body = grown(ring, -0.02)
  hoop(t, tone, body, base + foot, body, top)
  level(t, tone, grown(ring, 0.03), top)
  hoop(t, shaded(tone, -0.1), grown(ring, 0.03), top - 0.05, grown(ring, 0.03), top)
  // The coil: dark fins behind bars, on the three sides of the end the fans are at.
  const coil = Math.min(0.55, Math.max(0.36, (wide * 1.05) / long))
  const skin = 0.014
  const side = (from: XY, to: XY, out: XY, lo: number, hi: number, paint: string) => {
    const p = (q: XY, z: number): V => [q[0] + out[0] * skin, q[1] + out[1] * skin, z]
    t.quad(paint, p(from, lo), p(to, lo), p(to, hi), p(from, hi))
  }
  const [ux, uy] = [(mix(1, 0)[0] - mix(0, 0)[0]) / long, (mix(1, 0)[1] - mix(0, 0)[1]) / long]
  const [vx, vy] = [(mix(0, 1)[0] - mix(0, 0)[0]) / wide, (mix(0, 1)[1] - mix(0, 0)[1]) / wide]
  const [lo, hi] = [base + foot + high * 0.08, top - high * 0.1]
  const m = 0.05 / wide
  if (hi - lo > 0.15) {
    const faces: [XY, XY, XY][] = [[mix(0.03, 0), mix(coil, 0), [-vx, -vy]], [mix(0.03, 1), mix(coil, 1), [vx, vy]], [mix(0, m), mix(0, 1 - m), [-ux, -uy]]]
    for (const [p, q, out] of faces) {
      side(p, q, out, lo, hi, shade)
      if (hi - lo > 0.42) side(p, q, [out[0] * 1.6, out[1] * 1.6], (lo + hi) / 2 - 0.025, (lo + hi) / 2 + 0.025, dull)
    }
    // The doors of the air handler: the dark joints between them.
    for (const [v, out] of [[0, [-vx, -vy]], [1, [vx, vy]]] as [number, XY][])
      for (const u of long > 2.6 ? [coil + 0.04, (1 + coil) / 2] : [coil + 0.05]) side(mix(u, v), mix(u + 0.022 / long, v), out, base + foot, top - 0.05, shade)
  }
  // The seams of the lid.
  for (const u of long > 2.4 ? [coil + 0.02, (1 + coil) / 2 + 0.02] : [coil + 0.03]) {
    const [p, q, r, s] = [mix(u, 0), mix(u + 0.03 / long, 0), mix(u + 0.03 / long, 1), mix(u, 1)]
    t.quad(shaded(tone, -0.22), [...p, top + 0.012], [...q, top + 0.012], [...r, top + 0.012], [...s, top + 0.012])
  }
  const r = Math.min(wide * 0.31, long * coil * 0.38, 0.5)
  const across = fans ?? (wide > 1.9 ? 2 : 1)
  if (r > 0.18)
    for (let i = 0; i < across; i++) fan(t, mix(coil / 2 + 0.01, across > 1 ? 0.28 + 0.44 * i : 0.5), across > 1 ? Math.min(r, wide * 0.2) : r, top, 0.4 + i)
  // The hood over the outside air, sloping out from the far end.
  if (high > 0.7 && long > 1.5) {
    const h = (v: number, out: number, z: number): V => [mix(1, v)[0] + ux * out, mix(1, v)[1] + uy * out, z]
    const [a, b, z0, z1] = [0.18, 0.82, base + foot + high * 0.16, top - high * 0.14]
    t.quad(tone, h(a, 0, z1), h(b, 0, z1), h(b, 0.3, z0 + 0.08), h(a, 0.3, z0 + 0.08))
    for (const v of [a, b]) t.quad(tone, h(v, 0, z1), h(v, 0, z0), h(v, 0.3, z0 + 0.08))
  }
}
/** The outside half of a split system: a square cabinet of louvres between a pan and a lid, its one fan in the top, on two rails. */
export function condenser(t: Tools, ring: XY[], base: number, top: number, { tone = steel }: { tone?: string } = {}) {
  const { long, wide, mix } = plan(ring)
  const foot = Math.min(0.12, (top - base) * 0.15)
  for (const v of [0.2, 0.8]) {
    const w = 0.05 / wide
    t.slab(curbing, [mix(-0.05, v - w), mix(1.05, v - w), mix(1.05, v + w), mix(-0.05, v + w)], base - 0.03, base + foot)
  }
  const z = base + foot
  const high = top - z
  const body = grown(ring, -0.03)
  hoop(t, shade, body, z, body, top - 0.03)
  for (const [lo, hi] of [[0, 0.09], [0.31, 0.37], [0.58, 0.64], [0.87, 1]]) hoop(t, tone, ring, z + high * lo, ring, z + high * hi)
  level(t, tone, ring, top)
  for (const p of ring) {
    const c: XY = [mix(0.5, 0.5)[0] - p[0], mix(0.5, 0.5)[1] - p[1]]
    const q: XY = [p[0] + (c[0] * 0.12) / long, p[1]],
      s: XY = [p[0], p[1] + (c[1] * 0.12) / wide]
    t.quad(tone, [...q, z], [...p, z], [...p, top], [...q, top])
    t.quad(tone, [...s, z], [...p, z], [...p, top], [...s, top])
  }
  fan(t, mix(0.5, 0.5), Math.min(wide, long) * 0.35, top)
}
/** An air conditioner as large as the lidar found it: a condenser where it is small and square, else one box with its fans. */
function cooler(t: Tools, ring: XY[], base: number, top: number) {
  const { long, wide } = plan(ring)
  if (wide < 0.55 || top - base < 0.4) {
    // Too small for a fan: a cabinet, a hood or a box on its curb.
    t.slab(curbing, grown(ring, -0.05), base - 0.04, base + Math.min(0.12, (top - base) * 0.3))
    t.slab(steel, ring, base + Math.min(0.12, (top - base) * 0.3), top)
    return
  }
  if (long < 1.75 && long / wide < 1.35) return condenser(t, ring, base, top)
  packaged(t, ring, base, top, { fans: Math.max(1, Math.min(3, Math.round(wide / 1.3))) })
}
/** The exhaust of a kitchen: a square curb, and the drum of an upblast fan on it, wider at its rim, open to the sky. */
export function exhaust(t: Tools, c: XY, r: number, base: number, top: number, tone = '#a7aaa6') {
  const h = Math.min(0.5, (top - base) * 0.42)
  const q = r * 0.78
  const foot: XY[] = [[c[0] - q, c[1] - q], [c[0] + q, c[1] - q], [c[0] + q, c[1] + q], [c[0] - q, c[1] + q]]
  t.slab(tone, foot, base - 0.04, base + h)
  hoop(t, tone, disc(c, r * 0.62), base + h, disc(c, r), base + h + (top - base - h) * 0.45)
  hoop(t, shaded(tone, 0.16), disc(c, r), base + h + (top - base - h) * 0.45, disc(c, r), top)
  level(t, pit, disc(c, r * 0.96), top - 0.06)
  hoop(t, tone, disc(c, r * 0.5, 8), top - 0.05, disc(c, r * 0.16, 8), top + 0.06)
  level(t, tone, disc(c, r * 0.16, 8), top + 0.06)
}
/** A turbine that the wind turns: a neck, and a ball of blades on it. */
export function turbine(t: Tools, c: XY, r: number, base: number, top: number) {
  const n = 12
  const neck = base + (top - base) * 0.42
  hoop(t, dull, disc(c, r * 0.72, n), base - 0.04, disc(c, r * 0.72, n), neck)
  const steps: [number, number][] = [[0.72, 0], [1, 0.3], [0.98, 0.66], [0.55, 1]]
  for (let k = 1; k < steps.length; k++)
    for (let i = 0; i < n; i++) {
      const [a, b] = [disc(c, r * steps[k - 1][0], n), disc(c, r * steps[k][0], n)]
      const [lo, hi] = [neck + (top - neck) * steps[k - 1][1], neck + (top - neck) * steps[k][1]]
      const j = (i + 1) % n
      t.quad(i % 2 ? steel : shade, [...a[i], lo], [...a[j], lo], [...b[j], hi], [...b[i], hi])
    }
  level(t, steel, disc(c, r * 0.55, n), top)
}
/** A pipe through the roof in its flashing, with a rain cap where it is wide enough to have one. */
export function stack(t: Tools, c: XY, r: number, base: number, top: number, tone = dull) {
  hoop(t, shade, disc(c, r * 2.1, 8), base + 0.015, disc(c, r * 1.05, 8), base + 0.09)
  hoop(t, tone, disc(c, r, 8), base, disc(c, r, 8), top)
  if (r < 0.1) return level(t, pit, disc(c, r, 8), top)
  hoop(t, tone, disc(c, r * 1.7, 8), top - 0.02, disc(c, r * 0.2, 8), top + r * 0.9)
}
/** A run of duct or pipe over a roof, square in section, through places in turn. Its height is that of its top. */
export function run(t: Tools, pts: V[], wide: number, deep: number, tone: string) {
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const [nx, ny] = [(-(b[1] - a[1]) / long) * (wide / 2), ((b[0] - a[0]) / long) * (wide / 2)]
    // Each length runs half its width on past the bend, so that two of them close the corner.
    const [ex, ey] = [((b[0] - a[0]) / long) * (wide / 2), ((b[1] - a[1]) / long) * (wide / 2)]
    const p = (q: V, k: number, on: number, down: number): V => [q[0] + nx * k + ex * on, q[1] + ny * k + ey * on, q[2] - down]
    t.quad(shaded(tone, 0.08), p(a, 1, -1, 0), p(b, 1, 1, 0), p(b, -1, 1, 0), p(a, -1, -1, 0))
    for (const k of [1, -1]) t.quad(tone, p(a, k, -1, 0), p(b, k, 1, 0), p(b, k, 1, deep), p(a, k, -1, deep))
    if (deep > 0.12) for (const [q, on] of [[a, -1], [b, 1]] as [V, number][]) t.quad(tone, p(q, 1, on, 0), p(q, -1, on, 0), p(q, -1, on, deep), p(q, 1, on, deep))
  }
}
/** Blocks under a pipe where it crosses a roof, one every two meters or so. */
export function blocks(t: Tools, a: V, b: V, tone = '#6b665c') {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const n = Math.max(1, Math.round(long / 2.2))
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n
    const [x, y, z] = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f)
    t.quad(tone, [x - 0.12, y - 0.12, z + 0.07], [x + 0.12, y - 0.12, z + 0.07], [x + 0.12, y + 0.12, z + 0.07], [x - 0.12, y + 0.12, z + 0.07])
  }
}
/** One tone laid over another, by a share of it. */
export function laid(under: string, over: string, share: number) {
  const [a, b] = [under, over].map((hex) => parseInt(hex.slice(1), 16))
  return '#' + [16, 8, 0].map((k) => Math.round(((a >> k) & 255) * (1 - share) + ((b >> k) & 255) * share).toString(16).padStart(2, '0')).join('')
}
/** A stain on a roof, where water has stood: a soft shape a hair above it that fades into the roof's own tone. `z` gives the roof under each place. */
export function blot(t: Tools, deck: string, tone: string, [x, y]: XY, along: number, across: number, z: (x: number, y: number) => number, seed = 1, n = 18, [ax, ay]: XY = [1, 0]) {
  // Its heart lies to one side of it, where the roof is lowest.
  const off = ([cx, cy]: XY, u: number, v: number): XY => [cx + ax * u - ay * v, cy + ay * u + ax * v]
  const heart = off([x, y], along * 0.13 * Math.cos(seed * 2.1), across * 0.13 * Math.sin(seed * 2.1))
  const ring = (k: number, c: XY) =>
    Array.from({ length: n }, (_, i): V => {
      const a = (i * 2 * Math.PI) / n
      const r = k * (0.84 + 0.07 * Math.sin(2 * a + seed * 1.7) + 0.11 * Math.sin(3 * a + seed * 3.3) + 0.06 * Math.sin(5 * a + seed * 0.9))
      const [u, v] = off(c, (along / 2) * r * Math.cos(a), (across / 2) * r * Math.sin(a))
      return [u, v, z(u, v) + 0.012]
    })
  const [outer, inner] = [ring(1, [x, y]), ring(0.55, heart)]
  const [pale, full] = [laid(deck, tone, 0.26), laid(deck, tone, 0.45)]
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    t.quad(pale, outer[i], outer[j], inner[j], inner[i])
    t.quad(full, inner[i], inner[j], [...heart, z(...heart) + 0.012])
  }
}
/** A stain traced on one roof: it lies on the plane under its middle, along its own way, and `top - base` is how dark it is. */
export function stained(t: Tools, u: Unit, floor: number, faces: Plane[], deck: (f: Plane) => string) {
  const { long, wide, mix } = plan(u.ring)
  const [mid, a, b] = [mix(0.5, 0.5), mix(0, 0.5), mix(1, 0.5)]
  const under = above(faces, ...mid)
  if (!under) return
  const tone = deck(under)
  blot(t, tone, shaded(tone, -2.2 * (u.top - u.base)), mid, long, wide, (x, y) => floor + heightAt(under, x, y) + 0.01, 1 + Math.round(long * 7 + wide * 3) % 9, 22, [(b[0] - a[0]) / long, (b[1] - a[1]) / long])
}
/** A chimney: its stack in the wall's own colour, and a cap standing off it. */
function chimney(t: Tools, ring: XY[], base: number, top: number, wall: string) {
  const lid = Math.min(0.12, (top - base) * 0.12),
    gap = top - base > 1 ? 0.2 : 0
  t.slab(wall, ring, base, top - lid - gap)
  if (gap) t.slab(shade, grown(ring, -0.12), top - lid - gap, top - lid)
  // The cap has weathered to concrete, and the flue is a dark hole in it.
  t.slab('#a9a59a', grown(ring, 0.07), top - lid, top)
  t.slab(shade, grown(ring, -0.2), top - 0.01, top + 0.012)
}
/** A panel's two sides, in meters, and how far arrays traced on the photograph may be moved to lie on their slope: a roof leans in the photograph. */
const [across, along] = [1.05, 1.75]
/** How many panels an array has along its long side and its short one: upright in their rows, or lying down where that comes distinctly nearer to their true size. */
function cut(long: number, wide: number): [n: number, m: number] {
  const [stood, laid] = [[across, along], [along, across]].map(([a, b]) => {
    const [n, m] = [Math.max(1, Math.round(long / a)), Math.max(1, Math.round(wide / b))]
    return { n, m, off: Math.abs(Math.log(long / n / a)) + Math.abs(Math.log(wide / m / b)) }
  })
  const best = laid.off + 0.15 < stood.off ? laid : stood
  return [best.n, best.m]
}
const shifts = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]
/** And by how much more one is moved off another that is there already: two were traced a hand's breadth into each other. */
const nudges = [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3, 0.45, -0.45, 0.6, -0.6]
/** How far past the ridge or the hip of its slope the corner of a panel may stand over the next one, as a height in meters: about 40 cm on the ground. */
const lifted = 0.17
/** How far apart two arrays on one slope may be read and still be one block, in meters. */
const beside = 0.45
/** An array as it is laid: the slope under it, its middle, its two sides, and how many panels it has along each. */
type Rows = { f: Plane; mid: XY; u: XY; v: XY; long: number; wide: number; n: number; m: number }
const place = ({ mid, u, v, long, wide, n, m }: Rows, i: number, j: number, [p, q]: XY = [0, 0]): XY => [0, 1].map((k) => mid[k] + u[k] * (p + (i / n - 0.5) * long) + v[k] * (q + (j / m - 0.5) * wide)) as XY
/** The two directions of a slope: along its eave and up it. */
const eaveOf = (f: Plane): XY => [-f.c / f.pitch, f.b / f.pitch]
/** The same as the shift `by` along the eave and up the slope, along the two sides of one array. */
const turnedTo = (r: Rows, eave: XY, by: XY): XY => {
  const [x, y] = [eave[0] * by[0] - eave[1] * by[1], eave[1] * by[0] + eave[0] * by[1]]
  return [r.u[0] * x + r.u[1] * y, r.v[0] * x + r.v[1] * y]
}
/** Whether two panels lie over one another, by more than the width of a finger. */
function meet(a: XY[], b: XY[]) {
  // Two four-sided shapes are apart where a side of one of them has the other wholly beyond it.
  const apart = (p: XY[], q: XY[]) =>
    p.some(([x, y], i) => {
      const [u, v] = [p[(i + 1) % 4][0] - x, p[(i + 1) % 4][1] - y]
      const long = Math.hypot(u, v) || 1
      const off = ([s, t]: XY) => (u * (t - y) - v * (s - x)) / long
      const way = Math.sign(off(p[(i + 2) % 4]))
      return q.every((one) => off(one) * way < 0.02)
    })
  return !apart(a, b) && !apart(b, a)
}
const panel = (r: Rows, i: number, j: number, by: XY): XY[] => [place(r, i, j, by), place(r, i + 1, j, by), place(r, i + 1, j + 1, by), place(r, i, j + 1, by)]
/** Which panels of an array lie on its slope when it is moved by `by`, and how many. None may hang past the roof, be under another slope, or lie over one of the panels `taken`, which are there already. */
function lying(faces: Plane[], r: Rows, by: XY, taken: XY[][] = []) {
  const on = (p: XY) => {
    // Where the lidar had one slope in two pieces, the other piece does as well.
    const top = above(faces, ...p)
    if (!top || top === r.f) return !!top
    const over = heightAt(top, ...p) - heightAt(r.f, ...p)
    return over < 0.1 && over > -lifted
  }
  const corner = Array.from({ length: r.n + 1 }, (_, i) => Array.from({ length: r.m + 1 }, (_, j) => on(place(r, i, j, by))))
  const kept = Array.from({ length: r.n }, (_, i) => Array.from({ length: r.m }, (_, j) => corner[i][j] && corner[i + 1][j] && corner[i][j + 1] && corner[i + 1][j + 1] && !(taken.length && taken.some((one) => meet(one, panel(r, i, j, by))))))
  return { kept, count: kept.flat().filter(Boolean).length }
}
/** The shift that brings the most panels of these arrays onto their slope, all of them moved as one. */
function shifted(faces: Plane[], block: Rows[], taken: XY[][] = []) {
  const eave = eaveOf(block[0].f)
  const whole = block.reduce((sum, r) => sum + r.n * r.m, 0)
  let best: { by: XY; count: number; far: number } | undefined
  for (const p of shifts)
    for (const q of shifts) {
      const far = Math.hypot(p, q)
      if (best && best.count === whole && far >= best.far) continue
      const count = block.reduce((sum, r) => sum + lying(faces, r, turnedTo(r, eave, [p, q]), taken).count, 0)
      if (!best || count > best.count || (count === best.count && far < best.far)) best = { by: [p, q], count, far }
    }
  return best!
}
/**
 * Panels laid on one plane of a roof: in rows along its eave and up its slope, whichever way the array was traced.
 * `turned` lays its long side the other way.
 */
export function rowsOn(faces: Plane[], f: Plane, mid: XY, axis: XY, long: number, wide: number, turned = false) {
  // The array's first side is turned to the nearer of the two directions of the slope.
  const eave = eaveOf(f)
  const level = Math.abs(axis[0] * eave[0] + axis[1] * eave[1]) >= Math.SQRT1_2
  // Where a corner of the roof was read as a small plane of its own that falls at a slant, the array lies as it was traced: turned
  // to that slope it stood across it as two crooked pairs.
  const slant = Math.min(Math.abs(axis[0] * eave[0] + axis[1] * eave[1]), Math.abs(axis[1] * eave[0] - axis[0] * eave[1])) > 0.4
  const u: XY = slant && !turned ? axis : level !== turned ? eave : [-eave[1], eave[0]]
  const [n, m] = cut(long, wide)
  const rows: Rows = { f, mid, u, v: [-u[1], u[0]], long, wide, n, m }
  const best = shifted(faces, [rows])
  const by = turnedTo(rows, eave, best.by)
  return { ...rows, by, at: (i: number, j: number) => place(rows, i, j, by), kept: lying(faces, rows, by).kept, count: best.count, far: best.far }
}
/** The plane that takes most of an array, the pieces of one slope counted as one; a flat deck as well as a slope. */
function mostUnder(faces: Plane[], mix: (u: number, v: number) => XY) {
  const found: { f: Plane; n: number }[] = []
  for (const u of [0.5, 0.1, 0.3, 0.7, 0.9])
    for (const v of [0.5, 0.1, 0.3, 0.7, 0.9]) {
      const p = mix(u, v)
      const f = above(faces, ...p)
      if (!f) continue
      const same = found.find((one) => one.f === f || (Math.hypot(one.f.b - f.b, one.f.c - f.c) < 0.05 && Math.abs(heightAt(one.f, ...p) - heightAt(f, ...p)) < 0.1))
      if (same) same.n++
      else found.push({ f, n: 1 })
    }
  return found.reduce<{ f: Plane; n: number } | undefined>((best, one) => (best && best.n >= one.n ? best : one), undefined)?.f
}
/** How far an array reaches along the eave of its slope and up it. */
const reach = (r: Rows, eave: XY) => {
  const level = Math.abs(r.u[0] * eave[0] + r.u[1] * eave[1]) > 0.5
  const [x, y] = [r.mid[0] * eave[0] + r.mid[1] * eave[1], r.mid[1] * eave[0] - r.mid[0] * eave[1]]
  const [w, h] = (level ? [r.long, r.wide] : [r.wide, r.long]).map((side) => side / 2)
  return { west: x - w, east: x + w, low: y - h, high: y + h }
}
/**
 * The solar panels of a roof, each array on the plane that takes most of it. Arrays that touch on one slope were put up as
 * one block: they are moved together where the photograph has them past an edge, and their rows are brought edge to edge.
 * An array on a flat deck, or on a roof with no planes, stands as it was traced and is not in the answer.
 */
export function arraysOn(faces: Plane[], units: readonly Unit[]) {
  const out = new Map<Unit, { rows: Rows; by: XY; kept: boolean[][] }>()
  const blocks: { u: Unit; rows: ReturnType<typeof rowsOn> }[][] = []
  for (const u of units) {
    if (u.kind !== 'solar') continue
    const { long, wide, mix } = plan(u.ring)
    const f = mostUnder(faces, mix)
    if (!f || f.pitch < pitchedFrom) continue
    const [a, b] = [mix(0, 0.5), mix(1, 0.5)]
    const axis: XY = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    let rows = rowsOn(faces, f, mix(0.5, 0.5), axis, long, wide)
    // The other way only where less than half of it fits as it was traced: on a narrow slope it was read askew.
    if (rows.count * 2 < rows.n * rows.m) {
      const other = rowsOn(faces, f, mix(0.5, 0.5), axis, long, wide, true)
      if (other.count > rows.count) rows = other
    }
    const one = { u, rows }
    const eave = eaveOf(f)
    const near = (r: Rows) => {
      if (Math.hypot(r.f.b - f.b, r.f.c - f.c) >= 0.05 || Math.abs(heightAt(r.f, ...rows.mid) - heightAt(f, ...rows.mid)) >= 0.1) return false
      const [p, q] = [reach(r, eave), reach(rows, eave)]
      return Math.max(p.west - q.east, q.west - p.east) < beside && Math.max(p.low - q.high, q.low - p.high) < beside
    }
    const met = blocks.filter((block) => block.some((other) => near(other.rows)))
    for (const block of met) blocks.splice(blocks.indexOf(block), 1)
    blocks.push([...met.flat(), one])
  }
  // The largest are laid first, and what follows keeps off them.
  const taken: XY[][] = []
  const lay = (u: Unit, rows: Rows, at: XY) => {
    const free = lying(faces, rows, at).count
    let [by, { kept, count }, far] = [at, lying(faces, rows, at, taken), 0]
    if (count < free)
      for (const p of nudges)
        for (const q of nudges) {
          const [to, off]: [XY, number] = [[at[0] + p, at[1] + q], Math.hypot(p, q)]
          const on = lying(faces, rows, to, taken)
          if (on.count > count || (on.count === count && off < far)) [by, kept, count, far] = [to, on.kept, on.count, off]
        }
    out.set(u, { rows, by, kept })
    kept.forEach((column, i) => column.forEach((on, j) => on && taken.push(panel(rows, i, j, by))))
  }
  const many = (block: (typeof blocks)[number]) => block.reduce((sum, { rows }) => sum + rows.n * rows.m, 0)
  for (const block of [...blocks].sort((p, q) => many(q) - many(p))) {
    // One that lies by itself has its place already, unless another has come to lie there.
    if (block.length === 1) {
      const [{ u, rows }] = block
      const free = lying(faces, rows, rows.by, taken).count === rows.count
      lay(u, rows, free ? rows.by : turnedTo(rows, eaveOf(rows.f), shifted(faces, [rows], taken).by))
      continue
    }
    const eave = eaveOf(block[0].rows.f)
    // From the lowest row up, each is brought to the edge of the one below it.
    block.sort((p, q) => reach(p.rows, eave).low - reach(q.rows, eave).low)
    for (const [k, { rows }] of block.entries()) {
      const own = reach(rows, eave)
      let by = 0, most = 0.3
      for (const { rows: other } of block.slice(0, k)) {
        const r = reach(other, eave)
        const shared = Math.min(r.east, own.east) - Math.max(r.west, own.west)
        // Two that stand side by side share their lower edge.
        const gap = shared > most && Math.abs(own.low - r.high) < beside ? own.low - r.high : shared <= 0.3 && most === 0.3 && Math.abs(own.low - r.low) < 0.35 ? own.low - r.low : undefined
        if (gap === undefined) continue
        by = -gap
        if (shared > most) most = shared
      }
      rows.mid = [rows.mid[0] - eave[1] * by, rows.mid[1] + eave[0] * by]
    }
    const best = shifted(faces, block.map((one) => one.rows), taken)
    for (const { u, rows } of block) lay(u, rows, turnedTo(rows, eave, best.by))
  }
  return out
}
/** Panels lying along the slope they stand on, or on a low rack where the roof is flat. */
function solar(t: Tools, ring: XY[], base: number, top: number, floor: number, laid?: { rows: Rows; by: XY; kept: boolean[][] }) {
  const { long, wide, mix } = plan(ring)
  const [n, m] = laid ? [laid.rows.n, laid.rows.m] : cut(long, wide)
  const at = (i: number, j: number): XY => (laid ? place(laid.rows, i, j, laid.by) : mix(i / n, j / m))
  const lift = (i: number, j: number, up = 0): V => {
    const p = at(i, j)
    return [...p, (laid ? floor + heightAt(laid.rows.f, ...p) + 0.12 : base + 0.12 + (top - base - 0.12) * (j / m)) + up]
  }
  const [du, dv] = [(0.035 / long) * n, (0.035 / wide) * m]
  // One frame under the whole array, or where some of it was left out one under each run of panels in a row.
  const whole = !laid || laid.kept.every((row) => row.every(Boolean))
  if (whole) t.quad(frame, lift(0, 0), lift(n, 0), lift(n, m), lift(0, m))
  for (let j = 0; j < m; j++)
    for (let i = 0, from = -1; i <= n; i++) {
      const kept = i < n && (whole || laid!.kept[i][j])
      if (kept) t.quad(cell, lift(i + du, j + dv, 0.012), lift(i + 1 - du, j + dv, 0.012), lift(i + 1 - du, j + 1 - dv, 0.012), lift(i + du, j + 1 - dv, 0.012))
      if (whole) continue
      if (kept && from < 0) from = i
      if (kept || from < 0) continue
      t.quad(frame, lift(from, j), lift(i, j), lift(i, j + 1), lift(from, j + 1))
      from = -1
    }
  if (!laid) t.quad(dull, [...mix(0, 1), base], [...mix(1, 1), base], lift(n, m), lift(0, m))
}
/**
 * A pergola: rafters every 0.32 m with their ends standing out past the beam, thinner bars across them every half metre,
 * and a post at each corner. `floor` is the height roofs are measured from and `foot` where the posts start.
 */
export function pergola(t: Tools, { ring, color }: Pergola, floor: number, foot: number) {
  const at = (u: number, v: number, down: number): V => {
    const [a, b, c, d] = ring
    return [0, 1, 2].map((k) => a[k] * (1 - u) * (1 - v) + b[k] * u * (1 - v) + c[k] * u * v + d[k] * (1 - u) * v + (k === 2 ? floor - down : 0)) as V
  }
  const [long, wide] = [Math.hypot(ring[1][0] - ring[0][0], ring[1][1] - ring[0][1]), Math.hypot(ring[3][0] - ring[0][0], ring[3][1] - ring[0][1])]
  // One bar as its top and its two sides, `half` as wide to each side and `deep` high.
  const bar = (p: (side: number, down: number) => [V, V], down: number, deep: number) => {
    const [[a, b], [c, d]] = [p(-1, down), p(1, down)]
    const [[e, f], [g, h]] = [p(-1, down + deep), p(1, down + deep)]
    t.quad(color, a, b, d, c)
    t.quad(shaded(color, -0.12), a, b, f, e)
    t.quad(shaded(color, -0.12), c, d, h, g)
  }
  const [rafters, across] = [Math.max(2, Math.round(long / 0.32)), Math.max(2, Math.round(wide / 0.5))]
  const tail = 0.14 / wide
  for (let i = 0; i <= rafters; i++) bar((side, down) => [at(i / rafters + (side * 0.035) / long, -tail, down), at(i / rafters + (side * 0.035) / long, 1 + tail, down)], 0.05, 0.12)
  for (let i = 0; i <= across; i++) bar((side, down) => [at(0, i / across + (side * 0.045) / wide, down), at(1, i / across + (side * 0.045) / wide, down)], 0, 0.05)
  for (const v of [0, 1]) bar((side, down) => [at(0, v + (side * 0.06) / wide, down), at(1, v + (side * 0.06) / wide, down)], 0.17, 0.2)
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const [x, y, z] = at(u, v, 0.37)
    t.box(color, x, y, foot, 0.15, 0.15, z - foot)
  }
}
/** A skylight on its curb, lying along the slope it is let into: a pane, or a dome of white plastic. */
function light(t: Tools, ring: XY[], base: number, top: number, floor: number, faces: Plane[], pane: string) {
  const mid = plan(ring).mix(0.5, 0.5)
  const under = faces.reduce<Plane | undefined>((best, f) => (over(f, ...mid) && (!best || heightAt(f, ...mid) > heightAt(best, ...mid)) ? f : best), undefined)
  // On a slope it stands a hand's breadth proud, whatever the highest return on it was.
  const slope = under && under.pitch >= pitchedFrom ? under : undefined
  const at = ([x, y]: XY, up: number): V => [x, y, slope ? floor + heightAt(slope, x, y) + up : base + up]
  const high = slope ? 0.14 : Math.max(0.06, top - base - 0.04)
  ring.forEach((p, i) => t.quad(curbing, at(p, -0.05), at(ring[(i + 1) % 4], -0.05), at(ring[(i + 1) % 4], high), at(p, high)))
  const corners = (r: XY[], up: number) => r.map((p) => at(p, up)) as [V, V, V, V]
  t.quad(curbing, ...corners(ring, high))
  t.quad(pane, ...corners(grown(ring, -0.07), high + 0.02))
}
/** Draws all that stands on one roof. */
export function fixtures(t: Tools, units: readonly Unit[], floor: number, wall: string, faces: Plane[]) {
  const laid = arraysOn(faces, units)
  for (const u of units) {
    if (u.kind === 'solar') solar(t, u.ring, floor + u.base, floor + u.top, floor, laid.get(u))
    else unit(t, u, floor, wall, faces)
  }
}
/** Draws one unit. `floor` is the height roofs are measured from, `wall` the building's own wall tone. */
export function unit(t: Tools, u: Unit, floor: number, wall: string, faces: Plane[]) {
  const [base, top] = [floor + u.base, floor + u.top]
  const { long, wide, mix } = plan(u.ring)
  if (u.kind === 'chimney') return chimney(t, u.ring, base, top, wall)
  // One the photograph shows to be of bare brick, on a house whose walls are painted.
  if (u.kind === 'brick') return chimney(t, u.ring, base, top, brick)
  if (u.kind === 'solar') return fixtures(t, [u], floor, wall, faces)
  if (u.kind === 'vent') {
    // A pipe through its flashing, or a turbine where it is wide.
    const c = mix(0.5, 0.5),
      r = Math.max(0.05, Math.min(0.22, wide / 2))
    t.rod(dull, [...c, base - 0.1], [...c, top], r * 0.7, r * 0.7, 7)
    return t.rod(steel, [...c, top - Math.min(0.16, (top - base) * 0.5)], [...c, top + 0.02], r, r * 0.8, 9)
  }
  if (u.kind === 'skylight' || u.kind === 'dome') return light(t, u.ring, base, top, floor, faces, u.kind === 'dome' ? dome : glass)
  if (u.kind === 'hatch') {
    t.slab(curbing, u.ring, base - 0.05, top)
    return cap(t, dull, [...mix(0.05, 0.02), top], [...mix(0.95, 0.02), top], 0.03)
  }
  // A plant room, a stair head or a lift overrun is a small building: walls, a rim and a door.
  if (wide > 2.6 && top - base > 1.9) {
    t.slab(wall, u.ring, base, top)
    hoop(t, shaded(wall, 0.14), grown(u.ring, 0.05), top - 0.16, grown(u.ring, 0.05), top + 0.02)
    const [a, b] = [mix(0.5 - 0.5 / long, 0), mix(0.5 + 0.5 / long, 0)]
    const [ox, oy] = [mix(0.5, 0)[0] - mix(0.5, 1)[0], mix(0.5, 0)[1] - mix(0.5, 1)[1]]
    const off = (p: XY, z: number): V => [p[0] + (ox / wide) * 0.03, p[1] + (oy / wide) * 0.03, z]
    return t.quad(shaded(wall, -0.4), off(a, base), off(b, base), off(b, base + 2.05), off(a, base + 2.05))
  }
  cooler(t, u.ring, base, top)
}
