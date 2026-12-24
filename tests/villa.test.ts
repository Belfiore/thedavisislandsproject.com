// The hand-drawn Villa de Leon (src/atlas/street/villa-de-leon.ts) against what was measured of it
// and what the photographs of 2006 and 2013 show.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import looks from '../data/scene/looks-by-hand-2026.json'
import { islandBuildings } from '../src/content/island'
import { islandTrees } from '../src/content/trees'
import { grove } from '../src/atlas/flora'
import { dress } from '../src/atlas/street/surround'
import { courtEaves, courtPlants, drawVillaDeLeon, inside, paints, patio, rose, terrace, villaDeLeon, walks } from '../src/atlas/street/villa-de-leon'
import type { Face, Model } from '../src/atlas/street/parts'

/** The most triangles the model may have. */
const budget = 40_000
/** The model's zero, the sidewalk on the west, in the scene. */
const walk = 0.5

const b = islandBuildings.find((b) => b.id === villaDeLeon)!
const tones = dress(b)
const draw = () => {
  const model: Model = []
  drawVillaDeLeon(model, 1, { wall: tones.wall, trim: tones.rim, tile: tones.slope, deck: tones.deck })
  return model
}
const model = draw()
const part = (name: string) => model.filter((p) => p.name.endsWith(name)).flatMap((p) => p.faces)
const every = model.flatMap((p) => p.faces)
const corners = ([, ...at]: Face) => at.filter((p) => p !== undefined)
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

test('the villa is drawn within its budget, the same on every visit, with no broken corner', () => {
  const triangles = every.reduce((n, f) => n + corners(f).length - 2, 0)
  assert.ok(triangles <= budget, `${triangles} triangles`)
  assert.ok(triangles > 15_000, `only ${triangles} triangles`)
  assert.ok(every.every((f) => corners(f).every((p) => p.every(Number.isFinite))))
  assert.deepEqual(draw(), model)
})

test('nothing rises above the measured top of the tower', () => {
  const masses = looks.buildings[villaDeLeon].masses.value as { top: number }[]
  const measured = Math.max(...masses.map((m) => m.top))
  const highest = Math.max(...every.flatMap((f) => corners(f).map((p) => p[1]))) - walk
  assert.ok(highest <= measured + 0.01, `${highest.toFixed(2)} m, measured ${measured}`)
  assert.ok(highest > measured - 0.4, `${highest.toFixed(2)} m, measured ${measured}`)
})

test('the gate is white iron, as tall as a gate, and stands on the court', () => {
  const gate = part('gate')
  assert.ok(gate.length > 300, `${gate.length} faces`)
  for (const [paint] of gate) {
    const c = channels(paint)
    assert.ok(Math.min(...c) >= 0xd8 && Math.max(...c) - Math.min(...c) <= 16, `${paint} is not white`)
  }
  const up = gate.flatMap((f) => corners(f).map((p) => p[1] - walk - terrace))
  assert.ok(Math.min(...up) >= 0 && Math.min(...up) < 0.2)
  assert.ok(Math.max(...up) > 2.2 && Math.max(...up) < 2.5)
})

test('a molded cornice runs along every eave that faces the court', () => {
  const [r, g, k] = channels(paints.cornice)
  // The cornice in any of its steps: its own tone, up to a fifth darker.
  const cornice = every.filter(([paint]) => {
    const [x, y, z] = channels(paint)
    const by = [x / r, y / g, z / k]
    return Math.max(...by) - Math.min(...by) < 0.015 && by[0] > 0.8 && by[0] < 1.01
  })
  const covers = (f: Face, x: number, z: number, low: number, top: number) => {
    const at = corners(f)
    if (!at.every((p) => p[1] - walk >= low && p[1] - walk <= top)) return false
    // Seen from above, does it lie over the point? The faces are convex.
    const turns = at.map((p, i) => {
      const q = at[(i + 1) % at.length]
      return (q[0] - p[0]) * (z - p[2]) - (q[2] - p[2]) * (x - p[0])
    })
    return turns.every((t) => t >= -1e-9) || turns.every((t) => t <= 1e-9)
  }
  assert.ok(courtEaves.length >= 5)
  for (const { name, line, z } of courtEaves)
    for (let i = 0; i + 1 < line.length; i++) {
      const [[ax, ay], [bx, by]] = [line[i], line[i + 1]]
      const long = Math.hypot(bx - ax, by - ay)
      const [ux, uy] = [(bx - ax) / long, (by - ay) / long]
      for (let m = 0.3; m < long - 0.3; m += 0.4)
        // Near the wall, and well out from it.
        for (const out of [0.1, 0.36]) {
          const [x, y] = [ax + ux * m + uy * out, ay + uy * m - ux * out]
          assert.ok(cornice.some((f) => covers(f, x, -y, z - 0.56, z + 0.01)), `${name}: no cornice ${m.toFixed(1)} m along side ${i}, ${out} m out`)
        }
    }
})

test('the shrubs of the court stand in it, clear of the fountain and the walls of the center', () => {
  for (const p of courtPlants) {
    assert.ok(p.x > -174 && p.x < -155.5 && p.z > -1518 && p.z < -1489.5, `${p.x}, ${p.z}`)
    assert.ok(Math.hypot(p.x + 164.15, p.z + 1498.95) > 2)
    // They are planted at the level of the street, under the court.
    assert.ok(p.tall! > terrace + 0.3)
  }
})

test('the walks, the gate and its piers are clear of what grows, and the bush by the gate is broad', () => {
  const ways = walks.map(([x, y]): [number, number] => [x, -y])
  for (const p of courtPlants) {
    // Leaves may hang over an edge by a hand, and no more.
    assert.ok(!inside([p.x, p.z], ways, 0), `${p.x}, ${p.z} stands on the walk`)
    const over = Math.min(...ways.map((a, i) => away([p.x, p.z], a, ways[(i + 1) % ways.length]))) - p.size
    assert.ok(over > -0.35, `${p.x.toFixed(2)}, ${p.z.toFixed(2)} hangs ${(-over).toFixed(2)} m over the walk`)
    for (const [x, z] of [[-168.1, -1519.25], [-171.75, -1518.12]]) assert.ok(Math.hypot(p.x - x, p.z - z) > p.size + 0.7)
    assert.ok(Math.hypot(p.x - patio.x, p.z + patio.y) > patio.r)
  }
  assert.ok(courtPlants.some((p) => p.tall! - terrace === 2.5 && p.size > 1.2))
  // Along the walls they are 0.45 to 1.5 m tall, and close together.
  const low = courtPlants.filter((p) => p.tall! - terrace <= 1.5)
  assert.ok(low.length > 45, `${low.length} low shrubs`)
  // The four small plants of the lidar list that the bush and low cover stand for are left out, and the oaks stay.
  const near = grove(islandTrees).filter((p) => p.x > -176 && p.x < -154 && p.z > -1520 && p.z < -1488)
  assert.equal(near.filter((p) => p.kind === 'oak').length, 2)
  for (const [x, z] of [[-167.7, -1518.2], [-165.5, -1511.7], [-164, -1516.9], [-173.1, -1515.8]]) assert.ok(!near.some((p) => p.kind !== 'oak' && Math.hypot(p.x - x, p.z - z) < 0.3), `${x}, ${z} is drawn twice`)
})
const away = (p: number[], a: number[], b: number[]) => {
  const [u, v] = [b[0] - a[0], b[1] - a[1]]
  const k = Math.min(1, Math.max(0, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v || 1)))
  return Math.hypot(p[0] - a[0] - u * k, p[1] - a[1] - v * k)
}

test('the walks are as wide as the aerial shows them', () => {
  // Metres of floor on a line across: a place on the walk, and the way it runs there.
  const wide = ([x, y]: [number, number], [u, v]: [number, number]) => {
    const l = Math.hypot(u, v)
    let n = 0
    for (let m = -4; m <= 4; m += 0.02) if (inside([x - (v / l) * m, y + (u / l) * m], walks)) n++
    return n * 0.02
  }
  const near = (is: number, measured: number) => assert.ok(Math.abs(is - measured) < 0.2, `${is.toFixed(2)} m wide, measured ${measured}`)
  near(wide([-166.3, 1507], [-0.28, 1]), 2.4)
  near(wide([-161.7, 1493], [0.25, -1]), 1.7)
  near(wide([-157.8, 1500], [1, 0.13]), 1.7)
})

test('the pink is colder in the shade, never gray, and the glass is near black in pale frames', () => {
  const light = (hex: string) => channels(hex).reduce((a, b) => a + b) / 3
  // Upright pink walls that look south and west, away from the map's sun, and those that look northeast.
  const pinks = part('walls').filter(([paint]) => { const [r, g, b] = channels(paint); return r > 220 && g < 200 && b < 215 })
  assert.ok(pinks.length > 300)
  for (const [paint] of pinks) { const [r, g, b] = channels(paint); assert.ok(b >= g && r - g > 55, `${paint} is gray or salmon`) }
  assert.ok(new Set(pinks.map(([paint]) => paint)).size >= 6, 'sun, shade and the light from the ground')
  const panes = model.flatMap((p) => p.faces.filter(([paint]) => p.finish?.[paint] === 'glass').map(([paint]) => paint))
  assert.ok(panes.length > 200)
  for (const paint of new Set(panes)) assert.ok(light(paint) < 52, `${paint} is no dark pane`)
  assert.ok(light(paints.sash) > 235)
})

test('the pink changes slowly from the ground to the eave, and keeps its tone in the middle of a wall', () => {
  const steps = rose.rise.map(([, by]) => by)
  assert.ok(rose.rise.some(([high, by], i) => by.every((v) => v === 1) && high - rose.rise[i - 1][0] > 4), 'four metres of wall and more are the pink itself')
  for (let i = 1; i < steps.length; i++)
    for (const c of [0, 1, 2]) {
      const rise = steps[i][c] - steps[i - 1][c]
      assert.ok(rise >= 0 && rise < 0.025, `a step of ${rise.toFixed(3)} shows as a line`)
    }
})

test('the stone round the main door is the white of the sills, and stands out of the wall', () => {
  // The court front runs from its east corner to its west one; `out` is measured from it into the court.
  const [a, b] = [[-157.48, -1491.11], [-165.03, -1489.16]]
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  const place = (p: number[]) => { const [x, z] = [p[0] - a[0], p[2] - a[1]]; const [u, v] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return [x * u + z * v, v * x - u * z] }
  const white = channels(tones.rim)
  const near = part('center').filter((f) => corners(f).every((p) => { const [m, out] = place(p); return m > 2 && m < 6 && Math.abs(out) < 0.6 && p[1] - walk > 2.6 && p[1] - walk < 5 }))
  const pale = near.filter(([paint]) => { const c = channels(paint); return Math.min(...c) > 0xd8 })
  assert.ok(pale.length > 60, `${pale.length} faces`)
  for (const [paint] of pale) { const c = channels(paint); assert.ok(c[2] - c[0] >= white[2] - white[0] - 2, `${paint} is beige beside ${tones.rim}`) }
  const out = pale.flatMap((f) => corners(f).map((p) => Math.abs(place(p)[1])))
  assert.ok(Math.max(...out) > 0.35 && Math.max(...out) < 0.5, `the top stands ${Math.max(...out).toFixed(2)} m out`)
})

test('the solar panels stand off the roof, and the garden wall runs into the corner pavilion', () => {
  const panels = part('rooftop').filter(([paint]) => paint === '#4b5052')
  assert.equal(panels.length, 8)
  const roof = 10.65
  for (const f of panels) for (const [, y] of corners(f)) assert.ok(y - walk - roof > 0.14 && y - walk - roof < 0.41, `${(y - walk - roof).toFixed(2)} m over the roof`)
  // The pavilion's wall to the forecourt runs from its north corner to its west corner.
  const [a, b] = [[-160.15, -1518.1], [-162.75, -1515.3]]
  const across = (p: number[]) => ((p[0] - a[0]) * (b[1] - a[1]) - (p[2] - a[1]) * (b[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1])
  const wall = part('garden wall').flatMap(corners).filter((p) => p[1] - walk > 1.3 && p[0] > -164)
  const sides = wall.map(across)
  assert.ok(Math.min(...sides) < 0 && Math.max(...sides) > 0, 'its coping goes into the wall')
})
