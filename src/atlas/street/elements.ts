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

// The present day's fronts are built finer than the rest: a wall is a real wall with real holes in it, and what stands in a
// hole stands back from the wall's face. Nothing below is used for an earlier year.

/**
 * Tools whose faces look the way they are seen from. The corners of a face say which side of it is its front, and the
 * renderer moves the shadow it looks up off that side: a roof whose corners go round the wrong way is combed with its own
 * shadow from afar. Half of the frames of a street are mirrored, so the corners are put in order here, once for all:
 * whatever lies more flat than upright looks up, the face of a wall looks out of it, and a box stays a box.
 */
export class Seen extends Tools {
  /** Where a wall looks, in this frame. A frame laid on a wall looks along its own y; the ground plan of a building is told, wall by wall. */
  way?: [x: number, y: number]
  hand = 0
  group(name: string) {
    const t = new Seen(this.model, name, this.id, this.point)
    t.mirror = this.mirror
    t.part.ref = this.part.ref
    t.way = this.way
    return t
  }
  quad(color: string, a: V, b: V, c: V, d?: V) {
    const [p, q, r] = [this.point(...a), this.point(...b), this.point(...c)]
    const [u, v] = [q.map((k, i) => k - p[i]), r.map((k, i) => k - p[i])]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const long = Math.hypot(...n)
    let right = n[1]
    if (Math.abs(n[1]) < long * 0.3) {
      const o = this.point(0, 0, 0)
      const axis = (x: number, y: number, z: number) => this.point(x, y, z).map((k, i) => k - o[i])
      const out = this.way ? axis(...this.way, 0) : undefined
      right = out ? n[0] * out[0] + n[2] * out[2] : 0
      if (Math.abs(right) < long * 0.3) {
        if (!this.hand) {
          const [x, y] = [axis(1, 0, 0), axis(0, 1, 0)]
          this.hand = x[2] * y[0] - x[0] * y[2] > 0 ? 1 : -1
        }
        right = this.hand
      }
    }
    if (right >= 0) super.quad(color, a, b, c, d)
    else if (d) super.quad(color, b, a, d, c)
    else super.quad(color, b, a, c)
  }
}

/** A hole in a wall, along it and up it. `arch` is how much of its height is the rise of an arch over it. */
export type Hole = { from: number; to: number; base: number; head: number; arch?: number }
/** The height of an arched head at a place across the hole: half an ellipse of the given rise, standing on its spring. */
const headAt = (h: Hole, x: number) => {
  if (!h.arch) return h.head
  const half = (h.to - h.from) / 2
  return h.head - h.arch + h.arch * Math.sqrt(Math.max(0, 1 - ((x - h.from - half) / half) ** 2))
}
const across = (h: Hole) => (h.arch ? Array.from({ length: 13 }, (_, i) => h.from + ((h.to - h.from) * (1 - Math.cos((Math.PI * i) / 12))) / 2) : [h.from, h.to])
/** A wall between two heights with holes through it. The sides of each hole run back `deep` from the face. Holes stand side by side, never one over another. */
export function pierced(t: Tools, paint: string, from: number, to: number, base: number, top: number, holes: Hole[], y = 0, deep = 0.2, reveal = paint) {
  let at = from
  const flat = (a: number, b: number, lo: number, hi: number) => {
    if (b - a > 0.005 && hi - lo > 0.005) t.quad(paint, [a, y, lo], [b, y, lo], [b, y, hi], [a, y, hi])
  }
  for (const h of [...holes].sort((a, b) => a.from - b.from)) {
    flat(at, h.from, base, top)
    flat(h.from, h.to, base, h.base)
    if (h.arch) {
      const xs = across(h)
      for (let i = 1; i < xs.length; i++) {
        const [a, b] = [xs[i - 1], xs[i]]
        t.quad(paint, [a, y, headAt(h, a)], [b, y, headAt(h, b)], [b, y, top], [a, y, top])
        t.quad(reveal, [a, y, headAt(h, a)], [b, y, headAt(h, b)], [b, y - deep, headAt(h, b)], [a, y - deep, headAt(h, a)])
      }
    } else {
      flat(h.from, h.to, h.head, top)
      t.quad(reveal, [h.from, y, h.head], [h.to, y, h.head], [h.to, y - deep, h.head], [h.from, y - deep, h.head])
    }
    const spring = h.head - (h.arch ?? 0)
    for (const x of [h.from, h.to]) t.quad(reveal, [x, y, h.base], [x, y, spring], [x, y - deep, spring], [x, y - deep, h.base])
    if (h.base > base + 0.02) t.quad(reveal, [h.from, y, h.base], [h.to, y, h.base], [h.to, y - deep, h.base], [h.from, y - deep, h.base])
    at = h.to
  }
  flat(at, to, base, top)
}
/** A bar of a frame, seen from the front and from both sides: what a box shows, without the faces nobody sees. */
export function bar(t: Tools, paint: string, from: number, to: number, base: number, top: number, y: number, proud = 0.05) {
  t.quad(paint, [from, y + proud, base], [to, y + proud, base], [to, y + proud, top], [from, y + proud, top])
  if (to - from > top - base) {
    t.quad(paint, [from, y, top], [to, y, top], [to, y + proud, top], [from, y + proud, top])
    t.quad(paint, [from, y, base], [to, y, base], [to, y + proud, base], [from, y + proud, base])
  } else for (const x of [from, to]) t.quad(paint, [x, y, base], [x, y + proud, base], [x, y + proud, top], [x, y, top])
}
export type Glazing = { trim?: string; /** Lights side by side. */ panes?: number; /** The height of a transom bar over the lights. */ transom?: number; /** Rows of small panes within each light. */ rows?: number; wide?: number }
const paneTone = ['#294047', '#354d53', '#2e3a40']
/** Glass in a hole of a wall, in a frame with mullions, standing `y` out from the wall's face (so mostly behind it). */
export function glazed(t: Tools, h: Hole, y: number, { trim = dark, panes = 1, transom, rows = 1, wide = 0.055 }: Glazing = {}) {
  const spring = h.head - (h.arch ?? 0)
  const step = (h.to - h.from) / panes
  const split = transom && transom < spring + 0.01 ? transom : undefined
  for (let i = 0; i < panes; i++) {
    const [a, b] = [h.from + i * step, h.from + (i + 1) * step]
    const lights: [number, number][] = split ? [[h.base, split], [split, spring]] : [[h.base, spring]]
    lights.forEach(([lo, hi], k) => {
      if (hi - lo > 0.02) t.quad(k ? '#537075' : paneTone[(i * 2 + Math.round(h.from * 3)) % 3], [a, y, lo], [b, y, lo], [b, y, hi], [a, y, hi])
    })
    if (i) bar(t, trim, a - wide / 2, a + wide / 2, h.base, h.arch ? headAt(h, a) : h.head, y)
    for (let k = 1; k < rows; k++) bar(t, trim, a, b, h.base + ((spring - h.base) * k) / rows - 0.014, h.base + ((spring - h.base) * k) / rows + 0.014, y, 0.025)
  }
  if (h.arch) {
    const xs = across(h)
    for (let i = 1; i < xs.length; i++) {
      const [a, b] = [xs[i - 1], xs[i]]
      t.quad('#537075', [a, y, spring], [b, y, spring], [b, y, headAt(h, b)], [a, y, headAt(h, a)])
      t.quad(trim, [a, y + 0.05, headAt(h, a)], [b, y + 0.05, headAt(h, b)], [b, y + 0.05, headAt(h, b) - wide * 1.3], [a, y + 0.05, headAt(h, a) - wide * 1.3])
    }
    bar(t, trim, h.from, h.to, spring - wide / 2, spring + wide / 2, y)
  } else bar(t, trim, h.from, h.to, h.head - wide, h.head, y)
  bar(t, trim, h.from, h.to, h.base, h.base + wide * 1.4, y)
  if (split) bar(t, trim, h.from, h.to, split - wide / 2, split + wide / 2, y)
  bar(t, trim, h.from, h.from + wide, h.base, spring, y)
  bar(t, trim, h.to - wide, h.to, h.base, spring, y)
}
export type Leaf = { trim?: string; /** Paint of a solid door, or of the stiles round the glass. */ paint?: string; /** How the leaf is made. */ made?: 'glass' | 'panel' | 'half' | 'steel' | 'french'; double?: boolean; /** The side the handle is on. */ pull?: 'from' | 'to'; /** The height of the leaf; what is above it is a light. */ high?: number }
const steelPull = '#aeb2b0'
/** A door in a hole of a wall: its frame, its leaf or leaves, the glass or the panels in them, a pull and a threshold. */
export function entry(t: Tools, h: Hole, y: number, { trim = dark, paint = trim, made = 'glass', double, pull = 'from', high = 2.13 }: Leaf = {}) {
  const top = Math.min(h.head, h.base + high)
  if (h.head - top > 0.12) glazed(t, { ...h, base: top + 0.02 }, y, { trim })
  const frame = 0.06
  bar(t, trim, h.from, h.from + frame, h.base, top, y)
  bar(t, trim, h.to - frame, h.to, h.base, top, y)
  bar(t, trim, h.from, h.to, top - frame, top + 0.02, y)
  t.quad('#8f8b82', [h.from, y + 0.12, h.base + 0.012], [h.to, y + 0.12, h.base + 0.012], [h.to, y, h.base + 0.012], [h.from, y, h.base + 0.012])
  const leaves = double ? 2 : 1
  const wide = (h.to - h.from - frame * 2) / leaves
  for (let i = 0; i < leaves; i++) {
    const [a, b] = [h.from + frame + i * wide, h.from + frame + (i + 1) * wide]
    const back = y - 0.02
    t.quad(paint, [a, back, h.base + 0.02], [b, back, h.base + 0.02], [b, back, top - frame], [a, back, top - frame])
    const [stile, foot] = made === 'glass' ? [0.075, 0.2] : made === 'half' ? [0.16, 1] : [0.13, 0.3]
    if (made === 'glass' || made === 'half' || made === 'french') {
      const [lo, hi] = [h.base + foot, top - frame - (made === 'glass' ? 0.09 : 0.14)]
      t.quad(paneTone[(i + 1) % 3], [a + stile, back + 0.012, lo], [b - stile, back + 0.012, lo], [b - stile, back + 0.012, hi], [a + stile, back + 0.012, hi])
      if (made === 'french') {
        for (let k = 1; k < 4; k++) bar(t, paint, a + stile, b - stile, lo + ((hi - lo) * k) / 4 - 0.012, lo + ((hi - lo) * k) / 4 + 0.012, back + 0.012, 0.018)
        bar(t, paint, (a + b) / 2 - 0.012, (a + b) / 2 + 0.012, lo, hi, back + 0.012, 0.018)
      }
    } else if (made === 'panel')
      // Six raised panels, two wide.
      for (const [lo, hi] of [[0.18, 0.82], [0.98, 1.5], [1.62, 1.92]])
        for (const k of [0, 1]) {
          const [u, v] = [a + 0.12 + k * ((b - a) / 2 - 0.06), a + (b - a) / 2 - 0.06 + k * ((b - a) / 2 - 0.06)]
          bar(t, shadeOf(paint, -0.16), u, v, h.base + lo, h.base + hi, back, 0.012)
        }
    // The pull: an upright bar on a glass door, a lever on any other.
    const side = double ? (i ? a + 0.07 : b - 0.07) : pull === 'from' ? a + 0.075 : b - 0.075
    if (made === 'glass') t.box(steelPull, side, back + 0.06, h.base + 0.85, 0.028, 0.035, 0.42)
    else t.box(steelPull, side, back + 0.045, h.base + 0.98, 0.1, 0.05, 0.03)
    if (double && !i) bar(t, trim, b - 0.012, b + 0.012, h.base + 0.02, top - frame, back + 0.005, 0.01)
  }
}
/** A tone a little lighter or darker than another. */
export function shadeOf(hex: string, by: number) {
  const n = parseInt(hex.slice(1), 16)
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(by > 0 ? v + (255 - v) * by : v * (1 + by)).toString(16).padStart(2, '0')).join('')
}
/**
 * A fabric awning on a frame: the cloth in strips where it is striped, its two ends, the valance hanging from its front bar
 * and the bar itself. `top` is where it leaves the wall and `foot` the height of the front bar.
 */
export function awning(t: Tools, from: number, to: number, top: number, foot: number, depth: number, { cloths, wide, valance = 0.22, y = 0.02, ends = true, bars = 0 }: { cloths: string[]; wide?: number; valance?: number; y?: number; ends?: boolean; bars?: number }) {
  const n = cloths.length > 1 ? Math.max(2, Math.round((to - from) / (wide ?? 0.25))) : 1
  const out = y + depth
  for (let i = 0; i < n; i++) {
    const [a, b] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n]
    const cloth = cloths[i % cloths.length]
    t.quad(cloth, [a, y, top], [b, y, top], [b, out, foot], [a, out, foot])
    if (valance) t.quad(cloth, [a, out, foot], [b, out, foot], [b, out + 0.012, foot - valance], [a, out + 0.012, foot - valance])
  }
  const end = cloths[0]
  if (ends)
    for (const u of [from, to]) {
      t.quad(end, [u, y, foot], [u, y, top], [u, out, foot])
      if (valance) t.quad(end, [u, y, foot], [u, out, foot], [u, out, foot - valance], [u, y, foot - valance])
    }
  // The frame under the cloth: a bar along the front and arms back to the wall.
  if (bars) {
    bar(t, steelPull, from, to, foot - 0.05, foot - 0.02, out - 0.05, 0.03)
    for (let i = 0; i <= bars; i++) {
      const u = from + 0.04 + ((to - from - 0.08) * i) / bars
      t.rod(steelPull, [u, y, foot - 0.03], [u, out - 0.03, foot - 0.03], 0.016, 0.016, 4)
    }
  }
}
/** A barrel awning on a frame: a half round of cloth over a door, closed at its front, its skirt hanging below the spring. */
export function vault(t: Tools, from: number, to: number, spring: number, rise: number, depth: number, cloth: string, { y = 0.02, skirt = 0.25, n = 12, front = cloth }: { y?: number; skirt?: number; n?: number; front?: string } = {}) {
  const [mid, half] = [(from + to) / 2, (to - from) / 2]
  const pt = (i: number, out: number): V => [mid - half * Math.cos((Math.PI * i) / n), out, spring + rise * Math.sin((Math.PI * i) / n)]
  for (let i = 0; i < n; i++) {
    t.quad(cloth, pt(i, y), pt(i + 1, y), pt(i + 1, y + depth), pt(i, y + depth))
    t.quad(front, pt(i, y + depth), pt(i + 1, y + depth), [mid, y + depth, spring])
  }
  if (!skirt) return
  t.quad(front, [from, y + depth, spring], [to, y + depth, spring], [to, y + depth, spring - skirt], [from, y + depth, spring - skirt])
  for (const u of [from, to]) t.quad(cloth, [u, y, spring], [u, y + depth, spring], [u, y + depth, spring - skirt], [u, y, spring - skirt])
}
/** A slab as a canopy or a flat roof over a walk is seen: its top, its underside and its four edges, each in its own paint. */
export function plate(t: Tools, from: number, to: number, near: number, far: number, base: [number, number], thick: number, { top, edge = top, under = edge }: { top: string; edge?: string; under?: string }) {
  const [a, b] = base
  t.quad(top, [from, near, a + thick], [to, near, a + thick], [to, far, b + thick], [from, far, b + thick])
  t.quad(under, [from, near, a], [to, near, a], [to, far, b], [from, far, b])
  t.quad(edge, [from, far, b], [to, far, b], [to, far, b + thick], [from, far, b + thick])
  t.quad(edge, [from, near, a], [to, near, a], [to, near, a + thick], [from, near, a + thick])
  for (const u of [from, to]) t.quad(edge, [u, near, a], [u, far, b], [u, far, b + thick], [u, near, a + thick])
}
/** A gooseneck lamp: an arm out from the head of a wall, bent over, with its shade at the end looking down. */
export function gooseneck(t: Tools, x: number, z: number, paint = dark, reach = 0.72, y = 0) {
  t.rod(paint, [x, y, z], [x, y + reach * 0.55, z + 0.26], 0.018, 0.018, 4)
  t.rod(paint, [x, y + reach * 0.55, z + 0.26], [x, y + reach, z + 0.14], 0.018, 0.018, 4)
  t.rod(paint, [x, y + reach, z + 0.14], [x, y + reach + 0.03, z - 0.05], 0.05, 0.15, 7)
}
/** The bulbs of a string of lamps, by day. */
export const bulb = '#ffe0a3'
/** A string of lamps between places, hanging `sag` between each two: its cable, and a bulb every `every` meters. Returns where the bulbs hang. */
export function festoon(t: Tools, pts: V[], { sag = 0.16, every = 0.6, bulb: paint = bulb, cable = '#23272a', r = 0.042 }: { sag?: number; every?: number; bulb?: string; cable?: string; r?: number } = {}): V[] {
  const lamps: V[] = []
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const n = Math.max(2, Math.round(long / every))
    const at = (k: number): V => {
      const f = k / n
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f - sag * 4 * f * (1 - f)]
    }
    for (let k = 0; k < n; k++) {
      const [p, q] = [at(k), at(k + 1)]
      t.quad(cable, [p[0], p[1], p[2] - 0.012], [q[0], q[1], q[2] - 0.012], [q[0], q[1], q[2] + 0.012], [p[0], p[1], p[2] + 0.012])
      const m = at(k + 0.5)
      const c: V = [m[0], m[1], m[2] - 0.07]
      // A bulb as six little faces: at this size nobody counts them.
      const ring = [0, 1, 2].map((j): V => [c[0] + r * Math.cos((j * 2 * Math.PI) / 3), c[1] + r * Math.sin((j * 2 * Math.PI) / 3), c[2]])
      for (let j = 0; j < 3; j++) for (const s of [1, -1.3]) t.quad(paint, ring[j], ring[(j + 1) % 3], [c[0], c[1], c[2] + r * s])
      lamps.push(c)
    }
  }
  return lamps
}
/** A cafe chair or a bar stool, turned to face its table: a seat, a back and four legs as two thin frames. */
export function seat(t: Tools, x: number, y: number, z: number, turn: number, paint: string, high = 0.46, back = 0.42) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  const at = (u: number, v: number, h: number): V => [x + u * c - v * s, y + u * s + v * c, z + h]
  t.quad(paint, at(-0.2, -0.2, high), at(0.2, -0.2, high), at(0.2, 0.2, high), at(-0.2, 0.2, high))
  if (back) t.quad(paint, at(0.2, -0.2, high + 0.08), at(0.2, 0.2, high + 0.08), at(0.25, 0.2, high + back), at(0.25, -0.2, high + back))
  for (const u of [-0.19, 0.19]) for (const v of [-0.19, 0.19]) t.quad(paint, at(u - 0.014, v, 0), at(u + 0.014, v, 0), at(u + 0.014, v, high), at(u - 0.014, v, high))
}
/** A round table on one leg. */
export function roundTable(t: Tools, x: number, y: number, z: number, r: number, high: number, top: string, leg = '#3a3d3f', n = 14) {
  const ring = Array.from({ length: n }, (_, i): V => [x + r * Math.cos(circle(i, n)), y + r * Math.sin(circle(i, n)), z + high])
  const low = ring.map(([a, b, c]): V => [a, b, c - 0.035])
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    t.quad(top, ring[i], ring[j], [x, y, z + high])
    t.quad(shadeOf(top, -0.25), low[i], low[j], ring[j], ring[i])
  }
  t.rod(leg, [x, y, z], [x, y, z + high - 0.03], 0.035, 0.035, 5)
  t.rod(leg, [x, y, z], [x, y, z + 0.03], r * 0.5, r * 0.45, 8)
}
/** A market umbrella over a table: eight panels with their ribs, on a pole. */
export function parasol(t: Tools, x: number, y: number, z: number, cloth: string, r = 1.3, high = 2.55) {
  t.rod('#8a6a4a', [x, y, z], [x, y, z + high + 0.06], 0.022, 0.022, 5)
  const ring = Array.from({ length: 8 }, (_, i): V => [x + r * Math.cos(circle(i, 8)), y + r * Math.sin(circle(i, 8)), z + high - 0.46])
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % 8]
    t.quad(i % 2 ? shadeOf(cloth, -0.06) : cloth, p, q, [x, y, z + high])
    t.quad(cloth, p, q, [q[0], q[1], q[2] - 0.13], [p[0], p[1], p[2] - 0.13])
  })
}
