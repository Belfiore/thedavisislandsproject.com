import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, MessageSquareQuote, PenLine } from 'lucide-react'
import { stories } from '@/content/stories'
import { series } from '@/content/creation'
import { series as interwar } from '@/content/interwar'
import { series as after1945 } from '@/content/after-1945'
import { StoryList } from '@/components/archive'
import { VoiceCard } from '@/components/resident-stories/voice-card'
import { VoicesStrip } from '@/components/resident-stories/voices-strip'
import { backendMode } from '@/resident-stories/config'
import { homeStories } from '@/resident-stories/queries'
import './stories.css'

// The Stories overview: the two collections side by side, each with a few stories and the way
// to all of them. Island Stories come in the collection's own order; Resident Stories in the
// editors' featured order, else the latest, from the same cached read as the homepage. With
// Resident Stories switched off or not answering, the page still renders and says so plainly.
export const revalidate = 600
export const metadata: Metadata = {
  title: 'Stories',
  description:
    'Two collections about Davis Islands: Island Stories, researched from photographs and records, and Resident Stories, memories in the words of the people who lived them.',
  alternates: { canonical: '/stories' },
}

export default function StoriesOverview() {
  return (
    <div className="wrap storiesHome">
      <header className="shHead">
        <h1>Stories</h1>
        <p className="shLede">
          Two collections about the same islands. Island Stories are researched histories that show their sources.
          Resident Stories are memories, written by the people who lived them.
        </p>
      </header>

      <section className="shCollection" aria-labelledby="sh-island">
        <div className="shCollectionHead">
          <h2 id="sh-island">Island Stories</h2>
          <p>
            The disappearance of D. P. Davis, the hospital and airport years, the Coliseum, Helen Wainwright, Roy Jenkins
            Pool and more, each told from the photographs and records it rests on.
          </p>
          <p className="shSeries">
            Also in this collection:{' '}
            <Link href={series.href}>{series.title}, a series in six chapters</Link>,{' '}
            <Link href={interwar.href}>{interwar.title}, a series in five chapters</Link>
            {' and '}
            <Link href={after1945.href}>{after1945.title}, a series in ten chapters</Link>.
          </p>
          <Link className="shMore" href="/stories/island">
            All {stories.length} Island Stories <ArrowRight size={18} aria-hidden />
          </Link>
        </div>
        <StoryList items={stories.slice(0, 3)} />
      </section>

      <section className="shCollection shResidents" aria-labelledby="sh-residents">
        <div className="shCollectionHead">
          <h2 id="sh-residents">Resident Stories</h2>
          <p>Memories from people who live here, lived here, or grew up hearing about it.</p>
          <p className="rsRecollection">
            <MessageSquareQuote size={18} aria-hidden />
            <span>
              Each story is a personal recollection. Editors read every one for privacy and respect, but resident stories
              are not fact-checked like our researched Island Stories.
            </span>
          </p>
        </div>
        <ResidentPreview />
      </section>
    </div>
  )
}

async function ResidentPreview() {
  const configured = backendMode() !== 'unconfigured'
  const { featured, recent, total, available } = await homeStories(8)
  if (!available)
    return (
      <div className="shResidentsNote" data-residents={configured ? 'unavailable' : 'off'}>
        <p>
          {configured
            ? 'Resident Stories could not be loaded just now.'
            : 'Story sharing opens soon. Reading the researched Island Stories is open now.'}
        </p>
        <Link className="shMore" href="/stories/residents">
          {configured ? 'Open Resident Stories' : 'About Resident Stories'} <ArrowRight size={18} aria-hidden />
        </Link>
      </div>
    )
  const quoted = featured.length > 0
  const shown = (quoted ? featured : recent).slice(0, 3)
  if (!shown.length)
    return (
      <div className="shResidentsNote" data-residents="none">
        <p>
          No resident stories are published yet. Your memory, in your own words, could be among the first stories in
          this collection.
        </p>
        <p className="shActions">
          <Link className="rsButton rsSmall" href="/stories/write">
            <PenLine size={17} aria-hidden /> Share your story
          </Link>
          <Link className="shMore" href="/stories/residents/guidelines">
            Read the guidelines <ArrowRight size={18} aria-hidden />
          </Link>
        </p>
      </div>
    )
  return (
    <div className="shResidentsList" data-residents={quoted ? 'featured' : 'recent'}>
      <VoicesStrip label={quoted ? 'Featured resident stories' : 'Recent resident stories'}>
        {shown.map((s) => (
          <VoiceCard key={s.id} story={s} quoted={quoted} />
        ))}
      </VoicesStrip>
      <p className="shActions">
        <Link className="shMore" href="/stories/residents">
          All {total} Resident {total === 1 ? 'Story' : 'Stories'} <ArrowRight size={18} aria-hidden />
        </Link>
        <Link className="rsButton rsSmall" href="/stories/write">
          <PenLine size={17} aria-hidden /> Share your story
        </Link>
      </p>
    </div>
  )
}
