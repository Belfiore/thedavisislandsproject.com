// How many trips of each kind are made at each hour, and from where to where.
//
// AN ILLUSTRATION, NOT A COUNT. The shape of the day is day-rhythm.ts's, a described and assumed pattern, and the
// numbers here are chosen so that the map reads as a living island. The owner looked at it on 2026-12-21 and asked for a
// busier one, with more cars and more going on, and again on 2026-12-23 for at least twice as many on foot and three times
// as many on bicycles (docs/atlas-fidelity-2-prompt.md, 5G).
//
// The trips are planned once, when the site is built (planner.ts), for the fullest there ever is of each kind; at any
// hour the map shows as large a share of each kind as that hour has (traffic.ts). Both ask here.
//
// Pure.
import { wallOf } from '../clock'
import { activity, lampsOn } from '../day-rhythm'
import { sunAt } from '../sky'
import { MINUTE, SECOND } from './schedule'

/**
 * The places trips are made to and from, in scene meters (x east, z south of the atlas's origin):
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
export type Place = keyof typeof places

/** How often a trip of each kind is made when the island is at its busiest, as one every so many seconds, and what share of those there are. A walk is made by a party, and not by one person. */
export const rates = {
  bridge: { every: 2.2 * SECOND, full: 0.7 },
  local: { every: 6 * SECOND, full: 0.6 },
  cart: { every: 9 * SECOND, full: 0.95 },
  foot: { every: 1.05 * SECOND, full: 0.95 },
  cycle: { every: 3.9 * SECOND, full: 0.95 },
  // Off the island. Cars along Bayshore that pass it by, each way, in the same hours' shape as the cars on the bridges;
  // how many of the cars that come and go use the ramps to Bayshore, and not the streets behind it; and the people and
  // the bicycles on the bay walk, the north bridge and the boulevard's bicycle lanes. No count for any of them is in the
  // repository: every one of these is a choice.
  bay: { every: 2.2 * SECOND, full: 0.5, ramp: 0.45 },
  bayFoot: { every: 2.6 * SECOND, full: 0.85 },
  bayCycle: { every: 8 * SECOND, full: 0.85 },
  // The Village's own, by the Village's hours and not the walkers'. People on its pavements: how far they walk, in meters,
  // and the level the Village keeps through the night (day-rhythm.ts, the night's base), at which its doors are shut and
  // nobody is strolling: people are numbered by what the hour adds to that.
  stroll: { every: 2.2 * SECOND, full: 0.6, shut: 0.05, least: 40, most: 200 },
  // Cars in its marked spaces: how often a space has its turn, and how long a car stands in it.
  park: { turn: 44 * MINUTE, least: 20 * MINUTE, most: 41 * MINUTE, full: 0.95 },
}
/** A golf cart's top speed, in meters a second: about 23 km/h. */
export const cartTop = 6.5
/** How long the round is after which the plan begins again, in seconds: 525 places of the timetables over the bridges, and in whole seconds. Who makes a trip, and whether anyone does, is another matter every time round. */
export const round = 1155

/** The hour of the island's clock, with its minutes as a fraction. */
export const hourOf = (ms: number) => {
  const wall = wallOf(ms)
  return wall.hour + wall.minute / 60
}
const step = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
const early = (hour: number) => 1 - step(7.5, 9.5, hour),
  late = (hour: number) => step(16, 18, hour)

/** Where cars that cross the bridges come from on the island, or go to. */
export const ends = ['home', 'village', 'hospital', 'south', 'marina'] as const
export type End = (typeof ends)[number]
/** Where cars and carts that stay on the island go. */
export const hubs = ['village', 'beach', 'yacht', 'marina'] as const
/** Where bicycles go. */
export const rides = ['trailTop', 'trailMid', 'trailFoot', 'beach', 'yacht', 'village'] as const
/** Where people walk to: these places, or round about where they live. */
export const walks = ['trailTop', 'trailMid', 'trailFoot', 'severn', 'beach', 'village', 'marina', 'riverwalk', 'hospital', 'round'] as const
export const sorts = ['walker', 'jogger', 'dog-walker'] as const
export type Afoot = (typeof sorts)[number]

/** What a stream of trips is made of: the names of its kinds, and how many of each set out in a second at a time. */
export type Demand = { kinds: string[]; want: (at: number) => number[] }
const shares = (weights: number[], all: number) => {
  let sum = 0
  for (const w of weights) sum += w
  return weights.map((w) => (sum > 0 ? (w * all) / sum : 0))
}
const crossing = (leaving: boolean): Demand => ({
  kinds: [...ends],
  want(at) {
    const pm = step(10, 14, hourOf(at))
    // Visitors leave a while after they came; staff arrive in the morning and leave in the evening.
    const then = leaving ? at - 40 * MINUTE : at
    return shares(
      [
        leaving ? 0.75 - 0.4 * pm : 0.35 + 0.4 * pm,
        0.9 * activity('village', then),
        0.8 * activity('hospital', at) * (leaving ? 0.7 + 0.6 * pm : 1.3 - 0.6 * pm),
        0.06 + 0.6 * activity('beachgoer', then),
        0.03 + 0.15 * activity('boat', then),
      ],
      (rates.bridge.full * activity('car', at) * 1000) / rates.bridge.every,
    )
  },
})
const about = (cart: boolean): Demand => ({
  kinds: [...hubs],
  want(at) {
    // Carts are for the daylight: a few are still out after dark.
    const all = cart ? (rates.cart.full * activity('cart', at) * (1 - 0.8 * lampsOn(sunAt(at).elevation)) * 1000) / rates.cart.every : (rates.local.full * activity('car', at) * 1000) / rates.local.every
    return shares([0.25 + activity('village', at), 0.2 + 1.2 * activity('beachgoer', at), 0.15 + 0.5 * activity('boat', at), 0.1 + 0.3 * activity('boat', at)], all)
  },
})
/** Of three who go on foot: who walks, who runs and who has a dog. Runners and dogs in the early morning, walkers through the day, some of each toward evening. */
const mixed = (hour: number) => [0.55, 0.12 + 0.45 * early(hour) + 0.12 * late(hour), 0.12 + 0.25 * early(hour) + 0.14 * late(hour)]
export const demand = {
  'cars arriving': crossing(false),
  'cars leaving': crossing(true),
  'cars about the island': about(false),
  'golf carts': about(true),
  /** By place, and whether they race: a line of racers keeps to the streets. */
  cyclists: {
    kinds: [false, true].flatMap((racing) => rides.map((r) => (racing ? 'race ' : 'ride ') + r)),
    want(at) {
      const beach = activity('beachgoer', at),
        village = activity('village', at)
      const w = [0.7, 0.5, 0.7, 0.4 + 1.4 * beach, 0.4, 0.3 + 0.6 * village]
      const all = (rates.cycle.full * activity('cyclist', at) * 1000) / rates.cycle.every
      return [...shares(w, all * 0.72), ...shares(w, all * 0.28)]
    },
  },
  'people on foot': {
    kinds: sorts.flatMap((sort) => walks.map((w) => sort + ' ' + w)),
    want(at) {
      const beach = activity('beachgoer', at),
        village = activity('village', at),
        hospital = activity('hospital', at)
      const all = (rates.foot.full * activity('walker', at) * 1000) / rates.foot.every
      const sort = shares(mixed(hourOf(at)), all)
      return sorts.flatMap((one, i) => {
        const jog = one === 'jogger'
        return shares([jog ? 0.8 : 0.45, jog ? 0.9 : 0.5, jog ? 0.7 : 0.45, 0.35 + 0.5 * beach, 0.2 + 1.6 * beach, jog ? 0.05 : 0.3 + 1.1 * village, 0.25, 0.3, jog ? 0.05 : 0.15 + 0.6 * hospital, jog ? 1.8 : 4], sort[i])
      })
    },
  },
  'people in the Village': {
    kinds: ['walker'],
    want: (at) => [(rates.stroll.full * Math.max(0, activity('village', at) - rates.stroll.shut) * 1000) / (1 - rates.stroll.shut) / rates.stroll.every],
  },
  'people on the bay walk': {
    kinds: [...sorts],
    want(at) {
      const hour = hourOf(at)
      // Fuller in the morning and toward evening than the rest of the walkers' day.
      return shares([0.5, 0.25 + 0.35 * early(hour) + 0.15 * late(hour), 0.1 + 0.15 * early(hour) + 0.08 * late(hour)], (rates.bayFoot.full * activity('walker', at) * (0.6 + 0.4 * Math.max(early(hour), late(hour))) * 1000) / rates.bayFoot.every)
    },
  },
  /** Along the boulevard each way in its bicycle lanes, and over the north bridge between the island and the bay walk. */
  'cyclists along Bayshore': {
    kinds: ['east', 'west', 'bridge'],
    want: (at) => shares([0.35, 0.3, 0.35], (rates.bayCycle.full * activity('cyclist', at) * 1000) / rates.bayCycle.every),
  },
} satisfies Record<string, Demand>
export type Named = keyof typeof demand
export const named = Object.keys(demand) as Named[]
/**
 * How many trips of each kind the plan has, in one round. Not every kind is at its fullest at the same hour, and a plan with
 * the most of every kind in it would be far too full: it has a fifth more in all than the busiest hour, shared out
 * among the kinds by the most there ever is of each. Looked at through a week in winter and a week in summer.
 */
export function planned(name: Named): number[] {
  const { kinds, want } = demand[name]
  const most = kinds.map(() => 0)
  let all = 0
  for (const from of [Date.UTC(2026, 11, 14, 5), Date.UTC(2026, 6, 13, 4)])
    for (let k = 0; k < 7 * 24 * 4; k++) {
      const now = want(from + k * 15 * MINUTE)
      now.forEach((v, i) => (most[i] = Math.max(most[i], v)))
      all = Math.max(all, now.reduce((a, b) => a + b, 0))
    }
  return shares(most, all * round * 1.2).map((v) => Math.max(1, Math.round(v)))
}
/** What share of the trips of each kind in the plan is made at a time: as many as are wanted, and where the plan has not enough of one kind, more of the others. */
export function odds(name: Named, inPlan: number[], at: number): number[] {
  const want = demand[name].want(at).map((v) => v * round)
  const out = want.map(() => 0)
  let left = want.reduce((a, b) => a + b, 0)
  const open = new Set(want.map((_, i) => i).filter((i) => inPlan[i] > 0 && want[i] > 0))
  while (left > 1e-9 && open.size) {
    let sum = 0
    for (const i of open) sum += want[i]
    const more = left / sum
    let full = false
    for (const i of open)
      if (want[i] * more >= inPlan[i]) {
        out[i] = 1
        left -= inPlan[i]
        open.delete(i)
        full = true
      }
    if (full) continue
    for (const i of open) out[i] = (want[i] * more) / inPlan[i]
    break
  }
  return out
}
