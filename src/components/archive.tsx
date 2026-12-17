import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { photos, photograph } from '@/content/photographs'
import type { Story } from '@/content/stories'
import { StoryArt } from './story-art'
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
export function StoryCover({ story, compact = false }: { story: Story; compact?: boolean }) {
  return 'photo' in story ? (
    <Photo id={story.photo} compact={compact} />
  ) : (
    <figure className={compact ? 'compact' : ''}>
      <StoryArt scene={story.illustration} />
      <figcaption>Illustration · The Davis Islands Project</figcaption>
    </figure>
  )
}

export function StoryList({ items, collection = false }: { items: Story[]; collection?: boolean }) {
  const Heading = collection ? 'h2' : 'h3'
  return (
    <div className="stories">
      {items.map((s) => (
        <article key={s.id}>
          <StoryCover story={s} compact />
          <div>
            <p className="eyebrow">{s.topic}</p>
            <Heading>
              <Link href={'/stories/' + s.slug}>
                {s.title}
                <ArrowUpRight size={22} />
              </Link>
            </Heading>
            {collection && <p className="storyDescription">{s.deck}</p>}
          </div>
        </article>
      ))}
    </div>
  )
}
