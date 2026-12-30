// Life on the streets: cars over the bridges and about the island, golf carts on island roads
// only, and people on foot and on bicycles on the sidewalks, the trail, the paths and the bridges.
//
// AN ILLUSTRATION, NOT A COUNT. How many are about follows the day's rhythm (day-rhythm.ts, demand.ts),
// which is a described and assumed pattern. Each trip here is invented: it stands for the kind of
// trip made at that hour and is no record of any vehicle or person.
//
// Who goes where, and how they keep out of one another's way, was worked out when the site was built (planner.ts, and
// scripts/compile-traffic.ts, which writes src/content/traffic.generated.json): one round of nineteen minutes with the most there ever is
// of each kind of trip, that begins again where it ends. Here it goes round and round. At any hour each kind of trip is made
// as often as that hour has it, so of the plan's trips some are left out, others every time round; and who makes a trip,
// how they are dressed and what color the car is changes too. Nobody in the plan runs into anybody, and so nobody
// does in any part of it. The whole is a pure function of the time.
//
// Where the measured bridges are given (public/bridges.json) cars come from South Hyde Park Avenue and up the ramp from
// Bayshore, and leave to South Plant Avenue and down the ramp to Bayshore, and the boulevard has traffic of its own, which never sees
// the island (bayshore.ts). Without them only what stays on the island moves.
//
// The Village's marked spaces have a timetable of their own: cars stand in them by the Village's hours (village.ts).
//
// Pure: it draws nothing and has no clock of its own.
import { Color } from 'three'
import type { Bridges } from '@/content/bridges'
import plan from '@/content/traffic.generated.json'
import { toneOf } from '../cars'
import { activity, threshold } from '../day-rhythm'
import type { AtlasData } from '../geo'
import { going, ride as rideOn, type Track } from '../paths'
import { party, riders, showParty, showRider, type Party, type Riders } from './afoot'
import { bayshore, type Slots } from './bayshore'
import { demand, hourOf, named, odds, rates, rides, round, sorts, walks, type Named } from './demand'
import { carLong } from './models'
import { goneAt } from './plan'
import { bodies, graph, isPickup, stands, type Plan } from './planned'
import { ramp } from './rigs'
import { ends, MINUTE, SECOND, timetable, type Census, type Model, type Sort, type Stream, type Trip } from './schedule'
import { tracksOf, type Line } from './tracks'
import { parked, stalls } from './village'
import { keyOf, waysOf } from './ways'

export { cartTop, places, rates } from './demand'

type RGB = [number, number, number]
/** The golf carts': white, cream, green, navy and red. */
const cartPaints = ['#f2f0e6', '#e6dbbd', '#335c4a', '#2b3b5c', '#9e332b'].map((hex) => new Color(hex).toArray() as RGB)
/**
 * A share for each of a row of things, `row` its place in it and `time` the time round: the golden section on from the one before, which
 * spreads a row evenly over the whole range. Those that go or stand one after another then never look alike, as they would now and
 * then by chance: three gray pickups in a line look like a mistake.
 */
const spreadOut = (row: number, time: number, salt: number) => (((row * 0.61803399 + threshold(time, salt)) % 1) + 1) % 1
/** The paint of a car, a little lighter or darker than the next one of its color, as dust and age make it. */
const paint = (row: number, time: number): RGB => {
  const [r, g, b] = toneOf(Math.floor(spreadOut(row, time, 11) * 100))
  const k = 1 + 0.24 * (threshold(row * 31 + time, 14) - 0.6)
  return [r * k, g * k, b * k]
}

/** A trip of the plan: `when` in seconds from its setting out, and `gone` in seconds of its track. */
type Planned = {
  stream: Named
  kind: number
  seed: number
  line: number
  /** When in the round it comes into being, and for how long it is. */
  from: number
  long: number
  before: number
  after: number
  when: number[]
  gone: number[]
  body: { train?: { n: number; gap: number } }
}
/** Someone on a trip, one time round. */
type Go = {
  trip: Planned
  track: Track
  /** The second of the movers' clock at which it sets out. */
  zero: number
  model: Model
  sort: Sort
  id: number
  tone: RGB
  rise: number
  fall: number
  /** The stretch of its path it was last seen on: where the next look begins, and no more than that. */
  last: number
  party?: Party
  riders?: Riders
}
const P = going()
/** Puts whoever makes a trip on the list, where he is at a second of the movers' clock. */
function show(go: Go, second: number, out: Census) {
  const { trip, track } = go
  const { when } = trip
  const since = second - go.zero
  const stop = when[when.length - 1] + trip.after
  const at = (since: number) => {
    P.i = go.last
    rideOn(track, goneAt(trip, since), P, go.party ? 1 : 3)
    go.last = P.i
    // How fast it goes: as fast as its track says, and as much slower as it is behind it.
    return P.v * Math.max(0, (goneAt(trip, since + 0.05) - goneAt(trip, since - 0.05)) / 0.1)
  }
  const there = (since: number) => ends({ from: -trip.before * 1000, to: stop * 1000 }, since * 1000, go.rise * 1000, go.fall * 1000)
  if (go.riders) {
    const gap = trip.body.train?.gap ?? 0
    for (let i = 0; i < go.riders.riders.length; i++) {
      const own = since - i * gap
      if (own <= -trip.before || own >= stop) continue
      const speed = at(own)
      showRider(go.riders, i, P, speed, there(own), go.id, out)
    }
    return
  }
  const speed = at(since)
  if (go.party) return showParty(go.party, { path: track.path, d: P.d, speed, fade: there(since), id: go.id }, out)
  const seen = out.next()
  if (!seen) return
  seen.model = go.model
  seen.sort = go.sort
  seen.id = go.id
  seen.x = P.x
  seen.y = P.y
  seen.z = P.z
  seen.turn = P.turn
  ;[seen.r, seen.g, seen.b] = go.tone
  seen.fade = there(since)
  seen.floor = P.y - 0.03
  // What has wheels leans with the road, and its shadow lies on it as the road does.
  seen.pitch = Math.atan(P.slope)
  seen.slope = P.slope
  seen.speed = speed
  seen.lights = go.sort === 'cart' ? 2 : 1
}

/** A car standing in a marked space of the Village. */
type Stand = Trip & { x: number; y: number; z: number; turn: number; model: keyof typeof carLong; id: number; tone: RGB }
const table = plan as unknown as Plan
const decoded = (row: number[]): Planned => {
  const [s, kind, seed, line, t0, u0, ...rest] = row
  const stream = named[s]
  const when = [0],
    gone = [u0 / 100]
  for (let i = 0; i < rest.length; i += 2) {
    when.push(when[when.length - 1] + rest[i] / 100)
    gone.push(gone[gone.length - 1] + rest[i + 1] / 100)
  }
  const before = stream === 'cars leaving' ? stands.over : stream === 'cars about the island' || stream === 'golf carts' ? stands.about : 0,
    after = stream === 'cars arriving' ? stands.over : stream === 'cars about the island' || stream === 'golf carts' ? stands.about : 0
  const body = stream === 'cyclists' ? riders(seed, kind >= rides.length).body : stream === 'cyclists along Bayshore' ? riders(seed + 7e5, kind < 2 ? undefined : false).body : ({} as Planned['body'])
  const train = body.train ? body.train.n * body.train.gap : 0
  return { stream, kind, seed, line, from: ((t0 / 100 - before) % round + round) % round, long: before + when[when.length - 1] + after + train, before, after, when, gone, body }
}

/**
 * Everything that moves on the streets, as streams for the list a frame fills. `dry` answers
 * whether a place is on the land, where the caller has a quicker answer than the outline. With
 * `bridges` cars come and go over them from Bayshore; without, only what stays on the island moves. The scene makes the
 * graph of the streets (`net`) in a turn of its own before this, and hands it over.
 */
export function streetLife(data: AtlasData, dry?: (x: number, z: number) => boolean, bridges?: Bridges, net = graph(data, dry, bridges)) {
  const ways = waysOf(net.edges, table.ways)
  const tracks = tracksOf(net, ways)
  const bay = bayshore(net, tracks)
  const slots = table.slots as Slots
  const places = new Map(net.edges.map((e) => [keyOf(e), e]))
  const edges = table.edges.map((key) => places.get(key))
  const trips = table.trips.map(decoded)

  // Tracks are laid when somebody is first seen on them, and kept: the oldest is dropped first.
  const most = 900
  const kept = new Map<number, Track | null>()
  const trackOf = (n: number): Track | null => {
    let track = kept.get(n)
    if (track === undefined) {
      track = tracks.make(table.lines[n] as Line, edges) ?? null
      kept.set(n, track)
      if (kept.size > most) kept.delete(kept.keys().next().value!)
    }
    return track
  }

  // How often each kind of trip is made at a time, as a share of how often the plan has it.
  const inPlan = new Map(named.map((name) => [name, demand[name].kinds.map(() => 0)]))
  for (const t of trips) inPlan.get(t.stream)![t.kind]++
  const levels = new Map<string, number[]>()
  /** What share of a kind of trip is made: asked once for every five minutes. */
  const share = (trip: Planned, at: number) => {
    const five = Math.round(at / (5 * MINUTE))
    const key = trip.stream + five
    let level = levels.get(key)
    if (!level) {
      if (levels.size > 400) levels.clear()
      levels.set(key, (level = odds(trip.stream, inPlan.get(trip.stream)!, five * 5 * MINUTE)))
    }
    return level[trip.kind]
  }

  /** Which trips can be about in each ten seconds of the round. */
  const slice = 10.5
  const slices: number[][] = Array.from({ length: Math.round(round / slice) }, () => [])
  trips.forEach((t, i) => {
    for (let k = Math.floor(t.from / slice); k * slice < t.from + t.long; k++) slices[k % slices.length].push(i)
  })

  /** Who is about, by the trip he makes: found anew each time round. */
  const live = new Map<number, { time: number; go?: Go }>()
  const made = (i: number, time: number): Go | undefined => {
    const trip = trips[i]
    const start = time * round + trip.from
    const zero = start + trip.before
    // The same trip is made or not, and by somebody else, every time round.
    const turn = (time % 8191) * 6151 + i
    const at = zero * 1000
    if (threshold(turn, 700) >= share(trip, at)) return undefined
    const track = trackOf(trip.line)
    if (!track) return undefined
    const id = 1e6 + i * 64 + (time & 63)
    const base = { trip, track, zero, id, last: 0, tone: [1, 1, 1] as RGB, rise: 1.5, fall: 1.5 }
    const { stream, kind, seed } = trip
    switch (stream) {
      case 'cars arriving':
      case 'cars leaving':
      case 'cars about the island':
        return { ...base, model: isPickup(seed) ? 'pickup' : threshold(turn, 12) < 0.53 ? 'saloon' : 'tall', sort: 'car', tone: paint(i, time), rise: stream === 'cars arriving' ? 2 : 1.5, fall: stream === 'cars leaving' ? 2 : 1.5 }
      case 'golf carts':
        return { ...base, model: 'cart', sort: 'cart', tone: cartPaints[Math.floor(spreadOut(i, time, 24) * cartPaints.length)] }
      case 'cyclists':
        return { ...base, model: 'cyclist', sort: 'cyclist', riders: riders(seed, kind >= rides.length, time) }
      case 'cyclists along Bayshore':
        return { ...base, model: 'cyclist', sort: 'cyclist', riders: riders(seed + 7e5, kind < 2 ? undefined : false, time) }
      default: {
        const evening = hourOf(at) > 17.5
        const place = stream === 'people on foot' ? walks[kind % walks.length] : 'round'
        const sort = stream === 'people on foot' ? sorts[Math.floor(kind / walks.length)] : sorts[kind]
        const own = stream === 'people on foot' ? seed : stream === 'people in the Village' ? seed + 5e5 : seed + 9e5
        const crowd = party(own, sort, { evening, beach: place === 'beach', hospital: place === 'hospital' }, time)
        return { ...base, model: 'person', sort, rise: 2.5, fall: 2.5, party: crowd }
      }
    }
  }
  /** Calls `visit` for every trip that can be about at a second, with how many times round it is. */
  const about = (second: number, visit: (i: number, time: number) => void) => {
    const time = Math.floor(second / round),
      now = second - time * round
    for (const i of slices[Math.min(slices.length - 1, Math.floor(now / slice))]) {
      const t = trips[i]
      if (now >= t.from) {
        if (now <= t.from + t.long) visit(i, time)
      } else if (now + round <= t.from + t.long) visit(i, time - 1)
    }
  }
  const find = (i: number, time: number) => {
    let one = live.get(i)
    if (!one || one.time !== time) live.set(i, (one = { time, go: made(i, time) }))
    return one.go
  }
  const lists = new Map<string, Go[]>(named.map((name) => [name, []]))
  let asked = NaN,
    next = 0
  /** Everyone whose trip is about at a time, by the stream that shows him. */
  const now = (sim: number) => {
    if (sim === asked) return lists
    const passed = sim - asked
    asked = sim
    for (const list of lists.values()) list.length = 0
    about(sim / 1000, (i, time) => {
      const go = find(i, time)
      if (go) lists.get(go.trip.stream)!.push(go)
    })
    // One track that will be wanted within the next half minute is laid ahead of time in each frame of a map that is running.
    if (passed > 0 && passed < 2000) {
      next = (next + 1) % 60
      let one = true
      about(sim / 1000 + 5 + next / 2, (i, time) => {
        if (!one || live.get(i)?.time === time) return
        one = kept.has(trips[i].line)
        // Whether it is made is asked for the time it sets out at, so this is what will be found then.
        find(i, time)
      })
    }
    return lists
  }

  const streams: Stream[] = []
  // ------------------------------------------------------------------------------------------
  // Cars along Bayshore that pass the island by.
  // ------------------------------------------------------------------------------------------
  if (bay) {
    const { long, car } = bay.passing(slots)
    const passing = (back: boolean) =>
      timetable<Trip & { go: Go }>(rates.bay.every, back ? 0 : long, long, (n, time) => {
        const { at, seed, from, track } = car(n, time, back)
        if (threshold(seed, 50) >= rates.bay.full * activity('car', at)) return undefined
        const model = isPickup(seed + 3e5) ? 'pickup' : threshold(seed + 3e5, 13) < 0.53 ? 'saloon' : 'tall'
        const trip: Planned = { stream: 'cars arriving', kind: 0, seed, line: -1, from: 0, long: track.duration, before: 0, after: 0, when: [0, track.duration], gone: [0, track.duration], body: {} }
        return { from, to: from + track.duration * 1000, go: { trip, track, zero: from / 1000, model, sort: 'car', id: (back ? 13e6 : 14e6) + n, tone: paint(n, back ? 1 : 0), rise: 2, fall: 2, last: 0 } }
      })
    const both = [passing(false), passing(true)]
    streams.push({ name: 'cars along Bayshore', each: (sim, out) => both.forEach((list) => list.each(sim, ({ go }) => show(go, sim / 1000, out))) })
  }
  for (const name of named) streams.push({ name, each: (sim, out) => now(sim).get(name)!.forEach((go) => show(go, sim / 1000, out)) })
  // The trucks with boats, that go by a time of their own: they are on the plan's ground wherever they are on the streets.
  const [down, up] = [0, 1].map((n) => tracks.partsOf(table.lines[n] as Line, edges))
  const boats = tracks.bridges && down && up ? ramp(...tracks.bridges.truck(down, up)) : undefined
  if (boats) streams.push(boats.stream)

  // Each marked space has its turn once in `rates.park.turn`: a car stands in it for a while, or it stays empty.
  // A stay is shorter than a turn, so no space ever holds two cars; the spaces take their turns in a shuffled order,
  // so neighbors do not fill one after another.
  const marked = stalls()
  const spaces = table.spaces.map((i) => marked[i])
  const turns = spaces.map((_, i) => i).sort((a, b) => threshold(a, 80) - threshold(b, 80))
  const standing = (n: number, at: number): Stand | undefined => {
    const stay = rates.park.least + threshold(n, 81) * (rates.park.most - rates.park.least)
    const from = at + threshold(n, 82) * MINUTE
    if (threshold(n, 83) >= rates.park.full * activity('village', from + stay / 2)) return undefined
    const which = turns[((n % spaces.length) + spaces.length) % spaces.length],
      stall = spaces[which]
    const model = isPickup(n + 7e5) ? 'pickup' : threshold(n + 7e5, 13) < 0.53 ? 'saloon' : 'tall'
    const [x, z] = parked(stall, carLong[model])
    return { from, to: from + stay, x, y: stall.y, z, turn: stall.turn, model, id: 5e6 + n, tone: paint(which, Math.floor(n / spaces.length)) }
  }
  const standings = spaces.length ? timetable<Stand>(rates.park.turn / spaces.length, 0, rates.park.most + MINUTE, standing) : undefined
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
  if (standings) streams.push({ name: 'cars parked in the Village', each: (sim, out) => standings.each(sim, (one) => stand(one, sim, out)) })

  return {
    net,
    streams,
    boats,
    /**
     * Lays the tracks of everyone about at a time, a few at a time: until `until` says to stop, and returns whether all of them are
     * there. A picture asked for sooner is only slower, and is the same.
     */
    ready(sim: number, until: () => boolean = () => false): boolean {
      let all = true
      about(sim / 1000, (i, time) => {
        if (!all || live.get(i)?.time === time) return
        find(i, time)
        all = !until()
      })
      return all
    },
    /** Who is on a trip at a time, with the line he goes by: for tests. */
    trips: (sim: number) => [...now(sim).values()].flat(),
    /** How many tracks are kept, and roughly what they hold in memory, in bytes. */
    kept: () => {
      let bytes = 0
      for (const track of kept.values()) if (track) bytes += track.path.n * 32
      return { routes: kept.size, bytes }
    },
  }
}
export type StreetLife = ReturnType<typeof streetLife>
