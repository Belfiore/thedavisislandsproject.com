// The ramps between the bridges and Bayshore Boulevard, and the boulevard's own traffic, which never sees the island.
//
// The bridges carry two timetables: one whose places are the times cars come on to the island, and one whose places are
// the times cars leave it, each a place apart. Both go by when a car passes the junction its road has with the ramp. A third pair of
// timetables carries the boulevard's own cars. The three are set half a place apart where they meet, and a car on the boulevard keeps
// to the left-hand lane past a ramp that has a car on it, so that nothing runs into anything there without any car being asked about another.
//
// Which places of the first two ever hold a car is the plan's to say (`Slots`); so a lane that is kept clear is kept clear for a car that
// may not be there at this hour, and nobody ever stands in the way of one that is.
//
// Pure: no clock, no drawing.
import { threshold } from '../day-rhythm'
import { rates } from './demand'
import { drive, driven, inLanes, walked, type Edge, type Leg, type Net } from './roads'
import { SECOND } from './schedule'
import type { Tracks } from './tracks'
import type { Path, Track } from '../paths'
import { when } from '../paths'

/** For each place of the round, on to the island and off it: '0' none ever comes, '1' one does, '2' one does by the ramp. */
export type Slots = [on: string, off: string]
/** What is left of a time over a whole number of steps: from 0 up to the step, for a time before the epoch too. */
export const mod = (a: number, b: number) => ((a % b) + b) % b

/** Where two paths cross each other on the level, as seconds along each of two tracks: none where one goes over the other. */
function meetings(a: Track, b: Track): [number, number][] {
  const out: [number, number][] = []
  const p: Path = a.path,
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

/** The three roads over the water that people cross on the level: the ramp up from Bayshore, the ramp down to it, and the road that leaves the island for the north bridge. */
const slips = ['on', 'off', 'out'] as const
export type Crossing = [road: (typeof slips)[number], after: number, lead: number]

export function bayshore(net: Net, tracks: Tracks) {
  if (!tracks.bridges) return undefined
  const { roads, outOf, how, joining } = tracks.bridges
  const { onRamp, south, north, offRamp, bayIn, bayMid, bayOut, bayBack } = roads
  const { near } = tracks
  const run = (...edges: Edge[]): Leg[] => edges.map((edge) => ({ edge, forward: true }))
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
  const soon = 0.15 * SECOND
  /** How long after the whole places of the timetable a car on the boulevard passes the first ramp, and a car that leaves the island passes the other. */
  const phase = mod(every / 2 - (onPass - near(on, bayMid.a)) * 1000, every)
  const shift = mod(phase + (join - leave - (near(off, bayMid.b) - offPass)) * 1000 - soon, every)
  // The road to the north bridge from some way before the bridge's own road begins: the path across it is there.
  const isDriven = (e: Edge) => (driven as string[]).includes(e.kind)
  const before: Edge[] = []
  for (let j = outOf.end; before.length < 3; ) {
    const last = net.at[j].map((i) => net.edges[i]).find((e) => e.b === j && e.oneway && isDriven(e) && e.kind === north.kind)
    if (!last) break
    before.unshift(last)
    j = last.a
  }

  /** Whether a place of a timetable within so many seconds of a time holds a car. */
  const holds = (slots: Slots, leaving: boolean, any = false) => {
    const list = slots[leaving ? 1 : 0],
      put = leaving ? shift : 0
    return (time: number, within: number) => {
      for (let n = Math.ceil((time - within * 1000 - put) / every); n * every + put <= time + within * 1000; n++) {
        const holds = list[mod(n, list.length)]
        if (holds === '2' || (any && holds === '1')) return true
      }
      return false
    }
  }
  const crossed = new WeakMap<Track, Crossing[]>()
  let slow: Record<'on' | 'off' | 'out', { track: Track; pass: number }> | undefined
  return {
    every,
    phase,
    shift,
    /** The path that crosses the road to the north bridge on the level, on the island. */
    level: (kinds = walked as string[]) => {
      const level = new Set<Edge>()
      for (const e of [...before, ...outOf.edges]) for (const j of [e.a, e.b]) for (const i of net.at[j]) if (kinds.includes(net.edges[i].kind) && !isDriven(net.edges[i])) level.add(net.edges[i])
      return level
    },
    /** Where a track crosses those roads, and when: kept, as the track is. */
    crossings(track: Track) {
      let list = crossed.get(track)
      if (!list) {
        if (!slow) {
          const out = drive(run(...before, ...outOf.edges, north), { ...how, side: (e) => (e.across || e.over ? inLanes([0])(e, true, 0) : 0) })
          slow = { on: { track: on, pass: onPass }, off: { track: off, pass: offPass }, out: { track: out, pass: near(out, north.a) } }
        }
        list = []
        for (const road of slips) for (const [mine, its] of meetings(track, slow[road].track)) list.push([road, mine, its - slow[road].pass])
        crossed.set(track, list)
      }
      return list
    },
    /** A time put off, a little at a time, until whoever goes along a track, at `rate` seconds of it in each second, then crosses each road between two of its cars. The road off the island has two lanes to get over. */
    clearOf(slots: Slots, at: number, crossings: Crossing[], within: number, rate: number) {
      const busy = { on: holds(slots, false), off: holds(slots, true), out: holds(slots, true, true) }
      for (let k = 0; k < 40; k++) {
        const t = at + k * 0.9 * SECOND
        if (crossings.every(([road, after, lead]) => !busy[road](t + (after / rate - lead) * 1000, road === 'out' ? within + 0.6 : within))) return t
      }
      return undefined
    },
    /** The boulevard's own cars: the track one of a place takes, and when it sets out. */
    passing(slots: Slots) {
      const fixed = new Map<string, Track>()
      const track = (back: boolean, mixes: number[]) => {
        const key = back + mixes.join('')
        let track = fixed.get(key)
        if (!track) fixed.set(key, (track = drive(back ? run(bayBack) : run(bayIn, bayMid, bayOut), { ...how, side: inLanes(mixes) })))
        return track
      }
      const turning = holds(slots, false),
        joins = holds(slots, true)
      return {
        long: Math.max(along.duration, track(true, [0, 1]).duration) * 1000 + 5 * SECOND,
        car(n: number, time: number, back: boolean) {
          const at = back ? time : time + phase
          const seed = n * 2 + (back ? 1 : 0)
          const keeps = threshold(seed, 51) < 0.5 ? 0 : 1
          // The car a place ahead turns off for the ramp, or comes in from the other: it is slow there, and this one is in the other lane.
          const slows = !back && turning(at - every / 2 + (onPass - near(on, bayMid.a)) * 1000, 0.3),
            comes = !back && joins(at + (join - leave) * 1000 - soon - (near(off, bayMid.b) - offPass) * 1000, 0.3)
          return { at, seed, from: back ? at : at - leave * 1000, track: track(back, back ? [keeps, threshold(seed, 52) < 0.7 ? keeps : 1 - keeps] : [slows ? 0 : keeps, slows ? 0 : keeps, comes ? 0 : keeps, comes ? 0 : keeps]) }
        },
      }
    },
  }
}
export type Bayshore = NonNullable<ReturnType<typeof bayshore>>
