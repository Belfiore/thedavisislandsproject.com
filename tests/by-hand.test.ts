// Places finished by hand each have a file of their own (data/scene/places/), read as one with the first three.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
// @ts-expect-error: a plain ES module without types
import { byHand } from '../scripts/by-hand.mjs'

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
