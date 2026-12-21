// The neighbourhood directory on the 3D map. The 24 landmarks and the 4 events keep their own pins;
// every other place in the directory is listed beside them and, where research gives it a point and
// its years allow, drawn as a small dot when the map is close. This file says which places those are,
// in which years each is on the map and why not when it is not, and which share one point.
//
// The rule for a year (an interval includes its first year and excludes its last):
// - No sourced point: listed, never drawn.
// - Never built: listed, never drawn.
// - Standing today ("present"): drawn today, and in an earlier year only from its first year on. A
//   place whose first year research does not give as a plain year is not drawn before today.
// - Lost, or not known to stand today: drawn only between its first and last year, when research
//   gives both. Otherwise it is listed with the reason and not drawn.
// - Never where the land of the year is water at its point (island-state.ts), as for the landmarks.
// - The site's own places keep their labels and their own record years (records.ts).
import { directory, searchText, seenIn, type DirectoryEntry } from './directory'
import { fold, inCategory, matches, type CategoryKey } from './directory-filter'
import { present, recordAt } from './records'
import { landAt, placeGroundAt, type LandView } from './island-state'
import { isLost as landmarkLost, matches as landmarkMatches, type CatalogLandmark } from './landmark-catalog'
import type { Point } from '@/atlas/geo'

/** The directory's rows that are places of their own on the map: not a landmark's row, not an event. */
export const morePlaces: DirectoryEntry[] = directory.filter((e) => !e.landmark && e.category !== 'events')

const rowsByLandmark = new Map<string, DirectoryEntry[]>()
for (const e of directory) if (e.landmark) rowsByLandmark.set(e.landmark, [...(rowsByLandmark.get(e.landmark) ?? []), e])
/** The directory rows that describe a landmark (the yacht club has its basin and its clubhouse). */
export const landmarkRows = (slug: string) => rowsByLandmark.get(slug) ?? []

/** The Village landmark is the business district, which the gazetteer lists business by business. */
const fallback: Record<string, CategoryKey> = { 'the-village-east-davis-blvd': 'businesses' }
/** A landmark's categories: those of the directory rows that describe it. A plan never built is left out. */
export function landmarkCategories(slug: string): CategoryKey[] {
  const rows = landmarkRows(slug).filter((r) => r.status !== 'never_built')
  if (rows.length) return [...new Set(rows.map((r) => r.category))]
  return fallback[slug] ? [fallback[slug]] : []
}
/** The other names and addresses of a landmark's rows, folded, so a search for either finds the landmark. */
export const landmarkSearchText = (slug: string) => landmarkRows(slug).map(searchText).join(' ')

export type Seen = { on: boolean; why?: string }
const on: Seen = { on: true }
const undated = 'Its years are not on the timeline yet'

const lands = new Map<number, LandView | null>()
const landOf = (year: number) => {
  if (!lands.has(year)) lands.set(year, landAt(year))
  return lands.get(year)!
}

/** Whether a place is drawn on the map of a year, and if not, why, in a few words. */
export function seenAt(e: DirectoryEntry, year: number): Seen {
  if (!e.point) return { on: false, why: 'No sourced position' }
  if (e.place) return recordAt(e.place, year) ? on : { on: false, why: `No record of it in ${year}` }
  if (e.status === 'never_built') return { on: false, why: 'Never built' }
  const { from, to } = e
  if (from !== undefined && year < from) return { on: false, why: `From ${from}` }
  if (to !== undefined && year >= to) return { on: false, why: e.status === 'lost' ? `Lost by ${to}` : `Until ${to}` }
  const dated = e.status === 'present' ? year >= present || from !== undefined : from !== undefined && to !== undefined
  if (!dated) {
    if (e.status === 'present' || year < present) return { on: false, why: undated }
    return { on: false, why: e.status === 'lost' ? 'Lost' : 'Not known to stand today' }
  }
  if (year < present && placeGroundAt(e.gazetteerId ?? e.id, year, landOf(year)) === 'water') return { on: false, why: `Water on the ${year} map` }
  return on
}

/**
 * The year to open a place in from the list: the year shown when it is on that map; otherwise the
 * year it is best seen in (the directory's rule, also used by the links on /places), or today for a
 * place standing today.
 */
export function openYear(e: DirectoryEntry, year: number) {
  if (seenAt(e, year).on) return year
  const best = seenIn(e)
  if (best !== undefined && seenAt(e, best).on) return best
  if (e.from !== undefined && seenAt(e, e.from).on) return e.from
  return present
}

/** One point on the map, to five decimal places (about a metre). */
export const spotKey = (p: Point) => p[0].toFixed(5) + ',' + p[1].toFixed(5)
export type Spot = { key: string; point: Point; entries: DirectoryEntry[] }

/**
 * The dots of a year: every place on that map, one dot to a point. Places that share a point (most
 * often the businesses research places at one parcel's centre) are one dot that names how many.
 * The site's own places are left out: they keep their own labels.
 */
export function spotsAt(year: number, list: DirectoryEntry[] = morePlaces): Spot[] {
  const byKey = new Map<string, Spot>()
  for (const e of list) {
    if (e.place || !e.point || !seenAt(e, year).on) continue
    const key = spotKey(e.point)
    const spot = byKey.get(key) ?? { key, point: e.point, entries: [] }
    spot.entries.push(e)
    byKey.set(key, spot)
  }
  return [...byKey.values()]
}

/** The directory's search and category, shared by the list and the pins, and a point chosen on the map. */
export type PlaceFilter = { group: string; query: string; spot?: string }

/** Whether a place answers the list's category, search, or the point chosen on the map. */
export function placeWanted(e: DirectoryEntry, f: PlaceFilter) {
  if (f.spot) return !!e.point && spotKey(e.point) === f.spot
  if (f.group === 'events' || f.group === 'memories') return false
  if (f.group !== 'all' && !inCategory(e, f.group as CategoryKey)) return false
  return matches(searchText(e), f.query)
}

/** Whether a folded text answers the search. */
export const textMatches = (text: string, query: string) => matches(fold(text), query)

/**
 * Whether a landmark answers the list. A landmark answers a category when one of the directory rows
 * that describe it does; "Lost places" keeps those demolished (a plan never built beside a standing
 * club does not make the club lost); "Resident Stories" keeps those with a published memory. The
 * search reads the landmark's own names and address and those of its rows.
 */
export function landmarkWanted(l: CatalogLandmark, f: PlaceFilter, memories?: Record<string, { count: number }>) {
  if (f.spot || f.group === 'events') return false
  if (f.group === 'memories') {
    if (!memories?.[l.slug]?.count) return false
  } else if (f.group === 'lost') {
    if (!landmarkLost(l)) return false
  } else if (f.group !== 'all' && !landmarkCategories(l.slug).includes(f.group as CategoryKey)) return false
  return landmarkMatches(l, f.query) || textMatches(landmarkSearchText(l.slug), f.query)
}
