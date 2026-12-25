// The shops' street, the airfield, the boat ramp and the seams of the ground as a hand put them right on the photograph
// (src/atlas/mainstreet.ts, data/scene/airfield-2026.json, data/scene/places/ground.json, scripts/scene/mend.py and gaps.py).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as T from 'three'
import { covers, crossingsToday, groundColors, heightAt, heights, low, mainStreet, sides, standsAt, unpaved, type Spot } from '../src/atlas/mainstreet'
import { parkedCars, trailer } from '../src/atlas/parked'
import { trailers as lot } from '../src/atlas/trailers'
import { Sheet } from '../src/atlas/sheet'
import type { Model } from '../src/atlas/street/parts'
import { promenade } from '../src/atlas/street/promenade'
import { world } from '../src/atlas/street/route'
import { Film } from '../src/atlas/wear'
import { laidAs } from '../src/atlas/yards'
import { grounds } from '../src/content/grounds'
import { present } from '../src/content/village'

type XY = [number, number]
type Row = { id?: string; ring?: XY[]; holes?: XY[][]; line?: XY[]; of?: string[]; why?: string; source?: string; date?: string; confidence?: string; color?: string; read?: string; tone?: string; was?: string; use?: string; surface?: string; area?: number; bare?: number }
const file = (name: string) => JSON.parse(readFileSync(`data/scene/${name}.json`, 'utf8'))
const flat = (ring: XY[]) => ring.flatMap(([a, b]) => [(a + 82.458) * 984325.7, (27.922 - b) * 1108181.8])
const holds = (r: number[], x: number, z: number) => {
  let odd = false
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) odd = !odd
  return odd
}
const on = (list: { r: number[]; h?: number[][] }[], x: number, z: number) => list.filter(({ r, h = [] }) => holds(r, x * 10, z * 10) && !h.some((hole) => holds(hole, x * 10, z * 10)))
const lightness = (hex: string) => [1, 3, 5].reduce((n, i, k) => n + parseInt(hex.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0)
/** The triangles that a list of outlines is cut into cover as much as the outline does: it crosses itself nowhere. */
const sound = (ring: XY[]) => {
  const p = ring.map(([x, z]) => new T.Vector2(x, z))
  const cut = T.ShapeUtils.triangulateShape(p, []).reduce((n, [i, j, k]) => n + Math.abs((p[j].x - p[i].x) * (p[k].y - p[i].y) - (p[k].x - p[i].x) * (p[j].y - p[i].y)) / 2, 0)
  return Math.abs(cut - Math.abs(T.ShapeUtils.area(p))) < 0.05
}

test('the ground of the shops’ street lies level and face up between the street and the walk, and no outline of it crosses itself', () => {
  for (const [kind, , ring] of covers) assert.ok(sound(ring), `${kind} at ${ring[0]}`)
  const [sheet, film] = [new Sheet(true), new Film()]
  for (const { lay } of mainStreet((kind, hex) => laidAs(kind, hex))) lay(sheet, film)
  const { position, normal } = sheet.geometry().attributes
  let level = 0
  for (let i = 0; i < position.count; i += 3) {
    assert.ok(normal.getY(i) > -0.02, `face down at ${position.getX(i)}, ${position.getZ(i)}`)
    if (normal.getY(i) > 0.98) level++
    for (const k of [0, 1, 2]) assert.ok(position.getY(i + k) > 0.5 && position.getY(i + k) < 0.95)
  }
  assert.ok(level > 2000 && position.count / 3 < 12000, `${level} level of ${position.count / 3} triangles`)
})

test('the three crossings are brick from curb to curb, and the walk is a hand higher than the street', () => {
  assert.equal(crossingsToday.length, 3)
  // Two blocks of about 150 meters between them.
  const middles = crossingsToday.map((c) => (Math.min(...c.north) + Math.max(...c.south)) / 2)
  assert.ok(middles.every((s, i) => !i || (s - middles[i - 1] > 130 && s - middles[i - 1] < 200)), middles.join())
  assert.equal(heightAt([90, 0]), heights.street)
  assert.equal(heightAt([90, -20]), heights.walk)
  // It rises evenly from the bays, with no curb between them.
  for (const { side, head } of sides) {
    const edge = Math.abs(head[head.length - 1][1])
    const up = [0, 0.5, 1, 2, 3].map((by) => heightAt([(head[head.length - 1][0] + 40), side * (edge + by)] as Spot))
    assert.ok(up.every((y, i) => !i || (y >= up[i - 1] && y - up[i - 1] < 0.08)), up.join())
  }
  // A car stands on that ground, and elsewhere the island's own is asked.
  const [x, , z] = world(90, 0)
  assert.equal(standsAt(x, z), heights.street)
  assert.equal(standsAt(-300, 300), undefined)
})

test('the street model’s own ground, and nothing that stands on it, gives way to what was traced', () => {
  const model: Model = []
  promenade(model, present)
  const known = new Set(groundColors)
  const tops = (faces: Model[number]['faces']) => faces.filter(([c, ...v]) => known.has(c) && Math.max(...v.map((q) => q![1])) <= low).length
  const whole = ['pavement', 'Lane paint', 'Kerb, apron', 'Paving joints', 'Driveways', 'Brick crossing', 'Crossing lines']
  for (const part of model) {
    if (part.instances) continue
    if (whole.some((name) => part.name.includes(name))) assert.equal(tops(part.faces), part.faces.length, `${part.name} would stay under the new ground`)
    else if (/lamps|light|sign|bin|table|bench|Fountain|box|railing/i.test(part.name)) assert.equal(tops(part.faces), 0, `${part.name} would lose a part`)
  }
  // Only a mesh that is shown is touched, and only the triangles of those colors near the ground.
  const paint = [groundColors[0], groundColors[0], '#123456'].map((hex) => new T.Color(hex))
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([0, 3, 0].flatMap((y) => [0, y, 0, 1, y, 0, 0, y, 1]), 3))
  g.setAttribute('color', new T.Float32BufferAttribute(paint.flatMap((c) => [1, 2, 3].flatMap(() => c.toArray())), 3))
  const mesh = new T.Mesh(g)
  mesh.userData.ids = [1]
  const group = new T.Group().add(mesh)
  mesh.visible = false
  unpaved(group)
  const wide = () => [0, 1, 2].map((k) => g.getAttribute('position').getX(k * 3 + 1) - g.getAttribute('position').getX(k * 3))
  assert.deepEqual(wide(), [1, 1, 1])
  mesh.visible = true
  unpaved(group)
  assert.deepEqual(wide(), [0, 1, 1])
})

test('the airfield is paved where the photograph shows its ramp, its taxiways and its runways', () => {
  const field = file('airfield-2026') as { paving: Row[]; paint: { rows: Row[]; source: string; confidence: string } }
  for (const row of field.paving) assert.ok(row.source && row.date && ['measured', 'interpreted', 'estimated'].includes(row.confidence!), row.id)
  const paved = field.paving.reduce((n, row) => n + row.area!, 0)
  assert.ok(paved > 90000 && paved < 260000, `${Math.round(paved)} square meters`)
  // The ramp before the hangars, both runways and a taxiway.
  // It is drawn from the tracing by eye (airport-2026.json), which has to have them too, and nothing of the machine's is drawn under it.
  const traced = (file('airport-2026') as unknown as { paving: { rows: Row[] } }).paving.rows.map((row) => flat(row.ring!))
  // `flat` gives decimeters, as the ground's own file has them.
  for (const [x, z] of [[837, 917], [934, 926], [776, 713], [538, 1044], [987, 705]]) assert.ok(traced.some((ring) => holds(ring, x * 10, z * 10)), `grass on the airfield at ${x}, ${z}`)
  assert.ok(grounds.paving.every((p) => !('y' in p)))
  assert.ok(field.paint.rows.length > 200)
})

test('nothing of the script’s is left inside what a hand traced, and what was traced says why', () => {
  const cuts = (file('places/ground').grounds as { cuts: Row[] }).cuts
  const script = file('grounds-2026') as { paving: Row[] }
  assert.ok(cuts.length > 20)
  for (const cut of cuts) {
    assert.ok(cut.why && cut.of?.length && cut.source && cut.date, cut.id)
    if (!cut.of!.includes('paving')) continue
    const ring = flat(cut.ring!)
    for (const row of script.paving) {
      const r = flat(row.ring!)
      let [x, z] = [0, 0]
      for (let i = 0; i < r.length; i += 2) (x += r[i] / (r.length / 2)), (z += r[i + 1] / (r.length / 2))
      if (holds(ring, x, z) && holds(r, x, z)) assert.ok([[4, 0], [-4, 0], [0, 4], [0, -4]].some(([a, b]) => !holds(ring, x + a, z + b)), `${row.id} lies in ${cut.id}`)
    }
  }
})

test('the ground that no script had read is paved or bare as the photograph shows it, and each patch is named', () => {
  const { paving, worn } = file('grounds-2026') as { paving: Row[]; worn: Row[] }
  const gaps = paving.filter((row) => row.id!.startsWith('gap-'))
  assert.ok(gaps.length > 400 && worn.length > 150, `${gaps.length} and ${worn.length}`)
  for (const row of [...gaps, ...worn]) assert.ok(row.source && row.date && row.confidence && /^#[0-9a-f]{6}$/.test(row.color!) && row.area! > 0.5 && row.area! < 1300, row.id)
  for (const row of worn) assert.ok(row.bare! >= 0.3 && row.bare! <= 1, `${row.id}: ${row.bare}`)
  assert.equal(new Set([...paving, ...worn].map((row) => row.id)).size, paving.length + worn.length)
})

test('a street changes its gray only where the photograph does: what was evened out keeps what was read', () => {
  const rows = (file('streets-2026') as { roads: { rows: Row[] } }).roads.rows
  const changed = rows.filter((row) => row.read)
  assert.ok(changed.length > 300, `${changed.length} pieces`)
  const by = changed.map((row) => lightness(row.color!) - lightness(row.read!))
  // What was read in the sun moves by eleven of 255 at most, and a long street by three: two that were laid at different times do differ. Only a slab read in the shade of oaks grows much paler.
  for (const [i, row] of changed.entries()) if (Math.abs(by[i]) > 12) assert.ok(by[i] > 0 && (row.was !== 'sunlit' || row.tone === 'beside'), `${row.id}: ${by[i].toFixed(0)}, read as ${row.was}`)
  assert.ok([...by].map(Math.abs).sort((a, b) => a - b)[by.length >> 1] < 8)
})

test('at the boat ramp the pickups stand before their empty trailers', () => {
  const [far, near] = [false, true].map(trailer)
  assert.ok(far.getAttribute('position').count / 3 < 40 && near.getAttribute('position').count / 3 < 160)
  for (const g of [far, near]) {
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    assert.ok(max.x - min.x > 5.5 && max.x - min.x < 7 && max.z - min.z > 1.8 && max.z - min.z < 2.6 && min.y >= 0 && max.y < 1.3, `${JSON.stringify(g.boundingBox)}`)
  }
  const cars = Array.from({ length: grounds.cars!.length / 5 }, (_, i) => grounds.cars!.slice(i * 5, i * 5 + 5)).filter(([x, z]) => x > 10500 && x < 11750 && z > 11900 && z < 13250)
  const kinds = [0, 1, 2, 3].map((k) => cars.filter((c) => c[3] === k).length)
  // The trailers in the lot have a record of their own (trailers-2026.json) and are no longer among its cars, where each stood a second time.
  assert.ok(kinds[2] >= 18 && kinds[3] === 0, kinds.join())
  assert.ok(lot.filter((t) => t.behind).length >= 18, `${lot.length} trailers`)
  const drawn = parkedCars([{ x: 0, z: 0, floor: 0.5, bearing: 240, body: 3, paint: 33 }])
  drawn.detail(20, undefined, undefined)
  assert.equal(drawn.group.children.filter((m) => m.visible).length, 1)
  drawn.dispose()
})
