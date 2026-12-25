// Who is out on foot and on bicycles: who goes with whom, what they wear and how they go.
//
// A walk is made by a party: someone alone, two abreast, a family with a child by the hand, a stroller
// and whoever pushes it, runners, someone with a dog or two on leads. A party has one line and one pace
// (traffic.ts), and each of its people a place in it, so many meters ahead of its middle and to the
// right: they set each foot down at the same moment as the others and never drift apart. A ride is
// made by one cyclist, by two, or by a line of racers close behind one another.
//
// Every one of them is made up from the number of the trip. None is a record of anyone.
//
// Pure: no clock, no drawing.
import { threshold } from '../day-rhythm'
import { place, type Path, type Pose } from '../paths'
import { bikeOf, coatOf, dogStride } from './companions'
import { childHead, dress, leadHand, strides, strollerAt, type Wear } from './figure'
import type { Body } from './plan'
import type { Census, Sort } from './schedule'

/** Someone of a party. `ahead` and `across` are where they go in it; `act` what they do while they go, and `still` while they stand. */
export type Member = { child: boolean; act: string; still: string; look: number; size: number; girth: number; head: number; ahead: number; across: number; /** Where in his stride he is when the party sets out. */ beat: number }
export type Dog = { coat: number; size: number; ahead: number; across: number; /** Whose hand holds the lead. */ by: number }
export type Party = { sort: Sort; /** Meters a second. */ pace: number; members: Member[]; dogs: Dog[]; stroller?: { by: number; r: number; g: number; b: number }; body: Body }

/** What the hour and the place have people wear. */
export type Setting = { evening: boolean; beach: boolean; hospital: boolean }
/** The hoods of strollers, in linear light as all that is drawn is. */
const hoods: [number, number, number][] = [
  [0.022, 0.033, 0.073],
  [0.214, 0.022, 0.017],
  [0.040, 0.095, 0.073],
  [0.147, 0.147, 0.163],
  [0.342, 0.233, 0.107],
]

const plainly: Setting = { evening: false, beach: false, hospital: false }
/** A party by its number: the same for the same number. `n` says who is in it and how they go, and `time` how they look: the same party of the plan is other people every time it comes round. */
export function party(n: number, sort: 'walker' | 'jogger' | 'dog-walker', { evening, beach, hospital }: Setting = plainly, time = 0): Party {
  const t = (k: number) => threshold(n, 400 + k)
  const looks = (k: number) => threshold(n + time * 7919, 400 + k)
  const members: Member[] = []
  const wear = (k: number): Wear => (sort === 'jogger' ? 'runner' : hospital && looks(k + 20) < 0.7 ? 'scrubs' : beach && looks(k + 20) < 0.6 ? 'beach' : evening && looks(k + 20) < 0.6 ? 'evening' : looks(k + 20) < 0.12 ? 'runner' : 'day')
  const grown = (ahead: number, across: number, act: string, still = 'stand') => {
    const k = members.length
    const size = 0.92 + 0.13 * t(k * 5 + 1)
    members.push({ child: false, act, still, look: dress(wear(k), looks(k * 5 + 2)), size, girth: Math.max(-1, Math.min(1, (looks(k * 5 + 3) + looks(k * 5 + 4) - 1) * 1.6)) * (sort === 'jogger' ? 0.4 : 1), head: 1, ahead, across, beat: t(k * 5 + 5) })
    return k
  }
  const child = (ahead: number, across: number, act: string, size: number) => {
    const k = members.length
    members.push({ child: true, act, still: 'stand', look: dress('child', looks(k * 5 + 2)), size, girth: 0, head: childHead(size), ahead, across, beat: t(k * 5 + 5) })
    return k
  }
  const dogs: Dog[] = []
  let stroller: Party['stroller']
  let pace = 1.2 + 0.22 * t(0)
  const kind = t(50)
  if (sort === 'jogger') {
    pace = 2.55 + 0.75 * t(0)
    grown(0, kind < 0.24 ? -0.36 : 0, 'run')
    if (kind < 0.24) grown(-0.15, 0.36, 'run')
    if (kind > 0.93) dogs.push({ coat: coatOf(looks(51)), size: 0.95 + 0.2 * t(52), ahead: 0.9, across: 0.42, by: 0 })
  } else if (sort === 'dog-walker') {
    pace = 1.1 + 0.2 * t(0)
    const two = kind < 0.2
    grown(0, two ? 0.31 : 0, 'lead')
    if (two) grown(0.05, -0.31, 'walk')
    // Trotting a little ahead, on the side of the hand that holds the lead.
    const size = 0.55 + 0.6 * t(52)
    dogs.push({ coat: coatOf(looks(51)), size, ahead: 0.75 + 0.5 * t(53), across: (two ? 0.31 : 0) + 0.3, by: 0 })
    if (kind > 0.86) dogs.push({ coat: coatOf(looks(54)), size: size * (0.75 + 0.3 * t(55)), ahead: dogs[0].ahead + 0.12, across: dogs[0].across - 0.36, by: 0 })
  } else if (kind < 0.4) grown(0, 0, t(56) < 0.14 ? 'phone' : t(56) < 0.3 ? 'carry' : 'walk')
  else if (kind < 0.67) {
    grown(0, -0.31, 'walk')
    grown(-0.06, 0.31, 'walk')
  } else if (kind < 0.8) {
    // A child by the hand, and as often as not a second grown-up on its other side.
    const size = 0.58 + 0.14 * t(57)
    pace = 0.95 + 0.12 * t(0)
    if (t(58) < 0.45) {
      grown(0, -0.5, 'handR')
      child(0, 0, 'reachL', size)
      grown(-0.05, 0.5, 'walk')
    } else {
      grown(0, -0.24, 'handR')
      child(0, 0.26, 'reachL', size)
      if (t(58) > 0.8) child(1.05, 0.05, 'walk', 0.68 + 0.12 * t(59))
    }
  } else if (kind < 0.92) {
    pace = 1.08 + 0.16 * t(0)
    const two = t(58) < 0.4
    const by = grown(0, two ? -0.33 : 0, 'push', 'push')
    if (two) grown(0, 0.36, 'walk')
    const [r, g, b] = hoods[Math.floor(looks(57) * hoods.length)]
    stroller = { by, r, g, b }
  } else {
    // Three or four friends, two and two.
    grown(0.45, -0.31, 'walk')
    grown(0.45, 0.31, 'walk')
    grown(-0.65, t(58) < 0.5 ? -0.31 : 0.05, 'walk')
    if (t(58) < 0.5) grown(-0.62, 0.31, 'walk')
  }
  const all = [...members.map((m) => [m.ahead + 0.25, m.ahead - 0.25, Math.abs(m.across) + 0.2]), ...dogs.map((d) => [d.ahead + 0.45 * d.size, d.ahead - 0.4, Math.abs(d.across) + 0.12]), ...(stroller ? [[strollerAt + 0.55, 0, 0.3]] : [])]
  return { sort, pace, members, dogs, stroller, body: { front: Math.max(...all.map((a) => a[0])), back: Math.max(0.25, -Math.min(...all.map((a) => a[1]))), half: Math.max(...all.map((a) => a[2])), kind: 2 } }
}

const P: Pose = { x: 0, y: 0, z: 0, turn: 0, slope: 0 }
/** A place so far along a path, which goes on straight beyond its two ends, and so far to the right of it. */
function beside(path: Path, d: number, across: number) {
  place(path, d, P, 1)
  const over = d < 0 ? d : d > path.length ? d - path.length : 0
  const c = Math.cos(P.turn),
    s = Math.sin(P.turn)
  P.x += c * over + s * across
  P.z += -s * over + c * across
  P.y += P.slope * over
}
export type Walking = { path: Path; /** Meters along it. */ d: number; /** Meters a second. */ speed: number; fade: number; id: number }

/** Puts a party on the list. */
export function showParty(who: Party, { path, d, speed, fade, id }: Walking, out: Census) {
  const { members, dogs, stroller } = who
  const still = speed < 0.15
  for (let i = 0; i < members.length; i++) {
    const m = members[i]
    const seen = out.next()
    if (!seen) return
    beside(path, d + m.ahead, m.across)
    seen.model = m.child ? 'child' : 'person'
    seen.sort = who.sort
    seen.id = id
    seen.x = P.x
    seen.y = P.y
    seen.z = P.z
    seen.turn = P.turn
    seen.size = m.size
    seen.act = still ? m.still : m.act
    // Someone smaller takes more steps for the same way.
    seen.phase = still ? m.beat : d / ((strides[m.act] ?? 1.28) * m.size) + (m.act === 'handR' || m.act === 'reachL' ? 0 : m.beat)
    seen.look = m.look
    seen.girth = m.girth
    seen.head = m.head
    seen.fade = fade
    seen.floor = P.y - 0.03
    seen.slope = P.slope
    seen.speed = speed
    seen.small = true
    const [x, y, z, turn] = [P.x, P.y, P.z, P.turn]
    for (const dog of dogs) {
      if (dog.by !== i) continue
      const one = out.next()
      if (!one) return
      beside(path, d + dog.ahead, dog.across)
      one.model = 'dog'
      one.sort = 'dog-walker'
      one.id = id
      one.x = P.x
      one.y = P.y
      one.z = P.z
      one.turn = P.turn
      one.size = dog.size
      one.act = still ? (dog.size > 0.9 ? 'sit' : 'stand') : 'trot'
      one.phase = d / (dogStride * dog.size)
      one.look = dog.coat
      one.fade = fade
      one.floor = P.y - 0.03
      one.slope = P.slope
      one.speed = speed
      one.small = true
      const c = Math.cos(turn),
        s = Math.sin(turn)
      one.lead = true
      one.hx = x + (c * leadHand[0] + s * leadHand[2]) * m.size
      one.hy = y + leadHand[1] * m.size
      one.hz = z + (-s * leadHand[0] + c * leadHand[2]) * m.size
    }
    if (stroller?.by === i) {
      const one = out.next()
      if (!one) return
      beside(path, d + m.ahead + strollerAt * m.size, m.across)
      one.model = 'stroller'
      one.sort = who.sort
      one.id = id
      one.x = P.x
      one.y = P.y
      one.z = P.z
      one.turn = P.turn
      one.r = stroller.r
      one.g = stroller.g
      one.b = stroller.b
      one.fade = fade
      one.floor = P.y - 0.03
      one.slope = P.slope
      one.pitch = Math.atan(P.slope)
      one.speed = speed
      one.small = true
    }
  }
}

/** A cyclist, or several of them one behind another. */
export type Riders = { racing: boolean; pace: number; riders: { bike: number; look: number; size: number; girth: number; child: number; beat: number }[]; body: Body }
/** A ride by its number, of racers or not: left out, some are. `time` is for how they look, as for a party. */
export function riders(n: number, race?: boolean, time = 0): Riders {
  const t = (k: number) => threshold(n, 500 + k)
  const looks = (k: number) => threshold(n + time * 7919, 500 + k)
  const racing = race ?? t(0) < 0.4
  const kind = racing ? 'racer' : (['cruiser', 'plain', 'electric', 'seat'] as const)[t(1) < 0.42 ? 0 : t(1) < 0.72 ? 1 : t(1) < 0.88 ? 2 : 3]
  const count = racing ? 2 + Math.floor(t(2) * 5) : t(2) < 0.3 ? 2 : 1
  const pace = racing ? 8.4 + 1.2 * t(3) : kind === 'electric' ? 6 + 0.8 * t(3) : kind === 'plain' ? 4.8 + 0.8 * t(3) : 4 + 0.7 * t(3)
  const gap = racing ? 2.35 / pace : (2.9 + t(4)) / pace
  return {
    racing,
    pace,
    riders: Array.from({ length: count }, (_, i) => {
      const own = i && !racing ? (t(10 + i) < 0.6 ? 'cruiser' : 'plain') : kind
      return { bike: bikeOf(own, looks(20 + i)), look: dress(racing ? 'racer' : 'rider', looks(30 + i)), size: 0.94 + 0.1 * t(40 + i), girth: racing ? -0.2 : looks(50 + i) - 0.5, child: own === 'seat' ? dress('child', looks(60)) : -1, beat: t(70 + i) }
    }),
    body: { front: 0.9, back: 0.9, half: 0.34, kind: 1, ...(count > 1 ? { train: { n: count - 1, gap } } : {}) },
  }
}
/** Puts one rider on the list, where `at` has him. */
export function showRider(who: Riders, i: number, at: { x: number; y: number; z: number; turn: number; slope: number; d: number }, speed: number, fade: number, id: number, out: Census) {
  const seen = out.next()
  if (!seen) return
  const r = who.riders[i]
  seen.model = 'cyclist'
  seen.sort = 'cyclist'
  seen.id = id
  seen.x = at.x
  seen.y = at.y
  seen.z = at.z
  seen.turn = at.turn
  seen.pitch = Math.atan(at.slope)
  seen.act = who.racing ? 'race' : 'ride'
  seen.phase = at.d / (strides[seen.act] ?? 4.6) + r.beat
  seen.look = r.look
  seen.bike = r.bike
  seen.child = r.child
  seen.size = r.size
  seen.girth = r.girth
  seen.fade = fade
  seen.floor = at.y - 0.03
  seen.slope = at.slope
  seen.speed = speed
}
