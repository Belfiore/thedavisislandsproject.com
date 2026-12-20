// Publication boundary for the Old Tampa Photos Davis Islands index (batch 110xx).
// Reads research/datasets/old-tampa-photos/index.json and writes only public fields.
// No photograph is copied: each entry is a link to the Old Tampa Photos page, with
// credit and rights. Open-archive photographs already catalogued for the same landmark
// stay as their existing source URLs.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const path = process.env.OTP_PATH ?? (process.env.RESEARCH_ROOT ?? 'research/') + 'datasets/old-tampa-photos/index.json'
const out = process.env.OTP_OUT ?? 'src/content/old-tampa-photos.generated.json'

const empty = { source: null, entries: [], events: [], extra_places: [], event_media: [] }
if (!existsSync(path)) {
  writeFileSync(out, JSON.stringify(empty, null, 1) + '\n')
  console.log('Old Tampa Photos index not in this checkout · location pages show no index entries')
  process.exit(0)
}

const data = JSON.parse(readFileSync(path, 'utf8'))
assert.equal(data.entries.length, 31, 'Expected the 31 Davis Islands index entries')
assert.ok(data.events.length >= 2, 'Expected the helicopter crash and the F-4C crash')

const banned = /squarespace-cdn\.com|static1\.squarespace\.com|images\.squarespace/i
const https = (url, at) => {
  if (url == null) return null
  assert.match(url, /^https:\/\//, 'Not an https address at ' + at)
  assert.ok(!banned.test(url), 'A Squarespace image address must not be published at ' + at)
  return url
}

const entries = data.entries.map((e) => {
  assert.equal(e.rights, 'link_only', e.id)
  return {
    id: e.id,
    asset_id: e.asset_id,
    source_id: e.source_id,
    title: e.title,
    page_url: https(e.page_url, e.id),
    date_label: e.date_label,
    kind: e.kind,
    credit: e.credit,
    rights: e.rights,
    landmark_slugs: e.landmark_slugs ?? [],
    gazetteer_ids: e.gazetteer_ids ?? [],
    place_slugs: e.place_slugs ?? [],
    building_ids: e.building_ids ?? [],
    event_ids: e.event_ids ?? [],
    note: e.note,
    open_archive: (e.open_archive ?? []).map((p) => ({
      asset_id: p.asset_id,
      caption: p.caption,
      year: p.year,
      credit_line: p.credit_line,
      source_url: https(p.source_url, p.asset_id),
      rights_status: p.rights_status,
    })),
  }
})

const events = data.events.map((e) => ({
  id: e.id,
  slug: e.slug,
  name: e.name,
  date_label: e.date_label,
  years: e.years,
  address: e.address,
  point: e.point,
  precision: e.precision,
  description: e.description,
  landmark_slugs: e.landmark_slugs ?? [],
  otp_ids: e.otp_ids ?? [],
  sources: (e.sources ?? []).map((s) => ({ id: s.id, title: s.title, url: https(s.url, s.id) })),
}))

const extra_places = (data.extra_places ?? []).map((p) => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  aliases: p.aliases ?? [],
  kind: p.kind,
  category: p.category,
  status: p.status,
  years: p.years,
  address: p.address,
  point: p.point,
  description: p.description,
  otp_ids: p.otp_ids ?? [],
  landmark_slugs: p.landmark_slugs ?? [],
  sources: (p.sources ?? []).map((s) => ({ id: s.id, title: s.title, url: https(s.url, s.id) })),
}))

// Photographs of an event the site may show (batch 110xx catalog): open-licensed items research
// examined, shown from their repository's own preview address and never copied. An item is tied to
// an event through the event's own claims citing it as a source. Old Tampa Photos images (in
// copyright, link only) are never among them.
const catalogRoot = process.env.OTP_CATALOG ?? (process.env.RESEARCH_ROOT ?? 'research/') + 'old-tampa-photos/catalog/'
const licences = { 'CC BY-NC 3.0': 'https://creativecommons.org/licenses/by-nc/3.0/' }
const event_media = []
if (existsSync(catalogRoot + 'assets.json') && existsSync(catalogRoot + 'claims.json')) {
  const assets = JSON.parse(readFileSync(catalogRoot + 'assets.json', 'utf8'))
  const claims = JSON.parse(readFileSync(catalogRoot + 'claims.json', 'utf8'))
  const eventIds = new Set(events.map((e) => e.id))
  for (const a of assets) {
    const href = licences[a.rights_status]
    if (!href) {
      assert.ok(['in_copyright', 'link_only'].includes(a.rights_status), a.id + ' has rights the publication boundary does not know: ' + a.rights_status)
      continue
    }
    assert.equal(a.local_copy?.in_repo, false, a.id + ' must not be stored in the repository')
    const events_of = [
      ...new Set(
        claims
          .filter((c) => eventIds.has(c.subject) && c.source_refs.some((s) => a.source_refs.includes(s)))
          .map((c) => c.subject),
      ),
    ]
    if (!events_of.length) continue
    assert.ok(a.date_as_cataloged && /^\d{4}(-\d{2}){0,2}$/.test(a.date_as_cataloged), a.id + ' has no catalog date')
    event_media.push({
      asset_id: a.id,
      event_ids: events_of,
      title: a.title,
      creator: a.creator,
      date: a.date_as_cataloged,
      repository: a.repository,
      identifier: a.repository_identifier,
      page_url: https(a.url, a.id),
      image_url: https(a.preview_url, a.id),
      source_ids: a.source_refs,
      licence: { name: a.rights_status, href },
      // "Creative Commons Attribution-Noncommercial 3.0. George Skip Gandy IV, …": the credit after the licence.
      credit: a.rights_statement.replace(/^Creative Commons .*? \d+\.\d+\.\s+/, ''),
    })
  }
}

writeFileSync(
  out,
  JSON.stringify(
    {
      source: { title: data.title, batch: data.batch, generated_on: data.generated_on, index_url: data.index_url, rights: data.rights },
      entries,
      events,
      extra_places,
      event_media,
    },
    null,
    1,
  ) + '\n',
)
console.log(`Old Tampa Photos compiled · ${entries.length} entries · ${events.length} events · ${event_media.length} open event photographs`)
