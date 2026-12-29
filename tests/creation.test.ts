// The Creation & Land Boom series: chapter data, evidence integrity, rights and the house voice.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  acreage,
  chapterRefs,
  chapters,
  eventDate,
  photo,
  series,
  seriesClaims,
  seriesConflicts,
  seriesSources,
  timeline,
  type Block,
  type Ref,
} from '../src/content/creation'
import { ChapterBody, SourcesDrawer, SeriesCard } from '../src/components/creation/series'
import { shownAs } from './support/commons'
import { SeriesViewer } from '../src/components/creation/photos'
import { essays } from '../src/content/essays'
import { disputes, group } from '../src/content/evidence'
import generated from '../src/content/creation.generated.json'

const PACK = 'research/stories/creation-1924-1926/catalog/'
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const packAssets = json(PACK + 'assets.json') as { id: string; url: string; rights_status: string; creator: string }[]
const packClaims = json(PACK + 'claims.json') as { id: string; value: string; evidence_class: string }[]
const packEvents = json(PACK + 'events.json') as { id: string }[]
const packSources = json(PACK + 'sources.json') as { id: string }[]
const readme = readFileSync('research/stories/creation-1924-1926/README.md', 'utf8')
const research = ['research/catalog/', 'research/auction/catalog/', 'research/stories/catalog/', 'research/dp-davis-houses/catalog/', 'research/landmarks/catalog/', 'research/branding/catalog/', PACK]
const allClaims = research.flatMap((p) => {
  try {
    return json(p + 'claims.json') as { id: string; value: string; evidence_class: string }[]
  } catch {
    return []
  }
})

/** Every string a reader sees in a block, with the ids behind it. */
function passages(block: Block): { text: string[]; refs: Ref[] }[] {
  switch (block.kind) {
    case 'text':
      return [{ text: [block.heading ?? '', ...block.paragraphs], refs: block.refs }]
    case 'quote':
      return [{ text: [block.text, block.source], refs: block.refs }]
    case 'myth':
      return [{ text: [block.myth, block.record, ...block.body], refs: block.refs }]
    case 'figures':
      return [{ text: [block.heading, ...block.items.flatMap((i) => [i.value, i.label]), block.note], refs: block.refs }]
    case 'accounts':
      return [
        { text: [block.heading, block.intro, block.note], refs: block.refs },
        ...block.groups.flatMap((g) => g.accounts.map((a) => ({ text: [a.who, a.text], refs: [...a.refs, ...block.refs] }))),
      ]
    default:
      return []
  }
}

/** The words of the records an id names, for checking numbers against. */
function recordText(id: Ref): string {
  if (id.startsWith('clm-')) {
    const c = seriesClaims.find((c) => c.id === id)!
    return [c.value, c.citation, c.start, c.end].join(' ')
  }
  if (id.startsWith('cfl-')) {
    const c = seriesConflicts.find((c) => c.id === id)!
    return [c.title, c.sides, c.reason, c.status].join(' ')
  }
  if (id.startsWith('evt-')) {
    const e = timeline.find((e) => e.id === id)!
    return [e.title, e.start, e.end].join(' ')
  }
  if (id.startsWith('src-')) {
    const s = seriesSources.find((s) => s.id === id)!
    return [s.title, s.date, s.repository].join(' ')
  }
  const p = generated.photos.find((p) => p.id === id)!
  return [p.title, p.date, p.dateNote].join(' ')
}
const digits = (s: string) => s.replace(/,/g, '')

test('six chapters, in order, each with a period, a deck, lead photographs and prose', () => {
  assert.deepEqual(
    chapters.map((c) => c.title),
    [
      'Two Muddy Islands',
      'The Promoter and the Machine',
      'Raising an Island From the Bay',
      'Three Hours on Franklin Street',
      'Stucco, Arches, and a Bridge',
      'One-Third Built, and Gone at Sea',
    ],
  )
  assert.deepEqual(chapters.map((c) => c.n), [1, 2, 3, 4, 5, 6])
  assert.equal(new Set(chapters.map((c) => c.slug)).size, 6)
  assert.equal(series.href, '/stories/creation-1924-1926')
  for (const c of chapters) {
    assert.ok(c.period && c.deck && c.lead.length, c.slug)
    assert.match(c.slug, /^[a-z0-9-]+$/)
    assert.ok(c.blocks.filter((b) => b.kind === 'text').length >= 3, c.slug + ' needs prose')
  }
  assert.deepEqual(chapters[0].lead, ['ast-9901', 'ast-9902'])
  assert.deepEqual(chapters[4].lead, ['ast-9903', 'ast-9904', 'ast-9905', 'ast-9906', 'ast-9907'])
  assert.deepEqual(chapters[5].lead, ['ast-9908'])
  assert.ok(chapters[2].blocks.some((b) => b.kind === 'acreage'))
})

test('every id a chapter cites exists in the compiled research, and every claim matches its catalog', () => {
  for (const c of chapters) {
    const refs = chapterRefs(c)
    for (const id of refs.claims) {
      const compiled = seriesClaims.find((x) => x.id === id)
      const original = allClaims.find((x) => x.id === id)
      assert.ok(compiled && original, id)
      assert.equal(compiled.value, original.value, id + ' changed wording')
      assert.equal(compiled.evidence_class, original.evidence_class, id + ' changed evidence class')
      assert.ok(compiled.source_refs.length, id)
    }
    for (const id of refs.conflicts) {
      const conflict = seriesConflicts.find((x) => x.id === id)
      // The public wording may leave the status out, and the drawer then prints none.
      assert.ok(conflict && conflict.title && conflict.sides && typeof conflict.status === 'string', id)
      assert.ok(readFileSync('research/reports/conflicts.md', 'utf8').includes('## ' + id + ' '), id)
    }
    for (const id of refs.events) assert.ok(timeline.some((e) => e.id === id), id)
    for (const id of refs.sources) assert.ok(seriesSources.some((s) => s.id === id && s.href), id)
    for (const block of c.blocks)
      for (const p of passages(block))
        for (const id of p.refs) {
          assert.match(id, /^(clm|cfl|evt|src|ast)-\d{4}$/, id)
          assert.ok(recordText(id) !== undefined, id)
        }
  }
  // The pack's own records are all used somewhere in the series.
  const cited = new Set(chapters.flatMap((c) => Object.values(chapterRefs(c)).flat()))
  for (const a of packAssets) assert.ok(cited.has(a.id), a.id + ' is not shown')
  for (const s of packSources) assert.ok(cited.has(s.id), s.id + ' is not cited')
  const used = packClaims.filter((c) => cited.has(c.id)).length
  assert.equal(used, packClaims.length, 'every pack claim is cited')
})

test('every number in a passage appears in a record that passage cites', () => {
  for (const c of chapters)
    for (const block of c.blocks)
      for (const { text, refs } of passages(block)) {
        const haystack = digits(refs.map(recordText).join(' '))
        for (const line of text)
          for (const match of line.matchAll(/\$?(\d[\d,]*(?:\.\d+)?)(M\b| million)?/g)) {
            const raw = digits(match[1])
            if (!raw.includes('.') && Number(raw) < 10) continue
            const expanded = match[2] === 'M' ? String(Math.round(Number(raw) * 1e6)) : raw
            assert.ok(
              haystack.includes(raw) || haystack.includes(expanded),
              `${c.slug}: “${match[0]}” in “${line.slice(0, 80)}” is not in ${refs.join(', ')}`,
            )
          }
      }
  for (const row of acreage) {
    const text = digits(row.refs.map(recordText).join(' '))
    assert.ok(text.includes(String(row.acres)), row.label)
  }
})

test('the acreage card keeps every measurement and marks the 875-acre figure unverified', () => {
  assert.deepEqual(
    acreage.map((r) => r.acres),
    [113.5, 129.7, 800, 825, 851.8, 862.4, 875],
  )
  assert.equal(acreage.find((r) => r.acres === 875)!.evidence, 'unverified_assertion')
  assert.equal(acreage.find((r) => r.acres === 800)!.evidence, 'verified_primary_fact')
})

test('Myth vs. Record callouts cover the five local legends the evidence overturns', () => {
  const myths = chapters.flatMap((c) =>
    c.blocks.flatMap((b) => (b.kind === 'myth' ? [{ chapter: c.n, ...b }] : [])),
  )
  const find = (ref: string) => myths.find((m) => m.refs.includes(ref))
  assert.equal(find('cfl-0001')?.chapter, 1)
  assert.match(find('cfl-0001')!.myth, /Big and Little Grassy Key/)
  assert.match(find('cfl-0001')!.record, /Grassy Island and Depot Key/)
  assert.equal(find('clm-2203')?.chapter, 4)
  assert.match(find('clm-2203')!.myth, /auction/i)
  assert.ok(find('clm-2203')!.body.join(' ').includes('1954'))
  assert.equal(find('cfl-9901')?.chapter, 5)
  assert.match(find('cfl-9901')!.body.join(' '), /Ballast Point/)
  assert.equal(find('cfl-9902')?.chapter, 5)
  assert.match(find('cfl-9902')!.myth, /Columbus Drive/)
  assert.match(find('cfl-9902')!.record, /Columbia Drive/)
  assert.equal(find('cfl-0007')?.chapter, 3)
  assert.match(find('cfl-0007')!.myth, /875/)
})

test('conflicting accounts stand side by side: Davis’s disappearance and the Bay Isle architect', () => {
  const accounts = chapters.flatMap((c) => c.blocks.flatMap((b) => (b.kind === 'accounts' ? [b] : [])))
  const davis = accounts.find((a) => a.refs.includes('cfl-9903'))!
  const words = JSON.stringify(davis)
  for (const term of ['October 12', 'October 13', 'Zehring', 'Gehring', 'Delaney', 'suicide', 'Foul play', 'staged', 'D42'])
    assert.ok(words.includes(term), term)
  assert.ok(davis.groups.every((g) => g.accounts.length >= 2))
  const bayIsle = accounts.find((a) => a.refs.includes('cfl-0012'))!
  assert.ok(JSON.stringify(bayIsle).includes('Martin L. Hampton'))
  assert.ok(JSON.stringify(bayIsle).includes('M. Leo Elliott'))
})

test('photographs load from their verified addresses and carry full credits and rights', () => {
  for (const a of packAssets) {
    const p = photo(a.id)
    // The verified file itself, at a size that Wikimedia cuts and that is smaller than the original.
    assert.equal(p.src, shownAs(a.url, 1280), a.id + ' must use the verified file')
    assert.equal(p.creator, a.creator)
    assert.ok(p.date && p.repository && p.page.startsWith('https://commons.wikimedia.org/wiki/'), a.id)
  }
  for (const id of ['ast-9901', 'ast-9902', 'ast-9908']) {
    assert.equal(photo(id).rightsLabel, 'Public domain')
    assert.equal(photo(id).license, null)
  }
  for (const id of ['ast-9903', 'ast-9904', 'ast-9905', 'ast-9906', 'ast-9907']) {
    assert.match(photo(id).rightsLabel, /^CC BY(-SA)? \d\.\d$/)
    assert.match(photo(id).license!, /^https:\/\/creativecommons\.org\/licenses\/by(-sa)?\/\d\.\d\/$/)
    assert.match(photo(id).credit, /^Photograph by .+, CC BY/)
  }
  for (const c of chapters)
    for (const id of chapterRefs(c).photos) {
      const p = photo(id)
      assert.match(p.src, /^https:\/\//, id + ' must not be copied into public/')
      assert.ok(p.creator && p.date && p.repository && p.rightsLabel && p.page, id)
    }
})

test('the copy keeps the house voice: no em dashes, no hype, short sentences', () => {
  const strings = [
    series.title,
    series.deck,
    ...chapters.flatMap((c) => [c.title, c.period, c.deck, ...c.blocks.flatMap((b) => passages(b).flatMap((p) => p.text))]),
    ...acreage.flatMap((r) => [r.label, r.basis]),
  ]
  const hype = /\b(stunning|incredible|amazing|dramatic|breathtaking|iconic|legendary|epic|unprecedented|revolutionary|jaw-dropping|must-see)\b/i
  for (const s of strings) {
    assert.ok(!s.includes('—') && !s.includes('–'), 'Dash in: ' + s)
    assert.doesNotMatch(s, hype)
    for (const sentence of s.split(/(?<=[.!?])\s+/))
      assert.ok(sentence.split(/\s+/).length <= 40, 'Long sentence: ' + sentence)
  }
  const pages = ['series.tsx', 'photos.tsx', 'timeline.tsx'].map((f) => readFileSync('src/components/creation/' + f, 'utf8'))
  for (const source of pages) assert.ok(!source.includes('—'), 'Em dash in a component')
})

test('the master timeline runs 1860 to 1934 with precision and evidence for every event', () => {
  const ids = timeline.map((e) => e.id)
  for (const e of packEvents) assert.ok(ids.includes(e.id), e.id)
  for (let n = 1; n <= 32; n++) {
    const id = 'evt-' + String(n).padStart(4, '0')
    if (id === 'evt-0028') assert.ok(!ids.includes(id), 'evt-0028 is 1945, outside the range')
    else assert.ok(ids.includes(id), id)
  }
  for (const id of ['evt-1201', 'evt-1202', 'evt-1203']) assert.ok(ids.includes(id), id)
  const starts = timeline.map((e) => e.start)
  assert.deepEqual(starts, [...starts].sort())
  assert.ok(+starts[0].slice(0, 4) >= 1860 && +starts.at(-1)!.slice(0, 4) <= 1934)
  for (const e of timeline) {
    assert.ok(e.precision && e.evidence_class, e.id)
    const row = readme.match(new RegExp('\\| `' + e.id + '` \\|[^\\n]*\\| (\\w+) \\|\\n'))
    if (row) assert.equal(e.evidence_class, row[1], e.id + ' differs from the master table')
    assert.equal(e.graded, !!row, e.id)
  }
})

test('dates read as intervals that include the start and exclude the end', () => {
  assert.equal(eventDate('1924-10-04', '1924-10-05', 'day'), 'October 4, 1924')
  assert.equal(eventDate('1924-10-13', '1924-10-15', 'range'), 'October 13 to 14, 1924')
  assert.equal(eventDate('1924-10-06', '1924-10-11', 'range'), 'October 6 to 10, 1924')
  assert.equal(eventDate('1874', '1880', 'range'), '1874 to 1879')
  assert.equal(eventDate('1924-02', '1924-03', 'month'), 'February 1924')
  assert.equal(eventDate('1905', null, 'approximate'), 'About 1905')
  assert.equal(eventDate('1913', '1914', 'year'), '1913')
  assert.equal(eventDate('1926-10-12', '1926-10-14', 'range'), 'October 12 to 13, 1926')
})

test('chapters render with credits under every photograph and a complete evidence drawer', () => {
  for (const c of chapters) {
    const refs = chapterRefs(c)
    const photos = refs.photos.map(photo)
    const body = renderToStaticMarkup(
      createElement(SeriesViewer, { photos, title: c.title, children: createElement(ChapterBody, { chapter: c }) }),
    )
    const figures = body.match(/<figure class="seriesFigure/g) ?? []
    assert.equal(figures.length, photos.length, c.slug)
    for (const p of photos) {
      const at = body.indexOf('data-asset="' + p.id + '"')
      assert.ok(at >= 0, p.id)
      const figure = body.slice(at, body.indexOf('</figure>', at))
      for (const field of ['creator', 'date', 'repository', 'license'])
        assert.ok(figure.includes('data-credit="' + field + '"'), p.id + ' ' + field)
    }
    assert.doesNotMatch(body, /—/)
    const drawer = renderToStaticMarkup(createElement(SourcesDrawer, { chapter: c }))
    assert.match(drawer, /Sources &amp; Evidence/)
    for (const id of [...refs.claims, ...refs.conflicts, ...refs.sources, ...refs.photos])
      assert.ok(drawer.includes(id), c.slug + ' drawer lacks ' + id)
    for (const p of photos) assert.ok(drawer.includes(p.rightsLabel), p.id)
  }
  const card = renderToStaticMarkup(createElement(SeriesCard))
  assert.ok(card.includes('href="/stories/creation-1924-1926"'))
  assert.equal(card.match(/href="\/stories\/creation-1924-1926\/[a-z-]+"/g)?.length, 7)
})

test('the Majestic essay cites the full cfl-9903 dispute, never clm-8222 on its own', () => {
  for (const passage of essays.S008) assert.ok(!passage.references.includes('clm-8222'))
  assert.ok(essays.S008.some((p) => p.references.includes('cfl-9903')))
  assert.ok('cfl-9903' in disputes)
  const ids = group('cfl-9903').map((c) => c.id)
  for (const id of ['clm-8215', 'clm-8216', 'clm-8218', 'clm-8219', 'clm-8222']) assert.ok(ids.includes(id), id)
})
