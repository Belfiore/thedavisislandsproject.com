// Server only. The public read path for Resident Stories, written to be reused as is in phase 2 by
// Places, Storms, The Village, Explore, Island Stories, Search and the homepage:
//
//   const { stories } = await publishedStories({ entity: { entity_type: 'place', entity_id: 'plc-0008' }, limit: 3 })
//   <ResidentStoryGrid stories={stories} />
//
// Every function returns only published stories, by the anon key under row level security in the
// live backend. When the backend is not configured or does not answer, they return nothing and
// `available: false`, so a page can still render.
import { getBackend } from './backend'
import { publicLinks } from './entities'
import type { PublicLinkRow, PublicMediaRow, PublishedQuery, PublishedRow } from './repository'
import type { ObjectStorage } from './storage'
import type { EntityType, PublicPhoto, PublicStory, StorySummary } from './types'

export type Listing = { stories: StorySummary[]; total: number; available: boolean }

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

function summary(row: PublishedRow, media: PublicMediaRow[], links: PublicLinkRow[], storage: ObjectStorage | null): StorySummary {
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
    publishedAt: row.published_at!,
    updatedAt: row.updated_at,
    cover: coverRow && storage ? photo(coverRow, storage) : null,
    photoCount: mine.length,
    links: publicLinks(links.filter((l) => l.story_id === row.id)),
  }
}

export async function publishedStories(q: PublishedQuery = {}): Promise<Listing> {
  const backend = getBackend()
  if (!backend) return { stories: [], total: 0, available: false }
  try {
    const { rows, total } = await backend.repo.listPublished(q)
    const ids = rows.map((r) => r.id)
    const [media, links] = await Promise.all([backend.repo.publishedMedia(ids), backend.repo.publishedLinks(ids)])
    return { stories: rows.map((r) => summary(r, media, links, backend.storage)), total, available: true }
  } catch (error) {
    console.error('[resident-stories] listing failed', error)
    return { stories: [], total: 0, available: false }
  }
}

/** Stories linked to one place, building, business, event or island story. For phase 2. */
export const storiesForEntity = (entity_type: EntityType, entity_id: string, limit = 6) =>
  publishedStories({ entity: { entity_type, entity_id }, limit })

export async function publishedStory(slug: string): Promise<PublicStory | null> {
  const backend = getBackend()
  if (!backend || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 96) return null
  const row = await backend.repo.publishedBySlug(slug)
  if (!row) return null
  const [media, links] = await Promise.all([backend.repo.publishedMedia([row.id]), backend.repo.publishedLinks([row.id])])
  const s = summary(row, media, links, backend.storage)
  const photos = backend.storage ? media.flatMap((m) => photo(m, backend.storage!) ?? []) : []
  const { photoCount: _count, ...rest } = s
  void _count
  return { ...rest, body: row.body_doc, photos }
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
