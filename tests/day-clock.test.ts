import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DAY, formatAt, instantOf, wallOf, yearAround, type Wall } from '../src/atlas/clock'
import { addressOf, dayAt, fixedWord, modelledLit, nightOf, opensLive, otherDay, reading, sameDate, showingOf, skyColours, skyOf, sliderStep, spoken } from '../src/atlas/day-clock'
import { eventLine, eventsAt } from '../src/atlas/calendar'
import { litShare } from '../src/atlas/day-rhythm'
import { daylight, fixedSun, rig } from '../src/atlas/light'
import { linear, sunAt } from '../src/atlas/sky'
import { phaseAt, sunDay } from '../src/atlas/sun-times'
import * as T from 'three'
import { lampGlow, lampHeads, lit, shares, type Lamp } from '../src/atlas/lamps'
import { survey, type SurveyLight } from '../src/content/streetscape'

const wall = (year: number, month: number, day: number, hour = 0, minute = 0): Wall => ({ year, month, day, hour, minute })
const at = (year: number, month: number, day: number, hour = 0, minute = 0) => instantOf(wall(year, month, day, hour, minute))
// The day the owner's brief was written: a Sunday in winter, on standard time.
const now = at(2026, 12, 20, 10, 0)

test('time of day: an address asks for a time on Tampa’s clock, the fixed sun, or nothing', () => {
  assert.equal(opensLive, true, 'the atlas opens on the real time, as the brief asks')
  // Nothing in the address, or nothing readable: the atlas's own opening.
  for (const none of [null, undefined, '', 'tonight', '2026-13-40T25:00', '19:00']) assert.deepEqual(showingOf(none, now), { mode: 'live' }, String(none))
  // A time is that time on the island's clock, whatever clock the reader's machine keeps.
  assert.deepEqual(showingOf('2026-12-19T19:00', now), { mode: 'held', at: at(2026, 12, 19, 19, 0) })
  assert.equal(new Date(at(2026, 12, 19, 19, 0)).toISOString(), '2026-12-20T00:00:00.000Z', '7 PM in Tampa in December is midnight UTC')
  assert.equal(new Date(at(2026, 6, 19, 19, 0)).toISOString(), '2026-06-19T23:00:00.000Z', 'and 11 PM UTC in June: the offset is the zone’s, not fixed')
  // The fixed sun is asked for by name.
  assert.deepEqual(showingOf(fixedWord, now), { mode: 'fixed' })
  // An atlas that did not open live would open under the fixed sun.
  assert.deepEqual(showingOf(null, now, false), { mode: 'fixed' })
  // A date more than twelve months from today is held at the edge of the year either side.
  const { from, to } = yearAround(now)
  assert.deepEqual(showingOf('2031-03-01T08:00', now), { mode: 'held', at: to })
  assert.deepEqual(showingOf('2019-03-01T08:00', now), { mode: 'held', at: from })
  assert.equal(formatAt(wallOf(to)), '2027-12-20T23:59')
  assert.equal(formatAt(wallOf(from)), '2025-12-20T00:00')
})

test('time of day: what is shown goes into the address and comes back the same', () => {
  assert.equal(addressOf({ mode: 'live' }), undefined, 'a live map needs nothing in its address')
  assert.equal(addressOf({ mode: 'fixed' }), 'fixed')
  assert.equal(addressOf({ mode: 'held', at: at(2026, 12, 19, 19, 0) }), '2026-12-19T19:00')
  for (const showing of [{ mode: 'live' as const }, { mode: 'fixed' as const }, { mode: 'held' as const, at: at(2026, 7, 4, 6, 35) }, { mode: 'held' as const, at: at(2027, 1, 30, 11, 30) }])
    assert.deepEqual(showingOf(addressOf(showing), now), showing)
  // The hour that spring skips is moved to the first real time, and reads so in the address.
  assert.equal(addressOf(showingOf('2027-03-14T02:30', now)), '2027-03-14T03:00')
  assert.ok(sliderStep <= 5 && 1440 % sliderStep === 0, 'steps of five minutes or finer')
})

test('time of day: the light follows the sun of the hour, and midday keeps the atlas’s own light', () => {
  // Solar noon on 19 December: the sun stands 90 less the latitude less 23.4 degrees up, in the south.
  const noon = sunDay(wall(2026, 12, 19)).noon
  const high = sunAt(noon)
  assert.ok(Math.abs(high.elevation - (90 - 27.918 - 23.42)) < 0.4, `noon sun at ${high.elevation}`)
  assert.ok(Math.abs(high.azimuth - 180) < 1, `noon sun bears ${high.azimuth}`)
  assert.ok(sunAt(sunDay(wall(2026, 6, 21)).noon).elevation > 85, 'and nearly overhead at midsummer')
  // 12:30 PM in December: the colours and strengths are exactly the atlas's daylight. Only the direction differs from the fixed sun.
  for (const stage of ['map', 'walk'] as const) {
    const midday = rig(sunAt(at(2026, 12, 19, 12, 30)), stage),
      was = rig(fixedSun, stage)
    assert.deepEqual(midday.sun, was.sun, stage)
    assert.deepEqual(midday.sky, was.sky, stage)
    assert.deepEqual(midday.water, was.water, stage)
    assert.deepEqual(midday.backdrop, was.backdrop, stage)
    assert.equal(midday.exposure, was.exposure)
    assert.equal(midday.lamps, 0)
    assert.ok(midday.casts)
    assert.equal(midday.sun.strength, daylight[stage].direct)
    assert.notDeepEqual(midday.toward, was.toward)
  }
  // Sunset: a weaker, warmer sun low in the west-south-west, shadows still cast.
  const set = sunDay(wall(2026, 12, 19)).sunset!
  const low = rig(sunAt(set - 20 * 60000))
  const white = linear(daylight.map.sun)
  assert.ok(low.sun.strength > 0 && low.sun.strength < daylight.map.direct * 0.6, `${low.sun.strength}`)
  assert.ok(low.sun.colour[2] / low.sun.colour[0] < (white[2] / white[0]) * 0.7, 'the low sun is warmer than the day’s')
  assert.ok(low.toward[0] < -0.5, 'and it is in the west')
  assert.ok(low.casts)
  // The computed sunset itself still has a warm sun and a shadow, so the picture is not flat.
  const dusk = rig(sunAt(set))
  assert.ok(dusk.sun.strength > 0 && dusk.casts, `computed sunset sun ${dusk.sun.strength}`)
  assert.ok(dusk.water.sky[2] > dusk.water.sky[0], 'and the water is not brown')
  // 9 PM: no sun, no shadow pass, the lamps fully on, and a sky dark but not black.
  const dark = rig(sunAt(at(2026, 12, 19, 21, 0)))
  assert.equal(dark.sun.strength, 0)
  assert.equal(dark.casts, false)
  assert.equal(dark.lamps, 1)
  assert.ok(dark.sky.strength > 0.5 && dark.sky.strength < daylight.map.ambient)
  assert.ok(dark.backdrop.every((c, i) => c < rig(fixedSun).backdrop[i] * 0.2), 'the night sky is dark')
  // The shadow light is never aimed from below the horizon.
  assert.ok(dark.toward[1] > 0)
})

test('time of day: which windows are lit follows the hour, and each window keeps its place in the order', () => {
  const lamps = (ms: number) => rig(sunAt(ms), 'today').lamps
  const night = (ms: number) => nightOf(ms, lamps(ms))
  // No time of day, or daylight: nothing is lit.
  const none = { lit: 0, shops: 0, homes: 0, glow: 0, boats: 0 }
  assert.deepEqual(nightOf(undefined, 1), none)
  assert.deepEqual(night(at(2026, 12, 19, 12, 30)), none)
  assert.deepEqual(nightOf(at(2026, 12, 19, 21, 0), 0), none)
  // 9 PM: most windows lit, the lamps and the boats' own lights full on.
  const evening = night(at(2026, 12, 19, 21, 0))
  assert.ok(evening.lit > 0.6 && evening.lit < 0.9, `${evening.lit}`)
  assert.equal(evening.glow, 1)
  assert.equal(evening.boats, 1)
  // The walls whose windows the shader draws follow the homes' habit alone: fewer at 3 AM than at 9 PM.
  assert.equal(evening.homes, litShare(at(2026, 12, 19, 21, 0), 'home'))
  assert.ok(night(at(2026, 12, 19, 3, 0)).homes < evening.homes / 3)
  // The one share the scene has is the mean of the shop and home habits.
  const nine = at(2026, 12, 19, 21, 0)
  assert.equal(modelledLit(nine), (litShare(nine, 'shop') + litShare(nine, 'home')) / 2)
  // 2:30 AM: few.
  const small = night(at(2026, 12, 20, 2, 30))
  assert.ok(small.lit > 0.02 && small.lit < 0.2, `${small.lit}`)
  // A pane is lit while its own fixed number is at or under the share (surface.ts), so every
  // window lit in the small hours is among those lit in the evening, and the same time always
  // lights the same windows.
  const panes = Array.from({ length: 255 }, (_, k) => (k + 1) / 255)
  const litAt = (share: number) => panes.filter((pane) => pane <= share)
  assert.ok(litAt(small.lit).every((pane) => litAt(evening.lit).includes(pane)))
  assert.deepEqual(night(at(2026, 12, 19, 21, 0)), evening)
  // Through dusk the share and the glow rise together, without a step.
  const set = sunDay(wall(2026, 12, 19)).sunset!
  let last = night(set - 30 * 60000)
  for (let m = -29; m <= 60; m++) {
    const next = night(set + m * 60000)
    assert.ok(Math.abs(next.lit - last.lit) < 0.05 && Math.abs(next.glow - last.glow) < 0.06, `a step ${m} minutes from sunset`)
    assert.ok(next.glow >= last.glow)
    last = next
  }
  assert.equal(last.glow, 1)
})

test('time of day: the words beside the control are worked out for the date', () => {
  const seven = at(2026, 12, 19, 19, 0)
  const read = reading(seven)
  assert.equal(read.time, '7:00 PM')
  assert.equal(read.phase, 'Night')
  assert.equal(read.minutes, 19 * 60)
  // Tampa on 19 December: sunrise about 7:15 AM and sunset about 5:38 PM, standard time. Computed, not written down.
  assert.ok(read.rises! >= 7 * 60 + 10 && read.rises! <= 7 * 60 + 21, `sunrise ${read.sunrise}`)
  assert.ok(read.sets! >= 17 * 60 + 33 && read.sets! <= 17 * 60 + 44, `sunset ${read.sunset}`)
  assert.match(read.sunrise!, /^7:1\d AM$|^7:2[01] AM$/)
  assert.match(read.sunset!, /^5:[34]\d PM$/)
  // In June the clock is on daylight time and the day is long.
  const june = reading(at(2026, 6, 20, 12, 30))
  assert.equal(june.phase, 'Day')
  assert.ok(june.rises! >= 6 * 60 + 28 && june.rises! <= 6 * 60 + 40, `June sunrise ${june.sunrise}`)
  assert.ok(june.sets! >= 20 * 60 + 22 && june.sets! <= 20 * 60 + 34, `June sunset ${june.sunset}`)
  // The parts of the day through one date, by the sun's height.
  const day = sunDay(wall(2026, 12, 19))
  assert.equal(reading(day.sunrise! - 15 * 60000).phase, 'Dawn')
  assert.equal(reading(day.sunrise! + 15 * 60000).phase, 'Golden hour')
  assert.equal(reading(day.noon).phase, 'Day')
  assert.equal(reading(day.sunset! - 15 * 60000).phase, 'Golden hour')
  assert.equal(reading(day.sunset! + 15 * 60000).phase, 'Dusk')
  assert.equal(reading(day.sunset! + 60 * 60000).phase, 'Night')
  // What is read out when the time settles.
  assert.equal(spoken(at(2026, 12, 19, 21, 0), false), '9:00 PM, Saturday, December 19, 2026. Night. A chosen time.')
  assert.equal(spoken(at(2026, 6, 20, 12, 30), true), '12:30 PM, Saturday, June 20, 2026. Day. Live: the time in Tampa now.')
  assert.ok(sameDate(at(2026, 12, 19, 0, 0), at(2026, 12, 19, 23, 59)))
  assert.ok(!sameDate(at(2026, 12, 19, 23, 59), at(2026, 12, 19, 23, 59) + 60000))
  assert.ok(!sameDate(at(2026, 12, 19, 12, 0), at(2026, 12, 19, 12, 0) + DAY))
})

test('time of day: the slider’s track is coloured by the sun of its own date', () => {
  for (const date of [wall(2026, 12, 19), wall(2026, 6, 21), wall(2026, 3, 8), wall(2026, 11, 1)]) {
    const track = skyOf(reading(instantOf({ ...date, hour: 12 })))
    // From midnight to midnight, in order, night at both ends and day in the middle.
    assert.equal(track[0].share, 0)
    assert.equal(track.at(-1)!.share, 1)
    for (let i = 1; i < track.length; i++) assert.ok(track[i].share >= track[i - 1].share, `${date.month}/${date.day}: ${i}`)
    assert.deepEqual(
      track.map((stop) => stop.colour),
      [skyColours.night, skyColours.night, skyColours.low, skyColours.day, skyColours.day, skyColours.low, skyColours.night, skyColours.night],
    )
    // Where it leaves the night and comes back to it is where the page's own words do, to two minutes.
    const when = (share: number) => {
      const minutes = Math.round(share * 1439)
      return instantOf({ ...date, hour: Math.floor(minutes / 60), minute: minutes % 60 })
    }
    const [dawn, dusk] = [when(track[1].share), when(track[6].share)]
    assert.equal(phaseAt(dawn - 2 * 60000), 'Night')
    assert.equal(phaseAt(dawn + 2 * 60000), 'Dawn')
    assert.equal(phaseAt(dusk - 2 * 60000), 'Dusk')
    assert.equal(phaseAt(dusk + 2 * 60000), 'Night')
    // And the day's colour stands only while the sun is up.
    assert.equal(phaseAt(when(track[3].share)), 'Day')
    assert.equal(phaseAt(when(track[4].share)), 'Day')
  }
  // With no sunrise to paint there is no night either: one colour from end to end.
  assert.deepEqual(new Set(skyOf({}).map((stop) => stop.colour)).size, 1)
})

test('time of day: the date is written beside the time only when it is not today’s', () => {
  assert.equal(otherDay(at(2026, 12, 20, 23, 59), now), undefined)
  assert.equal(otherDay(at(2026, 12, 19, 19, 0), now), 'Dec 19')
  assert.equal(otherDay(at(2027, 1, 3, 7, 0), now), 'Jan 3, 2027')
  // Midnight is Tampa's, not the reader's: 11:30 PM on the 20th is the 21st in London and today here.
  assert.equal(otherDay(Date.UTC(2026, 11, 21, 4, 30), now), undefined)
})

test('time of day: an event is named only while the chosen time is inside it', () => {
  // The Holiday Lighted Boat Parade, 6:15 PM to a loose 8:30 PM on 19 December 2026.
  assert.deepEqual(eventsAt(at(2026, 12, 19, 18, 14)), [])
  const during = eventsAt(at(2026, 12, 19, 19, 0))
  assert.equal(during.length, 1)
  assert.equal(eventLine(during[0]), 'Holiday Lighted Boat Parade · Sat, Dec 19, 2026 · on the Hillsborough River, outside this map')
  assert.equal(during[0].drawn, 'label only')
  assert.deepEqual(eventsAt(at(2026, 12, 19, 20, 30)), [], 'the end is exclusive')
  assert.deepEqual(eventsAt(at(2026, 12, 18, 19, 0)), [], 'and the day before has none')
  // The 2027 invasion is named as planned.
  assert.match(eventLine(eventsAt(at(2027, 1, 30, 12, 0))[0]), /^Gasparilla invasion · Sat, Jan 30, 2027 · planned/)
})

test('time of day: only lamps the survey shows as lamps are lit, where the street model hangs them', () => {
  const lamps = lampHeads()
  const shown = survey.lights.filter((l) => l.form === 'lantern' || l.form === 'cobra')
  assert.deepEqual([...lit].sort(), ['cobra', 'lantern'])
  assert.equal(lamps.length, shown.length)
  assert.deepEqual(lamps.map((l) => l.id).sort(), shown.map((l) => l.id).sort())
  assert.ok(lamps.length > 0, 'the Village survey has lamps')
  assert.ok(survey.lights.some((l) => l.form === 'unverified'), 'and poles it could not verify, which stay dark')
  for (const lamp of lamps) {
    // The head hangs over its pool, well above the ground, and the pool reaches about as far as the lamp is high.
    assert.equal(lamp.head[0], lamp.pool[0])
    assert.equal(lamp.head[2], lamp.pool[2])
    assert.ok(lamp.head[1] - lamp.pool[1] > 4 && lamp.head[1] - lamp.pool[1] < 12, `${lamp.id} hangs ${lamp.head[1] - lamp.pool[1]} m up`)
    assert.ok(lamp.reach > 6 && lamp.reach < 18)
  }
  // A pole the lidar found and no view confirmed, and a plain shaft, are never lit.
  const pole = (form: SurveyLight['form']): SurveyLight => ({ ...survey.lights[0], id: 'lgt-test-' + form, form, height: 7 })
  assert.deepEqual(lampHeads([pole('unverified'), pole('shaft')]), [])
  assert.equal(lampHeads([pole('unverified'), pole('lantern'), pole('cobra')]).length, 2)
  // One mesh, three quads a lamp, two for its pool and one for its head, hidden until it is dark.
  const glow = lampGlow(lamps)
  assert.equal(glow.count, lamps.length)
  assert.equal(glow.mesh.geometry.getAttribute('position').count, lamps.length * 18)
  assert.equal(glow.mesh.visible, false)
  // The pools come first and are laid on as a share of what they fall on: concrete takes the light, dark grass little of it. The heads are added.
  assert.deepEqual(glow.mesh.geometry.groups.map((g) => [g.start, g.count, g.materialIndex]), [[0, lamps.length * 12, 0], [lamps.length * 12, lamps.length * 6, 1]])
  const [pools, heads] = glow.mesh.material as T.ShaderMaterial[]
  assert.ok(pools.blending === T.CustomBlending && pools.blendSrc === T.DstColorFactor && pools.blendDst === T.OneFactor && heads.blending === T.AdditiveBlending)
  glow.dispose()
  // Lamps that hang close together share the light of one, so that no ground under them burns out. One alone gives all of its own.
  const lamp = (id: string, x: number): Lamp => ({ id, form: 'lantern', head: [x, 3, 0], pool: [x, 0.3, 0], reach: 4 })
  assert.deepEqual(shares([lamp('a', 0), lamp('b', 0), lamp('far', 50)]), [0.5, 0.5, 1])
  assert.ok(shares([lamp('a', 0), lamp('b', 2)])[0] > 0.5)
})

test('time of day: the slider stays on its date, and steps over the hour that spring leaves out', () => {
  const evening = at(2026, 12, 19, 19, 0)
  assert.equal(dayAt(evening, 0, now), at(2026, 12, 19, 0, 0))
  assert.equal(dayAt(evening, 1439, now), at(2026, 12, 19, 23, 59))
  // A key at either end of the day stays there: midnight does not go back into the evening before.
  const midnight = at(2026, 12, 19, 0, 0)
  assert.equal(dayAt(midnight, -5, now, true), midnight)
  assert.equal(dayAt(midnight, -60, now, true), midnight)
  assert.equal(dayAt(at(2026, 12, 19, 23, 59), 1500, now, true), at(2026, 12, 19, 23, 59))
  // The clocks go forward at 2 AM on March 14, 2027: there is no 2:55. Five minutes before 3:00 is 1:55.
  const three = at(2027, 3, 14, 3, 0)
  assert.equal(dayAt(three, 175, now, true), at(2027, 3, 14, 1, 55))
  assert.equal(dayAt(three, 120, now, true), at(2027, 3, 14, 1, 0))
  assert.equal(dayAt(at(2027, 3, 14, 1, 55), 120, now, true), three, 'and five minutes after 1:55 is 3:00')
  // Dragged back through that hour the time stands at 3:00 and then goes on back: it never goes forward.
  let dragged = at(2027, 3, 14, 3, 30)
  for (let minutes = 205; minutes >= 90; minutes -= 5) {
    const next = dayAt(dragged, minutes, now)
    assert.ok(next <= dragged, `at ${minutes} minutes the time went forward`)
    dragged = next
  }
  assert.equal(dragged, at(2027, 3, 14, 1, 30))
  // No further than twelve months from today.
  assert.equal(dayAt(at(2027, 12, 20, 12, 0), 1439, now), yearAround(now).to)
})
