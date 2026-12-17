import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { village } from '../src/content/village'
import {
  atCaptureText,
  businessMedia,
  byDecade,
  cardPhoto,
  embedUrl,
  isAerialText,
  panoUrl,
  showsImage,
  villageMedia,
} from '../src/content/village-media'

const items = [...villageMedia.buildings.flatMap((b) => b.gallery), ...villageMedia.streetscape]
const raw = readFileSync('src/content/village-media.generated.json', 'utf8')

test('every Village building has a display title and a main photo', () => {
  assert.deepEqual(
    villageMedia.buildings.map((b) => b.id).sort(),
    village.buildings.map((b) => b.id).sort(),
  )
  for (const b of villageMedia.buildings) {
    // Never a bare number, never the generic "Storefront building".
    assert.match(b.display_title, /^[\d-]+ E Davis Blvd · \S/, b.id)
    assert.doesNotMatch(b.display_title, /storefront building/i, b.id)
    const main = b.main_photo
    assert.ok(main, b.id + ' has no main photo')
    if (main.type === 'archival_photo') {
      assert.match(main.image_url, /^https:\/\//, b.id)
      assert.match(main.url, /^https:\/\//, b.id)
      assert.ok(main.credit.length > 3 && main.licence, b.id + ' main photo needs credit and licence')
    } else {
      assert.equal(main.type, 'streetview_live', b.id)
      assert.ok(main.pano_id && Number.isFinite(main.heading) && main.fov && main.capture_month, b.id)
    }
  }
})

test('every item carries a credit, and only open and credited items carry an image address', () => {
  assert.ok(items.length > 200)
  for (const i of items) {
    assert.ok(i.credit.trim().length > 3, i.asset_id + ' has no credit')
    assert.doesNotMatch(i.credit, /not copied into the repo/, i.asset_id)
    if (i.display_class === 'open') assert.ok(i.licence && i.image_url, i.asset_id)
    if (!['open', 'credited_link'].includes(i.display_class)) assert.equal(i.image_url, null, i.asset_id)
    if (i.display_class === 'restricted_reference') assert.equal(showsImage(i), false, i.asset_id)
    if (i.display_class === 'streetview_live') assert.ok(i.streetview?.pano_id, i.asset_id)
    for (const url of [i.url, i.image_url]) if (url) assert.match(url, /^https:\/\//, i.asset_id)
  }
})

test('no picture that is not open is ever copied into the repository, and no key or Street View image', () => {
  const closed = new Set(items.filter((i) => i.display_class !== 'open').map((i) => i.asset_id))
  const panos = new Set(items.flatMap((i) => (i.streetview ? [i.streetview.pano_id] : [])))
  const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
  const pictures = tracked.filter((f) => /\.(jpe?g|png|webp|gif|avif|tiff?|heic)$/i.test(f))
  for (const file of pictures) {
    for (const id of closed) assert.ok(!file.includes(id), `${file} is a copy of ${id}, which is not open`)
    for (const pano of panos) assert.ok(!file.includes(pano), `${file} is a stored Street View`)
    assert.doesNotMatch(file, /street.?view|gsv|pano/i, `${file} looks like a stored Street View`)
  }
  // Every picture the site shows is served from its repository, never from this site.
  for (const i of items) if (i.image_url) assert.doesNotMatch(i.image_url, /^\/|davisislandsproject\.com/, i.asset_id)
  assert.doesNotMatch(raw, /AIza[\w-]{20,}|[?&]key=|maps\/api\/streetview/)
  for (const file of tracked.filter((f) => /^(src|scripts|tests)\/.*\.(ts|tsx|mjs|json)$/.test(f) || f === 'next.config.ts'))
    assert.doesNotMatch(readFileSync(file, 'utf8'), /AIza[\w-]{30,}/, file + ' holds a Google key')
})

test('aerials are text rows, business photos stay with their building, and the embed is built from the environment', () => {
  for (const i of items) if (isAerialText(i)) assert.ok(/^\d{4}/.test(i.date_label) && i.caption, i.asset_id)
  for (const b of villageMedia.buildings)
    for (const occ of Object.keys(b.businesses)) {
      assert.equal(village.occupancies.find((o) => o.id === occ)?.building, b.id, occ)
      const { depicts, atCapture } = businessMedia(b.id, occ)
      for (const i of [...depicts, ...atCapture]) assert.ok(b.gallery.includes(i), occ + ' ' + i.asset_id)
    }
  const sv = { pano_id: 'abcdefghij', heading: 90, pitch: 5, fov: 80, capture_month: '2025-12' }
  assert.equal(embedUrl(sv, ''), null, 'No embed without a key')
  assert.equal(
    embedUrl(sv, 'k'),
    'https://www.google.com/maps/embed/v1/streetview?key=k&pano=abcdefghij&heading=90&pitch=5&fov=80',
  )
  assert.doesNotMatch(embedUrl({ ...sv, heading: null }, 'k')!, /heading/)
  assert.doesNotMatch(panoUrl(sv), /key=/)
  assert.equal(
    atCaptureText({ ...items.find((i) => i.streetview)!, streetview: sv }),
    'On record at this address in December 2025',
  )
  // Decades run oldest first, with undated items last.
  const decades = byDecade(villageMedia.buildings[0].gallery).map((d) => d.decade)
  assert.deepEqual(decades, [...decades].sort((a, b) => (a === 'Undated' ? 1 : b === 'Undated' ? -1 : a.localeCompare(b))))
  // Bay Isle's card leads with its 1952 photograph.
  assert.equal(cardPhoto('bld-0005')?.asset_id, 'ast-0041')
})
