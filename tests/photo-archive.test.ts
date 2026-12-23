import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { archivePhotos, photosForLandmark } from '../src/content/photo-archive'
import { brochurePages, brochureSource } from '../src/content/brochure'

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
