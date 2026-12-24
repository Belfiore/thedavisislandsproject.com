// The tennis clubhouse, the Roy Jenkins Pool, the yacht club and the marina's buildings (src/atlas/street/waterside.ts,
// data/scene/places/waterside.json) against what was measured of them and what the photographs and the aerial show.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import looks from '../data/scene/looks-by-hand-2026.json'
import here from '../data/scene/places/waterside.json'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings } from '../src/content/scene'
import { lengths } from '../src/atlas/marina'
import { local, type AtlasData } from '../src/atlas/geo'
import { drawn } from '../src/atlas/street/models'
import type { Face, Model } from '../src/atlas/street/parts'
import { dress } from '../src/atlas/street/surround'
import { waterLevel } from '../src/atlas/water'
import { basinHouse, boatShed, clubAshore, gearSheds, marinaHouse, models, poolDecks, poolToday, poolWays, rockyShore, tennisClub, tipHut, turned, yachtClub, yachtPool } from '../src/atlas/street/waterside'

type XY = [number, number]
/** The ground beside each of them, in the scene. */
const lawn = 0.5
/** The most triangles any one of them may have. */
const budget = 25_000

const everywhere = [...islandBuildings, ...sceneBuildings]
const known = (id: string) => everywhere.find((b) => b.id === id)!
const draw = (id: string): Model => {
  const b = known(id)
  const tones = dress(b)
  const model: Model = []
  models[id](model, 1, { wall: tones.wall, trim: tones.rim, tile: tones.slope, deck: tones.deck }, b)
  return model
}
const houses = [tennisClub, marinaHouse, yachtClub, yachtPool, boatShed, gearSheds, tipHut, basinHouse]
const built = new Map(houses.map((id) => [id, draw(id)]))
const pool = poolToday(Object.values(poolWays))!
const corners = ([, ...at]: Face) => at.filter((p) => p !== undefined)
const triangles = (model: Model) => model.reduce((n, p) => n + p.faces.reduce((m, f) => m + corners(f).length - 2, 0), 0)
const part = (model: Model, name: string) => {
  const own = model.filter((p) => p.name.endsWith(name))
  assert.ok(own.length, `no part called ${name}`)
  return own.flatMap((p) => p.faces)
}
const points = (faces: Face[]) => faces.flatMap(corners)
const up = (faces: Face[]) => Math.max(...points(faces).map((p) => p[1])) - lawn
const low = (faces: Face[]) => Math.min(...points(faces).map((p) => p[1])) - lawn
const inside = (p: readonly number[], ring: readonly (readonly number[])[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]]
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit
  }
  return hit
}
const away = (p: readonly number[], a: readonly number[], b: readonly number[]) => {
  const [u, v] = [b[0] - a[0], b[1] - a[1]]
  const k = Math.min(1, Math.max(0, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v || 1)))
  return Math.hypot(p[0] - a[0] - u * k, p[1] - a[1] - v * k)
}
const outside = (p: readonly number[], ring: readonly (readonly number[])[]) => (inside(p, ring) ? 0 : Math.min(...ring.map((a, i) => away(p, a, ring[(i + 1) % ring.length]))))
const middle = (ring: readonly (readonly number[])[]): XY => [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length]
const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const land = atlas.land.map((ring) => ring.map((p) => local(p) as XY))
const ashore = (p: readonly number[]) => land.some((ring) => inside(p, ring))
const metres = (ring: number[][]) => ring.map((p) => local(p as XY) as XY)
/** How high the roof or the floor over a place is: the highest face the place lies in, from the ground. */
const over = (faces: Face[], x: number, z: number) => {
  let best = -Infinity
  for (const face of faces) {
    const at = corners(face)
    for (let i = 1; i + 1 < at.length; i++) {
      const [a, b, c] = [at[0], at[i], at[i + 1]]
      const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
      if (Math.abs(d) < 1e-9) continue
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d,
        v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d
      if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) best = Math.max(best, a[1] * u + b[1] * v + c[1] * (1 - u - v) - lawn)
    }
  }
  return best
}

test('every one is on the map, within its budget, the same on every visit, with no broken corner', () => {
  for (const id of [...houses, ...poolDecks]) {
    assert.ok(known(id), `the map has no ${id}`)
    assert.equal(drawn[id], models[id], `the map does not know the model of ${id}`)
  }
  for (const [name, model] of [...built, ['pool', pool] as const]) {
    const n = triangles(model)
    assert.ok(n > 30 && n <= budget, `${name}: ${n} triangles`)
    for (const p of model) assert.ok(p.faces.every((f) => /^#[0-9a-f]{6}$/.test(f[0]) && corners(f).every((q) => q.length === 3 && q.every(Number.isFinite))), `${p.name}: a broken corner`)
  }
  for (const id of houses) assert.deepEqual(draw(id), built.get(id))
  assert.deepEqual(poolToday(Object.values(poolWays)), pool)
  // The lidar read the deck of the pool as two roofs. Drawn with the pool, they draw nothing themselves.
  for (const id of poolDecks) assert.equal(draw(id).length, 0)
})

test('each says where it comes from, and what no source shows is marked estimated', () => {
  for (const p of [...[...built.values()].flat(), ...pool]) {
    assert.ok(p.from?.source && p.from.date && (p.from.basis ?? '').length > 20, `${p.name}: no source`)
    assert.ok(['measured', 'interpreted', 'estimated'].includes(p.from.confidence), p.name)
    assert.ok(!/\u2014/.test(p.name + p.from.basis), `${p.name}: an em dash`)
  }
  const of = (id: string, name: string) => built.get(id)!.find((p) => p.name.endsWith(name))!.from!.confidence
  assert.equal(of(yachtClub, 'walls'), 'estimated')
  assert.equal(of(yachtClub, 'roof'), 'measured')
  assert.equal(of(tennisClub, 'porches'), 'estimated')
  assert.ok(pool.filter((p) => /tower|front/.test(p.name)).every((p) => p.from!.source.includes('hcplc-4606')))
})

test('each stands on its outline and is as high as the lidar has it', () => {
  // The walls, for those whose outline is of the walls; the roof, for those whose outline is of the roof.
  for (const [id, name, reach] of [[tennisClub, 'walls', 0.8], [tennisClub, 'corner blocks', 0.5], [marinaHouse, 'walls', 2.2], [yachtClub, 'roof', 3.2], [yachtPool, 'pool house', 1.2], [boatShed, 'boat shed', 0.8], [basinHouse, 'basin', 0.8]] as const) {
    const ring = metres(known(id).ring as number[][])
    const off = Math.max(...points(part(built.get(id)!, name)).map((p) => outside([p[0], p[2]], ring)))
    assert.ok(off < reach, `${id}: ${off.toFixed(2)} m outside its outline`)
  }
  for (const [id, name, more] of [[tennisClub, 'roof', 0.3], [marinaHouse, 'roof', 0.3], [yachtClub, 'roof', 0.3], [yachtPool, 'pool house', 0.3], [boatShed, 'boat shed', 0.3], [gearSheds, 'sheds', 0.5], [tipHut, 'point', 0.3]] as const) {
    const measured = known(id).height.top!
    const own = up(name === 'point' ? built.get(id)![0].faces : part(built.get(id)!, name))
    assert.ok(Math.abs(own - measured) < more, `${id}: ${own.toFixed(2)} m, measured ${measured}`)
  }
  // Nothing hangs in the air.
  for (const [id, model] of built) if (id !== yachtClub) assert.ok(low(model.flatMap((p) => p.faces)) < 0.01, `${id} does not reach the ground`)
})

test('the masses that were read off the lidar are the ones that are drawn', () => {
  for (const id of [tennisClub, marinaHouse]) {
    const masses = (looks.buildings as unknown as Record<string, { masses: { value: { name: string; ring: number[][]; eave: number; top: number; roof: string }[] } }>)[id].masses.value
    const faces = built.get(id)!.flatMap((p) => p.faces)
    for (const m of masses) {
      const [x, z] = middle(metres(m.ring))
      const high = over(faces, x, z)
      assert.ok(high > m.eave - 1.4 && high < m.top + 0.6, `${id}, ${m.name}: ${high.toFixed(2)} m over its middle, measured ${m.eave} to ${m.top}`)
    }
  }
  // The great roof of the yacht club: its foot, the place where it grows flatter, and its cap.
  const roof = part(built.get(yachtClub)!, 'roof')
  const at = turned(698.6, 1573.4, -26.8)
  const high = (u: number, v: number) => over(roof, at(u, v, 0)[0], at(u, v, 0)[2])
  assert.ok(Math.abs(high(-0.1, -16.6) - 7.2) < 0.2 && Math.abs(high(-0.1, -11.3) - 8.65) < 0.2 && high(-0.1, -3) > 11.2)
  assert.ok(high(-0.1, -14) - high(-0.1, -16) < high(-0.1, -8) - high(-0.1, -10), 'the roof does not grow flatter over the veranda')
  assert.ok(Math.abs(up(part(built.get(yachtClub)!, 'lantern')) - 15.7) < 0.05)
  // The missing corner to the northeast.
  assert.equal(high(14.5, 14.5), -Infinity)
})

test('the yacht club has a veranda on both floors, an open undercroft, its terrace and the bank of rock along the bay', () => {
  const club = built.get(yachtClub)!
  const at = turned(698.6, 1573.4, -26.8)
  const floors = part(club, 'verandas')
  const [x, , z] = at(-13.6, -5, 0)
  assert.ok(Math.abs(over(floors, x, z) - 6.95) < 3.5)
  // Posts at the edge of the veranda, from the ground to the eave.
  const posts = points(floors).filter((p) => { const [u, v] = [p[0] - at(0, 0, 0)[0], p[2] - at(0, 0, 0)[2]]; return Math.abs(Math.hypot(u, v)) > 15 })
  assert.ok(Math.max(...posts.map((p) => p[1])) - lawn > 6.8 && Math.min(...posts.map((p) => p[1])) - lawn < 0.2)
  assert.ok(Math.abs(over(part(club, 'terrace'), at(-7, -20, 0)[0], at(-7, -20, 0)[2]) - 0.3) < 0.9)
  // The rocks lie along the shore line of the map, reach the water, and no lump stands higher than a knee over the lawn.
  const rocks = part(club, 'rocks on the shore')
  assert.ok(up(rocks) < 0.9 && low(rocks) + lawn < waterLevel)
  for (const p of points(rocks)) assert.ok(Math.min(...rockyShore.slice(1).map((b, i) => away([p[0], p[2]], rockyShore[i], b))) < 8.5)
  for (const p of rockyShore.slice(1, -1)) assert.ok(Math.min(...land.flatMap((ring) => ring.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1])))) < 0.5, `${p} is no corner of the shore`)
  // Eleven dinghies on the lawn, clear of the rocks.
  assert.ok(points(part(club, 'dinghies')).every((p) => ashore([p[0], p[2]])))
})

test('the pool stands on its deck a storey over the street, with its towers, its gate and its lamps', () => {
  assert.equal(poolToday(Object.values(poolWays).slice(1)), undefined)
  assert.deepEqual(new Set(pool.map((p) => p.id)), new Set(Object.values(poolWays)))
  assert.ok(Object.values(poolWays).every((way) => [...atlas.buildings, ...atlas.areas].some((f) => f.id === way)))
  const at = turned(324, -806.9, -39)
  const every = pool.flatMap((p) => p.faces)
  const high = (faces: Face[], u: number, v: number) => over(faces, at(u, v, 0)[0], at(u, v, 0)[2])
  const deck = part(pool, 'deck')
  assert.ok(points(deck).length > 0 && Math.abs(high(deck, 20, -9) - 3.3) < 0.05)
  // The two basins and the two stairs are cut out of the deck.
  assert.equal(high(part(pool, 'Pool • deck'), 3, 0), -Infinity)
  assert.ok(high(part(pool, 'swimming pool'), 3, 0.8) < 3.3 && high(part(pool, 'play pool'), -17, 1) < 6)
  // The walls to a little under 4.7 m, the eaves of the towers over them, and nothing over the poles for the flags.
  assert.ok(Math.abs(up(part(pool, 'walls')) - 4.6) < 0.15)
  for (const name of ['north tower', 'south tower']) assert.ok(Math.abs(up(part(pool, name)) - 6.8) < 0.2)
  assert.ok(Math.abs(up(part(pool, 'pavilion')) - 7.2) < 0.2)
  assert.ok(Math.abs(up(part(pool, 'lamps')) - 9.6) < 0.1 && up(every) < 10.5)
  // The way in: nothing stands in the arch below its crown, and there is wall on both sides of it.
  const front = points(part(pool, 'front wall'))
  const local_ = (p: readonly number[]) => { const o = at(0, 0, 0), [e, n] = [p[0] - o[0], o[2] - p[2]], [c, s] = [Math.cos((-39 * Math.PI) / 180), Math.sin((-39 * Math.PI) / 180)]; return [e * c + n * s, -e * s + n * c, p[1] - lawn] }
  assert.ok(front.map(local_).some(([, v, h]) => Math.abs(v) < 0.4 && h > 2.6 && h < 2.9), 'no crown over the gate')
  for (const k of [-1, 1]) assert.ok(front.map(local_).some(([, v, h]) => v * k > 1.5 && v * k < 2 && h < 0.1), 'no jamb beside the gate')
  // All of it lies within the rectangle that the five mapped forms span, but for the low sheds at the foot of the north wall.
  const forms = Object.values(poolWays).flatMap((way) => ([...atlas.buildings, ...atlas.areas].find((f) => f.id === way)!.p as XY[]).map((p) => { const [x, z] = local(p); return local_([x, lawn, z]) }))
  const span = [0, 1].map((k) => [Math.min(...forms.map((p) => p[k])), Math.max(...forms.map((p) => p[k]))])
  const off = Math.max(...points(every).map(local_).flatMap((p) => [0, 1].flatMap((k) => [span[k][0] - p[k], p[k] - span[k][1]])))
  assert.ok(off < 3, `${off.toFixed(1)} m beyond the pool`)
})

test('the marina has its pergola and its flag, the tennis house its terraces', () => {
  const flag = part(built.get(marinaHouse)!, 'mast')
  assert.ok(up(flag) > 10.5 && up(flag) < 11.5)
  assert.ok(new Set(flag.map((f) => f[0])).size >= 3, 'the flag has no stripes')
  assert.ok(Math.abs(up(part(built.get(marinaHouse)!, 'roofs on posts')) - 3.55) < 0.1)
  // Each terrace is flush with the floor inside, more than a metre over the round lawn.
  const terraces = part(built.get(tennisClub)!, 'terraces')
  const [x, , z] = [239.5, 0, -1290.5]
  assert.ok(Math.abs(over(terraces, x, z) - 1.15) < 0.25, `${over(terraces, x, z)}`)
})

test('the boats in the yard stand where the aerial has them: on the land, clear of each other and of the buildings', () => {
  assert.ok(clubAshore.length >= 25)
  const rings = houses.map((id) => metres(known(id).ring as number[][]))
  for (const [i, b] of clubAshore.entries()) {
    assert.ok(ashore(b.at) && b.bearing >= 0 && b.bearing < 360 && b.long >= lengths.racer[0] && b.long <= lengths.racer[1], `boat ${i}`)
    assert.ok(rings.every((ring) => outside(b.at, ring) > 1.5), `boat ${i} in a building`)
    for (const o of clubAshore.slice(i + 1)) assert.ok(Math.hypot(o.at[0] - b.at[0], o.at[1] - b.at[1]) > 2.4, `boat ${i} in another`)
  }
})

test('the grounds: every row has its source, lies ashore, and the palms of the promenade are palms', () => {
  const lists = Object.entries(here.grounds) as [string, Record<string, unknown>[]][]
  const sources = new Set(Object.keys(here.sources))
  const ids = new Set<string>()
  for (const [list, rows] of lists)
    for (const row of rows) {
      if (list === 'areas') continue
      assert.ok(sources.has(row.source as string) && row.date && ['measured', 'interpreted', 'estimated'].includes(row.confidence as string), `${list} ${row.id}: no source`)
      if (['misread', 'plants', 'grown'].includes(list)) assert.ok((row.why as string).length > 20, `${row.id}: no reason`)
      if (row.id && list !== 'misread') assert.ok(!ids.has(row.id as string) && ids.add(row.id as string), `${row.id} twice`)
    }
  for (const p of here.grounds.paving) for (const q of metres(p.ring)) assert.ok(ashore(q) || Math.min(...land.flatMap((ring) => ring.map((a, i) => away(q, a, ring[(i + 1) % ring.length])))) < 1, `${p.id} lies in the water`)
  for (const c of here.grounds.cars) assert.ok(ashore(local(c.at as XY)))
  // Six coconut palms and more round the point at Marjorie Park.
  const coconut = here.grounds.plants.filter((p) => p.kind === 'coconut').length + here.grounds.grown.filter((p) => p.kind === 'coconut').length
  assert.ok(coconut >= 7)
  assert.ok(!/\u2014/.test(JSON.stringify(here)))
})
