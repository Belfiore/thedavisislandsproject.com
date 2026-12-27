// Life in the air (src/atlas/life/airways.ts): the runways as the atlas maps them, circuits on
// the side given for each runway and always one being flown, helicopters at the scene's own
// rooftop helipads, and helicopter tours from the airport toward sunset.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { instantOf } from '../src/atlas/clock'
import { local, type AtlasData } from '../src/atlas/geo'
import { airLife, call, circuits, flight, strips, tempo, tour } from '../src/atlas/life/airways'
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
  // Copies: the list's own items are written over at the next look.
  return list.items.slice(0, list.n).map((s) => ({ ...s }))
}
// A tour's helicopter is yellow and the hospital's red: that is how the two are told apart here.
const touring = (s: { model: string; r: number }) => s.model === 'helicopter' && s.r > 0.9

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

test('there is always an aircraft in the circuit, and more come and go by day', () => {
  const planes = (sim: number) => about(sim).filter((s) => s.model === 'aeroplane')
  // Off the ground at every look through four days and nights, but for the pause in the small hours when the
  // runway in use changes: the last of one day's circuits land before the first of the next day's are flown.
  for (const date of [21, 22, 23, 24])
    for (let minute = 0; minute < 24 * 60; minute++) {
      const sim = at(2026, 12, date, 0) + minute * 60000 + 20000
      const hour = minute / 60
      if (hour >= 3.75 && hour < 4.25) continue
      const seen = planes(sim)
      assert.ok(seen.some((s) => s.y > 6), `nothing in the air on the ${date}th at ${hour.toFixed(2)} h`)
      // Never more than a few at once, and none of them anything but a light aircraft.
      assert.ok(seen.length <= 8, `${seen.length} aircraft at once`)
    }
  // Every other place is a circuit at any hour; the places between are for arrivals, departures and more circuits,
  // filled by day, thinly at dawn and in the evening, and not at all at night.
  const places = (from: number, hours: number) => {
    const kinds = { circuit: 0, depart: 0, arrive: 0 }
    const first = Math.ceil(from / tempo.every)
    for (let n = first; n * tempo.every < from + hours * 3600000; n++) {
      const trip = air.flights.at(n)
      if (trip) kinds[trip.kind]++
    }
    return kinds
  }
  const day = places(at(2026, 12, 21, 8), 10),
    night = places(at(2026, 12, 21, 22), 5)
  assert.equal(night.depart + night.arrive, 0)
  assert.ok(night.circuit >= (5 * 3600000) / tempo.every / 2 - 1, `${night.circuit} circuits in five hours of night`)
  assert.ok(day.depart > 20 && day.arrive > 20 && day.circuit > 1.25 * 2 * night.circuit, JSON.stringify(day))
  // A circuit is flown in the time the timetable allows for it, so a landing follows a take-off and never meets one.
  for (const s of air.field) {
    const { out, back } = air.home(s)
    const track = air.movement('circuit', s, out, back)!
    let up = -1,
      down = -1
    for (let i = 0; i < track.path.n; i++)
      if (track.path.y[i] > 1.2) {
        if (up < 0) up = track.t[i]
        down = track.t[i]
      }
    assert.ok(Math.abs(down - up - tempo.aloft / 1000) < 6, `the circuit of ${s.name} is ${(down - up).toFixed(0)} s in the air`)
  }
})

test('aircraft on the ground keep clear of one another', () => {
  // One runway is in use each day, aircraft taxi out from one stand and back to another, and the two ways never run against
  // each other along one line: through the busiest hours no two on the ground are ever within a wingspan's half.
  let pairs = 0
  for (const date of [21, 23, 24, 25])
    for (let second = 0; second < 3 * 3600; second += 3) {
      const down = about(at(2026, 12, date, 10) + second * 1000).filter((s) => s.model === 'aeroplane' && s.fade > 0.5 && s.y < 2)
      for (let i = 0; i < down.length; i++)
        for (let j = i + 1; j < down.length; j++) {
          pairs++
          const gap = Math.hypot(down[i].x - down[j].x, down[i].z - down[j].z)
          assert.ok(gap > 9, `two aircraft ${gap.toFixed(1)} m apart on the ground on the ${date}th`)
        }
    }
  assert.ok(pairs > 500)
  // The runway in use is one for a whole day, and not the same every day.
  const used = new Set<string>()
  for (let date = 1; date <= 28; date++) {
    const names = new Set([6, 9, 12, 15, 18, 21].map((h) => air.inUse(at(2026, 11, date, h))?.name))
    assert.equal(names.size, 1)
    used.add([...names][0]!)
  }
  assert.ok(used.size >= 3)
})

test('helicopters land on the scene’s own rooftop helipads, and only there', () => {
  assert.equal(pads.length, 2)
  // The pads are on the hospital's roof at the island's northern tip, well above the ground.
  for (const [x, y, z] of pads) assert.ok(x > -300 && x < 100 && z < -1600 && y > 15)
  let visits = 0
  for (let n = 0; n < 2400; n++) {
    const trip = air.visits.at(n + 5000000)
    if (!trip) continue
    visits++
    assert.ok(pads.includes(trip.pad))
    assert.ok(trip.lands > trip.from && trip.lifts >= trip.lands + call.least && trip.lifts <= trip.lands + call.most && trip.to > trip.lifts)
    // One is gone before the next comes to the same pad.
    const next = air.visits.at(n + 5000002)
    if (next) assert.ok(next.from > trip.to - 9000)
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
    const coming = [0, 1500].map((ms) => about(trip.lands - 20000 + ms).find((s) => s.id === trip.id && s.model === 'rotor')!.turn)
    assert.notEqual(coming[0], coming[1])
  }
  // On its way in and out none comes near the Taneja Tower or the jibs of its cranes: 78 m tall, east of both pads.
  const middle = local(islandBuildings.find((b) => b.id === 'city-411945')!.ring[0] as [number, number])
  for (let n = 0; n < 60; n++) {
    const trip = air.visits.at(n + 5000000)
    if (!trip) continue
    for (const t of [-40, -20, -10, 0].map((s) => trip.lands + s * 1000).concat([5, 15, 30, 50].map((s) => trip.lifts + s * 1000))) {
      const body = about(t).find((s) => s.id === trip.id && s.model === 'helicopter')
      if (body && body.y < 95) assert.ok(Math.hypot(body.x - middle[0], body.z - middle[1]) > 95, `a helicopter at ${body.x.toFixed(0)}, ${body.z.toFixed(0)}`)
    }
  }
  // Often: most places by day and about a third of them at night, far more than the hospital's own number.
  assert.ok(visits > 2400 * 0.5 && visits < 2400 * 0.8, `${visits} visits in 2400 places`)
  const share = (from: number, hours: number) => {
    let n = 0,
      held = 0
    for (let place = Math.ceil(from / call.every); place * call.every < from + hours * 3600000; place++, n++) if (air.visits.at(place)) held++
    return held / n
  }
  let day = 0,
    night = 0
  for (const date of [21, 22, 23, 24, 25, 26, 27]) {
    day += share(at(2026, 12, date, 8), 12) / 7
    night += share(at(2026, 12, date, 23), 6) / 7
  }
  assert.ok(day > 0.75 && day < 0.95 && night > 0.2 && night < 0.5, `by day ${day.toFixed(2)}, at night ${night.toFixed(2)}`)
  // With no pads known, as before the island's buildings arrive, none come to the hospital.
  const bare = airLife(atlas, () => 0.72, () => [])
  for (let hour = 0; hour < 24; hour++) assert.ok(!about(at(2026, 12, 21, hour, 26), bare).some((s) => s.model === 'helicopter' && !touring(s)))
})

test('a helicopter that was due before the roofs were known comes once they are', () => {
  let known: typeof pads = []
  const late = airLife(atlas, () => 0.72, () => known)
  let seen = 0
  for (let quarter = 0; quarter < 96; quarter++) {
    const sim = at(2026, 12, 19, 0, quarter * 15)
    known = []
    about(sim, late)
    known = pads
    const medical = (from: typeof air) => about(sim + 20000, from).filter((s) => s.model === 'helicopter' && !touring(s)).map((s) => [s.id, s.x, s.y, s.z])
    assert.deepEqual(medical(late), medical(air))
    seen += medical(air).length
  }
  assert.ok(seen > 5, `${seen}`)
})

test('helicopter tours lift from an apron at the airport toward sunset, go round the island off its shore and come back', () => {
  const round = air.round!
  assert.ok(round)
  // The pad is the painted one by the ramp, on the mapped apron there, clear of the stands the aircraft use.
  const inside = (p: [number, number], ring: number[][]) => {
    let odd = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
      if (ring[i][1] > p[1] !== ring[j][1] > p[1] && p[0] < ((ring[j][0] - ring[i][0]) * (p[1] - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) odd = !odd
    return odd
  }
  const aprons = atlas.areas.filter((a) => a.kind === 'apron').map((a) => a.p.map(local))
  assert.ok(aprons.some((ring) => inside(round.pad, ring)))
  for (const stand of air.standing) assert.ok(Math.hypot(stand[0] - round.pad[0], stand[1] - round.pad[1]) > 30)
  // The round begins and ends on the pad, climbs to its height and stays over the water once it is up.
  const path = round.track.path
  const land = atlas.land.map((ring) => ring.map(local))
  assert.ok(Math.hypot(path.x[0] - round.pad[0], path.z[0] - round.pad[1]) < 1 && Math.hypot(path.x[path.n - 1] - round.pad[0], path.z[path.n - 1] - round.pad[1]) < 1)
  let top = 0,
    over = 0,
    high = 0
  for (let i = 0; i < path.n; i++) {
    top = Math.max(top, path.y[i])
    if (path.y[i] < tour.high * 0.9) continue
    high++
    if (land.some((ring) => inside([path.x[i], path.z[i]], ring))) over++
  }
  assert.ok(top > tour.high && top < tour.high + 10 && high > path.n / 2)
  assert.equal(over, 0)
  assert.ok(round.track.duration > 5 * 60 && round.track.duration < 10 * 60, `${round.track.duration.toFixed(0)} s`)
  // Only about the sunset, whatever the season: none at midday or after dark, some in the hour before it.
  const flying = (sim: number) => about(sim).filter(touring).length
  for (const [month, day, sunset] of [
    [12, 21, 17 + 39 / 60],
    [6, 21, 20 + 29 / 60],
  ]) {
    let before = 0
    for (let minute = -70; minute <= 15; minute += 2) before += flying(at(2026, month, day, 0) + (sunset * 60 + minute) * 60000)
    assert.ok(before > 40, `${before} seen about sunset on ${month}/${day}`)
    for (const hours of [-6, -3, 1.2, 3, 8]) assert.equal(flying(at(2026, month, day, 0) + (sunset + hours) * 3600000), 0)
  }
  // Down on the pad its rotor is still turning, and no two are ever on the pad together.
  let seen = 0
  for (let second = 0; second < 90 * 60; second += 4) {
    const sim = at(2026, 12, 21, 16, 20) + second * 1000
    const down = about(sim).filter((s) => touring(s) && s.fade > 0.5 && Math.hypot(s.x - round.pad[0], s.z - round.pad[1]) < 3)
    assert.ok(down.length <= 1)
    if (!down.length) continue
    seen++
    const turn = (ms: number) => about(ms).find((s) => s.id === down[0].id && s.model === 'rotor')?.turn
    const [a, b] = [turn(sim), turn(sim + 300)]
    if (a !== undefined && b !== undefined) assert.notEqual(a, b)
  }
  assert.ok(seen > 20)
})

test('the airfield shows its lights through the lamps hook, and the same time gives the same sky', () => {
  const lights: number[][] = []
  for (const stream of air.streams) stream.lamps?.(at(2026, 12, 21, 21), (x, y, z, _turn, long, across, r, g, b) => lights.push([x, y, z, long, across, r, g, b]))
  // One beacon where the lidar has its mast, white and green by turns. The lamps along the pavement, which stood here as a
  // rule's own until the field was traced, are the field's now (airport-ground.ts), each once: tests/airport.test.ts counts them.
  assert.equal(lights.length, 1)
  assert.ok(Math.hypot(lights[0][0] - 889.2, lights[0][2] - 1083) < 0.5 && lights[0][1] > 16 && lights[0][1] < 18.5)
  const tones = new Set([0, 2400].map((ms) => { let green = false; for (const stream of air.streams) stream.lamps?.(at(2026, 12, 21, 21) + ms, (_x, _y, _z, _t, _l, _a, r, g) => (green = g > r * 2)); return green }))
  assert.equal(tones.size, 2)
  const sim = at(2026, 12, 21, 11, 30) + 20500
  const picture = () => about(sim).map((s) => [s.id, s.model, s.x, s.y, s.z, s.turn, s.pitch, s.roll, s.fade])
  const first = picture()
  assert.ok(first.length >= 2)
  about(at(2026, 12, 21, 7, 42))
  about(sim + 3600000)
  assert.deepEqual(picture(), first)
})
