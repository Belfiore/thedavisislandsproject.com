// Who may open the moderation console. Decided on the server for every request, from the
// profiles row in the database. A host without Resident Stories configured answers 404, as it
// always has; the local edition's own review desk lives at /admin/local.
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { localEdition } from '@/community/edition'
import { getService } from '@/resident-stories/session'

export async function adminGate(here: string) {
  await connection()
  const ctx = await getService()
  if (!ctx) {
    if (localEdition()) redirect('/admin/local')
    notFound()
  }
  if (!ctx.viewer) redirect('/auth/sign-in?next=' + encodeURIComponent(here))
  return { ...ctx, allowed: ctx.service.isAdmin }
}

export function NotAnEditor() {
  return (
    <section className="rsPage rsNarrow">
      <h1>This page is for the project’s editors</h1>
      <p className="rsLede">
        Your account can write and share stories. Reviewing them is done by the project’s editors.
      </p>
    </section>
  )
}
