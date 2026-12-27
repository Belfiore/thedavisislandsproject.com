// The schedule engine of map life (src/atlas/life/schedule.ts): the movers' clock, the list a
// frame fills, and timetables whose trips depend on their place alone.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { census, ends, faint, replay, SECOND, simClock, timetable, weighted, type Trip } from '../src/atlas/life/schedule'

test('followed live, the movers are on the atlas clock', () => {
  const clock = simClock()
  assert.equal(clock.step(1_000_000, true, true, 0), 1_000_000)
  assert.equal(clock.step(1_000_016, true, true, 16), 1_000_016)
  assert.equal(clock.run, 0)
})

test('held, the movers run on from the held time by the time each frame took', () => {
  const clock = simClock()
  assert.equal(clock.step(5000, false, true, 100), 5000)
  assert.equal(clock.step(5000, false, true, 116), 5016)
  assert.equal(clock.step(5000, false, true, 132), 5032)
  // A frame that took long counts for a quarter of a second and no more.
  assert.equal(clock.step(5000, false, true, 5132), 5282)
  // Set again, it starts from the new time.
  assert.equal(clock.step(9000, false, true, 5148), 9000)
  assert.equal(clock.run, 0)
})

test('with nothing in sight a long look still keeps a held hour to its pace', () => {
  const clock = simClock()
  assert.equal(clock.step(5000, false, true, 100), 5000)
  // The stride would have counted this three-second look as a quarter of a second.
  assert.equal(clock.step(5000, false, true, 3100, Infinity), 8000)
  assert.equal(clock.run, 3000)
  // Caught up out of sight, the movers are not faded as after a jump.
  assert.equal(clock.arrive(true, 3100), 1)
})

test('where nothing may move the held clock does not run on', () => {
  const clock = simClock()
  clock.step(5000, false, false, 0)
  assert.equal(clock.step(5000, false, false, 1000), 5000)
  assert.equal(clock.step(5000, false, false, 2000), 5000)
  assert.equal(clock.arrive(false, 2000), 1)
})

test('a held time is replayed and never drifts into the next hour', () => {
  const clock = simClock()
  let now = 0
  clock.step(0, false, true, now)
  let most = 0
  for (let i = 0; i < (replay / 250) * 2.5; i++) most = Math.max(most, clock.step(0, false, true, (now += 250)))
  assert.ok(most < replay)
  assert.ok(most > replay - 1000)
})

test('after a jump the movers come back in, and are never wholly gone', () => {
  const clock = simClock()
  clock.step(0, false, true, 0)
  assert.equal(clock.arrive(true, 0), faint)
  clock.step(0, false, true, 16)
  assert.ok(clock.arrive(true, 300) > faint && clock.arrive(true, 300) < 1)
  assert.equal(clock.arrive(true, 2000), 1)
  // A jump of the clock starts it again.
  clock.step(3_600_000, false, true, 2016)
  assert.equal(clock.arrive(true, 2016), faint)
})

test('a timetable gives the same trips for a time however it is asked', () => {
  type Hop = Trip & { n: number }
  let made = 0
  const table = timetable<Hop>(1000, 500, 4000, (n, at) => {
    made++
    return n % 3 === 0 ? { n, from: at - 500, to: at + 4000 } : undefined
  })
  const seen = (sim: number) => {
    const out: number[] = []
    table.each(sim, (trip) => out.push(trip.n))
    return out
  }
  const a = seen(10_250)
  assert.deepEqual(a, [9])
  // Asked for other times in between, and going backwards, it answers the same.
  seen(500_000)
  seen(-40_000)
  assert.deepEqual(seen(10_250), a)
  // A frame that follows another works nothing out twice.
  const before = made
  seen(10_260)
  assert.equal(made, before)
  // A trip is in being from its start up to, and not at, its end.
  assert.deepEqual(seen(9000 + 4000 - 1), [9, 12])
  assert.deepEqual(seen(9000 + 4000), [12])
})

test('a trip comes in and goes out at its ends', () => {
  const trip = { from: 0, to: 10_000 }
  assert.equal(ends(trip, 0, 1000, 1000), 0)
  assert.equal(ends(trip, 5000, 1000, 1000), 1)
  assert.ok(ends(trip, 500, 1000, 1000) > 0.4 && ends(trip, 500, 1000, 1000) < 0.6)
  assert.ok(ends(trip, 9900, 1000, 1000) < 0.1)
})

test('the list a frame fills is made once and written over', () => {
  const list = census(2)
  const a = list.next()!
  a.x = 5
  a.fade = 0.2
  assert.ok(list.next())
  assert.equal(list.next(), undefined)
  list.clear()
  const again = list.next()!
  assert.equal(again, a)
  assert.equal(again.fade, 1)
})

test('a weighted choice follows its weights and gives nothing for no weight', () => {
  assert.equal(weighted([1, 1, 2], 0.1), 0)
  assert.equal(weighted([1, 1, 2], 0.3), 1)
  assert.equal(weighted([1, 1, 2], 0.9), 2)
  assert.equal(weighted([0, 0], 0.5), -1)
})

test('a trip that is worked out later is the same trip, and is not made for a time it cannot be in', () => {
  // The same trips given both ways: settled at once, and as a promise with how far from their place's time they can reach.
  let made = 0
  const trip = (n: number, at: number) => (n % 3 ? { from: at - 4 * SECOND, to: at + (20 + (n % 7) * 40) * SECOND, n } : undefined)
  const whole = timetable(5 * SECOND, 10 * SECOND, 300 * SECOND, trip)
  const later = timetable(5 * SECOND, 10 * SECOND, 300 * SECOND, (n, at) => (n % 3 ? { within: (30 + (n % 7) * 40) * SECOND, trip: () => (made++, trip(n, at)) } : undefined))
  const of = (table: { each(sim: number, one: (t: { from: number; to: number; n: number }) => void): void }, sim: number) => {
    const out: number[] = []
    table.each(sim, (t) => out.push(t.n))
    return out
  }
  const start = 1.7e12
  // The clock set to a time, let run, and set back.
  for (const sim of [start, start + 40, start + 1000, start + 3777, start + 90 * SECOND, start + 9000 * SECOND, start + 2000]) assert.deepEqual(of(later, sim), of(whole, sim))
  assert.ok(of(later, start).length > 5)
  // Set to a new time, it works out fewer than all the places a trip there could have come from.
  made = 0
  of(later, start + 5e7)
  assert.ok(made > 0 && made < 45, `${made} worked out of some 62 places`)
  // One that lasts longer than it said is not made at all: it would come into being in the middle of its way.
  const wrong = timetable(5 * SECOND, 10 * SECOND, 300 * SECOND, (n, at) => ({ within: 30 * SECOND, trip: () => ({ from: at, to: at + 40 * SECOND, n }) }))
  assert.deepEqual(of(wrong, start), [])
})
