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
import { above, heightAt, eaveDepth, enclosure, nearest, pitchedFrom, planes, raise } from '../src/atlas/street/roof'
import { pergola, stained } from '../src/atlas/street/rooftop'
import { street, world } from '../src/atlas/street/route'
import { apart, guessed, contrast, crownOf, dress, island, mass, standing, sunlit, tints, toned } from '../src/atlas/street/surround'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings, type RoofShape, type SceneBuilding } from '../src/content/scene'

type Place = [number, number]
type Hand = { source: string | string[]; date: string; confidence: string; why: string; instead?: Place[]; faces?: { ring: Place[]; h: number[]; kind?: string; color?: string }[]; units?: { at: Place; base: number; top: number; kind: string }[]; tones?: { at: Place; color: string }[]; walls?: Place[][]; edge?: number }
type Measured = { faces: { ring: Place[]; h: number[]; kind?: string }[]; units?: unknown[] }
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
    const over = b.look?.row?.roofs?.map(sunlit)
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

test('a slope to the north is darker than one to the south, and a plane with a tone of its own keeps it', () => {
  const { faces } = planes(gable, corner)
  const light = (color: string) => [1, 3, 5].reduce((n, i) => n + parseInt(color.slice(i, i + 2), 16), 0)
  const [north, south] = faces.map((f) => light(toned(f, '#a0a0a0')))
  assert.ok(north < light('#a0a0a0') && south > light('#a0a0a0'), `north ${north}, south ${south}`)
  assert.equal(toned(planes({ ...gable, dyed: { 0: ['#74716a'] } }, corner).faces[0], '#a0a0a0'), sunlit('#74716a'))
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
