// Read-only publication boundary for the 1927 to 1945 series (research batch 120xx).
// Reads research/stories/interwar-1927-1945/ and the catalogs it builds on, checks them, and writes
// only reviewed fields to src/content/interwar.generated.json. Nothing under research/ is changed.
//
// Promotion is explicit, as in compile-creation.mjs: a claim, conflict, photograph or link appears
// on the site only if it is named below. A record added to research later does not publish itself.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'

const PACK = 'research/stories/interwar-1927-1945/'
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))

function walk(dir, name, out = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) walk(path, name, out)
    else if (path.endsWith('catalog/' + name + '.json')) out.push(path)
  }
  return out
}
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

// Claims from earlier batches that the chapters cite.
const outside = `clm-0043 clm-0086 clm-0087 clm-0088 clm-0089 clm-9301 clm-9302 clm-9512 clm-9514`.split(/\s+/)
const conflictIds = `cfl-0005 cfl-0007 cfl-0014 cfl-4202 cfl-9501 cfl-1211 cfl-1212 cfl-1213 cfl-1214 cfl-1215 cfl-1216`.split(
  /\s+/,
)
// Public-domain photographs the chapters may show, from the library and from earlier catalogs.
const shownPhotos = [
  'ast-12002',
  'ast-12003',
  'ast-12004',
  'ast-12007',
  'ast-9301',
  'ast-9302',
  'ast-9303',
  'ast-9304',
  'ast-9305',
  'ast-9318',
  'ast-9319',
  'ast-9320',
  'ast-9326',
  'ast-9525',
  'ast-9713',
]
// Catalogued items the chapters name and send the reader to, without showing the file.
const linkedItems = ['ast-12001', 'ast-12005', 'ast-12006', 'ast-12008', 'ast-12009', 'ast-12010', 'ast-12011', 'ast-9317', 'ast-9530']

for (const c of pack.claims) assert.match(c.id, /^clm-120(0[1-9]|[12]\d|3[0-8])$/, c.id)
assert.equal(pack.claims.length, 38)
const claimIds = [...pack.claims.map((c) => c.id), ...outside]
const claims = claimIds.map((id) => {
  const c = get(allClaims, id)
  assert.ok(c.value?.trim() && c.source_refs?.length && Object.hasOwn(labels, c.evidence_class), id)
  return {
    id,
    value: c.value,
    evidence_class: c.evidence_class,
    label: labels[c.evidence_class],
    precision: c.precision ?? null,
    start: c.start ?? null,
    end: c.end ?? null,
    source_refs: c.source_refs,
    conflict_refs: c.conflict_refs ?? [],
    citation: c.citation ?? '',
    pack: pack.claims.some((p) => p.id === id),
  }
})

function section(id) {
  const parts = register.split('\n## ' + id + ' ')
  assert.ok(parts.length >= 2, 'Missing register entry ' + id)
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

for (const s of pack.sources) assert.match(s.id, /^src-120(0[1-9]|1\d|20)$/, s.id)
assert.equal(pack.sources.length, 20)
const sourceIds = new Set([...pack.sources.map((s) => s.id), ...claims.flatMap((c) => c.source_refs)])

function creatorOf(a) {
  if (a.creator) return a.creator
  if (/Burgert Brothers/.test(a.rights_statement ?? '') || /Burgert/.test(a.title ?? '')) return 'Burgert Brothers'
  if (/WPA|Works Progress/.test(a.title ?? '')) return 'Works Progress Administration'
  return a.repository ?? 'Unknown'
}

function libraryPhoto(id) {
  const a = get(allAssets, id)
  const match = a.url.match(/^https:\/\/digitalcollections\.hcplc\.org\/digital\/collection\/(p15391coll1)\/id\/(\d+)\/?$/)
  assert.ok(match && a.rights_status === 'public_domain' && a.asset_type === 'photograph', id)
  assert.ok(/public domain|NoC-US/i.test(a.rights_statement), id)
  a.source_refs.forEach((s) => sourceIds.add(s))
  return {
    id,
    kind: 'library',
    display: 'image',
    title: a.title,
    creator: creatorOf(a),
    date: a.date_as_cataloged,
    dateNote: /^as cataloged|^verified_catalog_date|^catalog_date/.test(a.date_assessment ?? '')
      ? ''
      : (a.date_assessment ?? ''),
    repository: 'Tampa-Hillsborough County Public Library System, Burgert Brothers collection',
    identifier: a.repository_identifier,
    src: `https://digitalcollections.hcplc.org/iiif/2/${match[1]}:${match[2]}/full/1200,/0/default.jpg`,
    page: a.url.replace(/\/$/, ''),
    rights: 'public_domain',
    rightsLabel: 'Public domain',
    rightsStatement: a.rights_statement,
    license: null,
    sources: a.source_refs,
  }
}

function postcardPhoto(id) {
  const a = get(allAssets, id)
  assert.equal(a.rights_status, 'public_domain', id)
  assert.match(a.image_url, /^https:\/\/digitalcommons\.usf\.edu\/dunn_postcards\/\d+\/preview\.jpg$/, id)
  assert.match(a.url, /^https:\/\/digitalcommons\.usf\.edu\/dunn_postcards\/\d+\/?$/, id)
  a.source_refs.forEach((s) => sourceIds.add(s))
  return {
    id,
    kind: 'postcard',
    display: 'image',
    title: a.title,
    creator: creatorOf(a),
    date: a.date_as_cataloged,
    dateNote: a.date_assessment ?? '',
    repository: a.repository,
    identifier: a.repository_identifier,
    src: a.image_url,
    page: a.url,
    rights: 'public_domain',
    rightsLabel: 'Public domain',
    rightsStatement: a.rights_statement,
    license: null,
    sources: a.source_refs,
  }
}

const photos = shownPhotos.map((id) => (id === 'ast-9713' ? postcardPhoto(id) : libraryPhoto(id)))

const links = linkedItems.map((id) => {
  const a = get(allAssets, id)
  assert.ok(a.title && a.url?.startsWith('https://'), id)
  // A shown photograph is never also a link-only card, and a link-only card is never given an image address.
  assert.ok(!shownPhotos.includes(id), id)
  a.source_refs.forEach((s) => sourceIds.add(s))
  const note =
    id === 'ast-12010'
      ? 'The film itself has not been located. This is the notice, not footage.'
      : id === 'ast-12011'
        ? 'Not confirmed as footage of Davis Islands. The description names the Davis Causeway, a different crossing.'
        : id === 'ast-12009'
          ? 'Rights are unknown. Shown by link only.'
          : /Link only/i.test(a.rights_statement ?? '')
            ? 'Link only. The file is not shown here.'
            : a.asset_type === 'map'
              ? 'Public-domain map, linked at its catalog. The sheet was not georeferenced for this series.'
              : 'See it at its archive.'
  return {
    id,
    display: 'link',
    title: a.title,
    creator: creatorOf(a),
    date: a.date_as_cataloged,
    dateNote: a.date_assessment ?? '',
    repository: a.repository,
    identifier: a.repository_identifier ?? '',
    page: a.url,
    rights: a.rights_status,
    rightsLabel: a.rights_status === 'public_domain' ? 'Public domain' : a.rights_status === 'unknown' ? 'Rights unknown' : a.rights_status,
    rightsStatement: a.rights_statement,
    note,
    assetType: a.asset_type,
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

const table = new Map()
for (const line of readme.split('\n')) {
  const row = line.match(/^\| `(evt-\d+)` \| ([^|]+) \| (\w+) \| (.+) \| (.+) \|$/)
  if (row) {
    const evidence = row[5].replace(/ .*/, '').trim()
    table.set(row[1], { title: row[4].replace(/[*`]/g, '').trim(), evidence: labels[evidence] ? evidence : null, raw: row[5] })
  }
}
assert.ok(table.size >= 14, 'The master timeline table was not read')

const timelineIds = new Set([...pack.events.map((e) => e.id), 'evt-0025', 'evt-0026', 'evt-0027', 'evt-0028'])
const timeline = [...timelineIds]
  .map((id) => {
    const e = get(allEvents, id)
    const graded = table.get(id)
    const linked = (e.claim_refs ?? []).map((cid) => get(allClaims, cid).evidence_class)
    const weakest = linked.sort((a, b) => strength.indexOf(b) - strength.indexOf(a))[0] ?? 'unknown'
    let evidence = graded?.evidence
    if (!evidence && graded?.raw?.startsWith('verified')) evidence = 'verified_primary_fact'
    evidence = evidence ?? weakest
    assert.ok(Object.hasOwn(labels, evidence), id + ' ' + evidence)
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
  photos,
  links,
  timeline,
  events: eventIndex,
  packSources: pack.sources.map((s) => s.id),
}
const file = 'src/content/interwar.generated.json'
const json = JSON.stringify(output) + '\n'
if (!existsSync(file) || readFileSync(file, 'utf8') !== json) writeFileSync(file, json)
console.log(
  `Interwar series compiled · ${claims.length} claims · ${conflicts.length} conflicts · ` +
    `${photos.length} photographs · ${links.length} links · ${timeline.length} timeline events`,
)
