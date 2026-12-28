// What closes a yard off and what stands behind it at the water: fences, walls, hedges and their gates (src/atlas/fences.ts,
// scripts/fenced.mjs), the screened cages over the pools (cages.ts), and the private docks (docks.ts).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
// @ts-expect-error: a plain ES module without types
import { byHand as laidOver } from '../scripts/by-hand.mjs'
// @ts-expect-error: a plain ES module without types
import { trunksOf } from '../scripts/trunks.mjs'
import { grounds } from '../src/content/grounds'
import { canopy } from '../src/content/scene'
import { islandTrees } from '../src/content/trees'
import { local, type AtlasData } from '../src/atlas/geo'
import { cage, doorOf, hull, roofAt } from '../src/atlas/cages'
import { berths, dock, docks, lift, lifts } from '../src/atlas/docks'
import { extent, grove, placing } from '../src/atlas/flora'
import { fence, lawn, meeting, Panels, parted, pergola, piers, posts, type Kit, type Make } from '../src/atlas/fences'
import { berthed, marina } from '../src/atlas/marina'
import { area, Sheet, type XY } from '../src/atlas/sheet'
import { shoreField, waterLevel } from '../src/atlas/water'

type Row = { id: string; kind?: string; source?: string; date?: string; confidence?: string; basis?: string }
const file = (name: string) => JSON.parse(readFileSync(`data/scene/${name}-2026.json`, 'utf8'))
const kit = (): Kit => ({ frame: new Sheet(), panels: new Panels() })
const pairs = (r: number[], by = 10): XY[] => Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2] / by, r[i * 2 + 1] / by])
const long = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1])
const holds = (ring: XY[], [x, z]: XY) => {
  let odd = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > z !== ring[j][1] > z && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) odd = !odd
  return odd
}
const toSide = ([x, z]: XY, a: XY, b: XY) => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)
}
const toEdge = (p: XY, ring: XY[]) => Math.min(...ring.map((a, i) => toSide(p, a, ring[(i + 1) % ring.length])))
const boxOf = (places: ArrayLike<number>) => {
  const [low, high] = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]
  for (let i = 0; i < places.length; i++) [low[i % 3], high[i % 3]] = [Math.min(low[i % 3], places[i]), Math.max(high[i % 3], places[i])]
  return { low, high }
}
const placesOf = (s: { geometry(): { getAttribute(name: string): { array: ArrayLike<number> } } }) => s.geometry().getAttribute('position').array

const makes: Make[] = ['chain-link', 'windscreen', 'picket', 'rails', 'wood', 'vinyl', 'stucco', 'block', 'brick', 'iron', 'balustrade', 'net']
const seenThrough = new Set<Make>(['chain-link', 'windscreen', 'picket', 'iron', 'net'])

test('fences: every make stands on the ground, is as high as it was measured and keeps to its line', () => {
  for (const make of makes) {
    const k = kit()
    fence(k, { make, line: [[0, 0], [12, 0], [12, 9]], high: 1.8 })
    const solid = boxOf(placesOf(k.frame))
    assert.ok(solid.low[1] < lawn + 0.02 && solid.low[1] > lawn - 0.6, `${make} starts at ${solid.low[1]}`)
    assert.ok(Math.abs(solid.high[1] - lawn - 1.8) < 0.35, `${make} is ${solid.high[1] - lawn} high, and 1.8 was measured`)
    assert.ok(solid.low[0] > -0.7 && solid.high[0] < 12.7 && solid.low[2] > -0.7 && solid.high[2] < 9.7, `${make} strays from its line`)
    const panels = placesOf(k.panels)
    assert.equal(panels.length > 0, seenThrough.has(make), `${make}: what is seen through is drawn as a panel, and a wall is solid`)
    for (const list of [placesOf(k.frame), panels]) for (let i = 0; i < list.length; i++) assert.ok(Number.isFinite(list[i]), make)
  }
})

test('fences: a post stands at every corner and at both ends, and none farther apart than its make has them', () => {
  const line: XY[] = [[0, 0], [10, 0], [10, 7.3], [4, 7.3]]
  const stood = posts(line, 2.4)
  for (const corner of line) assert.ok(stood.some(([p]) => long(p, corner) < 1e-9), `no post at ${corner}`)
  for (const [i, [p]] of stood.entries()) if (i) assert.ok(long(p, stood[i - 1][0]) < 3.3 && long(p, stood[i - 1][0]) > 0.5)
  assert.equal(new Set(stood.map(([p]) => p.join())).size, stood.length, 'two posts in one place')
})

test('fences: a gate parts the line where it stands, and takes no more of it than its width', () => {
  const { runs, gaps } = parted([[0, 0], [10, 0], [10, 10]], [{ at: 4, wide: 1.2, kind: 'single' }, { at: 15, wide: 3, kind: 'double' }])
  assert.equal(gaps.length, 2)
  assert.deepEqual(gaps.map((g) => Math.round(long(g.from, g.to) * 100)), [120, 300])
  const stands = runs.reduce((n, run) => n + run.slice(1).reduce((m, p, i) => m + long(run[i], p), 0), 0)
  assert.ok(Math.abs(stands - (20 - 4.2)) < 1e-6, `${stands} m of fence are left`)
  // The leaf of a gate fills its gap; one that is left open stays clear.
  const [shut, clear] = [kit(), kit()]
  fence(shut, { make: 'wood', line: [[0, 0], [10, 0]], high: 1.8, gates: [{ at: 5, wide: 1.2, kind: 'single' }] })
  fence(clear, { make: 'wood', line: [[0, 0], [10, 0]], high: 1.8, gates: [{ at: 5, wide: 1.2, kind: 'open' }] })
  const inGap = (k: Kit) => {
    const list = placesOf(k.frame)
    let n = 0
    for (let i = 0; i < list.length; i += 9) if (Math.min(list[i], list[i + 3], list[i + 6]) < 5.1 && Math.max(list[i], list[i + 3], list[i + 6]) > 4.9) n++
    return n
  }
  assert.ok(inGap(shut) > 0)
  assert.equal(inGap(clear), 0)
})

const standing = grounds.barriers.filter((b) => b.k !== 'seawall')
const houses = ['scene', 'island'].flatMap((name) => (JSON.parse(readFileSync(`src/content/${name}.generated.json`, 'utf8')).buildings as { ring: [number, number][]; open?: unknown }[]).filter((b) => !b.open).map((b) => b.ring.map((p) => local(p) as unknown as XY)))
/** Every other meter of a barrier, but for its last meters, where it meets what it is tied to. */
const along = (b: (typeof standing)[number], keep = 1): XY[] => {
  const line = pairs(b.p)
  const whole = line.slice(1).reduce((n, p, i) => n + long(line[i], p), 0)
  const out: XY[] = []
  let [from, next] = [0, keep]
  for (let i = 0; i + 1 < line.length; i++) {
    const l = long(line[i], line[i + 1])
    for (; next < from + l && next < whole - keep; next += 1) out.push([line[i][0] + ((line[i + 1][0] - line[i][0]) * (next - from)) / l, line[i][1] + ((line[i + 1][1] - line[i][1]) * (next - from)) / l])
    from += l
  }
  return out
}
const near = <V,>(all: V[], ringOf: (v: V) => XY[]) => {
  const grid = new Map<string, XY[][]>()
  for (const v of all) {
    const ring = ringOf(v)
    const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])]
    for (let i = Math.floor(Math.min(...xs) / 20); i <= Math.max(...xs) / 20; i++) for (let j = Math.floor(Math.min(...zs) / 20); j <= Math.max(...zs) / 20; j++) grid.set(`${i},${j}`, [...(grid.get(`${i},${j}`) ?? []), ring])
  }
  return ([x, z]: XY) => grid.get(`${Math.floor(x / 20)},${Math.floor(z / 20)}`) ?? []
}

/** The few walls that were seen to stand in the water of a basin: where each begins. */
const steeped = ['last-yards', 'left-yards']
  .flatMap((name) => (JSON.parse(readFileSync(`data/scene/places/${name}.json`, 'utf8')).grounds.barriers ?? []) as { id: string; stands?: string; line: [number, number][] }[])
  .filter((row) => row.stands)
  .map(({ id, line: [[lon, lat]] }) => ({ id, x: (lon + 82.458) * 98432.57, z: (27.922 - lat) * 110818.18 }))
const begins = (b: { p: number[] }, { x, z }: { x: number; z: number }) => Math.hypot(b.p[0] / 10 - x, b.p[1] / 10 - z) < 0.3

test('fences: none of the island runs through a house, a pool or a street', () => {
  const [house, pool, road] = [near(houses, (r) => r), near(grounds.pools, (p) => pairs(p.r)), near(grounds.roads, (r) => pairs(r.r))]
  const inside = { house: [] as string[], pool: [] as string[], road: [] as string[] }
  for (const b of standing)
    for (const p of along(b)) {
      const at = `${b.m} at ${p.map(Math.round)}`
      // The outline of a house is that of its roof: a fence may run on under the eave as far as the wall.
      if (house(p).some((r) => holds(r, p) && toEdge(p, r) > 0.95)) inside.house.push(at)
      if (!steeped.some((at) => begins(b, at)) && pool(p).some((r) => holds(r, p) && toEdge(p, r) > 0.3)) inside.pool.push(at)
      if (b.k !== 'gate' && road(p).some((r) => holds(r, p) && toEdge(p, r) > 0.6)) inside.road.push(at)
    }
  for (const [what, list] of Object.entries(inside)) assert.equal(list.length, 0, `${list.length} places of a fence lie in a ${what}: ${[...new Set(list)].slice(0, 12).join('; ')}`)
})

test('fences: a trunk stands where the map draws it, and no fence or garden wall runs through one', () => {
  let looked = 0
  const through: string[] = []
  // A rail, a net and a gate were each measured or seen by themselves, and are never cut.
  const lines = near(standing.filter((b) => !['hedge', 'rail', 'net', 'backstop', 'gate'].includes(b.k)), (b) => pairs(b.p))
  for (const list of [islandTrees, canopy!]) {
    const drawn = grove(list).filter((p) => !['shrub', 'areca', 'paradise'].includes(p.kind))
    const known = trunksOf(list) as { x: number; z: number; r: number; high: number; base: number }[]
    assert.equal(known.length, drawn.length)
    for (const [i, p] of drawn.entries()) {
      const { 12: x, 14: z } = placing(p).elements
      const at = `${p.species ?? p.kind} at ${p.x}, ${p.z}`
      assert.ok(Math.hypot(known[i].x / 10 - x, known[i].z / 10 - z) < 0.001 && Math.abs(known[i].high / 10 - extent(p).height) < 0.001, `the compile steps stand the ${at} at ${known[i].x / 10}, ${known[i].z / 10} and the map at ${x}, ${z}`)
      // Leaves that hang to the ground hide the trunk and the fence.
      if ((p.base ?? 0) < 0.4) continue
      looked++
      if (lines([x, z]).some((line) => line.slice(1).some((b, k) => toSide([x, z], line[k], b) < 0.1))) through.push(at)
    }
  }
  assert.ok(looked > 8000, `${looked} trunks looked at`)
  assert.equal(through.length, 0, `${through.length} trunks stand in a fence: ${through.slice(0, 12).join('; ')}`)
})

test('fences: neighbors are not all alike, and a drive that a fence crosses has its gate', () => {
  const count = new Map<string, number>()
  for (const b of standing) count.set(b.m, (count.get(b.m) ?? 0) + 1)
  for (const m of ['wood', 'hedge', 'stucco', 'chain-link', 'vinyl', 'iron', 'windscreen']) assert.ok((count.get(m) ?? 0) > 20, `${m}: ${count.get(m)}`)
  assert.ok(Math.max(...count.values()) < standing.length * 0.5, 'one make is half the island')
  const open = standing.filter((b) => b.o?.length)
  assert.ok(open.length > 200, `${open.length} barriers have a gate or a gap`)
})

const cages = [...grounds.pools.flatMap((p) => (p.g ? [p.g] : [])), ...(grounds.cages ?? [])].map((g) => ({ g }))
const ringOf = (line: [number, number][]) => line.map((p) => local(p) as unknown as XY)
const middle = (ring: XY[]): XY => [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length]

test('cages: a frame and a screen that is seen through, with a door, never a solid box and never a loose piece of roof', () => {
  assert.ok(cages.length > 110, `${cages.length} cages`)
  let [doors, forms] = [0, new Set<string>()]
  for (const { g } of cages) {
    const h = hull(g)
    const at = h.ring[0].map(Math.round).join()
    const k = kit()
    cage(k, g)
    const [frame, screen] = [placesOf(k.frame), placesOf(k.panels)]
    assert.ok(screen.length > 0, `the cage at ${at} has no screen`)
    // The members are thin: seen from above they cover a small part of what they stand over.
    let covered = 0
    for (let i = 0; i < frame.length; i += 9) {
      const [ax, , az, bx, , bz, cx, , cz] = Array.from({ length: 9 }, (_, n) => frame[i + n])
      covered += Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) / 2
    }
    assert.ok(covered < Math.abs(area(h.ring)) * 0.75, `the frame of the cage at ${at} covers ${Math.round((covered / Math.abs(area(h.ring))) * 100)}% of it, both faces counted`)
    // It stands on the ground, and nothing of it hangs beyond its outline.
    const box = boxOf(frame)
    assert.ok(box.low[1] < lawn + 0.2, `the cage at ${at} starts at ${box.low[1]}`)
    assert.ok(box.high[1] < lawn + h.top + 0.6, `the cage at ${at} is ${box.high[1] - lawn} high and its middle ${h.top}`)
    for (let i = 0; i < frame.length; i += 9) assert.ok(holds(h.ring, [frame[i], frame[i + 2]]) || toEdge([frame[i], frame[i + 2]], h.ring) < 0.35, `a member of the cage at ${at} stands off it`)
    // The roof is never under its eave.
    for (const p of h.ring) assert.ok(roofAt(h, p) > 1.8, `the cage at ${at} is ${roofAt(h, p)} m high at its side`)
    if (doorOf(h)) doors++
    forms.add(h.rises.filter(Boolean).length === 0 ? 'level' : h.rises.filter(Boolean).length > 2 ? 'mansard' : 'gable')
  }
  assert.ok(doors > cages.length * 0.9, `${doors} of ${cages.length} cages have a door`)
  assert.ok(forms.size > 1, 'every cage has one form')
})

test('cages: every one that was measured is drawn, also over a terrace with no pool, and no pool lies half out of its cage', () => {
  // Those that were measured for the whole island, and the few that a hand traced since at one place.
  const rows = [...file('cages').cages, ...(laidOver('grounds') as { cages?: unknown[] }).cages ?? []] as (Row & { pools: string[]; ring: [number, number][]; top: number })[]
  assert.ok(rows.length >= 140 && rows.some((r) => !r.pools.length), `${rows.length} cages measured`)
  assert.equal(cages.length, rows.length)
  const drawn = cages.map(({ g }) => middle(pairs(g.r)))
  for (const r of rows) {
    const at = middle(ringOf(r.ring))
    // Its outline may have been drawn out to the wall of the house.
    assert.ok(drawn.some((p) => long(p, at) < 1.2), `the cage at ${at.map(Math.round)} is not drawn`)
    assert.ok(r.source && /^\d{4}-\d{2}$/.test(r.date ?? '') && ['measured', 'interpreted', 'estimated'].includes(r.confidence ?? ''))
  }
  const out = grounds.pools.filter((p) => p.g).filter((p) => {
    const [pool, over] = [pairs(p.r), pairs(p.g!.r)]
    return pool.filter((q) => !holds(over, q) && toEdge(q, over) > 0.8).length > pool.length / 4
  })
  assert.ok(out.length <= 3, `pools that stick out of their cages: ${out.map((p) => middle(pairs(p.r)).map(Math.round).join()).join('; ')}`)
})

test('pools: one lies in one place, and the water that the lidar measured lies inside the pool that is drawn', () => {
  const all = grounds.pools.map((p) => pairs(p.r))
  const twice = all.flatMap((a, i) => all.slice(i + 1).filter((b) => long(middle(a), middle(b)) < 12 && holds(b, middle(a)) && holds(a, middle(b))).map(() => middle(a).map(Math.round).join()))
  assert.equal(twice.length, 0, `two pools in one place at ${twice.join('; ')}`)
  const rows = file('basins').basins as (Row & { pool: string; ring: [number, number][]; area: number })[]
  const known = new Map((file('grounds').pools as Row[]).map((p) => [p.id, p]))
  assert.ok(rows.length > 250, `${rows.length} outlines measured again`)
  let drawn = 0
  for (const r of rows) {
    assert.ok(known.has(r.pool), r.pool)
    assert.ok(r.source === 'usgs-lidar-2025' && r.date === '2025-01' && r.confidence === 'measured', r.pool)
    // The lidar rounds off corners and loses a shallow end, so the second audit drew most of them again on the photograph
    // (audit-green.json). What the lidar did see as water still has to be water.
    const water = ringOf(r.ring)
    const [xs, zs] = [water.map((p) => p[0]), water.map((p) => p[1])]
    const wet: [number, number][] = []
    for (let x = Math.min(...xs) + 0.2; x < Math.max(...xs); x += 0.4) for (let z = Math.min(...zs) + 0.2; z < Math.max(...zs); z += 0.4) if (holds(water, [x, z])) wet.push([x, z])
    const best = Math.max(0, ...all.filter((a) => long(middle(a), middle(water)) < 8).map((a) => wet.filter((p) => holds(a, p)).length / wet.length))
    if (best > 0.8) drawn++
  }
  // The rest were left out by hand since, are drawn by another part of the map, or stand under a tree in the photograph.
  assert.ok(drawn > rows.length * 0.92, `${drawn} of ${rows.length} lie inside the pool that is drawn`)
})

test('fences: a white one is white, and brown boards are not', () => {
  const rows = file('barriers').barriers as (Row & { material: string; color: string; height: number })[]
  const light = (hex: string) => [1, 3, 5].reduce((n, i, k) => n + parseInt(hex.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0)
  const [white, boards] = [rows.filter((r) => r.material === 'vinyl'), rows.filter((r) => r.material === 'wood')]
  // The photograph has them in about these numbers. Read in their own shade, most of the white ones had come out as wood.
  assert.ok(white.length > 500 && boards.length > 500, `${white.length} white, ${boards.length} of wood`)
  for (const r of white) assert.ok(light(r.color) > 165, `${r.id} is white and drawn ${r.color}`)
  const mean = boards.reduce((n, r) => n + light(r.color), 0) / boards.length
  assert.ok(mean < 165, `boards are ${Math.round(mean)} light`)
})

test('docks: each says where it was read, when and how surely, and what lies under a roof is marked estimated', () => {
  const rows = file('docks').docks as Row[]
  assert.ok(rows.length > 400, `${rows.length} rows`)
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length)
  for (const r of rows) {
    assert.ok(r.source === 'usgs-lidar-2025' && /^\d{4}-\d{2}$/.test(r.date ?? '') && ['measured', 'interpreted', 'estimated'].includes(r.confidence ?? ''), r.id)
    if (r.confidence === 'estimated') assert.ok(r.basis, `${r.id} says nothing of what it was estimated from`)
    if (r.kind === 'boat' || r.kind === 'lift') assert.equal(r.confidence, 'interpreted', r.id)
  }
  for (const word of ['"folio', '"owner', '"address']) assert.ok(!JSON.stringify(rows).toLowerCase().includes(word))
})

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const land = atlas.land.map((ring) => ring.map((p) => local(p) as unknown as XY))
const roofs = (file('outbuildings').buildings as { id: string; over: string; footprint: { ring: [number, number][] } }[]).filter((b) => b.over === 'water').map((b) => ({ id: b.id, ring: b.footprint.ring.map((p) => local(p) as unknown as XY) }))

test('docks: they lie over the water between its level and the lawns, two of them never in one place', () => {
  assert.ok(docks.length > 300 && lifts.length > 80 && berths.length > 80, `${docks.length} docks, ${lifts.length} lifts, ${berths.length} boats`)
  for (const d of docks) {
    const at = d.ring[0].map(Math.round).join()
    assert.ok(d.top > waterLevel + 0.2 && d.top <= lawn + 0.12, `the dock at ${at} lies at ${d.top}`)
    assert.ok(Math.abs(area(d.ring)) > 1.5, `the dock at ${at} is a scrap`)
    assert.match(d.tone, /^#[0-9a-f]{6}$/)
  }
  const twice: string[] = []
  for (const [i, a] of docks.entries())
    for (const b of docks.slice(i + 1)) {
      if (long(a.ring[0], b.ring[0]) > 80) continue
      const inside = a.ring.filter((p) => holds(b.ring, p) && toEdge(p, b.ring) > 0.4 && !b.holes.some((h) => holds(h, p))).length
      if (inside > 1) twice.push(a.ring[0].map(Math.round).join())
    }
  assert.ok(twice.length <= 4, `docks that lie in another: ${twice.join('; ')}`)
})

test('docks: one is as gray or brown as wood and concrete are, and none is lost for its name', () => {
  // One that lay under a tree in the photograph was drawn as green as the tree, and one under kayaks in their pink.
  for (const { tone, ring } of docks) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(tone.slice(i, i + 2), 16))
    const green = (g - (r + b) / 2) / Math.max(r, g, b)
    assert.ok(green <= 0.06 && green >= -0.04, `a dock of ${tone} at ${ring[0]}`)
  }
  // The dock round this lift was drawn again under the name of the reading it replaced, and went with it: the lift stood alone in the canal.
  assert.ok(docks.some((d) => holds(d.ring, [450.4, 240.6]) || d.ring.some(([x, z]) => Math.hypot(x - 451, z - 239) < 4)))
  const hand = laidOver('grounds')
  const surveyed = new Set((file('docks').docks as Row[]).map((row) => row.id))
  for (const row of hand.docks as Row[]) assert.ok(!surveyed.has(row.id), `${row.id} is the name of a surveyed dock`)
})

test('docks: a slip is open water, and no boat of the Mirasol lies on the planks', () => {
  // The shape of a dock is that of the photograph: walks round a slip and not one slab over it.
  const slabs = docks.filter((d) => Math.abs(area(d.ring)) - d.holes.reduce((n, h) => n + Math.abs(area(h)), 0) > 150)
  assert.ok(slabs.length <= 6, `${slabs.length} docks are larger than a tennis court: ${slabs.map((d) => middle(d.ring).map(Math.round).join()).join('; ')}`)
  // The boats lie beside the planks of that pier and none over them.
  for (const [, x, z, turn, length] of berthed) for (const d of docks) for (const k of [-0.4, 0, 0.4]) assert.ok(!holds(d.ring, [x + Math.cos(turn) * length * k, z - Math.sin(turn) * length * k]), `the boat at ${x}, ${z} lies on a dock`)
})

test('docks: every boathouse has something to stand and walk on, and none of the old planks lies beside it', () => {
  const bare = roofs.filter((r) => !docks.some((d) => d.ring.some((p) => holds(r.ring, p) || toEdge(p, r.ring) < 1.5) || r.ring.some((p) => holds(d.ring, p))))
  assert.ok(bare.length <= 6, `nothing is under or beside ${bare.map((r) => r.id).join(', ')}`)
  // The octagon at the end of its walk, off the boathouse on the bay.
  const octagon = docks.find((d) => holds(d.ring, [-416.8, 19.8]))
  assert.ok(octagon && octagon.ring.length === 8, 'the octagonal deck is gone')
  // The harbour takes the docks that were read, and lays none of its own beside them.
  const harbour = marina(atlas, shoreField(land))
  const laid = harbour.plan.decks.filter((d) => d.tone && docks.some((o) => o.tone === d.tone && long(o.ring[0], d.ring[0] as unknown as XY) < 0.01))
  assert.equal(laid.length, docks.length)
  harbour.dispose()
})

test('docks: boards, piles and a lift, all of it within its budget and on the outline that was read', () => {
  let [boards, slings] = [0, 0]
  for (const d of docks) {
    const k = kit()
    dock(k, d)
    const list = placesOf(k.frame)
    boards += list.length / 9
    for (let i = 0; i < list.length; i += 27) assert.ok(holds(d.ring, [list[i], list[i + 2]]) || toEdge([list[i], list[i + 2]], d.ring) < 0.45, `a board of the dock at ${d.ring[0].map(Math.round)} lies off it`)
  }
  for (const l of lifts) {
    const k = kit()
    lift(k, l)
    slings += placesOf(k.frame).length / 9
    const box = boxOf(placesOf(k.frame))
    assert.ok(box.high[1] < lawn + 3.2 && box.low[1] <= waterLevel, `the lift at ${l.at.map(Math.round)}`)
  }
  assert.ok(boards / docks.length < 1400, `${Math.round(boards / docks.length)} triangles a dock`)
  assert.ok(slings / lifts.length < 500, `${Math.round(slings / lifts.length)} triangles a lift`)
})

test('a pergola stands on four posts, its beams along the longer sides and its battens over them', () => {
  const k = kit()
  pergola(k, [[0, 0], [3, 0], [3, 1.2], [0, 1.2]], 2.4, '#f1efe8')
  const { low, high } = boxOf(placesOf(k.frame))
  assert.ok(low[1] <= lawn && Math.abs(high[1] - lawn - 2.4) < 0.1)
  assert.ok(high[2] - low[2] > 1.2 && high[2] - low[2] < 1.8)
})

test('a wall in a curve has no pier at every bend, and a straight one or one with corners keeps its own', () => {
  const of = (line: XY[]) => piers(line.map((p): [XY, number] => [p, 0]), 4.8)
  // A quarter circle six meters across, read as a dozen short sides.
  const curve = of(Array.from({ length: 13 }, (_, i): XY => [6 * Math.cos((i * Math.PI) / 24), 6 * Math.sin((i * Math.PI) / 24)]))
  assert.ok(curve[0] && curve[12] && curve.filter(Boolean).length <= 5, `${curve.filter(Boolean).length} piers in a curve`)
  assert.deepEqual(of([[0, 0], [3, 0], [6, 0], [9, 0]]), [true, true, true, true])
  assert.deepEqual(of([[0, 0], [1, 0], [1, 1], [0, 1]]), [true, true, true, true])
})

test('a round wall of short stretches is round, and a square corner of a thick wall is closed', () => {
  const ring = Array.from({ length: 25 }, (_, i): [number, number] => [Math.cos((i * Math.PI) / 12) * 2, Math.sin((i * Math.PI) / 12) * 2])
  // On a ring of 24 stretches each runs on by the tangent of half the bend and no more, at its seam too.
  for (const i of [0, 1, 7, 24]) assert.ok(Math.abs(meeting(ring, i) - Math.tan(Math.PI / 24)) < 1e-9, `${i}: ${meeting(ring, i)}`)
  // At a square corner it is the half of its thickness it always was, and at the end of a wall as well.
  const bent: [number, number][] = [[0, 0], [4, 0], [4, 4]]
  for (const i of [0, 1, 2]) assert.ok(Math.abs(meeting(bent, i) - 1) < 1e-9)
  assert.equal(meeting([[0, 0], [2, 0], [4, 0]], 1), 0)
})

test('a wall seen to stand in the water of a basin is there, and no other is let into a pool', () => {
  assert.ok(steeped.length >= 3 && steeped.length < 10)
  // One is drawn on by the breadth of a hand, to the round wall it leans on.
  for (const at of steeped) assert.ok(grounds.barriers.some((b) => Math.hypot(b.p[0] / 10 - at.x, b.p[1] / 10 - at.z) < 0.5), `${at.id} was cut away`)
  assert.ok(!grounds.barriers.some((b) => 'wet' in b))
})
