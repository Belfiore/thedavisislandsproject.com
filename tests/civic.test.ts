// The public and club houses drawn by hand (src/atlas/street/civic.ts, data/scene/places/civic.json) against what was
// measured of them and what the photographs and the aerial show.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import looks from '../data/scene/looks-by-hand-2026.json'
import here from '../data/scene/places/civic.json'
import { islandBuildings } from '../src/content/island'
import { local } from '../src/atlas/geo'
// The table of models comes first: civic.ts takes helpers from files that read the table.
import { drawn } from '../src/atlas/street/models'
import { awnings, axes, garden, ids, league, letters, models, onto, stair, station, tower } from '../src/atlas/street/civic'
import { dress } from '../src/atlas/street/surround'
import { finishOf, type Face, type Model } from '../src/atlas/street/parts'

type XY = [number, number]
type Spot = { x: number; z: number; way: number[] }
/** The most triangles a model may have. */
const budget = 40_000
/** The ground beside the houses, in the scene. */
const lawn = 0.5
const everyId = [ids.administration, ids.station, ids.garden, ids.league, ...ids.quarters]

const draw = (id: string) => {
  const b = islandBuildings.find((b) => b.id === id)!
  const tones = dress(b)
  const model: Model = []
  drawn[id](model, 1, { wall: tones.wall, trim: tones.rim, tile: tones.slope, deck: tones.deck }, b)
  return { b, tones, model }
}
const houses = Object.fromEntries(everyId.map((id) => [id, draw(id)]))
const corners = ([, ...at]: Face) => at.filter((p) => p !== undefined)
const all = (id: string) => houses[id].model.flatMap((p) => p.faces)
const part = (id: string, name: string) => {
  const own = houses[id].model.filter((p) => p.name.endsWith('• ' + name))
  assert.ok(own.length, `no part called ${name}`)
  return own.flatMap((p) => p.faces)
}
const up = (faces: Face[]) => Math.max(...faces.flatMap((f) => corners(f).map((p) => p[1]))) - lawn
const inside = ([x, y]: XY, ring: XY[]) => ring.reduce((odd, [ax, ay], i) => {
  const [bx, by] = ring[(i + 1) % ring.length]
  return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd
}, false)
const away = ([x, y]: XY, [ax, ay]: XY, [bx, by]: XY) => {
  const [dx, dy] = [bx - ax, by - ay]
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - ax - dx * t, y - ay - dy * t)
}
const outline = (id: string) => houses[id].b.ring.map((p) => local(p as XY) as XY)
const off = (at: XY, ring: XY[]) => (inside(at, ring) ? 0 : Math.min(...ring.map((a, i) => away(at, a, ring[(i + 1) % ring.length]))))
/** The panes of glass of a model on its own axes: how far along, how deep, how high. */
const panes = (id: string, at: Spot) => houses[id].model.flatMap((p) => p.faces.filter(([c]) => finishOf(p, c) === 'glass')).map((f) => corners(f).map((p) => [...onto(at as never, p[0], p[2]), p[1] - lawn]))

test('each house is drawn within its budget, the same on every visit, with no broken corner', () => {
  for (const id of everyId) {
    const faces = all(id)
    const triangles = faces.reduce((n, f) => n + corners(f).length - 2, 0)
    assert.ok(triangles <= budget, `${id}: ${triangles} triangles`)
    assert.ok(triangles > 300, `${id}: only ${triangles} triangles`)
    assert.ok(faces.every((f) => /^#[0-9a-f]{6}$/.test(f[0]) && corners(f).every((p) => p.length === 3 && p.every(Number.isFinite))), id)
    assert.deepEqual(draw(id).model, houses[id].model)
    assert.equal(drawn[id], models[id], `the map does not know ${id}`)
  }
})

test('they stand on the outlines the City drew of them, whole', () => {
  // The City's line cuts off the west corner of the Administration Building, which the lidar has whole; the posts of the cover
  // over the south door of the league stand out of its line.
  for (const [id, name, far] of [[ids.administration, 'walls', 4.1], [ids.station, 'walls', 1.6], [ids.garden, 'walls', 1.8], [ids.league, 'walls', 3.2]] as const) {
    const ring = outline(id)
    const at = part(id, name).flatMap(corners)
    const worst = Math.max(...at.map(([x, , z]) => off([x, z], ring)))
    assert.ok(worst < far, `${id}: a wall ${worst.toFixed(2)} m outside`)
    // And no corner of the outline is left without something standing or lying over it.
    const any = all(id).flatMap(corners)
    for (const [x, z] of ring) assert.ok(Math.min(...any.map((p) => Math.hypot(p[0] - x, p[2] - z))) < 2.6, `${id}: nothing near ${x.toFixed(1)}, ${z.toFixed(1)}`)
  }
  for (const id of ids.quarters) assert.ok(Math.max(...all(id).flatMap(corners).map(([x, , z]) => off([x, z], outline(id)))) < 2.5, id)
})

test('every roof is as high as the lidar has it, and nothing on the house rises above it', () => {
  const mass = (id: string, name: string) => {
    const list = (looks.buildings as unknown as Record<string, { masses: { value: { name: string; eave: number; top: number }[] } }>)[id].masses.value
    const found = list.find((m) => m.name === name)
    assert.ok(found, `no mass called ${name}`)
    return found
  }
  assert.ok(Math.abs(up(part(ids.administration, 'round tower')) - mass(ids.administration, 'round tower').top) < 0.3)
  assert.ok(Math.abs(up(part(ids.administration, 'roofs')) - mass(ids.administration, 'main tile roof').top) < 0.3)
  // The hose tower of the station is its highest part. A short mast stands on it; the siren's mast and the flag stand free in the yard.
  const built = houses[ids.station].model.filter((p) => !p.name.endsWith('yard')).flatMap((p) => p.faces)
  assert.ok(up(built) < station.tower.top + 0.75 && up(built) > station.tower.top - 0.1, `${up(built)}`)
  assert.ok(Math.abs(up(part(ids.garden, 'walls')) - garden.hall.high) < 0.6)
  assert.ok(Math.abs(garden.hall.high - mass(ids.garden, 'main part, one slope falling to the east').top) < 0.15)
  assert.ok(Math.abs(league.ridge - mass(ids.league, 'main gable').top) < 0.15)
  assert.ok(Math.abs(up(all(ids.league)) - league.chimney.top) < 0.05 && league.chimney.top < 8.15)
  for (const id of ids.quarters) assert.ok(up(all(id)) < 4.5)
})

test('the Administration Building has its round tower of 1926 with the arches under the tile, and the stair that climbs to it', () => {
  // A cone of tile in the middle of the tower, over an open top story.
  const belfry = part(ids.administration, 'round tower')
  const peak = belfry.flatMap(corners).reduce((a, p) => (p[1] > a[1] ? p : a))
  assert.ok(Math.hypot(peak[0] - tower.at[0], -peak[2] - tower.at[1]) < 0.1)
  assert.ok(Math.abs(peak[1] - lawn - tower.point) < 0.2)
  const round = belfry.flatMap(corners).map(([x, y, z]) => [Math.hypot(x - tower.at[0], -z - tower.at[1]), y - lawn])
  assert.ok(Math.max(...round.map(([r]) => r)) < tower.eave + 0.25, 'the tower is wider than its eave')
  // Between the sill and the spring of the arches stand columns: more sky than wall.
  const between = belfry.filter((f) => corners(f).every((p) => p[1] - lawn > tower.sill - 0.05 && p[1] - lawn < tower.spring + 0.6))
  assert.ok(between.length > 30, `${between.length} faces of columns and arches`)
  // The stair: treads that only rise, from the foot to the top, against the north wall.
  const treads = part(ids.administration, 'stair').filter((f) => corners(f).every((p) => Math.abs(p[1] - corners(f)[0][1]) < 1e-6))
  const flight = [...new Map(treads.map((f) => [Math.round(corners(f)[0][1] * 100), Math.min(...corners(f).map((p) => p[0]))])).entries()].sort((a, b) => a[0] - b[0])
  assert.ok(flight.length > 12, `${flight.length} levels`)
  assert.ok(stair.top > stair.foot)
})

test('a raised wall closes the far end of the southeast wing, and the chimney has a pale bed in its brick head', () => {
  const roofs = part(ids.administration, 'roofs').map((f) => corners(f).map((p) => [p[0], -p[2], p[1] - lawn]))
  // Along the end, from the back corner to the front one, the lidar has 4.2 to 4.4 m, half a meter over the flat behind it.
  for (const [x, y] of [[-68.1, 1403.1], [-66.6, 1404.6], [-65.2, 1406]]) assert.ok(roofs.some((f) => f.every((p) => p[2] > 4.35 && p[2] < 4.5) && f.some((p) => Math.hypot(p[0] - x, p[1] - y) < 3.2)), `no end wall at ${x}, ${y}`)
  const head = part(ids.administration, 'roof equipment').filter((f) => corners(f).every((p) => p[1] - lawn > 7.3 && Math.hypot(p[0] + 72.4, -p[2] - 1411.8) < 1.1))
  assert.ok(head.some(([c]) => parseInt(c.slice(1, 3), 16) > 0xb0), 'no pale bed on the chimney')
  assert.ok(up(part(ids.administration, 'roof equipment')) < 7.5)
})

test('nine awnings hang over the windows and doors, five of them along the front', () => {
  assert.equal(awnings.length, 5)
  // Three by the stair, five on the front and one over the door on the boulevard side, all of one cloth and its shades of blue.
  const blue = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return b > g && g > r && b - r > 25 && b < 160 }
  const cloth = houses[ids.administration].model.filter((p) => !/play yards|round tower|equipment/.test(p.name)).flatMap((p) => p.faces).filter((f) => blue(f[0]) && finishOf({}, f[0]) === undefined)
  // Counted by clusters of cloth more than half a meter apart.
  const at = cloth.map((f) => corners(f).reduce(([x, z], p) => [x + p[0] / corners(f).length, z + p[2] / corners(f).length], [0, 0]))
  const groups: number[][][] = []
  for (const p of at) {
    const near = groups.filter((g) => g.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.75))
    const rest = groups.filter((g) => !near.includes(g))
    groups.splice(0, groups.length, ...rest, [...near.flat(), p])
  }
  assert.equal(groups.length, 9)
})

test('the fire station has two wide doors to the street with rows of lights, and its name over them as in 1973', () => {
  const bay = panes(ids.station, axes.station as Spot).filter((f) => f.every(([, v]) => v > -0.6 && v < 1.5))
  const wide = [...new Set(bay.map((f) => Math.round((f.reduce((n, p) => n + p[0], 0) / f.length) * 4)))]
  assert.ok(wide.length >= 10, `${wide.length} columns of lights in the doors`)
  assert.deepEqual(letters.map(([text]) => text), ['FIRE', 'STATION', 'NO.17'])
  // The letters are pieces of their own: dark, thin, high on the portal and before it.
  const ink = part(ids.station, 'bay').filter((f) => corners(f).every((p) => { const [, v] = onto(axes.station, p[0], p[2]); return v < -0.02 && p[1] - lawn > 4.1 && p[1] - lawn < 4.9 }) && parseInt(f[0].slice(1, 3), 16) < 0x40)
  assert.ok(ink.length > 30, `${ink.length} strokes`)
  const across = ink.flatMap(corners).map((p) => onto(axes.station, p[0], p[2])[0])
  const middle = (Math.min(...across) + Math.max(...across)) / 2
  assert.ok(Math.abs(middle - 5.2) < 0.6, `the name is centered at ${middle.toFixed(2)}`)
})

test('nothing at the station throws a shadow without a stem: the siren stands on a mast thick enough to cast its own', () => {
  // Triangles narrower than 0.2 m cast none (patches.ts). The faces of the mast are measured across.
  const mast = part(ids.station, 'yard').filter((f) => { const z = corners(f).map((p) => p[1] - lawn); return Math.max(...z) - Math.min(...z) > 5 }).map((f) => { const [a, b] = corners(f); return Math.hypot(a[0] - b[0], a[2] - b[2]) })
  assert.ok(mast.some((wide) => wide > 0.2), 'no mast throws a shadow')
})

test('the flag of the station flies from its pole by the lidar, in thirteen stripes', () => {
  const [px, py] = onto(axes.station, ...station.pole.at)
  const flag = part(ids.station, 'yard').filter((f) => corners(f).every((p) => { const [u, v] = onto(axes.station, p[0], p[2]); return Math.hypot(u - px, v - py) < 2.6 && p[1] - lawn > station.pole.top - 1.6 }))
  assert.ok(flag.length >= 13, `${flag.length} pieces`)
  assert.ok(station.pole.top > 7 && station.pole.top < 14)
})

test('the Garden Club has the porch of 1958 between two shuttered ends, and doors on every side', () => {
  const at = axes.garden as Spot
  const windows = panes(ids.garden, at)
  const front = windows.filter((f) => f.every(([, v]) => v < 2.2))
  const mid = (f: number[][]) => f.reduce((n, p) => n + p[0], 0) / f.length
  // Two windows on each side of the porch, and the porch between them has its own.
  assert.ok(front.some((f) => mid(f) < garden.porch.l) && front.some((f) => mid(f) > garden.porch.r) && front.some((f) => mid(f) > garden.porch.l && mid(f) < garden.porch.r))
  // Toward the water: glass on the far wall.
  assert.ok(windows.some((f) => f.every(([, v]) => v > garden.hall.back - 1.2)))
})

test('the Garden Club has a sage roof in front with its vents and flue, and a big pale one behind it that is bare', () => {
  const roof = houses[ids.garden].model.filter((p) => p.name.endsWith('• roofs')).flatMap((p) => p.faces)
  const light = (hex: string) => [1, 3, 5].reduce((n, i) => n + parseInt(hex.slice(i, i + 2), 16) / 3, 0)
  const flat = (f: Face) => corners(f).map((p) => onto(axes.garden, p[0], p[2]))
  const wide = (f: Face) => { const u = flat(f).map(([u]) => u); return Math.max(...u) - Math.min(...u) }
  const planes = roof.filter((f) => wide(f) > 6 && new Set(corners(f).map((p) => p[1].toFixed(2))).size > 1)
  const tone = (back: boolean) => light(planes.filter((f) => flat(f).every(([, v]) => (back ? v > garden.hall.v - 0.1 : v < garden.hall.v + 0.1)))[0][0])
  assert.ok(tone(true) > tone(false) + 20, `${tone(true)} behind, ${tone(false)} in front`)
  // Nothing small stands over the big roof.
  const small = roof.filter((f) => wide(f) < 1 && corners(f).some((p) => p[1] - lawn > garden.hall.high + 0.05))
  for (const f of small) for (const [, v] of flat(f)) assert.ok(v < garden.hall.v, 'something stands on the bare roof')
})

test('the Junior League has one roof over its long part and the south wing, with a valley between them and a notch at the west', () => {
  const { arm, l, r } = league.south
  const roof = part(ids.league, 'roofs')
  const over = (u: number, v: number) => roof.some((f) => corners(f).length > 2 && inside([u, v], corners(f).map((p) => onto(axes.league, p[0], p[2]) as XY)))
  // Roof all the way from the main gable to the wing along the arm, and sky in the notch.
  for (const u of [3, 5, l + 1, (l + r) / 2]) assert.ok(over(u, arm.ridge), `no roof at ${u}`)
  assert.ok(arm.from > league.south.front + 5, 'the notch')
  // The low wing on the northwest closes against the main eave: no strip of lawn shows between them.
  for (const v of [0.1, 0.8, 1.5, 2.2]) for (const u of [-6.4, -6.1, -5.9]) assert.ok(over(u, v), `a gap in the roof at ${u}, ${v}`)
})

test('the Junior League opens in a porch on four posts at both ends of its gable, and has one chimney', () => {
  assert.equal(league.posts.length, 4)
  const above = part(ids.league, 'roofs').concat(part(ids.league, 'walls')).flatMap(corners).filter((p) => p[1] - lawn > league.ridge + 0.4).map((p) => onto(axes.league, p[0], p[2]))
  assert.ok(above.length > 8, 'no chimney')
  for (const [u, v] of above) assert.ok(Math.hypot(u - league.chimney.at[0], v - league.chimney.at[1]) < 1.6, `something at ${u.toFixed(1)}, ${v.toFixed(1)} stands over the ridge`)
  assert.equal(looks.buildings[ids.league as 'city-134638'].chimneys.value, 1)
})

test('no wall of a public house stands blank: every one has panes on all its four sides', () => {
  for (const [id, at] of [[ids.administration, undefined], [ids.station, axes.station], [ids.garden, axes.garden], [ids.league, axes.league]] as const) {
    const spot = (at ?? { x: 0, z: 0, way: [1, 0] }) as Spot
    const seen = panes(id, spot)
    assert.ok(seen.length > 20, `${id}: ${seen.length} panes`)
    // Which way each pane looks, by quarters.
    const sides = new Set(seen.map((f) => { const [a, b] = [f[0], f.find((p) => Math.hypot(p[0] - f[0][0], p[1] - f[0][1]) > 0.05) ?? f[1]]; return Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 'along' : 'across' }))
    assert.equal(sides.size, 2, id)
  }
})

test('what no photograph shows says that it is estimated', () => {
  for (const id of everyId) {
    const said = houses[id].model.map((p) => JSON.stringify(p)).join('').match(/estimated/g)
    assert.ok(said, `${id} does not say what is estimated`)
  }
})

test('the ground round them says where each piece was read, and draws nothing twice', () => {
  assert.equal(here.period, 'present')
  const levels = new Set(['measured', 'estimated', 'interpreted'])
  const seen = new Set<string>()
  for (const [kind, rows] of Object.entries(here.grounds as unknown as Record<string, { id?: string; source: string; date: string; confidence: string }[]>)) {
    if (kind === 'areas') continue
    for (const r of rows) {
      assert.ok(r.source in here.sources, `${kind} ${r.id}: ${r.source}`)
      assert.ok(r.date && levels.has(r.confidence), `${kind} ${r.id}`)
      if (r.id && kind !== 'plants') assert.ok(!seen.has(r.id), `${r.id} is there twice`), seen.add(r.id)
    }
  }
  // What is called misread was there to be misread.
  const script = ['grounds', 'barriers', 'trees'].map((f) => readFileSync(new URL(`../data/scene/${f}-2026.json`, import.meta.url), 'utf8')).join('')
  for (const { id } of here.grounds.misread) assert.ok(script.includes(`"${id}"`), `${id} is in no file`)
  // No piece of paving lies under a house: at most its edge runs in under a wall.
  for (const id of [ids.garden, ids.league, ids.station]) {
    const ring = outline(id)
    for (const p of here.grounds.paving) {
      const own = p.ring.map((q) => local(q as XY) as XY)
      const under = own.filter((q) => inside(q, ring) && Math.min(...ring.map((a, i) => away(q, a, ring[(i + 1) % ring.length]))) > 3.5)
      assert.equal(under.length, 0, `${p.id} runs under ${id}`)
    }
  }
})

test('the cars of the lots stand on paving, clear of the houses and of one another', () => {
  const cars = here.grounds.cars.map((c) => local(c.at as XY) as XY)
  for (const [i, at] of cars.entries()) {
    assert.ok(here.grounds.paving.some((p) => inside(at, p.ring.map((q) => local(q as XY) as XY))), `${here.grounds.cars[i].id} stands on the grass`)
    for (const id of everyId) assert.ok(!inside(at, outline(id)), `${here.grounds.cars[i].id} stands in ${id}`)
    for (const other of cars.slice(i + 1)) assert.ok(Math.hypot(at[0] - other[0], at[1] - other[1]) > 2, `${here.grounds.cars[i].id} stands in another`)
  }
})
