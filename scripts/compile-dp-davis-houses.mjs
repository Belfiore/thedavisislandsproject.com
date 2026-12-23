// Publication boundary for the D. P. Davis and Davis-era houses (research batch 94xx).
// Reads research/datasets/dp-davis-houses/ and the batch catalog, and projects only public fields
// into src/content/dp-davis-houses-compiled.json for /houses, /houses/[slug] and the /explore layer.
//
// Left behind in research/: county folio numbers, the free-text status basis (it can carry assessor
// working notes and, for one house, a remark about the present owner's records), claim wording,
// and every owner or occupant after the first generation. Only occupants whose tenure began by
// 1935 are published, so no living person's ownership leaves research/.
//
// Labelling rule (research README): only Tier 1 rows (`dp_davis_documented = yes`) may be called
// D. P. Davis houses. Tier 3 rows always carry the label "Davis-era house (builder not yet verified)".
// No picture is copied: every photograph stays a link to its repository with its credit.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const root = process.env.RESEARCH_ROOT ?? 'research/'
const out = process.env.HOUSES_OUT ?? 'src/content/dp-davis-houses-compiled.json'
const data = root + 'datasets/dp-davis-houses/'
const text = (path) => readFileSync(path, 'utf8')
const json = (path) => JSON.parse(text(path))

/** Minimal RFC 4180 reader: quoted fields, doubled quotes, newlines inside quotes. */
export function csv(source) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < source.length; i++) {
    const c = source[i]
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') ((field += '"'), i++)
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') (row.push(field), (field = ''))
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && source[i + 1] === '\n') i++
      ;(row.push(field), (field = ''))
      if (row.length > 1 || row[0] !== '') rows.push(row)
      row = []
    } else field += c
  }
  if (field !== '' || row.length) (row.push(field), rows.push(row))
  const [head, ...body] = rows
  return body.map((r) => Object.fromEntries(head.map((key, i) => [key, r[i] ?? ''])))
}

/** Great-circle distance in metres between two [lon, lat] points. */
export function haversine([lon1, lat1], [lon2, lat2]) {
  const rad = Math.PI / 180
  const dLat = (lat2 - lat1) * rad
  const dLon = (lon2 - lon1) * rad
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2
  return 2 * 6371008.8 * Math.asin(Math.sqrt(a))
}

/** "53 Aegean Ave (merged into 55 Aegean Ave)" → "53-aegean-ave". */
export function slugOf(address) {
  return address
    .replace(/\(.*?\)/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/**
 * The owners and occupants that may be published: the first entry, and any later entry whose tenure
 * began by 1935. A later owner could be living, so nothing after the first generation is kept.
 */
export const firstOwnerCutoff = 1935
export function firstOwners(value) {
  if (!value || /^unknown\b/i.test(value.trim())) return []
  // Split on semicolons that are not inside parentheses.
  const parts = []
  let depth = 0
  let part = ''
  for (const c of value) {
    if (c === '(') depth++
    if (c === ')') depth--
    if (c === ';' && depth === 0) (parts.push(part.trim()), (part = ''))
    else part += c
  }
  if (part.trim()) parts.push(part.trim())
  return parts.filter((p, i) => {
    if (/\bfrom (19|20)\d\d\b/i.test(p)) return false
    const years = [...p.matchAll(/\b(19|20)\d\d\b/g)].map((m) => +m[0])
    if (i === 0) return !years.length || years[0] <= firstOwnerCutoff
    return years.length > 0 && years[0] <= firstOwnerCutoff
  })
}

const tiers = {
  tier1_documented_davis: 1,
  tier2_davis_era_nrhp: 2,
  tier3_davis_era_hcpa_unverified_builder: 3,
}
export const tier3Label = 'Davis-era house (builder not yet verified)'
const statuses = {
  standing: 'standing',
  standing_altered: 'standing_altered',
  demolished: 'demolished',
  demolished_unconfirmed_date: 'demolished_unconfirmed',
}
const licences = {
  'CC BY 2.5': { name: 'CC BY 2.5', href: 'https://creativecommons.org/licenses/by/2.5/' },
  'CC BY-SA 3.0': { name: 'CC BY-SA 3.0', href: 'https://creativecommons.org/licenses/by-sa/3.0/' },
}
const hcplcCredit = 'Courtesy, Tampa-Hillsborough County Public Library System'

/** A public https address with no credentials, key, signature or private storage host. */
function safe(url, at) {
  if (url == null || url === '') return null
  assert.match(url, /^https:\/\//, 'Not an https address at ' + at)
  const target = new URL(url)
  assert.ok(!target.username && !target.password, 'Credentials in an address at ' + at)
  assert.ok(!/\.r2\.(dev|cloudflarestorage\.com)$/i.test(target.hostname), 'Private storage host at ' + at)
  assert.ok(!/[?&](?:key|token|signature|x-amz-signature|AWSAccessKeyId)=/i.test(url), 'A key in an address at ' + at)
  return url
}
const optional = (value) => {
  const v = String(value ?? '').trim()
  return v === '' ? null : v
}
/** "Unknown (permit ledger not yet examined)" is not a name. */
const known = (value) => {
  const v = optional(value)
  return v && !/^unknown\b/i.test(v) ? v : null
}
/** Free text with any county folio number taken out. */
const unfolio = (value) =>
  String(value ?? '')
    .replace(/,?\s*(?:merged into )?folio \d+/gi, (m) => (/merged into/i.test(m) ? ' merged into the neighbouring parcel' : ''))
    .replace(/\(\s*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
/** What research says about an unknown name: "possibly Martin L. Hampton; unverified". */
const unknownNote = (value) => {
  const v = optional(value)
  const note = v && /^unknown\b/i.test(v) ? (v.match(/\((.*)\)/) ?? [])[1] : null
  return note && !/not yet examined/i.test(note) ? note : null
}
const ids = (value, prefix) => [...new Set(String(value ?? '').match(new RegExp(prefix + '\\d+', 'g')) ?? [])]

// ── Read ──────────────────────────────────────────────────────────────────────
const rows = csv(text(data + 'dp-davis-houses.csv'))
const geo = json(data + 'dp-davis-houses.geojson')
const mediaRows = csv(text(data + 'dp-davis-houses-media.csv'))
const timelineRows = csv(text(data + 'dp-davis-program-timeline.csv'))
const catalog = (name) => json(root + 'dp-davis-houses/catalog/' + name + '.json')
const claims = catalog('claims')
const sourceRows = [...catalog('sources'), ...json(root + 'catalog/sources.json')]
const conflictText = existsSync(root + 'reports/conflicts.md') ? text(root + 'reports/conflicts.md') : ''

assert.equal(rows.length, 52, 'Expected 52 houses')
assert.equal(geo.features.length, 52, 'Expected 52 mapped points')
const points = new Map(geo.features.map((f) => [f.properties.building_id, f]))

// ── Conflicts: the open questions in the research conflict register ─────────
const conflicts = new Map()
for (const block of conflictText.split(/\n(?=## )/)) {
  const head = block.match(/^## (cfl-94\d\d) (.+)$/m)
  if (!head) continue
  const field = (name) =>
    (block.match(new RegExp('\\*\\*' + name + ':\\*\\*\\s*([^\\n]+)')) ?? [])[1] ?? ''
  // Folio numbers and research file names stay in research/; source ids become links on the page.
  const clean = (s) =>
    s
      .replace(/\s*\(`?folio \d+`?\)/g, '')
      .replace(/,?\s*folio \d+/g, '')
      .replace(/`dp-davis-houses\.csv`/g, 'the research dataset')
      .replace(/`demolition-permits[^`]*\.csv`/g, 'The research permit list')
      .replace(/`demolished_unconfirmed_date`/g, 'demolished, date unconfirmed')
      .replace(/`full_explicit`/g, 'a full demolition')
      .replace(/ in `original_cost_source`/g, '')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/\s*\((?:`src-\d+`(?:,\s*)?)+[^)]*\)/g, '')
      .replace(/`/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  conflicts.set(head[1], {
    id: head[1],
    title: clean(head[2]),
    what: clean(field('What conflicts')),
    status: clean(field('Working status')),
    sources: ids(block, 'src-'),
  })
}
for (const id of ['cfl-9401', 'cfl-9402', 'cfl-9403', 'cfl-9404']) assert.ok(conflicts.has(id), 'Missing conflict ' + id)

// ── Dates ────────────────────────────────────────────────────────────────────
// Event dates as the rest of the site gives them. An interval includes its start and excludes its end
// at every precision, so a range stored as 1927 to 1930 reads "1927 to 1929". This script runs in Node
// without TypeScript, so dayText, lastIncluded and eventDate are a copy of the site's helpers (eventDate
// in src/content/creation.ts), in the form the island timeline's src/content/dates.ts gives them.
// tests/houses.test.ts asserts the copy says every houses event as the site does.
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** "1924-10-04" → "October 4, 1924"; "1924-12" → "December 1924"; "1913" → "1913". */
export function dayText(date) {
  const [y, m, d] = date.split('-')
  if (d) return `${months[+m - 1]} ${+d}, ${y}`
  if (m) return `${months[+m - 1]} ${y}`
  return y
}
/** The day before an exclusive ISO end, at the same precision. */
export function lastIncluded(end) {
  const parts = end.split('-').map(Number)
  if (parts.length === 3) {
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] - 1))
    return d.toISOString().slice(0, 10)
  }
  if (parts.length === 2) return parts[1] === 1 ? `${parts[0] - 1}-12` : `${parts[0]}-${String(parts[1] - 1).padStart(2, '0')}`
  return String(parts[0] - 1)
}
/** An event's date as a reader says it: the end is exclusive, so 2015-09-02 to 2022 ends in 2021. */
export function eventDate(start, end, precision) {
  if (precision === 'approximate') return 'About ' + dayText(start)
  if (precision === 'decade') return 'The ' + start.slice(0, 3) + '0s'
  if (!end || precision === 'unknown') return dayText(start)
  const last = lastIncluded(end)
  const n = Math.min(last.length, start.length)
  if (last.slice(0, n) <= start.slice(0, n)) return dayText(start)
  const [y1, m1, d1] = start.split('-')
  const [y2, m2, d2] = last.split('-')
  if (d1 && d2 && y1 === y2 && m1 === m2) return `${months[+m1 - 1]} ${+d1} to ${+d2}, ${y1}`
  if (d1 && d2 && y1 === y2) return `${months[+m1 - 1]} ${+d1} to ${months[+m2 - 1]} ${+d2}, ${y1}`
  if (m1 && m2 && !d1 && !d2 && y1 === y2) return `${months[+m1 - 1]} to ${months[+m2 - 1]} ${y1}`
  return `${dayText(start)} to ${dayText(last)}`
}

// ── Media ────────────────────────────────────────────────────────────────────
/** A photograph's date as its catalog words it, not a research interval: "c. 1926-1937" → "About 1926–1937". */
export function dateLabel(value) {
  const v = String(value).trim()
  const day = v.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (day) return `${months[+day[2] - 1]} ${+day[3]}, ${day[1]}`
  return v.replace(/^c\. ?/, 'About ').replace(/(\d{4})-(\d{4})/, '$1–$2').replace(/(\d{4})s$/, '$1s')
}
const normalAddress = (a) => a.replace(/\(.*?\)/g, '').trim().toLowerCase()
function media(m) {
  const at = m.asset_id
  assert.match(at, /^ast-94\d\d$/, 'Bad asset id ' + at)
  // Only pictures research checked and found online are published.
  assert.equal(m.http_status, '200', at + ' was not verified online')
  assert.ok(['open', 'credited_link'].includes(m.display_class), 'Unknown display class at ' + at)
  const open = m.display_class === 'open'
  if (open) assert.ok(licences[m.rights_status], 'An open picture needs a CC licence: ' + at)
  else assert.equal(m.repository, 'Tampa-Hillsborough County Public Library System', 'A credited picture must be the library’s: ' + at)
  const creator = m.creator.replace(/\s*\(talk\)|\s*\(Uploads\)/g, '').trim()
  return {
    asset_id: at,
    building_id: optional(m.building_id),
    year: +m.year,
    date_label: dateLabel(m.date_as_cataloged),
    title: m.title,
    creator,
    repository: m.repository,
    display_class: m.display_class,
    licence: open ? licences[m.rights_status] : null,
    credit: open ? `${creator} · ${m.repository} · ${licences[m.rights_status].name}` : `${creator} · ${hcplcCredit}`,
    archival: !open,
    address_shown: m.address,
    page_url: safe(m.page_url, at),
    image_url: safe(m.image_url, at),
  }
}
const allMedia = mediaRows.map(media)
assert.equal(allMedia.length, 28, 'Expected 28 verified photographs')
const order = (a, b) => a.year - b.year || a.date_label.localeCompare(b.date_label) || a.asset_id.localeCompare(b.asset_id)

// ── Sources ──────────────────────────────────────────────────────────────────
const cited = new Set()
const cite = (list) => {
  for (const id of list) cited.add(id)
  return [...new Set(list)].sort()
}

// ── Houses ───────────────────────────────────────────────────────────────────
const houses = rows.map((r) => {
  const at = r.building_id
  const tier = tiers[r.evidence_tier]
  assert.ok(tier, 'Unknown tier at ' + at)
  const documented = r.dp_davis_documented === 'yes'
  // Only Tier 1 is documented as D. P. Davis's, and every Tier 1 row is.
  assert.equal(documented, tier === 1, 'dp_davis_documented and the tier disagree at ' + at)
  if (tier === 3) assert.equal(r.tier_label, tier3Label, 'Tier 3 label at ' + at)
  const f = points.get(at)
  assert.ok(f, 'No mapped point for ' + at)
  const [lon, lat] = f.geometry.coordinates
  assert.ok(lon < -82.44 && lon > -82.47 && lat > 27.91 && lat < 27.94, 'Point off the island at ' + at)
  assert.ok(Math.abs(lon - +r.lon) < 1e-6 && Math.abs(lat - +r.lat) < 1e-6, 'CSV and GeoJSON disagree at ' + at)
  const status = statuses[r.status_today]
  assert.ok(status, 'Unknown status at ' + at)
  const gone = status === 'demolished' || status === 'demolished_unconfirmed'
  const demolition = gone
    ? {
        date: r.demolition_date,
        year: +r.demolition_date.slice(0, 4),
        permit: optional(r.demolition_permit),
        confirmed: status === 'demolished',
      }
    : null
  if (status === 'demolished') {
    assert.match(r.demolition_date, /^\d{4}-\d{2}-\d{2}$/, 'Demolition date at ' + at)
    assert.match(r.demolition_permit, /^BDE-\d{2}-\d+$/, 'Demolition permit at ' + at)
  }
  if (!gone) assert.equal(r.demolition_date, '', 'A standing house with a demolition date at ' + at)
  const year = +r.year_built
  assert.ok(year >= 1924 && year <= 1931, 'Year built out of range at ' + at)
  const usd = r.original_cost_usd === '' ? null : +r.original_cost_usd
  const houseClaims = claims.filter((c) => c.subject === at)
  const conflictIds = [
    ...new Set([...ids(Object.values(r).join(' '), 'cfl-'), ...houseClaims.flatMap((c) => c.conflict_refs ?? [])]),
  ].filter((id) => conflicts.has(id))
  const sources = cite([
    ...f.properties.source_refs,
    ...houseClaims.flatMap((c) => c.source_refs),
    ...conflictIds.flatMap((id) => conflicts.get(id).sources),
  ])
  const nrhp = r.nrhp_listed.startsWith('yes')
  const architect = known(r.architect)
  return {
    id: at,
    slug: slugOf(r.address_current),
    tier,
    tier_key: r.evidence_tier,
    tier_label: r.tier_label,
    dp_davis_documented: documented,
    name: tier === 3 ? `${tier3Label}, ${r.address_current}` : r.name,
    address: r.address_current.replace(/\s*\(.*\)$/, ''),
    address_note: (r.address_current.match(/\((.*)\)$/) ?? [])[1] ?? null,
    address_historic: r.address_historic,
    point: [lon, lat],
    precision_m: f.properties.positional_uncertainty_m,
    coordinate_basis: unfolio(r.coordinate_basis),
    year_built: year,
    year_built_basis: unfolio(r.year_built_basis),
    architect,
    architect_note: unknownNote(r.architect),
    builder: known(r.builder),
    builder_note: unknownNote(r.builder),
    style: tier === 3 ? null : r.style,
    cost: {
      usd: usd,
      source: usd == null ? null : r.original_cost_source,
    },
    first_owners: firstOwners(r.first_owner_or_occupant),
    status,
    demolition,
    nrhp: nrhp ? { nris_id: optional(r.nris_id), listed_on: (r.nrhp_listed.match(/\d{4}-\d{2}-\d{2}/) ?? [null])[0] } : null,
    local_landmark: r.local_landmark === 'yes',
    davis_home: /^David Paul Davis\b/.test(r.first_owner_or_occupant),
    model_home_street: tier === 3 && /promoted early model homes/.test(r.summary),
    summary:
      tier === 3
        ? 'Included only because the county’s 2026 parcel record lists this standing single-family house as built ' +
          year +
          '. It is not documented as a D. P. Davis house. Its builder, architect and original cost wait on the 1925–1926 City of Tampa building permit ledgers.'
        : r.summary,
    conflicts: conflictIds,
    sources,
    media: allMedia.filter((m) => m.building_id === at).sort(order),
    hero: null,
    neighbors: [],
  }
})

// The picture that leads: an archival view of the house itself, then the earliest photograph of the
// house, and only then an archival street scene, which is tagged as one. A house with none leads
// with its architectural record instead.
for (const h of houses) {
  const self = (m) => normalAddress(m.address_shown) === normalAddress(h.address)
  for (const m of h.media) m.depicts = self(m) ? 'house' : 'street'
  const hero =
    h.media.find((m) => m.archival && m.depicts === 'house') ??
    h.media.find((m) => m.depicts === 'house') ??
    h.media.find((m) => m.archival)
  h.hero = hero?.asset_id ?? null
}

// Slugs are stable and unique.
const slugs = new Set(houses.map((h) => h.slug))
assert.equal(slugs.size, houses.length, 'Duplicate house slugs')

for (const m of allMedia) m.depicts ??= 'street'

// The three nearest documented houses (Tier 1 and 2), by great-circle distance.
const documented = houses.filter((h) => h.tier <= 2)
for (const h of houses)
  h.neighbors = documented
    .filter((o) => o.id !== h.id)
    .map((o) => ({ slug: o.slug, distance_m: Math.round(haversine(h.point, o.point)) }))
    .sort((a, b) => a.distance_m - b.distance_m || a.slug.localeCompare(b.slug))
    .slice(0, 3)

// ── Counts, kept strictly by tier ────────────────────────────────────────────
const tally = (list) => ({
  total: list.length,
  standing: list.filter((h) => h.status === 'standing').length,
  standing_altered: list.filter((h) => h.status === 'standing_altered').length,
  demolished: list.filter((h) => h.status === 'demolished').length,
  demolished_unconfirmed: list.filter((h) => h.status === 'demolished_unconfirmed').length,
  photographed: list.filter((h) => h.media.length).length,
})
const byTier = (t) => houses.filter((h) => h.tier === t)
const since2015 = documented.filter((h) => h.demolition?.confirmed && h.demolition.year >= 2015)
const davisHomes = houses.filter((h) => h.davis_home)
const counts = {
  tier1: tally(byTier(1)),
  tier2: tally(byTier(2)),
  tier3: tally(byTier(3)),
  // The documented core is Tier 1 and Tier 2 together. It is never called "D. P. Davis houses".
  core: { ...tally(documented), demolished_since_2015: since2015.length, first_loss_year: Math.min(...since2015.map((h) => h.demolition.year)) },
  davis_homes: {
    total: davisHomes.length,
    demolished: davisHomes.filter((h) => h.demolition?.confirmed).length,
    years: davisHomes.map((h) => h.demolition?.year).filter(Boolean).sort(),
    slugs: davisHomes.map((h) => h.slug),
  },
  local_landmarks: houses.filter((h) => h.local_landmark).length,
}
assert.deepEqual([counts.tier1.total, counts.tier2.total, counts.tier3.total], [6, 14, 32], 'Tier sizes')
assert.equal(counts.davis_homes.total, 2, 'Two Davis residences')
assert.ok(davisHomes.every((h) => h.tier === 1), 'Davis’s own homes are Tier 1')

// ── Timeline ─────────────────────────────────────────────────────────────────
const timeline = timelineRows.map((e) => {
  assert.match(e.event_id, /^evt-94\d\d$/, 'Bad event id')
  assert.match(e.start, /^\d{4}(-\d{2}(-\d{2})?)?$/, 'Bad start for ' + e.event_id)
  const end = optional(e.end)
  if (end) {
    assert.match(end, /^\d{4}(-\d{2}(-\d{2})?)?$/, 'Bad end for ' + e.event_id)
    // The end is exclusive, so it must come after the start: 1927 to 1927 holds no time at all.
    const firstDay = (date) => (date + '-01-01').slice(0, 10)
    assert.ok(firstDay(end) > firstDay(e.start), e.event_id + ' ends before it starts')
  }
  const sources = cite(ids(e.source_refs, 'src-'))
  // Each event names the houses whose addresses it mentions, so the page can link them.
  // A house is named by its number and street, as in "98-100 and 129-131 W Davis Blvd".
  const named = houses
    .filter((h) => {
      if (h.tier > 2) return false
      const [, number, street] = h.address.match(/^(\d+) (?:[NSEW] )?(\w+)/) ?? []
      return new RegExp('(^|[^\\d$#])' + number + '(?![\\d,])').test(e.title) && e.title.includes(street)
    })
    .map((h) => h.slug)
  return {
    id: e.event_id,
    start: e.start,
    end,
    precision: e.precision,
    year: +e.start.slice(0, 4),
    label: eventDate(e.start, end, e.precision),
    title: e.title,
    houses: named,
    sources,
  }
})
assert.equal(timeline.length, 15, 'Expected 15 timeline events')

// ── Program claims shown on /houses ──────────────────────────────────────────
const programClaims = claims
  .filter((c) => !c.subject.startsWith('bld-'))
  .map((c) => ({
    id: c.id,
    value: c.value,
    start: c.start,
    evidence_class: c.evidence_class,
    citation: c.citation,
    conflicts: c.conflict_refs ?? [],
    sources: cite(c.source_refs),
  }))
const programConflicts = [...conflicts.values()].filter((c) => !houses.some((h) => h.conflicts.includes(c.id)))
for (const c of conflicts.values()) cite(c.sources)

// Pictures of the streets that are not tied to one house in this dataset.
const streetMedia = allMedia.filter((m) => !m.building_id || !houses.some((h) => h.id === m.building_id && m.depicts === 'house')).sort(order)

const sources = [...cited].sort().map((id) => {
  const found = sourceRows.find((s) => s.id === id)
  assert.ok(found, 'Missing source ' + id)
  return {
    id,
    title: found.title,
    creator: found.creator ?? '',
    repository: found.repository ?? '',
    date: found.date_published ?? '',
    identifier: found.identifier ?? '',
    href: safe(found.url, id),
  }
})

const record = {
  asOf: '2026-12',
  batch: '94xx',
  labels: {
    1: 'D. P. Davis house',
    2: 'Davis-era house, National Register (built by others)',
    3: tier3Label,
  },
  counts,
  houses,
  timeline,
  programClaims,
  conflicts: [...conflicts.values()],
  programConflicts: programConflicts.map((c) => c.id),
  streetMedia,
  sources,
}

// ── Boundary checks: nothing private, unverified or mislabelled leaves research/ ──
const serial = JSON.stringify(record)
assert.ok(!/"(hcpa_folio|folio|status_basis|first_owner_or_occupant|owner|mailing|notes|http_status|lat|lon)"/.test(serial), 'A private or working field reached the houses record')
assert.ok(!/confidential|redact/i.test(serial), 'A remark about a present owner reached the houses record')
assert.ok(!/\b19[45]\d{7}\b/.test(serial), 'A folio number reached the houses record')
assert.ok(!/AIza[\w-]{20,}|[?&]key=|\.r2\.dev|cloudflarestorage/i.test(serial), 'A key or private host reached the houses record')
const verified = new Set(mediaRows.filter((m) => m.http_status === '200').map((m) => m.image_url))
for (const m of [...houses.flatMap((h) => h.media), ...streetMedia]) assert.ok(verified.has(m.image_url), 'Unverified picture ' + m.asset_id)
for (const h of houses) {
  if (h.tier !== 1) assert.doesNotMatch(h.name, /^D\. ?P\. Davis/, 'Only Tier 1 may be named for Davis: ' + h.id)
  for (const owner of h.first_owners)
    for (const y of owner.match(/\b(19|20)\d\d\b/g) ?? []) assert.ok(+y < 1990, 'A recent date in a published owner at ' + h.id)
}

if (process.argv[1]?.endsWith('compile-dp-davis-houses.mjs')) {
  const body = JSON.stringify(record) + '\n'
  if (!existsSync(out) || readFileSync(out, 'utf8') !== body) writeFileSync(out, body)
  console.log(
    `Houses compiled · ${counts.tier1.total} D. P. Davis houses · ${counts.tier2.total} National Register Davis-era · ` +
      `${counts.tier3.total} builder not yet verified · ${houses.flatMap((h) => h.media).length} photographs · ` +
      `${timeline.length} events · ${sources.length} sources`,
  )
}
export default record
