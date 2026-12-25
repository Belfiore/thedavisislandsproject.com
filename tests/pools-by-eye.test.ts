// The pools, tubs and terraces that were traced by eye (data/scene/places/audit-pools.json).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ShapeUtils, Vector2 } from 'three'
import { deepOf } from '../src/atlas/yards'
import record from '../data/scene/places/audit-pools.json'
import grounds from '../src/content/grounds.generated.json'

type P = [number, number]
type Row = { id: string; ring: number[][]; source: string | string[]; date?: string; confidence: string; area: number }
const at = ([lon, lat]: number[]): P => [(lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18]
const open = (flat: number[]) => Array.from({ length: flat.length / 2 }, (_, i): P => [flat[i * 2] / 10, flat[i * 2 + 1] / 10])
const holds = (ring: P[], [x, y]: P) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > y !== ring[j][1] > y && x < ((ring[j][0] - ring[i][0]) * (y - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit
  return hit
}
const boxOf = (ring: P[]) => [Math.min(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1])), Math.max(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[1]))]
/** Points spread over a ring, half a meter apart. */
const spread = (ring: P[]) => {
  const [x0, z0, x1, z1] = boxOf(ring)
  const out: P[] = []
  for (let x = x0 + 0.25; x < x1; x += 0.5) for (let z = z0 + 0.25; z < z1; z += 0.5) if (holds(ring, [x, z])) out.push([x, z])
  return out
}
const pools = grounds.pools.map((p) => ({ ring: open(p.r), tub: 't' in p && p.t ? open((p.t as { r: number[] }).r) : undefined })).map((p) => ({ ...p, box: boxOf(p.ring) }))

test('every pool and terrace traced by eye says from what, when and how surely, and a terrace nobody has seen is called estimated', () => {
  const { pools: water, paving, misread } = record.grounds
  assert.ok(water.length > 1000 && paving.length > 700, `${water.length} pools and tubs, ${paving.length} terraces`)
  const ids = new Set<string>()
  for (const row of [...water, ...paving] as Row[]) {
    assert.ok(!ids.has(row.id) && ids.add(row.id), `${row.id} twice`)
    if (row.source === 'default') assert.ok(row.confidence === 'estimated', row.id)
    else assert.ok([row.source].flat().every((name) => name in record.sources) && /^20\d\d-\d\d$/.test(row.date!) && ['measured', 'interpreted'].includes(row.confidence), row.id)
  }
  for (const row of misread) assert.ok(row.why.length > 10, row.id)
  assert.equal(new Set(misread.map((r) => r.id)).size, misread.length)
})

test('no two pools share their water, and a tub belongs to its pool', () => {
  const shared: string[] = []
  for (const [i, a] of pools.entries())
    for (const b of pools.slice(i + 1)) {
      if (a.box[0] > b.box[2] || b.box[0] > a.box[2] || a.box[1] > b.box[3] || b.box[1] > a.box[3]) continue
      const [less, more] = a.ring.length && spread(a.ring).length < spread(b.ring).length ? [a, b] : [b, a]
      const points = spread(less.ring)
      const both = points.filter((p) => holds(more.ring, p)).length
      if (both > Math.max(1, points.length * 0.12)) shared.push(`${less.ring[0].map(Math.round)}`)
    }
  assert.deepEqual(shared, [])
  const tubs = pools.filter((p) => p.tub)
  assert.ok(tubs.length >= 4, `${tubs.length} tubs`)
  // A tub stands wholly in its pool. One round tub is let into the edge of its pool and swells out over the terrace: the photograph shows its rim whole.
  for (const { ring, tub } of tubs) {
    const out = tub!.filter((p) => !holds(ring, p))
    if (Math.hypot(tub![0][0] - 47, tub![0][1] + 577.5) < 1) assert.ok(out.length > 0 && out.length < tub!.length, 'the round tub lies across the edge')
    else assert.deepEqual(out, [], `a tub that runs out of its pool at ${out[0]}`)
  }
})

test('a pool is drawn where it was traced, and lies in paving', () => {
  const water = record.grounds.pools as Row[]
  const paved = grounds.paving.map((p) => open(p.r)).map((ring) => ({ ring, box: boxOf(ring) }))
  let bare = 0
  for (const row of water) {
    const ring = row.ring.map(at)
    const points = spread(ring)
    const mid = points[points.length >> 1]
    const drawn = pools.filter((p) => mid[0] > p.box[0] && mid[0] < p.box[2] && mid[1] > p.box[1] && mid[1] < p.box[3] && holds(p.ring, mid))
    assert.ok(drawn.length >= 1, `${row.id} is not drawn`)
    // A step to either side of the water, one side in four may be a lawn, a hedge or the house.
    const [x0, z0, x1, z1] = boxOf(ring)
    const sides: P[] = [[x0 - 0.4, (z0 + z1) / 2], [x1 + 0.4, (z0 + z1) / 2], [(x0 + x1) / 2, z0 - 0.4], [(x0 + x1) / 2, z1 + 0.4]]
    const on = sides.filter((p) => paved.some((q) => p[0] > q.box[0] && p[0] < q.box[2] && p[1] > q.box[1] && p[1] < q.box[3] && holds(q.ring, p))).length
    if (on < 2) bare++
  }
  assert.ok(bare < water.length * 0.05, `${bare} of ${water.length} lie in the grass`)
})

test('the shallow and the deep water of a pool lie beside each other, inside its edge', () => {
  const bad: string[] = []
  let shaded = 0
  for (const { ring, box } of pools) {
    const deep = deepOf(ring)
    if (!deep) continue
    shaded++
    // As they are drawn: the edge with the deep water cut out of it, and the deep water.
    const faces = [[ring, [deep]], [deep, []]].flatMap(([line, holes]) => {
      const all = [line as P[], ...(holes as P[][])]
      const [first, ...rest] = all.map((r) => r.map(([x, z]) => new Vector2(x, z)))
      return ShapeUtils.triangulateShape(first, rest).map((t) => t.map((n) => all.flat()[n]))
    })
    const [x0, z0, x1, z1] = boxOf([...deep, ...ring])
    let twice = 0,
      out = 0
    for (let x = x0 + 0.1; x < x1; x += 0.2) for (let z = z0 + 0.1; z < z1; z += 0.2) {
      const over = faces.filter((t) => holds(t, [x, z])).length
      if (over > 1) twice++
      if (over && !holds(ring, [x, z])) out++
    }
    // In square meters.
    if (twice * 0.04 > 0.6 || out * 0.04 > 0.3) bad.push(`${box.slice(0, 2).map(Math.round)}: ${(twice * 0.04).toFixed(1)} m² twice, ${(out * 0.04).toFixed(1)} m² outside`)
  }
  assert.ok(shaded > pools.length * 0.9, `${shaded} of ${pools.length} pools are shaded toward their edge`)
  assert.deepEqual(bad, [])
})
