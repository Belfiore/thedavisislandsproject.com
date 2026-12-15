import Link from 'next/link'
import { places, placeBySlug, mapUrl, recordAt, present } from '@/content/records'
import { stories } from '@/content/stories'
import { notFound } from 'next/navigation'
import { Compass, ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Photo, Citations } from '@/components/archive'
import { Share } from '@/components/share'
type Props = { params: Promise<{ slug: string }> }
async function get({ params }: Props) {
  return placeBySlug((await params).slug) ?? notFound()
}
export const generateStaticParams = () => places.map(({ slug }) => ({ slug }))
export async function generateMetadata(props: Props) {
  const p = await get(props)
  return { title: p.name, description: p.overview, alternates: { canonical: '/places/' + p.slug } }
}
export default async function PlacePage(props: Props) {
  const p = await get(props),
    story = stories.find((s) => s.place === p)
  const json = {
    '@context': 'https://schema.org',
    '@type': 'Place',
    name: p.name,
    geo: { '@type': 'GeoCoordinates', longitude: p.point[0], latitude: p.point[1] },
  }
  return (
    <article className="wrap record">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(json).replace(/</g, '\\u003c') }}
      />
      <Link className="back" href="/places">
        <ArrowLeft size={17} />
        Places
      </Link>
      <div className="split">
        <div>
          <p className="eyebrow">{p.kind}</p>
          <h1>{p.name}</h1>
          <p className="address">{p.address} · Tampa, FL</p>
          <p className="deck">{p.overview}</p>
          <div className="actions">
            <Link className="primary" href={mapUrl(p)}>
              <Compass size={20} />
              Explore in 3D
            </Link>
            <Share />
          </div>
        </div>
        {p.photo ? (
          <Photo id={p.photo} />
        ) : (
          <aside>
            <h2>At this address</h2>
            <p>{recordAt(p, present)?.summary}</p>
            <Link className="textlink" href="/village">
              Explore the Village
            </Link>
          </aside>
        )}
      </div>
      <div className="split lower">
        <section>
          <h2>Key dates</h2>
          {p.dates.map(([year, line]) => (
            <div className="dateRow" key={year}>
              <strong>{year}</strong>
              {line}
            </div>
          ))}
        </section>
        <section>
          {story && (
            <>
              <p className="eyebrow">Related story</p>
              <h3>
                <Link href={'/stories/' + story.slug}>
                  {story.title} <ArrowUpRight />
                </Link>
              </h3>
            </>
          )}
          <h3>Open questions</h3>
          <p>{p.gap}</p>
          <Citations items={p.dates.map((d) => d[2])} />
        </section>
      </div>
    </article>
  )
}
