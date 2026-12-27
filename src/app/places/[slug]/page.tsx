import { Save } from '@/components/bookmark'
import { atPlace, photoDate } from '@/content/photographs'
import { PlaceHistory } from '@/community/place'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { photos, mapUrl, pool } from '@/content/records'
import {
  categoryLabel,
  checkedNote,
  directory,
  entryBySlug,
  isLost,
  mapHref,
  precisionWords,
  type DirectoryEntry,
} from '@/content/directory'
import { placeHistory, villageBuilding } from '@/content/place-copy'
import { sourcesOf } from '@/content/village'
import '../places.css'
import { storiesFor } from '@/content/story-places'
import { notFound } from 'next/navigation'
import { Compass, ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Photo } from '@/components/archive'
import { Share } from '@/components/share'
import { EvidenceList } from '@/components/evidence'
import { ViewSources, type SourceLink } from '@/components/reveal'
import { OldTampaPhotos } from '@/components/old-tampa-photos'
import { PlaceArchivePhotos } from '@/components/archive-more'
import { LinkedVideos } from '@/components/linked-videos'
import { ResidentMemoriesSection, aboutHref } from '@/components/resident-stories/memories'
import { refsForEntry } from '@/resident-stories/entity-refs'
type Props = { params: Promise<{ slug: string }> }
async function get({ params }: Props) {
  return entryBySlug((await params).slug) ?? notFound()
}
/** What a search result says of a place that has no description of its own. */
function placeDescription(e: DirectoryEntry) {
  if (e.address) return e.name + ', ' + e.address + ', on Davis Islands in Tampa.'
  return e.name + ' on Davis Islands in Tampa.'
}
export const generateStaticParams = () => directory.map(({ slug }) => ({ slug }))
export const dynamicParams = false
// Static, with resident stories from a shared cache that every publish, change or withdrawal
// refreshes at once (src/resident-stories/queries.ts). Ten minutes is only the fallback.
export const revalidate = 600
export async function generateMetadata(props: Props) {
  const e = await get(props)
  return {
    title: e.name,
    description: e.description ?? placeDescription(e),
    alternates: { canonical: '/places/' + e.slug },
  }
}

/** Where the page's facts come from, and where its map pin stands. Closed until a reader opens it. */
function PlaceSources({ e, children }: { e: DirectoryEntry; children?: ReactNode }) {
  const checked = checkedNote(e)
  const pin = e.gazetteerId && e.point && e.precision ? precisionWords[e.precision] : undefined
  const village = e.place && villageBuilding[e.slug] ? sourcesOf(villageBuilding[e.slug]) : []
  const items: SourceLink[] = [
    ...e.sources.map((s) => ({ id: s.id, title: s.title, href: s.url })),
    ...village.map((s) => ({ id: s.id, title: s.title, href: s.href, detail: s.repository || s.creator })),
  ]
  if (!items.length && !children) return null
  return (
    <ViewSources items={items} className="placeSources">
      {checked && <p>{checked}</p>}
      {pin && <p>The map pin marks {pin}.</p>}
      {children}
    </ViewSources>
  )
}

/** Memories of this entry, under its own name, beneath the record. */
function Memories({ e }: { e: DirectoryEntry }) {
  const refs = refsForEntry(e)
  // A place with no stable id (see RESEARCH_FEEDBACK.md) cannot be linked, so it shows nothing.
  if (!refs.length) return null
  return (
    <ResidentMemoriesSection
      refs={refs}
      name={e.name}
      from={'/places/' + e.slug}
      allHref={aboutHref(refs[0])}
      className="placeMemories"
    />
  )
}

/** Whether the kind says anything the category does not: "business" under Businesses, or "structure", does not. */
const tellsMore = (kind: string, category: string) =>
  !['business', 'structure', 'civic', 'infrastructure', 'lodging'].includes(kind) &&
  !category.toLowerCase().startsWith(kind.toLowerCase().slice(0, 5))

/** A place from the research gazetteer that is not one of the site's own records. */
function GazetteerPlace({ e }: { e: DirectoryEntry }) {
  const map = mapHref(e)
  const json = {
    '@context': 'https://schema.org',
    '@type': 'Place',
    name: e.name,
    ...(e.address && { address: { '@type': 'PostalAddress', streetAddress: e.address, addressLocality: 'Tampa', addressRegion: 'FL' } }),
    ...(e.point && { geo: { '@type': 'GeoCoordinates', longitude: e.point[0], latitude: e.point[1] } }),
  }
  return (
    <article className="wrap record placeEntry">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(json).replace(/</g, '\\u003c') }} />
      <Link className="back" href="/places">
        <ArrowLeft size={17} />
        Places
      </Link>
      <p className="eyebrow">
        {categoryLabel(e.category)}
        {e.kind && tellsMore(e.kind, categoryLabel(e.category)) && ` · ${e.kind}`}
      </p>
      <h1>
        {e.name}
        {isLost(e) && <span className="pdLost">{e.status === 'never_built' ? 'Never built' : 'Lost'}</span>}
      </h1>
      {e.aliases.length > 0 && <p className="pdAlias">Also known as {e.aliases.join('; ')}</p>}
      {e.address && <p className="address">{e.address}</p>}
      {e.description && <p className="deck">{e.description}</p>}
      {(e.years || (isLost(e) && e.lostNote)) && (
        <p className="placeYears">
          {[e.years, isLost(e) ? e.lostNote : undefined].filter(Boolean).join('. ')}
        </p>
      )}
      <div className="actions">
        {map && (
          <Link className="primary" href={map}>
            <Compass size={20} />
            {e.landmark ? 'Open the landmark on the 3D map' : 'See it on the 3D map'}
          </Link>
        )}
        <Share />
      </div>
      {storiesFor({ event: e.category === 'events' ? e.slug : undefined, landmark: e.landmark }).map((s) => (
        <p key={s.id}>
          <Link className="textlink" href={'/stories/' + s.slug} data-place-story={s.slug}>
            Read the Island Story: {s.title}
          </Link>
        </p>
      ))}
      {e.slug === 'tampa-general-hospital' && (
        <p>
          <Link className="textlink" href="/stories/interwar-1927-1945/a-hospital-on-the-park">
            Read how Tampa Municipal Hospital opened on the park
          </Link>
        </p>
      )}
      {(e.slug === 'davis-islands-bridges-and-royal-palm-way-gateway' ||
        e.slug === 'davis-islands-country-club-clubhouse-and-golf-course') && (
        <p>
          <Link className="textlink" href="/stories/interwar-1927-1945/bridge-golf-and-the-pool">
            Read about the first bridge, the golf course and the pool
          </Link>
        </p>
      )}
      <LinkedVideos slug={e.slug} landmark={e.landmark} embed={e.slug === 'c-17-wrong-airport-landing-2012'} />
      <PlaceArchivePhotos landmark={e.landmark} place={e.slug} plain />
      <OldTampaPhotos
        heading={e.category === 'events' ? 'Photographs' : 'Old Tampa Photos'}
        gazetteerId={e.gazetteerId}
        placeSlug={e.slug}
        landmark={e.landmark}
        researchId={e.researchId}
        eventId={e.category === 'events' ? e.id : undefined}
        extraPlaceId={e.id}
      />
      <PlaceSources e={e} />
      <Memories e={e} />
    </article>
  )
}

export default async function PlacePage(props: Props) {
  const e = await get(props)
  if (!e.place) return <GazetteerPlace e={e} />
  const p = e.place,
    told = storiesFor({ place: p.slug, landmark: e.landmark }),
    building = villageBuilding[p.slug]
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
          {e.description && <p className="deck">{e.description}</p>}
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
          <Photo id={p.photo} plain />
        ) : building ? (
          <aside>
            <h2>Businesses here over the years</h2>
            <p>See who has been in this building, with the dates and photographs we have.</p>
            <Link className="textlink" href={'/village?building=' + building}>
              Open this building in the Village
            </Link>
          </aside>
        ) : (
          <aside>
            <h2>Can you help?</h2>
            <p>{p.gap}</p>
            <Link className="textlink" href="/sources">
              Sources
            </Link>
          </aside>
        )}
      </div>
      <div className="split lower">
        <PlaceHistory key={p.id} placeId={p.id} history={(placeHistory[p.slug] ?? []).map((line) => line.text)}>
          <PlaceSources e={e}>
            {p.sections.length > 0 && <EvidenceList ids={p.sections} plain />}
            {p === pool && (
              <p>
                On the 3D map, the pool’s outlines come from OpenStreetMap. The deck, towers and landscaping are illustrative.
              </p>
            )}
          </PlaceSources>
        </PlaceHistory>
        <section>
          {told.length > 0 && (
            <>
              <p className="eyebrow">{told.length > 1 ? 'Related stories' : 'Related story'}</p>
              {told.map((s) => (
                <h3 key={s.id}>
                  <Link href={'/stories/' + s.slug} data-place-story={s.slug}>
                    {s.title} <ArrowUpRight />
                  </Link>
                </h3>
              ))}
            </>
          )}
          {p.slug === 'roy-jenkins-pool' && (
            <p>
              <Link className="textlink" href="/stories/interwar-1927-1945/bridge-golf-and-the-pool">
                Read how the pool was built in 1929
              </Link>
            </p>
          )}
          {p.slug === 'peter-o-knight-airport' && (
            <p>
              <Link className="textlink" href="/stories/interwar-1927-1945/the-downtown-airport">
                Read the downtown airport story
              </Link>
            </p>
          )}
          <LinkedVideos slug={p.slug} landmark={e.landmark} />
          <PlaceArchivePhotos landmark={e.landmark} place={p.slug} plain />
          <OldTampaPhotos gazetteerId={e.gazetteerId} placeSlug={p.slug} landmark={e.landmark} researchId={p.researchId} />
          {p.district && (
            <Link className="textlink" href="/village/records">
              Early businesses
            </Link>
          )}
        </section>
      </div>
      {atPlace(p.id).length > 1 && (
        <section className="placePrints">
          <div className="sectionHead">
            <h2>Photographs</h2>
            <Link href="/archive">
              All photos <ArrowUpRight size={19} />
            </Link>
          </div>
          <div className="archiveStrip">
            {atPlace(p.id).map(({ id }) => (
              <article key={id}>
                <Photo compact id={id} />
                <Link href={'/archive/' + id} aria-label={photos[id][0] + ' · ' + photoDate(id)}>
                  {photoDate(id)} <ArrowUpRight size={16} />
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
      <Memories e={e} />
    </article>
  )
}
