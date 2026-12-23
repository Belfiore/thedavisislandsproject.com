// Turns the survey of the ground (data/scene/grounds-2026.json, barriers-2026.json, streets-2026.json) into the
// small file the map draws from: places in whole decimetres of the scene, no provenance.
// The provenance is checked here and stays in the source files.
//
//   node scripts/compile-grounds.mjs
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const read = (name) => (existsSync('data/scene/' + name) ? JSON.parse(readFileSync('data/scene/' + name, 'utf8')) : undefined)
const [ground, fences, streets] = [read('grounds-2026.json'), read('barriers-2026.json'), read('streets-2026.json')]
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
  assert.ok(row.source && row.date && levels.has(row.confidence), `${what} ${row.id ?? ''} says where it comes from, when, and how sure it is`)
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
const out = { roads, kerbs, walks, marks, paving, pools, stalls: [...lines].map(([c, p]) => ({ c, p })), ...(ground?.lawns ? { lawns: undefined } : {}), barriers }
writeFileSync('src/content/grounds.generated.json', JSON.stringify(out) + '\n')
console.log(`Grounds · ${roads.length} carriageways · ${kerbs.length} curbs · ${walks.length} sidewalks · ${marks.reduce((n, m) => n + m.p.length / 5, 0)} painted strokes · ${paving.length} pieces of paving · ${pools.length} pools, ${pools.filter((p) => p.g).length} caged · ${barriers.length} fences, walls and hedges`)
