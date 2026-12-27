// The south end of today's island: what stands and lies about from the old seaplane ramp to the yard of the yacht club
// (src/atlas/south-end.ts, data/scene/south-end-2026.json, data/scene/places/south-end.json).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as T from 'three'
import { local } from '../src/atlas/geo'
import { Sheet, type XY } from '../src/atlas/sheet'
import { presentShore, slopeAt } from '../src/atlas/shore'
import { draw, lampsOf, rampAt, south, southEnd, southOf, Sunk } from '../src/atlas/south-end'
import { afloat, club, fixed, rampDocks } from '../src/atlas/marina'
import { trailers } from '../src/atlas/trailers'
import { waterLevel } from '../src/atlas/water'
import { grounds } from '../src/content/grounds'

type Sourced = { source?: string; date?: string; confidence?: string }
const file = (name: string) => JSON.parse(readFileSync(`data/scene/${name}.json`, 'utf8'))
const record = file('south-end-2026'),
  place = file('places/south-end')
const at = (p: number[]) => local(p as [number, number]) as XY
const within = ([x, z]: XY, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > z !== ring[j][1] > z && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit
  return hit
}
const ashore = (p: XY) => presentShore.some((ring) => within(p, ring))
const toLine = ([x, z]: XY, [ax, az]: XY, [bx, bz]: XY) => {
  const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)))
  return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az))
}
const along = (line: XY[], step = 1) => line.slice(1).flatMap((b, i) => {
  const a = line[i],
    n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step))
  return Array.from({ length: n }, (_, k): XY => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n])
})
const road = (place.grounds.paving as { id: string; use: string; ring: number[][] }[]).find((p) => p.use === 'road')!.ring.map(at)

test('the south end: every group and every row says where it comes from, and lies there', () => {
  const vouched = (row: Sourced, what: string) => {
    assert.ok(row.source && row.source in { ...record.sources, ...place.sources }, `${what} names no source`)
    assert.ok(row.date && ['measured', 'interpreted', 'estimated'].includes(row.confidence!), what)
  }
  const { club, ...groups } = record
  for (const [name, group] of [...Object.entries(groups), ...Object.entries(club)] as [string, Sourced][]) if (typeof group === 'object' && name !== 'sources') vouched(group, name)
  for (const [kind, rows] of Object.entries(place.grounds) as [string, (Sourced & { id: string })[]][]) for (const row of rows) vouched(row, `${kind} ${row.id}`)
  const ids = [...record.things.rows, ...club.things.rows, ...record.posts.rows, ...record.rails.rows].map((row: { id: string }) => row.id)
  assert.equal(new Set(ids).size, ids.length, 'two rows of one name')
  // Longitude first, and all of it south of the airport, from the lots of shell on the shore road to the wall in the channel.
  const places: number[][] = []
  const walk = (v: unknown) => {
    if (!Array.isArray(v)) return void (v && typeof v === 'object' && Object.values(v).forEach(walk))
    if (v.length >= 2 && typeof v[0] === 'number' && typeof v[1] === 'number' && v[0] < -80) places.push(v)
    else v.forEach(walk)
  }
  walk(record)
  walk(place.grounds)
  assert.ok(places.length > 1200)
  for (const [lon, lat] of places) assert.ok(lon > -82.4545 && lon < -82.4445 && lat > 27.9065 && lat < 27.9166, `${lon}, ${lat}`)
})

test('the south end: the posts along the road stand in their rows, each in the grass and none in the way', () => {
  const posts = south.posts.flatMap((row) => row.at)
  assert.equal(posts.length, 556)
  const filled = record.posts.rows.reduce((n: number, row: { filled?: number[] }) => n + (row.filled?.length ?? 0), 0)
  assert.ok(filled <= 80, `${filled} posts filled in where a tree or a car hid them`)
  for (const { id, at: row } of south.posts) {
    for (const p of row) {
      assert.ok(ashore(p), `${id}: a post in the water at ${p}`)
      assert.ok(!within(p, road), `${id}: a post in the road at ${p.map((v) => v.toFixed(1))}`)
    }
    const steps = row.slice(1).map((p, i) => Math.hypot(p[0] - row[i][0], p[1] - row[i][1])).sort((a, b) => a - b)
    assert.ok(steps[0] > 0.9 && steps[steps.length >> 1] < 2, `${id}: a post every ${steps[steps.length >> 1].toFixed(2)} m, two of them ${steps[0].toFixed(2)} m apart`)
  }
})

test('the south end: every thing stands on the ground it was seen on, and no sign says what no source shows', () => {
  for (const thing of [...south.things, ...south.yard]) {
    // The rings of the club's launches lie on the boards of the dinghy pier, and everything else on the ground.
    const onDock = club.docks.some((d) => d.line.slice(1).some((q, i) => toLine(thing.at, d.line[i], q) < d.width / 2 + 0.2))
    assert.ok(thing.kind === 'float' ? onDock || ashore(thing.at) : ashore(thing.at), `${thing.id} stands in the water`)
    if (!['stop', 'truck'].includes(thing.kind)) assert.ok(!within(thing.at, road), `${thing.id} stands in the road`)
    const s = new Sheet()
    draw(s, thing, 7)
    const g = s.geometry()
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    assert.ok(g.getAttribute('position').count >= 18, `${thing.id} is nothing`)
    // A bench on the bank stands on the bank, as low as that is.
    const ground = ['bench', 'table'].includes(thing.kind) ? Math.min(0.5, slopeAt(thing.at[0], thing.at[1]) ?? 0.5) : 0.5
    assert.ok(min.y > ground - 0.1 && max.y < ground + thing.high + 0.35 && max.y > ground + thing.high * 0.6, `${thing.id} stands ${min.y.toFixed(2)} to ${max.y.toFixed(2)}`)
    const reach = Math.max(thing.long, thing.wide, thing.kind === 'mast' || thing.kind === 'lamp' ? 3.4 : 1.4) * 1.5
    assert.ok(max.x - min.x < reach + 0.3 && max.z - min.z < reach + 0.3, `${thing.id} is ${(max.x - min.x).toFixed(1)} by ${(max.z - min.z).toFixed(1)} m`)
    g.dispose()
  }
  // Where the lidar has a thing, it is as high as the lidar has it.
  let checked = 0
  for (const row of record.things.rows as { id: string; size: number[]; lidar?: number }[]) if (row.lidar) (checked++, assert.ok(Math.abs(row.size[2] - row.lidar) < 0.3, row.id))
  assert.ok(checked >= 12)
  // The only words are the two that the photograph shows on the road at the club's gate.
  assert.deepEqual(south.words.map((w) => w.text), ['10', 'MPH'])
  assert.ok(!JSON.stringify(record.things).includes('"text"'))
})

test('the south end: the club’s gate stands across the end of the road, and leaves the road open', () => {
  const [north, southern] = south.gate.walls as [XY, XY][]
  const [a, b] = south.gate.strip as [XY, XY]
  // The strip of yellow runs from the one wall to the other, and is as wide as the road there.
  const wide = Math.hypot(b[0] - a[0], b[1] - a[1])
  assert.ok(wide > 4.4 && wide < 7.5, `${wide.toFixed(1)} m between the walls`)
  assert.ok(Math.min(toLine(a, ...north), toLine(b, ...north)) < 0.8 && Math.min(toLine(a, ...southern), toLine(b, ...southern)) < 1.2)
  const mid: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  // By day it stands open: the leaf lies behind the wall and not across the road.
  assert.ok(toLine(mid, ...(south.gate.leaf as [XY, XY])) > 2.2)
  for (const [p, q] of [north, southern]) for (const at of [p, q]) assert.ok(ashore(at))
  // Neither wall is drawn a second time with the fences of the grounds.
  for (const row of grounds.barriers) for (let i = 0; i + 1 < row.p.length; i += 2) assert.ok(Math.hypot(row.p[i] / 10 - mid[0], row.p[i + 1] / 10 - mid[1]) > 2.6, `a ${row.k} across the gate`)
})

test('the south end: the ways of the rigs keep to the ground, clear of what stands there', () => {
  const { rigs } = record as { rigs: { road: number[][]; arrive: number[][]; again: number[][]; out: number[][]; lanes: { id: string; back: number[][]; water: number[]; stop: number[] }[]; stalls: { id: string; nose: number[]; tail: number[]; into: number[][]; leave: number[][] }[] } }
  assert.equal(rigs.lanes.length, 2)
  assert.ok(rigs.stalls.length >= 6 && rigs.stalls.length <= 10)
  for (const line of [rigs.road, rigs.arrive, rigs.again, rigs.out, ...rigs.stalls.flatMap((s) => [s.into, s.leave])]) for (const p of along(line.map(at))) assert.ok(ashore(p), `a rig drives into the water at ${p.map((v) => v.toFixed(1))}`)
  // The lanes lie side by side, wide enough for a trailer each, and run down to where the trailer is under water.
  const [one, two] = rigs.lanes
  const gap = toLine(at(one.water), at(two.back.at(-3)!), at(two.stop))
  assert.ok(gap > 2.6 && gap < 8.5, `${gap.toFixed(1)} m between the lanes`)
  for (const lane of rigs.lanes) assert.ok(!ashore(at(lane.stop)) || Math.min(...presentShore.flatMap((ring) => ring.map((p, i) => toLine(at(lane.stop), p, ring[(i + 1) % ring.length])))) < 6, lane.id)
  // A stall holds a pickup and its trailer, and no trailer of the photograph stands in it.
  for (const { id, nose, tail } of rigs.stalls) {
    const [p, q] = [at(nose), at(tail)]
    assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > 10, id)
    for (const t of trailers) for (const c of along([t.hitch, t.end])) assert.ok(toLine(c, p, q) > 1.6, `${t.id} stands in ${id}`)
  }
})

test('the south end: the ramp is grooved, dries toward the lot and goes on under the water', () => {
  const { sheet, film } = southOf()
  const g = sheet.geometry()
  const [place, tone] = [g.getAttribute('position'), g.getAttribute('color')]
  assert.ok(Array.from(place.array).every(Number.isFinite))
  const [[e0, e1], [w0, w1]] = [south.ramp.edge, south.ramp.water] as [XY, XY][]
  const [head, foot]: XY[] = [[(e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2], [(w0[0] + w1[0]) / 2, (w0[1] + w1[1]) / 2]]
  const deep = Math.hypot(foot[0] - head[0], foot[1] - head[1])
  const share = (x: number, z: number) => ((x - head[0]) * (foot[0] - head[0]) + (z - head[1]) * (foot[1] - head[1])) / deep ** 2
  const on = (x: number, z: number) => within([x, z], [e0, e1, [w1[0] * 1.2 - e1[0] * 0.2, w1[1] * 1.2 - e1[1] * 0.2], [w0[0] * 1.2 - e0[0] * 0.2, w0[1] * 1.2 - e0[1] * 0.2]])
  const [dry, wet]: number[][] = [[], []]
  let low = Infinity
  for (let i = 0; i < place.count; i += 3) {
    const [x, y, z] = [0, 1, 2].map((k) => (place.getComponent(i, k) + place.getComponent(i + 1, k) + place.getComponent(i + 2, k)) / 3)
    if (!on(x, z) || y > 0.9) continue
    low = Math.min(low, y)
    const t = share(x, z),
      light = tone.getX(i) + tone.getY(i) + tone.getZ(i)
    if (t < 0.3) dry.push(light)
    else if (t > 0.85) wet.push(light)
  }
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
  assert.ok(dry.length > 20 && wet.length > 20, `${dry.length} and ${wet.length} triangles of ramp`)
  assert.ok(mean(wet) < mean(dry) * 0.62, `${mean(wet).toFixed(2)} at the water against ${mean(dry).toFixed(2)} at the top`)
  assert.ok(low < waterLevel - 0.02, `the concrete ends at ${low.toFixed(2)} over a water at ${waterLevel}`)
  assert.ok(!film.empty)
  g.dispose()
})

test('the south end: one thing to draw from afar and squares close to, within its budget, and all of it given back', () => {
  const it = southEnd()
  assert.equal(it.group.name, 'South end')
  const meshes: T.Mesh[] = []
  it.group.traverse((o) => void (o instanceof T.Mesh && meshes.push(o)))
  const shown = () => it.group.children.filter((o) => o.visible)
  const triangles = (m: T.Mesh) => (m.geometry.index ? m.geometry.drawRange.count === Infinity ? m.geometry.index.count : Math.min(m.geometry.index.count, m.geometry.drawRange.count) : m.geometry.getAttribute('position').count) / 3
  // At zoom 2 on a laptop's screen a meter is a third of a pixel: next to nothing here is as wide as that, and it throws no shadow of its own.
  it.detail(0.33, false)
  assert.equal(shown().length, 1)
  const far = shown()[0] as T.Mesh
  assert.ok(far instanceof T.Mesh && !far.castShadow)
  const afar = triangles(far)
  assert.ok(afar < 12000, `${afar} triangles from afar`)
  assert.ok(it.detail(12, true))
  assert.ok(!it.detail(12, true), 'the same view again changes nothing')
  assert.ok(!far.visible && it.casting.every((g) => g.visible))
  const whole = far.geometry.getAttribute('position').count / 3
  assert.ok(whole < 70000, `${whole} triangles in all`)
  // Close to it lies in many squares, so that a view draws those it has in it.
  const squares = it.casting.flatMap((g) => g.children.filter((o): o is T.Mesh => o instanceof T.Mesh))
  assert.ok(squares.length >= 8, `${squares.length} squares`)
  let gone = 0
  const all = new Set(meshes.map((m) => m.geometry))
  for (const g of all) g.addEventListener('dispose', () => gone++)
  it.dispose()
  assert.equal(gone, all.size)
})

test('the south end: no bay is painted where the photograph has none, on the water, on the sand or on the grass', () => {
  // A rule of the compile step once ruled bays along the box round every lot without paint: a row of thin white dashes afloat beside the dog beach and off the ramp.
  const painted = grounds.stalls.flatMap(({ p }) => p).map((p): XY => [(p[0] + p[2]) / 20, (p[1] + p[3]) / 20])
  const here = painted.filter(([x, z]) => x > 990 && z > 1100)
  for (const p of here) assert.ok(ashore(p), `a bay afloat at ${p.map((v) => v.toFixed(1))}`)
  assert.equal(here.length, 0, `${here.length} painted bays in lots that have none`)
})

/** The place at a share of the ramp's width and so many meters down from its top edge. */
const onRamp = (u: number, m: number): XY => {
  const [[e0, e1], [w0, w1]] = [south.ramp.edge, south.ramp.water] as [XY, XY][]
  const long = Math.hypot(w1[0] - e1[0], w1[1] - e1[1])
  return [e0[0] + (e1[0] - e0[0]) * u + ((w1[0] - e1[0]) / long) * m, e0[1] + (e1[1] - e0[1]) * u + ((w1[1] - e1[1]) / long) * m]
}

test('the south end: the boat ramp is one plane that goes into the water, with no lip and no edge at the waterline', () => {
  const [[e0, e1], [w0, w1]] = [south.ramp.edge, south.ramp.water] as [XY, XY][]
  // The slab the shore has there, which once stood out over the slope as a pale lip with a dark underside.
  const slab: XY[] = [[1177, 1237], [1183.7, 1232.4], [1191.8, 1244.8], [1185, 1249.4]]
  for (const u of [0.02, 0.25, 0.5, 0.75, 0.98]) {
    const wet = Math.hypot(w0[0] + (w1[0] - w0[0]) * u - e0[0] - (e1[0] - e0[0]) * u, w0[1] + (w1[1] - w0[1]) * u - e0[1] - (e1[1] - e0[1]) * u)
    let before = Infinity
    const falls: number[] = []
    for (let m = 0.05; m < wet + 3; m += 0.25) {
      const p = onRamp(u, m),
        y = rampAt(...p)!
      assert.ok(y <= before + 1e-9, `it rises at ${p}`)
      if (y < before - 1e-6 && Number.isFinite(before)) falls.push(before - y)
      before = y
      if (within(p, slab)) assert.ok(y > 0.664, `the slab of the shore stands out over it at ${p.map((v) => v.toFixed(1))}`)
      if (y > waterLevel) assert.ok(y > (slopeAt(...p) ?? -9) + 0.01, `it lies under the bank at ${p.map((v) => v.toFixed(1))}`)
    }
    // Once it falls it falls evenly, and it is at the level of the water where the photograph has the water.
    assert.ok(Math.max(...falls.slice(1, -1)) - Math.min(...falls.slice(1, -1)) < 1e-6)
    assert.ok(Math.abs(rampAt(...onRamp(u, wet))! - waterLevel) < 0.02)
    assert.ok(rampAt(...onRamp(u, wet + 1.5))! < waterLevel - 0.3)
  }
  assert.equal(rampAt(1150, 1250), undefined)
  // Nothing drawn between its sides stands over it, from the asphalt to under the water.
  const g = southOf().sheet.geometry()
  const place = g.getAttribute('position')
  for (let i = 0; i < place.count; i += 3) {
    const [x, y, z] = [0, 1, 2].map((k) => (place.getComponent(i, k) + place.getComponent(i + 1, k) + place.getComponent(i + 2, k)) / 3)
    const [a, b] = [onRamp(0.04, 0.3), onRamp(0.96, 0.3)]
    if (!within([x, z], [a, b, onRamp(0.96, 7.8), onRamp(0.04, 6)])) continue
    assert.ok(y < rampAt(x, z)! + 0.04, `something ${(y - rampAt(x, z)!).toFixed(2)} m over the concrete at ${x.toFixed(1)}, ${z.toFixed(1)}`)
  }
  g.dispose()
  // The two walks beside it are concrete, and each way down to the docks begins on one and not over the water.
  for (const { head } of rampDocks.gangways) assert.ok(south.ramp.abutments.some((ring) => within(head, ring as XY[]) || ring.some((p, i) => toLine(head, p as XY, ring[(i + 1) % ring.length] as XY) < 0.35)), `a way down begins over the water at ${head}`)
})

test('the south end: the ramp shows under the water as a paler ground that is gone some ten meters out', () => {
  const g = southOf().sunk.geometry()
  const [place, tone] = [g.getAttribute('position'), g.getAttribute('color')]
  assert.equal(tone.itemSize, 4)
  assert.ok(Array.from(place.array).every(Number.isFinite) && Array.from(tone.array).every((v) => v >= 0 && v <= 1))
  /** How much the film covers near a place. */
  const cover = (p: XY) => {
    const near = Array.from({ length: place.count }, (_, i) => i).filter((i) => Math.hypot(place.getX(i) - p[0], place.getZ(i) - p[1]) < 1.1 && place.getY(i) < waterLevel + 0.05)
    return near.length ? near.reduce((n, i) => n + tone.getW(i), 0) / near.length : 0
  }
  const [close, middle, far, gone] = [7.4, 12, 15.5, 20].map((m) => cover(onRamp(0.5, m)))
  assert.ok(close > 0.85 && close > middle && middle > far && far > gone && gone === 0, [close, middle, far, gone].map((v) => v.toFixed(2)).join(' '))
  // What lies on the bay lies close over it, and what lies on the bank close over the bank.
  for (let i = 0; i < place.count; i += 3) {
    const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)]
    assert.ok(y - Math.max(slopeAt(x, z) ?? 0.5, waterLevel) < 0.05 && y >= waterLevel, `${x.toFixed(1)}, ${y.toFixed(2)}, ${z.toFixed(1)}`)
  }
  g.dispose()
  // A net is wound to face up whichever way round it is laid.
  for (const flip of [1, -1]) {
    const one = new Sunk()
    one.net(1, 1, (i, k) => [i * flip, k], () => ['#ffffff', 1])
    const p = one.geometry().getAttribute('position')
    const [ax, az, bx, bz] = [p.getX(1) - p.getX(0), p.getZ(1) - p.getZ(0), p.getX(2) - p.getX(0), p.getZ(2) - p.getZ(0)]
    assert.ok(az * bx - ax * bz > 0, `a net laid ${flip} faces down`)
  }
})

test('the south end: the docks at the ramp are whole, joined, and carry what holds them', () => {
  // Each run is one float round its corner: no two of them lie over one another there and no step sticks out.
  assert.equal(rampDocks.runs.length, 2)
  for (const { line } of rampDocks.runs) assert.equal(line.length, 3)
  const [a, b] = [rampDocks.platform.a, rampDocks.platform.b]
  const [run] = rampDocks.runs
  // The low platform lies in the corner of the north float: its side against the long leg and its end against the short one, with no water between them.
  const [far, corner, foot] = run.line
  for (const [off, what] of [[toLine(a, far, corner) - (run.wide + rampDocks.platform.wide) / 2, 'one end'], [toLine(b, far, corner) - (run.wide + rampDocks.platform.wide) / 2, 'the other end'], [toLine(b, corner, foot) - run.wide / 2, 'its foot']] as const)
    assert.ok(Math.abs(off) < 0.15, `the platform lies ${off.toFixed(2)} m from the float at ${what}`)
  const g = southOf().sheet.geometry()
  const place = g.getAttribute('position')
  const near = (p: XY, reach: number, low: number, high: number) => {
    let n = 0
    for (let i = 0; i < place.count; i += 3) if (Math.hypot(place.getX(i) - p[0], place.getZ(i) - p[1]) < reach && place.getY(i) > low && place.getY(i) < high) n++
    return n
  }
  for (const p of rampDocks.piles) assert.ok(near(p, 0.6, afloat, afloat + 0.2) >= 10, `no collar round the pile at ${p}`)
  g.dispose()
})

test('the south end: from the quay of the club steps go down to its two low docks, each flight from where the last one ends', () => {
  const low = club.docks.filter((d) => d.low)
  assert.deepEqual(low.map((d) => d.id), ['small dock', 'sheltered dock'])
  const steps = Object.fromEntries(south.steps.map((s) => [s.id, s]))
  const gap = (p: XY, q: XY) => Math.hypot(p[0] - q[0], p[1] - q[1])
  const flight = ['head of the walk', 'upper flight', 'landing', 'lower flight'].map((id) => steps[id])
  for (let i = 1; i < flight.length; i++) {
    assert.ok(gap(flight[i - 1].to as XY, flight[i].from as XY) < 0.4, flight[i].id)
    assert.equal(flight[i].top, flight[i - 1].foot, flight[i].id)
  }
  // The first flight ends on the one dock and the other on its neighbor, at the level of the dock.
  for (const [last, dock] of [[flight[3], low[0]], [steps['landing of the sheltered dock'], low[1]]] as const) {
    assert.equal(last.foot, 'dock')
    assert.ok(Math.min(...dock.line.slice(1).map((q, i) => toLine(last.to as XY, dock.line[i], q))) < dock.width / 2 + 0.3, `${last.id} ends beside the dock`)
  }
  assert.ok(fixed - afloat > 0.6)
  // The three hoists stand on the three raised blocks, and the corners of the quay are corners.
  assert.equal(south.quay.blocks.length, club.hoists.length)
  for (const { foot, on } of club.hoists) assert.ok(south.quay.blocks.some(({ ring, high }) => within(foot, ring as XY[]) && Math.abs(high - on) < 0.01))
  const edge = south.quay.edge as XY[]
  const turns = edge.slice(1, -1).map((p, i) => {
    const [a, b] = [edge[i], edge[i + 2]]
    return Math.abs(((Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0])) * 180) / Math.PI) % 360
  })
  assert.ok(turns.filter((t) => Math.min(t, 360 - t) > 60).length >= 3, `the quay turns by ${turns.map((t) => t.toFixed(0))} degrees`)
})

test('the south end: the wall in the water stands on the bottom, and of the old piers only what is left is drawn', () => {
  const g = southOf().sheet.geometry()
  const place = g.getAttribute('position')
  const heights = (p: XY, reach: number) => {
    const all: number[] = []
    for (let i = 0; i < place.count; i++) if (Math.hypot(place.getX(i) - p[0], place.getZ(i) - p[1]) < reach) all.push(place.getY(i))
    return all
  }
  const { line, top } = rampDocks.wall
  for (const p of along(line, 9)) {
    const all = heights(p, 1.3)
    assert.ok(Math.min(...all) < waterLevel - 0.1, `it hangs over the water at ${p.map((v) => v.toFixed(0))}`)
    assert.ok(Math.max(...all) > top - 0.2 && Math.max(...all) < top + 0.35, `it stands ${Math.max(...all).toFixed(2)} at ${p.map((v) => v.toFixed(0))}`)
  }
  // The south pier beside the seaplane ramp has lost more planks than it has kept.
  for (const { id, line: [a, b], width, whole } of south.seaplane.piers) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    let boards = 0
    const f = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    for (let i = 0; i < place.count; i += 3) {
      if (Math.abs(place.getY(i) - (fixed - 0.1)) > 0.01 || place.getY(i + 1) !== place.getY(i) || place.getY(i + 2) !== place.getY(i)) continue
      const [x, z] = [(place.getX(i) + place.getX(i + 1) + place.getX(i + 2)) / 3, (place.getZ(i) + place.getZ(i + 1) + place.getZ(i + 2)) / 3]
      if (toLine([x, z], a, b) > width / 2) continue
      const [ux, uz, vx, vz] = [place.getX(i + 1) - place.getX(i), place.getZ(i + 1) - place.getZ(i), place.getX(i + 2) - place.getX(i), place.getZ(i + 2) - place.getZ(i)]
      boards += Math.abs(ux * vz - uz * vx) / 2
    }
    const share = boards / (long * width)
    const kept = whole.reduce((n, [from, to]) => n + to - from, 0)
    assert.ok(share > 0.2 && share < 0.62 && share > kept, `${id}: ${(share * 100).toFixed(0)}% of its planks are there`)
  }
  g.dispose()
})

test('the south end: one road goes round the airfield, dashed all along, and the lots of shell are no parking lots with bays', () => {
  const paving = place.grounds.paving as { id: string; use: string; surface: string; ring: number[][] }[]
  const round = paving.find((p) => p.id === 'pav-se-10800-11500')!.ring.map(at)
  // Where three pieces met, at two joints, it is now as wide as on either side.
  const dashes = (place.grounds.paint as { color: string; line: number[][] }[]).filter((p) => p.color === 'yellow').map((p) => p.line.map(at) as [XY, XY]).filter(([a, b]) => within([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], round))
  assert.ok(dashes.length >= 60, `${dashes.length} dashes`)
  for (const [a, b] of dashes) {
    const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    const off = [...round.keys()].map((i) => toLine([mx, mz], round[i], round[(i + 1) % round.length]))
    assert.ok(Math.min(...off) > 1.8 && Math.min(...off) < 5.5, `a dash ${Math.min(...off).toFixed(1)} m from the edge at ${mx.toFixed(0)}, ${mz.toFixed(0)}`)
  }
  const shell = paving.filter((p) => p.surface === 'shell').map((p) => ({ id: p.id, use: p.use, ring: p.ring.map(at) }))
  assert.equal(shell.length, 2)
  const posts = south.posts.flatMap((row) => row.at) as XY[]
  for (const { id, use, ring } of shell) {
    // A service road takes the marks the photograph has and no others (scripts/compile-grounds.mjs), and shell has no joints.
    assert.equal(use, 'service', id)
    assert.ok(!grounds.stalls.some(({ p }) => p.some((q) => within([(q[0] + q[2]) / 20, (q[1] + q[3]) / 20], ring))), `${id} has painted bays`)
    const close = posts.filter((p) => ring.some((q, i) => toLine(p, q, ring[(i + 1) % ring.length]) < 3))
    assert.ok(close.length >= 25 && !close.some((p) => within(p, ring) && ring.every((q, i) => toLine(p, q, ring[(i + 1) % ring.length]) > 1.2)), `${id}: ${close.length} posts round it`)
  }
})

test('the south end: after dark the masts by the lot and the lamp of the club burn, and by day nothing of them is drawn', () => {
  const lamps = lampsOf()
  const lit = new Set(lamps.map((l) => l.id.replace(/-\d$/, '')).filter((id) => id.startsWith('mast')))
  assert.equal(lit.size, 2)
  assert.equal(lamps.filter((l) => l.id.startsWith('lamp')).length, [...south.things, ...south.yard].filter((t) => t.kind === 'lamp').length)
  for (const { head, pool, reach } of lamps) assert.ok(head[1] > 4 && head[1] < 11 && ashore([pool[0], pool[2]]) && reach < 20)
  const it = southEnd()
  const burning = () => { const seen: T.Object3D[] = []; it.group.traverse((o) => void (o.name === 'Lamps of the south end' && o.visible && seen.push(o))); return seen.length }
  it.glow(0)
  assert.equal(burning(), 0)
  it.glow(1)
  assert.equal(burning(), 1)
  it.glow(0)
  assert.equal(burning(), 0)
  it.dispose()
})

test('the south end: what lies flat looks up, so that no shadow of its own lies on it in stripes', () => {
  const g = southOf().sheet.geometry()
  const [place, normal] = [g.getAttribute('position'), g.getAttribute('normal')]
  // Every triangle near the ground, by which way it looks. The bottom of a post or of a beam looks down and may: its own top lies over it.
  const all = Array.from({ length: place.count / 3 }, (_, t) => {
    const ring = [0, 1, 2].map((k): XY => [place.getX(t * 3 + k), place.getZ(t * 3 + k)])
    return { ring, up: normal.getY(t * 3), y: place.getY(t * 3), wide: Math.abs((ring[1][0] - ring[0][0]) * (ring[2][1] - ring[0][1]) - (ring[1][1] - ring[0][1]) * (ring[2][0] - ring[0][0])) / 2 }
  })
  // The blue squares in the two bays for the disabled are left out: they are drawn by bays.ts, as in every lot of the island.
  const blue = (record.bays.rows as number[][]).map(at)
  const down = all.filter((t) => t.up < -0.8 && t.y < 0.8 && t.wide > 0.12 && !blue.some((p) => Math.hypot(t.ring[0][0] - p[0], t.ring[0][1] - p[1]) < 3))
  const tops = all.filter((t) => t.up > 0.8)
  const wrong = down.filter(({ ring, y }) => {
    const middle: XY = [(ring[0][0] + ring[1][0] + ring[2][0]) / 3, (ring[0][1] + ring[1][1] + ring[2][1]) / 3]
    return !tops.some((t) => t.y > y + 0.01 && t.y < y + 3 && within(middle, t.ring))
  })
  assert.deepEqual(wrong.map((t) => `${t.ring[0].map((v) => v.toFixed(1))} at ${t.y.toFixed(2)}`), [])
  g.dispose()
})
