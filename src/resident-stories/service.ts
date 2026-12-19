// Server only. Every rule about who may do what to a resident story lives here, and is checked on
// the server for every request: the signed-in user comes from the session, roles come from the
// database, and a story that is not yours answers "not found", never "forbidden", so its existence
// is not revealed. The routes are thin wrappers around these methods.
import { CONSENT_VERSION, EVIDENCE_CLASS } from './types'
import type {
  Category,
  ContentReport,
  LinkRef,
  Media,
  MediaMeta,
  ModerationAction,
  NotificationRequest,
  Profile,
  ReportReason,
  Revision,
  Story,
  StoryContent,
  StoryDoc,
  SuggestedPlace,
  Viewer,
} from './types'
import { CATEGORIES, REPORT_REASONS, RESIDENCY_STATUSES } from './types'
import { PSEUDONYM_MAX, cleanName, publicByline, validName, validPseudonym } from './byline'
import { DateError, toDateInput, toStoryDate, type DateInput } from './dates'
import { cleanLinks } from './entities'
import { LifecycleError, TITLE_MAX, canStartRevision, contributorStatus, isLive, readiness, revisionAfter, storyAfter } from './lifecycle'
import { addressMentions } from './privacy'
import { docText, makeExcerpt, quoteIsFromStory, sanitizeDoc, wordCount } from './rich-text'
import type { NotificationRow, Repository } from './repository'
import { keys, type ObjectStorage } from './storage'
import { EXTENSION, MAX_PHOTOS_PER_STORY, UploadError, checkUploadRequest } from './upload-validation'

export class ServiceError extends Error {
  constructor(
    message: string,
    readonly status = 400,
    readonly field?: string,
  ) {
    super(message)
    this.name = 'ServiceError'
  }
}

const NOT_FOUND = 'We could not find that story.'
/** A message still "sending" after this long was cut off with its server; an editor may send it again. */
export const EMAIL_STALE_MS = 15 * 60 * 1000
/** Tries per email in all, the first included. Matches the check on resident_story_notifications.attempts. */
export const EMAIL_MAX_ATTEMPTS = 5
/** Emails sent again per press: each can take up to ten seconds if the provider is slow. */
export const EMAIL_RETRY_BATCH = 10
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '')

export type EditorPhoto = MediaMeta & {
  preview: string | null
  thumb: string | null
  width: number | null
  height: number | null
  upload_state: Media['upload_state']
}
export type EditorState = {
  story: { id: string; status: Story['status']; slug: string | null; live: boolean }
  revision: {
    id: string | null
    status: Revision['status'] | 'published'
    number: number
    title: string
    body_doc: StoryContent['body_doc']
    category: Category | null
    date: DateInput
    date_label: string
    is_family_story: boolean
    links: LinkRef[]
    editor_note: string | null
    updated_at: string
  }
  photos: EditorPhoto[]
  label: ReturnType<typeof contributorStatus>
}

export type ReviewDetail = {
  story: { id: string; slug: string | null; status: Story['status']; featured: boolean; featuredRank: number | null; quote: string | null; live: boolean; withdrawn: boolean; publishedTitle: string; publishedBody: StoryDoc }
  revision: { id: string; status: Revision['status']; number: number; submittedAt: string | null; editorNote: string | null; consentVersion: string | null; consentedAt: string | null } | null
  content: { title: string; body_doc: StoryDoc; category: Category | null; date_label: string; is_family_story: boolean; links: LinkRef[] } | null
  photos: EditorPhoto[]
  originals: { id: string; original: string | null; bytes: number; mime: string }[]
  contributor: { name: string; byline: string; email: string | null; residency: Profile['residency_status']; years: number | null; familyStory: boolean } | null
  history: ModerationAction[]
  reports: ContentReport[]
  places: SuggestedPlace[]
  /** Address-like phrases in the text that are not public records. Check them before publishing. */
  addresses: string[]
}

export type DraftInput = {
  title?: unknown
  body_doc?: unknown
  category?: unknown
  date?: unknown
  is_family_story?: unknown
  links?: unknown
  media?: unknown
}

export type DashboardItem = {
  id: string
  title: string
  slug: string | null
  status: Story['status']
  label: ReturnType<typeof contributorStatus>
  editorNote: string | null
  updatedAt: string
  photoCount: number
  canEdit: boolean
  canDiscard: boolean
  canWithdraw: boolean
}

function emptyContent(): Omit<StoryContent, 'links' | 'media'> {
  return {
    title: '',
    body_doc: { type: 'doc', content: [] },
    excerpt: '',
    category: null,
    is_family_story: false,
    date_precision: 'unknown',
    date_start: null,
    date_end: null,
    date_label: 'Date not known',
  }
}

export function slugBase(title: string) {
  const base = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
    .replace(/-[^-]*$/, (m) => (m.length < 4 ? '' : m))
    .replace(/-$/, '')
  return base || 'story'
}

export class ResidentStoriesService {
  constructor(
    readonly repo: Repository,
    readonly storage: ObjectStorage | null,
    readonly viewer: Viewer | null,
    readonly clock: () => Date = () => new Date(),
  ) {}

  /** Set by any change to what the public can see. The route then refreshes the cached pages. */
  publicChanged = false
  /** Emails to send once a change is saved. The route sends them after answering (http.ts). */
  readonly notifications: NotificationRequest[] = []

  private now() {
    return this.clock().toISOString()
  }

  // --- Who is asking --------------------------------------------------------------------------
  requireUser(): Viewer {
    if (!this.viewer) throw new ServiceError('Please sign in to continue.', 401)
    return this.viewer
  }
  requireProfile(): Profile {
    const v = this.requireUser()
    if (!v.profile) throw new ServiceError('Please add your name in Account settings first.', 409)
    return v.profile
  }
  /** Admin is read from the database row on every request, never from the browser or a token claim. */
  requireAdmin(): Profile {
    const p = this.requireProfile()
    if (p.role !== 'admin') throw new ServiceError('This page is for the project’s editors.', 403)
    return p
  }
  get isAdmin() {
    return this.viewer?.profile?.role === 'admin'
  }

  private async ownStory(id: unknown): Promise<Story> {
    const viewer = this.requireUser()
    if (typeof id !== 'string' || !uuid.test(id)) throw new ServiceError(NOT_FOUND, 404)
    const story = await this.repo.getStory(id)
    if (!story || story.author_id !== viewer.userId) throw new ServiceError(NOT_FOUND, 404)
    return story
  }
  private async anyStory(id: unknown): Promise<Story> {
    if (typeof id !== 'string' || !uuid.test(id)) throw new ServiceError(NOT_FOUND, 404)
    const story = await this.repo.getStory(id)
    if (!story) throw new ServiceError(NOT_FOUND, 404)
    return story
  }

  // --- Profile --------------------------------------------------------------------------------
  async saveProfile(input: Record<string, unknown>): Promise<Profile> {
    const viewer = this.requireUser()
    const first = cleanName(input.first_name, 60)
    const last = cleanName(input.last_name, 80)
    if (!validName(first, 60)) throw new ServiceError('Please enter your first name, using letters only.', 400, 'first_name')
    if (!validName(last, 80)) throw new ServiceError('Please enter your last name, using letters only.', 400, 'last_name')
    const allow = input.allow_pseudonym === true
    const pen = cleanName(input.pseudonym ?? '', PSEUDONYM_MAX)
    if (allow && !validPseudonym(pen))
      throw new ServiceError('A pen name needs 2 to 40 letters. Please leave out email addresses and links.', 400, 'pseudonym')
    const residency = RESIDENCY_STATUSES.find((r) => r === input.residency_status) ?? null
    const yearsRaw = input.years_on_island
    const years = yearsRaw === '' || yearsRaw === null || yearsRaw === undefined ? null : Number(yearsRaw)
    if (years !== null && (!Number.isInteger(years) || years < 0 || years > 100))
      throw new ServiceError('Years on the island should be a whole number from 0 to 100.', 400, 'years_on_island')
    const draft = { first_name: first, last_name: last, allow_pseudonym: allow && !!pen, pseudonym: pen || null }
    const profile = await this.repo.saveProfile({
      id: viewer.userId,
      ...draft,
      public_byline: publicByline(draft),
      residency_status: residency,
      years_on_island: years,
    })
    // Published stories show the byline as it is now.
    for (const s of await this.repo.listStoriesByAuthor(viewer.userId))
      if (s.author_byline && s.author_byline !== profile.public_byline) {
        await this.repo.updateStory(s.id, { author_byline: profile.public_byline })
        if (s.status === 'published') this.publicChanged = true
      }
    return profile
  }

  // --- My stories -----------------------------------------------------------------------------
  async myStories(): Promise<DashboardItem[]> {
    const viewer = this.requireUser()
    const stories = await this.repo.listStoriesByAuthor(viewer.userId)
    return Promise.all(
      stories.map(async (s) => {
        const open = await this.repo.openRevision(s.id)
        const revisions = open ? [open] : await this.repo.listRevisions(s.id)
        const latest = revisions[0] ?? null
        const media = await this.repo.listMedia(s.id)
        return {
          id: s.id,
          title: open?.title || s.title || latest?.title || 'Untitled story',
          slug: s.status === 'published' ? s.slug : null,
          status: s.status,
          label: contributorStatus(s, open),
          editorNote: latest?.editor_note ?? null,
          updatedAt: open?.updated_at ?? s.updated_at,
          photoCount: media.filter((m) => m.upload_state === 'ready').length,
          canEdit: s.status !== 'archived' && s.status !== 'declined',
          canDiscard: s.status === 'draft' && !s.published_revision_id && !s.submitted_at,
          canWithdraw: s.status !== 'archived' && s.status !== 'declined',
        }
      }),
    )
  }

  async createStory(input: { links?: unknown } = {}): Promise<{ id: string }> {
    const profile = this.requireProfile()
    const mine = await this.repo.listStoriesByAuthor(profile.id)
    if (mine.filter((s) => s.status === 'draft').length >= 20)
      throw new ServiceError('You have 20 drafts already. Please finish or discard one first.', 429)
    const story = await this.repo.createStory(profile.id)
    await this.repo.createRevision({
      ...emptyContent(),
      story_id: story.id,
      author_id: profile.id,
      revision_number: 1,
      status: 'draft',
      links: cleanLinks(input.links),
      media: [],
      editor_note: null,
      consent_version: null,
      consented_at: null,
      submitted_at: null,
      reviewed_at: null,
    })
    return { id: story.id }
  }

  private async photosFor(story: Story, meta: MediaMeta[], includeAll = false): Promise<EditorPhoto[]> {
    const media = await this.repo.listMedia(story.id)
    const byId = new Map(media.map((m) => [m.id, m]))
    const listed = meta.flatMap((m) => (byId.has(m.id) ? [{ meta: m, row: byId.get(m.id)! }] : []))
    if (includeAll)
      for (const m of media)
        if (!meta.some((x) => x.id === m.id) && m.upload_state === 'ready')
          listed.push({ meta: { id: m.id, caption: m.caption, alt_text: m.alt_text, photo_date: m.photo_date, attribution: m.attribution, sort_order: m.sort_order, is_cover: false }, row: m })
    return Promise.all(
      listed.map(async ({ meta: m, row }) => ({
        ...m,
        width: row.width,
        height: row.height,
        upload_state: row.upload_state,
        preview: row.private_display_key && this.storage ? await this.storage.privateUrl(row.private_display_key) : null,
        thumb: row.private_thumb_key && this.storage ? await this.storage.privateUrl(row.private_thumb_key) : null,
      })),
    )
  }

  private async publishedAsContent(story: Story): Promise<StoryContent> {
    const media = (await this.repo.listMedia(story.id)).filter((m) => m.public_r2_key)
    const links = await this.repo.listLinks(story.id)
    return {
      title: story.title,
      body_doc: story.body_doc,
      excerpt: story.excerpt,
      category: story.category,
      is_family_story: story.is_family_story,
      date_precision: story.date_precision,
      date_start: story.date_start,
      date_end: story.date_end,
      date_label: story.date_label,
      links: links.map((l) => ({ entity_type: l.entity_type, entity_id: l.entity_id })),
      media: media.map((m) => ({ id: m.id, caption: m.caption, alt_text: m.alt_text, photo_date: m.photo_date, attribution: m.attribution, sort_order: m.sort_order, is_cover: m.is_cover })),
    }
  }

  private async editorState(story: Story, open: Revision | null): Promise<EditorState> {
    const content = open ?? (isLive(story) ? await this.publishedAsContent(story) : null)
    if (!content) throw new ServiceError(NOT_FOUND, 404)
    return {
      story: { id: story.id, status: story.status, slug: story.status === 'published' ? story.slug : null, live: isLive(story) },
      revision: {
        id: open?.id ?? null,
        status: open?.status ?? 'published',
        number: open?.revision_number ?? 0,
        title: content.title,
        body_doc: content.body_doc,
        category: content.category,
        date: toDateInput(content),
        date_label: content.date_label,
        is_family_story: content.is_family_story,
        links: content.links,
        editor_note: open?.editor_note ?? null,
        updated_at: open?.updated_at ?? story.updated_at,
      },
      photos: await this.photosFor(story, content.media),
      label: contributorStatus(story, open),
    }
  }

  async getEditable(storyId: unknown): Promise<EditorState> {
    const story = await this.ownStory(storyId)
    if (story.status === 'archived' || story.status === 'declined') throw new ServiceError(NOT_FOUND, 404)
    return this.editorState(story, await this.repo.openRevision(story.id))
  }

  /** The contributor's open revision, starting one from the published copy if needed. */
  private async workingRevision(story: Story): Promise<Revision> {
    const open = await this.repo.openRevision(story.id)
    if (open) return open
    if (!canStartRevision(story)) throw new LifecycleError('This story cannot be edited now.')
    const latest = (await this.repo.listRevisions(story.id))[0]
    const content = await this.publishedAsContent(story)
    return this.repo.createRevision({
      ...content,
      story_id: story.id,
      author_id: story.author_id,
      revision_number: (latest?.revision_number ?? 0) + 1,
      status: 'draft',
      editor_note: null,
      consent_version: null,
      consented_at: null,
      submitted_at: null,
      reviewed_at: null,
    })
  }

  private async checkContent(story: Story, input: DraftInput): Promise<Omit<StoryContent, 'excerpt'> & { excerpt: string }> {
    const title = text(input.title, TITLE_MAX * 2)
    if (title.length > TITLE_MAX) throw new ServiceError(`Please keep the title under ${TITLE_MAX} characters.`, 400, 'title')
    const category = CATEGORIES.find(([k]) => k === input.category)?.[0] ?? null
    let date
    try {
      date = toStoryDate((input.date as DateInput) ?? { precision: 'unknown' }, this.clock())
    } catch (e) {
      if (e instanceof DateError) throw new ServiceError(e.message, 400, 'date')
      throw e
    }
    const rows = await this.repo.listMedia(story.id)
    const ready = new Map(rows.filter((m) => m.upload_state === 'ready').map((m) => [m.id, m]))
    const rawMedia = Array.isArray(input.media) ? input.media.slice(0, MAX_PHOTOS_PER_STORY) : []
    const media: MediaMeta[] = []
    for (const raw of rawMedia) {
      if (!raw || typeof raw !== 'object') continue
      const m = raw as Record<string, unknown>
      if (typeof m.id !== 'string' || !ready.has(m.id) || media.some((x) => x.id === m.id)) continue
      media.push({
        id: m.id,
        caption: text(m.caption, 600),
        alt_text: text(m.alt_text, 300),
        photo_date: text(m.photo_date, 60),
        attribution: text(m.attribution, 200),
        sort_order: media.length,
        is_cover: m.is_cover === true,
      })
    }
    // One cover at most. With photos and no choice, the first one.
    const cover = media.findIndex((m) => m.is_cover)
    media.forEach((m, i) => (m.is_cover = cover === -1 ? i === 0 : i === cover))
    const body_doc = sanitizeDoc(input.body_doc, { mediaIds: new Set(media.map((m) => m.id)) })
    return {
      title,
      body_doc,
      excerpt: makeExcerpt(body_doc),
      category,
      ...date,
      is_family_story: input.is_family_story === true,
      links: cleanLinks(input.links),
      media,
    }
  }

  async saveDraft(storyId: unknown, input: DraftInput): Promise<{ revisionId: string; savedAt: string; status: Story['status'] }> {
    const story = await this.ownStory(storyId)
    const nextStatus = storyAfter('save', story)
    const revision = await this.workingRevision(story)
    revisionAfter('save', revision.status)
    // A field left out of the request keeps its saved value; links and photos are never wiped by accident.
    const content = await this.checkContent(story, {
      ...input,
      links: input.links === undefined ? revision.links : input.links,
      media: input.media === undefined ? revision.media : input.media,
    })
    if (new TextEncoder().encode(JSON.stringify(content.body_doc)).length > 350000) throw new ServiceError('This story is too long to save in one piece.', 413)
    const saved = await this.repo.updateRevision(revision.id, content)
    if (nextStatus !== story.status) await this.repo.updateStory(story.id, { status: nextStatus })
    return { revisionId: saved.id, savedAt: saved.updated_at, status: nextStatus }
  }

  async reopen(storyId: unknown) {
    const story = await this.ownStory(storyId)
    const open = await this.repo.openRevision(story.id)
    if (!open) throw new LifecycleError('There is nothing waiting for review.')
    const status = storyAfter('reopen', story)
    await this.repo.updateRevision(open.id, { status: revisionAfter('reopen', open.status), submitted_at: null })
    if (status !== story.status) await this.repo.updateStory(story.id, { status })
  }

  static readiness = readiness

  async submit(storyId: unknown, input: { consent?: unknown; consent_version?: unknown }) {
    this.requireProfile()
    const story = await this.ownStory(storyId)
    if (input.consent !== true)
      throw new ServiceError('Please read and tick the box to confirm you agree before sending.', 400, 'consent')
    if (input.consent_version !== CONSENT_VERSION)
      throw new ServiceError('The wording you agree to has changed since this page opened. Reload the page, read it again and tick the box.', 400, 'consent')
    const open = await this.repo.openRevision(story.id)
    if (!open) throw new LifecycleError('There are no changes to send.')
    const nextRevision = revisionAfter('submit', open.status)
    const nextStory = storyAfter('submit', story)
    const problems = ResidentStoriesService.readiness(open)
    if (problems.length) throw new ServiceError(problems[0].message, 400, problems[0].field)
    const at = this.now()
    await this.repo.updateRevision(open.id, { status: nextRevision, consent_version: CONSENT_VERSION, consented_at: at, submitted_at: at })
    await this.repo.updateStory(story.id, {
      status: nextStory,
      consent_version: CONSENT_VERSION,
      consented_at: at,
      submitted_at: at,
    })
    this.notifications.push({
      kind: 'submitted',
      dedupeKey: `submitted:${open.id}:${at}`,
      storyId: story.id,
      recipientId: story.author_id,
      title: open.title,
      path: '/account/stories',
    })
    return { status: nextStory }
  }

  /** Takes a story off the site at once. Remove first, review after (ADR-0009). */
  async withdraw(storyId: unknown) {
    const viewer = this.requireUser()
    const story = await this.ownStory(storyId)
    if (story.status === 'archived') return
    const open = await this.repo.openRevision(story.id)
    if (open) await this.repo.updateRevision(open.id, { status: revisionAfter('withdraw', open.status) })
    await this.unpublishMedia(story.id)
    await this.repo.updateStory(story.id, { status: 'archived', featured: false, featured_rank: null, withdrawn_at: this.now() })
    if (story.status === 'published') this.publicChanged = true
    await this.repo.addModeration({ story_id: story.id, revision_id: open?.id ?? null, actor_id: viewer.userId, action: 'contributor_withdraw', note: null, detail: {} })
  }

  /** A draft that was never sent can be deleted outright, with its photos. */
  async discard(storyId: unknown) {
    const story = await this.ownStory(storyId)
    if (story.status !== 'draft' || story.published_revision_id || story.submitted_at)
      throw new LifecycleError('Only a draft that was never sent can be deleted. You can withdraw it instead.')
    for (const m of await this.repo.listMedia(story.id)) await this.removeObjects(m)
    await this.repo.deleteStory(story.id)
  }

  // --- Photos ---------------------------------------------------------------------------------
  private requireStorage(): ObjectStorage {
    if (!this.storage) throw new ServiceError('Photo uploads are not switched on yet. You can still write and save your story.', 503)
    return this.storage
  }

  async startUpload(storyId: unknown, input: { fileName?: unknown; mimeType?: unknown; size?: unknown }) {
    const storage = this.requireStorage()
    const story = await this.ownStory(storyId)
    storyAfter('save', story)
    let checked
    try {
      checked = checkUploadRequest(input)
    } catch (e) {
      if (e instanceof UploadError) throw new ServiceError(e.message, e.status)
      throw e
    }
    const existing = await this.repo.listMedia(story.id)
    if (existing.filter((m) => m.upload_state !== 'failed').length >= MAX_PHOTOS_PER_STORY)
      throw new ServiceError(`A story can have up to ${MAX_PHOTOS_PER_STORY} photos.`, 409)
    const id = crypto.randomUUID()
    const original = keys.original(story.id, id, EXTENSION[checked.mimeType])
    const media = await this.repo.createMedia({
      id,
      story_id: story.id,
      author_id: story.author_id,
      original_r2_key: original,
      private_display_key: null,
      private_thumb_key: null,
      public_r2_key: null,
      thumb_r2_key: null,
      mime_type: checked.mimeType,
      byte_size: checked.size,
      sha256: null,
      upload_state: 'pending',
      caption: '',
      photo_date: '',
      attribution: '',
      alt_text: '',
      sort_order: existing.length,
      is_cover: false,
      width: null,
      height: null,
    })
    const target = await storage.presignUpload(original, checked.mimeType, checked.size)
    return { mediaId: media.id, uploadUrl: target.url, headers: target.headers }
  }

  /** Checks the bytes that arrived, strips metadata and makes the private previews. */
  async completeUpload(mediaId: unknown): Promise<EditorPhoto> {
    const storage = this.requireStorage()
    const viewer = this.requireUser()
    if (typeof mediaId !== 'string' || !uuid.test(mediaId)) throw new ServiceError('We could not find that photo.', 404)
    const media = await this.repo.getMedia(mediaId)
    if (!media || media.author_id !== viewer.userId) throw new ServiceError('We could not find that photo.', 404)
    const story = await this.ownStory(media.story_id)
    if (media.upload_state === 'ready') return (await this.photosFor(story, [{ id: media.id, caption: '', alt_text: '', photo_date: '', attribution: '', sort_order: 0, is_cover: false }]))[0]
    const bytes = await storage.get('private', media.original_r2_key)
    if (!bytes) throw new ServiceError('The photo did not finish arriving. Please try again.', 409)
    const { makeDerivatives } = await import('./image-processing')
    try {
      if (bytes.length > media.byte_size)
        throw new UploadError('That photo is larger than it said it would be. Please try again.', 413)
      const out = await makeDerivatives(bytes, media.mime_type)
      const display = keys.privateDisplay(story.id, media.id)
      const thumb = keys.privateThumb(story.id, media.id)
      await storage.put('private', display, out.display, 'image/webp')
      await storage.put('private', thumb, out.thumb, 'image/webp')
      const ready = await this.repo.updateMedia(media.id, {
        upload_state: 'ready',
        private_display_key: display,
        private_thumb_key: thumb,
        width: out.width,
        height: out.height,
        sha256: out.sha256,
        byte_size: bytes.length,
      })
      const meta: MediaMeta = { id: ready.id, caption: '', alt_text: '', photo_date: '', attribution: '', sort_order: ready.sort_order, is_cover: false }
      return (await this.photosFor(story, [meta]))[0]
    } catch (e) {
      // The original is kept only once it has passed. A failed file is deleted at once.
      await storage.remove('private', media.original_r2_key).catch(() => undefined)
      await this.repo.updateMedia(media.id, { upload_state: 'failed' })
      if (e instanceof UploadError) throw new ServiceError(e.message, e.status)
      throw e
    }
  }

  private async removeObjects(m: Media) {
    if (!this.storage) return
    const jobs: Promise<void>[] = [this.storage.remove('private', m.original_r2_key)]
    if (m.private_display_key) jobs.push(this.storage.remove('private', m.private_display_key))
    if (m.private_thumb_key) jobs.push(this.storage.remove('private', m.private_thumb_key))
    if (m.public_r2_key) jobs.push(this.storage.remove('public', m.public_r2_key))
    if (m.thumb_r2_key) jobs.push(this.storage.remove('public', m.thumb_r2_key))
    await Promise.all(jobs.map((j) => j.catch(() => undefined)))
  }

  /** Removes a photo from the working copy. A photo still in the published story stays until the next publication. */
  async removePhoto(mediaId: unknown) {
    const viewer = this.requireUser()
    if (typeof mediaId !== 'string' || !uuid.test(mediaId)) throw new ServiceError('We could not find that photo.', 404)
    const media = await this.repo.getMedia(mediaId)
    if (!media || media.author_id !== viewer.userId) throw new ServiceError('We could not find that photo.', 404)
    const story = await this.ownStory(media.story_id)
    const open = (await this.repo.openRevision(story.id)) ?? (isLive(story) ? await this.workingRevision(story) : null)
    if (open) {
      revisionAfter('save', open.status)
      const doc = { ...open.body_doc, content: open.body_doc.content.filter((b) => !(b.type === 'residentPhoto' && b.attrs.mediaId === media.id)) }
      await this.repo.updateRevision(open.id, { media: open.media.filter((m) => m.id !== media.id), body_doc: doc })
    }
    if (!media.public_r2_key) {
      await this.removeObjects(media)
      await this.repo.deleteMedia(media.id)
    }
  }

  // --- Other requests from contributors and readers -------------------------------------------
  async suggestPlace(input: { story_id?: unknown; name?: unknown; description?: unknown }): Promise<SuggestedPlace> {
    const profile = this.requireProfile()
    const name = text(input.name, 140)
    if (name.length < 2) throw new ServiceError('Please give the place a name.', 400, 'name')
    let storyId: string | null = null
    if (input.story_id) storyId = (await this.ownStory(input.story_id)).id
    return this.repo.addSuggestedPlace({ story_id: storyId, suggested_by: profile.id, name, description: text(input.description, 1000) })
  }

  async requestRemoval(input: { scope?: unknown; story_id?: unknown; details?: unknown }) {
    const viewer = this.requireUser()
    const scope = input.scope === 'story' ? 'story' : input.scope === 'account' ? 'account' : null
    if (!scope) throw new ServiceError('Choose what you would like removed.')
    let storyId: string | null = null
    if (scope === 'story') {
      const story = await this.ownStory(input.story_id)
      storyId = story.id
      // Remove first, review after.
      if (story.status !== 'archived') await this.withdraw(story.id)
    }
    return this.repo.addRemovalRequest({ user_id: viewer.userId, scope, story_id: storyId, details: text(input.details, 2000) })
  }

  async report(input: { story_id?: unknown; reason?: unknown; details?: unknown; contact?: unknown }): Promise<ContentReport> {
    const story = await this.anyStory(input.story_id)
    if (story.status !== 'published') throw new ServiceError(NOT_FOUND, 404)
    const reason = REPORT_REASONS.find((r) => r === input.reason) as ReportReason | undefined
    if (!reason) throw new ServiceError('Choose what the problem is.', 400, 'reason')
    const details = text(input.details, 4000)
    if (details.length < 5) throw new ServiceError('Please tell us a little about the problem.', 400, 'details')
    const contact = text(input.contact, 320) || null
    return this.repo.addReport({ story_id: story.id, reason, details, reporter_id: this.viewer?.userId ?? null, reporter_contact: contact })
  }

  // --- Editors --------------------------------------------------------------------------------
  private async audit(action: string, story: Story | null, revision: Revision | null, note: string | null, detail: Record<string, unknown> = {}) {
    const admin = this.requireAdmin()
    await this.repo.addModeration({ story_id: story?.id ?? null, revision_id: revision?.id ?? null, actor_id: admin.id, action, note, detail })
  }

  async queues() {
    this.requireAdmin()
    const [submitted, changes, published, reports, places, removals] = await Promise.all([
      this.repo.listRevisionsByStatus(['submitted']),
      this.repo.listRevisionsByStatus(['changes_requested']),
      this.repo.listStoriesByStatus(['published']),
      this.repo.listReports('open'),
      this.repo.listSuggestedPlaces('pending'),
      this.repo.listRemovalRequests('open'),
    ])
    const profiles = new Map<string, Profile | null>()
    const who = async (id: string) => {
      if (!profiles.has(id)) profiles.set(id, await this.repo.getProfile(id))
      return profiles.get(id)
    }
    const row = async (r: Revision) => {
      const story = await this.repo.getStory(r.story_id)
      const p = await who(r.author_id)
      return {
        storyId: r.story_id,
        title: r.title || 'Untitled story',
        byline: p?.public_byline ?? '',
        isEdit: !!story && isLive(story),
        submittedAt: r.submitted_at ?? r.updated_at,
        words: wordCount(r.body_doc),
        photos: r.media.length,
      }
    }
    const storyTitle = async (id: string | null) => (id ? (await this.repo.getStory(id))?.title || 'Untitled story' : null)
    return {
      pending: await Promise.all(submitted.map(row)),
      changes: await Promise.all(changes.map(row)),
      published: published.map((s) => ({ storyId: s.id, title: s.title, byline: s.author_byline ?? '', slug: s.slug, featured: s.featured, publishedAt: s.published_at })),
      // The homepage order: ranked stories first, then the rest newest first, as the homepage reads them.
      featured: published
        .filter((s) => s.featured)
        .sort((a, b) => (a.featured_rank ?? 1e9) - (b.featured_rank ?? 1e9) || (b.published_at ?? '').localeCompare(a.published_at ?? ''))
        .map((s) => ({ storyId: s.id, title: s.title, byline: s.author_byline ?? '', slug: s.slug, rank: s.featured_rank, quote: s.approved_homepage_quote, hasCover: !!s.cover_media_id })),
      reports: await Promise.all(reports.map(async (r) => ({ ...r, storyTitle: await storyTitle(r.story_id) }))),
      places: await Promise.all(places.map(async (p) => ({ ...p, byline: (await who(p.suggested_by))?.public_byline ?? '', storyTitle: await storyTitle(p.story_id) }))),
      removals: await Promise.all(removals.map(async (r) => ({ ...r, byline: (await who(r.user_id))?.public_byline ?? '', storyTitle: await storyTitle(r.story_id) }))),
    }
  }

  async reviewDetail(storyId: unknown): Promise<ReviewDetail> {
    this.requireAdmin()
    const story = await this.anyStory(storyId)
    const open = await this.repo.openRevision(story.id)
    const profile = await this.repo.getProfile(story.author_id)
    const email = await this.repo.getEmail(story.author_id)
    const content = open ?? (story.published_revision_id ? await this.publishedAsContent(story) : null)
    const media = await this.repo.listMedia(story.id)
    const originals = await Promise.all(
      media
        .filter((m) => m.upload_state === 'ready')
        .map(async (m) => ({ id: m.id, original: this.storage ? await this.storage.privateUrl(m.original_r2_key, 600) : null, bytes: m.byte_size, mime: m.mime_type })),
    )
    return {
      story: { id: story.id, slug: story.slug, status: story.status, featured: story.featured, featuredRank: story.featured_rank ?? null, quote: story.approved_homepage_quote, live: isLive(story), withdrawn: !!story.withdrawn_at, publishedTitle: story.title, publishedBody: story.body_doc },
      revision: open
        ? { id: open.id, status: open.status, number: open.revision_number, submittedAt: open.submitted_at, editorNote: open.editor_note, consentVersion: open.consent_version, consentedAt: open.consented_at }
        : null,
      content: content
        ? {
            title: content.title,
            body_doc: content.body_doc,
            category: content.category,
            date_label: content.date_label,
            is_family_story: content.is_family_story,
            links: content.links,
          }
        : null,
      photos: content ? await this.photosFor(story, content.media) : [],
      originals,
      contributor: profile
        ? {
            name: `${profile.first_name} ${profile.last_name}`,
            byline: profile.public_byline,
            email,
            residency: profile.residency_status,
            years: profile.years_on_island,
            familyStory: content?.is_family_story ?? false,
          }
        : null,
      history: await this.repo.listModeration(story.id),
      reports: (await this.repo.listReports()).filter((r) => r.story_id === story.id),
      places: (await this.repo.listSuggestedPlaces()).filter((p) => p.story_id === story.id),
      addresses: content ? addressMentions([content.title, docText(content.body_doc), ...(content.media ?? []).map((m) => m.caption)].join('\n')) : [],
    }
  }

  private async submittedRevision(story: Story) {
    const open = await this.repo.openRevision(story.id)
    if (!open || open.status !== 'submitted') throw new LifecycleError('This story is not waiting for review.')
    return open
  }

  private async uniqueSlug(title: string, id: string) {
    const base = slugBase(title)
    for (let i = 0; i < 20; i++) {
      const suffix = i === 0 ? id.replace(/-/g, '').slice(0, 4) : id.replace(/-/g, '').slice(0, 4) + i
      const slug = `${base}-${suffix}`
      if (!(await this.repo.slugTaken(slug))) return slug
    }
    throw new ServiceError('Could not make an address for this story.', 409)
  }

  /** Copies a photo's EXIF-free copies to the public bucket. */
  private async publishMedia(m: Media, meta: MediaMeta) {
    const storage = this.requireStorage()
    let { public_r2_key, thumb_r2_key } = m
    if (!public_r2_key || !thumb_r2_key) {
      if (!m.private_display_key || !m.private_thumb_key) throw new ServiceError('A photo is still being prepared. Try again in a minute.', 409)
      const [display, thumb] = await Promise.all([storage.get('private', m.private_display_key), storage.get('private', m.private_thumb_key)])
      if (!display || !thumb) throw new ServiceError('A photo is missing from storage. Ask the contributor to upload it again.', 409)
      public_r2_key = keys.publicDisplay(m.story_id, m.id)
      thumb_r2_key = keys.publicThumb(m.story_id, m.id)
      await storage.put('public', public_r2_key, display, 'image/webp')
      await storage.put('public', thumb_r2_key, thumb, 'image/webp')
    }
    await this.repo.updateMedia(m.id, {
      public_r2_key,
      thumb_r2_key,
      caption: meta.caption,
      alt_text: meta.alt_text,
      photo_date: meta.photo_date,
      attribution: meta.attribution,
      sort_order: meta.sort_order,
      is_cover: meta.is_cover,
    })
  }

  private async unpublishMedia(storyId: string, keep: Set<string> = new Set()) {
    for (const m of await this.repo.listMedia(storyId)) {
      if (keep.has(m.id) || !m.public_r2_key) continue
      if (this.storage) {
        await this.storage.remove('public', m.public_r2_key).catch(() => undefined)
        if (m.thumb_r2_key) await this.storage.remove('public', m.thumb_r2_key).catch(() => undefined)
      }
      await this.repo.updateMedia(m.id, { public_r2_key: null, thumb_r2_key: null, is_cover: false })
    }
  }

  async approve(storyId: unknown, input: { note?: unknown } = {}) {
    this.requireAdmin()
    const story = await this.anyStory(storyId)
    const open = await this.submittedRevision(story)
    revisionAfter('approve', open.status)
    const status = storyAfter('approve', story)
    const author = await this.repo.getProfile(story.author_id)
    if (!author) throw new ServiceError('The contributor’s profile is missing.', 409)
    const problems = ResidentStoriesService.readiness(open)
    if (problems.length) throw new ServiceError('Not ready to publish: ' + problems[0].message, 409)
    if (!open.consented_at) throw new ServiceError('The contributor has not given consent for this version.', 409)

    const rows = new Map((await this.repo.listMedia(story.id)).map((m) => [m.id, m]))
    const media = open.media.filter((m) => rows.get(m.id)?.upload_state === 'ready')
    for (const meta of media) await this.publishMedia(rows.get(meta.id)!, meta)
    // This is the only open version, so a photo left out of it is no longer needed anywhere:
    // its public copies (if an earlier version had it), previews and original are deleted.
    for (const m of rows.values())
      if (!media.some((x) => x.id === m.id) && m.upload_state !== 'pending') {
        await this.removeObjects(m)
        await this.repo.deleteMedia(m.id)
      }

    const body_doc = sanitizeDoc(open.body_doc, { mediaIds: new Set(media.map((m) => m.id)) })
    const at = this.now()
    const previous = story.published_revision_id
    const slug = story.slug ?? (await this.uniqueSlug(open.title, story.id))
    await this.repo.updateRevision(open.id, { status: 'published', reviewed_at: at, editor_note: text(input.note, 4000) || null })
    if (previous) await this.repo.updateRevision(previous, { status: 'superseded' })
    const contributorLinks = new Set(open.links.map((l) => l.entity_type + ':' + l.entity_id))
    const links = cleanLinks(open.links)
    await this.repo.replaceLinks(
      story.id,
      links.map((l) => ({ ...l, added_by: contributorLinks.has(l.entity_type + ':' + l.entity_id) ? 'contributor' : 'editor' })),
    )
    // The quote must still come from the text now published.
    const quote = story.approved_homepage_quote && quoteIsFromStory(story.approved_homepage_quote, body_doc) ? story.approved_homepage_quote : null
    await this.repo.updateStory(story.id, {
      status,
      slug,
      title: open.title,
      body_doc,
      excerpt: makeExcerpt(body_doc),
      search_text: docText(body_doc).slice(0, 60000),
      category: open.category,
      date_precision: open.date_precision,
      date_start: open.date_start,
      date_end: open.date_end,
      date_label: open.date_label,
      is_family_story: open.is_family_story,
      published_revision_id: open.id,
      published_at: story.published_at ?? at,
      author_byline: author.public_byline,
      cover_media_id: media.find((m) => m.is_cover)?.id ?? null,
      consent_version: open.consent_version,
      consented_at: open.consented_at,
      approved_homepage_quote: quote,
      evidence_class: EVIDENCE_CLASS,
      withdrawn_at: null,
    })
    await this.audit('approve', story, open, text(input.note, 4000) || null, { slug, revision: open.revision_number, photos: media.length })
    this.publicChanged = true
    this.notifications.push({
      kind: 'published',
      dedupeKey: `published:${open.id}`,
      storyId: story.id,
      recipientId: story.author_id,
      title: open.title,
      path: '/stories/residents/' + slug,
    })
    return { slug }
  }

  async requestChanges(storyId: unknown, input: { note?: unknown }) {
    this.requireAdmin()
    const note = text(input.note, 4000)
    if (note.length < 5) throw new ServiceError('Write a short note so the contributor knows what to change.', 400, 'note')
    const story = await this.anyStory(storyId)
    const open = await this.submittedRevision(story)
    const at = this.now()
    await this.repo.updateRevision(open.id, { status: revisionAfter('request_changes', open.status), editor_note: note, reviewed_at: at })
    const status = storyAfter('request_changes', story)
    if (status !== story.status) await this.repo.updateStory(story.id, { status })
    await this.audit('request_changes', story, open, note)
    this.notifications.push({
      kind: 'changes_requested',
      dedupeKey: `changes_requested:${open.id}:${at}`,
      storyId: story.id,
      recipientId: story.author_id,
      title: open.title,
      path: '/stories/write/' + story.id,
      note,
    })
  }

  async decline(storyId: unknown, input: { note?: unknown }) {
    this.requireAdmin()
    const note = text(input.note, 4000)
    if (note.length < 5) throw new ServiceError('Write a short note explaining why.', 400, 'note')
    const story = await this.anyStory(storyId)
    const open = await this.submittedRevision(story)
    await this.repo.updateRevision(open.id, { status: revisionAfter('decline', open.status), editor_note: note, reviewed_at: this.now() })
    const status = storyAfter('decline', story)
    if (status !== story.status) await this.repo.updateStory(story.id, { status })
    await this.audit('decline', story, open, note)
  }

  async unpublish(storyId: unknown, input: { note?: unknown }) {
    this.requireAdmin()
    const note = text(input.note, 4000)
    if (note.length < 5) throw new ServiceError('Write a short note explaining why.', 400, 'note')
    const story = await this.anyStory(storyId)
    if (story.status !== 'published') throw new LifecycleError('This story is not published.')
    await this.unpublishMedia(story.id)
    await this.repo.updateStory(story.id, { status: 'archived', featured: false, featured_rank: null })
    await this.audit('unpublish', story, null, note)
    this.publicChanged = true
  }

  async republish(storyId: unknown) {
    this.requireAdmin()
    const story = await this.anyStory(storyId)
    if (story.status !== 'archived' || !story.published_revision_id || story.withdrawn_at)
      throw new LifecycleError('Only a story an editor took down can be put back. A contributor’s withdrawal stands.')
    const revision = await this.repo.getRevision(story.published_revision_id)
    if (!revision) throw new ServiceError(NOT_FOUND, 404)
    const rows = new Map((await this.repo.listMedia(story.id)).map((m) => [m.id, m]))
    for (const meta of revision.media) if (rows.get(meta.id)?.upload_state === 'ready') await this.publishMedia(rows.get(meta.id)!, meta)
    await this.repo.updateStory(story.id, { status: 'published' })
    await this.audit('republish', story, revision, null)
    this.publicChanged = true
  }

  async setFeatured(storyId: unknown, featured: boolean) {
    this.requireAdmin()
    const story = await this.anyStory(storyId)
    if (featured && story.status !== 'published') throw new LifecycleError('Only a published story can be featured.')
    await this.repo.updateStory(story.id, featured ? { featured } : { featured, featured_rank: null })
    await this.audit(featured ? 'feature' : 'unfeature', story, null, null)
    this.publicChanged = true
  }

  /**
   * The homepage order: the featured stories' ids, first to last. Every id must be a featured,
   * published story; featured stories left out keep no rank and follow the ranked ones, newest first.
   */
  /**
   * Emails that did not go out: failed, or still "sending" long after a server would have finished.
   * Counted for the moderation page; `take` also claims each one for one more try and rebuilds it
   * from the story as it is now. A message that is no longer true (the story was withdrawn, or the
   * writer already sent their changes) is marked skipped instead of sent late.
   */
  async unsentEmails(opts: { take?: boolean } = {}): Promise<{ count: number; requests: NotificationRequest[]; skipped: number }> {
    this.requireAdmin()
    const staleBefore = new Date(Date.parse(this.now()) - EMAIL_STALE_MS).toISOString()
    const rows = await this.repo.listUnsentNotifications(staleBefore, EMAIL_MAX_ATTEMPTS, EMAIL_RETRY_BATCH)
    if (!opts.take) return { count: rows.length, requests: [], skipped: 0 }
    const requests: NotificationRequest[] = []
    let skipped = 0
    for (const row of rows) {
      if (!(await this.repo.reclaimNotification(row, staleBefore))) continue
      const request = await this.stillTrue(row)
      if (request) requests.push({ ...request, reclaimed: true })
      else {
        await this.repo.finishNotification(row.dedupe_key, 'skipped')
        skipped++
      }
    }
    return { count: rows.length, requests, skipped }
  }

  /** The email a logged message stands for, if what it says is still so. Its key is kind:revision[:moment]. */
  private async stillTrue(row: NotificationRow): Promise<NotificationRequest | null> {
    const revisionId = row.dedupe_key.split(':')[1] ?? ''
    const [story, revision] = await Promise.all([this.repo.getStory(row.story_id), uuid.test(revisionId) ? this.repo.getRevision(revisionId) : null])
    if (!story || !revision || revision.story_id !== story.id || story.author_id !== row.recipient_id) return null
    const base = { kind: row.kind, dedupeKey: row.dedupe_key, storyId: story.id, recipientId: row.recipient_id }
    if (row.kind === 'submitted' && revision.status === 'submitted') return { ...base, title: revision.title, path: '/account/stories' }
    if (row.kind === 'changes_requested' && revision.status === 'changes_requested' && revision.editor_note)
      return { ...base, title: revision.title, path: '/stories/write/' + story.id, note: revision.editor_note }
    if (row.kind === 'published' && story.status === 'published' && story.published_revision_id === revision.id && story.slug)
      return { ...base, title: story.title, path: '/stories/residents/' + story.slug }
    return null
  }

  async orderFeatured(ids: unknown) {
    this.requireAdmin()
    if (!Array.isArray(ids) || ids.length > 60 || !ids.every((id) => typeof id === 'string' && uuid.test(id)))
      throw new ServiceError('Please send the featured stories in order.', 400)
    if (new Set(ids).size !== ids.length) throw new ServiceError('A story appears twice in that order.', 400)
    const stories = await Promise.all(ids.map((id) => this.anyStory(id)))
    if (stories.some((s) => !s.featured || s.status !== 'published'))
      throw new LifecycleError('Only featured, published stories can be put in order.')
    for (const [rank, s] of stories.entries()) if (s.featured_rank !== rank) await this.repo.updateStory(s.id, { featured_rank: rank })
    for (const s of await this.repo.listStoriesByStatus(['published']))
      if (s.featured && s.featured_rank !== null && !ids.includes(s.id)) await this.repo.updateStory(s.id, { featured_rank: null })
    await this.audit('set_order', stories[0] ?? null, null, null, { order: ids })
    this.publicChanged = true
  }

  async setQuote(storyId: unknown, quote: unknown) {
    this.requireAdmin()
    const story = await this.anyStory(storyId)
    const q = text(quote, 400)
    if (!q) {
      await this.repo.updateStory(story.id, { approved_homepage_quote: null })
      await this.audit('clear_quote', story, null, null)
      this.publicChanged = true
      return
    }
    if (story.status !== 'published') throw new LifecycleError('Only a published story can give a homepage quote.')
    if (!quoteIsFromStory(q, story.body_doc))
      throw new ServiceError('The quote must be copied exactly from the published story, 12 to 320 characters.', 400, 'quote')
    await this.repo.updateStory(story.id, { approved_homepage_quote: q })
    await this.audit('set_quote', story, null, null, { quote: q })
    this.publicChanged = true
  }

  async setLinks(storyId: unknown, links: unknown) {
    this.requireAdmin()
    const story = await this.anyStory(storyId)
    const clean = cleanLinks(links)
    const open = await this.repo.openRevision(story.id)
    if (open) await this.repo.updateRevision(open.id, { links: clean })
    if (isLive(story)) {
      const before = new Set((await this.repo.listLinks(story.id)).filter((l) => l.added_by === 'contributor').map((l) => l.entity_type + ':' + l.entity_id))
      await this.repo.replaceLinks(story.id, clean.map((l) => ({ ...l, added_by: before.has(l.entity_type + ':' + l.entity_id) ? 'contributor' : 'editor' })))
    }
    await this.audit('set_links', story, open, null, { links: clean })
    if (isLive(story)) this.publicChanged = true
  }

  async setCover(storyId: unknown, mediaId: unknown) {
    this.requireAdmin()
    const story = await this.anyStory(storyId)
    const open = await this.repo.openRevision(story.id)
    if (open) {
      if (!open.media.some((m) => m.id === mediaId)) throw new ServiceError('That photo is not part of this version.', 400)
      await this.repo.updateRevision(open.id, { media: open.media.map((m) => ({ ...m, is_cover: m.id === mediaId })) })
    }
    if (isLive(story)) {
      const media = await this.repo.listMedia(story.id)
      const target = media.find((m) => m.id === mediaId && m.public_r2_key)
      if (target) {
        for (const m of media) if (m.public_r2_key && m.is_cover !== (m.id === target.id)) await this.repo.updateMedia(m.id, { is_cover: m.id === target.id })
        await this.repo.updateStory(story.id, { cover_media_id: target.id })
      } else if (!open) throw new ServiceError('That photo is not part of this story.', 400)
    }
    await this.audit('set_cover', story, open, null, { mediaId })
    if (isLive(story)) this.publicChanged = true
  }

  async resolveReport(id: unknown, outcome: 'resolved' | 'dismissed', note: unknown) {
    this.requireAdmin()
    const report = (await this.repo.listReports()).find((r) => r.id === id)
    if (!report) throw new ServiceError('We could not find that report.', 404)
    await this.repo.updateReport(report.id, { status: outcome, resolution_note: text(note, 2000) || null, resolved_at: this.now() })
    await this.audit(outcome === 'resolved' ? 'resolve_report' : 'dismiss_report', await this.repo.getStory(report.story_id), null, text(note, 2000) || null, { report: report.id })
  }

  async reviewPlace(id: unknown, outcome: 'reviewed' | 'declined', note: unknown) {
    this.requireAdmin()
    const place = (await this.repo.listSuggestedPlaces()).find((p) => p.id === id)
    if (!place) throw new ServiceError('We could not find that suggestion.', 404)
    // Reviewing never creates an official place. That stays a research decision.
    await this.repo.updateSuggestedPlace(place.id, { status: outcome, review_note: text(note, 2000) || null })
    await this.audit(outcome === 'reviewed' ? 'review_place' : 'decline_place', place.story_id ? await this.repo.getStory(place.story_id) : null, null, text(note, 2000) || null, { suggestion: place.id, name: place.name })
  }

  async closeRemoval(id: unknown, note: unknown) {
    this.requireAdmin()
    const request = (await this.repo.listRemovalRequests()).find((r) => r.id === id)
    if (!request) throw new ServiceError('We could not find that request.', 404)
    await this.repo.updateRemovalRequest(request.id, { status: 'done' })
    // Closing a request may follow a take-down done by hand. Refresh the public pages to be sure.
    this.publicChanged = true
    await this.audit('removal_request_done', request.story_id ? await this.repo.getStory(request.story_id) : null, null, text(note, 2000) || null, { request: request.id, scope: request.scope })
  }
}

