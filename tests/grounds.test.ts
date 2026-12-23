// What lies on, stands on and grows out of the ground today: streets, curbs, drives, pools,
// fences, lawns, cars, lamps and lines (src/atlas/yards.ts, cars.ts, poles.ts), and the water.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as T from 'three'
import { grounds } from '../src/content/grounds'
import { standCar } from '../src/atlas/cars'
import { headsOf, poles } from '../src/atlas/poles'
import { baySurface, seen, tones } from '../src/atlas/water'
import { hedgerows, inward, laidAs, lawnTones, poolTone, posts, yards } from '../src/atlas/yards'

const file = (name: string) => JSON.parse(readFileSync(`data/scene/${name}-2026.json`, 'utf8'))
const levels = new Set(['measured', 'estimated', 'interpreted'])
type Row = { id?: string; source?: string; date?: string; confidence?: string }
const lightness = (hex: string) => [1, 3, 5].reduce((n, i, k) => n + parseInt(hex.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0)

test('everything on the ground says where it was read, when and how surely, and a default never passes for a reading', () => {
  const [ground, streets, fences] = [file('grounds'), file('streets'), file('barriers')]
  const lists: [string, Row[], Row][] = [
    ...['pools', 'paving', 'stalls', 'docks', 'lawns'].map((k) => [k, ground[k], {}] as [string, Row[], Row]),
    ...['roads', 'kerbs', 'sidewalks', 'paths', 'paint', 'stops'].map((k) => [k, streets[k].rows, streets[k]] as [string, Row[], Row]),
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
  const yard = yards(grounds)
  const lying = yard.group.children.filter((c): c is T.Mesh => c instanceof T.Mesh)
  assert.ok(lying.length > 20, `${lying.length} squares`)
  let triangles = 0
  for (const mesh of lying) {
    const { position, normal } = mesh.geometry.attributes
    triangles += position.count / 3
    for (let i = 0; i < position.count; i++) {
      assert.ok(position.getY(i) > 0.3 && position.getY(i) < 0.9, `something lies at ${position.getY(i)}`)
      assert.ok(normal.getY(i) > -0.02, `a sheet faces down at ${[0, 1, 2].map((k) => position.getComponent(i, k).toFixed(3))}, stuff ${mesh.geometry.attributes.stuff.getX(i)}`)
    }
  }
  assert.ok(triangles < 420000, `${triangles} triangles on the ground`)
  // What stands up from it is drawn only close to, and says when that changes.
  const upright = yard.group.children.filter((c) => c instanceof T.Group)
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
    assert.ok(lightness(hex) >= 80 && lightness(hex) <= 180, hex)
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
  const inside = (x: number, z: number, r: number[]) => {
    let odd = false
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) odd = !odd
    return odd
  }
  let out = 0
  for (let i = 0; i < cars.length; i += 5) if (!kept.some((p) => inside(cars[i], cars[i + 1], p.r))) out++
  assert.equal(out, 0, `${out} cars stand on the grass`)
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
  const { today, stain } = (bay.mesh.material as T.ShaderMaterial).uniforms
  const plain = () => stain.value.every((v: T.Vector3) => v.x === 1 && v.y === 1 && v.z === 1)
  assert.ok(today.value === 0 && plain())
  bay.today(true)
  assert.ok(today.value === 1 && !plain())
  bay.today(false)
  assert.ok(today.value === 0 && plain())
  // No part of today's water is turquoise: that is a color with little red and much green.
  for (const hex of Object.values(seen)) {
    const c = new T.Color(hex).getHSL({ h: 0, s: 0, l: 0 }, T.SRGBColorSpace)
    assert.ok(c.s < 0.6 && c.l < 0.35, hex)
  }
  assert.equal(tones.shallow, '#63c4b4')
  bay.dispose()
})
