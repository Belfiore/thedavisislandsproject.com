import { NextResponse, type NextRequest } from 'next/server'
import { searchStories } from '@/resident-stories/queries'
import { limited } from '@/resident-stories/http'

// Public: the site search's resident stories. Published stories only, matched on their title,
// excerpt, public byline and text (never drafts, pending changes, private names or email
// addresses), a few at a time.
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  if (limited(req, 'search', 90)) return NextResponse.json({ stories: [], total: 0, available: false }, { status: 429 })
  const q = (req.nextUrl.searchParams.get('q') ?? '').slice(0, 80)
  const { stories, total, available } = await searchStories(q.trim().toLowerCase(), 5)
  return NextResponse.json(
    { stories, total, available },
    { headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } },
  )
}
