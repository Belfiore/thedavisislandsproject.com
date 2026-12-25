// The houses drawn again whole after the second audit (data/scene/places/left-houses.json): a few plain roofs that meet.
import assert from 'node:assert/strict'
import test from 'node:test'
import { local } from '../src/atlas/geo'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings } from '../src/content/scene'
import file from '../data/scene/places/left-houses.json'

type XY = [number, number]
type Row = { why: string; date: string; confidence: string; source: string[]; instead: string; walls: number[][][]; faces: { ring: number[][]; h: number[]; kind?: string; holes?: { ring: number[][] }[] }[] }
const rows = Object.entries(file.roofs.buildings as unknown as Record<string, Row>)
const at = (p: number[]) => local([p[0], p[1]]) as XY
const sizeOf = (r: XY[]) => Math.abs(r.reduce((sum, [x, z], i) => sum + x * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * z, 0)) / 2
const insideRing = ([x, z]: XY, r: XY[]) => r.reduce((is, [ax, az], i) => { const [bx, bz] = r[(i + 1) % r.length]; return az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax) ? !is : is }, false)
const offSide = (p: XY, r: XY[]) =>
  Math.min(
    ...r.map(([ax, az], i) => {
      const [bx, bz] = r[(i + 1) % r.length]
      const long = (bx - ax) ** 2 + (bz - az) ** 2 || 1
      const t = Math.min(1, Math.max(0, ((p[0] - ax) * (bx - ax) + (p[1] - az) * (bz - az)) / long))
      return Math.hypot(p[0] - ax - (bx - ax) * t, p[1] - az - (bz - az) * t)
    }),
  )

test('a house drawn again whole says why, and every plane of it is flat and no scrap', () => {
  assert.ok(rows.length >= 25)
  for (const [id, row] of rows) {
    assert.ok(row.why.length > 60 && row.date && row.confidence && row.source.length && row.instead === 'all', id)
    for (const { ring, h } of row.faces) {
      const r = ring.map(at)
      assert.ok(ring.length === h.length && sizeOf(r) > 0.08, `${id}: a scrap of ${sizeOf(r).toFixed(2)} square meters`)
      // The plane through its corners, by least squares, lies within a hand of every one of them.
      const [mx, mz, my] = [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length, h.reduce((s, y) => s + y, 0) / h.length]
      let [xx, xz, zz, xy, zy] = [0, 0, 0, 0, 0]
      r.forEach(([x, z], i) => {
        const [dx, dz, dy] = [x - mx, z - mz, h[i] - my]
        ;[xx, xz, zz, xy, zy] = [xx + dx * dx, xz + dx * dz, zz + dz * dz, xy + dx * dy, zy + dz * dy]
      })
      const det = xx * zz - xz * xz
      if (det < 1e-3) continue
      const [a, b] = [(xy * zz - zy * xz) / det, (zy * xx - xy * xz) / det]
      r.forEach(([x, z], i) => assert.ok(Math.abs(my + a * (x - mx) + b * (z - mz) - h[i]) < 0.06, `${id}: a corner off its plane`))
    }
  }
})
test('no plane of a house drawn again lies hidden under another or over it', () => {
  // A lower roof that ran on under the upper one would show through a wall, and cost twice.
  for (const [id, row] of rows) {
    const faces = row.faces.filter((f) => f.kind !== 'pergola').map((f) => ({ ring: f.ring.map(at), holes: (f.holes ?? []).map((hole) => hole.ring.map(at)) }))
    const [xs, zs] = [0, 1].map((k) => faces.flatMap((f) => f.ring.map((p) => p[k])))
    let twice = 0
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.5)
      for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.5) {
        const over = faces.filter((f) => insideRing([x, z], f.ring) && !f.holes.some((hole) => insideRing([x, z], hole)) && Math.min(offSide([x, z], f.ring), ...f.holes.map((hole) => offSide([x, z], hole))) > 0.06)
        if (over.length > 1) twice += 0.25
      }
    assert.ok(twice < 0.6, `${id}: ${twice} square meters lie under another plane`)
  }
})
test('the houses drawn again are the ones on the map', () => {
  const all = new Map([...sceneBuildings, ...islandBuildings].map((b) => [b.id, b]))
  for (const [id, row] of rows) {
    const b = all.get(id)
    assert.ok(b?.shape, `${id} is on the map`)
    const planes = row.faces.filter((f) => f.kind !== 'pergola').length
    assert.ok(Math.abs(b.shape.f.length - planes) <= planes * 0.2 + 2, `${id}: ${b.shape.f.length} planes on the map, ${planes} drawn`)
  }
})
