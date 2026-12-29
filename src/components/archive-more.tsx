import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { archivePhotos, creditOf, type ArchivePhoto } from '@/content/photo-archive'
import { brochurePages, brochureSource, type BrochurePage } from '@/content/brochure'

// `plain` is the site's own wording, for every page but the stories (see DECISIONS.md, 2026-12-23).

/** The booklet's headings set their second line off with a dash. A colon does it here. */
const heading = (title: string) => title.replace(/\s*—\s*/g, ': ')

/** A page's caption without the notes on how its photographs were cataloged. */
const describe = (caption: string) =>
  heading(caption).replace(
    / (The Island Story of the two hotel sites|Old Tampa Photos published this page twice).*$/,
    '',
  )

export function MorePhotoCard({ photo, plain }: { photo: ArchivePhoto; plain?: boolean }) {
  return (
    <article data-asset-id={photo.asset_id}>
      <a href={photo.source_url} target="_blank" rel="noreferrer">
        <img src={photo.thumb_url} alt={photo.title} loading="lazy" />
      </a>
      <p className="eyebrow">
        {plain
          ? photo.date || photo.licence.name
          : `${photo.date || 'Date as cataloged'} · ${photo.licence.name}`}
      </p>
      <h3>
        <Link href={'/archive/' + photo.asset_id}>
          {photo.title}
          <ArrowUpRight size={19} />
        </Link>
      </h3>
      <p className="credit">{creditOf(photo)}</p>
    </article>
  )
}

export function MorePhotoGrid({ photos, plain }: { photos: ArchivePhoto[]; plain?: boolean }) {
  if (!photos.length) return null
  return (
    <div className="printGrid morePrints">
      {photos.map((photo) => (
        <MorePhotoCard key={photo.asset_id} photo={photo} plain={plain} />
      ))}
    </div>
  )
}

export function BrochurePages({
  pages = brochurePages,
  plain,
}: {
  pages?: BrochurePage[]
  plain?: boolean
}) {
  return (
    <section className="brochureBlock" data-brochure>
      <h2>
        {plain ? 'The 1925 “Life on Davis Islands” booklet' : 'Life on Davis Islands booklet'}
      </h2>
      {plain ? (
        <p>
          D. P. Davis Properties published this booklet in 1925 to sell lots. The county library has
          a copy, and Chip Weiner photographed its pages for Old Tampa Photos. The links open his
          photographs on that site.
        </p>
      ) : (
        <p>
          Old Tampa Photos titles this gallery “{brochureSource.otp_title}.” The cover reads “
          {brochureSource.booklet_title}.” The copyright page reads “{brochureSource.copyright_line}
          .” The {brochurePages.length} gallery images are Chip Weiner’s photographs of the{' '}
          {brochureSource.holder} copy. Those photographs are all rights reserved, so each page is a
          link, in the order Old Tampa Photos published them.
        </p>
      )}
      <ol className="brochureList">
        {pages.map((page) => (
          <li key={page.n} data-brochure-page={page.n}>
            <a href={brochureSource.otp_url} target="_blank" rel="noreferrer">
              Page {page.n}: {plain ? heading(page.title) : page.title}{' '}
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <p>{plain ? describe(page.caption) : page.caption}</p>
            {!plain && <small>{brochureSource.credit}</small>}
          </li>
        ))}
      </ol>
      {plain && (
        <p className="credit">
          Photographs of the booklet © Chip Weiner, Old Tampa Photos. All rights reserved.
        </p>
      )}
    </section>
  )
}

export function PlaceArchivePhotos({
  landmark,
  place,
  story,
  plain,
}: {
  landmark?: string
  place?: string
  story?: string
  plain?: boolean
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
          <MorePhotoGrid photos={photos} plain={plain} />
        </section>
      )}
      {pages.length > 0 && <BrochurePages pages={pages} plain={plain} />}
    </>
  )
}
