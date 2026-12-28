// The shore of today's island: its land on the line the lidar of 2025 shows, and what meets the water along it. A concrete
// seawall with its cap along most lots, broken rock at the airport, on Channel Drive and round the south end, mangroves,
// beaches, and here and there a bare bank or a ramp.
//
// Where the water begins, what stands there, how far inland the level ground starts, how high the rock is heaped and what
// color a wall's cap has were read from the lidar and the aerial (data/scene/shore-2026.json, scripts/scene/shore.py). What
// neither shows is the ordinary make of such a thing: the joints of a wall, the shape and the lie of each rock, the wrack.
//
// It is drawn twice. Over the whole island each kind of shore is a band of its own tone, in one mesh. In a close view the
// shore is made in squares, each when a view first reaches it: the wall panel by panel, the rock stone by stone.
//
// Earlier years, and the Village in them, keep the old outline (geometry.ts).
import * as T from 'three'
import type { Grounds } from '../content/grounds'
import packed from '../content/shore.generated.json'
import { chance, shades, type Frame, type Plant } from './flora'
import { origin } from './geo'
import { earth } from './geometry'
import { packed as pixels } from './patches'
import { Corners, wider, type P } from './sheet'
import { stuffs, type Finish } from './street/parts'
import { behind, laidUnder, shadowed, surfaced } from './surface'
import { stout } from './triangles'
import { waterLevel, type XY } from './water'
import { finish, type Step, type Steps } from './workshop'

export const kinds = ['seawall', 'riprap', 'mangrove', 'beach', 'bank', 'ramp'] as const
export type Kind = (typeof kinds)[number]
type Rock = 'brown' | 'gray' | 'pale' | 'rubble' | 'cobble'
/**
 * What shows through the water off a stretch, read off the aerial at places along it: where each is and the way out to sea from it,
 * and at each distance of `reaches` how much of a sandy bottom shows, how much of it weed and stones hide, and how light it is, each
 * from 0 to 1. A row is as long as the open water goes. `spots` are where the readings lie, when that is not straight out.
 */
export type Bottom = { tone: string; parts: { at: XY; out: XY; sand: number[]; weed: number[]; light: number[]; tone?: string; spots?: XY[]; ends?: number }[][] }
export const reaches = [0.7, 2, 3.5, 5.5, 8, 11, 15, 20, 27, 36]
export type Stretch = {
  kind: Kind
  /** The first of its places on the ring, and how many it has: the last is the first of the next stretch. */
  at: number
  count: number
  /** How high the top of the bank stands over the water, in meters. */
  high: number
  /** For all but a seawall: where the level ground begins, inland of each place. */
  top?: XY[]
  /** A beach: how far inland of each place its sand goes. */
  sand?: number[]
  /** Rock: how much higher than the ground behind it it is heaped. */
  berm?: number[]
  rock?: Rock
  /** What shows through the water before it, where anything does. */
  bottom?: Bottom
  /** A strip of concrete along the top, in meters. */
  strip?: number
  /** That strip is the cap of a low wall: how much of the height of the bank the rock lies against. */
  foot?: number
  /** A seawall's cap as the aerial shows it: from how far along the stretch, how wide, and its color. */
  caps?: [at: number, wide: number, tone: string][]
}
/** One shore, clockwise as the map is seen: the island's or its western islet's. */
export type Ring = { line: XY[]; stretches: Stretch[] }

type Packed = {
  rings: { p: number[]; s: { k: number; a: number; n: number; h: number; q?: number[]; d?: number[]; b?: number[]; r?: number; t?: number; f?: number; w?: { c: string; r: { p: number[]; s: string; w: string; l: string }[] }; c?: [number, number, string][] }[] }[]
  washed: { p: number[]; c: string }[]
  mown: number[][]
  ledges: { p: number[]; w: number }[]
  unpaved: number[]
  poured: { p: number[]; c: string; s: 'concrete' | 'asphalt' }[]
  rocks: { p: number[]; h: number; r: number }[]
  /** Beds of seagrass on the bottom, by their outlines. */
  meadows?: number[][]
  pipes: { p: number[]; w: number }[]
  fences: { p: number[]; h: number }[]
  pads: number[][]
  slabs: { p: number[]; j: [number, number] }[]
  oats: number[]
  thicket: number[]
}
const data = packed as unknown as Packed | null
const pairs = (flat: number[], by: number): XY[] => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2] / by, flat[i * 2 + 1] / by])
const summed = (flat: number[], per: number, kept = 0) => {
  const out = flat.slice()
  for (let i = per; i < out.length; i++) if (i % per < per - kept) out[i] += out[i - per]
  return out
}
const rockKinds: Rock[] = ['brown', 'gray', 'pale', 'rubble', 'cobble']
function bottomOf({ c, r }: { c: string; r: { p: number[]; s: string; w: string; l: string }[] }): Bottom {
  const far = reaches.length
  return {
    tone: '#' + c,
    parts: r.map(({ p, s, w, l }) => {
      const flat = summed(p, 4, 2)
      return Array.from({ length: flat.length / 4 }, (_, i) => {
        const read = (all: string) => [...all.slice(i * far, (i + 1) * far)].filter((v) => v !== '.').map((v) => Number(v) / 9)
        // In the inmost corner of two shores there is no way out at all.
        if (!read(s).length) return { at: [flat[i * 4] / 10, flat[i * 4 + 1] / 10] as XY, out: [flat[i * 4 + 2] / 100, flat[i * 4 + 3] / 100] as XY, sand: [0], weed: [0], light: [0.5] }
        return { at: [flat[i * 4] / 10, flat[i * 4 + 1] / 10] as XY, out: [flat[i * 4 + 2] / 100, flat[i * 4 + 3] / 100] as XY, sand: read(s), weed: read(w), light: read(l) }
      })
    }),
  }
}
export const rings: Ring[] = (data?.rings ?? []).map(({ p, s }) => {
  const line = pairs(summed(p, 2), 100)
  return {
    line,
    stretches: s.map((row) => ({
      kind: kinds[row.k],
      at: row.a,
      count: row.n,
      high: row.h / 10,
      ...(row.q ? { top: pairs(row.q, 10).map(([x, z], i): XY => [line[(row.a + i) % line.length][0] + x, line[(row.a + i) % line.length][1] + z]) } : {}),
      ...(row.d ? { sand: row.d.map((v) => v / 10) } : {}),
      ...(row.b ? { berm: row.b.map((v) => v / 10) } : {}),
      ...(row.r !== undefined ? { rock: rockKinds[row.r] } : {}),
      ...(row.t ? { strip: row.t / 10 } : {}),
      ...(row.f ? { foot: row.f / 100 } : {}),
      ...(row.w ? { bottom: bottomOf(row.w) } : {}),
      ...(row.c ? { caps: row.c.map(([at, wide, tone]): [number, number, string] => [at, wide / 10, '#' + tone]) } : {}),
    })),
  }
})
/** Over how many meters on either side the bottom off one kind of shore goes over into the next one's. */
const blent = 34
const near = (p?: { at: XY }, q?: { at: XY }) => !!p && !!q && Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1]) < 3
// Where one stretch's look into the water ends and the next one's begins, both get the same one, halfway between the two and as far
// out as either goes, or the edge of the one would show across the other.
for (const { stretches } of rings)
  stretches.forEach((s, i) => {
    const next = stretches[(i + 1) % stretches.length]
    const [a, b] = [s.bottom?.parts.at(-1)?.at(-1), next.bottom?.parts[0]?.[0]]
    if (!a || !b || a === b || !near(a, b)) return
    const between = (p: XY, q: XY): XY => {
      const long = Math.hypot(p[0] + q[0], p[1] + q[1]) || 1
      return [(p[0] + q[0]) / long, (p[1] + q[1]) / long]
    }
    const along = (p: XY, q: XY) => p[0] * q[0] + p[1] * q[1]
    // Where the line steps aside, as at the end of a bank of rock before a wall, the places at the step were read slantwise, across
    // what those on either side of it show. With the same way out on both sides of the step, those at it look that way too.
    const [before, after] = [s.bottom!.parts.at(-1)!, next.bottom!.parts[0]]
    const [p, q] = [before.at(-4), after[3]]
    const straight = p && q && along(p.out, q.out) > 0.9 ? between(p.out, q.out) : undefined
    if (straight) for (const v of [...before.slice(-3), ...after.slice(0, 3)]) if (along(v.out, straight) < 0.95) v.out = straight
    const out = between(a.out, b.out)
    const [m, n] = [a.sand.length, b.sand.length]
    const both = (p: number[], q: number[]) => Array.from({ length: Math.max(m, n) }, (_, k) => ((p[k] ?? q[k]) + (q[k] ?? p[k])) / 2)
    const tone = '#' + new T.Color(s.bottom!.tone).lerp(new T.Color(next.bottom!.tone), 0.5).getHexString()
    const one = { at: a.at, out, sand: both(a.sand, b.sand), weed: both(a.weed, b.weed), light: both(a.light, b.light), tone }
    Object.assign(a, one)
    Object.assign(b, one)
    // Each stretch was read in one tone of its own. In the photograph the bottom goes over from the one to the other little by little, and
    // it changed here between two places, in a straight line across the shallows.
    for (const [part, own] of [[[...before].reverse(), s.bottom!.tone], [after, next.bottom!.tone]] as const) {
      let on = 0
      // Not as far as the other end of a short stretch, which has the tone it shares with the one beyond.
      for (let k = 1; k < part.length - 1 && on < blent; k++) {
        on += Math.hypot(part[k].at[0] - part[k - 1].at[0], part[k].at[1] - part[k - 1].at[1])
        part[k].tone = '#' + new T.Color(tone).lerp(new T.Color(part[k].tone ?? own), T.MathUtils.smoothstep(on, 0, blent)).getHexString()
      }
    }
  })
// Round a hollow the ways out from places side by side would cross, so those between are cut short. Out past there they are filled in
// from the first ones on either side that go on.
for (const { stretches } of rings)
  for (const s of stretches)
    for (const part of s.bottom?.parts ?? []) {
      const ways = part.map((v) => ({ ...v, sand: [...v.sand], weed: [...v.weed], light: [...v.light], spots: v.sand.map((_, k): XY => [v.at[0] + v.out[0] * reaches[k], v.at[1] + v.out[1] * reaches[k]]) }))
      for (let k = 1; k < reaches.length; k++)
        for (let i = 1; i < ways.length; i++) {
          if (ways[i].sand.length !== k) continue
          let j = i
          while (j < ways.length && ways[j].sand.length === k) j++
          const [a, b] = [ways[i - 1], ways[j]]
          if (j - i <= 5 && a.sand.length > k && b?.sand.length > k && Math.hypot(a.spots[k][0] - b.spots[k][0], a.spots[k][1] - b.spots[k][1]) < 7 * (j - i + 1))
            for (let n = i; n < j; n++) {
              const t = (n - i + 1) / (j - i + 1)
              const mix = (p: number, q: number) => p + (q - p) * t
              ways[n].spots.push([mix(a.spots[k][0], b.spots[k][0]), mix(a.spots[k][1], b.spots[k][1])])
              for (const what of ['sand', 'weed', 'light'] as const) ways[n][what].push(mix(a[what][k], b[what][k]))
            }
          i = j
        }
      part.splice(0, part.length, ...ways)
    }
// Where one place was read eight distances out and the next one only three, for a boat or a dock lay there, the look into the water
// ended in teeth. How far out a place shows is held to a little more than its neighbors show, and it thins out toward that end.
{
  const lean = 0.9
  const evened = (part: Bottom['parts'][number]) => {
    for (const [from, step] of [[0, 1], [part.length - 1, -1]])
      for (let i = from + step; i >= 0 && i < part.length; i += step) part[i].ends = Math.min(part[i].ends!, part[i - step].ends! + lean)
  }
  const all = rings.flatMap(({ stretches }) => stretches.flatMap((s) => s.bottom?.parts ?? []))
  for (const part of all) for (const v of part) v.ends = v.sand.length
  // What two stretches share where they meet ends as far out on either side.
  for (let turn = 0; turn < 2; turn++) {
    for (const part of all) evened(part)
    for (const { stretches } of rings)
      stretches.forEach((s, i) => {
        const [a, b] = [s.bottom?.parts.at(-1)?.at(-1), stretches[(i + 1) % stretches.length].bottom?.parts[0]?.[0]]
        if (a && b && near(a, b)) a.ends = b.ends = Math.min(a.ends!, b.ends!)
      })
  }
  for (const part of all) evened(part)
}
/** The edge of the open water round each island, closed, in scene meters. */
export const presentShore: XY[][] = rings.map(({ line }) => [...line, line[0]])
/** The same as [longitude, latitude], in the form the map's own data has the land in. */
export const presentLand = presentShore.map((ring) => ring.map(([x, z]): XY => [origin[0] + x / 98432.57, origin[1] - z / 110818.18]))

/** The level of the island's ground, and the top of a wall's cap a hand above it. */
const lawn = 0.5,
  lip = 0.62
const under = waterLevel - 0.75

const place = (ring: Ring, i: number) => ring.line[i % ring.line.length]
/** The edge of the level ground: along a wall the wall itself, elsewhere the top of the slope. */
export const groundOf = (ring: Ring): XY[] => {
  const out: XY[] = []
  ring.stretches.forEach((s, k) => {
    const before = ring.stretches[(k + ring.stretches.length - 1) % ring.stretches.length]
    if (s.top) {
      // From a wall's end the ground's edge goes straight inland to the top of the slope.
      if (!before.top) out.push(place(ring, s.at))
      out.push(...s.top)
    } else for (let i = 0; i < s.count - 1; i++) out.push(place(ring, s.at + i))
  })
  return out.filter((p, i) => Math.hypot(p[0] - out[(i + out.length - 1) % out.length][0], p[1] - out[(i + out.length - 1) % out.length][1]) > 0.02)
}

const within = ([x, z]: XY, ring: XY[]) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside
  }
  return inside
}
/** The edges of a long outline by the bands of 8 m they lie in, for the many shapes that are held against it. */
export class Edges {
  private readonly bands = new Map<number, number[]>()
  constructor(readonly ring: XY[]) {
    ring.forEach((a, i) => {
      const b = this.after(i)
      for (let k = Math.floor(Math.min(a[1], b[1]) / 8); k <= Math.floor(Math.max(a[1], b[1]) / 8); k++) {
        const band = this.bands.get(k)
        if (band) band.push(i)
        else this.bands.set(k, [i])
      }
    })
  }
  private after(i: number) {
    return this.ring[(i + 1) % this.ring.length]
  }
  /** Whether a place is inside it: `within`, of the edges beside the place alone. */
  holds([x, z]: XY) {
    let inside = false
    for (const i of this.bands.get(Math.floor(z / 8)) ?? []) {
      const [ax, az] = this.after(i),
        [bx, bz] = this.ring[i]
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside
    }
    return inside
  }
  /** Its edges that reach into a box, in their order. */
  in(west: number, east: number, north: number, south: number) {
    const found = new Set<number>()
    for (let k = Math.floor(north / 8); k <= Math.floor(south / 8); k++)
      for (const i of this.bands.get(k) ?? []) {
        const [a, b] = [this.ring[i], this.after(i)]
        if (!(Math.max(a[0], b[0]) < west || Math.min(a[0], b[0]) > east || Math.max(a[1], b[1]) < north || Math.min(a[1], b[1]) > south)) found.add(i)
      }
    return [...found].sort((i, j) => i - j).map((i) => ({ a: this.ring[i], b: this.after(i), i }))
  }
}
/**
 * A shape cut back to the level ground of an island. The mapped parks, the airfield and the lots at the water end at the old
 * outline, which is up to 14 m off: where one goes out past the edge it follows the edge until it comes back.
 */
export function trimmed(shape: XY[], ground: XY[], about = new Edges(ground)): XY[] {
  type Cross = { t: number; s: number; p: XY }
  const nodes: { p: XY; s?: number }[] = []
  const [west, east] = [Math.min(...shape.map((p) => p[0])), Math.max(...shape.map((p) => p[0]))],
    [north, south] = [Math.min(...shape.map((p) => p[1])), Math.max(...shape.map((p) => p[1]))]
  const edges = about.in(west, east, north, south)
  for (let i = 0; i < shape.length; i++) {
    const [p, q] = [shape[i], shape[(i + 1) % shape.length]]
    nodes.push({ p })
    const found: Cross[] = []
    for (const { a, b, i: at } of edges) {
      const [ux, uz, vx, vz] = [q[0] - p[0], q[1] - p[1], b[0] - a[0], b[1] - a[1]]
      const d = ux * vz - uz * vx
      if (Math.abs(d) < 1e-9) continue
      const t = ((a[0] - p[0]) * vz - (a[1] - p[1]) * vx) / d,
        u = ((a[0] - p[0]) * uz - (a[1] - p[1]) * ux) / d
      if (t >= 0 && t < 1 && u >= 0 && u < 1) found.push({ t, s: at + u, p: [p[0] + ux * t, p[1] + uz * t] })
    }
    nodes.push(...found.sort((a, b) => a.t - b.t).map(({ p, s }) => ({ p, s })))
  }
  let inside = about.holds(shape[0])
  const start = nodes.findIndex((n) => n.s !== undefined && !(inside = !inside))
  if (nodes.every((n) => n.s === undefined)) return inside ? shape : []
  // From the first place where it leaves the ground: along the edge to where it comes back, and on by its own line.
  const n = ground.length
  const out: XY[] = []
  let left: number | undefined
  for (let k = 0; k <= nodes.length; k++) {
    const { p, s } = nodes[(Math.max(0, start) + k) % nodes.length]
    if (s === undefined) {
      if (left === undefined) out.push(p)
      continue
    }
    if (left === undefined) {
      if (k < nodes.length) {
        out.push(p)
        left = s
      }
      continue
    }
    const ahead = (s - left + n) % n
    if (ahead <= n / 2) for (let i = Math.floor(left) + 1; i <= Math.floor(left + ahead); i++) out.push(ground[i % n])
    else for (let i = Math.floor(left); i > left - (n - ahead); i--) out.push(ground[(i + n) % n])
    out.push(p)
    left = undefined
  }
  return out
}
/** Cuts what is mapped on the ground back to today's island. What lies well inland of `coast` is left alone. */
export function trimmer(coast: { toLand: (x: number, z: number) => number }) {
  const grounds = rings.map((ring) => new Edges(groundOf(ring)))
  return (shape: XY[]): XY[] => {
    if (!grounds.length || shape.length < 3) return shape
    const near = shape.some(([ax, az], i) => {
      const [bx, bz] = shape[(i + 1) % shape.length]
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 6) || 1
      for (let k = 0; k < n; k++) if (coast.toLand(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n) < 24) return true
      return false
    })
    if (!near) return shape
    for (const ground of grounds) {
      const cut = trimmed(shape, ground.ring, ground)
      if (cut.length > 2) return cut
    }
    return []
  }
}
/** How far a place lies from a line between two others. */
const reachTo = ([x, z]: XY, [ax, az]: XY, [bx, bz]: XY) => {
  const [dx, dz] = [bx - ax, bz - az]
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(ax + dx * t - x, az + dz * t - z)
}
let bands: Map<number, [XY, XY][]> | undefined
/** Whether a place is on today's islands. Asked of thousands of plants and fence posts, so the shore is sorted by how far south it lies, 8 m at a time. */
const dry = ([x, z]: XY) => {
  if (!bands) {
    bands = new Map()
    for (const { line } of rings)
      line.forEach((a, i) => {
        const b = line[(i + 1) % line.length]
        for (let k = Math.floor(Math.min(a[1], b[1]) / 8); k <= Math.floor(Math.max(a[1], b[1]) / 8); k++) bands!.set(k, [...(bands!.get(k) ?? []), [a, b]])
      })
  }
  let inside = false
  for (const [[ax, az], [bx, bz]] of bands.get(Math.floor(z / 8)) ?? []) if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside
  return inside
}
let coastal: Set<string> | undefined
/** Whether the shore passes within a square or two of 16 m. */
const nearShore = (x: number, z: number) => {
  if (!coastal) {
    coastal = new Set()
    for (const { line } of rings)
      line.forEach((a, i) => {
        const b = line[(i + 1) % line.length]
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8)
        for (let k = 0; k <= n; k++) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) coastal!.add(Math.floor((a[0] + ((b[0] - a[0]) * k) / n) / 16 + i) + ':' + Math.floor((a[1] + ((b[1] - a[1]) * k) / n) / 16 + j))
      })
  }
  return coastal.has(Math.floor(x / 16) + ':' + Math.floor(z / 16))
}
type Row = NonNullable<Grounds['barriers']>[number]
/**
 * A fence or a wall that was traced out past the seawall, over a dock or the leaves beside it, ends at the wall, and one drawn
 * across a canal stops on either side. The airport's own fences do run out into the bay beside its beach, as the aerial shows:
 * those are of wire or of pickets, and no yard's are that reach the shore.
 */
function moored(row: Row): Row[] {
  if (row.k === 'hedge' || row.k === 'seawall' || row.m === 'chain-link' || row.m === 'picket' || row.p.length < 4) return [row]
  const line = pairs(row.p, 10)
  if (!line.some(([x, z], i) => nearShore(x, z) || (i > 0 && Math.hypot(x - line[i - 1][0], z - line[i - 1][1]) > 40))) return [row]
  // Its runs on land, each with how far along the row it starts and ends.
  const runs: { way: XY[]; from: number; to: number }[] = []
  let [gone, wet] = [0, true]
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const n = Math.max(1, Math.ceil(long / 0.2))
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const p = lerp(a, b, k / n)
      const run = runs[runs.length - 1]
      if (!dry(p)) wet = true
      else if (wet && !(run && gone + (long * k) / n - run.to < 0.5)) {
        runs.push({ way: [p, p], from: gone + (long * k) / n, to: gone + (long * k) / n })
        wet = false
      } else {
        run.way[run.way.length - 1] = p
        run.to = gone + (long * k) / n
        if (k === n) run.way.push(p)
        wet = false
      }
    }
    gone += long
  }
  if (runs.length === 1 && gone - (runs[0].to - runs[0].from) < 0.3) return [row]
  return runs.filter((run) => run.to - run.from > 0.6).map(({ way, from, to }) => {
    const p = way.filter((q, i) => !i || Math.hypot(q[0] - way[i - 1][0], q[1] - way[i - 1][1]) > 0.01).flatMap(([x, z]) => [Math.round(x * 100) / 10, Math.round(z * 100) / 10])
    if (!row.o) return { ...row, p }
    // Its gates are measured along it in decimeters, so they move with its start.
    const o = row.o.filter(([at]) => at > from * 10 && at < to * 10).map((gate) => {
      const moved = [...gate] as typeof gate
      moved[0] -= from * 10
      return moved
    })
    return { ...row, p, o }
  })
}
/** Whether a place lies on the wild shore, where no yard is: beside loose rock, a beach or mangroves, away from any wall. */
const wild = (x: number, z: number) => {
  let [best, kind] = [26, '']
  for (const ring of rings)
    for (const s of ring.stretches)
      for (let i = 0; i + 1 < s.count; i++) {
        const [a, b] = [place(ring, s.at + i), place(ring, s.at + i + 1)]
        if (Math.min(a[0], b[0]) - best > x || Math.max(a[0], b[0]) + best < x || Math.min(a[1], b[1]) - best > z || Math.max(a[1], b[1]) + best < z) continue
        const far = reachTo([x, z], a, b)
        if (far < best) [best, kind] = [far, s.strip ? 'strip' : s.kind]
      }
  return kind === 'riprap' || kind === 'beach'
}
/**
 * The brush of the wild shore. The lidar has it as a long low mass, which the survey filed as a hedge, and nobody ever clipped one
 * there: it is sea grape and buttonwood grown together. The same length, width and height, as a row of loose clumps. Five
 * figures each, as the ground's other shrubs: east, south, height and radius, in decimeters, and the green.
 */
const brush = ({ p, t, w = 10 }: Row): number[] => {
  const [ax, az, bx, bz] = [p[0], p[1], p[p.length - 2], p[p.length - 1]]
  const long = Math.hypot(bx - ax, bz - az)
  const n = Math.max(2, Math.round(long / Math.max(11, w * 0.55)))
  return Array.from({ length: n }, (_, i) => {
    const v = (k: number) => chance(Math.round(ax) + i * 7, Math.round(az), 101 + k)
    const at = (i + 0.2 + 0.6 * v(1)) / n
    const aside = (w * 0.55 * (v(2) - 0.5)) / (long || 1)
    const size = (w / 2) * (0.62 + 0.5 * v(3))
    return [ax + (bx - ax) * at - (bz - az) * aside, az + (bz - az) * at + (bx - ax) * aside, t * (0.62 + 0.38 * v(4)), size, [3, 4, 6][Math.floor(v(5) * 3)]].map(Math.round)
  }).flat()
}
/**
 * The tones of the lawns were read in cells of 8 m, and one at the water's edge may have more of the dark water or of a tree's shade in
 * it than of grass: such a cell is left unread, and takes the green of the cells beside it.
 */
function sunny(lawns: NonNullable<Grounds['lawns']>): NonNullable<Grounds['lawns']> {
  const { west, north, size, across, down, tones } = lawns
  const out = tones.split('')
  for (let j = 0; j < down; j++)
    for (let i = 0; i < across; i++) {
      const k = (j * across + i) * 3
      if (tones[k] === '.' || Math.max(tones.charCodeAt(k), tones.charCodeAt(k + 1)) - 48 > 22) continue
      if (nearShore(west + (i + 0.5) * size, north + (j + 0.5) * size)) out[k] = out[k + 1] = out[k + 2] = '.'
    }
  return { ...lawns, tones: out.join('') }
}
/** The surveyed ground with its paving and its lawns cut back to today's shore: the outlines, in decimeters, were read over a line that lay elsewhere. */
export function landward(grounds: Grounds, trim: (shape: XY[]) => XY[]): Grounds {
  const cut = <R extends { r: number[] }>(rows: R[]) =>
    rows.flatMap((row) => {
      const shape = pairs(row.r, 10)
      const end = shape.at(-1)!
      if (shape.length > 3 && end[0] === shape[0][0] && end[1] === shape[0][1]) shape.pop()
      const kept = trim(shape)
      return kept === shape ? [row] : kept.length > 2 ? [{ ...row, r: kept.flatMap(([x, z]) => [Math.round(x * 100) / 10, Math.round(z * 100) / 10]) }] : []
    })
  // What was traced on the ground before the shore had a form of its own: sand on a beach, gravel for a bank of rock, concrete for the flat of the old ramp.
  const lies = ({ r }: { r: number[] }, kind: Kind) => {
    const shape = pairs(r, 10)
    const near = shape.filter(([x, z]) => rings.some((ring) => ring.stretches.some((s) => s.kind === kind && s.top!.some((q, i) => Math.hypot(place(ring, s.at + i)[0] - x, place(ring, s.at + i)[1] - z) < (s.sand?.[i] ?? width(q, place(ring, s.at + i))) + 3.5))))
    return near.length > shape.length * 0.6
  }
  const flats = (data?.slabs ?? []).map(({ p }) => pairs(p, 10))
  /** An outline with the box round it, for most places that are held against it are nowhere near. */
  const boxed = (ring: XY[]) => {
    const [west, east, north, south] = ring.reduce(([a, b, c, d], [x, z]) => [Math.min(a, x), Math.max(b, x), Math.min(c, z), Math.max(d, z)], [Infinity, -Infinity, Infinity, -Infinity])
    return { ring, about: ([x, z]: XY, by = 0) => x >= west - by && x <= east + by && z >= north - by && z <= south + by }
  }
  const outlines = new Map(grounds.paving.map((row) => [row, boxed(pairs(row.r, 10))]))
  const holds = (row: Grounds['paving'][number], places: XY[]) => {
    const { ring, about } = outlines.get(row)!
    return places.some((p) => about(p) && within(p, ring))
  }
  // Dry grass, rubble, loose shell or boats on their trailers that passed for concrete from the air, and the slab that does lie there.
  const unpaved = pairs(data?.unpaved ?? [], 10)
  const small = ({ r }: { r: number[] }) => Math.abs(r.reduce((sum, v, i) => (i % 2 ? sum : sum + v * r[(i + 3) % r.length] - r[(i + 2) % r.length] * r[i + 1]), 0)) / 200 < 4000
  const worn = (data?.washed ?? []).map(({ p }) => boxed(pairs(p, 10)))
  const bare = (row: Grounds['paving'][number]) => {
    const { ring } = outlines.get(row)!
    return ring.filter((q) => worn.some((patch) => patch.about(q) && within(q, patch.ring))).length > ring.length * 0.5
  }
  const mistaken = grounds.paving.filter((row) => row.u !== 'road' && small(row) && (holds(row, unpaved) || bare(row)))
  // The spaces that were painted on it, or in the gaps along its edge, go with it, where nothing else was laid. A road has none.
  const slabs = (data?.poured ?? []).filter(({ s }) => s !== 'asphalt').map(({ p }) => pairs(p, 10))
  const missing = mistaken.map((row) => outlines.get(row)!)
  const firm = [...slabs.map(boxed), ...grounds.paving.filter((row) => !mistaken.includes(row)).map((row) => outlines.get(row)!)]
  const paved = (q: XY) => firm.some(({ ring, about }) => about(q) && within(q, ring))
  const gone = (q: XY) => missing.some(({ ring, about }) => about(q, 6) && (within(q, ring) || ring.some((p) => width(p, q) < 6))) && !paved(q)
  const stalls = grounds.stalls.map((row) => ({ ...row, p: row.p.filter(([x, z, u, v]) => !gone([(x + u) / 20, (z + v) / 20])) }))
  const bays = grounds.bays?.map((row) => ({ ...row, p: Array.from({ length: row.p.length / 6 }, (_, i) => row.p.slice(i * 6, i * 6 + 6)).filter(([x, z]) => !gone([x / 10, z / 10])).flat() }))
  const laid = [...grounds.paving.filter((row) => !mistaken.includes(row)), ...(data?.poured ?? []).map(({ p, c, s }) => ({ u: 'parking' as const, s, c: '#' + c, r: p }))]
  const known = laid.filter((row) => {
    if (row.s === 'gravel') return !lies(row, 'riprap')
    if (row.s !== 'concrete') return true
    // From the air dry sand, whiter than any walk, passes for concrete.
    if (color(row.c ?? '#000').getHSL({ h: 0, s: 0, l: 0 }, T.SRGBColorSpace).l > 0.9 && lies(row, 'beach')) return false
    if (!flats.length) return true
    const shape = pairs(row.r, 10)
    const near = ([x, z]: XY) => Math.hypot(x - flats[0][0][0], z - flats[0][0][1]) < 60 && (slopeAt(x, z) !== undefined || flats.some((ring) => within([x, z], ring) || ring.some((a, i) => reachTo([x, z], a, ring[(i + 1) % ring.length]) < 4)))
    return shape.filter(near).length < shape.length * 0.7
  })
  const beds = grounds.beds?.filter((bed) => bed.k !== 'sand' || !lies(bed, 'beach'))
  // The cap of a wall that goes on over land passed for a low wall on it.
  const ledges = (data?.ledges ?? []).map(({ p }) => pairs(p, 10))
  const capped = (row: Row) => (row.k === 'wall' || row.k === 'hedge') && row.t <= 11 && pairs(row.p, 10).some((q) => ledges.some(([a, b, c]) => Math.min(reachTo(q, a, b), c ? reachTo(q, b, c) : Infinity) < 1.6))
  const trailers = (row: Row) => unpaved.some((q) => reachTo(q, [row.p[0] / 10, row.p[1] / 10], [row.p[row.p.length - 2] / 10, row.p[row.p.length - 1] / 10]) < 6)
  const grown = grounds.barriers.filter((row) => row.k === 'hedge' && nearShore(row.p[0] / 10, row.p[1] / 10) && wild((row.p[0] + row.p[row.p.length - 2]) / 20, (row.p[1] + row.p[row.p.length - 1]) / 20))
  const barriers = grounds.barriers.filter((row) => !capped(row) && !grown.includes(row)).flatMap(moored)
  const planting = { strips: grounds.planting?.strips ?? [], shrubs: [...(grounds.planting?.shrubs ?? []), ...grown.filter((row) => !capped(row) && !trailers(row)).flatMap(brush)] }
  return { ...grounds, ...(beds ? { beds } : {}), paving: cut(known), stalls, ...(bays ? { bays } : {}), barriers, planting, ...(grounds.lawns ? { lawns: sunny(grounds.lawns) } : {}), ...(grounds.lots ? { lots: cut(grounds.lots) } : {}) }
}

// Colors ---------------------------------------------------------------------------------------------------------------

const color = (hex: string) => new T.Color(hex)
/** Seawalls are gray concrete gone pale in the sun, darker where the tide wets them and nearly black with weed below that. */
const concrete = { cap: '#cdc7b9', face: '#b3ada0', damp: '#8b8574', weed: '#4d4a3a' }
const rockTones: Record<Rock, { stones: string[]; bed: string }> = {
  brown: { stones: ['#a5a08f', '#918c7b', '#b9b3a1', '#7d7969', '#8b8573', '#c6c0ae'], bed: '#3d3b31' },
  gray: { stones: ['#c3bdae', '#a9a496', '#d6d0c1', '#96917f', '#e2dbcb', '#b5af9f'], bed: '#5a564b' },
  pale: { stones: ['#efe9da', '#e2dbca', '#f7f2e6', '#cbc4b1', '#e8e0cf', '#bdb6a3'], bed: '#6f6955' },
  rubble: { stones: ['#e9e3d5', '#d6cfbf', '#f4efe3', '#bfb8a6', '#cdc4b0', '#aaa390'], bed: '#7a7360' },
  cobble: { stones: ['#c9bea3', '#b2a78a', '#d8cfb8', '#978d72', '#bfb395', '#a59a7e'], bed: '#5d5743' },
}
const sandTones = { wet: '#b3a47c', damp: '#d9ccaa', dry: '#f8f4eb', wrack: '#6d5b40' }
const mud = '#4a4334',
  soil = '#7c7557'
const number = (made: Finish) => stuffs.indexOf(made)
const sandy = number('sand')
/** Sand is a little paler here and darker there over some meters, the same on whichever sheet shows it. */
const drift = (c: T.Color, x: number, z: number) => c.clone().multiplyScalar(0.98 + 0.018 * Math.sin(x * 0.31 + z * 0.17) + 0.016 * Math.sin(x * 0.09 - z * 0.23 + 2))

/** Triangles whose corners each have a color, with what they are made of. */
class Skin extends Corners {
  private made = new Uint8Array(256)
  protected grow() {
    super.grow()
    this.made = wider(this.made)
  }
  private corner(p: P, n: P, c: T.Color, made: number) {
    const at = this.next(p[0], p[1], p[2], c)
    for (let k = 0; k < 3; k++) this.normals[at + k] = Math.round(n[k] * 127)
    this.made[at / 3] = made
  }
  tri(a: P, b: P, c: P, ca: T.Color, cb: T.Color, cc: T.Color, made: number, facing?: P): void {
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    let n: P = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    const long = Math.hypot(...n)
    if (long < 1e-7) return
    n = [n[0] / long, n[1] / long, n[2] / long]
    // Sand has no edge where its slope begins: it is lit as if it bent there slowly.
    if (made === sandy && Math.abs(n[1]) > 0.9) n = [n[0] * 0.35, n[1], n[2] * 0.35]
    // Each face is wound to look the way it is seen from: up, or out over the water.
    const out = facing ? n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] : n[1]
    if (out < 0) return this.tri(a, c, b, ca, cc, cb, made, facing)
    this.corner(a, n, ca, made)
    this.corner(b, n, cb, made)
    this.corner(c, n, cc, made)
  }
  /** Four corners in order round the face. */
  quad([a, b, c, d]: P[], [ca, cb, cc, cd]: T.Color[], made: number, facing?: P) {
    this.tri(a, b, c, ca, cb, cc, made, facing)
    this.tri(a, c, d, ca, cc, cd, made, facing)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', this.held(this.places, 3))
    g.setAttribute('normal', this.held(this.normals, 3, true))
    g.setAttribute('color', this.held(this.shades, 3))
    g.setAttribute('stuff', this.held(this.made, 1))
    return g
  }
}

// The lie of the slope ---------------------------------------------------------------------------------------------------

/** How high the slope stands a share `t` of the way from the water to its top, with rock heaped `berm` over the ground behind, or lying against a wall up to a share `foot` of its height. */
function rise(kind: Kind, t: number, berm = 0, foot = 0, rock?: Rock) {
  const from = waterLevel - 0.04
  if (foot) return from + (lawn - from) * foot * t
  if (kind === 'beach') return from + (lawn - from) * (0.62 * t + 0.38 * t * t)
  if (kind === 'mangrove') return from + (lawn - from) * (t < 0.7 ? t * 0.42 : 0.294 + ((t - 0.7) / 0.3) * 0.706)
  if (kind === 'riprap' && berm > 0.3) {
    // The top of the heap lies half of the way in, and its back comes down to the lawn.
    const crest = lawn + Math.min(1, berm)
    return t < 0.52 ? from + (crest - from) * (t / 0.52) ** 0.9 : crest + (lawn - crest) * ((t - 0.52) / 0.48) ** 1.4
  }
  // An apron of small stones has been spread by the waves: it runs out nearly flat, and has its step at the water, as the lidar has it.
  if (rock === 'cobble') return t < 0.22 ? from + (-0.12 - from) * (t / 0.22) ** 0.8 : -0.12 + (lawn + 0.12) * ((t - 0.22) / 0.78) ** 1.5
  return from + (lawn - from) * t
}

const lerp = (a: XY, b: XY, t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** The slopes near a place, for how high the ground stands there: filed by squares of 20 m, made when first asked. */
let filed: Map<string, { quad: XY[]; kind: Kind; berm: number; foot?: number; rock?: Rock }[]> | undefined
function file() {
  filed = new Map()
  for (const ring of rings)
    for (const s of ring.stretches) {
      if (!s.top) continue
      for (let i = 0; i + 1 < s.count; i++) {
        const quad = [place(ring, s.at + i), place(ring, s.at + i + 1), s.top[i + 1], s.top[i]]
        const xs = quad.map((p) => Math.floor(p[0] / 20)),
          zs = quad.map((p) => Math.floor(p[1] / 20))
        const item = { quad, kind: s.kind, berm: s.berm?.[i] ?? 0, foot: s.foot, rock: s.rock }
        for (let x = Math.min(...xs); x <= Math.max(...xs); x++)
          for (let z = Math.min(...zs); z <= Math.max(...zs); z++) {
            const key = x + ':' + z
            filed.set(key, [...(filed.get(key) ?? []), item])
          }
      }
    }
  return filed
}
/** How high today's ground stands at a place on the slope of a shore; nothing where the island is level, or the place is no slope's. */
export const slopeAt = (x: number, z: number) => slopeOf(x, z)?.y
/** Whether a place lies among the rocks of a bank, where no hedge was ever clipped: what the survey took for one there is brush. */
export const amongRocks = (x: number, z: number) => slopeOf(x, z)?.kind === 'riprap'
function slopeOf(x: number, z: number) {
  for (const { quad: [a, b, c, d], kind, berm, foot, rock } of (filed ?? file()).get(Math.floor(x / 20) + ':' + Math.floor(z / 20)) ?? []) {
    // Both ways through the four corners: a few steps along, and at each how far up between the water and the top.
    let best = Infinity,
      share = 0
    for (let k = 0; k <= 6; k++) {
      const [p, q] = [lerp(a, b, k / 6), lerp(d, c, k / 6)]
      const [dx, dz] = [q[0] - p[0], q[1] - p[1]]
      const t = ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1)
      if (t < -0.12 || t > 1) continue
      const off = Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z)
      if (off < best) [best, share] = [off, Math.max(0, t)]
    }
    if (best < Math.hypot(b[0] - a[0], b[1] - a[1]) / 6 + 0.3) return { y: rise(kind, share, berm, foot, rock), kind }
  }
  return undefined
}
/** The nearest place on the shore, and one a little way inland of it. */
function ashore(x: number, z: number, inland: number): XY {
  let [best, at] = [Infinity, [x, z] as XY]
  for (const { line } of rings)
    line.forEach((p, i) => {
      const q = line[(i + 1) % line.length]
      const [dx, dz] = [q[0] - p[0], q[1] - p[1]]
      const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1)))
      const [px, pz] = [p[0] + dx * t, p[1] + dz * t]
      const off = Math.hypot(px - x, pz - z)
      if (off < best) [best, at] = [off, off > 0.01 ? [px + ((px - x) / off) * inland, pz + ((pz - z) / off) * inland] : [px, pz]]
    })
  return at
}
const mownLawns = (data?.mown ?? []).map((ring) => pairs(ring, 10))
/**
 * Plants beside the water. One on the slope of a shore is brought down to its ground. The lidar gives a tree by the middle of its
 * crown, and one that leans out over the seawall has that over the water: it is drawn on the land beside it, for its foot is there.
 * A mangrove stands in the water. All others are left as they are, but for a low shrub on a lawn that the aerial shows mown: there
 * a low bank of grass was taken for a clipped bed.
 */
export const rooted = (plants: Plant[]): Plant[] =>
  rings.length
    ? plants.filter((p) => p.kind !== 'shrub' || (p.tall ?? 0) > 1.3 || !mownLawns.some((lawn) => within([p.x, p.z], lawn))).map((p) => {
        if (p.ground !== undefined) return p
        let { x, z } = p
        // A mangrove no wider than a bush is drawn as one: the far form of a tree makes a dark cone of it.
        const sprout = p.kind === 'mangrove' && p.size < 1.35
        if (sprout) p = { ...p, kind: 'shrub' }
        if (nearShore(x, z) && !dry([x, z])) {
          if (sprout || p.kind === 'mangrove') return { ...p, ground: waterLevel + 0.05, ...(p.tall ? { tall: p.tall + Math.min(0.9, lawn - waterLevel) } : {}) }
          ;[x, z] = ashore(x, z, 0.7)
        }
        // The foot the lidar saw of a trunk that leans out is no more in the water than its crown is.
        if (p.foot && p.kind !== 'mangrove') {
          const foot: XY = [x + p.foot[0], z + p.foot[1]]
          if (nearShore(...foot) && !dry(foot)) {
            const on = ashore(...foot, 0.6)
            p = { ...p, foot: [on[0] - x, on[1] - z] }
          }
        }
        const y = slopeAt(x, z)
        return y === undefined ? (x === p.x && z === p.z ? p : { ...p, x, z }) : { ...p, x, z, ground: y, ...(p.tall ? { tall: p.tall + Math.min(0.9, lawn - y) } : {}) }
      })
    : plants

/** The mangroves too low or too closely grown to be told apart as trees: a mound of leaves to each clump the lidar shows, on the mud. */
export function thicket(): Plant[] {
  if (!data) return []
  const flat = summed(data.thicket, 3, 1)
  return Array.from({ length: flat.length / 3 }, (_, i) => {
    const [x, z, high] = flat.slice(i * 3, i * 3 + 3)
    const [a, b, c] = [chance(x, z, 1), chance(x, z, 2), chance(x, z, 3)]
    const y = slopeAt(x / 10, z / 10) ?? waterLevel + 0.12
    // The lidar's heights are over the level of the sea, which lies 0.8 m over the map's.
    return { kind: 'mangrove', x: x / 10, z: z / 10, size: 1.25 + 0.55 * a, tall: Math.max(1, high / 10 - 0.8 - y), ground: Math.min(y, waterLevel + 0.5), turn: b * Math.PI * 2, tone: c }
  })
}

/** The top of the slope between two places of the shore, a meter or two at a time, with the way inland at each. */
function nearestTop(from: XY, to: XY) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1])
  const out: [XY, XY][] = []
  for (const ring of rings)
    for (const s of ring.stretches)
      if (s.top)
        for (let i = 0; i + 1 < s.count; i++) {
          const [a, b] = [place(ring, s.at + i), place(ring, s.at + i + 1)]
          const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5))
          for (let k = 0; k < n; k++) {
            const p = lerp(a, b, k / n)
            const t = ((p[0] - from[0]) * (to[0] - from[0]) + (p[1] - from[1]) * (to[1] - from[1])) / (long * long)
            if (t < 0 || t > 1 || Math.hypot(from[0] + (to[0] - from[0]) * t - p[0], from[1] + (to[1] - from[1]) * t - p[1]) > 4) continue
            const q = lerp(s.top[i], s.top[i + 1], k / n)
            const w = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
            out.push([q, [(q[0] - p[0]) / w, (q[1] - p[1]) / w]])
          }
        }
  return out
}

// Near: what a square of the shore is made of ------------------------------------------------------------------------------

/** A stone to lay: its place, its size, and how it is turned and tinted. */
type Stone = { x: number; y: number; z: number; size: number; shape: number; turn: number; lean: number; flat: number; tint: T.Color }
type Made = { skin: Skin; bank: Skin; stones: Stone[]; film: Film }

/** The way inland at each end of a stretch of line, for a cap whose corners meet. */
function offsets(line: XY[], closed: boolean) {
  const n = line.length
  return line.map((p, i): XY => {
    const a = line[closed ? (i + n - 1) % n : Math.max(0, i - 1)],
      b = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]
    const [l1, l2] = [Math.hypot(p[0] - a[0], p[1] - a[1]), Math.hypot(b[0] - p[0], b[1] - p[1])]
    const n2: XY = l2 ? [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2] : [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1],
      n1: XY = l1 ? [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1] : n2
    const m: XY = [n1[0] + n2[0], n1[1] + n2[1]]
    const k = 1 / Math.max(0.4, (m[0] * m[0] + m[1] * m[1]) / 2)
    return [m[0] * k, m[1] * k]
  })
}

/** How far apart the joints of a wall are, about. The panels of precast and of formed walls here are 8 to 12 feet; none was measured. */
const panel = 3.05
type Panel = { from: XY; to: XY; in0: XY; in1: XY; wide: number; tone: T.Color; end: boolean; id: number }

/** A stretch of seawall cut into its panels: at each joint and at each corner. */
function panels(ring: Ring, s: Stretch): Panel[] {
  const n = ring.line.length
  const line = Array.from({ length: s.count }, (_, i) => place(ring, s.at + i))
  // The corners at the ends turn into the next stretch, which is no wall: the cap is cut off square there. The islet's wall has no end.
  const whole = s.count > n
  const inland = offsets(whole ? line.slice(0, -1) : line, whole)
  if (whole) inland.push(inland[0])
  const usual = color(concrete.cap)
  const caps = s.caps ?? []
  let c = -1,
    run = 0
  const out: Panel[] = []
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (long < 0.02) continue
    const straight: XY = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long]
    const cuts = [0]
    for (let d = (Math.floor(run / panel + 1e-6) + 1) * panel - run; d < long - 0.02; d += panel) if (d > 0.02) cuts.push(d)
    cuts.push(long)
    for (let k = 0; k + 1 < cuts.length; k++) {
      const [d0, d1] = [cuts[k], cuts[k + 1]]
      while (c + 1 < caps.length && caps[c + 1][0] <= run + d0 + 1) c++
      const known = caps[Math.max(0, c)]
      const id = Math.floor((run + d0 + 0.05) / panel) + s.at * 31
      // The photograph's color counts for two thirds: it has the day's light in it, and the wear of one cap differs less than that.
      const tone = (known ? color(known[2]).lerp(usual, 0.34) : usual.clone()).multiplyScalar(0.95 + 0.1 * chance(id, 5, 1))
      out.push({ from: lerp(a, b, d0 / long), to: lerp(a, b, d1 / long), in0: k ? straight : inland[i], in1: k + 2 < cuts.length ? straight : inland[i + 1], wide: Math.min(1.1, known?.[1] ?? 0.55), tone, end: d1 < long || Math.abs(((run + d1) / panel) % 1) < 1e-3, id })
    }
    run += long
  }
  return out
}

const weed = color(concrete.weed),
  damp = color(concrete.damp),
  joint = color('#6f6a5e')
/** A panel of the wall: its cap, which stands a hand out over the water, and its face, stained where the tide reaches. */
function wall(skin: Skin, p: Panel) {
  const made = number('concrete')
  const at = (q: XY, inn: XY, by: number, y: number): P => [q[0] + inn[0] * by, y, q[1] + inn[1] * by]
  const out: P = [-(p.in0[0] + p.in1[0]), 0, -(p.in0[1] + p.in1[1])]
  const { tone, wide } = p
  const lean = color(concrete.face).lerp(tone, 0.45).multiplyScalar(0.93 + 0.12 * chance(p.id, 7, 2))
  const over = -0.09,
    drop = lip - 0.2
  const same = (c: T.Color) => [c, c, c, c]
  skin.quad([at(p.from, p.in0, over, lip), at(p.to, p.in1, over, lip), at(p.to, p.in1, wide, lip), at(p.from, p.in0, wide, lip)], same(tone), made)
  skin.quad([at(p.from, p.in0, over, lip), at(p.to, p.in1, over, lip), at(p.to, p.in1, over, drop), at(p.from, p.in0, over, drop)], same(tone.clone().multiplyScalar(0.9)), made, out)
  skin.quad([at(p.from, p.in0, wide, lip), at(p.to, p.in1, wide, lip), at(p.to, p.in1, wide, lawn - 0.05), at(p.from, p.in0, wide, lawn - 0.05)], same(tone.clone().multiplyScalar(0.72)), made, [-out[0], 0, -out[2]])
  // The face: dry concrete, then the damp and the weed of the tide, whose edge wanders from panel to panel.
  const tide = waterLevel + 0.5 + 0.16 * chance(p.id, 3, 3),
    wet = waterLevel + 0.2 + 0.08 * chance(p.id, 4, 4)
  const shade = lean.clone().multiplyScalar(0.78),
    stain = damp.clone().lerp(lean, 0.25)
  const rows: [number, T.Color][] = [[drop, shade], [drop - 0.16, lean], [tide, lean.clone().lerp(damp, 0.3)], [wet, stain], [waterLevel + 0.06, weed], [under, weed]]
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[y0, c0], [y1, c1]] = [rows[i], rows[i + 1]]
    skin.quad([at(p.from, p.in0, 0, y0), at(p.to, p.in1, 0, y0), at(p.to, p.in1, 0, y1), at(p.from, p.in0, 0, y1)], [c0, c0, c1, c1], made, out)
  }
  if (!p.end) return
  // The joint at its end: a dark line down the face, and on every third panel across the cap, which is poured in longer pieces.
  const long = Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1]) || 1
  const back = lerp(p.to, p.from, Math.min(1, 0.05 / long))
  skin.quad([at(back, p.in1, -0.012, drop), at(p.to, p.in1, -0.012, drop), at(p.to, p.in1, -0.012, waterLevel), at(back, p.in1, -0.012, waterLevel)], [joint, joint, weed, weed], made, out)
  if (p.id % 3 === 0) skin.quad([at(back, p.in1, over - 0.005, lip + 0.006), at(p.to, p.in1, over - 0.005, lip + 0.006), at(p.to, p.in1, wide, lip + 0.006), at(back, p.in1, wide, lip + 0.006)], same(joint), made)
}

/** The side of a cut through the slope where it meets a wall, so that nobody looks in under the lawn. */
function wing(skin: Skin, out: XY, top: XY, { kind, foot, rock }: Stretch, berm = 0) {
  const made = number('concrete'),
    c = color(concrete.face).multiplyScalar(0.85)
  for (let k = 0; k < 4; k++) {
    const [t0, t1] = [k / 4, (k + 1) / 4]
    const [a, b] = [lerp(out, top, t0), lerp(out, top, t1)]
    skin.quad([[a[0], lawn, a[1]], [b[0], lawn, b[1]], [b[0], Math.min(lawn, rise(kind, t1, berm, foot, rock)) - 0.3, b[1]], [a[0], Math.min(lawn, rise(kind, t0, berm, foot, rock)) - 0.3, a[1]]], [c, c, damp, damp], made, [0, 0, 0])
  }
}

/** One piece of a slope between two places of the line, about 1.2 m of shore. */
type Slice = { p0: XY; p1: XY; q0: XY; q1: XY; berm: number; sand0: number; sand1: number; far0: number; id: number }
function slices(ring: Ring, s: Stretch, step = 1.2): Slice[] {
  const out: Slice[] = []
  let far = 0
  for (let i = 0; i + 1 < s.count; i++) {
    const [a, b] = [place(ring, s.at + i), place(ring, s.at + i + 1)]
    const [c, d] = [s.top![i], s.top![i + 1]]
    const long = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(d[0] - c[0], d[1] - c[1]))
    const n = Math.max(1, Math.round(long / step))
    for (let k = 0; k < n; k++) {
      const [t0, t1] = [k / n, (k + 1) / n]
      const sand = (t: number) => (s.sand ? s.sand[i] * (1 - t) + s.sand[i + 1] * t : 0)
      out.push({ p0: lerp(a, b, t0), p1: lerp(a, b, t1), q0: lerp(c, d, t0), q1: lerp(c, d, t1), berm: (s.berm?.[i] ?? 0) * (1 - t0) + (s.berm?.[i + 1] ?? 0) * t0, sand0: sand(t0), sand1: sand(t1), far0: far + long * t0, id: s.at * 977 + i * 61 + k })
    }
    far += long
  }
  return out
}
/** The tones across a slope: how far up, from the water, and the color there. */
const across: Record<Exclude<Kind, 'seawall' | 'riprap'>, [t: number, tone: string][]> = {
  beach: [[-0.16, sandTones.wet], [0, sandTones.wet], [0.11, sandTones.damp], [0.26, '#ebe3cd'], [0.4, sandTones.dry], [0.7, sandTones.dry], [1, sandTones.dry]],
  mangrove: [[-0.12, '#3c382b'], [0, '#3f3a2c'], [0.7, mud], [1, soil]],
  bank: [[-0.12, '#544d3b'], [0, '#5f5a42'], [0.3, '#85805c'], [0.55, '#838550'], [1, '#7f8a55']],
  ramp: [[-0.3, '#5d583f'], [0, '#7d775c'], [0.12, '#a49d87'], [0.3, '#d2ccba'], [1, '#ded8c8']],
}
const finishes: Record<Exclude<Kind, 'seawall'>, Finish> = { beach: 'sand', mangrove: 'plain', bank: 'gravel', ramp: 'concrete', riprap: 'gravel' }
const width = (p: XY, q: XY) => Math.hypot(q[0] - p[0], q[1] - p[1]) || 1

/**
 * How far out from its line the rock of a bank goes on, awash. The channel's bank of quarry stone lies 4 m wide before its strip in
 * the photograph, of which the lidar, flown at a higher tide, had the upper part alone.
 */
const awash = (s: Stretch, wide: number) => (s.strip && s.rock === 'brown' ? Math.max(1.3, 4 - wide) : 0)
/** The ground of a bank of rock: small stones and the dark between them, as its material draws them, with the large ones lying on it. */
function bed(skin: Skin, s: Stretch, one: Slice, next: number, shares: number[]) {
  const rock = s.rock ?? 'gray'
  const { stones, bed } = rockTones[rock]
  const dark = color(bed)
  const tint = (id: number, k: number) => {
    const c = color(stones[Math.floor(chance(id, k, 11) * stones.length)]).lerp(dark, 0.3 + 0.15 * chance(id, k, 12))
    return c.lerp(wetted.clone().multiply(c), Math.max(0, 1 - Math.max(0, shares[k]) / sizes[rock].damp))
  }
  const wide = width(lerp(one.p0, one.p1, 0.5), lerp(one.q0, one.q1, 0.5))
  const out = awash(s, wide)
  if (out) shares = [-out / wide, (-out * 0.72) / wide, (-out * 0.3) / wide, ...shares.slice(1)]
  const at = (p: XY, q: XY, t: number): P => [p[0] + (q[0] - p[0]) * t, t < 0 ? (out ? waterLevel + 0.05 - 0.4 * Math.max(0, (-t * wide) / out - 0.72) : waterLevel - 0.5) : Math.max(out ? waterLevel + 0.05 : -9, rise('riprap', t, one.berm, s.foot, s.rock)), p[1] + (q[1] - p[1]) * t]
  for (let i = 0; i + 1 < shares.length; i++) {
    const [t0, t1] = [shares[i], shares[i + 1]]
    skin.quad([at(one.p0, one.q0, t0), at(one.p1, one.q1, t0), at(one.p1, one.q1, t1), at(one.p0, one.q0, t1)], [tint(one.id, i), tint(next, i), tint(next, i + 1), tint(one.id, i + 1)], number('gravel'))
  }
}
function slope(skin: Skin, s: Stretch, one: Slice, next: number) {
  const kind = s.kind as Exclude<Kind, 'seawall'>
  const made = number(finishes[kind])
  const at = (p: XY, q: XY, t: number): P => {
    const [x, z] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
    return [x, t < 0 ? waterLevel - 0.04 + (kind === 'ramp' ? t * 1.4 : t * 3) : rise(kind, t, one.berm, s.foot), z]
  }
  if (kind === 'riprap') return bed(skin, s, one, next, [-0.12, 0, 0.14, 0.3, 0.52, 0.76, 1])
  const rows = across[kind]
  const tint = (tone: string, id: number, k: number, at: P) => (kind === 'beach' ? drift(color(tone), at[0], at[2]) : color(tone).multiplyScalar(kind === 'ramp' ? 0.96 + 0.06 * chance(Math.floor(id / 4), k, 12) : 0.95 + 0.1 * chance(id, k, 12)))
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[t0, c0], [t1, c1]] = [rows[i], rows[i + 1]]
    // The line where sand is still wet wanders with the last waves.
    const w = (t: number, id: number) => (kind === 'beach' && t > 0 && t < 0.5 ? t + 0.03 * Math.sin(id * 0.31) + 0.025 * Math.sin(id * 0.083 + 1.7) : t)
    const four = [at(one.p0, one.q0, w(t0, one.id)), at(one.p1, one.q1, w(t0, next)), at(one.p1, one.q1, w(t1, next)), at(one.p0, one.q0, w(t1, one.id))]
    skin.quad(four, [tint(c0, one.id, i, four[0]), tint(c0, next, i, four[1]), tint(c1, next, i + 1, four[2]), tint(c1, one.id, i + 1, four[3])], made)
  }
}

/** The sand of a beach behind its slope, a hair over the lawn. Its far edge thins out among the grass, over a few meters that come and go, but the airport's beach ends at a fence, in a straight line. */
function strand(skin: Skin, film: Film, one: Slice, nextFar: number) {
  const y = lawn + 0.02
  const fenced = one.p0[0] > 1100 && one.p0[1] < 1200
  const reach = (p: XY, q: XY, far: number): XY => lerp(p, q, Math.max(width(p, q) - 0.12, far) / width(p, q))
  const wave = (at: number) => (fenced ? 0 : 1.1 * Math.sin(at * 0.19 + 1) + 0.7 * Math.sin(at * 0.47))
  const ends = [
    { p: one.p0, q: one.q0, far: Math.max(width(one.p0, one.q0) + 0.3, one.sand0 + wave(one.far0)) },
    { p: one.p1, q: one.q1, far: Math.max(width(one.p1, one.q1) + 0.3, one.sand1 + wave(nextFar)) },
  ]
  const [solid, over] = fenced ? [0, 0] : [2.2, 1.6]
  const tone = (x: number, z: number) => drift(color(sandTones.dry), x, z)
  const four = [reach(ends[0].p, ends[0].q, 0), reach(ends[1].p, ends[1].q, 0), reach(ends[1].p, ends[1].q, ends[1].far - solid), reach(ends[0].p, ends[0].q, ends[0].far - solid)]
  skin.quad(four.map(([x, z]): P => [x, y, z]), four.map(([x, z]) => tone(x, z)), sandy)
  if (fenced) return
  const edge = [four[3], four[2], reach(ends[1].p, ends[1].q, ends[1].far + over), reach(ends[0].p, ends[0].q, ends[0].far + over)] as [XY, XY, XY, XY]
  film.quad(edge, edge.map(([x, z], i) => [tone(x, z), i < 2 ? 1 : 0]), ragged, y + 0.012)
}

/** What beach grass is like in January: more straw than green. */
const straw = ['#8f8c55', '#a59d68', '#777a4c', '#b9ad7c']
/** A clump of beach grass on the sand: the shade and litter at its foot, and close to (`near`) its blades, which lean out all round. */
function oats(skin: Skin, x: number, z: number, wide: number, high: number, near: boolean) {
  const v = (k: number, q: number) => chance(Math.round(x * 10) + k * 131, Math.round(z * 10) + q * 17, 95)
  const y = Math.max(lawn, slopeAt(x, z) ?? lawn) + 0.035
  const foot = color(near ? '#a59c74' : '#96915f').multiplyScalar(0.9 + 0.2 * v(0, 1))
  const rim = Array.from({ length: 6 }, (_, i): P => [x + Math.cos((i * Math.PI) / 3) * wide * (0.7 + 0.5 * v(i, 2)), y, z + Math.sin((i * Math.PI) / 3) * wide * (0.7 + 0.5 * v(i, 2))])
  for (const [a, b, c, d] of [[0, 1, 2, 3], [0, 3, 4, 5]]) skin.quad([rim[a], rim[b], rim[c], rim[d]], [foot, foot, foot, foot], sandy, [0, 1, 0])
  if (!near) return
  // The lidar's pulse goes through grass as thin as this, so that it is taller than it was read.
  const tall = Math.max(0.55, high)
  for (let k = 0; k < 9 + 16 * wide; k++) {
    const [turn, out] = [v(k, 3) * Math.PI * 2, Math.sqrt(v(k, 4)) * wide * 0.75]
    const way = turn + 1.4 * (v(k, 5) - 0.5)
    const [cx, cz] = [x + Math.cos(turn) * out, z + Math.sin(turn) * out]
    const [long, up] = [tall * (0.35 + 0.45 * v(k, 6)), tall * (0.6 + 0.4 * v(k, 7))]
    const [dx, dz] = [Math.cos(way), Math.sin(way)]
    const at = (t: number, side: number, h: number): P => [cx + dx * long * t - dz * side, y + up * h, cz + dz * long * t + dx * side]
    const tone = color(straw[Math.floor(v(k, 8) * straw.length)])
    const low = tone.clone().multiplyScalar(0.55)
    skin.quad([at(0, -0.09, 0), at(0, 0.09, 0), at(0.55, 0.06, 0.8), at(0.55, -0.06, 0.8)], [low, low, tone, tone], number('plain'), [0, 1, 0])
    skin.tri(at(0.55, -0.06, 0.8), at(0.55, 0.06, 0.8), at(1, 0, 1), tone, tone, tone, number('plain'), [0, 1, 0])
  }
}

/** What the last high tides left: a broken brown line of weed along a beach. */
function wrack(skin: Skin, one: Slice) {
  if (chance(one.id, 2, 31) > 0.78) return
  const brown = color(sandTones.wrack).multiplyScalar(0.85 + 0.4 * chance(one.id, 3, 31))
  for (let k = 0; k < 2; k++) {
    const t = 0.4 + 0.05 * Math.sin(one.far0 * 0.11) + 0.035 * (chance(one.id, k, 32) - 0.5) + k * 0.1 * chance(one.id, k, 33)
    const u = chance(one.id, k, 34)
    const p = lerp(lerp(one.p0, one.p1, u), lerp(one.q0, one.q1, u), t)
    const long = 0.25 + 0.5 * chance(one.id, k, 35),
      wide = 0.05 + 0.08 * chance(one.id, k, 36)
    const way = Math.atan2(one.p1[1] - one.p0[1], one.p1[0] - one.p0[0]) + 0.5 * (chance(one.id, k, 37) - 0.5)
    const [c, sn] = [Math.cos(way), Math.sin(way)]
    const y = rise('beach', t) + 0.02
    const at = (i: number, j: number): P => [p[0] + (c * i * long - sn * j * wide) / 2, y, p[1] + (sn * i * long + c * j * wide) / 2]
    skin.quad([at(-1, -0.4), at(0.2, -1), at(1, 0.3), at(-0.1, 1)], [brown, brown, brown, brown], number('plain'))
  }
}

/**
 * How large the stones of each rock are, in meters: the smallest, the largest, and how far apart they lie. The pale rock along
 * the club's road is for the most part broken slabs of concrete that lie flat like crazy paving, up to 2 m long; down the
 * causeway and round the park's spit they are smaller; the brown on the channel and at the airport is quarry stone, two or three to
 * the meter; and round the spit's tip lie cobbles. Read by eye off the aerial. What lies between them is drawn in their bed. The lower part of a bank (`damp`, the share of its
 * width) stays wet from tide to tide, and is browner and darker than the dry stone above.
 */
const sizes: Record<Rock, { least: number; most: number; gap: number; flat: number; damp: number }> = {
  brown: { least: 0.42, most: 0.95, gap: 0.53, flat: 0.1, damp: 0.4 },
  gray: { least: 0.38, most: 0.95, gap: 0.5, flat: 0.2, damp: 0.34 },
  pale: { least: 0.55, most: 1.7, gap: 0.74, flat: 0.78, damp: 0.42 },
  rubble: { least: 0.42, most: 1.3, gap: 0.6, flat: 0.66, damp: 0.3 },
  cobble: { least: 0.4, most: 0.92, gap: 0.6, flat: 0.06, damp: 0.2 },
}
/** What the wet leaves of a stone's color. */
const wetted = new T.Color(0.5, 0.46, 0.35)
/** Where a bank of one rock meets one of another, some of its stones are the other's, over the last few meters. */
type Blend = { rock: Rock; odds: number }
/** One stone of a kind of rock, its size, its form and its tone each its own: `r` gives a number from 0 to 1 for each. */
function stone(rock: Rock, x: number, z: number, ground: number, r: (k: number) => number, wet = 0): Stone {
  const { least, most, flat } = sizes[rock]
  const { stones: tones } = rockTones[rock]
  const slab = r(8) < flat
  const size = (least + (most - least) * Math.pow(r(4), 1.9))
  const thick = slab ? 0.2 + 0.2 * r(11) : 0.58 + 0.38 * r(11)
  const tint = color(tones[Math.floor(r(5) * tones.length)]).multiplyScalar(0.88 + 0.2 * r(6))
  if (wet) tint.lerp(wetted.clone().multiply(tint), wet)
  return { x, z, y: ground + size * thick * 0.12 + 0.16 * r(7) * size, size, shape: slab ? blocks + Math.floor(r(12) * flags) : Math.floor(r(12) * blocks), turn: r(9) * Math.PI * 2, lean: slab ? 0.36 * (r(10) - 0.5) : 0.75 * (r(10) - 0.5) + 0.2, flat: thick, tint }
}
/** The stones of one slice: from the top of the slope down into the water, larger and smaller, each its own way up. */
function tumble(stones: Stone[], s: Stretch, one: Slice, blend?: Blend) {
  const rock = s.rock ?? 'gray'
  const { gap, damp } = sizes[rock]
  const wide = width(lerp(one.p0, one.p1, 0.5), lerp(one.q0, one.q1, 0.5))
  const long = width(one.p0, one.p1)
  // The first of them lie drowned, and here and there one that rolled farther comes up through the water.
  const lies = awash(s, wide)
  const drowned = lies || 1.3
  const rows = Math.ceil((wide + drowned + 0.1) / gap),
    each = Math.max(1, Math.round(long / gap))
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < each; i++) {
      const r = (k: number) => chance(one.id * 7 + j, i, 40 + k)
      const u = -drowned + (j + 0.2 + 0.6 * r(1)) * gap
      if (u < 0 && r(2) < (lies ? 0.5 * (-u / drowned) ** 3 : 0.2 + 0.6 * (-u / drowned))) continue
      // The upper edge of a bank is no ruled line: some of the last stones are missing.
      if (u > wide - (s.foot ? 0.12 : 0.1) || (!s.foot && u > wide - gap && r(2) < 0.4)) continue
      const t = u / (wide || 1)
      const v = (i + 0.12 + 0.76 * r(3)) / each
      const p = lerp(lerp(one.p0, one.p1, v), lerp(one.q0, one.q1, v), t)
      const ground = t < 0 ? (lies ? waterLevel - 0.02 - 0.16 * (-u / drowned) ** 2 : waterLevel - 0.1 + 0.22 * u) : rise('riprap', Math.min(1, t), one.berm, s.foot, rock)
      stones.push(stone(blend && r(13) < blend.odds ? blend.rock : rock, p[0], p[1], ground, r, Math.max(0, Math.min(1, 1.1 - t / damp + 0.9 * (r(14) - 0.5)))))
    }
}
/** The strip of concrete along the top of a slope of rock: the cap of a low wall, whose face shows above the stones, with a joint every so often. */
function topping(skin: Skin, one: Slice, s: Stretch, id: number, joined = false) {
  const wide = s.strip!
  const inn = (p: XY, q: XY, by: number): XY => lerp(p, q, 1 + by / width(p, q))
  const tone = color('#d3cbb9').multiplyScalar(0.95 + 0.08 * chance(id, 1, 51))
  const side = tone.clone().multiplyScalar(0.74),
    foot = color(concrete.damp)
  const [a, b, c, d] = [inn(one.p0, one.q0, -0.05), inn(one.p1, one.q1, -0.05), inn(one.p1, one.q1, wide), inn(one.p0, one.q0, wide)]
  const y = lawn + 0.09,
    low = (s.foot ? rise('riprap', 1, 0, s.foot) : lawn) - 0.35
  const made = number('concrete')
  skin.quad([[a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]]], [tone, tone, tone, tone], made)
  skin.quad([[a[0], y, a[1]], [b[0], y, b[1]], [b[0], low, b[1]], [a[0], low, a[1]]], [side, side, foot, foot], made, [one.p0[0] - one.q0[0], 0, one.p0[1] - one.q0[1]])
  if (!joined) return
  const share = Math.min(1, 0.05 / width(a, b))
  const [e, f] = [lerp(a, b, share), lerp(d, c, share)]
  skin.quad([[a[0], y + 0.005, a[1]], [e[0], y + 0.005, e[1]], [f[0], y + 0.005, f[1]], [d[0], y + 0.005, d[1]]], [joint, joint, joint, joint], made)
}

// What lies in the shallows -------------------------------------------------------------------------------------------------

/** In place of an amount of weed: a patch of bare ground, whose edge is lost in the grass. */
const ragged = -1
/** What shows through the water along a shore, as a film on it: the sand of the bottom, weed and drowned stones, the shade under mangroves. Bare ground on the lawn is one too. */
class Film {
  private places: number[] = []
  private tones: number[] = []
  private weeds: number[] = []
  /** Four corners in order round it, the tone and the strength of each, and how much of it is weed: one figure, or one for each corner. */
  quad(at: XY[], tones: [T.Color, number][], weed: number | number[] = 0, y = waterLevel + 0.012) {
    // Wound to face up whichever way round the corners come.
    const up = (at[1][0] - at[0][0]) * (at[2][1] - at[0][1]) - (at[1][1] - at[0][1]) * (at[2][0] - at[0][0]) < 0
    for (const k of up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
      this.places.push(at[k][0], y, at[k][1])
      this.tones.push(tones[k][0].r, tones[k][0].g, tones[k][0].b, tones[k][1])
      this.weeds.push(typeof weed === 'number' ? weed : weed[k])
    }
  }
  geometry() {
    if (!this.places.length) return undefined
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.places, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.places.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.tones, 4))
    g.setAttribute('weed', new T.Float32BufferAttribute(this.weeds, 1))
    return g
  }
}
/** The dark at the foot of a wall, of weed and its own shade, and the shade under mangroves: how far out from the line, in meters, the tone there and how much of the water it hides. */
const footing: Partial<Record<Kind, [out: number, tone: string, much: number][]>> = {
  mangrove: [[-0.8, '#23261a', 0.9], [0.8, '#2a2d1e', 0.7], [1.7, '#32351f', 0.35], [3.2, '#3a3b20', 0]],
  seawall: [[-0.05, '#22261f', 0.5], [0.35, '#272b22', 0.32], [1.2, '#2d3227', 0]],
}
function shade(film: Film, kind: Kind, [a, b]: [XY, XY], [oa, ob]: [XY, XY], [fa, fb]: [number, number] = [1, 1]) {
  const rows = footing[kind]!
  const at = (p: XY, o: XY, d: number): XY => [p[0] + o[0] * d, p[1] + o[1] * d]
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[d0, t0, m0], [d1, t1, m1]] = [rows[i], rows[i + 1]]
    const [c0, c1] = [color(t0), color(t1)]
    film.quad([at(a, oa, d0), at(b, ob, d0), at(b, ob, d1), at(a, oa, d1)], [[c0, m0 * fa], [c0, m0 * fb], [c1, m1 * fb], [c1, m1 * fa]])
  }
}
const seaward = (p: XY, q: XY): XY => [(p[0] - q[0]) / width(p, q), (p[1] - q[1]) / width(p, q)]
/** Where one kind of shore gives way to another, its shade thins out over the last few meters. */
const fading = (one: Slice, long: number): [number, number] => ([one.far0, one.far0 + width(one.p0, one.p1)].map((d) => Math.max(0, Math.min(1, d / 3.5, (long - d) / 3.5))) as [number, number])

/** How much stronger the sand of the bottom shows on the map than it was read, whose deep water is lighter and bluer than the photograph's. */
const shown = 1.12
/**
 * The bottom off a stretch as the aerial shows it, between two of the places it was read at: at each distance the sand's own tone, as
 * light as it was there, and the weed over it. Where another shore comes near, a place is read only so far, and what it shows thins
 * out a little beyond, over what the other shore shows. From afar every second distance will do (`every`).
 */
function bottomed(film: Film, { tone }: Bottom, a: Bottom['parts'][number][number], b: Bottom['parts'][number][number], [fa, fb]: [number, number], every = 1) {
  const far = reaches.length
  const look = (p: typeof a, k: number, fade: number): { at: XY; look: [T.Color, number]; weed: number } => {
    const n = p.sand.length
    const last = k >= n || k === far - 1
    const i = Math.min(k, n - 1)
    const d = k < 0 ? -1.2 : k >= n ? Math.min(reaches[n - 1] * 1.45, reaches[n]) : reaches[k]
    const q = Math.max(0, i)
    const ends = p.ends ?? n
    const short = Math.max(0, Math.min(1, (ends - i) / Math.min(3.4, Math.max(1, ends))))
    const [from, more] = k >= 0 && p.spots ? [p.spots[i], d - reaches[i]] : [p.at, d]
    return { at: [from[0] + p.out[0] * more, from[1] + p.out[1] * more], look: [color(p.tone ?? tone).multiplyScalar(shown * Math.max(0.72, Math.min(1.5, 0.55 + 0.9 * p.light[q]))), last ? 0 : Math.min(0.94, p.sand[q] * 1.05) * fade * short], weed: last ? 0 : p.weed[q] * fade * short }
  }
  const rows = [-1, ...reaches.map((_, k) => k).filter((k) => !(k % every) || k === far - 1)]
  for (let i = 0; i + 1 < rows.length; i++) {
    if (rows[i] >= Math.max(a.sand.length, b.sand.length)) break
    const four = [look(a, rows[i], fa), look(b, rows[i], fb), look(b, rows[i + 1], fb), look(a, rows[i + 1], fa)]
    if (four.every((v) => v.look[1] < 0.02 && v.weed < 0.06)) continue
    film.quad(four.map((v) => v.at), four.map((v) => v.look), four.map((v) => v.weed))
  }
}
/** A patch of bare ground: whole in its middle, and lost in the grass toward its outline. */
function bald(film: Film, ring: XY[], tone: T.Color) {
  const n = ring.length
  let [size, round] = [0, 0]
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % n]
    size += (p[0] * q[1] - q[0] * p[1]) / 2
    round += width(p, q)
  })
  const by = Math.min(1.6, (1.1 * Math.abs(size)) / round) * Math.sign(size)
  const inner = offsets(ring, true).map((o, i): XY => [ring[i][0] + o[0] * by, ring[i][1] + o[1] * by])
  const y = lawn + 0.024
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(inner.map(([x, z]) => new T.Vector2(x, z)), [])) film.quad([inner[i], inner[j], inner[k], inner[k]], [[tone, 1], [tone, 1], [tone, 1], [tone, 1]], ragged, y)
  ring.forEach((p, i) => film.quad([inner[i], inner[(i + 1) % n], ring[(i + 1) % n], p], [[tone, 1], [tone, 1], [tone, 0], [tone, 0]], ragged, y))
}

/** A bed of seagrass on the bottom: thick in its middle, and lost in the sand toward its outline. */
function meadow(film: Film, ring: XY[]) {
  const n = ring.length
  let [size, round] = [0, 0]
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % n]
    size += (p[0] * q[1] - q[0] * p[1]) / 2
    round += width(p, q)
  })
  const by = Math.min(4.5, (1.1 * Math.abs(size)) / round) * Math.sign(size)
  const inner = offsets(ring, true).map((o, i): XY => [ring[i][0] + o[0] * by, ring[i][1] + o[1] * by])
  const tone = color('#2c3a2a')
  const y = waterLevel + 0.014
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(inner.map(([x, z]) => new T.Vector2(x, z)), [])) film.quad([inner[i], inner[j], inner[k], inner[k]], [[tone, 0.34], [tone, 0.34], [tone, 0.34], [tone, 0.34]], 0.3, y)
  ring.forEach((p, i) => film.quad([inner[i], inner[(i + 1) % n], ring[(i + 1) % n], p], [[tone, 0.34], [tone, 0.34], [tone, 0], [tone, 0]], [0.3, 0.3, 0, 0], y))
}

/** The film's own stuff: weed and drowned stones in clumps, thicker or thinner, over sand that is nearly even. */
function drownedStuff() {
  const material = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float weed; varying float weedy; varying vec3 rockAt;').replace('#include <project_vertex>', '#include <project_vertex>\n weedy = weed; rockAt = (modelMatrix * vec4(position, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying float weedy;\n${grit}`).replace(
      '#include <color_fragment>',
      /* glsl */ `#include <color_fragment>
  {
    float wide_ = max(length(dFdx(rockAt.xz)), length(dFdy(rockAt.xz)));
    float clumps = 0.34 * rockNoise(rockAt * 0.55) + 0.34 * rockNoise(rockAt * 1.7 + 3.0) + 0.2 * rockNoise(rockAt * 4.3) + 0.12 * rockNoise(rockAt * 9.0);
    if (weedy < -0.5) {
      // Bare ground: its edge breaks up among the grass.
      diffuseColor.a = smoothstep(0.34, 0.7, diffuseColor.a + 1.5 * (clumps - 0.5));
      diffuseColor.rgb *= 0.9 + 0.2 * clumps;
    } else {
      // So much of the bottom lies under weed: the clumps that stand out of the noise by that share, or, past telling them apart, that share of its tone.
      float level = mix(0.36, 0.7, weedy);
      float weeds = mix(smoothstep(level + 0.09, level - 0.09, clumps), weedy, smoothstep(0.4, 1.5, wide_)) * smoothstep(0.02, 0.2, weedy);
      vec3 dark = vec3(0.075, 0.074, 0.036) * (0.6 + 0.9 * rockNoise(rockAt * 3.3));
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.95 + 0.1 * rockNoise(rockAt * 0.45)), dark, weeds * 0.82);
      diffuseColor.a = max(diffuseColor.a, weeds * 0.74);
    }
  }`,
    )
  }
  material.customProgramCacheKey = () => 'atlas-shore-drowned'
  return material
}

/** How many forms of stone there are: blocks, and flat slabs. */
const blocks = 4,
  flags = 3,
  shapes = blocks + flags
/** A broken slab: a flat piece of four to six corners with a level top, its lower edge a little out. Lying on others, it has no underside. */
export function flagForm(seed: number) {
  const n = 4 + (seed % 3)
  const places: number[] = [],
    normals: number[] = []
  const rim = Array.from({ length: n }, (_, i) => {
    const turn = ((i + 0.55 * (chance(seed, i, 65) - 0.5)) / n) * Math.PI * 2
    const far = 0.46 + 0.14 * chance(seed, i, 66)
    return [Math.cos(turn) * far, Math.sin(turn) * far * 0.86, 0.42 + 0.12 * chance(seed, i, 67)]
  })
  const [ab, ac, m] = [new T.Vector3(), new T.Vector3(), new T.Vector3()]
  const three = (a: number[], b: number[], c: number[]) => {
    m.crossVectors(ab.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), ac.set(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize()
    for (const p of [a, b, c]) {
      places.push(...p)
      normals.push(m.x, m.y, m.z)
    }
  }
  for (let i = 0; i < n; i++) {
    const [[ax, az, ay], [bx, bz, by]] = [rim[i], rim[(i + 1) % n]]
    const [a, b, c, d] = [[ax, ay, az], [bx, by, bz], [bx * 1.05, -0.5, bz * 1.05], [ax * 1.05, -0.5, az * 1.05]]
    if (i > 0 && i + 1 < n) three([rim[0][0], rim[0][2], rim[0][1]], b, a)
    three(a, b, c)
    three(a, c, d)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(places, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  return g
}
/**
 * A broken stone: what a dozen points thrown into a flat box enclose, so that it has flat faces and edges as a blasted
 * rock has. The faces that look down are left out, for it lies on them. About a meter across.
 */
export function stoneForm(seed: number) {
  const points = Array.from({ length: 11 }, (_, i) => {
    const [a, b, c] = [chance(seed, i, 61), chance(seed, i, 62), chance(seed, i, 63)]
    // Drawn out toward the box, so that it is a block and not a ball.
    const push = (v: number) => Math.sign(v - 0.5) * Math.pow(Math.abs(v - 0.5) * 2, 0.55) * 0.5
    return new T.Vector3(push(a), push(b) * 0.8, push(c) * 0.86)
  })
  const places: number[] = [],
    normals: number[] = []
  const [ab, ac, n] = [new T.Vector3(), new T.Vector3(), new T.Vector3()]
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++)
      for (let k = j + 1; k < points.length; k++) {
        const [a, b, c] = [points[i], points[j], points[k]]
        n.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a)).normalize()
        const sides = points.filter((p) => p !== a && p !== b && p !== c).map((p) => n.dot(p) - n.dot(a))
        const turned = sides.every((v) => v <= 1e-9) ? 1 : sides.every((v) => v >= -1e-9) ? -1 : 0
        if (!turned || n.y * turned < -0.45) continue
        for (const p of turned > 0 ? [a, b, c] : [a, c, b]) {
          places.push(p.x, p.y, p.z)
          normals.push(n.x * turned, n.y * turned, n.z * turned)
        }
      }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(places, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  return g
}

/** A grain that hangs in the scene, for what is never twice the same. */
const grit = /* glsl */ `varying vec3 rockAt;
float rockHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float rockNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(rockHash(i), rockHash(i + vec3(1, 0, 0)), f.x), mix(rockHash(i + vec3(0, 1, 0)), rockHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(rockHash(i + vec3(0, 0, 1)), rockHash(i + vec3(1, 0, 1)), f.x), mix(rockHash(i + vec3(0, 1, 1)), rockHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`
/** Rock as it lies in the tide: its own tone, a little uneven, and under the tide line dark with weed. From afar (`heap`) a whole bank of it is one band, and its stones are a grain in that. */
function rocky(heap = false) {
  const material = new T.MeshLambertMaterial({ color: '#ffffff', ...(heap ? { vertexColors: true, side: T.DoubleSide } : {}) })
  material.onBeforeCompile = (shader) => {
    shadowed(shader)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 rockAt;').replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\n rockAt = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;\n#else\n rockAt = (modelMatrix * vec4(position, 1.0)).xyz;\n#endif')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${grit}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
  {
    float coarse = rockNoise(rockAt * 3.1), fineGrain = rockNoise(rockAt * 13.0);
    diffuseColor.rgb *= 0.84 + 0.2 * coarse + 0.12 * fineGrain;
    ${heap ? `// Stones and the dark between them, for as long as a pixel is smaller than one.
    float wide_ = max(length(dFdx(rockAt.xz)), length(dFdy(rockAt.xz)));
    float lie = 0.4 * rockNoise(rockAt * vec3(2.3, 0.3, 2.3)) + 0.6 * rockNoise(rockAt * vec3(5.1, 0.4, 5.1) + 7.0);
    diffuseColor.rgb *= mix(0.94, mix(0.62, 1.12, smoothstep(0.27, 0.6, lie)), 1.0 - smoothstep(0.16, 0.62, wide_));` : ''}
    float tide = 1.0 - smoothstep(${(waterLevel + 0.12).toFixed(2)}, ${(waterLevel + 0.52).toFixed(2)}, rockAt.y + 0.22 * (coarse - 0.5));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.052, 0.05, 0.026) * (0.7 + 0.7 * fineGrain), tide * 0.86);
  }`,
      )
  }
  material.customProgramCacheKey = () => 'atlas-shore-rock' + heap
  return material
}

// The shore put together ---------------------------------------------------------------------------------------------------

/** The side of a square of shore, in meters. */
const square = 120
/** A stone smaller than so many pixels is left to the pattern of the bed it lies on. */
const seen = 4.6

type Plot = { x: number; z: number; pieces: ((made: Made) => void)[]; group?: T.Group; stones?: { mesh: T.InstancedMesh; sizes: Float32Array }[] }

/** Today's land and its shore, or nothing where the record is missing. */
export function shoreToday() {
  if (!rings.length || !data) return undefined
  const group = new T.Group()
  group.name = 'Shore'

  // The land: one level sheet, with the same uneven tone over the grass as the old one.
  const every = 190
  const places: number[] = [],
    uv: number[] = [],
    normals: number[] = [],
    tones: number[] = []
  const green = color(earth.grass)
  for (const ring of rings) {
    const line = groundOf(ring)
    for (const three of stout(line.map(([x, z]) => [x, -z] as XY)))
      for (const i of three) {
        places.push(line[i][0], lawn, line[i][1])
        uv.push(line[i][0] / every, line[i][1] / every)
        normals.push(0, 1, 0)
        tones.push(green.r, green.g, green.b)
      }
  }
  const sheet = new T.BufferGeometry()
  sheet.setAttribute('position', new T.Float32BufferAttribute(places, 3))
  sheet.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  sheet.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  sheet.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  // The tone in the middle of the mottle the old land wears (geometry.ts), and not the mottle: the grass has light and dark enough of its own.
  const land = new T.Mesh(sheet, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, color: new T.Color(0.83, 0.838, 0.806) }))
  land.name = 'Land'
  // Everything else on the island lies on it, much of it no more than a hand higher.
  laidUnder(land.material, behind.land)
  land.receiveShadow = true
  land.renderOrder = 0.5
  group.add(land)

  const matt = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  const stony = rocky(),
    heaped = rocky(true)
  const forms = Array.from({ length: shapes }, (_, i) => (i < blocks ? stoneForm(i + 1) : flagForm(i + 1)))
  const below = drownedStuff()
  // The bare ground on the lawns lies a hand under the roads beside it. The film's offset grows with the tilt of the view, and drew it over them.
  const bared = drownedStuff()
  bared.polygonOffset = false
  const washed = (g: T.BufferGeometry, stuff = below) => {
    const m = new T.Mesh(g, stuff)
    m.name = 'Shallows'
    m.receiveShadow = true
    // After the bay, on which it lies.
    m.renderOrder = 1.1
    m.raycast = () => {}
    return m
  }

  // From afar: each kind of shore as a band, the wall as its cap and its face.
  const whole = new Skin(),
    banks = new Skin(),
    around = new Film()
  const plots = new Map<string, Plot>()
  const give = (x: number, z: number, piece: (made: Made) => void) => {
    const [i, j] = [Math.floor(x / square), Math.floor(z / square)]
    const key = i + ':' + j
    let plot = plots.get(key)
    if (!plot) plots.set(key, (plot = { x: (i + 0.5) * square, z: (j + 0.5) * square, pieces: [] }))
    plot.pieces.push(piece)
  }
  const blunt = (c: T.Color) => [c, c, c, c]
  for (const ring of rings)
    ring.stretches.forEach((s, k) => {
      const count = ring.stretches.length
      const [before, after] = [ring.stretches[(k + count - 1) % count], ring.stretches[(k + 1) % count]]
      const { bottom } = s
      if (bottom) {
        const { parts } = bottom
        parts.forEach((part, n) => {
          // At either end of the stretch it goes on into its neighbor's, or thins out where that has none.
          const meets = (i: number) => (i === 0 && !(n === 0 && near(part[0], before.bottom?.parts.at(-1)?.at(-1)))) || (i === part.length - 1 && !(n === parts.length - 1 && near(part[i], after.bottom?.parts[0]?.[0]))) ? 0 : 1
          for (let i = 0; i + 1 < part.length; i++) give((part[i].at[0] + part[i + 1].at[0]) / 2, (part[i].at[1] + part[i + 1].at[1]) / 2, ({ film }) => bottomed(film, bottom, part[i], part[i + 1], [meets(i), meets(i + 1)]))
          for (let i = 0; i + 1 < part.length; ) {
            const j = Math.min(part.length - 1, i + 2)
            bottomed(around, bottom, part[i], part[j], [meets(i), meets(j)], 2)
            i = j
          }
        })
      }
      if (s.kind === 'seawall') {
        const all = panels(ring, s)
        for (const p of all)
          give((p.from[0] + p.to[0]) / 2, (p.from[1] + p.to[1]) / 2, ({ skin, film }) => {
            wall(skin, p)
            shade(film, 'seawall', [p.from, p.to], [[-p.in0[0], -p.in0[1]], [-p.in1[0], -p.in1[1]]])
          })
        // From afar as many panels as lie in one line are one.
        for (let i = 0; i < all.length; ) {
          let j = i
          while (j + 1 < all.length && all[j + 1].tone.equals(all[i].tone) === false && j - i < 5 && all[j].in1 !== undefined && Math.abs(all[j + 1].in0[0] - all[i].in1[0]) + Math.abs(all[j + 1].in0[1] - all[i].in1[1]) < 0.02) j++
          const [a, b] = [all[i], all[j]]
          const at = (q: XY, inn: XY, by: number, y: number): P => [q[0] + inn[0] * by, y, q[1] + inn[1] * by]
          const out: P = [-(a.in0[0] + b.in1[0]), 0, -(a.in0[1] + b.in1[1])]
          const cap = all[Math.floor((i + j) / 2)].tone
          whole.quad([at(a.from, a.in0, -0.09, lip), at(b.to, b.in1, -0.09, lip), at(b.to, b.in1, a.wide, lip), at(a.from, a.in0, a.wide, lip)], blunt(cap), number('concrete'))
          const face = color(concrete.face).lerp(cap, 0.3)
          whole.quad([at(a.from, a.in0, 0, lip), at(b.to, b.in1, 0, lip), at(b.to, b.in1, 0, waterLevel - 0.05), at(a.from, a.in0, 0, waterLevel - 0.05)], [face, face, damp, damp], number('concrete'), out)
          i = j + 1
        }
        return
      }
      const list = slices(ring, s)
      const [first, last] = [list[0], list[list.length - 1]]
      const reach = last.far0 + width(last.p0, last.p1)
      if (!before.top) give(...first.p0, ({ skin }) => wing(skin, first.p0, first.q0, s, first.berm))
      if (!after.top) give(...last.p1, ({ skin }) => wing(skin, last.p1, last.q1, s, last.berm))
      list.forEach((one, i) => {
        const next = list[i + 1]?.id ?? one.id + 1
        give((one.p0[0] + one.p1[0]) / 2, (one.p0[1] + one.p1[1]) / 2, ({ skin, bank, stones, film }) => {
          slope(s.kind === 'riprap' ? bank : skin, s, one, next)
          if (s.kind === 'mangrove') shade(film, 'mangrove', [one.p0, one.p1], [seaward(one.p0, one.q0), seaward(one.p1, one.q1)], fading(one, reach))
          if (s.kind === 'riprap') {
            const met = one.far0 < reach / 2 ? { by: before, d: one.far0 } : { by: after, d: reach - one.far0 }
            tumble(stones, s, one, met.by.kind === 'riprap' && met.d < 6 ? { rock: met.by.rock ?? 'gray', odds: 0.5 * (1 - met.d / 6) } : undefined)
          }
          if (s.strip) topping(skin, one, s, Math.floor(one.far0 / 6), !i || Math.floor(one.far0 / 6) !== Math.floor(list[i - 1].far0 / 6))
          if (s.kind === 'beach') {
            if (Math.max(one.sand0, one.sand1) > Math.hypot(one.q0[0] - one.p0[0], one.q0[1] - one.p0[1]) + 0.4) strand(skin, film, one, list[i + 1]?.far0 ?? reach)
            wrack(skin, one)
          }
        })
      })
      slices(ring, s, 7).forEach((one, i, all) => {
        const tone = (hex: string) => color(hex)
        const at = (p: XY, q: XY, t: number): P => [p[0] + (q[0] - p[0]) * t, t < 0 ? (lies && t > -lies * 0.9 ? waterLevel + 0.05 : under) : rise(s.kind, t, one.berm, s.foot, s.rock), p[1] + (q[1] - p[1]) * t]
        const { stones } = rockTones[s.rock ?? 'gray']
        const mid = s.kind === 'riprap' ? tone(stones[0]).lerp(tone(stones[1]), chance(one.id, 1, 71)) : s.kind === 'beach' ? tone(sandTones.dry) : s.kind === 'ramp' ? tone('#bdb7a8') : tone(s.kind === 'mangrove' ? mud : '#857a5c')
        const low = s.kind === 'riprap' ? mid.clone().lerp(wetted.clone().multiply(mid), 0.8) : tone(s.kind === 'beach' ? sandTones.wet : '#4a443a')
        const lies = s.kind === 'riprap' ? awash(s, width(one.p0, one.q0)) / width(one.p0, one.q0) : 0
        const rows: [t: number, c: T.Color][] = [...(lies ? [[-lies, low], [-lies * 0.8, low]] as [number, T.Color][] : [[-0.1, low]] as [number, T.Color][]), [s.kind === 'beach' ? 0.05 : 0.08, low], [s.kind === 'beach' ? 0.3 : s.kind === 'riprap' ? sizes[s.rock ?? 'gray'].damp : 0.26, mid], ...(one.berm > 0.3 || s.rock === 'cobble' ? [[0.52, mid] as [number, T.Color]] : []), [1, mid]]
        for (let r = 0; r + 1 < rows.length; r++) {
          const [[a, ca], [b, cb]] = [rows[r], rows[r + 1]]
          ;(s.kind === 'riprap' ? banks : whole).quad([at(one.p0, one.q0, a), at(one.p1, one.q1, a), at(one.p1, one.q1, b), at(one.p0, one.q0, b)], [ca, ca, cb, cb], number(finishes[s.kind as 'beach']))
        }
        if (s.strip) topping(whole, one, s, one.id)
        if (s.kind === 'mangrove') shade(around, 'mangrove', [one.p0, one.p1], [seaward(one.p0, one.q0), seaward(one.p1, one.q1)], fading(one, reach))
        if (s.kind === 'beach') strand(whole, around, one, all[i + 1]?.far0 ?? reach)
      })
    })
  // Bare ground among the grass, and the litter under the mangroves at the head of a canal, over the lawn's level.
  const patches = new Film()
  // What a color read off the aerial loses, so that under the map's warmer light the patch is to the road beside it as it is there.
  const worn = new T.Color(0.9, 0.94, 0.91)
  for (const { p, c } of data.washed) {
    const ring = pairs(p, 10)
    bald(patches, ring, color('#' + c).multiply(worn))
  }
  // Seagrass off the shore, in the wide view and in the near one.
  for (const flat of data.meadows ?? []) {
    const ring = pairs(flat, 10)
    meadow(around, ring)
    give(...ring[0], ({ film }) => meadow(film, ring))
  }
  // The cap of a wall that goes on over the land, level with the lawn or nearly.
  for (const { p, w } of data.ledges) {
    const line = pairs(p, 10)
    const ways = offsets(line, false)
    const pale = color(concrete.cap)
    const draw = (skin: Skin) => {
      for (let i = 0; i + 1 < line.length; i++) {
        const at = (k: number, side: number, y: number): P => [line[k][0] + (ways[k][0] * side * w) / 20, y, line[k][1] + (ways[k][1] * side * w) / 20]
        skin.quad([at(i, -1, lip), at(i + 1, -1, lip), at(i + 1, 1, lip), at(i, 1, lip)], blunt(pale), number('concrete'))
        for (const side of [-1, 1]) skin.quad([at(i, side, lip), at(i + 1, side, lip), at(i + 1, side, lawn - 0.05), at(i, side, lawn - 0.05)], [pale, pale, damp, damp], number('concrete'), [ways[i][0] * side, 0, ways[i][1] * side])
      }
    }
    draw(whole)
    give(...line[0], ({ skin }) => draw(skin))
  }
  for (let i = 0; i < data.oats.length; i += 4) {
    const [x, z, wide, high] = data.oats.slice(i, i + 4).map((v) => v / 10)
    oats(whole, x, z, wide, high, false)
    give(x, z, ({ skin }) => oats(skin, x, z, wide, high, true))
  }
  // Rock heaped up by itself in the water.
  for (const { p, h, r } of data.rocks) {
    // Its outline rounded off, and its back, along the middle of it.
    let ring = pairs(p, 10)
    for (let k = 0; k < 2; k++) ring = ring.flatMap((a, i) => [lerp(a, ring[(i + 1) % ring.length], 0.25), lerp(a, ring[(i + 1) % ring.length], 0.75)])
    const n = ring.length
    const [x, z] = [0, 1].map((k) => ring.reduce((sum, q) => sum + q[k], 0) / n)
    const [xx, xz, zz] = ring.reduce(([a, b, c], q) => [a + (q[0] - x) ** 2, b + (q[0] - x) * (q[1] - z), c + (q[1] - z) ** 2], [0, 0, 0])
    const turn = 0.5 * Math.atan2(2 * xz, xx - zz)
    const [ux, uz] = [Math.cos(turn), Math.sin(turn)]
    const across_ = Math.max(...ring.map((q) => Math.abs((q[1] - z) * ux - (q[0] - x) * uz)))
    const half = Math.max(0, Math.max(...ring.map((q) => Math.abs((q[0] - x) * ux + (q[1] - z) * uz))) - across_)
    const spine = (q: XY): XY => {
      const t = Math.max(-half, Math.min(half, (q[0] - x) * ux + (q[1] - z) * uz))
      return [x + ux * t, z + uz * t]
    }
    const high = Math.min(1.2, h / 10)
    const up = (t: number) => waterLevel - 0.15 + (high - 0.1) * (1 - (1 - Math.min(1, Math.max(0, t))) ** 1.7)
    const rock = rockKinds[r]
    const { stones: tones } = rockTones[rock]
    const steps = [0, 0.35, 0.7, 1]
    const mound = (skin: Skin, dim: number) =>
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % n]
        const [c, d] = [spine(a), spine(b)]
        for (let k = 0; k + 1 < steps.length; k++) {
          const at = (p: XY, q: XY, t: number): P => [p[0] + (q[0] - p[0]) * t, up(t), p[1] + (q[1] - p[1]) * t]
          const tone = color(tones[(i + k) % tones.length]).multiplyScalar(dim)
          skin.quad([at(a, c, steps[k]), at(b, d, steps[k]), at(b, d, steps[k + 1]), at(a, c, steps[k + 1])], blunt(tone), number('gravel'))
        }
      })
    mound(banks, 0.95)
    give(x, z, ({ bank, stones }) => {
      mound(bank, 0.62)
      // Stones all over it, close together, and a few that rolled off.
      const gap = 0.54
      const [west, east] = [Math.min(...ring.map((q) => q[0])) - 0.5, Math.max(...ring.map((q) => q[0])) + 0.5]
      const [north, south] = [Math.min(...ring.map((q) => q[1])) - 0.5, Math.max(...ring.map((q) => q[1])) + 0.5]
      for (let j = 0; north + j * gap < south; j++)
        for (let i = 0; west + i * gap < east; i++) {
          const v = (q: number) => chance(i + 311 * r, j, q + 81)
          const q: XY = [west + (i + 0.15 + 0.7 * v(1)) * gap, north + (j + 0.15 + 0.7 * v(2)) * gap]
          const edge = Math.min(...ring.map((a, k) => reachTo(q, a, ring[(k + 1) % n])))
          const inside = within(q, ring)
          if (!inside && (edge > 0.7 || v(3) < 0.6)) continue
          const far = width(q, spine(q))
          stones.push(stone(rock, q[0], q[1], inside ? up(edge / (edge + far)) - 0.02 : waterLevel - 0.12, (k) => v(k + 10), inside ? Math.max(0, 1 - edge / (0.9 + 0.8 * v(4))) : 1))
        }
    })
  }

  // Drains, half sunk in the rock or the sand, and the fences that go out into the water: posts with a rail and wire between.
  const plain = (skin: Skin, ends: [XY, number][], half: number, hex: string, made: Finish, thick = half) => {
    const c = color(hex),
      shade = c.clone().multiplyScalar(0.7)
    for (let i = 0; i + 1 < ends.length; i++) {
      const [[a, y0], [b, y1]] = [ends[i], ends[i + 1]]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const [ux, uz] = [(-(b[1] - a[1]) / l) * half, ((b[0] - a[0]) / l) * half]
      const at = (p: XY, y: number, k: number, up: number): P => [p[0] + ux * k, y + up * thick, p[1] + uz * k]
      for (const [[k0, h0], [k1, h1]] of [[[-1, -0.4], [-0.62, 0.62]], [[-0.62, 0.62], [0.62, 0.62]], [[0.62, 0.62], [1, -0.4]]]) skin.quad([at(a, y0, k0, h0), at(b, y1, k0, h0), at(b, y1, k1, h1), at(a, y0, k1, h1)], [h0 < 0 ? shade : c, h0 < 0 ? shade : c, h1 < 0 ? shade : c, h1 < 0 ? shade : c], number(made), [ux * (k0 + k1), h0 + h1 + 0.2, uz * (k0 + k1)])
    }
  }
  for (const { p, w } of data.pipes) {
    const [from, to] = pairs(p, 10)
    give(...from, ({ skin }) => plain(skin, [[from, slopeAt(...from) ?? 0], [to, waterLevel + w / 40]], w / 20, '#8d877a', 'concrete'))
  }
  for (const { p, h } of data.fences) {
    const line = pairs(p, 10)
    const top = waterLevel + h / 10
    line.slice(0, -1).forEach((a, i) => {
      const b = line[i + 1]
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.4))
      give(...lerp(a, b, 0.5), ({ skin }) => {
        plain(skin, [[a, top - 0.06], [b, top - 0.06]], 0.04, '#8c8672', 'wood')
        for (let k = 0; k <= n; k++) {
          const [x, z] = lerp(a, b, k / n)
          const c = color(k % 3 ? '#7d745f' : '#6c6452')
          for (const [i0, j0, i1, j1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) skin.quad([[x + i0 * 0.07, under, z + j0 * 0.07], [x + i1 * 0.07, under, z + j1 * 0.07], [x + i1 * 0.07, top + 0.1, z + j1 * 0.07], [x + i0 * 0.07, top + 0.1, z + j0 * 0.07]], [weed, weed, c, c], number('wood'), [i0 + i1, 0, j0 + j1])
          skin.quad([[x - 0.07, top + 0.1, z - 0.07], [x + 0.07, top + 0.1, z - 0.07], [x + 0.07, top + 0.1, z + 0.07], [x - 0.07, top + 0.1, z + 0.07]], [c, c, c, c], number('wood'))
        }
      })
    })
  }
  // The flat of the old seaplane ramp: one sheet of concrete, over the end of the road, with its joints.
  data.slabs.forEach(({ p, j: [over, along] }, n) => {
    const ring = pairs(p, 10)
    const y = lawn + 0.152 - n * 0.004
    const [pale, dark] = [color(n ? '#e4decf' : '#dad4c5'), color('#8f897a')]
    const draw = (skin: Skin) => {
      for (const [i, j, k] of T.ShapeUtils.triangulateShape(ring.map(([x, z]) => new T.Vector2(x, z)), [])) {
        const [a, b, c] = [ring[i], ring[j], ring[k]].map(([x, z]): P => [x, y, z])
        skin.tri(a, b, c, pale, pale, pale, number('concrete'))
      }
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length]
        skin.quad([[a[0], y, a[1]], [b[0], y, b[1]], [b[0], lawn - 0.1, b[1]], [a[0], lawn - 0.1, a[1]]], [dark, dark, dark, dark], number('concrete'), [0, 0, 0])
      })
      // The joints, between the same shares of its two long and its two short sides.
      const [a, b, c] = ring,
        d = ring[ring.length - 1]
      for (const [p, q, n] of [[[a, d], [b, c], along], [[a, b], [d, c], over]] as [XY[], XY[], number][])
        for (let k = 1; k < n; k++) {
          const [u, v] = [lerp(p[0], p[1], k / n), lerp(q[0], q[1], k / n)]
          const [nx, nz] = [(-(v[1] - u[1]) / width(u, v)) * 0.055, ((v[0] - u[0]) / width(u, v)) * 0.055]
          skin.quad([[u[0] - nx, y + 0.02, u[1] - nz], [v[0] - nx, y + 0.02, v[1] - nz], [v[0] + nx, y + 0.02, v[1] + nz], [u[0] + nx, y + 0.02, u[1] + nz]], [dark, dark, dark, dark], number('concrete'))
        }
    }
    draw(whole)
    give(...ring[0], ({ skin }) => draw(skin))
  })
  // Slabs of concrete behind the strip at the airport, poured where the ground washed out.
  for (const flat of data.pads) {
    const [from, to] = pairs(flat, 10)
    const near = nearestTop(from, to)
    for (let i = 0; i + 1 < near.length; i++) {
      const [[a, ain], [b, bin]] = [near[i], near[i + 1]]
      const tone = color('#e9e1d6').multiplyScalar(0.95 + 0.07 * chance(Math.round(a[0] * 10), Math.round(a[1] * 10), 91))
      give(...a, ({ skin }) => skin.quad([[a[0] + ain[0] * 0.65, lawn + 0.045, a[1] + ain[1] * 0.65], [b[0] + bin[0] * 0.65, lawn + 0.045, b[1] + bin[1] * 0.65], [b[0] + bin[0] * 1.9, lawn + 0.045, b[1] + bin[1] * 1.9], [a[0] + ain[0] * 1.9, lawn + 0.045, a[1] + ain[1] * 1.9]], [tone, tone, tone, tone], number('concrete')))
    }
  }

  const far = new T.Mesh(whole.geometry(), matt)
  far.name = 'Shore from afar'
  far.receiveShadow = true
  far.renderOrder = 0.45
  far.raycast = () => {}
  const rocks = new T.Mesh(banks.geometry(), heaped)
  rocks.name = 'Rocks from afar'
  rocks.receiveShadow = true
  rocks.renderOrder = 0.44
  rocks.raycast = () => {}
  far.add(rocks)
  const fringe = around.geometry()
  if (fringe) far.add(washed(fringe))
  const bare = patches.geometry()
  if (bare) group.add(washed(bare, bared))
  group.add(far)

  /** Makes a square of the shore, a step at a time: its skin, and its stones, the largest first. */
  function* raise(plot: Plot): Steps {
    const made: Made = { skin: new Skin(), bank: new Skin(), stones: [], film: new Film() }
    for (const piece of plot.pieces.splice(0)) {
      piece(made)
      yield
    }
    const g = new T.Group()
    const m = new T.Mesh(made.skin.geometry(), matt)
    m.name = 'Shore'
    m.receiveShadow = true
    m.renderOrder = 0.45
    m.raycast = () => {}
    g.add(m)
    if (made.bank.count) {
      const bank = new T.Mesh(made.bank.geometry(), heaped)
      bank.name = 'Bed'
      bank.receiveShadow = true
      bank.renderOrder = 0.44
      bank.raycast = () => {}
      g.add(bank)
    }
    const wash = made.film.geometry()
    if (wash) g.add(washed(wash))
    yield
    const stones: NonNullable<Plot['stones']> = []
    const [at, turn, scale, where] = [new T.Matrix4(), new T.Quaternion(), new T.Vector3(), new T.Vector3()]
    const euler = new T.Euler()
    for (const [shape, form] of forms.entries()) {
      const mine = made.stones.filter((s) => s.shape === shape).sort((a, b) => b.size - a.size)
      if (!mine.length) continue
      yield
      const mesh = new T.InstancedMesh(form, stony, mine.length)
      mine.forEach((s, i) => {
        turn.setFromEuler(euler.set(s.lean, s.turn, s.lean * 0.6, 'YXZ'))
        mesh.setMatrixAt(i, at.compose(where.set(s.x, s.y, s.z), turn, scale.set(s.size * 1.22, s.size * s.flat, s.size)))
        mesh.setColorAt(i, s.tint)
      })
      mesh.computeBoundingSphere()
      mesh.name = 'Rocks'
      mesh.receiveShadow = true
      mesh.renderOrder = 0.4
      mesh.raycast = () => {}
      g.add(mesh)
      stones.push({ mesh, sizes: Float32Array.from(mine, (s) => s.size) })
    }
    // All of it at once, for the next frame to show.
    g.visible = false
    plot.stones = stones
    group.add((plot.group = g))
  }
  // What the stones are drawn with is known before the first is made, so that its shader is ready when a view comes close.
  const primer = new T.InstancedMesh(forms[0], stony, 1)
  primer.visible = false
  primer.raycast = () => {}
  group.add(primer)

  let held = 0
  /** The squares the last view still wants, the nearest first, the one being made, and whether one was made since the last frame. */
  let queue: Plot[] = [],
    making: Steps | undefined,
    added = false
  return {
    group,
    land,
    far,
    /**
     * Draws the shore for a view: from afar as bands, and close to in full, where the squares it shows round `centre` are made
     * by `work`, if they were not yet: `waiting` says there are some. Without a frame all of them are made at once. A stone
     * smaller than `seen` pixels at `sharp` pixels to the meter is left out.
     */
    detail(close: boolean, sharp = Infinity, frame?: Frame, centre?: T.Vector3) {
      const wanted = (plot: Plot) => !frame || !centre || shades(frame, plot.x - centre.x, plot.z - centre.z, 3, square * 0.75)
      queue = !close
        ? []
        : [...plots.values()].filter((p) => !p.group && wanted(p)).sort((a, b) => (centre ? Math.hypot(a.x - centre.x, a.z - centre.z) - Math.hypot(b.x - centre.x, b.z - centre.z) : 0))
      if (!frame) {
        if (making) finish(making)
        making = undefined
        for (const plot of queue.splice(0)) {
          if (plot.group) continue
          finish(raise(plot))
          added = true
        }
      }
      const fuller = close && added
      if (close) added = false
      far.visible = !close || !!making || queue.length > 0
      // On the street a view has no scale, and all the stones are drawn: coming back from there is a change like any other.
      const wide = sharp / pixels.pixels
      const fewer = fuller || (wide !== held && !(Math.abs(wide / held - 1) <= 0.08))
      // From afar no stone is counted, so the last count stands for the scale it was made at.
      if (fewer && close) held = wide
      for (const { group: g, stones } of plots.values()) {
        if (!g) continue
        g.visible = close
        if (!close || !fewer) continue
        for (const { mesh, sizes: s } of stones!) {
          let [a, b] = [0, s.length]
          while (a < b) {
            const m = (a + b) >> 1
            if (s[m] * sharp >= seen * pixels.pixels) a = m + 1
            else b = m
          }
          mesh.count = a
          mesh.visible = a > 0
        }
      }
      return fuller
    },
    /** Takes the next step in making the squares the last view wants: `made` when one can be shown (workshop.ts). */
    work(): Step {
      if (!making) {
        let plot = queue.shift()
        while (plot?.group) plot = queue.shift()
        if (!plot) return
        making = raise(plot)
      }
      if (!making.next().done) return 'more'
      making = undefined
      added = true
      return 'made'
    },
    /** Whether the view last asked for takes in squares that are still to be made. */
    get waiting() {
      return !!making || queue.length > 0
    },
    dispose() {
      group.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose()
        if (o instanceof T.Mesh) o.geometry.dispose()
      })
      for (const form of forms) form.dispose()
      ;(land.material as T.MeshLambertMaterial).map?.dispose()
      ;(land.material as T.MeshLambertMaterial).dispose()
      matt.dispose()
      stony.dispose()
      heaped.dispose()
      below.dispose()
      bared.dispose()
    },
  }
}
