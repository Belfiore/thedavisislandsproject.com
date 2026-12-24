// Phase 7: the south end, the airport and the busier life of today's island.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { hangars } from '../src/content/landmarks'
import { beach, harbour, trailerPark } from '../src/atlas/marina'
import { local, type AtlasData } from '../src/atlas/geo'
import { shoreField } from '../src/atlas/water'
import { rates } from '../src/atlas/life/traffic'
import { room } from '../src/atlas/life'
import { southEnd } from '../src/atlas/south'
import { airportGround } from '../src/atlas/airport-ground'
import { drawTerminal, terminalId } from '../src/atlas/street/terminal'
import type { Model } from '../src/atlas/street/parts'
import { fills } from '../src/atlas/geometry'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const land = atlas.land.map((ring) => ring.map((p) => local(p) as [number, number]))
const shore = shoreField(land)
const piers = [
  ...atlas.areas.filter((a) => a.kind === 'pier').map((a) => ({ id: a.id, ring: a.p.map(local) as [number, number][] })),
  ...atlas.lines.filter((l) => l.kind === 'pier').map((l) => ({ id: l.id, line: l.p.map(local) as [number, number][] })),
]
const homes = atlas.buildings.map((b) => {
  const ring = b.p.map(local)
  return [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length] as [number, number]
})

test('the terminal is not dressed as a hangar', () => {
  assert.equal(terminalId, 'city-318208')
  assert.ok(!hangars.has('city-318208'))
  assert.equal(hangars.size, 10)
})

test('the terminal and its wing show the Street View colours of December 2026', () => {
  const model: Model = []
  drawTerminal(model, 0, { wall: '#fff', trim: '#fff', tile: '#fff', deck: '#fff' })
  const colors = new Set(model.flatMap((p) => p.faces.map((f) => f[0])))
  for (const hex of ['#e9eae6', '#9eaab3', '#35332e', '#1c2a30', '#cfc9ba', '#e5e4dc', '#982429', '#4a6560'])
    assert.ok(colors.has(hex), `missing ${hex}`)
  assert.match(model[0]?.from?.source ?? '', /Google Street View, December 2026/)
})

test('trailers in the ramp lot stand in the paved stalls, not on the grass', () => {
  const plan = harbour(land, shore, piers, homes)
  const rigs = plan.boats.filter((b) => b.ashore === 'trailer' && b.x > trailerPark.west && b.x < trailerPark.east && b.z > trailerPark.north && b.z < trailerPark.south)
  assert.ok(rigs.length >= 4, `${rigs.length} rigs in the lot`)
  for (const b of rigs) {
    assert.ok(b.x >= 1130 && b.x <= 1160, `a trailer at x ${b.x.toFixed(1)} is off the stall rows`)
    assert.ok(b.z >= 1234 && b.z <= 1314, `a trailer at z ${b.z.toFixed(1)} is off the stall rows`)
  }
})

test('the dog beach sand follows the real waterline', () => {
  assert.ok(beach.west >= 1036 && beach.east <= 1088)
  assert.ok(beach.north <= 1310 && beach.south >= 1535)
})

test('the south end and the airport ground each draw as one group', () => {
  const south = southEnd()
  const field = airportGround()
  assert.equal(south.group.name, 'South end')
  assert.ok(south.stalls.length >= 16)
  assert.equal(field.group.name, 'Airport ground')
  assert.ok(field.planes >= 8)
  south.group.traverse((o) => {
    if ('geometry' in o) (o as { geometry: { dispose: () => void } }).geometry.dispose()
  })
  field.group.traverse((o) => {
    if ('geometry' in o) (o as { geometry: { dispose: () => void } }).geometry.dispose()
  })
})

test('busy hours hold twice the walkers and three times the cyclists, with room to draw them', () => {
  assert.ok(rates.foot.every <= 1300)
  assert.ok(rates.cycle.every <= 2400)
  assert.ok(room.person >= 260)
  assert.ok(room.cyclist >= 90)
  assert.ok(room.child >= 24)
  assert.ok(room.trailer >= 8)
})

test('runways are the pale grey the aerial shows', () => {
  assert.equal(fills.runway, '#c4bba8')
})
