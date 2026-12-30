import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import test from 'node:test'
import {
  exhibit,
  filterItems,
  groups,
  item,
  itemById,
  garageSign,
  itemHref,
  items,
  record,
  roofSign,
} from '../src/content/branding'
// @ts-expect-error: a plain ES module without types
import { caution, shortTitle, splitCopy } from '../scripts/compile-branding.mjs'

type Row = Record<string, string | boolean>
const research: Row[] = JSON.parse(
  readFileSync('research/datasets/branding/branding-ephemera.json', 'utf8'),
)
const raw = readFileSync('src/content/branding.generated.json', 'utf8')
const row = (id: string) => research.find((r) => r.asset_id === id)!

test('all 73 research items compile, each once', () => {
  assert.equal(research.length, 73)
  assert.equal(items.length, 73)
  assert.equal(record.counts.total, 73)
  assert.deepEqual(new Set(items.map((i) => i.id)), new Set(research.map((r) => r.asset_id)))
  assert.equal(new Set(items.map((i) => i.id)).size, 73)
  // The four pills partition the archive.
  assert.equal(
    groups.reduce((n, g) => n + g.count, 0),
    73,
  )
  assert.deepEqual(Object.fromEntries(groups.map((g) => [g.key, g.count])), {
    ads: 6,
    postcards: 48,
    street: 15,
    maps: 4,
  })
})

test('all 18 featured items are present and flagged', () => {
  const featured = research.filter((r) => r.featured === true).map((r) => r.asset_id as string)
  assert.equal(featured.length, 18)
  for (const id of featured) assert.equal(item(id).featured, true, id)
  assert.equal(items.filter((i) => i.featured).length, 18)
  assert.equal(filterItems({ group: '', query: '', featured: true }).length, 18)
})

test('every item carries its credit line, source address and rights status, word for word', () => {
  for (const i of items) {
    const r = row(i.id)
    assert.ok(i.credit_line, i.id)
    assert.equal(i.credit_line, r.credit_line, i.id)
    assert.match(i.source_url, /^https:\/\//, i.id)
    assert.equal(i.source_url, r.source_url, i.id)
    assert.ok(i.rights_status, i.id)
    assert.equal(i.rights_status, r.rights_status, i.id)
    assert.ok(i.rights_label, i.id)
  }
})

test('no private or working field crosses the publication boundary', () => {
  for (const field of [
    'notes',
    'existing_catalog_asset',
    'recorded_by',
    'recorded_on',
    'http_status',
    'tagline_or_copy',
    'color_and_type_notes',
  ])
    assert.doesNotMatch(raw, new RegExp(`"${field}"`), field)
  // Internal catalog cross-references and the researcher's name stay in research/.
  assert.doesNotMatch(raw, /Previously cataloged|Hattie/i)
  assert.doesNotMatch(raw, /AIza[\w-]{20,}|[?&]key=|\.r2\.dev|cloudflarestorage/i)
  const allowed = new Set([
    'id',
    'title',
    'short_title',
    'category',
    'category_label',
    'group',
    'era',
    'year',
    'date_label',
    'sort',
    'copy',
    'copy_source',
    'visual_notes',
    'type_notes',
    'creator',
    'repository',
    'rights_status',
    'rights_label',
    'display',
    'credit_line',
    'source_url',
    'image_url',
    'featured',
    'caution',
    'claims',
  ])
  for (const i of items)
    for (const key of Object.keys(i)) assert.ok(allowed.has(key), `${i.id}: ${key}`)
  for (const c of items.flatMap((i) => i.claims))
    assert.deepEqual(Object.keys(c).sort(), [
      'citation',
      'evidence',
      'evidence_label',
      'id',
      'value',
    ])
})

test('only cleared items are shown as pictures; the rest are link-only and never hotlinked', () => {
  const cleared = new Set(['public_domain', 'no_known_copyright_restrictions'])
  for (const i of items) {
    if (cleared.has(i.rights_status)) {
      assert.equal(i.display, 'image', i.id)
      assert.equal(i.image_url, row(i.id).image_url, i.id)
    } else {
      assert.equal(i.display, 'link_only', i.id)
      assert.equal(i.image_url, null, i.id)
      const address = row(i.id).image_url as string
      if (address) assert.ok(!raw.includes(address), 'Link-only image address published: ' + i.id)
    }
  }
  assert.equal(items.filter((i) => i.rights_status === 'public_domain').length, 66)
  assert.equal(record.counts.link_only, 5)
  assert.equal(item('ast-2220').display, 'link_only')
  assert.equal(
    item('ast-2220').source_url,
    'https://www.oldtampaphotos.com/davis-islands-sales-brochure-1924',
  )
})

test('no archival picture is copied into public/ or Git', () => {
  const pictures: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = dir + '/' + name
      if (statSync(path).isDirectory()) walk(path)
      else if (/branding|suniland|tichnor|ast-97/i.test(path)) pictures.push(path)
    }
  }
  if (existsSync('public')) walk('public')
  assert.deepEqual(pictures, [])
  const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n')
  assert.ok(
    !tracked.includes('src/content/branding.generated.json'),
    'The projection is regenerated, not committed',
  )
  assert.deepEqual(
    tracked.filter(
      (f) =>
        /\.(jpe?g|png|webp|tiff?)$/i.test(f) &&
        /brand|suniland|tichnor/i.test(f) &&
        !ownPictures.has(f),
    ),
    [],
  )
})

// The project's own pictures, which only share a word with the guard above: the island identity's
// PNG exports, the screenshots of pull request 42, and the screenshots of the homepage, Stories and
// branding pull request (pages as rendered; no archival file is copied). Each is named exactly, so
// a new file in the same folders is still caught until it is listed here.
const ownPictures = new Set([
  ...[
    'android-chrome-192x192',
    'android-chrome-512x512',
    'apple-touch-icon',
    'logo-header-compact-inverse',
    'logo-header-compact',
    'logo-header-inverse',
    'logo-header',
    'logo-stacked-inverse',
    'logo-stacked',
    'maskable-icon-512x512',
    'og-image-dark',
    'og-image',
    'social-avatar-light',
    'social-avatar',
    'symbol-inverse',
    'symbol',
  ].map((name) => `public/brand/${name}.png`),
  ...[
    'branding-1440',
    'explore-1440',
    'explore-390',
    'explore-full-1440',
    'header-1024',
    'header-1280',
    'header-768',
    'home-1440',
    'home-390',
    'houses-1440',
    'houses-390',
    'place-1440',
    'places-1440',
    'places-390',
  ].map((name) => `docs/pull-requests/island-brand-and-explore/${name}.jpg`),
  ...[
    'after-404-390',
    'after-branding-1440',
    'after-branding-390',
    'after-branding-roof-1440',
    'after-focus-card-1440',
    'after-focus-footer-1440',
    'after-focus-stories-button-1440',
    'after-focus-switch-390',
    'after-footer-1440',
    'after-footer-390',
    'after-home-1440-full',
    'after-home-390-full',
    'after-home-cards-390',
    'after-home-intro-cards-1440',
    'after-home-intro-cards-390',
    'after-identity-1440',
    'after-identity-390',
    'after-identity-origins-1440',
    'after-island-1440',
    'after-island-390',
    'after-nav-dropdown-1440',
    'after-nav-mobile-390',
    'after-residents-1440',
    'after-residents-390',
    'after-stories-1440',
    'after-stories-390',
    'before-branding-1440',
    'before-branding-390',
    'before-footer-1440',
    'before-footer-390',
    'before-home-1440',
    'before-home-390',
    'before-home-menu-390',
    'before-residents-1440',
    'before-residents-390',
    'before-stories-1440',
    'before-stories-390',
  ].map((name) => `docs/pull-requests/overnight-home-brand-stories/screenshots/${name}.jpg`),
])

test('the exhibit quotes only words research read on the item', () => {
  const said = (id: string) => `${row(id).tagline_or_copy} ${row(id).visual_notes}`
  assert.ok(exhibit.quotes.length >= 3 && exhibit.quotes.length <= 4)
  for (const q of exhibit.quotes) assert.ok(said(q.id).includes(q.text), q.text)
  for (const p of exhibit.panels) assert.ok(said(exhibit.dredge).includes(p), p)
  assert.ok(said(exhibit.dredge).includes(exhibit.dredge_caption))
  // Printed copy is published exactly as research recorded it, with how it was read split off.
  for (const i of items) {
    const original = row(i.id).tagline_or_copy as string
    if (!original) assert.equal(i.copy, null, i.id)
    else assert.equal(i.copy_source ? `${i.copy} (${i.copy_source})` : i.copy, original, i.id)
  }
  // The two slogans research could not verify are never quoted as copy.
  assert.doesNotMatch(raw, /Dream Islands Come True|Tampa’s Own Venice|Tampa's Own Venice/)
})

test('the chapters show the items the brief names, all of them cleared pictures', () => {
  assert.deepEqual(exhibit.hero, ['ast-9746', 'ast-9758'])
  assert.deepEqual(exhibit.ads, ['ast-9746', 'ast-9747', 'ast-9748', 'ast-9749', 'ast-9750'])
  assert.deepEqual(exhibit.street, ['ast-2202', 'ast-2206', 'ast-9752', 'ast-9754'])
  assert.deepEqual(exhibit.linen, ['ast-9758', 'ast-9759'])
  for (const id of [
    ...exhibit.hero,
    ...exhibit.ads,
    ...exhibit.street,
    ...exhibit.linen,
    exhibit.dredge,
    exhibit.rendering,
  ])
    assert.equal(item(id).display, 'image', id)
  for (const id of exhibit.ads) assert.equal(item(id).rights_status, 'public_domain', id)
})

test('the rooftop sign and the garage sign are cleared pictures with their library credit', () => {
  // The sign the project's lettering looks to: 502 South Franklin Street, by day, at dusk, and the
  // street corner. The garage sign is a different building and is shown only as street branding.
  assert.deepEqual(roofSign, { day: 'ast-2202', dusk: 'ast-2204', corner: 'ast-2203' })
  assert.equal(garageSign, 'ast-0049')
  for (const id of [roofSign.day, roofSign.dusk, roofSign.corner, garageSign]) {
    const it = item(id)
    assert.equal(it.display, 'image', id)
    assert.ok(it.image_url, id)
    assert.match(it.credit_line, /Tampa-Hillsborough County Public Library/, id)
  }
  assert.match(item(roofSign.day).title, /502 South Franklin/)
  assert.match(item(roofSign.dusk).title, /illuminated/i)
  assert.match(item(garageSign).title, /Garage/)
})

test('dates and titles are readable without overstating', () => {
  assert.equal(item('ast-9752').date_label, 'February 10, 1926')
  assert.equal(item('ast-9754').date_label, 'April 6, 1926')
  assert.equal(item('ast-2202').date_label, 'January 14, 1925')
  // The dataset has 1925. The library's record has the day.
  assert.equal(item('ast-9522').date_label, 'April 1, 1926')
  assert.equal(item('ast-9746').date_label, 'October 1924')
  // A catalog creation year research calls approximate is shown as a decade.
  assert.equal(item('ast-9703').date_label, 'c. 1920s')
  // A catalog date earlier than the islands' name is not relied on.
  assert.equal(item('ast-9736').date_label, 'Undated')
  assert.equal(item('ast-9736').year, null)
  assert.equal(shortTitle('Postcard: Davis Islands Bridge, Tampa'), 'Davis Islands Bridge, Tampa')
  assert.equal(
    shortTitle('D. P. Davis Properties office, 502 South Franklin Street (January 14, 1925)'),
    'D. P. Davis Properties office, 502 South Franklin Street',
  )
  assert.equal(item('ast-9749').short_title, 'Suniland advertisement, February 1925')
  // Items are in date order, undated last.
  const sorts = items.map((i) => i.sort)
  assert.deepEqual(
    sorts,
    [...sorts].sort((a, b) => a - b),
  )
  assert.equal(items.at(-1)!.date_label, 'Undated')
})

test('working notes become reader cautions, or nothing', () => {
  assert.equal(caution('Previously cataloged as ast-2213 (OCR only); page image now viewed.'), null)
  assert.match(
    caution(
      'Previously cataloged as ast-2214 (OCR only). Bird identification is visual interpretation.',
    ),
    /interpretation/,
  )
  assert.match(item('ast-9743').caution!, /not proof the pool was built as drawn/)
  assert.equal(item('ast-9715').caution, null)
  assert.deepEqual(splitCopy('"Aegean Ave., Davis Island in the Bay, Tampa" (caption)'), {
    copy: '"Aegean Ave., Davis Island in the Bay, Tampa"',
    copy_source: 'caption',
  })
})

test('the archive filter combines a pill, a search and the featured toggle', () => {
  assert.equal(filterItems({ group: 'ads', query: '', featured: false }).length, 6)
  assert.equal(filterItems({ group: 'maps', query: '', featured: false }).length, 4)
  assert.deepEqual(
    filterItems({ group: '', query: 'mirasol', featured: false })
      .map((i) => i.id)
      .sort(),
    ['ast-9722', 'ast-9723', 'ast-9734'],
  )
  const linen = filterItems({ group: '', query: 'tichnor linen', featured: false }).map((i) => i.id)
  for (const id of exhibit.linen) assert.ok(linen.includes(id), id)
  assert.equal(
    filterItems({ group: 'street', query: 'fountain', featured: true })
      .map((i) => i.id)
      .join(),
    'ast-9752',
  )
  assert.equal(filterItems({ group: '', query: 'zzzz', featured: false }).length, 0)
  assert.equal(itemHref('ast-9746'), '/branding?item=ast-9746')
  assert.equal(itemById('nope'), undefined)
  assert.equal(itemById(null), undefined)
})
