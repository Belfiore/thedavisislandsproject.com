// Server. "The island, in their own words": the homepage's resident stories.
//
// - Featured stories lead with their photograph and the quotation an editor copied, word for word,
//   from the published story (service.ts refuses any other). A featured story with no approved
//   quotation leads with its opening lines, without quotation marks. Nothing is written for a
//   contributor.
// - Published stories but none featured: the latest few, by title and opening lines, with no
//   quotation marks, because no one chose a quotation.
// - No published stories: a short invitation. No sample cards, no placeholders.
// - Not set up on this site: a short note on what the collection is, with the way to its page, so
//   the homepage still says the collection exists. No cards.
// - Set up but not answering: nothing, so the homepage never advertises an outage.
import Link from 'next/link'
import { ArrowRight, PenLine } from 'lucide-react'
import { backendMode } from '@/resident-stories/config'
import { homeStories } from '@/resident-stories/queries'
import { VoiceCard } from './voice-card'
import { VoicesStrip } from './voices-strip'

export async function IslandVoices() {
  const { featured, recent, total, available } = await homeStories(8)
  if (!available) return backendMode() === 'unconfigured' ? <VoicesOff /> : null
  const quoted = featured.length > 0
  const shown = quoted ? featured : recent.slice(0, 6)
  return (
    <section className="wrap rsHome" aria-labelledby="island-voices" data-voices={quoted ? 'featured' : shown.length ? 'recent' : 'none'}>
      <div className="rsHomeHead">
        <div>
          <p className="eyebrow">Resident stories</p>
          <h2 id="island-voices">The island, in their own words</h2>
        </div>
        <div className="rsHomeActions">
          {total > 0 && (
            <Link className="rsInlineLink" href="/stories/residents">
              Explore resident stories <ArrowRight size={17} aria-hidden />
            </Link>
          )}
          <Link className="rsButton rsSmall" href="/stories/write">
            <PenLine size={17} aria-hidden /> Share your story
          </Link>
        </div>
      </div>
      {shown.length ? (
        <VoicesStrip label={quoted ? 'Featured resident stories' : 'Recent resident stories'}>
          {shown.map((s) => (
            <VoiceCard key={s.id} story={s} quoted={quoted} />
          ))}
        </VoicesStrip>
      ) : (
        <div className="rsHomeEmpty">
          <p>Every corner of the island has a story. We’d love to hear yours.</p>
          <p className="rsMuted">
            Growing up on the island, a shop on East Davis, the night the water came in. Write it in your own words. An
            editor reads every story before it appears.
          </p>
        </div>
      )}
    </section>
  )
}

function VoicesOff() {
  return (
    <section className="wrap rsHome rsHomeOff" aria-labelledby="island-voices" data-voices="off">
      <div className="rsHomeHead">
        <div>
          <p className="eyebrow">Resident stories</p>
          <h2 id="island-voices">The island, in their own words</h2>
        </div>
        <div className="rsHomeActions">
          <Link className="rsInlineLink" href="/stories/residents">
            About Resident Stories <ArrowRight size={17} aria-hidden />
          </Link>
        </div>
      </div>
      <div className="rsHomeEmpty">
        <p>Memories from people who live here, lived here, or grew up hearing about it.</p>
        <p className="rsMuted">Story sharing opens soon. Reading the researched Island Stories is open now.</p>
      </div>
    </section>
  )
}
