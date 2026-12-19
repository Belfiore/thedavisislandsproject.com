import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ChevronDown } from 'lucide-react'
import { chapterBySlug, chapterRefs, chapters, photo, series } from '@/content/creation'
import { ChapterBody, ChapterNav, ChapterRail, SourcesDrawer } from '@/components/creation/series'
import { SeriesViewer } from '@/components/creation/photos'
import { MasterTimeline } from '@/components/creation/timeline'

type Props = { params: Promise<{ chapter: string }> }
async function get({ params }: Props) {
  const { chapter } = await params
  return chapterBySlug(chapter) ?? notFound()
}
export const dynamicParams = false
export const generateStaticParams = () => chapters.map((c) => ({ chapter: c.slug }))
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
      <SeriesViewer photos={photos} title={chapter.title}>
        <ChapterBody chapter={chapter} />
      </SeriesViewer>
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
      <ChapterNav chapter={chapter} />
    </article>
  )
}
