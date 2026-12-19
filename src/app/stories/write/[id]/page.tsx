import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { NOT_CONFIGURED, photosAvailable } from '@/resident-stories/config'
import { eventLinkOptions, islandStoryLinkOptions, placeLinkOptions } from '@/resident-stories/entities'
import { safeFrom } from '@/resident-stories/write-context'
import { ServiceError } from '@/resident-stories/service'
import { getService } from '@/resident-stories/session'
import { CONSENT_VERSION } from '@/resident-stories/types'
import { StoryEditor, type EditorOption } from '@/components/resident-stories/editor/story-editor'

export const metadata: Metadata = { title: 'Write your story', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'
type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

const slim = (o: ReturnType<typeof placeLinkOptions>[number]): EditorOption => ({
  entity_type: o.entity_type,
  entity_id: o.entity_id,
  label: o.label,
  hint: o.hint,
  aliases: o.aliases,
  href: o.href,
})

export default async function EditStory({ params, searchParams }: Props) {
  const { id } = await params
  const q = await searchParams
  // Only a path on this site, never the writing pages, sign-in or another site.
  const from = safeFrom(typeof q.from === 'string' ? q.from : null)
  const here = '/stories/write/' + encodeURIComponent(id) + (from ? '?from=' + encodeURIComponent(from) : '')
  const ctx = await getService()
  if (!ctx)
    return (
      <section className="rsPage rsNarrow">
        <h1>Share your story</h1>
        <p className="rsNote">{NOT_CONFIGURED}</p>
      </section>
    )
  if (!ctx.viewer) redirect('/auth/sign-in?next=' + encodeURIComponent(here))
  if (!ctx.viewer.profile) redirect('/account/settings?welcome=1&next=' + encodeURIComponent(here))
  let state
  try {
    state = await ctx.service.getEditable(id)
  } catch (e) {
    // Someone else's story, a deleted one, or a made-up id all look the same: not found.
    if (e instanceof ServiceError && (e.status === 404 || e.status === 403)) notFound()
    throw e
  }
  return (
    <StoryEditor
      state={state}
      byline={ctx.viewer.profile.public_byline}
      places={placeLinkOptions().map(slim)}
      events={eventLinkOptions().map(slim)}
      histories={islandStoryLinkOptions().map(slim)}
      from={from}
      photosEnabled={photosAvailable() && ctx.backend.storage !== null}
      consentVersion={CONSENT_VERSION}
    />
  )
}
