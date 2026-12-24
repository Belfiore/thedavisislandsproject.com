// Life on the streets (src/atlas/life/traffic.ts): cars, golf carts, people and cyclists as pure
// functions of a time. The rules that matter most are here: golf carts never on a bridge, the
// weekday's described shape, the same time giving the same island, and the Village's people and
// parked cars standing only where its street model has a pavement or a marked space.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { instantOf } from '../src/atlas/clock'
import { activity } from '../src/atlas/day-rhythm'
import type { AtlasData } from '../src/atlas/geo'
import { room } from '../src/atlas/life'
import { census, type Seen } from '../src/atlas/life/schedule'
import { cartTop, rates, streetLife } from '../src/atlas/life/traffic'
import { stalls, walkLines, walkMargin } from '../src/atlas/life/village'
import { markings, paved } from '../src/atlas/street/ground'
import { length as villageLength, street } from '../src/atlas/street/route'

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
    assert.equal(dogs.length, seen.filter((s) => s.sort === 'dog-walker' && (s.model === 'person' || s.model === 'child')).length)
    for (const dog of dogs) assert.ok(seen.some((s) => s.sort === 'dog-walker' && (s.model === 'person' || s.model === 'child') && Math.hypot(s.x - dog.x, s.z - dog.z) < 3))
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

// The Village (src/atlas/life/village.ts): people on its two pavements and cars in its marked spaces.
const villagers = (sim: number) => {
  list.clear()
  streets.streams.find((s) => s.name === 'people in the Village')!.each(sim, list)
  return list.items.slice(0, list.n).map((s) => ({ ...s }))
}
const standing = (sim: number) => about(sim).filter((s) => s.sort === 'parked').map((s) => ({ ...s }))
/** The mean number over an hour, looked at once a minute. */
const through = (count: (sim: number) => number, day: number, h: number) => {
  let n = 0
  for (let ms = day + h * HOUR; ms < day + (h + 1) * HOUR; ms += 60000) n += count(ms)
  return n / 60
}

test('people in the Village keep to its pavements, and come at lunch and in the evening', () => {
  let seen = 0
  for (const minute of [8 * 60, 12 * 60 + 30, 13 * 60 + 10, 15 * 60 + 30, 19 * 60]) {
    for (const s of villagers(monday + minute * 60000)) {
      const [station, offset] = street(s.x, s.z)
      // On one of the lines people keep, behind the kerb and clear of the shop fronts, and between the two end streets.
      assert.ok(station >= walkMargin - 0.01 && station <= villageLength - walkMargin + 0.01, `station ${station}`)
      assert.ok(walkLines.some((d) => Math.abs(Math.abs(offset) - d) < 0.02), `offset ${offset}`)
      // Standing on the paving there, whatever its height: the walk, or the carriageway where the line crosses Biscayne Avenue.
      assert.ok(Math.abs(s.y - (0.76 + paved(station, offset))) < 0.08, `height ${s.y} at ${station}`)
      assert.ok(s.small && s.model === 'person' && s.speed > 1 && s.speed < 1.4)
      seen++
    }
  }
  assert.ok(seen > 15)
  const people = (day: number, h: number) => through((ms) => villagers(ms).length, day, h)
  // The Village's hours, not the walkers': most at lunch, many in the evening, few between and nobody when its doors are shut.
  assert.ok(people(monday, 12) > 12 && people(monday, 12) < 26)
  assert.ok(people(monday, 19) > 10 && people(monday, 19) < people(monday, 12))
  assert.ok(people(monday, 15) < 0.5 * people(monday, 12))
  assert.ok(people(saturday, 12) > 12)
  // Shut is the level the day's rhythm gives the Village in the small hours: the two are kept in step here.
  assert.equal(rates.stroll.shut, activity('village', monday + 3.5 * HOUR))
  assert.equal(people(monday, 3), 0)
  // Someone walks one way along one line, at a walking pace, and is the same person a few seconds on.
  const sim = monday + 12 * HOUR + 31 * 60000
  const before = new Map(villagers(sim).map((s) => [s.id, s]))
  let followed = 0
  for (const s of villagers(sim + 4000)) {
    const was = before.get(s.id)
    if (!was) continue
    const far = Math.hypot(s.x - was.x, s.z - was.z)
    assert.ok(far > 3.9 && far < 5.7, `moved ${far} m in four seconds`)
    assert.ok(Math.abs(street(s.x, s.z)[1] - street(was.x, was.z)[1]) < 0.02)
    followed++
  }
  assert.ok(followed > 3)
})

test('cars parked in the Village stand in its marked spaces, by the Village’s hours, and never two in one', () => {
  const spaces = stalls()
  // The lidar shows 41 spaces a car can be shown in: every one between two stripes, on the carriageway, short of the kerb.
  assert.ok(spaces.length >= 30 && spaces.length <= 60)
  const bays = markings().bays
  for (const stall of spaces) {
    const bay = bays.find((b) => b.side === stall.side && stall.station > b.from - 6 && stall.station < b.to + 6)
    assert.ok(bay, `a stall at ${stall.station} stands in no bay`)
    assert.ok(stall.offset > bay.inner && stall.offset < bay.outer)
    assert.ok(stall.depth > 5 && stall.depth < 9.5)
    // Neighbours are a car's width and more apart.
    for (const other of spaces) if (other !== stall) assert.ok(Math.hypot(other.x - stall.x, other.z - stall.z) > 2.4)
  }
  let seen = 0
  for (const h of [3, 8, 12.5, 15.5, 19, 21]) {
    const cars = standing(monday + h * HOUR)
    assert.ok(cars.length <= spaces.length)
    for (const car of cars) {
      // In a space: its nose toward the kerb end and short of it, its middle between the stripes' two ends, on the carriageway.
      const stall = spaces.find((s) => Math.abs(s.turn - car.turn) < 1e-6 && Math.hypot(s.x - car.x, s.z - car.z) < 3.3)
      assert.ok(stall, 'a parked car stands in no marked space')
      const [station, offset] = street(car.x, car.z)
      assert.ok(Math.abs(offset) < 10.9 && Math.abs(offset) > 5 && paved(station, offset) < 0.05)
      assert.equal(car.speed, 0)
      assert.ok(car.still && car.grow === 0 && car.lights === 0)
      for (const other of cars) if (other !== car) assert.ok(Math.hypot(other.x - car.x, other.z - car.z) > 2.4, 'two cars in one space')
      seen++
    }
  }
  assert.ok(seen > 40)
  // A car that is there a minute on has not moved.
  const sim = monday + 12 * HOUR + 30 * 60000
  const before = new Map(standing(sim).map((s) => [s.id, s]))
  let stayed = 0
  for (const s of standing(sim + 60000)) {
    const was = before.get(s.id)
    if (!was) continue
    assert.deepEqual([s.x, s.y, s.z, s.turn], [was.x, was.y, was.z, was.turn])
    stayed++
  }
  assert.ok(stayed > 10)
  const parked = (day: number, h: number) => through((ms) => standing(ms).length, day, h)
  // About half the spaces at lunch and in the evening, fewer between, and next to none in the small hours.
  assert.ok(parked(monday, 12) > 0.4 * spaces.length && parked(monday, 12) < 0.75 * spaces.length)
  assert.ok(parked(monday, 19) > 0.35 * spaces.length)
  assert.ok(parked(monday, 15) < 0.6 * parked(monday, 12))
  assert.ok(parked(monday, 3) < 2)
  // They are not traffic: the count of cars on the move is not theirs.
  assert.ok(about(sim).filter((s) => s.sort === 'car').every((s) => !s.still))
})

test('there is room for everything on the streets at its busiest', () => {
  // A mover with no room is not drawn, and one that lost its place for a moment would blink. Through the busy
  // hours of a weekday, a Saturday and a summer Thursday, the most of each model at once fits with some to spare.
  const most: Record<string, number> = {}
  for (const day of [monday, saturday, at(2026, 7, 16, 0)])
    for (const [from, to] of [
      [6, 9],
      [11, 13],
      [15.5, 20],
    ])
      for (let ms = day + from * HOUR; ms < day + to * HOUR; ms += 20000) {
        const now: Record<string, number> = {}
        for (const s of about(ms)) now[s.model] = (now[s.model] ?? 0) + 1
        for (const k in now) most[k] = Math.max(most[k] ?? 0, now[k])
      }
  for (const model of ['saloon', 'tall', 'pickup', 'cart', 'person', 'child', 'dog', 'cyclist'] as const) {
    assert.ok(most[model] > 0, model)
    assert.ok(most[model] <= 0.9 * room[model], `${model}: ${most[model]} at once, room for ${room[model]}`)
  }
})
