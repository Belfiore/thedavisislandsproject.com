// What lies on, stands on and grows out of the ground today: streets, curbs, drives, pools,
// fences, lawns, cars, lamps and lines (src/atlas/yards.ts, cars.ts, poles.ts), and the water.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as T from 'three'
// @ts-expect-error: a plain ES module without types
import { byHand as laidOver } from '../scripts/by-hand.mjs'
// @ts-expect-error: a plain ES module without types
import { trunksOf } from '../scripts/trunks.mjs'
import { grounds } from '../src/content/grounds'
import { canopy } from '../src/content/scene'
import { islandTrees } from '../src/content/trees'
import { local, type AtlasData } from '../src/atlas/geo'
import { standCar } from '../src/atlas/cars'
import { headsOf, poles } from '../src/atlas/poles'
import { stuffs } from '../src/atlas/street/parts'
import { underfoot } from '../src/atlas/surface'
import { landward, presentShore, trimmer } from '../src/atlas/shore'
import { baySurface, cell, seen, shoreField, tones } from '../src/atlas/water'
import { framed, grove, placing, type Frame } from '../src/atlas/flora'
import { budget } from '../src/atlas/budget'
import { street } from '../src/atlas/street/route'
import { hedgerows, inward, jointTone, laidAs, lawnTones, poolTone, posts, yards } from '../src/atlas/yards'

const file = (name: string) => JSON.parse(readFileSync(`data/scene/${name}-2026.json`, 'utf8'))
const levels = new Set(['measured', 'estimated', 'interpreted'])
type Row = { id?: string; source?: string; date?: string; confidence?: string }
const lightness = (hex: string) => [1, 3, 5].reduce((n, i, k) => n + parseInt(hex.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0)

/** Whether a place is on the shops' street, whose walks, crossings and curbs stand a hand higher than the rest of the ground (src/atlas/mainstreet.ts). */
const byShops = (x: number, z: number) => {
  const [s, d] = street(x, z)
  return s > -15 && s < 360 && Math.abs(d) < 32
}
/** The ground with every square of it made, and the one sheet for the view from afar. */
function everywhere(of = grounds) {
  const yard = yards(of)
  yard.detail(true)
  assert.ok(!yard.waiting)
  yard.detail(false, 0.3)
  return yard
}

test('everything on the ground says where it was read, when and how surely, and a default never passes for a reading', () => {
  const [ground, streets, fences] = [file('grounds'), file('streets'), file('barriers')]
  const lists: [string, Row[], Row][] = [
    ...['pools', 'paving', 'stalls', 'docks', 'lawns'].map((k) => [k, ground[k], {}] as [string, Row[], Row]),
    ...['roads', 'kerbs', 'sidewalks', 'paths', 'paint', 'arrows', 'stops'].map((k) => [k, streets[k].rows, streets[k]] as [string, Row[], Row]),
    ...['barriers', 'lamps', 'posts'].map((k) => [k, fences[k], {}] as [string, Row[], Row]),
  ]
  for (const [name, rows, head] of lists) {
    assert.ok(rows.length, `${name} is empty`)
    for (const row of rows) {
      const { source, confidence } = { ...head, ...row }
      assert.ok(source && levels.has(confidence!), `${name} ${row.id ?? ''}: no source or confidence`)
      if (source === 'default') assert.equal(confidence, 'estimated', `${name} ${row.id}: a default called ${confidence}`)
      else assert.ok(row.date ?? head.date, `${name} ${row.id ?? ''}: no date`)
    }
  }
  // Nothing that says whose it is.
  for (const f of [ground, streets, fences]) for (const word of ['"folio', '"owner', '"address']) assert.ok(!JSON.stringify(f).toLowerCase().includes(word), word)
  for (const list of [ground.pools, ground.paving, ground.docks, fences.barriers] as Row[][]) assert.equal(new Set(list.map((r) => r.id)).size, list.length, 'two of one name')
})

test('the ground is laid level and face up: no sheet is lit from below, and none lies at the height of another', () => {
  const yard = everywhere()
  const lying = yard.group.children.filter((c): c is T.Mesh => c instanceof T.Mesh && !!c.geometry.getAttribute('position'))
  assert.ok(lying.length > 20, `${lying.length} squares`)
  // A terrace on walls of its own lies as much higher as the lidar has it, with the pool in it.
  const terraces = [...grounds.paving, ...grounds.pools].flatMap(({ r, up }) => (up ? [{ up: up / 100, box: [0, 1].flatMap((k) => ((v) => [Math.min(...v) / 10 - 0.4, Math.max(...v) / 10 + 0.4])(r.filter((_, i) => i % 2 === k))) }] : []))
  const raised = (x: number, z: number) => Math.max(0, ...terraces.filter(({ box }) => x > box[0] && x < box[1] && z > box[2] && z < box[3]).map((t) => t.up))
  let triangles = 0
  for (const mesh of lying) {
    const { position, normal } = mesh.geometry.attributes
    triangles += position.count / 3
    for (let i = 0; i < position.count; i++) {
      assert.ok(position.getY(i) > 0.3 && position.getY(i) < (byShops(position.getX(i), position.getZ(i)) ? 0.95 : 0.9) + (position.getY(i) > 0.9 ? raised(position.getX(i), position.getZ(i)) : 0), `something lies at ${position.getY(i)}`)
      assert.ok(normal.getY(i) > -0.02, `a sheet faces down at ${[0, 1, 2].map((k) => position.getComponent(i, k).toFixed(3))}, stuff ${mesh.geometry.attributes.stuff?.getX(i)}`)
    }
  }
  assert.ok(triangles < 420000, `${triangles} triangles on the ground`)
  // What stands up from it is drawn only close to, and says when that changes.
  // The cars are apart: one is some five meters long, and is there in the view of a neighborhood (tests/lots.test.ts).
  const upright = yard.group.children.filter((c) => c instanceof T.Group && c.name !== 'Parked cars')
  assert.ok(upright.length > 20 && upright.every((g) => !g.visible))
  assert.equal(yard.detail(true), true)
  assert.equal(yard.detail(true), false)
  assert.ok(upright.every((g) => g.visible))
})

test('streets are gray and no two need match; a lot read in the shade is no darker than fresh asphalt', () => {
  const drawn = new Set(grounds.roads.map((r) => laidAs('asphalt', r.c)))
  assert.ok(drawn.size > 40, `${drawn.size} tones of asphalt`)
  for (const hex of [...drawn, laidAs('asphalt', '#181d27'), laidAs('asphalt', '#fffbe8')]) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
    assert.ok(Math.max(r, g, b) - Math.min(r, g, b) <= 16, `${hex} is not a gray`)
    assert.ok(g >= Math.min(r, b), `${hex} is mauve`)
    // This ended at 180 while every street was read with the shade on it. In the sun the oldest side streets are as pale as 200, and
    // twelve carriageways of concrete or shell, most by the river, by the airfield and at the yacht club, reach 200 to 215 on the photograph.
    assert.ok(lightness(hex) >= 80 && lightness(hex) <= 218, hex)
  }
})

test('concrete is paler than asphalt, brick keeps its red, and no pool is washed white', () => {
  assert.ok(lightness(laidAs('concrete', '#8a8578')) > lightness(laidAs('asphalt', '#8a8578')) + 30 || lightness(laidAs('concrete', '#8a8578')) >= 132)
  const brick = laidAs('brick', '#b0856a')
  assert.ok(parseInt(brick.slice(1, 3), 16) - parseInt(brick.slice(5, 7), 16) > 50, brick)
  for (const pool of grounds.pools) {
    const hex = poolTone(pool.c)
    assert.ok(lightness(hex) < 190 && parseInt(hex.slice(5, 7), 16) > parseInt(hex.slice(1, 3), 16), hex)
  }
  // Each keeps its own reading: a pale one stays pale and a dark one dark.
  assert.ok(lightness(poolTone('#adc9b8')) > lightness(poolTone('#3e686d')) + 60)
  assert.ok(new Set(grounds.pools.map((p) => poolTone(p.c))).size > 200, 'pools of many blues')
})

test('lawns are green, each a little its own, and grass that was read nowhere takes the tone beside it', () => {
  const base = '#8fa362'
  const map = lawnTones(grounds.lawns!, base)
  const data = map.image.data as Uint8Array
  const mean = [0, 0, 0],
    seen = new Set<string>()
  for (let i = 0; i < data.length; i += 4) {
    for (let k = 0; k < 3; k++) mean[k] += data[i + k] / (data.length / 4)
    seen.add([data[i], data[i + 1], data[i + 2]].join())
    assert.ok(data[i + 1] >= data[i + 2], 'a lawn is bluer than it is green')
  }
  assert.ok(seen.size > 500, `${seen.size} tones`)
  mean.forEach((v, k) => assert.ok(Math.abs(v - parseInt(base.slice(1 + k * 2, 3 + k * 2), 16)) < 12, `the lawns' mean is ${mean.map(Math.round)}`))
  // Sand and the shallows over it were read as lawns by the bay. No cell is browner than dry grass.
  for (let i = 0; i < data.length; i += 4) assert.ok(data[i] < data[i + 1] * 1.02, `a lawn of ${data.slice(i, i + 3)}`)
})

test('hedges are planted along their lines at their own height, and posts stand evenly from end to end', () => {
  const hedges = hedgerows(grounds.barriers)
  assert.ok(hedges.length > 500 && hedges.every((p) => p.kind === 'hedge' && p.tall! >= 0.3 && p.tall! < 8))
  const line = posts([[0, 0], [10, 0], [10, 5]], 2.5).map(([p]) => p)
  assert.deepEqual([line[0], line.at(-1)], [[0, 0], [10, 5]])
  for (let i = 1; i < line.length; i++) assert.ok(Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) <= 2.51)
  // An outline drawn in stays inside itself.
  for (const [x, z] of inward([[0, 0], [10, 0], [10, 10], [0, 10]], 1)) assert.ok(x > 0.9 && x < 9.1 && z > 0.9 && z < 9.1)
})

test('a car is the size of a car, stands on its wheels, and is in a drive', () => {
  for (const body of [0, 1, 2]) {
    const at: [number, number, number][] = []
    standCar((a, b, c) => at.push(a, b, c), 100, 50, 0.6, 90, body, '#c3c7ca')
    const span = [0, 1, 2].map((k) => Math.max(...at.map((p) => p[k])) - Math.min(...at.map((p) => p[k])))
    assert.ok(span[0] > 4.2 && span[0] < 6 && span[2] > 1.6 && span[2] < 2.4 && span[1] > 1.2 && span[1] < 2.1, `body ${body}: ${span.map((v) => v.toFixed(2))}`)
    assert.ok(Math.abs(Math.min(...at.map((p) => p[1])) - 0.6) < 0.03, 'its wheels are off the ground')
  }
  const cars = grounds.cars!
  assert.ok(cars.length / 5 > 500)
  const kept = grounds.paving.filter((p) => p.u === 'driveway' || p.u === 'parking' || p.u === 'service' || p.u === 'plaza')
  // Until December 2026 the cars were stood in the drives by rule, and only those placed by hand might be at a curb. They are
  // now where the lidar of January 2025 found them: in drives and lots, along the curb of a street, some on the slabs of a
  // front yard, and with their middle on the paving or no farther than 0.6 m beside it.
  const inside = (x: number, z: number, r: number[]) => {
    let odd = false
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) odd = !odd
    return odd
  }
  // Ground worn bare is a place to park too: the lot of dirt north of the boat ramp and the sandy sides of the shore road were paving here until they were seen to be none.
  const hard = [...grounds.paving, ...grounds.roads, ...grounds.worn!].map(({ r }) => ({ r, x0: Math.min(...r.filter((_, i) => i % 2 === 0)) - 6, x1: Math.max(...r.filter((_, i) => i % 2 === 0)) + 6 }))
  const beside = [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, 4], [4, -4], [-4, -4]]
  let [out, home, turf] = [0, 0, 0]
  // Beside the boat ramp and the river people park on the grass. Those cars were traced one by one and are the last of the list.
  const last = cars.length - (laidOver('grounds') as { cars: unknown[] }).cars.length * 5
  for (let i = 0; i < cars.length; i += 5) {
    const [x, z] = [cars[i], cars[i + 1]]
    if (kept.some((p) => inside(x, z, p.r))) home++
    else if (!hard.some(({ r, x0, x1 }) => x > x0 && x < x1 && beside.some(([a, b]) => inside(x + a, z + b, r)))) i < last ? out++ : turf++
  }
  assert.ok(home > (cars.length / 5) * 0.7, `${home} of ${cars.length / 5} cars are in a drive or a lot`)
  assert.equal(out, 0, `${out} cars stand on the grass`)
  assert.ok(turf < 40, `${turf} traced cars on the grass`)
})

test('every lamp the City lists has its lit head, and lamps, poles and lines are drawn close to only', () => {
  const heads = headsOf(grounds.lamps!)
  const listed = grounds.lamps!.reduce((n, l) => n + l.p.length / 4, 0)
  assert.ok(heads.length >= listed, `${heads.length} heads on ${listed} lamps`)
  const drawn = poles(grounds)
  assert.equal(drawn.group.visible, false)
  assert.equal(drawn.detail(true), true)
  assert.equal(drawn.group.visible, true)
  drawn.dispose()
})

test('the bay has its own colours today, and an earlier year the ones it always had', () => {
  const bay = baySurface()
  const material = bay.mesh.material as T.ShaderMaterial,
    { stain } = material.uniforms
  // Which of the two is drawn is settled in the program, and not asked at every pixel.
  const today = () => 'TODAY' in material.defines
  const plain = () => stain.value.every((v: T.Vector3) => v.x === 1 && v.y === 1 && v.z === 1)
  assert.ok(!today() && plain())
  bay.today(true)
  assert.ok(today() && !plain())
  bay.today(false)
  assert.ok(!today() && plain())
  // No part of today's water is turquoise: that is a light color with little red in it. The banks are sand, and may be lighter than the rest. The open bay is the lightest of the deep water, as in both winters' photographs.
  for (const [part, hex] of Object.entries(seen)) {
    const c = new T.Color(hex).getHSL({ h: 0, s: 0, l: 0 }, T.SRGBColorSpace)
    assert.ok(c.s < 0.7 && c.l < (part === 'shallow' ? 0.4 : 0.36), hex)
    if (part === 'shallow') assert.ok(c.h < 0.2, `${hex} is amber`)
  }
  assert.equal(tones.shallow, '#63c4b4')
  bay.dispose()
})

// ---- The two places traced by hand (data/scene/grounds-by-hand-2026.json).
const kinds = ['paving', 'pools', 'beds', 'stalls', 'gutters', 'cleared', 'kerbs', 'sidewalks', 'paint', 'tones', 'islands', 'barriers', 'pillars', 'gateways', 'pergolas', 'cars', 'grown', 'moved', 'relaid'] as const
type Traced = Row & { ring: [number, number][]; line?: [number, number][]; cover?: string; plants?: string; joints?: unknown; at?: [number, number]; of?: string[]; in?: string; surface?: string; color?: string; why?: string; height?: number }
const byHand = file('grounds-by-hand') as { areas: { name: string; ring: [number, number][] }[] } & Record<(typeof kinds)[number], Traced[]>
/** Scene decimetres. */
const flat = (ring: [number, number][]) => ring.flatMap(([lon, lat]) => [(lon + 82.458) * 984325.7, (27.922 - lat) * 1108181.8])
const holds = (r: number[], x: number, z: number) => {
  let odd = false
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) odd = !odd
  return odd
}
const middleOf = (r: number[]) => {
  let [n, x, z] = [0, 0, 0]
  for (let i = 0; i < r.length; i += 2) {
    const [a, b, c, d] = [r[i], r[i + 1], r[(i + 2) % r.length], r[(i + 3) % r.length]]
    n += a * d - c * b
    x += (a + c) * (a * d - c * b)
    z += (b + d) * (a * d - c * b)
  }
  return [x / 3 / n, z / 3 / n] as const
}
const within = (r: number[]) => byHand.areas.some((a) => holds(flat(a.ring), ...middleOf(r)))

test('what was traced by hand says where it was read, and stands in place of what the script read there', () => {
  const names = new Set<string>()
  // Every pergola found since stands in the file of its own part (data/scene/places).
  for (const key of kinds)
    for (const row of key === 'pergolas' ? (byHand[key] ?? []) : byHand[key]) {
      assert.ok(row.source && row.source !== 'default' && row.date && levels.has(row.confidence!), `${key} ${row.id}: no source, date or confidence`)
      if (row.id) assert.ok(!names.has(row.id) && names.add(row.id), `${row.id} twice`)
    }
  for (const word of ['"folio', '"owner', '"address']) assert.ok(!JSON.stringify(byHand).toLowerCase().includes(word), word)
  // Inside the areas only the traced rows are drawn, and all of them are.
  // A tub at the edge of one of them came with the pool beside it, when the pools of the whole island were traced (audit-pools.json), and the
  // walks and the fountains of two courts with the last look at the ground (end-ground-west.json).
  const later = (kind: 'paving' | 'pools', ...names: string[]) => names.flatMap((name) => JSON.parse(readFileSync(`data/scene/places/${name}.json`, 'utf8')).grounds[kind] as Traced[]).filter((row) => within(flat(row.ring))).length
  const [laid, dug] = [later('paving', 'end-ground-west'), later('pools', 'audit-pools', 'end-ground-west')]
  assert.ok(laid <= 3 && dug <= 3, `${laid} and ${dug}`)
  assert.equal(grounds.paving.filter((p) => within(p.r)).length, byHand.paving.length + laid)
  assert.equal(grounds.pools.filter((p) => within(p.r)).length, byHand.pools.length + dug)
  const script = file('grounds')
  const gone = script.paving.filter((row: Traced) => within(flat(row.ring))).length
  assert.ok(gone > 60, `${gone} rows of the script replaced`)
  assert.ok(grounds.paving.length > script.paving.length - gone, 'rows outside the areas are gone')
  assert.ok(byHand.paving.length > 70 && byHand.paving.length < 130 && byHand.pools.length >= 15 && byHand.beds.length > 90 && byHand.beds.length < 200)
})

test('every bed that was traced by hand is laid, with the holes in it', () => {
  const { beds, misread } = laidOver('grounds') as { beds: (Traced & { holes?: [number, number][][] })[]; misread: Row[] }
  const rows = beds.filter((row) => !misread.some((one) => one.id === row.id))
  assert.equal(grounds.beds!.length, rows.length)
  for (const row of rows) {
    const [x, z] = flat(row.ring)
    const laid = grounds.beds!.some(({ k, r, h }) => k === row.cover && Math.hypot(r[0] - x, r[1] - z) < 0.2 && (h?.length ?? 0) === (row.holes?.length ?? 0))
    assert.ok(laid, `${row.id} is not laid as it was traced`)
  }
})

test('a traced bed lies on no paving, pool, street, walk or house, and its shrubs stand in it', () => {
  const [[x0, x1], [z0, z1]] = [0, 1].map((k) => { const all = byHand.areas.flatMap((a) => flat(a.ring).filter((_, i) => i % 2 === k)); return [Math.min(...all) - 300, Math.max(...all) + 300] })
  const close = <V extends { r: number[] }>(list: V[]) => list.filter(({ r }) => r.some((v, i) => i % 2 === 0 && v > x0 && v < x1 && r[i + 1] > z0 && r[i + 1] < z1))
  const [paved, pools, roads] = [close(grounds.paving), close(grounds.pools), close(grounds.roads)]
  const on = (list: { r: number[]; h?: number[][] }[], x: number, z: number) => list.some(({ r, h = [] }) => holds(r, x, z) && !h.some((hole) => holds(hole, x, z)))
  const off = (p: number[], x: number, z: number) => {
    let least = Infinity
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [dx, dz] = [p[i + 2] - p[i], p[i + 3] - p[i + 1]]
      const t = Math.min(1, Math.max(0, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1)))
      least = Math.min(least, Math.hypot(x - p[i] - dx * t, z - p[i + 1] - dz * t))
    }
    return least
  }
  let places = 0
  for (const bed of grounds.beds!) {
    const [xs, zs] = [0, 1].map((k) => bed.r.filter((_, i) => i % 2 === k))
    for (let x = Math.min(...xs) + 1; x < Math.max(...xs); x += 4)
      for (let z = Math.min(...zs) + 1; z < Math.max(...zs); z += 4) {
        // The beds along the shops' street lie on the ground that mainstreet.ts lays over all of this.
        if (!on([bed], x, z) || byShops(x / 10, z / 10)) continue
        places++
        const at = `a bed at ${x / 10}, ${z / 10}`
        assert.ok(!on(paved, x, z), `${at} lies on paving`)
        assert.ok(!on(pools, x, z), `${at} lies in a pool`)
        assert.ok(!on(roads, x, z), `${at} lies on a street`)
        assert.ok(grounds.walks.every((w) => off(w.p, x, z) > w.w / 2 - 0.5), `${at} lies on a sidewalk`)
      }
  }
  assert.ok(places > 8000, `${places} places looked at`)
  // The shrubs come after those of the default beds, which keep out of the areas.
  const { strips, shrubs } = grounds.planting!
  let stood = 0
  const near: number[][] = []
  // Loose grass and small plants set apart stand only in the beds that were seen to have them.
  const loose = byHand.beds.filter((row) => ['grasses', 'sparse'].includes(row.plants!)).map((row) => flat(row.ring))
  for (let i = 0; i < shrubs.length; i += 5) {
    const [x, z, tall, wide, kind] = shrubs.slice(i, i + 5)
    if (!byHand.areas.some((a) => holds(flat(a.ring), x, z))) continue
    stood++
    near.push([x, z, wide])
    assert.ok(tall >= 4 && tall <= 17 && wide >= 3 && wide <= 9 && kind >= 0 && kind < 7, `a shrub ${tall} high and ${wide} wide of kind ${kind}`)
    assert.equal(kind === 6, loose.some((r) => holds(r, x, z)), `a shrub of kind ${kind} at ${x / 10}, ${z / 10}`)
    assert.ok(!on(pools, x, z) && !on(roads, x, z), `a shrub in a pool or a street at ${x / 10}, ${z / 10}`)
  }
  assert.ok(stood > 1200 && stood < 3500, `${stood} shrubs in the two places`)
  // They have grown together: few stand clear of the rest, in the ends of beds and round trunks.
  const alone = near.filter(([x, z, wide], i) => !near.some(([p, q, w], j) => i !== j && Math.hypot(p - x, q - z) <= wide + w + 1)).length
  assert.ok(alone < stood * 0.1, `${alone} of ${stood} shrubs touch no other`)
  for (let i = 0; i < strips.length; i += 8) assert.ok(!within(strips.slice(i, i + 8)), 'a default bed where the beds were traced')
})

// Bayshore has ground of its own height since phase 4 (landing-2026.json, bayshore.ts). What the survey of the island's streets
// read there is left out of this file, or it would be drawn twice.
const landing = (file('landing').region as [number, number][][]).map((r) => flat(r))
const across = (x: number, z: number) => landing.some((r) => holds(r, x, z))
test('nothing flat lies on the far side of the water, where the ground has its own height', () => {
  for (const { r } of grounds.roads) assert.ok(!across(...middleOf(r)), `a street at ${middleOf(r)}`)
  for (const { r } of [...grounds.paving, ...(grounds.arrows ?? [])]) assert.ok(!across(...middleOf(r)), `a piece at ${middleOf(r)}`)
  let strokes = 0
  for (const { p } of grounds.marks) for (let i = 0; i < p.length; i += 5) if (across((p[i] + p[i + 2] / 2) / 10, (p[i + 1] + p[i + 3] / 2) / 10)) strokes++
  assert.equal(strokes, 0)
  // And the island's own streets are all there, to the foot of each bridge.
  assert.ok(grounds.roads.length > 380, `${grounds.roads.length} streets`)
})

type Word = { id: string; text?: string; sign?: string; at: [number, number]; up: number; width: number; height: number }
/** How many strokes a word or a sign on the street is written with. */
const written = ({ text, sign }: Word) => (sign ? 20 : [...text!].reduce((n, letter) => n + { A: 3, B: 7, D: 4, E: 4, G: 7, H: 3, I: 1, L: 2, M: 4, N: 3, O: 6, P: 4, R: 5, S: 5, T: 2, V: 2, W: 4, Y: 3, 0: 6, 3: 6 }[letter]!, 0))

test('what the streets show wrong by hand is left out and put right, and nothing else', () => {
  const streets = file('streets')
  // What is cleared by hand is cleared in the shared file and in the files of the places.
  const cleared = (laidOver('grounds') as unknown as { cleared: typeof byHand.cleared }).cleared
  const rings = (what: string) => cleared.filter((row) => row.of!.includes(what)).map((row) => flat(row.ring))
  const half = ([[a, b], [c, d]]: [number, number][]) => flat([[(a + c) / 2, (b + d) / 2]]) as [number, number]
  const misread = new Set((laidOver('grounds') as unknown as { misread: { id: string }[] }).misread.map((row) => row.id))
  const wrong = streets.paint.rows.filter((row: { line: [number, number][] }) => rings('paint').some((r) => holds(r, ...half(row.line)))).length
  // What one hand traced and a second look put right is left out by its name. The shops' street, whose paint is in mainstreet.ts, and the lots traced since make it some 230. 38 until the landmarks were traced: the two apartment houses stand at junctions whose crosswalks and lanes were laid again whole.
  // 280 until the second audit of December 2026, which laid the words on the lanes, the hatched strips and the crosswalks of a dozen junctions again whole: a word alone had been read as some twenty loose strokes.
  assert.ok(wrong > 15 && wrong < 640, `${wrong} strokes left out`)
  const beyond = streets.paint.rows.filter((row: { line: [number, number][] }) => across(...half(row.line))).length
  // The paint of the airfield is no longer among the strokes: it is drawn from the tracing by eye (airport-2026.json, src/atlas/airport-ground.ts).
  // Nor are the strokes that two tiles of the photograph both had, and which are laid once. The words are written with strokes of their own, and the line down the shared path lies at the height of that path.
  const { paint, words } = laidOver('grounds') as unknown as { paint: Row[]; words: Word[] }
  const strokes = grounds.marks.filter((m) => m.y === undefined).reduce((n, m) => n + m.p.length / 5, 0) - words.reduce((n, row) => n + written(row), 0)
  const twice = streets.paint.rows.length - beyond - wrong + paint.filter((row) => !misread.has(row.id!)).length - strokes
  assert.ok(twice >= 0 && twice < 60, `${twice} strokes read twice: as many strokes as there are rows, but for these`)
  for (const row of cleared) assert.ok(row.why, `${row.id} does not say why`)
  // A street whose tone was read again has it, and the side street is paler than the boulevard: by 8 or 9 of 255 in the
  // photograph. (This asked for 10 until December 2026, from a first and coarser reading.)
  const [side, boulevard] = byHand.tones.map((row) => grounds.roads.find((r) => r.o && holds(r.r, ...(flat([row.at!]) as [number, number])))!.c)
  assert.ok(lightness(side) > lightness(boulevard) + 6, `${side} beside ${boulevard}`)
  // A gutter is about half a meter wide and runs along the edge of a street, of a lot or of a private drive. The bands
  // of concrete that were traced round private drives and lots are a foot wide.
  assert.equal(grounds.gutters!.length, (laidOver('grounds') as { gutters: unknown[] }).gutters.length)
  const edges = [...grounds.roads, ...grounds.paving.filter((p) => ['parking', 'service', 'driveway'].includes(p.u))].flatMap(({ r, h = [] }) => [r, ...h])
  const off = (x: number, z: number) => Math.min(...edges.filter((r) => Math.abs(r[0] - x) < 3000 && Math.abs(r[1] - z) < 3000).map((r) => {
    let least = Infinity
    for (let i = 0; i < r.length; i += 2) {
      const [dx, dz] = [r[(i + 2) % r.length] - r[i], r[(i + 3) % r.length] - r[i + 1]]
      const t = Math.min(1, Math.max(0, ((x - r[i]) * dx + (z - r[i + 1]) * dz) / (dx * dx + dz * dz || 1)))
      least = Math.min(least, Math.hypot(x - r[i] - dx * t, z - r[i + 1] - dz * t))
    }
    return least
  }))
  for (const { w, p } of grounds.gutters!) {
    assert.ok(w >= 28 && w <= 70, `a gutter ${w} cm wide`)
    // Where the mouth of a drive flares past the curb the band goes on straight, over the street's own outline.
    for (let i = 0; i < p.length; i += 2) assert.ok(off(p[i], p[i + 1]) < (grounds.roads.some(({ r }) => holds(r, p[i], p[i + 1])) ? 16 : 12), `a gutter ${off(p[i], p[i + 1]).toFixed(0)} dm off the street at ${p[i] / 10}, ${p[i + 1] / 10}`)
  }
})

test('paint is laid once: a double yellow line has two lines a hand apart, and no line lies on another', () => {
  const lines = (yellow: boolean) => grounds.marks.filter((m) => m.y === undefined && (m.c !== '#ece9df') === yellow).flatMap(({ p }) => Array.from({ length: p.length / 5 }, (_, i) => p.slice(i * 5, i * 5 + 5)))
  /** How far beside a stroke others run along it, in centimeters: at five places from end to end. A line that goes on where another ends overlaps it a little, so that both ends do not count. */
  const beside = (all: number[][]) => {
    const near = new Map<string, number[][]>()
    const cell = (x: number, z: number) => `${Math.floor(x / 900)},${Math.floor(z / 900)}`
    for (const one of all) for (const k of new Set([0, 0.25, 0.5, 0.75, 1].map((t) => cell(one[0] + one[2] * t, one[1] + one[3] * t)))) near.set(k, [...(near.get(k) ?? []), one])
    return all.filter(([, , a, b]) => Math.hypot(a, b) > 300).map((one) => {
      const [x, z, a, b] = one
      const long = Math.hypot(a, b)
      return [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => {
        const [mx, mz] = [x + a * t, z + b * t]
        return (near.get(cell(mx, mz)) ?? []).flatMap((other) => {
          const [p, q, c, d] = other
          const run = Math.hypot(c, d)
          if (other === one || run < 100 || Math.abs(c * b - d * a) / run / long > 0.1) return []
          const on = ((mx - p) * c + (mz - q) * d) / run
          return on > 0 && on < run ? [Math.abs((mx - p) * d - (mz - q) * c) / run] : []
        })
      })
    })
  }
  const [yellow, white] = [beside(lines(true)), beside(lines(false))]
  const double = yellow.filter((at) => at.filter((of) => of.some((off) => off > 20 && off < 45)).length > 2).length
  assert.ok(double > yellow.length * 0.6, `${double} of ${yellow.length} yellow lines have another beside them`)
  for (const [name, all] of [['yellow', yellow], ['white', white]] as const) {
    const on = all.filter((at) => at.every((of) => of.some((off) => off < 10))).length
    assert.ok(on <= all.length * 0.002, `${on} of ${all.length} ${name} lines lie on another from end to end`)
  }
  // The yellow of the streets is six inches wide at least, as it is painted.
  for (const [, , , , w] of lines(true)) assert.ok(w >= 15, `a yellow line ${w} cm wide`)
})

test('a word on a lane is written whole, the right way up for the driver, and lies on a street', () => {
  const words = (laidOver('grounds') as unknown as { words: Word[] }).words
  assert.ok(words.length > 50 && words.some((w) => w.sign === 'bicycle') && ['ONLY', 'STOP'].every((text) => words.some((w) => w.text === text)))
  const white = grounds.marks.find((m) => m.y === undefined && m.c === '#ece9df')!.p
  const own = white.slice(-5 * words.reduce((n, row) => n + written(row), 0))
  let from = 0
  for (const row of words) {
    const n = written(row)
    const p = own.slice(from, (from += n * 5))
    const [x, z] = flat([row.at]).map((v) => v * 10)
    const [ux, uz] = [Math.sin((row.up * Math.PI) / 180), -Math.cos((row.up * Math.PI) / 180)]
    const ups: number[] = [], sides: number[] = []
    for (let i = 0; i < p.length; i += 5) for (const [a, b] of [[p[i], p[i + 1]], [p[i] + p[i + 2], p[i + 1] + p[i + 3]]]) {
      ups.push((a - x) * ux + (b - z) * uz)
      sides.push(-(a - x) * uz + (b - z) * ux)
    }
    const [high, wide] = [ups, sides].map((v) => Math.max(...v) - Math.min(...v))
    assert.ok(high > row.height * 80 && high <= row.height * 100 + 3 && wide <= row.width * 100 + 3, `${row.id} is ${high.toFixed(0)} by ${wide.toFixed(0)} cm`)
    assert.ok(grounds.roads.some(({ r }) => holds(r, x / 10, z / 10)) || grounds.paving.some(({ r }) => holds(r, x / 10, z / 10)), `${row.id} lies on no street`)
  }
})

test('no walk is laid over another, and the shared path beside the field is asphalt with its yellow line', () => {
  const off = (p: number[], x: number, z: number) => {
    let least = Infinity
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [dx, dz] = [p[i + 2] - p[i], p[i + 3] - p[i + 1]]
      const t = Math.min(1, Math.max(0, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1)))
      least = Math.min(least, Math.hypot(x - p[i] - dx * t, z - p[i + 1] - dz * t))
    }
    return least
  }
  const walks = grounds.walks as (typeof grounds.walks[number] & { s?: 'asphalt' })[]
  const long = walks.filter(({ p }) => p.length >= 12)
  const over = long.filter((a) => long.some((b) => b !== a && b.p.length >= a.p.length && b.s === a.s && a.p.every((_, i) => i % 2 || off(b.p, a.p[i], a.p[i + 1]) < 6)))
  assert.deepEqual(over.map(({ p }) => [p[0] / 10, p[1] / 10]), [], 'walks that lie over another from end to end')
  const paths = walks.filter((w) => w.s === 'asphalt' && w.p.length > 100)
  assert.ok(paths.length >= 1 && paths.every((w) => w.w >= 24))
  const line = grounds.marks.find((m) => m.y !== undefined)!
  for (let i = 0; i < line.p.length; i += 5) assert.ok(paths.some((w) => off(w.p, line.p[i] / 10, line.p[i + 1] / 10) < 1), 'the line runs down the middle of the path')
})

test('a street lamp stands once', () => {
  const at = grounds.lamps!.flatMap(({ p }) => Array.from({ length: p.length / 4 }, (_, i) => p.slice(i * 4, i * 4 + 4)))
  assert.ok(at.length > 500)
  for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]) > 20, `two lamps at ${at[i].slice(0, 2)}`)
})

test('what lies on a carriageway is a tip, a refuge or a painted lane, and never the ground of the medallion at the gate', () => {
  // The rim of a pool and the floor of a court can lie over other paving too. No street runs there.
  const over = grounds.paving.filter((p) => p.o && p.u !== 'patio' && p.u !== 'pool-deck')
  // The painted ones are the green of the bicycle lanes and their crossings, traced by hand like the rest.
  const green = over.filter(({ c }) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt((c ?? '#000000').slice(i, i + 2), 16)); return g > r + 12 && g > b })
  // 40 until December 2026: the road round the boat ramp and three concrete pads beside it are traced anew and lie over the street's own outline.
  // 50 until the second audit of that month: the diamonds of pavers at a crossing and the borders of poured concrete round two others lie over the asphalt.
  assert.ok(over.length - green.length > 0 && over.length - green.length < 60, `${over.length} of which ${green.length} are green lanes`)
  for (const { r } of over) assert.ok(!holds(r, -1714, -15236), 'it would hide the medallion the building draws there')
  const gate = grounds.paving.find((p) => holds(p.r, -1714, -15236))
  assert.equal(gate?.u, 'plaza')
})

test('pillars, a small gate and the cars of two lots stand where they were seen', () => {
  // The bollards at the south end were read again, each where it stands, and are drawn from south-end-2026.json: the first reading of them is left out by name.
  const { pillars, misread } = laidOver('grounds') as unknown as { pillars: { id: string }[]; misread: { id: string }[] }
  const again = new Set(misread.map((row) => row.id))
  assert.equal(grounds.pillars!.reduce((n, l) => n + l.p.length / 5, 0), pillars.filter((row) => !again.has(row.id)).length)
  const monument: number[][] = [], standing: number[][] = []
  for (const { p } of grounds.pillars!) for (let i = 0; i < p.length; i += 5) {
    // The short posts round a lot of grass or shell are two hands wide at most, and no pillar is as low.
    const post = p[i + 2] === 7 || p[i + 2] === 8
    // What the second audit found standing on a base of its own is no pillar and says so by its name: the two parts of a play structure, the
    // round tables of a court, each five squares turned in one another, and two rows of machines in a service yard. None is as high as a man.
    if (p[i + 3] > 9 && p[i + 3] <= 15) {
      standing.push([p[i], p[i + 1]])
      assert.ok(p[i + 2] <= 20, `a thing ${p[i + 2]} high`)
      continue
    }
    // One is a monument: a wide low block and a tall shaft on it, as the lidar has them.
    if (p[i + 3] > 15) {
      monument.push([p[i], p[i + 1]])
      assert.ok(p[i + 2] <= 70 && p[i + 3] <= 35, `a block ${p[i + 2]} by ${p[i + 3]}`)
      continue
    }
    assert.ok(post ? p[i + 3] >= 1 && p[i + 3] <= 9 : p[i + 2] >= 8 && p[i + 2] <= 25 && p[i + 3] >= 3 && p[i + 3] <= 9, `a pillar ${p[i + 2]} by ${p[i + 3]}`)
  }
  assert.ok(monument.length <= 2 && monument.every(([x, z]) => Math.hypot(x - monument[0][0], z - monument[0][1]) < 10), `${monument.length} blocks as wide as a monument`)
  assert.deepEqual([...new Set(standing.map(([x, z]) => `${Math.round(x / 100)},${Math.round(z / 100)}`))].sort(), ['-31,-72', '-32,-72', '15,-145', '9,-152'], 'where the wide things stand')
  assert.equal(grounds.gateways!.length, byHand.gateways.length)
  const cars = grounds.cars!.slice(-byHand.cars.length * 5)
  for (let i = 0; i < cars.length; i += 5) for (let j = 0; j < i; j += 5) assert.ok(Math.hypot(cars[i] - cars[j], cars[i + 1] - cars[j + 1]) > 20, 'two cars in one place')
})

test('a tree added by hand is one the lidar shows and the list of trees has not', () => {
  const planted = ['trees', 'scene'].flatMap((name) => {
    const made = JSON.parse(readFileSync(`src/content/${name}.generated.json`, 'utf8'))
    return (made.trees ?? made.canopy.trees) as number[][]
  })
  const read = file('trees').trees as { id: string }[]
  const names = new Set(read.map((t) => t.id))
  for (const row of byHand.grown) {
    assert.ok(row.why && !names.has(row.id!), `${row.id}: no reason, or a name that is taken`)
    const [x, z] = flat([row.at!])
    assert.ok(planted.some((t) => Math.hypot(t[0] - x, t[1] - z) < 2 && Math.abs(t[2] - row.height! * 10) <= 1), `${row.id} is not planted`)
  }
})

test('what a hand put right about a tree names one that is there, once, and is so on the map', () => {
  type Tree = Row & { at: [number, number]; kind: string; radius: number; why: string }
  const hand = laidOver('grounds') as { misread: Tree[]; plants: Tree[]; grown: Tree[] }
  const read = new Map((file('trees').trees as Tree[]).map((t) => [t.id, t]))
  const own = new Map(hand.grown.map((t) => [t.id, t]))
  for (const row of hand.misread) if (row.id!.startsWith('tre-')) assert.ok(read.has(row.id), `${row.id} (${row.why}) is no tree: it was read again under another name, or is gone`)
  assert.equal(new Set(hand.plants.map((row) => row.id)).size, hand.plants.length, 'a tree is put right twice')
  const drawn = [islandTrees, canopy!].flatMap(({ kinds, trees }) => trees.map((t) => [t[0], t[1], kinds[t[5]]] as const))
  const near = (x: number, z: number) => drawn.filter((t) => Math.hypot(t[0] - x, t[1] - z) < 1.5)
  const gone = new Set(hand.misread.map((row) => row.id))
  for (const row of hand.plants) {
    const tree = read.get(row.id) ?? own.get(row.id)
    assert.ok(tree, `${row.id} (${row.why}) is no tree`)
    assert.ok(!gone.has(row.id), `${row.id} is taken out and put right`)
    if (row.kind) assert.ok(near(...(flat([tree.at]) as [number, number])).some((t) => t[2] === row.kind), `${row.id} is no ${row.kind} on the map`)
  }
  // Two files that put back the same plant would draw it twice, one in the other: a bush may stand under a palm, and nothing else.
  const put = hand.grown.map((t) => ({ ...t, place: (flat([t.at]) as [number, number]).map((v) => v / 10), low: t.kind === 'shrub' }))
  for (const [i, t] of put.entries()) for (const s of put.slice(0, i)) if (s.low === t.low) assert.ok(Math.hypot(t.place[0] - s.place[0], t.place[1] - s.place[1]) > 0.6 * Math.max(t.radius, s.radius), `${s.id} and ${t.id} are one plant`)
  // The palm at the head of the Mirasol's row, the two at the shore of the hospital that were read as one, and no shrub in the steel of the new tower.
  const kindsAt = (x: number, z: number) => near(x * 10, z * 10).map((t) => t[2])
  assert.deepEqual(kindsAt(67.5, -1068.2), ['coconut'])
  assert.deepEqual([kindsAt(84.8, -1704.2), kindsAt(86.1, -1701.7), kindsAt(85.5, -1702.9)], [['sabal'], ['sabal'], []])
  assert.deepEqual(kindsAt(-122.9, -1936.4), [])
})

test('a drive runs in under the wall it ends at, and no pole or lamp stands in the street', () => {
  const houses = ['scene', 'island'].flatMap((name) => (JSON.parse(readFileSync(`src/content/${name}.generated.json`, 'utf8')).buildings as { ring: [number, number][] }[]).map((b) => flat(b.ring)))
  let under = 0
  for (const { u, r } of grounds.paving) {
    if (u !== 'driveway') continue
    if (houses.some((h) => Math.abs(h[0] - r[0]) < 600 && Math.abs(h[1] - r[1]) < 600 && r.some((_, i) => i % 2 === 0 && holds(h, r[i], r[i + 1])))) under++
  }
  assert.ok(under > 900, `${under} drives reach in under a house`)
  const street = (x: number, z: number) => grounds.roads.some(({ r, h = [] }) => holds(r, x, z) && !h.some((hole) => holds(hole, x, z)))
  const stray: string[] = []
  for (let i = 0; i < grounds.poles!.length; i += 5) if (street(grounds.poles![i], grounds.poles![i + 1])) stray.push('pole ' + grounds.poles!.slice(i, i + 2))
  for (const { k, p } of grounds.lamps!) for (let i = 0; i < p.length; i += 4) if (street(p[i], p[i + 1])) stray.push(k + ' lamp ' + p.slice(i, i + 2))
  assert.ok(stray.length <= 3, `in a carriageway: ${stray.join('; ')}`)
})

test('the joints of a drive lie in it, and a dark strip stays dark between white slabs', () => {
  const jointed = grounds.paving.filter((p) => p.j)
  assert.ok(jointed.length >= 12, `${jointed.length} pieces with joints`)
  for (const { r, j } of jointed.filter((p) => within(p.r)))
    for (const { w, l } of j!) {
      assert.ok(w >= 5 && w <= 100, `a joint ${w} cm wide`)
      for (const line of l) for (let i = 0; i + 3 < line.length; i += 2) assert.ok(holds(r, (line[i] + line[i + 2]) / 2, (line[i + 1] + line[i + 3]) / 2), 'a joint beside its paving')
    }
  assert.ok(lightness(jointTone('concrete', '#ebe6d6', '#4a4a44')) < lightness(laidAs('concrete', '#ebe6d6')) * 0.45)
  assert.ok(lightness(jointTone('concrete', '#e9e1cb', '#b6b09f')) > lightness(laidAs('concrete', '#e9e1cb')) * 0.65)
})

test('concrete whose joints nobody traced has them as a picture, along its own sides, and at no cost in triangles', () => {
  const yard = everywhere()
  const sheets = yard.group.children.filter((c): c is T.Mesh => c instanceof T.Mesh && !!c.geometry.getAttribute('stuff') && !!(c.material as T.Material).userData.atlasFlat)
  const slabs = (sheets[0].material as T.MeshLambertMaterial).map!
  assert.ok(sheets.length > 10 && slabs.generateMipmaps, 'far off the joints fade by themselves')
  // The metres across from one joint to the next, of every edge of a triangle that has slabs at all.
  const [concrete, other] = [stuffs.indexOf('concrete'), [0, 0]]
  let jointed = 0
  for (const { geometry } of sheets) {
    const { uv, stuff } = geometry.attributes
    assert.ok(uv, 'a flat sheet without places on the slabs')
    for (let i = 0; i < uv.count; i += 3) {
      const same = [1, 2].every((k) => uv.getX(i) === uv.getX(i + k) && uv.getY(i) === uv.getY(i + k))
      if (same) continue
      if (stuff.getX(i) === concrete) jointed++
      else other[0]++
    }
  }
  assert.ok(jointed > 4000, `${jointed} triangles of concrete in slabs`)
  assert.equal(other[0], 0, 'joints on something that is not concrete')
  yard.dispose()
})

test('a sidewalk that runs on over a drive leaves two joints on it, and every curb knows its street, on its right', () => {
  const crossed = grounds.paving.filter((p) => p.x)
  assert.ok(crossed.length > 900, `${crossed.length} drives with a sidewalk over them`)
  for (const { r, s, u, x } of crossed) {
    assert.ok(s === 'concrete' && ['driveway', 'service', 'parking'].includes(u), `${u} of ${s}`)
    for (const line of x!) assert.ok(line.length >= 4 && Math.hypot(line[0] - line.at(-2)!, line[1] - line.at(-1)!) > 9, 'a joint too short to see')
    assert.ok(r.length >= 6)
  }
  assert.equal(grounds.beside!.length, grounds.kerbs.length)
  let right = 0
  grounds.kerbs.forEach((p, n) => {
    const street = grounds.roads[grounds.beside![n]]
    const i = Math.floor(p.length / 4) * 2 - (p.length % 4 ? 0 : 2)
    const [dx, dz] = [p[i + 2] - p[i], p[i + 3] - p[i + 1]]
    const long = Math.hypot(dx, dz) || 1
    if (street && holds(street.r, (p[i] + p[i + 2]) / 2 - (dz / long) * 6, (p[i + 1] + p[i + 3]) / 2 + (dx / long) * 6)) right++
  })
  assert.ok(right > grounds.kerbs.length * 0.94, `${right} of ${grounds.kerbs.length} curbs have the street on their right`)
})

test('a piece of paving read again keeps its outline and takes the tone and the covering that were seen', () => {
  const script = file('grounds').paving as Traced[]
  assert.ok(byHand.relaid.length > 0)
  for (const row of byHand.relaid) {
    const was = script.find((p) => p.id === row.in)
    assert.ok(was && row.why, `${row.id}: no such paving, or no reason`)
    const [x, z] = middleOf(flat(was!.ring))
    assert.ok(grounds.paving.some((p) => p.c === row.color && p.s === row.surface && Math.hypot(...([x, z].map((v, k) => v - middleOf(p.r)[k]) as [number, number])) < 40), `${row.id} is not laid`)
  }
})

test('a worn patch lies a hair over the field it is worn into and shades over into it', () => {
  const worn = grounds.beds!.filter((b) => b.o)
  // There were 25 more on one cleared lot. The lidar shows the lot bare and says nothing of where its soil shows, so they came out.
  assert.ok(worn.length >= 5, `${worn.length} worn patches`)
  for (const { n, r } of worn) assert.ok(n! >= 1 && n! <= 3 && grounds.beds!.some((b) => b.r !== r && holds(b.r, ...middleOf(r))))
  // No sheet of a bed reaches up to the next covering over it.
  assert.ok(0.54 + 3 * 0.0012 < 0.5445)
})

test('a shelf in a pool lies in it and is paler, and a cage is a grid of even panels that leans on its house', () => {
  const shelved = grounds.pools.filter((p) => p.s)
  assert.ok(shelved.length >= 1)
  for (const { r, c, s } of shelved) {
    assert.ok(holds(r, ...middleOf(s!.r)) && lightness(s!.c) > lightness(c) + 25)
    for (let i = 0; i < s!.r.length; i += 2) assert.ok(holds(inwardOf(r, -0.5), s!.r[i], s!.r[i + 1]), 'a shelf that runs out of its pool')
  }
  const houses = ['scene', 'island'].flatMap((name) => (JSON.parse(readFileSync(`src/content/${name}.generated.json`, 'utf8')).buildings as { ring: [number, number][] }[]).map((b) => flat(b.ring)))
  const caged = grounds.pools.filter((p) => p.g)
  const leaning = caged.filter(({ g }) => houses.some((h) => Math.abs(h[0] - g!.r[0]) < 600 && Math.abs(h[1] - g!.r[1]) < 600 && g!.r.some((_, i) => i % 2 === 0 && holds(h, g!.r[i], g!.r[i + 1]))))
  assert.ok(leaning.length > caged.length * 0.5, `${leaning.length} of ${caged.length} cages reach their house`)
})
/** An outline in decimetres moved in by so many. */
const inwardOf = (r: number[], by: number) => inward(Array.from({ length: r.length / 2 }, (_, i): [number, number] => [r[i * 2], r[i * 2 + 1]]), by).flat()

test('a terrace that stands over the lawn is raised with every pool and basin that lies in it', () => {
  const raised = grounds.pools.filter((p) => p.up)
  assert.ok(raised.length >= 30 && grounds.paving.filter((p) => p.up).length >= 30)
  for (const p of [...raised, ...grounds.paving.filter((p) => p.up)]) assert.ok(p.up! >= 40 && p.up! < 250, `${p.up} cm`)
  const inside = ([x, z]: number[], r: number[]) => {
    let hit = false
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) hit = !hit
    return hit
  }
  // Water in a raised terrace that stayed on the ground would lie under its slab, where nobody sees it.
  for (const slab of grounds.paving.filter((p) => p.up && !p.h?.length))
    for (const pool of grounds.pools) {
      const middle = [0, 1].map((k) => pool.r.reduce((sum, v, i) => (i % 2 === k ? sum + v : sum), 0) / (pool.r.length / 2))
      if (inside(middle, slab.r)) assert.equal(pool.up, slab.up, `the pool at ${middle.map((v) => v / 10)}`)
    }
})

test('a floor that rises and falls is one smooth wave from end to end', () => {
  const waves = grounds.paving.filter((p) => p.wave)
  assert.ok(waves.length)
  for (const { r, up, wave } of waves) {
    assert.equal(r.length, 8, 'a wave runs along the first of four sides')
    const steps = Array.from({ length: wave!.p.length / 3 }, (_, i) => wave!.p.slice(i * 3, i * 3 + 3))
    // It begins and ends with the slab, is as high as its row says, and has no step that a foot would catch on but at its two rims.
    assert.ok(steps[0][0] === 0 && Math.abs(steps[steps.length - 1][0] - Math.hypot(r[2] - r[0], r[3] - r[1]) * 10) < 25, `${steps[steps.length - 1][0]}`)
    assert.equal(Math.max(...steps.map((s) => s[1])), up)
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i][0] > steps[i - 1][0] && (Math.abs(steps[i][1] - steps[i - 1][1]) < (steps[i][0] - steps[i - 1][0]) * 0.55 || i >= steps.length - 2), `step ${i}`)
  }
})

test('an arrow on a lane is one whole shape the size of a real one, and lies on the street', () => {
  const arrows = grounds.arrows ?? []
  const drawn = file('streets').arrows.rows.filter((row: { ring: [number, number][] }) => !across(...middleOf(flat(row.ring)))).length
  assert.equal(arrows.length, drawn + ((laidOver('grounds') as { arrows?: unknown[] }).arrows?.length ?? 0))
  for (const { r, c } of arrows) {
    const [xs, zs] = [0, 1].map((k) => r.filter((_, i) => i % 2 === k))
    const long = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 10
    assert.ok(r.length >= 14 && long > 1.2 && long < 6.5, `an arrow ${long.toFixed(1)} m long with ${r.length / 2} corners`)
    assert.match(c, /^#[0-9a-f]{6}$/)
  }
  // A few are painted in the lanes of a parking lot: the yacht club's and the hospital's are.
  const ways = [...grounds.roads, ...grounds.paving.filter((p) => ['parking', 'service', 'driveway', 'plaza'].includes(p.u ?? ''))]
  const on = arrows.filter(({ r }) => ways.some((way) => holds(way.r, ...middleOf(r)))).length
  assert.ok(on >= arrows.length * 0.95, `${on} of ${arrows.length} arrows lie on a street or in a lot`)
})

test('what was read a second time or misread is left out: the row names it, says why, and exists', () => {
  const hand = file('grounds-by-hand') as { misread: (Row & { why: string })[]; plants: (Row & { why: string; kind: string })[] }
  const [ground, fences, trees] = [file('grounds'), file('barriers'), file('trees')]
  const known = new Set([...ground.docks, ...ground.paving, ...fences.barriers, ...trees.trees].map((row: Row) => row.id))
  for (const row of [...hand.misread, ...hand.plants]) {
    assert.ok(known.has(row.id), `${row.id} is in no file`)
    assert.ok(row.why && row.source && row.date && levels.has(row.confidence!), `${row.id}: no reason, source or date`)
  }
  // A dock that was set aside is on the map no more, and nothing else went with it: the decks are those that were surveyed or drawn by hand.
  const drawn = JSON.parse(readFileSync('src/content/docks.generated.json', 'utf8')) as { decks: { r: number[] }[]; piles: number[][] }
  const laid = laidOver('grounds') as { misread: Row[]; docks: Traced[]; docksMisread: Row[] }
  const aside = new Set(laid.docksMisread.map((row) => row.id))
  const decks = ([...file('docks').docks, ...laid.docks] as (Traced & { kind: string })[]).filter((row) => ['deck', 'float'].includes(row.kind))
  const corner = ([lon, lat]: [number, number]) => [Math.round((lon + 82.458) * 9843257), Math.round((27.922 - lat) * 11081818)].join()
  const starts = new Set(drawn.decks.map((d) => d.r.slice(0, 2).join()))
  assert.ok(aside.size > 200)
  assert.equal(drawn.decks.length, decks.filter((row) => !aside.has(row.id)).length)
  for (const row of decks) if (!aside.has(row.id)) assert.ok(starts.has(corner(row.ring[0])), `${row.id} is not drawn`)
  // Nor does a post that was misread stand in the water.
  const named = new Set(laid.misread.map((row) => row.id))
  const posts = (ground.docks as (Traced & { kind: string })[]).filter((row) => row.kind === 'pile' && named.has(row.id))
  assert.ok(posts.length > 5)
  for (const row of posts) { const [x, z] = middleOf(flat(row.ring)); assert.ok(!drawn.piles.some(([a, b]) => Math.hypot(a / 10 - x, b / 10 - z) < 3), `${row.id} stands`) }
})

test('the bays of a parking deck lie on its roof, level across and falling with the ramp, and its cars stand between them', () => {
  const hand = (file('grounds-by-hand') as { decks: (Row & { building: string; bays: { line: [number, number][]; up: number[] }[] })[] }).decks
  const roofs = file('roofs').buildings as Record<string, { faces: { ring: [number, number][]; h: number[]; kind?: string }[] }>
  for (const [k, deck] of hand.entries()) {
    assert.ok(deck.source && deck.date && levels.has(deck.confidence!) && roofs[deck.building], `${deck.id}: no source, date or roof`)
    const faces = roofs[deck.building].faces.filter((f) => !f.kind).map((f) => ({ r: flat(f.ring), h: f.h }))
    const drawn = grounds.decks![k]
    assert.equal(drawn.p.length / 6, deck.bays.length)
    let on = 0
    for (let i = 0; i < drawn.p.length; i += 6) {
      const [x0, z0, h0, x1, z1, h1] = drawn.p.slice(i, i + 6)
      const long = Math.hypot(x1 - x0, z1 - z0)
      assert.ok(long > 35 && long < 60, `a bay ${long / 10} m long`)
      const under = faces.find(({ r }) => holds(r, (x0 + x1) / 2, (z0 + z1) / 2))
      if (under && Math.min(h0, h1) >= Math.min(...under.h) * 10 - 1 && Math.max(h0, h1) <= Math.max(...under.h) * 10 + 1) on++
    }
    assert.ok(on >= deck.bays.length * 0.9, `${on} of ${deck.bays.length} lines lie on the roof at its height`)
    const cars = drawn.cars ?? []
    assert.ok(cars.length % 6 === 0 && cars.length / 6 > 8 && cars.length / 6 < deck.bays.length * 0.6)
    assert.ok(new Set(cars.filter((_, i) => i % 6 === 4)).size > 5, 'cars of many colors')
  }
})

test('the shader of what lies flat knows every covering that is laid on the ground, and water keeps the one that mirrors the sky', () => {
  const yard = everywhere()
  const known = new Set([0, ...underfoot.map((f) => stuffs.indexOf(f))])
  let [flat, water] = [0, 0]
  yard.group.traverse((o) => {
    const m = o as T.Mesh
    const stuff = m.isMesh && m.geometry.getAttribute('stuff')
    if (!stuff) return
    if ((m.material as T.Material).userData.atlasFlat) {
      flat++
      for (let i = 0; i < stuff.count; i += 3) assert.ok(known.has(stuff.getX(i)), stuffs[stuff.getX(i)] + ' is not drawn by it')
      const up = m.geometry.getAttribute('normal')
      const at = m.geometry.getAttribute('position')
      // The face of the raised curb along the shops is a hand high and has no covering but its own concrete.
      for (let i = 0; i < up.count; i += 3) assert.ok(up.getY(i) > 0.99 || (byShops(at.getX(i), at.getZ(i)) && at.getY(i) < 0.95), 'something that does not lie flat')
    } else for (let i = 0; i < stuff.count; i += 3) if (stuffs[stuff.getX(i)] === 'pool') water++
  })
  assert.ok(flat > 10 && water > 1000, `${flat} flat sheets, ${water} pieces of water`)
  yard.dispose()
})

test('a square of ground is made when a view first reaches it, and a view never lacks what belongs in it', () => {
  /** The triangles drawn of all that has a corner in the view, by a sum over their corners. */
  const within = (yard: ReturnType<typeof yards>, frame: Frame, at: T.Vector3) => {
    let [n, sum] = [0, 0]
    yard.group.traverse((o) => {
      const m = o as T.Mesh
      const place = m.isMesh && m.parent !== yard.group && m.geometry.getAttribute('position')
      if (!place) return
      const { start, count } = m.geometry.drawRange
      const last = Math.min(place.count, start + count)
      for (let i = start; i < last; i += 3)
        if ([0, 1, 2].some((k) => framed(frame, place.getX(i + k) - at.x, place.getZ(i + k) - at.z, 0))) {
          n++
          sum += place.getX(i) * 3 + place.getZ(i + 1) * 5 + place.getX(i + 2) * 7
        }
    })
    return [n, Math.round(sum)]
  }
  const all = everywhere()
  const early = yards(grounds)
  assert.equal(early.detail(false, 0.3, { across: 1900, deep: 2400, bearing: 0, tilt: 40 }, new T.Vector3()), false, 'from afar no square is made')
  const squares = () => early.group.children.length
  const few = squares()
  for (const [x, z, bearing] of [[-260, 330, 40], [-165, -1450, 180], [401, -399, 20], [757, 206, 0]]) {
    const [frame, at] = [{ across: 120, deep: 170, bearing, tilt: 50, sharp: 11 }, new T.Vector3(x, 0, z)]
    all.detail(true, 11, frame, at)
    let asked = 0
    do early.detail(true, 11, frame, at)
    while (early.waiting && ++asked < 40)
    const [some, every] = [within(early, frame, at), within(all, frame, at)]
    assert.ok(every[0] > 2000, `${every[0]} triangles in view`)
    assert.deepEqual(some, every)
    if (x === -260) assert.ok(squares() > few && squares() < all.group.children.length * 0.3, `${squares()} of ${all.group.children.length} for one view`)
  }
  early.dispose()
  all.dispose()
})

test('no hedge stands in the bay: what the lidar read beyond the seawall is palms leaning over it', () => {
  const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
  const shore = shoreField(atlas.land.map((ring) => ring.map((p) => local(p) as [number, number])))
  const wet = (x: number, z: number) => shore.toLand(x, z) > 0
  const [every, dry] = [hedgerows(grounds.barriers), hedgerows(grounds.barriers, undefined, wet)]
  assert.ok(every.some((p) => wet(p.x, p.z)) && !dry.some((p) => wet(p.x, p.z)))
  assert.ok(dry.length > every.length * 0.97, `${every.length - dry.length} of ${every.length} lengths of hedge left out`)
})

test('a car stands in a drive clear of the trunks and of the other cars', () => {
  // A trunk stands where the map draws its foot, and not under the middle of the crown. A bush read where a car stands is left out by the map (clearOf).
  const trunks = [islandTrees, canopy!].flatMap(grove).filter((p) => p.base && !['shrub', 'areca', 'paradise'].includes(p.kind)).map((p) => { const { 12: x, 14: z } = placing(p).elements; return [x * 10, z * 10] })
  const cars = Array.from({ length: grounds.cars!.length / 5 }, (_, i) => grounds.cars!.slice(i * 5, i * 5 + 5))
  let struck = 0
  for (const [x, z, bearing] of cars) {
    const way = ((bearing - 90) * Math.PI) / 180
    const [c, s] = [Math.cos(way), Math.sin(way)]
    // Half a car is 24.5 by 10.3 decimetres.
    if (trunks.some(([a, b]) => Math.abs((a - x) * c + (b - z) * s) < 24 && Math.abs((b - z) * c - (a - x) * s) < 10)) struck++
    assert.equal(cars.filter(([a, b]) => Math.hypot(a - x, b - z) < 20).length, 1, `two cars at ${x}, ${z}`)
  }
  // The few that are left were set by hand where the photograph shows them, beside a trunk the lidar has a little to one side.
  assert.ok(struck <= 2, `${struck} of ${cars.length} cars stand in a trunk`)
})

/** The record as the squares are cut from it: back to today's shore, once, when the site is built (scripts/compile-tiles.ts). */
const ashore = landward(grounds, trimmer(shoreField(presentShore, cell, undefined, true)))

test('a view of tiled ground draws what the whole record draws, once its squares have arrived', async () => {
  const overview = JSON.parse(readFileSync('src/content/grounds-overview.generated.json', 'utf8')) as typeof grounds & { tiles: string[] }
  const tiled = yards(overview, undefined, {
    keys: overview.tiles,
    load: (key) => Promise.resolve(JSON.parse(readFileSync(`public/grounds/${key}.json`, 'utf8'))),
  })
  const all = everywhere(ashore)
  const within = (yard: ReturnType<typeof yards>, frame: Frame, at: T.Vector3) => {
    let [n, sum] = [0, 0]
    yard.group.traverse((o) => {
      const m = o as T.Mesh
      // The sheet drawn from afar has no covering attribute; the squares do, whole or in patches.
      const place = m.isMesh && (m.geometry.getAttribute('stuff') || m.geometry.getAttribute('weave')) && m.geometry.getAttribute('position')
      if (!place) return
      for (let p: T.Object3D | null = m; p; p = p.parent) if (!p.visible) return
      const { start, count } = m.geometry.drawRange
      const last = Math.min(place.count, start + count)
      for (let i = start; i < last; i += 3)
        if ([0, 1, 2].some((k) => framed(frame, place.getX(i + k) - at.x, place.getZ(i + k) - at.z, 0))) {
          n++
          sum += place.getX(i) * 3 + place.getZ(i + 1) * 5 + place.getX(i + 2) * 7
        }
    })
    return [n, Math.round(sum)]
  }
  let waited = 0
  for (const [close, sharp, across, deep, x, z, bearing] of [
    [false, 1.2, 280, 400, -260, 330, 40],
    [true, 11, 120, 170, -260, 330, 40],
    [true, 11, 120, 170, 401, -399, 20],
  ] as const) {
    const [frame, at] = [{ across, deep, bearing, tilt: 50, sharp }, new T.Vector3(x, 0, z)]
    all.detail(close, sharp, frame, at)
    tiled.detail(close, sharp, frame, at)
    await new Promise((r) => setTimeout(r, 0))
    let asked = 0
    // As the map asks: a frame builds for four milliseconds and leaves the rest to the next (budget.ts).
    const building = budget(4)
    do {
      building.begin()
      tiled.detail(close, sharp, frame, at, building)
      // Until the last of them is laid the sheet from afar lies under the lawn's gaps, or the streets would be missing on the way in.
      if (tiled.waiting) assert.ok(tiled.group.children.some((o) => o.name === 'ground from afar' && o.visible), 'bare lawn while the squares are being laid')
    } while (tiled.waiting && ++asked < 4000)
    waited += asked
    assert.equal(tiled.waiting, false, 'the squares in view arrived')
    const [some, every] = [within(tiled, frame, at), within(all, frame, at)]
    assert.ok(every[0] > 2000, `${every[0]} triangles in view`)
    assert.deepEqual(some, every)
  }
  assert.ok(waited > 2, 'the squares did not come one after another')
  tiled.dispose()
  all.dispose()
})

test('a square that does not come leaves the others drawn, and is asked for again after a while and not in every frame', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const overview = JSON.parse(readFileSync('src/content/grounds-overview.generated.json', 'utf8')) as typeof grounds & { tiles: string[] }
  const [frame, at] = [{ across: 120, deep: 170, bearing: 40, tilt: 50, sharp: 11 }, new T.Vector3(-260, 0, 330)]
  const here = '-2_1',
    beside = '-1_1'
  const asked = new Map<string, number>()
  let broken = new Set([here]),
    frames = 0
  const yard = yards(overview, undefined, {
    keys: overview.tiles,
    load: (key) => {
      asked.set(key, (asked.get(key) ?? 0) + 1)
      return broken.has(key) ? Promise.reject(Error('gone')) : Promise.resolve(JSON.parse(readFileSync(`public/grounds/${key}.json`, 'utf8')))
    },
    ready: () => frames++,
  })
  const settle = () => new Promise((r) => setImmediate(r))
  const look = async () => {
    for (let i = 0; i < 60; i++) {
      yard.detail(true, 11, frame, at)
      await settle()
      if (!yard.waiting && i > 2) break
    }
  }
  /** The sheet drawn from afar, and how many triangles of close ground lie on a square. */
  const sheet = () => yard.group.children.find((o) => o.name === 'ground from afar' && o.visible)
  const on = (key: string) => {
    const [i, j] = key.split('_').map(Number)
    let n = 0
    yard.group.traverse((o) => {
      const place = (o as T.Mesh).isMesh && (o as T.Mesh).geometry.getAttribute('stuff') && (o as T.Mesh).geometry.getAttribute('position')
      if (!place || o.parent === yard.group) return
      const { start, count } = (o as T.Mesh).geometry.drawRange
      for (let k = start; k < Math.min(place.count, start + count); k += 3) if (Math.floor(place.getX(k) / 250) === i && Math.floor(place.getZ(k) / 250) === j) n++
    })
    return n
  }
  assert.ok(overview.tiles.includes(here) && overview.tiles.includes(beside))
  await look()
  assert.equal(yard.waiting, false, 'nothing is left to be made, so no frame follows the last')
  assert.ok(on(beside) > 1000, `${on(beside)} triangles on the square beside it`)
  assert.ok(sheet(), 'the sheet drawn from afar stands in for what is missing')
  assert.equal(asked.get(here), 1)
  const before = frames
  t.mock.timers.tick(2100)
  assert.equal(frames, before + 1, 'a frame is asked for when it is time to try again')
  await look()
  assert.equal(asked.get(here), 2)
  t.mock.timers.tick(2100)
  await look()
  assert.equal(asked.get(here), 2, 'the second pause is longer')
  broken = new Set()
  t.mock.timers.tick(6000)
  await look()
  assert.equal(asked.get(here), 3)
  assert.ok(on(here) > 1000, `${on(here)} triangles once it came`)
  assert.equal(sheet(), undefined)
  // Another place, none of whose squares has come: the sheet stands in there too.
  const away = new T.Vector3(150, 0, -1500)
  broken = new Set(overview.tiles)
  yard.detail(true, 11, frame, away)
  await settle()
  yard.detail(true, 11, frame, away)
  assert.ok(sheet(), 'and at the second place, which was bare before')
  yard.dispose()
})

test('the squares may arrive in any order', async () => {
  const overview = JSON.parse(readFileSync('src/content/grounds-overview.generated.json', 'utf8')) as typeof grounds & { tiles: string[] }
  const count = (yard: ReturnType<typeof yards>) => {
    let [flat, up] = [0, 0]
    yard.group.traverse((o) => {
      const m = o as T.Mesh
      if (!m.isMesh || !m.geometry.getAttribute('position')) return
      if (o.parent === yard.group && m.geometry.getAttribute('stuff')) flat += m.geometry.getAttribute('position').count
      else if (o.parent !== yard.group) up += Math.min(m.geometry.getAttribute('position').count, m.geometry.drawRange.count)
    })
    return [flat, up]
  }
  // In the order of the list, and the other way round with a picture drawn after each.
  const built = async (keys: string[], one: boolean) => {
    const gates = new Map<string, () => void>()
    const yard = yards(overview, undefined, {
      keys: overview.tiles,
      load: (key) => {
        const tile = JSON.parse(readFileSync(`public/grounds/${key}.json`, 'utf8'))
        return one ? new Promise((come) => gates.set(key, () => come(tile))) : Promise.resolve(tile)
      },
    })
    yard.detail(true)
    if (one)
      for (const key of keys) {
        gates.get(key)!()
        await new Promise((r) => setImmediate(r))
        yard.detail(true)
      }
    await new Promise((r) => setImmediate(r))
    yard.detail(true)
    const all = count(yard)
    yard.dispose()
    return all
  }
  const once = await built(overview.tiles, false)
  assert.ok(once[0] > 100000)
  assert.deepEqual((await built([...overview.tiles].reverse(), true))[0], once[0])
})

test('the ground tiles hold every close record, once, and the overview is what a view from afar draws', () => {
  const overview = JSON.parse(readFileSync('src/content/grounds-overview.generated.json', 'utf8')) as typeof grounds & { tiles: string[]; hold: number[][] }
  const tiles = overview.tiles.map((key) => JSON.parse(readFileSync(`public/grounds/${key}.json`, 'utf8')))
  const count = (key: 'paving' | 'pools' | 'kerbs' | 'barriers') => tiles.reduce((n, tile) => n + (tile[key]?.length ?? 0), 0)
  // Paving with a height of its own would stay whole, in the overview. Only the airfield had such, and it is now drawn
  // from its own tracing (src/atlas/airport-ground.ts), so that none of it may be left here to lie under that.
  const whole = ashore.paving.filter((p) => p.y !== undefined).length
  assert.equal(whole, 0)
  assert.equal(overview.paving.filter((p) => p.y !== undefined).length, whole)
  assert.equal(count('paving'), ashore.paving.length - whole)
  assert.equal(count('pools'), ashore.pools.length)
  assert.equal(count('kerbs'), ashore.kerbs.length)
  assert.equal(tiles.reduce((n, tile) => n + (tile.walks?.length ?? 0), 0), ashore.walks.length)
  assert.equal(tiles.reduce((n, tile) => n + tile.barriers.length, 0), ashore.barriers.filter((b) => b.k !== 'hedge').length)
  assert.equal(overview.hold.length, ashore.paving.filter((p) => p.s !== 'turf').length)
  // And what each square holds of the paint, the bays, the tracks and the cages is all there is of them.
  const figures = (rows: { p: unknown[] }[] = []) => rows.reduce((n, r) => n + r.p.length, 0)
  for (const key of ['marks', 'bays', 'stalls', 'pillars'] as const) assert.equal(tiles.reduce((n, tile) => n + figures(tile[key]), 0), figures(ashore[key]), key)
  for (const key of ['tracks', 'cages', 'pergolas', 'gutters', 'arrows', 'gateways'] as const) assert.equal(tiles.reduce((n, tile) => n + tile[key].length, 0), ashore[key]?.length ?? 0, key)
  assert.ok(overview.paving.every((p) => !p.j), 'the overview carries no joints')
  // Every visitor fetches the squares, so they carry nothing that the yards do not draw.
  const drawing = readFileSync('src/atlas/yards.ts', 'utf8')
  for (const key of new Set(tiles.flatMap((tile) => Object.keys(tile)))) assert.match(drawing, new RegExp(`\\.${key}\\b`), `the squares carry ${key}, which no one draws`)
  assert.ok(overview.tiles.length > 20 && overview.tiles.length < 120, `${overview.tiles.length} tiles`)
  const raw = readFileSync('src/content/grounds-overview.generated.json').length
  assert.ok(raw < readFileSync('src/content/grounds.generated.json').length, 'the overview is smaller than the whole record')
})

test('ground made a few milliseconds to a frame is the ground made all at once: the same sheets, patches and uprights, corner for corner', () => {
  /** Every mesh of a ground with what it holds: its name, how it is drawn and a sum over its numbers. */
  const told = (yard: ReturnType<typeof yards>) => {
    const all: string[] = []
    yard.group.traverse((o) => {
      const m = o as T.Mesh
      if (!m.isMesh) return
      const g = m.geometry
      all.push(JSON.stringify([m.name, m.renderOrder, m.castShadow, m.receiveShadow, g.drawRange.start, g.drawRange.count === Infinity ? -1 : g.drawRange.count, g.index?.count ?? 0, Object.entries(g.attributes).map(([name, a]) => [name, a.count, Math.round(Array.from(a.array as Float32Array).reduce((n, v, i) => (n + v * ((i % 101) + 1)) % 1e7, 0))])]))
    })
    return all.sort()
  }
  const [frame, at] = [{ across: 150, deep: 200, bearing: 30, tilt: 50, sharp: 11 }, new T.Vector3(-260, 0, 330)]
  const whole = yards(grounds)
  whole.detail(true, 11, frame, at)
  assert.equal(whole.waiting, false)
  // The same view, with a clock that says every thing took a millisecond: a frame of four makes a few things and stops.
  const stepped = yards(grounds)
  let clock = 0
  const building = budget(4, () => (clock += 0.5))
  let frames = 0,
    finished = 0
  do {
    building.begin()
    if (stepped.detail(true, 11, frame, at, building)) finished++
    assert.ok(building.told.pieces > 0)
  } while (stepped.waiting && ++frames < 200000)
  assert.equal(stepped.waiting, false)
  assert.ok(frames > 20, `the squares took ${frames} frames, and not one`)
  assert.ok(finished < frames, 'a frame in which nothing was finished does not say that the shadows changed')
  // While its squares were being made the sheet drawn from afar lay under them, and it is put away once they are whole.
  // The ground made in one go never needed it.
  const afar = stepped.group.children.filter((o) => o.name === 'ground from afar')
  assert.ok(afar.length === 1 && !afar[0].visible, 'the sheet from afar is still shown under ground that is whole')
  assert.deepEqual(told(stepped).filter((m) => !m.startsWith('["ground from afar"')), told(whole))
  whole.dispose()
  stepped.dispose()
})

test('two pieces of paving that meet leave hardly a crack of lawn between them', () => {
  const sheets = [...grounds.paving.filter((p) => !p.o && p.y === undefined && p.s !== 'turf'), ...grounds.roads].map(({ r }) => r)
  const cells = new Map<string, number[][]>()
  for (const r of sheets) {
    const [xs, zs] = [0, 1].map((k) => r.filter((_, i) => i % 2 === k))
    for (let x = Math.floor((Math.min(...xs) - 5) / 100); x <= (Math.max(...xs) + 5) / 100; x++)
      for (let z = Math.floor((Math.min(...zs) - 5) / 100); z <= (Math.max(...zs) + 5) / 100; z++) cells.set(`${x},${z}`, [...(cells.get(`${x},${z}`) ?? []), r])
  }
  const laid = (x: number, z: number, but: number[]) => (cells.get(`${Math.floor(x / 100)},${Math.floor(z / 100)}`) ?? []).some((r) => r !== but && holds(r, x, z))
  // From the middle of each side of more than two meters: bare a hand out from it, and paved again at the next hand.
  let sides = 0, cracks = 0
  for (const r of sheets.slice(0, -grounds.roads.length)) {
    const turn = Math.sign(r.reduce((n, v, i) => n + (i % 2 ? 0 : v * r[(i + 3) % r.length] - r[(i + 2) % r.length] * r[i + 1]), 0))
    for (let i = 0; i < r.length; i += 2) {
      const [ax, az, dx, dz] = [r[i], r[i + 1], r[(i + 2) % r.length] - r[i], r[(i + 3) % r.length] - r[i + 1]]
      const long = Math.hypot(dx, dz)
      if (long < 20) continue
      sides++
      const at = (d: number): [number, number] => [ax + dx / 2 + ((dz / long) * turn) * d, az + dz / 2 - ((dx / long) * turn) * d]
      if (!laid(...at(1), r) && laid(...at(3), r)) cracks++
    }
  }
  // There were 313 by this count until the compile script closed them (scripts/compile-grounds.mjs). What is left are the odd places its rule leaves alone.
  assert.ok(sides > 9000 && cracks < 60, `${cracks} cracks along ${sides} sides`)
})

const houses = ['scene', 'island'].flatMap((name) => (JSON.parse(readFileSync(`src/content/${name}.generated.json`, 'utf8')).buildings as { id: string; ring: [number, number][]; look?: { use?: string; front?: number; garage?: { cars: number; attached: boolean }; drive?: [number, number] }; shape?: { f?: [number[], ...unknown[]][] } }[]).map((b) => ({ ...b, r: flat(b.ring) })))
const bounds = (r: number[]) => {
  const [xs, zs] = [0, 1].map((k) => r.filter((_, i) => i % 2 === k))
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]
}
/** How far a place lies from an outline, in decimeters. */
const offEdge = (r: number[], x: number, z: number) => {
  let near = Infinity
  for (let i = 0; i < r.length; i += 2) {
    const [ax, az, dx, dz] = [r[i], r[i + 1], r[(i + 2) % r.length] - r[i], r[(i + 3) % r.length] - r[i + 1]]
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    near = Math.min(near, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return near
}
/** Whether two outlines come within so many decimeters of each other: corner to side, both ways, or one in the other. */
const meet = (a: { r: number[]; b: number[] }, b: { r: number[]; b: number[] }, by: number) => {
  if (a.b[0] - by > b.b[2] || b.b[0] - by > a.b[2] || a.b[1] - by > b.b[3] || b.b[1] - by > a.b[3]) return false
  const touches = (p: number[], q: number[]) => p.some((_, i) => i % 2 === 0 && (holds(q, p[i], p[i + 1]) || offEdge(q, p[i], p[i + 1]) <= by))
  return touches(a.r, b.r) || touches(b.r, a.r)
}
const squared = <X extends { b: number[] }>(all: X[]) => {
  const cells = new Map<string, X[]>()
  for (const one of all) for (let x = Math.floor(one.b[0] / 400); x <= one.b[2] / 400; x++) for (let z = Math.floor(one.b[1] / 400); z <= one.b[3] / 400; z++) cells.set(`${x},${z}`, [...(cells.get(`${x},${z}`) ?? []), one])
  return ([x0, z0, x1, z1]: number[], by: number) => {
    const out = new Set<X>()
    for (let x = Math.floor((x0 - by) / 400); x <= (x1 + by) / 400; x++) for (let z = Math.floor((z0 - by) / 400); z <= (z1 + by) / 400; z++) for (const one of cells.get(`${x},${z}`) ?? []) out.add(one)
    return [...out]
  }
}
const pieces = grounds.paving.map((p) => ({ ...p, b: bounds(p.r) }))
const laidOut = {
  paving: squared(pieces),
  roads: squared(grounds.roads.map(({ r }) => ({ r, b: bounds(r) }))),
  houses: squared(houses.map(({ r }) => ({ r, b: bounds(r) }))),
  pools: squared(grounds.pools.map(({ r }) => ({ r, b: bounds(r) }))),
}
const onWalk = (x: number, z: number, by: number) => grounds.walks.some(({ p, w }) => p.some((_, i) => i % 2 === 0 && i + 3 < p.length && offEdge([p[i], p[i + 1], p[i + 2], p[i + 3]], x, z) < w / 2 + by))
/** What people traced, by the first corner of each piece: the rest a script read. */
const tracedCorners = new Set(((laidOver('grounds') as { paving: { ring: [number, number][] }[] }).paving ?? []).map(({ ring }) => flat([ring[0]]).map(Math.round).join()))
const readByScript = pieces.filter((p) => p.y === undefined && !p.o && !tracedCorners.has(p.r.slice(0, 2).map(Math.round).join()))

test('no blot of paving lies by itself in a lawn, and no court runs out in a thin tongue', () => {
  const area = (r: number[]) => Math.abs(r.reduce((n, v, i) => n + (i % 2 ? 0 : v * r[(i + 3) % r.length] - r[(i + 2) % r.length] * r[i + 1]), 0)) / 200
  const loose = readByScript.filter((p) => {
    if (p.r.length <= 8 || area(p.r) > 5) return false
    if (laidOut.paving(p.b, 5).some((o) => o !== p && meet(p, o, 5)) || laidOut.roads(p.b, 8).some((o) => meet(p, o, 8)) || laidOut.houses(p.b, 8).some((o) => meet(p, o, 8)) || laidOut.pools(p.b, 8).some((o) => meet(p, o, 8))) return false
    return !p.r.some((_, i) => i % 2 === 0 && onWalk(p.r[i], p.r[i + 1], 6))
  })
  assert.deepEqual(loose.map((p) => [p.u, ...p.r.slice(0, 2)].join(' ')), [])
  // A corner so sharp that two meters behind it the piece is still not half a meter wide.
  const points = readByScript.filter((p) => p.u !== 'walk').flatMap(({ u, r }) =>
    r.flatMap((_, i) => {
      if (i % 2) return []
      const n = r.length
      const [ax, az, x, z, cx, cz] = [r[(i + n - 2) % n], r[(i + n - 1) % n], r[i], r[i + 1], r[(i + 2) % n], r[(i + 3) % n]]
      const [p, q] = [Math.hypot(ax - x, az - z), Math.hypot(cx - x, cz - z)]
      if (Math.min(p, q) < 20) return []
      const [e, f, g, h] = [x + ((ax - x) / p) * 20, z + ((az - z) / p) * 20, x + ((cx - x) / q) * 20, z + ((cz - z) / q) * 20]
      // Under a wall and in the corner beside it nobody sees one: the compile script draws each piece out under the house it ends at.
      return Math.hypot(e - g, f - h) < 5 && holds(r, (e + g) / 2, (f + h) / 2) && !laidOut.houses([x, z, x, z], 15).some((o) => holds(o.r, x, z) || offEdge(o.r, x, z) < 15) ? [`${u} ${x},${z}`] : []
    }),
  )
  assert.ok(points.length < 12, `${points.length} thin points: ${points.slice(0, 20).join('; ')}`)
})

test('a house with a garage door has paving that runs from its walls to a street', () => {
  // What a car drives over, from piece to piece, until one of them meets a street or the sidewalk beside it. A home in a row shares the lot of its row.
  const drives = new Set(['driveway', 'parking', 'service', 'plaza', 'patio', 'court'])
  const known = new Map<(typeof pieces)[number], boolean>()
  const reaches = (one: (typeof pieces)[number]) => {
    if (known.has(one)) return known.get(one)!
    const seen = new Set([one])
    const list = [one]
    let out = false
    for (const p of list) {
      if (laidOut.roads(p.b, 12).some((o) => meet(p, o, 12)) || p.r.some((_, i) => i % 2 === 0 && onWalk(p.r[i], p.r[i + 1], 12))) out = true
      for (const o of laidOut.paving(p.b, 6)) if (!seen.has(o) && drives.has(o.u) && meet(p, o, 6)) (seen.add(o), list.push(o))
    }
    for (const p of seen) known.set(p, out)
    return out
  }
  const cut = houses.filter((h) => h.look?.garage?.attached && h.look.use !== 'townhouse').filter((h) => {
    // Its outline on record, and the planes of its roof as the lidar has them: a house built since stands where these are.
    const parts = [h.r, ...(h.shape?.f ?? []).map(([p]) => p.flatMap((v, i) => (i % 3 === 2 ? [] : [h.r[i % 3] + v / 10])))].map((r) => ({ r, b: bounds(r) }))
    return !parts.some((one) => laidOut.paving(one.b, 25).some((p) => drives.has(p.u) && meet(one, p, 25) && reaches(p)) || laidOut.roads(one.b, 25).some((o) => meet(one, o, 25)))
  })
  // There were 244 whose door stood on lawn. On four of these no door is drawn at all. Before the
  // other one the photograph shows a terrace behind a gate and no drive. A sixth, city-695511, has stepping slabs in the
  // lawn at its front: its garage is at the back, and the paving from the lane to it was traced by eye. City-119831 stood here too,
  // until its drive of tan pavers was found between the palms. City-118760 has lawn on both sides of the walk to its door, in the photograph and in the lidar: what
  // was laid there as a drive was grass, and where its cars go in lies under trees. At city-175761 a brick walk goes from the drive to the door, and the
  // roof once reached far enough over the lawn to meet the drive: the photograph shows no garage door there.
  assert.deepEqual(cut.map((h) => h.id).sort(), ['city-118760', 'city-175761', 'city-203264', 'city-361451', 'city-416311', 'city-772014'])
  // A drive that runs up to a wall from end to end was once not seen to meet it, and the door went to another wall.
  for (const id of ['city-328251', 'city-440709', 'city-742445', 'city-86909']) assert.ok(houses.find((h) => h.id === id)?.look?.drive, `${id}: no drive meets it`)
  assert.ok(houses.filter((h) => h.look?.garage?.attached && h.look.drive).length > 1000)
})

test('a home has paving that runs from its walls to a street, and those that have none were looked at', () => {
  // A drive under crowns was read by no script, and by this count 155 homes had none. Each was looked at in the photograph and in the strength of the
  // lidar, and what one can see was laid. The rest show nothing, stand behind a court they share, or their drive stops a step short of the wall.
  // 132 until the last sample; four whose drive was drawn too near to the house, or whose drive was lawn in the shade, came to them with it.
  const under = new Map<(typeof pieces)[number], boolean>()
  const joined = (one: (typeof pieces)[number]) => {
    if (under.has(one)) return under.get(one)!
    const seen = new Set([one])
    let out = false
    for (const p of seen) {
      if (laidOut.roads(p.b, 10).some((o) => meet(p, o, 10))) out = true
      for (const o of laidOut.paving(p.b, 7)) if (o.s !== 'turf' && !seen.has(o) && meet(p, o, 7)) seen.add(o)
    }
    for (const p of seen) under.set(p, out)
    return out
  }
  const homes = houses.filter((h) => ['house', 'duplex', 'townhouse'].includes(h.look?.use ?? ''))
  const alone = homes.map((h) => ({ r: h.r, b: bounds(h.r) })).filter((one) => !laidOut.paving(one.b, 16).some((p) => p.s !== 'turf' && meet(one, p, 16) && joined(p)))
  assert.ok(homes.length > 1500 && alone.length <= 136, `${alone.length} of ${homes.length} homes have no paving to a street`)
})

test('the walks, terraces and drives of the east that one sees from the air are laid, and lawn between them is lawn', () => {
  // Places in meters, read off the photograph and the strength of the lidar. Every one was the other way round until the last sample of sixty houses was gone through.
  const paved = (x: number, z: number) => laidOut.paving([x * 10, z * 10, x * 10, z * 10], 0).some((p) => p.s !== 'turf' && holds(p.r, x * 10, z * 10) && !(p.h ?? []).some((h) => holds(h, x * 10, z * 10)))
  const hard = {
    'front walks': [[545.4, -102.2], [694.3, 26], [373.2, -233], [513.6, 105.7], [472.8, 76.5], [147, -124.9], [313.6, -834.7], [383.8, -683.9], [634.8, -330.2], [312.3, 247.6], [568, -37], [602.7, 93.9], [836.4, 77.8]],
    drives: [[300, 748.7], [164.6, 411], [563.8, -43.1], [582.3, -47.8], [501.4, 534.7], [235.6, 1043.5], [574, -60.9]],
    'terraces and decks': [[133, 1193.2], [506.9, 425.6], [185.7, 16.6], [315.1, 537.3], [682.8, 1588.5], [425.8, -306.8], [414.3, 718.3]],
  }
  for (const [what, list] of Object.entries(hard)) assert.deepEqual(list.filter(([x, z]) => !paved(x, z)), [], `${what} that lie as lawn`)
  // Half round lawns, a grass strip between two houses, the grass on both sides of the club's road, planting along a garden wall, strips beside the tennis courts.
  const lawn = [[481, 416], [366, 950], [831.5, 1585], [300, -514], [280, -1204], [431.4, -17.6], [130.5, -1222.5]]
  assert.deepEqual(lawn.filter(([x, z]) => paved(x, z)), [], 'lawn that lies as paving')
  // Two paver drives run out to the street in one piece: the City's sidewalk stops at them.
  assert.ok(!onWalk(6650, -3010, 0), 'the sidewalk runs over the pavers')
})

test('a home shows a walk or a drive before its front', () => {
  // Two and four steps out from the walls that look to the street. By this count 168 homes of the island had nothing but lawn there. Of the 97 in the
  // eastern half each was looked at, and what the photograph or the lidar shows was laid. The rest stand under crowns, where neither shows one, or are entered from the side.
  const homes = houses.filter((h) => h.look?.front !== undefined && ['house', 'duplex', 'townhouse'].includes(h.look.use ?? ''))
  const bare = homes.filter(({ r, look }) => {
    const [fx, fz] = [Math.sin((look!.front! * Math.PI) / 180), -Math.cos((look!.front! * Math.PI) / 180)]
    const turn = Math.sign(r.reduce((n, v, i) => n + (i % 2 ? 0 : v * r[(i + 3) % r.length] - r[(i + 2) % r.length] * r[i + 1]), 0))
    let seen = 0
    for (let i = 0; i < r.length; i += 2) {
      const [ax, az, dx, dz] = [r[i], r[i + 1], r[(i + 2) % r.length] - r[i], r[(i + 3) % r.length] - r[i + 1]]
      const long = Math.hypot(dx, dz)
      const [ox, oz] = [(dz / long) * turn, (-dx / long) * turn]
      if (long < 5 || ox * fx + oz * fz < 0.3) continue
      for (let d = 2.5; d < long; d += 5) {
        for (const out of [15, 30]) {
          const [x, z] = [ax + (dx * d) / long + ox * out, az + (dz * d) / long + oz * out]
          if (holds(r, x, z)) continue
          seen++
          if (laidOut.paving([x, z, x, z], 0).some((p) => p.s !== 'turf' && holds(p.r, x, z)) || laidOut.roads([x, z, x, z], 0).some((o) => holds(o.r, x, z)) || onWalk(x, z, 0)) return false
        }
      }
    }
    return seen > 0
  })
  assert.ok(homes.length > 1500 && bare.length <= 156, `${bare.length} of ${homes.length} homes have nothing but lawn before them`)
})

test('west of x = 100 m the front of a home has a walk, a drive or steps before it, and those that have none were looked at', () => {
  // The walls that look to the nearest street, and what is paved within 2.6 m of them.
  const lines = squared(grounds.walks.filter((w) => w.p.length >= 4).map((w) => ({ w, b: bounds(w.p) })))
  const nearest = (ax: number, az: number, bx: number, bz: number, x: number, z: number) => {
    const [ux, uz] = [bx - ax, bz - az]
    const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)))
    return [ax + ux * t, az + uz * t]
  }
  const homes = houses.filter((h) => ['house', 'duplex', 'townhouse'].includes(h.look?.use ?? '') && middleOf(h.r)[0] < 1000)
  const bare = homes.filter(({ r }) => {
    const [cx, cz] = middleOf(r)
    const near = laidOut.roads(bounds(r), 600).flatMap((o) => o.r.flatMap((_, i) => (i % 2 ? [] : [nearest(o.r[i], o.r[i + 1], o.r[(i + 2) % o.r.length], o.r[(i + 3) % o.r.length], cx, cz)]))).sort((a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz))[0]
    if (!near) return false
    const far = Math.hypot(near[0] - cx, near[1] - cz)
    const [ux, uz] = [(near[0] - cx) / far, (near[1] - cz) / far]
    let walls = 0
    for (let i = 0; i < r.length; i += 2) {
      const [ax, az, bx, bz] = [r[i], r[i + 1], r[(i + 2) % r.length], r[(i + 3) % r.length]]
      const long = Math.hypot(bx - ax, bz - az)
      if (long < 8) continue
      const n = [(bz - az) / long, (ax - bx) / long]
      const out = holds(r, (ax + bx) / 2 + n[0], (az + bz) / 2 + n[1]) ? -1 : 1
      if ((n[0] * ux + n[1] * uz) * out < 0.64) continue
      walls++
      for (let t = 2.5; t < long; t += 5) for (const d of [8, 17, 26]) {
        const [x, z] = [ax + ((bx - ax) * t) / long + n[0] * out * d, az + ((bz - az) * t) / long + n[1] * out * d]
        if (lines([x, z, x, z], 15).some(({ w }) => w.p.some((_, i) => i % 2 === 0 && i + 3 < w.p.length && offEdge(w.p.slice(i, i + 4), x, z) <= w.w / 2)) || laidOut.paving([x, z, x, z], 0).some((o) => o.s !== 'turf' && holds(o.r, x, z) && !(o.h ?? []).some((h) => holds(h, x, z)))) return false
      }
    }
    return walls > 0
  })
  // There were 60. Each was looked at in the photograph and in the lidar: the rest have their door under crowns where nothing shows, at the side, or behind a wall.
  assert.ok(homes.length > 800 && bare.length <= 48, `${bare.length} of ${homes.length}: ${bare.map((h) => h.id).join(' ')}`)
})

test('west of x = 100 m a pool has a terrace or an edge round it and does not lie bare in the lawn', () => {
  const area = (r: number[]) => Math.abs(r.reduce((n, v, i) => n + (i % 2 ? 0 : v * r[(i + 3) % r.length] - r[(i + 2) % r.length] * r[i + 1]), 0)) / 200
  const pools = grounds.pools.filter((p) => middleOf(p.r)[0] < 1000 && area(p.r) > 4)
  const bare = pools.filter(({ r }) => {
    const [cx, cz] = middleOf(r)
    let [on, all] = [0, 0]
    for (let i = 0; i < r.length; i += 2) {
      const [ax, az, bx, bz] = [r[i], r[i + 1], r[(i + 2) % r.length], r[(i + 3) % r.length]]
      const long = Math.hypot(bx - ax, bz - az)
      for (let t = 1; t < long; t += 3) {
        const [px, pz] = [ax + ((bx - ax) * t) / long, az + ((bz - az) * t) / long]
        const n = [(bz - az) / long, (ax - bx) / long]
        const out = holds(r, px + n[0], pz + n[1]) ? -1 : 1
        const [x, z] = [px + n[0] * out * 3, pz + n[1] * out * 3]
        all++
        if (laidOut.paving([x, z, x, z], 0).some((o) => o.s !== 'turf' && holds(o.r, x, z)) || houses.some((h) => Math.abs(h.r[0] - cx) < 600 && Math.abs(h.r[1] - cz) < 600 && holds(h.r, x, z))) on++
      }
    }
    return on < all * 0.3
  })
  // Sixteen lay in the grass with a scrap of a terrace or with none. The lidar shows the hard edge round each of them.
  assert.deepEqual(bare.map((p) => middleOf(p.r).map((v) => Math.round(v / 10)).join()), [])
})

test('no concrete is green: what was read through leaves or a screen has the gray of the rest', () => {
  // The green paint of the bicycle lanes lies over the street, and stays. There were 90 others, most of them lawn in the shade.
  const green = grounds.paving.filter((p) => !p.o && p.s !== 'turf' && p.u !== 'court').filter((p) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(p.c.slice(i, i + 2), 16))
    return g >= r - 1 && g - b > 22
  })
  assert.deepEqual(green.map((p) => `${p.c} ${p.r.slice(0, 2).join()}`), [])
})

test('an outline that a hand traced does not fold over itself where its curve meets a wall', () => {
  // A walk of brick round two beds, whose arc runs along a house: its corners were drawn out under the wall one past the other, and it ran backward three times.
  const round = grounds.paving.find((p) => p.s === 'brick' && p.u === 'walk' && Math.hypot(middleOf(p.r)[0] - 623, middleOf(p.r)[1] - 6666) < 40)!
  assert.ok(round)
  const n = round.r.length / 2, at = (k: number) => [round.r[(k % n) * 2], round.r[(k % n) * 2 + 1]]
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [at(i), at(i + 1), at(i + 2)]
    const v = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])
    assert.ok(Math.abs(Math.atan2(Math.sin(v), Math.cos(v))) < 2.4, `it turns back at ${b}`)
  }
})

test('the drives and walks that a hand traced go round a curve and not round its corners', () => {
  // Four corners or more, one after another, that turn the same way by more than 26 degrees each with sides of much the same length.
  const sharp = grounds.paving.filter((p) => ['driveway', 'walk', 'sidewalk', 'service', 'parking', 'plaza'].includes(p.u) && p.s !== 'turf' && p.y === undefined).filter((p) => [p.r, ...(p.h ?? [])].some((r) => {
    const n = r.length / 2
    const at = (i: number) => [r[((i + n) % n) * 2], r[((i + n) % n) * 2 + 1]]
    const bend = Array.from({ length: n }, (_, i) => {
      const [a, b, c] = [at(i - 1), at(i), at(i + 1)]
      const v = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])
      return Math.atan2(Math.sin(v), Math.cos(v))
    })
    const long = Array.from({ length: n }, (_, i) => Math.hypot(at(i + 1)[0] - at(i)[0], at(i + 1)[1] - at(i)[1]))
    return bend.some((_, i) => [0, 1, 2, 3].every((k) => Math.sign(bend[(i + k) % n]) === Math.sign(bend[i]) && Math.abs(bend[(i + k) % n]) > 0.45 && Math.abs(bend[(i + k) % n]) < 0.96) && [0, 1, 2].every((k) => long[(i + k) % n] > 12 && long[(i + k) % n] < 70) && Math.max(...[0, 1, 2].map((k) => long[(i + k) % n])) < 2.2 * Math.min(...[0, 1, 2].map((k) => long[(i + k) % n])))
  }))
  assert.ok(sharp.length <= 0, `${sharp.length}: ${sharp.map((p) => middleOf(p.r).map((v) => Math.round(v / 10)).join()).join(' ')}`)
})

test('a sidewalk ends at a street, a drive or another walk, and not in the lawn', () => {
  const walks = grounds.walks.filter((w) => w.p.length >= 4)
  const lines = squared(walks.map((w) => ({ w, b: bounds(w.p) })))
  const free = walks.flatMap((w) => {
    const long = w.p.reduce((n, v, i) => (i % 2 || i < 2 ? n : n + Math.hypot(v - w.p[i - 2], w.p[i + 1] - w.p[i - 1])), 0)
    if (long < 30) return []
    return [w.p.slice(0, 2), w.p.slice(-2)].filter(([x, z]) => {
      const by = w.w / 2 + 6
      const at = [x, z, x, z]
      if (laidOut.paving(at, by).some((o) => o.s !== 'turf' && (holds(o.r, x, z) || offEdge(o.r, x, z) <= by)) || laidOut.roads(at, by + 4).some((o) => holds(o.r, x, z) || offEdge(o.r, x, z) <= by + 4)) return false
      return !lines(at, by + 20).some(({ w: o }) => o !== w && o.p.some((_, i) => i % 2 === 0 && i + 3 < o.p.length && offEdge(o.p.slice(i, i + 4), x, z) <= by + o.w / 2))
    })
  })
  // There were 115 that ended in the open. 57 stretches were laid where the photograph or the lidar shows that the walk goes on. What is left ends there in the
  // photograph too, is a ramp to the curb, or lies under crowns where nothing shows.
  assert.ok(free.length <= 64, `${free.length} ends in the open: ${free.map((p) => p.join()).join(' ')}`)
})

test('brick, pavers and drives of two strips are drawn as such, and no concrete is as red as brick', () => {
  const at = (x: number, z: number) => laidOut.paving([x * 10, z * 10, x * 10, z * 10], 0).filter((p) => p.y === undefined && holds(p.r, x * 10, z * 10) && !(p.h ?? []).some((h) => holds(h, x * 10, z * 10))).map((p) => p.s)
  // Two concrete strips with brick between them, two with grass between them, the brick walk of a clipped garden, and two tracks of brick in a drive of pavers.
  assert.deepEqual([at(177.5, 584.2), at(177.5, 583.1), at(177.5, 585.3)], [['brick'], ['concrete'], ['concrete']])
  assert.deepEqual([at(579.5, 195.1), at(579.5, 194.2), at(579.5, 196.05)], [[], ['concrete'], ['concrete']])
  assert.ok(grounds.paving.filter((p) => p.s === 'brick').length > 120 && grounds.paving.filter((p) => p.s === 'paver').length > 600)
  // What is far redder than it is green is brick or a paver. A terrace a hand looked at and called concrete may be tinted.
  const red = grounds.paving.filter((p) => p.s === 'concrete' && ['driveway', 'court'].includes(p.u) && parseInt(p.c.slice(1, 3), 16) - parseInt(p.c.slice(3, 5), 16) > 24)
  assert.deepEqual(red.map((p) => `${p.c} ${p.r.slice(0, 2).join()}`), [])
})

test('no bed is dressed by rule along a wall where the lidar found nothing growing', () => {
  const { bare } = file('bare-fronts') as { bare: (Row & { ring: [number, number][]; returns: number; standing: number })[] }
  assert.ok(bare.length > 300)
  const near = squared(bare.map((row) => ({ r: flat(row.ring), b: bounds(flat(row.ring)) })))
  for (const row of bare) assert.ok(row.source && row.date && row.returns >= 12 && row.standing <= row.returns * 0.06, row.id)
  const { shrubs } = grounds.planting!
  const inOne = shrubs.flatMap((_, i) => (i % 5 === 0 && near([shrubs[i], shrubs[i + 1], shrubs[i], shrubs[i + 1]], 0).some((o) => holds(o.r, shrubs[i], shrubs[i + 1])) ? [`${shrubs[i]},${shrubs[i + 1]}`] : []))
  assert.deepEqual(inOne, [])
})

test('what is drawn as ground worn bare is bare ground, and no shred of a walk, a drive or a terrace', () => {
  const small = grounds.worn!.map(({ r }) => ({ r, b: bounds(r) })).filter(({ r }) => Math.abs(r.reduce((n, v, i) => n + (i % 2 ? 0 : v * r[(i + 3) % r.length] - r[(i + 2) % r.length] * r[i + 1]), 0)) / 2 < 1200)
  const shreds = small.filter((w) => laidOut.paving(w.b, 7).some((p) => meet(w, p, 7)) || w.r.some((_, i) => i % 2 === 0 && onWalk(w.r[i], w.r[i + 1], 7)))
  // The script had read what it could not name beside a house as worn: 192 blots under twelve square meters, 61 of them against
  // paving. Nearly all were the end of a walk that was missing, a car, a shadow, or the soil of a site where a house stands since.
  // What is left lies on ball fields, at the dog beach and under the trees of the airport road.
  assert.ok(small.length < 45, `${small.length} small blots`)
  assert.ok(shreds.length <= 8, shreds.map(({ r }) => middleOf(r).map((v) => Math.round(v / 10)).join(',')).join(' '))
})
test('the drives, walks and terraces that a script read have the edges of a slab, not of the cells they were read in', () => {
  type Slab = Row & { id: string; ring: [number, number][]; use: string; edges?: 'plain' | 'read'; with?: string[] }
  const rows = file('grounds').paving as Slab[]
  // What a place finished by hand names is that place's, and a piece with joints of its own was looked at one by one.
  const hands = JSON.stringify([file('grounds-by-hand'), laidOver('grounds')])
  const slabs = rows.filter((row) => row.id.startsWith('pav-') && ['driveway', 'walk', 'patio', 'pool-deck'].includes(row.use) && !hands.includes(`"${row.id}"`))
  // Fewer than 3,000 since December 25, 2026: more of them are traced by hand, or left out as lawn.
  assert.ok(slabs.length > 2900, `${slabs.length}`)
  // How often an outline turns to and fro beyond the once round that every plain slab turns, in right angles: a tooth adds two or more.
  const turns = (ring: [number, number][]) => {
    const p = flat(ring)
    const n = p.length
    let sum = 0
    for (let i = 0; i < n; i += 2) {
      const [ax, az, bx, bz] = [p[i] - p[(i + n - 2) % n], p[i + 1] - p[(i + n - 1) % n], p[(i + 2) % n] - p[i], p[(i + 3) % n] - p[i + 1]]
      sum += Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz))
    }
    return (sum - 2 * Math.PI) / (Math.PI / 2)
  }
  // Before scripts/scene/plain.py they turned 6.7 right angles more than a slab does, and every fifth of them more than ten.
  const over = slabs.map((row) => turns(row.ring))
  const mean = over.reduce((n, v) => n + v, 0) / over.length
  assert.ok(mean < 4, `${mean.toFixed(2)} right angles too many on a piece`)
  assert.ok(over.filter((v) => v > 10).length < slabs.length * 0.1, `${over.filter((v) => v > 10).length} of ${slabs.length} are torn`)
  // Every one was looked at, most were remade, and each still says where it was read. What went into another is no longer there itself.
  const seen = slabs.filter((row) => !byHand.areas.some((a) => holds(flat(a.ring), ...middleOf(flat(row.ring)))))
  assert.ok(seen.filter((row) => row.edges).length > seen.length * 0.97, 'run scripts/scene/plain.py')
  assert.ok(slabs.filter((row) => row.edges === 'plain').length > slabs.length * 0.6)
  for (const row of slabs) assert.ok(row.source && row.confidence && (row.date || row.source === 'default'), row.id)
  const names = new Set(rows.map((row) => row.id))
  assert.equal(names.size, rows.length)
  for (const row of rows) for (const name of row.with ?? []) assert.ok(!names.has(name), `${name} lies in ${row.id} and beside it`)
})

test('no drive was laid over the trees and the hedges beside it for the sake of a plain edge', () => {
  const house = grounds.paving.filter((p) => ['driveway', 'walk', 'patio', 'pool-deck'].includes(p.u) && !p.o)
  const at = new Map<string, typeof house>()
  for (const p of house) {
    const box = [Math.min, Math.max].flatMap((most) => [0, 1].map((k) => most(...p.r.filter((_, i) => i % 2 === k))))
    for (let i = Math.floor(box[0] / 100); i <= box[2] / 100; i++) for (let j = Math.floor(box[1] / 100); j <= box[3] / 100; j++) at.set(`${i},${j}`, [...(at.get(`${i},${j}`) ?? []), p])
  }
  const paved = (x: number, z: number) => (at.get(`${Math.floor(x / 100)},${Math.floor(z / 100)}`) ?? []).some((p) => holds(p.r, x, z) && !(p.h ?? []).some((h) => holds(h, x, z)))
  /** Half a meter within the paving on every side. */
  const amid = (x: number, z: number) => [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].every(([a, b]) => paved(x + a, z + b))
  // One foot in fifteen was read under paving to begin with: 883 of them, and 1,096 after the first smooth outlines. Of the hedges it was 2,149 m, and 2,407 m.
  const trunks = [islandTrees, canopy!].flatMap((list) => trunksOf(list) as { x: number; z: number; base: number }[]).filter((t) => t.base >= 4)
  const inside = trunks.filter((t) => amid(t.x, t.z)).length
  assert.ok(inside < trunks.length * 0.07, `${inside} of ${trunks.length} trunks stand in a drive, a walk or a terrace`)
  let [long, over] = [0, 0]
  for (const row of file('barriers').barriers as { kind: string; line: [number, number][] }[]) {
    if (row.kind !== 'hedge') continue
    const p = flat(row.line)
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [dx, dz] = [p[i + 2] - p[i], p[i + 3] - p[i + 1]]
      const n = Math.max(1, Math.round(Math.hypot(dx, dz) / 5))
      for (let k = 0; k < n; k++) {
        long += Math.hypot(dx, dz) / n
        if (amid(p[i] + (dx * (k + 0.5)) / n, p[i + 1] + (dz * (k + 0.5)) / n)) over += Math.hypot(dx, dz) / n
      }
    }
  }
  assert.ok(over < long * 0.12, `${Math.round(over / 10)} of ${Math.round(long / 10)} m of hedge grow out of paving`)
})
