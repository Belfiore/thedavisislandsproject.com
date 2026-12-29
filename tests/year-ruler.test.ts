import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { flingTime, give, markName, markText, pullOf, restOf, roomFor, scaleYears, speedOf, toward, wheelYears } from '../src/components/ruler-motion'
import { documentedYears, firstYear, lastYear } from '../src/content/island-state'
import { IslandDock } from '../src/atlas/island-time'

test('year ruler: let go at rest it settles on the nearest year, thrown it goes on, and never past an end', () => {
  assert.equal(restOf(1926.4, 0, firstYear, lastYear), 1926)
  assert.equal(restOf(1926.6, 0, firstYear, lastYear), 1927)
  // Speed is in years a millisecond. The place it is thrown to is the speed for the time it takes to slow.
  assert.equal(restOf(1950, 0.05, firstYear, lastYear), Math.round(1950 + 0.05 * flingTime))
  assert.equal(restOf(1950, -0.05, firstYear, lastYear), Math.round(1950 - 0.05 * flingTime))
  assert.equal(restOf(2020, 1, firstYear, lastYear), lastYear)
  assert.equal(restOf(1885, -1, firstYear, lastYear), firstYear)
})

test('year ruler: the speed of a drag is that of its last tenth of a second', () => {
  const drag = [0, 20, 40, 60, 80, 100].map((at) => ({ at, x: at * 2 }))
  assert.equal(speedOf(drag, 100), 2)
  // A finger that waited before it lifted has thrown nothing.
  assert.equal(speedOf(drag, 400), 0)
  // One place, or none, has no speed.
  assert.equal(speedOf([{ at: 10, x: 4 }], 12), 0)
  assert.equal(speedOf([], 0), 0)
  // The start of a slow drag does not count against a quick end to it.
  assert.equal(speedOf([{ at: 0, x: 0 }, { at: 900, x: 10 }, { at: 950, x: 60 }], 950), 1)
})

test('year ruler: pulled past an end it gives, less and less, and never two years', () => {
  assert.equal(give(1950.25, firstYear, lastYear), 1950.25)
  assert.equal(give(lastYear, firstYear, lastYear), lastYear)
  let before = 0
  for (const pull of [0.5, 1, 3, 10, 100, 10000]) {
    const over = give(lastYear + pull, firstYear, lastYear) - lastYear
    assert.ok(over > before && over < 2 && over < pull, String(pull))
    assert.ok(Math.abs(firstYear - give(firstYear - pull, firstYear, lastYear) - over) < 1e-9, 'the same at the other end')
    before = over
  }
})

test('year ruler: caught beyond an end it is dragged from there, with no jump', () => {
  for (const at of [firstYear - 1.9, firstYear - 0.4, firstYear, 1950.25, lastYear, lastYear + 0.7, lastYear + 1.95])
    assert.ok(Math.abs(give(pullOf(at, firstYear, lastYear), firstYear, lastYear) - at) < 1e-9, String(at))
})

test('year ruler: a glide depends on the time gone, not on the number of frames', () => {
  let many = 1950
  for (let i = 0; i < 30; i++) many = toward(many, 1927, 10, 95)
  assert.ok(Math.abs(many - toward(1950, 1927, 300, 95)) < 1e-6)
  assert.equal(toward(1950, 1927, 0, 95), 1950)
  assert.equal(toward(1950, 1927, -5, 95), 1950, 'a frame stamped before the glide began moves nothing')
})

test('year ruler: a trackpad moves it pixel for pixel, and a notch of a mouse wheel one year', () => {
  assert.equal(wheelYears({ deltaX: 48, deltaY: 3, deltaMode: 0 }, 24), 2)
  assert.equal(wheelYears({ deltaX: 0, deltaY: 100, deltaMode: 0 }, 24), 1)
  assert.equal(wheelYears({ deltaX: 0, deltaY: -100, deltaMode: 0 }, 24), -1)
  // A browser that counts in lines sends three for a notch.
  assert.ok(Math.abs(wheelYears({ deltaX: 0, deltaY: 3, deltaMode: 1 }, 24) - 1) < 1e-9)
})

test('year ruler: every fifth year is written, and every year with a record is marked and can be read', () => {
  const scale = scaleYears(firstYear, lastYear)
  assert.equal(scale[0], 1880)
  assert.equal(scale.at(-1), 2025)
  assert.ok(scale.every((y, i) => y % 5 === 0 && (!i || y - scale[i - 1] === 5)))
  assert.deepEqual(scaleYears(1925, 2026).slice(0, 2), [1925, 1930])
  // A record the year after another is written short, so that the two do not run into each other.
  assert.deepEqual(markText([1924, 1926, 1927, 1928, 1934]), ['1924', '1926', '27', '28', '1934'])
  // No two places to press lie over one another: each has at most half the way to its neighbour.
  const room = roomFor(documentedYears)
  documentedYears.forEach((y, i) => {
    assert.ok(room[i] >= 1 && room[i] <= 2)
    if (i) assert.ok(room[i] / 2 + room[i - 1] / 2 <= y - documentedYears[i - 1], `${documentedYears[i - 1]} and ${y}`)
  })
})

test('year ruler: a marked year is named by what is written on it, and then in full where that is short', () => {
  // Written whole, the year is the name. Written as two figures, they come first, as they are written, and the
  // year follows: someone who says "82" to voice control reaches it, and so does someone who says "1982".
  assert.equal(markName('1981', '1981'), '1981')
  assert.equal(markName('82', '1982'), '82: 1982')
  assert.equal(markName('Today', 'Today'), 'Today')
  // A mark with nothing written on it has its name alone, and one with no name is called what it shows.
  assert.equal(markName(undefined, '1982'), '1982')
  assert.equal(markName('', '1982'), '1982')
  assert.equal(markName('82', undefined), '82')
  assert.equal(markName(undefined, undefined), undefined)

  // The island's ruler as it is drawn: every year with a dated record is a button.
  const html = renderToStaticMarkup(h(IslandDock, { ruler: { current: null }, year: 1950, onYear() {}, onRecord() {} }))
  const marks = [...html.matchAll(/<button type="button" tabindex="-1"[^>]*aria-label="([^"]*)"[^>]*><b>([^<]*)<\/b>/g)].map(
    ([, name, written]) => ({ name, written }),
  )
  assert.equal(marks.length, documentedYears.length)
  const words = (text: string): string[] => text.match(/[\p{L}\p{N}]+/gu) ?? []
  marks.forEach(({ name, written }, i) => {
    const year = documentedYears[i]
    const whole = year === lastYear ? 'Today' : String(year)
    // What is shown is a word of the name, whole: "82" is no word of "1982".
    assert.ok(written && words(name).includes(written), `"${written}" in "${name}"`)
    // The name ends with the year, so a lookup by year finds it, and says no more than the two.
    assert.equal(name, written === whole ? whole : `${written}: ${whole}`)
  })
  // The four that are written short today, by name.
  const named = (year: number) => marks[documentedYears.indexOf(year)]
  assert.deepEqual(
    [1926, 1927, 1928, 1965, 1966, 1981, 1982].map((y) => named(y).name),
    ['1926', '27: 1927', '28: 1928', '1965', '66: 1966', '1981', '82: 1982'],
  )
  assert.ok(marks.filter((m) => m.name !== m.written).length >= 4)
})
