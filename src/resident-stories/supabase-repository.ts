// Server only. The live backend. Public reads use the anon key, so row level security decides what
// a reader can see even if this code had a bug. Everything else runs with the service role, after
// service.ts has checked who is asking and what they may do.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { ENTITY_ID_PATTERN } from './entities'
import {
  LISTING_COLUMNS,
  PUBLIC_MEDIA_COLUMNS,
  PUBLISHED_COLUMNS,
  RepositoryError,
  type ListingRow,
  type NewMedia,
  type NewProfile,
  type NewRevision,
  type NotificationClaim,
  type NotificationRow,
  type PublicLinkRow,
  type PublicMediaRow,
  type PublishedQuery,
  type PublishedRow,
  type Repository,
} from './repository'
import type {
  ContentReport,
  Media,
  ModerationAction,
  Profile,
  RemovalRequest,
  Revision,
  Story,
  StoryLink,
  SuggestedPlace,
} from './types'

type Result<T> = { data: T | null; error: { message: string; code?: string } | null }

function must<T>(r: Result<T>, what: string): T {
  if (r.error) {
    // Log the detail on the server; send a plain message onward.
    console.error('[resident-stories] ' + what + ': ' + r.error.message)
    if (r.error.code === '23505') throw new RepositoryError('That already exists.', 409)
    if (r.error.code === '42501') throw new RepositoryError('Not allowed.', 403)
    throw new RepositoryError('The story archive is not answering. Please try again in a minute.', 503)
  }
  return r.data as T
}

const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
const cols = (list: readonly string[]) => list.join(',')

export class SupabaseRepository implements Repository {
  private readonly db: SupabaseClient
  private readonly pub: SupabaseClient

  constructor(env: Record<string, string | undefined> = process.env) {
    const url = env.NEXT_PUBLIC_SUPABASE_URL!
    this.db = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY!, options)
    this.pub = createClient(url, env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, options)
  }

  async getProfile(id: string) {
    return must<Profile | null>(await this.db.from('profiles').select('*').eq('id', id).maybeSingle(), 'profile')
  }
  async saveProfile(p: NewProfile) {
    // The database recomputes public_byline and never lets this path change the role.
    const row = { ...p }
    return must<Profile>(await this.db.from('profiles').upsert(row, { onConflict: 'id' }).select('*').single(), 'save profile')
  }
  async getEmail(userId: string) {
    const { data, error } = await this.db.auth.admin.getUserById(userId)
    if (error) return null
    return data.user?.email ?? null
  }

  async createStory(authorId: string) {
    return must<Story>(await this.db.from('resident_stories').insert({ author_id: authorId }).select('*').single(), 'create story')
  }
  async getStory(id: string) {
    return must<Story | null>(await this.db.from('resident_stories').select('*').eq('id', id).maybeSingle(), 'story')
  }
  async updateStory(id: string, patch: Partial<Story>) {
    const { id: _id, author_id: _a, created_at: _c, evidence_class: _e, ...rest } = patch
    void _id, void _a, void _c, void _e
    return must<Story>(await this.db.from('resident_stories').update(rest).eq('id', id).select('*').single(), 'update story')
  }
  async deleteStory(id: string) {
    must(await this.db.from('resident_stories').delete().eq('id', id), 'delete story')
  }
  async listStoriesByAuthor(authorId: string) {
    return must<Story[]>(
      await this.db.from('resident_stories').select('*').eq('author_id', authorId).order('updated_at', { ascending: false }),
      'my stories',
    )
  }
  async listStoriesByStatus(statuses: Story['status'][]) {
    return must<Story[]>(
      await this.db.from('resident_stories').select('*').in('status', statuses).order('updated_at', { ascending: false }).limit(500),
      'stories by status',
    )
  }
  async slugTaken(slug: string) {
    const rows = must<{ id: string }[]>(await this.db.from('resident_stories').select('id').eq('slug', slug).limit(1), 'slug')
    return rows.length > 0
  }

  async createRevision(r: NewRevision) {
    return must<Revision>(await this.db.from('resident_story_revisions').insert(r).select('*').single(), 'create revision')
  }
  async getRevision(id: string) {
    return must<Revision | null>(await this.db.from('resident_story_revisions').select('*').eq('id', id).maybeSingle(), 'revision')
  }
  async updateRevision(id: string, patch: Partial<Revision>) {
    const { id: _id, story_id: _s, author_id: _a, created_at: _c, ...rest } = patch
    void _id, void _s, void _a, void _c
    return must<Revision>(await this.db.from('resident_story_revisions').update(rest).eq('id', id).select('*').single(), 'update revision')
  }
  async openRevision(storyId: string) {
    return must<Revision | null>(
      await this.db
        .from('resident_story_revisions')
        .select('*')
        .eq('story_id', storyId)
        .in('status', ['draft', 'submitted', 'changes_requested'])
        .maybeSingle(),
      'open revision',
    )
  }
  async listRevisions(storyId: string) {
    return must<Revision[]>(
      await this.db.from('resident_story_revisions').select('*').eq('story_id', storyId).order('revision_number', { ascending: false }),
      'revisions',
    )
  }
  async listRevisionsByStatus(statuses: Revision['status'][]) {
    return must<Revision[]>(
      await this.db.from('resident_story_revisions').select('*').in('status', statuses).order('submitted_at', { ascending: true }).limit(500),
      'revisions by status',
    )
  }

  async createMedia(m: NewMedia) {
    return must<Media>(await this.db.from('resident_story_media').insert(m).select('*').single(), 'create photo')
  }
  async getMedia(id: string) {
    return must<Media | null>(await this.db.from('resident_story_media').select('*').eq('id', id).maybeSingle(), 'photo')
  }
  async updateMedia(id: string, patch: Partial<Media>) {
    const { id: _id, story_id: _s, author_id: _a, original_r2_key: _o, created_at: _c, ...rest } = patch
    void _id, void _s, void _a, void _o, void _c
    return must<Media>(await this.db.from('resident_story_media').update(rest).eq('id', id).select('*').single(), 'update photo')
  }
  async deleteMedia(id: string) {
    must(await this.db.from('resident_story_media').delete().eq('id', id), 'delete photo')
  }
  async listMedia(storyId: string) {
    return must<Media[]>(
      await this.db.from('resident_story_media').select('*').eq('story_id', storyId).order('sort_order'),
      'photos',
    )
  }

  async replaceLinks(storyId: string, links: Omit<StoryLink, 'id' | 'story_id'>[]) {
    must(await this.db.from('resident_story_links').delete().eq('story_id', storyId), 'clear links')
    if (links.length)
      must(await this.db.from('resident_story_links').insert(links.map((l) => ({ ...l, story_id: storyId }))), 'links')
  }
  async listLinks(storyId: string) {
    return must<StoryLink[]>(await this.db.from('resident_story_links').select('*').eq('story_id', storyId), 'links')
  }

  async addModeration(a: Omit<ModerationAction, 'id' | 'created_at'>) {
    return must<ModerationAction>(await this.db.from('moderation_actions').insert(a).select('*').single(), 'audit')
  }
  async listModeration(storyId: string) {
    return must<ModerationAction[]>(
      await this.db.from('moderation_actions').select('*').eq('story_id', storyId).order('created_at', { ascending: false }),
      'audit',
    )
  }
  async addReport(r: Omit<ContentReport, 'id' | 'created_at' | 'status' | 'resolution_note' | 'resolved_at'>) {
    return must<ContentReport>(await this.db.from('content_reports').insert(r).select('*').single(), 'report')
  }
  async listReports(status?: ContentReport['status']) {
    let q = this.db.from('content_reports').select('*').order('created_at', { ascending: false }).limit(500)
    if (status) q = q.eq('status', status)
    return must<ContentReport[]>(await q, 'reports')
  }
  async updateReport(id: string, patch: Partial<ContentReport>) {
    return must<ContentReport>(await this.db.from('content_reports').update(patch).eq('id', id).select('*').single(), 'report')
  }
  async addSuggestedPlace(s: Omit<SuggestedPlace, 'id' | 'created_at' | 'status' | 'review_note'>) {
    return must<SuggestedPlace>(await this.db.from('suggested_places').insert(s).select('*').single(), 'suggest place')
  }
  async listSuggestedPlaces(status?: SuggestedPlace['status']) {
    let q = this.db.from('suggested_places').select('*').order('created_at', { ascending: false }).limit(500)
    if (status) q = q.eq('status', status)
    return must<SuggestedPlace[]>(await q, 'suggested places')
  }
  async updateSuggestedPlace(id: string, patch: Partial<SuggestedPlace>) {
    return must<SuggestedPlace>(await this.db.from('suggested_places').update(patch).eq('id', id).select('*').single(), 'suggested place')
  }
  async addRemovalRequest(r: Omit<RemovalRequest, 'id' | 'created_at' | 'status'>) {
    return must<RemovalRequest>(await this.db.from('removal_requests').insert(r).select('*').single(), 'removal request')
  }
  async listRemovalRequests(status?: RemovalRequest['status']) {
    let q = this.db.from('removal_requests').select('*').order('created_at', { ascending: false }).limit(500)
    if (status) q = q.eq('status', status)
    return must<RemovalRequest[]>(await q, 'removal requests')
  }
  async updateRemovalRequest(id: string, patch: Partial<RemovalRequest>) {
    return must<RemovalRequest>(await this.db.from('removal_requests').update(patch).eq('id', id).select('*').single(), 'removal request')
  }

  // --- Public reads, with the anon key under row level security.
  async listPublished(q: PublishedQuery) {
    let ids = q.ids
    // Linked to any of `entities`; with `entity` too, also to that one (as the fixture does).
    const refs = q.entities?.length ? q.entities : q.entity ? [q.entity] : []
    if (refs.length) {
      // Ids are checked against their patterns (letters, digits, hyphens and one slash), so they
      // cannot break out of the filter expression.
      const safe = refs.filter((r) => ENTITY_ID_PATTERN[r.entity_type]?.test(r.entity_id))
      if (!safe.length) return { rows: [], total: 0 }
      const byType = new Map<string, string[]>()
      for (const r of safe) byType.set(r.entity_type, [...(byType.get(r.entity_type) ?? []), r.entity_id])
      const filter = [...byType].map(([type, list]) => `and(entity_type.eq.${type},entity_id.in.(${list.map((i) => `"${i}"`).join(',')}))`).join(',')
      const links = must<{ story_id: string }[]>(
        await this.pub.from('resident_story_links').select('story_id').or(filter).limit(2000),
        'entity links',
      )
      let found = [...new Set(links.map((l) => l.story_id))]
      if (q.entity && q.entities?.length) {
        const single = must<{ story_id: string }[]>(
          await this.pub
            .from('resident_story_links')
            .select('story_id')
            .eq('entity_type', q.entity.entity_type)
            .eq('entity_id', q.entity.entity_id)
            .limit(2000),
          'entity links',
        )
        const only = new Set(single.map((l) => l.story_id))
        found = found.filter((id) => only.has(id))
      }
      ids = ids ? ids.filter((id) => found.includes(id)) : found
      if (!ids.length) return { rows: [], total: 0 }
    }
    let query = this.pub
      .from('resident_stories')
      .select(cols(LISTING_COLUMNS), { count: 'exact' })
      .eq('status', 'published')
    if (ids) query = query.in('id', ids)
    if (q.featured) query = query.eq('featured', true)
    if (q.category) query = query.eq('category', q.category)
    if (q.decade !== undefined)
      query = query.lt('date_start', `${q.decade + 10}-01-01`).gt('date_end', `${q.decade}-01-01`)
    if (q.search?.trim()) query = query.textSearch('search_vector', q.search.trim(), { type: 'websearch', config: 'english' })
    if (q.order === 'featured') query = query.order('featured_rank', { ascending: true, nullsFirst: false })
    const offset = q.offset ?? 0
    const r = await query.order('published_at', { ascending: false }).range(offset, offset + (q.limit ?? 24) - 1)
    const rows = must<ListingRow[]>(r as Result<ListingRow[]>, 'published stories')
    return { rows, total: r.count ?? rows.length }
  }
  async publishedBySlug(slug: string) {
    return must<PublishedRow | null>(
      (await this.pub
        .from('resident_stories')
        .select(cols(PUBLISHED_COLUMNS))
        .eq('status', 'published')
        .eq('slug', slug)
        .maybeSingle()) as Result<PublishedRow | null>,
      'story by slug',
    )
  }
  async publishedMedia(storyIds: string[]) {
    if (!storyIds.length) return []
    return must<PublicMediaRow[]>(
      (await this.pub
        .from('resident_story_media')
        .select(cols(PUBLIC_MEDIA_COLUMNS))
        .in('story_id', storyIds)
        .not('public_r2_key', 'is', null)
        .order('sort_order')) as Result<PublicMediaRow[]>,
      'public photos',
    )
  }
  async publishedLinks(storyIds: string[]) {
    if (!storyIds.length) return []
    return must<PublicLinkRow[]>(
      (await this.pub
        .from('resident_story_links')
        .select('story_id,entity_type,entity_id')
        .in('story_id', storyIds)) as Result<PublicLinkRow[]>,
      'public links',
    )
  }
  async publishedLinkIndex(limit: number) {
    return must<PublicLinkRow[]>(
      (await this.pub
        .from('resident_story_links')
        .select('story_id,entity_type,entity_id')
        .order('created_at', { ascending: false })
        .limit(limit)) as Result<PublicLinkRow[]>,
      'link index',
    )
  }
  async claimNotification(n: NotificationClaim) {
    const r = await this.db.from('resident_story_notifications').insert(n)
    if (r.error?.code === '23505') return false
    must(r as Result<unknown>, 'notification claim')
    return true
  }
  async finishNotification(key: string, status: 'sent' | 'skipped' | 'failed') {
    must(
      (await this.db
        .from('resident_story_notifications')
        .update({ status, finished_at: new Date().toISOString() })
        .eq('dedupe_key', key)) as Result<unknown>,
      'notification status',
    )
  }
  async listUnsentNotifications(staleBefore: string, maxAttempts: number, limit: number) {
    return must<NotificationRow[]>(
      (await this.db
        .from('resident_story_notifications')
        .select('dedupe_key,story_id,recipient_id,kind,status,attempts,claimed_at,created_at')
        .lt('attempts', maxAttempts)
        .or(`status.eq.failed,and(status.eq.pending,claimed_at.lt."${staleBefore}")`)
        .order('created_at', { ascending: true })
        .limit(limit)) as Result<NotificationRow[]>,
      'unsent notifications',
    )
  }
  async reclaimNotification(row: NotificationRow, staleBefore: string) {
    // Compare-and-set on the row as it was read: only one caller can move attempts on from here.
    let q = this.db
      .from('resident_story_notifications')
      .update({ status: 'pending', attempts: row.attempts + 1, claimed_at: new Date().toISOString(), finished_at: null })
      .eq('dedupe_key', row.dedupe_key)
      .eq('attempts', row.attempts)
      .eq('status', row.status)
    if (row.status === 'pending') q = q.lt('claimed_at', staleBefore)
    const r = must((await q.select('dedupe_key')) as Result<{ dedupe_key: string }[]>, 'notification retry')
    return r.length === 1
  }
  async recentPublicMedia(limit: number) {
    return must<PublicMediaRow[]>(
      (await this.pub
        .from('resident_story_media')
        .select(cols(PUBLIC_MEDIA_COLUMNS))
        .not('public_r2_key', 'is', null)
        .order('created_at', { ascending: false })
        .limit(limit)) as Result<PublicMediaRow[]>,
      'recent photos',
    )
  }
}
