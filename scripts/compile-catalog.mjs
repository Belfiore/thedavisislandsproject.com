// Read-only publication boundary. Emit only reviewed fields and IDs, never raw intake data.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'

const text = (path) => readFileSync('research/' + path, 'utf8')
const read = (path) => JSON.parse(text(path))
const index = read('index.json')
const catalog = new Map()
const rows = (name) => {
  if (!catalog.has(name)) {
    const records = read(index.catalogs[name])
    for (const topic of ['auction', 'stories']) {
      const path = index.packages[topic].catalog + name + '.json'
      if (existsSync('research/' + path)) records.push(...read(path))
    }
    const otp = 'old-tampa-photos/catalog/' + name + '.json'
    if (existsSync('research/' + otp)) records.push(...read(otp))
    // Later research batches keep their own catalogs. Island Stories may cite them once
    // the claims are promoted below; research/ itself stays read-only.
    for (const extra of [
      'dp-davis-houses/catalog/',
      'architecture/catalog/',
      'landmarks/catalog/',
      'timeline/catalog/',
      'timeline-gaps-130xx/catalog/',
      'timeline-gaps-131xx/catalog/',
    ]) {
      const path = extra + name + '.json'
      if (existsSync('research/' + path)) records.push(...read(path))
    }
    catalog.set(name, records)
  }
  return catalog.get(name)
}
const lookup = (name, id) => {
  const found = rows(name).filter((row) => row.id === id)
  assert.equal(found.length, 1, 'Missing or duplicate ' + id)
  return found[0]
}
const labels = {
  verified_primary_fact: '',
  corroborated_fact: '',
  interpretation: 'Interpretation',
  estimate: 'Approximate',
  community_recollection: 'Recollection',
  unverified_assertion: 'Unverified',
  speculation: 'Unverified · Speculation',
  unknown: 'Unknown',
}
// Promotion is explicit. A newly added claim or asset cannot auto-publish.
const ids =
  `clm-0001 clm-0002 clm-0003 clm-0004 clm-0005 clm-0006 clm-0008 clm-0009 clm-0010 clm-0011
clm-0013 clm-0014 clm-0019 clm-0020 clm-0049 clm-0055
clm-0069 clm-0070 clm-0071 clm-0072 clm-0073 clm-0074 clm-0075 clm-0088
clm-0098 clm-0099 clm-0100 clm-0101 clm-0102 clm-0103 clm-0104 clm-0105
clm-0106 clm-0107 clm-0108 clm-0109
clm-0017 clm-0023 clm-0131 clm-0137
clm-1228 clm-1233 clm-1246 clm-1256 clm-1257 clm-1258 clm-1261 clm-1262 clm-1285
clm-2201 clm-2211 clm-2228 clm-2230 clm-2231 clm-2235 clm-2236 clm-2237 clm-2243
clm-2254 clm-2266 clm-8271 clm-8272 clm-8273 clm-8274 clm-8275 clm-8276 clm-2267 clm-2268 clm-2271 clm-2272 clm-2273 clm-2274
clm-8201 clm-8202 clm-8203 clm-8204 clm-8205 clm-8206 clm-8207 clm-8208 clm-8209 clm-8210
clm-8211 clm-8213 clm-8214 clm-8215 clm-8216 clm-8217 clm-8218 clm-8219 clm-8220
clm-8221 clm-8222 clm-8223 clm-8224 clm-8225 clm-8226 clm-8227 clm-8228 clm-8229 clm-8230 clm-8231
clm-8241 clm-8242 clm-8243 clm-8244 clm-8245 clm-8246 clm-8247 clm-8248 clm-8249 clm-8250 clm-8251 clm-8252 clm-8253 clm-8254
clm-8261 clm-8262 clm-8263 clm-8264 clm-8265 clm-8266 clm-8267 clm-8268 clm-8269
clm-8281 clm-8282 clm-8283 clm-8284 clm-8285 clm-8286 clm-8287 clm-8288 clm-8289
clm-8290 clm-8291 clm-8292 clm-8293 clm-8294 clm-8295 clm-8296 clm-8297 clm-8298 clm-8299
clm-8300 clm-8301 clm-8302 clm-8303 clm-8304 clm-8305
clm-11035 clm-11036 clm-11037 clm-11038 clm-11039 clm-11040 clm-11041 clm-11042
clm-0060 clm-0077 clm-0089
clm-1221 clm-1222 clm-1242 clm-1243 clm-1247 clm-1248 clm-1251 clm-1252 clm-1253 clm-1254
clm-1259 clm-1260 clm-1263 clm-1266 clm-1270 clm-1274 clm-1275 clm-1276 clm-1277
clm-1278 clm-1279 clm-1280 clm-1281 clm-1284
clm-3201 clm-3202 clm-3203 clm-3204 clm-3205 clm-3206 clm-3207 clm-3208 clm-3209
clm-3210 clm-3211 clm-3212 clm-3213 clm-3214 clm-3215 clm-3216 clm-3217 clm-3218
clm-4249 clm-9512
clm-9401 clm-9402 clm-9403 clm-9405 clm-9406 clm-9407 clm-9408 clm-9409 clm-9410
clm-9411 clm-9412 clm-9413 clm-9414 clm-9415 clm-9416 clm-9417 clm-9418 clm-9419 clm-9420
clm-13003 clm-13012 clm-13106 clm-13107 clm-13109`.split(/\s+/)
const claims = ids.map((id) => {
  const {
    subject,
    value,
    start,
    end,
    precision,
    evidence_class,
    source_refs,
    conflict_refs,
    citation,
  } = lookup('claims', id)
  assert.ok(source_refs.length && value?.trim() && Object.hasOwn(labels, evidence_class), id)
  const eventIds = rows('events')
    .filter((e) => (e.claim_refs ?? []).includes(id))
    .map((e) => e.id)
  return {
    id,
    subject,
    value,
    start,
    end,
    precision,
    evidence_class,
    label: labels[evidence_class],
    source_refs,
    conflict_refs: conflict_refs ?? [],
    assetIds: (citation ?? '').match(/ast-\d+/g) ?? [],
    eventIds,
  }
})
const register = text('reports/conflicts.md')
function dispute(id) {
  const section = register.split('## ' + id + ' ')[1]?.split('\n## ')[0]
  assert.ok(section, id)
  const members =
    (section.match(/^- Claims: (.*)$/m) ?? section.match(/^- \*\*Claims:\*\* (.*)$/m) ?? section.match(/^\*\*Claims:\*\* (.*)$/m))?.[1].match(
      /clm-\d+/g,
    ) ?? []
  for (const member of members) assert.ok(ids.includes(member), 'Unreviewed alternative ' + member)
  return { id, members, section }
}
// Check both directions. A new register entry can precede a claim update.
for (const section of register.split(/^## /m).slice(1)) {
  const conflictId = section.match(/^cfl-\d+/)?.[0]
  const members =
    (section.match(/^- Claims: (.*)$/m) ?? section.match(/^- \*\*Claims:\*\* (.*)$/m) ?? section.match(/^\*\*Claims:\*\* (.*)$/m))?.[1].match(
      /clm-\d+/g,
    ) ?? []
  for (const c of claims) {
    if (members.includes(c.id))
      assert.ok(c.conflict_refs.includes(conflictId), 'Review ' + c.id + ' against ' + conflictId)
    if (c.conflict_refs.includes(conflictId))
      assert.ok(members.includes(c.id), 'Missing register entry ' + c.id)
  }
}
const conflicts = [...new Set(claims.flatMap((c) => c.conflict_refs))].map((id) => {
  const { members, section } = dispute(id)
  // One register entry cites a second account in the citation instead of a second claim.
  let alternative = ''
  if (id === 'cfl-0014') {
    const excerpt = section.match(/Covington: opened \d{4}/)?.[0]
    assert.ok(excerpt)
    alternative = excerpt
  }
  // The register keeps the 1966 demolition beside a 1973 photograph; only one side is a claim.
  if (id === 'cfl-1311') {
    const excerpt = section.match(/demolished in 1966/)?.[0]
    assert.ok(excerpt)
    alternative = excerpt
  }
  assert.ok(
    members.length > 1 || alternative || id === 'cfl-0021',
    'Missing opposing evidence ' + id,
  )
  return { id, members, alternative }
})
// The alternate address is a catalog caption, not a verified observation.
const addressEntry = dispute('cfl-0020')
const other = lookup('assets', 'ast-0046')
assert.ok(
  addressEntry.section.includes(other.id) &&
    other.rights_status === 'public_domain' &&
    other.url.startsWith('https://digitalcollections.hcplc.org/'),
)
const addressCaption = {
  conflictId: addressEntry.id,
  assetId: other.id,
  url: other.url,
  title: other.title,
  date: other.date_as_cataloged,
  sources: other.source_refs,
}
const sourceIds = new Set([
  ...claims.flatMap((c) => c.source_refs),
  ...addressCaption.sources,
  'src-0017',
  'src-0001',
])
const sources = [...sourceIds].map((id) => {
  const { title, url, repository, creator, date_published } = lookup('sources', id)
  assert.ok(title && (url || repository), id)
  if (url) {
    assert.match(url, /^https:\/\//)
    const target = new URL(url)
    assert.ok(
      !target.username &&
        !target.password &&
        !/\.r2\.(dev|cloudflarestorage\.com)$/i.test(target.hostname),
      id,
    )
    assert.doesNotMatch(url, /davis-islands-research|[?&](?:token|x-amz-signature)=/i)
  }
  return {
    id,
    title,
    href: url || '/sources#' + id,
    creator: creator ?? '',
    repository: repository ?? '',
    date: date_published ?? '',
  }
})
// Local story previews have separate credits from the library’s IIIF collection.
const storyMedia = [
  ['ast-8281', 'clm-8281'],
  ['ast-8282', 'clm-8282'],
  ['ast-8283', 'clm-8283'],
  ['ast-8261', 'clm-8261'],
  ['ast-8262', 'clm-8262'],
  ['ast-8241', 'clm-8241'],
  ['ast-8242', 'clm-8242'],
  ['ast-8243', 'clm-8243'],
  ['ast-8244', 'clm-8244'],
  ['ast-8218', 'clm-8228'],
  ['ast-8220', 'clm-8229'],
  ['ast-8221', 'clm-8230'],
  ['ast-8215', 'clm-8231'],
  ['ast-8214', 'clm-8211'],
  ['ast-8216', 'clm-8226'],
  ['ast-3240', 'clm-3201'],
].map(([id, claimId]) => {
  const a = lookup('assets', id)
  const [sourceId] = a.source_refs
  const attributed = a.rights_status === 'CC BY 3.0'
  if (attributed) {
    assert.equal(a.license_url, 'https://creativecommons.org/licenses/by/3.0/', id)
    assert.equal(a.original_title, lookup('sources', sourceId).title, id)
  } else assert.equal(a.rights_status, 'public_domain', id)
  // The 1938 Village crop is public domain in research, with the published JPEG under public/.
  const published =
    id === 'ast-3240'
      ? {
          path: 'public/stories/village/1938-village.jpg',
          sha256: createHash('sha256').update(readFileSync('public/stories/village/1938-village.jpg')).digest('hex'),
          width: 900,
          height: 900,
          description: a.notes || a.title,
          credit: a.rights_statement,
        }
      : null
  assert.ok(a.rights_statement && a.title && (published || (a.description && a.credit)), id)
  assert.ok(claims.find((c) => c.id === claimId)?.source_refs.includes(sourceId), id)
  assert.equal(sources.find((s) => s.id === sourceId)?.href, a.url, id)
  const { path, sha256 } = published ?? a.local_copy
  assert.match(path, /^public\/stories\/(?:majestic|coliseum|swim|airport|village)\/[a-z0-9-]+\.jpg$/)
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), sha256, id)
  const [width, height] = published ? [published.width, published.height] : a.image_dimensions_px
  return {
    id,
    claimId,
    sourceId,
    license: attributed
      ? { title: a.original_title, href: a.license_url, name: a.rights_status }
      : null,
    image: path.slice('public'.length),
    width,
    height,
    title: a.title,
    alt: published ? published.description : a.description,
    credit: published ? published.credit : a.credit,
  }
})
const assetSelection = [
  ['ast-2212', 'D. P. Davis', 'clm-8214'],
  ['ast-2204', 'Land sales', 'clm-2211'],
  ['ast-0019', 'From the air', 'clm-0108'],
  ['ast-0030', 'From the air', 'clm-0107'],
  ['ast-0033', 'From the air', 'clm-0108'],
  ['ast-0036', 'Hotels', 'clm-0099'],
  ['ast-0037', 'The Village', 'clm-0100'],
  ['ast-0038', 'The Village', 'clm-0100'],
  ['ast-0040', 'The Village', 'clm-0101'],
  ['ast-0041', 'The Village', 'clm-0101'],
  ['ast-0043', 'Hotels', 'clm-0106'],
  ['ast-0044', 'Hotels', 'clm-0106'],
  ['ast-0045', 'Hotels', 'clm-0104'],
  ['ast-0049', 'The Village', 'clm-0105'],
]
const assets = assetSelection
  .map(([assetId, collection, claimId]) => {
    const a = lookup('assets', assetId)
    const match = a.url.match(
      /^https:\/\/digitalcollections\.hcplc\.org\/digital\/collection\/(p15391coll1)\/id\/(\d+)$/,
    )
    const print = a.repository_identifier.match(/id (\d+); (PA \d+); negative (\w+)/)
    const credit = 'Courtesy, Tampa-Hillsborough County Public Library System'
    assert.ok(
      a.asset_type === 'photograph' &&
        a.rights_status === 'public_domain' &&
        a.rights_statement.includes(credit),
      assetId,
    )
    assert.ok(match && print && print[1] === match[2] && a.date_as_cataloged && a.title, assetId)
    assert.ok(
      a.source_refs.length &&
        a.source_refs.every((id) => sourceIds.has(id)) &&
        ids.includes(claimId),
      assetId,
    )
    return {
      assetId,
      claimId,
      collection,
      id: Number(match[2]),
      print: print[2],
      negative: print[3],
      title: a.title,
      date: a.date_as_cataloged,
      url: a.url,
      credit,
      rights: a.rights_status,
      sources: a.source_refs,
      image: new URL('/iiif/2/' + match[1] + ':' + match[2] + '/full/full/0/default.jpg', a.url)
        .href,
    }
  })
  .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
const buildings = [
  'bld-0005',
  'bld-0007',
  'bld-0010',
  'bld-0012',
  'bld-0014',
  'bld-0015',
  'bld-0016',
].map((id) => {
  const { name, place_refs } = lookup('buildings', id)
  return { id, name, place_refs }
})
const units = ['unt-0001', 'unt-0002'].map((id) => {
  const { building_ref, floor, addresses, boundaries_known, unit_count, source_refs } = lookup(
    'commercial_units',
    id,
  )
  assert.ok(
    !boundaries_known && source_refs.length && source_refs.every((id) => sourceIds.has(id)),
    id,
  )
  return { id, building_ref, floor, addresses, unit_count, boundaries_known, source_refs }
})
const occupancies = ['occ-0001', 'occ-0002', 'occ-0003', 'occ-0004', 'occ-0005'].map((id) => {
  const o = lookup('occupancies', id)
  const b = lookup('businesses', o.business_ref)
  const building = buildings.find((x) => x.id === o.building_ref)
  assert.equal(o.claim_refs.length, 1, 'Review occupancy claim links for ' + id)
  const claim = claims.find((c) => c.id === o.claim_refs[0])
  assert.ok(
    building && claim && claim.subject === b.id && claim.evidence_class === o.evidence_class,
    id,
  )
  assert.ok(
    !o.unit_ref || units.some((u) => u.id === o.unit_ref && u.building_ref === building.id),
    id,
  )
  // An undated statement has no observation year, even when the raw row has a placeholder.
  const observations = o.observations.map((obs) => {
    assert.ok(claim.source_refs.includes(obs.source_ref), id)
    if (obs.asset_ref)
      assert.ok(
        assets.some((a) => a.assetId === obs.asset_ref && a.date === obs.date),
        id,
      )
    return {
      date: o.precision === 'unknown' || !o.first_observed ? null : obs.date,
      assetId: obs.asset_ref,
      sourceId: obs.source_ref,
    }
  })
  return {
    id,
    businessId: b.id,
    name: b.name,
    buildingId: building.id,
    unitId: o.unit_ref,
    claimId: claim.id,
    address: o.address_as_recorded,
    precision: o.precision,
    observations,
  }
})
const fit = read('geography/georeferencing/young-1927/fit.json')
const plan = read('geography/plans/young-1927-plan-outline.geojson').features[0]
const traces = read('geography/predevelopment/natural-islands.geojson').features
const layers = [...traces, plan].map(({ geometry, properties: p }) => {
  assert.equal(geometry.type, 'Polygon')
  assert.ok(geometry.coordinates.length === 1 && p.source_refs.every((id) => sourceIds.has(id)))
  return {
    id: p.feature_id,
    placeId: p.place_ref,
    start: +p.depicted_start,
    end: +p.depicted_end_exclusive,
    points: geometry.coordinates[0],
    uncertainty: p.positional_uncertainty_m,
    sources: p.source_refs,
    assetId: p.asset_ref ?? null,
    kind: p.evidence_class,
  }
})
const spatial = {
  layers,
  rms: +fit.rms_trim70_m.toFixed(1),
  allRms: +fit.rms_all_m.toFixed(1),
  pixels: fit.source_image_px,
}
const output = {
  storyMedia,
  catalog: { claims, conflicts, sources, assets, buildings, units, occupancies, addressCaption },
  spatial,
}
for (const [name, object] of Object.entries(output)) {
  const file = 'src/content/' + name + '.generated.json'
  const json = JSON.stringify(object) + '\n'
  if (!existsSync(file) || readFileSync(file, 'utf8') !== json) writeFileSync(file, json)
}
console.log(
  'Catalog checked · ' +
    claims.length +
    ' claims · ' +
    assets.length +
    ' linked photographs · ' +
    occupancies.length +
    ' occupancies',
)
