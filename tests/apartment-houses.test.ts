// The Palace of Florence and the Palmerin, drawn by hand (src/atlas/street/apartment-houses.ts), against what was
// measured of them and what the photographs of 1926 to 2009 and the county's aerials show.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import florence from '../data/scene/places/palace-of-florence.json'
import hotel from '../data/scene/places/palmerin.json'
import looks from '../data/scene/looks-by-hand-2026.json'
import roofs from '../data/scene/roofs-2026.json'
import { islandBuildings } from '../src/content/island'
import { local } from '../src/atlas/geo'
import { models, palace, palaceOfFlorence, palmerin, palmerinHotel } from '../src/atlas/street/apartment-houses'
import { drawn } from '../src/atlas/street/models'
import type { Face, Model } from '../src/atlas/street/parts'
import { dress, island } from '../src/atlas/street/surround'

/** The most triangles a model may have. */
const budget = 40_000
/** The model's zero, the sidewalk, in the scene. */
const walk = 0.5
type XY = [number, number]
type Frame = { origin: number[]; along: number[] }

/** A house as it is drawn, its corners in its own frame: u along the boulevard, v back from it, z over the sidewalk. */
function house(id: string, { origin, along }: Frame) {
  const b = islandBuildings.find((b) => b.id === id)!
  const { wall, rim, slope, deck } = dress(b)
  const draw = () => {
    const model: Model = []
    models[id](model, 1, { wall, trim: rim, tile: slope, deck }, b)
    return model
  }
  const model = draw()
  const own = (x: number, z: number): XY => {
    const [p, q] = [x - origin[0], z - origin[1]]
    return [p * along[0] + q * along[1], p * along[1] - q * along[0]]
  }
  const at = ([, ...corners]: Face) => corners.filter((p) => p !== undefined).map(([x, y, z]) => [...own(x, z), y - walk])
  const part = (name: string) => model.filter((p) => p.name.endsWith(' • ' + name)).flatMap((p) => p.faces)
  const box = (faces: Face[]) => {
    const all = faces.flatMap(at)
    return [0, 1, 2].map((i) => [Math.min(...all.map((p) => p[i])), Math.max(...all.map((p) => p[i]))])
  }
  return { id, b, draw, model, own, at, part, box, tones: { wall, rim, slope, deck }, every: model.flatMap((p) => p.faces) }
}
const pf = house(palaceOfFlorence, palace)
const pm = house(palmerinHotel, palmerin)
const near = (is: number, measured: number, by: number, what: string) => assert.ok(Math.abs(is - measured) <= by, `${what}: ${is.toFixed(2)}, measured ${measured}`)
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const away = (p: number[], a: number[], b: number[]) => {
  const [u, v] = [b[0] - a[0], b[1] - a[1]]
  const k = Math.min(1, Math.max(0, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v || 1)))
  return Math.hypot(p[0] - a[0] - u * k, p[1] - a[1] - v * k)
}

test('each house is drawn within its budget, the same on every visit, with no broken corner', () => {
  for (const h of [pf, pm]) {
    const triangles = h.every.reduce((n, f) => n + h.at(f).length - 2, 0)
    assert.ok(triangles <= budget && triangles > 20_000, `${h.id}: ${triangles} triangles`)
    assert.ok(h.every.every((f) => h.at(f).every((p) => p.every(Number.isFinite))), h.id)
    assert.deepEqual(h.draw(), h.model)
    for (const p of h.model) assert.ok(p.from?.source && p.from.date && p.from.basis, `${p.name} does not say where it was read`)
  }
})

test('they are drawn today and near to only, and no earlier year has them', () => {
  for (const h of [pf, pm]) {
    assert.equal(drawn[h.id], models[h.id])
    const shown = (year: number, far: boolean) => island([], [h.b], year, far, true).map((a) => a.massing)
    assert.deepEqual(shown(2026, false), ['by hand'])
    assert.notDeepEqual(shown(2026, true), ['by hand'])
    assert.deepEqual(shown(1952, false), [])
  }
})

test('nothing with walls rises above what the lidar measured, and the towers reach it', () => {
  const tops = (id: 'city-772075' | 'city-772047') => [roofs.buildings[id].top, Math.max(...(looks.buildings as unknown as Record<string, { masses: { value: { top: number }[] } }>)[id].masses.value.map((m) => m.top))]
  // The battlements of the tower; its corner piers and the iron crown over them are thinner than the lidar can hold.
  const [florenceTop] = tops('city-772075')
  const crest = pf.part('tower').flatMap(pf.at).map((p) => p[2]).sort((a, b) => b - a)
  assert.ok(crest[0] < florenceTop + 1.3, `a pier to ${crest[0].toFixed(2)}`)
  assert.ok(crest.filter((z) => Math.abs(z - florenceTop) < 0.06).length > 100, 'the battlements are not at the measured top')
  for (const name of ['walls', 'court', 'belvedere', 'roofs', 'arcade roof', 'terrace']) assert.ok(pf.box(pf.part(name))[2][1] < florenceTop - 6, name)
  near(pf.box(pf.part('crown'))[2][1], 29, 0.5, 'the vane on the crown')
  const [palmerinTop] = tops('city-772047')
  near(pm.box(pm.every)[2][1], palmerinTop, 0.12, 'the tower of the Palmerin')
})

test('they stand on their outlines', () => {
  // The Palace fills its rectangle of 41.17 by 22.88 m, which the outline of the City follows, taking in the terrace, the stair and the balconies.
  const [u, v] = pf.box(pf.part('walls'))
  for (const [is, to] of [[u[0], 0], [u[1], 41.17], [v[0], 0], [v[1], 22.88]]) near(is, to, 0.1, 'a wall of the Palace')
  const plot = pf.b.ring.map((p) => { const [x, z] = local(p); return pf.own(x, z) })
  for (let k = 0.5; k < 41; k += 1) for (const q of [0, 22.88]) if (q || k < 16 || k > 25.2) {
    const off = Math.min(...plot.map((a, i) => away([k, q], a, plot[(i + 1) % plot.length])))
    assert.ok(off < 2.3, `${off.toFixed(2)} m from the outline at ${k}, ${q}`)
  }
  // The walls of the Palmerin follow the ones laid down for it: none stands more than a hand outside them.
  const [x0, z0] = local(pm.b.ring[0])
  const rings = pm.b.shape!.walls!.map((r) => Array.from({ length: r.length / 2 }, (_, i) => pm.own(x0 + r[i * 2] / 100, z0 + r[i * 2 + 1] / 100)))
  assert.equal(rings.length, 2, 'the house and its court')
  for (const name of ['walls', 'back walls'])
    for (const [p, q, z] of pm.part(name).flatMap(pm.at)) {
      if (z > 1) assert.ok(within([p, q], rings[0]) || Math.min(...rings[0].map((a, i) => away([p, q], a, rings[0][(i + 1) % rings[0].length]))) < 0.35, `${name}: ${p.toFixed(2)}, ${q.toFixed(2)}`)
    }
  // No wall stands on the lawn at the corner, where the outline of the City takes in a tree.
  assert.ok(!within([33, 5], rings[0]) && within([25, 9], rings[0]) && within([8.45, 7.95], rings[1]))
})
const within = ([x, y]: XY, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > y !== ring[j][1] > y && x < ((ring[j][0] - ring[i][0]) * (y - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit
  return hit
}

test('the Palace has its tower with the crown, the open belvedere, the stair up the outside and the arcade in the court', () => {
  const [tu, tv, tz] = pf.box(pf.part('tower'))
  assert.ok(tu[1] < 6 && tv[1] < 5.5 && tz[0] > 11, 'the tower stands on the north corner')
  const [bu, bv] = pf.box(pf.part('belvedere'))
  assert.ok(bu[0] > 35 && bv[1] < 5.6, 'the belvedere stands on the southeast corner')
  // From the first landing to the room of the tower.
  const [, , sz] = pf.box(pf.part('outside stair'))
  assert.ok(sz[0] < 9 && sz[1] > 15)
  const [au, av, az] = pf.box(pf.part('arcade roof'))
  assert.ok(au[0] > 16 && au[1] < 25.1 && av[0] > 12, 'the arcade closes the court at the back')
  near(az[1], 9.36, 0.1, 'its tiles')
  // The court is open to the boulevard: no wall stands across it.
  const across = pf.part('walls').flatMap(pf.at).filter(([p, q, z]) => p > 17 && p < 24.2 && Math.abs(q) < 0.3 && z > 1)
  assert.equal(across.length, 0)
})

test('battlements run round every roof of the Palace, evenly and with a cut in each', () => {
  // The tops of the merlons along the front of the southeast wing, 10.35 m up, by the paint of the wall.
  const peaks = new Set(pf.part('walls').flatMap(pf.at).filter(([p, q, z]) => Math.abs(q) < 0.02 && p > 25 && p < 35.8 && Math.abs(z - 10.35) < 0.005).map(([p]) => p.toFixed(2)))
  assert.ok(peaks.size >= 28, `${peaks.size} corners`)
  const line = [...peaks].map(Number).sort((a, b) => a - b)
  for (let i = 1; i < line.length; i++) assert.ok(line[i] - line[i - 1] < 0.45, `a gap at ${line[i]}`)
})

test('the air conditioners of the Palace stand in small groups on its roofs, as the aerial of 2022 has them', () => {
  // Each has a round fan guard on top, laid as a ring of thin triangles about its middle.
  const guards = pf.part('air conditioners').filter((f) => f[0] === '#565c5b')
  const middles = [...new Set(guards.map((f) => pf.at(f)[0].slice(0, 2).map((n) => n.toFixed(2)).join()))].map((s) => s.split(',').map(Number))
  assert.equal(middles.length, 32)
  for (const [i, [u, v]] of middles.entries()) {
    assert.ok(u > 0.6 && u < 40.6 && v > 0.6 && v < 22.3, `one at ${u}, ${v} hangs over the edge`)
    assert.ok(middles.every(([p, q], k) => k === i || Math.hypot(p - u, q - v) > 0.74), `two in one place at ${u}, ${v}`)
  }
})

test('nothing covers a window low in the tower, and no battlements cross the foot of the back stair\'s head', () => {
  // The walls of the block rise past the tower's windows in the same plane.
  const covers = (f: Face, depth: 0 | 1, m: number, z: number) => {
    const c = pf.at(f)
    return c.every((p) => Math.abs(p[depth]) < 0.03) && within([m, z], c.map((p): XY => [p[1 - depth], p[2]]))
  }
  const walls = [...pf.part('walls'), ...pf.part('tower'), ...pf.part('trim')]
  for (const [depth, m, z] of [[1, 1.28, 13.6], [0, 3.1, 13.6], [0, 3.1, 14.1], [0, 1.42, 12.9], [0, 1.42, 13.6]] as [0 | 1, number, number][]) assert.equal(walls.filter((f) => covers(f, depth, m, z)).length, 0, `the window at ${m}, ${z}`)
  // Of the wall there, only the round head of its window has corners between the roof and the tops of the battlements.
  const loose = pf.part('walls').flatMap(pf.at).filter(([u, v, z]) => Math.abs(v - 22.88) < 0.4 && u > 17.4 && u < 20.1 && Math.abs(u - 18.95) > 0.3 && z > 10 && z < 10.4)
  assert.deepEqual(loose, [])
})

/** Whether a face covers a place on the wall that runs along one axis of the house, `depth` being the other axis. */
const covered = (c: number[][], depth: 0 | 1, wall: number, m: number, z: number, by = 0.2) =>
  c.every((p) => Math.abs(p[depth] - wall) < by) && within([m, z], c.map((p): XY => [p[1 - depth], p[2]]))

test('the open rooms of the Palace are rooms, and their inside shows on no outside wall', () => {
  // The lidar reaches the floor of the tower's room at 15.55 m. Its walls are the pink of the house in shade, not black.
  const room = pf.part('tower').filter((f) => pf.at(f).every((p) => p[0] > 0.3 && p[0] < 4.7 && p[1] > 0.3 && p[1] < 4.27 && p[2] > 15.5 && p[2] < 19.05))
  const inside = new Set(room.filter((f) => { const c = pf.at(f); return Math.max(...c.map((p) => p[2])) - Math.min(...c.map((p) => p[2])) > 1 }).map((f) => f[0]))
  assert.equal(inside.size, 1, 'the four walls of the room have one tone')
  const [tone] = inside
  assert.ok(channels(tone)[0] > 110 && channels(tone)[0] > channels(tone)[2] + 20, tone)
  assert.ok(room.some((f) => pf.at(f).every((p) => Math.abs(p[2] - 15.55) < 0.01)), 'the room has no floor')
  // A lining that ran on to the corner would draw a line down the wall next to it.
  for (const f of pf.part('tower')) if (f[0] === tone) for (const [u, v] of pf.at(f)) assert.ok(u > 0.3 && u < 4.7 && v > 0.3 && v < 4.27, `the inside comes out at ${u.toFixed(2)}, ${v.toFixed(2)}`)
  // One looks through it: no face stands across the middle arch of any side.
  for (const [depth, wall, m] of [[1, 0, 2.62], [1, 4.57, 2.5], [0, 0, 2.3], [0, 5, 2.285]] as [0 | 1, number, number][])
    assert.ok(!pf.part('tower').some((f) => covered(pf.at(f), depth, wall, m, 17.2, 0.4)), `the arch at ${wall} is walled up`)
})

test('the stack on the terrace stands where the lidar has it, and the sheets end where they are torn', () => {
  const own = (name: string) => pf.part(name).map(pf.at)
  const stack = [...own('walls'), ...own('trim')].filter((c) => c.every(([u, v, z]) => u > 10.8 && u < 11.8 && v > 6.9 && v < 8.05 && z > 14))
  const all = stack.flat()
  near(Math.max(...all.map((p) => p[2])), 15.13, 0.05, 'the top of the stack')
  for (const [i, lo, hi] of [[0, 10.88, 11.75], [1, 7, 7.95]]) { near(Math.min(...all.map((p) => p[i])), lo, 0.05, 'the stack'); near(Math.max(...all.map((p) => p[i])), hi, 0.05, 'the stack') }
  // The sheets slope from 12.2 m down toward the court. Behind them only bare beams cross the terrace.
  const sheets = pf.model.flatMap((p) => p.faces.filter((f) => p.finish?.[f[0]] === 'metal-seam')).map(pf.at)
  assert.ok(sheets.length > 3)
  assert.ok(sheets.flat().every(([u, v]) => v > 4.8 && v < (u > 14.8 ? 8.6 : 9.2)), 'a sheet lies where the lidar has none')
})

test('the only words are the name on the plate in the court of the Palace', () => {
  assert.deepEqual(pf.model.flatMap((p) => p.signs.map((s) => s.text)), ['PALACE', 'of', 'FLORENCE'])
  for (const s of pf.model.flatMap((p) => p.signs)) for (const [x, y, z] of s.corners) {
    const [u] = pf.own(x, z)
    assert.ok(u > 16 && u < 25.2 && y - walk > 2.9 && y - walk < 3.7)
  }
  // The shields beside the arches of the Palmerin bear a number and a monogram in the photographs: they are left blank.
  assert.equal(pm.model.flatMap((p) => p.signs).length, 0)
})

test('the Palmerin opens to the boulevard in three pointed arches on two twisted columns', () => {
  const front = pm.part('trim').filter((f) => pm.at(f).every(([u, v, z]) => u > 4.4 && u < 12.5 && v < 0.9 && z > 0.5 && z < 5))
  // A twisted shaft is a round of faces that all lie within a hand of its middle.
  for (const u of [7.17, 9.685]) {
    const shaft = front.filter((f) => pm.at(f).every((p) => Math.abs(p[0] - u) < 0.2 && p[2] > 1 && p[2] < 2.9))
    assert.ok(shaft.length > 60, `${shaft.length} faces round ${u}`)
  }
  // Between the piers and the columns the way in is clear up to where the arches spring.
  const walls = [...pm.part('walls'), ...pm.part('trim')]
  for (const u of [5.9, 8.43, 10.95]) assert.ok(!walls.some((f) => { const c = pm.at(f); return c.every((p) => p[1] < 0.6 && p[2] < 3) && Math.min(...c.map((p) => p[0])) < u - 0.3 && Math.max(...c.map((p) => p[0])) > u + 0.3 && Math.min(...c.map((p) => p[2])) > 0.8 }), `the arch at ${u} is walled up`)
})

test('the street door of the Palmerin is plain and tall, and no wall shows in the cream under its triple windows', () => {
  const walls = [...pm.part('walls'), ...pm.part('trim')]
  const door = pm.part('walls').filter((f) => Math.min(...channels(f[0])) > 180 && pm.at(f).every(([u, v, z]) => u > 26.7 && u < 28 && Math.abs(v - 5.6) < 0.2 && z > 0.8 && z < 3.2)).flatMap(pm.at)
  near(Math.max(...door.map((p) => p[0])) - Math.min(...door.map((p) => p[0])), 1.12, 0.03, 'the width of the door')
  near(Math.max(...door.map((p) => p[2])) - Math.min(...door.map((p) => p[2])), 2.22, 0.03, 'its height')
  for (const z of [1.2, 2, 2.4, 2.9]) for (const u of [27.05, 27.35, 27.65]) {
    const over = walls.filter((f) => covered(pm.at(f), 1, 5.56, u, z))
    assert.ok(over.length && over.every((f) => Math.min(...channels(f[0])) > 180), `no glass in the door at ${u}, ${z}`)
  }
  // The carved base is one piece from side to side, on the boulevard and on the avenue.
  const cream = pm.part('trim').filter((f) => Math.min(...channels(f[0])) > 140).map(pm.at)
  for (const [depth, wall, from, to, foot, sill] of [[1, 5.56, 21.45, 25.55, 0.55, 1.5], [0, 29.37, 9.7, 13.9, 0.45, 1.1]] as [0 | 1, number, number, number, number, number][])
    for (let m = from; m <= to; m += 0.05) for (const z of [foot, (foot + sill) / 2 - 0.013, sill]) assert.ok(cream.some((c) => covered(c, depth, wall, m, z)), `the wall shows at ${m.toFixed(2)}, ${z.toFixed(2)}`)
})

test('a scalloped cornice of cream runs under the eaves of the Palmerin, and a rosette stands between its arches', () => {
  const trim = pm.part('trim').filter((f) => channels(f[0])[0] > 150).map(pm.at)
  // Its lower edge goes up and down in even scallops under the hipped roof of the arcade and under both of the high blocks.
  for (const [u0, u1, z] of [[4, 13, 6.1], [-5.9, -1, 11.6], [18.4, 21.8, 8.25]]) {
    const teeth = trim.filter((c) => c.every((p) => p[0] > u0 - 0.4 && p[0] < u1 + 0.4 && p[1] < 6 && Math.abs(p[2] - z) < 0.45))
    assert.ok(teeth.length > (u1 - u0) * 2, `${teeth.length} faces from ${u0} to ${u1}`)
  }
  for (const u of [7.17, 9.685]) assert.ok(trim.some((c) => c.every((p) => Math.hypot(p[0] - u, p[2] - 5.22) < 0.34 && p[1] < 0)), `no rosette at ${u}`)
})

test('its tower stands behind the court, its tiles are laid at the measured heights, and the court has the fountain and the two umbrellas', () => {
  const high = pm.part('roofs').flatMap(pm.at).filter(([, , z]) => z > 14.8)
  assert.ok(high.length > 100)
  assert.ok(high.every(([u, v]) => u > -5.2 && u < 1.4 && v > 14.8 && v < 19.4), 'only the tower is so high')
  // The eaves of the wings, from the lidar: 10.6 m at the back and 7.6 m in front.
  for (const z of [10.62, 7.55]) assert.ok(pm.part('roofs').flatMap(pm.at).filter((p) => Math.abs(p[2] - z) < 0.12).length > 200, `no tiles at ${z} m`)
  const [fu, fv, fz] = pm.box(pm.part('fountain'))
  near((fu[0] + fu[1]) / 2, 8.45, 0.05, 'the fountain')
  near((fv[0] + fv[1]) / 2, 7.95, 0.05, 'the fountain')
  near(fz[1], 1.92, 0.02, 'the fountain')
  const shades = pm.model.find((p) => p.name.endsWith('court umbrellas'))!
  assert.equal(shades.from?.confidence, 'estimated')
  assert.ok(pm.box(shades.faces)[2][1] < 3)
  // The lidar of January 2025 has them 2.3 m across, their middles at these two places.
  for (const [u, v] of [[4.54, 7.94], [11.98, 7.89]]) {
    const cloth = shades.faces.map(pm.at).filter((c) => c.every((p) => p[2] > 2.4 && Math.hypot(p[0] - u, p[1] - v) < 1.3) && c.some((p) => Math.hypot(p[0] - u, p[1] - v) > 1)).flat()
    near(Math.max(...cloth.map((p) => p[0])) - Math.min(...cloth.map((p) => p[0])), 2.2, 0.12, `the umbrella at ${u}`)
  }
  // The room of the tower has a floor from wall to wall, and the white deck beside it does not come out on the tower's wall.
  const floors = pm.part('walls').map(pm.at).filter((c) => c.every((p) => Math.abs(p[2] - 11.68) < 0.01))
  for (const at of [[-2, 15.75], [-4.3, 17], [0.45, 17.1], [-2, 18.45]] as XY[]) assert.ok(floors.some((c) => within(at, c.map((p): XY => [p[0], p[1]]))), `no floor at ${at}`)
  assert.ok(!pm.part('roofs').flatMap(pm.at).some(([u, v, z]) => Math.abs(u - 0.55) < 0.02 && v > 15.7 && v < 18.5 && Math.abs(z - 11.2) < 0.02), 'the deck shows on the wall of the tower')
})

test('what no photograph shows says that it is estimated', () => {
  for (const name of ['back walls', 'lean-to', 'back stoop', 'boxes behind', 'court umbrellas']) assert.equal(pm.model.find((p) => p.name.endsWith(' • ' + name))?.from?.confidence, 'estimated', name)
  assert.match(pf.model[0].from!.basis!, /estimated/)
})

test('both houses have the pink their sources show, the Palace the redder one, with pale trim', () => {
  const wall = (id: 'city-772075' | 'city-772047') => channels(looks.buildings[id].wall.value as string)
  for (const c of [wall('city-772075'), wall('city-772047')]) assert.ok(c[0] > c[1] + 30 && c[1] >= c[2], c.join())
  assert.ok(wall('city-772075')[1] < wall('city-772047')[1] - 20)
  for (const h of [pf, pm]) assert.ok(Math.min(...channels(h.tones.rim)) > 200, h.tones.rim)
})

test('the tile of the Palace is the pale tan of the Palmerin, as in the aerial, and no orange', () => {
  const [one, two] = [pf.tones.slope, pm.tones.slope].map(channels)
  one.forEach((c, i) => assert.ok(Math.abs(c - two[i]) < 12, `${pf.tones.slope} beside ${pm.tones.slope}`))
  assert.ok(one[0] - one[2] < 60, pf.tones.slope)
})

test('the tiles are drawn as a light mixed tan, paler on the Palace, whose slopes face away from the sun', () => {
  // The faces of the slopes, by the covering they are laid with: the ends of the tiles and their mouths are mixed from the same clay.
  const laidIn = (h: typeof pf) => h.model.flatMap((p) => p.faces.filter((f) => p.finish?.[f[0]] === 'barrel-tile').map((f) => channels(f[0])))
  const [one, two] = [pf, pm].map((h) => { const all = laidIn(h); assert.ok(all.length >= 3); return [0, 1, 2].map((k) => all.reduce((n, c) => n + c[k], 0) / all.length) })
  for (const c of [one, two]) assert.ok(c[0] > c[1] && c[1] > c[2] && c[2] > c[0] * 0.64, c.map(Math.round).join())
  assert.ok(one[1] > two[1] + 15, `${one.map(Math.round)} beside ${two.map(Math.round)}`)
})

test('the walls of the Palace are laid where they stand, and its north side has the low hedges of the lidar', () => {
  // The shade at the foot of the walls follows this ring: it has no step narrower than a stride to fold over in.
  const [x0, z0] = local(pf.b.ring[0])
  const [ring] = pf.b.shape!.walls!.map((r) => Array.from({ length: r.length / 2 }, (_, i) => pf.own(x0 + r[i * 2] / 100, z0 + r[i * 2 + 1] / 100)))
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) > 1.2, `a step at ${a}`) })
  for (const at of [[41.17, 0], [41.17, 22.88], [0, 22.88], [24.98, 0], [16.18, 15.28]]) assert.ok(ring.some((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < 0.05), `no corner at ${at}`)
  // Clipped hedges a meter high along the wall, low loose plants before a part of them, and lawn from there to the walk.
  const place = (p: number[]) => { const [x, z] = local(p as [number, number]); return pf.own(x, z) }
  const hedges = florence.grounds.barriers.filter((r) => r.kind === 'hedge' && r.line.every((p) => place(p)[0] < 0))
  assert.equal(hedges.length, 4)
  for (const r of hedges) assert.ok(r.height <= 1.05 && r.source === 'usgs-lidar-2025', r.id)
  const north = florence.grounds.beds.filter((r) => r.ring.every((p) => place(p)[0] < 0))
  assert.ok(north.length > 0)
  for (const r of north) assert.ok(r.plants === 'low' && r.area < 15, `${r.id}: ${r.area}`)
})

test('the ground round them says where each piece was read', () => {
  const levels = new Set(['measured', 'estimated', 'interpreted'])
  for (const place of [florence, hotel]) {
    const lists = Object.entries(place.grounds) as [string, { id?: string; why?: string; source?: string; date?: string; confidence?: string }[]][]
    for (const [key, rows] of lists) {
      if (key === 'areas') continue
      for (const row of rows) assert.ok(row.source && row.date && levels.has(row.confidence!), `${place.name}, ${key} ${row.id}`)
    }
  }
})

test('the crosswalk before the Palace is a straight ladder, and the crossing of the bicycle lanes at the Palmerin is green', () => {
  type Row = { line: number[][]; width: number; color: string }
  const place = (h: typeof pf, p: number[]) => { const [x, z] = local(p as [number, number]); return h.own(x, z) }
  // Bars from one edge line to the other, on both sides of the median, all of them level with one another.
  const bars = (florence.grounds.paint as Row[]).filter((r) => r.color === 'white' && r.width > 0.6).map((r) => r.line.map((p) => place(pf, p)))
  assert.equal(bars.length, 9)
  for (const [[a, b], [c, d]] of bars) assert.ok(a > 14.2 && c < 18.2 && c - a > 2.9 && Math.abs(d - b) < 0.2, `a bar from ${a.toFixed(1)} to ${c.toFixed(1)}`)
  const green = hotel.grounds.paving.filter((row) => 'over' in row && channels(row.color)[1] > channels(row.color)[0])
  assert.equal(green.length, 37, 'four stretches of lane and thirty-three blocks')
  for (const row of green) for (const p of row.ring) { const [u, v] = place(pm, p); assert.ok(u > 9 && u < 72 && v > -23 && v < -3, `a green piece at ${u.toFixed(1)}, ${v.toFixed(1)}`) }
  for (const row of [...florence.grounds.cleared, ...hotel.grounds.cleared]) assert.ok(row.why.length > 30, row.id)
})
