// Life in the air (src/atlas/life/airways.ts): the runways as the atlas maps them, circuits on
// the side given for each runway, aircraft mostly by day, and helicopters at the scene's own
// rooftop helipads.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { instantOf } from '../src/atlas/clock'
import { local, type AtlasData } from '../src/atlas/geo'
import { airLife, circuits, flight, strips } from '../src/atlas/life/airways'
import { census } from '../src/atlas/life/schedule'
import { helipads } from '../src/atlas/street/surround'
import { islandBuildings } from '../src/content/island'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const pads = helipads(islandBuildings)
const air = airLife(atlas, () => 0.72, () => pads)
const at = (year: number, month: number, day: number, hour: number, minute = 0) => instantOf({ year, month, day, hour, minute })
const list = census(60)
const about = (sim: number, from = air) => {
  list.clear()
  for (const stream of from.streams) stream.each(sim, list)
  return list.items.slice(0, list.n)
}

test('the two mapped runways are flown four ways, each named for the way it points', () => {
  assert.deepEqual(air.field.map((s) => s.name).sort(), ['04', '18', '22', '36'])
  const heading = (name: string) => {
    const s = air.field.find((one) => one.name === name)!
    return ((Math.atan2(s.way[0], -s.way[1]) * 180) / Math.PI + 360) % 360
  }
  // 04/22 runs north-east and south-west; 18/36 a little west of north and east of south.
  assert.ok(Math.abs(heading('04') - 40) < 12 && Math.abs(heading('22') - 220) < 12)
  assert.ok(Math.abs(heading('18') - 180) < 12 && (heading('36') > 348 || heading('36') < 12))
  for (const s of air.field) {
    assert.ok(s.long > 700 && s.long < 1200 && s.wide > 15 && s.wide < 50)
    // Its ends are on the mapped runway.
    const ring = atlas.areas.filter((a) => a.kind === 'runway').map((a) => a.p.map(local))
    for (const end of [s.start, s.end]) assert.ok(ring.some((r) => r.some((p) => Math.hypot(p[0] - end[0], p[1] - end[1]) < 30)))
  }
})

test('circuits are flown on the side given for each runway: 04 and 36 right, 22 and 18 left', () => {
  assert.deepEqual(circuits, { '04': 1, '36': 1, '22': -1, '18': -1 })
  for (const s of air.field) {
    const track = air.movement('circuit', s, air.stands[0])
    assert.ok(track, `no circuit on ${s.name}`)
    let far = 0,
      top = 0
    for (let i = 0; i < track.path.n; i++) {
      const dx: number = track.path.x[i] - s.start[0],
        dz: number = track.path.z[i] - s.start[1]
      // Metres to the right of the way the runway is flown.
      const right: number = -dx * s.way[1] + dz * s.way[0]
      top = Math.max(top, track.path.y[i])
      if (track.path.y[i] < 40) continue
      if (Math.abs(right) > 60) assert.equal(Math.sign(right), s.side, `the circuit of ${s.name} strays to the wrong side`)
      far = Math.max(far, right * s.side)
    }
    assert.ok(far > flight.wide * 0.9, `the circuit of ${s.name} is ${far.toFixed(0)} m wide`)
    assert.ok(top > flight.circuit * 0.95 && top < flight.circuit + 5)
    // It begins and ends at rest on the ground.
    assert.ok(track.path.y[0] < 1.2 && track.path.y[track.path.n - 1] < 1.2)
    for (let i = 0; i < track.path.n; i++) assert.ok(track.path.y[i] > 0.5)
  }
})

test('every movement is made on every runway from every stand', () => {
  assert.ok(air.stands.length >= 4)
  for (const s of air.field)
    for (const kind of ['depart', 'arrive', 'circuit'] as const)
      for (const stand of air.stands) {
        const track = air.movement(kind, s, stand)
        assert.ok(track && track.duration > 60 && track.duration < 11 * 60, `${kind} on ${s.name}: ${track?.duration.toFixed(0)} s`)
        for (let i = 1; i < track.path.n; i++) assert.ok(track.t[i] >= track.t[i - 1] && track.v[i] > 0 && track.v[i] <= flight.air + 0.01)
      }
})

test('aircraft fly mostly by day, a few in the evening and hardly any at night', () => {
  const started = (from: number, hours: number) => {
    const ids = new Set<number>()
    for (let minute = 0; minute < hours * 60; minute++) for (const s of about(from + minute * 60000)) if (s.model === 'aeroplane') ids.add(s.id)
    return ids.size
  }
  let day = 0,
    evening = 0,
    night = 0
  for (const date of [21, 22, 23, 24]) {
    day += started(at(2026, 12, date, 7), 12)
    evening += started(at(2026, 12, date, 19), 2.5)
    night += started(at(2026, 12, date, 22), 8)
  }
  assert.ok(day > 120 && day < 320, `${day} by day over four days`)
  assert.ok(evening > 0 && evening < day / 8, `${evening} in the evening`)
  assert.ok(night < day / 20, `${night} at night`)
  // Never more than a few at once, and none of them anything but a light aircraft.
  for (let minute = 0; minute < 12 * 60; minute += 2) assert.ok(about(at(2026, 12, 21, 7) + minute * 60000).filter((s) => s.model === 'aeroplane').length <= 4)
})

test('helicopters land on the scene’s own rooftop helipads, and only there', () => {
  assert.equal(pads.length, 2)
  // The pads are on the hospital's roof at the island's northern tip, well above the ground.
  for (const [x, y, z] of pads) assert.ok(x > -300 && x < 100 && z < -1600 && y > 15)
  let visits = 0
  for (let n = 0; n < 2400; n++) {
    const trip = air.visits.at(n + 150000000)
    if (!trip) continue
    visits++
    assert.ok(pads.includes(trip.pad))
    assert.ok(trip.lands > trip.from && trip.lifts > trip.lands + 3 * 60000 && trip.to > trip.lifts)
    // Landed, the helicopter stands on its pad with its rotor above it.
    const landed = about((trip.lands + trip.lifts) / 2).filter((s) => s.id === trip.id)
    assert.equal(landed.length, 2)
    const body = landed.find((s) => s.model === 'helicopter')!,
      blades = landed.find((s) => s.model === 'rotor')!
    assert.ok(Math.hypot(body.x - trip.pad[0], body.z - trip.pad[2]) < 0.5 && Math.abs(body.y - trip.pad[1]) < 0.3)
    assert.ok(blades.y > body.y + 2 && body.speed < 0.01)
    // The rotor is still while it stands, and turning as it comes in.
    const still = about((trip.lands + trip.lifts) / 2 + 2000).find((s) => s.id === trip.id && s.model === 'rotor')!
    assert.equal(still.turn, blades.turn)
  }
  // Occasional: a handful a day, by day and by night.
  assert.ok(visits > 2400 * 0.04 && visits < 2400 * 0.2, `${visits} visits in 2400 places`)
  // With no pads known, as before the island's buildings arrive, there are none.
  const bare = airLife(atlas, () => 0.72, () => [])
  for (let hour = 0; hour < 24; hour++) assert.ok(!about(at(2026, 12, 21, hour, 26), bare).some((s) => s.model === 'helicopter'))
})

test('the airfield shows its lights through the lamps hook, and the same time gives the same sky', () => {
  const lights: number[][] = []
  for (const stream of air.streams) stream.lamps?.(at(2026, 12, 21, 21), (x, y, z, _turn, long, across, r, g, b) => lights.push([x, y, z, long, across, r, g, b]))
  assert.ok(lights.length > 50 && lights.length < 120)
  // Green at a threshold, red at a far end, and one beacon above the field.
  assert.ok(lights.some((l) => l[6] > l[5] * 2) && lights.some((l) => l[5] > l[6] * 3) && lights.filter((l) => l[1] > 10).length === 1)
  const sim = at(2026, 12, 21, 11, 30) + 20500
  const picture = () => about(sim).map((s) => [s.id, s.model, s.x, s.y, s.z, s.turn, s.pitch, s.roll, s.fade])
  const first = picture()
  assert.ok(first.length >= 2)
  about(at(2026, 12, 21, 7, 42))
  about(sim + 3600000)
  assert.deepEqual(picture(), first)
})
