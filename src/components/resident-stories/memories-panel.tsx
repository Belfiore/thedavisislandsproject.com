'use client'
// Memories in the map's side panels: a landmark's drawer on /explore and a building's record in the
// Village. The page already knows which records have stories (memory-maps.ts), so a record with
// none costs no request at all, and a record with some asks once for its cards.
//
// Changing selection quickly is safe: each request is cancelled when the selection changes, and an
// answer is only shown if it is for the records still selected.
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { PenLine, RotateCcw } from 'lucide-react'
import { writeHref } from '@/resident-stories/write-href'
import type { MemoryGroup, StorySummary } from '@/resident-stories/types'
import { ResidentStoryCard } from './cards'

type Loaded = { key: string; groups: Record<string, { stories: StorySummary[]; total: number }> }
const refKey = (r: { entity_type: string; entity_id: string }) => r.entity_type + ':' + r.entity_id

export function MemoriesPanel({
  groups: given,
  from,
  title,
  invite,
  headingLevel = 3,
}: {
  /** The record first, then any others shown with it (the businesses in a building). */
  groups: MemoryGroup[]
  /** The page to come back to after writing. */
  from: string
  /** The section's heading when there are stories. */
  title?: string
  /** The question when there are none. */
  invite?: string
  headingLevel?: 3 | 4
}) {
  // A record with no stable id cannot be linked or asked about.
  const groups = useMemo(() => given.filter((g) => g.refs.length > 0), [given])
  const withStories = useMemo(() => groups.filter((g) => g.count > 0), [groups])
  const key = withStories.map((g) => g.key).join('|')
  const [loaded, setLoaded] = useState<Loaded>()
  const [failed, setFailed] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const [about, setAbout] = useState(0)

  // The request as a string, so the effect runs when the records change and not on every render.
  const query = useMemo(() => {
    const q = new URLSearchParams({ per: '3' })
    for (const g of withStories) for (const r of g.refs) q.append('ref', refKey(r))
    return q.toString()
  }, [withStories])

  useEffect(() => {
    if (!key) return
    const ask = new AbortController()
    fetch('/api/resident-stories/public/memories?' + query, { signal: ask.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { groups: Loaded['groups']; available: boolean }) => {
        if (!data.available) throw new Error('unavailable')
        setLoaded({ key, groups: data.groups })
        setFailed(undefined)
      })
      .catch((e) => {
        if (!ask.signal.aborted) setFailed(key)
        void e
      })
    return () => ask.abort()
  }, [key, query, attempt])

  if (!groups.length) return null
  const H = `h${headingLevel}` as 'h3' | 'h4'
  const H2 = `h${headingLevel + 1}` as 'h4' | 'h5'
  const target = groups[about] ?? groups[0]

  // One quiet way to add a memory. With several records (a building and its shops), the writer
  // says which one it is about, so a story about a shop is not filed under the building.
  const share = (
    <div className="rsMemShare">
      {groups.length > 1 ? (
        <label className="rsMemChoose">
          <span>What is your memory about?</span>
          <select value={about} onChange={(e) => setAbout(Number(e.target.value))}>
            {groups.map((g, i) => (
              <option key={g.key} value={i}>
                {i === 0 ? 'This building' : g.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <span>{invite ?? `Have a memory of ${target.name}?`}</span>
      )}
      <Link className="rsInlineLink" href={writeHref(target.refs[0], from)} data-share-link={refKey(target.refs[0])}>
        <PenLine size={16} aria-hidden /> Share your story
      </Link>
    </div>
  )

  if (!withStories.length)
    return (
      <section className="rsMemPanel empty" aria-label="Resident stories" data-memories="0">
        {share}
      </section>
    )

  const ready = loaded?.key === key ? loaded : undefined
  const total = withStories.reduce((n, g) => n + g.count, 0)
  return (
    <section className="rsMemPanel" aria-labelledby="rs-panel-title" data-memories={total} aria-busy={!ready && failed !== key}>
      <p className="rsLabel">Resident stories</p>
      <H id="rs-panel-title">{title ?? withStories[0].heading}</H>
      {failed === key ? (
        <p className="rsMemError" role="status">
          The stories did not load.{' '}
          <button type="button" className="rsLinkButton" onClick={() => setAttempt((n) => n + 1)}>
            <RotateCcw size={14} aria-hidden /> Try again
          </button>
        </p>
      ) : (
        withStories.map((g) => {
          const seen = new Set<string>()
          const stories = ready
            ? g.refs.flatMap((r) => ready.groups[refKey(r)]?.stories ?? []).filter((s) => !seen.has(s.id) && !!seen.add(s.id)).slice(0, 3)
            : []
          return (
            <div key={g.key} className="rsMemGroup" data-memory-group={g.key}>
              {(withStories.length > 1 || g !== groups[0]) && <H2>{g.heading}</H2>}
              <div className="rsMinis" role="list" aria-label={g.heading}>
                {ready
                  ? stories.map((s) => (
                      <div role="listitem" key={s.id}>
                        <ResidentStoryCard story={s} compact headingLevel={4} />
                      </div>
                    ))
                  : Array.from({ length: Math.min(g.count, 3) }, (_, i) => <div key={i} className="rsMini placeholder" aria-hidden="true" />)}
              </div>
              {g.count > 3 && (
                <Link className="rsInlineLink" href={'/stories/residents?about=' + encodeURIComponent(refKey(g.refs[0]))}>
                  All {g.count} stories
                </Link>
              )}
            </div>
          )
        })
      )}
      {share}
    </section>
  )
}
