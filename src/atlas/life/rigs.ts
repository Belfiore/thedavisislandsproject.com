// The trucks that bring boats to the ramp at the Seaplane Basin. One comes over the bridge with a boat behind it,
// down the island's streets and the shore road, round the loop to the head of the ramp, draws ahead until its trailer stands
// straight behind it, backs down one of the two lanes, waits while the boat floats off, pulls out, and stands in a
// long stall while its boat is out. Later it comes round again, takes its boat on in the other lane, or goes without it,
// and leaves the way it came.
//
// Where the drives, the lanes and the free stalls lie was read off the aerial (data/scene/south-end-2026.json, `rigs`).
// Which rig comes when, and whose boat it is, is an illustration, as all of map life is.
//
// THE TRAILER is not placed: it is drawn. The truck runs on its rear axle, which only ever rolls the way it points.
// The ball is a meter behind that axle, and the trailer's own axle rolls toward the ball and never sideways, which
// gives its bearing at every quarter of a meter from the one before. Backing, it is the other way about: the driver steers
// by the trailer, which is brought on to the lane, and the truck behind it goes where the ball takes it: to send the
// trailer to the right he swings the ball to the left first. All of it is worked out once, when the map opens, as a list of places a
// quarter of a meter apart, and looked up by the time since the rig came over the bridge.
import data from '../../../data/scene/south-end-2026.json'
import { toneOf } from '../cars'
import { activity, threshold } from '../day-rhythm'
import { local, type Point } from '../geo'
import { dense, fillet, going, pathOf, ride, trackOf, type Track, type XZ } from '../paths'
import { slopeAt } from '../shore'
import { rampAt } from '../south-end'
import { waterLevel } from '../water'
import { hourOf } from './demand'
import type { Body, Ground } from './plan'
import { flat } from './roads'
import { ends, type Census, type Model, type Stream } from './schedule'

/** The rig, in meters: from the rear axle of the truck forward to its front axle and its nose and back to its tail and the ball; from the ball back to the trailer's axle (the middle of its two), and from that to its end. */
export const rig = { base: 3.87, nose: 4.75, tail: 0.85, ball: 1, tongue: 4.95, end: 1.45, high: 0.48, half: 1, wide: 1.25 }
/**
 * The rigs of the photograph that are left out of the trailers that stand in the lot (`moves` in data/scene/trailers-2026.json) and drawn here.
 * The one at the head of the ramp was backing its boat down, which is what the moving ones do. The other four stand where the photograph has them:
 * two in the row, and two with a boat on that wait their turn in the loop road, at the edge by the bushes. A visitor who knows the lot
 * finds the row whole, and the moving rigs keep to the stalls that were free. `faces` is the bearing the truck stands on, and `wait` the hours
 * of the day in which one with a boat waits there, for nobody leaves her in the road overnight: those hours are estimated.
 */
export const replaced = ['rig-11680-12447']
export const waiting: { id: string; hitch: XZ; end: XZ; faces: number; /** Its number among the paints of cars.ts. */ paint: number; boat?: Model; wait?: [from: number, to: number] }[] = [
  { id: 'rig-11390-12578', hitch: [1139, 1257.8], end: [1145.1, 1255.4], faces: 241, paint: 10 },
  { id: 'rig-11480-12784', hitch: [1148, 1278.4], end: [1154.7, 1275.4], faces: 242, paint: 60 },
  { id: 'rig-11822-12560', hitch: [1182.2, 1256], end: [1185.4, 1262.5], faces: 329, paint: 85, boat: 'runabout-dry', wait: [7.2, 17.6] },
  { id: 'rig-11905-12758', hitch: [1190.5, 1275.8], end: [1193.8, 1282.1], faces: 331, paint: 60, boat: 'runabout-dry', wait: [7.9, 16.6] },
]

type Line = { road: number[][]; arrive: number[][]; out: number[][]; apron: number[]; lanes: { id: string; ahead: number[]; water: number[]; stop: number[]; bearing: number }[]; stalls: { id: string; nose: number[]; tail: number[]; into: number[][] }[] }
const plan = data.rigs as unknown as Line
const spot = (p: number[]) => local(p as unknown as Point) as XZ
const line = (list: number[][]) => list.map(spot)
export const lanes = plan.lanes.map((lane) => {
  const turn = (lane.bearing * Math.PI) / 180
  return { water: spot(lane.water), stop: spot(lane.stop), ahead: spot(lane.ahead), /** The way down it, to the water. */ d: [Math.sin(turn), -Math.cos(turn)] as XZ }
})
/** How high the ground is under a wheel: level over the lot, down the slope of the ramp, and on down under the water as a ramp goes. */
export function under(x: number, z: number): number {
  // The concrete of the ramp is a plane of its own, up to half a meter over the slope that the shore has there.
  const plane = rampAt(x, z)
  if (plane !== undefined && plane > waterLevel - 0.02) return plane + 0.01
  const slope = plane === undefined ? slopeAt(x, z) : undefined
  if (slope !== undefined && slope > waterLevel - 0.02) return Math.min(flat, slope + 0.03)
  const { water, d } = lanes[0]
  const past = (x - water[0]) * d[0] + (z - water[1]) * d[1]
  return past > -1.5 && Math.hypot(x - water[0], z - water[1]) < 24 ? waterLevel - 0.05 - 0.13 * Math.max(0, past) : flat
}

/** A stretch driven one way without a stop: where the truck's rear axle is and how fast, and the bearings of the truck and of the trailer at each place of it. */
export type Haul = { track: Track; truck: Float32Array; trailer: Float32Array }
const step = 0.25
const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2))
/** The sharpest a truck of this length turns, in radians a meter at its rear axle: its front wheels stand at 38 degrees then. An ordinary make's lock, estimated. */
const lock = 0.2
/** A line with its corners driven round, and no sudden turn of the wheel in it. */
function driven(points: XZ[], radius: number): XZ[] {
  const line = dense(fillet(points, radius, 0.5), step * 2)
  const n = line.length
  let x = Float64Array.from(line, (p) => p[0]),
    z = Float64Array.from(line, (p) => p[1]),
    x2 = x.slice(),
    z2 = z.slice()
  for (let round = 0; round < 28; round++) {
    for (let i = 1; i + 1 < n; i++) {
      x2[i] = (x[i - 1] + 2 * x[i] + x[i + 1]) / 4
      z2[i] = (z[i - 1] + 2 * z[i] + z[i + 1]) / 4
    }
    ;[x, x2, z, z2] = [x2, x, z2, z]
  }
  // Where it still turns sharper than the front wheels can, it is eased wider from a few meters before to a few after.
  for (let again = 0; again < 60; again++) {
    const wide = new Uint8Array(n)
    let sharp = false
    for (let i = 3; i + 3 < n; i++) {
      const a = Math.atan2(z[i] - z[i - 3], x[i] - x[i - 3]),
        b = Math.atan2(z[i + 3] - z[i], x[i + 3] - x[i])
      if (Math.abs(wrap(b - a)) / Math.max(0.4, Math.hypot(x[i + 3] - x[i], z[i + 3] - z[i])) <= lock) continue
      sharp = true
      for (let k = Math.max(1, i - 14); k <= Math.min(n - 2, i + 14); k++) wide[k] = 1
    }
    if (!sharp) break
    for (let round = 0; round < 12; round++) {
      for (let i = 1; i + 1 < n; i++) if (wide[i]) [x2[i], z2[i]] = [(x[i - 1] + 2 * x[i] + x[i + 1]) / 4, (z[i - 1] + 2 * z[i] + z[i + 1]) / 4]
      for (let i = 1; i + 1 < n; i++) if (wide[i]) [x[i], z[i]] = [x2[i], z2[i]]
    }
  }
  return dense(Array.from(line, (_, i): XZ => [x[i], z[i]]), step * 2)
}
/** Draws a trailer along a line the truck's rear axle keeps to. `from` is how the two of them stand at the start. Bearings here are of the way (cos, sin) in x and z. */
function drawn(points: XZ[], heights: ArrayLike<number> | undefined, from: { truck: number; trailer: number } | undefined, caps: ArrayLike<number> | number, ends: { from?: number; to?: number }): Haul {
  const n = points.length
  const truck = new Float32Array(n),
    trailer = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const a = points[Math.max(0, i - 1)],
      b = points[Math.min(n - 1, i + 1)]
    truck[i] = Math.atan2(b[1] - a[1], b[0] - a[0])
  }
  // A line eased round its corners sets out a degree or three beside the way the truck stands: it comes round to it over the first meters, and does not snap.
  const beside = from ? wrap(from.truck - truck[0]) : 0
  for (let i = 0; i < 9 && i < n; i++) truck[i] += beside * (1 - i / 9) ** 2
  let t = (trailer[0] = from?.trailer ?? truck[0])
  const ball = (i: number): XZ => [points[i][0] - Math.cos(truck[i]) * rig.ball, points[i][1] - Math.sin(truck[i]) * rig.ball]
  let h = ball(0)
  for (let i = 1; i < n; i++) {
    const next = ball(i)
    // In a few smaller steps, for the trailer turns as it goes.
    const parts = Math.max(1, Math.ceil(Math.hypot(next[0] - h[0], next[1] - h[1]) / 0.12))
    for (let k = 0; k < parts; k++) t += (-Math.sin(t) * (next[0] - h[0]) + Math.cos(t) * (next[1] - h[1])) / parts / rig.tongue
    trailer[i] = t
    h = next
  }
  const path = pathOf(points, heights ?? points.map((p) => under(p[0], p[1])))
  return { track: trackOf(path, { cruise: typeof caps === 'number' ? caps : Math.max(...Array.from(caps)), caps: typeof caps === 'number' ? undefined : caps, gain: 0.75, brake: 1, grip: 1.1, base: 1.5, least: 0.12, ...ends }), truck, trailer }
}
const axleOf = (x: number, z: number, truck: number, trailer: number): XZ => [x - Math.cos(truck) * rig.ball - Math.cos(trailer) * rig.tongue, z - Math.sin(truck) * rig.ball - Math.sin(trailer) * rig.tongue]
/** Backs a rig down a lane from where it stands until the end of the trailer is at a place. */
function backed(at: XZ, truck: number, trailer: number, lane: (typeof lanes)[number]): Haul {
  const { d, stop } = lane
  let [ax, az] = axleOf(at[0], at[1], truck, trailer)
  let t = trailer,
    p = truck,
    bend = 0
  const points: XZ[] = [at],
    trucks = [p],
    trailers = [t]
  // The trailer has to point up the lane: the way of its tongue is the other way from the water.
  const up = Math.atan2(-d[1], -d[0])
  const by = 0.05
  for (let k = 1; k < 2400; k++) {
    const off = (ax - stop[0]) * -d[1] + (az - stop[1]) * d[0]
    const left = (stop[0] - ax) * d[0] + (stop[1] - az) * d[1] - rig.end
    if (left <= 0) break
    const askew = wrap(t - up)
    // How a driver brings it in: the farther off the lane and the more askew, the more he bends its way, and he turns the wheel no faster than he can.
    const want = Math.max(-0.085, Math.min(0.085, -(0.028 * off + 0.36 * askew)))
    bend += Math.max(-0.05 * by, Math.min(0.05 * by, want - bend))
    t += bend * by
    ax -= Math.cos(t) * by
    az -= Math.sin(t) * by
    // The ball goes where the tongue puts it, and the truck's rear axle after it without slipping.
    const hx = ax + Math.cos(t) * rig.tongue,
      hz = az + Math.sin(t) * rig.tongue
    const wx = points[points.length - 1][0],
      wz = points[points.length - 1][1]
    // Where the truck then points: its rear axle lies a ball's length ahead of the ball, and came there along its own way.
    const wasX = k % 5 === 1 ? wx : last[0],
      wasZ = k % 5 === 1 ? wz : last[1]
    const mx = hx - (wasX - Math.cos(p) * rig.ball),
      mz = hz - (wasZ - Math.sin(p) * rig.ball)
    p -= (-Math.sin(p) * mx + Math.cos(p) * mz) / rig.ball
    last = [hx + Math.cos(p) * rig.ball, hz + Math.sin(p) * rig.ball]
    if (k % 5 === 0) {
      points.push(last)
      trucks.push(p)
      trailers.push(t)
    }
  }
  const path = pathOf(points, points.map((q) => under(q[0], q[1])))
  return { track: trackOf(path, { cruise: 1.35, gain: 0.4, brake: 0.4, grip: 3, least: 0.1, from: 0, to: 0 }), truck: Float32Array.from(trucks), trailer: Float32Array.from(trailers) }
}
let last: XZ = [0, 0]

/** A rig's day: what it drives, one stretch after another, each beginning so many seconds after it came over the bridge, and what happens to its boat. */
export type Day = {
  parts: { haul: Haul; at: number }[]
  /** Seconds after it came: when it is in the lot, when the boat leaves the trailer and is back on it, or Infinity, and when it is gone over the bridge. */
  lot: number
  /** When it sets out for home. */
  leaves: number
  off: number
  on: number
  gone: number
  /** The boat's own way out and back. */
  away?: Track
  home?: Track
}
/**
 * The stalls that were free take turns, one rig every five and a half minutes, so that seven take two rounds of the plan of the streets (demand.ts): which of them comes with a wait of how many seconds, how long it stands, whether it comes
 * for its boat again before it leaves, and how its boat looks. The waits and stays were looked for by trying them, until no rig met another anywhere (tests/atlas-life-rigs.test.ts).
 */
export const slot = 330,
  /** No rig is longer about than this, in seconds. */
  longest = 3300
type Turn = {
  stall: number
  wait: number
  stay: number
  boat: boolean
  /** Meters to the right of the middle of its stall, where the car beside it stands close, and back from its head. */
  aside?: number
  back?: number
}
export const turns: Turn[] = [
  { stall: 0, wait: 0, stay: 740, boat: true },
  { stall: 3, wait: 0, stay: 760, boat: true, aside: -1.2 },
  { stall: 1, wait: 90, stay: 780, boat: false },
  { stall: 0, wait: 18, stay: 520, boat: true },
  { stall: 3, wait: 0, stay: 760, boat: false, aside: -1.2 },
  { stall: 1, wait: 48, stay: 600, boat: true },
  { stall: 2, wait: 0, stay: 740, boat: true, aside: -1.3, back: 1 },
]
type Stall = { nose: XZ; tail: XZ; into: XZ[] }
/** The long stalls that no truck stood in, in scene meters: three at the north end of the row and one at its south end. */
const stalls: Stall[] = [0, 1, 2, 5].map((i) => plan.stalls[i]).map((s) => ({ nose: spot(s.nose), tail: spot(s.tail), into: line(s.into) }))
/** Up the aisle on the west of the row. */
const northward: XZ[] = [[1153.2, 1310], [1149.4, 1304.6], [1145, 1296], [1138, 1283], [1128, 1267], [1119.2, 1251.6], [1112.6, 1238.6], [1109, 1230.4]]
/** From the top of it round to the mouth of the drive, and round the other way to the drive that leads to the ramp. */
const homeward: XZ[] = [[1104.2, 1226], [1098.4, 1226.8]],
  rampward: XZ[] = [[1105.2, 1224], [1107.4, 1218.8], [1113.4, 1215.8]]
/** How large the boats are, against the models of them (../marina.ts): the one 6 m long and the other 5.4. */
export const boats = { runabout: 0.86, skiff: 1.18 }
/** Seconds a boat takes to float off, and to be made fast. */
const launching = 48,
  loading = 62

const shifted = (points: XZ[], by: (i: number) => number): XZ[] =>
  points.map((p, i) => {
    const a = points[Math.max(0, i - 1)],
      b = points[Math.min(points.length - 1, i + 1)]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [p[0] - ((b[1] - a[1]) / l) * by(i), p[1] + ((b[0] - a[0]) / l) * by(i)]
  })
/** What the streets give a rig: a line to drive over the bridge and down the island to the shore road, or back, with its height and the most speed at every point. */
export type Street = { points: XZ[]; heights: number | ArrayLike<number>; caps: ArrayLike<number> }

/** Works out the ways of the seven, each when it is asked for. */
export function rigDays(inward: Street, outward: Street): (turn: number) => Day {
  const road = line(plan.road)
  // The shore road and the first of the drives carry both ways: each keeps to its right.
  const down = shifted([...road, ...line(plan.arrive).slice(1)], (i) => Math.max(0, Math.min(1, (road.length + 2 - i) / 2)) * 1.7)
  // On the way out a car stood at the mouth of the drive when the photograph was taken, and stands there still: a rig goes round it.
  const mouth = plan.out.length - 1
  const up = shifted([...line(plan.out), ...road.slice().reverse().slice(1)], (i) => (i < mouth - 2 ? 0 : i <= mouth ? [-1.2, -3.4, -2.6][i - mouth + 2] : 1.7))
  const nudge = 2.6
  const headOf = (lane: (typeof lanes)[number]): XZ => [lane.ahead[0] - lane.d[0] * nudge, lane.ahead[1] - lane.d[1] * nudge]
  const heads = lanes.map(headOf)
  /** The way in from the bridge to the head of the lane where boats go in. */
  const whole = (street: Street, lot: XZ[], reverse: boolean) => {
    const points = reverse ? [...lot, ...street.points] : [...street.points, ...lot]
    const line = driven(points, 9)
    const heightAt = (i: number) => (typeof street.heights === 'number' ? street.heights : street.heights[i])
    let near = 0
    const [own, theirs] = [[] as number[], [] as number[]]
    const first = reverse ? lot.length : 0,
      past = first + street.points.length - 1
    for (const p of line) {
      // Which piece of the line as it was this place lies on: never one behind the last.
      let best = Infinity,
        at = near,
        share = 0
      for (let k = near; k + 1 < points.length && k < near + 14; k++) {
        const [o, q] = [points[k], points[k + 1]]
        const l2 = (q[0] - o[0]) ** 2 + (q[1] - o[1]) ** 2 || 1
        const t = Math.max(0, Math.min(1, ((p[0] - o[0]) * (q[0] - o[0]) + (p[1] - o[1]) * (q[1] - o[1])) / l2))
        const d = Math.hypot(p[0] - o[0] - (q[0] - o[0]) * t, p[1] - o[1] - (q[1] - o[1]) * t)
        if (d < best - 0.02) [best, at, share] = [d, k, t]
      }
      near = at
      const street = at >= first && at + 1 <= past
      own.push(street ? heightAt(at - first) + (heightAt(at + 1 - first) - heightAt(at - first)) * share : under(p[0], p[1]))
      theirs.push(street ? Math.min(10, streetCaps(reverse ? outward : inward, at - first)) : 4.4)
    }
    // The heights of the measured roads are a line from point to point; a truck's springs take the corners off it.
    for (let round = 0; round < 6; round++) for (let i = 1; i + 1 < own.length; i++) own[i] = (own[i - 1] + 2 * own[i] + own[i + 1]) / 4
    return { line, own, theirs }
  }
  const streetCaps = (street: Street, i: number) => street.caps[Math.max(0, Math.min(street.caps.length - 1, i))]
  const [launch, fetch] = [lanes[0], lanes[1]]
  const came = whole(inward, [...down.slice(1), heads[0]], false)
  const arriving = drawn(came.line, came.own, undefined, came.theirs, { to: 0 })
  const endOf = (h: Haul) => {
    const { path } = h.track
    const i = path.n - 1
    return { at: [path.x[i], path.z[i]] as XZ, truck: h.truck[i], trailer: h.trailer[i] }
  }
  const e = endOf(arriving)
  const letIn = backed(e.at, e.truck, e.trailer, launch)
  const wet = endOf(letIn)
  const lead = (at: XZ, d: XZ, far: number): XZ => [at[0] - d[0] * far, at[1] - d[1] * far]
  const known: Day[] = []
  return (turn) => (known[turn] ??= dayOf(turns[turn]))
  function dayOf({ stall, wait, stay, boat, aside = 0, back = 0 }: Turn): Day {
    const { nose: n, tail: t, into } = stalls[stall]
    const l = Math.hypot(n[0] - t[0], n[1] - t[1])
    const way: XZ = [(n[0] - t[0]) / l, (n[1] - t[1]) / l]
    const beside = (p: XZ): XZ => [p[0] - way[1] * aside - way[0] * back, p[1] + way[0] * aside - way[1] * back]
    const nose = beside(n),
      tail = beside(t)
    const stands: XZ = [nose[0] - way[0] * rig.nose, nose[1] - way[1] * rig.nose]
    const parts: Day['parts'] = []
    let at = wait,
      e = endOf(letIn)
    const add = (haul: Haul, rest: number) => {
      parts.push({ haul, at })
      at += haul.track.duration + rest
      return endOf(haul)
    }
    add(arriving, 2.5)
    const lot = at - 75
    add(letIn, launching)
    const off = at - launching + 14
    // Up the lane, straight at first, and round into the stall.
    e = add(drawn(driven([wet.at, lead(wet.at, launch.d, 16), ...into.slice(1, -2), tail, stands], 7), undefined, wet, 3.6, { from: 0, to: 0 }), stay)
    // Out of the stall by its head and up the aisle, from the place of it that lies ahead: the loop road is taken by those that wait there.
    const aisle = [e.at, nose, ...northward.filter((p) => (p[1] - nose[1]) * way[0] - (p[0] - nose[0]) * way[1] > 4)]
    let on = Infinity
    if (boat) {
      // For the boat it goes round by the north drive to the head of the ramp, as it did when it came.
      e = add(drawn(driven([...aisle, ...rampward, ...line(plan.arrive).slice(4), heads[1]], 7), undefined, e, 3.8, { from: 0, to: 0 }), 2.5)
      e = add(backed(e.at, e.truck, e.trailer, fetch), loading)
      on = at - 26
      const last = whole(outward, [e.at, lead(e.at, fetch.d, 16), ...up.slice(1, -1)], true)
      add(drawn(last.line, last.own, e, last.theirs, { from: 0 }), 0)
    } else {
      const last = whole(outward, [...aisle, ...homeward, ...up.slice(mouth - 1, -1)], true)
      add(drawn(last.line, last.own, e, last.theirs, { from: 0 }), 0)
    }
    return { parts, lot, leaves: parts[parts.length - 1].at, off, on, gone: at, ...boatWays(launch, boat ? fetch : undefined) }
  }
}

/** The boat's way off the trailer, astern and then round and out, and in again on to it. */
function boatWays(launch: (typeof lanes)[number], fetch?: (typeof lanes)[number]) {
  const seat = (lane: (typeof lanes)[number]): XZ => [lane.stop[0] - lane.d[0] * 3.9, lane.stop[1] - lane.d[1] * 3.9]
  const out = (lane: (typeof lanes)[number], far: number): XZ => [lane.stop[0] + lane.d[0] * far, lane.stop[1] + lane.d[1] * far]
  const away = trackOf(pathOf(driven([seat(launch), out(launch, 16)], 1), waterLevel), { cruise: 1.1, from: 0, to: 0, gain: 0.25, brake: 0.25, least: 0.05 })
  if (!fetch) return { away }
  const home = trackOf(pathOf(driven([out(fetch, 95), out(fetch, 30), seat(fetch)], 10), waterLevel), { cruise: 2.2, to: 0, gain: 0.4, brake: 0.16, least: 0.05 })
  return { away, home }
}

/** What a rig looks like at an age: where its parts stand and how they are turned, written into `out`. */
export type Stood = { x: number; y: number; z: number; truck: number; pitch: number; speed: number; ax: number; ay: number; az: number; trailer: number; tilt: number; back: boolean; still: boolean }
export const stood = (): Stood => ({ x: 0, y: 0, z: 0, truck: 0, pitch: 0, speed: 0, ax: 0, ay: 0, az: 0, trailer: 0, tilt: 0, back: false, still: false })
const P = going()
/** The height of a path so many meters on from a place of it, or before it. */
function heightAt(track: Track, i: number, d: number) {
  const { n, s, y } = track.path
  while (i > 0 && s[i] > d) i--
  while (i < n - 2 && s[i + 1] < d) i++
  const long = s[i + 1] - s[i] || 1
  return y[i] + (y[i + 1] - y[i]) * Math.max(0, Math.min(1, (d - s[i]) / long))
}
export function standRig(day: Day, age: number, out: Stood): Stood {
  let k = 0
  while (k + 1 < day.parts.length && age >= day.parts[k + 1].at) k++
  const { haul, at } = day.parts[k]
  const since = age - at
  const { track } = haul
  P.i = -1
  ride(track, since, P, 0)
  const { path } = track
  let i = Math.max(0, Math.min(path.n - 2, P.i))
  while (i > 0 && path.s[i] > P.d) i--
  while (i < path.n - 2 && path.s[i + 1] < P.d) i++
  const f = Math.max(0, Math.min(1, (P.d - path.s[i]) / (path.s[i + 1] - path.s[i] || 1)))
  const mix = (list: Float32Array) => list[i] + wrap(list[i + 1] - list[i]) * f
  out.x = P.x
  out.z = P.z
  out.truck = mix(haul.truck)
  out.trailer = mix(haul.trailer)
  out.still = since >= track.duration
  out.speed = out.still || since <= 0 ? 0 : P.v
  // It backs where its way runs against its bearing.
  out.back = (path.x[i + 1] - path.x[i]) * Math.cos(out.truck) + (path.z[i + 1] - path.z[i]) * Math.sin(out.truck) < 0
  const [ax, az] = axleOf(P.x, P.z, out.truck, out.trailer)
  out.ax = ax
  out.az = az
  const over = out.back || Math.abs(P.x - lanes[0].water[0]) + Math.abs(P.z - lanes[0].water[1]) < 160
  // In the lot the ground itself is asked; on the streets the road's own line, where the wheels ahead and behind it have been or will be.
  const rear = over ? under(P.x, P.z) : P.y,
    front = over ? under(P.x + Math.cos(out.truck) * rig.base, P.z + Math.sin(out.truck) * rig.base) : heightAt(track, i, P.d + rig.base),
    axle = over ? under(ax, az) : heightAt(track, i, P.d - rig.ball - rig.tongue)
  out.y = rear
  out.pitch = Math.atan2(front - rear, rig.base)
  out.ay = axle
  out.tilt = Math.atan2(rear - Math.sin(out.pitch) * rig.ball - axle, rig.tongue)
  return out
}

/** The numbers of the four: such ones that a machine that draws only a share of the movers draws them all (index.ts), for a gap in the row is seen. */
export const standingId = 8.9e6
/** Where the four of the photograph stand: the truck with its ball at the coupling of its trailer. */
export const waits = waiting.map(({ hitch, end, faces }): Stood => {
  const truck = ((faces - 90) * Math.PI) / 180,
    trailer = Math.atan2(hitch[1] - end[1], hitch[0] - end[0])
  const at: XZ = [hitch[0] + Math.cos(truck) * rig.ball, hitch[1] + Math.sin(truck) * rig.ball]
  const [ax, az] = axleOf(at[0], at[1], truck, trailer)
  return { ...stood(), x: at[0], y: under(...at), z: at[1], truck, ax, ay: under(ax, az), az, trailer, still: true }
})

/** The bodies of the two for the planner (plan.ts), about their axles. */
const truckBody: Body = { front: rig.nose, back: rig.tail, half: rig.half, kind: 0 },
  trailerBody: Body = { front: rig.tongue, back: rig.end + 0.3, half: rig.wide, kind: 0 }

/** The rigs of the ramp as a stream of map life, and laid on the planner's ground for the cars to keep off. */
export function ramp(inward: Street, outward: Street) {
  const days = rigDays(inward, outward)
  /**
   * Whether a slot has a rig. They come through the day, from first light to the middle of the afternoon, so that each is gone by
   * dark, and as many as the boats that are out at two that day (day-rhythm.ts): nearly every slot on a weekend, half of them on a
   * weekday. How many use the ramp in truth is not known: this is estimated.
   */
  const comes = (n: number) => {
    const at = n * slot * 1000
    const hour = hourOf(at)
    const share = Math.min(0.95, 1.5 * activity('boat', at + (14 - hour) * 3600000))
    return threshold(n, 21) < share * Math.max(0, Math.min(1, (hour - 6.2) / 1.5, (17.4 - hour) / 1.5))
  }
  const S = stood()
  const each = (second: number, visit: (n: number, day: Day, age: number) => void) => {
    for (let n = Math.ceil((second - longest) / slot); n * slot <= second; n++) {
      const turn = ((n % turns.length) + turns.length) % turns.length
      const age = second - n * slot
      if (age >= turns[turn].wait && comes(n) && age <= days(turn).gone) visit(n, days(turn), age)
    }
  }
  // White, black, gray, blue, silver, red and tan.
  const paints = [10, 60, 45, 78, 30, 85, 90].map(toneOf)
  /** The truck and its trailer as `S` has them, and the boat on it. Standing in a stall or at the ramp they are among the parked cars, not traffic. */
  const show = (out: Census, id: number, paint: readonly number[], fade: number, boat?: Model) => {
    const truck = out.next()
    if (!truck) return
    const mid = (rig.nose - rig.tail) / 2
    truck.model = 'pickup'
    truck.sort = S.still ? 'parked' : 'car'
    truck.id = id
    // The model stands on its middle, and its way here is that of its rear axle.
    truck.x = S.x + Math.cos(S.truck) * mid
    truck.z = S.z + Math.sin(S.truck) * mid
    truck.y = S.y + Math.sin(S.pitch) * mid
    truck.turn = -S.truck
    truck.pitch = S.pitch
    ;[truck.r, truck.g, truck.b] = paint
    truck.fade = fade
    truck.floor = truck.y - 0.02
    truck.slope = Math.tan(S.pitch)
    truck.speed = S.speed
    // One that stands has its lights off, like the parked cars round it.
    truck.lights = S.still ? 0 : 1
    truck.still = S.still
    const trailer = out.next()
    if (!trailer) return
    trailer.model = 'trailer'
    trailer.sort = truck.sort
    trailer.id = id
    trailer.x = S.ax
    trailer.y = S.ay
    trailer.z = S.az
    trailer.turn = -S.trailer
    trailer.pitch = S.tilt
    trailer.fade = fade
    trailer.floor = S.ay - 0.02
    trailer.slope = Math.tan(S.tilt)
    trailer.speed = S.speed
    trailer.still = S.still
    if (boat) riding(out, id, boat, fade)
  }
  /** A boat of a kind, and what all of them have. */
  const hull = (out: Census, id: number, kind: Model, fade: number) => {
    const boat = out.next()
    if (!boat) return
    boat.model = kind
    boat.id = id
    boat.size = kind === 'runabout-dry' ? boats.runabout : boats.skiff
    boat.r = 0.96
    boat.g = 0.95
    boat.b = 0.92
    boat.fade = fade
    return boat
  }
  /** The boat on the trailer: she lifts off it as it goes down into the water, and settles on it as it comes up. */
  const riding = (out: Census, id: number, kind: Model, fade: number) => {
    const boat = hull(out, id, kind, fade)
    if (!boat) return
    const seat = 0.92,
      up = Math.sin(S.tilt),
      along = Math.cos(S.tilt)
    const u = 1.05
    boat.sort = S.still ? 'parked' : 'car'
    boat.x = S.ax + Math.cos(S.trailer) * (u * along - seat * up)
    boat.z = S.az + Math.sin(S.trailer) * (u * along - seat * up)
    boat.y = S.ay + seat * along + u * up
    boat.turn = -S.trailer
    // In the water at the foot of the ramp she floats, and is no longer where the trailer would hold her.
    const float = Math.max(0, Math.min(1, (waterLevel - boat.y + 0.12) / 0.3))
    boat.pitch = S.tilt * (1 - float)
    boat.y += Math.max(0, waterLevel - boat.y)
    boat.floor = S.ay - 0.02
    boat.speed = S.speed
    boat.still = S.still
  }
  const stream: Stream = {
    name: 'trucks and boats at the ramp',
    each(sim, out: Census) {
      // To the second, because they come and go within two.
      const hour = hourOf(sim) + (((sim % 60000) + 60000) % 60000) / 3600000
      waiting.forEach((one, i) => {
        const fade = one.wait ? Math.min(1, (hour - one.wait[0]) * 1800, (one.wait[1] - hour) * 1800) : 1
        // On a day when few are out, the second of those that wait is not there.
        if (fade <= 0 || (one.wait && i === waiting.length - 1 && activity('boat', sim + (14 - hour) * 3600000) < 0.45)) return
        Object.assign(S, waits[i])
        show(out, standingId + [0, 1, 2, 7][i], toneOf(one.paint), fade, one.boat)
      })
      each(sim / 1000, (n, day, age) => {
        standRig(day, age, S)
        // She comes when her wait is over, which is where her day begins.
        const fade = ends({ from: day.parts[0].at * 1000, to: day.gone * 1000 }, age * 1000, 2000, 2000)
        // The boat: on the trailer, afloat on her way off it or back on to it, or out.
        const kind: Model = threshold(n, 23) < 0.72 ? 'runabout-dry' : 'skiff-dry'
        const away = age - day.off,
          home = day.home ? age - (day.on - day.home.duration) : -1
        const on = away < 0 || age >= day.on
        show(out, 9e6 + n, paints[Math.floor(threshold(n, 22) * paints.length)], fade, on ? kind : undefined)
        const leaving = away >= 0 && home < 0
        if (on || (leaving && away > day.away!.duration + 46)) return
        const boat = hull(out, 9e6 + n, kind, leaving ? Math.max(0, Math.min(1, (day.away!.duration + 46 - away) / 6)) : Math.max(0, Math.min(1, home / 6)))
        if (!boat) return
        P.i = -1
        ride(leaving ? day.away! : day.home!, leaving ? away : home, P, 1.5)
        boat.sort = 'boat'
        boat.x = P.x
        boat.z = P.z
        boat.y = waterLevel
        boat.turn = leaving ? P.turn + Math.PI : P.turn
        boat.floor = waterLevel
        boat.speed = P.v
        boat.lights = 3
      })
    },
  }
  return {
    days,
    stream,
    comes,
    /** Lays every rig on the ground of the plan, all the time it is there, or as it is a part of a second later. */
    lay(ground: Ground, later = 0) {
      for (let turn = 0; turn < turns.length; turn++) {
        const day = days(turn)
        for (let second = Math.ceil(turn * slot + turns[turn].wait); second <= turn * slot + day.gone; second++) {
          const age = second + later - turn * slot
          standRig(day, age, S)
          const [c, s] = [Math.cos(S.truck), Math.sin(S.truck)]
          const [tc, ts] = [Math.cos(S.trailer), Math.sin(S.trailer)]
          ground.add(second, S.x, S.y, S.z, c, s, c * S.speed, s * S.speed, truckBody, -2)
          ground.add(second, S.ax, S.ay, S.az, tc, ts, c * S.speed, s * S.speed, trailerBody, -2)
        }
      }
    },
  }
}
export type Ramp = ReturnType<typeof ramp>
