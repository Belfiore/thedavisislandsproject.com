import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { photoDate, photos, photograph } from '@/content/photographs'
import type { Story } from '@/content/stories'
import media from '@/content/storyMedia.generated.json'
import { required, source } from '@/content/evidence'
import { StoryArt } from './story-art'
import { ArchiveImage } from './archive-image'
import { LeadImage } from './lead-image'
export function Photo({
  id,
  compact = false,
  linked = !compact,
  plain = false,
}: {
  id: number
  compact?: boolean
  linked?: boolean
  /** Title and date only, for pages outside the stories. */
  plain?: boolean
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
          // Named by what it holds: the picture's description, or the words that stand in for a picture that did not
          // load. An aria-label here would hide those words from the name.
          <Link href={'/archive/' + id}>
            <span className="srOnly">View photograph · </span>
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
              {plain ? (
                item.title + ' · ' + photoDate(id)
              ) : (
                <>
                  {item.assetId === 'ast-0036' ? 'Disputed catalog date' : 'Catalog'} · {item.title} ·{' '}
                  {photos[id][1]}
                </>
              )}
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
export function StoryFigure({
  id,
  compact = false,
  lead = false,
}: {
  id: string
  compact?: boolean
  lead?: boolean
}) {
  const item = required(media, id)
  const attrs = { src: item.image, alt: item.alt, width: item.width, height: item.height }
  // A lead picture loads at once on its own page, and only there (LeadImage).
  const picture = lead ? (
    <LeadImage {...attrs} loading="eager" />
  ) : (
    <img {...attrs} loading="lazy" />
  )
  return (
    <figure
      className={compact ? 'compact' : 'storyFigure'}
      data-asset-id={id}
      data-claim-id={item.claimId}
      style={compact ? undefined : { maxWidth: item.width }}
    >
      <div className="photo">
        {compact ? (
          picture
        ) : (
          <a
            href={item.image}
            aria-label={'Enlarge image · ' + item.alt}
            target="_blank"
            rel="noreferrer"
          >
            {picture}
          </a>
        )}
      </div>
      <figcaption>
        {!compact && (
          <>
            {item.title}
            <br />
          </>
        )}
        <a
          data-source-id={item.sourceId}
          href={source(item.sourceId).href}
          target="_blank"
          rel="noreferrer"
        >
          {item.license && <>{item.license.title} · </>}
          {item.credit} <ArrowUpRight size={12} />
        </a>
        {item.license && (
          <>
            {' '}
            ·{' '}
            <a rel="license noreferrer" target="_blank" href={item.license.href}>
              {item.license.name}
            </a>
          </>
        )}
      </figcaption>
    </figure>
  )
}

export function StoryCover({ story, compact = false }: { story: Story; compact?: boolean }) {
  if ('cover' in story) return <StoryFigure id={story.cover} compact={compact} lead />
  return 'photo' in story ? (
    <Photo id={story.photo} compact={compact} />
  ) : (
    <figure className={compact ? 'compact' : ''}>
      <StoryArt scene={story.illustration} />
      <figcaption>
        {story.illustration === 'auction' && !compact
          ? 'Reported results · 56 filled circles for lots sold, 17 open for lots unsold. Counts only, not a parcel map.'
          : 'Illustration · The Davis Islands Project'}
      </figcaption>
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
