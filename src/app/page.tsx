import Link from 'next/link'
import { ArrowRight, Compass, BookOpen } from 'lucide-react'
import { stories } from '@/content/stories'
import { StoryList } from '@/components/archive'
import { VillageStrip } from '@/components/building-card'
import { HomeInvitation } from '@/community/invite'
import { HomeStorms } from '@/components/storms/home'
import { IntroSplash } from '@/components/intro-splash'
import { HeroPins, IconicPlaces, LandmarkHost } from '@/components/landmarks/home'
import { IslandVoices } from '@/components/resident-stories/home-voices'
export const metadata = { alternates: { canonical: '/' } }
// Static. Resident stories come from the shared story cache, refreshed on every publish.
export const revalidate = 600
export default function Home() {
  return (
    <LandmarkHost>
      <IntroSplash />
      <section className="cover">
        <div className="art">
          <img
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
            A living atlas of the people, places, and stories that shaped Davis Islands.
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
      <section className="wrap featured">
        <div className="sectionHead">
          <h2>Island stories</h2>
          <Link href="/stories">
            View all stories <ArrowRight size={18} />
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
