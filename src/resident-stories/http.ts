// Server only. Shared pieces for the Resident Stories routes: JSON answers that are never cached,
// a same-origin check on every change, a size-limited JSON body, a small rate limit, and one place
// that turns errors into plain messages.
import { revalidateTag } from 'next/cache'
import { after, NextResponse, type NextRequest } from 'next/server'
import { AuthError } from './auth'
import { NOT_CONFIGURED } from './config'
import { LifecycleError } from './lifecycle'
import { deliver } from './notify'
import { PUBLIC_TAG } from './queries'
import { RepositoryError } from './repository'
import { ServiceError } from './service'
import { getService } from './session'
import { StorageError } from './storage'

const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }

export function json(payload: unknown, status = 200) {
  return NextResponse.json(payload, { status, headers })
}
export function problem(message: string, status = 400, field?: string) {
  return json({ error: message, ...(field ? { field } : {}) }, status)
}
export const notConfigured = () => problem(NOT_CONFIGURED, 503)

/** Changes must come from a page on this site. Browsers always send Origin on these requests. */
export function sameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin')
  if (!origin) return false
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

export async function body(req: Request, max = 400_000): Promise<Record<string, unknown> | null> {
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return null
  const reader = req.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel()
      return null
    }
    text += decoder.decode(value, { stream: true })
  }
  try {
    const parsed = JSON.parse(text + decoder.decode())
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

// Best effort on one server instance. Supabase also limits sign-in emails per address and per hour.
const hits = new Map<string, number[]>()
export function limited(req: NextRequest, lane: string, perMinute: number) {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local'
  const key = lane + ':' + ip
  const since = Date.now() - 60000
  const list = (hits.get(key) ?? []).filter((t) => t > since)
  if (hits.size > 5000) hits.clear()
  if (list.length >= perMinute) return true
  list.push(Date.now())
  hits.set(key, list)
  return false
}

export function failure(error: unknown) {
  if (error instanceof ServiceError) return problem(error.message, error.status, error.field)
  if (error instanceof LifecycleError) return problem(error.message, error.status)
  if (error instanceof AuthError) return problem(error.message, error.status)
  if (error instanceof RepositoryError) return problem(error.status === 404 ? 'We could not find that.' : error.message, error.status)
  if (error instanceof StorageError) return problem('Photo storage is not answering. Please try again in a minute.', 503)
  console.error('[resident-stories]', error)
  return problem('Something went wrong on our side. Your work is safe. Please try again.', 500)
}

type Ctx = NonNullable<Awaited<ReturnType<typeof getService>>>
/**
 * Runs a route with the service for this request. Every change is checked for a same-site origin
 * and a JSON body before anything else happens.
 */
export async function handle(
  req: NextRequest,
  run: (ctx: Ctx, input: Record<string, unknown>) => Promise<NextResponse>,
  opts: { write?: boolean; maxBody?: number; lane?: string; perMinute?: number } = {},
) {
  const write = opts.write ?? req.method !== 'GET'
  if (write && !sameOrigin(req)) return problem('Please use the form on this site.', 403)
  if (opts.lane && limited(req, opts.lane, opts.perMinute ?? 30))
    return problem('That was a lot of requests in a minute. Please wait a moment and try again.', 429)
  let input: Record<string, unknown> = {}
  if (write && req.method !== 'DELETE') {
    const parsed = await body(req, opts.maxBody)
    if (!parsed) return problem('Please check the form and try again.', 400)
    input = parsed
  }
  let ctx: Ctx | null = null
  try {
    ctx = await getService()
    if (!ctx) return notConfigured()
    return await run(ctx, input)
  } catch (error) {
    return failure(error)
  } finally {
    if (ctx) settle(ctx)
  }
}

/**
 * After a change: refresh every cached page that shows stories, at once and without serving the
 * old copy again (a withdrawn story must not linger), then send any emails once the answer is out.
 * Runs even when a change failed part-way, so a half-made change is never hidden by the cache.
 */
function settle({ backend, service }: Ctx) {
  if (service.publicChanged) revalidateTag(PUBLIC_TAG, { expire: 0 })
  const queued = service.notifications.splice(0)
  if (queued.length) after(() => deliver(backend, queued))
}
