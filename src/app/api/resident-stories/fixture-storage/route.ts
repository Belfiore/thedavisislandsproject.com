import { revalidateTag } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'
import { getBackend } from '@/resident-stories/backend'
import { PUBLIC_TAG } from '@/resident-stories/queries'
import { MAX_UPLOAD_BYTES } from '@/resident-stories/upload-validation'

// Test fixture only: stands in for R2's signed upload and download addresses. Absent (404) unless
// the fixture backend is active, which it never is on a host (config.ts).
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function fixture() {
  const backend = getBackend()
  return backend?.mode === 'fixture' && backend.fixture ? backend : null
}

export async function PUT(req: NextRequest) {
  const backend = fixture()
  if (!backend) return new NextResponse('Not found', { status: 404 })
  const token = req.nextUrl.searchParams.get('upload') ?? ''
  const ticket = backend.fixture!.store.read().uploads.find((u) => u.token === token && u.expires > Date.now() && u.mime !== 'read')
  if (!ticket) return new NextResponse('Upload link expired', { status: 403 })
  if (req.headers.get('content-type') !== ticket.mime) return new NextResponse('Wrong content type', { status: 403 })
  const bytes = new Uint8Array(await req.arrayBuffer())
  if (bytes.length > Math.min(ticket.size, MAX_UPLOAD_BYTES)) return new NextResponse('Too large', { status: 413 })
  await backend.storage!.put('private', ticket.key, bytes, ticket.mime)
  return new NextResponse(null, { status: 200 })
}

export async function GET(req: NextRequest) {
  const backend = fixture()
  if (!backend) return new NextResponse('Not found', { status: 404 })
  const token = req.nextUrl.searchParams.get('read') ?? ''
  const ticket = backend.fixture!.store.read().uploads.find((u) => u.token === token && u.expires > Date.now() && u.mime === 'read')
  if (!ticket) return new NextResponse('Link expired', { status: 403 })
  const bytes = await backend.storage!.get('private', ticket.key)
  if (!bytes) return new NextResponse('Not found', { status: 404 })
  return new NextResponse(Buffer.from(bytes), {
    headers: { 'Content-Type': ticket.key.endsWith('.webp') ? 'image/webp' : 'application/octet-stream', 'Cache-Control': 'private, no-store' },
  })
}

// Test fixture only: the browser tests start from a fresh store, so pages built before it (and
// cached from an earlier run) are refreshed first. A host never has the fixture, so never this.
export async function POST(req: NextRequest) {
  if (!fixture() || req.nextUrl.searchParams.get('refresh') !== '1') return new NextResponse('Not found', { status: 404 })
  revalidateTag(PUBLIC_TAG, { expire: 0 })
  return new NextResponse(null, { status: 204 })
}
