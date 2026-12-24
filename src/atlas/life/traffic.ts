// Life on the streets: cars over the bridges and about the island, golf carts on island roads
// only, and people on foot and on bicycles on the trail, the paths and the kerbs.
//
// AN ILLUSTRATION, NOT A COUNT. How many are about follows the day's rhythm (day-rhythm.ts),
// which is a described and assumed pattern. Each trip here is invented: it stands for the kind of
// trip made at that hour and is no record of any vehicle or person. Homes are junctions of the
// street graph, never addresses, and no trip begins or ends at a particular house.
//
// Traffic is a set of timetables (schedule.ts). The bridges carry two: one whose places are the
// times cars come on to the island, and one whose places are the times cars leave it. Cars of one
// timetable follow one another down the boulevard a place or more apart at the same speeds, so
// they keep their distance without any car knowing of another, and the whole island is a pure
// function of the time.
//
// Where the measured bridges are given (public/bridges.json) the timetables go by when a car passes
// the place its road joins the other's: cars come from South Hyde Park Avenue and up the ramp from
// Bayshore, and leave to South Plant Avenue and down the ramp to Bayshore, and a third pair of
// timetables carries the boulevard's own traffic, which never sees the island. The three are set
// half a place apart where they meet, and a car on the boulevard keeps to the left-hand lane past a
// ramp that has a car on it, so that nothing runs into anything there without any car being asked
// about another. People and bicycles have the north bridge's two walks and the walk along the bay;
// the south bridge has none. No golf cart goes over.
//
// The Village has its own: people on its two pavements and cars standing in its marked spaces,
// both laid on the street model's measured ground (village.ts) and numbered by the Village's hours.
//
// Pure: it draws nothing and has no clock of its own.
import type { Bridges } from '@/content/bridges'
import { wallOf } from '../clock'
import { activity, lampsOn, threshold } from '../day-rhythm'
import type { AtlasData } from '../geo'
import { going, nearest as nearestOn, place, ride as rideOn, when, type Path, type Track } from '../paths'
import { sunAt } from '../sky'
import { carLong } from './models'
import { drive, driven, gates, inLanes, lay, legs, mixAt, network, reach, timed, travelled, walked, widths, type Edge, type Laid, type Leg, type Tree } from './roads'
import { ends, MINUTE, SECOND, timetable, weighted, type Census, type Model, type Sort, type Later, type Stream, type Trip } from './schedule'
import { parked, pavements, stalls } from './village'

type RGB = [number, number, number]
/** Paint, and how common each is: ordinary colours of ordinary cars, no make and no fleet. */
const paints: [RGB, number][] = [
  [[0.93, 0.93, 0.91], 24],
  [[0.71, 0.73, 0.75], 18],
  [[0.43, 0.45, 0.47], 16],
  [[0.13, 0.13, 0.14], 15],
  [[0.2, 0.29, 0.46], 9],
  [[0.58, 0.15, 0.13], 7],
  [[0.76, 0.71, 0.6], 5],
  [[0.2, 0.33, 0.27], 3],
  [[0.36, 0.27, 0.2], 3],
]
const cartPaints: RGB[] = [
  [0.95, 0.94, 0.9],
  [0.9, 0.86, 0.74],
  [0.2, 0.36, 0.29],
  [0.17, 0.23, 0.36],
  [0.62, 0.2, 0.17],
]
const shirts: RGB[] = [
  [0.86, 0.85, 0.8],
  [0.3, 0.42, 0.55],
  [0.72, 0.36, 0.28],
  [0.27, 0.42, 0.33],
  [0.85, 0.72, 0.35],
  [0.36, 0.36, 0.4],
  [0.62, 0.44, 0.56],
  [0.2, 0.22, 0.27],
]
const coats: RGB[] = [
  [0.78, 0.62, 0.38],
  [0.32, 0.23, 0.16],
  [0.14, 0.13, 0.13],
  [0.88, 0.86, 0.8],
  [0.55, 0.42, 0.3],
]

/**
 * The places trips are made to and from, in scene metres (x east, z south of the atlas's origin):
 * read off the atlas's own map and its landmark pins. Each stands for the junctions about it.
 */
export const places = {
  village: [414, -498],
  hospital: [-70, -1790],
  marina: [372, -962],
  yacht: [790, 1540],
  beach: [1040, 1500],
  severn: [710, 1071],
  trailTop: [887, 241],
  trailMid: [488, 735],
  trailFoot: [256, 1372],
  riverwalk: [71, -1737],
} as const
type Place = keyof typeof places

/**
 * How full the timetables are when the island is at its busiest, as the share of places that hold
 * a trip, and how far apart the places are. Illustrative: chosen so the map reads as a living
 * island and not as a traffic count. The owner looked at it on 2026-12-21 and asked for a busier
 * island, with more cars and more going on: cars are about four times what they were, and the
 * rest about twice.
 */
export const rates = {
  bridge: { every: 2.2 * SECOND, full: 0.7 },
  local: { every: 6 * SECOND, full: 0.55 },
  cart: { every: 9 * SECOND, full: 0.85 },
  foot: { every: 1.25 * SECOND, full: 0.72 },
  cycle: { every: 2.3 * SECOND, full: 0.88 },
  // Off the island. Cars along Bayshore that pass it by, each way, in the same hours' shape as the cars on the bridges;
  // how many of the cars that come and go use the ramps to Bayshore, and not the streets behind it; and the people and
  // the bicycles on the bay walk, the north bridge and the boulevard's bicycle lanes. No count for any of them is in the
  // repository: every one of these is a choice.
  bay: { every: 2.2 * SECOND, full: 0.5, ramp: 0.45 },
  bayFoot: { every: 7 * SECOND, full: 0.5 },
  bayCycle: { every: 14 * SECOND, full: 0.75 },
  // The Village's own, by the Village's hours and not the walkers'. People on its pavements: how far one walks, in metres,
  // and the level the Village keeps through the night (day-rhythm.ts, the night's base), at which its doors are shut and
  // nobody is strolling: people are numbered by what the hour adds to that.
  stroll: { every: 2.5 * SECOND, full: 0.55, shut: 0.05, least: 40, most: 200 },
  // Cars in its marked spaces: how often a space has its turn, and how long a car stands in it.
  park: { turn: 44 * MINUTE, least: 20 * MINUTE, most: 41 * MINUTE, full: 0.95 },
}
/** A golf cart's top speed, in metres a second: about 23 km/h. */
export const cartTop = 6.5
/** The longest any trip on the streets lasts. A route that would take longer is not made. */
const longest = 20 * MINUTE

type Ride = Trip & {
  track: Track
  /** The time the track's own clock starts. */
  t0: number
  model: Model
  sort: Sort
  id: number
  tone: RGB
  /** How long it takes to come and to go. */
  rise: number
  fall: number
  /** The stretch of its path it was last seen on: where the next look begins, and no more than that. */
  last: number
  /** Metres along its track that are on a bridge span: from and to. */
  span?: [number, number]
  /** A dog on a lead, with its coat. */
  dog?: RGB
  size: number
}

/** Someone on a pavement of the Village: so far along its line at the start, and which way and how fast from there. */
type Stroll = Trip & { path: Path; start: number; way: 1 | -1; pace: number; id: number; tone: RGB; size: number }
/** A car standing in a marked space of the Village. */
type Stand = Trip & { x: number; y: number; z: number; turn: number; model: keyof typeof carLong; id: number; tone: RGB }

/** A ride, with everything it has or has not in one order: a frame reads some hundreds of these, and reads them faster when all are made alike. */
const rideOf = (r: Omit<Ride, 'last'>): Ride => ({ from: r.from, to: r.to, t0: r.t0, track: r.track, last: 0, model: r.model, sort: r.sort, id: r.id, tone: r.tone, rise: r.rise, fall: r.fall, span: r.span, dog: r.dog, size: r.size })
const P = going()
/** Half the length of a car, in meters: how far ahead of its middle its shadow meets the road on a slope. */
const halfLong = 2.3
function show(ride: Ride, sim: number, out: Census) {
  const seen = out.next()
  if (!seen) return
  const seconds = (sim - ride.t0) / 1000
  const small = ride.model === 'person' || ride.model === 'child'
  P.i = ride.last
  rideOn(ride.track, seconds, P, small ? 1 : 3)
  ride.last = P.i
  seen.model = ride.model
  seen.sort = ride.sort
  seen.id = ride.id
  seen.x = P.x
  seen.y = P.y
  seen.z = P.z
  seen.turn = P.turn
  seen.size = ride.size
  seen.r = ride.tone[0]
  seen.g = ride.tone[1]
  seen.b = ride.tone[2]
  seen.fade = ends(ride, sim, ride.rise, ride.fall)
  seen.floor = P.y - 0.03
  if (P.slope && !small) {
    // What has wheels leans with the road. Its shadow is laid flat (batch.ts), so on a slope it is laid at the height of the
    // road under the end that is higher, and none of it is under the road.
    seen.pitch = Math.atan(P.slope)
    seen.floor += Math.abs(P.slope) * halfLong
  }
  seen.speed = seconds <= 0 || seconds >= ride.track.duration ? 0 : P.v
  seen.small = small
  seen.lights = ride.sort === 'car' ? 1 : ride.sort === 'cart' ? 2 : 0
  seen.span = !!ride.span && P.d >= ride.span[0] && P.d <= ride.span[1]
  if (ride.dog) {
    const dog = out.next()
    if (!dog) return
    // A little ahead and to the kerb side, on its lead.
    const c = Math.cos(P.turn),
      s = Math.sin(P.turn)
    dog.model = 'dog'
    dog.sort = 'dog-walker'
    dog.id = ride.id
    dog.x = P.x + c * 0.95 + s * 0.45
    dog.y = P.y + P.slope * 0.95
    dog.z = P.z - s * 0.95 + c * 0.45
    dog.turn = P.turn
    dog.size = 0.85 + 0.4 * threshold(ride.id, 77)
    dog.r = ride.dog[0]
    dog.g = ride.dog[1]
    dog.b = ride.dog[2]
    dog.fade = seen.fade
    dog.floor = seen.floor
    dog.speed = seen.speed
    dog.small = true
  }
}

/** The hour of the island's clock, with its minutes as a fraction. */
const hourOf = (ms: number) => {
  const wall = wallOf(ms)
  return wall.hour + wall.minute / 60
}
const step = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** What is left of a time over a whole number of steps: from 0 up to the step, for a time before the epoch too. */
const mod = (a: number, b: number) => ((a % b) + b) % b
/** Where two paths cross each other on the level, as seconds along each of two tracks: none where one goes over the other. */
function meetings(a: Track, b: Track): [number, number][] {
  const out: [number, number][] = []
  const p = a.path,
    q = b.path
  for (let i = 0; i + 1 < p.n; i++) {
    const ax = p.x[i],
      az = p.z[i],
      ux = p.x[i + 1] - ax,
      uz = p.z[i + 1] - az
    for (let j = 0; j + 1 < q.n; j++) {
      const wx = q.x[j] - ax,
        wz = q.z[j] - az
      if (wx * wx + wz * wz > 900) continue
      const vx = q.x[j + 1] - q.x[j],
        vz = q.z[j + 1] - q.z[j]
      const cross = ux * vz - uz * vx
      if (Math.abs(cross) < 1e-9) continue
      const t = (wx * vz - wz * vx) / cross,
        k = (wx * uz - wz * ux) / cross
      if (t < 0 || t >= 1 || k < 0 || k >= 1) continue
      if (Math.abs(p.y[i] + (p.y[i + 1] - p.y[i]) * t - q.y[j] - (q.y[j + 1] - q.y[j]) * k) > 1.5) continue
      out.push([when(a, p.s[i] + (p.s[i + 1] - p.s[i]) * t), when(b, q.s[j] + (q.s[j + 1] - q.s[j]) * k)])
    }
  }
  return out
}

/**
 * Everything that moves on the streets, as streams for the list a frame fills. `dry` answers
 * whether a place is on the land, where the caller has a quicker answer than the outline. With
 * `bridges` the cars go on over them to Bayshore; without, they come and go where the map stops.
 */
export function streetLife(data: AtlasData, dry?: (x: number, z: number) => boolean, bridges?: Bridges) {
  const net = network(data, travelled, 90, dry, bridges)
  const gate = gates(net)
  const isDriven = (e: Edge) => (driven as string[]).includes(e.kind)
  const street = (e: Edge) => isDriven(e) && e.kind !== 'service'
  /** What a golf cart may use: every driven street but a bridge span (the city code keeps carts off the bridges). */
  const island = (e: Edge) => isDriven(e) && !e.bridge
  /** The two roads between the bridges and the island's first junction, which have a walk of their own beside them. */
  const approach = (e: Edge) => isDriven(e) && e.oneway && (e.deck === 'bridge-south' || e.deck === 'bridge-north')
  const afoot = (e: Edge) => (walked as string[]).includes(e.kind) && !e.bridge && !approach(e)
  const ridden = (e: Edge) => (street(e) || e.kind === 'cycleway') && !e.bridge
  const edgesAt = (j: number) => net.at[j].map((i) => net.edges[i])
  const nearest = (at: readonly [number, number], ok: (j: number) => boolean) => {
    let best = -1,
      least = Infinity
    for (let j = 0; j < net.x.length; j++) {
      const d = Math.hypot(net.x[j] - at[0], net.z[j] - at[1])
      if (d < least && ok(j)) {
        least = d
        best = j
      }
    }
    return best
  }
  const within = (at: readonly [number, number], r: number, ok: (j: number) => boolean) => {
    const out: number[] = []
    for (let j = 0; j < net.x.length; j++) if (Math.hypot(net.x[j] - at[0], net.z[j] - at[1]) <= r && ok(j)) out.push(j)
    return out
  }
  // Somewhere a car can stop: on a two-way street or lane, on the land.
  const stoppable = (j: number) => {
    const here = edgesAt(j).filter(isDriven)
    return here.length > 0 && here.every((e) => !e.oneway && !e.bridge)
  }
  const homes: number[] = []
  for (let j = 0; j < net.x.length; j++) if (stoppable(j) && edgesAt(j).some((e) => e.kind === 'residential')) homes.push(j)
  // A fixed sample of them, spread over the island: trips end at one of these, so their routes are met again and kept.
  const sample = (list: number[], most: number) => (list.length <= most ? list : Array.from({ length: most }, (_, i) => list[Math.floor(((i + 0.5) * list.length) / most)]))
  const ends4 = {
    home: sample(homes, 96),
    village: sample(within(places.village, 170, stoppable), 12),
    hospital: sample(within(places.hospital, 240, stoppable), 10),
    south: sample([...within(places.yacht, 150, stoppable), ...within(places.beach, 190, stoppable)], 10),
    marina: sample(within(places.marina, 90, stoppable), 4),
  }
  type End = keyof typeof ends4
  const endKinds = Object.keys(ends4) as End[]

  // Routes are kept: a few hundred at most, the oldest dropped first.
  const kept = new Map<string, Track | null>()
  const route = (key: string, make: () => Track | null) => {
    let track = kept.get(key)
    if (track === undefined) {
      track = make()
      if (track && track.duration * 1000 > longest) track = null
      kept.set(key, track)
      if (kept.size > 300) kept.delete(kept.keys().next().value!)
    }
    return track
  }
  /** The ways off the island are few, and a great many go by each: these are laid once and stay. */
  const laid = new Map<string, Laid>()
  const once = (key: string, make: () => Laid) => {
    let l = laid.get(key)
    if (!l) laid.set(key, (l = make()))
    return l
  }
  const trees = new Map<string, Tree>()
  const tree = (key: string, make: () => Tree) => {
    let t = trees.get(key)
    if (!t) trees.set(key, (t = make()))
    return t
  }
  const spanOf = (run: { edge: Edge }[]): [number, number] | undefined => {
    let at = 0,
      from = -1,
      to = -1
    for (const { edge } of run) {
      if (edge.bridge) {
        if (from < 0) from = at
        to = at + edge.length
      }
      at += edge.length
    }
    // The lane is not quite the centreline: a few metres are allowed either way.
    return from < 0 ? undefined : [from - 8, to + 8]
  }
  const spans = new WeakMap<Track, [number, number]>()
  const overWalks = net.edges.filter((e) => e.name?.startsWith('bridge-walk'))
  /** Metres along a track on foot or on a bicycle that are on a walk of the north bridge. */
  const spanned = (track: Track): [number, number] | undefined => {
    let span = spans.get(track)
    if (span) return span
    const { x, z, s, n } = track.path
    const over = (i: number) => overWalks.some((e) => e.line.some((p) => Math.abs(p[0] - x[i]) < 4 && Math.abs(p[1] - z[i]) < 4))
    for (let i = 0; i < n; i++) if (over(i)) span = [span ? span[0] : s[i], s[i]]
    if (span) spans.set(track, span)
    return span
  }
  const paint = (seed: number): RGB => paints[Math.max(0, weighted(paints.map((p) => p[1]), threshold(seed, 11)))][0]
  const carModel = (seed: number): Model => (['saloon', 'tall', 'pickup'] as const)[Math.max(0, weighted([45, 40, 15], threshold(seed, 12)))]

  const streams: Stream[] = []
  // ------------------------------------------------------------------------------------------
  // Cars over the bridges.
  // ------------------------------------------------------------------------------------------
  /** Two of the roads over the bridges are each one lane at a ramp: how far a bend is eased where they join, in meters. */
  const smooth = 24
  const stretch = (name: string) => net.edges.find((e) => e.name === name)
  /**
   * The three roads over the water that people cross on the level: the ramp up from Bayshore, the ramp down to it, and the
   * road that leaves the island for the north bridge. `busy` says whether one has a car on it whose place in its timetable
   * is within `near` seconds of a time.
   */
  type Road = 'on' | 'off' | 'out'
  type Ramp = { track: Track; /** Seconds along the track at which the timetable's own time is kept. */ pass: number; busy: (time: number, near: number) => boolean }
  let ramps: Record<Road, Ramp> | undefined
  type Crossing = [road: Road, after: number, lead: number]
  /** A time put off, a little at a time, until whoever is on a track then crosses each road between two of its cars. The road off the island has two lanes to get over. */
  const clearOf = (at: number, crossings: Crossing[], near: number) => {
    for (let k = 0; k < 32; k++) {
      const t = at + k * 1.1 * SECOND
      if (crossings.every(([road, after, lead]) => !ramps![road].busy(t + (after - lead) * 1000, road === 'out' ? near + 0.6 : near))) return t
    }
    return undefined
  }
  /** Where a track crosses those roads, and when: kept, as the track is. */
  const crossed = new WeakMap<Track, Crossing[]>()
  const crossingsOf = (track: Track) => {
    let list = crossed.get(track)
    if (!list) {
      list = []
      if (ramps) for (const road of ['on', 'off', 'out'] as const) for (const [mine, its] of meetings(track, ramps[road].track)) list.push([road, mine, its - ramps[road].pass])
      crossed.set(track, list)
    }
    return list
  }

  /** The path that crosses the road to the north bridge on the level, on the island. */
  const level = new Set<Edge>()

  if (gate.on.length && gate.off.length) {
    /** Where a car that comes on to the island is going, or where one that leaves it set out: by the hour. */
    const where = (seed: number, at: number, leaving: boolean): number => {
      const pm = step(10, 14, hourOf(at))
      // Visitors leave a while after they came; staff arrive in the morning and leave in the evening.
      const then = leaving ? at - 40 * MINUTE : at
      const weights = [
        leaving ? 0.75 - 0.4 * pm : 0.35 + 0.4 * pm,
        0.9 * activity('village', then),
        0.8 * activity('hospital', at) * (leaving ? 0.7 + 0.6 * pm : 1.3 - 0.6 * pm),
        0.06 + 0.6 * activity('beachgoer', then),
        0.03 + 0.15 * activity('boat', then),
      ]
      const list = ends4[endKinds[Math.max(0, weighted(weights, threshold(seed, 13)))]]
      return list.length ? list[Math.floor(threshold(seed, 14) * list.length)] : -1
    }
    /** Whether a place of the two timetables holds a car. */
    const comes = (seed: number, at: number) => threshold(seed, 10) < rates.bridge.full * activity('car', at)
    /** Seconds along a track at which it passes the place its timetable is kept by. */
    const passes = new WeakMap<Track, number>()
    /** The track of a car to or from an end, and by which way: over the measured bridges, or on to the island where the map stops. */
    let way: (end: number, leaving: boolean, byRamp: boolean) => Track | null
    /** Seconds a car takes to an end or from it at the streets' own speeds: how long it is about is this and what bends and stops add. */
    let least: (end: number, leaving: boolean) => number
    /** How long before the time of its place a car may come into being, and how long after it one that leaves may be gone. */
    let ahead = 0,
      after = 0,
      offset = 0
    const [hyde, onRamp, south, landing, clinic] = ['hyde-park', 'on-ramp', 'south-bridge', 'south-landing', 'hospital-ramp'].map(stretch)
    const [north, offRamp, bayIn, bayMid, bayOut, bayBack] = ['north-bridge', 'off-ramp', 'boulevard-in', 'boulevard-between', 'boulevard-out', 'boulevard-back'].map(stretch)
    if (hyde && onRamp && south && landing && clinic && north && offRamp && bayIn && bayMid && bayOut && bayBack) {
      const run = (...edges: Edge[]): Leg[] => edges.map((edge) => ({ edge, forward: true }))
      /** The one-way road that carries a bridge's traffic on to the island's first junction, or from it. */
      const chain = (j: number, onward: boolean) => {
        const out: Edge[] = []
        for (;;) {
          const next = edgesAt(j).find((e) => approach(e) && !e.across && (onward ? e.a : e.b) === j && !out.includes(e))
          if (!next) return { edges: onward ? out : out.reverse(), end: j }
          out.push(next)
          j = onward ? next.b : next.a
        }
      }
      const inTo = chain(landing.b, true),
        outOf = chain(north.a, false)
      const how = { step: 10, smooth }
      /** Among the south bridge's lanes, where the ramp from Bayshore comes in. */
      const joining = mixAt(onRamp, south)
      const far = (track: Track, j: number) => nearestOn(track.path, net.x[j], net.z[j]).d,
        near = (track: Track, j: number) => when(track, far(track, j))
      // The way over is laid once for each lane it is driven in, and every car's own way about the island is added to it.
      const byRoad = reach(net, inTo.end, true, isDriven),
        byClinic = reach(net, clinic.b, true, isDriven),
        outward = reach(net, outOf.end, false, isDriven)
      const extra = clinic.length / 9.5 - landing.length / 11 - inTo.edges.reduce((sum, e) => sum + e.length, 0) / 11
      const sooner = (j: number) => byClinic.cost[j] + extra < byRoad.cost[j]
      // Whoever comes for the hospital comes by its ramp: to one of its own drives, and not to the streets this side of them.
      const clinics = within(places.hospital, 240, (j) => stoppable(j) && sooner(j))
      if (clinics.length) ends4.hospital = sample(clinics, 10)
      way = (end, leaving, byRamp) => {
        // Which of the two lanes a car keeps to goes with where it is bound, so that a route is one route.
        const side = threshold(end, leaving ? 17 : 18) < 0.5 ? 0 : 1
        const home = { pull: leaving ? { from: 1.3 } : { to: 1.3 }, step: 10 }
        if (leaving) {
          const own = legs(net, outward, end)
          if (!own?.length) return null
          const over = byRamp
            ? once('off', () => lay(run(...outOf.edges, offRamp, bayOut), { ...how, side: inLanes([...outOf.edges.map(() => 1), 1, 1, 1]) }))
            : once('plant' + side, () => lay(run(...outOf.edges, north), { ...how, side: inLanes([side]) }))
          const track = timed([lay(own, home), over], { from: 0 })
          passes.set(track, near(track, north.a))
          spans.set(track, [far(track, north.a), byRamp ? far(track, offRamp.b) : track.path.length])
          return track
        }
        // To the hospital by its own ramp, which leaves the bridge on the left, and to everywhere else by the road.
        const first = byRamp ? [bayIn, onRamp] : [hyde],
          lanes = byRamp ? [1, 1, joining] : [side, side]
        const ramp = sooner(end)
        const own = legs(net, ramp ? byClinic : byRoad, end)
        if (!own?.length) return null
        const over = once('on' + byRamp + (ramp ? 'clinic' : side), () =>
          ramp ? lay(run(...first, south, clinic), { ...how, side: inLanes(byRamp ? [...lanes, 0, 0] : [0]) }) : lay(run(...first, south, landing, ...inTo.edges), { ...how, side: inLanes([...lanes, side, side, 0]) }),
        )
        const track = timed([over, lay(own, home)], { to: 0 })
        passes.set(track, near(track, south.a))
        spans.set(track, [byRamp ? far(track, onRamp.a) : 0, far(track, ramp ? clinic.b : landing.b)])
        return track
      }
      least = (end, leaving) => 60 + (leaving ? outward.cost[end] : Math.min(byClinic.cost[end] + 30, byRoad.cost[end] + 30))
      ahead = 100 * SECOND
      after = 110 * SECOND

      // The two ramps as they are driven, for whoever has to cross one, and the times the places of their timetables are kept by.
      const every = rates.bridge.every
      const on = drive(run(bayIn, onRamp, south), { ...how, side: inLanes([1, 1, joining, 1]) }),
        off = drive(run(...outOf.edges, offRamp, bayOut), { ...how, side: inLanes([1]) })
      const onPass = near(on, south.a),
        offPass = near(off, north.a)
      const along = drive(run(bayIn, bayMid, bayOut), { ...how, side: inLanes([1]) })
      const leave = near(along, bayMid.a),
        join = near(along, bayMid.b)
      // A car on the boulevard passes the foot of the one ramp half a place after the last car on to it could have. At the other
      // it passes sooner after: the car that comes down is still turning in when the one ahead of it has to be clear.
      const half = every / 2,
        soon = 0.15 * SECOND
      const phase = mod(half - (onPass - near(on, bayMid.a)) * 1000, every)
      const shift = mod(phase + (join - leave - (near(off, bayMid.b) - offPass)) * 1000 - soon, every)
      offset = shift
      const holds = (leaving: boolean, any = false) => (time: number, within: number) => {
        const put = leaving ? shift : 0
        for (let n = Math.ceil((time - within * 1000 - put) / every); n * every + put <= time + within * 1000; n++) {
          const seed = n * 2 + (leaving ? 1 : 0)
          if (comes(seed, n * every + put) && (any || threshold(seed, 15) < rates.bay.ramp)) return true
        }
        return false
      }
      // The road to the north bridge from some way before the bridge's own road begins: the path across it is there.
      const before: Edge[] = []
      for (let j = outOf.end; before.length < 3; ) {
        const last = edgesAt(j).find((e) => e.b === j && e.oneway && isDriven(e) && e.kind === north.kind)
        if (!last) break
        before.unshift(last)
        j = last.a
      }
      const out = drive(run(...before, ...outOf.edges, north), { ...how, side: (e) => (e.across || e.over ? inLanes([0])(e, true, 0) : 0) })
      ramps = { on: { track: on, pass: onPass, busy: holds(false) }, off: { track: off, pass: offPass, busy: holds(true) }, out: { track: out, pass: near(out, north.a), busy: holds(true, true) } }
      for (const e of [...before, ...outOf.edges]) for (const j of [e.a, e.b]) for (const i of net.at[j]) if ((walked as string[]).includes(net.edges[i].kind) && !isDriven(net.edges[i])) level.add(net.edges[i])

      // ------------------------------------------------------------------------------------------
      // Cars along Bayshore that pass the island by.
      // ------------------------------------------------------------------------------------------
      const fixed = new Map<string, Track>()
      const passing = (back: boolean, mixes: number[]) => {
        const key = back + mixes.join('')
        let track = fixed.get(key)
        if (!track) fixed.set(key, (track = drive(back ? run(bayBack) : run(bayIn, bayMid, bayOut), { ...how, side: inLanes(mixes) })))
        return track
      }
      const byTheBay = (n: number, time: number, back: boolean): Ride | undefined => {
        const at = back ? time : time + phase
        const seed = n * 2 + (back ? 1 : 0)
        if (threshold(seed, 50) >= rates.bay.full * activity('car', at)) return undefined
        const keeps = threshold(seed, 51) < 0.5 ? 0 : 1
        // The car a place ahead turns off for the ramp, or comes in from the other: it is slow there, and this one is in the other lane.
        const slow = !back && holds(false)(at - half + (onPass - near(on, bayMid.a)) * 1000, 0.3),
          joins = !back && holds(true)(at + (join - leave) * 1000 - soon - (near(off, bayMid.b) - offPass) * 1000, 0.3)
        const track = passing(back, back ? [keeps, threshold(seed, 52) < 0.7 ? keeps : 1 - keeps] : [slow ? 0 : keeps, slow ? 0 : keeps, joins ? 0 : keeps, joins ? 0 : keeps])
        const t0 = back ? at : at - leave * 1000
        return rideOf({ from: t0, to: t0 + track.duration * 1000, t0, track, model: carModel(seed + 3e5), sort: 'car', id: (back ? 13e6 : 14e6) + n, tone: paint(seed + 3e5), rise: 2000, fall: 2000, size: 1 })
      }
      const longWay = Math.max(along.duration, passing(true, [0, 1]).duration) * 1000 + 5 * SECOND
      const onward = timetable<Ride>(rates.bay.every, longWay, longWay, (n, at) => byTheBay(n, at, false)),
        backward = timetable<Ride>(rates.bay.every, 0, longWay, (n, at) => byTheBay(n, at, true))
      streams.push({ name: 'cars along Bayshore', each: (sim, out) => (onward.each(sim, (ride) => show(ride, sim, out)), backward.each(sim, (ride) => show(ride, sim, out))) })
    } else {
      const inward = reach(net, gate.on[0], true, isDriven),
        outward = reach(net, gate.off[0], false, isDriven)
      least = (end, leaving) => (leaving ? outward : inward).cost[end]
      way = (end, leaving) => {
        const run = legs(net, leaving ? outward : inward, end)
        if (!run?.length) return null
        const track = drive(run, leaving ? { from: 0, pull: { from: 1.3 }, step: 10 } : { to: 0, pull: { to: 1.3 }, step: 10 })
        const span = spanOf(run)
        if (span) spans.set(track, span)
        passes.set(track, leaving ? track.duration : 0)
        return track
      }
    }
    const car = (n: number, time: number, leaving: boolean): Later<Ride> | undefined => {
      const seed = n * 2 + (leaving ? 1 : 0)
      const at = leaving ? time + offset : time
      if (!comes(seed, at)) return undefined
      const end = where(seed, at, leaving)
      if (end < 0) return undefined
      const trip = (): Ride | undefined => {
        const byRamp = !!ramps && threshold(seed, 15) < rates.bay.ramp
        const track = route((leaving ? 'off:' : 'on:') + (byRamp ? 'bay:' : '') + end, () => way(end, leaving, byRamp))
        if (!track) return undefined
        const long = track.duration * 1000
        // A place's time is when its car passes the junction with the ramp, and where the map stops short of that, when it reaches the far end of the span or comes on to it.
        const t0 = at - passes.get(track)! * 1000
        return rideOf({
          from: leaving ? t0 - 2500 : t0,
          to: leaving ? t0 + long : t0 + long + 2500,
          t0,
          track,
          model: carModel(seed),
          sort: 'car',
          id: seed,
          tone: paint(seed),
          rise: leaving ? 1500 : 2000,
          fall: leaving ? 2000 : 1500,
          span: spans.get(track),
          size: 1,
        })
      }
      return { within: (least(end, leaving) * 1.5 + 60) * SECOND, trip }
    }
    const arriving = timetable<Ride>(rates.bridge.every, ahead, longest + 3000, (n, at) => car(n, at, false))
    const leaving = timetable<Ride>(rates.bridge.every, longest + 3000, after, (n, at) => car(n, at, true))
    streams.push({ name: 'cars arriving', each: (sim, out) => arriving.each(sim, (ride) => show(ride, sim, out)) })
    streams.push({ name: 'cars leaving', each: (sim, out) => leaving.each(sim, (ride) => show(ride, sim, out)) })
  }

  // ------------------------------------------------------------------------------------------
  // Trips that stay on the island: a few cars, and the golf carts.
  // ------------------------------------------------------------------------------------------
  const hubs: { place: Place; ok: (j: number) => boolean; weight: (at: number) => number }[] = [
    { place: 'village', ok: stoppable, weight: (at) => 0.25 + activity('village', at) },
    { place: 'beach', ok: stoppable, weight: (at) => 0.2 + 1.2 * activity('beachgoer', at) },
    { place: 'yacht', ok: stoppable, weight: (at) => 0.15 + 0.5 * activity('boat', at) },
    { place: 'marina', ok: stoppable, weight: (at) => 0.1 + 0.3 * activity('boat', at) },
  ]
  const hubAt = hubs.map((h) => nearest(places[h.place], h.ok))
  // A cart keeps off the boulevard where it can: a metre of it counts for more.
  const cartWeigh = (e: Edge) => (e.length / Math.min(cartTop, e.kind === 'service' ? 4.2 : cartTop)) * (e.kind === 'tertiary' ? 1.5 : 1)
  const about = (n: number, at: number, cart: boolean): Later<Ride> | undefined => {
    const seed = n * 2 + (cart ? 0 : 1)
    const dark = lampsOn(sunAt(at).elevation)
    // Carts are for the daylight: a few are still out after dark.
    const level = cart ? rates.cart.full * activity('cart', at) * (1 - 0.8 * dark) : rates.local.full * activity('car', at)
    if (threshold(seed, 20) >= level) return undefined
    const h = weighted(hubs.map((hub) => hub.weight(at)), threshold(seed, 21))
    if (h < 0 || hubAt[h] < 0) return undefined
    const home = ends4.home[Math.floor(threshold(seed, 22) * ends4.home.length)]
    const back = threshold(seed, 23) < 0.5
    const key = (cart ? 'cart:' : 'car:') + h + (back ? '<' : '>') + home
    const t = tree((cart ? 'cart' : 'car') + h + (back ? 'out' : 'in'), () => reach(net, hubAt[h], back, island, false, cart ? cartWeigh : undefined))
    const trip = (): Ride | undefined => {
      const track = route(key, () => {
        const run = legs(net, t, home)
        if (!run?.length) return null
        return cart
          ? drive(run, { top: cartTop, keep: 0.78, from: 0, to: 0, pull: { from: 0.7, to: 0.7 }, step: 10, radius: 4 })
          : drive(run, { from: 0, to: 0, pull: { from: 1.3, to: 1.3 }, step: 10 })
      })
      if (!track) return undefined
      return rideOf({
        from: at,
        to: at + track.duration * 1000 + 5000,
        t0: at + 2500,
        track,
        model: cart ? 'cart' : carModel(seed),
        sort: cart ? 'cart' : 'car',
        id: 1e6 + seed,
        tone: cart ? cartPaints[Math.floor(threshold(seed, 24) * cartPaints.length)] : paint(seed),
        rise: 1500,
        fall: 1500,
        size: 1,
      })
    }
    return { within: (t.cost[home] * 1.6 + 60) * SECOND, trip }
  }
  const carts = timetable<Ride>(rates.cart.every, 0, longest + 6000, (n, at) => about(n, at, true))
  const locals = timetable<Ride>(rates.local.every, 0, longest + 6000, (n, at) => about(n, at, false))
  streams.push({ name: 'golf carts', each: (sim, out) => carts.each(sim, (ride) => show(ride, sim, out)) })
  streams.push({ name: 'cars about the island', each: (sim, out) => locals.each(sim, (ride) => show(ride, sim, out)) })

  // ------------------------------------------------------------------------------------------
  // People on foot, and on bicycles.
  // ------------------------------------------------------------------------------------------
  // On foot a metre of path counts for less than a metre of kerb, so a walk finds the trail.
  const footWeigh = (e: Edge) => e.length * (e.kind === 'footway' || e.kind === 'cycleway' || e.kind === 'path' ? 0.7 : e.kind === 'tertiary' ? 1.15 : 1)
  const walks: { place: Place; weight: (at: number, jog: boolean) => number }[] = [
    { place: 'trailTop', weight: (_, jog) => (jog ? 0.8 : 0.35) },
    { place: 'trailMid', weight: (_, jog) => (jog ? 0.9 : 0.45) },
    { place: 'trailFoot', weight: (_, jog) => (jog ? 0.7 : 0.35) },
    { place: 'severn', weight: (at) => 0.35 + 0.5 * activity('beachgoer', at) },
    { place: 'beach', weight: (at) => 0.15 + 1.6 * activity('beachgoer', at) },
    { place: 'village', weight: (at, jog) => (jog ? 0.05 : 0.2 + 1.1 * activity('village', at)) },
    { place: 'marina', weight: () => 0.2 },
    { place: 'riverwalk', weight: () => 0.2 },
  ]
  const walkAt = walks.map((w) => nearest(places[w.place], (j) => edgesAt(j).some(afoot)))
  // For each place people walk to, the junctions about it in order of how far off they are on foot.
  const round = walks.map((_, h) => {
    if (walkAt[h] < 0) return undefined
    const t = reach(net, walkAt[h], true, afoot, true, footWeigh)
    const order = Array.from({ length: net.x.length }, (_, j) => j)
      .filter((j) => Number.isFinite(t.cost[j]) && edgesAt(j).some((e) => afoot(e) && e.kind !== 'tertiary'))
      .sort((a, b) => t.cost[a] - t.cost[b])
    return { tree: t, order }
  })
  /** One of the junctions between two distances on foot from a place, or -1. */
  const from = (h: number, near: number, far: number, share: number) => {
    const r = round[h]
    if (!r) return -1
    let lo = 0,
      hi = r.order.length
    while (lo < r.order.length && r.tree.cost[r.order[lo]] < near) lo++
    while (hi > lo && r.tree.cost[r.order[hi - 1]] > far) hi--
    return hi > lo ? r.order[lo + Math.floor(share * (hi - lo))] : -1
  }
  const onFoot = (n: number, at: number): Later<Ride> | undefined => {
    if (threshold(n, 30) >= rates.foot.full * activity('walker', at)) return undefined
    const hour = hourOf(at)
    const early = 1 - step(7.5, 9.5, hour),
      late = step(16, 18, hour)
    // Joggers and dog walkers in the early morning; walkers through the day; some of each toward evening.
    const sort = (['walker', 'jogger', 'dog-walker'] as const)[Math.max(0, weighted([0.55, 0.12 + 0.45 * early + 0.12 * late, 0.12 + 0.25 * early + 0.14 * late], threshold(n, 31)))]
    const jog = sort === 'jogger'
    const h = weighted(walks.map((w) => w.weight(at, jog)), threshold(n, 32))
    if (h < 0) return undefined
    const home = jog ? from(h, 450, 1900, threshold(n, 33)) : from(h, 90, sort === 'walker' ? 620 : 480, threshold(n, 33))
    if (home < 0) return undefined
    // How far toward the place they go before turning for home, and where on the kerb they keep.
    const far = jog ? 3 : 1 + Math.floor(threshold(n, 34) * 3),
      kerb = Math.floor(threshold(n, 35) * 3)
    // One of four paces, and the pace is part of the route's name: a route is kept once it is made, so two people
    // who share one must share everything that shaped it, or which of them was asked about first would show.
    const pace = Math.floor(threshold(n, 36) * 4)
    const speed = jog ? 2.7 + 0.125 * (pace + 0.5) : sort === 'walker' ? 1.25 + 0.05 * (pace + 0.5) : 1.15 + 0.0375 * (pace + 0.5)
    const trip = (): Ride | undefined => {
      const track = route(`foot:${h}:${home}:${far}:${kerb}:${sort}:${pace}`, () => {
        const back = legs(net, round[h]!.tree, home)
        if (!back?.length) return null
        // The way there is the way back reversed; they turn round part of the way, or at the place itself.
        const there = back
          .slice()
          .reverse()
          .map((leg) => ({ edge: leg.edge, forward: !leg.forward }))
        const total = there.reduce((sum, leg) => sum + leg.edge.length, 0)
        const goal = (total * (far + 1)) / 4
        const out: typeof there = []
        let gone = 0
        for (const leg of there) {
          out.push(leg)
          gone += leg.edge.length
          if (gone >= goal) break
        }
        const run = [...out, ...out.slice().reverse().map((leg) => ({ edge: leg.edge, forward: !leg.forward }))]
        const side = (e: Edge) => (street(e) ? widths[e.kind] / 2 + 0.3 + kerb * 0.25 : isDriven(e) ? widths[e.kind] / 2 - 0.4 : (kerb - 1) * 0.45 + 0.3)
        return drive(run, { side, afoot: true, speed: () => speed, y: 0.66, radius: 1.5, gain: 3, brake: 3, grip: 5, step: 14 })
      })
      if (!track) return undefined
      const child = threshold(n, 44) < 0.14
      return rideOf({
        from: at,
        to: at + track.duration * 1000,
        t0: at,
        track,
        model: child ? 'child' : 'person',
        sort,
        id: 2e6 + n,
        tone: shirts[Math.floor(threshold(n, 37) * shirts.length)],
        rise: 2500,
        fall: 2500,
        dog: sort === 'dog-walker' ? coats[Math.floor(threshold(n, 38) * coats.length)] : undefined,
        size: child ? 0.62 : 0.94 + 0.12 * threshold(n, 39),
      })
    }
    // The way there is no longer than its cost would have it if it were all path, and they may go one stretch past the place they turn.
    return { within: ((2 * ((round[h]!.tree.cost[home] / 0.7) * ((far + 1) / 4) + 95)) / speed + 60) * SECOND, trip }
  }
  const people = timetable<Ride>(rates.foot.every, 0, longest, onFoot)
  // ------------------------------------------------------------------------------------------
  // The Village: people on its two pavements and cars standing in its marked spaces. How many
  // follows the Village's own hours (day-rhythm.ts), not the walkers': a walk on the trail is for
  // the morning, and the Village is busiest at lunch and in the evening.
  // ------------------------------------------------------------------------------------------
  const walksOf = pavements()
  const strolling = (n: number, at: number): Stroll | undefined => {
    const open = Math.max(0, activity('village', at) - rates.stroll.shut) / (1 - rates.stroll.shut)
    if (!walksOf.length || threshold(n, 60) >= rates.stroll.full * open) return undefined
    const { path } = walksOf[Math.floor(threshold(n, 61) * walksOf.length)]
    // From one door to another, either way: somewhere along the pavement to somewhere farther along it.
    const far = Math.min(path.length, rates.stroll.least + threshold(n, 62) * (rates.stroll.most - rates.stroll.least))
    const start = threshold(n, 63) * (path.length - far)
    const way = threshold(n, 64) < 0.5 ? 1 : -1
    const pace = 1.05 + 0.3 * threshold(n, 65)
    return {
      from: at,
      to: at + (far / pace) * 1000,
      path,
      start: way > 0 ? start : start + far,
      way,
      pace,
      id: 2.5e6 + n,
      tone: shirts[Math.floor(threshold(n, 66) * shirts.length)],
      size: 0.94 + 0.12 * threshold(n, 67),
    }
  }
  const strollers = timetable<Stroll>(rates.stroll.every, 0, (rates.stroll.most / 1.05) * 1000 + SECOND, strolling)
  const stroll = (one: Stroll, sim: number, out: Census) => {
    const seen = out.next()
    if (!seen) return
    place(one.path, one.start + (one.way * one.pace * (sim - one.from)) / 1000, P, 1)
    seen.model = 'person'
    seen.sort = 'walker'
    seen.id = one.id
    seen.x = P.x
    seen.y = P.y
    seen.z = P.z
    seen.turn = one.way > 0 ? P.turn : P.turn + Math.PI
    seen.size = one.size
    seen.r = one.tone[0]
    seen.g = one.tone[1]
    seen.b = one.tone[2]
    seen.fade = ends(one, sim, 2500, 2500)
    seen.floor = P.y - 0.03
    seen.speed = one.pace
    seen.small = true
  }
  // Each marked space has its turn once in `rates.park.turn`: a car stands in it for a while, or it stays empty.
  // A stay is shorter than a turn, so no space ever holds two cars; the spaces take their turns in a shuffled order,
  // so neighbours do not fill one after another.
  const spaces = stalls()
  const turns = spaces.map((_, i) => i).sort((a, b) => threshold(a, 80) - threshold(b, 80))
  const standing = (n: number, at: number): Stand | undefined => {
    const stay = rates.park.least + threshold(n, 81) * (rates.park.most - rates.park.least)
    const from = at + threshold(n, 82) * MINUTE
    if (threshold(n, 83) >= rates.park.full * activity('village', from + stay / 2)) return undefined
    const stall = spaces[turns[((n % spaces.length) + spaces.length) % spaces.length]]
    const model = carModel(n + 7e5) as keyof typeof carLong
    const [x, z] = parked(stall, carLong[model])
    return { from, to: from + stay, x, y: stall.y, z, turn: stall.turn, model, id: 5e6 + n, tone: paint(n + 7e5) }
  }
  const stands = spaces.length ? timetable<Stand>(rates.park.turn / spaces.length, 0, rates.park.most + MINUTE, standing) : undefined
  const stand = (one: Stand, sim: number, out: Census) => {
    const seen = out.next()
    if (!seen) return
    seen.model = one.model
    seen.sort = 'parked'
    seen.id = one.id
    seen.x = one.x
    seen.y = one.y
    seen.z = one.z
    seen.turn = one.turn
    seen.r = one.tone[0]
    seen.g = one.tone[1]
    seen.b = one.tone[2]
    seen.fade = ends(one, sim, 3000, 3000)
    seen.floor = one.y - 0.03
    // Among stalls drawn at their true size, a car is its true size at any distance.
    seen.grow = 0
    seen.still = true
  }
  // A cyclist rides in the road, with the traffic, and on the trail.
  const rides: { place: Place; weight: (at: number) => number }[] = [
    { place: 'trailTop', weight: () => 0.7 },
    { place: 'trailFoot', weight: () => 0.7 },
    { place: 'beach', weight: (at) => 0.4 + 1.4 * activity('beachgoer', at) },
    { place: 'village', weight: (at) => 0.3 + 0.6 * activity('village', at) },
  ]
  const rideAt = rides.map((r) => nearest(places[r.place], (j) => edgesAt(j).some(ridden) && edgesAt(j).every((e) => !e.oneway)))
  const wheelWeigh = (e: Edge) => e.length * (e.kind === 'cycleway' ? 0.6 : e.kind === 'tertiary' ? 1.3 : 1)
  const cycling = (n: number, at: number): Ride | undefined => {
    if (threshold(n, 40) >= rates.cycle.full * activity('cyclist', at)) return undefined
    const h = weighted(rides.map((r) => r.weight(at)), threshold(n, 41))
    if (h < 0 || rideAt[h] < 0) return undefined
    const home = ends4.home[Math.floor(threshold(n, 42) * ends4.home.length)]
    const track = route(`cycle:${h}:${home}`, () => {
      const there = legs(net, tree('wheel' + h + 'in', () => reach(net, rideAt[h], false, ridden, false, wheelWeigh)), home),
        back = legs(net, tree('wheel' + h + 'out', () => reach(net, rideAt[h], true, ridden, false, wheelWeigh)), home)
      if (!there?.length || !back?.length) return null
      const side = (e: Edge) => (e.kind === 'cycleway' ? 0.45 : e.oneway ? 1.6 : (widths[e.kind] / 2) * 0.8)
      return drive([...there, ...back], { side, speed: () => 5.2, y: 0.72, radius: 3, from: 0, to: 0, gain: 1.2, brake: 2, grip: 3, step: 12 })
    })
    if (!track) return undefined
    return rideOf({
      from: at,
      to: at + track.duration * 1000 + 3000,
      t0: at + 1500,
      track,
      model: 'cyclist',
      sort: 'cyclist',
      id: 3e6 + n,
      tone: shirts[Math.floor(threshold(n, 43) * shirts.length)],
      rise: 1500,
      fall: 1500,
      size: 1,
    })
  }
  const cyclists = timetable<Ride>(rates.cycle.every, 0, longest + 4000, cycling)

  // ------------------------------------------------------------------------------------------
  // The walk along the bay, and over the north bridge to it. These go one way, from one far end to the other or between
  // the island and a far end, and only a few turn back: the walk along Bayshore is much longer than the piece of it here.
  // ------------------------------------------------------------------------------------------
  const footEnds = ['walk-south-west', 'walk-downtown'].map((name) => net.named.get(name) ?? -1),
    middle = net.named.get('under-flyover') ?? -1
  if (footEnds.every((j) => j >= 0) && middle >= 0) {
    const over = (e: Edge) => (walked as string[]).includes(e.kind) && (!e.bridge || e.across === 'walk') && !approach(e)
    const bay = (e: Edge) => !!e.name?.startsWith('bay-walk')
    const byFoot = footEnds.map((j) => reach(net, j, false, over, true, footWeigh)),
      /** The same by the bridge's eastern walk alone, which is reached without crossing the road that goes over it. */
      byEast = footEnds.map((j) => reach(net, j, false, (e) => over(e) && !level.has(e), true, footWeigh))
    /** The junctions of the island a walk or a ride over the bridge begins or ends at: so many meters from its far end by the walks, and on a street people live on. */
    const inland = reach(net, middle, true, over, true, (e) => e.length)
    const about = (least: number, most: number) =>
      sample(
        homes.filter((j) => inland.cost[j] > least && inland.cost[j] < most && footEnds.every((_, i) => Number.isFinite(byFoot[i].cost[j]))),
        24,
      )
    const near = about(250, 620),
      farther = about(250, 1500)
    const pacing = (n: number, at: number): Ride | undefined => {
      const hour = hourOf(at)
      const early = 1 - step(7.5, 9.5, hour),
        late = step(16, 18, hour)
      // Fuller in the morning and toward evening than the rest of the walkers' day: an illustration, like the rest.
      if (threshold(n, 53) >= rates.bayFoot.full * activity('walker', at) * (0.6 + 0.4 * Math.max(early, late))) return undefined
      const sort = (['walker', 'jogger', 'dog-walker'] as const)[Math.max(0, weighted([0.5, 0.25 + 0.35 * early + 0.15 * late, 0.1 + 0.15 * early + 0.08 * late], threshold(n, 54)))]
      const jog = sort === 'jogger'
      const back = threshold(n, 55) < 0.5,
        to = threshold(n, 56) < 0.5 ? 0 : 1
      const list = jog ? farther : near
      const island = list.length && threshold(n, 57) < 0.4 ? list[Math.floor(threshold(n, 58) * list.length)] : -1
      const pace = Math.floor(threshold(n, 59) * 4),
        lane = Math.floor(threshold(n, 68) * 3)
      const even = jog ? 2.7 + 0.125 * (pace + 0.5) : sort === 'walker' ? 1.25 + 0.05 * (pace + 0.5) : 1.15 + 0.0375 * (pace + 0.5)
      const by = (east: boolean) => route(`bay:${to}${back ? '<' : '>'}${island}:${lane}:${sort}:${pace}${east ? ':east' : ''}`, () => {
        const run = legs(net, (east ? byEast : byFoot)[to], island < 0 ? footEnds[1 - to] : island)
        if (!run?.length) return null
        // Everyone keeps to the right of the walk, so that those who meet pass.
        const side = (e: Edge) => (bay(e) ? 0.35 + lane * 0.4 : e.across ? 0.45 : street(e) ? widths[e.kind] / 2 + 0.3 + lane * 0.25 : isDriven(e) ? widths[e.kind] / 2 - 0.4 : 0.4)
        const how = { side, afoot: true, y: 0.66, radius: 1.5, gain: 3, brake: 3, grip: 5, step: 14 }
        // The way over the water and along the bay is the same for all who set out from one end of it: it is laid once.
        const shore = run.findIndex((leg) => leg.edge.across)
        const parts = [run.slice(0, shore), run.slice(shore)].filter((part) => part.length)
        const there = (part: Leg[]) =>
          back
            ? part
                .slice()
                .reverse()
                .map((leg) => ({ edge: leg.edge, forward: !leg.forward }))
            : part
        const laid = parts.map((part) => (part[0].edge.across ? once(`${to}${back}${lane}:${part.map((leg) => net.edges.indexOf(leg.edge)).join()}`, () => lay(there(part), how)) : lay(there(part), how)))
        return timed(back ? laid.reverse() : laid, { ...how, even })
      })
      // The bay walk crosses the foot of each ramp, and the bridge's western walk is reached over the road to the bridge: whoever
      // comes to one waits, before setting out, for a gap between two cars. Where the road has none, the eastern walk serves.
      const gap = (track: Track | null) => (track ? clearOf(at, crossingsOf(track), 2.4) : undefined)
      let track = by(island >= 0 && threshold(n, 60) < 0.4),
        t0 = gap(track)
      if (t0 === undefined && island >= 0) t0 = gap((track = by(true)))
      if (!track || t0 === undefined) return undefined
      return rideOf({
        from: t0,
        to: t0 + track.duration * 1000,
        t0,
        track,
        model: 'person',
        sort,
        id: 15e6 + n,
        tone: shirts[Math.floor(threshold(n, 69) * shirts.length)],
        rise: 2500,
        fall: 2500,
        dog: sort === 'dog-walker' ? coats[Math.floor(threshold(n, 71) * coats.length)] : undefined,
        size: 0.94 + 0.12 * threshold(n, 72),
        span: spanned(track),
      })
    }
    const pacers = timetable<Ride>(rates.bayFoot.every, 0, longest + 40 * SECOND, pacing)
    streams.push({ name: 'people on the bay walk', each: (sim, out) => pacers.each(sim, (ride) => show(ride, sim, out)) })

    // On bicycles: along the boulevard in its bicycle lanes, and between the island and the bay walk over the north bridge, on
    // its walk and slowly.
    const mounted = (e: Edge) => !level.has(e) && (ridden(e) || (e.kind === 'footway' && (e.across === 'walk' || inland.cost[e.a] < 480)))
    const byWheel = footEnds.map((j) => [false, true].map((out) => reach(net, j, out, mounted, false, wheelWeigh)))
    const lanes = [['boulevard-in', 'boulevard-between', 'boulevard-out'], ['boulevard-back']].map((names) => names.map(stretch).flatMap((edge) => (edge ? [{ edge, forward: true }] : [])))
    const starts = about(300, 2600).filter((j) => edgesAt(j).every((e) => !e.oneway) && byWheel.every((both) => both.every((t) => Number.isFinite(t.cost[j]))))
    const wheeling = (n: number, at: number): Ride | undefined => {
      if (threshold(n, 73) >= rates.bayCycle.full * activity('cyclist', at)) return undefined
      const which = threshold(n, 74)
      const lane = which < 0.35 ? 0 : which < 0.65 ? 1 : -1
      const to = threshold(n, 75) < 0.5 ? 0 : 1,
        out = threshold(n, 76) < 0.5
      const home = lane < 0 && starts.length ? starts[Math.floor(threshold(n, 78) * starts.length)] : -1
      const track = route(lane < 0 ? `wheel:${to}${out}${home}` : `wheel:lane${lane}`, () => {
        if (lane >= 0) return lanes[lane].length ? drive(lanes[lane], { side: (e) => e.lanes?.wheel ?? 0, speed: () => 5.4, y: 0.72, smooth: 12, gain: 1.2, brake: 2, grip: 3, step: 12 }) : null
        const run = home < 0 ? undefined : legs(net, byWheel[to][out ? 1 : 0], home)
        if (!run?.length) return null
        const side = (e: Edge) => (e.kind === 'cycleway' ? 0.45 : e.kind === 'footway' ? (bay(e) ? 0.55 : 0.4) : e.oneway ? 1.6 : (widths[e.kind] / 2) * 0.8)
        return drive(run, { side, speed: (e) => (e.kind !== 'footway' ? 5.2 : bay(e) ? 4.2 : 3.5), y: 0.72, radius: 3, gain: 1.2, brake: 2, grip: 3, step: 12 })
      })
      if (!track) return undefined
      const t0 = clearOf(at, crossingsOf(track), 2.4)
      if (t0 === undefined) return undefined
      return rideOf({
        from: t0,
        to: t0 + track.duration * 1000,
        t0,
        track,
        model: 'cyclist',
        sort: 'cyclist',
        id: 16e6 + n,
        tone: shirts[Math.floor(threshold(n, 79) * shirts.length)],
        rise: 1500,
        fall: 1500,
        size: 1,
        span: lane < 0 ? spanned(track) : undefined,
      })
    }
    const wheels = timetable<Ride>(rates.bayCycle.every, 0, longest + 40 * SECOND, wheeling)
    streams.push({ name: 'cyclists along Bayshore', each: (sim, out) => wheels.each(sim, (ride) => show(ride, sim, out)) })
  }
  streams.push({ name: 'people on foot', each: (sim, out) => people.each(sim, (ride) => show(ride, sim, out)) })
  streams.push({ name: 'people in the Village', each: (sim, out) => strollers.each(sim, (one) => stroll(one, sim, out)) })
  if (stands) streams.push({ name: 'cars parked in the Village', each: (sim, out) => stands.each(sim, (one) => stand(one, sim, out)) })
  streams.push({ name: 'cyclists', each: (sim, out) => cyclists.each(sim, (ride) => show(ride, sim, out)) })

  return {
    net,
    gate,
    streams,
    /** How many routes are kept, and roughly what they hold in memory, in bytes. */
    kept: () => {
      let bytes = 0
      for (const t of kept.values()) if (t) bytes += t.path.n * 32
      return { routes: kept.size, bytes }
    },
  }
}
export type StreetLife = ReturnType<typeof streetLife>
