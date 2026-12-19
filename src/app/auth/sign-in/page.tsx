import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { backendMode } from '@/resident-stories/config'
import { safeNext } from '@/resident-stories/next-path'
import { getService } from '@/resident-stories/session'
import { eventOption, linkOptionForPlaceParam } from '@/resident-stories/entities'
import { SignInForm } from '@/components/resident-stories/sign-in-form'
import { NOT_CONFIGURED } from '@/resident-stories/config'

export const metadata: Metadata = {
  title: 'Sign in or create an account',
  robots: { index: false, follow: false },
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export default async function SignIn({ searchParams }: Props) {
  const q = await searchParams
  const mode = one(q.mode) === 'create' ? 'create' : 'sign-in'
  // A place or event the person came from is carried through, so they return to it.
  const place = linkOptionForPlaceParam(one(q.place))
  const event = eventOption(one(q.event))
  let next = safeNext(one(q.next), '/account/stories')
  if (place || event) {
    const url = new URL(next, 'https://x.invalid')
    if (place) url.searchParams.set('place', place.entity_id)
    if (event) url.searchParams.set('event', event.entity_id)
    next = url.pathname + url.search
  }
  const configured = backendMode() !== 'unconfigured'
  if (configured) {
    const ctx = await getService()
    if (ctx?.viewer) redirect(ctx.viewer.profile ? next : '/account/settings?welcome=1&next=' + encodeURIComponent(next))
  }
  const problem = one(q.problem)
  return (
    <section className="rsPage">
      <p className="eyebrow">Resident Stories</p>
      <h1>{mode === 'create' ? 'Create an account' : 'Sign in'}</h1>
      {!configured ? (
        <p className="rsNote rsNarrow">{NOT_CONFIGURED}</p>
      ) : (
        <SignInForm
          mode={mode}
          next={next}
          context={place?.label ?? event?.label ?? null}
          problem={problem === 'expired' ? 'That sign-in link has expired or was already used. Ask for a new one below.' : problem === 'closed' ? NOT_CONFIGURED : null}
        />
      )}
    </section>
  )
}
