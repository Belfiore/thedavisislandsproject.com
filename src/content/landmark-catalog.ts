// The 24 Davis Islands landmarks of research batch 95xx, compiled by
// scripts/compile-landmark-catalog.mjs. This module carries what a pin, a directory row or a card
// needs. A landmark's story, highlights, photographs and sources arrive with the drawer
// (src/content/landmark-stories.ts). The five waterfront landmarks are the same records as
// src/content/landmarks.ts, joined by `waterfront`, and fly to the views of src/atlas/landmarks.ts.
import data from './landmark-index.generated.json'
import { eraLabel, pinSummary } from './landmark-copy'
import { places, present, type Place } from './records'
import { preset, type LandmarkId, type Preset } from '@/atlas/landmarks'

export type LandmarkStatus = 'standing' | 'transformed' | 'demolished'
export type LandmarkGroup = 'lost' | 'hotels' | 'social' | 'waterfront' | 'civic'
export type Nearby = { slug: string; name: string; short_label: string; status: LandmarkStatus; distance_m: number; distance_mi: number }
export type Cover = { asset_id: string; thumb_url: string; image_url: string; caption: string; year: number; credit_line: string; source_url: string }
/** A view to fly to: the ground point at its middle, the metres it holds, and where it looks from. */
export type LandmarkView = Pick<Preset, 'at' | 'span' | 'bearing' | 'tilt'>
export type CatalogLandmark = {
  id: string
  slug: string
  name: string
  short_label: string
  category: string
  group: LandmarkGroup
  status: LandmarkStatus
  year_built: number | null
  year_demolished: number | null
  era_label: string
  address: string
  /** [longitude, latitude], WGS84. */
  point: [number, number]
  precision: string
  /** Metres east and south of the scene origin. */
  scene: { east: number; south: number }
  view: { preset: LandmarkId } | LandmarkView
  /** The waterfront landmark of PR #29 this record is, if it is one. */
  waterfront: LandmarkId | null
  hero_featured: boolean
  pin_summary: string
  cover: Cover | null
  media_count: number
  buildings: string[]
  nearest: Nearby[]
}
const record = data as unknown as {
  asOf: string
  batch: string
  counts: { total: number; hero_featured: number; standing: number; transformed: number; demolished: number }
  landmarks: CatalogLandmark[]
}
/** The landmarks, with their era and short summary in the site's own words (landmark-copy.ts). */
export const catalog = record.landmarks.map((l) => ({
  ...l,
  era_label: eraLabel(l),
  pin_summary: pinSummary(l),
}))
export const catalogCounts = record.counts
export const catalogAsOf = record.asOf

const bySlug = new Map(catalog.map((l) => [l.slug, l]))
const byWaterfront = new Map(catalog.flatMap((l) => (l.waterfront ? [[l.waterfront, l] as const] : [])))
/**
 * The landmark a `?landmark=` value names: its slug, or, for links made before the catalog, the
 * short id of a waterfront landmark (`tgh`, `airport`).
 */
export const landmarkBySlug = (slug: string | null | undefined) => (slug ? (bySlug.get(slug) ?? byWaterfront.get(slug as LandmarkId)) : undefined)
export const catalogOfWaterfront = (id: LandmarkId) => byWaterfront.get(id)!

/** The address that opens a landmark on the 3D map. */
export const exploreHref = (slug: string, year?: number) => '/explore?landmark=' + slug + (year && year !== present ? '&year=' + year : '')

/** The view a landmark is flown to: the hand-set view of a waterfront landmark, or its computed framing. */
export function viewOf(l: CatalogLandmark): LandmarkView {
  return 'preset' in l.view ? preset(l.view.preset)! : l.view
}

export type Shown = 'unbuilt' | 'standing' | 'lost'
/**
 * What stands in a year. Intervals are inclusive of the building year and exclusive of the
 * demolition year. A landmark with no known opening year is shown today only.
 */
export function stateAt(l: CatalogLandmark, year: number): Shown {
  if (l.year_built === null) return year >= present ? 'standing' : 'unbuilt'
  if (year < l.year_built) return 'unbuilt'
  if (l.year_demolished !== null && year >= l.year_demolished) return 'lost'
  return 'standing'
}
export const isLost = (l: Pick<CatalogLandmark, 'status'>) => l.status === 'demolished'
/** "Standing", "Transformed" or "Lost · Demolished 1967". */
export const statusLabel = (l: Pick<CatalogLandmark, 'status' | 'year_demolished'>) =>
  l.status === 'demolished' ? `Lost · Demolished ${l.year_demolished}` : l.status === 'transformed' ? 'Transformed' : 'Standing'
/** "1925–67" for a lost landmark. */
export const lifespan = (l: CatalogLandmark) =>
  l.year_built && l.year_demolished ? `${l.year_built}–${String(l.year_demolished).slice(2)}` : ''

export const groups: { id: LandmarkGroup | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'lost', label: 'Lost Landmarks' },
  { id: 'hotels', label: 'Hotels & Apts' },
  { id: 'social', label: 'Social & Village' },
  { id: 'waterfront', label: 'Waterfront & Aviation' },
  { id: 'civic', label: 'Parks & Civic' },
]
export const inGroup = (l: CatalogLandmark, group: string) => group === 'all' || l.group === group

/**
 * How readily a pin's label is shown on the island-wide map: 1 for the few anchors that orient a
 * reader, 2 for the featured landmarks once the map is a little closer, 3 for the rest up close.
 */
const anchors = new Set(['tampa-general-hospital', 'the-village-east-davis-blvd', 'peter-o-knight-airport', 'davis-islands-coliseum', 'davis-island-yacht-club'])
export const rankOf = (l: CatalogLandmark) => (anchors.has(l.slug) ? 1 : l.hero_featured ? 2 : 3)

/** Matches a search on the name, short label, address and era, ignoring case and accents. */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
/** Whether every word of a search is in a text, ignoring case and accents. */
export function matchesText(text: string, query: string) {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const folded = fold(text)
  return words.every((w) => folded.includes(w))
}
export const matches = (l: CatalogLandmark, query: string) =>
  matchesText([l.name, l.short_label, l.address, l.era_label, l.pin_summary].join(' '), query)

/** The site's own place record for a landmark, where one stands for the same building. */
export const placeOf = (l: CatalogLandmark): Place | undefined => places.find((p) => p.researchId && l.buildings.includes(p.researchId))
