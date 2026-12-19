// The dated land of Davis Islands as geometry: WGS84 order, closed simple rings, areas that agree
// with the recorded ones, and the agreed scene axes.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { local, origin, type Point } from '../src/atlas/geo'

interface Props {
  id: string
  role: string
  area_acres?: number
  positional_uncertainty_m?: number
  source_refs?: string[]
  claims?: string[]
  from?: string
  to?: string
}
interface Feat {
  properties: Props
  geometry: null | { type: string; coordinates: unknown }
}
const states = JSON.parse(readFileSync('data/geography/land-states.geojson', 'utf8')) as { type: string; features: Feat[] }
const sources = JSON.parse(readFileSync('data/geography/sources.json', 'utf8')) as { id: string; sha256: string; rights: string }[]
const byId = new Map(states.features.map((f) => [f.properties.id, f]))

type Ring = Point[]
const polygons = (f: Feat): Ring[][] =>
  !f.geometry ? [] : f.geometry.type === 'Polygon' ? [f.geometry.coordinates as Ring[]] : f.geometry.type === 'MultiPolygon' ? (f.geometry.coordinates as Ring[][]) : []
const areal = states.features.filter((f) => polygons(f).length)

// Shoelace area in square metres on the scene plane.
function ringArea(ring: Ring) {
  let a = 0
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, z1] = local(ring[i])
    const [x2, z2] = local(ring[i + 1])
    a += x1 * z2 - x2 * z1
  }
  return a / 2
}
const acres = (f: Feat) =>
  polygons(f).reduce((sum, [outer, ...holes]) => sum + Math.abs(ringArea(outer)) - holes.reduce((h, r) => h + Math.abs(ringArea(r)), 0), 0) / 4046.8564224

function inside([x, y]: Point, ring: Ring) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}
const onLand = (p: Point, f: Feat) => polygons(f).some(([outer, ...holes]) => inside(p, outer) && !holes.some((h) => inside(p, h)))

// Two segments cross if each straddles the other; shared endpoints of neighbours do not count.
function cross(a: Point, b: Point, c: Point, d: Point) {
  const o = (p: Point, q: Point, r: Point) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0
}
function crossings(rings: Ring[]) {
  const segs: [Point, Point][] = rings.flatMap((r) => r.slice(1).map((p, i) => [r[i], p] as [Point, Point]))
  const cell = 0.0005
  const grid = new Map<string, number[]>()
  segs.forEach(([a, b], i) => {
    for (let gx = Math.floor(Math.min(a[0], b[0]) / cell); gx <= Math.floor(Math.max(a[0], b[0]) / cell); gx++)
      for (let gy = Math.floor(Math.min(a[1], b[1]) / cell); gy <= Math.floor(Math.max(a[1], b[1]) / cell); gy++) {
        const k = gx + ',' + gy
        grid.set(k, [...(grid.get(k) ?? []), i])
      }
  })
  const found = new Set<string>()
  for (const list of grid.values())
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [s, t] = [segs[list[i]], segs[list[j]]]
        if (cross(s[0], s[1], t[0], t[1])) found.add(list[i] + ':' + list[j])
      }
  return found.size
}

test('the scene origin and axes are the agreed ones', () => {
  assert.deepEqual(origin, [-82.458, 27.922])
  assert.deepEqual(local(origin), [0, 0])
  const [east] = local([origin[0] + 0.001, origin[1]])
  const [, south] = local([origin[0], origin[1] - 0.001])
  assert.ok(east > 98 && east < 99, 'x runs east in metres')
  assert.ok(south > 110 && south < 111, 'z runs south in metres')
})

test('every coordinate is WGS84 longitude then latitude, within the island and its bay', () => {
  assert.equal(states.type, 'FeatureCollection')
  const all = (c: unknown): Point[] => (typeof (c as number[])[0] === 'number' ? [c as Point] : (c as unknown[]).flatMap(all))
  for (const f of states.features) {
    if (!f.geometry) continue
    for (const [lon, lat] of all(f.geometry.coordinates)) {
      assert.ok(lon > -82.47 && lon < -82.435, `${f.properties.id} longitude ${lon}`)
      assert.ok(lat > 27.899 && lat < 27.946, `${f.properties.id} latitude ${lat}`)
    }
  }
})

test('every ring is closed and simple, and the drawn areas agree with the recorded ones', () => {
  assert.ok(areal.length >= 13)
  for (const f of areal) {
    const rings = polygons(f).flat()
    for (const r of rings) {
      assert.ok(r.length >= 4, `${f.properties.id} has a degenerate ring`)
      assert.deepEqual(r[0], r.at(-1), `${f.properties.id} has an open ring`)
    }
    assert.equal(crossings(rings), 0, `${f.properties.id} has crossing edges`)
    // Recorded in Florida Albers; the scene plane is a local tangent plane, so they agree closely.
    const want = f.properties.area_acres
    // Areas are recorded to a tenth of an acre.
    if (want) assert.ok(Math.abs(acres(f) - want) < Math.max(0.01 * want, 0.06), `${f.properties.id}: ${acres(f).toFixed(1)} against ${want}`)
  }
})

test('the land grows through the dredging and is not later than its record', () => {
  const area = (id: string) => byId.get(id)!.properties.area_acres!
  assert.ok(area('land-1879') < 150 && area('land-1921') < 150, 'before 1924 only the natural islands')
  for (const id of ['land-1942', 'land-1954', 'land-1969', 'land-1981', 'land-1995', 'land-2026']) assert.ok(area(id) > 750, id)
  // The natural islands of 1921 lie inside every later outline: the fill was built around them.
  const natural = polygons(byId.get('land-1921')!).flatMap(([outer]) => outer.filter((_, i) => i % 5 === 0))
  for (const id of ['inferred-1928', 'land-1942', 'land-1954', 'land-1969', 'land-1981', 'land-1995', 'land-2026']) {
    const out = natural.filter((p) => !onLand(p, byId.get(id)!))
    assert.ok(out.length / natural.length < 0.1, `${id} leaves ${out.length} of ${natural.length} natural shore points in water`)
  }
})

test('the plan is a dashed outline, never land, and every outline names its sources', () => {
  assert.equal(byId.get('plan-1927')!.properties.role, 'plan')
  for (const f of states.features) {
    const { source_refs = [], claims = [], from, to } = f.properties
    if (f.properties.role === 'change') assert.ok(byId.has(from!) && byId.has(to!), f.properties.id)
    else assert.ok(source_refs.length + claims.length > 0, `${f.properties.id} has no source`)
    if (f.properties.role === 'land') assert.ok(f.properties.positional_uncertainty_m! > 0, f.properties.id)
  }
  const quads = new Set(sources.map((m) => m.id))
  for (const id of ['land-1942', 'land-1954', 'land-1969', 'land-1981', 'land-1995'])
    assert.ok(byId.get(id)!.properties.source_refs!.some((r) => quads.has(r.replace(/^geo-/, ''))), id)
  for (const m of sources) {
    assert.match(m.sha256, /^[0-9a-f]{64}$/)
    assert.match(m.rights, /public domain/i)
  }
})
