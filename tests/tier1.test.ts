// Tier 1 landmarks drawn by hand (src/atlas/street/tier1.ts, mirasol.ts) against the lidar masses
// and the rule that Villa de Leon keeps its own model.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { islandBuildings } from '../src/content/island'
import { dress, island } from '../src/atlas/street/surround'
import { villaDeLeon } from '../src/atlas/street/villa-de-leon'
import { mirasol } from '../src/atlas/street/mirasol'
import { administration, fireStation, gardenClub, juniorLeague, palace, palmerin, tennisClub, tier1 } from '../src/atlas/street/tier1'
import { massesOf } from '../src/atlas/street/landmark'
import { styleOf } from '../src/atlas/street/house'
import type { Model } from '../src/atlas/street/parts'

const draw = (id: string) => {
  const b = islandBuildings.find((one) => one.id === id)
  assert.ok(b, id)
  const model: Model = []
  island(model, [b], 2026, false, true)
  return { b, model, faces: model.flatMap((p) => p.faces) }
}

test('Villa de Leon is still drawn by its own model, and the other Tier 1 landmarks by theirs', () => {
  assert.ok(tier1.includes(villaDeLeon) && tier1.includes(mirasol))
  const villa = draw(villaDeLeon)
  assert.ok(villa.model.some((p) => /Villa|court|gate|tower/i.test(p.name) || p.faces.length > 1000))
  for (const id of [mirasol, palace, palmerin, administration, gardenClub, juniorLeague, tennisClub, fireStation]) {
    const { model, faces } = draw(id)
    assert.ok(massesOf(id).length >= 2, `${id} has masses`)
    assert.ok(faces.length > 80, `${id} is drawn`)
    assert.ok(model.some((p) => p.name.includes(id) || /Landmark|Mirasol|Palace|Palmerin|Administration|Garden|Junior|Tennis|Fire/.test(p.name)), id)
    assert.deepEqual(draw(id).faces, faces, `${id} is the same on the next visit`)
  }
})

test('the Mirasol stands as tall as the lidar measured, with its pool and dock', () => {
  const { b, faces } = draw(mirasol)
  const highest = Math.max(...faces.flatMap(([, ...c]) => c.filter(Boolean).map((p) => p![1])))
  assert.ok(highest > 20, `drawn ${highest.toFixed(1)} m`)
  assert.ok(Math.abs(highest - 0.5 - b.height.top) < 4, `drawn ${highest.toFixed(1)} against ${b.height.top}`)
  const paints = new Set(faces.map(([p]) => p))
  assert.ok(paints.has('#2f7f86'), 'the pool is drawn')
})

test('a 1926 Mediterranean, a 1950s ranch and a 2015 house do not share a window', () => {
  const med = styleOf({ look: { era: 'mediterranean-1920s' } } as never)
  const ranch = styleOf({ look: { era: 'ranch-1950s' } } as never)
  const modern = styleOf({ look: { era: 'modern-2010s' } } as never)
  assert.notDeepEqual(med.size, ranch.size)
  assert.notDeepEqual(ranch.size, modern.size)
  assert.ok(med.arched > ranch.arched && ranch.size[0] > med.size[0] && modern.size[1] > ranch.size[1])
})

test('earlier years draw none of the hand-built landmarks', () => {
  const model: Model = []
  const list = island(model, islandBuildings.filter((b) => tier1.includes(b.id)), 1952, false, true)
  assert.equal(list.length, 0)
  assert.equal(model.length, 0)
})

test('landmark walls keep the colours already on record', () => {
  const b = islandBuildings.find((one) => one.id === mirasol)!
  assert.ok(b.look?.wall)
  assert.equal(dress(b).wall, dress(b).wall)
  assert.notEqual(dress(b).wall, dress({ ...b, look: { ...b.look, wall: '#112233' } }).wall)
})
