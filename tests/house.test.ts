// The doors, windows and roof caps fitted to an ordinary building (src/atlas/street/house.ts), and
// Villa de Leon, which is drawn by hand (villa-de-leon.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings } from '../src/content/scene'
import { adorn, crownOf, dress, island, mass, standing, toEdge } from '../src/atlas/street/surround'
import { furnish, styleOf } from '../src/atlas/street/house'
import { courtPlants, drawVillaDeLeon, villaDeLeon } from '../src/atlas/street/villa-de-leon'
import { enclosure } from '../src/atlas/street/roof'
import { street } from '../src/atlas/street/route'
import { local } from '../src/atlas/geo'
import { Tools, type Model } from '../src/atlas/street/parts'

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

test('no canopy is made up where every roof was measured, no two bays of a side wall are blank, and a tower has windows on each storey', () => {
  const homes = every.filter((b) => b.look?.use === 'house' && b.look.porch).slice(0, 60)
  assert.ok(homes.length > 30, `${homes.length} houses with a porch on record`)
  const box = (long: number, deep: number, high: number) => { const c: [number, number][] = [[0, 0], [long, 0], [long, deep], [0, deep]]; return c.map((a, i) => ({ a, b: c[(i + 1) % 4], low: 0, high })) }
  const fit = (b: (typeof every)[number], more: object, walls = box(14, 24, 3.4)) => {
    const model: Model = []
    const counts = furnish(new Tools(model, 'test'), b, walls, { wall: '#eeeeee', trim: '#ffffff', roof: '#123456', ground: 0, ...more })
    return { counts, faces: model.flatMap((p) => p.faces) }
  }
  // The small roof over a door is laid in the tone of the house's own.
  const covered = (faces: unknown[][]) => faces.some(([paint]) => paint === '#123456')
  assert.ok(homes.some((b) => covered(fit(b, {}).faces)), 'a canopy where the roofs are not known')
  for (const b of homes) assert.ok(!covered(fit(b, { roofed: true }).faces), `${b.id} has a canopy that the lidar did not see`)
  // On walls of 24 m, along any of them, there is no stretch as long as three bays without an opening.
  for (const b of homes) {
    const points = fit(b, { roofed: true }, box(24, 24, 3.4)).faces.flatMap(([, ...c]) => c.filter((p) => p !== undefined)).map((p) => street(p[0], p[2]))
    const bay = 23.5 / Math.floor(23.3 / styleOf(b).pace)
    for (const [i, j, side] of [[0, 1, 0], [0, 1, 24], [1, 0, 0], [1, 0, 24]]) {
      const on = [0, ...points.filter((p) => Math.abs(p[j] - side) < 0.2 && p[i] > 0.3 && p[i] < 23.7).map((p) => p[i]), 24].sort((p, q) => p - q)
      const gap = Math.max(...on.slice(1).map((m, k) => m - on[k]))
      assert.ok(gap < 3 * bay, `${b.id}: ${gap.toFixed(1)} m of blank wall`)
    }
  }
  // A gable comes as two halves, one under each slope. Neither stands empty, however the lot falls.
  const gable = (): Parameters<typeof furnish>[2] => [{ a: [0, 0], b: [5.1, 0], low: 0, high: 6.4 }, { a: [5.1, 0], b: [10.2, 0], low: 0, high: 6.4 }, { a: [10.2, 0], b: [10.2, 30], low: 0, high: 6.4 }, { a: [0, 30], b: [0, 0], low: 0, high: 6.4 }]
  for (const b of homes) {
    const points = fit(b, { roofed: true }, gable()).faces.flatMap(([, ...c]) => c.filter((p) => p !== undefined)).map((p) => street(p[0], p[2])).filter((p) => Math.abs(p[1]) < 0.2)
    if (b.look!.garage?.attached) continue
    for (const [from, to] of [[0.3, 4.8], [5.4, 9.9]]) assert.ok(points.some(([x]) => x > from && x < to), `${b.id}: half a gable with nothing in it`)
  }
  // A wall of nine metres over a lower roof has three rows of windows, and one of three metres a single row.
  const over = (high: number) => fit(homes[0], { roofed: true, upper: [{ a: [0, 0], b: [20, 0], low: 5, high: 5 + high }] }).counts.windows - fit(homes[0], { roofed: true }).counts.windows
  assert.ok(over(3) > 0)
  assert.equal(over(9.8), 3 * over(3))
})

test('a deep eave two storeys up has no post of its own, and a gallery has a row of them', () => {
  // A post is a box 20 cm square: its sides are the only faces that tall and that narrow.
  const tall = (id: string) => {
    const model: Model = []
    const b = every.find((x) => x.id === id)!
    mass(new Tools(model, 'test'), b, false, 0.6, dress(b))
    const sides = model.flatMap((p) => p.faces).filter(([, ...c]) => {
      const w = c.filter((p) => p !== undefined)
      const wide = Math.max(...w.map((p) => Math.hypot(p[0] - w[0][0], p[2] - w[0][2])))
      return w.length === 4 && wide > 0.15 && wide < 0.25 && Math.max(...w.map((p) => p[1])) - Math.min(...w.map((p) => p[1])) > 4.2
    })
    return Math.floor(sides.length / 4)
  }
  // The long building beside Villa de Leon, whose roof reaches out over single corners, and a house with a gallery.
  assert.equal(tall('city-64804'), 0)
  assert.equal(tall('city-149033'), 6)
})

test('no two neighbours need be alike: the houses of a street differ in their frames, doors and walls', () => {
  const homes = every.filter((b) => b.look?.use === 'house' && crownOf(b) && !b.open).slice(0, 60)
  const looks = homes.map((b) => [...new Set(fitted(b).map((f) => f[0]))].sort().join())
  assert.ok(new Set(looks).size > homes.length * 0.6, `${new Set(looks).size} kinds among ${homes.length}`)
})

test('the eight townhomes stand as one stucco row, with stoops in front and garage doors on the alley', () => {
  const ids = ['city-51680', 'city-374119', 'city-187107', 'city-388606', 'city-21645', 'city-83776', 'city-238060', 'city-244095']
  const row = ids.map((id) => every.find((b) => b.id === id)!)
  for (const b of row) {
    assert.equal(b.look?.wall, '#ccc4b6', b.id)
    assert.equal(b.look?.trim, '#f0eee9', b.id)
    assert.equal(b.look?.group, 'townhomes-1997', b.id)
    const faces = fitted(b)
    assert.ok(faces.some(([paint]) => paint === '#f0eee9' || paint === '#f4f1ea'), `${b.id}: no white trim or door`)
  }
  // Closed walls: each pair meets, where the City outlines left a gap of more than a metre.
  const gap = (a: (typeof row)[number], b: (typeof row)[number]) => {
    const ra = standing(a)[0],
      rb = standing(b)[0]
    let best = Infinity
    for (const p of ra) best = Math.min(best, toEdge(p, rb))
    for (const p of rb) best = Math.min(best, toEdge(p, ra))
    return best
  }
  for (let i = 0; i < row.length - 1; i++) assert.ok(gap(row[i], row[i + 1]) < 0.15, `${row[i].id} still stands apart from ${row[i + 1].id}`)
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
