'use client'
// Resident stories in the site search, under their own heading so a personal memory is never
// mistaken for the researched Island Stories. Asked for after a short pause in typing; an answer
// to an older term is thrown away. Says nothing when the service is off or does not answer.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowUpRight, MessageSquareQuote } from 'lucide-react'
import type { StorySummary } from '@/resident-stories/types'

type Found = { term: string; stories: StorySummary[]; total: number }

export function useResidentSearch(term: string): Found | null {
  const [found, setFound] = useState<Found | null>(null)
  const q = term.trim().toLowerCase()
  useEffect(() => {
    if (q.length < 2) return
    const ctrl = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const r = await fetch('/api/resident-stories/public/search?q=' + encodeURIComponent(q), { signal: ctrl.signal })
        if (!r.ok) return
        const data = (await r.json()) as { stories?: StorySummary[]; total?: number; available?: boolean }
        if (data.available && Array.isArray(data.stories)) setFound({ term: q, stories: data.stories, total: data.total ?? data.stories.length })
      } catch {
        // Offline or aborted: the rest of the search still works.
      }
    }, 250)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [q])
  return found && found.term === q ? found : null
}

const placeOf = (s: StorySummary) => s.links.find((l) => l.entity_type !== 'island_story')?.label

export function ResidentSearchResults({ found, term, onNavigate }: { found: Found | null; term: string; onNavigate: () => void }) {
  if (!found?.stories.length) return null
  return (
    <>
      <p className="eyebrow">Resident stories</p>
      {found.stories.map((s) => (
        <Link key={s.id} href={'/stories/residents/' + s.slug} onClick={onNavigate} className="rsSearchHit" data-resident-hit={s.slug}>
          {s.cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.cover.thumb} alt="" width={40} height={40} loading="lazy" decoding="async" />
          ) : (
            <MessageSquareQuote size={18} aria-hidden />
          )}
          <span>
            {s.title}
            <small>
              {['By ' + s.byline, placeOf(s), s.datePrecision !== 'unknown' ? s.dateLabel : null].filter(Boolean).join(' · ')}
            </small>
          </span>
          <ArrowUpRight />
        </Link>
      ))}
      {found.total > found.stories.length && (
        <Link href={'/stories/residents?q=' + encodeURIComponent(term.trim())} onClick={onNavigate}>
          <MessageSquareQuote size={18} aria-hidden />
          <span>All {found.total} matching resident stories</span>
          <ArrowUpRight />
        </Link>
      )}
    </>
  )
}
