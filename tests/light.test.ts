import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { daylight, fixedSun, lowestLight, nightlight, rig, waterTones, type Rig, type Stage } from '../src/atlas/light'
import { clearSky, linear, sunAt, sunOf, sunVector, type RGB } from '../src/atlas/sky'
import { skyOf } from '../src/components/storms/storm-scene'
import { sunAt as stormSun } from '../src/components/storms/storm-sim'

const near = (a: number, b: number, by = 1e-12) => Math.abs(a - b) <= by
const same = (a: RGB, b: RGB, by = 1e-12) => a.every((v, i) => near(v, b[i], by))
/** A hex colour as three.js reads it. */
const three = (hex: string): RGB => new T.Color(hex).toArray() as RGB

test('a hex colour is read the way three.js reads it', () => {
  for (const hex of ['#ffeed3', '#cfe2e6', '#2b2b2b', '#000000', '#ffffff', '#0a0d13', '#D9C27A']) assert.ok(same(linear(hex), three(hex), 1e-9), hex)
})

test('the fixed sun is the one the scene has always had', () => {
  const was = new T.Vector3(0.649, 0.743, -0.162).normalize()
  const v = sunVector(fixedSun)
  assert.ok(near(v[0], was.x) && near(v[1], was.y) && near(v[2], was.z))
  // Mid-morning in the east-north-east, 48 degrees up.
  assert.ok(Math.abs(fixedSun.elevation - 48) < 0.1 && Math.abs(fixedSun.azimuth - 76) < 0.1)
  // And a vector goes to a sun and back.
  for (const sun of [{ elevation: 12, azimuth: 250 }, { elevation: 80, azimuth: 5 }, { elevation: -20, azimuth: 300 }]) {
    const back = sunOf(...sunVector(sun))
    assert.ok(near(back.elevation, sun.elevation, 1e-9) && near(back.azimuth, sun.azimuth, 1e-9))
  }
})

test('under the fixed sun the rig gives exactly the light the atlas had', () => {
  for (const stage of ['map', 'today', 'walk'] as Stage[]) {
    const r = rig(fixedSun, stage),
      was = daylight[stage]
    assert.deepEqual(r.sun.colour, linear(was.sun))
    assert.equal(r.sun.strength, was.direct)
    assert.deepEqual(r.sky.colour, linear(was.sky))
    const bounce = 'bounce' in was ? was.bounce : 1
    assert.deepEqual(r.sky.ground, linear(was.ground).map((c) => c * bounce))
    assert.equal(r.sky.strength, was.ambient)
    assert.deepEqual(r.haze, linear(was.haze))
    assert.deepEqual(r.backdrop, linear(was.backdrop))
    assert.equal(r.blur, was.blur)
    assert.equal(r.reach, 1)
    assert.equal(r.exposure, 1)
    assert.equal(r.lamps, 0)
    assert.equal(r.casts, true)
    assert.deepEqual(r.unlit, [1, 1, 1])
    // The water's colours were given to its shader decoded twice, and still are.
    const twice = (hex: string) => new T.Color(hex).convertSRGBToLinear().toArray() as RGB
    assert.ok(same(r.water.shallow, twice(waterTones.shallow), 1e-9))
    assert.ok(same(r.water.shore, twice(waterTones.coast), 1e-9))
    assert.ok(same(r.water.deep, twice(waterTones.deep), 1e-9))
    assert.ok(same(r.water.sky, twice(waterTones.sky), 1e-9))
    assert.ok(same(r.water.glint, twice(waterTones.glint), 1e-9))
    assert.ok(same(r.water.foam, twice(waterTones.foam), 1e-9))
  }
})

test('a high sun changes the direction of the light and nothing else', () => {
  const was = rig(fixedSun)
  for (const sun of [{ elevation: 24, azimuth: 110 }, { elevation: 38.6, azimuth: 180 }, { elevation: 85, azimuth: 181 }, { elevation: 60, azimuth: 265 }]) {
    const r = rig(sun)
    assert.deepEqual({ ...r, toward: 0, blur: 0 }, { ...was, toward: 0, blur: 0 })
    assert.deepEqual(r.toward, sunVector(sun))
  }
  // From 30 degrees the shadows are as crisp as they have been.
  assert.equal(rig({ elevation: 30, azimuth: 120 }).blur, was.blur)
})

/** Every number in a rig, in a fixed order. */
const numbers = (r: Rig) => [...r.toward, ...r.sun.colour, r.sun.strength, ...r.sky.colour, ...r.sky.ground, r.sky.strength, ...r.haze, r.reach, ...r.backdrop, ...Object.values(r.water).flat(), r.exposure, r.lamps, r.blur, ...r.unlit]

test('the light moves smoothly with the sun: no step at sunrise, sunset or anywhere', () => {
  for (const stage of ['map', 'walk'] as Stage[]) {
    let last: number[] | undefined
    let worst = 0
    // A sun climbing from deep night to overhead, a fiftieth of a degree at a time: about five seconds of a real sunrise.
    for (let e = -40; e <= 90; e += 0.02) {
      const now = numbers(rig({ elevation: e, azimuth: 100 }, stage))
      if (last) for (let i = 0; i < now.length; i++) worst = Math.max(worst, Math.abs(now[i] - last[i]))
      last = now
    }
    assert.ok(worst < 0.012, `${stage}: a value moved ${worst} in a fiftieth of a degree`)
  }
  // And through a whole day, a minute at a time, nothing jumps: midsummer, midwinter, an equinox.
  for (const date of ['2026-06-21', '2026-12-21', '2026-03-20']) {
    const from = Date.parse(date + 'T04:00:00Z')
    let last: number[] | undefined
    let worst = 0
    for (let minute = 0; minute <= 24 * 60; minute++) {
      const now = numbers(rig(sunAt(from + minute * 60000)))
      if (last) for (let i = 0; i < now.length; i++) worst = Math.max(worst, Math.abs(now[i] - last[i]))
      last = now
    }
    assert.ok(worst < 0.09, `${date}: a value moved ${worst} in a minute`)
  }
})

test('the sun sets, the lamps come on, and the shadow light never lies on the ground', () => {
  const noon = rig({ elevation: 60, azimuth: 180 }),
    sunset = rig({ elevation: 0, azimuth: 270 }),
    dusk = rig({ elevation: -4, azimuth: 275 }),
    night = rig({ elevation: -30, azimuth: 300 })
  assert.equal(noon.lamps, 0)
  assert.equal(night.lamps, 1)
  assert.ok(dusk.lamps > 0.5 && dusk.lamps < 1)
  assert.equal(night.sun.strength, 0)
  assert.equal(dusk.sun.strength, 0)
  assert.equal(night.casts, false)
  assert.ok(sunset.sun.strength > 0 && sunset.sun.strength < noon.sun.strength * 0.2)
  // A low sun is warmer than a high one: less blue for its red.
  assert.ok(sunset.sun.colour[2] / sunset.sun.colour[0] < noon.sun.colour[2] / noon.sun.colour[0] - 0.3)
  // Night is dimmer than day and bluer, and still light enough to read the map by.
  const bright = (c: RGB) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  assert.ok(bright(night.sky.colour) * night.sky.strength < bright(noon.sky.colour) * noon.sky.strength * 0.3)
  assert.ok(bright(night.sky.colour) * night.sky.strength > 0.08)
  assert.ok(night.sky.colour[2] > night.sky.colour[0])
  assert.ok(bright(night.haze) < 0.02 && bright(noon.haze) > 0.6)
  // Shadows soften as the sun goes down.
  assert.ok(sunset.blur > noon.blur * 2)
  // Computed sunset is a little under the horizon. The map still has a warm sun, a shadow, and
  // atlas water and haze: blue in the sky of the water, not the storm horizon's brown.
  const set = rig({ elevation: -0.833, azimuth: 244 })
  assert.ok(set.sun.strength > noon.sun.strength * 0.05 && set.sun.strength < noon.sun.strength * 0.2, `${set.sun.strength}`)
  assert.ok(set.casts, 'sunset still casts a shadow')
  assert.ok(set.water.sky[2] > set.water.sky[0], 'the sky in the water stays blue at sunset')
  assert.ok(set.haze[2] > set.haze[0] * 0.9, 'sunset haze is not brown')
  assert.ok(set.backdrop[2] > set.backdrop[0] * 0.9, 'sunset backdrop is not brown')
  for (const e of [-60, -5, 0, 2, lowestLight]) {
    const v = rig({ elevation: e, azimuth: 250 }).toward
    assert.ok(near(Math.hypot(...v), 1, 1e-9))
    assert.ok(near(v[1], Math.sin((lowestLight * Math.PI) / 180), 1e-9), `a sun ${e} degrees up is aimed from ${lowestLight}`)
  }
})

test('the clear sky is the storm replay’s sky under no cloud, and its sun is the same sun', () => {
  for (let e = -30; e <= 90; e += 1.5) {
    const ours = clearSky(e),
      theirs = skyOf(e, 0, 0, 0)
    assert.ok(same(ours.zenith, theirs.zenith.toArray() as RGB, 1e-6), `zenith at ${e}`)
    assert.ok(same(ours.horizon, theirs.horizon.toArray() as RGB, 1e-6), `horizon at ${e}`)
    assert.ok(same(ours.sun, theirs.sun.toArray() as RGB, 1e-6), `sun at ${e}`)
    assert.ok(same(ours.twilight, theirs.twilight.toArray() as RGB, 1e-6), `twilight at ${e}`)
    assert.ok(near(ours.day, theirs.day))
  }
  const t = Date.parse('2024-09-26T23:21:00Z')
  assert.deepEqual(stormSun(t), sunAt(t))
})

test('today is as light as the map in the open, and its shade is deeper, cooler and no darker than a photograph has it', () => {
  const [map, today] = [rig(fixedSun, 'map'), rig(fixedSun, 'today')]
  const up = today.toward[1]
  const open = (r: Rig) => r.sun.colour.map((c, i) => c * r.sun.strength * up + r.sky.colour[i] * r.sky.strength)
  const shade = (r: Rig) => r.sky.colour.map((c) => c * r.sky.strength)
  // As the eye reads it on a screen.
  const seen = (c: number[]) => ((c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07) / Math.PI) ** (1 / 2.2)
  assert.ok(Math.abs(seen(open(today)) / seen(open(map)) - 1) < 0.03, `${seen(open(today))} ${seen(open(map))}`)
  const [then, now] = [map, today].map((r) => seen(shade(r)) / seen(open(r)))
  assert.ok(then > 0.68 && now > 0.5 && now < 0.62, `${then} ${now}`)
  assert.ok(shade(today)[2] / shade(today)[0] > shade(map)[2] / shade(map)[0])
  // A wall the sun does not reach takes half its light from the ground.
  const wall = (r: Rig) => r.sky.colour.map((c, i) => ((c + r.sky.ground[i]) / 2) * r.sky.strength)
  assert.ok(seen(wall(today)) > seen(shade(today)) * 1.1 && seen(wall(today)) < seen(shade(today)) * 1.3)
  // Only sunlit ground throws the day's light back: by night none of it is left, and what comes from below is the lit streets' own.
  const [dark, plain] = (['today', 'map'] as const).map((stage) => rig({ elevation: -20, azimuth: 0 }, stage))
  assert.deepEqual(dark.sky.ground, linear(nightlight.today.ground))
  assert.deepEqual(plain.sky.ground, linear(nightlight.map.ground))
  // Then a roof is no lighter than on the map, a wall is not darker, and the bay is not a black hole.
  assert.ok(seen(shade(dark)) < seen(shade(plain)) && seen(wall(dark)) > seen(wall(plain)) * 0.98, `${seen(wall(dark))} ${seen(wall(plain))}`)
  assert.ok(seen(dark.water.deep) > seen(plain.water.deep) * 1.2)
  // As the sun sinks the sky's light comes back, so the land does not go gray while it is still day; and at dusk the bay mirrors the sky overhead, not the red at its edge.
  const at = (elevation: number, stage: Stage) => rig({ elevation, azimuth: 235 }, stage)
  assert.ok(Math.abs(at(4, 'today').sky.strength - at(4, 'map').sky.strength) < 1e-9)
  for (let e = -8; e < 60; e += 0.5) assert.ok(Math.abs(at(e + 0.5, 'today').sky.strength - at(e, 'today').sky.strength) < 0.05, `a step at ${e}`)
  const dusk = at(-5, 'today').water.sky
  assert.ok(dusk[2] > dusk[0] * 1.15, `${dusk}`)
})
