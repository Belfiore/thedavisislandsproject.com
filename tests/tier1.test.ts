// The landmarks everyone on the island knows each have a model of their own (src/atlas/street/models.ts), today only, and
// keep the height the lidar measured and the colors on record.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { islandBuildings } from '../src/content/island'
import { dress, island } from '../src/atlas/street/surround'
import { villaDeLeon } from '../src/atlas/street/villa-de-leon'
import { drawn } from '../src/atlas/street/models'
import { terminalId } from '../src/atlas/street/terminal'
import { styleOf } from '../src/atlas/street/house'
import type { Model } from '../src/atlas/street/parts'

const mirasol = 'city-169177'
const landmarks = {
  villa: villaDeLeon,
  mirasol,
  palace: 'city-772075',
  palmerin: 'city-772047',
  administration: 'city-772077',
  'garden club': 'city-43088',
  'junior league': 'city-134638',
  'tennis club': 'city-134427',
  'fire station': 'city-440603',
  hospital: 'city-392785',
  terminal: terminalId,
}
const draw = (id: string) => {
  const b = islandBuildings.find((one) => one.id === id)
  assert.ok(b, id)
  const model: Model = []
  const [made] = island(model, [b], 2026, false, true)
  return { b, model, made, faces: model.flatMap((p) => p.faces) }
}

test('each landmark is drawn by a model of its own, and the same on the next visit', () => {
  for (const [name, id] of Object.entries(landmarks)) {
    assert.ok(drawn[id], `${name} has no model`)
    const { model, made, faces } = draw(id)
    assert.equal(made.massing, 'by hand', name)
    assert.ok(!model.some((p) => p.name === 'Building • ' + id), `${name}: its measured mass stands in it as well`)
    assert.ok(faces.length > 80, `${name}: ${faces.length} faces`)
    assert.ok(model.every((p) => !p.faces.length || (p.from?.source && p.from.date && p.from.confidence)), `${name}: a part without a source`)
    assert.deepEqual(draw(id).faces, faces, `${name} is another on the next visit`)
  }
})

test('the Mirasol stands as tall as the lidar measured', () => {
  const { b, faces } = draw(mirasol)
  const highest = Math.max(...faces.flatMap(([, ...c]) => c.filter(Boolean).map((p) => p![1])))
  assert.ok(highest > 20 && Math.abs(highest - 0.5 - b.height.top) < 4, `drawn ${highest.toFixed(1)} against ${b.height.top}`)
})

test('a 1926 Mediterranean, a 1950s ranch and a 2015 house do not share a window', () => {
  const med = styleOf({ look: { era: 'mediterranean-1920s' } } as never)
  const ranch = styleOf({ look: { era: 'ranch-1950s' } } as never)
  const modern = styleOf({ look: { era: 'modern-2010s' } } as never)
  assert.notDeepEqual(med.size, ranch.size)
  assert.notDeepEqual(ranch.size, modern.size)
  assert.ok(med.arched > ranch.arched && ranch.size[0] > med.size[0] && modern.size[1] > ranch.size[1])
})

test('earlier years draw none of these models', () => {
  const model: Model = []
  const mine = new Set(Object.values(landmarks))
  const list = island(model, islandBuildings.filter((b) => mine.has(b.id)), 1952, false, true)
  assert.equal(list.length, 0)
  assert.equal(model.length, 0)
})

test('landmark walls keep the colors on record', () => {
  const b = islandBuildings.find((one) => one.id === mirasol)!
  assert.ok(b.look?.wall)
  assert.notEqual(dress(b).wall, dress({ ...b, look: { ...b.look, wall: '#112233' } }).wall)
})
