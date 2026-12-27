// The roofs of the ordinary buildings of today as they are drawn: the walls that stand under them, the corrections
// laid over the measured planes by hand (data/scene/roofs-by-hand-2026.json), and the tones that tell slope from slope.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Vector3, type Material, type Mesh } from 'three'
// @ts-expect-error: a plain ES module without types
import { leaning } from '../scripts/leaning.mjs'
import { local, type Point } from '../src/atlas/geo'
import { islandMesh } from '../src/atlas/street/mesh'
import { Tools, type Face, type Model } from '../src/atlas/street/parts'
import { above, heightAt, eaveDepth, enclosure, nearest, pitchedFrom, planes, raise, type Plane } from '../src/atlas/street/roof'
import { pergola, stained } from '../src/atlas/street/rooftop'
import { street, world } from '../src/atlas/street/route'
import { apart, guessed, contrast, crownOf, dress, island, mass, sheet, standing, sunlit, tints, toned } from '../src/atlas/street/surround'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings, type RoofShape, type SceneBuilding } from '../src/content/scene'

type Place = [number, number]
type Place3 = [number, number, number]
type Hand = { source: string | string[]; date: string; confidence: string; why: string; instead?: Place[]; faces?: { ring: Place[]; h: number[]; kind?: string; color?: string }[]; units?: { at: Place; base: number; top: number; kind: string }[]; tones?: { at: Place; color: string }[]; walls?: Place[][]; edge?: number }
type Measured = { faces: { ring: Place[]; h: number[]; kind?: string }[]; units?: unknown[]; edges?: string }
const read = <T>(name: string) => JSON.parse(readFileSync('data/scene/' + name, 'utf8')) as T
const byHand = read<{ sources: Record<string, unknown>; counts: { buildings: number }; buildings: Record<string, Hand> }>('roofs-by-hand-2026.json')
const measured = read<{ buildings: Record<string, Measured> }>('roofs-2026.json').buildings
const all: SceneBuilding[] = [...sceneBuildings, ...islandBuildings]
const find = (id: string) => all.find((b) => b.id === id)!
const holds = (ring: Place[], [x, y]: Place) => ring.reduce((hit, [ax, ay], i) => { const [bx, by] = ring[(i + 1) % ring.length]; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !hit : hit }, false)

const corner: Point = [-82.4605, 27.9195]
const gable: RoofShape = { f: [[[0, 0, 300, 1000, 0, 300, 1000, 400, 500, 0, 400, 500]], [[0, 400, 500, 1000, 400, 500, 1000, 800, 300, 0, 800, 300]]] }
const [x0, z0] = local(corner)
const at = (x: number, z: number) => street(x0 + x, z0 + z) as Place

test('a roof put right by hand says from what, when, how sure and why, and names what it takes away', () => {
  const entries = Object.entries(byHand.buildings)
  assert.equal(byHand.counts.buildings, entries.length)
  for (const [id, r] of entries) {
    assert.ok(measured[id], `${id} has no measured roof under it`)
    for (const s of [r.source].flat()) assert.ok(byHand.sources[s], `${id}: ${s} is no source of the file`)
    assert.ok(r.date && ['measured', 'interpreted', 'estimated'].includes(r.confidence), id)
    assert.ok(r.why.length > 60, `${id} does not say why`)
    for (const p of r.instead ?? []) assert.ok(measured[id].faces.some((f) => holds(f.ring, p)), `${id} takes away no plane at ${p}`)
    for (const f of r.faces ?? []) {
      assert.equal(f.ring.length, f.h.length, id)
      // Heights are those of the lidar: none reaches above the highest that was measured, but for the pale rim of a cover.
      assert.ok(Math.max(...f.h) <= Math.max(...measured[id].faces.flatMap((m) => m.h)) + 0.15, `${id} is drawn higher than it was measured`)
    }
    const outline = find(id).ring
    for (const p of [...(r.faces ?? []).flatMap((f) => f.ring), ...(r.units ?? []).map((u) => u.at), ...(r.walls ?? []).flat()]) {
      const [x, z] = local(p)
      assert.ok(outline.some((q) => Math.hypot(local(q)[0] - x, local(q)[1] - z) < 30), `${id}: ${p} lies elsewhere`)
    }
  }
})

test('the corrections reach the map, and the measured file is left as it was', () => {
  // What a place adds to a roof that was drawn by hand before it, like a chimney seen since.
  const more = new Map(readdirSync('data/scene/places').flatMap((name) => (read<{ roofs?: { also?: { id: string; more?: unknown[] }[] } }>('places/' + name).roofs?.also ?? []).map((row) => [row.id, row.more?.length ?? 0] as const)))
  for (const [id, r] of Object.entries(byHand.buildings)) {
    const { shape } = find(id)
    const kept = measured[id].faces.filter((f) => f.kind !== 'screen' && !(r.instead ?? []).some((p) => holds(f.ring, p))).length
    assert.equal(shape!.f.length, kept + (r.faces ?? []).filter((f) => f.kind !== 'pergola').length, `${id}: planes`)
    assert.equal(shape!.bars?.length ?? 0, (r.faces ?? []).filter((f) => f.kind === 'pergola').length, `${id}: pergolas`)
    if (r.units) assert.equal(shape!.u?.length ?? 0, r.units.length + (more.get(id) ?? 0), `${id}: units`)
    assert.equal(shape!.walls?.length ?? 0, r.walls?.length ?? 0, `${id}: walls`)
    // Walls laid by hand stand as they were laid, under the roof.
    if (!r.walls) continue
    for (const p of standing(find(id))[0]) assert.ok(above(crownOf(find(id))!.faces, ...p) || nearest(crownOf(find(id))!.faces, ...p).far < 0.05, `${id}: a corner of a wall stands outside the roof`)
  }
})

test('the roofs the lidar gave have the shape a carpenter builds: few planes, no scraps, and eaves and steps along the house', () => {
  // The planes as they were cut from the returns had 1,768 scraps under three square meters on 813 roofs, 1,147 spikes, and nearly
  // two corners a plane more than its four. scripts/scene/carpentry.py remade them, and says of each roof which it is.
  const said = Object.entries(measured).filter(([, r]) => r.faces?.length && r.edges)
  const plain = said.filter(([, r]) => r.edges === 'plain')
  assert.ok(said.every(([, r]) => r.edges === 'plain' || r.edges === 'read'))
  assert.ok(plain.length > 1500 && plain.length > said.length * 0.9, `${plain.length} of ${said.length} roofs remade`)
  const sum = { planes: 0, scraps: 0, spikes: 0, fins: 0, corners: 0, edge: 0, askew: 0 }
  for (const [, r] of plain) {
    const faces = r.faces.filter((f) => !f.kind).map((f) => f.ring.map((p) => local(p)))
    // The way of the longest side of the roof, and the ways square to it and halfway between.
    const sides = faces.flatMap((ring) => ring.map((p, i) => [p, ring[(i + 1) % ring.length]] as const))
    const rim = sides.filter(([a, b]) => !sides.some(([c, d]) => Math.hypot(a[0] - d[0], a[1] - d[1]) < 0.03 && Math.hypot(b[0] - c[0], b[1] - c[1]) < 0.03))
    const way = ([a, b]: readonly [Point, Point]) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
    const long = ([a, b]: readonly [Point, Point]) => Math.hypot(b[0] - a[0], b[1] - a[1])
    const off = (x: number, y: number) => Math.abs((((x - y) % 45) + 67.5) % 45 - 22.5)
    const main = rim.map((s) => ({ s, total: rim.reduce((n, q) => n + (off(way(q), way(s)) < 2 ? long(q) : 0), 0) })).sort((a, b) => b.total - a.total)[0]
    for (const s of rim) (sum.edge += long(s)), (sum.askew += off(way(s), way(main.s)) > 4 ? long(s) : 0)
    for (const ring of faces) {
      sum.planes++
      const area = Math.abs(ring.reduce((n, p, i) => n + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0) / 2)
      if (area < 3) sum.scraps++
      // A tongue nowhere wider than two hands: 51 of them stood on roofs that had been made plain and lost a plane by it.
      const round = ring.reduce((n, p, i) => n + long([p, ring[(i + 1) % ring.length]]), 0)
      if (round > 3 && area / round < 0.2) sum.fins++
      let turns = 0
      for (const [i, b] of ring.entries()) {
        const [a, c] = [ring[(i + ring.length - 1) % ring.length], ring[(i + 1) % ring.length]]
        const bend = Math.abs(((way([b, c]) - way([a, b]) + 540) % 360) - 180)
        if (bend > 4) turns++
        if (bend > 155) sum.spikes++
      }
      sum.corners += Math.max(0, turns - 4)
    }
  }
  assert.ok(sum.scraps < sum.planes * 0.04, `${sum.scraps} scraps in ${sum.planes} planes`)
  assert.ok(sum.fins <= 40, `${sum.fins} fins`)
  assert.ok(sum.spikes < sum.planes * 0.03, `${sum.spikes} spikes`)
  assert.ok(sum.corners < sum.planes * 1.15, `${sum.corners} corners more than four to a plane`)
  assert.ok(sum.askew < sum.edge * 0.08, `${sum.askew.toFixed(0)} of ${sum.edge.toFixed(0)} m of eave and step lie askew`)
})

test('a roof that was made plain keeps the planes the lidar has', () => {
  // The middle of a plane that the plain shape had swallowed or left open, with the height of the returns on it above the ground
  // (USGS, January 2025) and what the roof had there: it stood in the record as true and was half a meter to seven meters off.
  const planes: [id: string, x: number, z: number, height: number][] = [
    ['city-209803', 107.6, 666, 9.36], ['city-315134', -384.6, 730.2, 4.5], ['city-327529', -44.3, 1091.3, 3.46], ['city-274334', -236.7, -635.4, 4.15],
    ['city-113652', 441.8, 558.8, 2.92], ['bld-0023', 392.5, -549.3, 2.88], ['city-695303', -216.8, 1417.9, 2.9], ['city-394851', -281.4, 658.4, 4.36],
    ['city-174973', -274, 894.5, 7.4], ['city-695487', 706.4, -243, 3.33], ['city-771918', -415, 515.6, 6.08], ['city-396802', -36.6, 1470.8, 11.63],
  ]
  const wrong: string[] = []
  for (const [id, x, z, height] of planes) {
    let best = -Infinity
    for (const f of measured[id].faces ?? []) {
      const ring = f.ring.map((p) => local(p)), [ax, az] = ring[0]
      if (f.kind || !ring.reduce((hit, [a, b], i) => { const [c, d] = ring[(i + ring.length - 1) % ring.length]; return b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a ? !hit : hit }, false)) continue
      // The plane through its first corner and the two that lie farthest from one line with it.
      let [u, v, most] = [1, 2, 0]
      for (let i = 1; i < ring.length; i++) for (let j = i + 1; j < ring.length; j++) {
        const area = Math.abs((ring[i][0] - ax) * (ring[j][1] - az) - (ring[j][0] - ax) * (ring[i][1] - az))
        if (area > most) [u, v, most] = [i, j, area]
      }
      const [ux, uz, uh, vx, vz, vh] = [ring[u][0] - ax, ring[u][1] - az, f.h[u] - f.h[0], ring[v][0] - ax, ring[v][1] - az, f.h[v] - f.h[0]], det = ux * vz - vx * uz
      best = Math.max(best, f.h[0] + ((x - ax) * (uh * vz - vh * uz) + (z - az) * (ux * vh - vx * uh)) / det)
    }
    if (!(Math.abs(best - height) < 0.2)) wrong.push(`${id} at ${x}, ${z}: ${best.toFixed(2)} for ${height}`)
  }
  assert.deepEqual(wrong, [])
})

test('a roof that was made plain is drawn as it was made, and not pressed into bands again', () => {
  // A square return of a meter in an eave went flat when its edges were straightened a second time.
  // A plane that turned out to be the screen over a pool (cages-2026.json) is another shape on the map, and its roof is passed over.
  const screened = read<{ roofs: Record<string, unknown> }>('cages-2026.json').roofs
  let count = 0
  for (const b of islandBuildings) {
    const r = measured[b.id]
    if (r?.edges !== 'plain' || screened[b.id] || !b.shape || b.look?.group || r.faces.some((f) => f.kind || Math.max(...f.h) < 2) || b.shape.f.length !== r.faces.length) continue
    count++
    for (const [i, f] of r.faces.entries()) assert.equal(b.shape.f[i][0].length / 3, f.ring.length, b.id)
  }
  assert.ok(count > 1000, `${count} roofs compared`)
})

test('a step from one roof down to another has a line of shade at its foot, and plain massing has none', () => {
  // A house and, on its south side, a lower roof of the same pitch and covering: from straight above nothing told them apart.
  const stepped: RoofShape = { f: [...gable.f, [[0, 800, 200, 1000, 800, 200, 1000, 1100, 130, 0, 1100, 130]]] }
  const { faces } = planes(stepped, corner)
  const paint = { wall: '#ffffff', slope: '#a08060', deck: '#cccccc', trim: '#eeeeee' }
  const outline = [[at(0.5, 10.5), at(9.5, 10.5), at(9.5, 0.5), at(0.5, 0.5)]]
  const dark = (shade?: (color: string, by: number) => string) => {
    const model: Model = []
    raise(new Tools(model, 'test'), { faces }, outline, { ...paint, ...(shade ? { shade } : {}) }, 0, 0, 3)
    return model.flatMap((p) => p.faces).filter(([color]) => color === '#101010') as Face[]
  }
  assert.equal(dark().length, 0)
  const lines = dark(() => '#101010')
  assert.equal(lines.length, 1, `${lines.length} lines`)
  const up = world(0, 0, 0)[1]
  const low = faces.find((f) => f.high < 2.1)!
  for (const [x, y, z] of lines[0].slice(1).filter(Boolean) as [number, number, number][]) {
    const lift = y - up - heightAt(low, ...(street(x, z) as Place))
    assert.ok(lift > 0.01 && lift < 0.04, `the line lies ${lift.toFixed(3)} m over the lower roof`)
  }
})

test('the roofs of a row lap over the line between two homes, and a house by itself ends at its eave', () => {
  // Rounded each to its own centimeter, two roofs of a row left a hair between them, and the dark under them showed through as dashes.
  const { faces } = planes(gable, corner)
  const paint = { wall: '#ffffff', slope: '#a08060', deck: '#cccccc', trim: '#eeeeee' }
  const outline = [[at(0.5, 7.5), at(9.5, 7.5), at(9.5, 0.5), at(0.5, 0.5)]]
  const wide = (row: boolean) => {
    const model: Model = []
    raise(new Tools(model, 'test'), { faces }, outline, { ...paint, row }, 0, 0, 3)
    const x = model.flatMap((p) => p.faces).filter(([color]) => color === '#a08060').flatMap(([, ...c]) => c.filter(Boolean) as unknown as [number, number, number][]).map(([a, , c]) => (street(a, c) as Place)[0])
    return Math.max(...x) - Math.min(...x)
  }
  const eaves = Math.max(...faces.flatMap((f) => f.rings[0].map((p) => p[0]))) - Math.min(...faces.flatMap((f) => f.rings[0].map((p) => p[0])))
  assert.ok(Math.abs(wide(false) - eaves) < 1e-6, `${wide(false)} by itself, ${eaves} from eave to eave`)
  assert.ok(Math.abs(wide(true) - eaves - 0.1) < 0.02, `${wide(true)} in a row`)
})

test('an outline that lies to one side of its roof is drawn under it, and one that agrees is left alone', () => {
  const house = [[0, 0], [1200, 0], [1200, 800], [0, 800]]
  const moved = (x: number, z: number) => house.map(([a, b]) => [a + x, b + z])
  assert.equal(leaning([house], house, 600), undefined)
  const [east, south] = leaning([house], moved(-140, 60), 600) as Place
  assert.ok(Math.abs(east - 140) <= 25 && Math.abs(south + 60) <= 25, `moved by ${east}, ${south}`)
  // Farther than a house of that height can lean in a photograph it is the outline of something else.
  assert.equal(leaning([house], moved(-900, 0), 600), undefined)
  // The City drew some three or four meters off, farther than a house leans in a photograph. One is moved so far only where it then fits far better.
  const far = leaning([house], moved(-300, 150), 600) as Place
  assert.ok(far && Math.hypot(far[0] - 300, far[1] + 150) < 45, String(far))
  assert.equal(leaning([house], moved(-900, 0), 1000), undefined)
})

test('the walls of the island stand under their roofs, up to them and never through them', () => {
  const sum = { long: 0, outside: 0, through: 0 }
  for (const b of islandBuildings) {
    const real = crownOf(b)
    if (!real || b.open) continue
    for (const run of enclosure(real.faces, standing(b), b.height.eave)) {
      const long = Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1]),
        n = Math.max(1, Math.round(long / 0.5))
      sum.long += long
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n
        const p: Place = [run.a[0] + (run.b[0] - run.a[0]) * k, run.a[1] + (run.b[1] - run.a[1]) * k]
        const f = above(real.faces, ...p)
        if (!f) sum.outside += nearest(real.faces, ...p).far > 0.08 ? long / n : 0
        else if (run.za + (run.zb - run.za) * k > heightAt(f, ...p) + 0.06) sum.through += long / n
      }
    }
  }
  // It was one metre in twenty before the outlines were laid under their roofs, and 0.7 km after that.
  assert.ok(sum.outside < sum.long * 0.002, `${sum.outside.toFixed(0)} m of ${sum.long.toFixed(0)} m of wall has no roof over it`)
  assert.ok(sum.through < sum.long * 0.0004, `${sum.through.toFixed(0)} m of wall comes through a roof`)
})

test('the edge of the eave hangs under the roof and inside it, and the wall ends behind the board', () => {
  const model: Model = []
  const { faces } = planes(gable, corner)
  raise(new Tools(model, 'test'), { faces }, [[at(0.5, 0.5), at(9.5, 0.5), at(9.5, 7.5), at(0.5, 7.5)]], { wall: '#ffffff', slope: '#884433', deck: '#cccccc', trim: '#eeeeee' }, 0, 0, 3)
  const drawn = model.flatMap((p) => p.faces) as Face[]
  const up = world(0, 0, 0)[1]
  const spots = (color: string) => drawn.filter(([c]) => c === color).flatMap(([, ...c]) => c as unknown as [number, number, number][])
  // Where it shared the edge of the roof the board came through from the far side of the house as a dotted line.
  for (const [x, y, z] of spots('#eeeeee')) {
    const p = street(x, z) as Place
    const over = above(faces, ...p) ?? nearest(faces, ...p).face!
    assert.ok(above(faces, ...p) || nearest(faces, ...p).far < 0.01, 'the board stands inside the edge')
    assert.ok(y - up < heightAt(over, ...p) - 0.005, 'and under the roof')
  }
  const ends = new Map<string, number>()
  for (const [x, y, z] of spots('#ffffff')) {
    const p = street(x, z) as Place
    const under = heightAt(above(faces, ...p) ?? nearest(faces, ...p).face!, ...p) - (y - up)
    const key = p.map((v) => v.toFixed(2)).join()
    ends.set(key, Math.min(ends.get(key) ?? Infinity, under))
  }
  assert.ok(ends.size >= 6)
  for (const under of ends.values()) assert.ok(under > 0.1 && under < eaveDepth, `a wall ends ${under.toFixed(2)} m under its roof`)
})

test('the faces of today’s buildings are set back in depth by their own slope, so that no wall shows through a roof', () => {
  const found: Material[] = []
  islandMesh(islandBuildings.slice(0, 40)).group.traverse((one) => { const m = (one as Mesh).material; if (m && (one as Mesh).castShadow) found.push([m].flat()[0]) })
  assert.ok(found.length > 0)
  for (const m of found) assert.deepEqual([m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits], [true, 1, 0])
})

test('every slope and every wall of a roof is lit by the way it looks, and only the outside of a wall is set back', () => {
  const model: Model = []
  const { faces } = planes(gable, corner)
  raise(new Tools(model, 'test'), { faces }, [[at(0.5, 7.5), at(9.5, 7.5), at(9.5, 0.5), at(0.5, 0.5)]], { wall: '#111111', deck: '#222222', slope: '#333333', trim: '#444444' }, 0, 0, 3)
  const [part] = model
  const mid = world(...at(5, 4), 0)
  let walls = 0
  for (const { from, to, way, outer } of part.facings!) {
    assert.ok(to > from && Math.abs(Math.hypot(...way) - 1) < 1e-9)
    for (const [paint, ...c] of part.faces.slice(from, to)) {
      const at_ = (c as (number[] | undefined)[]).filter((p) => p) as number[][]
      // The slopes look up, and the walls and boards level, away from the middle of the house.
      if (paint === '#333333') assert.ok(way[1] > 0.8 && !outer)
      else {
        assert.ok(outer && Math.abs(way[1]) < 1e-9)
        assert.ok((at_[0][0] - mid[0]) * way[0] + (at_[0][2] - mid[2]) * way[2] > 0, `${paint} looks into the house`)
        if (paint === '#111111') walls++
      }
    }
  }
  assert.ok(walls >= 4)
  // In the buffers the card is sent, an outer wall is told by a normal of twice the length.
  const long = new Set<number>()
  let material: Material | undefined
  const isle = islandMesh(islandBuildings.slice(0, 40))
  isle.detail(true, new Vector3(local(islandBuildings[0].ring[0])[0], 0, local(islandBuildings[0].ring[0])[1]), 150, true)
  isle.group.traverse((one) => {
    const mesh = one as Mesh
    if (!mesh.castShadow || !mesh.geometry) return
    material = [mesh.material].flat()[0]
    const n = mesh.geometry.getAttribute('normal')
    for (let i = 0; i < n.count; i++) long.add(Math.round(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))))
  })
  assert.deepEqual([...long].sort(), [1, 2])
  // The shader tells them so, with the atlas's surfaces and without them, and each is a program of its own.
  const shader = () => { const s = { vertexShader: '#include <beginnormal_vertex>\n#include <project_vertex>', fragmentShader: '', uniforms: {} }; material!.onBeforeCompile(s as never, undefined as never); return s.vertexShader }
  assert.match(shader(), /dot\(objectNormal, objectNormal\) > 2\.0/)
  assert.match(material!.customProgramCacheKey(), /walls/)
})

test('a pergola is bars with the sky between them, on four posts', () => {
  const model: Model = []
  const ring = [at(0, 0), at(6, 0), at(6, 3), at(0, 3)].map(([x, y]): [number, number, number] => [x, y, 2.8])
  pergola(new Tools(model, 'test'), { ring, color: '#ffffff' }, 0, 0)
  const faces = model.flatMap((p) => p.faces)
  assert.ok(faces.length > 60 && faces.length < 200, `${faces.length} faces`)
  const heights = faces.flatMap(([, ...c]) => (c as unknown as number[][]).map((p) => p[1])).map((y) => y - world(0, 0, 0)[1])
  assert.ok(Math.max(...heights) < 2.85 && Math.min(...heights) < 0.05)
  // No face of it is a slab: the widest bar is a hand across.
  const area = (f: unknown[]) => { const [a, b, c] = f.slice(1) as number[][]; const [u, v] = [b.map((n, i) => n - a[i]), c.map((n, i) => n - a[i])]; return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) }
  assert.ok(Math.max(...faces.map((f) => area(f as unknown[]))) < 1.4)
  const model2: Model = []
  island(model2, [find('city-294156')] as typeof islandBuildings, 2026, false, true)
  assert.ok(model2.some((p) => p.name === 'Pergola • city-294156' && p.from?.confidence))
})

test('no wall that is only a guess has the tone of the roof over it', () => {
  let count = 0
  const held = new Set<string>()
  for (const b of islandBuildings) {
    if (!guessed(b)) continue
    count++
    // A row has one paint under roofs of several colors. Where none of the defaults stands out from them all it keeps its own.
    const over = b.look?.row?.roofs?.map((color) => sunlit(color))
    if (over && ![...tints.stucco, ...tints.block, ...tints.quiet].some((color) => over.every((roof) => contrast(color, roof) >= apart))) {
      held.add(b.look!.group!)
      continue
    }
    const tones = dress(b)
    const pitched = crownOf(b)?.faces.some((f) => f.sloped) ?? (b.roof.type === 'hip' || b.roof.type === 'gable')
    assert.ok(contrast(tones.wall, pitched ? tones.slope : tones.deck) >= apart, `${b.id}: ${tones.wall} under ${pitched ? tones.slope : tones.deck}`)
  }
  // It was 2,300 before 1,404 walls were sampled from the street in December 2026.
  assert.ok(count > 800, `${count} walls no one has seen`)
  // Until December 24, 2026 there was one: the two white houses under a white roof and a gray one, now drawn under one roof color.
  assert.deepEqual([...held], [], 'every row stands out from its roofs')
  // A wall that was read off a photograph stays as it was read, whatever its roof.
  for (const b of all) if (b.look?.wall && b.look.made !== 'brick' && !b.look.shot && !b.look.guess?.includes('wall')) assert.equal(dress(b).wall, b.look.wall, b.id)
  assert.ok(contrast('#000000', '#ffffff') > 0.99 && contrast(tints.stucco[0], tints.stucco[0]) === 0)
})

test('a slope to the north is darker than one to the south, by the tone of the roof and by one of its own', () => {
  const light = (color: string) => [1, 3, 5].reduce((n, i) => n + parseInt(color.slice(i, i + 2), 16), 0)
  const [north, south] = planes(gable, corner).faces.map((f) => light(toned(f, '#a0a0a0')))
  assert.ok(north < light('#a0a0a0') && south > light('#a0a0a0'), `north ${north}, south ${south}`)
  // A tone that was read for one plane is what it reflects, as that of the roof is. Until December 25, 2026, it went without the light of its slope, and 245 slopes stood eight steps too dark.
  const own = planes({ ...gable, dyed: { 0: ['#74716a'], 1: ['#74716a'] } }, corner).faces.map((f) => light(toned(f, '#a0a0a0')))
  assert.ok(own[0] < own[1] && own[1] > light(sunlit('#74716a')), `north ${own[0]}, south ${own[1]}`)
  // So does a flat, which lies in the sun of the photograph. Sheet metal mirrors the sky and keeps the tone it was read in.
  const level: RoofShape = { f: [[[0, 0, 300, 1000, 0, 300, 1000, 800, 300, 0, 800, 300]]] }
  const flat = (shape: RoofShape) => toned(planes(shape, corner).faces[0], sunlit('#74716a'))
  assert.ok(light(flat(level)) > light(sunlit('#74716a')) + 30, flat(level))
  assert.equal(flat({ ...level, dyed: { 0: ['#74716a', 'membrane'] } }), flat(level))
  assert.equal(flat({ ...level, dyed: { 0: ['#74716a', 'metal-seam'] } }), sunlit('#74716a', 'other'))
})

test('no sunny slope of shingle or tile is painted paler than its roof because the photograph ran into its white there', () => {
  const places = readdirSync('data/scene/places').flatMap((name) => { const r = read<{ roofs?: { buildings?: Record<string, unknown>; also?: { id: string }[] } }>('places/' + name).roofs; return [...Object.keys(r?.buildings ?? {}), ...(r?.also ?? []).map((row) => row.id)] })
  const drawn = new Set([...Object.keys(byHand.buildings), ...places])
  const light = (color: string) => [1, 3, 5].reduce((n, i, k) => n + parseInt(color.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0)
  let own = 0
  for (const b of all) {
    const { cover, roof } = b.look ?? {}
    if (!b.shape?.dyed || !roof || !cover || !['shingle', 'barrel-tile', 'flat-tile'].includes(cover) || drawn.has(b.id)) continue
    for (const f of planes(b.shape, b.ring[0] as Point).faces) {
      if (!f.own || (f.own[1] && f.own[1] !== cover) || f.pitch < 0.22) continue
      own++
      const more = light(f.own[0]) - light(roof)
      // How far down it points to the south, where the sun stood.
      const south = (world(-f.b, -f.c)[2] - world(0, 0)[2]) / f.pitch
      assert.ok(!(more > 0 && more < 65 && south > 0.4), `${b.id}: ${f.own[0]} on a roof of ${roof}`)
    }
  }
  assert.ok(own > 50, `${own} slopes with a tone of their own`)
})

test('from afar a roof is laid in what it is laid in close to, one light lies on all of it, and metal takes none of it', () => {
  let [near, tall] = [0, 0]
  for (const b of all) {
    const tones = dress(b), { cover, cover2 } = b.look ?? {}
    const model: Model = [], t = new Tools(model, 'test', 0, (x, y, z) => [x, y, z])
    if (mass(t, b, true, 0.6, tones) === 'stepped by mapped wing') continue
    const { faces, finish = {} } = model[0]
    const roof = faces.at(-1)![0]
    if (b.roof.type === 'hip' || b.roof.type === 'gable') {
      if (cover) assert.ok(finish[roof], `${b.id}: ${roof} is laid in nothing, its roof in ${cover}`)
      near++
    }
    if (cover2 && b.roof.type === 'flat' && !b.shape) assert.equal(finish[roof], cover2, b.id)
    // The blocks a tall roof steps up in are of the tone of the roof they stand on.
    const caps = new Set(faces.filter((f) => (f.slice(1) as Place3[]).every((p) => Math.abs(p[2] - (f[1] as Place3)[2]) < 1e-6)).map((f) => f[0]))
    if (caps.size && faces.length > 60) assert.equal(caps.size, 1, `${b.id}: ${[...caps]}`), tall++
  }
  assert.ok(near > 1000 && tall > 0, `${near} ${tall}`)
  // A flat of seamed metal keeps its color, by its own covering and by that of its roof. One of membrane is painted in the light.
  const flat = { pitch: 0.01, b: 0, c: 0 } as Plane
  assert.equal(toned(flat, '#b4b1a0', 'metal-seam'), '#b4b1a0')
  assert.notEqual(toned(flat, '#b4b1a0', 'membrane'), '#b4b1a0')
})

test('a sheet that was read lies on its roof along at least one long side, and hangs over nothing but the edge it runs along', () => {
  const hung: string[] = [], half: string[] = []
  let seen = 0
  for (const b of all) {
    if (!b.shape?.u?.some((u) => u[7] === 10)) continue
    const { faces, units } = crownOf(b)!
    for (const u of units) {
      if (u.kind !== 'sheet') continue
      const t = new Tools([], 'test', 0, (x, y, z) => [x, y, z])
      sheet(t, u, 0, faces)
      if (!t.part.faces.length) continue
      seen++
      let [off, met] = [0, 0]
      for (const f of t.part.faces) {
        const at = f.slice(1) as Place3[]
        for (const [p, q] of [[at[0], at[1]], [at[2], at[3]]])
          for (let k = 0.05; k < 1; k += 0.05) {
            const [x, y, z] = [0, 1, 2].map((n) => p[n] + (q[n] - p[n]) * k)
            const under = above(faces, x, y)
            if (!under) continue
            met++
            if (Math.abs(z - 0.06 - heightAt(under, x, y)) > 0.12) off++
          }
      }
      // A rim of two hands lies half on the flat beside it. One with its tips on a higher edge hung in the air along both sides.
      if (off > met * 0.52) hung.push(`${b.id}: ${off} of ${met}`)
      else if (off > met * 0.05) half.push(b.id)
    }
  }
  assert.ok(seen > 60, `${seen}`)
  assert.deepEqual(hung, [])
  assert.ok(half.length <= 9, half.join())
})

test('a sheet lies on the roof in its own color, over a ridge in two folds, and nothing of it shows in an earlier year', () => {
  const lay = (u: number[]) => {
    const { faces, units } = planes({ ...gable, u: [u] }, corner)
    const t = new Tools([], 'test', 0, (x, y, z) => [x, y, z])
    sheet(t, units[0], 0, faces)
    return { faces, laid: t.part.faces }
  }
  const color = parseInt('dcdcd6', 16)
  // Along the ridge, which runs east at 4 m: 6 m long, 26 cm wide.
  const ridge = lay([500, 400, 600, 26, 90, 0, 0, 10, color])
  assert.equal(ridge.laid.length, 2)
  // And beside it, on one slope.
  const slope = lay([500, 200, 300, 100, 90, 0, 0, 10, color])
  assert.equal(slope.laid.length, 1)
  for (const { faces, laid } of [ridge, slope])
    for (const f of laid) {
      assert.equal(f[0], sunlit('#dcdcd6'))
      for (const [x, y, z] of f.slice(1) as Place3[]) assert.ok(Math.abs(z - heightAt(above(faces, x, y)!, x, y) - 0.06) < 0.02, `${z}`)
    }
  const read = all.filter((b) => b.shape?.u?.some((u) => u[7] === 10))
  assert.ok(read.length >= 40, `${read.length} roofs with a white vent or a sheet`)
  for (const b of read) for (const u of b.shape!.u!) assert.equal(u.length, u[7] === 10 ? 9 : 8, b.id)
  // Earlier years stand as plain masses, without what lies on their roofs.
  const plain: Model = []
  mass(new Tools(plain, 'test'), read[0], false)
  assert.ok(!plain.some((part) => part.name.startsWith('Roof units')))
})

test('a porch, a carport or a flat laid in something else than its roof wears what the photograph shows on it', () => {
  const read = JSON.parse(readFileSync('data/scene/roof-coverings-2026.json', 'utf8')) as { period: string; source: string[]; confidence: string; sources: Record<string, unknown>; counts: { read: number; buildings: number; planes: number }; buildings: Record<string, { at: Place; color: string; cover: string; area: number; read: string }[]> }
  assert.deepEqual([read.period, read.source, read.confidence], ['present', ['county-aerial-2023', 'usgs-lidar-2025'], 'interpreted'])
  const rows = Object.entries(read.buildings).flatMap(([id, r]) => r.map((row) => ({ id, ...row })))
  assert.deepEqual([read.counts.buildings, read.counts.planes], [Object.keys(read.buildings).length, rows.length])
  const known = ['membrane', 'metal-seam', 'shingle', 'flat-tile', 'barrel-tile', 'gravel', 'concrete']
  let laid = 0
  const gone: string[] = []
  for (const { id, at: place, color, cover, area } of rows) {
    const b = find(id)
    assert.ok(b, id)
    assert.ok(/^#[0-9a-f]{6}$/.test(color) && known.includes(cover) && area > 1, `${id}: ${color} ${cover} ${area}`)
    if (!b.shape) continue
    const [ox, oz] = local(b.ring[0] as Point), [x, z] = local(place as Point)
    const over = b.shape.f.flatMap(([r], n) => (holds(Array.from({ length: r.length / 3 }, (_, i) => [ox + r[i * 3] / 100, oz + r[i * 3 + 1] / 100] as Place), [x, z]) ? [n] : []))
    // Another hand may have painted the plane since: it has a tone of its own then, and that one counts.
    if (over.some((n) => b.shape!.dyed?.[n])) laid++
    else gone.push(id)
  }
  // Until December 25, 2026, 48 planes had one, and 7 in 10 of the white porches of the island were drawn as brown as the house.
  assert.ok(laid >= 350 && gone.length < rows.length * 0.12, `${laid} of ${rows.length} planes have a tone of their own; not ${gone.join(', ')}`)
})

test('no slope is laid in the covering of the flat beside it because the two came to one tone', () => {
  // On 65 roofs one did, and half of a metal roof was drawn as the sheet of its flat.
  const wrong: string[] = []
  for (const b of all) {
    const { cover } = b.look ?? {}
    if (!cover || !crownOf(b)) continue
    const tones = dress(b)
    const model: Model = [], t = new Tools(model, b.id)
    mass(t, b, false, 0.6, tones)
    for (const f of crownOf(b)!.faces) {
      if (f.pitch < pitchedFrom || f.own) continue
      const want = toned(f, tones.slope)
      // The slope wears its own tone, or one a few steps of blue beside it.
      const near = Object.entries(t.part.finish ?? {}).filter(([c, made]) => made === cover && c.slice(0, 5) === want.slice(0, 5) && Math.abs(parseInt(c.slice(5), 16) - parseInt(want.slice(5), 16)) < 6)
      if (!near.length) wrong.push(b.id)
    }
  }
  assert.deepEqual([...new Set(wrong)], [])
})

test('a stain lies on the plane under it, turned its own way, and is a shade of that roof', () => {
  const model: Model = []
  const { faces } = planes(gable, corner)
  // Its outline runs along x and y as a surveyed unit's does. It is 3 by 1 m, on the south slope.
  const [a, b, c, d] = [at(3.5, 1.5), at(6.5, 1.5), at(6.5, 2.5), at(3.5, 2.5)]
  stained(new Tools(model, 'test'), { ring: [a, b, c, d], base: 0, top: 0.1, kind: 'stain' }, 0, faces, () => '#c8c8c4')
  const drawn = model.flatMap((p) => p.faces) as Face[]
  assert.ok(drawn.length > 20)
  for (const [color, ...corners] of drawn) {
    assert.ok(parseInt(color.slice(1, 3), 16) < 0xc8 && parseInt(color.slice(1, 3), 16) > 0x80, `${color} is a little darker than the roof`)
    for (const [x, y, z] of corners as unknown as [number, number, number][]) {
      const p = street(x, z) as Place
      const f = above(faces, ...p)
      assert.ok(f, 'on the roof')
      const lift = y - world(...p, heightAt(f, ...p))[1]
      assert.ok(lift > 0.005 && lift < 0.06, `${lift.toFixed(3)} m over the roof`)
    }
  }
})
