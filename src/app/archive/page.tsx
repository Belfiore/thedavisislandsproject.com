import Link from 'next/link'
import { ArrowUpRight, ArrowDownWideNarrow } from 'lucide-react'
import { Photo } from '@/components/archive'
import { collection, photoDate } from '@/content/photographs'
import { photos } from '@/content/records'
import { archivePhotoSubjects, photosForSubject } from '@/content/photo-archive'
import { BrochurePages, MorePhotoGrid } from '@/components/archive-more'
import './gallery.css'
export const metadata = {
  title: 'Photo archive',
  description: 'Old photographs of Davis Islands by the Burgert Brothers, by subject and by date.',
  alternates: { canonical: '/archive' },
}
export default async function Archive({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; order?: string; more?: string }>
}) {
  const query = await searchParams
  const subjects = ['All photographs', ...new Set(collection.map((p) => p.collection))]
  const active = subjects.find((s) => s === query.subject) ?? subjects[0]
  const newest = query.order === 'newest'
  const matching = collection.filter((p) => active === subjects[0] || p.collection === active)
  if (newest) matching.reverse()
  const url = (subject: string, reverse: boolean) => {
    const q = new URLSearchParams()
    if (subject !== subjects[0]) q.set('subject', subject)
    if (reverse) q.set('order', 'newest')
    return '/archive' + (q.size ? '?' + q : '')
  }
  return (
    <section className="wrap gallery">
      <p className="eyebrow">
        Burgert Brothers · {collection[0].year}–{collection.at(-1)?.year}
      </p>
      <h1>Photo archive</h1>
      <p className="deck">
        Old photographs of Davis Islands, starting with the Burgert Brothers of Tampa. Select one to
        see it larger.
      </p>
      <div className="filterBar">
        <div className="subjects">
          {subjects.map((s) => (
            <Link
              scroll={false}
              key={s}
              aria-current={active === s ? 'true' : undefined}
              href={url(s, newest)}
            >
              {s}
            </Link>
          ))}
        </div>
        <Link className="sortPhotos" scroll={false} href={url(active, !newest)}>
          <ArrowDownWideNarrow size={18} />
          {newest ? 'Newest first' : 'Oldest first'}
        </Link>
      </div>
      <div className="printGrid reviewedPrints">
        {matching.map(({ id, print }) => (
          <article key={id}>
            <Photo id={id} compact />
            <p className="eyebrow">
              {photoDate(id)} <span>{print}</span>
            </p>
            <h3>
              <Link href={'/archive/' + id}>
                {photos[id][0]}
                <ArrowUpRight size={19} />
              </Link>
            </h3>
          </article>
        ))}
      </div>
      <section className="moreArchive" aria-labelledby="more-archive">
        <h2 id="more-archive">More photographs</h2>
        <p>
          From the county library, the University of South Florida and Wikimedia Commons.
        </p>
        <div className="subjects moreSubjects">
          {archivePhotoSubjects.map((s) => (
            <Link
              scroll={false}
              key={s}
              href={s === 'All photographs' ? '/archive#more-archive' : '/archive?more=' + encodeURIComponent(s) + '#more-archive'}
            >
              {s}
            </Link>
          ))}
        </div>
        <MorePhotoGrid photos={photosForSubject(query.more && archivePhotoSubjects.includes(query.more) ? query.more : 'All photographs')} plain />
      </section>
      <BrochurePages plain />
    </section>
  )
}
