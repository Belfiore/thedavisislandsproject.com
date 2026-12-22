// The After 1945 series: chapter data, evidence integrity, rights, videos and the house voice.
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
} from '../src/content/after-1945'
import { ChapterBody, SourcesDrawer, SeriesCard } from '../src/components/after-1945/series'
import { SeriesViewer } from '../src/components/creation/photos'

function passages(block: Block): { text: string[]; refs: Ref[] }[] {
  switch (block.kind) {
    case 'text':
      return [{ text: [block.heading ?? '', ...block.paragraphs], refs: block.refs }]
    case 'quote':
      return [{ text: [block.text, block.source], refs: block.refs }]
    case 'myth':
      return [{ text: [block.myth, block.record, ...block.body], refs: block.refs }]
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
    return [c.value, c.citation].join(' ')
  }
  if (id.startsWith('cfl-')) {
    const c = seriesConflicts.find((c) => c.id === id)!
    return [c.title, c.sides, c.reason, c.status].join(' ')
  }
  if (id.startsWith('evt-')) {
    const e = timeline.find((e) => e.id === id)!
    return [e.title, e.start, e.end ?? ''].join(' ')
  }
  if (id.startsWith('src-')) {
    const s = seriesSources.find((s) => s.id === id)!
    return [s.title, s.date, s.repository, s.note].join(' ')
  }
  return ''
}

test('every cited id exists, and every chapter has a title, deck and sources', () => {
  assert.equal(chapters.length, 10)
  for (const c of chapters) {
    assert.ok(c.title && c.deck && c.slug)
    const refs = chapterRefs(c)
    for (const id of refs.claims) assert.ok(seriesClaims.some((x) => x.id === id), id)
    for (const id of refs.conflicts) assert.ok(seriesConflicts.some((x) => x.id === id), id)
    for (const id of refs.events) assert.ok(timeline.some((x) => x.id === id), id)
    for (const id of refs.sources) assert.ok(seriesSources.some((x) => x.id === id), id)
    for (const id of refs.photos) assert.ok(photo(id).src.startsWith('https://'), id)
    for (const id of refs.links) assert.ok(seriesLinks.some((x) => x.id === id), id)
    assert.ok(refs.claims.length + refs.sources.length > 0, c.slug)
  }
})

test('numbers in the copy appear in a cited record', () => {
  for (const c of chapters) {
    for (const block of c.blocks) {
      for (const passage of passages(block)) {
        const hay = passage.refs.map(recordText).join(' ')
        for (const text of passage.text) {
          for (const raw of text.match(/\d[\d,.]*/g) ?? []) {
            const n = raw.replace(/[.,]+$/, '')
            const bare = n.replace(/,/g, '')
            assert.ok(hay.includes(n) || hay.includes(bare), `${c.slug}: ${n} not in cited records for "${text}"`)
          }
        }
      }
    }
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
      assert.ok(sentence.split(/\s+/).filter(Boolean).length <= 40, 'Long sentence: ' + sentence)
  }
  const pages = ['series.tsx'].map((f) => readFileSync('src/components/after-1945/' + f, 'utf8'))
  for (const source of pages) assert.ok(!source.includes('—'), 'Em dash in a component')
})

test('the axe story is not published, and Flower of Tampa is not treated as island footage', () => {
  const copy = JSON.stringify({ series, chapters })
  assert.doesNotMatch(copy, /Schoepf|Albemarle|axe/i)
  const flower = chapters[0].blocks.find((b) => b.kind === 'myth')
  assert.ok(flower && flower.kind === 'myth')
  assert.match(flower.record, /Not confirmed/)
})

test('confirmed videos are linked, not copied, and photographs stay at their archives', () => {
  const ids = seriesLinks.map((l) => l.id)
  assert.ok(ids.includes('vid-1948-full'))
  assert.ok(ids.includes('vid-1948-excerpt'))
  assert.ok(ids.includes('vid-2007-makeover'))
  assert.ok(ids.includes('vid-2016-iteam'))
  for (const link of seriesLinks) {
    assert.match(link.page, /^https:\/\//)
    assert.match(link.rightsLabel, /Link only/)
  }
  for (const c of chapters)
    for (const id of chapterRefs(c).photos) {
      const p = photo(id)
      assert.match(p.src, /^https:\/\//)
      assert.ok(!p.src.includes('/public/'))
    }
})

test('chapters render with a sources drawer that lists the cited ids', () => {
  for (const c of chapters) {
    const refs = chapterRefs(c)
    const photos = refs.photos.map(photo)
    const body = renderToStaticMarkup(
      createElement(SeriesViewer, { photos, title: c.title, children: createElement(ChapterBody, { chapter: c }) }),
    )
    assert.doesNotMatch(body, /—/)
    const drawer = renderToStaticMarkup(createElement(SourcesDrawer, { chapter: c }))
    assert.match(drawer, /Sources &amp; Evidence/)
    for (const id of [...refs.claims, ...refs.conflicts, ...refs.sources]) assert.ok(drawer.includes(id), c.slug + ' drawer lacks ' + id)
  }
  const card = renderToStaticMarkup(createElement(SeriesCard))
  assert.ok(card.includes('href="/stories/after-1945"'))
  assert.equal(card.match(/href="\/stories\/after-1945\/[a-z0-9-]+"/g)?.length, 11)
})
