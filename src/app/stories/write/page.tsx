import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { NOT_CONFIGURED } from '@/resident-stories/config'
import { writeContext } from '@/resident-stories/write-context'
import { getService } from '@/resident-stories/session'
import { StartStory } from '@/components/resident-stories/start-story'

export const metadata: Metadata = { title: 'Write a story', robots: { index: false, follow: false } }
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const KIND: Record<string, string> = { place: 'place', building: 'building', business: 'business', event: 'event', story: 'Island Story' }
const list = (names: string[]) => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1)

export default async function Write({ searchParams }: Props) {
  const q = await searchParams
  // Only records that exist are carried, through sign-in and onboarding, as a cleaned query.
  const context = writeContext(q)
  const here = '/stories/write' + context.query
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
  const links = context.links.map((o) => ({ entity_type: o.entity_type, entity_id: o.entity_id }))
  return (
    <section className="rsPage rsNarrow">
      <p className="eyebrow">Resident Stories</p>
      <h1>Share your story</h1>
      <p className="rsLede">
        Write it the way you would tell it. A few paragraphs is plenty. Your work saves as you go, and nothing is public
        until you send it and an editor reads it.
      </p>
      {context.links.length > 0 && (
        <p className="rsNote" style={{ marginTop: 22 }} data-write-context={links.map((l) => l.entity_type + ':' + l.entity_id).join(' ')}>
          Your story will be linked to <strong>{list(context.links.map((o) => o.label))}</strong>. You can change this while you write.
        </p>
      )}
      {context.unknown.length > 0 && (
        <p className="rsNote" style={{ marginTop: 12 }} data-write-unknown>
          We could not find the {list(context.unknown.map((n) => KIND[n] ?? n))} that link pointed to, so nothing is linked for it.
          You can choose places and events while you write.
        </p>
      )}
      <div style={{ marginTop: 28 }}>
        <StartStory links={links} from={context.from} />
      </div>
      {context.from && (
        <p style={{ marginTop: 14 }}>
          <Link href={context.from} className="rsLinkButton">Back to the page you came from</Link>
        </p>
      )}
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
