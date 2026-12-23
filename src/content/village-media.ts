// The Village photographs, compiled from research batch 92xx by scripts/compile-village-media.mjs.
// Rules (ADR-9201): open items show their image with the credit; credited items are shown with full
// credit and a link to their source; Street View is shown live through Google's Embed API and never
// stored; aerials stay dated text rows until per-lot crops are served; FDOT frames are never shown.
import data from './village-media.generated.json'
import { plainCaption, plainDate } from './village-copy'

export type Licence = { name: string; href: string }
export type DisplayClass = 'open' | 'credited_link' | 'streetview_live' | 'aerial_crop_pending' | 'restricted_reference'
export type Category =
  | 'pre_building_aerial'
  | 'aerial'
  | 'construction'
  | 'building_history'
  | 'business_storefront'
  | 'interior'
  | 'streetscape'
  | 'present_day'
  | 'street_view'
  | 'video'
export type StreetViewRef = {
  pano_id: string
  /** Degrees from north, from the camera to the building. Missing where none was computed. */
  heading: number | null
  pitch: number
  fov: number
  /** "2025-12" */
  capture_month: string
  angle?: string
}
export type MediaItem = {
  asset_id: string
  order: number | null
  sort_date: string
  date_label: string
  caption: string
  category: Category
  display_class: DisplayClass
  rights_status: string
  licence: Licence | null
  credit: string
  url: string | null
  image_url: string | null
  occupancy_ids: string[]
  era_occupancy_ids: string[]
  streetview: StreetViewRef | null
}
export type ArchivalMain = {
  type: 'archival_photo'
  asset_id: string
  image_url: string
  url: string
  credit: string
  date_label: string
  caption: string
  rights_status: string
  licence: Licence
}
export type StreetMain = StreetViewRef & { type: 'streetview_live'; asset_id: string; credit: string }
export type BuildingMedia = {
  id: string
  address: string
  display_title: string
  title_name: string
  title_evidence_class: string
  other_names: string[]
  main_photo: ArchivalMain | StreetMain
  streetview_fallback: StreetViewRef & { asset_id: string; credit: string }
  gallery: MediaItem[]
  businesses: Record<string, { business_id: string; depicts: string[]; on_record_at_capture: string[] }>
}
export type VillageMedia = { asOf: string; batch: string; buildings: BuildingMedia[]; streetscape: MediaItem[] }

const compiled = data as unknown as VillageMedia
const captioned = <T extends { caption: string; date_label: string }>(i: T): T => ({
  ...i,
  caption: plainCaption(i.caption),
  date_label: plainDate(i.date_label),
})
/** The compiled media, with each caption in the reader's words (village-copy.ts). */
export const villageMedia: VillageMedia = {
  ...compiled,
  buildings: compiled.buildings.map((b) => ({
    ...b,
    other_names: b.other_names.map((n) => n.replace(' (as recalled)', '')),
    main_photo: b.main_photo.type === 'archival_photo' ? captioned(b.main_photo) : b.main_photo,
    gallery: b.gallery.map(captioned),
  })),
  streetscape: compiled.streetscape.map(captioned),
}
const byBuilding = new Map(villageMedia.buildings.map((b) => [b.id, b]))
export const mediaOf = (id: string) => byBuilding.get(id)
/** "238 E Davis Blvd · Bay Isle Building". Never a bare number. */
export const displayTitle = (id: string) => byBuilding.get(id)?.display_title
export const otherNames = (id: string) => byBuilding.get(id)?.other_names ?? []
export const streetscape = villageMedia.streetscape

const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** "2025-12" reads as "December 2025". */
export function monthLabel(month: string) {
  const [y, m] = month.split('-').map(Number)
  return m ? `${monthNames[m - 1]} ${y}` : String(y)
}
export const streetCaption = (sv: StreetViewRef) => `Google Street View, ${monthLabel(sv.capture_month)}`

/**
 * The Embed API key. It comes only from the environment, set at build time (next.config.ts), and is
 * never committed. An embed key is visible in the page by design: restrict it to the site's
 * addresses in Google Cloud. Without one, a Street View is a link to Google Maps instead.
 */
export const embedKey = process.env.GOOGLE_EMBED_KEY ?? ''
/** The Google Maps Embed API in Street View mode. This API is free; the Static API is never called. */
export function embedUrl(sv: StreetViewRef, key = embedKey) {
  if (!key) return null
  const q = new URLSearchParams({ key, pano: sv.pano_id })
  if (sv.heading != null) q.set('heading', String(sv.heading))
  q.set('pitch', String(sv.pitch))
  q.set('fov', String(sv.fov))
  return 'https://www.google.com/maps/embed/v1/streetview?' + q
}
/** The same view in Google Maps, for a reader without the embed. */
export function panoUrl(sv: StreetViewRef) {
  const q = new URLSearchParams({ api: '1', map_action: 'pano', pano: sv.pano_id })
  if (sv.heading != null) q.set('heading', String(sv.heading))
  q.set('pitch', String(sv.pitch))
  q.set('fov', String(sv.fov))
  return 'https://www.google.com/maps/@?' + q
}

export const categoryLabel: Record<Category, string> = {
  pre_building_aerial: 'Before the building',
  aerial: 'Aerial',
  construction: 'Construction',
  building_history: 'The building',
  business_storefront: 'Storefront',
  interior: 'Inside',
  streetscape: 'Street scene',
  present_day: 'Present day',
  street_view: 'Street View',
  video: 'Video',
}

/** An aerial frame that is not served yet: shown as a dated line of text, never as a picture. */
export const isAerialText = (i: MediaItem) =>
  i.display_class === 'aerial_crop_pending' || i.display_class === 'restricted_reference'
/** True when the item shows a picture from its repository's own address. */
export const showsImage = (i: MediaItem) =>
  (i.display_class === 'open' || i.display_class === 'credited_link') && !!i.image_url
export const isStreet = (i: MediaItem): i is MediaItem & { streetview: StreetViewRef } =>
  i.display_class === 'streetview_live' && !!i.streetview

/** A building's items, oldest first, as research ordered them. */
export const galleryOf = (id: string) => byBuilding.get(id)?.gallery ?? []
const itemsById = (id: string) => new Map(galleryOf(id).map((i) => [i.asset_id, i]))

/** The decade of an item: "1950s", or "Undated". */
export const decadeOf = (i: MediaItem) => (/^\d{4}/.test(i.sort_date) ? i.sort_date.slice(0, 3) + '0s' : 'Undated')
/** Items grouped by decade, oldest first, with undated items last. */
export function byDecade(items: MediaItem[]) {
  const groups = new Map<string, MediaItem[]>()
  for (const i of items) groups.set(decadeOf(i), [...(groups.get(decadeOf(i)) ?? []), i])
  return [...groups].map(([decade, items]) => ({ decade, items }))
}

/** The building's own history: its construction, how it looked, and the aerials of its lot. */
export const historyCategories: Category[] = ['construction', 'building_history', 'pre_building_aerial', 'aerial']
export const historyItems = (id: string) => galleryOf(id).filter((i) => historyCategories.includes(i.category))

/**
 * The pictures of one business: those research ties to it, and the street views taken while it was
 * on record at the address. The second kind never shows that the business is in the picture.
 */
export function businessMedia(buildingId: string, occupancy: string) {
  const entry = byBuilding.get(buildingId)?.businesses[occupancy]
  const items = itemsById(buildingId)
  const pick = (ids: string[] = []) => ids.flatMap((id) => items.get(id) ?? [])
  return { depicts: pick(entry?.depicts), atCapture: pick(entry?.on_record_at_capture) }
}
/** A date that starts a line or a chip: "about 1973" reads "About 1973". */
export const dateLead = (label: string) => label.charAt(0).toUpperCase() + label.slice(1)
/** The month or year an item was taken, in words: "December 2025", "about 1973". */
export const takenText = (i: MediaItem) => (i.streetview ? monthLabel(i.streetview.capture_month) : i.date_label)
/** "The address in December 2025". Never "photo of" the business. */
export const atCaptureText = (i: MediaItem) => `The address in ${takenText(i)}`

/**
 * The picture on a list card, where an embed per card would be too heavy: the main photo when it is
 * archival, else the first open photograph in the gallery, else none (the card offers the street).
 */
export function cardPhoto(id: string): { image: string; href: string; credit: string; licence: Licence | null; date: string; caption: string; asset_id: string } | null {
  const b = byBuilding.get(id)
  if (!b) return null
  const main = b.main_photo
  if (main.type === 'archival_photo')
    return { image: main.image_url, href: main.url, credit: main.credit, licence: main.licence, date: main.date_label, caption: main.caption, asset_id: main.asset_id }
  const open = b.gallery.find((i) => i.display_class === 'open' && i.image_url)
  return open
    ? { image: open.image_url!, href: open.url ?? '', credit: open.credit, licence: open.licence, date: open.date_label, caption: open.caption, asset_id: open.asset_id }
    : null
}
/** The Street View a card or page offers: the main photo's, or the building's fallback view. */
export const streetOf = (id: string): StreetViewRef | undefined => {
  const b = byBuilding.get(id)
  if (!b) return undefined
  return b.main_photo.type === 'streetview_live' ? b.main_photo : b.streetview_fallback
}
