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
import { models, paint, tanejaRing, tanejaTop } from '../src/atlas/street/hospital'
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
  // Only the seawall, and the float beside it, go lower than the ground. The float lies in the water, off the shore.
  const low = Object.values(campus).flat().filter((p) => !p.name.startsWith('Seawall')).flatMap((p) => p.faces).filter((f) => corners(f).some((p) => p[1] < lawn - 0.01))
  assert.ok(low.length > 20 && low.every((f) => corners(f).every(([x, , z]) => x > 74 && x < 92 && z > -1735 && z < -1710)), 'something hangs under the ground')
})

test('the walls stand on the outlines of the City, or on those of their neighbors', () => {
  // The City drew these from the air, up to a few metres off the walls the lidar has, and left out the docks, the canopies
  // and the east end of the building of 1927.
  const rings = Object.keys(models).filter((id) => id !== 'city-411945').map((id) => find(id).ring.map((p) => local(p as XY) as XY))
  const places = Object.keys(campus).filter((id) => id !== 'city-411945' && !id.startsWith('out--')).flatMap((id) => campus[id].filter((p) => !p.name.startsWith('Seawall')).flatMap((p) => p.faces).flatMap((f) => corners(f)))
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
  // Seven panels in the gray-green of the aerial and not in the blue of a window.
  const canopy = campus['out--93--1722'][0]
  const blades = canopy.faces.filter(([c]) => c === paint.pane).map(corners).filter((c) => c.every(([x, , z]) => Math.abs(Math.hypot(x + 107.5, z + 1706.8) - 18) < 4.6))
  assert.equal(blades.length, 7)
  assert.notEqual(finishOf(canopy, paint.pane), 'glass')
  // It opens to the northeast, away from the wing, about six metres up.
  for (const c of blades) assert.ok(c.every(([x, y, z]) => x > -108 && z < -1706 && y - lawn > 5.8 && y - lawn < 7.1))
})

test('the courts of the pavilion have the blue glass of its front, and the house on the north Y wing is white', () => {
  const [pavilion, wing] = [part('West pavilion'), part('Y wing')]
  // The walls of the two courts, between the roofs round them, look at one another across 10 m and more.
  const court = pavilion.faces.filter((f) => finishOf(pavilion, f[0]) === 'glass' && corners(f).every(([x, , z]) => x > -219 && x < -196 && z > -1822 && z < -1772))
  assert.ok(court.length > 100, `${court.length} panes`)
  const front = new Set(pavilion.faces.filter((f) => finishOf(pavilion, f[0]) === 'glass' && corners(f).every(([x]) => x < -240)).map(([c]) => c))
  assert.ok(court.every(([c]) => front.has(c)), 'another glass in the courts')
  // No brick stands over the roof of the wing beside the white shaft, 34 m up and more.
  const high = wing.faces.filter((f) => corners(f).every((p) => p[1] - lawn > 34) && corners(f).every(([, , z]) => z < -1806))
  assert.ok(high.length > 4 && high.every(([c]) => finishOf(wing, c) !== 'brick'))
})

test('the cooling towers stand in one row on two casings, and none of them touches the next', () => {
  const plant = campus['city-224428'].find((p) => p.name.startsWith('Central plant'))!
  // The stacks of the seven fans, by where they lie along the row and across it.
  const [a, b]: XY[] = [[12.45, -1809.05], [22.97, -1787.55]]
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
  const spans = plant.faces.filter(([c]) => c === '#d3cdba').map(corners).map((c) => c.map(([x, , z]) => [(x - a[0]) * ux + (z - a[1]) * uz, (z - a[1]) * ux - (x - a[0]) * uz])).filter((c) => c.every(([, across]) => Math.abs(across) < 4))
  assert.ok(spans.length > 60)
  assert.ok(spans.every((c) => c.every(([, across]) => Math.abs(across) < 2)), 'a fan stands out of the row')
  const runs: XY[] = []
  for (const [lo, hi] of spans.map((c): XY => [Math.min(...c.map((p) => p[0])), Math.max(...c.map((p) => p[0]))]).sort((p, q) => p[0] - q[0])) {
    const last = runs.at(-1)
    if (last && lo <= last[1] + 0.001) last[1] = Math.max(last[1], hi)
    else runs.push([lo, hi])
  }
  assert.equal(runs.length, 7, 'two fans run into each other')
  const wide = runs.map(([lo, hi]) => hi - lo)
  assert.ok(Math.max(...wide) - Math.min(...wide) < 0.1, 'the fans are not of one size')
})

test('the seawall follows the shore, with ribs, posts and a pale rail over it', () => {
  const walls = Object.values(campus).flat().filter((p) => p.name.startsWith('Seawall'))
  assert.equal(walls.length, 2)
  const shore: XY[] = [[127.5, -1625], [40.6, -1805.8], [6.8, -1878.9], [-41.8, -1934.1], [-62.6, -1958], [-71.8, -1967.6], [-78.4, -1971.1], [-86, -1973.5], [-94.4, -1973.4], [-101.7, -1971.9], [-109.9, -1968.4], [-115.9, -1963.6], [-162, -1912.7], [-211.6, -1859.8], [-223.4, -1845.9], [-310.2, -1754.7], [-323.9, -1740.3]]
  const near = (p: XY) => Math.min(...shore.slice(1).map((b, i) => away(p, shore[i], b)))
  const all = walls.flatMap((p) => p.faces.flatMap(corners))
  assert.ok(all.every(([x, , z]) => near([x, z]) < 1.2), 'a piece of it stands off the shore')
  // From under the water to the height of a rail, and no black iron in it.
  assert.ok(Math.min(...all.map((p) => p[1])) < -1.2 && Math.max(...all.map((p) => p[1])) - lawn < 1.5)
  assert.ok(walls.every((p) => p.faces.filter((f) => corners(f).every((q) => q[1] - lawn > 0.4)).every(([c]) => parseInt(c.slice(1, 3), 16) > 160)), 'a dark rail')
  // The map builds its models in squares of 400 m, so each half has to stay in the square of its building.
  for (const p of walls) {
    const xs = p.faces.flatMap(corners).map(([x]) => x)
    assert.ok(Math.min(...xs) > -1 || Math.max(...xs) < 1, 'it reaches over into the next square')
  }
  // The rails the lidar found are left out of the ground, for they are drawn here.
  const gone = here.grounds.misread.map((row) => row.id)
  for (const id of ['bar-550--17711', 'bar--2465--18209', 'bar-160--18470']) assert.ok(gone.includes(id), id)
})

test('the new tower stands behind the seawall, inside its fence', () => {
  const [a, b]: XY[] = [[6.8, -1878.9], [-41.8, -1934.1]]
  // On the land side of the shore, and 4 m from it at the least.
  for (const [x, y] of tanejaRing) {
    const side = ((x - a[0]) * (b[1] - a[1]) - (-y - a[1]) * (b[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1])
    assert.ok(Math.abs(side) > 4 && away([x, -y], a, b) > 4, `a corner stands ${away([x, -y], a, b).toFixed(1)} m from the water`)
  }
  const net = faces('city-411945').filter(([c]) => c === '#6d7f70').flatMap(corners)
  assert.ok(net.length > 40)
  const ring = tanejaRing.map(([x, y]): XY => [x, -y])
  const under = net.filter(([x, , z]) => off([x, z], ring) < 0.8).map(([x, , z]) => `${x.toFixed(1)}, ${z.toFixed(1)}: ${off([x, z], ring).toFixed(1)}`)
  assert.deepEqual([...new Set(under)], [], 'the fence runs under the building')
  // What the data say of its outline is what is drawn.
  const said = here.roofs.buildings['city-411945'].faces[0].ring.map((p) => local(p as XY) as XY)
  assert.equal(said.length, ring.length)
  for (const p of said) assert.ok(ring.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.3))
})

test('the top decks of the garages are marked all over, as the aerial has them', () => {
  const paintOn = (id: string, color: string) => faces(id).filter(([c]) => c === color).map(corners)
  const stalls = ['city-352625', 'city-778346', 'city-44302'].flatMap((id) => paintOn(id, '#efede5'))
  const lanes = ['city-352625', 'city-778346', 'city-44302'].flatMap((id) => paintOn(id, '#d8b84a'))
  assert.ok(stalls.length > 560 && lanes.length > 250, `${stalls.length} strokes, ${lanes.length} in yellow`)
  // They lie on a deck: never under it, and never more than a hand over it.
  const every = ['city-352625', 'city-778346', 'city-44302'].flatMap(faces).filter(([c]) => c === paint.deck)
  let floating = 0
  for (const c of [...stalls, ...lanes]) {
    const mid = [0, 1, 2].map((k) => c.reduce((n, p) => n + p[k], 0) / c.length)
    const at = over(every, mid[0], mid[2]) + lawn
    if (Math.abs(mid[1] - at) > 0.12) floating++
  }
  assert.equal(floating, 0, `${floating} strokes hang over a deck or lie under it`)
  // Every stroke faces the sky: one that faced the deck was drawn in the shade under it, and half of the bays were lost from afar.
  for (const c of stalls) assert.ok((c[1][2] - c[0][2]) * (c[2][0] - c[0][0]) - (c[1][0] - c[0][0]) * (c[2][2] - c[0][2]) > 0, `a stroke at ${c[0]} lies face down`)
  // No quarter of the three decks is bare: a square of 14 m on them always has some paint in it.
  const spots = [...stalls, ...lanes].map((c): XY => [c.reduce((n, p) => n + p[0], 0) / c.length, c.reduce((n, p) => n + p[2], 0) / c.length])
  for (const [x, z] of [[-50, -1625], [-30, -1610], [0, -1640], [-20, -1575], [10, -1590], [40, -1600], [60, -1660], [85, -1665], [60, -1625], [90, -1640], [20, -1565], [45, -1570]] as XY[]) {
    if (over(every, x, z) < 15) continue
    assert.ok(spots.some((p) => Math.abs(p[0] - x) < 7 && Math.abs(p[1] - z) < 7), `the deck is bare at ${x}, ${z}`)
  }
})

test('the straight glass of the pavilion meets the curved bay in a post, and its canopy carries its own sunshade', () => {
  const mids = every.map((f) => ({ color: f[0], at: [0, 1, 2].map((k) => corners(f).reduce((n, p) => n + p[k], 0) / corners(f).length) }))
  const post = mids.filter(({ color, at: [x, y, z] }) => color === paint.cream && Math.hypot(x + 219.6, z + 1728.75) < 0.6 && Math.abs(y - lawn - 16.7) < 0.2)
  assert.ok(post.length >= 4, `${post.length} sides of a post at the corner`)
  // The slats lie at the height of the canopy and within a meter of its edge, and nothing hangs loose below it.
  const slats = mids.filter(({ color, at: [x, y, z] }) => color === paint.shade && x > -237 && x < -212 && z > -1731 && z < -1716.5 && y - lawn < 10.5)
  assert.ok(slats.length > 30, `${slats.length} faces of the slats`)
  for (const { at } of slats) assert.ok(at[1] - lawn > 8.55 && at[1] - lawn < 9.15, `a slat at ${at}`)
})

test('the roof step before the great slab is closed at its west end, so that no window is seen through it', () => {
  const end = faces(complex).filter((f) => corners(f).every(([x, y, z]) => x < -186.1 && x > -187.1 && z > -1793.5 && z < -1787.8 && y - lawn > 16.4 && y - lawn < 21.3))
  assert.ok(end.length >= 1 && Math.max(...end.flatMap(corners).map((p) => p[1])) - lawn > 21, `${end.length} faces`)
})

test('the shore beside the power house has its road, its paler promenade, a curbed bed and the painted words', () => {
  const { paving, paint: strokes, misread, relaid, grown: planted } = here.grounds
  const on = (x: number, z: number) => { const at: XY = [-82.458 + x / 98432.57, 27.922 - z / 110818.18]; return paving.filter((row) => inside(at, row.ring as XY[])) }
  const light = (hex: string) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16)
  // The road is what the script read as one piece with all round it, laid again as gray asphalt; the promenade beside it is paler.
  assert.equal(relaid[0].surface, 'asphalt')
  for (const [x, z] of [[49, -1755], [44, -1775], [58, -1725]]) assert.ok(!on(x, z).some((row) => row.use === 'walk'), `no road at ${x}, ${z}`)
  for (const [x, z] of [[50, -1782], [57, -1763], [62, -1749], [75, -1723]]) assert.ok(on(x, z).some((row) => row.use === 'walk' && light(row.color) > light(relaid[0].color) + 60), `no promenade at ${x}, ${z}`)
  // Bed, island and the strips of the trees are earth or leaves, and the first two have a curb.
  for (const [x, z, curbed] of [[56, -1755, 1], [48.6, -1739, 1], [49, -1773, 0], [64, -1730, 0]]) assert.ok(on(x, z).some((row) => ['sand', 'turf'].includes(row.surface) && 'joints' in row === !!curbed), `no bed at ${x}, ${z}`)
  const near = strokes.map((row) => (row.line as XY[]).map(([lon, lat]) => [(lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18])).filter(([[x, z]]) => x > 33 && x < 50 && z > -1780 && z < -1743)
  assert.ok(near.length > 45, `${near.length} strokes of paint`)
  // No hedge stands among the cars of the yard behind the plant.
  assert.ok(misread.some((row) => row.id === 'bar--35--18016'))
  assert.ok(planted.filter((row) => row.kind === 'shrub' && row.source === 'usgs-lidar-2025').length >= 5)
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
