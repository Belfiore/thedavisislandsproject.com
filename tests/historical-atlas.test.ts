// The island atlas's records beyond the land: the lot readings, their privacy boundary and their
// years, and the sources every outline and reading cites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  builtRange,
  directoryCounts,
  directoryCountsBy,
  lotIndexAt,
  lotSnapshots,
  lotSpanAt,
  lotStep,
  lotSteps,
  lotTotal,
} from '../src/content/buildout'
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

test('a reading is drawn as it is in its own years; between two, the earlier is drawn and the next one marks what it adds', () => {
  assert.deepEqual(
    lotSnapshots.map((s) => s.years),
    [[1938, 1939], [1957], [1965], [1976], [1982], [1984], [1995]],
  )
  assert.equal(lotIndexAt(1939), 0)
  // Before the first aerial photograph, no lot is drawn.
  for (const y of [1879, 1921, 1926, 1930, 1937]) assert.equal(lotSpanAt(y), null, String(y))
  // In a reading's own years, that reading alone.
  lotSnapshots.forEach((s, i) => {
    for (const y of s.years) assert.deepEqual(lotSpanAt(y), { at: i, next: -1, kind: 'reading' }, String(y))
  })
  // Between two readings: the earlier, with the next named, never a blend of the two.
  const between: [number, number, number][] = [
    [1940, 0, 1], [1952, 0, 1], [1956, 0, 1], [1958, 1, 2], [1964, 1, 2], [1966, 2, 3],
    [1970, 2, 3], [1981, 3, 4], [1983, 4, 5], [1990, 5, 6],
  ]
  for (const [y, at, next] of between) assert.deepEqual(lotSpanAt(y), { at, next, kind: 'between' }, String(y))
  // After the last reading it is carried, labelled as such.
  for (const y of [1996, 2005, 2025]) assert.deepEqual(lotSpanAt(y), { at: 6, next: -1, kind: 'after' }, String(y))
  for (const s of lotSnapshots) assert.ok(documentedYears.includes(s.years[0]))
})

test('between two readings, the lots kept and the lots gained are counted from the published file', () => {
  assert.equal(lotSteps.length, lotSnapshots.length - 1)
  lotSteps.forEach((step, i) => {
    assert.equal(step.from, lotSnapshots[i].id)
    assert.equal(step.to, lotSnapshots[i + 1].id)
    assert.equal(step.kept, lotSnapshots[i].counts.built)
    const gained = lots.lots.filter((l) => l.s[i] !== 'b' && l.s[i + 1] === 'b').length
    assert.equal(step.gained, gained, step.from)
    assert.deepEqual(lotStep(i), step)
  })
  assert.equal(lotStep(lotSnapshots.length - 1), null)
  // The research's own transition: 286 built in 1938-39, 1,090 more first read built in 1957.
  assert.deepEqual([lotSteps[0].kept, lotSteps[0].gained], [286, 1090])
})

test('the city-directory counts are published as unverified secondary claims, oldest first, never as lots', () => {
  assert.ok(directoryCounts.length >= 5)
  const years = directoryCounts.map((d) => d.year)
  assert.deepEqual(years, [...years].sort((a, b) => a - b))
  assert.ok(years.every((y) => y >= 1931 && y <= 1961))
  const known = new Set([...catalogSources.map((s) => s.id), ...buildoutSources.map((s) => s.id)])
  for (const d of directoryCounts) {
    assert.ok(d.claims.length > 0, String(d.year))
    assert.ok(d.sources.length > 0, String(d.year))
    for (const id of d.sources) assert.ok(known.has(id), `${d.year} cites ${id}`)
  }
  assert.deepEqual(
    directoryCountsBy(1952).map((d) => d.year),
    years.filter((y) => y <= 1952),
  )
  assert.equal(directoryCountsBy(1930).length, 0)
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
