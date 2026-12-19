import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { NOT_CONFIGURED } from '@/resident-stories/config'
import { eventOption, linkOptionForPlaceParam } from '@/resident-stories/entities'
import { getService } from '@/resident-stories/session'
import { StartStory } from '@/components/resident-stories/start-story'

export const metadata: Metadata = { title: 'Write a story', robots: { index: false, follow: false } }
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export default async function Write({ searchParams }: Props) {
  const q = await searchParams
  const place = linkOptionForPlaceParam(one(q.place))
  const event = eventOption(one(q.event))
  const here = '/stories/write' + (place || event ? '?' + new URLSearchParams({ ...(place ? { place: place.entity_id } : {}), ...(event ? { event: event.entity_id } : {}) }) : '')
  const ctx = await getService()
  if (!ctx)
    return (
      <section className="rsPage rsNarrow">
        <p className="eyebrow">Resident Stories</p>
        <h1>Share your story</h1>
        <p className="rsNote">{NOT_CONFIGURED}</p>
      </section>
    )
  if (!ctx.viewer) redirect('/auth/sign-in?next=' + encodeURIComponent(here))
  if (!ctx.viewer.profile) redirect('/account/settings?welcome=1&next=' + encodeURIComponent(here))
  const drafts = (await ctx.service.myStories()).filter((s) => s.status === 'draft' || s.status === 'changes_requested')
  const links = [...(place ? [{ entity_type: place.entity_type, entity_id: place.entity_id }] : []), ...(event ? [{ entity_type: event.entity_type, entity_id: event.entity_id }] : [])]
  return (
    <section className="rsPage rsNarrow">
      <p className="eyebrow">Resident Stories</p>
      <h1>Share your story</h1>
      <p className="rsLede">
        Write it the way you would tell it. A few paragraphs is plenty. Your work saves as you go, and nothing is public
        until you send it and an editor reads it.
      </p>
      {(place || event) && (
        <p className="rsNote" style={{ marginTop: 22 }}>
          Your story will be linked to <strong>{[place?.label, event?.label].filter(Boolean).join(' and ')}</strong>. You can change this while you write.
        </p>
      )}
      <div style={{ marginTop: 28 }}>
        <StartStory links={links} />
      </div>
      {drafts.length > 0 && (
        <div className="rsSection">
          <h2 style={{ fontSize: 30, marginBottom: 12 }}>Or pick up where you left off</h2>
          <ul className="rsDash">
            {drafts.map((d) => (
              <li key={d.id} className="rsDashItem">
                <span className="rsStatus" data-tone={d.label.tone}>{d.label.label}</span>
                <Link href={`/stories/write/${d.id}`} className="rsLinkButton" style={{ fontSize: 20 }}>{d.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
