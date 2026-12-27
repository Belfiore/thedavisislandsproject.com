// Life in the air: light aircraft at Peter O. Knight Airport, helicopters at the two rooftop
// helipads the scene draws on Tampa General, and helicopter tours round the island from the
// airport toward sunset.
//
// AN ILLUSTRATION, NOT A SCHEDULE. No flight here is a real flight, no aircraft a real aircraft,
// and nothing follows a flight plan, a tower log, the hospital's operations or a tour operator's
// timetable. There are far more movements than the real field or the real hospital has: the
// owner asked on 2026-12-21 that aircraft always be seen taking off and flying circuits, and
// helicopters be seen to land on the hospital and leave. The helicopters are drawn generic, in
// no operator's colours; the hospital's land on its two rooftop pads, where the lidar of January 2025 has
// them (the aerial is older than they are), and the tours lift from one of the three pads painted by the ramp.
//
// The runways are the atlas's own (OpenStreetMap). The taxiways are the yellow lines of the field as
// they were traced from the aerial (data/scene/airport-2026.json): the mapped ones cross lawn in three
// places. Aircraft stand on tie-downs that were empty in the photograph. Circuits are flown on the side
// the owner's brief of 2026-12-20 gives for each runway: 04 right, 36 right, 22 left, 18 left,
// all of which fall over the water east and south-east of the field.
//
// Pure: no three.js and no clock of its own.
import { wallOf } from '../clock'
import { activity, threshold } from '../day-rhythm'
import { local, type AtlasData } from '../geo'
import { along, dense, fillet, pathOf, place, pose, speedAt, trackOf, type Track, type XZ } from '../paths'
import { lane, legs, network, reach, type RoadKind } from './roads'
import { ends, MINUTE, SECOND, timetable, weighted, type Census, type Seen, type Stream, type Trip } from './schedule'

/** The side each runway's circuit is flown on, as the owner's brief gives it: 1 for right-hand, -1 for left. */
export const circuits: Record<string, 1 | -1> = { '04': 1, '36': 1, '22': -1, '18': -1 }
/** How fast things go, in metres a second, and how high the circuit is flown, in metres. Illustrative: a miniature's, not a flight manual's. */
export const flight = { taxi: 6, air: 33, circuit: 240, wide: 700, final: 900, climb: 0.12, glide: 0.1, helicopter: 36 }
/** How far along the runway each runway's landings are moved, final and all, in metres: a displaced threshold. */
export const displaced: Record<string, number> = { '22': 520 }
/**
 * The runway's timetable. There is a place every `every`. At a place's own time an aircraft
 * leaves the ground, and `lands` after it one touches down: late enough that the one taking off
 * is away, and early enough that the one landing has turned off before the next lines up. A
 * circuit is flown in `aloft`, two places and `lands`, by trimming its speed a little, so an
 * aircraft that took off at one place lands just after the take-off two places on.
 *
 * Every other place holds a circuit at every hour of the day and night, and a circuit is in the
 * air for longer than two places last: so one aircraft at least is always flying. The places
 * between hold a circuit, a departure or an arrival, as full as the hour: `day` from 7 AM to
 * 7 PM, `evening` to 9:30 PM, `dawn` from 6 AM, and `night`.
 */
export const tempo = { every: 80 * SECOND, lands: 24 * SECOND, aloft: 184 * SECOND, day: 0.75, evening: 0.3, dawn: 0.3, night: 0 }
/**
 * The yellow lines aircraft taxi along, as corners in scene meters, read off the paint of data/scene/airport-2026.json: a
 * corner is where two lines would meet, and the turn there is rounded as the paint is. Lines that share a corner are joined.
 */
const lines: XZ[][] = [
  // The long taxiway beside runway 4/22, from the end of 4 past the pads and the ramp to the end of 22.
  [[396.6, 1217.2], [399, 1231], [404, 1240], [414, 1246], [430, 1246], [480, 1183], [592, 1033], [646, 962], [686, 908], [721, 862], [822, 728], [862, 675], [966, 536], [1015, 473], [1038, 442], [1069, 397], [1066, 384], [1050, 372], [1036, 373], [1028.7, 377]],
  // From it to the runway beside it, in two places.
  [[592, 1033], [581, 1031], [563, 1016], [556.4, 1004.8]],
  [[822, 728], [814, 723], [794, 706], [786.6, 698.9]],
  // The taxiway west of runway 18/36, to the end of 18.
  [[1069.6, 1015.8], [1062, 1030], [1034, 1038], [1024, 1018], [991, 756], [982, 678], [969, 570], [966, 536], [954, 451], [949, 409], [932, 273], [930, 250], [940, 239], [960, 237], [970, 243], [975.1, 248.7]],
  // The one east of it, with the two spurs to the hangars there.
  [[1038, 442], [1049, 427], [1057, 542], [1068, 632], [1079, 721], [1109, 964], [1114, 1017], [1100, 1030], [1083, 1030], [1069.6, 1015.8]],
  [[1068, 632], [1073, 642], [1101, 639], [1128, 636]],
  // Along the ramp, by the hangars, and across to the runway.
  [[646, 962], [665, 961], [720, 995], [750, 993], [765, 993], [792, 991], [812, 988], [828, 995], [876, 1030], [925, 1046], [945, 1044], [1034, 1038]],
  [[862, 675], [870, 693], [878, 754], [871, 790], [853, 850], [842, 895], [821, 977], [812, 988]],
  [[878, 754], [991, 756], [1010, 744], [1035.3, 737.4]],
  // Into the first apron of tie-downs.
  [[853, 850], [805, 861], [781, 866]],
  // On to the stands: seven tie-downs that were free, and none that was not.
  [[781, 866], [780, 879]], [[750, 993], [751, 977]], [[765, 993], [765, 976]], [[792, 991], [792, 972]], [[945, 1044], [945, 1030]],
]
/** Where an aircraft stands, by name. The one by the east hangars is on the pavement before their doors. */
const places = { north: [780, 879], west: [751, 977], middle: [765, 976], ramp: [792, 972], south: [945, 1030], east: [1128, 636] } satisfies Record<string, XZ>
/**
 * The stands each runway's traffic sets out from and comes back to: a pair whose ways never run against each other along one
 * line, so that aircraft can keep to it as the paint asks and none meets another nose to nose.
 */
const pairs: Record<string, [out: keyof typeof places, back: keyof typeof places]> = { '04': ['middle', 'ramp'], '22': ['ramp', 'middle'], '36': ['south', 'ramp'], '18': ['north', 'south'] }
/** The pad the tours lift from: the eastern one of the three by the ramp. A helicopter stood on the northern one when the photograph was taken. */
export const tourPad: XZ = [674.7, 1001.4]
/** The rotating beacon behind the folded hangar, and how high its lamp is over the scene's ground, off the lidar. */
const beacon: [number, number, number] = [889.2, 17.2, 1083]
/** How long before the runway in use changes no aircraft sets out: time for the last to land and clear. */
const changeover = 7 * MINUTE
/** A helicopter tour: how high it flies, how far off the shore, and how long it stands on its pad before and after. */
export const tour = { high: 150, off: 320, stand: 16 * SECOND, every: 4 * MINUTE }
/** A visit to the hospital's roof: how often one is offered a place, and how long the helicopter stands, in milliseconds. */
export const call = { every: 6 * MINUTE, least: 110 * SECOND, most: 200 * SECOND }
/** The pavement of the field, a hand over the lawn (airport-ground.ts, `levels`). */
const runwayLevel = 0.71,
  taxiLevel = 0.71

export type Strip = {
  /** '04', '22', '18' or '36'. */
  name: string
  /** Where the take-off roll begins and where the runway ends, in scene metres. */
  start: XZ
  end: XZ
  /** The way it is flown, as a unit vector. */
  way: XZ
  long: number
  /** How wide the runway is, in metres. */
  wide: number
  /** 1 when its circuit is right-hand, -1 when left. */
  side: 1 | -1
}

/** The two runways: the ends of the pavement on the line of their painted centerlines, in scene meters, and how wide they are (data/scene/airport-2026.json). */
const runways: { names: [there: string, back: string]; ends: [XZ, XZ]; wide: number }[] = [
  { names: ['04', '22'], ends: [[386.7, 1230.4], [1043, 358]], wide: 31.1 },
  { names: ['36', '18'], ends: [[1072.3, 1038.2], [972, 224]], wide: 24.5 },
]
/** The two ends of each runway as strips to fly, each named for the way it points. None where the atlas has no airfield. */
export function strips(data: AtlasData): Strip[] {
  if (!data.areas.some((a) => a.kind === 'runway')) return []
  return runways.flatMap(({ names, ends, wide }) =>
    [0, 1].map((k): Strip => {
      const [start, end] = [ends[k], ends[1 - k]]
      const long = Math.hypot(end[0] - start[0], end[1] - start[1])
      return { name: names[k], start, end, way: [(end[0] - start[0]) / long, (end[1] - start[1]) / long], long, wide, side: circuits[names[k]] }
    }),
  )
}

type Fix = { p: XZ; y: number; cap: number }
/**
 * A line of fixes as a track: its corners rounded as tightly as `radius`, with the height and the
 * speed of each fix held where the line passes it and changing evenly between one and the next.
 */
function fly(fixes: Fix[], radius: number, how: { from?: number; to?: number; gain?: number; brake?: number }): Track {
  const line = dense(fillet(fixes.map((f) => f.p), radius, 4), 12)
  const n = line.length
  const gone = new Float64Array(n)
  for (let i = 1; i < n; i++) gone[i] = gone[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])
  // The point of the line that stands for each fix: the nearest to it within the stretch that follows the fix before.
  const anchor = [0]
  for (let k = 1; k < fixes.length; k++) {
    const from = anchor[k - 1]
    if (k === fixes.length - 1) {
      anchor.push(n - 1)
      break
    }
    const far = Math.hypot(fixes[k].p[0] - fixes[k - 1].p[0], fixes[k].p[1] - fixes[k - 1].p[1]) * 1.05 + 2
    let best = Math.min(n - 1, from + 1),
      least = Infinity
    for (let i = from + 1; i < n && gone[i] - gone[from] <= far; i++) {
      const d = Math.hypot(line[i][0] - fixes[k].p[0], line[i][1] - fixes[k].p[1])
      if (d < least) {
        least = d
        best = i
      }
    }
    anchor.push(best)
  }
  const heights = new Float32Array(n),
    caps = new Float32Array(n)
  for (let k = 0; k + 1 < fixes.length; k++) {
    const a = anchor[k],
      b = Math.max(anchor[k + 1], a)
    for (let i = a; i <= b; i++) {
      const f = b > a ? (gone[i] - gone[a]) / (gone[b] - gone[a] || 1) : 0
      heights[i] = fixes[k].y + (fixes[k + 1].y - fixes[k].y) * f
      caps[i] = fixes[k].cap + (fixes[k + 1].cap - fixes[k].cap) * f
    }
  }
  return trackOf(pathOf(line, heights), { cruise: Math.max(...fixes.map((f) => f.cap)), caps, from: how.from, to: how.to, gain: how.gain ?? 1.5, brake: how.brake ?? 1.3, grip: 7, least: 0.5 })
}
/** Two tracks flown one after the other, as one: the second begins where the first ends. */
function join(a: Track, b: Track): Track {
  const n = a.path.n + b.path.n - 1
  const x = new Float32Array(n),
    y = new Float32Array(n),
    z = new Float32Array(n),
    s = new Float32Array(n),
    tx = new Float32Array(n),
    tz = new Float32Array(n),
    t = new Float32Array(n),
    v = new Float32Array(n)
  const m = a.path.n
  x.set(a.path.x)
  y.set(a.path.y)
  z.set(a.path.z)
  s.set(a.path.s)
  tx.set(a.path.tx)
  tz.set(a.path.tz)
  v.set(a.v)
  for (let i = 1; i < b.path.n; i++) {
    const o = m + i - 1
    x[o] = b.path.x[i]
    y[o] = b.path.y[i]
    z[o] = b.path.z[i]
    s[o] = a.path.length + b.path.s[i]
    tx[o] = b.path.tx[i]
    tz[o] = b.path.tz[i]
    v[o] = b.v[i]
  }
  // The times are worked out afresh, so the place at any second is exact across the join.
  for (let i = 1; i < n; i++) t[i] = t[i - 1] + (2 * (s[i] - s[i - 1])) / (v[i] + v[i - 1])
  return { path: { n, x, y, z, s, tx, tz, length: s[n - 1] }, t, v, duration: t[n - 1] }
}

type RGB = [number, number, number]
const liveries: RGB[] = [
  [0.7, 0.16, 0.14],
  [0.16, 0.3, 0.55],
  [0.14, 0.36, 0.3],
  [0.85, 0.66, 0.18],
  [0.2, 0.22, 0.28],
]
const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** The convex outline of a set of points, in order round it. */
export function hull(points: XZ[]): XZ[] {
  const sorted = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const turn = (o: XZ, a: XZ, b: XZ) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: XZ[]) => {
    const out: XZ[] = []
    for (const p of list) {
      while (out.length >= 2 && turn(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop()
      out.push(p)
    }
    out.pop()
    return out
  }
  return [...half(sorted), ...half(sorted.reverse())]
}
/**
 * A convex outline moved outward by `off` metres, its points no closer together than `apart`,
 * and ordered so that it is gone round with what it encloses on the left: north up its eastern
 * side on a map with north at the top.
 */
export function clear(outline: XZ[], off: number, apart: number): XZ[] {
  const n = outline.length
  // Twice the area, positive when the points run clockwise as the scene's axes are drawn (x east, z south).
  let area = 0
  for (let i = 0; i < n; i++) area += outline[i][0] * outline[(i + 1) % n][1] - outline[(i + 1) % n][0] * outline[i][1]
  // North up the eastern side is against the clock on the map, which in these axes is a negative area.
  const ring = area < 0 ? outline : outline.slice().reverse()
  const out: XZ[] = []
  for (let i = 0; i < n; i++) {
    const a = ring[(i + n - 1) % n],
      b = ring[i],
      c = ring[(i + 1) % n]
    // The outward side of each of the two edges that meet here: to the right of the way round.
    const right = (p: XZ, q: XZ): XZ => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
      return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]
    }
    const u = right(a, b),
      v = right(b, c)
    const mx = u[0] + v[0],
      mz = u[1] + v[1]
    const l = Math.hypot(mx, mz) || 1
    // Along the line that halves the corner, far enough that both edges are `off` away.
    const far = off / Math.max(0.5, (mx / l) * u[0] + (mz / l) * u[1])
    const p: XZ = [b[0] + (mx / l) * far, b[1] + (mz / l) * far]
    if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) >= apart) out.push(p)
  }
  while (out.length > 3 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < apart) out.pop()
  return out
}
/**
 * Everything that flies, as streams. `ground(x, z)` is the height a shadow falls on at a place:
 * the land's, or the water's. `pads()` gives the hospital's rooftop helipads as [x, y, z] once
 * the island's buildings are known, and nothing before.
 */
export function airLife(data: AtlasData, ground: (x: number, z: number) => number, pads: () => [number, number, number][]) {
  const field = strips(data)
  const back = ([x, z]: XZ): [number, number] => [x / 98432.57 - 82.458, 27.922 - z / 110818.18]
  const taxiways = network({ ...data, lines: lines.map((line, i) => ({ id: -1 - i, kind: 'taxiway', p: line.map(back) })) } as AtlasData, ['taxiway'] as RoadKind[], 400)
  const nearestNode = (p: XZ) => {
    let best = -1,
      least = Infinity
    for (let j = 0; j < taxiways.x.length; j++) {
      const d = Math.hypot(taxiways.x[j] - p[0], taxiways.z[j] - p[1])
      if (d < least) {
        least = d
        best = j
      }
    }
    return best
  }
  const standOf = Object.fromEntries(Object.entries(places).map(([name, p]) => [name, nearestNode(p as XZ)])) as Record<keyof typeof places, number>
  const stands = Object.values(standOf)
  const trees = new Map<number, ReturnType<typeof reach>>()
  const taxi = (from: number, to: number): XZ[] => {
    let tree = trees.get(from)
    if (!tree) trees.set(from, (tree = reach(taxiways, from, true, () => true, true, (e) => e.length)))
    const run = legs(taxiways, tree, to)
    return run?.length ? lane(run, () => 0).line : [[taxiways.x[from], taxiways.z[from]]]
  }
  const on = (s: Strip, along0: number, across = 0): XZ => [s.start[0] + s.way[0] * along0 - s.way[1] * across * s.side, s.start[1] + s.way[1] * along0 + s.way[0] * across * s.side]

  /** From a stand to the runway and off the ground: the track, and where it leaves the runway behind. */
  const takeOff = (s: Strip, stand: number): Fix[] => {
    const entry = nearestNode(on(s, 15))
    const ground0 = taxi(stand, entry).map((p): Fix => ({ p, y: taxiLevel, cap: flight.taxi }))
    const lift = Math.min(s.long * 0.55, 360)
    return [
      ...ground0,
      { p: on(s, 20), y: runwayLevel, cap: 3 },
      { p: on(s, 60), y: runwayLevel, cap: flight.air },
      { p: on(s, lift), y: runwayLevel, cap: flight.air },
    ]
  }
  /**
   * Where a landing aircraft touches down, in metres along the runway. Runway 22 is come in to over
   * the ship channel, which passes about 140 m before its threshold: its landings, final and all,
   * are moved along the runway, as a displaced threshold moves them, so that they cross the
   * channel at about 70 m, above the tallest ship (DECISIONS.md, 2026-12-21). The final is as long
   * and as steep as every other's, and the circuit takes the same time.
   */
  const aim = (s: Strip) => 70 + (displaced[s.name] ?? 0)
  /** Where a landing aircraft turns off: the first taxiway that meets the runway far enough on for it to have slowed (which the first one on 04, 282 m from its end, is not), and how far along that is. */
  const turnOff = (s: Strip): { exit: number; slow: number } => {
    let exit = -1,
      slow = Infinity
    for (let j = 0; j < taxiways.x.length; j++) {
      const dx = taxiways.x[j] - s.start[0],
        dz = taxiways.z[j] - s.start[1]
      const far = dx * s.way[0] + dz * s.way[1]
      if (Math.abs(-dx * s.way[1] + dz * s.way[0]) < 8 && far >= aim(s) + 215 && far <= s.long - 15 && far < slow) {
        slow = far
        exit = j
      }
    }
    if (exit < 0) {
      slow = Math.min(s.long - 120, aim(s) + 380)
      exit = nearestNode(on(s, slow + 30))
    }
    return { exit, slow }
  }
  /** The stands a runway's traffic uses: see `pairs`. */
  const home = (s: Strip) => ({ out: standOf[pairs[s.name][0]], back: standOf[pairs[s.name][1]] })
  /** Down the last of the approach, on to the runway and to a stand. */
  const land = (s: Strip, stand: number): { air: Fix[]; ground: Fix[] } => {
    const { exit, slow } = turnOff(s)
    const touch = aim(s)
    return {
      air: [
        { p: on(s, touch - 70 - flight.final), y: runwayLevel + flight.final * flight.glide + 4, cap: flight.air },
        { p: on(s, touch - 60), y: runwayLevel + 4, cap: 27 },
        { p: on(s, touch), y: runwayLevel, cap: 25 },
        // Where the turn-off is a long way down, it rolls on at speed and slows for it late.
        ...(slow - touch > 280 ? [{ p: on(s, slow - 215), y: runwayLevel, cap: 22 }] : []),
        { p: on(s, slow), y: runwayLevel, cap: flight.taxi },
      ],
      ground: [{ p: on(s, slow), y: runwayLevel, cap: flight.taxi }, ...taxi(exit, stand).map((p): Fix => ({ p, y: taxiLevel, cap: flight.taxi }))],
    }
  }
  const kinds = ['depart', 'arrive', 'circuit'] as const
  type Kind = (typeof kinds)[number]
  const made = new Map<string, Track | null>()
  /** Seconds into a track at which it leaves the ground, and at which it is back on it. */
  const offGround = (track: Track): [number, number] => {
    let up = 0,
      down = track.duration
    for (let i = 0; i < track.path.n; i++)
      if (track.path.y[i] > runwayLevel + 0.05) {
        if (!up) up = track.t[Math.max(0, i - 1)]
        down = track.t[Math.min(track.path.n - 1, i + 1)]
      }
    return [up, down]
  }
  // How much of its speed a circuit keeps on each runway so that it is flown in `tempo.aloft`.
  const trims = new Map<string, number>()
  /** The moment of a movement the runway's timetable is kept by: when it leaves the ground, or for an arrival when it touches down. */
  const moments = new Map<Track, number>()
  /** The whole of a movement as one track, kept once made: out from one stand, and back to it or to another. */
  const movement = (kind: Kind, s: Strip, stand: number, back = stand): Track | null => {
    const key = kind + s.name + ':' + stand + ':' + back
    let track = made.get(key)
    if (track !== undefined) return track
    track = null
    if (stand >= 0 && taxiways.x.length) {
      const lift = Math.min(s.long * 0.55, 360)
      const high = flight.circuit + runwayLevel
      const climbTo = (d: number) => Math.min(high, runwayLevel + (d - lift) * flight.climb)
      const wide = flight.wide
      // The circuit: straight out, across on the circuit's side, back down the far side, and round on to the approach.
      const out = s.long + 330
      const circuit = (keep: number): Fix[] => [
        { p: on(s, out), y: climbTo(out), cap: flight.air * keep },
        { p: on(s, out, wide), y: Math.min(high, climbTo(out) + wide * flight.climb), cap: flight.air * keep },
        { p: on(s, 60, wide), y: high, cap: flight.air * keep },
        { p: on(s, aim(s) - 70 - flight.final, wide), y: runwayLevel + flight.final * flight.glide + 4 + wide * flight.glide, cap: 30 * keep },
      ]
      let keep = trims.get(s.name)
      if (keep === undefined) {
        // Trimmed until the circuit takes the time the timetable gives it: never faster than the aircraft flies.
        keep = 1
        for (let turn = 0; turn < 5; turn++) {
          const flown = offGround(fly([{ p: on(s, lift), y: runwayLevel, cap: flight.air }, ...circuit(keep), ...land(s, stand).air], 170, {}))
          keep = Math.min(1, Math.max(0.6, (keep * (flown[1] - flown[0]) * 1000) / tempo.aloft))
        }
        trims.set(s.name, keep)
      }
      const round = circuit(keep)
      if (kind === 'depart') {
        const up = takeOff(s, stand)
        // Straight out and a little toward the circuit's side, climbing until it is off the map.
        const away: Fix[] = [
          { p: on(s, lift), y: runwayLevel, cap: flight.air },
          { p: on(s, s.long + 700), y: climbTo(s.long + 700) + 60, cap: flight.air },
          { p: on(s, s.long + 1900, 520), y: climbTo(s.long + 700) + 190, cap: flight.air },
        ]
        track = join(fly(up, 14, { from: 0 }), fly(away, 170, {}))
      } else if (kind === 'arrive') {
        const down = land(s, back)
        const joining: Fix[] = [{ p: on(s, s.long + 500, wide + 260), y: high + 40, cap: flight.air }, ...round.slice(2), ...down.air]
        track = join(fly(joining, 170, {}), fly(down.ground, 14, { to: 0 }))
      } else {
        const up = takeOff(s, stand),
          down = land(s, back)
        const airborne: Fix[] = [{ p: on(s, lift), y: runwayLevel, cap: flight.air }, ...round, ...down.air]
        track = join(join(fly(up, 14, { from: 0 }), fly(airborne, 170, {})), fly(down.ground, 14, { to: 0 }))
      }
      const [up, down] = offGround(track)
      moments.set(track, kind === 'arrive' ? down : up)
    }
    made.set(key, track)
    return track
  }

  const P = pose(),
    Q = pose()
  type Flight = Trip & { track: Track; t0: number; id: number; tone: RGB; kind: Kind; strip: Strip }
  const hourLevel = (ms: number) => {
    const wall = wallOf(ms)
    const hour = wall.hour + wall.minute / 60
    return hour >= 7 && hour < 19 ? tempo.day : hour >= 19 && hour < 21.5 ? tempo.evening : hour >= 6 && hour < 7 ? tempo.dawn : tempo.night
  }
  /**
   * The runway in use: one for each day, as if by the wind, changing in the small hours. Which is
   * the atlas's own choice. One for the whole day, so that the circuit is never flown two ways at once.
   */
  const inUse = (ms: number): Strip | undefined => {
    if (!field.length) return undefined
    const day = Math.floor((ms - 9 * 60 * MINUTE) / (24 * 60 * MINUTE))
    const i = weighted(field.map((s) => (s.name === '04' || s.name === '22' ? 3 : 2)), threshold(day, 110))
    return field[Math.max(0, i)]
  }
  /** What a place of the runway's timetable would hold, before its neighbours are asked. */
  const offered = (n: number, at: number): Kind | undefined => {
    if (n % 2 === 0) return 'circuit'
    if (threshold(n, 111) >= hourLevel(at)) return undefined
    return kinds[Math.max(0, weighted([1, 1, 2], threshold(n, 112)))]
  }
  const flights = timetable<Flight>(tempo.every, 5 * MINUTE, 8 * MINUTE, (n, at) => {
    const strip = inUse(at)
    if (!strip || !stands.length || inUse(at + changeover) !== strip) return undefined
    let kind = offered(n, at)
    if (!kind) return undefined
    // An arrival touches down `lands` after its place's time, and so does the circuit that took off two places before: not both.
    if (kind === 'arrive' && offered(n - 2, at - 2 * tempo.every) === 'circuit') kind = 'depart'
    const { out, back } = home(strip)
    const track = movement(kind, strip, out, back)
    if (!track || track.duration * 1000 > 11 * MINUTE) return undefined
    const t0 = at + (kind === 'arrive' ? tempo.lands : 0) - (moments.get(track) ?? 0) * 1000
    return { from: t0 - 2000, to: t0 + track.duration * 1000 + 2000, t0, track, id: 9e6 + n, tone: liveries[Math.floor(threshold(n, 114) * liveries.length)], kind, strip }
  })
  const streams: Stream[] = []
  const aloft = (seen: Seen, track: Track, seconds: number, low: number) => {
    const d = along(track, seconds)
    place(track.path, d, P, 10)
    place(track.path, Math.min(track.path.length, d + 40), Q, 10)
    seen.x = P.x
    seen.y = P.y
    seen.z = P.z
    seen.turn = P.turn
    seen.speed = seconds <= 0 || seconds >= track.duration ? 0 : speedAt(track, seconds)
    const up = P.y - low
    // Nose with the climb or the glide, and banked into a turn, once it is off the ground.
    const flying = smooth(0.5, 6, up)
    seen.pitch = Math.atan(P.slope) * flying
    let by = Q.turn - P.turn
    if (by > Math.PI) by -= 2 * Math.PI
    if (by < -Math.PI) by += 2 * Math.PI
    seen.roll = Math.max(-0.5, Math.min(0.5, -by * 2.2)) * flying
    seen.floor = ground(P.x, P.z)
    return up
  }
  streams.push({
    name: 'aircraft',
    each: (sim, out) =>
      flights.each(sim, (trip) => {
        const seen = out.next()
        if (!seen) return
        seen.model = 'aeroplane'
        seen.sort = 'aeroplane'
        seen.id = trip.id
        seen.r = trip.tone[0]
        seen.g = trip.tone[1]
        seen.b = trip.tone[2]
        seen.lights = 4
        const seconds = Math.min(trip.track.duration, (sim - trip.t0) / 1000)
        const up = aloft(seen, trip.track, seconds, runwayLevel)
        // Among the hangars it takes less of the far view's enlargement than it does in the air, where there is room for it.
        seen.grow = 0.5 + 0.5 * smooth(2, 40, up)
        // It comes and goes at its stand, and at the edge of the map where it flies off it or on to it.
        seen.fade = ends(trip, sim, trip.kind === 'arrive' ? 9000 : 2000, trip.kind === 'depart' ? 9000 : 2000)
      }),
  })

  // ------------------------------------------------------------------------------------------
  // Helicopters at the hospital's two rooftop pads.
  // ------------------------------------------------------------------------------------------
  // The ways in and out, as compass bearings: over the water, and clear of every roof of the hospital. Those to the
  // northeast went when the Taneja Tower rose there.
  const approaches = [10, 190, 250, 285, 320]
  const legsOf = new Map<string, { inbound: Track; outbound: Track }>()
  const padTracks = (pad: [number, number, number], bearing: number) => {
    const key = pad[0].toFixed(0) + ':' + bearing
    let tracks = legsOf.get(key)
    if (!tracks) {
      const dx = Math.sin((bearing * Math.PI) / 180),
        dz = -Math.cos((bearing * Math.PI) / 180)
      const at = (d: number): XZ => [pad[0] + dx * d, pad[2] + dz * d]
      const inbound: Fix[] = [
        { p: at(1500), y: pad[1] + 190, cap: flight.helicopter },
        { p: at(260), y: pad[1] + 34, cap: 20 },
        { p: at(40), y: pad[1] + 7, cap: 5 },
        { p: at(0), y: pad[1], cap: 1.2 },
      ]
      const outbound = inbound
        .slice()
        .reverse()
        .map((f, i) => ({ ...f, cap: i === 0 ? 1.5 : i === 1 ? 7 : i === 2 ? 24 : flight.helicopter }))
      legsOf.set(key, (tracks = { inbound: fly(inbound, 30, { to: 0, brake: 1.6 }), outbound: fly(outbound, 30, { from: 0, gain: 1.8 }) }))
    }
    return tracks
  }
  type Visit = Trip & { pad: [number, number, number]; inbound: Track; outbound: Track; lands: number; lifts: number; id: number }
  const visits = timetable<Visit>(call.every, 0, 12 * MINUTE, (n, at) => {
    const list = pads()
    if (!list.length || threshold(n, 120) >= activity('helicopter', at)) return undefined
    // Alternate places use alternate pads, so two visits never share one.
    const pad = list[((n % list.length) + list.length) % list.length]
    const a = padTracks(pad, approaches[Math.floor(threshold(n, 121) * approaches.length)]),
      b = padTracks(pad, approaches[Math.floor(threshold(n, 122) * approaches.length)])
    const lands = at + a.inbound.duration * 1000
    const lifts = lands + call.least + (call.most - call.least) * threshold(n, 123)
    return { from: at, to: lifts + b.outbound.duration * 1000, pad, inbound: a.inbound, outbound: b.outbound, lands, lifts, id: 1e7 + n }
  })
  /**
   * How far the rotor has turned, in radians. It turns at full speed in flight, runs down over
   * the half minute after it lands, stands still, and runs up over the half minute before it
   * lifts: each a plain function of the time, so the blades are where the time puts them.
   */
  const rate = 24,
    hold = 25,
    wind = 30
  const spin = (trip: Visit, sim: number) => {
    const since = (sim - trip.lands) / 1000,
      left = (trip.lifts - sim) / 1000
    const stopped = rate * (hold + wind / 2)
    if (since < hold) return rate * since
    if (left > 15 + wind) return since < hold + wind ? rate * (hold + (since - hold) - (since - hold) ** 2 / (2 * wind)) : stopped
    if (left > 15) return stopped + (rate * (15 + wind - left) ** 2) / (2 * wind)
    return stopped + rate * (wind / 2 + 15 - left)
  }
  /** A helicopter and its rotor at so many seconds along a track: the body in `tone`, the blades turned by `turned`. Returns the body. */
  const chopper = (out: Census, id: number, track: Track, seconds: number, low: number, tone: RGB, turned: number, fade: number, slowing: boolean): Seen | undefined => {
    const body = out.next(),
      blades = out.next()
    if (!body || !blades) return undefined
    body.model = 'helicopter'
    body.sort = 'helicopter'
    body.id = id
    body.r = tone[0]
    body.g = tone[1]
    body.b = tone[2]
    body.lights = 4
    const up = aloft(body, track, seconds, low)
    body.roll *= 0.5
    // Nose down as it gathers speed and away; a little nose up as it slows to the pad.
    const fast = smooth(22, 34, body.speed)
    body.pitch = slowing ? 0.07 * smooth(3, 14, body.speed) * (1 - fast) - 0.06 * fast : -0.1 * smooth(4, 26, body.speed)
    // Where it stands, its shadow falls on what it stands on.
    if (up < 12) body.floor = low - 0.05
    body.fade = fade
    blades.model = 'rotor'
    blades.sort = 'helicopter'
    blades.id = id
    blades.x = body.x
    blades.y = body.y + 2.76
    blades.above = 2.76
    blades.z = body.z
    blades.turn = body.turn + (turned % (Math.PI * 2))
    blades.pitch = body.pitch
    blades.roll = body.roll
    blades.r = blades.g = blades.b = 1
    blades.fade = body.fade
    blades.floor = body.floor
    blades.speed = body.speed
    return body
  }
  // An air ambulance's red and white, and a tour's yellow: generic, and no operator's own.
  const rescue: RGB = [0.8, 0.14, 0.11],
    sightseer: RGB = [0.96, 0.76, 0.14]
  streams.push({
    name: 'helicopters',
    each: (sim, out) => {
      // A timetable keeps what it has worked out: it is not asked before the roofs are known.
      if (!pads().length) return
      visits.each(sim, (trip) => {
        const arriving = sim < trip.lifts
        chopper(out, trip.id, arriving ? trip.inbound : trip.outbound, arriving ? (sim - trip.from) / 1000 : (sim - trip.lifts) / 1000, trip.pad[1], rescue, spin(trip, sim), ends(trip, sim, 9000, 9000), arriving)
      })
    },
  })

  // ------------------------------------------------------------------------------------------
  // Helicopter tours from the airport toward sunset: up from a pad, once round the island
  // off its shore, and down where they lifted from.
  // ------------------------------------------------------------------------------------------
  const round = (() => {
    const points = data.land.flatMap((ring) => ring.map(local) as XZ[])
    const pad = tourPad
    if (points.length < 3 || !field.length) return undefined
    const ring = clear(hull(points), tour.off, 140)
    if (ring.length < 4) return undefined
    // Joined at the point of the ring nearest the pad, and flown with the island on the left: north up the eastern shore first.
    let first = 0
    for (let i = 1; i < ring.length; i++) if (Math.hypot(ring[i][0] - pad[0], ring[i][1] - pad[1]) < Math.hypot(ring[first][0] - pad[0], ring[first][1] - pad[1])) first = i
    const lap = [...ring.slice(first), ...ring.slice(0, first)]
    const toward = (p: XZ, d: number): XZ => {
      const l = Math.hypot(p[0] - pad[0], p[1] - pad[1]) || 1
      return [pad[0] + ((p[0] - pad[0]) / l) * d, pad[1] + ((p[1] - pad[1]) / l) * d]
    }
    const high = taxiLevel + tour.high
    const fixes: Fix[] = [
      { p: pad, y: taxiLevel, cap: 1.5 },
      { p: toward(lap[1], 45), y: taxiLevel + 9, cap: 9 },
      { p: lap[1], y: high, cap: flight.helicopter },
      ...lap.slice(2).map((p): Fix => ({ p, y: high, cap: flight.helicopter })),
      { p: lap[0], y: high * 0.6, cap: 24 },
      { p: toward(lap[0], 45), y: taxiLevel + 9, cap: 6 },
      { p: pad, y: taxiLevel, cap: 1.2 },
    ]
    return { pad, track: fly(fixes, 160, { from: 0, to: 0, gain: 1.8, brake: 1.6 }), ring }
  })()
  type Tour = Trip & { t0: number; id: number }
  const tours = timetable<Tour>(tour.every, MINUTE, 12 * MINUTE, (n, at) => {
    if (!round || threshold(n, 130) >= activity('tour', at)) return undefined
    return { from: at - tour.stand, to: at + round.track.duration * 1000 + tour.stand, t0: at, id: 1.1e7 + n }
  })
  streams.push({
    name: 'helicopter tours',
    each: (sim, out) =>
      tours.each(sim, (trip) => {
        if (!round) return
        const seconds = Math.min(round.track.duration, Math.max(0, (sim - trip.t0) / 1000))
        // Its rotor is kept turning on the pad: it is down only long enough to change passengers.
        chopper(out, trip.id, round.track, seconds, taxiLevel, sightseer, (rate * (sim - trip.from)) / 1000, ends(trip, sim, 4000, 4000), seconds > round.track.duration / 2)
      }),
  })

  // ------------------------------------------------------------------------------------------
  // The white and green beacon after dark. The lamps along the pavement are the field's own (airport-ground.ts).
  // ------------------------------------------------------------------------------------------
  streams.push({
    name: 'the airfield beacon',
    each() {},
    lamps(sim, add) {
      if (!field.length) return
      // White, then green, turn and turn about. Held still it shows one or the other.
      const white = Math.floor(sim / 2400) % 2 === 0
      add(beacon[0], beacon[1], beacon[2], 0, 7, 7, white ? 0.8 : 0.1, white ? 0.8 : 0.8, white ? 0.7 : 0.2)
    },
  })

  return { streams, field, stands, standing: stands.map((j) => [taxiways.x[j], taxiways.z[j]] as XZ), movement, moments, home, inUse, flights, visits, tours, round }
}
export type AirLife = ReturnType<typeof airLife>
