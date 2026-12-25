// The lots of the storm replay on which a house was torn down: which building stands on each, and that all of it goes on its day and nothing of its neighbors.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { local } from '../src/atlas/geo'
import { islandMesh } from '../src/atlas/street/mesh'
import type { Model } from '../src/atlas/street/parts'
import { island, surroundings } from '../src/atlas/street/surround'
import type { XY } from '../src/atlas/water'
import { onLots, torndown } from '../src/components/storms/lots'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings } from '../src/content/scene'
import { theatre } from '../src/content/storm-theatre'
import { present } from '../src/content/village'

const print = (b: { id: string; ring: [number, number][] }) => {
  const ring = b.ring.map((p) => local(p) as XY)
  const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])]
  return { id: b.id, ring, west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs) }
}
const footprints = [...islandBuildings, ...sceneBuildings].map(print)
const lots = onLots(theatre.demolitions.lots, footprints)
const gone = torndown(lots)

type V = readonly [number, number, number]
/** A triangle by the place of its middle, to the centimeter. */
const middle = (...c: V[]) => [0, 1, 2].map((k) => Math.round((c[0][k] + c[1][k] + c[2][k]) * 33.3)).join()
const alone = (b: (typeof islandBuildings)[number]) => {
  const model: Model = []
  island(model, [b], present, false, true)
  return model.flatMap((p) => p.faces).flatMap(([, a, b, c, d]) => (d ? [middle(a, b, c), middle(a, c, d)] : [middle(a, b, c)]))
}

test('nearly every permit finds the building it was for, and two permits on one building go by the first', () => {
  assert.ok(lots.filter((l) => l.on).length > lots.length * 0.9)
  assert.equal(torndown([{ issued: 40, on: { id: 'a' } }, { issued: 12, on: { id: 'a' } }, { issued: 0, on: { id: 'b' } }, { issued: 3 }])('a'), 12)
  assert.equal(torndown([{ issued: 0, on: { id: 'b' } }])('b'), 0)
})

// Roofs that reach four to ten meters past the City's outline, and houses whose corners went with those of the house beside them.
test('a house that is torn down goes whole, and nothing of the houses beside it', () => {
  for (const id of ['city-771947', 'city-84974', 'city-250128', 'city-228907', 'city-358470']) {
    const own = footprints.find((f) => f.id === id)!
    const near = islandBuildings.filter((b) => { const [x, z] = local(b.ring[0]); return Math.hypot(x - own.ring[0][0], z - own.ring[0][1]) < 60 })
    // Whose each triangle is, from each house drawn by itself.
    const owner = new Map<string, string | undefined>()
    for (const b of near) for (const key of alone(b)) owner.set(key, owner.has(key) && owner.get(key) !== b.id ? undefined : b.id)
    const isle = islandMesh(near, true, true, gone)
    isle.detail(true, new T.Vector3(own.ring[0][0], 0, own.ring[0][1]), 500, true)
    let [known, all] = [0, 0]
    const seen = new Set<unknown>()
    isle.group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const [at, day] = [o.geometry.getAttribute('position'), o.geometry.getAttribute('aGone')] as T.BufferAttribute[]
      if (!day || seen.has(at)) return
      seen.add(at)
      const corner = (i: number): V => [at.getX(i), at.getY(i), at.getZ(i)]
      for (let i = 0; i < at.count; i += 3) {
        assert.ok(day.getX(i) === day.getX(i + 1) && day.getX(i) === day.getX(i + 2), 'a face is torn between two days')
        all++
        const whose = owner.get(middle(corner(i), corner(i + 1), corner(i + 2)))
        if (!whose) continue
        known++
        assert.equal(day.getX(i), gone(whose) ?? -1, `a face of ${whose} at ${corner(i).map((v) => v.toFixed(1))}`)
      }
    })
    // What a house has beside its neighbors differs a little from what it has alone, and the plain masses are drawn as well.
    assert.ok(known > all * 0.7, `${id}: ${known} of ${all}`)
    assert.ok(near.some((b) => gone(b.id) !== undefined), id)
  }
})

test('every part that is drawn for a house says whose it is', () => {
  const model: Model = []
  surroundings(model, 'near', true)
  const known = new Set(sceneBuildings.map((b) => b.id))
  assert.ok(model.length > 60)
  for (const part of model) assert.ok(part.of && known.has(part.of), part.name)
})
