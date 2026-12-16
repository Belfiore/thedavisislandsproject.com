import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { local, origin, type AtlasData, centre, heightOf } from '../src/atlas/geo'
import {
  places,
  pool,
  findPlaces,
  photos,
  yearStops,
  inPeriod,
  recordAt,
  present,
} from '../src/content/records'
import { collection } from '../src/content/photographs'
import { stories } from '../src/content/stories'
const layer: AtlasData = JSON.parse(readFileSync('public/atlas.json', 'utf8'))
test('coordinate frame is metric, east and north have correct orientation', () => {
  assert.deepEqual(local(origin), [0, 0])
  const [e, s] = local([-82.457, 27.923])
  assert.ok(Math.abs(98.43 - e) < 0.01 && Math.abs(-110.82 - s) < 0.01)
})
test('land is closed and the modern layer contains no personal attributes', () => {
  assert.equal(layer.land.length, 2)
  for (const ring of layer.land) assert.deepEqual(ring[0], ring.at(-1))
  assert.ok(layer.buildings.length > 2000)
  assert.equal(new Set(layer.buildings.map((b) => b.id)).size, layer.buildings.length)
  for (const b of layer.buildings) {
    assert.deepEqual(Object.keys(b).sort(), ['height', 'id', 'levels', 'p'])
    assert.deepEqual(b.p.at(-1), b.p[0])
    assert.ok(heightOf(b) > 0)
  }
  assert.ok(statSync('public/atlas.json').size < 1e6)
})
test('curated footprint matches stay within 35 m of their place', () => {
  for (const p of places) {
    if (!p.building) continue
    const b = layer.buildings.find((b) => b.id === p.building)
    assert.ok(b)
    const [x, z] = local(centre(b)),
      [u, v] = local(p.point)
    assert.ok(Math.hypot(x - u, z - v) < 35, p.name)
  }
})
test('timeline handles unknown and open dates without backdating', () => {
  assert.equal(inPeriod({}, 1930), false)
  assert.equal(inPeriod({ until: 1900 }, 1900), false)
  assert.equal(recordAt(pool, 1928), undefined)
  assert.equal(recordAt(pool, 1964)?.name, 'Davis Islands Swimming Pool')
  assert.equal(recordAt(pool, 1965)?.name, 'Roy Jenkins Pool')
  for (const p of places)
    for (const y of yearStops) assert.ok(p.records.filter((r) => inPeriod(r, y)).length <= 1)
})
test('addresses, historical names and tenants resolve to the same place ID', () => {
  assert.equal(findPlaces('154 Columbia Dr.')[0], pool)
  assert.equal(findPlaces('Davis Islands Swimming Pool')[0], pool)
  assert.equal(findPlaces('232 E. Davis Blvd')[0], findPlaces('Pharmacy')[0])
  assert.equal(findPlaces('absolutely unknown').length, 0)
})
test('stories link to dates with available evidence and small, credited photos', () => {
  for (const s of stories) if (s.place) assert.ok(recordAt(s.place, s.year ?? present))
  for (const id of Object.keys(photos))
    assert.ok(statSync('public/archive/' + id + '.jpg').size < 250000)
})

test('archival images are uniquely cataloged and linked to known records', () => {
  const ids = collection.map((item) => item.id)
  assert.equal(ids.length, new Set(ids).size)
  assert.deepEqual(ids.map(String).sort(), Object.keys(photos).sort())
  let year = 0
  for (const item of collection) {
    assert.ok(item.year >= year)
    year = item.year
    assert.ok(photos[item.id][1].endsWith(String(year)))
    assert.match(item.print, /^PA [0-9]+$/)
    assert.ok(item.negative && item.note)
    if (item.placeId) assert.ok(places.some((p) => p.id === item.placeId))
    if (item.storyId) assert.ok(stories.some((s) => s.id === item.storyId))
  }
  const events = places.flatMap((p) => p.dates.map((d) => d[3]))
  assert.equal(new Set(events).size, events.length)
})
