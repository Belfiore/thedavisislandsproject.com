import { Tools, dark, chalk, glass, bronze, circle } from './parts'
import type { V } from './route'

// Reusable facade pieces. Each takes a position along the wall (x), a depth out from the wall
// toward the street (y) and a height above the pavement (z), all in metres.
export const iron = '#43484d',
  stone = '#ded6c7',
  tile = '#af5839'

export function windowBay(t: Tools, x: number, w: number, base = 0.36, h = 2.25, y = 0.32, n = 4, trim = dark) {
  t.box(trim, x, y, base, w, 0.13, h)
  const step = (w - 0.09) / n
  for (let i = 0; i < n; i++) {
    const u = x + (i - (n - 1) / 2) * step
    t.box(i % 2 ? glass : '#354d53', u, y + 0.071, base + 0.075, step - 0.055, 0.024, h - 0.15)
    if (h > 1.7) {
      t.box('#537075', u, y + 0.087, base + h * 0.76, step - 0.064, 0.01, h * 0.15)
      t.box(trim, u, y + 0.098, base + h * 0.75, step - 0.055, 0.028, 0.035)
    }
  }
  t.box('#b7aea0', x, y + 0.01, base - 0.05, w + 0.11, 0.28, 0.07)
}
export function door(t: Tools, x: number, y = 0.31, wood = false, paint = dark, h = 2.48) {
  const trim = wood ? '#ad713f' : paint
  t.box('#423a30', x, y, 0, 1.24, 0.12, h)
  t.box(trim, x, y + 0.065, 0.025, 1.14, 0.075, h - 0.1)
  t.box(glass, x, y + 0.11, wood ? 1.04 : 0.16, 0.94, 0.024, wood ? 1.21 : h - 0.38)
  if (wood) {
    for (let i = -5; i <= 5; i++)
      t.box(i % 2 ? '#bf8851' : '#b97a47', x + i * 0.081, y + 0.116, 0.15, 0.076, 0.02, 0.79)
    t.box('#cc975d', x, y + 0.13, 0.95, 0.96, 0.035, 0.045)
  }
  t.rod(dark, [x - 0.45, y + 0.2, 0.88], [x - 0.45, y + 0.2, 1.38], 0.024)
  for (const z of [0.88, 1.38]) t.rod(dark, [x - 0.45, y + 0.12, z], [x - 0.45, y + 0.21, z], 0.02)
}
/**
 * A sloped band out from the wall: fabric awning, pent roof or metal roof band.
 * `valance` is the depth of a fabric valance hanging from the front edge, in metres. It is given
 * only where the street survey records one, so it is never drawn for an earlier year.
 */
export function slope(
  t: Tools,
  from: number,
  to: number,
  paint: string,
  base = 2.83,
  rise = 0.75,
  depth = 1.65,
  y = 0.3,
  seams = 0.52,
  valance = 0,
) {
  t.quad(paint, [from, y, base + rise], [to, y, base + rise], [to, y + depth, base], [from, y + depth, base])
  if (valance > 0) {
    // Fabric: the cloth turns down over the front bar and hangs as a flat strip, thin as cloth.
    t.box(paint, (from + to) / 2, y + depth, base - valance, to - from, 0.04, valance + 0.01)
  } else t.box(paint, (from + to) / 2, y + depth, base - 0.18, to - from, 0.08, 0.19)
  for (const u of [from, to]) t.quad(paint, [u, y, base], [u, y, base + rise], [u, y + depth, base])
  if (seams)
    for (let i = from + 0.04; i < to; i += seams)
      t.rod(paint, [i, y, base + rise], [i, y + depth, base], 0.017, 0.017, 5)
}
/** A half-round fabric awning over one door. */
export function barrel(t: Tools, x: number, w: number, depth: number, base: number, paint: string, y = 0.3) {
  const n = 14,
    r = w / 2
  const pt = (j: number, at: number): V => [x - r * Math.cos((Math.PI * j) / n), at, base + r * 0.75 * Math.sin((Math.PI * j) / n)]
  for (let i = 0; i < n; i++) {
    t.quad(paint, pt(i, y), pt(i + 1, y), pt(i + 1, y + depth), pt(i, y + depth))
    t.quad(paint, pt(i, y + depth), pt(i + 1, y + depth), [x, y + depth, base])
  }
}
/** A flat roof or canopy carried on posts in front of the wall. */
export function canopy(
  t: Tools,
  from: number,
  to: number,
  depth: number,
  height: number,
  paint: string,
  posts?: { shape: 'round' | 'square' | 'thin'; spacing: number; paint: string },
  y = 0.2,
  thick = 0.24,
) {
  const x = (from + to) / 2,
    w = to - from
  t.box(paint, x, y + depth / 2, height - thick, w, depth, thick)
  if (!posts) return
  const count = Math.max(1, Math.round(w / posts.spacing))
  for (let i = 0; i <= count; i++) {
    const u = from + 0.2 + ((w - 0.4) * i) / count,
      v = y + depth - 0.22
    if (posts.shape === 'square') t.box(posts.paint, u, v, 0, 0.3, 0.3, height - thick)
    else t.rod(posts.paint, [u, v, 0], [u, v, height - thick], posts.shape === 'thin' ? 0.05 : 0.15, undefined, 10)
    if (posts.shape !== 'thin') t.box(posts.paint, u, v, 0, 0.4, 0.4, 0.22)
  }
}
export function hip(t: Tools, x: number, y: number, w: number, d: number, z: number, h: number, c = tile) {
  const ring: V[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => [x + (a * w) / 2, y + (b * d) / 2, z])
  const p: V = [x - Math.max(0, (w - d) / 2), y, z + h],
    q: V = [2 * x - p[0], y, z + h]
  for (let i = 0; i < 4; i++) {
    const a = ring[i],
      b = ring[(i + 1) % 4],
      u = i === 0 || i === 1 ? q : p,
      v = i === 0 || i === 3 ? p : q
    t.quad(c, a, b, u, u === v || p[0] === q[0] ? undefined : v)
    t.rod(c, a, u, 0.065)
  }
}
/** A gable facing the street, with its roof running back over the building. */
export function gable(t: Tools, from: number, to: number, base: number, rise: number, back: number, wall: string, roof: string, y = 0.1) {
  const x = (from + to) / 2
  t.quad(wall, [from, y, base], [to, y, base], [x, y, base + rise])
  for (const u of [from, to])
    t.quad(roof, [u - Math.sign(x - u) * 0.3, y + 0.35, base - 0.12], [x, y + 0.35, base + rise + 0.06], [x, y - back, base + rise + 0.06], [u - Math.sign(x - u) * 0.3, y - back, base - 0.12])
}
// Segmental arches are open volumes, with a return, soffit and a projecting archivolt.
export function arcade(t: Tools, x: number, y: number, w: number, bays: number, h: number, paint: string, rise: number) {
  const pitch = w / bays,
    spring = h - rise - 0.38
  t.box(paint, x, y - 0.12, h - 0.38, w, 0.39, 0.42)
  for (let i = 0; i <= bays; i++) {
    const u = x - w / 2 + pitch * i
    t.box(paint, u, y - 0.14, 0, 0.38, 0.48, spring)
    t.box(chalk, u, y - 0.145, spring - 0.14, 0.46, 0.56, 0.14)
    t.box(paint, u, y - 0.14, 0, 0.48, 0.56, 0.29)
    if (i === bays) break
    const at = (j: number, offset = 0, depth = 0.085): V => [
      u + pitch / 2 - (pitch / 2 - 0.19 + offset) * Math.cos((j * Math.PI) / 24),
      y + depth,
      spring + (rise + offset) * Math.sin((j * Math.PI) / 24),
    ]
    for (let j = 0; j < 24; j++) {
      const a = at(j),
        b = at(j + 1)
      t.quad(paint, a, b, [b[0], b[1], h - 0.37], [a[0], a[1], h - 0.37])
      t.quad(paint, a, b, at(j + 1, 0, -0.38), at(j, 0, -0.38))
      t.quad(chalk, at(j, 0, 0.1), at(j + 1, 0, 0.1), at(j + 1, 0.115, 0.1), at(j, 0.115, 0.1))
    }
  }
}
export type Shop = { door?: 'north' | 'south' | 'centre' | 'none'; wall?: string; trim?: string; sill?: number; head?: number; wood?: boolean }
/** One glazed shop bay: wall to the parapet, a window band and a door. */
export function storefront(t: Tools, from: number, to: number, h: number, o: Shop = {}) {
  const w = to - from,
    x = (from + to) / 2,
    sill = o.sill ?? 0.31,
    head = Math.min(h - 0.5, o.head ?? 2.5),
    trim = o.trim ?? dark
  t.box(o.wall ?? stone, x, 0.09, 0, w, 0.35, h)
  const side = o.door ?? 'south'
  if (side === 'none' || w < 2.6) {
    if (w >= 1.2) windowBay(t, x, w - 0.5, sill, head - sill, 0.355, Math.max(1, Math.round((w - 0.5) / 1.2)), trim)
    return
  }
  if (side === 'centre') {
    const each = (w - 1.9) / 2
    for (const k of [-1, 1])
      if (each > 0.9) windowBay(t, x + k * (0.8 + each / 2), each - 0.25, sill, head - sill, 0.355, Math.max(1, Math.round(each / 1.2)), trim)
    door(t, x, 0.37, o.wood, trim, Math.min(2.48, head))
    return
  }
  const k = side === 'north' ? -1 : 1
  windowBay(t, x - k * 0.73, w - 1.92, sill, head - sill, 0.355, Math.max(1, Math.round((w - 1.9) / 1.2)), trim)
  door(t, x + k * (w / 2 - 0.87), 0.37, o.wood, trim, Math.min(2.48, head))
}
export function piers(t: Tools, from: number, to: number, count: number, w: number, h: number, paint: string, depth = 0.3) {
  for (let i = 0; i <= count; i++) t.box(paint, from + ((to - from) * i) / count, 0.27 + depth / 2, 0, w, depth, h)
}
/** A sign board with lettering. The wording always comes from a research business record. */
export function sign(t: Tools, x: number, w: number, z: number, text: string, ink: string, board?: string, h = 0.57, y = 0.3, letter = Math.min(0.36, h * 0.64)) {
  if (board) t.box(board, x, y, z - h / 2, w, 0.12, h)
  t.label(text, ink, x, y + 0.075, z, Math.min(w - 0.25, text.length * letter * 0.8), letter)
}
export function table(t: Tools, s: number, d: number, cloth: string) {
  t.rod(iron, [s, d, 0.16], [s, d, 2.6], 0.035)
  t.rod(bronze, [s, d, 0.9], [s, d, 0.97], 0.54, 0.54, 16)
  t.rod(cloth, [s, d, 2.31], [s, d, 2.84], 1.32, 0.048, 12)
  for (const k of [-1, 1]) {
    const x = s + 0.88 * k
    for (const x0 of [-0.2, 0.2])
      for (const v of [-0.21, 0.21]) t.rod(iron, [x + x0, d + v, 0.16], [x + x0, d + v, 0.63], 0.021, 0.02, 5)
    t.box(iron, x, d, 0.63, 0.49, 0.54, 0.055)
    t.box(iron, x + k * 0.224, d, 0.67, 0.045, 0.51, 0.43)
  }
}
/** A round sign plate on a wall. */
export function roundel(t: Tools, x: number, z: number, r: number, paint: string, y = 0.41) {
  // Stands clear of the shop wall, which is 0.27 m proud of the wall line.
  t.rod(paint, [x, y - 0.14, z], [x, y, z], r, r, 32)
}
export { circle }
