import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { photos, archiveUrl, sources, type Source, type PhotoId } from '@/content/records'
import { type Story } from '@/content/stories'

export function Photo({
  id,
  compact = false,
  linked = !compact,
}: {
  id: PhotoId
  compact?: boolean
  linked?: boolean
}) {
  const [alt, date] = photos[id]
  return (
    <figure className={compact ? 'compact' : ''}>
      <div className="photo">
        {!linked ? (
          <img src={'/archive/' + id + '.jpg'} loading="lazy" alt={alt} />
        ) : (
          <Link href={'/archive/' + id} aria-label={'View photograph · ' + alt}>
            <img src={'/archive/' + id + '.jpg'} loading="lazy" alt={alt} />
          </Link>
        )}
      </div>
      <figcaption>
        {!compact && (
          <>
            {alt} · {date}
            <br />
          </>
        )}
        <a href={archiveUrl(id)} target="_blank" rel="noreferrer">
          {!compact && 'Burgert Brothers · '}Courtesy, Tampa-Hillsborough County Public Library
          System
        </a>
      </figcaption>
    </figure>
  )
}
export function Citations({ items }: { items: Source[] }) {
  return (
    <section className="citations">
      <h2>Sources</h2>
      {[...new Set(items)].map((k) => (
        <a key={k} href={sources[k][1]}>
          {sources[k][0]} <ArrowUpRight size={15} />
        </a>
      ))}
    </section>
  )
}
export function StoryList({ items }: { items: Story[] }) {
  return (
    <div className="stories">
      {items.map((s) => (
        <article key={s.id}>
          <Photo id={s.photo} compact />
          <p className="eyebrow">
            {s.topic} <span> / </span> {photos[s.photo][1].slice(-4)}
          </p>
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
