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
