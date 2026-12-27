// Phase 7: the south end, the airport and the busier life of today's island.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { hangars } from '../src/content/landmarks'
import { beach, harbour, trailerPark } from '../src/atlas/marina'
import { local, type AtlasData } from '../src/atlas/geo'
import { shoreField } from '../src/atlas/water'
import { rates } from '../src/atlas/life/traffic'
import { party, riders } from '../src/atlas/life/afoot'
import { replaced, waiting } from '../src/atlas/life/rigs'
import { room } from '../src/atlas/life'
import { trailers, trailerLot } from '../src/atlas/trailers'
import { grounds } from '../src/content/grounds'
import { airport, type Airport } from '../src/atlas/airport-ground'
import { Sheet } from '../src/atlas/sheet'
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

test('the terminal and its wing wear the colors on record, and their shape names the lidar and the aerial it was measured on', () => {
  const model: Model = []
  drawTerminal(model, 0, { wall: '#fff', trim: '#fff', tile: '#fff', deck: '#fff' })
  const colors = new Set(model.flatMap((p) => p.faces.map((f) => f[0])))
  for (const hex of ['#e9eae6', '#9eaab3', '#35332e', '#1c2a30', '#cfc9ba', '#e5e4dc', '#982429', '#4a6560'])
    assert.ok(colors.has(hex), `missing ${hex}`)
  // What it stands on is measured: the colors come from the record, the shape does not.
  assert.match(model[0]?.from?.source ?? '', /USGS lidar 2025, County aerial 2022/)
})

test('every trailer at the boat ramp stands where the aerial has it, and those that were hitched stand behind their car', () => {
  // The photograph has 31. Five of them are drawn with what moves (life/rigs.ts), one that backs down the ramp and four that stand where they
  // stood behind their trucks, and so are not drawn here as well: none twice, and none left out.
  const elsewhere = [...replaced, ...waiting.map((one) => one.id)]
  assert.equal(new Set(elsewhere).size, elsewhere.length)
  const record = JSON.parse(readFileSync('data/scene/trailers-2026.json', 'utf8')).trailers as { id: string; moves?: boolean }[]
  assert.equal(record.length, 31)
  assert.deepEqual(record.filter((t) => t.moves).map((t) => t.id).sort(), [...elsewhere].sort())
  assert.equal(trailers.length, record.length - elsewhere.length)
  const cars = grounds.cars!
  for (const { id, hitch, end, long, behind, carries } of trailers) {
    assert.ok(hitch[0] > trailerPark.west && hitch[0] < trailerPark.east && hitch[1] > trailerPark.north && hitch[1] < trailerPark.south, id)
    assert.ok(long > 1.6 && long < 14, `${id} is ${long.toFixed(1)} m long`)
    // No trailer is drawn a second time as one of the cars of the lot.
    for (let i = 0; i < cars.length; i += 5) assert.ok(cars[i + 3] !== 3 || Math.hypot(cars[i] / 10 - (hitch[0] + end[0]) / 2, cars[i + 1] / 10 - (hitch[1] + end[1]) / 2) > 3, `${id} stands there twice`)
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
  // All of them drawn on one sheet: some three hundred triangles each, on the ground and no higher than what they carry.
  const sheet = new Sheet()
  trailerLot(sheet)
  const lot = sheet.geometry()
  lot.computeBoundingBox()
  assert.ok(lot.boundingBox!.min.y > 0.4 && lot.boundingBox!.max.y < 3.6, JSON.stringify(lot.boundingBox))
  const each = lot.getAttribute('position').count / 3 / (trailers.length - loaded.length)
  assert.ok(each > 150 && each < 420, `${each} triangles a trailer`)
  lot.dispose()
})

test('the dog beach sand follows the real waterline', () => {
  assert.ok(beach.west >= 1036 && beach.east <= 1088)
  assert.ok(beach.north <= 1310 && beach.south >= 1535)
})

test('the airport draws as one group, whole from afar and in patches close to, and gives everything back', () => {
  const given = JSON.parse(readFileSync('data/scene/airport-2026.json', 'utf8')) as Airport
  assert.ok(given.planes.rows.length >= 8, `${given.planes.rows.length} aircraft`)
  const field = airport(() => {}, given)
  assert.equal(field.group.name, 'Airport')
  const shown = () => {
    const seen: string[] = []
    for (const o of field.group.children) if (o.visible) seen.push(o.name)
    return seen
  }
  const meshes: T.Mesh[] = []
  field.group.traverse((o) => void (o instanceof T.Mesh && meshes.push(o)))
  for (const name of ['Airfield', 'On the airfield', 'Aircraft']) assert.ok(meshes.some((m) => m.name === name), name)
  // From afar one thing to draw for each of the three and one for all the mown grass, and no shadows; close to the patches of the same.
  field.detail(0.6, false)
  const far = field.group.children.filter((o) => o.visible)
  assert.deepEqual(far.filter((o) => o instanceof T.Mesh).map((o) => o.name).sort(), ['Aircraft', 'Airfield', 'Grass of the airfield', 'On the airfield'], shown().join())
  assert.ok(far.every((o) => !(o instanceof T.Mesh) || !o.castShadow))
  assert.ok(field.detail(4, true))
  assert.ok(field.group.children.filter((o) => o.visible && !(o instanceof T.Mesh)).length >= 3)
  assert.ok(!field.detail(4, true), 'the same view again changes nothing')
  assert.ok(field.casting.length >= 2)
  let gone = 0
  for (const g of new Set(meshes.map((m) => m.geometry))) g.addEventListener('dispose', () => gone++)
  const all = new Set(meshes.map((m) => m.geometry)).size
  field.dispose()
  assert.equal(gone, all)
})

test('busy hours hold twice the walkers and three times the cyclists, with room to draw them', () => {
  // Until phase 7 one walker set out every 2.5 seconds at the fullest hour, six in ten of them, and one cyclist every 7, three in four.
  // Now they go in parties, so that what is held is how many people that makes and not how many trips.
  const mean = (heads: (n: number) => number) => Array.from({ length: 600 }, (_, n) => heads(n)).reduce((a, b) => a + b, 0) / 600
  const trips = (kind: { every: number; full: number }) => (1000 / kind.every) * kind.full
  const walkers = trips(rates.foot) * mean((n) => party(n, 'walker').members.length),
    cyclists = trips(rates.cycle) * mean((n) => riders(n).riders.length)
  assert.ok(walkers >= 2 * (0.6 / 2.5), `${walkers.toFixed(2)} walkers a second`)
  assert.ok(cyclists >= 3 * (0.75 / 7), `${cyclists.toFixed(2)} cyclists a second`)
  assert.ok(room.person >= 260)
  assert.ok(room.cyclist >= 90)
  assert.ok(room.child >= 24)
  assert.ok(room.trailer >= 8)
})

test('runways are the pale grey the aerial shows', () => {
  assert.equal(fills.runway, '#c4bba8')
})
