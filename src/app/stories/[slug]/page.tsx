import { Save } from '@/components/bookmark'
import { stories, type StoryId } from '@/content/stories'
import { mapUrl } from '@/content/records'
import { source } from '@/content/evidence'
import { essays } from '@/content/essays'
import { siteOf } from '@/content/story-places'
import { Photo, StoryCover, StoryFigure } from '@/components/archive'
import { StorySeriesPhoto } from '@/components/story-series-photo'
import { CrashPhotos } from '@/components/crash-photos'
import { Evidence } from '@/components/evidence'
import { Share } from '@/components/share'
import { Compass, ArrowLeft } from 'lucide-react'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ResidentMemoriesSection, aboutHref } from '@/components/resident-stories/memories'
import { directory } from '@/content/directory'
import { refsForEntry } from '@/resident-stories/entity-refs'
import type { LinkRef } from '@/resident-stories/types'
import { LinkedVideos } from '@/components/linked-videos'
import { PlaceArchivePhotos } from '@/components/archive-more'
import { cardsForStory } from '@/content/timeline'
import { timelineHref } from '@/content/timeline-index'
type Props = { params: Promise<{ slug: string }> }
async function get({ params }: Props) {
  const { slug } = await params
  return stories.find((s) => s.slug === slug) ?? notFound()
}
export const generateStaticParams = () => stories.map(({ slug }) => ({ slug }))
// Static; resident stories come from the shared cache that every publish refreshes.
export const revalidate = 600
export async function generateMetadata(props: Props) {
  const s = await get(props)
  return { title: s.title, description: s.deck, alternates: { canonical: '/stories/' + s.slug } }
}
export default async function Read(props: Props) {
  const s = await get(props)
  const passages = essays[s.id]
  const next = stories[(stories.indexOf(s) + 1) % stories.length]
  // A story pinned on the map opens there, beside its place, in its card (story-places.ts).
  const pinned = siteOf(s)
  const onTimeline = cardsForStory(s.slug)
  return (
    <article className="reading wrap essay">
      <Link href="/stories/island" className="back">
        <ArrowLeft size={17} />
        Island Stories
      </Link>
      <p className="eyebrow">{s.topic}</p>
      <h1>{s.title}</h1>
      <p className="deck">{s.deck}</p>
      {onTimeline.length > 0 && (
        <ul className="timelineLinks">
          {onTimeline.map((m) => (
            <li key={m.slug}>
              <Link className="textlink" href={timelineHref(m.slug)} prefetch={false}>
                On the island timeline: {m.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <StoryCover story={s} />
      <div className="storyEvidence">
        {passages.map(
          (
            { heading, photo, figure, seriesPhoto, paragraphs, references, furtherReading, relatedStory },
            index,
          ) => (
            <div className="passage" key={index}>
              {figure && <StoryFigure id={figure} />}
              {photo && <Photo id={photo} />}
              {seriesPhoto && <StorySeriesPhoto id={seriesPhoto} />}
              {heading && <h2>{heading}</h2>}
              {paragraphs.map((text) => (
                <p key={text}>{text}</p>
              ))}
              {relatedStory && <RelatedStory id={relatedStory} />}
              {furtherReading && (
                <a
                  className="textlink readingLink"
                  data-source-id={furtherReading.id}
                  href={source(furtherReading.id).href}
                  target="_blank"
                  rel="noreferrer"
                >
                  {furtherReading.label} ↗
                </a>
              )}
              <details>
                <summary>
                  Sources &amp; notes{' '}
                  <span aria-hidden="true">· {String(index + 1).padStart(2, '0')}</span>
                </summary>
                {references.map((id) => (
                  <Evidence key={id} id={id} />
                ))}
              </details>
            </div>
          ),
        )}
        {s.place && (
          <Link className="textlink" href={'/places/' + s.place.slug}>
            Visit the place record for {s.place.name}
          </Link>
        )}
        {s.eventPlace && (
          <Link className="textlink" href={'/places/' + s.eventPlace}>
            {s.id === 'S013' ? 'Visit the event record for this crash' : 'Visit the event record for this landing'}
          </Link>
        )}
        <PlaceArchivePhotos
          story={s.slug}
          landmark={
            s.id === 'S009'
              ? 'davis-islands-coliseum'
              : s.id === 'S002'
                ? 'roy-jenkins-pool'
                : s.id === 'S003' || s.id === 'S016'
                  ? 'the-village-east-davis-blvd'
                  : s.id === 'S005'
                    ? 'hotel-mirasol'
                    : s.id === 'S004'
                      ? 'peter-o-knight-airport'
                      : s.id === 'S007'
                        ? 'tampa-general-hospital'
                        : undefined
          }
        />
        {s.id === 'S016' && <PlaceArchivePhotos landmark="davis-islands-country-club" />}
        <LinkedVideos slug={s.slug} embed={['S001', 'S003', 'S004', 'S012'].includes(s.id)} />
        {s.id === 'S013' && <CrashPhotos />}
        {['S003', 'S005'].includes(s.id) && (
          <Link className="textlink" href="/village/records">
            Browse dated business records
          </Link>
        )}
        {s.id === 'S014' && (
          <Link className="textlink" href="/houses">
            Browse the D. P. Davis and Davis-era house records
          </Link>
        )}
        {s.id === 'S015' && (
          <Link className="textlink" href="/storms">
            Open the storms record for Helene and Milton
          </Link>
        )}
        <div className="actions">
          <Link
            className="primary"
            href={
              s.eventPlace
                ? '/explore?place=' + s.eventPlace
                : s.place
                  ? mapUrl(s.place, s.year)
                  : pinned
                    ? '/explore?story=' + s.slug + (s.year ? '&year=' + s.year : '')
                    : s.year
                      ? '/explore?year=' + s.year
                      : '/explore'
            }
            data-story-map={s.slug}
          >
            <Compass size={20} />
            {s.eventPlace
              ? s.id === 'S013'
                ? 'See the crash site on the map'
                : 'See the landing on the map'
              : s.year
                ? 'Open ' + s.year + ' in the atlas'
                : s.place || pinned
                  ? 'See it on the map'
                  : 'Explore the island today'}
          </Link>
          <Save id={s.id} />
          <Share />
        </div>
        <ResidentMemoriesSection
          refs={memoryRefs(s)}
          name={s.title}
          heading="Memories from residents"
          invite={s.place ? `Do you remember ${s.place.name}?` : 'Do you have a memory of this?'}
          from={'/stories/' + s.slug}
          allHref={aboutHref({ entity_type: 'island_story', entity_id: s.slug })}
          id="essay-memories"
          className="essayMemories"
        />
        <Link className="nextEssay" href={'/stories/' + next.slug}>
          <span className="eyebrow">Read next →</span>
          {next.title}
        </Link>
      </div>
    </article>
  )
}

/**
 * Stories linked to this essay, and to the place it is about: someone's memory of the pool
 * belongs beside the pool's history. A new story is linked to the essay itself.
 */
function memoryRefs(s: (typeof stories)[number]): LinkRef[] {
  const own: LinkRef = { entity_type: 'island_story', entity_id: s.slug }
  const entry = s.place ? directory.find((e) => e.place === s.place) : undefined
  const event = s.eventPlace ? directory.find((e) => e.slug === s.eventPlace) : undefined
  return [own, ...(entry ? refsForEntry(entry) : []), ...(event ? refsForEntry(event) : [])]
}

function RelatedStory({ id }: { id: StoryId }) {
  const story = stories.find((story) => story.id === id)
  if (!story) return null
  return (
    <Link className="textlink readingLink" href={'/stories/' + story.slug}>
      {story.title} →
    </Link>
  )
}
