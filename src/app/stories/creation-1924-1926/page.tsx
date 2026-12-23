import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { chapterHref, chapters, photo, series } from '@/content/creation'
import { ChapterRail } from '@/components/creation/series'
import { SeriesFigure, SeriesViewer } from '@/components/creation/photos'
import { MasterTimeline } from '@/components/creation/timeline'
import { LinkedVideos } from '@/components/linked-videos'

export const metadata = {
  title: `${series.title}, ${series.years}`,
  description: series.deck,
  alternates: { canonical: series.href },
}

export default function Series() {
  const lead = [photo('ast-9901')]
  return (
    <article className="wrap seriesPage seriesIndex">
      <ChapterRail />
      <Link href="/stories/island" className="back">
        <ArrowLeft size={17} />
        Island Stories
      </Link>
      <p className="eyebrow">A series in six chapters</p>
      <h1>
        {series.title}, {series.years}
      </h1>
      <p className="deck">{series.deck}</p>
      <SeriesViewer photos={lead} title={series.title}>
        <div className="seriesLead count1">
          <SeriesFigure id="ast-9901" eager />
        </div>
      </SeriesViewer>
      <ol className="chapterList">
        {chapters.map((c) => (
          <li key={c.slug}>
            <Link href={chapterHref(c)}>
              <span className="num">{String(c.n).padStart(2, '0')}</span>
              <span className="chapterListText">
                <span className="eyebrow">{c.period}</span>
                <strong>{c.title}</strong>
                <span>{c.deck}</span>
              </span>
              <ArrowRight size={20} aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
      <LinkedVideos slug="creation-1924-1926" embed />
      <section className="seriesAppendix" aria-labelledby="timeline-title">
        <p className="eyebrow">Appendix</p>
        <h2 id="timeline-title">Master timeline, 1860 to 1934</h2>
        <p className="seriesAppendixIntro">
          Every dated event behind the series, with how exact its date is and how strong its evidence is.
        </p>
        <MasterTimeline />
      </section>
    </article>
  )
}
