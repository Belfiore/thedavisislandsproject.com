// Turns the survey of the ground (data/scene/grounds-2026.json, barriers-2026.json, streets-2026.json, wires-2026.json) into the
// small file the map draws from: places in whole decimetres of the scene, no provenance.
// The provenance is checked here and stays in the source files.
//
//   node scripts/compile-grounds.mjs
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { ShapeUtils, Vector2 } from 'three'
import { parked } from './parked.mjs'

const read = (name) => (existsSync('data/scene/' + name) ? JSON.parse(readFileSync('data/scene/' + name, 'utf8')) : undefined)
const [ground, fences, streets, lines26] = [read('grounds-2026.json'), read('barriers-2026.json'), read('streets-2026.json'), read('wires-2026.json')]
const levels = new Set(['measured', 'estimated', 'interpreted'])
/** Whole decimetres east and south of the scene's origin [-82.458, 27.922]. */
const flat = (line) => {
  const out = []
  for (const [lon, lat] of line) {
    const [x, z] = [Math.round((lon + 82.458) * 984325.7), Math.round((27.922 - lat) * 1108181.8)]
    if (out.length < 2 || out.at(-2) !== x || out.at(-1) !== z) out.push(x, z)
  }
  return out
}
/** A ring without the repeated corner some sources close it with. */
const ring = (line) => {
  const out = flat(line)
  while (out.length > 6 && out[0] === out.at(-2) && out[1] === out.at(-1)) out.splice(-2)
  return out
}
const vouched = (row, what) => {
  // A default was read nowhere, so it has no date, and it may only be called estimated.
  const known = row.source === 'default' ? row.confidence === 'estimated' : row.source && row.date && levels.has(row.confidence)
  assert.ok(known, `${what} ${row.id ?? ''} says where it comes from, when, and how sure it is`)
  return row
}
const hex = (value, what) => (assert.match(value, /^#[0-9a-f]{6}$/i, what), value.toLowerCase())
const paving = (ground?.paving ?? []).flatMap((row) => {
  vouched(row, 'paving')
  const r = ring(row.ring)
  if (r.length < 6) return []
  const holes = (row.holes ?? []).map(ring).filter((h) => h.length >= 6)
  return [{ u: row.use, s: row.surface, c: hex(row.color, row.id), r, ...(holes.length ? { h: holes } : {}) }]
})
const pools = (ground?.pools ?? []).flatMap((row) => {
  vouched(row, 'pool')
  const r = ring(row.ring)
  if (r.length < 6) return []
  const over = row.cage?.ring ? ring(row.cage.ring) : undefined
  return [{ r, c: hex(row.deep, row.id), ...(row.deck ? { d: hex(row.deck, row.id) } : {}), ...(over && over.length >= 6 ? { g: { r: over, h: Math.round((row.cage.height ?? 3) * 10) } } : {}) }]
})
const lines = new Map()
for (const row of ground?.stalls ?? []) {
  const c = hex(row.color ?? '#f1efe6', 'stall')
  const p = flat(row.line)
  if (p.length === 4) lines.set(c, [...(lines.get(c) ?? []), p])
}
const barriers = (fences?.barriers ?? []).flatMap((row) => {
  vouched(row, 'barrier')
  const p = flat(row.line)
  if (p.length < 4) return []
  return [{ k: row.kind, m: row.material, t: Math.max(3, Math.round(row.height * 10)), ...(row.width >= 0.12 ? { w: Math.round(row.width * 10) } : {}), ...(row.color ? { c: hex(row.color, row.id) } : {}), p }]
})
/** The rows of a list of the streets, whose provenance stands once at its head or in every row. */
const rows = (name) => {
  const list = streets?.[name]
  if (!list) return []
  const all = Array.isArray(list) ? list : list.rows
  for (const row of all) vouched({ source: list.source, date: list.date, confidence: list.confidence, ...row }, name)
  return all
}
// The streets: the carriageway as outlines, and the curbs and sidewalks along it as lines.
const roads = rows('roads').flatMap((row) => {
  const r = ring(row.ring)
  const holes = (row.holes ?? []).map(ring).filter((h) => h.length >= 6)
  return r.length < 6 ? [] : [{ c: hex(row.color ?? '#8f8a80', 'road'), s: row.surface ?? 'asphalt', r, ...(holes.length ? { h: holes } : {}) }]
})
const kerbs = rows('kerbs').map((row) => flat(row.line)).filter((p) => p.length >= 4)
const walks = [...rows('sidewalks'), ...rows('paths')].map((row) => ({ w: Math.round((row.width ?? 1.5) * 10), ...(row.color ? { c: hex(row.color, 'path') } : {}), p: flat(row.line) })).filter(({ p }) => p.length >= 4)
// The paint is finer than a decimetre: whole centimetres, as steps from each line's first end.
const marks = Object.entries(Object.groupBy(rows('paint'), (row) => row.color)).map(([color, strokes]) => ({
  c: color === 'yellow' ? '#d9ab3c' : '#ece9df',
  p: strokes.flatMap((row) => {
    const [[a, b], [c, d]] = row.line
    const [x, z] = [Math.round((a + 82.458) * 9843257), Math.round((27.922 - b) * 11081818)]
    return [x, z, Math.round((c + 82.458) * 9843257) - x, Math.round((27.922 - d) * 11081818) - z, Math.round(row.width * 100)]
  }),
}))

/** Twice the area of a flat ring, positive where it runs clockwise as the map is seen from above. */
const twice = (r) => {
  let n = 0
  for (let i = 0; i < r.length; i += 2) n += r[i] * r[(i + 3) % r.length] - r[(i + 2) % r.length] * r[i + 1]
  return n
}
// An outline that crosses itself is cut into the wrong triangles, and one such sheet hides a whole block.
// So the triangles of every outline are added up here and must come to its own area.
const sound = ({ r, h = [] }) => {
  const points = (f) => Array.from({ length: f.length / 2 }, (_, i) => new Vector2(f[i * 2], f[i * 2 + 1]))
  const all = [r, ...h].flatMap(points)
  const cut = ShapeUtils.triangulateShape(points(r), h.map(points)).reduce((n, [i, j, k]) => n + Math.abs((all[j].x - all[i].x) * (all[k].y - all[i].y) - (all[k].x - all[i].x) * (all[j].y - all[i].y)), 0)
  const own = Math.abs(twice(r)) - h.reduce((n, hole) => n + Math.abs(twice(hole)), 0)
  return own > 0 && Math.abs(cut - own) <= own * 0.02 + 40
}
const kept = (list, what) => {
  const good = list.filter(sound)
  if (good.length < list.length) console.log(`  ${list.length - good.length} of ${list.length} ${what} left out: their outlines cross themselves`)
  assert.ok(good.length >= list.length * 0.98, `nearly every outline of the ${what} is whole`)
  return good
}
// The lawns: each lot's own grass, as a raster of 8 m cells that the map reads smoothly. Three
// characters a cell, one a channel in 64 steps from "0", and three dots where no grass was read.
const lawnsOf = (list) => {
  const size = 8
  const lots = list.filter((row) => !row.turf).map((row) => (vouched(row, 'lawn'), { r: ring(row.ring), c: [1, 3, 5].map((i) => parseInt(hex(row.color, 'lawn').slice(i, i + 2), 16)) })).filter(({ r }) => r.length >= 6)
  if (!lots.length) return undefined
  const [xs, zs] = [0, 1].map((k) => lots.flatMap(({ r }) => r.filter((_, i) => i % 2 === k)))
  const [west, north] = [xs, zs].map((v) => Math.floor(v.reduce((a, b) => Math.min(a, b)) / 10 / size) * size)
  const [across, down] = [xs, zs].map((v, k) => Math.ceil((v.reduce((a, b) => Math.max(a, b)) / 10 - [west, north][k]) / size) + 1)
  const sum = new Float64Array(across * down * 4)
  for (const { r, c } of lots) {
    const [x, z] = [0, 1].map((k) => r.filter((_, i) => i % 2 === k).map((v) => (v / 10 - [west, north][k]) / size))
    for (let j = Math.floor(Math.min(...z)); j <= Math.max(...z); j++)
      for (let i = Math.floor(Math.min(...x)); i <= Math.max(...x); i++)
        // Four places in the cell, so that a narrow lot is met and a border cell is the mean of its lots.
        for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
          let inside = false
          for (let a = 0, b = x.length - 1; a < x.length; b = a++) if (z[a] > j + v !== z[b] > j + v && i + u < ((x[b] - x[a]) * (j + v - z[a])) / (z[b] - z[a]) + x[a]) inside = !inside
          if (inside) [...c, 1].forEach((n, k) => (sum[(j * across + i) * 4 + k] += n))
        }
  }
  let tones = ''
  for (let n = 0; n < across * down; n++) tones += sum[n * 4 + 3] ? [0, 1, 2].map((k) => String.fromCharCode(48 + Math.min(63, Math.round(sum[n * 4 + k] / sum[n * 4 + 3] / 4)))).join('') : '...'
  return { west, north, size, across, down, tones }
}
const lawns = lawnsOf(ground?.lawns ?? [])
for (const row of (ground?.lawns ?? []).filter((r) => r.turf)) paving.push({ u: 'patio', s: 'turf', c: hex(row.color, 'turf'), r: ring(row.ring) })
/** Docks, boathouses, lifts and gangways: what each is, how high it stands over the water and its roof, in decimetres. */
const docks = (ground?.docks ?? []).filter((row) => !row.lost).flatMap((row) => {
  vouched(row, 'dock')
  const r = ring(row.ring)
  return r.length < 6 ? [] : [{ k: row.kind, r, h: Math.round((row.height ?? 1.2) * 10), ...(row.top ? { t: Math.round(row.top * 10) } : {}) }]
})
// The street lamps, the utility poles and the lines between them.
const dm = (v) => Math.round(v * 10)
const lamps = Object.entries(Object.groupBy(lines26?.lamps ?? [], (row) => vouched(row, 'lamp').kind)).map(([k, list]) => ({ k, p: list.flatMap((row) => [...flat([row.at]), dm(row.height), Math.round(row.arm)]) }))
const poles = (lines26?.poles ?? []).flatMap((row) => (vouched(row, 'pole'), [...flat([row.at]), dm(row.height), Math.round(row.turn), (row.crossarm ? 1 : 0) + (row.transformer ? 2 : 0)]))
const wires = (lines26?.spans ?? []).flatMap((row) => (vouched(row, 'line'), [...flat([row.line[0]]), dm(row.heights[0]), ...flat([row.line[1]]), dm(row.heights[1]), dm(row.sag)]))

// Cars in the drives: dressing, stood only where one fits.
const houses = ['scene', 'island'].flatMap((name) => JSON.parse(readFileSync(`src/content/${name}.generated.json`, 'utf8')).buildings.map((b) => ring(b.ring)))
const cars = parked({ drives: paving.filter((p) => p.u === 'driveway').map((p) => p.r), houses, walks, kerbs })

const out = {
  roads: kept(roads, 'carriageways'),
  kerbs,
  walks,
  marks,
  paving: kept(paving, 'pieces of paving'),
  pools: kept(pools, 'pools'),
  stalls: [...lines].map(([c, p]) => ({ c, p })),
  ...(lawns ? { lawns } : {}),
  barriers,
  docks,
  cars,
  lamps,
  poles,
  wires,
}
writeFileSync('src/content/grounds.generated.json', JSON.stringify(out) + '\n')
console.log(`Grounds · ${out.roads.length} carriageways · ${kerbs.length} curbs · ${walks.length} sidewalks · ${marks.reduce((n, m) => n + m.p.length / 5, 0)} painted strokes · ${out.paving.length} pieces of paving · ${out.pools.length} pools, ${out.pools.filter((p) => p.g).length} caged · ${barriers.length} fences, walls and hedges · ${docks.length} docks · ${cars.length / 5} cars in the drives`)
console.log(`Lines · ${lamps.reduce((n, l) => n + l.p.length / 4, 0)} street lamps · ${poles.length / 5} utility poles · ${wires.length / 7} spans`)
