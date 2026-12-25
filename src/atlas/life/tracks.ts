// The tracks of the trips in the plan: what the plan has written down of a way, made into a line to go along.
//
// The plan (src/content/traffic.generated.json, made by scripts/compile-traffic.ts with planner.ts) holds for every way only the
// stretches of the street graph it goes over and the drives it begins and ends in. The line itself is laid here, in
// the browser when somebody is first seen on it, and by the planner in just the same way: so a trip is where the planner
// had it when it saw to it that nobody is in its way.
//
// Pure: geometry only.
import { nearest as nearestOn, trackOf, turned, when, type Track } from '../paths'
import { drive, driven, inLanes, gentle, joined, lay, mixAt, timed, type Edge, type Laid, type Leg, type Net } from './roads'
import { footPace, routes, type Part, type Stop } from './routes'
import type { Street } from './rigs'
import { cartTop } from './demand'
import { pavements } from './village'
import type { WaysOf } from './ways'

/**
 * A way. `k` says what goes along it and how: a car on to the island over a bridge or off it, one that stays, a cart, a
 * bicycle at its ease or a racer, someone on foot, the same on the walks of the bridge and the bay, a bicycle there, one in a
 * bicycle lane of the boulevard, and someone on a pavement of the Village.
 */
export type Line = {
  k: 'in' | 'out' | 'car' | 'cart' | 'ride' | 'race' | 'walk' | 'bay-walk' | 'bay-ride' | 'lane' | 'village'
  /** The stretches, in order: twice the number of each in the plan's list of them, and one more where it goes from its `a` to its `b`. */
  p: number[]
  /** How far along the first of them it sets out, and how far along the last it ends, in meters from where it comes on to each. */
  f?: number
  t?: number
  /** The drives it begins in and ends in, by their numbers (ways.ts). */
  s?: number
  e?: number
  /** The way over the bridges, by name. */
  o?: string
  /** How far to the right of the middle of the bay walk; which lane of the boulevard, and 2 more for racers; or which line of the Village's. */
  n?: number
}
/** How fast a ride is laid, in meters a second where nothing slows it: a cyclist's own pace is a share of it. */
export const easy = 5.2,
  fast = 9

export function tracksOf(net: Net, ways: WaysOf) {
  const { onWheels, walk, stopOf, ...rest } = routes(net, ways)
  const drives = ways.drives(),
    rows = new Map(drives.map((d) => [d.row, d]))
  const stretch = (name: string) => net.edges.find((e) => e.name === name)
  const isDriven = (e: Edge) => (driven as string[]).includes(e.kind)
  /** The two roads between the bridges and the island's first junction, which have a walk of their own beside them. */
  const approach = (e: Edge) => isDriven(e) && e.oneway && (e.deck === 'bridge-south' || e.deck === 'bridge-north')
  const run = (...edges: Edge[]): Leg[] => edges.map((edge) => ({ edge, forward: true }))

  // ------------------------------------------------------------------------------------------
  // The way over the bridges, where they are known: laid once for each lane it is driven in, and every car's own way about the
  // island is added to it.
  // ------------------------------------------------------------------------------------------
  const over = () => {
    const [hyde, onRamp, south, landing, clinic] = ['hyde-park', 'on-ramp', 'south-bridge', 'south-landing', 'hospital-ramp'].map(stretch)
    const [north, offRamp, bayIn, bayMid, bayOut, bayBack] = ['north-bridge', 'off-ramp', 'boulevard-in', 'boulevard-between', 'boulevard-out', 'boulevard-back'].map(stretch)
    if (!(hyde && onRamp && south && landing && clinic && north && offRamp && bayIn && bayMid && bayOut && bayBack)) return undefined
    /** The one-way road that carries a bridge's traffic on to the island's first junction, or from it. */
    const chain = (j: number, onward: boolean) => {
      const out: Edge[] = []
      for (;;) {
        const next = net.at[j].map((i) => net.edges[i]).find((e) => approach(e) && !e.across && (onward ? e.a : e.b) === j && !out.includes(e))
        if (!next) return { edges: onward ? out : out.reverse(), end: j }
        out.push(next)
        j = onward ? next.b : next.a
      }
    }
    const inTo = chain(landing.b, true),
      outOf = chain(north.a, false)
    // Two of the roads over the bridges are each one lane at a ramp: a bend is eased over 24 m where they join.
    const how = { step: 10, smooth: 24 }
    /** Among the south bridge's lanes, where the ramp from Bayshore comes in. */
    const joining = mixAt(onRamp, south)
    const make: Record<string, () => Laid> = {
      off: () => lay(run(...outOf.edges, offRamp, bayOut), { ...how, side: inLanes([...outOf.edges.map(() => 1), 1, 1, 1]) }),
      'bay clinic': () => lay(run(bayIn, onRamp, south, clinic), { ...how, side: inLanes([1, 1, joining, 0, 0]) }),
      'hyde clinic': () => lay(run(hyde, south, clinic), { ...how, side: inLanes([0]) }),
    }
    for (const side of [0, 1]) {
      make['plant' + side] = () => lay(run(...outOf.edges, north), { ...how, side: inLanes([side]) })
      make['bay' + side] = () => lay(run(bayIn, onRamp, south, landing, ...inTo.edges), { ...how, side: inLanes([1, 1, joining, side, side, 0]) })
      make['hyde' + side] = () => lay(run(hyde, south, landing, ...inTo.edges), { ...how, side: inLanes([side, side, side, side, 0]) })
    }
    const laid = new Map<string, Laid>()
    return {
      roads: { hyde, onRamp, south, landing, clinic, north, offRamp, bayIn, bayMid, bayOut, bayBack },
      inTo,
      outOf,
      how,
      joining,
      by(name: string): Laid {
        let l = laid.get(name)
        if (!l) laid.set(name, (l = make[name]()))
        return l
      },
      /** The way of the trucks that draw boats: in by the streets behind Bayshore, down to the shore road by the parts given, and back over the north bridge. */
      truck: (down: Part[], up: Part[]): [Street, Street] => [
        gentle(joined([lay(run(hyde, south, landing, ...inTo.edges), { ...how, side: inLanes([1, 1, 1, 1, 0]) }), onWheels(down, 'car')]), 0.16, 8, 1),
        gentle(joined([onWheels(up, 'car'), lay(run(...outOf.edges, north), { ...how, side: inLanes([1]) })]), 0.16, 8, 1),
      ],
    }
  }
  const bridges = over()

  /** The boulevard's bicycle lanes, each way. */
  const lanes = [['boulevard-in', 'boulevard-between', 'boulevard-out'], ['boulevard-back']].map((names) => names.map(stretch).flatMap((edge) => (edge ? run(edge) : [])))
  let village: Track[] | undefined
  /**
   * On the Village's pavements: a track for each line people keep there. They keep to the right of each other, so on the west walk
   * those who go north walk on the side of the curb and on the east walk on the side of the shops. Left to choose, whoever
   * came first sent all the others the same way, for there is no room to pass between a table and a tree.
   */
  const pavement = () => (village ??= pavements().map(({ side, line, path }) => trackOf(line === 0 === side < 0 ? turned(path) : path, { cruise: footPace, gain: 9, brake: 9, grip: 99, base: 0 })))
  const bay = (e: Edge) => !!e.name?.startsWith('bay-walk')

  /** The parts of stretches a way is made of, or undefined where one of them is not in this graph. */
  const partsOf = (line: Line, edges: (Edge | undefined)[]): Part[] | undefined => {
    const out: Part[] = []
    for (const code of line.p) {
      const edge = edges[code >> 1]
      if (!edge) return undefined
      out.push({ edge, forward: code % 2 === 1, from: 0, to: edge.length })
    }
    if (out.length && line.f !== undefined) out[0].from = line.f
    if (out.length && line.t !== undefined) out[out.length - 1].to = line.t
    return out
  }
  const make = (line: Line, edges: (Edge | undefined)[]): Track | undefined => {
    if (line.k === 'village') return pavement()[line.n!]
    if (line.k === 'lane') {
      const racing = line.n! >= 2
      const legs = lanes[line.n! % 2]
      return legs.length ? drive(legs, { side: (e) => e.lanes?.wheel ?? 0, speed: () => (racing ? fast : easy), smooth: 12, gain: 1.2, brake: 2, grip: 3, step: 12 }) : undefined
    }
    const parts = partsOf(line, edges)
    if (!parts) return undefined
    const [start, end] = [line.s, line.e].map((i): Stop | undefined => (i === undefined || !rows.has(i) ? undefined : stopOf(rows.get(i)!)))
    switch (line.k) {
      case 'in':
        return bridges && timed([bridges.by(line.o!), onWheels(parts, 'car', {}, undefined, end)], { to: 0 })
      case 'out':
        return bridges && timed([onWheels(parts, 'car', {}, start), bridges.by(line.o!)], { from: 0 })
      case 'car':
        return timed([onWheels(parts, 'car', {}, start, end)], { from: 0, to: 0 })
      case 'cart':
        return timed([onWheels(parts, 'car', { top: cartTop }, start, end)], { from: 0, to: 0 })
      case 'ride':
      case 'race': {
        const top = line.k === 'race' ? fast : easy
        return timed([onWheels(parts, 'bicycle', { speed: (e) => (e.kind === 'service' ? Math.min(top, 5) : top), radius: line.k === 'race' ? 5 : 3.5 }, start, end)], { gain: 1, brake: 1.4, grip: 2.6 })
      }
      case 'bay-ride':
        return timed([onWheels(parts, 'bicycle', { speed: (e) => (e.kind === 'service' ? 4 : e.kind !== 'footway' ? easy : bay(e) ? 4.4 : 3.5) }, start, end, (e) => (bay(e) ? line.n! : 0.45))], { gain: 1.2, brake: 1.6, grip: 3 })
      case 'bay-walk':
        return walk(parts, (e) => (bay(e) ? line.n! : 0.45), start, end)
      default:
        return walk(parts, undefined, start, end)
    }
  }
  return {
    ...rest,
    stopOf,
    drives,
    bridges,
    approach,
    partsOf,
    make,
    pavement,
    /** How far along a track it passes a junction, in meters, and at which second. */
    far: (track: Track, j: number) => nearestOn(track.path, net.x[j], net.z[j]).d,
    near: (track: Track, j: number) => when(track, nearestOn(track.path, net.x[j], net.z[j]).d),
  }
}
export type Tracks = ReturnType<typeof tracksOf>
