// The private docks behind the houses, today: decks and floats, boat lifts, and where the boats lay. Outlines, heights and the
// color of the boards were read (data/scene/docks-2026.json, scripts/scene/docks.py). What a dock is built of here, the width of
// its boards, how its piles stand, the beams and slings of a lift, a ladder, is the ordinary make of such a thing.
//
// marina.ts draws every deck as a plain slab with its boats, seen from any distance. In a close view the yards (yards.ts) add
// what is given here, square by square: the boards one by one, the piles, the lifts.
import packed from '../content/docks.generated.json'
import { chance } from './flora'
import { lawn, toned, type Kit } from './fences'
import { area, type P, type XY } from './sheet'
import { waterLevel } from './water'

type Packed = { decks: { r: number[]; o?: number[][]; h: number; c?: string; f?: 1 }[]; lifts: number[][]; boats: number[][]; piles?: number[][]; ashore?: number[][]; cleared?: number[][] }
const data = packed as unknown as Packed | null
/** A deck in scene meters: its outline, the wells in it, the level of its boards, their color, and whether it floats. */
export type Dock = { ring: XY[]; holes: XY[][]; top: number; tone: string; floats: boolean }
/** `turn` is the way the longer side runs, in radians from east toward south; `long` and `wide` are between its posts. */
export type Lift = { at: XY; turn: number; long: number; wide: number }
/** `turn` as marina.ts takes it: the bow points east at 0 and north at a quarter turn. */
export type Berth = { at: XY; turn: number; long: number; wide: number; raised: boolean }

/**
 * The scene keeps its water 1.4 m under its lawns the year round. On the day the lidar was flown it lay 1.8 m under them, so a
 * height over that water is drawn in the same proportion, and what is level with the lawns stays so.
 */
const tide = 1.8
export const over = (high: number) => waterLevel + high * ((lawn - waterLevel) / tide)
const pairs = (flat: number[]): XY[] => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2] / 100, flat[i * 2 + 1] / 100])
/** Weathered boards, where the photograph shows none. */
const gray = '#a79c8b'
export const docks: Dock[] = (data?.decks ?? []).map(({ r, o = [], h, c = gray, f }) => ({ ring: pairs(r), holes: o.map(pairs), top: f ? waterLevel + 0.42 : Math.min(over(h / 100), lawn + 0.12), tone: c, floats: !!f }))
export const lifts: Lift[] = (data?.lifts ?? []).map(([x, z, b, l, w]) => ({ at: [x / 100, z / 100], turn: ((b - 90) * Math.PI) / 180, long: l / 10, wide: w / 10 }))
export const berths: Berth[] = (data?.boats ?? []).map(([x, z, b, l, w, up]) => ({ at: [x / 100, z / 100], turn: ((90 - b) * Math.PI) / 180, long: l / 10, wide: w / 10, raised: !!up }))
/** The piles of a dock that is gone, or that a boat ties up to: where each stands and the level of its head. */
export const bare: { x: number; z: number; top: number }[] = (data?.piles ?? []).map(([x, z, h]) => ({ x: x / 100, z: z / 100, top: over(h / 100) }))
/** Boats that stand on their trailers beside a house or along the road at the south end: the middle, radians about the vertical as the harbor has them, the length, the color of the cover over her if she has one, and whether she is a keelboat with her mast up. */
export const ashore: { at: XY; turn: number; long: number; cover?: 'gray' | 'blue'; racer: boolean }[] = (data?.ashore ?? []).map(([x, z, bearing, long, how]) => ({ at: [x / 100, z / 100], turn: Math.PI / 2 - (bearing * Math.PI) / 180, long: long / 10, ...(how === 1 || how === 2 ? { cover: how === 1 ? 'gray' : 'blue' } : {}), racer: how === 3 }))
const cleared = (data?.cleared ?? []).map(pairs)
/** Whether a boat or a trailer of the photograph is gone: the lidar, two years later, shows the ground there bare or taken by other boats. */
export const gone = ([x, z]: XY) => cleared.some((ring) => ring.reduce((is, [bx, bz], i) => { const [ax, az] = ring.at(i - 1)!; return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !is : is }, false))
/** The level of the slings of a lift, and with them of a keel: about a step over the boards. */
export const slung = 0.62

/** The way most of an outline runs, and at right angles to it the way it reaches less far. */
function lie(ring: XY[]): XY {
  let [c, s] = [0, 0]
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
    const turn = Math.atan2(dz, dx) * 4
    c += Math.cos(turn) * (dx * dx + dz * dz)
    s += Math.sin(turn) * (dx * dx + dz * dz)
  })
  const turn = Math.atan2(s, c) / 4
  const u: XY = [Math.cos(turn), Math.sin(turn)]
  const span = (d: XY) => Math.max(...ring.map((p) => p[0] * d[0] + p[1] * d[1])) - Math.min(...ring.map((p) => p[0] * d[0] + p[1] * d[1]))
  const v: XY = [-u[1], u[0]]
  return span(u) >= span(v) ? u : v
}
/** The width of a board with the gap beside it. */
export const board = 0.15

/** Lays the boards of a deck across it, over the slab that marina.ts draws, and stands it on its piles. */
export function dock({ frame }: Kit, { ring, holes, top, tone, floats }: Dock) {
  const u = lie(ring),
    v: XY = [-u[1], u[0]]
  const flat = (p: XY): XY => [p[0] * u[0] + p[1] * u[1], p[0] * v[0] + p[1] * v[1]]
  const back = (s: number, t: number, y: number): P => [u[0] * s + v[0] * t, y, u[1] * s + v[1] * t]
  const rings = [ring, ...holes].map((r) => r.map(flat))
  const along = rings[0].map((p) => p[0])
  const [from, to] = [Math.min(...along), Math.max(...along)]
  const y = top + 0.012
  const n = Math.max(1, Math.round((to - from) / board))
  const wide = (to - from) / n
  for (let k = 0; k < n; k++) {
    const m = from + (k + 0.5) * wide
    const cuts = rings.flatMap((r) => r.flatMap((a, i) => {
      const b = r[(i + 1) % r.length]
      return a[0] > m === b[0] > m ? [] : [a[1] + ((b[1] - a[1]) * (m - a[0])) / (b[0] - a[0])]
    })).sort((a, b) => a - b)
    // No two boards have gone the same gray, and now and then one is newer than its neighbors.
    const own = chance(Math.round(m * 100), Math.round(rings[0][0][1] * 10), 31)
    const hex = toned(tone, own > 0.96 ? 0.14 : (own - 0.5) * 0.17)
    for (let i = 0; i + 1 < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > 0.05) frame.quad(back(m - wide / 2, cuts[i + 1], y), back(m + wide / 2, cuts[i + 1], y), back(m + wide / 2, cuts[i], y), back(m - wide / 2, cuts[i], y), hex)
  }
  // A plank on edge all round, and the piles just inside it: at the corners and no farther apart than three meters.
  const edge = toned(tone, -0.24)
  const turn = Math.sign(area(ring)) || 1
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (long < 0.4) return
    const way: XY = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    const out: XY = [way[1] * turn * 0.035, -way[0] * turn * 0.035]
    frame.quad([a[0] + out[0], top - 0.24, a[1] + out[1]], [b[0] + out[0], top - 0.24, b[1] + out[1]], [b[0] + out[0], top + 0.02, b[1] + out[1]], [a[0] + out[0], top + 0.02, a[1] + out[1]], edge)
    if (floats) return
    const steps = Math.max(1, Math.round(long / 3))
    for (let k = 0; k < steps; k++) {
      const t = (long * k) / steps
      const [x, z] = [a[0] + way[0] * (t + (k ? 0 : 0.14)) - out[0] * 4, a[1] + way[1] * (t + (k ? 0 : 0.14)) - out[1] * 4]
      frame.bar([x, waterLevel - 0.7, z], [x, top - 0.2, z], 0.24, '#75695a')
    }
  })
}

/** A lift for a boat: four posts, a beam along each side with its motor, and two slings hung between them that carry the bunks. */
export function lift({ frame }: Kit, { at, turn, long, wide }: Lift) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  const put = (i: number, j: number, y: number): P => [at[0] + i * c - j * s, y, at[1] + i * s + j * c]
  const own = (n: number) => chance(Math.round(at[0] * 10), Math.round(at[1] * 10), n)
  const [half, side] = [Math.max(1.35, long / 2), wide / 2]
  const head = lawn + 1.75 + own(3) * 0.35
  const metal = own(4) < 0.7 ? '#c3c7c6' : '#a9aeac'
  for (const j of [-side, side]) {
    for (const i of [-half, half]) {
      frame.bar(put(i, j, waterLevel - 0.8), put(i, j, head), 0.25, '#8b7f6d')
      frame.bar(put(i, j, head), put(i, j, head + 0.05), 0.29, '#e9e6dc')
    }
    // The beam lies on the posts and stands out over them, with the pipe that winds the cables along it.
    const beam = head + 0.14
    frame.bar(put(-half - 0.35, j, beam), put(half + 0.35, j, beam), 0.17, metal)
    frame.bar(put(-half - 0.3, j * 0.93, beam + 0.12), put(half + 0.3, j * 0.93, beam + 0.12), 0.07, '#8d9291')
    const [x, y, z] = put(-half - 0.2, j, beam + 0.05)
    frame.block(x, z, 0.32, y, y + 0.3, '#e6e6e1', (turn * 180) / Math.PI)
  }
  for (const i of [-half * 0.72, half * 0.72]) {
    frame.bar(put(i, -side * 0.93, slung - 0.16), put(i, side * 0.93, slung - 0.16), 0.15, metal)
    for (const j of [-side * 0.93, side * 0.93]) frame.bar(put(i, j, slung - 0.1), put(i, j, head + 0.14), 0.03, '#5f6362')
  }
  for (const j of [-0.55, 0.55]) frame.bar(put(-half - 0.4, j, slung - 0.02), put(half + 0.4, j, slung - 0.02), 0.13, '#5b6066')
}
