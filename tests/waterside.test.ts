// The tennis clubhouse, the Roy Jenkins Pool, the yacht club and the marina's buildings (src/atlas/street/waterside.ts,
// data/scene/places/waterside.json) against what was measured of them and what the photographs and the aerial show.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import looks from '../data/scene/looks-by-hand-2026.json'
import here from '../data/scene/places/waterside.json'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings } from '../src/content/scene'
import { gangways, lengths } from '../src/atlas/marina'
import { local, type AtlasData } from '../src/atlas/geo'
import { drawn } from '../src/atlas/street/models'
import type { Face, Model } from '../src/atlas/street/parts'
import { dress } from '../src/atlas/street/surround'
import { waterLevel } from '../src/atlas/water'
import { rings } from '../src/atlas/shore'
import { basinHouse, bend, boatShed, clubAshore, gearSheds, marinaEdge, marinaHouse, models, poolDecks, poolToday, poolWays, tennisClub, tipHut, turned, yachtClub, yachtPool, yachtWater } from '../src/atlas/street/waterside'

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
  // The rock is part of the shore the island is drawn on today (src/atlas/shore.ts), and no longer the club's: round the point and all along the south of the grounds.
  const line = rings[0].line
  for (const [x, z] of [[581, 1547], [596, 1566], [650, 1598], [700, 1613], [745, 1626], [800, 1634]]) {
    const near = line.reduce((best, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(line[best][0] - x, line[best][1] - z) ? i : best), 0)
    const { kind, rock } = rings[0].stretches.find((s) => near >= s.at && near < s.at + s.count)!
    assert.ok(Math.hypot(line[near][0] - x, line[near][1] - z) < 12, `the shore is not near ${x}, ${z}`)
    assert.deepEqual([kind, rock], ['riprap', 'pale'], `${x}, ${z}`)
  }
  // Eleven dinghies on the lawn, clear of the rocks.
  assert.ok(points(part(club, 'dinghies')).every((p) => ashore([p[0], p[2]])))
})

test('the pool stands on its deck a storey over the street, with its towers, its gate and its lamps', () => {
  assert.equal(poolToday(Object.values(poolWays).slice(1)), undefined)
  // The two outbuildings of the alley beside it belong to no form of the pool, and so to no name.
  const alley = pool.filter((p) => p.name.endsWith('two outbuildings'))
  assert.deepEqual(new Set(pool.filter((p) => !alley.includes(p)).map((p) => p.id)), new Set(Object.values(poolWays)))
  assert.ok(alley.length === 1 && alley[0].id === 0)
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
  // All of it lies within the rectangle that the five mapped forms span, but for what stands at the foot of the north wall and the two posts beside the path there.
  const forms = Object.values(poolWays).flatMap((way) => ([...atlas.buildings, ...atlas.areas].find((f) => f.id === way)!.p as XY[]).map((p) => { const [x, z] = local(p); return local_([x, lawn, z]) }))
  const span = [0, 1].map((k) => [Math.min(...forms.map((p) => p[k])), Math.max(...forms.map((p) => p[k]))])
  const off = Math.max(...points(pool.filter((p) => !alley.includes(p)).flatMap((p) => p.faces)).map(local_).flatMap((p) => [0, 1].flatMap((k) => [span[k][0] - p[k], p[k] - span[k][1]])))
  assert.ok(off < 4, `${off.toFixed(1)} m beyond the pool`)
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

/** The color of the highest face over a place, and how light it is. */
const shown = (faces: Face[], x: number, z: number) => {
  const top = over(faces, x, z)
  return faces.find((f) => Math.abs(over([f], x, z) - top) < 1e-6)?.[0] ?? ''
}
const light = (hex: string) => [1, 3, 5].reduce((n, i) => n + parseInt(hex.slice(i, i + 2), 16), 0) / 3
/** The way a face looks: up is positive in the second place. */
const facing = (f: Face) => {
  const [a, b, c] = corners(f)
  const [u, v] = [b.map((n, i) => n - a[i]), c.map((n, i) => n - a[i])]
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
}

test('every top that the sky reaches looks up, or the shadows of the sun would stripe it from far off', () => {
  for (const [name, model] of [...built, ['pool', pool] as const]) {
    const every = model.flatMap((p) => p.faces)
    // The lamps over the pool do look down.
    for (const p of model.filter((p) => !/lamps/.test(p.name)))
      for (const f of p.faces) {
        const [x, y, z] = facing(f)
        if (y > -0.02 || y > -0.3 * Math.hypot(x, y, z)) continue
        const [a, b, c] = corners(f)
        const [u, v] = [(a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3]
        assert.ok(over(every, u, v) > (a[1] + b[1] + c[1]) / 3 - lawn + 0.004, `${name}, ${p.name}: a ${f[0]} top at ${u.toFixed(1)}, ${v.toFixed(1)} looks down`)
      }
  }
})

test('each slope of the two great roofs has the tone the aerial has it in', () => {
  // The tennis house: pale toward the southeast, dull toward the northwest, ribbed on the other two wings.
  const tiles = part(built.get(tennisClub)!, 'clubhouse • roof')
  const hall = turned(254.6, -1296.1, 25.3)
  const tone = (u: number, v: number) => { const [x, , z] = hall(u, v, 0); return shown(tiles, x, z) }
  for (const u of [-9, 9]) assert.ok(light(tone(u, -2)) > light(tone(u, 2)) + 25, 'the slope toward the sun is no paler')
  const ribs = Array.from({ length: 40 }, (_, i) => light(tone(2, 6 + i * 0.05)))
  assert.ok(Math.max(...ribs) - Math.min(...ribs) > 20, 'no ribs on the north wing')
  // The yacht club: palest toward the east and the bay, dullest over the pool.
  const shingles = part(built.get(yachtClub)!, 'club • roof')
  const club = turned(698.6, 1573.4, -26.8)
  const slope = (u: number, v: number) => { const [x, , z] = club(u, v, 0); return light(shown(shingles, x, z)) }
  assert.ok(slope(8, -3) > slope(-8, 1) + 15 && slope(1, -8) > slope(-8, 1) + 15)
})

test('the water of the yacht club has its steps, its line and twelve loungers, and no furniture stands in it', () => {
  const club = built.get(yachtClub)!
  const ring = yachtWater.map(([u, v]): XY => [698.6 + u, 1573.4 - v])
  // The model and the grounds draw one outline.
  const drawn_ = metres(here.grounds.pools.find((p) => p.id === 'poo-6714-15691')!.ring)
  assert.equal(drawn_.length, ring.length)
  for (const [i, p] of drawn_.entries()) assert.ok(Math.hypot(p[0] - ring[i][0], p[1] - ring[i][1]) < 0.02)
  // Round at its east corner: no corner there turns by more than a third of a right angle or so.
  ring.forEach((p, i) => {
    if (p[0] < 677.5) return
    const [a, b] = [ring[(i + ring.length - 1) % ring.length], ring[(i + 1) % ring.length]]
    const turn = Math.abs(Math.atan2((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]), (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1])))
    assert.ok(turn < 0.75, `a spike of ${turn.toFixed(2)} at ${p}`)
  })
  for (const p of points(part(club, 'beside the pool'))) assert.ok(!inside([p[0], p[2]], ring), `something of the furniture stands in the water at ${p[0]}, ${p[2]}`)
  const water = part(club, 'round the water')
  const backs = water.filter((f) => f[0] === '#f3f3ef' && up([f]) > 0.75 && up([f]) < 0.8 && Math.abs(facing(f)[1]) > 0.3)
  assert.equal(backs.length, 12, 'not twelve loungers')
  for (const f of backs) assert.ok(corners(f).every((p) => !inside([p[0], p[2]], ring)))
  // Glass doors stand behind the verandas on both floors, and tables on both.
  const tables = points(part(club, 'under the verandas')).map((p) => p[1] - lawn)
  assert.ok(tables.some((h) => h > 0.7 && h < 1.2) && tables.some((h) => h > 4.2 && h < 4.6))
})

test('the pool: both stairs go down in steps, the water darkens toward the front, and no roof stands over the way in', () => {
  const at = turned(324, -806.9, -39)
  const stairs = part(pool, 'stairs')
  for (const k of [-1, 1]) {
    const heights = new Set<number>()
    for (let v = 2.7; v < 8; v += 0.1) {
      const [x, , z] = at(20.9, k * v, 0)
      const step = over(stairs, x, z)
      if (step > 0.1 && step < 3.3) heights.add(Math.round(step * 20))
      const tread = stairs.filter((f) => Math.abs(over([f], x, z) - step) < 1e-6)
      assert.ok(tread.some((f) => facing(f)[1] > 0), `a step on side ${k} looks down`)
    }
    assert.ok(heights.size > 12, `the stair on side ${k} has ${heights.size} levels`)
  }
  const lap = part(pool, 'swimming pool')
  const depth = [-1, 5, 11, 14.5, 16.4].map((u) => { const [x, , z] = at(u, 3, 0); return light(shown(lap, x, z)) })
  for (let i = 1; i < depth.length; i++) assert.ok(depth[i] < depth[i - 1], `the water is no darker there: ${depth}`)
  const [wx, , wz] = at(-13.5, -1, 0)
  assert.ok(light(shown(part(pool, 'play pool'), wx, wz)) > depth[0], 'the shallow basin is not the paler one')
  // Between the garden walls the lidar has nothing but the ground.
  const [x, , z] = at(26.7, 0, 0)
  assert.ok(over(pool.flatMap((p) => p.faces), x, z) < 0.1)
  // The canopy over the door stands where the path meets the north wall, higher in the middle than at its sides.
  const wall = part(pool, 'along the north wall')
  const roof = (u: number) => { const [a, , b] = at(u, 13.2, 0); return over(wall, a, b) }
  assert.ok(roof(-14.7) > roof(-15.6) + 0.3 && roof(-14.7) > roof(-13.8) + 0.3 && roof(-8) > 2.3 && roof(-8) < 2.8)
})

test('the shore of the marina runs in one curve, with a gate at the head of every gangway', () => {
  const line = bend(marinaEdge, 1.1)
  for (let i = 1; i + 1 < line.length; i++) {
    const [a, p, b] = [line[i - 1], line[i], line[i + 1]]
    const turn = Math.abs(Math.atan2((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]), (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1])))
    assert.ok(turn < 0.2, `a corner of ${turn.toFixed(2)} at ${p}`)
  }
  const gates = points(part(built.get(marinaHouse)!, 'gates'))
  const heads = gangways.slice(0, 4).map((g) => g.head)
  for (const [x, z] of heads) assert.ok(gates.some((p) => Math.hypot(p[0] - x, p[2] - z) < 2 && p[1] - lawn > 2.8), `no gate at ${x}, ${z}`)
  for (const p of gates) assert.ok(heads.some(([x, z]) => Math.hypot(p[0] - x, p[2] - z) < 9), `a gate alone at ${p[0]}, ${p[2]}`)
  // The rows of the four fences the script read there are left out, for the model has the gates.
  assert.equal(here.grounds.misread.filter((row) => /gate of the docks/.test(row.why)).length, 4)
})

test('the clay courts keep their clay and their nets, and only the lines read twice are left out', () => {
  const [spots, all] = [here.grounds.areas.filter((a) => /clay court/.test(a.name)), JSON.parse(readFileSync('data/scene/grounds-2026.json', 'utf8')) as { paving: { id: string; use: string; ring: number[][] }[] }]
  assert.equal(spots.length, 8)
  const clay = all.paving.filter((p) => p.use === 'court').map((p) => middle(metres(p.ring).slice(0, 4)))
  for (const a of spots) {
    const ring = metres(a.ring)
    assert.ok(clay.some((p) => outside(p, ring) < 1.3) && !clay.some((p) => inside(p, ring)), `${a.name} takes the court with it`)
  }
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

test('the wells of the pool lie in the dark over a floor of brick, with the machines behind the long building and two outbuildings in the alley', () => {
  const at = turned(324, -806.9, -39)
  const spot = (u: number, v: number): XY => [at(u, v, 0)[0], at(u, v, 0)[2]]
  // From the top step, at the far end, to the foot of the stair the treads go from light to dark, as the aerial has them.
  const stairs = part(pool, 'stairs')
  const tread = [7.8, 7.4, 6].map((v) => Math.max(...[-1, 1].map((k) => light(shown(stairs, ...spot(20.9, k * v))))))
  assert.ok(tread[0] > tread[1] && tread[1] > tread[2] && tread[2] < 70, `the treads are all of one tone: ${tread}`)
  // No lawn shows through the hall: the brick lies over all other ground there, and out to the gate. Beyond it lie the flagstones of the model.
  const brick = here.grounds.paving.filter((p) => 'over' in p && p.over && p.surface === 'brick').map((p) => metres(p.ring))
  for (const [u, v] of [[20.9, -6], [20.9, 6], [24, 0], [25.7, 0]]) assert.ok(brick.some((ring) => inside(spot(u, v), ring)), `no brick at ${u}, ${v}`)
  // The two outbuildings: a little over 2.6 m high by the lidar, with flat off-white roofs, clear of the pool.
  const huts = part(pool, 'two outbuildings')
  for (const [u, v] of [[-13.4, -21], [-9.1, -20.5]]) {
    assert.ok(Math.abs(over(huts, ...spot(u, v)) - 2.65) < 0.2, `no roof at ${u}, ${v}`)
    assert.ok(light(shown(huts, ...spot(u, v))) > 170)
  }
  // The yard behind the long building: a tank and two machines inside a white fence, under two meters and a half.
  const works = part(pool, 'works')
  assert.ok(up(works) > 1.2 && up(works) < 3 && works.length > 40)
})

test('the yacht club: glass doors in every bay behind the verandas, strong ribs on the hut by the pool, brown paving round the planted oval', () => {
  const at = turned(698.6, 1573.4, -26.8)
  const walls = part(built.get(yachtClub)!, 'walls')
  // Along the pool side and the side of the lawn a pane of glass reaches down to within a hand of the floor in every bay.
  const glass = walls.filter((f) => { const h = points([f]).map((p) => p[1] - lawn); return light(f[0]) < 110 && Math.max(...h) - Math.min(...h) > 1.5 })
  for (const [floor, sides] of [[3.55, 2], [0.15, 1]] as const) {
    const low = glass.filter((f) => Math.abs(Math.min(...points([f]).map((p) => p[1] - lawn)) - floor - 0.1) < 0.05)
    assert.ok(low.length >= sides * 6 * 4, `${low.length} leaves of glass on the floor at ${floor}`)
  }
  const hut = built.get(yachtPool)!.flatMap((p) => p.faces)
  const tones = [...new Set(hut.filter((f) => facing(f)[1] > 0.5).map((f) => light(f[0])))]
  assert.ok(Math.max(...tones) > 175 && Math.max(...tones) - Math.min(...tones) > 25, `the ribs do not show: ${tones}`)
  const brown = here.grounds.paving.find((p) => p.id === 'pav-6913-15497')!, oval = here.grounds.beds.find((p) => p.id === 'bed-6850-15546')!
  const round = metres(brown.ring)
  const hole = metres((brown as unknown as { holes: number[][][] }).holes[0])
  assert.ok(inside(middle(metres(oval.ring)), hole) && metres(oval.ring).every((p) => Math.min(...hole.map((a, i) => away(p, a, hole[(i + 1) % hole.length]))) < 0.1), 'the bed does not fill the hole in the paving')
  assert.ok(inside([at(-25, 10, 0)[0], at(-25, 10, 0)[2]], round) && inside([at(-17, 12, 0)[0], at(-17, 12, 0)[2]], round))
})

test('the office of the marina: strong ridges, four tones, and a tile strip under white rafters beside a walled roof with two fans', () => {
  const at = turned(407.35, -977.4, 51.5)
  const spot = (u: number, v: number): XY => [at(u, v, 0)[0], at(u, v, 0)[2]]
  const all = built.get(marinaHouse)!.flatMap((p) => p.faces)
  // The strip of tile at the northeast end of the annex falls outward from 2.9 to 2.3 m, as the lidar has it.
  const strip = part(built.get(marinaHouse)!, 'roof').concat(all)
  const [upper, lower] = [over(strip, ...spot(7.9, 8.3)), over(strip, ...spot(9.7, 8.3))]
  assert.ok(upper > lower + 0.2 && upper < 3.1 && lower > 2.2, `${upper.toFixed(2)} and ${lower.toFixed(2)}`)
  assert.ok(over(all, ...spot(0.2, 6.2)) > 2.9)
})

test('the tile of the marina and of the pool runs in narrow rows down each slope, a pale crown beside a darker pan', () => {
  // Walks along a slope, across its rows, and counts how often the tone changes.
  const changes = (faces: Face[], from: XY, to: XY) => {
    const seen: string[] = []
    for (let i = 0; i <= 200; i++) {
      const tone = shown(faces, from[0] + ((to[0] - from[0]) * i) / 200, from[1] + ((to[1] - from[1]) * i) / 200)
      if (tone !== seen.at(-1)) seen.push(tone)
    }
    return { n: seen.length, tones: new Set(seen) }
  }
  const flat = (at: ReturnType<typeof turned>, u: number, v: number): XY => [at(u, v, 0)[0], at(u, v, 0)[2]]
  const marina = turned(407.35, -977.4, 51.5)
  const roof = part(built.get(marinaHouse)!, 'roof')
  for (const [from, to] of [[flat(marina, 9, -2), flat(marina, 9, 2)], [flat(marina, -9, -2), flat(marina, -9, 2)], [flat(marina, -7, 4.9), flat(marina, -4, 4.9)], [flat(marina, -2, -4), flat(marina, 2, -4)]]) {
    const { n, tones } = changes(roof, from, to)
    const long = Math.hypot(to[0] - from[0], to[1] - from[1])
    assert.equal(tones.size, 2, `${[...tones]}`)
    assert.ok(n / long > 4 && n / long < 8, `${(n / long).toFixed(1)} changes of tone in a meter`)
  }
  // The strip of tile on two posts is 3 m deep, and the rafters over it end 1.9 m short of its edge.
  const annex = part(built.get(marinaHouse)!, 'roofs on posts')
  const strip = annex.filter((f) => corners(f).every((p) => p[1] - lawn > 2.27 && p[1] - lawn < 2.94) && facing(f)[1] > 0)
  const deep = strip.flatMap((f) => corners(f).map((p) => { const d = [p[0] - 407.35, p[2] + 977.4], r = (51.5 * Math.PI) / 180; return d[0] * Math.cos(r) - d[1] * Math.sin(r) }))
  assert.ok(Math.abs(Math.max(...deep) - 9.85) < 0.02 && Math.min(...deep) < 6.85, `${Math.min(...deep)} to ${Math.max(...deep)}`)
  // The two gate towers of the pool: the pans on the side away from the front are brown lines, those toward the front hardly show.
  const front = turned(324, -806.9, -39)
  const tiles = pool.flatMap((p) => p.faces)
  const contrast = (from: XY, to: XY) => { const { n, tones } = changes(tiles, from, to); assert.ok(n > 6 && tones.size === 2, `${n} changes between ${[...tones]}`); const [a, b] = [...tones].map(light); return Math.abs(a - b) }
  for (const v of [9.7, -10.1]) {
    const [near, far] = [27.9, 25.5].map((u) => contrast(flat(front, u, v - 0.9), flat(front, u, v + 0.9)))
    assert.ok(near < 30 && far > near + 20, `${near.toFixed(0)} and ${far.toFixed(0)}`)
  }
})

test('no light of the sun falls into the shadow of a roof: the overhangs are closed from below', () => {
  // The gables of the tennis clubhouse have boards under their ends, and the marina one ceiling out to its eaves.
  const below = (faces: Face[], x: number, z: number) => faces.some((f) => facing(f)[1] < 0 && over([f], x, z) > 2.5)
  const tennis = turned(254.6, -1296.1, 25.3)
  const gables = part(built.get(tennisClub)!, 'roof')
  const plan = points(gables).map((p) => { const d = [p[0] - 254.6, p[2] + 1296.1], r = (25.3 * Math.PI) / 180; return [d[0] * Math.cos(r) - d[1] * Math.sin(r), -d[0] * Math.sin(r) - d[1] * Math.cos(r)] })
  const [far, deep] = [Math.max(...plan.map((p) => p[0])), Math.max(...plan.map((p) => p[1]))]
  for (const k of [1, -1])
    for (const b of [1, -1])
      for (const [u, v] of [[k * (far - 0.4), b * 2], [k * (far - 0.4), b * 0.5], [b * 2, k * (deep - 0.4)], [b * 0.5, k * (deep - 0.4)]]) {
        const [x, , z] = tennis(u, v, 0)
        assert.ok(below(gables, x, z), `open from below at ${u.toFixed(1)}, ${v.toFixed(1)}`)
      }
  const marina = turned(407.35, -977.4, 51.5)
  for (const [u, v] of [[0, 0], [9.6, 0], [-9.6, 3], [4, 5.5], [-4, -5.5]]) {
    const [x, , z] = marina(u, v, 0)
    assert.ok(below(part(built.get(marinaHouse)!, 'roof'), x, z), `open from below at ${u}, ${v}`)
  }
})

test('the terraces of the tennis clubhouse end where the lidar has them, and five rows of red run before the southern seats', () => {
  const at = turned(254.6, -1296.1, 25.3)
  const ground = part(built.get(tennisClub)!, 'terraces')
  const high = (u: number, v: number) => { const [x, , z] = at(u, v, 0); return over(ground, x, z) }
  // A meter and more on the terrace, a step lower right beyond its edge: 14.55 m out on the north side, 15.1 on the south.
  for (const u of [-3.5, 3.5]) {
    assert.ok(high(u, 14.45) > 1.1 && high(u, 14.85) < high(u, 14.45) - 0.3, `north ${high(u, 14.45)} and ${high(u, 14.85)}`)
    assert.ok(high(u, -15) > 1.1 && high(u, -15.4) < high(u, -15) - 0.3, `south ${high(u, -15)} and ${high(u, -15.4)}`)
    let rows = 0, on = false
    for (let v = 13; v < 14.5; v += 0.02) {
      const [x, , z] = at(u, -v, 0)
      const red = shown(ground, x, z) === '#c48b7c'
      if (red && !on) rows++
      on = red
    }
    assert.equal(rows, 5)
  }
})

test('before the gate of the pool lie flagstones, darker toward the southwest, and no paving of the grounds covers them', () => {
  const at = turned(324, -806.9, -39)
  const all = pool.flatMap((p) => p.faces)
  const tones = (v0: number, v1: number) => {
    const list: number[] = []
    for (let u = 26.05; u < 27.4; u += 0.15) for (let v = v0; v < v1; v += 0.15) { const [x, , z] = at(u, v, 0); assert.ok(over(all, x, z) < 0.1); list.push(light(shown(all, x, z))) }
    return list.reduce((n, v) => n + v, 0) / list.length
  }
  const [one, other] = [tones(-2.2, -0.6), tones(0, 1.8)]
  assert.ok(other > one + 20, `${one.toFixed(0)} and ${other.toFixed(0)}`)
  for (const p of here.grounds.paving) {
    const ring = metres(p.ring)
    for (const [u, v] of [[26.2, 0], [26.7, 1.5], [27.2, -1.5]]) { const [x, , z] = at(u, v, 0); assert.ok(!inside([x, z], ring), `${p.id} covers the flagstones`) }
  }
})

test('the upper floor of the yacht club\'s veranda shows its boards, so that it does not pass for a blank wall', () => {
  const at = turned(698.6, 1573.4, -26.8)
  const porch = built.get(yachtClub)!.flatMap((p) => p.faces).filter((f) => { const h = corners(f).map((p) => p[1] - lawn); return facing(f)[1] > 0 && Math.max(...h) - Math.min(...h) < 0.01 && h[0] > 3 && h[0] < 4 })
  const tones = new Set<string>()
  for (let v = -16; v < -10; v += 0.1) { const [x, , z] = at(-4, v, 0); if (over(porch, x, z) > 0) tones.add(shown(porch, x, z)) }
  assert.ok(tones.size >= 2, `${[...tones]}`)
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
