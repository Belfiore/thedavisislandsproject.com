// The doors, windows and roof caps fitted to an ordinary building (src/atlas/street/house.ts), and
// Villa de Leon, which is drawn by hand (villa-de-leon.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings } from '../src/content/scene'
import { adorn, crownOf, dress, island, standing } from '../src/atlas/street/surround'
import { styleOf } from '../src/atlas/street/house'
import { courtPlants, drawVillaDeLeon, villaDeLeon } from '../src/atlas/street/villa-de-leon'
import { enclosure } from '../src/atlas/street/roof'
import { local } from '../src/atlas/geo'
import type { Model } from '../src/atlas/street/parts'

const every = [...sceneBuildings, ...islandBuildings]
const fitted = (b: (typeof every)[number]) => {
  const model: Model = []
  adorn(model, b, 'measured planes', 1)
  return model.flatMap((p) => p.faces)
}

test('the openings of a house are those of its age, and the same on every visit', () => {
  const homes = every.filter((b) => b.look?.use === 'house' && crownOf(b) && !b.open)
  assert.ok(homes.length > 1200, `${homes.length} houses`)
  const eras = new Set(homes.map((b) => b.look!.era))
  assert.ok(eras.size >= 6, [...eras].join(', '))
  assert.ok(new Set(homes.map((b) => styleOf(b))).size >= 6)
  const some = homes.filter((_, i) => i % 45 === 0)
  let bare = 0
  for (const b of some) {
    const faces = fitted(b)
    assert.deepEqual(fitted(b), faces, `${b.id} is another house on the next visit`)
    if (faces.length < 40) bare++
    // Nothing hangs in the air beside the house or stands above its roof.
    const highest = Math.max(...b.shape!.f.flatMap((f) => f.flatMap((r) => r.filter((_, k) => k % 3 === 2)))) / 100
    const ring = b.ring.map(local)
    const [w, e, n, south] = [Math.min(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1])), Math.max(...ring.map((p) => p[1]))]
    for (const [, ...corners] of faces)
      for (const p of corners) {
        if (!p) continue
        assert.ok(p[1] < 0.8 + highest + 1.2, `${b.id}: something ${p[1].toFixed(1)} m up on a house of ${highest}`)
        assert.ok(p[0] > w - 3.5 && p[0] < e + 3.5 && p[2] > n - 3.5 && p[2] < south + 3.5, `${b.id}: something stands off the house`)
      }
  }
  assert.ok(bare <= some.length * 0.05, `${bare} of ${some.length} houses have next to nothing on their walls`)
})

test('no two neighbours need be alike: the houses of a street differ in their frames, doors and walls', () => {
  const homes = every.filter((b) => b.look?.use === 'house' && crownOf(b) && !b.open).slice(0, 60)
  const looks = homes.map((b) => [...new Set(fitted(b).map((f) => f[0]))].sort().join())
  assert.ok(new Set(looks).size > homes.length * 0.6, `${new Set(looks).size} kinds among ${homes.length}`)
})

test('Villa de Leon stands on its measured walls, rose with white trim, under tile, with its tower and its court', () => {
  const b = every.find((b) => b.id === villaDeLeon)!
  const tones = dress(b)
  const [r, g, bl] = [1, 3, 5].map((i) => parseInt(tones.wall.slice(i, i + 2), 16))
  assert.ok(r > g + 20 && r > bl + 20 && r > 200, `its walls are ${tones.wall}`)
  const model: Model = []
  drawVillaDeLeon(model, 1, { wall: tones.wall, trim: tones.rim, tile: tones.slope, deck: tones.deck })
  assert.ok(model.length && model.every((p) => p.from?.confidence && p.from.source && p.from.date))
  const points = model.flatMap((p) => p.faces.flatMap(([, ...c]) => c.filter((v) => v !== undefined)))
  assert.ok(points.length > 4000)
  const highest = Math.max(...points.map((p) => p[1])) - 0.5
  assert.ok(Math.abs(highest - b.height.top) < 1.6, `drawn ${highest.toFixed(1)} m high, measured ${b.height.top}`)
  // The court is open to the sky, and planted.
  assert.ok(enclosure(crownOf(b)!.faces, standing(b), b.height.eave).length > 12)
  assert.ok(courtPlants.length > 15)
})

test('the island draws each building once, and a roof on posts has no walls', () => {
  const model: Model = []
  const list = island(model, islandBuildings, 2026, false, true)
  assert.equal(new Set(list.map((a) => a.building.id)).size, list.length)
  const open = islandBuildings.filter((b) => b.open)
  assert.ok(open.length > 100)
  for (const b of open) assert.ok(!b.look?.guess?.includes('open') && b.shape, b.id)
})
