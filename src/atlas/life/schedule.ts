// How the things that move are scheduled: the clock they move on, the list a frame fills with
// what is about, and timetables, which turn "how busy is it at this hour" into trips that each
// begin and end at a fixed time.
//
// Everything here is a pure function of a time and a seed. A trip is worked out from the number
// of its place in a timetable, never from the frame before, so the same time gives the same
// island whether the clock ran there, was dragged there or was set there, forward or back.
//
// Pure: no three.js, no timers and no reading of the real time.
import { smooth } from '../sky'

export const SECOND = 1000,
  MINUTE = 60000

/** The models a mover is drawn with: the batches hold so many of each (batch.ts, models.ts). */
export type Model =
  | 'saloon'
  | 'tall'
  | 'pickup'
  | 'cart'
  | 'person'
  | 'child'
  | 'dog'
  | 'cyclist'
  | 'stroller'
  | 'trailer'
  | 'runabout-dry'
  | 'skiff-dry'
  | 'aeroplane'
  | 'helicopter'
  | 'rotor'
  | 'sloop'
  | 'sloop-sail'
  | 'racer'
  | 'racer-sail'
  | 'cruiser'
  | 'runabout'
  | 'skiff'
  | 'tender'
  | 'kayak'
  | 'dinghy'
  | 'liner'
  | 'freighter'
  | 'tanker'
  | 'tug'
  | 'barge'
  | 'police'

/** What a mover is, for counting and for tests: several kinds share a model. */
export type Sort = 'car' | 'parked' | 'cart' | 'walker' | 'jogger' | 'dog-walker' | 'cyclist' | 'boat' | 'sailboat' | 'kayak' | 'water-taxi' | 'anchored' | 'aeroplane' | 'helicopter' | 'cruise-ship' | 'ship' | 'tug' | 'police-boat'

/** One thing that is about at an instant: where it stands, how it is turned and what it looks like. */
export type Seen = {
  model: Model
  sort: Sort
  /** The trip it is on: the same number for the same trip at any time, for telling one mover from another. */
  id: number
  x: number
  y: number
  z: number
  /** Radians about the vertical: 0 faces east, a quarter turn north. */
  turn: number
  pitch: number
  roll: number
  /** Its size against its model's own: a boat is its model scaled to its length. */
  size: number
  r: number
  g: number
  b: number
  /** From 0, gone, to 1, there. */
  fade: number
  /** The height its shadow falls on. */
  floor: number
  /** Metres a second. */
  speed: number
  /** How much of the far view's enlargement it takes: 1 for a thing out in the open, 0 for one among things drawn at their true size. */
  grow: number
  /** The lights it shows after dark: none, a car's, a cart's, a boat's, an aircraft's or a ship's. A boat and a ship also leave a wake. */
  lights: 0 | 1 | 2 | 3 | 4 | 5
  /** True when it is something that can be seen only close to: a person, a dog. */
  small: boolean
  /** True for a thing that stands where it is for as long as it is there: a parked car. Once it has come, it asks for no frame. */
  still: boolean
  /** For a part carried on another thing, a rotor on its mast: how far above that thing's foot it sits, in metres at true size. Drawn larger, it rises with it. */
  above: number
  /** For one of several things that go as one, a barge and the tug pushing her: how far ahead of their middle it lies, in metres at true size. Drawn larger, it moves out with them. */
  ahead: number
  /** For a ship's escort, which keeps its own place by her: drawn larger, it grows by its own length where it is, not by hers. */
  own: boolean
  /** How the ground its shadow falls on rises ahead of it: 0 on the level. */
  slope: number
  // A person, a child, a dog or a cyclist, bent as it goes (figure.ts, companions.ts):
  /** What it is doing: a name of `acts`, or of an act given to islandLife() with its stream; for a dog 'trot', 'stand' or 'sit'. */
  act: string
  /** How far through that it is, 0 to 1 and round again. */
  phase: number
  /** What it wears, or a dog's coat: a row of its table of colors. */
  look: number
  /** Its build, from -1, slight, to 1, stout, and how large its head is for its body. */
  girth: number
  head: number
  /** For a cyclist, the bicycle: a row of its table of colors. And what the child in the seat behind wears, or -1 without one. */
  bike: number
  child: number
  /** For a dog on a lead, the hand that holds it: x, y and z. */
  lead: boolean
  hx: number
  hy: number
  hz: number
}

const blank = (): Seen => ({ model: 'saloon', sort: 'car', id: 0, x: 0, y: 0, z: 0, turn: 0, pitch: 0, roll: 0, size: 1, r: 1, g: 1, b: 1, fade: 1, floor: 0, speed: 0, grow: 1, lights: 0, small: false, still: false, above: 0, ahead: 0, own: false, slope: 0, act: 'stand', phase: 0, look: 0, girth: 0, head: 1, bike: 0, child: -1, lead: false, hx: 0, hy: 0, hz: 0 })

/** The list a frame fills. It is made once and written over, so a frame makes nothing. */
export type Census = {
  n: number
  items: Seen[]
  /** The next blank entry, or undefined when the list is full. */
  next(): Seen | undefined
  clear(): void
}
export function census(room: number): Census {
  const items = Array.from({ length: room }, blank)
  const list: Census = {
    n: 0,
    items,
    next() {
      if (list.n >= room) return undefined
      const one = items[list.n++]
      one.pitch = one.roll = 0
      one.size = one.fade = one.grow = 1
      one.lights = 0
      one.small = one.still = one.own = one.lead = false
      one.speed = one.above = one.ahead = one.slope = one.phase = one.look = one.girth = one.bike = 0
      one.head = 1
      one.child = -1
      one.act = 'stand'
      return one
    },
    clear() {
      list.n = 0
    },
  }
  return list
}

/** Something that puts movers on the list for a time. */
export type Stream = {
  name: string
  each(sim: number, out: Census): void
  /** Lights that stand where they are and are lit after dark: each is laid with `add`, as a glow is (batch.ts). */
  lamps?(sim: number, add: (x: number, y: number, z: number, turn: number, long: number, across: number, r: number, g: number, b: number) => void): void
}

export type Trip = {
  /** When it comes into being and when it is gone, in milliseconds of the movers' clock. */
  from: number
  to: number
}

/**
 * A trip that is settled on but not yet worked out: its route is laid only when it could be in being.
 * `within` is how far from its place's time it can begin or end at the most, in milliseconds.
 */
export type Later<T extends Trip> = { within: number; trip: () => T | undefined }
const later = <T extends Trip>(one: T | Later<T>): one is Later<T> => 'within' in one

/**
 * A timetable: one place every `every` milliseconds, each of which holds a trip or nothing.
 * `make(n)` says what place `n` holds; it must be a pure function of `n`. A trip may begin up to
 * `before` ahead of its place's time and end up to `after` behind it. It may be given as a trip to be
 * worked out later: when the time is set anew, only those that can be about by then are, and one that
 * turns out to last longer than it said is not made. What `make` returned is
 * kept for the last few hundred places asked about, so a frame that follows another works
 * nothing out twice. Most of the places in reach of a time hold nothing, or a trip that is over or
 * is yet to come: the few that can be in being are listed once, and the list serves until a place
 * comes into reach or goes out of it.
 */
export function timetable<T extends Trip>(every: number, before: number, after: number, make: (n: number, at: number) => T | Later<T> | undefined) {
  const room = 1024
  if ((before + after) / every > room - 2) throw new Error('A timetable looks farther than it remembers')
  const kept: (T | Later<T> | undefined)[] = new Array(room).fill(undefined)
  const worked = (n: number, one: T | Later<T> | undefined): T | undefined => {
    if (!one || !later(one)) return one
    const trip = one.trip()
    return trip && trip.from >= n * every - one.within && trip.to <= n * every + one.within ? trip : undefined
  }
  const which = new Float64Array(room).fill(NaN)
  const live: T[] = [],
    places: number[] = []
  let from = NaN,
    to = NaN
  return {
    every,
    /** Calls `visit` for every trip in being at a time. */
    each(sim: number, visit: (trip: T, n: number) => void) {
      const first = Math.ceil((sim - after) / every),
        last = Math.floor((sim + before) / every)
      if (first !== from || last !== to) {
        from = first
        to = last
        live.length = places.length = 0
        // The times for which these stay the first place and the last, and a little over.
        const soonest = Math.max((first - 1) * every + after, last * every - before) - 1,
          latest = Math.min(first * every + after, (last + 1) * every - before) + 1
        for (let n = first; n <= last; n++) {
          const at = ((n % room) + room) % room
          if (which[at] !== n) {
            which[at] = n
            kept[at] = make(n, n * every)
          }
          const one = kept[at]
          if (one && later(one)) {
            if (n * every + one.within <= soonest || n * every - one.within > latest) continue
            kept[at] = worked(n, one)
          }
          const trip = kept[at] as T | undefined
          if (!trip || trip.to <= soonest || trip.from > latest) continue
          live.push(trip)
          places.push(n)
        }
      }
      for (let i = 0; i < live.length; i++) if (sim >= live[i].from && sim < live[i].to) visit(live[i], places[i])
    },
    /** The trip a place holds, for tests. */
    at: (n: number) => worked(n, make(n, n * every)),
  }
}

/** How much of a trip is there near its two ends: it comes in over `rise` milliseconds and goes over `fall`. */
export const ends = (trip: Trip, sim: number, rise: number, fall: number) => smooth(0, 1, Math.min((sim - trip.from) / Math.max(1, rise), (trip.to - sim) / Math.max(1, fall)))

/** How long a held time is played for before it starts again. */
export const replay = 30 * MINUTE
/** A move of the movers' clock longer than this is a jump, not the passing of time. */
export const leap = 2 * SECOND
/** How long the movers take to come back to full after a jump, and how much of them is there meanwhile. */
export const settle = 600,
  faint = 0.3

/**
 * The clock the movers run on (DECISIONS.md).
 *
 * Followed live, it is the atlas's own time, so the movers are where the real hour puts them.
 * Held at a chosen time, the light and the hour stay where they were put and the movers carry
 * on: their clock runs on from the held time by the time each frame took, and after `replay` it
 * starts again from the held time, so a held hour is always that hour and never drifts into the
 * next. Set again, by a slider or a link, it starts from the new time. Where nothing may move
 * (reduced motion, a slow machine, the lowest level) it does not run on: the movers stand where
 * the chosen time puts them.
 */
/** The longest step the movers' clock takes in one frame, in milliseconds: a hitch does not throw everything forward. */
export const stride = 250

export function simClock() {
  let held = NaN,
    run = 0,
    then = NaN,
    last = NaN,
    jumped = -Infinity
  return {
    /**
     * The movers' time for a frame. `at` is the atlas's time, `live` whether it follows the real
     * time, `moving` whether things may move in this frame, and `now` the frame's own time.
     * `most` is the longest step this frame may take: the stride, unless nothing that moves was
     * in sight on the last look, in which case the clock follows the time the look took.
     */
    step(at: number, live: boolean, moving: boolean, now: number, most = stride) {
      const gap = Number.isFinite(then) ? Math.max(0, now - then) : 0
      if (live) {
        held = NaN
        run = 0
      } else if (at !== held) {
        held = at
        run = 0
      } else if (moving && Number.isFinite(then)) run = (run + Math.min(most, gap)) % replay
      then = now
      const sim = at + run
      // A catch-up while nothing is in sight is not a jump: nothing was there to be seen leaping.
      if (most <= stride && !(Math.abs(sim - last) <= leap)) jumped = now
      last = sim
      return sim
    },
    /** How much of the movers is there: less for a moment after their clock jumps, so nothing is seen to leap. */
    arrive: (moving: boolean, now: number) => (moving ? faint + (1 - faint) * smooth(0, settle, now - jumped) : 1),
    /** How far the movers' clock has run on from a held time, in milliseconds. */
    get run() {
      return run
    },
  }
}

/** One of a list, by a number from 0 up to 1. */
export const pick = <T>(list: readonly T[], share: number): T => list[Math.min(list.length - 1, Math.floor(share * list.length))]

/** One of a list by weight, by a number from 0 up to 1: the index, or -1 when every weight is nothing. */
export function weighted(weights: readonly number[], share: number): number {
  let sum = 0
  for (const w of weights) sum += Math.max(0, w)
  if (!(sum > 0)) return -1
  let left = share * sum
  for (let i = 0; i < weights.length; i++) {
    left -= Math.max(0, weights[i])
    if (left < 0) return i
  }
  return weights.length - 1
}
