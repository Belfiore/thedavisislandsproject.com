// D. P. Davis and Davis-era houses, compiled from research batch 94xx by
// scripts/compile-dp-davis-houses.mjs. Three tiers of evidence, never mixed:
//   1  documented D. P. Davis or company houses: the only ones ever called "D. P. Davis houses";
//   2  Davis-era houses in the 1989 National Register forms, built by others;
//   3  Davis-era houses whose builder is not yet verified, always labelled exactly so.
import data from './dp-davis-houses-compiled.json'

export type Tier = 1 | 2 | 3
export type Status = 'standing' | 'standing_altered' | 'demolished' | 'demolished_unconfirmed'
export type Licence = { name: string; href: string }
export type HouseMedia = {
  asset_id: string
  building_id: string | null
  year: number
  date_label: string
  title: string
  creator: string
  repository: string
  display_class: 'open' | 'credited_link'
  licence: Licence | null
  credit: string
  archival: boolean
  address_shown: string
  page_url: string
  image_url: string
  /** Whether the picture is of the house itself, or a street scene research tied to it. */
  depicts: 'house' | 'street'
}
export type House = {
  id: string
  slug: string
  tier: Tier
  tier_key: string
  tier_label: string
  dp_davis_documented: boolean
  name: string
  address: string
  address_note: string | null
  address_historic: string
  /** GeoJSON order: [longitude, latitude]. A parcel centroid, not a surveyed building point. */
  point: [number, number]
  precision_m: number
  coordinate_basis: string
  year_built: number
  year_built_basis: string
  architect: string | null
  architect_note: string | null
  builder: string | null
  builder_note: string | null
  style: string | null
  cost: { usd: number | null; source: string | null }
  first_owners: string[]
  status: Status
  demolition: { date: string; year: number; permit: string | null; confirmed: boolean } | null
  nrhp: { nris_id: string | null; listed_on: string | null } | null
  local_landmark: boolean
  davis_home: boolean
  model_home_street: boolean
  summary: string
  conflicts: string[]
  sources: string[]
  media: HouseMedia[]
  hero: string | null
  neighbors: { slug: string; distance_m: number }[]
}
type Tally = {
  total: number
  standing: number
  standing_altered: number
  demolished: number
  demolished_unconfirmed: number
  photographed: number
}
export type Counts = {
  tier1: Tally
  tier2: Tally
  tier3: Tally
  core: Tally & { demolished_since_2015: number; first_loss_year: number }
  davis_homes: { total: number; demolished: number; years: number[]; slugs: string[] }
  local_landmarks: number
}
export type TimelineEvent = {
  id: string
  start: string
  end: string | null
  precision: string
  year: number
  label: string
  title: string
  houses: string[]
  sources: string[]
}
export type Source = {
  id: string
  title: string
  creator: string
  repository: string
  date: string
  identifier: string
  href: string | null
}
export type Conflict = { id: string; title: string; what: string; status: string; sources: string[] }
export type ProgramClaim = {
  id: string
  value: string
  start: string | null
  evidence_class: string
  citation: string
  conflicts: string[]
  sources: string[]
}
type Record = {
  asOf: string
  batch: string
  labels: { [tier: string]: string }
  counts: Counts
  houses: House[]
  timeline: TimelineEvent[]
  programClaims: ProgramClaim[]
  conflicts: Conflict[]
  programConflicts: string[]
  streetMedia: HouseMedia[]
  sources: Source[]
}

export const record = data as unknown as Record
export const houses = record.houses
export const counts = record.counts
export const timeline = record.timeline
export const streetMedia = record.streetMedia
/** The twenty houses with a documented history: Tier 1, then Tier 2, each by the year built. */
export const documented = houses
  .filter((h) => h.tier <= 2)
  .sort((a, b) => a.tier - b.tier || a.year_built - b.year_built || a.id.localeCompare(b.id))
/** The research frontier: Tier 3. Never a D. P. Davis house. */
export const unverified = houses.filter((h) => h.tier === 3)
export const TIER3_LABEL = 'Davis-era house (builder not yet verified)'
export const LAYER_TITLE = 'D.P. Davis and Davis-era houses, 1924-1931'

const bySlug = new Map(houses.map((h) => [h.slug, h]))
export const houseBySlug = (slug: string) => bySlug.get(slug)
const sourceMap = new Map(record.sources.map((s) => [s.id, s]))
export const sourceOf = (id: string) => sourceMap.get(id)
const conflictMap = new Map(record.conflicts.map((c) => [c.id, c]))
export const conflictOf = (id: string) => conflictMap.get(id)
export const programConflicts = record.programConflicts.map((id) => conflictMap.get(id)!)
export const programClaim = (id: string) => record.programClaims.find((c) => c.id === id)

/** The short badge on a card or a pin. Only Tier 1 says "D. P. Davis". */
export function tierBadge(h: Pick<House, 'tier'>) {
  return h.tier === 1 ? 'D. P. Davis house' : h.tier === 2 ? 'Davis-era · National Register' : TIER3_LABEL
}
/** The full evidence label, as research words it. Tier 3 is always the exact unverified label. */
export const tierLabel = (h: House) => (h.tier === 3 ? TIER3_LABEL : h.tier_label)
export const tierClass = (h: Pick<House, 'tier'>) => 'tier' + h.tier

/** The first years the map can show, and the last: research's present is December 2026. */
export const firstYear = 1924
export const lastYear = 2026
export type MapState = 'unbuilt' | 'standing' | 'demolished' | 'demolished_unconfirmed'
/**
 * The house as of the end of a year: not yet built, standing, or gone. Its interval runs from the
 * year it was built (inclusive) to its demolition (exclusive), so in its demolition year it is gone.
 */
export function stateAt(h: House, year: number): MapState {
  if (year < h.year_built) return 'unbuilt'
  if (h.demolition && year >= h.demolition.year)
    return h.demolition.confirmed ? 'demolished' : 'demolished_unconfirmed'
  return 'standing'
}
export const isGone = (h: House) => h.status === 'demolished' || h.status === 'demolished_unconfirmed'

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const fullMonths = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** "2025-08-15" → "August 15, 2025"; "1997" → "1997". */
export function dateText(iso: string, short = false) {
  const m = iso.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/)
  if (!m) return iso
  const month = (short ? months : fullMonths)[+m[2] - 1]
  return m[3] ? `${month} ${+m[3]}, ${m[1]}` : `${month} ${m[1]}`
}
/** "Standing", "Standing, altered", "Demolished 2025", "Demolished about 1997 (unconfirmed)". */
export function statusText(h: House) {
  if (h.status === 'standing') return 'Standing'
  if (h.status === 'standing_altered') return 'Standing, altered'
  if (h.status === 'demolished') return 'Demolished ' + h.demolition!.year
  return `Probably demolished about ${h.demolition!.year} (unconfirmed)`
}
/** The demolition in full: "Demolition permit BDE-25-0444493, issued August 15, 2025". */
export function demolitionText(h: House) {
  const d = h.demolition
  if (!d) return null
  if (!d.confirmed)
    return `Date unconfirmed: the lot was merged into the neighbouring parcel, which has buildings from ${d.year}`
  return `Demolition permit ${d.permit}, issued ${dateText(d.date)}`
}
export const dollars = (usd: number) => '$' + usd.toLocaleString('en-US')
/** "$40,000", or "Cost unrecorded" where no examined source states one. */
export const costText = (h: House) => (h.cost.usd == null ? 'Cost unrecorded' : dollars(h.cost.usd))
export const architectText = (h: House) =>
  h.architect ?? (h.architect_note ? `Unknown (${h.architect_note})` : 'Not yet verified')
export const builderText = (h: House) =>
  h.builder ?? (h.builder_note ? `Unknown (${h.builder_note})` : 'Not yet verified')
/** An architect as a filter value: "Schumacher & Winkler (W. H. Schumacher)" → "Schumacher & Winkler". */
export const architectKey = (h: House) => h.architect?.replace(/\s*\(.*\)$/, '') ?? null
export const decadeOf = (h: House) => Math.floor(h.year_built / 10) * 10 + 's'
export const distanceText = (m: number) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`)

/** The photograph that leads, or none: a house without one leads with its architectural record. */
export const heroOf = (h: House) => h.media.find((m) => m.asset_id === h.hero) ?? null
/** The 3D map, with the house layer on and the house selected. Tier 3 turns its own layer on. */
export const mapHref = (h: Pick<House, 'slug' | 'tier'>) =>
  '/explore?layer=houses' + (h.tier === 3 ? '&tier3=1' : '') + '&house=' + h.slug
export const houseHref = (h: Pick<House, 'slug'>) => '/houses/' + h.slug

// ── The /houses collection filters ──────────────────────────────────────────
export type Filters = { tier: string; status: string; architect: string; decade: string }
export const tierOptions = [
  { value: 'davis', label: 'D. P. Davis houses', tier: 1 },
  { value: 'nrhp', label: 'Davis-era · National Register', tier: 2 },
]
export const statusOptions = [
  { value: 'standing', label: 'Standing' },
  { value: 'demolished', label: 'Demolished' },
]
export const architectOptions = [...new Set(documented.map(architectKey).filter((a): a is string => !!a))]
  .map((a) => ({ value: a, label: a, count: documented.filter((h) => architectKey(h) === a).length }))
  .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
export const decadeOptions = [...new Set(documented.map(decadeOf))].sort().map((d) => ({ value: d, label: d }))
/** The documented houses that pass every filter. Empty filters pass everything. */
export function filterHouses(f: Partial<Filters>, list = documented) {
  return list.filter(
    (h) =>
      (!f.tier || tierOptions.find((t) => t.value === f.tier)?.tier === h.tier) &&
      (!f.status || (f.status === 'demolished' ? isGone(h) : !isGone(h))) &&
      (!f.architect || architectKey(h) === f.architect) &&
      (!f.decade || decadeOf(h) === f.decade),
  )
}
/** Filters from a query string, dropping any value that is not one of the options. */
export function readFilters(get: (key: string) => string | null): Filters {
  const pick = (key: string, options: { value: string }[]) => {
    const v = get(key) ?? ''
    return options.some((o) => o.value === v) ? v : ''
  }
  return {
    tier: pick('tier', tierOptions),
    status: pick('status', statusOptions),
    architect: pick('architect', architectOptions),
    decade: pick('decade', decadeOptions),
  }
}

/**
 * A live Google Street View near the parcel centre, through the free Maps Embed API, with the key
 * from the environment only (as /village does). No key, no embed: the page simply leaves it out.
 * The view opens at the nearest panorama and may not face the house; the caption says so.
 */
export function streetEmbedUrl(h: Pick<House, 'point'>, key = process.env.GOOGLE_EMBED_KEY ?? '') {
  if (!key) return null
  const [lon, lat] = h.point
  const q = new URLSearchParams({ key, location: `${lat},${lon}`, fov: '80', pitch: '5' })
  return 'https://www.google.com/maps/embed/v1/streetview?' + q
}
