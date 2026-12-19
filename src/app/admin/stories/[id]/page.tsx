import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { eventLinkOptions, islandStoryLinkOptions, placeLinkOptions } from '@/resident-stories/entities'
import { ServiceError } from '@/resident-stories/service'
import { ReviewPanel } from '@/components/resident-stories/admin/review-panel'
import { adminGate, NotAnEditor } from '../../gate'

export const metadata: Metadata = { title: 'Review a story', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'
type Props = { params: Promise<{ id: string }> }

const slim = (o: ReturnType<typeof placeLinkOptions>[number]) => ({
  entity_type: o.entity_type,
  entity_id: o.entity_id,
  label: o.label,
  hint: o.hint,
  aliases: o.aliases,
  href: o.href,
})

export default async function ReviewStory({ params }: Props) {
  const { id } = await params
  const { service, allowed } = await adminGate('/admin/stories/' + encodeURIComponent(id))
  if (!allowed) return <NotAnEditor />
  let detail
  try {
    detail = await service.reviewDetail(id)
  } catch (e) {
    if (e instanceof ServiceError && e.status === 404) notFound()
    throw e
  }
  return <ReviewPanel detail={detail} places={placeLinkOptions().map(slim)} events={eventLinkOptions().map(slim)} histories={islandStoryLinkOptions().map(slim)} />
}
