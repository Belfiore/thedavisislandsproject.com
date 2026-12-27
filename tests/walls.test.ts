import test from 'node:test'
import assert from 'node:assert/strict'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings } from '../src/content/scene'
import { drawn } from '../src/atlas/street/models'
import { above, heightAt, over, overhangs, pitchedFrom, type Plane } from '../src/atlas/street/roof'
import { arraysOn, rowsOn } from '../src/atlas/street/rooftop'
import { bare, missing, outerWalls } from '../src/atlas/street/steps'
import { Tools, type Model } from '../src/atlas/street/parts'
import { street } from '../src/atlas/street/route'
import { crownOf, dress, mass, standing } from '../src/atlas/street/surround'
// @ts-expect-error: a plain ES module without types
import { painted } from '../scripts/outbuildings.mjs'

type XY = [number, number]
type P = [number, number, number]
const plane = (rings: P[][]): Plane => {
  const [a, b, c] = rings[0]
  const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const n = ux * vy - uy * vx
  const [sx, sy] = [(uz * vy - uy * vz) / n, (ux * vz - uz * vx) / n]
  const all = rings.flat()
  const of = (k: number) => all.map((p) => p[k])
  return { rings, a: a[2] - sx * a[0] - sy * a[1], b: sx, c: sy, pitch: Math.hypot(sx, sy), west: Math.min(...of(0)), east: Math.max(...of(0)), south: Math.min(...of(1)), north: Math.max(...of(1)), low: Math.min(...of(2)), high: Math.max(...of(2)) } as Plane
}
const flat = (x0: number, y0: number, x1: number, y1: number, z: number) => plane([[[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]])
const all = [...sceneBuildings, ...islandBuildings]
const by = (id: string) => all.find((b) => b.id === id)!
const crowns = all.flatMap((b) => {
  const crown = drawn[b.id] ? undefined : crownOf(b)
  return crown ? [{ b, crown }] : []
})

test('an edge that is an eave at its middle has a wall where it runs on inside the house', () => {
  // A tall roof with a low one all along its east edge. For five meters of that edge the wall stands half a meter behind it,
  // and for the last three the house goes on below.
  const faces = [flat(0, 0, 10, 8, 7), flat(10, -1, 14, 9, 3)]
  const outlines: XY[][] = [[[0, 0], [14, 0], [14, 3], [9.5, 3], [9.5, 8], [0, 8]]]
  const walls = missing(faces, outlines)
  const long = walls.reduce((sum, { a, b }) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0)
  assert.ok(long > 2.8 && long < 3.9, `${long.toFixed(2)} m of wall over 3 m of house`)
  for (const { low } of walls) assert.ok(low.every((z) => Math.abs(z - 3) < 0.01))
})

test('a roof whose edge runs within the outline has a wall under it all the same', () => {
  // The outline is a hand wider than the roof on one side.
  const outlines: XY[][] = [[[0, 0], [10, 0], [10, 8], [0, 8]]]
  const faces = [flat(-0.5, -0.5, 9.9, 8.5, 5)]
  const sides = outerWalls(faces, outlines, 5)
  assert.ok(sides.some(({ a, b }) => a[0] > 9 && b[0] > 9 && Math.abs(a[1] - b[1]) > 6), 'the east side is closed')
})

test('the walls that were missing between two roofs are given, stand where they belong, and are drawn', () => {
  // By rays sent out from under every roof, 465 buildings had a hole of a square meter or more while each edge was judged by its middle.
  let more = 0,
    houses = 0,
    eaves = 0
  for (const { b, crown } of crowns) {
    if (b.open) continue
    const outlines = standing(b)
    const steps = missing(crown.faces, outlines)
    const sides = bare(crown.faces, outlines, b.height.eave)
    if (steps.length || sides.length) houses++
    more += steps.length + sides.length
    for (const { a, b: to, low } of steps) {
      assert.ok(low.every((z, i) => z <= [a, to][i][2] + 1e-6 && z >= -0.5), `${b.id}: a wall that starts over its roof`)
      const mid = [0, 1, 2].map((k) => (a[k] + to[k]) / 2) as P
      if (overhangs(outlines, mid, mid)) eaves++
    }
    for (const { za, zb } of sides) assert.ok(Math.min(za, zb) > 0, b.id)
  }
  // An eave has its wall behind it and needs none here, but for the odd piece that ends just past one.
  assert.ok(eaves < more * 0.02, `${eaves} of ${more} under an eave`)
  assert.ok(houses > 500 && more > 1000, `${more} pieces of wall at ${houses} buildings`)
  // The yellow condominium over the seawall, through which one looked between its balconies, and a dozen houses with a corner open,
  // found and not named: one that is drawn again by hand has no hole any more.
  const open = crowns.filter(({ b, crown }) => !b.open && b.look?.use === 'house' && missing(crown.faces, standing(b)).length > 1).map(({ b }) => b.id)
  assert.ok(open.length > 100, `${open.length} houses with a corner open`)
  for (const id of ['city-440683', ...open.filter((_, i) => i % Math.ceil(open.length / 12) === 0)]) {
    const b = by(id)
    const model: Model = []
    mass(new Tools(model, 'test'), b, false, 0.6, dress(b))
    const drawnAt = model.flatMap((p) => p.faces).flatMap(([, ...c]) => (c.filter((p) => p !== undefined) as P[]).map((p) => street(p[0], p[2]) as XY))
    const steps = missing(crownOf(b)!.faces, standing(b))
    assert.ok(steps.length + bare(crownOf(b)!.faces, standing(b), b.height.eave).length > 0, `${id} had a hole`)
    for (const { a, b: to } of steps) for (const [x, y] of [a, to]) assert.ok(drawnAt.some((p) => Math.hypot(p[0] - x, p[1] - y) < 0.1), `${id}: a wall that is not drawn`)
  }
})

test('the houses built after their outlines were drawn have walls under the whole of their roof', () => {
  for (const id of ['osm-522963243', 'osm-522955773', 'osm-522955630', 'osm-522955662', 'city-149033', 'osm-522955769', 'osm-522955665', 'osm-522955452', 'city-139743', 'city-281569', 'city-695545', 'osm-522956689', 'city-139278', 'osm-522955660', 'city-343504', 'out--120-154']) {
    const b = by(id)
    const faces = crownOf(b)!.faces.filter((f) => f.high > 2.4)
    const rings = standing(b)
    const inside = (x: number, y: number) => rings.some((ring) => over({ rings: [ring.map(([p, q]) => [p, q, 0] as P)], west: -Infinity, east: Infinity, south: -Infinity, north: Infinity } as Plane, x, y))
    let [roof, held] = [0, 0]
    for (let x = Math.min(...faces.map((f) => f.west)); x < Math.max(...faces.map((f) => f.east)); x += 0.5)
      for (let y = Math.min(...faces.map((f) => f.south)); y < Math.max(...faces.map((f) => f.north)); y += 0.5)
        if (above(faces, x, y)) {
          roof++
          if (inside(x, y)) held++
        }
    assert.ok(held > roof * 0.7, `${id}: walls under ${Math.round((held / roof) * 100)} percent of its roof`)
  }
})

test('the shelters that the lidar saw the ground under stand open on posts', () => {
  for (const id of ['city-695300', 'city-695299', 'city-177609', 'out--70--510', 'out-497--332', 'out-808-79', 'out-382--101', 'out-79--93']) assert.ok(by(id).open, `${id} is open`)
})

test('a shed that no picture shows wears the walls of its house, and one that was seen keeps its own', () => {
  const box = (x: number, z: number, w: number): XY[] => [[x, z], [x + w, z], [x + w, z + w], [x, z + w], [x, z]].map(([p, q]) => [-82.458 + p / 98432.57, 27.922 - q / 110818.18])
  const house = { id: 'house', ring: box(0, 0, 12), look: { use: 'house', wall: '#d8d4c8', made: 'stucco', shot: true } }
  const neighbor = { id: 'neighbor', ring: box(40, 0, 12), look: { use: 'house', wall: '#445566' } }
  const shed = { id: 'shed', ring: box(18, 0, 4), look: { use: 'outbuilding', wall: '#d08a50', guess: ['wall'] } as Record<string, unknown> }
  const seen = { id: 'seen', ring: box(0, 18, 4), look: { use: 'outbuilding', wall: '#803020' } as Record<string, unknown> }
  const shelter = { id: 'shelter', open: true, ring: box(-8, 0, 4), look: { use: 'outbuilding' } as Record<string, unknown> }
  const far = { id: 'far', ring: box(0, 80, 4), look: { use: 'outbuilding' } as Record<string, unknown> }
  assert.equal(painted([house, neighbor, shed, seen, shelter, far]), 1)
  assert.deepEqual(shed.look, { use: 'outbuilding', wall: '#d8d4c8', made: 'stucco', shot: true, guess: ['wall', 'made'] })
  assert.equal(seen.look.wall, '#803020')
  assert.ok(!shelter.look.wall && !far.look.wall)
  // And so on the island: of the closed ones whose walls are a guess, most stand in the tone of a house.
  const tones = new Set(all.filter((b) => b.look?.wall && b.look.use !== 'outbuilding').map((b) => b.look!.wall))
  const sheds = all.filter((b) => !b.open && b.look?.use === 'outbuilding' && b.look.wall && b.look.guess?.includes('wall'))
  assert.ok(sheds.filter((b) => tones.has(b.look!.wall)).length > 150, `${sheds.length}`)
})

test('solar panels lie on one slope in rows along it, and none hangs past its edge', () => {
  let [arrays, slanted] = [0, 0]
  for (const { crown } of crowns)
    for (const { ring } of crown.units.filter((u) => u.kind === 'solar')) {
      const mid = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / 4) as XY
      const f = above(crown.faces, ...mid)
      if (!f || f.pitch < pitchedFrom) continue
      arrays++
      const [long, wide] = [0, 1].map((i) => Math.hypot(ring[i + 1][0] - ring[i][0], ring[i + 1][1] - ring[i][1]))
      const axis: XY = [(ring[1][0] - ring[0][0]) / long, (ring[1][1] - ring[0][1]) / long]
      const { n, m, at, kept } = rowsOn(crown.faces, f, mid, axis, long, wide)
      // The rows run level: two corners of one row are as high as each other, or two of one column are.
      const [p, q, r] = [at(0, 0), at(1, 0), at(0, 1)].map((c) => heightAt(f, ...c))
      // Not where a corner of a roof was read as a small plane that falls at a slant to the array: there it lies as it was traced.
      if (Math.min(Math.abs(p - q), Math.abs(p - r)) >= 0.005) {
        slanted++
        const [a, b] = [at(0, 0), at(1, 0)], run = Math.hypot(b[0] - a[0], b[1] - a[1])
        assert.ok(Math.abs(((b[0] - a[0]) * axis[0] + (b[1] - a[1]) * axis[1]) / run) > 0.999, 'an array turned some way that nobody read')
        assert.equal(kept.flat().filter(Boolean).length, n * m)
      }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++)
          if (kept[i][j])
            for (const c of [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]) {
              const top = above(crown.faces, ...c)
              assert.ok(top && heightAt(top, ...c) < heightAt(f, ...c) + 0.1, 'a panel past the edge of its roof, or sunk in another')
            }
    }
  assert.ok(arrays > 150, `${arrays} arrays`)
  assert.ok(slanted < 8, `${slanted} of them at a slant`)
})

test('the solar panels of one slope lie as one block: pushed from an edge together, and none of them lost for it', () => {
  type Unit = Parameters<typeof arraysOn>[1][number]
  const array = (x0: number, y0: number, x1: number, y1: number): Unit => ({ ring: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], base: 0, top: 0.14, kind: 'solar' }) as Unit
  // A slope that rises to the north, 14 m along its eave and 8 m up it. Three rows of a block were traced on the photograph
  // with their feet 0.5 m past the eave, one a hand askew of the next, and a fourth array stands by itself.
  const slope = plane([[[0, 0, 5], [14, 0, 5], [14, 8, 8], [0, 8, 8]]])
  const block = [array(1, -0.5, 5.2, 1.25), array(2, 1.35, 7.25, 3.1), array(3, 3, 8.25, 4.75)]
  const alone = array(10.5, 5, 13.65, 6.75)
  const laid = arraysOn([slope], [...block, alone])
  const of = (u: Unit) => laid.get(u)!
  const count = (f: Plane, u: Unit) => arraysOn([f], [u]).get(u)!.kept.flat().filter(Boolean).length
  assert.deepEqual([...block, alone].map((u) => of(u).kept.flat().filter(Boolean).length), [4, 5, 5, 3])
  assert.equal(new Set(block.map((u) => of(u).by.join())).size, 1, 'the block moves as one')
  assert.deepEqual(of(alone).by, [0, 0])
  const low = (u: Unit) => {
    const { rows, by } = of(u)
    return rows.mid[1] + rows.u[1] * by[0] + rows.v[1] * by[1] - rows.wide / 2
  }
  assert.ok(low(block[0]) >= -1e-9)
  // Each row starts where the one below it ends.
  for (const [k, u] of block.slice(1).entries()) assert.ok(Math.abs(low(u) - low(block[k]) - 1.75) < 1e-6, `${low(u) - low(block[k])}`)
  // Panels that lie down are cut at their own size: one of 1.75 by 1.05 m is one, not two halves.
  for (const [w, h, n] of [[1.75, 1.05, 1], [5.25, 1.05, 3], [5.25, 1.75, 5], [3.5, 2.1, 4]]) assert.equal(count(slope, array(2, 2, 2 + w, 2 + h)), n, `${w} by ${h}`)
  // On the island next to none is lost: before the arrays were laid together a panel in twenty was. One that was traced where
  // another array lies is no loss, and none is laid into another.
  let [whole, kept, lost] = [0, 0, 0]
  for (const { crown, b } of crowns) {
    const panels = [...arraysOn(crown.faces, crown.units).values()].flatMap(({ rows: r, by, kept }, n) =>
      kept.flatMap((column, i) => column.map((on, j) => {
        const at = (p: number, q: number) => [0, 1].map((k) => r.mid[k] + r.u[k] * (by[0] + ((i + p) / r.n - 0.5) * r.long) + r.v[k] * (by[1] + ((j + q) / r.m - 0.5) * r.wide)) as [number, number]
        return { n, on, at, r, mid: at(0.5, 0.5), half: [r.long / r.n / 2, r.wide / r.m / 2] }
      })),
    )
    const over = (one: (typeof panels)[number], [x, y]: [number, number], spare = 0) => {
      const [dx, dy] = [x - one.mid[0], y - one.mid[1]]
      return Math.abs(dx * one.r.u[0] + dy * one.r.u[1]) < one.half[0] - spare && Math.abs(dx * one.r.v[0] + dy * one.r.v[1]) < one.half[1] - spare
    }
    for (const one of panels) {
      whole++
      if (one.on) kept++
      else if (!panels.some((other) => other.n !== one.n && other.on && [0.1, 0.5, 0.9].some((p) => [0.1, 0.5, 0.9].some((q) => over(other, one.at(p, q)))))) lost++
      if (one.on) for (const other of panels) if (other.n !== one.n && other.on) assert.ok(![0, 0.5, 1].some((p) => [0, 0.5, 1].some((q) => over(other, one.at(p, q), 0.03))), `${b.id}: a panel lies in another array at ${one.mid.map((v) => v.toFixed(1))}`)
    }
  }
  assert.ok(whole > 1200 && lost / whole < 0.03, `${lost} of ${whole} lost, ${kept} laid`)
})

test('which way an outline runs does not hang on the corner it was begun at: a wing is no court', () => {
  const area = (r: XY[]) => r.reduce((sum, [x, y], i) => sum + x * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * y, 0) / 2
  let looked = 0
  for (const b of all) {
    const rings = b.shape?.walls
    if (!rings || rings.length < 2) continue
    const now = standing(b).map(area)
    for (const step of [1, 2]) {
      const turned = { ...b, shape: { ...b.shape!, walls: rings.map((r) => [...r.slice(step * 2), ...r.slice(0, step * 2)]) } } as typeof b
      for (const [i, one] of standing(turned).map(area).entries()) assert.ok(Math.sign(one) === Math.sign(now[i]), `${b.id}: outline ${i} turns inside out when it is begun ${step} corners on`)
    }
    looked++
  }
  assert.ok(looked > 25, `${looked}`)
  // The low front wing of this house begins on the line of its main walls, and its windows were lost for it.
  assert.ok(standing(by('city-317493')).every((ring) => area(ring) > 0))
})
