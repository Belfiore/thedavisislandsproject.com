// Publication boundary for the Village photographs (research batch 92xx, ADR-9201).
// Reads research/datasets/village-media/village-media-index.json and projects, for each of the 18
// Village buildings, its display title, main photo, chronological gallery and business media map.
// No picture is ever copied: every item stays a link to its repository, and a Street View stays a
// panorama id that the page shows live through Google's Embed API.
import { readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const root = process.env.RESEARCH_ROOT ?? 'research/'
const out = process.env.VILLAGE_MEDIA_OUT ?? 'src/content/village-media.generated.json'
const index = JSON.parse(readFileSync(root + 'datasets/village-media/village-media-index.json', 'utf8'))
// The Village record is compiled first (npm run catalog), so every occupancy named here must be in it.
const village = JSON.parse(
  readFileSync(process.env.VILLAGE_OUT ?? 'src/content/village.generated.json', 'utf8'),
)

// A date reviewed for the whole site comes before the index's.
const corrected = JSON.parse(readFileSync('data/tour/photo-corrections.json', 'utf8'))
const labelOf = (i) => corrected[i.asset_id]?.date ?? (!i.date_label || /^undated$/i.test(i.date_label) ? 'Undated' : i.date_label)

export const displayClasses = ['open', 'credited_link', 'streetview_live', 'aerial_crop_pending', 'restricted_reference']
export const categories = [
  'pre_building_aerial',
  'aerial',
  'construction',
  'building_history',
  'business_storefront',
  'interior',
  'streetscape',
  'present_day',
  'street_view',
  'video',
]
const licences = {
  public_domain: { name: 'Public domain', href: '' },
  'CC BY 3.0': { name: 'CC BY 3.0', href: 'https://creativecommons.org/licenses/by/3.0/' },
}

/** A public https address with no credentials, signature, key or private storage host. */
function safe(url, at) {
  if (url == null || url === '') return null
  assert.match(url, /^https:\/\//, 'Not an https address at ' + at)
  const target = new URL(url)
  assert.ok(!target.username && !target.password, 'Credentials in an address at ' + at)
  assert.ok(!/\.r2\.(dev|cloudflarestorage\.com)$/i.test(target.hostname), 'Private storage host at ' + at)
  assert.ok(
    !/davis-islands-research|[?&](?:key|token|signature|x-amz-signature|AWSAccessKeyId)=/i.test(url),
    'A key or signature in an address at ' + at,
  )
  // The Street View Static API costs money per image and its pictures may not be stored (ADR-9201).
  assert.ok(!/maps\.googleapis\.com\/maps\/api\/streetview/i.test(url), 'Street View Static API at ' + at)
  return url
}

// A working remark in research's credit lines, not part of the credit itself.
const creditOf = (credit, at) => {
  const text = String(credit ?? '')
    .replace(/\.? ?Linked, not copied into the repo\.?$/, '')
    .trim()
    // "That's So Tampa, That's So Tampa": a creator and publisher of one name are credited once.
    .replace(/^(.+), \1$/, '$1')
  assert.ok(text.length > 3, 'No credit for ' + at)
  return text
}

// A gallery view may have no computed heading: the embed then opens at the panorama's own. A main
// photo must have one, so the building is in frame.
const street = (sv, at, aimed = false) => {
  assert.ok(sv && /^[\w.=-]{10,}$/.test(sv.pano_id), 'No panorama for ' + at)
  for (const k of ['pitch', 'fov']) assert.ok(Number.isFinite(sv[k]), `No ${k} for ${at}`)
  assert.ok(Number.isFinite(sv.heading) || (!aimed && sv.heading == null), 'No heading for ' + at)
  assert.match(sv.capture_month, /^\d{4}-\d{2}$/, 'No capture month for ' + at)
  return {
    pano_id: sv.pano_id,
    heading: sv.heading,
    pitch: sv.pitch,
    fov: sv.fov,
    capture_month: sv.capture_month,
    ...(sv.angle ? { angle: sv.angle } : {}),
  }
}

/** One gallery item, as the site may use it. */
function item(i, at) {
  const where = at + ' ' + i.asset_id
  assert.match(i.asset_id, /^ast-\d+$/, 'Bad asset id at ' + where)
  assert.ok(displayClasses.includes(i.display_class), 'Unknown display class at ' + where)
  assert.ok(categories.includes(i.category), 'Unknown category at ' + where)
  // Only open and credited items may carry an image address; an aerial or a Street View never does.
  const pictured = i.display_class === 'open' || i.display_class === 'credited_link'
  if (i.display_class === 'open') {
    assert.ok(licences[i.rights_status], 'An open item must be public domain or CC BY: ' + where)
    assert.ok(i.image_url, 'An open item needs its repository preview: ' + where)
  }
  if (i.display_class === 'streetview_live') assert.ok(i.streetview, 'No Street View record at ' + where)
  return {
    asset_id: i.asset_id,
    order: i.order ?? null,
    // Research sorts undated items last with "9999". Here an undated item has no date at all.
    sort_date: /^9999/.test(i.sort_date ?? '') ? '' : (i.sort_date ?? ''),
    date_label: labelOf(i),
    caption: i.caption ?? '',
    category: i.category,
    display_class: i.display_class,
    rights_status: i.rights_status ?? '',
    licence: i.display_class === 'open' ? licences[i.rights_status] : null,
    credit: creditOf(i.credit, where),
    url: safe(i.url, where),
    image_url: pictured ? safe(i.image_url, where) : null,
    occupancy_ids: i.occupancy_ids ?? [],
    era_occupancy_ids: i.era_occupancy_ids ?? [],
    streetview: i.display_class === 'streetview_live' ? street(i.streetview, where) : null,
  }
}

const occupancies = new Map(village.occupancies.map((o) => [o.id, o]))
const buildings = index.buildings.map((b) => {
  const at = b.building_id
  assert.ok(village.buildings.some((v) => v.id === at), at + ' is not a Village building')
  const title = b.display_title
  // Never a bare number, and never the generic "Storefront building".
  assert.match(title, /^[\d-]+ E Davis Blvd · \S/, 'Display title for ' + at)
  assert.ok(!/storefront building/i.test(title), 'A generic title for ' + at)
  const items = b.chronological_gallery.map((i) => item(i, at)).sort((x, y) => x.order - y.order)
  const ids = new Set(items.map((i) => i.asset_id))
  const main = b.recommended_main_photo
  assert.ok(main, 'No main photo for ' + at)
  const mainPhoto =
    main.type === 'archival_photo'
      ? {
          type: 'archival_photo',
          asset_id: main.asset_id,
          image_url: safe(main.image_url, at + ' main'),
          url: safe(main.url, at + ' main'),
          credit: creditOf(main.credit, at + ' main'),
          date_label: labelOf(main),
          caption: main.caption ?? '',
          rights_status: main.rights_status,
          licence: licences[main.rights_status] ?? null,
        }
      : { type: 'streetview_live', asset_id: main.asset_id, credit: creditOf(main.credit, at), ...street(main, at + ' main', true) }
  if (mainPhoto.type === 'archival_photo') {
    assert.ok(mainPhoto.image_url && mainPhoto.url, 'Main photo of ' + at + ' needs an image and a record')
    assert.ok(mainPhoto.licence, 'An archival main photo must be open: ' + at)
  } else assert.equal(main.type, 'streetview_live', 'Unknown main photo type for ' + at)
  const businesses = Object.fromEntries(
    Object.entries(b.business_media_map).map(([occ, m]) => {
      assert.equal(occupancies.get(occ)?.building, at, `${occ} is not an occupancy of ${at}`)
      for (const id of [...m.depicts, ...m.on_record_at_capture]) assert.ok(ids.has(id), `${id} of ${occ} is not in the gallery`)
      return [occ, { business_id: m.business_id, depicts: m.depicts, on_record_at_capture: m.on_record_at_capture }]
    }),
  )
  return {
    id: at,
    address: b.address,
    display_title: title,
    title_name: b.title_name,
    title_evidence_class: b.title_evidence_class,
    other_names: b.other_names ?? [],
    main_photo: mainPhoto,
    streetview_fallback: { asset_id: b.streetview_fallback.asset_id, credit: 'Google Street View', ...street(b.streetview_fallback, at + ' fallback', true) },
    gallery: items,
    businesses,
  }
})
assert.equal(buildings.length, 18, 'Expected the 18 Village buildings')
assert.equal(new Set(buildings.map((b) => b.id)).size, 18)

const streetscape = index.village_streetscape.map((i) => item(i, 'streetscape')).sort((x, y) => x.sort_date.localeCompare(y.sort_date))
const media = { asOf: index.as_of, batch: index.batch, buildings, streetscape }

// Nothing private, no key and no stored picture may leave research/.
const serial = JSON.stringify(media)
assert.ok(!/"(notes|verification|link_basis|camera_lat|camera_lon)"/.test(serial), 'A research working field reached the media record')
assert.ok(!/AIza[\w-]{20,}|[?&]key=/.test(serial), 'An API key reached the media record')
assert.ok(!/\.r2\.dev|cloudflarestorage|private bucket/i.test(serial), 'A private storage host reached the media record')

if (process.argv[1]?.endsWith('compile-village-media.mjs')) {
  writeFileSync(out, JSON.stringify(media) + '\n')
  const all = buildings.flatMap((b) => b.gallery)
  const count = (c) => all.filter((i) => i.display_class === c).length
  console.log(
    `Village media compiled · ${buildings.length} buildings · ${all.length} items · ${count('open')} open · ` +
      `${count('credited_link')} credited · ${count('streetview_live')} street views · ` +
      `${count('aerial_crop_pending') + count('restricted_reference')} aerials as text · ${streetscape.length} streetscape`,
  )
}
export default media
