// The Village record: East Davis Boulevard, 200 to 340, compiled from research by
// scripts/compile-village.mjs. This module owns every rule that turns a year into an answer.
// Two rules hold throughout: nothing is carried back from a later date, and unknown stays unknown.
import data from './village.generated.json'
import notes from './village-notes.json'
import { displayTitle, mediaOf, otherNames } from './village-media'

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
  /** The county property appraiser's year built, for every building. An estimate. */
  countyYear: number | null
  storeys: number | null
  existence: { start: string | null; end: string | null; precision: string; note: string | null }
  /** The earliest business start on this lot in the occupancy timeline. */
  firstOccupancy: string | null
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
  /** Set when the category is not from a direct record: read from the name, a listing or a memory. */
  categoryBasis: 'name' | 'listing' | 'recollection' | null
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
  stay: Stay
  /** Photographs of this business that may be shown, and the rest as links. */
  pictures: string[]
  pictureLinks: PictureLink[]
}
/** Photographs of a business that may only be linked to: one link for each page that holds them. */
export type PictureLink = {
  href: string
  repository: string
  assets: string[]
  /** Dates on record, oldest first. */
  dates: string[]
  /** True when at least one of them has no date. */
  undated: boolean
}
/** One row of the occupancy timeline. The types decide how each date may be worded. */
export type Stay = {
  start: string | null
  startType: 'first_observed' | 'reported_opening'
  end: string | null
  endType: 'last_observed' | 'reported_closing' | 'open' | 'assessor'
  unit: string
  address: string
  assets: string[]
}
/** A photograph that may be shown, with the attribution it must carry. */
export type Photograph = {
  id: string
  title: string
  date: string
  circa: boolean
  image: string
  href: string
  credit: string
  licence: { name: string; href: string }
  buildings: string[]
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
  photographs: Photograph[]
  /** Decades in which research found no business at all, per building. */
  gaps: { building: string; decades: number[] }[]
  /** A short account of each building. Every sentence rests on records named in village-summaries.json. */
  summaries: { building: string; text: string; sources: string[] }[]
  panos: { building: string; id: string; month: string; angle: string }[]
  sources: Source[]
}

export const village = data as unknown as Village
export const first = 1925
/** The Village view of the 3D map, on a building's record if one is given. /village is the same view. */
export const villageHref = (building?: string) => '/explore?view=village' + (building ? '&building=' + encodeURIComponent(building) : '')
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

// ── When a lot first shows a building ───────────────────────────────────────
/**
 * The years that put a building on the map and in the list. In this order: the catalog's recorded
 * start; otherwise the earlier of the county appraiser's "actual year built" and the first business
 * on record here. When that business is earlier than the county's year, an earlier building stood on
 * the lot from the business's year until the county's year, and its form is not recorded.
 */
export type Arrival = {
  /** The first year anything stands on the lot. */
  year: number
  /** The first year the present building stands. */
  built: number
  /** How `built` is known: a recorded start, or the county appraiser's year built (an estimate). */
  basis: 'catalog' | 'county'
  /** An earlier building, from the first business on record until the county's year. */
  earlier?: { from: number; until: number }
  /** The county's year built, when it is not the year the present building is shown from. */
  county?: number
}
/**
 * A business this many years or fewer before the county's year built says the county year is
 * imprecise, not that another building stood there: the building is shown from the business year.
 */
export const countyTolerance = 2
/** The county appraiser's "actual year built", as research notes it on the building's existence. */
export const countyYearOf = (b: Building) => {
  const match = /HCPA actual year built (\d{4})/.exec(b.existence.note ?? '')
  return match ? Number(match[1]) : undefined
}
export function arrivalOf(id: string): Arrival | undefined {
  const b = building(id)
  if (!b) return undefined
  const recorded = yearOf(b.existence.start)
  if (recorded !== undefined) return { year: recorded, built: recorded, basis: 'catalog' }
  const county = countyYearOf(b)
  const business = yearOf(b.firstOccupancy)
  if (county === undefined) return business === undefined ? undefined : { year: business, built: business, basis: 'catalog' }
  if (business !== undefined && business < county)
    return county - business <= countyTolerance
      ? { year: business, built: business, basis: 'county', county }
      : { year: business, built: county, basis: 'county', earlier: { from: business, until: county } }
  return { year: county, built: county, basis: 'county' }
}
/** What the lot holds in a year: nothing yet, an earlier building of unknown form, or the present one. */
export function lotAt(id: string, year: number): 'none' | 'earlier' | 'standing' {
  const a = arrivalOf(id)
  if (!a || year < a.year) return 'none'
  return year >= a.built ? 'standing' : 'earlier'
}
/**
 * "Built about 1953 (county record)" when the county's year is the only date, or "Built by 1949
 * (county record says 1950)" when a business on record is a year or two earlier. Never exact.
 */
export function builtText(id: string) {
  const a = arrivalOf(id)
  if (a?.basis !== 'county') return undefined
  return a.county ? `Built by ${a.built} (county record says ${a.county})` : `Built about ${a.built} (county record)`
}
/** The first building on the street, for the empty years before it. */
export const firstOnStreet = () =>
  village.buildings
    .flatMap((b) => {
      const a = arrivalOf(b.id)
      return a ? [{ building: b, year: a.year }] : []
    })
    .sort((x, y) => x.year - y.year)[0]

/** The first year the present building is recorded, with whether that is only an assessor year. */
export function startOf(id: string) {
  const a = arrivalOf(id)
  return a && { year: a.built, assessor: a.basis === 'county' }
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
      note: arrivalOf(id)?.county
        ? `Standing from ${start.year}, when a business is first on record here. The assessor’s year built, ${arrivalOf(id)!.county}, is an estimate, not a construction date.`
        : start.assessor
          ? `Standing by the assessor’s year built, ${start.year}. That year is an estimate, not a construction date.`
          : `Recorded from ${start.year}.`,
    }
  }
  const earlier = arrivalOf(id)?.earlier
  if (earlier && year >= earlier.from)
    return {
      status: 'earlier',
      evidence_class: 'interpretation',
      since: start?.year,
      assessor: !!start?.assessor,
      state: states.find((s) => s.exists === 'earlier'),
      note: `A business is on record here from ${earlier.from}, before ${earlier.until}, the county’s year built for the present building. An earlier building stood on this site. When it was built and what it looked like are not established.`,
    }
  return {
    status: 'unrecorded',
    evidence_class: 'unknown',
    since: start?.year,
    assessor: !!start?.assessor,
    note: start
      ? `No building is recorded here before ${arrivalOf(id)!.year}${start.assessor && !earlier ? ' (assessor’s year, an estimate)' : ''}.`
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

// ── A building's story: every business, in words the record supports ─────────
/** Labels for the story panel, where every statement carries one, verified ones included. */
export const evidenceLabel: Record<EvidenceClass, string> = {
  verified_primary_fact: 'Verified',
  corroborated_fact: 'Corroborated',
  interpretation: 'Interpretation',
  estimate: 'Estimate',
  community_recollection: 'Recollection',
  unverified_assertion: 'Unverified',
  speculation: 'Unverified',
  unknown: 'Unknown',
}
/** A note reviewed for publication. The research notes themselves stay in research/. */
export const noteOf = (occupancy: string) => (notes as Record<string, string>)[occupancy]

const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** "2026-12-15" reads as "December 2026", or in full with `day`. A range reads "from to to". */
export function when(date: string, day = false): string {
  if (date.includes('/')) {
    const [a, b] = date.split('/').map((d) => when(d, day))
    return a === b ? a : `${a} to ${b}`
  }
  const [y, m, d] = date.split('-')
  if (!m) return y
  return day && d ? `${monthNames[Number(m) - 1]} ${Number(d)}, ${y}` : `${monthNames[Number(m) - 1]} ${y}`
}

/** "2022-01-06" reads as "Jan 2022", for the quiet line under a date span. */
const briefly = (date: string) => when(date).replace(/^(\w{3})\w* /, '$1 ')

const street = [...village.buildings].sort((a, b) => parseInt(a.address) - parseInt(b.address))
/** The Village as one walk down East Davis Boulevard, by street number. */
export const alongStreet = street
/** The buildings before and after this one on that walk. */
export function beside(id: string) {
  const i = street.findIndex((b) => b.id === id)
  return { previous: street[i - 1], next: street[i + 1] }
}
/** The curated title: "238 E Davis Blvd · Bay Isle Building". Never a bare number. */
export function titleOf(b: Building) {
  return displayTitle(b.id) ?? `${b.address} · ${nameOf(b)}`
}
/** The building's name alone: "Bay Isle Building". */
export const titleName = (b: Building) => mediaOf(b.id)?.title_name ?? nameOf(b)
/** The research catalog's name, shortened: "202 E Davis Blvd bank building" reads "Bank building". */
function nameOf(b: Building) {
  const known = /'(.+)'/.exec(b.name) ?? /\((former .+)\)/.exec(b.name)
  const title = known ? known[1] : b.name.replace(/^[\d-]+ E Davis Blvd,? /, '').replace(/, \d+ East Davis Boulevard$/, '')
  return title[0].toUpperCase() + title.slice(1)
}

const recollected = (obs: Observation) => obs.type === 'recollection' || obs.evidence_class === 'community_recollection'
/** True when a business is known from memory alone. */
export const onlyRecalled = (o: Occupancy) => o.observations.length > 0 && o.observations.every(recollected)
/** The dates a business has on record that are its own. The day a memory was posted is not one. */
function recordedDates(o: Occupancy) {
  if (onlyRecalled(o) && yearOf(o.stay.start) === present) return []
  if (onlyRecalled(o)) return o.stay.start ? [o.stay.start] : []
  const own = o.observations.filter((obs) => obs.date && !recollected(obs) && !/assessor_dba|corp_dissolved/.test(obs.type))
  const reports = [o.stay.startType === 'reported_opening' && o.stay.start, o.stay.endType === 'reported_closing' && o.stay.end]
  return [...own.map((obs) => obs.date!), ...reports.filter((d): d is string => !!d)].sort()
}
/** First and last year on record, or undefined when no date is known. */
export function yearsOf(o: Occupancy) {
  const dates = recordedDates(o)
  return dates.length ? { first: yearOf(dates[0])!, last: Math.max(...dates.map((d) => lastYearOf(d)!)) } : undefined
}
const sentence = (text: string) => text[0].toUpperCase() + text.slice(1)
/**
 * The years a business was here, short enough to lead its card. "By" marks a start that is only a
 * first record, "now" a business seen this year. `stayText` says how each end is known.
 */
export function spanText(o: Occupancy): string {
  const { start, startType, end, endType } = o.stay
  if (!start && o.earliest && yearsOf(o)) return `${yearOf(o.earliest)} or later`
  if (!start || (onlyRecalled(o) && yearOf(start) === present)) return 'Dates unknown'
  if (onlyRecalled(o)) return o.precision === 'decade' ? `Mid-${start.slice(0, 3)}0s` : `About ${yearOf(start)}`
  const from = yearOf(start)!
  // A memory posted this year does not show that a shop is open this year.
  const to =
    endType !== 'open' ? (lastYearOf(end) ?? from) : seen(o)?.last === present ? present : lastYearOf(recordedDates(o).at(-1))!
  if (from === to) return String(from)
  return `${startType === 'reported_opening' ? '' : 'By '}${from} – ${endType === 'open' && to === present ? 'now' : to}`
}
/**
 * How the dates of a business are known, in words the evidence supports. The first sighting reads
 * "first observed", a paper record "first recorded", a last sighting "seen until". Only a reported
 * opening or closing is called one.
 */
export function stayText(o: Occupancy): string {
  const { start, startType, end, endType } = o.stay
  if (onlyRecalled(o)) {
    if (!start || yearOf(start) === present) return `Dates unknown · recalled in ${present}`
    return o.precision === 'decade' ? `Recalled, mid-${start.slice(0, 3)}0s` : `Recalled, about ${yearOf(start)}`
  }
  if (!start) return 'Dates unknown' + (endType === 'assessor' ? ' · named in the county assessor’s record' : o.earliest ? ` · not before ${briefly(o.earliest)}` : '')
  const listed = o.observations.every((obs) => obs.type === 'listing')
  if (listed) return `Listed online in ${briefly(start)}`
  const span = seen(o)
  const observed = !!span && yearOf(span.firstDate) === yearOf(start) && span.firstDate.slice(0, start.length) <= start
  const opening =
    startType === 'reported_opening'
      ? `reported opening ${briefly(start)}`
      : `first ${observed ? 'observed' : 'recorded'} ${briefly(start)}`
  if (!end) return sentence(opening)
  if (endType === 'reported_closing') return sentence(`${opening}, reported closing ${briefly(end)}`)
  if (endType === 'open') {
    if (span && span.last === present) return sentence(`${opening}, seen as of ${briefly(span.lastDate)}`)
    const last = recordedDates(o).at(-1)!
    return sentence(last > start ? `${opening}, seen until ${briefly(last)}` : opening) + `. Recalled in ${present}`
  }
  if (startType === 'first_observed' && when(start) === when(end)) return (span ? 'Seen in ' : 'On record in ') + briefly(start)
  return sentence(`${opening}, seen until ${briefly(end)}`)
}
/** Dated records that disagree with a reported opening or closing. Both are kept. */
export function dateConflicts(o: Occupancy): string[] {
  const span = seen(o)
  if (!span) return []
  const { start, startType, end, endType } = o.stay
  const out: string[] = []
  // Dates are compared only as closely as both are known.
  const before = (a: string, b: string) => {
    const n = Math.min(a.length, b.length)
    return a.slice(0, n) < b.slice(0, n)
  }
  if (startType === 'reported_opening' && start && before(span.firstDate, start))
    out.push(`A record from ${when(span.firstDate)} is earlier than the reported opening.`)
  if (endType === 'reported_closing' && end && before(end, span.lastDate))
    out.push(`A record from ${when(span.lastDate)} is later than the reported closing.`)
  return out
}
/** Set when a business is dated well before the building that stands there now. */
export function beforeBuilding(o: Occupancy) {
  const first = yearsOf(o)?.first
  const start = startOf(o.building)
  // An assessor year is an estimate, so a year or two of difference says nothing.
  return first !== undefined && start && first < start.year - 2
    ? `This is earlier than the present building, dated ${start.year}${start.assessor ? ' by the county assessor' : ''}.`
    : undefined
}
/** Every business recorded in a building, newest first. Those with no known date come last. */
export function newestFirst(id: string) {
  const key = (o: Occupancy) => recordedDates(o)
  return occupanciesOf(id)
    .map((occupancy) => ({ occupancy, business: business(occupancy.business)!, dates: key(occupancy) }))
    .sort(
      (a, b) =>
        (b.dates.at(-1) ?? '').localeCompare(a.dates.at(-1) ?? '') || (b.dates[0] ?? '').localeCompare(a.dates[0] ?? ''),
    )
    .map(({ occupancy, business }) => ({ occupancy, business }))
}
/**
 * The same businesses under the decade each was last on record, for the marks along the timeline.
 * Those with no date of their own come last, under no decade.
 */
export function byDecade(id: string) {
  const groups: { decade: string; stays: ReturnType<typeof newestFirst> }[] = []
  for (const stay of newestFirst(id)) {
    const last = yearsOf(stay.occupancy)?.last
    const decade = last === undefined ? 'Undated' : `${Math.floor(last / 10)}0s`
    if (groups.at(-1)?.decade === decade) groups.at(-1)!.stays.push(stay)
    else groups.push({ decade, stays: [stay] })
  }
  return groups
}
/** The short account at the top of a building's story. */
export const summaryOf = (id: string) => village.summaries.find((s) => s.building === id)!
/** How many businesses a building has on record, and the first year any of them is dated to. */
export function tally(id: string) {
  const list = occupanciesOf(id)
  const count = new Set(list.map((o) => o.business)).size
  const firsts = list.flatMap((o) => yearsOf(o)?.first ?? [])
  const since = firsts.length ? Math.min(...firsts) : undefined
  return {
    count,
    since,
    text: !count
      ? 'No business on record'
      : `${count} ${count === 1 ? 'business' : 'businesses'}${since ? (count === 1 ? ' on record, ' : ' since ') + since : ''}`,
  }
}
export type Latest = {
  /** True when at least one business was seen here in the present year. */
  current: boolean
  /** The date of the newest sighting among them, or of the newest record when there is none. */
  asOf?: string
  stays: { occupancy: Occupancy; business: Business; asOf: string }[]
}
/**
 * Who is in a building now: every business seen there this year. When there is none, the last one
 * recorded, with its own date, so that an old sighting is never presented as today.
 */
export function latest(id: string): Latest {
  const rows = newestFirst(id)
  const seenRows = rows.flatMap((r) => {
    const span = seen(r.occupancy)
    return span ? [{ ...r, asOf: span.lastDate, last: span.last }] : []
  })
  const now = seenRows.filter((r) => r.last === present)
  const dated = seenRows.length
    ? seenRows
    : rows.flatMap((r) => (yearsOf(r.occupancy) ? [{ ...r, asOf: recordedDates(r.occupancy).at(-1)! }] : []))
  const newest = dated.map((r) => r.asOf).sort().at(-1)
  const stays = (now.length ? now : dated.filter((r) => r.asOf.slice(0, 7) === newest?.slice(0, 7)))
    .map(({ occupancy, business, asOf }) => ({ occupancy, business, asOf }))
    .sort((a, b) => b.asOf.localeCompare(a.asOf))
  return { current: now.length > 0, asOf: stays[0]?.asOf, stays }
}
/** One line for a list row or a card: who is here now, or who was seen in the year shown. */
export function occupantLine(id: string, year = present): { label: string; names: string[] } {
  if (year !== present) {
    const names = tenantsAt(id, year).filter((t) => t.presence === 'definite').map((t) => t.business.name)
    return names.length ? { label: `In ${year}:`, names } : { label: `No dated sighting in ${year}`, names: [] }
  }
  const { current, asOf, stays } = latest(id)
  if (!stays.length) return { label: 'Current business unknown', names: [] }
  const names = stays.map((s) => s.business.name)
  return { label: current ? 'Now:' : `Last recorded ${when(asOf!)}:`, names }
}

/** Photographs of a building taken by a given year, newest first. A later one is never offered. */
export const photographsOf = (id: string, year = present) =>
  village.photographs
    .filter((p) => p.buildings.includes(id) && yearOf(p.date)! <= year)
    .sort((a, b) => b.date.localeCompare(a.date))
export const photographDate = (p: Photograph) => (p.circa ? 'About ' : '') + when(p.date, true)

/** The photographs of one business that may be shown, oldest first. Each falls within its dates. */
export const picturesOf = (o: Occupancy) => village.photographs.filter((p) => o.pictures.includes(p.id))
/** What a link to photographs says: how many, whether they are archival, where, and from when. */
export function pictureLinkText({ assets, dates, undated, repository }: PictureLink) {
  const years = [...new Set(dates.map((d) => (d.length > 4 ? briefly(d) : d)))]
  const many = assets.length > 1
  const span = many && years.length > 1 ? `${yearOf(dates[0])} to ${yearOf(dates.at(-1))}` : years[0]
  // Archival means taken before 2000. A recent street view or news picture is not called that.
  const kind = dates.length && !undated && dates.every((d) => d < '2000') ? 'archival photo' : 'photo'
  return {
    text: `View ${many ? assets.length + ' ' : ''}${kind}${many ? 's' : ''} at ${repository}`,
    date: [span, undated && (span ? 'some undated' : 'undated')].filter(Boolean).join(', '),
  }
}

/** When the present building went up: the recorded construction, or the assessor's year. */
export function built(id: string) {
  const row = changesOf(id).find((c) => c.type.startsWith('construction'))!
  const b = building(id)!
  const assessor = row.type !== 'construction'
  return {
    text: assessor ? `Built about ${when(row.date)}` : `Built ${when(row.date)}`,
    basis: assessor
      ? 'The county assessor’s year built, which is an estimate.'
      : b.countyYear && b.countyYear !== yearOf(b.existence.start)
        ? `The county assessor gives ${b.countyYear}.`
        : '',
    evidence_class: row.evidence_class,
    sources: row.sources,
  }
}
/** The assessor's feature codes in plain words. */
const features: Record<string, string> = {
  'Fountain Large': 'Large fountain',
  'Deck Wood': 'Wood deck',
  'Canopy Gas Pump': 'Gas pump canopy',
  'Wall Cbs': 'Concrete block wall',
  Carport: 'Carport',
}
/** A building's own changes in plain words. Survey and permit paperwork is kept apart. */
export function buildingHistory(id: string) {
  const rows = changesOf(id).map((c) => ({
    ...c,
    when: when(c.date, true),
    text: c.type.startsWith('permit')
      ? `Permit issued: ${c.type.slice(8)}`
      : c.type === 'construction'
        ? 'Construction began, and the building was ready by the later date'
        : c.type === 'construction (assessor year)'
          ? 'Present building built, by the county assessor’s estimate'
          : c.type === 'site feature (assessor)'
            ? `${features[c.text.replace(/ \(HCPA.*/, '')] ?? c.text}, listed by the county assessor`
            : c.type === 'photo coverage'
              ? `Street views exist from ${c.date.split('/').map((d) => when(d)).filter((d, i, all) => all.indexOf(d) === i).join(' to ')}`
              : c.text.replace(/ \((?:NRHP|Burgert)\)/, ''),
  }))
  const main = (c: Change) => c.physical || c.type === 'aerial observation' || c.type === 'photo'
  return { main: rows.filter(main), other: rows.filter((c) => !main(c)) }
}

export type Gap = { from: number; to: number; text: string }
/**
 * Runs of years outside every business's first and last record, since the first building or
 * business here. Presence between two records of one business is not verified, so a year that is
 * not listed is not proven either.
 */
export function gapsOf(id: string): { runs: Gap[]; decades: number[]; since: number } {
  const since = Math.min(startOf(id)?.year ?? present, tally(id).since ?? present)
  const spans = occupanciesOf(id).flatMap((o) => yearsOf(o) ?? [])
  const runs: Gap[] = []
  for (let year = since; year <= present; year++) {
    if (spans.some((s) => s.first <= year && year <= s.last)) continue
    const run = runs.at(-1)
    if (run && run.to === year - 1) run.to = year
    else runs.push({ from: year, to: year, text: '' })
  }
  for (const run of runs) run.text = run.from === run.to ? String(run.from) : `${run.from} to ${run.to}`
  return { runs, decades: village.gaps.find((g) => g.building === id)?.decades ?? [], since }
}
/** Every source cited for a building, its businesses and its changes. */
export const sourcesOf = (id: string) =>
  [
    ...new Set([
      ...changesOf(id).flatMap((c) => c.sources),
      ...occupanciesOf(id).flatMap((o) => [...o.sources, ...o.observations.flatMap((obs) => obs.source ?? [])]),
      ...photographsOf(id).flatMap((p) => p.sources),
      ...summaryOf(id).sources,
    ]),
  ]
    .flatMap((ref) => villageSource(ref) ?? [])
    .sort((a, b) => a.title.localeCompare(b.title))

const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ'’.]/g, '')
    .replace(/\beast\b/g, 'e')
    .replace(/\bboulevard\b/g, 'blvd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
/**
 * Buildings matching a business, an address or a category, in street order. Every business counts,
 * past or present, and the ones that matched are named so the result explains itself.
 */
export function findBuildings(query: string) {
  const q = plain(query)
  return street.flatMap((b) => {
    if (!q) return [{ building: b, matches: [] as string[] }]
    const addresses = [b.address, b.name, titleOf(b), ...otherNames(b.id), ...unitsOf(b.id).map((u) => u.address), ...occupanciesOf(b.id).map((o) => o.address)]
    const matches = [
      ...new Set(
        occupanciesOf(b.id)
          .map((o) => business(o.business)!)
          .filter((item) => [item.name, ...item.alternates, item.category].some((t) => plain(t).includes(q)))
          .map((item) => item.name),
      ),
    ]
    return matches.length || addresses.some((a) => plain(a).includes(q)) ? [{ building: b, matches }] : []
  })
}
