import Link from 'next/link'
import { ArrowRight, Compass, BookOpen } from 'lucide-react'
import { stories } from '@/content/stories'
import { StoryList } from '@/components/archive'
import { VillageStrip } from '@/components/building-card'
import { HomeInvitation } from '@/community/invite'
import { HomeStorms } from '@/components/storms/home'
import { HomeTimeline } from '@/components/home-timeline'
import { IntroSplash } from '@/components/intro-splash'
import { HeroPins, IconicPlaces, LandmarkHost } from '@/components/landmarks/home-landmarks'
import { IslandVoices } from '@/components/resident-stories/home-voices'
import { HomeAbout, HomeWays } from '@/components/home'
import { LeadImage } from '@/components/lead-image'
import './home.css'
export const metadata = { alternates: { canonical: '/' } }
// Static. Resident stories come from the shared story cache, refreshed on every publish.
// The records are read here, on the server. A Client Component this page draws is handed what it
// prints and imports none of them, so they stay out of the page's script (tests/home-records.test.ts).
// Below the hero: what the project is, four ways in, the island timeline's six eras, Island Stories,
// Resident Stories, places, the Village, storms, and (local edition only) the invitation to share a
// memory.
export const revalidate = 600
export default function Home() {
  return (
    <LandmarkHost>
      <IntroSplash />
      <section className="cover">
        <div className="art">
          {/* Preloaded by this page's HTML only, not by the pages that prefetch it (LeadImage). */}
          <LeadImage
            src="/island.webp"
            alt="Illustrated view across Davis Islands toward Tampa, based on geography © OpenStreetMap contributors"
            fetchPriority="high"
          />
          <HeroPins />
        </div>
        <div className="intro">
          <p className="eyebrow">
            <span />
            Tampa, Florida
          </p>
          <h1>
            Davis Islands
            <br />
            <i>Through Time</i>
          </h1>
          <p className="desc">
            The history of Davis Islands in old photographs, maps and stories.
          </p>
          <div className="actions">
            <Link className="primary" href="/explore">
              <Compass size={21} />
              Explore the island
            </Link>
            <Link className="secondary" href="/stories">
              <BookOpen size={19} />
              Read stories
            </Link>
          </div>
        </div>
        <Link className="artCredit" href="/about#map">
          Illustrated view <span>·</span> © OpenStreetMap contributors
        </Link>
      </section>
      <HomeAbout />
      <HomeWays />
      <HomeTimeline />
      <section className="wrap featured" aria-labelledby="home-island-stories">
        <div className="sectionHead">
          <h2 id="home-island-stories">Island Stories</h2>
          <Link href="/stories/island">
            All Island Stories <ArrowRight size={18} aria-hidden />
          </Link>
        </div>
        <StoryList items={stories.slice(0, 3)} />
      </section>
      <IslandVoices />
      <IconicPlaces />
      <VillageStrip />
      <HomeStorms />
      <HomeInvitation />
    </LandmarkHost>
  )
}
