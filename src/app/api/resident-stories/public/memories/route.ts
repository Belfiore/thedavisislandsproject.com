import { NextResponse, type NextRequest } from 'next/server'
import { memoriesByEntity } from '@/resident-stories/queries'
import { ENTITY_TYPES, type EntityType, type LinkRef } from '@/resident-stories/types'

// Public: published stories for the records a map drawer or Village building shows, grouped by
// record. Reads the shared cache (queries.ts), so a drawer opening costs no database query unless
// stories changed. Only published stories, only their public fields.
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const refs: LinkRef[] = req.nextUrl.searchParams
    .getAll('ref')
    .slice(0, 40)
    .flatMap((raw) => {
      const at = raw.indexOf(':')
      const type = raw.slice(0, at) as EntityType
      return at > 0 && ENTITY_TYPES.includes(type) ? [{ entity_type: type, entity_id: raw.slice(at + 1) }] : []
    })
  const per = Math.min(6, Math.max(1, Number(req.nextUrl.searchParams.get('per')) || 3))
  const result = await memoriesByEntity(refs, per)
  return NextResponse.json(result, {
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
}
