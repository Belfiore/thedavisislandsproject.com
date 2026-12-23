import { Save } from '@/components/bookmark'
import { atPlace } from '@/content/photographs'
import { PlaceHistory } from '@/community/place'
import Link from 'next/link'
import { photos, mapUrl, pool, bay } from '@/content/records'
import {
  categoryLabel,
  directory,
  entryBySlug,
  evidenceLabel,
  evidenceOf,
  isLost,
  mapHref,
  precisionWords,
  statusWords,
  type DirectoryEntry,
} from '@/content/directory'
import '../places.css'
import { storiesFor } from '@/content/story-places'
import { notFound } from 'next/navigation'
import { Compass, ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Photo } from '@/components/archive'
import { Share } from '@/components/share'
import { OldTampaPhotos } from '@/components/old-tampa-photos'
import { PlaceArchivePhotos } from '@/components/archive-more'
import { LinkedVideos } from '@/components/linked-videos'
import { ResidentMemoriesSection, aboutHref } from '@/components/resident-stories/memories'
import { refsForEntry } from '@/resident-stories/entity-refs'
type Props = { params: Promise<{ slug: string }> }
async function get({ params }: Props) {
  return entryBySlug((await params).slug) ?? notFound()
}
/** A public description. Research gaps that start "Unknown" stay on the page, not in search results. */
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

/** What the neighborhood directory records: years, status, description, evidence and sources. */
function DirectoryRecord({ e, heading = 'In the neighborhood directory' }: { e: DirectoryEntry; heading?: string }) {
  const evidence = evidenceOf(e)
  if (!e.gazetteerId) return null
  return (
    <section className="placeRecordDir" aria-labelledby="dir-record">
      <h2 id="dir-record">{heading}</h2>
      <dl className="placeFacts">
        {(e.slug === 'peter-o-knight-airport' ? '1930s to present' : e.years) && (
          <div>
            <dt>Years</dt>
            <dd>{e.slug === 'peter-o-knight-airport' ? '1930s to present' : e.years}</dd>
          </div>
        )}
        <div>
          <dt>Status</dt>
          <dd>
            {statusWords[e.status]}
            {e.lostNote && ` · ${e.lostNote}`}
          </dd>
        </div>
        <div>
          <dt>Evidence</dt>
          <dd>
            <span className={'pdEvidence ' + evidence.tone}>{evidence.label}</span> {evidence.note}
            {e.evidence.length > 1 && (
              <small> Classes on record: {e.evidence.map(evidenceLabel).join(', ')}.</small>
            )}
          </dd>
        </div>
        <div>
          <dt>Position</dt>
          <dd>
            {e.point && e.precision && precisionWords[e.precision]
              ? `Shown at ${precisionWords[e.precision]}.`
              : 'No sourced coordinate yet, so it has no pin on the map.'}
          </dd>
        </div>
      </dl>
      {e.notes && <p className="caution">{e.notes}</p>}
      {e.sources.length > 0 && (
        <>
          <h3>Sources ({e.sources.length})</h3>
          <ol className="placeSources">
            {e.sources.map((s) => (
              <li key={s.id} data-source-id={s.id}>
                {s.url ? (
                  <a href={s.url} target="_blank" rel="noreferrer">
                    {s.title} <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                ) : (
                  s.title
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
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
        {e.kind && ` · ${e.kind}`}
      </p>
      <h1>
        {e.name}
        {isLost(e) && <span className="pdLost">{e.status === 'never_built' ? 'Never built' : 'Lost'}</span>}
      </h1>
      {e.aliases.length > 0 && <p className="pdAlias">Also known as {e.aliases.join('; ')}</p>}
      {e.address && <p className="address">{e.address}</p>}
      {e.description && (
        <p className="deck">
          {e.slug === 'tampa-general-hospital'
            ? 'Tampa General Hospital opened in 1927 as Tampa Municipal Hospital, alongside the Gordon Keller School of Nursing. The opening bed count is still unsettled.'
            : e.description}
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
            Read how Tampa Municipal Hospital opened on the park. The opening bed count is still unsettled.
          </Link>
        </p>
      )}
      {(e.slug === 'davis-islands-bridges-and-royal-palm-way-gateway' ||
        e.slug === 'davis-islands-country-club-clubhouse-and-golf-course') && (
        <p>
          <Link className="textlink" href="/stories/interwar-1927-1945/bridge-golf-and-the-pool">
            Read the bridge, golf, and pool chapter
          </Link>
        </p>
      )}
      <LinkedVideos slug={e.slug} landmark={e.landmark} embed={e.slug === 'c-17-wrong-airport-landing-2012'} />
      <DirectoryRecord e={e} heading="The record" />
      <PlaceArchivePhotos landmark={e.landmark} place={e.slug} />
      <OldTampaPhotos
        heading={e.category === 'events' ? 'Photographs and sources' : 'Old Tampa Photos'}
        gazetteerId={e.gazetteerId}
        placeSlug={e.slug}
        landmark={e.landmark}
        researchId={e.researchId}
        eventId={e.category === 'events' ? e.id : undefined}
        extraPlaceId={e.id}
      />
      <Memories e={e} />
    </article>
  )
}

export default async function PlacePage(props: Props) {
  const e = await get(props)
  if (!e.place) return <GazetteerPlace e={e} />
  const p = e.place,
    told = storiesFor({ place: p.slug, landmark: e.landmark })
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
              : 'Explore this location on the modern map.'}
          </p>
          {p.researchId && <small className="researchId">{p.researchId}</small>}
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
                Read the downtown airport story. The opening year is still unsettled.
              </Link>
            </p>
          )}
          <h3>Open questions</h3>
          <p>{p.gap}</p>
          <DirectoryRecord e={e} />
          <LinkedVideos slug={p.slug} landmark={e.landmark} />
          <PlaceArchivePhotos landmark={e.landmark} place={p.slug} />
          <OldTampaPhotos gazetteerId={e.gazetteerId} placeSlug={p.slug} landmark={e.landmark} researchId={p.researchId} />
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
      <Memories e={e} />
    </article>
  )
}
