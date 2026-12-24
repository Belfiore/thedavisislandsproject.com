// Sports grounds: tennis clay, diamonds, furniture, and the fields drawn today only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fields } from '../src/content/fields'
import { sports } from '../src/atlas/fields'
import { grounds } from '../src/content/grounds'
import { seen } from '../src/atlas/water'

const raw = JSON.parse(readFileSync('data/scene/fields-2026.json', 'utf8'))
const levels = new Set(['measured', 'estimated', 'interpreted'])

test('every sports record says where it was read, when and how surely', () => {
  for (const row of [...raw.courts, ...raw.diamonds, ...raw.basketball, ...raw.playgrounds, ...raw.furniture]) {
    assert.ok(row.source && levels.has(row.confidence), `${row.id}: no source or confidence`)
    if (row.source === 'default') assert.equal(row.confidence, 'estimated')
    else assert.ok(row.date, `${row.id}: no date`)
  }
  for (const word of ['"folio', '"owner', '"address']) assert.ok(!JSON.stringify(raw).toLowerCase().includes(word), word)
})

test('the tennis complex has eight clay courts, nets, lights and a practice wall', () => {
  assert.equal(fields.courts.length, 8)
  assert.equal(fields.furniture.filter((f) => f.kind === 'light' && f.id.startsWith('light-tennis')).length, 24)
  assert.ok(fields.furniture.some((f) => f.kind === 'practice-wall'))
  assert.ok(fields.furniture.filter((f) => f.kind === 'bench').length >= 16)
  const clay = grounds.paving.filter((p) => p.u === 'court' && p.s === 'clay')
  assert.equal(clay.length, 8)
  for (const pad of clay) assert.ok(pad.c === '#8f9480', pad.c)
})

test('each ball field has a clean clay diamond, bases and a mound', () => {
  assert.equal(fields.diamonds.length, 4)
  const homes = fields.diamonds.map((d) => d.home.join())
  assert.equal(new Set(homes).size, 4, 'two fields share a home plate')
  for (const field of fields.diamonds) {
    assert.ok(field.clay.length >= 20, field.id)
    assert.ok(field.home && field.first && field.second && field.third && field.mound)
  }
  assert.ok(fields.diamonds.some((d) => d.kind === 'baseball'))
})

test('the basketball court and the playground are drawn, and the grounds mesh is not empty', () => {
  assert.equal(fields.basketball.length, 1)
  assert.equal(fields.playgrounds.length, 1)
  const drawn = sports(fields)
  assert.ok(drawn.group.children.length >= 1)
  assert.equal(drawn.detail(true), true)
  drawn.dispose()
})

test('today the bay is darker and less blue than the old turquoise', () => {
  const light = (hex: string) => [1, 3, 5].reduce((n, i, k) => n + parseInt(hex.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0)
  assert.ok(light(seen.deep) < 70, seen.deep)
  assert.ok(light(seen.shallow) < light('#456b62'))
  assert.ok(parseInt(seen.deep.slice(5, 7), 16) - parseInt(seen.deep.slice(1, 3), 16) < 50)
})
