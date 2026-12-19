import type { NextRequest } from 'next/server'
import { handle, json } from '@/resident-stories/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60
type Ctx = { params: Promise<{ id: string }> }

/** Step 2 of an upload: check the bytes that arrived, strip EXIF and GPS, make the previews. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const { id } = await params
  return handle(req, async ({ service }) => json({ photo: await service.completeUpload(id) }), {
    lane: 'upload-complete',
    perMinute: 40,
    maxBody: 200,
  })
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { id } = await params
  return handle(req, async ({ service }) => {
    await service.removePhoto(id)
    return json({ ok: true })
  })
}
