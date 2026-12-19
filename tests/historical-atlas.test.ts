// The island atlas's records beyond the land: the lot readings, their privacy boundary and their
// years, and the sources every outline and reading cites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { builtRange, lotIndexAt, lotsAt, lotSnapshots, lotTotal, nearestLots } from '../src/content/buildout'
import { documentedYears, geoFeatures, geoSource, islandState, landAt } from '../src/content/island-state'
import { sources as catalogSources } from '../src/content/evidence'
import { buildoutSources } from '../src/content/buildout'

const lots = JSON.parse(readFileSync('public/buildout.json', 'utf8')) as {
  snapshots: string[]
  lots: { p: [number, number][][][]; s: string; c: string }[]
}

test('the lot layer publishes outlines and readings only: no folio, address or assessor field', () => {
  const raw = readFileSync('public/buildout.json', 'utf8')
  assert.ok(!/parcel_id|folio|address|year_built|hcpa|land_use|owner/i.test(raw))
  assert.ok(!/\d{10}/.test(raw), 'no ten-digit folio numbers')
  for (const lot of lots.lots) {
    assert.deepEqual(Object.keys(lot).sort(), ['c', 'p', 's'])
    assert.match(lot.s, /^[bvun]{7}$/)
    assert.match(lot.c, /^[hml]{7}$/)
  }
  assert.deepEqual(
    lots.snapshots,
    lotSnapshots.map((s) => s.id),
  )
})

test('the readings agree with the research counts and are shown as ranges', () => {
  // The research's own whole-island counts (lot-buildout-summary.csv).
  const research: Record<string, [number, number, number]> = {
    'snap-1938-39': [286, 1172, 528],
    'snap-1957': [1311, 282, 393],
    'snap-1965': [1678, 123, 185],
    'snap-1976': [1870, 58, 58],
    'snap-1981-82': [1830, 29, 127],
    'snap-1984': [1887, 24, 75],
    'snap-1995': [1910, 19, 57],
  }
  lotSnapshots.forEach((snap, i) => {
    const [built, vacant, unclear] = research[snap.id]
    assert.deepEqual([snap.counts.built, snap.counts.vacant, snap.counts.unclear], [built, vacant, unclear], snap.id)
    assert.equal(lotTotal(snap.counts), 1986)
    assert.deepEqual(builtRange(snap.counts), [built, built + unclear])
    const drawn = lots.lots.filter((l) => l.s[i] === 'b').length
    assert.equal(drawn, built, `${snap.id} draws its built lots`)
    // Lots the reading left out are never drawn as built or empty.
    assert.equal(lots.lots.filter((l) => l.s[i] === 'n').length, snap.counts.notRead)
    assert.equal(snap.claim.evidence_class, 'interpretation')
    assert.ok(snap.registration_m > 0 && snap.registration_m < 3)
  })
})

test('a reading is shown only in the years its photographs were flown, never carried or interpolated', () => {
  assert.deepEqual(
    lotSnapshots.map((s) => s.years),
    [[1938, 1939], [1957], [1965], [1976], [1982], [1984], [1995]],
  )
  for (const y of [1937, 1940, 1950, 1956, 1958, 1964, 1970, 1981, 1983, 1990, 1996, 2026]) assert.equal(lotsAt(y), null, String(y))
  assert.equal(lotIndexAt(1939), 0)
  assert.equal(nearestLots(1950).before?.id, 'snap-1938-39')
  assert.equal(nearestLots(1950).after?.id, 'snap-1957')
  assert.equal(nearestLots(1930).before, null)
  for (const s of lotSnapshots) assert.ok(documentedYears.includes(s.years[0]))
})

test('every reading year has dated land under it, and none is the dredging', () => {
  for (const s of lotSnapshots)
    for (const y of s.years) {
      const land = landAt(y)!
      assert.ok(['observed', 'carried', 'inferred'].includes(land.status), `${y} ${land.status}`)
      assert.ok(islandState(y).land)
    }
})

test('every outline and reading cites sources the site can link', () => {
  const known = new Set([...catalogSources.map((s) => s.id), ...buildoutSources.map((s) => s.id)])
  for (const f of geoFeatures)
    for (const id of f.source_refs ?? []) assert.ok(known.has(id) || geoSource(id), `${f.id} cites ${id}`)
  for (const s of lotSnapshots) for (const id of s.claim.source_refs) assert.ok(known.has(id), `${s.id} cites ${id}`)
  for (const s of buildoutSources) assert.match(s.href, /^https:\/\//, s.id)
})
