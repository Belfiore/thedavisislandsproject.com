// The storage interface both backends implement. The service (service.ts) holds every rule; a
// repository only reads and writes rows. Public reads are separate methods so the Supabase backend
// can run them with the public anon key, under row level security.
import type {
  Category,
  ContentReport,
  EntityType,
  Media,
  ModerationAction,
  Profile,
  RemovalRequest,
  Revision,
  RevisionStatus,
  Story,
  StoryLink,
  StoryStatus,
  SuggestedPlace,
} from './types'

export type NewProfile = Omit<Profile, 'created_at' | 'updated_at' | 'role'>
export type NewRevision = Omit<Revision, 'id' | 'created_at' | 'updated_at'>
export type NewMedia = Omit<Media, 'id' | 'created_at'> & { id?: string }

/** The columns the public may read. No author id, no consent details. */
export type PublishedRow = Pick<
  Story,
  | 'id'
  | 'slug'
  | 'title'
  | 'body_doc'
  | 'excerpt'
  | 'category'
  | 'date_precision'
  | 'date_start'
  | 'date_end'
  | 'date_label'
  | 'is_family_story'
  | 'featured'
  | 'approved_homepage_quote'
  | 'author_byline'
  | 'cover_media_id'
  | 'published_at'
  | 'updated_at'
>
export type PublicMediaRow = Pick<
  Media,
  | 'id'
  | 'story_id'
  | 'public_r2_key'
  | 'thumb_r2_key'
  | 'caption'
  | 'photo_date'
  | 'attribution'
  | 'alt_text'
  | 'sort_order'
  | 'is_cover'
  | 'width'
  | 'height'
  | 'created_at'
>
export type PublicLinkRow = Pick<StoryLink, 'story_id' | 'entity_type' | 'entity_id'>

export type PublishedQuery = {
  featured?: boolean
  /** First year of a decade. Stories whose dates overlap it. */
  decade?: number
  category?: Category
  entity?: { entity_type: EntityType; entity_id: string }
  search?: string
  ids?: string[]
  limit?: number
  offset?: number
}

export interface Repository {
  getProfile(id: string): Promise<Profile | null>
  saveProfile(profile: NewProfile): Promise<Profile>
  /** Private. Only ever shown to editors. */
  getEmail(userId: string): Promise<string | null>

  createStory(authorId: string): Promise<Story>
  getStory(id: string): Promise<Story | null>
  updateStory(id: string, patch: Partial<Story>): Promise<Story>
  deleteStory(id: string): Promise<void>
  listStoriesByAuthor(authorId: string): Promise<Story[]>
  listStoriesByStatus(statuses: StoryStatus[]): Promise<Story[]>
  slugTaken(slug: string): Promise<boolean>

  createRevision(r: NewRevision): Promise<Revision>
  getRevision(id: string): Promise<Revision | null>
  updateRevision(id: string, patch: Partial<Revision>): Promise<Revision>
  openRevision(storyId: string): Promise<Revision | null>
  listRevisions(storyId: string): Promise<Revision[]>
  listRevisionsByStatus(statuses: RevisionStatus[]): Promise<Revision[]>

  createMedia(m: NewMedia): Promise<Media>
  getMedia(id: string): Promise<Media | null>
  updateMedia(id: string, patch: Partial<Media>): Promise<Media>
  deleteMedia(id: string): Promise<void>
  listMedia(storyId: string): Promise<Media[]>

  replaceLinks(storyId: string, links: Omit<StoryLink, 'id' | 'story_id'>[]): Promise<void>
  listLinks(storyId: string): Promise<StoryLink[]>

  addModeration(a: Omit<ModerationAction, 'id' | 'created_at'>): Promise<ModerationAction>
  listModeration(storyId: string): Promise<ModerationAction[]>
  addReport(r: Omit<ContentReport, 'id' | 'created_at' | 'status' | 'resolution_note' | 'resolved_at'>): Promise<ContentReport>
  listReports(status?: ContentReport['status']): Promise<ContentReport[]>
  updateReport(id: string, patch: Partial<ContentReport>): Promise<ContentReport>
  addSuggestedPlace(s: Omit<SuggestedPlace, 'id' | 'created_at' | 'status' | 'review_note'>): Promise<SuggestedPlace>
  listSuggestedPlaces(status?: SuggestedPlace['status']): Promise<SuggestedPlace[]>
  updateSuggestedPlace(id: string, patch: Partial<SuggestedPlace>): Promise<SuggestedPlace>
  addRemovalRequest(r: Omit<RemovalRequest, 'id' | 'created_at' | 'status'>): Promise<RemovalRequest>
  listRemovalRequests(status?: RemovalRequest['status']): Promise<RemovalRequest[]>
  updateRemovalRequest(id: string, patch: Partial<RemovalRequest>): Promise<RemovalRequest>

  // Public reads: published stories only.
  listPublished(q: PublishedQuery): Promise<{ rows: PublishedRow[]; total: number }>
  publishedBySlug(slug: string): Promise<PublishedRow | null>
  publishedMedia(storyIds: string[]): Promise<PublicMediaRow[]>
  publishedLinks(storyIds: string[]): Promise<PublicLinkRow[]>
  recentPublicMedia(limit: number): Promise<PublicMediaRow[]>
}

export class RepositoryError extends Error {
  constructor(
    message: string,
    readonly status = 500,
  ) {
    super(message)
    this.name = 'RepositoryError'
  }
}

export const PUBLISHED_COLUMNS = [
  'id',
  'slug',
  'title',
  'body_doc',
  'excerpt',
  'category',
  'date_precision',
  'date_start',
  'date_end',
  'date_label',
  'is_family_story',
  'featured',
  'approved_homepage_quote',
  'author_byline',
  'cover_media_id',
  'published_at',
  'updated_at',
] as const
export const PUBLIC_MEDIA_COLUMNS = [
  'id',
  'story_id',
  'public_r2_key',
  'thumb_r2_key',
  'caption',
  'photo_date',
  'attribution',
  'alt_text',
  'sort_order',
  'is_cover',
  'width',
  'height',
  'created_at',
] as const

export function pick<T extends object, K extends keyof T>(row: T, keys: readonly K[]): Pick<T, K> {
  const out = {} as Pick<T, K>
  for (const k of keys) out[k] = row[k]
  return out
}
