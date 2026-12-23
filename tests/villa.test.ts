// The hand-drawn Villa de Leon (src/atlas/street/villa-de-leon.ts) against what was measured of it
// and what the photographs of 2006 and 2013 show.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import looks from '../data/scene/looks-by-hand-2026.json'
import { islandBuildings } from '../src/content/island'
import { dress } from '../src/atlas/street/surround'
import { courtEaves, courtPlants, drawVillaDeLeon, paints, terrace, villaDeLeon } from '../src/atlas/street/villa-de-leon'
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
