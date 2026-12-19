import type { NextRequest } from 'next/server'
import { handle, json } from '@/resident-stories/http'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  return handle(req, async ({ service }) => json({ items: await service.myStories() }))
}

export async function POST(req: NextRequest) {
  return handle(req, async ({ service }, input) => json(await service.createStory({ links: input.links }), 201), {
    lane: 'create-story',
    perMinute: 10,
    maxBody: 8000,
  })
}
