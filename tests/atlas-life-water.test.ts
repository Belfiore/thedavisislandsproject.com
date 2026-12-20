// Life on the water (src/atlas/life/waterways.ts): the lane round the island, the ways out of
// the berths, the windows the race fleet and the water taxi keep, and the one rule the marina
// and the movers share: a boat is never at her dock and under way at once.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { instantOf } from '../src/atlas/clock'
import { boatAway, boatTrip } from '../src/atlas/day-rhythm'
import { local, type AtlasData } from '../src/atlas/geo'
import { harbour, type XY } from '../src/atlas/marina'
import { census, SECOND } from '../src/atlas/life/schedule'
import { exits, passingLevel, raceWindow, taxiRuns, waterLife } from '../src/atlas/life/waterways'
import { shoreField } from '../src/atlas/water'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const land = atlas.land.map((ring) => ring.map((p) => local(p) as XY))
const shore = shoreField(land)
// The harbour as the scene makes it (marina.ts).
const rings = atlas.buildings.map((b) => b.p.map(local) as XY[])
const nearby = (p: XY) => p[0] > 540 && p[1] > 1150
const plan = harbour(
  land,
  shore,
  [...atlas.areas.filter((a) => a.kind === 'pier').map((a) => ({ id: a.id, ring: a.p.map(local) as XY[] })), ...atlas.lines.filter((l) => l.kind === 'pier').map((l) => ({ id: l.id, line: l.p.map(local) as XY[] }))],
  rings.map((p): XY => [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length]),
  { blocks: rings.filter((ring) => nearby(ring[0])), ways: atlas.lines.filter((l) => l.kind !== 'pier' && l.p.some((q) => nearby(local(q) as XY))).map((l) => l.p.map(local) as XY[]) },
)
const water = waterLife(land, shore, plan)
const inside = (ring: XY[], x: number, z: number) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
  }
  return hit
}
const onLand = (x: number, z: number) => land.some((ring) => inside(ring, x, z))
const onDeck = (x: number, z: number) => plan.decks.some((deck) => inside(deck.ring, x, z))
const at = (year: number, month: number, day: number, hour: number, minute = 0) => instantOf({ year, month, day, hour, minute })
const list = census(400)
const about = (sim: number, names?: string[]) => {
  list.clear()
  for (const stream of water.streams) if (!names || names.includes(stream.name)) stream.each(sim, list)
  return list.items.slice(0, list.n)
}

test('the lane round the island is in open water and never crosses the bridges', () => {
  assert.ok(water.lane.length > 100)
  for (const [x, z] of water.lane) {
    assert.ok(shore.toLand(x, z) >= 90, `the lane comes within ${shore.toLand(x, z).toFixed(0)} m of the shore`)
    assert.equal(water.blocked(x, z), 0)
  }
  // The gates boats leave the map by are bearings of the lane well clear of the bridges' sector.
  for (const bearing of Object.values(exits)) assert.ok(bearing < 300 || bearing > 352)
})

test('most berths afloat have a way out, and it keeps off the land and the decks', () => {
  let have = 0,
    afloat = 0
  plan.boats.forEach((b, index) => {
    if (b.ashore === 'trailer' || b.kind === 'catamaran') return assert.equal(water.voyageOf(index), null)
    afloat++
    const v = water.voyageOf(index)
    if (!v) return
    have++
    for (const track of [v.out, v.home, v.circuit]) {
      if (!track) continue
      assert.ok(track.duration > 0 && Number.isFinite(track.duration))
      for (let i = 0; i < track.path.n; i++) {
        const x = track.path.x[i],
          z = track.path.z[i]
        // A boat ashore is launched from the water nearest where she lies. A boat afloat lies against
        // her dock or the seawall: within a boat's length of her berth she is where the marina put her.
        if (!b.ashore && Math.hypot(x - b.x, z - b.z) < b.length + 4) continue
        assert.ok(!onLand(x, z), `boat ${index} crosses the land at ${x.toFixed(0)}, ${z.toFixed(0)}`)
        assert.ok(!onDeck(x, z), `boat ${index} crosses a deck at ${x.toFixed(0)}, ${z.toFixed(0)}`)
      }
    }
    // Out ends where home begins: out at the lane or off the map, not at the dock.
    assert.ok(Math.hypot(v.out.path.x[0] - v.home.path.x[v.home.path.n - 1], v.out.path.z[0] - v.home.path.z[v.home.path.n - 1]) < 1)
  })
  assert.ok(have / afloat > 0.9, `${have} of ${afloat} boats have a way out`)
})

test('a boat is never drawn at her dock and under way at once', () => {
  // The marina hides a docked boat when `boatAway` passes a half. The mover that takes her place
  // must be nothing at all until then, and nothing again by the time she is back.
  const noon = at(2026, 12, 19, 12)
  let checked = 0
  plan.boats.forEach((_, index) => {
    const trip = boatTrip(index, noon)
    if (!trip || !water.voyageOf(index)) return
    for (const edge of [trip.leave, trip.back])
      for (let ms = edge - 12 * SECOND; ms <= edge + 12 * SECOND; ms += 250) {
        const mover = about(ms, ['boats from their berths']).find((s) => s.id === 4e6 + index)
        if (!mover || mover.fade <= 0) continue
        checked++
        assert.ok(boatAway(index, ms) > 0.5, `boat ${index} is under way ${(ms - edge) / 1000} s from her time while still drawn at her dock`)
      }
    // Half way through her outing she is out, and her berth is empty.
    assert.ok(boatAway(index, (trip.leave + trip.back) / 2) > 0.5)
  })
  assert.ok(checked > 200, `${checked} moments checked`)
  // And a boat with no trip that day is not among the movers at all.
  const idle = plan.boats.findIndex((_, index) => !boatTrip(index, noon))
  assert.ok(idle >= 0)
  for (let hour = 6; hour < 20; hour++) assert.ok(!about(at(2026, 12, 19, hour, 30), ['boats from their berths']).some((s) => s.id === 4e6 + idle))
})

test('the race fleet sails only in the club’s windows, in open water', () => {
  // Thursday evenings in the series season: in 2026, April 16 to October 8.
  assert.ok(raceWindow(at(2026, 7, 16, 19)))
  assert.ok(raceWindow(at(2026, 4, 16, 19)) && raceWindow(at(2026, 10, 8, 19)))
  assert.equal(raceWindow(at(2026, 4, 9, 19)), undefined)
  assert.equal(raceWindow(at(2026, 10, 15, 19)), undefined)
  assert.equal(raceWindow(at(2026, 7, 15, 19)), undefined)
  // The Full Moon series, on the four dates given.
  for (const [y, m, d] of [[2026, 12, 17], [2027, 1, 21], [2027, 2, 18], [2027, 3, 18]]) assert.equal(raceWindow(at(y, m, d, 19, 10))?.night, true)
  assert.equal(raceWindow(at(2026, 12, 18, 19, 10)), undefined)
  const racing = (sim: number) => about(sim, ['the race fleet']).length
  assert.ok(racing(at(2026, 7, 16, 19)) >= 8)
  assert.ok(racing(at(2026, 12, 17, 19, 30)) >= 8)
  // Not before the window, not after it, and not on another evening.
  assert.equal(racing(at(2026, 7, 16, 17, 30)), 0)
  assert.equal(racing(at(2026, 7, 16, 20, 30)), 0)
  assert.equal(racing(at(2026, 7, 15, 19)), 0)
  assert.equal(racing(at(2026, 12, 21, 19)), 0)
  for (const beat of water.beats) for (let i = 0; i < beat.path.n; i++) assert.ok(shore.toLand(beat.path.x[i], beat.path.z[i]) > 150)
})

test('the water taxi runs in its hours and passes off the northern tip', () => {
  // Monday to Thursday 11:30 AM to 6:30 PM; Friday to Sunday to 9:30 PM.
  assert.ok(taxiRuns(at(2026, 12, 21, 12)) && taxiRuns(at(2026, 12, 21, 18, 29)))
  assert.ok(!taxiRuns(at(2026, 12, 21, 11, 29)) && !taxiRuns(at(2026, 12, 21, 18, 30)) && !taxiRuns(at(2026, 12, 21, 20)))
  assert.ok(taxiRuns(at(2026, 12, 18, 21, 29)) && taxiRuns(at(2026, 12, 19, 20)) && taxiRuns(at(2026, 12, 20, 20)))
  assert.ok(!taxiRuns(at(2026, 12, 18, 21, 30)) && !taxiRuns(at(2026, 12, 19, 9)))
  const north = Math.min(...land.flatMap((ring) => ring.map((p) => p[1])))
  let seen = 0
  for (let minute = 0; minute < 24 * 60; minute++) {
    const sim = at(2026, 12, 21, 0) + minute * 60000
    for (const s of about(sim, ['the water taxi'])) {
      seen++
      assert.equal(s.sort, 'water-taxi')
      assert.ok(taxiRuns(sim - 5 * 60000) || taxiRuns(sim), 'the taxi is out of its hours')
      assert.ok(shore.toLand(s.x, s.z) > 100 && s.z < north + 200)
    }
  }
  assert.ok(seen > 20)
})

test('boats pass by day and hardly at all at night, and more at the weekend', () => {
  const count = (from: number) => {
    let n = 0
    for (let minute = 0; minute < 180; minute += 3) n += about(from + minute * 60000, ['boats passing']).length
    return n
  }
  const night = count(at(2026, 12, 21, 1)),
    day = count(at(2026, 12, 21, 13)),
    weekend = count(at(2026, 12, 19, 13))
  assert.ok(day > night * 4 && day > 20, `${day} by day, ${night} by night`)
  assert.ok(weekend > day, `${weekend} at the weekend, ${day} on a weekday`)
  assert.ok(passingLevel(at(2026, 12, 21, 2)) < 0.05 && passingLevel(at(2026, 12, 19, 14)) > passingLevel(at(2026, 12, 21, 14)))
})

test('boats anchor off the beach toward sunset, in open water, and nothing afloat is large', () => {
  assert.equal(about(at(2026, 12, 19, 11), ['boats at anchor']).length, 0)
  assert.ok(about(at(2026, 12, 19, 17, 20), ['boats at anchor']).length >= 3)
  for (const a of water.anchorage) assert.ok(shore.toLand(a.x, a.z) > 40 && water.blocked(a.x, a.z) === 0)
  // Small craft only: no ship, no ferry.
  const small = ['sloop', 'sloop-sail', 'racer', 'racer-sail', 'cruiser', 'runabout', 'skiff', 'tender', 'kayak', 'dinghy']
  for (const hour of [8, 12, 15, 17, 19]) for (const s of about(at(2026, 12, 19, hour, 20))) assert.ok(small.includes(s.model) && s.size < 1.6)
})

test('the same time gives the same water, whatever was asked before', () => {
  const sim = at(2026, 12, 19, 15, 7) + 13500
  const picture = () => about(sim).map((s) => [s.id, s.model, s.x, s.z, s.turn, s.fade, s.speed])
  const first = picture()
  assert.ok(first.length > 5)
  about(at(2026, 7, 16, 19))
  about(sim - 40 * 60000)
  about(sim + 3 * 3600000)
  assert.deepEqual(picture(), first)
})
