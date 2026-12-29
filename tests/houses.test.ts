import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  record,
  houses,
  documented,
  unverified,
  counts,
  timeline,
  houseBySlug,
  stateAt,
  tierBadge,
  storyOf,
  statusText,
  builderText,
  costText,
  filterHouses,
  readFilters,
  mapHref,
  sourceOf,
  conflictOf,
  TIER3_LABEL,
} from '../src/content/houses'
import { eventDate } from '../src/content/creation'
import { shownAs } from './support/commons'
// @ts-expect-error: a plain ES module without types
import { csv, haversine, slugOf, firstOwners } from '../scripts/compile-dp-davis-houses.mjs'
// @ts-expect-error: a plain ES module without types
import { eventDate as compilerEventDate } from '../scripts/dates.mjs'

const raw = readFileSync('src/content/dp-davis-houses-compiled.json', 'utf8')
const research = 'research/datasets/dp-davis-houses/'
const rows: Record<string, string>[] = csv(readFileSync(research + 'dp-davis-houses.csv', 'utf8'))
const mediaRows: Record<string, string>[] = csv(readFileSync(research + 'dp-davis-houses-media.csv', 'utf8'))

test('no private, owner or working field crosses the publication boundary', () => {
  for (const field of [
    'hcpa_folio',
    'folio',
    'status_basis',
    'first_owner_or_occupant',
    'owner',
    'mailing',
    'applicant',
    'notes',
    'http_status',
    'lat',
    'lon',
  ])
    assert.doesNotMatch(raw, new RegExp(`"${field}"`), field)
  // No county folio number, from any column.
  for (const r of rows) assert.ok(!raw.includes(r.hcpa_folio), 'Folio of ' + r.building_id)
  assert.doesNotMatch(raw, /\b19[45]\d{7}\b/)
  // One house's present owner has a records exemption. Nothing about it may be published.
  assert.doesNotMatch(raw, /confidential|redact/i)
  assert.doesNotMatch(raw, /AIza[\w-]{20,}|[?&]key=|\.r2\.dev|cloudflarestorage/i)
})

test('only first-generation owners are published, so no living owner is named', () => {
  for (const h of houses) {
    const source = rows.find((r) => r.building_id === h.id)!
    for (const owner of h.first_owners) {
      const first = Number(owner.match(/\b(19|20)\d\d\b/)?.[0] ?? 0)
      assert.ok(first <= 1935, `${h.id}: ${owner}`)
      assert.ok(source.first_owner_or_occupant.includes(owner), `${h.id}: ${owner} is not in research`)
    }
  }
  // Later owners in research are left behind.
  for (const later of ['Ralph Polk', 'Cody Fowler (attorney & civil rights', 'Frank Mandell', 'James A. Turner', 'Tennessee Corp', 'Frank & Stella Whealton'])
    assert.ok(!houses.some((h) => h.first_owners.some((o) => o.includes(later))), later)
  assert.deepEqual(firstOwners('A (1926-1930); B (1931); C (1946-1965); D family (from 1945)'), ['A (1926-1930)', 'B (1931)'])
  assert.deepEqual(firstOwners('Unknown (Polk directory / deed book lookup pending)'), [])
  for (const h of unverified) assert.deepEqual(h.first_owners, [], h.id)
})

test('every published picture was verified online, credited, and never copied into the repository', () => {
  const verified = new Map(mediaRows.map((m) => [m.asset_id, m]))
  const all = [...houses.flatMap((h) => h.media), ...record.streetMedia]
  assert.equal(houses.flatMap((h) => h.media).length, 25)
  for (const m of all) {
    const source = verified.get(m.asset_id)
    assert.ok(source, m.asset_id + ' is not in the research media list')
    assert.equal(source.http_status, '200', m.asset_id + ' was not verified')
    // An address research checked, or a cut of the same Wikimedia file. That of 36 Columbia Dr is 640 wide,
    // so 500 is the widest cut that is not the original.
    assert.equal(m.image_url, shownAs(source.image_url, m.asset_id === 'ast-9415' ? 500 : 1280), m.asset_id + ' has an address research did not check')
    assert.match(m.image_url, /^https:\/\/(digitalcollections\.hcplc\.org|thumb\.wikimedia\.org)\//)
    assert.match(m.page_url, /^https:\/\//)
    assert.ok(m.credit.includes(m.creator), m.asset_id)
    if (m.display_class === 'open') assert.ok(m.licence?.href.startsWith('https://creativecommons.org/'), m.asset_id)
    else assert.match(m.credit, /Courtesy, Tampa-Hillsborough County Public Library System/)
  }
  // Chronological on every house.
  for (const h of houses) assert.deepEqual(h.media.map((m) => m.year), [...h.media.map((m) => m.year)].sort((a, b) => a - b), h.id)
  const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' }).split('\n')
  for (const file of tracked.filter((f) => /\.(jpe?g|png|webp|gif|avif|tiff?)$/i.test(f)))
    for (const m of all) {
      assert.ok(!file.includes(m.asset_id), `${file} is a copy of ${m.asset_id}`)
      // A copy would have the file's own name, without the size before it.
      assert.ok(!file.toLowerCase().includes(m.image_url.split('/').pop()!.split('?')[0].replace(/^\d+px-/, '').toLowerCase()), file)
    }
})

test('only Tier 1 is ever a D. P. Davis house, and Tier 3 always carries its exact label', () => {
  assert.equal(TIER3_LABEL, 'Davis-era house')
  for (const h of houses) {
    const row = rows.find((r) => r.building_id === h.id)!
    assert.equal(h.dp_davis_documented, row.dp_davis_documented === 'yes', h.id)
    assert.equal(h.dp_davis_documented, h.tier === 1, h.id)
    if (h.tier !== 1) {
      assert.doesNotMatch(tierBadge(h), /D\. ?P\. Davis house/, h.id)
      assert.doesNotMatch(h.name, /^D\. ?P\. Davis/, h.id)
    }
    if (h.tier === 3) {
      assert.equal(tierBadge(h), TIER3_LABEL, h.id)
      // Research's own words stay in the record; the page says the same thing plainly.
      assert.match(h.summary, /not documented as a D\. P\. Davis house/, h.id)
      assert.match(storyOf(h), /^County records date this house to 192[456], .+ It is not counted as a D\. P\. Davis house\.$/, h.id)
    }
  }
  assert.equal(houses.filter((h) => h.tier === 1).length, 6)
  assert.equal(houses.filter((h) => h.tier === 2).length, 14)
  assert.equal(unverified.length, 32)
})

test('counts are kept strictly by tier', () => {
  assert.equal(counts.tier1.total, 6)
  assert.equal(counts.tier2.total, 14)
  assert.equal(counts.tier3.total, 32)
  assert.equal(counts.core.total, 20)
  // Tier 3 never adds to a Tier 1 or a core count.
  assert.equal(counts.tier1.total + counts.tier2.total, counts.core.total)
  assert.equal(counts.core.demolished_since_2015, 6)
  assert.equal(counts.core.standing, 12)
  assert.equal(counts.core.standing_altered, 1)
  assert.equal(counts.core.demolished_unconfirmed, 1)
  assert.deepEqual(counts.davis_homes.slugs.sort(), ['116-w-davis-blvd', '32-aegean-ave'])
  assert.deepEqual(counts.davis_homes.years, [2024, 2025])
  assert.equal(counts.local_landmarks, 0)
})

test('slugs, coordinates and nearest documented neighbours', () => {
  assert.equal(new Set(houses.map((h) => h.slug)).size, 52)
  assert.equal(slugOf('53 Aegean Ave (merged into 55 Aegean Ave)'), '53-aegean-ave')
  assert.equal(houseBySlug('116-w-davis-blvd')?.tier, 1)
  const geo = JSON.parse(readFileSync(research + 'dp-davis-houses.geojson', 'utf8'))
  for (const f of geo.features) {
    const h = houses.find((x) => x.id === f.properties.building_id)!
    assert.deepEqual(h.point, f.geometry.coordinates, h.id)
  }
  // The distance between two points 0.001 degrees of latitude apart is about 111 m.
  assert.ok(Math.abs(haversine([-82.458, 27.922], [-82.458, 27.923]) - 111.2) < 0.5)
  for (const h of houses) {
    assert.equal(h.neighbors.length, 3, h.id)
    assert.ok(!h.neighbors.some((n) => n.slug === h.slug), h.id)
    for (const n of h.neighbors) assert.ok(houseBySlug(n.slug)!.tier <= 2, `${h.id} → ${n.slug} is not documented`)
    const d = h.neighbors.map((n) => n.distance_m)
    assert.deepEqual(d, [...d].sort((a, b) => a - b), h.id)
    // No documented house is nearer than the third neighbour.
    const nearest = documented
      .filter((o) => o.id !== h.id)
      .map((o) => Math.round(haversine(h.point, o.point)))
      .sort((a, b) => a - b)
    assert.deepEqual(d, nearest.slice(0, 3), h.id)
  }
  assert.deepEqual(houseBySlug('32-aegean-ave')!.neighbors[0], { slug: '36-aegean-ave', distance_m: 30 })
})

test('the year control shows a house once built and as a ghost after its demolition', () => {
  const villa = houseBySlug('116-w-davis-blvd')!
  assert.equal(stateAt(villa, 1924), 'unbuilt')
  assert.equal(stateAt(villa, 1925), 'standing')
  assert.equal(stateAt(villa, 2024), 'standing')
  assert.equal(stateAt(villa, 2025), 'demolished')
  assert.equal(stateAt(houseBySlug('53-aegean-ave')!, 2000), 'demolished_unconfirmed')
  const gone = (year: number) => documented.filter((h) => stateAt(h, year) === 'demolished').length
  assert.deepEqual([gone(1926), gone(2014), gone(2015), gone(2021), gone(2026)], [0, 0, 1, 3, 6])
  for (const h of unverified) assert.equal(stateAt(h, 2026), 'standing', h.id)
})

test('a page leaves out what is not known, and never grades what it says', () => {
  for (const h of houses) {
    const shown = [tierBadge(h), storyOf(h), statusText(h), costText(h), builderText(h)].filter(Boolean).join(' ')
    assert.doesNotMatch(shown, /unconfirmed|unverified|not yet|unrecorded|unknown|presumed|probabl|corroborat|—/i, h.id)
  }
  // One house's lot was joined to its neighbour's. The page says that, not a year research could not settle.
  assert.equal(statusText(houseBySlug('53-aegean-ave')!), 'Lot now part of 55 Aegean Ave')
})

test('costs, statuses, sources, conflicts and the timeline are honest about gaps', () => {
  assert.equal(costText(houseBySlug('32-aegean-ave')!), null)
  assert.equal(costText(houseBySlug('116-w-davis-blvd')!), '$40,000')
  const villa = houseBySlug('116-w-davis-blvd')!
  assert.equal(villa.demolition?.permit, 'BDE-25-0444493')
  assert.equal(villa.architect, 'Franklin O. Adams, Jr.')
  for (const h of houses) {
    for (const id of h.sources) assert.ok(sourceOf(id), `${h.id} cites ${id}`)
    for (const id of h.conflicts) assert.ok(conflictOf(id), `${h.id} names ${id}`)
    if (h.tier === 3) assert.equal(h.cost.usd, null, h.id)
  }
  assert.deepEqual(houseBySlug('53-aegean-ave')!.conflicts, ['cfl-9401'])
  assert.deepEqual(houseBySlug('202-blanca-ave')!.conflicts, ['cfl-9403'])
  assert.equal(timeline.length, 15)
  assert.deepEqual(timeline.map((e) => e.year), [...timeline.map((e) => e.year)].sort((a, b) => a - b))
  for (const e of timeline) for (const id of e.sources) assert.ok(sourceOf(id), `${e.id} cites ${id}`)
  assert.doesNotMatch(raw, /folio \d/)
})

test('a timeline range ends with the last year, month or day it includes, as on the rest of the site', () => {
  const label = (id: string) => timeline.find((e) => e.id === id)!.label
  // Stored as 1927 to 1930: one pair of twins was combined in 1927, the other bought in November 1928
  // and combined by May 1929.
  assert.equal(label('evt-9410'), '1927 to 1929')
  // Stored as 2015-09-02 to 2022: the last of the three demolitions was in 2021.
  assert.equal(label('evt-9412'), 'September 2, 2015 to 2021')
  for (const e of timeline) assert.equal(e.label, eventDate(e.start, e.end, e.precision), e.id)
  // The compilers' eventDate (scripts/dates.mjs) and the site's own, at each precision an end can have.
  for (const [start, end, precision, said] of [
    ['1927', '1930', 'range', '1927 to 1929'],
    ['2015-09-02', '2022', 'range', 'September 2, 2015 to 2021'],
    ['1928-11', '1930-01', 'range', 'November 1928 to December 1929'],
    ['1926', '1927-03', 'range', '1926 to February 1927'],
    ['1924-10-13', '1924-10-15', 'range', 'October 13 to 14, 1924'],
    ['1924-10-30', '1924-11-03', 'range', 'October 30 to November 2, 1924'],
    ['1926-12-30', '1927-01-01', 'range', 'December 30 to 31, 1926'],
    ['1928-02-27', '1928-03-01', 'range', 'February 27 to 29, 1928'],
    // An end one unit after the start adds nothing to it.
    ['1927', '1928', 'range', '1927'],
    ['1925-08', '1925-09', 'range', 'August 1925'],
    ['1925-06-09', '1925-06-10', 'range', 'June 9, 1925'],
    ['1926-10-12', null, 'day', 'October 12, 1926'],
  ] as [string, string | null, string, string][]) {
    assert.equal(compilerEventDate(start, end, precision), said, `compiler: ${start} to ${end}`)
    assert.equal(eventDate(start, end, precision), said, `site: ${start} to ${end}`)
  }
})

test('collection filters read from the address and drop anything unknown', () => {
  assert.equal(filterHouses({}).length, 20)
  assert.equal(filterHouses({ tier: 'davis' }).length, 6)
  assert.equal(filterHouses({ tier: 'nrhp' }).length, 14)
  assert.equal(filterHouses({ status: 'demolished' }).length, 7)
  assert.equal(filterHouses({ tier: 'davis', status: 'demolished' }).length, 2)
  assert.equal(filterHouses({ architect: 'Schumacher & Winkler' }).length, 8)
  assert.equal(filterHouses({ decade: '1930s' }).length, 1)
  const q = new URLSearchParams('tier=everything&status=standing&architect=Nobody')
  assert.deepEqual(readFilters((k) => q.get(k)), { tier: '', status: 'standing', architect: '', decade: '' })
  assert.equal(mapHref(houseBySlug('116-w-davis-blvd')!), '/explore?layer=houses&house=116-w-davis-blvd')
  assert.equal(mapHref(unverified[0]), '/explore?layer=houses&tier3=1&house=' + unverified[0].slug)
})
