import type { Metadata } from 'next'
import Link from 'next/link'
import { localEdition } from '@/community/edition'
import { AdminItems } from '@/components/resident-stories/admin/admin-items'
import { FeaturedOrder } from '@/components/resident-stories/admin/featured-order'
import { RetryEmails } from '@/components/resident-stories/admin/retry-emails'
import { adminGate, NotAnEditor } from './gate'

export const metadata: Metadata = { title: 'Moderation', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

const QUEUES = [
  ['pending', 'Waiting for review'],
  ['changes', 'Changes requested'],
  ['published', 'Published'],
  ['featured', 'Homepage'],
  ['reports', 'Reported'],
  ['places', 'Suggested places'],
  ['removals', 'Removal requests'],
] as const
type Queue = (typeof QUEUES)[number][0]
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''

export default async function Moderation({ searchParams }: Props) {
  const q = await searchParams
  const queue: Queue = QUEUES.find(([k]) => k === q.queue)?.[0] ?? 'pending'
  const { service, allowed } = await adminGate('/admin' + (q.queue ? '?queue=' + queue : ''))
  if (!allowed) return <NotAnEditor />
  const [data, unsent] = await Promise.all([service.queues(), service.unsentEmails()])
  const counts: Record<Queue, number> = {
    pending: data.pending.length,
    changes: data.changes.length,
    published: data.published.length,
    featured: data.featured.length,
    reports: data.reports.length,
    places: data.places.length,
    removals: data.removals.length,
  }
  const rows = queue === 'pending' ? data.pending : queue === 'changes' ? data.changes : []
  return (
    <section className="rsPage">
      <p className="eyebrow">Resident Stories</p>
      <h1>Moderation</h1>
      <p className="rsLede">
        Read each story in full before approving. Contributor details on these pages are private and never published.
      </p>
      {unsent.count > 0 && <RetryEmails count={unsent.count} />}
      <nav className="rsAdminTabs" aria-label="Queues">
        {QUEUES.map(([k, label]) => (
          <Link key={k} href={'/admin?queue=' + k} aria-current={k === queue ? 'page' : undefined}>
            {label} <b>{counts[k]}</b>
          </Link>
        ))}
      </nav>

      {(queue === 'pending' || queue === 'changes') &&
        (rows.length ? (
          <table className="rsTable">
            <thead>
              <tr>
                <th scope="col">Story</th>
                <th scope="col">Byline</th>
                <th scope="col">{queue === 'pending' ? 'Sent' : 'Sent back'}</th>
                <th scope="col">Length</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.storyId}>
                  <td>
                    <Link href={'/admin/stories/' + r.storyId}>{r.title}</Link>
                    {r.isEdit && <span className="rsHint"> · Edit to a published story</span>}
                  </td>
                  <td>{r.byline}</td>
                  <td>{when(r.submittedAt)}</td>
                  <td>
                    {r.words} words{r.photos ? `, ${r.photos} ${r.photos === 1 ? 'photo' : 'photos'}` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="rsNote">{queue === 'pending' ? 'Nothing is waiting for review.' : 'No stories are waiting on their writers.'}</p>
        ))}

      {queue === 'published' &&
        (data.published.length ? (
          <table className="rsTable">
            <thead>
              <tr>
                <th scope="col">Story</th>
                <th scope="col">Byline</th>
                <th scope="col">Published</th>
                <th scope="col">Public page</th>
              </tr>
            </thead>
            <tbody>
              {data.published.map((s) => (
                <tr key={s.storyId}>
                  <td>
                    <Link href={'/admin/stories/' + s.storyId}>{s.title}</Link>
                    {s.featured && <span className="rsHint"> · Featured</span>}
                  </td>
                  <td>{s.byline}</td>
                  <td>{when(s.publishedAt)}</td>
                  <td>{s.slug && <Link href={'/stories/residents/' + s.slug}>View</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="rsNote">No resident stories are published yet.</p>
        ))}

      {queue === 'featured' && <FeaturedOrder stories={data.featured} />}

      {queue === 'reports' && (
        <AdminItems
          kind="report"
          empty="No open reports."
          items={data.reports.map((r) => ({
            id: r.id,
            title: r.storyTitle ?? 'A story',
            href: '/admin/stories/' + r.story_id,
            lines: [`Reason: ${r.reason}`, r.details, r.reporter_contact ? 'Contact (private): ' + r.reporter_contact : '', 'Sent ' + when(r.created_at)],
          }))}
        />
      )}
      {queue === 'places' && (
        <AdminItems
          kind="place"
          empty="No places are waiting."
          items={data.places.map((p) => ({
            id: p.id,
            title: p.name,
            href: p.story_id ? '/admin/stories/' + p.story_id : null,
            lines: [p.description, `Suggested by ${p.byline}${p.storyTitle ? ' for “' + p.storyTitle + '”' : ''}`, 'Sent ' + when(p.created_at), 'Marking it reviewed does not add a place to the site. New places are a research decision.'],
          }))}
        />
      )}
      {queue === 'removals' && (
        <AdminItems
          kind="removal"
          empty="No removal requests are open."
          items={data.removals.map((r) => ({
            id: r.id,
            title: r.scope === 'account' ? 'Remove my account and stories' : 'Remove a story: ' + (r.storyTitle ?? ''),
            href: r.story_id ? '/admin/stories/' + r.story_id : null,
            lines: [r.details, `From ${r.byline}`, 'Sent ' + when(r.created_at), r.scope === 'story' ? 'The story was taken down when the request was made.' : 'Delete the account in Supabase Auth, then mark this done.'],
          }))}
        />
      )}
      {localEdition() && (
        <p className="rsHint" style={{ marginTop: 40 }}>
          The local edition’s place memories are reviewed at <Link href="/admin/local">the local review desk</Link>.
        </p>
      )}
    </section>
  )
}
