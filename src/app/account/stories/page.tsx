import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { PenLine } from 'lucide-react'
import { NOT_CONFIGURED } from '@/resident-stories/config'
import { getService } from '@/resident-stories/session'
import { MyStories } from '@/components/resident-stories/my-stories'

export const metadata: Metadata = { title: 'My stories', robots: { index: false, follow: false } }

export default async function Mine() {
  const ctx = await getService()
  if (!ctx)
    return (
      <section className="rsPage rsNarrow">
        <h1>My stories</h1>
        <p className="rsNote">{NOT_CONFIGURED}</p>
      </section>
    )
  if (!ctx.viewer) redirect('/auth/sign-in?next=%2Faccount%2Fstories')
  if (!ctx.viewer.profile) redirect('/account/settings?welcome=1&next=%2Faccount%2Fstories')
  const items = await ctx.service.myStories()
  return (
    <section className="rsPage">
      <p className="eyebrow">Your account</p>
      <h1>My stories</h1>
      <div className="rsActions">
        <Link className="rsButton" href="/stories/write">
          <PenLine size={19} aria-hidden /> Start a new story
        </Link>
        <Link className="rsQuiet" href="/stories/residents/guidelines">How publishing works</Link>
      </div>
      <p className="rsHint" style={{ marginTop: 14 }}>
        Your stories appear as <strong>{ctx.viewer.profile.public_byline}</strong>. <Link className="rsLinkButton" href="/account/settings">Change this</Link>
      </p>
      <MyStories items={items} />
    </section>
  )
}
