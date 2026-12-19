// Publication boundary for the lot build-out: whether each of today's lots held a building in seven
// dated aerial readings, 1938-39 to 1995 (research/datasets/timeline/lot-buildout.csv, ADR-5201).
//
// What leaves research/: each lot's outline (today's parcel lines, the only lines there are) and its
// reading and confidence per snapshot. What does not: folio numbers, addresses, assessor years,
// land-use codes, model scores and notes. Condominium unit records, which have no footprint of their
// own, are left out, as the research says. Large parcels the model did not classify are kept as
// "not read", never as built or vacant.
//
// Between two readings, the atlas shows each lot as the earlier reading saw it and hatches the lots
// the next reading first shows built (src/content/buildout.ts, lotSpanAt). The counts of those two
// groups are worked out here, from the readings themselves.
//
// Also published, beside the readings and never mixed with them: research's island-wide counts from
// the Tampa city directories of 1931 to 1961 (datasets/timeline/directory-structure-counts.csv),
// secondary and unverified, which count listed addresses rather than buildings.
//
// Writes public/buildout.json (the lots, fetched by the atlas) and src/content/buildout.generated.json
// (the snapshots, their counts, claims and sources). Both are ignored by Git.
import { readFileSync, writeFileSync, globSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const research = 'research/'
const text = (path) => readFileSync(research + path, 'utf8')

/** Minimal RFC 4180 reader: quoted fields, doubled quotes, newlines inside quotes. */
function csv(source) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < source.length; i++) {
    const c = source[i]
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') (field += '"'), i++
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') row.push(field), (field = '')
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && source[i + 1] === '\n') i++
      row.push(field), (field = '')
      if (row.length > 1 || row[0] !== '') rows.push(row)
      row = []
    } else field += c
  }
  if (field !== '' || row.length) row.push(field), rows.push(row)
  const [head, ...body] = rows
  return body.map((r) => Object.fromEntries(head.map((key, i) => [key, r[i] ?? ''])))
}

// The seven readings. Image dates are those of the claims; the frame names are the research's.
const snapshots = [
  { id: 'snap-1938-39', column: '1938', years: [1938, 1939], when: 'November 1938 to January 1939', image: 'USDA aerial mosaic of the county', asset: 'ast-3240', claim: 'clm-5201' },
  { id: 'snap-1957', column: '1957', years: [1957], when: '23 March 1957', image: 'USDA vertical photograph BQF-4T-64', asset: 'ast-4204', claim: 'clm-5202' },
  { id: 'snap-1965', column: '1965', years: [1965], when: '27 October 1965', image: 'FDOT flight 0277, frame 6-18', asset: 'ast-5201', claim: 'clm-5203' },
  { id: 'snap-1976', column: '1976', years: [1976], when: '9 January 1976', image: 'FDOT flight 1774, frame 07-20', asset: 'ast-5239', claim: 'clm-7201' },
  { id: 'snap-1981-82', column: '1982', years: [1982], when: '12 January 1982', image: 'USDA flight 182, frame 52', asset: 'ast-4206', claim: 'clm-5204' },
  { id: 'snap-1984', column: '1984', years: [1984], when: '24 April 1984', image: 'FDOT flight 3112, frame 06-18', asset: 'ast-5258', claim: 'clm-7202' },
  { id: 'snap-1995', column: '1995', years: [1995], when: '20 March 1995', image: 'FDOT flight 4316, frame 06-21', asset: 'ast-5290', claim: 'clm-7203' },
]
// Reviewed for publication: the counts per reading. The FDOT photographs themselves stay off the site
// until FDOT's reuse terms are known (A5201); the readings may be shown (reports/handoff-timeline.md).
const reviewed = new Set(snapshots.map((s) => s.claim))

const rows = csv(text('datasets/timeline/lot-buildout.csv'))
const parcels = JSON.parse(text('datasets/timeline/geometry/parcels-2026-wgs84.geojson')).features
const summary = csv(text('datasets/timeline/lot-buildout-summary.csv'))
const listed = new Set(csv(text('datasets/timeline/snapshots.csv')).map((s) => s.snapshot_id))
const control = csv(text('datasets/timeline/georeference-control.csv'))
// Disagreements the research keeps open about a reading: their title and status, in its own words.
const conflicts = text('reports/conflicts.md')
  .split(/^## /m)
  .slice(1)
  .map((section) => {
    const [head, ...lines] = section.split('\n')
    const field = (name) => lines.find((l) => l.startsWith(`- ${name}:`))?.slice(name.length + 3).trim() ?? ''
    const [id, ...title] = head.split(' ')
    // A status may end with advice to the builder ("Show both counts as ranges"), which the site follows rather than prints.
    const status = field('Status').replace(/\s*Show [^]*$/, '')
    return { id, title: title.join(' ').trim(), status, claims: field('Claims').match(/clm-\d+/g) ?? [] }
  })
const claims = globSync(research + '**/catalog/claims.json').flatMap((p) => JSON.parse(readFileSync(p, 'utf8')))
const sources = globSync(research + '**/catalog/sources.json').flatMap((p) => JSON.parse(readFileSync(p, 'utf8')))

const shapeOf = new Map(parcels.map((f) => [f.properties.parcel_id, f.geometry]))
assert.equal(shapeOf.size, rows.length, 'Every lot has one outline')
const code = { built: 'b', vacant: 'v', unclear: 'u' }
const sure = { high: 'h', medium: 'm', low: 'l' }
const round = (n) => Math.round(n * 1e6) / 1e6

/** A ring rounded to about 10 cm, without repeated points, closed. */
function ring(points) {
  const out = []
  for (const [lon, lat] of points) {
    const p = [round(lon), round(lat)]
    const last = out.at(-1)
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p)
  }
  if (out[0][0] !== out.at(-1)[0] || out[0][1] !== out.at(-1)[1]) out.push(out[0])
  return out
}

const lots = []
const counts = snapshots.map(() => ({ built: 0, vacant: 0, unclear: 0, notRead: 0 }))
for (const r of rows) {
  if (r.status_1957 === 'condo_unit_no_geometry') {
    for (const s of snapshots) assert.equal(r['status_' + s.column], 'condo_unit_no_geometry')
    continue
  }
  const g = shapeOf.get(r.parcel_id)
  assert.ok(g, 'No outline for a lot')
  const polygons = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((p) => p.map(ring))
  let s = ''
  let c = ''
  snapshots.forEach((snap, i) => {
    const status = r['status_' + snap.column]
    assert.ok(status in code, `Unknown reading ${status} for ${snap.id}`)
    const notRead = /not classified/.test(r['method_' + snap.column])
    s += notRead ? 'n' : code[status]
    c += sure[r['confidence_' + snap.column]] ?? 'l'
    counts[i][status]++
    if (notRead) counts[i].notRead++
  })
  lots.push({ p: polygons, s, c })
}

// The counts must be the research's own.
snapshots.forEach((snap, i) => {
  assert.ok(listed.has(snap.id), snap.id + ' is not a listed snapshot')
  const all = summary.find((x) => x.snapshot_id === snap.id && x.band === 'all')
  assert.ok(all, 'No summary for ' + snap.id)
  for (const k of ['built', 'vacant', 'unclear']) assert.equal(counts[i][k], +all[k], `${snap.id} ${k}`)
  assert.equal(lots.length, +all.parcels)
})

// Between each reading and the next: the lots built at the first, and those first seen built at the next.
const between = snapshots.slice(0, -1).map((snap, i) => {
  let kept = 0
  let gained = 0
  for (const lot of lots) {
    if (lot.s[i] === 'b') kept++
    else if (lot.s[i + 1] === 'b') gained++
  }
  assert.equal(kept, counts[i].built, snap.id + ' kept')
  return { from: snap.id, to: snapshots[i + 1].id, kept, gained }
})

const used = new Set()
// The city directory counts: one row a directory year, in research's words, with the claims behind it.
const directories = csv(text('datasets/timeline/directory-structure-counts.csv')).map((r) => {
  const refs = r.claim_refs.split(/;\s*/).filter(Boolean)
  assert.ok(refs.length, 'A directory count without a claim, ' + r.year)
  const cites = new Set()
  for (const id of refs) {
    const claim = claims.find((c) => c.id === id)
    assert.ok(claim, 'Missing claim ' + id)
    assert.equal(claim.evidence_class, 'unverified_assertion', id + ' is a secondary count')
    for (const s of claim.source_refs) used.add(s), cites.add(s)
  }
  assert.match(r.year, /^\d{4}$/)
  return { year: +r.year, count: r.directory_total, claims: refs, sources: [...cites] }
})
assert.ok(directories.length >= 5, 'The directory counts are missing')

const out = snapshots.map((snap, i) => {
  const claim = claims.find((c) => c.id === snap.claim)
  assert.ok(claim && reviewed.has(claim.id), 'Unreviewed claim ' + snap.claim)
  assert.equal(claim.evidence_class, 'interpretation')
  const fit = control.find((x) => x.asset_ref === snap.asset)
  assert.ok(fit, 'No registration for ' + snap.asset)
  const agreement = claim.notes.match(/leave-one-out agreement (\d+)%/)?.[1]
  assert.ok(agreement, 'No model agreement for ' + snap.id)
  for (const id of claim.source_refs) used.add(id)
  return {
    ...snap,
    start: claim.start,
    counts: counts[i],
    claim: { id: claim.id, value: claim.value, evidence_class: claim.evidence_class, source_refs: claim.source_refs },
    conflicts: conflicts
      .filter((c) => c.claims.includes(claim.id) || claim.conflict_refs.includes(c.id))
      .map(({ id, title, status }) => ({ id, title, status })),
    registration_m: +(fit.leave_one_out_rms_m || fit.rms_m),
    control_points: +fit.gcps,
    agreement: +agreement,
  }
})
const cited = [...used].map((id) => {
  const s = sources.find((x) => x.id === id)
  assert.ok(s, 'Missing source ' + id)
  return { id, title: s.title, date: s.date ?? '', creator: s.creator ?? '', href: s.url ?? '', rights: s.rights ?? '', note: '' }
})

writeFileSync('public/buildout.json', JSON.stringify({ snapshots: snapshots.map((s) => s.id), lots }))
writeFileSync('src/content/buildout.generated.json', JSON.stringify({ snapshots: out, between, directories, sources: cited }, null, 1) + '\n')
console.log(`Lot build-out checked · ${lots.length} lots · ${snapshots.length} readings · no folios or addresses published`)
