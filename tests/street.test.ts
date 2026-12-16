import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { local, type AtlasData } from '../src/atlas/geo'
import { street, world, north, south, length } from '../src/atlas/street/route'
import { stops } from '../src/atlas/street/stops'
import { fronts, facing } from '../src/atlas/street/elevations'
import { buildings } from '../src/atlas/street/fronts'
import { promenade, crossings, parking } from '../src/atlas/street/promenade'
import type { Model } from '../src/atlas/street/parts'

test('Both East Davis endpoints and intermediate stops stay in the metric atlas frame', () => {
  assert.ok(Math.abs(length - 346) < 1)
  for (const [pt, s] of [
    [north, 0],
    [south, length],
  ] as const) {
    const [x, z] = local(pt),
      [X, , Z] = world(s, 0)
    assert.ok(Math.hypot(x - X, z - Z) < 0.001)
  }
  for (const [i, stop] of stops.entries()) {
    if (i) assert.ok(stop.s > stops[i - 1].s)
    const [x, , z] = world(stop.s, stop.offset ?? 0)
    const [s, d] = street(x, z)
    assert.ok(Math.hypot(s - stop.s, d - (stop.offset ?? 0)) < 0.001)
    if (stop.id) assert.ok(facing(stop.id))
  }
  for (const [, a, b, count] of parking) {
    assert.ok(a < b && count > 0)
    assert.ok(crossings.every((s) => s + 9 < a || s - 9 > b))
  }
})
test('Street model uses mapped IDs, finite surfaces and separate modern shop lettering', () => {
  const data = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
  const model: Model = []
  buildings(model, data.buildings)
  promenade(model)
  assert.deepEqual(
    new Set(model.filter((p) => p.id).map((p) => p.id)),
    new Set(Object.keys(fronts).map(Number)),
  )
  const labels = model.flatMap((p) => p.signs.map((s) => [p.id, s.text.replaceAll(' ', '')]))
  for (const [id, text] of [
    [522963518, 'LITTLEPALMCAFÉ'],
    [522963518, '205'],
    [522963693, 'BankOZK'],
    [522962286, 'KIKI'],
  ]) {
    assert.ok(labels.some(([key, sign]) => key === id && text === sign))
  }
  let triangles = 0
  for (const part of model) {
    for (const [paint, a, b, c, d] of part.faces) {
      assert.match(paint, /^#[a-f0-9]{6}$/i)
      for (const p of [a, b, c, d]) if (p) assert.ok(p.every(Number.isFinite))
      triangles += d ? 2 : 1
    }
  }
  assert.ok(triangles < 260000)
})
