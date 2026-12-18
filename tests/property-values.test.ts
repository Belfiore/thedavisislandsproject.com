import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  type Insights,
  type Parcel,
  type SaleRow,
  type Shapes,
  cagr,
  fillOf,
  inScope,
  legendOf,
  money,
  saleDate,
  searchParcels,
  toSale,
  CIVIC,
  HIGHLIGHT,
} from '../src/content/property-values'
// @ts-expect-error: a plain ES module without types
import { compile, csv, datePrecision, forbiddenKey, assertPublishable, simplifyRing, ringArea } from '../scripts/compile-property-values.mjs'

const out = 'public/data/property/'
const read = <T>(name: string): T => JSON.parse(readFileSync(out + name, 'utf8'))
const insights = read<Insights>('insights.json')
const parcels = read<{ parcels: Parcel[] }>('parcels.json').parcels
const sales = read<{ fields: string[]; sales: Record<string, SaleRow[]> }>('sales-by-folio.json')
const shapes = read<Shapes>('shapes.json')
const research = 'research/datasets/property/'
const rawParcels: { folio: string; site_addr: string }[] = JSON.parse(
  readFileSync(research + 'property-parcels-enriched.json', 'utf8'),
).parcels
const rawSales: Record<string, string>[] = csv(readFileSync(research + 'property-sales-enriched.csv', 'utf8'))
const withheld = rawParcels.filter((p) => !p.site_addr.trim()).map((p) => p.folio)
const files = ['insights.json', 'parcels.json', 'sales-by-folio.json', 'shapes.json']

test('the published files are exactly what the compiler makes from research', () => {
  const fresh = compile() as Record<string, unknown>
  for (const name of files) assert.equal(readFileSync(out + name, 'utf8'), JSON.stringify(fresh[name]), name)
})

test('no owner, party, mailing or deed reference crosses the publication boundary', () => {
  for (const name of files) {
    const body = readFileSync(out + name, 'utf8')
    assertPublishable(JSON.parse(body), name)
    for (const key of ['owner', 'grantor', 'grantee', 'mailing', 'mail_addr', 'doc_num', 'or_book', 'or_page', 'buyer', 'seller'])
      assert.doesNotMatch(body, new RegExp(`"${key}"`, 'i'), name + ' ' + key)
    assert.doesNotMatch(body, /confidential|redact/i, name)
    // Deed instrument numbers lead straight to the parties' names: none is published.
    const deeds = new Set(rawSales.map((s) => s.doc_num).filter((d) => d.length >= 6))
    for (const [, n] of body.matchAll(/"(\d{6,})"/g)) assert.ok(!deeds.has(n), name + ' deed ' + n)
  }
  assert.ok(forbiddenKey.test('owner_name') && forbiddenKey.test('grantee') && forbiddenKey.test('mailing_address'))
  assert.throws(() => assertPublishable({ a: [{ grantor: 'x' }] }))
})

test('the 25 parcels the county lists without an address are drawn blank and nothing else', () => {
  assert.equal(withheld.length, 25)
  assert.equal(insights.withheld, 25)
  for (const name of files) {
    const body = readFileSync(out + name, 'utf8')
    for (const f of withheld) assert.ok(!body.includes(f), `${name} names withheld parcel ${f}`)
  }
  const blank = shapes.features.filter((f) => f.properties.withheld)
  assert.ok(blank.length > 0 && blank.length <= 25)
  for (const f of blank) assert.deepEqual(Object.keys(f).sort(), ['geometry', 'properties', 'type'])
  // Blank outlines come last, so their position says nothing about a folio.
  const firstBlank = shapes.features.findIndex((f) => f.properties.withheld)
  assert.ok(shapes.features.slice(firstBlank).every((f) => f.properties.withheld))
})

test('every parcel and sale is accounted for', () => {
  assert.equal(parcels.length + withheld.length, 2126)
  const published = Object.values(sales.sales).flat().length
  const hidden = rawSales.filter((s) => withheld.includes(s.folio)).length
  assert.equal(published + hidden, 10053)
  assert.equal(rawSales.filter((s) => s.qualified === 'Q').length, 5431)
  const folios = new Set(parcels.map((p) => p.folio))
  for (const folio of Object.keys(sales.sales)) assert.ok(folios.has(folio), folio)
  for (const p of parcels) assert.equal(p.sales, sales.sales[p.folio]?.length ?? 0, p.folio)
  // Every outline with a folio belongs to a published parcel; condominium units have none.
  for (const f of shapes.features) if (f.id) assert.ok(folios.has(f.id), f.id)
  const outlined = new Set(shapes.features.map((f) => f.id).filter(Boolean))
  const units = parcels.filter((p) => !outlined.has(p.folio))
  assert.ok(units.every((p) => p.family === 'mf' || p.family === 'other'), 'Only condominium units lack an outline')
  assert.equal(shapes.island.length, 2)
  assert.match(shapes.credit, /OpenStreetMap/)
  // Today's lines in WGS84, on the island.
  for (const f of shapes.features) {
    const ring = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0]
    for (const [lon, lat] of ring) assert.ok(lon > -82.47 && lon < -82.43 && lat > 27.9 && lat < 27.94)
  }
})

test('headline figures match research', () => {
  const k = insights.kpis
  assert.equal(money(k.value), '$4.53B')
  assert.equal(Math.round(k.landShare), 53)
  assert.equal(money(k.homeMedian), '$1.20M')
  assert.equal(Math.round(k.homePpsf), 469)
  assert.equal(insights.waterfront.multiple.toFixed(2), '3.95')
  assert.equal(k.teardown, 475)
  assert.equal(k.demolitions, 185)
  assert.equal(insights.anchor1924.nominal, 1683582)
  assert.equal((insights.anchor1924.real / 1e6).toFixed(2), '32.74')
  assert.equal(insights.anchor1924.lots, 306)
  const r = insights.repeat
  assert.deepEqual([r.sameHouse.pairs, r.sameHouse.nominal, r.sameHouse.real], [1627, 6.19, 3.18])
  assert.deepEqual([r.teardown.pairs, r.teardown.multiple], [288, 6.15])
  const { before, after } = insights.helene
  assert.deepEqual([before.perMonth, after.perMonth], [6.67, 8.09])
  assert.deepEqual([before.sfMedian, after.sfMedian], [1_800_000, 1_420_000])
  assert.equal((((after.sfMedian - before.sfMedian) / before.sfMedian) * 100).toFixed(1), '-21.1')
  assert.equal(after.dry.n, 12)
  assert.deepEqual([after.demolition.n, money(after.demolition.median)], [31, '$1.57M'])
  assert.equal(insights.streets.length, 47)
  assert.ok(insights.streets.every((s) => s.homes >= 5))
  assert.deepEqual(insights.spotlight.map((s) => s.address), ['532 Severn Ave', '36 Columbia Dr', '78 Adalia Ave', '171 Barbados Ave'])
  // The most valuable house, which the opening paragraph compares with the 1924 sale.
  const top = parcels.filter((p) => p.family === 'sf').sort((a, b) => b.value - a.value)[0]
  assert.equal(top.address, '58 Bahama Cir')
  assert.ok(Math.abs(insights.anchor1924.real - top.value) / top.value < 0.1)
  // The annual series covers 1936 to 2026 and every year has a 2026-dollar price.
  assert.equal(insights.annual[0].year, 1936)
  assert.equal(insights.annual.at(-1)!.year, 2026)
  for (const y of insights.annual) if (y.median != null) assert.ok(y.medianReal! >= y.median, String(y.year))
})

test('sale dates carry the precision the county recorded', () => {
  assert.equal(datePrecision('1955-01-01'), 'year')
  assert.equal(datePrecision('1982-08-01'), 'month')
  assert.equal(datePrecision('1990-01-01'), 'month')
  assert.equal(datePrecision('2009-12-29'), 'day')
  assert.equal(datePrecision('2004-07-01'), 'day')
  assert.equal(saleDate('1955-01-01', 'year'), '1955')
  assert.equal(saleDate('1982-08-01', 'month'), 'Aug 1982')
  assert.equal(saleDate('2023-07-12', 'day'), 'Jul 12, 2023')
  const severn = sales.sales['1692900000'].map(toSale)
  assert.equal(severn[0].precision, 'year')
  assert.equal(severn.filter((s) => s.qualified).length, 7)
  assert.ok(severn.some((s) => !s.qualified && s.amount === 100))
})

test('nearby sales are recent, qualified, of the same kind and nearest first', () => {
  const byFolio = new Map(parcels.map((p) => [p.folio, p]))
  let checked = 0
  for (const p of parcels) {
    if (p.family === 'other') assert.deepEqual(p.comps, [], p.folio)
    let last = -1
    for (const [folio, date, amount, metres] of p.comps) {
      assert.notEqual(folio, p.folio)
      assert.ok(date >= insights.compsSince, p.folio + ' ' + date)
      const sale = sales.sales[folio].map(toSale).find((s) => s.date === date && s.amount === amount)
      assert.ok(sale?.qualified, `${p.folio}: ${folio} ${date}`)
      const c = byFolio.get(folio)!
      if (p.family === 'vac') assert.ok(sale.vacant || c.family === 'vac')
      else assert.equal(c.family, p.family)
      assert.ok(metres >= last)
      last = metres
      checked++
    }
  }
  assert.ok(checked > 5000)
  assert.equal(insights.compsSince, '2024-11-23')
})

test('lenses colour by the rule the legend states', () => {
  const sf = parcels.find((p) => p.family === 'sf' && p.teardown)!
  assert.equal(fillOf(sf, 'teardown'), HIGHLIGHT)
  const civic = parcels.find((p) => p.family === 'other' && p.value > 1e6)!
  assert.equal(fillOf(civic, 'value'), CIVIC)
  assert.equal(parcels.filter((p) => fillOf(p, 'permits') === HIGHLIGHT).length, 184) // 185 less one withheld
  assert.equal(parcels.filter((p) => fillOf(p, 'teardown') === HIGHLIGHT).length, 466) // 475 less nine withheld
  assert.equal(legendOf('value', { teardown: 0, permits: 0 }).length, 8)
  assert.ok(inScope(sf, 'all', { families: [], eras: [] }))
  assert.equal(inScope(sf, 'waterfront', { families: [], eras: [] }), sf.waterfront)
  assert.equal(inScope(sf, 'all', { families: ['vac'], eras: [] }), false)
})

test('address search finds a house from its first characters', () => {
  assert.equal(searchParcels(parcels, '532 sev')[0].address, '532 Severn Ave')
  assert.equal(searchParcels(parcels, '36 Columbia Drive')[0].address, '36 Columbia Dr')
  assert.ok(searchParcels(parcels, '53').every((p) => p.address!.startsWith('53')))
  assert.ok(searchParcels(parcels, 'bahama').length > 0)
  assert.deepEqual(searchParcels(parcels, ''), [])
})

test('formatting and geometry helpers', () => {
  assert.equal(money(4_527_119_972), '$4.53B')
  assert.equal(money(1_196_949), '$1.20M')
  assert.equal(money(15_000_000), '$15.0M')
  assert.equal(money(850_000), '$850K')
  assert.equal(money(5502), '$5,502')
  assert.equal(money(null), '—')
  assert.equal(cagr(100, 200, 1)!.toFixed(0), '100')
  const square: [number, number][] = [
    [-82.45, 27.92],
    [-82.4499, 27.92],
    [-82.4499, 27.9201],
    [-82.45, 27.9201],
    [-82.45, 27.92],
  ]
  assert.ok(Math.abs(ringArea(square) - 9.84 * 11.06) < 1)
  assert.equal(simplifyRing(square).length, 5)
})
