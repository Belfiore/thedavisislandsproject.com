// The /places directory: the gazetteer's publication boundary, the merge with the site's own places,
// and the chip counts. Runs on eight real records copied into tests/fixtures, so it does not depend on
// the research branch being in the checkout.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { buildDirectory, directory, mapHref, searchText, slugify, type GazetteerRecord } from '../src/content/directory'
import { categories, chipCounts, inCategory, inStatus, matches } from '../src/content/directory-filter'
import { gazetteerLoaded } from '../src/content/directory'
import { editedPlaces, placeHistory, placeInYear, villageBuilding } from '../src/content/place-copy'
import { claims } from '../src/content/evidence'
import { village } from '../src/content/village'

function compile(path: string) {
  const dir = mkdtempSync(join(tmpdir(), 'gazetteer-'))
  const out = join(dir, 'out.json')
  try {
    execFileSync('node', ['scripts/compile-gazetteer.mjs'], { env: { ...process.env, GAZETTEER_PATH: path, GAZETTEER_OUT: out } })
    return JSON.parse(readFileSync(out, 'utf8')) as { source: unknown; records: GazetteerRecord[] }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const sample = compile('tests/fixtures/gazetteer-sample.json')
const entries = buildDirectory(sample.records)

test('without the gazetteer the build gets an empty list, not an error', () => {
  const empty = compile('tests/fixtures/no-such-gazetteer.json')
  assert.deepEqual(empty, { source: null, records: [] })
  assert.equal(buildDirectory([]).length, 5)
})

test('only public fields cross the boundary, and a place with no sourced point has none', () => {
  const keys = Object.keys(sample.records[0]).sort()
  for (const field of ['coordinate_method', 'claim_ids', 'image', 'new_in_batch_100xx', 'lon', 'lat'])
    assert.ok(!keys.includes(field), field)
  const poinciana = sample.records.find((r) => r.id === 'gaz-030')!
  assert.equal(poinciana.point, null)
  assert.equal(poinciana.precision, 'none')
})

test('a gazetteer entry for one of the site places merges into it, once', () => {
  // 5 site places + 8 gazetteer entries, two of which describe site places.
  assert.equal(entries.length, 11)
  assert.equal(new Set(entries.map((e) => e.slug)).size, entries.length)
  const pool = entries.find((e) => e.slug === 'roy-jenkins-pool')!
  assert.equal(pool.id, 'P001')
  assert.equal(pool.gazetteerId, 'gaz-005')
  assert.equal(pool.years, '1929-present')
  assert.ok(!entries.some((e) => e.id === 'gaz-005' || e.id === 'gaz-064'))
  assert.equal(entries.find((e) => e.id === 'gaz-037')!.slug, 'davis-arms-hotel')
})

test('chips count by category, with Lost across them, and follow the Present / Lost switch', () => {
  const all = chipCounts(entries, 'all')
  assert.equal(all.get('all'), 11)
  assert.equal(all.get('hotels'), 3)
  assert.equal(all.get('businesses'), 4)
  assert.equal(all.get('lost'), 3)
  assert.equal(all.get('schools'), undefined)
  const sum = categories.filter((c) => c.key !== 'lost').reduce((n, c) => n + (all.get(c.key) ?? 0), 0)
  assert.equal(sum, 11)
  const present = chipCounts(entries, 'present')
  assert.equal(present.get('all'), 7)
  assert.equal(present.get('hotels'), undefined)
  assert.equal(present.get('lost'), undefined)
  assert.equal(chipCounts(entries, 'lost').get('all'), 3)
  // A never-built hotel is in Lost places, and in no present list.
  const arms = entries.find((e) => e.id === 'gaz-037')!
  assert.ok(inCategory(arms, 'lost') && inCategory(arms, 'hotels') && !inStatus(arms, 'present'))
})

test('search covers names and addresses, and the map link needs a landmark, a site record or a point', () => {
  const find = (q: string) => entries.filter((e) => matches(searchText(e), q)).map((e) => e.id)
  assert.deepEqual(find('merry makers'), ['gaz-041'])
  assert.deepEqual(find('124 Danube Avenue'), ['gaz-041'])
  assert.ok(find('238 east davis blvd').includes('gaz-107'))
  assert.equal(find('zzzz').length, 0)
  const href = (id: string) => mapHref(entries.find((e) => e.id === id)!)
  assert.equal(href('gaz-041'), '/explore?landmark=merry-makers-club')
  assert.equal(href('gaz-001'), '/explore?landmark=marjorie-park')
  assert.equal(href('gaz-107'), '/explore?place=davis-island-super-market')
  assert.equal(href('gaz-030'), undefined)
  assert.equal(href('gaz-037'), undefined)
  // A lost landmark opens in the last year it stood on mapped land; a lost place with plain dates too.
  assert.equal(mapHref(directory.find((e) => e.slug === 'davis-islands-coliseum')!), '/explore?landmark=davis-islands-coliseum&year=1954')
  assert.equal(mapHref(directory.find((e) => e.slug === 'berkeley-preparatory-school-davis-islands-campus')!), '/explore?place=berkeley-preparatory-school-davis-islands-campus&year=1969')
  assert.equal(slugify('Café & Bar (former)'), 'cafe-and-bar')
})

test('the plain wording of a place names a real place and rests on records the site holds', () => {
  if (gazetteerLoaded) for (const slug of editedPlaces) assert.ok(directory.some((e) => e.slug === slug), slug)
  const lines = [...Object.values(placeHistory).flat(), ...Object.values(placeInYear).flatMap((y) => Object.values(y).flat())]
  for (const l of lines) {
    assert.ok(l.records.length, l.text)
    for (const id of l.records) assert.ok([...claims, ...village.occupancies, ...village.buildings].some((r) => r.id === id), id)
  }
  for (const [slug, building] of Object.entries(villageBuilding)) {
    const number = /\d+/.exec(directory.find((e) => e.slug === slug)!.address!)![0]
    assert.match(village.buildings.find((b) => b.id === building)!.address, new RegExp(`\\b${number}\\b`), slug)
  }
})

test('no place is described in research’s own words', () => {
  const shown = directory.map((e) => [e.name, e.years, e.address, e.description, e.lostNote].filter(Boolean).join(' | '))
  for (const text of [...shown, ...Object.values(placeHistory).flat().map((l) => l.text)])
    assert.doesNotMatch(text, /unverified|unconfirmed|not (?:yet )?(?:verified|found|established)|on record|gazetteer|—/i, text)
})

test('a search still finds what research’s own name and address say, whatever the page prints', () => {
  const { records } = JSON.parse(readFileSync('src/content/gazetteer.generated.json', 'utf8')) as { records: GazetteerRecord[] }
  const original = buildDirectory(records)
  for (const e of original) {
    const shown = directory.find((d) => d.slug === e.slug)
    assert.ok(shown, e.slug)
    const text = searchText(shown)
    for (const word of searchText(e).split(' ').filter(Boolean)) assert.ok(text.includes(word), `${e.slug}: ${word}`)
  }
  const pool = directory.filter((e) => !e.place && searchText(e).includes('pool')).map((e) => e.slug)
  assert.ok(pool.includes('fast-swim-academy'))
})
