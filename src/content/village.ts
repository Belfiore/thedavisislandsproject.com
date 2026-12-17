// The Village record: East Davis Boulevard, 200 to 340, compiled from research by
// scripts/compile-village.mjs. This module owns every rule that turns a year into an answer.
// Two rules hold throughout: nothing is carried back from a later date, and unknown stays unknown.
import data from './village.generated.json'

export type EvidenceClass =
  | 'verified_primary_fact'
  | 'corroborated_fact'
  | 'interpretation'
  | 'estimate'
  | 'community_recollection'
  | 'unverified_assertion'
  | 'speculation'
  | 'unknown'
export type Attribute = {
  text: string
  measure?: number | Record<string, number>
  evidence_class: EvidenceClass
  confidence: string
  sources: string[]
  assets: string[]
  observed?: string
}
export type BuildingState = {
  id: string
  building: string
  label: string
  period: string
  from: string | null
  to: string | null
  startBasis: 'permit' | 'observation' | 'assessor' | 'report' | 'unknown'
  observedFirst: string | null
  observedLast: string | null
  exists: 'present' | 'absent' | 'earlier'
  existsClass: EvidenceClass
  sources: string[]
  attributes: Record<string, Attribute>
}
export type Lidar = {
  epoch: number
  asOf: string
  edge: number | null
  roof: number | null
  top: number | null
  form: string
  evidence_class: EvidenceClass
}
export type Building = {
  id: string
  name: string
  address: string
  side: 'odd' | 'even'
  assessorYear: number | null
  storeys: number | null
  existence: { start: string | null; end: string | null; precision: string }
  outline: { ring: [number, number][]; asOf: string }
  measured: {
    area: number | null
    frontage: number | null
    depth: number | null
    setback: number | null
    station: number | null
    evidence_class: EvidenceClass
  }
  lidar: Lidar[]
  helene: { depthFt: number | null; groundFt: number | null; floodedShare: number | null } | null
}
export type Change = {
  building: string
  date: string
  type: string
  text: string
  physical: boolean
  evidence_class: EvidenceClass
  sources: string[]
  record: string
}
export type Unit = {
  id: string
  building: string
  label: string
  address: string
  addressAsOf: string
  status: string
  frontage: number | null
  station: number | null
  boundariesKnown: boolean
  sources: string[]
}
export type Business = {
  id: string
  name: string
  alternates: string[]
  category: string
  photo: 'wanted' | 'dated' | 'other' | 'unlisted'
}
export type Observation = {
  date: string | null
  type: string
  evidence_class: EvidenceClass
  source: string | null
  asset: string | null
}
export type Occupancy = {
  id: string
  business: string
  building: string
  unit: string | null
  address: string
  first: string | null
  last: string | null
  earliest: string | null
  latest: string | null
  opened: string | null
  closed: string | null
  precision: string
  evidence_class: EvidenceClass
  startClass: EvidenceClass
  endClass: EvidenceClass
  observations: Observation[]
  sources: string[]
}
export type Storm = {
  id: string
  name: string
  start: string
  end: string
  closestMi: number | null
  side: string
  windKt: number | null
  water: string
  effects: string
  effectsClass: EvidenceClass
  sources: string[]
}
export type Sale = {
  id: string
  start: string
  until: string
  precision: string
  title: string
  kind: string
  evidence_class: EvidenceClass
  claims: string[]
  conflicts: string[]
  sources: string[]
}
export type Asset = {
  id: string
  title: string
  date: string
  kind: string
  rights: 'public_domain' | 'link'
  credit: string
  href: string
}
export type Source = {
  id: string
  title: string
  href: string
  creator: string
  repository: string
  date: string
}
/**
 * Two neighbours whose walls meet, and the assessor's parcel line between them [longitude, latitude].
 * Setting both walls on that line is an interpretation, not a measurement.
 */
export type PartyWall = {
  a: string
  b: string
  line: [[number, number], [number, number]]
  evidence: 'interpretation'
  dataset: string
  asOf: string
  /**
   * The earliest dated evidence that the two walls touch. The pair is drawn touching from that
   * year on, and in no earlier year.
   */
  since: string
  /** What that evidence is: a dated street view, the lidar survey, or the owner's field note. */
  seenBy: 'street view' | 'lidar' | 'field note'
  /** The street survey row that found the pair touching, when there is one. */
  survey: string | null
  /** How well it is established that the two walls touch at all. */
  touching: EvidenceClass
  /** What the owner's field note of 16 December 2026 says about the pair. */
  noted: 'touching' | null
  sources: string[]
}
/** Neighbours that are left apart: a real gap, or a joint the survey could not settle. */
export type OpenWall = {
  a: string
  b: string
  status: 'gap' | 'unclear'
  cityGap: number | null
  survey: string | null
  evidence: EvidenceClass | null
  /** The owner's note says these touch and the survey does not confirm it. */
  disputed: boolean
  sources: string[]
}
export type Village = {
  asOf: string
  periods: { code: string; from: number; until: number; label: string }[]
  buildings: Building[]
  states: BuildingState[]
  changes: Change[]
  units: Unit[]
  businesses: Business[]
  occupancies: Occupancy[]
  storms: Storm[]
  /** Measured hourly water level at the nearest tide gauge during Hurricane Helene. */
  surge: { storm: string; station: string; source: string; hours: { at: string; ft: number }[] }
  partyWalls: PartyWall[]
  openWalls: OpenWall[]
  sales: Sale[]
  assets: Asset[]
  panos: { building: string; id: string; month: string; angle: string }[]
  sources: Source[]
}

export const village = data as unknown as Village
export const first = 1925
export const present = Number(village.asOf.slice(0, 4))

const by = <T extends { id: string }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]))
const buildings = by(village.buildings)
const businesses = by(village.businesses)
const sources = by(village.sources)
const assets = by(village.assets)
export const building = (id: string) => buildings.get(id)
export const business = (id: string) => businesses.get(id)
export const villageSource = (id: string) => sources.get(id)
export const villageAsset = (id: string) => assets.get(id)
export const statesOf = (id: string) => village.states.filter((s) => s.building === id)
export const unitsOf = (id: string) => village.units.filter((u) => u.building === id)
export const changesOf = (id: string) => village.changes.filter((c) => c.building === id)
export const occupanciesOf = (id: string) => village.occupancies.filter((o) => o.building === id)

/** The year a research date falls in. Ranges ("1925-08/1926-04") give their first year. */
export const yearOf = (date: string | null | undefined) => {
  const match = /^(\d{4})/.exec(date ?? '')
  return match ? Number(match[1]) : undefined
}
/** The last year a research date or range touches. */
export const lastYearOf = (date: string | null | undefined) => {
  const all = (date ?? '').match(/\d{4}(?=-|\/|$)/g)
  return all ? Number(all[all.length - 1]) : undefined
}

// Fixed repository wording for each evidence class. Verified and corroborated read as fact.
export const classLabel: Record<EvidenceClass, string> = {
  verified_primary_fact: 'Verified',
  corroborated_fact: 'Corroborated',
  interpretation: 'Interpretation',
  estimate: 'Approximate',
  community_recollection: 'Recollection',
  unverified_assertion: 'Unverified',
  speculation: 'Unverified · Speculation',
  unknown: 'Unknown',
}

// ── Does a building stand in a given year? ───────────────────────────────────
export type Standing =
  /** Dated evidence shows the lot without this building. */
  | 'absent'
  /** No building is recorded yet; the lot is drawn as open ground. */
  | 'unrecorded'
  /** A different, earlier building stood on the lot. Its form is unknown. */
  | 'earlier'
  /** The present building stands. */
  | 'standing'
export type Existence = {
  status: Standing
  evidence_class: EvidenceClass
  /** The year the present building is first recorded, when known. */
  since?: number
  /** True when `since` is the assessor's year built: an estimate, never a construction date. */
  assessor: boolean
  state?: BuildingState
  note: string
}

const covers = (state: BuildingState, year: number) => {
  const from = yearOf(state.from) ?? yearOf(state.observedFirst)
  const to = yearOf(state.to)
  return from !== undefined && from <= year && (to === undefined || year < to)
}
const observedIn = (state: BuildingState, year: number) => {
  const a = yearOf(state.observedFirst)
  const b = lastYearOf(state.observedLast) ?? a
  return a !== undefined && b !== undefined && a <= year && year <= b
}

/** The first year the present building is recorded, with whether that is only an assessor year. */
export function startOf(id: string) {
  const b = building(id)
  if (!b) return undefined
  const recorded = yearOf(b.existence.start)
  if (recorded !== undefined) return { year: recorded, assessor: false }
  const starts = statesOf(id)
    .filter((s) => s.exists === 'present' && yearOf(s.from) !== undefined)
    .map((s) => ({ year: yearOf(s.from)!, assessor: s.startBasis === 'assessor' }))
    .sort((x, y) => x.year - y.year)
  if (starts[0]) return starts[0]
  return b.assessorYear ? { year: b.assessorYear, assessor: true } : undefined
}

export function existence(id: string, year: number): Existence {
  const states = statesOf(id)
  const seenAbsent = states.find((s) => s.exists === 'absent' && observedIn(s, year))
  const start = startOf(id)
  if (seenAbsent)
    return {
      status: 'absent',
      evidence_class: seenAbsent.existsClass,
      since: start?.year,
      assessor: !!start?.assessor,
      state: seenAbsent,
      note: 'Open ground in the 1938 to 1939 aerial photograph.',
    }
  if (start && year >= start.year) {
    const state = states
      .filter((s) => s.exists === 'present' && covers(s, year))
      .sort((x, y) => (yearOf(y.from) ?? 0) - (yearOf(x.from) ?? 0))[0]
    return {
      status: 'standing',
      evidence_class: start.assessor ? 'unverified_assertion' : (state?.existsClass ?? 'unknown'),
      since: start.year,
      assessor: start.assessor,
      state,
      note: start.assessor
        ? `Standing by the assessor’s year built, ${start.year}. That year is an estimate, not a construction date.`
        : `Recorded from ${start.year}.`,
    }
  }
  const earlier = states.find(
    (s) => s.exists === 'earlier' && (yearOf(s.to) === undefined || year < yearOf(s.to)!),
  )
  const lastAbsent = Math.max(
    ...states.filter((s) => s.exists === 'absent').map((s) => lastYearOf(s.observedLast) ?? 0),
    0,
  )
  if (earlier && year > lastAbsent)
    return {
      status: 'earlier',
      evidence_class: earlier.existsClass,
      since: start?.year,
      assessor: !!start?.assessor,
      state: earlier,
      note: `An earlier building stood on this lot before ${yearOf(earlier.to) ?? start?.year}. When it was built and what it looked like are not established.`,
    }
  return {
    status: 'unrecorded',
    evidence_class: 'unknown',
    since: start?.year,
    assessor: !!start?.assessor,
    note: start
      ? `No building is recorded here before ${start.year}${start.assessor ? ' (assessor’s year, an estimate)' : ''}.`
      : 'No building is recorded here for this year.',
  }
}

const inPeriod = (state: BuildingState, year: number) => {
  const period = village.periods.find((p) => p.code === state.period)
  return !!period && period.from <= year && year < Math.ceil(period.until)
}
/**
 * The research state on file for a year, and whether evidence actually saw it that year.
 * Order: a state observed in the year, then one dated to cover it within its own period, then the
 * undated record for that period, then an open-ended earlier state. Never a later state.
 */
export function stateAt(id: string, year: number) {
  const rank = (s: BuildingState) =>
    observedIn(s, year) ? 3 : covers(s, year) && inPeriod(s, year) ? 2 : !s.from && inPeriod(s, year) ? 1 : covers(s, year) ? 0 : -1
  const state = statesOf(id)
    .filter((s) => s.exists !== 'absent' && rank(s) >= 0)
    .sort((x, y) => rank(y) - rank(x) || (yearOf(y.from ?? y.observedFirst) ?? 0) - (yearOf(x.from ?? x.observedFirst) ?? 0))[0]
  return state ? { state, observed: observedIn(state, year) } : undefined
}

/**
 * A measured height for the year. The 2025 lidar applies from 2025 on. The 2007 survey disagrees
 * with it (cfl-3203) and is reported for 2007 only. Nothing is measured for any other year.
 */
export function heightAt(id: string, year: number) {
  return building(id)
    ?.lidar.filter((l) => l.edge !== null && (l.epoch >= 2025 ? year >= l.epoch : year === l.epoch))
    .sort((x, y) => y.epoch - x.epoch)[0]
}
/** The newest measured height, for drawing an observed look that predates the survey. */
export const latestHeight = (id: string) =>
  building(id)
    ?.lidar.filter((l) => l.edge !== null)
    .sort((x, y) => y.epoch - x.epoch)[0]

// ── Who was here in a given year? (ADR-0004) ─────────────────────────────────
// An observation proves presence on one date. Recollections, the assessor's undated trade name,
// company filings, delivery listings and reported opening or closing dates are records about a
// business, not sightings of it. Research bounds first and last observed the same way.
const sighting = new Set(['observed', 'inspection', 'photo', 'permit', 'ownership_change'])
export const isSighting = (obs: Observation) =>
  !!obs.date &&
  sighting.has(obs.type) &&
  obs.evidence_class !== 'community_recollection' &&
  obs.evidence_class !== 'speculation'

/** First and last dated sighting of an occupancy, or undefined when it rests on memory or filings alone. */
export function seen(o: Occupancy) {
  const dates = o.observations.filter(isSighting).map((obs) => obs.date!)
  if (!dates.length) return undefined
  const years = dates.flatMap((d) => [yearOf(d)!, lastYearOf(d)!])
  return {
    first: Math.min(...years),
    last: Math.max(...years),
    firstDate: [...dates].sort()[0]!,
    lastDate: [...dates].sort().at(-1)!,
  }
}
export type Presence = 'definite' | 'possible'
export type Tenant = { occupancy: Occupancy; business: Business; presence: Presence; why: string }

/** A reported opening or closing year held only as an observation row. */
const reported = (o: Occupancy, type: 'opened' | 'closed') => {
  const years = o.observations.filter((obs) => obs.type === type && obs.date).map((obs) => yearOf(obs.date)!)
  return years.length ? (type === 'opened' ? Math.min(...years) : Math.max(...years)) : undefined
}
/** Years after the last sighting for which a business is still offered as possible. */
export const grace = 2

export function presenceIn(o: Occupancy, year: number): { presence: Presence; why: string } | undefined {
  const span = seen(o)
  if (span && span.first <= year && year <= span.last)
    return {
      presence: 'definite',
      why:
        span.first === span.last
          ? `Observed in ${span.first}.`
          : `Observed from ${span.first} to ${span.last}. Presence between observations is not verified.`,
    }
  // Reported opening and closing dates are claims, kept apart from observed dates. The outer
  // limits (earliest, latest) only clamp them: on their own they are the building's lifetime.
  const opened = yearOf(o.opened) ?? reported(o, 'opened')
  const closed = lastYearOf(o.closed) ?? reported(o, 'closed')
  const floor = yearOf(o.earliest) ?? -Infinity
  const ceiling = lastYearOf(o.latest) ?? Infinity
  if (year < floor || year > ceiling) return undefined
  if (closed !== undefined && year > closed) return undefined
  if (opened !== undefined && year >= opened && (closed !== undefined || span) && year <= (closed ?? span!.last))
    return { presence: 'possible', why: `Reported to have opened in ${opened}; not observed in ${year}.` }
  if (closed !== undefined && span && year > span.last)
    return { presence: 'possible', why: `Last observed in ${span.last}; reported to have closed in ${closed}.` }
  if (span && year > span.last && year <= span.last + grace)
    return { presence: 'possible', why: `Last observed in ${span.last}. No closing is recorded.` }
  const recalled = o.observations.some((obs) => obs.type === 'recollection' || obs.evidence_class === 'community_recollection')
  // A memory has no observation date: the date on file is the day it was posted.
  if (!span && recalled && opened !== undefined && closed !== undefined && opened <= year)
    return { presence: 'possible', why: 'Recalled by a resident; no dated record.' }
  return undefined
}

export function tenantsAt(id: string, year: number): Tenant[] {
  return occupanciesOf(id)
    .flatMap((occupancy) => {
      const found = presenceIn(occupancy, year)
      const b = business(occupancy.business)
      return found && b ? [{ occupancy, business: b, ...found }] : []
    })
    .sort((a, b) => (a.presence === b.presence ? a.business.name.localeCompare(b.business.name) : a.presence === 'definite' ? -1 : 1))
}

/** Every recorded occupancy of a building, oldest first, for the storefront history. */
export function history(id: string) {
  const start = (o: Occupancy) => yearOf(o.opened) ?? seen(o)?.first ?? yearOf(o.first) ?? 9999
  return occupanciesOf(id)
    .map((occupancy) => ({ occupancy, business: business(occupancy.business)!, span: seen(occupancy) }))
    .sort((a, b) => start(a.occupancy) - start(b.occupancy))
}

// ── Events on the timeline ───────────────────────────────────────────────────
export type Moment = {
  id: string
  year: number
  date: string
  kind: 'storm' | 'sale' | 'building'
  title: string
  evidence_class: EvidenceClass
  building?: string
  sources: string[]
}
const major = /^(construction|fire|demolition|earlier building|permit: (facade or exterior|demolition \(partial\)|storm repair))/
const changeTitle = (c: Change, address: string) =>
  c.type === 'construction (assessor year)'
    ? `${address}: assessor’s year built`
    : c.type.startsWith('permit')
      ? `${address}: permit issued, ${c.type.slice(8)}`
      : `${address}: ${c.type}`

export const moments: Moment[] = [
  ...village.storms.map((s) => ({
    id: s.id,
    year: yearOf(s.start)!,
    date: s.start,
    kind: 'storm' as const,
    title: s.name,
    evidence_class: s.effectsClass,
    sources: s.sources,
  })),
  ...village.sales.map((s) => ({
    id: s.id,
    year: yearOf(s.start)!,
    date: s.start,
    kind: 'sale' as const,
    title: s.title,
    evidence_class: s.evidence_class,
    sources: s.sources,
  })),
  ...village.changes
    .filter((c) => major.test(c.type) || c.type === 'construction (assessor year)')
    .flatMap((c, i) => {
      const year = yearOf(c.date)
      const address = building(c.building)?.address ?? 'Davis Islands Coliseum'
      return year === undefined
        ? []
        : [
            {
              id: `chg-${c.building}-${i}`,
              year,
              date: c.date,
              kind: 'building' as const,
              title: c.text && !c.type.startsWith('construction (') ? `${address}: ${c.text}` : changeTitle(c, address),
              evidence_class: c.evidence_class,
              building: c.building,
              sources: c.sources,
            },
          ]
    }),
].sort((a, b) => a.date.localeCompare(b.date))

export const momentsIn = (year: number) => moments.filter((m) => m.year === year)
export const stormsBy = (year: number) => village.storms.filter((s) => (yearOf(s.start) ?? 9999) <= year)

/** Businesses with no dated photograph in research: the "photo wanted" list (ADR-0009, proposed). */
export const photoWanted = village.businesses.filter((b) => b.photo === 'wanted')
export const wantsPhoto = (id: string) => business(id)?.photo === 'wanted'

// ── Hurricane Helene: measured water level, modelled depth at each building ──
export const surge = village.surge
export const surgePeak = surge.hours.reduce((best, h, i) => (h.ft > surge.hours[best].ft ? i : best), 0)
/**
 * Modelled depth of water at a building, in feet, for a measured gauge level.
 * It is the level minus the building's median ground height from lidar. Real water came in
 * through low seawalls and drains and left more slowly, so this is an estimate, never a record.
 */
export function depthAt(id: string, levelFt: number) {
  const ground = building(id)?.helene?.groundFt
  return ground == null ? undefined : Math.max(0, Math.round((levelFt - ground) * 100) / 100)
}


// ── Shared walls on the present street ──
export const partyWalls = village.partyWalls
export const partyWallsOf = (id: string) => partyWalls.filter((w) => w.a === id || w.b === id)
export const openWalls = village.openWalls
export const openWallsOf = (id: string) => openWalls.filter((w) => w.a === id || w.b === id)
