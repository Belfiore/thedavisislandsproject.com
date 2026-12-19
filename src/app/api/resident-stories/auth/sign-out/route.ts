import type { NextRequest } from 'next/server'
import { handle, json } from '@/resident-stories/http'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  return handle(req, async ({ backend }) => {
    await backend.auth.signOut()
    return json({ ok: true })
  }, { maxBody: 100 })
}
