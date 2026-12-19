import { NextResponse, type NextRequest } from 'next/server'
import { getBackend } from '@/resident-stories/backend'
import { safeNext } from '@/resident-stories/next-path'
import { viewerFor } from '@/resident-stories/session'

export const dynamic = 'force-dynamic'

// The link in the sign-in email lands here. It finishes sign-in, then returns the person to where
// they were (a story they were writing, a place they came from), or to sign-in with a plain note.
export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get('next'))
  const backend = getBackend()
  const back = (problem: string) => {
    const url = new URL('/auth/sign-in', req.nextUrl.origin)
    url.searchParams.set('problem', problem)
    url.searchParams.set('next', next)
    return NextResponse.redirect(url, 303)
  }
  if (!backend) return back('closed')
  try {
    const user = await backend.auth.callback(req.nextUrl.searchParams)
    if (!user) return back('expired')
    const viewer = await viewerFor(backend, user)
    // Someone who signed in without giving their name is asked for it first, then sent on.
    if (!viewer.profile) {
      const url = new URL('/account/settings', req.nextUrl.origin)
      url.searchParams.set('welcome', '1')
      url.searchParams.set('next', next)
      return NextResponse.redirect(url, 303)
    }
  } catch {
    return back('expired')
  }
  return NextResponse.redirect(new URL(next, req.nextUrl.origin), 303)
}
