// Resident Stories: the shapes shared by the server, the pages and the tests.
//
// Two kinds of record are kept apart on purpose (research/decisions/ADR-0009):
// - The base tables (resident_stories, resident_story_media, resident_story_links) hold only what
//   an editor has published. The public reads these and nothing else.
// - resident_story_revisions holds every version a contributor writes. One open revision per story
//   is the contributor's working copy. A published story stays live, unchanged, while a later
//   revision waits for review.
// Every resident story is a community recollection. It is never verified research.

export const RESIDENCY_STATUSES = ['current', 'former', 'visitor', 'family'] as const
export type ResidencyStatus = (typeof RESIDENCY_STATUSES)[number]

export const ROLES = ['contributor', 'admin'] as const
export type Role = (typeof ROLES)[number]

export const DATE_PRECISIONS = ['exact', 'year', 'approximate', 'decade', 'range', 'unknown'] as const
export type DatePrecision = (typeof DATE_PRECISIONS)[number]

export const STORY_STATUSES = [
  'draft',
  'submitted',
  'changes_requested',
  'published',
  'archived',
  'declined',
] as const
export type StoryStatus = (typeof STORY_STATUSES)[number]

export const REVISION_STATUSES = [
  'draft',
  'submitted',
  'changes_requested',
  'published',
  'superseded',
  'declined',
  'withdrawn',
] as const
export type RevisionStatus = (typeof REVISION_STATUSES)[number]
/** A revision the contributor or an editor can still act on. At most one per story. */
export const OPEN_REVISION: readonly RevisionStatus[] = ['draft', 'submitted', 'changes_requested']

export const ENTITY_TYPES = ['place', 'building', 'business', 'event', 'island_story'] as const
export type EntityType = (typeof ENTITY_TYPES)[number]

export const REPORT_REASONS = ['privacy', 'copyright', 'attribution', 'moderation'] as const
export type ReportReason = (typeof REPORT_REASONS)[number]

/** The single evidence class a resident story can carry. */
export const EVIDENCE_CLASS = 'community_recollection' as const
/**
 * The consent wording a contributor agrees to, recorded with each sent story. The wording is the
 * "Before you send" list in components/resident-stories/editor/story-editor.tsx and the guidelines
 * page; both were approved by the site owner on 2026-12-19. Change this when either changes.
 */
export const CONSENT_VERSION = 'rs-consent-2026-12-19'

export const CATEGORIES = [
  ['growing_up', 'Growing up'],
  ['homes_streets', 'Homes and streets'],
  ['village_business', 'The Village and businesses'],
  ['storms_weather', 'Storms and weather'],
  ['water_boating', 'Water and boating'],
  ['schools_churches', 'Schools and churches'],
  ['clubs_events', 'Clubs, parties and events'],
  ['parks_recreation', 'Parks and recreation'],
  ['hospital_work', 'Hospital and work'],
  ['aviation', 'Airport and flying'],
  ['other', 'Something else'],
] as const
export type Category = (typeof CATEGORIES)[number][0]
export const categoryLabel = (key: string) =>
  CATEGORIES.find(([k]) => k === key)?.[1] ?? 'Something else'

// ---------------------------------------------------------------------------------------------
// Rich text. The body is constrained JSON, never HTML. Node names match TipTap's, so the editor's
// own output can be checked and stored as is after sanitizing (src/resident-stories/rich-text.ts).
export type Mark = { type: 'bold' } | { type: 'italic' } | { type: 'link'; attrs: { href: string } }
export type InlineNode = { type: 'text'; text: string; marks?: Mark[] } | { type: 'hardBreak' }
export type Paragraph = { type: 'paragraph'; content?: InlineNode[] }
export type Heading = { type: 'heading'; attrs: { level: 2 | 3 }; content?: InlineNode[] }
export type ListItem = { type: 'listItem'; content: Paragraph[] }
export type BulletList = { type: 'bulletList'; content: ListItem[] }
export type OrderedList = { type: 'orderedList'; attrs?: { start: number }; content: ListItem[] }
export type Blockquote = { type: 'blockquote'; content: Paragraph[] }
export type PhotoBlock = { type: 'residentPhoto'; attrs: { mediaId: string } }
export type Block = Paragraph | Heading | BulletList | OrderedList | Blockquote | PhotoBlock
export type StoryDoc = { type: 'doc'; content: Block[] }

// ---------------------------------------------------------------------------------------------
export type Profile = {
  id: string
  first_name: string
  last_name: string
  /** Always derived on the server (byline.ts). Never sent by a browser. */
  public_byline: string
  allow_pseudonym: boolean
  pseudonym: string | null
  residency_status: ResidencyStatus | null
  years_on_island: number | null
  role: Role
  created_at: string
  updated_at: string
}

export type StoryDate = {
  date_precision: DatePrecision
  /** ISO date, inclusive. Null when unknown. */
  date_start: string | null
  /** ISO date, exclusive. Null when unknown. */
  date_end: string | null
  date_label: string
}

export type LinkRef = { entity_type: EntityType; entity_id: string }

/** A photo's words as a contributor wrote them in one revision. */
export type MediaMeta = {
  id: string
  caption: string
  alt_text: string
  photo_date: string
  attribution: string
  sort_order: number
  is_cover: boolean
}

/** Content written by a contributor: the parts of a story that go through review. */
export type StoryContent = StoryDate & {
  title: string
  body_doc: StoryDoc
  excerpt: string
  category: Category | null
  is_family_story: boolean
  links: LinkRef[]
  media: MediaMeta[]
}

export type Story = StoryDate & {
  id: string
  slug: string | null
  author_id: string
  /** The published copy. Empty until an editor first publishes the story. */
  title: string
  body_doc: StoryDoc
  excerpt: string
  /** Plain text of the published body, for search. */
  search_text: string
  category: Category | null
  is_family_story: boolean
  status: StoryStatus
  published_revision_id: string | null
  featured: boolean
  /** The homepage order an editor gives a featured story: 0 first. Null sorts after the ranked ones. */
  featured_rank: number | null
  approved_homepage_quote: string | null
  evidence_class: typeof EVIDENCE_CLASS
  consent_version: string | null
  consented_at: string | null
  author_byline: string | null
  cover_media_id: string | null
  submitted_at: string | null
  published_at: string | null
  withdrawn_at: string | null
  created_at: string
  updated_at: string
}

export type Revision = StoryContent & {
  id: string
  story_id: string
  author_id: string
  revision_number: number
  status: RevisionStatus
  editor_note: string | null
  consent_version: string | null
  consented_at: string | null
  submitted_at: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export type Media = {
  id: string
  story_id: string
  author_id: string
  /** Private bucket. Never public. */
  original_r2_key: string
  /** Private bucket: EXIF-free derivatives for the contributor's and editors' previews. */
  private_display_key: string | null
  private_thumb_key: string | null
  /** Public bucket, set only while the photo belongs to a published story. */
  public_r2_key: string | null
  thumb_r2_key: string | null
  mime_type: string
  byte_size: number
  sha256: string | null
  upload_state: 'pending' | 'ready' | 'failed'
  /** The published words, copied from the revision an editor approved. */
  caption: string
  photo_date: string
  attribution: string
  alt_text: string
  sort_order: number
  is_cover: boolean
  width: number | null
  height: number | null
  created_at: string
}

export type StoryLink = LinkRef & { id: string; story_id: string; added_by: 'contributor' | 'editor' }

export type ModerationAction = {
  id: string
  story_id: string | null
  revision_id: string | null
  actor_id: string
  action: string
  note: string | null
  detail: Record<string, unknown>
  created_at: string
}

export type ContentReport = {
  id: string
  story_id: string
  reason: ReportReason
  details: string
  reporter_id: string | null
  /** Private. Never shown publicly. */
  reporter_contact: string | null
  status: 'open' | 'resolved' | 'dismissed'
  resolution_note: string | null
  created_at: string
  resolved_at: string | null
}

export type SuggestedPlace = {
  id: string
  story_id: string | null
  suggested_by: string
  name: string
  description: string
  status: 'pending' | 'reviewed' | 'declined'
  review_note: string | null
  created_at: string
}

export type RemovalRequest = {
  id: string
  user_id: string
  scope: 'account' | 'story'
  story_id: string | null
  details: string
  status: 'open' | 'done' | 'declined'
  created_at: string
}

// ---------------------------------------------------------------------------------------------
// What readers see. Only these shapes leave the server for a public page.
export type PublicPhoto = {
  id: string
  src: string
  thumb: string
  caption: string
  alt: string
  photoDate: string
  attribution: string
  width: number | null
  height: number | null
}
export type PublicLink = LinkRef & { label: string; href: string | null }
export type PublicStory = {
  id: string
  slug: string
  title: string
  excerpt: string
  body: StoryDoc
  category: Category | null
  dateLabel: string
  datePrecision: DatePrecision
  dateStart: string | null
  dateEnd: string | null
  isFamilyStory: boolean
  byline: string
  featured: boolean
  publishedAt: string
  updatedAt: string
  cover: PublicPhoto | null
  photos: PublicPhoto[]
  links: PublicLink[]
}
/** A story card: no body, so lists stay small. */
export type StorySummary = Omit<PublicStory, 'body' | 'photos'> & {
  photoCount: number
  /** A sentence an editor copied exactly from the published story for the homepage. Null if none. */
  quote: string | null
  featuredRank: number | null
}

export const NOTIFICATION_KINDS = ['submitted', 'published', 'changes_requested'] as const
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number]
/** A transactional email the service asks for once a change has been saved. Sent after the response. */
export type NotificationRequest = {
  kind: NotificationKind
  /** Unique per message: a retried request makes the same key, and the second send is refused. */
  dedupeKey: string
  storyId: string
  recipientId: string
  title: string
  /** Where the email links to, as a path on this site. */
  path: string
  /** For changes_requested: the editor's note, written for the contributor. */
  note?: string
  /** Set by ResidentStoriesService.unsentEmails: the row is already taken for this try, so deliver does not claim it again. */
  reclaimed?: boolean
}

export type Viewer = {
  userId: string
  email: string
  profile: Profile | null
}

/**
 * One record's memories as a map panel shows them: the ids it answers to and how many published
 * stories it has. Worked out on the server from the link index, so the map's own code needs no
 * catalogs to know where memories are.
 */
export type MemoryGroup = {
  key: string
  name: string
  heading: string
  refs: LinkRef[]
  count: number
}
/** Memories for the atlas: by landmark slug on /explore, by Village building id on /village. */
export type AtlasMemories = {
  landmarks?: Record<string, MemoryGroup>
  buildings?: Record<string, MemoryGroup[]>
}
