import type { NextRequest } from 'next/server'
import { cleanName, validName, validPseudonym } from '@/resident-stories/byline'
import { hosted } from '@/community/edition'
import { handle, json, problem } from '@/resident-stories/http'
import { safeNext } from '@/resident-stories/next-path'

export const dynamic = 'force-dynamic'
const emailShape = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/

function origin(req: NextRequest) {
  const site = process.env.NEXT_PUBLIC_SITE_URL
  return hosted() && site ? new URL(site).origin : req.nextUrl.origin
}

// Sends the sign-in email. The same answer is shown whether or not the email was known, except
// when someone chose "Sign in" for an address with no account, which they need to hear plainly.
export async function POST(req: NextRequest) {
  return handle(
    req,
    async ({ backend }, input) => {
      const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : ''
      if (!emailShape.test(email) || email.length > 320) return problem('Please check your email address.', 400, 'email')
      const create = input.mode === 'create'
      let signUp = null
      if (create) {
        const first = cleanName(input.first_name, 60)
        const last = cleanName(input.last_name, 80)
        if (!validName(first, 60)) return problem('Please enter your first name, using letters only.', 400, 'first_name')
        if (!validName(last, 80)) return problem('Please enter your last name, using letters only.', 400, 'last_name')
        const allow = input.allow_pseudonym === true
        const pen = cleanName(input.pseudonym ?? '', 40)
        if (allow && !validPseudonym(pen)) return problem('A pen name needs 2 to 40 letters, with no email or links.', 400, 'pseudonym')
        signUp = { first_name: first, last_name: last, allow_pseudonym: allow && !!pen, pseudonym: allow && pen ? pen : null }
      }
      const callback = new URL('/auth/callback', origin(req))
      callback.searchParams.set('next', safeNext(input.next))
      const sent = await backend.auth.sendLink(email, { signUp, callbackUrl: callback.toString() })
      return json({ sent: true, ...(sent.fixture ? { fixture: sent.fixture } : {}) })
    },
    { lane: 'sign-in', perMinute: 6, maxBody: 4000 },
  )
}
