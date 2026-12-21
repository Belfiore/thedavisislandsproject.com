// Ships in the port: cruise ships that come up the ship channel in the early morning, lie at the
// terminals through the day and sail in the afternoon, and the port's working vessels, a
// freighter, a tanker and a barge with her tug, that come to berths on the far bank and go again.
//
// AN ILLUSTRATION, NOT A SAILING LIST. No ship here is a real ship, no line's or operator's
// colours are drawn, and no call is one the port recorded: the hours are the owner's brief's
// ("cruise arrivals around 7 AM, departures around 3 to 4 PM") and the atlas's own choices
// (DECISIONS.md, day-rhythm.ts).
//
// Where a ship may go is the chart's: the line down the middle of the dredged cut, from the open
// bay up Cut D and Sparkman Channel to the berths (port.ts). No ship is ever given a way into
// Seddon Channel, between Davis Islands and Harbour Island. Every ship comes up the cut bow first
// to the turning basin at the head of Sparkman Channel, is turned round there, and is brought to
// her berth with her bow the way she will leave: stern first up Ybor Channel to the cruise
// terminals there, eased across square to the berth on the turning channel, or bow first back
// down the cut to the working berths at Hookers Point. A cruise ship is escorted the whole way in
// and out by a tug and a police boat: out in the cut the tug leads her up the line and the police
// boat follows in her wake, and in the harbour both keep alongside, the tug forward of her middle
// and the police boat aft of it, on the side away from her berth's wall. The day's hours are laid
// out so that two ships are never under way in the cut at once going opposite ways.
//
// Like everything that moves here, a ship is a pure function of the time: where she is at an
// instant is worked out from the day's calls, never from the frame before.
//
// Pure: no three.js of its own and no clock.
import { dayNumber, instantOf, wallOf } from '../clock'
import { threshold } from '../day-rhythm'
import type { BerthKind, Port } from '../port'
import { along, dense, fillet, nearest, pathOf, place, pose, speedAt, trackOf, type Path, type Track, type XZ } from '../paths'
import { waterLevel } from '../water'
import { shipSize } from './models'
import { MINUTE, type Census, type Model, type Seen, type Sort, type Stream } from './schedule'

const h = (hour: number, minute = 0) => hour * 60 + minute

/**
 * The port's day, in minutes after midnight on the island's clock. Illustrative.
 *
 * `cruise` is when each cruise ship is alongside and when she casts off. The last of the three is
 * there every day; the others on the days more than one ship calls. `calls` is how many call on
 * each day of the week, Sunday first: more at the weekend, the atlas's own choice, and at least
 * one every day so that a ship can always be found.
 *
 * A freighter comes every other day and a tanker on the days between, each for a night; a barge
 * and her tug come and go within the day. `share` is how many of those calls are kept.
 */
export const portHours = {
  cruise: [
    { alongside: h(6, 15), cast: h(15, 10) },
    { alongside: h(6, 40), cast: h(15, 30) },
    { alongside: h(7, 5), cast: h(15, 50) },
  ],
  calls: [3, 2, 1, 1, 2, 2, 3],
  freighter: { alongside: h(10, 20), cast: h(12, 40), nights: 1, share: 0.75 },
  tanker: { alongside: h(20, 10), cast: h(18, 20), nights: 1, share: 0.7 },
  tow: { alongside: h(8, 35), cast: h(13, 50), nights: 0, share: 0.8 },
} as const

/** How fast a ship goes in the cut, in the harbour, stern first and while she is brought alongside, in metres a second. Illustrative. */
export const pace = {
  cut: { cruise: 4.6, freighter: 4.1, tanker: 4.1, tow: 3.3 } as Record<BerthKind, number>,
  /** Within `inner` metres of where she turns, or of her berth. */
  harbour: 3.2,
  inner: 1900,
  astern: 1.4,
  berthing: 1.15,
  /** Across from the line to the quay, or off it, square: tugs and thrusters. */
  sideways: 0.45,
}
/**
 * Where a ship leaves the line for the turning basin, and where she joins it again from there bow
 * first down the channel: so many metres short of the point of the line nearest the basin. Far
 * enough that she comes off the line and onto it again at a shallow angle, and her stern does not
 * swing out onto the bank. Bound stern first up the channel, she is put across square onto the
 * line at that point.
 */
const basinReach = { off: 420, down: 300 }
/** How much straight water a turn off or onto the line is given, so that it is a fair curve. */
const straightBy = 200
/**
 * A cruise ship's escort. In the harbour it keeps alongside her, on the side away from her berth's
 * wall, where it is out of the way as she is put alongside: her tug so many metres `aft` of her
 * bow and the police boat so many `forward` of her stern, each with `gap` metres of water between
 * it and her side. Out in the cut it keeps on her line, the tug `line` metres ahead of her bow and
 * the police boat as many astern of her stern, where it is seen from any side: alongside, her upper
 * decks hide whatever is on her far side from a view across the harbour. On her own track, a bend
 * of the channel takes them as it takes her, and `line` is long enough that the far view, drawing
 * her and them larger, never brings them together (index.ts). They move from one place to the
 * other over `shift` seconds, before she is out in the cut and after she is back in the harbour,
 * the tug up her side and round her bow and the police boat back along it and round her stern.
 * They come onto the map and go off it at its edge as she does, stay by her for `stays` minutes
 * once she is alongside, and come back `comes` minutes before she sails.
 */
export const escort = { tug: { aft: 100, gap: 4 }, police: { forward: 90, gap: 6 }, line: 150, shift: 300, stays: 5, comes: 4 }
/**
 * The harbour: within so many metres of the cut short of the basin on the way in, and beyond the
 * quay or the basin on the way out. Out in the cut beyond it, the far view draws a ship and her
 * escort larger than they are, as it does everything that moves (index.ts): never in the harbour.
 * She gives it up over `ramp` seconds that end `margin` seconds before she is in the harbour, and
 * takes it up again over as many from `margin` seconds after she is out of it.
 */
export const harbourReach = { in: 1300, out: 1100 }
export const openWater = { margin: 10, ramp: 100 }
/** How long a ship takes to be turned round, in seconds. */
export const swingTime = 300
/** A barge and her tug as one thing: how long they are together, and how far ahead of and behind the middle each lies. */
const tow = (() => {
  const long = shipSize.barge.long + shipSize.tug.long + 1
  return { long, barge: long / 2 - shipSize.barge.long / 2, tug: -(long / 2 - shipSize.tug.long / 2) }
})()
/** How long what lies at a berth is, in metres. */
export const longOf = (kind: BerthKind) => (kind === 'cruise' ? shipSize.liner.long : kind === 'tow' ? tow.long : shipSize[kind].long)

type RGB = [number, number, number]
/** A cruise ship is white, or nearly. The working ships' hulls are the colours such hulls are: none is a line's. */
const liveries: Record<BerthKind, RGB[]> = {
  cruise: [
    [1, 1, 1],
    [0.99, 0.985, 0.96],
    [0.97, 0.98, 1],
  ],
  freighter: [
    [0.2, 0.27, 0.38],
    [0.16, 0.17, 0.19],
    [0.45, 0.2, 0.17],
    [0.2, 0.34, 0.29],
  ],
  tanker: [
    [0.17, 0.18, 0.2],
    [0.42, 0.19, 0.16],
    [0.19, 0.25, 0.36],
  ],
  tow: [
    [0.62, 0.2, 0.16],
    [0.2, 0.3, 0.42],
    [0.2, 0.2, 0.22],
  ],
}
/** What a barge carries: sand, stone, scrap. */
const loads: RGB[] = [
  [0.83, 0.77, 0.62],
  [0.62, 0.61, 0.58],
  [0.5, 0.42, 0.36],
]

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
/** From one heading to another the short way round. */
const swing = (from: number, to: number, share: number) => {
  let by = (to - from) % (2 * Math.PI)
  if (by > Math.PI) by -= 2 * Math.PI
  if (by < -Math.PI) by += 2 * Math.PI
  return from + by * share
}
/** How far to turn from one heading to another: the short way, unless that is nearly half a turn, when it is to starboard (clockwise from above). */
const starboard = (from: number, to: number) => {
  const by = (((to - from) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
  return by < 0.8 * Math.PI ? by : -(2 * Math.PI - by)
}
/** The points of a path between two distances along it, in the order given: backward when `to` is less than `from`. */
function cut(path: Path, from: number, to: number): XZ[] {
  const at = (d: number): XZ => {
    const P = place(path, d, pose(), 0)
    return [P.x, P.z]
  }
  const lo = Math.min(from, to),
    hi = Math.max(from, to)
  const out: XZ[] = [at(lo)]
  for (let i = 0; i < path.n; i++) if (path.s[i] > lo + 1 && path.s[i] < hi - 1) out.push([path.x[i], path.z[i]])
  out.push(at(hi))
  return to < from ? out.reverse() : out
}

/** One ship's stay: when she comes onto the map, is alongside, casts off and is gone, in milliseconds. */
export type Call = {
  id: number
  berth: number
  kind: BerthKind
  enter: number
  alongside: number
  cast: number
  gone: number
  tone: RGB
  load: RGB
}

/**
 * One step of a ship's way: under way along a track, or turned round where she lies. Under way,
 * her bow points the way she goes (`ahead`), back the way she came (`astern`, stern first), or
 * as it is `held` while tugs put her across square. Over the first `ease` metres it comes round
 * to that from the way it pointed before, and over the last `settle` metres to `end`.
 */
export type Step =
  | { go: Track; bow: 'ahead' | 'astern' | 'held'; held?: number; ease?: number; settle?: number; end?: number }
  | { turn: XZ; from: number; to: number; seconds: number }
/** How a ship gets to a berth and away from it. */
export type Route = {
  /** From coming onto the map to being alongside. */
  inward: Step[]
  /** From casting off to being gone. */
  outward: Step[]
  /** Seconds each takes. */
  inbound: number
  outbound: number
  /** Seconds after coming onto the map at which she is in the harbour, and after casting off at which she is out of it. */
  harbourIn: number
  harbourOut: number
  /** How much of the far view's enlargement she takes at so many seconds into her way in, or out: 1 in the cut, 0 in the harbour. */
  openIn(seconds: number): number
  openOut(seconds: number): number
  /** How far a cruise ship's escort is from alongside her to on her line, at so many seconds into her way in, or out: 1 on it, 0 alongside. */
  lineIn(seconds: number): number
  lineOut(seconds: number): number
  /** Which side of her the escort keeps: 1 to starboard, -1 to port. */
  side: 1 | -1
}
const stepTime = (step: Step) => ('go' in step ? step.go.duration : step.seconds)

/** Everything that sails in the port, as streams. */
export function shipLife(port: Port) {
  const main = pathOf(dense(fillet(port.line, 260, 12), 30), waterLevel)
  const P = pose()

  // ------------------------------------------------------------------------------------------
  // The ways in and out.
  // ------------------------------------------------------------------------------------------
  const routes = new Map<number, Route>()
  const lineAt = (d: number): XZ => {
    place(main, d, P, 0)
    return [P.x, P.z]
  }
  /** A track for a leg: at `speed`, with the last or first stretch slower. */
  const leg = (points: XZ[], speed: number, how: { from?: number; to?: number; slow?: (d: number, whole: number) => number } = {}) => {
    const path = pathOf(dense(points, 20), waterLevel)
    const caps = new Float32Array(path.n)
    for (let i = 0; i < path.n; i++) caps[i] = how.slow ? Math.min(speed, how.slow(path.s[i], path.length)) : speed
    return trackOf(path, { cruise: speed, caps, from: how.from, to: how.to, gain: 0.03, brake: 0.02, grip: 0.1, least: 0.12 })
  }
  const tangent = (d: number) => place(main, d, P, 30).turn
  const routeOf = (index: number): Route => {
    let route = routes.get(index)
    if (route) return route
    const berth = port.berths[index]
    const speed = pace.cut[berth.kind]
    const basin = berth.swing
    const by = nearest(main, basin[0], basin[1]).d
    const abeam = nearest(main, berth.at[0], berth.at[1])
    const harbour = (d: number, whole: number) => (d > whole - pace.inner ? pace.harbour : speed)
    const outOf = (d: number) => (d < 300 ? pace.berthing : d < pace.inner ? pace.harbour : speed)

    // Up the cut, off the line at a shallow angle short of the basin, and to a stop in the middle of it.
    const arrive = leg(fillet([...cut(main, 0, by - basinReach.off - straightBy), lineAt(by - basinReach.off), basin], 160, 8), speed, { to: 0, slow: harbour })
    const stopped = place(arrive.path, arrive.path.length, P, 60).turn
    const inward: Step[] = [{ go: arrive, bow: 'ahead' }]
    const outward: Step[] = []
    const square = (from: XZ, to: XZ, held: number) => ({ go: leg([from, to], pace.sideways, { from: 0, to: 0 }), bow: 'held' as const, held })
    if (berth.out) {
      // A berth off the line: turned in the basin to the way the berth lies, eased across to the wall
      // ahead of it and stern first along the wall; and away the same way back, turned in the basin
      // again, and down the cut.
      const across = leg(fillet([basin, berth.out[0], berth.at], 40, 8), pace.berthing, { from: 0, to: 0 })
      inward.push({ turn: basin, from: stopped, to: berth.turn, seconds: swingTime }, { go: across, bow: 'held', held: berth.turn })
      const back = leg(fillet([berth.at, berth.out[0], basin], 40, 8), pace.berthing, { from: 0, to: 0 })
      const away = leg(fillet([basin, lineAt(by - basinReach.off), ...cut(main, by - basinReach.off - straightBy, 0)], 160, 8), speed, { from: 0, slow: outOf })
      const heading = place(away.path, 0, P, 60).turn
      outward.push({ go: back, bow: 'held', held: berth.turn }, { turn: basin, from: berth.turn, to: heading, seconds: swingTime }, { go: away, bow: 'ahead' })
    } else if (abeam.d > by) {
      // Farther up than the basin: turned to lie along the line, put across onto it, stern first up
      // it until level with her berth, and across to the quay.
      const onto = lineAt(by)
      const facing = tangent(by) + Math.PI
      const up = leg(cut(main, by, abeam.d), pace.astern, { from: 0, to: 0 })
      inward.push(
        { turn: basin, from: stopped, to: facing, seconds: swingTime },
        square(basin, onto, facing),
        { go: up, bow: 'astern', settle: 200, end: berth.turn },
        square(lineAt(abeam.d), berth.at, berth.turn),
      )
    } else {
      // Down the cut: turned, bow first back down it until level with her berth, and across to the quay.
      const join = by - basinReach.down
      const down = leg(fillet([basin, lineAt(join), ...cut(main, Math.max(abeam.d, join - straightBy), abeam.d)], 120, 8), pace.harbour, {
        from: 0,
        to: 0,
        slow: (d, whole) => (d > whole - 300 ? pace.berthing : pace.harbour),
      })
      inward.push({ turn: basin, from: stopped, to: place(down.path, 0, P, 40).turn, seconds: swingTime }, { go: down, bow: 'ahead', settle: 200, end: berth.turn }, square(lineAt(abeam.d), berth.at, berth.turn))
    }
    if (!berth.out) {
      // Away: put off square onto the line abeam, then down it bow first.
      const away = leg(cut(main, abeam.d, 0), speed, { from: 0, slow: outOf })
      outward.push(square(berth.at, lineAt(abeam.d), berth.turn), { go: away, bow: 'ahead', ease: 200 })
    }

    // In the harbour from short of the basin, and out of it once she is away down the cut.
    const harbourIn = arrive.t[Math.max(0, arrive.path.s.findIndex((d) => d > arrive.path.length - harbourReach.in))]
    let harbourOut = 0
    for (const step of outward) {
      if ('go' in step && step.bow === 'ahead') {
        const k = step.go.path.s.findIndex((d) => d > (berth.out ? 0 : 300) + harbourReach.out)
        harbourOut += k < 0 ? step.go.duration : step.go.t[k]
        break
      }
      harbourOut += stepTime(step)
    }
    // The side away from the wall: toward the line, or toward the basin where the line is no farther.
    const toward = abeam.off > 5 ? lineAt(abeam.d) : basin
    const side = Math.sin(berth.turn) * (toward[0] - berth.at[0]) + Math.cos(berth.turn) * (toward[1] - berth.at[1]) >= 0 ? 1 : -1

    const sum = (steps: Step[]) => steps.reduce((n, step) => n + stepTime(step), 0)
    const until = harbourIn - openWater.margin,
      from = harbourOut + 40 + openWater.margin
    const openIn = (t: number) => 1 - smooth(until - openWater.ramp, until, t)
    const openOut = (t: number) => smooth(from, from + openWater.ramp, t)
    // On her line by the time she is out in the cut, and alongside again only once she is back in the harbour.
    const lineIn = (t: number) => 1 - smooth(until, until + escort.shift, t)
    const lineOut = (t: number) => smooth(from - escort.shift, from, t)
    route = { inward, outward, inbound: sum(inward), outbound: sum(outward), harbourIn, harbourOut, side, openIn, openOut, lineIn, lineOut }
    routes.set(index, route)
    return route
  }

  // ------------------------------------------------------------------------------------------
  // The day's calls.
  // ------------------------------------------------------------------------------------------
  const berthsOf = (kind: BerthKind) => port.berths.map((b, i) => (b.kind === kind ? i : -1)).filter((i) => i >= 0)
  const quays = { cruise: berthsOf('cruise'), freighter: berthsOf('freighter'), tanker: berthsOf('tanker'), tow: berthsOf('tow') }
  /** The instant a clock on the island reads so many minutes after midnight on a numbered day. */
  const instant = (day: number, minutes: number) => {
    const date = new Date(day * 86400000)
    return instantOf({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate(), hour: Math.floor(minutes / 60), minute: minutes % 60 })
  }
  const weekday = (day: number) => new Date(day * 86400000).getUTCDay()
  const make = (day: number, slot: number, berth: number, alongside: number, cast: number): Call => {
    const kind = port.berths[berth].kind
    const route = routeOf(berth)
    const paints = liveries[kind]
    return {
      id: 12e6 + day * 16 + slot,
      berth,
      kind,
      enter: alongside - route.inbound * 1000,
      alongside,
      cast,
      gone: cast + route.outbound * 1000,
      tone: paints[Math.floor(threshold(day * 8 + slot, 1210) * paints.length)],
      load: loads[Math.floor(threshold(day * 8 + slot, 1211) * loads.length)],
    }
  }
  const days = new Map<number, Call[]>()
  /** The ships that come in on a day, by the island's calendar. */
  const callsOn = (day: number): Call[] => {
    let calls = days.get(day)
    if (calls) return calls
    calls = []
    // Cruise ships: the last of the three hours every day, the others when more call. The first to come has the first berth.
    const many = Math.min(portHours.calls[weekday(day)], quays.cruise.length, portHours.cruise.length)
    for (let i = 0; i < many; i++) {
      const hours = portHours.cruise[portHours.cruise.length - 1 - i]
      calls.push(make(day, i, quays.cruise[i], instant(day, hours.alongside), instant(day, hours.cast)))
    }
    // The working ships: a freighter on the even days, a tanker on the odd, a tow on any.
    const work = (kind: 'freighter' | 'tanker' | 'tow', slot: number, on: boolean, salt: number) => {
      const quay = quays[kind]
      if (!on || !quay.length || threshold(day, salt) >= portHours[kind].share) return
      const hours = portHours[kind]
      calls!.push(make(day, slot, quay[Math.floor(threshold(day, salt + 1) * quay.length)], instant(day, hours.alongside), instant(day + hours.nights, hours.cast)))
    }
    work('freighter', 3, day % 2 === 0, 1201)
    work('tanker', 4, day % 2 !== 0, 1203)
    work('tow', 5, true, 1205)
    if (days.size > 24) days.clear()
    days.set(day, calls)
    return calls
  }
  /** Every call in being at a time: today's, and yesterday's that are still in port. */
  const each = (sim: number, visit: (call: Call) => void) => {
    const today = dayNumber(wallOf(sim))
    for (let day = today - 1; day <= today + 1; day++) for (const call of callsOn(day)) if (sim >= call.enter && sim < call.gone) visit(call)
  }

  // ------------------------------------------------------------------------------------------
  // Where a ship is.
  // ------------------------------------------------------------------------------------------
  /** Where the middle of a ship on a call is at a time, which way her bow points and how fast she moves: written into `at`. */
  const at = { x: 0, z: 0, turn: 0, speed: 0, fade: 1, still: false, open: 0, line: 0, track: null as Path | null, d: 0, arriving: false }
  /** Where a ship is on her way at so many seconds into it. */
  const follow = (steps: Step[], seconds: number, before: number) => {
    let t = seconds,
      last = before
    at.track = null
    for (let n = 0; n < steps.length; n++) {
      const step = steps[n]
      const long = stepTime(step)
      if (t > long && n < steps.length - 1) {
        t -= long
        last = 'go' in step ? (step.bow === 'held' ? step.held! : (step.end ?? (place(step.go.path, step.go.path.length, P, 40).turn + (step.bow === 'astern' ? Math.PI : 0)))) : step.to
        continue
      }
      if ('turn' in step) {
        P.x = step.turn[0]
        P.z = step.turn[1]
        at.turn = step.from + starboard(step.from, step.to) * smooth(0, step.seconds, t)
        at.speed = 0
        return
      }
      const d = along(step.go, t)
      place(step.go.path, d, P, 40)
      // Bow first on a track, her escort can keep its place on it ahead of her or astern.
      if (step.bow === 'ahead') {
        at.track = step.go.path
        at.d = d
      }
      let turn = step.bow === 'held' ? step.held! : step.bow === 'astern' ? P.turn + Math.PI : P.turn
      if (step.ease) turn = swing(last, turn, smooth(0, step.ease, d))
      if (step.settle && step.end !== undefined) turn = swing(turn, step.end, smooth(step.go.path.length - step.settle, step.go.path.length, d))
      at.turn = turn
      at.speed = speedAt(step.go, t)
      return
    }
  }
  const fix = (call: Call, sim: number) => {
    const berth = port.berths[call.berth]
    const route = routeOf(call.berth)
    at.fade = 1
    at.still = false
    if (sim < call.alongside) {
      const t = (sim - call.enter) / 1000
      follow(route.inward, t, 0)
      at.fade = smooth(0, 25, t)
      at.open = route.openIn(t)
      at.line = route.lineIn(t)
      at.arriving = true
    } else if (sim < call.cast) {
      P.x = berth.at[0]
      P.z = berth.at[1]
      at.turn = berth.turn
      at.speed = 0
      at.still = true
      at.open = 0
      at.line = 0
      at.track = null
    } else {
      const t = (sim - call.cast) / 1000
      follow(route.outward, t, berth.turn)
      at.fade = 1 - smooth(route.outbound - 25, route.outbound, t)
      at.open = route.openOut(t)
      at.line = route.lineOut(t)
      at.arriving = false
    }
    at.x = P.x
    at.z = P.z
    return at
  }

  /** How much of a cruise ship's escort is there at a time: all of it while she is under way, and for a few minutes beside her once she is alongside and before she sails. */
  const escorted = (call: Call, sim: number) => {
    if (sim < call.alongside || sim >= call.cast) return 1
    const stays = call.alongside + escort.stays * MINUTE,
      comes = call.cast - escort.comes * MINUTE
    return sim < stays ? 1 - smooth(stays - MINUTE, stays, sim) : smooth(comes, comes + MINUTE, sim)
  }
  /**
   * Where a cruise ship's escort keeps, at true size: alongside, so far ahead of her middle and out to
   * the side she is escorted on, its own middle; on her line, so far ahead of her middle; and how far
   * ahead or astern of her middle it is past her bow or her stern, clear of her by 10 metres.
   */
  const keeps = {
    tug: {
      ahead: shipSize.liner.long / 2 - escort.tug.aft,
      out: shipSize.liner.beam / 2 + escort.tug.gap + shipSize.tug.beam / 2,
      line: shipSize.liner.long / 2 + escort.line,
      past: shipSize.liner.long / 2 + shipSize.tug.long / 2 + 10,
    },
    police: {
      ahead: -(shipSize.liner.long / 2 - escort.police.forward),
      out: shipSize.liner.beam / 2 + escort.police.gap + shipSize.police.beam / 2,
      line: -(shipSize.liner.long / 2 + escort.line),
      past: shipSize.liner.long / 2 + shipSize.police.long / 2 + 10,
    },
  }
  /** A point on a track so far along it, and beyond its ends straight on: written into `E`. */
  const E = pose()
  const onTrack = (track: Path, d: number) => {
    const end = Math.min(track.length, Math.max(0, d))
    place(track, end, E, 40)
    E.x += Math.cos(E.turn) * (d - end)
    E.z -= Math.sin(E.turn) * (d - end)
  }
  /**
   * Stands one of a cruise ship's escort where it keeps by her: alongside, on her line, or on its
   * way between, first along her side and then in onto the line, or out from it and back along her
   * side. Beside her it keeps its place by her hull, so that it never comes closer to her side in a
   * bend; once past her bow or stern it goes over to its place on her track, which a bend of the
   * channel takes as it takes her. Off the end of her track, at the map's edge, it is coming onto
   * the map or going off it.
   */
  const escortOf = (seen: Seen, keep: (typeof keeps)['tug'], side: number) => {
    const w = at.line
    const ahead = keep.ahead + (keep.line - keep.ahead) * smooth(0, 0.5, w),
      beside = side * keep.out * (1 - smooth(0.5, 1, w))
    seen.x = at.x + Math.cos(at.turn) * ahead + Math.sin(at.turn) * beside
    seen.z = at.z - Math.sin(at.turn) * ahead + Math.cos(at.turn) * beside
    seen.turn = at.turn
    const on = at.track ? smooth(keep.past, Math.abs(keep.line), Math.abs(ahead)) : 0
    if (!at.track || on <= 0) return
    const d = at.d + ahead
    onTrack(at.track, d)
    seen.x += (E.x + Math.sin(E.turn) * beside - seen.x) * on
    seen.z += (E.z + Math.cos(E.turn) * beside - seen.z) * on
    seen.turn = swing(at.turn, E.turn, on)
    const come = escort.line * 0.75
    if (at.arriving && d < come) seen.fade *= smooth(0, come, d)
    if (!at.arriving && d > at.track.length - come) seen.fade *= 1 - smooth(at.track.length - come, at.track.length, d)
  }
  /** A tug's colours: a brick-red hull, so that her dark fender shows and she shows on dark water; no company's. A police boat's are her own (models.ts). */
  const tugTone: RGB = [0.56, 0.19, 0.15],
    policeTone: RGB = [1, 1, 1]

  const put = (out: Census, model: Model, sort: Sort, id: number, ahead: number, tone: RGB): Seen | undefined => {
    const seen = out.next()
    if (!seen) return undefined
    seen.model = model
    seen.sort = sort
    seen.id = id
    // Forward is (cos, -sin) of the turn.
    seen.x = at.x + Math.cos(at.turn) * ahead
    seen.y = waterLevel
    seen.z = at.z - Math.sin(at.turn) * ahead
    seen.turn = at.turn
    seen.r = tone[0]
    seen.g = tone[1]
    seen.b = tone[2]
    seen.fade = at.fade
    seen.floor = waterLevel + 0.02
    seen.speed = at.speed
    // Drawn larger out in the cut, a barge and her tug move apart from their middle as they grow.
    seen.grow = at.open
    seen.ahead = ahead
    seen.lights = 5
    seen.still = at.still
    return seen
  }

  const streams: Stream[] = [
    {
      name: 'ships in the port',
      each: (sim, out) =>
        each(sim, (call) => {
          fix(call, sim)
          if (call.kind === 'cruise') {
            put(out, 'liner', 'cruise-ship', call.id, 0, call.tone)
            const there = escorted(call, sim)
            if (there <= 0.01) return
            const side = routeOf(call.berth).side
            for (const [model, sort, id, keep, tone] of [
              ['tug', 'tug', call.id + 8, keeps.tug, tugTone],
              ['police', 'police-boat', call.id + 11, keeps.police, policeTone],
            ] as const) {
              const seen = put(out, model, sort, id, 0, tone)
              if (!seen) continue
              seen.fade = at.fade * there
              // Its place is its own, worked out from hers: drawn larger, it grows by its own length where it is.
              seen.ahead = 0
              seen.own = true
              escortOf(seen, keep, side)
            }
          } else if (call.kind === 'tow') {
            put(out, 'barge', 'tug', call.id + 1, tow.barge, call.load)
            put(out, 'tug', 'tug', call.id, tow.tug, call.tone)
          } else put(out, call.kind, 'ship', call.id, 0, call.tone)
        }),
      // The channel's lit marks: red to one side and green to the other, each flashing to its own time.
      lamps(sim, add) {
        for (let i = 0; i < port.marks.length; i++) {
          const mark = port.marks[i]
          if ((((sim / 1000 + threshold(i, 1220) * 4) % 4) + 4) % 4 > 1.7) continue
          const [r, g, b] = mark.colour === 'red' ? [0.85, 0.1, 0.06] : mark.colour === 'green' ? [0.1, 0.8, 0.3] : [0.7, 0.7, 0.62]
          add(mark.at[0], waterLevel + 3.5, mark.at[1], 0, 3, 3, r, g, b)
        }
      },
    },
  ]

  return {
    streams,
    /** For tests and for the notes: the line ships keep to, the way to and from a berth, the day's calls and where a ship is. */
    main,
    routeOf,
    callsOn,
    each,
    escorted,
    keeps,
    fix: (call: Call, sim: number) => ({ ...fix(call, sim) }),
  }
}
export type ShipLife = ReturnType<typeof shipLife>
