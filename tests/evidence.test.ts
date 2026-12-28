import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import About from '../src/app/about/page'
import { directory } from '../src/content/directory'
import { Evidence } from '../src/components/evidence'
import { BusinessRecord } from '../src/components/commercial'
import { PeriodRecord } from '../src/atlas/period'
import { YearPanel } from '../src/atlas/island-time'
import { geoClaims } from '../src/content/island-state'
import { directoryCounts, lotSnapshots } from '../src/content/buildout'
import {
  claims,
  claim,
  source,
  disputes,
  group,
  observationsIn,
  assets,
} from '../src/content/evidence'
import { places, yearStops } from '../src/content/records'
import media from '../src/content/storyMedia.generated.json'
import { essays } from '../src/content/essays'
import { stories } from '../src/content/stories'
import { photo as seriesPhoto } from '../src/content/interwar'
import spatial from '../src/content/spatial.generated.json'
import { standing, type Standing } from '../src/content/standing'

const labels: Record<string, string> = {
  verified_primary_fact: '',
  corroborated_fact: '',
  estimate: 'Approximate',
  interpretation: 'Interpretation',
  community_recollection: 'Recollection',
  unverified_assertion: 'Unverified',
  unknown: 'Unknown',
  speculation: 'Unverified · Speculation',
}
function records(name: string) {
  const paths = ['research/catalog/', 'research/auction/catalog/']
  paths.push('research/stories/catalog/')
  paths.push('research/old-tampa-photos/catalog/')
  paths.push('research/dp-davis-houses/catalog/')
  paths.push('research/architecture/catalog/')
  paths.push('research/landmarks/catalog/')
  paths.push('research/timeline/catalog/')
  paths.push('research/timeline-gaps-130xx/catalog/')
  paths.push('research/timeline-gaps-131xx/catalog/')
  return paths.flatMap((path) => {
    try {
      return JSON.parse(readFileSync(path + name + '.json', 'utf8'))
    } catch {
      return []
    }
  })
}
const allClaims = records('claims') as typeof claims
const allSources = records('sources') as {
  id: string
  url?: string
}[]
/** `plain`: outside the stories, the label is in a reader's words and the claim's number is not printed. */
function audit(html: string, plain = false) {
  if (plain) assert.doesNotMatch(html.replace(/<[^>]+>/g, '\n'), /\b(?:clm|cfl|occ|biz|bld)-\d+|Unverified/, 'A research code or grade is printed')
  const parts = html
    .split('class="statement"')
    .slice(1)
    .map((p) => (plain ? p.slice(0, p.indexOf('</span>', p.indexOf('class="sourceLinks"'))) : p.split('<small class="claimKey">')[0]))
  assert.equal(
    parts.length,
    html.split('class="factText"').length - 1,
    'A fact escaped its evidence wrapper',
  )
  assert.ok(parts.length > 0, 'Expected historical evidence')
  for (const part of parts) {
    const id = part.match(/^ data-claim-id="(clm-\d+)"/)?.[1]
    const original = allClaims.find((c) => c.id === id)
    assert.ok(original && id, 'A displayed fact needs a catalog claim ID')
    const kind = part.match(/data-evidence="([^"]+)"/)?.[1]
    const alternative = part.includes('data-alternative="true"')
    if (alternative) assert.ok(['clm-0088', 'clm-0099', 'clm-0104'].includes(id))
    assert.equal(
      kind,
      alternative ? 'unverified_assertion' : original.evidence_class,
      id + ' changed evidence class',
    )
    assert.ok(kind)
    assert.ok(Object.hasOwn(labels, kind), id + ' unknown class')
    if (labels[kind])
      assert.ok(
        part.includes('class="evidenceLabel">' + (plain ? standing[kind as Standing] : labels[kind]) + '</strong>'),
        id + ' missing visible label',
      )
    const links = [...part.matchAll(/data-source-id="(src-\d+)" href="([^"]+)"/g)]
    assert.ok(links.length > 0, id + ' missing link')
    for (const [, key, href] of links) {
      const s = allSources.find((s) => s.id === key)
      assert.ok(
        s && href.replaceAll('&amp;', '&') === (s.url || '/sources#' + key),
        id + ' invalid source',
      )
    }
    const expected = alternative && id === 'clm-0088' ? ['src-0001'] : original.source_refs
    assert.deepEqual(
      links.map((l) => l[1]),
      expected,
      id + ' incomplete source list',
    )
  }
}
const render = (id: string, plain = false) => renderToStaticMarkup(createElement(Evidence, { id, plain }))
test('publication gate verifies rendered claim IDs, catalog citations and visible confidence labels', () => {
  const sections = [
    ...stories.flatMap((s) => essays[s.id].flatMap((p) => p.references)),
    ...places.flatMap((p) => p.sections),
    ...Object.keys(disputes),
  ]
  // The stories print the record as research has it; every other page says it plainly.
  for (const id of new Set(sections)) {
    audit(render(id))
    audit(render(id, true), true)
  }
  for (const c of claims) {
    assert.equal(c.value, allClaims.find((r) => r.id === c.id)?.value)
    assert.equal(c.label, labels[c.evidence_class])
    assert.ok(c.source_refs.length > 0)
    c.source_refs.forEach((id) => assert.ok(source(id).href))
    if (!c.conflict_refs.length) audit(render(c.id))
  }
  for (const year of yearStops) {
    const html = renderToStaticMarkup(createElement(PeriodRecord, { year }))
    if (html) audit(html, true)
  }
  for (const item of observationsIn())
    audit(renderToStaticMarkup(createElement(BusinessRecord, { item })), true)
})
test('missing claim, missing source and missing interpretation label each fail the gate', () => {
  const html = render('clm-0107')
  assert.throws(() => audit(html.replace('clm-0107', '')))
  assert.throws(() => audit(html.replaceAll('data-source-id', 'no-source')))
  assert.throws(() => audit(html.replace('Interpretation', '')))
  assert.throws(() => audit(html + '<div class="factText">an unsupported claim</div>'))
  assert.throws(() => audit(render('cfl-0014').replace('src-0004', 'src-0001')))
  assert.throws(() => group('clm-0074'))
})
test('disputed evidence retains both accounts, even when a side lives in the register', () => {
  for (const [key, terms] of Object.entries({
    'cfl-8271': ['Covington', 'profits', 'second payments'],
    'cfl-8241': ['1959', '1963', 'Weiner', 'Kite-Powell'],
    'cfl-8211': ['October 12', 'October 13', 'Chirnside', 'Kite-Powell'],
    'cfl-8212': ['Gehring', 'Zehring', 'Smith', 'party', 'Recollection', 'Unverified'],
    'cfl-8213': ['splash', 'overboard', 'Recollection', 'Unverified'],
    'cfl-8214': ['$50,000', 'hardly ever carried', 'Unverified'],
    'cfl-8215': ['divorce', 'large party', 'Unverified', 'Interpretation'],
    'cfl-8216': ['bathing beauty', 'do not include', 'Unverified'],
    'cfl-2207': ['Cloughton', 'Claughton', 'McNeel', 'McNeill', 'Penn Dawson', '$1,000'],
    'cfl-2201': ['300 lots', '306 lots', 'Meyer', 'Unverified'],
    'cfl-0001': ['Depot Key', 'Grassy Island', 'Big Grassy Key', 'Little Grassy Island'],
    'clm-0104': ['cfl-0020', '86 Davis Boulevard', '115 Davis Boulevard', 'ast-0046', 'Unverified'],
    'cfl-0011': [
      'bld-0007',
      'bld-0014',
      'clm-0074',
      'clm-0075',
      'clm-0098',
      'clm-0099',
      'clm-0106',
      'July 7, 1928',
      'July 10, 1928',
    ],
    'cfl-0012': [
      'Martin L. Hampton',
      'M. Leo Elliott',
      'scaffolding',
      '16 Jun 1926',
      'Interpretation',
    ],
    'cfl-0014': ['1936', '1937', 'src-0001', 'src-0004'],
  })) {
    const html = render(key)
    for (const term of terms) assert.ok(html.includes(term), key + ' lacks ' + term)
  }
  assert.equal(claim('clm-0106').subject, 'bld-0007')
  assert.equal(claim('clm-0099').subject, 'bld-0014')
})
test('occupancy searches use observations, never hard limits, undated placeholders or inferred spans', () => {
  assert.deepEqual(
    observationsIn(1926).map((r) => r.id),
    ['occ-0003', 'occ-0004'],
  )
  assert.deepEqual(
    observationsIn(1952).map((r) => r.id),
    ['occ-0001'],
  )
  assert.equal(observationsIn(1930).length, 0)
  assert.equal(observationsIn(2026).length, 0)
  assert.equal(observationsIn().find((o) => o.id === 'occ-0002')?.observations[0].date, null)
})
test('only cataloged public domain assets use the library image service', () => {
  const catalogAssets = records('assets') as {
    id: string
    rights_status: string
    title: string
    date_as_cataloged: string
    url: string
    source_refs: string[]
  }[]
  for (const a of assets) {
    const r = catalogAssets.find((r) => r.id === a.assetId)!
    assert.equal(r.rights_status, 'public_domain')
    assert.equal(a.title, r.title)
    assert.equal(a.date, r.date_as_cataloged)
    assert.equal(a.url, r.url)
    assert.deepEqual(a.sources, r.source_refs)
    assert.equal(a.credit, 'Courtesy, Tampa-Hillsborough County Public Library System')
    assert.ok(a.image.startsWith('https://digitalcollections.hcplc.org/iiif/'))
    assert.ok(claim(a.claimId))
  }
})
test('historical overlays use reviewed years and disclose the trimmed preview fit', () => {
  const panel = renderToStaticMarkup(createElement(YearPanel, { year: 1927, compare: false }, createElement(PeriodRecord, { year: 1927 })))
  for (const term of ['Being dredged', 'A plan is not proof', 'trimmed (70%) ICP', 'Our reading of the sources', 'src-0023', 'data-claim-id="clm-0108"'])
    assert.ok(panel.includes(term), term)
  for (const layer of spatial.layers) {
    assert.ok(layer.start < layer.end)
    assert.deepEqual(layer.points[0], layer.points.at(-1))
    assert.ok(layer.points.every(([x, y]) => x < -82 && x > -83 && y > 27 && y < 28))
  }
})

test('historical layer notes and commercial cards retain their linked evidence', () => {
  for (const year of [1879, 1921, 1924, 1927, 1938, 1952, 1957, 1966, 1982, 2005]) {
    const html = renderToStaticMarkup(createElement(YearPanel, { year, compare: false }))
    for (const id of html.match(/data-claim-id="(clm-\d+)"/g) ?? []) {
      const claimId = id.slice(15, -1)
      const counted = directoryCounts.find((d) => d.claims.includes(claimId))
      const original =
        geoClaims.find((c) => c.id === claimId) ??
        lotSnapshots.find((r) => r.claim.id === claimId)?.claim ??
        (counted && { source_refs: counted.sources })
      assert.ok(original, claimId)
      for (const ref of original.source_refs) assert.ok(html.includes('data-source-id="' + ref + '"'), year + ' ' + ref)
    }
  }
  for (const row of observationsIn()) {
    for (const compact of [true, false]) {
      const html = renderToStaticMarkup(createElement(BusinessRecord, { item: row, compact }))
      audit(html, true)
      assert.ok(html.includes('data-claim-id="' + row.claimId + '"'))
      assert.ok(html.includes('data-building="' + row.buildingId + '"'))
      for (const obs of row.observations)
        assert.ok(html.includes('data-source-id="' + obs.sourceId + '"'))
    }
  }
})

test('story and place history sections accept only catalog references', () => {
  const sections = stories.flatMap((story) => essays[story.id].map((p) => p.references))
  for (const refs of [...sections, ...places.map((p) => p.sections)]) {
    for (const ref of refs) {
      assert.match(ref, /^(?:clm|cfl)-[0-9]{4,}$/)
      const html = render(ref)
      for (const c of group(ref)) {
        assert.ok(html.includes('data-claim-id="' + c.id + '"'))
        assert.ok(
          html.includes(
            c.value.replaceAll('&', '&amp;').replaceAll("'", '&#x27;').replaceAll('"', '&quot;'),
          ),
        )
      }
    }
  }
  for (const story of stories) {
    assert.ok(
      !/\b(?:18|19|20)\d\d\b/.test(story.deck),
      'Put dated history in a claim, not the introduction',
    )
  }
})

test('every story has its own URL, a complete essay and reviewed photographs', () => {
  assert.equal(new Set(stories.map((s) => s.slug)).size, stories.length)
  assert.deepEqual(stories.map((s) => s.id).sort(), Object.keys(essays).sort())
  for (const story of stories) {
    const passages = essays[story.id]
    assert.ok(passages.length > 0)
    const figures = 'cover' in story ? [story.cover] : []
    const images = 'photo' in story ? [story.photo] : []
    for (const passage of passages) {
      assert.ok(passage.paragraphs.every((p) => p.trim()))
      assert.ok(passage.references.length)
      if (passage.relatedStory) {
        assert.notEqual(passage.relatedStory, story.id)
        assert.ok(stories.some((s) => s.id === passage.relatedStory))
      }
      if (passage.figure) figures.push(passage.figure)
      if (passage.furtherReading)
        assert.ok(source(passage.furtherReading.id).href.startsWith('https://'))
      if (passage.photo) images.push(passage.photo)
      if (passage.seriesPhoto) {
        const item = seriesPhoto(passage.seriesPhoto)
        assert.ok(item.src.startsWith('https://'), passage.seriesPhoto)
        assert.ok(item.credit && item.page.startsWith('https://'), passage.seriesPhoto)
      }
    }
    for (const id of figures) {
      const entry = media.find((a) => a.id === id)
      assert.ok(entry && entry.alt && entry.credit, id)
      assert.ok(claim(entry.claimId).source_refs.includes(entry.sourceId))
      const record = records('assets').find((a) => a.id === id)
      assert.equal(source(entry.sourceId).href, record.url)
      assert.equal(entry.title, record.title)
      assert.equal(entry.credit, record.credit ?? record.rights_statement)
      if (record.local_copy.path.startsWith('public/'))
        assert.equal(entry.image, '/' + record.local_copy.path.slice('public/'.length))
      else assert.ok(entry.image.startsWith('/stories/'), id)
      if (entry.license) {
        assert.equal(record.rights_status, 'CC BY 3.0')
        assert.equal(entry.license.href, 'https://creativecommons.org/licenses/by/3.0/')
        assert.equal(entry.license.title, source(entry.sourceId).title)
      } else assert.equal(record.rights_status, 'public_domain')
    }
    for (const id of images)
      assert.ok(assets.some((a) => a.id === id && a.rights === 'public_domain'))
  }
})

test('the illustrated About timeline keeps the formal names and cited history', () => {
  const html = renderToStaticMarkup(createElement(About))
  assert.match(html, new RegExp(directory.length + ' places'))
  const timeline = html.split('class="abTime"')[1].split('</section>')[0]
  audit(timeline, true)
  // Six moments in the owner's wording (2026-12-21). The catalog's records of the first two open
  // with the sources; the others link to the chapters that cite theirs.
  for (const id of ['clm-0003', 'clm-0008', 'clm-0055']) {
    assert.ok(timeline.includes('data-claim-id="' + id + '"'), id)
  }
  assert.match(timeline, /October 1924/)
  assert.match(timeline, /On October 4, the first lots sold/)
  assert.match(timeline, /300 lots sold in three hours/)
  // The sources open under the six moments; what follows is about the moments themselves.
  const [told, sources] = timeline.split('</ol>')
  assert.match(sources, /View sources/)
  assert.doesNotMatch(told, /Big Grassy Key|26 business addresses|1929|Hurricane Helene/)
})
