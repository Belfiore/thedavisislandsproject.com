import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as villageModule from '../src/content/village'
import {
  village,
  existence,
  stateAt,
  heightAt,
  tenantsAt,
  presenceIn,
  seen,
  startOf,
  yearOf,
  lastYearOf,
  moments,
  photoWanted,
  isSighting,
  grace,
  arrivalOf,
  builtText,
  countyTolerance,
  countyYearOf,
  firstOnStreet,
  lotAt,
  present,
  type Occupancy,
} from '../src/content/village'
import { emptyText, listHeader, lotUse, rowBusiness } from '../src/components/building-list'

const occupancy = (id: string) => village.occupancies.find((o) => o.id === id)!

test('the Village record holds every East Davis building and nothing private', () => {
  assert.equal(village.buildings.length, 18)
  assert.deepEqual(
    village.buildings.map((b) => b.id),
    ['bld-0005', ...Array.from({ length: 17 }, (_, i) => 'bld-00' + (18 + i))],
  )
  for (const b of village.buildings) {
    assert.ok(b.outline.ring.length >= 4, b.id)
    assert.deepEqual(b.outline.ring[0], b.outline.ring.at(-1), b.id + ' outline is closed')
    assert.ok(b.lidar.some((l) => l.epoch === 2025), b.id + ' has a 2025 height')
    assert.ok(village.states.some((s) => s.building === b.id), b.id + ' has dated states')
  }
  const raw = readFileSync('src/content/village.generated.json', 'utf8')
  // Free-text intake fields can hold permit wording and personal names. They stay in research/.
  assert.doesNotMatch(raw, /"(basis|notes|owner|applicant|validity_basis|folio)"/)
  assert.doesNotMatch(raw, /AWSAccessKeyId|x-amz-signature/i)
  for (const c of village.changes) if (c.type.startsWith('permit')) assert.equal(c.text, '')
  // Every cited record resolves.
  const sources = new Set(village.sources.map((s) => s.id))
  for (const o of village.occupancies) {
    assert.ok(village.businesses.some((b) => b.id === o.business), o.id)
    for (const obs of o.observations) if (obs.source) assert.ok(sources.has(obs.source), o.id)
  }
  // Only an exact public-domain status may be shown; everything else is a link.
  for (const a of village.assets)
    if (a.rights === 'public_domain') assert.ok(a.credit.length > 8 && a.href, a.id)
    else assert.equal(a.credit, '', a.id + ' is link-only')
})

test('dates read as years with an inclusive start and an exclusive end', () => {
  assert.equal(yearOf('1926-04'), 1926)
  assert.equal(yearOf('1925-08/1926-04'), 1925)
  assert.equal(lastYearOf('1925-08/1926-04'), 1926)
  assert.equal(yearOf(null), undefined)
  // The strip's present state starts with the June 2008 permit; the earlier one ends there.
  assert.equal(stateAt('bld-0026', 2007)?.state.id, 'bst-3240')
  assert.equal(stateAt('bld-0026', 2026)?.state.id, 'bst-3242')
  assert.notEqual(stateAt('bld-0026', 2007)?.state.id, 'bst-3242')
})

test('a building is never shown before it is recorded', () => {
  // Bay Isle: begun 1925, ready April 1926.
  assert.equal(existence('bld-0005', 1925).status, 'unrecorded')
  assert.equal(existence('bld-0005', 1926).status, 'standing')
  assert.equal(existence('bld-0005', 1938).evidence_class, 'verified_primary_fact')
  // Seventeen of the eighteen lots are open ground in the 1938-39 aerial.
  const open = village.buildings.filter((b) => existence(b.id, 1938).status === 'absent')
  assert.equal(open.length, 17)
  for (const b of open) assert.equal(existence(b.id, 1939).evidence_class, 'verified_primary_fact')
  for (const b of village.buildings) {
    const start = startOf(b.id)!
    assert.ok(start, b.id)
    for (let year = 1925; year <= 2026; year++) {
      const e = existence(b.id, year)
      if (year < start.year) assert.notEqual(e.status, 'standing', `${b.id} stands in ${year}`)
      else if (year > 1939) assert.equal(e.status, 'standing', `${b.id} missing in ${year}`)
    }
    assert.equal(existence(b.id, 2026).status, 'standing')
  }
})

test('an assessor year is labelled as an estimate, and earlier buildings stay separate', () => {
  const strip = existence('bld-0026', 1960)
  assert.equal(strip.status, 'standing')
  assert.equal(strip.assessor, true)
  assert.equal(strip.evidence_class, 'unverified_assertion')
  assert.match(strip.note, /estimate/)
  // 302 and 311 replaced service stations in 1995 and 1996.
  assert.equal(existence('bld-0030', 1980).status, 'earlier')
  assert.equal(existence('bld-0030', 1995).status, 'standing')
  assert.equal(existence('bld-0032', 1990).status, 'earlier')
  assert.equal(existence('bld-0032', 1996).status, 'standing')
  // The former bank at 337 shows nothing before its first business, in 1975.
  assert.equal(existence('bld-0033', 1960).status, 'unrecorded')
  assert.equal(existence('bld-0033', 1975).status, 'earlier')
})

test('a lot appears from its recorded start, else the earlier of the county year and its first business', () => {
  // Bay Isle has a recorded start, April 1926: nothing stands on the street in 1925.
  assert.deepEqual(arrivalOf('bld-0005'), { year: 1926, built: 1926, basis: 'catalog' })
  assert.equal(village.buildings.filter((b) => lotAt(b.id, 1925) !== 'none').length, 0)
  assert.deepEqual(
    village.buildings.filter((b) => lotAt(b.id, 1926) !== 'none').map((b) => b.id),
    ['bld-0005'],
  )
  assert.equal(firstOnStreet()?.building.id, 'bld-0005')
  assert.equal(firstOnStreet()?.year, 1926)
  // The county year is read from the catalog's note, and its first business from the timeline.
  for (const b of village.buildings.filter((b) => b.id !== 'bld-0005')) {
    assert.match(b.existence.note ?? '', /HCPA actual year built \d{4}/, b.id)
    assert.equal(countyYearOf(b), b.assessorYear, b.id)
  }
  // 219: county 1953, first business 1954, so the lot appears in 1953 and nothing came before.
  assert.deepEqual(arrivalOf('bld-0026'), { year: 1953, built: 1953, basis: 'county' })
  assert.equal(builtText('bld-0026'), 'Built about 1953 (county record)')
  assert.equal(builtText('bld-0005'), undefined)
  // 201 has no business at all: the county year alone.
  assert.deepEqual(arrivalOf('bld-0018'), { year: 1952, built: 1952, basis: 'county' })
  assert.equal(lotAt('bld-0018', 1951), 'none')
  assert.equal(lotAt('bld-0018', 1952), 'standing')
})

test('a business well before the county year shows an earlier building until then', () => {
  const early: Record<string, [number, number]> = {
    'bld-0030': [1955, 1995],
    'bld-0032': [1972, 1996],
    'bld-0033': [1975, 1981],
  }
  assert.deepEqual(
    village.buildings.filter((b) => arrivalOf(b.id)?.earlier).map((b) => b.id),
    Object.keys(early),
  )
  for (const [id, [from, until]] of Object.entries(early)) {
    assert.deepEqual(arrivalOf(id)?.earlier, { from, until }, id)
    assert.equal(lotAt(id, from - 1), 'none', id)
    assert.equal(existence(id, from - 1).status, 'unrecorded', id)
    for (let year = from; year < until; year++) {
      assert.equal(lotAt(id, year), 'earlier', `${id} in ${year}`)
      // The map draws the earlier building, never today's.
      assert.equal(existence(id, year).status, 'earlier', `${id} in ${year}`)
      assert.equal(existence(id, year).evidence_class, 'interpretation')
    }
    assert.equal(lotAt(id, until), 'standing', id)
    assert.equal(existence(id, until).status, 'standing', id)
    // The present building's date is only the county's, so it is never given as exact.
    assert.equal(builtText(id), `Built about ${until} (county record)`)
  }
})

test('a business within two years of the county year starts the building, never before it', () => {
  const close: Record<string, [number, number]> = {
    'bld-0028': [1949, 1950],
    'bld-0031': [1955, 1956],
  }
  assert.equal(countyTolerance, 2)
  for (const [id, [business, county]] of Object.entries(close)) {
    assert.deepEqual(arrivalOf(id), { year: business, built: business, basis: 'county', county }, id)
    assert.equal(lotAt(id, business - 1), 'none', id)
    assert.equal(lotAt(id, business), 'standing', id)
    assert.equal(existence(id, business).status, 'standing', id)
    assert.match(existence(id, business).note, new RegExp(`year built, ${county}, is an estimate`))
    assert.equal(builtText(id), `Built by ${business} (county record says ${county})`)
    // No business shows before its building.
    for (const o of village.occupancies.filter((o) => o.building === id))
      if (yearOf(o.stay.start) !== undefined) assert.ok(yearOf(o.stay.start)! >= arrivalOf(id)!.year, o.id)
  }
})

test('the list follows the year', () => {
  const standing = (year: number) => village.buildings.filter((b) => lotAt(b.id, year) !== 'none').length
  assert.equal(standing(1925), 0)
  assert.equal(emptyText(), 'The Village had no buildings yet. The first, the Bay Isle Building, opened in 1926.')
  assert.equal(listHeader(15, standing(1960), 1960, ''), '15 buildings in 1960, north to south')
  assert.equal(listHeader(18, standing(2026), 2026, ''), '18 buildings today, north to south')
  assert.equal(listHeader(1, standing(1960), 1960, 'pharmacy'), '1 of 15 buildings in 1960')
  assert.equal(listHeader(1, 1, 1926, ''), '1 building in 1926, north to south')
  // A row names who was there in the year shown, and says "In 1960:" in place of "Now:".
  assert.deepEqual(rowBusiness('bld-0031', 1960), { label: 'In 1960:', names: ["Davis Island Supermarket (Pete's)"] })
  assert.equal(rowBusiness('bld-0018', 1960).label, 'No business on record in 1960')
  assert.match(rowBusiness('bld-0028', present).label, /^Now:|^Last recorded/)
  // A plate's use is the trade on record, never a bare gap.
  assert.equal(lotUse('bld-0018', 1960), 'Use not recorded')
  assert.equal(lotUse('bld-0019', present), 'Bank')
})

test('a later state or measurement is never used for an earlier year', () => {
  for (const b of village.buildings) {
    for (let year = 1925; year <= 2026; year++) {
      const found = stateAt(b.id, year)
      if (!found) continue
      const from = yearOf(found.state.from ?? found.state.observedFirst)
      // A state with a known start cannot answer for a year before that start.
      if (from !== undefined && found.state.from) assert.ok(from <= year, `${found.state.id} used in ${year}`)
      const height = heightAt(b.id, year)
      if (height) assert.ok(height.epoch <= year, `${b.id} ${height.epoch} lidar used in ${year}`)
    }
    assert.equal(heightAt(b.id, 2024), undefined, 'the 2025 survey does not describe 2024')
    assert.equal(heightAt(b.id, 2026)?.epoch, 2025)
  }
  assert.equal(stateAt('bld-0005', 1930)?.state.id, 'bst-3244')
  assert.equal(stateAt('bld-0005', 2026)?.observed, true)
  assert.equal(stateAt('bld-0005', 1981)?.observed, false)
})

test('who was here: observed years are definite, reported years only possible', () => {
  const pharmacy = occupancy('occ-0006')
  assert.equal(presenceIn(pharmacy, 1975)?.presence, 'definite')
  assert.equal(presenceIn(pharmacy, 1955)?.presence, 'possible', 'opening in 1949 is reported, not observed')
  assert.equal(presenceIn(pharmacy, 1940), undefined)
  assert.ok(tenantsAt('bld-0028', 2026).some((t) => t.business.name === 'Davis Islands Pharmacy'))
  // Bank OZK is observed from 2016; it is not carried back.
  const bank = occupancy('occ-0055')
  assert.equal(presenceIn(bank, 2026)?.presence, 'definite')
  assert.equal(presenceIn(bank, 2010), undefined)
  // The 2026 tenants of the Village Shops, from dated inspections.
  const names = tenantsAt('bld-0026', 2026).filter((t) => t.presence === 'definite').map((t) => t.business.name)
  for (const name of ['Farrell', 'Grecian Island', 'Islands Pizza', 'Spartaco']) assert.ok(names.some((n) => n.includes(name)), name)
})

test('a memory, a filing or a listing never makes a business definite', () => {
  // Rogut's dissolved in 1978 and Miyako South dates from the 1970s; both were recalled in 2026.
  for (const id of ['occ-0077', 'occ-0086']) {
    const o = occupancy(id)
    assert.notEqual(presenceIn(o, 2026)?.presence, 'definite', id)
    assert.ok((seen(o)?.last ?? 0) < 2026, id + ' is not sighted in 2026')
  }
  for (const o of village.occupancies)
    for (const obs of o.observations)
      if (obs.type === 'recollection' || obs.type === 'assessor_dba' || obs.type === 'listing' || obs.type === 'corp_dissolved')
        assert.equal(isSighting(obs), false, o.id)
  // The delivery listing at 302 is not a sighting of a shop.
  assert.ok(!tenantsAt('bld-0030', 2026).some((t) => t.presence === 'definite' && /Habibi/.test(t.business.name)))
  // No occupancy is definite outside its own sightings, in any year.
  for (const o of village.occupancies) {
    const span = seen(o)
    for (let year = 1925; year <= 2026; year++) {
      const found = presenceIn(o, year)
      if (found?.presence === 'definite') assert.ok(span && span.first <= year && year <= span.last, o.id)
    }
  }
})

test('gaps are not vacancies and closings end the possible range', () => {
  const made = (patch: Partial<Occupancy>): Occupancy => ({ ...occupancy('occ-0055'), opened: null, closed: null, earliest: null, latest: null, ...patch })
  const obs = (date: string, type = 'observed') => ({ date, type, evidence_class: 'verified_primary_fact' as const, source: null, asset: null })
  const o = made({ observations: [obs('1960'), obs('1970')] })
  assert.equal(presenceIn(o, 1965)?.presence, 'definite')
  assert.match(presenceIn(o, 1965)!.why, /between observations is not verified/)
  assert.equal(presenceIn(o, 1970 + grace)?.presence, 'possible')
  assert.equal(presenceIn(o, 1970 + grace + 1), undefined)
  assert.equal(presenceIn(o, 1959), undefined, 'nothing is carried back before the first sighting')
  const closed = made({ observations: [obs('1960')], closed: '1961' })
  assert.equal(presenceIn(closed, 1961)?.presence, 'possible')
  assert.equal(presenceIn(closed, 1962), undefined)
})

test('the timeline carries storms, land sales and building events', () => {
  assert.equal(village.storms.length, 23)
  assert.ok(moments.some((m) => m.kind === 'storm' && /Helene/.test(m.title) && m.year === 2024))
  assert.ok(moments.some((m) => m.kind === 'sale' && m.year === 1924))
  // The Coliseum burned on 26 January 1967 and was demolished that year.
  assert.ok(moments.some((m) => m.kind === 'building' && m.date === '1967-01-26'))
  assert.ok(moments.some((m) => m.kind === 'building' && m.year === 2008 && m.building === 'bld-0026'))
  // Permit wording is never published, only its type.
  for (const m of moments) if (/permit/.test(m.title)) assert.match(m.title, /permit issued, /)
  assert.deepEqual([...moments].sort((a, b) => a.date.localeCompare(b.date)), moments)
})

test('photo wanted is driven by the research coverage list', () => {
  assert.ok(photoWanted.length > 40)
  for (const b of photoWanted) assert.ok(village.occupancies.some((o) => o.business === b.id), b.id)
  // The pharmacy has dated photographs; it is not on the list.
  assert.ok(!photoWanted.some((b) => b.name === 'Davis Islands Pharmacy'))
})

test('Helene: the gauge curve is measured and building depths stay modest', () => {
  const { surge, surgePeak, depthAt } = villageModule
  assert.ok(surge.hours.length >= 60)
  assert.ok(surge.hours.every((h) => /^2024-09-2[5-8]T\d{2}:00-04:00$/.test(h.at) && Number.isFinite(h.ft)))
  const peak = surge.hours[surgePeak].ft
  // The hourly series peaks a little under the 6-minute record of 8.05 ft NAVD88.
  assert.ok(peak > 7.8 && peak <= 8.05)
  assert.ok(villageModule.villageSource(surge.source)?.href.startsWith('https://'))
  for (const b of village.buildings) {
    const depth = depthAt(b.id, peak)!
    // Depth is the level minus that building's ground height, never the level itself.
    assert.ok(Math.abs(depth - Math.max(0, peak - b.helene!.groundFt!)) < 0.01, b.id)
    assert.ok(Math.abs(depth - b.helene!.depthFt!) < 0.12, b.id + ' differs from the research estimate')
    assert.ok(depth < 3, b.id + ' shows more water than the model supports')
    assert.equal(depthAt(b.id, 5), 0)
  }
  assert.equal(depthAt('bld-9999', peak), undefined)
})

test('shared walls are compiled from the parcel file and marked as interpretation', () => {
  const { partyWalls, building } = villageModule
  assert.equal(partyWalls.length, 9)
  const raw = readFileSync('src/content/village.generated.json', 'utf8')
  assert.ok(!/hcpa_folio|"folio"/.test(raw), 'no parcel number is published')
  const parcels = JSON.parse(readFileSync('research/datasets/architecture/village-parcels-hcpa-2026.geojson', 'utf8')).features
  for (const w of partyWalls) {
    assert.ok(building(w.a) && building(w.b) && w.a !== w.b)
    assert.equal(w.evidence, 'interpretation')
    assert.equal(w.dataset, 'village-parcels-hcpa-2026.geojson')
    assert.equal(w.sources[0], 'src-0095')
    assert.ok(w.sources.every((id) => villageModule.villageSource(id)), 'every cited source is published')
    // Each end of the line lies within a metre of a corner of both parcels.
    for (const [lon, lat] of w.line)
      for (const id of [w.a, w.b]) {
        const ring = parcels.find((f: { properties: { building_ref: string } }) => f.properties.building_ref === id).geometry.coordinates[0]
        const near = Math.min(...ring.map(([x, y]: number[]) => Math.hypot((x - lon) * 98400, (y - lat) * 110574)))
        assert.ok(near < 1, `${w.a}/${w.b} line is ${near.toFixed(2)} m from the parcel of ${id}`)
      }
  }
  // The city outline is still published as research gives it.
  const city = JSON.parse(readFileSync('research/datasets/architecture/village-footprints-city-2026.geojson', 'utf8')).features
  for (const f of city) {
    const b = building(f.properties.building_ref)
    if (!b) continue
    assert.equal(b.outline.ring.length, f.geometry.coordinates[0].length)
    b.outline.ring.forEach(([lon, lat], i) => {
      assert.ok(Math.abs(lon - f.geometry.coordinates[0][i][0]) < 1e-6 && Math.abs(lat - f.geometry.coordinates[0][i][1]) < 1e-6)
    })
  }
})

