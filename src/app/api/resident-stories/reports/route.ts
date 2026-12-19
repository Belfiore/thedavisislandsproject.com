import type { NextRequest } from 'next/server'
import { handle, json } from '@/resident-stories/http'

export const dynamic = 'force-dynamic'

// Anyone may report a published story. No account needed. Contact details stay private.
export async function POST(req: NextRequest) {
  return handle(req, async ({ service }, input) => {
    await service.report(input)
    return json({ ok: true }, 201)
  }, { lane: 'report', perMinute: 5, maxBody: 8000 })
}
