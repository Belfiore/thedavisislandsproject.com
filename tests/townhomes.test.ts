// The gardens and the open courts of the eight townhomes of 1997 (src/atlas/street/townhomes.ts, data/scene/places/townhomes.json).
// That the row stands on its outlines, with its doors and garages, is held in rows.test.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import place from '../data/scene/places/townhomes.json'
import { local } from '../src/atlas/geo'
import type { Face, Model } from '../src/atlas/street/parts'
import { dress } from '../src/atlas/street/surround'
import { models, rowPoint, townhomes } from '../src/atlas/street/townhomes'
import { sceneBuildings } from '../src/content/scene'

const first = sceneBuildings.find((b) => b.id === townhomes[0])!
const model: Model = []
{
  const { wall, deck, slope, rim } = dress(first)
  models[first.id](model, 1, { wall, deck, tile: slope, trim: rim }, first)
}
const corners = ([, ...at]: Face) => at.filter((p) => p !== undefined)
/** A place of the scene on the row's own axes: along it from the north, out toward the street, and over the lawn. */
const back = (p: readonly number[]) => {
  const [o, u, v] = [rowPoint(0, 0, 0), rowPoint(1, 0, 0), rowPoint(0, 1, 0)]
  const d = [p[0] - o[0], p[2] - o[2]]
  return [d[0] * (u[0] - o[0]) + d[1] * (u[2] - o[2]), d[0] * (v[0] - o[0]) + d[1] * (v[2] - o[2]), p[1] - o[1]]
}
const faces = (name: string) => model.find((p) => p.name.endsWith(name))!.faces.map((f) => ({ color: f[0], at: corners(f).map(back) }))
const shrubs = place.grounds.grown.map((row) => {
  const [x, z] = local(row.at as [number, number])
  const [u, v] = back([x, 0, z])
  return { ...row, u, v }
})
const light = (hex: string) => [1, 3, 5].reduce((n, i) => n + parseInt(hex.slice(i, i + 2), 16), 0) / 3

test('every walled bed before the doors is planted but the brown one before the sixth home, and nothing grows through a wall', () => {
  const front = shrubs.filter((s) => s.kind === 'shrub' && s.v > -0.2 && s.v < 6)
  for (const [l, r, least] of [[0, 2.9, 4], [4.7, 9.8, 4], [11.3, 16.4, 8], [18, 22.8, 7], [24.3, 29.4, 4], [31, 35.8, 5], [37.3, 42.3, 3], [44, 49.6, 7], [51.2, 54, 3]]) {
    const own = front.filter((s) => s.u > l && s.u < r)
    assert.ok(own.length >= least, `${own.length} shrubs between ${l} and ${r}`)
  }
  // The low walls end 4.1 m before the front. Only the round crown before the fourth and the fifth home reaches over them.
  for (const s of front) if (s.height < 4) assert.ok(s.v + s.radius * 0.8 < 4.1, `${s.id} grows through the wall`)
  assert.equal(new Set(place.grounds.grown.map((s) => s.id)).size, place.grounds.grown.length)
  // What the photograph shows dark green is no longer drawn in the pale tone the classifier gave it.
  const crown = place.grounds.plants.find((p) => p.id === 'tre-5330--5366')!
  assert.ok(light(crown.tone) < 90)
})

test('paving leads right through from the public sidewalk to the doors', () => {
  const garden = faces('front garden')
  // No gap at the foot of the walks: a flat strip lies along the whole front from the beds to the sidewalk.
  assert.ok(garden.some(({ at }) => at.every((p) => Math.abs(p[2] - 0.045) < 0.01) && Math.max(...at.map((p) => p[0])) - Math.min(...at.map((p) => p[0])) > 53))
})

test('the open courts are furnished and lighter than the walls of a well', () => {
  const court = faces('balconies and courts')
  const on = (l: number, r: number, low: number, high: number) => court.filter(({ at }) => at.every((p) => p[0] > l && p[0] < r && p[1] > -18.1 && p[1] < -15 && p[2] >= low && p[2] < high))
  // The third, the fifth and the seventh have their tables and seats, all within their own walls and under them.
  for (const [l, r] of [[15.4, 20.2], [28.4, 33.2], [41.4, 46.2]]) assert.ok(on(l, r, 1.29, 2.2).length > 15, `nothing stands in the court from ${l} to ${r}`)
  for (const [l, r] of [[1.75, 7.2], [7.2, 12], [15.5, 20.3], [28.55, 33.25], [41.5, 46.25]]) {
    const floor = court.filter(({ at }) => at.every((p) => Math.abs(p[2] - 1.28) < 0.011 && p[0] > l - 0.02 && p[0] < r + 0.02))
    assert.ok(floor.length && floor.every(({ color }) => light(color) > 140), `the floor from ${l} to ${r} is dark: ${floor.map((f) => f.color)}`)
  }
})
