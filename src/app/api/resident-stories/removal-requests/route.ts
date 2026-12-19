import type { NextRequest } from 'next/server'
import { handle, json } from '@/resident-stories/http'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  return handle(req, async ({ service }, input) => {
    await service.requestRemoval(input)
    return json({ ok: true }, 201)
  }, { lane: 'removal', perMinute: 5, maxBody: 4000 })
}
