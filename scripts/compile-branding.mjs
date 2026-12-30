// Publication boundary for the branding, advertising and postcard ephemera (research batch 97xx).
// Reads research/datasets/branding/branding-ephemera.json and the batch catalog, and projects only
// public fields into src/content/branding.generated.json for /branding.
//
// Left behind in research/: the dataset's working notes (catalog cross-references, rights
// workings), the existing-catalog cross-reference column, and each claim's recorder and notes.
// A note that warns the reader (an approximate date, a visual interpretation, a design that may
// not have been built) is reworded into a public `caution`.
//
// Rights rule: only public-domain items and items with no known copyright restrictions are shown
// as pictures, loaded from their repository's own address. Every other item (copyright
// undetermined, no rights statement, all rights reserved) is published as a link-only source card:
// its image address never leaves research/. No picture is copied into public/ or Git.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const root = process.env.RESEARCH_ROOT ?? 'research/'
const out = process.env.BRANDING_OUT ?? 'src/content/branding.generated.json'
const json = (path) => JSON.parse(readFileSync(path, 'utf8'))

const rows = json(root + 'datasets/branding/branding-ephemera.json')
const catalogAssets = json(root + 'branding/catalog/assets.json')
const catalogClaims = json(root + 'branding/catalog/claims.json')

assert.equal(rows.length, 73, 'Expected 73 branding items')

// ── Vocabularies ─────────────────────────────────────────────────────────────
export const categories = {
  print_advertising: { group: 'ads', label: 'Print advertisement' },
  vintage_postcards: { group: 'postcards', label: 'Postcard' },
  signage_and_environmental_branding: { group: 'street', label: 'Street & signage' },
  promotional_maps_and_birdseyes: { group: 'maps', label: 'Map & rendering' },
  brochure_and_prospectus: { group: 'maps', label: 'Brochure' },
}
export const groups = [
  { key: 'ads', label: 'Print Ads' },
  { key: 'postcards', label: 'Postcards' },
  { key: 'street', label: 'Street & Signage' },
  { key: 'maps', label: 'Maps & Brochures' },
]
export const rights = {
  public_domain: { label: 'Public domain', display: 'image' },
  no_known_copyright_restrictions: { label: 'No known copyright restrictions', display: 'image' },
  copyright_undetermined: { label: 'Copyright undetermined · link only', display: 'link_only' },
  not_stated: { label: 'No rights statement · link only', display: 'link_only' },
  restricted_link_only: { label: 'All rights reserved · link only', display: 'link_only' },
}
const eras = {
  '1924-1929 boom': { label: '1924–29', from: 1924 },
  '1930-1945': { label: 'c. 1930–45', from: 1930 },
  '1960-1989': { label: '1960s–80s', from: 1960 },
  undated: { label: 'Undated', from: null },
}
const evidence = {
  verified_primary_fact: 'Read on the original',
  unverified_assertion: 'Unverified · secondary source',
  interpretation: 'Interpretation',
}
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// ── Helpers ──────────────────────────────────────────────────────────────────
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
const text = (v) => String(v ?? '').trim()
const optional = (v) => text(v) || null

/** "Postcard: Davis Islands Bridge, Tampa" → "Davis Islands Bridge, Tampa", for the quiet grid. */
export function shortTitle(title) {
  const suniland = title.match(/full-page advertisement, Suniland, (\w+ \d{4})$/)
  if (suniland) return 'Suniland advertisement, ' + suniland[1]
  return title
    .replace(/^Postcard(?: \([^)]*\))?:\s*/, '')
    .replace(/\s*\((?:January|February|March|April|May|June|July|August|September|October|November|December)[^)]*\d{4}\)\s*$/, '')
    .replace(/\s*\(catalog[^)]*\)\s*$/, '')
    .replace(/:\s*(?:\([^)]*\)\s*)?Tampa, Fla\.$/, '')
    .replace(/,? as reproduced by .*$/, '')
    // A second sentence ("… Florida. Spanish Apartments on right …") belongs to the full title.
    .replace(/(?<=[a-z]{3})\.\s.*$/, '')
    .trim()
}

/** The printed words, and how research read them: `"Tennis" …` / `(caption read on the preview)`. */
export function splitCopy(value) {
  const v = text(value)
  if (!v) return { copy: null, copy_source: null }
  const tail = v.match(/^(.*?)\s*\(([^()"]+)\)$/)
  if (tail && /caption|title from item|description|read on/i.test(tail[2]))
    return { copy: tail[1].trim(), copy_source: tail[2].trim() }
  return { copy: v, copy_source: null }
}

/** A dataset working note, reworded for readers, or null when it is internal bookkeeping. */
export function caution(note) {
  const kept = []
  for (const sentence of text(note).split(/(?<=\.)\s+(?=[A-Z])/)) {
    if (!sentence) continue
    if (/Previously cataloged|Link only|Rights statement|retells the dredging story/i.test(sentence)) continue
    if (/^Year column shows the USF catalog creation date/.test(sentence)) {
      kept.push('The year is the library catalog’s approximate date, not a printed one.')
      continue
    }
    kept.push(sentence.replace(/^Bird identification is visual interpretation\.?$/, 'The bird is identified by eye from the scan, as an interpretation.'))
  }
  const v = [...new Set(kept)].join(' ').trim()
  return v || null
}

/** The date a reader sees: a catalogued day, a year (approximate when research says so), or the era. */
export function dateOf(row, catalogDate) {
  const note = text(row.notes)
  const day = text(catalogDate).match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const titled = row.title.match(/\(((January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, (\d{4}))\)/)
  const era = eras[row.era]
  assert.ok(era, 'Unknown era at ' + row.asset_id)
  if (/date not relied on/i.test(note)) return { year: null, label: 'Undated', sort: 9999 }
  if (day) return { year: +day[1], label: `${months[+day[2] - 1]} ${+day[3]}, ${day[1]}`, sort: +day[1] + (+day[2] - 1) / 12 }
  if (titled) return { year: +titled[3], label: titled[1], sort: +titled[3] + months.indexOf(titled[2]) / 12 }
  const suniland = row.title.match(/Suniland, (\w+) (\d{4})$/)
  if (suniland) return { year: +suniland[2], label: `${suniland[1]} ${suniland[2]}`, sort: +suniland[2] + months.indexOf(suniland[1]) / 12 }
  const year = text(row.year)
  if (year) {
    if (/treat as approximate/i.test(note)) return { year: +year, label: `c. ${year}s`, sort: +year + 0.5 }
    return { year: +year, label: year, sort: +year + 0.5 }
  }
  return { year: null, label: era.label, sort: era.from ? era.from + 0.9 : 9999 }
}

// The day a photograph was taken, where the dataset has the year wrong (data/tour/photo-corrections.json).
const corrected = json('data/tour/photo-corrections.json')

// ── Items ────────────────────────────────────────────────────────────────────
const catalogById = new Map(catalogAssets.map((a) => [a.id, a]))
const items = rows.map((r) => {
  const at = r.asset_id
  assert.match(at, /^ast-\d{4}$/, 'Bad asset id ' + at)
  const category = categories[r.category]
  assert.ok(category, 'Unknown category at ' + at)
  const right = rights[r.rights_status]
  assert.ok(right, 'Unknown rights status at ' + at)
  assert.ok(text(r.credit_line), 'Missing credit line at ' + at)
  assert.ok(text(r.source_url), 'Missing source address at ' + at)
  const shown = right.display === 'image'
  if (shown) assert.ok(text(r.image_url), 'A shown item needs an image address at ' + at)
  const cat = catalogById.get(at)
  if (corrected[at]?.date) assert.match(corrected[at].date, /^\d{4}-\d\d-\d\d$/, at + ' is corrected to something other than a day')
  const cataloged = corrected[at]?.date ?? (cat && /as cataloged/.test(cat.date_assessment ?? '') ? cat.date_as_cataloged : '')
  const date = dateOf(r, cataloged)
  const claims = catalogClaims
    .filter((c) => c.subject === at)
    .map((c) => {
      assert.ok(evidence[c.evidence_class], 'Unknown evidence class ' + c.id)
      return { id: c.id, value: c.value, evidence: c.evidence_class, evidence_label: evidence[c.evidence_class], citation: c.citation }
    })
  return {
    id: at,
    title: r.title,
    short_title: shortTitle(r.title),
    category: r.category,
    category_label: category.label,
    group: category.group,
    era: r.era,
    year: date.year,
    date_label: date.label,
    sort: date.sort,
    ...splitCopy(r.tagline_or_copy),
    visual_notes: optional(r.visual_notes),
    type_notes: optional(r.color_and_type_notes),
    creator: optional(r.creator),
    repository: text(r.repository),
    rights_status: r.rights_status,
    rights_label: right.label,
    display: right.display,
    credit_line: text(r.credit_line),
    source_url: safe(r.source_url, at),
    // A link-only item keeps its image address in research/: it is never hotlinked.
    image_url: shown ? safe(r.image_url, at) : null,
    featured: r.featured === true,
    caution: caution(r.notes),
    claims,
  }
})
items.sort((a, b) => a.sort - b.sort || a.id.localeCompare(b.id))

// ── The exhibit's curation: which items each chapter shows, and the words it quotes ──
const exhibit = {
  hero: ['ast-9746', 'ast-9758'],
  ads: ['ast-9746', 'ast-9747', 'ast-9748', 'ast-9749', 'ast-9750'],
  emblem: 'ast-9747',
  seal: 'ast-9749',
  dredge: 'ast-9717',
  street: ['ast-2202', 'ast-2206', 'ast-9752', 'ast-9754'],
  linen: ['ast-9758', 'ast-9759'],
  rendering: 'ast-9743',
  // Each quote must appear word for word in its item's copy or visual notes.
  quotes: [
    { id: 'ast-9746', text: 'Close Your Eyes and Visualize' },
    { id: 'ast-9746', text: 'Venetian canals overhung with rare foliage of the tropics' },
    { id: 'ast-9748', text: 'club-like luxuriance' },
    { id: 'ast-9750', text: 'Shrewd investors are buying now as the $30,000,000 project unfolds' },
  ],
  panels: [
    'AERIAL VIEW, 1924 - AS THE WORK BEGAN',
    'PUMPING UP THE FILL',
    'DREDGES USED',
    'AS THE BEAUTIFUL ISLANDS ARE TODAY',
  ],
  dredge_caption: 'THESE ISLANDS ARE MAN MADE, PUMPED UP FROM THE BOTTOM OF THE BAY BY LARGE HYDRAULIC DREDGES',
}
const byId = new Map(items.map((i) => [i.id, i]))
const raw = new Map(rows.map((r) => [r.asset_id, r]))
for (const id of [...exhibit.hero, ...exhibit.ads, exhibit.emblem, exhibit.seal, exhibit.dredge, ...exhibit.street, ...exhibit.linen, exhibit.rendering]) {
  assert.ok(byId.has(id), 'The exhibit names a missing item ' + id)
  assert.equal(byId.get(id).display, 'image', 'The exhibit shows a link-only item ' + id)
}
const said = (id) => raw.get(id).tagline_or_copy + ' ' + raw.get(id).visual_notes
for (const q of exhibit.quotes) assert.ok(said(q.id).includes(q.text), `Quote not found in ${q.id}: ${q.text}`)
for (const p of exhibit.panels) assert.ok(said(exhibit.dredge).includes(p), 'Panel caption not found: ' + p)
assert.ok(said(exhibit.dredge).includes(exhibit.dredge_caption), 'Dredge caption not found')

const record = {
  asOf: '2026-12',
  batch: '97xx',
  groups: groups.map((g) => ({ ...g, count: items.filter((i) => i.group === g.key).length })),
  counts: {
    total: items.length,
    featured: items.filter((i) => i.featured).length,
    shown: items.filter((i) => i.display === 'image').length,
    link_only: items.filter((i) => i.display === 'link_only').length,
  },
  exhibit,
  items,
}

// ── Boundary checks ──────────────────────────────────────────────────────────
assert.equal(new Set(items.map((i) => i.id)).size, items.length, 'Duplicate asset ids')
assert.equal(record.counts.featured, 18, 'Expected 18 featured items')
const serial = JSON.stringify(record)
assert.ok(!/"(notes|existing_catalog_asset|recorded_by|recorded_on|http_status|tagline_or_copy|color_and_type_notes)"/.test(serial), 'A working field reached the branding record')
assert.ok(!/Previously cataloged|Hattie/i.test(serial), 'A working note reached the branding record')
assert.ok(!/AIza[\w-]{20,}|[?&]key=|\.r2\.dev|cloudflarestorage/i.test(serial), 'A key or private host reached the branding record')
for (const r of rows)
  if (rights[r.rights_status].display === 'link_only' && r.image_url)
    assert.ok(!serial.includes(r.image_url), 'A link-only image address reached the branding record: ' + r.asset_id)

if (process.argv[1]?.endsWith('compile-branding.mjs')) {
  const body = JSON.stringify(record) + '\n'
  if (!existsSync(out) || readFileSync(out, 'utf8') !== body) writeFileSync(out, body)
  console.log(
    `Branding compiled · ${items.length} items · ${record.counts.featured} featured · ` +
      `${record.counts.shown} shown from their repositories · ${record.counts.link_only} link only`,
  )
}
export default record
