import { NextRequest, NextResponse } from 'next/server'
import { places } from '@/content/records'
import type { CommunityStore } from '@/community/store'
import { localEdition } from '@/community/edition'
import {
  authenticated,
  digest,
  editorCookie,
  issueSession,
  localRequest,
  ownerCookie,
  rateLimited,
  signOut,
  storagePath,
  ticket,
  validKey,
} from '@/community/access'
import type { Draft, RevisionDraft } from '@/community/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
function json(payload: unknown, status = 200) {
  return NextResponse.json(payload, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  })
}
function error(message: string, status = 400) {
  return json({ error: message }, status)
}
function session(name: string, token: string, seconds: number, payload: unknown = { ok: true }) {
  const res = json(payload)
  res.cookies.set(name, token, {
    httpOnly: true,
    sameSite: 'strict',
    path: '/api/community',
    maxAge: seconds,
  })
  return res
}
async function withStore(run: (db: CommunityStore) => NextResponse) {
  // Loaded only for a request that has passed the checks below, so a hosted build never loads it.
  const { CommunityStore, StoreError } = await import('@/community/store')
  let db: CommunityStore | undefined
  try {
    db = new CommunityStore(storagePath())
    return run(db)
  } catch (err) {
    if (err instanceof StoreError) return error(err.message, err.status)
    return error('The local archive is temporarily unavailable. Please retry.', 503)
  } finally {
    db?.close()
  }
}
function owner(req: NextRequest) {
  const token = req.cookies.get(ownerCookie)?.value ?? ''
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : ''
}
const denied = () => error('Sign in with the local editor key.', 401)
const inactive = () => error('Community review is only available in the local edition.', 403)
// Away from the local edition the endpoint does not exist: no action, no sign-in, no store.
const absent = () => error('Not found.', 404)
export async function GET(req: NextRequest) {
  if (!localEdition()) return absent()
  if (!localRequest(req)) return inactive()
  const scope = req.nextUrl.searchParams.get('scope')
  if (scope === 'status') return json({ on: true })
  const placeId = req.nextUrl.searchParams.get('place') ?? undefined
  if (placeId && !places.some((p) => p.id === placeId))
    return error('Choose a place in the directory.')
  if (scope === 'review' && !authenticated(req.cookies.get(editorCookie)?.value ?? ''))
    return denied()
  return withStore((db) => {
    if (scope === 'review') return json({ items: db.queue(), revisions: db.revisions() })
    if (scope === 'mine') return json({ items: owner(req) ? db.mine(digest(owner(req))) : [] })
    if (scope === 'public') return json({ items: db.published(placeId) })
    return error('Unknown collection.')
  })
}
async function payload(req: Request) {
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return
  const stream = req.body?.getReader()
  if (!stream) return
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0,
    s = ''
  while (true) {
    const { done, value } = await stream.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > 24000) {
      await stream.cancel()
      return
    }
    s += decoder.decode(value, { stream: true })
  }
  return JSON.parse(s + decoder.decode())
}
export async function POST(req: NextRequest) {
  if (!localEdition()) return absent()
  if (!localRequest(req)) return inactive()
  const input = await payload(req).catch(() => null)
  if (!input || typeof input.action !== 'string') return error('Check the form and try again.')
  const { action, id, version } = input
  if (rateLimited(action))
    return error('Too many changes in a minute. Wait a minute and try again.', 429)
  if (action === 'login') {
    if (!validKey(input.key)) return error('Check your editor key and try again.', 401)
    return session(editorCookie, issueSession(), 3600)
  }
  const token = req.cookies.get(editorCookie)?.value ?? ''
  if (action === 'logout') {
    signOut(token)
    return session(editorCookie, '', 0)
  }
  if (['moderate', 'revise'].includes(action) && !authenticated(token)) return denied()
  if (['edit', 'withdraw', 'moderate'].includes(action) && typeof id !== 'string')
    return error('Select a contribution.')
  const writer = owner(req)
  if ((action === 'edit' || action === 'withdraw') && !writer)
    return error('Use the browser that sent the contribution.', 403)
  return withStore((db) => {
    if (action === 'moderate') {
      db.moderate(id, version, input.status)
      return json({ ok: true })
    }
    if (action === 'withdraw') {
      db.withdraw(id, digest(writer))
      return json({ ok: true })
    }
    const place = places.find((p) => p.id === input.placeId)
    if (!place) return error('Choose a place in the directory.')
    const { placeId, source } = input
    if (action === 'revise') {
      const { eventId, date, text, reason, previousId } = input
      if (eventId !== (place.researchId ?? place.id))
        return error('Choose a key date for this place.')
      const revision: RevisionDraft = { placeId, eventId, date, text, source, reason, previousId }
      return json({ item: db.revise(revision) })
    }
    const { kind, body, when, byline, consent } = input
    const draft: Draft = { kind, placeId, body, when, byline, source, consent }
    if (action === 'submit') {
      const browser = writer || ticket()
      const item = db.submit(draft, digest(browser))
      return session(ownerCookie, browser, 31536000, { item })
    }
    if (action === 'edit') return json({ item: db.edit(id, version, draft, digest(writer)) })
    return error('Unknown action.')
  })
}
