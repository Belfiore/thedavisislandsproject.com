import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { chapterHref, chapters, photo, series } from '@/content/after-1945'
import { ChapterRail, SeriesTimeline } from '@/components/after-1945/series'
import { SeriesFigure, SeriesViewer } from '@/components/creation/photos'

export const metadata = {
  title: `${series.title}, ${series.years}`,
  description: series.deck,
  alternates: { canonical: series.href },
}

export default function Series() {
  const lead = photo('ast-9527')
  return (
    <article className="wrap seriesPage seriesIndex">
      <ChapterRail />
      <Link href="/stories" className="back">
        <ArrowLeft size={17} />
        Island stories
      </Link>
      <p className="eyebrow">A series in ten chapters</p>
      <h1>
        {series.title}, {series.years}
      </h1>
      <p className="deck">{series.deck}</p>
      <SeriesViewer photos={[lead]} title={series.title}>
        <div className="seriesLead count1">
          <SeriesFigure id="ast-9527" eager />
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
      <section className="seriesAppendix" aria-labelledby="timeline-title">
        <p className="eyebrow">Appendix</p>
        <h2 id="timeline-title">Timeline, 1945 to 2026</h2>
        <p className="seriesAppendixIntro">Dated events behind the series. Where a year is the best the record gives, the year is shown alone.</p>
        <SeriesTimeline />
      </section>
    </article>
  )
}
