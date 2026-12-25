// The figures that DATA_SOURCES.md and DECISIONS.md give of the data in data/scene/, counted again: a repair of the data that leaves the words behind is found here.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'

type Row = { id: string; why?: string; source?: string | string[]; date?: string; confidence?: string; instead?: string[]; color?: string }
type Lists = Record<string, Row[]>
const read = (name: string) => JSON.parse(readFileSync(`data/scene/${name}.json`, 'utf8'))
const place = (name: string) => read('places/' + name).grounds as Lists
const words = (file: string) => readFileSync(file, 'utf8').replace(/\s+/g, ' ')
const [sources, decisions] = [words('DATA_SOURCES.md'), words('DECISIONS.md')]

/** The number that stands in a text before the words given, once and no more. */
function told(text: string, after: string, before = '') {
  const found = [...text.matchAll(new RegExp(`${before}([\\d,]+) ${after}`, 'g'))]
  assert.equal(found.length, 1, `"${before}... ${after}" stands ${found.length} times`)
  return Number(found[0][1].replaceAll(',', ''))
}

test('the figures in DATA_SOURCES.md are those of the files', () => {
  const ground = read('grounds-2026') as Lists
  const estimated = ground.paving.filter((r) => r.confidence === 'estimated').length
  assert.equal(told(sources, 'pieces of paving lie under crowns'), estimated)
  assert.equal(told(sources, 'pieces of paving, of the lawns', 'the color of '), ground.paving.filter((r) => r.color).length)
  assert.deepEqual([told(sources, 'of 851 measured'), told(sources, 'measured; the color', 'of ')], [ground.pools.filter((r) => r.confidence === 'measured').length, ground.pools.length])
  assert.equal(told(sources, 'plants with measured place'), read('trees-2026').trees.length)
  assert.equal(told(sources, 'screened pool cages'), read('cages-2026').cages.length)
  assert.equal(told(sources, 'pools outlined again'), read('basins-2026').basins.length)
  const [pools, yards] = [place('audit-pools'), place('audit-yards')]
  assert.deepEqual([told(sources, 'pools and spas,'), told(sources, 'terraces,')], [pools.pools.length, pools.paving.length])
  const taken = [pools, yards].flatMap((g) => [...g.misread.map((r) => r.id), ...g.paving.flatMap((r) => r.instead ?? [])])
  assert.equal(told(sources, 'pieces of the older reading that they replace'), new Set(taken).size)
  assert.equal(told(sources, 'readings that a look showed to be something else'), place('yards').docksMisread.length)
  assert.equal(told(sources, 'more since the second audit'), place('audit-green').docksMisread.length + yards.docksMisread.length)
})

test('the ground traced by hand is as many pieces as DECISIONS.md says', () => {
  const { misread, ...traced } = place('ground')
  assert.equal(told(decisions, 'pieces of ground were traced on the photograph'), Object.values(traced).flat().length)
  assert.equal(told(decisions, 'are three terraces and strips of grass', 'Four of the '), misread.length)
})

test('a reading is set aside once in a file, with its reason, its source, its date and how sure it is', () => {
  for (const file of readdirSync('data/scene/places')) {
    const lists = place(file.replace('.json', '')) ?? {}
    for (const list of ['misread', 'docksMisread']) {
      const rows = lists[list] ?? []
      const twice = rows.filter((r, i) => rows.findIndex((s) => s.id === r.id) !== i).map((r) => r.id)
      assert.deepEqual(twice, [], `${file}, ${list}: named more than once`)
      for (const r of rows) assert.ok(r.why && r.source && r.date && r.confidence, `${file}, ${list}: ${r.id} lacks one of them`)
    }
    // What nothing shows is a default, and a default has no day on which it was seen. All else has.
    for (const [list, rows] of Object.entries(lists)) {
      if (list === 'areas') continue
      for (const r of rows) assert.ok(r.source && r.confidence && (r.source === 'default' ? r.confidence === 'estimated' : r.date), `${file}, ${list}: ${r.id}`)
    }
  }
})
