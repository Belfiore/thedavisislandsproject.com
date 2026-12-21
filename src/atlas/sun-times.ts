// When the sun rises and sets over the island, and what part of the day an hour belongs to.
// Pure. Every time here is found from `sunAt()` (sky.ts), the same function that lights the
// scene, so the picture and the label cannot disagree: no time of day is written down.
//
// Sunrise and sunset are the moments the sun's centre stands 0.833 degrees below the horizon,
// which allows for the bending of light in the air and the sun's own radius. Civil twilight
// begins and ends with the sun 6 degrees below. Each is found by halving the interval between
// the sun's lowest and highest points until it is known to a tenth of a second.
//
// `sunAt()` is the Astronomical Almanac's low-precision formula. tests/sun-times.test.ts checks
// its sunrise and sunset against NOAA's solar calculator method, worked independently, on a June
// and a December date; the difference is recorded there.
import { instantOf, wallOf, type Wall } from './clock'
import { island, sunAt } from './sky'

/** The parts of a day, by the sun's height. */
export type Phase = 'Night' | 'Dawn' | 'Golden hour' | 'Day' | 'Dusk'

/** The sun's height at sunrise and sunset, in degrees: its centre, with refraction and its radius. */
export const horizon = -0.833
/** The sun's height where civil twilight begins and ends. */
export const civil = -6
/** The sun's height where golden hour gives way to day. */
export const golden = 6

/**
 * The part of the day for a sun height in degrees. Night is below -6, dawn or dusk from -6 up to
 * the horizon, golden hour from the horizon to 6, and day above 6. Whether a low sun is dawn or
 * dusk comes from which side of solar noon the time is on.
 */
export function phaseOf(elevation: number, afterNoon: boolean): Phase {
  if (elevation < civil) return 'Night'
  if (elevation < 0) return afterNoon ? 'Dusk' : 'Dawn'
  if (elevation <= golden) return 'Golden hour'
  return 'Day'
}

type Place = typeof island
const HOUR = 3600000

/** The instant between `from` and `to` at which the sun stands at `height`, if it crosses it there. */
function crossing(from: number, to: number, height: number, at: Place) {
  let lo = from,
    hi = to
  const start = sunAt(lo, at).elevation - height
  if (start === 0) return lo
  if (start * (sunAt(hi, at).elevation - height) > 0) return undefined
  while (hi - lo > 100) {
    const mid = (lo + hi) / 2
    if ((sunAt(mid, at).elevation - height) * start > 0) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
/** The instant the sun is highest between two instants: the sun's height has one peak in a day. */
function highest(from: number, to: number, at: Place) {
  let lo = from,
    hi = to
  while (hi - lo > 100) {
    const a = lo + (hi - lo) / 3,
      b = hi - (hi - lo) / 3
    if (sunAt(a, at).elevation < sunAt(b, at).elevation) lo = a
    else hi = b
  }
  return (lo + hi) / 2
}

export type SunDay = {
  /** Solar noon: the sun at its highest. */
  noon: number
  /** The sun's centre crosses 0.833 degrees below the horizon, rising and setting. */
  sunrise?: number
  sunset?: number
  /** Civil twilight begins and ends: the sun 6 degrees below the horizon. */
  dawn?: number
  dusk?: number
}

/**
 * The sun's day for the calendar date of `wall` in Tampa: solar noon, sunrise, sunset, and the
 * start and end of civil twilight, as instants. A time is left out where the sun never reaches
 * that height on that day, which does not happen at the island's latitude.
 */
export function sunDay(wall: Pick<Wall, 'year' | 'month' | 'day'>, at: Place = island): SunDay {
  // Solar noon falls between 11 AM and 3 PM by the island's clock all year, daylight time or not.
  const midday = instantOf({ year: wall.year, month: wall.month, day: wall.day, hour: 12, minute: 0 })
  const noon = highest(midday - 3 * HOUR, midday + 5 * HOUR, at)
  // The sun is lowest half a day either side of noon: every rising is in the first half, every setting in the second.
  const before = noon - 12 * HOUR,
    after = noon + 12 * HOUR
  return {
    noon,
    sunrise: crossing(before, noon, horizon, at),
    sunset: crossing(noon, after, horizon, at),
    dawn: crossing(before, noon, civil, at),
    dusk: crossing(noon, after, civil, at),
  }
}

/** True from solar noon to solar midnight: the sun stands in the west half of the sky. */
export const afterNoon = (ms: number, at: Place = island) => sunAt(ms, at).azimuth >= 180

/** The part of the day at an instant. */
export function phaseAt(ms: number, at: Place = island): Phase {
  const sun = sunAt(ms, at)
  return phaseOf(sun.elevation, sun.azimuth >= 180)
}

export type PickKey = 'dawn' | 'morning' | 'lunch' | 'afternoon' | 'sunset' | 'night'
const minute = (ms: number) => Math.round(ms / 60000) * 60000

/**
 * The six quick picks for a date, as instants. Dawn and Sunset are computed for that date: dawn
 * is halfway between the start of civil twilight and sunrise, and sunset is sunset, each to the
 * nearest minute. The other four are clock times chosen for the atlas, not found in any record:
 * 9:00 AM, 12:30 PM, 3:30 PM and 9:00 PM.
 */
export function quickPicks(wall: Pick<Wall, 'year' | 'month' | 'day'>, at: Place = island): { key: PickKey; label: string; at: number }[] {
  const day = sunDay(wall, at)
  const on = (hour: number, minutes: number) => instantOf({ year: wall.year, month: wall.month, day: wall.day, hour, minute: minutes })
  // Where the sun never reaches a height (not on the island), the pick falls back to solar noon, still computed.
  const dawn = day.dawn !== undefined && day.sunrise !== undefined ? minute((day.dawn + day.sunrise) / 2) : minute(day.noon)
  return [
    { key: 'dawn', label: 'Dawn', at: dawn },
    { key: 'morning', label: 'Morning', at: on(9, 0) },
    { key: 'lunch', label: 'Lunch', at: on(12, 30) },
    { key: 'afternoon', label: 'Afternoon', at: on(15, 30) },
    { key: 'sunset', label: 'Sunset', at: minute(day.sunset ?? day.noon) },
    { key: 'night', label: 'Night', at: on(21, 0) },
  ]
}

/** The sun's day for the Tampa date an instant falls on. */
export const sunDayAt = (ms: number, at: Place = island) => sunDay(wallOf(ms), at)
