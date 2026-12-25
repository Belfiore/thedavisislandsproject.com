// The lots of the storm replay on which a house was torn down: which corners of the ground's houses go, and on which day.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { dater, type Marked } from '../src/components/storms/lots'

const marked: Marked[] = [{ ring: [[0, 0], [10, 0], [10, 8], [0, 8], [0, 0]], west: 0, east: 10, north: 0, south: 8, issued: 412 }]
/** Two houses in one square, the one on the lot and one 30 m from it, cut into patches that share their corners. */
const square = () => {
  const at = new T.BufferAttribute(new Float32Array([1, 0, 1, 9, 5, 7, 11.5, 3, 4, 31, 0, 1, 39, 5, 7, 31, 3, 7]), 3)
  return Array.from({ length: 40 }, (_, i) => {
    const g = new T.BufferGeometry()
    g.setAttribute('position', at)
    g.setIndex([i % 6, (i + 1) % 6, (i + 2) % 6])
    return g
  })
}

test('the corners of a house on a permitted lot have its day, eaves included, and those of the next house have none', () => {
  const [g] = square()
  assert.ok(dater(marked)(g))
  assert.deepEqual([...g.getAttribute('aGone').array], [412, 412, 412, -1, -1, -1])
})

test('the patches of a square share one list of days, as they share their corners', () => {
  const patches = square()
  const date = dater(marked)
  for (const g of patches) assert.ok(date(g))
  assert.equal(new Set(patches.map((g) => g.getAttribute('aGone'))).size, 1)
  // Asked again, nothing is worked out twice.
  for (const g of patches) assert.equal(date(g), false)
})
