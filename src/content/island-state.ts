// The state of Davis Islands in a chosen year: which land is drawn and how sure it is, which bridges
// stand, which landmarks stand and on what ground, and the dated statements behind it all.
//
// The outlines live in data/geography/land-states.geojson (compiled by scripts/compile-geography.mjs);
// this module only reads their dates and provenance, so a new outline added there is picked up
// without touching the code. The rules:
//
// - A year is shown as it stood at the end of that year, 31 December. Intervals include their start
//   and exclude their end; a date of '1934-06' starts on 1 June 1934.
// - A dated outline is "observed" for the dates its source depicts, then "carried" until the next
//   record, and labelled as carried. Nothing is ever carried back: a later outline is never drawn
//   for an earlier year.
// - Where no outline exists for a stretch of years, a transition (the dredging) or an inferred
//   outline covers it, labelled as such.
import data from './geography.generated.json'
import { catalog, stateAt as landmarkShown, type CatalogLandmark, type Shown } from './landmark-catalog'
import { present, release } from './records'
import { lotYears } from './buildout'

export type EvidenceClass = 'verified_primary_fact' | 'corroborated_fact' | 'interpretation' | 'estimate' | 'unverified_assertion'
export type Role = 'land' | 'plan' | 'transition' | 'inferred' | 'zone' | 'change' | 'bridge'
export type GeoFeature = {
  id: string
  role: Role
  title: string
  short_source?: string
  start: string | null
  end: string | null
  stop?: number
  map_date?: string
  depicted_basis?: string
  source_url?: string
  source_refs?: string[]
  research_features?: string[]
  claims?: string[]
  positional_uncertainty_m?: number
  positional_uncertainty_note?: string
  shoreline_definition?: string
  evidence_class: EvidenceClass
  geometry_class: string
  method: string
  note?: string
  area_acres?: number
  made_acres?: number
  natural_acres?: number
  kind?: 'gained' | 'lost'
  from?: string
  to?: string
  ghost?: string
  plan?: string
  making?: string
  start_precision?: string
  end_precision?: string | null
  date_note?: string
  pieces: { centre: [number, number]; area_acres: number; name?: string }[]
}
export type GeoClaim = {
  id: string
  value: string
  start: string | null
  end: string | null
  precision: string | null
  evidence_class: EvidenceClass
  source_refs: string[]
}
export type GeoSource = { id: string; title: string; date: string; creator: string; href: string; rights: string; note: string }
type Ground = 'in' | 'edge' | 'out'

const record = data as unknown as {
  features: GeoFeature[]
  landmarkGround: Record<string, Record<string, Ground>>
  eventGround?: Record<string, Record<string, Ground>>
  placeGround?: Record<string, Record<string, Ground>>
  claims: GeoClaim[]
  sources: GeoSource[]
  maps: { id: string; title: string; date: string; href: string; scale: string; traced: boolean; start: string | null; end: string | null }[]
}
export const geoFeatures = record.features
export const geoClaims = record.claims
export const geoSources = record.sources
export const geoMaps = record.maps
const byId = new Map(geoFeatures.map((f) => [f.id, f]))
export const geoFeature = (id: string) => {
  const f = byId.get(id)
  if (!f) throw new Error('Missing geography feature ' + id)
  return f
}
export const geoClaim = (id: string) => {
  const c = geoClaims.find((x) => x.id === id)
  if (!c) throw new Error('Missing geography claim ' + id)
  return c
}
export const geoSource = (id: string) => geoSources.find((s) => s.id === id)

/** The instant a date string starts, in milliseconds: '1934-06' is 1 June 1934. */
export function startOf(date: string) {
  const [y, m = '01', d = '01'] = date.split('-')
  return Date.UTC(+y, +m - 1, +d)
}
const yearOf = (date: string) => +date.slice(0, 4)
/** The moment a year is shown at: the last day of the year. */
export const shownAt = (year: number) => Date.UTC(year, 11, 31)
const covers = (f: Pick<GeoFeature, 'start' | 'end'>, t: number) =>
  f.start !== null && startOf(f.start) <= t && (f.end === null || t < startOf(f.end))

const of = (role: Role) => geoFeatures.filter((f) => f.role === role)
const outlines = of('land').sort((a, b) => startOf(a.start!) - startOf(b.start!))
/** The first year the atlas can show: the first dated outline. */
export const firstYear = outlines[0].stop ?? yearOf(outlines[0].start!)
export const lastYear = present
/** The year a dated outline is known by on the timeline: the chart or map year, or its first depicted year. */
export const outlineYear = (f: GeoFeature) => f.stop ?? yearOf(f.start!)

export type LandStatus = 'observed' | 'carried' | 'dredging' | 'inferred' | 'today'
export type LandView = {
  status: LandStatus
  /** The outline drawn as land. During the dredging, the natural islands, drawn muted. */
  solid: GeoFeature
  /** The planned outline, drawn dashed, while the islands were being made. */
  plan: GeoFeature | null
  /** Land being made in this year, drawn hatched. */
  making: GeoFeature[]
  /** Land a later map shows changed, drawn hatched while an outline is carried. */
  changes: GeoFeature[]
  /** The next record of the land, when the shown outline is carried or inferred. */
  next: GeoFeature | null
  /** The transition (the dredging) this year falls in. */
  transition: GeoFeature | null
  acres: number
  madeAcres: number | null
  uncertainty: number
}

/** The land of Davis Islands at the end of a year, or null before the first chart. */
export function landAt(year: number): LandView | null {
  const t = shownAt(year)
  const zones = of('zone').filter((z) => covers(z, t))
  const observed = outlines.filter((f) => covers(f, t)).at(-1)
  const transition = of('transition').find((f) => covers(f, t)) ?? null
  const inferred = of('inferred').find((f) => covers(f, t))
  // The next record of any kind that starts after this moment.
  const after = [...outlines, ...of('transition'), ...of('inferred')]
    .filter((f) => startOf(f.start!) > t)
    .sort((a, b) => startOf(a.start!) - startOf(b.start!))
  const next = after[0] ?? null
  const base = (solid: GeoFeature, status: LandStatus): LandView => ({
    status,
    solid,
    plan: null,
    making: zones,
    changes: [],
    next: null,
    transition: null,
    acres: solid.area_acres ?? 0,
    madeAcres: solid.made_acres ?? null,
    uncertainty: solid.positional_uncertainty_m ?? 0,
  })
  if (observed) return base(observed, observed.end === null ? 'today' : 'observed')
  if (transition) {
    const making = geoFeature(transition.making!)
    return {
      ...base(geoFeature(transition.ghost!), 'dredging'),
      plan: geoFeature(transition.plan!),
      making: [making, ...zones],
      next,
      transition,
      madeAcres: null,
    }
  }
  if (inferred) return { ...base(inferred, 'inferred'), next }
  const carried = outlines.filter((f) => startOf(f.start!) <= t).at(-1)
  if (!carried) return null
  return {
    ...base(carried, 'carried'),
    next,
    changes: next ? of('change').filter((c) => c.from === carried.id && c.to === next.id) : [],
  }
}

export type BridgeView = { bridge: GeoFeature; opened: boolean }
/** Bridges standing at the end of the year; `opened` marks one that opened during it. */
export function bridgesAt(year: number): BridgeView[] {
  const t = shownAt(year)
  return of('bridge')
    .filter((b) => covers(b, t))
    .map((bridge) => ({ bridge, opened: yearOf(bridge.start!) === year }))
}
/** Bridges that closed or were replaced during the year. */
export const bridgesEndedIn = (year: number) => of('bridge').filter((b) => b.end !== null && yearOf(b.end) === year)

export type LandmarkGround = 'land' | 'making' | 'water' | 'water-sited'
export type LandmarkView = { landmark: CatalogLandmark; shown: Shown; ground: LandmarkGround; changed: boolean }
/**
 * Every catalogued landmark in a year, with the ground under it. A landmark whose point lies in the
 * water today (a basin, the bridges, a club's parcel centre over its moorings) is water-sited and is
 * not tested. Any other landmark standing where the year's land is water is a conflict to report,
 * never a building drawn in the bay.
 */
export function landmarksAt(year: number, land = landAt(year)): LandmarkView[] {
  return catalog.map((landmark) => {
    const shown = landmarkShown(landmark, year)
    const table = record.landmarkGround[landmark.slug] ?? {}
    let ground: LandmarkGround = 'land'
    if (table['land-2026'] === 'out') ground = 'water-sited'
    else if (land) {
      const onSolid = table[land.solid.id] !== 'out' && land.status !== 'dredging'
      const onMaking = land.making.some((m) => table[m.id] === 'in' || table[m.id] === 'edge')
      ground = onSolid ? 'land' : onMaking ? 'making' : 'water'
    }
    const changed = landmark.year_built === year || landmark.year_demolished === year
    return { landmark, shown, ground, changed }
  })
}

/**
 * The ground under an event's point in a year, read as a landmark's is. An event is shown only from
 * its own year, and never where the land of the year is water.
 */
export function eventGroundAt(slug: string, year: number, land = landAt(year)): LandmarkGround {
  const table = record.eventGround?.[slug] ?? {}
  if (table['land-2026'] === 'out') return 'water-sited'
  if (!land) return 'water'
  const onSolid = table[land.solid.id] !== 'out' && land.status !== 'dredging'
  const onMaking = land.making.some((m) => table[m.id] === 'in' || table[m.id] === 'edge')
  return onSolid ? 'land' : onMaking ? 'making' : 'water'
}

/**
 * The ground under a directory place's point in a year (by its gazetteer id), read as a landmark's
 * is, so a place dot is never drawn where the land of the year is water.
 */
export function placeGroundAt(id: string, year: number, land = landAt(year)): LandmarkGround {
  const table = record.placeGround?.[id] ?? {}
  if (table['land-2026'] === 'out') return 'water-sited'
  if (!land) return 'water'
  const onSolid = table[land.solid.id] !== 'out' && land.status !== 'dredging'
  const onMaking = land.making.some((m) => table[m.id] === 'in' || table[m.id] === 'edge')
  return onSolid ? 'land' : onMaking ? 'making' : 'water'
}

/** Dated statements the year panel quotes for a year: those dated within it. */
export const claimsIn = (year: number) =>
  geoClaims.filter((c) => c.start !== null && yearOf(c.start) === year && c.precision !== 'range')

/** Years worth stopping at on the timeline: every dated outline, transition, bridge, lot reading and period record. */
export const documentedYears: number[] = [
  ...new Set([
    ...outlines.map(outlineYear),
    ...of('transition').map((f) => yearOf(f.start!)),
    ...of('inferred').map((f) => yearOf(f.start!)),
    ...of('zone').map((f) => yearOf(f.start!)),
    ...of('bridge').map((f) => yearOf(f.start!)),
    ...release.past,
    ...lotYears,
    present,
  ]),
]
  .filter((y) => y >= firstYear && y <= lastYear)
  .sort((a, b) => a - b)
export const previousDocumented = (year: number) => documentedYears.filter((y) => y < year).at(-1) ?? null
export const nextDocumented = (year: number) => documentedYears.find((y) => y > year) ?? null

/**
 * The year to show a lost landmark in: the last year it stood whose land was drawn from a dated map
 * of that time, so it stands on observed ground; failing that, the end of the year it was built.
 */
export function standingYear(l: Pick<CatalogLandmark, 'year_built' | 'year_demolished'>): number | null {
  if (l.year_built === null) return null
  const end = l.year_demolished ?? present
  const mapped = documentedYears.filter((y) => y >= l.year_built! && y < end && landAt(y)?.status === 'observed')
  return mapped.at(-1) ?? l.year_built
}

export const clampYear = (year: number) => Math.min(lastYear, Math.max(firstYear, Math.round(year)))

/** How the land of a year is labelled, in a short phrase. */
export function landLabel(land: LandView): string {
  const f = land.solid
  switch (land.status) {
    case 'today':
      return 'Today’s shoreline'
    case 'observed': {
      const from = yearOf(f.start!)
      const to = yearOf(f.end!) - 1
      const span = to > from ? `${from} to ${to}` : String(from)
      return f.map_date && f.map_date !== String(to) ? `Mapped ${span} (map of ${f.map_date})` : `Mapped ${span}`
    }
    case 'carried':
      return `Last mapped ${outlineYear(f)}`
    case 'dredging':
      return 'Being dredged and filled'
    case 'inferred':
      return 'Inferred from the 1942 map and the 1927 plan'
  }
}

/** Everything the year panel and the renderer need for one year. */
export function islandState(year: number) {
  const y = clampYear(year)
  const land = landAt(y)
  return {
    year: y,
    land,
    bridges: bridgesAt(y),
    bridgesEnded: bridgesEndedIn(y),
    landmarks: landmarksAt(y, land),
    claims: claimsIn(y),
    previous: previousDocumented(y),
    next: nextDocumented(y),
  }
}
export type IslandState = ReturnType<typeof islandState>
