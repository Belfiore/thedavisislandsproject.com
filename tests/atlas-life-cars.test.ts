// The cars of the map: that those set by hand beside the streets (data/scene/places/movers.json) stand on what is paved and in no other
// car, that those that drive have the bodies and the paint of those that stand, and that no two neighbors in a row are the same car.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { paintOf, roadCars, toneOf } from '../src/atlas/cars'
import type { AtlasData } from '../src/atlas/geo'
import { close, islandLife, type Look } from '../src/atlas/life'
import { carBodies, carBody, carForm, cart, cartKinds, trailer } from '../src/atlas/life/models'
import { census, type Seen } from '../src/atlas/life/schedule'
import { streetLife } from '../src/atlas/life/traffic'
import type { Bridges } from '../src/content/bridges'
import type { Grounds } from '../src/content/grounds'

const read = <V>(file: string) => JSON.parse(readFileSync(file, 'utf8')) as V
const atlas = read<AtlasData>('public/atlas.json'),
  bridges = read<Bridges>('public/bridges.json'),
  grounds = read<Grounds>('src/content/grounds.generated.json')
type Told = { id: string; source: string; date: string; confidence: string }
const own = read<{ sources: Record<string, unknown>; grounds: { misread: Told[]; cars: (Told & { at: number[]; bearing: number; body: string; paint: number })[]; paving: (Told & { ring: number[][] })[] } }>('data/scene/places/movers.json')
const spot = ([lon, lat]: number[]): [number, number] => [(lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18]
/** Every car that stands, as it was compiled: its middle in meters, the way it faces and its body. */
const parked = Array.from({ length: grounds.cars!.length / 5 }, (_, i) => {
  const [x, z, bearing, body] = grounds.cars!.slice(i * 5, i * 5 + 5)
  return { x: x / 10, z: z / 10, c: Math.sin((bearing * Math.PI) / 180), s: -Math.cos((bearing * Math.PI) / 180), half: [2.35, 2.3, 2.8][body] ?? 2.8, wide: [0.86, 0.9, 0.95][body] ?? 0.95 }
})
type Box = (typeof parked)[number]
/** How far one is in another, in meters. */
const into = (a: Box, b: Box) => {
  let least = Infinity
  const [dx, dz] = [b.x - a.x, b.z - a.z]
  for (const [ux, uz] of [[a.c, a.s], [-a.s, a.c], [b.c, b.s], [-b.s, b.c]]) {
    const reach = (p: Box) => Math.abs(p.c * ux + p.s * uz) * p.half + Math.abs(-p.s * ux + p.c * uz) * p.wide
    least = Math.min(least, reach(a) + reach(b) - Math.abs(dx * ux + dz * uz))
  }
  return least
}
const inside = (x: number, z: number, r: number[]) => {
  let odd = false
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) odd = !odd
  return odd
}

test('every car set by hand says what it was read off, stands on paving, and stands in no other car', () => {
  const rows = [...own.grounds.misread, ...own.grounds.cars, ...own.grounds.paving]
  assert.equal(new Set(own.grounds.cars.map((c) => c.id)).size, own.grounds.cars.length)
  for (const r of rows) {
    assert.ok(own.sources[r.source] && /^20\d\d-\d\d/.test(r.date), r.id)
    assert.ok(['measured', 'interpreted'].includes(r.confidence), r.id)
  }
  assert.ok(own.grounds.cars.length > 140)
  // The one on the grass draws a trailer that stands on the lawn by the ramp.
  const hard = [...grounds.paving, ...grounds.roads].map((p) => p.r)
  const beside = [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, 4], [4, -4], [-4, -4]]
  for (const car of own.grounds.cars) {
    const [x, z] = spot(car.at)
    const me = parked.find((p) => Math.hypot(p.x - x, p.z - z) < 0.12)
    assert.ok(me, `${car.id} was not compiled`)
    if (!car.id.startsWith('car-mv-truck')) assert.ok(hard.some((r) => beside.some(([a, b]) => inside(x * 10 + a, z * 10 + b, r))), `${car.id} stands on the grass`)
    for (const other of parked) if (other !== me && Math.hypot(other.x - me.x, other.z - me.z) < 6) assert.ok(into(me, other) < 0.2, `${car.id} is ${into(me, other).toFixed(2)} m into the car at ${other.x}, ${other.z}`)
  }
})

test('a car that drives has the body, the size and the paint of one that stands', () => {
  for (const kind of ['saloon', 'tall', 'pickup'] as const) {
    assert.equal(roadCars[kind].length, carBodies[kind])
    assert.ok(carBodies[kind] >= 2, `${carBodies[kind]} bodies of ${kind}`)
    for (let k = 0; k < carBodies[kind]; k++) {
      for (const near of [false, true]) {
        const { positions } = carForm(kind, k, near)
        const at = (axis: number) => Array.from({ length: positions.length / 3 }, (_, i) => positions[i * 3 + axis])
        const [x, y, z] = [0, 1, 2].map((axis) => [Math.min(...at(axis)), Math.max(...at(axis))])
        assert.ok(Math.abs(x[1] - x[0] - roadCars[kind][k].long) < 0.12 && z[1] - z[0] < 2.45 && y[0] > -0.01 && y[1] < 2.1, `${kind} ${k}`)
        // What lies under it is no plate of the car's own size: the soft dark of the frame does that (life/index.ts).
        assert.ok(!at(1).some((v, i) => v < 0.05 && Math.abs(positions[i * 3 + 2]) < 0.3), `${kind} ${k} lies on a plate`)
      }
      assert.ok(carForm(kind, k, true).positions.length > carForm(kind, k, false).positions.length * 3)
    }
    // Every body is driven by somebody, and nobody's changes.
    const seen = new Set(Array.from({ length: 200 }, (_, i) => carBody(kind, i * 7919)))
    assert.equal(seen.size, carBodies[kind])
  }
  assert.ok(Object.values(carBodies).reduce((a, n) => a + n, 0) >= 8)
  assert.ok(cartKinds >= 2 && cart(0).positions.length !== cart(1).positions.length)
  for (const n of [0, 30, 60, 85, 99]) assert.deepEqual(toneOf(n), new T.Color(paintOf(n)).toArray())
})

const streets = streetLife(atlas, undefined, bridges)
const about = (time: string) => {
  const list = census(2200)
  for (const s of streets.streams) s.each(Date.parse(time + ':00-05:00'), list)
  return list.items.slice(0, list.n)
}

test('no row of parked cars is one car over and over', () => {
  const same = (a: Seen, b: Seen) => Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b)) < 0.012
  let beside = 0,
    alike = 0
  for (const time of ['2026-12-19T12:30', '2026-12-19T19:30', '2026-12-22T12:30']) {
    const row = about(time).filter((s) => s.sort === 'parked' && s.model !== 'trailer' && s.fade > 0.5 && s.z < 0)
    for (const [i, a] of row.entries())
      for (const b of row.slice(0, i))
        if (Math.hypot(a.x - b.x, a.z - b.z) < 4.3) {
          beside++
          if (a.model === b.model && same(a, b)) alike++
        }
  }
  assert.ok(beside > 20, `${beside} stand side by side`)
  assert.ok(alike <= Math.max(1, beside * 0.04), `${alike} of ${beside} have a neighbor of the same make and paint`)
})

test('what throws a shadow throws one of its own shape close to, and the trailers that stand at the ramp throw theirs', () => {
  const life = islandLife(atlas, undefined, [], bridges)
  const look = (scale: number, x: number, z: number, reach: number, shade = 0.6): Look => ({ scale, dark: 0, sun: new T.Vector3(0.4, 0.7, 0.6).normalize(), shade, share: 1, arrive: 1, x, z, reach })
  const drawn = () => {
    const names: string[] = []
    life.group.traverseVisible((o) => {
      const mesh = o as T.Mesh
      const g = mesh.geometry as T.InstancedBufferGeometry | undefined
      if (mesh.isMesh && ((mesh as T.InstancedMesh).isInstancedMesh ? (mesh as T.InstancedMesh).count : g?.instanceCount)) names.push(o.name)
    })
    return names
  }
  const noon = Date.parse('2026-12-19T12:30:00-05:00')
  // The map asks for forty meters more than a frame shows: here it shows forty.
  life.update(noon, look(close.limbs + 6, 1150, 1262, 80))
  const near = drawn()
  assert.ok(near.some((n) => n.startsWith('trailers') && n.endsWith('shadow')), near.join(', '))
  assert.ok(near.some((n) => /^trailer( near)? shadow$/.test(n)) && near.some((n) => /^pickup\d( near)? shadow$/.test(n)), near.join(', '))
  assert.ok(!near.includes('Map life shadows'), 'the boxes of far off are drawn as well')
  // From far off they are boxes in one draw, and with no sun there are none.
  life.update(noon, look(1.5, 440, -520, 400))
  const far = drawn()
  assert.ok(far.includes('Map life shadows') && !far.some((n) => n.endsWith(' shadow')), far.join(', '))
  life.update(noon, look(close.limbs + 6, 1150, 1262, 80, 0))
  assert.ok(!drawn().some((n) => n.endsWith(' shadow')))
  assert.ok(trailer(true).positions.length > trailer().positions.length)
  life.dispose()
})
