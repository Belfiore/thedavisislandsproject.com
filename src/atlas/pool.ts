import * as T from 'three'
import { centre, local, type AtlasData } from './geo'
import type { Surface } from './geometry'

// Current OSM feature references. Keep these in sync with the reviewed release.
const pavilion = 775139314
const towers = [775139316, 775139317]
const basins = [775139318, 775139319]
const poolIds = new Set([pavilion, ...towers, ...basins])
export const atPool = (way?: number) => way !== undefined && poolIds.has(way)

type XY = [number, number]
type XYZ = [number, number, number]
const stucco = '#f4deba'
const ivory = '#fff4d6'
const stone = '#d1b18a'
const clay = '#bb5934'
const iron = '#305858'
const water = '#3bb8c0'

// The axes follow the line from the mapped rear pavilion to the midpoint of
// the two entrance towers. All distances on that frame are illustrative.
export function appendPool(batch: Surface, data: AtlasData) {
  const [back, left, right] = [pavilion, ...towers].map((id) =>
    data.buildings.find((b) => b.id === id),
  )
  const [main, play] = basins.map((id) => data.areas.find((a) => a.id === id))
  if (!back || !left || !right || !main || !play) return false
  const [ox, oz] = local(centre(back))
  const [lx, lz] = local(centre(left)),
    [rx, rz] = local(centre(right))
  const dx = (lx + rx) / 2 - ox,
    dz = (lz + rz) / 2 - oz,
    length = Math.hypot(dx, dz)
  // Fail back to ordinary mapped geometry if later edits move our control points.
  if (Math.abs(length - 52.54) > 1 || Math.abs(Math.hypot(lx - rx, lz - rz) - 19.68) > 1)
    return false
  const c = dx / length,
    s = dz / length
  function point(u: number, v: number): XY {
    return [ox + u * s + v * c, oz - u * c + v * s]
  }
  function xyz(u: number, v: number, y: number): XYZ {
    const [x, z] = point(u, v)
    return [x, y, z]
  }
  function rect(u: number, v: number, w: number, d: number) {
    const a = point(u - w / 2, v - d / 2)
    return [
      a,
      point(u + w / 2, v - d / 2),
      point(u + w / 2, v + d / 2),
      point(u - w / 2, v + d / 2),
      a,
    ]
  }
  function box(
    u: number,
    v: number,
    w: number,
    d: number,
    base: number,
    top: number,
    color: string,
    cap = color,
  ) {
    batch.solid(rect(u, v, w, d), base, top, cap, color)
  }
  function line(from: XY, to: XY, width: number, y: number, color: string) {
    batch.strip([point(...from), point(...to)], width, y, color)
  }
  function roof(u: number, v: number, w: number, d: number, base: number) {
    const a = xyz(u - w / 2, v - d / 2, base),
      b = xyz(u + w / 2, v - d / 2, base)
    const e = xyz(u - w / 2, v + d / 2, base),
      f = xyz(u + w / 2, v + d / 2, base)
    const r = Math.max(0.12, (w - d) / 2)
    const west = xyz(u - r, v, base + 1.2),
      east = xyz(u + r, v, base + 1.2)
    const tiles = new T.Color(clay),
      sunlit = new T.Color('#d6794c')
    batch.tri(a, b, east, tiles)
    batch.tri(a, east, west, tiles)
    batch.tri(f, e, west, tiles)
    batch.tri(f, west, east, tiles)
    batch.tri(e, a, west, sunlit)
    batch.tri(b, f, east, sunlit)
    box(u, v, w, d, base - 0.22, base, '#904831')
    box(u, v, r * 2 + 0.24, 0.2, base + 1.13, base + 1.27, '#df9563')
  }

  // Upper deck and a continuous lower plinth connecting the five mapped ways.
  box(0, 26.9, 24, 49.6, 0.65, 1.08, stone)
  box(0, 26.9, 23.9, 49.6, 1.08, 4.09, stucco)
  box(0, 26.9, 24.3, 49.8, 4.09, 4.36, ivory, '#eadab8')
  for (const side of [-1, 1]) {
    const u = side * 11.92
    box(u, 26.6, 0.27, 48.9, 4.36, 5.1, stucco, ivory)
    box(u, 26.6, 0.4, 49, 5.1, 5.22, ivory)
    box(side * 9.98, 2.44, 3.7, 0.34, 4.36, 5.18, stucco, ivory)
    for (let v = 4; v < 50; v += 3.8) {
      box(u, v, 0.2, 1.82, 2.02, 3.23, iron)
      box(u, v, 0.38, 2.05, 1.92, 2.05, ivory)
    }
    // Deck rails with regular supports on both sides of the lap pool.
    box(side * 8.96, 32, 0.095, 25, 5.14, 5.23, iron)
    for (let v = 19.5; v <= 44.5; v += 2.5) box(side * 8.96, v, 0.09, 0.09, 4.36, 5.16, iron)
  }
  for (let v = 4; v < 51; v += 2.4) line([-11.8, v], [11.8, v], 0.035, 4.37, stone)
  for (const basin of [main, play]) {
    const p = basin.p.map(local)
    batch.strip(p, 1.1, 4.38, ivory)
    batch.strip(p, 0.25, 4.4, '#307b83')
    batch.solid(p, 4.36, 4.42, basin === main ? water : '#69cad0', undefined, basin.id)
  }
  for (let lane = 0; lane < 5; lane++) {
    const u = -4.08 + 2.32 * lane
    line([u, 21], [u, 42.6], 0.14, 4.44, '#258995')
    for (const v of [21, 42.6]) line([u - 0.4, v], [u + 0.4, v], 0.14, 4.44, '#258995')
    box(u, 19.5, 0.44, 0.38, 4.36, 4.85, ivory)
    box(u, 19.5, 0.72, 0.65, 4.85, 4.97, '#386a87')
    if (lane === 4) continue
    const divider = u + 1.16
    line([divider, 20.1], [divider, 43.55], 0.125, 4.46, ivory)
    for (let v = 20.1; v < 43; v += 2)
      line([divider, v], [divider, v + 0.55], 0.13, 4.48, '#b75637')
  }

  // Pavilion and entrance composition suggested by the Burgert photographs.
  batch.solid(back.p.map(local), 0.65, 7.8, ivory, stucco, pavilion)
  for (let u = -6; u <= 6; u += 3) box(u, 2.51, 2.37, 0.23, 4.36, 7.26, iron)
  roof(0, 0, 17.38, 5.94, 8.02)
  for (const [tower, u] of [
    [left, -9.82],
    [right, 9.82],
  ] as const) {
    batch.solid(tower.p.map(local), 0.65, 5.62, ivory, stucco, tower.id)
    box(u, length, 4.74, 4.35, 5.62, 5.85, stone, ivory)
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) box(u + 1.61 * i, length + 1.46 * j, 0.66, 0.66, 5.85, 8.55, stucco)
      box(u + i * 1.03, length + 2.05, 0.7, 0.24, 2.44, 3.97, iron)
    }
    box(u, length, 4.36, 4.11, 8.41, 8.71, ivory)
    roof(u, length, 5.05, 4.94, 8.93)
  }
  // Recessed arch and gate.
  box(0, 51.89, 15.4, 0.68, 0.72, 5.12, stucco)
  box(0, 51.89, 15.6, 0.86, 5.12, 5.33, ivory)
  const gate = new T.Color(iron)
  box(0, 52.28, 4.8, 0.15, 0.74, 3.03, iron)
  for (let i = 0; i < 16; i++) {
    const arc = (angle: number) => xyz(2.4 * Math.cos(angle), 52.36, 3.03 + 1.1 * Math.sin(angle))
    batch.tri(xyz(0, 52.36, 3.03), arc((i * Math.PI) / 16), arc(((i + 1) * Math.PI) / 16), gate)
  }
  for (let u = -2.25; u <= 2.25; u += 0.5) box(u, 52.38, 0.05, 0.06, 0.74, 3.03, '#597a72')
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      box(side * (3.45 + 1.52 * i), 52.33, 1.64, 0.72, 0.74, 4.12 - i * 0.85, stucco, ivory)
  }
  line([0, 52.25], [0, 75], 4.7, 0.73, '#f0ddbd')
  // Ornamental palms, illustrative in both species and position.
  for (const [u, v, h] of [
    [-8, 59, 6],
    [9, 60, 6.8],
    [14, 7, 7.1],
    [15, 27, 8.1],
    [15, 44, 6.3],
    [-6, 67, 5],
  ]) {
    box(u, v, 0.35, 0.35, 0.65, h, '#967253')
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        du = Math.cos(a),
        dv = Math.sin(a),
        lift = (i % 3) * 0.45
      const tip = xyz(u + 2.65 * du, v + 2.65 * dv, h + lift - 0.9)
      const root = xyz(u, v, h)
      const ridge = xyz(u + 1.2 * du, v + 1.2 * dv, h + lift + 0.54)
      const color = new T.Color(['#447954', '#6b954e', '#87a455'][i % 3])
      for (const k of [-0.44, 0.44]) {
        const edge = xyz(u + 1.28 * du - k * dv, v + 1.28 * dv + k * du, h + lift + 0.18)
        batch.tri(root, ridge, edge, color)
        batch.tri(edge, ridge, tip, color)
      }
    }
  }
  // Catch hits on decorative geometry including the entrance and parapet.
  batch.ids = batch.ids.map((id) => id || pavilion)
  return true
}
