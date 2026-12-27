import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { chapterBySlug, chapterRefs, chapters, photo, series } from '@/content/after-1945'
import { ChapterBody, ChapterNav, ChapterRail, SourcesDrawer } from '@/components/after-1945/series'
import { SeriesViewer } from '@/components/creation/photos'
import { ResidentMemoriesSection, aboutHref } from '@/components/resident-stories/memories'
import { cardsForChapter } from '@/content/timeline'
import { timelineHref } from '@/content/timeline-index'
import { PlaceArchivePhotos } from '@/components/archive-more'

type Props = { params: Promise<{ chapter: string }> }
async function get({ params }: Props) {
  const { chapter } = await params
  return chapterBySlug(chapter) ?? notFound()
}
export const dynamicParams = false
export const generateStaticParams = () => chapters.map((c) => ({ chapter: c.slug }))
export const revalidate = 600
export async function generateMetadata(props: Props) {
  const c = await get(props)
  return {
    title: `${c.title} · ${series.title}`,
    description: c.deck,
    alternates: { canonical: `${series.href}/${c.slug}` },
  }
}

export default async function ChapterPage(props: Props) {
  const chapter = await get(props)
  const photos = chapterRefs(chapter).photos.map(photo)
  const onTimeline = cardsForChapter('after-1945', chapter.slug)
  return (
    <article className="wrap seriesPage" data-chapter={chapter.n}>
      <ChapterRail current={chapter} />
      <Link href={series.href} className="back">
        <ArrowLeft size={17} />
        {series.title}
      </Link>
      <p className="eyebrow">
        Chapter {chapter.n} · {chapter.period}
      </p>
      <h1>{chapter.title}</h1>
      <p className="deck">{chapter.deck}</p>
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
      <SeriesViewer photos={photos} title={chapter.title}>
        <ChapterBody chapter={chapter} />
      </SeriesViewer>
      {(chapter.slug === 'country-club-after-the-club' || chapter.slug === 'golf-course-to-houses') && (
        <PlaceArchivePhotos landmark="davis-islands-country-club" />
      )}
      {chapter.slug === 'berkeley-prep-in-a-hotel' && (
        <PlaceArchivePhotos place="biscayne-hotel" />
      )}
      {chapter.slug === 'venetian-and-the-second-bridge' && (
        <PlaceArchivePhotos landmark="venetian-apartments" />
      )}
      {chapter.slug === 'islands-club-at-the-palmerin' && (
        <PlaceArchivePhotos landmark="palmerin-hotel" />
      )}
      {chapter.slug === 'mirasol-hotel-vote' && <PlaceArchivePhotos landmark="hotel-mirasol" />}
      <div className="seriesBody seriesDrawers">
        <SourcesDrawer chapter={chapter} />
      </div>
      <div className="seriesBody">
        <ResidentMemoriesSection
          refs={[{ entity_type: 'island_story', entity_id: `${series.slug}/${chapter.slug}` }]}
          name={chapter.title}
          heading="The island, in their own words"
          invite="Did your family know the island in these years?"
          from={`${series.href}/${chapter.slug}`}
          allHref={aboutHref({ entity_type: 'island_story', entity_id: `${series.slug}/${chapter.slug}` })}
          id="chapter-memories"
        />
      </div>
      <ChapterNav chapter={chapter} />
    </article>
  )
}
