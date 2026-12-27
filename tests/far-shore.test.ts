// The far shores as they are drawn: what was read of them comes with its source, none of it stands on the island, on Bayshore's
// own ground or in the ships' water, the land runs on past the chart, and a phone is asked for no more than it can carry.
// Reads data/scene/far-2026.json, and public/far.json, port.json and bridges.json, which `npm run catalog` compiles.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import * as T from 'three'
import { Outline } from '../src/atlas/bayshore'
import { blocksOf, casting, dressed, eased, faced, facesOf, housesFrom, kinds, lettersOf, linesOf, painted, plan, shadedIn, sheet, stretches, summed, toneBytes, treesOf, wallsFrom, whole, type FarData } from '../src/atlas/far-city'
import { farRings, farShore, farTone, farTop, windowOf } from '../src/atlas/far-shore'
import type { Frame } from '../src/atlas/flora'
import { portScene } from '../src/atlas/port'
import { waterLevel } from '../src/atlas/water'
import type { Bridges } from '../src/content/bridges'

type XY = [number, number]
const text = readFileSync('data/scene/far-2026.json', 'utf8')
const record = JSON.parse(text)
const packed = readFileSync('public/far.json', 'utf8')
const data = JSON.parse(packed) as FarData
const port = portScene(JSON.parse(readFileSync('public/port.json', 'utf8')))
const landing = (JSON.parse(readFileSync('public/bridges.json', 'utf8')) as Bridges).landing!
const area = (ring: XY[]) => Math.abs(ring.reduce((sum, [x, z], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * z, 0) / 2)
const middle = (ring: XY[]): XY => [ring.reduce((sum, p) => sum + p[0], 0) / ring.length, ring.reduce((sum, p) => sum + p[1], 0) / ring.length]
const blocks = blocksOf(data)
const trees = treesOf(data)
const lots = [...facesOf(data)]
// As they are drawn: where the chart's line follows a deck and not the seawall, without it (`ledge`).
const lands = farRings(port, landing).map((rings) => rings.map((ring) => ring.filter(([x, z]) => !data.ledge.some(([a, b]) => Math.hypot(a - x, b - z) < 2.5))))
const outlines = [...lands, ...data.coast.map((rings) => rings.map((ring) => plan(ring)))].map(([land, ...holes]) => ({ land: new Outline(land as XY[]), holes: holes.map((h) => new Outline(h as XY[])) }))
/** How far a place is from the far land: less than nothing on it. */
const offLand = ([x, z]: XY) => Math.min(...outlines.map(({ land, holes }) => Math.max(land.off(x, z), ...holes.map((h) => -h.off(x, z)))))

const far = farShore(port, landing, data)
let pieces = 1
while (far.city!.prepare()) pieces++
const frame = (sharp: number, across: number, tilt = 50): Frame => ({ sharp, across, deep: across, bearing: 0, tilt, fall: [-0.6, -0.6] })
const seen = () => {
  const out: T.Mesh[] = []
  far.group.traverseVisible((o) => (o as T.Mesh).isMesh && out.push(o as T.Mesh))
  return out
}
const faces = (m: T.Mesh) => ((m as T.InstancedMesh).count ?? 1) * ((m.geometry.index ?? m.geometry.getAttribute('position')).count / 3)

test('every part says where it was read, when, and how sure it is, and no person or house can be told from it', () => {
  for (const part of ['ground', 'coast', 'blocks', 'streets', 'docks', 'tanks', 'courts', 'basins', 'trees']) for (const key of ['source', 'title', 'date', 'confidence']) assert.ok(record.sources[part][key], `${part} has no ${key}`)
  assert.ok(!/google|folio|owner|\baddress\b/i.test(text))
  assert.ok(text.length < 600_000, `${text.length} bytes are committed`)
  const known: Record<string, number> = { m: 0, g: 0, s: 0, c: 0, e: 0 }
  for (const line of record.blocks as string[]) {
    assert.match(line, /^[cwr][0-9a-z]+\+? [mgsce] [0-9.]+ \S [gwph][br] [-0-9 ]+$/)
    known[line.split(' ')[1]]++
  }
  assert.equal(blocks.length, record.blocks.length)
  // Three heights in four are measured by the lidar, and what is read from nothing is said to be estimated.
  assert.ok(known.m > blocks.length * 0.75 && known.e < blocks.length * 0.08, JSON.stringify(known))
  assert.ok(record.tanks.every((t: string) => /^[wr]\d+ [mgsce] /.test(t)))
})

test('the file is fetched in the weight it was given, and unpacks to what was written', () => {
  assert.ok(gzipSync(packed).length <= 200_000, `${gzipSync(packed).length} bytes gzipped`)
  const { wide } = data
  assert.ok(wide.across <= 512 && wide.down <= 512 && sheet.cells <= 1024)
  const light = lettersOf(wide.light, wide.across * wide.down)
  assert.equal(light.length, wide.across * wide.down)
  assert.ok(Math.max(...lettersOf(wide.cast, light.length / 4)) <= wide.casts.length)
  assert.ok(light.reduce((most, v) => Math.max(most, v), 0) <= wide.steps)
  assert.equal(toneBytes(wide, new T.Color(data.plain)).length, light.length * 4)
  assert.deepEqual(summed([5, -2, 0, 4]), [5, 3, 3, 7])
  assert.deepEqual(plan([2, 1, 1, 0, 0, 3]), [[2, 1], [3, 1], [3, 4]])
  // A run of water is as many cells as it says.
  assert.deepEqual([...lettersOf('0~3~2', 5)], [1, 0, 0, 0, 3])
  // The first block of the record is the first of those of its form.
  const [, , high, , , x, z] = (record.blocks as string[]).find((b) => b.split(' ')[4][1] === 'b')!.split(' ')
  const [bx, bz] = middle(blocks[0].ring as XY[])
  assert.ok(Math.hypot(bx - +x / 2, bz - +z / 2) < 0.01 && Math.abs(blocks[0].high - +high) < 0.26)
})

test('nothing stands on the island, on the ground of the landing or in the water', () => {
  const island = [[-108, -900], [200, 200], [-300, 900], [500, 1300]] as XY[]
  const region = landing.region.map((flat) => new Outline(Array.from({ length: flat.length / 2 }, (_, i): XY => [flat[i * 2], flat[i * 2 + 1]])))
  let [wet, on] = [0, 0]
  for (const b of blocks) {
    const at = middle(b.ring as XY[])
    // The middle of a court is not of the building.
    if (offLand(at) > 2 && b.ring.every((p) => offLand(p as XY) > 0)) wet++
    if (region.some((r) => r.off(...at) < -8)) on++
    assert.ok(island.every(([x, z]) => Math.hypot(at[0] - x, at[1] - z) > 150))
    assert.ok(b.high >= 2 && b.high < 200, `${b.high} m high`)
  }
  assert.ok(wet <= 3, `${wet} buildings stand in the water`)
  assert.equal(on, 0, 'buildings on the ground that Bayshore draws')
  // A tree lies within its cell of two meters, by chance, and the river above the chart is read from a coarser photograph.
  // The few that would stand far out in a pond are left out (scripts/compile-far.mjs).
  assert.ok(trees.length <= record.trees[1].length && trees.length >= record.trees[1].length - 10, `${trees.length} of ${record.trees[1].length} trees`)
  assert.ok(trees.every(({ x, z }) => offLand([x, z]) < 6), 'a tree in the water')
  assert.ok(trees.every(({ x, z }) => region.every((r) => r.off(x, z) > -3)), 'a tree on the ground that Bayshore plants itself')
  assert.ok(trees.every((t) => t.size > 2.5 && t.size < 13 && t.tall! > 2.5 && t.tall! < 28 && data.greens.includes(t.green!)))
  // The small boats lie at Harbour Island and downtown, on the water, and off the port there are none. The script takes none for longer
  // than twenty meters; the yachts at the quay north of the island were measured by hand, the longest at 33.
  assert.ok(data.boats.length > 60 && data.boats.every(([x, z, long, wide]) => offLand([x / 2, z / 2]) > 0 && x < 2300 && long > wide && long <= (x > 400 && x < 560 && z > -3722 && z < -3380 ? 66 : 40)))
})

test('the ground is pieces with one line between two of them: none lies on another, and none in the water', () => {
  const lines = linesOf(data.lines)
  assert.equal(lines.length, data.lines.split(' ').length)
  assert.ok(lines.every((l) => l.length >= 4 && l.length % 2 === 0))
  // The first line of the record, corner by corner.
  assert.ok(Math.abs(lines[0][0]) < 9000 && Math.abs(lines[0][1]) < 9000)
  let sum = 0
  for (const { rings, near, far } of lots) {
    assert.ok(near < data.tones.length && far < data.tones.length)
    // Its holes are cut out of it, and its faces cover it, seen from above.
    const own = area(rings[0] as XY[]) - rings.slice(1).reduce((all, r) => all + area(r as XY[]), 0)
    const { corners, faces: cut } = faced(rings)
    let laid = 0
    for (let i = 0; i < cut.length; i += 3) {
      const [a, b, c] = [corners[cut[i]], corners[cut[i + 1]], corners[cut[i + 2]]]
      const twice = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])
      assert.ok(twice >= 0)
      laid += twice / 2
    }
    assert.ok(Math.abs(laid - own) < Math.max(12, own * 0.02), `${Math.round(laid)} of ${Math.round(own)} square meters at ${rings[0][0]}`)
    sum += own
  }
  // Painted into one picture they fill no cell twice: what they cover is the sum of them.
  const making = painted(lots, [], [], data.tones, data.roofs)
  let step = making.next()
  while (!step.done) step = making.next()
  const cell = (sheet.across / sheet.cells) * (sheet.down / sheet.cells)
  const covered = step.value.reduce((all, v, i) => (i % 4 === 3 ? all + v / 255 : all), 0) * cell
  assert.ok(Math.abs(covered - sum) < sum * 0.006, `${Math.round(covered)} square meters are covered by ${Math.round(sum)}`)
  // Past its edge the picture is read by its outermost cells, which are therefore empty.
  const n = sheet.cells
  for (let i = 0; i < n; i++) for (const at of [i, n + i, (n - 1) * n + i, i * n, i * n + n - 1, i * n + n - 2]) assert.equal(step.value[at * 4 + 3], 0)
  // And hardly a corner of them stands in the water, or on the ground of the landing.
  const corners = lots.flatMap(({ rings }) => rings.flat())
  assert.ok(corners.filter((p) => offLand(p as XY) > 4).length < corners.length * 0.002)
  // A square corner and a gentle bend stay as they are, a sharp one is cut, and the two ends lie where they lay.
  assert.deepEqual(eased([0, 0, 40, 0, 40, 40]), [0, 0, 40, 0, 40, 40])
  const cut = eased([0, 0, 40, 0, 70, 30, 70, 31])
  assert.deepEqual([cut.slice(0, 2), cut.slice(-2)], [[0, 0], [70, 31]])
  assert.ok(cut.length > 8 && !cut.some((v, i) => i % 2 === 0 && v === 40 && cut[i + 1] === 0))
})

test('no two kinds of building wear the same walls: a shed has no windows, a house has them in rows, a hall has tall glass', () => {
  const block = (kind: string, high: number) => ({ ring: [[0, 0], [20, 0], [20, 12], [0, 12]] as XY[], high, roof: 0, kind: kinds.indexOf(kind) })
  assert.equal(dressed(block('p', 20), 0.5), undefined)
  assert.equal(dressed(block('w', 2.5), 0.5), undefined)
  const styles = [0.1, 0.5, 0.9].map((seed) => dressed(block('w', 90), seed)!)
  assert.equal(new Set(styles.map(({ across, up }) => `${across}${up}`)).size, 3)
  assert.ok(dressed(block('g', 7), 0.5)!.across && dressed(block('h', 25), 0.5)!.up === false)
  // The most of the blocks are houses under pitched roofs, and they are as low as houses are.
  const houses = blocks.filter((b) => kinds[b.kind] === 'g')
  assert.ok(houses.length > blocks.length * 0.45)
  const high = houses.map((b) => b.high).sort((a, b) => a - b)
  assert.ok(high[high.length >> 1] > 5 && high[high.length >> 1] < 10, `the middle house is ${high[high.length >> 1]} m high`)
})

test('the skyline is there: the towers of downtown as high as they are said to be, north of the island', () => {
  const towers = blocks.filter((b) => b.high > 90)
  assert.ok(towers.length > 20)
  for (const b of towers) {
    const [x, z] = middle(b.ring as XY[])
    assert.ok(x > -900 && x < 1200 && z < -2100 && z > -3990, `${Math.round(x)},${Math.round(z)}`)
  }
  const highest = Math.max(...blocks.map((b) => b.high))
  assert.ok(highest > 165 && highest < 185, `${highest} m`)
})

test('the land runs on where the chart was cut, with no wall there, and leaves the ships their water', () => {
  const { sides, cut } = windowOf(port)
  // Past the north side and past the east, at every place the chart has land on it.
  let on = 0
  for (const rings of lands)
    for (const ring of rings)
      for (let i = 0; i < ring.length; i++) {
        const [a, b] = [ring[i], ring[(i + 1) % ring.length]]
        if (!cut(a, b) || Math.hypot(b[0] - a[0], b[1] - a[1]) < 60) continue
        const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
        const at = (share: number): XY => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]
        const [ox, oz] = [Math.abs(x - sides[0]) < 1 ? -40 : Math.abs(x - sides[1]) < 1 ? 40 : 0, Math.abs(z - sides[2]) < 1 ? -40 : Math.abs(z - sides[3]) < 1 ? 40 : 0]
        const runs = [1, 2, 3, 4, 5, 6, 7].map((k) => at(k / 8)).filter(([px, pz]) => offLand([px + ox, pz + oz]) < 0).length
        // All along the cut, but for the island that South 22nd Street crosses: by the coastline its own shore comes back over the cut there, and the land goes on under the road.
        assert.ok(runs === 7 || (runs >= 2 && Math.hypot(x - 3248, z + 768) < 5), `the land ends in a cut at ${Math.round(x)},${Math.round(z)}`)
        on++
      }
  assert.ok(on >= 4, `${on} cuts`)
  const beyond = data.coast.map(([land]) => new Outline(plan(land) as XY[]))
  for (const [x, z] of port.line) for (const [dx, dz] of [[0, 0], [-60, 0], [60, 0], [0, 60]]) assert.ok(beyond.every((l) => l.off(x + dx, z + dz) > 0), `land in the channel at ${x},${z}`)
  // The walls that are drawn stand at water, or where the landing's own ground does not begin.
  const walls = (far.group as T.Mesh).geometry.getAttribute('position')
  for (let i = 0; i < walls.count; i += 3) {
    const at = [0, 1, 2].map((k): XY => [walls.getX(i + k), walls.getZ(i + k)])
    const ends = at.filter((p, k) => !k || Math.hypot(p[0] - at[0][0], p[1] - at[0][1]) > 0.5)
    if (ends.length > 1) assert.ok(!cut(ends[0], ends[1]), `a wall along the edge of the chart at ${at[0]}`)
  }
  // Without the file the shores are as they were.
  const plain = farShore(port, landing)
  assert.equal(plain.city, undefined)
  assert.ok((plain.group as T.Mesh).geometry.getAttribute('position').count > walls.count)
})

test('the far ground meets the ground of Bayshore in one tone, and a bridge leaves room for a boat under it', () => {
  assert.equal(data.plain, farTone.land)
  const roads = [...stretches(data, farTop)]
  const level = roads.filter((r) => !r.side)
  assert.ok(level.length > 2500)
  assert.ok(level.every(({ tone }) => tone < data.ribbons.length))
  for (const { corners } of roads) assert.ok(corners.flat().every(Number.isFinite))
  // What faces the sky is drawn from above.
  const under = level.filter(({ corners: [a, b, c] }) => (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0)
  assert.ok(under.length < level.length * 0.02, `${under.length} stretches of ${level.length} are turned over`)
  const over = level.flatMap((r) => r.corners).filter((p) => p[1] > farTop + 0.2)
  assert.ok(over.length && Math.max(...over.map((p) => p[1])) - 1.1 > waterLevel + 2.5)
})

test('the city is made in pieces, one draw for all of it over the whole island, and none where it is out of sight', () => {
  assert.ok(pieces > 12, `${pieces} pieces`)
  // The faces of the ground came with the pieces, where one small picture of its tones was: they are flat, and in squares as the rest.
  assert.ok(far.triangles < 180_000, `${far.triangles} triangles in all`)
  const from = new T.Vector3(0, 0, -300)
  far.city!.detail(frame(0.15, 2700), from)
  const wide = seen()
  // The walls at the water, the land, and the city in one.
  assert.equal(wide.length, 3)
  assert.ok(faces(wide[2]) < 20_000, `${faces(wide[2])} triangles of the city over the whole island`)
  assert.equal(far.city!.greens(frame(0.15, 2700), from).length, 0)
  far.city!.detail(frame(housesFrom * 3, 600), new T.Vector3(0, 0, -2600))
  const near = seen()
  assert.ok(near.length > 5 && near.length < 13, `${near.length} draws beside downtown`)
  // The trees are drawn as the island's are, in groups, and those out of the view are not.
  const wood = far.city!.greens(frame(housesFrom * 3, 600), new T.Vector3(-1500, 0, -1700))
  for (const green of wood) green.detail(false, new T.Vector3(-1500, 0, -1700), 600, true, frame(housesFrom * 3, 600))
  const leaves = seen().filter((m) => m.parent?.name === 'far trees')
  assert.ok(wood.length > 1 && wood.length < 8, `${wood.length} groups of trees over Hyde Park`)
  assert.ok(leaves.length > 1 && leaves.length < 30, `${leaves.length} draws of trees over Hyde Park`)
  assert.equal(far.city!.greens(frame(3, 110, 30), new T.Vector3(-100, 0, 300)).length, 0)
  // The opening view, a third of a pixel to the meter: every roof, and no wall of a low house, no piece of the ground but the streets and no shadow of a crown. Nearer, all of it again.
  const drawn = (sharp: number) => {
    const view = frame(sharp, 1400)
    far.city!.detail(view, from)
    for (const green of far.city!.greens(view, from)) green.detail(false, from, 1400, true, view)
    const all = seen()
    const crowns = all.filter((m) => m.parent?.name === 'far trees')
    return { faces: all.filter((m) => m.parent?.name !== 'far trees').reduce((n, m) => n + Math.min(m.geometry.drawRange.count, m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3, 0), shades: crowns.filter((m) => m.castShadow).length, crowns: crowns.length }
  }
  const [before, middle, opening, after] = [wallsFrom * 1.2, wallsFrom * 0.9, shadedIn * 0.85, wallsFrom * 1.2].map(drawn)
  assert.ok(middle.faces < before.faces * 0.6, `${middle.faces} of ${before.faces} triangles a little nearer than the opening view`)
  assert.ok(middle.crowns > 0 && middle.shades === 0 && after.shades > 0)
  // And there no rail and no crown, which is in the picture of the ground.
  const rails = [...stretches(data, farTop)].filter((r) => r.rail).length
  assert.ok(opening.faces < middle.faces && opening.faces >= middle.faces - rails * 2, `${opening.faces} of ${middle.faces} triangles in the opening view`)
  assert.equal(opening.crowns, 0)
  assert.equal(after.faces, before.faces)
  far.city!.greens(frame(3, 110, 30), new T.Vector3(-100, 0, 300))
  // The middle of the island, close to.
  far.city!.detail(frame(3, 110, 30), new T.Vector3(-100, 0, 300))
  assert.equal(seen().length, 2)
  // On the street, what the haze lets through and no more.
  far.city!.detail(undefined, new T.Vector3(-100, 1.7, 300), 300)
  assert.equal(seen().length, 2)
  assert.ok(casting < whole.high)
  far.dispose()
})

test('a boat lies beside its dock and not on it, and a tree on the bank and not in the pond', () => {
  const docks = data.docks.map((flat) => plan(flat, 2))
  for (const [x, z, long, wide, turn] of data.boats) {
    const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
    for (const line of docks)
      for (let i = 0; i + 1 < line.length; i++) {
        const run = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1])
        let on = 0
        for (let k = 0; k < 100; k++) {
          const [dx, dz] = [0, 1].map((n) => line[i][n] + ((line[i + 1][n] - line[i][n]) * k) / 100 - (n ? z : x) / 2)
          if (Math.abs(dx * c + dz * s) < long / 4 - 0.3 && Math.abs(dz * c - dx * s) < wide / 4 - 0.3) on += run / 100
        }
        assert.ok(on < 0.5, `a dock runs ${on.toFixed(1)} m through the boat at ${x / 2}, ${z / 2}`)
      }
  }
  const ponds = lots.filter((_, i) => data.ground[i][0] === 'w').map(({ rings: [out, ...isles] }) => ({ out: new Outline(out as XY[]), isles: isles.map((r) => new Outline(r as XY[])) }))
  assert.ok(ponds.length > 40)
  // By how much a tree may stand out over the edge: it lies by chance within a cell two meters wide, and the corners of the edge are rounded.
  for (const { x, z } of trees) for (const { out, isles } of ponds) assert.ok(Math.max(out.off(x, z), ...isles.map((r) => -r.off(x, z))) > -1.6, `a tree in the pond at ${Math.round(x)}, ${Math.round(z)}`)
  // What was traced by hand is there, each with where it is from, and nothing of the script's beside it.
  const { far, sources } = JSON.parse(readFileSync('data/scene/places/last-south.json', 'utf8')) as { far: Record<'instead' | 'ponds' | 'docks' | 'boats', { id: string; source: string; date: string; confidence: string }[]>; sources: object }
  const rows = [...far.instead, ...far.ponds, ...far.docks, ...far.boats]
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length)
  for (const row of rows) assert.ok(row.source in sources && row.date && ['measured', 'interpreted', 'estimated'].includes(row.confidence), row.id)
  const quay = data.boats.filter(([x, z]) => x > 400 && x < 560 && z > -3722 && z < -3380)
  assert.equal(quay.length, far.boats.length)
})
