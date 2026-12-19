import type { NextRequest } from 'next/server'
import { handle, json, problem } from '@/resident-stories/http'
import { safeNext } from '@/resident-stories/next-path'

export const dynamic = 'force-dynamic'

// The six-digit code from the email, for when the link opens in another browser or device.
export async function POST(req: NextRequest) {
  return handle(
    req,
    async ({ backend }, input) => {
      const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : ''
      const code = typeof input.code === 'string' ? input.code.replace(/\s/g, '') : ''
      if (!/^\d{6,10}$/.test(code)) return problem('The code is the number in your email, six digits long.', 400, 'code')
      const user = await backend.auth.verifyCode(email, code)
      if (!user) return problem('That code did not work. It may have expired. Ask for a new email and try again.', 400, 'code')
      return json({ ok: true, next: safeNext(input.next) })
    },
    { lane: 'verify', perMinute: 10, maxBody: 2000 },
  )
}
