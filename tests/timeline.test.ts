// The island timeline (/timeline): the compiled cards and rows, the checks the compiler runs on the
// editors' cards, the copy rules, the client index and Neighbors' memories.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import { MasterTimeline } from '../src/components/creation/timeline'
import { MasterTimeline as InterwarTimeline } from '../src/components/interwar/timeline'
import { Card, photosOf, ViewerCaption } from '../src/components/timeline/card'
import catalog from '../src/content/catalog.generated.json'
import { evidenceText } from '../src/content/creation'
import { eitherDate, eventDate, sortKey } from '../src/content/dates'
import { essays } from '../src/content/essays'
import { group } from '../src/content/evidence'
import { collection } from '../src/content/photographs'
import { stories } from '../src/content/stories'
import {
  cardsForChapter,
  categories,
  categoryOrder,
  claimById,
  conflictById,
  eraOfSortKey,
  milestoneBySlug,
  milestones,
  plainSourceNames,
  rows,
  seriesChapters,
  sourceById,
  sourceName,
  storyLink,
  timelineData,
  timelineEras,
  videoById,
  type Figure,
} from '../src/content/timeline'
import { cardsInYear, dateOf, timelineHref, timelineIndex } from '../src/content/timeline-index'
import { moments } from '../src/content/village'
import { memoryEra, readTimelineMemories, type MemoryDeps } from '../src/components/timeline/memories'
import type { StorySummary } from '../src/resident-stories/types'
// @ts-expect-error: a plain ES module without types
import { agreesWithEvent, attachedConflicts, bannedHits, checkMilestone, cleanTitle, compileTimeline, contextOf, dateNoteOf, isPrivateClaim, isPrivateSource, sentences, evidenceText as compilerEvidenceText, isCleared, labelOf, loadInputs, numberTokens, parseRegister, placeholderDate, withoutIds } from '../scripts/compile-timeline.mjs'
// @ts-expect-error: a plain ES module without types
import { eventDate as compilerEventDate, sortKey as compilerSortKey } from '../scripts/dates.mjs'

const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const rules = json('src/content/timeline/copy-rules.json') as { banned: string[]; dashes: string[] }
const inputs = loadInputs()
const ctx = contextOf(inputs)
const raw = (slug: string) => structuredClone(inputs.milestones.find((m: { slug: string }) => m.slug === slug))
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Text as React writes it into HTML. */
const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;')
/** The disputes a card's View sources gives: the ones it shows, then the ones it waives. */
const disputes = (m: (typeof milestones)[number]) => [...m.conflicts, ...m.waived.map((w) => w.id).filter((id) => !m.conflicts.includes(id))]
const landmarkSlugs = new Set((json('src/content/landmark-index.generated.json').landmarks as { slug: string }[]).map((l) => l.slug))
const otp = json('src/content/old-tampa-photos.generated.json') as { events: { id: string; slug: string }[] }
const houses = json('src/content/dp-davis-houses-compiled.json') as { houses: { slug: string }[]; timeline: { id: string }[] }
const storms = json('src/content/storms-compiled.json') as { storms: { id: string }[] }
const creationTimeline = json('src/content/creation.generated.json').timeline as { id: string }[]
const interwarTimeline = json('src/content/interwar.generated.json').timeline as { id: string }[]

test('the published files are exactly what the compiler makes from research', () => {
  assert.ok(existsSync('src/content/timeline.generated.json'), 'run npm run catalog')
  const { generated, index } = compileTimeline(inputs)
  assert.deepEqual(json('src/content/timeline.generated.json'), generated)
  assert.deepEqual(json('src/content/timeline-index.generated.json'), index)
})

test('35 cards in date order, each in its era, with unique slugs', () => {
  assert.equal(milestones.length, 35)
  assert.equal(new Set(milestones.map((m) => m.slug)).size, 35)
  milestones.forEach((m, i) => {
    if (i) assert.ok(milestones[i - 1].when.sortKey <= m.when.sortKey, m.slug + ' is out of order')
    assert.equal(m.era, eraOfSortKey(m.when.sortKey), m.slug)
    assert.equal(m.when.sortKey, sortKey(m.when.start))
    assert.equal(
      m.when.text,
      m.when.either ? eitherDate(m.when.start, m.when.end!) : eventDate(m.when.start, m.when.end, m.when.precision),
      m.slug,
    )
    assert.equal(milestoneBySlug(m.slug), m)
  })
  assert.deepEqual(
    milestones.filter((m) => m.when.either).map((m) => [m.slug, m.when.text, m.accountsDiffer]),
    [
      ['1924-10-06-dredges-start', 'October 6 or 10, 1924', true],
      ['1926-10-12-davis-lost-at-sea', 'October 12 or 13, 1926', true],
    ],
  )
  assert.deepEqual(
    timelineEras.map((e) => e.key),
    ['before', 'making', 'bust', 'filling', 'settled', 'storms'],
  )
  for (const e of timelineEras) assert.equal(e.firstYear, Number(milestones.find((m) => m.era === e.key)!.when.start.slice(0, 4)))
  assert.equal(timelineData.intro.h1, 'The history of Davis Islands, 1874 to today')
  assert.equal(
    timelineData.intro.lede,
    '35 events in six parts, from the two small islands that were here first to the repairs after Hurricane Helene.',
  )
  // Every part has at least three events, and its introduction opens it.
  for (const e of timelineEras) {
    assert.ok(milestones.filter((m) => m.era === e.key).length >= 3, e.key)
    assert.ok(e.intro.trim(), e.key)
  }
  // No gap between two main events is longer than about 20 years, once the city had the bay bottom.
  const years = milestones.map((m) => Number(m.when.start.slice(0, 4))).filter((y) => y >= 1899)
  years.forEach((y, i) => i && assert.ok(y - years[i - 1] <= 22, `${years[i - 1]} to ${y}`))
  assert.match(timelineData.asOf, /^\d{4}-\d{2}-\d{2}$/)
})

test('each card carries the label of its most cautious cited claim, and Accounts differ only for an open conflict', () => {
  const expected: Record<string, [string, boolean]> = {
    '1874-two-islands': ['Unverified', true],
    '1899-06-01-tampa-gets-the-bay': ['Primary record', true],
    '1921-05-09-city-buys-little-grassy': ['Unverified', true],
    '1921-10-25-hurricane': ['Unverified', false],
    '1924-03-04-city-takes-the-deal': ['Unverified', true],
    '1924-10-04-first-sale': ['Unverified', true],
    '1924-10-06-dredges-start': ['Unverified', true],
    '1924-11-08-wooden-bridge': ['Unverified', true],
    '1925-mediterranean-revival': ['Corroborated', false],
    '1925-10-24-every-lot-sold': ['Unverified', true],
    '1925-12-15-coliseum-opens': ['Corroborated', false],
    '1926-06-boom-ends': ['Corroborated', false],
    '1926-08-stone-and-webster': ['Corroborated', false],
    '1926-10-12-davis-lost-at-sea': ['Corroborated', true],
    '1927-hospital': ['Primary record', true],
    '1928-05-16-permanent-bridge': ['Corroborated', true],
    '1929-pool': ['Corroborated', false],
    '1934-06-airport': ['Unverified', true],
    '1945-10-22-new-owners': ['Unverified', true],
    '1954-08-10-park-auction': ['Unverified', false],
    '1954-12-31-golf-course-closes': ['Primary record', true],
    '1957-03-23-island-fills-in': ['Interpretation', true],
    '1966-twin-bridges': ['Corroborated', true],
    '1966-05-26-phantom-crash': ['Unverified', false],
    '1967-01-26-coliseum-burns': ['Corroborated', false],
    '1985-08-30-hurricane-elena': ['Unverified', false],
    '1986-trauma-center': ['Primary record', true],
    '1989-08-03-national-register': ['Corroborated', false],
    '2007-bayshore-pavilion': ['Corroborated', false],
    '2012-07-20-wrong-airport': ['Corroborated', false],
    '2023-08-30-hurricane-idalia': ['Estimate', false],
    '2024-09-26-helene': ['Estimate', false],
    '2024-10-09-hurricane-milton': ['Primary record', false],
    '2024-11-teardowns': ['Interpretation', true],
    today: ['Corroborated', false],
  }
  assert.deepEqual(milestones.map((m) => m.slug).sort(), Object.keys(expected).sort())
  for (const m of milestones) {
    const [word, differ] = expected[m.slug]
    assert.equal(m.evidence, word, m.slug)
    assert.equal(m.evidence, evidenceText[m.evidence_class])
    assert.equal(m.evidence_class, labelOf(m.claims.map((id) => claimById(id).evidence_class)), m.slug)
    assert.equal(m.accountsDiffer, differ, m.slug)
    assert.equal(m.accountsDiffer, m.conflicts.some((id) => conflictById(id).open), m.slug)
  }
  // A resolved conflict is still shown in View sources, without Accounts differ.
  const burns = milestoneBySlug('1967-01-26-coliseum-burns')!
  assert.ok(burns.conflicts.includes('cfl-0040'))
  assert.equal(conflictById('cfl-0040').open, false)
})

test('the main events are the cards and what rows.json marks as covered by them', () => {
  const main = new Set([
    ...milestones.flatMap((m) => m.events),
    ...inputs.rows.covered.map((c: { id: string }) => c.id).filter((id: string) => id.startsWith('evt-')),
  ])
  const contract = [
    '0001', '0009', '0016', '0017', '0019', '0022', '0024', '0026', '0027', '0028', '1222', '2208', '4203',
    '7201', '9302', '9305', '9314', '9406', '9408', '9413', '9414', '9501', '9507', '9514', '9515', '9518',
    '9906', '9907', '9909', '11001', '11003', '2201',
    // The ten events added in December 2026, and what their cards cover.
    '0006', '0007', '1201', '1210', '1220', '1223', '9308', '9310', '9510', '9517', '9901', '13001', '13002', '13003',
  ].map((n) => 'evt-' + n)
  assert.deepEqual([...main].sort(), contract.sort())
  for (const id of main) assert.ok(!rows.some((r) => r.id === id || r.events.includes(id)), id + ' is also a row')
})

test('held events and intake are listed with their reasons, never as rows', () => {
  assert.deepEqual(
    timelineData.held.map((h) => h.id),
    ['evt-9516', 'evt-9411', 'evt-9512', 'evt-9514'],
  )
  for (const h of timelineData.held) {
    assert.ok(h.title.trim() && h.reason.trim(), h.id)
    assert.ok(!rows.some((r) => r.id === h.id), h.id + ' is a row')
  }
  // evt-9514 is a card (the twin bridges); only its other half, the clubhouse, is held.
  assert.equal(timelineData.held.find((h) => h.id === 'evt-9514')!.title, 'Davis Islands Country Club clubhouse demolished')
  const refs = timelineData.intake.map((i) => i.ref)
  assert.equal(new Set(refs).size, refs.length)
  for (const id of inputs.rows.waterfront.intake) assert.ok(refs.includes(id), id)
  for (const id of inputs.rows.intake.events) assert.ok(refs.includes(id), id)
  for (const ref of refs.filter((r) => r.startsWith('landmark-index:'))) assert.ok(landmarkSlugs.has(ref.slice(15)), ref)
  for (const i of timelineData.intake) assert.match(i.reason, /Needs intake review\.$/, i.ref)

  // Every research event is on a card, a row, held, suppressed or listed for intake review (an event
  // that sits only in a raw research file is listed, never shown), unless rows.json leaves its range
  // out with a reason. Nothing is listed twice.
  const num = (id: string) => Number(id.slice(4))
  const excluded = inputs.rows.intake.excluded as { from: string; to: string; reason: string }[]
  for (const x of excluded) assert.ok(x.reason.trim(), x.from)
  const leftOut = (id: string) => excluded.some((x) => num(id) >= num(x.from) && num(id) <= num(x.to))
  const main = new Set([...milestones.flatMap((m) => m.events), ...inputs.rows.covered.map((c: { id: string }) => c.id)])
  const onRows = new Set(rows.flatMap((r) => [r.id, ...r.events]))
  for (const id of inputs.research.events.keys() as Iterable<string>) {
    if (!/^evt-\d+$/.test(id)) continue
    const places = [main.has(id), onRows.has(id), refs.includes(id), leftOut(id)].filter(Boolean).length
    const aside = timelineData.held.some((h) => h.id === id) || timelineData.suppressed.some((s) => s.id === id)
    assert.ok(places === 1 || (aside && places === 0), `${id} is shown, listed or left out ${places} times`)
  }
  // The Helene and Milton events storms-compiled.json does not publish, and the flights no reading uses.
  for (let n = 1224; n <= 1233; n++) assert.ok(refs.includes('evt-' + n), 'evt-' + n)
  for (const id of ['evt-4201', 'evt-4202', 'evt-5202', 'evt-5208', 'evt-7202']) assert.ok(refs.includes(id), id)
  const peak = timelineData.intake.find((i) => i.ref === 'evt-1225')!
  assert.match(peak.reason, /A card already cites its claims: .*2024-09-26-helene \(clm-1242\)\./)
  assert.ok(!refs.includes('evt-3215'), 'permit records are left out')
  // Each buildout reading names the flight it was read from, when research has that flight.
  const flights = Object.fromEntries(rows.filter((r) => r.source === 'buildout').map((r) => [r.id, r.events]))
  assert.deepEqual(flights, {
    'snap-1938-39': [],
    'snap-1965': ['evt-5201'],
    'snap-1976': ['evt-5204'],
    'snap-1981-82': ['evt-4206'],
    'snap-1984': ['evt-5206'],
    'snap-1995': ['evt-5209'],
  })
})

test('every cited claim, conflict and source is in the file, and every card link resolves', () => {
  const archive = new Set(collection.map((p) => '/archive/' + p.id))
  for (const m of milestones) {
    for (const id of m.claims) for (const s of claimById(id).sources) assert.ok(sourceById(s), s)
    for (const id of disputes(m))
      for (const member of conflictById(id).members) for (const s of claimById(member).sources) assert.ok(sourceById(s), s)
    for (const w of m.waived) assert.ok(w.reason.trim(), m.slug + ' ' + w.id)
    const story = m.links.story
    if (story?.kind === 'chapter') {
      assert.ok(seriesChapters[story.series].some((c) => c.slug === story.slug), story.series + '/' + story.slug)
      assert.equal(story.href, `/stories/${story.series}/${story.slug}`)
    }
    if (story?.kind === 'story') assert.ok(stories.some((s) => s.slug === story.slug), story.slug)
    if (story) assert.equal(storyLink(m)!.href, story.href)
    else assert.equal(storyLink(m), null)
    for (const photo of photosOf(m)) if (photo.archive) assert.ok(archive.has(photo.archive), photo.archive)
    if (m.links.page) assert.ok(m.links.page.href.startsWith('/'))
    const url = new URL(m.links.map, 'https://example.test')
    assert.equal(url.pathname, '/explore')
    const keys = [...url.searchParams.keys()]
    if (keys.length) assert.equal(keys[0], 'year', m.slug + ': year comes first')
    const year = url.searchParams.get('year')
    if (year) assert.ok(+year >= 1879 && +year <= 2026, m.slug)
    const landmark = url.searchParams.get('landmark')
    if (landmark) assert.ok(landmarkSlugs.has(landmark), landmark)
    const place = url.searchParams.get('place')
    if (place) assert.ok(otp.events.some((e) => e.slug === place), place)
    const house = url.searchParams.get('house')
    if (house) {
      assert.equal(url.searchParams.get('layer'), 'houses')
      assert.ok(houses.houses.some((h) => h.slug === house), house)
    }
  }
  assert.equal(milestoneBySlug('today')!.links.map, '/explore')
  assert.equal(milestoneBySlug('2024-11-teardowns')!.links.map, '/explore?year=2024&layer=houses&house=32-aegean-ave')
  assert.equal(milestoneBySlug('1934-06-airport')!.photo!.archive, null)
  assert.ok(photosOf(milestoneBySlug('1925-mediterranean-revival')!).some((photo) => photo.archive === '/archive/4242'))
  // The file carries exactly the claims View sources shows (cited, or members of a conflict the card
  // shows or waives) and the sources those claims cite, nothing more.
  const shown = new Set([
    ...milestones.flatMap((m) => m.claims),
    ...milestones.flatMap((m) => disputes(m).flatMap((id) => conflictById(id).members)),
  ])
  assert.deepEqual(Object.keys(timelineData.claims).sort(), [...shown].sort())
  const cited = new Set(Object.values(timelineData.claims).flatMap((c) => c.sources))
  assert.deepEqual(Object.keys(timelineData.sources).sort(), [...cited].sort())
  assert.deepEqual(Object.keys(timelineData.conflicts).sort(), [...new Set(milestones.flatMap(disputes))].sort())
})

test('View sources gives every side of a dispute whose claim the card quotes, and the card itself says nothing of it', () => {
  // The Coliseum opens card quotes clm-9502 (90 Chesapeake Avenue), one side of cfl-9502, which the
  // card waives: View sources gives the other sides too, and no Accounts differ mark.
  const opens = milestoneBySlug('1925-12-15-coliseum-opens')!
  assert.ok(opens.claims.includes('clm-9502'))
  assert.deepEqual(opens.waived.map((w) => w.id), ['cfl-9502'])
  assert.equal(opens.accountsDiffer, false)
  const html = renderToStaticMarkup(createElement(Card, { m: opens, place: 1, of: 1 }))
  const know = html.slice(html.indexOf('<details data-how-we-know'))
  const dispute = know.slice(know.indexOf('data-conflict="cfl-9502"'))
  assert.ok(dispute.length < know.length, 'cfl-9502 is in View sources')
  assert.ok(know.includes(escapeHtml(conflictById('cfl-9502').title)))
  for (const id of conflictById('cfl-9502').members) assert.ok(know.includes(escapeHtml(claimById(id).value)), id)
  assert.match(dispute, /^data-conflict="cfl-9502" data-waived=""/)
  assert.ok(!html.includes('data-accounts-differ'))
  // Every card: each dispute it shows or waives is in its View sources once, the mark follows only the
  // shown ones, and every claim the card cites is quoted there. None of it is on the card's surface:
  // no evidence word, no mark, and no note about a photograph that is missing.
  for (const m of milestones) {
    const page = renderToStaticMarkup(createElement(Card, { m, place: 1, of: 1 }))
    for (const id of disputes(m)) assert.equal(page.split(`data-conflict="${id}"`).length - 1, 1, m.slug + ' ' + id)
    assert.equal(page.includes('data-accounts-differ'), m.accountsDiffer, m.slug)
    const [surface, sources] = page.split('<details data-how-we-know')
    assert.ok(sources.includes('>View sources</summary>'), m.slug)
    for (const id of m.claims) assert.ok(sources.includes(escapeHtml(claimById(id).value)), m.slug + ' ' + id)
    assert.ok(sources.includes(`data-evidence="${m.evidence}"`), m.slug)
    assert.ok(!/data-evidence|data-accounts-differ|Accounts differ|a photograph of this yet/.test(surface), m.slug)
    assert.ok(!new RegExp(`>(?:${Object.values(evidenceText).join('|')})<`).test(surface), m.slug)
  }
})

test('the first sale card cites the claim that puts the sale in the Davis office', () => {
  // clm-2235 has buyers reselling their lots inside the office to people still in line.
  const sale = milestoneBySlug('1924-10-04-first-sale')!
  assert.match(sale.text, /inside the office, to others still waiting in line\. The office was a former grocery on Franklin Street\./)
  assert.ok(sale.claims.includes('clm-2235'))
  assert.match(claimById('clm-2235').value, /inside the office/)
  assert.equal(claimById('clm-2235').evidence, 'Corroborated')
})

test('a conflict shows every claim that names it as one of its sides', () => {
  for (const id of Object.keys(timelineData.conflicts)) {
    const members = conflictById(id).members
    for (const [claim, c] of inputs.research.claims as Map<string, { conflict_refs?: string[] }>)
      if ((c.conflict_refs ?? []).includes(id) && !isPrivateClaim(c, ctx))
        assert.ok(members.includes(claim), `${claim} names ${id} but is not among its sides`)
    for (const m of members) assert.ok(claimById(m), `${id} member ${m} is not in the file`)
    assert.equal(new Set(members).size, members.length, id)
  }
  // The register's own lists come first: the Claims line, then a story pack's claims.
  assert.deepEqual(conflictById('cfl-8211').members, ['clm-8215', 'clm-8216', 'clm-0083'])
  assert.deepEqual(conflictById('cfl-9903').members, ['clm-8215', 'clm-8216', 'clm-8218', 'clm-8219', 'clm-9928', 'clm-9929', 'clm-13009', 'clm-13010'])
  assert.equal(claimById('clm-0083').evidence, 'Unverified')
  // The register keeps clm-8222 outside the cfl-9903 group, so it is not a side.
  assert.ok(!conflictById('cfl-9903').members.includes('clm-8222'))
})

test('nothing from the owner or an internal project message reaches the timeline', () => {
  // The rule reads the record, not a list of names: an internal project message, or a message or
  // recollection from the site owner, is never published, and neither is a claim that cites one.
  assert.equal(isPrivateSource({ rights: 'Internal project message.' }), true)
  assert.equal(isPrivateSource({ source_type: 'owner decision' }), true)
  assert.equal(isPrivateSource({ source_type: 'personal communication' }), true)
  assert.equal(isPrivateSource({ source_type: 'social media post', rights: 'Link only; no names or photos copied.' }), false)
  const own = [...(ctx.sources as Map<string, { id: string; title?: string; creator?: string }>).values()].filter(isPrivateSource)
  assert.ok(own.some((s) => s.id === 'src-0193'), 'the decision that closed cfl-0040 is an internal project message')
  for (const s of own) assert.equal(timelineData.sources[s.id], undefined, s.id)
  // cfl-0040 is shown on the Coliseum card; the decision that closed it is not one of its sides.
  assert.ok(isPrivateClaim(ctx.claims.get('clm-0269'), ctx))
  assert.equal(timelineData.claims['clm-0269'], undefined)
  assert.deepEqual(conflictById('cfl-0040').members, ['clm-0265', 'clm-0266', 'clm-0267', 'clm-0268'])
  for (const c of Object.values(timelineData.claims)) {
    assert.ok(!isPrivateClaim(ctx.claims.get(c.id), ctx), c.id)
    for (const s of c.sources) assert.ok(timelineData.sources[s], `${c.id} cites ${s}, which is not in the file`)
  }
  const serial = JSON.stringify(timelineData)
  for (const s of own) for (const text of [s.title, s.creator]) assert.ok(!text || !serial.includes(text), s.id)

  // The last guard reads the whole file: register text that quotes a private source stops the compile.
  const quoted = (ctx.sources.get('src-0193') as { title: string }).title
  const at = inputs.register.search(/\n#{2,3} cfl-0040\b/)
  assert.ok(at >= 0)
  const register = inputs.register.slice(0, at) + inputs.register.slice(at).replace('Resolved (2026-12-16).', () => `Resolved (2026-12-16). See ${quoted}.`)
  assert.notEqual(register, inputs.register)
  assert.match(parseRegister(register).get('cfl-0040').status, /^Resolved \(2026-12-16\)\. See /)
  // The entry's public wording would replace the quoted status, so this compiles without it.
  const conflicts = Object.fromEntries(Object.entries(inputs.conflicts).filter(([id]) => id !== 'cfl-0040'))
  assert.throws(() => compileTimeline({ ...inputs, register, conflicts }), /The words of private source src-0193 reached the timeline/)
})

test('register text reads without its markdown', () => {
  for (const c of Object.values(timelineData.conflicts))
    for (const k of ['title', 'sides', 'reason', 'status'] as const) assert.ok(!/\*\*|`/.test(c[k]), `${c.id} ${k}`)
  assert.match(conflictById('cfl-9501').sides, /McKay at the dedication is dated May 16, 1928\./)
  // The register's own words, for a dispute with no public wording, lose their markdown too.
  assert.ok(!/\*\*|`/.test(parseRegister(inputs.register).get('cfl-9501').sides))
})

test('View sources quotes research without its research ids', () => {
  // In a parenthetical that names an id, the pieces between semicolons, then commas, that name one
  // go; a parenthetical left with nothing goes, with the space before it.
  const cases: [string, string][] = [
    ['(ast-0037, ast-0038; identification by massing, interpretation)', '(identification by massing, interpretation)'],
    ['(src-0011, Sec. E pp. 11, 13)', '(Sec. E pp. 11, 13)'],
    ['"Built 1926" (clm-4219).', '"Built 1926".'],
    ['(note: secondary essay dicivic.org cites 1929, logged as cfl-9501)', '(note: secondary essay dicivic.org cites 1929)'],
    ['(original text kept; src-0188)', '(original text kept)'],
    // The catalogs' other records, the acquisition queue, and an aerial reading that labels the text.
    ['A catalog record (bld-0002, occ-0013; 1926).', 'A catalog record (1926).'],
    ['The City of Tampa Building Permit Ledgers (A9401).', 'The City of Tampa Building Permit Ledgers.'],
    ['snap-1957: 1311 parcels read as built', '1311 parcels read as built'],
    // A comma inside a number parts nothing, and text with no id is left exactly as it is.
    ['A sale (src-0001, $1,683,582).', 'A sale ($1,683,582).'],
    ['Plain words (1925, 1926)  and a par-72 course on lot A12.', 'Plain words (1925, 1926)  and a par-72 course on lot A12.'],
    ['Folio A-25-29-18-50F-000000-A0000.0 (src-0001).', 'Folio A-25-29-18-50F-000000-A0000.0.'],
  ]
  for (const [text, shown] of cases) assert.equal(withoutIds(text), shown, text)
  // An id outside a parenthetical stays, for the compile's last check to name.
  assert.equal(withoutIds('Catalog record bld-0002 (src-0003) agrees.'), 'Catalog record bld-0002 agrees.')
  // The claims View sources quotes. The cards' numbers are still checked against the research's words.
  // Without the editors' plain words a claim reads as research wrote it, less its ids.
  const bare = compileTimeline({ ...inputs, claimWords: {} }).generated.claims
  assert.match(bare['clm-9514'].value, /McKay \(note: secondary essay dicivic\.org cites 1929\); replaced in 1966/)
  assert.match(bare['clm-5202'].value, /^1311 parcels read as built, 282 vacant, 393 unclear \(of 1986 parcels/)
  assert.match(ctx.claims.get('clm-5202').value, /^snap-1957: 1311 parcels/)

  // cleanTitle knows the wider set of ids too. No title a row takes from another page names one of
  // the forms the set adds, so every row title is cut exactly as before.
  assert.equal(cleanTitle('A building (bld-0002; 1926)'), 'A building (1926)')
  const added = /\b(?:bld|bst|unt|biz|occ|per|plc|org|par|lm|snap)-\d{4,}\b|\bA\d{4}\b/
  const { compiled } = inputs
  const published = [
    ...[...compiled.storms.storms, ...compiled.creation.timeline, ...compiled.interwar.timeline, ...compiled.houses.timeline, ...compiled.village.sales].map((r) => r.title),
    ...compiled.otp.events.map((e: { name: string }) => e.name),
  ]
  assert.ok(published.length > 100)
  for (const title of published) assert.ok(!added.test(title), title)

  // A photograph's date note loses the sentences that name an id; with nothing left it is no note.
  const note = 'Gandy 08_0972. Approximate year only. This photograph records demolition, not the fire.'
  assert.equal(ctx.assets.get('ast-8244').date_assessment, 'Gandy 08_0972. Approximate year only. Preview of ast-0057. This photograph records demolition, not the fire.')
  assert.equal(dateNoteOf(ctx.assets.get('ast-8244')), note)
  // The card gives the editors' plain words for it; without them it gives the note.
  const coliseum = '1967-01-26-coliseum-burns'
  assert.equal(milestoneBySlug(coliseum)!.photo!.dateNote, 'The year is approximate. The photograph shows the demolition after the fire.')
  const unworded = structuredClone(inputs.milestones)
  delete unworded.find((m: { slug: string }) => m.slug === coliseum).media[0].date_note
  assert.equal(
    compileTimeline({ ...inputs, milestones: unworded }).generated.milestones.find((m: { slug: string }) => m.slug === coliseum).photo.dateNote,
    note,
  )
  assert.equal(dateNoteOf({ date_assessment: 'See ast-0013 (same negative 13107).' }), null)
  assert.equal(dateNoteOf({ date_assessment: 'As cataloged.' }), null)
  const plain = "Stamped 'REC'D DECEMBER, 1924'; no wooden bridge yet (opened Nov. 8, 1924). Taken before October 1924."
  assert.equal(dateNoteOf({ date_assessment: plain }), plain)
  // Only the sentence with the id goes; the others keep their words, abbreviations and initials.
  assert.equal(
    dateNoteOf({ date_assessment: 'Stamped DEC. 1924 by D. P. Davis Properties. Preview of ast-0057. Taken before Oct. 1924.' }),
    'Stamped DEC. 1924 by D. P. Davis Properties. Taken before Oct. 1924.',
  )
})

test('the shared public wording words a dispute for readers field by field, and a stale or malformed entry stops the build', () => {
  const wording = inputs.conflicts as Record<string, Record<string, unknown>>
  const register = parseRegister(inputs.register)
  const fields = ['title', 'sides', 'reason', 'status'] as const
  // A field the wording gives replaces the register's; the others are the register's, without ids.
  // The chapter drawers share the file, so some of its entries are on no card.
  const onCards = Object.keys(wording).filter((id) => Object.hasOwn(timelineData.conflicts, id))
  assert.ok(onCards.length >= 8, onCards.join(' '))
  for (const id of onCards)
    for (const k of fields) {
      const words = Object.hasOwn(wording[id], k) ? wording[id][k] : register.get(id)[k]
      assert.equal(conflictById(id)[k], withoutIds(words), `${id} ${k}`)
    }
  assert.equal(conflictById('cfl-0014').title, 'When the airport opened')
  assert.equal(conflictById('cfl-0014').reason, '', 'an empty string shows no reason')
  assert.equal(conflictById('cfl-1211').status, wording['cfl-1211'].status)
  assert.equal(
    conflictById('cfl-1211').sides,
    'Life on Davis Islands said 180 beds on November 2, 1927, about 90 of them private. Tampa General’s own timeline says 186. Kite-Powell and Wikipedia say 250.',
  )
  // The why and the register's words it replaces are for the editors: the why never reaches the
  // file, and a dispute has only the fields it had.
  for (const w of Object.values(wording)) assert.ok(!JSON.stringify(timelineData).includes(String(w.why)))
  for (const c of Object.values(timelineData.conflicts))
    assert.deepEqual(Object.keys(c), ['id', 'title', 'sides', 'reason', 'status', 'open', 'members'], c.id)

  const compile = (conflicts: unknown) => () => compileTimeline({ ...inputs, conflicts })
  const entry = (id: string, words: unknown) => ({ ...wording, [id]: words })
  // Public words for some fields of an entry, with the register's words they replace and a why.
  const worded = (id: string, words: Record<string, unknown>) => ({
    ...words,
    replaces: Object.fromEntries(Object.keys(words).map((k) => [k, register.get(id)?.[k] ?? ''])),
    why: 'A test.',
  })
  // An entry words a dispute the register has and some page shows: a card, or a chapter drawer of the
  // two story series. cfl-0013 is on none of them.
  assert.throws(compile(entry('cfl-0013', worded('cfl-0013', { status: 'Open.' }))), /src\/content\/conflict-wording\.json: cfl-0013 is worded, but no page shows it/)
  assert.throws(compile(entry('cfl-9999', worded('cfl-9999', { status: 'Open.' }))), /cfl-9999 is worded, but the register has no such entry/)
  // cfl-0015 is on no card but in a chapter drawer, so its entry is not stale.
  assert.ok(!Object.hasOwn(timelineData.conflicts, 'cfl-0015') && Object.hasOwn(wording, 'cfl-0015'))
  // Only the four fields, replaces and why; why is words; each field is a string that keeps the copy rules.
  assert.throws(compile(entry('cfl-0005', { ...wording['cfl-0005'], note: 'A test.' })), /cfl-0005 has unknown field note/)
  assert.throws(compile(entry('cfl-0005', { status: 'Open.' })), /cfl-0005 needs a why/)
  assert.throws(compile(entry('cfl-0005', { status: 'Open.', why: ' ' })), /cfl-0005 needs a why/)
  assert.throws(compile(entry('cfl-0005', worded('cfl-0005', { status: 7 }))), /cfl-0005 status must be a string/)
  assert.throws(compile(entry('cfl-0005', worded('cfl-0005', { status: 'A pivotal reading.' }))), /cfl-0005 status uses "pivotal"/)
  assert.throws(compile(entry('cfl-0005', worded('cfl-0005', { sides: 'Cubic yards \u2014 or feet.' }))), /cfl-0005 sides uses an em dash/)
  assert.throws(compile(entry('cfl-0005', worded('cfl-0005', { title: 'Fill, 1924\u20131926' }))), /cfl-0005 title uses an en dash/)
  assert.throws(compile(entry('cfl-0005', 'Open.')), /cfl-0005 must be an object/)
  assert.throws(compile([]), /must be an object keyed by conflict id/)
  // replaces holds the register's words for exactly the worded fields, as the register has them now.
  assert.throws(compile(entry('cfl-0005', { status: 'Open.', why: 'A test.' })), /cfl-0005 needs replaces/)
  assert.throws(compile(entry('cfl-0005', { ...wording['cfl-0005'], replaces: {} })), /cfl-0005 words title but does not give the register's title it replaces/)
  assert.throws(
    compile(entry('cfl-0007', { ...wording['cfl-0007'], replaces: { ...(wording['cfl-0007'].replaces as object), sides: 'x' } })),
    /cfl-0007 replaces sides, which it does not word/,
  )
  assert.throws(compile(entry('cfl-0005', { replaces: {}, why: 'A test.' })), /cfl-0005 words no field/)
  const changed = inputs.register.replace('(interpretation). Keep both.', '(interpretation). Keep both. Batch 9: a new reading.')
  assert.notEqual(changed, inputs.register)
  assert.throws(
    () => compileTimeline({ ...inputs, register: changed }),
    /the register's status of cfl-0005 has changed since it was worded\. Check the public words against it, then copy the register's words into replaces\. They now read: "Leaning to cubic yards \(interpretation\)\. Keep both\. Batch 9: a new reading\."$/,
  )
  // Public words never carry a note to the editors themselves.
  assert.throws(compile(entry('cfl-0005', worded('cfl-0005', { status: 'Leaning to cubic yards. Keep both.' }))), /cfl-0005 status has the note to the editors "Keep both"/)
  // With no entry, a dispute reads as the register words it, without ids: cfl-9404 drops only A9401.
  const rest = Object.fromEntries(Object.entries(wording).filter(([id]) => id !== 'cfl-9404'))
  assert.equal(compileTimeline({ ...inputs, conflicts: rest }).generated.conflicts['cfl-9404'].status, withoutIds(register.get('cfl-9404').status))
  assert.equal(conflictById('cfl-9404').status, wording['cfl-9404'].status)
  // ...and where the register's words are a note to the editors, the compile stops and says where.
  const unworded = Object.fromEntries(Object.entries(wording).filter(([id]) => id !== 'cfl-0005'))
  assert.throws(
    () => compileTimeline({ ...inputs, conflicts: unworded }),
    /The status of conflict cfl-0005, which the timeline shows, has the note to the editors "Keep both"\. Give the entry public wording in src\/content\/conflict-wording\.json\./,
  )
})

test('claims.json and the titles in rows.json say research plainly, and add nothing to it', () => {
  type Words = Record<string, { words: string; number_notes?: Record<string, string> }>
  const words = inputs.claimWords as Words
  for (const [id, w] of Object.entries(words)) {
    assert.equal(claimById(id).value, w.words, id)
    // Only the words change: the class and the sources are the research's own.
    const c = ctx.claims.get(id) as { evidence_class: string; source_refs: string[] }
    assert.equal(claimById(id).evidence_class, c.evidence_class, id)
    assert.deepEqual([...claimById(id).sources].sort(), [...new Set(c.source_refs)].sort(), id)
  }
  const claim = (entry: Words) => () => compileTimeline({ ...inputs, claimWords: { ...words, ...entry } })
  assert.throws(claim({ 'clm-9999': { words: 'A test.' } }), /Timeline claims\.json: clm-9999 is worded, but no card shows it/)
  assert.throws(claim({ 'clm-9409': { words: 'Built in 1931.' } }), /clm-9409 gives 1931, which the claim does not/)
  assert.throws(claim({ 'clm-9409': { words: ' ' } }), /clm-9409 needs words/)
  assert.throws(claim({ 'clm-9409': { words: 'Built in 1925 \u2014 by Davis.' } }), /clm-9409 uses an em dash/)
  assert.throws(claim({ 'clm-9409': { words: 'Built in 1925.', note: 'x' } as Words[string] }), /clm-9409 has unknown field note/)

  const titles = inputs.rows.titles as Record<string, string>
  for (const [id, title] of Object.entries(titles)) assert.equal(rows.find((r) => r.id === id)?.title, title, id)
  const row = (entry: Record<string, string>) => () =>
    compileTimeline({ ...inputs, rows: { ...inputs.rows, titles: { ...titles, ...entry } } })
  assert.throws(row({ 'evt-9999': 'A test' }), /titles words evt-9999, which is no row/)
  assert.throws(row({ 'evt-0012': 'Davis signs a $2,600,000 dredging contract' }), /the title of evt-0012 gives 2600000, which its record does not/)
  assert.throws(row({ 'evt-0012': '' }), /the title of evt-0012 is empty/)
  assert.throws(row({ 'evt-0012': 'A pivotal contract' }), /the title of evt-0012 uses "pivotal"/)
})

test('whether a dispute is open comes from the register, never from its public wording', () => {
  // cfl-0014 is open and shown on the airport card; cfl-0040 is resolved and shown on the Coliseum
  // fire card. Words that say the opposite stop the compile, so a reader never reads a dispute as
  // settled that the register keeps open, or the reverse.
  const wording = inputs.conflicts as Record<string, Record<string, unknown>>
  const register = parseRegister(inputs.register)
  const turned = (id: string, status: string) => ({
    ...wording,
    [id]: { ...wording[id], status, replaces: { ...(wording[id].replaces as object), status: register.get(id).status } },
  })
  assert.throws(
    () => compileTimeline({ ...inputs, conflicts: turned('cfl-0014', 'Resolved.') }),
    /cfl-0014 status reads as resolved, but the register holds the dispute open/,
  )
  assert.throws(
    () => compileTimeline({ ...inputs, conflicts: turned('cfl-0040', 'Open.') }),
    /cfl-0040 status reads as open, but the register resolved it/,
  )
  // Words that agree change what a reader reads, not the flag or the mark, which are the register's.
  const agreeing = { ...turned('cfl-0014', 'Open. A test.'), 'cfl-0040': turned('cfl-0040', 'Resolved. A test.')['cfl-0040'] }
  const { generated } = compileTimeline({ ...inputs, conflicts: agreeing })
  const card = (slug: string) => generated.milestones.find((m: { slug: string }) => m.slug === slug)
  assert.equal(generated.conflicts['cfl-0014'].status, 'Open. A test.')
  assert.equal(generated.conflicts['cfl-0014'].open, true)
  assert.equal(card('1934-06-airport').accountsDiffer, true)
  assert.equal(generated.conflicts['cfl-0040'].status, 'Resolved. A test.')
  assert.equal(generated.conflicts['cfl-0040'].open, false)
  assert.equal(card('1967-01-26-coliseum-burns').accountsDiffer, false)
  // In the real file every flag is the register's own.
  for (const c of Object.values(timelineData.conflicts)) assert.equal(c.open, register.get(c.id).open, c.id)
})

test('the compile stops when a research id would reach the page, and names where', () => {
  // Without its public wording, cfl-9501's sides name a catalog record outside any parenthetical.
  const unworded = Object.fromEntries(Object.entries(inputs.conflicts).filter(([id]) => id !== 'cfl-9501'))
  assert.throws(
    () => compileTimeline({ ...inputs, conflicts: unworded }),
    /Research id bld-0002 is in the sides of conflict cfl-9501, which the timeline shows\. Give the entry public wording in src\/content\/conflict-wording\.json\./,
  )
  // A claim whose words name an id outside a parenthetical (clm-12035 is a side of cfl-1211).
  const claims = new Map(inputs.research.claims as Map<string, { value: string }>)
  claims.set('clm-12035', { ...claims.get('clm-12035')!, value: claims.get('clm-12035')!.value + ' Logged as cfl-1211.' })
  assert.throws(
    () => compileTimeline({ ...inputs, claimWords: {}, research: { ...inputs.research, claims } }),
    /Research id cfl-1211 is in the words of claim clm-12035, which the timeline shows\.$/,
  )
  // A card's own words, which no rule cuts.
  const cards = structuredClone(inputs.milestones)
  cards.find((m: { slug: string }) => m.slug === '1967-01-26-coliseum-burns').media[0].caption += ' Preview of ast-0057.'
  assert.throws(
    () => compileTimeline({ ...inputs, milestones: cards }),
    /Research id ast-0057 is in .* of card 1967-01-26-coliseum-burns/,
  )
  // A source's title, shown under every claim that cites it and on the sources page.
  const sources = new Map(inputs.research.sources as Map<string, { title: string }>)
  sources.set('src-0001', { ...sources.get('src-0001')!, title: 'The Story of Davis Islands (bld-0002)' })
  assert.throws(
    () => compileTimeline({ ...inputs, research: { ...inputs.research, sources } }),
    /Research id bld-0002 is in the title of source src-0001/,
  )
  // A date note whose every sentence names an id is no note, not a stop.
  const assets = new Map(inputs.research.assets as Map<string, { date_assessment: string }>)
  assets.set('ast-8244', { ...assets.get('ast-8244')!, date_assessment: 'Preview of ast-0057. Logged as cfl-0040.' })
  const plain = structuredClone(inputs.milestones)
  delete plain.find((m: { slug: string }) => m.slug === '1967-01-26-coliseum-burns').media[0].date_note
  const quiet = compileTimeline({ ...inputs, milestones: plain, research: { ...inputs.research, assets } }).generated
  assert.equal(quiet.milestones.find((m: { slug: string }) => m.slug === '1967-01-26-coliseum-burns').photo.dateNote, null)
})

test('a dispute field the public wording leaves empty shows nothing on the card', () => {
  // cfl-0014's wording empties its reason and status: the airport card shows its title and sides only.
  const airport = milestoneBySlug('1934-06-airport')!
  const fields = () => {
    const html = renderToStaticMarkup(createElement(Card, { m: airport, place: 1, of: 1 }))
    const dispute = html.slice(html.indexOf('data-conflict="cfl-0014"'))
    // The dispute's own paragraphs, before any list of claims and the end of its block.
    return dispute.slice(0, dispute.indexOf('</div>')).split('<ul')[0]
  }
  assert.equal(fields().split('<p').length - 1, 2)
  // Wording that empties every field leaves no empty paragraph.
  const c = conflictById('cfl-0014')
  const saved = { ...c }
  try {
    Object.assign(c, { title: '', sides: '', reason: '', status: '' })
    assert.ok(!fields().includes('<p'), fields())
  } finally {
    Object.assign(c, saved)
  }
  assert.deepEqual(conflictById('cfl-0014'), saved)
})

test('the figures come from the compiled records', () => {
  const chart = <K extends Figure['kind']>(slug: string, kind: K) => {
    const found = milestoneBySlug(slug)!.media.find((x) => x.type === 'figure' && x.kind === kind)
    assert.ok(found, slug + ' ' + kind)
    return found as unknown as Extract<Figure, { kind: K }>
  }
  assert.deepEqual(
    milestones.flatMap((m) => m.media.flatMap((x) => (x.type === 'figure' ? [x.kind] : []))),
    ['islands', 'buildout', 'gauge-helene', 'storm-levels', 'demolitions', 'prices'],
  )
  const islands = chart('1874-two-islands', 'islands').data
  assert.deepEqual(islands.islands.map((x) => [x.name, x.acres]), [['Depot Key', 113.4], ['Grassy Island', 16.3]])
  // The outlines are the size the record gives: 4,046.86 square metres an acre.
  for (const x of islands.islands) {
    const twice = x.ring.reduce((n, p, i) => n + p[0] * x.ring[(i + 1) % x.ring.length][1] - p[1] * x.ring[(i + 1) % x.ring.length][0], 0)
    assert.ok(Math.abs(Math.abs(twice) / 2 / 4046.86 - x.acres) < x.acres * 0.02, x.name)
  }
  const { total, readings } = chart('1957-03-23-island-fills-in', 'buildout').data
  assert.equal(total, 1986)
  assert.deepEqual(readings.map((r) => [r.label, r.built]), [['1938-39', 286], ['1957', 1311], ['1965', 1678], ['1976', 1870], ['1982', 1830], ['1984', 1887], ['1995', 1910]])
  assert.deepEqual(readings[1], { year: 1957, label: '1957', built: 1311, unclear: 393, vacant: 282, total: 1986, claim: 'clm-5202' })
  const levels = chart('2024-10-09-hurricane-milton', 'storm-levels').data.levels
  assert.deepEqual(levels.map((l) => l.storm), ['Ian', 'Idalia', 'Debby', 'Helene', 'Milton'])
  assert.equal(levels.find((l) => l.storm === 'Helene')!.high, 7.2)
  assert.equal(Math.max(...chart('2024-11-teardowns', 'demolitions').data.years.map((y) => y.parcels)), 129)
  for (const y of chart('today', 'prices').data.years) assert.ok(y.sales >= 20, `${y.year}`)
  const { points, peak, unit, claim } = chart('2024-09-26-helene', 'gauge-helene').data
  assert.equal(unit, 'ft MHHW')
  assert.equal(claim, 'clm-1242')
  assert.deepEqual(peak, { time: '2024-09-27T04:42:00Z', value: 7.2, navd88: 8.05 })
  assert.equal(points.length, 72)
  assert.equal(points[0][0], '2024-09-26T04:00:00Z')
  for (const [, v] of points) assert.ok(Number.isFinite(v) && Number(v.toFixed(2)) === v, `${v} has more than 2 decimals`)
  assert.ok(Math.max(...points.map(([, v]) => v)) <= peak.value, 'no hourly reading above the peak')
})

test('rows: counts, ids, links, labels and the titles the Village page uses', () => {
  const count = (k: string) => rows.filter((r) => r.category === k).length
  assert.deepEqual(
    Object.fromEntries(categoryOrder.filter((k) => k !== 'memories').map((k) => [k, count(k)])),
    { storms: 18, landmarks: 12, village: 23, davis: 10, sky: 8, law: 21, maps: 10 },
  )
  for (const c of categories)
    assert.equal(c.count, c.key === 'main' ? 35 : c.key === 'memories' ? null : count(c.key), c.key)
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length)
  const order = (r: (typeof rows)[number]) => categoryOrder.indexOf(r.category)
  rows.forEach((r, i) => {
    assert.ok(r.href.startsWith('/'), r.id)
    assert.ok(r.evidence.trim(), r.id)
    assert.equal(r.era, eraOfSortKey(r.when.sortKey), r.id)
    assert.equal(r.when.text, eventDate(r.when.start, r.when.end, r.when.precision), r.id)
    for (const d of rules.dashes) assert.ok(!r.title.includes(d), r.id + ' title has a dash')
    assert.ok(!/\b(?:cfl|clm|evt|src|ast)-\d{4,}\b/.test(r.title), r.id + ' title names a research id')
    if (i) {
      const p = rows[i - 1]
      assert.ok(p.when.sortKey < r.when.sortKey || (p.when.sortKey === r.when.sortKey && (order(p) < order(r) || (order(p) === order(r) && p.id < r.id))), r.id)
    }
    if (r.source === 'storms' && r.evidence_class === 'unknown') assert.equal(r.evidence, 'No island record found')
    else assert.equal(r.evidence, evidenceText[r.evidence_class!], r.id)
    if (r.thumb) {
      assert.ok(['evt-0021', 'evt-9908', 'evt-0031', 'evt-0030', 'evt-0032'].includes(r.id))
      assert.ok(Number.isInteger(r.thumb.width) && r.thumb.width > 0 && Number.isInteger(r.thumb.height) && r.thumb.height > 0)
      assert.match(r.thumb.credit, /^Burgert Brothers, .+\. Tampa-Hillsborough County Public Library System\. Public domain \(NoC-US\)\.$/)
    }
  })
  assert.ok(rows.some((r) => r.source === 'storms' && r.evidence === 'No island record found'))
  const row = (id: string) => rows.find((r) => r.id === id)!
  assert.equal(row('evt-9410').when.text, '1927 to 1929')
  assert.equal(row('evt-1202').when.text, 'September 18 to 19, 1926')
  assert.equal(row('evt-0017'), undefined, 'a main event is never a row')
  assert.equal(row('evt-0018').title, 'Bay Circle Section lots sell for $1,028,200 on the first day')
  assert.equal(row('evt-0020').title, 'The first Davis Islands plats are recorded')
  assert.equal(row('evt-0030').title, 'The Bay Isle Building is finished')
  assert.equal(row('evt-11002').evidence, 'Unverified')
  assert.equal(row('snap-1938-39').when.text, 'November 1938 to January 1939')
  assert.equal(row('snap-1938-39').title, 'From the air, 286 to 814 of 1,986 parcels have a building')
  assert.deepEqual(row('wf-tgh-2024').events, ['evt-9312', 'evt-9313'])
  assert.equal(row('wf-tgh-2024').when.text, '2024')
  assert.equal(row('vlg-bld-0005-1925-08/1926-04-construction').when.text, 'August 1925 to April 1926')
  for (const s of timelineData.suppressed) assert.equal(rows.some((r) => r.id === s.id), false, s.id)

  // Every village-change row is a change the Village page shows. It carries the Village's title, or
  // the plain one rows.json gives it: by id, or for a year the county's records give.
  const address = new Map(moments.filter((m) => m.building).map((m) => [m.building, m.title.split(':')[0]]))
  const village = rows.filter((r) => r.source === 'village-changes')
  assert.equal(village.length, 21)
  for (const r of village) {
    const [, building, date] = /^vlg-(bld-\d+)-(\d{4}(?:-\d{2}){0,2}(?:\/\d{4}(?:-\d{2}){0,2})?)-[a-z0-9-]+$/.exec(r.id)!
    const twin = moments.filter((m) => m.kind === 'building' && m.building === building && m.date === date)
    assert.ok(twin.length > 0, `${r.id} is not on the Village page`)
    const plain = r.id.endsWith('-construction-assessor-year')
      ? `${address.get(building)} built, by county records`
      : (inputs.rows.titles as Record<string, string>)[r.id]
    assert.ok(plain ? r.title === plain : twin.some((m) => m.title === r.title), `${r.id}: "${r.title}" is not its title`)
  }
})

test('every row links to a page that shows it', () => {
  const rendered = new Map<string, Set<string>>()
  const claimEvents = new Map(catalog.claims.map((c) => [c.id, c.eventIds as string[]]))
  for (const s of stories) {
    const events = new Set<string>()
    for (const ref of essays[s.id].flatMap((p) => p.references))
      for (const c of ref.startsWith('cfl-') ? group(ref).map((x) => x.id) : [ref])
        for (const e of claimEvents.get(c) ?? []) events.add(e)
    rendered.set(s.slug, events)
  }
  const preferred = ['first-land-sale', '1954-city-auction', '1926-real-estate-bust']
  for (const r of rows) {
    const url = new URL(r.href, 'https://example.test')
    if (r.source === 'creation')
      assert.ok(creationTimeline.some((e) => e.id === r.id) && r.href === '/stories/creation-1924-1926#timeline-' + r.id, r.id)
    else if (r.source === 'interwar')
      assert.ok(interwarTimeline.some((e) => e.id === r.id) && r.href === '/stories/interwar-1927-1945#timeline-' + r.id, r.id)
    else if (r.source === 'storms') assert.ok(storms.storms.some((s) => s.id === r.id) && url.searchParams.get('event') === r.id, r.id)
    else if (r.source === 'houses') assert.ok(houses.timeline.some((e) => e.id === r.id) && url.hash === '#event-' + r.id, r.id)
    else if (r.source === 'old-tampa-photos') assert.ok(otp.events.some((e) => e.id === r.id && url.pathname === '/places/' + e.slug), r.id)
    else if (r.source === 'waterfront') {
      assert.equal(url.pathname, '/explore', r.id)
      assert.ok(landmarkSlugs.has(url.searchParams.get('landmark')!), r.id)
      assert.equal(url.searchParams.get('year'), r.when.start.slice(0, 4), r.id)
    } else if (r.source === 'buildout') assert.equal(url.pathname + url.search, '/explore?year=' + r.when.start.slice(0, 4), r.id)
    else if (r.source === 'village-changes') {
      assert.equal(url.pathname + url.search, '/village?year=' + r.when.start.slice(0, 4), r.id)
      assert.ok(+r.when.start.slice(0, 4) >= 1925, r.id)
    }
    else {
      // A village sale links to the first story that shows it, else to the Village in its year.
      const first = preferred.find((slug) => rendered.get(slug)!.has(r.id))
      if (first) assert.equal(r.href, '/stories/' + first, r.id)
      else assert.equal(r.href, '/village?year=' + r.when.start.slice(0, 4), r.id)
    }
  }
})

test('every creation row lands on its own row of the master timeline', () => {
  // The story page shows the whole list (no starting era), so every row is on it.
  assert.match(readFileSync('src/app/stories/creation-1924-1926/page.tsx', 'utf8'), /<MasterTimeline\s*\/>/)
  const html = renderToStaticMarkup(createElement(MasterTimeline))
  const list = html.slice(html.indexOf('<ol'))
  const creation = rows.filter((r) => r.source === 'creation')
  assert.ok(creation.length > 0)
  for (const r of creation) {
    const target = decodeURIComponent(new URL(r.href, 'https://example.test').hash.slice(1))
    assert.ok(list.includes(` id="${target}"`), `${r.href} has no row with id "${target}" on the creation page`)
  }
})

test('every interwar row lands on its own row of the After the Boom master timeline', () => {
  // The series page shows the whole list (no starting era), so every row is on it.
  assert.match(readFileSync('src/app/stories/interwar-1927-1945/page.tsx', 'utf8'), /<MasterTimeline\s*\/>/)
  const html = renderToStaticMarkup(createElement(InterwarTimeline))
  const list = html.slice(html.indexOf('<ol'))
  const interwar = rows.filter((r) => r.source === 'interwar')
  assert.equal(interwar.length, 10)
  for (const r of interwar) {
    const target = decodeURIComponent(new URL(r.href, 'https://example.test').hash.slice(1))
    assert.ok(list.includes(` id="${target}"`), `${r.href} has no row with id "${target}" on the series page`)
  }
})

test('every event a series timeline publishes is a card, a row or a suppression with a reason', () => {
  const covered = new Set((inputs.rows.covered as { id: string }[]).map((c) => c.id))
  const suppressed = new Set(timelineData.suppressed.map((s) => s.id))
  for (const e of [...creationTimeline, ...interwarTimeline]) {
    const onCard = covered.has(e.id) || milestones.some((m) => m.events.includes(e.id))
    const asRow = rows.some((r) => r.id === e.id)
    assert.equal([onCard, asRow, suppressed.has(e.id)].filter(Boolean).length, 1, e.id)
  }
})

test('cards link to the series chapter that tells them, and the chapter links back', () => {
  const slugs = (series: Parameters<typeof cardsForChapter>[0], slug: string) =>
    cardsForChapter(series, slug).map((m) => m.slug)
  assert.deepEqual(slugs('interwar-1927-1945', 'a-hospital-on-the-park'), ['1927-hospital'])
  // The 1934 airport card belongs with the series chapter on the downtown airport, not with the story
  // of the jet that landed there by mistake in 2012.
  assert.deepEqual(slugs('interwar-1927-1945', 'the-downtown-airport'), ['1934-06-airport'])
  assert.equal(storyLink(milestoneBySlug('1934-06-airport')!)!.href, '/stories/interwar-1927-1945/the-downtown-airport')
  assert.deepEqual(slugs('after-1945', 'the-island-fills-up'), ['1945-10-22-new-owners', '1954-12-31-golf-course-closes', '1957-03-23-island-fills-in'])
  assert.deepEqual(slugs('after-1945', 'venetian-and-the-second-bridge'), ['1966-twin-bridges'])
  assert.deepEqual(storyLink(milestoneBySlug('1927-hospital')!), {
    href: '/stories/interwar-1927-1945/a-hospital-on-the-park',
    title: 'A Hospital on the Park',
  })
  for (const series of ['creation-1924-1926', 'interwar-1927-1945', 'after-1945'])
    assert.match(
      readFileSync(`src/app/stories/${series}/[chapter]/page.tsx`, 'utf8'),
      new RegExp(`cardsForChapter\\('${series}', chapter\\.slug\\)`),
    )
})

test('the compiler stops on a card that breaks a rule', () => {
  const rejects = (m: object, pattern: RegExp, c = ctx) => assert.throws(() => checkMilestone(m, c), pattern)
  const pool = raw('1929-pool')
  /** The card with its first photograph changed. */
  type Raw = { media: { credit: object }[] }
  const shot = <M extends Raw>(m: M, change: object) => ({ ...m, media: [{ ...m.media[0], ...change }, ...m.media.slice(1)] })
  const credited = <M extends Raw>(m: M, change: object) => shot(m, { credit: { ...m.media[0].credit, ...change } })
  assert.equal(checkMilestone(pool, ctx).slug, '1929-pool')

  rejects({ ...pool, claim_refs: [...pool.claim_refs, 'clm-99999'] }, /unknown claim clm-99999/)
  rejects({ ...pool, claim_refs: [...pool.claim_refs, 'clm-0269'] }, /cites clm-0269, which rests on a private source/)
  rejects({ ...pool, event_refs: ['evt-99999'] }, /unknown event evt-99999/)
  rejects(shot(pool, { asset_ref: 'ast-99999' }), /unknown asset ast-99999/)
  const regraded = new Map(ctx.claims)
  const sale = raw('1924-10-04-first-sale')
  const cited = sale.claim_refs[0]
  regraded.set(cited, { ...ctx.claims.get(cited), evidence_class: 'speculation' })
  rejects(sale, new RegExp(`claim ${cited} is graded speculation`), { ...ctx, claims: regraded })
  rejects({ ...pool, expected_classes: { ...pool.expected_classes, 'clm-0001': 'estimate' } }, /does not cite/)

  rejects({ ...pool, date: { ...pool.date, start: '1930' } }, /disagrees with its first event/)
  const med = raw('1925-mediterranean-revival')
  rejects({ ...med, date: { start: '1925-06', end: null, precision: 'month' } }, /disagrees with its first event/)
  rejects({ ...raw('1924-03-04-city-takes-the-deal'), date: { start: '1924-03-05', end: '1924-03-06', precision: 'day' } }, /disagrees/)
  rejects({ ...pool, date: { start: '1929', end: '1929', precision: 'year' } }, /before it starts/)
  rejects({ ...pool, era: 'filling' }, /falls in era bust/)

  // The first sentence stands alone in the header search. Initials, times and abbreviations do not end one.
  assert.equal(sentences('W. Howard Frankland and three partners bought Davis Islands, Inc.'), 1)
  assert.equal(sentences('At 12:42 a.m. on September 27, 2024, the bay stood high. A U.S. flight saw it.'), 2)
  assert.equal(sentences('Mayor D. B. McKay dedicated the permanent Davis Islands Bridge.'), 1)
  for (const m of milestones) {
    assert.equal(sentences(m.summary), 1, m.slug)
    assert.ok(m.paragraphs[0].startsWith(m.summary), m.slug)
    assert.equal(m.text, m.paragraphs.join(' '), m.slug)
  }

  // An end comes from the record: an event's or a cited claim's end, or the unit after the latest event.
  rejects({ ...pool, date: { start: '1929', end: '1931', precision: 'year' } }, /ends 1931, which is neither/)
  assert.doesNotThrow(() => checkMilestone({ ...pool, date: { start: '1929', end: '1930', precision: 'year' } }, ctx))
  assert.equal(checkMilestone(med, ctx).when.text, '1925 to 1926') // clm-9919 runs 1925 to 1926
  rejects({ ...med, date: { ...med.date, end: '1928' } }, /ends 1928, which is neither/)
  const teardowns = raw('2024-11-teardowns') // events on 2024-11-21 and 2025-08-15
  assert.equal(checkMilestone(teardowns, ctx).when.text, 'November 2024 to August 2025')
  rejects({ ...teardowns, date: { ...teardowns.date, end: '2025-10' } }, /month after its latest event \(2025-09\)/)
  const webster = raw('1926-08-stone-and-webster') // ends with evt-9909, November to December 1927
  assert.equal(checkMilestone(webster, ctx).when.text, 'August 1926 to December 1927')

  // A day the accounts dispute reads "6 or 10", and only on a card that shows the open conflict.
  const dredges = raw('1924-10-06-dredges-start')
  assert.equal(checkMilestone(dredges, ctx).when.text, 'October 6 or 10, 1924')
  assert.equal(checkMilestone({ ...dredges, date: { ...dredges.date, either: undefined } }, ctx).when.text, 'October 6 to 10, 1924')
  assert.equal(checkMilestone(raw('1926-10-12-davis-lost-at-sea'), ctx).when.text, 'October 12 or 13, 1926')
  const auction = raw('1954-08-10-park-auction') // a day range with no conflict on the card
  rejects({ ...auction, date: { ...auction.date, either: true } }, /shows no open conflict/)
  rejects({ ...dredges, date: { ...dredges.date, either: 'yes' } }, /must be true or left out/)
  const boom = raw('1926-06-boom-ends')
  rejects({ ...boom, conflict_refs: dredges.conflict_refs, date: { ...boom.date, either: true } }, /needs a range from one day/)

  const assets = (status: string) => {
    const map = new Map(ctx.assets)
    map.set(pool.media[0].asset_ref, { ...ctx.assets.get(pool.media[0].asset_ref), rights_status: status })
    return { ...ctx, assets: map }
  }
  for (const status of ['CC BY-NC 3.0', 'CC BY-ND 4.0', 'public_domain_candidate', 'credited_link', 'link only', 'in_copyright', 'Google ToS', 'not_checked'])
    rejects(pool, /not cleared/, assets(status))
  const burns = raw('1967-01-26-coliseum-burns')
  // The Coliseum fire photograph is CC BY 3.0: it needs the licence, its URL, a title and a page.
  rejects(credited(burns, { licence_url: null }), /needs credit\.licence_url/)
  rejects(credited(burns, { title: null }), /needs credit\.title/)
  rejects(credited(burns, { licence: 'CC BY 4.0' }), /"CC BY 4\.0" is not the asset's "CC BY 3\.0"/)
  rejects(credited(pool, { licence: 'Free to use' }), /Public domain/)
  // Every credit gives creator, date as catalogued, repository and the record page, for any licence.
  for (const k of ['creator', 'date', 'repository', 'page_url']) {
    rejects(credited(pool, { [k]: undefined }), new RegExp(`needs credit\\.${k}`))
    rejects(credited(pool, { [k]: ' ' }), new RegExp(`needs credit\\.${k}`))
  }
  rejects(
    credited(pool, { page_url: 'http://digitalcollections.hcplc.org/x' }),
    /https address/,
  )
  rejects(
    credited(pool, { date: '1930' }),
    /does not give the date as catalogued, October 10, 1930/,
  )
  rejects(shot(pool, { alt: 'Photo of the pool entrance.' }), /Photo of/)
  rejects(shot(pool, { alt: 'image of the pool entrance.' }), /Photo of/)
  rejects(shot(pool, { width: 0 }), /positive integers/)
  rejects({ ...pool, media: undefined }, /needs a media list/)
  rejects({ ...pool, media: [{ type: 'poster', asset_ref: 'ast-0001' }] }, /unknown media type poster/)
  rejects({ ...pool, media: [pool.media[0], pool.media[0]] }, /shows ast-\d+ twice/)
  rejects({ ...pool, media: [{ type: 'link', href: 'http://example.test', holder: 'A holder' }] }, /https href/)
  rejects({ ...pool, media: [{ type: 'figure', kind: 'pie', title: 'A', caption: 'B', alt: 'C' }] }, /unknown figure kind pie/)
  // A video's still is held to the same rights rules as a photograph.
  const airfield = raw('1934-06-airport')
  const film = airfield.media.find((x: { type: string }) => x.type === 'video')
  rejects({ ...airfield, media: [{ ...film, still: { ...film.still, asset_ref: 'ast-0029' } }] }, /ast-0029 has rights .* which are not cleared/)
  assert.deepEqual(checkMilestone({ ...pool, media: [] }, ctx).media, [])

  rejects({ ...pool, title: Array(15).fill('word').join(' ') }, /title has 15 words/)
  rejects({ ...pool, title: 'The pool opens' }, /title has 3 words/)
  rejects({ ...pool, title: 'A pool: on the island' }, /colon/)
  rejects({ ...pool, title: 'A new pool opens?' }, /question mark/)
  rejects({ ...pool, title: 'A new pool opens.' }, /ends with a period/)
  rejects({ ...pool, short: '' }, /short name/)
  rejects({ ...pool, short: 'A short name that is far too long for a list' }, /short name/)
  // The pool's own text with one sentence put before it.
  const opening = (words: string) => [words, ...pool.text]
  rejects({ ...pool, text: 'The pool opened.' }, /list of one to three paragraphs/)
  rejects({ ...pool, text: ['The pool opened.'] }, /text has 3 words \(40 to 140\)/)
  rejects({ ...pool, text: [Array(35).fill('word').join(' ') + '. ' + Array(110).fill('word').join(' ') + '.'] }, /text has 145 words/)
  rejects({ ...pool, text: [Array(41).fill('word').join(' ') + '.'] }, /first sentence has 41 words/)
  rejects({ ...pool, text: opening('The pool opened \u2014 on the island.').slice(0, 3) }, /an em dash/)
  rejects({ ...pool, title: 'The pool \u2013 opens here' }, /an en dash/)
  rejects(shot(pool, { caption: 'The pool \u2014 in 1930.' }), /photo caption uses an em dash/)
  for (const phrase of rules.banned) {
    rejects({ ...pool, text: opening(`Plain words, then ${phrase} here.`) }, new RegExp(escape(phrase), 'i'))
    rejects({ ...pool, text: opening(`${phrase[0].toUpperCase() + phrase.slice(1)} at the start.`) }, new RegExp(escape(phrase), 'i'))
  }
  rejects({ ...pool, text: opening('It\u2019s worth noting that the pool opened.') }, /it's worth noting/)
  rejects({ ...pool, links: { ...pool.links, page: { href: '/storms', text: 'A hidden gem' } } }, /page link text/)

  const extend = (tail: string) => [...pool.text.slice(0, -1), pool.text.at(-1).replace(/\.$/, tail)]
  rejects({ ...pool, text: extend(', and it cost 4,321 dollars.') }, /the number 4321/)
  assert.doesNotThrow(() => checkMilestone({ ...pool, text: extend(', and it cost 4,321 dollars.'), number_notes: { 4321: 'A test note.' } }, ctx))
  rejects({ ...pool, text: extend(', where the water stood 3.75 feet deep.') }, /the number 3.75/)

  // A postcard whose catalogue date is a placeholder (1900) never shows that date.
  const postcard = (credit: object, photo: object = {}) => credited(shot(pool, { asset_ref: 'ast-9701', ...photo }), credit)
  rejects(postcard({ date: '1900' }), /placeholder catalogue date 1900, which its credit\.date must not show/)
  rejects(postcard({ date: 'Postcard, 1900' }), /credit\.date must not show/)
  rejects(postcard({ date: 'Postcard, undated' }, { caption: 'A postcard of the island, 1900.' }), /its caption must not show/)
  rejects(postcard({ date: 'Postcard, undated' }, { alt: 'A 1900 postcard of the bay.' }), /its alt must not show/)
  rejects(postcard({ date: 'Postcard' }), /must say "Postcard, undated" or give the period "circa 1900s"/)
  assert.doesNotThrow(() => checkMilestone(postcard({ date: 'Postcard, undated' }), ctx))
  assert.doesNotThrow(() => checkMilestone(postcard({ date: 'Circa 1900s' }), ctx))

  const islands = raw('1874-two-islands')
  rejects({ ...islands, conflict_refs: [] }, /open conflict cfl-0001 is attached/)
  rejects({ ...pool, conflicts_waived: { 'cfl-0040': 'A reason.' } }, /waives conflict cfl-0040/)
  rejects({ ...pool, conflict_refs: ['cfl-0040'] }, /shows conflict cfl-0040/)
  rejects({ ...pool, conflict_refs: ['cfl-9999'] }, /unknown conflict cfl-9999/)
  const bridge = raw('1924-11-08-wooden-bridge')
  // The catalog has this photograph in 1925. The day in the reviewed corrections is the one asked for.
  rejects(credited(bridge, { date: '1925' }), /does not give the date as catalogued, November 27, 1926/)
  rejects({ ...bridge, conflicts_waived: { ...bridge.conflicts_waived, 'cfl-0006': ' ' } }, /no reason/)
  // A claim tied to a level-three register entry (the waterfront batch) meets its open conflict.
  const airport = raw('1934-06-airport')
  const runway = {
    ...airport,
    claim_refs: [...airport.claim_refs, 'clm-9320'],
    expected_classes: { ...airport.expected_classes, 'clm-9320': ctx.claims.get('clm-9320').evidence_class },
  }
  rejects(runway, /open conflict cfl-9302 is attached to a cited claim but neither shown nor waived/)
  assert.equal(checkMilestone({ ...runway, conflict_refs: [...runway.conflict_refs, 'cfl-9302'] }, ctx).accountsDiffer, true)

  rejects({ ...pool, links: { ...pool.links, map: { year: 1929, landmark: 'nowhere' } } }, /unknown landmark nowhere/)
  rejects({ ...pool, links: { ...pool.links, map: { year: 1870 } } }, /outside/)
  rejects({ ...pool, links: { ...pool.links, map: { place: 'nowhere' } } }, /unknown place nowhere/)
  rejects({ ...pool, links: { ...pool.links, map: { layer: 'houses', house: 'nowhere' } } }, /unknown house nowhere/)
  rejects({ ...pool, links: { ...pool.links, story: 'Not A Slug' } }, /bad story link/)
  rejects({ ...pool, links: { ...pool.links, story: 'stories-1999/a-chapter' } }, /bad story link/)
})

test('the compiler stops when the list of cards or the rows break a rule', () => {
  const variant = (change: (i: typeof inputs) => void) => {
    const copy = { ...inputs, milestones: structuredClone(inputs.milestones), rows: structuredClone(inputs.rows) }
    change(copy)
    return () => compileTimeline(copy)
  }
  assert.throws(
    variant((i) => ([i.milestones[0], i.milestones[1]] = [i.milestones[1], i.milestones[0]])),
    /date order/,
  )
  assert.throws(variant((i) => (i.milestones[3].slug = i.milestones[2].slug)), /repeats/)
  assert.throws(variant((i) => (i.milestones = i.milestones.slice(0, 29))), /between 30 and 45/)
  // A row from an event no compiled page publishes.
  assert.throws(variant((i) => i.rows.categories.law.push('evt-9516')), /evt-9516 is given a category, but no compiled page publishes it/)
  // A published event that is neither a card, suppressed nor categorized.
  assert.throws(
    variant((i) => (i.rows.categories.law = i.rows.categories.law.filter((id: string) => id !== 'evt-0002'))),
    /evt-0002 \(published by creation\) is neither on a card, suppressed with a reason, nor in a category/,
  )
  // One event in two categories.
  assert.throws(variant((i) => i.rows.categories.maps.push('evt-0002')), /evt-0002 is in two categories/)
  // Suppressions need a reason and must match something.
  assert.throws(variant((i) => (i.rows.suppressed[0].reason = '')), /no reason/)
  assert.throws(variant((i) => i.rows.suppressed.push({ id: 'vlg-bld-9999-1950-fire', reason: 'A test.' })), /matches no row/)
  assert.throws(variant((i) => i.rows.suppressed.push({ id: 'evt-9516', reason: 'A test.' })), /no compiled page publishes it/)
  // A main event cannot also be a row.
  assert.throws(variant((i) => i.rows.categories.law.push('evt-0016')), /on a card and also/)
  // Every waterfront milestone is a row, a suppression or intake.
  assert.throws(
    variant((i) => (i.rows.waterfront.intake = i.rows.waterfront.intake.filter((id: string) => id !== 'wf-yacht-club-2004'))),
    /wf-yacht-club-2004 .* is neither a row, suppressed nor intake/,
  )
  // A waterfront row joins an event of its own year.
  assert.throws(variant((i) => (i.rows.waterfront.rows[0].events = ['evt-9302'])), /dated 1927, not 1925/)
  // Every buildout reading is a row or covered by a card.
  assert.throws(variant((i) => i.rows.buildout.rows.pop()), /snap-1995 is neither a row nor covered/)
  // A thumbnail must be cleared (ast-0029 is in copyright).
  assert.throws(variant((i) => (i.rows.thumbs[0].asset = 'ast-0029')), /ast-0029 has rights .* which are not cleared/)
  // Its one-line credit prints the catalogue date, so a placeholder date stops the build.
  assert.throws(variant((i) => (i.rows.thumbs[0].asset = 'ast-9701')), /thumbnail ast-9701 has a placeholder catalogue date \(1900\)/)
  // A buildout reading names its own flight: the same day and the same flight number.
  assert.throws(variant((i) => (i.rows.buildout.rows[1].events = ['evt-5202'])), /snap-1965 \(1965-10-27\) names evt-5202, dated 1973-09-13/)
  assert.throws(variant((i) => (i.rows.buildout.rows[1].events = ['evt-9999'])), /snap-1965 names unknown event evt-9999/)
  // A range left out of intake review needs a reason.
  assert.throws(variant((i) => (i.rows.intake.excluded[0].reason = ' ')), /excluded range evt-3201 to evt-3231 has no reason/)
  // Without the exclusion, the permit records are listed for intake review like any other event.
  const permits = compileTimeline({ ...inputs, rows: { ...inputs.rows, intake: { ...inputs.rows.intake, excluded: [] } } })
  assert.equal(permits.generated.intake.filter((i: { ref: string }) => /^evt-32\d\d$/.test(i.ref)).length, 31)
  // A record with nothing to grade it fails by name (F8): a village sale with no claims.
  const village = structuredClone(inputs.compiled.village)
  village.sales.find((s: { id: string }) => s.id === 'evt-2203').claims = []
  assert.throws(() => compileTimeline({ ...inputs, compiled: { ...inputs.compiled, village } }), /village sale evt-2203 has no claims to grade it/)
  // Era copy follows the copy rules.
  assert.throws(
    () => compileTimeline({ ...inputs, eras: inputs.eras.map((e: { key: string }) => (e.key === 'bust' ? { ...e, sentence: 'A pivotal time.' } : e)) }),
    /pivotal/,
  )
})

test('compiler helpers', () => {
  assert.equal(cleanTitle('Dredging begins (Oct. 6 or Oct. 10, 1924; cfl-0008)'), 'Dredging begins (Oct. 6 or Oct. 10, 1924)')
  assert.equal(cleanTitle('Temporary wooden bridge from De Leon Street opens (cfl-0006)'), 'Temporary wooden bridge from De Leon Street opens')
  assert.equal(cleanTitle('A title with no ids (1925)'), 'A title with no ids (1925)')
  assert.equal(cleanTitle('A sale; see clm-0055'), 'A sale')
  assert.deepEqual(numberTokens('In 1925 a $1,683,582 sale, 129.7 acres, 12:42 a.m., 7 lots and 13-story towers.'), [
    '1925',
    '1683582',
    '129.7',
    '12:42',
    '13',
  ])
  assert.equal(labelOf(['verified_primary_fact', 'corroborated_fact']), 'corroborated_fact')
  assert.equal(labelOf(['corroborated_fact', 'estimate', 'verified_primary_fact']), 'estimate')
  assert.equal(labelOf(['interpretation', 'estimate']), 'interpretation')
  assert.equal(labelOf(['unverified_assertion', 'community_recollection']), 'unverified_assertion')
  assert.throws(() => labelOf([], 'Timeline row evt-0000'), /Timeline row evt-0000 has no evidence class to grade it/)
  assert.throws(() => labelOf(['certain'], 'Timeline row evt-0000'), /Timeline row evt-0000 has unknown evidence class certain/)
  for (const s of ['public_domain', 'public_domain (NoC-US)', 'NoC-US', 'no_known_copyright_restrictions', 'CC BY 3.0', 'CC BY-SA 4.0'])
    assert.equal(isCleared(s), true, s)
  for (const s of ['CC BY-NC 3.0', 'CC BY-NC-SA 4.0', 'CC BY-ND 4.0', 'link only', 'credited_link', 'in_copyright', 'in_copyright (fair use)', 'Google ToS', 'public_domain_candidate', 'not_checked', '', undefined])
    assert.equal(isCleared(s), false, String(s))
  assert.ok(agreesWithEvent({ start: '1925', precision: 'year' }, { start: '1925', precision: 'year' }))
  assert.ok(agreesWithEvent({ start: '2024-11', precision: 'month' }, { start: '2024-11-21', precision: 'day' }))
  assert.ok(!agreesWithEvent({ start: '2024-11-21', precision: 'day' }, { start: '2024-11', precision: 'month' }))
  assert.ok(!agreesWithEvent({ start: '1924-10-06', precision: 'day' }, { start: '1924-10-06', precision: 'range' }))
  assert.ok(!agreesWithEvent({ start: '1925', precision: 'year' }, { start: '1926-01-01', precision: 'day' }))
  // clm-0058 has no conflict_refs of its own, but the register lists it under cfl-2202.
  assert.ok(attachedConflicts(['clm-0058'], ctx).includes('cfl-2202'))
  assert.deepEqual(bannedHits('A gem of a day', rules), ['"gem"'])
  assert.deepEqual(bannedHits('Good management', rules), [])
  assert.deepEqual(bannedHits('It\u2019s worth noting', rules), ['"it\'s worth noting"'])
  assert.deepEqual(bannedHits('1924\u20131926', rules), ['an en dash'])
  // A phrase is the same phrase across a line break, a tab, two spaces or a no-break space.
  assert.deepEqual(bannedHits('rich\nhistory', rules), ['"rich history"'])
  assert.deepEqual(bannedHits('Rich  history', rules), ['"rich history"'])
  assert.deepEqual(bannedHits('A\u00a0glimpse of the bay', rules), ['"a glimpse"'])
  assert.deepEqual(bannedHits('It ushered\tin a new age', rules), ['"ushered in"'])
  assert.deepEqual(bannedHits('This marked a turning\n   point', rules), ['"marked a turning point"'])
  assert.deepEqual(bannedHits('rich\n\nhistory of it\u2019s\u00a0worth noting', rules), ['"rich history"', '"it\'s worth noting"'])

  // The register's level-three entries (the waterfront batch: "### cfl-NNNN", a dash, the title, and
  // Position A and B in place of Sides) parse like the others.
  const register = parseRegister(inputs.register)
  for (const id of ['cfl-9301', 'cfl-9302', 'cfl-9303']) {
    const c = register.get(id)
    assert.ok(c, id)
    assert.ok(c.title && !/^[\u2013\u2014-]/.test(c.title), `${id} title "${c.title}"`)
    assert.match(c.sides, /^Position A \([^)]+\): .+ Position B \([^)]+\): .+/, id)
    assert.ok(c.status && c.open, id)
  }
  assert.match(register.get('cfl-9302').title, /^Peter O\. Knight Airport \(KTPF\) runway lengths/)
  assert.match(register.get('cfl-9303').status, /^Open\./)
  // Their fields stop at the next entry: cfl-9301 does not take cfl-9302's positions.
  assert.ok(!register.get('cfl-9301').sides.includes('Runway'))
  assert.equal(register.get('cfl-0001').title, 'Names of the two islands')
  assert.ok(attachedConflicts(['clm-9320'], ctx).includes('cfl-9302'))
  assert.deepEqual(ctx.conflicts.get('cfl-9302').members, ['clm-9320', 'clm-9321'])
  // Every conflict a research claim names has a register entry.
  for (const [id, c] of ctx.claims as Map<string, { conflict_refs?: string[] }>)
    for (const ref of c.conflict_refs ?? []) assert.ok(ctx.conflicts.has(ref), `${id} names ${ref}, which the register parser does not find`)

  // A catalogue date the research calls a placeholder, and the period it gives instead.
  assert.deepEqual(placeholderDate(ctx.assets.get('ast-9701')), { date: '1900', period: 'circa 1900s' })
  assert.equal(placeholderDate(ctx.assets.get('ast-9530')), null)
})

test('the compiler says dates and evidence words exactly as the site does', () => {
  assert.deepEqual(compilerEvidenceText, evidenceText)
  const all = [...milestones.map((m) => m.when), ...rows.map((r) => r.when)]
  for (const w of all) {
    assert.equal(compilerEventDate(w.start, w.end, w.precision), eventDate(w.start, w.end, w.precision))
    assert.equal(compilerSortKey(w.start), sortKey(w.start))
  }
  for (const [start, end, precision] of [
    ['1926-06', '1926-09', 'month'],
    ['1950', null, 'decade'],
    ['1924-10-30', '1924-11-03', 'range'],
    ['2015-09-02', '2022', 'range'],
    ['1905', null, 'approximate'],
    // A start coarser than its end: compared at the shorter length.
    ['1926', '1926-09', 'range'],
    ['1926', '1927-03', 'range'],
    ['1926-06', '1926-07-01', 'range'],
    ['1926-06', '1926-07-15', 'range'],
  ] as [string, string | null, string][])
    assert.equal(compilerEventDate(start, end, precision), eventDate(start, end, precision))
})

/** Every file under a folder, or none if it does not exist. */
function files(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    return statSync(path).isDirectory() ? files(path) : [path]
  })
}

/** A TypeScript or TSX file as a syntax tree. */
const parse = (file: string, code = readFileSync(file, 'utf8')) =>
  ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
/** The character references JSX turns into text: numeric ones and the named ones copy is likely to use. */
const named: Record<string, string> = {
  amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', nbsp: '\u00a0', mdash: '\u2014', ndash: '\u2013',
  lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', hellip: '\u2026', middot: '\u00b7',
}
const decode = (text: string) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, ref: string) =>
    ref[0] !== '#'
      ? (named[ref.toLowerCase()] ?? whole)
      : String.fromCodePoint(/^#x/i.test(ref) ? parseInt(ref.slice(2), 16) : Number(ref.slice(1))),
  )
/**
 * Every string a component can show, read from its syntax tree: JSX text (whatever sits beside it in
 * braces), attribute strings, string literals and the fixed parts of template literals, with JSX
 * character references decoded. Expressions (Resident Stories data among them) are never read, and
 * import paths are not copy.
 */
function uiStrings(file: string, code?: string) {
  const out: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return
    if (ts.isJsxText(node)) {
      if (!node.containsOnlyTriviaWhiteSpaces) out.push(decode(node.text))
    } else if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    )
      out.push(decode(node.text))
    ts.forEachChild(node, visit)
  }
  visit(parse(file, code))
  return out
}
/** Every JSX element: its tag and its attributes (a string, true when bare, null when computed). */
function jsxElements(file: string, code?: string) {
  const out: { tag: string; attrs: Map<string, string | true | null> }[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attrs = new Map<string, string | true | null>()
      for (const a of node.attributes.properties) {
        if (!ts.isJsxAttribute(a)) continue
        const init = a.initializer
        const inner = init && ts.isJsxExpression(init) ? init.expression : init
        attrs.set(
          a.name.getText(),
          !init ? true : inner && (ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner)) ? inner.text : null,
        )
      }
      out.push({ tag: node.tagName.getText(), attrs })
    }
    ts.forEachChild(node, visit)
  }
  visit(parse(file, code))
  return out
}
/** The page's own source files: the timeline components and the route. */
const pageSources = () => [...files('src/components/timeline'), ...files('src/app/timeline')].filter((f) => /\.tsx?$/.test(f))

test('the copy check reads every string a component can show', () => {
  // The fixture puts a banned phrase in each shape a pattern over the source text would miss.
  const hits = new Set(uiStrings('tests/fixtures/timeline-copy.tsx').flatMap((text) => bannedHits(text, rules)))
  assert.deepEqual([...hits].sort(), [
    '"delve"',
    '"gem"',
    '"hidden gem"',
    '"iconic"',
    '"it\'s worth noting"',
    '"marked a turning point"',
    '"pivotal"',
    '"rich history"',
    '"tapestry"',
    'an em dash',
  ])
  // Interpolated text is split at the braces and read on both sides; imports are skipped.
  const strings = uiStrings('sample.tsx', "import x from 'gem'\nexport const A = () => <p>Showing {n} main events and {m} storms.</p>")
  assert.deepEqual(strings, ['Showing ', ' main events and ', ' storms.'])
  const elements = jsxElements('sample.tsx', 'export const A = () => <label><input type="checkbox" name="show" checked={on} /></label>')
  assert.deepEqual(
    elements.map((e) => [e.tag, Object.fromEntries(e.attrs)]),
    [['label', {}], ['input', { type: 'checkbox', name: 'show', checked: null }]],
  )
})

test('the timeline copy follows the house rules', (t) => {
  const check = (what: string, text: string | null | undefined) => {
    if (text == null) return
    const hits = bannedHits(text, rules)
    assert.deepEqual(hits, [], `${what}: "${text}"`)
  }
  check('h1', timelineData.intro.h1)
  check('lede', timelineData.intro.lede)
  for (const e of timelineEras) for (const k of ['title', 'span', 'sentence', 'intro'] as const) check(`era ${e.key} ${k}`, e[k])
  for (const c of categories) check('category ' + c.key, c.name)
  for (const m of milestones) {
    for (const [k, v] of [
      ['title', m.title],
      ['text', m.text],
      ['short name', m.short],
      ['page link', m.links.page?.text],
    ] as const)
      check(`${m.slug} ${k}`, v)
    for (const photo of photosOf(m)) {
      for (const k of ['alt', 'caption', 'dateNote'] as const) check(`${m.slug} ${photo.asset} ${k}`, photo[k])
      for (const k of ['creator', 'date', 'repository', 'licence'] as const) check(`${m.slug} ${photo.asset} credit ${k}`, photo.credit[k])
    }
    for (const item of m.media) {
      if (item.type === 'figure') for (const k of ['title', 'caption', 'alt'] as const) check(`${m.slug} chart ${k}`, item[k])
      if (item.type === 'link') check(`${m.slug} holder`, item.holder)
      if (item.type === 'video') for (const k of ['title', 'host', 'date', 'note'] as const) check(`${m.slug} video ${k}`, videoById(item.video)[k])
    }
    for (const w of m.waived) check(`${m.slug} waiver ${w.id}`, w.reason)
  }
  // Row titles the compiler writes itself (the buildout readings). Other row titles are the published
  // titles of the source pages, shown verbatim; the rows test checks those for dashes and research ids.
  for (const r of rows) {
    if (r.source === 'buildout') check(`row ${r.id}`, r.title)
    check(`row ${r.id} thumb alt`, r.thumb?.alt)
    check(`row ${r.id} thumb credit`, r.thumb?.credit)
  }
  for (const t of inputs.rows.thumbs) check(`thumb ${t.row} alt`, t.alt)
  for (const s of timelineData.suppressed) check(`suppressed ${s.id}`, s.reason)
  for (const h of timelineData.held) check(`held ${h.id}`, h.reason)
  for (const i of timelineData.intake) check(`intake ${i.ref}`, i.reason)

  // The page's own words: every string the timeline components and route can show, read from their
  // syntax trees (see uiStrings). Resident Stories data arrives in expressions, never literals, so it
  // is not checked here. No source file may hold a literal em or en dash, in comments either.
  const sources = pageSources()
  if (!sources.some((f) => f.endsWith('.tsx'))) t.diagnostic('src/components/timeline has no components yet')
  for (const f of sources) {
    for (const text of uiStrings(f)) check(f, text)
    for (const d of rules.dashes) assert.ok(!readFileSync(f, 'utf8').includes(d), f + ' has a dash in its source')
  }
})

test('View sources shows no research id and none of the register notes to its editors', () => {
  // Every form of research id, written out here rather than taken from the compiler, and the working
  // notes the register's own words carried onto the page before src/content/conflict-wording.json.
  const id = /\b(?:cfl|clm|evt|src|ast|bld|bst|unt|biz|occ|per|plc|org|par|lm|snap)-\d{4,}\b|\bA\d{4}\b/
  const note = /current site|\bbatch \d|should be reviewed|keep both|keep the others|present all|prefer the|do not publish|the site should|site's record/i
  const check = (where: string, text: string | null | undefined, notes = true) => {
    if (!text) return
    assert.ok(!id.test(text), `${where} names ${text.match(id)?.[0]}: "${text}"`)
    if (notes) assert.ok(!note.test(text), `${where} has the working note "${text.match(note)?.[0]}": "${text}"`)
  }
  // Each card as the page renders it, View sources included, with the words screen readers hear (alt
  // text and link names), then its photograph's caption in the viewer.
  const said = (html: string) =>
    [decode(html.replace(/<[^>]*>/g, ' ')), ...[...html.matchAll(/\s(?:alt|aria-label)="([^"]*)"/g)].map((m) => decode(m[1]))].join(' ')
  for (const m of milestones) {
    const page = renderToStaticMarkup(createElement(Card, { m, place: 1, of: 1 }))
    assert.ok(page.includes('data-how-we-know'), m.slug)
    check(m.slug, said(page))
    for (const photo of photosOf(m)) check(m.slug + ' in the viewer', said(renderToStaticMarkup(createElement(ViewerCaption, { photo }))))
  }
  // The same words in the compiled file, with the rest the page shows from research: the sources
  // and the rows. View sources names a source by its title or a plain name for it; the sources page,
  // which lists the rest of a source's record, is checked here for ids only.
  for (const c of Object.values(timelineData.claims)) check(c.id, c.value)
  for (const c of Object.values(timelineData.conflicts))
    for (const k of ['title', 'sides', 'reason', 'status'] as const) check(`${c.id} ${k}`, c[k])
  for (const s of Object.values(timelineData.sources)) {
    check(`${s.id} title`, s.title)
    check(`${s.id} name`, sourceName(s.id))
    for (const d of rules.dashes) assert.ok(!sourceName(s.id).includes(d), `${s.id} is shown with a dash`)
    for (const k of ['creator', 'publisher', 'date', 'repository'] as const) check(`${s.id} ${k}`, s[k], false)
  }
  for (const id of Object.keys(plainSourceNames)) assert.ok(timelineData.sources[id], `${id} is named, but no card cites it`)
  for (const r of rows) check(r.id, r.title)
  // The two disputes whose register words spoke of an earlier website as "the site" no longer do,
  // and two whose ids came out read as they should.
  for (const id of ['cfl-0001', 'cfl-0014']) {
    const c = conflictById(id)
    assert.ok(!/\bsite\b/i.test([c.title, c.sides, c.reason, c.status].join(' ')), id)
  }
  assert.equal(
    conflictById('cfl-4202').sides,
    'The 1931 Sanborn insurance map says “Built 1926”. The library catalog and Kite-Powell say it opened in 1927.',
  )
  assert.match(conflictById('cfl-9404').sides, /^The National Register form counts 64 building permits/)
  assert.equal(conflictById('cfl-9404').status, '')
})

test('nothing lets a reader submit, suggest, vote on or report a timeline event', () => {
  for (const f of files('src/app/timeline')) {
    assert.ok(!/(^|\/)route\.[jt]sx?$/.test(f), f + ' is a route handler')
    assert.ok(!/['"]use server['"]/.test(readFileSync(f, 'utf8')), f + ' has a server action')
  }
  for (const f of files('src/components/timeline')) {
    const code = readFileSync(f, 'utf8')
    assert.ok(!/<form\b/i.test(code), f + ' has a form')
    assert.ok(!/['"]use server['"]/.test(code), f + ' has a server action')
    assert.ok(!/method:\s*['"](?:POST|PUT|PATCH|DELETE)['"]/i.test(code), f + ' sends data')
  }
  // The page renders no form, no textarea, no editable text and no input but the legend checkboxes.
  for (const f of pageSources()) {
    for (const { tag, attrs } of jsxElements(f)) {
      assert.ok(!['form', 'textarea'].includes(tag), `${f} renders a <${tag}>`)
      if (tag === 'input') assert.equal(attrs.get('type'), 'checkbox', `${f} renders an input that is not a legend checkbox`)
      assert.ok(!attrs.has('contentEditable'), `${f} makes text editable`)
    }
    assert.ok(!/createElement\(\s*['"`](?:form|input|textarea)\b/.test(readFileSync(f, 'utf8')), f + ' creates a form control')
  }
  // No new route under src/app/api and no new table or migration: the lists main had when this
  // branch began. A later change for another feature that adds a route or a migration adds it here.
  const routes = [
    'community/route.ts',
    'resident-stories/admin/emails/route.ts',
    'resident-stories/admin/items/route.ts',
    'resident-stories/admin/route.ts',
    'resident-stories/admin/stories/[id]/route.ts',
    'resident-stories/auth/sign-in/route.ts',
    'resident-stories/auth/sign-out/route.ts',
    'resident-stories/auth/verify/route.ts',
    'resident-stories/fixture-storage/public/[...key]/route.ts',
    'resident-stories/fixture-storage/route.ts',
    'resident-stories/photos/[id]/route.ts',
    'resident-stories/profile/route.ts',
    'resident-stories/public/memories/route.ts',
    'resident-stories/public/search/route.ts',
    'resident-stories/removal-requests/route.ts',
    'resident-stories/reports/route.ts',
    'resident-stories/session/route.ts',
    'resident-stories/stories/[id]/[action]/route.ts',
    'resident-stories/stories/[id]/photos/route.ts',
    'resident-stories/stories/[id]/route.ts',
    'resident-stories/stories/route.ts',
    'resident-stories/suggested-places/route.ts',
  ].map((f) => 'src/app/api/' + f)
  assert.deepEqual(files('src/app/api').sort(), routes.sort(), 'this branch adds no API route')
  assert.deepEqual(
    files('supabase/migrations').sort(),
    ['supabase/migrations/0001_resident_stories.sql', 'supabase/migrations/0002_resident_stories_connected.sql'],
    'this branch adds no table or migration',
  )
  for (const f of files('src/app/api')) assert.ok(!/timeline/i.test(f), f + ' is a timeline API')
  // The compiled file holds nothing from Resident Stories.
  const text = readFileSync('src/content/timeline.generated.json', 'utf8')
  assert.ok(!text.includes('/stories/residents'))
  for (const key of ['byline', 'isFamilyStory', 'dateLabel', 'datePrecision', 'dateStart', 'excerpt'])
    assert.ok(!text.includes(`"${key}"`), key)
  assert.ok(!rows.some((r) => (r.category as string) === 'memories'))
})

test('the client index lists the 35 cards and nothing more', () => {
  assert.equal(timelineIndex.length, 35)
  timelineIndex.forEach((e, i) => {
    assert.deepEqual(Object.keys(e).sort(), ['end', 'era', 'precision', 'slug', 'sortKey', 'start', 'summary', 'text', 'title'])
    const m = milestones[i]
    assert.deepEqual(e, { slug: m.slug, title: m.title, start: m.when.start, end: m.when.end, precision: m.when.precision, text: m.when.text, era: m.era, sortKey: m.when.sortKey, summary: m.summary })
    assert.equal(dateOf(e), m.when.text)
  })
  // It loads with the header search, so it carries one sentence an event, never the whole text.
  assert.ok(statSync('src/content/timeline-index.generated.json').size < 14_000)
  assert.equal(timelineHref('today'), '/timeline#today')
  const slugs = (year: number) => cardsInYear(year).map((e) => e.slug)
  assert.deepEqual(slugs(1879), ['1874-two-islands'])
  assert.deepEqual(slugs(1880), [])
  assert.ok(slugs(1926).includes('1925-mediterranean-revival') && slugs(1926).includes('1926-06-boom-ends'))
  assert.ok(!slugs(1927).includes('1925-mediterranean-revival'))
  assert.deepEqual(slugs(1929), ['1929-pool'])
  assert.deepEqual(slugs(2025), ['2024-11-teardowns', 'today'])
  assert.deepEqual(slugs(2026), ['today'])
  assert.deepEqual(slugs(1990), [])
  assert.deepEqual(slugs(1986), ['1986-trauma-center'])
})

// ---- Neighbors' memories ----------------------------------------------------------------------------
function story(n: number, over: Partial<StorySummary> = {}): StorySummary {
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    slug: 'story-' + n,
    title: 'Story ' + n,
    excerpt: 'An excerpt that never reaches the timeline.',
    category: null,
    dateLabel: '1962',
    datePrecision: 'year',
    dateStart: '1962-01-01',
    dateEnd: '1963-01-01',
    isFamilyStory: false,
    byline: 'Test W.',
    featured: false,
    featuredRank: null,
    quote: null,
    publishedAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    cover: null,
    photoCount: 0,
    links: [],
    ...over,
  }
}
/** A stand-in for publishedStories over a fixed list, recording every page it is asked for. */
function stub(all: StorySummary[], total = all.length, mode: 'supabase' | 'fixture' | 'unconfigured' = 'supabase') {
  const calls: { limit?: number; offset?: number }[] = []
  const deps: MemoryDeps = {
    publishedStories: async (q = {}) => {
      calls.push({ limit: q.limit, offset: q.offset })
      const offset = q.offset ?? 0
      return { stories: all.slice(offset, offset + (q.limit ?? 24)), total, available: true }
    },
    backendMode: () => mode,
  }
  return { deps, calls }
}
const many = (n: number) => Array.from({ length: n }, (_, i) => story(i))

test('memories: pages of 100 until a short page or the total, never past it', async () => {
  let s = stub(many(250))
  assert.equal((await readTimelineMemories(s.deps)).rows.length, 250)
  assert.deepEqual(s.calls, [{ limit: 100, offset: 0 }, { limit: 100, offset: 100 }, { limit: 100, offset: 200 }])
  s = stub(many(200))
  await readTimelineMemories(s.deps)
  assert.deepEqual(s.calls.map((c) => c.offset), [0, 100], 'never asks for offset 200 of 200')
  s = stub(many(130), 1000)
  assert.equal((await readTimelineMemories(s.deps)).rows.length, 130)
  assert.deepEqual(s.calls.map((c) => c.offset), [0, 100], 'stops on a short page')
  s = stub([])
  assert.deepEqual(await readTimelineMemories(s.deps), { available: true, rows: [] })
  assert.equal(s.calls.length, 1)
  // A listing that never ends stops at 10,000 stories.
  const endless: MemoryDeps = {
    publishedStories: async (q = {}) => ({ stories: Array.from({ length: 100 }, (_, i) => story((q.offset ?? 0) + i)), total: 1e9, available: true }),
    backendMode: () => 'supabase',
  }
  assert.equal((await readTimelineMemories(endless)).rows.length, 10000)
})

test('memories: duplicates once, undated stories left out, sorted by date then title', async () => {
  const all = [
    story(1, { title: 'Summers at the pool', datePrecision: 'range', dateStart: '1958-01-01', dateEnd: '1965-01-01', dateLabel: '1958 to 1964' }),
    story(2, { title: 'A morning with no date', datePrecision: 'unknown', dateStart: null, dateEnd: null, dateLabel: 'Date not known' }),
    story(3, { title: 'Kites over the seawall', datePrecision: 'approximate', dateStart: '1962-01-01', dateLabel: 'About 1962' }),
    story(4, { title: 'A broken date', datePrecision: 'year', dateStart: null }),
    story(5, { title: 'After the storm', datePrecision: 'exact', dateStart: '1962-01-01', dateEnd: '1962-01-02', dateLabel: 'January 1, 1962' }),
  ]
  // The second page repeats a story from the first, as a listing can when stories are published mid-read.
  const undated = Array.from({ length: 96 }, (_, i) => story(100 + i, { datePrecision: 'unknown', dateStart: null, dateEnd: null }))
  const pages: MemoryDeps = {
    publishedStories: async (q = {}) =>
      q.offset
        ? { stories: [all[0], all[4]], total: 102, available: true }
        : { stories: [...all.slice(0, 4), ...undated], total: 102, available: true },
    backendMode: () => 'supabase',
  }
  const { rows: out } = await readTimelineMemories(pages)
  assert.deepEqual(
    out.map((r) => [r.sortKey, r.title]),
    [
      ['1958-01-01', 'Summers at the pool'],
      ['1962-01-01', 'After the storm'],
      ['1962-01-01', 'Kites over the seawall'],
    ],
  )
  assert.deepEqual(out.map((r) => r.dateLabel), ['1958 to 1964', 'January 1, 1962', 'About 1962'])
  assert.deepEqual(out.map(memoryEra), ['filling', 'filling', 'filling'])
  assert.equal(memoryEra({ sortKey: '1923-12-31' }), 'before')
  assert.equal(memoryEra({ sortKey: '2025-05-01' }), 'storms')
})

test('memories: only the fields a row shows, with the resident words unchanged', async () => {
  const title = 'Lights on the “Coliseum” \u2014 Tom & Ann\u2019s night'
  const s = stub([
    story(1, { title, byline: 'Ann B.', isFamilyStory: true }),
    story(2, {
      cover: { id: 'p1', src: 'https://example.test/full.jpg', thumb: 'https://example.test/thumb.jpg', caption: 'A caption', alt: 'The Coliseum at night', photoDate: '1962', attribution: 'Ann B.', width: 640, height: 480 },
    }),
  ])
  const { available, rows: out } = await readTimelineMemories(s.deps)
  assert.equal(available, true)
  for (const r of out)
    assert.deepEqual(Object.keys(r).sort(), ['byline', 'cover', 'dateEnd', 'dateLabel', 'datePrecision', 'dateStart', 'id', 'isFamilyStory', 'slug', 'sortKey', 'title'])
  const first = out.find((r) => r.slug === 'story-1')!
  assert.equal(first.title, title)
  assert.equal(first.byline, 'Ann B.')
  assert.equal(first.isFamilyStory, true)
  assert.equal(first.cover, null)
  const cover = out.find((r) => r.slug === 'story-2')!.cover!
  assert.deepEqual(cover, { thumb: 'https://example.test/thumb.jpg', alt: 'The Coliseum at night', attribution: 'Ann B.', width: 640, height: 480 })
  assert.ok(!JSON.stringify(out).includes('excerpt'))
})

test('memories: an outage throws unless stories are not configured', async () => {
  const down = (mode: 'supabase' | 'fixture' | 'unconfigured'): MemoryDeps => ({
    publishedStories: async () => ({ stories: [], total: 0, available: false }),
    backendMode: () => mode,
  })
  await assert.rejects(readTimelineMemories(down('supabase')), /did not answer/)
  await assert.rejects(readTimelineMemories(down('fixture')), /did not answer/)
  assert.deepEqual(await readTimelineMemories(down('unconfigured')), { available: false, rows: [] })
  // A later page failing is an outage too, never a shorter list.
  let n = 0
  const flaky: MemoryDeps = {
    publishedStories: async () => (n++ ? { stories: [], total: 0, available: false } : { stories: many(100), total: 300, available: true }),
    backendMode: () => 'supabase',
  }
  await assert.rejects(readTimelineMemories(flaky), /did not answer/)
  // With the real read and nothing configured, the timeline gets the unavailable state.
  const names = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'RESIDENT_STORIES_FIXTURE']
  const saved = names.map((k) => process.env[k])
  for (const k of names) delete process.env[k]
  try {
    assert.deepEqual(await readTimelineMemories(), { available: false, rows: [] })
  } finally {
    names.forEach((k, i) => (saved[i] === undefined ? delete process.env[k] : (process.env[k] = saved[i])))
  }
})
