// Six houses drawn by hand from the photographs of 2007 (src/atlas/street/photographed-houses-south.ts), against what the
// lidar of 2025 measured of them, what the photographs show, and the ground laid before them.
import assert from 'node:assert/strict'
import { test } from 'node:test'
// The models come first: they and the houses that call them name each other.
import { drawn } from '../src/atlas/street/models'
import { models } from '../src/atlas/street/photographed-houses-south'
import place from '../data/scene/places/photographed-houses-south.json'
import looks from '../data/scene/looks-by-hand-2026.json'
import grounds from '../data/scene/grounds-2026.json'
import fences from '../data/scene/barriers-2026.json'
import trees from '../data/scene/trees-2026.json'
import { islandBuildings } from '../src/content/island'
import { local } from '../src/atlas/geo'
import { hands } from '../src/atlas/street/house'
import { panes } from '../src/atlas/street/masonry'
import type { Face, Model } from '../src/atlas/street/parts'
import { dress, island } from '../src/atlas/street/surround'

type XY = [number, number]
type Frame = [east: number, south: number, bearing: number]
/** Where the front of each house begins, the bearing it looks to, its highest measured roof, and how far a thin piece may stand over that. */
const houses: Record<string, { frame: Frame; top: number; over: number }> = {
  // The chimney stack at the left end.
  'city-265144': { frame: [-203.06, -1149.31, 169.8], top: 9.2, over: 0.45 },
  'city-772045': { frame: [-38.58, -838.61, 46.5], top: 9.1, over: 0.2 },
  'city-116179': { frame: [-371.67, -408.9, 96.4], top: 8.87, over: 0.6 },
  'city-138538': { frame: [-41.21, -884.53, 209.8], top: 8.6, over: 0.7 },
  'city-237496': { frame: [-282.15, -396.37, 94.6], top: 11.2, over: 0.2 },
  // The urns on the parapet.
  'city-279071': { frame: [85.04, -421.22, 251.9], top: 6.15, over: 0.85 },
}
const lawn = 0.5
const glass = new Set(Object.values(panes))
/** A house as it is drawn, its corners in its own frame: u to the right as one stands before it, v back from the street, z over the lawn. */
const seen = Object.entries(houses).map(([id, { frame: [x, z, bearing], ...measured }]) => {
  const b = islandBuildings.find((b) => b.id === id)!
  assert.ok(b, `${id} is not on the map`)
  const { wall, rim, slope, deck } = dress(b)
  const draw = () => {
    const model: Model = []
    models[id](model, 1, { wall, trim: rim, tile: slope, deck }, b)
    return model
  }
  const [e, s] = [Math.sin((bearing * Math.PI) / 180), -Math.cos((bearing * Math.PI) / 180)]
  const own = (east: number, south: number): XY => [(east - x) * s - (south - z) * e, -(east - x) * e - (south - z) * s]
  const model = draw()
  const faces = model.flatMap((p) => p.faces).map(([color, ...corners]: Face) => ({ color, at: corners.filter((p) => p !== undefined).map(([a, y, c]) => [...own(a, c), y - lawn]) }))
  return { id, b, draw, model, own, faces, wall, slope, ...measured }
})
const by = (id: string) => seen.find((h) => h.id === id)!
type Drawn = (typeof seen)[number]
/** The faces that lie wholly in a box of the house's own frame. */
const inBox = (h: Drawn, [u0, u1]: XY, [v0, v1]: XY, [z0, z1]: XY, color?: (c: string) => boolean) => h.faces.filter((f) => (!color || color(f.color)) && f.at.every(([u, v, z]) => u >= u0 && u <= u1 && v >= v0 && v <= v1 && z >= z0 && z <= z1))
const highest = (faces: Drawn['faces']) => Math.max(...faces.flatMap((f) => f.at.map((p) => p[2])))

test('each house has a model of its own, within its budget, the same on every visit, with no broken corner', () => {
  // And the garage with rooms over it behind the stone entrance, which goes with city-237496.
  assert.deepEqual(Object.keys(models).sort(), [...Object.keys(houses), 'city-203264'].sort())
  for (const h of seen) {
    assert.equal(drawn[h.id], models[h.id])
    assert.ok(!hands[h.id], `${h.id} is also in the table of the general rules`)
    const triangles = h.faces.reduce((n, f) => n + f.at.length - 2, 0)
    assert.ok(triangles > 3000 && triangles < 20_000, `${h.id}: ${triangles} triangles`)
    assert.ok(h.faces.every((f) => f.at.every((p) => p.every(Number.isFinite))), h.id)
    assert.deepEqual(h.draw(), h.model)
    for (const p of h.model) assert.ok(p.from?.source && p.from.date?.startsWith('2007') && p.from.basis && p.from.confidence, `${p.name} does not say where it was read`)
    // No number, no name: nothing on these houses is written.
    assert.equal(h.model.flatMap((p) => p.signs).length, 0)
  }
})

test('they are drawn today and near to only, and no earlier year has them', () => {
  for (const h of seen) {
    const shown = (year: number, far: boolean) => island([], [h.b], year, far, true).map((a) => a.massing)
    assert.ok(shown(2026, false).includes('by hand'), h.id)
    assert.ok(!shown(2026, true).includes('by hand'), h.id)
    assert.deepEqual(shown(1952, false), [], h.id)
  }
})

test('they stand on their outlines and as high as the lidar found them', () => {
  for (const h of seen) {
    const ring = h.b.ring.map((p) => local(p) as XY).map(([x, z]) => h.own(x, z))
    const away = (p: number[]) => {
      let least = Infinity,
        hit = false
      ring.forEach((a, i) => {
        const c = ring[(i + 1) % ring.length],
          [du, dv] = [c[0] - a[0], c[1] - a[1]]
        const k = Math.min(1, Math.max(0, ((p[0] - a[0]) * du + (p[1] - a[1]) * dv) / (du * du + dv * dv || 1)))
        least = Math.min(least, Math.hypot(p[0] - a[0] - du * k, p[1] - a[1] - dv * k))
        if (a[1] > p[1] !== c[1] > p[1] && p[0] < (du * (p[1] - a[1])) / dv + a[0]) hit = !hit
      })
      return hit ? 0 : least
    }
    // Eaves, porches, stairs and rooms added since the outline was drawn reach over it, by less than a room.
    const far = h.faces.flatMap((f) => f.at).filter((p) => away(p) > 1)
    const corners = h.faces.reduce((n, f) => n + f.at.length, 0)
    assert.ok(far.length < corners * 0.2, `${h.id}: ${((far.length / corners) * 100).toFixed(0)} in a hundred corners lie outside the outline`)
    const top = highest(h.faces)
    assert.ok(top > h.top - 0.15 && top < h.top + h.over, `${h.id}: drawn ${top.toFixed(2)} m high, measured ${h.top}`)
    assert.ok(Math.min(...h.faces.flatMap((f) => f.at.map((p) => p[2]))) > -0.5, `${h.id} hangs under the ground`)
  }
})

test('a house has its photographed wall color and glass on every side', () => {
  const by = looks.buildings as unknown as Record<string, { wall: { value: string } }>
  for (const h of seen) {
    assert.ok(by[h.id].wall.value, h.id)
    assert.ok(h.faces.filter((f) => f.color === h.wall).length > 100, `${h.id}: its wall color ${h.wall} is hardly there`)
    const panesOf = h.faces.filter((f) => glass.has(f.color)).map((f) => f.at[0])
    const [us, vs] = [0, 1].map((i) => panesOf.map((p) => p[i]))
    assert.ok(panesOf.length > 20 && Math.max(...us) - Math.min(...us) > 9 && Math.max(...vs) - Math.min(...vs) > 7, `${h.id}: ${panesOf.length} panes`)
  }
})

test('city-265144: a straight porch eave, tile over the garage doors, and an iron balcony', () => {
  const h = by('city-265144')
  // The ends of the first row of tiles lie level from one end of the porch to the other.
  const eave = h.faces.filter((f) => f.color !== h.wall).flatMap((f) => f.at).filter(([u, v, z]) => u > 0.3 && u < 12.1 && v < -0.76 && v > -0.9 && z > 2.6 && z < 3.2)
  assert.ok(Math.min(...eave.map((p) => p[0])) < 0.75 && Math.max(...eave.map((p) => p[0])) > 11.6)
  const level = (from: number, to: number) => Math.max(...eave.filter(([u]) => u > from && u < to).map((p) => p[2]))
  for (let u = 0.9; u < 11; u += 1) assert.ok(Math.abs(level(u, u + 1) - level(5, 6)) < 0.03, `the eave of the porch bends at ${u.toFixed(1)}: ${level(u, u + 1)} beside ${level(5, 6)}`)
  // Tile over both garage doors, whose tops stand at 2.4 m, and again over the upper windows.
  assert.ok(h.faces.some((f) => f.at.some(([u, v, z]) => u > 18 && v < 7.5 && Math.abs(z - 3.3) < 0.05)), 'no skirt of tile')
  assert.ok(h.faces.some((f) => f.at.some(([u, v, z]) => u > 13 && u < 18 && v < 6.8 && z > 6 && z < 6.4)), 'no hood of tile')
  assert.ok(inBox(h, [8.5, 10.75], [1.8, 2.5], [3.7, 4.6]).length > 15, 'no balcony')
})

test('city-772045: the pointed windows climb the rounded wall, and the balcony hangs under its own roof', () => {
  const h = by('city-772045')
  // Glass on the round, by how far it is from the middle of the drum.
  const lead = h.faces.filter((f) => glass.has(f.color) && f.at.every(([u, v]) => Math.abs(Math.hypot(u - 2, v - 3.2) - 3.5) < 0.3))
  const feet = lead.map((f) => Math.min(...f.at.map((p) => p[2]))).filter((z) => z > 3)
  assert.ok(Math.min(...feet) < 3.7 && Math.max(...feet) > 4.1, 'the windows do not climb')
  assert.ok(inBox(h, [4, 8.1], [-7.45, -5.5], [3.4, 4.6]).length > 60, 'no iron rail')
  // The lidar has open ground left of the balcony, where the photograph of 2007 still has a part of it.
  assert.equal(inBox(h, [1.7, 3.9], [-7.4, -5.8], [2.9, 4.6]).length, 0)
  // The rail bellies out toward the street and stands straight at its two short ends; four timbers reach out under the floor.
  assert.ok(inBox(h, [4.1, 8], [-7.45, -7.3], [3.5, 4.3]).length > 20 && !inBox(h, [3.9, 4.14], [-7.2, -5.6], [3.5, 4.5]).length)
  assert.ok(inBox(h, [4.1, 8], [-7.3, -5.5], [1.5, 3.05]).filter((f) => f.at.some(([, v]) => v < -7) && f.at.some(([, v]) => v > -6)).length >= 8, 'nothing carries the floor')
  // Nothing white shows between the slopes but the small gable under the higher ridge.
  const bare = h.faces.filter((f) => f.color === h.wall && f.at.some(([, v, z]) => z > 6.75 && v > 0) && !f.at.every(([, v]) => v > 11.3 && v < 11.4) && !f.at.every(([u, v]) => Math.hypot(u - 2, v - 3.2) < 3.65) && !f.at.every(([u, v]) => u > 7.6 && u < 8.7 && v < -0.9))
  assert.deepEqual(bare.map((f) => f.at.map((p) => p.map((n) => +n.toFixed(1)))), [])
})

test('city-116179: the stone entrance frames a door that can be seen', () => {
  const h = by('city-116179')
  const leaves = inBox(h, [14.6, 16], [0.1, 0.4], [0.5, 2.7])
  assert.ok(leaves.some((f) => f.color === '#6b2e28') && leaves.some((f) => glass.has(f.color)), 'no door behind the stone')
  // Nothing lies across the opening.
  assert.equal(h.faces.filter((f) => f.at.every(([, v]) => v < 0.02 && v > -0.3) && Math.min(...f.at.map((p) => p[0])) < 15.1 && Math.max(...f.at.map((p) => p[0])) > 15.6 && Math.min(...f.at.map((p) => p[2])) < 1.5 && Math.max(...f.at.map((p) => p[2])) > 1.7).length, 0)
  assert.ok(highest(inBox(h, [14, 16.7], [-0.25, 0], [4, 6])) > 5.4, 'the stone stops short of its scrolls')
})

test('city-138538: wings of two stories under a lower eave, and the frieze from corner to corner', () => {
  const h = by('city-138538')
  for (const side of [[-3, 0], [13.2, 15.8]] as XY[]) {
    const lights = inBox(h, side, [3.3, 3.6], [0, 5.2], (c) => glass.has(c)).map((f) => f.at[0][2])
    assert.ok(lights.some((z) => z < 2.4) && lights.some((z) => z > 3.4), 'a wing without two rows of glass')
  }
  // The low roof beside the left wing has a floor of sheet, an edge and three posts down to the lawn.
  const patio = inBox(h, [-5.7, -2.8], [3.3, 9.7], [-1, 3.6])
  assert.ok(patio.some((f) => f.color === '#9aa197') && new Set(patio.filter((f) => f.at.some((p) => p[2] < 0.1)).map((f) => Math.round(f.at[0][1] / 3))).size === 3, 'a roof without posts')
  const band = inBox(h, [-0.05, 13.25], [2.85, 2.96], [5.55, 6.55], (c) => c === '#3d322a').flatMap((f) => f.at.map((p) => p[0]))
  assert.ok(Math.min(...band) < 0.05 && Math.max(...band) > 13.15)
  // One chimney has a black cap and the other is white to its top.
  const stack = (u0: number, u1: number) => h.faces.filter((f) => f.at.every(([u, v, z]) => u > u0 && u < u1 && v > 6 && v < 7.8 && z > 8.55 && z < 9.3))
  assert.ok(stack(-0.3, 1).some((f) => f.color === '#2c2a29') && !stack(12, 13.4).some((f) => f.color === '#2c2a29'))
})

test('city-237496: the round tower, the slotted parapet of the porch, the rock arches and the solid chimney', () => {
  const h = by('city-237496')
  const drum = h.faces.filter((f) => glass.has(f.color) && f.at.every(([u, v, z]) => Math.abs(Math.hypot(u - 12.9, v - 2.7) - 3.45) < 0.2 && z > 4.5 && z < 6.6))
  const bearings = new Set(drum.map((f) => Math.round(((Math.atan2(f.at[0][1] - 2.7, f.at[0][0] - 12.9) * 180) / Math.PI + 360) / 30) * 30))
  assert.ok(bearings.size >= 3, 'fewer than three windows round the tower')
  assert.ok(Math.abs(highest(h.faces.filter((f) => f.at.every(([u, v]) => Math.abs(Math.hypot(u - 12.9, v - 2.7) - 3.6) < 0.4 && v < 2.6))) - 8.16) < 0.1, 'the tower')
  // The chimney is a plain shaft: no glass in it.
  const shaft = h.faces.filter((f) => f.at.every(([u, v, z]) => u > 6.2 && u < 8.4 && v > 2.1 && v < 3.9 && z > 7))
  assert.ok(highest(shaft) > 10.6 && !shaft.some((f) => glass.has(f.color)))
  const rock = h.faces.filter((f) => f.at.every(([u, v, z]) => Math.abs(Math.hypot(u - 2.4, v - 2.9) - 3.15) < 0.3 && v < 2.9 && z < 3.7 && z > 0) && /^#[6-9a]/.test(f.color))
  assert.ok(rock.length > 300, `${rock.length} faces of rock`)
})

test('city-279071: the curved parapet with its urns, higher than both shoulders', () => {
  const h = by('city-279071')
  const crest = (u: number) => highest(h.faces.filter((f) => f.color === h.wall && f.at.every(([, v]) => Math.abs(v) < 0.01) && Math.min(...f.at.map((p) => p[0])) <= u && Math.max(...f.at.map((p) => p[0])) >= u))
  assert.ok(crest(5.6) > 5.95 && crest(12) > 5.45, `the middle ${crest(5.6)} and the right corner ${crest(12)} are raised`)
  assert.ok(Math.abs(crest(1.5) - 5.12) < 0.05 && Math.abs(crest(9.5) - 5.12) < 0.05, 'the shoulders')
  for (const u of [5.6, 12.08]) assert.ok(highest(h.faces.filter((f) => f.at.every(([x, v]) => Math.abs(x - u) < 0.35 && v > -0.2 && v < 0.5))) > crest(u) + 0.6, `no urn at ${u}`)
  // Nothing of the entrance stands before it but its steps, the rail and the planter.
  assert.equal(h.faces.filter((f) => f.at.every(([u, v, z]) => u > 4 && u < 7.2 && v < -0.2 && z > 1.6)).length, 0)
})

test('the ground before them says where it was read, and what it leaves out was there', () => {
  const g = place.grounds
  const known = new Set(Object.keys(place.sources))
  const rows = [...g.misread, ...g.paving, ...g.beds, ...g.barriers, ...g.pillars, ...g.grown]
  for (const row of rows) assert.ok(known.has(row.source) && row.date && ['measured', 'estimated', 'interpreted'].includes(row.confidence), row.id)
  const read = new Set([...[...grounds.paving, ...grounds.pools, ...fences.barriers].map((r) => r.id), ...(trees as { trees: { id: string }[] }).trees.map((r) => r.id)])
  for (const row of g.misread) assert.ok(read.has(row.id) && row.why, `${row.id} is not a row of the script`)
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length)
  // The brick walk of city-138538 passes between two piers, and no fence crosses it.
  const h = by('city-138538')
  const own = (p: number[]) => h.own(...(local(p as XY) as XY))
  const near = g.pillars.map((p) => own(p.at)).filter(([u, v]) => u > 5 && u < 9 && v > -6 && v < -4)
  assert.equal(near.length, 2)
  const [left, right] = near.map((p) => p[0]).sort((a, b) => a - b)
  for (const row of g.barriers.filter((b) => b.material === 'iron')) {
    const us = row.line.map(own).filter(([u, v]) => Math.abs(u) < 25 && v > -8 && v < 0).map((p) => p[0])
    if (us.length) assert.ok(Math.max(...us) < left + 0.2 || Math.min(...us) > right - 0.2, `${row.id} crosses the walk`)
  }
})

test('the houses beside them stand under their own roofs', () => {
  const rows = place.roofs.buildings
  for (const [id, row] of Object.entries(rows)) {
    assert.ok(row.source.every((name) => name in place.sources) && row.why && row.instead.length, id)
    for (const f of row.faces) assert.ok(f.ring.length > 2 && f.ring.length === f.h.length, id)
  }
  // The house behind city-279071 is two stories and one: each has walls of its own, and the lower ones reach no higher than its flat roof.
  assert.equal(rows['city-265576'].walls.length, 2)
  // No roof lies over the pool behind city-138538, where the lidar has the screen of a cage.
  const h = by('city-138538')
  const eave = rows['city-440704'].faces.flatMap((f) => f.ring.map((p) => h.own(...(local(p as XY) as XY))[1]))
  assert.ok(Math.min(...eave) > 15, `${Math.min(...eave)}`)
})
