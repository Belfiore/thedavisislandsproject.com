// An event's open-licensed photographs on its story page, from the same compiled list the event's
// map record uses (scripts/compile-old-tampa-photos.mjs). Shown from the repository's own preview
// address; nothing is copied into Git.
import { photosOfEvent } from '@/content/old-tampa-photos'
import { dateWords } from '@/components/record/sources'

export function CrashPhotos({ eventId = 'evt-11001' }: { eventId?: string }) {
  const photos = photosOfEvent(eventId)
  if (!photos.length) return null
  const credits = [...new Set(photos.map((p) => p.credit))]
  const licences = [...new Map(photos.map((p) => [p.licence.name, p.licence])).values()]
  const repositories = [...new Set(photos.map((p) => p.repository))]
  return (
    <section className="crashPhotos" aria-labelledby="crash-photos">
      <h2 id="crash-photos">Photographs from the Gandy Collection</h2>
      <p>
        These pictures are shown from the {repositories.join(' and ')}. They are not copied here.
        Credit: {credits.join(' ')}{' '}
        {licences.map((l, i) => (
          <span key={l.name}>
            {i > 0 && ', '}
            <a href={l.href} target="_blank" rel="noreferrer">
              {l.name}
            </a>
          </span>
        ))}
        .
      </p>
      <div className="crashPhotoGrid">
        {photos.map((p) => (
          <figure key={p.asset_id} data-asset={p.asset_id}>
            <a href={p.page_url} target="_blank" rel="noreferrer">
              {/* Lazy at the foot of the story. Eager, every page that prefetched the story would
                  fetch them from the repository too (see LeadImage). */}
              <img src={p.image_url} alt={p.title} loading="lazy" />
            </a>
            <figcaption>
              <a href={p.page_url} target="_blank" rel="noreferrer">
                {p.title}
              </a>
              <small>
                {p.creator} · {dateWords(p.date)} · {p.repository}
              </small>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
