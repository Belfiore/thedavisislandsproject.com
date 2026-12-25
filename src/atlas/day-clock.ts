// What the page and the scene make of the atlas's clock: which time a link asks for, the words
// beside the time control, and what is lit after dark. Pure: no page, no drawing, no timer.
//
// The clock itself is clock.ts, the sun's day sun-times.ts and the day's habits day-rhythm.ts.
// This file only joins them for the two places that show a time of day, so each can be checked
// without a browser (tests/day-clock.test.ts).
import { atMinutes, clampToYear, dayText, formatAt, instantOf, minutesOf, parseAt, sameDay, timeText, wallOf } from './clock'
import { litShare } from './day-rhythm'
import { phaseAt, sunDayAt, type Phase } from './sun-times'

/**
 * True: an atlas opened with no time in its address follows the real time in Tampa, as the
 * owner's brief asks (D1). False would open it under the fixed sun instead, and leave the real
 * time to the "Now" button.
 */
export const opensLive = true
/**
 * `?at=fixed` draws today's island under the fixed sun the atlas had before it had a clock, with
 * nothing lit: the light of the fidelity pictures and of every earlier year. It is for comparing
 * pictures and for measurements, like `?cam=` and `?atlaslevel=`.
 */
export const fixedWord = 'fixed'

/** What the atlas shows: the real time, a time the reader chose, or the fixed sun. */
export type Showing = { mode: 'live' } | { mode: 'held'; at: number } | { mode: 'fixed' }

/**
 * What an address's `at` asks for, at the real instant `now`. `2026-12-19T19:00` is that time on
 * the island's clock, held within twelve months of today either side; `fixed` is the fixed sun;
 * nothing, or anything unreadable, is the atlas's own opening.
 */
export function showingOf(param: string | null | undefined, now: number, live = opensLive): Showing {
  if (param === fixedWord) return { mode: 'fixed' }
  const wall = parseAt(param)
  if (wall) return { mode: 'held', at: clampToYear(instantOf(wall), now) }
  return live ? { mode: 'live' } : { mode: 'fixed' }
}
/** The `at` an address carries for what is shown, or nothing where the address needs none. */
export function addressOf(showing: Showing, live = opensLive): string | undefined {
  if (showing.mode === 'held') return formatAt(wallOf(showing.at))
  if (showing.mode === 'fixed') return live ? fixedWord : undefined
  return live ? undefined : 'now'
}

/** The time slider's step, in minutes. */
export const sliderStep = 5

/**
 * The share of the windows the scene models that are lit at an instant, 0 to 1. Illustrative.
 * The scene has one such share for every modelled pane: the Village's shopfronts, the rows of
 * windows on the larger blocks, the hospital's ribbons. They are a mix of shops and homes, so
 * the share is the mean of those two habits (day-rhythm.ts). The hospital's own habit, lit all
 * night, is in the schedule but cannot be drawn apart: its panes share a mesh with the rest.
 */
export const modelledLit = (at: number) => (litShare(at, 'shop') + litShare(at, 'home')) / 2
/**
 * What is lit for an instant and the light rig's `lamps` (0 by day, 1 at night): the share of
 * modelled windows lit, the share of a home's windows lit (for the walls whose windows the
 * shader draws), how strongly lit windows and lamps glow, and how lit the lights of the boats
 * are. Which boats carry a light is the marina's own choice (marina.ts): docked boats are mostly
 * dark. With no time of day nothing is lit.
 */
export function nightOf(at: number | undefined, lamps: number) {
  if (at === undefined || lamps <= 0) return { lit: 0, shops: 0, homes: 0, glow: 0, boats: 0 }
  return { lit: modelledLit(at), shops: litShare(at, 'shop'), homes: litShare(at, 'home'), glow: lamps, boats: lamps }
}

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export type Reading = {
  /** "9:00 PM" */
  time: string
  /** The part of the day, by the sun's height. */
  phase: Phase
  /** That date's computed sunrise and sunset, as the island's clock reads them. */
  sunrise?: string
  sunset?: string
  /** Minutes since midnight of sunrise and sunset, for marking them on the slider. */
  rises?: number
  sets?: number
  /** The same for the first and the last light of the day, the ends of civil twilight. */
  dawns?: number
  dusks?: number
  /** Minutes since midnight: the slider's value. */
  minutes: number
}
/** The words beside the time control for an instant. Every time in it is computed for that date. */
export function reading(at: number): Reading {
  const wall = wallOf(at)
  const sun = sunDayAt(at)
  const on = (ms?: number) => (ms === undefined ? undefined : wallOf(Math.round(ms / 60000) * 60000))
  const minutes = (at?: { hour: number; minute: number }) => at && at.hour * 60 + at.minute
  const rise = on(sun.sunrise),
    set = on(sun.sunset)
  return {
    time: timeText(wall),
    phase: phaseAt(at),
    sunrise: rise && timeText(rise),
    sunset: set && timeText(set),
    rises: minutes(rise),
    sets: minutes(set),
    dawns: minutes(on(sun.dawn)),
    dusks: minutes(on(sun.dusk)),
    minutes: wall.hour * 60 + wall.minute,
  }
}
/** The colours the slider's track is painted with: the night, the low sun and the day. */
export const skyColours = { night: '#2b3a5a', low: '#c8714c', day: '#ecca86' }
/**
 * The day along the slider's track: night to first light, the low sun as it rises, day, the low sun
 * as it sets, and night again, each at its computed place on that date. A colour is a drawing choice;
 * where it changes is not. A share is of the day, 0 at midnight and 1 at the next.
 */
export function skyOf(read: Pick<Reading, 'dawns' | 'rises' | 'sets' | 'dusks'>): { share: number; colour: string }[] {
  const { night, low, day } = skyColours
  const { dawns, rises, sets, dusks } = read
  if (dawns === undefined || rises === undefined || sets === undefined || dusks === undefined) return [{ share: 0, colour: day }, { share: 1, colour: day }]
  const share = (minutes: number) => Math.min(1, Math.max(0, minutes / 1439))
  // The low sun's colour goes over an hour: the hour after it rises, and the hour before it sets.
  return [
    { share: 0, colour: night },
    { share: share(dawns), colour: night },
    { share: share(rises), colour: low },
    { share: share(rises + 60), colour: day },
    { share: share(sets - 60), colour: day },
    { share: share(sets), colour: low },
    { share: share(dusks), colour: night },
    { share: 1, colour: night },
  ]
}
/**
 * The instant of the same day at a slider value, within the twelve months either side that may be
 * chosen. On the night the clocks go forward the hour from 2 AM has no instant and gives 3 AM. A key
 * going back from there (`step`) steps over it, by the time that really passed, and does not stay on the
 * spot. A drag does not: its next value would be ahead of the time shown, and the two would take turns.
 * A key at midnight stays at midnight.
 */
export function dayAt(at: number, value: number, now: number, step = false): number {
  const wall = wallOf(at)
  const minutes = Math.max(0, value)
  const to = instantOf(atMinutes(wall, minutes))
  return clampToYear(step && minutes < minutesOf(wall) && to >= at ? at - (minutesOf(wall) - minutes) * 60000 : to, now)
}
/** The date beside the time, where the map is drawn on another day than today: "Dec 19", with its year where that differs too. */
export function otherDay(at: number, now: number): string | undefined {
  const [wall, today] = [wallOf(at), wallOf(now)]
  if (sameDay(wall, today)) return undefined
  // "Sat, Dec 19, 2026", without the day of the week, and without this year.
  const [, day, year] = dayText(wall).split(', ')
  return wall.year === today.year ? day : `${day}, ${year}`
}
/** The time read out when it settles: "9:00 PM, Saturday, December 19, 2026. Night. A chosen time." */
export function spoken(at: number, live: boolean) {
  const wall = wallOf(at)
  return `${timeText(wall)}, ${weekdays[wall.weekday]}, ${monthNames[wall.month - 1]} ${wall.day}, ${wall.year}. ${phaseAt(at)}. ${live ? 'Live: the time in Tampa now.' : 'A chosen time.'}`
}
/** True when two instants fall on the same date on the island's clock. */
export const sameDate = (a: number, b: number) => sameDay(wallOf(a), wallOf(b))
