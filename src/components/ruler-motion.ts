// How the year ruler moves (year-ruler.tsx): where it comes to rest when it is let go, how it gives
// at its two ends, how far a wheel turns it, what is written on it and what its marks are called.
// Pure: no page and no timer, so all of it is checked without a browser (tests/year-ruler.test.ts).
//
// A place on the ruler is a year with a fraction: 1926.5 is halfway from 1926 to 1927.

/** How long a thrown ruler takes to lose most of its speed, in milliseconds. */
export const flingTime = 420
/** The same for a ruler that follows a year chosen elsewhere: a button, a key, the browser's Back. */
export const followTime = 95
/** How far a finger may wander, in pixels, and still have tapped. */
export const slop = 5

export type Sample = { at: number; x: number }

const clamp = (n: number, first: number, last: number) => Math.min(last, Math.max(first, n))

/**
 * The speed of a drag as it is let go, in pixels a millisecond, from the last tenth of a second of
 * it. A finger that stopped before it lifted has no speed, however fast it came.
 */
export function speedOf(samples: Sample[], now: number): number {
  const recent = samples.filter((s) => now - s.at <= 100)
  const [from, to] = [recent[0], recent.at(-1)]
  if (!from || !to || to.at - from.at < 8) return 0
  return (to.x - from.x) / (to.at - from.at)
}

/** The whole year a ruler comes to rest on, let go at `at` and moving at `speed` years a millisecond. */
export const restOf = (at: number, speed: number, first: number, last: number) =>
  Math.round(clamp(at + speed * flingTime, first, last))

/** Pulled past either end the ruler gives a little, and less the further it is pulled: never two years. */
export function give(at: number, first: number, last: number): number {
  const over = at < first ? at - first : at > last ? at - last : 0
  return over ? clamp(at, first, last) + (Math.sign(over) * 2 * Math.abs(over)) / (Math.abs(over) + 6) : at
}

/** The pull that gives a place: `give(pullOf(at)) === at`, so that a ruler caught beyond its end can be dragged from there. */
export function pullOf(at: number, first: number, last: number): number {
  const over = at < first ? at - first : at > last ? at - last : 0
  const size = Math.min(1.99, Math.abs(over))
  return over ? clamp(at, first, last) + (Math.sign(over) * 6 * size) / (2 - size) : at
}

/** Where the ruler stands `dt` milliseconds on, on its way to `target`. It depends only on time, not on frames. */
export const toward = (at: number, target: number, dt: number, time: number) =>
  target + (at - target) * Math.exp(-Math.max(0, dt) / time)

/**
 * The years a turn of a wheel or a trackpad moves the ruler. Sideways it goes with the fingers,
 * pixel for pixel. Up and down, one notch of a mouse wheel (100 pixels, or three lines) is one year.
 */
export function wheelYears(e: { deltaX: number; deltaY: number; deltaMode: number }, perYear: number): number {
  const unit = e.deltaMode === 1 ? 100 / 3 : e.deltaMode === 2 ? 400 : 1
  return Math.abs(e.deltaX) > Math.abs(e.deltaY) ? (e.deltaX * unit) / perYear : (e.deltaY * unit) / 100
}

/** The years written along the foot of the ruler: every fifth. */
export function scaleYears(first: number, last: number): number[] {
  const from = Math.ceil(first / 5) * 5
  return Array.from({ length: Math.max(0, Math.floor((last - from) / 5) + 1) }, (_, i) => from + i * 5)
}

/**
 * How many years' width each marked year has to itself, from 1 (its neighbour is the year before or
 * after) to 2, so that no two places to press lie over one another.
 */
export const roomFor = (years: number[]) =>
  years.map((y, i) => Math.min(2, y - (years[i - 1] ?? -Infinity), (years[i + 1] ?? Infinity) - y))

/** What is written at each marked year: the year, or its last two figures where the year before is marked too. */
export const markText = (years: number[]) =>
  years.map((y, i) => (years[i - 1] === y - 1 ? String(y).slice(2) : String(y)))

/**
 * What a mark is called where it is a button. What is written on it comes first, as it is written, so that
 * someone who says the figures they see to voice control reaches it (WCAG 2.5.3). Where that is short for
 * something, the whole of it follows: "82" for 1982 is named "82: 1982". A mark written whole, or with nothing
 * written on it, is called by its whole name alone.
 */
export const markName = (written?: string, whole?: string) =>
  written && whole && written !== whole ? `${written}: ${whole}` : whole || written
