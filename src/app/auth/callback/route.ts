import { NextResponse, type NextRequest } from 'next/server'
import { getBackend } from '@/resident-stories/backend'
import { safeNext } from '@/resident-stories/next-path'
import { viewerFor } from '@/resident-stories/session'

export const dynamic = 'force-dynamic'

// The link in the sign-in email lands here. It finishes sign-in, then returns the person to where
// they were (a story they were writing, a place they came from), or to sign-in with a plain note.
// Redirects use a path, not an absolute address: behind a proxy or `next start`, the server's own
// idea of its origin (localhost) can differ from the one the browser used, and the session cookie
// belongs to the browser's.
const go = (path: string, params: Record<string, string> = {}) => {
  const q = new URLSearchParams(params).toString()
  return new NextResponse(null, { status: 303, headers: { Location: path + (q ? '?' + q : '') } })
}

export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get('next'))
  const backend = getBackend()
  const back = (problem: string) => go('/auth/sign-in', { problem, next })
  if (!backend) return back('closed')
  try {
    const user = await backend.auth.callback(req.nextUrl.searchParams)
    if (!user) return back('expired')
    const viewer = await viewerFor(backend, user)
    // Someone who signed in without giving their name is asked for it first, then sent on.
    if (!viewer.profile) return go('/account/settings', { welcome: '1', next })
  } catch {
    return back('expired')
  }
  return go(next)
}
