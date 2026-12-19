import type { NextRequest } from 'next/server'
import { handle, json } from '@/resident-stories/http'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  return handle(req, async ({ service }) => json(await service.queues()))
}
