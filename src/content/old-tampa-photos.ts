// Old Tampa Photos Davis Islands index, compiled by scripts/compile-old-tampa-photos.mjs.
// Entries are links. Photographs from oldtampaphotos.com are not copied or hotlinked.
import data from './old-tampa-photos.generated.json'

export type OpenArchivePhoto = {
  asset_id: string
  caption: string
  year: number | null
  credit_line: string
  source_url: string
  rights_status: string
}
export type OtpEntry = {
  id: string
  asset_id: string
  source_id: string
  title: string
  page_url: string
  date_label: string
  kind: 'place' | 'event'
  credit: string
  rights: 'link_only'
  landmark_slugs: string[]
  gazetteer_ids: string[]
  place_slugs: string[]
  building_ids: string[]
  event_ids: string[]
  note: string
  open_archive: OpenArchivePhoto[]
}
export type IslandEvent = {
  id: string
  slug: string
  name: string
  date_label: string
  years: string
  address: string
  point: [number, number]
  precision: string
  description: string
  landmark_slugs: string[]
  otp_ids: string[]
  sources: { id: string; title: string; url: string | null }[]
}
export type ExtraPlace = {
  id: string
  slug: string
  name: string
  aliases: string[]
  kind: string
  category: string
  status: string
  years: string
  address: string
  point: [number, number] | null
  description: string
  otp_ids: string[]
  landmark_slugs: string[]
  sources: { id: string; title: string; url: string | null }[]
}

/**
 * A photograph of an event that the site may show: open-licensed, examined by research, shown from
 * its repository's own preview address and never copied (batch 110xx catalog).
 */
export type EventPhoto = {
  asset_id: string
  event_ids: string[]
  title: string
  creator: string
  /** As cataloged: "1966-05-26". */
  date: string
  repository: string
  identifier: string
  page_url: string
  image_url: string
  source_ids: string[]
  licence: { name: string; href: string }
  credit: string
}

const record = data as unknown as {
  source: { title: string; batch: string; generated_on: string; index_url: string; rights: string } | null
  entries: OtpEntry[]
  events: IslandEvent[]
  extra_places: ExtraPlace[]
  event_media?: EventPhoto[]
}

export const otpSource = record.source
export const otpEntries = record.entries
export const islandEvents = record.events
export const extraPlaces = record.extra_places
export const eventPhotos = record.event_media ?? []
/** The photographs of one event the site may show, in catalog order. */
export const photosOfEvent = (id: string) => eventPhotos.filter((p) => p.event_ids.includes(id))
export const otpLoaded = otpEntries.length > 0

export type LocationKey = {
  landmark?: string
  gazetteerId?: string
  placeSlug?: string
  buildingId?: string
  researchId?: string
  eventId?: string
  extraPlaceId?: string
}

const extraById = new Map(extraPlaces.map((p) => [p.id, p]))

/** Site-side places for index entries whose research mapping left the landmark empty. */
const extraPlaceSlugs: Record<string, string[]> = {
  'otp-02': ['berkeley-preparatory-school-davis-islands-campus', 'biscayne-hotel'],
  'otp-03': ['biscayne-hotel'],
  'otp-11': ['davis-islands-garage'],
  'otp-12': ['davis-island-hardware', 'the-village-east-davis-blvd'],
  'otp-20': ['flora-dora-apartments'],
  'otp-25': ['seddon-channel'],
  'otp-26': ['boulevard-apartments'],
}

/** Index entries associated with a landmark, place, building or event. */
export function entriesFor(key: LocationKey): OtpEntry[] {
  const extra = key.extraPlaceId ? extraById.get(key.extraPlaceId) : undefined
  return otpEntries.filter((e) => {
    if (key.landmark && e.landmark_slugs.includes(key.landmark)) return true
    if (key.gazetteerId && e.gazetteer_ids.includes(key.gazetteerId)) return true
    if (key.placeSlug && e.place_slugs.includes(key.placeSlug)) return true
    if (key.placeSlug && extraPlaceSlugs[e.id]?.includes(key.placeSlug)) return true
    if (key.buildingId && e.building_ids.includes(key.buildingId)) return true
    if (key.researchId && e.building_ids.includes(key.researchId)) return true
    if (key.eventId && e.event_ids.includes(key.eventId)) return true
    if (extra?.otp_ids.includes(e.id)) return true
    return false
  })
}

export const eventBySlug = (slug: string) => islandEvents.find((e) => e.slug === slug)
export const eventsForLandmark = (slug: string) => islandEvents.filter((e) => e.landmark_slugs.includes(slug))
