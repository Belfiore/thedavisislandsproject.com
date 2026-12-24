// The waterfront's ground work: runway paint at the published figures, court lines, the sand and
// the basin walk. None of it is surveyed paint. Each test holds it to the figures that are
// published and to the mapped ground it lies on.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { local, type AtlasData } from '../src/atlas/geo'
import type { XY } from '../src/atlas/flora'
import { courtLines, levels, markings, strip, waterfront, type Mark, type Strip } from '../src/atlas/waterfront'
import { courts, runways } from '../src/content/landmarks'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const foot = 0.3048
const inside = ([x, y]: XY, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, e] = ring[j]
    if (b > y !== e > y && x < ((c - a) * (y - b)) / (e - b) + a) hit = !hit
  }
  return hit
}
const centre = (m: Mark): XY => [m.quad.reduce((n, p) => n + p[0], 0) / 4, m.quad.reduce((n, p) => n + p[1], 0) / 4]
const strips = runways.map((r) => strip(r, atlas.areas.find((a) => a.id === r.way)!.p.map(local) as XY[])!)
const of = (designator: string) => strips.find((s) => s.runway.designator === designator)!
const along = (s: Strip, p: XY) => (p[0] - s.ends[0][0]) * s.u[0] + (p[1] - s.ends[0][1]) * s.u[1]
const across = (s: Strip, p: XY) => (p[0] - s.ends[0][0]) * s.r[0] + (p[1] - s.ends[0][1]) * s.r[1]

test('each mapped runway agrees with its published length and width, and is laid end for end by its number', () => {
  assert.deepEqual(runways.map((r) => r.designator).sort(), ['18/36', '4/22'])
  for (const s of strips) {
    // The mapped pavement and the published figures are two sources: they agree to the metre.
    assert.ok(Math.abs(s.long - s.runway.length_m) < 1.5, `${s.runway.designator} is ${s.long.toFixed(0)} m long as mapped, ${s.runway.length_m} m as published`)
    assert.ok(Math.abs(s.wide - s.runway.width_m) / s.runway.width_m < 0.2, `${s.runway.designator} is ${s.wide.toFixed(1)} m wide as mapped`)
    assert.equal(s.ends[0].length, 2)
  }
  // Runway 4 is landed heading north-east, so its end is the south-west one. Runway 18 is landed
  // heading south, so its end is the north one. East is +x and south is +z.
  const [four, eighteen] = [of('4/22'), of('18/36')]
  assert.ok(four.ends[0][0] < four.ends[1][0] && four.ends[0][1] > four.ends[1][1], 'the 4 end is the south-west end')
  assert.ok(eighteen.ends[0][1] < eighteen.ends[1][1], 'the 18 end is the north end')
  assert.ok(four.u[0] > 0 && four.u[1] < 0)
  // A pilot's right hand on a northerly heading is east.
  assert.ok(of('18/36').r[0] < 0, 'heading south, the right hand is west')
})

test('the paint is the published paint: thresholds displaced by the published feet, and the four numbers at their own ends', () => {
  for (const s of strips) {
    const marks = markings(s, strips.filter((o) => o !== s).map((o) => o.ring))
    const kinds = new Set(marks.map((m) => m.kind))
    for (const kind of ['centre', 'bar', 'arrow', 'chevron', 'numeral', 'stripe'] as const) assert.ok(kinds.has(kind), `${s.runway.designator} has no ${kind}`)
    assert.ok(!kinds.has('edge'), `${s.runway.designator} still has edge lines the aerial does not`)
    // Every mark lies on the runway's own pavement.
    // The side stripes stand at the published width, which the mapped pavement misses by up to a yard.
    for (const m of marks) {
      const c = centre(m)
      const w = across(s, c)
      const p: XY = m.kind === 'edge' ? [c[0] - s.r[0] * Math.sign(w) * 1.5, c[1] - s.r[1] * Math.sign(w) * 1.5] : c
      assert.ok(inside(p, s.ring), `a ${m.kind} of ${m.of} lies off runway ${s.runway.designator}`)
    }
    for (const end of [0, 1] as const) {
      const name = s.runway.ends[end]
      const from = (p: XY) => (end ? s.long - along(s, p) : along(s, p))
      // The bar's near edge stands at the displaced threshold.
      const bar = marks.filter((m) => m.kind === 'bar' && m.of === name)
      assert.equal(bar.length, 1)
      const near = Math.min(...bar[0].quad.map(from))
      assert.ok(Math.abs(near - s.runway.displaced_ft[end] * foot) < 0.01, `the ${name} threshold stands ${(near / foot).toFixed(0)} ft in, published ${s.runway.displaced_ft[end]} ft`)
      // Arrows and chevrons before the bar, the number after it.
      for (const m of marks.filter((m) => (m.kind === 'arrow' || m.kind === 'chevron') && m.of === name)) assert.ok(from(centre(m)) < near)
      const numeral = marks.filter((m) => m.kind === 'numeral' && m.of === name)
      assert.ok(numeral.length >= 3)
      for (const m of numeral) assert.ok(from(centre(m)) > near && from(centre(m)) < near + 40, `the number ${name} is not just past its bar`)
      // Read by a landing pilot, the digits run left to right: one group of strokes for each digit.
      const right = (p: XY) => (end ? -across(s, p) : across(s, p))
      const xs = numeral.map((m) => right(centre(m))).sort((a, b) => a - b)
      const groups = xs.reduce((n, x, i) => n + (i && x - xs[i - 1] > 2.2 * Math.min(1, s.runway.width_ft / 100) ? 1 : 0), 1)
      assert.ok(groups >= name.length, `${name} is painted as ${groups} group${groups === 1 ? '' : 's'} of strokes`)
      assert.ok(Math.abs((xs[0] + xs[xs.length - 1]) / 2) < 2.5, `${name} is off the centre line`)
    }
  }
  assert.deepEqual(strips.flatMap((s) => s.runway.ends).sort(), ['18', '22', '36', '4'])
  assert.deepEqual(of('4/22').runway.displaced_ft, [179, 180])
  assert.deepEqual(of('18/36').runway.displaced_ft, [203, 201])
})

test('a numeral is not mirrored: the 4 opens to the left of its stem and the 1 carries its flag on the left', () => {
  const four = of('4/22')
  const marks = markings(four).filter((m) => m.kind === 'numeral' && m.of === '4')
  // Three strokes: the stem is the one lying along the runway.
  const span = (m: Mark, f: (p: XY) => number) => Math.max(...m.quad.map(f)) - Math.min(...m.quad.map(f))
  const stem = marks.reduce((best, m) => (span(m, (p) => along(four, p)) > span(best, (p) => along(four, p)) ? m : best))
  const rest = marks.filter((m) => m !== stem)
  assert.equal(rest.length, 2)
  for (const m of rest) assert.ok(across(four, centre(m)) < across(four, centre(stem)), 'the 4 is mirrored')
  const eighteen = of('18/36')
  const one = markings(eighteen)
    .filter((m) => m.kind === 'numeral' && m.of === '18')
    .sort((a, b) => across(eighteen, centre(a)) - across(eighteen, centre(b)))
  // The leftmost two strokes are the 1: its flag lies left of its stem and at its top, which is the far end from the threshold.
  const [flag, post] = one[0] && span(one[0], (p) => along(eighteen, p)) < span(one[1], (p) => along(eighteen, p)) ? [one[0], one[1]] : [one[1], one[0]]
  assert.ok(across(eighteen, centre(flag)) < across(eighteen, centre(post)))
  assert.ok(along(eighteen, centre(flag)) > along(eighteen, centre(post)))
})

test('eight courts take their lines inside their mapped outlines', () => {
  const mapped = atlas.areas.filter((a) => courts.has(a.id))
  assert.equal(mapped.length, 8)
  for (const a of mapped) {
    const ring = a.p.map(local) as XY[]
    const lines = courtLines(ring)
    assert.equal(lines.length, 10)
    assert.equal(lines.filter((l) => l.net).length, 1)
    for (const l of lines.filter((l) => !l.net)) for (const p of l.quad) assert.ok(inside(p, ring), `a line of court ${a.id} leaves it`)
  }
})

test('the ground work is two draw calls, takes no clicks, and lies just over the surface it is painted on', () => {
  const { paint, ground, plan } = waterfront(atlas)
  assert.equal(plan.strips.length, 2)
  assert.equal(plan.courtLines, 80)
  assert.ok(plan.joints > 400, 'the seawall cap has its joints')
  assert.ok(plan.sand > 40 && plan.sand < 280, `the sand runs ${plan.sand.toFixed(0)} m of shore`)
  assert.ok(plan.quay > 2, 'the basin has its walk')
  assert.ok(paint.material.polygonOffset, 'the paint is a film over its surface, not a second surface at the same depth')
  const count = (mesh: typeof paint) => mesh.geometry.getAttribute('position').count / 3
  assert.ok(count(paint) + count(ground) < 12_000, `${count(paint) + count(ground)} triangles`)
  // Runway paint stands a centimetre over the runway, and nothing of the film is higher.
  const y = paint.geometry.getAttribute('position')
  let top = -Infinity
  for (let i = 0; i < y.count; i++) top = Math.max(top, y.getY(i))
  assert.ok(Math.abs(top - (levels.runway + 0.012)) < 1e-6)
  const hits: unknown[] = []
  paint.raycast(undefined as never, hits as never)
  ground.raycast(undefined as never, hits as never)
  assert.equal(hits.length, 0)
  paint.geometry.dispose()
  ground.geometry.dispose()
})
