import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ChevronDown } from 'lucide-react'
import { chapterBySlug, chapterRefs, chapters, photo, series } from '@/content/creation'
import { ChapterBody, ChapterNav, ChapterRail, SourcesDrawer } from '@/components/creation/series'
import { SeriesViewer } from '@/components/creation/photos'
import { MasterTimeline } from '@/components/creation/timeline'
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
// Static; resident stories come from the shared cache that every publish refreshes.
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
  const onTimeline = cardsForChapter('creation-1924-1926', chapter.slug)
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
      {chapter.slug === 'three-hours-on-franklin-street' && <PlaceArchivePhotos story="first-land-sale" />}
      {chapter.slug === 'raising-an-island' && <PlaceArchivePhotos story="making-the-islands" />}
      {chapter.slug === 'stucco-arches-and-a-bridge' && (
        <PlaceArchivePhotos landmark="davis-islands-bridges" />
      )}
      <div className="seriesBody seriesDrawers">
        <SourcesDrawer chapter={chapter} />
        <details className="sourcesDrawer timelineDrawer">
          <summary>
            <span>
              <strong>Master timeline, 1860 to 1934</strong>
              <span className="drawerCount">Dates, their precision and their evidence</span>
            </span>
            <ChevronDown className="mrChevron" size={18} aria-hidden />
          </summary>
          <div className="drawerBody">
            <MasterTimeline initial={chapter.era} id={'timeline-' + chapter.n} />
            <Link className="textlink" href={series.href + '#timeline'}>
              The full timeline on the series page
            </Link>
          </div>
        </details>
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
