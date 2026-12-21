import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pushed, skirtFall, skirtReach } from '../src/atlas/street/mesh'

test('contact shade: darkest at the wall, most of the fall in the first half metre, nothing at its reach', () => {
  assert.equal(skirtFall[0][0], 0)
  assert.equal(skirtFall.at(-1)![0], skirtReach)
  assert.equal(skirtFall.at(-1)![1], 0)
  for (let i = 1; i < skirtFall.length; i++) {
    assert.ok(skirtFall[i][0] > skirtFall[i - 1][0], 'each band lies farther out')
    assert.ok(skirtFall[i][1] < skirtFall[i - 1][1], 'and is lighter')
  }
  // Half of the shade is gone within half a metre of the wall.
  const [near, shade] = skirtFall[1]
  assert.ok(near <= 0.5 && shade <= skirtFall[0][1] / 2 + 1e-9)
  // Never so dark that ground in shade reads as a hole: no more than half black at the wall.
  assert.ok(skirtFall[0][1] <= 0.5)
})

test('contact shade: an outline pushed out stands its reach from every wall, and a sharp corner is not thrown far', () => {
  // A square of ten metres, anticlockwise as outlines are held.
  const ring: [number, number][] = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ]
  const out = pushed(ring, 2)
  const far = out.map(([x, y]) => Math.max(Math.abs(x - 5), Math.abs(y - 5)) - 5)
  const sign = Math.sign(far[0])
  // Every corner goes the same way, by the reach, measured from each of its two walls.
  for (const d of far) assert.ok(Math.abs(Math.abs(d) - 2) < 1e-9 && Math.sign(d) === sign, `${d}`)
  // A needle of a corner: the push is held, not sent to the far end of the mitre.
  const needle: [number, number][] = [
    [0, 0],
    [20, 0.5],
    [0, 1],
  ]
  const tip = pushed(needle, 2)[1]
  assert.ok(Math.hypot(tip[0] - 20, tip[1] - 0.5) <= 2 * 2 / 0.8 + 1e-9)
})
