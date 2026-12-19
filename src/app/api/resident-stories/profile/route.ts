import type { NextRequest } from 'next/server'
import { handle, json, problem } from '@/resident-stories/http'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  return handle(req, async ({ viewer }) => {
    if (!viewer) return problem('Please sign in to continue.', 401)
    const p = viewer.profile
    return json({
      email: viewer.email,
      profile: p && {
        first_name: p.first_name,
        last_name: p.last_name,
        public_byline: p.public_byline,
        allow_pseudonym: p.allow_pseudonym,
        pseudonym: p.pseudonym,
        residency_status: p.residency_status,
        years_on_island: p.years_on_island,
      },
    })
  })
}

export async function PUT(req: NextRequest) {
  return handle(req, async ({ service }, input) => {
    const p = await service.saveProfile(input)
    return json({ profile: { public_byline: p.public_byline } })
  }, { maxBody: 4000 })
}
