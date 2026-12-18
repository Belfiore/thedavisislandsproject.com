'use client'
import { ArrowUpRight, Compass, X } from 'lucide-react'
import { Print } from './print'
import { framingOf, landmark, type LandmarkPhoto } from '@/content/landmarks'
import type { LandmarkId } from '@/atlas/landmarks'

/** One photograph, shown from its repository's own address, with its date, credit and licence. */
function Photograph({ photo }: { photo: LandmarkPhoto }) {
  return (
    <li>
      <figure data-asset={photo.asset_id}>
        <a href={photo.href} target="_blank" rel="noreferrer" aria-label={`${photo.title}, ${photo.date}. Opens the repository’s record.`}>
          <Print src={photo.image} alt={`${photo.title}, ${photo.date}`} missing="Preview unavailable · Open the record" />
        </a>
        <figcaption>
          <b>{photo.date}</b>
          <span>{photo.title}</span>
          <small>
            {photo.credit}
            {' · '}
            {photo.licence.href ? (
              <a href={photo.licence.href} target="_blank" rel="noreferrer">
                {photo.licence.name}
              </a>
            ) : (
              photo.licence.name
            )}
          </small>
        </figcaption>
      </figure>
    </li>
  )
}
function Photographs({ photos, label }: { photos: LandmarkPhoto[]; label: string }) {
  if (!photos.length) return null
  return (
    <ul className="landmarkPhotos" aria-label={label} tabIndex={0}>
      {photos.map((photo) => (
        <Photograph key={photo.asset_id} photo={photo} />
      ))}
    </ul>
  )
}

/**
 * The card of one waterfront landmark: what research has verified about it, its photographs in
 * date order, and what on the map is measured and what is dressing.
 */
export default function LandmarkCard({
  id,
  close,
  openPlace,
}: {
  id: LandmarkId
  close: () => void
  /** Opens one of the site's own place records, by its ID. */
  openPlace: (place: string) => void
}) {
  const l = landmark(id)
  if (!l) return null
  const also = framingOf(l)
  return (
    <section className="panel landmarkCard" data-landmark-card={l.id} aria-labelledby="landmark-name">
      <div className="bar">
        <span>
          <Compass size={17} /> {l.kind}
        </span>
        <button onClick={close} aria-label="Close landmark">
          <X size={22} />
        </button>
      </div>
      <h2 id="landmark-name" tabIndex={-1}>
        {l.name}
      </h2>
      <span className="address">{l.address}</span>
      <p className="summary">{l.summary}</p>
      <dl className="landmarkFacts">
        {l.facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {l.media.length > 0 && (
        <>
          <h3>
            Photographs <small>{l.media.length === 1 ? l.media[0].year : `${l.media[0].year} to ${l.media[l.media.length - 1].year}`}</small>
          </h3>
          <Photographs photos={l.media} label={`Photographs of ${l.name}, oldest first`} />
        </>
      )}
      <h3>Timeline</h3>
      <ol className="landmarkDates">
        {l.milestones.map((m) => (
          <li key={m.date + m.text}>
            <time>{m.date}</time>
            <span>{m.text}</span>
          </li>
        ))}
      </ol>
      <h3>On the map</h3>
      {l.cautions.map((c) => (
        <p className="caution" key={c}>
          {c}
        </p>
      ))}
      {l.place && (
        <button className="secondary" onClick={() => openPlace(l.place!)}>
          Open the place record <ArrowUpRight size={15} />
        </button>
      )}
      {also.length > 0 && (
        <details className="landmarkAlso">
          <summary>Also on this shore</summary>
          {also.map((f) => (
            <article key={f.id} data-framing={f.id}>
              <h4>{f.name}</h4>
              {f.address && <span className="address">{f.address}</span>}
              <p>{f.summary}</p>
              <Photographs photos={f.media} label={`Photographs of ${f.name}`} />
              {f.place && (
                <button className="secondary" onClick={() => openPlace(f.place!)}>
                  Open the place record <ArrowUpRight size={15} />
                </button>
              )}
            </article>
          ))}
        </details>
      )}
      <details className="landmarkSources">
        <summary>Sources</summary>
        <ul>
          {l.sources.map((s) => (
            <li key={s.id}>
              {s.url ? (
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.title}
                </a>
              ) : (
                s.title
              )}
              <small>{s.publisher}</small>
            </li>
          ))}
        </ul>
        <p className="caution">
          Photographs are shown from their repositories’ own addresses and are not copied here. Each links to its
          record.
        </p>
      </details>
      <button className="primary" onClick={close}>
        Back to the island
      </button>
    </section>
  )
}
