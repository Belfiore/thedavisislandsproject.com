// The After the Boom series: chapter data, evidence integrity, rights and the house voice.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  chapterRefs,
  chapters,
  photo,
  series,
  seriesClaims,
  seriesConflicts,
  seriesLinks,
  seriesSources,
  timeline,
  type Block,
  type Ref,
} from '../src/content/interwar'
import { ChapterBody, SeriesCard, SourcesDrawer } from '../src/components/interwar/series'
import { SeriesViewer } from '../src/components/creation/photos'
import generated from '../src/content/interwar.generated.json'

const PACK = 'research/stories/interwar-1927-1945/catalog/'
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const packAssets = json(PACK + 'assets.json') as { id: string; rights_status: string }[]
const packClaims = json(PACK + 'claims.json') as { id: string; value: string; evidence_class: string }[]
const packSources = json(PACK + 'sources.json') as { id: string }[]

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
  const p = generated.photos.find((row) => row.id === id) ?? generated.links.find((row) => row.id === id)!
  return [p.title, p.date, p.dateNote].join(' ')
}
const digits = (s: string) => s.replace(/,/g, '')

test('five chapters, in order, each with a period, a deck, and prose', () => {
  assert.deepEqual(
    chapters.map((c) => c.title),
    ['Finished on Paper', 'A Hospital on the Park', 'Bridge, Golf, and the Pool', 'The Downtown Airport', 'The Island in Wartime'],
  )
  assert.deepEqual(
    chapters.map((c) => c.n),
    [1, 2, 3, 4, 5],
  )
  assert.equal(series.href, '/stories/interwar-1927-1945')
  for (const c of chapters) {
    assert.ok(c.period && c.deck && c.lead.length, c.slug)
    assert.match(c.slug, /^[a-z0-9-]+$/)
    assert.ok(c.blocks.filter((b) => b.kind === 'text').length >= 3, c.slug + ' needs prose')
  }
})

test('every id a chapter cites exists, and every pack claim and asset is used', () => {
  for (const c of chapters) {
    const refs = chapterRefs(c)
    for (const id of refs.claims) {
      const compiled = seriesClaims.find((x) => x.id === id)
      const original = packClaims.find((x) => x.id === id) ?? compiled
      assert.ok(compiled, id)
      if (packClaims.some((x) => x.id === id)) {
        assert.equal(compiled.value, original!.value, id + ' changed wording')
        assert.equal(compiled.evidence_class, original!.evidence_class, id + ' changed evidence class')
      }
    }
    for (const id of refs.conflicts) {
      const conflict = seriesConflicts.find((x) => x.id === id)
      // The public wording may leave the status out, and the drawer then prints none.
      assert.ok(conflict && conflict.title && conflict.sides && typeof conflict.status === 'string', id)
    }
    for (const id of refs.events) assert.ok(timeline.some((e) => e.id === id), id)
    for (const id of refs.sources) assert.ok(seriesSources.some((s) => s.id === id && s.href), id)
    for (const block of c.blocks)
      for (const p of passages(block))
        for (const id of p.refs) {
          assert.match(id, /^(clm|cfl|evt|src|ast)-\d{4,}$/, id)
          assert.ok(recordText(id), id)
        }
  }
  const cited = new Set(chapters.flatMap((c) => Object.values(chapterRefs(c)).flat()))
  for (const a of packAssets) assert.ok(cited.has(a.id), a.id + ' is not shown or linked')
  for (const s of packSources) assert.ok(cited.has(s.id), s.id + ' is not cited')
  assert.equal(packClaims.filter((c) => cited.has(c.id)).length, packClaims.length, 'every pack claim is cited')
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
            assert.ok(haystack.includes(raw), `${c.slug}: “${match[0]}” in “${line.slice(0, 90)}” is not in ${refs.join(', ')}`)
          }
      }
})

test('disputed figures stay unsettled, and unconfirmed films are not shown as footage', () => {
  const words = chapters.flatMap((c) => c.blocks.flatMap((b) => passages(b).flatMap((p) => p.text))).join(' ')
  assert.match(words, /180 beds/)
  assert.match(words, /186 beds/)
  assert.match(words, /250 beds/)
  assert.match(words, /opening year is not settled|opening year is still unsettled/i)
  assert.match(words, /not confirmed as footage of Davis Islands|not shown here as footage of Davis Islands/)
  assert.ok(!generated.photos.some((p) => p.id === 'ast-12010' || p.id === 'ast-12011' || p.id === 'ast-12009'))
  assert.equal(seriesLinks.find((l) => l.id === 'ast-12009')?.display, 'link')
  assert.match(seriesLinks.find((l) => l.id === 'ast-12011')!.note, /Not confirmed/)
})

test('shown photographs use repository addresses and link-only items have no image address', () => {
  for (const p of generated.photos) {
    assert.equal(p.display, 'image')
    assert.match(p.src, /^https:\/\//)
    assert.ok(photo(p.id).src.startsWith('https://'))
  }
  for (const item of generated.links) {
    assert.equal(item.display, 'link')
    assert.equal('src' in item, false)
    assert.match(item.page, /^https:\/\//)
  }
})

test('the copy keeps the house voice: no em dashes, no hype, short sentences', () => {
  const strings = [
    series.title,
    series.deck,
    ...chapters.flatMap((c) => [c.title, c.period, c.deck, ...c.blocks.flatMap((b) => passages(b).flatMap((p) => p.text))]),
  ]
  const hype = /\b(stunning|incredible|amazing|dramatic|breathtaking|iconic|legendary|epic|unprecedented|revolutionary|jaw-dropping|must-see)\b/i
  for (const s of strings) {
    assert.ok(!s.includes('—') && !s.includes('–'), 'Dash in: ' + s)
    assert.doesNotMatch(s, hype)
    for (const sentence of s.split(/(?<=[.!?])\s+/))
      assert.ok(sentence.split(/\s+/).length <= 40, 'Long sentence: ' + sentence)
  }
})

test('chapters render with credits, link-only cards, and an evidence drawer', () => {
  for (const c of chapters) {
    const refs = chapterRefs(c)
    const photos = refs.photos.map(photo)
    const body = renderToStaticMarkup(
      createElement(SeriesViewer, { photos, title: c.title, children: createElement(ChapterBody, { chapter: c }) }),
    )
    for (const p of photos) assert.ok(body.includes('data-asset="' + p.id + '"'), p.id)
    for (const id of refs.links) {
      assert.ok(body.includes('data-asset="' + id + '"'), id)
      assert.ok(body.includes('data-display="link"'), id)
    }
    assert.doesNotMatch(body, /<video|youtube\.com\/embed/)
    const drawer = renderToStaticMarkup(createElement(SourcesDrawer, { chapter: c }))
    for (const id of [...refs.claims, ...refs.conflicts, ...refs.sources, ...refs.photos, ...refs.links])
      assert.ok(drawer.includes(id), c.slug + ' drawer lacks ' + id)
  }
  const card = renderToStaticMarkup(createElement(SeriesCard))
  assert.ok(card.includes('href="/stories/interwar-1927-1945"'))
  assert.equal(card.match(/href="\/stories\/interwar-1927-1945\/[a-z-]+"/g)?.length, 6)
})
