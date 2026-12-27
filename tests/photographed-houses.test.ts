// Seven houses drawn by hand from the photographs of 2007 to 2011 (src/atlas/street/photographed-houses.ts), against what
// the lidar of 2025 measured of them, what the photographs show, and the ground laid before them.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
// The models come first: they and the houses that call them name each other.
import { drawn } from '../src/atlas/street/models'
import { angledHouse, galleryHouse, ivyHouse, longHouse, models, pinkHouse, towerHouse, whiteHouse } from '../src/atlas/street/photographed-houses'
import place from '../data/scene/places/photographed-houses.json'
import grounds from '../data/scene/grounds-2026.json'
import fences from '../data/scene/barriers-2026.json'
import plants from '../data/scene/trees-2026.json'
import { islandBuildings } from '../src/content/island'
import { local } from '../src/atlas/geo'
import { hands } from '../src/atlas/street/house'
import type { Face, Model } from '../src/atlas/street/parts'
import { dress, island } from '../src/atlas/street/surround'

type XY = [number, number]
/** The corner each house is measured from and the way its front looks, as in its model, the highest return of the lidar on it, and how far over its outline from the City's plans something of the house may reach. */
const houses: Record<string, { at: XY; facing: number; top: number; past: number }> = {
  [whiteHouse]: { at: [-129.35, -1363.4], facing: 92.3, top: 7.4, past: 1.6 },
  [ivyHouse]: { at: [-145.33, -259.44], facing: 277.5, top: 9.24, past: 1.6 },
  // The City's outline lies some meters beside its walls: there the lidar was followed.
  [longHouse]: { at: [104.09, -892.78], facing: 104, top: 7.23, past: 4.5 },
  // Its outline leaves out the gallery, whose roof the lidar has.
  [galleryHouse]: { at: [48.32, -631.92], facing: 289, top: 11.3, past: 2.9 },
  [towerHouse]: { at: [65.55, -1412.59], facing: 49, top: 12.78, past: 1.6 },
  [pinkHouse]: { at: [-93.92, -1195.63], facing: 258.5, top: 7.79, past: 1.6 },
  [angledHouse]: { at: [31.91, -383.23], facing: 154, top: 8.79, past: 1.6 },
}
const lawn = 0.5
const glass = new Set(['#2e3a40', '#3d4d55'])
const area = (f: { at: number[][] }) => {
  let sum = 0
  for (let i = 1; i + 1 < f.at.length; i++) {
    const [u, v] = [f.at[i], f.at[i + 1]].map((p) => p.map((n, k) => n - f.at[0][k]))
    sum += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2
  }
  return sum
}
/** Each house as it is drawn, its corners in its own frame: u to the right as one stands before it, v back from the street, z over the lawn. */
const seen = Object.entries(houses).map(([id, { at: [x, z], facing, ...measured }]) => {
  const b = islandBuildings.find((b) => b.id === id)!
  assert.ok(b, `${id} is not on the map`)
  const { wall, rim, slope, deck } = dress(b)
  const draw = () => {
    const model: Model = []
    models[id](model, 1, { wall, trim: rim, tile: slope, deck }, b)
    return model
  }
  const turn = ((facing - 90) * Math.PI) / 180,
    [e, n] = [Math.sin(turn), Math.cos(turn)]
  const own = (east: number, south: number): XY => [(east - x) * e + (z - south) * n, -(east - x) * n + (z - south) * e]
  const model = draw()
  const faces = model.flatMap((p) => p.faces.map(([color, ...corners]: Face) => ({ part: p.name.split(' • ')[1], color, at: corners.filter((q) => q !== undefined).map(([a, y, c]) => [...own(a, c), y - lawn]) })))
  return { id, b, draw, model, own, faces, wall, slope, ...measured }
})
const by = (id: string) => seen.find((h) => h.id === id)!
type Drawn = (typeof seen)[number]
/** The faces that lie wholly in a box of the house's own frame. */
const inBox = (h: Drawn, [u0, u1]: XY, [v0, v1]: XY, [z0, z1]: XY, color?: (c: string) => boolean) => h.faces.filter((f) => (!color || color(f.color)) && f.at.every(([u, v, z]) => u >= u0 && u <= u1 && v >= v0 && v <= v1 && z >= z0 && z <= z1))
const reach = (faces: Drawn['faces'], i: number): XY => [Math.min(...faces.flatMap((f) => f.at.map((p) => p[i]))), Math.max(...faces.flatMap((f) => f.at.map((p) => p[i])))]
const isGlass = (c: string) => glass.has(c)

test('each house has a model of its own, within its budget, the same on every visit, with no broken corner', () => {
  assert.deepEqual(Object.keys(models).sort(), Object.keys(houses).sort())
  for (const h of seen) {
    assert.equal(drawn[h.id], models[h.id])
    assert.ok(!hands[h.id], `${h.id} is also in the table of the general rules`)
    const triangles = h.faces.reduce((n, f) => n + f.at.length - 2, 0)
    assert.ok(triangles > 3000 && triangles < 25_000, `${h.id}: ${triangles} triangles`)
    assert.ok(h.faces.every((f) => f.at.every((p) => p.every(Number.isFinite))), h.id)
    assert.deepEqual(h.draw(), h.model)
    for (const p of h.model) {
      assert.ok(p.faces.length, `${p.name} is empty`)
      assert.ok(p.from?.source && p.from.date && p.from.basis && ['measured', 'interpreted', 'estimated'].includes(p.from.confidence), `${p.name} does not say where it was read`)
    }
    // No number, no name: nothing on these houses is written.
    assert.equal(h.model.flatMap((p) => p.signs).length, 0)
  }
})

test('they are drawn today and near to only, and no earlier year has them', () => {
  for (const h of seen) {
    const shown = (year: number, far: boolean) => island([], [h.b], year, far, true).map((a) => a.massing)
    assert.ok(shown(2026, false).includes('by hand'), h.id)
    assert.ok(!shown(2026, true).includes('by hand'), h.id)
    assert.ok(!shown(1952, false).includes('by hand'), h.id)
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
          [du, dv] = [c[0] - a[0], c[1] - a[1]],
          k = Math.min(1, Math.max(0, ((p[0] - a[0]) * du + (p[1] - a[1]) * dv) / (du * du + dv * dv || 1)))
        least = Math.min(least, Math.hypot(p[0] - a[0] - du * k, p[1] - a[1] - dv * k))
        if (a[1] > p[1] !== c[1] > p[1] && p[0] < (du * (p[1] - a[1])) / dv + a[0]) hit = !hit
      })
      return hit ? 0 : least
    }
    const walls = h.faces.filter((f) => !/fence|garden wall|walk|fountain|terrace$|canopy/.test(f.part))
    const corners = walls.flatMap((f) => f.at)
    const far = corners.filter((p) => away(p) > h.past)
    assert.ok(far.length < corners.length * 0.06, `${h.id}: ${((far.length / corners.length) * 100).toFixed(0)} in a hundred corners lie outside the outline`)
    const top = reach(walls, 2)[1]
    assert.ok(Math.abs(top - h.top) < 0.2, `${h.id}: drawn ${top.toFixed(2)} m high, measured ${h.top}`)
    assert.ok(reach(h.faces, 2)[0] > -0.6, `${h.id} hangs under the ground`)
  }
})

test('no two faces of different tones lie in one plane over each other', () => {
  // Such faces flicker as the map turns. A face is looked at in its middle and near each of its corners.
  type Flat = { part: string; color: string; at: number[][]; n: number[]; size: number }
  const minus = (a: number[], b: number[]) => a.map((n, i) => n - b[i])
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const flat = ({ part, color, at }: Drawn['faces'][number]): Flat => {
    const sum = [0, 0, 0]
    for (let i = 1; i + 1 < at.length; i++) {
      const [u, v] = [minus(at[i], at[0]), minus(at[i + 1], at[0])]
      ;[u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].forEach((n, k) => (sum[k] += n))
    }
    const size = Math.hypot(...sum)
    return { part, color, at, n: sum.map((n) => n / (size || 1)), size: size / 2 }
  }
  for (const h of seen) {
    const alike = new Map<string, Flat[]>()
    for (const f of h.faces.map(flat).filter((f) => f.size > 0.02)) {
      const key = f.n.map((n) => Math.round(n * 20)).join()
      alike.set(key, [...(alike.get(key) ?? []), f])
    }
    for (const faces of alike.values())
      for (const f of faces) {
        const middle = [0, 1, 2].map((i) => f.at.reduce((n, p) => n + p[i], 0) / f.at.length),
          [i, j] = [0, 1, 2].sort((a, b) => Math.abs(f.n[b]) - Math.abs(f.n[a])).slice(1),
          points = [middle, ...f.at.map((p) => p.map((n, k) => n * 0.8 + middle[k] * 0.2))]
        const on = faces.find((g) => {
          if (g === f || g.color === f.color || dot(g.n, f.n) < 0.999 || Math.abs(dot(f.n, minus(g.at[0], middle))) > 0.004) return false
          return points.some((p) => g.at.reduce((odd, a, k) => {
            const c = g.at[(k + 1) % g.at.length]
            return a[j] > p[j] !== c[j] > p[j] && p[i] < ((c[i] - a[i]) * (p[j] - a[j])) / (c[j] - a[j]) + a[i] ? !odd : odd
          }, false))
        })
        assert.ok(!on, `${h.id}, ${f.part}: ${f.color} and ${on?.color} at ${middle.map((n) => n.toFixed(2))}`)
      }
  }
})

test('city-772073: the panel, the stepped door and the steps before it, the pierced square, and level eaves', () => {
  const h = by(whiteHouse)
  // The white panel is about as wide as three doors and stands before the wall; its finials rise over the cornice.
  const panel = inBox(h, [10, 14.4], [-0.45, -0.2], [2.1, 4.85])
  const [l, r] = reach(panel, 0)
  assert.ok(r - l > 3.6 && r - l < 4.3, `the panel is ${(r - l).toFixed(2)} m wide`)
  assert.ok(reach(inBox(h, [10, 14.4], [-0.4, 0.4], [4.7, 6]), 2)[1] > 5.4, 'no finial')
  // Slats below dark glass, both behind the face of the wall.
  assert.ok(inBox(h, [11.5, 12.8], [0.1, 0.4], [0.6, 1.4]).length >= 9 && inBox(h, [11.5, 12.8], [0.1, 0.4], [1.4, 2.7], isGlass).length, 'no screen door')
  // Three steps, one behind the other.
  assert.equal(new Set(inBox(h, [10, 14.2], [-1.5, 0.35], [0.1, 0.45]).filter((f) => reach([f], 2)[1] - reach([f], 2)[0] < 0.01 && area(f) > 0.8).map((f) => f.at[0][2].toFixed(2))).size, 3)
  // The square of round holes at the height of a chest.
  const pierced = inBox(h, [14.8, 16.4], [-0.13, -0.09], [1.3, 2.8], (c) => c === '#3a4043')
  const [a, c] = [reach(pierced, 0), reach(pierced, 2)]
  assert.ok(a[1] - a[0] > 0.9 && a[1] - a[0] < 1.3 && c[1] - c[0] > 0.9 && c[1] - c[0] < 1.3, 'the pierced square')
  // One window and no other to the left of the door as far as the jog; the three-light one is two meters wide.
  assert.ok(inBox(h, [9.3, 10.2], [0, 0.4], [1.5, 3], isGlass).length, 'no deep window')
  const three = inBox(h, [3.5, 6], [0.4, 0.8], [1.2, 2.9], isGlass)
  assert.ok(reach(three, 0)[1] - reach(three, 0)[0] > 1.7)
  // The upper floor looks over the tiles all along its front, also in the part built out since the photograph.
  const over = inBox(h, [5.8, 17.2], [4.9, 5.2], [5, 6.6], isGlass).map((f) => reach([f], 0)[0])
  assert.ok(Math.min(...over) < 8 && Math.max(...over) > 15 && over.some((u) => u > 11 && u < 15), 'a blank wall on the upper floor')
  // The upper flat roofs have level edges, whole from corner to corner.
  for (const z of [7.18, 6.5]) assert.ok(h.faces.filter((f) => f.at.every((p) => Math.abs(p[2] - z) < 1e-6)).reduce((n, f) => n + area(f), 0) > 6, `no coping at ${z} m`)
})

test('city-742454: the porch wing keeps clear of the windows over it, and the walk of red and white tiles leads to its door', () => {
  const h = by(ivyHouse)
  // Every window that looks over the porch stands above the tiles that lean on its wall, and is whole under the eave.
  for (const [u, v] of [[[21.2, 21.6], [2, 9]], [[21.5, 32.5], [8.7, 9.2]]] as [XY, XY][]) {
    const lights = inBox(h, u, v, [3.4, 6.2], isGlass)
    assert.ok(lights.length >= 4)
    for (const f of lights) assert.ok(reach([f], 2)[0] > (v[0] > 8 ? 4.4 : 4), 'a window cut by the roof of the porch')
  }
  // The front of the wing is a step behind the long front, with glass in both leaves of its door.
  assert.ok(inBox(h, [23, 25.2], [2.9, 3.2], [1.1, 2.4], isGlass).length === 2)
  // The lower eave of the middle ends in the inside corners: before the end thirds there is no tile under their own eave.
  for (const u of [[-1, 5.3], [16.5, 21.3]] as XY[]) assert.equal(inBox(h, u, [-0.6, 1.8], [4.9, 5.85]).filter((f) => reach([f], 0)[1] - reach([f], 0)[0] > 1.5).length, 0, 'a second eave across the windows of an end')
  assert.ok(inBox(h, [5.5, 16.3], [-0.6, 1.3], [4.9, 6]).length > 40, 'no eave over the middle')
  const red = h.faces.filter((f) => f.part === 'walk' && f.color === '#bd8f7e')
  assert.ok(red.length > 80 && red.length < 220, `${red.length} red tiles`)
  // Ivy over the middle of the long front.
  assert.ok(inBox(h, [5.6, 16.3], [2, 2.3], [0, 5], (c) => /^#[3-6][0-9a-f][5-8]/.test(c) && !isGlass(c)).length > 200, 'no ivy')
})

test('city-232470: the tower over its arched door, the skirt of tiles, and three turrets on the roof', () => {
  const h = by(longHouse)
  const door = inBox(h, [1, 2.6], [-0.4, -0.2], [0.5, 2.9], isGlass)
  assert.ok(door.length && reach(door, 2)[1] > 2.3, 'no glass in the door')
  // The stone round the door comes to a point: its two sides meet at more than a corner, well over the round head.
  const stone = inBox(h, [0.6, 2.8], [-0.66, -0.64], [2.2, 3.6]).flatMap((f) => f.at)
  const peak = Math.max(...stone.map((p) => p[2]))
  const by20 = Math.max(...stone.filter((p) => Math.abs(p[0] - 1.79) > 0.2).map((p) => p[2]))
  assert.ok(peak > 3.45 && peak - by20 > 0.08, `the stone is ${peak.toFixed(2)} m high and ${(peak - by20).toFixed(2)} lower beside its point`)
  // The head of the tower is set in from its foot, and stands clear over the skirt between them.
  assert.ok(inBox(h, [0.2, 3.4], [0.15, 0.25], [4.3, 5.3]).length > 0 && inBox(h, [-0.1, 3.7], [-0.8, 0.3], [4.1, 4.5]).length > 20)
  // Each turret is open at its head on all four sides, over the ridge it stands on.
  for (const [u, v] of [[-2.64, 5.72], [-13.27, 4.93], [-2.25, 12.83]]) {
    const dark = inBox(h, [u - 0.6, u + 0.6], [v - 0.7, v + 0.7], [6, 6.6], (c) => c === '#3f3633')
    const sides = new Set(dark.map((f) => { const m = [0, 1].map((i) => f.at.reduce((n, p) => n + p[i], 0) / f.at.length - [u, v][i]); return Math.abs(m[0]) * 1.2 > Math.abs(m[1]) ? Math.sign(m[0]) * 2 : Math.sign(m[1]) }))
    assert.equal(sides.size, 4, `the turret at ${u}, ${v}`)
  }
  // The gable has its pattern of clay.
  assert.ok(inBox(h, [-13, -8.8], [0.9, 1.05], [3.8, 4.3], (c) => c === '#5b3a31').length > 20)
})

test('city-772038: an open gallery on twisted columns, a wooden balcony, an iron balconet and the fence on its piers', () => {
  const h = by(galleryHouse)
  // Six columns, each of many short twisted pieces, stand clear before the red-brown wall behind them.
  for (let k = 0; k < 6; k++) assert.ok(inBox(h, [6 + k * 2.5, 6.6 + k * 2.5], [-5.3, -4.7], [0.2, 2.6]).length > 60, `column ${k + 1}`)
  assert.ok(h.faces.some((f) => f.color === '#8c5f4e'))
  assert.equal(inBox(h, [6.7, 18.4], [-5.3, -3.5], [0.4, 2.4]).filter((f) => { const u = f.at.map((p) => p[0]); return Math.max(...u) - Math.min(...u) > 1 }).length, 0, 'something closes the gallery')
  // The wooden balcony hangs before the north end, the iron one before the block beside it.
  assert.ok(inBox(h, [-0.8, 2.3], [-2.5, -1], [3.1, 5.4]).length > 100)
  assert.ok(inBox(h, [2.9, 5], [-3.95, -3.4], [3, 4.2], (c) => c === '#2f3331').length > 40)
  assert.ok(h.faces.filter((f) => f.part === 'fence' && f.color === '#2f3331').length > 1000)
  // The red-brown wall ends where the roof before it ends: none of it stands out in the open.
  const shade = h.faces.filter((f) => f.color === '#8c5f4e')
  const tiles = inBox(h, [5, 20], [-6.2, -1.7], [2.4, 4.2]).filter((f) => reach([f], 1)[1] - reach([f], 1)[0] > 2)
  const [left, right] = [reach(tiles, 0), reach(shade, 0)]
  assert.ok(left[0] <= right[0] + 0.02 && left[1] >= right[1] - 0.5, `the wall runs from ${right.map((n) => n.toFixed(2))}, the roof from ${left.map((n) => n.toFixed(2))}`)
  // The piers stand where the lidar of 2025 has them, and those along the sidewalk in one straight line.
  const caps = [[44.95, -633.75], [38.6, -632.3], [36.9, -628.25], [36.4, -623.8], [35.75, -621.7], [32.67, -618.2], [31.05, -614.35], [29.39, -610.4], [27.75, -606.5]].map(([x, z]) => h.own(x, z))
  const fence = h.faces.filter((f) => f.part === 'fence')
  for (const [u, v] of caps) assert.ok(fence.some((f) => f.color !== '#2f3331' && f.at.every((p) => Math.hypot(p[0] - u, p[1] - v) < 0.6 && p[2] > 1.7)), `no pier at ${u.toFixed(1)}, ${v.toFixed(1)}`)
  const line = [1, 2, 5, 6, 7, 8].map((i) => caps[i])
  const [a, b] = [line[0], line[line.length - 1]]
  for (const [u, v] of line) assert.ok(Math.abs((u - a[0]) * (b[1] - a[1]) - (v - a[1]) * (b[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.15, 'the fence turns')
  // The hedge behind it is open at the gate of the front walk.
  const gate = [(caps[3][0] + caps[4][0]) / 2, (caps[3][1] + caps[4][1]) / 2]
  for (const row of place.grounds.barriers) {
    const pts = row.line.map((p) => h.own(...(local(p as XY) as XY)))
    for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k <= 1; k += 0.1) assert.ok(Math.hypot(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k - gate[0], pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k - gate[1]) > 1.1, `${row.id} closes the gate`)
  }
})

test('city-410653: one can look through the head of the tower, and the lancets of its bay are not walled up', () => {
  const h = by(towerHouse)
  const lookout = h.faces.filter((f) => f.part === 'lookout')
  // Between the ledge and the springing of the arches there is nothing but columns: from any side the middle of each arch is free.
  for (const m of [-1.18, 0, 1.18]) {
    const u = 10.31 + m
    assert.equal(lookout.filter((f) => reach([f], 0)[0] < u && reach([f], 0)[1] > u && reach([f], 2)[0] < 9.4 && reach([f], 2)[1] > 9 && reach([f], 2)[1] - reach([f], 2)[0] > 0.3).length, 0)
  }
  assert.ok(!lookout.some((f) => isGlass(f.color)))
  // The glass of the shallow bay lies before the wall of the tower behind it (12.6 m along the front).
  const lancets = inBox(h, [12.6, 12.85], [0, 3], [1.7, 4], (c) => c === '#dcd9cf')
  assert.equal(lancets.length, 2)
  for (const f of lancets) assert.ok(reach([f], 0)[0] > 12.62)
  // The great arch on the street side of the tower: 2.7 m wide at its feet, 2.3 m high, narrow over its middle, and with a point.
  const band = inBox(h, [8.02, 12.6], [-1.62, -1.55], [3.5, 6]).filter((f) => f.part === 'tower').flatMap((f) => f.at)
  const wide = (lo: number, hi: number) => { const u = band.filter((p) => p[2] >= lo && p[2] <= hi).map((p) => p[0]); return Math.max(...u) - Math.min(...u) }
  const top = Math.max(...band.map((p) => p[2]))
  assert.ok(Math.abs(top - 5.88) < 0.08, `the point of the arch is at ${top.toFixed(2)} m`)
  assert.ok(wide(3.5, 4.1) > 2.5 && wide(3.5, 4.1) < 2.95 && wide(4.8, 5.05) < 2.1 && wide(5.6, 6) < 0.9, [wide(3.5, 4.1), wide(4.8, 5.05), wide(5.6, 6)].map((n) => n.toFixed(2)).join(' '))
  // Over each of its three lights a pointed head of dark glass, with a round light in a white ring.
  const round = inBox(h, [8.02, 12.6], [-1.45, -1.2], [3.4, 3.9], (c) => c === '#232c31'),
    pointed = inBox(h, [8.02, 12.6], [-1.45, -1.2], [3.4, 4.2], (c) => c === '#38434a')
  for (const m of [-0.8, 0, 0.8]) {
    const near = (f: Drawn['faces'][number]) => f.at.every((p) => Math.abs(p[0] - 10.31 - m) < 0.3)
    assert.ok(round.some(near) && reach(pointed.filter(near), 2)[1] > 4, `the head of the light at ${m}`)
  }
  // The wall along the side street, higher than a person.
  assert.ok(reach(h.faces.filter((f) => f.part === 'garden wall' && f.color === h.wall), 2)[1] > 2)
})

test('city-152313: the front is one closed wall that steps down from the gable, with its balcony and three awnings', () => {
  const h = by(pinkHouse)
  // The height of the wall along the front: the gable, the first shoulder, the second, and the flat end.
  const pink = h.faces.filter((f) => f.part === 'street front' && f.at.every(([, v]) => Math.abs(v - 0.12) < 0.002))
  const crest = (u: number) => reach(pink.filter((f) => reach([f], 0)[0] <= u && reach([f], 0)[1] >= u), 2)[1]
  assert.ok(crest(2.68) > 7.5 && crest(4.8) < 6.4 && crest(4.8) > 6 && crest(9) < 4.7 && crest(9) > 4.5, [2.68, 4.8, 9].map(crest).join(' '))
  for (let u = 0.6; u < 10; u += 0.4) assert.ok(crest(u) > 4.5, `a hole in the front at ${u}`)
  // Slats of the balcony and stripes of the awnings.
  assert.ok(inBox(h, [1.2, 3.3], [-0.75, 0.1], [3.9, 4.9]).length > 30)
  for (const [l, r] of [[1.2, 3.2], [3.85, 6.4], [7.3, 9.85]] as XY[]) assert.ok(new Set(inBox(h, [l, r], [-0.95, 0.12], [2.3, 3.6], (c) => /^#(f|4f)/.test(c)).map((f) => f.color)).size >= 2, `no awning at ${l}`)
})

test('city-378187: a balcony on iron posts under the roof carried over it, and a rail round the terrace', () => {
  const h = by(angledHouse)
  const at = (u: XY, z: XY) => inBox(h, u, [-1.8, 0], z, (c) => c === '#2f3331')
  // The posts stand from the slab to the roof at both ends.
  for (const u of [[9, 9.6], [12.2, 12.7]] as XY[]) {
    const [low, high] = reach(at(u, [3, 6]), 2)
    assert.ok(low < 3.4 && high > 5.7, `the post at ${u[0]}: ${low} to ${high}`)
  }
  // The eave over it lies farther out than beside it.
  const eave = (u0: number, u1: number) => reach(h.faces.filter((f) => f.at.every(([u, , z]) => u > u0 && u < u1 && z > 5.6 && z < 6.6)), 1)[0]
  assert.ok(eave(9.5, 12) < eave(13.4, 15.2) - 0.5, `${eave(9.5, 12)} beside ${eave(13.4, 15.2)}`)
  // The rail closes the terrace along the street, the side and the back.
  const rail = inBox(h, [14.9, 18], [-0.6, 6.7], [3.4, 4.4], (c) => c === '#2f3331')
  for (const [side, on] of [['street', (p: number[]) => p[1] < -0.3], ['side', (p: number[]) => p[0] > 17.6], ['back', (p: number[]) => p[1] > 6.4]] as [string, (p: number[]) => boolean][]) assert.ok(rail.filter((f) => f.at.every(on)).length > 20, `no rail on the ${side}`)
  // A white board closes both slopes of the gable, and the ends of three timbers stand out under it, joined to it.
  const [px, py] = [5.27, 2.8]
  const own = (p: number[]): XY => [-(p[0] - px) * 0.478 - (p[1] - py) * 0.878, (p[0] - px) * 0.878 - (p[1] - py) * 0.478]
  const board = h.faces.filter((f) => f.part === 'house' && f.at.every((p) => own(p)[0] > 5.45 && own(p)[0] < 5.56 && p[2] > 4))
  const across = board.flatMap((f) => f.at.map((p) => own(p)[1]))
  assert.ok(Math.max(...across) > 3.2 && Math.min(...across) < -3.2, 'no board along the gable')
  assert.ok(board.some((f) => reach([f], 2)[1] - reach([f], 2)[0] > 1.5), 'the board does not follow the slope')
  const ends = h.faces.filter((f) => f.part === 'house' && f.at.every((p) => own(p)[0] > 5.58 && own(p)[0] < 5.68)).map((f) => own(f.at[0])[1])
  assert.equal(new Set(ends.map((r) => Math.round(r / 2.7))).size, 3, 'the ends of three timbers')
  // Each end hangs from the board: it begins where the board begins and goes down past its lower edge.
  const cut = h.faces.filter((f) => f.part === 'house' && f.at.every((p) => own(p)[0] > 5.63 && own(p)[0] < 5.68))
  assert.ok(cut.length >= 3 && cut.every((f) => { const [low, high] = reach([f], 2); return high - low > 0.5 }), 'the ends of the timbers float under the board')
  // The dark red door stands deep in white stone.
  assert.ok(h.faces.some((f) => f.color === '#6e2427'))
})

test('their tile is clay, as the aerial of 2022/23 has it, and the new roof of city-378187 is lighter than the old one of its garage house', () => {
  const tone = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255),
      top = Math.max(r, g, b)
    return { hue: (60 * (g - b)) / (top - Math.min(r, g, b)), rich: 1 - Math.min(r, g, b) / top, light: top }
  }
  for (const id of [whiteHouse, longHouse, towerHouse, angledHouse]) {
    const { hue, rich, light } = tone(by(id).slope!)
    assert.ok(hue > 8 && hue < 34 && rich > 0.27 && rich < 0.45, `${id}: ${by(id).slope}`)
    const roof = JSON.parse(readFileSync('data/scene/looks-by-hand-2026.json', 'utf8')).buildings[id].roof
    assert.deepEqual([roof.source, roof.confidence], ['county-aerial-2023', 'measured'], `${id}: the aerial of 2022/23 is newer than the photograph of 2007`)
  }
  const garage = dress(islandBuildings.find((b) => b.id === 'city-112035')!)
  assert.ok(tone(garage.slope!).hue < tone(by(angledHouse).slope!).hue && tone(garage.slope!).light < tone(by(angledHouse).slope!).light + 0.02)
})

test('the ground before them says where it was read, and what it leaves out was there', () => {
  const g = place.grounds
  const known = new Set(Object.keys(place.sources))
  const rows = [...g.misread, ...g.sidewalks, ...g.pools, ...g.paving, ...g.beds, ...g.barriers, ...g.pillars, ...g.plants, ...g.grown]
  for (const row of rows) assert.ok(known.has(row.source) && row.date && ['measured', 'estimated', 'interpreted'].includes(row.confidence), row.id)
  const read = new Set([...grounds.paving, ...grounds.pools, ...fences.barriers, ...plants.trees].map((r) => r.id))
  // The trees were read a second time, by which some of what was wrong in the first reading was gone.
  for (const row of g.misread) assert.ok((read.has(row.id) || row.id.startsWith('tre-')) && row.why, `${row.id} is not a row of the script`)
  for (const row of g.plants) assert.ok(read.has(row.id) && row.why, `${row.id} is not a tree of the lidar`)
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length)
  // No crown is drawn lower than the lidar has leaves: under these trees one sees the houses.
  for (const [id, foot] of [['tre--1272--13658', 3], ['tre--1158--13694', 3], ['tre--1013--11835', 3.5], ['tre-1105--8730', 2.9], ['tre-1093--8642', 2.9], ['tre-414--6343', 3.5]] as [string, number][]) assert.ok(g.grown.find((t) => t.id === id)!.base >= foot, id)
  // The palms at the corner of city-378187 keep their heads over the arch of the end room.
  const palms = g.grown.filter((t) => t.why.includes('slender feather palms'))
  assert.ok(palms.length === 4 && palms.every((t) => t.kind === 'queen' && t.base > 3.5 && t.height < 7.1))
  // Nothing grows and no hedge stands in the way to the door of city-772073.
  const h = by(whiteHouse)
  const own = (p: number[]) => h.own(...(local(p as XY) as XY))
  for (const row of g.barriers) for (const p of row.line.map(own)) assert.ok(!(p[0] > 11 && p[0] < 13 && p[1] > -6 && p[1] < 0), row.id)
  for (const row of g.beds) for (const p of row.ring.map(own)) assert.ok(!(p[0] > 11.6 && p[0] < 12.7 && p[1] > -6 && p[1] < 0), row.id)
})

test('the roofs round them have straight edges and stand on walls', () => {
  const rows = place.roofs.buildings
  assert.deepEqual(Object.keys(rows).sort(), ['city-178332', 'city-332371', 'city-772036', 'city-772072'])
  for (const [id, row] of Object.entries(rows)) {
    assert.ok(row.source.every((name) => name in place.sources) && row.why && row.instead.length, id)
    for (const f of row.faces) {
      assert.ok(f.ring.length > 2 && f.ring.length === f.h.length, id)
      // No spike: the outline turns nowhere back on itself.
      const at = f.ring.map((p) => local(p as XY))
      for (let i = 0; i < at.length; i++) {
        const [a, b, c] = [at.at(i - 1)!, at[i], at[(i + 1) % at.length]]
        const [p, q] = [[a[0] - b[0], a[1] - b[1]], [c[0] - b[0], c[1] - b[1]]]
        assert.ok((p[0] * q[0] + p[1] * q[1]) / (Math.hypot(...p) * Math.hypot(...q)) < 0.75, `${id}: a spike at corner ${i}`)
      }
    }
  }
})
