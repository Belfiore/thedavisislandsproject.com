import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as T from 'three'
import { record, helene, peak } from '../src/content/storms'
import { theatre } from '../src/content/storm-theatre'
import {
  HOUR,
  levelAt,
  highestSoFar,
  windowOf,
  stormAt,
  band,
  windAtIsland,
  outageAt,
  sunAt,
  snapshot,
  momentAt,
  positionOf,
  permitsBy,
  expectedAtSteadyRate,
  chapters,
  chapterAt,
  views,
  stormShare,
  compass,
} from '../src/components/storms/storm-sim'
import { mixFor, noise } from '../src/components/storms/storm-audio'
import { frameLoop } from '../src/components/storms/storm-loop'
import { tierOf, startFor, levels, lowest, plainest } from '../src/components/storms/storm-quality'
import { governor, scales } from '../src/atlas/governor'
import { datum, bayHeight, groundLine, poseOf, skyOf } from '../src/components/storms/storm-scene'
import { waterLevel } from '../src/atlas/water'
import { flora, grove } from '../src/atlas/flora'
import { islandTrees } from '../src/content/trees'
import { local } from '../src/atlas/geo'
// @ts-expect-error: a plain ES module without types
import { decodePng } from '../scripts/compile-storms.mjs'

const raw = readFileSync('src/content/storm-theatre.generated.json', 'utf8')
const at = (iso: string) => Date.parse(iso)

test('the replay record names no house', () => {
  for (const field of [
    'folio',
    'site_address',
    'address',
    'owner',
    'applicant',
    'mailing',
    'notes',
    'permit_number',
    'permit_url',
    'description',
    'dor_code',
  ])
    assert.doesNotMatch(raw, new RegExp(`"${field}"`), field)
  assert.doesNotMatch(
    raw,
    /\b\d{2,5} [NSEW]?\.? ?[A-Z][a-z]+ (Ave|Blvd|St|Dr|Way|Ct|Pl|Cir|Ln|Rd)\b/,
  )
  assert.doesNotMatch(raw, /BDE-\d|accela/)
  // A lot is a place on the island and two day counts, whole numbers all four.
  const { lots, from, to } = theatre.demolitions
  assert.equal(lots.length, record.demolitions.postHelene.parcels)
  assert.equal(from, '2024-09-26')
  assert.equal(to, record.asOf)
  const days = (at(to) - at(from)) / 86400000
  for (const lot of lots) {
    assert.equal(lot.length, 4)
    for (const v of lot) assert.ok(Number.isInteger(v), String(v))
    const [x, z, issued, rebuild] = lot
    assert.ok(x > -500 && x < 1300 && z > -2000 && z < 1700, `off the island: ${x}, ${z}`)
    assert.ok(issued >= 0 && issued <= days)
    assert.ok(rebuild === -1 || (rebuild >= 0 && rebuild <= days))
  }
  assert.equal(
    lots.filter((l) => l[3] >= 0).length,
    record.demolitions.postHelene.withNewConstruction,
  )
  // Parcels appear only as counts by level.
  assert.equal(theatre.parcels.reached.length, 121)
  assert.ok(theatre.parcels.reached.every((n, i, all) => i === 0 || n >= all[i - 1]))
  assert.ok(theatre.parcels.reached[120] <= theatre.parcels.count)
})

test('the replay keeps the scene’s origin and the raster’s frame', () => {
  assert.deepEqual(theatre.origin, [-82.458, 27.922])
  assert.deepEqual(local(theatre.origin), [0, 0])
  // The frame is four metres a pixel, north up, and puts every permitted lot on the raster's island.
  const [a, b, c, d, e, f] = theatre.raster.frame
  assert.ok(Math.abs(1 / Math.hypot(a, d) - 4) < 0.05)
  assert.ok(Math.abs(b) < 0.01 && Math.abs(d) < 0.01)
  const png = decodePng(readFileSync('public/storms/flood-threshold.png'))
  assert.equal(png.width, record.flood.raster.width)
  let onLand = 0
  for (const [x, z] of theatre.demolitions.lots) {
    const px = Math.floor(a * x + b * z + c),
      py = Math.floor(d * x + e * z + f)
    assert.ok(
      px >= 0 && py >= 0 && px < png.width && py < png.height,
      `${x}, ${z} is off the raster`,
    )
    if (png.pixels[py * png.width + px] > 0) onLand++
  }
  assert.equal(onLand, theatre.demolitions.lots.length)
  // The raster's own landmark for the airfield sits on the airfield in the scene.
  const field = record.flood.raster.landmarks.find((l) => /Airport/.test(l.name))!
  const det = a * e - b * d
  const x = (e * (field.at[0] - c) - b * (field.at[1] - f)) / det,
    z = (a * (field.at[1] - f) - d * (field.at[0] - c)) / det
  assert.ok(x > 400 && x < 1200 && z > 300 && z < 1200, `airfield at ${x}, ${z}`)
})

test('the windows are three days of Eastern time, noon to noon', () => {
  assert.deepEqual(theatre.windows.helene, ['2024-09-25T16:00:00Z', '2024-09-28T16:00:00Z'])
  assert.deepEqual(theatre.windows.milton, ['2024-10-08T16:00:00Z', '2024-10-11T16:00:00Z'])
  for (const storm of ['helene', 'milton'] as const) {
    const [from, to] = windowOf(storm)
    assert.equal(to - from, 72 * HOUR)
    assert.equal(positionOf(storm, momentAt(storm, 0.3).time).toFixed(6), (0.3).toFixed(6))
  }
})

test('the bay follows the East Bay gauge to its measured peak and low', () => {
  const top = peak('helene')!
  assert.equal(top.maxTime, '2024-09-27T04:42:00Z')
  assert.ok(Math.abs(levelAt('helene', at(top.maxTime)) - top.max) < 0.001)
  assert.equal(levelAt('helene', at(top.maxTime)).toFixed(2), '8.05')
  // On the hour it is the hourly reading itself.
  const hourly = record.hourly.helene
  const i = hourly.times.indexOf('2024-09-26T22:00:00Z')
  assert.ok(i > 0)
  assert.equal(
    levelAt('helene', at('2024-09-26T22:00:00Z')),
    hourly.series[record.islandGauge].level[i],
  )
  const low = peak('milton')!
  assert.equal(low.minTime, '2024-10-10T02:12:00Z')
  assert.equal(levelAt('milton', at(low.minTime)).toFixed(2), '-4.78')
  // The high-water mark only ever rises.
  let before = -Infinity
  for (let h = 0; h <= 72; h++) {
    const mark = highestSoFar('helene', windowOf('helene')[0] + h * HOUR)
    assert.ok(mark >= before)
    before = mark
  }
  assert.equal(before.toFixed(2), '8.05')
})

test('Helene floods a foot or three deep, never five to eight, and Milton does not flood', () => {
  let deepest = 0,
    widest = 0
  for (let p = 0; p <= stormShare; p += 0.002) {
    const s = snapshot('helene', p)
    deepest = Math.max(deepest, s.depth)
    widest = Math.max(widest, s.share)
  }
  assert.ok(widest > 0.95 && widest < 1)
  assert.ok(deepest > 1 && deepest < 3, `median depth ${deepest} ft`)
  const peakLevel = record.flood.levels.find((l) => Math.abs(l.level - 8.05) < 0.01)!
  assert.ok(peakLevel.depth.p75 < 3)
  for (let p = 0; p <= 1; p += 0.002) {
    const s = snapshot('milton', p)
    assert.ok(s.share < 0.005, `Milton reaches ${s.share} of the land at ${p}`)
    assert.equal(s.parcels, 0)
  }
})

test('the storm is placed from the best track', () => {
  // Helene's closest approach, as research has it.
  let nearest = Infinity
  for (let h = 0; h <= 72; h += 0.25)
    nearest = Math.min(nearest, stormAt('helene', windowOf('helene')[0] + h * HOUR).nm)
  assert.ok(Math.abs(nearest - helene.closestNm!) <= 2, `closest ${nearest}`)
  const atPeak = stormAt('helene', at('2024-09-27T04:42:00Z'))
  assert.ok(atPeak.nm > 150 && atPeak.nm < 200)
  // Milton at the bay's lowest: tens of miles off, the island inside its 50 kt winds.
  const atLow = stormAt('milton', at('2024-10-10T02:12:00Z'))
  assert.ok(atLow.nm < 40)
  assert.equal(band(atLow), 50)
  assert.ok(windAtIsland(atLow) > 60 && windAtIsland(atLow) < 110)
  // Far from either storm the island is in neither wind field.
  const calm = stormAt('helene', at('2024-09-25T20:30:00Z'))
  assert.equal(band(calm), 0)
  assert.ok(windAtIsland(calm) < 20)
  assert.equal(compass(0), 'north')
  assert.equal(compass(225), 'south-west')
})

test('the sun is where it was over Tampa', () => {
  // Sunset on September 26, 2024 was 7:21 p.m. EDT; sunrise on the 27th, 7:20 a.m.
  assert.ok(Math.abs(sunAt(at('2024-09-26T23:21:00Z')).elevation + 0.83) < 0.6)
  assert.ok(Math.abs(sunAt(at('2024-09-27T11:20:00Z')).elevation + 0.83) < 0.6)
  const noon = sunAt(at('2024-09-26T17:21:00Z'))
  assert.ok(noon.elevation > 59 && noon.elevation < 62)
  assert.ok(Math.abs(noon.azimuth - 180) < 6)
  // The surge peaked in full night.
  assert.ok(sunAt(at('2024-09-27T04:42:00Z')).elevation < -50)
  assert.ok(sunAt(at('2024-10-10T02:12:00Z')).elevation < -30)
  // West in the evening, east in the morning.
  assert.ok(sunAt(at('2024-09-26T22:30:00Z')).azimuth > 250)
  assert.ok(sunAt(at('2024-09-27T12:30:00Z')).azimuth < 110)
})

test('the outage curve is the county’s, report by report', () => {
  const dark = outageAt('helene', at('2024-09-27T04:42:00Z'))
  assert.equal(dark.last!.pct, 9)
  assert.ok(dark.gap > 8.5 && dark.gap < 9.5)
  assert.equal(outageAt('helene', at('2024-09-27T10:00:00Z')).last!.pct, 10.1)
  const worst = outageAt('milton', at(record.outages.milton.time))
  assert.equal(worst.last!.pct, 75.6)
  assert.equal(record.outages.milton.pctOut, 75.6)
  assert.equal(outageAt('milton', at('2024-10-08T18:00:00Z')).last, undefined)
  for (const storm of ['helene', 'milton'] as const)
    for (let p = 0; p <= 1; p += 0.01) {
      const { outage } = snapshot(storm, p)
      assert.ok(outage.drawn >= 0 && outage.drawn <= 1)
    }
})

test('the chapters are the ones asked for, in order, at their recorded moments', () => {
  assert.deepEqual(
    chapters.helene.map((c) => [c.label, c.detail]),
    [
      ['Afternoon calm', undefined],
      ['Seawalls topped', '8:12 PM'],
      ['Peak surge & blackout', '12:42 AM'],
      ['Dawn recession', undefined],
      ['Aftermath', '185 permits'],
    ],
  )
  assert.deepEqual(
    chapters.milton.map((c) => [c.label, c.detail]),
    [
      ['Before landfall', undefined],
      ['Bay pulled out', '−4.78 ft, 10:12 PM'],
      ['Peak blackout', '75.6%'],
    ],
  )
  for (const storm of ['helene', 'milton'] as const) {
    const list = chapters[storm]
    for (const [i, c] of list.entries()) {
      assert.ok(c.position >= 0 && c.position <= 1)
      if (i) assert.ok(c.position > list[i - 1].position)
      assert.ok(views.some((v) => v.id === c.view))
      assert.ok(c.caption.length > 40)
      assert.doesNotMatch(c.caption, /undefined|NaN|—/)
      assert.equal(chapterAt(storm, c.position)!.id, c.id)
    }
  }
  const [calm, topped, top, dawn, after] = chapters.helene.map((c) =>
    snapshot('helene', c.position),
  )
  assert.equal(calm.share, 0)
  assert.equal(topped.level.toFixed(2), '5.00')
  assert.equal(top.level.toFixed(2), '8.05')
  assert.ok(top.sun.elevation < -50)
  assert.ok(Math.abs(dawn.sun.elevation) < 2)
  assert.ok(after.after !== null && after.after >= 0)
  // Milton never calls the bay a flood.
  for (const c of chapters.milton) assert.doesNotMatch(c.caption, /surge flood|flooded the island/i)
  assert.match(chapters.milton[1].caption, /did not flood Davis Islands from the bay/)
  assert.match(chapters.milton[1].caption, /illustrative/)
  assert.match(chapters.helene[4].caption, /not the day a house came down/)
  assert.match(chapters.helene[4].caption, /About 60 of the 185/)
  assert.deepEqual(
    views.map((v) => v.label),
    [
      'Island Overview',
      'Seawall & Bayfront',
      'Tampa General (AquaFence)',
      'Knight Airport',
      'The Village',
    ],
  )
})

test('the aftermath counts permits by the day they were issued', () => {
  assert.deepEqual(permitsBy(-1), { issued: 0, rebuilt: 0, expected: 0 })
  const last = (at(theatre.demolitions.to) - at(theatre.demolitions.from)) / 86400000
  const end = permitsBy(last)
  assert.equal(end.issued, 185)
  assert.equal(end.rebuilt, record.demolitions.postHelene.withNewConstruction)
  // Research's baseline (clm-1276): about 60 at the 2015 to 2023 pace. The page's own chart uses
  // the longer 2006 to 2023 mean and says about 49. Both are kept.
  assert.equal(expectedAtSteadyRate, 60)
  assert.equal(Math.round(end.expected), 60)
  assert.equal(record.demolitions.baseline.expectedSinceHelene, 49)
  let before = 0
  for (let p = stormShare + 0.004; p <= 1.0001; p += 0.01) {
    const s = snapshot('helene', Math.min(1, p))
    assert.ok(s.after !== null)
    assert.ok(s.permits.issued >= before)
    before = s.permits.issued
    // A clear day: no storm weather is drawn over the permits.
    assert.equal(s.rain, 0)
    assert.equal(s.band, 0)
    assert.ok(s.sun.elevation > 20)
  }
  assert.equal(before, 185)
  assert.equal(snapshot('helene', 1).after, last)
})

test('the picture’s water stands on the gauge', () => {
  // Mean higher high water at East Bay is drawn where the atlas draws the bay.
  assert.ok(Math.abs(bayHeight(0.86) - waterLevel) < 1e-9)
  // The datum is the island's middle ground, within an inch or two.
  assert.ok(Math.abs(datum - record.flood.ground.median) < 0.2, `datum ${datum}`)
  // A foot of water is a foot.
  assert.ok(Math.abs(bayHeight(datum + 1) - groundLine - 0.3048) < 1e-9)
  // Helene's peak stands under two feet over that middle ground, not eight.
  assert.ok(bayHeight(8.05) - groundLine < 0.62)
  // Milton's low is below the wall's foot by more than a metre and a half.
  assert.ok(bayHeight(-4.78) < waterLevel - 1.5)
  for (const v of views) {
    const wide = poseOf(v.id, 1.5),
      tall = poseOf(v.id, 0.6)
    assert.ok(wide.distance > 100 && tall.distance >= wide.distance)
    assert.ok(wide.tilt > 0.3 && wide.tilt < 1.5)
  }
})

test('the sky darkens with the sun and the cloud', () => {
  const light = (hex: { r: number; g: number; b: number }) => hex.r + hex.g + hex.b
  const noon = skyOf(60, 0.1, 0, 1),
    dusk = skyOf(-3, 0.1, 0, 1),
    night = skyOf(-60, 0.9, 0.6, 1),
    blackout = skyOf(-60, 0.9, 0.6, 0.25)
  assert.ok(noon.direct > 2 && dusk.direct < 0.1 && night.direct === 0)
  assert.ok(light(noon.zenith) > light(dusk.zenith) && light(dusk.zenith) > light(night.zenith))
  // With the county's lights out the cloud has less glow to carry.
  assert.ok(light(blackout.cloudLit) < light(night.cloudLit))
  assert.ok(skyOf(60, 0.95, 0.9, 1).direct < noon.direct * 0.2)
  // Cloud shadows cross the ground only under a broken sky.
  assert.equal(skyOf(60, 0, 0, 1).shade, 0)
  assert.ok(skyOf(60, 0.4, 0, 1).shade > 0.2)
  assert.equal(skyOf(60, 1, 1, 1).shade, 0)
})

test('the sound follows the wind, the rain and the bay', () => {
  const still = mixFor({ wind: 5, rain: 0, level: 0.5, calm: false })
  const gale = mixFor({ wind: 80, rain: 1, level: 0.5, calm: false })
  assert.ok(gale.rumble > still.rumble * 5)
  assert.ok(gale.howlPitch > still.howlPitch + 400)
  assert.ok(gale.gustEvery < still.gustEvery)
  assert.equal(still.patter, 0)
  assert.equal(still.downpour, 0)
  assert.ok(gale.downpour > 0.3)
  assert.ok(mixFor({ wind: 30, rain: 0.3, level: 0, calm: false }).downpour === 0)
  // The bay washes loudest as it tops the wall and falls quiet when Milton draws it off.
  const wash = (level: number) => mixFor({ wind: 40, rain: 0, level, calm: false }).wash
  assert.ok(wash(8.05) > wash(3) && wash(3) > wash(-1))
  assert.equal(wash(-4.78), 0)
  // The aftermath is quieter than the same weather in the storm.
  assert.ok(
    mixFor({ wind: 6, rain: 0, level: 2, calm: true }).rumble <
      mixFor({ wind: 6, rain: 0, level: 2, calm: false }).rumble,
  )
  for (const m of [still, gale])
    for (const v of Object.values(m)) assert.ok(Number.isFinite(v) && v >= 0)
})

test('the noise loops without a click and stays in range', () => {
  let seed = 7
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (const kind of ['white', 'pink', 'brown'] as const) {
    const wave = noise(kind, 8192, random)
    assert.equal(wave.length, 8192)
    let most = 0,
      sum = 0
    for (const v of wave) {
      most = Math.max(most, Math.abs(v))
      sum += v
    }
    assert.ok(most <= 1 && most > 0.2, `${kind} peaks at ${most}`)
    assert.ok(Math.abs(sum / wave.length) < 0.1, `${kind} leans by ${sum / wave.length}`)
    // The seam is no bigger a step than the largest within the wave.
    let step = 0
    for (let i = 1; i < wave.length; i++) step = Math.max(step, Math.abs(wave[i] - wave[i - 1]))
    assert.ok(Math.abs(wave[0] - wave[wave.length - 1]) <= step + 1e-6, kind)
  }
})

/** A display that runs every waiting callback once a frame, as a browser does. */
function display() {
  let next = 1
  let waiting = new Map<number, (now: number) => void>()
  let now = 0
  return {
    request: (step: (now: number) => void) => {
      waiting.set(next, step)
      return next++
    },
    cancel: (handle: number) => void waiting.delete(handle),
    /** Runs one display frame and says how many callbacks it ran. */
    frame() {
      now += 16.7
      const due = waiting
      waiting = new Map()
      for (const step of due.values()) step(now)
      return due.size
    },
    get waiting() {
      return waiting.size
    },
  }
}

test('the replay draws once a display frame, however often it is poked from inside one', () => {
  const screen = display()
  let draws = 0
  let flash = 0
  const loop = frameLoop(
    () => {
      draws++
      // A flash of lightning asks for frames from inside the frame, every frame it shows.
      if (flash-- > 0) loop.poke()
      return true
    },
    () => {},
    screen.request,
    screen.cancel,
  )
  loop.poke()
  flash = 40
  for (let i = 0; i < 60; i++) assert.equal(screen.frame(), 1, `frame ${i}`)
  assert.equal(draws, 60)
  assert.equal(screen.waiting, 1)
  // Pokes from outside while a frame waits add nothing either.
  for (let i = 0; i < 5; i++) loop.poke(3)
  assert.equal(screen.waiting, 1)
  loop.stop()
  assert.equal(screen.waiting, 0)
  loop.poke()
  assert.equal(screen.waiting, 0)
})

test('a still replay draws the frames it was asked for and then rests', () => {
  const screen = display()
  let draws = 0,
    rested = 0
  const loop = frameLoop(
    () => {
      draws++
      return false
    },
    () => rested++,
    screen.request,
    screen.cancel,
  )
  loop.poke(3)
  for (let i = 0; i < 10; i++) screen.frame()
  assert.equal(draws, 3)
  assert.equal(rested, 1)
  assert.equal(loop.pending, false)
  // A poke inside a frame counts that frame, as the scene's always has: poke(2) is one more.
  let inside = 2
  const again = frameLoop(
    () => {
      if (inside-- > 0) again.poke(2)
      return false
    },
    () => {},
    screen.request,
    screen.cancel,
  )
  again.poke(1)
  const counts = Array.from({ length: 6 }, () => screen.frame())
  assert.deepEqual(counts, [1, 1, 1, 0, 0, 0])
})

/**
 * Runs the replay's governor (the one it shares with the map, src/atlas/governor.ts) against a card
 * that takes `cost(level, scale)` ms a frame while the replay plays, for `seconds`, on a 60 Hz display.
 */
function drive(start: number, seconds: number, cost: (level: number, scale: number) => number) {
  const g = governor({ levels: levels.length, start })
  let now = 0
  while (now < seconds * 1000) {
    const ms = Math.max(1, Math.ceil(cost(g.level, g.scale('ambient')) / (1000 / 60) - 1e-6)) * (1000 / 60)
    now += ms
    g.sample(ms, 'ambient')
  }
  return { g, now }
}

test('the picture is made plainer within half a second when the replay runs slow, and forty frames a second is slow', () => {
  // The replay's own governor accepted forty frames a second (25 ms). The shared one aims at sixty.
  const g = governor({ levels: levels.length, start: 0 })
  let spent = 0
  while (g.changes.length === 0 && spent < 3000) {
    g.sample(25, 'ambient')
    spent += 25
  }
  assert.ok(spent <= 500, `the first step came after ${spent} ms`)
  // A card that manages sixty frames a second only from the fourth level down.
  const cost = (level: number) => [50, 40, 30, 12, 12, 12][level]
  const settled = drive(0, 20, cost).g
  assert.equal(settled.level, 3)
  // Pixels went first, as far as a playing replay gives them up, and then the level.
  assert.equal(settled.changes[0].what, 'ambient')
  // Every change is explained.
  for (const c of settled.changes) assert.ok(c.why.length > 0)
})

test('the picture steps back up when there is room, and does not flap', () => {
  // The second level is comfortable, the best too slow: the best may be tried, but less and less often.
  const { g } = drive(2, 240, (level) => (level === 0 ? 30 : 10))
  assert.equal(g.level, 1)
  const ups = g.changes.filter((c) => c.what === 'level' && c.to === 0)
  assert.ok(ups.length >= 1 && ups.length <= 6, `${ups.length} tries at level 0`)
  for (let i = 1; i < ups.length; i++) assert.ok(ups[i].at - ups[i - 1].at > 5000, 'tries too close')
  // A fast card climbs to the top and stays.
  const fast = drive(4, 60, () => 6).g
  assert.equal(fast.level, 0)
  assert.equal(fast.changes.filter((c) => c.to > c.from).length, 0)
})

test('drawing less is given back when it buys nothing, and pauses are not counted', () => {
  // A screen held at 30 frames a second: drawing less does not make it quicker.
  const capped = drive(1, 60, () => 33.3).g
  assert.equal(capped.level, 1)
  assert.equal(capped.scale('ambient'), scales[0])
  // A long gap (a tab put away) is not a slow frame.
  const g = governor({ levels: levels.length, start: 1 })
  for (let i = 0; i < 30; i++) g.sample(16.7, 'ambient')
  g.sample(5000, 'ambient')
  for (let i = 0; i < 10; i++) g.sample(16.7, 'ambient')
  assert.equal(g.level, 1)
  assert.ok(Math.abs(g.time - 40 * 16.7) < 1e-6)
})

test('the start level follows the graphics card', () => {
  const desk = { width: 1440, pixelRatio: 2 },
    phone = { width: 390, pixelRatio: 3 }
  assert.equal(
    tierOf('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)'),
    'software',
  )
  assert.equal(
    tierOf('ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Direct3D11 vs_5_0 ps_5_0, D3D11)'),
    'discrete',
  )
  assert.equal(
    tierOf('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)'),
    'integrated',
  )
  assert.equal(
    tierOf('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)'),
    'discrete',
  )
  assert.equal(tierOf('Adreno (TM) 740'), 'mobile')
  assert.equal(tierOf('Apple GPU', true), 'mobile')
  assert.equal(tierOf(''), 'unknown')
  assert.deepEqual(startFor('software', desk), { level: plainest, antialias: false })
  // There is a level under the one a machine with no card starts at.
  assert.ok(lowest > plainest)
  assert.deepEqual(startFor('discrete', desk), { level: 0, antialias: true })
  assert.equal(startFor('mobile', phone).antialias, false)
  assert.ok(startFor('integrated', desk).level > startFor('discrete', desk).level)
  // Each level draws no more than the one above it.
  for (let i = 1; i < levels.length; i++) {
    assert.ok(levels[i].pixelRatio < levels[i - 1].pixelRatio)
    assert.ok(levels[i].megapixels < levels[i - 1].megapixels)
    assert.ok(levels[i].shadow <= levels[i - 1].shadow)
    assert.ok(levels[i].rain <= levels[i - 1].rain)
  }
})

test('the replay shows every tree of the island, each in the form its width on the screen is worth, and no more triangles than it can play', () => {
  const plants = grove(islandTrees)
  const trees = plants.filter((p) => p.kind !== 'shrub' && p.kind !== 'hedge')
  const green = flora(plants)
  // The picture is at most 760 pixels high (storm-theatre.css), and the lens 32 degrees.
  const sharp = 760 / (2 * Math.tan((16 * Math.PI) / 180))
  const see = ({ x, y, z, distance, turn, tilt }: ReturnType<typeof poseOf>, still = true) => {
    const eye = new T.Vector3(x + distance * Math.sin(tilt) * Math.sin(turn), y + distance * Math.cos(tilt), z + distance * Math.sin(tilt) * Math.cos(turn))
    return green.detail(distance < 900, new T.Vector3(x, 0, z), distance * 0.75, { eye, sharp, still })
  }
  const drawn = () => {
    const by: Record<string, number> = { near: 0, far: 0, dot: 0 }
    let triangles = 0
    for (const m of green.group.children as T.InstancedMesh[]) {
      if (!m.count) continue
      if (m.name !== 'shrub' && m.name !== 'hedge') by[m.userData.form] += m.count
      const corners = m.geometry.index?.count ?? m.geometry.getAttribute('position').count
      triangles += (Math.min(corners, m.geometry.drawRange.count) / 3) * m.count
    }
    return { ...by, triangles } as { near: number; far: number; dot: number; triangles: number }
  }
  // The second look is the one that finds the leaves drawn (flora.ts, `leavesReady`).
  for (const _ of [1, 2]) see(poseOf('seawall', 1))
  for (const aspect of [16 / 9, 0.6]) {
    const forms = (['overview', 'airport', 'tgh', 'village', 'seawall'] as const).map((id) => {
      const pose = poseOf(id, aspect)
      assert.equal(see(pose), true, id)
      // The same view again changes nothing, so its shadows are not drawn again.
      assert.equal(see(pose), false, id)
      // On the way, a few degrees more are not worth choosing again for; at rest they are looked at.
      if (id === 'tgh') assert.equal(see({ ...pose, turn: pose.turn + 0.05 }, false), false)
      const now = drawn()
      assert.equal(now.near + now.far + now.dot, trees.length, id)
      // Every tree in the plain form came to 2.2 million, and a frame of the replay took twice as long.
      assert.ok(now.triangles < 1.1e6, `${id}: ${Math.round(now.triangles)}`)
      return now
    })
    // From high over the bay they are all single masses; over a seawall the nearest have their leaves.
    assert.equal(forms[0].dot, trees.length)
    assert.ok(forms[4].near > 0 && forms[4].far > 0 && forms[4].dot > 0)
  }
})
