// The rules a measured roof goes through on its way to the map (scripts/compile-scene.mjs): the top of a parapet is level,
// the glare of the sun on metal is no paint, and only fired clay is orange and brown from tile to tile.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
// @ts-expect-error: a plain ES module without types
import { evened, leveled } from '../scripts/parapets.mjs'
// @ts-expect-error: a plain ES module without types
import { byHand as drawnByHand } from '../scripts/by-hand.mjs'
import { linear } from '../src/atlas/sky'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings, type SceneBuilding } from '../src/content/scene'

const heights = (ring: number[]) => ring.filter((_, i) => i % 3 === 2)
const spread = (ring: number[]) => Math.max(...heights(ring)) - Math.min(...heights(ring))
/** A flat roof of 12 m by 8 m and the four strips the lidar gave for the wall round it, one of them a ramp and one twisted. */
const deck = [40, 40, 300, 1160, 40, 300, 1160, 760, 300, 40, 760, 300]
const north = [0, 0, 345, 1200, 0, 302, 1160, 40, 298, 40, 40, 340]
const south = [40, 760, 348, 1160, 760, 344, 1200, 800, 310, 0, 800, 350]
const west = [0, 0, 351, 40, 40, 349, 40, 760, 305, 0, 800, 344]
const east = [1200, 0, 346, 1200, 800, 340, 1160, 760, 299, 1160, 40, 345]

test('the wall round a flat roof is as high at one end as at the other, and all of it as high as its best-read parts', () => {
  const [flat, ...rims] = (leveled([deck, north, south, west, east].map((r) => [r])) as number[][][]).map(([r]) => r)
  assert.deepEqual(flat, deck)
  assert.equal(new Set(rims.flatMap(heights)).size, 1)
  assert.ok(heights(rims[0])[0] >= 340 && heights(rims[0])[0] <= 351, `${heights(rims[0])[0]}`)
  // Its place on the plan is what was measured.
  for (const [n, was] of [north, south, west, east].entries()) assert.deepEqual(rims[n].filter((_, i) => i % 3 !== 2), was.filter((_, i) => i % 3 !== 2))
})

test('what is no parapet stays as it was measured: a skirt of tile, a gable end, a strip between two roofs, a wall round a roof that falls', () => {
  const same = (faces: number[][]) => assert.deepEqual(leveled(faces.map((r) => [r])), faces.map((r) => [r]))
  // A tiled skirt falls well below the roof it runs round, and a wide one is a roof of its own.
  same([deck, [0, 0, 240, 1200, 0, 240, 1160, 40, 320, 40, 40, 320]])
  same([deck, [0, -160, 320, 1200, -160, 320, 1160, 40, 380, 40, 40, 380]])
  // The slope over a small gable: three corners and a broad middle.
  same([deck, [40, 40, 310, 400, 40, 310, 220, -160, 420]])
  // Between two flat roofs it is a step, and has no outer edge.
  same([deck, north, [0, -600, 300, 1200, -600, 300, 1200, 0, 300, 0, 0, 300]])
  // A roof that falls to its drains by 5 cm a meter, its wall with it: the wall keeps its height above the roof.
  const falling = [40, 40, 300, 1160, 40, 356, 1160, 760, 356, 40, 760, 300]
  const [[wall]] = (leveled([[falling], [[0, 0, 338, 1200, 0, 398, 1160, 40, 396, 40, 40, 340]]]) as number[][][]).slice(1)
  assert.ok(spread(wall) > 50, `${spread(wall)}`)
})

test('a flat roof read as several flats a finger apart is one flat again, and a real step stays a step', () => {
  // 12 m by 8 m, its halves 8 cm apart, as the lidar has the fall to a drain.
  const half = (x: number, h: number) => [x, 0, h, x + 600, 0, h, x + 600, 800, h, x, 800, h]
  const even = (faces: number[][]) => (evened(faces.map((r) => [r])) as number[][][]).map(([r]) => r)
  const [one, two] = even([half(0, 300), half(600, 308)])
  assert.deepEqual([heights(one)[1], heights(one)[2]], [heights(two)[0], heights(two)[3]])
  assert.ok(Math.min(...heights(one)) >= 300 && Math.max(...heights(two)) <= 308)
  // Its place on the plan is what was measured, a step of 40 cm is one, and so are two flats that do not touch.
  assert.deepEqual(one.filter((_, i) => i % 3 !== 2), half(0, 0).filter((_, i) => i % 3 !== 2))
  for (const faces of [[half(0, 300), half(600, 340)], [half(0, 300), half(700, 308)]]) assert.deepEqual(even(faces), faces)
  // A slope that folds into a flat must not come loose from it.
  const slope = [1200, 0, 308, 1500, 0, 480, 1500, 800, 480, 1200, 800, 308]
  const [, right, up] = even([half(0, 294), half(600, 308), slope])
  assert.deepEqual(up, slope)
  assert.ok(Math.abs(heights(right)[1] - 308) <= 5, `${heights(right)}`)
})

const all: SceneBuilding[] = [...sceneBuildings, ...islandBuildings]
const drawn = drawnByHand('roofs') as unknown as { buildings: Record<string, { instead?: unknown; group?: unknown }>; toned: { id: string; planes?: [number, number, string][] }[] }

test('every measured parapet of the island is level', () => {
  let checked = 0
  for (const b of all) {
    if (!b.shape || b.look?.group || drawn.buildings[b.id]) continue
    const again = leveled(b.shape.f) as number[][][]
    for (const [n, [ring]] of again.entries()) for (const [i, h] of heights(ring).entries()) assert.ok(Math.abs(h - heights(b.shape.f[n][0])[i]) <= 26, `${b.id}: plane ${n} is no parapet with a level top`)
    checked++
  }
  assert.ok(checked > 1500, `${checked}`)
})

test('no measured flat roof of the island is broken by a step of a finger or two', () => {
  const broken: string[] = []
  for (const b of all) {
    if (!b.shape || b.look?.group || drawn.buildings[b.id]) continue
    const f = b.shape.f as number[][][]
    for (const [n, [ring]] of (evened(f) as number[][][]).entries()) if (heights(ring).some((h, i) => Math.abs(h - heights(f[n][0])[i]) > 4)) broken.push(`${b.id}: plane ${n}`)
  }
  // There were 74 of them on 28 roofs. What is left cannot be moved without opening a fold.
  assert.ok(broken.length <= 12, broken.join('\n'))
})

test('no flat of a roof is made even in such a way that a step opens where it met another one', () => {
  const measured = JSON.parse(readFileSync('data/scene/roofs-2026.json', 'utf8')).buildings as Record<string, { faces?: { ring: [number, number][]; h: number[]; kind?: string }[] }>
  const opened: string[] = []
  for (const [id, b] of Object.entries(measured)) {
    // In centimeters, as the compiler has them.
    const was = (b.faces ?? []).filter((f) => f.kind !== 'screen').map((f) => f.ring.map(([lon, lat], i) => [Math.round((lon + 82.458) * 9843257), Math.round((27.922 - lat) * 11081818), Math.round(f.h[i] * 100)]))
    if (was.length < 2) continue
    const now = (evened(was.map((ring) => [ring.flat()])) as number[][][]).map(([ring]) => ring)
    // Every corner that two planes shared, to a few centimeters, they share still.
    const shared = new Map<string, [plane: number, corner: number][]>()
    was.forEach((ring, n) => ring.forEach(([x, z], i) => shared.set(`${Math.round(x / 4)},${Math.round(z / 4)}`, [...(shared.get(`${Math.round(x / 4)},${Math.round(z / 4)}`) ?? []), [n, i]])))
    for (const met of shared.values())
      for (const [n, i] of met)
        for (const [m, k] of met) if (n < m && Math.abs(was[n][i][2] - was[m][k][2]) < 4 && Math.abs(now[n][i * 3 + 2] - now[m][k * 3 + 2]) > 8) opened.push(`${id}: planes ${n} and ${m} at ${was[n][i]}`)
  }
  assert.deepEqual(opened, [])
})

test('a metal roof is not painted with the light on it: no slope in the sun is lighter than its roof, and none in the shade darker, by what was read', () => {
  const light = (tone: string) => [1, 3, 5].reduce((n, i, k) => n + parseInt(tone.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0)
  const read = new Set(drawn.toned.flatMap((row) => (row.planes ?? []).map(([, , color]) => row.id + color)))
  for (const b of all) {
    if (b.look?.cover !== 'metal-seam' || !b.look.roof || !b.shape?.dyed) continue
    for (const [n, [color, cover]] of Object.entries(b.shape.dyed)) {
      if (cover || !read.has(b.id + color)) continue
      const ring = b.shape.f[+n][0]
      // The fall by the lowest and the highest corner is enough to tell south from north on a plane this steep.
      let [south, up, east] = [0, 0, 0]
      for (let i = 0; i < ring.length; i += 3) {
        const [x, z, h, u, w, g] = [0, 1, 2, 3, 4, 5].map((k) => ring[(i + k) % ring.length])
        east += (z - w) * (h + g)
        south += (h - g) * (x + u)
        up += (x - u) * (z + w)
      }
      const steep = Math.hypot(east, south) / Math.abs(up || 1)
      if (steep < 0.05) continue
      const toSun = south / up / steep
      assert.ok(light(color) > light(b.look.roof) ? toSun <= 0.36 : toSun >= 0.34, `${b.id}: plane ${n} is ${color} under a roof of ${b.look.roof}`)
    }
  }
})

test('a white tile is white from one to the next, and a clay one is not', () => {
  const shader = readFileSync('src/atlas/surface.ts', 'utf8').match(/atlasWarm \*= smoothstep\(([\d.]+), ([\d.]+)/)
  assert.ok(shader, 'how far a tile is warmer than its roof goes by the color of the roof')
  const fired = (tone: string) => {
    const c = linear(tone), t = (Math.max(...c) - Math.min(...c)) / Math.max(...c)
    return Math.min(1, Math.max(0, (t - +shader[1]) / (+shader[2] - +shader[1])))
  }
  for (const white of ['#e0ded9', '#e8e6e1', '#d6d5d0', '#929393']) assert.ok(fired(white) < 0.05, `${white}: ${fired(white)}`)
  for (const clay of ['#c3977c', '#b98f74', '#75605a', '#907463']) assert.ok(fired(clay) > 0.3, `${clay}: ${fired(clay)}`)
})
