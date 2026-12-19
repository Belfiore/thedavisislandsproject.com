import { NextResponse, type NextRequest } from 'next/server'
import { getBackend } from '@/resident-stories/backend'

// Test fixture only: stands in for the public R2 bucket's address.
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  const backend = getBackend()
  if (backend?.mode !== 'fixture') return new NextResponse('Not found', { status: 404 })
  const { key } = await params
  const path = key.map(decodeURIComponent).join('/')
  if (!path.startsWith('stories/')) return new NextResponse('Not found', { status: 404 })
  const bytes = await backend.storage!.get('public', path).catch(() => null)
  if (!bytes) return new NextResponse('Not found', { status: 404 })
  return new NextResponse(Buffer.from(bytes), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=60' } })
}
