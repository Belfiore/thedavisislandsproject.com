// Scene dressing: the tones, rims, windows and rooftop plant laid over the measured masses, the
// greenery planted by rule, and the docks and boats. None of it is a record, and each test here
// holds it to that: it never moves a measured height, it says what it is, and it is the same on
// every visit.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { local, type AtlasData } from '../src/atlas/geo'
import { dispose, earth, geometry } from '../src/atlas/geometry'
import { chance, crown, flora, placing, planting, type Grounds, type Plant, type XY } from '../src/atlas/flora'
import { afloat, craft, fixed, harbour, lengths, marina, moorings, quays, spines } from '../src/atlas/marina'
import { shoreField, waterLevel } from '../src/atlas/water'
import type { Face, Model } from '../src/atlas/street/parts'
import { finishOf } from '../src/atlas/street/parts'
import { dress, glazed, island, levels, outline, plain, tiers, tints } from '../src/atlas/street/surround'
import { planted } from '../src/atlas/street/props'
import { promenade } from '../src/atlas/street/promenade'
import { present } from '../src/content/village'
import { islandBuildings } from '../src/content/island'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const land = atlas.land.map((ring) => ring.map((p) => local(p) as XY))
const shore = shoreField(land)
const tops = (faces: Face[]) => Math.max(...faces.flatMap(([, ...corners]) => (corners as number[][]).map((c) => c[1])))
const area = (ring: XY[]) => Math.abs(ring.reduce((n, [x, y], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2)
const inside = ([x, y]: XY, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, e] = ring[j]
    if (b > y !== e > y && x < ((c - a) * (y - b)) / (e - b) + a) hit = !hit
  }
  return hit
}
const hospital = islandBuildings.find((b) => b.id === 'city-392785')!

test('the dressing never moves a measured height, and says that it is illustrative', () => {
  const model: Model = []
  const drawn = island(model, islandBuildings, present, false, true)
  assert.equal(drawn.length, islandBuildings.length)
  const all = new Set<string>(Object.values(tints).flat())
  for (const tone of Object.values(plain)) all.add(tone)
  all.add('#f0ebdf')
  let dressed = 0
  for (const { building: b } of drawn) {
    const mass = model.find((p) => p.name === 'Building • ' + b.id)!,
      extra = model.find((p) => p.name === 'Dressing • ' + b.id)
    // The mass keeps its measured source; nothing drawn on or in it rises above the highest return.
    assert.ok(mass.from && mass.from.confidence !== 'interpreted' ? true : mass.from, b.id)
    for (const part of [mass, extra]) {
      if (!part?.faces.length) continue
      const top = tops(part.faces) - 0.76 - 0.16
      assert.ok(top <= b.height.top + 0.05, `${part.name} drawn to ${top.toFixed(2)} of ${b.height.top}`)
    }
    assert.ok(tops(mass.faces) - 0.76 - 0.16 >= b.height.eave - 0.05, b.id + ' stands lower than its eave')
    // Walls and roofs take only the dressing's own tones.
    for (const [paint] of mass.faces) assert.ok(all.has(paint), `${b.id} ${paint}`)
    assert.equal(mass.finish, undefined)
    if (!extra) continue
    assert.equal(extra.from?.confidence, 'interpreted')
    assert.equal(extra.from?.source, 'Scene dressing')
    assert.match(extra.from!.basis!, /Illustrative/)
    assert.equal(extra.signs.length, 0, 'the dressing letters nothing')
    if (extra.faces.length) dressed++
    // Windows are glass and rooftop plant is metal, and nothing else is added.
    for (const [paint] of extra.faces) assert.ok(finishOf(extra, paint) === 'glass' || finishOf(extra, paint) === 'metal', `${b.id} ${paint}`)
    if (extra.faces.some(([paint]) => finishOf(extra, paint) === 'glass')) assert.ok(glazed(b), b.id + ' is too small for windows')
  }
  assert.ok(dressed > 150, `${dressed} buildings carry windows or plant`)
  // The undressed record is untouched by any of this: neutral tones, and no dressing parts.
  const record: Model = []
  island(record, islandBuildings.slice(0, 300), present, false)
  assert.equal(record.length, 300)
  for (const p of record) for (const [paint] of p.faces) assert.ok(Object.values(plain).includes(paint))
})

test('the dressing is the same on every visit, and varied across the island', () => {
  for (const b of islandBuildings.slice(0, 400)) assert.deepEqual(dress(b), dress(b))
  const walls = new Map<string, number>(),
    roofs = new Set<string>()
  for (const b of islandBuildings) {
    const tones = dress(b)
    walls.set(tones.wall, (walls.get(tones.wall) ?? 0) + 1)
    roofs.add(tones.slope)
    for (const tone of Object.values(tones)) assert.match(tone, /^#[0-9a-f]{6}$/)
  }
  assert.ok(walls.size >= 12 && roofs.size >= 8, `${walls.size} wall tones, ${roofs.size} roof tones`)
  // No one tone takes over: the island is not one colour.
  assert.ok(Math.max(...walls.values()) < islandBuildings.length * 0.25)
  // Warm and pale: every wall tone is light, and none is a saturated colour.
  for (const tone of walls.keys()) {
    const c = new T.Color(tone).getHSL({ h: 0, s: 0, l: 0 })
    assert.ok(c.l > 0.55 && c.s < 0.62, `${tone} is not a stucco tone`)
  }
})

test('Tampa General steps up to its measured peak, each level inside the one below', () => {
  assert.equal(hospital.roof.type, 'flat')
  const steps = levels(hospital)
  // The deck, the median, an assumed level halfway, and the highest return.
  assert.deepEqual(steps.map(([h]) => +h.toFixed(2)), [hospital.height.value, +((hospital.height.value + hospital.height.top) / 2).toFixed(2), hospital.height.top])
  assert.ok(steps.every(([, share], i) => share > 0 && share <= 0.5 && (i === 0 || share < steps[i - 1][1])))
  const ring = outline(hospital.ring)
  const drawn = tiers(hospital, ring, (hospital.holes ?? []).map((h) => outline(h).reverse()))
  assert.equal(drawn.length, 3)
  let below = area(ring)
  drawn.forEach((tier, i) => {
    const roofs = tier.roofs.reduce((n, r) => n + area(r), 0)
    assert.ok(roofs > 20 && roofs < below + 1, `level ${i} covers ${roofs.toFixed(0)} m² over ${below.toFixed(0)}`)
    // About the share of the outline the lidar summary puts at that height, to within a half.
    assert.ok(roofs / area(ring) < steps[i][1] * 1.5 + 0.02, `level ${i} covers ${((100 * roofs) / area(ring)).toFixed(0)}%`)
    assert.ok(tier.top > tier.base && (i === 0 || Math.abs(tier.base - drawn[i - 1].top) < 1e-6))
    for (const r of tier.roofs) for (const p of r) assert.ok(inside(p, ring) || ring.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.5), 'a level overhangs the outline')
    for (const w of tier.walls) assert.ok(Math.abs(Math.hypot(...w.out) - 1) < 1e-6)
    below = roofs
  })
  assert.ok(Math.abs(drawn.at(-1)!.top - 0.16 - hospital.height.top) < 0.01)
  // A building whose returns all lie near its deck has no steps, and a pitched roof never has.
  const level = islandBuildings.find((b) => b.roof.type === 'flat' && b.height.top - (b.roof.deck ?? b.height.value) < 1)!
  assert.deepEqual(levels(level), [])
  assert.deepEqual(tiers(level, outline(level.ring)), [])
  // From far off the hospital still steps; a house does not.
  const far: Model = []
  const [tall] = island(far, [hospital], present, true)
  assert.equal(tall.massing, 'stepped, schematic')
  assert.ok(Math.abs(tops(far[0].faces) - 0.76 - 0.16 - hospital.height.top) < 0.01)
})

// A small made-up town for the planting rules: two streets, a park, a pitch and a few houses on a
// rectangle of land 400 m by 500 m with water all round.
const grounds: Grounds = {
  streets: [
    { id: 1, points: [[0, 0], [300, 0]], width: 9, major: true },
    { id: 2, points: [[150, -200], [150, 200]], width: 7, major: false },
  ],
  ways: [
    { points: [[0, 0], [300, 0]], width: 9 },
    { points: [[150, -200], [150, 200]], width: 7 },
    { points: [[20, 60], [120, 60]], width: 3 },
  ],
  parks: [{ id: 3, ring: [[20, 30], [120, 30], [120, 110], [20, 110]] }],
  kept: [[[200, 40], [260, 40], [260, 90], [200, 90]]],
  buildings: Array.from({ length: 12 }, (_, i) => {
    const x = 20 + (i % 6) * 45,
      z = i < 6 ? -60 : -140
    return { id: 100 + i, ring: [[x, z], [x + 18, z], [x + 18, z + 12], [x, z + 12]] as XY[] }
  }),
  toWater: (x, z) => Math.max(0, Math.min(x + 50, 350 - x, z + 250, 250 - z)),
  surveyed: (x, z) => x > 280 && z < -100,
  modelled: (x, z) => x < 10 && z > 150,
}
const reach = (p: XY, a: XY, b: XY) => {
  const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)) : 0
  return Math.hypot(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1]))
}

test('greenery is planted by rule: beside streets and houses and in parks, never on them or in the water', () => {
  const plants = planting(grounds)
  assert.deepEqual(planting(grounds), plants, 'the same on every visit')
  const count = (kind: string) => plants.filter((p) => p.kind === kind).length
  assert.ok(count('oak') >= 10 && count('sabal') + count('royal') >= 4 && count('shrub') >= 10, JSON.stringify(Object.fromEntries(['oak', 'sabal', 'royal', 'shrub', 'hedge'].map((k) => [k, count(k)]))))
  for (const p of plants) {
    const at: XY = [p.x, p.z],
      tree = p.kind === 'oak' || p.kind === 'sabal' || p.kind === 'royal'
    assert.ok(grounds.toWater(p.x, p.z) > 0, `a ${p.kind} in the water at ${at}`)
    assert.ok(!grounds.modelled(p.x, p.z), `a ${p.kind} on the modelled street`)
    for (const b of grounds.buildings) assert.ok(!inside(at, b.ring), `a ${p.kind} inside house ${b.id}`)
    for (const k of grounds.kept) assert.ok(!inside(at, k), `a ${p.kind} on the pitch`)
    // No trunk or shrub stands on a carriageway.
    for (const w of grounds.ways) assert.ok(reach(at, w.points[0], w.points[1]) >= w.width / 2, `a ${p.kind} on a road at ${at}`)
    if (tree) assert.ok(!grounds.surveyed(p.x, p.z), 'a tree planted by rule where surveyed crowns stand')
    assert.ok(p.tone >= 0 && p.tone <= 1 && Number.isFinite(p.turn))
    // Natural sizes: an oak's crown, a palm's height, a shrub's spread, a hedge's length.
    if (p.kind === 'oak') assert.ok(p.size >= 3 && p.size <= 9 && p.tall! > p.size)
    if (p.kind === 'sabal') assert.ok(p.size >= 6 && p.size <= 12)
    if (p.kind === 'royal') assert.ok(p.size >= 11 && p.size <= 18.5)
    if (p.kind === 'shrub') assert.ok(p.size >= 0.4 && p.size <= 2.5)
    if (p.kind === 'hedge') assert.ok(p.size >= 1.5 && (p.tall ?? 1) <= 2)
  }
  // Street trees line the boulevard on both sides.
  const lining = plants.filter((p) => (p.kind === 'oak' || p.kind === 'royal' || p.kind === 'sabal') && Math.abs(p.z) < 12 && p.x > 5 && p.x < 295)
  assert.ok(lining.some((p) => p.z > 0) && lining.some((p) => p.z < 0) && lining.length >= 12, `${lining.length} trees along the boulevard`)
  // Plants vary: no two oaks are alike in size, turn and tone.
  const oaks = plants.filter((p) => p.kind === 'oak')
  assert.ok(new Set(oaks.map((p) => p.size.toFixed(2))).size > oaks.length * 0.8)
  assert.ok(new Set(oaks.map((p) => p.turn.toFixed(2))).size > oaks.length * 0.8)
  assert.ok(chance(3, 4, 5) === chance(3, 4, 5) && chance(3, 4, 5) !== chance(4, 3, 5) && chance(1) >= 0 && chance(1) < 1)
})

test('a lidar crown is drawn as tall and as wide as it was found, its kind read from its shape', () => {
  assert.equal(crown(0, 0, 9, 5, 1).kind, 'oak')
  assert.equal(crown(0, 0, 9, 1.8, 1).kind, 'sabal')
  assert.equal(crown(0, 0, 16, 2, 1).kind, 'royal')
  // A low, narrow crown is a small tree, not a palm.
  assert.equal(crown(0, 0, 4, 1.5, 1).kind, 'oak')
  const oak = crown(10, 20, 11, 6, 3),
    palm = crown(10, 20, 14, 2, 4)
  // An oak's crown is as wide as measured and its height follows the lidar, within the form's limits.
  const s = new T.Vector3()
  placing(oak).decompose(new T.Vector3(), new T.Quaternion(), s)
  assert.ok(Math.abs(s.x - 6) < 1e-6 && Math.abs(s.z - 6) < 1e-6 && Math.abs(s.y * 1.62 - 11) < 0.5)
  placing(palm).decompose(new T.Vector3(), new T.Quaternion(), s)
  assert.ok(Math.abs(s.y - 14) < 1e-6)
  assert.deepEqual(crown(10, 20, 11, 6, 3), oak)
})

test('greenery is instanced: one mesh a kind and level of detail, detailed only near the view', () => {
  const plants: Plant[] = [...planting(grounds), crown(60, 150, 12, 6, 1), crown(70, 160, 15, 1.9, 2)]
  const green = flora(plants)
  const meshes = green.group.children as T.InstancedMesh[]
  assert.ok(meshes.length <= 8 && meshes.every((m) => m instanceof T.InstancedMesh && m.castShadow && !m.receiveShadow))
  assert.equal(Object.values(green.counts).reduce((n, v) => n + v, 0), plants.length)
  const triangles = (m: T.InstancedMesh) => ((m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3) * m.count
  const drawn = (kind: string) => meshes.filter((m) => m.name === kind).reduce((n, m) => n + m.count, 0)
  // From afar every tree is plain and shrubs, smaller than a pixel, are not drawn at all.
  assert.ok(green.detail(false, new T.Vector3(), 0))
  const far = meshes.reduce((n, m) => n + triangles(m), 0)
  assert.equal(drawn('oak'), green.counts.oak)
  assert.equal(drawn('shrub'), 0)
  // Close in, the plants near the middle of the view are drawn in full and every tree is still drawn once.
  assert.ok(green.detail(true, new T.Vector3(150, 0, 0), 120))
  assert.equal(drawn('oak'), green.counts.oak)
  assert.ok(drawn('shrub') > 0 && drawn('shrub') <= green.counts.shrub!)
  assert.ok(meshes.reduce((n, m) => n + triangles(m), 0) > far)
  // A small move of the view changes nothing, so no shadow is redrawn for it.
  assert.equal(green.detail(true, new T.Vector3(152, 0, 1), 120), false)
  // A detailed oak is a few hundred triangles, a plain one under a hundred: thousands of them stay cheap.
  const [near, plainOak] = meshes.filter((m) => m.name === 'oak').map((m) => (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3)
  assert.ok(near > 300 && near < 1200 && plainOak < 100, `${near} and ${plainOak} triangles an oak`)
  let gone = 0
  for (const m of meshes) m.geometry.addEventListener('dispose', () => gone++)
  green.dispose()
  assert.equal(gone, meshes.length, 'every geometry is let go on leaving the map')
})

test('the island is planted within a budget, with lawns and asphalt under it', () => {
  const { greenery, town, terrain } = geometry(atlas, shore)
  const { oak = 0, sabal = 0, royal = 0, shrub = 0, hedge = 0 } = greenery.counts
  assert.ok(oak > 1200 && oak < 4000 && sabal + royal > 800 && shrub > 2000 && shrub < 9000 && hedge > 50, JSON.stringify(greenery.counts))
  const meshes = greenery.group.children as T.InstancedMesh[]
  const cost = () => meshes.reduce((n, m) => n + ((m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3) * m.count, 0)
  greenery.detail(false, new T.Vector3(), 0)
  assert.ok(cost() < 300000, `${cost()} triangles of greenery over the whole island`)
  greenery.detail(true, new T.Vector3(0, 0, 0), 300)
  assert.ok(cost() < 900000, `${cost()} triangles of greenery in a close view`)
  // The surveyed street trees of the Village are the street model's own: none is planted over them by rule.
  assert.ok(planted().length > 50)
  assert.notEqual(earth.grass, earth.asphalt)
  greenery.dispose()
  dispose(town)
  dispose(terrain)
})

test('docks and boats: every boat floats clear of the shore and of its neighbours, the same on every visit', () => {
  const docks = marina(atlas, shore)
  const { decks, piles, boats, buoys } = docks.plan
  assert.ok(boats.length > 120 && boats.length < 320, `${boats.length} boats`)
  assert.ok(decks.length > 100 && piles.length > 300 && buoys.length > 10)
  // Every pier and dock the map records is drawn.
  const mapped = [...atlas.areas.filter((a) => a.kind === 'pier'), ...atlas.lines.filter((l) => l.kind === 'pier')].map((p) => p.id)
  assert.ok(mapped.length >= 6)
  for (const id of mapped) assert.ok(decks.some((d) => d.mapped === id), `mapped pier ${id} is not drawn`)
  for (const d of decks) {
    assert.ok(d.ring.length >= 3 && (d.of === 'timber' || d.of === 'concrete'))
    // Fixed piers stand at one level, floats ride at another, and gangways slope between the two.
    assert.ok(d.top >= afloat - 0.01 && d.top <= fixed + 0.01, `a deck at ${d.top}`)
  }
  for (const p of piles) assert.ok(p.top > waterLevel + 0.5 && p.top < 4)
  const kinds = new Set(boats.map((b) => b.kind))
  assert.deepEqual([...kinds].sort(), ['cruiser', 'runabout', 'skiff', 'sloop'])
  for (const b of boats) {
    // In the water, with at least a couple of metres between its middle and any land.
    assert.ok(shore.toLand(b.x, b.z) >= 2, `a ${b.kind} aground at ${b.x.toFixed(0)}, ${b.z.toFixed(0)}`)
    assert.ok(!land.some((ring) => inside([b.x, b.z], ring)))
    const [low, high] = lengths[b.kind]
    assert.ok(b.length >= low && b.length <= high && b.tone >= 0 && b.tone <= 1, `${b.kind} ${b.length}`)
  }
  // No two boats lie in one berth.
  for (let i = 0; i < boats.length; i++) for (let j = i + 1; j < boats.length; j++) assert.ok(Math.hypot(boats[i].x - boats[j].x, boats[i].z - boats[j].z) > 3.5, `boats ${i} and ${j} overlap`)
  // The three harbours the brief names are all there: the yacht club's docks and moorings, and Marjorie Park.
  const near = (x: number, z: number, r: number) => boats.filter((b) => Math.hypot(b.x - x, b.z - z) < r).length
  for (const s of spines) assert.ok(near((s.line[0][0] + s.line[1][0]) / 2, (s.line[0][1] + s.line[1][1]) / 2, 120) >= 6, s.name)
  for (const q of quays) assert.ok(near((q.west + q.east) / 2, (q.north + q.south) / 2, 150) >= 6, q.name)
  assert.ok(boats.filter((b) => b.x > moorings.west && b.x < moorings.east && b.z > moorings.north && b.z < moorings.south).length >= 10)
  // Sailboats carry masts: the tallest thing afloat is a sloop.
  const high = (kind: keyof typeof craft) => {
    const f = craft[kind].form()
    return Math.max(...Array.from({ length: f.positions.length / 3 }, (_, i) => f.positions[i * 3 + 1]))
  }
  assert.ok(high('sloop') > 8 && high('sloop') > high('cruiser') * 2 && high('skiff') < 2)
  // The same harbour every time.
  const again = harbour(
    land,
    shore,
    [...atlas.areas.filter((a) => a.kind === 'pier').map((a) => ({ id: a.id, ring: a.p.map(local) as XY[] })), ...atlas.lines.filter((l) => l.kind === 'pier').map((l) => ({ id: l.id, line: l.p.map(local) as XY[] }))],
    atlas.buildings.map((b): XY => {
      const p = b.p.map(local)
      return [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length]
    }),
  )
  assert.deepEqual(again.boats, boats)
  // One mesh for the decks, one for the piles, one for each kind of boat: a handful of draw calls.
  let calls = 0,
    gone = 0
  docks.group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    calls++
    o.geometry.addEventListener('dispose', () => gone++)
  })
  assert.ok(calls <= 8, `${calls} draw calls`)
  docks.dispose()
  assert.equal(gone, calls)
})

test('the street’s own trees and lamps are crafted within the triangle budget', () => {
  const model: Model = []
  promenade(model, present)
  const triangles = (faces: Face[]) => faces.reduce((n, f) => n + f.length - 3, 0)
  const oak = model.find((p) => p.name === 'Broadleaf tree • large crown')!,
    small = model.find((p) => p.name === 'Broadleaf tree • small crown')!,
    palm = model.find((p) => p.name === 'Palm')!
  assert.ok(triangles(oak.faces) > 2500 && triangles(oak.faces) < 5200 && triangles(small.faces) < triangles(oak.faces) * 0.6)
  assert.ok(triangles(palm.faces) > 500 && triangles(palm.faces) < 1400)
  // An oak has a trunk, limbs, dark hearts to its leaf clusters and leaves in five greens, lighter above.
  const greens = new Set(oak.faces.map(([paint]) => paint))
  assert.ok(greens.size >= 12, `${greens.size} tones in an oak`)
  const leaves = oak.faces.filter(([paint]) => ['#3d5932', '#4c6935', '#607b3c', '#6f8b43', '#80954b'].includes(paint))
  const mean = (paint: string) => {
    const mine = leaves.filter(([p]) => p === paint)
    return mine.reduce((n, [, a]) => n + a[1], 0) / mine.length
  }
  assert.ok(mean('#80954b') > mean('#3d5932') + 0.8 && mean('#607b3c') > mean('#3d5932') && mean('#80954b') > mean('#607b3c'), 'the light leaves are not above the dark ones')
  // A palm's leaves hang below its head as well as rising above it.
  const head = Math.max(...palm.faces.filter(([paint]) => paint === '#8a7558').flatMap(([, ...c]) => (c as number[][]).map((q) => q[1])))
  const fronds = palm.faces.filter(([paint]) => ['#657530', '#536b37', '#718541', '#889744'].includes(paint)).flatMap(([, ...c]) => (c as number[][]).map((q) => q[1]))
  assert.ok(Math.max(...fronds) > head + 0.8 && Math.min(...fronds) < head - 0.8)
  // Lanterns: a base, a shaft, an arm and a glass bowl.
  const lamp = model.find((p) => /^Street light/.test(p.name) && p.faces.length > 150)
  assert.ok(lamp && lamp.faces.some(([paint]) => paint === '#f1e4b8'))
  // Stop signs: a red face inside a white border on one plane, metal behind, and the word.
  const signs = model.find((p) => p.name === 'Racks, lamps and signs')!
  assert.equal(signs.signs.filter((s) => s.text === 'STOP').length, 4)
  assert.ok(signs.faces.filter(([paint]) => paint === '#b4392b').length === 32 && signs.faces.some(([paint]) => finishOf(signs, paint) === 'metal'))
})
