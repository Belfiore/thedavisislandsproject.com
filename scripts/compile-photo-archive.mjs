// Publication boundary for the expanded photo archive. Reads every research catalog and
// projects only rights-cleared photographs the site may show from the repository's own address.
// Nothing is copied into public/ or Git. Link-only, candidate, unsettled, Google and
// non-commercial items stay out.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { strict as assert } from 'node:assert'
import { cut, fileOf } from './wikimedia.mjs'

const root = process.env.RESEARCH_ROOT ?? 'research/'
const out = process.env.PHOTO_ARCHIVE_OUT ?? 'src/content/photo-archive.generated.json'

const json = (path) => JSON.parse(readFileSync(path, 'utf8'))

function catalogs() {
  const found = []
  const walk = (dir) => {
    for (const name of readdirSync(dir, { withFileTypes: true })) {
      const path = dir + '/' + name.name
      if (name.isDirectory()) walk(path)
      else if (name.name === 'assets.json' && path.includes('/catalog/')) found.push(path)
    }
  }
  walk(root.replace(/\/$/, ''))
  return found.sort()
}

const cleared = (status) => {
  const s = String(status ?? '')
  if (!s) return false
  if (/NC|ND|link only|in_copyright|copyright Google|Google ToS|unknown|unsettled|not_stated|not_checked|candidate|undetermined|restricted/i.test(s))
    return false
  return (
    s === 'public_domain' ||
    s === 'public_domain (NoC-US)' ||
    s === 'NoC-US' ||
    s === 'credited_link' ||
    s === 'cc0' ||
    s === 'CC0' ||
    s === 'no_known_copyright_restrictions' ||
    s === 'cc_by' ||
    s === 'cc_by_sa' ||
    /^cc_by(_sa)?_\d_\d$/.test(s) ||
    /^CC BY(?:-SA)? \d\.\d$/.test(s)
  )
}

function safe(url, at) {
  if (!url) return null
  assert.match(url, /^https:\/\//, 'Not an https address at ' + at)
  const target = new URL(url)
  assert.ok(!target.username && !target.password, 'Credentials in an address at ' + at)
  assert.ok(!/\.r2\.(dev|cloudflarestorage\.com)$/i.test(target.hostname), 'Private storage host at ' + at)
  assert.ok(!/davis-islands-research|[?&](?:key|token|signature|x-amz-signature|AWSAccessKeyId)=/i.test(url), 'A key or signature at ' + at)
  assert.ok(!/squarespace|oldtampaphotos|maps\.googleapis\.com\/maps\/api\/streetview/i.test(url), 'A banned host at ' + at)
  return url
}

const hcplc = /digitalcollections\.hcplc\.org\/digital\/collection\/p15391coll1\/id\/(\d+)/
const usfItem = /^https:\/\/digitalcommons\.usf\.edu\/([^/]+)\/(\d+)\/?$/
const wikiFile = /^https:\/\/commons\.wikimedia\.org\/wiki\/File:(.+)$/

function pictureOf(asset) {
  const given = asset.image_url || asset.preview_url || ''
  if (given && /\.(jpe?g|png|webp)(\?|$)/i.test(given.split('?')[0])) return given
  if (given && /\/iiif\//.test(given)) return given
  const url = asset.url || ''
  const library = url.match(hcplc)
  if (library) return `https://digitalcollections.hcplc.org/iiif/2/p15391coll1:${library[1]}/full/1200,/0/default.jpg`
  const usf = url.match(usfItem)
  if (usf) return resolveUsf(url)
  const wiki = url.match(wikiFile)
  if (wiki) return `https://commons.wikimedia.org/wiki/Special:FilePath/${wiki[1]}?width=1200`
  return null
}

const usfCache = new Map()
/** USF item pages often serve the preview from a different context id than the record URL. */
function resolveUsf(page) {
  if (usfCache.has(page)) return usfCache.get(page)
  const constructed = page.replace(/\/?$/, '/') + 'preview.jpg'
  let chosen = constructed
  try {
    const html = execFileSync('curl', ['-sL', '-A', 'Mozilla/5.0', '--max-time', '20', page], { encoding: 'utf8' })
    const found = html.match(/https:\/\/digitalcommons\.usf\.edu\/[^"' ]+\/preview\.jpg/)
    if (found) chosen = found[0]
  } catch {
    chosen = constructed
  }
  usfCache.set(page, chosen)
  return chosen
}

function thumbOf(image) {
  const library = image.match(/p15391coll1:(\d+)/)
  if (library) return `https://digitalcollections.hcplc.org/iiif/2/p15391coll1:${library[1]}/full/480,/0/default.jpg`
  return image.replace(/\?width=1200$/, '?width=480')
}

const subjects = [
  ['The Coliseum', /coliseum|coliseum lanes|beecroft/i],
  ['Country Club', /country club|golf course|islands restaurant|copacabana|bosphor/i],
  ['The Village', /east davis|bay isle|village|hardware|pharmacy|super ?market|fountain square/i],
  ['Hotels', /mirasol|palmerin|davis arms|hotel|motor hotel|biscayne/i],
  ['Apartments', /palace of florence|venetian|spanish apartment|villa de leon|flora-?dora|boulevard apartment|suncoast ritz/i],
  ['The pool', /swimming pool|roy jenkins|roman pool/i],
  ['Hospital', /tampa general|municipal hospital|gordon keller|city hospital/i],
  ['Airport', /peter o\.? knight|airport|seaplane/i],
  ['Yacht basin', /yacht|marjorie park|seaplane basin/i],
  ['Bridges', /bridge|bayshore/i],
  ['Houses', /residence|house|home of|aegean|adriatic|baltic|blanca|west davis/i],
  ['Parks and shores', /park|beach|seawall|tennis|garden club/i],
  ['From the air', /aerial|from the air|bird.?s.?eye|aeroplane view/i],
  ['Before construction', /before construction|before development|big island|little grassy|board of trade|kiwanis/i],
  ['Land sales', /d\. ?p\. davis properties|franklin|sales office|pokanoket|administration building/i],
]

function subjectOf(title) {
  for (const [name, test] of subjects) if (test.test(title)) return name
  return 'Davis Islands'
}

const landmarks = [
  ['davis-islands-coliseum', /coliseum/i],
  ['davis-islands-country-club', /country club|golf course|islands restaurant|bosphor/i],
  ['the-village-east-davis-blvd', /east davis|bay isle|hardware|pharmacy|super ?market/i],
  ['hotel-mirasol', /mirasol/i],
  ['palmerin-hotel', /palmerin|motor hotel/i],
  ['palace-of-florence', /palace of florence/i],
  ['davis-arms-hotel', /davis arms/i],
  ['venetian-apartments', /venetian apartment/i],
  ['spanish-apartments', /spanish apartment|villa de leon/i],
  ['roy-jenkins-pool', /swimming pool|roy jenkins/i],
  ['tampa-general-hospital', /tampa general|municipal hospital|gordon keller|city hospital/i],
  ['peter-o-knight-airport', /peter o\.? knight|airport/i],
  ['davis-island-yacht-club', /yacht club/i],
  ['marjorie-park-marina', /marjorie park|yacht basin/i],
  ['davis-islands-bridges', /davis islands bridge|temporary wooden bridge/i],
  ['sandra-freedman-tennis-complex', /tennis club/i],
  ['davis-islands-garden-club', /garden club/i],
  ['tampa-fire-station-17', /fire station/i],
  ['dp-davis-administration-building', /d\.? ?p\.? davis properties administration|administration building at 32 davis/i],
  ['merry-makers-club', /merry.?makers|merrymaker/i],
]

function landmarksOf(title) {
  return landmarks.filter(([, test]) => test.test(title)).map(([slug]) => slug)
}

function yearOf(date, assessment = '') {
  if (String(date ?? '') === '1900' || /placeholder/i.test(assessment)) return null
  const m = String(date ?? '').match(/(1[89]\d\d|20\d\d)/)
  return m ? Number(m[1]) : null
}

function licenceOf(status, statement) {
  if (status === 'public_domain' || status === 'public_domain (NoC-US)' || status === 'NoC-US' || status === 'no_known_copyright_restrictions')
    return { name: status === 'no_known_copyright_restrictions' ? 'No known copyright restrictions' : 'Public domain', href: '' }
  if (status === 'credited_link') return { name: 'Credit and link required', href: '' }
  if (status === 'cc0' || status === 'CC0') return { name: 'CC0', href: 'https://creativecommons.org/publicdomain/zero/1.0/' }
  const named = String(status).match(/CC BY(?:-SA)? \d\.\d/)
  if (named) {
    const cc = named[0].match(/CC (BY(?:-SA)?) (\d\.\d)/)
    return { name: named[0], href: `https://creativecommons.org/licenses/${cc[1].toLowerCase()}/${cc[2]}/` }
  }
  const coded = String(status).match(/^cc_(by(?:_sa)?)_(\d)_(\d)$/)
  if (coded) {
    const kind = coded[1].replace('_', '-').toUpperCase()
    return { name: `CC ${kind} ${coded[2]}.${coded[3]}`, href: `https://creativecommons.org/licenses/${coded[1].replace('_', '-')}/${coded[2]}.${coded[3]}/` }
  }
  if (status === 'cc_by' || status === 'cc_by_sa') {
    const fromStatement = String(statement ?? '').match(/CC (BY(?:-SA)?) (\d\.\d)/)
    if (fromStatement)
      return {
        name: `CC ${fromStatement[1]} ${fromStatement[2]}`,
        href: `https://creativecommons.org/licenses/${fromStatement[1].toLowerCase()}/${fromStatement[2]}/`,
      }
  }
  return { name: String(status).replaceAll('_', ' '), href: '' }
}

const pictureHosts = /^(digitalcollections\.hcplc\.org|digitalcommons\.usf\.edu|upload\.wikimedia\.org|thumb\.wikimedia\.org|commons\.wikimedia\.org)$/

const byKey = new Map()
for (const path of catalogs()) {
  for (const asset of json(path)) {
    if (asset.asset_type && asset.asset_type !== 'photograph') continue
    if (!cleared(asset.rights_status)) continue
    const image = pictureOf(asset)
    if (!image) continue
    let href
    try {
      href = safe(image, asset.id)
    } catch {
      continue
    }
    if (!pictureHosts.test(new URL(href).hostname)) continue
    const source = asset.url && /^https:\/\//.test(asset.url) ? asset.url : href
    try {
      safe(source, asset.id + ' source')
    } catch {
      continue
    }
    const library = (asset.url || '').match(hcplc)?.[1] || href.match(/p15391coll1:(\d+)/)?.[1]
    const usf = (asset.url || '').match(usfItem)
    const key = library ? 'hcplc:' + library : usf ? 'usf:' + usf[1] + '/' + usf[2] : fileOf(href) ?? href.replace(/\?.*$/, '')
    const title = String(asset.title ?? '').trim()
    if (title.length < 8) continue
    const rawCredit =
      asset.credit ||
      (/hcplc|Public Library/i.test(asset.repository ?? '')
        ? 'Courtesy, Tampa-Hillsborough County Public Library System'
        : /Gandy/i.test(asset.creator ?? '') || /Gandy/i.test(asset.repository ?? '')
          ? `${asset.creator || 'George Skip Gandy IV'}, University of South Florida Libraries`
          : asset.repository || '')
    const credit = String(rawCredit).replace(/\b(?:per|org|clm|cfl)-\d{4}\b/g, '').replace(/\s+/g, ' ').trim()
    if (String(credit).trim().length < 8) continue
    const row = {
      asset_id: asset.id,
      title,
      date: asset.date_as_cataloged ?? '',
      year: yearOf(asset.date_as_cataloged, asset.date_assessment),
      creator: asset.creator || '',
      repository: asset.repository || '',
      rights_status: asset.rights_status,
      licence: licenceOf(asset.rights_status, asset.rights_statement),
      credit_line: String(credit).trim(),
      image_url: cut(href, 1200),
      thumb_url: cut(thumbOf(href), 480),
      source_url: source,
      subject: subjectOf(title),
      landmark_slugs: landmarksOf(title),
      catalog: path.replace(root, ''),
    }
    const prev = byKey.get(key)
    if (!prev || (row.landmark_slugs.length > prev.landmark_slugs.length) || (row.creator && !prev.creator)) byKey.set(key, row)
  }
}

// Landmark and waterfront registers already carry verified picture addresses.
for (const file of [
  root + 'datasets/landmarks/landmarks-media.csv',
  root + 'datasets/waterfront-landmarks/waterfront-media.csv',
]) {
  if (!existsSync(file)) continue
  const parsed = []
  for (const line of readFileSync(file, 'utf8').trim().split(/\r?\n/)) {
    const cells = []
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
        cells.push(cell)
        cell = ''
      } else cell += ch
    }
    cells.push(cell)
    parsed.push(cells)
  }
  const [cols, ...lines] = parsed
  for (const cells of lines) {
    const row = Object.fromEntries(cols.map((h, i) => [h, cells[i] ?? '']))
    if (!row.asset_id) continue
    if (!cleared(row.rights_status)) continue
    const source = row.source_url || row.page_url
    const rawImage = row.image_url || ''
    const image =
      /\/iiif\//.test(rawImage) || /\.(jpe?g|png|webp)(\?|$)/i.test(rawImage)
        ? rawImage
        : pictureOf({ url: source || rawImage, image_url: rawImage })
    if (!image || !source) continue
    let href, record
    try {
      href = safe(image, row.asset_id)
      record = safe(source, row.asset_id)
    } catch {
      continue
    }
    const library = href.match(/p15391coll1:(\d+)/)?.[1] || record.match(hcplc)?.[1]
    const usf = record.match(usfItem)
    const key = library ? 'hcplc:' + library : usf ? 'usf:' + usf[1] + '/' + usf[2] : fileOf(href) ?? href.replace(/\?.*$/, '')
    const title = (row.caption || row.title || '').trim()
    const credit = (row.credit_line || row.credit || row.repository || '')
      .replace(/\b(?:per|org|clm|cfl)-\d{4}\b/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (title.length < 8 || credit.length < 8) continue
    // A Commons photograph that a catalog holds under the address that comes in any size stays as the
    // catalog has it, with the day it was taken. The register gives the photographer, and "Wikimedia
    // Commons contributor" names nobody.
    const held = byKey.get(key)
    if (held && /Special:FilePath/.test(held.image_url)) {
      if (row.creator && !/contributor/i.test(row.creator)) held.creator = row.creator
      continue
    }
    byKey.set(key, {
      asset_id: row.asset_id,
      title,
      date: row.year || row.date_as_cataloged || row.date || '',
      year: yearOf(row.year || row.date_as_cataloged || row.date),
      creator: row.creator || '',
      repository: row.repository || '',
      rights_status: row.rights_status,
      licence: licenceOf(row.rights_status, credit),
      credit_line: credit,
      image_url: cut(href, 1200),
      thumb_url: cut(thumbOf(href), 480),
      source_url: record,
      subject: subjectOf(title),
      landmark_slugs: landmarksOf(title),
      catalog: file.replace(root, ''),
    })
  }
}

const photos = [...byKey.values()]
assert.ok(photos.length > 80, 'Expected a large rights-cleared photograph set')
// Where research has the photographer, the license or the date wrong, and we know how: the same corrections as
// the tour. Where the library that holds the photograph gives another date, `listed` says so and the page prints it.
const corrected = json('data/tour/photo-corrections.json')
for (const [id, { creator, rights, date, year, listed }] of Object.entries(corrected)) {
  const p = photos.find((x) => x.asset_id === id)
  assert.ok(p, 'No photograph to correct for ' + id)
  if (date) {
    assert.ok(Number.isInteger(year), id + ' has a date and no year')
    Object.assign(p, { date, year, ...(listed && { date_note: listed }) })
  }
  if (!creator) continue
  assert.ok(rights && cleared(rights), 'No license to correct for ' + id)
  Object.assign(p, { creator, rights_status: rights, licence: licenceOf(rights), credit_line: p.credit_line.replace(/\s*\(CC [^)]*\)\.?$/, '') })
}
// By the date as it is written, but "About 1966" goes where 1966 does.
const place = (p) => String(corrected[p.asset_id]?.date && !/^\d{4}-/.test(p.date) ? p.year : p.date)
photos.sort((a, b) => place(a).localeCompare(place(b)) || a.asset_id.localeCompare(b.asset_id))
// A photograph listed twice has one page, whose way on to the next photograph leads back to itself.
for (const field of ['asset_id', 'source_url']) {
  const twice = photos.map((p) => p[field]).filter((v, i, all) => all.indexOf(v) !== i)
  assert.deepEqual(twice, [], 'In the archive twice, by ' + field)
}
for (const p of photos) {
  assert.ok(p.credit_line && p.source_url && p.image_url, p.asset_id)
  assert.match(new URL(p.image_url).hostname, pictureHosts, p.asset_id)
  // A Creative Commons license asks for the photographer's name.
  assert.ok(!p.licence.name.startsWith('CC BY') || (p.creator && !/contributor/i.test(p.creator)), p.asset_id + ' is ' + p.licence.name + ' and names nobody')
}

const record = {
  generated_on: '2026-12-23',
  counts: {
    total: photos.length,
    by_subject: Object.fromEntries(
      [...new Set(photos.map((p) => p.subject))].sort().map((s) => [s, photos.filter((p) => p.subject === s).length]),
    ),
  },
  photos,
}
writeFileSync(out, JSON.stringify(record) + '\n')
console.log('Photo archive compiled · ' + photos.length + ' rights-cleared photographs')
