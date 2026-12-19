// The rules for how a story and its revisions move. Pure functions: the service applies them, the
// tests check them, and both backends behave the same.
//
// A story has one public life (draft, submitted, changes_requested, published, archived, declined)
// and any number of revisions. Only an editor's approval makes a revision public. While a later
// revision waits, the published one stays live and the story stays "published".
import { wordCount } from './rich-text'
import type { Revision, RevisionStatus, Story, StoryContent, StoryStatus } from './types'

export type RevisionAction =
  | 'save'
  | 'reopen'
  | 'submit'
  | 'approve'
  | 'request_changes'
  | 'decline'
  | 'withdraw'

const allowed: Record<RevisionAction, { from: RevisionStatus[]; to: RevisionStatus | null }> = {
  save: { from: ['draft', 'changes_requested'], to: null },
  reopen: { from: ['submitted'], to: 'draft' },
  submit: { from: ['draft', 'changes_requested'], to: 'submitted' },
  approve: { from: ['submitted'], to: 'published' },
  request_changes: { from: ['submitted'], to: 'changes_requested' },
  decline: { from: ['submitted'], to: 'declined' },
  withdraw: { from: ['draft', 'submitted', 'changes_requested'], to: 'withdrawn' },
}

export class LifecycleError extends Error {
  constructor(
    message: string,
    readonly status = 409,
  ) {
    super(message)
    this.name = 'LifecycleError'
  }
}

const messages: Record<RevisionAction, string> = {
  save: 'This version is with an editor. Choose "Edit again" to make more changes.',
  reopen: 'Only a story waiting for review can be taken back to edit.',
  submit: 'This version has already been sent.',
  approve: 'Only a story waiting for review can be published.',
  request_changes: 'Only a story waiting for review can be sent back.',
  decline: 'Only a story waiting for review can be declined.',
  withdraw: 'There is no open version to withdraw.',
}

/** The revision's status after the action, or an error a person can act on. */
export function revisionAfter(action: RevisionAction, current: RevisionStatus): RevisionStatus {
  const rule = allowed[action]
  if (!rule.from.includes(current)) throw new LifecycleError(messages[action])
  return rule.to ?? current
}

export const isLive = (story: Pick<Story, 'status' | 'published_revision_id'>) =>
  story.status === 'published' && !!story.published_revision_id

/** The story's public status after a revision action. */
export function storyAfter(
  action: RevisionAction,
  story: Pick<Story, 'status' | 'published_revision_id'>,
): StoryStatus {
  if (story.status === 'archived' || story.status === 'declined') {
    if (action === 'save' || action === 'submit' || action === 'reopen')
      throw new LifecycleError(
        story.status === 'archived'
          ? 'This story has been taken down. Start a new story, or write to us to restore it.'
          : 'This story was declined. You can start a new story at any time.',
      )
  }
  if (action === 'approve') return 'published'
  // Withdrawing takes the whole story off the site at once: remove first, review after (ADR-0009).
  if (action === 'withdraw') return 'archived'
  if (isLive(story)) return 'published'
  switch (action) {
    case 'save':
      return story.status === 'changes_requested' ? 'changes_requested' : 'draft'
    case 'reopen':
      return 'draft'
    case 'submit':
      return 'submitted'
    case 'request_changes':
      return 'changes_requested'
    case 'decline':
      return 'declined'
  }
  return story.status
}

/** Contributors may write a new revision of a published story. Editors' fields never come along. */
export function canStartRevision(story: Pick<Story, 'status'>) {
  return story.status === 'published'
}

export type StatusLabel = { label: string; detail: string; tone: 'quiet' | 'waiting' | 'action' | 'live' | 'closed' }

/** What a contributor sees on My Stories. Plain words, one line of detail. */
export function contributorStatus(story: Pick<Story, 'status' | 'published_revision_id'>, open: Pick<Revision, 'status'> | null): StatusLabel {
  if (story.status === 'published') {
    if (open?.status === 'submitted')
      return { label: 'Published, edits waiting', detail: 'Your changes are with an editor. The published version stays up meanwhile.', tone: 'waiting' }
    if (open?.status === 'changes_requested')
      return { label: 'Published, edits need a look', detail: 'An editor left a note on your changes. The published version stays up meanwhile.', tone: 'action' }
    if (open?.status === 'draft')
      return { label: 'Published, edits not sent', detail: 'You have unsent changes. The published version stays up until you send them.', tone: 'action' }
    return { label: 'Published', detail: 'Anyone can read this story.', tone: 'live' }
  }
  switch (story.status) {
    case 'draft':
      return { label: 'Draft', detail: 'Only you can see this. Send it for review when you are ready.', tone: 'quiet' }
    case 'submitted':
      return { label: 'Waiting for review', detail: 'An editor will read it soon. You will get an email when it is published.', tone: 'waiting' }
    case 'changes_requested':
      return { label: 'Changes requested', detail: 'An editor left a note. Make the changes, then send it again.', tone: 'action' }
    case 'declined':
      return { label: 'Not published', detail: 'An editor decided not to publish this story.', tone: 'closed' }
    case 'archived':
      return { label: 'Taken down', detail: 'This story is no longer public.', tone: 'closed' }
  }
  return { label: story.status, detail: '', tone: 'quiet' }
}

export const SUBMIT_MIN_WORDS = 30
export const TITLE_MAX = 140

/** Problems that stop a story being sent, in plain words. Empty when it is ready. Used by the
 *  editor in the browser and enforced again by the service. */
export function readiness(content: Pick<StoryContent, 'title' | 'body_doc' | 'media'>): { field: string; message: string }[] {
  const out: { field: string; message: string }[] = []
  if (content.title.trim().length < 3) out.push({ field: 'title', message: 'Add a title.' })
  const words = wordCount(content.body_doc)
  if (words < SUBMIT_MIN_WORDS)
    out.push({ field: 'body', message: `Write a little more. A story needs at least ${SUBMIT_MIN_WORDS} words (you have ${words}).` })
  content.media.forEach((m, i) => {
    if (m.alt_text.trim().length < 3)
      out.push({ field: 'photo-' + m.id, message: `Describe photo ${i + 1} in a few words, for people who cannot see it.` })
  })
  return out
}
