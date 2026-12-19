// Old Tampa Photos index: every entry is associated, events are published, and no restricted image is copied.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { entriesFor, islandEvents, otpEntries } from '../src/content/old-tampa-photos'
import { directory, mapHref, spotPlace } from '../src/content/directory'
import { documentedYears, eventGroundAt } from '../src/content/island-state'
import { present, recordAt } from '../src/content/records'
import { eventKinds, eventWanted, eventYear, events, happened } from '../src/atlas/event-layer'
import { categories } from '../src/content/directory-filter'

const raw = readFileSync('src/content/old-tampa-photos.generated.json', 'utf8')
const research = JSON.parse(readFileSync('research/datasets/old-tampa-photos/index.json', 'utf8'))

test('all 31 index entries compile as link-only records', () => {
  assert.equal(otpEntries.length, 31)
  assert.equal(new Set(otpEntries.map((e) => e.id)).size, 31)
  assert.deepEqual(
    otpEntries.map((e) => e.title),
    research.entries.map((e: { title: string }) => e.title),
  )
  for (const e of otpEntries) {
    assert.equal(e.rights, 'link_only', e.id)
    assert.match(e.page_url, /^https:\/\/www\.oldtampaphotos\.com\//, e.id)
    assert.ok(e.landmark_slugs.length + e.gazetteer_ids.length + e.place_slugs.length + e.event_ids.length > 0, e.id)
  }
  assert.doesNotMatch(raw, /squarespace-cdn|static1\.squarespace|images\.squarespace/)
})

test('the examples the owner named appear under those locations', () => {
  assert.ok(entriesFor({ landmark: 'hotel-mirasol' }).some((e) => e.id === 'otp-04'))
  assert.ok(entriesFor({ gazetteerId: 'gaz-085' }).some((e) => e.id === 'otp-14'))
  assert.ok(entriesFor({ placeSlug: '232-east-davis' }).some((e) => e.id === 'otp-14'))
  assert.ok(entriesFor({ buildingId: 'bld-0028' }).some((e) => e.id === 'otp-14'))
  assert.ok(entriesFor({ landmark: 'sandra-freedman-tennis-complex' }).some((e) => e.id === 'otp-15'))
})

test('the Mirasol basin caption conflict is kept on both locations', () => {
  const boats = otpEntries.find((e) => e.id === 'otp-04')!
  assert.ok(boats.landmark_slugs.includes('hotel-mirasol'))
  assert.ok(boats.landmark_slugs.includes('marjorie-park-marina'))
  assert.match(boats.note, /Marjorie Park/)
})

test('Events is a Places category, with the crashes and the other island incidents', () => {
  assert.ok(categories.some((c) => c.key === 'events' && c.label === 'Events'))
  const events = directory.filter((e) => e.category === 'events')
  assert.ok(events.length >= 4)
  for (const slug of [
    'f-4c-phantom-crash-1966',
    'tampa-police-helicopter-crash-1971',
    'c-17-wrong-airport-landing-2012',
    'coliseum-fire-1967',
  ]) {
    const row = directory.find((e) => e.slug === slug)
    assert.ok(row, slug)
    assert.equal(row!.category, 'events')
    assert.ok(row!.point)
    // An event opens the map in its own year.
    assert.equal(mapHref(row!), '/explore?place=' + slug + '&year=' + slug.match(/\d{4}$/)![0])
  }
  assert.ok(entriesFor({ eventId: 'evt-11001' }).some((e) => e.id === 'otp-21'))
  assert.ok(entriesFor({ eventId: 'evt-11002' }).some((e) => e.id === 'otp-29'))
  assert.ok(islandEvents.every((e) => e.point[0] < -82.43 && e.point[0] > -82.48))
  assert.equal(islandEvents.find((e) => e.slug === 'f-4c-phantom-crash-1966')!.address, '695 Geneva Place')
})

test('an event opens on the map from the year it happened, not only today', () => {
  for (const e of islandEvents) {
    const year = Number(e.years.match(/\d{4}/)![0])
    const place = spotPlace(e.slug)
    assert.ok(place, e.slug)
    assert.equal(place!.since, year, e.slug)
    assert.equal(recordAt(place!, year - 1), undefined, `${e.slug} before it happened`)
    assert.equal(recordAt(place!, year), place, `${e.slug} in its year`)
    assert.equal(recordAt(place!, present), place, `${e.slug} today`)
  }
  // A place that is not an event keeps today's record only.
  const other = directory.find((e) => e.category !== 'events' && !e.place && !e.landmark && e.point)
  if (other) assert.equal(spotPlace(other.slug)!.since, undefined)
})

test('an event pin stands on land in every year it is shown', () => {
  for (const e of islandEvents) {
    const from = eventYear(e)
    for (const y of [...documentedYears, present].filter((y) => y >= from))
      assert.equal(eventGroundAt(e.slug, y), 'land', `${e.slug} ${y}`)
  }
})

test('events are a category of the map directory: chip, search and year', () => {
  const all = { group: 'all', query: '' }
  assert.ok(events.every((e) => eventWanted(e, all)))
  assert.ok(events.every((e) => eventWanted(e, { group: 'events', query: '' })))
  assert.ok(events.every((e) => !eventWanted(e, { group: 'lost', query: '' })))
  assert.deepEqual(
    events.filter((e) => eventWanted(e, { group: 'all', query: 'phantom' })).map((e) => e.slug),
    ['f-4c-phantom-crash-1966'],
  )
  assert.deepEqual(
    events.map((e) => eventYear(e)),
    [...events.map((e) => eventYear(e))].sort((a, b) => a - b),
  )
  assert.deepEqual(
    events.filter((e) => happened(e, 1971)).map((e) => e.slug).sort(),
    ['coliseum-fire-1967', 'f-4c-phantom-crash-1966', 'tampa-police-helicopter-crash-1971'],
  )
  assert.equal(events.filter((e) => happened(e, 1965)).length, 0)
  // The layer names only what had happened by the year shown.
  const by = (y: number) => eventKinds(events.filter((e) => happened(e, y)))
  assert.equal(by(1966), 'a crash')
  assert.equal(by(1969), 'a crash and a fire')
  assert.equal(by(1971), 'two crashes and a fire')
  assert.equal(by(present), 'two crashes, a fire and a landing')
})
