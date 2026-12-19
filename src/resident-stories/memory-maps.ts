// Server only. Turns the link index (queries.ts memoryIndex) into what the atlas needs: for each
// landmark, and for each Village building and the businesses on record in it, the ids its stories
// may be linked by and how many published stories there are. Counts are of distinct stories, so a
// story linked to a building and to its directory entry counts once.
import { catalog } from '@/content/landmark-catalog'
import { village } from '@/content/village'
import { businessesIn, refKey, refsForLandmark, refsForVillageBuilding } from './entity-refs'
import type { AtlasMemories, LinkRef, MemoryGroup } from './types'

function group(key: string, name: string, heading: string, refs: LinkRef[], byRef: Record<string, string[]>): MemoryGroup {
  const ids = new Set(refs.flatMap((r) => byRef[refKey(r)] ?? []))
  return { key, name, heading, refs, count: ids.size }
}

export function landmarkMemories(byRef: Record<string, string[]>): NonNullable<AtlasMemories['landmarks']> {
  return Object.fromEntries(
    catalog.map((l) => [l.slug, group(l.slug, l.name, 'Memories of ' + l.name, refsForLandmark(l), byRef)]),
  )
}

/** Per building: the building first, then each business on record there, each under its own name. */
export function villageMemories(byRef: Record<string, string[]>): NonNullable<AtlasMemories['buildings']> {
  return Object.fromEntries(
    village.buildings.map((b) => [
      b.id,
      [
        group(b.id, b.name, 'Memories of this building', refsForVillageBuilding(b.id), byRef),
        ...businessesIn(b.id).map((biz) =>
          group(biz.id, biz.name, 'Memories of ' + biz.name, [{ entity_type: 'business' as const, entity_id: biz.id }], byRef),
        ),
      ],
    ]),
  )
}
