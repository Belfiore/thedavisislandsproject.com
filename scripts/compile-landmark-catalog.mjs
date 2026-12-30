// Publication boundary for the 24 landmarks of research batch 95xx: one directory, one map layer
// and one story drawer for the home page and /explore. Reads research/datasets/landmarks/ (the
// canonical list), research/landmarks/catalog/sources.json and, through scripts/compile-landmarks.mjs,
// the five waterfront landmarks of batch 93xx, which keep their scene data, views and facts.
//
// Writes two ignored projections:
//   src/content/landmark-index.generated.json    what a pin, a directory row or a card needs
//   src/content/landmark-stories.generated.json  what the drawer adds, fetched when it first opens
//
// Only public fields leave research/. Cross references, claim ids and people ids stay behind. No
// picture is copied: each is shown from the address research verified, or, for a library picture,
// from the library's own IIIF rendition of that same verified item at a smaller width.
import { readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { cut } from './wikimedia.mjs'
import waterfront, { dateLabel } from './compile-landmarks.mjs'

const root = process.env.RESEARCH_ROOT ?? 'research/'
const indexOut = process.env.LANDMARK_INDEX_OUT ?? 'src/content/landmark-index.generated.json'
const storiesOut = process.env.LANDMARK_STORIES_OUT ?? 'src/content/landmark-stories.generated.json'
const dir = root + 'datasets/landmarks/'
const research = JSON.parse(readFileSync(dir + 'landmarks.json', 'utf8'))
const extraArchive = JSON.parse(readFileSync(process.env.PHOTO_ARCHIVE_OUT ?? 'src/content/photo-archive.generated.json', 'utf8')).photos
const geojson = JSON.parse(readFileSync(dir + 'landmarks.geojson', 'utf8'))
const catalog = [
  ...JSON.parse(readFileSync(root + 'landmarks/catalog/sources.json', 'utf8')),
  ...JSON.parse(readFileSync(root + 'waterfront/catalog/sources.json', 'utf8')),
]

/** One line of a CSV file with quoted cells. */
const cells = (line) => {
  const row = []
  let cell = '',
    quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') cell += line[i++]
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else cell += ch
  }
  return [...row, cell]
}
const table = (file) => {
  const [head, ...rows] = readFileSync(file, 'utf8').trim().split(/\r?\n/).map(cells)
  for (const r of rows) assert.equal(r.length, head.length, `${file}: a row has ${r.length} cells, not ${head.length}`)
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])))
}

/** A public https address with no credentials, signature, key or private storage host. */
function safe(url, at) {
  assert.match(url ?? '', /^https:\/\//, 'Not an https address at ' + at)
  const target = new URL(url)
  assert.ok(!target.username && !target.password, 'Credentials in an address at ' + at)
  assert.ok(!/\.r2\.(dev|cloudflarestorage\.com)$/i.test(target.hostname), 'Private storage host at ' + at)
  assert.ok(!/davis-islands-research|[?&](?:key|token|signature|x-amz-signature|AWSAccessKeyId)=/i.test(url), 'A key or signature in an address at ' + at)
  return url
}

// --- Geography ---------------------------------------------------------------------------------
// The scene's fixed origin and tangent plane (src/atlas/geo.ts): x east, z south, in metres.
const origin = [-82.458, 27.922]
const local = ([lon, lat]) => [(lon - origin[0]) * 98432.57, (origin[1] - lat) * 110818.18]
/** Great-circle distance in metres on a sphere of the WGS84 mean radius. */
export function haversine([lon1, lat1], [lon2, lat2]) {
  const r = 6371008.8,
    rad = Math.PI / 180
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2
  return 2 * r * Math.asin(Math.sqrt(a))
}
/** Davis Islands with its bridges and the airport's south tip, and nothing past them. */
export const bounds = { west: -82.47, east: -82.44, south: 27.9, north: 27.945 }

// --- The five waterfront landmarks of PR #29, linked by record ------------------------------------
// Batch 95xx re-lists the five waterfront landmarks of batch 93xx under its own ids and slugs. Each
// is joined to its 93xx record here, and the join is checked against the place records both share.
const waterfrontOf = {
  'lm-9301': 'tgh',
  'lm-9302': 'marjorie-park',
  'lm-9303': 'yacht-club',
  'lm-9304': 'seaplane-basin',
  'lm-9305': 'airport',
}
// The places that frame a waterfront landmark in 93xx are landmarks of their own in 95xx.
const framingOf = {
  pool: 'lm-9513',
  tennis: 'lm-9514',
  'garden-club': 'lm-9515',
  seawall: 'lm-9512',
}

// --- Groups for the directory's pills ------------------------------------------------------------
const groupOf = {
  lost_landmark: 'lost',
  historic_hotel_apartments: 'hotels',
  social_nightlife: 'social',
  commercial_village: 'social',
  marina_waterfront: 'waterfront',
  aviation: 'waterfront',
  park_recreation: 'civic',
  civic_hospital: 'civic',
  gateway_bridge: 'civic',
}

// --- Photographs -------------------------------------------------------------------------------
const libraryImage = /^https:\/\/digitalcollections\.hcplc\.org\/iiif\/2\/p15391coll1:(\d+)\/full\/1200,\/0\/default\.jpg$/
const libraryRecord = /^https:\/\/digitalcollections\.hcplc\.org\/digital\/collection\/p15391coll1\/id\/(\d+)\/?$/
/** The library's own rendition of one item at a given width: the rule compile-catalog.mjs uses. */
const rendition = (item, width) => `https://digitalcollections.hcplc.org/iiif/2/p15391coll1:${item}/full/${width},/0/default.jpg`
const pictureHosts = /^(digitalcollections\.hcplc\.org|upload\.wikimedia\.org|thumb\.wikimedia\.org|digitalcommons\.usf\.edu|commons\.wikimedia\.org)$/
const pictureFile = /\.(jpe?g|png|webp)$/i

/** The licence a rights status stands for. A CC licence takes its version from the credit line. */
function licenceOf(status, credit, at) {
  if (status === 'public_domain') return { status, name: 'Public domain', href: '' }
  // Research cleared these for display with the credit and a link to the record, and no more.
  if (status === 'credited_link') return { status, name: 'Credit and link required', href: '' }
  const cc = credit.match(/CC (BY(?:-SA)?) (\d\.\d)/)
  assert.ok(cc, at + ' names no licence version in its credit')
  assert.equal(cc[1] === 'BY' ? 'cc_by' : 'cc_by_sa', status, at + ' credit and rights disagree')
  return { status, name: `CC ${cc[1]} ${cc[2]}`, href: `https://creativecommons.org/licenses/${cc[1].toLowerCase()}/${cc[2]}/` }
}
const stricter = (a, b) => {
  const rank = { public_domain: 0, cc_by: 1, cc_by_sa: 2, credited_link: 3 }
  return rank[a.status] >= rank[b.status] ? a : b
}

// The 93xx register: what it says about the same pictures, and the ones only it has.
const register = new Map(table(root + 'datasets/waterfront-landmarks/waterfront-media.csv').map((r) => [r.asset_id, r]))
const corrected = JSON.parse(readFileSync('data/tour/photo-corrections.json', 'utf8'))
/**
 * A row with its reviewed corrections. The day a photograph was taken comes from there where the register has
 * only a year, or the wrong one. Two Wikimedia photographs are credited to a "contributor", which names nobody,
 * and their licenses ask for the name: that comes from there, with the license where it is wrong too, or from 93xx.
 */
function mended(r) {
  const fix = corrected[r.asset_id] ?? {}
  if (fix.date) {
    assert.match(fix.date, /^\d{4}-\d\d-\d\d$/, r.asset_id + ' is corrected to something other than a day')
    r = { ...r, year: fix.date.slice(0, 4), taken: fix.date }
  }
  if (!/contributor/i.test(r.creator)) return r
  const { creator = register.get(r.asset_id)?.creator, rights = r.credit_line.match(/CC BY(?:-SA)? \d\.\d/)?.[0] } = fix
  assert.ok(creator && rights, r.asset_id + ' names nobody')
  return { ...r, creator, rights_status: rights.startsWith('CC BY-SA') ? 'cc_by_sa' : 'cc_by', credit_line: `${creator} / Wikimedia Commons (${rights}).` }
}

const rows = table(dir + 'landmarks-media.csv').map(mended)
assert.equal(rows.length, research.counts.verified_photos, 'The media list and the counts disagree')
assert.equal(rows.length, 45, 'Expected the 45 verified landmark photographs')
const photos = new Map()
for (const r of rows) {
  const at = r.asset_id
  assert.match(at, /^ast-9[35]\d\d$/, 'Bad asset id ' + at)
  assert.ok(!photos.has(at), at + ' is listed twice')
  assert.match(r.year, /^\d{4}$/, at + ' has no year')
  assert.ok(r.caption.trim().length > 12, at + ' has no caption')
  assert.ok(r.creator.trim().length > 2 && r.repository.trim().length > 2, at + ' has no creator or repository')
  assert.ok(r.credit_line.trim().length > 12, at + ' has no credit line')
  const licence = licenceOf(r.rights_status, r.credit_line, at)
  const image = safe(r.image_url, at)
  const source = safe(r.source_url, at)
  assert.match(new URL(image).hostname, pictureHosts, at + ' is served by an unknown host')
  const library = image.match(libraryImage)
  if (library) {
    // The picture is the library's rendition of the very item the record link names.
    assert.equal(source.match(libraryRecord)?.[1], library[1], at + ': the picture and its record are different items')
  } else assert.match(new URL(image).pathname, pictureFile, at + ' has no picture address')
  photos.set(at, {
    asset_id: at,
    year: Number(r.year),
    date: r.taken ? dateLabel(r.taken) : r.year,
    sort: r.taken ?? r.year,
    caption: r.caption.trim(),
    creator: r.creator.trim(),
    repository: r.repository.trim(),
    rights_status: licence.status,
    licence: { name: licence.name, href: licence.href },
    credit_line: r.credit_line.trim(),
    image_url: cut(image, 1200),
    thumb_url: library ? rendition(library[1], 480) : cut(image, 480),
    source_url: source,
    batch: '95xx',
  })
}

const waterfrontRights = { public_domain: 'public_domain', cc_by_3_0: 'cc_by', cc_by_sa_3_0: 'cc_by_sa', cc_by_sa_4_0: 'cc_by_sa' }
/** Every 93xx photograph of a waterfront landmark or its framing places, by asset. */
const earlier = new Map([...waterfront.landmarks, ...waterfront.framing].flatMap((l) => l.media.map((p) => [p.asset_id, p])))
/** Conflicts between the two batches over one picture, kept for the record and the documentation. */
export const conflicts = []
function merged(id, at) {
  const later = photos.get(id)
  const before = earlier.get(id)
  assert.ok(later || before, `${id} of ${at} is not a verified photograph`)
  if (!before) return later
  const row = register.get(id)
  assert.ok(row, id + ' is not in the 93xx register')
  const old = { status: waterfrontRights[row.rights_status], name: before.licence.name, href: before.licence.href }
  assert.ok(old.status, id + ' has an unknown 93xx rights status')
  // The library's own catalogue title is kept as the caption: 95xx paraphrases it.
  const title = before.title
  if (!later)
    return {
      asset_id: id,
      year: before.year,
      date: before.date,
      sort: before.sort,
      caption: title,
      creator: row.creator.trim(),
      repository: row.repository.trim(),
      rights_status: old.status,
      licence: { name: old.name, href: old.href },
      credit_line: before.credit,
      image_url: before.image,
      // The register has the address as research verified it; `before` may hold one cut for a page.
      thumb_url: before.preview === 'verified' ? cut(row.image_url, 480) : before.image,
      source_url: before.href,
      batch: '93xx',
    }
  assert.equal(later.source_url.replace(/\/$/, ''), before.href.replace(/\/$/, ''), id + ' is a different record in each batch')
  const licence = stricter({ ...later.licence, status: later.rights_status }, old)
  if ((licence.status !== old.status || licence.status !== later.rights_status) && !conflicts.some((c) => c.asset_id === id))
    conflicts.push({ asset_id: id, kind: 'rights', kept: licence.status, other: licence.status === old.status ? later.rights_status : old.status })
  return {
    ...later,
    caption: title,
    date: before.date,
    sort: before.sort,
    rights_status: licence.status,
    licence: { name: licence.name, href: licence.href },
    batch: '93xx+95xx',
  }
}

// --- Sources -----------------------------------------------------------------------------------
const cited = new Map()
for (const s of catalog) if (!cited.has(s.id)) cited.set(s.id, s)
const sourcesOf = (ids, at) =>
  ids.map((id) => {
    const s = cited.get(id)
    assert.ok(s, `No source ${id} for ${at}`)
    const own = /github\.com/.test(s.url ?? '')
    return {
      id,
      title: s.title.replace(/\s*\((?:data|public)\/[^)]*\)/, ''),
      publisher: s.publisher ?? s.repository ?? '',
      date: s.date_published ?? null,
      url: own || !s.url ? null : safe(s.url, id),
    }
  })

// --- The landmarks -----------------------------------------------------------------------------
const L = research.landmarks
assert.equal(L.length, 24, 'Expected 24 landmarks')
assert.equal(L.length, research.counts.total_landmarks)
assert.equal(new Set(L.map((l) => l.slug)).size, 24, 'A slug is repeated')
assert.equal(new Set(L.map((l) => l.id)).size, 24, 'An id is repeated')
const pins = new Map(geojson.features.map((f) => [f.properties.slug, f]))
assert.equal(pins.size, 24, 'The GeoJSON and the list disagree')
const statuses = ['standing', 'transformed', 'demolished']
const precisionSpan = { parcel_centroid: 260, block_approximate: 320, basin_centroid: 420, bridge_midpoint: 560, osm_feature_centroid: 320, faa_arp: 900 }

const byWaterfront = new Map(waterfront.landmarks.map((w) => [w.id, w]))
const byFraming = new Map(waterfront.framing.map((f) => [f.id, f]))
const extraMedia = new Map()
for (const [framing, lm] of Object.entries(framingOf)) {
  const f = byFraming.get(framing)
  assert.ok(f, 'No framing place ' + framing)
  extraMedia.set(lm, [...(extraMedia.get(lm) ?? []), ...f.media.map((p) => p.asset_id)])
}

const compiled = L.map((l) => {
  const at = l.slug
  assert.match(l.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Bad slug ' + at)
  assert.ok(statuses.includes(l.status), at + ' has an unknown status')
  assert.ok(groupOf[l.category], at + ' has an unknown category ' + l.category)
  assert.ok(l.lon >= bounds.west && l.lon <= bounds.east && l.lat >= bounds.south && l.lat <= bounds.north, at + ' is off the island')
  const feature = pins.get(l.slug)
  assert.ok(feature, at + ' has no GeoJSON pin')
  assert.deepEqual(feature.geometry.coordinates, [l.lon, l.lat], at + ': the GeoJSON pin and the list disagree')
  if (l.status === 'demolished') assert.ok(l.year_demolished > l.year_built, at + ' has no demolition year after its building year')
  else assert.equal(l.year_demolished, null, at + ' is not demolished but has a demolition year')
  const point = [l.lon, l.lat]
  const [east, south] = local(point)
  const wf = waterfrontOf[l.id] ? byWaterfront.get(waterfrontOf[l.id]) : undefined
  if (waterfrontOf[l.id]) {
    assert.ok(wf, `No waterfront landmark ${waterfrontOf[l.id]} for ${at}`)
    // The two batches name the same place: they share a place record.
    assert.ok(wf.refs.some((r) => l.cross_ref_ids.includes(r)), `${at} and ${wf.id} share no place record`)
  }
  const ids = [...new Set([...l.media_ids, ...(wf?.media ?? []).map((p) => p.asset_id), ...(extraMedia.get(l.id) ?? [])])]
  const media = ids.map((id) => merged(id, at)).sort((a, b) => a.sort.localeCompare(b.sort) || a.asset_id.localeCompare(b.asset_id))
  const seen = new Set(media.map((p) => p.asset_id))
  const seenImages = new Set(media.map((p) => p.image_url.replace(/\?.*$/, '')))
  for (const extra of extraArchive.filter((p) => p.landmark_slugs.includes(l.slug))) {
    if (photos.has(extra.asset_id) || earlier.has(extra.asset_id)) continue
    if (seen.has(extra.asset_id) || seenImages.has(extra.image_url.replace(/\?.*$/, ''))) continue
    const status =
      extra.rights_status === 'credited_link'
        ? 'credited_link'
        : extra.licence.name.startsWith('CC BY-SA')
          ? 'cc_by_sa'
          : extra.licence.name.startsWith('CC BY')
            ? 'cc_by'
            : 'public_domain'
    media.push({
      asset_id: extra.asset_id,
      year: extra.year ?? 0,
      date: extra.year ? extra.date || String(extra.year) : extra.date ? extra.date + ' (catalog date)' : 'Date not given',
      sort: extra.year ? String(extra.year).padStart(4, '0') + '-' + (extra.date || '') : '9998',
      ...(extra.date_note && { date_note: extra.date_note }),
      caption: extra.title,
      creator: extra.creator || extra.repository,
      repository: extra.repository,
      rights_status: status,
      licence: extra.licence,
      credit_line: extra.credit_line,
      image_url: extra.image_url,
      thumb_url: extra.thumb_url,
      source_url: extra.source_url,
      batch: 'archive',
    })
    seen.add(extra.asset_id)
  }
  // The 93xx register keeps its own dates (see merged), so a correction to one of its pictures has to be put there too.
  for (const m of media)
    if (corrected[m.asset_id]?.date)
      assert.deepEqual([m.year, +m.sort.slice(0, 4)], Array(2).fill(corrected[m.asset_id].year), m.asset_id + ' does not have its corrected date in the panel of ' + at)
  media.sort((a, b) => a.sort.localeCompare(b.sort) || a.asset_id.localeCompare(b.asset_id))
  if (l.primary_photo_id) assert.ok(ids.includes(l.primary_photo_id), at + ': its lead photograph is not among its own')
  const lead = media.find((p) => p.asset_id === l.primary_photo_id) ?? media[0]
  const paragraphs = l.story_markdown.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
  assert.ok(paragraphs.length >= 1 && l.highlights.length >= 3, at + ' has no story or highlights')
  return {
    index: {
      id: l.id,
      slug: l.slug,
      name: l.name,
      short_label: l.short_label,
      category: l.category,
      group: groupOf[l.category],
      status: l.status,
      year_built: l.year_built,
      year_demolished: l.year_demolished,
      era_label: l.era_label,
      address: l.address,
      point,
      precision: l.location_precision,
      scene: { east: Math.round(east * 10) / 10, south: Math.round(south * 10) / 10 },
      // The five waterfront landmarks fly to their hand-set views (src/atlas/landmarks.ts). The
      // rest are framed from the south-south-east, at a span that suits how well the point is known.
      view: wf
        ? { preset: wf.id }
        : { at: [Math.round(east), Math.round(south)], span: precisionSpan[l.location_precision] ?? 300, bearing: 330, tilt: 55 },
      waterfront: wf?.id ?? null,
      hero_featured: l.hero_featured === true,
      pin_summary: l.pin_summary,
      cover: lead
        ? { asset_id: lead.asset_id, thumb_url: lead.thumb_url, image_url: lead.image_url, caption: lead.caption, year: lead.year, credit_line: lead.credit_line, source_url: lead.source_url }
        : null,
      media_count: media.length,
      // The site's own building records this landmark stands for, to link its place record.
      buildings: l.cross_ref_ids.filter((r) => /^bld-\d{4}$/.test(r)),
      nearest: [],
    },
    story: {
      slug: l.slug,
      paragraphs,
      highlights: l.highlights,
      lead: lead?.asset_id ?? null,
      media,
      sources: sourcesOf([...new Set([...l.source_ids, ...(wf?.sources ?? []).map((s) => s.id)])], at),
      // The verified waterfront record of PR #29: lidar and published figures, dates and cautions.
      record: wf ? { kind: wf.kind, summary: wf.summary, facts: wf.facts, milestones: wf.milestones, cautions: wf.cautions } : null,
    },
  }
})

// The three nearest landmarks of each, by great-circle distance.
for (const c of compiled) {
  c.index.nearest = compiled
    .filter((o) => o !== c)
    .map((o) => ({ o, d: haversine(c.index.point, o.index.point) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
    .map(({ o, d }) => ({ slug: o.index.slug, name: o.index.name, short_label: o.index.short_label, status: o.index.status, distance_m: Math.round(d), distance_mi: Math.round((d / 1609.344) * 100) / 100 }))
}

const index = compiled.map((c) => c.index)
const counts = {
  total: index.length,
  hero_featured: index.filter((l) => l.hero_featured).length,
  standing: index.filter((l) => l.status === 'standing').length,
  transformed: index.filter((l) => l.status === 'transformed').length,
  demolished: index.filter((l) => l.status === 'demolished').length,
}
assert.deepEqual(
  [counts.hero_featured, counts.standing, counts.transformed, counts.demolished],
  [research.counts.hero_featured, research.counts.standing, research.counts.transformed, research.counts.demolished],
  'The compiled counts disagree with research',
)
assert.equal(new Set(index.flatMap((l) => (l.waterfront ? [l.waterfront] : []))).size, 5, 'Each waterfront landmark is linked once')

// Every verified photograph of both batches is used.
const used = new Set(compiled.flatMap((c) => c.story.media.map((p) => p.asset_id)))
for (const id of photos.keys()) assert.ok(used.has(id), id + ' is not used')
for (const id of earlier.keys()) assert.ok(used.has(id), id + ' of 93xx is not used')
for (const c of compiled)
  for (const p of c.story.media) {
    assert.ok(p.credit_line && p.source_url, `${p.asset_id} of ${c.index.slug} has no credit or record`)
    assert.match(new URL(p.image_url).hostname, pictureHosts, p.asset_id)
  }

const stories = Object.fromEntries(compiled.map((c) => [c.index.slug, c.story]))
const record = { asOf: research.generated_on, batch: research.batch, counts, landmarks: index }
// Nothing private, no working reference and no stored picture may leave research/.
for (const serial of [JSON.stringify(record), JSON.stringify(stories)]) {
  assert.ok(!/"(cross_ref_ids|claim_ids|notes|verification|parcel_id|folio|owner|phone|email)"/.test(serial), 'A research working field reached the landmark record')
  assert.ok(!/\b(per|org|clm|cfl)-\d{4}\b/.test(serial), 'A research person, organisation, claim or conflict id reached the landmark record')
  assert.ok(!/AIza[\w-]{20,}|[?&]key=/.test(serial), 'An API key reached the landmark record')
  assert.ok(!/\.r2\.dev|cloudflarestorage|private bucket/i.test(serial), 'A private storage host reached the landmark record')
  assert.ok(!/"\/[^"]*\.(jpe?g|png|webp)"/i.test(serial), 'A local picture path reached the landmark record')
}

if (process.argv[1]?.endsWith('compile-landmark-catalog.mjs')) {
  writeFileSync(indexOut, JSON.stringify(record) + '\n')
  writeFileSync(storiesOut, JSON.stringify(stories) + '\n')
  console.log(
    `Landmark catalog compiled · ${counts.total} landmarks (${counts.standing} standing, ${counts.transformed} transformed, ${counts.demolished} demolished) · ${counts.hero_featured} featured · ${used.size} photographs · ${conflicts.length} rights conflicts kept at the stricter reading`,
  )
}
export default { record, stories }
