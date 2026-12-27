// The Mirasol drawn by hand (src/atlas/street/mirasol.ts, data/scene/places/mirasol.json) against what was measured of it
// and what the photographs and the leaning aerials show.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import looks from '../data/scene/looks-by-hand-2026.json'
import here from '../data/scene/places/mirasol.json'
import { islandBuildings } from '../src/content/island'
import { islandTrees } from '../src/content/trees'
import { grove } from '../src/atlas/flora'
import { local, type AtlasData } from '../src/atlas/geo'
import { drawn } from '../src/atlas/street/models'
import { berths, drawMirasol, levels, mirasol, paints, pier, pierTop, piles, place, quay, seawall, walk, walls } from '../src/atlas/street/mirasol'
import { dress } from '../src/atlas/street/surround'
import { waterLevel } from '../src/atlas/water'
import type { Face, Model } from '../src/atlas/street/parts'

type XY = [number, number]
/** The most triangles the model may have. */
const budget = 40_000
/** The ground beside the house, in the scene. */
const lawn = 0.5

const b = islandBuildings.find((b) => b.id === mirasol)!
const tones = dress(b)
const draw = () => {
  const model: Model = []
  drawMirasol(model, 1, { wall: tones.wall, trim: tones.rim, tile: tones.slope, deck: tones.deck })
  return model
}
const model = draw()
const part = (name: string) => {
  const own = model.filter((p) => p.name === 'Mirasol • ' + name)
  assert.ok(own.length, `no part called ${name}`)
  return own.flatMap((p) => p.faces)
}
const every = model.flatMap((p) => p.faces)
const corners = ([, ...at]: Face) => at.filter((p) => p !== undefined)
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const light = (hex: string) => channels(hex).reduce((n, v, i) => n + v * [0.3, 0.59, 0.11][i], 0)
/** A place of the scene on the house's own axes: from the basin to the street, and from south to north. */
const [cos, sin] = [Math.cos((4.2 * Math.PI) / 180), Math.sin((4.2 * Math.PI) / 180)]
const back = (x: number, z: number): XY => [(x - 102) * cos + (-z - 1063.5) * sin, -(x - 102) * sin + (-z - 1063.5) * cos]
const away = (p: readonly number[], a: readonly number[], b: readonly number[]) => {
  const [u, v] = [b[0] - a[0], b[1] - a[1]]
  const k = Math.min(1, Math.max(0, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v || 1)))
  return Math.hypot(p[0] - a[0] - u * k, p[1] - a[1] - v * k)
}
const inside = (p: readonly number[], ring: readonly (readonly number[])[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]]
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit
  }
  return hit
}
const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const land = atlas.land.map((ring) => ring.map((p) => local(p) as XY))

test('the house is drawn within its budget, the same on every visit, with no broken corner', () => {
  const triangles = every.reduce((n, f) => n + corners(f).length - 2, 0)
  assert.ok(triangles <= budget, `${triangles} triangles`)
  assert.ok(triangles > 20_000, `only ${triangles} triangles`)
  assert.ok(every.every((f) => /^#[0-9a-f]{6}$/.test(f[0]) && corners(f).every((p) => p.length === 3 && p.every(Number.isFinite))))
  assert.deepEqual(draw(), model)
  assert.ok(drawn[mirasol], 'the map does not know the model')
})

test('it stands on the outline the City drew of it, whole', () => {
  const ring = b.ring.map((p) => local(p as XY) as XY)
  const off = ([x, , z]: readonly number[]) => (inside([x, z], ring) ? 0 : Math.min(...ring.map((a, i) => away([x, z], a, ring[(i + 1) % ring.length]))))
  // Walls and eaves: the City's line runs a metre off in places, and the southwest terrace and the porch stand out of it.
  assert.ok(Math.max(...part('walls').flatMap(corners).map(off)) < 2)
  assert.ok(Math.max(...part('tiles').flatMap(corners).map(off)) < 3.1)
  // And no corner of the outline is left without a wall.
  const at = [...part('walls'), ...part('stone'), ...part('low room')].flatMap(corners)
  for (const [x, z] of ring) assert.ok(Math.min(...at.map((p) => Math.hypot(p[0] - x, p[2] - z))) < 1.5, `no wall near ${x.toFixed(1)}, ${z.toFixed(1)}`)
})

test('every roof is as high as the lidar has it, and nothing rises above the chimney', () => {
  const masses = looks.buildings[mirasol].masses.value as { name: string; ring: number[][]; eave: number; top: number }[]
  const up = (faces: Face[]) => Math.max(...faces.flatMap((f) => corners(f).map((p) => p[1]))) - lawn
  const highest = up(every)
  assert.ok(Math.abs(highest - levels.chimney) < 0.05, `${highest.toFixed(2)} m`)
  for (const [name, measured] of [['tower', levels.skirt], ['north wing', levels.crest], ['south wing', levels.crest], ['elevator house', levels.elevator], ['top story of the tower, set back', levels.top]] as const) {
    const mass = masses.find((m) => m.name === name)!
    assert.ok(mass, `no mass called ${name}`)
    assert.ok(Math.abs((name === 'tower' ? mass.eave : mass.top) - measured) < 0.2, `${name}: ${measured}, measured ${mass.top}`)
  }
  // The skirt of tiles round the tower, and those of the wings.
  const tiles = part('tiles').flatMap(corners).map((p) => [...back(p[0], p[2]), p[1] - lawn])
  const over = (n0: number, n1: number) => Math.max(...tiles.filter(([, n]) => n > n0 && n < n1).map(([, , z]) => z))
  assert.ok(Math.abs(over(-12, 12) - 24.1) < 0.2)
  assert.ok(Math.abs(over(21, 29) - levels.crest) < 0.2 && Math.abs(over(-29.5, -21.5) - levels.crest) < 0.2)
})

test('the gray roofs of the links go on through the tile of the wings to their flat roofs', () => {
  // The slopes of tile are single faces: over the middle of a link there is gray and none of them, beside it there are.
  const over = (faces: Face[], e: number, n: number) => faces.some((f) => { const [x, z] = place(e, n); return Math.abs(corners(f)[0][1] - corners(f)[2][1]) > 0.5 && inside([x, z], corners(f).map((p) => [p[0], p[2]])) })
  const [tiled, gray] = [part('tiles').filter(([c]) => c === tones.slope), part('roofs').filter(([c]) => c === paints.flat)]
  for (const n of [20.4, 21.4, -20.8, -21.9]) {
    for (const e of [-1.9, 0, 1.9]) assert.ok(over(gray, e, n) && !over(tiled, e, n), `tile at ${e}, ${n}`)
    for (const e of [-4, 4]) assert.ok(over(tiled, e, n) && !over(gray, e, n), `no tile at ${e}, ${n}`)
  }
})

test('the top floor is closed all round under its gray eaves', () => {
  // Between the white roofs of the corner rooms and the eave of the arms there is wall on the long sides of both arms.
  const upright = part('walls').filter((f) => new Set(corners(f).map((p) => p[1])).size === 2)
  const wall = (e: number, n: number) => upright.some((f) => {
    const at = corners(f).map((p) => back(p[0], p[2])), z = corners(f).map((p) => p[1] - lawn)
    return at.every((q) => Math.abs(q[0] - e) < 0.05) && Math.min(...at.map((q) => q[1])) < n && Math.max(...at.map((q) => q[1])) > n && Math.min(...z) < levels.seventh && Math.max(...z) > 26.5
  })
  for (const [e, n] of [[-2.75, 6], [-2.75, 12], [3.05, 6], [3.05, 12], [-4.05, -7], [-4.05, -13], [3.1, -7], [3.1, -13]]) assert.ok(wall(e, n), `an open slot at ${e}, ${n}`)
})

test('steps wind down to the basement beside the elevator, under an open frame of curved slats', () => {
  const steps = part('basement steps').map((f) => corners(f).map((p) => [...back(p[0], p[2]), p[1] - lawn]))
  const reach = (f: number[][]) => Math.max(...f.map(([e, n]) => Math.hypot(e + 21.95, n - 19.9)))
  const [cover, below] = [steps.filter((f) => f.every(([, , z]) => z > 1.9)), steps.filter((f) => f.every(([, , z]) => z < 0.3))]
  assert.ok(cover.length > 60 && below.length > 40)
  // The lidar has the frame out to 3.1 m from the corner and from 2 to 2.3 m high, and the steps out to 2.8 m.
  assert.ok(Math.abs(Math.max(...cover.map(reach)) - 3.15) < 0.15 && Math.abs(Math.max(...below.map(reach)) - 2.82) < 0.12)
  assert.ok(cover.every((f) => f.every(([, , z]) => z < 2.35)))
  // By day the steps are nearly as pale as the paving: on the aerial there is no dark round under the slats.
  const light = (hex: string) => [1, 3, 5].reduce((n, i) => n + parseInt(hex.slice(i, i + 2), 16), 0) / 3
  for (const f of part('basement steps')) if (corners(f).every((p) => p[1] - lawn < 0.3)) assert.ok(light(f[0]) > 140, `${f[0]} is a dark step`)
})

test('the pool has a pale rim with a dark line round it, square where the rounded end begins, and no trunk stands on the walk to the north door', () => {
  const stones = part('terraces').map((f) => ({ color: f[0], at: corners(f).map((p) => [...back(p[0], p[2]), p[1] - lawn]) })).filter(({ at }) => at.every(([, , z]) => z > 0.12 && z < 0.2))
  const over = (e: number, n: number) => stones.filter(({ at }) => inside([e, n] as XY, at.map(([a, b]) => [a, b] as XY))).sort((a, b) => b.at[0][2] - a.at[0][2])[0]?.color
  // The rim lies along the three straight sides and turns the two corners by the basin; the water itself is open.
  for (const [e, n] of [[-23, 15.2], [-29.95, 14.5], [-30.1, 9.6], [-23, 8.75]]) assert.equal(over(e, n), paints.rim, `no rim at ${e}, ${n}`)
  for (const [e, n] of [[-23, 15.5], [-30.24, 14.5], [-30.4, 9.6], [-23, 8.47]]) assert.equal(over(e, n), paints.line, `no line at ${e}, ${n}`)
  assert.equal(over(-23, 12), undefined)
  assert.equal(over(-31.1, 12.4), paints.edge)
  // The palm over that walk leans in from the planting beside it.
  assert.equal(islandTrees.trees.filter((t) => Math.hypot(t[0] - 1094, t[1] + 10808) < 15 && t[2] > 40).length, 1, 'the palm stands once')
  const palm = here.grounds.grown.find((row) => row.id === 'tre-1093--10808') as unknown as { trunk: XY }
  assert.ok(back(...(local(palm.trunk) as XY))[1] < 15.2)
})

test('the street front has its rhythm of windows floor by floor, under seven of the loggia', () => {
  // Dark panes that look to the street, by the floor they are on, each opening counted once.
  const panes = model.flatMap((p) => p.faces.filter(([c]) => p.finish?.[c] === 'glass')).map((f) => corners(f).map((p) => [...back(p[0], p[2]), p[1] - lawn]))
  const front = panes.filter((f) => f.every(([e, n]) => e > 6.5 && e < 7.6 && n > walls.tower[2] && n < walls.tower[3]))
  const on = (low: number, high: number) => new Set(front.filter((f) => f.every(([, , z]) => z > low && z < high)).map((f) => Math.round((f.reduce((n, p) => n + p[1], 0) / f.length) * 4))).size
  // Five pairs and four small windows between them, on each of five floors.
  for (const sill of [6.4, 9.6, 12.8, 16.05, 19.3]) assert.equal(on(sill - 0.1, sill + 1.9), 14, `the floor at ${sill} m`)
  const loggia = panes.filter((f) => f.every(([e, n, z]) => e > 7 && n > -4.3 && n < 3.9 && z > 23.7 && z < 26))
  assert.equal(new Set(loggia.map((f) => Math.round((f.reduce((n, p) => n + p[1], 0) / f.length) * 4))).size, 7)
})

test('under every window of the street front there is a sill in to its glass, not a gap down to the lawn', () => {
  const level = part('walls').map((f) => corners(f).map((p) => [...back(p[0], p[2]), p[1] - lawn])).filter((f) => f.every((p) => Math.abs(p[2] - f[0][2]) < 0.001))
  const [e0, n0] = [walls.tower[1], walls.tower[2]]
  let seen = 0
  for (const f of model.flatMap((p) => p.faces.filter(([c]) => p.finish?.[c] === 'glass'))) {
    const at = corners(f).map((p) => [...back(p[0], p[2]), p[1] - lawn])
    if (!at.every(([e, n, z]) => e > e0 - 0.25 && e < e0 && n > n0 && z > 6 && z < 22)) continue
    const [n, z] = [at.reduce((k, p) => k + p[1] / at.length, 0), Math.min(...at.map((p) => p[2]))]
    const under = level.filter((q) => Math.min(...q.map((p) => p[1])) < n && Math.max(...q.map((p) => p[1])) > n && z - q[0][2] > 0 && z - q[0][2] < 0.12)
    // The upper pane of a sash rests on the lower one.
    if (!under.length) {
      const low = model.flatMap((p) => p.faces.filter(([c]) => p.finish?.[c] === 'glass')).some((g) => { const q = corners(g).map((p) => [...back(p[0], p[2]), p[1] - lawn]); return q.every((p) => Math.abs(p[0] - at[0][0]) < 0.05) && Math.abs(q.reduce((k, p) => k + p[1] / q.length, 0) - n) < 0.05 && Math.abs(Math.max(...q.map((p) => p[2])) - z) < 0.01 })
      assert.ok(low, `nothing under the glass at ${n.toFixed(1)}, ${z.toFixed(1)}`)
      continue
    }
    assert.ok(under.some((q) => Math.min(...q.map((p) => p[0])) <= at[0][0] + 0.02), `the sill at ${n.toFixed(1)}, ${z.toFixed(1)} stops short of the glass`)
    seen++
  }
  assert.ok(seen >= 60, `${seen} windows`)
})

test('three doors stand under the arches of the street portal, and no canopy before them', () => {
  const doors = part('stone').filter(([c]) => c === paints.door).map((f) => corners(f).map((p) => [...back(p[0], p[2]), p[1] - lawn])).filter((f) => { const n = f.map((p) => p[1]); return Math.max(...n) - Math.min(...n) > 1.5 && f.some((p) => p[2] < 0.4) })
  assert.equal(doors.length, 3)
  // The barrel canopy of 2018 is gone from the aerials of 2022 and 2023 and from the lidar of 2025.
  for (const f of every) for (const p of corners(f)) { const [e, n] = back(p[0], p[2]); assert.ok(!(e > 9.75 && e < 13 && n > -5 && n < 4.4 && p[1] - lawn > 0.5), 'something stands before the doors') }
})

test('the walls are a pale warm buff, the stone is paler, and the terraces are brown', () => {
  const [r, g, k] = channels(tones.wall)
  assert.ok(r > g && g > k && r - k > 15 && r - k < 60, `${tones.wall} is no buff`)
  assert.ok(light(tones.rim) > light(tones.wall) + 8)
  for (const hex of [paints.brick, paints.flags]) { const [r, , k] = channels(hex); assert.ok(r - k > 35 && light(hex) < 150, `${hex} is no brown`) }
  assert.ok(light(paints.coat) > 230 && light(paints.skirt) < 200, 'white flats in gray slopes')
  assert.equal(looks.buildings[mirasol].wall.confidence, 'interpreted')
})

test('the pier, its quay and its piles stand in the basin, a step above the water, and the seawall runs along its edge', () => {
  const wet = (at: XY) => !land.some((ring) => inside(place(...at), ring))
  assert.equal(pier.length, 6)
  for (const { from, to } of pier.slice(0, 2)) for (const k of [0.2, 0.5, 0.8, 1]) assert.ok(wet([from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k]))
  for (const [e, n] of piles) assert.ok(wet([e, n]), `the pile at ${e}, ${n} stands on land`)
  assert.ok(pierTop + lawn - waterLevel > 0.4 && pierTop + lawn - waterLevel < 1)
  // The quay stands before the wall, and the wall goes on from it on both sides.
  const middle = quay.reduce(([a, c], [e, n]) => [a + e / 4, c + n / 4], [0, 0])
  assert.ok(wet([middle[0], middle[1]]))
  for (const [line, end] of [[seawall[0], seawall[0].at(-1)!], [seawall[1], seawall[1][0]]] as const) {
    assert.ok(Math.min(...quay.map((q) => Math.hypot(q[0] - end[0], q[1] - end[1]))) < 0.3)
    // The map's shore and the wall are one line to within the width of the shore's own error.
    for (const at of line) {
      const [x, z] = place(...at)
      assert.ok(Math.min(...land.flatMap((ring) => ring.map((a, i) => away([x, z], a, ring[(i + 1) % ring.length])))) < 6, `${at} is far from the shore`)
    }
  }
})

test('eight boats have room at the pier, clear of it and of one another', () => {
  assert.equal(berths.length, 8)
  const keel = ({ at, bow, length }: (typeof berths)[number], by = 0.42): [XY, XY] => {
    const [u, v] = [Math.cos((bow * Math.PI) / 180), Math.sin((bow * Math.PI) / 180)]
    return [[at[0] - u * length * by, at[1] - v * length * by], [at[0] + u * length * by, at[1] + v * length * by]]
  }
  const points = ([a, b]: [XY, XY]) => Array.from({ length: 11 }, (_, i): XY => [a[0] + ((b[0] - a[0]) * i) / 10, a[1] + ((b[1] - a[1]) * i) / 10])
  berths.forEach((one, i) => {
    const mine = points(keel(one))
    for (const { from, to, wide } of pier) for (const p of mine) assert.ok(away(p, from, to) > wide / 2 + 0.35, `boat ${i} lies on the pier`)
    berths.forEach((other, j) => { if (j > i) for (const p of mine) assert.ok(away(p, ...keel(other)) > 2, `boats ${i} and ${j} touch`) })
    assert.ok(mine.every((p) => !land.some((ring) => inside(place(...p), ring))), `boat ${i} lies on land`)
  })
})

test('the covered walk is three metres high and three to four wide, and follows the basin', () => {
  const roof = part('covered walk').filter(([c]) => c === paints.flat)
  assert.equal(roof.length, walk.water.length - 1)
  for (const f of roof) for (const p of corners(f)) assert.ok(Math.abs(p[1] - lawn - 2.88) < 0.01)
  // Its corners go round so that its roof looks up: shaded the other way it is dark by day.
  for (const f of roof) { const [a, b, c] = corners(f); assert.ok((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0, 'a roof that looks down') }
  // From the middle of each stretch to the other side. The short piece round the corner by the south wing is wider, as corners are.
  walk.water.slice(1).forEach((p, i) => {
    if (Math.hypot(p[0] - walk.water[i][0], p[1] - walk.water[i][1]) < 1.5) return
    const middle: XY = [(p[0] + walk.water[i][0]) / 2, (p[1] + walk.water[i][1]) / 2]
    const wide = Math.min(...walk.yard.slice(1).map((a, k) => away(middle, walk.yard[k], a)))
    assert.ok(wide > 2.4 && wide < 4, `${wide.toFixed(1)} m wide`)
  })
})

test('the ground beside it is put right: a pool with a bay at each end, walks, bays and cars, all of today', () => {
  assert.equal(here.period, 'present')
  const at = (p: number[]) => local(p as XY) as XY
  const [pool] = here.grounds.pools
  const ring = pool.ring.map(at)
  const size = Math.abs(ring.reduce((n, a, i) => { const b = ring[(i + 1) % ring.length]; return n + a[0] * b[1] - b[0] * a[1] }, 0) / 2)
  assert.ok(Math.abs(size - 82) < 6, `${size.toFixed(0)} m2 of pool`)
  const [e, n] = [ring.map((p) => back(...p)[0]), ring.map((p) => back(...p)[1])]
  assert.ok(Math.abs(Math.max(...e) - Math.min(...e) - 15) < 0.6 && Math.abs(Math.max(...n) - Math.min(...n) - 5.9) < 0.7, 'a long pool')
  // Its street end lies in the half round of the steps, before the raised terrace.
  assert.ok(Math.max(...e) < -16)
  // Every row says where it was seen and how surely.
  const sources = Object.keys(here.sources)
  for (const [name, rows] of Object.entries(here.grounds) as [string, { source?: string | string[]; confidence?: string; why?: string }[]][])
    for (const row of rows) {
      if (name === 'areas') continue
      assert.ok(row.why || row.source, `${name}: a row without a reason`)
      for (const source of [row.source ?? []].flat()) assert.ok(sources.includes(source), `${name}: ${source}`)
    }
  // No car stands in a wall or in another car.
  const cars = here.grounds.cars.map((c) => at(c.at))
  const house = b.ring.map((p) => local(p as XY) as XY)
  cars.forEach((p, i) => {
    assert.ok(!inside(p, house))
    cars.forEach((q, j) => assert.ok(i === j || Math.hypot(p[0] - q[0], p[1] - q[1]) > 2, `cars ${i} and ${j} stand in one place`))
  })
})

test('the palms stand where the lidar has them: coconuts along the water, slender ones before the walls of the terrace', () => {
  const near = grove(islandTrees).filter((p) => p.x > 25 && p.x < 126 && p.z > -1106 && p.z < -1000)
  const along = near.filter((p) => p.kind === 'coconut')
  assert.ok(along.length >= 16, `${along.length} coconut palms`)
  const slender = near.filter((p) => p.kind === 'queen' && p.x > 84 && p.x < 93.5 && p.z > -1083 && p.z < -1068)
  assert.ok(slender.length >= 7, `${slender.length} palms before the walls`)
  // No stem in a wall of the house, and none in the pool.
  const pool = here.grounds.pools[0].ring.map((p) => local(p as XY) as XY)
  for (const p of near) {
    if (p.kind === 'hedge' || p.kind === 'shrub') continue
    const [e, n] = back(p.x, p.z)
    for (const [w, east, s, north] of Object.values(walls)) assert.ok(!(e > w && e < east && n > s && n < north), `a ${p.kind} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} stands in the house`)
    assert.ok(!inside([p.x, p.z], pool), `a ${p.kind} stands in the pool`)
  }
})
