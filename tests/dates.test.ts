// The shared date helpers (src/content/dates.ts): how the creation series and the island timeline
// say a date. An interval includes its start and excludes its end, at any precision. The compilers
// run in plain Node and import the same helpers without their types from scripts/dates.mjs, so every
// test here holds both files to the same text, and the last compares them on many more dates.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as creation from '../src/content/creation'
import * as site from '../src/content/dates'
// @ts-expect-error: a plain ES module without types
import * as compilers from '../scripts/dates.mjs'

/** The site's helpers and the compilers' plain copy, each named by its file. */
const both: [string, typeof site][] = [
  ['src/content/dates.ts', site],
  ['scripts/dates.mjs', compilers],
]

test('an end is exclusive at every precision', () => {
  const cases: [string, string | null, string, string][] = [
    ['1926-06', '1926-09', 'month', 'June to August 1926'],
    ['2024-09-26', '2024-09-28', 'day', 'September 26 to 27, 2024'],
    ['1927-11', '1928-01', 'month', 'November to December 1927'],
    ['2025-07', '2026-05', 'month', 'July 2025 to April 2026'],
    ['2024-11', '2025-09', 'month', 'November 2024 to August 2025'],
    ['1925', '1927', 'year', '1925 to 1926'],
    ['1950', null, 'decade', 'The 1950s'],
    ['1913', '1914', 'year', '1913'],
    ['1925-12-15', null, 'day', 'December 15, 1925'],
    ['1925-12-15', '1925-12-15', 'day', 'December 15, 1925'],
    // More shapes from the research: a span across months, a mixed-precision range, a bad end.
    ['1924-10-30', '1924-11-03', 'range', 'October 30 to November 2, 1924'],
    ['2015-09-02', '2022', 'range', 'September 2, 2015 to 2021'],
    ['1938-11', '1939-02', 'month', 'November 1938 to January 1939'],
    ['1924-12', '1925-03', 'range', 'December 1924 to February 1925'],
    ['1926-12', '1927-01', 'month', 'December 1926'],
    ['1934-06', '1934-07', 'month', 'June 1934'],
    ['1966', '1965', 'year', '1966'],
    ['1960', '1970', 'decade', 'The 1960s'],
    ['1905', '1906', 'approximate', 'About 1905'],
    ['2024-09-26', null, 'unknown', 'September 26, 2024'],
    // A start coarser than its end is compared at the shorter length (rule 4): an end inside the
    // start's own unit shows the start; one past it reads as a span to the last day included.
    ['1926', '1926-09', 'range', '1926'],
    ['1926', '1927-01-01', 'range', '1926'],
    ['1926', '1927-03', 'range', '1926 to February 1927'],
    ['1926-06', '1926-07-01', 'range', 'June 1926'],
    ['1926-06', '1926-07-15', 'range', 'June 1926 to July 14, 1926'],
  ]
  for (const [file, { eventDate }] of both)
    for (const [start, end, precision, expected] of cases)
      assert.equal(eventDate(start, end, precision), expected, `${file}: ${start} to ${end} (${precision})`)
})

test('the creation series dates read as they did', () => {
  for (const [file, { eventDate }] of both) {
    assert.equal(eventDate('1924-10-04', '1924-10-05', 'day'), 'October 4, 1924', file)
    assert.equal(eventDate('1924-10-13', '1924-10-15', 'range'), 'October 13 to 14, 1924', file)
    assert.equal(eventDate('1924-10-06', '1924-10-11', 'range'), 'October 6 to 10, 1924', file)
    assert.equal(eventDate('1874', '1880', 'range'), '1874 to 1879', file)
    assert.equal(eventDate('1924-02', '1924-03', 'month'), 'February 1924', file)
    assert.equal(eventDate('1905', null, 'approximate'), 'About 1905', file)
    assert.equal(eventDate('1913', '1914', 'year'), '1913', file)
    assert.equal(eventDate('1926-10-12', '1926-10-14', 'range'), 'October 12 to 13, 1926', file)
  }
})

test('sortKey pads a start to a full day', () => {
  for (const [file, { sortKey }] of both) {
    assert.equal(sortKey('1925'), '1925-01-01', file)
    assert.equal(sortKey('1926-06'), '1926-06-01', file)
    assert.equal(sortKey('1926-06-16'), '1926-06-16', file)
    assert.ok(sortKey('1926') < sortKey('1926-06') && sortKey('1926-06') < sortKey('1926-06-16'), file)
  }
})

test('the day before an end, and a date in words', () => {
  for (const [file, { lastIncluded, dayText, months }] of both) {
    assert.equal(lastIncluded('1924-10-15'), '1924-10-14', file)
    assert.equal(lastIncluded('1925-03-01'), '1925-02-28', file)
    assert.equal(lastIncluded('1928-01'), '1927-12', file)
    assert.equal(lastIncluded('1926-09'), '1926-08', file)
    assert.equal(lastIncluded('1880'), '1879', file)
    assert.equal(dayText('1924-10-04'), 'October 4, 1924', file)
    assert.equal(dayText('1924-12'), 'December 1924', file)
    assert.equal(dayText('1913'), '1913', file)
    assert.equal(months.length, 12, file)
  }
  assert.equal(site.precisionText.decade, 'Decade')
  assert.equal(site.precisionText.day, 'Exact day')
})

test('creation.ts re-exports the same helpers, so existing imports keep working', () => {
  assert.equal(creation.eventDate, site.eventDate)
  assert.equal(creation.dayText, site.dayText)
  assert.equal(creation.lastIncluded, site.lastIncluded)
  assert.equal(creation.months, site.months)
  assert.equal(creation.precisionText, site.precisionText)
})

test('a disputed day reads as one of two days, and the compiler says it the same way', () => {
  const cases: [string, string, string][] = [
    ['1924-10-06', '1924-10-11', 'October 6 or 10, 1924'],
    ['1926-10-12', '1926-10-14', 'October 12 or 13, 1926'],
    ['1926-09-30', '1926-10-03', 'September 30 or October 2, 1926'],
    ['1925-12-31', '1926-01-03', 'December 31, 1925 or January 2, 1926'],
  ]
  for (const [file, { eitherDate }] of both)
    for (const [start, end, text] of cases) assert.equal(eitherDate(start, end), text, `${file}: ${start} to ${end}`)
  assert.equal(compilers.nextUnit('1926'), '1927')
  assert.equal(compilers.nextUnit('1927-12'), '1928-01')
  assert.equal(compilers.nextUnit('2025-08'), '2025-09')
  assert.equal(compilers.nextUnit('1928-02-28'), '1928-02-29')
})

test('the compilers’ copy says every shape of date as the site does', () => {
  // Every start with every end, at every precision research gives. The dates are at each precision,
  // cross the ends of months and years and a leap day, and put ends before, inside and after a start.
  const starts = ['1913', '1926', '1927', '1926-06', '1926-12', '1928-11', '1924-10-30', '1926-06-15', '1926-12-31', '1928-02-28', '2015-09-02']
  const ends = [
    ...['1925', '1926', '1927', '1928', '1930', '2022'],
    ...['1926-06', '1926-07', '1926-09', '1927-01', '1927-03', '1930-01'],
    ...['1924-11-03', '1926-06-15', '1926-06-16', '1926-07-01', '1926-07-15', '1927-01-01', '1927-01-02', '1928-02-29', '1928-03-01'],
  ]
  assert.deepEqual(compilers.months, site.months)
  assert.deepEqual(compilers.PRECISIONS, Object.keys(site.precisionText))
  for (const start of starts)
    for (const end of [null, ...ends])
      for (const precision of compilers.PRECISIONS)
        assert.equal(compilers.eventDate(start, end, precision), site.eventDate(start, end, precision), `${start} to ${end} (${precision})`)
  for (const date of [...starts, ...ends]) {
    assert.equal(compilers.dayText(date), site.dayText(date), date)
    assert.equal(compilers.sortKey(date), site.sortKey(date), date)
    assert.equal(compilers.lastIncluded(date), site.lastIncluded(date), date)
    // nextUnit, the compilers' own, and lastIncluded undo each other.
    assert.equal(site.lastIncluded(compilers.nextUnit(date)), date, date)
    assert.equal(compilers.nextUnit(site.lastIncluded(date)), date, date)
  }
  const days = [...starts, ...ends].filter((date) => date.length === 10)
  for (const start of days)
    for (const end of days) assert.equal(compilers.eitherDate(start, end), site.eitherDate(start, end), `${start} or ${end}`)
})
