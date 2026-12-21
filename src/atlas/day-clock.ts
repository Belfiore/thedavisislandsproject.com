// What the page and the scene make of the atlas's clock: which time a link asks for, the words
// beside the time control, and what is lit after dark. Pure: no page, no drawing, no timer.
//
// The clock itself is clock.ts, the sun's day sun-times.ts and the day's habits day-rhythm.ts.
// This file only joins them for the two places that show a time of day, so each can be checked
// without a browser (tests/day-clock.test.ts).
import { clampToYear, dayText, formatAt, instantOf, parseAt, sameDay, timeText, wallOf } from './clock'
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
  if (at === undefined || lamps <= 0) return { lit: 0, homes: 0, glow: 0, boats: 0 }
  return { lit: modelledLit(at), homes: litShare(at, 'home'), glow: lamps, boats: lamps }
}

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export type Reading = {
  /** "9:00 PM" */
  time: string
  /** "Sat, Dec 19, 2026" */
  day: string
  /** The part of the day, by the sun's height. */
  phase: Phase
  /** That date's computed sunrise and sunset, as the island's clock reads them. */
  sunrise?: string
  sunset?: string
  /** Minutes since midnight of sunrise and sunset, for marking them on the slider. */
  rises?: number
  sets?: number
  /** Minutes since midnight: the slider's value. */
  minutes: number
}
/** The words beside the time control for an instant. Every time in it is computed for that date. */
export function reading(at: number): Reading {
  const wall = wallOf(at)
  const sun = sunDayAt(at)
  const on = (ms?: number) => (ms === undefined ? undefined : wallOf(Math.round(ms / 60000) * 60000))
  const rise = on(sun.sunrise),
    set = on(sun.sunset)
  return {
    time: timeText(wall),
    day: dayText(wall),
    phase: phaseAt(at),
    sunrise: rise && timeText(rise),
    sunset: set && timeText(set),
    rises: rise && rise.hour * 60 + rise.minute,
    sets: set && set.hour * 60 + set.minute,
    minutes: wall.hour * 60 + wall.minute,
  }
}
/** The time read out when it settles: "9:00 PM, Saturday, December 19, 2026. Night. A chosen time." */
export function spoken(at: number, live: boolean) {
  const wall = wallOf(at)
  return `${timeText(wall)}, ${weekdays[wall.weekday]}, ${monthNames[wall.month - 1]} ${wall.day}, ${wall.year}. ${phaseAt(at)}. ${live ? 'Live: the time in Tampa now.' : 'A chosen time.'}`
}
/** True when two instants fall on the same date on the island's clock. */
export const sameDate = (a: number, b: number) => sameDay(wallOf(a), wallOf(b))
