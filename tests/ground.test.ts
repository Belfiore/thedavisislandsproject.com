import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { AtlasData } from '../src/atlas/geo'
import { length, street } from '../src/atlas/street/route'
import type { Face, Model, Part } from '../src/atlas/street/parts'
import { promenade, crossings } from '../src/atlas/street/promenade'
import { figures, kerbRuns, markings, onStreet, paintLimit, paintLines, paved, scaleFigures, step, widths } from '../src/atlas/street/ground'
import { furniture, stationShift, walkEdge } from '../src/atlas/street/furniture'
import { buildings, shops } from '../src/atlas/street/fronts'
import { exchange } from '../src/atlas/street/exchange'
import { record } from '../src/atlas/street/record'
import { walls } from '../src/atlas/street/outline'
import { today, umbrellas } from '../src/atlas/street/today'
import { survey, surveyed } from '../src/content/streetscape'
import { present } from '../src/content/village'
import { sceneBuilding, sceneSources, streetPaint, streetSection } from '../src/content/scene'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const levels = ['measured', 'estimated', 'interpreted']
const corners = (faces: Face[]) => faces.flatMap(([, ...c]) => c as number[][])
const span = (p: Part) => {
  const pts = corners(p.faces).map(([x, , z]) => street(x, z))
  return { s: [Math.min(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[0]))], d: [Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[1]))], top: Math.max(...corners(p.faces).map((c) => c[1])) - 0.76 }
}
const blocks = [
  [9.5, 164.6],
  [183.9, 337.1],
]

test('the paint lines come from the lidar and lie on the carriageway between the crossings', () => {
  assert.ok(streetPaint && sceneSources[streetPaint.source])
  assert.equal(streetPaint!.confidence, 'measured')
  assert.ok(paintLines.length > 150, `${paintLines.length} lines`)
  for (const l of paintLines) {
    for (const [s, d] of [l.a, l.b]) {
      assert.ok(Math.abs(d) <= 11.2, `a line reaches ${d.toFixed(1)} m from the centreline`)
      assert.ok(blocks.some(([a, b]) => s >= a && s <= b), `a line at station ${s.toFixed(0)} lies in a crossing`)
    }
    assert.ok(Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) >= 1.45, 'a line shorter than 1.5 m')
    assert.ok(l.width >= 0.1 && l.width <= 0.6)
  }
  // One centre line in each block, near the middle of the street.
  for (const [a, b] of blocks) assert.ok(paintLines.some((l) => l.centre && l.a[0] < a + 40 && l.b[0] > b - 60), `centre line of the block from ${a}`)
  // The stalls stand at about 45 degrees to the kerb, slanting the same way all along each side.
  assert.ok(streetPaint!.stallAngle! > 40 && streetPaint!.stallAngle! < 50, `stall angle ${streetPaint!.stallAngle}`)
  const stalls = paintLines.filter((l) => {
    const run = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]),
      angle = (Math.atan2(Math.abs(l.b[1] - l.a[1]), Math.abs(l.b[0] - l.a[0])) * 180) / Math.PI
    return run >= 3.5 && run <= 10 && angle > 30 && angle < 60 && l.a[0] < 160
  })
  assert.ok(stalls.length >= 28, `${stalls.length} stall stripes in the 200 block`)
  // On the east side the kerb end of a stripe is the north end; on the west, the south end.
  // The west side is checked along its one long bay: elsewhere its hatching slants the other way.
  for (const [side, from, to] of [
    [1, 40, 140],
    [-1, 99, 127],
  ]) {
    const mine = stalls.filter((l) => Math.sign(l.a[1]) === side && l.a[0] >= from && l.b[0] <= to)
    const north = mine.filter((l) => (Math.abs(l.a[1]) > Math.abs(l.b[1])) === (side > 0)).length
    assert.ok(mine.length >= 5 && north / mine.length > 0.85, `side ${side}: ${north} of ${mine.length} stripes slant as the lidar shows`)
  }
})

test('the City parking spaces on the boulevard sit at painted stalls', () => {
  assert.ok(onStreet.length > 70 && onStreet.length < 100, `${onStreet.length} spaces`)
  let near = 0
  for (const p of onStreet) {
    assert.ok(Math.abs(p.offset) > 4 && Math.abs(p.offset) < 14, `${p.id} at ${p.offset.toFixed(1)}`)
    if (paintLines.some((l) => !l.centre && Math.sign(l.a[1]) === Math.sign(p.offset) && Math.min(l.a[0], l.b[0]) - 3 <= p.station && Math.max(l.a[0], l.b[0]) + 3 >= p.station && Math.max(Math.abs(l.a[1]), Math.abs(l.b[1])) > 5.5)) near++
  }
  // Trees hide some stalls from the lidar; the rest are found.
  assert.ok(near / onStreet.length >= 0.85, `${near} of ${onStreet.length} City spaces have a painted line beside them`)
})

test('the kerb lines cover both sides of both blocks and keep their order', () => {
  assert.ok(streetSection && streetSection.confidence === 'estimated')
  const runs = kerbRuns()
  for (const side of [-1, 1] as const)
    for (const [a, b] of blocks) {
      const mine = runs.filter((r) => r.side === side && r.from >= a - 0.6 && r.to <= b + 2.1).sort((x, y) => x.from - y.from)
      assert.ok(Math.abs(mine[0].from - a) < 0.6 && Math.abs(mine.at(-1)!.to - b) < 2.1, `side ${side} block ${a}`)
      for (let i = 1; i < mine.length; i++) assert.ok(Math.abs(mine[i].from - mine[i - 1].to) < 0.01, `a gap at ${mine[i].from}`)
    }
  for (const r of runs) {
    assert.ok(r.gutter >= 7.5 && r.gutter <= 10.6, `gutter ${r.gutter}`)
    if (r.kerb !== null) assert.ok(r.kerb >= r.gutter && r.kerb <= 14.6 && r.rise! > 0.05 && r.rise! < 0.45, `kerb ${r.kerb}, rise ${r.rise}`)
  }
  // The east side of the 200 block has its kerb behind the parking bays, about 12 m out.
  const east = runs.filter((r) => r.side === 1 && r.from >= 44 && r.to <= 140 && r.kerb !== null)
  const lengthOf = (list: typeof runs) => list.reduce((n, r) => n + r.to - r.from, 0)
  assert.ok(lengthOf(east.filter((r) => Math.abs(r.kerb! - 11.9) < 0.4)) / lengthOf(east) > 0.8)
  // No building front stands in front of the walk's edge.
  for (const f of record)
    for (const [s, d] of walls(f, present)) if (blocks.some(([a, b]) => s > a && s < b)) assert.ok(f.side * d > walkEdge(s, f.side) - 0.6, `${f.building} at ${s.toFixed(0)}`)
})

test('today’s street surface is the measured one, and earlier years keep the layout read from views', () => {
  const now: Model = []
  promenade(now, present)
  const paving = now.find((p) => p.name === 'Kerb, apron and walk')!
  assert.ok(paving && paving.from?.confidence === 'estimated')
  // The paint is fitted to the lidar's lines, not drawn from them one for one: an estimate, and it says so.
  const paint = now.find((p) => p.name === 'Lane paint and parking')!
  assert.equal(paint.from?.confidence, 'estimated')
  assert.match(paint.from!.basis!, /fitted/)
  assert.match(paint.from!.source, /lidar/i)
  assert.ok(Math.abs(span(paving).top - (step + 0.016)) < 0.001)
  assert.ok(!now.some((p) => p.name === 'Curb, sidewalk and driveways'))
  // Where the paving rises without a kerb, the ramp faces up on both sides of the street.
  const ramps = { '-1': 0, '1': 0 }
  for (const [, a, b, c] of paving.faces) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const level = Math.abs(u[1]) < 0.05 && Math.abs(v[1]) < 0.05
    // Level faces and upright ones are the tops, bottoms and sides of boxes.
    if (level || Math.abs(n[1]) < Math.hypot(...n) * 0.9) continue
    assert.ok(n[1] > 0, 'a paving ramp faces down')
    ramps[String(Math.sign(street(a[0], a[2])[1])) as '-1' | '1']++
  }
  assert.ok(ramps['-1'] >= 5 && ramps['1'] >= 5, JSON.stringify(ramps))
  for (const year of [2025, 2022]) {
    assert.ok(!surveyed(year))
    const then: Model = []
    promenade(then, year)
    assert.ok(then.some((p) => p.name === 'Curb, sidewalk and driveways'), String(year))
    assert.ok(!then.some((p) => p.name === 'Kerb, apron and walk' || p.name.includes('fur-') || p.name === 'Disabled parking spaces'), String(year))
    assert.ok(then.every((p) => !p.from || !/lidar/i.test(p.from.source)), String(year))
  }
  assert.deepEqual(crossings.map(Math.round), [0, 174, 346])
})

test('the markings drawn are fitted to the lidar paint: straight, at one width, and never crossing', () => {
  const { marks, left, bays } = markings()
  // Far fewer strokes than the lidar's fragments, and every fragment is either drawn from or set aside.
  assert.ok(marks.length > 60 && marks.length < paintLines.length / 2, `${marks.length} strokes from ${paintLines.length} lines`)
  assert.ok(left.length > 0 && left.length < paintLines.length)
  assert.equal(markings(), markings(), 'fitted once')
  const distance = (p: number[], a: number[], b: number[]) => {
    const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2
    const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)) : 0
    return Math.hypot(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1]))
  }
  for (const m of marks) {
    assert.equal(m.width, widths[m.kind])
    assert.ok(m.width <= 0.4, 'no fat bars')
    const run = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1])
    assert.ok(run >= 1.5, `a ${m.kind} stroke ${run.toFixed(1)} m long`)
    for (const [s, d] of [m.a, m.b]) {
      assert.ok(blocks.some(([a, b]) => s >= a - 0.5 && s <= b + 0.5), `a ${m.kind} stroke at station ${s.toFixed(0)} lies in a crossing`)
      // Paint stops short of the kerb.
      assert.ok(Math.abs(d) <= paintLimit(s, d < 0 ? -1 : 1) + 0.01, `a ${m.kind} stroke at ${s.toFixed(1)} runs ${Math.abs(d).toFixed(2)} m out, over the kerb`)
    }
    // No stroke stands where the lidar saw no paint: some part of it lies within a metre of a measured line.
    const along = [0, 0.25, 0.5, 0.75, 1].map((t) => [m.a[0] + (m.b[0] - m.a[0]) * t, m.a[1] + (m.b[1] - m.a[1]) * t])
    assert.ok(paintLines.some((l) => along.some((p) => distance(p, l.a, l.b) <= 1)), `a ${m.kind} stroke from ${m.a.map((v) => v.toFixed(1))} stands on no measured paint`)
  }
  // No two strokes cross.
  const side = (p: number[], a: number[], b: number[]) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
  for (let i = 0; i < marks.length; i++)
    for (let j = i + 1; j < marks.length; j++) {
      const [m, n] = [marks[i], marks[j]]
      const crossed = side(m.a, n.a, n.b) * side(m.b, n.a, n.b) < -1e-9 && side(n.a, m.a, m.b) * side(n.b, m.a, m.b) < -1e-9
      assert.ok(!crossed, `a ${m.kind} stroke crosses a ${n.kind} stroke near station ${m.a[0].toFixed(0)}`)
    }
  // The centre line: a double yellow, two strokes 20 cm apart, in each block.
  const centre = marks.filter((m) => m.kind === 'centre')
  assert.ok(centre.every((m) => m.paint === '#edb633' && Math.abs(m.a[1]) < 1.6))
  for (const [a, b] of blocks) {
    const mine = centre.filter((m) => m.a[0] <= a + 20 && m.b[0] >= a + 20)
    assert.equal(mine.length, 2, `the centre line of the block from ${a}`)
    assert.ok(Math.abs(Math.abs(mine[0].a[1] - mine[1].a[1]) - 0.2) < 1e-9 && b > a)
  }
  assert.ok(marks.filter((m) => m.kind !== 'centre').every((m) => m.paint === '#faf7e9'))
  // Lane lines run with the street on both sides of both blocks.
  const lanes = marks.filter((m) => m.kind === 'lane')
  for (const k of [-1, 1]) for (const [a, b] of blocks) assert.ok(lanes.some((m) => Math.sign(m.a[1]) === k && Math.min(m.a[0], m.b[0]) >= a && Math.max(m.a[0], m.b[0]) <= b && Math.abs(m.b[0] - m.a[0]) > 20), `a lane line on side ${k} of the block from ${a}`)
  for (const m of lanes) assert.ok(Math.abs(m.b[1] - m.a[1]) < 0.7 && Math.abs(m.b[0] - m.a[0]) >= 3)
  // Stop bars: square across one half of the street, on the approach to the Biscayne crossing.
  const stops = marks.filter((m) => m.kind === 'stop')
  assert.equal(stops.length, 2)
  for (const m of stops) {
    assert.equal(m.a[0], m.b[0])
    const k = Math.sign(m.b[1])
    assert.ok((m.a[0] - crossings[1]) * k > 5 && (m.a[0] - crossings[1]) * k < 20, `a stop bar at ${m.a[0].toFixed(1)} on side ${k}`)
    assert.ok(Math.abs(m.a[1]) < 1 && Math.abs(m.b[1]) > 3 && Math.abs(m.b[1]) < 5)
  }
  // Parking bays: the stripes of a bay share one angle and one spacing, and run between the same offsets.
  assert.ok(bays.length >= 6, `${bays.length} bays`)
  const stalls = marks.filter((m) => m.kind === 'stall')
  assert.equal(stalls.length, bays.reduce((n, b) => n + b.stripes, 0))
  for (const b of bays) {
    assert.ok(b.stripes >= 3 && b.angle > 38 && b.angle < 54 && b.pitch >= 2.6 && b.pitch <= 4.8, JSON.stringify(b))
    // Within the range the lidar's own estimate of the stall angle allows.
    assert.ok(Math.abs(b.angle - streetPaint!.stallAngle!) < 8)
    const tan = Math.tan((b.angle * Math.PI) / 180)
    const mine = stalls.filter((m) => {
      const at = m.a[0] + (b.slant * (8 - Math.abs(m.a[1]))) / tan
      return Math.sign(m.a[1]) === b.side && Math.sign(m.b[0] - m.a[0] || 1) === b.slant && at > b.from - 0.1 && at < b.to + 0.1
    })
    assert.ok(mine.length >= b.stripes, `${mine.length} of ${b.stripes} stripes found for the bay at ${b.from.toFixed(0)}`)
    for (const m of mine) {
      const angle = (Math.atan2(Math.abs(m.b[1] - m.a[1]), Math.abs(m.b[0] - m.a[0])) * 180) / Math.PI
      assert.ok(Math.abs(angle - b.angle) < 0.01, `a stripe at ${angle.toFixed(2)} degrees in a bay at ${b.angle.toFixed(2)}`)
      assert.ok(Math.abs(Math.abs(m.a[1]) - b.inner) < 0.3, 'stripes start on one line')
      // Each stripe stands a whole number of spaces from the bay's first.
      const at = m.a[0] + (b.slant * (8 - Math.abs(m.a[1]))) / tan
      const spaces = (at - b.from) / b.pitch
      assert.ok(Math.abs(spaces - Math.round(spaces)) < 0.02, `a stripe ${spaces.toFixed(2)} spaces along its bay`)
    }
  }
  // The long bays of the 200 block, east and west, are found.
  assert.ok(bays.some((b) => b.side === 1 && b.from < 100 && b.to > 130 && b.stripes >= 10) && bays.some((b) => b.side === -1 && b.from < 105 && b.to > 120))
})

test('paint lies on the paving as a film, and the web scene draws it over the surface below', () => {
  const now: Model = []
  promenade(now, present)
  const films = now.filter((p) => p.lay === 'paint')
  let flat = 0,
    total = 0
  assert.deepEqual(films.map((p) => p.name.replace(/ • .*/, '')).sort(), ['Crossing lines', 'Crossing lines', 'Crossing lines', 'Disabled parking spaces', 'Lane paint and parking', 'Paving joints'])
  for (const p of films) {
    assert.ok(p.from, p.name)
    for (const [, ...cornersOf] of p.faces)
      for (const c of cornersOf as number[][]) {
        const [s, d] = street(c[0], c[2])
        // Never under whatever it lies on (asphalt, apron, rise, walk or brick), and never above the walk.
        const up = c[1] - 0.76
        const ground = p.name.startsWith('Crossing lines') ? (Math.abs(up - 0.005) < 1e-6 ? 0 : 0.02) : p.name === 'Paving joints' ? step : paved(s, d)
        assert.ok(up - ground > 0.004 && up <= step + 0.02, `${p.name}: ${(up - ground).toFixed(3)} m above the paving at ${s.toFixed(1)}, ${d.toFixed(1)}`)
        total++
        if (up - ground < 0.02) flat++
      }
  }
  // It rides higher only for a hand's width where the paving steps, at a gutter or between kerb runs.
  assert.ok(flat / total > 0.9, `${flat} of ${total} corners lie flat on the paving`)
  // The paving rises from the carriageway to the walk and never above it.
  for (const k of [-1, 1]) for (let s = 12; s < 160; s += 7) for (let d = 0; d < 20; d += 0.5) assert.ok(paved(s, k * d) >= 0 && paved(s, k * d) <= step)
  assert.equal(paved(100, 2), 0)
  assert.equal(paved(100, 20), step)
  // Brick crossings are pavers, each with its lines and corners; no paint is a paver.
  const pavers = now.filter((p) => p.lay === 'pavers')
  assert.deepEqual(pavers.map((p) => p.name), crossings.map((s) => 'Brick crossing • ' + Math.round(s) + ' m'))
  // The lidar's stop bars stand in for the two read by eye at Biscayne; the ends keep theirs.
  const bars = now.filter((p) => p.name.startsWith('Crossing lines')).map((p) => p.faces.filter(([, a, b, c]) => [a, b, c].every((q) => Math.abs(q[1] - 0.765) < 1e-6)).length)
  assert.deepEqual(bars, [1, 0, 1])
  // A year read from views alone keeps both of its own.
  const then: Model = []
  promenade(then, 2024)
  assert.deepEqual(then.filter((p) => p.name.startsWith('Crossing lines')).map((p) => p.faces.filter(([, a, b, c]) => [a, b, c].every((q) => Math.abs(q[1] - 0.765) < 1e-6)).length), [1, 2, 1])
  assert.ok(then.every((p) => !p.from && !p.instances))
})

test('every furniture row of the survey is drawn, or left out for a stated reason', () => {
  const model: Model = []
  const placed = furniture(model)
  assert.deepEqual(placed.map((p) => p.id).sort(), survey.furniture.map((f) => f.id).sort())
  for (const p of placed) assert.ok(p.why.length > 15, p.id)
  const drawn = placed.filter((p) => p.drawn)
  assert.ok(drawn.length >= 17, `${drawn.length} rows drawn`)
  for (const p of drawn) {
    const item = survey.furniture.find((f) => f.id === p.id)!
    if (item.station && p.station !== undefined) assert.ok(Math.abs(p.station - ((item.station[0] + item.station[1]) / 2 - stationShift)) <= 8, `${p.id} stands at ${p.station}`)
    const parts = model.filter((part) => part.name.endsWith(p.id))
    if (p.offset === undefined) continue
    assert.ok(parts.length, p.id + ' has no part')
    for (const part of parts) {
      const from = part.from ?? part.instances?.[0]?.from
      assert.ok(from && from.source === p.id && levels.includes(from.confidence) && from.date, p.id + ' provenance')
      assert.notEqual(from!.confidence, 'measured', p.id + ' has no measured place')
      assert.equal(part.signs.length, 0)
    }
    // Everything stands on its own side of the street, behind the walk's edge.
    const solid = parts.find((part) => !part.instances && part.faces.length)
    if (solid) {
      const at = span(solid)
      assert.ok(Math.sign(at.d[0]) === p.side && Math.sign(at.d[1]) === p.side, p.id + ' side')
      assert.ok(Math.min(Math.abs(at.d[0]), Math.abs(at.d[1])) >= walkEdge(p.station!, p.side!) - 0.2, `${p.id} stands in the roadway`)
    }
  }
  // Repeated things are drawn once and copied.
  // (The pickets of the Bay Isle court are part of that building's model since December 2026.)
  for (const name of ['Traffic post', 'Bollard', 'Festoon bulb']) {
    const proto = model.find((p) => p.instances && p.name.startsWith(name))!
    assert.ok(proto.instances!.length >= 5 && proto.faces.length <= 60, `${name}: ${proto.instances!.length} copies of ${proto.faces.length} faces`)
  }
  // The 7-Eleven rows stand on the east side, where 311 is.
  assert.equal(placed.find((p) => p.id === 'fur-6227')!.side, 1)
  assert.equal(placed.find((p) => p.id === 'fur-6228')!.side, 1)
})

test('umbrellas take the colours the survey read, today only', () => {
  for (const [id, shade] of Object.entries(umbrellas)) {
    assert.ok(survey.furniture.some((f) => f.id === shade.row), shade.row)
    const look = record.find((f) => f.building === id)!.looks.at(-1)!
    const cloths = (faces: typeof look.faces) => faces.flatMap((face) => face.items.flatMap((i) => (i.kind === 'tables' ? i.at.map(() => i.cloth) : [])))
    const now = today(id, look)!
    assert.ok(now.rows.includes(shade.row))
    const drawn = cloths(now.look.faces)
    assert.equal(drawn.length, cloths(look.faces).length + (shade.more?.length ?? 0))
    assert.ok(drawn.every((c) => shade.cloths.includes(c)), id)
    for (const c of shade.cloths) assert.ok(drawn.length < shade.cloths.length || drawn.includes(c), `${id} ${c}`)
  }
})

test('rooftop units stand on the Village roofs where the lidar shows them, today only', () => {
  const model: Model = []
  buildings(model, present, atlas.buildings)
  const roofs = model.filter((p) => p.name === 'Rooftop units')
  assert.equal(roofs.length, record.length)
  let found = 0
  for (const p of roofs) {
    const b = sceneBuilding(p.ref!)!
    assert.ok(p.from && /lidar/i.test(p.from.source) && /aerial/i.test(p.from.source) && p.from.confidence === 'estimated')
    assert.ok(span(p).top <= 0.16 + b.height.top + 1.6, `${p.ref} plant stands ${span(p).top.toFixed(1)} m`)
    // What the lidar found on the roof of its own accord is in the shop's table, within a unit's own width of the place.
    for (const u of b.roof.units ?? []) if (shops[p.ref!].things.some(([, s, o]) => Math.hypot(s - u.s, o - Math.abs(u.d)) < 0.75)) found++
  }
  // The rest of what it found are parapets, towers and a chimney, and lie along the edges.
  assert.ok(found >= 34, `${found} of the units the lidar found are drawn`)
  const past: Model = []
  buildings(past, 2024, atlas.buildings)
  assert.ok(!past.some((p) => p.name === 'Rooftop units'))
})

test('everything in the present scene says where it comes from', () => {
  const scene = exchange(present, atlas.buildings)
  for (const p of scene.parts) {
    if (p.instances) {
      for (const i of p.instances) assert.ok(i.from.source && i.from.date && levels.includes(i.from.confidence), p.name)
      continue
    }
    assert.ok(p.from, p.name + ' carries no provenance')
    assert.ok(p.from!.source && p.from!.date && levels.includes(p.from!.confidence), p.name)
  }
})

test('the scale figures are a 1.8 m person and a 4.5 m car, and are no part of the record', () => {
  const model: Model = []
  scaleFigures(model)
  const person = span(model.find((p) => p.name.includes('person'))!)
  assert.ok(Math.abs(person.top - step - figures.person) < 0.21, `person and staff stand ${(person.top - step).toFixed(2)} m`)
  const body = model.find((p) => p.name.includes('person'))!
  const head = Math.max(...corners(body.faces.filter(([paint]) => paint === '#d4552f')).map((c) => c[1])) - 0.76 - step
  assert.ok(Math.abs(head - 1.8) < 0.005, `the person is ${head} m tall`)
  const car = span(model.find((p) => p.name.includes('car'))!)
  assert.ok(Math.abs(car.s[1] - car.s[0] - 4.5) < 0.01 && Math.abs(car.d[1] - car.d[0] - 1.8) < 0.01 && Math.abs(car.top - 1.45) < 0.01)
  assert.ok(Math.abs(figures.station - length / 2) < 120)
  const scene = exchange(present, atlas.buildings)
  assert.ok(!scene.parts.some((p) => p.name.startsWith('Scale figure')))
})
