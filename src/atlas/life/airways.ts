// Life in the air: light aircraft at Peter O. Knight Airport, and an occasional helicopter at
// the two rooftop helipads the scene draws on Tampa General.
//
// AN ILLUSTRATION, NOT A SCHEDULE. No flight here is a real flight, no aircraft a real aircraft,
// and nothing follows a flight plan, a tower log or the hospital's operations. The helicopters
// stand for the air ambulances that use the hospital and are drawn generic, in no operator's
// colours; they land on the scene's two rooftop pads, whose place on the roof is illustrative.
//
// The runways and taxiways are the atlas's own (OpenStreetMap). Circuits are flown on the side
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
/** How often an aircraft movement is offered a place, and how full the places are by the hour. */
export const tempo = { every: 4 * MINUTE, day: 0.34, evening: 0.1, dawn: 0.08, night: 0.015 }
const runwayLevel = 0.9,
  taxiLevel = 0.74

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

/** The two ends of each mapped runway as strips to fly: named by which of the field's two runways it is and the way it points. */
export function strips(data: AtlasData): Strip[] {
  const out: Strip[] = []
  for (const area of data.areas) {
    if (area.kind !== 'runway') continue
    const ring = area.p.map(local) as XZ[]
    const cx = ring.reduce((n, p) => n + p[0], 0) / ring.length,
      cz = ring.reduce((n, p) => n + p[1], 0) / ring.length
    // The long axis of the outline: the direction its points spread most along.
    let xx = 0,
      xz = 0,
      zz = 0
    for (const [x, z] of ring) {
      xx += (x - cx) ** 2
      xz += (x - cx) * (z - cz)
      zz += (z - cz) ** 2
    }
    const angle = 0.5 * Math.atan2(2 * xz, xx - zz)
    const ax = Math.cos(angle),
      az = Math.sin(angle)
    let low = Infinity,
      high = -Infinity
    for (const [x, z] of ring) {
      const t = (x - cx) * ax + (z - cz) * az
      low = Math.min(low, t)
      high = Math.max(high, t)
    }
    // The centreline runs down the middle of the outline's width, wherever its corners happen to fall.
    let left = Infinity,
      right = -Infinity
    for (const [x, z] of ring) {
      const t = -(x - cx) * az + (z - cz) * ax
      left = Math.min(left, t)
      right = Math.max(right, t)
    }
    const mid = (left + right) / 2
    const mx = cx - az * mid,
      mz = cz + ax * mid
    const a: XZ = [mx + ax * low, mz + az * low],
      b: XZ = [mx + ax * high, mz + az * high]
    for (const [from, to] of [[a, b], [b, a]] as [XZ, XZ][]) {
      const long = Math.hypot(to[0] - from[0], to[1] - from[1])
      const way: XZ = [(to[0] - from[0]) / long, (to[1] - from[1]) / long]
      // The compass heading it is flown on. The field has a runway near 040/220 and one near north/south.
      const heading = ((Math.atan2(way[0], -way[1]) * 180) / Math.PI + 360) % 360
      const diagonal = Math.min(Math.abs(heading - 40), Math.abs(heading - 220)) < 25
      const name = diagonal ? (heading < 130 ? '04' : '22') : heading > 90 && heading < 270 ? '18' : '36'
      out.push({ name, start: from, end: to, way, long, wide: right - left, side: circuits[name] })
    }
  }
  return out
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
const trims: RGB[] = [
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

/**
 * Everything that flies, as streams. `ground(x, z)` is the height a shadow falls on at a place:
 * the land's, or the water's. `pads()` gives the hospital's rooftop helipads as [x, y, z] once
 * the island's buildings are known, and nothing before.
 */
export function airLife(data: AtlasData, ground: (x: number, z: number) => number, pads: () => [number, number, number][]) {
  const field = strips(data)
  const taxiways = network(data, ['taxiway'] as RoadKind[], 400)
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
  // Where aircraft stand: the aprons the atlas maps, each at the taxiway nearest its middle.
  const stands = data.areas
    .filter((a) => a.kind === 'apron')
    .map((a) => {
      const ring = a.p.map(local) as XZ[]
      return nearestNode([ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length])
    })
    .filter((j, i, list) => j >= 0 && list.indexOf(j) === i)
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
  /** Down the last of the approach, on to the runway and to a stand. */
  const land = (s: Strip, stand: number): { air: Fix[]; ground: Fix[] } => {
    const touch = 70,
      slow = Math.min(s.long - 120, touch + 380)
    const exit = nearestNode(on(s, slow + 30))
    return {
      air: [
        { p: on(s, -flight.final), y: runwayLevel + flight.final * flight.glide + 4, cap: flight.air },
        { p: on(s, touch - 60), y: runwayLevel + 4, cap: 27 },
        { p: on(s, touch), y: runwayLevel, cap: 25 },
        { p: on(s, slow), y: runwayLevel, cap: flight.taxi },
      ],
      ground: [{ p: on(s, slow), y: runwayLevel, cap: flight.taxi }, ...taxi(exit, stand).map((p): Fix => ({ p, y: taxiLevel, cap: flight.taxi }))],
    }
  }
  const kinds = ['depart', 'arrive', 'circuit'] as const
  type Kind = (typeof kinds)[number]
  const made = new Map<string, Track | null>()
  /** The whole of a movement as one track, kept once made. */
  const movement = (kind: Kind, s: Strip, stand: number): Track | null => {
    const key = kind + s.name + ':' + stand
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
      const round: Fix[] = [
        { p: on(s, out), y: climbTo(out), cap: flight.air },
        { p: on(s, out, wide), y: Math.min(high, climbTo(out) + wide * flight.climb), cap: flight.air },
        { p: on(s, 60, wide), y: high, cap: flight.air },
        { p: on(s, -flight.final, wide), y: runwayLevel + flight.final * flight.glide + 4 + wide * flight.glide, cap: 30 },
      ]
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
        const down = land(s, stand)
        const joining: Fix[] = [{ p: on(s, s.long + 500, wide + 260), y: high + 40, cap: flight.air }, ...round.slice(2), ...down.air]
        track = join(fly(joining, 170, {}), fly(down.ground, 14, { to: 0 }))
      } else {
        const up = takeOff(s, stand),
          down = land(s, stand)
        const airborne: Fix[] = [{ p: on(s, lift), y: runwayLevel, cap: flight.air }, ...round, ...down.air]
        track = join(join(fly(up, 14, { from: 0 }), fly(airborne, 170, {})), fly(down.ground, 14, { to: 0 }))
      }
    }
    made.set(key, track)
    return track
  }

  const P = pose(),
    Q = pose()
  type Flight = Trip & { track: Track; id: number; tone: RGB; kind: Kind; strip: Strip }
  const hourLevel = (ms: number) => {
    const wall = wallOf(ms)
    const hour = wall.hour + wall.minute / 60
    return hour >= 7 && hour < 19 ? tempo.day : hour >= 19 && hour < 21.5 ? tempo.evening : hour >= 6 && hour < 7 ? tempo.dawn : tempo.night
  }
  /** The runway in use: one for each three hours, as if by the wind. Which is the atlas's own choice. */
  const inUse = (ms: number): Strip | undefined => {
    if (!field.length) return undefined
    const block = Math.floor(ms / (180 * MINUTE))
    const i = weighted(field.map((s) => (s.name === '04' || s.name === '22' ? 3 : 2)), threshold(block, 110))
    return field[Math.max(0, i)]
  }
  const flights = timetable<Flight>(tempo.every, 0, 12 * MINUTE, (n, at) => {
    if (threshold(n, 111) >= hourLevel(at) || !stands.length) return undefined
    const strip = inUse(at)
    if (!strip) return undefined
    const kind = kinds[Math.max(0, weighted([3, 3, 2], threshold(n, 112)))]
    // Places next to each other use different stands, so one aircraft never comes to rest where the next is setting out.
    const half = Math.max(1, Math.ceil(stands.length / 2))
    const track = movement(kind, strip, stands[(Math.floor(threshold(n, 113) * half) * 2 + (((n % 2) + 2) % 2)) % stands.length])
    if (!track || track.duration * 1000 > 11 * MINUTE) return undefined
    return { from: at, to: at + track.duration * 1000 + 4000, track, id: 9e6 + n, tone: trims[Math.floor(threshold(n, 114) * trims.length)], kind, strip }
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
        const seconds = Math.min(trip.track.duration, (sim - trip.from - 2000) / 1000)
        aloft(seen, trip.track, seconds, runwayLevel)
        // It comes and goes at its stand, and at the edge of the map where it flies off it or on to it.
        seen.fade = ends(trip, sim, trip.kind === 'arrive' ? 9000 : 2000, trip.kind === 'depart' ? 9000 : 2000)
      }),
  })

  // ------------------------------------------------------------------------------------------
  // Helicopters at the hospital's two rooftop pads.
  // ------------------------------------------------------------------------------------------
  // The ways in and out, as compass bearings: over the water, clear of the towers of the hospital itself.
  const approaches = [35, 70, 250, 285, 320]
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
  const visits = timetable<Visit>(12 * MINUTE, 0, 12 * MINUTE, (n, at) => {
    const list = pads()
    if (!list.length || threshold(n, 120) >= 2 * activity('helicopter', at)) return undefined
    // Alternate places use alternate pads, so two visits never share one.
    const pad = list[n % list.length]
    const a = padTracks(pad, approaches[Math.floor(threshold(n, 121) * approaches.length)]),
      b = padTracks(pad, approaches[Math.floor(threshold(n, 122) * approaches.length)])
    const lands = at + a.inbound.duration * 1000
    const lifts = lands + (4 + 3 * threshold(n, 123)) * MINUTE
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
  streams.push({
    name: 'helicopters',
    each: (sim, out) =>
      visits.each(sim, (trip) => {
        const body = out.next(),
          blades = out.next()
        if (!body || !blades) return
        const arriving = sim < trip.lifts
        const track = arriving ? trip.inbound : trip.outbound
        const seconds = arriving ? (sim - trip.from) / 1000 : (sim - trip.lifts) / 1000
        body.model = 'helicopter'
        body.sort = 'helicopter'
        body.id = trip.id
        body.r = 0.2
        body.g = 0.27
        body.b = 0.4
        body.lights = 4
        const up = aloft(body, track, seconds, trip.pad[1])
        body.roll *= 0.5
        // Nose down as it gathers speed and away; a little nose up as it slows to the pad.
        const fast = smooth(22, 34, body.speed)
        body.pitch = arriving ? 0.07 * smooth(3, 14, body.speed) * (1 - fast) - 0.06 * fast : -0.1 * smooth(4, 26, body.speed)
        // On the roof its shadow falls on the roof.
        if (up < 12) body.floor = trip.pad[1] - 0.05
        body.fade = ends(trip, sim, 9000, 9000)
        blades.model = 'rotor'
        blades.sort = 'helicopter'
        blades.id = trip.id
        blades.x = body.x
        blades.y = body.y + 2.76
        blades.z = body.z
        blades.turn = body.turn + (spin(trip, sim) % (Math.PI * 2))
        blades.pitch = body.pitch
        blades.roll = body.roll
        blades.r = blades.g = blades.b = 1
        blades.fade = body.fade
        blades.floor = body.floor
        blades.speed = body.speed
      }),
  })

  // ------------------------------------------------------------------------------------------
  // The field's lights after dark: the runway edges, and the white and green beacon.
  // ------------------------------------------------------------------------------------------
  const edges: { x: number; z: number; tone: RGB }[] = []
  for (const s of field) {
    if (s.name !== '04' && s.name !== '18') continue
    for (let d = 0; d <= s.long + 1; d += 60)
      for (const side of [-1, 1]) {
        const [x, z] = on(s, Math.min(d, s.long), side * (s.wide / 2 + 1.5) * s.side)
        edges.push({ x, z, tone: d === 0 ? [0.15, 0.85, 0.3] : d + 60 > s.long ? [0.85, 0.14, 0.1] : [0.8, 0.76, 0.6] })
      }
  }
  const beacon = stands.length ? ([taxiways.x[stands[0]], taxiways.z[stands[0]]] as XZ) : undefined
  streams.push({
    name: 'the airfield lights',
    each() {},
    lamps(sim, add) {
      for (const e of edges) add(e.x, runwayLevel + 0.25, e.z, 0, 4.2, 4.2, e.tone[0], e.tone[1], e.tone[2])
      if (!beacon) return
      // White, then green, turn and turn about. Held still it shows one or the other.
      const white = Math.floor(sim / 2400) % 2 === 0
      add(beacon[0], 14, beacon[1], 0, 9, 9, white ? 0.8 : 0.1, white ? 0.8 : 0.8, white ? 0.7 : 0.2)
    },
  })

  return { streams, field, stands, standing: stands.map((j) => [taxiways.x[j], taxiways.z[j]] as XZ), movement, inUse, flights, visits }
}
export type AirLife = ReturnType<typeof airLife>
