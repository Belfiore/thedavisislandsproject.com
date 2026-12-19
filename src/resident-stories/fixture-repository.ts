// A file-backed stand-in for Supabase, for the browser tests and for trying the editor locally.
// One JSON file under .local/ (or a temporary folder in unit tests). Writes are serialised in this
// process and replace the file atomically. Never used on a host (config.ts).
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { decadesOf } from './dates'
import {
  LISTING_COLUMNS,
  PUBLIC_MEDIA_COLUMNS,
  PUBLISHED_COLUMNS,
  RepositoryError,
  pick,
  type NewMedia,
  type NewProfile,
  type NewRevision,
  type NotificationClaim,
  type NotificationRow,
  type PublishedQuery,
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

export type FixtureUser = { id: string; email: string; meta: Record<string, unknown> }
export type FixtureData = {
  users: FixtureUser[]
  sessions: { token: string; userId: string; expires: number }[]
  pending: { token: string; code: string; email: string; meta: Record<string, unknown> | null; expires: number }[]
  uploads: { token: string; key: string; mime: string; size: number; expires: number }[]
  profiles: Profile[]
  stories: Story[]
  revisions: Revision[]
  media: Media[]
  links: StoryLink[]
  moderation: ModerationAction[]
  reports: ContentReport[]
  suggested: SuggestedPlace[]
  removals: RemovalRequest[]
  /** Rows from before retries were added carry no attempts or claimed_at; read them as 1 and created_at. */
  notifications: (Omit<NotificationRow, 'attempts' | 'claimed_at'> & Partial<Pick<NotificationRow, 'attempts' | 'claimed_at'>>)[]
  /** Test-only: the emails the fixture "sent". Nothing leaves the computer. */
  outbox: { to: string; subject: string; text: string; key: string; at: string }[]
}

const empty = (): FixtureData => ({
  users: [],
  sessions: [],
  pending: [],
  uploads: [],
  profiles: [],
  stories: [],
  revisions: [],
  media: [],
  links: [],
  moderation: [],
  reports: [],
  suggested: [],
  removals: [],
  notifications: [],
  outbox: [],
})

const now = () => new Date().toISOString()
const clone = <T>(v: T): T => structuredClone(v)
const byNewest = <T extends { created_at: string }>(a: T, b: T) => b.created_at.localeCompare(a.created_at)

export class FixtureStore {
  readonly file: string
  private queue: Promise<unknown> = Promise.resolve()

  constructor(readonly root: string) {
    mkdirSync(root, { recursive: true, mode: 0o700 })
    this.file = join(root, 'resident-stories.json')
  }

  read(): FixtureData {
    try {
      return { ...empty(), ...JSON.parse(readFileSync(this.file, 'utf8')) }
    } catch {
      return empty()
    }
  }

  /** Runs one change at a time and saves the result atomically. */
  write<T>(change: (data: FixtureData) => T): Promise<T> {
    const run = this.queue.then(() => {
      const data = this.read()
      const result = change(data)
      const temp = this.file + '.' + process.pid + '.tmp'
      writeFileSync(temp, JSON.stringify(data), { mode: 0o600 })
      renameSync(temp, this.file)
      return clone(result)
    })
    this.queue = run.catch(() => undefined)
    return run
  }
}

function find<T extends { id: string }>(list: T[], id: string, what: string): T {
  const row = list.find((r) => r.id === id)
  if (!row) throw new RepositoryError(what + ' not found', 404)
  return row
}

export class FixtureRepository implements Repository {
  constructor(readonly store: FixtureStore) {}

  private get data() {
    return this.store.read()
  }

  async getProfile(id: string) {
    return this.data.profiles.find((p) => p.id === id) ?? null
  }
  saveProfile(p: NewProfile) {
    return this.store.write((d) => {
      const at = now()
      const existing = d.profiles.find((x) => x.id === p.id)
      if (existing) {
        Object.assign(existing, p, { updated_at: at })
        return existing
      }
      const user = d.users.find((u) => u.id === p.id)
      // The fixture's stand-in for granting the admin role with SQL: an address named in the test setup.
      const admins = (process.env.RESIDENT_STORIES_FIXTURE_ADMINS ?? '').split(',').map((s) => s.trim().toLowerCase())
      const role = user && admins.includes(user.email.toLowerCase()) ? 'admin' : 'contributor'
      const row: Profile = { ...p, role, created_at: at, updated_at: at }
      d.profiles.push(row)
      return row
    })
  }
  async getEmail(userId: string) {
    return this.data.users.find((u) => u.id === userId)?.email ?? null
  }

  createStory(authorId: string) {
    return this.store.write((d) => {
      const at = now()
      const story: Story = {
        id: randomUUID(),
        slug: null,
        author_id: authorId,
        title: '',
        body_doc: { type: 'doc', content: [] },
        excerpt: '',
        search_text: '',
        category: null,
        is_family_story: false,
        status: 'draft',
        published_revision_id: null,
        featured: false,
        featured_rank: null,
        approved_homepage_quote: null,
        evidence_class: 'community_recollection',
        consent_version: null,
        consented_at: null,
        author_byline: null,
        cover_media_id: null,
        submitted_at: null,
        published_at: null,
        withdrawn_at: null,
        date_precision: 'unknown',
        date_start: null,
        date_end: null,
        date_label: '',
        created_at: at,
        updated_at: at,
      }
      d.stories.push(story)
      return story
    })
  }
  async getStory(id: string) {
    return this.data.stories.find((s) => s.id === id) ?? null
  }
  updateStory(id: string, patch: Partial<Story>) {
    return this.store.write((d) => {
      const s = find(d.stories, id, 'Story')
      if (s.slug && patch.slug !== undefined && patch.slug !== s.slug)
        throw new RepositoryError('A published story keeps its address', 409)
      Object.assign(s, patch, { id: s.id, author_id: s.author_id, evidence_class: 'community_recollection', updated_at: now() })
      return s
    })
  }
  deleteStory(id: string) {
    return this.store.write((d) => {
      d.stories = d.stories.filter((s) => s.id !== id)
      d.revisions = d.revisions.filter((r) => r.story_id !== id)
      d.media = d.media.filter((m) => m.story_id !== id)
      d.links = d.links.filter((l) => l.story_id !== id)
    })
  }
  async listStoriesByAuthor(authorId: string) {
    return this.data.stories.filter((s) => s.author_id === authorId).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  }
  async listStoriesByStatus(statuses: Story['status'][]) {
    return this.data.stories.filter((s) => statuses.includes(s.status)).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  }
  async slugTaken(slug: string) {
    return this.data.stories.some((s) => s.slug === slug)
  }

  createRevision(r: NewRevision) {
    return this.store.write((d) => {
      const open = ['draft', 'submitted', 'changes_requested']
      if (open.includes(r.status) && d.revisions.some((x) => x.story_id === r.story_id && open.includes(x.status)))
        throw new RepositoryError('This story already has an open version', 409)
      const at = now()
      const row: Revision = { ...r, id: randomUUID(), created_at: at, updated_at: at }
      d.revisions.push(row)
      return row
    })
  }
  async getRevision(id: string) {
    return this.data.revisions.find((r) => r.id === id) ?? null
  }
  updateRevision(id: string, patch: Partial<Revision>) {
    return this.store.write((d) => {
      const r = find(d.revisions, id, 'Revision')
      Object.assign(r, patch, { id: r.id, story_id: r.story_id, author_id: r.author_id, updated_at: now() })
      return r
    })
  }
  async openRevision(storyId: string) {
    return (
      this.data.revisions.find(
        (r) => r.story_id === storyId && ['draft', 'submitted', 'changes_requested'].includes(r.status),
      ) ?? null
    )
  }
  async listRevisions(storyId: string) {
    return this.data.revisions.filter((r) => r.story_id === storyId).sort((a, b) => b.revision_number - a.revision_number)
  }
  async listRevisionsByStatus(statuses: Revision['status'][]) {
    return this.data.revisions
      .filter((r) => statuses.includes(r.status))
      .sort((a, b) => (a.submitted_at ?? a.updated_at).localeCompare(b.submitted_at ?? b.updated_at))
  }

  createMedia(m: NewMedia) {
    return this.store.write((d) => {
      const row: Media = { ...m, id: m.id ?? randomUUID(), created_at: now() }
      d.media.push(row)
      return row
    })
  }
  async getMedia(id: string) {
    return this.data.media.find((m) => m.id === id) ?? null
  }
  updateMedia(id: string, patch: Partial<Media>) {
    return this.store.write((d) => {
      const m = find(d.media, id, 'Photo')
      Object.assign(m, patch, { id: m.id, story_id: m.story_id, author_id: m.author_id, original_r2_key: m.original_r2_key })
      return m
    })
  }
  deleteMedia(id: string) {
    return this.store.write((d) => {
      d.media = d.media.filter((m) => m.id !== id)
      for (const s of d.stories) if (s.cover_media_id === id) s.cover_media_id = null
    })
  }
  async listMedia(storyId: string) {
    return this.data.media.filter((m) => m.story_id === storyId).sort((a, b) => a.sort_order - b.sort_order)
  }

  replaceLinks(storyId: string, links: Omit<StoryLink, 'id' | 'story_id'>[]) {
    return this.store.write((d) => {
      d.links = d.links.filter((l) => l.story_id !== storyId)
      for (const l of links) d.links.push({ ...l, id: randomUUID(), story_id: storyId })
    })
  }
  async listLinks(storyId: string) {
    return this.data.links.filter((l) => l.story_id === storyId)
  }

  addModeration(a: Omit<ModerationAction, 'id' | 'created_at'>) {
    return this.store.write((d) => {
      const row = { ...a, id: randomUUID(), created_at: now() }
      d.moderation.push(row)
      return row
    })
  }
  async listModeration(storyId: string) {
    return this.data.moderation.filter((a) => a.story_id === storyId).sort(byNewest)
  }
  addReport(r: Omit<ContentReport, 'id' | 'created_at' | 'status' | 'resolution_note' | 'resolved_at'>) {
    return this.store.write((d) => {
      const row: ContentReport = { ...r, id: randomUUID(), status: 'open', resolution_note: null, resolved_at: null, created_at: now() }
      d.reports.push(row)
      return row
    })
  }
  async listReports(status?: ContentReport['status']) {
    return this.data.reports.filter((r) => !status || r.status === status).sort(byNewest)
  }
  updateReport(id: string, patch: Partial<ContentReport>) {
    return this.store.write((d) => Object.assign(find(d.reports, id, 'Report'), patch))
  }
  addSuggestedPlace(s: Omit<SuggestedPlace, 'id' | 'created_at' | 'status' | 'review_note'>) {
    return this.store.write((d) => {
      const row: SuggestedPlace = { ...s, id: randomUUID(), status: 'pending', review_note: null, created_at: now() }
      d.suggested.push(row)
      return row
    })
  }
  async listSuggestedPlaces(status?: SuggestedPlace['status']) {
    return this.data.suggested.filter((r) => !status || r.status === status).sort(byNewest)
  }
  updateSuggestedPlace(id: string, patch: Partial<SuggestedPlace>) {
    return this.store.write((d) => Object.assign(find(d.suggested, id, 'Suggestion'), patch))
  }
  addRemovalRequest(r: Omit<RemovalRequest, 'id' | 'created_at' | 'status'>) {
    return this.store.write((d) => {
      const row: RemovalRequest = { ...r, id: randomUUID(), status: 'open', created_at: now() }
      d.removals.push(row)
      return row
    })
  }
  async listRemovalRequests(status?: RemovalRequest['status']) {
    return this.data.removals.filter((r) => !status || r.status === status).sort(byNewest)
  }
  updateRemovalRequest(id: string, patch: Partial<RemovalRequest>) {
    return this.store.write((d) => Object.assign(find(d.removals, id, 'Request'), patch))
  }

  claimNotification(n: NotificationClaim) {
    return this.store.write((d) => {
      if (d.notifications.some((x) => x.dedupe_key === n.dedupe_key)) return false
      const at = now()
      d.notifications.push({ ...n, status: 'pending', attempts: 1, claimed_at: at, created_at: at })
      return true
    })
  }
  async finishNotification(key: string, status: 'sent' | 'skipped' | 'failed') {
    await this.store.write((d) => {
      const row = d.notifications.find((x) => x.dedupe_key === key)
      if (row) row.status = status
    })
  }
  async listUnsentNotifications(staleBefore: string, maxAttempts: number, limit: number) {
    return this.data.notifications
      .map((x): NotificationRow => ({ ...x, attempts: x.attempts ?? 1, claimed_at: x.claimed_at ?? x.created_at }))
      .filter((x) => x.attempts < maxAttempts && (x.status === 'failed' || (x.status === 'pending' && x.claimed_at < staleBefore)))
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .slice(0, limit)
  }
  reclaimNotification(row: NotificationRow, staleBefore: string) {
    return this.store.write((d) => {
      const x = d.notifications.find((n) => n.dedupe_key === row.dedupe_key)
      if (!x || x.status !== row.status || (x.attempts ?? 1) !== row.attempts) return false
      if (x.status === 'pending' && (x.claimed_at ?? x.created_at) >= staleBefore) return false
      Object.assign(x, { status: 'pending', attempts: row.attempts + 1, claimed_at: now() })
      return true
    })
  }

  // --- Public reads: the same projection the anon key gets from Supabase.
  async listPublished(q: PublishedQuery) {
    const d = this.data
    const words = (q.search ?? '').toLowerCase().split(/\s+/).filter(Boolean)
    let rows = d.stories.filter((s) => s.status === 'published')
    if (q.ids) rows = rows.filter((s) => q.ids!.includes(s.id))
    if (q.featured) rows = rows.filter((s) => s.featured)
    if (q.category) rows = rows.filter((s) => s.category === q.category)
    if (q.decade !== undefined) rows = rows.filter((s) => decadesOf(s).includes(q.decade!))
    if (q.entity)
      rows = rows.filter((s) =>
        d.links.some((l) => l.story_id === s.id && l.entity_type === q.entity!.entity_type && l.entity_id === q.entity!.entity_id),
      )
    if (q.entities) {
      const wanted = new Set(q.entities.map((e) => e.entity_type + ':' + e.entity_id))
      rows = rows.filter((s) => d.links.some((l) => l.story_id === s.id && wanted.has(l.entity_type + ':' + l.entity_id)))
    }
    if (words.length)
      rows = rows.filter((s) => {
        const hay = [s.title, s.excerpt, s.search_text, s.author_byline ?? ''].join(' ').toLowerCase()
        return words.every((w) => hay.includes(w))
      })
    rows.sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''))
    if (q.order === 'featured') {
      const rank = (s: Story) => s.featured_rank ?? Number.MAX_SAFE_INTEGER
      rows.sort((a, b) => rank(a) - rank(b))
    }
    const offset = q.offset ?? 0
    return {
      total: rows.length,
      rows: rows.slice(offset, offset + (q.limit ?? 24)).map((s) => pick(s, LISTING_COLUMNS)),
    }
  }
  async publishedBySlug(slug: string) {
    const s = this.data.stories.find((x) => x.slug === slug && x.status === 'published')
    return s ? pick(s, PUBLISHED_COLUMNS) : null
  }
  async publishedMedia(storyIds: string[]) {
    const d = this.data
    const live = new Set(d.stories.filter((s) => s.status === 'published').map((s) => s.id))
    return d.media
      .filter((m) => storyIds.includes(m.story_id) && live.has(m.story_id) && m.public_r2_key)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((m) => pick(m, PUBLIC_MEDIA_COLUMNS))
  }
  async publishedLinks(storyIds: string[]) {
    const d = this.data
    const live = new Set(d.stories.filter((s) => s.status === 'published').map((s) => s.id))
    return d.links
      .filter((l) => storyIds.includes(l.story_id) && live.has(l.story_id))
      .map((l) => ({ story_id: l.story_id, entity_type: l.entity_type, entity_id: l.entity_id }))
  }
  async publishedLinkIndex(limit: number) {
    const d = this.data
    const live = new Set(d.stories.filter((s) => s.status === 'published').map((s) => s.id))
    return d.links
      .filter((l) => live.has(l.story_id))
      .slice(0, limit)
      .map((l) => ({ story_id: l.story_id, entity_type: l.entity_type, entity_id: l.entity_id }))
  }
  async recentPublicMedia(limit: number) {
    const d = this.data
    const live = new Set(d.stories.filter((s) => s.status === 'published').map((s) => s.id))
    return d.media
      .filter((m) => live.has(m.story_id) && m.public_r2_key)
      .sort(byNewest)
      .slice(0, limit)
      .map((m) => pick(m, PUBLIC_MEDIA_COLUMNS))
  }
}
