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
for (const [id, row] of gone) assert.ok(row.why && measured.some((d) => d.id === id), `${id} is on no list of docks, or nothing says why it goes`)
const rows = [...measured.filter((row) => !gone.has(row.id)), ...(hand?.docks ?? [])]
const names = new Set()
for (const row of rows) {
  assert.ok(row.id && !names.has(row.id), `${row.id}: a second of that name`)
  names.add(row.id)
  assert.ok(kinds.includes(row.kind) && row.source && levels.has(row.confidence) && /^\d{4}(-\d{2}){0,2}$/.test(row.date), `${row.id}: without a kind, a source, a date or a confidence`)
  if (row.confidence === 'estimated') assert.ok(row.basis, `${row.id}: estimated, and nothing says from what`)
}
const of = (kind) => rows.filter((row) => row.kind === kind)
const deck = (row) => ({ r: row.ring.flatMap(cm), ...(row.holes ? { o: row.holes.map((h) => h.flatMap(cm)) } : {}), h: Math.round(row.high * 100), c: row.color, ...(row.kind === 'float' ? { f: 1 } : {}) })
const out = {
  decks: [...of('deck'), ...of('float')].map(deck),
  lifts: of('lift').map((row) => [...cm(row.at), row.bearing, Math.round(row.long * 10), Math.round(row.wide * 10)]),
  boats: of('boat').map((row) => [...cm(row.at), row.bearing, Math.round(row.long * 10), Math.round(row.wide * 10), row.raised ? 1 : 0]),
}
writeFileSync(target, JSON.stringify(out) + '\n')
console.log(`Docks · ${out.decks.length} decks and floats · ${out.lifts.length} lifts · ${out.boats.length} boats, ${out.boats.filter((b) => b[5]).length} of them on a lift · ${gone.size} readings set aside by hand`)
