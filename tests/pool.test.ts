import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Raycaster, Vector3 } from 'three'
import { local, centre, type AtlasData } from '../src/atlas/geo'
import { geometry, dispose, poolModel } from '../src/atlas/geometry'
import { atPool } from '../src/atlas/pool'
import { pool } from '../src/content/records'

const layer: AtlasData = JSON.parse(readFileSync('public/atlas.json', 'utf8'))

test('the raised pool uses all five mapped forms with one pickable mesh', () => {
  const model = poolModel(layer)
  assert.ok(model)
  const positions = model.geometry.getAttribute('position')
  assert.ok(positions.count / 3 < 3000)
  assert.ok(positions.array.every(Number.isFinite))
  assert.equal(positions.count / 3, model.userData.ids.length)
  assert.ok(model.userData.ids.every(atPool))
  assert.deepEqual(
    new Set(model.userData.ids),
    new Set([775139314, 775139316, 775139317, 775139318, 775139319]),
  )
  const { town, terrain, poolOverview } = geometry(layer)
  assert.equal(poolOverview.parent, town)
  const meshes = [poolOverview, model]
  const anchors = [pool.point, ...layer.buildings.filter((b) => atPool(b.id)).map(centre)]
  for (const anchor of anchors) {
    const [x, z] = local(anchor)
    const ray = new Raycaster(new Vector3(x, 30, z), new Vector3(0, -1, 0))
    for (const mesh of meshes) {
      const hit = ray.intersectObject(mesh, false)[0]
      assert.ok(hit)
      assert.ok(atPool(mesh.userData.ids[hit.faceIndex!]))
      if (mesh === model) assert.ok(hit.point.y > 4)
    }
  }
  dispose(model)
  dispose(town)
  dispose(terrain)
})

test('incomplete landmarks keep ordinary geometry instead of inventing missing basins', () => {
  assert.equal(
    poolModel({ ...layer, areas: layer.areas.filter((a) => a.id !== 775139319) }),
    undefined,
  )
  assert.equal(
    poolModel({ ...layer, buildings: layer.buildings.filter((b) => b.id !== 775139316) }),
    undefined,
  )
})
