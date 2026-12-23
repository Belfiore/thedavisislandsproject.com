// The storms record, compiled from research/datasets/storms by scripts/compile-storms.mjs.
// Every figure here is a public aggregate. Levels are stored as feet above NAVD88 and shown as feet
// above a normal high tide at the gauge (overTide); times are UTC and shown in Eastern time.
import data from './storms-compiled.json'

export type TrackPoint = {
  x: number
  y: number
  time: string
  wind: number | null
  status: string
  nm: number | null
}
export type Storm = {
  id: string
  title: string
  label: string
  name: string | null
  year: number
  start: string
  end: string
  hurdat: string | null
  closestNm: number | null
  closestMi: number | null
  closestTime: string | null
  side: string | null
  windKt: number | null
  waterLevels: string
  effects: string
  evidence: string
  sources: string[]
  track: { line: number[][]; points: TrackPoint[]; closest: number[] | null } | null
}
export type Station = {
  id: string
  name: string
  lon: number
  lat: number
  offset: number
  km: number
  removed: string | null
}
export type Series = { level: number[]; tide: number[]; surge: number[] }
export type Hourly = { times: string[]; stations: string[]; series: Record<string, Series> }
export type Peak = {
  storm: string
  station: string
  name: string
  max: number
  maxTime: string
  min: number
  minTime: string
  maxSurge: number
  minSurge: number
}
export type FloodLevel = {
  level: number
  acres: number
  share: number
  belowLevelAcres: number
  depth: { p25: number; median: number; p75: number; max: number }
}
export type Source = {
  id: string
  title: string
  publisher: string
  creator: string
  date: string
  kind: string
  href: string
}
export type StormsRecord = {
  asOf: string
  datum: string
  islandGauge: string
  stations: Station[]
  storms: Storm[]
  focus: { helene: string; milton: string }
  map: {
    width: number
    height: number
    island: number[]
    unitsPerNm: number
    land: string
    lakes: string
    basemap: string
  }
  hourly: { helene: Hourly; milton: Hourly }
  peaks: Peak[]
  crossings: { helene: { level: number; time: string; share: number }[] }
  flood: {
    landAcres: number
    ground: { p5: number; p25: number; median: number; p75: number; p95: number }
    levels: FloodLevel[]
    curve: number[]
    raster: {
      src: string
      width: number
      height: number
      cellMetres: number
      islandCells: number
      northUp: boolean
      landmarks: { name: string; at: number[] }[]
    }
  }
  nfip: {
    area: string
    events: {
      event: string
      claims: number
      paidClaims: number
      paid: number
      building: number
      contents: number
    }[]
    totals: { claims: number; paid: number }
    helene: { claims: number; paidClaims: number; paid: number; building: number; contents: number }
    milton: { claims: number; paidClaims: number; paid: number; building: number; contents: number }
    heleneNearby: { claims: number; paid: number }
    policiesInForce: number
    blockGroups: {
      blockGroup: string
      policies: number
      claims: number
      paidClaims: number
      paid: number
    }[]
    ladder: {
      name: string
      year: number
      level: number
      levelSource: string
      claims: number
      paid: number
      share: number
    }[]
  }
  demolitions: {
    byYear: {
      year: number
      parcels: number
      explicit: number
      stormWording: number
      note: string
    }[]
    baseline: { from: number; to: number; perYear: number; expectedSinceHelene: number }
    postHelene: {
      from: string
      to: string
      first: string
      parcels: number
      explicit: number
      stormWording: number
      withNewConstruction: number
      clearedOnRoll: number
      standingOnRoll: number
      byMonth: { month: string; demolitions: number; newConstruction: number }[]
    }
  }
  outages: Record<
    'helene' | 'milton',
    { utility: string; county: string; pctOut: number; accountsOut: number; time: string }
  >
  sources: Source[]
}

export const record = data as StormsRecord
export const storms = record.storms
export const stormById = (id: string) => storms.find((s) => s.id === id)
export const helene = stormById(record.focus.helene)!
export const milton = stormById(record.focus.milton)!
export const stationById = (id: string) => record.stations.find((s) => s.id === id)
export const islandGauge = stationById(record.islandGauge)!
export const peak = (storm: string, station = record.islandGauge) =>
  record.peaks.find((p) => p.storm === storm && p.station === station)
export const sourceById = (id: string) => record.sources.find((s) => s.id === id)

/** The share of the island's land the 4 m map shows reached by bay water at a level (ft NAVD88). */
export function shareAt(level: number, curve = record.flood.curve) {
  const i = Math.round(level * 10)
  if (i <= 0) return 0
  return curve[Math.min(i, curve.length - 1)]
}
/** Acres of island land reached at a level, from the 4 m map. */
export const acresAt = (level: number) =>
  shareAt(level) * record.flood.raster.islandCells * (record.flood.raster.cellMetres ** 2 / 4046.86)

// ── Formatting ───────────────────────────────────────────────────────────────
const eastern = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
})
const easternDay = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})
const easternHour = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hour: 'numeric',
  hour12: true,
})

/** "Sep 27, 12:42 a.m. EDT", in Tampa's time whatever the reader's clock says. */
export function easternTime(iso: string) {
  const parts = Object.fromEntries(
    eastern.formatToParts(new Date(iso)).map((p) => [p.type, p.value]),
  )
  const period = parts.dayPeriod === 'AM' ? 'a.m.' : 'p.m.'
  return `${parts.month} ${parts.day}, ${parts.hour}:${parts.minute} ${period} ${parts.timeZoneName}`
}
/** "Sep 26, 2024" in Eastern time. */
export const easternDate = (iso: string) => easternDay.format(new Date(iso))
/** "8 p.m." */
export const easternClock = (iso: string) =>
  easternHour.format(new Date(iso)).replace(' AM', ' a.m.').replace(' PM', ' p.m.')
/** "Sep 26" */
export const easternMonthDay = (iso: string) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso))

/** Feet to one or two decimals with a real minus sign: "8.05 ft", "−4.78 ft". */
export function feet(value: number, places = 2) {
  return (value < 0 ? '−' : '') + Math.abs(value).toFixed(places) + ' ft'
}
/** A level in feet above a normal high tide at a gauge: NOAA's mean higher high water (MHHW). */
export const overTide = (level: number, station: Pick<Station, 'offset'> = islandGauge) =>
  level - station.offset
/** "7.2 ft above a normal high tide", "5.6 ft below a normal high tide". */
export function tideWords(level: number, station: Pick<Station, 'offset'> = islandGauge) {
  const height = overTide(level, station)
  return `${feet(Math.abs(height), 1)} ${height < 0 ? 'below' : 'above'} a normal high tide`
}
/** Nautical miles as miles, and knots as miles an hour, to the whole number. */
export const miles = (nm: number) => Math.round(nm * 1.15078)
export const mph = (knots: number) => Math.round(knots * 1.15078)
/** "$130.7 million", "$152,011", "$0". */
export function dollars(value: number) {
  if (value >= 1e6) return '$' + (value / 1e6).toFixed(1) + ' million'
  return '$' + Math.round(value).toLocaleString('en-US')
}
export const percent = (share: number, places = 0) => (share * 100).toFixed(places) + '%'
export const count = (value: number) => value.toLocaleString('en-US')
/** "2025-03" → "Mar 2025" */
export const monthLabel = (month: string) =>
  new Date(month + '-15T12:00:00Z').toLocaleString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })

/** Round tick values covering [min, max], about `target` of them. */
export function ticks(min: number, max: number, target = 5) {
  const span = max - min
  if (!(span > 0)) return [min]
  const raw = span / target
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? 10 * power
  const out: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step)
    out.push(+v.toFixed(10))
  return out
}
/** A linear scale from a domain to a range. */
export const scale =
  ([d0, d1]: [number, number], [r0, r1]: [number, number]) =>
  (v: number) =>
    r0 + ((v - d0) / (d1 - d0)) * (r1 - r0)

/** The index of the hour nearest a time, for the crosshair. */
export function nearestHour(times: string[], at: number) {
  let best = 0
  for (let i = 1; i < times.length; i++)
    if (Math.abs(Date.parse(times[i]) - at) < Math.abs(Date.parse(times[best]) - at)) best = i
  return best
}

/** Running totals, for the rebuild chart. */
export function cumulative(values: number[]) {
  let total = 0
  return values.map((v) => (total += v))
}

/** The storms nearest the island first; storms without a track last. */
export const byDistance = (list: Storm[] = storms) =>
  list.slice().sort((a, b) => (a.closestNm ?? Infinity) - (b.closestNm ?? Infinity))

// ── Sources, grouped by who published them ───────────────────────────────────
export const sourceGroups = [
  {
    key: 'nhc',
    title: 'NOAA National Hurricane Center and National Weather Service',
    test: /nhc\.noaa\.gov|weather\.gov/,
  },
  { key: 'coops', title: 'NOAA tides and currents (CO-OPS)', test: /tidesandcurrents\.noaa\.gov/ },
  { key: 'usgs', title: 'U.S. Geological Survey', test: /usgs\.gov/ },
  { key: 'fema', title: 'FEMA and the Census Bureau', test: /fema\.gov|census\.gov/ },
  {
    key: 'local',
    title: 'City of Tampa, Hillsborough County and Florida records',
    test: /tampa\.gov|tampagov\.net|hcpafl\.org|floridapsc\.com|tampaairport\.com|tampaelectric\.com/,
  },
  { key: 'press', title: 'News reports and other accounts', test: /./ },
] as const
export function groupSources(list: Source[] = record.sources) {
  return sourceGroups
    .map((g) => ({
      ...g,
      items: list.filter(
        (s) => sourceGroups.find((h) => h.test.test(s.href || 'none'))?.key === g.key,
      ),
    }))
    .filter((g) => g.items.length)
}
