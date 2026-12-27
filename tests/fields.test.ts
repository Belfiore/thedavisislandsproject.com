import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as T from 'three'
import { clusters, drawnIn, fields, groundsOf, lampedBoxes, lampsOut, lampsOver, level, lightMap, litAt, mown, stand, Turf, type Fields, type Thing } from '@/atlas/fields'
import { Panels } from '@/atlas/fences'
import { local, type AtlasData, type Point } from '@/atlas/geo'
import { area, Sheet, type XY } from '@/atlas/sheet'
import { slight, widthOf } from '@/atlas/patches'
import { thicket } from '@/atlas/shore'
import { courtLines, waterfront } from '@/atlas/waterfront'
import { courts } from '@/content/landmarks'

const read = <A,>(file: string) => JSON.parse(readFileSync(file, 'utf8')) as A
const data = read<Fields & { period: string; sources: Record<string, { title?: string; date?: string; rights?: string }>; places: Record<string, { osm?: number | number[] }> }>('data/scene/fields-2026.json')
const place = read<{ period: string; grounds: { areas: { ring: Point[] }[]; misread: { id: string }[]; barriers: { id: string; kind: string; height: number; middle?: number; line: Point[] }[] } }>('data/scene/places/fields.json')
const atlas = read<AtlasData>('public/atlas.json')
type Barrier = { id: string; kind: string; line: Point[] }
const fences = read<{ barriers: Barrier[] }>('data/scene/barriers-2026.json').barriers
const at = (p: Point) => local(p) as XY
const far = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1])
const inside = ([x, z]: XY, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]]
    if (a[1] > z !== b[1] > z && x < a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) hit = !hit
  }
  return hit
}
const middle = (ring: XY[]): XY => ring.reduce<XY>((n, p) => [n[0] + p[0] / ring.length, n[1] + p[1] / ring.length], [0, 0])
const ringOf = (id: string) => data.grounds.find((g) => g.id === id)!.ring.map(at)
const thing = (id: string) => data.things.find((t) => t.id === id)!
const light = (hex: string) => parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11
const redder = (hex: string) => parseInt(hex.slice(1, 3), 16) - parseInt(hex.slice(5, 7), 16)
/** The faces of a thing by itself. */
function made(t: Thing) {
  const kit = { frame: new Sheet(), panels: new Panels() }
  stand(kit, t)
  const box = new T.Box3()
  let count = 0
  for (const g of [kit.frame.geometry(), kit.panels.geometry()]) {
    const p = g.getAttribute('position') as T.BufferAttribute | undefined
    if (!p?.count) continue
    box.union(new T.Box3().setFromBufferAttribute(p))
    count += p.count / 3
  }
  return { count, box }
}

test('every row says where it was read, when and how surely, and is of today', () => {
  assert.equal(data.period, 'present')
  assert.equal(place.period, 'present')
  const ids = new Set<string>()
  for (const row of [...data.grounds, ...data.lines, ...data.things]) {
    assert.ok(!ids.has(row.id), `${row.id} is there twice`)
    ids.add(row.id)
    assert.ok(row.source in data.sources, `${row.id}: ${row.source}`)
    assert.match(row.date, /^20(23|25)/)
    assert.ok(['measured', 'interpreted', 'estimated'].includes(row.confidence), row.id)
    assert.ok(row.place in data.places, row.id)
    assert.ok(Object.values(clusters).flat().includes(row.place), `${row.place} is drawn`)
  }
  for (const [id, s] of Object.entries(data.sources)) assert.ok(s.title && s.date && s.rights, `${id} states no title, date or rights`)
  // Nothing in it names an owner, a folio or an address, or writes a word on a sign that no source shows.
  assert.doesNotMatch(JSON.stringify(data), /owner|folio|\bLLC\b|\bAve\b|\bSt\b \d/i)
})

test('the pitches and the playground that are mapped are all here', () => {
  const mapped = new Set(Object.values(data.places).flatMap((p) => p.osm ?? []))
  for (const id of courts) assert.ok(mapped.has(id), `court ${id}`)
  for (const id of [541414674, 541414676, 541414679, 541414682, 541414684, 563734930]) assert.ok(mapped.has(id), `pitch ${id}`)
})

test('eight clay courts, gray and green, each inside its fence with its net across its middle', () => {
  const lined = data.grounds.filter((g) => g.kind === 'lines')
  const pads = data.grounds.filter((g) => g.kind === 'court')
  const nets = fences.filter((b) => b.kind === 'net' && b.id.startsWith('bar-2')).map((b) => b.line.map(at))
  assert.equal(lined.length, 8)
  assert.equal(nets.length, 8)
  assert.equal(pads.length, 4)
  for (const pad of pads) assert.ok(Math.abs(redder(pad.color)) < 26 && light(pad.color) > 130, `${pad.id} is clay of a gray green, not ${pad.color}`)
  const mapped = atlas.areas.filter((a) => courts.has(a.id)).map((a) => middle(a.p.map(at).slice(0, -1)))
  for (const court of lined) {
    const ring = court.ring.map(at)
    const sides = [far(ring[0], ring[1]), far(ring[1], ring[2])].sort((a, b) => b - a)
    // A court is 78 by 36 feet.
    assert.ok(Math.abs(sides[0] - 23.77) < 0.1 && Math.abs(sides[1] - 10.97) < 0.1, `${court.id}: ${sides}`)
    assert.ok(pads.some((p) => ring.every((c) => inside(c, p.ring.map(at)))), `${court.id} lies on its clay`)
    const m = middle(ring)
    assert.ok(nets.some((n) => far(middle([n[0], n.at(-1)!]), m) < 0.45), `${court.id} has its net across its middle`)
    assert.ok(mapped.some((c) => far(c, m) < 1.2), `${court.id} is where the map has a court`)
    assert.equal(courtLines([...ring, ring[0]]).filter((l) => !l.net).length, 9)
  }
  // The clay runs on behind the baselines, as the run-off of a court does.
  for (const court of lined) {
    const ring = court.ring.map(at)
    const pad = pads.find((p) => inside(middle(ring), p.ring.map(at)))!.ring.map(at)
    for (const [a, b] of [[ring[0], ring[1]], [ring[1], ring[0]], [ring[2], ring[3]], [ring[3], ring[2]]]) {
      const l = far(a, b)
      assert.ok(inside([b[0] + ((b[0] - a[0]) / l) * 3, b[1] + ((b[1] - a[1]) / l) * 3], pad), `${court.id} has three metres of clay behind its line`)
    }
  }
})

test('the courts are not painted twice: the map of today asks the waterfront for none, and the storm replay still has them', () => {
  assert.equal(waterfront(atlas).plan.courtLines, 80)
  assert.match(readFileSync('src/atlas/scene.ts', 'utf8'), /waterfront\([^\n]*, false\)/)
  const y = waterfront(atlas, false).paint.geometry.getAttribute('position')
  const pads = data.grounds.filter((g) => g.kind === 'court').map((g) => g.ring.map(at))
  for (let i = 0; i < y.count; i++) assert.ok(!pads.some((p) => inside([y.getX(i), y.getZ(i)], p)))
})

test('the lamps of the courts stand as the survey counted them, clear of the lines', () => {
  const lamps = data.things.filter((t) => t.kind === 'lamp')
  assert.equal(lamps.filter((t) => t.heads === 4).length, 8)
  assert.equal(lamps.filter((t) => t.heads === 2).length, 16)
  const lined = data.grounds.filter((g) => g.kind === 'lines').map((g) => g.ring.map(at))
  for (const l of lamps) assert.ok(!lined.some((r) => inside(at(l.at!), r)), `${l.id} stands on a court`)
  for (const l of lamps) {
    const { box } = made(l)
    assert.ok(Math.abs(box.max.y - 0.5 - (l.high as number)) < 0.2, `${l.id}: ${box.max.y}`)
  }
})

test('each ball field has its bases sixty feet apart on orange clay, its grass and its foul lines', () => {
  const foot = 0.3048
  for (const name of ['softball', 'middle', 'main']) {
    const [home, first, second, third] = ['plate', 'first', 'second', 'third'].map((n) => at(thing(`fld-${name}-${n}`).at!))
    for (const [a, b] of [[home, first], [first, second], [second, third], [third, home]]) assert.ok(Math.abs(far(a, b) - 60 * foot) < 1, `${name}: ${far(a, b).toFixed(1)} m between bases`)
    const clay = data.grounds.find((g) => g.id === `fld-${name}-clay`)!
    assert.ok(redder(clay.color) > 55, `${name}: ${clay.color} is clay`)
    for (const p of [home, first, second, third]) assert.ok(inside(p, clay.ring.map(at)), `${name}: a base lies on its clay`)
  }
  // The softball infield is bare; the two others have a diamond of grass inside the bases, with the mound in it.
  const shows = (p: XY) => data.grounds.filter((g) => ['grass', 'clay'].includes(g.kind) && inside(p, g.ring.map(at))).at(-1)?.kind
  assert.equal(shows([404, -812]), 'clay')
  for (const [name, spot] of [['middle', [466, -780]], ['main', [499, -701]]] as [string, XY][]) assert.equal(shows(spot), 'grass', `${name} has a diamond of grass`)
  for (const name of ['middle', 'main']) assert.equal(shows(at(thing(`fld-${name}-rubber`).at!)), 'clay', `${name}: the pitcher stands on clay`)
  // The large field: an infield of clay about 38 metres across, and a strip of clay before its outfield fence.
  const main = data.grounds.find((g) => g.id === 'fld-main-grass')!.ring.map(at)
  const arc = main.filter(([x, z]) => z > -727 && z < -698 && x > 490 && x < 527)
  assert.ok(Math.max(...arc.map((p) => p[0])) - 488 > 36, 'the arc reaches past second base')
  assert.equal(shows([500, -760.2]), 'clay')
  assert.equal(shows([510, -745]), 'grass')
})

test('the basketball court is pale concrete with its keys, its arcs and two hoops at their height', () => {
  assert.ok(light(data.grounds.find((g) => g.id === 'fld-basketball-slab')!.color) > 170)
  const slab = ringOf('fld-basketball-slab')
  const lines = data.lines.filter((l) => l.place === 'basketball')
  for (const part of ['key', 'circle', 'arc']) assert.equal(lines.filter((l) => l.id.includes(part)).length, 2, part)
  for (const l of lines) for (const p of l.line) assert.ok(inside(at(p), slab), `${l.id} leaves the slab`)
  const hoops = data.things.filter((t) => t.kind === 'hoop')
  assert.equal(hoops.length, 2)
  for (const h of hoops) assert.equal(h.high, 3.05)
  // Seen from one hoop the other lies straight ahead.
  const [a, b] = hoops.map((h) => at(h.at!))
  const f = (hoops[0].faces! * Math.PI) / 180
  const l = far(a, b)
  assert.ok((Math.sin(f) * (b[0] - a[0]) - Math.cos(f) * (b[1] - a[1])) / l > 0.999)
})

test('nothing stands where it cannot: seats, masts and hoops are off the play, and no part hangs under the lawn', () => {
  const play = ['fld-softball-clay', 'fld-softball-grass', 'fld-middle-clay', 'fld-main-clay'].map(ringOf)
  for (const t of data.things.filter((t) => ['bleacher', 'mast', 'board', 'roof'].includes(t.kind))) {
    const p = t.at ? at(t.at) : middle(t.ring!.map(at))
    // A mast stands at the fence, and the lidar has both to a hand or two.
    for (const r of play) assert.ok(!inside(p, drawnIn(r, 0.6)), `${t.id} stands on a field`)
  }
  for (const t of data.things) {
    const { count, box } = made(t)
    assert.ok(count > 0, `${t.id} is drawn`)
    assert.ok(box.min.y > 0.45, `${t.id} hangs at ${box.min.y}`)
    assert.ok(box.max.y < 30.5, t.id)
    assert.ok(Number.isFinite(box.min.x + box.max.x + box.min.z + box.max.z), t.id)
  }
})

test('a bench under a roof runs along that roof, and the seats look at their field', () => {
  type Roofed = { id: string; footprint: { ring: Point[] } }
  const roofs = [...read<{ buildings: Roofed[] }>('data/scene/outbuildings-2026.json').buildings.map((b) => b.footprint.ring.map(at)), ...data.things.filter((t) => t.kind === 'roof').map((t) => t.ring!.map(at))]
  let under = 0
  for (const bench of data.things.filter((t) => t.kind === 'bench')) {
    const roof = roofs.find((r) => inside(at(bench.at!), r))
    if (!roof || bench.back) continue
    const [a, b] = roof.slice(0, -1).map((p, i): [XY, XY] => [p, roof[i + 1]]).sort((p, q) => far(...q) - far(...p))[0]
    const side = (Math.atan2(b[0] - a[0], a[1] - b[1]) * 180) / Math.PI
    // Its long side lies across the way it looks. How far that is from the side of the roof, in degrees either way.
    const off = Math.abs(((((bench.faces! + 90 - side) % 180) + 270) % 180) - 90)
    assert.ok(off < 12, `${bench.id} lies ${off.toFixed(0)} degrees across its roof`)
    under++
  }
  assert.ok(under >= 7, `${under} benches under a roof`)
  for (const t of data.things.filter((t) => t.kind === 'bleacher')) {
    const [m, home] = [at(t.at!), at(thing(`fld-${t.place}-plate`).at!)]
    const f = (t.faces! * Math.PI) / 180
    assert.ok(Math.sin(f) * (home[0] - m[0]) - Math.cos(f) * (home[1] - m[1]) > 0, `${t.id} has its back to the plate`)
  }
  assert.equal(data.things.filter((t) => t.kind === 'picnic').length, 8)
})

test('the roofs over the players have the colors the aerial shows, and each says what it was read from', () => {
  const looks = read<{ looks: { buildings: Record<string, { roof: { value: string; source: string; confidence: string } }> } }>('data/scene/places/fields.json').looks.buildings
  for (const [id, { roof }] of Object.entries(looks)) {
    assert.match(roof.value, /^#[0-9a-f]{6}$/, id)
    assert.equal(roof.source, 'county-aerial-2023', id)
    assert.notEqual(roof.confidence, 'measured', id)
  }
  // Slate gray at the middle and the small field, black behind the plate of the large one: none is the white of a new roof.
  for (const id of ['out-457--797', 'out-498--766', 'out-507--764']) assert.ok(light(looks[id].roof.value) < 115 && Math.abs(redder(looks[id].roof.value)) < 12, id)
  assert.ok(light(looks['city-166383'].roof.value) < 60)
})

test('the ground lies in one level but for its two mounds, faces up, and its edges give way softly', () => {
  const mounds = data.grounds.filter((g) => g.rise).map((g) => at(g.rise!.at))
  assert.equal(mounds.length, 2)
  for (const places of Object.values(clusters)) {
    const g = groundsOf(data, places).geometry()
    const p = g.getAttribute('position'),
      c = g.getAttribute('color')
    if (!p.count) continue
    assert.equal(c.itemSize, 4)
    let soft = 0,
      top = 0
    for (let i = 0; i < p.count; i += 3) {
      const three = [0, 1, 2].map((k): XY => [p.getX(i + k), p.getZ(i + k)])
      assert.ok(area(three) < 0, 'a face looks down')
      for (let k = 0; k < 3; k++) {
        const over = p.getY(i + k) - level
        // Only the two mounds rise, and by no more than the lidar has them.
        if (!mounds.some((m) => far([p.getX(i + k), p.getZ(i + k)], m) < 4.4)) assert.ok(Math.abs(over) < 1e-5)
        else assert.ok(over > -1e-5 && over < 0.221)
        top = Math.max(top, over)
        if (c.getW(i + k) === 0) soft++
      }
    }
    assert.ok(soft > 0)
    assert.ok(places.includes('main') ? top > 0.2 : top < 1e-5, `the mound is ${top} meters high`)
  }
})

test('a line is drawn to its corners, closed where it closes, and wide enough for a far view to hold it', () => {
  const turf = new Turf()
  turf.line([[0, 0], [10, 0], [10, 5], [0, 5], [0, 0]], 0.06, '#ffffff')
  const xs = turf.places.filter((_, i) => i % 3 === 0),
    zs = turf.places.filter((_, i) => i % 3 === 2)
  assert.equal(turf.places.length / 9, 8)
  assert.ok(Math.abs(Math.max(...xs) - 10.25) < 1e-3 && Math.abs(Math.min(...zs) + 0.25) < 1e-3)
  for (let i = 0; i < turf.lays.length; i += 4) assert.equal(turf.lays[i], 7)
})

test('the areas leave out what the survey took for paving on the fields, and the tall screen has its height', () => {
  const spots: XY[] = [[405, -825], [469, -784], [475, -777], [505, -705], [482, -824], [223, -1321], [286, -1230], [512, -775], [474, -725]]
  for (const s of spots) assert.ok(place.grounds.areas.some((a) => inside(s, a.ring.map(at))), `nothing covers ${s}`)
  // The parking lot beside the court and the street stay the survey's.
  for (const s of [[462, -808], [405, -782], [545, -690], [245, -1290]] as XY[]) assert.ok(!place.grounds.areas.some((a) => inside(s, a.ring.map(at))), `${s} is no field`)
  const tall = place.grounds.barriers.find((b) => b.id === 'bar-4943--7583')!
  assert.equal(tall.height, 6.2)
  assert.ok(far(at(tall.line[0]), at(thing('fld-main-foul-pole').at!)) < 1, 'it begins at the foul pole')
})

test('far off it is a few sheets of ground and nothing that stands, and it never costs a close view much', () => {
  const all = fields(() => {}, data)
  const drawn = () => {
    let [triangles, draws] = [0, 0]
    all.group.traverseVisible((o) => {
      if (!(o instanceof T.Mesh)) return
      const n = Math.min(o.geometry.drawRange.count, (o.geometry.index ?? o.geometry.getAttribute('position')).count) / 3
      if (n) [triangles, draws] = [triangles + n, draws + 1]
    })
    return { triangles, draws }
  }
  all.detail(0.2)
  // One to a place, so that a view of one draws no other.
  assert.ok(drawn().draws <= 8, `${drawn().draws} sheets from afar`)
  all.detail(1.2)
  const some = drawn().triangles
  all.detail(24)
  assert.ok(some < drawn().triangles)
  assert.ok(drawn().triangles < 60_000, `${drawn().triangles} triangles for all of it at once`)
  assert.equal(all.detail(24), false)
  assert.ok(all.casting.length > 0)
  for (const m of all.group.children) assert.ok(!(m instanceof T.Mesh) || m.renderOrder < 0.5, 'the ground is drawn before the water')
  all.dispose()
})

test('no outline of the ground crosses itself, so that none is torn into wedges', () => {
  const side = (a: XY, b: XY, c: XY) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  for (const g of data.grounds) {
    const r = g.ring.map(at)
    for (let i = 0; i < r.length; i++)
      for (let j = i + 2; j < r.length; j++) {
        if (i === 0 && j === r.length - 1) continue
        const [a, b, c, d] = [r[i], r[i + 1], r[j], r[(j + 1) % r.length]]
        assert.ok(!(side(a, b, c) * side(a, b, d) < -1e-6 && side(c, d, a) * side(c, d, b) < -1e-6), `${g.id} crosses itself at ${a.map((v) => v.toFixed(1))}`)
      }
  }
})

test('behind the plate of the middle field stands its backstop, as high as the lidar has it, and a screen on wheels', () => {
  const stop = place.grounds.barriers.find((b) => b.id === 'bar-4526--7893')!
  assert.equal(stop.kind, 'backstop')
  assert.equal(stop.height, 6)
  const [home, mound] = [at(thing('fld-middle-plate').at!), at(thing('fld-middle-rubber').at!)]
  for (const p of stop.line.map(at)) assert.ok(far(p, home) < 10, `${far(p, home).toFixed(1)} m from the plate`)
  const m = middle(stop.line.map(at))
  assert.ok((m[0] - home[0]) * (mound[0] - home[0]) + (m[1] - home[1]) * (mound[1] - home[1]) < 0, 'it stands behind the plate')
  assert.equal(data.things.filter((t) => t.kind === 'screen' && t.whole).length, 2)
})

test('the house behind the plate of the large field is the scorers building and not a home', () => {
  const looks = read<{ looks: { buildings: Record<string, { use?: { value: string; confidence: string } }> } }>('data/scene/places/fields.json').looks.buildings
  assert.equal(looks['city-166383'].use?.value, 'outbuilding')
  // The long opening of its upper floor looks over the plate to the mound.
  const booth = thing('fld-main-booth')
  const [b, mound] = [at(booth.at!), at(thing('fld-main-rubber').at!)]
  const f = (booth.faces! * Math.PI) / 180
  assert.ok((Math.sin(f) * (mound[0] - b[0]) - Math.cos(f) * (mound[1] - b[1])) / far(b, mound) > 0.97)
  assert.equal(booth.confidence, 'estimated')
})

test('north of the first court a round of concrete holds nine beds like a flower, in the lawn the survey had there', () => {
  const [round, ...cells] = ['fld-flower', ...data.grounds.filter((g) => /^fld-flower-(cell|petal|bed)/.test(g.id)).map((g) => g.id)].map(ringOf)
  assert.equal(cells.length, 9)
  const m = middle(round)
  for (const p of round) assert.ok(Math.abs(far(p, m) - 4.24) < 0.05)
  for (const c of cells) for (const p of c) assert.ok(far(p, m) < 4.2, 'a bed lies in the round')
  // The two boughs of the elm beside it that were read as trees of their own are none.
  for (const id of ['tre-2012--13923', 'tre-2017--13971']) assert.ok(place.grounds.misread.some((r) => r.id === id), id)
})

test('the clipped hedge along the walk by the tennis courts is a hedge, and the lawn behind it is mown', () => {
  const rows = place.grounds.barriers.filter((b) => b.kind === 'hedge')
  assert.equal(rows.length, 9)
  for (const row of rows) {
    assert.ok(row.height >= 1.4 && row.height <= 1.7, `${row.id}: ${row.height}`)
    for (const p of row.line.map(at)) assert.ok(mown(p[0] + 0.6, p[1] + 0.3), `${row.id} stands beside the lawn`)
  }
  // The lidar's low clumps there would come up through the grass as mangroves.
  const all = thicket()
  assert.ok(all.filter((p) => mown(p.x, p.z)).length > 50)
  assert.ok(all.filter((p) => !mown(p.x, p.z)).length > all.length * 0.9, 'the shore keeps its own')
  assert.match(readFileSync('src/atlas/scene.ts', 'utf8'), /thicket\(\)\.filter\(\(\{ x, z \}\) => !mown\(x, z\)\)/)
})

test('what is woven is seen through: the curtain across the cages hangs in folds and lets the ground show', () => {
  const kit = { frame: new Sheet(), panels: new Panels() }
  const curtain = data.things.find((t) => t.kind === 'curtain')!
  stand(kit, curtain)
  const g = kit.panels.geometry()
  assert.ok(g.getAttribute('position').count > 0, 'it is a sheet of netting')
  // The sheets of netting are drawn by the material of the fences, and what is solid is only what it hangs by.
  const p = kit.frame.geometry().getAttribute('position')
  for (let i = 0; i < p.count / 3; i++) assert.ok(widthOf(p.array, i) < 0.12, 'a solid part of the curtain is a rope or a rod')
  // The round trampoline has its net on eight posts.
  const nets = { frame: new Sheet(), panels: new Panels() }
  const ring = data.things.find((t) => t.kind === 'trampoline' && t.top)!
  stand(nets, ring)
  assert.ok(nets.panels.geometry().getAttribute('position').count > 0)
  assert.ok(Math.abs(made(ring).box.max.y - 0.5 - (ring.top as number)) < 0.2)
})

test('the scoreboards show their windows to the plate and no word that no source has', () => {
  const boards = data.things.filter((t) => t.kind === 'board')
  assert.ok(boards.length >= 2)
  for (const b of boards) {
    assert.ok(!('words' in b) && !('text' in b), b.id)
    const [p, home] = [middle(b.ring!.map(at)), at(thing(`fld-${b.place}-plate`).at!)]
    const f = (b.faces! * Math.PI) / 180
    assert.ok(Math.sin(f) * (home[0] - p[0]) - Math.cos(f) * (home[1] - p[1]) > 0, `${b.id} shows its back to the plate`)
    // More than a slab on two posts: a frame and the windows of its numbers.
    assert.ok(made(b).count > 60, `${b.id}: ${made(b).count} faces`)
  }
})

test('the red mats lie along the top of the wall of the softball field', () => {
  const mats = data.things.filter((t) => t.kind === 'roll')
  assert.equal(mats.length, 5)
  assert.equal(mats.filter((t) => redder(t.color!) > 60).length, 4, 'four are red')
  assert.equal(mats.filter((t) => redder(t.color!) < 0).length, 1, 'and one is blue')
  for (const m of mats) assert.ok((m.low as number) > 2.5 && (m.high as number) < 3.5, m.id)
})

test('a pole throws a shadow although it is thinner than what the shadows leave out, and is not drawn twice for it', () => {
  const all = fields(() => {}, data)
  all.detail(24)
  const slim = all.group.children.flatMap((o) => o.children).concat(all.group.children).filter((o): o is T.Mesh => o instanceof T.Mesh && /shadows of poles/.test(o.name))
  assert.ok(slim.length >= 3, `${slim.length} clusters have poles`)
  for (const m of slim) {
    const p = m.geometry.getAttribute('position')
    assert.equal(m.geometry.drawRange.count, 0, `${m.name} is drawn`)
    const pass = [undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined] as unknown as Parameters<T.Object3D['onBeforeShadow']>
    m.onBeforeShadow(...pass)
    assert.equal(m.geometry.drawRange.count, p.count, `${m.name} is whole in the shadows`)
    m.onAfterShadow(...pass)
    assert.equal(m.geometry.drawRange.count, 0)
    // The rest of what stands leaves everything under this width out of its shadows, and the poles are under it.
    let thin = 0
    for (let i = 0; i < p.count / 3; i++) if (widthOf(p.array, i) < slight) thin++
    assert.ok(thin > 0, `${m.name}: ${thin} thin faces`)
  }
  // Under each lamp of the courts, from the ground to its heads.
  const lamp = data.things.find((t) => t.kind === 'lamp' && t.heads === 4)!
  const [x, z] = at(lamp.at!)
  const over = slim.some((m) => {
    const p = m.geometry.getAttribute('position')
    const ys = Array.from({ length: p.count }, (_, i) => i).filter((i) => Math.hypot(p.getX(i) - x, p.getZ(i) - z) < 0.4).map((i) => p.getY(i))
    return ys.length > 0 && Math.min(...ys) < 0.7 && Math.max(...ys) > (lamp.high as number) - 0.5
  })
  assert.ok(over, `${lamp.id} has a shadow from its foot to its head`)
  all.dispose()
})

test('the lamps light the fields and the courts from dusk to ten, and nothing by day or beside them', () => {
  const lamps = lampsOver(data.things)
  const heads = data.things.filter((t) => t.kind === 'lamp' || t.kind === 'mast').reduce((n, t) => n + (t.heads ?? 4), 0)
  assert.equal(lamps.length, heads)
  for (const court of data.grounds.filter((g) => g.kind === 'lines')) for (const p of [middle(court.ring.map(at)), ...court.ring.map(at)]) assert.ok(litAt(lamps, ...p) > 0.4, `${court.id}: ${litAt(lamps, ...p).toFixed(2)}`)
  for (const name of ['softball', 'middle', 'main']) for (const n of ['plate', 'first', 'second', 'third']) assert.ok(litAt(lamps, ...at(thing(`fld-${name}-${n}`).at!)) > 0.4, `${name} ${n}`)
  for (const p of [[120, -1290], [330, -700], [22, -1530]] as XY[]) assert.ok(litAt(lamps, ...p) < 0.02, `${p} is dark`)
  const picture = lightMap(lamps)
  assert.equal(picture.length, 128 * 64)
  // Both halves of the picture reach over all the ground that is lit.
  for (const g of data.grounds.filter((g) => ['court', 'clay', 'grass'].includes(g.kind) && /tennis-pad|softball-|middle-|main-/.test(g.id))) for (const [x, z] of g.ring.map(at)) assert.ok(lampedBoxes.some(([a, b, w, d]) => x > a && x < a + w && z > b && z < b + d), g.id)

  const all = fields(() => {}, data)
  all.detail(24)
  const lit = () => all.group.children.filter((o) => /Lamps of|Light beside|What stands in the light/.test(o.name) && o.visible).length
  const count = all.group.children.length
  all.glow(0, Date.parse('2026-12-19T17:00:00Z'))
  assert.equal(all.group.children.length, count, 'nothing is made for the night by day')
  all.glow(1)
  assert.equal(lit(), 0, 'a night with no hour has its lamps out, for no hour says that they burn')
  all.glow(1, Date.parse('2026-12-20T02:00:00Z'))
  assert.equal(lit(), 3, 'at nine in the evening')
  all.glow(1, Date.parse('2026-12-20T03:30:00Z'))
  assert.equal(lit(), 0, 'at half past ten')
  all.glow(1, Date.parse('2026-12-20T10:00:00Z'))
  assert.equal(lit(), 0, 'at five in the morning')
  assert.equal(lampsOut, 22)
  all.dispose()
})
