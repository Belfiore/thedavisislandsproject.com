// Read-only publication boundary for the Creation & Land Boom series (research batch 99xx).
// Reads research/stories/creation-1924-1926/ and the catalogs it builds on, checks them, and writes
// only reviewed fields to src/content/creation.generated.json. Nothing under research/ is changed.
//
// Promotion is explicit, as in compile-catalog.mjs: a claim, conflict or photograph appears on the
// site only if it is named below. A record added to research later does not publish itself.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'

const PACK = 'research/stories/creation-1924-1926/'
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))

function walk(dir, name, out = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) walk(path, name, out)
    else if (path.endsWith('catalog/' + name + '.json')) out.push(path)
  }
  return out
}
/** Every record of one kind in every research catalog, by id. Ids are unique across catalogs. */
function everything(name) {
  const rows = new Map()
  for (const file of walk('research', name))
    for (const row of read(file)) {
      assert.ok(!rows.has(row.id), 'Duplicate ' + row.id)
      rows.set(row.id, row)
    }
  return rows
}
const allClaims = everything('claims')
const allSources = everything('sources')
const allEvents = everything('events')
const allAssets = everything('assets')
const get = (rows, id) => {
  const row = rows.get(id)
  assert.ok(row, 'Missing research record ' + id)
  return row
}

const pack = {
  sources: read(PACK + 'catalog/sources.json'),
  assets: read(PACK + 'catalog/assets.json'),
  claims: read(PACK + 'catalog/claims.json'),
  events: read(PACK + 'catalog/events.json'),
}
const readme = readFileSync(PACK + 'README.md', 'utf8')
const register = readFileSync('research/reports/conflicts.md', 'utf8')

const labels = {
  verified_primary_fact: 'Verified primary record',
  corroborated_fact: 'Corroborated',
  interpretation: 'Interpretation',
  estimate: 'Estimate',
  community_recollection: 'Recollection',
  unverified_assertion: 'Unverified',
  speculation: 'Speculation',
  unknown: 'Unknown',
}
// From most to least certain. An event the master timeline does not grade takes its weakest claim.
const strength = [
  'verified_primary_fact',
  'corroborated_fact',
  'estimate',
  'interpretation',
  'community_recollection',
  'unverified_assertion',
  'speculation',
  'unknown',
]

// Claims from earlier batches that the chapters cite. Every one is cited by the pack's README, sits
// in a conflict the chapters show, or is a photograph's own claim.
const outside = `clm-0004 clm-0005 clm-0043 clm-0044 clm-0045 clm-0046 clm-0047 clm-0107 clm-0108
clm-0110 clm-0039 clm-0055 clm-0098 clm-0099 clm-0100 clm-0106
clm-2201 clm-2203 clm-2205 clm-2209 clm-2211 clm-2217 clm-2225 clm-2241 clm-2242 clm-2273
clm-9401 clm-9402 clm-9404 clm-9405 clm-9502 clm-9703
clm-8215 clm-8216 clm-8218 clm-8219 clm-8222 clm-8245 clm-8252`.split(/\s+/)
const conflictIds = `cfl-0001 cfl-0003 cfl-0004 cfl-0005 cfl-0006 cfl-0007 cfl-0008 cfl-0009 cfl-0010
cfl-0011 cfl-0012 cfl-0015 cfl-0021 cfl-2201 cfl-2204 cfl-8211 cfl-9404 cfl-9501 cfl-9901 cfl-9902 cfl-9903`.split(/\s+/)
// Library photographs from the reviewed site catalog that the chapters show beside the pack's own.
const libraryPhotos = ['ast-0030', 'ast-0019', 'ast-2204', 'ast-0043', 'ast-0036', 'ast-0038']

// ---- Claims --------------------------------------------------------------------------------------
for (const c of pack.claims) assert.match(c.id, /^clm-99(0[1-9]|[12]\d|30)$/, c.id)
assert.equal(pack.claims.length, 30)
const claimIds = [...pack.claims.map((c) => c.id), ...outside]
const claims = claimIds.map((id) => {
  const c = get(allClaims, id)
  assert.ok(c.value?.trim() && c.source_refs?.length && Object.hasOwn(labels, c.evidence_class), id)
  return {
    id,
    value: c.value,
    evidence_class: c.evidence_class,
    label: labels[c.evidence_class],
    precision: c.precision,
    start: c.start ?? null,
    end: c.end ?? null,
    source_refs: c.source_refs,
    conflict_refs: c.conflict_refs ?? [],
    citation: c.citation ?? '',
    pack: id.startsWith('clm-99') && pack.claims.some((p) => p.id === id),
  }
})

// ---- Conflicts: both sides, from the register --------------------------------------------------
function section(id) {
  const parts = register.split('\n## ' + id + ' ')
  assert.ok(parts.length >= 2, 'Missing register entry ' + id)
  // Some entries repeat their heading line; the first full body wins.
  const body = parts.slice(1).find((p) => /\n- /.test(p))
  assert.ok(body, id)
  const [title, ...rest] = body.split('\n## ')[0].split('\n')
  const text = rest.join('\n')
  const field = (name) =>
    text
      .match(new RegExp('^- (?:\\*\\*)?' + name + ':(?:\\*\\*)? ?(.*)$', 'm'))?.[1]
      ?.replace(/`/g, '')
      .trim() ?? ''
  return {
    id,
    title: title.trim(),
    sides: field('Sides') || field('What conflicts'),
    reason: field('Possible reason'),
    status: field('Status') || field('Working status'),
    members: (field('Claims').match(/(?:clm|occ)-\d+/g) ?? []).filter((m) => m.startsWith('clm-')),
  }
}
const conflicts = conflictIds.map((id) => {
  const entry = section(id)
  assert.ok(entry.title && entry.sides && entry.status, id)
  return entry
})

// ---- Sources -----------------------------------------------------------------------------------
for (const s of pack.sources) assert.match(s.id, /^src-99(0[1-9]|10)$/, s.id)
const sourceIds = new Set([
  ...pack.sources.map((s) => s.id),
  ...claims.flatMap((c) => c.source_refs),
])

// ---- Photographs -------------------------------------------------------------------------------
const licences = {
  'CC BY 2.5': 'https://creativecommons.org/licenses/by/2.5/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
}
assert.equal(pack.assets.length, 8)
const photos = pack.assets.map((a) => {
  assert.match(a.id, /^ast-990[1-8]$/)
  assert.equal(a.asset_type, 'photograph', a.id)
  assert.ok(a.rights_status === 'public_domain' || Object.hasOwn(licences, a.rights_status), a.id)
  assert.match(a.url, /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/[0-9a-f]\/[0-9a-f]{2}\/[^/]+$/, a.id)
  assert.ok(a.title && a.creator && a.date_as_cataloged && a.repository && a.rights_statement, a.id)
  const [sourceId] = a.source_refs
  const s = get(allSources, sourceId)
  sourceIds.add(sourceId)
  // The Commons file page: the pack's own source where it names one file, else built from the
  // repository identifier the pack verified ("File:…").
  const page = s.url.includes('/wiki/File:')
    ? s.url
    : a.repository_identifier.startsWith('File:')
      ? 'https://commons.wikimedia.org/wiki/' + a.repository_identifier
      : s.url
  return {
    id: a.id,
    kind: 'pack',
    title: a.title,
    creator: a.creator,
    date: a.date_as_cataloged,
    dateNote: a.date_assessment ?? '',
    repository: a.repository,
    identifier: a.repository_identifier,
    src: a.url,
    page,
    rights: a.rights_status,
    rightsLabel: a.rights_status === 'public_domain' ? 'Public domain' : a.rights_status,
    rightsStatement: a.rights_statement,
    license: licences[a.rights_status] ?? null,
    sources: a.source_refs,
  }
})
const library = libraryPhotos.map((id) => {
  const a = get(allAssets, id)
  const match = a.url.match(
    /^https:\/\/digitalcollections\.hcplc\.org\/digital\/collection\/(p15391coll1)\/id\/(\d+)$/,
  )
  assert.ok(match && a.rights_status === 'public_domain' && a.asset_type === 'photograph' && a.creator, id)
  assert.ok(a.rights_statement.includes('Courtesy, Tampa-Hillsborough County Public Library System'), id)
  a.source_refs.forEach((s) => sourceIds.add(s))
  return {
    id,
    kind: 'library',
    title: a.title,
    creator: a.creator,
    date: a.date_as_cataloged,
    // "as cataloged" is the default and says nothing; a reasoned note (an inscription date) is kept.
    dateNote: /^as cataloged/.test(a.date_assessment ?? '') ? '' : (a.date_assessment ?? ''),
    repository: 'Tampa-Hillsborough County Public Library System, Burgert Brothers collection',
    identifier: a.repository_identifier,
    src: `https://digitalcollections.hcplc.org/iiif/2/${match[1]}:${match[2]}/full/1200,/0/default.jpg`,
    page: a.url,
    rights: 'public_domain',
    rightsLabel: 'Public domain',
    rightsStatement: a.rights_statement,
    license: null,
    sources: a.source_refs,
  }
})

const sources = [...sourceIds].map((id) => {
  const s = get(allSources, id)
  assert.ok(s.title && (s.url || s.repository), id)
  if (s.url) {
    assert.match(s.url, /^https:\/\//, id)
    assert.doesNotMatch(s.url, /[?&](?:token|x-amz-signature)=|r2\.(dev|cloudflarestorage)/i, id)
  }
  return {
    id,
    title: s.title,
    href: s.url || '/sources#' + id,
    creator: s.creator ?? '',
    repository: s.repository ?? '',
    date: s.date_published ?? '',
    rights: s.rights ?? '',
    tier: s.tier ?? '',
    kind: s.kind ?? '',
  }
})

// ---- Master timeline, 1860 to 1934 --------------------------------------------------------------
// The pack's master table grades each event; its words are the event's short title.
const table = new Map()
for (const line of readme.split('\n')) {
  const row = line.match(/^\| `(evt-\d+)` \| ([^|]+) \| (\w+) \| (.+) \| (\w+) \|$/)
  if (row) table.set(row[1], { title: row[4].replace(/[*`]/g, '').trim(), evidence: row[5] })
}
assert.ok(table.size >= 30, 'The master timeline table was not read')
const inScope = (e) => {
  const n = Number(e.id.slice(4))
  return (n >= 1 && n <= 32) || (n >= 1201 && n <= 1203) || n === 7201 || (n >= 9901 && n <= 9910)
}
const timeline = [...allEvents.values()]
  .filter(inScope)
  .filter((e) => +e.start.slice(0, 4) >= 1860 && +e.start.slice(0, 4) <= 1934)
  .map((e) => {
    const graded = table.get(e.id)
    const linked = (e.claim_refs ?? []).map((id) => get(allClaims, id).evidence_class)
    const weakest = linked.sort((a, b) => strength.indexOf(b) - strength.indexOf(a))[0] ?? 'unknown'
    const evidence = graded?.evidence ?? weakest
    assert.ok(Object.hasOwn(labels, evidence), e.id)
    return {
      id: e.id,
      title: graded?.title ?? e.title,
      start: e.start,
      end: e.end ?? null,
      precision: e.precision,
      evidence_class: evidence,
      label: labels[evidence],
      graded: !!graded,
      claims: e.claim_refs ?? [],
      sources: e.source_refs ?? [],
    }
  })
  .sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id))
for (const id of table.keys()) assert.ok(timeline.some((e) => e.id === id), 'Missing ' + id)
const eventIndex = timeline.map(({ id, title, start, precision }) => ({ id, title, start, precision }))

const output = {
  claims,
  conflicts,
  sources,
  photos: [...photos, ...library],
  timeline,
  events: eventIndex,
  packSources: pack.sources.map((s) => s.id),
}
const file = 'src/content/creation.generated.json'
const json = JSON.stringify(output) + '\n'
if (!existsSync(file) || readFileSync(file, 'utf8') !== json) writeFileSync(file, json)
console.log(
  `Creation series compiled · ${claims.length} claims · ${conflicts.length} conflicts · ` +
    `${photos.length + library.length} photographs · ${timeline.length} timeline events`,
)
