import type { NextRequest } from 'next/server'
import { handle, json, problem } from '@/resident-stories/http'

export const dynamic = 'force-dynamic'

// Reports, suggested places and removal requests.
export async function POST(req: NextRequest) {
  return handle(
    req,
    async ({ service }, input) => {
      if (input.kind === 'report')
        await service.resolveReport(input.id, input.outcome === 'dismissed' ? 'dismissed' : 'resolved', input.note)
      else if (input.kind === 'place')
        await service.reviewPlace(input.id, input.outcome === 'declined' ? 'declined' : 'reviewed', input.note)
      else if (input.kind === 'removal') await service.closeRemoval(input.id, input.note)
      else return problem('Unknown item.', 400)
      return json({ ok: true })
    },
    { maxBody: 6000 },
  )
}
