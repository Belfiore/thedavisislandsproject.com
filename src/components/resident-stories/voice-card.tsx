// One card on the homepage strip, "The island, in their own words". Also used by the review page
// to show an editor how a featured story will look before it goes on the homepage, so it has no
// server imports.
import Link from 'next/link'
import { categoryLabel, type StorySummary } from '@/resident-stories/types'

export type VoiceStory = Pick<
  StorySummary,
  'slug' | 'title' | 'excerpt' | 'byline' | 'cover' | 'quote' | 'links' | 'isFamilyStory' | 'datePrecision' | 'dateLabel' | 'category'
>

/** The place a story is about, for the card's small line. */
const placeOf = (s: VoiceStory) => s.links.find((l) => l.entity_type !== 'event' && l.entity_type !== 'island_story')?.label

export function VoiceCard({ story, quoted, preview = false }: { story: VoiceStory; quoted: boolean; preview?: boolean }) {
  const quote = quoted ? story.quote : null
  const place = placeOf(story)
  return (
    <li data-voice-preview={preview || undefined} className={'rsVoice' + (story.cover ? '' : ' noPhoto') + (quote ? ' quoted' : '')} data-story-slug={story.slug}>
      <article>
        {story.cover ? (
          <div className="rsVoicePhoto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={story.cover.thumb}
              srcSet={`${story.cover.thumb} 640w, ${story.cover.src} 2000w`}
              sizes="(max-width: 700px) 82vw, 400px"
              alt={story.cover.alt}
              width={story.cover.width ?? 640}
              height={story.cover.height ?? 480}
              loading="lazy"
              decoding="async"
            />
          </div>
        ) : (
          <div className="rsVoicePlate" aria-hidden="true">
            <span>“</span>
          </div>
        )}
        <div className="rsVoiceText">
          {quote ? (
            <blockquote>
              <p>{quote}</p>
            </blockquote>
          ) : (
            <p className="rsVoiceExcerpt">{story.excerpt}</p>
          )}
          <p className="rsVoiceBy">
            {story.isFamilyStory ? 'A family story from ' : ''}
            {story.byline}
          </p>
          <h3>
            {preview || !story.slug ? story.title : <Link href={'/stories/residents/' + story.slug}>{story.title}</Link>}
          </h3>
          <p className="rsVoiceAbout">
            {[place, story.datePrecision !== 'unknown' ? story.dateLabel : null, !place && story.category ? categoryLabel(story.category) : null]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </article>
    </li>
  )
}
