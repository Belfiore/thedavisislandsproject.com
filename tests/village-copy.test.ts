import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { changeText, noteText, plainCaption, plainChange, plainName, summaryText } from '../src/content/village-copy'
import { outlineMethod, directoryCount, lotConflictText, statementText, usDate } from '../src/content/island-copy'
import { alongStreet, moments, summaryOf, village } from '../src/content/village'
import { villageMedia } from '../src/content/village-media'
import { geoClaims, geoFeatures } from '../src/content/island-state'
import { directoryCounts, lotSnapshots } from '../src/content/buildout'

const read = (file: string) => JSON.parse(readFileSync('src/content/' + file, 'utf8'))
/** The full years in a text. */
const years = (text: string) => [...new Set(text.match(/\b(?:18|19|20)\d\d\b/g) ?? [])]
/** Words of research's own files that a reader is never shown. */
const working = /unverified|unconfirmed|not verified|corroborated|on record|not yet|no dated|sighting|assessor|as recalled|clm-|cfl-|—/i

test('each building’s plain summary keeps to research’s own dates and names', () => {
  assert.deepEqual(Object.keys(summaryText).sort(), alongStreet.map((b) => b.id).sort())
  for (const [id, text] of Object.entries(summaryText)) {
    const original = (read('village.generated.json').summaries as { building: string; text: string }[]).find((s) => s.building === id)
    assert.ok(original, id)
    for (const year of years(text)) assert.ok(original.text.includes(year), `${id} gives ${year}, which research does not`)
    assert.doesNotMatch(text, working, id)
    assert.equal(summaryOf(id).text, text)
  }
})

test('each plain note belongs to a business and keeps to research’s own dates', () => {
  const notes = read('village-notes.json') as Record<string, string>
  for (const [id, text] of Object.entries(noteText)) {
    const o = village.occupancies.find((o) => o.id === id)
    assert.ok(o, id)
    const known = JSON.stringify(o) + (notes[id] ?? '')
    for (const year of years(text)) assert.ok(known.includes(year), `${id} gives ${year}, which research does not`)
    assert.doesNotMatch(text, working, id)
  }
})

test('names, captions and dated changes lose research’s remarks and nothing else', () => {
  assert.equal(plainName('Kebab stand (name unknown)'), 'Kebab stand')
  assert.equal(plainName('Zudar\'s (early drugstore, as recalled)'), 'Zudar\'s')
  assert.equal(plainName('Studio Cabello (hair salon)'), 'Studio Cabello (hair salon)')
  assert.equal(plainChange('Roof median 6.4 m above ground'), 'Roof measured at 6.4 m above the ground')
  assert.equal(plainChange('Hurricane Donna (1960)'), 'Hurricane Donna')
  assert.equal(plainCaption('1957 aerial: lot status unclear (lot model, low confidence)'), '1957 aerial of the lot')
  assert.equal(plainCaption('1938 aerial: lot open, no building (lot model, medium confidence)'), '1938 aerial: the lot looks empty')
  assert.equal(plainCaption('Thai Island at night, 8 August 2010'), 'Thai Island at night, August 8, 2010')
  const raw = read('village.generated.json')
  const written = JSON.stringify([raw.changes, raw.sales, raw.storms])
  for (const text of Object.keys(changeText)) assert.ok(written.includes(text), 'no longer in the record: ' + text)
  for (const m of moments) assert.doesNotMatch(m.title, working, m.title)
  for (const item of [...villageMedia.buildings.flatMap((b) => b.gallery), ...villageMedia.streetscape])
    assert.doesNotMatch(item.caption, /lot model|identification\)|Upload folder|review size/, item.caption)
})

test('the island’s dated statements in plain words keep to research’s own numbers', () => {
  for (const [id, text] of Object.entries(statementText)) {
    const c = geoClaims.find((c) => c.id === id)
    assert.ok(c, id)
    const known = c.value + ' ' + c.start + ' ' + c.end
    for (const number of text.match(/\d+(?:,\d{3})*/g) ?? []) assert.ok(known.includes(number), `${id} gives ${number}, which research does not`)
    assert.doesNotMatch(text, working, id)
  }
  // Every statement the year panel can show has its plain wording.
  assert.deepEqual(geoClaims.filter((c) => !statementText[c.id]).map((c) => c.id), [])
})

test('every outline, lot conflict and directory count has its plain wording', () => {
  for (const f of geoFeatures) if (['land', 'inferred', 'plan'].includes(f.role)) assert.ok(outlineMethod[f.id], f.id)
  for (const id of Object.keys(outlineMethod)) assert.ok(geoFeatures.some((f) => f.id === id), id)
  for (const c of lotSnapshots.flatMap((s) => s.conflicts)) assert.ok(lotConflictText[c.id], c.id)
  assert.equal(directoryCount('about 101 homes (101 homeowners listed)'), 'about 101 homes')
  assert.equal(directoryCount('housing inventory 861'), '861 homes')
  for (const r of directoryCounts) assert.match(directoryCount(r.count), /^(?:about |over )?[\d,]+ (?:homes|structures)$/, r.count)
  assert.equal(usDate('23 March 1957'), 'March 23, 1957')
  assert.equal(usDate('November 1938 to January 1939'), 'November 1938 to January 1939')
})
