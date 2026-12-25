// The shops of East Davis Boulevard as they stand today: each building's own walls, roof, front and back. For the present
// year alone; an earlier year is drawn by fronts.ts from the dated record, and nothing here reaches it.
//
// Where things are and how high they stand is read from the lidar of January 2025. What they look like from above, the
// tone of each roof, its stains, its units and which end their fans are at, is read from the County's aerial of winter
// 2022/23, 8 cm to a pixel; where the two differ the lidar, which is the later, decides. The fronts follow the street
// survey of 2022 to 2025 (research/datasets/streetscape): how many doors and windows, their frames, awnings and paints.
// What no source shows, the panes within a window or the panels of a door, takes the ordinary make of a shop of the
// 1950s in Tampa. The parts say so: they are marked estimated.
//
// Everything is laid out in the street's own frame: stations in meters south along the boulevard, and offsets in meters
// out from its middle, on whichever side the building stands. Heights in the tables are the lidar's, over a fixed level;
// `ground` is the ground beside the building in the same figures, and what is drawn stands on it.
import { world, type V } from './route'
import { Tools, dark, type Finish, type Model } from './parts'
import type { Front, Look } from './record'
import { Seen, awning, bar, bulb, entry, glazed, gooseneck, pierced, roundTable, seat, shadeOf, type Hole } from './elements'
import { blocks, blot, condenser, exhaust, packaged, run, stack, turbine } from './rooftop'
import { cap, hoop, type XY } from './masonry'

type Side = 'f' | 'b' | 'n' | 's'
/** One block of a building under one roof: stations, offsets, and the height of its deck at its street edge and its back edge. */
export type Mass = {
  s: [number, number]
  o: [number, number]
  top: [number, number]
  /** Paint of its walls where it is not the building's own. */
  wall?: string
  deck: string
  cover?: Finish
  /** Parapets: the height of the top of the wall on each side that has one, at its two ends. */
  up?: Partial<Record<Side, number | [number, number]>>
  /** Paint of the caps on the parapets, or of the metal edge where a roof has none. */
  cap?: string
  /** Sides that carry no wall here: another block or a front drawn by itself stands there. */
  open?: string
  /** Where its walls start, for a roof with nothing under it. */
  foot?: number
}
type More = { turn?: boolean; fans?: number; tone?: string }
/** What stands on a roof: its kind, station, offset, size along the street and across it, and the height of its top. */
export type Thing = [kind: 'pack' | 'cond' | 'fan' | 'turbine' | 'stack' | 'box' | 'pad', s: number, o: number, along: number, across: number, top: number, more?: More]
/** A run over a roof: its kind, the height of its top and the places it goes through. */
export type Line = [kind: 'pipe' | 'duct' | 'seam', tone: string, wide: number, top: number, ...pts: XY[]]
/** A stain or a patch: its tone, where it lies and its size. A patch is square. */
export type Mark = [tone: string, s: number, o: number, along: number, across: number, square?: boolean]
/** Where a sign of the record hangs on the measured front: by the number of its survey row, or of the business it names. */
export type Hang = { at?: number; z?: number; out?: number; width?: number; height?: number; letter?: number; lean?: number }
export type Shop = {
  ground: number
  paint: string
  made?: Finish
  masses: Mass[]
  things: Thing[]
  lines?: Line[]
  marks?: Mark[]
  /** How far out from the middle of the street the measured wall stands, for each face of the look in turn. */
  walls: number[]
  /** How far the measured front lies along the street from where the City's outline has it. */
  along?: number
  hang?: Record<string, Hang>
  /** The highest thing on the building that is not plant, where the lidar has it over the height on record: a chimney, a sign's frame. */
  peak?: number
  front?: (k: Kit) => void
  back?: (k: Kit) => void
}

export type Kit = {
  model: Model
  f: Front
  look: Look
  shop: Shop
  /** The building's own frame: station, offset from the middle of the street, height over the ground. */
  body: Seen
  /** A height of the tables as a height over the ground. */
  z: (h: number) => number
  /** A frame on the wall at an offset, seen from the street: station, out toward the street, up. */
  wall: (offset: number, name?: string) => Tools
  /** The same on the back wall, out toward the alley. */
  rear: (offset: number, name?: string) => Tools
  /** On an end wall: offset, out from the wall, up. `to` is the side it faces. */
  end: (station: number, to: 'n' | 's', name?: string) => Tools
  /** A block standing out from a wall, from one place along it to another, between two distances from it and two heights. */
  block: (t: Tools, paint: string, from: number, to: number, near: number, far: number, base: number, top: number, cap?: string) => void
  /** One air conditioner on the ground, laid out in the building's own frame. */
  unit: (t: Tools, kind: 'pack' | 'cond', s: number, o: number, along: number, across: number, high: number) => void
  /** A gooseneck lamp on a wall at a height, which is lit after dark. */
  lamp: (t: Tools, x: number, z: number, paint?: string) => void
  /** Says that lamps hang at places in a frame, for the light they give after dark. */
  glow: (t: Tools, at: V[], size?: number, pool?: { at: V; reach: number }) => void
  /** The light that falls from windows and lamps on the walk before them: a warm patch round each place, along the wall and out from it. */
  spill: (t: Tools, at: XY[], reach: number) => void
  /** A lantern on a wall, which is lit after dark. */
  lantern: (t: Tools, x: number, z: number, y?: number) => void
}

export const white = '#f2f2ee'
const steel = '#b3b6b1',
  alu = '#a9adaa',
  leaf = '#5d7340'
// The tones of the roofs, as the aerial shows them side by side: no two of the row are alike.
export const roofs = {
  '201': '#e6e2d4',
  bank: '#e3e2da',
  '205': '#aeaa9d',
  tar: '#4b4643',
  '210': '#eff2f1',
  '211': '#ebedea',
  '212': '#85867f',
  '214': '#cac9c2',
  '215': '#ada594',
  '218': '#b5b0a0',
  shops: '#eceeee',
  '230': '#eef1f0',
  '232': '#a29b89',
  '234': '#a6a8a3',
  '302': '#d3cfc2',
  '304': '#b7b4a9',
  '311': '#f0f3f2',
  '337': '#eff2ef',
  '340': '#cfcec5',
}

/** Lays the blocks of a building: walls, the deck of each on its measured fall, parapets with their caps, metal edges. */
export function masses({ body: t, shop, z }: Kit) {
  // Which way the face laid next looks, over the plan.
  const facing = (x: number, y: number) => (t.way = [x, y])
  const made = (paint: string, finish: Finish) => ((t.part.finish ??= {})[paint] = finish)
  if (shop.made) made(shop.paint, shop.made)
  for (const m of shop.masses) {
    const [s0, s1] = m.s,
      [o0, o1] = m.o,
      [near, far] = m.top.map(z)
    const wall = m.wall ?? shop.paint,
      cap = m.cap ?? '#d9d7cf'
    made(m.deck, m.cover ?? 'membrane')
    const foot = m.foot === undefined ? -0.3 : z(m.foot)
    t.quad(m.deck, [s0, o0, near], [s1, o0, near], [s1, o1, far], [s0, o1, far])
    const sides: Record<Side, [XY, XY, number, number, XY]> = {
      f: [[s0, o0], [s1, o0], near, near, [0, -1]],
      b: [[s0, o1], [s1, o1], far, far, [0, 1]],
      n: [[s0, o0], [s0, o1], near, far, [-1, 0]],
      s: [[s1, o0], [s1, o1], near, far, [1, 0]],
    }
    for (const [side, [a, b, za, zb, [ox, oy]]] of Object.entries(sides) as [Side, [XY, XY, number, number, XY]][]) {
      const up = m.up?.[side]
      const [ta, tb] = up === undefined ? [za, zb] : (Array.isArray(up) ? up : [up, up]).map(z)
      facing(ox, oy)
      if (!m.open?.includes(side)) {
        // Where two blocks of one front meet, the wall between them begins behind the glass, or its edge would show through it.
        const between = m.open?.includes('f') && ox && shop.masses.some((n) => n !== m && Math.abs((ox < 0 ? n.s[1] : n.s[0]) - a[0]) < 0.05 && Math.abs(n.o[0] - o0) < 0.4)
        const head = 2.6
        if (between) {
          t.quad(wall, [a[0], a[1] + 0.3, foot], [...b, foot], [...b, head], [a[0], a[1] + 0.3, head])
          t.quad(wall, [...a, head], [...b, head], [...b, tb], [...a, ta])
        } else t.quad(wall, [...a, foot], [...b, foot], [...b, tb], [...a, ta])
      }
      const out = (p: XY, by: number, h: number): V => [p[0] + ox * by, p[1] + oy * by, h]
      if (up !== undefined) {
        // The parapet: its face over the roof, and a cap that stands a little proud of the wall on both sides.
        facing(-ox, -oy)
        t.quad(wall, out(a, -0.2, za), out(b, -0.2, zb), out(b, -0.2, tb), out(a, -0.2, ta))
        facing(ox, oy)
        t.quad(cap, out(a, 0.04, ta + 0.03), out(b, 0.04, tb + 0.03), out(b, -0.24, tb + 0.03), out(a, -0.24, ta + 0.03))
        t.quad(cap, out(a, 0.04, ta - 0.07), out(b, 0.04, tb - 0.07), out(b, 0.04, tb + 0.03), out(a, 0.04, ta + 0.03))
        for (const [p, h, lo] of [[a, ta, za], [b, tb, zb]] as [XY, number, number][]) t.quad(wall, out(p, 0, lo), out(p, -0.2, lo), out(p, -0.2, h), out(p, 0, h))
        // The flashing at the foot of the parapet reads as a dark line along the edge of the roof.
        t.quad(shadeOf(m.deck, -0.2), out(a, -0.2, za + 0.012), out(b, -0.2, zb + 0.012), out(b, -0.32, zb + 0.012), out(a, -0.32, za + 0.012))
      } else if (!m.open?.includes(side)) {
        t.quad(cap, out(a, 0.04, za - 0.13), out(b, 0.04, zb - 0.13), out(b, 0.04, zb + 0.025), out(a, 0.04, za + 0.025))
        t.quad(cap, out(a, 0.04, za + 0.025), out(b, 0.04, zb + 0.025), out(b, -0.1, zb + 0.02), out(a, -0.1, za + 0.02))
      }
    }
  }
  t.way = undefined
}
/** The height of a building's roof at a place, over the ground, from the topmost of its blocks there. */
export function deckAt(shop: Shop, s: number, o: number) {
  let best = -Infinity
  for (const m of shop.masses)
    if (s >= m.s[0] - 0.02 && s <= m.s[1] + 0.02 && o >= m.o[0] - 0.02 && o <= m.o[1] + 0.02) best = Math.max(best, m.top[0] + ((m.top[1] - m.top[0]) * (o - m.o[0])) / (m.o[1] - m.o[0]))
  return best > -Infinity ? best - shop.ground : Math.max(...shop.masses.map((m) => Math.min(...m.top))) - shop.ground
}
/** Everything on the roofs: units, fans, vents and hoods, the runs of pipe and duct between them, and the stains round them. */
export function plant({ shop, z }: Kit, tools: (name: string) => Tools) {
  const on = (s: number, o: number) => deckAt(shop, s, o)
  if (shop.marks?.length || shop.lines?.some(([kind]) => kind === 'seam')) {
    const film = tools('Roof • stains and patches')
    film.part.lay = 'paint'
    shop.marks?.forEach(([tone, s, o, along, across, square], i) => {
      if (!square) return blot(film, shop.masses.find((m) => s >= m.s[0] && s <= m.s[1] && o >= m.o[0] && o <= m.o[1])?.deck ?? shop.masses[0].deck, tone, [s, o], along, across, on, i + 1)
      const [a, b, c, d] = [s - along / 2, s + along / 2, o - across / 2, o + across / 2]
      film.quad(tone, [a, c, on(a, c) + 0.01], [b, c, on(b, c) + 0.01], [b, d, on(b, d) + 0.01], [a, d, on(a, d) + 0.01])
    })
    for (const [kind, tone, wide, , ...pts] of shop.lines ?? []) {
      if (kind !== 'seam') continue
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1], pts[i]]
        const long = Math.hypot(b[0] - a[0], b[1] - a[1])
        const [nx, ny] = [((b[1] - a[1]) / long) * (wide / 2), ((a[0] - b[0]) / long) * (wide / 2)]
        const at = (p: XY, k: number): V => [p[0] + nx * k, p[1] + ny * k, on(...p) + 0.011]
        film.quad(tone, at(a, 1), at(b, 1), at(b, -1), at(a, -1))
      }
    }
  }
  if (!shop.things.length) return
  const t = tools('Rooftop units')
  for (const [kind, s, o, along, across, height, more] of shop.things) {
    const base = on(s, o),
      top = z(height)
    const ring: XY[] = [[s - along / 2, o - across / 2], [s + along / 2, o - across / 2], [s + along / 2, o + across / 2], [s - along / 2, o + across / 2]]
    if (kind === 'pack') packaged(t, ring, base, top, more)
    else if (kind === 'cond') condenser(t, ring, base, top, more)
    else if (kind === 'fan') exhaust(t, [s, o], along / 2, base, top, more?.tone)
    else if (kind === 'turbine') turbine(t, [s, o], along / 2, base, top)
    else if (kind === 'stack') stack(t, [s, o], along / 2, base, top, more?.tone)
    else {
      t.slab(more?.tone ?? alu, ring, base - 0.05, top)
      if (kind === 'box' && top - base > 0.3) hoop(t, shadeOf(more?.tone ?? alu, -0.25), ring, top - 0.04, ring, top + 0.004)
    }
  }
  for (const [kind, tone, wide, height, ...pts] of shop.lines ?? []) {
    if (kind === 'seam') continue
    // A pipe lies on blocks a hand over the roof and follows its fall. A duct keeps the height it was measured at.
    const path = pts.map(([s, o]): V => [s, o, kind === 'pipe' ? on(s, o) + 0.13 : z(height)])
    run(t, path, wide, kind === 'pipe' ? 0.06 : wide * 0.8, tone)
    if (kind === 'pipe' && wide > 0.05) for (let i = 1; i < path.length; i++) blocks(t, [path[i - 1][0], path[i - 1][1], path[i - 1][2] - 0.13], [path[i][0], path[i][1], path[i][2] - 0.13])
  }
}

// What the fronts and the backs are made of.
export type Bay = { from: number; to: number; door?: 'from' | 'to' | 'mid'; panes?: number; sill?: number; head?: number; trim?: string; wide?: number; made?: 'glass' | 'panel' | 'half' | 'french'; paint?: string; double?: boolean; transom?: number; back?: number }
/** One shop: a window over a low wall with a transom over it, and a door that stands back from the window. Gives the holes it takes in the wall. */
export function bay(b: Bay): { window: Hole[]; door?: Hole } {
  const { sill = 0.42, head = 2.62, wide = b.double ? 1.7 : 1.02 } = b
  const pier = 0.12
  const [from, to] = [b.from + pier, b.to - pier]
  if (!b.door) return { window: [{ from, to, base: sill, head }] }
  if (b.door === 'mid') {
    const [a, c] = [(from + to - wide) / 2, (from + to + wide) / 2]
    return { window: [{ from, to: a - 0.12, base: sill, head }, { from: c + 0.12, to, base: sill, head }], door: { from: a, to: c, base: 0, head } }
  }
  const door = b.door === 'from' ? { from, to: from + wide } : { from: to - wide, to }
  const window = b.door === 'from' ? { from: door.to + 0.12, to } : { from, to: door.from - 0.12 }
  return { window: [{ ...window, base: sill, head }], door: { ...door, base: 0, head } }
}
/** A wall of shops: the wall itself with its openings, the glass and the doors in them, and the paving of each doorway. */
export function shopfront(t: Tools, paint: string, from: number, to: number, top: number, list: Bay[], { deep = 0.16, foot = 0, extra = [] as Hole[] } = {}) {
  const made = list.map(bay)
  const holes = made.flatMap((m) => [...m.window, ...(m.door ? [m.door] : [])])
  pierced(t, paint, from, to, foot, top, [...holes, ...extra], 0, deep)
  list.forEach((b, i) => {
    const { trim = dark, transom = 2.18 } = b
    for (const w of made[i].window) glazed(t, w, -deep, { trim, panes: b.panes ?? Math.max(1, Math.round((w.to - w.from) / 1.35)), transom: w.head > transom + 0.2 ? transom : undefined })
    const door = made[i].door
    if (!door) return
    // A recessed doorway: glass or wall on both its sides, a soffit over it, and the door at its back.
    const back = b.back ?? 0
    if (back > 0.1) {
      for (const x of [door.from, door.to]) t.quad(back > 0.5 ? '#354d53' : paint, [x, -deep, 0.02], [x, -deep - back, 0.02], [x, -deep - back, door.head], [x, -deep, door.head])
      t.quad(paint, [door.from, -deep, door.head], [door.to, -deep, door.head], [door.to, -deep - back, door.head], [door.from, -deep - back, door.head])
      t.quad('#a8a398', [door.from, 0, 0.015], [door.to, 0, 0.015], [door.to, -deep - back, 0.015], [door.from, -deep - back, 0.015])
    }
    entry(t, door, -deep - back, { trim, made: b.made, paint: b.paint, double: b.double, pull: b.door === 'to' ? 'from' : 'to' })
  })
}
/** The back door of a shop: steel in a steel frame, with a lamp over it. */
export function backDoor(t: Tools, x: number, paint = '#8d8f8a', wide = 1) {
  bar(t, shadeOf(paint, -0.25), x - wide / 2 - 0.06, x + wide / 2 + 0.06, 0, 2.16, 0, 0.03)
  bar(t, paint, x - wide / 2, x + wide / 2, 0.02, 2.08, 0.03, 0.012)
  t.box(steel, x + wide / 2 - 0.12, 0.08, 1, 0.1, 0.05, 0.05)
  t.box('#d8d3c4', x, 0.09, 2.36, 0.2, 0.16, 0.14)
}
/** An electric meter in its can, the panel beside it and the pipe that brings the wire down the wall to them. */
export function meters(t: Tools, x: number, top: number, count = 1) {
  for (let i = 0; i < count; i++) {
    const at = x + i * 0.42
    t.box('#9fa39f', at, 0.08, 1.25, 0.3, 0.16, 0.42)
    t.rod('#c9d2d2', [at, 0.15, 1.5], [at, 0.24, 1.5], 0.09, 0.08, 8)
    t.rod('#8f9490', [at, 0.08, 1.67], [at, 0.08, top], 0.028, 0.028, 5)
  }
  t.box('#a8aba6', x + count * 0.42 + 0.12, 0.09, 1, 0.42, 0.18, 0.8)
}
/** A louvred vent or a window unit in a back wall. */
export function louvre(t: Tools, x: number, z: number, w: number, h: number, paint = '#9a9d98') {
  bar(t, paint, x - w / 2, x + w / 2, z, z + h, 0, 0.05)
  for (let k = 0; k < 3; k++) t.quad('#5e6363', [x - w / 2 + 0.04, 0.056, z + h * (0.16 + k * 0.28)], [x + w / 2 - 0.04, 0.056, z + h * (0.16 + k * 0.28)], [x + w / 2 - 0.04, 0.056, z + h * (0.3 + k * 0.28)], [x - w / 2 + 0.04, 0.056, z + h * (0.3 + k * 0.28)])
}
/** A small roof over a back door, sloping out from the wall. */
export const hood = (t: Tools, from: number, to: number, z: number, depth: number, paint: string) => awning(t, from, to, z + 0.28, z, depth, { cloths: [paint], valance: 0.08 })
/** A downspout with its scupper box under the edge of the roof. */
export function spout(t: Tools, x: number, top: number, paint: string) {
  t.box(paint, x, 0.1, top - 0.32, 0.26, 0.2, 0.24)
  bar(t, paint, x - 0.045, x + 0.045, -0.2, top - 0.3, 0, 0.08)
}
/** A dumpster, its lids and its forks' pockets; or a wheeled bin where it is small. */
export function dumpster(t: Tools, x: number, y: number, along: number, across: number, high: number, paint: string, lid = '#2f3533') {
  const z = -0.18
  t.slab(paint, [[x - along / 2, y - across / 2], [x + along / 2, y - across / 2], [x + along / 2, y + across / 2], [x - along / 2, y + across / 2]], z, z + high * 0.86, lid)
  t.quad(lid, [x - along / 2 - 0.02, y - across / 2 - 0.03, z + high], [x + along / 2 + 0.02, y - across / 2 - 0.03, z + high], [x + along / 2 + 0.02, y + across / 2 + 0.03, z + high * 0.87], [x - along / 2 - 0.02, y + across / 2 + 0.03, z + high * 0.87])
  for (const u of [-1, 1]) t.quad(paint, [x + (u * along) / 2, y - across / 2, z + high * 0.84], [x + (u * along) / 2, y + across / 2, z + high * 0.84], [x + (u * along) / 2, y - across / 2, z + high - 0.01])
  if (along > 1.2) for (const u of [-0.3, 0.3]) bar(t, shadeOf(paint, -0.3), x + u * along - 0.09, x + u * along + 0.09, z + 0.3, z + 0.42, y + across / 2, 0.02)
}
/** Low planting in a bed: tufts as crossed blades, over soil. */
export function planting(t: Tools, from: number, to: number, near: number, far: number, z: number, step = 0.42, high = 0.38) {
  const n = Math.max(1, Math.round((to - from) / step))
  for (let i = 0; i < n; i++) {
    const x = from + ((to - from) * (i + 0.5)) / n,
      y = near + (far - near) * (0.35 + 0.3 * ((i * 7) % 3) * 0.5)
    const h = high * (0.75 + 0.25 * ((i * 5) % 4) * 0.4),
      r = Math.min(step * 0.62, Math.abs(far - near) * 0.5)
    const paint = i % 3 ? leaf : '#73863f'
    for (let k = 0; k < 3; k++) {
      const a = k * 1.05 + i
      t.quad(paint, [x - r * Math.cos(a), y - r * Math.sin(a), z + h * 0.35], [x + r * Math.cos(a), y + r * Math.sin(a), z + h * 0.35], [x + r * 0.6 * Math.cos(a), y + r * 0.6 * Math.sin(a), z + h], [x - r * 0.6 * Math.cos(a), y - r * 0.6 * Math.sin(a), z + h * 0.9])
      if (!k) t.quad(shadeOf(paint, -0.25), [x - r, y - r * 0.8, z + h * 0.42], [x + r, y - r * 0.8, z + h * 0.42], [x + r, y + r * 0.8, z + h * 0.42], [x - r, y + r * 0.8, z + h * 0.42])
    }
  }
}
/** An iron railing: posts, two rails and pickets. */
export function railing(t: Tools, a: XY, b: XY, high: number, paint = '#23272a', every = 0.16, foot = 0) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const at = (f: number, z: number): V => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, z]
  for (const z of [foot + 0.1, high - 0.04]) t.quad(paint, at(0, z), at(1, z), at(1, z + 0.045), at(0, z + 0.045))
  const n = Math.max(2, Math.round(long / every))
  for (let i = 0; i <= n; i++) {
    const w = (i % 10 === 0 || i === n ? 0.026 : 0.009) / long
    t.quad(paint, at(Math.max(0, i / n - w), foot), at(Math.min(1, i / n + w), foot), at(Math.min(1, i / n + w), high), at(Math.max(0, i / n - w), high))
  }
}

/** A post standing on the walk. */
export const post = (t: Tools, paint: string, x: number, y: number, high: number, w = 0.12, foot = 0) => {
  const [a, b, c, d] = [x - w / 2, x + w / 2, y - w / 2, y + w / 2]
  t.quad(paint, [a, c, foot], [b, c, foot], [b, c, high], [a, c, high])
  t.quad(paint, [a, d, foot], [b, d, foot], [b, d, high], [a, d, high])
  t.quad(paint, [a, c, foot], [a, d, foot], [a, d, high], [a, c, high])
  t.quad(paint, [b, c, foot], [b, d, foot], [b, d, high], [b, c, high])
}
/** A shop window that stands out from its wall on three sides, up to the edge of the roof. */
export function bowed(t: Tools, paint: string, trim: string, from: number, to: number, out: number, top: number, sill = 0.5, head = 2.3) {
  const plan: XY[] = [[from, 0], [from + out * 0.7, out], [to - out * 0.7, out], [to, 0]]
  for (let i = 1; i < plan.length; i++) {
    const [a, b] = [plan[i - 1], plan[i]]
    const p = (f: number, z: number, proud = 0): V => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + proud, z]
    t.quad(paint, p(0, 0), p(1, 0), p(1, sill), p(0, sill))
    t.quad(i === 2 ? '#354d53' : '#2e3a40', p(0, sill), p(1, sill), p(1, head), p(0, head))
    t.quad(paint, p(0, head), p(1, head), p(1, top), p(0, top))
    const w = 0.06 / Math.hypot(b[0] - a[0], b[1] - a[1])
    for (const [u, v] of [[0, w], [1 - w, 1]]) t.quad(trim, p(u, sill, 0.015), p(v, sill, 0.015), p(v, head, 0.015), p(u, head, 0.015))
    for (const z of [sill, head - 0.07, sill + (head - sill) * 0.72]) t.quad(trim, p(0, z, 0.015), p(1, z, 0.015), p(1, z + 0.06, 0.015), p(0, z + 0.06, 0.015))
  }
}
/** The painted surround of an arched opening, standing a little proud of the wall. */
export function surround(t: Tools, paint: string, h: Hole, wide: number, proud = 0.05, foot = h.base) {
  const [half, mid] = [(h.to - h.from) / 2, (h.from + h.to) / 2]
  const rise = h.arch ?? 0
  const spring = h.head - rise
  const at = (r: number, i: number): [number, number] => {
    const a = Math.PI * (1 - i / 14)
    return [mid + (half + r) * Math.cos(a), spring + (rise + r) * Math.sin(a)]
  }
  for (let i = 0; i < 14; i++) {
    const [p, q, r, s] = [at(0, i), at(0, i + 1), at(wide, i + 1), at(wide, i)]
    t.quad(paint, [p[0], proud, p[1]], [q[0], proud, q[1]], [r[0], proud, r[1]], [s[0], proud, s[1]])
    t.quad(paint, [s[0], 0, s[1]], [r[0], 0, r[1]], [r[0], proud, r[1]], [s[0], proud, s[1]])
  }
  bar(t, paint, h.from - wide, h.from, foot, spring, 0, proud)
  bar(t, paint, h.to, h.to + wide, foot, spring, 0, proud)
}
/** A hipped roof over a rectangle, its ridge between two places, with the board and the underside of its eaves. */
export function hipped(t: Tools, paint: string, s: [number, number], o: [number, number], eave: number, a: V, b: V, over: number, board = '#f1efe8') {
  const [s0, s1, o0, o1] = [s[0] - over, s[1] + over, o[0] - over, o[1] + over]
  const c: V[] = [[s0, o0, eave], [s1, o0, eave], [s1, o1, eave], [s0, o1, eave]]
  t.quad(paint, c[0], c[1], a)
  t.quad(paint, c[1], c[2], b, a)
  t.quad(paint, c[2], c[3], b)
  t.quad(paint, c[3], c[0], a, b)
  const ring: XY[] = c.map(([x, y]) => [x, y])
  hoop(t, board, ring, eave - 0.16, ring, eave)
  const wall: XY[] = [[s[0], o[0]], [s[1], o[0]], [s[1], o[1]], [s[0], o[1]]]
  hoop(t, shadeOf(board, -0.12), wall, eave - 0.16, ring, eave - 0.16)
  for (const [p, q] of [[c[0], a], [c[1], a], [c[2], b], [c[3], b], [a, b]] as [V, V][]) cap(t, shadeOf(paint, -0.08), p, q, 0.09)
}
/** A table of a cafe with its chairs. */
export function set(t: Tools, x: number, y: number, { r = 0.4, high = 0.74, top = '#8b8f92', chair = '#3a3d40', seats = 2, turn = 0, z = 0 }: { r?: number; high?: number; top?: string; chair?: string; seats?: number; turn?: number; z?: number } = {}) {
  roundTable(t, x, y, z, r, high, top, '#3a3d3f', r > 0.5 ? 16 : 10)
  for (let i = 0; i < seats; i++) {
    const a = turn + (i * 2 * Math.PI) / seats
    seat(t, x + (r + 0.27) * Math.cos(a), y + (r + 0.27) * Math.sin(a), z, a, chair)
  }
}
/** Lamps in strings are lit after dark as the windows are, so they are said to be glass. */
export const lit = (t: Tools) => ((t.part.finish ??= {})[bulb] = 'glass')

/** A board fence. */
export function fence(t: Tools, a: XY, b: XY, high: number, paint: string) {
  t.quad(paint, [...a, -0.25], [...b, -0.25], [...b, high - 0.2], [...a, high - 0.2])
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  for (let i = 0; i <= Math.round(long / 2.4); i++) {
    const f = Math.min(1, (i * 2.4) / long)
    post(t, shadeOf(paint, -0.15), a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, high - 0.1, 0.1, -0.25)
  }
}


/** A lamp lit after dark, in the scene: where it hangs, how far its glow reaches round it, and the pool it lays on the ground. Light that only falls on the ground has no size. */
export type Lit = { at: V; size: number; pool?: { at: V; reach: number } }
/** Everything a building is laid out with: frames on each of its walls, and the small things that need more than one of them. */
export function kit(model: Model, f: Front, look: Look, shop: Shop, body: Seen, lamps: Lit[]): Kit {
  const side = f.side
  const frame = (name: string, point: (x: number, y: number, z: number) => V, mirror: boolean) => {
    const t = new Seen(model, name, f.ways[0], point)
    t.mirror = mirror
    t.way = [0, 1]
    t.part.ref = f.building
    return t
  }
  const k: Kit = {
    model,
    f,
    look,
    shop,
    body,
    z: (h) => h - shop.ground,
    wall: (offset, name = 'Street elevation') => frame(name, (x, y, z) => world(x, side * (offset - y), z + 0.16), side < 0),
    rear: (offset, name = 'Alley elevation') => frame(name, (x, y, z) => world(x, side * (offset + y), z + 0.16), side > 0),
    end: (station, to, name = 'Side elevation') => frame(name, (x, y, z) => world(station + (to === 's' ? y : -y), side * x, z + 0.16), (side > 0) === (to === 'n')),
    block(t, paint, from, to, near, far, base, top, lid = paint) {
      t.quad(paint, [to, far, base], [from, far, base], [from, far, top], [to, far, top])
      t.quad(paint, [from, far, base], [from, near, base], [from, near, top], [from, far, top])
      t.quad(paint, [to, near, base], [to, far, base], [to, far, top], [to, near, top])
      t.quad(lid, [from, near, top], [to, near, top], [to, far, top], [from, far, top])
    },
    unit(t, kind, s, o, along, across, high) {
      const ring: XY[] = [[s - along / 2, o - across / 2], [s + along / 2, o - across / 2], [s + along / 2, o + across / 2], [s - along / 2, o + across / 2]]
      if (kind === 'cond') condenser(t, ring, -0.2, high)
      else packaged(t, ring, -0.2, high)
    },
    lamp(t, x, z, paint = dark) {
      gooseneck(t, x, z, paint)
      lit(t)
      // The bulb seen in the mouth of the shade.
      t.quad(bulb, [x - 0.09, 0.67, z - 0.03], [x + 0.09, 0.67, z - 0.03], [x + 0.09, 0.83, z - 0.03], [x - 0.09, 0.83, z - 0.03])
      k.glow(t, [[x, 0.75, z - 0.12]], 0.8)
    },
    glow(t, at, size = 0.3, pool) {
      at.forEach((p, i) => lamps.push({ at: t.point(...p), size, ...(pool && !i ? { pool: { at: t.point(...pool.at), reach: pool.reach } } : {}) }))
    },
    spill(t, at, reach) {
      // Bright close to the shop and faint far out over the parking: a patch at each place and a wide one round every other
      // place, a hand over the walk as the pools of the street lamps lie, or the ground would swallow them.
      at.forEach(([x, y], i) => {
        for (const far of i % 2 ? [reach] : [reach, reach * 2]) lamps.push({ at: t.point(x, y, 1), size: 0, pool: { at: t.point(x, y, 0.15), reach: far } })
      })
    },
    lantern(t, x, z, y = 0) {
      bar(t, dark, x - 0.06, x + 0.06, z - 0.08, z + 0.12, y, 0.05)
      lit(t)
      t.box(bulb, x, y + 0.13, z - 0.1, 0.13, 0.13, 0.22)
      t.box(dark, x, y + 0.13, z + 0.12, 0.17, 0.17, 0.05)
      k.glow(t, [[x, y + 0.2, z]], 0.55)
    },
  }
  return k
}
/** Builds one shop: its blocks and roofs, its front and back, and everything on its roofs. */
export function raise(k: Kit) {
  masses(k)
  k.shop.front?.(k)
  k.shop.back?.(k)
  plant(k, (name) => k.body.group(name))
}
