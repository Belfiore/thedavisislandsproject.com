import test from 'node:test'
import assert from 'node:assert/strict'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings } from '../src/content/scene'
import { drawn } from '../src/atlas/street/models'
import { corners, edges, enclosure, lowStep, overhangs } from '../src/atlas/street/roof'
import { crownOf, standing } from '../src/atlas/street/surround'

const houses = [...islandBuildings, ...sceneBuildings].flatMap((b) => {
  const crown = b.open || drawn[b.id] ? undefined : crownOf(b)
  return crown ? [{ b, faces: crown.faces, rings: standing(b), runs: enclosure(crown.faces, standing(b), b.height.eave) }] : []
})
const reach = (p: [number, number], a: readonly number[], b: readonly number[]) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p[0] - a[0] - dx * k, p[1] - a[1] - dy * k)
}

test('no wall of a house ends in the open beside another, with the lawn showing between them', () => {
  const open: string[] = []
  for (const { b, runs } of houses)
    runs.forEach((run, i) => {
      for (const [p, q] of [[run.a, run.b], [run.b, run.a]]) {
        // The piece that carries the same wall straight on past its other end is no other wall.
        const on = (o: (typeof runs)[number]) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05 && [[o.a, o.b], [o.b, o.a]].some(([c, d]) => Math.hypot(c[0] - q[0], c[1] - q[1]) < 0.001 && reach(q, p, d) < 0.001)
        const far = Math.min(...runs.map((o, j) => (j === i || on(o) ? Infinity : reach(p, o.a, o.b))))
        // Nothing within the widest opening that is closed: a way in, or a wall that stands alone.
        if (far > 0.08 && far < 2.4) open.push(`${b.id}: ${far.toFixed(2)} m`)
      }
    })
  assert.deepEqual(open, [])
})

test('where a wall drops from one level of the roof to the next, the wall between the two levels meets it', () => {
  let closed = 0
  for (const { b, faces, rings, runs } of houses) {
    const steps = edges(faces).filter((e) => e.low && Math.max(e.a[2] - e.low[0], e.b[2] - e.low[1]) >= lowStep && !overhangs(rings, e.a, e.b))
    for (const { a, b: to, low, high } of corners(faces, rings, runs)) {
      closed++
      assert.ok(high - low >= lowStep && Math.hypot(a[0] - to[0], a[1] - to[1]) < 1.2, b.id)
      assert.ok(Math.min(...steps.map((s) => reach(to, s.a, s.b))) < 0.01, `${b.id}: it ends on the wall between the levels`)
    }
  }
  assert.ok(closed > 500, `${closed} corners`)
})

test('the edge of eaves that reach over a lower roof is no wall', () => {
  const square: [number, number][][] = [[[0, 0], [10, 0], [10, 10], [0, 10]]]
  assert.equal(overhangs(square, [2, -0.7, 6], [8, -0.7, 6]), true)
  assert.equal(overhangs(square, [2, 0.7, 6], [8, 0.7, 6]), false, 'inside the outline it is a wall')
  assert.equal(overhangs(square, [2, -3, 6], [8, -3, 6]), false, 'and so it is on a wing the outline leaves out')
  assert.equal(overhangs([], [2, -0.7, 6], [8, -0.7, 6]), false, 'an open roof has no outline to stand outside of')
})
