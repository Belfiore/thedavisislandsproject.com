import type { NextRequest } from 'next/server'
import { handle, json, problem } from '@/resident-stories/http'

export const dynamic = 'force-dynamic'
type Ctx = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: Ctx) {
  const { id } = await params
  return handle(req, async ({ service }) => json(await service.reviewDetail(id)))
}

// Every action checks the editor role in the database and is written to moderation_actions.
export async function POST(req: NextRequest, { params }: Ctx) {
  const { id } = await params
  return handle(
    req,
    async ({ service }, input) => {
      switch (input.action) {
        case 'approve':
          return json(await service.approve(id, input))
        case 'request_changes':
          await service.requestChanges(id, input)
          break
        case 'decline':
          await service.decline(id, input)
          break
        case 'unpublish':
          await service.unpublish(id, input)
          break
        case 'republish':
          await service.republish(id)
          break
        case 'feature':
          await service.setFeatured(id, input.featured === true)
          break
        case 'quote':
          await service.setQuote(id, input.quote)
          break
        case 'links':
          await service.setLinks(id, input.links)
          break
        case 'cover':
          await service.setCover(id, input.mediaId)
          break
        case 'order':
          // The whole homepage order, first to last. The story in the address is the one moved.
          await service.orderFeatured(input.ids)
          break
        default:
          return problem('Unknown action.', 400)
      }
      return json({ ok: true })
    },
    { maxBody: 20000 },
  )
}
