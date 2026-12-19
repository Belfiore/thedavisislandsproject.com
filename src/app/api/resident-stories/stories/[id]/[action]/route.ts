import type { NextRequest } from 'next/server'
import { handle, json, problem } from '@/resident-stories/http'

export const dynamic = 'force-dynamic'
type Ctx = { params: Promise<{ id: string; action: string }> }

// Send for review, take back to edit, or take a story down.
export async function POST(req: NextRequest, { params }: Ctx) {
  const { id, action } = await params
  return handle(
    req,
    async ({ service }, input) => {
      if (action === 'submit') return json(await service.submit(id, input))
      if (action === 'reopen') return json((await service.reopen(id), { ok: true }))
      if (action === 'withdraw') return json((await service.withdraw(id), { ok: true }))
      return problem('Unknown action.', 404)
    },
    { lane: 'story-action', perMinute: 20, maxBody: 2000 },
  )
}
