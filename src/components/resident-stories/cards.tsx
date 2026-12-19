// Reusable pieces for showing resident stories anywhere on the site: a card, a grid of cards, a
// compact row for drawers, and the "Do you remember...?" prompt. They hold no data of their own,
// so the server (memories.tsx) and the map's client panels (memories-panel.tsx) share them.
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ImageIcon, PenLine } from 'lucide-react'
import { writeHref } from '@/resident-stories/write-href'
import { categoryLabel, type LinkRef, type StorySummary } from '@/resident-stories/types'

/** No photograph: type, not a stock picture that could pass for evidence. */
function Plate({ story }: { story: StorySummary }) {
  return (
    <div className="rsCardImage empty rsPlate" aria-hidden="true">
      <span className="rsPlateMark">“</span>
      <span className="rsPlateWords">{story.category ? categoryLabel(story.category) : 'A memory'}</span>
    </div>
  )
}

export function ResidentStoryCard({
  story,
  headingLevel = 3,
  compact = false,
}: {
  story: StorySummary
  headingLevel?: 2 | 3 | 4
  /** A row for drawers and side panels: a small photo, the title, the byline. */
  compact?: boolean
}) {
  const H = `h${headingLevel}` as 'h2' | 'h3' | 'h4'
  const href = '/stories/residents/' + story.slug
  if (compact)
    return (
      <article className="rsMini" data-story-slug={story.slug}>
        {story.cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={story.cover.thumb} alt="" width={72} height={72} loading="lazy" decoding="async" />
        ) : (
          <span className="rsMiniPlate" aria-hidden="true">“</span>
        )}
        <div>
          <H>
            <Link href={href}>{story.title}</Link>
          </H>
          <p className="rsCardMeta">
            <span>{story.isFamilyStory ? 'Family story from ' : 'By '}{story.byline}</span>
            {story.datePrecision !== 'unknown' && <span>{story.dateLabel}</span>}
          </p>
        </div>
      </article>
    )
  return (
    <article className="rsCard" data-story-slug={story.slug}>
      {story.cover ? (
        <div className="rsCardImage">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={story.cover.thumb}
            alt={story.cover.alt}
            width={story.cover.width ?? 640}
            height={story.cover.height ?? 480}
            loading="lazy"
            decoding="async"
          />
        </div>
      ) : (
        <Plate story={story} />
      )}
      <span className="rsLabel">Resident Story{story.category ? ' · ' + categoryLabel(story.category) : ''}</span>
      <H>
        <Link href={href}>{story.title}</Link>
      </H>
      {story.excerpt && <p>{story.excerpt}</p>}
      <p className="rsCardMeta">
        <span>{story.isFamilyStory ? 'Family story from ' : 'By '}{story.byline}</span>
        {story.datePrecision !== 'unknown' && <span>{story.dateLabel}</span>}
        {story.photoCount > 0 && (
          <span>
            <ImageIcon size={13} aria-hidden /> {story.photoCount}
          </span>
        )}
      </p>
    </article>
  )
}

export function ResidentStoryGrid({
  stories,
  empty = null,
  featured = false,
  compact = false,
  headingLevel = 3,
  label,
}: {
  stories: StorySummary[]
  empty?: ReactNode
  featured?: boolean
  compact?: boolean
  headingLevel?: 2 | 3 | 4
  label?: string
}) {
  if (!stories.length) return <>{empty}</>
  return (
    <div className={compact ? 'rsMinis' : 'rsGrid' + (featured ? ' featuredGrid' : '')} role="list" aria-label={label}>
      {stories.map((s) => (
        <div role="listitem" key={s.id}>
          <ResidentStoryCard story={s} headingLevel={headingLevel} compact={compact} />
        </div>
      ))}
    </div>
  )
}

export type ShareContext = { ref: LinkRef; name: string }

/**
 * "Do you remember this place?" A link to the editor with the record already chosen, and the page
 * it came from, so the writer can find their way back. `inline` is one quiet line, for pages where
 * there are no stories yet and the record should stay the main thing.
 */
export function ContextualSharePrompt({
  context,
  from,
  title,
  children,
  inline = false,
}: {
  context?: ShareContext
  from?: string
  title?: string
  children?: ReactNode
  inline?: boolean
}) {
  const href = context ? writeHref(context.ref, from) : '/stories/write'
  const heading = title ?? (context ? `Do you remember ${context.name}?` : 'Do you have a Davis Islands memory?')
  if (inline)
    return (
      <p className="rsInline" data-share-prompt={context ? context.ref.entity_type + ':' + context.ref.entity_id : ''}>
        <span>{heading}</span>{' '}
        <Link href={href} className="rsInlineLink">
          <PenLine size={16} aria-hidden /> Share your story
        </Link>
      </p>
    )
  return (
    <aside className="rsPrompt" aria-label="Share a resident story" data-share-prompt={context ? context.ref.entity_type + ':' + context.ref.entity_id : ''}>
      <div>
        <h3>{heading}</h3>
        <p>
          {children ??
            'Share it in your own words. Add a photo if you have one. An editor reads every story before it appears.'}
        </p>
      </div>
      <Link className="rsButton" href={href}>
        <PenLine size={18} aria-hidden /> Share your story
      </Link>
    </aside>
  )
}
