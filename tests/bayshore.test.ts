// Bayshore Boulevard where the bridges land, as it is drawn: no lawn through its pavement and no hole in its ground, its wall
// along the water with the rhythm it was measured to have, its buildings on their ground, and no more of it than a phone can
// carry. Reads public/bridges.json and public/port.json, which `npm run catalog` compiles.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { balustersFrom, balustersOf, bayshoreMesh, closeFrom, dashed, edged, groundOf, grown, Outline, panelsOf, settled, standsAt, underPaint } from '../src/atlas/bayshore'
import { farRings, farShore, farTone, farTop } from '../src/atlas/far-shore'
import { portScene } from '../src/atlas/port'
import { number } from '../src/atlas/sheet'
import type { Frame } from '../src/atlas/flora'
import type { Bayshore, Bridges, Paint, RoadRow } from '../src/content/bridges'

type XY = [number, number]
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
const data = read('public/bridges.json') as Bridges
const port = portScene(read('public/port.json'))
const bay = data.bayshore,
  landing = data.landing!
const plan = (flat: number[]): XY[] => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]])
const area = (ring: XY[]) => ring.reduce((sum, [x, z], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * z, 0) / 2
const mix = (a: number, b: number, t: number) => a + (b - a) * t

const mesh = bayshoreMesh(data)
/** How many pieces the close form was built in, and what was shown before it was. */
const early = { sharp: 0, near: false, pieces: 1 }
mesh.detail(frameOf(20), new T.Vector3(-520, 0, -1775))
early.near = mesh.group.children[1].visible
while (mesh.prepare()) early.pieces++
const ground = groundOf(data)

function frameOf(sharp: number): Frame {
  return { sharp, across: 200, deep: 200, bearing: 0, tilt: 0, fall: [0, 0] } as unknown as Frame
}
const form = (name: string) => mesh.group.children.find((g) => g.name === name)!
/** Every geometry under a form once, though the patches of a mesh share one. */
function geometries(root: T.Object3D) {
  const out = new Map<unknown, { name: string; geometry: T.BufferGeometry; count: number }>()
  root.traverse((o) => {
    const m = o as T.InstancedMesh
    const at = m.geometry?.getAttribute('position')
    if (at && !out.has(at)) out.set(at, { name: m.name || m.parent!.name, geometry: m.geometry, count: m.isInstancedMesh ? m.instanceMatrix.count : 1 })
  })
  return [...out.values()]
}
const corners = (g: T.BufferGeometry) => g.getAttribute('position').count / 3

type Hit = { y: number; grass: boolean; name: string }
/** What lies over a place in the close form, the highest first. */
const over = (() => {
  const size = 2
  const cells = new Map<string, { p: number[]; grass: boolean; name: string }[]>()
  for (const { name, geometry } of geometries(form('Bayshore close by'))) {
    if (!/lawns|paving|walls/.test(name)) continue
    const at = geometry.getAttribute('position'),
      stuff = geometry.getAttribute('stuff')
    for (let i = 0; i < at.count; i += 3) {
      const p = [0, 1, 2].flatMap((k) => [at.getX(i + k), at.getY(i + k), at.getZ(i + k)])
      const held = { p, name, grass: /lawns/.test(name) && stuff.getX(i) === number('grass') }
      for (let a = Math.floor(Math.min(p[0], p[3], p[6]) / size); a <= Math.floor(Math.max(p[0], p[3], p[6]) / size); a++)
        for (let b = Math.floor(Math.min(p[2], p[5], p[8]) / size); b <= Math.floor(Math.max(p[2], p[5], p[8]) / size); b++) {
          const key = a + ',' + b
          const list = cells.get(key)
          if (list) list.push(held)
          else cells.set(key, [held])
        }
    }
  }
  return (x: number, z: number): Hit[] => {
    const out: Hit[] = []
    for (const { p, grass, name } of cells.get(Math.floor(x / size) + ',' + Math.floor(z / size)) ?? []) {
      const d = (p[5] - p[8]) * (p[0] - p[6]) + (p[6] - p[3]) * (p[2] - p[8])
      if (Math.abs(d) < 1e-9) continue
      const u = ((p[5] - p[8]) * (x - p[6]) + (p[6] - p[3]) * (z - p[8])) / d,
        v = ((p[8] - p[2]) * (x - p[6]) + (p[0] - p[6]) * (z - p[8])) / d
      // A place on the seam of two triangles belongs to both.
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) out.push({ y: u * p[1] + v * p[4] + (1 - u - v) * p[7], grass, name })
    }
    return out.sort((a, b) => b.y - a.y)
  }
})()
const region = landing.region.map((ring) => new Outline(plan(ring)))
/** Signed metres to the edge of the landing: less than nothing inside it. */
const outside = (x: number, z: number) => Math.min(...region.map((r) => r.off(x, z)))

test('the lawn comes up through no road, no walk and no way of a bridge', () => {
  let seen = 0
  const bad: string[] = []
  for (const road of [ground.north, ground.south])
    for (let i = 0; i + 1 < road.rows.length; i++)
      for (const t of [0, 0.35, 0.7])
        for (const k of [0.01, 0.1, 0.3, 0.5, 0.7, 0.9, 0.99]) {
          const at = (j: number) => road.place(j, mix(road.rows[j][6], road.rows[j][7], k))
          const [a, b] = [at(i), at(i + 1)]
          const hit = over(mix(a[0], b[0], t), mix(a[1], b[1], t))[0]
          seen++
          if (!hit || hit.grass) bad.push(`road ${mix(a[0], b[0], t).toFixed(1)},${mix(a[1], b[1], t).toFixed(1)}`)
        }
  // The two ends of a walk go over into the lawn and the ledge.
  for (const { track } of ground.walks)
    for (let s = 3; s < track.long - 3; s += 1.7) {
      const { p } = track.along(s)
      const hit = over(p[0], p[2])[0]
      seen++
      if (!hit || hit.grass) bad.push(`walk ${p[0].toFixed(1)},${p[2].toFixed(1)}`)
    }
  // The decks are another's to draw: here the ground has only to lie under where they will.
  for (const deck of data.decks)
    for (const r of deck.rows)
      for (const k of [0.03, 0.2, 0.5, 0.8, 0.97]) {
        const across = mix(r[6], r[9], k)
        const [x, z] = [r[1] + r[4] * across, r[3] + r[5] * across]
        if (outside(x, z) > 0) continue
        const y = across < 0 ? mix(r[2], r[10], across / r[6]) : mix(r[2], r[11], across / r[9])
        const grass = over(x, z).find((h) => h.grass)
        seen++
        if (grass && grass.y > y - 0.005) bad.push(`${deck.id} ${r[0]} ${x.toFixed(1)},${z.toFixed(1)} by ${(grass.y - y).toFixed(3)}`)
      }
  assert.ok(seen > 9000, `${seen} places`)
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} of ${seen}`)
})

test('the ground of the landing has no hole the water shows through', () => {
  const xs = landing.region.flatMap((r) => plan(r).map((p) => p[0])),
    zs = landing.region.flatMap((r) => plan(r).map((p) => p[1]))
  let seen = 0
  const bad: string[] = []
  const look = (x: number, z: number) => {
    if (outside(x, z) > -0.2) return
    seen++
    const hit = over(x, z)[0]
    if (!hit || hit.y < -0.8) bad.push(`${x.toFixed(2)},${z.toFixed(2)}`)
  }
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 2.37) for (let z = Math.min(...zs); z < Math.max(...zs); z += 2.41) look(x, z)
  // Along the edges of the road, where it, the kerb and the ground were each measured apart.
  for (const road of [ground.north, ground.south])
    for (const side of [6, 7] as const)
      for (let i = 0; i + 1 < road.rows.length; i++)
        for (const t of [0, 0.25, 0.5, 0.75])
          for (const by of [-0.05, 0, 0.04, 0.08, 0.12, 0.2]) {
            const at = (j: number) => road.place(j, road.rows[j][side] + (side === 6 ? -by : by))
            const [a, b] = [at(i), at(i + 1)]
            look(mix(a[0], b[0], t), mix(a[1], b[1], t))
          }
  assert.ok(seen > 40000, `${seen} places`)
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} of ${seen}`)
})

test('no lawn hangs over the water outside the shore, in either form', () => {
  const shores = landing.region.map((ring) => new Outline(plan(ring), 30))
  for (const name of ['Bayshore from afar', 'Bayshore close by'])
    for (const { name: of, geometry } of geometries(form(name))) {
      if (!/lawns/.test(of)) continue
      const at = geometry.getAttribute('position')
      for (let i = 0; i < at.count; i += 3) {
        const [x, z] = [at.getX(i) + at.getX(i + 1) + at.getX(i + 2), at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2)].map((v) => v / 3)
        const off = Math.min(...shores.map((shore) => shore.off(x, z)))
        assert.ok(off < 0.3, `${name}: a piece of the lawn at ${x.toFixed(1)}, ${z.toFixed(1)} lies ${off.toFixed(1)} m outside`)
      }
    }
})

test('the ground goes over into the plain far land with no step', () => {
  // On the edge the landing shares with the mainland its ground is as high as that is, and of its color.
  let seen = 0
  for (const [a, b] of ground.shared)
    for (const t of [0.1, 0.5, 0.9]) {
      const [x, z] = [mix(a[0], b[0], t), mix(a[1], b[1], t)]
      // Where the bay, the boulevard or a bridge comes to that edge, the land is as it was measured.
      if (ground.own(x, z) > 0.02 || ground.corridor.off(x, z) < 4) continue
      seen++
      assert.ok(Math.abs(ground.natural(x, z) - farTop) < 0.03, `${x.toFixed(1)},${z.toFixed(1)} lies at ${ground.natural(x, z)}`)
      const tone = ground.tone(x, z)
      const far = [1, 3, 5].map((i) => parseInt(farTone.land.slice(i, i + 2), 16))
      assert.ok(Math.hypot(...far.map((v, k) => tone[k] - v)) < 6, `${x.toFixed(1)},${z.toFixed(1)} is ${tone}`)
    }
  assert.ok(seen > 20, `${seen} places`)
})

test('the balustrade follows the edge of the water, in the rhythm it was measured to have', () => {
  let seen = 0,
    far = 0,
    quay = 0
  for (const b of bay.balustrade) {
    const runs = panelsOf(b)
    // Every panel begins where the last one ended.
    for (let i = 1; i < runs.length; i++) assert.deepEqual(runs[i].from, runs[i - 1].to)
    for (const r of runs) {
      seen++
      const [x, z] = [(r.from[0] + r.to[0]) / 2, (r.from[2] + r.to[2]) / 2]
      // Round the parking court of the quay at Platt Street it stands back from the water, with the landing of the ships before it.
      if (x > -190 && x < -150 && z > -2066 && z < -2010) {
        quay++
        assert.ok(outside(x, z) < 1 && outside(x, z) > -14, `a panel by the quay is ${outside(x, z).toFixed(1)} m past the edge`)
      } else if (Math.abs(outside(x, z)) > 1) far++
    }
    if (b.kind !== 'balustrade') {
      for (const r of runs) assert.equal(balustersOf(r).length, 0, 'a pipe rail has no balusters')
      continue
    }
    const whole = runs.reduce((sum, r) => sum + Math.hypot(r.to[0] - r.from[0], r.to[2] - r.from[2]), 0) / runs.length
    if (runs.length > 3) assert.ok(Math.abs(whole - b.panel!) < b.panel! * 0.15, `panels of ${whole.toFixed(2)} m, measured ${b.panel}`)
    for (const r of runs) {
      const stood = balustersOf(r)
      const long = Math.hypot(r.to[0] - r.from[0], r.to[2] - r.from[2])
      const clear = long - (r.posts[0] + r.posts[1]) / 2
      if (clear < 1.5) continue
      const step = clear / (stood.length + 1)
      assert.ok(Math.abs(step - b.balusters!) < b.balusters! * 0.15, `balusters ${step.toFixed(3)} m apart, measured ${b.balusters}`)
      // None stands in a post.
      for (const { p } of [stood[0], stood[stood.length - 1]]) assert.ok(Math.min(Math.hypot(p[0] - r.from[0], p[2] - r.from[2]) - r.posts[0] / 2, Math.hypot(p[0] - r.to[0], p[2] - r.to[2]) - r.posts[1] / 2) > 0.05)
    }
  }
  assert.ok(seen > 150, `${seen} panels`)
  assert.ok(quay > 10, `${quay} panels round the quay`)
  // At the foot of the bridge to downtown the wall leaves the water and runs beside the ramp.
  assert.ok(far <= seen * 0.05, `${far} of ${seen} panels are not at the water`)
})

test('a shrub on the wall is not taken for the wall, and a wall that rises is', () => {
  const level = Array.from({ length: 40 }, () => 1.3)
  const bush = level.map((y, i) => (i > 15 && i < 21 ? 2.9 : y))
  assert.deepEqual(settled(bush), level)
  const rising = level.map((y, i) => (i > 20 ? 1.3 + Math.min(2, (i - 20) * 0.2) : y))
  assert.deepEqual(settled(rising), rising)
  const lying = level.map((y, i) => y + (i % 2) * 0.05)
  assert.deepEqual(settled(lying), lying, 'a few fingers up and down is how a wall lies')
})

test('every building stands on the ground that is drawn under it', () => {
  let seen = 0
  for (const m of bay.massing) {
    const { foot, ground: on } = standsAt(ground, m)
    for (const b of m.blocks) {
      const ring = plan(b.ring)
      assert.ok(on + b.top > foot + 1, `${m.id} is under a metre high`)
      for (const [x, z] of ring) {
        seen++
        const grass = over(x, z).find((h) => /lawns/.test(h.name))
        // Where a wall stands on the edge of the landing or over a road there is no lawn at its corner.
        if (grass) assert.ok(foot < grass.y + 0.02, `${m.id} hangs ${(foot - grass.y).toFixed(2)} m over the ground at ${x},${z}`)
      }
    }
  }
  assert.ok(seen > 400, `${seen} corners`)
})

test('the trees and the lamps stand on the ground, and none in the road', () => {
  assert.ok(mesh.trees.length > 100)
  for (const p of mesh.trees as (typeof mesh.trees[number] & { ground: number })[]) {
    assert.ok(Number.isFinite(p.ground) && p.ground > -0.6 && p.ground < 6, `${p.kind} at ${p.x},${p.z} stands at ${p.ground}`)
    // The trunk of a tree is somewhere near the middle of the crown that was measured.
    const near = p.kind === 'shrub' || p.kind === 'hedge' ? 0.01 : 0.3
    for (const road of [ground.north, ground.south]) {
      const f = road.find(p.x, p.z)
      if (f.past === 0) assert.ok(f.across < road.edge('left', f) + near || f.across > road.edge('right', f) - near, `${p.kind} stands in the road at ${p.x},${p.z}`)
    }
  }
  assert.equal(mesh.lamps.length, bay.lamps.length)
  assert.equal(new Set(mesh.lamps.map((l) => l.id)).size, bay.lamps.length)
  for (const l of mesh.lamps) {
    assert.ok(l.head[1] > l.pool[1] + 3, `${l.id}: its head is ${(l.head[1] - l.pool[1]).toFixed(1)} m over its light`)
    assert.ok(l.reach > 5 && l.reach < 25)
  }
})

test('what the lidar took for a tree on a bridge is left out, and a crown keeps off its road', () => {
  const deck = data.decks[0]
  const row = deck.rows[Math.floor(deck.rows.length / 2)]
  const tree = (across: number, base: number, height: number, radius = 3): Bayshore['trees'][number] => ({ at: [row[1] + row[4] * across, row[3] + row[5] * across], base, height, radius, leaves: 1, kind: 'broadleaf' })
  const none = { ...bay, lamps: [], signals: [] }
  assert.equal(grown(tree(0, row[2] - 5, 6.2), none, ground), undefined, 'the rail of the bridge')
  const under = tree(0, row[2] - 5, 3)
  assert.equal(grown(under, none, ground), under, 'a low tree under the bridge')
  const beside = grown(tree(row[9] + 1.5, row[2] - 5, 9), none, ground)!
  assert.ok(beside.radius < 2.1, `its crown still reaches ${beside.radius} m`)
  const pole = tree(60, 0, 10)
  assert.equal(grown(pole, { ...none, lamps: [{ id: 'l', at: pole.at, base: 0, height: 10.2, head: null, wood: false, sure: '' }] }, ground), undefined, 'a lamp')
})

test('lines are painted as they are dashed, and lie on pavement', () => {
  const line = (dash: Paint['dash']): Paint => ({ kind: 'lane', color: 'white', width: 0.1, double: null, dash, line: [0, 0, 30, 0] })
  assert.deepEqual(dashed(line(null)), [[[0, 0], [30, 0]]])
  const strokes = dashed(line([3, 9]))
  assert.equal(strokes.length, 3)
  strokes.forEach((s, i) => {
    assert.ok(Math.abs(s[0][0] - i * 12) < 1e-6)
    assert.ok(Math.abs(s[s.length - 1][0] - i * 12 - 3) < 1e-6)
  })
  // A stroke painted a little outside an open edge takes the road out under it; past a kerb, or far off, it does not.
  const rows = (open: 0 | 1): RoadRow[] => [0, 1, 2, 3].map((i) => [i * 10, i * 10, 0, 0, 0, 1, -4, 4, 0, 0, 0, open])
  const chevron = (z: number): Paint => ({ kind: 'chevron', color: 'white', width: 0.3, double: null, dash: null, line: [8, z, 22, z] })
  assert.ok(underPaint(rows(1), [chevron(5)]).some((r) => r[7] > 5))
  assert.ok(underPaint(rows(0), [chevron(5)]).every((r) => r[7] === 4))
  assert.ok(underPaint(rows(1), [chevron(30)]).every((r) => r[7] === 4))
})

test('where no kerb was measured the ground comes in level, and the road lies over the foot of a ramp', () => {
  const rows = [0, 1, 2, 3].map((i): RoadRow => [i * 10, i * 10, 0, 0, 0, 1, -4, 4, -0.1, -0.1, 0, 0])
  const kerb: Bayshore['kerbs'][number] = { side: 'right', height: 0.14, line: [0, -0.1, 4.1, 30, -0.1, 4.1] }
  for (const r of edged(rows, [kerb], [])) assert.deepEqual([r[10], r[11], r[8], r[9]], [1, 0, -0.1, -0.1])
  // In the boulevard as it was measured, no edge is moved by more than the two surveys of one pavement differ.
  for (const c of bay.carriageways) {
    const road = c.id === 'bayshore-north' ? ground.north : ground.south
    c.rows.forEach((r, i) => {
      for (const k of [8, 9] as const) assert.ok(road.rows[i][k] >= r[k] && road.rows[i][k] <= r[k] + 0.121)
      assert.equal(road.rows[i][2], r[2])
    })
  }
})

test('the far form is for afar, and the near one waits until it is made', () => {
  assert.equal(early.near, false, 'the near form was shown before it was built')
  assert.ok(early.pieces > 50, `built in ${early.pieces} pieces`)
  const at = new T.Vector3(-520, 0, -1775)
  const [far, near] = [form('Bayshore from afar'), form('Bayshore close by')]
  const balusters = near.children.find((o) => o.name === 'Bayshore balusters')!
  const shown = (sharp: number) => {
    const changed = mesh.detail(frameOf(sharp), at)
    return [far.visible, near.visible, near.visible && balusters.visible, changed]
  }
  shown(20)
  assert.deepEqual(shown(closeFrom * 0.6), [true, false, false, true])
  assert.deepEqual(shown(closeFrom * 0.6), [true, false, false, false], 'nothing changed')
  assert.deepEqual(shown(closeFrom * 1.5), [false, true, false, true])
  assert.deepEqual(shown(balustersFrom * 1.5), [false, true, true, true])
  mesh.detail(undefined, at)
  assert.deepEqual([far.visible, near.visible], [true, false], 'without a frame it is the far form')
})

test('no more is drawn than a phone can carry', () => {
  const far = geometries(form('Bayshore from afar')),
    near = geometries(form('Bayshore close by'))
  const count = (of: typeof far) => of.reduce((sum, g) => sum + corners(g.geometry) * g.count, 0)
  assert.ok(far.length <= 3, `${far.length} draws from afar`)
  assert.ok(count(far) < 20000, `${count(far)} triangles from afar`)
  assert.ok(count(far) + count(near) < 200000, `${count(far) + count(near)} triangles in all`)
  assert.equal(mesh.triangles, count(far) + count(near))
  for (const { name, geometry } of [...far, ...near])
    for (const [key, a] of Object.entries(geometry.attributes)) {
      const array = (a as T.BufferAttribute).array
      let odd = 0
      for (let i = 0; i < array.length; i++) if (!Number.isFinite(array[i])) odd++
      assert.equal(odd, 0, `${name} has ${odd} corners with no ${key}`)
    }
})

test('without the ground of the landing the boulevard lies on a plain apron, clear of the far land', () => {
  const bare = bayshoreMesh({ ...data, landing: null })
  while (bare.prepare());
  bare.detail(frameOf(20), new T.Vector3(-520, 0, -1775))
  bare.group.updateMatrixWorld(true)
  // The far land lies over where the road was measured: all of it is lifted clear.
  for (const c of bay.carriageways) for (const r of c.rows) assert.ok(Math.min(r[2], r[8], r[9]) + bare.group.position.y > farTop + 0.04)
  assert.equal(bare.lamps.length, bay.lamps.length)
  assert.ok(bare.trees.every((t) => Number.isFinite((t as { ground?: number }).ground)))
  assert.ok(bare.triangles > 10000 && bare.triangles < 165000)
  bare.dispose()
})

test('the far shore takes the mainland of the landing in place of the land Bayshore runs along', () => {
  const [plain, cut] = [farRings(port), farRings(port, landing)]
  const lands = landing.mainland.length
  assert.equal(plain.length, port.shores.filter((s) => s.rings[0]?.length > 2).length)
  // One shore of the port goes and the landing's own comes: the rest are the same rings.
  const same = (a: XY[][]) => JSON.stringify(a)
  const kept = cut.filter((rings) => plain.some((other) => same(other as XY[][]) === same(rings as XY[][])))
  assert.equal(kept.length, plain.length - 1)
  assert.ok(cut.length > kept.length && cut.length <= kept.length + lands)
  // What was cut out of it is the landing and little else.
  const size = (all: typeof cut) => all.reduce((sum, [land, ...holes]) => sum + Math.abs(area(land as XY[])) - holes.reduce((s, h) => s + Math.abs(area(h as XY[])), 0), 0)
  const ours = landing.region.reduce((sum, r) => sum + Math.abs(area(plan(r))), 0)
  assert.ok(Math.abs(size(plain) - size(cut) - ours) < ours * 0.2, `${Math.round(size(plain) - size(cut))} m² cut out for ${Math.round(ours)} m² of landing`)
  // No far land lies over the landing.
  const inland = cut.map(([land]) => new Outline(land as XY[]))
  for (const [x, z] of [[-520, -1775], [-560, -1800], [-700, -1700], [-300, -1960]]) assert.ok(outside(x, z) < 0 && inland.every((l) => l.off(x, z) > 0), `${x},${z}`)
  const built = [farShore(port), farShore(port, null), farShore(port, landing)]
  const heights = built.map((f) => geometries(f.group).reduce((sum, g) => sum + corners(g.geometry), 0))
  assert.equal(heights[0], heights[1], 'null is as nothing given')
  assert.notEqual(heights[0], heights[2])
})
