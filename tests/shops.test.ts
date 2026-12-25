import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { AtlasData } from '../src/atlas/geo'
import { pierced, Seen } from '../src/atlas/street/elements'
import { buildings, shopLamps, shops } from '../src/atlas/street/fronts'
import { finishOf, type Face, type Model } from '../src/atlas/street/parts'
import { record } from '../src/atlas/street/record'
import { street } from '../src/atlas/street/route'
import { models as outlines } from '../src/atlas/street/shop-fronts-south'
import { deckAt } from '../src/atlas/street/shops'
import { present } from '../src/content/village'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const built = (year: number) => {
  const model: Model = []
  buildings(model, year, atlas.buildings)
  return model
}
const now = built(present)
const triangles = (model: Model) => model.reduce((n, p) => n + p.faces.reduce((k, f) => k + f.length - 3, 0), 0)
const points = ([, ...c]: Face) => c.filter(Boolean) as number[][]
/** Twice the area of a face, along the way its corners say it looks. */
const normal = (face: Face) => {
  const [a, b, c] = points(face)
  const [u, v] = [b.map((k, i) => k - a[i]), c.map((k, i) => k - a[i])]
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
}
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

test('every building of the boulevard has its own walls, roof, front and back today', () => {
  assert.deepEqual(Object.keys(shops).sort(), record.map((f) => f.building).sort())
  for (const [id, shop] of Object.entries(shops)) {
    const mine = now.filter((p) => p.ref === id)
    assert.ok(mine.length > 3, id)
    for (const p of mine) {
      assert.ok(p.faces.every((f) => points(f).flat().every(Number.isFinite)), `${id} ${p.name} has a corner nowhere`)
      assert.ok(p.from?.source && p.from.date && p.from.confidence, `${id} ${p.name} does not say where it comes from`)
    }
    // Glass on the street, doors at the back or the side, and nothing built below the ground.
    const glass = mine.flatMap((p) => p.faces.filter(([paint]) => finishOf(p, paint) === 'glass'))
    assert.ok(glass.length >= 4, `${id} has ${glass.length} panes`)
    assert.ok(mine.some((p) => /^(Alley|Side|Street) elevation$/.test(p.name)), id + ' has no elevation')
    const low = Math.min(...mine.flatMap((p) => p.faces.flatMap((f) => points(f).map((c) => c[1]))))
    assert.ok(low > 0.76 - 0.6, `${id} goes down to ${low.toFixed(2)}`)
    // Within the ground its measured blocks cover, but for its awnings, covers and patio.
    const f = record.find((r) => r.building === id)!
    const [s0, s1] = [Math.min(...shop.masses.map((m) => m.s[0])), Math.max(...shop.masses.map((m) => m.s[1]))]
    for (const face of mine.filter((p) => p.name === 'Rooftop units').flatMap((p) => p.faces))
      for (const [x, , z] of points(face)) {
        const [s, d] = street(x, z)
        assert.ok(Math.sign(d) === f.side && s > s0 - 0.5 && s < s1 + 0.5, `${id} has plant beside its roof, at ${s.toFixed(1)}`)
      }
  }
})

test('the shops stay light enough for a phone', () => {
  for (const id of Object.keys(shops)) {
    const n = triangles(now.filter((p) => p.ref === id))
    assert.ok(n < 10000, `${id} has ${n} triangles`)
  }
  assert.ok(triangles(now) < 65000, `${triangles(now)} triangles`)
})

test('each roof has its own tone, and a white one is white', () => {
  const main = Object.fromEntries(Object.entries(shops).map(([id, shop]) => [id, [...shop.masses].sort((a, b) => (b.s[1] - b.s[0]) * (b.o[1] - b.o[0]) - (a.s[1] - a.s[0]) * (a.o[1] - a.o[0]))[0].deck]))
  // No two neighbors alike, and more than a dozen tones along the street.
  assert.ok(new Set(Object.values(main)).size >= 14, Object.values(main).join(' '))
  // The coated roofs the aerial shows pure white: light, and no channel more than a shade from the others, so never cream.
  for (const id of ['bld-0021', 'bld-0022', 'bld-0026', 'bld-0027', 'bld-0032', 'bld-0033']) {
    const tone = rgb(main[id])
    assert.ok(Math.min(...tone) >= 232 && Math.max(...tone) - Math.min(...tone) <= 6 && tone[2] >= tone[0] - 3, `${id} is ${main[id]}`)
  }
  // The ones it shows tan or gray are neither white nor all one gray.
  for (const id of ['bld-0023', 'bld-0024', 'bld-0025', 'bld-0028', 'bld-0029', 'bld-0031']) assert.ok(Math.max(...rgb(main[id])) < 200, `${id} is ${main[id]}`)
})

test('what stands on a roof stands on it, each thing at its own size and height', () => {
  let count = 0
  for (const [id, shop] of Object.entries(shops)) {
    assert.ok(shop.things.length, id + ' has an empty roof')
    count += shop.things.length
    for (const [kind, s, o, along, across, height] of shop.things) {
      const deck = deckAt(shop, s, o) + shop.ground
      assert.ok(shop.masses.some((m) => s > m.s[0] - 0.1 && s < m.s[1] + 0.1 && o > m.o[0] - 0.1 && o < m.o[1] + 0.1), `${id}: a ${kind} at ${s}, ${o} is off the roof`)
      assert.ok(height > deck && height < deck + 3.2, `${id}: a ${kind} at ${s}, ${o} is ${(height - deck).toFixed(2)} m high`)
      assert.ok(along > 0.05 && along < 5 && across > 0.05 && across < 5, `${id}: a ${kind} of ${along} by ${across}`)
    }
    for (const line of shop.lines ?? []) assert.ok(line.slice(4).length >= 2, id + ' has a pipe with one end')
  }
  // Not the same gray box over and over: many things, of many kinds and sizes.
  const all = Object.values(shops).flatMap((shop) => shop.things)
  assert.ok(count >= 150, `${count} things on the roofs`)
  assert.ok(new Set(all.map(([kind]) => kind)).size >= 6)
  assert.ok(new Set(all.filter(([kind]) => kind === 'pack' || kind === 'cond').map(([, , , along, across]) => `${along} ${across}`)).size >= 20)
  const kinds = new Set(Object.values(shops).flatMap((shop) => (shop.lines ?? []).map(([kind]) => kind)))
  for (const kind of ['pipe', 'duct', 'seam'] as const) assert.ok(kinds.has(kind), kind)
})

test('the faces of today’s shops look the way they are seen from, so that no roof is combed with its own shadow', () => {
  // A frame on either side of the street, and one turned to face the alley.
  for (const mirror of [1, -1]) {
    const model: Model = []
    const t = new Seen(model, 'test', 0, (x, y, z) => [x, z, mirror * y])
    t.way = [0, 1]
    pierced(t, '#ffffff', 0, 4, 0, 3, [{ from: 1, to: 2, base: 1, head: 2 }])
    for (const face of model[0].faces) {
      const [nx, ny, nz] = normal(face)
      if (Math.abs(nz) > Math.hypot(nx, ny, nz) * 0.9) assert.ok(nz * mirror > 0, 'a wall looks into the building')
    }
  }
  for (const p of now.filter((p) => p.ref && shops[p.ref]))
    for (const face of p.faces) {
      const [x, y, z] = normal(face)
      const size = Math.hypot(x, y, z)
      if (size < 1 || Math.abs(y) < size * 0.31) continue
      assert.ok(y > 0, `${p.ref} ${p.name} has a ${face[0]} face that looks down`)
    }
})

test('the cover over the pumps before 311 is an open tray on four columns, under the rim the lidar has', () => {
  const cover = now.find((p) => p.name.includes('Fuel canopy'))!
  const at = cover.faces.flatMap((f) => points(f).map((p) => ({ up: p[1], on: street(p[0], p[2]) })))
  const top = Math.max(...at.map((p) => p.up))
  // The rim is 5.9 m over the ground beside it, the pan of the roof 1.1 m below the rim.
  assert.ok(Math.abs(top - 0.92 - 5.87) < 0.2, `the rim is at ${top}`)
  const pan = cover.faces.filter((f) => f[0] === '#cfc6b3').flatMap((f) => points(f).map((p) => p[1]))
  assert.ok(pan.length === 4 && pan.every((h) => Math.abs(top - h - 1.1) < 0.01))
  // It stands where the photograph has it, apart from the store, and four columns reach the ground.
  for (const { on } of at) assert.ok(on[0] > 203.8 && on[0] < 211.5 && on[1] > 21 && on[1] < 36.9, on.join())
  const feet = new Set(at.filter((p) => p.up < 1).map(({ on }) => [206.2, 209.25].findIndex((s) => Math.abs(on[0] - s) < 0.2) + ',' + [24.95, 32.9].findIndex((d) => Math.abs(on[1] - d) < 0.2)))
  for (const foot of ['0,0', '0,1', '1,0', '1,1']) assert.ok(feet.has(foot), foot)
  // The map would draw walls round its outline: that outline has a model that draws nothing.
  assert.deepEqual(Object.keys(outlines), ['osm-522962356'])
})

test('the lamps of the shops are lit where they hang, today only', () => {
  built(present)
  // What only falls on the walk has no size: it is a pool on the ground and no lamp.
  const hung = shopLamps.filter((lamp) => lamp.size)
  assert.ok(hung.length >= 60, `${hung.length} lamps`)
  for (const lamp of hung) {
    const [s, d] = street(lamp.at[0], lamp.at[2])
    assert.ok(lamp.at[1] > 0.76 + 1.8 && lamp.at[1] < 0.76 + 7 && lamp.size > 0.1 && lamp.size < 1, `a lamp at ${s.toFixed(1)}, ${d.toFixed(1)} hangs at ${lamp.at[1].toFixed(2)}`)
  }
  const before = shopLamps.length
  built(present)
  assert.equal(shopLamps.length, before, 'the lamps are counted twice when the street is built again')
})

test('after dark light falls on the walk before every building of the boulevard, and lies on the ground', () => {
  built(present)
  const pools = shopLamps.flatMap((lamp) => (lamp.pool ? [{ ...lamp.pool, on: street(lamp.pool.at[0], lamp.pool.at[2]) }] : []))
  for (const { at, reach, on } of pools) {
    assert.ok(Math.abs(at[1] - 0.76 - 0.31) < 0.25, `a pool at ${on.map((n) => n.toFixed(1))} lies at ${at[1].toFixed(2)}`)
    assert.ok(reach > 1 && reach <= 8, `a pool reaches ${reach} m`)
  }
  for (const f of record) {
    const { masses } = shops[f.building]
    const [s0, s1] = [Math.min(...masses.map((m) => m.s[0])), Math.max(...masses.map((m) => m.s[1]))]
    assert.ok(pools.some(({ on: [s, d] }) => Math.sign(d) === f.side && s > s0 - 1 && s < s1 + 1), f.building + ' has no light before it')
  }
  // The string along the roof of the arcade, which the survey names, is lit from end to end.
  const string = shopLamps.filter(({ at, size }) => size && Math.abs(street(at[0], at[2])[1] - 15.36) < 0.02)
  assert.ok(string.length >= 50)
})

test('the court of Bay Isle has its ring of pavers, its low walls and its railings, and no red cloth over it', () => {
  const court = now.filter((p) => p.ref === 'bld-0005')
  const on = (name: string) => court.filter((p) => p.name === name).flatMap((p) => p.faces.flatMap((f) => points(f).map((c) => ({ paint: f[0], up: c[1] - 0.92, on: street(c[0], c[2]) }))))
  // Gray paving, and brown pavers no farther from the fountain than the three ways out go.
  const paving = on('Court')
  assert.equal(new Set(paving.map((p) => p.paint)).size, 2)
  for (const { paint, on: [s, d], up } of paving) {
    assert.ok(up < 0.1 && s >= 145.9 && s <= 160.1 && d <= -16.9 && d >= -31.6, `the paving reaches ${s.toFixed(1)}, ${d.toFixed(1)}`)
    if (paint === '#8a6a59') assert.ok(Math.hypot(s - 153.9, d + 23.45) < 8.7)
  }
  // The lidar of January 2025 has open ground between the wings and the fence: nothing hangs there, whatever stood there before.
  const over = court.filter((p) => !/walls$|elevation|cornice|corner|awning|Lamps|Roof|units|Hedge/.test(p.name)).flatMap((p) => p.faces.flatMap((f) => points(f).map((c) => ({ up: c[1] - 0.92, on: street(c[0], c[2]) }))))
  assert.ok(!over.some(({ up, on: [s, d] }) => up > 2 && s > 146.5 && s < 160 && d > -31 && d < -17), 'something hangs over the court')
  // Eleven piers a hand under a meter, on the lines the lidar has them, and the name on the wall at the corner as the photograph has it.
  const tops = on('Railings of the court').filter((p) => p.up > 0.95)
  assert.ok(tops.length && tops.every(({ up, on: [s, d] }) => up < 1 && (Math.abs(d + 15.6) < 0.4 || Math.abs(s - 161.7) < 0.4)))
  const words = court.filter((p) => p.name === 'Sign wall of the court').flatMap((p) => p.signs.map((s) => s.text))
  assert.deepEqual(words, ['238', 'BAY ISLANDS', 'PLAZA', 'CIRCA 1925'])
})

test('nothing of today’s shops reaches an earlier year', () => {
  // The triangles of each year as they were before the shops of today had fronts of their own.
  for (const [year, count] of [[1925, 0], [1938, 6407], [1952, 6977], [2025, 31010]]) {
    const then = built(year)
    if (count) assert.equal(triangles(then), count, `${year}`)
    assert.ok(!then.some((p) => /^(Roof • |Rooftop units|Alley elevation|Planters|String lights)/.test(p.name)), `${year}`)
    assert.ok(then.every((p) => !p.finish), `${year} carries a finish`)
  }
})
