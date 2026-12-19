import type { NextRequest } from 'next/server'
import { handle, json } from '@/resident-stories/http'

export const dynamic = 'force-dynamic'
type Ctx = { params: Promise<{ id: string }> }

/** Step 1 of an upload: the server checks the request and hands back a short-lived upload address. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const { id } = await params
  return handle(req, async ({ service }, input) => json(await service.startUpload(id, input), 201), {
    lane: 'upload',
    perMinute: 40,
    maxBody: 2000,
  })
}
