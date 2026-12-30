import { Evidence } from '@/components/evidence'
import { ViewSources } from '@/components/reveal'
import { source } from '@/content/evidence'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, ArrowUpRight, Compass } from 'lucide-react'
import { collection, photoDate } from '@/content/photographs'
import { places, photos, archiveUrl, mapUrl, yearStops, recordAt } from '@/content/records'
import { stories } from '@/content/stories'
import { archivePhotos, creditOf, photoByAsset } from '@/content/photo-archive'
import { Share } from '@/components/share'
import { Save } from '@/components/bookmark'
import { Print } from '@/components/print'
import { Zoom } from './zoom'
import '../gallery.css'
type Props = { params: Promise<{ id: string }> }
export const generateStaticParams = () => [
  ...collection.map((p) => ({ id: String(p.id) })),
  ...archivePhotos.map((p) => ({ id: p.asset_id })),
]
async function get({ params }: Props) {
  const { id } = await params
  return collection.find((p) => String(p.id) === id) ?? notFound()
}
export async function generateMetadata(props: Props) {
  const { id } = await props.params
  const extra = photoByAsset(id)
  if (extra)
    return {
      title: extra.title,
      description: [extra.title, extra.date, creditOf(extra)].filter(Boolean).join('. '),
      alternates: { canonical: '/archive/' + extra.asset_id },
    }
  const item = await get(props)
  return {
    title: photos[item.id][0],
    description: [photos[item.id][0], photos[item.id][1], item.credit].filter(Boolean).join('. '),
    alternates: { canonical: '/archive/' + item.id },
  }
}
export default async function ArchiveItem(props: Props) {
  const { id } = await props.params
  const extra = photoByAsset(id)
  if (extra) {
    const index = archivePhotos.indexOf(extra)
    const prev = archivePhotos[(index + archivePhotos.length - 1) % archivePhotos.length]
    const next = archivePhotos[(index + 1) % archivePhotos.length]
    return (
      <article className="wrap archiveDetail">
        <div className="printNav">
          <Link href="/archive">
            <ArrowLeft size={18} />
            Photo archive
          </Link>
          <div>
            <Link aria-label="Previous photograph" href={'/archive/' + prev.asset_id}>
              <ArrowLeft size={19} />
            </Link>
            {index + 1} / {archivePhotos.length}
            <Link aria-label="Next photograph" href={'/archive/' + next.asset_id}>
              <ArrowRight size={19} />
            </Link>
          </div>
        </div>
        <div className="printDetail">
          <figure data-asset-id={extra.asset_id}>
            <Print src={extra.image_url} alt={extra.title} missing="Photograph unavailable here" />
            <figcaption>
              <a href={extra.source_url} target="_blank" rel="noreferrer">
                {creditOf(extra)} <ArrowUpRight size={14} />
              </a>
            </figcaption>
          </figure>
          <div>
            {extra.date && <p className="eyebrow">{extra.date}</p>}
            <h1>{extra.title}</h1>
            <dl>
              <dt>Subject</dt>
              <dd>{extra.subject}</dd>
              {extra.date_note && (
                <>
                  <dt>Date</dt>
                  <dd>{extra.date_note}</dd>
                </>
              )}
              <dt>Rights</dt>
              <dd>
                {extra.licence.href ? (
                  <a href={extra.licence.href} target="_blank" rel="noreferrer">
                    {extra.licence.name}
                  </a>
                ) : (
                  extra.licence.name
                )}
              </dd>
              <dt>From</dt>
              <dd>{extra.repository}</dd>
            </dl>
            <div className="printLinks">
              {extra.landmark_slugs.map((slug) => (
                <Link key={slug} href={'/explore?landmark=' + slug}>
                  {slug.replaceAll('-', ' ')}
                  <ArrowUpRight size={16} />
                </Link>
              ))}
              <a href={extra.source_url} target="_blank" rel="noreferrer">
                Library record <ArrowUpRight size={16} />
              </a>
            </div>
            <div className="actions">
              <Save id={'A' + extra.asset_id} />
              <Share />
            </div>
          </div>
        </div>
      </article>
    )
  }
  const item = await get(props),
    index = collection.indexOf(item)
  const [title] = photos[item.id]
  const place = places.find((p) => p.id === item.placeId),
    story = stories.find((s) => s.id === item.storyId)
  const { year } = item
  const mapYear = yearStops.find((y) => y === year && place && recordAt(place, y))
  return (
    <article className="wrap archiveDetail">
      <div className="printNav">
        <Link href="/archive">
          <ArrowLeft size={18} />
          Photo archive
        </Link>
        <div>
          <Link
            aria-label="Previous photograph"
            href={'/archive/' + collection[(index + collection.length - 1) % collection.length].id}
          >
            <ArrowLeft size={19} />
          </Link>
          {index + 1} / {collection.length}
          <Link
            aria-label="Next photograph"
            href={'/archive/' + collection[(index + 1) % collection.length].id}
          >
            <ArrowRight size={19} />
          </Link>
        </div>
      </div>
      <div className="printDetail">
        <figure data-asset-id={item.assetId} data-claim-id={item.claimId}>
          <Zoom id={item.id} alt={title} />
          <figcaption>
            <a href={archiveUrl(item.id)} target="_blank" rel="noreferrer">
              {item.credit} <ArrowUpRight size={14} />
            </a>
          </figcaption>
        </figure>
        <div>
          <p className="eyebrow">
            {photoDate(item.id)}
          </p>
          <h1>{title}</h1>
          <dl>
            <dt>Taken by</dt>
            <dd>Burgert Brothers</dd>
            <dt>Library number</dt>
            <dd>{item.print}</dd>
          </dl>
          <div className="printLinks">
            {place && (
              <Link href={'/places/' + place.slug}>
                {place.name}
                <ArrowUpRight size={16} />
              </Link>
            )}
            {story && (
              <Link href={'/stories/' + story.slug}>
                {story.title}
                <ArrowUpRight size={16} />
              </Link>
            )}
            <a href={archiveUrl(item.id)} target="_blank" rel="noreferrer">
              Library record <ArrowUpRight size={16} />
            </a>
          </div>
          <div className="actions">
            {place && (
              <Link className="primary" href={mapUrl(place, mapYear) + '&photo=' + item.id}>
                <Compass size={17} />
                {mapYear ? 'View in ' + mapYear : 'Map today'}
              </Link>
            )}
            <Save id={'A' + item.id} />
            <Share />
          </div>
        </div>
      </div>
      <ViewSources
        className="archiveSources"
        items={item.sources.map((id) => {
          const s = source(id)
          return { id, title: s.title, href: s.href, detail: [s.creator, s.date, s.repository].filter(Boolean).join(' · ') }
        })}
      >
        <p>
          Negative {item.negative}. Rights: {item.rights.replaceAll('_', ' ')}. Our record number:{' '}
          {item.assetId}.
        </p>
        <Evidence
          plain
          id={
            item.claimId === 'clm-0099' || item.claimId === 'clm-0106'
              ? 'cfl-0011'
              : item.claimId === 'clm-0100'
                ? 'cfl-0012'
                : item.claimId
          }
        />
      </ViewSources>
    </article>
  )
}
