// The ground between the buildings, today: driveways, walks, patios and parking in their real
// outlines and colours, swimming pools with their coping and their screened cages, painted
// stalls, and the fences and walls round them. All of it was read off the aerial photograph and
// the lidar (data/scene/grounds-2026.json, barriers-2026.json). What is drawn on it here, a
// pool's coping, the posts of a fence, the frame of a cage, is the ordinary make of such a thing.
import * as T from 'three'
import type { Barrier, Bed, Flat, Grounds, GroundTile, Paved, Pool, Use, Wave } from '../content/grounds'
import type { Grove } from '../content/scene'
import { chance, framed, type Frame, type Plant } from './flora'
import { baysIn, furnish } from './bays'
import { unbounded, type Budget } from './budget'
import { parkedCars, type Standing } from './parked'
import { mainStreet, standsAt } from './mainstreet'
import { patched, thinned } from './patches'
import { cage } from './cages'
import { dock, docks, lift, lifts } from './docks'
import { fence, gate, lawn, Panels, pergola, posts, standing, woven, type Fence, type Kit, type Make } from './fences'
import { aside, area, clamp, distinct, fine, number, Sheet, type P, type Slabs, type XY } from './sheet'
import { behind, grainTexture, graining, laidUnder, shadowed, shared, sheer, surfaced } from './surface'
import { stout } from './triangles'
import { Film, filmed, marks } from './wear'
import { stuffs, type Finish } from './street/parts'

export { posts }
/** What lies under shrubs that have grown together: near their own green, so that a gap between two is no black hole. */
const shade = '#66733f'
/** Pine bark and shredded hardwood, a season old. */
const mulch = ['#7a6450', '#83694f', '#6f5d4c', '#8a7258', '#76614f']
/** What lies on the lawns (fences.ts has their level): each a finger over the last, so none fights another for one depth. */
const levels = { patio: 0.56, 'pool-deck': 0.565, court: 0.57, plaza: 0.575, service: 0.58, parking: 0.585, driveway: 0.6, walk: 0.615, sidewalk: 0.609, road: 0.63, over: 0.634, gutter: 0.642 }
/** Concrete that a sidewalk runs on over lies above it: there the two are one slab. */
const aprons: Partial<Record<Use, number>> = { plaza: 0.6105, service: 0.611, parking: 0.6115, driveway: 0.612 }
const made: Record<Paved, Finish> = { concrete: 'concrete', paver: 'paver', asphalt: 'asphalt', gravel: 'gravel', shell: 'concrete', brick: 'paver', tile: 'paver', wood: 'wood', sand: 'sand', turf: 'grass', clay: 'sand' }
/** The side of the squares the ground is cut into, in metres: a square out of the view costs nothing. */
export const square = 250
/** How far the outlines drawn for the whole island may lie from the true ones, and the least area worth drawing there, in metres. */
const [coarse, small] = [1.2, 20]
/** Below so many pixels to the metre the ground is drawn for the whole island. */
export const afar = 0.65
/** From so many the parked cars are drawn. */
const carsFrom = 0.95

const open = (flat: Flat): XY[] => {
  const out: XY[] = []
  for (let i = 0; i + 1 < flat.length; i += 2) out.push([flat[i] / 10, flat[i + 1] / 10])
  return out
}
/** The outline moved inward by `by` metres (outward where that is negative), corner by corner. */
export function inward(ring: XY[], by: number): XY[] {
  const way = area(ring) > 0 ? 1 : -1
  return ring.map((p, i): XY => {
    const a = ring[(i + ring.length - 1) % ring.length],
      b = ring[(i + 1) % ring.length]
    const [l1, l2] = [Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, Math.hypot(b[0] - p[0], b[1] - p[1]) || 1]
    const n1 = [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1],
      n2 = [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2]
    const [mx, my] = [n1[0] + n2[0], n1[1] + n2[1]]
    const k = Math.max(0.6, (mx * mx + my * my) / 2)
    return [p[0] + ((mx * by) / k) * way, p[1] + ((my * by) / k) * way]
  })
}

/** A line with the points left out that lie within `by` metres of it without them. A closed one keeps its two farthest corners. */
export function eased(line: XY[], by: number, closed = false): XY[] {
  if (line.length < (closed ? 5 : 3)) return line
  if (closed) {
    const far = line.reduce((m, p, i) => (Math.hypot(p[0] - line[0][0], p[1] - line[0][1]) > Math.hypot(line[m][0] - line[0][0], line[m][1] - line[0][1]) ? i : m), 0)
    const there = eased(line.slice(0, far + 1), by),
      back = eased([...line.slice(far), line[0]], by)
    const out = [...there, ...back.slice(1, -1)]
    return out.length > 2 ? out : line
  }
  const keep = new Uint8Array(line.length)
  keep[0] = keep[line.length - 1] = 1
  const spans = [[0, line.length - 1]]
  for (let span = spans.pop(); span; span = spans.pop()) {
    const [from, to] = span
    const [[ax, ay], [bx, by_]] = [line[from], line[to]]
    const long = Math.hypot(bx - ax, by_ - ay)
    let worst = by,
      at = 0
    for (let i = from + 1; i < to; i++) {
      const off = long ? Math.abs((line[i][0] - ax) * (by_ - ay) - (line[i][1] - ay) * (bx - ax)) / long : Math.hypot(line[i][0] - ax, line[i][1] - ay)
      if (off > worst) [worst, at] = [off, i]
    }
    if (!at) continue
    keep[at] = 1
    spans.push([from, at], [at, to])
  }
  return line.filter((_, i) => keep[i])
}


/** One color moved toward another. */
const mixed = (a: string, b: string, k: number) => '#' + [0, 1, 2].map((i) => Math.round(part(a, i) * (1 - k) + part(b, i) * k).toString(16).padStart(2, '0')).join('')
/** A tone for water that lies under the sky the finish of a pool lays over it (`sheenOfWater`), so that with it the water has the color that was read. Fitted to the pools of one block, drawn and measured. */
const undersky = (hex: string) =>
  '#' +
  [
    [1.14, 30],
    [1.12, 23],
    [1.2, 31],
  ]
    .map(([by, less], i) => Math.round(clamp(part(hex, i) * by - less, 8, 235)).toString(16).padStart(2, '0'))
    .join('')
/** What a list of triangles covers, three corners each. */
function covers(all: XY[]) {
  let sum = 0
  for (let i = 0; i < all.length; i += 3) sum += Math.abs((all[i + 1][0] - all[i][0]) * (all[i + 2][1] - all[i][1]) - (all[i + 2][0] - all[i][0]) * (all[i + 1][1] - all[i][1])) / 2
  return sum
}
/**
 * An outline moved inward by so many meters, or by a half or a quarter of that, for what shades over toward its edge.
 * Nothing where the line so moved crosses itself or the outline, in a notch or beside a narrow part: there the band round it
 * and what lies within it do not add up to the whole, but lie over each other, or spill out over the edge.
 */
function core(ring: XY[], wide: number, outline = ring): XY[] | undefined {
  const own = Math.abs(area(outline))
  const cut = (line: XY[], holes: XY[][] = []) => {
    const all = [line, ...holes]
    const [first, ...rest] = all.map((r) => r.map(([x, z]) => new T.Vector2(x, z)))
    return covers(T.ShapeUtils.triangulateShape(first, rest).flat().map((n) => all.flat()[n]))
  }
  return [wide, wide / 2, wide / 4].map((by) => inward(ring, by)).find((inner) => Math.abs(area(inner)) > own * 0.2 && Math.sign(area(inner)) === Math.sign(area(ring)) && Math.abs(cut(outline, [inner]) + cut(inner) - own) < own * 0.005)
}
/** The deep water in the middle of a pool, inside the paler shelf along its edge. */
export const deepOf = (ring: XY[]) => core(ring, Math.min(1.1, Math.sqrt(Math.abs(area(ring))) * 0.17))
/** The stone round a pool, 0.3 m wide. */
const coping = '#d8cfbe'
/**
 * A pool: the coping round it as one band, and the water. Both are whole sheets, the water a finger over the stone that shows
 * round it: a thin upright rim between them would be less than a pixel wide in every view, and flicker as a ring of dots.
 */
function pool(s: Sheet, floor: Sheet, p: Pool) {
  const ring = open(p.r)
  if (ring.length < 3) return
  const water = undersky(poolTone(p.c))
  const over = (p.up ?? 0) / 100
  floor.flat(inward(ring, -0.3), [], levels.walk + over + 0.008, coping, number('concrete'))
  // The water shows its floor: a little paler over the shelf at the edge, and by degrees its own color toward the middle.
  const level = levels.walk + over + 0.024
  if (p.t) {
    floor.flat(inward(open(p.t.r), -0.25), [], level + 0.012, coping, number('concrete'))
    s.flat(open(p.t.r), [], level + 0.024, undersky(poolTone(p.t.c)), number('pool'))
  }
  // Where a pale shelf runs along its side the deep end has an edge as sharp as a step, and no shading over.
  if (p.s) {
    s.flat(ring, [], level, water, number('pool'))
    s.flat(open(p.s.r), [], level + 0.004, undersky(poolTone(p.s.c)), number('pool'))
    return
  }
  const deep = deepOf(ring)
  if (deep) {
    s.flat(ring, [deep], level, lighter(water, 0.16), number('pool'), water)
    s.flat(deep, [], level, water, number('pool'))
  } else s.flat(ring, [], level, water, number('pool'))
}
/** The walls of a terrace that stands over the lawn, plastered in a paler tone than it is laid with, and a band of stone along its edge that a foot may stand on. */
function terrace({ frame }: Kit, ring: XY[], high: number, tone: string) {
  const [foot, top] = [lawn - 0.05, levels['pool-deck'] + high]
  const face = mixed(tone, '#ddd7ca', 0.55)
  const inner = inward(ring, 0.3)
  ring.forEach((a, i) => {
    const k = (i + 1) % ring.length
    const [b, c, d] = [ring[k], inner[k], inner[i]]
    frame.quad([a[0], foot, a[1]], [b[0], foot, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], face)
    frame.quad([a[0], top + 0.005, a[1]], [b[0], top + 0.005, b[1]], [c[0], top + 0.005, c[1]], [d[0], top + 0.005, d[1]], lighter(face, 0.2))
  })
}
/** A basin whose floor rises and falls along it as one smooth wave, between two padded sides that lean in over it. */
function wavy({ frame }: Kit, [a, b, c, d]: XY[], { p, b: broad, c: pad }: Wave, tone: string) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]), wide = Math.hypot(d[0] - a[0], d[1] - a[1])
  /** A place so far along and across it, so high over the lawn. */
  const at = (s: number, t: number, high: number): P => [0, 1].map((k) => a[k] + ((b[k] - a[k]) * s) / long + ((d[k] - a[k]) * t) / wide).toSpliced(1, 0, lawn + high) as P
  const steps = Array.from({ length: p.length / 3 }, (_, i) => p.slice(i * 3, i * 3 + 3).map((v) => v / 100))
  const inner = broad / 100, outer = darker(pad, 0.12)
  for (const [i, [s, h, over]] of steps.entries()) {
    if (i) {
      const [r, g, under] = steps[i - 1]
      frame.quad(at(r, inner, g), at(r, wide - inner, g), at(s, wide - inner, h), at(s, inner, h), tone)
      for (const [edge, foot] of [[0, inner], [wide, wide - inner]]) {
        const [low, top] = [[at(r, edge, -0.05), at(s, edge, -0.05)], [at(r, edge, g + under), at(s, edge, h + over)]]
        const [e, f] = [at(r, foot, g), at(s, foot, h)]
        if (edge) frame.quad(low[1], low[0], top[0], top[1], outer), frame.quad(f, e, top[0], top[1], pad), frame.quad(top[1], top[0], e, f, pad)
        else frame.quad(low[0], low[1], top[1], top[0], outer), frame.quad(e, f, top[1], top[0], pad), frame.quad(top[0], top[1], f, e, pad)
      }
    }
  }
  for (const [s, h] of [steps[0], steps[steps.length - 1]]) {
    const face = [at(s, 0, -0.05), at(s, wide, -0.05), at(s, wide, h), at(s, 0, h)] as const
    if (s) frame.quad(face[1], face[0], face[3], face[2], outer)
    else frame.quad(...face, outer)
  }
}
const part = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
const lighter = (hex: string, k: number) => '#' + [0, 1, 2].map((i) => Math.round(part(hex, i) * (1 - k) + 255 * k).toString(16).padStart(2, '0')).join('')
const darker = (hex: string, k: number) => '#' + [0, 1, 2].map((i) => Math.round(part(hex, i) * (1 - k)).toString(16).padStart(2, '0')).join('')

/** What the compiled survey calls a fence, a wall, a rail or a net, as the kit stands it (fences.ts). Hedges are planted with the rest of the greenery instead (flora.ts). */
export function fenceOf(b: Barrier): Fence {
  const make: Make = b.k === 'net' ? 'net' : b.k === 'wall' && !['stucco', 'block', 'brick', 'balustrade'].includes(b.m) ? 'stucco' : b.m === 'hedge' ? 'wood' : b.m
  const line = open(b.p)
  const tall = b.t / 10
  return {
    make,
    line,
    high: tall,
    ...(b.w ? { wide: b.w / 10 } : {}),
    ...(b.c ? { color: b.c } : {}),
    ...(b.e ? { cap: b.e } : {}),
    ...(b.s ? { screen: [b.s[0] / 10, b.s[1] / 10] as [number, number] } : {}),
    ...(b.y ? { sag: b.y / 100 } : {}),
    ...(b.k === 'backstop' ? { rails: tall > 4 ? [0.34, 0.67] : [0.5] } : {}),
    ...(b.o ? { gates: b.o.map(([at, wide, kind]) => ({ at: at / 10, wide: wide / 10, kind: opens[kind] })) } : {}),
  }
}
/** The gates of the compiled survey by their number (scripts/fenced.mjs). */
const opens = ['single', 'double', 'sliding', 'arch', 'open', 'pipe'] as const
function stand(kit: Kit, b: Barrier) {
  if (b.k !== 'gate') return fence(kit, fenceOf(b))
  const line = open(b.p)
  const [from, to] = [line[0], line[line.length - 1]]
  const [, wide, kind, tall, ajar] = b.o?.[0] ?? [0, Math.hypot(to[0] - from[0], to[1] - from[1]) * 10, undefined]
  gate(kit, { make: fenceOf(b).make, kind: opens[kind ?? (wide > 19 ? 1 : 0)], from, to, high: b.t / 10, ...(tall ? { leaf: tall / 10 } : {}), ...(ajar ? { ajar: true } : {}), ...(b.c ? { color: b.c } : {}) })
}

/** The triangles of an outline that runs over many squares, each given to the square its middle is in. */
function cut(ring: XY[], holes: XY[][]) {
  const all = [ring, ...holes].flat()
  const out = new Map<string, XY[][]>()
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(
    ring.map(([x, z]) => new T.Vector2(x, z)),
    holes.map((h) => h.map(([x, z]) => new T.Vector2(x, z))),
  )) {
    const three = [all[i], all[j], all[k]]
    const [x, z] = [0, 1].map((n) => Math.floor((three[0][n] + three[1][n] + three[2][n]) / 3 / square))
    // A sliver thinner than a hair has no side to speak of.
    if (Math.abs(area(three)) < 1e-4) continue
    // Wound so that the upper side is the front.
    if (area(three) > 0) three.reverse()
    out.set(x + ':' + z, [...(out.get(x + ':' + z) ?? []), three])
  }
  return out
}
/** The square a thing belongs to, by its first corner. */
const seat = (flat: Flat) => Math.floor(flat[0] / 10 / square) + ':' + Math.floor(flat[1] / 10 / square)
/**
 * Paving as it is drawn. The aerial's warm light is taken out of the reading, for the sun here adds its
 * own, and what was read in the shade of a building or a tree is no darker than the same thing is in the
 * sun: asphalt a gray, concrete a paler one, crushed shell nearly white, and brick and pavers their own dusty color.
 * The sun here is a little pinker than the one in the photograph: the last figures turn a gray toward the yellow that
 * asphalt and concrete have there, so that the drawn street, and not its hex here, has the color that was read. Old
 * asphalt here goes as pale as concrete; only what is paler than any of it was read off a wet or a glaring patch.
 * `sun` is how much paler than its reading a thing is laid, where it came out too dark beside the photograph.
 */
export function laidAs(s: Paved, hex: string, sun = 1) {
  const rgb = [0, 1, 2].map((i) => part(hex, i))
  const grey = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11
  const spread = Math.max(...rgb) - Math.min(...rgb)
  // Asphalt that is green has been painted, as the courts are, and keeps its color.
  const painted = s === 'asphalt' && rgb[1] > rgb[0] + 30 && rgb[1] > rgb[2]
  const [dim, low, high, own] = s === 'asphalt' ? [1.035, 72, 218, painted ? 0.9 : Math.min(0.35, 9 / Math.max(1, spread))] : s === 'shell' ? [1.03, 150, 242, 0.6] : s === 'brick' && spread > 24 ? [0.93, 70, 190, 0.86] : s === 'paver' && spread > 24 ? [0.93, 70, 212, 0.8] : s === 'wood' || s === 'clay' || s === 'turf' || s === 'sand' ? [0.95, 70, 215, 1] : [0.98, 146, 226, 0.7]
  // Black tar is drawn darker than it is written here, more so the darker it is: what is told apart from old asphalt is brought back by as much.
  const plain = clamp(grey * dim * sun, low, high)
  // An artificial lawn read as dark as the photograph has it went almost black in the shade of a house, far under the grass beside it.
  const light = s === 'asphalt' && plain < 150 ? 150 - (150 - plain) / 1.37 : s === 'turf' && plain < 128 ? 128 - (128 - plain) * 0.45 : plain
  const lean = s === 'asphalt' ? [0.989, 1, 0.972] : s === 'concrete' || s === 'shell' ? [0.988, 1, 1] : s === 'sand' ? [0.97, 1, 0.985] : [1, 1, 1]
  return '#' + rgb.map((v, i) => Math.round(clamp((light + (v - grey) * own * (light / Math.max(grey, 40))) * lean[i], 0, 255)).toString(16).padStart(2, '0')).join('')
}
/** What is laid on the island's own ground. Beside the photograph concrete and shell came out a twentieth too dark and pavers, for the joints in them, a twelfth: by the medians of 75 drives, lots and terraces in eight views. */
const laid = (s: Paved, hex: string) => laidAs(s, hex, s === 'concrete' || s === 'shell' ? 1.05 : s === 'paver' || s === 'brick' ? 1.08 : 1)
/**
 * The water of a pool: its own reading, for no two are one blue. Only a reading washed out by the glare on it is brought
 * back toward blue-green, and one that is browner than water can be, as leaves and mesh over it make it, as far as it must.
 */
export function poolTone(hex: string) {
  const own = [0, 1, 2].map((i) => part(hex, i))
  const pale = clamp((own[0] * 0.3 + own[1] * 0.59 + own[2] * 0.11 - 165) / 70, 0, 1)
  const toward = (k: number) => own.map((v, i) => v * (1 - k) + [74, 158, 166][i] * k)
  let k = 0.08 + 0.32 * pale
  while (k < 1 && (toward(k)[2] < toward(k)[0] + 14 || toward(k)[1] < toward(k)[0] + 14 || toward(k)[0] * 0.3 + toward(k)[1] * 0.59 + toward(k)[2] * 0.11 > 186)) k += 0.04
  return '#' + toward(Math.min(1, k)).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
}
/** A strip in paving, as much darker or paler than the slabs beside it as it is in the photograph. */
export function jointTone(s: Paved, slab: string, strip: string) {
  const own = laid(s, slab)
  return '#' + [0, 1, 2].map((i) => Math.round(clamp((part(own, i) * part(strip, i)) / Math.max(24, part(slab, i)), 24, 250)).toString(16).padStart(2, '0')).join('')
}
/** A bed, its reading brought to the light of the lawns beside it: the photograph sees much of its own shade in one. */
const bedTone = (k: Bed['k'], hex: string) => {
  if (k !== 'mulch') return k === 'groundcover' ? lighter(hex, 0.1) : hex
  // Bark and leaves turn gray in a season, and the evening sun on the map warms them again: a third of the color goes.
  const rgb = [0, 1, 2].map((i) => part(hex, i)), gray = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11
  return lighter('#' + rgb.map((v) => Math.round(v + (gray - v) * 0.34).toString(16).padStart(2, '0')).join(''), 0.08)
}
/** An outline with its long sides broken up and every point moved in by up to a hand, as a bed's edge runs. */
function ragged(ring: XY[]): XY[] {
  const way = area(ring) > 0 ? 1 : -1
  const out: XY[] = []
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const long = Math.hypot(q[0] - p[0], q[1] - p[1])
    out.push(p)
    const n = Math.min(24, Math.round(long / 0.9))
    for (let k = 1; k < n; k++) {
      const by = 0.13 * chance(Math.round(p[0] * 10), Math.round(p[1] * 10), k) * way
      out.push([p[0] + ((q[0] - p[0]) * k) / n - ((q[1] - p[1]) / long) * by, p[1] + ((q[1] - p[1]) * k) / n + ((q[0] - p[0]) / long) * by])
    }
  })
  return out
}
/**
 * The way most of an outline's sides run, as the slabs in it are laid: down a drive and across it. The first direction is
 * that of its greater length, and `from` and `size` say where it begins and how far it reaches each way.
 */
function lay(ring: XY[]) {
  let [c, s] = [0, 0]
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const [dx, dz] = [q[0] - p[0], q[1] - p[1]]
    const turn = Math.atan2(dz, dx) * 4
    c += (dx * dx + dz * dz) * Math.cos(turn)
    s += (dx * dx + dz * dz) * Math.sin(turn)
  })
  const reach = (way: XY) => {
    const along = ring.map((p) => p[0] * way[0] + p[1] * way[1])
    return [Math.min(...along), Math.max(...along)]
  }
  const turn = Math.atan2(s, c) / 4
  let way: XY = [Math.cos(turn), Math.sin(turn)]
  let [a, b] = [reach(way), reach([-way[1], way[0]])]
  if (b[1] - b[0] > a[1] - a[0]) {
    way = [-way[1], way[0]]
    ;[a, b] = [b, [-a[1], -a[0]]]
  }
  return { way, from: [a[0], b[0]], size: [a[1] - a[0], b[1] - b[0]] }
}
/** The same for what is drawn where `lay` means to lay a square of the ground. */
const grid = lay
/** What is poured in slabs, how long about, in metres, and whether joints run down it too where it is wide enough. */
const poured: Partial<Record<Use, [long: number, wide: number]>> = { driveway: [3, 3.3], service: [5.4, 5.4], parking: [5.8, 5.8], plaza: [3.2, 3.2], patio: [3, 3], walk: [1.5, 0] }
/**
 * The slabs of a piece of concrete whose joints nobody traced. They are dressing: concrete is poured in slabs about so long
 * here, and where the joints of this drive lie is not known. A single drive has them across it only, a double one down its middle too.
 * On the photograph many an old drive and most lots show none, worn or patched over as they are: so do some of these.
 */
const plainOf: Partial<Record<Use, number>> = { driveway: 0.22, service: 0.6, parking: 0.6, patio: 0.25 }
function slabsOf(u: Use, ring: XY[]): Slabs | undefined {
  const about = poured[u]
  if (!about) return
  const { way, from, size } = lay(ring)
  const luck = (k: number) => chance(Math.round(ring[0][0] * 10), Math.round(ring[0][1] * 10), k)
  if (luck(54) < (plainOf[u] ?? 0)) return
  const [long, wide] = about.map((v, k) => (v && size[k] > v * (k ? 1.4 : 1.2) ? size[k] / Math.max(1, Math.round(size[k] / v / (0.84 + 0.42 * luck(51 + k * 4)))) : 0))
  return { x: way[0] * from[0] - way[1] * from[1], z: way[1] * from[0] + way[0] * from[1], way, long, wide }
}
/** The middle of the sunlit sidewalks on the aerial. */
const sidewalk = '#d5ceb9'
/** How far apart the joints of a sidewalk are, in metres. */
const flag = 1.5
/** A walk, and whether it is of asphalt, which has no slabs. */
type Walk = Grounds['walks'][number] & { s?: 'asphalt' }
/**
 * Slabs of concrete, four by four, each a shade off the next, with the thin dark joints between them: a picture laid over what lies
 * flat, so that the joints of the whole island cost no triangle, and grow faint and are gone where they are finer than a pixel.
 */
function slabPicture() {
  const [many, side] = [4, fine * 4]
  const data = new Uint8Array(side * side * 4)
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const edge = Math.min(...[i, j].map((v) => Math.min(v % fine, fine - 1 - (v % fine))))
      const tone = 0.955 + 0.045 * chance(Math.floor(i / fine), Math.floor(j / fine), 52)
      data.fill(Math.round(255 * tone * (edge < 1 ? 0.79 : edge < 2 ? 0.94 : edge < 5 ? 0.99 : 1)), (j * side + i) * 4, (j * side + i) * 4 + 3)
      data[(j * side + i) * 4 + 3] = 255
    }
  const map = new T.DataTexture(data, side, side, T.RGBAFormat, T.UnsignedByteType)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(1 / (fine * many), 1 / (fine * many))
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapNearestFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
/**
 * The color of a street at its corners: its own, and where it meets another of nearly its tone the middle of the two, so that one
 * shades over into the next and no wedge of one points into the other. The corners of two outlines that meet lie together.
 * Where new asphalt was laid against old, or asphalt against concrete, there is a line, and it stays one.
 */
function meeting(streets: { ring: XY[]; holes: XY[][]; color: string; soft: boolean }[]) {
  const cells = new Map<number, [XY, number][]>()
  const cell = (p: XY, i = 0, j = 0) => (Math.floor(p[0]) + i + 32768) * 65536 + Math.floor(p[1]) + j + 32768
  streets.forEach(({ ring, soft }, n) => {
    if (!soft) return
    for (const p of ring) {
      const here = cells.get(cell(p))
      if (here) here.push([p, n])
      else cells.set(cell(p), [[p, n]])
    }
  })
  return streets.map(({ ring, holes, color, soft }, n) => {
    const own = new Map<XY, string>([ring, ...holes].flat().map((p) => [p, color]))
    if (soft)
      for (const p of ring) {
        const met = new Set<number>()
        for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const [q, m] of cells.get(cell(p, i, j)) ?? []) if (m !== n && Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.4 && Math.abs(part(streets[m].color, 1) - part(color, 1)) < 12) met.add(m)
        if (met.size) own.set(p, '#' + [0, 1, 2].map((k) => Math.round([...met].reduce((sum, m) => sum + part(streets[m].color, k), part(color, k)) / (met.size + 1)).toString(16).padStart(2, '0')).join(''))
      }
    return own
  })
}
/** The concrete of a curb. */
const curb = '#cfc9ba'
/** What is laid on one square of the island, or stands on it, once a view has come near enough to want it. */
class Plot {
  /** Each thing in turn, as what puts it on a sheet. */
  readonly lying: ((flat: Sheet, water: Sheet, film: Film) => void)[] = []
  readonly standing: ((kit: Kit) => void)[] = []
  laid = false
  /** What is left to do of a square part made: the steps that finish it, in their order (`lay`, `raise`). */
  laying?: (() => void)[]
  raising?: (() => void)[]
  /** The ground it covers, in cells of 50 m: a curb runs on past the square it begins in. */
  private cells = new Map<number, XY>()
  /** Adds the ground from one corner to the one across from it, in decimetres. */
  private cover(x0: number, z0: number, x1: number, z1: number) {
    for (let i = Math.floor(Math.min(x0, x1) / 500); i <= Math.floor(Math.max(x0, x1) / 500); i++)
      for (let j = Math.floor(Math.min(z0, z1) / 500); j <= Math.floor(Math.max(z0, z1) / 500); j++) {
        const key = (i + 2048) * 4096 + j + 2048
        if (!this.cells.has(key)) this.cells.set(key, [i * 50 + 25, j * 50 + 25])
      }
  }
  /** Adds what a line passes over, or with `whole` all that an outline spans. */
  over(flat: Flat, whole = false) {
    if (whole) {
      let [west, north, east, south] = [Infinity, Infinity, -Infinity, -Infinity]
      for (let i = 0; i + 1 < flat.length; i += 2) {
        west = Math.min(west, flat[i])
        east = Math.max(east, flat[i])
        north = Math.min(north, flat[i + 1])
        south = Math.max(south, flat[i + 1])
      }
      this.cover(west, north, east, south)
    } else for (let i = 0; i + 1 < flat.length; i += 2) this.cover(flat[i], flat[i + 1], flat[i + 2] ?? flat[i], flat[i + 3] ?? flat[i + 1])
    return this
  }
  /** How far the nearest of it that a view shows lies from the middle of that view, with room to pan; nothing where it shows none. */
  near(frame: Frame, centre: T.Vector3) {
    let least: number | undefined
    for (const [x, z] of this.cells.values()) {
      const away = Math.hypot(x - centre.x, z - centre.z)
      if ((least === undefined || away < least) && framed(frame, x - centre.x, z - centre.z, 60)) least = away
    }
    return least
  }
}
/**
 * The ground's meshes, a set to each square of the island: what lies flat, and what stands up from it (fences, walls,
 * cages), drawn only in a close view. A square is made the first time a view takes it in (`detail`): all of them
 * together would keep the first picture waiting.
 */
/** Squares of close ground, fetched as a view reaches them. */
export type GroundTiles = {
  keys: string[]
  load: (key: string) => Promise<GroundTile>
  ready?: () => void
}
export function yards(data: Grounds, grown?: Grove, tiles?: GroundTiles) {
  const group = new T.Group()
  group.name = 'Yards'
  const plots = new Map<string, Plot>()
  const plot = (key: string) => plots.get(key) ?? (plots.set(key, new Plot()), plots.get(key)!)
  /** Adds to what lies on the square an outline begins in, and to what stands there. */
  const lie = (of: Flat, lay: (flat: Sheet, water: Sheet, film: Film) => void, whole = false) => void plot(seat(of)).over(of, whole).lying.push(lay)
  const up = (of: Flat, stand: (kit: Kit) => void) => void plot(seat(of)).over(of).standing.push(stand)
  // The streets: asphalt from curb to curb, a gutter and a curb along it, and the walk behind.
  // Each has the tone it had in the sun on the photograph (scripts/scene/shade.py): the boulevard, laid new in 2022, is darker than the old side streets by a fifth.
  const shops = mainStreet(laid)
  const streets = data.roads.map(({ c, s, r, h }) => ({ ring: open(r), holes: (h ?? []).map(open), color: laid(s, c), soft: s === 'asphalt', made: number(made[s] ?? 'asphalt') }))
  const corners = meeting(streets)
  const held = new Set<string>()
  const fetching = new Set<string>()
  const failed = new Map<string, number>()
  const squares = new Set(tiles?.keys)
  const arrived = new Map<string, GroundTile>()
  let roadsLaid = false
  function take(key: string, tile: GroundTile) {
    if (held.has(key)) return
    if (!roadsLaid) {
      arrived.set(key, tile)
      return
    }
    parcel(tile)
    held.add(key)
  }
  /** Gives their squares what is not cut into tiles: the streets, the airfield, the private docks and the leaves under the oaks. */
  function parcelShared() {
    // The shops' street, at the height its model stands at (mainstreet.ts).
    for (const { at, lay } of shops) lie(at.flat().map((v) => v * 10), (flat, _, film) => lay(flat, film), true)
    streets.forEach(({ ring, holes, made }, n) => {
      for (const [key, part] of cut(ring, holes)) {
        plot(key).over(part.flat(2).map((v) => v * 10), true).lying.push((flat) => {
          for (const three of part) flat.level(three, levels.road, three.map((p) => corners[n].get(p)!), made)
        })
      }
    })
    // The airfield is one piece a mile long: each square has its own part of it.
    for (const { s, c, r, h, y } of data.paving) {
      if (y === undefined) continue
      const [color, stuff] = [laid(s, c), number(made[s] ?? 'asphalt')]
      for (const [key, part] of cut(open(r), (h ?? []).map(open)))
        plot(key).over(part.flat(2).map((v) => v * 10), true).lying.push((flat) => {
          for (const three of part) flat.level(three, y, [color, color, color], stuff)
        })
    }
    // The boards, the piles and the lifts of the private docks (docks.ts), over the plain slabs that marina.ts has of them at any distance.
    const packed = (ring: XY[]) => ring.flat().map((v) => v * 10)
    for (const one of docks) up(packed(one.ring), (kit) => dock(kit, one))
    for (const one of lifts) up([one.at[0] * 10, one.at[1] * 10], (kit) => lift(kit, one))
    underOaks()
  }
  /** Gives every thing on the ground to its square. */
  function parcel(from: Grounds | GroundTile) {
    // A curb and its gutter are one band of poured concrete a foot wide, paler than the street and gone gray with it: more in one
    // stretch than in the next. It shades over into the street, where sand and leaves lie on its foot. The street lies on the right of each line.
    from.kerbs.forEach((line, n) => {
      lie(line, (flat) => {
        const points = open(line)
        const street = streets[from.beside?.[n] ?? -1]
        const color = street?.color ?? laid('asphalt', '#b1a994')
        const own = mixed(color, curb, 0.55 + 0.4 * chance(line[0], line[1], 53))
        flat.verge(points, 0.5, levels.road + 0.004, mixed(color, own, 0.8), color, number('concrete'))
        flat.ribbon(points, 0.2, levels.road + 0.09, own, number('concrete'))
      })
    })
    for (const { c, w, p } of from.gutters ?? []) lie(p, (flat) => flat.ribbon(open(p), w / 100, levels.gutter, laid('concrete', c), number('concrete')))
    for (const { w, c, s, p } of (from.walks ?? []) as Walk[]) lie(p, (flat) => (s ? flat.ribbon(open(p), w / 10, levels.sidewalk, laid(s, c ?? sidewalk), number(s)) : flat.ribbon(open(p), w / 10, levels.sidewalk, laid('concrete', c ?? sidewalk), number('concrete'), flag)))
    for (const { c, p, y = levels.road + 0.016 } of from.marks ?? [])
      for (let i = 0; i + 4 < p.length; i += 5) {
        const [x, z, dx, dz, w] = p.slice(i, i + 5).map((v) => v / 100)
        lie([x * 10, z * 10, (x + dx) * 10, (z + dz) * 10], (flat) => flat.ribbon([[x, z], [x + dx, z + dz]], w, y, c))
      }
    for (const { c, r } of from.arrows ?? []) lie(r, (flat) => flat.flat(open(r), [], levels.road + 0.016, c))
    for (const { u, s, c, r, h, j, x, o, y, up: high = 0, wave } of from.paving) {
      if (y !== undefined) continue
      if (wave) {
        up(r, (kit) => wavy(kit, open(r), wave, laid(s, c)))
        continue
      }
      if (high) up(r, (kit) => terrace(kit, open(r), high / 100, laid(s, c)))
      lie(r, (flat, _, film) => {
        const ring = open(r),
          level = high / 100 + (o ? levels.over : (s === 'concrete' && aprons[u]) || (levels[u] ?? 0.58))
        if (s === 'concrete' && !j && !o) flat.slabs = slabsOf(u, ring)
        // Shell and gravel have no edge: they are trodden and washed out over the grass beside them.
        const loose = s === 'shell' || s === 'gravel'
        const [edge, ...gaps] = [ring, ...(h ?? []).map(open)].map((one) => (loose ? ragged(one) : one))
        flat.flat(edge, gaps, level, laid(s, c), number(made[s] ?? 'concrete'))
        // The dust begins where the shell ends: from the line it was traced by, a bare strip showed between them.
        if (loose) for (const one of [edge, ...gaps]) film.verge(one, (area(one) > 0 ? -1 : 1) * (one === edge ? 1 : -1) * 1.1, levels.over + 0.012, marks.dust, 0.55, true)
        flat.slabs = undefined
        // Where a sidewalk runs on over a drive of concrete, only a joint on either side of it shows.
        for (const line of x ?? []) flat.ribbon(open(line), 0.05, level + 0.002, darker(laid(s, c), 0.24), number('concrete'))
        // The strips between its slabs, a hair above it. One finer than a pixel in the nearest view is not worth its triangles.
        for (const strip of j ?? []) for (const line of strip.l) flat.ribbon(open(line), Math.max(0.09, strip.w / 100), level + 0.006, jointTone(s, c, strip.c), number(strip.w > 25 ? made[s] ?? 'concrete' : 'gravel'))
      }, true)
    }
    // The beds that were traced: bare mulch or stone, or what grows over the ground, its edge a little ragged.
    for (const { k, c, r, h, p, n = 0, o } of from.beds ?? []) {
      lie(r, (flat) => {
        const ring = open(r)
        const stuff = number(k === 'groundcover' ? 'grass' : k === 'sand' ? 'sand' : 'gravel')
        if (o) {
          // A worn patch has no edge: it shades over into what is round it.
          const outline = ragged(ring)
          const inner = core(ring, Math.min(1.2, Math.sqrt(Math.abs(area(ring))) * 0.14), outline)
          const [out, own] = [bedTone(o.k, o.c), bedTone(k, c)]
          flat.flat(outline, inner ? [inner] : [], 0.54 + n * 0.0012, inner ? mixed(out, own, 0.12) : mixed(out, own, 0.6), stuff, own)
          if (inner) flat.flat(inner, [], 0.54 + n * 0.0012, own, stuff)
          return
        }
        flat.flat(ragged(ring), (h ?? []).map(open), 0.54, bedTone(k, c), stuff)
        // Under shrubs that touch there is shade and fallen leaf, and the mulch shows as a rim two hands wide.
        const under = p && !h ? inward(ring, 0.3) : []
        if (under.length > 2 && Math.sign(area(under)) === Math.sign(area(ring)) && Math.abs(area(under)) > Math.abs(area(ring)) * 0.3 && Math.abs(area(under)) < Math.abs(area(ring))) flat.flat(under, [], 0.5445, mixed(bedTone(k, c), shade, 0.6), number('grass'))
      }, true)
    }
    // Mulch, brown and a little uneven from one house to the next, under whatever paving crosses it, and by the wall in the shade of the shrubs.
    for (let i = 0, at = from.planting?.strips ?? []; i + 7 < at.length; i += 8) {
      const strip = at.slice(i, i + 8)
      lie(strip, (flat) => {
        const [a, b, c, d] = open(strip)
        flat.fade(a, b, c, d, 0.545, shade, mulch[Math.floor(chance(strip[0], strip[1], 6) * mulch.length)], number('gravel'))
      })
    }
    for (const p of from.pools) {
      lie(p.r, (flat, water) => pool(water, flat, p))
    }
    for (const [at, caged, deck] of [...from.pools.flatMap((p) => (p.g ? [[p.r, p.g, p.d] as const] : [])), ...(from.cages ?? []).map((g) => [g.r, g, undefined] as const)]) {
      plot(seat(at)).over(caged.r)
      up(at, (kit) => cage(kit, caged))
      // No grass grows in a cage: its deck runs to its foot, under whatever of it was seen.
      lie(at, (flat) => flat.flat(open(caged.r), [], levels.patio - 0.007, laid(caged.s ?? 'concrete', caged.c ?? deck ?? coping), number(made[caged.s ?? 'concrete'] ?? 'concrete')))
    }
    for (const { c, p } of from.stalls)
      for (const bay of p) lie(bay, (flat) => flat.ribbon(open(bay), 0.11, 0.614, c))
    for (const { p } of from.bays ?? []) for (const bay of baysIn(p)) if (bay.kind) up([bay.x * 10, bay.z * 10], ({ frame }) => furnish(frame, bay, levels.driveway))
    // A hand over the roof the lidar measured, which rises and falls by as much.
    for (const { c, p } of from.decks ?? []) {
      for (let i = 0; i + 5 < p.length; i += 6) {
        const [x0, z0, h0, x1, z1, h1] = p.slice(i, i + 6).map((v) => v / 10)
        const long = Math.hypot(x1 - x0, z1 - z0)
        const [ax, az] = [((z1 - z0) / long) * 0.06, (-(x1 - x0) / long) * 0.06]
        const [low, high] = [lawn + h0 + 0.08, lawn + h1 + 0.08]
        up([p[i], p[i + 1], p[i + 3], p[i + 4]], ({ frame }) => frame.quad([x0 - ax, low, z0 - az], [x1 - ax, high, z1 - az], [x1 + ax, high, z1 + az], [x0 + ax, low, z0 + az], c))
      }
    }
    for (const b of from.barriers) if (b.k !== 'hedge' && b.k !== 'seawall' && b.p.length >= 4) up(b.p, (kit) => stand(kit, b))

    // White pillars, each under a cap of its own, and the little roofs on four posts over a gate.
    for (const { c, p } of from.pillars ?? [])
      for (let i = 0; i + 4 < p.length; i += 5) {
        const [x, z, high, wide] = p.slice(i, i + 4).map((v) => v / 10)
        up([p[i], p[i + 1]], ({ frame }) => {
          frame.block(x, z, wide, lawn, lawn + high - 0.09, c, p[i + 4], number('stucco'))
          // A post of bare timber, which is dark, is sawn off flat and has none.
          if (wide < 0.3 && part(c, 0) < 150) frame.block(x, z, wide, lawn + high - 0.09, lawn + high, lighter(c, 0.08), p[i + 4])
          else frame.block(x, z, wide + 0.12, lawn + high - 0.09, lawn + high, lighter(c, 0.3), p[i + 4])
        })
      }
    for (const { c, r, h } of from.pergolas ?? []) up(r, (kit) => pergola(kit, open(r), h / 10, c))
    for (const { c, r, h } of from.gateways ?? []) {
      up(r, ({ frame }) => {
        const [ring, top] = [open(r), lawn + h / 10]
        for (const [x, z] of inward(ring, 0.24)) frame.block(x, z, 0.24, lawn, top - 0.2, c, 0, number('stucco'))
        frame.flat(ring, [], top, lighter(c, 0.3))
        frame.band(ring, top - 0.24, top, c)
      })
    }

    wear(from)
  }

  /** What use and weather leave on the ground (wear.ts). Each lies a hair over the lawn, under whatever is laid beside it. */
  function wear(from: Grounds | GroundTile) {
    const low = lawn + 0.012
    for (const { u, s, r, o, y } of from.paving) {
      if (o || y || s === 'turf') continue
      lie(r, (_, __, film) => {
        const ring = open(r)
        film.verge(ring, area(ring) > 0 ? -0.26 : 0.26, low, marks.edge, 0.62, true)
        if (u !== 'driveway' || (s !== 'concrete' && s !== 'asphalt')) return
        const { way, from, size } = grid(ring)
        const at = (along: number, across: number): XY => [way[0] * (from[0] + along) - way[1] * (from[1] + across), way[1] * (from[0] + along) + way[0] * (from[1] + across)]
        const own = (n: number) => chance(r[0], r[1], n)
        // A plain drive that one car takes has the two paths of its tires. A wide one is driven on everywhere.
        if (Math.abs(area(ring)) > size[0] * size[1] * 0.8 && size[0] > 6 && size[1] > 2 && size[1] < 4.4) for (const side of [-0.76, 0.76]) film.band([at(0.3, size[1] / 2 + side), at(size[0] - 0.3, size[1] / 2 + side)], 0.62, levels.driveway + 0.02, marks.tire, 0.35 + 0.3 * own(61))
        if (own(62) < 0.55 && Math.abs(area(ring)) > 14) film.spot(at(size[0] * (0.3 + 0.45 * own(63)), size[1] * (0.35 + 0.3 * own(64))), 0.5 + 0.4 * own(65), 0.3 + 0.2 * own(66), own(67) * 3, levels.driveway + 0.021, marks.oil, 0.35 + 0.35 * own(68))
      }, true)
    }
    // The grass wears thin behind a curb, where sand and leaves off the street gather and nobody mows close. The street lies on its right.
    from.kerbs.forEach((line) => lie(line, (_, __, film) => film.verge(open(line), -(0.45 + 0.5 * chance(line[0], line[1], 71)), low, marks.sand, 0.12 + 0.5 * chance(line[0], line[1], 77) ** 2)))
    // The paths that wheels keep to over bare ground.
    for (const { m, w, s, p } of from.tracks ?? []) lie(p, (_, __, film) => film.band(open(p), w / 100, levels.over + 0.012, marks[m], s, m === 'dust' ? Math.min(9, w / 40) : 1))
    for (const { w, p } of from.walks ?? [])
      lie(p, (_, __, film) => {
        const line = distinct(open(p))
        if (line.length > 1) for (const side of [-1, 1]) film.verge(line.map((_, i) => aside(line, i, (side * w) / 20)), side * 0.2, low, marks.edge, 0.55)
      })
    // A parked car drips oil under its engine, and the wheels that turn in and out of the bays blacken the lane before them.
    for (const { p } of from.bays ?? [])
      for (let i = 0; i + 5 < p.length; i += 6) {
        const [x, z, bearing, wide, long] = [p[i] / 10, p[i + 1] / 10, (p[i + 2] * Math.PI) / 180, p[i + 3] / 10, p[i + 4] / 10]
        const [c, s] = [Math.sin(bearing), -Math.cos(bearing)]
        const own = (n: number) => chance(p[i], p[i + 1], n)
        lie([p[i], p[i + 1]], (_, __, film) => {
          const on = long / 2 - 1.5 + 0.7 * own(72)
          film.spot([x + c * on, z + s * on], 0.55 + 0.35 * own(73), 0.3 + 0.2 * own(74), bearing + own(75), levels.over + 0.012, marks.oil, 0.25 + 0.6 * own(76))
          const tail = (off: number, away: number): XY => [x - c * (long / 2 + away) - s * off, z - s * (long / 2 + away) + c * off]
          for (const away of [1.6, 4.1]) film.band([tail(-wide * 0.6, away), tail(wide * 0.6, away)], 1.5, levels.over + 0.012, marks.tire, 0.4, wide * 0.1)
        })
      }
  }
  /** The leaves under the live oaks. */
  function underOaks() {
    const [low, high] = [lawn + 0.012, levels.road + 0.022]
    // Under a live oak the grass is thin and lies full of leaves the year round, and some of them on whatever is paved.
    const oak = grown?.kinds.indexOf('oak') ?? -1
    for (const row of grown?.trees ?? []) {
      if (row[5] !== oak || row[3] < 22) continue
      const [x, z, , r] = row as readonly number[]
      const own = (n: number) => chance(x, z, n)
      lie([x, z], (_, __, film) => {
        film.spot([x / 10, z / 10], (r / 10) * (0.95 + 0.2 * own(81)), (r / 10) * (0.8 + 0.2 * own(82)), own(83) * 3, low + 0.002, marks.litter, 0.45 + 0.3 * own(84), 0.45, 12)
        film.spot([x / 10, z / 10], (r / 10) * 1.1, (r / 10) * 0.95, own(83) * 3, high, marks.leaves, 0.16 + 0.12 * own(85), 0.4, 9)
      })
    }
  }
  /** The squares that show in a view, the nearest to its middle first. */
  function within(frame: Frame | undefined, centre: T.Vector3 | undefined, spare: number) {
    if (!tiles) return []
    if (!frame || !centre) return tiles.keys
    const off = (key: string) => key.split('_').map((n, i) => (Number(n) + 0.5) * square - (i ? centre.z : centre.x)) as XY
    const away = new Map(tiles.keys.map((key) => [key, off(key)] as const).filter(([, [x, z]]) => framed(frame, x, z, spare)).map(([key, [x, z]]) => [key, Math.hypot(x, z)] as const))
    return [...away.keys()].sort((a, b) => away.get(a)! - away.get(b)!)
  }
  /** Those and the three squares round each, so that a pan finds the next ones already fetched. */
  function wanted(frame?: Frame, centre?: T.Vector3) {
    if (!tiles) return []
    const own = within(frame, centre, square + 60)
    const keys = new Set(own)
    for (const reach of [1, 2, 3])
      for (const key of own) {
        const [i, j] = key.split('_').map(Number)
        for (let di = -reach; di <= reach; di++) for (let dj = -reach; dj <= reach; dj++) keys.add(i + di + '_' + (j + dj))
      }
    return [...keys].filter((key) => squares.has(key))
  }
  function pull(keys: string[]) {
    if (!tiles) return
    for (const key of keys) {
      if (held.has(key) || fetching.has(key) || arrived.has(key)) continue
      fetching.add(key)
      tiles.load(key).then(
        (tile) => {
          fetching.delete(key)
          if (held.has(key)) return
          take(key, tile)
          tiles.ready?.()
        },
        // One that did not come is asked for again, but not in the next frame: after two seconds, then eight, then every half minute.
        () => {
          const times = failed.get(key) ?? 0
          failed.set(key, times + 1)
          setTimeout(() => {
            fetching.delete(key)
            tiles.ready?.()
          }, [2000, 8000][times] ?? 30000)
        },
      )
    }
  }

  let distant: T.Mesh | undefined
  /** The lawns that have a tone of their own. */
  let grass: T.Group | undefined
  /** The cars, made when a view first comes near enough to show one. */
  let cars: ReturnType<typeof parkedCars> | undefined
  const standingCars = (): Standing[] => {
    const at = (list: number[], i: number, floor: number): Standing => ({ x: list[i] / 10, z: list[i + 1] / 10, floor, bearing: list[i + 2], body: list[i + 3], paint: list[i + 4] })
    const own = data.cars ?? []
    return [...Array.from({ length: Math.floor(own.length / 5) }, (_, i) => at(own, i * 5, standsAt(own[i * 5] / 10, own[i * 5 + 1] / 10) ?? levels.walk)), ...(data.decks ?? []).flatMap(({ cars: up = [] }) => Array.from({ length: Math.floor(up.length / 6) }, (_, i) => at(up, i * 6, lawn + up[i * 6 + 5] / 10 + 0.05)))]
  }
  /** For the view of the whole island, one sheet of what is broad enough to be seen from there, its curves as fine as its pixels. */
  function spread() {
    const far = new Sheet()
    for (const { c, s, r, h } of data.roads) far.flat(eased(open(r), coarse, true), (h ?? []).map((hole) => eased(open(hole), coarse, true)), levels.road, laid(s, c))
    for (const { w, c, s, p } of data.walks as Walk[]) far.ribbon(eased(open(p), coarse), w / 10, levels.sidewalk, laid(s ?? 'concrete', c ?? sidewalk))
    for (const { u, s, c, r, h, y } of data.paving) if (Math.abs(area(open(r))) > small) far.flat(eased(open(r), coarse, true), (h ?? []).map((hole) => eased(open(hole), coarse, true)), y ?? levels[u] ?? 0.58, laid(s, c))
    for (const { lay, broad } of shops) if (broad) lay(far, new Film())
    for (const { k, c, r } of data.beds ?? []) if (Math.abs(area(open(r))) > small) far.flat(eased(open(r), coarse, true), [], 0.54, bedTone(k, c))
    for (const p of data.pools) if (p.r.length >= 6) far.flat(eased(open(p.r), coarse, true), [], 0.645, poolTone(p.c))
    const m = new T.Mesh(far.geometry(), plain)
    m.name = 'ground from afar'
    m.receiveShadow = true
    m.renderOrder = 0.25
    m.raycast = () => {}
    group.add(m)
    return m
  }

  const matt = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  const wet = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { kept: true })
  const slabs = slabPicture()
  const level = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map: slabs }), { flat: true })
  // From as far off as the whole island a covering is finer than a pixel, and only its tone is left.
  const plain = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, polygonOffsetFactor: 0.5, polygonOffsetUnits: 4 })
  const seen = woven()
  const worn = filmed()
  const films: T.Group[] = []
  const flats: { whole: T.Mesh; near: T.Group }[] = [],
    uprights: T.Group[] = [],
    casting: T.Group[] = []
  let near = false,
    waiting = false,
    // Whether some of the squares in the view have not arrived.
    short = false
  /** How long one step of a square's things goes on before the frame is asked whether it has time for another, in milliseconds. */
  const slice = 1.5
  /** Runs the things from the front of a list for a slice of time, and takes them off it. */
  const some = <A extends unknown[]>(things: ((...args: A) => void)[], ...args: A) => {
    const until = performance.now() + slice
    let n = 0
    while (n < things.length) {
      things[n++](...args)
      if (performance.now() >= until) break
    }
    things.splice(0, n)
  }
  /** Goes on with a square's steps for as long as `building` has room. True once none is left. */
  const through = (steps: (() => void)[], building: Budget) => {
    while (steps.length) {
      if (!building.take(steps[0])) return false
      steps.shift()
    }
    return true
  }
  /**
   * Makes what lies on a square: whole for the view of the island, and in patches for a close one, where only those in
   * sight are drawn. A square is a quarter of a second of work on a full block, so it is made in steps, each of which
   * `building` allows or leaves for the next frame (budget.ts): its things a slice at a time, then each of its sheets,
   * and each sheet's patches. True once it is made. With no limit to keep to it is made in one go, as it was. What a
   * neighbor's file adds to it later is laid by itself.
   */
  function lay(of: Plot, building: Budget) {
    if (!of.laying) {
      const [flat, water, film] = [new Sheet(true), new Sheet(), new Film()]
      const steps: (() => void)[] = (of.laying = [])
      // Its things first, for as many steps as they take: this one stays at the front until none is left.
      const things = () => {
        some(of.lying, flat, water, film)
        if (of.lying.length) steps.unshift(things)
      }
      steps.push(things, () => {
        if (film.empty) return
        const m = new T.Mesh(film.geometry(), worn)
        // After the ground, the land and the bay, and before what is seen through.
        m.renderOrder = 1.5
        const pieces = patched(m)
        pieces.visible = false
        group.add(pieces)
        films.push(pieces)
      })
      for (const [sheet, material] of [[flat, level], [water, wet]] as const) {
        let m: T.Mesh | undefined, pieces: T.Group | undefined
        steps.push(
          () => {
            if (sheet.empty) return
            m = new T.Mesh(sheet.geometry(), material)
            m.receiveShadow = true
            // Drawn after what stands on it and before the land under it: what a crown or a roof hides of it is then not shaded.
            m.renderOrder = 0.25
          },
          () => {
            if (m) pieces = patched(m)
          },
          () => {
            if (!m || !pieces) return
            group.add(thinned(m), pieces)
            flats.push({ whole: m, near: pieces })
          },
        )
      }
    }
    if (!through(of.laying, building)) return false
    of.laying = undefined
    of.laid = true
    return true
  }
  /** Makes what stands on a square, in steps as `lay` does. True once it is made. */
  function raise(of: Plot, building: Budget) {
    if (!of.raising) {
      const [frame, panels] = [new Sheet(), new Panels()]
      const steps: (() => void)[] = (of.raising = [])
      const things = () => {
        some(of.standing, { frame, panels })
        if (of.standing.length) steps.unshift(things)
      }
      steps.push(things, () => {
        const g = standing({ frame, panels }, matt, seen, casting)
        g.visible = near
        group.add(g)
        uprights.push(g)
      })
    }
    if (!through(of.raising, building)) return false
    of.raising = undefined
    return true
  }
  // No square is made yet, but what each will be drawn with is known, so that its shaders are ready when a view comes close.
  const primer = new T.Mesh(new T.BufferGeometry(), [level, wet, matt, seen, worn])
  primer.visible = false
  primer.raycast = () => {}
  group.add(primer)
  /**
   * Makes the squares a view wants and has not had, the nearest first, for as long as the frame's allowance for building
   * has room (budget.ts): what lies on a square is one piece, and what stands on it another. Says whether it made any,
   * and leaves in `waiting` whether some are still to be made.
   */
  /** Gives the streets and what else is not cut into tiles to their squares, once: a tenth of a second and more, which `ahead` spends before a view needs it. */
  function share() {
    if (roadsLaid) return
    parcelShared()
    roadsLaid = true
    if (!tiles) parcel(data)
    for (const [key, tile] of arrived) take(key, tile)
    arrived.clear()
  }
  function make(close: boolean, building: Budget, frame?: Frame, centre?: T.Vector3) {
    share()
    // A square waits for its own file, and for no other: its streets are laid together with the walks and the drives beside them.
    // Until then the sheet drawn from afar shows what is there (detail, below).
    pull(wanted(frame, centre))
    short = within(frame, centre, square * 0.75).some((key) => !held.has(key))
    const wants = (key: string, p: Plot) =>
      (p.lying.length > 0 || !!p.laying || (close && (p.standing.length > 0 || !!p.raising))) && (!squares.has(key.replace(':', '_')) || held.has(key.replace(':', '_')))
    const next: { p: Plot; away: number }[] = []
    for (const [key, p] of plots) {
      const away = !wants(key, p) ? undefined : frame && centre ? p.near(frame, centre) : 0
      if (away !== undefined) next.push({ p, away })
    }
    next.sort((a, b) => a.away - b.away)
    let made = 0,
      whole = 0
    for (const { p } of next) {
      if (p.lying.length || p.laying) {
        if (!lay(p, building)) break
        made++
      }
      if (close && (p.standing.length || p.raising)) {
        if (!raise(p, building)) break
        made++
      }
      whole++
    }
    waiting = whole < next.length
    return made > 0
  }
  return {
    group,
    /** What stands up, in patches, whose shadows the scene may limit to its view (patches.ts). */
    casting,
    /** The outlines of all of it, in scene metres: nothing is planted on them by rule, nor in the places whose beds were traced. */
    covered: [...(data.traced ?? []).map(open), ...((data as Grounds & { hold?: Flat[] }).hold ?? data.paving.filter((p) => p.s !== 'turf').map((p) => p.r)).map(open), ...data.pools.map((p) => inward(open(p.r), -0.4))],
    /**
     * Fences, walls and cages are thinner than a pixel over a wide view, and are drawn only in a close one. Of what lies
     * flat, only what is wide enough to show at `sharp` pixels to the metre is drawn. The squares that `frame` shows round
     * `centre` are made if they were not yet, as many as the frame's allowance for building has room for (`building`,
     * budget.ts): while `waiting` says some are left, ask again. Without a frame all of them are made at once. True
     * when what throws a shadow changed.
     */
    /** Starts fetching the squares a view will want, without waiting to draw them. */
    prefetch(frame?: Frame, centre?: T.Vector3) {
      if (tiles) pull(wanted(frame, centre))
    },
    /**
     * Makes, a part at a call, what the first close view would otherwise make in one frame: the streets given to their
     * squares, the sheet of lawns and the standing cars. For the map's idle moments. True while more is left.
     */
    ahead() {
      if (!roadsLaid) share()
      else if (!grass && data.lawns && data.lots?.length) {
        group.add((grass = lawnSheet(data.lawns, data.lots, data.worn)))
        // `detail` shows it in the first view near enough for it.
        grass.visible = false
      } else if (!cars && (data.cars?.length || data.decks?.length)) {
        group.add((cars = parkedCars(standingCars())).group)
        cars.detail(0, undefined, undefined)
      } else return false
      return true
    },
    detail(close: boolean, sharp = Infinity, frame?: Frame, centre?: T.Vector3, building: Budget = unbounded) {
      const far = !close && sharp < afar
      if (!grass && !far && data.lawns && data.lots?.length) group.add((grass = lawnSheet(data.lawns, data.lots, data.worn)))
      if (grass) grass.visible = !far
      // A car is some five meters long: it is there in the view of a whole neighborhood, long before a fence is.
      if (!cars && sharp >= carsFrom && (data.cars?.length || data.decks?.length)) group.add((cars = parkedCars(standingCars())).group)
      const moved = cars?.detail(sharp, frame, centre) ?? false
      if (far) distant ??= spread()
      const more = far ? (waiting = false) : make(close, frame ? building : unbounded, frame, centre)
      // Until all the squares in a nearer view have arrived and are laid, the sheet drawn from afar stays up, a hair behind those that are.
      const holding = !far && (short || waiting)
      if (holding) distant ??= spread()
      if (distant) distant.visible = far || holding
      plain.polygonOffset = holding
      for (const f of flats) {
        ;(close ? f.near : f.whole).userData.thin(sharp)
        f.whole.visible = !close && !far
        f.near.visible = close
      }
      const filmy = close && graining()
      // A mark is strong at one edge and gone at the other: it tells from five times the width that a painted line does.
      for (const f of films) if ((f.visible = filmy)) f.userData.thin(sharp / 5)
      if (close === near) return moved || (close && more)
      near = close
      for (const g of uprights) g.visible = close
      return true
    },
    /** Whether any of the shops' street is laid, so that its model's own ground can go. */
    get street() {
      return shops.some(({ at }) => plots.get(seat(at[0].map((v) => v * 10)))?.laid)
    },
    /** Whether the view last asked for takes in squares that are still to be made. */
    get waiting() {
      return waiting
    },
    dispose() {
      group.traverse((o) => o instanceof T.Mesh && o.geometry.dispose())
      matt.dispose()
      wet.dispose()
      level.dispose()
      slabs.dispose()
      plain.dispose()
      seen.dispose()
      worn.dispose()
      grass?.traverse((o) => o instanceof T.Mesh && (o.material as T.Material).dispose())
      cars?.dispose()
    },
  }
}

/** The greens of the shrubs people here plant along a house, by the number each has in scripts/bedded.mjs: a plain hedge plant, a dark glossy one, a bright yellow green, a gray green, a coppery one, a deep one, and a loose olive grass. */
const leaves = ['#68773f', '#5a6b3c', '#7f8d4a', '#7a8259', '#777347', '#536440', '#9a9562']
/** The leaves of the form a shrub is drawn with thin out toward its rim: so much larger it covers the ground its reach says. */
const leafy = 1.32
/** The shrubs of the beds along the houses, for the greenery to plant (flora.ts). */
export function bedding({ shrubs }: NonNullable<Grounds['planting']>): Plant[] {
  const out: Plant[] = []
  for (let i = 0; i + 4 < shrubs.length; i += 5) {
    const [x, z, tall, size] = shrubs.slice(i, i + 4).map((v) => v / 10)
    out.push({ kind: 'shrub', x, z, size: size * leafy, tall, green: leaves[shrubs[i + 4]] ?? leaves[0], turn: chance(shrubs[i], shrubs[i + 1], 4) * Math.PI * 2, tone: chance(shrubs[i], shrubs[i + 1], 5) })
  }
  return out
}
/**
 * The hedges of the survey, cut into lengths for the greenery to plant (flora.ts). Nothing stands where `wet` says
 * there is water: palms that lean out over the seawall read as a hedge beyond it, and where a third of a hedge
 * would stand in the bay the aerial shows none on the lawn behind either.
 */
export function hedgerows(list: Barrier[], longest = 4, wet: (x: number, z: number) => boolean = () => false): Plant[] {
  const all: Plant[] = []
  for (const b of list) {
    if (b.k !== 'hedge') continue
    const out: Plant[] = []
    const line = open(b.p)
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, c] = [line[i], line[i + 1]]
      const long = Math.hypot(c[0] - a[0], c[1] - a[1])
      if (long < 0.3) continue
      const n = Math.max(1, Math.ceil(long / longest))
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n
        const [x, z] = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]
        out.push({ kind: 'hedge', x, z, size: long / n + 0.12, tall: b.t / 10, wide: (b.w ?? 9) / 10, ...(b.g ? { green: b.g } : {}), turn: -Math.atan2(c[1] - a[1], c[0] - a[0]), tone: chance(Math.round(x * 10), Math.round(z * 10), 3) })
      }
    }
    const dry = out.filter((p) => !wet(p.x, p.z))
    if (dry.length > out.length * 0.67) all.push(...dry)
  }
  return all
}

/**
 * The colour of the grass over the whole island as one small picture, a texel to a cell of the
 * survey, for the land to be drawn with: no lawn is quite its neighbour's green. Cells where no
 * grass was read take the tone of those round them.
 */
export function lawnTones(lawns: NonNullable<Grounds['lawns']>, base: string) {
  const { across, down, tones, dry } = lawns
  const n = across * down
  const values = new Float32Array(n * 3),
    known = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    if (tones[i * 3] === '.') continue
    const r = (tones.charCodeAt(i * 3) - 48) * 4,
      g = (tones.charCodeAt(i * 3 + 1) - 48) * 4
    // Browner than any lawn on the island is not grass: it is sand, or the shallows over it at the edge of the bay.
    if (r > g * 1.07) continue
    known[i] = 1
    values[i * 3] = r
    values[i * 3 + 1] = g
    values[i * 3 + 2] = (tones.charCodeAt(i * 3 + 2) - 48) * 4
  }
  const usualTone = [0, 1, 2].map((k) => part(base, k))
  // Spread the read tones into the cells beside them, a ring at a time.
  const beside = [-1, 1, -across, across]
  for (let round = 0; round < 6; round++) {
    const next: number[] = []
    for (let i = 0; i < n; i++) {
      if (known[i]) continue
      let [count, r, g, b] = [0, 0, 0, 0]
      for (const by of beside) {
        const j = i + by
        if (j < 0 || j >= n || !known[j]) continue
        count++
        r += values[j * 3]
        g += values[j * 3 + 1]
        b += values[j * 3 + 2]
      }
      if (count) next.push(i, r / count, g / count, b / count)
    }
    for (let k = 0; k < next.length; k += 4) {
      known[next[k]] = 1
      for (let c = 0; c < 3; c++) values[next[k] * 3 + c] = next[k + 1 + c]
    }
  }
  const usual = [0, 1, 2].map((k) => {
    let sum = 0,
      count = 0
    for (let i = 0; i < n; i++) if (known[i]) (sum += values[i * 3 + k]), count++
    return count ? sum / count : 1
  })
  const data = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    // The last channel is how much of the grass there has gone to straw or bare soil.
    data[i * 4 + 3] = Math.round(255 * (dry?.length === n && dry[i] !== '.' ? (dry.charCodeAt(i) - 48) / 63 : usualDry))
    if (!known[i]) {
      for (let k = 0; k < 3; k++) data[i * 4 + k] = clamp(Math.round(usualTone[k]), 0, 255)
      continue
    }
    grassy([values[i * 3], values[i * 3 + 1], values[i * 3 + 2]], usual, usualTone).forEach((v, k) => (data[i * 4 + k] = v))
  }
  const map = new T.DataTexture(data, across, down, T.RGBAFormat, T.UnsignedByteType)
  map.magFilter = map.minFilter = T.LinearFilter
  map.colorSpace = T.SRGBColorSpace
  map.needsUpdate = true
  map.userData = { usual }
  return map
}
/** How much of an ordinary lawn here is straw in the winter, where nobody could see it for the trees. */
const usualDry = 0.2
/**
 * The photograph was taken in January, when the grass is dun. What it tells is how each lawn differs from the next: a lawn is
 * drawn in the map's own green (`tone`), moved toward dry, dark or lush as it was from the usual one.
 */
function grassy(read: number[], usual: number[], tone: number[]) {
  const mean = (read[0] / usual[0] + read[1] / usual[1] + read[2] / usual[2]) / 3
  const light = Math.pow(mean, 0.55)
  return tone.map((v, k) => clamp(Math.round(v * clamp(light * Math.pow(read[k] / usual[k] / mean, 0.9), 0.62, 1.3)), 0, 255))
}

/** The green the lawns are drawn in, in sRGB. */
const green = '#929b68'
/**
 * The grass, close to: where it is lush and where it has gone to straw, how much of each as the photograph has it (`dry`), and the
 * bare sandy soil in the middle of the driest places. Then tufts and blades. All of it is read from the one picture of grain at
 * three sizes, and each is let go of as it grows finer than a pixel, so that nothing shimmers.
 */
const turf = /* glsl */ `
uniform sampler2D atlasGrain;
vec3 turf(vec2 at, float dry, float patchy) {
  vec4 wide = texture2D(atlasGrain, at / 67.0), near = texture2D(atlasGrain, at.yx / 19.0 + 0.37), fine = texture2D(atlasGrain, at / 5.7);
  float field = (wide.g - 0.5) * 0.7 + (near.g - 0.5) * 0.55 + (near.a - 0.5) * 0.45;
  // The share of the ground under the line is the share that is dry: the field's ups and downs are about 0.17 wide.
  float edge = (0.5 - dry) * 0.62;
  float straw = smoothstep(edge - 0.07, edge + 0.1, field);
  float bare = smoothstep(edge + 0.16, edge + 0.3, field + (fine.a - 0.5) * 0.12) * smoothstep(0.35, 0.75, dry);
  vec3 tone = mix(vec3(0.95 - 0.05 * dry, 1.0, 0.97), vec3(1.13, 1.045, 0.93), straw);
  // The open field is one mowing: straw and green lie through one another there, a stem beside a stem, and only here and there in patches.
  tone = mix(vec3(1.0 + 0.03 * dry, 0.985, 0.94), tone, patchy);
  tone = mix(tone, vec3(1.5, 1.32, 1.42), bare * 0.8 * patchy);
  tone *= 1.0 - 0.13 * smoothstep(0.02, 0.32, -field) * (1.0 - dry);
  return tone * (1.0 + (near.a - 0.5) * 0.12 + (fine.g - 0.5) * 0.16 + (fine.r - 0.5) * 0.42);
}
`
/** The tones of the lawns, made once for the land and for the lawns on it. */
const read = new WeakMap<object, T.DataTexture>()
const tonesOf = (lawns: NonNullable<Grounds['lawns']>) => read.get(lawns) ?? (read.set(lawns, lawnTones(lawns, green)), read.get(lawns)!)
/**
 * Has a lit material drawn as grass: over the whole of the island's land, in the tone the survey has there, or on a sheet whose
 * corners have a lawn's own tone (`lawn`), or that of ground worn bare (`worn`). `land` is the land as it was measured, which no
 * earlier year draws. Bare ground is a hundredth of the island and looks twice more at the grain, so it is a program of its own, and
 * the lawns do not pay for it.
 */
function turfed(material: T.MeshLambertMaterial, lawns: NonNullable<Grounds['lawns']>, own?: 'lawn' | 'worn' | 'land') {
  const tones = { value: tonesOf(lawns) }
  const frame = { value: new T.Vector4(lawns.west, lawns.north, 1 / (lawns.size * lawns.across), 1 / (lawns.size * lawns.down)) }
  const lot = own === 'lawn' || own === 'worn'
  material.onBeforeCompile = (shader) => {
    shadowed(shader, !!own)
    Object.assign(shader.uniforms, { lawnTones: tones, lawnFrame: frame, lawnToday: shared.atlasToday, atlasGrain: { value: grainTexture() } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLawn;' + (lot ? '\nattribute float share;\nvarying float vShare;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLawn = position;' + (lot ? '\nvShare = share / 80.0;' : ''))
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLawn;\nuniform sampler2D lawnTones;\nuniform vec4 lawnFrame;\nuniform float lawnToday;\n' + (lot ? 'varying float vShare;\n' : '') + turf)
      .replace(
        '#include <color_fragment>',
        lot
          ? // Its own share of a lawn grows from its line inward, and bare ground gives out in tongues and tufts. The three figures are the
            // middle of the mottle that lies over the land (geometry.ts): without it a lawn of its own was a seventh paler than the land round it.
            `vec4 lawnTone = texture2D(lawnTones, (vLawn.xz - lawnFrame.xy) * lawnFrame.zw);
` +
            (own === 'worn'
              ? `// Each grain is two, turned against one another, or on a wide patch its repeat is seen as a grid.
mat2 lawnTurn = mat2(0.766, 0.643, -0.643, 0.766);
vec4 lawnNear = 0.5 + 0.7 * (texture2D(atlasGrain, vLawn.zx / 13.0 + 0.21) + texture2D(atlasGrain, lawnTurn * vLawn.xz / 21.7) - 1.0);
vec4 lawnFine = 0.5 + 0.7 * (texture2D(atlasGrain, vLawn.xz / 3.1) + texture2D(atlasGrain, lawnTurn * vLawn.zx / 4.7) - 1.0);
float lawnOwn = smoothstep(0.2, 0.75, vShare + (lawnNear.g - 0.5) * 1.1 + (lawnFine.a - 0.5) * 0.8);
vec3 lawnGrass = vec3(0.83, 0.838, 0.806) * lawnTone.rgb * turf(vLawn.xz, lawnTone.a, mix(0.45, 1.0, lawnOwn));
diffuseColor.rgb *= mix(lawnGrass, vColor.rgb * (1.0 + (lawnNear.a - 0.5) * 0.22 + (lawnFine.g - 0.5) * 0.16 + (lawnFine.r - 0.5) * 0.14), lawnOwn);`
              : `float lawnOwn = smoothstep(0.0, 1.0, vShare);
diffuseColor.rgb *= vec3(0.83, 0.838, 0.806) * mix(lawnTone.rgb, vColor.rgb, lawnOwn) * turf(vLawn.xz, lawnTone.a, mix(0.45, 1.0, lawnOwn));`)
          : `float lawnGrass = step(abs(vLawn.y - 0.5), 0.004) * lawnToday;
vec4 lawnTone = texture2D(lawnTones, (vLawn.xz - lawnFrame.xy) * lawnFrame.zw);
diffuseColor.rgb *= mix(vColor.rgb, lawnTone.rgb * turf(vLawn.xz, lawnTone.a, 0.45), lawnGrass);`,
      )
  }
  material.customProgramCacheKey = () => 'atlas-' + (own ?? 'lawns')
  material.needsUpdate = true
}

/**
 * Lays the surveyed greens over the land: the grass takes the tone of its own part of the island,
 * and close to it has the grain of turf. The seawall and its cap are left as they are. Earlier
 * years draw their own land, and the Village, which keeps today's ground under its earlier streets, the plain green it had.
 */
export function lawned(terrain: T.Mesh, lawns: NonNullable<Grounds['lawns']>, now = false) {
  turfed(terrain.material as T.MeshLambertMaterial, lawns, now ? 'land' : undefined)
  // Let go of with the land it is laid on.
  terrain.geometry.addEventListener('dispose', () => (read.get(lawns)?.dispose(), read.delete(lawns)))
}
/**
 * The lawns whose own grass was seen in the sun, each in its own tone, and the ground worn bare between them: two sheets, a hair
 * over the land. Where one owner's mowing and watering stops the next one's begins, but no line is drawn there, and no
 * lot's line runs through a lawn that is one: over the last meter or two each shades into the tone the land itself has there.
 */
export function lawnSheet(lawns: NonNullable<Grounds['lawns']>, lots: NonNullable<Grounds['lots']>, worn: NonNullable<Grounds['worn']> = []) {
  const { usual } = tonesOf(lawns).userData as { usual: number[] }
  const tone = [0, 1, 2].map((k) => part(green, k))
  type Corners = { places: number[]; colors: number[]; shares: number[] }
  const paint = new T.Color()
  /** An outline that is the land's own at its edge and all its own color from `wide` meters in. */
  const lay = ({ places, colors, shares }: Corners, ring: XY[], wide: number, y: number, hex: string, most = 1) => {
    const own = Math.abs(area(ring))
    paint.set(hex)
    type Laid = { at: XY; share: number }[]
    const cut = (outline: XY[], holes: XY[][], share: (n: number) => number): Laid => {
      const all = [outline, ...holes].flat()
      return stout(outline, holes).flatMap(([i, j, k]) => {
        const up = (all[j][0] - all[i][0]) * (all[k][1] - all[i][1]) - (all[k][0] - all[i][0]) * (all[j][1] - all[i][1]) < 0
        return (up ? [i, j, k] : [i, k, j]).map((n) => ({ at: all[n], share: share(n) }))
      })
    }
    const shaded = (wide: number) => {
      const within = inward(ring, wide)
      if (Math.abs(area(within)) <= own * 0.15 || Math.abs(area(within)) >= own || Math.sign(area(within)) !== Math.sign(area(ring))) return
      const both = [...cut(ring, [within], (n) => (n < ring.length ? 0 : 1)), ...cut(within, [], () => 1)]
      // Where the line moved inward crosses itself or the outline, the faces do not add up to the lawn: spikes over the next one, or a hole.
      return Math.abs(covers(both.map(({ at }) => at)) - own) < own * 0.02 ? both : undefined
    }
    // One too narrow for that is half its own.
    for (const { at, share } of shaded(wide) ?? shaded(wide / 2) ?? shaded(wide / 4) ?? cut(ring, [], () => 0.5)) places.push(at[0], y, at[1]), colors.push(paint.r, paint.g, paint.b), shares.push(share * most)
  }
  const [mown, bare]: Corners[] = [0, 1].map(() => ({ places: [], colors: [], shares: [] }))
  for (const { c, r } of lots) {
    const ring = open(r)
    lay(mown, ring, Math.min(1.8, Math.sqrt(Math.abs(area(ring))) * 0.09), lawn + 0.004, '#' + grassy([0, 1, 2].map((k) => part(c, k)), usual, tone).map((v) => v.toString(16).padStart(2, '0')).join(''))
  }
  for (const { c, r, b = 100 } of worn) {
    const ring = open(r)
    lay(bare, ring, Math.min(5, Math.sqrt(Math.abs(area(ring))) * 0.2), lawn + 0.008, laid('sand', c), b / 100)
  }
  const sheets = new T.Group()
  sheets.name = 'Lawns'
  for (const [own, { places, colors, shares }] of [['worn', bare], ['lawn', mown]] as const) {
    if (!places.length) continue
    const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    turfed(material, lawns, own)
    // Under all that lies on it, and over the land (shore.ts), at every tilt.
    laidUnder(material, behind[own])
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(places, 3))
    g.setAttribute('normal', new T.BufferAttribute(new Int8Array(places.map((_, i) => (i % 3 === 1 ? 127 : 0))), 3, true))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setAttribute('share', new T.BufferAttribute(new Uint8Array(shares.map((v) => Math.round(v * 80))), 1))
    const m = new T.Mesh(g, material)
    m.receiveShadow = true
    // After all that lies on them, and before the land.
    m.renderOrder = own === 'worn' ? 0.39 : 0.4
    m.raycast = () => {}
    // In squares a few streets wide: a close view shows two or three of them, and the whole island is still a handful of things to draw.
    sheets.add(patched(m, undefined, 900))
  }
  return sheets
}
