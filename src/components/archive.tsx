import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { photos, photograph } from '@/content/photographs'
import type { Story } from '@/content/stories'
import { ArchiveImage } from './archive-image'
export function Photo({
  id,
  compact = false,
  linked = !compact,
}: {
  id: number
  compact?: boolean
  linked?: boolean
}) {
  const item = photograph(id)
  const picture = <ArchiveImage id={id} />
  return (
    <figure
      className={compact ? 'compact' : ''}
      data-asset-id={item.assetId}
      data-claim-id={item.claimId}
    >
      <div className="photo">
        {linked ? (
          <Link href={'/archive/' + id} aria-label={'View photograph · ' + item.title}>
            {picture}
          </Link>
        ) : (
          picture
        )}
      </div>
      <figcaption>
        {!compact && (
          <>
            <span>
              {item.assetId === 'ast-0036' ? 'Disputed catalog date' : 'Catalog'} · {item.title} ·{' '}
              {photos[id][1]}
            </span>
            <br />
          </>
        )}
        <a href={item.url} data-source-id={item.sources[0]} target="_blank" rel="noreferrer">
          {item.credit}
        </a>
      </figcaption>
    </figure>
  )
}
export function StoryList({ items }: { items: Story[] }) {
  return (
    <div className="stories">
      {items.map((s) => (
        <article key={s.id}>
          {s.photo ? (
            <Photo id={s.photo} compact />
          ) : (
            <div className="storyQuestion" aria-hidden="true">
              ?
            </div>
          )}
          <p className="eyebrow">{s.topic}</p>
          <h3>
            <Link href={'/stories/' + s.slug}>
              {s.title}
              <ArrowUpRight size={22} />
            </Link>
          </h3>
        </article>
      ))}
    </div>
  )
}
