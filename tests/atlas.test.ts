import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { local, origin, type AtlasData, centre, heightOf } from '../src/atlas/geo'
import {
  places,
  pool,
  findPlaces,
  photos,
  bay,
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
  assert.equal(recordAt(pool, 1930), undefined)
  assert.equal(recordAt(pool, present), pool)
  assert.equal(recordAt(bay, 1925), undefined)
  assert.equal(recordAt(bay, 1926), bay)
  assert.equal(recordAt(bay, 1927), undefined)
  assert.equal(recordAt(bay, 1952), bay)
})
test('search respects catalog names and drops unsupported occupants', () => {
  assert.equal(findPlaces('154 Columbia Dr.')[0], pool)
  assert.equal(findPlaces('Davis Islands Swimming Pool')[0], pool)
  assert.equal(findPlaces('Davis Island Super Market')[0], bay)
  assert.equal(findPlaces('Pharmacy').length, 0)
})
test('photographs retain their host and research ids and link only to supported places', () => {
  assert.deepEqual(collection.map((p) => p.id).sort(), Object.keys(photos).map(Number).sort())
  for (const p of collection) {
    assert.ok(p.title && p.credit && p.assetId)
    assert.equal(p.rights, 'public_domain')
    assert.equal(new URL(p.image).origin, new URL(p.url).origin)
    assert.ok(stories.some((s) => s.id === p.storyId))
    if (p.placeId) assert.ok(places.find((a) => a.id === p.placeId))
  }
  for (const s of stories) if (s.place) assert.ok(recordAt(s.place, s.year ?? present))
})
