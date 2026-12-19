import type { NextRequest } from 'next/server'
import { handle, json } from '@/resident-stories/http'

export const dynamic = 'force-dynamic'
type Ctx = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: Ctx) {
  const { id } = await params
  return handle(req, async ({ service }) => json(await service.getEditable(id)))
}

/** Saves the working copy. Autosave calls this every few seconds while someone writes. */
export async function PUT(req: NextRequest, { params }: Ctx) {
  const { id } = await params
  return handle(req, async ({ service }, input) => json(await service.saveDraft(id, input)), {
    lane: 'save',
    perMinute: 90,
    maxBody: 600_000,
  })
}

/** Deletes a draft that was never sent. */
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { id } = await params
  return handle(req, async ({ service }) => {
    await service.discard(id)
    return json({ ok: true })
  })
}
