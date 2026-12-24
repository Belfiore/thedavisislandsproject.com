import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-expect-error: a plain ES module without types
import { filed, straightened } from '../scripts/straighten.mjs'
import { islandBuildings } from '../src/content/island'

type Ring = number[]
const area = (r: Ring) => {
  let sum = 0
  for (let i = 0; i < r.length; i += 3) sum += r[i] * r[(i + 4) % r.length] - r[(i + 3) % r.length] * r[i + 1]
  return Math.abs(sum / 2)
}
const corners = (r: Ring) => r.length / 3
/** A gabled house 12 m by 8 m, its ridge along the middle, one eave read by the lidar as a run of small steps. */
const stepped: Ring = [0, 0, 300, 200, 0, 300, 200, 40, 312, 420, 40, 312, 420, 5, 300, 700, 5, 300, 700, 60, 318, 900, 60, 318, 900, 10, 303, 1200, 10, 303, 1200, 400, 420, 0, 400, 420]
const far: Ring = [0, 400, 420, 1200, 400, 420, 1200, 800, 300, 0, 800, 300]
const outline = [[0, 0], [1200, 0], [1200, 800], [0, 800]]

test('a stepped eave is drawn as the one line it is, and the ridge stays where it was', () => {
  const [[near], [back]] = straightened([[stepped], [far]], outline) as [Ring[], Ring[]]
  const eave = near.filter((_, i) => i % 3 === 1).filter((z) => z < 200)
  assert.ok(Math.max(...eave) - Math.min(...eave) <= 1, `the eave wanders by ${Math.max(...eave) - Math.min(...eave)} cm`)
  assert.ok(corners(near) < corners(stepped), 'the corners of the steps are gone')
  assert.deepEqual(back, far)
  // Not moved past what was measured, and toward its outer part: a tree over an eave takes returns away and never adds any.
  assert.ok(eave[0] >= 0 && eave[0] <= 40, `${eave[0]}`)
  assert.ok(Math.abs(area(near) / area(stepped) - 1) < 0.1)
})

test('a real corner is kept: a wing that stands out by two metres is no step', () => {
  const wing: Ring = [0, 0, 300, 500, 0, 300, 500, 200, 300, 1200, 200, 300, 1200, 900, 300, 0, 900, 300]
  assert.deepEqual(straightened([[wing]], [[0, 0], [500, 0], [500, 200], [1200, 200], [1200, 900], [0, 900]]), [[wing]])
})

test('a thin tooth over an eave is filed off, and a corner that two planes share stays however sharp it is', () => {
  // A branch lay over the eave: a tooth 2 m long and half a metre wide at its foot.
  const toothed: Ring = [0, 0, 300, 600, 0, 300, 640, -200, 300, 660, 0, 300, 1200, 0, 300, 1200, 400, 420, 0, 400, 420]
  const [[near], [back]] = filed([[toothed], [far]]) as [Ring[], Ring[]]
  assert.equal(corners(near), corners(toothed) - 1)
  assert.ok(near.every((v, i) => i % 3 !== 1 || v >= 0), 'the tooth is gone')
  assert.deepEqual(back, far)
  // The end of a hip is as sharp, and the plane beside it has the same corner.
  const hip: Ring = [0, 0, 300, 600, 0, 300, 640, -200, 300, 660, 0, 300, 1200, 0, 300, 1200, 400, 420]
  const beside: Ring = [640, -200, 300, 900, -260, 300, 900, -30, 300]
  assert.deepEqual(filed([[hip], [beside]]), [[hip], [beside]])
  // A gable's triangle is a whole face and no tooth.
  const end: Ring = [0, 0, 300, 100, 400, 500, 0, 800, 300]
  assert.deepEqual(filed([[end]]), [[end]])
})

test('no roof of the island was folded or lost by it', () => {
  let faces = 0
  for (const b of islandBuildings) {
    for (const [ring] of b.shape?.f ?? []) {
      faces++
      assert.ok(ring.length >= 9 && ring.every(Number.isFinite), b.id)
      assert.ok(area(ring) > 100, `${b.id}: a face of ${area(ring)} square centimetres`)
    }
  }
  assert.ok(faces > 20000, `${faces} faces`)
})
