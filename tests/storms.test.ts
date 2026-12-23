import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  record,
  storms,
  helene,
  milton,
  peak,
  shareAt,
  acresAt,
  easternTime,
  feet,
  dollars,
  ticks,
  cumulative,
  nearestHour,
  groupSources,
  byDistance,
  overTide,
  tideWords,
  stationById,
} from '../src/content/storms'
import { stormCopy, stormSources, quietStorms } from '../src/content/storm-copy'
// @ts-expect-error: a plain ES module without types
import { csv, decodePng, encodePng } from '../scripts/compile-storms.mjs'

const raw = readFileSync('src/content/storms-compiled.json', 'utf8')

test('nothing parcel-level or private leaves research', () => {
  for (const field of [
    'folio',
    'site_address',
    'owner',
    'applicant',
    'mailing',
    'notes',
    'permit_number',
    'permit_url',
    'description',
  ])
    assert.doesNotMatch(raw, new RegExp(`"${field}"`), field)
  // No street address, permit number or permit portal link.
  assert.doesNotMatch(
    raw,
    /\b\d{2,5} [NSEW]?\.? ?[A-Z][a-z]+ (Ave|Blvd|St|Dr|Way|Ct|Pl|Cir|Ln|Rd)\b/,
  )
  assert.doesNotMatch(raw, /BDE-\d|accela/)
  // Demolitions only appear as counts.
  assert.deepEqual(Object.keys(record.demolitions.postHelene.byMonth[0]).sort(), [
    'demolitions',
    'month',
    'newConstruction',
  ])
})

test('the storm history keeps its 23 storms, ids and evidence', () => {
  assert.equal(storms.length, 23)
  assert.equal(new Set(storms.map((s) => s.id)).size, 23)
  for (const s of storms) {
    assert.match(s.id, /^evt-12\d\d$/)
    assert.ok(s.sources.length > 0, s.id + ' cites nothing')
    for (const id of s.sources)
      assert.ok(
        record.sources.some((x) => x.id === id),
        id + ' is not in the sources',
      )
  }
  // The 1993 storm was extratropical and has no best track.
  assert.equal(
    storms
      .filter((s) => !s.track)
      .map((s) => s.year)
      .join(),
    '1993',
  )
  assert.equal(helene.label, 'Helene 2024')
  assert.equal(helene.closestNm, 107)
  assert.equal(helene.side, 'west')
  assert.equal(milton.side, 'east')
  assert.equal(byDistance()[0].year, 1946)
})

test('every track sits in the map and passes the island where research says', () => {
  const { width, height, island, unitsPerNm } = record.map
  for (const s of storms.filter((s) => s.track)) {
    assert.ok(s.track!.line.length > 5, s.id)
    const c = s.track!.closest
    assert.ok(c, s.id + ' has no closest point')
    assert.ok(
      c![0] > 0 && c![0] < width && c![1] > 0 && c![1] < height,
      s.id + ' closest point is off the map',
    )
    // The interpolated closest point is within a few nautical miles of the recorded distance.
    const nm = Math.hypot(c![0] - island[0], c![1] - island[1]) / unitsPerNm
    assert.ok(
      Math.abs(nm - s.closestNm!) < Math.max(6, s.closestNm! * 0.08),
      `${s.label}: ${nm.toFixed(1)} nm against ${s.closestNm}`,
    )
  }
})

test('gauge readings are in NAVD88 and agree with the peaks', () => {
  const east = record.hourly.helene.series[record.islandGauge]
  assert.equal(record.hourly.helene.times.length, 120)
  assert.equal(east.level.length, 120)
  // The hourly series never exceeds the six-minute peak, and comes within half a foot of it.
  const top = Math.max(...east.level)
  assert.ok(top <= peak('helene')!.max && top > peak('helene')!.max - 0.5, String(top))
  assert.equal(peak('helene')!.max, 8.054)
  assert.equal(peak('milton')!.min, -4.783)
  // Predicted tide moved from MHHW by the station's datum offset (East Bay 0.86 ft).
  const row = readFileSync(
    'research/datasets/storms/gauges/water-levels-2024-helene-milton-hourly.csv',
    'utf8',
  )
    .split('\n')[1]
    .split(',')
  assert.equal(east.tide[0], +(+row[7] + 0.86).toFixed(2))
  // Crossing times computed from the hourly record match ANIMATION_SPEC's six-minute times within ten minutes.
  const spec = {
    5: '2024-09-27T00:12:00Z',
    6: '2024-09-27T01:30:00Z',
    7: '2024-09-27T02:36:00Z',
  } as Record<number, string>
  for (const c of record.crossings.helene.filter((c) => spec[c.level]))
    assert.ok(
      Math.abs(Date.parse(c.time) - Date.parse(spec[c.level])) <= 10 * 60000,
      `${c.level} ft at ${c.time}`,
    )
})

test('the flood raster matches the research area statistics', () => {
  const { flood } = record
  const acres = (flood.raster.islandCells * 16) / 4046.86
  assert.ok(Math.abs(acres - flood.landAcres) / flood.landAcres < 0.02, String(acres))
  // The curve only rises.
  for (let i = 1; i < flood.curve.length; i++)
    assert.ok(flood.curve[i] >= flood.curve[i - 1], 'curve falls at ' + i)
  for (const l of flood.levels)
    assert.ok(Math.abs(shareAt(l.level) - l.share) < 0.08, `share at ${l.level}`)
  assert.equal(shareAt(0), 0)
  assert.ok(shareAt(8.054) > 0.95)
  assert.ok(Math.abs(acresAt(10) - flood.landAcres) < 20)
  // The published PNG decodes to the size the page expects, and keeps all three kinds of cell.
  const png = decodePng(readFileSync('public/storms/flood-threshold.png'))
  assert.equal(png.width, flood.raster.width)
  assert.equal(png.height, flood.raster.height)
  const island = png.pixels.filter((v: number) => v > 0 && v < 255).length
  assert.equal(island, flood.raster.islandCells)
  assert.ok(png.pixels.includes(0) && png.pixels.includes(255))
})

test('the PNG coder round-trips', () => {
  const pixels = new Uint8Array([0, 10, 254, 255, 60, 61, 62, 63, 1, 2, 3, 4])
  const back = decodePng(encodePng({ width: 4, height: 3, pixels }))
  assert.deepEqual([back.width, back.height, [...back.pixels]], [4, 3, [...pixels]])
})

test('flood claims add up and line up with the storms', () => {
  const { nfip } = record
  assert.equal(nfip.helene.claims, 936)
  assert.equal(nfip.helene.paid, 130663446)
  assert.equal(
    nfip.blockGroups.reduce((t, b) => t + b.claims, 0),
    nfip.helene.claims,
  )
  assert.equal(
    nfip.blockGroups.reduce((t, b) => t + b.policies, 0),
    nfip.policiesInForce,
  )
  assert.deepEqual(
    nfip.ladder.map((s) => s.name),
    ['Milton', 'Debby', 'Eta', 'Idalia', 'Helene'],
  )
  // Ordered by water level, and only Helene crosses the island's median ground.
  for (let i = 1; i < nfip.ladder.length; i++)
    assert.ok(nfip.ladder[i].level > nfip.ladder[i - 1].level)
  assert.deepEqual(
    nfip.ladder.filter((s) => s.level > record.flood.ground.median).map((s) => s.name),
    ['Helene'],
  )
})

test('demolitions by year and since Helene', () => {
  const { byYear, baseline, postHelene } = record.demolitions
  assert.deepEqual(
    byYear.map((r) => r.year),
    Array.from({ length: 22 }, (_, i) => 2005 + i),
  )
  assert.equal(byYear.find((r) => r.year === 2025)!.parcels, 129)
  assert.equal(baseline.perYear, 22.2)
  assert.equal(postHelene.parcels, 185)
  assert.equal(postHelene.clearedOnRoll + postHelene.standingOnRoll, postHelene.parcels)
  assert.equal(
    postHelene.byMonth.reduce((t, m) => t + m.demolitions, 0),
    postHelene.parcels,
  )
  assert.equal(
    postHelene.byMonth.reduce((t, m) => t + m.newConstruction, 0),
    postHelene.withNewConstruction,
  )
  // No permit before the storm is counted as after it.
  assert.ok(postHelene.first >= '2024-09-26')
})

test('every source has a public address and a group', () => {
  const grouped = groupSources()
  assert.equal(
    grouped.reduce((t, g) => t + g.items.length, 0),
    record.sources.length,
  )
  for (const s of record.sources) assert.match(s.href, /^https:\/\//, s.id)
  const keys = grouped.map((g) => g.key)
  for (const k of ['nhc', 'coops', 'usgs', 'fema', 'local']) assert.ok(keys.includes(k as never), k)
})

test('formatting', () => {
  assert.equal(easternTime('2024-09-27T04:42:00Z'), 'Sep 27, 12:42 a.m. EDT')
  assert.equal(easternTime('2024-10-10T02:12:00Z'), 'Oct 9, 10:12 p.m. EDT')
  assert.equal(feet(-4.783), '−4.78 ft')
  assert.equal(dollars(130663446), '$130.7 million')
  assert.equal(dollars(152011), '$152,011')
  assert.deepEqual(ticks(0, 150, 3), [0, 50, 100, 150])
  assert.deepEqual(ticks(-2, 9, 6), [-2, 0, 2, 4, 6, 8])
  assert.deepEqual(cumulative([1, 2, 3]), [1, 3, 6])
  assert.equal(
    nearestHour(
      ['2024-01-01T00:00:00Z', '2024-01-01T01:00:00Z'],
      Date.parse('2024-01-01T00:40:00Z'),
    ),
    1,
  )
})

test('the CSV reader handles quotes and commas', () => {
  assert.deepEqual(csv('a,b\n"x, y","say ""hi"""\n'), [{ a: 'x, y', b: 'say "hi"' }])
})

test('heights read as feet above a normal high tide at their own gauge', () => {
  const top = peak('helene')!
  assert.equal(overTide(top.max).toFixed(2), '7.19')
  assert.equal(tideWords(top.max), '7.2 ft above a normal high tide')
  assert.equal(tideWords(peak('milton')!.min), '5.6 ft below a normal high tide')
  const stPete = peak('helene', '8726520')!
  assert.equal(tideWords(stPete.max, stationById('8726520')!), '6.3 ft above a normal high tide')
})

test('the plain notes belong to published storms and agree with the record', () => {
  const ids = new Set(storms.map((s) => s.id))
  for (const [id, copy] of Object.entries(stormCopy)) {
    assert.ok(ids.has(id), id)
    for (const text of [copy.note, copy.water, ...(copy.sources ?? [])])
      if (text) assert.doesNotMatch(text, /\u2014|unconfirmed|unverified|corroborated/i, id)
  }
  // Every storm with a known account has a note, and Helene's and Milton's match the gauge.
  for (const s of storms) if (s.evidence !== 'unknown') assert.ok(stormCopy[s.id]?.note, s.label)
  assert.ok(stormCopy[helene.id].water!.includes(tideWords(peak('helene')!.max)))
  assert.ok(stormCopy[milton.id].water!.includes(tideWords(peak('milton')!.min)))
  const atPeak = record.flood.levels.find((l) => l.level === 8.054)!
  assert.ok(stormCopy[helene.id].note!.includes(Math.round(atPeak.share * 100) + '% of the island'))
  assert.equal(quietStorms(), storms.filter((s) => s.evidence === 'unknown').length)
})

test('every source has a title, a link and nothing left of the file it came from', () => {
  const all = stormSources(record.sources.map((s) => s.id))
  assert.equal(all.length, record.sources.length)
  for (const s of all) {
    assert.ok(s.title && s.href, s.id)
    assert.doesNotMatch(s.title, /\.(csv|zip|txt|json|tif)\b/i, s.id)
  }
})
