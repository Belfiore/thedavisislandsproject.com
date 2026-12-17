import Link from 'next/link'
import { ArrowRight, Compass, Store, Plane, Waves, BookOpen } from 'lucide-react'
import { stories } from '@/content/stories'
import { pool, airport, mapUrl } from '@/content/records'
import { Photo, StoryList } from '@/components/archive'
import { VillageStrip } from '@/components/building-card'
export const metadata = { alternates: { canonical: '/' } }
export default function Home() {
  return (
    <>
      <section className="cover">
        <div className="art">
          <img
            src="/island.webp"
            alt="Illustrated view across Davis Islands toward Tampa, based on geography © OpenStreetMap contributors"
            fetchPriority="high"
          />
          <Link href={mapUrl(pool)} className="pin swim">
            <Waves size={17} />
            {pool.name}
          </Link>
          <Link href="/village" className="pin shops">
            <Store size={16} />
            The Village
          </Link>
          <Link href={mapUrl(airport)} className="pin air">
            <Plane size={16} />
            {airport.name}
          </Link>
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
      <VillageStrip />
      <section className="memoryInvitation">
        <Photo id={7768} compact />
        <div>
          <p className="eyebrow">From the community</p>
          <h2>What do you remember?</h2>
          <p>
            A swim on Columbia Drive. A familiar storefront on East Davis. Help tell the history of
            a place you know.
          </p>
          <div className="actions">
            <Link className="primary" href="/community">
              Share a memory <ArrowRight size={18} />
            </Link>
            <Link className="secondary" href="/archive">
              Photo archive <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
