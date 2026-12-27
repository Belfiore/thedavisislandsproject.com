// The port beyond the island (G10). Reads data/port/port.json, checks it, and writes the ignored
// public/port.json that the 3D atlas fetches after its first picture. Nothing under research/ is
// read or written. See data/port/README.md for how the file was derived from NOAA's chart.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const source = 'data/port/port.json'
if (!existsSync(source)) {
  // Without the file the atlas draws the island as it was, and no ship.
  console.log('compile-port: no data/port/port.json, nothing written')
  process.exit(0)
}
const port = JSON.parse(readFileSync(source, 'utf8'))
const [west, south, east, north] = port.window
const within = ([lon, lat], what) => {
  assert.ok(Number.isFinite(lon) && Number.isFinite(lat), `${what}: not a [longitude, latitude]`)
  assert.ok(lon >= west - 1e-6 && lon <= east + 1e-6 && lat >= south - 1e-6 && lat <= north + 1e-6, `${what}: outside the window`)
}
const ring = (points, what) => {
  assert.ok(Array.isArray(points) && points.length >= 4, `${what}: a ring needs four points`)
  points.forEach((p, i) => within(p, `${what} point ${i}`))
  assert.deepEqual(points[0], points[points.length - 1], `${what}: not closed`)
}

assert.match(port.license, /NOAA/, 'The licence must name NOAA')
assert.match(port.license, /not for navigation/i, 'The licence must say it is not for navigation')
assert.ok(port.sources.length >= 1 && port.sources.every((s) => s.cell && s.edition && s.issued && s.acquired && /^[0-9a-f]{64}$/.test(s.sha256 ?? '')), 'Every source needs a cell, an edition, its dates and a SHA-256')
port.shores.forEach((s) => s.rings.forEach((r, i) => ring(r, `${s.id} ring ${i}`)))
port.channel.areas.forEach((a, i) => ring(a.ring, `dredged area ${i} (${a.name})`))
;(port.channel.barred ?? []).forEach((a, i) => ring(a.ring, `barred area ${i} (${a.name})`))
assert.ok(port.channel.line.length >= 2, 'The channel line needs two points')
port.channel.line.forEach((p, i) => within(p, `channel line point ${i}`))
within(port.channel.swing, 'the swing point')
const kinds = new Set(['cruise', 'freighter', 'tanker', 'tow'])
const ids = new Set()
for (const b of port.berths) {
  assert.ok(!ids.has(b.id), `Two berths are called ${b.id}`)
  ids.add(b.id)
  assert.ok(kinds.has(b.kind), `${b.id}: no such kind as ${b.kind}`)
  assert.ok(b.bearing >= 0 && b.bearing < 360, `${b.id}: a bearing is 0 to 360`)
  within(b.ship, b.id)
  ;(b.out ?? []).forEach((p, i) => within(p, `${b.id} out ${i}`))
}
assert.ok(port.berths.some((b) => b.kind === 'cruise'), 'No cruise berth')
for (const m of port.marks ?? []) {
  within(m.at, 'a mark')
  assert.ok(['red', 'green', 'white'].includes(m.colour), `A mark is red, green or white, not ${m.colour}`)
}
// Nothing personal and nothing from Google: the file is the chart's and the atlas's own.
assert.ok(!/google|streetview/i.test(JSON.stringify(port)), 'No Google source may appear in the port file')

// How the bay looks from the air (data/scene/water-2026.json, G21), for the water round today's island.
const look = 'data/scene/water-2026.json'
if (existsSync(look)) {
  const { west, north, cell, width, height, shoal, dark, green, source, date, confidence } = JSON.parse(readFileSync(look, 'utf8'))
  assert.ok(source && date && confidence, `${look}: needs its source, date and confidence`)
  for (const [name, rows] of Object.entries({ shoal, dark, green })) {
    assert.equal(rows.length, height, `${look}: ${name} has ${rows.length} rows`)
    rows.forEach((row, i) => assert.ok(row.length === width && /^[0-9a-v]+$/.test(row), `${look}: ${name} row ${i}`))
  }
  port.water = { west, north, cell, width, height, shoal, dark, green }
}

writeFileSync('public/port.json', JSON.stringify(port) + '\n')
console.log(`compile-port: ${port.shores.length} shores, ${port.channel.areas.length} dredged areas, ${port.berths.length} berths, ${(port.marks ?? []).length} lights`)
