// The conflict register in public words: the chapter drawers of the creation series and After the
// Boom print register entries as readers should read them, in the wording they share with the island
// timeline, never the register's notes to its editors.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as creation from '../src/content/creation'
import * as interwar from '../src/content/interwar'
import { SourcesDrawer as CreationDrawer } from '../src/components/creation/series'
import { SourcesDrawer as InterwarDrawer } from '../src/components/interwar/series'
import creationData from '../src/content/creation.generated.json'
import interwarData from '../src/content/interwar.generated.json'
import timelineData from '../src/content/timeline.generated.json'
// @ts-expect-error: a plain ES module without types
import { assertNoEditorNotes, checkWording, editorNote, isOpen, parseRegister, publicConflict, WORDING } from '../scripts/conflict-wording.mjs'
// @ts-expect-error: a plain ES module without types
import { withoutIds } from '../scripts/compile-timeline.mjs'

type Words = Record<string, { title?: string; sides?: string; reason?: string; status?: string; replaces: Record<string, string>; why: string }>
const register = parseRegister(readFileSync('research/reports/conflicts.md', 'utf8'))
const wording = JSON.parse(readFileSync('src/content/conflict-wording.json', 'utf8')) as Words

/** Text as a reader gets it from rendered HTML: tags out, entities decoded, spaces collapsed. */
const said = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

/** Every chapter drawer of both series, rendered as the page renders it. */
const drawers = [
  ...creation.chapters.map((c) => ({
    page: 'creation/' + c.slug,
    html: renderToStaticMarkup(createElement(CreationDrawer, { chapter: c })),
  })),
  ...interwar.chapters.map((c) => ({
    page: 'interwar/' + c.slug,
    html: renderToStaticMarkup(createElement(InterwarDrawer, { chapter: c })),
  })),
]
/** The drawer's list of conflicts, from its heading to the next one. */
const conflictList = (html: string) => {
  const at = html.indexOf('<h3>Conflicts</h3>')
  return at < 0 ? '' : html.slice(at, html.indexOf('<h3>', at + 1))
}

// The notes the register's own words carried into the drawers before this file, and their kin. Written
// out here rather than taken from scripts/conflict-wording.mjs, so the test does not grade the guard
// by its own patterns.
const NOTES: [string, RegExp][] = [
  ['"current site"', /current site/i],
  ['"Keep both"', /keep both/i],
  ['"keep the others"', /keep the others/i],
  ['"should be reviewed"', /should be reviewed/i],
  ['"Do not publish"', /do not publish/i],
  ['"present all documented accounts"', /present all/i],
  ['"Prefer the"', /\bprefer the\b/i],
  ['"Use \'grew up in Tampa\'"', /\buse 'grew up/i],
  ['"the site should"', /the site should/i],
  ['"The site\'s record"', /site's record/i],
]
// Research bookkeeping a reader cannot follow, and markdown the register writes for itself.
const LABELS: [string, RegExp][] = [
  ['a research batch', /\bbatch\s+\d/i],
  ['an acquisition queue number', /\bA\d{4}\b/],
  ['markdown', /\*\*|`/],
]

test('no chapter drawer prints a note to the editors, and no conflict in one prints research bookkeeping', () => {
  assert.equal(drawers.length, 11)
  let conflicts = 0
  for (const { page, html } of drawers) {
    const all = said(html)
    for (const [name, note] of NOTES) assert.ok(!note.test(all), `${page} prints ${name}: ${all.match(note)?.[0]}`)
    // Claims are quoted as research recorded them, citations included, and stay out of this check: one
    // citation still names a research batch (clm-9916, "cross-referenced with batch 22xx"), which is
    // with the research director in RESEARCH_FEEDBACK.md.
    const list = said(conflictList(html))
    for (const [name, label] of [...NOTES, ...LABELS])
      assert.ok(!label.test(list), `${page} prints ${name} in its conflicts: ${list.match(label)?.[0]}`)
    conflicts += (html.match(/data-conflict-id=/g) ?? []).length
  }
  // The drawers between them print 34 conflict entries, 29 of them different.
  assert.equal(conflicts, 34)
})

test('each drawer prints a conflict in its public words, field by field, and otherwise in the register’s', () => {
  for (const [data, name] of [
    [creationData, 'creation'],
    [interwarData, 'interwar'],
  ] as const)
    for (const c of data.conflicts) {
      const shown = publicConflict(register.get(c.id), wording)
      for (const k of ['title', 'sides', 'reason', 'status'] as const) assert.equal(c[k], shown[k], `${name} ${c.id} ${k}`)
      // Whether it is open is the register's, whatever the words.
      assert.equal(isOpen(c.status), register.get(c.id).open, `${name} ${c.id} reads as ${isOpen(c.status) ? 'open' : 'resolved'}`)
      assert.deepEqual(Object.keys(c), ['id', 'title', 'sides', 'reason', 'status', 'members'], c.id)
    }
  const drawer = (page: string) => said(drawers.find((d) => d.page === page)!.html)
  const entry = (page: string, id: string) => {
    const html = drawers.find((d) => d.page === page)!.html
    const attribute = html.indexOf(`data-conflict-id="${id}"`)
    assert.ok(attribute >= 0, `${page} has no ${id}`)
    const at = html.indexOf('>', attribute) + 1
    return said(html.slice(at, html.indexOf('</li>', at)))
  }
  // The nine entries the drawers printed with notes to the editors. Six are in the timeline's plain words.
  assert.match(entry('creation/two-muddy-islands', 'cfl-0001'), /The City’s web page says Big Grassy Key and Little Grassy Key\. .* Status\. We use the names on the charts\.$/)
  for (const page of ['creation/raising-an-island', 'interwar/finished-on-paper']) {
    assert.match(entry(page, 'cfl-0005'), /^cfl-0005 How much earth was pumped Sides\. .* Possible reason\. Cubic feet is almost certainly a slip\. .* by several feet\.$/)
    assert.match(entry(page, 'cfl-0007'), /Status\. Open\. No single figure is established as the measured area of the island\.$/)
  }
  assert.match(entry('creation/stucco-arches-and-a-bridge', 'cfl-0012'), /Photographs show the building in scaffolding on January 13, 1926 and complete on June 16, 1926, which fits the National Register dates\.$/)
  for (const page of ['interwar/the-downtown-airport', 'interwar/the-island-in-wartime']) {
    const airport = entry(page, 'cfl-0014')
    assert.match(airport, /^cfl-0014 When the airport opened Sides\. Kite-Powell says work began in June 1934 .* Covington says it opened in 1936\.$/)
    assert.ok(!/coquina/.test(airport), airport)
  }
  assert.match(entry('creation/the-promoter-and-the-machine', 'cfl-0015'), /Status\. Open\. On either account, he grew up in Tampa\.$/)
  assert.match(entry('interwar/a-hospital-on-the-park', 'cfl-1211'), /Status\. The 1927 figure is the only one printed at the time\.$/)
  assert.match(entry('interwar/finished-on-paper', 'cfl-1215'), /Status\. Open\. 832 acres is the developer's announced figure, not a measured survey\.$/)
  assert.match(entry('creation/one-third-built-and-gone-at-sea', 'cfl-9903'), /Status\. Nothing that survives settles it\.$/)
  // The bridge's date, once printed with the register's bold marks, and the house count without A9401.
  for (const page of ['creation/stucco-arches-and-a-bridge', 'interwar/bridge-golf-and-the-pool'])
    assert.match(entry(page, 'cfl-9501'), /Mayor D\. B\. McKay at the dedication is dated May 16, 1928\./)
  assert.match(entry('creation/stucco-arches-and-a-bridge', 'cfl-9404'), /The 64 permits would include apartments, shops and public buildings\.$/)
  // An entry without public words prints the register's own, which the drawers keep showing.
  assert.ok(!Object.hasOwn(wording, 'cfl-0004'))
  assert.ok(entry('creation/one-third-built-and-gone-at-sea', 'cfl-0004').endsWith('Status. ' + register.get('cfl-0004').status))
  // A reason or a status the public words leave out leaves no empty label behind.
  let unsaid = 0
  for (const [data, name] of [
    [creationData, 'creation'],
    [interwarData, 'interwar'],
  ] as const)
    for (const { page, html } of drawers.filter((d) => d.page.startsWith(name + '/')))
      for (const c of data.conflicts.filter((c) => html.includes(`data-conflict-id="${c.id}"`))) {
        const text = entry(page, c.id)
        assert.equal(text.includes('Possible reason.'), c.reason !== '', `${page} ${c.id} reason`)
        assert.equal(text.includes('Status.'), c.status !== '', `${page} ${c.id} status`)
        if (!c.status) unsaid++
      }
  assert.ok(unsaid >= 10, String(unsaid))
  assert.ok(drawer('creation/two-muddy-islands').includes('Conflicts keep every side.'))
})

test('the public wording is checked against the register, shown somewhere, and the same file the timeline reads', () => {
  assert.equal(WORDING, 'src/content/conflict-wording.json')
  const shown = new Set([
    ...creationData.conflicts.map((c) => c.id),
    ...interwarData.conflicts.map((c) => c.id),
    ...Object.keys(timelineData.conflicts),
  ])
  checkWording(wording, { register, shown })
  for (const [id, w] of Object.entries(wording)) {
    assert.ok(w.why.trim(), id)
    for (const [k, words] of Object.entries(w.replaces)) assert.equal(words, register.get(id)[k], `${id} replaces ${k}`)
    // Every entry changes what a reader reads somewhere.
    assert.ok(
      Object.keys(w.replaces).some((k) => w[k as 'status'] !== w.replaces[k]),
      `${id} words nothing differently`,
    )
  }
  // A dispute a chapter and a timeline card both show reads the same on both, but for the research ids
  // the timeline leaves out.
  let both = 0
  for (const c of [...creationData.conflicts, ...interwarData.conflicts])
    if (Object.hasOwn(timelineData.conflicts, c.id)) {
      const card = timelineData.conflicts[c.id as keyof typeof timelineData.conflicts]
      for (const k of ['title', 'sides', 'reason', 'status'] as const) assert.equal(card[k], withoutIds(c[k]), `${c.id} ${k}`)
      both++
    }
  assert.ok(both >= 14, String(both))
  // The timeline's old file is gone, so there is one wording.
  assert.throws(() => readFileSync('src/content/timeline/conflicts.json'), /ENOENT/)
  // No page shows a note to the editors in a conflict, whichever page it is.
  for (const [page, conflicts] of [
    ['a creation chapter', creationData.conflicts],
    ['an After the Boom chapter', interwarData.conflicts],
    ['the timeline', Object.values(timelineData.conflicts)],
  ] as const)
    assertNoEditorNotes(conflicts, page)
})

test('the guard finds the register’s notes to the editors and leaves its findings alone', () => {
  // As the register writes them, in entries the drawers printed and in entries no page shows yet.
  for (const note of [
    'Leaning to cubic yards (interpretation). Keep both.',
    'Open. Do not publish 832 as a measured survey.',
    "Use 'grew up in Tampa'.",
    'Open (cannot be resolved from surviving records; present all documented accounts with their sources).',
    "Date part leaning resolved, architect still open. Batch 3: Kite-Powell's dicivic.org article.",
    "Keep the Elliott proposal as a possible unbuilt scheme. The site's record 'D. P. Davis develops Bay Isle' should be reviewed.",
    'Covington: opened 1936. The current site describes the terminal as coquina.',
    'Open on opening date. Material: the site should not say coquina without a source.',
    'Open. Prefer the 1927 contemporary figure for the opening announcement, and keep the others.',
    'Open. Do not change the 1966 date in timeline copy until the building is identified.',
    'Open; small. Use the NHC figure in public text and keep the computed series for animation.',
    'Leaning: mostly a reading artifact. Show both counts as ranges.',
    'The architecture aerial index row should be corrected in a later batch.',
    'The site cites it on its own in src/content/essays.ts.',
  ])
    assert.ok(editorNote(note), note)
  // Findings, descriptions and places the register writes that a reader can read as they are.
  for (const finding of [
    'Present-day maps show the seawall.',
    'Use of the name Grassy Key is unattested.',
    'Review of the plats found no change.',
    'Rick\u2019s Italian Caf\u00e9 at 214 (the site may have outlived the restaurant).',
    'Leaning resolved (2026-12-15): two different projects. Kept open until a permit ledger or Tribune report confirms.',
    'Resolved on geography (Tampa Yacht & Country Club is on Ballast Point, not Davis Islands).',
    "Kite-Powell 2004: the Hotel Section was named for the Davis Arms Hotel, 'which was never built'.",
    'Burgert views show the building in scaffolding on 13 Jan 1926.',
    'Open. Both kept. The true 1957 figure is likely between about 1,100 and 1,300 parcels.',
    'Open. On either account, he grew up in Tampa.',
  ])
    assert.equal(editorNote(finding), null, finding)
  // The compilers stop on a note, naming the dispute, the field, the page and the file to fix.
  const keep = { id: 'cfl-0005', title: 'Contract fill volume', sides: 'x', reason: '', status: 'Leaning. Keep both.' }
  assert.throws(
    () => assertNoEditorNotes([keep], 'a creation chapter'),
    /^Error: The status of conflict cfl-0005, which a creation chapter shows, has the note to the editors "Keep both"\. Give the entry public wording in src\/content\/conflict-wording\.json\.$/,
  )
  // Every register entry a chapter or the timeline shows reads without one once worded: the
  // eleven the guard would stop on are exactly the eleven with public words for that reason.
  const stopped = [...register.values()]
    .filter((e) => [...creationData.conflicts, ...interwarData.conflicts].some((c) => c.id === e.id) || Object.hasOwn(timelineData.conflicts, e.id))
    .filter((e) => ['title', 'sides', 'reason', 'status'].some((k) => editorNote(e[k])))
    .map((e) => e.id)
    .sort()
  assert.deepEqual(stopped, ['cfl-0001', 'cfl-0005', 'cfl-0007', 'cfl-0012', 'cfl-0014', 'cfl-0015', 'cfl-1204', 'cfl-1211', 'cfl-1215', 'cfl-7201', 'cfl-9903'])
  for (const id of stopped) assert.ok(Object.hasOwn(wording, id), id)
})
