// The time the atlas is drawn at: a date and a time of day in Tampa. Pure: no drawing, no page,
// and its one timer is handed in, so all of it can be checked without a browser.
//
// By default the clock is live and follows the real time. A reader can hold it at a time of
// their choosing (the slider, a quick pick, a link with ?at=) and let it go again with "Now".
// Everything the atlas shows for a time of day is worked out from `time()` alone, read once a
// frame, so the same time always gives the same picture.
//
// Tampa keeps America/New_York time. A wall-clock time there is turned into an instant, and an
// instant into a wall-clock time, by asking `Intl` what that zone's clock read, never by adding
// a fixed number of hours: the offset changes twice a year, and the dates are the zone's to set.
//
//   - In spring one hour does not exist (2:00 to 3:00 AM on the second Sunday of March). A time
//     inside it is moved forward to the first real time, 3:00 AM.
//   - In autumn one hour happens twice (1:00 to 2:00 AM on the first Sunday of November). A time
//     inside it means its first occurrence, the one still on daylight time.

export const zone = 'America/New_York'

/** A date and a time as a clock on the island reads them. The month is 1 to 12. */
export type Wall = { year: number; month: number; day: number; hour: number; minute: number }

const MINUTE = 60000,
  HOUR = 3600000,
  DAY = 86400000

const reader = new Intl.DateTimeFormat('en-US', {
  timeZone: zone,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
})
const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** The day of the week of a calendar date, 0 for Sunday. The calendar's own arithmetic: no zone comes into it. */
export const weekdayOf = (wall: Pick<Wall, 'year' | 'month' | 'day'>) => new Date(Date.UTC(wall.year, wall.month - 1, wall.day)).getUTCDay()
/** A count of calendar days, the same for every moment of one Tampa day and one more for the next. */
export const dayNumber = (wall: Pick<Wall, 'year' | 'month' | 'day'>) => Math.round(Date.UTC(wall.year, wall.month - 1, wall.day) / DAY)

/** What a clock on the island reads at an instant, with the day of the week (0 is Sunday). */
export function wallOf(ms: number): Wall & { second: number; weekday: number } {
  const read: Record<string, number> = {}
  for (const part of reader.formatToParts(ms)) if (part.type !== 'literal') read[part.type] = Number(part.value)
  const wall = { year: read.year, month: read.month, day: read.day, hour: read.hour % 24, minute: read.minute, second: read.second }
  return { ...wall, weekday: weekdayOf(wall) }
}
/** The wall's fields read as if they were UTC: a step toward the instant, not the instant. */
const naive = (wall: Wall) => Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute)
/** How far the island's clock is ahead of UTC at an instant, in milliseconds. Negative in Tampa. */
function offsetAt(ms: number) {
  const whole = Math.floor(ms / 1000) * 1000
  const w = wallOf(whole)
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second) - whole
}
const reads = (ms: number, wall: Wall) => {
  const w = wallOf(ms)
  return w.year === wall.year && w.month === wall.month && w.day === wall.day && w.hour === wall.hour && w.minute === wall.minute
}

/**
 * The instant a clock on the island reads `wall`, in milliseconds since 1970. A time in the hour
 * that spring skips becomes the first real time after it; a time in the hour that autumn repeats
 * is its first occurrence.
 */
export function instantOf(wall: Wall): number {
  const guess = naive(wall)
  // The offsets in force a day either side: the same all year but for two nights.
  const before = offsetAt(guess - DAY),
    after = offsetAt(guess + DAY)
  const first = guess - before,
    second = guess - after
  const candidates = before === after ? [first] : [Math.min(first, second), Math.max(first, second)]
  for (const candidate of candidates) if (reads(candidate, wall)) return candidate
  if (before === after) return first
  // No instant reads this time: it lies in the skipped hour. The first real time is the moment
  // the offset changes, found by halving the two days around it.
  let lo = guess - DAY,
    hi = guess + DAY
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2000) * 1000
    if (offsetAt(mid) === before) lo = mid
    else hi = mid
  }
  return hi
}

const two = (n: number) => String(n).padStart(2, '0')
const lengthOf = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate()
/** True for a date and time that a calendar and a clock can show. */
const real = (w: Wall) =>
  [w.year, w.month, w.day, w.hour, w.minute].every(Number.isInteger) &&
  w.year >= 1900 &&
  w.year <= 2200 &&
  w.month >= 1 &&
  w.month <= 12 &&
  w.day >= 1 &&
  w.day <= lengthOf(w.year, w.month) &&
  w.hour >= 0 &&
  w.hour <= 23 &&
  w.minute >= 0 &&
  w.minute <= 59

/** A page address's `at`, such as `2026-12-19T19:00`, in Tampa time. Anything else is undefined. */
export function parseAt(text: string | null | undefined): Wall | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(text ?? '')
  if (!m) return undefined
  const wall = { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]), hour: Number(m[4]), minute: Number(m[5]) }
  return real(wall) ? wall : undefined
}
/** A date and time as a page address carries it: `2026-12-19T19:00`. */
export const formatAt = (wall: Wall) => `${wall.year}-${two(wall.month)}-${two(wall.day)}T${two(wall.hour)}:${two(wall.minute)}`

/** Minutes since midnight on the wall's own clock, 0 to 1439: the time slider's value. */
export const minutesOf = (wall: Pick<Wall, 'hour' | 'minute'>) => wall.hour * 60 + wall.minute
/** The same day at a slider value, 0 (12:00 AM) to 1439 (11:59 PM). */
export function atMinutes(wall: Wall, minutes: number): Wall {
  const m = Math.min(1439, Math.max(0, Math.round(minutes)))
  return { year: wall.year, month: wall.month, day: wall.day, hour: Math.floor(m / 60), minute: m % 60 }
}
/** The same time of day a number of days on, or back. */
export function shiftDays(wall: Wall, by: number): Wall {
  const moved = new Date(Date.UTC(wall.year, wall.month - 1, wall.day + Math.round(by)))
  return { year: moved.getUTCFullYear(), month: moved.getUTCMonth() + 1, day: moved.getUTCDate(), hour: wall.hour, minute: wall.minute }
}
export const sameDay = (a: Pick<Wall, 'year' | 'month' | 'day'>, b: Pick<Wall, 'year' | 'month' | 'day'>) => a.year === b.year && a.month === b.month && a.day === b.day

/** The first and last moments a reader may choose: the start of the day twelve months before today, and the last minute of the day twelve months after. */
export function yearAround(now: number): { from: number; to: number } {
  const today = wallOf(now)
  const on = (year: number, hour: number, minute: number): Wall => ({ year, month: today.month, day: Math.min(today.day, lengthOf(year, today.month)), hour, minute })
  return { from: instantOf(on(today.year - 1, 0, 0)), to: instantOf(on(today.year + 1, 23, 59)) }
}
/** A time held within twelve months of today, either side. The buildings stay today's. */
export function clampToYear(ms: number, now: number) {
  const { from, to } = yearAround(now)
  return Math.min(to, Math.max(from, ms))
}

/** The next whole minute after an instant. Tampa's offset is a whole number of minutes, so this is the next minute on its clock too. */
export const nextMinute = (ms: number) => (Math.floor(ms / MINUTE) + 1) * MINUTE

/** A time of day as it is written beside the slider: "9:00 PM". */
export function timeText(wall: Pick<Wall, 'hour' | 'minute'>) {
  const hour = wall.hour % 12 || 12
  return `${hour}:${two(wall.minute)} ${wall.hour < 12 ? 'AM' : 'PM'}`
}
/** A date as it is written beside the slider: "Sat, Dec 19, 2026". */
export const dayText = (wall: Pick<Wall, 'year' | 'month' | 'day'>) => `${days[weekdayOf(wall)]}, ${months[wall.month - 1]} ${wall.day}, ${wall.year}`

/** How long after the minute turns the waking frame is asked for, so that it reads the new minute and not the last instant of the old. */
export const afterTheMinute = 40

export type Clock = ReturnType<typeof clock>

/**
 * The atlas's clock. Live, it reads the real time; held, it stays where the reader put it.
 *
 * It owns the only timer the time of day is allowed: one one-shot wake for the next minute, so
 * that a live map at rest is drawn again when the minute turns. `arm` is called by the drawing of
 * a frame and by nothing else; a wake asks for a frame, and that frame arms the next. There is
 * never more than one timer, and none while the clock is held.
 */
export function clock(
  options: {
    now?: () => number
    later?: (fn: () => void, ms: number) => unknown
    cancel?: (handle: unknown) => void
  } = {},
) {
  const now = options.now ?? (() => Date.now())
  const later = options.later ?? ((fn: () => void, ms: number) => setTimeout(fn, ms))
  const cancel = options.cancel ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>))
  let held: number | undefined
  let timer: { handle: unknown; due: number } | undefined
  function disarm() {
    if (!timer) return
    const { handle } = timer
    timer = undefined
    cancel(handle)
  }
  return {
    /** The instant the atlas is drawn at. */
    time: () => held ?? now(),
    /** True while the clock follows the real time. */
    get live() {
      return held === undefined
    },
    /** Holds the clock at an instant: the slider, a quick pick, a day step, a link. No timer runs while held. */
    hold(ms: number) {
      held = ms
      disarm()
    },
    /** "Now": follows the real time again. The next drawn frame arms the minute timer. */
    resume() {
      held = undefined
    },
    /**
     * Sets the one timer for the next minute, to call `wake` (the scene's `request`). Only while
     * live. A timer already set for that minute is kept, so a scene that draws sixty frames a
     * second does not set sixty timers; one set for another minute is replaced.
     */
    arm(wake: () => void) {
      if (held !== undefined) return disarm()
      const at = now()
      const due = nextMinute(at)
      if (timer?.due === due) return
      disarm()
      const mine: { handle: unknown; due: number } = { handle: undefined, due }
      timer = mine
      mine.handle = later(() => {
        if (timer !== mine) return
        timer = undefined
        wake()
      }, due - at + afterTheMinute)
    },
    /** Cancels the timer: on unmount, while the page is hidden, and whenever nothing should wake. */
    disarm,
    /** True while the minute timer is set. */
    get armed() {
      return timer !== undefined
    },
  }
}

export { MINUTE, HOUR, DAY }
