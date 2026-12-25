import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bay, bayAt, bayBytes, baysOf } from '../src/atlas/surface'
import { wallBays } from '../src/atlas/street/mesh'
import { garages, mainComplex } from '../src/content/landmarks'
import { glazed, lamplit, surroundings } from '../src/atlas/street/surround'
import { surroundings as around } from '../src/content/scene'
import { islandBuildings as beyond } from '../src/content/island'
import type { Model } from '../src/atlas/street/parts'

test('lit walls: a wall has a window to a bay and a storey, and none where there is no room for one', () => {
  // A wall too short for a bay clear of its corners, or lower than a room, has none.
  assert.equal(baysOf(bay.wide + 2 * bay.margin - 0.01, 3), undefined)
  assert.equal(baysOf(8, bay.least - 0.01), undefined)
  // A single-storey house wall of ten metres: two bays, one storey.
  assert.deepEqual(baysOf(10, 2.9), { bays: 2, storeys: 1 })
  // Two full storeys only once the wall is two storeys high: a window is never cut by the eave.
  assert.deepEqual(baysOf(10, 5.9), { bays: 2, storeys: 1 })
  assert.deepEqual(baysOf(10, 6), { bays: 2, storeys: 2 })
  // Never more than the bytes can carry.
  const long = baysOf(500, 60)!
  assert.deepEqual([long.bays, long.storeys], bay.most)
  const [across, up] = bayBytes(long.bays + bay.margin / bay.wide, long.storeys)
  assert.ok(across <= 255 && up <= 255, `${across} ${up}`)
})

test('lit walls: a corner keeps its place through the bytes, and the first byte is never the one that means no wall', () => {
  for (const [along, up] of [
    [-0.147, -0.15],
    [0, 0],
    [3.5, 1],
    [20.1, 8],
  ]) {
    const bytes = bayBytes(along, up)
    assert.ok(bytes[0] >= 1 && Number.isInteger(bytes[0]) && Number.isInteger(bytes[1]))
    const [a, u] = bayAt(bytes)
    assert.ok(Math.abs(a - along) <= 0.5 / bay.across + 1e-9, `${a} for ${along}`)
    assert.ok(Math.abs(u - up) <= 0.5 / bay.up + 1e-9, `${u} for ${up}`)
  }
  // The strip of wall outside the first and the last bay never reaches a pane, even after rounding.
  const edge = bay.margin / bay.wide + 0.5 / bay.across
  assert.ok(1 - edge > bay.pane[2] && edge < bay.pane[0])
  // Nor does the wall below the floor line.
  assert.ok(1 - (bay.shift + 0.5 / bay.up) > bay.pane[3])
})

test('lit walls: only an upright wall standing on the ground is given bays, centred between its corners', () => {
  const floor = 0.9
  // Ten metres along x, from below the floor to 3.2 m above it.
  const a = [0, 0.4, 5],
    b = [10, 0.4, 5],
    c = [10, floor + 3.2, 5],
    d = [0, floor + 3.2, 5]
  const corners = wallBays(a, b, c, d, floor)!
  assert.equal(corners.length, 4)
  const at = corners.map((bytes) => bayAt([bytes[0], bytes[1]]))
  // Two bays: the wall runs from just before the first to just after the second, the same at both ends.
  assert.ok(Math.abs(at[0][0] + at[1][0] - 2) < 2 / bay.across, `${at[0][0]} ${at[1][0]}`)
  assert.ok(at[0][0] < 0 && at[1][0] > 2)
  // One storey: the top of the wall is the top of it, and the foot is below its floor.
  assert.ok(Math.abs(at[2][1] - 1) < 1 / bay.up && at[0][1] < 0)
  // Every corner carries the wall's own number, never 0.
  assert.ok(corners.every((bytes) => bytes[2] === corners[0][2] && bytes[2] >= 1 && bytes[2] <= 255))
  // A slope, a wall that starts above the floor (a step, a parapet) and a leaning face have none.
  assert.equal(wallBays(a, b, [10, 4, 7], [0, 4, 7], floor), undefined)
  assert.equal(wallBays([0, 3, 5], [10, 3, 5], [10, 6.5, 5], [0, 6.5, 5], floor), undefined)
  assert.equal(wallBays(a, b, [10, 4, 5], [0, 5, 5], floor), undefined)
})

test('lit walls: the buildings whose windows are modelled are left alone, and a marked building keeps its drawing', () => {
  assert.ok(around.length > 0)
  // A building of some size has modelled windows near to. From far off it has none, and its walls are lit in their place:
  // it would otherwise be the darkest thing on the island at night.
  for (const b of around) if (glazed(b)) assert.ok(!lamplit(b, false) && (lamplit(b, true) || garages.has(b.id)), b.id)
  const on = (id: string) => beyond.find((b) => b.id === id)!
  assert.ok(!lamplit(on(mainComplex.id), false) && lamplit(on(mainComplex.id), true), 'the hospital')
  assert.ok(!lamplit(on('city-411945'), true), 'the tower being built beside it')
  // A house on record has modelled windows near to, and lit walls in their place only from far off.
  for (const b of around) if (b.look) assert.equal(lamplit(b, false), false, b.id)
  assert.ok(around.some((b) => lamplit(b, true)), 'some building around the Village is lamplit')
  // Marking changes no face: the same model, with or without the dressing that marks it.
  const plain: Model = [],
    dressed: Model = []
  surroundings(plain, 'far, plain', false)
  surroundings(dressed, 'far, plain', true)
  assert.ok(plain.every((p) => !p.bays))
  const marked = dressed.filter((p) => p.bays)
  assert.equal(marked.length, around.filter((b) => b.lod !== 1 && lamplit(b, true)).length)
  assert.equal(
    dressed.reduce((n, p) => n + p.faces.length, 0),
    plain.reduce((n, p) => n + p.faces.length, 0),
  )
})
