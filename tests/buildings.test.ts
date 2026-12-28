import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { BuildingStory } from '../src/components/story'
import { VillageStrip } from '../src/components/building-card'
import {
  alongStreet,
  dateConflicts,
  findBuildings,
  gapsOf,
  latest,
  newestFirst,
  noteOf,
  occupantLine,
  photographsOf,
  spanText,
  stayText,
  summaryOf,
  tally,
  village,
  yearOf,
} from '../src/content/village'
import { businessMedia, galleryOf, mediaOf, showsImage, takenText } from '../src/content/village-media'

/** A small reader for quoted CSV: commas, doubled quotes and line breaks inside a cell. */
function csv(file: string) {
  const rows: string[][] = [['']]
  let quoted = false
  const text = readFileSync(file, 'utf8')
  for (let i = 0; i < text.length; i++) {
    const row = rows.at(-1)!
    if (quoted && text[i] === '"' && text[i + 1] === '"') row[row.length - 1] += text[i++]
    else if (text[i] === '"') quoted = !quoted
    else if (text[i] === ',' && !quoted) row.push('')
    else if (text[i] === '\n' && !quoted) rows.push([''])
    else if (text[i] !== '\r') row[row.length - 1] += text[i]
  }
  const [head, ...body] = rows.filter((r) => r.length > 1)
  return body.map((r) => Object.fromEntries(head.map((key, i) => [key, r[i]])))
}
const timeline = csv('research/archive/village-occupancy-timeline.csv')
const story = (id: string, year = 2026) =>
  renderToStaticMarkup(createElement(BuildingStory, { id, year, open() {}, close() {} }))
const escape = (text: string) => renderToStaticMarkup(createElement('i', null, text)).slice(3, -4)
/** The markup of one business in the timeline. */
const entry = (html: string, id: string) =>
  html
    .split('<li class="stayEntry')
    .find((part) => part.includes(`data-occupancy="${id}"`))
    // The last card of a decade runs on past its list. A card holds no ordered list of its own.
    ?.split('</ol>')[0]
const occupancy = (id: string) => village.occupancies.find((o) => o.id === id)!
/** The note number of each source in a panel's numbered list of sources. */
const noteNumbers = (html: string) =>
  new Map(
    [...html.matchAll(/id="[^"]*-ref-(\d+)"[^>]*data-source-id="([^"]+)"/g)].map((m) => [m[2], Number(m[1])]),
  )
/** Every note number a piece of a panel cites, ranges ("2–5, 8") written out. */
const cited = (part: string) =>
  [...part.matchAll(/data-cite-text="([^"]+)"/g)].flatMap((m) =>
    m[1].split(', ').flatMap((run) => {
      const [a, b = a] = run.split('–').map(Number)
      return Array.from({ length: b - a + 1 }, (_, i) => a + i)
    }),
  )
/** A section's heading, whatever its attributes. */
const heading = (title: string) => new RegExp(`<h3[^>]*>${title}</h3>`)
// Two rows belong to buildings that are not on the Village stretch of East Davis Boulevard.
const outside = { 'occ-0091': 'bld-0015', 'occ-0056': 'bld-0035' } as Record<string, string>
// The research name says a name is unknown, or describes the business. These are shown in plain words.
// Others drop research's remark on the name: "Tino's Italian restaurant (as recalled)".
const renamed = ['biz-0074', 'biz-0077', 'biz-0099']
const remark = / \([^)]*(?:recalled|unknown|not given|not fully read|delivery listing)[^)]*\)$/

test('every row of the occupancy timeline appears in its building’s panel', () => {
  assert.equal(timeline.length, 90)
  const panels = new Map(village.buildings.map((b) => [b.id, story(b.id)]))
  for (const row of timeline) {
    if (row.occ_id in outside) {
      assert.equal(row.building_id, outside[row.occ_id])
      assert.ok(!panels.has(row.building_id))
      continue
    }
    const part = entry(panels.get(row.building_id)!, row.occ_id)
    assert.ok(part, row.occ_id + ' is in ' + row.building_id)
    const business = village.businesses.find((b) => b.id === row.business_id)!
    assert.ok(part.includes(escape(business.name)), row.occ_id + ' shows its name')
    if (!renamed.includes(row.business_id)) assert.equal(business.name, row.business.replace(remark, ''))
    assert.ok(
      part.includes(escape(stayText(occupancy(row.occ_id)))),
      row.occ_id + ' shows its dates',
    )
    assert.ok(part.includes(`>${escape(spanText(occupancy(row.occ_id)))}</span>`), row.occ_id)
    // Its card cites at least one of its sources by number, and the number is that source's note.
    const sources = occupancy(row.occ_id).sources
    const notes = noteNumbers(panels.get(row.building_id)!)
    assert.ok(
      sources.length && sources.some((s) => cited(part).includes(notes.get(s)!) || s === 'src-0163'),
      row.occ_id + ' cites a source',
    )
  }
  // The panels hold nothing else, beyond two catalog records that the timeline leaves out.
  const extra = village.occupancies.filter((o) => !timeline.some((row) => row.occ_id === o.id))
  assert.deepEqual(
    extra.map((o) => o.id),
    ['occ-0001', 'occ-0002'],
  )
  assert.equal(
    alongStreet.reduce((sum, b) => sum + newestFirst(b.id).length, 0),
    90,
  )
})

test('sightings are never worded as openings or closings', () => {
  for (const row of timeline.filter((r) => !(r.occ_id in outside))) {
    const text = stayText(occupancy(row.occ_id))
    assert.equal(
      /reported opening/i.test(text),
      row.start_type === 'reported_opening',
      row.occ_id + ' · ' + text,
    )
    assert.equal(
      /reported closing/i.test(text),
      row.end_type === 'reported_closing',
      row.occ_id + ' · ' + text,
    )
    assert.doesNotMatch(text.replace(/reported (opening|closing)/gi, ''), /open|clos/i, row.occ_id)
  }
  assert.equal(stayText(occupancy('occ-0040')), 'First recorded here Jan 1994, still here Nov 2026')
  assert.equal(
    stayText(occupancy('occ-0067')),
    'Reported opening Jul 1999, reported closing Jun 2021',
  )
  // A memory posted in 2026 does not make a shop open in 2026.
  assert.match(stayText(occupancy('occ-0093')), /^Remembered by a resident/)
  for (const o of village.occupancies)
    if (o.observations.length && o.observations.every((obs) => obs.type === 'recollection'))
      assert.doesNotMatch(stayText(o), /seen/i, o.id)
  // A dated record that disagrees with a reported date is shown beside it.
  assert.match(dateConflicts(occupancy('occ-0042'))[0], /December 2010 already shows it here, before the reported opening/)
})

test('a card leads with its years and never claims more than its dates', () => {
  const spans: Record<string, string> = {
    'occ-0067': '1999 – 2021',
    'occ-0065': '1984 – 1995',
    'occ-0068': 'By 2022 – 2025',
    'occ-0040': 'By 1994 – now',
    'occ-0006': '1949 – now',
    'occ-0018': '1973',
    'occ-0093': 'Mid-1950s',
    'occ-0094': 'Undated',
    'occ-0077': '1976',
    'occ-0002': '1926 or later',
  }
  for (const [id, text] of Object.entries(spans)) assert.equal(spanText(occupancy(id)), text, id)
  for (const o of village.occupancies) {
    const text = spanText(o)
    assert.ok(text.length < 17, o.id + ' · ' + text)
    if (/now$/.test(text))
      assert.ok(
        latest(o.building).stays.some((s) => s.occupancy.id === o.id) && latest(o.building).current,
        o.id + ' was seen this year',
      )
    // A range that starts with a first sighting says "by".
    if (/–/.test(text)) assert.equal(/^By/.test(text), o.stay.startType === 'first_observed', o.id)
  }
})

test('a closed card shows no source links, and no row asks for a photograph', () => {
  for (const b of alongStreet) {
    const html = story(b.id)
    for (const { occupancy: o } of newestFirst(b.id)) {
      const part = entry(html, o.id)!
      const closed = part.slice(part.indexOf('<summary>'), part.indexOf('</summary>'))
      assert.doesNotMatch(closed, /<a |data-source-id/, o.id)
      assert.match(closed, /\d+ sources?/, o.id)
      // The building's own address is in the header and is not repeated on each card.
      if (o.stay.address === b.address) assert.ok(!closed.includes(b.address), o.id)
    }
    assert.ok(!/Photo wanted/.test(html), b.id)
    assert.ok((html.match(/Have an old photo/g)?.length ?? 0) <= 1, b.id)
  }
  assert.match(story('bld-0033'), /Have an old photo of a business here\?/)
})

test('every photograph research has of a Village business is on that business’s card', () => {
  const ids = (text: string) => text.match(/ast-\d+/g) ?? []
  // Batch 92xx (ADR-9201): every picture tied to a business is on its card, an open one as a picture
  // and a credited one as a picture with its credit; both link to their source.
  const on = (o: (typeof village.occupancies)[number]) => businessMedia(o.building, o.id).depicts.map((i) => i.asset_id)
  for (const row of timeline.filter((r) => !(r.occ_id in outside)))
    for (const id of ids(row.photo_assets))
      assert.ok(on(occupancy(row.occ_id)).includes(id), row.occ_id + ' ' + id)
  for (const row of csv('research/archive/village-photo-coverage.csv')) {
    const places = village.occupancies.filter((o) => o.business === row.business_id)
    if (!places.length) continue
    for (const id of ids(row.photo_assets))
      assert.ok(
        places.some((o) => on(o).includes(id)),
        row.business_id + ' ' + id,
      )
  }
  for (const o of village.occupancies) {
    const part = entry(story(o.building), o.id)!
    const { depicts, atCapture } = businessMedia(o.building, o.id)
    for (const item of depicts) {
      // Never a later view on an earlier business.
      if (/^\d{4}/.test(item.sort_date) && o.stay.end)
        assert.ok(yearOf(item.sort_date)! <= (yearOf(o.stay.end) ?? 0), o.id + ' ' + item.asset_id)
      assert.ok(part.includes(`data-asset-id="${item.asset_id}"`), o.id + ' shows ' + item.asset_id)
      if (item.url && !item.streetview) assert.ok(part.includes(`href="${escape(item.url)}"`), o.id + ' links ' + item.asset_id)
    }
    assert.equal(part.match(/<img /g)?.length ?? 0, depicts.filter(showsImage).length, o.id)
    // A street view taken while a business was here is never called a photo of it.
    for (const item of atCapture) assert.ok(part.includes('The address in ' + takenText(item)), o.id)
    assert.ok(!/photo of /i.test(part), o.id)
  }
})

test('each building opens with a sourced account of itself', () => {
  for (const b of alongStreet) {
    const { text, sources } = summaryOf(b.id)
    const html = story(b.id)
    // The summary is the record's overview, cited by number to every source behind it.
    const overview = /<p class="lmIntro">([\s\S]*?)<\/p>/.exec(html)![1]
    assert.ok(overview.startsWith(escape(text) + '<sup'), b.id)
    assert.ok(text.split(' ').length >= 20 && text.split(' ').length <= 130, b.id)
    assert.ok(sources.length, b.id)
    // Every source behind it is listed in the numbered sources, under the number it is cited by.
    const listed = html.slice(html.indexOf('data-sources='))
    const notes = noteNumbers(html)
    for (const id of sources) {
      if (id === 'src-0163') continue
      assert.ok(listed.includes(`data-source-id="${id}"`), b.id + ' ' + id)
      assert.ok(cited(overview).includes(notes.get(id)!), b.id + ' cites ' + id)
    }
    // The county's year is said to be an estimate wherever it is used.
    if (b.assessorYear && text.includes(String(b.assessorYear))) assert.match(text, /county estimates|county’s estimate|county dates/, b.id)
  }
})

test('“now” is only said of a business seen this year', () => {
  for (const b of alongStreet) {
    const line = occupantLine(b.id)
    const { current, stays } = latest(b.id)
    assert.equal(line.label === 'Now:', current, b.id)
    if (current)
      for (const s of stays) assert.equal(yearOf(s.asOf), 2026, b.id + ' ' + s.business.name)
    else assert.match(line.label, stays.length ? /^Last known, / : /^$/, b.id)
  }
  // With no business to name, nothing is said.
  assert.deepEqual(occupantLine('bld-0018'), { label: '', names: [] })
  assert.match(occupantLine('bld-0005').label, /December 2025/)
})

test('a photograph is dated, credited, free to reuse and never later than the year shown', () => {
  for (const p of village.photographs) {
    assert.match(p.licence.name, /^(Public domain|CC BY 3\.0)$/, p.id)
    assert.ok(p.credit && p.image.startsWith('https://') && p.href.startsWith('https://'), p.id)
  }
  // The credit opens the picture's own page at USF, which has another number than its file.
  const page = village.photographs.find((p) => p.id === 'ast-0055')!
  assert.match(page.image, /gandy_street\/2972\/preview/)
  assert.match(page.href, /gandy_street\/1973$/)
  for (const b of alongStreet)
    for (const year of [1925, 1930, 1952, 1972, 1990, 2026])
      for (const p of photographsOf(b.id, year))
        assert.ok(yearOf(p.date)! <= year, b.id + ' ' + year)
  for (const b of alongStreet) {
    const html = story(b.id)
    const shown = [...html.matchAll(/<img [^>]*src="([^"]+)"/g)].map((m) => m[1])
    // Only pictures served by their own repository, so never a Street View frame or a logo.
    const served = new Set(galleryOf(b.id).flatMap((i) => (showsImage(i) ? [escape(i.image_url!)] : [])))
    const main = mediaOf(b.id)!.main_photo
    if (main.type === 'archival_photo') served.add(escape(main.image_url))
    for (const src of shown) assert.ok(served.has(src), b.id + ' ' + src)
    assert.doesNotMatch(html, /maps\/api\/streetview|streetviewpixels|googleusercontent/, b.id)
    // Every picture is credited and dated where it stands: the lead photograph with its own credit,
    // the previews under one line of credits, and every other picture with its own.
    const set = /<section class="pcSet"[\s\S]*?<\/section>/.exec(html)?.[0] ?? ''
    const rest = html.replace(set, '')
    const elsewhere = [...rest.matchAll(/<img /g)].length
    assert.ok((rest.match(/class="photoCredit/g)?.length ?? 0) >= elsewhere, b.id + ' credits each picture')
    if (set) assert.ok(set.includes('class="pcCredit"') && (!set.includes('pcPreviews') || set.includes('pcPreviewCredit')), b.id)
    for (const item of galleryOf(b.id)) assert.ok(html.includes(`data-asset-id="${item.asset_id}"`), b.id + ' lists ' + item.asset_id)
    // Today the record leads with its main photograph when that is archival, then with the photographs
    // the site may show, with Street View offered after them; with none, with a live street view.
    const lead = html.slice(html.indexOf('</header>'), html.indexOf('data-overview'))
    if (main.type === 'archival_photo') assert.match(lead, new RegExp(`<figure class="pcLead" data-asset="${main.asset_id}"`), b.id)
    else if (galleryOf(b.id).some(showsImage)) {
      assert.ok(lead.indexOf('class="pcSet"') < lead.indexOf('streetButton'), b.id + ' photographs before Street View')
      assert.ok(!lead.includes('leadPhoto mainPhoto'), b.id)
    } else assert.ok(lead.includes('class="leadPhoto mainPhoto') && lead.includes(main.pano_id), b.id)
  }
  // In 1930 the record may lead with the 1926 view, and never a later one.
  const lead = /<figure class="pcLead"[\s\S]*?<\/figure>/.exec(story('bld-0005', 1930))![0]
  assert.ok(/1926<\/span>/.test(lead))
  assert.ok(!/1935|1952|1973/.test(lead))
})

test('each panel shows the sections it has something for, and never a grade, a gap or a placeholder', () => {
  for (const b of alongStreet) {
    const html = story(b.id)
    const { current, stays } = latest(b.id)
    assert.match(html, heading('Building history'), b.id)
    assert.equal(heading('In the building now').test(html), current, b.id)
    assert.equal(heading('The last business(?:es)? we know of').test(html), !current && stays.length > 0, b.id)
    assert.equal(heading('What came before').test(html), newestFirst(b.id).length > 0, b.id)
    // What is not known is left out, and how well a thing is known is said under the sources.
    const words = html.replace(/<[^>]+>/g, '\n')
    assert.doesNotMatch(words, /\n(?:Verified|Corroborated|Unverified|Unknown|Recollection|Interpretation|Estimate)\s*\n/, b.id)
    assert.doesNotMatch(words, /unverified|unconfirmed|not verified|dates unknown|no business (?:is )?on record|—/i, b.id)
    assert.match(html, /<summary>View sources \(\d+\)<\/summary>/, b.id)
    assert.ok(
      !/undefined|null|\bNaN\b|lorem|todo|placeholder|>occ-\d{4}/i.test(html),
      b.id +
        ' · ' +
        /.{60}(undefined|null|\bNaN\b|lorem|todo|placeholder|>occ-\d{4}).{30}/i.exec(html)?.[0],
    )
    assert.equal(html.match(/<h2/g)!.length, 1)
    for (const gap of gapsOf(b.id).runs)
      for (const { occupancy: o } of newestFirst(b.id)) {
        const year = yearOf(o.stay.start)
        if (year && spanText(o) !== 'Undated')
          assert.ok(year < gap.from || year > gap.to, o.id + ' is not in a gap')
      }
  }
  assert.equal(gapsOf('bld-0018').runs[0].text, '1952 to 2026')
})

test('no private person is named in a panel, a note or a source title', () => {
  const raw =
    readFileSync('src/content/village.generated.json', 'utf8') +
    readFileSync('src/content/village-notes.json', 'utf8') +
    readFileSync('src/content/village-summaries.json', 'utf8')
  assert.doesNotMatch(raw, /Belfiore|Gregorio|Crandon|Cheat?ham|Wheelock|X post by/)
  // Every note belongs to a business that is shown.
  for (const id of Object.keys(JSON.parse(readFileSync('src/content/village-notes.json', 'utf8'))))
    assert.ok(occupancy(id) && noteOf(id), id)
})

test('the filter finds a business, an address or a category in street order', () => {
  const ids = (q: string) => findBuildings(q).map((r) => r.building.id)
  assert.equal(ids('').length, 18)
  const numbers = alongStreet.map((b) => parseInt(b.address))
  assert.deepEqual(
    numbers,
    [...numbers].sort((a, b) => a - b),
  )
  assert.deepEqual(ids('yeomans'), ['bld-0029'])
  assert.deepEqual(findBuildings('yeomans')[0].matches, ["Yeoman's Road Pub"])
  assert.deepEqual(ids('241 East Davis Boulevard'), ['bld-0026'])
  assert.ok(ids('bank').includes('bld-0033') && ids('pharmacy').includes('bld-0028'))
  assert.deepEqual(ids('zzz'), [])
})

test('the home page strip links each card to its building and counts its businesses', () => {
  const html = renderToStaticMarkup(createElement(VillageStrip))
  assert.match(html, /href="\/explore\?view=village">View all buildings/)
  // All eighteen, in street order.
  const linked = [...html.matchAll(/href="\/explore\?view=village&amp;building=(bld-\d+)"/g)].map((m) => m[1])
  assert.deepEqual(
    linked,
    alongStreet.map((b) => b.id),
  )
  for (const id of linked) assert.ok(html.includes(tally(id).text), id)
  assert.match(html, /of 18<|of <!-- -->18/)
  assert.match(html, /Now: Davis Islands Pharmacy/)
})
