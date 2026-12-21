// Publication boundary for the neighbourhood gazetteer (research batch 100xx), read by /places.
// Reads research/datasets/gazetteer/places.json when it is there (or the file GAZETTEER_PATH names)
// and projects only the public fields into src/content/gazetteer.generated.json. When the dataset is
// not in this checkout yet, it writes an empty list, so the site still builds: /places then shows the
// site's own place records, and the categories with nothing in them are hidden.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const path = process.env.GAZETTEER_PATH ?? (process.env.RESEARCH_ROOT ?? 'research/') + 'datasets/gazetteer/places.json'
const out = process.env.GAZETTEER_OUT ?? 'src/content/gazetteer.generated.json'

// The README's eleven display categories, by the name research gives them.
const categoryKeys = {
  'Parks and green space': 'parks',
  'Sports and recreation': 'sports',
  'Water: basins, marinas, ramps, channels, beaches': 'water',
  'Hotels and lodging': 'hotels',
  'Clubs and gathering places': 'clubs',
  Schools: 'schools',
  Churches: 'churches',
  'Civic and health': 'civic',
  Aviation: 'aviation',
  'Businesses (Village and elsewhere)': 'businesses',
  'Lost places': 'lost',
}
const statuses = new Set(['present', 'lost', 'never_built', 'unknown'])
/** A four-digit year, or null for anything else. */
const yearOf = (value) => (/^\d{4}$/.test(String(value ?? '')) ? Number(value) : null)

let records = []
let source = null
if (existsSync(path)) {
  const data = JSON.parse(readFileSync(path, 'utf8'))
  assert.ok(Array.isArray(data.records), 'The gazetteer has a records list')
  assert.equal(data.records.length, data.stats?.records ?? data.records.length, 'The record count matches its stats')
  source = { title: data.title, batch: data.batch, generated_on: data.generated_on }
  const ids = new Set()
  records = data.records.map((r) => {
    assert.ok(!ids.has(r.id), 'Duplicate gazetteer id ' + r.id)
    ids.add(r.id)
    const category = categoryKeys[r.category]
    assert.ok(category && category !== 'lost', `Unknown primary category for ${r.id}: ${r.category}`)
    assert.ok(statuses.has(r.status), `Unknown status for ${r.id}: ${r.status}`)
    const [from, to] = [yearOf(r.years?.start), yearOf(r.years?.end)]
    assert.ok(from === null || to === null || to > from, `${r.id} ends before it starts`)
    const located = typeof r.lon === 'number' && typeof r.lat === 'number' && r.coordinate_precision !== 'none'
    if (located) assert.ok(r.lon > -82.48 && r.lon < -82.43 && r.lat > 27.9 && r.lat < 27.95, `${r.id} lies off Davis Islands`)
    return {
      id: r.id,
      record_id: r.record_id ?? null,
      record_refs: r.record_refs ?? [],
      name: r.name,
      alternate_names: r.alternate_names ?? [],
      kind: r.kind ?? null,
      category,
      status: r.status,
      lost_note: r.lost_note ?? null,
      years: r.years?.label ?? null,
      // The first and last year as the gazetteer gives them, for the 3D map's timeline. The interval
      // is inclusive of the start and exclusive of the end: a place lost in 1967 is not drawn in 1967.
      year_start: yearOf(r.years?.start),
      year_end: yearOf(r.years?.end),
      address: r.address ?? null,
      point: located ? [r.lon, r.lat] : null,
      precision: located ? r.coordinate_precision : 'none',
      description: r.description ?? null,
      evidence_classes: r.evidence_classes ?? [],
      sources: (r.sources ?? []).map((s) => ({ id: s.id, title: s.title, url: s.url ?? null })),
      notes: r.notes ?? null,
    }
  })
}
writeFileSync(out, JSON.stringify({ source, records }, null, 1) + '\n')
console.log(
  source
    ? `Gazetteer compiled · ${records.length} places · ${records.filter((r) => r.point).length} with a sourced point`
    : 'Gazetteer not in this checkout · /places shows the site records only',
)
