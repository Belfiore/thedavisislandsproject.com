// Types and pure helpers for /values. The data itself is compiled by
// scripts/compile-property-values.mjs into public/data/property/ and fetched by the browser,
// except the island-wide insights, which the page reads at build time (property-insights.ts).
// Nothing here calls the Property Appraiser.

export type Precision = 'day' | 'month' | 'year'
export type Family = 'sf' | 'mf' | 'vac' | 'other'

/** One nearby qualified sale: folio, date, price, distance in metres. */
export type Comp = [folio: string, date: string, amount: number, metres: number]

export type Parcel = {
  folio: string
  /** Absent for a lot the county records with no street number. */
  address?: string
  street?: string
  use: string
  family: Family
  waterfront: boolean
  shoreM?: number
  value: number
  land: number
  building: number
  extra: number
  assessed: number
  taxable: number
  landShare: number
  teardown: boolean
  built?: number
  era: string
  sqft?: number
  ppsf?: number
  beds?: number
  baths?: number
  acres?: number
  lon: number
  lat: number
  depthFt?: number
  groundFt?: number
  /** Issue date of a full-demolition permit after Helene; '' when the date is not recorded. */
  demolition?: string
  sales: number
  qualified: number
  comps: Comp[]
}

/** One recorded deed, as compiled: see `fields` in sales-by-folio.json. */
export type SaleRow = [
  date: string,
  precision: Precision,
  amount: number,
  real2026: number,
  qualified: 0 | 1,
  vacantOrImproved: string,
  deed: string,
  ppsf: number | null,
]
export type Sale = {
  date: string
  precision: Precision
  amount: number
  real: number
  qualified: boolean
  vacant: boolean
  deed: string
  ppsf: number | null
}
export const toSale = (r: SaleRow): Sale => ({
  date: r[0],
  precision: r[1],
  amount: r[2],
  real: r[3],
  qualified: r[4] === 1,
  vacant: r[5] === 'V',
  deed: r[6],
  ppsf: r[7],
})

export type Ring = [number, number][]
export type Polygon = Ring[]
export type ShapeFeature = {
  type: 'Feature'
  id?: string
  properties: { folio?: string; withheld?: boolean }
  geometry: { type: 'Polygon'; coordinates: Polygon } | { type: 'MultiPolygon'; coordinates: Polygon[] }
}
export type Shapes = { type: 'FeatureCollection'; features: ShapeFeature[]; island: Ring[]; credit: string }

export type AnnualRow = {
  year: number
  sales: number
  sfSales: number
  median: number | null
  medianReal: number | null
  ppsf: number | null
  ppsfReal: number | null
  ppsfN: number
}
export type StreetRow = {
  street: string
  homes: number
  median: number
  ppsf: number
  landShare: number
  waterfront: number
  built: number
  demolitions: number
  topSale: { amount: number; date: string; address: string } | null
}
export type HeleneWindow = {
  window: string
  months: number
  sales: number
  perMonth: number
  sfSales: number
  sfMedian: number
  sfPpsf: number
  lotShare: number
  flooded: { n: number; median: number }
  dry: { n: number; median: number }
  demolition: { n: number; median: number }
}
export type Spotlight = {
  folio: string
  address: string
  first: { date: string; precision: Precision; amount: number }
  last: { date: string; precision: Precision; amount: number }
  count: number
}
export type Insights = {
  generatedOn: string
  coverage: { taxRoll: string; salesFrom: string; salesTo: string; sales: number; qualified: number; cpiBase: string }
  anchor1924: { event: string; nominal: number; real: number; multiplier: number; lots: number }
  kpis: {
    parcels: number
    value: number
    land: number
    building: number
    landShare: number
    assessed: number
    taxable: number
    homes: number
    homeMedian: number
    homePpsf: number
    homesOver1m: number
    homesOver5m: number
    teardown: number
    demolitions: number
  }
  waterfront: {
    thresholdM: number
    multiple: number
    ppsfMultiple: number
    waterfront: { homes: number; median: number; ppsf: number }
    interior: { homes: number; median: number; ppsf: number }
  }
  annual: AnnualRow[]
  repeat: {
    sameHouse: {
      pairs: number
      years: number
      nominal: number
      real: number
      byDecade: { decade: string; pairs: number; nominal: number; real: number }[]
    }
    teardown: { pairs: number; years: number; multiple: number; nominal: number; real: number }
  }
  helene: { before: HeleneWindow; after: HeleneWindow; caveat: string }
  streets: StreetRow[]
  spotlight: Spotlight[]
  medians: { homePpsf: number; homeValue: number; homeLandShare: number }
  withheld: number
  compsSince: string
}

// ── Formatting ───────────────────────────────────────────────────────────────

/** $4.53B, $1.20M, $850K, $5,502. Short forms keep three significant figures. */
export function money(v: number | null | undefined, opts: { exact?: boolean } = {}): string {
  if (v == null || Number.isNaN(v)) return '—'
  const sign = v < 0 ? '−' : ''
  const a = Math.abs(v)
  if (opts.exact || a < 10_000) return sign + '$' + Math.round(a).toLocaleString('en-US')
  // Round half up on the decimal digits, so 1,565,000 reads $1.57M and not $1.56M.
  const fixed = (v: number, d: number) => (Math.round(v * 10 ** d + 1e-9) / 10 ** d).toFixed(d)
  if (a >= 1e9) return sign + '$' + fixed(a / 1e9, 2) + 'B'
  if (a >= 1e6) return sign + '$' + fixed(a / 1e6, a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2) + 'M'
  return sign + '$' + fixed(a / 1e3, a >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'K'
}
export const perSqft = (v: number | null | undefined) =>
  v == null ? '—' : '$' + Math.round(v).toLocaleString('en-US') + '/sq ft'
export const pct = (v: number, digits = 0) => v.toFixed(digits) + '%'
export const count = (v: number) => v.toLocaleString('en-US')

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** A sale date shown only as finely as the county recorded it. */
export function saleDate(date: string, precision: Precision = 'day'): string {
  const [y, m, d] = date.split('-').map(Number)
  if (precision === 'year') return String(y)
  if (precision === 'month') return months[m - 1] + ' ' + y
  return months[m - 1] + ' ' + d + ', ' + y
}

/** Deed types the county codes, where the meaning is certain. Others show their code. */
const deeds: Record<string, string> = {
  WD: 'Warranty deed',
  QC: 'Quitclaim deed',
  TR: 'Trustee’s deed',
  CT: 'Certificate of title',
  PR: 'Personal representative’s deed',
  CD: 'Corrective deed',
}
export const deedLabel = (code: string) =>
  code ? (deeds[code] ?? 'Deed, county code ' + code) : 'Deed type not recorded'

// ── Lenses ───────────────────────────────────────────────────────────────────

export type LensId = 'value' | 'ppsf' | 'teardown' | 'era' | 'permits'
export type Scope = 'all' | 'waterfront' | 'interior'
export type Filters = { families: Family[]; eras: string[] }

/** Sequential teal, light to dark: magnitude. */
export const tealRamp = ['#d3e4da', '#abcdbf', '#82b3a3', '#5a9686', '#387869', '#1d5a4f', '#0c3b36']
/** Ordinal terracotta, newest (light) to oldest (dark). Validated: monotone, light end 2.09:1. */
export const eraRamp = ['#d6a47c', '#c48660', '#ad6a45', '#925234', '#733d26', '#532a1a']
export const NEUTRAL = '#dcdccf'
export const QUIET = '#ebe9df'
export const HIGHLIGHT = '#a65032'
/** Civic, commercial and institutional parcels in the value lenses: not part of the home market. */
export const CIVIC = '#d9d2c0'

export const valueBreaks = [600_000, 900_000, 1_300_000, 2_000_000, 3_500_000, 6_000_000]
export const ppsfBreaks = [300, 375, 450, 550, 800, 1200]
export const eras = [
  '2020-2026 New Build',
  '2000-2019 Early 21st Century',
  '1970-1999 Late 20th Century',
  '1950-1969 Mid-Century',
  '1930-1949 Pre-War & Post-War',
  '1924-1929 Davis Era',
] as const
export const eraLabel = (era: string) =>
  era === 'Unimproved / Unknown' ? 'No building or year unknown' : era.replace(/^(\d{4})-(\d{4}) /, '$1–$2 · ')
export const familyLabels: Record<Family, string> = {
  sf: 'Single-family homes',
  mf: 'Condos and multi-family',
  vac: 'Vacant lots',
  other: 'Commercial, civic and other',
}

const bin = (v: number, breaks: number[]) => {
  let i = 0
  while (i < breaks.length && v >= breaks[i]) i++
  return i
}

export type LegendItem = { color: string; label: string; hatch?: boolean }

export const lenses: Record<LensId, { label: string; short: string }> = {
  value: { label: 'Market value', short: 'Value' },
  ppsf: { label: '$/sq ft', short: '$/sq ft' },
  teardown: { label: 'Teardown potential', short: 'Teardowns' },
  era: { label: 'Era built', short: 'Era' },
  permits: { label: 'Post-Helene permits', short: 'Permits' },
}

/** The fill of one parcel under a lens, or null where the lens has nothing to say. */
export function fillOf(p: Parcel, lens: LensId): string | null {
  switch (lens) {
    case 'value':
      if (p.family === 'other') return p.value > 1000 ? CIVIC : null
      return p.value > 1000 ? tealRamp[bin(p.value, valueBreaks)] : null
    case 'ppsf':
      if (p.family === 'other') return p.ppsf ? CIVIC : null
      return p.ppsf ? tealRamp[bin(p.ppsf, ppsfBreaks)] : null
    case 'teardown':
      return p.teardown ? HIGHLIGHT : p.family === 'sf' ? NEUTRAL : null
    case 'era': {
      if (p.family === 'other') return p.built ? CIVIC : null
      const i = eras.indexOf(p.era as (typeof eras)[number])
      return i < 0 ? null : eraRamp[i]
    }
    case 'permits':
      return p.demolition != null ? HIGHLIGHT : NEUTRAL
  }
}

const range = (breaks: number[], fmt: (v: number) => string) =>
  breaks
    .map((b, i) => (i === 0 ? 'Under ' + fmt(b) : fmt(breaks[i - 1]) + '–' + fmt(b).replace('$', '')))
    .concat(fmt(breaks.at(-1)!) + '+')

export function legendOf(lens: LensId, shown: { teardown: number; permits: number }): LegendItem[] {
  switch (lens) {
    case 'value':
      return range(valueBreaks, (v) => money(v))
        .map((label, i) => ({ color: tealRamp[i], label }))
        .concat({ color: CIVIC, label: 'Civic and commercial' })
    case 'ppsf':
      return range(ppsfBreaks, (v) => '$' + v)
        .map((label, i) => ({ color: tealRamp[i], label }))
        .concat({ color: CIVIC, label: 'Civic and commercial' })
    case 'teardown':
      return [
        { color: HIGHLIGHT, label: `Teardown signal (${count(shown.teardown)})` },
        { color: NEUTRAL, label: 'Other single-family homes' },
      ]
    case 'era':
      return [...eras]
        .reverse()
        .map((era) => ({ color: eraRamp[eras.indexOf(era)], label: eraLabel(era).split(' · ')[0] }))
        .concat({ color: CIVIC, label: 'Civic and commercial' })
    case 'permits':
      return [
        { color: HIGHLIGHT, label: `Demolition permit since Helene (${count(shown.permits)})` },
        { color: NEUTRAL, label: 'No permit' },
      ]
  }
}

/** Whether a parcel is inside the chosen scope and filters. */
export function inScope(p: Parcel, scope: Scope, filters: Filters): boolean {
  if (scope === 'waterfront' && !p.waterfront) return false
  if (scope === 'interior' && p.waterfront) return false
  if (filters.families.length && !filters.families.includes(p.family)) return false
  if (filters.eras.length && !filters.eras.includes(p.era)) return false
  return true
}

// ── Search ───────────────────────────────────────────────────────────────────

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\bavenue\b/g, 'ave')
    .replace(/\bboulevard\b/g, 'blvd')
    .replace(/\bdrive\b/g, 'dr')
    .replace(/\bcircle\b/g, 'cir')
    .replace(/\bstreet\b/g, 'st')
    .replace(/\bplace\b/g, 'pl')
    .replace(/\bcourt\b/g, 'ct')
    .replace(/\bwest\b/g, 'w')
    .replace(/\beast\b/g, 'e')
    .replace(/\bsouth\b/g, 's')
    .replace(/[.,#]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/** Address matches, best first: a typed house number must match from the start. */
export function searchParcels(parcels: Parcel[], term: string, limit = 8): Parcel[] {
  const q = norm(term)
  if (!q) return []
  const words = q.split(' ')
  const scored: [number, Parcel][] = []
  for (const p of parcels) {
    if (!p.address) continue
    const a = norm(p.address)
    if (!words.every((w) => a.includes(w))) continue
    let score = 0
    // A typed house number must begin the address: "53" finds 532 Severn, not 153 Ladoga.
    if (/^\d/.test(words[0]) && !a.startsWith(words[0])) continue
    if (a.startsWith(q)) score -= 100
    if (a.split(' ')[0] === words[0]) score -= 50
    score += a.length / 100
    scored.push([score, p])
  }
  return scored
    .sort((x, y) => x[0] - y[0] || x[1].address!.localeCompare(y[1].address!, 'en', { numeric: true }))
    .slice(0, limit)
    .map(([, p]) => p)
}

// ── Geometry ─────────────────────────────────────────────────────────────────

/** The site's fixed scene origin, [lon, lat] (AGENTS.md). */
export const ORIGIN = [-82.458, 27.922] as const
const MX = 111320 * Math.cos((ORIGIN[1] * Math.PI) / 180)
const MY = 110574
/** [lon, lat] to local metres, x east and y north. */
export const toLocal = (lon: number, lat: number): [number, number] => [
  (lon - ORIGIN[0]) * MX,
  (lat - ORIGIN[1]) * MY,
]

/** Compound annual growth, in percent, of a price over a number of years. */
export const cagr = (from: number, to: number, years: number) =>
  years <= 0 || from <= 0 ? null : ((to / from) ** (1 / years) - 1) * 100
