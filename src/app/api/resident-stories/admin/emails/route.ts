import type { NextRequest } from 'next/server'
import { handle, json } from '@/resident-stories/http'
import { deliver, mailerFor } from '@/resident-stories/notify'

export const dynamic = 'force-dynamic'
// Up to ten emails, each allowed ten seconds by the provider call.
export const maxDuration = 120

// Editors only: send again the emails to contributors that failed or were cut off. Sent while the
// editor waits, so the page can say how it went.
export async function POST(req: NextRequest) {
  return handle(
    req,
    async ({ backend, service }) => {
      if (!mailerFor(backend)) {
        await service.unsentEmails() // still editors only
        return json({ sent: 0, failed: 0, skipped: 0, configured: false })
      }
      const { requests, skipped } = await service.unsentEmails({ take: true })
      const tally = await deliver(backend, requests)
      return json({ ...tally, skipped: tally.skipped + skipped, configured: true })
    },
    { maxBody: 200 },
  )
}
