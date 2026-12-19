// Server only. The public read path for Resident Stories, used by every page that shows them.
//
// Two kinds of read:
// - Live reads (publishedStories, publishedStory, recentPhotos) for the Resident Stories pages
//   themselves, which render on each request.
// - Cached reads (memoriesFor, memoriesByEntity, memoryIndex, homeStories, sitemapStories) for
//   the historical pages that show memories beside the record: places, storms, the Village,
//   Explore, Island Stories and the homepage. Those pages stay static. Their story data is cached
//   under one tag, PUBLIC_TAG, which every change to what the public sees revalidates at once
//   (http.ts), with a ten-minute fallback.
//
// Every function returns only published stories, by the anon key under row level security in the
// live backend. When the backend is not configured, or does not answer, they return nothing and
// `available: false`, so a page always renders and never mistakes an outage for "no stories yet".
import { unstable_cache } from 'next/cache'
import { getBackend } from './backend'
import { backendMode, fixtureAllowed, fixtureRoot } from './config'
import { ENTITY_ID_PATTERN, publicLinks } from './entities'
import type { ListingRow, PublicLinkRow, PublicMediaRow, PublishedQuery } from './repository'
import type { ObjectStorage } from './storage'
import type { EntityType, LinkRef, PublicPhoto, PublicStory, StorySummary } from './types'

/** The cache tag for everything the public can see. */
export const PUBLIC_TAG = 'resident-stories'
/** Seconds before cached story data is refreshed even without a change. */
export const PUBLIC_REVALIDATE = 600

export type Listing = { stories: StorySummary[]; total: number; available: boolean }
export const refKey = (r: LinkRef) => r.entity_type + ':' + r.entity_id

function photo(m: PublicMediaRow, storage: ObjectStorage): PublicPhoto | null {
  if (!m.public_r2_key || !m.thumb_r2_key) return null
  return {
    id: m.id,
    src: storage.publicUrl(m.public_r2_key),
    thumb: storage.publicUrl(m.thumb_r2_key),
    caption: m.caption,
    alt: m.alt_text || 'Photograph shared with this story',
    photoDate: m.photo_date,
    attribution: m.attribution,
    width: m.width,
    height: m.height,
  }
}

function summary(row: ListingRow, media: PublicMediaRow[], links: PublicLinkRow[], storage: ObjectStorage | null): StorySummary {
  const mine = media.filter((m) => m.story_id === row.id)
  const coverRow = mine.find((m) => m.id === row.cover_media_id) ?? mine.find((m) => m.is_cover) ?? mine[0]
  return {
    id: row.id,
    slug: row.slug!,
    title: row.title,
    excerpt: row.excerpt,
    category: row.category,
    dateLabel: row.date_label,
    datePrecision: row.date_precision,
    dateStart: row.date_start,
    dateEnd: row.date_end,
    isFamilyStory: row.is_family_story,
    byline: row.author_byline ?? 'A resident',
    featured: row.featured,
    featuredRank: row.featured_rank ?? null,
    quote: row.featured ? (row.approved_homepage_quote ?? null) : null,
    publishedAt: row.published_at!,
    updatedAt: row.updated_at,
    cover: coverRow && storage ? photo(coverRow, storage) : null,
    photoCount: mine.length,
    links: publicLinks(links.filter((l) => l.story_id === row.id)),
  }
}

/** Throws when the backend fails, so a cached read never stores an outage as "nothing". */
async function list(q: PublishedQuery): Promise<Listing> {
  const backend = getBackend()
  if (!backend) return { stories: [], total: 0, available: false }
  const { rows, total } = await backend.repo.listPublished(q)
  const ids = rows.map((r) => r.id)
  const [media, links] = ids.length
    ? await Promise.all([backend.repo.publishedMedia(ids), backend.repo.publishedLinks(ids)])
    : [[], []]
  return { stories: rows.map((r) => summary(r, media, links, backend.storage)), total, available: true }
}

const failed = (what: string, error: unknown): Listing => {
  console.error('[resident-stories] ' + what + ' failed', error instanceof Error ? error.message : error)
  return { stories: [], total: 0, available: false }
}

// ---------------------------------------------------------------------------------------------
// Live reads

export async function publishedStories(q: PublishedQuery = {}): Promise<Listing> {
  try {
    return await list(q)
  } catch (error) {
    return failed('listing', error)
  }
}

/** Stories linked to one place, building, business, event or island story. */
export const storiesForEntity = (entity_type: EntityType, entity_id: string, limit = 6) =>
  publishedStories({ entity: { entity_type, entity_id }, limit })

export async function publishedStory(slug: string): Promise<PublicStory | null> {
  const backend = getBackend()
  if (!backend || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 96) return null
  const row = await backend.repo.publishedBySlug(slug)
  if (!row) return null
  const [media, links] = await Promise.all([backend.repo.publishedMedia([row.id]), backend.repo.publishedLinks([row.id])])
  const { body_doc, ...listing } = row
  const s = summary(listing, media, links, backend.storage)
  const photos = backend.storage ? media.flatMap((m) => photo(m, backend.storage!) ?? []) : []
  const { photoCount: _count, quote: _quote, featuredRank: _rank, ...rest } = s
  void _count
  void _quote
  void _rank
  return { ...rest, body: body_doc, photos }
}

export type StripPhoto = PublicPhoto & { storySlug: string; storyTitle: string }

/** Recent photographs from published stories, for the photograph strip. */
export async function recentPhotos(limit = 12): Promise<StripPhoto[]> {
  const backend = getBackend()
  if (!backend?.storage) return []
  try {
    const media = await backend.repo.recentPublicMedia(limit)
    const ids = [...new Set(media.map((m) => m.story_id))]
    const { rows } = await backend.repo.listPublished({ ids, limit: ids.length || 1 })
    const byId = new Map(rows.map((r) => [r.id, r]))
    return media.flatMap((m) => {
      const story = byId.get(m.story_id)
      const p = photo(m, backend.storage!)
      return story && p ? [{ ...p, storySlug: story.slug!, storyTitle: story.title }] : []
    })
  } catch {
    return []
  }
}

// ---------------------------------------------------------------------------------------------
// Cached reads for static pages

/** Valid, distinct references only, in a stable order so equal requests share a cache entry. */
export function cleanRefs(refs: LinkRef[], max = 60): LinkRef[] {
  const seen = new Set<string>()
  const out: LinkRef[] = []
  for (const r of refs) {
    if (!r || !ENTITY_ID_PATTERN[r.entity_type]?.test(r.entity_id) || seen.has(refKey(r))) continue
    seen.add(refKey(r))
    out.push({ entity_type: r.entity_type, entity_id: r.entity_id })
  }
  return out.sort((a, b) => refKey(a).localeCompare(refKey(b))).slice(0, max)
}

/**
 * Wraps a read in the data cache. The key carries the backend mode (and, for the test fixture, its
 * folder), so a page built with no backend and served by one never reuses the wrong answer. A
 * failure is thrown inside the cache, so it is not stored, and turned into `available: false`
 * outside it.
 */
function cached<A extends unknown[], R>(name: string, read: (...args: A) => Promise<R>, unavailable: R) {
  // `.read` is the same read without the cache, for unit tests, which run outside Next.
  return Object.assign(async (...args: A): Promise<R> => {
    const mode = backendMode()
    const scope = mode === 'fixture' && fixtureAllowed() ? fixtureRoot() : ''
    try {
      return await unstable_cache(read, ['resident-stories', name, mode, scope], {
        tags: [PUBLIC_TAG],
        revalidate: PUBLIC_REVALIDATE,
      })(...args)
    } catch (error) {
      failed(name, error)
      return unavailable
    }
  }, { read })
}

const none: Listing = { stories: [], total: 0, available: false }

/** Published stories linked to any of these records, newest first. */
export const memoriesFor = cached(
  'memories-for',
  async (refs: LinkRef[], limit: number): Promise<Listing> => {
    const clean = cleanRefs(refs)
    if (!clean.length) return { stories: [], total: 0, available: !!getBackend() }
    return list({ entities: clean, limit })
  },
  none,
)

export type EntityGroups = { groups: Record<string, { stories: StorySummary[]; total: number }>; available: boolean }

/**
 * Stories for many records at once, grouped by record, in two or three queries whatever the number
 * of records: the storms page asks for all its storms this way.
 */
export const memoriesByEntity = cached(
  'memories-by-entity',
  async (refs: LinkRef[], perEntity: number): Promise<EntityGroups> => {
    const clean = cleanRefs(refs, 200)
    const backend = getBackend()
    if (!backend) return { groups: {}, available: false }
    if (!clean.length) return { groups: {}, available: true }
    const { stories } = await list({ entities: clean, limit: 200 })
    const groups: EntityGroups['groups'] = {}
    for (const r of clean) {
      const linked = stories.filter((s) => s.links.some((l) => l.entity_type === r.entity_type && l.entity_id === r.entity_id))
      if (linked.length) groups[refKey(r)] = { stories: linked.slice(0, perEntity), total: linked.length }
    }
    return { groups, available: true }
  },
  { groups: {}, available: false } as EntityGroups,
)

export type MemoryIndex = { byRef: Record<string, string[]>; available: boolean }

/** Which records have published memories, as story ids by record: one read for a whole map. */
export const memoryIndex = cached(
  'memory-index',
  async (): Promise<MemoryIndex> => {
    const backend = getBackend()
    if (!backend) return { byRef: {}, available: false }
    const links = await backend.repo.publishedLinkIndex(5000)
    const byRef: Record<string, string[]> = {}
    for (const l of links) (byRef[refKey(l)] ??= []).push(l.story_id)
    return { byRef, available: true }
  },
  { byRef: {}, available: false } as MemoryIndex,
)

export type HomeStories = { featured: StorySummary[]; recent: StorySummary[]; total: number; available: boolean }

/** The homepage: featured stories in the editors' order, else the most recent ones. */
export const homeStories = cached(
  'home',
  async (limit: number): Promise<HomeStories> => {
    if (!getBackend()) return { featured: [], recent: [], total: 0, available: false }
    const [featured, recent] = await Promise.all([
      list({ featured: true, order: 'featured', limit }),
      list({ limit }),
    ])
    return { featured: featured.stories, recent: recent.stories, total: recent.total, available: true }
  },
  { featured: [], recent: [], total: 0, available: false } as HomeStories,
)

/** Every published story's address and last change, for the sitemap. */
export const sitemapStories = cached(
  'sitemap',
  async (): Promise<{ slug: string; updatedAt: string }[]> => {
    const backend = getBackend()
    if (!backend) return []
    const out: { slug: string; updatedAt: string }[] = []
    for (let offset = 0; offset < 10000; offset += 1000) {
      const { rows } = await backend.repo.listPublished({ limit: 1000, offset })
      out.push(...rows.map((r) => ({ slug: r.slug!, updatedAt: r.updated_at })))
      if (rows.length < 1000) break
    }
    return out
  },
  [] as { slug: string; updatedAt: string }[],
)

/** Search for the site-wide search box: published stories only, a few at a time. */
export const searchStories = cached(
  'search',
  async (term: string, limit: number): Promise<Listing> => {
    const q = term.trim().slice(0, 80)
    if (q.length < 2) return { stories: [], total: 0, available: !!getBackend() }
    return list({ search: q, limit })
  },
  none,
)
