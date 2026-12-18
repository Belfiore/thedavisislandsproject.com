// One-off preparation of the land outline behind the /storms track map.
// Input: Natural Earth 1:10m land and lakes (public domain), downloaded outside the repo:
//   https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_land.geojson
//   https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_lakes.geojson
// Usage: node scripts/prepare-coast.mjs <ne_10m_land.geojson> <ne_10m_lakes.geojson>
// Output: data/basemap/gulf-coast.json, land clipped to the map window and simplified.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

export const window = { west: -91, east: -74, south: 20, north: 33 }
const tolerance = 0.02 // degrees, Douglas-Peucker

/** Sutherland-Hodgman against one axis-aligned edge. */
function clipEdge(ring, inside, cross) {
  const out = []
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    const ia = inside(a)
    const ib = inside(b)
    if (ia) out.push(a)
    if (ia !== ib) out.push(cross(a, b))
  }
  return out
}
const atX = (x) => (a, b) => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])]
const atY = (y) => (a, b) => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y]
export function clip(ring, w = window) {
  let r = ring.slice(0, -1)
  r = clipEdge(r, (p) => p[0] >= w.west, atX(w.west))
  if (r.length) r = clipEdge(r, (p) => p[0] <= w.east, atX(w.east))
  if (r.length) r = clipEdge(r, (p) => p[1] >= w.south, atY(w.south))
  if (r.length) r = clipEdge(r, (p) => p[1] <= w.north, atY(w.north))
  return r
}
export function simplify(points, eps = tolerance) {
  if (points.length < 3) return points
  const [a, b] = [points[0], points[points.length - 1]]
  let worst = 0
  let index = 0
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const len = Math.hypot(dx, dy) || 1e-12
    const d = Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / len
    if (d > worst) ((worst = d), (index = i))
  }
  if (worst <= eps) return [a, b]
  return [
    ...simplify(points.slice(0, index + 1), eps).slice(0, -1),
    ...simplify(points.slice(index), eps),
  ]
}
const rings = (geojson) =>
  geojson.features.flatMap((f) =>
    f.geometry.type === 'Polygon'
      ? [f.geometry.coordinates[0]]
      : f.geometry.coordinates.map((p) => p[0]),
  )
function prepare(path, minArea) {
  return (
    rings(JSON.parse(readFileSync(path, 'utf8')))
      .map((r) => clip(r))
      .filter((r) => r.length >= 4)
      // An open polyline from the first to the last vertex, then closed: a closed ring's ends coincide.
      .map((r) => [...simplify(r), r[0]].map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]))
      .filter((r) => r.length >= 4 && Math.abs(area(r)) >= minArea)
  )
}
const area = (r) =>
  r.reduce((s, p, i) => s + (i ? r[i - 1][0] * p[1] - p[0] * r[i - 1][1] : 0), 0) / 2

if (process.argv[1]?.endsWith('prepare-coast.mjs')) {
  const [land, lakes] = process.argv.slice(2)
  const out = {
    source: 'Natural Earth 1:10m land and lakes, public domain (naturalearthdata.com)',
    window,
    land: prepare(land, 0.004),
    lakes: prepare(lakes, 0.05),
  }
  mkdirSync('data/basemap', { recursive: true })
  writeFileSync('data/basemap/gulf-coast.json', JSON.stringify(out) + '\n')
  console.log(
    `Coast · ${out.land.length} land rings · ${out.lakes.length} lakes · ${out.land.flat().length} points`,
  )
}
