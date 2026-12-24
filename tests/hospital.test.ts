// Tampa General Hospital and its campus drawn by hand (src/atlas/street/hospital.ts, data/scene/places/tampa-general.json)
// against what the lidar measured of them and what the photographs of 2009 and 2023 and the aerial show.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import here from '../data/scene/places/tampa-general.json'
import looks from '../data/scene/looks-by-hand-2026.json'
import { islandBuildings } from '../src/content/island'
import { present } from '../src/content/village'
import { local } from '../src/atlas/geo'
// The table of models comes first: hospital.ts takes helpers from files that read the table.
import { drawn } from '../src/atlas/street/models'
import { models, paint, tanejaTop } from '../src/atlas/street/hospital'
import { dress, helipads, island } from '../src/atlas/street/surround'
import { finishOf, type Face, type Model } from '../src/atlas/street/parts'

type XY = [number, number]
/** The most triangles the main complex may have, and any other building of the campus. */
const [large, small] = [70_000, 40_000]
/** The ground beside the buildings, in the scene. */
const lawn = 0.5
const complex = 'city-392785'

const find = (id: string) => islandBuildings.find((b) => b.id === id)!
const draw = (id: string) => {
  const b = find(id)
  const tones = dress(b)
  const model: Model = []
  drawn[id](model, 1, { wall: tones.wall, trim: tones.rim, tile: tones.slope, deck: tones.deck }, b)
  return model
}
const campus = Object.fromEntries(Object.keys(models).map((id) => [id, draw(id)]))
const corners = ([, ...at]: Face) => at.filter((p) => p !== undefined) as number[][]
const faces = (id: string) => campus[id].flatMap((p) => p.faces)
const part = (name: string) => {
  const own = campus[complex].filter((p) => p.name.startsWith(name))
  assert.equal(own.length, 1, `no part called ${name}`)
  return own[0]
}
const every = Object.keys(campus).flatMap(faces)
const top = (list: Face[]) => list.reduce((h, f) => corners(f).reduce((n, p) => Math.max(n, p[1]), h), -Infinity) - lawn
/** The highest thing over a place, in metres over the ground. */
const over = (list: Face[], x: number, z: number) => {
  let high = -Infinity
  for (const f of list) {
    const c = corners(f)
    for (let i = 1; i + 1 < c.length; i++) {
      const [a, b, d] = [c[0], c[i], c[i + 1]]
      const n = (b[2] - d[2]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[2] - d[2])
      if (Math.abs(n) < 1e-6) continue
      const u = ((b[2] - d[2]) * (x - d[0]) + (d[0] - b[0]) * (z - d[2])) / n
      const v = ((d[2] - a[2]) * (x - d[0]) + (a[0] - d[0]) * (z - d[2])) / n
      if (u >= 0 && v >= 0 && u + v <= 1) high = Math.max(high, u * a[1] + v * b[1] + (1 - u - v) * d[1])
    }
  }
  return high - lawn
}
const inside = ([x, y]: XY, ring: XY[]) => ring.reduce((odd, [ax, ay], i) => {
  const [bx, by] = ring[(i + 1) % ring.length]
  return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd
}, false)
const away = ([x, y]: XY, [ax, ay]: XY, [bx, by]: XY) => {
  const [dx, dy] = [bx - ax, by - ay]
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - ax - dx * t, y - ay - dy * t)
}
const off = (at: XY, ring: XY[]) => (inside(at, ring) ? 0 : Math.min(...ring.map((a, i) => away(at, a, ring[(i + 1) % ring.length]))))

test('the campus is drawn within its budget, the same on every visit, with no broken corner', () => {
  for (const id of Object.keys(campus)) {
    const triangles = faces(id).reduce((n, f) => n + corners(f).length - 2, 0)
    assert.ok(triangles <= (id === complex ? large : small), `${id}: ${triangles} triangles`)
    assert.ok(faces(id).every((f) => /^#[0-9a-f]{6}$/.test(f[0]) && corners(f).every((p) => p.length === 3 && p.every(Number.isFinite))), id)
  }
  assert.ok(faces(complex).length > 20_000)
  assert.deepEqual(draw('city-322748'), campus['city-322748'])
  assert.deepEqual(draw(complex).map((p) => p.faces.length), campus[complex].map((p) => p.faces.length))
})

test('each roof stands where the lidar has it', () => {
  // Medians of the returns of January 2025 in a square of 2.4 m, over the ground of the campus.
  const measured: [string, number, number, number][] = [
    ['the deck of the pavilion', -215, -1812, 28.53], ['the low block behind it', -165, -1757, 16.77],
    ['the center block', -172, -1801, 36], ['its crown', -140, -1800, 42.32], ['the south wing', -118, -1722, 36],
    ['the block over the docks', -150, -1857, 17.2], ['the brick block beside it', -100, -1838, 17.11],
    ['the hospital of 1927, west', -85, -1790, 25.68], ['the hospital of 1927, middle', -45, -1785, 29.87],
    ['the south wings, stem', -46, -1770, 20.42], ['the south wings, west', -70, -1739, 16.36], ['the south wings, east', -32, -1735, 16.37],
    ['the north part of the plant', -15, -1852, 32.04], ['the low building by the street', -65, -1712, 8.15], ['the hall of the entrance', -9, -1731, 11.09],
    ['the aisle of the garage by the street', -60, -1622, 18.69], ['the deck by the shore', 80, -1655, 20.31], ['the south garage', -20, -1575, 20.19],
  ]
  for (const [name, x, z, high] of measured) {
    const at = over(every, x, z)
    assert.ok(Math.abs(at - high) < 0.75, `${name} stands ${at.toFixed(2)} m high, measured ${high}`)
  }
})

test('nothing but masts, rails and lamps rises over the highest that was measured', () => {
  // The highest returns of the wings: roofs, plant and the heads of the lifts, in metres over the ground.
  for (const [name, high] of [['West pavilion', 29.2], ['North wings', 25.2], ['Y wing', 47.2], ['Hospital of 1927', 42], ['South wings', 22.4], ['East block', 36.8]] as const) {
    const at = top(part(name).faces)
    assert.ok(at <= high && at > high - 1.2, `${name}: ${at.toFixed(2)} m`)
  }
  assert.ok(top(faces('city-322748')) < 38.6 && top(faces('city-224428')) < 37.8)
  // The mast on the center block is the highest thing of all: its last returns are 75 m up, six floors over the brick.
  assert.ok(Math.abs(top(faces(complex)) - 75) < 0.5)
  // Only the float at the seawall goes lower than the ground, and it lies in the water, off the shore.
  const low = every.filter((f) => corners(f).some((p) => p[1] < lawn - 0.01))
  assert.ok(low.length > 20 && low.every((f) => corners(f).every(([x, , z]) => x > 74 && x < 92 && z > -1735 && z < -1710)), 'something hangs under the ground')
})

test('the walls stand on the outlines of the City, or on those of their neighbors', () => {
  // The City drew these from the air, up to a few metres off the walls the lidar has, and left out the docks, the canopies
  // and the east end of the building of 1927.
  const rings = Object.keys(models).filter((id) => id !== 'city-411945').map((id) => find(id).ring.map((p) => local(p as XY) as XY))
  const places = Object.keys(campus).filter((id) => id !== 'city-411945' && !id.startsWith('out--')).flatMap((id) => faces(id).flatMap((f) => corners(f)))
  const far = places.map(([x, , z]) => Math.min(...rings.map((ring) => off([x, z], ring))))
  const out = far.filter((d) => d > 3).length
  assert.ok(out < places.length * 0.09, `${out} of ${places.length} corners stand off every outline`)
  assert.ok(far.every((d) => d < 25))
  assert.ok(places.length > 80_000)
})

test('the helicopters land on the two pads, at the height of their deck and with nothing over them', () => {
  const pads = helipads(islandBuildings)
  assert.equal(pads.length, 2)
  const deck = part('Helipads')
  assert.match(deck.from!.basis!, /markings are illustrative/)
  assert.ok(top(deck.faces) + lawn < pads[0][1] + 0.2, 'the pads have something standing on them')
  for (const [x, y, z] of pads) {
    for (const [dx, dz] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [4.5, 4.5], [-4.5, -4.5]]) {
      const at = over(faces(complex), x + dx, z + dz) + lawn
      assert.ok(Math.abs(at - y) < 0.15, `the pad at ${x.toFixed(0)}, ${z.toFixed(0)} lies at ${at.toFixed(2)}, and they land at ${y.toFixed(2)}`)
    }
  }
})

test('the fronts have the colors and the glass of the photographs', () => {
  const colors = (list: Face[]) => new Set(list.map(([c]) => c))
  // Yellow over gray-brown on the bay, with a rose panel; brick on the older wings; a white shaft on the Y wing.
  for (const c of [paint.gold, paint.dun, paint.rose]) assert.ok(colors(part('West pavilion').faces).has(c), c)
  assert.ok(colors(part('Hospital of 1927').faces).has(paint.old))
  assert.ok(colors(part('Y wing').faces).has(paint.white))
  assert.ok(colors(part('East block').faces).has(paint.red) && colors(part('East block').faces).has(paint.mansard))
  assert.ok(colors(faces('city-224428')).has(paint.plant) && colors(faces('city-224428')).has(paint.wine))
  const glass = (list: Model) => list.flatMap((p) => p.faces.filter(([c]) => finishOf(p, c) === 'glass')).length
  for (const [name, least] of [['West pavilion', 600], ['Center block', 1000], ['Hospital of 1927', 300], ['Y wing', 150], ['South wings', 200], ['East block', 400]] as const) assert.ok(glass([part(name)]) > least, `${name}: ${glass([part(name)])} panes`)
  assert.ok(glass(campus['city-322748']) > 300)
  // No side of the pavilion or of the south tower is a blank wall any more: its south face, and both ends of the tower.
  const near = (id: string, [x0, x1]: XY, [z0, z1]: XY) => campus[id].flatMap((p) => p.faces.filter((f) => finishOf(p, f[0]) === 'glass' && corners(f).every(([x, , z]) => x > x0 && x < x1 && z > z0 && z < z1))).length
  assert.ok(near(complex, [-222, -190], [-1738, -1715]) > 40, 'the glass bay of the pavilion')
  for (const [name, x] of [['west', [-147, -143]], ['east', [-69, -64]]] as [string, XY][]) assert.ok(near('city-322748', x, [-1800, -1600]) >= 12, `the ${name} end of the south tower`)
  // A garage has open floors and no windows but those of its stairs.
  for (const id of ['city-352625', 'city-778346', 'city-44302']) assert.ok(glass(campus[id]) < 80, id)
})

test('the letters are on the two walls the photographs show them on, and nowhere else', () => {
  // Signs are not drawn on the buildings of the island, so the letters are cut out as shapes.
  assert.ok(Object.values(campus).every((model) => model.every((p) => p.signs.length === 0)))
  const count = (list: Face[], [x0, x1]: XY, [y0, y1]: XY, [z0, z1]: XY, colors: RegExp) => list.filter((f) => colors.test(f[0]) && corners(f).every(([x, y, z]) => x >= x0 && x <= x1 && y - lawn >= y0 && y - lawn <= y1 && z >= z0 && z <= z1)).length
  // The name across the rose panel toward the bridge, about 15 m up.
  assert.ok(count(part('West pavilion').faces, [-262, -200], [11, 21], [-1770, -1715], /^#[ef]/) > 60)
  // They stand on the blank band of the panel: no pane of glass is behind them.
  const panel = part('West pavilion')
  const letters = panel.faces.filter((f) => /^#[ef]/.test(f[0]) && corners(f).every(([x, y, z]) => x > -262 && x < -200 && z > -1770 && z < -1715 && y - lawn > 15.4 && y - lawn < 16.9))
  const [west, east, north, south] = [0, 2].flatMap((k) => [Math.min(...letters.flatMap((f) => corners(f).map((p) => p[k]))), Math.max(...letters.flatMap((f) => corners(f).map((p) => p[k])))])
  assert.ok(letters.length > 60)
  assert.equal(panel.faces.filter((f) => finishOf(panel, f[0]) === 'glass' && corners(f).every(([x, , z]) => x > west - 0.5 && x < east + 0.5 && z > north - 0.5 && z < south + 0.5) && corners(f).some((p) => p[1] - lawn > 15.45) && corners(f).some((p) => p[1] - lawn < 16.8)).length, 0, 'a window stands behind the letters')
  // The three letters in blue on the white shaft that looks east.
  assert.ok(count(part('Y wing').faces, [-60, -20], [34, 47], [-1815, -1785], /^#(2|3|1|4)[0-9a-f][4-7]/) > 0)
})

test('no lower roof cuts through a window', () => {
  // Each pane that stands upright, looked at from half a metre in front: a flat roof there may lie under its sill or over its
  // head, never between the two.
  const flat = campus[complex].flatMap((p) => p.faces.filter((f) => finishOf(p, f[0]) === 'membrane').map(corners)).filter((c) => Math.max(...c.map((p) => p[1])) - Math.min(...c.map((p) => p[1])) < 0.05)
  const roofs = flat.map((c): [XY[], number] => [c.map(([x, , z]) => [x, z]), c[0][1]])
  let [seen, cut] = [0, 0]
  for (const p of campus[complex]) for (const f of p.faces) {
    if (finishOf(p, f[0]) !== 'glass') continue
    const c = corners(f)
    const [lo, hi] = [Math.min(...c.map((q) => q[1])), Math.max(...c.map((q) => q[1]))]
    const wide = c.find((q) => Math.hypot(q[0] - c[0][0], q[2] - c[0][2]) > 0.3)
    if (hi - lo < 0.5 || !wide) continue
    seen++
    const [dx, dz] = [wide[0] - c[0][0], wide[2] - c[0][2]]
    const long = Math.hypot(dx, dz)
    const mid: XY = [c[0][0] + dx / 2, c[0][2] + dz / 2]
    // Both sides of the pane are tried, for a room behind it has no roof at the height of the glass either.
    for (const out of [0.7, -0.7]) if (roofs.some(([ring, y]) => y > lo + 0.15 && y < hi - 0.15 && inside([mid[0] - (dz / long) * out, mid[1] + (dx / long) * out], ring))) cut++
  }
  assert.ok(seen > 2000)
  assert.equal(cut, 0, `${cut} panes are cut by a roof`)
})

test('the floating dock lies off the seawall just north of the garage, with its gangway', () => {
  // The aerial has a platform of about 9 by 5 m there. Its size is measured, what it stands on is the ordinary make.
  const wet = campus['city-778346'].find((p) => p.name.startsWith('Floating dock'))
  assert.ok(wet, 'no dock')
  assert.match(wet.from!.basis!, /estimated/)
  const all = wet.faces.flatMap(corners)
  assert.ok(Math.min(...all.map((p) => p[1])) < -0.9 && Math.max(...all.map((p) => p[1])) > lawn)
  assert.ok(faces('city-778346').filter((f) => corners(f).some((p) => p[1] < -0.9)).length > 10, 'nothing of it is in the water')
})

test('the tower that is being built says so: estimated, its glass ending at a different floor in each bay, open floors and cores over it', () => {
  const model = campus['city-411945']
  assert.ok(model.every((p) => p.from!.confidence !== 'measured' || /estimated/.test(p.from!.basis!)))
  assert.ok(model.some((p) => /estimated/.test(p.from!.basis ?? '')))
  const heads = model.flatMap((p) => p.faces.filter((f) => finishOf(p, f[0]) === 'glass').map((f) => Math.max(...corners(f).map((q) => q[1])) - lawn))
  // The highest glass is well under the last floor, and it does not stop on one line.
  assert.ok(Math.max(...heads) < tanejaTop - 8, 'the open floors are closed')
  assert.ok(new Set(heads.map((h) => h.toFixed(1))).size >= 6)
  // Fence, trucks and stacks stand on the ground of the site, inside the shore.
  assert.ok(faces('city-411945').filter((f) => corners(f).every((p) => p[1] - lawn < 4)).length > 1000)
})

test('the drop-off has its fan of glass on the east side of the south wing', () => {
  const canopy = campus['out--93--1722'][0]
  const blades = canopy.faces.filter(([c]) => finishOf(canopy, c) === 'glass').map(corners).filter((c) => c.every(([x, , z]) => Math.abs(Math.hypot(x + 107.5, z + 1706.8) - 19.6) < 5.2))
  assert.equal(blades.length, 18)
  // It opens to the northeast, away from the wing, about six metres up.
  for (const c of blades) assert.ok(c.every(([x, y, z]) => x > -108 && z < -1706 && y - lawn > 5.8 && y - lawn < 6.7))
})

test('the campus is drawn for today only', () => {
  const list = Object.keys(models).map(find)
  const [now, then]: Model[] = [[], []]
  assert.ok(island(now, list, present, false, true).every((one) => one.massing === 'by hand'))
  assert.equal(island(then, list, 1985, false, true).length, 0)
  assert.equal(then.length, 0)
})

test('the ground of the campus says where each piece was read, when and how surely', () => {
  const { grounds, sources } = here
  assert.equal(here.period, 'present')
  const ids: string[] = []
  for (const [kind, list] of Object.entries(grounds)) {
    if (kind === 'areas') continue
    for (const row of list as { id: string; source: string; date: string; confidence: string }[]) {
      assert.ok(row.source in sources, `${row.id}: ${row.source}`)
      assert.match(row.date, /^\d{4}/)
      assert.ok(['measured', 'estimated', 'interpreted'].includes(row.confidence), row.id)
      if (kind !== 'misread') ids.push(row.id)
    }
  }
  assert.equal(new Set(ids).size, ids.length, 'a name is used twice')
  assert.doesNotMatch(JSON.stringify(here), /\u2014/)
  // The ring of red flowers in the palm court, and the walk round it.
  assert.ok(grounds.beds.some((bed) => bed.color === '#8e3341'))
  assert.ok(grounds.paving.some((row) => row.use === 'driveway' && 'holes' in row), 'no drive with a planted island')
  // Pavement, not grass, under the pavilion and under the columns of the brick wing: the photograph of 2023 has drives there.
  for (const at of [[-243, -1795], [-120, -1738]] as XY[]) {
    const [lon, lat] = [-82.458 + at[0] / 98432.57, 27.922 - at[1] / 110818.18]
    assert.ok(grounds.paving.some((row) => inside([lon, lat], row.ring as XY[])), `grass at ${at}`)
  }
  // From afar the south tower has the color it has near to.
  assert.equal((looks.buildings['city-322748'] as { wall: { value: string } }).wall.value, paint.sand)
})
