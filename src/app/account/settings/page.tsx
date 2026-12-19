import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { NOT_CONFIGURED } from '@/resident-stories/config'
import { safeNext } from '@/resident-stories/next-path'
import { getService } from '@/resident-stories/session'
import { SettingsForm } from '@/components/resident-stories/settings-form'

export const metadata: Metadata = { title: 'Account settings', robots: { index: false, follow: false } }
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function Settings({ searchParams }: Props) {
  const q = await searchParams
  const welcome = q.welcome === '1'
  const next = safeNext(typeof q.next === 'string' ? q.next : undefined, '')
  const ctx = await getService()
  if (!ctx)
    return (
      <section className="rsPage rsNarrow">
        <h1>Account settings</h1>
        <p className="rsNote">{NOT_CONFIGURED}</p>
      </section>
    )
  if (!ctx.viewer) redirect('/auth/sign-in?next=' + encodeURIComponent('/account/settings'))
  const p = ctx.viewer.profile
  return (
    <section className="rsPage">
      <p className="eyebrow">Your account</p>
      <h1>{welcome ? 'Welcome. One more step.' : 'Account settings'}</h1>
      {welcome && <p className="rsLede" style={{ marginBottom: 26 }}>Tell us your name so we can show it on your stories the way you choose.</p>}
      <SettingsForm
        email={ctx.viewer.email}
        next={next}
        initial={{
          first_name: p?.first_name ?? '',
          last_name: p?.last_name ?? '',
          allow_pseudonym: p?.allow_pseudonym ?? false,
          pseudonym: p?.pseudonym ?? '',
          residency_status: p?.residency_status ?? '',
          years_on_island: p?.years_on_island == null ? '' : String(p.years_on_island),
        }}
      />
    </section>
  )
}
