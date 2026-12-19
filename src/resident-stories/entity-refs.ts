// Which story links belong to which page. Pure and safe in the browser: the map, the Village and
// the server pages all use these, so a memory shows in the same places everywhere.
//
// The rules, so a story is never shown as being about something it is not:
// - A place page shows stories linked to that directory entry, by its link id or by any id it
//   has carried (its gazetteer id, the site's P-id, its research record), so a link survives a
//   change of canonical id.
// - A landmark shows stories linked to its own entry and to the buildings it is, never to a
//   business that happened to occupy it: a school in an old office building is not the building.
// - A Village building shows stories about the building, then each business on record there under
//   that business's own name. A story about a former restaurant is never filed under whoever is
//   there now.
import { directory, type DirectoryEntry } from '@/content/directory'
import type { CatalogLandmark } from '@/content/landmark-catalog'
import { village } from '@/content/village'
import type { EntityType, LinkRef } from './types'

export const refKey = (r: LinkRef) => r.entity_type + ':' + r.entity_id

const RESEARCH = /^(plc|bld|biz)-\d{4,}$/
export const typeOfPlaceId = (id: string): EntityType =>
  id.startsWith('bld-') ? 'building' : id.startsWith('biz-') ? 'business' : id.startsWith('evt-') ? 'event' : 'place'
const ref = (id: string): LinkRef => ({ entity_type: typeOfPlaceId(id), entity_id: id })

// How many directory entries describe each research record. Several gazetteer entries share one
// record (plc-0004 covers six apartment buildings); those link by their own gazetteer id instead.
const uses = new Map<string, number>()
for (const e of directory) if (e.researchId) uses.set(e.researchId, (uses.get(e.researchId) ?? 0) + 1)

/** The id a directory entry is linked by: its research record when that is its alone, else its gazetteer id. */
export function canonicalPlaceId(e: DirectoryEntry): string {
  const research = e.researchId && RESEARCH.test(e.researchId) ? e.researchId : null
  return research && uses.get(research) === 1 ? research : (e.gazetteerId ?? e.id)
}
export const refForEntry = (e: DirectoryEntry): LinkRef => ref(canonicalPlaceId(e))

/** Every id an entry answers to. The canonical one first. Shared research ids are left out. */
export function refsForEntry(e: DirectoryEntry): LinkRef[] {
  const ids = [canonicalPlaceId(e), e.gazetteerId, e.id]
  if (e.researchId && RESEARCH.test(e.researchId) && uses.get(e.researchId) === 1) ids.push(e.researchId)
  return dedupe(ids.filter((i): i is string => !!i && /^(plc-\d{4,}|gaz-\d{3,}|P\d{3}|bld-\d{4,}|biz-\d{4,}|evt-\d{4,})$/.test(i)).map(ref))
}

function dedupe(refs: LinkRef[]): LinkRef[] {
  const seen = new Set<string>()
  return refs.filter((r) => !seen.has(refKey(r)) && !!seen.add(refKey(r)))
}

/** A landmark: its own directory entry (unless that entry is a business) and its buildings. */
export function refsForLandmark(l: Pick<CatalogLandmark, 'slug' | 'buildings'>): LinkRef[] {
  const entry = directory.find((e) => e.landmark === l.slug)
  const own = entry && refForEntry(entry).entity_type !== 'business' ? refsForEntry(entry) : []
  return dedupe([...own, ...l.buildings.filter((b) => /^bld-\d{4,}$/.test(b)).map(ref)])
}

/** A Village building on its own, and the directory entry that is this building, if there is one. */
export function refsForVillageBuilding(id: string): LinkRef[] {
  const entries = directory.filter((e) => canonicalPlaceId(e) === id)
  return dedupe([ref(id), ...entries.flatMap(refsForEntry)])
}

export type VillageBusiness = { id: string; name: string }
/** Every business on record in a Village building, newest first, each once. */
export function businessesIn(buildingId: string): VillageBusiness[] {
  const names = new Map(village.businesses.map((b) => [b.id, b.name]))
  const stays = village.occupancies
    .filter((o) => o.building === buildingId)
    .sort((a, b) => (b.last ?? b.latest ?? '').localeCompare(a.last ?? a.latest ?? ''))
  const seen = new Set<string>()
  const out: VillageBusiness[] = []
  for (const o of stays) {
    if (seen.has(o.business)) continue
    seen.add(o.business)
    out.push({ id: o.business, name: names.get(o.business) ?? o.business })
  }
  return out
}

export { writeHref } from './write-href'
