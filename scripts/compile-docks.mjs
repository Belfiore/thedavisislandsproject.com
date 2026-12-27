// The private docks of today's island (data/scene/docks-2026.json, read by scripts/scene/docks.py), with what was put right by
// hand (`docks` and `docksMisread` among the grounds of data/scene/places/), checked and packed small for the 3D map: src/content/docks.generated.json.
// Places are whole centimeters of the scene, heights centimeters over the water, lengths decimeters, bearings compass degrees.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { byHand } from './by-hand.mjs'

const source = 'data/scene/docks-2026.json'
const target = 'src/content/docks.generated.json'
if (!existsSync(source)) {
  writeFileSync(target, 'null\n')
  console.log(`compile-docks: no ${source}`)
  process.exit(0)
}
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const cm = ([lon, lat]) => {
  assert.ok(lon > -82.47 && lon < -82.44 && lat > 27.9 && lat < 27.945, `${lon}, ${lat} is not on Davis Islands`)
  return [Math.round((lon + 82.458) * 9843257), Math.round((27.922 - lat) * 11081818)]
}
const levels = new Set(['measured', 'interpreted', 'estimated'])
const kinds = ['deck', 'float', 'lift', 'boat', 'pile', 'drop']
const hand = byHand('grounds')
const gone = new Map((hand?.docksMisread ?? []).map((row) => [row.id, row]))
const measured = read(source).docks
// What one hand drew another may have drawn again since, so either list can lose a row.
const drawn = [...measured, ...(hand?.docks ?? [])]
for (const [id, row] of gone) assert.ok(row.why && drawn.some((d) => d.id === id), `${id} is on no list of docks, or nothing says why it goes`)
for (const [id, row] of gone) assert.ok(row.source && levels.has(row.confidence) && /^\d{4}(-\d{2}){0,2}$/.test(row.date), `${id}: goes without a source, a date or a confidence`)
// A dock drawn again by hand under the name of the reading it replaces went with it: both were on the list of what is set aside.
for (const row of hand?.docks ?? []) assert.ok(!measured.some((d) => d.id === row.id), `${row.id}: a dock drawn by hand has the name of a surveyed one, and needs its own`)
const rows = drawn.filter((row) => !gone.has(row.id))
const names = new Set()
for (const row of rows) {
  assert.ok(row.id && !names.has(row.id), `${row.id}: a second of that name`)
  names.add(row.id)
  assert.ok(kinds.includes(row.kind) && row.source && levels.has(row.confidence) && /^\d{4}(-\d{2}){0,2}$/.test(row.date), `${row.id}: without a kind, a source, a date or a confidence`)
  if (row.confidence === 'estimated') assert.ok(row.basis, `${row.id}: estimated, and nothing says from what`)
}
const of = (kind) => rows.filter((row) => row.kind === kind)
// The piles the lidar saw standing by themselves (data/scene/grounds-2026.json): the outer ones a boat ties up to, and those of a dock
// that is gone. One that stands at a deck, in a lift or a boat, or close to another is drawn with that, and the two harbors, whose
// piles are laid out one by one (src/atlas/marina.ts), keep their own.
const misread = new Set((hand?.misread ?? []).map((row) => row.id))
const harbors = [[31800, -103000, 46200, -88500], [56000, 139500, 87000, 160000]]
const boxed = (row) => {
  const [x, z] = cm(row.at)
  const [s, c] = [Math.sin((row.bearing * Math.PI) / 180), Math.cos((row.bearing * Math.PI) / 180)]
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [x + (s * a * row.long + c * b * row.wide) * 50, z + (-c * a * row.long + s * b * row.wide) * 50])
}
const taken = rows.filter((row) => row.kind !== 'pile').map((row) => (row.ring ? row.ring.map(cm) : boxed(row)))
const inside = ([x, z], ring) => ring.reduce((is, [ax, az], i) => {
  const [bx, bz] = ring[(i + 1) % ring.length]
  return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !is : is
}, false)
const off = ([x, z], [ax, az], [bx, bz]) => {
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)))
  return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t)
}
// The land as compile-shore.mjs left it, which runs before this. A post the lidar found behind the wall holds up a rail or a wall: it is no
// pile, and it stood in a lawn as a stub or lay buried in it.
const land = read('src/content/shore.generated.json').rings.map(({ p }) => {
  let [x, z] = [0, 0]
  return Array.from({ length: p.length / 2 }, (_, i) => [(x += p[2 * i]), (z += p[2 * i + 1])])
})
const piles = of('pile').map((row) => [...cm(row.at), Math.round((row.high ?? 1.6) * 100)])
for (const row of read('data/scene/grounds-2026.json').docks) {
  if (row.kind !== 'pile' || misread.has(row.id) || row.height < 0.9 || row.height > 3.4) continue
  const ring = row.ring.map(cm)
  const at = [0, 1].map((k) => Math.round(ring.reduce((sum, p) => sum + p[k], 0) / ring.length))
  if (harbors.some(([x0, z0, x1, z1]) => at[0] > x0 && at[0] < x1 && at[1] > z0 && at[1] < z1)) continue
  if (land.some((ring) => inside(at, ring))) continue
  if (piles.some((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < 70)) continue
  if (taken.some((ring) => inside(at, ring) || ring.some((p, i) => off(at, p, ring[(i + 1) % ring.length]) < 45))) continue
  piles.push([...at, Math.round(row.height * 100)])
}
// A dock is of wood or of concrete: gray, tan or brown. One that reads green lay under a tree in the photograph, and a pink or a violet one
// under kayaks. Its own color is not known, and it takes the ordinary one of the map (src/atlas/docks.ts).
let covered = 0
const boards = (hex) => {
  if (!hex) return hex
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const green = (g - (r + b) / 2) / Math.max(r, g, b, 1)
  if (green <= 0.06 && green >= -0.04) return hex
  covered++
}
const deck = (row) => ({ r: row.ring.flatMap(cm), ...(row.holes ? { o: row.holes.map((h) => h.flatMap(cm)) } : {}), h: Math.round(row.high * 100), c: boards(row.color), ...(row.kind === 'float' ? { f: 1 } : {}) })
const out = {
  decks: [...of('deck'), ...of('float')].map(deck),
  lifts: of('lift').map((row) => [...cm(row.at), row.bearing, Math.round(row.long * 10), Math.round(row.wide * 10)]),
  boats: of('boat').map((row) => [...cm(row.at), row.bearing, Math.round(row.long * 10), Math.round(row.wide * 10), row.raised ? 1 : 0]),
  // Piles that stand by themselves: where, and how far their heads stand over the water.
  piles,
  // Boats that stand ashore on their trailers: where, which way the bow points, the length, whether she lies under a cover, gray or blue, and
  // whether she is a keelboat with her mast up.
  ashore: (hand?.boatsAshore ?? []).map((row) => {
    assert.ok(row.id && row.source && levels.has(row.confidence) && /^\d{4}(-\d{2}){0,2}$/.test(row.date) && row.long > 3 && row.long < 12, `${row.id}: a boat ashore says from what, when and how long`)
    return [...cm(row.at), row.bearing, Math.round(row.long * 10), row.racer ? 3 : row.cover === 'blue' ? 2 : row.cover ? 1 : 0]
  }),
  // Ground that the later survey shows bare, or with other boats than the photograph has: what the photograph shows on trailers there is gone.
  cleared: (hand?.yardsCleared ?? []).map((row) => (assert.ok(row.id && row.why && row.source && levels.has(row.confidence), `${row.id}: a yard that was cleared says from what and why`), row.ring.flatMap(cm))),
}
writeFileSync(target, JSON.stringify(out) + '\n')
console.log(`Docks · ${out.decks.length} decks and floats · ${out.lifts.length} lifts · ${out.piles.length} piles by themselves · ${out.boats.length} boats, ${out.boats.filter((b) => b[5]).length} of them on a lift · ${gone.size} readings set aside by hand · ${covered} with the color of what lay over them`)
