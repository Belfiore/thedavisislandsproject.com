'use client'
// The order of featured stories on the homepage. Editors move stories up and down and save the
// whole order at once; the server checks that every story is still featured and published.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { api } from '../api'

type Row = { storyId: string; title: string; byline: string; slug: string | null; rank: number | null; quote: string | null; hasCover: boolean }

/** How many featured stories the homepage shows (home-voices.tsx). */
export const HOMEPAGE_SLOTS = 8

export function FeaturedOrder({ stories }: { stories: Row[] }) {
  const router = useRouter()
  const [order, setOrder] = useState(stories)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const changed = order.some((s, i) => s.storyId !== stories[i]?.storyId) || stories.some((s) => s.rank === null)

  if (!stories.length)
    return <p className="rsNote">No story is featured. Feature a published story from its review page and it appears here, and on the homepage.</p>

  function move(from: number, to: number) {
    if (to < 0 || to >= order.length) return
    const next = order.slice()
    const [row] = next.splice(from, 1)
    next.splice(to, 0, row)
    setOrder(next)
    setStatus(`${row.title} moved to position ${to + 1} of ${next.length}.`)
  }
  async function save() {
    setBusy(true)
    setError('')
    const r = await api('/admin/stories/' + order[0].storyId, 'POST', { action: 'order', ids: order.map((s) => s.storyId) })
    setBusy(false)
    if (!r.ok) return setError(r.error)
    setStatus('Order saved. The homepage shows it within a minute.')
    router.refresh()
  }

  return (
    <div className="rsFeaturedOrder">
      <p className="rsNote">
        The homepage shows the first {HOMEPAGE_SLOTS} featured stories in this order, with the editor-approved quote, or the
        opening lines when there is none.
      </p>
      <ol className="rsDash" aria-label="Featured stories, in homepage order">
        {order.map((s, i) => (
          <li key={s.storyId} className="rsDashItem rsOrderItem" data-featured-row={s.storyId}>
            <span className="rsOrderPos" aria-hidden>
              {i + 1}
            </span>
            <div>
              <h2 style={{ fontSize: 22 }}>
                <Link href={'/admin/stories/' + s.storyId}>{s.title}</Link>
              </h2>
              <p className="rsHint">
                {s.byline}
                {i >= HOMEPAGE_SLOTS ? ' · Not shown on the homepage' : ''}
                {s.quote ? ' · Has a quote' : ' · No quote, opening lines shown'}
                {s.hasCover ? '' : ' · No cover photo'}
              </p>
            </div>
            <div className="rsActions">
              <button type="button" className="rsQuiet rsSmall" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move ${s.title} up`}>
                <ArrowUp size={16} aria-hidden />
              </button>
              <button
                type="button"
                className="rsQuiet rsSmall"
                onClick={() => move(i, i + 1)}
                disabled={i === order.length - 1}
                aria-label={`Move ${s.title} down`}
              >
                <ArrowDown size={16} aria-hidden />
              </button>
            </div>
          </li>
        ))}
      </ol>
      {error && (
        <p className="rsAlert" role="alert">
          {error}
        </p>
      )}
      <div className="rsActions">
        <button type="button" className="rsButton rsSmall" onClick={() => void save()} disabled={busy || !changed}>
          {busy ? 'Saving…' : 'Save homepage order'}
        </button>
        <Link className="rsLinkButton" href="/">
          View the homepage
        </Link>
      </div>
      <p className="rsHint" role="status" aria-live="polite">
        {status}
      </p>
    </div>
  )
}
