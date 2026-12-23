import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-expect-error: a plain ES module without types
import { planted } from '../scripts/planted.mjs'
// @ts-expect-error: a plain ES module without types
import { inside } from '../scripts/parked.mjs'
import { grounds } from '../src/content/grounds'

/** A house 14 m by 10 m with its front to the north, a drive to one end of it and a walk to its middle. Decimetres. */
const ring = [0, 0, 140, 0, 140, 100, 0, 100]
const drive = [0, -200, 40, -200, 40, 0, 0, 0]
const walk = [80, -200, 92, -200, 92, 0, 80, 0]
const house = { ring, use: 'house', front: 0, drive: [20, 0], path: [86, 0] }
const lay = (more = {}) => planted({ houses: [house], paved: [drive, walk], others: [ring], trees: [], ...more })

test('a bed keeps off the drive, the walk, the door and the garage', () => {
  // Whether a wall has a bed is drawn by lot, so the house is moved about until it has had its turn.
  let seen = 0
  for (let k = 0; k < 40; k++) {
    const by = (r: number[]) => r.map((v, i) => v + (i % 2 ? 0 : k * 370))
    const { strips, shrubs } = planted({ houses: [{ ...house, ring: by(ring), drive: by(house.drive), path: by(house.path) }], paved: [by(drive), by(walk)], others: [by(ring)], trees: [] })
    seen += strips.length
    for (const s of strips) {
      const [x, z] = [(s[4] + s[6]) / 2, (s[5] + s[7]) / 2]
      assert.ok(!inside(by(drive), x, z) && !inside(by(walk), x, z), `a bed on the paving at ${x}, ${z}`)
    }
    for (const [x, z, tall, wide] of shrubs) {
      assert.ok(!inside(by(ring), x, z) && !inside(by(drive), x, z) && !inside(by(walk), x, z), `a shrub at ${x}, ${z}`)
      assert.ok(Math.hypot(x - by(house.path)[0], z) >= 10, 'a shrub before the door')
      assert.ok(tall >= 3 && tall <= 14 && wide >= 2 && wide <= 8, `${tall} by ${wide}`)
    }
  }
  assert.ok(seen > 40, `${seen} beds in forty tries`)
})

test('the beds are the same on every build, and a shed or a house whose front is not known has none', () => {
  assert.deepEqual(lay(), lay())
  assert.equal(planted({ houses: [{ ...house, use: 'outbuilding' }], paved: [], others: [ring], trees: [] }).strips.length, 0)
  assert.equal(planted({ houses: [{ ...house, front: undefined }], paved: [], others: [ring], trees: [] }).strips.length, 0)
})

test('no shrub by rule stands where the survey found one', () => {
  const { shrubs } = lay({ trees: [[60, -6, 12, 40]] })
  assert.ok(shrubs.every(([x, z]: number[]) => Math.hypot(x - 60, z + 6) > 40))
})

test('the island has beds along its fronts, whole figures each', () => {
  const { strips, shrubs } = grounds.planting!
  assert.ok(strips.length % 8 === 0 && strips.length / 8 > 3000, `${strips.length / 8} strips`)
  assert.ok(shrubs.length % 4 === 0 && shrubs.length / 4 > 8000 && shrubs.length / 4 < 24000, `${shrubs.length / 4} shrubs`)
  assert.ok([...strips, ...shrubs].every(Number.isFinite))
})
