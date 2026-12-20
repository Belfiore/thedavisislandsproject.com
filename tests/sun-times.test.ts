import { test } from 'node:test'
import assert from 'node:assert/strict'
import { afterNoon, civil, golden, horizon, phaseAt, phaseOf, quickPicks, sunDay, sunDayAt, type Phase } from '../src/atlas/sun-times'
import { instantOf, timeText, wallOf, type Wall } from '../src/atlas/clock'
import { island, sunAt } from '../src/atlas/sky'

const MINUTE = 60000,
  HOUR = 3600000
const rad = Math.PI / 180
const day = (year: number, month: number, date: number) => ({ year, month, day: date })
const at = (year: number, month: number, date: number, hour: number, minute = 0): Wall => ({ year, month, day: date, hour, minute })
const clockOf = (ms: number) => timeText(wallOf(ms))

/**
 * Sunrise and sunset by the method of NOAA's solar calculator (the Global Monitoring Laboratory's
 * spreadsheet and page, after Meeus, "Astronomical Algorithms"), worked here on its own, sharing
 * nothing with `sunAt()`: a different series for the sun's longitude, the equation of time in
 * place of sidereal time, and an hour angle solved in closed form in place of root-finding. The
 * tables themselves cannot be fetched from this machine, so this is the reference.
 */
function noaa(year: number, month: number, date: number, lat: number, lon: number) {
  const midnight = Date.UTC(year, month - 1, date)
  const julian = midnight / 86400000 + 2440587.5
  const sun = (jd: number) => {
    const t = (jd - 2451545) / 36525
    const mean = (((280.46646 + t * (36000.76983 + t * 0.0003032)) % 360) + 360) % 360
    const anomaly = 357.52911 + t * (35999.05029 - 0.0001537 * t)
    const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t)
    const centre =
      Math.sin(anomaly * rad) * (1.914602 - t * (0.004817 + 0.000014 * t)) + Math.sin(2 * anomaly * rad) * (0.019993 - 0.000101 * t) + Math.sin(3 * anomaly * rad) * 0.000289
    const node = 125.04 - 1934.136 * t
    const apparent = mean + centre - 0.00569 - 0.00478 * Math.sin(node * rad)
    const obliquity = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(node * rad)
    const declination = Math.asin(Math.sin(obliquity * rad) * Math.sin(apparent * rad)) / rad
    const y = Math.tan((obliquity / 2) * rad) ** 2
    const equation =
      (4 *
        (y * Math.sin(2 * mean * rad) -
          2 * eccentricity * Math.sin(anomaly * rad) +
          4 * eccentricity * y * Math.sin(anomaly * rad) * Math.cos(2 * mean * rad) -
          0.5 * y * y * Math.sin(4 * mean * rad) -
          1.25 * eccentricity * eccentricity * Math.sin(2 * anomaly * rad))) /
      rad
    return { declination, equation }
  }
  const event = (rising: boolean) => {
    // Minutes after 0:00 UTC, refined at the time found, as NOAA's page does.
    let minutes = 720
    for (let pass = 0; pass < 3; pass++) {
      const { declination, equation } = sun(julian + minutes / 1440)
      const hourAngle = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(declination * rad)) - Math.tan(lat * rad) * Math.tan(declination * rad)) / rad
      minutes = 720 - 4 * (lon + (rising ? hourAngle : -hourAngle)) - equation
    }
    return midnight + minutes * MINUTE
  }
  return { sunrise: event(true), sunset: event(false) }
}

test('sun times: sunrise and sunset agree with NOAA’s method within two minutes, in June and in December', () => {
  // From memory of published tables for Tampa, not re-fetched in this session: 21 June about
  // 6:35 AM and 8:29 PM EDT, 21 December about 7:17 AM and 5:40 PM EST. They are not the test;
  // the independent calculation above is. They are here as a check that it is the right city.
  const remembered = [
    { date: day(2026, 6, 21), sunrise: at(2026, 6, 21, 6, 35), sunset: at(2026, 6, 21, 20, 29) },
    { date: day(2026, 12, 21), sunrise: at(2026, 12, 21, 7, 17), sunset: at(2026, 12, 21, 17, 40) },
  ]
  const measured: string[] = []
  for (const { date, sunrise, sunset } of remembered) {
    const ours = sunDay(date)
    const reference = noaa(date.year, date.month, date.day, island.lat, island.lon)
    const rise = (ours.sunrise! - reference.sunrise) / 1000,
      set = (ours.sunset! - reference.sunset) / 1000
    measured.push(`${date.year}-${date.month}-${date.day}: sunrise ${clockOf(ours.sunrise!)} (${rise.toFixed(1)} s from NOAA's method), sunset ${clockOf(ours.sunset!)} (${set.toFixed(1)} s)`)
    assert.ok(Math.abs(rise) < 120, `sunrise ${rise} s from NOAA's method`)
    assert.ok(Math.abs(set) < 120, `sunset ${set} s from NOAA's method`)
    // In fact the two agree to a few seconds, so the low-precision formula is kept.
    assert.ok(Math.abs(rise) < 10 && Math.abs(set) < 10)
    // And within a few minutes of the tables as remembered.
    assert.ok(Math.abs(ours.sunrise! - instantOf(sunrise)) < 3 * MINUTE)
    assert.ok(Math.abs(ours.sunset! - instantOf(sunset)) < 3 * MINUTE)
  }
  // The figures are printed for the record of the run.
  console.log(measured.join('\n'))
  // And on the two equinoxes, and the event dates the atlas knows.
  for (const date of [day(2026, 3, 20), day(2026, 9, 22), day(2026, 12, 19), day(2026, 1, 31), day(2027, 1, 30)]) {
    const ours = sunDay(date)
    const reference = noaa(date.year, date.month, date.day, island.lat, island.lon)
    assert.ok(Math.abs(ours.sunrise! - reference.sunrise) < 3000, `sunrise on ${date.year}-${date.month}-${date.day}: ${ours.sunrise! - reference.sunrise} ms`)
    assert.ok(Math.abs(ours.sunset! - reference.sunset) < 3000, `sunset on ${date.year}-${date.month}-${date.day}: ${ours.sunset! - reference.sunset} ms`)
  }
})

test('sun times: each time is the moment the sun stands at its height, and they come in order', () => {
  // Every tenth day of a year, across both changes of the clocks.
  for (let n = 0; n < 366; n += 10) {
    const w = wallOf(instantOf(at(2026, 1, 1, 12)) + n * 24 * HOUR)
    const d = sunDay(w)
    assert.ok(d.dawn !== undefined && d.sunrise !== undefined && d.sunset !== undefined && d.dusk !== undefined)
    assert.ok(Math.abs(sunAt(d.sunrise!).elevation - horizon) < 0.001)
    assert.ok(Math.abs(sunAt(d.sunset!).elevation - horizon) < 0.001)
    assert.ok(Math.abs(sunAt(d.dawn!).elevation - civil) < 0.001)
    assert.ok(Math.abs(sunAt(d.dusk!).elevation - civil) < 0.001)
    assert.ok(d.dawn! < d.sunrise! && d.sunrise! < d.noon && d.noon < d.sunset! && d.sunset! < d.dusk!)
    // All of them fall on the Tampa date asked for.
    for (const moment of [d.dawn!, d.sunrise!, d.noon, d.sunset!, d.dusk!]) {
      const on = wallOf(moment)
      assert.deepEqual([on.year, on.month, on.day], [w.year, w.month, w.day])
    }
    // Noon is the top: the sun is lower a minute either side, and it stands due south.
    const top = sunAt(d.noon).elevation
    assert.ok(sunAt(d.noon - MINUTE).elevation < top && sunAt(d.noon + MINUTE).elevation < top)
    assert.ok(Math.abs(sunAt(d.noon).azimuth - 180) < 0.2)
    // Twilight in Tampa lasts 22 to 27 minutes, and the day 10 hours 20 to 13 hours 57.
    const twilight = (d.sunrise! - d.dawn!) / MINUTE
    assert.ok(twilight > 21 && twilight < 28, `twilight of ${twilight} minutes`)
    const length = (d.sunset! - d.sunrise!) / HOUR
    assert.ok(length > 10.3 && length < 14, `a day of ${length} hours`)
    // Any moment of the day gives the same day.
    assert.deepEqual(sunDayAt(instantOf({ ...w, hour: 0, minute: 0 })), d)
    assert.deepEqual(sunDayAt(instantOf({ ...w, hour: 23, minute: 59 })), d)
  }
  // The longest day is in June and the shortest in December.
  const span = (d: ReturnType<typeof sunDay>) => d.sunset! - d.sunrise!
  assert.ok(span(sunDay(day(2026, 6, 21))) > span(sunDay(day(2026, 5, 21))))
  assert.ok(span(sunDay(day(2026, 12, 21))) < span(sunDay(day(2026, 11, 21))))
  // On the two days the clocks change, the clock times move an hour and the sun does not.
  const before = sunDay(day(2026, 3, 7)),
    after = sunDay(day(2026, 3, 8))
  assert.ok(Math.abs(after.sunrise! - before.sunrise! - 24 * HOUR) < 2 * MINUTE)
  assert.equal(wallOf(before.sunrise!).hour, 6)
  assert.equal(wallOf(after.sunrise!).hour, 7)
  // Nothing is written down: another place gives other times.
  const miami = sunDay(day(2026, 6, 21), { lon: -80.19, lat: 25.76 })
  assert.ok(miami.sunrise! < sunDay(day(2026, 6, 21)).sunrise!, 'the sun rises earlier farther east')
  // Where the sun does not set, the times are left out.
  const north = sunDay(day(2026, 6, 21), { lon: -82.455, lat: 80 })
  assert.equal(north.sunrise, undefined)
  assert.equal(north.sunset, undefined)
  assert.ok(Number.isFinite(north.noon))
})

test('sun times: the parts of the day are told by the sun’s height', () => {
  assert.equal(civil, -6)
  assert.equal(golden, 6)
  assert.equal(horizon, -0.833)
  const cases: [number, Phase, Phase][] = [
    [-40, 'Night', 'Night'],
    [-6.01, 'Night', 'Night'],
    [-6, 'Dawn', 'Dusk'],
    [-3, 'Dawn', 'Dusk'],
    [-0.833, 'Dawn', 'Dusk'],
    [-0.01, 'Dawn', 'Dusk'],
    [0, 'Golden hour', 'Golden hour'],
    [3, 'Golden hour', 'Golden hour'],
    [6, 'Golden hour', 'Golden hour'],
    [6.01, 'Day', 'Day'],
    [48, 'Day', 'Day'],
    [85, 'Day', 'Day'],
  ]
  for (const [elevation, morning, evening] of cases) {
    assert.equal(phaseOf(elevation, false), morning, `${elevation} degrees before noon`)
    assert.equal(phaseOf(elevation, true), evening, `${elevation} degrees after noon`)
  }
})

test('sun times: a day runs Night, Dawn, Golden hour, Day, Golden hour, Dusk, Night, once each', () => {
  for (const date of [day(2026, 12, 19), day(2026, 6, 21), day(2026, 3, 8), day(2026, 11, 1), day(2027, 1, 30)]) {
    const d = sunDay(date)
    const start = instantOf({ ...date, hour: 0, minute: 0 }),
      end = instantOf({ ...date, hour: 23, minute: 59 })
    const order: Phase[] = []
    for (let ms = start; ms <= end; ms += MINUTE) {
      const phase = phaseAt(ms)
      if (phase !== order.at(-1)) order.push(phase)
      // The label agrees with the sun and with the side of noon. The sun is in the west half of
      // the sky from solar noon to solar midnight, which in Tampa falls a little after 12 AM, so
      // the first minutes of a date still belong to the evening before: night either way.
      const midnight = d.noon - 12 * HOUR
      if (Math.abs(ms - midnight) > 2 * MINUTE) assert.equal(afterNoon(ms), ms >= d.noon || ms < midnight, `the side of noon at ${clockOf(ms)}`)
      assert.equal(phase, phaseOf(sunAt(ms).elevation, afterNoon(ms)))
      if (ms > midnight + 2 * MINUTE) assert.equal(phase, phaseOf(sunAt(ms).elevation, ms >= d.noon))
    }
    assert.deepEqual(order, ['Night', 'Dawn', 'Golden hour', 'Day', 'Golden hour', 'Dusk', 'Night'])
    // The edges are where the times say: dawn begins at civil twilight, and night at its end.
    assert.equal(phaseAt(d.dawn! - 1000), 'Night')
    assert.equal(phaseAt(d.dawn! + 1000), 'Dawn')
    assert.equal(phaseAt(d.sunrise!), 'Dawn', 'at sunrise the sun’s centre is still below the horizon')
    assert.equal(phaseAt(d.sunrise! + 10 * MINUTE), 'Golden hour')
    assert.equal(phaseAt(d.noon), 'Day')
    assert.equal(phaseAt(d.sunset! - 10 * MINUTE), 'Golden hour')
    assert.equal(phaseAt(d.sunset!), 'Dusk')
    assert.equal(phaseAt(d.dusk! - 1000), 'Dusk')
    assert.equal(phaseAt(d.dusk! + 1000), 'Night')
  }
  // The example in the brief: 9 PM in December is night, and mid-morning is day.
  assert.equal(phaseAt(instantOf(at(2026, 12, 19, 21))), 'Night')
  assert.equal(phaseAt(instantOf(at(2026, 12, 19, 10))), 'Day')
})

test('sun times: the quick picks are computed for the date, and each lands in its part of the day', () => {
  for (const date of [day(2026, 12, 19), day(2026, 6, 21), day(2026, 3, 8), day(2026, 11, 1)]) {
    const picks = quickPicks(date)
    assert.deepEqual(
      picks.map((p) => p.key),
      ['dawn', 'morning', 'lunch', 'afternoon', 'sunset', 'night'],
    )
    assert.deepEqual(
      picks.map((p) => p.label),
      ['Dawn', 'Morning', 'Lunch', 'Afternoon', 'Sunset', 'Night'],
    )
    const of = Object.fromEntries(picks.map((p) => [p.key, p.at]))
    const d = sunDay(date)
    // Sunset is the computed sunset, to the minute.
    assert.ok(Math.abs(of.sunset - d.sunset!) <= 30000)
    assert.equal(of.sunset % MINUTE, 0)
    assert.equal(of.dawn % MINUTE, 0)
    assert.ok(of.dawn > d.dawn! && of.dawn < d.sunrise!)
    assert.equal(phaseAt(of.dawn), 'Dawn')
    assert.equal(phaseAt(of.morning), 'Day')
    assert.equal(phaseAt(of.lunch), 'Day')
    assert.equal(phaseAt(of.afternoon), 'Day')
    assert.equal(phaseAt(of.sunset), 'Dusk')
    assert.equal(phaseAt(of.night), 'Night')
    assert.equal(clockOf(of.morning), '9:00 AM')
    assert.equal(clockOf(of.lunch), '12:30 PM')
    assert.equal(clockOf(of.afternoon), '3:30 PM')
    assert.equal(clockOf(of.night), '9:00 PM')
    // In order through the day, and all on the date asked for.
    for (let i = 1; i < picks.length; i++) assert.ok(picks[i].at > picks[i - 1].at)
    for (const p of picks) assert.equal(wallOf(p.at).day, date.day)
  }
  // Sunset moves with the season: about 5:38 PM in December and 8:29 PM in June.
  const winter = quickPicks(day(2026, 12, 19)).find((p) => p.key === 'sunset')!,
    summer = quickPicks(day(2026, 6, 21)).find((p) => p.key === 'sunset')!
  assert.equal(wallOf(winter.at).hour, 17)
  assert.equal(wallOf(summer.at).hour, 20)
})
