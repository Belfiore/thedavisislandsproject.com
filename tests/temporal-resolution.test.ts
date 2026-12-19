// How the island atlas resolves a year: which land, which bridges, which landmarks, and never a later
// record drawn for an earlier year.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  bridgesAt,
  documentedYears,
  firstYear,
  geoFeatures,
  islandState,
  landAt,
  landmarksAt,
  lastYear,
  nextDocumented,
  previousDocumented,
  shownAt,
  startOf,
} from '../src/content/island-state'
import { release, present } from '../src/content/records'

const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i)

test('dates start where they say and a year is shown as at 31 December', () => {
  assert.equal(startOf('1934-06'), Date.UTC(1934, 5, 1))
  assert.equal(startOf('1924-10-06'), Date.UTC(1924, 9, 6))
  assert.equal(startOf('1942'), Date.UTC(1942, 0, 1))
  assert.equal(shownAt(1924), Date.UTC(1924, 11, 31))
  assert.equal(firstYear, 1879)
  assert.equal(lastYear, present)
})

test('every year from the 1879 chart to today has land, and none before the survey it depicts', () => {
  // The 1879 chart depicts a survey of 1874 to 1879; nothing earlier is drawn.
  assert.equal(landAt(1873), null)
  assert.equal(landAt(1874)!.solid.id, 'land-1879')
  for (const y of years) assert.ok(landAt(y), String(y))
})

test('a later outline is never drawn for an earlier year', () => {
  for (const y of years) {
    const land = landAt(y)!
    assert.ok(startOf(land.solid.start!) <= shownAt(y), `${y} draws ${land.solid.id} as land`)
    for (const c of land.changes) assert.ok(startOf(geoFeatures.find((x) => x.id === c.from)!.start!) <= shownAt(y))
    // Hatched works are either a zone inside its own dates or the extent of the dredging the
    // transition names, drawn only while that dredging is under way.
    for (const m of land.making) {
      if (m.role === 'zone') assert.ok(startOf(m.start!) <= shownAt(y) && shownAt(y) < startOf(m.end!), `${y} ${m.id}`)
      else assert.equal(m.id, land.transition?.making, `${y} hatches ${m.id} outside the dredging`)
    }
    // Today's coast is drawn only from its own extract.
    if (y < 2026) assert.notEqual(land.solid.id, 'land-2026', String(y))
  }
})

test('the land of each period comes from its own record', () => {
  const expect: [number, string, string][] = [
    [1879, 'observed', 'land-1879'],
    [1900, 'carried', 'land-1879'],
    [1912, 'observed', 'land-1921'],
    [1921, 'observed', 'land-1921'],
    [1923, 'carried', 'land-1921'],
    // Dredging began 6 October 1924, so the end of 1924 is already the dredging.
    [1924, 'dredging', 'land-1921'],
    [1927, 'dredging', 'land-1921'],
    [1928, 'inferred', 'inferred-1928'],
    [1941, 'inferred', 'inferred-1928'],
    [1942, 'observed', 'land-1942'],
    [1943, 'observed', 'land-1942'],
    [1944, 'carried', 'land-1942'],
    [1954, 'observed', 'land-1954'],
    [1957, 'carried', 'land-1954'],
    [1969, 'observed', 'land-1969'],
    [1981, 'observed', 'land-1981'],
    [1995, 'observed', 'land-1995'],
    [2025, 'carried', 'land-1995'],
    [2026, 'today', 'land-2026'],
  ]
  for (const [y, status, id] of expect) {
    const land = landAt(y)!
    assert.equal(land.status, status, String(y))
    assert.equal(land.solid.id, id, String(y))
  }
})

test('the dredging shows the plan and the land being made; the airport works begin in June 1934', () => {
  const d = landAt(1926)!
  assert.equal(d.plan?.id, 'plan-1927')
  assert.deepEqual(
    d.making.map((m) => m.id),
    ['inferred-1928'],
  )
  assert.equal(landAt(1933)!.making.length, 0)
  assert.deepEqual(
    landAt(1934)!.making.map((m) => m.id),
    ['zone-airport'],
  )
  assert.equal(landAt(1942)!.making.length, 0)
  // The plan is never land.
  for (const y of years) assert.notEqual(landAt(y)!.solid.role, 'plan')
})

test('a carried outline shows only the changes to the next map, and an observed one none', () => {
  assert.deepEqual(
    landAt(1950)!.changes.map((c) => c.id),
    ['change-1942-1954-lost'],
  )
  assert.deepEqual(
    landAt(1960)!.changes.map((c) => c.id),
    ['change-1954-1969-gained'],
  )
  for (const y of years) {
    const land = landAt(y)!
    if (land.status !== 'carried') assert.equal(land.changes.length, 0, String(y))
    for (const c of land.changes) {
      assert.equal(c.from, land.solid.id)
      assert.equal(c.to, land.next?.id)
    }
  }
})

test('one bridge crosses at a time, each in its own years', () => {
  const at = (y: number) => bridgesAt(y).map((b) => b.bridge.id)
  assert.deepEqual(at(1923), [])
  assert.deepEqual(at(1924), ['bridge-1924'])
  assert.deepEqual(at(1927), ['bridge-1924'])
  assert.deepEqual(at(1928), ['bridge-1928'])
  assert.deepEqual(at(1965), ['bridge-1928'])
  assert.deepEqual(at(1966), ['bridge-1966'])
  assert.deepEqual(at(2026), ['bridge-1966'])
  assert.ok(bridgesAt(1924)[0].opened)
  assert.ok(!bridgesAt(1925)[0].opened)
  for (const y of years) assert.ok(bridgesAt(y).length <= 1, String(y))
})

test('no standing landmark is put on water in any year', () => {
  for (const y of years) {
    for (const v of landmarksAt(y)) {
      if (v.shown !== 'standing') continue
      assert.notEqual(v.ground, 'water', `${v.landmark.slug} in ${y}`)
    }
  }
  // Landmarks of the dredging years stand on the land being made, not on the natural islands.
  const coliseum = landmarksAt(1926).find((v) => v.landmark.slug === 'davis-islands-coliseum')!
  assert.equal(coliseum.shown, 'standing')
  assert.equal(coliseum.ground, 'making')
  // A basin, a club's moorings and the bridges are on the water by nature, today as before.
  assert.equal(landmarksAt(2026).find((v) => v.landmark.slug === 'seaplane-basin-dog-beach')!.ground, 'water-sited')
})

test('the timeline stops at every dated outline and every period record', () => {
  assert.deepEqual(documentedYears, [...new Set(documentedYears)].sort((a, b) => a - b))
  for (const y of [...release.past, present, 1879, 1921, 1924, 1928, 1934, 1942, 1954, 1966, 1969, 1981, 1995])
    assert.ok(documentedYears.includes(y), String(y))
  assert.equal(previousDocumented(1879), null)
  assert.equal(nextDocumented(present), null)
  assert.equal(nextDocumented(1950), 1952)
  assert.equal(previousDocumented(1950), 1942)
  assert.equal(islandState(1700).year, firstYear)
  assert.equal(islandState(3000).year, lastYear)
})
