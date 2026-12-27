// The cutting of level sheets into triangles (src/atlas/triangles.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { grassOf, type Airport } from '../src/atlas/airport-ground'
import { shoreToday } from '../src/atlas/shore'
import { stout } from '../src/atlas/triangles'
import type { BufferGeometry, Mesh } from 'three'

type XY = [number, number]
const area = (a: XY, b: XY, c: XY) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2

test('a sheet is cut into stout triangles that cover it once, holes left out', () => {
  // A long lot whose far side has many corners: the renderer's own cutter fans out from one of them.
  const ring: XY[] = [[0, 0], ...Array.from({ length: 21 }, (_, i): XY => [i * 10, 60 + Math.sin(i) * 0.5])]
  ring.unshift([200, 0])
  const hole: XY[] = [[90, 20], [110, 20], [110, 40], [90, 40]]
  const all = [ring, hole].flat()
  const three = stout(ring, [hole])
  const whole = (r: XY[]) => Math.abs(r.reduce((s, [x, z], i) => s + x * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * z, 0)) / 2
  assert.equal(three.length, all.length)
  assert.ok(Math.abs(three.reduce((s, [a, b, c]) => s + area(all[a], all[b], all[c]), 0) - whole(ring) + whole(hole)) < 1e-6)
  for (const [a, b, c] of three) {
    const [x, z] = [0, 1].map((k) => (all[a][k] + all[b][k] + all[c][k]) / 3)
    assert.ok(!(x > 90 && x < 110 && z > 20 && z < 40), 'no triangle lies in the hole')
  }
})

test('no triangle of the land or of the airfield’s grass is a long thread', () => {
  // The land came through the grass in lines hundreds of meters long, where a triangle was a finger wide. Two corners of the shore that lie 10 cm apart leave one of that width.
  const threads = (g: BufferGeometry) => {
    const at = g.getAttribute('position')
    const sides = new Map<string, number>()
    const found: { long: number; wide: number; side: string }[] = []
    for (let i = 0; i < at.count; i += 3) {
      const p = [i, i + 1, i + 2].map((n): XY => [at.getX(n), at.getZ(n)])
      const own = p.map((q, k) => ({ long: Math.hypot(q[0] - p[(k + 1) % 3][0], q[1] - p[(k + 1) % 3][1]), side: [q, p[(k + 1) % 3]].map((c) => c.map((v) => v.toFixed(3)).join()).sort().join(' to ') }))
      for (const { side } of own) sides.set(side, (sides.get(side) ?? 0) + 1)
      const { long, side } = own.sort((a, b) => b.long - a.long)[0]
      found.push({ long, side, wide: (2 * area(p[0], p[1], p[2])) / long })
    }
    // Along the edge of a sheet, where its outline all but runs straight, a thin one cannot be helped and shows nothing.
    return found.filter(({ long, wide, side }) => long > 60 && wide < 0.09 && sides.get(side)! > 1).map(({ long, wide, side }) => `${long.toFixed(0)} m by ${wide.toFixed(2)} from ${side}`)
  }
  const land = shoreToday()!.group.getObjectByName('Land') as Mesh<BufferGeometry>
  assert.deepEqual(threads(land.geometry), [])
  assert.deepEqual(threads(grassOf(JSON.parse(readFileSync('data/scene/airport-2026.json', 'utf8')) as Airport)), [])
})
