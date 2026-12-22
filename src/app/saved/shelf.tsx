'use client'
import Link from 'next/link'
import { places, photos } from '@/content/records'
import { stories } from '@/content/stories'
import { collection } from '@/content/photographs'
import { dateOf, timelineHref, timelineIndex } from '@/content/timeline-index'
import { Save, useSaved } from '@/components/bookmark'
import { ArrowUpRight } from 'lucide-react'
const directory = [
  ...places.map((p) => ({ id: p.id, label: p.name, href: '/places/' + p.slug, kind: 'Place' })),
  ...stories.map((s) => ({ id: s.id, label: s.title, href: '/stories/' + s.slug, kind: 'Story' })),
  ...collection.map(({ id }) => ({
    id: 'A' + id,
    label: photos[id][0],
    href: '/archive/' + id,
    kind: 'Photograph',
  })),
  // A card of the island timeline, saved from its Save button as T:<slug>.
  ...timelineIndex.map((e) => ({
    id: 'T:' + e.slug,
    label: e.title,
    href: timelineHref(e.slug),
    kind: 'Timeline moment · ' + dateOf(e),
  })),
]
export function Shelf() {
  const saved = useSaved()
  const items = saved?.flatMap((k) => directory.filter((d) => k === d.id))
  if (!items) return <p>Checking this browser…</p>
  return (
    <>
      <p className="deck">
        {items.length
          ? 'These bookmarks are kept in this browser.'
          : 'Save places, photographs and stories here as you explore. You can save moments from the timeline too.'}
      </p>
      {items.map((item) => (
        <article key={item.id} className="entry">
          {/* The timeline is never prefetched: its page and first photograph are large. */}
          <Link href={item.href} prefetch={item.href.startsWith('/timeline') ? false : undefined}>
            <span>
              {item.label}
              <ArrowUpRight size={19} />
              <small>{item.kind}</small>
            </span>
          </Link>
          <Save id={item.id} />
        </article>
      ))}
      <div className="actions">
        <Link className="primary" href="/archive">
          Browse photographs
        </Link>
        <Link className="secondary" href="/places">
          Browse places
        </Link>
      </div>
    </>
  )
}
