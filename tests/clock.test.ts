import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  afterTheMinute,
  atMinutes,
  clampToYear,
  clock,
  dayNumber,
  dayText,
  formatAt,
  instantOf,
  minutesOf,
  nextMinute,
  parseAt,
  sameDay,
  shiftDays,
  timeText,
  wallOf,
  weekdayOf,
  yearAround,
  zone,
  type Wall,
} from '../src/atlas/clock'

const HOUR = 3600000
const wall = (year: number, month: number, day: number, hour = 0, minute = 0): Wall => ({ year, month, day, hour, minute })
const plain = (ms: number) => {
  const { year, month, day, hour, minute } = wallOf(ms)
  return { year, month, day, hour, minute }
}

test('clock: an instant is read as Tampa reads it, on standard and on daylight time', () => {
  assert.equal(zone, 'America/New_York')
  // Midnight in Tampa on 20 December 2026 is 5:00 UTC: standard time, five hours behind.
  assert.deepEqual(wallOf(Date.UTC(2026, 11, 20, 5, 0, 0)), { year: 2026, month: 12, day: 20, hour: 0, minute: 0, second: 0, weekday: 0 })
  // In June it is four hours behind.
  assert.deepEqual(wallOf(Date.UTC(2026, 5, 21, 16, 30, 15)), { year: 2026, month: 6, day: 21, hour: 12, minute: 30, second: 15, weekday: 0 })
  // The day of the week is the Tampa day's, not UTC's: 02:00 UTC on a Sunday is still Saturday there.
  assert.equal(wallOf(Date.UTC(2026, 11, 20, 2, 0)).weekday, 6)
  assert.equal(weekdayOf(wall(2026, 12, 19)), 6, '19 December 2026 is a Saturday')
  assert.equal(weekdayOf(wall(2026, 1, 31)), 6, '31 January 2026 is a Saturday')
  assert.equal(weekdayOf(wall(2027, 1, 30)), 6, '30 January 2027 is a Saturday')
  // And back: every wall time on an ordinary day names one instant.
  for (const [w, utc] of [
    [wall(2026, 12, 19, 19, 0), Date.UTC(2026, 11, 20, 0, 0)],
    [wall(2026, 6, 21, 12, 30), Date.UTC(2026, 5, 21, 16, 30)],
    [wall(2026, 1, 1, 0, 0), Date.UTC(2026, 0, 1, 5, 0)],
    [wall(2027, 7, 4, 23, 59), Date.UTC(2027, 6, 5, 3, 59)],
  ] as const) {
    assert.equal(instantOf(w), utc)
    assert.deepEqual(plain(utc), w)
  }
})

test('clock: every minute of a year survives the trip to an instant and back, except the skipped hour', () => {
  // Every 7 minutes through 2026 and 2027, across both changes of each year.
  let checked = 0
  for (let ms = Date.UTC(2026, 0, 1, 5, 0); ms < Date.UTC(2028, 0, 1, 5, 0); ms += 7 * 60000) {
    const w = plain(ms)
    const back = instantOf(w)
    // In the repeated hour the second pass maps to the first: an hour earlier, the same reading.
    if (back !== ms) {
      assert.equal(ms - back, HOUR, `${formatAt(w)} read twice`)
      assert.deepEqual(plain(back), w)
      assert.equal(w.month, 11)
      assert.equal(w.hour, 1)
    }
    checked++
  }
  assert.ok(checked > 150000)
})

test('clock: the hour that spring skips moves forward to the first real time', () => {
  // The clocks change at 2:00 AM on the second Sunday of March: 8 March 2026 and 14 March 2027.
  for (const [year, day] of [
    [2026, 8],
    [2027, 14],
  ] as const) {
    assert.equal(weekdayOf(wall(year, 3, day)), 0)
    const change = Date.UTC(year, 2, day, 7, 0)
    assert.deepEqual(plain(change - 60000), wall(year, 3, day, 1, 59), 'the last minute of standard time')
    assert.deepEqual(plain(change), wall(year, 3, day, 3, 0), 'the first minute of daylight time')
    // 1:59 AM exists, and so does 3:00 AM; nothing between them does.
    assert.equal(instantOf(wall(year, 3, day, 1, 59)), change - 60000)
    assert.equal(instantOf(wall(year, 3, day, 3, 0)), change)
    for (const minute of [0, 1, 15, 30, 59]) {
      const moved = instantOf(wall(year, 3, day, 2, minute))
      assert.equal(moved, change, `2:${String(minute).padStart(2, '0')} AM does not exist`)
      assert.deepEqual(plain(moved), wall(year, 3, day, 3, 0))
    }
    // The day is 23 hours long, and the days either side are whole.
    assert.equal(instantOf(wall(year, 3, day + 1)) - instantOf(wall(year, 3, day)), 23 * HOUR)
    assert.equal(instantOf(wall(year, 3, day)) - instantOf(wall(year, 3, day - 1)), 24 * HOUR)
    assert.equal(instantOf(wall(year, 3, day - 1, 2, 30)), Date.UTC(year, 2, day - 1, 7, 30), 'the day before has its 2:30 AM')
    assert.equal(instantOf(wall(year, 3, day + 1, 2, 30)), Date.UTC(year, 2, day + 1, 6, 30), 'and so has the day after')
  }
})

test('clock: the hour that autumn repeats means its first occurrence', () => {
  // The clocks go back at 2:00 AM on the first Sunday of November: 1 November 2026 and 7 November 2027.
  for (const [year, day] of [
    [2026, 1],
    [2027, 7],
  ] as const) {
    assert.equal(weekdayOf(wall(year, 11, day)), 0)
    const change = Date.UTC(year, 10, day, 6, 0)
    assert.deepEqual(plain(change - 60000), wall(year, 11, day, 1, 59), 'the last minute of daylight time')
    assert.deepEqual(plain(change), wall(year, 11, day, 1, 0), 'and the clock reads 1:00 AM again')
    for (const minute of [0, 20, 59]) {
      const first = instantOf(wall(year, 11, day, 1, minute))
      assert.equal(first, change - HOUR + minute * 60000, 'the first 1 o’clock, still on daylight time')
      assert.deepEqual(plain(first + HOUR), wall(year, 11, day, 1, minute), 'an hour later the clock reads the same')
    }
    assert.equal(instantOf(wall(year, 11, day, 0, 59)), change - HOUR - 60000)
    assert.equal(instantOf(wall(year, 11, day, 2, 0)), change + HOUR)
    // The day is 25 hours long.
    assert.equal(instantOf(wall(year, 11, day + 1)) - instantOf(wall(year, 11, day)), 25 * HOUR)
  }
})

test('clock: the page address carries a Tampa date and time, and nothing malformed is read', () => {
  assert.deepEqual(parseAt('2026-12-19T19:00'), wall(2026, 12, 19, 19, 0))
  assert.equal(formatAt(wall(2026, 12, 19, 19, 0)), '2026-12-19T19:00')
  assert.equal(formatAt(wall(2027, 1, 3, 6, 5)), '2027-01-03T06:05')
  assert.deepEqual(parseAt('2028-02-29T00:00'), wall(2028, 2, 29, 0, 0), 'a leap day')
  for (const bad of [
    null,
    undefined,
    '',
    'now',
    '2026-12-19',
    '2026-12-19T19',
    '2026-12-19T19:00:00',
    '2026-12-19T19:00Z',
    '2026-12-19 19:00',
    '2026-13-01T00:00',
    '2026-00-10T00:00',
    '2026-02-29T12:00',
    '2026-04-31T12:00',
    '2026-12-19T24:00',
    '2026-12-19T19:60',
    '26-12-19T19:00',
    '2026-12-19T19:00 ',
    '2026-12-19T7:00',
    '1899-12-31T00:00',
  ])
    assert.equal(parseAt(bad), undefined, String(bad))
  // What is read is written back the same.
  for (const text of ['2026-01-31T11:30', '2027-01-30T13:00', '2026-06-21T05:55']) assert.equal(formatAt(parseAt(text)!), text)
  // A time in the skipped hour is a real address: the clock shows the first real time for it.
  const skipped = parseAt('2026-03-08T02:30')!
  assert.equal(formatAt(plain(instantOf(skipped))), '2026-03-08T03:00')
})

test('clock: the slider, the day stepper and the words beside them', () => {
  const w = wall(2026, 12, 19, 19, 0)
  assert.equal(minutesOf(w), 1140)
  assert.deepEqual(atMinutes(w, 0), wall(2026, 12, 19, 0, 0))
  assert.deepEqual(atMinutes(w, 1439), wall(2026, 12, 19, 23, 59))
  assert.deepEqual(atMinutes(w, 545), wall(2026, 12, 19, 9, 5))
  // The slider cannot leave the day.
  assert.deepEqual(atMinutes(w, -30), wall(2026, 12, 19, 0, 0))
  assert.deepEqual(atMinutes(w, 5000), wall(2026, 12, 19, 23, 59))
  for (let m = 0; m < 1440; m += 5) assert.equal(minutesOf(atMinutes(w, m)), m)

  assert.deepEqual(shiftDays(w, 1), wall(2026, 12, 20, 19, 0))
  assert.deepEqual(shiftDays(w, -19), wall(2026, 11, 30, 19, 0))
  assert.deepEqual(shiftDays(w, 13), wall(2027, 1, 1, 19, 0), 'over the end of a year')
  assert.deepEqual(shiftDays(wall(2028, 2, 28, 8, 0), 1), wall(2028, 2, 29, 8, 0), 'into a leap day')
  // Stepping a day keeps the clock time, across a change of the clocks too.
  assert.equal(instantOf(shiftDays(wall(2026, 3, 7, 12, 0), 1)) - instantOf(wall(2026, 3, 7, 12, 0)), 23 * HOUR)
  assert.equal(sameDay(w, wall(2026, 12, 19, 0, 0)), true)
  assert.equal(sameDay(w, wall(2026, 12, 20, 19, 0)), false)
  assert.equal(dayNumber(wall(2026, 12, 20)) - dayNumber(wall(2026, 12, 19)), 1)
  assert.equal(dayNumber(wall(2027, 1, 1)) - dayNumber(wall(2026, 1, 1)), 365)

  assert.equal(timeText(wall(2026, 12, 19, 21, 0)), '9:00 PM')
  assert.equal(timeText(wall(2026, 12, 19, 0, 0)), '12:00 AM')
  assert.equal(timeText(wall(2026, 12, 19, 0, 5)), '12:05 AM')
  assert.equal(timeText(wall(2026, 12, 19, 12, 0)), '12:00 PM')
  assert.equal(timeText(wall(2026, 12, 19, 12, 30)), '12:30 PM')
  assert.equal(timeText(wall(2026, 12, 19, 23, 59)), '11:59 PM')
  assert.equal(timeText(wall(2026, 12, 19, 7, 0)), '7:00 AM')
  assert.equal(dayText(wall(2026, 12, 19)), 'Sat, Dec 19, 2026')
  assert.equal(dayText(wall(2027, 1, 30)), 'Sat, Jan 30, 2027')
  assert.equal(dayText(wall(2026, 7, 4)), 'Sat, Jul 4, 2026')
  // No word here uses the dash the house style forbids.
  assert.ok(!(timeText(w) + dayText(w)).includes('\u2014'))

  assert.equal(nextMinute(Date.UTC(2026, 11, 20, 5, 0, 0)), Date.UTC(2026, 11, 20, 5, 1, 0), 'on the minute, the next is a whole minute on')
  assert.equal(nextMinute(Date.UTC(2026, 11, 20, 5, 0, 59, 999)), Date.UTC(2026, 11, 20, 5, 1, 0))
  assert.equal(wallOf(nextMinute(Date.UTC(2026, 5, 1, 13, 22, 31))).second, 0, 'a whole minute on Tampa’s clock too')
})

test('clock: a chosen date stays within twelve months of today', () => {
  const now = instantOf(wall(2026, 12, 20, 14, 37))
  const { from, to } = yearAround(now)
  assert.deepEqual(plain(from), wall(2025, 12, 20, 0, 0))
  assert.deepEqual(plain(to), wall(2027, 12, 20, 23, 59))
  assert.equal(clampToYear(now, now), now)
  const event = instantOf(wall(2026, 1, 31, 11, 30))
  assert.equal(clampToYear(event, now), event, 'January’s invasion is within the year')
  assert.equal(clampToYear(instantOf(wall(2024, 6, 1)), now), from)
  assert.equal(clampToYear(instantOf(wall(2029, 6, 1)), now), to)
  // From a leap day the year before and after end on 28 February.
  const leap = yearAround(instantOf(wall(2028, 2, 29, 9, 0)))
  assert.deepEqual(plain(leap.from), wall(2027, 2, 28, 0, 0))
  assert.deepEqual(plain(leap.to), wall(2029, 2, 28, 23, 59))
})

/** A stand-in for the page's timers: a hand-wound clock and the timeouts set against it. */
function timers(start: number) {
  let time = start,
    ids = 0
  const set = new Map<number, { fn: () => void; due: number }>()
  let made = 0,
    cancelled = 0
  return {
    now: () => time,
    later: (fn: () => void, ms: number) => {
      made++
      set.set(++ids, { fn, due: time + ms })
      return ids
    },
    cancel: (handle: unknown) => {
      if (set.delete(handle as number)) cancelled++
    },
    /** Moves time on, firing what falls due, in order. */
    advance(ms: number) {
      const end = time + ms
      for (;;) {
        const next = [...set.entries()].filter(([, t]) => t.due <= end).sort((a, b) => a[1].due - b[1].due)[0]
        if (!next) break
        set.delete(next[0])
        time = Math.max(time, next[1].due)
        next[1].fn()
      }
      time = end
    },
    get waiting() {
      return set.size
    },
    get made() {
      return made
    },
    get cancelled() {
      return cancelled
    },
  }
}

test('clock: live it follows the real time, held it stays put, and "Now" lets it go', () => {
  const t = timers(instantOf(wall(2026, 12, 20, 9, 14)) + 20000)
  const c = clock(t)
  assert.equal(c.live, true)
  assert.equal(c.time(), t.now())
  t.advance(5000)
  assert.equal(c.time(), t.now(), 'live: the real time')
  const chosen = instantOf(wall(2026, 12, 19, 19, 0))
  c.hold(chosen)
  assert.equal(c.live, false)
  t.advance(90000)
  assert.equal(c.time(), chosen, 'held: where it was put, however long passes')
  c.hold(chosen + 300000)
  assert.equal(c.time(), chosen + 300000)
  c.resume()
  assert.equal(c.live, true)
  assert.equal(c.time(), t.now())
})

test('clock: one timer for the next minute, never two, and none while held', () => {
  const start = instantOf(wall(2026, 12, 20, 9, 14)) + 20000
  const t = timers(start)
  const c = clock(t)
  let woken = 0
  const wake = () => void woken++
  assert.equal(c.armed, false)
  assert.equal(t.waiting, 0, 'making a clock sets no timer')
  c.arm(wake)
  assert.equal(c.armed, true)
  assert.equal(t.waiting, 1)
  // Armed again for the same minute, sixty times a second: still the one timer, and no new one made.
  for (let i = 0; i < 600; i++) {
    t.advance(16)
    c.arm(wake)
  }
  assert.equal(t.waiting, 1)
  assert.equal(t.made, 1)
  assert.equal(woken, 0)
  // It fires just after the minute turns, once.
  const due = nextMinute(start)
  t.advance(due - t.now() - 1)
  assert.equal(woken, 0, 'not before the minute')
  t.advance(1 + afterTheMinute)
  assert.equal(woken, 1)
  assert.ok(t.now() >= due)
  assert.equal(c.armed, false, 'a one-shot: it does not set itself again')
  assert.equal(t.waiting, 0)
  t.advance(180000)
  assert.equal(woken, 1, 'nothing more until a frame arms it')
  // The frame that the wake asked for arms the next.
  c.arm(wake)
  assert.equal(t.waiting, 1)
  t.advance(60000)
  assert.equal(woken, 2)

  // Held, no timer is set, and the one that was set is cancelled.
  c.arm(wake)
  assert.equal(t.waiting, 1)
  c.hold(start)
  assert.equal(c.armed, false)
  assert.equal(t.waiting, 0)
  c.arm(wake)
  assert.equal(t.waiting, 0, 'a held clock arms nothing')
  t.advance(600000)
  assert.equal(woken, 2)
  // "Now" sets none by itself either: the next drawn frame does.
  c.resume()
  assert.equal(t.waiting, 0)
  c.arm(wake)
  assert.equal(t.waiting, 1)
  // Disarmed (the page hidden, the scene gone), nothing fires.
  c.disarm()
  assert.equal(c.armed, false)
  assert.equal(t.waiting, 0)
  t.advance(600000)
  assert.equal(woken, 2)
  c.disarm()
  assert.equal(t.cancelled, 2, 'cancelling twice cancels once')
})

test('clock: a timer that outlives its cancelling wakes nothing', () => {
  // A page whose clearTimeout did nothing would still be safe.
  let time = instantOf(wall(2026, 6, 1, 8, 0)) + 1000
  const pending: (() => void)[] = []
  const c = clock({ now: () => time, later: (fn) => void pending.push(fn), cancel: () => {} })
  let woken = 0
  c.arm(() => void woken++)
  c.hold(time)
  c.resume()
  time += 61000
  c.arm(() => void woken++)
  assert.equal(pending.length, 2)
  pending[0]()
  assert.equal(woken, 0, 'the cancelled one is ignored')
  pending[1]()
  assert.equal(woken, 1)
})
