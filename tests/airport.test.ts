// Peter O. Knight Airport as it is today: what was traced from the aerial (data/scene/airport-2026.json), the ground round
// the terminal and the fence (data/scene/places/airport.json), the hangars, the terminal, and the ways the aircraft go.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { airport, amend, amended, grassOf, groundOf, levels, standPlane, standingOf, tonesOf, type Airport } from '../src/atlas/airport-ground'
import { airLife, tourPad } from '../src/atlas/life/airways'
import { local, type AtlasData } from '../src/atlas/geo'
import type { Model } from '../src/atlas/street/parts'
import { hangars, models } from '../src/atlas/street/hangars'
import { drawTerminal, terminalId, terminalWalk, terminalWing } from '../src/atlas/street/terminal'
import { drawn } from '../src/atlas/street/models'
import { islandBuildings } from '../src/content/island'

type XZ = [number, number]
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
const field = read('data/scene/airport-2026.json') as Airport & { sources: Record<string, unknown> }
const place = read('data/scene/places/airport.json')
const atlas = read('public/atlas.json') as AtlasData
const at = (p: [number, number]) => local(p) as XZ
const lists = ['paving', 'fills', 'lines', 'ties', 'rings', 'words', 'drains', 'lamps', 'signs', 'planes', 'things', 'chairs', 'mown', 'bands', 'tones', 'bare'] as const
const holds = (ring: XZ[], [x, z]: XZ) => {
  let odd = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
    if (ring[i][1] > z !== ring[j][1] > z && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) odd = !odd
  return odd
}
const paving = field.paving.rows.map(({ ring, holes = [] }) => ({ ring: ring.map(at), holes: holes.map((h) => h.map(at)) }))
const paved = (p: XZ) => paving.some(({ ring, holes }) => holds(ring, p) && !holes.some((h) => holds(h, p)))
const toLine = ([x, z]: XZ, [a, b]: XZ, [c, d]: XZ) => {
  const l2 = (c - a) ** 2 + (d - b) ** 2
  const t = l2 ? Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / l2)) : 0
  return Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t)
}
const long = (line: XZ[]) => line.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0)

test('everything traced on the field says where it was read, when and how surely, and has a name of its own', () => {
  const names = new Set<string>()
  for (const key of lists) {
    const list = field[key]
    assert.ok(list.rows.length > 0 && list.source in field.sources && /^20\d\d/.test(list.date) && ['measured', 'interpreted', 'estimated'].includes(list.confidence), key)
    // The tones of the grass are a picture, written a row of squares at a time.
    if (key === 'tones') continue
    for (const row of list.rows as { id: string; source?: string; confidence?: string }[]) {
      assert.ok(!names.has(row.id), `${row.id} twice`)
      names.add(row.id)
      if (row.source) assert.ok(row.source in field.sources, row.id)
      if (row.confidence) assert.ok(['measured', 'interpreted', 'estimated'].includes(row.confidence), row.id)
    }
  }
  assert.ok(names.size > 1000)
  // Nobody's name, no folio, no registration of an aircraft.
  assert.doesNotMatch(JSON.stringify([field, place]), /folio|owner'|\bN\d{2,5}[A-Z]{0,2}\b/i)
})

test('the ramp, the taxiways and both runways are paved, and what is grass in the photograph is not', () => {
  for (const p of [[837, 917], [934, 926], [776, 713], [538, 1044], [987, 705], [1055, 985], [978, 300], [985, 430], [770, 925], [800, 1015], [1140, 638], [660, 990]] as XZ[]) assert.ok(paved(p), `grass at ${p}`)
  // Two links that OpenStreetMap has across the lawn beside the runways are not there today, and the lawn between the rows of hangars is.
  for (const p of [[1050, 739], [641, 942], [611, 827], [1000, 900], [700, 700]] as XZ[]) assert.ok(!paved(p), `paved at ${p}`)
})

test('nothing of the script’s reading lies under what was traced: no second windsock circle and no shell drawn as paving', () => {
  const laid = (read('src/content/grounds.generated.json').paving as { r: number[] }[]).map(({ r }) => {
    const n = r.length / 2
    return [r.reduce((sum, v, i) => sum + (i % 2 ? 0 : v), 0) / n / 10, r.reduce((sum, v, i) => sum + (i % 2 ? v : 0), 0) / n / 10]
  })
  for (const [x, z, by] of [[611, 827, 22], [550, 764, 12], [540, 814, 12], [1111, 1038, 4]]) assert.ok(!laid.some(([a, b]) => Math.hypot(a - x, b - z) < by), `paving at ${x}, ${z}`)
})

test('the runways wear the paint the photograph shows: block numerals, bars, chevrons, and no line along their edges', () => {
  const of = (kind: string) => field.fills.rows.filter((r) => r.id.startsWith(`air-${kind}-`))
  // 3 and 6, 1 and 8, 2 and 2, and 4.
  assert.equal(of('numeral').length, 7)
  assert.ok(of('stripe').length >= 24 && of('chevron').length >= 6 && of('arrow').length >= 3)
  assert.ok(field.fills.rows.some((r) => r.paint === 'black'))
  // A line along the edge of a runway would be white, narrow and hundreds of meters long. (The aprons do have white lines along them.)
  const middles: [XZ, XZ][] = [[[386.7, 1230.4], [1043, 358]], [[1072.3, 1038.2], [972, 224]]]
  for (const { id, mark, line } of field.lines.rows) if (mark === 'white' || mark === 'thin-white') assert.ok(long(line.map(at)) < 60 || middles.every(([a, b]) => toLine(at(line[0]), a, b) > 20), `${id} is ${long(line.map(at)).toFixed(0)} m long`)
  for (const { id, paint, ring } of field.fills.rows) if (paint === 'white') assert.ok(long(ring.map(at)) < 130, id)
  // The thirteen numbered tie-downs, and the word on the pavement of the fuel stand.
  const words = field.words.rows.map((w) => w.text)
  for (let i = 1; i <= 13; i++) assert.ok(words.includes(`J${String(i).padStart(2, '0')}`))
  assert.ok(words.includes('STOP'))
  assert.equal(field.rings.rows.filter((r) => Math.abs(r.radius - 6.85) < 0.2).length, 3)
})

test('the ground and its paint lie level and face up, each a little over the one before', () => {
  const { sheet, film } = groundOf(field)
  const g = sheet.geometry()
  const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')]
  let low = Infinity,
    high = -Infinity
  for (let i = 0; i < p.count; i++) {
    low = Math.min(low, p.getY(i))
    high = Math.max(high, p.getY(i))
  }
  assert.ok(low >= 0.49 && high < 0.8, `${low} to ${high}`)
  assert.ok(n.getY(0) > 0.9)
  assert.ok(p.count / 3 < 60000, `${p.count / 3} triangles`)
  g.dispose()
  film.geometry().dispose()
})

test('the parked aircraft are of six kinds, of the size measured, on the pavement and clear of one another', () => {
  const planes = field.planes.rows
  assert.equal(planes.length, 25)
  assert.equal(new Set(planes.map((p) => p.kind)).size, 6)
  for (const [i, one] of planes.entries()) {
    const spot = at(one.at)
    // One helicopter stands on the wheeled deck it is drawn into its hangar on.
    assert.ok(paved(spot), one.id)
    for (const other of planes.slice(i + 1)) assert.ok(Math.hypot(spot[0] - at(other.at)[0], spot[1] - at(other.at)[1]) > 7, `${one.id} and ${other.id}`)
    const { skin } = standingOf({ ...field, lamps: { ...field.lamps, rows: [] }, signs: { ...field.signs, rows: [] }, things: { ...field.things, rows: [] }, ties: { ...field.ties, rows: [] }, planes: { ...field.planes, rows: [{ ...one, nose: 0 }] } })
    const g = skin.geometry()
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    // Its nose looks north, so its wings reach east and west.
    if (one.kind === 'helicopter') {
      // The two blades of its rotor stand as they stopped, so what is measured is how far they reach, whichever way.
      const reach = Math.hypot(max.x - min.x, max.z - min.z)
      assert.ok(reach > one.span * 0.9 && reach < Math.hypot(one.span, one.length) + 0.5, `${one.id} reaches ${reach.toFixed(1)} m, measured ${one.span}`)
      g.dispose()
      continue
    }
    assert.ok(Math.abs(max.x - min.x - one.span) < Math.max(0.6, one.span * 0.08), `${one.id}, ${one.kind}: ${(max.x - min.x).toFixed(1)} m wide, measured ${one.span}`)
    assert.ok(Math.abs(max.z - min.z - one.length) < Math.max(0.9, one.length * 0.14), `${one.id}, ${one.kind}: ${(max.z - min.z).toFixed(1)} m long, measured ${one.length}`)
    assert.ok(max.y - 0.7 > 1.8 && max.y - 0.7 < 5.2, `${one.id} is ${max.y.toFixed(1)} m high`)
    assert.ok(g.getAttribute('position').count / 3 < 4200, `${one.id}: ${g.getAttribute('position').count / 3} triangles`)
    g.dispose()
  }
  assert.equal(typeof standPlane, 'function')
})

test('the lamps along the pavement stand once each, and what is on the field is where it was seen', () => {
  const lamps = field.lamps.rows
  const n = (kind: string) => lamps.filter((l) => l.kind === kind).length
  assert.ok(n('taxiway') > 380 && n('runway') > 80 && n('threshold') + n('end') > 20)
  for (const [i, a] of lamps.entries()) for (const b of lamps.slice(i + 1)) assert.ok(Math.hypot(at(a.at)[0] - at(b.at)[0], at(a.at)[1] - at(b.at)[1]) > 1, `${a.id} and ${b.id}`)
  const thing = (kind: string) => field.things.rows.filter((t) => t.kind === kind)
  const near = (t: { at: [number, number] }, p: XZ, by: number) => assert.ok(Math.hypot(at(t.at)[0] - p[0], at(t.at)[1] - p[1]) < by)
  near(thing('beacon')[0], [889.2, 1083], 1)
  near(thing('sock')[0], [611, 827], 1.5)
  // The dashes of its circle, 15.7 m out, and the marks at the four corners.
  const ring = thing('mark').map((t) => Math.hypot(at(t.at)[0] - 611, at(t.at)[1] - 827))
  assert.ok(ring.filter((r) => Math.abs(r - 15.7) < 0.6).length >= 10 && ring.filter((r) => r > 17).length >= 4)
  // Fifteen lamp masts: the sixteenth, west of the lot by the big hangar, was the shadow of another.
  assert.ok(thing('mast').length === 15 && thing('papi').length >= 4 && thing('hose').length === 1 && thing('truck').length === 2)
})

test('each end of a runway has eight green lamps before it and eight red ones behind, and the lamps let into the ground lie on pavement', () => {
  const ends: [string, XZ, XZ][] = [['18', [979.5, 284], [971.8, 222.8]], ['22', [1010.7, 400.8], [1045.1, 355.2]], ['36', [1064.9, 980.8], [1072.4, 1041.5]], ['04', [418.9, 1187.5], [384.7, 1232.9]]]
  const by = (kind: string, [x, z]: XZ) => field.lamps.rows.filter((l) => l.kind === kind && Math.hypot(at(l.at)[0] - x, at(l.at)[1] - z) < 28).length
  for (const [name, green, red] of ends) assert.deepEqual([by('threshold', green), by('end', red)], [8, 8], `runway ${name}`)
  assert.equal(field.lamps.rows.filter((l) => l.kind === 'threshold' || l.kind === 'end').length, 64)
  const flush = field.lamps.rows.filter((l) => l.flush)
  assert.ok(flush.length >= 4)
  for (const l of flush) assert.ok(paved(at(l.at)), l.id)
})

test('the slab of each sign lies on the grass, clear of the pavement', () => {
  assert.equal(field.signs.rows.length, 46)
  for (const { id, at: place, turn, slab: [long, deep], board } of field.signs.rows) {
    const [x, z] = at(place)
    // A board looks along `turn`, so its slab is long across it.
    const [s, c] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)]
    for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) assert.ok(!paved([x + c * long * a + s * deep * b, z + s * long * a - c * deep * b]), `${id} lies on the pavement`)
    assert.ok(long > deep && board < long && board > long * 0.4, id)
  }
})

test('the pavement runs to the doors of the big hangar, and the lots and lanes keep their lines and their poured edges', () => {
  for (const p of [[905, 1055], [920, 1056], [940, 1057], [955, 1057], [968, 1058]] as XZ[]) assert.ok(paved(p), `grass before the doors at ${p}`)
  // Nothing is laid over the lines of the stalls, which hid them once.
  const lots = (place.grounds.paving as { id: string; ring: [number, number][]; over?: boolean; use?: string }[]).map((r) => ({ ...r, ring: r.ring.map(at) }))
  const stalls = (place.grounds.stalls as { line: [number, number][] }[]).map(({ line }) => line.map(at)).map(([a, b]): XZ => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])
  assert.ok(stalls.length > 110)
  for (const s of stalls) assert.ok(!lots.some((r) => r.over && holds(r.ring, s)), `a stall line is covered at ${s.map((v) => v.toFixed(0))}`)
  // The drive beside the white hangar is no parking lot, so no stalls are drawn on it by rule.
  assert.equal(lots.find((r) => r.id === 'pav-air-9768-10616')?.use, 'service')
  // The bars of the crosswalk are whole, and lie at even steps between its two lines.
  const bars = (place.grounds.paint as { line: [number, number][]; width: number }[]).filter((r) => r.width === 0.5).map(({ line }) => line.map(at))
  assert.equal(bars.length, 6)
  for (const [i, [a, b]] of bars.entries()) {
    assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) > 2.7)
    if (i) assert.ok(Math.abs(Math.hypot(a[0] - bars[i - 1][0][0], a[1] - bars[i - 1][0][1]) - 1.9) < 0.25)
  }
})

test('the grass is mown over the whole field and stays off the rocks of the seawall, the beach and the water', () => {
  const mown = field.mown.rows.map(({ ring, holes = [] }) => ({ ring: ring.map(at), holes: holes.map((h) => h.map(at)) }))
  const strips = field.bands.rows.map(({ outer, inner }) => [...outer.map(at), ...inner.map(at).reverse()])
  const grass = (p: XZ) => mown.some(({ ring, holes }) => holds(ring, p) && !holes.some((h) => holds(h, p))) || strips.some((ring) => holds(ring, p))
  for (const p of [[640, 560], [960, 150], [700, 700], [1100, 500], [1150, 900], [611, 827], [480, 1110]] as XZ[]) assert.ok(grass(p) || paved(p), `nothing at ${p}`)
  for (const p of [[1251, 718], [1085, 345], [1190, 1060], [1185, 1085], [1260, 718]] as XZ[]) assert.ok(!grass(p), `grass at ${p}`)
  for (const { id, bearing, faint } of field.mown.rows) assert.ok(bearing >= 0 && bearing < 180 && (faint === undefined || (faint > 0 && faint <= 1)), id)
  // The mower went along each runway and along the rows of hangars, so there are at least three ways it went.
  assert.ok(new Set(field.mown.rows.map((r) => r.bearing)).size >= 3)
  // A bare place is a place in the grass.
  for (const { id, ring, bare } of field.bare.rows) {
    const own = ring.map(at)
    const middle: XZ = [own.reduce((n, p) => n + p[0], 0) / own.length, own.reduce((n, p) => n + p[1], 0) / own.length]
    assert.ok(own.filter((p) => grass(p) || paved(p)).length > own.length * 0.5 || grass(middle), id)
    assert.ok(bare > 0 && bare <= 1, id)
  }
  const g = grassOf(field)
  const [p, n, gone] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('gone')]
  for (let i = 0; i < p.count; i += 3) {
    // Each triangle faces up, over the lawn of the land and under the pavement. A strip that runs out to a point may turn over there by a hair.
    const [a, b, c] = [0, 1, 2].map((k) => [p.getX(i + k), p.getZ(i + k)])
    assert.ok((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) < 0.4, `faces down at ${a.map((v) => v.toFixed(1))}`)
    assert.ok(p.getY(i) > levels.lawn && p.getY(i) < levels.field && n.getY(i) > 0.9 && Math.abs(gone.getX(i)) <= 1, `${p.getY(i)}, ${n.getY(i)}, ${gone.getX(i)}`)
  }
  assert.ok(p.count / 3 < 8000, `${p.count / 3} triangles of grass`)
  g.dispose()
})

test('the tones of the grass are squares of a small picture that covers the field: green to dun, and never with a blue cast', () => {
  const { rows, west, north, size } = field.tones
  assert.ok(rows.every((r) => r.length === rows[0].length && r.length % 4 === 0))
  const [across, down] = [rows[0].length / 4, rows.length]
  assert.ok(west < 370 && north < 100 && west + across * size > 1240 && north + down * size > 1260)
  const map = tonesOf(field.tones)
  assert.ok(map.image.width === across && map.image.height === down && across <= 128 && down <= 128)
  let [read, green] = [0, 0]
  for (const row of rows) for (let i = 0; i < row.length; i += 4) if (row[i] !== '.') {
    const [r, g, b] = [0, 1, 2].map((k) => row.charCodeAt(i + k) - 48)
    assert.ok([r, g, b].every((v) => v >= 0 && v < 64))
    read++
    // Dry grass is as red as it is green, but blue is far the least of the three in all of it.
    if (g >= r * 0.88 && b < g * 0.85) green++
  }
  assert.ok(read > 1500 && green / read > 0.97, `${green} of ${read}`)
  map.dispose()
})

test('the monument in the lot, the word before the fuel and what stands in the lawns are where they were seen, and no bush is where none grows', () => {
  const thing = (kind: string, [x, z]: XZ) => field.things.rows.find((t) => t.kind === kind && Math.hypot(at(t.at)[0] - x, at(t.at)[1] - z) < 1)
  for (const [kind, p] of [['gear', [800.5, 1096]], ['pole', [801.65, 1091.2]], ['slab', [1050.1, 712.85]], ['slab', [710.8, 941.7]], ['box', [1210.55, 874.35]]] as [string, XZ][]) assert.ok(thing(kind, p), `no ${kind} at ${p}`)
  const stop = field.words.rows.find((w) => w.text === 'STOP')!
  assert.ok(stop.bold && paved(at(stop.at)))
  // Every bush that is left out is one the script had read, and none of them stands in the town that is drawn.
  const known = new Set((read('data/scene/trees-2026.json').trees as { id: string }[]).map((t) => t.id))
  const gone = (place.grounds.misread as { id: string; why: string }[]).filter((r) => r.id.startsWith('tre-'))
  assert.ok(gone.length > 30)
  for (const { id, why } of gone) assert.ok(known.has(id) && why.length > 10, id)
})

test('the field is drawn whole from afar and in squares from near, and drops what is under a pixel', () => {
  const made = airport(() => {}, field)
  const count = () => {
    let [triangles, meshes] = [0, 0]
    made.group.traverseVisible((o) => {
      const mesh = o as unknown as { isMesh?: boolean; visible: boolean; geometry: { drawRange: { count: number }; index?: { count: number }; getAttribute(n: string): { count: number } } }
      if (!mesh.isMesh || !mesh.visible) return
      meshes++
      triangles += Math.min(mesh.geometry.drawRange.count, mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3
    })
    return [triangles, meshes]
  }
  made.detail(1.3, false)
  const [far, few] = count()
  assert.ok(far < 30000 && few <= 4, `${far} triangles in ${few} from afar`)
  made.detail(40, true)
  assert.ok(count()[0] > far * 1.5)
  // A pole is slighter than the map's shadow can hold, so each has a stand-in that throws one.
  assert.ok(made.casting.length > 1)
  made.glow(1)
  assert.ok(made.group.children.some((o) => o.name === 'Signs of the airfield after dark' && o.visible))
  assert.ok(made.group.children.some((o) => o.name === 'Lamps of the airfield' && o.visible))
  made.glow(0)
  assert.ok(!made.group.children.some((o) => /^(Lamps of the airfield|Signs of the airfield after dark)$/.test(o.name) && o.visible))
  made.dispose()
})

test('each hangar stands on its measured outline at its measured height, and has doors where the pavement meets it', () => {
  assert.equal(hangars.length, 11)
  assert.equal(Object.keys(models).length, 13)
  for (const h of hangars) {
    const b = islandBuildings.find((one) => one.id === h.id)!
    assert.ok(b, h.id)
    const model: Model = []
    models[h.id](model, 1, {} as never, b as never)
    const points = model.flatMap((part) => part.faces.flatMap((f) => f.slice(1) as [number, number, number][]))
    const ring = b.ring.map((p) => at(p as [number, number]))
    // The ridge as the lidar has it.
    const top = Math.max(...points.map((p) => p[1])) - 0.5
    assert.ok(h.high > 3 && h.high < 9.5 && top - h.high < 1.1, `${h.id} is ${top.toFixed(1)} m high`)
    for (const axis of [0, 1]) {
      const [own, asked] = [points.map((p) => p[axis * 2]), ring.map((p) => p[axis])]
      // The leaves of a great door, a stair and a slab reach out past the outline of the roof.
      assert.ok(Math.min(...own) < Math.min(...asked) + 2.5 && Math.min(...own) > Math.min(...asked) - 6.5 && Math.max(...own) > Math.max(...asked) - 2.5 && Math.max(...own) < Math.max(...asked) + 6.5, h.id)
    }
    for (const part of model) assert.ok(part.from && (part.from.confidence === 'measured' || /doors/i.test(part.name)), `${part.name} does not say where it is from`)
  }
  // The rows for small aircraft open to both sides by turns.
  for (const h of hangars.filter((one) => one.name.startsWith('Row'))) {
    const sides = new Set(h.doors.map((d) => d.side))
    assert.ok(sides.has('left') && sides.has('right'), h.id)
    assert.ok(h.doors.reduce((n, d) => n + d.at.length, 0) >= 10, h.id)
  }
  // No two roofs of one brown: each has the color read off the aerial.
  assert.ok(new Set([...hangars.map((h) => h.roof)]).size >= 7)
})

test('the terminal is its folded white roof, its terrace, its wing and the walk between, drawn once', () => {
  const model: Model = []
  drawTerminal(model, 1, { wall: '#fff', trim: '#fff', tile: '#fff', deck: '#fff' })
  const part = (name: RegExp) => model.filter((p) => name.test(p.name))
  assert.ok(part(/terminal/i).length && part(/wing/i).length && part(/walk/i).length)
  for (const p of model) assert.ok(p.from?.basis && p.from.date, p.name)
  // The folds rise and fall by more than a meter, from 3.7 to 4.9 over the ground, as the lidar has them.
  const roof = part(/^Airport terminal •/)[0].faces.filter((f) => f[0] === '#f6f5f1')
  const heights = roof.flatMap((f) => (f.slice(1) as [number, number, number][]).map((p) => p[1] - 0.5))
  assert.ok(Math.max(...heights) > 4.7 && Math.max(...heights) < 5 && Math.min(...heights) > 3.2 && Math.min(...heights) < 3.8)
  // Nothing orange: that sail over the terrace was made up. The real ones are pale.
  for (const p of model) for (const [hex] of p.faces) assert.notEqual(hex, '#c4a574')
  // Its wing and the walk are drawn with it, and so give no second drawing of their own.
  for (const id of [terminalWing, terminalWalk]) {
    const none: Model = []
    drawn[id](none, 1, {} as never, {} as never)
    assert.equal(none.length, 0, id)
  }
  assert.ok(drawn[terminalId])
})

test('the fence closes the field on its land side, from the seawall in the north to the seawall in the southeast', () => {
  const out = new Set((place.grounds.misread as { id: string }[]).map((r) => r.id))
  type Bar = { id: string; kind: string; material?: string; line: [number, number][] }
  const bars = [...(read('data/scene/barriers-2026.json').barriers as Bar[]).filter((r) => !out.has(r.id)), ...(place.grounds.barriers as Bar[])].filter((r) => (r.kind === 'fence' || r.kind === 'gate') && (r.material === 'chain-link' || r.material === 'iron')).map((r) => ({ ...r, at: r.line.map(at) }))
  // Walked from piece to piece, each beginning within so much of where the last can be.
  type Laid = (typeof bars)[number]
  const reached = new Set<Laid>()
  const near = (a: XZ[], b: XZ[]) => a.some((p) => b.some((_, i) => i && toLine(p, b[i - 1], b[i]) < 3.2)) || b.some((p) => a.some((_, i) => i && toLine(p, a[i - 1], a[i]) < 3.2))
  const first = bars.find((r) => r.at.some(([x, z]) => Math.hypot(x - 950.9, z - 83.4) < 3))!
  assert.ok(first)
  const queue = [first]
  reached.add(first)
  while (queue.length) {
    const one = queue.pop()!
    for (const r of bars) if (!reached.has(r) && near(one.at, r.at)) reached.add(r), queue.push(r)
  }
  const ends = [...reached].flatMap((r) => r.at)
  // Past the corner by the road, the gate by the fuel and the corner of the wing.
  for (const [x, z] of [[500, 719], [628, 1051], [684, 1036.6], [696, 1034], [722, 1056]] as XZ[]) assert.ok([...reached].some((r) => r.at.some((_, i) => i && toLine([x, z], r.at[i - 1], r.at[i]) < 3)), `no fence at ${x}, ${z}`)
  assert.ok(ends.length > 60)
  assert.ok((place.grounds.barriers as Bar[]).some((r) => r.kind === 'gate'))
})

test('aircraft taxi on the pavement, along the yellow line, and stand where no parked one does', () => {
  const air = airLife(atlas, () => 0.72, () => [])
  const yellow = field.lines.rows.filter((r) => ['taxi', 'double', 'centerline', 'centerline-gap', 'hold'].includes(r.mark)).map((r) => r.line.map(at))
  let [on, all] = [0, 0]
  for (const s of air.field) {
    const { out, back } = air.home(s)
    assert.notEqual(out, back)
    for (const kind of ['depart', 'arrive'] as const) {
      const { path } = air.movement(kind, s, out, back)!
      for (let i = 0; i < path.n; i++) {
        if (path.y[i] > 0.75) continue
        const p: XZ = [path.x[i], path.z[i]]
        // A turn is cut a little inside its corner, so a meter of grass at the very edge is let pass.
        assert.ok(paved(p) || [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].some(([a, b]) => paved([p[0] + a, p[1] + b])), `${s.name}, ${kind}: over the lawn at ${p.map((v) => v.toFixed(0))}`)
        all++
        if (yellow.some((line) => line.some((_, k) => k && toLine(p, line[k - 1], line[k]) < 2.6))) on++
      }
    }
  }
  assert.ok(on / all > 0.6, `${((on / all) * 100).toFixed(0)} in a hundred on a painted line`)
  for (const [x, z] of [...air.standing, tourPad]) {
    assert.ok(paved([x, z]), `a stand on the lawn at ${x}, ${z}`)
    for (const p of field.planes.rows) assert.ok(Math.hypot(at(p.at)[0] - x, at(p.at)[1] - z) > 10, `${p.id} stands there`)
  }
})

test('what the second audit of December 2026 saw on the field is laid over the tracing, and nothing else is changed', () => {
  const now = amend(field)
  const [soil, slabs] = [new Set(field.bare.rows.map((row) => row.id)), new Set(field.paving.rows.map((row) => row.id))]
  for (const id of amended.without) assert.ok(soil.has(id) && !now.bare.rows.some((row) => row.id === id), `${id} was no bare ground`)
  for (const [id, color] of Object.entries(amended.toned)) assert.ok(slabs.has(id) && now.paving.rows.find((row) => row.id === id)!.color === color, `${id} is no paving`)
  assert.equal(now.bare.rows.length, field.bare.rows.length - amended.without.length + amended.bare.length)
  assert.equal(now.paving.rows.length, field.paving.rows.length + amended.paving.length)
  assert.equal(now.lines.rows.length, field.lines.rows.length + amended.lines.length)
  assert.equal(now.things.rows.length, field.things.rows.length + amended.things.length)
  const ids = [now.paving, now.lines, now.things, now.bare].flatMap((of) => (of.rows as { id: string }[]).map((row) => row.id))
  assert.equal(new Set(ids).size, ids.length, 'a name is there twice')
  // A track that is worn here and grown over there says so at each of its corners.
  for (const row of amended.bare) assert.ok(!row.thin || (row.thin.length === row.ring.length && row.thin.every((v) => v > 0 && v <= 1)), row.id)
  // The bar that was missed lies between two strokes of the runway's centerline and joins them.
  const strokes = field.lines.rows.filter((row) => row.mark === 'centerline').map((row) => row.line.map((p) => local(p)))
  for (const end of amended.lines[0].line) {
    const off = Math.min(...strokes.map(([[ax, az], [bx, bz]]) => {
      const [dx, dz] = [bx - ax, bz - az]
      const t = Math.min(1, Math.max(0, ((end[0] - ax) * dx + (end[1] - az) * dz) / (dx * dx + dz * dz)))
      return Math.hypot(end[0] - ax - dx * t, end[1] - az - dz * t)
    }))
    assert.ok(off < 1.5, `an end of the bar is ${off.toFixed(2)} m from the paint`)
  }
})

test('a strip of mown grass runs on without a hook in it, and the one along the seawall as far as the road does', () => {
  const now = amend(field)
  assert.equal(now.bands.rows.length, field.bands.rows.length)
  const beach: XZ[] = [[1190, 1060], [1185, 1085], [1185, 1000], [1200, 1000]]
  for (const { id, upto, outer, inner } of amended.strips) {
    assert.equal(outer.length, inner.length, id)
    const [was, row] = [field.bands.rows, now.bands.rows].map((rows) => rows.find((r) => r.id === id)!)
    assert.ok(was.outer.length > upto && row.outer.length === upto + outer.length && row.inner.length === row.outer.length, id)
    // Nothing before the place where it was cut off is moved.
    assert.deepEqual(row.outer.slice(0, upto), was.outer.slice(0, upto))
    const [a, b] = [row.outer.map(at), row.inner.map(at)]
    for (let i = upto - 6; i + 1 < a.length; i++) {
      const wide = Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1])
      const mid = (k: number): XZ => [(a[k][0] + b[k][0]) / 2, (a[k][1] + b[k][1]) / 2]
      const [p, q] = [mid(i), mid(i + 1)]
      const run = Math.hypot(q[0] - p[0], q[1] - p[1])
      // The mower goes along it: from one side to the other lies near enough square to its way.
      const slant = Math.abs((a[i][0] - b[i][0]) * (q[0] - p[0]) + (a[i][1] - b[i][1]) * (q[1] - p[1])) / wide / run
      assert.ok(wide > 8 && wide < 26 && slant < 0.6, `${id} at ${p.map(Math.round)}: ${wide.toFixed(1)} m wide, ${slant.toFixed(2)} off square`)
    }
    assert.ok(Math.max(...a.map((v) => v[1])) > 1100, `${id} ends before the beach`)
    const ring = [...a, ...[...b].reverse()]
    for (const v of beach) assert.ok(!holds(ring, v), `grass on the sand at ${v}`)
  }
  // The grass and the bare places on it are two parts of one sheet, for the one lies a finger over the other.
  const g = grassOf(now)
  assert.equal(g.groups.length, 2)
  assert.equal(g.groups[1].start + g.groups[1].count, g.getAttribute('position').count)
  const y = g.getAttribute('position')
  assert.ok(y.getY(0) < y.getY(g.groups[1].start))
  g.dispose()
})
