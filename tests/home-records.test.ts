import assert from 'node:assert/strict'
import { join } from 'node:path'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { HeroPins, IconicPlaces } from '../src/components/landmarks/home-landmarks'
import { catalog, exploreHref, statusLabel } from '../src/content/landmark-catalog'
import { drawnFromServer, fetchedLater, imports, isClient, reach, root } from './support/imports'

// The home page's script holds none of the site's records. The page reads them on the server and
// hands each Client Component it draws the few fields that component prints, as plain props. What a
// file marked 'use client' imports goes to the browser with it, and the router of every other page
// fetches the home page's script ahead for the logo's link, so one import of a record here was
// 850 kB on every page: the Village's records and pictures, the catalog and the landmark index.
// The tests read the imports (tests/support/imports.ts), as tests/header-search.test.ts does for the
// root layout, whose header, footer and not-found page are the rest of what the home page loads.

/** The files of src/content that hold no records and import nothing, so a Client Component may use them. */
const recordFree = ['src/content/landmark-status.ts', 'src/content/street-view.ts']

/** The files marked 'use client' that the home page draws from the server. */
const drawn = drawnFromServer('src/app/page.tsx').filter((name) => name.startsWith('src/'))
const isRecord = (file: string) => file.startsWith('src/content/') || file.endsWith('.json')

test('no Client Component the home page draws imports the records', () => {
  for (const component of drawn) {
    const records = reach(component).files.filter(isRecord)
    assert.deepEqual(
      records.filter((file) => !recordFree.includes(file)),
      [],
      `${component} is drawn on the home page and imports records, so they are in the home page's script and in what every page fetches ahead. ` +
        'Read them in a Server Component and hand it what it prints, or fetch them when the reader asks.',
    )
  }
  // The two that did are still what the page draws: the landmarks' pins and cards, and the pieces of a
  // Village card. The file that reads the Village's records in the browser is for /explore and /village.
  assert.ok(drawn.includes('src/components/landmarks/home.tsx'), 'the home page no longer draws the landmarks from home.tsx')
  assert.ok(drawn.includes('src/components/village-parts.tsx'), 'the home page no longer draws the Village cards from village-parts.tsx')
  assert.ok(isClient(join(root, 'src/components/village-media.tsx')))
  assert.ok(reach('src/components/village-media.tsx').files.some((file) => file.endsWith('village-media.generated.json')))
})

test('the files of src/content they may import bring nothing with them', () => {
  for (const file of recordFree) {
    assert.deepEqual(imports(join(root, file)), [], `${file} must import nothing: a Client Component of the home page imports it.`)
    assert.deepEqual(fetchedLater(join(root, file)), [], `${file} must fetch nothing: a Client Component of the home page imports it.`)
  }
  // Each is used. A name left on the list after its last use would be a way in for records.
  const used = new Set(drawn.flatMap((component) => reach(component).files))
  assert.deepEqual(
    recordFree.filter((file) => !used.has(file)),
    [],
    'No Client Component of the home page imports this any more: take it off the list.',
  )
})

test('the server reads the records for them: no file that does is a Client Component', () => {
  for (const file of ['src/app/page.tsx', 'src/components/landmarks/home-landmarks.tsx', 'src/components/building-card.tsx']) {
    assert.ok(!isClient(join(root, file)), `${file} must not be marked 'use client': it reads the records for the home page.`)
    assert.ok(reach(file, true).files.some(isRecord), `${file} no longer reads any record`)
  }
})

test('what the home page fetches later waits for the reader', () => {
  // A file fetched as soon as the page runs is downloaded on every visit, like the script the HTML
  // names. The landmark's drawer is fetched when a pin or a card is first pressed, and it does read
  // the catalog. The invitation is drawn on the owner's computer only (the local edition), where it
  // is fetched once the page is running and brings the catalog for its photograph. A hosted site
  // never fetches it, and tests/browser/home-load.spec.ts asks the site as a host serves it.
  const later = new Set<string>()
  for (const component of drawn)
    for (const file of [component, ...reach(component).files])
      if (/\.tsx?$/.test(file)) for (const name of fetchedLater(join(root, file))) later.add(`${file}: ${name}`)
  assert.deepEqual(
    [...later].sort(),
    ['src/community/invite.tsx: ./invitation', 'src/components/landmarks/home.tsx: ./drawer'],
    'A Client Component of the home page fetches something else with import(). Name it here only if it waits for the reader to ask.',
  )
  // The drawer prints what the landmark index and the catalog hold, so it reads them. It links to
  // the Village and prints nothing of it, so the Village's record, 577 kB, must not come with it.
  const drawer = reach('src/components/landmarks/drawer.tsx').files
  assert.ok(drawer.includes('src/content/landmark-index.generated.json'))
  assert.deepEqual(
    drawer.filter((file) => /^src\/content\/village(-media)?\.(ts|generated\.json)$/.test(file)),
    [],
    'The landmark drawer imports the Village’s record. For its address on the map, import village-href.ts.',
  )
})

test('the pins and the cards print what the catalog holds', () => {
  const escape = (text: string) => renderToStaticMarkup(createElement('i', null, text)).slice(3, -4)
  const attribute = (html: string, name: string) => [...html.matchAll(new RegExp(` ${name}="([^"]*)"`, 'g'))].map((m) => m[1])

  // Five pins over the illustration, each a link to its landmark on the map.
  const pins = renderToStaticMarkup(createElement(HeroPins))
  const pinned = ['roy-jenkins-pool', 'merry-makers-club', 'the-village-east-davis-blvd', 'davis-islands-coliseum', 'peter-o-knight-airport']
  assert.deepEqual(attribute(pins, 'data-hero-pin'), pinned)
  assert.deepEqual(attribute(pins, 'href'), pinned.map((slug) => exploreHref(slug)))
  // The one lost landmark is a ghost, named by the years it stood.
  assert.match(pins, /class="pin coliseum ghost wide"[^>]*aria-label="[^"]*lost landmark[^"]*: open its story"[^>]*>.*Coliseum · 1925–67<\/a>/)
  assert.equal(pins.match(/ ghost/g)?.length, 1)

  // The featured landmarks from north to south, with the count of the whole catalog.
  const featured = catalog.filter((l) => l.hero_featured).sort((a, b) => b.point[1] - a.point[1])
  const band = renderToStaticMarkup(createElement(IconicPlaces))
  assert.equal(featured.length, 10)
  assert.deepEqual(attribute(band, 'data-landmark-card'), featured.map((l) => l.slug))
  assert.ok(band.includes(`aria-label="See all ${catalog.length} landmarks on the 3D map"`))
  const cards = band.split('<li ').slice(1)
  for (const [i, l] of featured.entries()) {
    const card = cards[i]
    for (const text of [l.name, l.era_label, l.pin_summary, statusLabel(l)]) assert.ok(card.includes(escape(text)), `${l.slug}: ${text}`)
    // The title opens the drawer and the link below goes to the map: both are the landmark's address there.
    assert.deepEqual(attribute(card, 'href'), [exploreHref(l.slug), exploreHref(l.slug)])
    assert.equal(card.startsWith('class="lost"'), l.status === 'demolished')
    if (l.cover) {
      assert.deepEqual(attribute(card, 'src'), [escape(l.cover.thumb_url)])
      assert.ok(card.includes(`alt="${escape(`${l.cover.caption} (${l.cover.year})`)}"`))
      assert.ok(card.includes(`<span class="lmCardYear">${l.cover.year}</span>`))
      assert.ok(card.includes('<p class="lmCardCredit">'))
    } else assert.ok(card.includes('lmPlate'))
  }
})
