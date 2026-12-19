// Reusable pieces for listing resident stories anywhere on the site. Phase 2 drops these into
// Places, Storms, The Village, Explore and the homepage with stories from queries.ts:
//
//   const { stories } = await storiesForEntity('place', 'plc-0008', 3)
//   <ResidentStoryGrid stories={stories} empty={<ContextualSharePrompt context={{ kind: 'place', id: 'plc-0008', name: 'Marjorie Park' }} />} />
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ImageIcon, MessageSquareQuote, PenLine } from 'lucide-react'
import { categoryLabel, type StorySummary } from '@/resident-stories/types'

export function ResidentStoryCard({ story, headingLevel = 3 }: { story: StorySummary; headingLevel?: 2 | 3 | 4 }) {
  const H = `h${headingLevel}` as 'h2' | 'h3' | 'h4'
  return (
    <article className="rsCard" data-story-slug={story.slug}>
      <div className={'rsCardImage' + (story.cover ? '' : ' empty')}>
        {story.cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={story.cover.thumb} alt={story.cover.alt} loading="lazy" decoding="async" />
        ) : (
          <MessageSquareQuote size={34} aria-hidden />
        )}
      </div>
      <span className="rsLabel">Resident Story{story.category ? ' · ' + categoryLabel(story.category) : ''}</span>
      <H>
        <Link href={'/stories/residents/' + story.slug}>{story.title}</Link>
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
  headingLevel = 3,
  label,
}: {
  stories: StorySummary[]
  empty?: ReactNode
  featured?: boolean
  headingLevel?: 2 | 3 | 4
  label?: string
}) {
  if (!stories.length) return <>{empty}</>
  return (
    <div className={'rsGrid' + (featured ? ' featuredGrid' : '')} role="list" aria-label={label}>
      {stories.map((s) => (
        <div role="listitem" key={s.id}>
          <ResidentStoryCard story={s} headingLevel={headingLevel} />
        </div>
      ))}
    </div>
  )
}

export type ShareContext = { kind: 'place' | 'event'; id: string; name: string }

/** "Do you remember this place?" A link to the editor with the place or event already chosen. */
export function ContextualSharePrompt({ context, title, children }: { context?: ShareContext; title?: string; children?: ReactNode }) {
  const href = context ? `/stories/write?${context.kind}=${encodeURIComponent(context.id)}` : '/stories/write'
  return (
    <aside className="rsPrompt" aria-label="Share a resident story">
      <div>
        <h3>{title ?? (context ? `Do you remember ${context.name}?` : 'Do you have a Davis Islands memory?')}</h3>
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
