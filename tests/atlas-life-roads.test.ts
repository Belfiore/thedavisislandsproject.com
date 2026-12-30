// The island's streets as a graph for map life (src/atlas/life/roads.ts), from the atlas's own
// lines: which stretches are bridge spans, which way the one-way stretches run, and routes that
// keep to the right.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { local, type AtlasData } from '../src/atlas/geo'
import { drive, driven, gates, lane, legs, network, reach, travelled, within, type Edge } from '../src/atlas/life/roads'
import { along, going, place, pose, ride, speedAt, when } from '../src/atlas/paths'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const net = network(atlas, travelled)
const land = atlas.land.map((ring) => ring.map((p) => local(p) as [number, number]))
const onLand = (x: number, z: number) =>
  land.some((ring) => {
    let hit = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[i],
        [bx, bz] = ring[j]
      if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
    }
    return hit
  })
const isDriven = (e: Edge) => (driven as string[]).includes(e.kind)

test('the graph joins every way at the points they share', () => {
  assert.ok(net.x.length > 900 && net.edges.length > 1200)
  for (const e of net.edges) {
    assert.ok(e.length > 0)
    assert.ok(Math.hypot(e.line[0][0] - net.x[e.a], e.line[0][1] - net.z[e.a]) < 0.01)
    assert.ok(Math.hypot(e.line.at(-1)![0] - net.x[e.b], e.line.at(-1)![1] - net.z[e.b]) < 0.01)
  }
})

test('the two bridge spans are one-way and run opposite ways, and nothing else on the land is a bridge', () => {
  const spans = net.edges.filter((e) => e.bridge && isDriven(e) && e.kind !== 'service')
  assert.ok(spans.length >= 2)
  assert.ok(spans.every((e) => e.oneway))
  const gate = gates(net)
  assert.equal(gate.on.length, 1)
  assert.equal(gate.off.length, 1)
  // The two gates are the ends of the spans out over the water, side by side.
  for (const j of [...gate.on, ...gate.off]) assert.ok(!onLand(net.x[j], net.z[j]))
  assert.ok(Math.hypot(net.x[gate.on[0]] - net.x[gate.off[0]], net.z[gate.on[0]] - net.z[gate.off[0]]) < 150)
  // A stretch with every point on the land is never called a bridge.
  for (const e of net.edges) if (e.line.every(([x, z]) => onLand(x, z))) assert.ok(!e.bridge)
})

test('every street junction can be driven to from the bridge and back to it', () => {
  const gate = gates(net)
  const inward = reach(net, gate.on[0], true, isDriven),
    outward = reach(net, gate.off[0], false, isDriven)
  let streets = 0,
    reached = 0
  net.at.forEach((edges, j) => {
    if (!edges.some((i) => net.edges[i].kind === 'residential')) return
    streets++
    if (Number.isFinite(inward.cost[j]) && Number.isFinite(outward.cost[j])) reached++
  })
  assert.ok(streets > 300)
  assert.equal(reached, streets)
})

test('a route follows its stretches end to end and never runs a one-way stretch backwards', () => {
  const gate = gates(net)
  const inward = reach(net, gate.on[0], true, isDriven),
    outward = reach(net, gate.off[0], false, isDriven)
  for (const j of [40, 180, 333, 512, 700, 880]) {
    for (const tree of [inward, outward]) {
      const run = legs(net, tree, j)
      if (!run?.length) continue
      for (const { edge, forward } of run) assert.ok(forward || !edge.oneway, 'a one-way stretch is driven its own way')
      for (let i = 1; i < run.length; i++) {
        const reached: number = run[i - 1].forward ? run[i - 1].edge.b : run[i - 1].edge.a
        const left: number = run[i].forward ? run[i].edge.a : run[i].edge.b
        assert.equal(reached, left)
      }
      const first = run[0].forward ? run[0].edge.a : run[0].edge.b
      const last = run.at(-1)!.forward ? run.at(-1)!.edge.b : run.at(-1)!.edge.a
      assert.equal(first, tree.outward ? gate.on[0] : j)
      assert.equal(last, tree.outward ? j : gate.off[0])
    }
  }
})

test('traffic keeps to the right of a two-way street', () => {
  const edge = net.edges.find((e) => e.kind === 'residential' && !e.oneway && e.length > 60 && e.line.length === 2)!
  const { line } = lane([{ edge, forward: true }], () => 2)
  const [ax, az] = edge.line[0],
    [bx, bz] = edge.line[1]
  const l = Math.hypot(bx - ax, bz - az)
  // To the right of the way it runs: north-bound, east.
  const side = ((line[0][0] - ax) * -(bz - az) + (line[0][1] - az) * (bx - ax)) / l
  assert.ok(Math.abs(side - 2) < 0.01)
})

test('a driven route is timed, starts from rest when asked to, and is the same every time it is made', () => {
  const gate = gates(net)
  const outward = reach(net, gate.off[0], false, isDriven)
  const run = legs(net, outward, 512)!
  const a = drive(run, { from: 0, pull: { from: 1.3 }, step: 10 }),
    b = drive(run, { from: 0, pull: { from: 1.3 }, step: 10 })
  assert.ok(a.duration > 30 && a.duration < 1200)
  assert.ok(a.v[0] < 1)
  assert.ok(Math.max(...a.v) <= 11.001)
  assert.deepEqual(Array.from(a.t), Array.from(b.t))
  assert.deepEqual(Array.from(a.path.x), Array.from(b.path.x))
})

test('a route that leaves out the bridges never touches a span', () => {
  const island = (e: Edge) => isDriven(e) && !e.bridge
  const hub = net.at.findIndex((edges, j) => edges.some((i) => net.edges[i].kind === 'tertiary') && Math.hypot(net.x[j] - 414, net.z[j] + 498) < 120)
  const tree = reach(net, hub, true, island)
  const gate = gates(net)
  assert.ok(!Number.isFinite(tree.cost[gate.on[0]]) && !Number.isFinite(tree.cost[gate.off[0]]))
  let routes = 0
  for (let j = 0; j < net.x.length; j += 17) {
    const run = legs(net, tree, j)
    if (!run) continue
    routes++
    assert.ok(run.every((leg) => !leg.edge.bridge))
  }
  assert.ok(routes > 30)
})

test('a mover looked up from where it was last seen is where a fresh look finds it', () => {
  const tree = reach(net, gates(net).on[0], true, isDriven)
  const end = tree.cost.reduce((best, cost, j) => (Number.isFinite(cost) && cost > 200 && cost < 260 && !net.edges[net.at[j][0]].bridge ? j : best), 0)
  const track = drive(legs(net, tree, end)!)
  assert.ok(track.duration > 60)
  const kept = going(),
    fresh = pose()
  // On, back, over an end and in jumps: the look begins at the stretch the last one found, and it must not show.
  for (const seconds of [0, 0.02, 0.04, 5, 5.5, 60, 12, 11.9, -3, track.duration - 0.01, track.duration, track.duration + 9, 30]) {
    ride(track, seconds, kept)
    place(track.path, along(track, seconds), fresh)
    for (const key of ['x', 'y', 'z', 'turn', 'slope'] as const) assert.ok(Math.abs(kept[key] - fresh[key]) < 1e-9, `${key} at ${seconds}: ${kept[key]} and ${fresh[key]}`)
    assert.ok(Math.abs(kept.d - along(track, seconds)) < 1e-9)
    assert.ok(Math.abs(kept.v - speedAt(track, seconds)) < 1e-9, `${kept.v} and ${speedAt(track, seconds)} at ${seconds}`)
    // And when() is along() the other way round.
    const s = Math.min(track.duration, Math.max(0, seconds))
    assert.ok(Math.abs(when(track, along(track, s)) - s) < 0.02, `${when(track, along(track, s))} for ${s}`)
  }
})

test('a place is on the island by the few edges beside it as it is by the whole outline', () => {
  const ashore = within(land)
  const points = land.flat()
  const [xs, zs] = [0, 1].map((k) => points.map((p) => p[k]))
  const [west, east, north, south] = [Math.min(...xs) - 30, Math.max(...xs) + 30, Math.min(...zs) - 30, Math.max(...zs) + 30]
  // A grid over the island and the water round it, and the outline's own corners, where a band can end.
  const asked: [number, number][] = [...points]
  for (let x = west; x < east; x += 37.3) for (let z = north; z < south; z += 31.7) asked.push([x, z])
  let dry = 0
  for (const [x, z] of asked) {
    assert.equal(ashore(x, z), onLand(x, z), `${x}, ${z}`)
    if (ashore(x, z)) dry++
  }
  assert.ok(dry > 500 && dry < asked.length - 500, `${dry} of ${asked.length} on land`)
})
