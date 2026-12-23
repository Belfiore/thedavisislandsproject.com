// Server. The homepage between the hero and the stories: what the project is, then four ways in.
//
// Each way in is one link: the title's link stretches over the whole card, so a pointer can press
// anywhere on it and a screen reader hears one short link name, with the description read after
// it. The pictures are decorative inside the link (alt=""), and nothing else in a card is
// interactive. Three pictures are crops of the project's own maps (public/home); the fourth is a
// photograph Island Stories already publishes, with its credit.
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

export function HomeAbout() {
  return (
    <section className="wrap homeAbout" aria-labelledby="home-about">
      <h2 id="home-about">About the project</h2>
      <div className="homeAboutText">
        <p className="homeAboutLede">
          We’re collecting the history of Davis Islands and putting it in one place where anyone can find it.
        </p>
        <p>
          Look through old photographs, see how the island looked in different years on the map, and read stories about
          the people who built it and lived here. We keep adding to it.
        </p>
        <Link className="homeAboutLink" href="/about">
          Read about the project <ArrowRight size={18} aria-hidden />
        </Link>
      </div>
    </section>
  )
}

type Way = { title: string; href: string; text: string; image: string; credit?: string }

const ways: Way[] = [
  {
    title: '3D Map',
    href: '/explore',
    text: 'See the island in 3D, from 1879 to today.',
    image: '/home/explore.webp',
  },
  {
    title: 'Stories',
    href: '/stories',
    text: 'Histories of the island, and memories from the people who lived here.',
    image: '/stories/swim/trio.jpg',
    credit: 'Aileen Riggin, Gertrude Ederle and Helen Wainwright, June 17, 1925 · Bain News Service · Library of Congress',
  },
  {
    title: 'Property Values',
    href: '/values',
    text: 'What every property is worth, what homes have sold for, and value by street.',
    image: '/home/values.webp',
  },
  {
    title: 'Storms',
    href: '/storms',
    text: 'How far Helene’s water reached in 2024, and a century of storms near the island.',
    image: '/home/storms.webp',
  },
]

export function HomeWays() {
  return (
    <section className="wrap homeWays" aria-labelledby="home-ways">
      <div className="sectionHead">
        <h2 id="home-ways">Where to start</h2>
      </div>
      <ul>
        {ways.map((w) => (
          <li key={w.href} className="homeWay">
            <div className="homeWayPicture">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={w.image} alt="" width={800} height={600} loading="lazy" decoding="async" />
            </div>
            <h3>
              <Link href={w.href}>
                {w.title}
                <ArrowRight size={20} aria-hidden />
              </Link>
            </h3>
            <p>{w.text}</p>
            {w.credit && <p className="homeWayCredit">{w.credit}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}
