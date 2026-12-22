// Server only. Neighbors' memories on the island timeline: published Resident Stories that carry a
// date, placed at their start date and labelled Recollection by the page.
//
// They are read when the page renders, through publishedStories, under the same cache tag and refresh
// time as the other pages that show stories (PUBLIC_TAG, PUBLIC_REVALIDATE). A newly published story
// appears without a rebuild and the rest of the page stays static. Nothing here is written into
// timeline.generated.json, and only the fields a timeline row shows leave this module: no excerpt,
// no body, no quote. A resident's words are passed on exactly as published.
import { unstable_cache } from 'next/cache'
import { sortKey } from '@/content/dates'
import { eraOfSortKey, type EraKey } from '@/content/timeline'
import { backendMode, fixtureAllowed, fixtureRoot } from '@/resident-stories/config'
import { PUBLIC_REVALIDATE, PUBLIC_TAG, publishedStories } from '@/resident-stories/queries'
import type { StorySummary } from '@/resident-stories/types'

export type MemoryRow = Pick<
  StorySummary,
  'id' | 'slug' | 'title' | 'byline' | 'isFamilyStory' | 'dateLabel' | 'datePrecision' | 'dateStart' | 'dateEnd'
> & {
  /** dateStart padded to a full day, to sort among the research rows. */
  sortKey: string
  cover: { thumb: string; alt: string; attribution: string; width: number | null; height: number | null } | null
}
export type Memories = { available: boolean; rows: MemoryRow[] }
/** What the read depends on. Tests pass stand-ins; the page always uses the real ones. */
export type MemoryDeps = { publishedStories: typeof publishedStories; backendMode: typeof backendMode }

const PAGE = 100
const MAX = 10000

/**
 * Every published story, page by page, then the dated ones as timeline rows sorted by date and
 * title. Throws when the backend is configured but does not answer, so an outage is never cached as
 * "no stories"; the page catches it and shows the unavailable state. Not configured gives
 * `available: false` with no rows.
 */
async function read(deps: MemoryDeps = { publishedStories, backendMode }): Promise<Memories> {
  const seen = new Map<string, StorySummary>()
  let total = Infinity
  for (let offset = 0; offset < MAX && offset < total; offset += PAGE) {
    const page = await deps.publishedStories({ limit: PAGE, offset })
    if (!page.available) {
      if (deps.backendMode() === 'unconfigured') return { available: false, rows: [] }
      throw new Error('Resident stories did not answer')
    }
    total = page.total
    for (const s of page.stories) if (!seen.has(s.id) && seen.size < MAX) seen.set(s.id, s)
    if (page.stories.length < PAGE || offset + PAGE >= total) break
  }
  const rows = [...seen.values()]
    .filter((s) => s.datePrecision !== 'unknown' && !!s.dateStart)
    .map(
      (s): MemoryRow => ({
        id: s.id,
        slug: s.slug,
        title: s.title,
        byline: s.byline,
        isFamilyStory: s.isFamilyStory,
        dateLabel: s.dateLabel,
        datePrecision: s.datePrecision,
        dateStart: s.dateStart,
        dateEnd: s.dateEnd,
        sortKey: sortKey(s.dateStart!),
        cover: s.cover
          ? {
              thumb: s.cover.thumb,
              alt: s.cover.alt,
              attribution: s.cover.attribution,
              width: s.cover.width,
              height: s.cover.height,
            }
          : null,
      }),
    )
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id))
  return { available: true, rows }
}
export { read as readTimelineMemories }

/**
 * The cached read for the page. The key carries the backend mode (and, for the test fixture, its
 * folder) so fixture and live stories never share an entry. Throws on an outage; see read().
 */
export const timelineMemories = async (): Promise<Memories> => {
  const mode = backendMode()
  const scope = mode === 'fixture' && fixtureAllowed() ? fixtureRoot() : ''
  return unstable_cache(() => read(), ['resident-stories', 'timeline-memories', mode, scope], {
    tags: [PUBLIC_TAG],
    revalidate: PUBLIC_REVALIDATE,
  })()
}

/** The era a memory sits in, by its start date. */
export const memoryEra = (row: Pick<MemoryRow, 'sortKey'>): EraKey => eraOfSortKey(row.sortKey)
