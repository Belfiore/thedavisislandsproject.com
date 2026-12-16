import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import About from '../src/app/about/page'
import { Evidence } from '../src/components/evidence'
import { BusinessRecord } from '../src/components/commercial'
import { MapNote, PeriodRecord } from '../src/atlas/period'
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
import { stories } from '../src/content/stories'
import spatial from '../src/content/spatial.generated.json'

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
const allClaims = JSON.parse(readFileSync('research/catalog/claims.json', 'utf8')) as typeof claims
const allSources = JSON.parse(readFileSync('research/catalog/sources.json', 'utf8')) as {
  id: string
  url?: string
}[]
function audit(html: string) {
  const parts = html
    .split('class="statement"')
    .slice(1)
    .map((p) => p.split('<small class="claimKey">')[0])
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
        part.includes('class="evidenceLabel">' + labels[kind] + '</strong>'),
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
const render = (id: string) => renderToStaticMarkup(createElement(Evidence, { id }))
test('publication gate verifies rendered claim IDs, catalog citations and visible confidence labels', () => {
  const sections = [
    ...stories.flatMap((s) => s.sections),
    ...places.flatMap((p) => p.sections),
    ...Object.keys(disputes),
  ]
  for (const id of new Set(sections)) audit(render(id))
  for (const c of claims) {
    assert.equal(c.value, allClaims.find((r) => r.id === c.id)?.value)
    assert.equal(c.label, labels[c.evidence_class])
    assert.ok(c.source_refs.length > 0)
    c.source_refs.forEach((id) => assert.ok(source(id).href))
    if (!c.conflict_refs.length) audit(render(c.id))
  }
  for (const year of yearStops) {
    const html = renderToStaticMarkup(createElement(PeriodRecord, { year }))
    if (html) audit(html)
  }
  for (const item of observationsIn())
    audit(renderToStaticMarkup(createElement(BusinessRecord, { item })))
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
  const records = JSON.parse(readFileSync('research/catalog/assets.json', 'utf8')) as {
    id: string
    rights_status: string
    title: string
    date_as_cataloged: string
    url: string
    source_refs: string[]
  }[]
  for (const a of assets) {
    const r = records.find((r) => r.id === a.assetId)!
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
  const note = renderToStaticMarkup(createElement(MapNote, { year: 1927 }))
  for (const term of [
    'Approximate',
    '11.5',
    'Preview only',
    'Interpretation',
    '70%',
    'src-0023',
    'src-0034',
  ])
    assert.ok(note.includes(term))
  for (const layer of spatial.layers) {
    assert.ok(layer.start < layer.end)
    assert.deepEqual(layer.points[0], layer.points.at(-1))
    assert.ok(layer.points.every(([x, y]) => x < -82 && x > -83 && y > 27 && y < 28))
  }
})

test('historical layer notes and commercial cards retain their linked evidence', () => {
  for (const year of [1879, 1921, 1927]) {
    const note = renderToStaticMarkup(createElement(MapNote, { year }))
    const id = note.match(/data-claim-id="(clm-\d+)"/)?.[1]
    assert.ok(id)
    const original = allClaims.find((c) => c.id === id)
    assert.ok(original)
    assert.ok(note.includes(labels[original.evidence_class]))
    for (const ref of original.source_refs) assert.ok(note.includes('data-source-id="' + ref + '"'))
  }
  for (const row of observationsIn()) {
    for (const compact of [true, false]) {
      const html = renderToStaticMarkup(createElement(BusinessRecord, { item: row, compact }))
      audit(html)
      assert.ok(html.includes('data-claim-id="' + row.claimId + '"'))
      assert.ok(html.includes('data-building="' + row.buildingId + '"'))
      for (const obs of row.observations)
        assert.ok(html.includes('data-source-id="' + obs.sourceId + '"'))
    }
  }
})

test('story and place history sections accept only catalog references', () => {
  for (const record of [...stories, ...places]) {
    for (const ref of record.sections) {
      assert.match(ref, /^(?:clm|cfl)-[0-9]{4}$/)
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

test('the illustrated About timeline keeps the formal names and cited history', () => {
  const html = renderToStaticMarkup(createElement(About))
  const timeline = html.split('class="abTime"')[1].split('</section>')[0]
  audit(timeline)
  for (const id of ['clm-0003', 'clm-0008', 'clm-0055', 'clm-0105', 'clm-0049', 'clm-0101']) {
    assert.ok(timeline.includes('data-claim-id="' + id + '"'), id)
  }
  assert.match(timeline, /October 4, 1924/)
  assert.match(timeline, /300 lots sold in three hours/)
  assert.doesNotMatch(timeline, /Big Grassy Key|26 business addresses|1929|Hurricane Helene/)
})
