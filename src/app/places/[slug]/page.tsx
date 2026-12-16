import { Save } from '@/components/bookmark'
import { atPlace } from '@/content/photographs'
import { PlaceHistory } from '@/community/place'
import Link from 'next/link'
import { photos, places, placeBySlug, mapUrl, pool, bay } from '@/content/records'
import { stories } from '@/content/stories'
import { notFound } from 'next/navigation'
import { Compass, ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Photo } from '@/components/archive'
import { Share } from '@/components/share'
type Props = { params: Promise<{ slug: string }> }
async function get({ params }: Props) {
  return placeBySlug((await params).slug) ?? notFound()
}
export const generateStaticParams = () => places.map(({ slug }) => ({ slug }))
export async function generateMetadata(props: Props) {
  const p = await get(props)
  return { title: p.name, description: p.gap, alternates: { canonical: '/places/' + p.slug } }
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
          <p className="deck">
            {p === bay
              ? 'What do photographs and architectural records tell us about the arcade?'
              : 'Explore this location on the modern map or contribute a memory.'}
          </p>
          {p.researchId && <small>{p.researchId}</small>}
          <div className="actions">
            <Link className="primary" href={mapUrl(p)}>
              <Compass size={20} />
              Explore in 3D
            </Link>
            <Save id={p.id} />
            <Share />
          </div>
        </div>
        {p.photo ? (
          <Photo id={p.photo} />
        ) : (
          <aside>
            <h2>{p === pool ? 'Illustrative model' : 'Research status'}</h2>
            <p>
              {p === pool
                ? 'The modern pool outlines come from OpenStreetMap. The deck, towers and landscaping are illustrative.'
                : p.gap}
            </p>
            <Link className="textlink" href={p.district ? '/village/records' : '/sources'}>
              {p.district ? 'Business records' : 'Source register'}
            </Link>
          </aside>
        )}
      </div>
      <div className="split lower">
        <PlaceHistory key={p.id} placeId={p.id} />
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
          {p.district && (
            <Link className="textlink" href="/village/records">
              Business &amp; unit records
            </Link>
          )}
        </section>
      </div>
      {atPlace(p.id).length > 1 && (
        <section className="placePrints">
          <div className="sectionHead">
            <h2>Photo archive</h2>
            <Link href="/archive">
              All photos <ArrowUpRight size={19} />
            </Link>
          </div>
          <div className="archiveStrip">
            {atPlace(p.id).map(({ id }) => (
              <article key={id}>
                <Photo compact id={id} />
                <Link href={'/archive/' + id} aria-label={photos[id][0] + ' · ' + photos[id][1]}>
                  {photos[id][1]} <ArrowUpRight size={16} />
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
    </article>
  )
}
