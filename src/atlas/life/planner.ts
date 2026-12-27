// The plan of the streets: everyone who drives, rides and walks about today's island through one round of nineteen minutes, laid down
// one after another so that nobody runs into anybody. Worked out when the site is built (scripts/compile-traffic.ts), and
// not in the browser, where it would take many seconds.
//
// The plan holds the most there ever is of each kind of trip (demand.ts). The map shows of it what the hour has
// (traffic.ts): and as nobody meets anybody in the whole of it, nobody does in any part of it. It ends as it begins, so
// it can go round for ever.
//
// AN ILLUSTRATION, NOT A COUNT. Each trip here is invented: it stands for the kind of trip made at some hour and is no
// record of any vehicle or person. A trip begins and ends in a drive or a lot that stood empty when the aerial was taken,
// taken from a fixed sample of them, and never at a particular house.
//
// First on the ground are the trucks of the ramp, which go by a time of their own (rigs.ts); then who goes by the walk along the
// bay, for theirs is the longest way; then the cars over the bridges, the cars and carts that stay, the bicycles, and the people. No
// golf cart goes over a bridge. People and bicycles have the north bridge's two walks; the south bridge has none.
//
// Pure: the same graph gives the same plan.
import { threshold } from '../day-rhythm'
import type { AtlasData } from '../geo'
import { place, pose, type Track } from '../paths'
import type { Bridges } from '@/content/bridges'
import { party, riders, type Party } from './afoot'
import { bayshore, type Slots } from './bayshore'
import { cartTop, ends, planned, hubs, named, places, rates, rides, round, sorts, walks, type End, type Named } from './demand'
import { fit, meets, met, Ground, laid as layDown, plainly, type Body, type Move } from './plan'
import { bodies, graph, isPickup, stands, type Plan } from './planned'
import { ramp } from './rigs'
import { driven, driveWeigh, reach, walked, type Edge, type Tree } from './roads'
import { footPace, type Part, type Stop } from './routes'
import { tracksOf, easy, fast, type Line } from './tracks'
import { keyOf, waysOf, type Ways } from './ways'

/** What a way must keep clear of: how much room there is between a mover that stands at a place, facing (c, s), and the nearest thing on the ground that does not move. */
export type Room = (x: number, z: number, c: number, s: number, front: number, back: number, half: number) => number
export function planStreets(data: AtlasData, bridges: Bridges, compiled: Ways, built = '', room: Room = () => 1) {
  const net = graph(data, undefined, bridges)
  const ways = waysOf(net.edges, compiled)
  const tracks = tracksOf(net, ways)
  const { drives, approach, cost, parts, curbsOf, near, stopOf } = tracks
  const over = tracks.bridges,
    bay = bayshore(net, tracks)
  if (!over || !bay) throw new Error('The measured bridges are not there')
  const ground = new Ground(round)
  const isDriven = (e: Edge) => (driven as string[]).includes(e.kind)
  const street = (e: Edge) => isDriven(e) && e.kind !== 'service'
  /** What a golf cart may use: every driven street but a bridge span (the city code keeps carts off the bridges). */
  const island = (e: Edge) => isDriven(e) && !e.bridge
  const afoot = (e: Edge) => (walked as string[]).includes(e.kind) && !e.bridge && !approach(e)
  const ridden = (e: Edge) => (street(e) || e.kind === 'cycleway') && !e.bridge
  const edgesAt = (j: number) => net.at[j].map((i) => net.edges[i])
  const nearest = (at: readonly [number, number], ok: (j: number) => boolean) => {
    let best = -1,
      least = Infinity
    for (let j = 0; j < net.x.length; j++) {
      const d = Math.hypot(net.x[j] - at[0], net.z[j] - at[1])
      if (d < least && ok(j)) [least, best] = [d, j]
    }
    return best
  }
  // A fixed sample of a list, spread over it: trips end at one of these, so many share a way and it is written down once.
  const sample = <V>(list: V[], most: number): V[] => (list.length <= most ? list : Array.from({ length: most }, (_, i) => list[Math.floor(((i + 0.5) * list.length) / most)]))
  /** One of a list by the number of a trip. */
  const oneOf = <V>(list: V[], share: number): V | undefined => list[Math.min(list.length - 1, Math.floor(share * list.length))]
  const stops = drives.map(stopOf)
  const number = new Map(stops.map((s, i) => [s.key, drives[i].row]))
  const around = (at: readonly [number, number], r: number, most: number, ok: (s: Stop) => boolean = () => true) => sample(stops.filter((s) => Math.hypot(s.x - at[0], s.z - at[1]) < r && ok(s)), most)
  const ends4: Record<End, Stop[]> = {
    home: sample(stops.filter((s) => s.berth && s.edge.kind !== 'service'), 200),
    village: around(places.village, 230, 40),
    hospital: around(places.hospital, 260, 40),
    south: sample([...around(places.yacht, 190, 40), ...around(places.beach, 230, 40)], 30),
    marina: around(places.marina, 140, 12),
  }
  const trees = new Map<string, Tree>()
  const tree = (key: string, make: () => Tree) => {
    let t = trees.get(key)
    if (!t) trees.set(key, (t = make()))
    return t
  }

  // ------------------------------------------------------------------------------------------
  // The ways, each written down once, and its track laid from what is written.
  // ------------------------------------------------------------------------------------------
  const lines: Line[] = []
  type Way = { line: number; track: Track; curbs: number[] }
  const known = new Map<string, Way | null>()
  const shapes = { car: [2.35, 0.9], cart: [1.2, 0.6], ride: [0.8, 0.22], walk: [0.2, 0.2] }
  /** Whether somebody who takes a way, or so much of it, would run into a parked car, a tree, a post, a wall or someone at a table. Such a way is left out, and the trip goes to another door. */
  const strikes = (k: Line['k'], track: Track, crowd?: Body, from = 0, to = Infinity) => {
    const [half, wide] = crowd ? [Math.max(crowd.front, crowd.back), crowd.half] : k === 'cart' ? shapes.cart : k === 'ride' || k === 'race' || k === 'bay-ride' || k === 'lane' ? shapes.ride : k === 'walk' || k === 'bay-walk' || k === 'village' ? shapes.walk : shapes.car
    const { n, x, z, s } = track.path
    let d = from
    for (let i = 1; i < n && d < to; i++) {
      const l = s[i] - s[i - 1]
      if (l < 1e-6 || s[i] <= d) continue
      const c = (x[i] - x[i - 1]) / l,
        e = (z[i] - z[i - 1]) / l
      // On foot one squeezes by: a shoulder may come a few centimeters nearer.
      for (; d < Math.min(s[i], to); d += 0.6) if (room(x[i - 1] + c * (d - s[i - 1]), z[i - 1] + e * (d - s[i - 1]), c, e, half, half, wide) < (k === 'walk' || k === 'village' ? -0.04 : 0)) return true
    }
    return false
  }
  /** Whether a car or a cart that takes a way would have to turn on the spot somewhere: by more than 60 degrees within two meters. It does where its berth is so near a corner that no bend fits between the two. */
  const spins = (track: Track) => {
    const turns: number[] = []
    const here = pose()
    for (let d = 0; d <= track.path.length; d += 0.25) {
      const { turn } = place(track.path, d, here, 3)
      turns.push(turn)
      const by = Math.abs(turn - (turns[turns.length - 9] ?? turn)) % (Math.PI * 2)
      if (Math.min(by, Math.PI * 2 - by) > Math.PI / 3) return true
    }
    return false
  }
  let struck = 0,
    spun = 0
  /** Whether a party with a dog or a stroller, which takes more of the walk than one who goes alone, has room along a way. */
  const roomy = new Map<string, boolean>()
  const roomFor = (crowd: Party, way: Way) => {
    if (!crowd.dogs.length && !crowd.stroller) return true
    const { front, back, half } = crowd.body
    const key = [way.line, front, back, half].join()
    let ok = roomy.get(key)
    if (ok === undefined) roomy.set(key, (ok = !strikes('walk', way.track, crowd.body)))
    return ok
  }
  /** Whether a stretch can be taken from end to end, each way it may be, without running into anything. The way of most trips is looked for over these alone, so that they go round by another street. */
  const passable = (k: Line['k']) => {
    const seen = new Map<Edge, boolean>()
    return (e: Edge) => {
      let free = seen.get(e)
      if (free === undefined) {
        free = [1, 0].every((forward) => {
          if (!forward && e.oneway) return true
          const track = tracks.make({ k, p: [index.get(e)! * 2 + forward] }, net.edges)
          return !track || !strikes(k, track)
        })
        seen.set(e, free)
      }
      return free
    }
  }
  const index = new Map(net.edges.map((e, i) => [e, i]))
  const cm = (v: number) => Math.round(v * 100) / 100
  const writes = (k: Line['k'], run: Part[] | undefined | null, from?: Stop, to?: Stop, more: Partial<Line> = {}): Line | null => {
    if (!run?.length) return null
    const line: Line = { k, p: run.map((p) => index.get(p.edge)! * 2 + (p.forward ? 1 : 0)), ...more }
    if (run[0].from > 0) line.f = cm(run[0].from)
    const last = run[run.length - 1]
    if (last.to < last.edge.length - 1e-6) line.t = cm(last.to)
    if (from?.berth) line.s = number.get(from.key)!
    if (to?.berth) line.e = number.get(to.key)!
    return line
  }
  const route = (key: string, make: () => Line | null): Way | null => {
    let way = known.get(key)
    if (way === undefined) {
      const line = make()
      const track = line && tracks.make(line, net.edges)
      way = line && track ? { line: lines.length, track, curbs: line.k === 'walk' ? curbsOf(track, tracks.partsOf(line, net.edges)!) : [] } : null
      // The few walks of the Village and the two bicycle lanes are what they are: the tests look at those.
      if (way && !['village', 'lane'].includes(line!.k) && strikes(line!.k, way.track)) {
        way = null
        struck++
      }
      if (way && ['in', 'out', 'car', 'cart'].includes(line!.k) && spins(way.track)) {
        way = null
        spun++
      }
      if (way) lines.push(line!)
      known.set(key, way)
    }
    return way
  }

  // ------------------------------------------------------------------------------------------
  // Fitting trips in.
  // ------------------------------------------------------------------------------------------
  const trips: number[][] = []
  const moves: Move<undefined>[] = []
  type Go = Move<undefined>
  type Try = { way: Way; body: Body; when: number[]; gone: number[]; held?: number; late?: boolean; before?: number; after?: number; most: number; curbs?: number[] }
  const asked = Object.fromEntries(named.map((n) => [n, 0])) as Record<Named, number>
  const made = Object.fromEntries(named.map((n) => [n, 0])) as Record<Named, number>
  /** What kept a trip from being made, and where: for whoever works on the plan. */
  const blocked: Record<string, { n: number; at: Record<string, number> }> = {}
  const settle = (stream: Named, kind: number, seed: number, tries: number, attempt: (again: number) => Try | undefined) => {
    asked[stream]++
    for (let again = 0; again < tries; again++) {
      const one = attempt(again)
      if (!one) continue
      const { way, most, curbs } = one
      const go: Go = { who: undefined, track: way.track, body: one.body, when: one.when, gone: one.gone, held: one.held ?? 0, late: one.late ?? false, before: one.before ?? 0, after: one.after ?? 0 }
      if (!fit(go, ground, most, curbs)) {
        const by = `${stream} < ${met.by < 0 ? 'a truck' : named[trips[met.by][0]]}`
        const one = (blocked[by] ??= { n: 0, at: {} })
        one.n++
        const place = `${Math.round(met.x / 40) * 40},${Math.round(met.z / 40) * 40}`
        one.at[place] = (one.at[place] ?? 0) + 1
        continue
      }
      const { when, gone } = plainly(go.when, go.gone)
      // The next time round it would meet itself.
      if (when[when.length - 1] - when[0] > round - 40) continue
      // What is written down, in hundredths, is what is laid on the ground.
      const c = (v: number) => Math.round(v * 100)
      const t0 = c(when[0])
      const row = [named.indexOf(stream), kind, seed, way.line, ((t0 % (round * 100)) + round * 100) % (round * 100), c(gone[0])]
      for (let i = 1; i < when.length; i++) row.push(c(when[i]) - c(when[i - 1]), c(gone[i]) - c(gone[i - 1]))
      trips.push(row)
      go.when = when.map((v) => c(v) / 100)
      go.gone = gone.map((v) => c(v) / 100)
      layDown(go, ground, trips.length - 1)
      moves.push(go)
      made[stream]++
      return true
    }
    return false
  }
  /** The trips of a stream: each kind as often as it ever is, in no order, and spread evenly over the round. */
  const spread = (name: Named, salt: number) => {
    const list = planned(name).flatMap((most, kind) => Array.from({ length: most }, () => kind))
    const order = list.map((kind, i) => ({ kind, by: threshold(i, salt) })).sort((a, b) => a.by - b.by)
    return order.map(({ kind }, i) => ({ kind, seed: i, at: ((i + threshold(i, salt + 1)) / order.length) * round }))
  }
  const span = (track: Track, t0: number, rate = 1): Pick<Try, 'when' | 'gone'> => ({ when: [t0, t0 + track.duration / rate], gone: [0, track.duration] })

  // ------------------------------------------------------------------------------------------
  // The trucks with boats: from the streets behind Bayshore to the shore road, and back by the north bridge.
  // ------------------------------------------------------------------------------------------
  const seconds = driveWeigh
  const { roads, inTo, outOf } = over
  const byRoad = reach(net, inTo.end, true, isDriven),
    byClinic = reach(net, roads.clinic.b, true, isDriven),
    outward = reach(net, outOf.end, false, isDriven)
  const shore = nearest([1007.7, 1102.2], (j) => edgesAt(j).some(isDriven) && Number.isFinite(byRoad.cost[j]) && Number.isFinite(outward.cost[j]))
  const down = writes('car', parts(byRoad, tracks.junction(shore), seconds)),
    up = writes('car', parts(outward, tracks.junction(shore), seconds))
  if (!down || !up || Math.hypot(net.x[shore] - 1007.7, net.z[shore] - 1102.2) > 12) throw new Error('No way to the boat ramp')
  // The first two lines of the plan are the trucks' ways.
  lines.push(down, up)
  const boats = ramp(...over.truck(tracks.partsOf(down, net.edges)!, tracks.partsOf(up, net.edges)!))
  boats.lay(ground)

  // ------------------------------------------------------------------------------------------
  // Trips that stay on the island: the golf carts, and a few cars. A cart is slow, so the carts are there first, and the cars go behind them.
  // ------------------------------------------------------------------------------------------
  // A cart keeps off the boulevard where it can: a meter of it counts for more.
  const cartWeigh = (e: Edge) => (e.length / Math.min(cartTop, e.kind === 'service' ? 4.2 : cartTop)) * (e.kind === 'tertiary' ? 1.5 : 1)
  /** The drives nearest to a place people go to: a few of them, so that not all go to one. */
  const hubStops = hubs.map((h) => around(places[h], h === 'marina' ? 140 : 210, 8))
  /** The way from one stop to another over what is allowed: looked for from the stop it leaves, at both ends of its stretch. */
  const between = (from: Stop, to: Stop, name: string, ok: (e: Edge) => boolean, weigh: (e: Edge) => number): Part[] | undefined => {
    if (!from.berth || !to.berth || from.key === to.key || from.berth.edge === to.berth.edge) return undefined
    let best: Part[] | undefined,
      least = Infinity
    for (const j of [to.edge.a, to.edge.b]) {
      const t = tree(`${name}>${j}`, () => reach(net, j, false, ok, false, weigh))
      const run = parts(t, from, weigh)
      // Not in by one end of the stretch, over the whole of it, and back again.
      if (!run || (run.length && run[run.length - 1].edge === to.edge)) continue
      const forward = j === to.edge.a
      run.push({ edge: to.edge, forward, from: 0, to: forward ? to.berth.along : to.edge.length - to.berth.along })
      const far = run.reduce((sum, p) => sum + (weigh(p.edge) * (p.to - p.from)) / p.edge.length, 0)
      if (far < least) [least, best] = [far, run]
    }
    return best
  }
  const about = (cart: boolean) => {
    const name = cart ? 'golf carts' : 'cars about the island'
    for (const { kind, seed, at } of spread(name, cart ? 380 : 382)) {
      const id = seed * 2 + (cart ? 0 : 1) + 7e4
      settle(name, kind, seed, 16, (again) => {
        const hub = oneOf(hubStops[kind], threshold(id, 25 + again * 90)),
          home = oneOf(ends4.home, threshold(id, 22 + again * 90))
        if (!hub || !home) return undefined
        const [from, to] = threshold(id, 23) < 0.5 ? [hub, home] : [home, hub]
        const way = route(`${cart ? 'cart' : 'car'}:${from.key}>${to.key}`, () => writes(cart ? 'cart' : 'car', between(from, to, cart ? 'cart' : 'local', island, cart ? cartWeigh : seconds), from, to))
        return way ? { way, body: cart ? bodies.cart : isPickup(seed) ? bodies.pickup : bodies.car, ...span(way.track, at + 4 + again * 3), before: stands.about, after: stands.about, most: 45 } : undefined
      })
    }
  }
  about(true)

  // ------------------------------------------------------------------------------------------
  // Cars over the bridges. Each takes a place of one of the two timetables: a time to pass the junction with a ramp.
  // ------------------------------------------------------------------------------------------
  const extra = roads.clinic.length / 9.5 - roads.landing.length / 11 - inTo.edges.reduce((sum, e) => sum + e.length, 0) / 11
  const sooner = (s: Stop) => cost(byClinic, s, seconds) + extra < cost(byRoad, s, seconds)
  // Whoever comes for the hospital comes by its ramp: to one of its own drives, and not to the streets this side of them.
  const clinics = around(places.hospital, 260, 40, sooner)
  if (clinics.length) ends4.hospital = clinics
  const passes = new WeakMap<Track, number>()
  const count = Math.round((round * 1000) / rates.bridge.every)
  /** Whether a place is one whose car uses the ramp to Bayshore. */
  const byRamp = (n: number, leaving: boolean) => threshold(n, leaving ? 16 : 15) < rates.bay.ramp
  const marks = [0, 1].map(() => new Array<string>(count).fill('0'))
  const cars = ([false, true] as const).flatMap((leaving) => {
    const list = planned(leaving ? 'cars leaving' : 'cars arriving').flatMap((most, kind) => Array.from({ length: most }, () => kind))
    if (list.length > count * 0.94) throw new Error(`${list.length} cars and ${count} places`)
    return list.map((kind, i) => ({ kind, i, leaving, by: threshold(i, leaving ? 311 : 310) }))
  })
  // Those that come and those that go take turns, in no order otherwise.
  cars.sort((a, b) => a.by - b.by)
  for (const { kind, i, leaving } of cars) {
    const mark = marks[leaving ? 1 : 0]
    const free = mark.flatMap((m, n) => (m === '0' ? [n] : []))
    const seed = i * 2 + (leaving ? 1 : 0)
    let at = -1
    // Where it cannot be on time without running into someone it takes another place, or goes to another drive.
    const done = settle(leaving ? 'cars leaving' : 'cars arriving', kind, seed, 40, (again) => {
      const n = (at = free[Math.floor(threshold(seed, 700 + (again >> 1)) * free.length)]),
        ramp = byRamp(n, leaving)
      const end = oneOf(ends4[ends[kind]], threshold(seed, 14 + again * 90))
      if (!end) return undefined
      // Which of the two lanes a car keeps to goes with where it is bound, so that a way is one way. Of those that come, more try the left one: fewer of them find it free.
      const side = threshold(Math.round(end.x * 7 + end.z * 13), leaving ? 17 : 18) < (leaving ? 0.5 : 0.8) ? 0 : 1
      const way = route(`${leaving ? 'off' : 'on'}:${ramp}:${end.key}`, () =>
        leaving ? writes('out', parts(outward, end, seconds), end, undefined, { o: ramp ? 'off' : 'plant' + side }) : writes('in', parts(sooner(end) ? byClinic : byRoad, end, seconds), undefined, end, { o: (ramp ? 'bay' : 'hyde') + (sooner(end) ? ' clinic' : side) }),
      )
      if (!way) return undefined
      let pass = passes.get(way.track)
      if (pass === undefined) passes.set(way.track, (pass = near(way.track, leaving ? roads.north.a : roads.south.a)))
      const t0 = (n * rates.bridge.every + (leaving ? bay.shift : 0)) / 1000 - pass
      return { way, body: isPickup(seed) ? bodies.pickup : bodies.car, ...span(way.track, t0), held: leaving ? pass - 1 : pass + 1, late: leaving, before: leaving ? stands.over : 0, after: leaving ? 0 : stands.over, most: 45 }
    })
    if (done) mark[at] = byRamp(at, leaving) ? '2' : '1'
  }
  const slots = marks.map((m) => m.join('')) as Slots

  // ------------------------------------------------------------------------------------------
  // The walk along the bay, and over the north bridge to it. These go one way, from one far end to the other or between
  // the island and a far end, and none turns back: the walk along Bayshore is much longer than the piece of it here, and to go
  // from end to end of that takes longer than any trip on the island.
  // ------------------------------------------------------------------------------------------
  // A meter of path counts for less than a meter of sidewalk, so a walk finds the trail, and one of a lane for more.
  const footWeigh = (e: Edge) => e.length * (e.kind === 'footway' || e.kind === 'cycleway' || e.kind === 'path' ? 0.7 : e.kind === 'tertiary' ? 1.15 : e.kind === 'service' ? 1.6 : 1)
  const wheelWeigh = (e: Edge) => e.length * (e.kind === 'cycleway' ? 0.6 : e.kind === 'tertiary' ? 1.3 : e.kind === 'service' ? 1.8 : 1)
  const plain = (e: Edge) => e.length
  const level = bay.level()
  const footEnds = ['walk-south-west', 'walk-downtown'].map((name) => net.named.get(name)!),
    middle = net.named.get('under-flyover')!
  const along = (e: Edge) => (walked as string[]).includes(e.kind) && (!e.bridge || e.across === 'walk') && !approach(e)
  const both = (ok: (e: Edge) => boolean, foot: boolean, weigh: (e: Edge) => number) => footEnds.map((j) => [false, true].map((outward) => reach(net, j, outward, ok, foot, weigh)))
  const byFoot = both(along, true, footWeigh),
    /** The same by the bridge's eastern walk alone, which is reached without crossing the road that goes over it. */
    byEast = both((e) => along(e) && !level.has(e), true, footWeigh)
  /** The drives of the island a walk or a ride over the bridge begins or ends at: so many meters from its far end by the walks, and on a street people live on. */
  const inland = reach(net, middle, true, along, true, plain)
  const lived = stops.filter((s) => s.berth && s.edge.kind !== 'service')
  const reached = (least: number, most: number) =>
    sample(lived.filter((s) => {
      const far = cost(inland, s, plain)
      return far > least && far < most && byFoot.every((t) => Number.isFinite(cost(t[0], s, footWeigh)))
    }), 24)
  const close = reached(250, 700),
    farther = reached(250, 1500)
  /** The way between a drive of the island and a far end, or between the two: `out` is away from the island. */
  const across = (trees: Tree[][], to: number, out: boolean, door: Stop | undefined): Part[] | undefined => {
    if (!door?.berth) return parts(trees[to][out ? 0 : 1], tracks.junction(footEnds[1 - to]), plain)
    const { edge, berth } = door
    const right = berth.side > 0
    if (out) {
      const rest = parts(trees[to][0], tracks.junction(right ? edge.b : edge.a), plain)
      return rest && [{ edge, forward: right, from: right ? berth.along : edge.length - berth.along, to: edge.length }, ...rest]
    }
    const rest = parts(trees[to][1], tracks.junction(right ? edge.a : edge.b), plain)
    return rest && [...rest, { edge, forward: right, from: 0, to: right ? berth.along : edge.length - berth.along }]
  }
  const walking = (crowd: Party, way: Way, t0: number, gone = [0, way.track.duration]): Try => ({ way, body: crowd.body, when: [t0, t0 + (gone[1] - gone[0]) / (crowd.pace / footPace)], gone, most: 20, curbs: way.curbs })
  // Those who go over the bridge first: their way crosses the most of the others'.
  const abroad = spread('people on the bay walk', 340)
  // And whoever walks before whoever runs, for a runner finds a way by them more easily than they do by him.
  const order = (a: { seed: number; kind: number }) => (threshold(a.seed, 352) < 0.45 ? 0 : 1) * 2 + (sorts[a.kind] === 'jogger' ? 1 : 0)
  for (const { kind, seed, at } of abroad.sort((a, b) => order(a) - order(b))) {
    const t = (k: number) => threshold(seed, 350 + k)
    const sort = sorts[kind]
    const jog = sort === 'jogger'
    // A mile without a side street: if each kept a pace of his own, whoever set out behind a slower party would run up on it, and the walk
    // would hold a third as many. All who walk it go at one pace, and all who run at another.
    const crowd = { ...party(seed + 9e5, sort), pace: jog ? 2.8 : 1.27 }
    settle('people on the bay walk', kind, seed, 90, (again) => {
      const out = t(0) < 0.5,
        to = t(1) < 0.5 ? 0 : 1
      const door = t(2) < 0.45 ? oneOf(jog ? farther : close, t(10 + Math.floor(again / 4))) : undefined
      // Everyone keeps to the right of the walk, so that those who meet pass; whoever runs goes nearer the middle, by those who walk, where that is free, and so does whoever finds the right taken.
      const side = jog ? [0.22, 0.12, 0.6][again % 3] : crowd.body.half < 0.3 ? (again % 3 === 2 ? 0.8 : 1.08) : again % 4 === 3 ? 0.7 : 0.98
      // The bay walk crosses the foot of each ramp, and the bridge's western walk is reached over the road to the bridge: whoever
      // comes to one waits, before setting out, for a gap between two cars. Where the road has none, the eastern walk serves.
      for (const east of door ? (t(3) < 0.4 ? [true] : [false, true]) : [false]) {
        const way = route(`bay:${to}${out}${door?.key}:${side}${east}`, () => writes('bay-walk', across(east ? byEast : byFoot, to, out, door), out ? door : undefined, out ? undefined : door, { n: side }))
        if (!way || !roomFor(crowd, way)) continue
        const t0 = bay.clearOf(slots, (at + 1 + again * 5) * 1000, bay.crossings(way.track), 2.4, crowd.pace / footPace)
        // His time is set by the cars at the ramps: he does not stop on the way.
        if (t0 !== undefined) return { ...walking(crowd, way, t0 / 1000), curbs: [] }
      }
      return undefined
    })
  }
  // On bicycles: along the boulevard in its bicycle lanes, and between the island and the bay walk over the north bridge, on
  // its walk and slowly.
  const rideable = passable('ride'),
    raceable = passable('race')
  const mounted = (e: Edge) => !level.has(e) && (e.bridge || rideable(e)) && (ridden(e) || (e.kind === 'footway' && (e.across === 'walk' || inland.cost[e.a] < 480)))
  const byWheel = both(mounted, false, wheelWeigh)
  const starts = sample(reached(300, 2600).filter((s) => byWheel.every((t) => t.every((tree) => Number.isFinite(cost(tree, s, wheelWeigh))))), 24)
  for (const { kind, seed, at } of spread('cyclists along Bayshore', 360)) {
    const t = (k: number) => threshold(seed, 370 + k)
    const lane = kind < 2
    const crew = riders(seed + 7e5, lane ? undefined : false)
    settle('cyclists along Bayshore', kind, seed, 40, (again) => {
      const to = t(0) < 0.5 ? 0 : 1,
        out = t(1) < 0.5
      const home = lane ? undefined : oneOf(starts, t(10 + Math.floor(again / 4)))
      if (!lane && !home) return undefined
      const side = again % 2 ? 0.85 : 0.1
      const way = lane ? route(`lane${kind}${crew.racing}`, () => ({ k: 'lane', p: [], n: kind + (crew.racing ? 2 : 0) })) : route(`ride:${to}${out}${home?.key}${side}`, () => writes('bay-ride', parts(byWheel[to][out ? 0 : 1], home!, wheelWeigh), out ? home : undefined, out ? undefined : home, { n: side }))
      if (!way) return undefined
      // On the walks among people nobody goes faster than the rest.
      const rate = lane ? crew.pace / (crew.racing ? fast : easy) : Math.min(1, crew.pace / easy)
      const t0 = bay.clearOf(slots, (at + 1 + again * 4) * 1000, bay.crossings(way.track), 2.4 + (crew.body.train ? crew.body.train.n * crew.body.train.gap : 0), rate)
      return t0 === undefined ? undefined : { way, body: crew.body, ...span(way.track, t0 / 1000, rate), most: 0, curbs: [] }
    })
  }

  about(false)

  // ------------------------------------------------------------------------------------------
  // On bicycles: from a drive to somewhere and on to another, in the road by the curb and on the trail.
  // ------------------------------------------------------------------------------------------
  // Racers stay on the streets, and like the long ones.
  const raceWeigh = (e: Edge) => e.length * (e.kind === 'tertiary' ? 0.8 : 1)
  const raced = (e: Edge) => street(e) && !e.bridge && raceable(e),
    wheeled = (e: Edge) => ridden(e) && rideable(e)
  const twoWay = (j: number) => edgesAt(j).every((e) => !e.oneway)
  /** The junctions that can be come to and left again over what is allowed: not those of a corner of the island that a thing in the road cuts off. */
  const joinedUp = (ok: (e: Edge) => boolean) => {
    const middle = nearest(places.village, (j) => edgesAt(j).some(ok) && twoWay(j))
    const [there, back] = [reach(net, middle, true, ok, false), reach(net, middle, false, ok, false)]
    return (j: number) => Number.isFinite(there.cost[j]) && Number.isFinite(back.cost[j]) && twoWay(j)
  }
  const [onTour, onCourse] = [joinedUp(wheeled), joinedUp(raced)]
  const rideAt = rides.map((r) => nearest(places[r], onTour)),
    raceAt = rides.map((r) => nearest(places[r], onCourse))
  for (const { kind, seed, at } of spread('cyclists', 384)) {
    const racing = kind >= rides.length,
      h = kind % rides.length
    const crew = riders(seed, racing)
    settle('cyclists', kind, seed, 40, (again) => {
      const from = oneOf(ends4.home, threshold(seed, 42 + again * 90)),
        to = oneOf(ends4.home, threshold(seed, 45 + again * 90))
      const via = (racing ? raceAt : rideAt)[h]
      if (via < 0 || !from || !to || from === to) return undefined
      const name = racing ? 'race' : 'ride'
      const [ok, weigh] = racing ? [raced, raceWeigh] : [wheeled, wheelWeigh]
      // Racers go by the far end of the island as well, wherever they are bound.
      const by = racing && h !== 4 ? [raceAt[4], via] : [via]
      const way = route(`${name}:${from.key}:${by}:${to.key}`, () => {
        const there = parts(tree(`${name}>${by[0]}`, () => reach(net, by[0], false, ok, false, weigh)), from, weigh),
          on = by.length > 1 ? parts(tree(`${name}<${by[0]}`, () => reach(net, by[0], true, ok, false, weigh)), tracks.junction(by[1]), weigh) : [],
          back = parts(tree(`${name}<${by[by.length - 1]}`, () => reach(net, by[by.length - 1], true, ok, false, weigh)), to, weigh)
        return there?.length && on && back?.length ? writes(racing ? 'race' : 'ride', [...there, ...on, ...back], from, to) : null
      })
      return way ? { way, body: crew.body, ...span(way.track, at + 2 + again * 3, crew.pace / (racing ? fast : easy)), most: 25 } : undefined
    })
  }

  // ------------------------------------------------------------------------------------------
  // On foot: in the Village first, on its two pavements, and then about the island.
  // ------------------------------------------------------------------------------------------
  const pavement = tracks.pavement().map((track, n): Way => {
    // The one street their way crosses is Biscayne Avenue, where the walk comes down to the carriageway.
    const curbs: number[] = []
    const { path } = track
    for (let i = 1; i < path.n; i++) if (path.y[i] < 0.8 && path.y[i - 1] >= 0.8) curbs.push(Math.max(0, path.s[i - 1] - 0.4) / footPace)
    return { ...route(`village${n}`, () => ({ k: 'village', p: [], n }))!, curbs }
  })
  // Every other party goes north and stays by that while it looks for a free stretch: else all fall in with whoever came first.
  const bound = [true, false].map((south) => pavement.filter(({ track: { path } }) => path.z[path.n - 1] > path.z[0] === south))
  for (const { kind, seed, at } of spread('people in the Village', 386)) {
    const crowd = party(seed + 5e5, 'walker')
    const { least, most } = rates.stroll
    settle('people in the Village', kind, seed, 10, (again) => {
      const way = oneOf(bound[seed % 2], threshold(seed, 61 + again * 90))!
      const { length } = way.track.path
      // From one door to another: somewhere along the pavement to somewhere farther along it, where the tables and the trees leave room for all of them.
      const far = Math.min(length, least + threshold(seed, 62) * (most - least))
      const from = threshold(seed, 63 + again * 90) * (length - far)
      if (strikes('village', way.track, crowd.body, from, from + far)) return undefined
      return walking(crowd, way, at + 1 + again * 2, [from / footPace, (from + far) / footPace])
    })
  }
  const walkAt = walks.map((w) => (w === 'round' ? -1 : nearest(places[w], (j) => edgesAt(j).some(afoot))))
  // A stretch where something stands on the walk is gone round by another, unless there is no other.
  const walkable = passable('walk')
  const roundWeigh = (e: Edge) => footWeigh(e) * (walkable(e) ? 1 : 12)
  const footTree = (j: number) => tree('foot<' + j, () => reach(net, j, true, afoot, true, roundWeigh))
  /** Where a walk can begin or end. */
  const doors = stops.filter((s) => s.berth && (street(s.edge) || Math.hypot(s.x - places.beach[0], s.z - places.beach[1]) < 260 || Math.hypot(s.x - places.hospital[0], s.z - places.hospital[1]) < 260))
  // For each place people walk to, the doors about it in order of how far off they are on foot.
  const byWalk = walkAt.map((j) => (j < 0 ? [] : doors.map((stop) => ({ stop, far: cost(footTree(j), stop, roundWeigh) })).filter((d) => Number.isFinite(d.far)).sort((a, b) => a.far - b.far)))
  const blocks = sample(doors, 260)
  /** Out of one door, by some junctions, and in at another: he leaves on the side of the street the door is on, and comes back on the side the other is on. */
  const strolled = (from: Stop, by: number[], to: Stop): Part[] | undefined => {
    if (!from.berth || !to.berth) return undefined
    const forward = from.berth.side > 0
    const run: Part[] = [{ edge: from.edge, forward, from: forward ? from.berth.along : from.edge.length - from.berth.along, to: from.edge.length }]
    let j = forward ? from.edge.b : from.edge.a
    const home = to.berth.side > 0
    for (const next of [...by, home ? to.edge.a : to.edge.b]) {
      if (next === j) continue
      const own = parts(footTree(j), tracks.junction(next), roundWeigh)
      if (!own) return undefined
      run.push(...own)
      j = next
    }
    run.push({ edge: to.edge, forward: home, from: 0, to: home ? to.berth.along : to.edge.length - to.berth.along })
    return run
  }
  /** The doors about a door, and the corners farther off, that a walk from it goes round by. */
  type Doors = { near: Stop[]; corners: number[] }
  const found = new Map<string, Doors>()
  const doorsBy = (from: Stop, most: number): Doors => {
    const key = from.key + most
    let one = found.get(key)
    if (!one) {
      const j = from.berth ? (from.berth.side > 0 ? from.edge.b : from.edge.a) : -1
      const t = footTree(j)
      const corners: number[] = []
      for (let k = 0; k < net.x.length; k++) if (t.cost[k] > most * 0.55 && t.cost[k] < most * 1.5 && edgesAt(k).some((e) => afoot(e) && street(e))) corners.push(k)
      const near = doors.filter((s) => s.key !== from.key && Math.abs(s.x - from.x) < 160 && Math.abs(s.z - from.z) < 160 && cost(t, s, roundWeigh) < most * 0.9)
      found.set(key, (one = { near: sample(near, 6), corners: sample(corners, 7) }))
    }
    return one
  }
  for (const { kind, seed, at } of spread('people on foot', 388)) {
    const sort = sorts[Math.floor(kind / walks.length)],
      h = kind % walks.length
    const jog = sort === 'jogger'
    const crowd = party(seed, sort)
    settle('people on foot', kind, seed, 52, (again) => {
      const t = (k: number) => threshold(seed, k + again * 90)
      let from: Stop | undefined, to: Stop | undefined
      const by: number[] = []
      // Who finds no room on the way to somewhere goes round about where he lives as well.
      if (walks[h] === 'round' || again >= 22) {
        // Round about where they live: out some way, and home by another street or on the other side of the same one.
        from = oneOf(blocks, t(33))
        if (!from) return undefined
        const reachable = doorsBy(from, jog ? 500 : 150)
        to = oneOf(reachable.near, t(34))
        const via = oneOf(reachable.corners, t(35))
        if (via !== undefined) by.push(via)
      } else {
        // To somewhere people go, and home again to another door as near it.
        const list = byWalk[h]
        const most = jog ? 650 : 330
        let hi = 0
        while (hi < list.length && list[hi].far < most) hi++
        if (hi < 2) return undefined
        from = list[Math.floor(t(33) * hi)].stop
        to = list[Math.floor(t(34) * hi)].stop
        by.push(walkAt[h])
        // Runners go on along the trail.
        if (jog && h < 3) by.push(walkAt[h === 1 ? (t(35) < 0.5 ? 0 : 2) : 1])
      }
      if (!from || !to || from.key === to.key) return undefined
      const way = route(`foot:${from.key}:${by}:${to.key}`, () => writes('walk', strolled(from, by, to), from, to))
      return way && roomFor(crowd, way) ? walking(crowd, way, at + 1 + again * 2.5) : undefined
    })
  }

  // They were fitted in second by second, and in a bend two may still come nearer to each other between two seconds than was
  // seen. So everything is gone through once more four times a second, and of two that touch the later one stays at home.
  const home = new Set<number>()
  for (const later of [0, 0.25, 0.5, 0.75]) {
    const fine = new Ground(round)
    boats.lay(fine, later)
    moves.forEach((move, i) => {
      if (home.has(i)) return
      const now = { ...move, when: move.when.map((v) => v - later) }
      if (meets(now, fine, undefined, true) < Infinity) {
        home.add(i)
        made[named[trips[i][0]]]--
      } else layDown(now, fine, i)
    })
  }
  const kept = trips.filter((_, i) => !home.has(i))

  // Only the stretches and the lines somebody goes by are kept.
  const used = [...new Set([0, 1, ...kept.map((t) => t[3])])].sort((a, b) => a - b)
  const renamed = new Map(used.map((n, i) => [n, i]))
  const stretches = [...new Set(used.flatMap((n) => lines[n].p.map((c) => c >> 1)))].sort((a, b) => a - b)
  const at = new Map(stretches.map((e, i) => [e, i]))
  // Of what is known of the ground along the streets (ways.ts) only what somebody goes by is taken along: the browser gets no more of it.
  const berths = [...new Set(used.flatMap((n) => [lines[n].s, lines[n].e].filter((v): v is number => v !== undefined)))].sort((a, b) => a - b)
  const own: Ways = { built: compiled.built, edges: {}, drives: [] }
  const take = (e: Edge) => (own.edges[keyOf(e)] ??= {})
  for (const n of used)
    for (const code of lines[n].p) {
      const e = net.edges[code >> 1],
        all = compiled.edges[keyOf(e)]
      if (!all) continue
      const onFoot = lines[n].k === 'walk' || lines[n].k === 'bay-walk',
        bicycle = lines[n].k === 'ride' || lines[n].k === 'race' || lines[n].k === 'bay-ride'
      const name = onFoot ? (code % 2 ? 'f' : 'g') : bicycle ? (code % 2 ? 'w' : 'v') : code % 2 ? 'c' : 'd'
      if (all[name]) take(e)[name] = all[name]
    }
  const byRow = new Map(drives.map((d) => [d.row, d]))
  for (const row of berths) take(net.edges[byRow.get(row)!.edge])
  const names = Object.keys(own.edges)
  for (const row of berths) own.drives.push(names.indexOf(keyOf(net.edges[byRow.get(row)!.edge])), ...compiled.drives.slice(row * 7 + 1, row * 7 + 7))
  const drive = (row?: number) => (row === undefined ? undefined : berths.indexOf(row))
  const plan: Plan = {
    spaces: [],
    built,
    ways: own,
    edges: stretches.map((e) => keyOf(net.edges[e])),
    lines: used.map((n) => ({ ...lines[n], p: lines[n].p.map((c) => at.get(c >> 1)! * 2 + (c % 2)), s: drive(lines[n].s), e: drive(lines[n].e) })),
    slots,
    trips: kept.map((t) => [...t.slice(0, 3), renamed.get(t[3])!, ...t.slice(4)]).sort((a, b) => a[4] - b[4]),
  }
  return { plan, net, ground, asked, made, blocked, boats, struck, spun, home: home.size }
}
