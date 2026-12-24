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
// The Village has its own: people on its two pavements and cars standing in its marked spaces,
// both laid on the street model's measured ground (village.ts) and numbered by the Village's hours.
//
// Pure: it draws nothing and has no clock of its own.
import { wallOf } from '../clock'
import { activity, lampsOn, threshold } from '../day-rhythm'
import type { AtlasData } from '../geo'
import { along, place, pose, speedAt, type Path, type Track } from '../paths'
import { sunAt } from '../sky'
import { carLong } from './models'
import { drive, driven, gates, legs, network, reach, travelled, walked, widths, type Edge, type Tree } from './roads'
import { ends, MINUTE, SECOND, timetable, weighted, type Census, type Model, type Sort, type Stream, type Trip } from './schedule'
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

const P = pose()
function show(ride: Ride, sim: number, out: Census) {
  const seen = out.next()
  if (!seen) return
  const seconds = (sim - ride.t0) / 1000
  const d = along(ride.track, seconds)
  const small = ride.model === 'person' || ride.model === 'child'
  place(ride.track.path, d, P, small ? 1 : 3)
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
  seen.speed = seconds <= 0 || seconds >= ride.track.duration ? 0 : speedAt(ride.track, seconds)
  seen.small = small
  seen.lights = ride.sort === 'car' ? 1 : ride.sort === 'cart' ? 2 : 0
  seen.span = !!ride.span && d >= ride.span[0] && d <= ride.span[1]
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
    dog.y = P.y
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

/**
 * Everything that moves on the streets, as streams for the list a frame fills. `dry` answers
 * whether a place is on the land, where the caller has a quicker answer than the outline.
 */
export function streetLife(data: AtlasData, dry?: (x: number, z: number) => boolean) {
  const net = network(data, travelled, 90, dry)
  const gate = gates(net)
  const isDriven = (e: Edge) => (driven as string[]).includes(e.kind)
  const street = (e: Edge) => isDriven(e) && e.kind !== 'service'
  /** What a golf cart may use: every driven street but a bridge span (the city code keeps carts off the bridges). */
  const island = (e: Edge) => isDriven(e) && !e.bridge
  const afoot = (e: Edge) => (walked as string[]).includes(e.kind) && !e.bridge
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
  const spans = new Map<Track, [number, number] | undefined>()
  const paint = (seed: number): RGB => paints[Math.max(0, weighted(paints.map((p) => p[1]), threshold(seed, 11)))][0]
  const carModel = (seed: number): Model => (['saloon', 'tall', 'pickup'] as const)[Math.max(0, weighted([45, 40, 15], threshold(seed, 12)))]

  const streams: Stream[] = []
  // ------------------------------------------------------------------------------------------
  // Cars over the bridges.
  // ------------------------------------------------------------------------------------------
  if (gate.on.length && gate.off.length) {
    const inward = reach(net, gate.on[0], true, isDriven),
      outward = reach(net, gate.off[0], false, isDriven)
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
    const car = (n: number, at: number, leaving: boolean): Ride | undefined => {
      const seed = n * 2 + (leaving ? 1 : 0)
      if (threshold(seed, 10) >= rates.bridge.full * activity('car', at)) return undefined
      const end = where(seed, at, leaving)
      if (end < 0) return undefined
      const track = route((leaving ? 'off:' : 'on:') + end, () => {
        const run = legs(net, leaving ? outward : inward, end)
        if (!run?.length) return null
        const made = drive(run, leaving ? { from: 0, pull: { from: 1.3 }, step: 10 } : { to: 0, pull: { to: 1.3 }, step: 10 })
        spans.set(made, spanOf(run))
        return made
      })
      if (!track) return undefined
      const long = track.duration * 1000
      // A car that leaves is timed by when it reaches the far end of the span; one that arrives, by when it comes on to it.
      const t0 = leaving ? at - long : at
      return {
        from: leaving ? t0 - 2500 : t0,
        to: leaving ? at : at + long + 2500,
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
      }
    }
    const arriving = timetable<Ride>(rates.bridge.every, 0, longest + 3000, (n, at) => car(n, at, false))
    const leaving = timetable<Ride>(rates.bridge.every, longest + 3000, 0, (n, at) => car(n, at, true))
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
  const about = (n: number, at: number, cart: boolean): Ride | undefined => {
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
    const track = route(key, () => {
      const t = tree((cart ? 'cart' : 'car') + h + (back ? 'out' : 'in'), () => reach(net, hubAt[h], back, island, false, cart ? cartWeigh : undefined))
      const run = legs(net, t, home)
      if (!run?.length) return null
      return cart
        ? drive(run, { top: cartTop, keep: 0.78, from: 0, to: 0, pull: { from: 0.7, to: 0.7 }, step: 10, radius: 4 })
        : drive(run, { from: 0, to: 0, pull: { from: 1.3, to: 1.3 }, step: 10 })
    })
    if (!track) return undefined
    return {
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
    }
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
  const onFoot = (n: number, at: number): Ride | undefined => {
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
      return drive(run, { side, speed: () => speed, y: 0.66, radius: 1.5, gain: 3, brake: 3, grip: 5, step: 14 })
    })
    if (!track) return undefined
    return {
      from: at,
      to: at + track.duration * 1000,
      t0: at,
      track,
      model: threshold(n, 44) < 0.14 ? 'child' : 'person',
      sort,
      id: 2e6 + n,
      tone: shirts[Math.floor(threshold(n, 37) * shirts.length)],
      rise: 2500,
      fall: 2500,
      dog: sort === 'dog-walker' ? coats[Math.floor(threshold(n, 38) * coats.length)] : undefined,
      size: threshold(n, 44) < 0.14 ? 0.62 : 0.94 + 0.12 * threshold(n, 39),
    }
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
    return {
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
    }
  }
  const cyclists = timetable<Ride>(rates.cycle.every, 0, longest + 4000, cycling)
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
