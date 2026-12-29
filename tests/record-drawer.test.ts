// The shared record drawer (src/components/record): numbering and citing sources, the photographs
// a record may show, and the F-4C crash as an event record.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createElement as h, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  citeLabel,
  citeNumbers,
  citeText,
  dateWords,
  numbering,
  orderIds,
  orderSources,
  runs,
  sourceByline,
  type RecordSource,
} from '../src/components/record/sources'
import { CitationScope, Cite, SourceNotes } from '../src/components/record/citations'
import { RecordDrawer } from '../src/components/record/drawer'
import { ExternalPhotos, RecordMedia } from '../src/components/record/media'
import PhotoViewer from '../src/components/gallery/photo-viewer'
import { yearWord } from '../src/components/gallery/year-word'
import { Overview } from '../src/components/record/parts'
import { otpCard } from '../src/components/record/catalog'
import { eventDate, eventRecord } from '../src/content/event-records'
import { eventPhotos, otpEntries, photosOfEvent } from '../src/content/old-tampa-photos'
import { Panel } from '../src/components/panel'
import { spotPlace } from '../src/content/directory'
import type { View } from '../src/atlas/scene'

const source = (id: string, rest: Partial<RecordSource> = {}): RecordSource => ({
  id,
  title: 'Title ' + id,
  ...rest,
})
const known = new Map(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => [id, source(id)]))

test('sources are numbered once, in the order a reader meets them', () => {
  assert.deepEqual(orderIds([['b', 'a'], null, ['a', 'c'], false, ['b']]), ['b', 'a', 'c'])
  // Unknown ids are dropped, never shown as an empty note; uncited sources follow the cited ones.
  const ordered = orderSources(
    [
      ['c', 'x'],
      ['a', 'c'],
    ],
    (id) => known.get(id),
    ['f', 'a'],
  )
  assert.deepEqual(
    ordered.map((s) => s.id),
    ['c', 'a', 'f'],
  )
  const numbers = numbering(ordered)
  assert.deepEqual(citeNumbers(['f', 'c', 'c', 'zz'], numbers), [1, 3])
})

test('citations read as short runs, and are named by the figures they show', () => {
  assert.deepEqual(runs([1, 2, 3, 5, 7, 8]), [
    [1, 3],
    [5, 5],
    [7, 8],
  ])
  assert.equal(citeText([1, 2, 3, 5, 7, 8]), '1–3, 5, 7, 8')
  assert.equal(citeText([4]), '4')
  assert.equal(citeLabel([2]), 'Source 2')
  // A range is in the name as it is written on the page, dash and all (WCAG 2.5.3). "Sources 1 to 4" named a link
  // that shows "1–4", and a name may not reword what is shown.
  assert.equal(citeLabel([1, 2, 3, 4]), 'Sources 1–4')
  assert.match(citeLabel([1, 3]), /^Sources 1 and 3$/)
  assert.equal(citeLabel([1, 2, 3, 5, 7, 8]), 'Sources 1–3, 5, 7 and 8')
  // Whatever the numbers, each piece that is shown is a piece of the name, whole and in the same order.
  const words = (text: string) => text.split(/[^0-9A-Za-z–]+/).filter(Boolean)
  for (const numbers of [
    [7],
    [1, 2],
    [1, 2, 3],
    [8, 9, 10],
    [1, 3, 4, 5, 9],
    [2, 3, 4, 6, 7, 8, 9, 12],
  ]) {
    const shown = words(citeText(numbers))
    const named = words(citeLabel(numbers)).filter((word) => word !== 'and')
    assert.deepEqual(named.slice(1), shown, citeLabel(numbers))
  }
})

test('dates are written at the precision the record gives', () => {
  assert.equal(dateWords('1966-05-26'), 'May 26, 1966')
  assert.equal(dateWords('1926-11'), 'November 1926')
  assert.equal(dateWords('c. 1926'), 'c. 1926')
  assert.equal(dateWords('1950s'), '1950s')
  assert.equal(dateWords(undefined), '')
  assert.equal(eventDate('26 May 1966, about 8:00 AM'), 'May 26, 1966, about 8:00 AM')
  assert.equal(
    sourceByline(
      source('a', { author: 'Tampa Tribune', publisher: 'Tampa Tribune', date: '1926-03-14' }),
    ),
    'Tampa Tribune · March 14, 1926',
  )
})

/** A small record in the drawer, rendered on the server. */
function record(children: ReactNode, sources: RecordSource[]) {
  return renderToStaticMarkup(
    h(CitationScope, {
      prefix: 't',
      sources,
      children: h(RecordDrawer, {
        id: 't',
        recordKey: 't',
        where: 'explore',
        kind: 'Historical event',
        title: 'A record',
        meta: ['May 26, 1966', false, '695 Geneva Place'],
        back: 'All places',
        onClose() {},
        closeLabel: 'Close record',
        children,
      }),
    }),
  )
}

test('every record has the same bar, header and numbered sources', () => {
  const sources = orderSources([['a', 'b', 'c'], ['b']], (id) => known.get(id))
  const html = record(
    [
      h(Overview, {
        key: 'o',
        passages: [
          { text: 'First.', cite: ['a', 'b', 'c'] },
          { text: 'Second.', cite: ['b'] },
        ],
      }),
      h(SourceNotes, { key: 's' }),
    ],
    sources,
  )
  // The bar: back to the list, copy link, expand, close; the header: kind, title, date · place.
  assert.match(html, /<button type="button" class="lmBack">.*All places<\/button>/)
  assert.match(html, /aria-label="Copy link to this record"[^>]*data-share/)
  assert.match(html, /aria-label="Expand the record to full screen"/)
  assert.match(html, /aria-label="Close record"/)
  assert.match(
    html,
    /<p class="lmKind">Historical event<\/p><h2 id="t-title" tabindex="-1">A record<\/h2>/,
  )
  assert.match(
    html,
    /<p class="rdMeta"><span>May 26, 1966<\/span><span>695 Geneva Place<\/span><\/p>/,
  )
  assert.equal(html.match(/<h2/g)!.length, 1)
  // Citations: a run of three is one range; a source cited twice keeps its number.
  assert.match(
    html,
    /First\.<sup class="rdCite" data-cite-text="1–3"><a href="#t-ref-1"[^>]*aria-label="Sources 1–3"[^>]*>1–3<\/a>/,
  )
  assert.match(html, /Second\.<sup class="rdCite" data-cite-text="2"><a href="#t-ref-2"/)
  // The list: folded, counted, numbered in reading order, each note reachable by its number.
  assert.match(
    html,
    /<details class="lmDetails lmSources rdSources" data-sources="3"><summary>View sources \(3\)<\/summary>/,
  )
  const notes = [...html.matchAll(/<li id="t-ref-(\d)" tabindex="-1" data-source-id="(\w)"/g)].map(
    (m) => m[1] + m[2],
  )
  assert.deepEqual(notes, ['1a', '2b', '3c'])
})

test('a button that opens a photograph is named by what it holds, and takes no aria-label', () => {
  const photo = (n: number) => ({
    id: 'p' + n,
    src: 'https://archive.example/' + n + '.jpg',
    alt: 'What photograph ' + n + ' shows',
    date: 'May ' + n + ', 1930',
    year: 1930,
    title: 'View ' + n,
    credit: 'An archive',
  })
  // Six photographs: one leads, three are previewed, and the last preview carries the count of the other two.
  const html = record(
    h(RecordMedia, { title: 'A place', items: [1, 2, 3, 4, 5, 6].map(photo) }),
    [],
  )
  const buttons = [
    ...html.matchAll(/<button[^>]*data-photo-open="(p\d)"[^>]*>([\s\S]*?)<\/button>/g),
  ]
  assert.deepEqual(
    buttons.map((m) => m[1]),
    ['p1', 'p2', 'p3', 'p4'],
  )
  for (const [tag, id, inside] of buttons) {
    // An aria-label would stand in for everything in the button, and so leave out any words it shows (WCAG 2.5.3).
    assert.doesNotMatch(tag.slice(0, tag.indexOf('>')), /aria-label/, id)
    // What the button does, where its photograph stands in the set, what it is of and when: first, and not shown.
    const n = Number(id.slice(1))
    assert.ok(
      inside.startsWith(
        `<span class="srOnly">Open photograph ${n} of 6: View ${n}, May ${n}, 1930</span>`,
      ),
      id,
    )
    // The picture adds nothing to that name, and nothing in the button is kept from it.
    assert.match(inside, /<img [^>]*alt=""/, id)
    assert.doesNotMatch(inside, /aria-hidden="true"[^>]*>[^<]*[0-9A-Za-z]/, id)
  }
  // The count is read with the words that say what it counts.
  assert.match(
    buttons[3][2],
    /<span class="pcMore"><span class="srOnly"> · <\/span>\+2<span class="srOnly"> more photographs<\/span><\/span>$/,
  )
  for (const [, id, inside] of buttons.slice(0, 3)) assert.doesNotMatch(inside, /pcMore/, id)
})

test('a thumbnail of the opened gallery shows the year as its date writes it, a decade as a decade', () => {
  // The year of a date, with whatever is written on to it. "1970" alone would be the year 1970, which a record
  // dated to a decade does not say, and it is no word of a name that says "1970s" (WCAG 2.5.3).
  const written: [string, string | undefined][] = [
    ['1970s', '1970s'],
    ['circa mid-1960s', '1960s'],
    ['About 1930s', '1930s'],
    ['c. 1920s', '1920s'],
    ['1926', '1926'],
    ['May 26, 1966', '1966'],
    ['November 1926', '1926'],
    ['c. 1925–26', '1925'],
    ['1926–1927', '1926'],
    ['1926?', '1926'],
    ['1926 (catalog date)', '1926'],
    ['Undated', undefined],
    ['', undefined],
  ]
  for (const [date, word] of written) assert.equal(yearWord(date), word, date)

  const dates = ['1970s', 'June 24, 1941', 'circa mid-1960s', '1926', 'Undated']
  const items = dates.map((date, n) => ({
    id: 'p' + (n + 1),
    src: 'https://archive.example/' + (n + 1) + '.jpg',
    alt: 'What photograph ' + (n + 1) + ' shows',
    date,
    year: Number(date.match(/\d{4}/)?.[0] ?? 0),
    title: 'View ' + (n + 1),
    credit: 'An archive',
  }))
  const html = renderToStaticMarkup(
    h(PhotoViewer, { title: 'A place', items, index: 0, onIndex() {}, onClose() {} }),
  )
  const thumbs = [
    ...html.matchAll(
      /<button type="button"[^>]*aria-label="([^"]*)"[^>]*data-strip="(p\d)"[^>]*>[\s\S]*?<span aria-hidden="true">([^<]*)<\/span><\/button>/g,
    ),
  ].map(([, name, id, shown]) => ({ name, id, shown }))
  assert.deepEqual(
    thumbs.map((t) => t.shown),
    ['1970s', '1941', '1960s', '1926', ''],
  )
  const words = (text: string): string[] => text.match(/[\p{L}\p{N}]+/gu) ?? []
  thumbs.forEach(({ name, id, shown }, n) => {
    // Named by where it stands, what it is of and its date as the record writes it.
    assert.equal(name, `Photograph ${n + 1} of 5: View ${n + 1}, ${dates[n]}`, id)
    // What its corner shows is a word of that name, whole. "1970" is no word of "1970s".
    if (shown) assert.ok(words(name).includes(shown), `"${shown}" in "${name}"`)
  })
})

test('a record with nothing to show draws no empty frame', () => {
  assert.equal(
    record(h(RecordMedia, { title: 'Nothing', items: [] }), []).includes('rdMedia'),
    false,
  )
  assert.equal(record(h(SourceNotes), []).includes('rdSources'), false)
  assert.equal(record(h(Cite, { ids: ['a'] }), []).includes('rdCite'), false)
})

test('photographs held elsewhere are links to the original, never images', () => {
  const cards = otpEntries.slice(0, 4).map(otpCard)
  const html = renderToStaticMarkup(h(ExternalPhotos, { items: cards }))
  assert.doesNotMatch(html, /<img/)
  assert.match(html, /4 photographs held elsewhere/)
  assert.match(html, /Old Tampa Photos does not permit copies, so they are not shown here/)
  // Two cards, then a control for the rest.
  assert.equal(html.match(/data-external="/g)!.length, 2)
  assert.match(html, /Show 2 more/)
  for (const c of cards.slice(0, 2)) {
    assert.ok(html.includes(`href="${c.url}" target="_blank" rel="noreferrer"`), c.id)
    assert.match(c.url, /^https:\/\/www\.oldtampaphotos\.com\//)
  }
})

test('event photographs are open-licensed, credited and never copied', () => {
  const research = JSON.parse(readFileSync('research/old-tampa-photos/catalog/assets.json', 'utf8'))
  const assets = (Array.isArray(research) ? research : research.assets) as {
    asset_id?: string
    id?: string
    rights_status: string
  }[]
  assert.ok(eventPhotos.length >= 3)
  for (const p of eventPhotos) {
    const asset = assets.find((a) => (a.asset_id ?? a.id) === p.asset_id)!
    assert.ok(asset, p.asset_id)
    assert.equal(asset.rights_status, 'CC BY-NC 3.0', p.asset_id)
    assert.deepEqual(p.licence, {
      name: 'CC BY-NC 3.0',
      href: 'https://creativecommons.org/licenses/by-nc/3.0/',
    })
    assert.match(p.image_url, /^https:\/\/digitalcommons\.usf\.edu\//, p.asset_id)
    assert.match(p.page_url, /^https:\/\/digitalcommons\.usf\.edu\//, p.asset_id)
    assert.ok(p.credit.startsWith(p.creator), p.asset_id)
    assert.ok(p.event_ids.length && p.source_ids.length, p.asset_id)
  }
  // Nothing that is link only or in copyright is compiled as a picture.
  const shown = new Set(eventPhotos.map((p) => p.asset_id))
  for (const a of assets)
    if (a.rights_status !== 'CC BY-NC 3.0') assert.ok(!shown.has(a.asset_id ?? a.id ?? ''))
})

test('the F-4C crash is a full event record', () => {
  const r = eventRecord('f-4c-phantom-crash-1966')!
  assert.equal(r.event.id, 'evt-11001')
  // The overview follows the Island Story: what happened, then the damage.
  assert.deepEqual(
    r.told.slice(0, 2).map((c) => c.id),
    ['clm-11035', 'clm-11038'],
  )
  // The accounts that disagree are kept, side by side.
  const dispute = r.disputes.find((d) => d.id === 'cfl-1101')!
  assert.ok(dispute.accounts.length >= 2)
  assert.deepEqual(
    r.photos.map((p) => p.asset_id),
    ['ast-11032', 'ast-11033', 'ast-11034'],
  )
  assert.deepEqual(r.photos, photosOfEvent('evt-11001'))
  assert.ok(r.elsewhere.some((e) => e.id === 'otp-21'))
})

test('the F-4C drawer leads with its photographs, cites its overview and keeps the dispute', () => {
  const place = spotPlace('f-4c-phantom-crash-1966')!
  assert.ok(place)
  const view = { place, year: 1966, village: false } as unknown as View
  const html = renderToStaticMarkup(h(Panel, { view, close() {} }))
  assert.match(html, /data-record="evt-11001"[^>]*data-event="f-4c-phantom-crash-1966"/)
  assert.match(html, /<p class="lmKind">Historical event<\/p>/)
  // Photographs first, then the overview; the link-only Old Tampa Photos entry after it.
  const media = html.indexOf('class="pcSet"')
  const overview = html.indexOf('data-overview')
  const elsewhere = html.indexOf('data-external="otp-21"')
  assert.ok(
    media > 0 && media < overview && overview < elsewhere,
    `${media} ${overview} ${elsewhere}`,
  )
  assert.equal(/data-photo-count="(\d+)"/.exec(html)![1], '3')
  assert.match(html.slice(overview, elsewhere), /<sup class="rdCite"/)
  assert.match(html, /View full record/)
  assert.match(html, /View sources \(\d+\)/)
  // No source is listed twice.
  const ids = [...html.matchAll(/-ref-\d+" tabindex="-1" data-source-id="([^"]+)"/g)].map(
    (m) => m[1],
  )
  assert.equal(new Set(ids).size, ids.length)
  // The compact record leaves the dispute to the full one, and says nothing it cannot source.
  assert.doesNotMatch(html, /What the record shows/)
})
