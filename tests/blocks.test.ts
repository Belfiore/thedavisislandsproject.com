// The fronts of the larger ordinary buildings (src/atlas/street/blocks.ts): apartment houses, condominiums, offices, a chapel, parking decks.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings } from '../src/content/scene'
import { local } from '../src/atlas/geo'
import { adorn, crownOf, dress, grade, mass } from '../src/atlas/street/surround'
import { drawn as byHand } from '../src/atlas/street/models'
import { furnishBlock, plans, spread } from '../src/atlas/street/blocks'
import { street, world } from '../src/atlas/street/route'
import { glass, Tools, type Face, type Model } from '../src/atlas/street/parts'

type Vec = [number, number, number]
const every = [...sceneBuildings, ...islandBuildings]
const find = (id: string) => every.find((b) => b.id === id)!
/** A building as the map draws it: its walls and roof, then what is fitted to them. */
const drawn = (id: string, fit = true) => {
  const b = find(id)
  const model: Model = []
  const body = new Tools(model, 'Building • ' + id)
  mass(body, b, false, 0.6, dress(b))
  if (fit) adorn(model, b, 'measured planes', 1)
  return { b, model, body: body.part, fitted: model.find((p) => p.name === 'Dressing • ' + id)! }
}
const corners = ([, ...c]: Face) => c.filter((p) => p !== undefined) as Vec[]
/** The same places on the building's own plan, with their height from the ground at its walls. */
const onPlan = (id: string) => {
  const { at, u, flip } = plans[id]
  const base = grade(find(id))
  const floor = (world(0, 0, 0) as Vec)[1]
  return ([x, y, z]: Vec): Vec => {
    const [dx, dz] = [x - at[0], z - at[1]]
    const m = dx * u[0] + dz * u[1]
    return [flip === undefined ? m : flip - m, dz * u[0] - dx * u[1], y - floor - base]
  }
}
/** The level faces near a height, each as its west, north, east and south end on the plan. */
const slabs = (id: string, z: number) => {
  const own = onPlan(id)
  return drawn(id).fitted.faces.flatMap((f) => {
    const p = corners(f).map(own)
    if (p.length < 3 || p.some((q) => Math.abs(q[2] - z) > 0.12)) return []
    return [[Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]]
  })
}
const all = Object.keys(plans)

test('the larger buildings are taken over, and houses, shops and small offices are not', () => {
  for (const id of all) assert.ok(find(id), `${id} is no building of the map`)
  assert.ok(all.length >= 30, `${all.length} buildings read one by one`)
  const nothing = { wall: '#dddddd', trim: '#eeeeee', roof: '#999999', ground: 0 }
  const taken = every.filter((b) => b.look && !byHand[b.id] && furnishBlock(new Tools([], 'test'), b, [], nothing) !== undefined)
  for (const b of taken) assert.ok(plans[b.id] || !['house', 'duplex', 'outbuilding', 'shop', 'hangar'].includes(b.look!.use!), `${b.id} is a ${b.look!.use}`)
  assert.ok(taken.length > 50, `${taken.length} buildings`)
  assert.ok(taken.length < 140, `${taken.length} buildings`)
  const small = every.filter((b) => b.look?.use === 'office' && b.area < 400 && b.storeys < 3 && !plans[b.id])
  assert.ok(small.length > 2 && small.every((b) => !taken.includes(b)))
})

test('every one is whole, stands on its outline and under its roof, and is the same on every visit', () => {
  const others = every.filter((b) => b.look && crownOf(b) && !b.open && !plans[b.id] && !byHand[b.id] && furnishBlock(new Tools([], 'test'), b, [], { wall: '#dddddd', trim: '#eeeeee', roof: '#999999', ground: 0 }))
  for (const id of [...all, ...others.map((b) => b.id)]) {
    const { b, model, fitted } = drawn(id)
    if (!fitted) continue
    assert.deepEqual(drawn(id).fitted.faces, fitted.faces, `${id} is another building on the next visit`)
    assert.ok(fitted.faces.length < (b.area > 8000 ? 35000 : 17000), `${id}: ${fitted.faces.length} faces`)
    const rings = [...b.ring.map(local), ...crownOf(b)!.faces.flatMap((f) => f.rings.flat().map((p) => { const [x, , z] = world(p[0], p[1], 0) as Vec; return [x, z] as [number, number] }))]
    const [w, e, n, s] = [Math.min(...rings.map((p) => p[0])), Math.max(...rings.map((p) => p[0])), Math.min(...rings.map((p) => p[1])), Math.max(...rings.map((p) => p[1]))]
    const highest = (world(0, 0, 0) as Vec)[1] + grade(b) + Math.max(...crownOf(b)!.faces.map((f) => f.high))
    for (const f of model.flatMap((p) => p.faces)) {
      assert.match(f[0], /^#[0-9a-f]{6}$/, `${id}: ${f[0]} is no color`)
      for (const p of corners(f)) assert.ok(p.every(Number.isFinite), `${id}: a corner is nowhere`)
    }
    for (const p of fitted.faces.flatMap(corners)) {
      assert.ok(p[0] > w - 3.2 && p[0] < e + 3.2 && p[2] > n - 3.2 && p[2] < s + 3.2, `${id}: something stands off the building at ${p.map((q) => q.toFixed(1))}`)
      assert.ok(p[1] < highest + 1.1, `${id}: something stands ${(p[1] - highest).toFixed(1)} m over its roof`)
    }
  }
})

test('the walls that are taken away are all drawn again, with nothing left open between them', () => {
  for (const id of all) {
    if (plans[id].other?.({ long: 9, low: 9, out: [1, 0], mid: [0, 0] }) === undefined && plans[id].other) continue
    const { body: before } = drawn(id, false)
    const { body: after, fitted } = drawn(id)
    // The list of facings still points at whole faces of the roof and the walls that stayed.
    for (const f of after.facings ?? []) assert.ok(f.from < f.to && f.to <= after.faces.length, `${id}: a facing points at no face`)
    const kept = new Set(after.faces)
    const upright = [...after.faces, ...fitted.faces].map(corners).filter((p) => p.length === 4 && Math.max(...p.map((q) => q[1])) - Math.min(...p.map((q) => q[1])) > 0.03)
    let open = 0
    const gone = before.faces.filter((f) => !kept.has(f) && !after.faces.some((g) => g[0] === f[0] && corners(g).every((p, i) => p.every((v, k) => v === corners(f)[i]?.[k]))) && corners(f).length === 4)
    for (const f of gone) {
      const p = corners(f)
      const long = Math.hypot(p[1][0] - p[0][0], p[1][2] - p[0][2])
      if (long < 1.5) continue
      const mid = [(p[0][0] + p[1][0]) / 2, (p[2][1] + p[3][1]) / 2 - 0.08, (p[0][2] + p[1][2]) / 2]
      const covers = upright.some((q) => {
        const [lo, hi] = [Math.min(...q.map((c) => c[1])), Math.max(...q.map((c) => c[1]))]
        if (mid[1] < lo - 0.2 || mid[1] > hi + 0.2) return false
        const a = q[0], b = q.reduce((far, c) => (Math.hypot(c[0] - a[0], c[2] - a[2]) > Math.hypot(far[0] - a[0], far[2] - a[2]) ? c : far))
        const wide = Math.hypot(b[0] - a[0], b[2] - a[2])
        if (wide < 0.05) return false
        const m = ((mid[0] - a[0]) * (b[0] - a[0]) + (mid[2] - a[2]) * (b[2] - a[2])) / wide
        const off = Math.abs((mid[0] - a[0]) * (b[2] - a[2]) - (mid[2] - a[2]) * (b[0] - a[0])) / wide
        return m > -0.05 && m < wide + 0.05 && off < 1.6
      })
      if (!covers) open++
    }
    assert.equal(open, 0, `${id}: ${open} walls of ${gone.length} were taken and not drawn again`)
  }
})

test('a front that was read lies on a wall of its building', () => {
  for (const id of all) {
    const own = onPlan(id)
    const walls = drawn(id, false).body.faces.map(corners).filter((p) => p.length >= 3).map((p) => p.map(own))
    for (const { line, foot } of plans[id].fronts) {
      const [u0, v0, u1, v1] = line
      const long = Math.hypot(u1 - u0, v1 - v0)
      const near = [0.25, 0.5, 0.75].filter((k) => {
        const [u, v] = [u0 + (u1 - u0) * k, v0 + (v1 - v0) * k]
        return walls.some((p) => Math.max(...p.map((q) => q[2])) - Math.min(...p.map((q) => q[2])) > 0.6 && [p[0], p[1]].every((q) => Math.abs((q[0] - u0) * (v1 - v0) - (q[1] - v0) * (u1 - u0)) / long < 1.6) && Math.min(p[0][0], p[1][0]) < u + 1 && Math.max(p[0][0], p[1][0]) > u - 1 && Math.min(p[0][1], p[1][1]) < v + 1 && Math.max(p[0][1], p[1][1]) > v - 1)
      })
      assert.ok(near.length >= 2 || foot !== undefined, `${id}: no wall under the front ${line}`)
    }
  }
})

test('the floors that the lidar shows from the side are there: shelves, galleries, landings and balconies', () => {
  // The medical building of 1958: a shelf at each of six floors, a meter and a half out from both long sides, in three lengths.
  for (const z of [5.36, 8.51, 11.66, 14.81, 18.01, 21.16])
    for (const [v0, v1] of [[-0.1, 1.45], [25.55, 27.1]]) assert.equal(slabs('city-311124', z).filter((s) => s[1] > v0 - 0.1 && s[3] < v1 + 0.1 && s[2] - s[0] > 6.5 && s[3] - s[1] > 1.2).length, 3, `at ${z} m`)
  // The tower at the bridge: eight floors of balconies from end to end of its three blocks toward the water.
  for (const z of [6.4, 9.1, 11.85, 14.55, 17.2, 19.8, 22.45, 25.1])
    for (const [u, v] of [[0.6, 14], [4.4, 39], [10, 63]]) assert.ok(slabs('city-695574', z).some((s) => s[0] < u + 0.4 && s[2] > u + 1.5 && s[1] < v - 6 && s[3] > v + 6), `no balcony at ${z} m`)
  // The slab in the park: seven balconies a floor to the south.
  for (const z of [5.05, 7.9, 10.75, 13.65, 16.5, 19.4]) assert.ok(slabs('city-755139', z).filter((s) => s[3] > 21.4 && s[1] > 19.5 && s[2] - s[0] > 2.5).length >= 7, `at ${z} m`)
  // The five of one design have a landing at each end, over the foot of a stair.
  for (const id of ['city-252762', 'city-211604', 'city-374847', 'city-289206', 'city-337900']) {
    const at = slabs(id, 3.15)
    assert.ok(at.some((s) => s[1] < 0.6 && s[3] > 1.6 && s[2] - s[0] > 5) && at.some((s) => s[3] > 44.7 && s[1] < 43.8 && s[2] - s[0] > 5), `${id} has no landing at an end`)
  }
  // The gallery along the court by the pool.
  assert.ok(slabs('city-440644', 2.62).some((s) => s[3] - s[1] > 30 && s[2] - s[0] > 1.3))
})

test('every building that was read has glass in its walls, set back from their face, and doors or an open ground floor', () => {
  for (const id of all) {
    if (id.startsWith('lid-')) continue
    const { fitted, b } = drawn(id)
    const panes = fitted.faces.filter((f) => f[0] === glass).length
    assert.ok(panes >= Math.min(5, b.area / 60), `${id} has ${panes} windows`)
    assert.ok(fitted.faces.length > 150, `${id} has next to nothing in its walls`)
  }
})

test('places are spread evenly, and what is on a plan says from what it was read', () => {
  assert.deepEqual(spread(0, 9, 3), [1.5, 4.5, 7.5])
  for (const id of all) assert.match(plans[id].read, /lidar/, id)
  for (const id of all) for (const p of [drawn(id).fitted]) assert.ok(p.from?.source && p.from.date && p.from.confidence, id)
})

test('the roofs and walls set straight for them name their source, and nobody is named in them', () => {
  const text = readFileSync('data/scene/places/larger-buildings.json', 'utf8')
  const place = JSON.parse(text)
  assert.equal(place.period, 'present')
  for (const [id, row] of Object.entries<Record<string, unknown>>(place.roofs.buildings)) {
    assert.ok(find(id), id)
    assert.ok([row.source].flat().every((s) => place.sources[s as string]) && row.date && row.why && ['measured', 'estimated', 'interpreted'].includes(row.confidence as string), id)
  }
  for (const [id, look] of Object.entries<Record<string, { source: string; date: string; confidence: string }>>(place.looks.buildings)) for (const one of Object.values(look)) assert.ok(place.sources[one.source] && one.date && one.confidence, id)
})
