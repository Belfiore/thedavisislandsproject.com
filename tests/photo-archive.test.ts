import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { archivePhotos, creditOf, photoByAsset, photosForLandmark } from '../src/content/photo-archive'
import { brochurePages, brochureSource } from '../src/content/brochure'
import { pictures } from '../src/content/tour'

test('the expanded archive holds rights-cleared photographs with credits and repository addresses', () => {
  assert.ok(archivePhotos.length > 295)
  for (const p of archivePhotos) {
    assert.ok(p.credit_line.length > 8, p.asset_id)
    assert.match(p.image_url, /^https:\/\//, p.asset_id)
    assert.match(p.source_url, /^https:\/\//, p.asset_id)
    assert.doesNotMatch(p.image_url, /squarespace|oldtampaphotos|streetview/, p.asset_id)
  }
  assert.ok(photosForLandmark('davis-islands-coliseum').length >= 5)
  assert.ok(photosForLandmark('davis-islands-country-club').length >= 2)
  assert.ok(photosForLandmark('the-village-east-davis-blvd').length >= 2)
})

test('no photograph is in the archive twice, and the entry kept has the day and the photographer', () => {
  // Research holds these four in a catalog and in a register, under two addresses of one Commons file.
  for (const [id, date, creator] of [
    ['ast-9308', '2009-01-03', 'FightingRaven531'],
    ['ast-9309', '2011-01-22', 'Niteshift36'],
    ['ast-9310', '2023-02-11', 'DanTD'],
    ['ast-9316', '2020-01-09', 'Eric Statzer'],
  ]) {
    const held = archivePhotos.filter((p) => p.asset_id === id)
    assert.deepEqual(held.map((p) => [p.date, p.creator]), [[date, creator]], id)
  }
  // A photograph's page leads to the one after it by its place here, so a second copy led back to itself.
  assert.equal(new Set(archivePhotos.map((p) => p.asset_id)).size, archivePhotos.length)
  assert.equal(new Set(archivePhotos.map((p) => p.source_url)).size, archivePhotos.length)
})

test('a photograph under a Creative Commons license is credited to the photographer by name', () => {
  const asked = archivePhotos.filter((p) => p.licence.name.startsWith('CC BY'))
  assert.ok(asked.length > 140)
  for (const p of asked) {
    const by = p.creator.replace(/ \(Wikimedia Commons\)$/, '')
    assert.ok(by && !/contributor/i.test(by), p.asset_id)
    assert.equal(creditOf(p).split(by).length, 2, p.asset_id + ': ' + creditOf(p))
  }
  assert.equal(creditOf(photoByAsset('ast-9316')!), 'Eric Statzer, via Wikimedia Commons')
  assert.equal(creditOf(photoByAsset('ast-9801')!), 'Ebyabe, via Wikimedia Commons')
  // A credit line that has the name already is printed as it is.
  const gandy = photoByAsset('ast-13101')!
  assert.equal(creditOf(gandy), gandy.credit_line)
  // The register has this one without a name and under another license. Research holds the same file as ast-9905.
  const courtyard = photoByAsset('ast-9517')!
  assert.equal(creditOf(courtyard), 'Ebyabe, via Wikimedia Commons')
  assert.deepEqual(courtyard.licence, { name: 'CC BY 2.5', href: 'https://creativecommons.org/licenses/by/2.5/' })
  // The register has 2007.
  assert.deepEqual([courtyard.date, courtyard.year], ['2006-10-29', 2006])
})

test('a corrected date is the same in the archive and on the tour, and says where the library differs', () => {
  const corrected: Record<string, { date?: string; year?: number; listed?: string }> = JSON.parse(readFileSync('data/tour/photo-corrections.json', 'utf8'))
  const dated = Object.entries(corrected).filter(([, c]) => c.date)
  assert.equal(dated.length, 10)
  for (const [id, c] of dated) {
    const p = photoByAsset(id)!
    assert.deepEqual([p.date, p.year, p.date_note], [c.date, c.year, c.listed], id)
    // A day is the library's own, and needs no note. Our reading of a picture does.
    assert.equal(/^\d{4}-\d\d-\d\d$/.test(p.date), !p.date_note, id)
  }
  // The tour also shows photographs taken for it, which the archive does not have.
  for (const [id, shown] of Object.entries(pictures)) if (id.startsWith('ast-')) assert.equal(shown.year, photoByAsset(id)!.year, id)
  // The library's own records of its items 4356, 4286 and 8844.
  assert.deepEqual(['ast-9524', 'ast-9522', 'ast-9515'].map((id) => [photoByAsset(id)!.date, pictures[id].date]), [
    ['1926-11-27', 'November 27, 1926'],
    ['1926-04-01', 'April 1, 1926'],
    ['1926-11-16', 'November 16, 1926'],
  ])
  assert.equal(photoByAsset('ast-13652')!.date, 'Before June 1965')
  // The archive is in order of its dates as they are written, but "About 1966" stands where 1966 does.
  const place = archivePhotos.map((p) => (p.date_note ? String(p.year) : p.date))
  assert.deepEqual(place, [...place].sort((a, b) => a.localeCompare(b)))
})

test('every Old Tampa Photos brochure gallery page is listed in published order, link only', () => {
  assert.equal(brochurePages.length, 22)
  assert.deepEqual(
    brochurePages.map((p) => p.n),
    Array.from({ length: 22 }, (_, i) => i + 1),
  )
  assert.match(brochureSource.copyright_line, /1925/)
  assert.match(brochureSource.otp_url, /davis-islands-sales-brochure-1924/)
  const raw = readFileSync('src/content/brochure.ts', 'utf8')
  assert.doesNotMatch(raw, /squarespace-cdn|images\.squarespace/)
})
