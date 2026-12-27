// The doors, windows and roof caps fitted to an ordinary building (src/atlas/street/house.ts), and
// Villa de Leon, which is drawn by hand (villa-de-leon.ts).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings } from '../src/content/scene'
import { adorn, crownOf, dress, island, mass, standing, toEdge } from '../src/atlas/street/surround'
import { furnish, hands, Side, styleOf } from '../src/atlas/street/house'
import { Openings, panes } from '../src/atlas/street/masonry'
import { drawn } from '../src/atlas/street/models'
import { models as north } from '../src/atlas/street/photographed-houses'
import { models as south } from '../src/atlas/street/photographed-houses-south'
import { basins, inBasin } from '../src/atlas/street/basins'
import { grounds } from '../src/content/grounds'
import villagePools from '../src/content/village-pools.generated.json'
import { courtPlants, drawVillaDeLeon, villaDeLeon } from '../src/atlas/street/villa-de-leon'
import { enclosure } from '../src/atlas/street/roof'
import { street, type V } from '../src/atlas/street/route'
import { local } from '../src/atlas/geo'
import { finishOf, Tools, type Face, type Model } from '../src/atlas/street/parts'
import { crest, datum } from './support/crest'

const every = [...sceneBuildings, ...islandBuildings]
const fitted = (b: (typeof every)[number]) => {
  const model: Model = []
  adorn(model, b, 'measured planes', 1)
  return model.flatMap((p) => p.faces)
}
/** Where the treads and landings of a house lie: the level faces between the ground and a floor. */
const treads = (b: (typeof every)[number]) =>
  fitted(b).flatMap(([, ...corners]) => {
    const c = corners.filter(Boolean) as V[]
    if (Math.max(...c.map((p) => p[1])) - Math.min(...c.map((p) => p[1])) > 0.02 || c[0][1] > 1.6) return []
    const [x, z] = [0, 2].map((k) => c.reduce((n, p) => n + p[k], 0) / c.length)
    return [street(x, z) as [number, number]]
  })

test('the openings of a house are those of its age, and the same on every visit', () => {
  const homes = every.filter((b) => b.look?.use === 'house' && crownOf(b) && !b.open)
  assert.ok(homes.length > 1200, `${homes.length} houses`)
  const eras = new Set(homes.map((b) => b.look!.era))
  assert.ok(eras.size >= 6, [...eras].join(', '))
  assert.ok(new Set(homes.map((b) => styleOf(b))).size >= 6)
  const some = homes.filter((_, i) => i % 45 === 0)
  let bare = 0
  for (const b of some) {
    const faces = fitted(b)
    assert.deepEqual(fitted(b), faces, `${b.id} is another house on the next visit`)
    if (faces.length < 40) bare++
    // Nothing hangs in the air beside the house or stands above its roof.
    const highest = Math.max(...b.shape!.f.flatMap((f) => f.flatMap((r) => r.filter((_, k) => k % 3 === 2)))) / 100
    // Beside its walls, that is, and those stand where the lidar measured them, which for some is meters off the City's outline.
    const walls: Model = []
    mass(new Tools(walls, b.id), b, false, 0.6, dress(b))
    const ring = [...b.ring.map(local), ...walls.flatMap((p) => p.faces).flatMap(([, ...c]) => c.filter((p): p is V => p !== undefined).map((p) => [p[0], p[2]]))]
    const [w, e, n, south] = [ring.reduce((m, p) => Math.min(m, p[0]), Infinity), ring.reduce((m, p) => Math.max(m, p[0]), -Infinity), ring.reduce((m, p) => Math.min(m, p[1]), Infinity), ring.reduce((m, p) => Math.max(m, p[1]), -Infinity)]
    for (const [, ...corners] of faces)
      for (const p of corners) {
        if (!p) continue
        assert.ok(p[1] < 0.8 + highest + 1.2, `${b.id}: something ${p[1].toFixed(1)} m up on a house of ${highest}`)
        assert.ok(p[0] > w - 3.5 && p[0] < e + 3.5 && p[2] > n - 3.5 && p[2] < south + 3.5, `${b.id}: something stands off the house`)
      }
  }
  assert.ok(bare <= some.length * 0.05, `${bare} of ${some.length} houses have next to nothing on their walls`)
})

test('no canopy is made up where every roof was measured, no two bays of a side wall are blank, and a tower has windows on each storey', () => {
  const homes = every.filter((b) => b.look?.use === 'house' && b.look.porch).slice(0, 60)
  assert.ok(homes.length > 30, `${homes.length} houses with a porch on record`)
  const box = (long: number, deep: number, high: number) => { const c: [number, number][] = [[0, 0], [long, 0], [long, deep], [0, deep]]; return c.map((a, i) => ({ a, b: c[(i + 1) % 4], low: 0, high })) }
  const fit = (b: (typeof every)[number], more: object, walls = box(14, 24, 3.4)) => {
    const model: Model = []
    const counts = furnish(new Tools(model, 'test'), b, walls, { wall: '#eeeeee', trim: '#ffffff', roof: '#123456', ground: 0, ...more })
    return { counts, faces: model.flatMap((p) => p.faces) }
  }
  // The small roof over a door is laid in the tone of the house's own.
  const covered = (faces: unknown[][]) => faces.some(([paint]) => paint === '#123456')
  assert.ok(homes.some((b) => covered(fit(b, {}).faces)), 'a canopy where the roofs are not known')
  for (const b of homes) assert.ok(!covered(fit(b, { roofed: true }).faces), `${b.id} has a canopy that the lidar did not see`)
  // On walls of 24 m, along any of them, there is no stretch as long as three bays without an opening.
  for (const b of homes) {
    const points = fit(b, { roofed: true }, box(24, 24, 3.4)).faces.flatMap(([, ...c]) => c.filter((p) => p !== undefined)).map((p) => street(p[0], p[2]))
    const bay = 23.5 / Math.floor(23.3 / styleOf(b).pace)
    for (const [i, j, side] of [[0, 1, 0], [0, 1, 24], [1, 0, 0], [1, 0, 24]]) {
      const on = [0, ...points.filter((p) => Math.abs(p[j] - side) < 0.2 && p[i] > 0.3 && p[i] < 23.7).map((p) => p[i]), 24].sort((p, q) => p - q)
      const gap = Math.max(...on.slice(1).map((m, k) => m - on[k]))
      assert.ok(gap < 3 * bay, `${b.id}: ${gap.toFixed(1)} m of blank wall`)
    }
  }
  // A gable comes as two halves, one under each slope. Neither stands empty, however the lot falls.
  const gable = (): Parameters<typeof furnish>[2] => [{ a: [0, 0], b: [5.1, 0], low: 0, high: 6.4 }, { a: [5.1, 0], b: [10.2, 0], low: 0, high: 6.4 }, { a: [10.2, 0], b: [10.2, 30], low: 0, high: 6.4 }, { a: [0, 30], b: [0, 0], low: 0, high: 6.4 }]
  for (const b of homes) {
    const points = fit(b, { roofed: true }, gable()).faces.flatMap(([, ...c]) => c.filter((p) => p !== undefined)).map((p) => street(p[0], p[2])).filter((p) => Math.abs(p[1]) < 0.2)
    if (b.look!.garage?.attached) continue
    for (const [from, to] of [[0.3, 4.8], [5.4, 9.9]]) assert.ok(points.some(([x]) => x > from && x < to), `${b.id}: half a gable with nothing in it`)
  }
  // A wall of nine metres over a lower roof has three rows of windows, and one of three metres a single row.
  const over = (high: number) => fit(homes[0], { roofed: true, upper: [{ a: [0, 0], b: [20, 0], low: 5, high: 5 + high }] }).counts.windows - fit(homes[0], { roofed: true }).counts.windows
  assert.ok(over(3) > 0)
  assert.equal(over(9.8), 3 * over(3))
})

test('a deep eave two storeys up has no post of its own, and a gallery has a row of them', () => {
  // A post is a box 20 cm square: its sides are the only faces that tall and that narrow.
  const tall = (id: string) => {
    const model: Model = []
    const b = every.find((x) => x.id === id)!
    mass(new Tools(model, 'test'), b, false, 0.6, dress(b))
    const sides = model.flatMap((p) => p.faces).filter(([, ...c]) => {
      const w = c.filter((p) => p !== undefined)
      const wide = Math.max(...w.map((p) => Math.hypot(p[0] - w[0][0], p[2] - w[0][2])))
      return w.length === 4 && wide > 0.15 && wide < 0.25 && Math.max(...w.map((p) => p[1])) - Math.min(...w.map((p) => p[1])) > 4.2
    })
    return Math.floor(sides.length / 4)
  }
  // The long building beside Villa de Leon, whose roof reaches out over single corners, and a house with a gallery: under its upper
  // roofs the lidar has the ground more than a meter in. (The house that stood here before was a new one on the outline of the
  // smaller house it replaced: its walls are now laid under its own roof, and no ground was seen under that.)
  assert.equal(tall('city-64804'), 0)
  assert.equal(tall('city-72688'), 6)
  assert.equal(tall('city-149033'), 0)
})

test('no two neighbours need be alike: the houses of a street differ in their frames, doors and walls', () => {
  const homes = every.filter((b) => b.look?.use === 'house' && crownOf(b) && !b.open).slice(0, 60)
  const looks = homes.map((b) => [...new Set(fitted(b).map((f) => f[0]))].sort().join())
  assert.ok(new Set(looks).size > homes.length * 0.6, `${new Set(looks).size} kinds among ${homes.length}`)
})

test('the eight townhomes stand as one stucco row, with stoops in front and garage doors on the alley', () => {
  const ids = ['city-51680', 'city-374119', 'city-187107', 'city-388606', 'city-21645', 'city-83776', 'city-238060', 'city-244095']
  const row = ids.map((id) => every.find((b) => b.id === id)!)
  for (const b of row) {
    assert.equal(b.look?.wall, '#ccc4b6', b.id)
    assert.equal(b.look?.trim, '#f0eee9', b.id)
    assert.equal(b.look?.group, 'townhomes-1997', b.id)
    const faces = fitted(b)
    assert.ok(faces.some(([paint]) => paint === '#f0eee9' || paint === '#f4f1ea'), `${b.id}: no white trim or door`)
  }
  // Closed walls: each pair meets, where the City outlines left a gap of more than a metre.
  const gap = (a: (typeof row)[number], b: (typeof row)[number]) => {
    const ra = standing(a)[0],
      rb = standing(b)[0]
    let best = Infinity
    for (const p of ra) best = Math.min(best, toEdge(p, rb))
    for (const p of rb) best = Math.min(best, toEdge(p, ra))
    return best
  }
  for (let i = 0; i < row.length - 1; i++) assert.ok(gap(row[i], row[i + 1]) < 0.15, `${row[i].id} still stands apart from ${row[i + 1].id}`)
})

test('Villa de Leon stands on its measured walls, rose with white trim, under tile, with its tower and its court', () => {
  const b = every.find((b) => b.id === villaDeLeon)!
  const tones = dress(b)
  const [r, g, bl] = [1, 3, 5].map((i) => parseInt(tones.wall.slice(i, i + 2), 16))
  assert.ok(r > g + 20 && r > bl + 20 && r > 200, `its walls are ${tones.wall}`)
  const model: Model = []
  drawVillaDeLeon(model, 1, { wall: tones.wall, trim: tones.rim, tile: tones.slope, deck: tones.deck })
  assert.ok(model.length && model.every((p) => p.from?.confidence && p.from.source && p.from.date))
  const points = model.flatMap((p) => p.faces.flatMap(([, ...c]) => c.filter((v) => v !== undefined)))
  assert.ok(points.length > 4000)
  const highest = Math.max(...points.map((p) => p[1])) - 0.5
  assert.ok(Math.abs(highest - b.height.top) < 1.6, `drawn ${highest.toFixed(1)} m high, measured ${b.height.top}`)
  // The court is open to the sky, and planted.
  assert.ok(enclosure(crownOf(b)!.faces, standing(b), b.height.eave).length > 12)
  assert.ok(courtPlants.length > 15)
})

test('the island draws each building once, and a roof on posts has no walls', () => {
  const model: Model = []
  const list = island(model, islandBuildings, 2026, false, true)
  assert.equal(new Set(list.map((a) => a.building.id)).size, list.length)
  const open = islandBuildings.filter((b) => b.open)
  assert.ok(open.length > 100)
  for (const b of open) assert.ok(!b.look?.guess?.includes('open') && b.shape, b.id)
})

/** An ordinary house as the map draws it: its walls under its roof, then what is fitted to them. */
const whole = (b: (typeof every)[number]) => {
  const model: Model = []
  adorn(model, b, mass(new Tools(model, 'Building • ' + b.id), b, false, 0.6, dress(b)), 1)
  return model
}
const corners = ([, ...c]: Face) => c.filter((p): p is V => p !== undefined)
const ordinary = every.filter((b) => (b.look?.use === 'house' || b.look?.use === 'duplex') && !b.open && !drawn[b.id] && !('village' in b && b.village))
const middle = (list: number[]) => list.sort((p, q) => p - q)[list.length >> 1]

test('every ordinary house stands under its measured roof and by its walls, and together they stay light enough for a phone', () => {
  assert.ok(ordinary.length > 1600, `${ordinary.length} houses`)
  let sum = 0
  for (const b of ordinary) {
    const model = whole(b)
    // The walls and roofs were measured, and reach past the outline of the City's map in places: what is fitted stays by them.
    // The stairs up to a raised floor reach out furthest, 2.7 m.
    const mine = model.filter((p) => p.name.startsWith('Building')).flatMap((p) => p.faces).flatMap(corners)
    const [w, e, n, s] = [0, 2].flatMap((k) => [mine.reduce((m, p) => Math.min(m, p[k]), Infinity), mine.reduce((m, p) => Math.max(m, p[k]), -Infinity)])
    let count = 0
    for (const part of model)
      for (const face of part.faces) {
        count += face[4] ? 2 : 1
        for (const p of corners(face)) {
          assert.ok(p.every(Number.isFinite), `${b.id}: a corner that is no number`)
          // What stands on a roof was measured by itself (rooftop.ts) and may be higher than its planes.
          if (part.name.startsWith('Building') || part.name.startsWith('Dressing')) assert.ok(p[1] - datum(b) <= crest(b) + 0.05, `${b.id}: ${part.name} rises to ${(p[1] - datum(b)).toFixed(2)} of ${crest(b)}`)
          if (part.name.startsWith('Dressing')) assert.ok(p[0] > w - 3 && p[0] < e + 3 && p[2] > n - 3 && p[2] < s + 3, `${b.id}: something stands off the house`)
        }
      }
    assert.ok(count < 6500, `${b.id} takes ${count} triangles`)
    sum += count
  }
  // They were 659 each before their openings had any depth. A quarter more is what the map can carry.
  assert.ok(sum / ordinary.length <= 824, `${Math.round(sum / ordinary.length)} triangles for a house`)
})

test('an opening is cut out of its wall, no larger than it is, and never where the wall does not stand', () => {
  const t = new Tools([], 'test')
  const at = (m: number, h: number): V => new Side(t, [0, 0], [10, 0]).at(m, h) as V
  const side = new Side(t, [0, 0], [10, 0])
  t.quad('#eeeeee', at(0, 0), at(10, 0), at(10, 3), at(0, 3))
  const area = () => t.part.faces.filter(([paint]) => paint === '#eeeeee').reduce((n, face) => {
    const c = corners(face).map((p) => [street(p[0], p[2])[0], p[1]])
    return n + Math.abs(c.reduce((k, p, i) => k + p[0] * c[(i + 1) % c.length][1] - c[(i + 1) % c.length][0] * p[1], 0) / 2)
  }, 0)
  assert.ok(Math.abs(area() - 30) < 0.01, `${area()}`)
  const cuts = new Openings(t.part, '#eeeeee')
  assert.ok(cuts.cut(side, 1, 2, 1, 2.2))
  assert.ok(cuts.cut(side, 4, 5, 0, 2.1))
  assert.ok(!cuts.cut(side, 1.5, 2.5, 1, 2), 'two openings in one place')
  assert.ok(!cuts.cut(side, 7, 8, 2, 3.4), 'an opening through the roof')
  assert.ok(!cuts.cut(side, 7, 8, -1, 1), 'an opening under the foot of the wall')
  cuts.done()
  assert.ok(Math.abs(area() - (30 - 1.2 - 2.1)) < 0.02, `${area().toFixed(2)} square metres of wall are left`)
})

test('a house says how old it is: its windows have the shape of its years, and it stands as high as they asked', () => {
  const glass = new Set(Object.values(panes))
  const of = (era: string) => {
    const wide: number[] = [],
      foot: number[] = []
    for (const b of ordinary.filter((b) => b.look!.era === era && !hands[b.id]).slice(0, 80)) {
      const lights = whole(b).filter((p) => p.name.startsWith('Dressing')).flatMap((p) => p.faces).filter(([paint]) => glass.has(paint)).map(corners)
      if (!lights.length) continue
      for (const c of lights) {
        const high = Math.max(...c.map((p) => p[1])) - Math.min(...c.map((p) => p[1]))
        if (high > 0.3) wide.push(Math.max(...c.map((p) => Math.hypot(p[0] - c[0][0], p[2] - c[0][2]))) / high)
      }
      foot.push(Math.min(...lights.flat().map((p) => p[1])) - datum(b))
    }
    return { wide: middle(wide), foot: middle(foot) }
  }
  const [old, ranch, late] = ['mediterranean-1920s', 'ranch-1950s', 'contemporary-2000s'].map(of)
  assert.ok(ranch.wide > old.wide * 1.25, `the windows of a ranch are ${ranch.wide.toFixed(2)} as wide as high, those of 1926 ${old.wide.toFixed(2)}`)
  // The lowest glass is that of the doors, and so tells the floor. Since the flood maps a floor is raised.
  assert.ok(ranch.foot > 0.1 && ranch.foot < 0.5, `a ranch with its floor at ${ranch.foot.toFixed(2)}`)
  assert.ok(late.foot > ranch.foot + 0.5, `a house of the 2000s with its floor at ${late.foot.toFixed(2)}, a ranch at ${ranch.foot.toFixed(2)}`)
  const kinds = new Set(ordinary.map((b) => JSON.stringify(styleOf(b))))
  assert.ok(kinds.size >= 9, `${kinds.size} ways to build a house`)
})

test('every house a photograph shows is a model of its own', () => {
  const pictured = Object.keys({ ...north, ...south })
  assert.ok(pictured.length >= 13, `${pictured.length} houses`)
  for (const id of pictured) {
    const b = every.find((b) => b.id === id)
    assert.ok(b, `${id} is not on the map`)
    assert.ok(drawn[id], `${id} is drawn by rule`)
  }
})

test('a balcony is drawn only where one is on record or in a photograph', () => {
  const box: Parameters<typeof furnish>[2] = [[0, 0, 14, 0], [14, 0, 14, 12], [14, 12, 0, 12], [0, 12, 0, 0]].map(([a, c, d, e]) => ({ a: [a, c], b: [d, e], low: 0, high: 6.4 }))
  const without = ordinary.filter((b) => !b.look!.balconies && !hands[b.id])
  assert.ok(without.length > 1000)
  for (const b of without.filter((_, i) => i % 8 === 0)) assert.equal(furnish(new Tools([], 'test'), b, box, { wall: '#eeeeee', trim: '#ffffff', roof: '#123456', ground: 0, roofed: true }).balconies, 0, `${b.id} has a balcony that nothing shows`)
})

test('the steps at a back door end short of the pool, and no machine stands in it', () => {
  const pools = grounds.pools.map((p) => p.r)
  // Every house with a pool within a few meters of its walls.
  const beside = islandBuildings.filter((b) => {
    if (!b.look || b.open || drawn[b.id] || !crownOf(b)) return false
    const walls = b.ring.map(local)
    return pools.some((r) => walls.some(([x, z]) => Math.hypot(x - r[0] / 10, z - r[1] / 10) < 12))
  })
  basins(pools)
  const now = beside.filter((b) => treads(b).some(inBasin))
  assert.ok(beside.length > 300, `${beside.length} houses beside a pool`)
  // One house has a ledge over the shallow end.
  assert.ok(now.length < 2, `in the water: ${now.slice(0, 8).map((b) => b.id).join(', ')}`)
  basins([])
})

test('the houses round the Village, built before the pools of the island arrive, know the pools beside them', () => {
  // All that stands there is built once, for the first view.
  const first = sceneBuildings.filter((b) => !b.village && b.look && crownOf(b) && !drawn[b.id])
  basins([])
  const unknown = first.map((b) => ({ b, treads: treads(b) }))
  basins(grounds.pools.map((p) => p.r))
  const beside = unknown.filter((one) => one.treads.some(inBasin)).map(({ b }) => b)
  assert.ok(beside.length > 2, `${beside.length} houses whose steps would run into a pool`)
  basins(villagePools)
  assert.deepEqual(beside.filter((b) => treads(b).some(inBasin)).map((b) => b.id), [])
  basins([])
  assert.ok(villagePools.length < 60, `${villagePools.length} pools to load before the first view`)
  const scene = readFileSync('src/atlas/scene.ts', 'utf8')
  assert.ok(scene.indexOf('basins(villagePools)') > 0 && scene.indexOf('basins(villagePools)') < scene.indexOf('surroundMesh(true)'))
})

test('no window of an apartment house, a shop or an office is shut by its own frame or by the wall', () => {
  const some = every.filter((b) => b.look && b.look.use !== 'house' && b.area >= 45 && !drawn[b.id] && !b.open && crownOf(b) && !b.village)
  assert.ok(some.length > 200, `${some.length} buildings`)
  const less = (p: V, q: V): V => [p[0] - q[0], p[1] - q[1], p[2] - q[2]]
  const dot = (p: V, q: V) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
  const blind: string[] = []
  let panes = 0
  for (const b of some) {
    const model: Model = []
    const massing = mass(new Tools(model, 'Building • ' + b.id), b, false, 0.6, dress(b))
    adorn(model, b, massing, 1)
    const sheets = model.flatMap((part) => part.faces.flatMap(([paint, p, q, , s]) => {
      if (!s) return []
      const [u, v] = [less(q, p), less(s, p)]
      const n: V = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      const size = Math.hypot(...n)
      if (size < 0.2 || Math.abs(n[1]) > size * 0.1) return []
      return [{ glass: finishOf(part, paint) === 'glass' && part.name.startsWith('Dressing'), p, u, v, size, n: n.map((k) => k / size) as V }]
    }))
    let shut = 0,
      all = 0
    for (const g of sheets) {
      if (!g.glass) continue
      all++
      const middle: V = [0, 1, 2].map((k) => g.p[k] + (g.u[k] + g.v[k]) / 2) as V
      // Another sheet as large, a hand's breadth or two before the middle of the glass.
      if (sheets.some((o) => {
        if (o.glass || o.size < g.size || dot(o.n, g.n) < 0.99) return false
        const to = less(middle, o.p)
        const before = -dot(to, g.n)
        if (before < 0.008 || before > 0.3) return false
        const [e, f] = [dot(to, o.u) / dot(o.u, o.u), dot(to, o.v) / dot(o.v, o.v)]
        return e > 0.12 && e < 0.88 && f > 0.12 && f < 0.88
      })) shut++
    }
    panes += all
    // One has two walls a hand apart at the back, the windows of the one behind the other.
    if (shut > all * 0.2) blind.push(`${b.id} ${shut} of ${all}`)
  }
  assert.ok(panes > 3000, `${panes} panes`)
  assert.deepEqual(blind, [])
})
