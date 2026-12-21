// The places on the 3D map beside the landmarks and events: which are drawn in a year and why not,
// which share a point, how the list's categories and search answer, and the years the gazetteer
// compiler gives them. The rules run on hand-made entries; the counts on the compiled gazetteer,
// when the research branch is in the checkout.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { directory, gazetteerLoaded, spotPlace, type DirectoryEntry, type GazetteerRecord } from '../src/content/directory'
import { catalog } from '../src/content/landmark-catalog'
import {
  landmarkCategories,
  landmarkWanted,
  morePlaces,
  openYear,
  placeWanted,
  seenAt,
  spotKey,
  spotsAt,
} from '../src/content/place-layer'
import { present, recordAt } from '../src/content/records'

function compile(path: string) {
  const dir = mkdtempSync(join(tmpdir(), 'gazetteer-'))
  const out = join(dir, 'out.json')
  try {
    execFileSync('node', ['scripts/compile-gazetteer.mjs'], {
      env: { ...process.env, GAZETTEER_PATH: path, GAZETTEER_OUT: out },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return JSON.parse(readFileSync(out, 'utf8')) as { records: GazetteerRecord[] }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const place = (over: Partial<DirectoryEntry>): DirectoryEntry => ({
  id: 'gaz-test',
  slug: 'test-place',
  name: 'A test place',
  aliases: [],
  category: 'businesses',
  status: 'present',
  point: [-82.4545, 27.9262],
  evidence: [],
  sources: [],
  ...over,
})

test('the compiler gives a first and last year only where research gives a plain year', () => {
  const { records } = compile('tests/fixtures/gazetteer-sample.json')
  const byId = new Map(records.map((r) => [r.id, r]))
  assert.equal(byId.get('gaz-028')!.year_start, 1925)
  assert.equal(byId.get('gaz-028')!.year_end, 1965)
  assert.equal(byId.get('gaz-001')!.year_start, 1924)
  assert.equal(byId.get('gaz-001')!.year_end, null)
  // "See occupancy records for biz-0001" is not a year.
  assert.equal(byId.get('gaz-107')!.year_start, null)
})

test('the compiler refuses a place that ends before it begins', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gazetteer-bad-'))
  try {
    const sample = JSON.parse(readFileSync('tests/fixtures/gazetteer-sample.json', 'utf8'))
    const venetian = sample.records.find((r: { id: string }) => r.id === 'gaz-028')
    venetian.years = { ...venetian.years, start: '1965', end: '1925' }
    const path = join(dir, 'bad.json')
    writeFileSync(path, JSON.stringify(sample))
    assert.throws(() => compile(path))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a place is drawn only in the years research gives it, and says why not otherwise', () => {
  assert.deepEqual(seenAt(place({ point: undefined }), present), { on: false, why: 'No sourced position' })
  assert.deepEqual(seenAt(place({ status: 'never_built', from: 1925 }), 1950), { on: false, why: 'Never built' })
  // Standing today with a first year: from that year on, and not before.
  const opened = place({ from: 1965 })
  assert.deepEqual(seenAt(opened, 1964), { on: false, why: 'From 1965' })
  assert.equal(seenAt(opened, 1965).on, true)
  assert.equal(seenAt(opened, present).on, true)
  // Standing today with no first year: today only.
  const today = place({})
  assert.equal(seenAt(today, present).on, true)
  assert.deepEqual(seenAt(today, 1950), { on: false, why: 'Its years are not on the timeline yet' })
  // Lost with both years: the first year included, the last excluded.
  const lost = place({ status: 'lost', from: 1963, to: 1978 })
  assert.equal(seenAt(lost, 1963).on, true)
  assert.equal(seenAt(lost, 1977).on, true)
  assert.deepEqual(seenAt(lost, 1978), { on: false, why: 'Lost by 1978' })
  assert.deepEqual(seenAt(lost, present), { on: false, why: 'Lost by 1978' })
  // Lost or of unknown fate with no years: never drawn, today or before.
  assert.deepEqual(seenAt(place({ status: 'lost' }), present), { on: false, why: 'Lost' })
  assert.deepEqual(seenAt(place({ status: 'unknown' }), present), { on: false, why: 'Not known to stand today' })
  assert.deepEqual(seenAt(place({ status: 'lost', from: 1952 }), 1960), { on: false, why: 'Its years are not on the timeline yet' })
})

test('a place is never drawn where the land of the year is water at its point', { skip: !gazetteerLoaded }, () => {
  // Marjorie Park's point is open water on the 1921 chart, before the islands were made.
  const park = place({ id: 'gaz-001', point: [-82.455561, 27.933542], from: 1900 })
  assert.deepEqual(seenAt(park, 1921), { on: false, why: 'Water on the 1921 map' })
  assert.equal(seenAt(park, 1950).on, true)
})

test('the dots: one to a point, never a landmark, an event or one of the site’s own places', { skip: !gazetteerLoaded }, () => {
  for (const year of [1925, 1952, 1971, present]) {
    for (const spot of spotsAt(year)) {
      assert.ok(spot.entries.length > 0)
      for (const e of spot.entries) {
        assert.equal(spotKey(e.point!), spot.key)
        assert.equal(e.landmark, undefined)
        assert.notEqual(e.category, 'events')
        assert.equal(e.place, undefined)
        assert.equal(seenAt(e, year).on, true)
      }
    }
  }
  assert.equal(new Set(spotsAt(present).map((s) => s.key)).size, spotsAt(present).length)
  // The Biscayne Hotel and the school that used it share a point while both stand, and the hotel alone before.
  const at = (year: number) => spotsAt(year).find((s) => s.entries.some((e) => e.slug === 'biscayne-hotel'))
  assert.deepEqual(at(1970)?.entries.map((e) => e.slug).sort(), ['berkeley-preparatory-school-davis-islands-campus', 'biscayne-hotel'])
  assert.deepEqual(at(1950)?.entries.map((e) => e.slug), ['biscayne-hotel'])
  assert.equal(at(present), undefined)
})

test('every row of the list is a landmark, an event or one more place, once', { skip: !gazetteerLoaded }, () => {
  const events = directory.filter((e) => e.category === 'events')
  const landmarkRows = directory.filter((e) => e.landmark)
  assert.equal(morePlaces.length + events.length + landmarkRows.length, directory.length)
  assert.ok(morePlaces.every((e) => !e.landmark && e.category !== 'events'))
})

test('a place opened from the list opens in a year it is on the map', { skip: !gazetteerLoaded }, () => {
  for (const e of morePlaces.filter((x) => x.point)) {
    const year = openYear(e, present)
    const target = e.place ?? spotPlace(e.slug)
    assert.ok(target, e.slug)
    // Its record is there in that year, so the map opens it rather than nothing.
    assert.ok(recordAt(target, year), `${e.slug} in ${year}`)
  }
  const hotel = morePlaces.find((e) => e.slug === 'biscayne-hotel')!
  assert.equal(seenAt(hotel, openYear(hotel, present)).on, true)
  assert.equal(openYear(hotel, 1950), 1950)
})

test('a landmark answers the categories of the rows that describe it, and their names', { skip: !gazetteerLoaded }, () => {
  const wanted = (group: string, query = '') => catalog.filter((l) => landmarkWanted(l, { group, query })).map((l) => l.slug)
  assert.deepEqual(wanted('lost').sort(), ['davis-islands-coliseum', 'davis-islands-country-club', 'venetian-apartments'])
  assert.equal(wanted('hotels').length, 5)
  // The yacht club has its basin and its clubhouse; a plan never built does not make it lost.
  assert.deepEqual(landmarkCategories('davis-island-yacht-club').sort(), ['clubs', 'water'])
  assert.ok(!wanted('lost').includes('davis-island-yacht-club'))
  // The Village is the business district.
  assert.deepEqual(landmarkCategories('the-village-east-davis-blvd'), ['businesses'])
  assert.deepEqual(wanted('all', 'chesapeake'), ['davis-islands-coliseum'])
  // A name only the directory row gives still finds the landmark.
  assert.deepEqual(wanted('all', 'Davis Islands Swimming Pool'), ['roy-jenkins-pool'])
  assert.deepEqual(wanted('events'), [])
  assert.deepEqual(wanted('all', '').length, catalog.length)
})

test('a point chosen on the map lists only the places there', { skip: !gazetteerLoaded }, () => {
  const crowded = spotsAt(present).sort((a, b) => b.entries.length - a.entries.length)[0]
  assert.ok(crowded.entries.length > 1)
  const filter = { group: 'all', query: '', spot: crowded.key }
  assert.equal(morePlaces.filter((e) => placeWanted(e, filter)).length >= crowded.entries.length, true)
  assert.ok(morePlaces.filter((e) => placeWanted(e, filter)).every((e) => spotKey(e.point!) === crowded.key))
  assert.deepEqual(catalog.filter((l) => landmarkWanted(l, filter)), [])
})
