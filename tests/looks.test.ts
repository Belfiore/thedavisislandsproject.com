// What a building looks like today, and the trees round it: the readings in data/scene behind the
// roofs, the colours and the crowns. A detail counts as real only where it says where it was read
// and how sure that is; the rest is a default and has to say so.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { local, type Point } from '../src/atlas/geo'
import type { RoofShape } from '../src/content/scene'
import { sceneBuildings } from '../src/content/scene'
import { islandBuildings } from '../src/content/island'
import { islandTrees } from '../src/content/trees'
import { above, eaveDepth, edges, heightAt, planes, profile, raise } from '../src/atlas/street/roof'
import { Tools, type Face, type Model } from '../src/atlas/street/parts'
import { street, world } from '../src/atlas/street/route'

type Field = { value: unknown; source: string; date?: string | null; confidence: string; note?: string }
type File = { sources: Record<string, { title: string; rights: string }>; buildings: Record<string, Record<string, Field | null>> }
const read = <T>(name: string): T | null => (existsSync(`data/scene/${name}`) ? (JSON.parse(readFileSync(`data/scene/${name}`, 'utf8')) as T) : null)
const looks = read<File>('looks-2026.json')!
const byHand = read<File>('looks-by-hand-2026.json')!
const levels = ['measured', 'interpreted', 'estimated']
const all = [...sceneBuildings, ...islandBuildings]

/** A gabled box ten metres by eight, its ridge along the long side: walls at 3 m, ridge at 5 m. */
const corner: Point = [-82.4605, 27.9195]
const gable: RoofShape = {
  f: [
    [[0, 0, 300, 1000, 0, 300, 1000, 400, 500, 0, 400, 500]],
    [[0, 400, 500, 1000, 400, 500, 1000, 800, 300, 0, 800, 300]],
  ],
}
const [x0, z0] = local(corner)
const at = (x: number, z: number) => street(x0 + x, z0 + z) as [number, number]
const ground = [at(0, 0), at(10, 0), at(10, 8), at(0, 8)]
const near = (a: number, b: number, off = 0.03) => assert.ok(Math.abs(a - b) <= off, `${a} is not ${b}`)

test('a measured roof is read back as the planes it was measured as', () => {
  const { faces, units } = planes(gable, corner)
  assert.equal(faces.length, 2)
  assert.equal(units.length, 0)
  for (const f of faces) near(f.pitch, 0.5, 0.01)
  near(heightAt(above(faces, ...at(5, 1))!, ...at(5, 1)), 3.5)
  near(heightAt(above(faces, ...at(5, 7))!, ...at(5, 7)), 3.5)
  assert.equal(above(faces, ...at(5, 12)), undefined, 'nothing stands over the garden')
})

test('the walls rise to the plane over them, and the gable follows its slope', () => {
  const { faces } = planes(gable, corner)
  const side = profile(faces, at(0, 0.02), at(10, 0.02), 3)
  assert.equal(side.length, 1, 'one plane over the wall is one piece of wall')
  near(side[0].za, 3, 0.05)
  const end = profile(faces, at(0.02, 0), at(0.02, 8), 3)
  assert.equal(end.length, 2, 'the end wall is cut under the ridge')
  near(end[0].zb, 5)
  near(end[1].za, 5)
  near(end[0].za, 3)
  // A wall no plane reaches keeps the height it was given.
  assert.deepEqual(profile(faces, at(20, 0), at(24, 0), 2.7).map((r) => r.za), [2.7])
})

test('planes that meet leave no wall between them, and an open edge is an eave', () => {
  const { faces } = planes(gable, corner)
  const found = edges(faces)
  assert.equal(found.filter((e) => e.low).length, 0, 'the ridge is no step')
  assert.equal(found.length, 6, 'two eaves and four verges')
  // A higher block beside a lower one has a wall down to it.
  const step = planes({ f: [[[0, 0, 600, 500, 0, 600, 500, 500, 600, 0, 500, 600]], [[500, 0, 300, 1000, 0, 300, 1000, 500, 300, 500, 500, 300]]] }, corner)
  const walls = edges(step.faces).filter((e) => e.low)
  assert.equal(walls.length, 1)
  near(walls[0].low![0], 3)
  near(walls[0].a[2], 6)
})

test('a raised roof stands on its own walls and never above what was measured', () => {
  const model: Model = []
  raise(new Tools(model, 'test'), planes(gable, corner), [ground], { wall: '#ffffff', slope: '#884433', deck: '#cccccc', trim: '#eeeeee' }, 0, 0.5, 3)
  const faces = model.flatMap((p) => p.faces) as Face[]
  const heights = faces.flatMap(([, ...c]) => (c as unknown as number[][]).map((p) => p[1]))
  const top = world(...at(5, 4), 0.5 + 5)[1]
  near(Math.max(...heights), top, 0.03)
  const colors = new Set(faces.map((f) => f[0]))
  assert.ok(colors.has('#884433') && !colors.has('#cccccc'), 'a slope is laid in the covering of the slopes')
  assert.ok(eaveDepth > 0 && eaveDepth < 0.4)
})

test('every reading of a building has a source, a level and a value of its kind', () => {
  const known = new Set(all.map((b) => b.id))
  for (const [name, file] of [['looks', looks], ['by hand', byHand]] as const) {
    for (const [id, look] of Object.entries(file.buildings)) {
      assert.ok(known.has(id), `${name}: ${id} is no building on the map`)
      for (const [field, f] of Object.entries(look)) {
        if (!f || typeof f !== 'object' || !('value' in f) || f.value == null) continue
        assert.ok(file.sources[f.source], `${name} ${id}: ${field} names no known source (${f.source})`)
        assert.ok(levels.includes(f.confidence), `${name} ${id}: ${field} has no level`)
        if (/^(wall|trim|roof|roof2)$/.test(field)) assert.match(String(f.value), /^#[0-9a-f]{6}$/, `${name} ${id}: ${field}`)
      }
    }
    for (const [id, s] of Object.entries(file.sources)) assert.ok(s.title && s.rights, `${name}: source ${id} states no title or rights`)
  }
})

test('a default is marked as one, all the way to the map', () => {
  for (const b of all) {
    const read = { ...looks.buildings[b.id], ...byHand.buildings[b.id] }
    for (const field of ['wall', 'trim'] as const) {
      const f = read[field]
      if (!f || f.value == null) continue
      assert.equal(b.look?.[field], f.value, `${b.id}: ${field} reached the map changed`)
      assert.equal(b.look?.guess?.includes(field) ?? false, f.confidence === 'estimated', `${b.id}: ${field} does not say whether it is a guess`)
    }
    // The data names the larger part of a roof first, the map its pitched part: the same colours either way round.
    for (const field of ['roof', 'roof2'] as const) {
      const f = read[field]
      if (!f || f.value == null) continue
      const as = (['roof', 'roof2'] as const).filter((k) => b.look?.[k] === f.value)
      assert.ok(as.length, `${b.id}: ${field} did not reach the map`)
      assert.ok(as.some((k) => (b.look?.guess?.includes(k) ?? false) === (f.confidence === 'estimated')), `${b.id}: ${field} does not say whether it is a guess`)
    }
  }
})

test('the pitched part of a roof is laid in a covering for slopes, and the flat part in one for flats', () => {
  const pitched = ['barrel-tile', 'flat-tile', 'shingle', 'metal-seam', 'slate'],
    flat = ['membrane', 'gravel', 'concrete']
  for (const b of all) {
    if (b.look?.cover) assert.ok(pitched.includes(b.look.cover), `${b.id}: a slope laid in ${b.look.cover}`)
    if (b.look?.cover2) assert.ok(flat.includes(b.look.cover2), `${b.id}: a flat roof laid in ${b.look.cover2}`)
  }
  // The Palace of Florence: white flats with orange tile on the arcade, not the other way about.
  const palace = all.find((b) => b.id === 'city-772075')!.look!
  assert.equal(palace.cover, 'barrel-tile')
  assert.equal(palace.cover2, 'membrane')
})

test('no roof is darker than any roof can be: a shadow is not a colour', () => {
  const lit = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const dark = all.flatMap((b) => [b.look?.roof, b.look?.roof2].filter((c) => c && lit(c) < 0.025).map((c) => `${b.id} ${c}`))
  assert.deepEqual(dark, [])
})

test('the trees stand on the island as the lidar found them, each of a known kind', () => {
  const trees = read<{ sources: object; trees: { id: string; height: number; radius: number; base: number; kind: string; source: string; confidence: string }[] }>('trees-2026.json')!
  assert.equal(new Set(trees.trees.map((t) => t.id)).size, trees.trees.length, 'tree ids repeat')
  for (const t of trees.trees) {
    assert.ok(t.height > 0.5 && t.height < 45, `${t.id}: ${t.height} m tall`)
    assert.ok(t.radius > 0.2 && t.radius < 20 && t.base >= 0 && t.base < t.height, `${t.id}: not a tree`)
    assert.ok(t.source in trees.sources && levels.includes(t.confidence), `${t.id}: no provenance`)
  }
  assert.ok(islandTrees.trees.length > 10000)
})

test('nothing private is published with the readings', () => {
  for (const name of ['looks-2026.json', 'looks-by-hand-2026.json', 'trees-2026.json', 'features-2026.json', 'roofs-2026.json', 'grounds-2026.json', 'barriers-2026.json']) {
    if (!existsSync(`data/scene/${name}`)) continue
    const text = readFileSync(`data/scene/${name}`, 'utf8')
    assert.doesNotMatch(text, /"(owner|folio|address|addr|phone|email)"\s*:/i, `${name} holds a private field`)
    assert.doesNotMatch(text, /\b1978\d{4,}\b.*folio|folio\W+\d{6}/i, `${name} holds a folio`)
  }
})
