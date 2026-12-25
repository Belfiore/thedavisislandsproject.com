// The island's day: how busy each kind of thing is by the hour, on a weekday and at a weekend.
// Pure data and pure functions of a time and a fixed seed. Nothing here draws, keeps time or
// remembers a frame, so the same time gives the same island, and going back an hour is as good
// as going forward.
//
// NOTHING HERE IS A COUNT OR A MEASUREMENT. No traffic count, pedestrian count, marina log or
// lighting survey of Davis Islands is in this repository. Every level is a share from 0 to 1
// chosen to draw a described or assumed pattern, and every pattern says which it is:
//
//   'from research'         a source outside this file supports the pattern
//   'described by Seb'      the owner described it; a described pattern, not a measured count
//   'plausible assumption'  nobody described or measured it; it is what such a place usually does
//
// The same list, with the same names and bases, is in docs/3d-atlas-animation-research.md, and
// tests/day-rhythm.test.ts fails if the two disagree.
//
// Map life (src/atlas/life) draws moving cars, carts, people, boats and aircraft from these
// levels: how many are about at an hour follows `activity()`, and when a docked boat leaves and
// comes home follows `boatTrip()`. What is applied to things that stand still is at the foot of
// the file: which windows are lit, whether the lamps are on, and whether a docked boat is at
// its dock or away.
import { dayNumber, instantOf, shiftDays, wallOf } from './clock'
import { clamp, roomsOn, smooth, sunAt } from './sky'
import { sunDay } from './sun-times'

export type Basis = 'from research' | 'described by Seb' | 'plausible assumption'

/** The line the About page explains it with. The map's own help says the same in fewer words. */
export const illustrative =
  'Movement, time-of-day activity and night lights are illustrative: the cars, boats, people and aircraft show plausible activity on today’s roads and waterways from described and assumed daily patterns, not counts, logs, a schedule or live tracking.'

/** The kinds of thing whose numbers would follow the hour. */
export const kinds = ['walker', 'car', 'village', 'hospital', 'boat', 'cart', 'cyclist', 'crew', 'beachgoer', 'anchored', 'helicopter', 'tour', 'court', 'field', 'playground', 'pool', 'dogs', 'waterside', 'garden'] as const
export type Kind = (typeof kinds)[number]
/** What each kind stands for. */
export const kindNotes: Record<Kind, string> = {
  walker: 'People on foot on the Davis Island Trail, Severn Avenue and the residential streets, over the north bridge and on the walk along Bayshore Boulevard: joggers, dog walkers, residents out walking.',
  car: 'Cars on the two bridges and Bayshore Boulevard where they land, on Davis Boulevard and on the island streets.',
  village: 'Cars and people in the Village on East Davis Boulevard.',
  hospital: 'Traffic to and from Tampa General, on the hospital loop.',
  boat: 'Boats under way from the marinas, the yacht club and the Seaplane Basin ramp, and boats passing the island, small motor boats among them under the two bridges.',
  cart: 'Golf carts, on island roads only and never on the bridges.',
  cyclist: 'Cyclists on the island streets and the trail, on the walks of the north bridge and along Bayshore Boulevard.',
  crew: 'Construction crews and trucks, only where the scene already shows construction or data supports it.',
  beachgoer: 'People, cars, carts and cyclists heading down Severn Avenue to Davis Islands Beach and the south tip.',
  anchored: 'Boats anchored off the south tip.',
  helicopter: 'Helicopters landing on Tampa General’s rooftop pads and leaving again.',
  tour: 'Helicopter tours round the island from Peter O. Knight Airport toward sunset.',
  court: 'People playing on the tennis courts and the basketball court.',
  field: 'Practices on the ball fields, with those who watch them.',
  playground: 'Children on a playground, and who came with them.',
  pool: 'Swimmers and people on the loungers at the Roy Jenkins Pool and the yacht club’s pool.',
  dogs: 'Dogs and their owners on the dog beach and in the dog runs.',
  waterside: 'People on the docks, at the marina, at the boat ramp, fishing from the seawall, on benches and at picnic tables.',
  garden: 'Gardeners, and people by their cars.',
}

type Days = 'every' | 'weekday' | 'weekend'
/**
 * A rise in one kind's activity. `from` and `to` are minutes: after midnight on the island's
 * clock, or, with `anchor: 'sunset'`, after that date's computed sunset (negative is before).
 * The rise eases in over `ramp` minutes after `from` and out over `ramp` minutes before `to`.
 */
export type Bump = { kind: Kind; days: Days; from: number; to: number; ramp: number; level: number; anchor?: 'sunset' }

export type Pattern = {
  key: string
  name: string
  /** As the owner's brief assigns it. */
  basis: Basis
  /** A second basis the brief gives for the same pattern, or for a part of it. */
  also?: { basis: Basis; of: string }
  /** True where the brief gives the pattern no basis: it is then held as the weakest of the three. */
  unstated?: true
  /** What the pattern is, in plain words. */
  note: string
  /** What it would drive on the map. */
  drives: string
  /** Whether anything on the map follows it today. */
  applied: 'applied today' | 'data only' | 'not drawn'
  /** A rule the pattern carries that is not a level. */
  rule?: string
  /** The level a kind keeps all day and night because of this pattern. */
  base?: Partial<Record<Kind, number>>
  bumps: Bump[]
}

const h = (hour: number, minute = 0) => hour * 60 + minute

/**
 * The schedule. The hours and levels are the atlas's own choices to draw each pattern; where a
 * pattern is 'described by Seb' the description is his and the numbers are still a choice.
 */
export const patterns: Pattern[] = [
  {
    key: 'early-morning',
    name: 'Early morning',
    basis: 'plausible assumption',
    note: 'Joggers and dog walkers on the Davis Island Trail and Severn Avenue, and on the walk along Bayshore Boulevard, which is fuller now and toward evening than in the middle of the day. That walk’s share is the atlas’s own choice: no count of people there is in this repository. Boats leaving the marinas and the Seaplane Basin ramp, more of them at a weekend.',
    drives: 'Walkers on the trail, Severn Avenue, the north bridge and the Bayshore walk; boats leaving their docks and the ramp.',
    applied: 'applied today',
    bumps: [
      { kind: 'walker', days: 'every', from: h(5, 30), to: h(8, 45), ramp: 45, level: 0.5 },
      { kind: 'cyclist', days: 'every', from: h(5, 45), to: h(8, 30), ramp: 45, level: 0.3 },
      { kind: 'boat', days: 'weekday', from: h(5, 45), to: h(9, 45), ramp: 50, level: 0.25 },
      { kind: 'boat', days: 'weekend', from: h(5, 45), to: h(10, 15), ramp: 50, level: 0.45 },
    ],
  },
  {
    key: 'weekday-traffic',
    name: 'Weekday traffic',
    basis: 'described by Seb',
    also: { basis: 'plausible assumption', of: 'the levels, and the hospital’s share of the morning' },
    note: 'Cars on the bridges and Davis Boulevard on a weekday, in the shape the owner’s brief of 2026-12-20 gives for a count on Davis Boulevard: quiet from about 2 to 5 AM, a morning peak around 7:15 AM, midday at about 60 to 70 percent of the evening peak, an evening peak from about 4 to 6 PM, activity continuing to about 8 PM, and quieter after about 9 PM. The count itself is not in this repository and was not read: the shape is as described, the levels are the atlas’s choice, and nothing here counts vehicles. The cars that go by on Bayshore Boulevard without coming to the island keep the same hours. No count for Bayshore is in this repository: how many cars it has here, and how many of the island’s take it, are illustrative. No school bus or school drop-off is drawn.',
    drives: 'Cars on the bridges, Bayshore Boulevard, Davis Boulevard, the island streets and the hospital loop on a weekday.',
    applied: 'applied today',
    bumps: [
      { kind: 'car', days: 'weekday', from: h(5, 0), to: h(21, 0), ramp: 90, level: 0.55 },
      { kind: 'car', days: 'weekday', from: h(6, 15), to: h(8, 15), ramp: 60, level: 0.6 },
      { kind: 'car', days: 'weekday', from: h(15, 0), to: h(19, 0), ramp: 60, level: 0.8 },
      { kind: 'hospital', days: 'weekday', from: h(6, 15), to: h(9, 15), ramp: 45, level: 0.55 },
    ],
  },
  {
    key: 'lunch',
    name: 'Lunch',
    basis: 'described by Seb',
    note: 'More cars in the Village, and more traffic heading to Tampa General than to houses. Some visitors come to the island only for lunch and leave afterward. A described pattern, not a measured count.',
    drives: 'Cars and people in the Village; traffic on the hospital loop; visitors arriving over the bridges and leaving after.',
    applied: 'applied today',
    bumps: [
      { kind: 'village', days: 'every', from: h(11, 0), to: h(14, 15), ramp: 40, level: 0.85 },
      { kind: 'hospital', days: 'every', from: h(11, 15), to: h(14, 0), ramp: 40, level: 0.5 },
      { kind: 'car', days: 'every', from: h(11, 0), to: h(14, 15), ramp: 40, level: 0.15 },
    ],
  },
  {
    key: 'working-hours',
    name: 'Working hours',
    basis: 'plausible assumption',
    note: 'Construction crews and trucks only where the scene already shows construction or data supports it; otherwise few and generic. No building is added and no lot is changed. Today’s scene marks no cleared or rebuilding lot, so no crew or truck is drawn.',
    drives: 'Nothing today. It would drive a few crews and trucks on a weekday at a lot the scene marks as under construction.',
    applied: 'data only',
    rule: 'Crews appear only where the scene already shows construction or data supports it. Never add buildings or change lots.',
    bumps: [{ kind: 'crew', days: 'weekday', from: h(7, 0), to: h(16, 30), ramp: 45, level: 0.35 }],
  },
  {
    key: 'older-residents',
    name: 'Older residents',
    basis: 'described by Seb',
    also: { basis: 'plausible assumption', of: 'the timing: out walking in the morning and the late afternoon' },
    note: 'At home for parts of the day and out walking at others. The pattern is as described; the hours, mid-morning and late afternoon, are an assumption.',
    drives: 'Walkers on the residential streets in the mid-morning and the late afternoon.',
    applied: 'applied today',
    bumps: [
      { kind: 'walker', days: 'every', from: h(8, 30), to: h(10, 45), ramp: 40, level: 0.4 },
      { kind: 'walker', days: 'every', from: h(15, 45), to: h(17, 45), ramp: 40, level: 0.4 },
    ],
  },
  {
    key: 'afternoon',
    name: 'Afternoon',
    basis: 'plausible assumption',
    unstated: true,
    note: 'Marina and yacht club activity, more of it at a weekend. Golf carts on island roads.',
    drives: 'Boats leaving and returning to the marinas and the yacht club; golf carts on island roads.',
    applied: 'applied today',
    rule: 'Golf carts keep to island roads and are never drawn on the bridges.',
    bumps: [
      { kind: 'boat', days: 'weekday', from: h(12, 45), to: h(17, 30), ramp: 50, level: 0.3 },
      { kind: 'boat', days: 'weekend', from: h(12, 15), to: h(17, 45), ramp: 50, level: 0.6 },
      { kind: 'cart', days: 'every', from: h(12, 30), to: h(18, 0), ramp: 60, level: 0.4 },
    ],
  },
  {
    key: 'cruise-departures',
    name: 'Cruise departures',
    basis: 'plausible assumption',
    unstated: true,
    note: 'Cruise ships leaving in the afternoon, around 3 to 4 PM as the brief states it: one casts off at 3:50 PM every day, another at 3:30 PM on the days two or more call, and a third at 3:10 PM on the days three do, Saturday and Sunday. Each is turned in the basin at the head of Sparkman Channel and goes down Sparkman Channel and Cut D to the open bay, escorted the whole way by a tug and a police boat, and is gone off the map about half an hour after casting off. No sailing schedule was read: the hours, how many call on each day of the week, the berths and the ships are the atlas’s choices, and no ship is a line’s.',
    drives: 'Cruise ships leaving the terminals on Ybor Channel and the turning channel, turned in the basin and away down the ship channel east of Davis Islands (life/shipping.ts).',
    applied: 'applied today',
    rule: 'A large ship keeps to the middle of the dredged channel on NOAA’s chart and is turned only in the basin. None is ever drawn in Seddon or Garrison Channel.',
    bumps: [],
  },
  {
    key: 'cruise-arrivals',
    name: 'Cruise arrivals',
    basis: 'plausible assumption',
    unstated: true,
    note: 'Cruise ships coming in in the early morning and alongside around 7 AM, as the brief states it: at 7:05 AM every day, at 6:40 AM on the days two or more call and at 6:15 AM on the days three do. Each comes up the ship channel from about half past five, is turned in the basin, and is brought stern first up Ybor Channel to a terminal there or eased across to the berth on the turning channel, where she lies through the day. No arrival schedule was read; the hours are the atlas’s choices.',
    drives: 'Cruise ships coming up the ship channel before and after dawn, turning in the basin and lying at the terminals through the day.',
    applied: 'applied today',
    bumps: [],
  },
  {
    key: 'port-traffic',
    name: 'Port traffic',
    basis: 'plausible assumption',
    unstated: true,
    note: 'Cargo ships, tankers, barges and tugboats, as the brief lists them for the port: a freighter at a berth on Hookers Point most other days, alongside at 10:20 AM and away at 12:40 PM the next day; a tanker on the days between, alongside at 8:10 PM and away at 6:20 PM the next day; and on most days a barge pushed by her tug, alongside at 8:35 AM and away at 1:50 PM. Each comes up the cut, is turned in the basin and comes back down to her berth bow first. The day is laid out so that no two ships are under way in the cut at once going opposite ways. No port schedule was read, and the berths are the atlas’s own placing against the charted wall.',
    drives: 'A freighter, a tanker and a barge with her tug coming and going in the ship channel and lying at berths on Hookers Point.',
    applied: 'applied today',
    bumps: [],
  },
  {
    key: 'sunset',
    name: 'Sunset',
    basis: 'from research',
    also: { basis: 'described by Seb', of: 'the same pattern' },
    note: 'More people, cars, carts and cyclists heading down Severn Avenue to Davis Islands Beach and the south tip, with boats anchored offshore. Tied to the computed sunset for the date, not to a clock time.',
    drives: 'People and vehicles toward the beach and the south tip; boats at anchor off the south tip.',
    applied: 'applied today',
    bumps: [
      { kind: 'beachgoer', days: 'every', anchor: 'sunset', from: -85, to: 30, ramp: 35, level: 0.9 },
      { kind: 'anchored', days: 'every', anchor: 'sunset', from: -110, to: 40, ramp: 35, level: 0.7 },
    ],
  },
  {
    key: 'sunset-tours',
    name: 'Sunset helicopter tours',
    basis: 'described by Seb',
    also: { basis: 'plausible assumption', of: 'the hours, the route, how many there are and where at the airport they lift from' },
    note: 'Helicopter tours from Peter O. Knight Airport toward sunset, as the owner asked on 2026-12-21: up from the airport, once round the island off its shore, and down again. No operator, timetable or route was read. The window about the computed sunset, a tour every few minutes, the way round and the apron they lift from are the atlas’s choices, and the helicopter is generic.',
    drives: 'Helicopters lifting from an apron at the airport, flying once round the island and landing again, through the hour and a half before sunset and a little after it.',
    applied: 'applied today',
    bumps: [{ kind: 'tour', days: 'every', anchor: 'sunset', from: -100, to: 30, ramp: 40, level: 0.9 }],
  },
  {
    key: 'evening',
    name: 'Evening',
    basis: 'plausible assumption',
    note: 'Dinner traffic in the Village, then quieter.',
    drives: 'Cars and people in the Village in the early evening; lit shopfronts.',
    applied: 'applied today',
    bumps: [
      { kind: 'village', days: 'every', from: h(17, 15), to: h(21, 15), ramp: 50, level: 0.7 },
      { kind: 'car', days: 'weekend', from: h(16, 30), to: h(19, 30), ramp: 50, level: 0.3 },
    ],
  },
  {
    key: 'night',
    name: 'Night',
    basis: 'plausible assumption',
    note: 'At 9 PM, for example: few cars, few people, and mostly still boats at the marinas and docks.',
    drives: 'The low level every kind keeps when no other pattern raises it; docked boats at home; fewer lit windows after midnight.',
    applied: 'applied today',
    base: { car: 0.06, walker: 0.03, village: 0.05, hospital: 0.15, boat: 0.02, cyclist: 0.01 },
    bumps: [],
  },
  {
    key: 'hospital',
    name: 'Tampa General',
    basis: 'plausible assumption',
    also: { basis: 'described by Seb', of: 'that helicopters land on the building and take off again' },
    unstated: true,
    note: 'Shift-change traffic, drawn here around 7 AM and 7 PM, and helicopters at the rooftop pads. The owner asked on 2026-12-21 that helicopters be seen to land on the building and take off again, so one comes every few minutes by day and less often at night: far more often than air ambulances fly. Never presented as a real schedule: the hospital publishes none here, and none was read.',
    drives: 'Traffic on the hospital loop at the two shift changes; a helicopter landing on the roof and leaving every few minutes; the hospital’s windows lit through the night.',
    applied: 'applied today',
    base: { helicopter: 0.35 },
    bumps: [
      { kind: 'hospital', days: 'every', from: h(6, 15), to: h(7, 45), ramp: 30, level: 0.6 },
      { kind: 'hospital', days: 'every', from: h(18, 15), to: h(19, 45), ramp: 30, level: 0.6 },
      { kind: 'helicopter', days: 'every', from: h(6, 30), to: h(21, 30), ramp: 60, level: 0.77 },
    ],
  },
  {
    key: 'daytime',
    name: 'Ordinary daytime',
    basis: 'plausible assumption',
    unstated: true,
    note: 'Not one of the patterns the brief lists. Between the listed patterns the island is neither empty nor busy; without this the hours between them would be drawn as quiet as the night. For cars it is the weekend’s level only, later to start than a weekday and with no commute: the weekday has its own described pattern.',
    drives: 'A middling level of walkers, cyclists and carts through the daylight hours, and of cars at a weekend.',
    applied: 'applied today',
    bumps: [
      { kind: 'car', days: 'weekend', from: h(7, 30), to: h(21, 0), ramp: 90, level: 0.4 },
      { kind: 'walker', days: 'every', from: h(6, 30), to: h(20, 0), ramp: 75, level: 0.18 },
      { kind: 'village', days: 'every', from: h(7, 0), to: h(21, 0), ramp: 75, level: 0.3 },
      { kind: 'cyclist', days: 'every', from: h(6, 30), to: h(19, 30), ramp: 75, level: 0.18 },
      { kind: 'cart', days: 'every', from: h(8, 0), to: h(19, 30), ramp: 75, level: 0.12 },
    ],
  },
  {
    key: 'racing',
    name: 'Yacht club racing',
    basis: 'described by Seb',
    note: 'Race fleets off the island’s southern shore in the windows the owner’s brief of 2026-12-20 gives: Thursday evenings in the summer series, in 2026 from April 16 to October 8; an occasional Sunday afternoon; and the Full Moon series on December 17, 2026 and January 21, February 18 and March 18, 2027, around a 7 PM first warning. The club’s own calendar was not read from this machine, and no race day is computed from the moon. Which Sundays, the hours each fleet is out and where the course lies are the atlas’s choices.',
    drives: 'A fleet of sailing boats on a course in the bay south-west of the Seaplane Basin, in those windows only.',
    applied: 'applied today',
    rule: 'A race fleet is drawn only inside a window the brief gives (life/waterways.ts, raceWindow). Race days are never computed from the moon.',
    bumps: [],
  },
  {
    key: 'places',
    name: 'People in places',
    basis: 'plausible assumption',
    note: 'Who is on the courts, the fields, the playgrounds, at the pools, with the dogs, by the water and in the gardens, by the hour and by weekday or weekend: early and late in the day at the courts and with the dogs, toward evening for a practice on a weekday and in the morning at a weekend. Where the places are is measured. How many people are at each, what they do and when they come is the atlas’s own choice: no booking, opening hour, league or count was read, and nobody drawn is anyone.',
    drives: 'The people who stay at one place (life/places.ts). Those at the tables of the Village follow the Village’s own level.',
    applied: 'applied today',
    rule: 'Nobody is drawn at a place after dark but where there is light: on the courts and the fields until their lamps go out at 10 PM (fields.ts), and at the tables of the Village.',
    bumps: [
      { kind: 'court', days: 'every', from: h(7, 0), to: h(21, 55), ramp: 45, level: 0.35 },
      { kind: 'court', days: 'weekday', from: h(7, 0), to: h(11, 0), ramp: 60, level: 0.4 },
      { kind: 'court', days: 'weekday', from: h(16, 30), to: h(21, 45), ramp: 60, level: 0.55 },
      { kind: 'court', days: 'weekend', from: h(7, 15), to: h(13, 30), ramp: 60, level: 0.6 },
      { kind: 'court', days: 'weekend', from: h(15, 0), to: h(21, 30), ramp: 75, level: 0.4 },
      { kind: 'field', days: 'weekday', from: h(15, 45), to: h(21, 45), ramp: 60, level: 0.75 },
      { kind: 'field', days: 'weekday', from: h(8, 30), to: h(16, 0), ramp: 60, level: 0.12 },
      { kind: 'field', days: 'weekend', from: h(8, 0), to: h(15, 0), ramp: 60, level: 0.8 },
      { kind: 'field', days: 'weekend', from: h(15, 0), to: h(21, 45), ramp: 60, level: 0.6 },
      { kind: 'playground', days: 'weekday', from: h(9, 0), to: h(12, 30), ramp: 45, level: 0.45 },
      { kind: 'playground', days: 'weekday', from: h(14, 45), to: h(19, 0), ramp: 45, level: 0.7 },
      { kind: 'playground', days: 'weekend', from: h(8, 30), to: h(19, 0), ramp: 60, level: 0.75 },
      { kind: 'pool', days: 'every', from: h(7, 30), to: h(18, 30), ramp: 90, level: 0.5 },
      { kind: 'pool', days: 'weekend', from: h(9, 0), to: h(17, 30), ramp: 75, level: 0.5 },
      { kind: 'dogs', days: 'every', from: h(6, 30), to: h(11, 0), ramp: 45, level: 0.6 },
      { kind: 'dogs', days: 'every', from: h(9, 30), to: h(17, 0), ramp: 60, level: 0.3 },
      { kind: 'dogs', days: 'every', from: h(15, 30), to: h(20, 30), ramp: 60, level: 0.65 },
      { kind: 'dogs', days: 'weekend', from: h(8, 0), to: h(18, 0), ramp: 90, level: 0.4 },
      { kind: 'waterside', days: 'every', from: h(6, 0), to: h(20, 30), ramp: 75, level: 0.45 },
      { kind: 'waterside', days: 'weekend', from: h(7, 0), to: h(20, 0), ramp: 90, level: 0.4 },
      { kind: 'garden', days: 'weekday', from: h(7, 30), to: h(17, 0), ramp: 60, level: 0.5 },
      { kind: 'garden', days: 'weekend', from: h(8, 0), to: h(18, 0), ramp: 75, level: 0.5 },
    ],
  },
]

/** What the brief describes or allows that is left out of the schedule or off the map, and why. */
export const omitted: { name: string; why: string }[] = [
  {
    name: 'Construction activity',
    why: 'The brief allows crews and trucks only at a lot the existing scene identifies as cleared or rebuilding, within the City’s construction hours. The scene identifies no such lot, and no building may be added, removed or changed to make one, so none is drawn.',
  },
  {
    name: 'School buses and school drop-off',
    why: 'The brief rules them out. The weekday morning peak is drawn as cars only.',
  },
  {
    name: 'The Gasparilla invasion',
    why: 'The brief allows the pirate ship and her flotilla in Seddon Channel inside an invasion’s window, the next on January 30, 2027. Nothing is drawn for it: no route for the year has been read, and no ship of any size is drawn in Seddon or Garrison Channel at any time.',
  },
]

const HOUR = 3600000,
  MINUTE = 60000

/** A fixed number from 0 up to 1 for a seed: the same seed always gives the same number. */
export function threshold(seed: number, salt = 0) {
  let n = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul((salt | 0) + 0x7f4a7c15, 0x85ebca6b)) >>> 0
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b) >>> 0
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35) >>> 0
  n = (n ^ (n >>> 16)) >>> 0
  return n / 4294967296
}

/** 1 on the level stretch between `from` and `to`, easing from 0 over `ramp` at each end, and 0 outside. */
const rise = (m: number, from: number, to: number, ramp: number) => (m <= from || m >= to ? 0 : smooth(from, from + ramp, m) * (1 - smooth(to - ramp, to, m)))

/** What the schedule needs to know about an instant: the island's day it falls on, and where in it. */
type Moment = {
  /** Minutes since midnight on the island's clock, with the seconds as a fraction. */
  minutes: number
  /** Saturday or Sunday. */
  weekend: boolean
  /** The count of the calendar day, for choosing what differs from day to day. */
  day: number
  /** Minutes since that date's computed sunset: negative before it. */
  fromSunset: number
  /** That date's computed sunset, in minutes since midnight on the island's clock. */
  sunset: number
}
const clockMinutes = (ms: number) => {
  const wall = wallOf(ms)
  return wall.hour * 60 + wall.minute + wall.second / 60 + (((ms % 1000) + 1000) % 1000) / MINUTE
}
// The day last asked about. Most calls are for the same day, and reading the zone's clock is the slow part.
let today: { from: number; to: number; whole: boolean; weekend: boolean; day: number; sunset: number; sunsetMinutes: number } | undefined
function moment(ms: number): Moment {
  if (!today || ms < today.from || ms >= today.to) {
    const wall = wallOf(ms)
    const start = { year: wall.year, month: wall.month, day: wall.day, hour: 0, minute: 0 }
    const from = instantOf(start),
      to = instantOf(shiftDays(start, 1))
    const sun = sunDay(wall)
    const sunset = sun.sunset ?? sun.noon + 6 * HOUR
    today = { from, to, whole: to - from === 24 * HOUR, weekend: wall.weekday === 0 || wall.weekday === 6, day: dayNumber(wall), sunset, sunsetMinutes: clockMinutes(sunset) }
  }
  // On the two days the clocks change, the minutes are the clock's own, not the time since midnight.
  const minutes = today.whole ? (ms - today.from) / MINUTE : clockMinutes(ms)
  return { minutes, weekend: today.weekend, day: today.day, fromSunset: (ms - today.sunset) / MINUTE, sunset: today.sunsetMinutes }
}

const bumpsOf = Object.fromEntries(kinds.map((kind) => [kind, patterns.flatMap((p) => p.bumps.filter((b) => b.kind === kind))])) as Record<Kind, Bump[]>
const baseOf = Object.fromEntries(kinds.map((kind) => [kind, Math.max(0, ...patterns.map((p) => p.base?.[kind] ?? 0))])) as Record<Kind, number>

/**
 * How active a kind is at an instant, from 0 to 1: an illustrative share, not a count. It moves
 * smoothly with the time, differs between a weekday and a weekend, and for the sunset pattern
 * follows that date's computed sunset. Patterns that overlap add up the way chances do, so the
 * level never passes 1.
 */
export function activity(kind: Kind, ms: number): number {
  const at = moment(ms)
  const base = baseOf[kind]
  let quiet = 1
  for (const bump of bumpsOf[kind]) {
    if (bump.days !== 'every' && (bump.days === 'weekend') !== at.weekend) continue
    const up = rise(bump.anchor === 'sunset' ? at.fromSunset : at.minutes, bump.from, bump.to, bump.ramp)
    if (up > 0) quiet *= 1 - bump.level * up
  }
  // With nothing raising it, a kind keeps exactly the level it has all day and night.
  return quiet === 1 ? base : clamp(base + (1 - base) * (1 - quiet))
}

/** True when a thing with this seed is about at a level of activity: each has its own fixed threshold, and is active above it. */
export const active = (seed: number, level: number) => threshold(seed) < level

/** How long a thing takes to fade in or out, in milliseconds of the atlas's time. */
export const fade = 6000
const kindSalt = Object.fromEntries(kinds.map((kind, i) => [kind, i + 1])) as Record<Kind, number>

/**
 * How much of a thing is there at an instant, from 0 (gone) to 1 (there): it is active while its
 * kind's activity is above its own threshold, and it fades in and out over `fade` instead of
 * appearing and vanishing. Worked out from the time alone, so it is the same going backward.
 */
export function presence(seed: number, kind: Kind, ms: number): number {
  const own = threshold(seed, kindSalt[kind])
  const now = activity(kind, ms),
    then = activity(kind, ms - fade)
  if (now > own && then > own) return 1
  if (now <= own && then <= own) return 0
  // It crossed its threshold within the last `fade`: how long ago, as a share of the fade.
  const crossed = (own - then) / (now - then)
  const share = now > own ? 1 - crossed : crossed
  return share * share * (3 - 2 * share)
}

// ---------------------------------------------------------------------------------------------
// What is applied today: lit windows, lamps, and docked boats at home or away.
// ---------------------------------------------------------------------------------------------

/** A level through the day from a few hours and their levels, eased between them and round midnight. */
function through(knots: [minute: number, level: number][]) {
  const first = knots[0][0]
  return (m: number) => {
    // The clock is a circle: a time before the first hour belongs to the stretch that began the evening before.
    const at = m < first ? m + 1440 : m
    for (let i = 0; i < knots.length; i++) {
      const [from, a] = knots[i]
      const next = knots[(i + 1) % knots.length]
      const to = i + 1 < knots.length ? next[0] : next[0] + 1440
      if (at <= to) {
        const t = smooth(from, to, at)
        return a * (1 - t) + next[1] * t
      }
    }
    return knots[0][1]
  }
}

/** The kinds of building whose windows are lit to different habits. */
export type Lit = 'home' | 'shop' | 'hospital'
/**
 * The share of windows with a light on when it is dark, by the island's clock. Illustrative:
 * no lighting survey stands behind these. Homes are fullest in the evening and nearly dark
 * after midnight, with some lights before a winter sunrise; shopfronts stay lit until the
 * Village closes and keep a few lights overnight; the hospital never goes dark.
 */
export const litHabits: Record<Lit, [minute: number, level: number][]> = {
  home: [
    [h(0, 30), 0.1],
    [h(5, 0), 0.06],
    [h(6, 45), 0.36],
    [h(9, 0), 0.25],
    [h(16, 30), 0.3],
    [h(18, 30), 0.72],
    [h(21, 30), 0.72],
  ],
  shop: [
    [h(5, 30), 0.12],
    [h(7, 30), 0.6],
    [h(10, 0), 0.85],
    [h(21, 0), 0.85],
    [h(23, 15), 0.12],
  ],
  hospital: [
    [h(0, 30), 0.62],
    [h(5, 0), 0.62],
    [h(7, 0), 0.85],
    [h(22, 0), 0.85],
  ],
}
const habits = Object.fromEntries(Object.entries(litHabits).map(([kind, knots]) => [kind, through(knots)])) as Record<Lit, (m: number) => number>

/**
 * How dark it is for a sun height in degrees, 0 by day to 1 at night: how far the lamps of the cars are on.
 * The windows follow the light rig's own curve (`roomsOn` in sky.ts), which starts before sunset.
 */
export const lampsOn = (elevation: number) => 1 - smooth(-5, 0.5, elevation)

/**
 * The share of a kind of building's windows that are lit at an instant, 0 to 1. None by day;
 * as the sun goes down the share rises to the habit of the hour. Illustrative, not surveyed.
 */
export function litShare(ms: number, kind: Lit): number {
  const dark = roomsOn(sunAt(ms).elevation)
  return dark === 0 ? 0 : dark * habits[kind](moment(ms).minutes)
}
/** True when the window with this seed is lit. Each window has a fixed place in the order they come on and go off. */
export const windowLit = (seed: number, ms: number, kind: Lit) => threshold(seed, 101) < litShare(ms, kind)

/** The most of the docked boats that are ever out at once: an illustrative share, not a count from any marina. */
export const boatsOut = { weekday: 0.1, weekend: 0.22 }
/** How long a boat takes to fade from its dock, or back on to it, in milliseconds of the atlas's time. */
export const boatFade = 8000

/** When a docked boat leaves and when she is back, in minutes of the island's clock on the day of a moment: undefined on a day she stays in. */
function outing(seed: number, at: Moment): { leave: number; back: number } | undefined {
  if (threshold(seed, at.day * 4 + 1) >= (at.weekend ? boatsOut.weekend : boatsOut.weekday)) return undefined
  const early = threshold(seed, at.day * 4 + 2) < 0.5
  const when = threshold(seed, at.day * 4 + 3),
    long = threshold(seed, at.day * 4 + 4)
  const leave = early ? h(6, 0) + when * 210 : h(12, 45) + when * 225
  // Back before dark: no later than half an hour after sunset.
  return { leave, back: Math.min(leave + (early ? 150 : 90) + long * 210, at.sunset + 30) }
}

/**
 * Whether a docked boat is at its dock (0) or away (1) at an instant, with a short fade between.
 * Illustrative. On any day a modest share of the boats go out, more at a weekend: some leave in
 * the early morning and are back by early afternoon, the others leave after midday and are back
 * by a little after that date's sunset. Which boats, and when, is fixed by the boat's seed and
 * the date. Every boat is home at night.
 */
export function boatAway(seed: number, ms: number): number {
  const at = moment(ms)
  const out = outing(seed, at)
  if (!out) return 0
  const step = boatFade / MINUTE
  return smooth(out.leave, out.leave + step, at.minutes) * (1 - smooth(out.back - step, out.back, at.minutes))
}

/**
 * The same outing as instants: when the boat with this seed begins to leave her berth on the day
 * of `ms`, and when she is home again. Undefined on a day she stays in. Map life draws her under
 * way between the two from this, and `boatAway` empties her berth from the same numbers, so she
 * is never at her dock and under way at once.
 */
export function boatTrip(seed: number, ms: number): { leave: number; back: number } | undefined {
  const at = moment(ms)
  const out = outing(seed, at)
  return out && { leave: ms + (out.leave - at.minutes) * MINUTE, back: ms + (out.back - at.minutes) * MINUTE }
}
