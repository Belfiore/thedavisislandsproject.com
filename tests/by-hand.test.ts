// Places finished by hand each have a file of their own (data/scene/places/), read as one with the first three.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
// @ts-expect-error: a plain ES module without types
import { byHand, surveyed } from '../scripts/by-hand.mjs'
import { local } from '../src/atlas/geo'
import { cornersOf, square } from '../src/atlas/street/mesh'
import { drawn } from '../src/atlas/street/models'
import type { Model } from '../src/atlas/street/parts'
import { island } from '../src/atlas/street/surround'
import { islandBuildings } from '../src/content/island'
import { present } from '../src/content/village'
import { survey } from '../src/content/streetscape'

const folder = (files: Record<string, unknown>) => {
  const at = mkdtempSync(join(tmpdir(), 'by-hand-')) + '/'
  mkdirSync(at + 'places')
  for (const [name, value] of Object.entries(files)) writeFileSync(at + name, JSON.stringify(value))
  return at
}
const place = (more: object) => ({ period: 'present', name: 'A place', note: 'Traced for a test.', sources: { seen: {} }, ...more })

test('the lists of every place follow those of the first file, and its sources come along', () => {
  const at = folder({
    'grounds-by-hand-2026.json': { period: 'present', sources: { first: {} }, pools: [{ id: 'a' }] },
    'places/one.json': place({ grounds: { pools: [{ id: 'b' }], beds: [{ id: 'c' }] } }),
    'places/two.json': place({ looks: { buildings: { x: { wall: 1 } } } }),
  })
  const all = byHand('grounds', at) as { pools: unknown[]; beds: unknown[]; sources: object }
  assert.deepEqual(all.pools, [{ id: 'a' }, { id: 'b' }])
  assert.deepEqual(all.beds, [{ id: 'c' }])
  assert.deepEqual(Object.keys(all.sources).sort(), ['first', 'seen'])
  assert.deepEqual((byHand('looks', at) as { buildings: object }).buildings, { x: { wall: 1 } })
  assert.equal(byHand('roofs', at), undefined)
})
test('one building is drawn by one hand', () => {
  const at = folder({ 'roofs-by-hand-2026.json': { sources: {}, buildings: { x: {} } }, 'places/one.json': place({ roofs: { buildings: { x: {} } } }) })
  assert.throws(() => byHand('roofs', at), /already has roofs drawn by hand/)
})
test('a place says what it is and how it was made, and holds nothing unknown', () => {
  assert.throws(() => byHand('grounds', folder({ 'places/one.json': { period: 'present', name: 'x', sources: {} } })), /how it was made/)
  assert.throws(() => byHand('grounds', folder({ 'places/one.json': place({ pools: [] }) })), /unknown part pools/)
})
test('the files of the places that are there are in order', () => {
  for (const part of ['grounds', 'roofs', 'looks']) assert.ok(byHand(part))
})
test('a square of the island is in view as long as anything drawn by hand on it is', () => {
  const key = (b: (typeof islandBuildings)[number]) => local(b.ring[0]).map((v) => Math.floor(v / square)).join()
  const squares = Map.groupBy(islandBuildings, key)
  const off: string[] = []
  let models = 0
  for (const list of squares.values()) {
    const spots = cornersOf(list)
    for (const b of list) {
      if (!drawn[b.id]) continue
      const model: Model = []
      island(model, [b], present, false, true)
      const corners = model.flatMap((part) => part.faces.flatMap(([, ...c]) => c.filter((p) => p !== undefined)))
      if (corners.length) models++
      const over = corners.reduce((n, [x, , z]) => Math.max(n, Math.min(...spots.map(([u, v, spare]) => Math.max(Math.abs(x - u), Math.abs(z - v)) - spare))), -Infinity)
      if (over > 0) off.push(`${b.id} reaches ${over.toFixed(0)} m past where its square is let go`)
    }
  }
  assert.ok(models > 40, `${models} drawn by hand`)
  assert.deepEqual(off, [])
})
test('a row names only sources that its file describes', () => {
  const row = { id: 'pav-1', source: 'default', confidence: 'estimated' }
  assert.throws(() => byHand('grounds', folder({ 'places/one.json': place({ grounds: { paving: [row] } }) })), /one\.json: pav-1 names the source default/)
  assert.throws(() => byHand('grounds', folder({ 'grounds-by-hand-2026.json': { sources: {}, paving: [row] } })), /pav-1 names the source default/)
  // One value of a look too, and each of two sources.
  assert.throws(() => byHand('looks', folder({ 'places/one.json': place({ looks: { buildings: { x: { wall: { value: 'brick', source: ['seen', 'heard'] } } } } }) })), /wall names the source heard/)
  assert.ok(byHand('grounds', folder({ 'places/one.json': place({ sources: { default: {} }, grounds: { paving: [row] } }) })))
})
test('what any place puts right about a tree of the street survey is on the street, with the picture that shows it', () => {
  const rows = surveyed() as { id: string; kind: string; species: string; source: string; research: string }[]
  assert.ok(rows.length > 0)
  for (const row of rows) {
    const tree = survey.trees.find((t) => t.id === row.id)
    assert.deepEqual([tree?.kind, tree?.species, tree?.seen?.source], [row.kind, row.species, row.source], row.id)
    assert.ok(tree!.sources.includes(row.research) && survey.sources.some((s) => s.id === row.research), `${row.id} does not cite ${row.source}`)
  }
  // Every file is read, not only that of the Village, and a row says all of it.
  const row = { id: 'tre-1', kind: 'palm', why: 'seen', source: 'air', date: '2023-01', confidence: 'interpreted' }
  const sources = { air: { research: 'src-1' } }
  assert.deepEqual((surveyed(folder({ 'places/two.json': place({ sources, surveyed: [row] }) })) as object[]), [{ ...row, research: 'src-1' }])
  assert.throws(() => surveyed(folder({ 'places/two.json': place({ sources, surveyed: [{ ...row, why: '' }] }) })), /tre-1 says from what/)
})
