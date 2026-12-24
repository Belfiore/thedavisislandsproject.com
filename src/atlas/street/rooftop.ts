// What stands on a roof: air conditioners, chimneys, vents, skylights, hatches and solar panels,
// each where the 2025 lidar found it and as large as it was found. The survey says no more than
// that. The fans, louvres, caps and frames drawn here are what such a thing ordinarily has.
import { cap, grown, hoop, level, type XY } from './masonry'
import { shaded } from './house'
import { glass, type Tools } from './parts'
import { heightAt, over, pitchedFrom, type Pergola, type Plane, type Unit } from './roof'
import type { V } from './route'

const steel = '#b9bcb7',
  dull = '#9b9f9b',
  shade = '#4a4f50',
  curbing = '#c3c2ba',
  cell = '#2b3547',
  frame = '#8f979c',
  dome = '#eef0ee'

/** The four corners of a unit with its long side first, its middle, and its size. */
function plan(ring: XY[]) {
  const side = (i: number) => Math.hypot(ring[(i + 1) % 4][0] - ring[i][0], ring[(i + 1) % 4][1] - ring[i][1])
  const at = side(0) >= side(1) ? ring : [ring[1], ring[2], ring[3], ring[0]]
  const [long, wide] = [Math.max(side(0), side(1)), Math.min(side(0), side(1))]
  const mix = (u: number, v: number): XY => [0, 1].map((k) => at[0][k] + (at[1][k] - at[0][k]) * u + (at[3][k] - at[0][k]) * v) as XY
  return { long, wide, mix }
}
const disc = (c: XY, r: number, n = 12): XY[] => Array.from({ length: n }, (_, i) => [c[0] + r * Math.cos((i * 2 * Math.PI) / n), c[1] + r * Math.sin((i * 2 * Math.PI) / n)])

/** An air conditioner: a steel box on a curb, louvred on its sides, with a fan or two on top. */
function cooler(t: Tools, ring: XY[], base: number, top: number) {
  const { long, wide, mix } = plan(ring)
  const foot = Math.min(0.18, (top - base) * 0.2)
  t.slab(curbing, grown(ring, -0.06), base, base + foot)
  t.slab(steel, ring, base + foot, top)
  // Dark bands of louvres round it, under a plain lid.
  const [lo, hi] = [base + foot + (top - base) * 0.12, top - (top - base) * 0.14]
  if (hi - lo > 0.2) {
    const skin = grown(ring, 0.012)
    const rows = Math.max(2, Math.min(5, Math.round((hi - lo) / 0.24)))
    for (let i = 0; i < rows; i++) hoop(t, i % 2 ? dull : shade, skin, lo + ((hi - lo) * (i + 0.22)) / rows, skin, lo + ((hi - lo) * (i + 0.78)) / rows)
  }
  const fans = Math.max(1, Math.min(6, Math.round(long / Math.max(1.1, wide * 1.05))))
  const r = Math.min(wide * 0.36, (long / fans) * 0.4, 0.62)
  if (r < 0.2) return
  for (let i = 0; i < fans; i++) {
    const c = mix((i + 0.5) / fans, 0.5)
    hoop(t, dull, disc(c, r), top, disc(c, r), top + 0.09)
    level(t, shade, disc(c, r * 0.96), top + 0.05)
    level(t, dull, disc(c, r * 0.28, 8), top + 0.07)
  }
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
/** Panels lying along the slope they stand on, or on a low rack where the roof is flat. */
function solar(t: Tools, ring: XY[], base: number, top: number, floor: number, faces: Plane[]) {
  const { long, wide, mix } = plan(ring)
  const mid = mix(0.5, 0.5)
  const under = faces.find((f) => f.pitch >= pitchedFrom && over(f, ...mid))
  const lift = (u: number, v: number): V => {
    const p = mix(u, v)
    return [...p, under ? floor + heightAt(under, ...p) + 0.12 : base + 0.12 + (top - base - 0.12) * v]
  }
  const [n, m] = [Math.max(1, Math.round(long / 1.05)), Math.max(1, Math.round(wide / 1.75))]
  t.quad(frame, lift(0, 0), lift(1, 0), lift(1, 1), lift(0, 1))
  const above = (p: V): V => [p[0], p[1], p[2] + 0.012]
  const [du, dv] = [0.035 / long, 0.035 / wide]
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const [u0, u1, v0, v1] = [i / n + du, (i + 1) / n - du, j / m + dv, (j + 1) / m - dv]
      t.quad(cell, above(lift(u0, v0)), above(lift(u1, v0)), above(lift(u1, v1)), above(lift(u0, v1)))
    }
  if (!under) t.quad(dull, [...mix(0, 1), base], [...mix(1, 1), base], lift(1, 1), lift(0, 1))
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
/** Draws one unit. `floor` is the height roofs are measured from, `wall` the building's own wall tone. */
export function unit(t: Tools, u: Unit, floor: number, wall: string, faces: Plane[]) {
  const [base, top] = [floor + u.base, floor + u.top]
  const { long, wide, mix } = plan(u.ring)
  if (u.kind === 'chimney') return chimney(t, u.ring, base, top, wall)
  if (u.kind === 'solar') return solar(t, u.ring, base, top, floor, faces)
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
