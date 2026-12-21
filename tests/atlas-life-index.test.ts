// The list a frame stands (src/atlas/life/index.ts): what counts as moving in or near the view.
// The scene asks for frames at speed only while that count is above nothing, so a thing that
// stands where it is must not be in it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { instantOf } from '../src/atlas/clock'
import type { AtlasData } from '../src/atlas/geo'
import { islandLife, type Look } from '../src/atlas/life'
import { world, length } from '../src/atlas/street/route'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const monday = instantOf({ year: 2026, month: 12, day: 21, hour: 0, minute: 0 })
const [x, , z] = world(length / 2, 0)
// A view over the Village and a little more: every marked space is inside it.
const look: Look = { scale: 5, dark: 0, sun: new T.Vector3(0.3, 0.8, 0.5), shade: 0.4, share: 1, arrive: 1, x, z, reach: 260 }

test('a parked car is drawn and is not counted as moving, so a view of parked cars alone asks for no frames at speed', () => {
  const life = islandLife(atlas, undefined)
  // At lunch the Village holds parked cars and people: things move in the view.
  life.update(monday + 12.5 * 3600000, look)
  const lunch = life.census()
  assert.ok(lunch.parked > 10 && lunch.near > 3)
  assert.equal(lunch.drawn, lunch.total)
  // Late at night there comes a minute when cars stand in the Village and nothing else is near: nothing there moves.
  let found = false
  for (let ms = monday + 22 * 3600000; ms < monday + 28 * 3600000 && !found; ms += 60000) {
    life.update(ms, look)
    const c = life.census()
    if (c.parked > 0 && c.near === 0) found = true
  }
  assert.ok(found, 'no minute of the night had parked cars and nothing moving near them')
  // A view far from everything counts nothing, whatever is about elsewhere.
  life.update(monday + 12.5 * 3600000, { ...look, x: 4000, z: 4000, reach: 100 })
  assert.equal(life.census().near, 0)
  assert.ok(life.census().total > 40)
  life.dispose()
})
