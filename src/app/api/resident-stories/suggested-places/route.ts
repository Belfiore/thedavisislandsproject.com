import type { NextRequest } from 'next/server'
import { handle, json } from '@/resident-stories/http'

export const dynamic = 'force-dynamic'

// A place not on the list. It waits for an editor and never creates an official place by itself.
export async function POST(req: NextRequest) {
  return handle(req, async ({ service }, input) => {
    const s = await service.suggestPlace(input)
    return json({ id: s.id, name: s.name, status: s.status }, 201)
  }, { lane: 'suggest', perMinute: 10, maxBody: 4000 })
}
