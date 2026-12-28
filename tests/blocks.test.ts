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

/** Where the lidar has something higher on a roof than the rule allows for: the steel frame round the machines on the block by the park. */
const frames: Record<string, number> = { 'city-176930': 19.6 }

test('every one is whole, stands on its outline and under its roof, and is the same on every visit', () => {
  const others = every.filter((b) => b.look && crownOf(b) && !b.open && !plans[b.id] && !byHand[b.id] && furnishBlock(new Tools([], 'test'), b, [], { wall: '#dddddd', trim: '#eeeeee', roof: '#999999', ground: 0 }))
  for (const id of [...all, ...others.map((b) => b.id)]) {
    const { b, model, fitted } = drawn(id)
    if (!fitted) continue
    assert.deepEqual(drawn(id).fitted.faces, fitted.faces, `${id} is another building on the next visit`)
    assert.ok(fitted.faces.length < (b.area > 8000 ? 35000 : 17000), `${id}: ${fitted.faces.length} faces`)
    const rings = [...b.ring.map(local), ...crownOf(b)!.faces.flatMap((f) => f.rings.flat().map((p) => { const [x, , z] = world(p[0], p[1], 0) as Vec; return [x, z] as [number, number] }))]
    const [w, e, n, s] = [Math.min(...rings.map((p) => p[0])), Math.max(...rings.map((p) => p[0])), Math.min(...rings.map((p) => p[1])), Math.max(...rings.map((p) => p[1]))]
    const highest = (world(0, 0, 0) as Vec)[1] + grade(b) + Math.max((frames[id] ?? 0) - 1.1, ...crownOf(b)!.faces.map((f) => f.high))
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
    for (const [u, v] of [[0.6, 14], [4.4, 39], [10, 63]]) {
      // Piers stand between the balconies of one home and the next, so the floor is looked for a meter at a time.
      const floor = slabs('city-695574', z).filter((s) => s[0] < u + 0.4 && s[2] > u + 1.5)
      const there = Array.from({ length: 12 }, (_, k) => v - 5.5 + k).filter((q) => floor.some((s) => s[1] < q + 0.3 && s[3] > q - 0.3))
      assert.ok(there.length >= 11, `no balcony at ${z} m by ${v}`)
    }
  // The slab in the park: seven balconies a floor to the south.
  for (const z of [5.05, 7.9, 10.75, 13.65, 16.5, 19.4]) assert.ok(slabs('city-755139', z).filter((s) => s[3] > 21.4 && s[1] > 19.5 && s[2] - s[0] > 2.5).length >= 7, `at ${z} m`)
  // At both its ends an outside stair comes down by a landing.
  const ends = slabs('city-755139', 2.8).filter((s) => s[1] > 19.7 && s[3] < 22.4)
  assert.ok(ends.some((s) => s[0] >= 0 && s[2] < 2.2) && ends.some((s) => s[0] > 55.9 && s[2] < 57.7), 'a landing is missing at an end')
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
    if (id === 'city-742459') {
      // A box with one long window to each of its four sides. On the City's outline two pieces of one side lay on each other
      // and that window was drawn twice, which made five. Its walls were traced again, and each side has its own.
      const middles = fitted.faces.filter((f) => f[0] === glass).map((f) => corners(f)).map((c) => [0, 2].map((k) => c.reduce((n, p) => n + p[k], 0) / c.length))
      assert.equal(middles.length, 4, `${id} has a window to a side`)
      middles.forEach((p, i) => middles.slice(i + 1).forEach((q) => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > 5, `${id} has two windows in one place`)))
    } else assert.ok(panes >= Math.min(5, b.area / 60), `${id} has ${panes} windows`)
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

/** The faces of one part of a building on its own plan, each with its color. */
const partOf = (id: string, name: string) => {
  const own = onPlan(id)
  return (drawn(id).model.find((p) => p.name === `${name} • ${id}`)?.faces ?? []).map((f) => ({ color: f[0], at: corners(f).map(own) }))
}
const span = (at: Vec[], k: number) => [Math.min(...at.map((p) => p[k])), Math.max(...at.map((p) => p[k]))]

test('the towers have what the photographs and the aerial show on them', () => {
  // The tower at the bridge: its stair towers are salmon above the roof, and eight rows of small condensers stand on it.
  const id = 'city-695574'
  const { heads, tops, cars } = plans[id]
  assert.ok(partOf(id, 'Building').some(({ color, at }) => color === heads!.tone && span(at, 2)[1] > 30), 'no salmon tower')
  assert.equal(tops!.flatMap((t) => t.fans ?? []).length, 8)
  assert.ok(tops!.flatMap((t) => t.fans ?? []).every((f) => f.at.length >= 7 && f.at.length <= 11))
  // The cars stand on the parking deck and its ramp, over the street and under the first gallery.
  const stood = partOf(id, 'Cars')
  assert.ok(cars!.length >= 8 && stood.length > 0 && stood.length < 2500, `${stood.length} faces in ${cars!.length} cars`)
  assert.ok(stood.every(({ at }) => span(at, 2)[0] > 1.2 && span(at, 2)[1] < 5.4))
  // The slab in the park: four fins on its roof. The block by the park: a white screen along the street with fins behind it.
  for (const [one, least] of [['city-755139', 4], ['city-176930', 6]] as const) {
    const deck = Math.min(...plans[one].tops!.map((t) => t.z))
    const tall = partOf(one, 'Dressing').filter(({ at }) => span(at, 2)[0] > deck - 0.6 && span(at, 2)[1] - span(at, 2)[0] > 0.55 && Math.hypot(span(at, 0)[1] - span(at, 0)[0], span(at, 1)[1] - span(at, 1)[0]) > 2)
    assert.ok(tall.length >= least, `${one}: ${tall.length} walls stand on its roof`)
  }
  // The back of that screen is a smooth sheet, and takes no grain of shingles.
  const { fitted } = drawn('city-176930')
  const backs = plans['city-176930'].bars!.flatMap((one) => one.slope ?? [])
  assert.ok(backs.length === 4 && backs.every((c) => fitted.finish?.[c] === 'membrane' && fitted.faces.some((f) => f[0] === c)))
})

test('a stair stands in each court of the apartments by the pool, and the condominium has windows at its north end', () => {
  const courts = partOf('city-164558', 'Dressing')
  for (const [u0, u1] of [[16.9, 20], [41.9, 45]]) assert.ok(courts.some(({ at }) => at.every((p) => p[0] > u0 - 0.2 && p[0] < u1 + 0.2 && p[1] > 16.4 && p[1] < 18.2 && Math.abs(p[2] - 1.58) < 0.1)), `no landing between ${u0} and ${u1}`)
  const north = partOf('city-440683', 'Dressing').filter(({ color, at }) => color === glass && at.every((p) => p[1] < 3.8))
  const floors = new Set(north.map(({ at }) => Math.round((span(at, 2)[0] - 0.9) / 3)))
  assert.ok(floors.size >= 4, `glass on ${floors.size} floors of the north end`)
})

test('flat roofs of which no more is known have pipes and stains by rule, and say so', () => {
  let strewn = 0
  for (const b of every) {
    if (!b.look || !crownOf(b) || b.open || byHand[b.id] || plans[b.id]?.tops) continue
    if (furnishBlock(new Tools([], 'test'), b, [], { wall: '#dddddd', trim: '#eeeeee', roof: '#999999', ground: 0 }) === undefined) continue
    const { model } = drawn(b.id)
    const [on, film] = ['Roof fittings', 'Roof film'].map((name) => model.find((p) => p.name === `${name} • ${b.id}`))
    if (!on?.faces.length) continue
    strewn++
    assert.equal(on.from?.confidence, 'estimated', b.id)
    assert.equal(film?.lay, 'paint', b.id)
    assert.ok(on.faces.length < 2500, `${b.id}: ${on.faces.length} faces in pipes`)
    const top = (world(0, 0, 0) as Vec)[1] + grade(b) + Math.max(...crownOf(b)!.faces.map((f) => f.high))
    for (const p of on.faces.flatMap(corners)) assert.ok(p.every(Number.isFinite) && p[1] < top + 1.1, b.id)
  }
  assert.ok(strewn >= 15, `${strewn} roofs`)
})

test('what stands on the ground round them was read, and nothing is laid twice', () => {
  const { grounds } = JSON.parse(readFileSync('data/scene/places/larger-buildings.json', 'utf8')) as { grounds: Record<string, { id: string; source?: unknown; date?: string; confidence?: string; why?: string }[]> }
  for (const [list, rows] of Object.entries(grounds)) {
    // An area is only where the script gives way to what was traced by hand: its rows say where they come from.
    if (list === 'areas') continue
    const ids = rows.flatMap((r) => r.id ?? [])
    assert.equal(new Set(ids).size, ids.length, `${list}: an id is used twice`)
    for (const r of rows) assert.ok(r.why || (r.source && r.date && r.confidence), `${list} ${r.id} names no source`)
  }
  for (const id of ['poo-4219--3112', 'bar-3944--3382', 'pav-1680--8524']) assert.ok(grounds.misread.some((r) => r.id === id), id)
  // The garden before the apartments is green, the loop by the slab in the park reaches round its first bays, and the walk beside it is one line.
  type Place = [number, number]
  // Part of it was traced again with the lots of the whole island (data/scene/places/ground.json).
  const lots = (JSON.parse(readFileSync('data/scene/places/ground.json', 'utf8')) as { grounds: { paving: unknown[] } }).grounds.paving
  const paved = ([...grounds.paving, ...lots] as unknown as { id: string; ring: Place[]; holes?: Place[][] }[]).map((p) => ({ id: p.id, ring: p.ring.map(local) }))
  const over = (x: number, z: number) => paved.filter(({ ring }) => ring.reduce((n, [a, b], i) => {
    const [c, d] = ring.at(i - 1)!
    return b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a ? !n : n
  }, false)).map((p) => p.id)
  for (const [x, z] of [[4, -1338], [7, -1334.5], [0.5, -1343], [-4, -1352.5]]) assert.deepEqual(over(x, z), [], `paving over the garden at ${x}, ${z}`)
  for (const [x, z] of [[110, -1400], [101, -1411], [116, -1415], [118, -1388], [125, -1428]]) assert.ok(over(x, z).length, `no paving at ${x}, ${z}`)
  assert.deepEqual(over(125, -1403), [])
  assert.equal(grounds.sidewalks.filter((r) => ['walk-1355--14133', 'walk-1288--14301'].includes(r.id)).length, 1)
})
