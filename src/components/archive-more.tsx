import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { archivePhotos, type ArchivePhoto } from '@/content/photo-archive'
import { brochurePages, brochureSource, type BrochurePage } from '@/content/brochure'

export function MorePhotoCard({ photo }: { photo: ArchivePhoto }) {
  return (
    <article data-asset-id={photo.asset_id}>
      <a href={photo.source_url} target="_blank" rel="noreferrer">
        <img src={photo.thumb_url} alt={photo.title} loading="lazy" />
      </a>
      <p className="eyebrow">
        {photo.date || 'Date as cataloged'} · {photo.licence.name}
      </p>
      <h3>
        <Link href={'/archive/' + photo.asset_id}>
          {photo.title}
          <ArrowUpRight size={19} />
        </Link>
      </h3>
      <p className="credit">{photo.credit_line}</p>
    </article>
  )
}

export function MorePhotoGrid({ photos }: { photos: ArchivePhoto[] }) {
  if (!photos.length) return null
  return (
    <div className="printGrid morePrints">
      {photos.map((photo) => (
        <MorePhotoCard key={photo.asset_id} photo={photo} />
      ))}
    </div>
  )
}

export function BrochurePages({ pages = brochurePages }: { pages?: BrochurePage[] }) {
  return (
    <section className="brochureBlock" data-brochure>
      <h2>Life on Davis Islands booklet</h2>
      <p>
        Old Tampa Photos titles this gallery “{brochureSource.otp_title}.” The cover reads “
        {brochureSource.booklet_title}.” The copyright page reads “{brochureSource.copyright_line}.”
        The {brochurePages.length} gallery images are Chip Weiner’s photographs of the{' '}
        {brochureSource.holder} copy. Those photographs are all rights reserved, so each page is a
        link, in the order Old Tampa Photos published them.
      </p>
      <ol className="brochureList">
        {pages.map((page) => (
          <li key={page.n} data-brochure-page={page.n}>
            <a href={brochureSource.otp_url} target="_blank" rel="noreferrer">
              Page {page.n}: {page.title} <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <p>{page.caption}</p>
            <small>{brochureSource.credit}</small>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function PlaceArchivePhotos({
  landmark,
  place,
  story,
}: {
  landmark?: string
  place?: string
  story?: string
}) {
  const photos = landmark ? archivePhotos.filter((p) => p.landmark_slugs.includes(landmark)) : []
  const pages = brochurePages.filter(
    (p) =>
      (place && p.places.includes(place)) ||
      (landmark && p.landmarks.includes(landmark)) ||
      (story && p.stories.includes(story)),
  )
  if (!photos.length && !pages.length) return null
  return (
    <>
      {photos.length > 0 && (
        <section className="placePrints">
          <div className="sectionHead">
            <h2>Photographs</h2>
            <Link href="/archive">
              All photos <ArrowUpRight size={19} />
            </Link>
          </div>
          <MorePhotoGrid photos={photos} />
        </section>
      )}
      {pages.length > 0 && <BrochurePages pages={pages} />}
    </>
  )
}
