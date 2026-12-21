import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { eventLabel, eventLine, events, eventsAt, flotillaAllowed, windowOf } from '../src/atlas/calendar'
import { instantOf, wallOf, weekdayOf, type Wall } from '../src/atlas/clock'

const MINUTE = 60000
const at = (year: number, month: number, day: number, hour = 0, minute = 0) => instantOf({ year, month, day, hour, minute } as Wall)
const byId = (id: string) => events.find((event) => event.id === id)!
const parade = byId('evt-holiday-lighted-boat-parade-2026'),
  invasion2026 = byId('evt-gasparilla-invasion-2026'),
  invasion2027 = byId('evt-gasparilla-invasion-2027')

test('calendar: the three events are as the brief gives them, and nothing more', () => {
  assert.equal(events.length, 3)
  assert.deepEqual(
    events.map((event) => [event.name, event.start, event.end, event.status]),
    [
      ['Gasparilla invasion', { year: 2026, month: 1, day: 31, hour: 11, minute: 30 }, { year: 2026, month: 1, day: 31, hour: 13, minute: 0 }, 'held'],
      ['Holiday Lighted Boat Parade', { year: 2026, month: 12, day: 19, hour: 18, minute: 15 }, { year: 2026, month: 12, day: 19, hour: 20, minute: 30 }, 'listed'],
      ['Gasparilla invasion', { year: 2027, month: 1, day: 30, hour: 11, minute: 30 }, { year: 2027, month: 1, day: 30, hour: 13, minute: 0 }, 'planned'],
    ],
  )
  // Each is on the Saturday the brief names.
  for (const event of events) {
    assert.equal(weekdayOf(event.start), 6, `${event.id} is a Saturday`)
    assert.ok(instantOf(event.end) > instantOf(event.start))
    assert.ok(event.sources.length > 0)
    assert.match(event.checked, /2026-12-20/)
    assert.match(event.checked, /Not read again/)
    assert.ok(event.why.length > 30)
    assert.ok(['label only', 'not shown'].includes(event.drawn))
    const words = [event.name, event.where, event.why, event.note, event.conflict ?? '', ...event.sources.flatMap((s) => [s.name, s.says])].join(' ')
    assert.ok(!words.includes('\u2014'), 'no em dash')
  }
  assert.equal(new Set(events.map((event) => event.id)).size, 3)
  // The invasion's times are "about"; the parade's start is exact and its end is loose.
  assert.equal(invasion2026.about, true)
  assert.equal(invasion2027.about, true)
  assert.equal(parade.about, false)
  assert.equal(parade.endLoose, true)
  assert.equal(invasion2026.endLoose, false)
  // The parade's two sources, the City's page first with its address, and their disagreement kept.
  assert.equal(parade.sources[0].url, 'https://www.tampa.gov/events/holiday-lighted-boat-parade/198021')
  assert.match(parade.sources[0].says, /6:15 PM/)
  assert.match(parade.sources[0].says, /Armature Works/)
  assert.match(parade.sources[1].name, /Riverwalk/)
  assert.match(parade.sources[1].says, /8:30 PM/)
  assert.match(parade.conflict!, /disagree/)
  assert.match(parade.conflict!, /Sparkman Wharf/)
  assert.match(parade.conflict!, /loose/)
  // No other address is given anywhere: none was in the brief, and none is made up.
  assert.deepEqual(
    events.flatMap((event) => event.sources.flatMap((s) => s.url ?? [])),
    ['https://www.tampa.gov/events/holiday-lighted-boat-parade/198021'],
  )
  // Nothing is drawn on the map for any of them, and each says why.
  assert.ok(events.every((event) => event.drawn === 'label only'))
  assert.match(parade.why, /outside the area the atlas draws/)
  assert.match(invasion2026.why, /shortened/)
  assert.match(invasion2026.why, /not drawn/)
  assert.match(invasion2027.why, /Planned/)
  assert.match(invasion2027.why, /Coast Guard/)
  // 2027 names the pages to confirm it on.
  assert.match(invasion2027.sources.map((s) => s.name).join(' '), /gasparillapiratefest\.com/)
  assert.match(invasion2027.sources.map((s) => s.name).join(' '), /City of Tampa/)
})

test('calendar: an event shows from its start up to, but not at, its end', () => {
  for (const event of events) {
    const { from, to } = windowOf(event)
    assert.deepEqual(eventsAt(from), [event], 'at the start')
    assert.deepEqual(eventsAt(from - 1), [], 'a millisecond before')
    assert.deepEqual(eventsAt(from - MINUTE), [])
    assert.deepEqual(eventsAt(to - 1), [event], 'the last millisecond')
    assert.deepEqual(eventsAt(to), [], 'not at the end')
    assert.deepEqual(eventsAt(to + MINUTE), [])
    assert.deepEqual(eventsAt((from + to) / 2), [event])
    // The same clock time the day before, the day after and a year on shows nothing.
    for (const days of [-1, 1, 7, 365, -365]) assert.deepEqual(eventsAt((from + to) / 2 + days * 86400000), [])
  }
  // The parade by the clock: 6:14 PM no, 6:15 PM yes, 8:29 PM yes, 8:30 PM no.
  assert.deepEqual(eventsAt(at(2026, 12, 19, 18, 14)), [])
  assert.deepEqual(eventsAt(at(2026, 12, 19, 18, 15)), [parade])
  assert.deepEqual(eventsAt(at(2026, 12, 19, 19, 0)), [parade], 'the brief’s own example address, ?at=2026-12-19T19:00')
  assert.deepEqual(eventsAt(at(2026, 12, 19, 20, 29)), [parade])
  assert.deepEqual(eventsAt(at(2026, 12, 19, 20, 30)), [])
  // The windows are Tampa's clock, on standard time: 6:15 PM is 23:15 UTC, and 11:30 AM is 16:30 UTC.
  assert.equal(windowOf(parade).from, Date.UTC(2026, 11, 19, 23, 15))
  assert.equal(windowOf(parade).to, Date.UTC(2026, 11, 20, 1, 30))
  assert.equal(windowOf(invasion2026).from, Date.UTC(2026, 0, 31, 16, 30))
  assert.equal(windowOf(invasion2027).to, Date.UTC(2027, 0, 30, 18, 0))
  // Every minute of the three days: an event shows on exactly the minutes of its window, and no two at once.
  for (const event of events) {
    const day = at(event.start.year, event.start.month, event.start.day)
    let shown = 0
    for (let ms = day; ms < day + 24 * 3600000; ms += MINUTE) {
      const now = eventsAt(ms)
      assert.ok(now.length <= 1)
      if (now.length) shown++
    }
    assert.equal(shown, (windowOf(event).to - windowOf(event).from) / MINUTE)
  }
  // An ordinary afternoon has none.
  assert.deepEqual(eventsAt(at(2026, 12, 20, 15, 0)), [])
  assert.deepEqual(eventsAt(at(2026, 7, 4, 21, 0)), [])
})

test('calendar: a window is found through the zone’s own clock, on daylight time as on standard', () => {
  // None of the three falls on daylight time, so the rule is checked with the same arithmetic on dates that do.
  const summer = { year: 2026, month: 7, day: 4, hour: 18, minute: 15 }
  assert.equal(instantOf(summer), Date.UTC(2026, 6, 4, 22, 15), 'four hours behind in July')
  assert.equal(instantOf(parade.start), Date.UTC(2026, 11, 19, 23, 15), 'five in December')
  // Read back, a window's ends are the wall times written.
  for (const event of events) {
    const { from, to } = windowOf(event)
    const start = wallOf(from),
      end = wallOf(to)
    assert.deepEqual([start.year, start.month, start.day, start.hour, start.minute], [event.start.year, event.start.month, event.start.day, event.start.hour, event.start.minute])
    assert.deepEqual([end.year, end.month, end.day, end.hour, end.minute], [event.end.year, event.end.month, event.end.day, event.end.hour, event.end.minute])
  }
})

test('calendar: the label names the event and its date, and says what the map does not show', () => {
  assert.equal(eventLabel(parade), 'Holiday Lighted Boat Parade · Sat, Dec 19, 2026')
  assert.equal(eventLabel(invasion2026), 'Gasparilla invasion · Sat, Jan 31, 2026')
  assert.equal(eventLabel(invasion2027), 'Gasparilla invasion · Sat, Jan 30, 2027')
  assert.equal(eventLine(parade), 'Holiday Lighted Boat Parade · Sat, Dec 19, 2026 · on the Hillsborough River, outside this map')
  assert.match(eventLine(invasion2027), /planned/)
  assert.match(eventLine(invasion2026), /shortened/)
  for (const event of events) assert.ok(eventLine(event).length < 110, 'short enough for a small label')
})

test('calendar: the flotilla is the one exception in Seddon Channel, inside an invasion’s window only', () => {
  assert.equal(flotillaAllowed(at(2027, 1, 30, 12, 0)), true)
  assert.equal(flotillaAllowed(at(2026, 1, 31, 11, 30)), true)
  assert.equal(flotillaAllowed(at(2027, 1, 30, 11, 29)), false)
  assert.equal(flotillaAllowed(at(2027, 1, 30, 13, 0)), false)
  assert.equal(flotillaAllowed(at(2027, 1, 29, 12, 0)), false)
  // The boat parade is no exception: it is on the river, and it is not a Gasparilla event.
  assert.equal(flotillaAllowed(at(2026, 12, 19, 19, 0)), false)
  assert.equal(flotillaAllowed(at(2026, 6, 1, 12, 0)), false)
})

test('calendar: every event is in the source register and the research note, with the conflict', () => {
  const register = readFileSync(join(__dirname, '..', 'DATA_SOURCES.md'), 'utf8')
  const note = readFileSync(join(__dirname, '..', 'docs', '3d-atlas-animation-research.md'), 'utf8')
  for (const text of [register, note]) {
    assert.ok(text.includes('Holiday Lighted Boat Parade'))
    assert.ok(text.includes('Gasparilla invasion'))
    assert.ok(text.includes('Tampa Riverwalk'))
    assert.ok(text.includes('8:30 PM'))
    assert.ok(text.includes('Armature Works'))
    assert.ok(text.includes('Coast Guard'))
  }
  assert.ok(register.includes('https://www.tampa.gov/events/holiday-lighted-boat-parade/198021'))
  assert.ok(register.includes('gasparillapiratefest.com'))
  for (const event of events) assert.ok(register.includes(event.id), event.id)
  // The register says plainly that the pages were not read again.
  assert.match(register, /not read again/i)
})
