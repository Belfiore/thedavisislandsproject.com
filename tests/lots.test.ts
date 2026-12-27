// The paving, the parking lots and the cars as they are today: tones from what lay in the sun, alleys, bays with what stands
// in them, and the marks of wear (scripts/scene/shade.py, lanes.py and lots.py; src/atlas/parked.ts, bays.ts and wear.ts).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as T from 'three'
import { baysIn, furnish } from '../src/atlas/bays'
import { carShapes, modeled, parkedCars } from '../src/atlas/parked'
import { Sheet } from '../src/atlas/sheet'
import { Film, marks } from '../src/atlas/wear'
import { jointTone, laidAs } from '../src/atlas/yards'
import { grounds } from '../src/content/grounds'

type XY = [number, number]
type Row = { id: string; use: string; surface: string; color: string; tone?: string; ref?: string; ring: XY[]; holes?: XY[][]; source?: string; date?: string; confidence?: string; instead?: string[] }
const file = (name: string) => JSON.parse(readFileSync(`data/scene/${name}.json`, 'utf8'))
const lightness = (hex: string) => [1, 3, 5].reduce((n, i, k) => n + parseInt(hex.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0)
/** Whether a ring of alternating x and z holds a place, all in decimeters. */
const holds = (r: number[], x: number, z: number) => {
  let odd = false
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) odd = !odd
  return odd
}
const [lon, lat] = [111320 * Math.cos((27.922 * Math.PI) / 180), 110800]
const flat = (ring: XY[]) => ring.flatMap(([a, b]) => [(a + 82.458) * lon * 10, (27.922 - b) * lat * 10])
const under = (x: number, z: number) => grounds.roads.find((r) => holds(r.r, x * 10, z * 10) && !(r.h ?? []).some((h) => holds(h, x * 10, z * 10)))
const paved = (x: number, z: number) => grounds.paving.filter((r) => holds(r.r, x * 10, z * 10) && !(r.h ?? []).some((h) => holds(h, x * 10, z * 10)))

test('every tone of paving says whether it was seen in the sun, and most were', () => {
  const { paving, lawns, cover } = file('grounds-2026') as { paving: Row[]; lawns: Row[]; cover: { rows: string[]; source: string; confidence: string } }
  const read = paving.filter((r) => !r.id.startsWith('lan-'))
  for (const r of read) assert.ok(['sunlit', 'beside', 'usual'].includes(r.tone!), `${r.id}: ${r.tone}`)
  assert.ok(read.filter((r) => r.tone === 'sunlit').length > read.length * 0.6)
  assert.ok(lawns.filter((r) => r.tone === 'sunlit').length > 1200)
  assert.ok(cover.source && cover.confidence === 'measured' && cover.rows.length > 100)
  const { roads } = file('streets-2026') as { roads: { rows: Row[] } }
  assert.ok(roads.rows.filter((r) => r.tone === 'sunlit').length > roads.rows.length * 0.75)
})

test('new asphalt is darker than the old streets beside it, and no street was left the gray of the shade on it', () => {
  // The boulevard was laid again: by the photograph it is some twenty steps darker than the side streets that meet it.
  const [boulevard, side] = [[863, 252], [790, -20]].map(([x, z]) => under(x, z))
  assert.ok(boulevard && side && lightness(boulevard.c) < lightness(side.c) - 15, `${boulevard?.c} beside ${side?.c}`)
  const tones = grounds.roads.filter((r) => r.s === 'asphalt').map((r) => lightness(laidAs('asphalt', r.c))).sort((a, b) => a - b)
  const at = (k: number) => tones[Math.floor((tones.length - 1) * k)]
  assert.ok(at(0.9) - at(0.1) > 25, `the streets run from ${at(0.1).toFixed()} to ${at(0.9).toFixed()}`)
  assert.ok(at(0.02) > 100, `the darkest streets are ${at(0.02).toFixed()}`)
  // The Village street is blacktop with painted bays, whatever the shared map calls it.
  assert.ok(grounds.roads.every((r) => r.s !== 'paver'))
})

test('black tar stays black, and a dark strip dark beside it', () => {
  assert.ok(lightness(laidAs('asphalt', '#6e6d69')) < 125 && lightness(laidAs('asphalt', '#b4ab98')) > 170)
  assert.ok(lightness(jointTone('concrete', '#cbc4b2', '#7a766c')) < lightness(laidAs('concrete', '#cbc4b2')) * 0.7)
  const [court] = paved(24, -1275).filter((p) => p.o)
  assert.ok(court && court.s === 'asphalt' && lightness(court.c!) < 120, 'the court behind the angled office is not tar')
})

test('the alleys between the lots are there, and lie beside the streets and not on them', () => {
  const lanes = (file('grounds-2026').paving as Row[]).filter((r) => r.id.startsWith('lan-'))
  assert.ok(lanes.length > 20, `${lanes.length} alleys and yards`)
  for (const row of lanes) {
    assert.ok(row.source && row.date && ['measured', 'interpreted'].includes(row.confidence!), `${row.id} says too little`)
    assert.ok(['service', 'parking', 'driveway', 'walk'].includes(row.use), `${row.id}: ${row.use}`)
  }
  const drawn = lanes.map((row) => ({ row, r: flat(row.ring) }))
  // A place every two meters: hardly any of an alley may lie in a carriageway or under another piece.
  let [all, twice, street] = [0, 0, 0]
  for (const { r } of drawn) {
    const [xs, zs] = [0, 1].map((k) => r.filter((_, i) => i % 2 === k))
    for (let x = Math.min(...xs) + 10; x < Math.max(...xs); x += 20)
      for (let z = Math.min(...zs) + 10; z < Math.max(...zs); z += 20) {
        if (!holds(r, x, z)) continue
        all++
        if (under(x / 10, z / 10)) street++
        // What is laid on purpose over another (`o`: the lots of the shops' street) is no second piece.
        if (paved(x / 10, z / 10).filter((p) => !p.o).length > 1) twice++
      }
  }
  assert.ok(all > 1500 && street < all * 0.02 && twice < all * 0.04, `of ${all} places ${street} are on a street and ${twice} under two pieces`)
})

test('a piece traced by hand stands in place of the ones it names', () => {
  const hand = (file('places/ground').grounds.paving as Row[]).filter((r) => r.instead?.length)
  assert.ok(hand.length >= 3)
  const script = new Map((file('grounds-2026').paving as Row[]).map((r) => [r.id, r]))
  for (const row of hand) {
    assert.ok(row.source && row.date && row.confidence)
    for (const id of row.instead!) {
      const gone = script.get(id)
      assert.ok(gone, `${id} is in no file`)
      const r = flat(gone.ring)
      // Its first and its last corner would still be there if it were drawn.
      const same = grounds.paving.some((p) => p.r.length === r.length && Math.hypot(p.r[0] - r[0], p.r[1] - r[1]) < 1.5)
      assert.ok(!same, `${id} is still drawn`)
    }
  }
})

test('a bay is as large as a car and lies in its lot, and its bar and its sign stand at its head', () => {
  const lots = (grounds.bays ?? []).map(({ p }) => baysIn(p)).flat()
  // The lots drawn by hand round the larger buildings, at the ramp and, since phase 7, at the airport have their own painted lines and are not among these.
  // 400 until the second audit of December 2026: the bars of a crosswalk and the joints of a plaza's slabs had been read as seven more.
  assert.ok(lots.length > 390, `${lots.length} bays`)
  // As long as its lines can be seen from the air: where a crown or a car hid their ends, that is less than a car.
  assert.ok(lots.filter((b) => b.long > 4.5).length > lots.length * 0.7)
  for (const { wide, long, kind } of lots) assert.ok(wide > 2 && wide < 5 && long >= 2.6 && long < 8 && kind >= 0 && kind < 4, `${wide} by ${long}`)
  // Eight for the disabled until then: seven were the joints of those slabs, and one lay where the sailing club's dinghies stand.
  // 201 with a bar at the head until the last sample: four of those were the joints of a sidewalk before a shop.
  assert.ok(lots.filter((b) => b.kind & 1).length > 195 && lots.filter((b) => b.kind & 2).length >= 4)
  const on = lots.filter((b) => paved(b.x, b.z).length || under(b.x, b.z)).length
  assert.ok(on > lots.length * 0.97, `${on} of ${lots.length} bays lie on paving`)
  // Head to the north: the bar crosses the bay near its north end, the sign stands beyond it.
  const made = (kind: number) => {
    const s = new Sheet()
    furnish(s, { x: 0, z: 0, bearing: 0, wide: 2.7, long: 5.4, kind }, 0.6)
    const p = s.geometry().getAttribute('position')
    return Array.from({ length: p.count }, (_, i): [number, number, number] => [p.getX(i), p.getY(i), p.getZ(i)])
  }
  const bar = made(1)
  assert.equal(bar.length / 3, 10)
  assert.ok(bar.every(([x, y, z]) => Math.abs(x) < 1 && y >= 0.6 && y < 0.75 && z < -1.8 && z > -2.7))
  const kept = made(2)
  assert.ok(Math.max(...kept.map((p) => p[1])) > 2.4 && Math.min(...kept.map((p) => p[1])) >= 0.6)
  assert.ok(kept.filter((p) => p[1] > 0.7).every((p) => p[2] < -2.7), 'the sign stands in the bay')
  assert.ok(kept.length / 3 < 90)
})

test('a car has a near form and a far one, each the size of its body, and none is drawn from afar', () => {
  for (const shape of carShapes) {
    const [far, near] = [false, true].map((k) => modeled(shape, k))
    for (const form of [far, near]) {
      form.computeBoundingBox()
      const { min, max } = form.boundingBox!
      assert.ok(Math.abs(max.x - min.x - shape.long) < 0.25 && Math.abs(min.y) < 0.05 && max.y > 1.3 && max.y < 2)
    }
    const [a, b] = [far, near].map((form) => form.getAttribute('position').count / 3)
    assert.ok(a < 60 && b < 700, `${a} and ${b} triangles`)
  }
  const cars = parkedCars([{ x: 0, z: 0, floor: 0.5, bearing: 90, body: 0, paint: 1 }, { x: 9, z: 0, floor: 0.5, bearing: 0, body: 2, paint: 3 }])
  const shown = () => cars.group.children.filter((m) => m.visible).length
  assert.equal(cars.detail(0.5, undefined, undefined), false)
  assert.equal(shown(), 0)
  assert.equal(cars.detail(2, undefined, undefined), true)
  assert.equal(shown(), 2)
  cars.detail(20, undefined, undefined)
  assert.ok(cars.group.children.filter((m) => m.visible).every((m) => (m as T.InstancedMesh).geometry.getAttribute('position').count > 600))
  // From the street the car beside the eye is whole and the one down the block is plain, each once.
  const row = parkedCars([0, 60].map((x) => ({ x, z: 0, floor: 0.5, bearing: 90, body: 0, paint: 1 })))
  const counts = () => row.group.children.map((m) => (m.visible ? (m as T.InstancedMesh).count : 0))
  row.detail(Infinity, { across: 200, deep: 200, bearing: 0, tilt: 0 }, new T.Vector3())
  assert.deepEqual(counts(), [1, 1])
  row.detail(20, { across: 200, deep: 200, bearing: 0, tilt: 0 }, new T.Vector3())
  assert.deepEqual(counts(), [0, 2])
  row.dispose()
  cars.dispose()
})

test('wear is thin, darkens, warms or pales by no more than two fifths, and fades out from its line', () => {
  // Only the dust beside a shell track makes grass paler by more than a fifth.
  for (const [name, mark] of Object.entries(marks)) for (const v of mark) assert.ok(v >= 0.6 && v <= (name === 'dust' ? 1.4 : 1.2), `${name}: ${v}`)
  const film = new Film()
  assert.ok(film.empty)
  film.verge([[0, 0], [10, 0], [10, 10]], 0.4, 0.55, marks.edge, 0.5)
  assert.ok(!film.empty)
  const g = film.geometry()
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) assert.ok(Math.abs(p.getY(i) - 0.55) < 1e-6 && p.getX(i) > -0.5 && p.getX(i) < 10.5)
})

test('dust thins out evenly and lies no thicker anywhere than shell itself, and nothing else on the ground is taken for it', () => {
  // The film's shader knows dust by how pale it is, and gives it a fifth of the grain that litter and tar have.
  const [, plain, dusty, from] = readFileSync('src/atlas/wear.ts', 'utf8').match(/patches \* mix\(([\d.]+), ([\d.]+), step\(([\d.]+), vTone\.b\)\)/)!.map(Number)
  assert.ok(dusty * 4 < plain)
  for (const [name, mark] of Object.entries(marks)) assert.equal(mark[2] / 2 > from, name === 'dust', name)
  // Bands of it laid over one another made a white crust.
  const far = ([x, z]: number[], [ax, az]: number[], [bx, bz]: number[]) => {
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)))
    return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t)
  }
  const dust = (grounds.tracks ?? []).filter((t) => t.m === 'dust').map((t) => ({ ...t, line: Array.from({ length: t.p.length / 2 }, (_, i) => [t.p[i * 2] / 10, t.p[i * 2 + 1] / 10]) }))
  assert.ok(dust.length)
  const at = (p: number[]) => dust.reduce((sum, { line, w, s }) => sum + s * Math.max(0, 1 - Math.min(...line.slice(1).map((b, i) => far(p, line[i], b))) / (w / 200)), 0)
  for (const { line } of dust) for (const p of line) assert.ok(at(p) <= 0.6, `${p}: ${at(p)}`)
})

test('a lawn stops at a lot line only where a household mows up to it', () => {
  // The strip along the boulevard by the airfield belongs to no house, and its grass runs on into the field.
  assert.ok(grounds.lots!.length > 1000 && grounds.lots!.length < 1250)
  assert.ok(!grounds.lots!.some(({ r }) => holds(r, 8950, 3300)))
})
