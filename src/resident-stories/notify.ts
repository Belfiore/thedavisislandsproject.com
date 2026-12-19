// Server only. The three transactional emails a contributor gets: we received your story, it is
// published, an editor asked for changes. Nothing else: no newsletters, no reminders.
//
// - Sent only after the change is saved, and after the response, so a slow or failing email never
//   undoes or delays a submission or a publication.
// - Each message has a key (kind, revision, moment) that the database will accept once. A retried
//   request, a double click or two servers racing can only ever send it once.
// - A message that failed, or was cut off mid-send, can be sent again by an editor from the
//   moderation page (ResidentStoriesService.unsentEmails), up to five tries, and only if what it
//   says is still true.
// - Subjects never carry story text. Bodies carry the story's own title, a link to this site, and
//   for changes, the editor's note, because the contributor needs it. Nothing is logged but the kind.
// - No provider configured: nothing is sent and nothing fails. The test fixture writes to its own
//   outbox file and never sends anything anywhere.
import type { Backend } from './backend'
import type { NotificationRequest } from './types'

type Env = Record<string, string | undefined>
export type Email = { to: string; subject: string; text: string; key: string }
export interface Mailer {
  send(email: Email): Promise<void>
}

export const EMAIL_VARS = ['RESEND_API_KEY', 'RESIDENT_STORIES_EMAIL_FROM'] as const
export const emailConfigured = (env: Env = process.env) => EMAIL_VARS.every((n) => !!env[n]?.trim())

/** The site's own address for links in emails. Never taken from a request. */
export const siteOrigin = (env: Env = process.env) =>
  new URL(env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://davisislandsproject.com').origin

/** Resend's HTTP API, called directly: no SDK. Its Idempotency-Key header is a second guard. */
export class ResendMailer implements Mailer {
  constructor(
    private readonly key: string,
    private readonly from: string,
    private readonly replyTo?: string,
  ) {}
  async send(email: Email) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + this.key,
        'Content-Type': 'application/json',
        'Idempotency-Key': email.key.slice(0, 256),
      },
      body: JSON.stringify({
        from: this.from,
        to: [email.to],
        subject: email.subject,
        text: email.text,
        ...(this.replyTo ? { reply_to: this.replyTo } : {}),
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
    if (!r.ok) throw new Error('email provider answered ' + r.status)
  }
}

export function mailerFor(backend: Backend, env: Env = process.env): Mailer | null {
  if (backend.fixture) {
    const store = backend.fixture.store
    return {
      async send(email) {
        await store.write((d) => {
          d.outbox.push({ ...email, at: new Date().toISOString() })
        })
      },
    }
  }
  if (backend.mode === 'supabase' && emailConfigured(env))
    return new ResendMailer(env.RESEND_API_KEY!.trim(), env.RESIDENT_STORIES_EMAIL_FROM!.trim(), env.RESIDENT_STORIES_EMAIL_REPLY_TO?.trim() || undefined)
  return null
}

const SIGN_OFF = '\n\nThe Davis Islands Project\nYou are getting this because you shared a story. It is not a mailing list.'

/** The words of each email. Exported for the tests. */
export function compose(n: NotificationRequest, origin: string): { subject: string; text: string } {
  const link = new URL(n.path, origin).href
  const title = n.title.trim() || 'your story'
  switch (n.kind) {
    case 'submitted':
      return {
        subject: 'We received your story',
        text: `Thank you for sending "${title}".\n\nAn editor will read it soon. Nothing is public until they approve it, and you can still take it back to edit from My stories:\n${link}${SIGN_OFF}`,
      }
    case 'published':
      return {
        subject: 'Your story is published',
        text: `"${title}" is now on the Davis Islands Project:\n${link}\n\nYou can change or withdraw it at any time from My stories.${SIGN_OFF}`,
      }
    case 'changes_requested':
      return {
        subject: 'An editor asked for a change to your story',
        text: `An editor read "${title}" and asked for a change before it is published.\n\nTheir note:\n${(n.note ?? '').trim()}\n\nOpen your story to make the change and send it again:\n${link}${SIGN_OFF}`,
      }
  }
}

export type Delivery = { sent: number; failed: number; skipped: number }

/**
 * Sends what a request queued, and says how it went. Never throws: an email problem must not touch
 * the story. A message sent again (`reclaimed`) keeps its key, so Resend's idempotency check also
 * refuses a second copy of one that did go out before its server stopped (for 24 hours).
 */
export async function deliver(backend: Backend, requests: NotificationRequest[], env: Env = process.env): Promise<Delivery> {
  const tally: Delivery = { sent: 0, failed: 0, skipped: 0 }
  if (!requests.length) return tally
  const mailer = mailerFor(backend, env)
  for (const n of requests) {
    try {
      if (!mailer) continue
      const claimed =
        n.reclaimed ||
        (await backend.repo.claimNotification({
          dedupe_key: n.dedupeKey,
          story_id: n.storyId,
          recipient_id: n.recipientId,
          kind: n.kind,
        }))
      if (!claimed) continue
      const to = await backend.repo.getEmail(n.recipientId)
      if (!to) {
        await backend.repo.finishNotification(n.dedupeKey, 'skipped')
        tally.skipped++
        continue
      }
      const { subject, text } = compose(n, siteOrigin(env))
      try {
        await mailer.send({ to, subject, text, key: n.dedupeKey })
        await backend.repo.finishNotification(n.dedupeKey, 'sent')
        tally.sent++
      } catch (error) {
        console.error('[resident-stories] ' + n.kind + ' email failed:', error instanceof Error ? error.message : 'unknown error')
        await backend.repo.finishNotification(n.dedupeKey, 'failed')
        tally.failed++
      }
    } catch (error) {
      console.error('[resident-stories] ' + n.kind + ' email not recorded:', error instanceof Error ? error.message : 'unknown error')
      tally.failed++
    }
  }
  return tally
}
