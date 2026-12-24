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
import { trailers, trailerLot } from '../src/atlas/trailers'
import { grounds } from '../src/content/grounds'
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

test('every trailer at the boat ramp stands where the aerial has it, and those that were hitched stand behind their car', () => {
  assert.ok(trailers.length >= 28, `${trailers.length} trailers`)
  const cars = grounds.cars!
  for (const { id, hitch, end, long, behind, carries } of trailers) {
    assert.ok(hitch[0] > trailerPark.west && hitch[0] < trailerPark.east && hitch[1] > trailerPark.north && hitch[1] < trailerPark.south, id)
    assert.ok(long > 1.6 && long < 14, `${id} is ${long.toFixed(1)} m long`)
    if (!behind) continue
    // The middle of a car is some three meters before the hitch at its back.
    const ahead = [hitch[0] + ((hitch[0] - end[0]) / long) * 2.9, hitch[1] + ((hitch[1] - end[1]) / long) * 2.9]
    let near = Infinity
    for (let i = 0; i < cars.length; i += 5) near = Math.min(near, Math.hypot(cars[i] / 10 - ahead[0], cars[i + 1] / 10 - ahead[1]))
    assert.ok(near < 2.6, `${id}, ${carries ?? 'empty'}: no car before it, the nearest at ${near.toFixed(1)} m`)
  }
  const plan = harbour(land, shore, piers, homes)
  const loaded = plan.boats.filter((b) => b.ashore === 'trailer' && b.x > trailerPark.west && b.x < trailerPark.east && b.z > trailerPark.north && b.z < trailerPark.south)
  assert.equal(loaded.length, trailers.filter((t) => t.carries === 'boat').length)
  trailerLot().geometry.dispose()
})

test('the dog beach sand follows the real waterline', () => {
  assert.ok(beach.west >= 1036 && beach.east <= 1088)
  assert.ok(beach.north <= 1310 && beach.south >= 1535)
})

test('the airport ground draws as one group', () => {
  const field = airportGround()
  assert.equal(field.group.name, 'Airport ground')
  assert.ok(field.planes >= 8)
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
