import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-expect-error: a plain ES module without types
import { planted } from '../scripts/planted.mjs'
// @ts-expect-error: a plain ES module without types
import { bedded } from '../scripts/bedded.mjs'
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

test('shrubs along a wall stand in runs of one kind and touch', () => {
  const long = { ...house, ring: [0, 0, 400, 0, 400, 100, 0, 100], drive: undefined, path: undefined }
  const { shrubs } = planted({ houses: [long], paved: [], others: [long.ring], trees: [] })
  const front = (shrubs as number[][]).filter(([, z]) => z < 0).sort((a, b) => a[0] - b[0])
  const pairs = front.slice(1).map((b, i) => [front[i], b])
  assert.ok(front.length > 20, `${front.length} shrubs on 40 m`)
  assert.ok(pairs.filter(([a, b]) => b[0] - a[0] <= a[3] + b[3] + 1).length > pairs.length * 0.8, 'most of them touch')
  assert.ok(pairs.filter(([a, b]) => a[4] === b[4]).length > pairs.length * 0.6, 'the next is mostly of the same kind')
  assert.ok(new Set(front.map((s) => s[4])).size > 1, 'and there is more than one kind')
})

test('a garden is planted with two kinds at most, a bed that was traced too, so that neither looks like confetti', () => {
  for (let k = 0; k < 30; k++) {
    const by = (r: number[]) => r.map((v, i) => v + (i % 2 ? 0 : k * 370))
    const { shrubs } = planted({ houses: [{ ...house, ring: by(ring), drive: undefined, path: undefined }], paved: [], others: [by(ring)], trees: [] })
    assert.ok(new Set((shrubs as number[][]).map((s) => s[4])).size <= 2)
    const bed = { r: by([0, -200, 90, -200, 90, -140, 0, -140]), plants: 'mixed' }
    const stood = bedded({ beds: [bed], houses: [], trees: [] }) as number[][]
    assert.ok(stood.length > 12 && new Set(stood.map((s) => s[4])).size <= 2, `${stood.length} shrubs`)
    // Every one of them touches the next: none stands by itself.
    for (const [x, z, , r] of stood) assert.ok(stood.some(([p, q, , s]) => (p !== x || q !== z) && Math.hypot(p - x, q - z) <= r + s + 2), `a shrub alone at ${x}, ${z}`)
  }
})

test('the island has beds along its fronts, whole figures each', () => {
  const { strips, shrubs } = grounds.planting!
  // There were 3354 until the 442 were left out along which the lidar found nothing growing (scripts/scene/fronts.py).
  assert.ok(strips.length % 8 === 0 && strips.length / 8 > 2700, `${strips.length / 8} strips`)
  // Five figures a shrub since each says its kind. Every one costs time to draw: there were 18314 when they stood apart.
  // The beds traced round the landmarks added about 1,500 in December 2026, those of the photographed houses and the pool 500,
  // and those of the shops' street 300. The 23 beds that the second audit found bare in the map, each traced on the photograph, added 525.
  assert.ok(shrubs.length % 5 === 0 && shrubs.length / 5 > 8000 && shrubs.length / 5 < 20600, `${shrubs.length / 5} shrubs`)
  assert.ok([...strips, ...shrubs].every(Number.isFinite))
})
