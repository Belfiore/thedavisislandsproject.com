// What the lidar found standing on a roof and what of it is drawn: a machine is not as long as a car, a dormer is no box on a slope,
// and the chimneys that the photograph shows are there.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
// @ts-expect-error: a plain ES module without types
import { standing } from '../scripts/standing.mjs'
import { local, type Point } from '../src/atlas/geo'
import { unitKinds } from '../src/atlas/street/roof'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings } from '../src/content/scene'

type Unit = [x: number, z: number, long: number, wide: number, turn: number, base: number, top: number, kind: number]
const kept = (units: Unit[], planes: number[][], use?: string) => standing(units, planes, use) as Unit[]
const flat = [0, 0, 400, 2000, 0, 400, 2000, 2000, 400, 0, 2000, 400], slope = [0, 0, 400, 2000, 0, 400, 2000, 2000, 1200, 0, 2000, 1200]
const [plant, chimney, vent, other] = ['plant', 'chimney', 'vent', 'other'].map((k) => unitKinds.indexOf(k as (typeof unitKinds)[number]))
const box = (long: number, wide: number, kind: number): Unit => [1000, 1000, long, wide, 0, 400, 520, kind]

test('the top of a wall and a step between two roofs are no machines', () => {
  assert.equal(kept([box(630, 60, plant)], [flat]).length, 0)
  assert.equal(kept([box(180, 90, plant)], [flat]).length, 1)
  // A chiller of a big building is as wide as it is long, or nearly.
  assert.equal(kept([box(620, 240, plant)], [flat]).length, 1)
})

test('nothing without a name stands on a slope, and no machine longer than three meters', () => {
  assert.equal(kept([box(380, 280, other), box(380, 280, plant)], [slope]).length, 0)
  assert.equal(kept([box(380, 280, other), box(380, 280, plant)], [flat]).length, 2)
  assert.equal(kept([box(90, 60, chimney), box(20, 20, vent)], [slope]).length, 2)
  assert.equal(kept([box(420, 60, chimney)], [slope]).length, 0)
  // A sliver as tall as a chimney is one side of it, and a low one the top of a wall.
  assert.deepEqual(kept([[1000, 1000, 90, 30, 0, 400, 540, chimney], [1000, 1000, 90, 30, 0, 400, 460, chimney]], [slope]).map((u) => [u[2], u[3]]), [[90, 60]])
})

test('the cars on the deck of a garage are not drawn on it for good', () => {
  assert.equal(kept([[1000, 1000, 460, 180, 0, 400, 560, plant]], [flat], 'garage').length, 0)
  assert.equal(kept([[1000, 1000, 460, 180, 0, 400, 560, plant]], [flat], 'office').length, 1)
})

test('no house of the island has a machine the size of a car on its slope, nor one that is a wall', () => {
  const homes = ['house', 'duplex', 'townhouse']
  const wrong: string[] = []
  for (const b of [...sceneBuildings, ...islandBuildings]) {
    if (!homes.includes(b.look?.use ?? '')) continue
    for (const [x, z, long, wide, , , , kind] of b.shape?.u ?? []) if ((kind === plant || kind === other) && long > 300 && (wide < 70 || kind === other)) wrong.push(`${b.id} at ${x}, ${z}: ${long} by ${wide}`)
  }
  assert.deepEqual(wrong, [])
})

test('every unit written down by hand is on its roof', () => {
  const { roofs } = JSON.parse(readFileSync('data/scene/places/left-coverings.json', 'utf8')) as { roofs: { also: { id: string; more?: { at: Point; kind: string }[] }[] } }
  const all = new Map([...sceneBuildings, ...islandBuildings].map((b) => [b.id, b]))
  for (const row of roofs.also) for (const { at, kind } of row.more ?? []) {
    const b = all.get(row.id)!, [ox, oz] = local(b.ring[0] as Point), [x, z] = local(at)
    assert.ok(b.shape!.u!.some((u) => unitKinds[u[7]] === kind && Math.hypot(ox + u[0] / 100 - x, oz + u[1] / 100 - z) < 0.05), `${row.id}: ${kind}`)
  }
})

test('a pergola seen open is open: bars, and no roof under them', () => {
  type Hand = { faces?: { ring: Point[]; h: number[]; kind?: string }[] }
  const { roofs } = JSON.parse(readFileSync('data/scene/places/left-coverings.json', 'utf8')) as { roofs: { buildings: Record<string, Hand> } }
  const all = new Map([...sceneBuildings, ...islandBuildings].map((b) => [b.id, b]))
  let open = 0
  for (const [id, { faces }] of Object.entries(roofs.buildings)) for (const { ring, h, kind } of faces ?? []) {
    if (kind !== 'pergola') continue
    const b = all.get(id)!, [ox, oz] = local(b.ring[0] as Point), at = ring.map((p) => local(p))
    const [x, z] = [0, 1].map((k) => at.reduce((s, p) => s + p[k], 0) / at.length)
    assert.ok(b.shape!.bars?.length, id)
    for (const [r] of b.shape!.f) {
      let hit = false
      for (let i = 0, j = r.length - 3; i < r.length; j = i, i += 3) {
        const [ax, az, bx, bz] = [ox + r[i] / 100, oz + r[i + 1] / 100, ox + r[j] / 100, oz + r[j + 1] / 100]
        if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit
      }
      assert.ok(!hit || Math.min(...r.filter((_, i) => i % 3 === 2)) / 100 > h[0] + 1, `${id}: a roof lies in the pergola`)
    }
    open++
  }
  assert.ok(open >= 8, `${open} pergolas`)
})
