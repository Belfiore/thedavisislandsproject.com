// Publication boundary for the Old Tampa Photos Davis Islands index (batch 110xx).
// Reads research/datasets/old-tampa-photos/index.json and writes only public fields.
// No photograph is copied: each entry is a link to the Old Tampa Photos page, with
// credit and rights. Open-archive photographs already catalogued for the same landmark
// stay as their existing source URLs.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const path = process.env.OTP_PATH ?? (process.env.RESEARCH_ROOT ?? 'research/') + 'datasets/old-tampa-photos/index.json'
const out = process.env.OTP_OUT ?? 'src/content/old-tampa-photos.generated.json'

const empty = { source: null, entries: [], events: [], extra_places: [] }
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

writeFileSync(
  out,
  JSON.stringify(
    {
      source: { title: data.title, batch: data.batch, generated_on: data.generated_on, index_url: data.index_url, rights: data.rights },
      entries,
      events,
      extra_places,
    },
    null,
    1,
  ) + '\n',
)
console.log(`Old Tampa Photos compiled · ${entries.length} entries · ${events.length} events`)
