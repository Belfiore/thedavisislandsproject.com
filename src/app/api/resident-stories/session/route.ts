import { NextResponse } from 'next/server'
import { backendMode, photosAvailable } from '@/resident-stories/config'
import { getService } from '@/resident-stories/session'

export const dynamic = 'force-dynamic'

// What the header needs: is sharing switched on, and who (if anyone) is signed in. No private data.
export async function GET() {
  const headers = { 'Cache-Control': 'private, no-store' }
  if (backendMode() === 'unconfigured') return NextResponse.json({ configured: false, user: null }, { headers })
  try {
    const ctx = await getService()
    const v = ctx?.viewer
    return NextResponse.json(
      {
        configured: true,
        photos: photosAvailable(),
        user: v
          ? { byline: v.profile?.public_byline ?? null, firstName: v.profile?.first_name ?? null, admin: v.profile?.role === 'admin', needsProfile: !v.profile }
          : null,
      },
      { headers },
    )
  } catch {
    return NextResponse.json({ configured: true, user: null }, { headers })
  }
}
