// Life on the streets (src/atlas/life/traffic.ts): cars, golf carts, people and cyclists as pure
// functions of a time. The rules that matter most are here: golf carts never on a bridge, the
// weekday's described shape, and the same time giving the same island.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { instantOf } from '../src/atlas/clock'
import { activity } from '../src/atlas/day-rhythm'
import type { AtlasData } from '../src/atlas/geo'
import { census, type Seen } from '../src/atlas/life/schedule'
import { cartTop, streetLife } from '../src/atlas/life/traffic'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const streets = streetLife(atlas)
const at = (year: number, month: number, day: number, hour: number, minute = 0) => instantOf({ year, month, day, hour, minute })
const list = census(460)
const about = (sim: number): Seen[] => {
  list.clear()
  for (const stream of streets.streams) stream.each(sim, list)
  return list.items.slice(0, list.n)
}
// Monday, December 21, 2026, and the Saturday before it.
const monday = at(2026, 12, 21, 0),
  saturday = at(2026, 12, 19, 0)
const HOUR = 3600000
/** How far a place is from the nearest bridge span, in metres. */
const spans = streets.net.edges.filter((e) => e.bridge)
const toSpan = (x: number, z: number) => {
  let best = Infinity
  for (const e of spans)
    for (let i = 1; i < e.line.length; i++) {
      const [ax, az] = e.line[i - 1],
        [bx, bz] = e.line[i]
      const l2 = (bx - ax) ** 2 + (bz - az) ** 2
      const t = l2 ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)) : 0
      best = Math.min(best, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t))
    }
  return best
}

test('golf carts are never on a bridge', () => {
  assert.ok(spans.length >= 2)
  let carts = 0,
    crossing = 0
  for (const day of [monday, saturday])
    for (let minute = 7 * 60; minute < 21 * 60; minute += 1.5)
      for (const s of about(day + minute * 60000)) {
        if (s.sort === 'car' && s.span) crossing++
        if (s.sort !== 'cart') continue
        carts++
        assert.equal(s.model, 'cart')
        assert.equal(s.span, false)
        assert.ok(toSpan(s.x, s.z) > 8, `a golf cart is ${toSpan(s.x, s.z).toFixed(1)} m from a bridge span`)
        assert.ok(s.speed <= cartTop + 0.01)
      }
  assert.ok(carts > 2000, `${carts} golf carts seen`)
  // The check is not empty: cars are on the spans all the while.
  assert.ok(crossing > 500, `${crossing} cars seen on a span`)
})

test('golf carts are fewer after dark, and gone at night', () => {
  const carts = (from: number, hours: number) => {
    let n = 0
    for (let minute = 0; minute < hours * 60; minute += 2) n += about(from + minute * 60000).filter((s) => s.sort === 'cart').length
    return n / (hours * 30)
  }
  // In June the afternoon's carts are in daylight until after eight; in December it is dark by six.
  assert.ok(carts(at(2026, 12, 21, 15), 1.5) > 4)
  assert.ok(carts(at(2026, 12, 21, 18, 15), 1) < carts(at(2026, 6, 15, 18, 15), 1))
  assert.equal(carts(at(2026, 12, 21, 23), 4), 0)
})

test('weekday cars follow the described shape: quiet overnight, a morning peak, a busier evening peak', () => {
  /** The cars that set out in an hour, and the mean number about at once. */
  const hour = (day: number, h: number) => {
    const ids = new Set<number>()
    let sum = 0,
      samples = 0
    for (let ms = day + h * HOUR; ms < day + (h + 1) * HOUR; ms += 20000) {
      const cars = about(ms).filter((s) => s.sort === 'car')
      for (const s of cars) ids.add(s.id)
      sum += cars.length
      samples++
    }
    return { flow: ids.size, about: sum / samples }
  }
  const night = [2, 3, 4].map((h) => hour(monday, h)),
    morning = hour(monday, 7),
    midday = [11, 12, 13].map((h) => hour(monday, h)),
    evening = [16, 17].map((h) => hour(monday, h)),
    late = hour(monday, 21)
  const mean = (list: { flow: number; about: number }[], key: 'flow' | 'about') => list.reduce((n, one) => n + one[key], 0) / list.length
  // Morning and evening far exceed the small hours, in cars setting out and in cars about.
  assert.ok(morning.flow > 8 * mean(night, 'flow') && morning.about > 6 * mean(night, 'about'), `morning ${morning.flow}, night ${mean(night, 'flow')}`)
  assert.ok(mean(evening, 'flow') > 10 * mean(night, 'flow') && mean(evening, 'about') > 8 * mean(night, 'about'))
  // The evening is the day's peak; midday runs at about 60 to 70 percent of it, counted as cars setting out.
  assert.ok(mean(evening, 'flow') > morning.flow)
  const share = mean(midday, 'flow') / mean(evening, 'flow')
  assert.ok(share > 0.52 && share < 0.8, `midday is ${(share * 100).toFixed(0)}% of the evening peak`)
  // Still going at eight, quieter after nine.
  assert.ok(hour(monday, 19).flow > 2 * late.flow && late.flow < 0.25 * mean(evening, 'flow'))
  // The levels behind it say the same: a peak at 7:15, and 4 to 6 PM the highest of the day.
  const level = (h: number, m = 0) => activity('car', monday + h * HOUR + m * 60000)
  assert.ok(level(7, 15) > level(6, 30) && level(7, 15) > level(8, 15) && level(7, 15) > 0.75)
  for (const h of [16, 17]) assert.ok(level(h, 30) > level(7, 15) && level(h, 30) > 0.88)
  for (const h of [11, 12, 13]) assert.ok(level(h, 30) / level(17) > 0.6 && level(h, 30) / level(17) <= 0.7)
  for (const h of [2, 3, 4]) assert.ok(level(h, 30) < 0.08)
  assert.ok(level(20) > 0.35 && level(21, 30) < 0.08)
  // A weekend has no commute: its morning is far quieter than a weekday's.
  assert.ok(hour(saturday, 7).flow < 0.4 * morning.flow)
})

test('people are out early and again late, and few at night', () => {
  const afoot = (day: number, h: number) => {
    let n = 0
    for (let ms = day + h * HOUR; ms < day + (h + 1) * HOUR; ms += 60000) n += about(ms).filter((s) => s.small && s.model === 'person').length
    return n / 60
  }
  assert.ok(afoot(monday, 7) > 20 && afoot(monday, 7) > 6 * afoot(monday, 2))
  assert.ok(afoot(monday, 16) > afoot(monday, 13))
  // A dog goes with its walker, and only with one.
  for (const minute of [7 * 60, 9 * 60 + 20, 17 * 60]) {
    const seen = about(monday + minute * 60000)
    const dogs = seen.filter((s) => s.model === 'dog')
    assert.equal(dogs.length, seen.filter((s) => s.sort === 'dog-walker' && s.model === 'person').length)
    for (const dog of dogs) assert.ok(seen.some((s) => s.sort === 'dog-walker' && s.model === 'person' && Math.hypot(s.x - dog.x, s.z - dog.z) < 3))
  }
})

test('the same time gives the same streets, whatever was asked before', () => {
  const sim = monday + 17 * HOUR + 7 * 60000 + 12345
  const picture = () => about(sim).map((s) => [s.id, s.model, s.x, s.y, s.z, s.turn, s.fade, s.speed, s.span])
  const first = picture()
  assert.ok(first.length > 40)
  about(sim + 5 * HOUR)
  about(saturday + 9 * HOUR)
  about(sim - 1000)
  assert.deepEqual(picture(), first)
  // A second island made from the same atlas agrees with the first.
  const other = streetLife(atlas)
  const again = census(460)
  for (const stream of other.streams) stream.each(sim, again)
  assert.deepEqual(
    again.items.slice(0, again.n).map((s) => [s.id, s.model, s.x, s.y, s.z, s.turn, s.fade, s.speed, s.span]),
    first,
  )
  // A second on, things have moved, and not far.
  const before = new Map(about(sim).map((s) => [s.model + s.id, [s.x, s.z]]))
  let moved = 0
  for (const s of about(sim + 1000)) {
    const was = before.get(s.model + s.id)
    if (!was) continue
    const far = Math.hypot(s.x - was[0], s.z - was[1])
    assert.ok(far < 16, `${s.sort} moved ${far.toFixed(1)} m in a second`)
    if (far > 0.05) moved++
  }
  assert.ok(moved > 30)
})
