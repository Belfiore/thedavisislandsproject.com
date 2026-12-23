// The neighbourhood directory behind /places: the research gazetteer (batch 100xx, compiled by
// scripts/compile-gazetteer.mjs) merged with the site's own place records in records.ts.
//
// - A gazetteer entry that describes one of the site's places (the same research record) is merged
//   into it: the site's id, slug and map record are kept, the gazetteer adds years, status, its
//   description and sources. Nothing else is deduplicated, so two businesses in one building stay two.
// - Slugs come from research's names. The names, years, addresses and descriptions shown are
//   research's, put in plain words by place-copy.ts. Sources are research's.
// - A place without a sourced coordinate is listed with no map link.
import gazetteer from './gazetteer.generated.json'
import { extraPlaces, islandEvents } from './old-tampa-photos'
import { catalog, exploreHref, isLost } from './landmark-catalog'
import { standingYear } from './island-state'
import { mapUrl, places, present, type Place } from './records'
import { inPlainWords } from './place-copy'
import type { Point } from '@/atlas/geo'
import { categoryLabel, fold, type CategoryKey, type Status } from './directory-filter'
export {
  categories,
  categoryLabel,
  chipCounts,
  inCategory,
  inStatus,
  isLost,
  matches,
  type CategoryKey,
  type Status,
  type StatusFilter,
} from './directory-filter'

export type Source = { id: string; title: string; url: string | null }
export type GazetteerRecord = {
  id: string
  record_id: string | null
  record_refs: string[]
  name: string
  alternate_names: string[]
  kind: string | null
  category: string
  status: string
  lost_note: string | null
  years: string | null
  /** The gazetteer's first and last year, when it gives them as plain years. */
  year_start?: number | null
  year_end?: number | null
  address: string | null
  point: number[] | null
  precision: string
  description: string | null
  evidence_classes: string[]
  sources: Source[]
  notes: string | null
}

export type DirectoryEntry = {
  /** The site's P-id for its own places, otherwise the gazetteer's `gaz-NNN`. */
  id: string
  slug: string
  name: string
  /** Other attested names. */
  aliases: string[]
  kind?: string
  category: Exclude<CategoryKey, 'lost'>
  status: Status
  lostNote?: string
  years?: string
  /** Research's own words for the years, when `years` is reworded for the page (place-copy.ts). */
  recorded?: string
  /** Research's own name and address, so a search still finds what the page no longer prints. */
  found?: string
  /** The first year and the year it ended (exclusive), when research gives them as plain years. */
  from?: number
  to?: number
  address?: string
  /** [longitude, latitude], WGS84, only when research cites one. */
  point?: Point
  precision?: string
  description?: string
  /** Research's evidence classes for the claims behind the entry. Empty: it restates a catalog record. */
  evidence: string[]
  sources: Source[]
  notes?: string
  /** The research record it describes. */
  researchId?: string
  /** The site's own place record, when this is one. */
  place?: Place
  /** The landmark on the 3D map it is, when it is one. */
  landmark?: string
  /** The gazetteer entry merged into it. */
  gazetteerId?: string
}

const raw = (gazetteer as { records: GazetteerRecord[] }).records
/** Whether the research gazetteer was in the checkout this site was built from. */
export const gazetteerLoaded = raw.length > 0

// The site's five places, before the gazetteer is merged in.
const siteCategory: Record<string, Exclude<CategoryKey, 'lost'>> = {
  P001: 'sports',
  P002: 'businesses',
  P003: 'aviation',
  P004: 'businesses',
  P005: 'businesses',
}
const landmarkByResearchId = new Map(catalog.map((l) => [l.id, l.slug]))

export const slugify = (name: string) =>
  name
    .replace(/\s*\([^)]*\)\s*$/, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** The gazetteer entry that describes one of the site's places: the same research record. */
const describes = (r: GazetteerRecord, p: Place) =>
  !!p.researchId && (r.record_id === p.researchId || (r.record_refs.includes(p.researchId) && !!r.record_id?.startsWith('plc-')))

/** The site's places with the gazetteer merged in, deduplicated by research record, A to Z. */
export function buildDirectory(raw: GazetteerRecord[]): DirectoryEntry[] {
  const used = new Set<string>()
  const entries: DirectoryEntry[] = []
  const merged = new Set<string>()
  for (const p of places) {
    const r = raw.find((r) => !merged.has(r.id) && describes(r, p))
    if (r) merged.add(r.id)
    used.add(p.slug)
    entries.push({
      id: p.id,
      slug: p.slug,
      name: p.name,
      aliases: [...new Set([...(p.aliases ?? []), ...(r?.alternate_names ?? [])])],
      kind: p.kind,
      category: (r?.category as DirectoryEntry['category']) ?? siteCategory[p.id],
      status: (r?.status as Status) ?? 'present',
      lostNote: r?.lost_note ?? undefined,
      years: r?.years ?? undefined,
      from: r?.year_start ?? undefined,
      to: r?.year_end ?? undefined,
      address: p.address,
      point: p.point,
      precision: r?.precision,
      description: r?.description ?? undefined,
      evidence: r?.evidence_classes ?? [],
      sources: r?.sources ?? [],
      notes: r?.notes ?? undefined,
      researchId: p.researchId,
      place: p,
      landmark: r?.record_refs.map((id) => landmarkByResearchId.get(id)).find(Boolean),
      gazetteerId: r?.id,
    })
  }
  for (const r of raw) {
    if (merged.has(r.id)) continue
    let slug = slugify(r.name) || r.id
    if (used.has(slug)) slug = slug + '-' + r.id.replace(/^gaz-/, '')
    used.add(slug)
    entries.push({
      id: r.id,
      slug,
      name: r.name,
      aliases: r.alternate_names,
      kind: r.kind ?? undefined,
      category: r.category as DirectoryEntry['category'],
      status: r.status as Status,
      lostNote: r.lost_note ?? undefined,
      years: r.years ?? undefined,
      from: r.year_start ?? undefined,
      to: r.year_end ?? undefined,
      address: r.address ?? undefined,
      point: r.point ? [r.point[0], r.point[1]] : undefined,
      precision: r.precision,
      description: r.description ?? undefined,
      evidence: r.evidence_classes,
      sources: r.sources,
      notes: r.notes ?? undefined,
      researchId: r.record_id ?? undefined,
      landmark: r.record_refs.map((id) => landmarkByResearchId.get(id)).find(Boolean),
      gazetteerId: r.id,
    })
  }
  return entries.sort((a, b) => sortName(a.name).localeCompare(sortName(b.name)))
}
/** Sorted ignoring a leading "The" or "A". */
const sortName = (name: string) => name.replace(/^(The|A) /i, '').toLowerCase()

/** Historical events and extra places from the Old Tampa Photos pass, as directory rows. */
function eventEntries(): DirectoryEntry[] {
  return islandEvents.map((e) => ({
    id: e.id,
    slug: e.slug,
    name: e.name,
    aliases: [],
    kind: 'event',
    category: 'events' as const,
    status: 'present' as const,
    years: e.years,
    address: e.address,
    point: e.point,
    precision: e.precision,
    description: e.description,
    evidence: ['unverified_assertion'],
    sources: e.sources,
    researchId: e.id,
  }))
}
function extraPlaceEntries(): DirectoryEntry[] {
  return extraPlaces.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    aliases: p.aliases,
    kind: p.kind,
    category: p.category as DirectoryEntry['category'],
    status: p.status as Status,
    years: p.years,
    address: p.address,
    point: p.point ?? undefined,
    description: p.description,
    evidence: ['unverified_assertion'],
    sources: p.sources,
    researchId: p.id,
    landmark: p.landmark_slugs[0],
  }))
}

/** Every place, A to Z, in the site's own words (place-copy.ts). */
export const directory: DirectoryEntry[] = [...buildDirectory(raw), ...eventEntries(), ...extraPlaceEntries()]
  .map(inPlainWords)
  .sort((a, b) => sortName(a.name).localeCompare(sortName(b.name)))
export const entryBySlug = (slug: string) => directory.find((e) => e.slug === slug)

/** The text a search looks in: the name, other names and the address. */
export const searchText = (e: DirectoryEntry) => fold([e.name, ...e.aliases, e.address ?? '', e.found ?? ''].join(' '))

/**
 * The year an entry is best seen in on the map: an event in its own year, and a lost place, whose
 * dates give both ends, in the last year it stood on land drawn from a map of that time. Otherwise
 * today.
 */
export function seenIn(e: DirectoryEntry): number | undefined {
  if (e.landmark) {
    const l = catalog.find((x) => x.slug === e.landmark)
    return l && isLost(l) ? (standingYear(l) ?? undefined) : undefined
  }
  const years = (e.recorded ?? e.years ?? '').match(/\b(?:1[89]\d\d|20\d\d)\b/g)?.map(Number) ?? []
  if (e.category === 'events') return years[0]
  // Only plain spans: a note with more dates (moves, renamings) is read by a person, not guessed at.
  if (e.status !== 'lost' || years.length !== 2 || years[1] <= years[0]) return undefined
  return standingYear({ year_built: years[0], year_demolished: years[1] }) ?? undefined
}
const inYear = (y: number | undefined) => (y && y < present ? '&year=' + y : '')

/** The 3D map with this place selected, in the year it is best seen: its landmark story, its place record, or its point. */
export function mapHref(e: DirectoryEntry) {
  const year = seenIn(e)
  if (e.category === 'events') return e.point ? '/explore?place=' + e.slug + inYear(year) : undefined
  if (e.landmark) return exploreHref(e.landmark, year)
  if (e.place) return mapUrl(e.place)
  return e.point ? '/explore?place=' + e.slug + inYear(year) : undefined
}

/**
 * A directory place that is not one of the site's own, as the map's place record: selected on
 * /explore by `?place=<slug>`, it is flown to and named in the side panel.
 */
export function spotPlace(slug: string): Place | undefined {
  const e = entryBySlug(slug)
  if (!e || e.place || !e.point) return undefined
  return {
    id: e.id,
    slug: e.slug,
    name: e.name,
    kind: e.kind ? e.kind[0].toUpperCase() + e.kind.slice(1) : categoryLabel(e.category),
    address: e.address ?? '',
    point: e.point,
    aliases: e.aliases,
    researchId: e.researchId,
    gap: e.description ?? '',
    sections: [],
    // An event's record holds from the year it happened, so it opens on the map of that year or later.
    // Another place's holds from the first year research gives for it, so a lost place opens in the
    // years it stood; with no first year it opens on today's map only.
    since: e.category === 'events' ? seenIn(e) : e.from,
  }
}

/**
 * How the sources behind an entry were checked, in one plain sentence for its View sources list.
 * Nothing on the page itself grades a place.
 */
export function checkedNote(e: Pick<DirectoryEntry, 'evidence'>) {
  if (e.evidence.includes('verified_primary_fact')) return 'Checked against an original record.'
  if (e.evidence.includes('corroborated_fact')) return 'More than one independent source agrees.'
  if (e.evidence.length) return 'These sources have not been checked against an original record.'
  return undefined
}
/** Said only of a place that is gone or was never built. */
export const statusWords: Partial<Record<Status, string>> = {
  lost: 'Lost',
  never_built: 'Never built',
}
export const precisionWords: Record<string, string> = {
  parcel_centroid: 'the middle of the lot',
  basin_centroid: 'the middle of the basin',
  block_approximate: 'the block it stood on',
  bridge_midpoint: 'the middle of the bridge',
  faa_arp: 'the airport’s official reference point',
  osm_node: 'the point given by OpenStreetMap',
  osm_feature_centroid: 'the middle of the area OpenStreetMap shows',
  gnis_point: 'the point given by the U.S. Geological Survey',
}
