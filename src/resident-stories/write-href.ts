// Where to write a story about a record: the editor with that record chosen, and the page the
// writer came from. No data imports, so any client component can use it without pulling in the
// site's catalogs.
import type { LinkRef } from './types'

export const WRITE_PARAM: Record<LinkRef['entity_type'], string> = {
  place: 'place',
  building: 'building',
  business: 'business',
  event: 'event',
  island_story: 'story',
}

export function writeHref(r: LinkRef, from?: string): string {
  const q = new URLSearchParams({ [WRITE_PARAM[r.entity_type]]: r.entity_id })
  if (from) q.set('from', from)
  return '/stories/write?' + q
}
