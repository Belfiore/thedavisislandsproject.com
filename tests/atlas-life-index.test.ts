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
import { within } from '../src/atlas/life/batch'
import { graph } from '../src/atlas/life/planned'
import { streetLife } from '../src/atlas/life/traffic'
import { threshold } from '../src/atlas/day-rhythm'
import { deckAt, type Bridges } from '../src/content/bridges'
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

test('an island worked out a stream at a time beforehand is the same island', () => {
  const bridges = JSON.parse(readFileSync('public/bridges.json', 'utf8')) as Bridges
  const sim = monday + 17.2 * 3600000
  const cold = islandLife(atlas, undefined, [], bridges),
    warm = islandLife(atlas, undefined, [], bridges)
  let calls = 0
  while (warm.warm(sim)) calls++
  assert.ok(calls > 6 && !warm.warm(sim))
  cold.update(sim, look)
  warm.update(sim, look)
  assert.deepEqual(warm.census(), cold.census())
  assert.ok(warm.census().total > 250)
  cold.dispose()
  warm.dispose()
})

test('an island handed its streets made beforehand is the island that makes its own', () => {
  const bridges = JSON.parse(readFileSync('public/bridges.json', 'utf8')) as Bridges
  const sim = monday + 17.2 * 3600000
  const whole = islandLife(atlas, undefined, [], bridges),
    pieces = islandLife(atlas, undefined, [], bridges, streetLife(atlas, undefined, bridges, graph(atlas, undefined, bridges)))
  whole.update(sim, look)
  pieces.update(sim, look)
  assert.deepEqual(pieces.census(), whole.census())
  assert.ok(pieces.census().total > 250)
  whole.dispose()
  pieces.dispose()
})

test('a headlight’s pool of light lies clear of a bridge’s slope', () => {
  const bridges = JSON.parse(readFileSync('public/bridges.json', 'utf8')) as Bridges
  const life = islandLife(atlas, undefined, [], bridges)
  const lights = life.group.children.find((c) => (c as T.InstancedMesh).isInstancedMesh && c.renderOrder === 3) as T.InstancedMesh
  const place = new T.Matrix4(),
    at = new T.Vector3()
  const hidden: string[] = [],
    high: string[] = []
  let checked = 0
  // The pool ahead of a car is seven meters long from far off, and thirteen where its two lamps are seen: both are looked at.
  for (const [scale, long] of [[2.5, 7], [5, 13]]) for (let k = 0; k < 40; k++) {
    // Lights out of the view are not sent to the card, so this looks at the whole of the bridges.
    life.update(monday + 18.5 * 3600000 + k * 7000, { ...look, scale, dark: 1, x: 0, z: -1200, reach: 4000 })
    for (let i = 0; i < lights.count; i++) {
      lights.getMatrixAt(i, place)
      const e = place.elements
      if (Math.abs(Math.hypot(e[0], e[2]) - long) > 0.01) continue
      const on = (x: number, z: number) => bridges.decks.map((d) => deckAt(d, x, z, 0)).filter((y): y is number => y !== undefined && Math.abs(y - e[13]) < 1.2)
      for (const along of [-0.5, 0, 0.5]) {
        at.set(along, 0, 0).applyMatrix4(place)
        const road = on(at.x, at.z)
        if (!road.length) continue
        checked++
        const under = Math.max(...road) - at.y
        if (under > 0.02) hidden.push(`${under.toFixed(2)} m at ${at.x.toFixed(0)}, ${at.z.toFixed(0)}`)
        if (under < -0.75) high.push(`${(-under).toFixed(2)} m at ${at.x.toFixed(0)}, ${at.z.toFixed(0)}`)
      }
    }
  }
  // All but a few, where a slope grows steeper just ahead.
  assert.ok(checked > 200 && hidden.length < 0.03 * checked, `${hidden.length} of ${checked} under the road: ${hidden.slice(0, 12).join('; ')}`)
  assert.ok(high.length < 0.03 * checked, `${high.length} of ${checked} well over the road: ${high.slice(0, 40).join('; ')}`)
  life.dispose()
})

test('what is sent to the card is what the frame shows, whichever way the map is turned and tilted, and not all that is in the circle about it', () => {
  let [shown, sent, about] = [0, 0, 0]
  for (const bearing of [0, 37, 90, 145, 270])
    for (const tilt of [0, 0.4, Math.PI / 4, 1.1]) {
      const pane = { across: 46.7, deep: 30 / Math.cos(tilt), bearing, rise: Math.tan(tilt) }
      const reach = Math.hypot(pane.across, pane.deep) * 1.15 + 40
      const [c, s] = [Math.cos((bearing * Math.PI) / 180), Math.sin((bearing * Math.PI) / 180)]
      for (let i = 0; i < 4000; i++) {
        const [x, y, z] = [(threshold(i, 1) * 2 - 1) * reach, threshold(i, 2) * 20, (threshold(i, 3) * 2 - 1) * reach]
        if (Math.hypot(x, z) > reach) continue
        about++
        // Where it falls on the screen: across it, and up it with its height.
        const [right, up] = [x * c + z * s, (x * s - z * c) * Math.cos(tilt) + y * Math.sin(tilt)]
        const seen = Math.abs(right) <= pane.across && Math.abs(up) <= 30
        if (within(pane, x, z, y)) sent++
        if (!seen) continue
        shown++
        assert.ok(within(pane, x, z, y), `something in the frame is left out, looking along ${bearing} at a tilt of ${tilt.toFixed(1)}`)
      }
    }
  assert.ok(shown > 5000 && sent < about * 0.6, `${shown} shown, ${sent} sent of ${about}`)
  assert.ok(within(undefined, 5000, 5000))
})
