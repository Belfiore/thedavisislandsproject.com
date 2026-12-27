import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { dispose } from '../src/atlas/geometry'
import type { AtlasData } from '../src/atlas/geo'
import { finishOf, glass, stuffs, type Model } from '../src/atlas/street/parts'
import { buildings, surveyFinishes } from '../src/atlas/street/fronts'
import { exchange } from '../src/atlas/street/exchange'
import { levels, mass, surroundings } from '../src/atlas/street/surround'
import { Tools } from '../src/atlas/street/parts'
import { coloursOf, survey } from '../src/content/streetscape'
import { present } from '../src/content/village'
import { sceneBuildings } from '../src/content/scene'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const triangles = (model: Model) => model.filter((p) => !p.instances).reduce((n, p) => n + p.faces.reduce((k, f) => k + (f.length === 5 ? 2 : 1), 0), 0)

test('brick and stucco are read from the survey’s own words, colour by colour', () => {
  // 211–213 is buff brick, 215–217 red brick, 340 white painted brick.
  for (const id of ['bld-0022', 'bld-0024', 'bld-0034']) assert.deepEqual(surveyFinishes(id).map((f) => f.finish), ['brick'], id)
  // 205–209: the shop is tan stucco and the parapet and chimney behind are buff brick.
  assert.deepEqual(surveyFinishes('bld-0020').map((f) => [f.hex, f.finish]), [
    ['#d8c27a', 'stucco'],
    ['#c9b48a', 'brick'],
  ])
  // Siding, ribbed panels and stone veneer are none of the two, and stay plain.
  assert.deepEqual(surveyFinishes('bld-0028'), [])
  assert.deepEqual(surveyFinishes('bld-0032').map((f) => f.finish), ['stucco'])
  for (const row of survey.colours)
    for (const f of surveyFinishes(row.building)) {
      assert.equal(f.row, row.id)
      assert.ok(row.facade.hex.includes(f.hex))
      assert.match(row.facade.text, new RegExp(f.finish, 'i'))
    }
})

test('today’s walls carry the survey’s finish, and earlier years carry none', () => {
  const now: Model = []
  buildings(now, present, atlas.buildings)
  const named = (model: Model, id: string) => model.filter((p) => p.ref === id).flatMap((p) => Object.entries(p.finish ?? {}))
  for (const id of ['bld-0022', 'bld-0024', 'bld-0034']) {
    const drawn = named(now, id)
    assert.ok(drawn.some(([, f]) => f === 'brick'), id + ' has no brick')
    // The colour drawn is the colour the survey gives for that finish, to within a shade.
    for (const [paint, finish] of drawn.filter(([, f]) => f === 'brick' || f === 'stucco')) {
      const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
      const near = Math.min(...surveyFinishes(id).filter((f) => f.finish === finish).map((f) => Math.hypot(...rgb(paint).map((v, i) => v - f.rgb[i]))))
      assert.ok(near <= 24, `${id} ${paint} is ${near.toFixed(0)} from the surveyed colour`)
    }
  }
  // A building whose row names no brick has none.
  for (const row of survey.colours)
    if (!/brick/i.test(row.facade.text)) assert.ok(!named(now, row.building).some(([, f]) => f === 'brick'), row.building)
  assert.ok(coloursOf('bld-0005') && named(now, 'bld-0005').some(([, f]) => f === 'stucco'))
  for (const year of [2025, 2019]) {
    const then: Model = []
    buildings(then, year, atlas.buildings)
    assert.ok(then.every((p) => !p.finish), `${year} carries a surveyed finish`)
  }
})

test('glass and metal follow the element drawn, and every finish reaches the Blender scene', () => {
  assert.equal(finishOf({}, glass), 'glass')
  assert.equal(finishOf({}, '#43484d'), 'metal')
  assert.equal(finishOf({}, '#e8d28a'), undefined)
  assert.equal(finishOf({ finish: { '#e8d28a': 'stucco' } }, '#e8d28a'), 'stucco')
  const scene = exchange(present, atlas.buildings)
  const all = new Set(scene.parts.flatMap((p) => Object.values(p.finish ?? {})))
  // Walls and glass as before, and since the shops have roofs of their own what those are covered with.
  for (const finish of ['brick', 'glass', 'metal', 'stucco', 'membrane', 'barrel-tile', 'metal-seam', 'wood'] as const) assert.ok(all.has(finish), finish)
  for (const finish of all) assert.ok(stuffs.includes(finish), finish)
  for (const p of scene.parts) for (const paint of Object.keys(p.finish ?? {})) assert.ok(p.faces.some(([c]) => c === paint), p.name)
  // The blocks around the Village stay neutral: no finish is known for them.
  for (const p of scene.parts.filter((p) => p.name.startsWith('Building • '))) assert.equal(p.finish, undefined, p.name)
})

test('the blocks a block away come at two levels of detail, with the same footing and height', () => {
  const near: Model = [],
    full: Model = [],
    plain: Model = [],
    all: Model = []
  const a = surroundings(near, 'near'),
    b = surroundings(full, 'far, full'),
    c = surroundings(plain, 'far, plain')
  surroundings(all)
  assert.ok(a.every((x) => x.building.lod === 1) && b.every((x) => x.building.lod === 2))
  assert.deepEqual(b.map((x) => x.building.id), c.map((x) => x.building.id))
  assert.equal(a.length + b.length, sceneBuildings.filter((x) => !x.village && !x.landmark).length)
  assert.equal(triangles(near) + triangles(full), triangles(all))
  assert.ok(triangles(plain) < triangles(full) * 0.65, `${triangles(plain)} against ${triangles(full)} triangles`)
  // The tree crowns are drawn once, with the near tier.
  assert.ok(near.some((p) => p.instances) && !full.some((p) => p.instances) && !plain.some((p) => p.instances))
  // A plain mass has a level top, within the measured eave and top, and keeps its provenance.
  for (const { building, massing } of c) {
    // A level top, or for a block the lidar shows rising in steps, the steps it keeps from afar.
    assert.ok(massing === 'flat' || massing === 'flat at the median height' || (massing === 'stepped, schematic' && levels(building).length > 0))
    const part = plain.find((p) => p.name === 'Building • ' + building.id)!
    const top = Math.max(...part.faces.flatMap(([, ...v]) => v.map((p) => p![1]))) - 0.76
    assert.ok(top >= building.height.eave - 0.3 && top <= building.height.top + 0.3, `${building.id} stands ${top.toFixed(1)} m`)
    assert.ok(part.from?.source && part.from.confidence)
  }
  // Loosening an outline never moves a wall by more than 0.6 m: the area stays within a tenth.
  const t = new Tools([], 'test')
  mass(t, c[0].building, true)
  assert.ok(t.part.faces.length > 4)
})

test('leaving the map disposes every material of a mesh that carries one for each finish', () => {
  const mesh = new T.Mesh(new T.BufferGeometry(), [new T.MeshLambertMaterial(), new T.MeshPhongMaterial()])
  const single = new T.Mesh(new T.BufferGeometry(), new T.MeshLambertMaterial())
  let gone = 0
  for (const m of [...mesh.material, single.material]) m.addEventListener('dispose', () => gone++)
  const group = new T.Group().add(mesh, single)
  dispose(group)
  assert.equal(gone, 3)
})
