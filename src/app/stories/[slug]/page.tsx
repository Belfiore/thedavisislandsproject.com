import { Save } from '@/components/bookmark'
import { stories, type StoryId } from '@/content/stories'
import { mapUrl } from '@/content/records'
import { source } from '@/content/evidence'
import { essays } from '@/content/essays'
import { Photo, StoryCover, StoryFigure } from '@/components/archive'
import { CrashPhotos } from '@/components/crash-photos'
import { Evidence } from '@/components/evidence'
import { Share } from '@/components/share'
import { Compass, ArrowLeft } from 'lucide-react'
import { notFound } from 'next/navigation'
import Link from 'next/link'
type Props = { params: Promise<{ slug: string }> }
async function get({ params }: Props) {
  const { slug } = await params
  return stories.find((s) => s.slug === slug) ?? notFound()
}
export const generateStaticParams = () => stories.map(({ slug }) => ({ slug }))
export async function generateMetadata(props: Props) {
  const s = await get(props)
  return { title: s.title, description: s.deck, alternates: { canonical: '/stories/' + s.slug } }
}
export default async function Read(props: Props) {
  const s = await get(props)
  const passages = essays[s.id]
  const next = stories[(stories.indexOf(s) + 1) % stories.length]
  return (
    <article className="reading wrap essay">
      <Link href="/stories" className="back">
        <ArrowLeft size={17} />
        Island stories
      </Link>
      <p className="eyebrow">{s.topic}</p>
      <h1>{s.title}</h1>
      <p className="deck">{s.deck}</p>
      <StoryCover story={s} />
      <div className="storyEvidence">
        {passages.map(
          (
            { heading, photo, figure, paragraphs, references, furtherReading, relatedStory },
            index,
          ) => (
            <div className="passage" key={index}>
              {figure && <StoryFigure id={figure} />}
              {photo && <Photo id={photo} />}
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
            Visit the event record for this crash
          </Link>
        )}
        {s.id === 'S013' && <CrashPhotos />}
        {['S003', 'S005'].includes(s.id) && (
          <Link className="textlink" href="/village/records">
            Browse dated business records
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
                  : s.year
                    ? '/explore?year=' + s.year
                    : '/explore'
            }
          >
            <Compass size={20} />
            {s.eventPlace ? 'See the crash site on the map' : s.year ? 'Open ' + s.year + ' in the atlas' : 'Explore the island today'}
          </Link>
          <Save id={s.id} />
          <Share />
        </div>
        <Link className="nextEssay" href={'/stories/' + next.slug}>
          <span className="eyebrow">Read next →</span>
          {next.title}
        </Link>
      </div>
    </article>
  )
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
